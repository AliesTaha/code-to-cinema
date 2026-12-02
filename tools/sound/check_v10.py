#!/usr/bin/env python3
# check_v10.py: the v10 soundtrack checked by numbers, since nobody can listen to it.
#
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/sound/check_v10.py                       # out/audio_v10 (mix, stems, cues_v10.json) -> lab/v10/sound/check_v10.md, .json, plots/
#   $PY tools/sound/check_v10.py --dir some/folder --cues some/cues.json --out some/notes --no-plots
#
# What it does:
#   THE CUE SHEET that it is what src/film/cues.js says it is, worked out again here from the cut list and the page's own sheet (both are in
#                 the cue file): its length is the cut list's; every event of the page's sheet whose instant is in the film is there, at
#                 its film time, and none that is not; every span is cut to the stretches it overlaps, one piece per stretch; every
#                 hall scene outside the story clock has the ambience that covers its cut-in instant (the instant just before, for a
#                 scene that leads into it); the other places have their own and nothing of the hall
#   THE FILE      sample rate, channels, word length, length against the cue sheet's duration (to the sample)
#   LEVELS        integrated loudness (BS.1770, hs_core), short-term and momentary maxima, true peak (4x), sample peak, samples at
#                 full scale, DC, the first and the last half second; the same figures from ffmpeg's ebur128 when ffmpeg is there;
#                 and the true peak after an AAC encode like the film's (written beside the mix as _aac_check.m4a)
#   STEMS         that they sum to the mix; which are silent where
#   PLACES        in the exterior and the cell nothing of the hall sounds; at each change of place the cut is clean (no step in the
#                 waveform larger than the sound around it makes on its own); in every hall scene outside the story clock the
#                 room is there, at the level of the story on either side of it
#   NEW CUES      for every cue of the new scenes: where its sound starts in its stem (against the cue), how much the mix rises
#                 in the sound's own frequency bands when it comes, and how far it stands over everything else in the mix: in the
#                 third-octave band where it stands best, over its length, and, for a sound that is a blow, in its first 20 ms
#                 between 400 Hz and 4 kHz (>= +6 dB clear, >= 0 audible, >= -6 faint, else masked; the better of the two counts).
#                 A sound whose stem also carries a bed (the cell's room, the rain outside) is taken apart from it by rendering
#                 that layer again without the cue (hs_scenes.py) and subtracting.
#   TABLE         film time of each cue against what the picture does there (the cue sheet's `picture` list, src/film/cues.js)
# Exit status 1 if a hard check fails (length, clipping, true peak over the target, a new cue masked or off its time, the hall
# heard in another place, stems not summing), else 0.
import os, sys, json, math, wave, argparse, subprocess, shutil
import numpy as np
from hs_core import *
import hs_scenes

NEW_EVENTS = ('ostep', 'order', 'board', 'sting', 'servo', 'take', 'paper', 'buzzer', 'relay', 'lock', 'blip', 'cstep', 'farthunder')
STEM_OF = {'ostep': 'heavy', 'order': 'order', 'board': 'order', 'sting': 'order', 'servo': 'body', 'take': 'body', 'paper': 'body', 'buzzer': 'cell', 'relay': 'cell',
           'lock': 'cell', 'blip': 'cell', 'cstep': 'cell', 'farthunder': 'outside', 'chair': 'chairs', 'key': 'keys', 'enter': 'keys', 'door': 'cell'}
WINDOW = {'ostep': 0.14, 'order': 0.62, 'board': 0.5, 'sting': 0.6, 'take': 0.16, 'paper': 0.22, 'buzzer': 0.42, 'relay': 0.06, 'lock': 0.2, 'blip': 0.05, 'cstep': 0.14,
          'chair': 0.4, 'key': 0.05, 'enter': 0.08}
BANDS = 31.5 * 2.0 ** (np.arange(0, 26) / 3.0)                   # third-octave centres, 31.5 Hz to 10 kHz
TIMED = ('ostep', 'sting', 'relay', 'lock', 'blip', 'cstep', 'key', 'enter', 'order', 'buzzer', 'board', 'take')      # sounds that begin with an edge: they must start within a frame of their cue
BLOW = ('ostep', 'cstep', 'relay', 'lock', 'blip', 'take', 'key', 'enter', 'board')      # sounds that are a blow: also judged by their first 20 ms
BEDDED = {'cell': 'cell', 'outside': 'outside'}                 # stems that carry a bed as well as events -> the layer that makes them
APART = {'body': ('take', 'paper')}                             # cues of a stem that another sound of the same stem may run into (a hand's slide on the sheet under the pen's first tick): taken apart the same way
# (the rest grow out of nothing: a servo, a hand on paper, a chair, the far thunder under its rain: where they start is reported, not judged)

def read(path):
    x, sr = read_wav(path); assert sr == SR, (path, sr); return x if x.shape[1] == 2 else np.repeat(x, 2, axis=1)

def band_levels(x, a, b):
    """Power in each third-octave band of the stretch a..b of a stereo signal (both channels summed), per second of signal."""
    s = x[max(0, int(a * SR)):max(0, int(b * SR))]
    if len(s) < 256: return np.zeros(len(BANDS))
    nf = max(8192, fast_len(len(s))); w = np.hanning(len(s))[:, None]; F = np.abs(np.fft.rfft(s * w, nf, axis=0)) ** 2; f = np.fft.rfftfreq(nf, 1.0 / SR)
    P = F.sum(axis=1) / (np.sum(w ** 2) * SR); return np.array([P[(f >= c / 2 ** (1 / 6)) & (f < c * 2 ** (1 / 6))].sum() for c in BANDS])

