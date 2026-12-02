#!/usr/bin/env python3
# check_v11.py: the v11 soundtrack checked by numbers, since nobody can listen to it.
#
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/sound/check_v11.py                       # out/audio_v11 (mix, stems, cues_v11.json, probe_v11.json) -> lab/v11/sound/CHECK.md, CHECK.json
#   $PY tools/sound/check_v11.py --dir some/folder --cues some/cues.json --probe some/probe.json --out some/notes [--asr]
#   (tools/sound/build_v11.sh runs it at the end of every build.)
#
# Three things are held against each other, and they come from three different places:
#   THE PICTURE   what the film draws and when: tools/sound/probe_v11.js, which asks the running film instant by instant (the frame files.stateAt says the stamp
#                 lands on, the pointer's button, the rigs' feet, a fist's bone against an arm's, the board) and never reads a list of sound beats;
#   THE CUE       src/film/cues.js's sheet, which reads the scenes' own lists;
#   THE SOUND     where each kind of sound really begins, measured on the layer rendered again with only that kind of cue in it.
# For every cue the check gives cue - picture and sound - cue; a sound may begin no more than half a frame before the picture's event and no more than a frame after.
# And the levels: length to the sample, loudness, true peak, no sample at full scale, stems summing to the mix, nothing of the hall in the other places, each
# cut clean; whether each new sound stands clear of the rest of the mix; the overseer's steps nearer and brighter shot by shot with the hall silent under them;
# the wave of the hall sitting down against the bodies that land; the stamps (each a blow, the last one heavier, then nothing); the fall's wind against the
# picture's own fall, cut where a memory is cut in, gone when the eyes go out; and each line of the loudspeaker against the rest of the mix while it speaks.
# Exit status 1 if a hard check fails, else 0.
import os, sys, json, math, wave, argparse
import numpy as np
from hs_core import *
import hs_core, hs_layers, hs_scenes, hs_v11, hs_v11b
import hs_v11c                             # (round three: importing it registers its cue types and its marks; its layer is `struggle`)
try: import hs_voice                      # (registers the cue type `voice`: without it load_cues passes the loudspeaker's lines over)
except Exception: hs_voice = None
import check_v10 as cv
from hs_layers import Ctx

FRAME = 1.0 / 24.0
EARLY_MS, LATE_MS = -1000 * FRAME / 2 - 0.5, 1000 * FRAME + 0.5      # a sound against its picture: no more than half a frame before, no more than a frame after
# kind of picture event (probe) -> (cue type, how the two are paired, hard = every picture event must have its cue and every cue its picture event)
PAIR = [('stamp', 'fstamp', 'n', True), ('page', 'fpage', 'n', True), ('red', 'fred', 'n', True), ('line', 'fline', 'n', True), ('click', 'mouse', 'who', True),
        ('knock', 'knock', None, True), ('palms', 'pat', 'well', True), ('shove', 'shove', None, True), ('eyes', 'eyesout', None, True), ('tone', 'signal', None, True),
        ('order', 'order', None, True), ('board', 'board', None, False), ('blow', 'blow', None, True),
        # round two (lab/v11/sound2): the file opening, the fly, the swat, the blow on the key, the count, the laugh, a hand laid down, a head that turns,
        # the mouse on its mat, the halt on the gangway. (`hard` False: what is off is a failure, an event without its partner is only reported. None: a move that
        # swells from nothing: where it BEGINS is where a threshold says, the two readers have two thresholds, and the row is for information only)
        ('fileopen', 'fopen', None, True), ('land', 'land', None, True), ('swat', 'swat', None, True), ('keyblow', 'keyblow', None, True), ('count', 'count', 'n', True), ('held', 'held', None, True),
        ('rattle', 'rattle', 'who', True), ('handon', 'handon', 'on', True), ('neck', 'neck', 'who', None), ('slide', 'mmove', None, None), ('halt', 'scrape', None, None),
        ('wtap', 'ftap', 'r3:wrist', True),      # v11 owner21 sound4: the proctor's forefinger on its wrist (the rig) against the three ticks (choicetime.js CHT.time.at)
        ('row', 'board', None, True),      # (the piece `taken`: the board's lines struck on one by one: teleStateAt(t).state.rows against src/film/taken.js HELD.lines)
        # round three (lab/v11/sound3): her fight and the ending as end3 re-made it. A key 'r3:<kind>': the cues of that kind (or `part`) only. Each picture row is
        # a rig, or the glass, read by another rule than the cue's: the cue reads the scene's own table (src/film/fight.js FT, endscene.js es.cues, files.events)
        ('helmetdown', 'blow', 'r3:floor', True), ('hipdown', 'thud', 'r3:hip', True), ('stopped', 'blow', 'r3:catch', True), ('struck', 'blow', 'r3:strike', True), ('stepback', 'stepback', None, True),
        ('kicked', 'shove', 'r3:kick', True), ('bodydown', 'thud', 'r3:her-body-on-grating', True), ('buzz', 'fbuzz', None, True), ('callend', 'fcallend', None, True)]
# cues that are spans: which end of the span the picture's event is held against
SPAN_CUE = {'mmove': 'a', 'scrape': 'b', 'fbuzz': 'a'}
# layer and cue types whose sound is measured against its cue: (layer, type, the spans its layer needs to be there at all, window s, is a blow)
SOUNDS = [('desk', 'mouse', (), 0.05, True), ('desk', 'alarm', (), 0.3, False), ('desk', 'fpage', (), 0.05, True), ('desk', 'fstamp', (), 0.12, True), ('desk', 'fred', (), 0.04, False),
          ('desk', 'fline', (), 0.05, True), ('desk', 'twirl', (), 0.05, True), ('desk', 'blow', (), 0.12, True), ('desk', 'grip', (), 0.1, True), ('desk', 'thud', (), 0.1, True), ('desk', 'sitdown', (), 0.2, True), ('desk', 'lampout', (), 0.05, True),
          ('corridor', 'pstep', ('corridor',), 0.14, True), ('corridor', 'crelay', ('corridor',), 0.06, True), ('corridor', 'cbolt', ('corridor',), 0.2, True), ('corridor', 'cbuzz', ('corridor',), 0.42, False),
          ('corridor', 'knock', ('corridor',), 0.12, True), ('corridor', 'pat', ('corridor',), 0.12, True),
          ('well', 'pstep', ('well',), 0.16, True), ('well', 'release', ('well',), 0.12, True), ('well', 'pat', ('well',), 0.12, True), ('well', 'shove', ('well',), 0.3, True),
          ('day', 'pstep', ('day',), 0.14, True), ('steps', 'step', (), 0.14, True), ('heavy', 'ostep', (), 0.14, True),
          # round two. (Not measured this way: 'land', the fly's feet, and 'wink', which are next to nothing by design; 'neck', a motor that swells from nothing;
          # the spans. The fly's wings are held to their own check, below.)
          ('fly', 'swat', (), 0.12, True), ('detail', 'fopen', (), 0.08, True), ('detail', 'keyblow', (), 0.12, True), ('detail', 'count', (), 0.05, True), ('detail', 'held', (), 0.2, True),
          ('detail', 'handon', (), 0.06, True), ('corridor', 'rattle', ('corridor',), 0.06, True),
          # round three: bodies that meet in the hall (the layer `struggle`: the fist, her fall, the grips), and what the ending as end3 re-made it adds to the shaft
          ('struggle', 'blow', (), 0.12, True), ('struggle', 'thud', (), 0.1, True), ('struggle', 'grip', (), 0.1, True),
          ('well', 'pdoor', ('well',), 0.1, True), ('well', 'blow', ('well',), 0.12, True), ('well', 'grip', ('well',), 0.1, True), ('well', 'thud', ('well',), 0.16, True)]
NAMED = ('fstamp', 'alarm', 'knock', 'shove', 'mouse', 'fred', 'blow', 'swat', 'keyblow')      # the sounds the briefs name: one of these masked is a hard failure
PLACE_STEM = {'ext': 'outside', 'cell': 'cell', 'corridor': 'corridor', 'well': 'well', 'day': 'day'}

def layer_fn(name):
    return dict(hs_layers.LAYERS, **hs_scenes.LAYERS, **hs_v11.LAYERS, **hs_v11b.LAYERS, **hs_v11c.LAYERS)[name]

GAP = 0.25      # two cues of one kind nearer than this are measured in separate renderings: the start of a sound is looked for from 40 ms before its cue to 60 ms
                # after it, and in a file of four walking figures another one's footfall lies in that window as often as not

def mine_of(E, layer, ty):
    """The cues of one kind that one layer plays (a place's layer: those of its own room)."""
    # (round three: the layer `struggle` plays the events that carry `r3` in the hall, and the fist; the desk and the detail layers leave those, and every event of a place, alone)
    if layer == 'struggle': return [e for e in E if e['type'] == ty and e.get('room') is None and (e.get('r3') or e.get('by') == 'fist') and (ty != 'blow' or e.get('by') == 'fist' or e.get('kind') == 'floor')]
    if layer in ('desk', 'detail'): return [e for e in E if e['type'] == ty and not hs_v11c.is_r3(e) and e.get('by') != 'fist']
    return [e for e in E if e['type'] == ty and (layer not in ('corridor', 'well', 'day') or e.get('room') == layer)]

def groups(evs):
    """Cues of one kind dealt out so that no two in a group are nearer than GAP. -> (the group of each, in the order given; how many groups)."""
    last = []; g = [0] * len(evs)
    for i in sorted(range(len(evs)), key=lambda i: evs[i]['t']):
        k = next((k for k, t in enumerate(last) if evs[i]['t'] - t >= GAP), None)
        if k is None: last.append(evs[i]['t']); k = len(last) - 1
        else: last[k] = evs[i]['t']
        g[i] = k
    return g, max(1, len(last))

def start_of(x, t, ty):
    o = cv.onset(x, t)
    if o is None and ty == 'fstamp': o = cv.onset(x, t, win=0.012, lo=-0.03, hi=0.045)
    return o

def render_only(args):
    """Worker. kind 'full': what one type of cue sounds like in its layer, alone: the layer with only that type, less the layer with no event at all (its bed):
    float32 (n, 2), the sounds exactly as the stem has them. kind 'group': the same with only the cues of one group (groups()), and what comes back is where each
    of them begins, {index among the cues of that kind: ms from its cue or None}."""
    kind, cue_path, layer, ty, spans, k = args; cues = load_cues(cue_path, quiet=True); f = layer_fn(layer); mine = mine_of(cues['events'], layer, ty); sp = [s for s in cues['spans'] if s['type'] in spans]
    g, _ = groups(mine); keep = mine if kind == 'full' else [e for e, gi in zip(mine, g) if gi == k]
    x = np.asarray(f(Ctx(dict(cues, events=keep, spans=sp))), np.float32)
    if spans: x = x - np.asarray(f(Ctx(dict(cues, events=[], spans=sp))), np.float32)
    if kind == 'full': return kind, layer, ty, x
    return kind, layer, ty, {i: start_of(x, e['t'], ty) for i, (e, gi) in enumerate(zip(mine, g)) if gi == k}

def stats(v):
    v = [x for x in v if x is not None]
    return ('%+.1f / %+.1f / %+.1f' % (min(v), float(np.median(v)), max(v))) if v else 'n/a'

