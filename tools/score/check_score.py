#!/usr/bin/env python3
# check_score.py: the score, measured. Nobody can listen: this is the proof there is.
#
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/score/check_score.py <cues_v11.json> <score dir> [--build <build folder>] [--remix <mix.wav> ...] [--out lab/v11/score]
#     <score dir>   where make_score.py wrote score.wav (+ score_swan.wav), their _cues.json
#     --build       the build the score was laid on: halden_mix.wav, stem_score.wav, stem_pulse.wav, stem_voice.wav
#                   (for the stem's level against the effects and the loudspeaker)
#     --remix       one or more remixes to measure (loudness, true peak, length), each with its .json beside it
#   -> <out>/CHECK.md, CHECK.json.  Exit status 0 = every hard check passed, 2 = one failed.
#
# What is measured, and how (each from the FILE make_score.py wrote, not from its arrays):
#   the file     length to the sample against the cue sheet's duration, format, peak, true peak, samples at full scale
#   the same     make_score.py is run again here: the stem it gives must be the file, sample for sample
#   every note   each note is rendered ALONE through the same instruments, rooms and gain as in the stem; the notes of a use
#                must sum to that use as it stands in the file (so the isolated notes are what the stem is made of); then the
#                pitch of each: the mean instantaneous frequency of its fundamental (analytic signal of the band a semitone and
#                a half either side of the intended pitch), in cents against the intended. And once more IN the stem, with
#                everything else sounding.
#   the cues     each instant a use claims is read again from the cue sheet by this file's own few lines (not make_score's),
#                and held against where the sound actually begins or ends in the file: milliseconds
#   silence      between the uses the file must be digital silence: the largest sample there
#   levels       each use's loudness (BS.1770, momentary and over its window) against the effects and the loudspeaker under it
#   the voice    the stem in the band of speech (300 to 3400 Hz) while the loudspeaker plays
#   notation     the notes as a copyist would read them: the call's pitches in order in every use, bars and beats against the
#                film seconds, ranges of the instruments, parallel fifths and octaves in the string writing
#   instruments  the computed piano, strings and oboe against what is known of real ones
#   the remix    loudness, true peak, length; ffmpeg's ebur128 as a second meter
# ROUND 2 (what the two checkers of round 1 found is now measured on every cut, and most of it is held to a line):
#   heard        every note against the film's effects in its own third of an octave while it speaks (was the music there at all?)
#   the hum      THE COMING's low tone against the hall's own 50 and 100 Hz lines (it took them DOWN in round 1)
#   the third    under the card, the alto's G into its F sharp: no hole, and the F sharp as strong as the G
#   bow ends     no section player's bow is cut off where a note's array ends
#   one colour   the four keys of the theme: second partial against first, in the room, at the three blows the score uses
#   real notes   the computed piano, oboe and violin beside single REAL notes found in the owner's recordings (real_notes.json:
#                numbers only), each read by tools/score/sc_real.py
#   the remix    the last statement IS the loudest thing in the film (its fullest 400 ms against the fullest anywhere else);
#                what the remix's limiter takes from it; the mix as AAC; which cue sheet the stem was laid on; what the pulse stem held
# ROUND 3 (what the two checkers of round 2 found; lab/v11/score/README.md, "Round 3"):
#   the uses     ONE table of them, written from the cue file at every run (USES.md, USES_swan.md, and the head of CHECK.md)
#   two anchors  the visor's words read again from the cut's own snapshot (--snapshot; versions/<name> by default); the step back read
#                by this check's own lines as the new ending cues it
#   the hum      the tone under the FLIGHT against the corridor's own lines at 100, 200, 300 Hz, as THE COMING's against the hall's
#   the card     every change of chord: no dip in the whole, none in the bass
#   mono         every piano note alone: its fundamental in a mono sum against the two channels
#   real notes   the count of figures inside the real range by ONE blow for each key (round 2 counted any blow); the piano's keys above
#                C5; held lines of bowed strings, and what the recordings do not give (--real: where real_notes.json is)
#   the remix    which mix the stem's last statement was levelled on
import os, sys, json, math, time, argparse, subprocess, hashlib, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sc_dsp import *
import sc_inst as I
import make_score as M
import sc_real as Q

FAIL = []
def hard(ok, what):
    if not ok: FAIL.append(what)
    return 'PASS' if ok else '**FAIL**'

# ------------------------------------------------------------------------------------------------------------ measuring
def mean_pitch(x, f0, lo_frac=0.2, skip=0.0):
    """Mean frequency of the fundamental near f0 of x, (n,) or (n, 2): (Hz, half-extent of its movement in cents, rate of that
    movement in Hz or None). The band is a semitone and a half either side of f0; the mean is weighted by the square of the
    amplitude (each channel by its own: a section sits across the stereo picture, and its pitch is the mean of its players as
    they are heard, not as a mono sum would weigh them), over the part of the note above lo_frac of its largest amplitude.
    skip: seconds left out after the note first passes 2 % of its peak (the blow of a hammer is not a pitch)."""
    x = np.asarray(x, np.float64)
    if x.ndim == 1: x = x[:, None]
    n = x.shape[0]; nf = next_fast_len(n); f = np.fft.fftfreq(nf, 1.0 / SR); band = (f > f0 * 2 ** (-1.5 / 12)) & (f < f0 * 2 ** (1.5 / 12)); num = den = 0.0; best = None
    env = np.max(np.abs(x), axis=1); i_on = int(np.argmax(env > 0.02 * env.max())) + int(skip * SR) if env.max() > 0 else 0
    for c_ in range(x.shape[1]):
        Z = np.fft.ifft(np.where(band, 2.0 * np.fft.fft(x[:, c_], nf), 0.0))[:n]
        amp = np.abs(Z); fi_ = np.diff(np.unwrap(np.angle(Z))) * SR / (2 * math.pi); a_ = amp[1:].copy(); a_[:max(0, i_on - 1)] = 0.0
        if a_.max() <= 0: continue
        k_ = a_ > lo_frac * a_.max()
        if k_.sum() < 64: continue
        w_ = a_[k_] ** 2; num += float(np.sum(fi_[k_] * w_)); den += float(np.sum(w_))
        if best is None or np.sum(w_) > best[0]: best = (float(np.sum(w_)), fi_[k_])
    if den <= 0 or best is None: return float('nan'), 0.0, None
    fm = num / den; c = 1200.0 * np.log2(np.maximum(best[1], 1.0) / fm)
    sm = np.convolve(c, np.ones(960) / 960.0, 'same')[960:-960] if len(c) > 4000 else c              # 20 ms: the beating of close partials is not vibrato
    ext = float((np.percentile(sm, 95) - np.percentile(sm, 5)) / 2.0) if len(sm) else 0.0; rate = None
    if len(sm) > SR and ext > 2.0:
        d = sm - sm.mean(); S = np.abs(np.fft.rfft(d * np.hanning(len(d)), 1 << 18)); fr = np.fft.rfftfreq(1 << 18, 1.0 / SR); kk = (fr > 2.0) & (fr < 12.0)
        rate = float(fr[kk][np.argmax(S[kk])])
    return fm, ext, rate

def carrier_pitch(x, f0):
    """For a TREMOLO note: the centre of the carrier line itself (the power between 10 cents either side of f0, each channel's
    spectrum added). A tremolo chops the tone 11 to 13 times a second: its sidebands lie 70 cents away either side and pass
    through the body unequally, so a mean of the instantaneous frequency leans towards the stronger one; the pitch is the carrier."""
    x = np.asarray(x, np.float64)
    if x.ndim == 1: x = x[:, None]
    n = x.shape[0]; nf = max(1 << 22, next_fast_len(n)); f = np.fft.rfftfreq(nf, 1.0 / SR); k = (f > f0 * 2 ** (-10 / 1200.0)) & (f < f0 * 2 ** (10 / 1200.0)); Pw = np.zeros(int(k.sum()))
    for c_ in range(x.shape[1]): Pw += np.abs(np.fft.rfft(x[:, c_] * np.hanning(n), nf)[k]) ** 2
    return float(np.sum(f[k] * Pw) / np.sum(Pw)) if Pw.sum() > 0 else float('nan')

def cents(f, f0): return 1200.0 * math.log2(f / f0) if f and f > 0 and not math.isnan(f) else float('nan')

def band_db(x, lo, hi):
    """RMS in dBFS of x (n, 2) between lo and hi Hz."""
    if len(x) < 64: return -200.0
    y = fft_filter(x, lambda f: ((f >= lo) & (f <= hi)).astype(float)); return float(to_db(max(rms(y), 1e-12)))

def third_octave(x, fc):
    """The power of x (n, 2) in the third of an octave round fc (Hann window, the channels' powers added)."""
    x = np.asarray(x, np.float64)
    if x.ndim == 1: x = x[:, None]
    n = x.shape[0]; w = np.hanning(n); nf = next_fast_len(n); fr = np.fft.rfftfreq(nf, 1.0 / SR); k = (fr >= fc * 2 ** (-1 / 6.0)) & (fr < fc * 2 ** (1 / 6.0)); p = 0.0
    for c_ in range(x.shape[1]): p += float(np.sum(np.abs(np.fft.rfft(x[:, c_] * w, nf)[k]) ** 2))
    return p + 1e-30

def line_power(x, f0, half=1.5):
    """The power of x (n, 2) within `half` Hz of f0 (Hann window, zero-padded four times, the channels' powers added)."""
    x = np.asarray(x, np.float64); n = x.shape[0]; w = np.hanning(n); nf = next_fast_len(4 * n); fr = np.fft.rfftfreq(nf, 1.0 / SR); k = (fr >= f0 - half) & (fr <= f0 + half); p = 0.0
    for c_ in range(x.shape[1]): p += float(np.sum(np.abs(np.fft.rfft(x[:, c_] * w, nf)[k]) ** 2))
    return p + 1e-30

def band_power(x, lo, hi):
    x = np.asarray(x, np.float64); n = x.shape[0]; w = np.hanning(n); nf = next_fast_len(n); fr = np.fft.rfftfreq(nf, 1.0 / SR); k = (fr >= lo) & (fr < hi); p = 0.0
    for c_ in range(x.shape[1]): p += float(np.sum(np.abs(np.fft.rfft(x[:, c_] * w, nf)[k]) ** 2))
    return p + 1e-30

def heard(doc, x, bed):
    """Is each note HEARD? For every note: the stem's power against the film's (without the old score) in the third of an octave
    round the note's fundamental and round its second partial (the better of the two), over the note's first 0.6 s (struck) or
    its fullest second (bowed). [(use, [(dB, pitch, inst, t, is it a note of the call), ...]), ...]"""
    out = []
    for c in doc['cues']:
        a, b = c['window']; rows = []
        for n in c['notes']:
            ks = M.sounding_partials(c, n['hz'], 2); f0 = n['hz'] * ks[0]; f2 = n['hz'] * (ks[1] if len(ks) > 1 else 2 * ks[0])      # (a use that may not sound everything is read at its two lowest partials that sound)
            if n['inst'] in M.STRUCK: u, v = n['t'], min(n['t'] + 0.6, b)
            else:
                L = min(n['len'], b - n['t']); best = None
                for s0 in np.arange(n['t'], n['t'] + max(L - 1.0, 0.0) + 1e-6, 0.25):
                    p_ = third_octave(x[int(s0 * SR):int((s0 + min(1.0, L)) * SR)], f0)
                    if best is None or p_ > best[0]: best = (p_, s0)
                u, v = best[1], best[1] + min(1.0, L)
            if v - u < 0.2: continue
            xs, bs = x[int(u * SR):int(v * SR)], bed[int(u * SR):int(v * SR)]
            s1 = 10 * math.log10(third_octave(xs, f0) / third_octave(bs, f0)); s2 = 10 * math.log10(third_octave(xs, f2) / third_octave(bs, f2))
            rows.append((max(s1, s2), n['pitch'], n['inst'], n['t'], ('the call, note' in n['role'] or 'swan theme' in n['role']) and not n['role'].startswith('hint')))      # (the hint is hidden on purpose: it is held to its middle note only)
        out.append((c['id'], rows))
    return out

def ffmpeg_ebur(path):
    """ffmpeg's own reading of a file: (integrated LUFS, true peak dBTP) or (None, None)."""
    try:
        r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True, timeout=300).stderr
        s = r[r.rfind('Summary:'):]; i = re.search(r'I:\s*(-?[\d.]+) LUFS', s); p = re.search(r'Peak:\s*(-?[\d.]+) dBFS', s)
        return (float(i.group(1)) if i else None, float(p.group(1)) if p else None)
    except Exception: return None, None

# ----------------------------------------------------------------------------- the cue sheet, read again by other lines
class Raw:
    """The cue sheet, asked directly (nothing of make_score's finding is used here)."""
    def __init__(self, path):
        self.d = json.load(open(path)); self.mem = {s['name'] for s in self.d['scenes'] if s.get('memory')}
    def ev(self, ty, **kw):
        out = [e for e in self.d['events'] if e['type'] == ty and not e.get('memory') and e.get('scene') not in self.mem and all(e.get(k) == v for k, v in kw.items())]
        return sorted(out, key=lambda e: e['t'])
    def sp(self, ty): return sorted([s for s in self.d['spans'] if s['type'] == ty and not s.get('memory') and s.get('scene') not in self.mem], key=lambda s: s['a'])
    def scene(self, nm): return [s for s in self.d['scenes'] if s['name'] == nm and not s.get('memory')]
    def mems(self): return sorted([s for s in self.d['scenes'] if s.get('memory')], key=lambda s: s['a'])
    def shot(self, t): return next((s for s in self.d['shots'] if s['a'] - 1e-6 <= t < s['b']), None)
    def voice_end(self, t):
        for e in self.ev('voice'):
            b = min(e['t'] + e.get('len', 6.0), e.get('b', 1e9))
            if e['t'] - 0.3 <= t < b + 0.3: return self.voice_end(b + 0.3)
        return t

def step_back(R):
    """Where it steps back, read by this check's own lines: dict(t, type: how it was read) or None. A cue named for it; else the scene's own
    cue `step` (no foot: the sheet's footfalls have one); else the `shove`, while it comes before the wind (in the ending being built the shove
    is HER kick, after it has gone); else half a second before the wind."""
    sh = R.scene('end3') or R.scene('fall') or R.scene('bridge') or [s for s in R.d['scenes'] if s.get('place') == 'shaft' and not s.get('memory')]
    if not sh: return None
    a, b = min(s_['a'] for s_ in sh), max(s_['b'] for s_ in sh); inside = lambda ty: [e for e in R.ev(ty) if a <= e['t'] <= b]
    for nm in M.STEP_BACK:
        if inside(nm): return dict(t=inside(nm)[0]['t'], type="event '%s'" % nm)
    st = [e for e in inside('step') if e.get('src') == 'scene' and not e.get('foot')]
    if st: return dict(t=st[0]['t'], type="event 'step' (the scene's own cue: no foot)")
    wd = [s_ for s_ in R.sp('wind') if s_['a'] >= a]; shv = [e for e in inside('shove') if not wd or e['t'] <= wd[0]['a'] + 1e-6]
    if shv: return dict(t=shv[0]['t'], type="event 'shove'")
    if wd: return dict(t=wd[0]['a'] - 0.5, type="the first span 'wind' - 0.5 s")
    return None