def onset(x, t, win=0.03, lo=-0.04, hi=0.06):
    """Where the sound at a cue starts in its stem, in ms relative to the cue: the instant at which the 30 ms after it hold the most energy against the
    30 ms before it (above 300 Hz, so that a bed's rumble does not count), or rather the last instant at which that ratio is still half its best. None when
    nothing there rises fourfold (6 dB): no sound, or one that comes up under the tail of the sound before it. Good to a millisecond or two for a blow; a
    sound that grows out of nothing is found a little after it begins."""
    pad = 0.05; i0 = int((t + lo - win - pad) * SR); i1 = int((t + hi + win + pad) * SR)
    if i0 < 0 or i1 > len(x): return None
    y = fft_filter(x[i0:i1].astype(np.float64), lambda f: hp(f, 300, 2), SR, pad=0.02); e = np.concatenate([[0.0], np.cumsum(np.sum(y * y, axis=1))])
    w = int(win * SR); k0 = int(pad * SR) + w; offs = np.arange(int((hi - lo) * SR)); c = k0 + offs
    after = e[c + w] - e[c]; before = e[c] - e[c - w]; r = after / (before + 1e-12 + 1e-4 * after.max())
    j = int(np.argmax(r))
    if r[j] < 4.0 or after[j] <= 1e-10: return None
    k = int(np.nonzero(r >= 0.5 * r[j])[0][-1])                                    # a blow is all in its first milliseconds, so the ratio is as high for any instant in the 30 ms before it: the LAST such instant is where it is
    return (lo + offs[k] / SR) * 1000.0

_ISO = {}
def alone(cues, layer, ty, room=None):
    """What the cues of one type add to a layer that also carries a bed: the layer as it is, minus the layer rendered without them. (n, 2), at the layer's own level."""
    from hs_layers import Ctx
    if (layer, None) not in _ISO: _ISO[(layer, None)] = hs_scenes.LAYERS[layer](Ctx(cues))
    key = (layer, ty, room)
    if key not in _ISO:
        hit = lambda c: c['type'] == ty and (room is None or c.get('room') == room)
        _ISO[key] = _ISO[(layer, None)] - hs_scenes.LAYERS[layer](Ctx(dict(cues, events=[e for e in cues['events'] if not hit(e)], spans=[s for s in cues['spans'] if not hit(s)])))
    return _ISO[key]

def early(sig, rest, t, lo=400.0, hi=4000.0, win=0.02):
    """A blow against what else is sounding as it lands: the energy of `sig` between lo and hi in the `win` seconds after t, over that of `rest` there, in dB."""
    i0, i1 = max(0, int((t - 0.1) * SR)), int((t + win + 0.1) * SR); k = int(t * SR) - i0; f = lambda x: fft_filter(x[i0:i1].astype(np.float64), lambda fr: bp(fr, lo, hi, 4), SR, pad=0.02)[k:k + int(win * SR)]
    return float(10 * np.log10((np.mean(f(sig) ** 2) + 1e-20) / (np.mean(f(rest) ** 2) + 1e-20)))

def ebur128(path):
    """Integrated loudness, range and true peak as ffmpeg's ebur128 filter measures them (an independent implementation), or None."""
    if not shutil.which('ffmpeg'): return None
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True)
    out = {}; tail = r.stderr[r.stderr.rfind('Summary:'):]
    for key, tag in (('I', 'I:'), ('LRA', 'LRA:'), ('peak', 'Peak:')):
        for line in tail.splitlines():
            if line.strip().startswith(tag):
                try: out[key] = float(line.split(':')[1].split()[0])
                except Exception: pass
                break
    return out or None

def aac_peak(wav, m4a):
    """Encode the mix as the film's files carry it (AAC 256 kbit/s, as tools/final.sh does), decode it again, and measure the true peak: (dBTP, at s), or None."""
    if not shutil.which('ffmpeg'): return None
    try:
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-c:a', 'aac', '-b:a', '256k', m4a], check=True, capture_output=True)
        r = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', m4a, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], check=True, capture_output=True)
        y = np.frombuffer(r.stdout, np.float32).reshape(-1, 2); pk = np.max(np.abs(y), axis=1); i = int(np.argmax(pk)); a, b = max(0, i - SR), min(len(y), i + SR)
        return float(to_db(max(true_peak(y[a:b]), float(pk.max())))), i / SR
    except Exception: return None

