#!/usr/bin/env python3
# mix.py <A|B> <stems tag> <out.wav> [key=value ...]: stems -> hall tail -> balance -> spectrum match toward the yardstick's third-octave curve (numbers only) -> loudness -> limiter.
import sys, os, json, numpy as np
from scipy import signal as ss
from scipy.ndimage import maximum_filter1d
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
import measure as M, synth as S
mu = M.mu; SR = 48000
def run(piece, tag, outp, **kw):
    o = dict(wet=1.0, lo=1.0, solo=1.0, pno=1.0, hi=1.0, match=1.0, lufs=-15.1 if piece == 'A' else -12.0, clip_db=7.0, width=1.0, bass_mono=70.0); o.update(kw)
    z = np.load(os.path.join(H, 'work', 'stems_%s_%s.npz' % (piece, tag))); sc = float(z['scale']) / 32000.0
    g = lambda k: z[k].astype(np.float32) * sc
    dry = g('hi') * o['hi'] + g('lo') * o['lo'] + g('solo') * o['solo'] + g('pno') * o['pno'] * 2.2
    sL = g('sendL'); sR = g('sendR'); n = len(dry); x = dry.copy()
    for snd, seed in ((sL, 101), (sR, 202)):
        h = S.tail_ir(seed)
        for c in (0, 1): x[:, c] += o['wet'] * ss.oaconvolve(snd, h[:, c])[:n].astype(np.float32)
    del dry
    sos = ss.butter(2, 27 / (SR / 2), 'high', output='sos'); x = ss.sosfilt(sos, x, axis=0)
    m = x.mean(axis=1, keepdims=True); sd = (x - m) * o['width']; sos = ss.butter(2, o['bass_mono'] / (SR / 2), 'high', output='sos'); x = m + ss.sosfilt(sos, sd, axis=0)   # the basses to the middle, as on a record
    corr = None
    if o['match'] > 0:
        ref = json.load(open(os.path.join(H, 'work', 'ref_measures.json')))['andante' if piece == 'A' else 'november']; rl = np.array(ref['ltas'] if piece == 'A' else ref['ltas_turn4'])
        mine = M.ltas(x); k = (M.THIRD >= 40) & (M.THIRD <= 12500); d = rl - mine; d -= np.median(d[k]); d = np.convolve(np.pad(d, 2, 'edge'), np.ones(5) / 5, 'valid')   # smoothed over 5 third-octaves
        d = np.clip(d * o['match'], -o['clip_db'], o['clip_db']); d[~k] = np.interp(M.THIRD[~k], M.THIRD[k], d[k]); corr = d
        fr = np.concatenate([[0], M.THIRD, [SR / 2]]); gn = 10 ** (np.concatenate([[d[0]], d, [d[-1]]]) / 20); h = ss.firwin2(4097, fr, gn, fs=SR)
        x = np.stack([ss.oaconvolve(x[:, c], h, 'same') for c in (0, 1)], axis=1)
    e = mu.k_energy(x); I = mu.integrated(e); x *= 10 ** ((o['lufs'] - I) / 20)
    thr = 10 ** (-2.2 / 20); pk = np.abs(x).max(axis=1); red = np.maximum(0.0, 1.0 - thr / np.maximum(pk, 1e-9)); red = maximum_filter1d(red, int(.04 * SR)); k = int(.008 * SR)   # hold 40 ms, glide 8 ms: no faster than a hand on a fader
    gr = 1.0 - np.convolve(np.pad(red, k, 'edge'), np.ones(k) / k, 'same')[k:-k]
    gr = np.minimum(gr, 1.0); x = x * gr[:, None]
    mu.write_wav24(outp, x.astype(np.float32))
    return x, dict(limiter_max_db=round(float(-20 * np.log10(gr.min())), 2), eq_db=[round(float(v), 1) for v in corr] if corr is not None else None, opts=o)
if __name__ == '__main__':
    kw = {a.split('=')[0]: float(a.split('=')[1]) for a in sys.argv[4:]}
    x, info = run(sys.argv[1], sys.argv[2], sys.argv[3], **kw); r = M.summary(x, sys.argv[3]); r.pop('ltas'); print(json.dumps(info)); print(json.dumps(r))