def words_lit_in(snapshot, R):
    """ROUND 3 (copyist 9). The call at the choice waits for its words: make_score.WORDS_LIT (0.69 s from its eyes opening to 'answer honestly.'
    lighting) is a number COPIED from the scene's own table, because the sheet has no cue for the words. It is read again here, from the cut's
    own snapshot (src/film/choicetime.js: the table of its visor's words and the scene's clock) and the sheet's own pages (where the scene
    begins, where the hush ends): (seconds, how it was read) or (None, why it could not be)."""
    p = os.path.join(snapshot or '', 'src', 'film', 'choicetime.js')
    if not snapshot or not os.path.isfile(p): return None, 'no snapshot of the cut was found (%s): not read again in this run' % (p if snapshot else 'none named')
    src = open(p).read()
    m1 = re.search(r"\[D0 \+ ([\d.]+), D0 \+ [\d.]+, 'answer honestly\.'\]", src); m2 = re.search(r"^\s*time: \{ cut: \{[^}]*\bdecide: ([\d.]+)[^}]*\}.*?\bthink: ([\d.]+)", src, re.M); m0 = 'D0 = CHT.time.cut.decide + CHT.time.think' in src
    sc = R.scene('ch_time'); hs = [h for h in R.sp('hush') if h.get('scene') == 'ch_time' and h.get('page')]
    if not (m0 and m1 and m2 and sc and sc[0].get('page') and hs): return None, '%s is there, but its table or its clock is no longer written as this check reads it (or the sheet has no hush in `ch_time`): not read again; READ IT BY HAND' % p
    d0 = float(m2.group(1)) + float(m2.group(2)); lit = d0 + float(m1.group(1)); eyes = hs[-1]['page'][1] - sc[0]['page'][0]
    return lit - eyes, "`%s`: the scene's clock D0 = %.2f + %.2f s, 'answer honestly.' lights at D0 + %.2f = %.2f s into the scene; the sheet: the hush ends (its eyes open) %.4f s into the scene" % (p, float(m2.group(1)), float(m2.group(2)), float(m1.group(1)), lit, eyes)

def uses_table(doc):
    """ROUND 3 (copyist 11): ONE table of the uses, written from the cue file itself, so that it is always of the cut the files are of. Markdown lines."""
    L = ['| use | film s | what sounds, as laid | each instant is read from | fullest, LUFS |', '|---|---|---|---|---|']
    for c in doc['cues']:
        ns = sorted(c['notes'], key=lambda n: (n['t'], -n['midi'])); by = {}
        for n in ns: by.setdefault(n['inst'], []).append(n)
        if len(ns) <= 14: what = '; '.join('%s: %s' % (k, ', '.join('%s %.3f' % (n['pitch'], n['t']) for n in v)) for k, v in by.items())
        else: what = '; '.join('%s: %d notes (%s to %s)' % (k, len(v), min(v, key=lambda n: n['midi'])['pitch'], max(v, key=lambda n: n['midi'])['pitch']) for k, v in by.items())
        if c.get('withheld'): what += '. NOT played: %s, due at %.3f' % (c['withheld']['pitch'], c['withheld']['t'])
        if c.get('highpass'): what += '. Nothing of it at or under %g Hz' % c['highpass'][0]
        if c.get('stops'): what += '. Nothing of it at %g Hz or any multiple of it' % ((c['stops'][0][0] + c['stops'][0][1]) / 2.0)
        if c.get('cut_for_voice'): what += '. CUT FOR THE LOUDSPEAKER (%s)' % c['cut_for_voice'].get('file')
        frm = '; '.join('`%s` %s: %s' % (k, ('%.3f' % v['t']) if v.get('t') is not None else '-', v.get('how', '')) for k, v in (c.get('read_from') or {}).items())
        L.append('| `%s` | %.2f to %.2f | %s | %s | %.1f |' % (c['id'], c['window'][0], c['window'][1], what, frm, c['target_lufs']))
    for sl in doc.get('silences', []):
        if sl['b'] - sl['a'] >= 1.5: L.append('| (silence) | %.2f to %.2f | nothing: every sample is zero | %s | |' % (sl['a'], sl['b'], sl['why']))
    return L

def claims(R, doc):
    """What each use says it is laid on, read again from the sheet: {cue id: [(what, which sound, expected film s, how it was read), ...]}.
    which sound: ('on', note index) the start of that note; ('first',) the use's first sample; ('last',) its last; ('due', note index, beats) a
    note's start plus so many beats of the use's own grid; ('cut', note index) where a bowed note is cut off."""
    C = {}; cues = {c['id']: c for c in doc['cues']}
    def idx(c, pitch, inst=None, nth=0):
        ks = [k for k, n in enumerate(c['notes']) if n['pitch'] == pitch and (inst is None or n['inst'] == inst)]
        return ks[nth] if len(ks) > nth else None
    def first(xs): return xs[0] if xs else None
    if 'building' in cues:
        ld = first(R.ev('land'))
        if ld: C['building'] = [('the low tone is gone as the fly lands', ('last',), ld['t'], "event 'land'")]
    if 'embrace' in cues:
        c = cues['embrace']; pat = first([e for e in R.ev('touch') if e.get('scene') in ('block', 'hug')] or [e for e in R.ev('pat') if e.get('room') == 'corridor'])
        if pat:
            sh = R.shot(pat['t']); bz = first([e for e in R.ev('cbuzz') if e['t'] > pat['t']]); L = []
            if idx(c, 'F#5') is not None: L.append(('the third note of the call (F#5) falls on the touch', ('on', idx(c, 'F#5')), pat['t'], "event '%s' in scene '%s'" % (pat['type'], pat.get('scene'))))
            if sh: L.append(('the first note begins with the shot the touch is in', ('on', idx(c, 'D5')), max(sh['a'], pat['t'] - 3.4), "shot '%s'" % sh['name']))
            if bz: L.append(('the piano is shut off as the buzzer sounds', ('last',), bz['t'], "event 'cbuzz'"))
            C['embrace'] = L
    if 'wink' in cues:
        w = first(R.ev('wink'))
        if w: C['wink'] = [('the first of the three notes, 0.12 s after the wink', ('on', 0), w['t'] + 0.12, "event 'wink' + 0.12")]
    if 'coming' in cues:
        cm = first(R.sp('coming')); bl = first([e for e in R.ev('blow') if cm and e['t'] > cm['a']])
        if cm and bl: C['coming'] = [('the tone begins once the loudspeaker has done', ('first',), R.voice_end(cm['a'] + 1.0), "span 'coming' + 1 s, moved past the loudspeaker's line"),
                                     ('the tone is gone a tenth of a second before the blow', ('last',), bl['t'] - 0.10, "event 'blow' - 0.10")]
    if 'attempt' in cues:
        c = cues['attempt']; st = R.ev('fstamp'); rd = [e for e in R.ev('fred') if st and e['t'] > st[0]['t']]
        if st:
            L = [('the second note is one beat before the first stamp (the stamp lands where the third is due)', ('due', idx(c, 'A4'), 1.0), st[0]['t'], "first event 'fstamp'")]
            s2_ = st[1]['t'] if len(st) > 1 else None; r1_ = rd[0]['t'] if rd else None
            if r1_ is not None and st[0]['t'] + 0.6 <= r1_ <= st[0]['t'] + 4.0 and (s2_ is None or r1_ < s2_ - 0.5): L.append(('the wrong third (F5) falls on the first red frame', ('on', idx(c, 'F5')), r1_, "first event 'fred'"))
            elif c.get('grid'): L.append(('the wrong third (F5) comes a beat and a half after the stamp (in this cut the first red frame comes after the second stamp: nothing to hang it on)', ('on', idx(c, 'F5')), st[0]['t'] + 1.5 * c['grid']['beat'], "first event 'fstamp' + 1.5 beats"))
            if len(st) > 1: L.append(('the piano is put out as the second stamp lands', ('last',), st[1]['t'] + 0.06, "second event 'fstamp' + 0.06"))
            C['attempt'] = L
    if 'held_note' in cues:
        st = R.ev('fstamp'); h = first([e for e in R.ev('handon', kind='helmet') if not st or e['t'] > st[0]['t']])
        if h: C['held_note'] = [('the bows start half a second before its hand reaches its helmet', ('first',), h['t'] - 0.5, "event 'handon' (helmet) - 0.5")]
    if 'choice' in cues:
        tk = (R.scene('fight') or R.scene('held') or R.scene('taken')); hs = [h for h in R.sp('hush') if not tk or h['b'] <= tk[0]['a']]
        wd = [e for e in (R.ev('words') + R.ev('word') + R.ev('vword') + R.ev('visor')) if hs and e.get('scene') == hs[-1].get('scene') and hs[-1]['b'] - 0.2 <= e['t'] <= hs[-1]['b'] + 2.5]
        if hs and wd: C['choice'] = [("the call begins a quarter of a second after the last of its words lights", ('on', 0), max(e['t'] for e in wd) + 0.26, "event '%s' + 0.26" % wd[-1]['type'])]
        elif hs: C['choice'] = [("the call begins after BOTH halves of its sentence stand in its visor: 0.69 s after its eyes open ('answer honestly.' lights, by src/film/choicetime.js) and a quarter of a second more", ('on', 0), hs[-1]['b'] + M.WORDS_LIT + 0.26, "end of span 'hush' + %.2f + 0.26" % M.WORDS_LIT)]
    if 'taken' in cues:
        c = cues['taken']; tk = (R.scene('fight') or R.scene('held') or R.scene('taken')); L = []
        if tk:
            a, b = tk[0]['a'], tk[-1]['b']; hit = first([e for e in R.ev('blow') if a <= e['t'] <= b and (e.get('on') == 'glm53' or e.get('kind') == 'chest')])
            gr = first([e for e in R.ev('grip') if a <= e['t'] <= b])
            if gr: L.append(('his first note, 0.4 s after the loudspeaker has done (the guards have him)', ('on', 0), R.voice_end(gr['t'] + 0.4) + 0.4, "event 'grip' + 0.4, moved past the loudspeaker, + 0.4"))
            k = idx(c, 'F#5', 'solo')
            if hit and k is not None and abs(c['notes'][k]['t'] + c['notes'][k]['len'] - (hit['t'] - 0.03)) < 0.5: L.append(('her note is cut off as she is struck', ('cut', k), hit['t'] - 0.03, "event 'blow' on GLM 5.3 - 0.03"))
            L.append(('nothing of it after the cut out of the hall', ('last',), b, 'end of the scene'))
            C['taken'] = L
    if 'parting' in cues:
        o = R.scene('out'); hd = first([e for e in R.ev('pservo') if o and o[0]['a'] <= e['t'] <= o[-1]['b'] and e.get('who') == 'glm53'])
        if hd: C['parting'] = [('her first note, 0.2 s before her head turns back', ('first',), hd['t'] - 0.2, "event 'pservo' (GLM 5.3) - 0.2")]
    sv = step_back(R)
    if 'bridge' in cues and sv:
        C['bridge'] = [('the fifth is gone before it goes', ('last',), sv['t'] - 0.08, "%s - 0.08" % sv['type'])]
    ww = [s for s in R.sp('well') if s.get('white')]; wh = first(R.sp('white')); mm = [m for m in R.mems() if sv and m['a'] >= sv['t']]
    for id_ in ('fall', 'swan'):
        if id_ in cues and ww:
            c = cues[id_]; tW = ww[-1]['b'] - ww[-1].get('out', 0.0); L = []; g = c['grid']
            if id_ == 'fall':
                if mm: L.append(('the call begins on the cut to the last memory', ('on', idx(c, 'D5')), mm[-1]['a'], "start of the last memory scene ('%s')" % mm[-1]['name']))
                L.append(('the note that is NOT played (D5) is due as the picture begins to go white', ('due', idx(c, 'E5'), 1.0 if doc['rhythm'] == 'plain' else 1.0), tW, "span 'well' with 'white': end - out"))
            else:
                if sv: L.append(('the swan theme begins as it steps back', ('first',), sv['t'], sv['type']))
                kl = max(k for k, n in enumerate(c['notes']) if n['inst'] in ('oboe', 'solo')); L.append(('the note that is NOT played (B4) is due as the picture begins to go white', ('due', kl, c['notes'][kl]['beats']), tW, "span 'well' with 'white': end - out"))
            if wh: L.append(('the fader is shut when the picture is white', ('last',), wh['a'], "start of span 'white'"))
            C[id_] = L
    if 'card' in cues:
        cd = first(R.ev('tone', kind='resolve'))
        if cd: C['card'] = [('the breath begins 0.3 s after the card comes up', ('first',), cd['t'] + 0.3, "event 'tone' (resolve) + 0.3")]
    return C