def main():
    ap = argparse.ArgumentParser(description='Check the v10 soundtrack by measurement.')
    ap.add_argument('--dir', default=os.path.join(PROJECT, 'out', 'audio_v10')); ap.add_argument('--cues', default=None)
    ap.add_argument('--out', default=os.path.join(PROJECT, 'lab', 'v10', 'sound')); ap.add_argument('--no-plots', action='store_true')
    ap.add_argument('--lufs', type=float, default=None); ap.add_argument('--true-peak', type=float, default=None)
    a = ap.parse_args(); D_ = a.dir; os.makedirs(a.out, exist_ok=True)
    rep = json.load(open(os.path.join(D_, 'halden_mix.json'))) if os.path.exists(os.path.join(D_, 'halden_mix.json')) else {}
    cue_path = a.cues or (os.path.join(D_, 'cues_v10.json') if os.path.exists(os.path.join(D_, 'cues_v10.json')) else rep.get('cues_path'))
    raw = json.load(open(cue_path)); cues = load_cues(cue_path, quiet=True); D = cues['duration']; pl = places(cues)
    mixp = os.path.join(D_, 'halden_mix.wav'); mix = read(mixp); n = len(mix)
    stems = {os.path.basename(p)[5:-4]: None for p in sorted(os.listdir(D_)) if p.startswith('stem_') and p.endswith('.wav')}
    get = lambda k: stems.__setitem__(k, read(os.path.join(D_, 'stem_%s.wav' % k))) or stems[k] if stems.get(k) is None else stems[k]
    L = []; P = lambda s='': (print(s), L.append(s)); fails = []; res = {'cues': show(cue_path), 'dir': show(D_)}
    seg = lambda x, t0, t1: x[max(0, int(t0 * SR)):max(0, int(t1 * SR))]; dbr = lambda x: float(to_db(rms(x))) if len(x) else -200.0

    P('# The v10 soundtrack, checked by measurement'); P()
    P('Mix `%s`, cue sheet `%s` (%d events, %d spans).' % (show(mixp), show(cue_path), len(cues['events']), len(cues['spans']))); P()
    # ---- the cue sheet against the cut list and the page's own sheet
    if raw.get('edl') and raw.get('page'):
        edl = raw['edl']; pg = raw['page']; bad = []; tot = sum(b_ - a_ for a_, b_, _ in edl)
        def ft(t):
            for a_, b_, f_ in edl:
                if a_ - 1e-9 <= t < b_ - 1e-9: return f_ + t - a_
            return None
        def pieces(a0, b0): return [(f_ + max(a0, a_) - a_, f_ + min(b0, b_) - a_, max(a0, a_), min(b0, b_)) for a_, b_, f_ in edl if min(b0, b_) > max(a0, a_) + 1e-9]
        if abs(tot - raw['duration']) > 1e-6: bad.append('its duration %.6f is not the sum of the cut list\'s stretches %.6f' % (raw['duration'], tot))
        if any(abs(edl[i][2] - sum(b_ - a_ for a_, b_, _ in edl[:i])) > 2e-4 for i in range(len(edl))): bad.append('the stretches\' film times do not add up')
        gone = [(d_['type'], d_.get('who'), round(d_['page'], 3)) for d_ in raw.get('dropped') or []]; out_ev = raw['events']; kept = cut_ = repl = 0
        key_ = lambda e_: (e_['type'], e_.get('who'), round(e_.get('page', -1), 3))
        have = {}
        for e_ in out_ev: have.setdefault(key_(e_), []).append(e_['t'])
        for e_ in pg['events']:
            k_ = (e_['type'], e_.get('who'), round(e_['t'], 3)); f_ = ft(e_['t'])
            if k_ in gone: repl += 1; continue
            if f_ is None:
                cut_ += 1
                if k_ in have: bad.append('%s at page %.3f is not in the film but is in the sheet' % (e_['type'], e_['t']))
            else:
                kept += 1
                if not any(abs(t_ - f_) < 2e-4 for t_ in have.get(k_, [])): bad.append('%s at page %.3f should be at film %.4f and is not' % (e_['type'], e_['t'], f_))
        # every event of the sheet that is not a new scene's must come from the page's sheet (or be one it moved)
        src = {(e_['type'], e_.get('who'), round(e_['t'], 3)) for e_ in pg['events']}; moved = sum(1 for d_ in raw.get('dropped') or [] if d_.get('why', '').startswith('moved to'))
        # (the keys typed in the picture carry their scene's name and gain 1; (a) above has already found each of them at its film time. An event read from the picture
        #  instead of taken from the page, src 'rig' or 'direction', has its page event in `dropped`: checked under (f) below)
        orphans = [e_ for e_ in out_ev if not e_.get('scene') and key_(e_) not in src and e_.get('src') not in ('rig', 'direction')]
        if len(orphans) > moved: bad.append('%d events have no origin in the page\'s sheet' % (len(orphans) - moved))
        # (f) what is read from the picture instead of the page: every figure whose page steps were left out has footfalls from its rig; a chair that was moved is in the sheet once
        why = lambda ty: [d_ for d_ in raw.get('dropped') or [] if d_['type'] == ty and ('from the rig' in d_.get('why', '') or 'its chair has moved' in d_.get('why', ''))]
        fnote = []
        for who in sorted({str(d_.get('who')) for d_ in why('step')}):
            mine = [e_ for e_ in out_ev if e_['type'] == 'step' and str(e_.get('who')) == who and e_.get('src') == 'rig']; old_ = [ft(d_['page']) for d_ in why('step') if str(d_.get('who')) == who]; old_ = [t_ for t_ in old_ if t_ is not None]
            if not mine: bad.append('the page\'s steps of %s were left out but no footfall of its rig is in the sheet' % who); continue
            off = [min((m_['t'] - t_ for m_ in mine), key=abs) * 1000 for t_ in old_]; far = [o_ for o_ in off if abs(o_) > 150]
            fnote.append('%s: %d footfalls from the rig for %d nominal steps of the page in the film (the rig\'s are %+.0f to %+.0f ms from the page\'s, median %+.0f%s)' % (who, len(mine), len(old_), min(off) if off else 0, max(off) if off else 0, float(np.median(off)) if off else 0, '; %d of the page\'s have no footfall within 150 ms' % len(far) if far else ''))
        for d_ in why('chair'):
            got_ = [e_ for e_ in out_ev if e_['type'] == 'chair' and e_.get('src') == 'direction' and e_.get('who') == d_.get('who') and abs(e_.get('was', -9) - d_['page']) < 2e-3]
            if len(got_) != 1 and ft(d_['page']) is not None: bad.append('the chair of %s at page %.3f was to be cued where it moves, and is in the sheet %d times' % (d_.get('who'), d_['page'], len(got_)))
            elif got_: fnote.append('chair of %s: page %.3f -> %.3f (film %.3f)' % (d_.get('who') or 'hero', d_['page'], got_[0]['page'], got_[0]['t']))
        n_sp = 0
        for s_ in pg['spans']:
            for fa, fb, pa, pb in pieces(s_['a'], s_['b']):
                n_sp += 1; hit = [o for o in raw['spans'] if o['type'] == s_['type'] and not o.get('scene') and abs(o['a'] - fa) < 2e-4 and abs(o['b'] - fb) < 2e-4]
                if len(hit) != 1: bad.append('span %s %.3f-%.3f (page): %d pieces at film %.3f-%.3f, wanted 1' % (s_['type'], s_['a'], s_['b'], len(hit), fa, fb))
        extra = [o for o in raw['spans'] if not o.get('scene') and not any(o['type'] == s_['type'] and s_['a'] - 1e-6 <= o['page'][0] and o['page'][1] <= s_['b'] + 1e-6 for s_ in pg['spans'])]
        if extra: bad.append('%d spans have no origin in the page\'s sheet' % len(extra))
        amb = 0
        for sc in raw.get('scenes') or []:
            a0, b0 = sc['page']; mine = [o for o in raw['spans'] if o.get('scene') == sc['name']]
            if sc.get('place', 'hall') != 'hall':
                own = [o for o in mine if o['type'] in PLACE_TYPES]; cov = sum(o['b'] - o['a'] for o in own)
                if not own: bad.append('%s: NO SOUND is made for the place \'%s\' yet: %.3f s of the film (%.2f to %.2f s) with the hall\'s room tone under it and none of its own (see PLACE_SPAN in src/film/cues.js)' % (sc['name'], sc.get('place'), sc['length'], sc['a'], sc['b']))
                elif abs(cov - sc['length']) > 1e-3: bad.append('%s: its own ambience covers %.3f of its %.3f s' % (sc['name'], cov, sc['length']))
                if any(o.get('inherit') is not None for o in mine): bad.append('%s: a place of its own, yet it inherits from the hall' % sc['name'])
                continue
            at = sc['at']
            for s_ in pg['spans']:
                if s_['type'] == 'pen': continue
                covers = (s_['a'] < at - 1e-9 and at <= s_['b'] + 1e-9) if sc.get('lead') else (s_['a'] <= at + 1e-9 and at < s_['b'] - 1e-9)
                got = [o for o in mine if o['type'] == s_['type'] and o.get('inherit') is not None and abs(o.get('gain', 1) - s_.get('gain', 1)) < 1e-9]
                if covers:
                    amb += 1; cov = sum(o['b'] - o['a'] for o in got)
                    if abs(cov - sc['length']) > 1e-3: bad.append('%s: inherits %s for %.3f of its %.3f s' % (sc['name'], s_['type'], cov, sc['length']))
            for o in mine:
                if o.get('inherit') is not None and not any(s_['type'] == o['type'] and abs(s_.get('gain', 1) - o.get('gain', 1)) < 1e-9 and ((s_['a'] < at - 1e-9 and at <= s_['b'] + 1e-9) if sc.get('lead') else (s_['a'] <= at + 1e-9 and at < s_['b'] - 1e-9)) for s_ in pg['spans']): bad.append('%s: inherits a %s that does not cover its cut-in instant' % (sc['name'], o['type']))
        if any(not (0 <= e_['t'] < raw['duration']) for e_ in out_ev) or any(not (0 <= o['a'] < o['b'] <= raw['duration'] + 1e-6) for o in raw['spans']): bad.append('a cue lies outside the film')
        P('## The cue sheet'); P()
        P('Worked out again here from the cut list (%d stretches, %.4f s) and the page\'s own sheet (%d events, %d spans), both carried in the cue file:' % (len(edl), tot, len(pg['events']), len(pg['spans']))); P()
        P('- (a) events: %d of the page\'s are in the film and are in the sheet at their film time; %d fall in stretches the film leaves out and are not in it; %d are replaced or moved by a new scene, or read from the picture instead (listed below).' % (kept, cut_, repl))
        P('- (b) spans: the page\'s %d spans make %d pieces, one per stretch each overlaps; each is in the sheet once.' % (len(pg['spans']), n_sp))
        P('- (c) ambience: the hall scenes outside the story clock inherit %d spans in all (those that cover each scene\'s cut-in instant, or the instant before it for a scene that leads in), each for the scene\'s whole length; the other places have their own span and nothing of the hall.' % amb)
        if fnote: P('- (f) read from the picture instead of the page\'s nominal time: ' + '; '.join(fnote) + '.')
        P('- %d events and %d spans belong to the new scenes (d); %d of those events are the page\'s own keys, typed in the picture.' % (sum(1 for e_ in out_ev if e_.get('scene')), sum(1 for o in raw['spans'] if o.get('scene') and o.get('inherit') is None), sum(1 for e_ in out_ev if e_.get('scene') and key_(e_) in src)))
        P(); P('Result: ' + ('as specified.' if not bad else 'NOT as specified: ' + '; '.join(bad[:12]))); P()
        if bad: fails.append('the cue sheet is not what the cut list and the page\'s sheet give (%d differences)' % len(bad))
        res['sheet'] = dict(kept=kept, cut=cut_, replaced=repl, span_pieces=n_sp, inherited=amb, differences=bad)
    # ---- the file
    with wave.open(mixp, 'rb') as w: ch, sw, sr, fr = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
    want = int(round(D * SR))
    P('## The file'); P()
    P('| | measured | wanted |'); P('|---|---|---|')
    P('| format | %d Hz, %d channels, %d bit PCM | 48000 Hz, 2, 24 bit |' % (sr, ch, 8 * sw))
    P('| length | %d samples = %.6f s | %d samples = %.6f s (the cue sheet\'s duration, story.js FILM_DURATION) |' % (fr, fr / sr, want, D))
    P('| frames of picture at %g fps | %.3f | %.3f |' % (raw.get('fps', 24), fr / sr * raw.get('fps', 24), D * raw.get('fps', 24)))
    if (sr, ch, sw) != (48000, 2, 3): fails.append('format')
    if fr != want: fails.append('length: %d samples, wanted %d' % (fr, want))
    res['file'] = dict(sample_rate=sr, channels=ch, bits=8 * sw, samples=fr, seconds=fr / sr, wanted_samples=want)

    # ---- levels
    e = k_energy(mix); I = integrated(e); st = short_term(e, 30); mo = short_term(e, 4); tp = float(to_db(true_peak(mix))); sp = float(to_db(np.max(np.abs(mix)))); full = int((np.abs(mix) >= 0.999).sum())
    tgt = a.lufs if a.lufs is not None else rep.get('target_lufs', -16.0); tpt = a.true_peak if a.true_peak is not None else rep.get('target_true_peak_db', -1.5); ff = ebur128(mixp)
    P(); P('## Levels'); P(); P('| | this tool (hs_core, BS.1770-4) | ffmpeg ebur128 | wanted |'); P('|---|---|---|---|')
    P('| integrated loudness | %.2f LUFS | %s | %.1f +/- 0.1 LUFS |' % (I, ('%.1f LUFS' % ff['I']) if ff and 'I' in ff else 'n/a', tgt))
    P('| true peak | %.2f dBTP | %s | at or under %.1f dBTP |' % (tp, ('%.1f dBFS' % ff['peak']) if ff and 'peak' in ff else 'n/a', tpt))
    P('| sample peak | %.2f dBFS | | |' % sp); P('| samples at or above 0.999 of full scale | %d | | 0 |' % full)
    P('| loudness range | 10th to 95th percentile of the 3 s loudness: %.1f LU | %s | |' % (np.percentile(st[st > -70], 95) - np.percentile(st[st > -70], 10), ('LRA %.1f LU' % ff['LRA']) if ff and 'LRA' in ff else 'n/a'))
    P('| loudest 3 s / loudest 0.4 s | %.1f LUFS at %.1f s / %.1f LUFS at %.1f s | | |' % (st.max(), np.argmax(st) * 0.1, mo.max(), np.argmax(mo) * 0.1))
    P('| DC offset | L %.1e, R %.1e | | |' % (mix[:, 0].mean(), mix[:, 1].mean()))
    P('| first 10 ms / last 0.5 s | %.1f / %.1f dBFS rms | | a fade in; silence |' % (dbr(mix[:480]), dbr(mix[-SR // 2:])))
    if abs(I - tgt) > 0.1: fails.append('loudness %.2f LUFS' % I)
    if tp > tpt + 0.05: fails.append('true peak %.2f dBTP' % tp)
    if full: fails.append('%d samples at full scale' % full)
    res['levels'] = dict(lufs=I, true_peak_db=tp, sample_peak_db=sp, full_scale_samples=full, short_term_max=float(st.max()), momentary_max=float(mo.max()), ffmpeg=ff, target_lufs=tgt, target_true_peak_db=tpt)
    if rep.get('master'): P(); P('The master: static gain %+.2f dB; the limiter took at most %.2f dB, over %.1f s in all.' % (rep.get('static_gain_db', float('nan')), rep['master']['limiter_max_db'], rep['master']['limited_s']))
    aac = aac_peak(mixp, os.path.join(D_, '_aac_check.m4a'))
    if aac is not None:
        P(); P('As the film will carry it (AAC, 256 kbit/s, `%s`): true peak %.2f dBTP at %.2f s%s.' % (show(os.path.join(D_, '_aac_check.m4a')), aac[0], aac[1], '' if aac[0] <= -1.0 else ' (OVER -1 dBTP: lower TP in tools/sound/build_v10.sh)'))
        res['levels']['aac_true_peak_db'] = aac[0]
        if aac[0] > -0.5: fails.append('the AAC encode peaks at %.2f dBTP' % aac[0])

    # ---- stems
    tot = np.zeros_like(mix)
    for k in stems: tot += get(k)
    resid = dbr(mix) - dbr(tot - mix); P(); P('## Stems'); P()
    P('%d stems (%s). Their sum differs from the mix by a signal %.1f dB below the mix (24-bit rounding).' % (len(stems), ', '.join(stems), resid))
    if resid < 90: fails.append('stems do not sum to the mix (%.1f dB)' % resid)
    res['stems'] = dict(names=list(stems), residual_db=resid)

    # ---- places
    hall_stems = [k for k in ('roomtone', 'rain', 'crowd', 'crt', 'keys', 'pen', 'steps', 'chairs', 'lamps', 'thunder', 'heavy', 'order', 'body') if k in stems]
    P(); P('## Places'); P()
    if pl:
        P('| place | film time | its own stem, rms | the mix, rms | the loudest hall stem inside it | the score |'); P('|---|---|---|---|---|---|'); res['places'] = []
        for pa, pb, ty in pl:
            own = {'ext': 'outside', 'cell': 'cell'}[ty]; worst = max(((dbr(seg(get(k), pa + 0.06, pb - 0.06)), k) for k in hall_stems), default=(-200, ''))
            P('| %s | %.3f - %.3f s | %.1f dBFS | %.1f dBFS | %s | %.1f dBFS |' % (ty, pa, pb, dbr(seg(get(own), pa, pb)) if own in stems else -200, dbr(seg(mix, pa, pb)), 'none: all %d are silent' % len(hall_stems) if worst[0] < -150 else '%s %.1f dBFS' % (worst[1], worst[0]), dbr(seg(get('score'), pa, pb))))
            if worst[0] > -75: fails.append('the hall (%s) is heard in %s at %.1f dBFS' % (worst[1], ty, worst[0]))
            res['places'].append(dict(type=ty, a=pa, b=pb, mix_rms_db=dbr(seg(mix, pa, pb)), hall_leak_db=worst[0], hall_leak_stem=worst[1]))
        P(); P('Cuts between places (a cross-fade of %d ms): the largest step from one sample to the next within 50 ms of the cut, against the largest in the second before and the second after it.' % round(2000 * EDGE)); P()
        P('| cut at | from | to | largest step at the cut | largest step near it | level 0.2 s before / after |'); P('|---|---|---|---|---|---|')
        edges = sorted({round(x, 4) for pa, pb, _ in pl for x in (pa, pb) if 0.05 < x < D - 0.05}); what = lambda t: next((ty for pa, pb, ty in pl if pa <= t < pb), 'hall')
        for t in edges:
            d = np.abs(np.diff(mix, axis=0)).max(axis=1); at = float(seg(d, t - 0.05, t + 0.05).max()); near = float(max(seg(d, t - 1.05, t - 0.05).max(), seg(d, t + 0.05, t + 1.05).max()))
            P('| %.3f s | %s | %s | %.4f | %.4f | %.1f / %.1f dBFS |' % (t, what(t - 0.1), what(t + 0.1), at, near, dbr(seg(mix, t - 0.25, t - 0.05)), dbr(seg(mix, t + 0.05, t + 0.25))))
            if at > 2.5 * near + 0.02: fails.append('a click at the cut at %.3f s' % t)
    else: P('The cue sheet has no scene outside the hall.')
    scenes = raw.get('scenes') or []
    beds = [k for k in ('roomtone', 'crowd', 'rain') if k in stems]
    hs = [s for s in scenes if s.get('place', 'hall') == 'hall']
    if hs:
        P(); P('The room during the hall scenes outside the story clock: rms of the room stems (%s) in the scene, and in the 1.5 s of film before and after it.' % ', '.join(beds)); P()
        P('| scene | film time | cut in at story | inherits | room before | room in the scene | room after |'); P('|---|---|---|---|---|---|---|'); res['room'] = []
        bed = sum(get(k) for k in beds)
        for s in hs:
            lv = (dbr(seg(bed, s['a'] - 1.5, s['a'])), dbr(seg(bed, s['a'], s['b'])), dbr(seg(bed, s['b'], s['b'] + 1.5)))
            P('| %s | %.3f - %.3f | %.3f%s | %s | %.1f | %.1f | %.1f dBFS |' % (s['name'], s['a'], s['b'], s['at'], ' (lead)' if s.get('lead') else '', ', '.join(s.get('ambience') or []) or 'nothing', lv[0], lv[1], lv[2]))
            res['room'].append(dict(scene=s['name'], before=lv[0], inside=lv[1], after=lv[2]))
            thin = any(sp_['type'] in ('memo', 'hush') and sp_['a'] < s['b'] and sp_['b'] > s['a'] for sp_ in cues['spans'])
            if lv[1] < -60 and not thin: fails.append('the room drops out in %s' % s['name'])

    # ---- every cue of the new scenes
    P(); P('## The new cues in the mix'); P()
    P('For each: where the sound starts in its own stem against the cue; the rise of the MIX in the sound\'s own bands (the third-octave bands that hold 70 % of its energy), from the 0.35 s before the cue to the sound itself; and how far the sound stands over everything else in the mix in the band where it stands best.'); P()
    P('"Starts": the instant at which the sound\'s energy above 300 Hz steps up most, against the cue (n/a: it comes up under the tail of the sound before it, or has no edge). "Over the rest": the sound against the mix without it, over the sound\'s length, in the third-octave band where it stands best; "first 20 ms": for a sound that is a blow, the same between 400 Hz and 4 kHz as it lands, and for a servo the click of its joint locking as the move ends (for scale: v09\'s own footsteps and keys measure -3 to +5 dB there). The better of the two gives the verdict. A sound whose stem also carries a bed (the cell\'s room, the rain outside) is taken apart from the bed by rendering its layer again without the cue.'); P()
    P('| film time | cue | scene | gain | stem | starts (ms) | mix rises (dB) | over the rest: best band | bands it tops | first 20 ms | verdict |'); P('|---|---|---|---|---|---|---|---|---|---|---|')
    rows = []
    from hs_layers import Ctx as _Ctx
    lead = {id(e_): l_ for e_, l_ in hs_scenes.servo_leads(_Ctx(cues))}      # a servo's sound is laid so that it is heard as the move is first seen (hs_scenes.servo_lead): where, against its cue
    evs = [e for e in cues['events'] if e['type'] in NEW_EVENTS or (e.get('scene') and e['type'] in ('chair',))]
    live = [s['name'] for s in scenes if any(p.get('scene') == s['name'] and p.get('cue') in ('key', 'enter') for p in raw.get('picture') or [])]
    for s in scenes:
        if s['name'] in live: evs += [e for e in cues['events'] if e['type'] in ('key', 'enter') and s['a'] <= e['t'] < s['b']]
    for e in sorted(evs, key=lambda e: e['t']):
        ty = e['type']; stem = 'cell' if e.get('room') == 'cell' else STEM_OF[ty]
        if stem not in stems: rows.append((e, stem, None, None, None, 0, None, 'no stem')); continue
        x = get(stem); t0 = e['t'] + (float(e.get('delay', 1.9)) if ty == 'farthunder' else lead.get(id(e), 0.0) if ty == 'servo' else 0.0); w = 3.0 if ty == 'farthunder' else float(e.get('dur') or WINDOW.get(ty, 0.3)) + (0.08 if ty == 'servo' else 0.0) if ty in ('servo', 'order', 'buzzer') else WINDOW.get(ty, 0.3)      # (a servo's window takes in the click of the joint locking, 20 ms after the move ends)
        t1 = min(D, t0 + w); sig = x
        if stem in BEDDED or ty in APART.get(stem, ()):                     # its stem carries a bed too (or another sound runs into this one): the sound itself is what the layer has with the cue and has not without it, at the level the stem has it
            lay = BEDDED.get(stem, stem); raw_ = alone(cues, lay, ty, e.get('room') if ty == 'servo' else None); full = _ISO[(lay, None)]; i0, i1 = int(max(0, t0 - 0.3) * SR), int(min(D, t1 + 0.3) * SR)
            g_ = float(np.sum(x[i0:i1].astype(np.float64) * full[i0:i1]) / (np.sum(full[i0:i1].astype(np.float64) ** 2) + 1e-20)); sig = raw_ * np.float32(g_)
        rest = mix - sig; S = band_levels(sig, t0, t1); R = band_levels(rest, t0, t1); M1 = band_levels(mix, t0, t1); M0 = band_levels(mix, max(0, t0 - (1.6 if ty == 'farthunder' else 0.35)), t0 - 0.02)
        order_ = np.argsort(S)[::-1]; cum = np.cumsum(S[order_]) / (S.sum() + 1e-30); own = order_[:int(np.searchsorted(cum, 0.7)) + 1]
        rise = 10 * np.log10((M1[own].sum() + 1e-20) / (M0[own].sum() + 1e-20)); snr = 10 * np.log10((S + 1e-20) / (R + 1e-20)); best = int(np.argmax(np.where(S > S.max() * 1e-3, snr, -99)))
        on = None if ty == 'farthunder' else onset(sig, t0)                         # (the thunder has no edge)
        if on is not None and ty == 'servo': on += 1000.0 * lead.get(id(e), 0.0)    # (against its cue, like the others: a servo is laid a little off it, see `lead`)
        first = early(sig, rest, t0) if ty in BLOW else early(sig, rest, t0 + float(e.get('dur') or 0.6) + 0.02) if ty == 'servo' else None      # (a servo: the click of the joint locking as the move ends)
        top = max(snr[best], first if first is not None else -99)
        verdict = 'clear' if top >= 6 else 'audible' if top >= 0 else 'faint' if top >= -6 else 'MASKED'
        rows.append((e, stem, on, float(rise), (float(BANDS[best]), float(snr[best])), int((snr > 0).sum()), first, verdict))
    res['cues_checked'] = []
    for e, stem, on, rise, best, tops, first, verdict in rows:
        nm = e['type'] + (' ' + str(e.get('limb')) if e.get('limb') else '') + (' (' + str(e['kind']) + ')' if e.get('kind') else '')
        P('| %.3f | %s | %s | %.2f | %s | %s | %s | %s | %d of %d | %s | %s |' % (e['t'], nm, e.get('scene') or '', e['gain'], stem, 'n/a' if on is None else '%+.1f' % on, 'n/a' if rise is None else '%+.1f' % rise,
          'n/a' if best is None else '%+.1f dB at %.0f Hz' % (best[1], best[0]), tops, len(BANDS), '' if first is None else '%+.1f dB' % first, verdict))
        res['cues_checked'].append(dict(t=e['t'], type=e['type'], scene=e.get('scene'), gain=e['gain'], stem=stem, onset_ms=on, mix_rise_db=rise, best_band_hz=best and best[0], best_band_snr_db=best and best[1], bands_over=tops, first_20ms_db=first, verdict=verdict))
        if verdict in ('MASKED', 'no stem'): fails.append('%s at %.3f s is %s' % (e['type'], e['t'], verdict.lower()))
        if e['type'] in TIMED and on is not None and abs(on) > 21: fails.append('%s at %.3f s starts %+.1f ms from its cue' % (e['type'], e['t'], on))
    for s in cues['spans']:
        if s['type'] == 'door' and 'cell' in stems:
            x = get('cell'); raw_ = alone(cues, 'cell', 'door'); full = _ISO[('cell', None)]; i0, i1 = int(s['a'] * SR), int(s['b'] * SR); g_ = float(np.sum(x[i0:i1].astype(np.float64) * full[i0:i1]) / (np.sum(full[i0:i1].astype(np.float64) ** 2) + 1e-20)); sig = raw_ * np.float32(g_)
            S = band_levels(sig, s['a'], s['b']); R = band_levels(mix - sig, s['a'], s['b']); snr = 10 * np.log10((S + 1e-20) / (R + 1e-20))
            P('| %.3f - %.3f | door (span) | %s | %.2f | cell | | %+.1f (broadband, against the 1 s before) | %+.1f dB at %.0f Hz | %d of %d | | %s |' % (s['a'], s['b'], s.get('scene') or '', s['gain'], dbr(seg(mix, s['a'], s['b'])) - dbr(seg(mix, s['a'] - 1.0, s['a'])),
              snr.max(), BANDS[int(np.argmax(snr))], int((snr > 0).sum()), len(BANDS), 'clear' if snr.max() >= 6 else 'audible' if snr.max() >= 0 else 'faint'))
        if s['type'] == 'hush':
            beds_ = sum(get(k) for k in ('roomtone', 'crowd', 'rain') if k in stems); a_, b_ = s['a'], s['b']
            P(); P('The hush %.3f - %.3f s (%s): the room %.1f dBFS in the second before it, %.1f in it, %.1f in the second after; the score %.1f, %.1f, %.1f; the whole mix %.1f, %.1f, %.1f dBFS.' % (a_, b_, s.get('scene') or '',
              dbr(seg(beds_, a_ - 1, a_)), dbr(seg(beds_, a_ + 0.5, b_)), dbr(seg(beds_, b_ + 0.9, b_ + 1.9)), dbr(seg(get('score'), a_ - 1, a_)), dbr(seg(get('score'), a_ + 0.5, b_)), dbr(seg(get('score'), b_ + 0.5, b_ + 1.5)),
              dbr(seg(mix, a_ - 1, a_)), dbr(seg(mix, a_ + 0.5, b_)), dbr(seg(mix, b_ + 0.9, b_ + 1.9))))
            res['hush'] = dict(a=a_, b=b_, room=[dbr(seg(beds_, a_ - 1, a_)), dbr(seg(beds_, a_ + 0.5, b_)), dbr(seg(beds_, b_ + 0.9, b_ + 1.9))], mix=[dbr(seg(mix, a_ - 1, a_)), dbr(seg(mix, a_ + 0.5, b_)), dbr(seg(mix, b_ + 0.9, b_ + 1.9))])

    # ---- film-time cue against picture event
    pic = raw.get('picture') or []
    if pic:
        byt = {}
        for e, stem, on, rise, best, tops, first, verdict in rows: byt.setdefault(round(e['t'], 3), []).append((e, on, rise, verdict))
        P(); P('## Film time of each cue against the picture'); P()
        P('What the picture does in the scenes outside the story clock (read from the film\'s own direction by src/film/cues.js), and the cue that goes with it. tau = seconds into the scene.'); P()
        P('| film time | frame | scene | tau | the picture | cue | sound starts (ms from the cue) | in the mix |'); P('|---|---|---|---|---|---|---|---|')
        for p in pic:
            if p.get('t') is None: continue
            hit = [h for h in byt.get(round(p['t'], 3), []) if p.get('cue') and (h[0]['type'] == p['cue'])]
            on = hit[0][1] if hit else None; v = hit[0][3] if hit else ''
            P('| %.3f | %d | %s | %.3f | %s | %s | %s | %s |' % (p['t'], int(math.floor(p['t'] * raw.get('fps', 24) + 1e-6)), p['scene'], p['tau'], p['what'], p.get('cue') or '', '' if on is None else '%+.1f' % on, v))
    if raw.get('dropped'):
        P(); P('Events of the page\'s sheet that a new scene replaces, or that are read from the picture instead:'); P()
        many = {}
        for d in raw['dropped']: many.setdefault((d['type'], d.get('who'), d['why']), []).append(d)
        for (ty_, who_, why_), ds in many.items():
            if len(ds) > 3: P('- %d %s events%s (page %.3f to %.3f s): %s' % (len(ds), ty_, ' of %s' % who_ if who_ else '', min(d['page'] for d in ds), max(d['page'] for d in ds), why_))
            else:
                for d in ds: P('- %s%s at page time %.3f s%s: %s' % (d['type'], ' (%s)' % d['who'] if d.get('who') else '', d['page'], '' if d.get('t') is None else ' (film %.3f s)' % d['t'], d['why']))
    if raw.get('notes'):
        P(); P('Notes written by the cue exporter:'); P()
        for nn in raw['notes']: P('- ' + nn)

    P(); P('## Result'); P()
    if fails: P('FAILED: ' + '; '.join(fails))
    else: P('All hard checks pass: length to the sample, loudness, true peak, no sample at full scale, stems sum to the mix, nothing of the hall in the other places, clean cuts between places, every new cue found in its stem within a frame of its time and none of them masked.')
    P(); P('None of this is listening. The numbers say each sound is there, on time and not buried; they do not say it sounds right.')
    res['fails'] = fails
    open(os.path.join(a.out, 'check_v10.md'), 'w').write('\n'.join(L) + '\n'); json.dump(res, open(os.path.join(a.out, 'check_v10.json'), 'w'), indent=1)

    # ---- pictures: the mix over the stems of each new scene
    if not a.no_plots:
        try:
            import hs_inspect
            hs_inspect.OUT = os.path.abspath(D_); hs_inspect.use_v10(cues); pd = os.path.join(a.out, 'plots'); os.makedirs(pd, exist_ok=True); made = []
            T = lambda k: hs_inspect.Track.get(k)
            def fig(name, title, ta, tb, names):
                trs = [T('mix')] + [T(k) for k in names if k in stems]; made.append(hs_inspect.figure(os.path.join(pd, name + '.png'), title, trs, max(0, ta), min(D, tb), cues, n_fft=2048, strip=34, heights=[200] + [140] * (len(trs) - 1)))
            if pl: fig('places', 'v10: the exterior and the cell, into the hall', pl[0][0], pl[-1][1] + 3, ['outside', 'cell', 'score', 'crowd'])
            for s in hs:
                kinds = set(s.get('cues') or []); names = [k for k in ('body', 'heavy', 'order', 'chairs', 'keys', 'crowd', 'score') if (k == 'body' and kinds & {'servo', 'take', 'paper'}) or (k == 'heavy' and 'ostep' in kinds) or (k == 'order' and kinds & {'order', 'board', 'sting'}) or (k == 'chairs' and 'chair' in kinds) or (k == 'keys' and s['name'] in live) or k in ('crowd', 'score')]
                fig('scene_%s' % s['name'], 'v10 scene %s (film %.2f - %.2f s)' % (s['name'], s['a'], s['b']), s['a'] - 1.0, s['b'] + 1.5, names)
            fig('whole_mix', 'v10: the whole mix', 0, D, [])
            print('wrote %d pictures to %s' % (len(made), show(pd)))
        except Exception as ex: print('no pictures:', ex)
    print('wrote %s and %s' % (show(os.path.join(a.out, 'check_v10.md')), show(os.path.join(a.out, 'check_v10.json'))))
    sys.exit(1 if fails else 0)

if __name__ == '__main__':
    main()
