#!/usr/bin/env python3
# remix.py: a build's mix with the OLD score taken out and the new one laid in, mastered to the build's own targets.
#
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/score/remix.py <build folder> <score.wav> <out.wav> [--lufs -16] [--true-peak -1.5] [--score-db 0] [--keep-pulse] [--any-sheet] [--aac-peak -1.0]
#     <build folder>   what tools/sound/build_v11.sh wrote (e.g. out/audio_score_r2e). Needed from it: halden_mix.wav and the stems
#                      of the old score, stem_score.wav and stem_pulse.wav. The other stems are NOT needed (see below), so a
#                      build's 3.5 GB of stems can be deleted down to these two (252 MB) and the mix.
#     <score.wav>      tools/score/make_score.py's stem (score.wav or score_swan.wav), made from THAT build's cue sheet
#     -> <out.wav>     stereo, 48 kHz, 24 bit, the build's length; and <out>.json: what was taken out, what was laid in, the levels
#
# WHAT IT TAKES OUT, and how it is known to be the old score and nothing else.
#   tools/sound/make_sound.py renders every layer of the soundtrack with one function and writes one stem per layer:
#   stem_<layer> = layer x its mix gain x the master's gain curve, so the stems sum to the mix (the build's own check measures
#   the difference: 122 dB under the mix; lab/v11/score/CHECK.md has my own measurement of the same). The old score is the layers
#   whose function lives in tools/sound/hs_score.py: `score` (hs_score.layer_score: the drone on 50 Hz, the tritone, the cold tone,
#   the glass tone of the files, the rub, the two wavering strings, the bowed metal, the pedal, the closing fifth) and `pulse`
#   (hs_score.layer_pulse: the sub pulse of that score: a throb on its root every four seconds while the four deliberate, and a low
#   thud under each failed submission). This tool asks make_sound.py itself which layers those are (FUNCS[k].__module__ ==
#   'hs_score') and refuses to go on if the answer is not exactly those two. Nothing else in the mix is music: the loudspeaker's
#   tones are the layer `voice`, the sting and the marks are `hits`, the alarm is `crt`.
#       mix without the old score  =  halden_mix.wav  -  stem_score.wav  -  stem_pulse.wav        (exact to the 24-bit rounding)
#   --keep-pulse leaves the pulse in (it is then only stem_score.wav that goes).
#
# HOW IT MASTERS. make_sound.master() does four things: (1) a static gain to the target, (2) a gentle compressor on momentary
# loudness, (3) the gain back to the target, (4) a look-ahead limiter, with (3) and (4) repeated until the loudness is within
# 0.05 LU and the true peak under the ceiling. The effects in the stems already carry (1), (2) and the build's own limiter: to
# compress them again would change them. So this does (3) and (4), with make_sound's own functions (tools/sound/hs_core.py:
# k_energy, integrated, true_peak, limiter_gain) and its own loop: one static gain to bring the new sum back to the target (a few
# tenths of a dB: the old score was part of the build's loudness), then the limiter. The limiter then has work in three kinds of
# place: wherever the build had already limited (those peaks stand at its ceiling, and the static gain lifts them over it again);
# where the old score had been cancelling part of a peak and no longer does; and where the new music adds to a peak. On r2e that
# is 41 s by at most 2.4 dB (the build: 33 s by at most 7.0). This is the price of working after the master; to master ONCE the
# score has to be a layer of make_sound.py (lab/v11/score/README.md, section 10.3).
# The new score is laid in at 0 dB: make_score.py writes it at the level it is to have.
#
# ROUND 2. (1) The score must have been made from THIS build's cue sheet: <score>_cues.json beside the stem carries the SHA-256 of the
# sheet it was laid on, and this tool refuses a stem whose sheet is not the build's own cues_v11.json (round 1 tested the length
# only: a sheet of the same film from an hour earlier passed, and its taking lay under the loudspeaker). --any-sheet turns that off.
# (2) What stem_pulse.wav holds besides the throbs is named in the report: see `pulse_events`. (3) The film is carried as AAC
# (256 kbit/s, tools/final.sh): the remix is encoded and decoded again here, and if the decoded peak passes --aac-peak (-1.0 dBTP,
# the line the sound's own check draws) the limiter's ceiling is lowered and the master run again.
# ROUND 3. (4) Which mix the stem's last statement was levelled on is read from its cue file and held against this build's own mix:
# said aloud, and written into the report (`levelled`), when it is another or none (level_check). (5) --aac-peak -1.5 holds the AAC to
# the wav's own ceiling as well (the default stays the sound check's own line for the film's file, -1.0: measure 3).
import os, sys, json, math, argparse, time, hashlib, shutil, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SOUND = os.path.join(HERE, '..', 'sound')
sys.path.insert(0, SOUND)
import hs_core as H                                   # the build's own measuring and limiting (read, never edited)