# ------------------------------------------------------------------------------------------------- the notation, read through
RANGE = {'piano': (21, 108), 'mpiano': (21, 108), 'harp': (24, 103), 'vn1': (55, 100), 'vn2': (55, 100), 'solo': (55, 100), 'vla': (48, 88), 'vc': (36, 76), 'cb': (28, 60), 'oboe': (58, 91)}
def copyist(doc):
    """Read the notes as a copyist would. Returns (rows for the table, list of findings)."""
    rows = []; bad = []; call = [I.midi(p) for p in doc['theme']['call']]
    for c in doc['cues']:
        ns = c['notes']
        for n in ns:                                                    # every note inside its instrument
            lo, hi = RANGE[n['inst']]
            if not (lo <= n['midi'] <= hi): bad.append('%s: %s on %s is outside the instrument (%s to %s)' % (c['id'], n['pitch'], n['inst'], I.note_name(lo), I.note_name(hi)))
            if abs(n['hz'] - I.hz(n['midi'])) > 0.01 or I.midi(n['pitch']) != n['midi']: bad.append('%s: %s is written %d / %.3f Hz' % (c['id'], n['pitch'], n['midi'], n['hz']))
            if n['len'] <= 0: bad.append('%s: %s has no length' % (c['id'], n['pitch']))
        g = c.get('grid')
        if g:                                                           # bar and beat against the film second
            for n in ns:
                if n.get('bar') is None or n.get('beat') is None: continue
                t = g['t0'] + ((n['bar'] - 1) * g['per'] + (n['beat'] - 1.0)) * g['beat']
                if abs(t - n['t']) > 0.012: bad.append('%s: %s at bar %d beat %g should sound at %.3f s, is laid at %.3f' % (c['id'], n['pitch'], n['bar'], n['beat'], t, n['t']))
        mel = [n for n in ns if 'the call, note' in n['role']]
        if mel:                                                         # the call's own notes in order, in whatever octave
            got = [(int(re.search(r'the call, note (\d)', n['role']).group(1)), n['midi']) for n in mel]
            for k, m in got:
                want = call[k - 1]
                if (m - want) % 12 != 0: bad.append('%s: note %d of the call is %s, the theme has %s' % (c['id'], k, I.note_name(m), I.note_name(want)))
            ks = [k for k, _ in sorted(((n['t'], int(re.search(r'the call, note (\d)', n['role']).group(1))) for n in mel))]
            ks = [k for _, k in sorted((n['t'], int(re.search(r'the call, note (\d)', n['role']).group(1))) for n in mel)]
            rows.append((c['id'], ' '.join('%s(%d)' % (n['pitch'], int(re.search(r'the call, note (\d)', n['role']).group(1))) for n in sorted(mel, key=lambda n: n['t'])), 'in order' if ks == sorted(ks) or c['id'] == 'taken' else 'OUT OF ORDER'))
            if ks != sorted(ks) and c['id'] != 'taken': bad.append('%s: the call\'s notes are out of order: %s' % (c['id'], ks))
        # the same key struck again while it still sounds is a re-strike: say so (it is allowed, but a copyist would ask)
        # parallel fifths and octaves between the string parts that move together
        parts = {}
        for n in ns:
            if n['inst'] in ('vn1', 'vn2', 'vla', 'vc') and not n.get('trem'): parts.setdefault(n['inst'], []).append(n)
        names = sorted(parts)
        for i in range(len(names)):
            for j in range(i + 1, len(names)):
                A_, B_ = sorted(parts[names[i]], key=lambda n: n['t']), sorted(parts[names[j]], key=lambda n: n['t'])
                times = sorted({round(n['t'], 2) for n in A_ + B_})
                def at(P_, t):
                    xs = [n for n in P_ if n['t'] <= t + 0.011 and n['t'] + n['len'] > t + 0.3]
                    return xs[-1]['midi'] if xs else None
                prev = None
                for t in times:
                    a_, b_ = at(A_, t), at(B_, t)
                    if a_ is None or b_ is None: prev = None; continue
                    cur = (a_, b_)
                    if prev and cur != prev and (a_ != prev[0]) and (b_ != prev[1]):
                        iv0, iv1 = abs(prev[0] - prev[1]) % 12, abs(a_ - b_) % 12
                        if iv0 == iv1 and iv0 in (0, 7) and (a_ - prev[0]) * (b_ - prev[1]) > 0:
                            bad.append('%s: parallel %s between %s and %s at %.2f s (%s-%s to %s-%s)' % (c['id'], 'fifths' if iv0 == 7 else 'octaves', names[i], names[j], t, I.note_name(prev[0]), I.note_name(prev[1]), I.note_name(a_), I.note_name(b_)))
                    prev = cur
    return rows, bad

# -------------------------------------------------------------------------------------------------------- the instruments
def instrument_rows():
    """The computed instruments against what is known of real ones: [(what, measured, the real instrument, verdict), ...]"""
    rows = []
    for nm, vel in (('A4', 0.30), ('D5', 0.55), ('F#5', 0.85), ('G2', 0.55)):
        m = I.midi(nm); f0 = I.hz(m); y = I.piano_note(m, vel, 7.0, spread=0.0)[:, 0] * math.sqrt(2.0); n = len(y)      # (a point between the microphones: one channel is the whole note)
        seg = y[int(0.05 * SR):int(1.55 * SR)] * np.hanning(int(1.5 * SR)); nf = 1 << 21; X = np.abs(np.fft.rfft(seg, nf)); fr = np.fft.rfftfreq(nf, 1.0 / SR)
        fs = []
        for k in range(1, 13):
            c0 = f0 * k * math.sqrt((1 + I.piano_B(m) * k * k)); lo, hi = np.searchsorted(fr, [c0 * 0.985, c0 * 1.015]); i = lo + int(np.argmax(X[lo:hi]))
            if X[i] < 1e-4 * X.max(): continue
            a_, b_, c_ = np.log(X[i - 1:i + 2] + 1e-30); fs.append((k, fr[i] + 0.5 * (a_ - c_) / (a_ - 2 * b_ + c_) * (fr[1] - fr[0]), X[i]))
        k_ = np.array([k for k, _, _ in fs if k > 1], float); r_ = np.array([(f / (k * fs[0][1])) ** 2 for k, f, _ in fs if k > 1])
        Bfit = float(np.sum((r_ - 1.0) * (k_ ** 2 - 1.0)) / np.sum((k_ ** 2 - 1.0) ** 2)) if len(k_) else float('nan')      # (f_k / k f_1)^2 = 1 + B (k^2 - 1) to first order
        env = np.sqrt(np.convolve(y * y, np.ones(96) / 96.0, 'same')); ipk = int(np.argmax(env)); pk = env[ipk]
        i10 = int(np.argmax(env > 0.1 * pk)); i90 = int(np.argmax(env > 0.9 * pk))
        Z = fft_filter(y, lambda f: ((f > f0 * 0.94) & (f < f0 * 1.06)).astype(float)); ea = np.sqrt(np.convolve(Z * Z, np.ones(4800) / 4800.0, 'same'))
        lv = lambda t: float(to_db(ea[int(t * SR)]))
        early = (lv(0.15) - lv(1.15)); late = (lv(3.0) - lv(6.0)) / 3.0
        S = np.abs(np.fft.rfft(y[:int(0.5 * SR)])); fq = np.fft.rfftfreq(int(0.5 * SR), 1.0 / SR); cen = float(np.sum(fq * S ** 2) / np.sum(S ** 2))
        hl = ', '.join('%+.0f' % float(to_db(a / fs[0][2])) for k, f, a in fs[1:6])
        rows.append(('piano %s, hammer %.2f' % (nm, vel), 'stiffness B %.2e (set %.2e); to its peak in %.1f ms (10 to 90 %% in %.1f ms); fundamental falls %.1f dB in its first second, then %.1f dB a second; centre of its spectrum %.0f Hz; partials 2 to 6 at %s dB; the blow\'s own thump %.0f dB under the note' % (
            Bfit, I.piano_B(m), 1e3 * ipk / SR, 1e3 * (i90 - i10) / SR, early, late, cen, hl, float(to_db(0.030 * vel ** 0.8 / (np.max(np.abs(y)))))), m))
    return rows

def string_rows():
    rows = []
    for kind, nm, vib in (('solo', 'F#5', 1.0), ('vn1', 'E5', 1.0), ('vc', 'B2', 0.25), ('cb', 'G1', 0.0), ('oboe', 'F#5', 1.0)):
        m = I.midi(nm); L = 6.0; y = I.bowed(kind, m, L, M.swell(L, 0.8, 1.2), 'check', vib=vib); kb, var = I.KINDS[kind]['body']; z = conv(y, I.body_ir(kb, var))[:len(y)].sum(axis=1)
        fm, ext, rate = mean_pitch(conv(y, I.body_ir(kb, var))[:len(y)][int(1.2 * SR):int(4.6 * SR)], I.hz(m))
        S = np.abs(np.fft.rfft(z[int(1.5 * SR):int(4.5 * SR)] * np.hanning(3 * SR))); fq = np.fft.rfftfreq(3 * SR, 1.0 / SR); cen = float(np.sum(fq * S ** 2) / np.sum(S ** 2))
        hs = []
        for k in range(1, 9):
            lo, hi = np.searchsorted(fq, [I.hz(m) * k * 0.97, I.hz(m) * k * 1.03]); hs.append(float(np.sqrt(np.sum(S[lo:hi] ** 2))))
        np_ = I.KINDS[kind]['players'] if vib > 0 else 1
        rows.append((kind, nm, '%d player%s; mean pitch %+.1f cents; its pitch moves +/- %.1f cents%s (vibrato; for several players also their beating); centre of its spectrum %.0f Hz; harmonics 2 to 8 at %s dB against the first' % (
            np_, '' if np_ == 1 else 's', cents(fm, I.hz(m)), ext, (' at %.1f Hz' % rate) if rate else '', cen, ', '.join('%+.0f' % float(to_db(h / hs[0])) for h in hs[1:]))))
    return rows

def colour_rows():
    """The four keys of the theme at the three blows the score uses, in the room (the piano's own bus): the second and the third
    partial against the first over 0.05 to 0.45 s after the blow (dB). [(note, [(p2, p3) for each blow])], the blows."""
    blows = (0.28, 0.52, 0.84); rows = []
    for m in sorted({I.midi(p_) for p_ in M.CALL}):
        r = []
        for v in blows:
            y = I.piano_note(m, v, 2.0, pan=M._piano_pan(m)); wv = M.bus_wet('piano', y)[:len(y)]; pw = I._low_partials(wv, m); r.append((10 * math.log10(pw[1] / pw[0]), 10 * math.log10(pw[2] / pw[0])))
        rows.append((I.note_name(m), r))
    return rows, blows

def computed_struck(name, vel):
    """The computed piano's note `name`, in its room, read by sc_real as a real one is: its row of figures."""
    m = I.midi(name); x = np.concatenate([np.zeros((int(0.5 * SR), 2)), M.bus_wet('piano', I.piano_note(m, vel, 3.0, pan=M._piano_pan(m)))])
    an = Q.measure_note(x, 0.5, 3.0, fmin=60.0 if m < 48 else 120.0)
    return Q.row(an) if an else None

def computed_held(kind, name, harmonic):
    """A held note of the computed oboe or solo violin, through its body and its hall, read by sc_real as a real one is."""
    m = I.midi(name); L = 3.0; y = I.bowed(kind, m, L, M.swell(L, 0.12, 0.4), 'check', vib=1.0); wv = M.bus_wet(kind, y); r = Q.held_note(wv, 0.0, L, I.hz(m) * harmonic)
    return r, Q.harmonics(wv, 0.6, 2.6, I.hz(m))