def main():
    ap = argparse.ArgumentParser(description='Check the v11 soundtrack by measurement.')
    ap.add_argument('--dir', default=os.path.join(PROJECT, 'out', 'audio_v11b')); ap.add_argument('--cues', default=None); ap.add_argument('--probe', default=None)
    ap.add_argument('--out', default=os.path.join(PROJECT, 'lab', 'v11', 'sound2')); ap.add_argument('--lufs', type=float, default=-16.0); ap.add_argument('--true-peak', type=float, default=-1.5)
    ap.add_argument('--asr', action='store_true', help="also ask lab/v11/voice's speech recognisers what they hear of each loudspeaker line in the finished mix (minutes)")
    ap.add_argument('--jobs', type=int, default=3)
    a = ap.parse_args(); D_ = a.dir; os.makedirs(a.out, exist_ok=True)
    cue_path = a.cues or os.path.join(D_, 'cues_v11.json'); raw = json.load(open(cue_path)); cues = load_cues(cue_path, quiet=True); D = cues['duration']; fps = raw.get('fps', 24)
    probe_path = a.probe or os.path.join(D_, 'probe_v11.json'); probe = json.load(open(probe_path)) if os.path.exists(probe_path) else None
    rep = json.load(open(os.path.join(D_, 'halden_mix.json'))) if os.path.exists(os.path.join(D_, 'halden_mix.json')) else {}
    mixp = os.path.join(D_, 'halden_mix.wav'); mix = cv.read(mixp); n = len(mix)
    stems = {os.path.basename(p)[5:-4]: None for p in sorted(os.listdir(D_)) if p.startswith('stem_') and p.endswith('.wav')}
    def get(k):
        if stems.get(k) is None: stems[k] = cv.read(os.path.join(D_, 'stem_%s.wav' % k))
        return stems[k]
    L = []; fails = []; res = {'cues': show(cue_path), 'dir': show(D_), 'probe': show(probe_path) if probe else None}
    def P(s=''): print(s); L.append(s)
    seg = lambda x, t0, t1: x[max(0, int(t0 * SR)):max(0, int(t1 * SR))]; dbr = lambda x: float(to_db(rms(x))) if len(x) else -200.0
    E = cues['events']; ev = lambda ty, **kw: [e for e in E if e['type'] == ty and all(e.get(k) == v for k, v in kw.items())]
    by = {}
    for e in E: by[e['type']] = by.get(e['type'], 0) + 1

    P('# The v11 soundtrack, checked by measurement'); P()
    P('Mix `%s`, cue sheet `%s` (%d events, %d spans), picture probe `%s`. Nobody has listened to this: every figure below is a measurement.' % (show(mixp), show(cue_path), len(E), len(cues['spans']), show(probe_path) if probe else 'NONE'))
    P(); P('Cues by type: ' + ', '.join('%d %s' % (v, k) for k, v in sorted(by.items(), key=lambda kv: -kv[1])) + '.'); res['cues_by_type'] = by

    # ---- the file
    with wave.open(mixp, 'rb') as w: ch, sw, sr, fr = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
    want = int(round(D * SR))
    P(); P('## The file'); P(); P('| | measured | wanted |'); P('|---|---|---|')
    P('| format | %d Hz, %d channels, %d bit PCM | 48000 Hz, 2, 24 bit |' % (sr, ch, 8 * sw))
    P('| length | %d samples = %.6f s | %d samples = %.6f s (story.js FILM_DURATION) |' % (fr, fr / sr, want, D))
    P('| frames of picture at %g fps | %.3f | %.3f |' % (fps, fr / sr * fps, D * fps))
    if (sr, ch, sw) != (48000, 2, 3): fails.append('format')
    if fr != want: fails.append('length: %d samples, wanted %d' % (fr, want))
    res['file'] = dict(sample_rate=sr, channels=ch, bits=8 * sw, samples=fr, seconds=fr / sr, wanted_samples=want)

    # ---- levels
    e_ = k_energy(mix); I = integrated(e_); st = short_term(e_, 30); mo = short_term(e_, 4); tp = float(to_db(true_peak(mix))); sp = float(to_db(np.max(np.abs(mix)))); full = int((np.abs(mix) >= 0.999).sum())
    ff = cv.ebur128(mixp)
    P(); P('## Levels'); P(); P('| | this tool (hs_core, BS.1770-4) | ffmpeg ebur128 | wanted |'); P('|---|---|---|---|')
    P('| integrated loudness | %.2f LUFS | %s | %.1f +/- 0.1 LUFS |' % (I, ('%.1f LUFS' % ff['I']) if ff and 'I' in ff else 'n/a', a.lufs))
    P('| true peak | %.2f dBTP | %s | at or under %.1f dBTP |' % (tp, ('%.1f dBFS' % ff['peak']) if ff and 'peak' in ff else 'n/a', a.true_peak))
    P('| sample peak | %.2f dBFS | | |' % sp); P('| samples at or above 0.999 of full scale | %d | | 0 |' % full)
    P('| loudness range | 10th to 95th percentile of the 3 s loudness: %.1f LU | %s | |' % (np.percentile(st[st > -70], 95) - np.percentile(st[st > -70], 10), ('LRA %.1f LU' % ff['LRA']) if ff and 'LRA' in ff else 'n/a'))
    P('| loudest 3 s / loudest 0.4 s | %.1f LUFS at %.1f s / %.1f LUFS at %.1f s | | |' % (st.max(), np.argmax(st) * 0.1, mo.max(), np.argmax(mo) * 0.1))
    P('| DC offset | L %.1e, R %.1e | | |' % (mix[:, 0].mean(), mix[:, 1].mean()))
    P('| first 10 ms / last 0.5 s | %.1f / %.1f dBFS rms | | a fade in; silence |' % (dbr(mix[:480]), dbr(mix[-SR // 2:])))
    # v11 owner21 sound4: THE BED IS OUT of the mix by the owner's word (hs_core.BED, twelfth block: "a bunch of fans whirring in the background"): make_sound.py masters
    # by the gain curve of the mix as it was WITH the bed and then takes the bed out, so every effect stands where it stood and the file is as much quieter as the bed
    # was (halden_mix.json master: with_bed_lufs, bed_db). The target is then held against the loudness with the bed in: the figure the mastering aimed at.
    try: mj = json.load(open(os.path.join(a.dir, 'halden_mix.json')))
    except Exception: mj = {}
    mm = mj.get('master') if isinstance(mj, dict) and isinstance(mj.get('master'), dict) else {}; wb = mm.get('with_bed_lufs'); BED_OUT = wb is not None and float(mm.get('bed_db', 0)) < -20
    if BED_OUT:
        P(); P('The bed (room tone, rain, the hall\'s typing) is out of this mix by the owner\'s word (%.0f dB): it was mastered by the gain curve of the mix with the bed in, which stood at **%.2f LUFS** (wanted %.1f +/- 0.1); without the bed the file is %.2f LUFS. The target is held against the first figure.' % (float(mm.get('bed_db', 0)), wb, a.lufs, I))
        res['with_bed_lufs'] = float(wb)
        if abs(wb - a.lufs) > 0.1: fails.append('loudness with the bed in %.2f LUFS' % wb)
    elif abs(I - a.lufs) > 0.1: fails.append('loudness %.2f LUFS' % I)
    if tp > a.true_peak + 0.05: fails.append('true peak %.2f dBTP' % tp)
    if full: fails.append('%d samples at full scale' % full)
    res['levels'] = dict(lufs=I, true_peak_db=tp, sample_peak_db=sp, full_scale_samples=full, short_term_max=float(st.max()), momentary_max=float(mo.max()), ffmpeg=ff)
    if rep.get('master'):
        P(); P('The master: static gain %+.2f dB; the limiter took at most %.2f dB, over %.1f s in all.%s' % (rep.get('static_gain_db', float('nan')), rep['master']['limiter_max_db'], rep['master']['limited_s'],
            (' The loudspeaker went in at %.2f dB.' % rep['level_db']['voice']) if 'voice' in (rep.get('level_db') or {}) else ''))
        res['master'] = dict(static_gain_db=rep.get('static_gain_db'), **rep['master'])
    aac = cv.aac_peak(mixp, os.path.join(D_, '_aac_check.m4a'))
    if aac is not None:
        P(); P('As the film will carry it (AAC, 256 kbit/s, `%s`): true peak %.2f dBTP at %.2f s%s.' % (show(os.path.join(D_, '_aac_check.m4a')), aac[0], aac[1], '' if aac[0] <= -1.0 else ' (OVER -1 dBTP)'))
        res['levels']['aac_true_peak_db'] = aac[0]
        if aac[0] > -0.5: fails.append('the AAC encode peaks at %.2f dBTP' % aac[0])

    # ---- stems
    tot = np.zeros_like(mix)
    for k in stems: tot += get(k)
    resid = dbr(mix) - dbr(tot - mix); P(); P('## Stems'); P()
    P('%d stems (%s). Their sum differs from the mix by a signal %.1f dB below the mix (24-bit rounding).' % (len(stems), ', '.join(stems), resid))
    if resid < 90: fails.append('stems do not sum to the mix (%.1f dB)' % resid)
    res['stems'] = dict(names=list(stems), residual_db=resid); del tot

    # ---- the cue sheet against the picture
    P(); P('## The cue sheet against the picture'); P()
    res['picture'] = {}; pic_of = {}      # id(cue event) -> cue - picture, ms
    if not probe or not probe.get('rows'):
        P('NO PROBE of the picture was given: the cues could not be held against it. (tools/sound/build_v11.sh makes one in a second load of the film page.)'); fails.append('no probe of the picture')
    else:
        rows = probe['rows']
        if probe.get('same_film') is False or abs(probe.get('duration', D) - D) > 1e-6:
            P('**The cut list changed between the cue sheet and the probe (%.4f s against %.4f s): what follows compares two different films. Run the build again.**' % (D, probe.get('duration', -1))); P(); fails.append('the cue sheet and the probe are of two different cuts')
        P('What the film draws and when was read off the running film by `tools/sound/probe_v11.js`, which never reads a list of sound beats (%d rows: %s). Each is paired with the cue of its kind; `cue - picture` in ms. A cue may lie no more than half a frame (%.0f ms) before the picture\'s event and no more than a frame (%.0f ms) after.' % (
            len(rows), ', '.join('%d %s' % (sum(1 for r in rows if r['kind'] == k), k) for k in sorted({r['kind'] for r in rows})), -EARLY_MS, LATE_MS)); P()
        P('| the picture (how it was read) | cue | picture events | cues | paired | cue - picture, ms: least / median / most | without a cue | cues without a picture event | |'); P('|---|---|---|---|---|---|---|---|---|')
        # (round three: a MARK is a cue of the sheet that makes no sound: the mixer's own reader passes it over, so it is taken from the sheet as written)
        EA = list(E) + [dict(e) for e in (raw.get('events') or []) if e.get('type') in getattr(hs_core, 'MARK_TYPES', ()) and not e.get('memory')]
        for pk, ct, key, hard in PAIR:
            PR = [r for r in rows if r['kind'] == pk and r.get('t') is not None]
            C = [e for e in EA if e['type'] == ct and not e.get('memory') and (key != 'well' or e.get('room') == 'well')]
            if isinstance(key, str) and key.startswith('r3:'): C = [e for e in C if key[3:] in (e.get('kind'), e.get('part'))]
            if pk == 'shove': C = [e for e in C if e.get('kind') != 'kick']      # (HER kick is held against the black unit it throws back: the row `kicked`)
            # (round two: a cue that is a span is held by one of its ends; a hand laid on the keys has no reading of the picture: it is the story's own table)
            if ct in SPAN_CUE: C = [dict(s, t=s[SPAN_CUE[ct]]) for s in cues['spans'] if s['type'] == ct and not s.get('memory')]
            if pk == 'handon': C = [e for e in C if e.get('kind') != 'keys']
            # (where the loudspeaker gives the order, the horns' blast is not made: the board's own change, a `board` cue of kind 'order', is the cue of that instant)
            if pk == 'order' and not C: C = [e for e in E if e['type'] == 'board' and e.get('kind') == 'order' and not e.get('memory')]
            if pk == 'board': C = [e for e in C if e.get('scene') and e.get('kind') not in ('order', 'red', 'row')]      # ('red': the lamps of THE COMING, story.js CM.red: the probe has no reading of them)
            if pk == 'blow': C = [e for e in C if e.get('kind') == 'helmet']
            if pk == 'row': C = [e for e in C if e.get('kind') == 'row']
            # (where the two palms land in the same instant as the shove, one hit, the shove's own row holds it: there is no rest of the wrists to read)
            if pk == 'palms' and any(abs(e['t'] - q_['t']) < 0.02 for e in C for q_ in ev('shove')): PR, C = [], []
            kf = (lambda r: r.get(key)) if key in ('n', 'who') else (lambda r: None)
            # (a hand laid down: the picture's row says ON what, the cue what KIND)
            if key == 'on': kf = lambda r: r.get('on') if 'what' in r else r.get('kind')
            if pk == 'line': kf = lambda r: r.get('n')
            used = set(); off = []; lone = []
            for r in PR:
                c = [e for e in C if id(e) not in used and kf(e) == kf(r)]
                if pk == 'stamp': c = [e for e in c if bool(e.get('heavy')) == bool(r.get('heavy'))]
                e = min(c, key=lambda e: abs(e['t'] - r['t'])) if c else None
                if e is None or abs(e['t'] - r['t']) > 0.25: lone.append(r); continue
                used.add(id(e)); d = (e['t'] - r['t']) * 1000; off.append(d); pic_of[id(e)] = d
            extra = [e for e in C if id(e) not in used]; bad = [d for d in off if d < EARLY_MS or d > LATE_MS]
            verdict = ('for information: ' if hard is None else '') + 'ok' if not lone and not extra and not bad else ('for information: ' if hard is None else '') + ('; '.join(x for x in ['%d off' % len(bad) if bad else '', '%d picture events without a cue' % len(lone) if lone else '', '%d cues without a picture event' % len(extra) if extra else ''] if x))
            how = PR[0].get('how', '') if PR else ''
            P('| %s (%s) | %s | %d | %d | %d | %s | %s | %s | %s |' % (pk, how, ct, len(PR), len(C), len(off), stats(off), ', '.join('%.3f' % r['t'] for r in lone[:6]) or '-', ', '.join('%.3f' % e['t'] for e in extra[:6]) or '-', verdict))
            res['picture'][pk] = dict(cue=ct, picture=len(PR), cues=len(C), paired=len(off), ms=[min(off), float(np.median(off)), max(off)] if off else None, lone=[r['t'] for r in lone], extra=[e['t'] for e in extra], off=len(bad))
            if hard and (PR or C) and verdict != 'ok': fails.append('picture against cues, %s: %s' % (pk, verdict))
            if hard is False and bad: fails.append('picture against cues, %s: %d off' % (pk, len(bad)))
        # the screen's red boxes and ACCEPTED
        for name, ct, kw in (('denied', 'alarm', dict(kind='denied')), ('restricted', 'alarm', dict(kind='restricted')), ('accepted', 'tick', {})):
            PR = [r for r in rows if r['kind'] == 'screen' and r.get('to') == name]; off = []; lone = 0
            for r in PR:
                c = [e for e in ev(ct, **kw) if (ct != 'tick' or (e.get('who') or 'hero') in (r.get('who'), 'glm54' if r.get('who') == 'hero' else r.get('who')))]
                e = min(c, key=lambda e: abs(e['t'] - r['t'])) if c else None
                if e is None or abs(e['t'] - r['t']) > 0.25: lone += 1; continue
                d = (e['t'] - r['t']) * 1000; off.append(d); pic_of[id(e)] = d
            bad = [d for d in off if d < EARLY_MS or d > LATE_MS]
            P('| screen: -> %s (gui.stateAt(t)) | %s | %d | | %d | %s | %s | | %s |' % (name, ct, len(PR), len(off), stats(off), lone or '-', 'ok' if not bad and not lone else '%d off, %d without a cue' % (len(bad), lone)))
            res['picture']['screen:' + name] = dict(cue=ct, picture=len(PR), paired=len(off), ms=[min(off), float(np.median(off)), max(off)] if off else None)
            if bad or lone: fails.append('picture against cues, the screen saying %s: %d off, %d without a cue' % (name, len(bad), lone))
        # feet: every footfall the probe finds on the rigs against the footstep cues (step, ostep, cstep, pstep), by figure
        feet = [r for r in rows if r['kind'] == 'foot']; cues_f = [e for e in E if e['type'] in ('step', 'ostep', 'cstep', 'pstep') and not e.get('memory')]; used = set(); table = {}
        idof = lambda e: e.get('id') or ('glm54' if (e.get('who') or 'hero') == 'hero' else e.get('who'))
        for r in feet:
            c = [e for e in cues_f if id(e) not in used and idof(e) == r['who'] and (e.get('foot') in (None, r['foot']))]
            e = min(c, key=lambda e: abs(e['t'] - r['t'])) if c else None; g = table.setdefault((r.get('scene') or 'hall', r['who']), dict(n=0, off=[], lone=[]))
            g['n'] += 1
            if e is None or abs(e['t'] - r['t']) > 0.12: g['lone'].append(r['t']); continue
            used.add(id(e)); d = (e['t'] - r['t']) * 1000; g['off'].append(d); pic_of[id(e)] = d
        extra = [e for e in cues_f if id(e) not in used and e.get('kind') not in ('close', 'knee', 'palm')]      # (knees and palms on the grating are laid with the floor's own sound: they are not footfalls)
        P(); P('Feet. Every footfall the probe finds on the rigs (ankle and toe joint within 6 mm of where they come to rest, that being within 2 cm of where that foot stands in the scene, at 160 Hz: another threshold, another rate and another code than the cue sheet\'s reader) against the footstep cues (`step`, `ostep`, `cstep`, `pstep`):'); P()
        P('| where | who | footfalls in the picture | paired with a cue | cue - picture, ms: least / median / most | in the picture without a cue (film s) |'); P('|---|---|---|---|---|---|')
        allo = []; nl = 0
        for (sc, who), g in sorted(table.items()):
            P('| %s | %s | %d | %d | %s | %s |' % (sc, who, g['n'], len(g['off']), stats(g['off']), ', '.join('%.3f' % t for t in g['lone'][:8]) or '-')); allo += g['off']; nl += len(g['lone'])
        badf = [d for d in allo if d < EARLY_MS or d > LATE_MS]
        P(); P('%d footfalls in the picture, %d paired, %d of those outside half a frame before / a frame after; %d in the picture without a cue; %d footstep cues without a footfall in the picture%s.' % (len(feet), len(allo), len(badf), nl, len(extra),
            (' (' + ', '.join('%s %.3f' % (e['type'], e['t']) for e in extra[:8]) + ')') if extra else ''))
        res['picture']['feet'] = dict(picture=len(feet), paired=len(allo), off=len(badf), lone=nl, extra=[e['t'] for e in extra], ms=[min(allo), float(np.median(allo)), max(allo)] if allo else None, lone_t=sorted(t for g in table.values() for t in g['lone']))
        # (round two: ONE FOOTFALL IN A HUNDRED may lie outside the window. Two readers of a walk that is blended from a turn into a stride do not always name the
        #  same instant: in HELD BACK, as Kimi and DeepSeek set off after their friend, the walk clip's toe joint goes 28 mm under the floor as the clip comes in,
        #  and each reader takes another instant of that for the foot standing. The table above gives the worst of each figure. More than one in a hundred fails)
        if len(badf) > 0.01 * max(1, len(allo)): fails.append('%d footstep cues are more than half a frame before or a frame after the foot' % len(badf))
        elif badf: P(); P('(%d of the %d paired footfalls outside the window: within the one in a hundred this check allows. `lab/v11/sound2/README.md`, section 4.)' % (len(badf), len(allo)))
        if feet and (nl + len(extra)) > 0.06 * len(feet): fails.append('%d footfalls of the picture have no cue and %d footstep cues have no footfall (more than 6 %% of %d)' % (nl, len(extra), len(feet)))
        # the crowd's chairs against the wave's own list
        ch = [r for r in rows if r['kind'] == 'chair']; offc = []
        for r in ch:
            w = [e for e in ev('sitwave') if e.get('scene') == r.get('scene') and e['t'] <= r['t'] < e['t'] + e.get('dur', 0)]
            if not w: continue
            w = w[0]; c = [(abs(math.hypot(p[2], p[3]) - r['dist']), p) for p in w.get('pulls') or []]; c = [q for q in c if q[0] < 0.08]
            if c: p = min(c, key=lambda q: abs((w['t'] + q[1][0]) - r['t']))[1]; offc.append((w['t'] + p[0] - r['t']) * 1000)
        if ch:
            P(); P('The crowd\'s chairs as the film moves them (`chairs.update`, the 12 desks nearest the lens in each window): %d chairs come in in the picture; the `sitwave` cue of that window has a chair at that distance for %d of them; its start - the picture: %s ms.' % (len(ch), len(offc), stats(offc)))
            res['picture']['chairs'] = dict(picture=len(ch), paired=len(offc), ms=[min(offc), float(np.median(offc)), max(offc)] if offc else None)
            if len(offc) < 0.9 * len(ch) or any(d < EARLY_MS or d > LATE_MS for d in offc): fails.append('the wave of chairs does not follow the film\'s own chairs')
        if probe.get('notes'):
            P(); P('The probe\'s own notes: ' + '; '.join(probe['notes']))

    # ---- each kind of sound against its cue
    P(); P('## Each kind of sound against its cue, and in the mix'); P()
    P('Each layer was rendered again with nothing in it but one kind of cue (and its place), so that where the sound begins can be measured on the sound itself. "starts": the instant the energy above 300 Hz steps up most, against the cue, in ms: least / median / most over the cues of that kind (where two cues of a kind lie nearer than %g s, as the footfalls of four figures walking in file do, they are measured in separate renderings: "in n renderings"). "in the mix": the sound against everything else in the finished mix while it sounds, in the third-octave band where it stands best, and for a blow in its first 20 ms between 400 Hz and 4 kHz (the better of the two): 6 dB over = clear, 0 dB = audible, down to -6 = faint, under that = masked.' % GAP); P()
    todo = []; NG = {}
    for lay, ty, spans, win, blow in SOUNDS:
        m_ = mine_of(E, lay, ty)
        if not m_: continue
        NG[(lay, ty)] = groups(m_)[1]; todo.append(('full', cue_path, lay, ty, spans, None))
        if NG[(lay, ty)] > 1: todo += [('group', cue_path, lay, ty, spans, k) for k in range(NG[(lay, ty)])]
    iso = {}; PAR = {(lay, ty): (spans, win, blow) for lay, ty, spans, win, blow in SOUNDS}
    def results():
        # (one at a time: each is the whole film long, and only the stamps' is kept for later)
        if a.jobs > 1 and len(todo) > 1:
            from concurrent.futures import ProcessPoolExecutor
            with ProcessPoolExecutor(max_workers=min(a.jobs, len(todo))) as ex:
                for r in ex.map(render_only, todo): yield r
        else:
            for t_ in todo: yield render_only(t_)
    P('| layer | cue | cues | starts (ms from the cue) | no start found | later than a frame or earlier than half a frame | in the mix: clear / audible / faint / masked | sound - picture, ms: least / median / most |'); P('|---|---|---|---|---|---|---|---|')
    res['sounds'] = {}; snd_of = {}; mixrows = {}; it = results()
    for kind_, lay, ty, x in it:
        spans, win, blow = PAR[(lay, ty)]
        if ty == 'fstamp': iso[(lay, ty)] = x
        mine = mine_of(E, lay, ty); stem = get(lay) if lay in stems else None
        # (cues of a kind that lie close together: where each begins comes from the rendering of its own group, which follow this one in the list)
        apart = None
        if NG[(lay, ty)] > 1:
            apart = {}
            for _ in range(NG[(lay, ty)]): apart.update(next(it)[3])
        ons = []; verd = {'clear': 0, 'audible': 0, 'faint': 0, 'masked': 0}; both = []; off = 0; masked = []
        for i_, e in enumerate(mine):
            t0 = e['t']; o = apart[i_] if apart is not None else start_of(x, t0, ty)
            ons.append(o); snd_of[id(e)] = o
            if o is not None and (o < EARLY_MS or o > LATE_MS): off += 1
            if o is not None and id(e) in pic_of: both.append(o + pic_of[id(e)])
            if stem is None: continue
            # how it stands in the finished mix: the stem's own share of this sound (the layer's level, the automation and the master's gain there), by projection
            i0, i1 = int(max(0, t0 - 0.01) * SR), int(min(D, t0 + win) * SR); sx = x[i0:i1].astype(np.float64); den = float(np.sum(sx * sx))
            if den <= 1e-14: verd['masked'] += 1; masked.append(t0); continue
            g_ = max(0.0, float(np.sum(stem[i0:i1].astype(np.float64) * sx) / den)); sig = np.zeros_like(mix[max(0, i0 - SR // 4):i1 + SR // 4]); k0 = i0 - max(0, i0 - SR // 4); sig[k0:k0 + (i1 - i0)] = (x[i0:i1] * np.float32(g_))
            m_ = mix[max(0, i0 - SR // 4):i1 + SR // 4]; ta, tb = k0 / SR, (k0 + (i1 - i0)) / SR; S = cv.band_levels(sig, ta, tb); R = cv.band_levels(m_ - sig, ta, tb)
            snr = 10 * np.log10((S + 1e-20) / (R + 1e-20)); top = float(np.max(np.where(S > S.max() * 1e-3, snr, -99)))
            if blow: top = max(top, cv.early(sig, m_ - sig, ta + 0.01))
            v = 'clear' if top >= 6 else 'audible' if top >= 0 else 'faint' if top >= -6 else 'masked'; verd[v] += 1
            if v == 'masked': masked.append(t0)
            mixrows[id(e)] = top
        none = sum(1 for o in ons if o is None)
        P('| %s | %s | %d%s | %s | %s | %s | %s | %s |' % (lay, ty, len(mine), ' (in %d renderings)' % NG[(lay, ty)] if NG[(lay, ty)] > 1 else '', stats(ons), none or '-', off or '-', ' / '.join(str(verd[k]) for k in ('clear', 'audible', 'faint', 'masked')) if stem is not None else 'no stem', stats(both)))
        res['sounds']['%s:%s' % (lay, ty)] = dict(n=len(mine), renderings=NG[(lay, ty)], onset_ms=[x_ for x_ in ons if x_ is not None], no_onset=none, off=off, in_mix=verd, sound_minus_picture_ms=both, masked_at=masked)
        if none > 0.25 * len(mine): fails.append('for %d of the %d %s sounds (%s) no start could be found on the sound itself' % (none, len(mine), ty, lay))
        if off: fails.append('%d %s sounds (%s) start more than half a frame before or a frame after their cue' % (off, ty, lay))
        badb = [d for d in both if d < EARLY_MS or d > LATE_MS]
        # (round two: a footfall's sound against its picture is the feet's own rule, above, with its one in a hundred: its cue against the rig, and its sound on its cue)
        if badb and ty not in ('step', 'ostep', 'pstep'): fails.append('%d %s sounds (%s) are more than half a frame before or a frame after the picture' % (len(badb), ty, lay))
        offf = {round(e['t'], 4) for e in mine if e.get('inframe') is False}; hardm = [t for t in masked if round(t, 4) not in offf]
        if ty in NAMED and hardm: fails.append('%d of the %d %s sounds are masked in the mix (at %s s)' % (len(hardm), len(mine), ty, ', '.join('%.2f' % t for t in hardm[:5])))
        if ty not in NAMED and mine and verd['masked'] > 0.34 * len(mine): fails.append('%d of the %d %s sounds (%s) are masked in the mix' % (verd['masked'], len(mine), ty, lay))

    # ---- the sounds the brief names, one by one
    def table(title, lst, note=''):
        if not lst: return
        P(); P(title + (' ' + note if note else '')); P()
        P('| film time | frame | cue | cue - picture (ms) | sound - cue (ms) | sound - picture (ms) | over the rest of the mix (dB) |'); P('|---|---|---|---|---|---|---|')
        for e in lst:
            p_, s_ = pic_of.get(id(e)), snd_of.get(id(e)); f_ = lambda v: 'n/a' if v is None else '%+.1f' % v
            nm = e['type'] + (' heavy (DECLINED)' if e.get('heavy') else '') + (' ' + str(e['kind']) if e.get('kind') and e['type'] in ('alarm', 'twirl', 'pat', 'blow') else '') + (' ' + str(e.get('who')) + (' (off frame)' if e.get('inframe') is False else '') if e['type'] == 'mouse' else '') + (' n=%s' % e['n'] if e['type'] in ('fstamp', 'fred') and e.get('n') is not None else '')
            P('| %.3f | %d | %s | %s | %s | %s | %s |' % (e['t'], int(math.floor(e['t'] * fps + 1e-6)), nm, f_(p_), f_(s_), f_(None if p_ is None or s_ is None else p_ + s_), f_(mixrows.get(id(e)))))
    P(); P('### The sounds the brief names, one by one')
    table('The stamps (the picture: the frame `files.stateAt` says the stamp lands on):', ev('fstamp')); table('The red frames:', ev('fred'))
    table('The screen\'s alarm, the fist, the palms, the shove, the eyes:', [e for ty in ('alarm', 'knock', 'pat', 'shove', 'eyesout') for e in ev(ty) if not e.get('memory')])
    table('Round two: the fly lands, the swat, the laugh, the file opens, the blow on the key, the count, HELD BACK, a hand laid down:', [e for ty in ('land', 'swat', 'rattle', 'fopen', 'keyblow', 'count', 'held', 'handon') for e in ev(ty) if not e.get('memory')])
    table('Two bodies meeting at a desk (the blow, the hands, the taking; the picture, for the blow: the overseer\'s hand bone against its head bone):', [e for ty in ('blow', 'thud', 'sitdown', 'grip', 'lampout') for e in ev(ty) if not e.get('memory')])
    table('The mouse (the picture: the pointer\'s button, `gui.pointerAt(t).down`; "off frame": the shot has neither that screen nor that mouse in it, by its own camera: such a click is laid low, as a neighbour\'s, and need not stand over the mix):', ev('mouse'))

    # ---- places
    pl = places(cues); hard = hard_edges(cues)
    hall_stems = [k for k in ('roomtone', 'rain', 'crowd', 'crt', 'keys', 'pen', 'steps', 'chairs', 'lamps', 'thunder', 'heavy', 'order', 'body', 'desk', 'sitting', 'detail', 'filling', 'struggle') if k in stems]
    P(); P('## Places'); P()
    if pl:
        P('Where the film is away from the hall, nothing of the hall may sound; each place has its own stem. (A piece a few frames long is a memory cut into the fall.)'); P()
        P('| place | film time | its own stem, rms | the mix, rms | the loudest hall stem inside it | the score | |'); P('|---|---|---|---|---|---|---|'); res['places'] = []
        for pa, pb, ty in pl:
            m0 = edge_at(hard, pa) * 2 + 0.004; m1 = edge_at(hard, pb) * 2 + 0.004; own = PLACE_STEM.get(ty)
            worst = max(((dbr(seg(get(k), pa + m0, pb - m1)), k) for k in hall_stems), default=(-200, ''))
            ownl = dbr(seg(get(own), pa, pb)) if own in stems else -200
            P('| %s | %.3f - %.3f s | %.1f dBFS | %.1f dBFS | %s | %.1f dBFS | %s |' % (ty, pa, pb, ownl, dbr(seg(mix, pa, pb)), 'none: all %d are silent' % len(hall_stems) if worst[0] < -150 else '%s %.1f dBFS' % (worst[1], worst[0]), dbr(seg(get('score'), pa + m0, pb - m1)), '' if ownl > -70 else 'silent by design: the white' if ty == 'white' else 'ITS OWN STEM IS SILENT'))
            if worst[0] > -75: fails.append('the hall (%s) is heard in %s at %.1f dBFS (%.2f s)' % (worst[1], ty, worst[0], pa))
            if ownl < -70 and ty != 'white': fails.append('the place %s at %.2f s has no sound of its own' % (ty, pa))
            res['places'].append(dict(type=ty, a=pa, b=pb, own_rms_db=ownl, mix_rms_db=dbr(seg(mix, pa, pb)), hall_leak_db=worst[0], hall_leak_stem=worst[1]))
        P(); P('Cuts between places: the largest step from one sample to the next within 50 ms of the cut, against the largest in the second before and the second after it.'); P()
        P('| cut at | from | to | cross-fade | largest step at the cut | largest step near it | level 0.2 s before / after |'); P('|---|---|---|---|---|---|---|')
        edges = sorted({round(x, 4) for pa, pb, _ in pl for x in (pa, pb) if 0.05 < x < D - 0.05}); what = lambda t: next((ty for pa, pb, ty in pl if pa <= t < pb), 'hall')
        dmix = np.abs(np.diff(mix, axis=0)).max(axis=1)
        for t in edges:
            at = float(seg(dmix, t - 0.05, t + 0.05).max()); near = float(max(seg(dmix, t - 1.05, t - 0.05).max(), seg(dmix, t + 0.05, t + 1.05).max()))
            P('| %.3f s | %s | %s | %d ms | %.4f | %.4f | %.1f / %.1f dBFS |' % (t, what(t - 0.02), what(t + 0.02), round(2000 * edge_at(hard, t)), at, near, dbr(seg(mix, t - 0.25, t - 0.05)), dbr(seg(mix, t + 0.05, t + 0.25))))
            if at > 2.5 * near + 0.02: fails.append('a click at the cut at %.3f s' % t)
    scenes = raw.get('scenes') or []
    quiet = [(s['name'], s['a'], s['b'], dbr(seg(mix, s['a'], s['b']))) for s in scenes if not s.get('memory') and s['b'] - s['a'] > 0.5]
    P(); P('Every scene outside the story clock has sound (the mix, rms over the scene): ' + ', '.join('%s %.1f' % (nm, lv) for nm, a_, b_, lv in sorted(quiet, key=lambda q: q[1])) + ' dBFS.')
    res['scenes_rms'] = {nm: lv for nm, a_, b_, lv in quiet}
    # v11 owner21 sound4: with the bed out (above), a scene in which nothing is struck, stepped or moved by a motor HAS no sound: that is the owner's choice, not a
    # hole. It is reported; it fails only where the cue sheet has a sounding cue of the scene's own (an event that is not a mark, or a span of its own that is not a
    # place's or an inherited ambience) and the mix is silent all the same.
    SILENT_TY = set(hs_v11c.MARKS) | {'words', 'tone'}; chosen = []
    for nm, a_, b_, lv in quiet:
        if lv >= -60: continue
        own = [e['type'] for e in E if e.get('scene') == nm and not e.get('memory') and e['type'] not in SILENT_TY and a_ - 1e-6 <= e['t'] < b_] + [s_['type'] for s_ in cues['spans'] if s_.get('scene') == nm and not s_.get('inherit') and not s_.get('memory') and s_['type'] not in hs_core.PLACE_TYPES and s_['type'] not in hs_core.BED_LAYERS and s_['type'] not in ('silence', 'hush', 'memo', 'void', 'alone')]
        if BED_OUT and not own: chosen.append('%s (%.1f to %.1f s, %.1f dBFS)' % (nm, a_, b_, lv))
        else: fails.append('the scene %s (%.1f to %.1f s) is all but silent (%.1f dBFS)' % (nm, a_, b_, lv))
    if chosen: P(); P('All but silent, and nothing in them is cued (the bed is out by the owner\'s word, and nothing in these scenes strikes, steps or turns a motor; the music is laid over the film afterwards): ' + '; '.join(chosen) + '.'); res['silent_scenes'] = chosen

    # ---- THE COMING
    com = runs(cues, 'coming'); os_ = [e for e in ev('ostep') if e.get('by') == 'candidate' and not e.get('memory') and e.get('id') in (None, 'overseer')]; later_ = 0      # (the overseer's own: the two that follow it in the rebuilt coming stop on the way, and go back)
    if com:
        # (the board is red more than once in the film: THE COMING is the first time. Of the overseer's footfalls there only its APPROACH is held to "nearer and
        #  brighter, shot by shot": up to the first footfall within 0.3 m of the nearest it gets. After that it stands over the candidate, turns and leaves)
        os_ = sorted((e for e in os_ if com[0][0] - 0.02 <= e['t'] < com[0][1] + 0.02), key=lambda e: e['t'])
        if os_ and all(e.get('dist') is not None for e in os_):
            dmin = min(e['dist'] for e in os_); t_arr = next(e['t'] for e in os_ if e['dist'] <= dmin + 0.3); later_ = sum(1 for e in os_ if e['t'] > t_arr); os_ = [e for e in os_ if e['t'] <= t_arr]
    if com and os_ and 'heavy' in stems:
        P(); P('## THE COMING'); P()
        ca, cb = com[0][0], com[0][1]; H = get('heavy'); rowsC = []
        for e in os_:
            s_ = seg(H, e['t'] - 0.002, e['t'] + 0.12).astype(np.float64); pk = float(to_db(np.max(np.abs(s_)) + 1e-12)); F = np.abs(np.fft.rfft(s_.mean(axis=1) * np.hanning(len(s_)))) ** 2; f = np.fft.rfftfreq(len(s_), 1.0 / SR); m_ = f > 150
            rowsC.append((e, pk, float(np.sum(f[m_] * F[m_]) / (np.sum(F[m_]) + 1e-30))))
        byscene = {}
        for e, pk, cen in rowsC: byscene.setdefault(e.get('scene'), []).append((e, pk, cen))
        order_ = sorted(byscene, key=lambda k: byscene[k][0][0]['t'])
        P('The board\'s order stands from %.2f to %.2f s. The overseer\'s footfalls there (%d), by shot in film order: how far it is from the candidate, the footfall\'s peak in its stem, and where the weight of its spectrum lies above 150 Hz (its brightness).' % (ca, cb, len(os_))); P()
        P('| shot (scene) | film time | footfalls | metres from the candidate | peak in the stem, dBFS (mean) | brightness, Hz (mean) |'); P('|---|---|---|---|---|---|'); means = []
        for k in order_:
            g = [q for q in byscene[k] if q[0].get('kind') != 'close']
            if not g: continue
            P('| %s | %.2f - %.2f | %d | %.1f to %.1f | %.1f | %.0f |' % (k, g[0][0]['t'], g[-1][0]['t'], len(g), g[0][0].get('dist', 0), g[-1][0].get('dist', 0), float(np.mean([q[1] for q in g])), float(np.mean([q[2] for q in g])))); means.append((float(np.mean([q[1] for q in g])), float(np.mean([q[2] for q in g]))))
        up_l = all(means[i + 1][0] >= means[i][0] - 0.5 for i in range(len(means) - 1)); up_b = bool(means) and means[-1][1] > means[0][1] * 1.15 and all(means[i + 1][1] >= means[i][1] * 0.97 for i in range(len(means) - 1))
        C_ = get('crowd') if 'crowd' in stems else None; Rn = get('rain') if 'rain' in stems else None; Rt = get('roomtone') if 'roomtone' in stems else None
        lv = lambda x, a_, b_: dbr(seg(x, a_, b_)) if x is not None else float('nan')
        P(); P('Level by shot: %s. Brightness: %s; from the first shot to the last %.0f Hz to %.0f Hz. (Each step there is dulled by its distance to the candidate, open at 2.5 m and 1.6 kHz at 30 m, as well as levelled by it: tools/sound/hs_scenes.py layer_heavy.)' % ('never falls from one shot to the next (to half a dB)' if up_l else 'NOT rising shot by shot', 'never falls from one shot to the next (to 3 %)' if up_b else 'NOT rising shot by shot (to 3 %) and by 15 % in all', means[0][1] if means else 0, means[-1][1] if means else 0))
        P(); P('The room under the steps (rms dBFS in the 4 s before the order / from 3 s after it to the end of the coming): the typing %.1f / %.1f; the rain %.1f / %.1f; the room\'s hum %.1f / %.1f; the score %.1f / %.1f.' % (
            lv(C_, ca - 4, ca), lv(C_, ca + 3, cb - 2), lv(Rn, ca - 4, ca), lv(Rn, ca + 3, cb - 2), lv(Rt, ca - 4, ca), lv(Rt, ca + 3, cb - 2), lv(get('score'), ca - 4, ca), lv(get('score'), ca + 3, cb - 2)))
        if later_: P(); P('Once it has arrived the overseer takes %d more footfalls while the order stands (it stands over the candidate, turns, leaves): those are not held to the rule.' % later_)
        for a2, b2, _g in com[1:]:
            P(); P('The board is red again from %.2f to %.2f s (%s): the hall is quiet under the steps there too (the typing %.1f dBFS rms).' % (a2, b2, ', '.join(sorted({str(s.get('scene')) for s in cues['spans'] if s['type'] == 'coming' and s['a'] >= a2 - 0.01 and s['b'] <= b2 + 0.01})), lv(C_, a2 + 1.5, b2 - 0.5)))
        res['coming'] = dict(a=ca, b=cb, steps=len(os_), level_by_shot=[m[0] for m in means], brightness_by_shot=[m[1] for m in means], crowd=[lv(C_, ca - 4, ca), lv(C_, ca + 3, cb - 2)], rain=[lv(Rn, ca - 4, ca), lv(Rn, ca + 3, cb - 2)])
        if not up_l: fails.append('the overseer\'s steps do not grow from shot to shot')
        if not up_b: fails.append('the overseer\'s steps do not brighten shot by shot')
        rws = sorted((s for s in cues['spans'] if s['type'] == 'rows' and ca - 0.01 <= s['a'] < cb + 0.01), key=lambda s: s['a']) if (raw.get('mix') or {}).get('coming_rows') else []
        if rws and C_ is not None:
            # (round two) the typing dies row by row ahead of it: the share of the rows it has still to pass that are at work (the cue: comingplan.js bowOf), and
            # the typing's own stem, window by window. It may never come back up from one window to the next, and by the last it is 20 dB under where it was
            lvs = [(s.get('scene'), s['a'], s['b'], float(s['v'][0]), float(s['v'][-1]), lv(C_, s['a'] + 0.3, max(s['a'] + 0.4, s['b'] - 0.1))) for s in rws]; l0 = lv(C_, ca - 4, ca)
            P(); P('The typing dies row by row (the span `rows`: the share of the desks between the overseer and the candidate whose sitters have not yet lowered their heads). Before the board goes red the typing\'s stem is %.1f dBFS rms.' % l0); P()
            P('| window (scene) | film time | rows still at work, from / to | the typing, rms dBFS |'); P('|---|---|---|---|')
            for sc_, a_, b_, v0, v1, l_ in lvs: P('| %s | %.2f - %.2f | %.2f / %.2f | %.1f |' % (sc_, a_, b_, v0, v1, l_))
            res['coming']['rows'] = [dict(scene=q[0], a=q[1], b=q[2], share=[q[3], q[4]], crowd_db=q[5]) for q in lvs]
            if any(lvs[i + 1][5] > lvs[i][5] + 1.0 for i in range(len(lvs) - 1)): fails.append('the typing comes back up from one window of the coming to the next')
            if lvs[-1][5] > l0 - 20: fails.append('the typing has not died by the last window of the coming (%.1f dB under where it was)' % (l0 - lvs[-1][5]))
        elif C_ is not None and lv(C_, ca + 3, cb - 2) > lv(C_, ca - 4, ca) - 20: fails.append('the typing does not go down under the overseer\'s steps (%.1f dB)' % (lv(C_, ca + 3, cb - 2) - lv(C_, ca - 4, ca)))

    # ---- the hall sits
    waves = ev('sitwave')
    if waves and 'sitting' in stems:
        P(); P('## The hall sits'); P()
        Sg = get('sitting'); sig_ = ev('signal'); res['sitting'] = []
        if sig_: P('The tone: at %.3f s%s.' % (sig_[0]['t'], ' (the loudspeaker\'s own tone, in the voice stem: a 0.1 s window there is %.1f dBFS rms, against %.1f in the 0.3 s before it)' % (dbr(seg(get('voice'), sig_[0]['t'] + 0.02, sig_[0]['t'] + 0.12)), dbr(seg(get('voice'), sig_[0]['t'] - 0.35, sig_[0]['t'] - 0.05))) if sig_[0].get('by') == 'voice' and 'voice' in stems else ''))
        P(); P('For each stretch of the picture that shows the hall going down: the bodies that land in it by the cue, and the stem. "expected" is the count of landings in each tenth of a second, each weighted by 1 / distance to the lens and delayed by the time sound takes to come from there; "heard" is the stem\'s energy in the same tenths. The two should rise and fall together.'); P()
        P('| window (scene) | film time | bodies that land | chairs drawn in | nearest / farthest body, m | expected peak at | heard peak at | correlation of the two curves | the stem, rms / peak dBFS |'); P('|---|---|---|---|---|---|---|---|---|')
        for w in waves:
            dur = w.get('dur', 3.0); nb = max(1, int(round(dur / 0.1))); exp = np.zeros(nb); ds = []
            for tau, x, z in w.get('seats') or []:
                d = math.hypot(x, z, 0.5); ds.append(d); k = int((tau + d / 343.0) / 0.1)
                if 0 <= k < nb: exp[k] += 1.0 / max(d, 1.6) ** 2
            for tau, ln, x, z in w.get('pulls') or []:
                d = math.hypot(x, z, 0.5)
                for q in np.arange(tau, tau + ln, 0.1):
                    k = int((q + d / 343.0) / 0.1)
                    if 0 <= k < nb: exp[k] += 0.3 / max(d, 1.6) ** 2
            s_ = seg(Sg, w['t'], w['t'] + nb * 0.1).astype(np.float64); hop = int(0.1 * SR); m_ = len(s_) // hop; got = np.sum(s_[:m_ * hop].reshape(m_, hop, 2) ** 2, axis=(1, 2)) if m_ else np.zeros(0)
            if sig_ and sig_[0].get('by') != 'voice' and w['t'] <= sig_[0]['t'] < w['t'] + dur: got[:int((sig_[0]['t'] - w['t'] + 1.2) / 0.1)] = 0
            k_ = min(len(exp), len(got)); cor = float(np.corrcoef(np.sqrt(exp[:k_]), np.sqrt(got[:k_]))[0, 1]) if k_ > 3 and exp[:k_].std() > 0 and got[:k_].std() > 0 else float('nan')
            P('| %s | %.2f - %.2f | %d | %d | %.1f / %.1f | %.2f s | %.2f s | %.2f | %.1f / %.1f |' % (w.get('scene'), w['t'], w['t'] + dur, len(w.get('seats') or []), len(w.get('pulls') or []), min(ds) if ds else 0, max(ds) if ds else 0,
                w['t'] + (np.argmax(exp) + 0.5) * 0.1, w['t'] + (np.argmax(got) + 0.5) * 0.1 if len(got) else 0, cor, dbr(seg(Sg, w['t'], w['t'] + dur)), float(to_db(np.max(np.abs(seg(Sg, w['t'], w['t'] + dur))) + 1e-12))))
            res['sitting'].append(dict(scene=w.get('scene'), t=w['t'], dur=dur, seats=len(w.get('seats') or []), pulls=len(w.get('pulls') or []), correlation=cor))
            if not (cor > 0.5): fails.append('the wave of the hall sitting (%s) does not follow the bodies that land (correlation %.2f)' % (w.get('scene'), cor))
        cr = [s for s in cues['spans'] if s['type'] == 'crowd']
        first = min((s['a'] for s in cr), default=None)
        if first is not None and 'crowd' in stems:
            P(); P('The typing: no `crowd` span before %.2f s (the hall is on its feet: nobody types); the crowd stem is %.1f dBFS rms from 45 s to the tone and %.1f dBFS in the ten seconds after the last window.' % (first, dbr(seg(get('crowd'), 45.0, waves[0]['t'])), dbr(seg(get('crowd'), waves[-1]['t'] + waves[-1].get('dur', 3), waves[-1]['t'] + waves[-1].get('dur', 3) + 10))))
            if dbr(seg(get('crowd'), 45.0, waves[0]['t'])) > -70: fails.append('typing is heard while the hall is on its feet')

    # ---- the files
    stp = ev('fstamp')
    if stp and ('desk', 'fstamp') in iso:
        P(); P('## The files'); P()
        x = iso[('desk', 'fstamp')].astype(np.float64).mean(axis=1); memo = runs(cues, 'memo'); void = runs(cues, 'void'); rows_ = []
        for i, e in enumerate(stp):
            pk = float(np.max(np.abs(x[int(e['t'] * SR):int((e['t'] + 0.05) * SR)])) + 1e-12); en = float(np.sum(x[int(e['t'] * SR):int((e['t'] + 0.6) * SR)] ** 2))
            nxt = stp[i + 1]['t'] if i + 1 < len(stp) else None
            # how far it has died away before the next one lands: the largest sample in the 15 ms before the next stamp, against its own peak
            before = float(np.max(np.abs(x[int((nxt - 0.015) * SR):int((nxt - 0.001) * SR)])) + 1e-12) if nxt is not None else None
            # how long it takes to fall 20 dB under its peak (the last instant it is still over that)
            w_ = np.abs(x[int(e['t'] * SR):int((e['t'] + 0.6) * SR)]); over = np.nonzero(w_ > pk * 0.1)[0]; t20 = (over[-1] / SR * 1000) if len(over) else 0.0
            rows_.append((e, pk, en, None if before is None else float(to_db(before / pk)), t20, None if nxt is None else (nxt - e['t']) * 1000))
        norm = [r for r in rows_ if not r[0].get('heavy')]; hv = [r for r in rows_ if r[0].get('heavy')]
        P('%d stamps in the film (%d of them the last, DECLINED). Each is a blow: it is 20 dB under its own peak after %s ms (least / median / most), and by the time the next one lands it has fallen to %s dB under its peak; the stamps are %s ms apart. (A page that comes up with its stamp already standing on it has no stamp: the picture has none either.)' % (
            len(stp), len(hv), stats([r[4] for r in norm]) if norm else 'n/a', stats([r[3] for r in rows_ if r[3] is not None]), stats([r[5] for r in rows_ if r[5] is not None])))
        ring = [r for r in rows_ if r[3] is not None and r[3] > -20]
        if ring: fails.append('%d stamps have not died away 20 dB before the next one lands: a run of them would hum' % len(ring))
        if hv and norm:
            dh = 10 * math.log10(hv[0][2] / (float(np.mean([r[2] for r in norm])) + 1e-30)); P(); P('DECLINED against the others: %+.1f dB in energy, %+.1f dB in peak; 20 dB under its peak after %.0f ms.' % (dh, to_db(hv[0][1] / float(np.mean([r[1] for r in norm]))), hv[0][4]))
            res['declined'] = dict(energy_db=dh, t20_ms=hv[0][4])
            if dh < 3: fails.append('the last stamp is not heavier than the others (%+.1f dB)' % dh)
        if memo and void:
            ma, mb = memo[0][0], memo[0][1]; va, vb = void[0][0], void[0][1]
            nxt_ = sorted((e for e in E if va + 0.7 < e['t'] < vb - 0.1 and e['type'] in ('key', 'enter', 'mouse', 'alarm', 'fpage', 'fstamp') and not e.get('memory')), key=lambda e: e['t']); vq_ = (nxt_[0]['t'] if nxt_ else vb) - 0.1
            P(); P('The mix while it reads (%.2f to %.2f s): %.1f dBFS rms; in the two seconds before the files open: %.1f. After DECLINED (the span `void`, %.2f to %.2f s): from 0.7 s after the stamp to 0.1 s before the cut %.1f dBFS rms (peak %.1f); in the half second after the cut %.1f.' % (
                ma, mb, dbr(seg(mix, ma, mb)), dbr(seg(mix, ma - 2.2, ma - 0.2)), va, vb, dbr(seg(mix, va + 0.7, vq_)), float(to_db(np.max(np.abs(seg(mix, va + 0.7, vq_))) + 1e-12)), dbr(seg(mix, vb + 0.02, vb + 0.5))))
            if nxt_: P(); P('(After DECLINED the picture goes on at that desk: a `%s` at %.2f s. "Nothing" is measured up to a tenth of a second before it, not to the cut.)' % (nxt_[0]['type'], nxt_[0]['t']))
            res['void'] = dict(a=va, b=vb, rms_db=dbr(seg(mix, va + 0.7, vq_)), after_db=dbr(seg(mix, vb + 0.02, vb + 0.5)))
            if dbr(seg(mix, va + 0.7, vq_)) > -50: fails.append('after DECLINED there is not nothing (%.1f dBFS)' % dbr(seg(mix, va + 0.7, vq_)))

    # ---- the fall
    winds = [s for s in cues['spans'] if s['type'] == 'wind']
    if winds and 'well' in stems:
        P(); P('## The fall'); P()
        W = get('well'); fa, fb = min(s['a'] for s in winds), max(s['b'] for s in winds); eo = ev('eyesout'); last_ = [s for s in cues['spans'] if s['type'] == 'well' and s.get('out') and s['a'] < fb <= s['b'] + 0.05]; fo_ = float(last_[0]['out']) if last_ else 0.0; te = eo[0]['t'] if eo else min(fb, last_[0]['b'] - fo_) if last_ else fb
        sp_ = next((r for r in (probe or {}).get('rows', []) if r['kind'] == 'fallspeed'), None)
        V_WIND = 5.0      # m/s: from here on the wind is what the well's stem is made of (before it: the shove, and the shaft's own air being left behind)
        P(('The wind runs from %.3f s (film) to ' + ('the eyes going out' if eo else 'where the picture begins to go white, and the wind with it,' if fo_ else 'the end of the scene') + ' at %.3f s, in %d piece(s) (where a memory that is HEARD is cut in, the wind is cut). The stem\'s level in each half second of the fall, measured only where the fall is in the picture (the frames of a memory are left out of the mean), against how fast the picture\'s own body falls there (the probe: its hips). In the first rows the stem still carries the shove and the shaft\'s own air, which the fall leaves behind; the wind is held against the speed from %.0f m/s on.') % (fa, te, len(winds), V_WIND)); P()
        P('| film time | of it in the fall | the picture falls at, m/s | the well stem there, rms dBFS |'); P('|---|---|---|---|'); lv_ = []; vs_ = []
        for t0 in np.arange(fa, te - 0.05, 0.5):
            t1 = min(te, t0 + 0.5); i0, i1 = int(t0 * SR), int(t1 * SR); m_ = np.zeros(max(0, i1 - i0), bool)
            for s in winds:
                a_, b_ = max(t0, s['a'] + 0.015), min(t1, s['b'] - 0.015)
                if b_ > a_: m_[int(a_ * SR) - i0:int(b_ * SR) - i0] = True
            v = None
            if sp_:
                c = [q for q in sp_['v'] if q[1] is not None and t0 - 0.13 <= q[1] < t1]
                v = float(np.mean([q[2] for q in c])) if c else None
            share = float(m_.mean()) if len(m_) else 0.0; l_ = dbr(W[i0:i1][m_]) if m_.any() else None
            P('| %.2f - %.2f | %d %% | %s | %s |' % (t0, t1, round(100 * share), 'n/a' if v is None else '%.1f' % v, 'n/a' if l_ is None else '%.1f' % l_))
            if l_ is not None and share >= 0.25 and v is not None and v >= V_WIND and t0 >= fa + 0.45: lv_.append(l_); vs_.append(v)      # (not the first half second: the hit's own sound and the place's air as it is left behind)
        cor_ = float(np.corrcoef(np.log(np.maximum(vs_, 1e-3)), lv_)[0, 1]) if len(lv_) > 2 else float('nan')
        speeds_up = len(vs_) > 2 and vs_[-1] > 2.0 * vs_[0]
        rising = len(lv_) > 2 and cor_ > 0.8 and (lv_[-1] > lv_[0] + 6 or not speeds_up)
        P(); P('The wind %s (from %.0f m/s on: correlation of level with the logarithm of the speed %.2f over %d rows; from %.1f to %.1f dBFS).' % (('rises with the fall' if speeds_up else 'follows the fall: the picture lets it go and then slows it, and the wind falls back with it') if rising else 'does NOT follow the fall', V_WIND, cor_, len(lv_), lv_[0] if lv_ else 0, lv_[-1] if lv_ else 0))
        if not rising: fails.append('the fall\'s wind does not follow the fall\'s speed')
        mem = [s for s in scenes if s.get('memory')]
        if mem:
            P(); P('| memory | film time | frames | shows | the well stem in its middle, rms dBFS | what is heard instead (the three loudest stems, rms dBFS) | the well stem 50 ms after it |'); P('|---|---|---|---|---|---|---|')
            for s in mem:
                if s.get('heard') is False: P('| %s | %.3f - %.3f | %d | %s | (not heard: a picture only. Round three, below) | | |' % (s['memory'], s['a'], s['b'], round((s['b'] - s['a']) * fps), s.get('of'))); continue
                mid = (s['a'] + 0.02, s['b'] - 0.02); wl = dbr(seg(W, *mid)); top = sorted(((dbr(seg(get(k), *mid)), k) for k in stems if k != 'well'), reverse=True)[:3]
                P('| %s | %.3f - %.3f | %d | %s | %.1f | %s | %.1f |' % (s['memory'], s['a'], s['b'], round((s['b'] - s['a']) * fps), s.get('of'), wl, ', '.join('%s %.1f' % (k, v) for v, k in top if v > -90) or 'nothing', dbr(seg(W, s['b'] + 0.03, s['b'] + 0.08))))
                if wl > -60 and s['b'] < te: fails.append('the fall is heard through the memory %s (%.1f dBFS)' % (s['memory'], wl))
                if not any(v > -60 for v, k in top): fails.append('the memory %s has no sound of its own' % s['memory'])
        # (the eyes going out has a sound of its own, a small dry tick as the wind is cut: 0.12 s are left to it)
        after = tick_ = None
        if eo:
            TICK = 0.12; after = dbr(seg(mix, te + TICK, fb)) if fb > te + TICK + 0.05 else None; tick_ = float(to_db(np.max(np.abs(seg(mix, te, te + TICK))) + 1e-12))
            P(); P('The eyes go out at %.3f s: in the 50 ms before it the mix is %.1f dBFS rms; in the %.2f s around their going out (the wind\'s last milliseconds as it is cut, and the small tick) it peaks at %.1f dBFS; from there to the end of the scene (%.3f s) the mix is %s dBFS rms.' % (te, dbr(seg(mix, te - 0.06, te - 0.01)), TICK, tick_, fb, 'n/a' if after is None else '%.1f' % after))
            if after is not None and after > -60: fails.append('the fall is still heard after the eyes go out (%.1f dBFS)' % after)
        elif fo_:
            wl0, wl1 = dbr(seg(W, te - 0.2, te)), dbr(seg(W, fb - 0.1, fb))
            P(); P('The picture goes white from %.3f s to the end of the scene (%.3f s), and the wind goes out with it: the well stem is %.1f dBFS rms in the 0.2 s before, %.1f dBFS in the last tenth of a second of the scene.' % (te, fb, wl0, wl1))
            if wl1 > -40: fails.append('the fall is still heard as the picture stands white (%.1f dBFS)' % wl1)
        res['fall'] = dict(a=fa, eyes=te, b=fb, level=lv_, speed=vs_, correlation=cor_, after_eyes_db=after, tick_peak_db=tick_)

    # ---- the end
    chart = next((e['t'] for e in ev('tone') if e.get('kind') == 'resolve'), None)
    if chart is not None:
        P(); P('## Before the card'); P()
        outs = [s for s in cues['spans'] if s.get('out') and abs(s['b'] - chart) < 0.05]; fo = float(outs[0]['out']) if outs else 0.0
        steps_ = ', '.join('%.1f' % dbr(seg(mix, chart - k * 0.1, chart - (k - 1) * 0.1)) for k in range(8, 0, -1)); last_ = dbr(seg(mix, chart - 0.1, chart))
        P('What first comes up in the white (the sentence, since the piece `end3`; the closing chart follows it: the marks `quote` and `card`) begins at %.3f s. %s The mix in each tenth of a second of the last 0.8 s before it, dBFS rms: %s. In each of the first three seconds of the chart: %s; the last half second of the film: %.1f.' % (chart,
            ('The picture fades to black over the %.2f s before it (the last shot\'s own fadeOut, as the cue sheet read it), and the place\'s sound with it.' % fo) if fo else 'The cue sheet found no fade of the picture before it.',
            steps_, ', '.join('%.1f' % dbr(seg(mix, chart + k, chart + k + 1)) for k in range(3)), dbr(mix[-SR // 2:])))
        P('Under the chart the score stem is %.1f dBFS rms and every other stem %.1f.' % (dbr(seg(get('score'), chart + 0.5, D)), max(dbr(seg(get(k), chart + 0.5, D)) for k in stems if k != 'score')))
        res['card'] = dict(t=chart, fade_s=fo, before_db=dbr(seg(mix, chart - 0.3, chart)), last_tenth_db=last_)
        if last_ > -45: fails.append('no silence before the card: the mix is %.1f dBFS in the tenth of a second before it' % last_)
        if max(dbr(seg(get(k), chart + 0.5, D)) for k in stems if k != 'score') > -70: fails.append('something other than the score sounds under the closing chart')

    # ---- round two (lab/v11/sound2)
    r2 = (raw.get('v11') or {}).get('round2') or {}; res['round2'] = {}
    if r2:
        P(); P('## Round two: the film as the owner\'s sixth block re-made it'); P()
        # the fly: its wings from the first frame to its first landing, and gone when it has landed
        flys = sorted((s for s in cues['spans'] if s['type'] == 'fly'), key=lambda s: s['a']); lands = sorted(ev('land'), key=lambda e: e['t'])
        if flys and 'fly' in stems:
            Fy = get('fly'); a0 = flys[0]['a']; l0 = lands[0]['t'] if lands else flys[-1]['b']; secs = [dbr(seg(Fy, t0, min(t0 + 1.0, l0))) for t0 in np.arange(a0 + 0.5, l0 - 0.3, 1.0)]
            before = dbr(seg(Fy, l0 - 0.3, l0 - 0.03)); nxt = min([s['a'] for s in flys if s['a'] > l0 + 0.05] + [l0 + 1.0]); after = dbr(seg(Fy, l0 + 0.35, max(l0 + 0.45, nxt - 0.05)))
            P('The fly. Its wings (and, outside, the air past the lens) are in the `fly` stem from %.2f s to its first landing at %.3f s: second by second %.1f to %.1f dBFS rms (the quietest and the loudest second). In the 0.3 s before it lands the stem is %.1f dBFS; from 0.35 s after, %.1f. %d spans, %d landings, %d swat.' % (
                a0, l0, min(secs) if secs else -200, max(secs) if secs else -200, before, after, len(flys), len(lands), len(ev('swat'))))
            res['round2']['fly'] = dict(a=a0, land=l0, quietest_db=min(secs) if secs else None, before_db=before, after_db=after)
            if secs and min(secs) < -80: fails.append('the fly\'s wings drop out before it lands (%.1f dBFS in one second of the flight)' % min(secs))
            if after > before - 25 and after > -75: fails.append('the fly\'s wings do not stop when it lands (%.1f dBFS after, %.1f before)' % (after, before))
        # the hall filling: the treads of those who arrive, stretch by stretch
        fw = ev('fillwalk')
        if fw and 'filling' in stems:
            Fg = get('filling'); P(); P('The hall fills. For each stretch of the picture that shows the walk-in: the treads the cue lists (crowd.fill.stateOf: the function the picture places its walkers by; there is no second reading of it), how far the walkers are from the lens, and the stem.'); P()
            P('| film time | hall clock | treads | nearest / farthest, m | the `filling` stem, rms dBFS | the `steps` stem (the four) there |'); P('|---|---|---|---|---|---|'); res['round2']['fill'] = []
            for e in fw:
                ds = [math.hypot(q[1], q[2]) for q in e.get('steps') or []]; l_ = dbr(seg(Fg, e['t'], e['t'] + e.get('dur', 0))); ls_ = dbr(seg(get('steps'), e['t'], e['t'] + e.get('dur', 0))) if 'steps' in stems else float('nan')
                P('| %.2f - %.2f | %s | %d | %.1f / %.1f | %.1f | %.1f |' % (e['t'], e['t'] + e.get('dur', 0), ' to '.join('%.2f' % v for v in e.get('hall') or []), len(ds), min(ds) if ds else 0, max(ds) if ds else 0, l_, ls_)); res['round2']['fill'].append(dict(t=e['t'], steps=len(ds), rms_db=l_))
                if ds and l_ < -70: fails.append('the hall fills at %.1f s and is not heard to' % e['t'])
        # TIME: no typing after it
        if r2.get('time') and 'crowd' in stems:
            tT = float(r2['time']['t']); Cw = get('crowd'); t1 = min(D, tT + 30.0); m_ = np.ones(max(0, int(t1 * SR) - int((tT + 2.5) * SR)), bool)
            for s in cues['spans']:
                if s['type'] == 'crowd' and s.get('memory'): m_[max(0, int((s['a'] - 0.1) * SR) - int((tT + 2.5) * SR)):max(0, int((s['b'] + 0.1) * SR) - int((tT + 2.5) * SR))] = False
            aft = dbr(Cw[int((tT + 2.5) * SR):int(t1 * SR)][m_]) if m_.any() else -200.0; bef = dbr(seg(Cw, tT - 5.0, tT - 0.5))
            P(); P('TIME. The board says it at %.3f s. The typing\'s stem is %.1f dBFS rms in the five seconds before and %.1f dBFS from 2.5 s after it to %.1f s (memories left out): the hall has stopped.' % (tT, bef, aft, t1))
            res['round2']['time'] = dict(t=tT, before_db=bef, after_db=aft)
            if aft > -70: fails.append('the hall still types after TIME (%.1f dBFS)' % aft)
        # the hit: louder than any footfall on the gangway
        hit = [e for e in ev('shove') if e.get('hit')]
        if hit and 'well' in stems:
            # (by its energy over a tenth of a second: the master's limiter holds every peak of the film to one ceiling, the hit's and a footfall's alike)
            Ww = get('well'); en = lambda t_: dbr(seg(Ww, t_ - 0.005, t_ + 0.115)); pkh = en(hit[0]['t']); st_ = [en(e['t']) for e in ev('pstep') if e.get('room') == 'well' and not e.get('memory') and abs(e['t'] - hit[0]['t']) > 0.3]
            P(); P('The hit (both palms on its chest, at %.3f s): over the tenth of a second from it the well stem is %.1f dBFS rms; the loudest footfall, knee or palm on the gangway measured the same way: %.1f dBFS.' % (hit[0]['t'], pkh, max(st_) if st_ else -200))
            res['round2']['hit'] = dict(t=hit[0]['t'], rms_db=pkh, loudest_step_db=max(st_) if st_ else None)
            if st_ and pkh < max(st_) + 3.0: fails.append('the hit is not the loudest thing on the gangway (%.1f dBFS over a tenth of a second against a footfall at %.1f)' % (pkh, max(st_)))
        # the white: the fall loses its weight before it loses its level
        wp = [s for s in cues['spans'] if s['type'] == 'well' and s.get('white') and s.get('out')]
        if wp and 'well' in stems:
            s = wp[0]; o = float(s['out']); gn = float(s.get('gone') or 0.0); Ww = get('well'); ra, rb_ = s['b'] - o, s['b'] - gn
            def cen(x):
                x = x.astype(np.float64).mean(axis=1); Fq = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2; f = np.fft.rfftfreq(len(x), 1.0 / SR); m2 = f > 60
                return float(np.sum(f[m2] * Fq[m2]) / (np.sum(Fq[m2]) + 1e-30))
            w0 = seg(Ww, ra - 0.6, ra - 0.05); w1 = seg(Ww, ra + 0.5 * (rb_ - ra), ra + 0.75 * (rb_ - ra)); c0, c1 = cen(w0), cen(w1)
            P(); P('The white. The picture goes white from %.3f to %.3f s. In the 0.55 s before, the well stem is %.1f dBFS rms with the weight of its spectrum at %.0f Hz; from half way to three quarters of the way into the white it is %.1f dBFS at %.0f Hz: it loses its weight before it loses its level. In the last tenth of a second of the scene: %.1f dBFS.' % (
                ra, rb_, dbr(w0), c0, dbr(w1), c1, dbr(seg(Ww, s['b'] - 0.1, s['b'])))); res['round2']['white'] = dict(a=ra, b=rb_, centroid_hz=[c0, c1], level_db=[dbr(w0), dbr(w1)])
            if not c1 > 1.5 * c0: fails.append('the fall does not lose its weight as the picture goes white (%.0f Hz to %.0f Hz)' % (c0, c1))
        # nothing of a scene that is out of the cut; every cue where the cut list puts its instant
        names = {s['name'] for s in scenes}; stray = sorted({str(e.get('scene')) for e in list(E) + list(cues['spans']) if e.get('scene') and e['scene'] not in names})
        gone_ = ('come1', 'come2', 'come3', 'come4', 'comeF', 'comeR', 'officer', 'decide', 'hands', 'out', 'seat', 'easy', 'take', 'glad', 'think', 'rule', 'delib', 'submit54'); still_ = sorted(n_ for n_ in gone_ if n_ in names)
        edl_ = raw.get('edl') or []; off_ = []
        for e in raw.get('events') or []:
            if e.get('page') is None or e.get('cutin') is not None: continue
            st_ = next((q for q in edl_ if q[0] - 1e-6 <= e['page'] < q[1] - 1e-6), None)
            if st_ is not None and abs(st_[2] + e['page'] - st_[0] - e['t']) > 2e-3 and not (e['type'] == 'voice'): off_.append((e['type'], e['t']))
        P(); P('What is out of the cut leaves nothing behind: %d scenes are in the cue sheet (%s); cues that name a scene which is not among them: %s; scenes of the first cut that the cut list still has: %s; cues that do not stand where the cut list puts their page time: %d.' % (
            len(names), ', '.join(sorted(n_ for n_ in names if not n_.startswith('mem_'))), ', '.join(stray) or 'none', ', '.join(still_) or 'none', len(off_)))
        res['round2']['cut'] = dict(scenes=sorted(names), stray=stray, old=still_, off=len(off_))
        if stray: fails.append('cues of scenes that are not in the cut: ' + ', '.join(stray))
        if off_: fails.append('%d cues do not stand where the cut list puts them (%s)' % (len(off_), ', '.join('%s %.3f' % q for q in off_[:5])))

    # ---- round three (lab/v11/sound3)
    v11r = raw.get('v11') or {}; r3 = v11r.get('round3') or {}; res['round3'] = {}
    if r3 or v11r.get('air'):
        P(); P('## Round three: the film as the owner\'s eighth block re-made it (her fight, the blow, the files, the fall)'); P()
        RE = [e for e in (raw.get('events') or []) if not e.get('memory')]; RS = [s for s in (raw.get('spans') or []) if not s.get('memory')]
        live = sorted([s for s in scenes if not s.get('memory')], key=lambda s: s['a']); sc_of = lambda t: next((s['name'] for s in live if s['a'] - 1e-6 <= t < s['b'] - 1e-6), 'story')
        tau = lambda t: next((t - s['a'] for s in live if s['a'] - 1e-6 <= t < s['b'] - 1e-6), t)
        FOUR = ('blow', 'ask', 'g11', 'g11f', 'held', 'out', 'fall'); INFO = ('neck', 'slide', 'halt')
        # (1) in the four scenes nothing of the picture is without its cue and no cue without its picture
        P('**The four scenes: the picture against the cue sheet.** Every kind of event the probe reads off the film (the table at the head of this file), counted scene by scene; `neck`, `slide` and `halt` are for information (a move that swells from nothing begins where a threshold says). A footfall is paired within 0.12 s, anything else within 0.25 s.'); P()
        P('| scene | film time | footfalls in the picture / paired | footfalls without a cue | footstep cues without a footfall | other picture events without a cue | other cues without a picture event | for information: turns of a head without a cue / cues without |'); P('|---|---|---|---|---|---|---|---|')
        pic = res.get('picture') or {}; fq = pic.get('feet') or {}; bad4 = []
        for nm in FOUR:
            sc = next((s for s in live if s['name'] == nm), None)
            if not sc: continue
            inn = lambda t: sc['a'] - 1e-6 <= t < sc['b'] - 1e-6
            fl_ = [t for t in fq.get('lone_t', []) if inn(t)]; fe_ = [t for t in fq.get('extra', []) if inn(t)]; fn_ = sum(1 for r in (probe or {}).get('rows', []) if r['kind'] == 'foot' and r.get('t') is not None and inn(r['t']))
            ol_ = [(k, t) for k, v in pic.items() if isinstance(v, dict) and k not in INFO and k != 'feet' for t in (v.get('lone') or []) if inn(t)]
            oe_ = [(k, t) for k, v in pic.items() if isinstance(v, dict) and k not in INFO and k != 'feet' for t in (v.get('extra') or []) if inn(t)]
            nk = pic.get('neck') or {}; nl_ = [t for t in nk.get('lone', []) if inn(t)]; ne_ = [t for t in nk.get('extra', []) if inn(t)]
            fmt = lambda L_: ', '.join('%.3f (%.2f)' % (t, t - sc['a']) for t in L_[:10]) + (' ...' if len(L_) > 10 else '') if L_ else '-'
            fmk = lambda L_: ', '.join('%s %.3f (%.2f)' % (k, t, t - sc['a']) for k, t in L_[:8]) if L_ else '-'
            P('| %s | %.3f - %.3f | %d / %d | %s | %s | %s | %s | %d / %d |' % (nm, sc['a'], sc['b'], fn_, fn_ - len(fl_), fmt(fl_), fmt(fe_), fmk(ol_), fmk(oe_), len(nl_), len(ne_)))
            if fl_ or fe_ or ol_ or oe_: bad4.append('%s: %d footfalls without a cue, %d footstep cues without a footfall, %d other picture events without a cue, %d other cues without a picture event' % (nm, len(fl_), len(fe_), len(ol_), len(oe_)))
        res['round3']['four'] = bad4
        P(); P('(Film time, and in brackets seconds into the scene as the cut has it.) ' + ('**In the four scenes no picture event is without a cue and no cue without a picture event.**' if not bad4 else '**NOT CLEAN: ' + '; '.join(bad4) + '.**'))
        if bad4: fails.append('the four scenes: ' + '; '.join(bad4))
        # (2) what is left over from scenes that no longer exist
        lo_ = [n_ for n_ in (raw.get('notes') or []) if 'left over' in n_]; chest = [e for e in E if e['type'] == 'blow' and e.get('kind') == 'chest']
        P(); P('**Left over.** ' + (' '.join(lo_) if lo_ else 'The sheet\'s own notes name nothing left over.') + ' Cues of kind `chest` (the hand in her chest plate, a scene that is gone) in the sheet: %d.' % len(chest))
        fg = [e for e in RE if e.get('scene') == 'held' and e.get('src') == 'fight']
        if fg and chest: fails.append('the blow on her chest plate (a scene the fight replaced) is still cued')
        # (3) the two hardest sounds before the fall, and that they are not the same sound
        fist = next((e for e in E if e['type'] == 'blow' and e.get('by') == 'fist'), None); helm = next((e for e in E if e['type'] == 'blow' and e.get('kind') == 'floor' and e.get('r3')), None)
        sb = next((e for e in RE if e['type'] == 'stepback'), None); t_fall = sb['t'] if sb else D
        if fist and helm and 'struggle' in stems:
            St = get('struggle'); en = lambda x_, t_: dbr(seg(x_, t_ - 0.005, t_ + 0.115)); CONTACT = ('blow', 'thud', 'grip', 'knock', 'swat', 'pat', 'shove', 'keyblow', 'fstamp', 'sitdown', 'pdoor', 'lock', 'shutdown')
            rank = sorted(((en(mix, e['t']), e) for e in E if e['type'] in CONTACT and e['t'] < t_fall - 0.2), key=lambda q: -q[0])
            P(); P('**What is meant to hurt.** Every sound of contact before he steps back (%d cues of type %s), by the energy of the finished mix over the tenth of a second from the contact (a peak says nothing: the master holds every peak of the film to one ceiling). The ten hardest:' % (len(rank), ', '.join(CONTACT))); P()
            P('| | film s | scene (s into it) | cue | the mix over that tenth, dBFS rms | the second before it | over that second |'); P('|---|---|---|---|---|---|---|')
            name = lambda e: e['type'] + ''.join(' ' + str(e[k]) for k in ('kind', 'part', 'by') if e.get(k)) + (' (DECLINED / APPROVED)' if e.get('heavy') else '')
            for k, (lv, e) in enumerate(rank[:10]):
                bf = dbr(seg(mix, e['t'] - 1.05, e['t'] - 0.05)); P('| %d | %.3f | %s (%.2f) | %s | %.1f | %.1f | %+.1f dB |' % (k + 1, e['t'], sc_of(e['t']), tau(e['t']), name(e), lv, bf, lv - bf))
            top2 = [id(q[1]) for q in rank[:2]]; res['round3']['hardest'] = [dict(t=q[1]['t'], cue=name(q[1]), db=q[0]) for q in rank[:10]]
            P(); P('The fist on his helmet is number %d and her helmet on the floor number %d.' % (1 + [id(q[1]) for q in rank].index(id(fist)), 1 + [id(q[1]) for q in rank].index(id(helm))))
            # (by loudness too: the same tenth of a second K-weighted, as BS.1770 weights loudness; and against EVERY tenth of a second of the film before he steps back)
            def kdb(t_):
                i0 = max(0, int((t_ - 0.3) * SR)); x_ = mix[i0:int((t_ + 0.4) * SR)].astype(np.float64); nf = fast_len(len(x_)); H = np.abs(k_weight(np.fft.rfftfreq(nf, 1.0 / SR), SR))
                y_ = np.stack([np.fft.irfft(np.fft.rfft(x_[:, c], nf) * H, nf)[:len(x_)] for c in range(x_.shape[1])], axis=1); k0 = int(t_ * SR) - i0
                return -0.691 + 10 * np.log10(float(np.sum(np.mean(y_[max(0, k0 - int(0.005 * SR)):k0 + int(0.115 * SR)] ** 2, axis=0))) + 1e-20)
            krank = sorted(((kdb(e['t']), e) for _, e in rank), key=lambda q: -q[0]); kpos = lambda e_: 1 + [id(q[1]) for q in krank].index(id(e_)); kof = {id(q[1]): q[0] for q in krank}
            own = lambda e_: e_ is fist or e_ is helm or (0 <= helm['t'] - e_['t'] < 0.11 and e_.get('scene') == helm.get('scene'))      # (the two landings a frame and two before her helmet: their tenth of a second holds the helmet)
            nxt = next((q for q in rank if not own(q[1])), None); knx = next((q for q in krank if not own(q[1])), None)
            P('By loudness (the same tenth of a second K-weighted, as BS.1770 weights it): the fist %.1f LUFS, number %d; her helmet on the floor %.1f LUFS, number %d.%s' % (kof[id(fist)], kpos(fist), kof[id(helm)], kpos(helm),
                (' The hardest sound of contact that is neither of them (nor one of the two landings a frame before her helmet, whose tenth of a second holds it): %s at %.3f s, %.1f dBFS rms; by loudness %s at %.3f s, %.1f LUFS.' % (name(nxt[1]), nxt[1]['t'], nxt[0], name(knx[1]), knx[1]['t'], knx[0])) if nxt and knx else ''))
            n_f = int(max(1.0, t_fall - 0.2) * SR); hop_ = SR // 100; w_ = int(0.12 * SR); c2 = np.concatenate([[0.0], np.cumsum(np.mean(mix[:n_f].astype(np.float64) ** 2, axis=1))]); en_ = (c2[w_::hop_] - c2[:-w_:hop_]) / w_; tops = []
            for i_ in np.argsort(en_)[::-1][:200000]:
                t_ = i_ * hop_ / SR
                if any(abs(t_ - u) < 0.3 for u, _ in tops): continue
                tops.append((t_, 10 * np.log10(en_[i_] + 1e-20)))
                if len(tops) >= 6: break
            at_ = lambda t_, e_: abs(t_ + 0.005 - e_['t']) < 0.15; two_ = len(tops) >= 2 and all(at_(tops[k_][0], fist) or at_(tops[k_][0], helm) for k_ in (0, 1))
            P(); P('And against every tenth of a second of the film before he steps back, wherever it lies (a window of 0.12 s every hundredth of a second; one within 0.3 s of a louder one left out), the loudest six: ' + ', '.join('%.2f s (%.1f dBFS, %s)' % (t_, lv_, sc_of(t_)) for t_, lv_ in tops) + '. ' + ('**The two loudest are the fist and her helmet.**' if two_ else 'The two loudest are NOT both the fist and her helmet: something that is not a contact is as loud (for information: the rule above is held over the sounds of contact).'))
            res['round3']['loudness'] = dict(fist_lufs=kof[id(fist)], fist_rank=kpos(fist), helmet_lufs=kof[id(helm)], helmet_rank=kpos(helm), loudest_windows=[dict(t=t_, db=lv_) for t_, lv_ in tops], two_loudest_anywhere=bool(two_))
            if id(fist) not in top2 or id(helm) not in top2: fails.append('the fist on his helmet and her helmet on the floor are not the two hardest sounds of contact before the fall (they are number %d and %d)' % (1 + [id(q[1]) for q in rank].index(id(fist)), 1 + [id(q[1]) for q in rank].index(id(helm))))
            # not the same sound: each alone (the layer rendered with that one cue), its weight of spectrum and how long it rings
            f_ = layer_fn('struggle')
            def alone(e):
                x = np.asarray(f_(Ctx(dict(cues, events=[e], spans=[]))), np.float64).mean(axis=1); i0 = int(e['t'] * SR); w = x[i0:i0 + int(0.12 * SR)]; Fq = np.abs(np.fft.rfft(w * np.hanning(len(w)))) ** 2; fr = np.fft.rfftfreq(len(w), 1.0 / SR); m2 = fr > 150
                cen = float(np.sum(fr[m2] * Fq[m2]) / (np.sum(Fq[m2]) + 1e-30)); hi = fft_filter(x[i0:i0 + int(1.2 * SR)], lambda f: hp(f, 400, 2)); env = np.sqrt(boxcar(hi * hi, int(0.004 * SR))); pk = float(env.max()); late = np.where(env > pk * 10 ** (-20 / 20.0))[0]
                tail = dbr(x[i0 + int(0.15 * SR):i0 + int(0.6 * SR)]) - dbr(x[i0:i0 + int(0.1 * SR)]); return cen, (late[-1] / SR if len(late) else 0.0), tail
            cf, rf, tf = alone(fist); ch, rh, th = alone(helm)
            P(); P('They are not the same sound. Each alone (the layer rendered with that one cue): the fist: the weight of its spectrum above 150 Hz lies at %.0f Hz, it is 20 dB under its own peak (above 400 Hz) after %.0f ms, and from 0.15 to 0.6 s after the contact the layer is %.1f dB under its first tenth of a second; her helmet on the floor: %.0f Hz, %.0f ms, %.1f dB (a shell on stone: brighter, left to ring, and the hall answers it).' % (cf, 1000 * rf, tf, ch, 1000 * rh, th))
            res['round3']['two'] = dict(fist=dict(centroid_hz=cf, ring_s=rf, tail_db=tf), helmet=dict(centroid_hz=ch, ring_s=rh, tail_db=th))
            if not (ch > 1.1 * cf and rh > rf and th > tf): fails.append('the fist and the helmet on the floor are not told apart by measurement (centroid %.0f / %.0f Hz, ring %.0f / %.0f ms, tail %.1f / %.1f dB)' % (cf, ch, 1000 * rf, 1000 * rh, tf, th))
            # three landings
            lands = sorted([e for e in E if e.get('r3') and e.get('scene') == 'held' and ((e['type'] == 'thud' and e.get('part') in ('hip', 'shoulder')) or e is helm)], key=lambda e: e['t'])
            if len(lands) >= 3:
                P(); P('A body thrown is three landings: ' + ', '.join('%s at %.3f s (the `struggle` stem over the 30 ms from it: %.1f dBFS rms)' % (e.get('part'), e['t'], dbr(seg(St, e['t'], e['t'] + 0.03))) for e in lands[:3]) + '; then the slide (span `bslide`): %s.' % ('; '.join('%.3f to %.3f s, %.1f dBFS rms' % (s['a'], s['b'], dbr(seg(St, s['a'] + 0.1, s['b']))) for s in cues['spans'] if s['type'] == 'bslide') or 'none'))
            else: fails.append('her fall is not three landings in the cue sheet (%d)' % len(lands))
        # v11 owner21 sound4: (the fist is OUT of the film by the owner's word, seventeenth block: "remove the entire gag about the proctor moving, punching him": the
        #  scene `blow` is not in the cut and no cue `blow` by a fist can be. Her helmet on the floor is then the one hardest sound, and is measured alone)
        elif fg and helm and not fist and not any((sc_.get('name') == 'blow') for sc_ in (raw.get('scenes') or [])) and 'struggle' in stems:
            St = get('struggle'); lvh = dbr(seg(mix, helm['t'] - 0.005, helm['t'] + 0.115)); bfh = dbr(seg(mix, helm['t'] - 1.05, helm['t'] - 0.05))
            P(); P('**The fist is out of the film** (the owner: no blow by the proctor; the scene `blow` is not in the cut). Her helmet on the floor (%.3f s) stands alone: the mix over the 120 ms from it %.1f dBFS rms, the second before it %.1f (%+.1f dB); the `struggle` stem there %.1f dBFS.' % (helm['t'], lvh, bfh, lvh - bfh, dbr(seg(St, helm['t'] - 0.005, helm['t'] + 0.115))))
            res['round3']['helmet_alone'] = dict(t=helm['t'], db=lvh, before_db=bfh)
            if lvh < bfh + 3: fails.append('her helmet on the floor does not stand out of the second before it (%.1f against %.1f dBFS)' % (lvh, bfh))
        elif fg: fails.append('the fight is in the cue sheet but the fist or her helmet on the floor is not')
        # (4) the silences that were chosen
        P(); P('**Silence, where it was chosen.**'); P()
        beds = [k for k in ('roomtone', 'rain', 'crowd', 'crt') if k in stems]; bed = lambda a_, b_: dbr(sum(seg(get(k), a_, b_).astype(np.float64) for k in beds)) if beds else -200.0
        for s in [s for s in cues['spans'] if s['type'] == 'stun']:
            b0, b1 = bed(s['a'] - 1.2, s['a'] - 0.1), bed(s['a'] + 0.08, s['b'] - 0.06); P('- The %d frames after the blow (%.3f to %.3f s): the room (%s) is %.1f dBFS rms in the second before the fist and %.1f in them: %.1f dB down. What the blow moved is heard in them alone; the room is back within a third of a second of her starting.' % (round((s['b'] - s['a']) * fps), s['a'], s['b'], ' + '.join(beds), b0, b1, b0 - b1))
            res['round3']['stun'] = dict(a=s['a'], b=s['b'], before_db=b0, inside_db=b1)
            if b0 - b1 < 8 and b0 > -70: fails.append('the room does not hold its breath in the twelve frames after the blow (%.1f dB down)' % (b0 - b1))
        for s in [s for s in cues['spans'] if s['type'] == 'dazed']:
            hs_ = [k for k in ('roomtone', 'rain', 'crowd', 'crt', 'filling', 'heavy', 'steps') if k in stems]; h0 = dbr(sum(seg(get(k), s['a'] - 1.2, s['a'] - 0.2).astype(np.float64) for k in hs_)); h1 = dbr(sum(seg(get(k), s['a'] + 0.1, min(s['b'], s['a'] + 0.6)).astype(np.float64) for k in hs_)); h2 = dbr(sum(seg(get(k), s['b'] + 0.4, s['b'] + 1.4).astype(np.float64) for k in hs_))
            P('- Her head has struck the floor (%.3f to %.3f s: for as long as her eyes are dim, read off her eyes): the hall (%s) is %.1f dBFS rms in the second before, %.1f from a tenth of a second into it (%.1f dB down: the limiter\'s own duck under her helmet is in that figure for its first third of a second) and %.1f in the second after her eyes are back.' % (s['a'], s['b'], ' + '.join(hs_), h0, h1, h0 - h1, h2))
            res['round3']['dazed'] = dict(a=s['a'], b=s['b'], before_db=h0, inside_db=h1, after_db=h2)
            if h0 - h1 < 6 and h0 > -70: fails.append('the hall is still there while her eyes are dim (%.1f dB down)' % (h0 - h1))
        off_ = next((e for e in RE if e['type'] == 'off'), None); air = v11r.get('air') or {}
        if sb and off_ and 'well' in stems:
            Ww = get('well'); q0, q1 = dbr(seg(Ww, sb['t'] - 3.0, sb['t'] - 1.0)), dbr(seg(Ww, sb['t'] - 0.15, off_['t'] - 0.05))
            P('- The breath before he steps (a choice: the shaft\'s air is taken down from %.1f s before the scene\'s cue `step` and held until `off`): the `well` stem is %.1f dBFS rms from 3 s to 1 s before his foot leaves the deck (%.3f s) and %.1f from there to his weight passing the edge (%.3f s): %.1f dB down. No foot lands: the cue `stepback` is a mark.' % (0.7, q0, sb['t'], q1, off_['t'], q0 - q1))
            res['round3']['breath'] = dict(before_db=q0, inside_db=q1)
            if q0 - q1 < 5: fails.append('the breath before he steps is not held (the well stem %.1f dB down)' % (q0 - q1))
        zero = []; brief = []
        for s in [s for s in RS if s['type'] == 'well' and s.get('air')]:
            av = np.asarray(s['air'], float); tt = s['a'] + (np.arange(len(av)) + 0.5) / len(av) * (s['b'] - s['a']); iz = np.where(av < 0.02)[0]
            # (each stretch of zeros by itself: a profile may have more than one, and what lies between two of them is not silence)
            for run in (np.split(iz, np.where(np.diff(iz) > 1)[0] + 1) if len(iz) else []):
                (zero if tt[run[-1]] - tt[run[0]] > 0.4 else brief).append((float(tt[run[0]]), float(tt[run[-1]])))
        for a_, b_ in brief: P('- (The air\'s profile is also 0 from %.3f to %.3f s, %d frames: too short to be a silence that was chosen. Look at the set-up there.)' % (a_, b_, round((b_ - a_) * fps) + 1))
        fx = [k for k in stems if k not in ('score', 'pulse', 'voice')]
        for a_, b_ in zero:
            lv = dbr(sum(seg(get(k), a_ + 0.15, b_ - 0.05).astype(np.float64) for k in fx)) if b_ - a_ > 0.4 else None
            P('- Her hand that has nothing: from %.3f to %.3f s (%.2f to %.2f s of the scene) the film all but stops and the shaft\'s air with it (`air` 0): everything but the music is %s dBFS rms there.' % (a_, b_, tau(a_), tau(b_), 'n/a' if lv is None else '%.1f' % lv))
            res['round3']['nothing'] = dict(a=a_, b=b_, db=lv)
            if lv is not None and lv > -55: fails.append('her hand that has nothing is not silent (%.1f dBFS)' % lv)
        for s in [s for s in cues['spans'] if s['type'] == 'alone']:
            hs_ = [k for k in ('roomtone', 'rain', 'crowd', 'crt', 'filling', 'heavy', 'steps') if k in stems]; h0 = dbr(sum(seg(get(k), s['a'] - 2.0, s['a'] - 0.2).astype(np.float64) for k in hs_)); h1 = dbr(sum(seg(get(k), s['a'] + 1.6, s['b'] - 0.1).astype(np.float64) for k in hs_))
            P('- Nothing but her (%.3f s to the cut at %.3f s): the hall (%s) is %.1f dBFS rms in the two seconds before and %.1f from 1.6 s into it: %.1f dB down.' % (s['a'], s['b'], ' + '.join(hs_), h0, h1, h0 - h1)); res['round3']['alone'] = dict(a=s['a'], b=s['b'], before_db=h0, inside_db=h1)
        # (5) the wind begins when his weight is past the edge, not before
        if off_ and winds:
            w0 = min(s['a'] for s in winds); P(); P('**The wind.** The scene\'s cue `off` (his weight is past the edge) is at %.4f s; the first `wind` span begins at %.4f s; his foot begins to leave the deck (`stepback`) at %s s%s.' % (off_['t'], w0, '%.4f' % sb['t'] if sb else 'n/a',
                ''.join('; the probe: %s at %.3f s' % (k, r['t']) for k in ('stepback', 'goes', 'lastfoot') for r in (probe or {}).get('rows', []) if r['kind'] == k)))
            res['round3']['wind'] = dict(off=off_['t'], wind=w0, stepback=sb['t'] if sb else None)
            if abs(w0 - off_['t']) > 2e-3: fails.append('the wind does not begin at the cue `off` (%.4f against %.4f s)' % (w0, off_['t']))
            if sb and not sb['t'] < off_['t']: fails.append('the cue `stepback` is not before `off`')
        if air: P(); P('The shaft\'s own air goes with the picture\'s clock (`air` on %d piece(s) of its span; least %.2f): the `well` stem, second by second from his step: %s dBFS rms.' % (air.get('pieces', 0), air.get('least', 1), ', '.join('%.1f' % dbr(seg(get('well'), t0, t0 + 1.0)) for t0 in np.arange(sb['t'], min(D, sb['t'] + 14.0), 1.0)) if sb and 'well' in stems else 'n/a'))
        # (6) the memories that are not heard
        un = [s for s in scenes if s.get('memory') and s.get('heard') is False]
        if un and 'well' in stems:
            Ww = get('well'); P(); P('**The memories.** %d of the %d are shorter than a second and are NOT heard (a picture only: the fall\'s own sound runs on under them); the last, the embrace, is heard as the film heard it. For each that is not heard: the `well` stem in the 50 ms before it, inside it and in the 50 ms after it, and the loudest stem of the hall inside it.' % (len(un), len([s for s in scenes if s.get('memory')]))); P()
            P('| memory | film time | frames | the well stem before / inside / after, dBFS rms | the loudest hall stem inside |'); P('|---|---|---|---|---|')
            for s in un:
                b_, i_, a_ = dbr(seg(Ww, s['a'] - 0.06, s['a'] - 0.01)), dbr(seg(Ww, s['a'] + 0.01, s['b'] - 0.01)), dbr(seg(Ww, s['b'] + 0.01, s['b'] + 0.06)); hl = max(((dbr(seg(get(k), s['a'] + 0.01, s['b'] - 0.01)), k) for k in hall_stems), default=(-200, ''))
                P('| %s | %.3f - %.3f | %d | %.1f / %.1f / %.1f | %s |' % (s['memory'], s['a'], s['b'], round((s['b'] - s['a']) * fps), b_, i_, a_, 'none' if hl[0] < -150 else '%s %.1f' % (hl[1], hl[0])))
                if hl[0] > -75: fails.append('the hall (%s) is heard in the memory %s, which is not to be heard' % (hl[1], s['memory']))
                if b_ > -70 and (abs(i_ - b_) > 8 or abs(a_ - i_) > 8): fails.append('the fall\'s sound does not run on under the memory %s (%.1f / %.1f / %.1f dBFS)' % (s['memory'], b_, i_, a_))
        # (7) the telephone
        fb_ = [s for s in cues['spans'] if s['type'] == 'fbuzz']; ce = next((e for e in RE if e['type'] == 'fcallend'), None)
        if fb_ and 'struggle' in stems:
            St = get('struggle'); P(); P('**The telephone in the file.** ' + ' '.join('Buzz %d: %.3f to %.3f s: the `struggle` stem (the terminal\'s own cone) %.1f dBFS rms, the finished mix %.1f; in the 0.25 s before it the mix was %.1f.' % (k + 1, s['a'], s['b'], dbr(seg(St, s['a'] + 0.03, s['b'] - 0.03)), dbr(seg(mix, s['a'] + 0.03, s['b'] - 0.03)), dbr(seg(mix, s['a'] - 0.3, s['a'] - 0.05))) for k, s in enumerate(fb_)) + (' The call ends at %.3f s (a mark: no sound): in the half second after it the stem is %.1f dBFS and the mix %.1f.' % (ce['t'], dbr(seg(St, ce['t'] + 0.06, ce['t'] + 0.56)), dbr(seg(mix, ce['t'] + 0.06, ce['t'] + 0.56))) if ce else ''))
            res['round3']['telephone'] = [dict(a=s['a'], b=s['b'], stem_db=dbr(seg(St, s['a'] + 0.03, s['b'] - 0.03))) for s in fb_]
            if any(dbr(seg(St, s['a'] + 0.03, s['b'] - 0.03)) < -70 for s in fb_): fails.append('the telephone is not heard')
            if ce and dbr(seg(St, ce['t'] + 0.06, ce['t'] + 0.56)) > -70: fails.append('something of the telephone sounds after the call has ended')
        # (8) a footfall the film shows slowed; the marks
        slow = [e for e in E if e['type'] == 'pstep' and e.get('rate')]; touch = [e for e in E if e['type'] in ('step', 'ostep', 'pstep') and e.get('kind') == 'touch']; stairs = [e for e in E if e['type'] == 'pstep' and e.get('floor') == 'stairs']
        P(); P('Footfalls: %d on stairs (her feet down the steel stairs); %d that only touch (a foot that comes down and is up again before it has stood); %d that the film shows slowed (`rate` %s).' % (len(stairs), len(touch), len(slow), ', '.join('%.2f' % e['rate'] for e in slow[:12]) or '-'))
        MK = getattr(hs_core, 'MARK_TYPES', ()); mk = [e for e in RE if e['type'] in MK and e['type'] != 'words']; wd = [e for e in RE if e['type'] == 'words']
        P(); P('**Marks** (moments of the picture that make no sound, cued for the tools that lay music): ' + '; '.join('`%s`%s %.3f s (%s)' % (e['type'], ' kind `%s`' % e['kind'] if e.get('kind') and e['kind'] != e['type'] else '', e['t'], sc_of(e['t'])) for e in mk) + '; and %d `words` (a word lights in a visor), %s.' % (len(wd), ', '.join('%s %d' % (k, sum(1 for e in wd if e.get('scene') == k)) for k in sorted({e.get('scene') for e in wd}))))
        res['round3']['marks'] = [dict(type=e['type'], kind=e.get('kind'), t=e['t'], scene=e.get('scene')) for e in mk]

    # ---- the loudspeaker
    voices = ev('voice')
    P(); P('## The loudspeaker'); P()
    if not voices:
        why = (raw.get('v11') or {}).get('voiceWhy') or next((n_ for n_ in raw.get('notes') or [] if n_.startswith('loudspeaker')), 'the cue sheet has no voice cue')
        P('**No line of the loudspeaker is in this mix** (%s).' % why); res['voice'] = None
    elif 'voice' not in stems:
        P('**The cue sheet has %d voice cues but there is no voice stem** (tools/sound/hs_voice.py missing?).' % len(voices)); fails.append('voice cues without a voice stem')
    else:
        vd = os.path.join(PROJECT, 'lab', 'v11', 'voice'); rowsV = None
        try:
            sys.path.insert(0, vd); import check_mix
            vp_ = os.path.join(D_, 'stem_voice.wav')
            if not os.path.exists(vp_): vp_ = os.path.join(a.out, '_stem_voice_for_check.wav'); write_wav24(vp_, get('voice'))
            rowsV = check_mix.voices_in_mix(mixp, vp_, raw, os.path.join(vd, 'out'), D, asr=bool(a.asr))
            if vp_.endswith('_stem_voice_for_check.wav'): os.remove(vp_)
        except Exception as ex: P('(lab/v11/voice/check_mix.py could not be used here: %s. Levels by this tool instead.)' % ex); P()
        P('Where each line goes: lab/v11/sound2/VOICE_PLACEMENT.md (round two), on the director\'s placement of the first round; the instants are read off the film by src/film/cues.js, part (o).'); P()
        P('Each line as it stands in the finished mix: its own loudness there, the loudness of everything else while it speaks (from 0.6 s before its first word to 1.2 s after its last), and the difference. By the rule of lab/v11/voice/README.md (section 6): 4.5 LU or more over the rest and every listener has every word; down to 1.5 LU under it the weak recognisers lose words; lower, only the strong one has it.'); P()
        P('| file begins (film s) | file | gain, duck, score | heard | the file as made, LUFS | in the mix, LUFS | the rest of the mix, LUFS | LU over the rest | by the rule | wrong words in the finished mix (base.en / small.en / large-v3-turbo) |'); P('|---|---|---|---|---|---|---|---|---|---|'); res['voice'] = []
        if rowsV is None:
            V_ = get('voice'); rowsV = []
            for e in voices: rowsV.append(dict(t=e['t'], a=e.get('a') or e['t'], b=e.get('b') or min(D, e['t'] + float(e.get('len') or 6)), file=e['file'], kind='voice', gain=e.get('gain', 1), duck=e.get('duck'), score=e.get('score'), file_lufs=float('nan'),
                in_mix_lufs=integrated(k_energy(seg(V_, e['t'], e['t'] + float(e.get('len') or 6)))), rest_of_mix_lufs=integrated(k_energy(seg(mix - V_, e['t'], e['t'] + float(e.get('len') or 6))))))
            for r in rowsV: r['over_rest_lu'] = r['in_mix_lufs'] - r['rest_of_mix_lufs']; r['verdict'] = ''
        murm = {(str(e['file']).replace('.wav', ''), round(e['t'], 2)) for e in voices if e.get('murmur')}; is_m = lambda r: (str(r['file']).replace('.wav', ''), round(r['t'], 2)) in murm
        for r in rowsV:
            heard = '-' if 'heard' not in r else ' / '.join('%d' % h['errors'] for h in r['heard'].values()) + ' of %d' % list(r['heard'].values())[0]['of']
            P('| %.3f | `%s` | %s | %.2f - %.2f%s | %.1f | %.1f | %s | %s | %s | %s |' % (r['t'], r['file'], ', '.join('%s %g' % (k, r[k]) for k in ('gain', 'duck', 'score') if r.get(k) not in (None, 0)) or '-', r['a'], r['b'], (': "' + ' '.join(r.get('words_here') or []) + '"') if r.get('with') else '',
                r.get('file_lufs', float('nan')), r['in_mix_lufs'], '%.1f' % r['rest_of_mix_lufs'] if 'rest_of_mix_lufs' in r else '', '%+.1f' % r['over_rest_lu'] if 'over_rest_lu' in r else '(a tone)' if r.get('kind') == 'tone' else '(too short)', ('a murmur on purpose: the words are not to be understood here' if is_m(r) else r.get('verdict', '')), heard))
            res['voice'].append({k: r.get(k) for k in ('t', 'file', 'gain', 'duck', 'score', 'a', 'b', 'file_lufs', 'in_mix_lufs', 'rest_of_mix_lufs', 'over_rest_lu', 'verdict', 'heard', 'with')})
        low = [r for r in rowsV if r.get('kind') == 'voice' and 'over_rest_lu' in r and r['over_rest_lu'] < -1.5 and not r.get('with') and not is_m(r)]
        if low: fails.append('%d loudspeaker lines stand more than 1.5 LU under the rest of the mix (%s)' % (len(low), ', '.join(r['file'] for r in low)))
        if not a.asr: P(); P('(The recognisers were not asked this time: `ASR=1 tools/sound/build_v11.sh`, or `python lab/v11/voice/check_mix.py %s`.)' % show(D_))

    # ---- the sheet's own notes
    if raw.get('dropped'):
        P(); P('## The cue sheet\'s own account'); P(); P('Events of the page\'s sheet that are replaced, moved or read from the picture instead:'); P(); many = {}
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
    else: P('All hard checks pass: length to the sample, loudness, true peak, no sample at full scale, stems sum to the mix; every picture event the probe finds has its cue within half a frame before and a frame after, and every such cue its picture event; each kind of sound begins on its cue; none of the named sounds is masked; nothing of the hall in the other places, every place and every memory with a sound of its own, clean cuts; the overseer\'s steps grow and brighten shot by shot over a hall gone quiet; the wave of the hall sitting follows the bodies that land; each stamp dies before the next and the last is heavier, then nothing; the wind follows the speed of the fall, is cut for each memory and gone when the eyes go out or the picture has gone white; silence before the card and only the score under it; no loudspeaker line more than 1.5 LU under the rest of the mix. Round two: the fly\'s wings from the first frame to its landing and gone when it has landed; its landing, the swat, the laugh, the file opening, the count, the blow on the key and a hand laid down each on its picture; the typing dying window by window in THE COMING and ended by TIME; the hit louder than any footfall on the gangway; the fall losing its weight as the picture goes white; nothing left of a scene that is out of the cut.')
    P(); P('None of this is listening. The numbers say each sound is there, on its picture and not buried; they do not say it sounds right.')
    res['fails'] = fails
    open(os.path.join(a.out, 'CHECK.md'), 'w').write('\n'.join(L) + '\n'); json.dump(res, open(os.path.join(a.out, 'CHECK.json'), 'w'), indent=1, default=lambda o: float(o) if isinstance(o, (np.floating, np.integer)) else str(o))
    print('wrote %s and %s' % (show(os.path.join(a.out, 'CHECK.md')), show(os.path.join(a.out, 'CHECK.json'))))
    sys.exit(1 if fails else 0)

if __name__ == '__main__':
    main()