def old_score_layers():
    """The layers of the mix that tools/sound/hs_score.py renders, asked of make_sound.py itself."""
    try:
        import make_sound
        ks = sorted(k for k, f in make_sound.FUNCS.items() if getattr(f, '__module__', '') == 'hs_score')
        return ks, 'tools/sound/make_sound.py FUNCS: the layers whose function is defined in hs_score.py'
    except Exception as e:                            # (another builder may be saving a file there at this instant)
        return ['pulse', 'score'], 'make_sound.py could not be imported just now (%s: %s): the two layers of hs_score.py as read on 30 Nov 2026' % (type(e).__name__, e)

def sheet_check(build, score_path):
    """Is the stem made from this build's own cue sheet? (ok, what was found)."""
    cj = os.path.splitext(score_path)[0] + '_cues.json'; sheet = os.path.join(build, 'cues_v11.json')
    if not os.path.isfile(cj): return False, '%s is not beside the stem: which cue sheet it was laid on cannot be known' % cj
    if not os.path.isfile(sheet): return False, 'the build has no cues_v11.json'
    doc = json.load(open(cj)); sha = hashlib.sha256(open(sheet, 'rb').read()).hexdigest()
    if doc.get('sheet_sha256'):
        if doc['sheet_sha256'] == sha: return True, 'the stem was laid on this build\'s own cue sheet (SHA-256 %s...)' % sha[:12]
        return False, 'the stem was laid on %s (SHA-256 %s...), which is NOT this build\'s cue sheet %s (%s...)' % (doc.get('sheet'), doc['sheet_sha256'][:12], sheet, sha[:12])
    same = os.path.isfile(doc.get('sheet', '')) and os.path.samefile(doc['sheet'], sheet)
    return same, ('an older stem with no hash in its cue file; its sheet is the same FILE as this build\'s' if same else 'an older stem with no hash in its cue file, laid on %s: not this build\'s %s' % (doc.get('sheet'), sheet))

def level_check(build, score_path):
    """ROUND 3 (copyist 10, measure 9). The same cue sheet gives two stems: with a build beside it the last statement is laid OVER_FILM dB over
    THAT mix's loudest 400 ms; without one, at a fixed level. The sheet's hash does not tell them apart. The cue file now carries the SHA-256
    of the mix the last statement was levelled on: is it this build's own? (True / False / None where it cannot be known, what was found)."""
    cj = os.path.splitext(score_path)[0] + '_cues.json'; mix_p = os.path.join(build, 'halden_mix.wav')
    try: fl = (json.load(open(cj)).get('last_statement') or {}).get('film_loudest') or {}
    except Exception: return None, 'no cue file beside the stem: what its last statement was levelled on cannot be known'
    if fl.get('lufs') is None: return False, "the stem's last statement was levelled WITHOUT a build (at make_score.py's fixed level, FALL_FIXED): it is laid into a mix it was not measured against. To level it on this build: tools/score/make_score.py %s <out_dir>, with halden_mix.wav, stem_score.wav and stem_pulse.wav beside that sheet" % os.path.join(build, 'cues_v11.json')
    if not fl.get('mix_sha256'): return None, 'the stem was levelled on a build (%.2f LUFS at %.1f s), by a make_score.py that did not yet write which' % (fl['lufs'], fl.get('t') or 0.0)
    h = hashlib.sha256()
    with open(mix_p, 'rb') as fh:
        for blk in iter(lambda: fh.read(1 << 22), b''): h.update(blk)
    if h.hexdigest() == fl['mix_sha256']: return True, "the stem's last statement was levelled on this build's own mix (its loudest 400 ms without the old score: %.2f LUFS at %.1f s; SHA-256 %s...)" % (fl['lufs'], fl.get('t') or 0.0, fl['mix_sha256'][:12])
    return False, "the stem's last statement was levelled on ANOTHER mix than this build's (SHA-256 %s..., this build's %s...): its level (set %.2f LUFS over that mix's loudest 400 ms) was not measured against the film it is laid into" % (fl['mix_sha256'][:12], h.hexdigest()[:12], fl['lufs'])