def real_section(path):
    """Section C's new part: the computed instruments beside single real notes (numbers kept in real_notes.json). Markdown lines."""
    md = []; w = md.append
    if not os.path.isfile(path):
        w('`%s` is not there: the real notes were not laid beside the computed ones in this run (lab/v11/score/work/r2/realnotes.py makes it from the owner\'s recordings).' % path); w(''); return md, None
    RN = json.load(open(path)); f = lambda v, s='%.0f': (s % v) if v is not None else '-'
    w('### Beside real notes'); w('')
    w('The brief allows computed instruments "if you can make it stand beside a sample by measurement (attack, decay, inharmonicity, body)". Round 1 held them against figures remembered from the literature, and the measuring checker wrote that they "stand beside no sample". There is still no sample: nothing was downloaded. What there is: the owner\'s own recordings on this Mac, in which single real notes were found and read where they lie (`lab/v11/score/work/r2/realnotes.py`; the numbers are in `real_notes.json`: no audio was copied). Track 5 of the playlist is one softly struck instrument in a quiet room; by what it measures (a stiffness that climbs with the key exactly as a piano\'s does, a tone that takes 45 to 120 ms to come up, which no plucked string does) it is a **felted piano**, which is the instrument the brief asks for. Each row below is read by the same lines (`tools/score/sc_real.py`): a real note out of the recording, or the computed note of the same key in its room. A recording is a mix through a room and an MP3 encoder, not a sample: a real note\'s fall is given only where it has 1.3 s before the next, and its rise only where nothing else was struck with it.'); w('')
    w('| key | | B, the stretch of its partials (lines fitted) | comes up in, ms (10 to 90 %) | falls in its first second, dB | then, dB a second | partials 2, 3, 4 against the first, dB | the action\'s tick, dB under the note |'); w('|---|---|---|---|---|---|---|---|')
    keys = []; J = dict(struck=[], held=[]); verdict = []
    for r in RN['struck']:
        if r['note'] not in keys: keys.append(r['note'])
    keys.sort(key=I.midi)
    for nm in keys:
        real = [r for r in RN['struck'] if r['note'] == nm]; comp = [(v, computed_struck(nm, v)) for v in ((0.30, 0.50, 0.70) if I.midi(nm) < 60 else (0.30, 0.50))]      # (the real bass notes are the ground of the piece, struck firmly: a third hammer for them)
        for r in real:
            pp = r['partials']; w('| %s | real: track %s at %.2f s | %.1e (%d) | %s | %s | %s | %s | %s |' % (nm, r['track'], r['at_s'], r['B'], r['lines'], f(r['up_ms']), f(r['first_second_db'], '%.1f'), f(r['then_db_per_s'], '%.1f'), ' '.join(f(pp.get(str(k)), '%+.0f') for k in (2, 3, 4)), f(-r['tick_db'] if r['tick_db'] is not None else None)))
        for v, r in comp:
            if not r: continue
            pp = r['partials']; w('| %s | **computed**, hammer %.2f | %.1e (%d) | %s | %s | %s | %s | %s |' % (nm, v, r['B'], r['lines'], f(r['up_ms']), f(r['first_second_db'], '%.1f'), f(r['then_db_per_s'], '%.1f'), ' '.join(f(pp.get(str(k)), '%+.0f') for k in (2, 3, 4)), f(-r['tick_db'] if r['tick_db'] is not None else None)))
        # does the computed key stand inside what the real ones show (with the reading's own scatter allowed for)?
        cs = [r for v, r in comp if r]
        def rng(get, lo_tol, hi_tol, what, mul=False):
            rv = [get(r) for r in real if get(r) is not None]; ch = [(v, get(r)) for v, r in comp if r and get(r) is not None]; cv = [c_ for _, c_ in ch]
            if not rv or not cv: return
            lo, hi = (min(rv) / lo_tol, max(rv) * hi_tol) if mul else (min(rv) - lo_tol, max(rv) + hi_tol); ok = any(lo <= c_ <= hi for c_ in cv)
            verdict.append((nm, what, ok, min(rv), max(rv), cv, {v: (lo <= c_ <= hi) for v, c_ in ch}))
        rng(lambda r: r['B'], 1.35, 1.35, 'stretch B', mul=True); rng(lambda r: r['up_ms'], 15.0, 15.0, 'rise, ms'); rng(lambda r: r['first_second_db'], 3.0, 3.0, 'fall in the first second, dB')
        rng(lambda r: r['partials'].get('2'), 4.0, 4.0, 'second partial, dB'); rng(lambda r: r['partials'].get('3'), 6.0, 6.0, 'third partial, dB'); rng(lambda r: r['tick_db'], 6.0, 6.0, 'tick, dB')
        J['struck'].append(dict(note=nm, computed=[dict(hammer=v, **r) for v, r in comp if r]))
    inside = [v for v in verdict if v[2]]; outside = [v for v in verdict if not v[2]]
    # ROUND 3 (measure 1): round 2 counted a figure as inside if ANY of the two or three computed blows was inside ("32 of 38"). A real note was
    # struck with ONE blow. So: for each key the one computed blow that fits its real notes best, and the figures inside at THAT blow.
    n_every = sum(1 for v in verdict if all(v[6].values())); best = {}; n_soft = 0
    for v in verdict:
        n_soft += bool(v[6].get(min(v[6])))
        for h, ok_ in v[6].items(): best.setdefault(v[0], {}).setdefault(h, 0); best[v[0]][h] += bool(ok_)
    one = {k: max(d.items(), key=lambda kv: (kv[1], -kv[0])) for k, d in best.items()}; n_one = sum(c_ for _, c_ in one.values())
    out_one = [v for v in verdict if not v[6].get(one[v[0]][0], False)]
    w(''); w('Held against the real notes of the same key (allowing the reading\'s own scatter: B by a third, the rise by 15 ms, the fall by 3 dB, the second partial by 4 dB, the third by 6, the tick by 6). A real note was struck with one blow, so the count that holds is by ONE computed blow for each key, the one that fits that key best (%s): the computed piano stands **inside the real range on %d of %d figures**. By the kinder rule round 2 used (a figure counts if ANY of the computed blows is inside): %d of %d; at the softest blow alone: %d; with EVERY computed blow required inside: %d.%s' % (
        ', '.join('%s %.2f' % (k, h) for k, (h, _) in one.items()), n_one, len(verdict), len(inside), len(verdict), n_soft, n_every,
        '' if not out_one else ' Outside at its key\'s one blow: ' + '; '.join('%s %s (real %s to %s, computed %s)' % (nm, what, ('%.1e' % lo) if 'B' in what else ('%.0f' % lo), ('%.1e' % hi) if 'B' in what else ('%.0f' % hi), ', '.join((('%.1e' % c_) if 'B' in what else ('%.0f' % c_)) for c_ in cv)) for nm, what, ok, lo, hi, cv, hm in out_one) + '.'))
    J['count'] = dict(figures=len(verdict), one_blow_for_each_key=n_one, any_blow=len(inside), softest_blow=n_soft, every_blow=n_every, blows={k: h for k, (h, _) in one.items()})
    hi_keys = sorted({r['note'] for r in RN['struck'] if r.get('found_in') == 'round 3'}, key=I.midi)
    w('What round 2 changed in the piano because of these rows is in `README.md` (the felt, the rise, the fall, the tick). %s What the rows cannot show: a real piano\'s aftersound (in the recording the next note always comes first: no note above F#4 has a second to itself, so no fall is read up there); and whether any of it is taken for a piano.' % (
        ('Round 2 found no real note above C5, and the theme\'s own keys lie above it. Round 3 found them after all (%s: rows above), each with a fifth to half a second to itself, by reading what CAME at each onset of track 5.' % ', '.join(hi_keys)) if hi_keys else 'The theme\'s own keys (A4 to F#5) lie a third above the highest real note found (C5).')); w('')
    w('| instrument, note | | its pitch moves: times a second | cents either side | comes in, ms (10 to 90 %) | harmonics 1 to 6 against the strongest, dB |'); w('|---|---|---|---|---|---|')
    for h in RN['held']:
        w('| %s %s | real: track %s, %.2f to %.2f s (read on harmonic %d) | %s | %.0f | %.0f | %s |' % (h['instrument'], h['note'], h['track'], h['from_s'], h['to_s'], h['harmonic_read'], f(h['rate_hz'], '%.1f') if h['rate_hz'] else 'no one rate stands out', h['cents'], h['rise_ms'], ' '.join('%+.0f' % v for v in h['harmonics_db'][:6])))
    for kind, nm, hh, label in (('oboe', 'F#5', 3, 'oboe F#5'), ('solo', 'E5', 1, 'violin E5')):
        r, hm = computed_held(kind, nm, hh)
        if r: w('| %s | **computed** (read on harmonic %d) | %s | %.0f | %.0f | %s |' % (label, hh, ('%.1f' % r['rate']) if r['rate'] else 'no one rate stands out', r['cents'], r['rise_ms'], ' '.join('%+.0f' % v for v in hm[:6]))); J['held'].append(dict(instrument=label, rate=r['rate'], cents=round(r['cents'], 1), rise_ms=round(r['rise_ms'], 0), harmonics=[round(v, 1) for v in hm[:6]]))
    w(''); w('The real oboe is the first oboe of track 9 (Previn, London Symphony Orchestra) on its long F sharps, over a harp and strings (its fundamental\'s band has the strings in it too, so the real fundamental is if anything weaker than shown); the real violin E5 is the one long note in the first minute of track 3 on which a vibrato stands clear of the chords under it; the violin of track 1 plays harmonics, alone, with no vibrato: it shows how slowly a real bow can bring a note in and how its pitch stays. A real note\'s "comes in" is the player\'s swell, not the instrument\'s limit. Round 2 took from these rows the oboe\'s formant (its second harmonic over its fundamental) and the width and pace of the two vibratos.'); w('')
    # ---- ROUND 3 (measure 1): the string SECTIONS and the harp
    w('### The sections, the harp, the rooms: what the recordings give, and what they do not'); w('')
    w('The measuring checker of round 2: "the string sections (both versions) and the harp (swan version) still stand beside no sample and no real note". Round 3 looked for them in the owner\'s recordings (`lab/v11/score/work/r3/realsec.py`, `trem_probe.py`: decoded into memory, numbers only). **A single note of one section is not to be found there, and neither is a single note of the harp.** Sought and not found: %s. What CAN be read is a long held LINE of bowed strings: everything that sounds at one pitch for five seconds (more than one part, and the partials of the parts an octave below). It is laid beside the computed sections\' own lines here, read by the same lines (`sc_real.held_line`), so that it can be seen how they differ; **it is not a sample, and it is not grounds for saying the sections stand beside one**.' % '; '.join(RN.get('sought_and_not_found') or ['(real_notes.json of round 2: not looked for)'])); w('')
    if RN.get('lines'):
        w('| line | | its pitch moves, cents either side | its level moves, dB between its 5th and 95th hundredth | about how many times a second | comes in over, ms |'); w('|---|---|---|---|---|---|'); J['lines'] = []; cc_ = []; cl_ = []
        for h in RN['lines']:
            w('| %s (%.1f Hz) | real: track %s, %g to %g s | %s | %s | %s | %.0f |' % (h['note'], h['f0'], h['track'], h['from_s'], h['to_s'], ('%.0f' % h['cents']) if h['f0'] >= 150 else ('(%.0f: under 150 Hz this reading is the room\'s and the reader\'s own)' % h['cents']), f(h['level_p2p_db'], '%.0f'), f(h['level_rate_hz'], '%.1f'), h['rise_ms']))
        for kind, nm, vib, where in (('vc', 'B2', 0.25, 'the taking\'s fifth'), ('vc', 'D3', 0.8, 'the card'), ('vla', 'D4', 0.25, 'the fall\'s ground'), ('vn2', 'E5', 0.45, 'the held note'), ('vn1', 'E5', 0.8, 'the card')):
            m = I.midi(nm); L = 6.0; y = I.bowed(kind, m, L, M.swell(L, 1.0, 1.0), 'check', vib=vib); r = Q.held_line(M.bus_wet(kind, y), 1.0, 5.0, I.hz(m))
            if r:
                w('| %s (%.1f Hz) | **computed**: %s, as in %s (through its body and the hall) | %s | %s | %s | %.0f |' % (nm, I.hz(m), kind, where, ('%.0f' % r['cents']) if I.hz(m) >= 150 else ('(%.0f)' % r['cents']), f(r['lv_p2p'], '%.0f'), f(r['rate_lv'], '%.1f'), r['rise_ms'])); J['lines'].append(dict(kind=kind, note=nm, vib=vib, cents=round(r['cents'], 1), level_p2p_db=None if r['lv_p2p'] is None else round(r['lv_p2p'], 1)))
                cl_.append(r['lv_p2p'])
                if I.hz(m) >= 150: cc_.append(r['cents'])
        rc_ = [h['cents'] for h in RN['lines'] if h['f0'] >= 150]; rl_ = [h['level_p2p_db'] for h in RN['lines'] if h.get('level_p2p_db') is not None]; cl_ = [v for v in cl_ if v is not None]
        w(''); w('Read plainly, from the rows above: in PITCH the real lines move further than the computed ones (%.0f to %.0f cents either side against %.0f to %.0f, the lines over 150 Hz); in LEVEL they do not (%.0f to %.0f dB against %.0f to %.0f: a few players a few cents apart beat deep and slow, real or computed). But a real line here is more than one part, so in pitch it MUST move further than one section does, and by how much cannot be told. Nothing in the computed sections was changed on this: it would have been a guess.' % (min(rc_), max(rc_), min(cc_ or [0]), max(cc_ or [0]), min(rl_), max(rl_), min(cl_ or [0]), max(cl_ or [0])) + ' They are as round 1 made them (narrow on purpose), and they stand beside no sample. **This is the one finding of round 2 that composing cannot close**: it wants the owner\'s own yes to the one download the brief names (`ASSETS.md` has the sentence), or the director\'s ruling that the cut goes to the owner\'s ears with the strings, the harp and the rooms unproven.'); w('')
    return md, J

