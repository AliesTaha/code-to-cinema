#!/usr/bin/env python3
# remix_music.py: the film's mix with the old score layer taken OUT and the music laid IN, mastered to the build's own targets.
#
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/music/remix_music.py out/audio_score_r2e lab/v11/music/out/r2e/music.wav lab/v11/music/out/halden_mix_with_playlist_r2e.wav
#
# <a build's folder>: what tools/sound/build_v11.sh wrote: halden_mix.wav and the stems stem_score.wav and stem_pulse.wav (the two layers that
# tools/sound/hs_score.py makes: "the score, and its sub pulse"). The stems of a build are its layers AS THEY STAND IN THE MIX (each already carries the
# mix's level, its automation and the master's gain curve: tools/sound/make_sound.py writes `layer * gain * master curve`, and the build's own check
# holds that all of them sum to the mix), so
#       mix - stem_score - stem_pulse
# is the film with everything but the old score, sample for sample. How this script KNOWS that it took out the old score and nothing else: under the
# closing card the build has nothing but the score; there the difference must be nothing. It measures that (and stops if it is not 80 dB down).
# Then: + music.wav (as it is: its levels were set against this build's effects; --music-db moves all of it), and the master.
#
# THE MASTER is make_sound.py's, step for step (read there: master()), written out here so that a change in tools/sound cannot move it:
#   1 a static gain to the target loudness (BS.1770-4 integrated, -16 LUFS)
#   2 a gentle compressor on the momentary loudness: 1.6 to 1 from 5 LU over the target, an 8 dB knee, 80 ms attack, 0.7 s release
#   3 the static gain again   4 a look-ahead limiter (5 ms ahead, 120 ms release, both channels by one curve) under a ceiling 0.3 dB below the true-peak
#   limit; 3 and 4 again until the loudness is within 0.05 LU and the true peak at or under the limit (-1.5 dBTP).
# The effects in the build's mix have been through that chain once already; here they meet it a second time with the music in. What that does to them is
# measured and written beside the output (<out>.json): the gain curve's static part, its least value, how long the limiter worked.
import os, sys, json, math, argparse
import numpy as np
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mu_dsp import SR, read_wav, wav_info, write_wav24, k_energy, integrated, lufs, sliding, true_peak, to_db, db, rms

def compressor_gain(x, thresh_db, ratio=1.6, knee_db=8.0, attack=0.08, release=0.7):
    """The gain curve (n,) of a compressor driven by the momentary loudness (400 ms, read every 100 ms): 1 below the knee."""
    n = x.shape[0]; e = k_energy(x); c = np.concatenate([[0.0], np.cumsum(e)]); i = np.arange(len(e)); lo = np.maximum(0, i - 1); hi = np.minimum(len(e), i + 3)
    L = lufs((c[hi] - c[lo]) / np.maximum(1, hi - lo)); over = L - thresh_db; k = 1.0 - 1.0 / ratio
    g = np.where(over <= -knee_db / 2, 0.0, np.where(over >= knee_db / 2, -k * over, -k * (over + knee_db / 2) ** 2 / (2 * knee_db)))
    aa, ar = math.exp(-0.1 / attack), math.exp(-0.1 / release); y = 0.0; out = np.empty(len(g))
    for j, tg in enumerate(g):
        co = aa if tg < y else ar; y = co * y + (1 - co) * tg; out[j] = y
    out = np.convolve(out, np.ones(3) / 3.0, mode='same')
    return np.interp(np.arange(n) / SR, (np.arange(len(out)) + 0.5) * 0.1, 10.0 ** (out / 20.0)).astype(np.float32)