def pulse_events(x, sr):
    """What the pulse stem holds: its bursts (silence of 0.5 s between them), each with its start and its peak. The old score's
    sub pulse is a throb every four seconds; a burst that begins with a harder thud is named as one."""
    pk = np.max(np.abs(x), axis=1); on = pk > 10 ** (-70 / 20.0); idx = np.flatnonzero(on); out = []
    if not len(idx): return out
    gaps = np.flatnonzero(np.diff(idx) > int(0.5 * sr)); starts = np.concatenate([[idx[0]], idx[gaps + 1]]); ends = np.concatenate([idx[gaps], [idx[-1]]])
    for a, b in zip(starts, ends):
        p = float(H.to_db(pk[a:b + 1].max())); first = float(H.to_db(pk[a:min(b + 1, a + int(0.25 * sr))].max()))
        out.append(dict(t=round(a / sr, 3), to=round(b / sr, 3), peak_dbfs=round(p, 1), first_quarter_second_peak_dbfs=round(first, 1)))
    med = float(np.median([e['peak_dbfs'] for e in out]))
    for e in out: e['kind'] = 'thud' if e['peak_dbfs'] > med + 3.0 else 'throb'
    return out

def true_peak_whole(y, sr, os_=4, piece=8.0, pad=0.25):
    """The largest value of the band-limited waveform BETWEEN the samples over the whole of y (n, 2), and where: (linear, s). In pieces of
    `piece` s read with `pad` s either side (4x by FFT; only the piece itself is searched, so the edges of a piece invent nothing).
    ROUND 3: round 2 read the true peak only in the two seconds round the largest SAMPLE of the decoded file. The largest value between
    samples can lie elsewhere: measured on r2k's swan remix, -1.58 dBTP at 191.3 s against the -1.83 reported at 422.5 s
    (lab/v11/score/work/r3/aac_tp.py). The line the encode is held to was therefore tested on the wrong second."""
    n = len(y); C = int(piece * sr); Pd = int(pad * sr); best = (0.0, 0.0)
    for a in range(0, n, C):
        u, v = max(0, a - Pd), min(n, a + C + Pd); seg = np.asarray(y[u:v], np.float64); nf = 1 << int(math.ceil(math.log2(len(seg))))
        for c in range(seg.shape[1]):
            X = np.fft.rfft(seg[:, c], nf); Y = np.zeros(nf * os_ // 2 + 1, np.complex128); Y[:len(X)] = X; z = np.abs(np.fft.irfft(Y, nf * os_)) * os_
            lo, hi = (a - u) * os_, (min(n, a + C) - u) * os_; i = lo + int(np.argmax(z[lo:hi]))
            if z[i] > best[0]: best = (float(z[i]), (u + i / os_) / sr)
    return best

def aac_true_peak(wav, m4a, sr):
    """The mix as the film's file carries it: AAC 256 kbit/s (as tools/final.sh and the sound's own check encode it), decoded again:
    (true peak dBTP, at s, LUFS) or None without ffmpeg."""
    if not shutil.which('ffmpeg'): return None
    try:
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-c:a', 'aac', '-b:a', '256k', m4a], check=True, capture_output=True)
        r = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', m4a, '-f', 'f32le', '-ac', '2', '-ar', str(sr), '-'], check=True, capture_output=True)
        y = np.frombuffer(r.stdout, np.float32).reshape(-1, 2); tp, at = true_peak_whole(y, sr)
        return float(H.to_db(max(tp, float(np.max(np.abs(y)))))), at, float(H.integrated(H.k_energy(y)))
    except Exception: return None
    finally:
        try: os.remove(m4a)
        except OSError: pass

def main():
    ap = argparse.ArgumentParser(description="A build's mix with the old score out and the new one in, mastered to the build's targets.")
    ap.add_argument('build'); ap.add_argument('score'); ap.add_argument('out')
    ap.add_argument('--lufs', type=float, default=-16.0); ap.add_argument('--true-peak', type=float, default=-1.5)
    ap.add_argument('--score-db', type=float, default=0.0, help='trim of the new score (dB); 0 = as make_score.py wrote it')
    ap.add_argument('--keep-pulse', action='store_true', help="leave the old score's sub pulse in the mix")
    ap.add_argument('--any-sheet', action='store_true', help="do not refuse a stem laid on another cue sheet than this build's")
    ap.add_argument('--aac-peak', type=float, default=-1.0, help='the decoded AAC must not peak over this (dBTP); 0 or more: do not test')
    a = ap.parse_args(); t00 = time.time(); B = a.build
    ok, found = sheet_check(B, a.score)
    if not ok and not a.any_sheet: sys.exit('remix: %s. Make the score from this build: tools/score/make_score.py %s <out_dir>   (or --any-sheet)' % (found, os.path.join(B, 'cues_v11.json')))
    print('remix: ' + found)
    lv_ok, lv_found = level_check(B, a.score); print('remix: ' + ('' if lv_ok else 'NOTE: ') + lv_found)
    layers, how = old_score_layers()
    if layers != ['pulse', 'score']: sys.exit('remix: the layers of hs_score.py are %s, not score and pulse: read tools/sound/make_sound.py again before taking anything out' % layers)
    out_layers = ['score'] if a.keep_pulse else ['score', 'pulse']
    mix_p = os.path.join(B, 'halden_mix.wav')
    for p in [mix_p] + [os.path.join(B, 'stem_%s.wav' % k) for k in out_layers]:
        if not os.path.isfile(p): sys.exit("remix: %s is missing. Build with the stems kept: OUT=%s NOTES=%s/notes tools/sound/build_v11.sh <snapshot>" % (p, B, B))
    mix, sr = H.read_wav(mix_p); n = mix.shape[0]
    if sr != H.SR: sys.exit('remix: %s is at %d Hz' % (mix_p, sr))
    rep = dict(build=os.path.abspath(B), score=os.path.abspath(a.score), sheet=dict(same=ok, found=found), levelled=dict(on_this_build=lv_ok, found=lv_found), old_score_layers=layers, how_known=how, taken_out=[], samples=n, sample_rate=sr)
    try: rep['build_master'] = json.load(open(os.path.join(B, 'halden_mix.json'))).get('master')
    except Exception: rep['build_master'] = None
    e_mix = H.k_energy(mix); rep['build_mix'] = dict(lufs=round(H.integrated(e_mix), 3), sample_peak_dbfs=round(float(H.to_db(np.max(np.abs(mix)))), 3))
    bed = mix.astype(np.float64)
    for k in out_layers:
        p = os.path.join(B, 'stem_%s.wav' % k); x, sr2 = H.read_wav(p)
        if sr2 != sr or x.shape != mix.shape: sys.exit('remix: %s does not match the mix (%s against %s): it is a stem of another build' % (p, x.shape, mix.shape))
        if os.path.getmtime(p) < os.path.getmtime(mix_p) - 600: sys.exit('remix: %s is more than ten minutes older than the mix beside it: a stem of an earlier build' % p)
        bed -= x; e = H.k_energy(x); nz = np.flatnonzero(np.max(np.abs(x), axis=1) > 0)
        rep['taken_out'].append(dict(file=p, lufs=round(H.integrated(e), 2), peak_dbfs=round(float(H.to_db(np.max(np.abs(x)))), 2), rms_dbfs=round(float(H.to_db(H.rms(x))), 2),
                                     sounds_from_s=round(float(nz[0] / sr), 3) if len(nz) else None, sounds_to_s=round(float(nz[-1] / sr), 3) if len(nz) else None))
        if k == 'pulse': rep['pulse_events'] = pulse_events(x, sr)
        del x
    # all the stems on disk? then hold their sum against the mix once more (the build's check does; this is a second reading)
    stems = sorted(f for f in os.listdir(B) if f.startswith('stem_') and f.endswith('.wav'))
    want = (rep['build_master'] is not None) and len(json.load(open(os.path.join(B, 'halden_mix.json'))).get('layers', {}))
    if want and len(stems) == want:
        tot = np.zeros(mix.shape, np.float64)
        for f in stems: tot += H.read_wav(os.path.join(B, f))[0]
        rep['stems_sum'] = dict(stems=len(stems), difference_db_under_mix=round(float(H.to_db(H.rms(mix)) - H.to_db(H.rms(tot - mix))), 1)); del tot
    else: rep['stems_sum'] = dict(stems=len(stems), note='not all %s stems are on disk: their sum was not measured again here (the build\'s own check measures it)' % (want or '?'))
    rep['without_old_score'] = dict(lufs=round(H.integrated(H.k_energy(bed)), 3), sample_peak_dbfs=round(float(H.to_db(np.max(np.abs(bed)))), 3))
    del mix
    sc, sr3 = H.read_wav(a.score)
    if sr3 != sr or sc.shape != bed.shape: sys.exit('remix: the score is %s samples at %d Hz, the build %s at %d: make the score from THIS build\'s cue sheet (%s)' % (sc.shape, sr3, bed.shape, sr, os.path.join(B, 'cues_v11.json')))
    g_s = float(H.db(a.score_db)); e_sc = H.k_energy(sc * np.float32(g_s))
    rep['laid_in'] = dict(file=os.path.abspath(a.score), gain_db=a.score_db, lufs=round(H.integrated(e_sc), 2), peak_dbfs=round(float(H.to_db(np.max(np.abs(sc)) * g_s)), 2),
                          max_momentary_lufs=round(float(np.max(H.short_term(e_sc, 4))), 2))
    new = (bed + sc.astype(np.float64) * g_s).astype(np.float32); del bed, sc
    # ---- steps (3) and (4) of make_sound.master(), with its own functions and its own loop
    target, tp_max = a.lufs, a.true_peak
    I0 = H.integrated(H.k_energy(new)); g = float(H.db(target - I0)); ceil = float(H.db(tp_max - 0.3)); push = 1.0; stat = {}
    print('remix: the old score out (%s), the new one in at %+.1f dB: %.2f LUFS before the master (the build: %.2f)' % (' and '.join('stem_%s.wav' % k for k in out_layers), a.score_db, I0, rep['build_mix']['lufs']))
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True); passes = 0; rep['aac'] = None
    for aac_round in range(4):
        for it in range(12):
            x = new * np.float32(g * push); gl = H.limiter_gain(x, ceil); y = x * gl[:, None]; passes += 1
            I, tp = H.integrated(H.k_energy(y)), H.true_peak(y)
            stat = dict(lufs=round(float(I), 3), true_peak_db=round(float(H.to_db(tp)), 3), limiter_max_db=round(float(-H.to_db(gl.min())), 3), limited_s=round(float(np.mean(gl < 0.999) * n / sr), 3),
                        ceiling_db=round(float(H.to_db(ceil)), 3), static_gain_db=round(float(H.to_db(g * push)), 3), passes=passes)
            print('  pass %d: %.2f LUFS, true peak %.2f dBTP, static gain %+.2f dB, limiter at most %.2f dB over %.2f s' % (passes, I, stat['true_peak_db'], stat['static_gain_db'], stat['limiter_max_db'], stat['limited_s']))
            if abs(I - target) < 0.05 and tp <= float(H.db(tp_max)): break
            if tp > float(H.db(tp_max)): ceil *= float(H.db(tp_max)) / tp * 0.995
            push *= float(H.db(target - I))
        else: sys.exit('remix: the master did not settle in 12 passes')
        H.write_wav24(a.out, y)
        if a.aac_peak >= 0: break
        aac = aac_true_peak(a.out, os.path.splitext(a.out)[0] + '._aac_check.m4a', sr)
        if aac is None: rep['aac'] = dict(note='ffmpeg is not here: the AAC encode was not measured'); break
        rep['aac'] = dict(true_peak_db=round(aac[0], 3), at_s=round(aac[1], 3), lufs=round(aac[2], 2), limit_db=a.aac_peak, rounds=aac_round + 1)
        print('  as AAC (256 kbit/s, decoded again): true peak %.2f dBTP at %.2f s, %.2f LUFS' % aac)
        if aac[0] <= a.aac_peak: break
        ceil *= float(H.db(a.aac_peak - aac[0] - 0.1)); print('  over %.1f dBTP as AAC: the ceiling comes down to %.2f dBFS and the master is run again' % (a.aac_peak, float(H.to_db(ceil))))
    else: sys.exit('remix: the AAC encode still peaks over %.1f dBTP after four rounds' % a.aac_peak)
    stat['sample_peak_dbfs'] = round(float(H.to_db(np.max(np.abs(y)))), 3); stat['full_scale_samples'] = int(np.sum(np.abs(y) >= 1.0)); stat['target_lufs'] = target; stat['true_peak_max'] = tp_max
    rep['master'] = stat
    json.dump(rep, open(os.path.splitext(a.out)[0] + '.json', 'w'), indent=1)
    print('wrote %s: %d samples (%.4f s), %.2f LUFS, true peak %.2f dBTP, sample peak %.2f dBFS; %.0f s' % (a.out, n, n / sr, stat['lufs'], stat['true_peak_db'], stat['sample_peak_dbfs'], time.time() - t00))

if __name__ == '__main__':
    main()