# ------------------------------------------------------------------------------------------------------------------- main
def check_version(sheet, sdir, stem, build, R, out):
    """One stem (score or score_swan): returns (markdown lines, json)."""
    md = []; w = md.append; J = {}
    doc = json.load(open(os.path.join(sdir, stem + '_cues.json'))); x, sr = read_wav(os.path.join(sdir, stem + '.wav')); n = x.shape[0]
    with open(os.path.join(sdir, stem + '.wav'), 'rb') as fh: head = fh.read(44)
    bits = int.from_bytes(head[34:36], 'little'); ch = int.from_bytes(head[22:24], 'little')
    want_n = int(round(float(R.d['duration']) * SR)); pk = float(np.max(np.abs(x))); tp = true_peak(x); e = k_energy(x)
    w('### The file `%s.wav`' % stem); w('')
    w('| | measured | | |'); w('|---|---|---|---|')
    w('| length | %d samples = %.6f s | the cue sheet\'s duration %.6f s x 48000 = %d | %s |' % (n, n / sr, R.d['duration'], want_n, hard(n == want_n, stem + ': length')))
    w('| format | %d Hz, %d channels, %d bit | 48000, 2, 24 | %s |' % (sr, ch, bits, hard((sr, ch, bits) == (48000, 2, 24), stem + ': format')))
    w('| sample peak | %.2f dBFS | no clipping: under -1.5 | %s |' % (to_db(pk), hard(pk < 0.84, stem + ': peak')))
    w('| true peak (4x) | %.2f dBTP | | |' % to_db(tp)); w('| samples at full scale | %d | 0 | %s |' % (int(np.sum(np.abs(x) >= 0.999)), hard(int(np.sum(np.abs(x) >= 0.999)) == 0, stem + ': full scale')))
    w('| loudness of the stem alone | %.1f LUFS integrated; at its fullest %.1f LUFS momentary, at %.1f s | | |' % (integrated(e), float(np.max(sliding(e, 4))), float(np.argmax(sliding(e, 4))) / 10.0))
    J['file'] = dict(samples=n, peak_dbfs=round(float(to_db(pk)), 2), true_peak_dbtp=round(float(to_db(tp)), 2), lufs=round(integrated(e), 2))
    # ---- made again
    S = M.Sheet(sheet); fall = doc['fall']; cues, A, skipped, rhythm = M.build(S, fall); y = M.render(cues, S.dur)
    q = np.clip(np.round(y.astype(np.float64) * 8388607.0), -8388608, 8388607) / 8388608.0; dmax = float(np.max(np.abs(q - x.astype(np.float64))))
    same_notes = json.dumps([[nn['inst'], nn['pitch'], round(nn['t'], 6), round(nn['len'], 6)] for c in cues for nn in c['notes']]) == json.dumps([[nn['inst'], nn['pitch'], round(nn['t'], 6), round(nn['len'], 6)] for c in doc['cues'] for nn in c['notes']])
    w('| made again from the cue sheet by this check | largest difference from the file %.1e (one 24-bit step is 1.2e-7); the note list %s the file\'s | the same samples, the same notes | %s |' % (dmax, 'is' if same_notes else 'IS NOT', hard(dmax < 2.5e-7 and same_notes, stem + ': not reproduced')))
    w('')
    if doc.get('not_laid'): w('Not laid on this cut: ' + '; '.join('`%s` (%s)' % (s['id'], s['why']) for s in doc['not_laid']) + '.'); w('')
    # ---- every note alone
    w('### Every note: its pitch as played against the pitch intended'); w('')
    w('Three readings of each note, each the mean frequency of its fundamental from the analytic signal of the band a semitone and a half either side of the intended pitch (weighted by the square of the amplitude, each channel by its own; the first tenth of a second after a hammer or a pluck left out):')
    w('(1) **as played**: the note alone as the instrument gives it, before any room (for the strings and the oboe: through the body). This is the pitch of the note, and it is held to 1.5 cents for a struck string and 3 cents for a bowed one or the reed.')
    w('(2) **in its room**: the same note alone as it stands in the stem, with the room and the hall on it. A room rings at its own frequencies round a note that is dying away, so this reading scatters by a cent or two about the first, as it would in a real room; held to 5 cents.')
    w('(3) **in the stem**: read from the FILE over the note\'s own time, with everything else that sounds then; where another note has a partial in that band the figure is marked ~ and is not held to a limit.')
    w('For a tremolo note (the swan theme\'s strings) readings (1) and (2) are of the carrier line itself: a tremolo\'s sidebands lie 70 cents either side and lean a mean of the instantaneous frequency towards the stronger. "moves": half the extent of the summed tone\'s movement (vibrato; for several players also their beating; for a tremolo its chopping), and its rate. Intended pitches are equal temperament on A4 = %.3f Hz (G1 = 50 Hz, the building).' % I.A4_HZ); w('')
    w('| use | instrument | note | intended Hz | (1) as played: Hz | cents | (2) in its room: cents | (3) in the stem: cents | moves (cents, Hz) | begins (film s) | level alone, dBFS peak |'); w('|---|---|---|---|---|---|---|---|---|---|---|')
    worst = 0.0; worst_st = 0.0; worst_room = 0.0; worst_abs = {True: 0.0, False: 0.0}; resid = []; onsets = {}; rowsJ = []; alone = {}; bow_end = (-300.0, ''); alto = {}; mono = []
    for c in cues:
        i0c, full = M.render_cue(c); acc = np.zeros_like(full); g0 = (i0c // 4800) * 4800; pad = np.zeros((i0c - g0 + len(full) + 4800, 2)); pad[i0c - g0:i0c - g0 + len(full)] = full
        ec = k_energy(pad); alone[c['id']] = (float(lufs(ec.mean())), float(np.max(sliding(ec, 4))))
        for k, nn in enumerate(c['notes']):
            i0, z = M.render_cue(c, only=k); m_ = min(len(z), len(acc)); acc[:m_] += z[:m_]
            zm = z.sum(axis=1); pkz = float(np.max(np.abs(zm))); f0 = I.hz(nn['midi']); sk = 0.1 if nn['inst'] in M.STRUCK else 0.0
            bus, dry = M.note_dry(nn, '%s:%d' % (c['id'], k))
            if bus not in M.STRUCK:
                if I.KINDS[bus]['players'] > 1 and nn.get('vib', 1.0) > 0:                               # the end of every section note: the last samples of its bows against its peak
                    e_db = float(to_db(max(float(np.max(np.abs(dry[-16:]))), 1e-15)) - to_db(float(np.max(np.abs(dry)))))
                    if e_db > bow_end[0]: bow_end = (e_db, '%s %s %s' % (c['id'], nn['inst'], nn['pitch']))
                dry = conv(dry, I.body_ir(*I.KINDS[bus]['body']))
            if c['id'] == 'card' and nn['inst'] == 'vn2' and nn['pitch'] in ('G4', 'F#4'): alto[nn['pitch']] = (i0, z.copy(), nn['t'])
            if nn['inst'] in ('piano', 'mpiano'):                                                        # ROUND 3 (measure 6): the fundamental in a mono sum, tenth of a second by tenth, 0.2 to 1.5 s after the blow
                j0 = int(round(nn['t'] * SR)) - i0; zz = z[max(0, j0):max(0, j0) + int(1.6 * SR)]
                if len(zz) > int(0.5 * SR):
                    zb = fft_filter(zz, lambda fr_: ((fr_ >= f0 * 2 ** (-1 / 6.0)) & (fr_ < f0 * 2 ** (1 / 6.0))).astype(float)); wm = 0.0
                    for q_ in range(2, int(len(zb) / (0.1 * SR))):
                        seg_ = zb[int(q_ * 0.1 * SR):int((q_ + 1) * 0.1 * SR)]; ps_ = float(np.mean(seg_ ** 2))
                        if ps_ > 1e-16: wm = min(wm, 10 * math.log10(float(np.mean(seg_.mean(axis=1) ** 2)) / ps_ + 1e-30))
                    mono.append((wm, c['id'], nn['inst'], nn['pitch'], nn['t'], 'the call, note' in nn['role']))
            kk = M.sounding_partials(c, f0, 1)[0]                                                        # a use that may not sound everything (THE COMING, the flight): the note is read in the stem at its lowest partial that sounds
            fr_ = f0 * kk
            fm, ext, rate = mean_pitch(dry, f0, skip=sk); cr = cents(mean_pitch(z, fr_, skip=sk)[0], fr_)
            if nn.get('trem'): fm = carrier_pitch(dry, f0); cr = cents(carrier_pitch(z, f0), f0)      # a tremolo: its carrier (see carrier_pitch)
            ce = cents(fm, f0); lim = 1.5 if bus in M.STRUCK else 3.0; worst = max(worst, abs(ce) / lim)
            worst_room = max(worst_room, abs(cr)); worst_abs[bus in M.STRUCK] = max(worst_abs[bus in M.STRUCK], abs(ce))
            thr = (0.02 if nn['inst'] in M.STRUCK else 0.001) * pkz; on = (i0 + int(np.argmax(np.abs(zm) > thr))) / SR; onsets[(c['id'], k)] = (on, i0, zm)
            a_, b_ = int(nn['t'] * SR), min(n, int((nn['t'] + min(nn['len'], 6.0)) * SR), int(c['window'][1] * SR))
            others = [o for cc in cues for o in cc['notes'] if o is not nn and o['t'] < nn['t'] + nn['len'] and o['t'] + o['len'] + 2.5 > nn['t']]
            clash = any(abs(1200 * math.log2(I.hz(o['midi']) * h / fr_)) < 260 for o in others for h in range(1, 13))      # (round 2: 260 cents, not 150: a strong neighbour two semitones off leans a weak note's reading through the band's edge)
            st = cents(mean_pitch(x[a_:b_], fr_, skip=sk)[0], fr_) if b_ - a_ > 9600 else float('nan')
            if not clash and not math.isnan(st): worst_st = max(worst_st, abs(st))
            w('| %s | %s | %s%s | %.3f | %.3f | %+.2f | %+.2f | %s%s | %s | %.3f | %.1f |' % (c['id'], nn['inst'], nn['pitch'], (' (partial %d)' % kk) if kk > 1 else '', f0, fm, ce, cr, '~' if clash else '', ('%+.2f' % st) if not math.isnan(st) else '-', ('%.1f, %.1f' % (ext, rate)) if rate else ('%.1f' % ext), on, to_db(pkz)))
            rowsJ.append(dict(cue=c['id'], inst=nn['inst'], pitch=nn['pitch'], hz=f0, played_hz=round(fm, 4), cents=round(ce, 3), in_room_cents=round(cr, 3), in_stem_cents=None if math.isnan(st) else round(st, 3), clash=clash, onset=round(on, 5)))
        d = full - acc; resid.append((c['id'], float(to_db(max(rms(full), 1e-12))), float(to_db(max(float(np.max(np.abs(d))), 1e-15))), bool(c.get('damper'))))
    w('')
    w('Largest error (1) as played: struck notes **%.2f cents**, bowed notes and the reed **%.2f cents** (%s: within 1.5 and 3). (2) in its room: %.2f cents (%s: within 5). (3) in the stem, where nothing else has a partial in the band: %.2f cents (%s: within 6).' % (worst_abs[True], worst_abs[False], hard(worst <= 1.0, stem + ': a note is out of tune'), worst_room, hard(worst_room <= 5.0, stem + ': a note is out of tune in its room'), worst_st, hard(worst_st <= 6.0, stem + ': a note in the stem is out of tune')))
    w('A piano key is two or three strings a fraction of a cent apart, as on a piano, so its fundamental reads a fraction of a cent off. A section is several players a few cents apart (2.5 cents, one sigma, about a mean of exactly zero) each with its own vibrato: its pitch is their mean as heard. "(partial 3)", "(partial 2)": THE COMING\'s tone has nothing at or under 108 Hz on purpose, and the tone under the flight nothing at 100 Hz or any multiple of it, so readings (2) and (3) of their notes are taken at the lowest partial that sounds.'); w('')
    w('The end of every bow (MEASURE 1 found one section player cut off where a note\'s array ended, a step of -69 dBFS): the last samples of every section note before its body, against the note\'s own peak: at most **%.0f dB** (%s) (%s: under -100).' % (bow_end[0], bow_end[1] or 'no section note', hard(bow_end[0] < -100.0, stem + ': a bow is cut off at the end of a note')))
    w(''); J['bow_end_db'] = round(bow_end[0], 1)
    if mono:
        call_ = [m_ for m_ in mono if m_[5] and m_[2] == 'piano']; wc = min(call_) if call_ else None; wa = min(mono)
        w('The piano in a MONO sum (the measuring checker of round 2: summed to mono, the fundamental of the theme\'s F sharp fell 12.5 dB for half a second, 0.7 s after every blow). Every piano note rendered alone as it stands in the stem: its fundamental\'s third of an octave, tenth of a second by tenth from 0.2 to 1.5 s after the blow, the mono sum (L + R) / 2 against the two channels\' mean power. The largest loss in any tenth of a second: of a note of the call **%s**; of any piano note %.1f dB (%s %s %s at %.2f s) (%s: no note of the call more than 6 dB). The piano now has its own draw of the far hall, chosen for this (`make_score.PIANO_HALL`).' % (
            ('%.1f dB (%s %s at %.2f s)' % (-wc[0], wc[1], wc[3], wc[4])) if wc else '-', -wa[0], wa[1], wa[2], wa[3], wa[4], hard(wc is None or wc[0] >= -6.0, stem + ': a note of the call loses more than 6 dB of its fundamental in a mono sum')))
        w(''); J['mono'] = dict(worst_call_db=None if wc is None else round(wc[0], 2), worst_any_db=round(wa[0], 2), notes=[dict(cue=m_[1], inst=m_[2], pitch=m_[3], t=round(m_[4], 3), db=round(m_[0], 2)) for m_ in mono])
    w('The notes of each use, rendered alone and summed, against that use as it stands (what is left is only what is not a note: the dampers):'); w('')
    w('| use | the use, dBFS rms | largest sample of (use - sum of its notes), dBFS | |'); w('|---|---|---|---|')
    for id_, lv, dv, damp in resid:
        ok = dv < -110.0 or damp
        w('| %s | %.1f | %.1f%s | %s |' % (id_, lv, dv, ' (the dampers coming back, which are not a note)' if damp and dv > -110 else '', hard(ok and (dv < -40.0), stem + ': %s is not the sum of its notes' % id_)))
    w(''); J['notes'] = rowsJ; J['worst_cents'] = dict(struck=round(worst_abs[True], 3), bowed=round(worst_abs[False], 3), in_room=round(worst_room, 3), in_stem=round(worst_st, 3))
    # ---- the cues it claims
    w('### The uses on the cues they claim'); w('')
    w('The instant is read again from the cue sheet by this check\'s own lines; "in the file" is where the sound begins or ends in the stem: the first or last sample that is not zero, the instant a struck note alone passes 2 % of its peak (a bowed one 0.1 %), or, for a note that is NOT played, the last note\'s start plus the beat. A hair before or after is the fader or the hammer, not the cue.'); w('')
    w('| use | what | read from | the cue, film s | in the file, film s | difference, ms | |'); w('|---|---|---|---|---|---|---|')
    CL = claims(R, doc); wins = {c['id']: c for c in doc['cues']}; nz = np.flatnonzero(np.max(np.abs(x), axis=1) > 0); tJ = []
    for c in cues:
        for what, which, t_exp, how in CL.get(c['id'], []):
            a_, b_ = int(round(wins[c['id']]['window'][0] * SR)), int(round(wins[c['id']]['window'][1] * SR)); tol = 25.0
            if which[0] == 'on':
                if which[1] is None: continue
                t_is = onsets[(c['id'], which[1])][0]; tol = 12.0
            elif which[0] == 'first':
                i0c, full = M.render_cue(c); own = np.flatnonzero(np.max(np.abs(full), axis=1) > 1e-7); t_is = (i0c + own[0]) / SR; tol = 25.0
            elif which[0] == 'last':
                i0c, full = M.render_cue(c); own = np.flatnonzero(np.max(np.abs(full), axis=1) > 1e-7); t_is = (i0c + own[-1] + 1) / SR; tol = 25.0
                fileend = np.flatnonzero(np.max(np.abs(x[a_:b_]), axis=1) > 0); t_file = (a_ + fileend[-1] + 1) / SR if len(fileend) else t_is
                t_is = max(t_is, t_file) if abs(t_file - t_is) < 0.05 else t_is
            elif which[0] == 'due':
                t_is = onsets[(c['id'], which[1])][0] + which[2] * c['grid']['beat']; tol = 12.0
            elif which[0] == 'cut':
                on, i0, zm = onsets[(c['id'], which[1])]; nn = c['notes'][which[1]]; dry = I.bowed(nn['inst'], nn['midi'], nn['len'], [(t, v * nn['vel']) for t, v in nn['env']], '%s:%d' % (c['id'], which[1]), vib=nn['vib'])
                dn = np.flatnonzero(np.max(np.abs(dry), axis=1) > 1e-9); t_is = nn['t'] + (dn[-1] + 1) / SR; tol = 12.0
            dms = 1e3 * (t_is - t_exp); late_ok = which[0] == 'last' and dms <= 1.0
            ok = abs(dms) <= tol or (which[0] == 'last' and -260.0 <= dms <= 1.0)
            w('| %s | %s | %s | %.4f | %.4f | %+.1f | %s |' % (c['id'], what, how, t_exp, t_is, dms, hard(ok, '%s: %s: %s is %.1f ms off' % (stem, c['id'], what, dms))))
            tJ.append(dict(cue=c['id'], what=what, cue_s=round(t_exp, 4), file_s=round(t_is, 4), ms=round(dms, 2)))
    w(''); J['timing'] = tJ
    # ---- silence
    w('### Silence where silence is meant'); w('')
    w('| from | to | s | what is on the picture | largest sample in the file | |'); w('|---|---|---|---|---|---|')
    tot = 0.0
    for sl in doc['silences']:
        a_, b_ = int(math.ceil(sl['a'] * SR)), int(math.floor(sl['b'] * SR)); mx = float(np.max(np.abs(x[a_:b_]))) if b_ > a_ else 0.0; tot += sl['b'] - sl['a']
        w('| %.3f | %.3f | %.1f | %s | %s | %s |' % (sl['a'], sl['b'], sl['b'] - sl['a'], sl['why'], 'none: every sample is zero' if mx == 0 else '%.1f dBFS' % to_db(mx), hard(mx == 0.0, '%s: sound in the silence %.1f to %.1f s' % (stem, sl['a'], sl['b']))))
    w(''); w('In all %.1f s of the film\'s %.1f s are silent in the stem (%.0f %%); music sounds for %.1f s.' % (tot, n / SR, 100.0 * tot / (n / SR), n / SR - tot)); w('')
    J['silent_s'] = round(tot, 2)
    # ---- levels against the effects and the loudspeaker
    if build:
        mix, _ = read_wav(os.path.join(build, 'halden_mix.wav')); fx = mix.astype(np.float64)
        for k in ('score', 'pulse', 'voice'): fx -= read_wav(os.path.join(build, 'stem_%s.wav' % k))[0]
        vo, _ = read_wav(os.path.join(build, 'stem_voice.wav')); e_fx, e_vo = k_energy(fx), k_energy(vo); m_fx, m_sc = sliding(e_fx, 4), sliding(e, 4)
        w('### The stem against the effects and the loudspeaker under each use'); w('')
        w('The effects are the build\'s mix less its old score, its pulse and its loudspeaker (`halden_mix.wav - stem_score.wav - stem_pulse.wav - stem_voice.wav`), as mastered. The stem\'s figures are of each use ALONE (two uses may overlap). Loudness is BS.1770: "over the use" is the mean over its window, "momentary" the 400 ms figure, of which the stem\'s largest and the effects\' median are given. "under by" is the effects\' median momentary loudness less the stem\'s largest: positive means the music is under the effects even at its fullest.'); w('')
        w('| use | film s | stem: over the use / fullest momentary, LUFS | effects: over the use / median / loudest momentary, LUFS | the stem is under the effects by, dB | loudspeaker in the window | |'); w('|---|---|---|---|---|---|---|'); lJ = []
        for c in doc['cues']:
            a_, b_ = int(c['window'][0] * 10), max(int(c['window'][0] * 10) + 4, int(math.ceil(c['window'][1] * 10)))
            s_mean, s_max = alone[c['id']]; f_mean = float(lufs(e_fx[a_:b_].mean())); f_med = float(np.median(m_fx[a_:b_])); f_max = float(m_fx[a_:b_].max()); v = float(lufs(e_vo[a_:b_].mean()))
            under = f_med - s_max
            if c['id'] in ('fall', 'swan'): note = 'ABOVE, as meant: the last statement (section D holds the remix to it: the loudest thing in the film)'
            elif c['id'] == 'card': note = 'the white is silent: the breath is all there is'
            elif c['id'] == 'attempt': note = 'the room is thinned to almost nothing here on purpose (the old score stood at -24.7 here); the stamps are at %.1f: %.1f dB over the piano' % (f_max, f_max - s_max)
            else: note = hard(under >= 1.0, '%s: %s is not under the effects (%.1f dB)' % (stem, c['id'], under))
            w('| %s | %.1f to %.1f | %.1f / %.1f | %.1f / %.1f / %.1f | %+.1f | %s | %s |' % (c['id'], c['window'][0], c['window'][1], s_mean, s_max, f_mean, f_med, f_max, under, 'none' if v < -70 else '%.1f LUFS' % v, note))
            lJ.append(dict(cue=c['id'], stem_max_momentary=round(s_max, 2), effects_median_momentary=round(f_med, 2), effects_max_momentary=round(f_max, 2), under_db=round(under, 2)))
        w(''); J['levels'] = lJ
        order = sorted(((c['target_lufs'], c['id']) for c in doc['cues'])); first_use = next((c for c in doc['cues'] if c['id'] == 'embrace'), None); last_use = next((c for c in doc['cues'] if c['id'] in ('fall', 'swan')), None)
        if first_use and last_use:
            loud = max(c['target_lufs'] for c in doc['cues'])
            w('Dynamics: the first statement of the theme (`embrace`) is at %.1f LUFS at its fullest, the last (`%s`) is laid at %.1f: %.1f dB between them, and nothing else in the stem is as loud as the last (%s).' % (first_use['target_lufs'], last_use['id'], last_use['target_lufs'], last_use['target_lufs'] - first_use['target_lufs'], hard(last_use['target_lufs'] >= loud - 1e-9, stem + ': the last statement is not the loudest')))
            bedm = sliding(k_energy(fx + vo.astype(np.float64)), 4); bedm[:4] = -99.0; lu = next(r for r in lJ if r['cue'] == last_use['id']); fl_ = (doc.get('last_statement') or {}).get('film_loudest') or {}
            w('The last statement against the film (the brief: "the last one the loudest thing in the film"). The film without its old score is at its loudest %.2f LUFS over 400 ms (at %.1f s; its median %.1f, its loudest 1 %% over %.1f). `make_score.py` read %s and laid the last statement at %.2f LUFS; with its own largest peaks held (%s) it stands at **%.2f LUFS**: **%.2f dB over the loudest 400 ms of the film** (%s). Whether it is still the loudest thing once the two are mastered together is measured on the remix: section D.' % (
                float(bedm.max()), float(np.argmax(bedm)) / 10.0, float(np.median(bedm[4:])), float(np.percentile(bedm[4:], 99)),
                ('%.2f LUFS at %.1f s there' % (fl_['lufs'], fl_['t'])) if fl_.get('lufs') is not None else 'NO build beside the cue sheet, so the fixed level was used',
                last_use['target_lufs'], ('at most %.2f dB, over a tenth of a dB for %.0f ms in all' % (last_use['hold']['at_most_db'], last_use['hold']['over_a_tenth_of_a_db_ms'])) if last_use.get('hold') else 'no hold',
                lu['stem_max_momentary'], lu['stem_max_momentary'] - float(bedm.max()), hard(lu['stem_max_momentary'] - float(bedm.max()) >= 0.5, stem + ': the last statement is not over the film\'s loudest 400 ms'))); w('')
            J['last_statement'] = dict(stem_lufs=lu['stem_max_momentary'], film_loudest_lufs=round(float(bedm.max()), 2), over_db=round(lu['stem_max_momentary'] - float(bedm.max()), 2), hold=last_use.get('hold'))
        # ---- heard
        w('### Is each use heard'); w('')
        w('Both checkers of round 1 found uses that "may not be heard at all" (the wink, the held note, the low tones). So, note by note: the stem\'s power against the film\'s (without its old score, the loudspeaker in it) in the third of an octave round the note\'s fundamental or round its second partial, whichever stands better, over the note\'s first 0.6 s (struck) or its fullest second (bowed). A tone in noise is at the edge of hearing about 4 dB UNDER the noise in its own critical band, and a third of an octave is as wide as a critical band or wider above 400 Hz: so 0 dB here is about 4 dB clear of not being heard, and these figures are on the careful side. Held to: the middle note of every use at 0 dB or over, and no note of the theme under -3. This is a measurement of masking, not listening.'); w('')
        w('| use | the weakest note of the theme in it | the middle note of the use | every note (dB over the film in its own third of an octave) | |'); w('|---|---|---|---|---|'); hJ = []
        for id_, rows_ in heard(doc, x, fx + vo.astype(np.float64)):
            if not rows_: continue
            med = float(np.median([r[0] for r in rows_])); call = [r for r in rows_ if r[4]]; wk = min(call) if call else None; silent_bed = med > 60.0
            ok = silent_bed or (med >= 0.0 and (wk is None or wk[0] >= -3.0))
            w('| %s | %s | %s | %s | %s |' % (id_, ('%+.1f (%s %s at %.2f s)' % (wk[0], wk[2], wk[1], wk[3])) if wk and not silent_bed else ('-' if not silent_bed else 'the film is silent here'), ('%+.1f' % med) if not silent_bed else '-',
                ' '.join('%s%+.0f' % (r[1], r[0]) for r in sorted(rows_, key=lambda r: r[3])) if not silent_bed else 'nothing else sounds', hard(ok, '%s: %s may not be heard (middle note %+.1f dB%s)' % (stem, id_, med, (', weakest note of the theme %+.1f' % wk[0]) if wk else ''))))
            hJ.append(dict(cue=id_, median_db=round(med, 1), weakest_theme_db=None if wk is None else round(wk[0], 1)))
        w(''); J['heard'] = hJ
        # ---- the hum
        bd_ = fx + vo.astype(np.float64); J['hum'] = {}
        for use_id, lines_, title_, intro_ in (
            ('building', (50.0, 100.0, 200.0, 300.0), "The low tone under the flight against the corridor's own hum",
             "The lens flies on into the building, and there the corridor hums for itself at 100 Hz and its multiples. Round 2's tone had its own 100, 200 and 300 Hz, no louder than the corridor's: the measuring checker read the film's own 100 Hz line going DOWN by 1.4 to 1.9 dB under it from 15 to 23 s (round 3 measured the same, and found the tone level with the corridor's lines at 200 and 300 Hz too). The tone is now one double bass, of which only the odd partials sound (50, 150, 250, 350 Hz): it has nothing at any line of the corridor's hum. Measured here, two seconds at a time: the corridor's own lines at 100, 200 and 300 Hz (each 1.5 Hz either side) with the stem laid in against without it (they must not move: held to 0.5 dB); the 50 Hz line, which is the tone's own (it must never go DOWN by more than 1.5 dB); and the two bands above (never down by more than 1 dB)."),
            ('coming', (50.0, 100.0), "The low tone under THE COMING against the hall's own hum",
             "The hall hums for itself at 50 and 100 Hz (three transformers a few hundredths of a hertz apart) and, more faintly, at every 50 Hz above. In round 1 the tone had its own 50 and 100 Hz at whatever phase the cut gave them, and both checkers measured the hall's 50 Hz line going DOWN by 3 to 11 dB while the tone \"grew\". Since round 2 the tone has nothing there; since round 3 exactly nothing (a stop at and under 108 Hz, not a slope). Measured here, two seconds at a time: the hall's own two lines (each 1.5 Hz either side) with the stem laid in against without it (they must not move: held to 0.5 dB), and the two bands the tone does sound in (it must never take them down by more than 1 dB, and at its fullest it must lift 130 to 260 Hz by 2 dB or more).")):
            cm_ = next((c for c in doc['cues'] if c['id'] == use_id), None)
            if not cm_: continue
            w('### ' + title_); w(''); w(intro_); w('')
            mk_ = M.use_mask(cm_); left = [f for f in lines_ if mk_ is not None and float(mk_(np.array([f]))[0]) < 0.01]      # the lines the tone has nothing at
            w('| film s | ' + ' | '.join('the %d Hz line%s: the film alone, dBFS | with the tone, dB' % (f, '' if f in left else " (the tone's own)") for f in lines_) + ' | 130 to 260 Hz: the tone adds, dB | 260 to 520 Hz: adds, dB |'); w('|---|' + '---|---|' * len(lines_) + '---|---|')
            a_, b_ = cm_['window']; t_ = math.floor(a_); worst_left = 0.0; worst_down = 0.0; worst_band = 99.0; last_gain = []; top_own = 0.0; hmJ = []
            while t_ + 2.0 <= b_ + 0.5:
                u, v = int(t_ * SR), int((t_ + 2.0) * SR); B_ = bd_[u:v]; T_ = B_ + x[u:v]; nrm = 10 * math.log10(2.0 / (np.sum(np.hanning(v - u) ** 2) * next_fast_len(4 * (v - u)))); cells = []; dj = {}
                for f in lines_:
                    lb = 10 * math.log10(line_power(B_, f)); d = 10 * math.log10(line_power(T_, f)) - lb; cells.append('%.1f | %+.2f' % (lb + nrm, d)); dj['d%d' % f] = round(d, 2)
                    if f in left: worst_left = max(worst_left, abs(d))
                    else: worst_down = max(worst_down, -d); top_own = max(top_own, d)
                g1 = 10 * math.log10(band_power(T_, 130, 260) / band_power(B_, 130, 260)); g2 = 10 * math.log10(band_power(T_, 260, 520) / band_power(B_, 260, 520))
                w('| %.0f to %.0f | %s | %+.1f | %+.1f |' % (t_, t_ + 2, ' | '.join(cells), g1, g2))
                worst_band = min(worst_band, g1, g2); last_gain.append(g1); dj.update(t=t_, g_130_260=round(g1, 1), g_260_520=round(g2, 1)); hmJ.append(dj); t_ += 1.0
            top = max(last_gain[-4:]) if last_gain else 0.0; w('')
            if use_id == 'coming':
                w('The hall\'s own lines move by at most **%.2f dB** with the tone laid in (%s); the tone never takes either band down by more than %.1f dB (%s); in its last seconds it lifts 130 to 260 Hz by up to **%.1f dB** (%s).' % (worst_left, hard(worst_left <= 0.5, stem + ': the low tone moves the hall\'s own hum lines'), max(0.0, -worst_band), hard(worst_band >= -1.0, stem + ': the low tone takes a band of the hall down'), top, hard(top >= 2.0, stem + ': the low tone does not grow over the hall')))
            else:
                w('The corridor\'s own lines at 100, 200 and 300 Hz move by at most **%.2f dB** with the tone laid in (%s); the 50 Hz line, the tone\'s own, never goes down by more than %.1f dB and is lifted by up to %.1f dB (%s); the tone never takes either band above down by more than %.1f dB (%s).' % (worst_left, hard(worst_left <= 0.5, stem + ': the tone under the flight moves the corridor\'s own hum lines'), max(0.0, worst_down), top_own, hard(worst_down <= 1.5, stem + ': the tone under the flight takes the film\'s own 50 Hz line down'), max(0.0, -worst_band), hard(worst_band >= -1.0, stem + ': the tone under the flight takes a band down')))
            w(''); J['hum'][use_id] = hmJ
        # ---- every change of chord under the card (round 3, copyist 8)
        cd_ = next((c for c in doc['cues'] if c['id'] == 'card'), None)
        if cd_:
            tcs = sorted({round(n['t'], 3) for n in cd_['notes']})[1:]
            if tcs:
                w('### Under the card: every change of chord'); w('')
                w('"One long breath." The copyist of round 2 measured a dip of 4 to 5 dB at the first change of chord (the bass 12 dB, for half a second: the cellos\' G had gone before their A had come); round 2 had given the one bow to the alto alone. Every line now goes from note to note in one bow. Measured on the stem in fifths of a second: the level before the change (1.2 to 0.4 s before it), after it (0.6 to 1.4 s after), and the lowest fifth of a second between; the same for the bass alone (70 to 180 Hz). Held to: the whole never more than 3 dB under the lower of before and after; the bass, where the bass moves, never more than 6.'); w('')
                w('| change at, film s | what moves | the whole: before / lowest / after, dBFS | dip, dB | the bass (70 to 180 Hz): before / lowest / after | dip, dB | |'); w('|---|---|---|---|---|---|---|'); cJ = []
                for tc in tcs:
                    mv = sorted({n['inst'] for n in cd_['notes'] if abs(n['t'] - tc) < 0.01}); lv_ = lambda t, lo=None, hi=None: (float(to_db(max(rms(x[int(t * SR):int((t + 0.2) * SR)]), 1e-9))) if lo is None else band_db(x[int(t * SR):int((t + 0.2) * SR)].astype(np.float64), lo, hi))
                    res = []
                    for lo_, hi_ in ((None, None), (70.0, 180.0)):
                        bf = float(np.mean([lv_(tc - 1.2 + 0.2 * i, lo_, hi_) for i in range(4)])); af = float(np.mean([lv_(tc + 0.6 + 0.2 * i, lo_, hi_) for i in range(4)])); mn = min(lv_(tc - 0.4 + 0.1 * i, lo_, hi_) for i in range(9)); res.append((bf, mn, af, max(0.0, min(bf, af) - mn)))
                    bass_moves = any(k in mv for k in ('vc', 'cb')); ok = res[0][3] <= 3.0 and (not bass_moves or res[1][3] <= 6.0)
                    w('| %.3f | %s | %.1f / %.1f / %.1f | %.1f | %.1f / %.1f / %.1f | %.1f%s | %s |' % (tc, ', '.join(mv), res[0][0], res[0][1], res[0][2], res[0][3], res[1][0], res[1][1], res[1][2], res[1][3], '' if bass_moves else ' (the bass does not move here: what is read is its players\' own beating)', hard(ok, '%s: a dip at the change of chord at %.2f s under the card (%.1f dB; the bass %.1f)' % (stem, tc, res[0][3], res[1][3]))))
                    cJ.append(dict(t=tc, moves=mv, dip_db=round(res[0][3], 2), bass_dip_db=round(res[1][3], 2)))
                w(''); J['card_changes'] = cJ
        # ---- the third under the card
        if 'G4' in alto and 'F#4' in alto:
            w('### Under the card: the alto\'s G into its F sharp'); w('')
            w('"The last thing that moves in the film" (the building\'s G, held inside the chords, giving way to the major third). In round 1 there was half a second in which the G had gone and the F sharp had not come, and the F sharp arrived 5 dB weaker than the G it resolved. The two notes rendered alone (as they stand in the stem), their level in fifths of a second:'); w('')
            tF = alto['F#4'][2]
            def lev(nm, t):
                i0_, z_, _ = alto[nm]; u = int(round(t * SR)) - i0_; seg = z_[max(0, u):max(0, u) + int(0.2 * SR)]
                return float(to_db(max(rms(seg), 1e-12))) if len(seg) > 100 and u + int(0.2 * SR) > 0 else -200.0
            g_before = float(np.mean([lev('G4', tF - 1.0 + 0.2 * i) for i in range(3)])); f_after = float(np.mean([lev('F#4', tF + 0.6 + 0.2 * i) for i in range(3)]))
            ts_ = [tF - 0.4 + 0.1 * i for i in range(14)]; both = [10 * math.log10(10 ** (lev('G4', t) / 10.0) + 10 ** (lev('F#4', t) / 10.0)) for t in ts_]; dip = min(both) - g_before
            w('| | ' + ' | '.join('%+.1f s' % (t - tF) for t in ts_) + ' |'); w('|---|' + '---|' * len(ts_))
            w('| the G4, dBFS | ' + ' | '.join('%.0f' % lev('G4', t) for t in ts_) + ' |'); w('| the F#4, dBFS | ' + ' | '.join('%.0f' % lev('F#4', t) for t in ts_) + ' |'); w('| the two together | ' + ' | '.join('%.0f' % v for v in both) + ' |')
            w(''); w('The G before the change: %.1f dBFS; the F sharp once it has come (0.6 to 1.2 s after): %.1f dBFS: **%+.1f dB** against the G (%s: within 3 dB). Through the change the alto never falls more than **%.1f dB** under where the G stood (%s: 6 dB at most).' % (g_before, f_after, f_after - g_before, hard(abs(f_after - g_before) <= 3.0, stem + ': the F sharp under the card is not as strong as the G it resolves'), max(0.0, -dip), hard(dip >= -6.0, stem + ': a hole where the alto\'s G gives way to its F sharp')))
            w(''); J['card_third'] = dict(g_before=round(g_before, 1), f_after=round(f_after, 1), dip_db=round(dip, 1))
        w('### The band of the voice while the loudspeaker plays'); w('')
        w('| loudspeaker file | film s | the stem between 300 and 3400 Hz, dBFS rms | the loudspeaker in the same band | |'); w('|---|---|---|---|---|'); vJ = []
        for ev_ in R.ev('voice'):
            a_, b_ = int(ev_['t'] * SR), min(n, int(min(ev_['t'] + ev_.get('len', 6.0), ev_.get('b', 1e9)) * SR)); sb = band_db(x[a_:b_].astype(np.float64), 300.0, 3400.0); vb = band_db(vo[a_:b_].astype(np.float64), 300.0, 3400.0)
            w('| %s | %.2f to %.2f | %s | %.1f | %s |' % (ev_.get('file'), a_ / SR, b_ / SR, 'silent' if sb < -150 else '%.1f' % sb, vb, hard(sb < -150 or sb < vb - 30.0, '%s: music in the voice\'s band under %s' % (stem, ev_.get('file')))))
            vJ.append(dict(file=ev_.get('file'), stem_band_db=round(sb, 1)))
        w(''); J['voice_band'] = vJ; del mix, fx, vo
    # ---- the notation, read
    rows, bad = copyist(doc)
    w('### The notes as a copyist would read them'); w('')
    w('The theme: the call %s; the answer %s. In this cut the call is "%s": its notes fall on beats %s. The whole score as notation is `%s_notes.txt`.' % (' '.join(doc['theme']['call']), ' '.join(doc['theme']['answer']), doc['rhythm'], ', '.join('%g' % (b + 1) for b in doc['theme']['rhythm_beats']), stem)); w('')
    w('| use | the notes of the call it has, in the order they sound (note number) | |'); w('|---|---|---|')
    tk_ = next((c for c in doc['cues'] if c['id'] == 'taken'), None); tk_roles = ' '.join(n['role'] for n in tk_['notes']) if tk_ else ''
    tk_txt = ' (pulled apart on purpose between the piano and the violin' + ('; note 5 comes after note 4, late and low' if 'note 5' in tk_roles else '; this cut leaves no room for notes 4 and 5') + ('; then note 1 again, alone, last' if 'note 1 again' in tk_roles else '; no note 1 again at the end: this cut leaves it no room') + ')'
    for id_, s_, v in rows: w('| %s | %s | %s |' % (id_, s_, v + (tk_txt if id_ == 'taken' else '')))
    w('')
    w('Read through for: every pitch name against its key number and its frequency; every note inside its instrument\'s compass (violin from G3, viola from C3, cello from C2, double bass from E1, oboe from B flat 3); every bar and beat against the film second it is laid at (12 ms); the call\'s pitches in every use against the theme, in any octave; parallel fifths and octaves between the string parts that move together.'); w('')
    w(('Findings: none. %s' % hard(True, '')) if not bad else ('Findings (%s):' % hard(False, stem + ': the notation has %d finding(s)' % len(bad))))
    for b_ in bad: w('- ' + b_)
    w(''); J['copyist'] = bad
    return md, J, doc

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('cues'); ap.add_argument('dir'); ap.add_argument('--build'); ap.add_argument('--remix', nargs='*', default=[]); ap.add_argument('--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'lab', 'v11', 'score'))
    ap.add_argument('--snapshot', default=None, help="the cut's own snapshot (versions/<name>): its src/film/choicetime.js is read for the visor's words. Default: versions/<name> for a build folder named audio_score_<name>[_b], else the project's own src")
    ap.add_argument('--real', default=None, help='real_notes.json (default: beside --out, else lab/v11/score/real_notes.json)')
    a = ap.parse_args(); t00 = time.time(); R = Raw(a.cues); md = []; w = md.append; J = {}; docs = {}
    ROOT_ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
    if a.snapshot is None:
        nm_ = re.sub(r'^audio_(score_)?', '', os.path.basename(os.path.normpath(a.build or ''))); nm_ = re.sub(r'_b$', '', nm_)
        a.snapshot = next((p_ for p_ in (os.path.join(ROOT_, 'versions', nm_), ROOT_) if nm_ and os.path.isfile(os.path.join(p_, 'src', 'film', 'choicetime.js'))), ROOT_)
    if a.real is None: a.real = next((p_ for p_ in (os.path.join(a.out, 'real_notes.json'), os.path.join(ROOT_, 'lab', 'v11', 'score', 'real_notes.json')) if os.path.isfile(p_)), os.path.join(a.out, 'real_notes.json'))
    w('# The score, measured'); w('')
    w('`tools/score/check_score.py %s %s%s%s`, %s. Nobody has listened to any of this, and nobody here can: every line below is a measurement of the files, or a reading of the notes. What no number here can say is in `README.md` (Round 3, "Not done, not verified", and section 8).' % (a.cues, a.dir, (' --build ' + a.build) if a.build else '', (' --remix ' + ' '.join(a.remix)) if a.remix else '', time.strftime('%d %b %Y, %H:%M')))
    w(''); w('The film: %.4f s (%d frames at %g fps), the cue sheet `%s` (%d events, %d spans, %d scenes).' % (R.d['duration'], round(R.d['duration'] * R.d.get('fps', 24)), R.d.get('fps', 24), a.cues, len(R.d['events']), len(R.d['spans']), len(R.d['scenes']))); w('')
    body = []
    for stem, title in (('score', "## A. `score.wav`: the film's own theme through to the white"), ('score_swan', '## B. `score_swan.wav`: the fall as the swan theme')):
        if not os.path.isfile(os.path.join(a.dir, stem + '.wav')): continue
        body.append(title); body.append('')
        m_, j_, doc = check_version(a.cues, a.dir, stem, a.build, R, a.out); body += m_; J[stem] = j_; docs[stem] = doc
    # ---- the instruments
    body.append('## C. The instruments against real ones'); body.append('')
    body.append('All computed (`tools/score/sc_inst.py`); no sample was used and nothing was downloaded. Three things follow. (1) Each instrument against figures for the real one as known from the literature (Fletcher and Rossing, *The Physics of Musical Instruments*; Weinreich 1977 on coupled piano strings; Young 1952 and later work on inharmonicity; Martin 1947 on decay; Hutchins and others on violin bodies): those figures are from memory, not from a document open here, and they are an ORDINARY piano\'s. (2) The four keys of the theme against one another. (3) New in round 2: the computed notes beside single real notes measured in the owner\'s own recordings, the nearest thing to "beside a sample" that can be had without a download; where the real felted piano and the book differ (it is darker and shorter than the book\'s piano), the computed piano now follows the real one.'); body.append('')
    body.append('| note | measured on the computed note (dry, before any room) |'); body.append('|---|---|')
    for nm, txt, m in instrument_rows(): body.append('| %s | %s |' % (nm, txt))
    body.append('')
    body.append('Against a real piano: stiffness B about 3e-4 to 4e-4 at C4, 7e-4 to 1e-3 at A4, 2e-3 to 3e-3 at C6, and about 1e-4 to 2e-4 in the low tenor (the computed strings sit in those ranges and the partials measured are stretched by the B that was set); the tone reaches its peak 10 to 30 ms after a soft blow (felt lengthens it); the fundamental of a middle note falls 8 to 15 dB in its first second and then 3 to 7 dB a second (the double decay: the computed notes have both rates); a soft, felted note has its second partial 8 to 15 dB under the first and little above the fifth. The thump of the blow is 15 to 30 dB under the note on a close microphone, more under it the harder the blow: here it grows with the 0.8th power of the hammer\'s speed while the note grows with its square.'); body.append('')
    # the four keys of the theme: one colour (copyist 9)
    crow, blows = colour_rows()
    body.append('The four keys of the theme, in the room, at the three blows the score uses (the corridor, the choice, the fall): the second and the third partial against the first, 0.05 to 0.45 s after the blow. Round 1: the copyist read D5\'s second partial 1 to 6 dB OVER its fundamental and F#5\'s 9 to 14 dB under it ("the four keys of the call are not one colour"). The piano is now voiced at the microphones in its room (`sc_inst.piano_voicing`):'); body.append('')
    body.append('| key | ' + ' | '.join('hammer %.2f: partial 2, partial 3, dB' % v for v in blows) + ' |'); body.append('|---|' + '---|' * len(blows))
    for nm, r in crow: body.append('| %s | ' % nm + ' | '.join('%+.1f, %+.1f' % pr for pr in r) + ' |')
    spread = [max(r[i][0] for _, r in crow) - min(r[i][0] for _, r in crow) for i in range(len(blows))]; km = np.array([I.midi(nm) for nm, _ in crow], float); off = []
    for i in range(len(blows)):                                          # a felted piano is a little darker key by key going up: that is a line, and one colour. How far does any key stand off the line through the four?
        v = np.array([r[i][0] for _, r in crow]); cf = np.polyfit(km, v, 1); off.append(float(np.max(np.abs(v - np.polyval(cf, km)))))
    body.append(''); body.append('Between the four keys the second partial differs by %s dB at the three blows (round 1: 15, 15 and 16), and what is left is the felt\'s own slope (each key a little darker than the one under it): no key stands more than **%s dB** off the straight line through the four (%s: 1.5 dB at most off the line, 6 dB at most from the lowest key to the highest).' % (
        ', '.join('%.1f' % s for s in spread), ', '.join('%.1f' % o for o in off), hard(max(off) <= 1.5 and max(spread) <= 6.0, 'the four keys of the theme are not one colour (%.1f dB between them, %.1f off their line)' % (max(spread), max(off))))); body.append('')
    J['colour'] = dict(keys=[nm for nm, _ in crow], blows=list(blows), partial2_db=[[round(pr[0], 1) for pr in r] for _, r in crow], spread_db=[round(s, 1) for s in spread], off_line_db=[round(o, 2) for o in off])
    rmd, rJ = real_section(a.real); body += rmd; J['real'] = rJ
    body.append('| instrument | note | measured (through its body, before the hall) |'); body.append('|---|---|---|')
    for kind, nm, txt in string_rows(): body.append('| %s | %s | %s |' % (kind, nm, txt))
    body.append('')
    body.append('Against real ones: a violinist\'s vibrato is 5 to 7 Hz and 10 to 25 cents either side in slow playing (the solo violin here is set to %g cents, the sections to %g to %g: a narrow vibrato, on purpose); a section\'s players lie a few cents apart (set: %g cents, one sigma, about a mean of exactly zero) and do not vibrate together; a bowed string is a sawtooth whose upper harmonics fall away as the bow lightens and moves over the fingerboard; the body adds the air resonance (275 Hz on a violin, about 100 Hz on a cello) and the plate modes above it. The double basses\' G1 and the cellos\' bare fifth are played without vibrato on purpose. An oboe\'s spectrum has its weight between 1 and 1.5 kHz and again near 3 kHz, with a weak fundamental in its upper octave.' % (I.KINDS['solo']['vib'], I.KINDS['cb']['vib'], I.KINDS['vn1']['vib'], I.KINDS['vn1']['det'])); body.append('')
    # ---- the remix
    if a.remix:
        body.append('## D. The remix'); body.append('')
        body.append('| file | length | loudness (BS.1770, this check) | ffmpeg ebur128 | true peak (4x, this check) | ffmpeg | sample peak | at full scale | |'); body.append('|---|---|---|---|---|---|---|---|---|'); rJ = []
        for p in a.remix:
            y, sr = read_wav(p); L_ = integrated(k_energy(y)); tp = float(to_db(true_peak(y))); fi, fp = ffmpeg_ebur(p); want_n = int(round(float(R.d['duration']) * SR))
            ok = y.shape[0] == want_n and abs(L_ + 16.0) <= 0.1 and tp <= -1.5 + 0.005
            body.append('| `%s` | %d samples = %.4f s (%s) | %.2f LUFS | %s | %.2f dBTP | %s | %.2f dBFS | %d | %s |' % (p, y.shape[0], y.shape[0] / sr, 'the film\'s' if y.shape[0] == want_n else 'NOT the film\'s %d' % want_n, L_, ('%.1f LUFS' % fi) if fi is not None else '-', tp, ('%.1f dBFS' % fp) if fp is not None else '-', to_db(np.max(np.abs(y))), int(np.sum(np.abs(y) >= 0.999)), hard(ok, 'remix %s: off its targets' % p)))
            rj = None
            try: rj = json.load(open(os.path.splitext(p)[0] + '.json'))
            except Exception: pass
            rJ.append(dict(file=p, lufs=round(L_, 3), true_peak=round(tp, 3), ffmpeg=[fi, fp], report=rj)); del y
        body.append('')
        bedD = None
        if a.build and os.path.isfile(os.path.join(a.build, 'stem_score.wav')):
            bedD = read_wav(os.path.join(a.build, 'halden_mix.wav'))[0].astype(np.float64)
            for k in ('score', 'pulse'): bedD -= read_wav(os.path.join(a.build, 'stem_%s.wav' % k))[0]
        body.append('**The last statement against the whole film** (the brief: "the last one the loudest thing in the film"; both checkers of round 1: it was not, by 4 to 6 dB, and 26 to 43 % of the film was louder). Measured on each remix as it is delivered: its fullest 400 ms (BS.1770 momentary) inside the last statement against its fullest 400 ms anywhere else; the same over 3 s; and what the remix\'s limiter took from the last statement (the remix against bed + stem at the static gain, sample by sample, where the sum is over -26 dBFS).'); body.append('')
        body.append('| remix | the last statement | its fullest 400 ms, LUFS | the fullest 400 ms anywhere else | the last statement is over by | the film louder than it for | its loudest 3 s / the loudest 3 s elsewhere | the limiter on it: at most, dB; over a tenth of a dB for, ms | as AAC 256 k: true peak, dBTP | |'); body.append('|---|---|---|---|---|---|---|---|---|---|')
        for r in rJ:
            rj = r['report']
            if not rj: continue
            stem_nm = os.path.splitext(os.path.basename(rj['laid_in']['file']))[0]; dc = docs.get(stem_nm); last = next((c for c in dc['cues'] if c['id'] in ('fall', 'swan')), None) if dc else None
            if not last: continue
            y, _ = read_wav(r['file']); e_ = k_energy(y); m_ = sliding(e_, 4); m_[:4] = -99.0; ia, ib = int(last['window'][0] * 10), int(math.ceil(last['window'][1] * 10)) + 4
            inside = float(m_[ia:ib].max()); t_in = (ia + int(np.argmax(m_[ia:ib]))) / 10.0; o_ = m_.copy(); o_[ia:ib] = -99.0; outside = float(o_.max()); t_out = float(np.argmax(o_)) / 10.0; louder = 100.0 * float(np.mean(o_ > inside))
            s3 = sliding(e_, 30); s3[:30] = -99.0; s_in = float(s3[ia + 10:ib + 14].max()); so = s3.copy(); so[ia:ib + 30] = -99.0; s_out = float(so.max()); ts_out = float(np.argmax(so)) / 10.0
            lim = '-'; limv = 0.0
            if bedD is not None and bedD.shape == y.shape:
                sc_, _ = read_wav(rj['laid_in']['file']); u, v = int(last['window'][0] * SR), min(len(y), int((last['window'][1] + 0.3) * SR))
                pre = (bedD[u:v] + sc_[u:v].astype(np.float64) * float(db(rj['laid_in']['gain_db']))) * float(db(rj['master']['static_gain_db'])); pm = np.max(np.abs(pre), axis=1); ym = np.max(np.abs(y[u:v]), axis=1); k_ = pm > 0.05
                if k_.sum() > 100:
                    g_ = np.minimum(ym[k_] / pm[k_], 1.0); limv = float(-to_db(np.percentile(g_, 0.05))); lim = '%.2f; %.0f' % (limv, 1e3 * float(np.sum(g_ < 0.9886)) / SR)
                del sc_
            aac = rj.get('aac') or {}; ok = (inside - outside) >= 0.3 and limv <= 3.0 and (aac.get('true_peak_db') is None or aac['true_peak_db'] <= -1.0)
            body.append('| `%s` | `%s`, %.2f to %.2f s | **%.2f** (at %.1f s) | %.2f (at %.1f s) | **%+.2f dB** | %.1f %% of its 400 ms windows | %.2f / %.2f (at %.1f s) | %s | %s | %s |' % (os.path.basename(r['file']), last['id'], last['window'][0], last['window'][1], inside, t_in, outside, t_out, inside - outside, louder, s_in, s_out, ts_out, lim,
                ('%.2f at %.1f s' % (aac['true_peak_db'], aac['at_s'])) if aac.get('true_peak_db') is not None else 'not measured', hard(ok, 'remix %s: the last statement is not the loudest thing in the film (%+.2f dB), or the limiter takes %.1f dB from it, or the AAC peaks over -1 dBTP' % (r['file'], inside - outside, limv))))
            r['last_statement'] = dict(inside_lufs=round(inside, 2), outside_lufs=round(outside, 2), over_db=round(inside - outside, 2), louder_pct=round(louder, 2), short_term_inside=round(s_in, 2), short_term_outside=round(s_out, 2), limiter_db=round(limv, 2), aac=aac)
            del y
        body.append('')
        s3_ = '; '.join('`%s`: %+.2f dB (%s)' % (os.path.basename(r['file']), r['last_statement']['short_term_inside'] - r['last_statement']['short_term_outside'], 'it IS the loudest 3 s of the film' if r['last_statement']['short_term_inside'] > r['last_statement']['short_term_outside'] else 'it is NOT the loudest 3 s of the film') for r in rJ if r.get('last_statement'))
        body.append('"Loudest" is held to the 400 ms figure, the one that reads a single event. By the 3 s figure, the last statement against the loudest 3 s anywhere else: %s. A piano\'s notes die between their blows; the opening storm does not: the table gives both figures, and `README.md` (Round 3) says what a third decibel would cost. The AAC line is the one the sound\'s own check draws for the film\'s file (-1.0 dBTP); `remix.py` lowers its ceiling and masters again if the encode passes it (`--aac-peak -1.5` holds the AAC to the wav\'s own ceiling).' % (s3_ or '-')); body.append('')
        del bedD
        for r in rJ:
            rj = r['report']
            if not rj: continue
            if rj.get('sheet'): body.append('`%s`: %s.' % (os.path.basename(r['file']), rj['sheet']['found'])); body.append('')
            if rj.get('levelled'): body.append('`%s`: %s (%s).' % (os.path.basename(r['file']), rj['levelled']['found'], hard(rj['levelled']['on_this_build'] is not False, 'remix %s: the stem\'s last statement was not levelled on this build\'s mix' % r['file']))); body.append('')
            pe = rj.get('pulse_events') or []
            if pe:
                th = [e for e in pe if e['kind'] == 'thud']; tb = [e for e in pe if e['kind'] == 'throb']
                body.append('What went out with `stem_pulse.wav` (round 1 called it "thirteen throbs"; the measuring checker found three of them begin with a harder thud): %d bursts between %.1f and %.1f s: %d throbs (peaks %.1f to %.1f dBFS) and **%d that begin with a thud** (%s). The thuds are the old score\'s own gesture for the three who fail on purpose (`tools/sound/hs_score.py layer_pulse`: "a low dry thud, a softer cousin of \'Permission denied\', under each purposely failed submission"): with the pulse they leave the film. `--keep-pulse` leaves all of it in, throbs and thuds; to keep the thuds without the throbs is the sound builder\'s to do (they are one layer).' % (
                    len(pe), pe[0]['t'], pe[-1]['to'], len(tb), min([e['peak_dbfs'] for e in tb] or [0]), max([e['peak_dbfs'] for e in tb] or [0]), len(th), ', '.join('%.2f s at %.1f dBFS' % (e['t'], e['peak_dbfs']) for e in th) or 'none')); body.append('')
            body.append('`%s`: taken out: %s. The build\'s mix was %.2f LUFS; without them %.2f LUFS (sample peak %.2f dBFS: %s); with the new score (%s, at %+.1f dB: %.1f LUFS by itself) the master gave it a static %+.2f dB and its limiter took at most %.2f dB, over %.1f s in all, in %d passes.' % (
                r['file'], '; '.join('`%s` (%.1f LUFS, peak %.1f dBFS, sounding from %.1f to %.1f s)' % (os.path.relpath(t['file']), t['lufs'], t['peak_dbfs'], t['sounds_from_s'] or 0, t['sounds_to_s'] or 0) for t in rj['taken_out']),
                rj['build_mix']['lufs'], rj['without_old_score']['lufs'], rj['without_old_score']['sample_peak_dbfs'], 'over the build\'s ceiling: where the old layers had been cancelling a peak the build limited, taking them out lifts it; the limiter brings those back' if rj['without_old_score']['sample_peak_dbfs'] > rj['build_mix']['sample_peak_dbfs'] + 0.01 else 'under the ceiling',
                os.path.basename(rj['laid_in']['file']), rj['laid_in']['gain_db'], rj['laid_in']['lufs'], rj['master']['static_gain_db'], rj['master']['limiter_max_db'], rj['master']['limited_s'], rj['master']['passes'])); body.append('')
        J['remix'] = rJ
    # ---- ROUND 3: one table of the uses, of the cut the files are of; and the two anchors that rest on what is not in the sheet
    pre = []
    for stem_, doc_ in docs.items():
        ut = uses_table(doc_); head_ = 'Where the music is heard on this cut: `%s.wav` (%s), laid on `%s`' % (stem_, "the film's own theme through to the white" if doc_['fall'] != 'swan' else 'the fall as the swan theme', os.path.relpath(doc_['sheet'], ROOT_) if doc_.get('sheet') else '?')
        open(os.path.join(a.out, 'USES%s.md' % ('' if stem_ == 'score' else '_swan')), 'w').write('# %s\n\nWritten by `tools/score/check_score.py` from `%s_cues.json`, %s: the table is always of the cut the files are of. Film %.4f s; the call is "%s" in this cut; the last statement laid at %.2f LUFS (%s).\n\n' % (
            head_, stem_, time.strftime('%d %b %Y, %H:%M'), doc_['duration'], doc_['rhythm'], doc_['last_statement']['target_lufs'] or float('nan'), doc_['last_statement']['film_loudest']['how']) + '\n'.join(ut) + '\n')
        if stem_ == 'score': pre += ['## ' + head_, '', 'The same table is `USES.md` (and `USES_swan.md` for the other fall): written from the cue files at every check, so it cannot go stale as the hand-over\'s own table did (copyist 2, finding 11).', ''] + ut + ['']
    d0c = docs.get('score') or next(iter(docs.values()), None)
    if d0c:
        pre += ['## The two anchors that rest on what is not in the cue sheet', '']
        sp_ = (d0c['anchors'].get('spoken') or {}); wl, how_ = words_lit_in(a.snapshot, R)
        pre.append('**The visor\'s words.** The call at the choice begins once both halves of its sentence stand in its visor. The sheet has no cue for the words; `make_score.py` used: %s. The %.2f s in that is copied from the scene\'s own table. Read again by this check from %s: **%s** (%s).' % (
            sp_.get('how', '?'), M.WORDS_LIT, how_ if wl is not None else 'nothing', ('%.3f s from its eyes opening to the words: %+.3f s against the copied number' % (wl, wl - M.WORDS_LIT)) if wl is not None else how_,
            hard(abs(wl - M.WORDS_LIT) <= 0.05, 'the visor\'s words light %.2f s after its eyes open in this cut, not the %.2f s make_score.py has copied (WORDS_LIT)' % (wl, M.WORDS_LIT)) if (wl is not None and 'no cue' in sp_.get('how', '')) else ('a cue was used: the copied number is not in play' if wl is not None else 'NOT CHECKED')))
        sb_ = d0c['anchors'].get('step_back') or {}; mine_ = step_back(R)
        pre.append(''); pre.append('**The step back.** `make_score.py` hung it on: %s (%s s). This check, by its own lines: %s (%s). The names it is looked for under (`%s`, or the scene\'s own cue `step` with no foot) are the new ending\'s own as its builder printed them (`lab/v11/fix/end3/README.md`, section 5: `step`, `still`, `wink`); nobody has agreed them with the sound builder, and until the new ending is in a cut they are read only on simulated sheets.' % (
            sb_.get('how', '?'), ('%.3f' % sb_['t']) if sb_.get('t') is not None else '-', mine_['type'] if mine_ else 'nothing found', ('%.3f s: %s' % (mine_['t'], hard(sb_.get('t') is not None and abs(mine_['t'] - sb_['t']) < 0.02, 'the step back: make_score.py and the check read it at different instants'))) if mine_ else '-', '`, `'.join(M.STEP_BACK)))
        pre.append(''); J['anchors_outside_the_sheet'] = dict(words_lit_s=None if wl is None else round(wl, 4), copied=M.WORDS_LIT, step_back=sb_.get('how'))
    body = pre + body
    w('## Result'); w('')
    if FAIL:
        w('**%d hard check(s) FAILED:**' % len(FAIL)); w('')
        for f in FAIL: w('- ' + f)
    else: w('**Every hard check passed**: length to the sample; the stem reproduced sample for sample from the cue sheet; every note within 1.5 cents (struck) or 3 cents (bowed) as played, and within 5 in its room; every use the sum of its notes; no bow cut off; every claimed cue within 12 ms (25 for a fade); digital silence between the uses; every use before the last statement under the effects as a whole by 1 dB or more at its fullest AND heard in its own band (the middle note of every use level with the film or over it in its own third of an octave, no note of the theme more than 3 dB under); THE COMING\'s tone leaves the hall\'s own 50 and 100 Hz lines alone and lifts the band above them, and the tone under the flight leaves the corridor\'s own lines at 100, 200 and 300 Hz alone; no dip at any change of chord under the card, and the alto\'s G goes to its F sharp without a hole; no note of the call loses more than 6 dB of its fundamental to a mono sum; the visor\'s words light where make_score.py has them, and the step back is read at the same instant by both; nothing in the voice\'s band while the loudspeaker plays; the notes read clean; the four keys of the theme one colour; the remix on its targets, **the last statement the loudest 400 ms in it**, the limiter taking 3 dB or less from it, the AAC under -1 dBTP.')
    w(''); w('None of this is listening. The numbers say every note is the note written, where it was meant, as loud as it was meant. They do not say it is beautiful, or that a piano made of sinusoids is taken for a piano.'); w('')
    md += body; J['fail'] = FAIL; J['seconds'] = round(time.time() - t00, 1)
    os.makedirs(a.out, exist_ok=True); open(os.path.join(a.out, 'CHECK.md'), 'w').write('\n'.join(md) + '\n'); json.dump(J, open(os.path.join(a.out, 'CHECK.json'), 'w'), indent=1)
    print('check: %s  (%d hard check(s) failed)  %s/CHECK.md  %.0f s' % ('PASS' if not FAIL else 'FAIL', len(FAIL), a.out, time.time() - t00))
    for f in FAIL: print('  FAIL: ' + f)
    sys.exit(0 if not FAIL else 2)

if __name__ == '__main__':
    main()