def limiter_gain(x, ceiling, lookahead=0.005, release=0.12):
    """Look-ahead peak limiter, both channels by one curve: x * gain never exceeds `ceiling` at a sample. The gain needed at each sample, held from 5 ms
    before to 120 ms after, then eased (the mean over the look-ahead for the way down, a twice-smoothed copy for the way back)."""
    n = x.shape[0]; pk = np.max(np.abs(x), axis=1); req = np.minimum(1.0, ceiling / np.maximum(pk, 1e-9)).astype(np.float32)
    if float(req.min()) >= 1.0: return np.ones(n, np.float32)
    W = int(lookahead * SR); Hd = int(release * SR)
    g1 = ndimage.minimum_filter1d(req, size=W + Hd + 1, origin=(Hd - W) // 2, mode='constant', cval=1.0)        # min(req[k - Hd .. k + W])
    g1 = np.minimum(g1, np.minimum(ndimage.minimum_filter1d(req, size=2 * W + 1, mode='constant', cval=1.0), 1.0))   # (and never above what the next 5 ms need)
    fast = ndimage.uniform_filter1d(g1.astype(np.float64), size=W, origin=(W - 1) // 2, mode='nearest')          # the mean of the last W values
    slow = ndimage.uniform_filter1d(ndimage.uniform_filter1d(g1.astype(np.float64), size=Hd, mode='nearest'), size=Hd, mode='nearest')
    return np.minimum(np.minimum(fast, slow), req).astype(np.float32)

def master(mix, target=-16.0, tp_max=-1.5, log=print):
    n = mix.shape[0]; I0 = integrated(k_energy(mix)); g = np.full(n, float(db(target - I0)), np.float32)
    gc = compressor_gain(mix * g[:, None], thresh_db=target + 5.0); g *= gc
    log('  loudness of the sum %.2f LUFS; compressor: at most %.2f dB, on average %.2f dB' % (I0, -to_db(gc.min()), -to_db(np.mean(gc))))
    g *= np.float32(db(target - integrated(k_energy(mix * g[:, None]))))
    ceil = float(db(tp_max - 0.3)); stat = {}; push = 1.0; gl = np.ones(n, np.float32)
    for it in range(12):
        x = mix * (g * np.float32(push))[:, None]; gl = limiter_gain(x, ceil); y = x * gl[:, None]
        I, tp = integrated(k_energy(y)), true_peak(y)
        stat = dict(lufs=float(I), true_peak_db=float(to_db(tp)), limiter_max_db=float(-to_db(gl.min())), limited_s=float(np.mean(gl < 0.999) * n / SR), ceiling_db=float(to_db(ceil)), passes=it + 1,
                    compressor_max_db=float(-to_db(gc.min())), compressor_mean_db=float(-to_db(np.mean(gc))), loudness_of_the_sum=float(I0))
        log('  pass %d: %.2f LUFS, true peak %.2f dBTP, limiter at most %.2f dB over %.2f s' % (it + 1, I, stat['true_peak_db'], stat['limiter_max_db'], stat['limited_s']))
        if abs(I - target) < 0.05 and tp <= float(db(tp_max)): break
        if tp > float(db(tp_max)): ceil *= float(db(tp_max)) / tp * 0.995
        push *= float(db(target - I))
    return g * np.float32(push) * gl, stat

def main():
    ap = argparse.ArgumentParser(description='Take the old score out of a build\'s mix, lay the music in, master.')
    ap.add_argument('build'); ap.add_argument('music'); ap.add_argument('out')
    ap.add_argument('--music-db', type=float, default=0.0, help='gain on the whole music track (default 0: as playlist_cut.py laid it)')
    ap.add_argument('--keep-pulse', action='store_true', help='leave the old score\'s sub pulse in (default: it goes out with the score)')
    ap.add_argument('--lufs', type=float, default=-16.0); ap.add_argument('--true-peak', type=float, default=-1.5)
    ap.add_argument('--bed-db', type=float, default=0.0, help='A VARIANT FOR AN EAR, off by default (0): the room gives way under the music. The stems named by --bed-stems are taken down by this many dB (say -5) while the cues named by --bed-under sound, eased over a second each way. It changes the sound builders\' mix: the director\'s call')
    ap.add_argument('--bed-under', default='A,D', help='the cues (letters of music_cues.json, which must lie beside the music) under which the room gives way')
    ap.add_argument('--bed-stems', default='roomtone,rain,crowd,outside', help='the build\'s stems that are the room (stem_<name>.wav; those that are not on disk are said and left)')
    a = ap.parse_args(); B = a.build; rep = dict(build=B, music=a.music, out=a.out, music_db=a.music_db, target_lufs=a.lufs, true_peak_limit=a.true_peak)
    mix, sr = read_wav(os.path.join(B, 'halden_mix.wav')); assert sr == SR, 'the mix is at %d Hz' % sr
    n = mix.shape[0]; e_mix = k_energy(mix); rep['build_mix'] = dict(samples=int(n), seconds=round(n / SR, 6), lufs=round(integrated(e_mix), 2), true_peak_dbtp=round(float(to_db(true_peak(mix))), 2))
    print('the build\'s mix: %d samples (%.3f s), %.2f LUFS, true peak %.2f dBTP' % (n, n / SR, rep['build_mix']['lufs'], rep['build_mix']['true_peak_dbtp']))
    try: cues = json.load(open(os.path.join(B, 'cues_v11.json')))
    except Exception: cues = None
    took = []; base = mix.copy()
    for nm in (['score'] if a.keep_pulse else ['score', 'pulse']):
        p = os.path.join(B, 'stem_%s.wav' % nm)
        if not os.path.exists(p):
            if nm == 'score': sys.exit('no %s: the old score cannot be taken out of this build (build its stems once: OUT=out/audio_music_<cut> tools/sound/build_v11.sh versions/<cut>)' % p)
            print('  no %s: the pulse stays in' % p); continue
        s, _ = read_wav(p); assert s.shape == mix.shape, '%s is %d samples, the mix %d' % (p, s.shape[0], n)
        base -= s; took.append(dict(stem='stem_%s.wav' % nm, lufs=round(integrated(k_energy(s)), 2), rms_dbfs=round(float(to_db(rms(s))), 1), peak_dbfs=round(float(to_db(np.max(np.abs(s)))), 1))); del s
    rep['taken_out'] = took
    # (round 2) the room gives way under the music: a part of each room stem goes out with the old score, where the named cues sound
    if a.bed_db < 0:
        mcp = os.path.join(os.path.dirname(os.path.abspath(a.music)), 'music_cues.json')
        if not os.path.exists(mcp): sys.exit('--bed-db needs %s (where the cues sound)' % mcp)
        mc = json.load(open(mcp)); under = [c_.strip() for c_ in a.bed_under.split(',') if c_.strip()]; win = [list(s_) for c in mc['cues'] if c['id'] in under for s_ in c.get('sounding', [c['film']])]
        tt = np.arange(n, dtype=np.float32) / SR; w = np.zeros(n, np.float32); sm = lambda u: (lambda v: v * v * (3.0 - 2.0 * v))(np.clip(u, 0.0, 1.0))
        for (a_, b_) in win: w = np.maximum(w, sm(tt - (a_ - 1.0)) * (1.0 - sm(tt - b_)))
        part = ((1.0 - float(db(a.bed_db))) * w).astype(np.float32); bed = []
        for nm in [c_.strip() for c_ in a.bed_stems.split(',') if c_.strip()]:
            p = os.path.join(B, 'stem_%s.wav' % nm)
            if not os.path.exists(p): print('  --bed-db: no %s: that stem stays as it is' % p); continue
            s, _ = read_wav(p); assert s.shape == base.shape, '%s is %d samples, the mix %d' % (p, s.shape[0], n)
            d_ = s * part[:, None]; base -= d_; bed.append(dict(stem='stem_%s.wav' % nm, taken_rms_dbfs=round(float(to_db(rms(d_[w > 0.5]) + 1e-12)), 1) if (w > 0.5).any() else None)); del s, d_
        if not bed: sys.exit('--bed-db: none of the stems %s is in %s (build the cut\'s sound with its stems kept)' % (a.bed_stems, B))
        rep['bed'] = dict(db=a.bed_db, under=under, windows=[[round(float(a_), 3), round(float(b_), 3)] for a_, b_ in win], stems=bed, seconds=round(float(np.mean(w > 0.5) * n / SR), 1))
        print('  the room gives way by %.1f dB under %s (%.0f s in all): %s' % (a.bed_db, ', '.join(under), rep['bed']['seconds'], ', '.join(b_['stem'] for b_ in bed)))
    # the proof that what went out is the old score as it stood in the mix: where the build has nothing but the score, nothing is left
    proof = None
    if cues is not None:
        wh = [s for s in cues.get('spans', []) if s.get('type') == 'white']
        tone = [e for e in cues.get('events', []) if e.get('type') == 'tone' and e.get('kind') == 'resolve']
        if wh and tone:
            t0 = float(tone[0]['t']) + 0.5; t1 = min(float(wh[0]['b']), n / SR) - 0.5; i0, i1 = int(t0 * SR), int(t1 * SR)
            proof = dict(stretch=[round(t0, 3), round(t1, 3)], what='under the closing card the build has nothing but the score', mix_rms_dbfs=round(float(to_db(rms(mix[i0:i1]))), 1), left_rms_dbfs=round(float(to_db(rms(base[i0:i1]))), 1))
            print('  under the closing card (%.1f .. %.1f s) the build\'s mix stands at %.1f dBFS rms; with the old score taken out: %.1f dBFS' % (t0, t1, proof['mix_rms_dbfs'], proof['left_rms_dbfs']))
            if proof['left_rms_dbfs'] > proof['mix_rms_dbfs'] - 80.0 and proof['left_rms_dbfs'] > -100.0: sys.exit('what was taken out is not what stood in the mix (the difference is not 80 dB down): stopped')
    rep['proof'] = proof; del mix
    e_base = k_energy(base); rep['without_the_old_score'] = dict(lufs=round(integrated(e_base), 2))
    import hashlib; rep['music_md5'] = hashlib.md5(open(a.music, 'rb').read()).hexdigest()          # (round 2: so that the check can tell which music.wav this mix was made from)
    mus, srm = read_wav(a.music); assert srm == SR and mus.shape[1] == 2, 'the music must be stereo at 48 kHz'
    assert mus.shape[0] == n, 'the music is %d samples, the film %d: cut it on this build\'s cue sheet' % (mus.shape[0], n)
    mus = mus * np.float32(db(a.music_db)); e_mus = k_energy(mus); rep['music_in'] = dict(lufs=round(integrated(e_mus), 2), seconds_sounding=round(float(np.mean(np.abs(mus).max(axis=1) > 1e-5) * n / SR), 1))
    summ = base + mus; del base
    print('the film without the old score: %.2f LUFS; the music: %.2f LUFS over the %.0f s it sounds in; mastering to %.1f LUFS, true peak at or under %.1f dBTP' % (rep['without_the_old_score']['lufs'], rep['music_in']['lufs'], rep['music_in']['seconds_sounding'], a.lufs, a.true_peak))
    g, stat = master(summ, a.lufs, a.true_peak); out = summ * g[:, None]
    stat['static_gain_db'] = float(to_db(np.median(g))); stat['least_gain_db'] = float(to_db(g.min())); stat['sample_peak_dbfs'] = float(to_db(np.max(np.abs(out)))); stat['samples_at_full_scale'] = int(np.sum(np.abs(out) >= 1.0))
    rep['master'] = {k: (round(v, 3) if isinstance(v, float) else v) for k, v in stat.items()}
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True); write_wav24(a.out, out); info = wav_info(a.out)
    rep['written'] = dict(file=os.path.basename(a.out), samples=info['n'], seconds=round(info['n'] / SR, 6), bits=info['bits'], channels=info['ch'], sample_rate=info['sr'])
    np.save(os.path.splitext(a.out)[0] + '_gain.npy', to_db(g[::480]).astype(np.float32))            # the master's gain curve, 100 values a second, dB (for the check)
    json.dump(rep, open(os.path.splitext(a.out)[0] + '.json', 'w'), indent=1)
    print('wrote %s: %d samples (%.3f s), %.2f LUFS, true peak %.2f dBTP, sample peak %.2f dBFS; static gain %+.2f dB; the limiter took at most %.2f dB over %.1f s' % (
        a.out, info['n'], info['n'] / SR, stat['lufs'], stat['true_peak_db'], stat['sample_peak_dbfs'], stat['static_gain_db'], stat['limiter_max_db'], stat['limited_s']))

if __name__ == '__main__':
    main()
