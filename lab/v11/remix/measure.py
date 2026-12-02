#!/usr/bin/env python3
# measure.py: the remixes against the recordings, by the same lines (nothing is written from the recordings: they are decoded in memory). -> MEASURES.md
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import *
import build
def rd(p):
    raw = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), 'pipe:1'], capture_output=True, check=True).stdout; return np.frombuffer(raw, np.float32).reshape(-1, 2)
def lv(x, a, b): return 10 * np.log10(np.mean(x[int(a * SR):int(b * SR)].astype(np.float64) ** 2) + 1e-20)
def flux(x):
    m = ss.resample_poly(x.mean(1), 1, 4); f, t, Z = ss.stft(m, SR // 4, nperseg=1024, noverlap=1024 - 120); S = np.log1p(100 * np.abs(Z)); return np.maximum(S[:, 1:] - S[:, :-1], 0).sum(0)   # 100 frames a second
def tempo(fl, lo=0.25, hi=2.6):
    f = fl - fl.mean(); n = len(f); F = np.fft.rfft(f, 2 * n); ac = np.fft.irfft(np.abs(F) ** 2)[:n]; ac /= ac[0]; a, b = int(lo * 100), int(hi * 100); pk = [i for i in range(a, b) if ac[i] > ac[i - 1] and ac[i] >= ac[i + 1]]; pk.sort(key=lambda i: -ac[i]); return [(i / 100.0, round(float(ac[i]), 3)) for i in pk[:3]]
def third(x):
    f, Pxx = ss.welch(x.mean(1), SR, nperseg=32768); out = {}
    for fc in [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000]:
        k = (f >= fc / 2 ** .5) & (f < fc * 2 ** .5); out[fc] = 10 * np.log10(Pxx[k].sum() + 1e-30)
    return out
B = json.load(open(os.path.join(H, 'work', 'build.json'))); CUT = os.environ.get('CUT', 'r3ox'); WHITE = float(os.environ.get('WHITE', '329.667')); OFF = 364.0 - WHITE; AL = B['andante']['length']; NE = B['november']['entry']; J = B['andante']['join']; T = B['andante']['join_from']; D = B['andante']['added']; md = []; W = md.append
W('# Measures: the remixes against the recordings (made by measure.py; nobody has listened)\n')
W('Film seconds are cut %s (white at %.3f s; November is entered at its %.1f s at film %.2f s, so film second = November second - %.3f). Andante here is the EXTENDED piece: the recording with its seconds %.2f to %.2f played twice (%.1f s longer); "recording" in its table means that extended recording, with nothing of ours.\n' % (CUT, WHITE, NE, NE - OFF, OFF, T, J, D))
allres = {}
for nm, src, a, b in (('andante', AND, 0.0, AL), ('november', NOV, NE, 364.0)):
    x = decode(src); x = build.extended(x)[0] if nm == 'andante' else x; y = rd(os.path.join(H, 'out', 'remix_%s.wav' % nm)); n = min(len(x), len(y)); o = ebur_arr(x[int(a * SR):int(b * SR)]); r = ebur_arr(y[int(a * SR):int(b * SR)])
    xs, ys = x[int(a * SR):int(b * SR)], y[int(a * SR):int(b * SR)]; tx, Cx, Bx, _ = chroma(xs); ty, Cy, By, _ = chroma(ys); kx, ky = key_of(Cx), key_of(Cy)
    px, _ = chords(Cx, Bx, None); py, _ = chords(Cy, By, None); m = min(len(px), len(py)); loud = np.sqrt(Cx.sum(1))[:m] > .05 * np.sqrt(Cx.sum(1)).max(); agree = float(np.mean([px[i] == py[i] for i in range(m) if loud[i]]))
    cn = lambda C: np.sqrt(C) / (np.linalg.norm(np.sqrt(C), axis=1, keepdims=True) + 1e-12); cos = (cn(Cx)[:m] * cn(Cy)[:m]).sum(1)[loud]
    fx, fy = flux(xs), flux(ys); k = min(len(fx), len(fy)); fx, fy = fx[:k] - fx[:k].mean(), fy[:k] - fy[:k].mean(); lags = range(-30, 31); cc = [float((fx[30:-30] * np.roll(fy, -l)[30:-30]).sum()) for l in lags]; lag = lags[int(np.argmax(cc))] * 10; cr = max(cc) / float(np.sqrt((fx ** 2).sum() * (fy ** 2).sum()))
    tpx, tpy = tempo(fx), tempo(fy); t3x, t3y = third(xs), third(ys); corr = lambda z: float(np.corrcoef(z[:, 0], z[:, 1])[0, 1])
    W('## %s (%s, seconds %.1f to %.1f of the recording)\n' % (nm.capitalize(), 'the whole extended piece' if nm == 'andante' else 'the part the film uses', a, b))
    W('| | recording | remix |\n|---|---|---|')
    W('| integrated loudness | %.1f LUFS | %.1f LUFS |' % (o['lufs'], r['lufs'])); W('| loudness range | %.1f LU | %.1f LU |' % (o['lra'], r['lra'])); W('| true peak | %.1f dBTP | %.1f dBTP |' % (o['tp'], r['tp']))
    W('| key (profile correlation) | %s (%.2f) | %s (%.2f) |' % (kx[0][1], kx[0][0], ky[0][1], ky[0][0]))
    W('| strongest pulse periods (onset autocorrelation) | %s | %s |' % (', '.join('%.2f s' % p[0] for p in tpx), ', '.join('%.2f s' % p[0] for p in tpy)))
    sx, sy = segs(px, tx), segs(py, ty); bx = np.array([q[0] for q in sx if q[1] - q[0] >= 1.0]); by = np.array([q[0] for q in sy if q[1] - q[0] >= 1.0]); dd = np.array([np.abs(by - q).min() for q in bx])
    W('| chord changes (spans of 1 s or more) | %d, median spacing %.2f s | %d, median spacing %.2f s; %d %% of the recording\'s changes are met within 0.2 s |' % (len(bx), float(np.median(np.diff(bx))), len(by), float(np.median(np.diff(by))), round(100 * float(np.mean(dd <= .2)))))
    W('| timing of the remix against the recording | | onsets line up at a lag of %d ms (correlation %.2f) |' % (lag, cr))
    W('| chord read each 0.1 s by the same reader | | the same chord as the recording in %.1f %% of the sounding frames |' % (100 * agree))
    W('| pitch-class content each 0.1 s | | cosine with the recording: median %.3f, lowest tenth %.3f |' % (float(np.median(cos)), float(np.percentile(cos, 10))))
    W('| tuning against A = 440 Hz (spectral peaks, 150 to 2500 Hz) | %+.1f cents | %+.1f cents; our strings and sub are tuned %+.1f cents to match |' % (tuning(x, *((61, 90) if nm == 'andante' else (NE, 360.6))), tuning(y, *((61, 90) if nm == 'andante' else (NE, 360.6))), B['tuning_cents'][nm]))
    W('| L/R correlation | %.2f | %.2f |' % (corr(xs), corr(ys)))
    W('| octave bands, remix minus recording | | ' + ', '.join('%g Hz %+.1f dB' % (f, t3y[f] - t3x[f]) for f in t3x) + ' |\n')
    spans = dict(andante=[(0, 9), (9, 21), (21, 34), (34, 38), (38, 45), (45, 56), (56, 60), (60, 61), (61, J), (J, J + 34), (J + 34, 56 + D), (56 + D, 60 + D), (60 + D, 61 + D), (61 + D, 98.7 + D), (98.7 + D, 104 + D), (104 + D, 110 + D), (110 + D, AL), (AL, AL + 5)],
                 november=[(NE, 216.4), (216.4, 252), (252, 288), (288, 316.5), (316.5, 324.5), (324.5, 347.4), (347.4, 351.9), (351.9, 356.6), (356.6, 360.7), (360.7, 361.7), (361.7, 363), (363, 364), (364, 365), (365, 368)])[nm]
    W('Level by passage (dBFS RMS; "added" is the remix minus the recording after undoing the loudness gain of %+.1f dB):\n' % B['loud'][nm]['gain_db']); W('| film s | recording s | recording | remix | added |\n|---|---|---|---|---|'); g = 10 ** (-B['loud'][nm]['gain_db'] / 20)
    xp = np.zeros_like(y); xp[:n] = x[:n]
    for s0, s1 in spans:
        fo = 0 if nm == 'andante' else OFF; W('| %.1f to %.1f | %.1f to %.1f | %.1f | %.1f | %.1f |' % (s0 - fo, s1 - fo, s0, s1, lv(xp, s0, s1), lv(y, s0, s1), lv(y * g - xp, s0, s1)))
    W('\nWhere each element of ours enters (film seconds, cut r3nx):\n'); W('| film s | recording s | what |\n|---|---|---|')
    for e0, e1, what in sorted(B[nm]['events']): fo = 0 if nm == 'andante' else OFF; W('| %.1f to %.1f | %.1f to %.1f | %s |' % (e0 - fo, e1 - fo, e0, e1, what))
    if nm == 'andante': W('| %.1f to %.1f | (bridge) | a held B on our violas (B3) and violins (B4): the third of Andante\'s last chord (G major) and the fifth of the chord November is entered on (E major, measured %.1f to 216.4 s of November); fullest in the 4.5 s before November enters (film %.2f), gone before November\'s turn starts on A minor (film %.1f); 9 dB under November as laid; it glides from Andante\'s tuning to November\'s |' % (NE - OFF - 9.5, NE - OFF + 3, NE, NE - OFF, 216.4 - OFF))
    W('\nThe notes our strings play (each one a pitch class measured in the recording in that span; cellos, violas, violins):\n'); W('| recording s | chord read | measured pitch classes kept | notes |\n|---|---|---|---|')
    for r_ in json.load(open(os.path.join(H, 'work', '%s_pad_notes.json' % nm)))['rows']: W('| %.1f to %.1f | %s | %s | %s |' % (r_[0], r_[1], r_[2], ' '.join(r_[3]), ' '.join(r_[5])))
    W('')
x0 = decode(AND); xe = build.extended(x0)[0]; fl = lambda z: flux(z)
def ctx(z, t, a, b): tt, C, Bc, _ = chroma(z[int((t + a) * SR):int((t + b) * SR)]); v = np.sqrt(C).mean(0); return v / np.linalg.norm(v)
def fx_at(z, t): f = flux(z[int((t - 2) * SR):int((t + 2) * SR)]); return float(f[185:215].max()), float(np.median(f))
def hf(z, t): q = ss.sosfilt(ss.butter(4, 6000 / (SR / 2), 'high', output='sos'), z[int((t - .5) * SR):int((t + .5) * SR)].mean(1)); return 10 * np.log10(np.mean(q[int(.38 * SR):int(.5 * SR)] ** 2) + 1e-20)
W('## The join in the extended Andante (film %.2f s)\n' % J); W('The recording is cut on a struck chord: the C minor strike at its %.2f s is replaced by the C minor strike at its %.2f s, and the piece goes on from there. Before both strikes the recording holds G major for four bars; after both it goes to A flat.\n' % (J, T))
W('| | across the join | the recording itself at %.1f s | the recording itself at %.1f s |\n|---|---|---|---|' % (J, T))
W('| pitch classes, the 2 s before against the 2 s before the strike at %.1f s (cosine) | %.3f | 1 | %.3f |' % (J, float(ctx(xe, J, -2, -.1) @ ctx(x0, J, -2, -.1)), float(ctx(x0, T, -2, -.1) @ ctx(x0, J, -2, -.1))))
W('| pitch classes, the 2 s after against the 2 s after the strike at %.1f s (cosine) | %.3f | %.3f | 1 |' % (T, float(ctx(xe, J, .1, 2) @ ctx(x0, T, .1, 2)), float(ctx(x0, J, .1, 2) @ ctx(x0, T, .1, 2))))
W('| pitch classes before the strike against after it (cosine: how far the chord moves) | %.3f | %.3f | %.3f |' % (float(ctx(xe, J, -2, -.1) @ ctx(xe, J, .1, 2)), float(ctx(x0, J, -2, -.1) @ ctx(x0, J, .1, 2)), float(ctx(x0, T, -2, -.1) @ ctx(x0, T, .1, 2))))
a_, b_, c_ = fx_at(xe, J), fx_at(x0, J), fx_at(x0, T); W('| onset strength of the strike (spectral flux, times the median around it) | %.1f | %.1f | %.1f |' % (a_[0] / a_[1], b_[0] / b_[1], c_[0] / c_[1]))
W('| level above 6 kHz in the 120 ms before the strike (a click would show here) | %.1f dBFS | %.1f dBFS | %.1f dBFS |' % (hf(xe, J), hf(x0, J), hf(x0, T)))
W('| level, 2 s before and 2 s after the strike | %.1f and %.1f dBFS | %.1f and %.1f | %.1f and %.1f |' % (lv(xe, J - 2, J), lv(xe, J, J + 2), lv(x0, J - 2, J), lv(x0, J, J + 2), lv(x0, T - 2, T), lv(x0, T, T + 2)))
te, Ce, Be, _ = chroma(xe); pe, _ = chords(Ce, Be, None); se = [q for q in segs(pe, te) if q[1] > J - 8 and q[0] < J + 8]; W('| chords read across it | %s | | |' % ', '.join('%.1f %s' % (q[0], cname(q[2])) for q in se))
t0, C0, B0, _ = chroma(x0); p0, _ = chords(C0, B0, None); s0 = [q[0] for q in segs(p0, t0) if q[1] - q[0] >= 1]; se_ = [q[0] for q in segs(pe, te) if q[1] - q[0] >= 1]; pj = max(q for q in se_ if q < J - .5); nj = min(q for q in se_ if q > J + .5)
W('| chord before the strike lasts, chord after it lasts | %.1f s, %.1f s | (the recording\'s chords last 1.7 to 4.5 s, median %.2f) | |\n' % (J - pj, nj - J, float(np.median(np.diff(s0)))))
fm = os.path.join(H, 'out', 'halden_mix_with_remix_%s.wav' % CUT); pm = os.path.join(H, '..', 'music', 'out', 'halden_mix_with_playlist_two_%s.wav' % CUT)
if os.path.exists(fm):
    W('## The whole film\'s sound on cut %s\n' % CUT); W('| | with the recordings (two_pieces.sh) | with the remix (two_pieces_remix.sh) |\n|---|---|---|'); a = ebur(pm) if os.path.exists(pm) else None; b = ebur(fm)
    W('| integrated, range, true peak | %s | %.1f LUFS, %.1f LU, %.1f dBTP |' % ('%.1f LUFS, %.1f LU, %.1f dBTP' % (a['lufs'], a['lra'], a['tp']) if a else 'file not here', b['lufs'], b['lra'], b['tp']))
    if True:
        Y = rd(fm); X = rd(pm) if a else np.zeros_like(Y); n = min(len(X), len(Y))
        S_ = NE - OFF; ret2 = B['andante']['ret2']; fin = B['andante']['last_chord']
        for s0, s1, what in ((0, 10.8, 'before the voice'), (10.8, 39.5, 'under the voice'), (39.5, 44.8, 'to the cut to the cell'), (56, 60.6, 'the breath and the swell'), (60.6, J, 'the return'), (J, J + 34, 'after the join: the first section again, with our strings'), (ret2 - 4, ret2 + .6, 'the second breath and swell'), (ret2 + .6, fin, 'the second return'), (fin, S_, 'the last chord and the bridge'), (S_, S_ + 3.5, 'November enters (was in full flow here)'), (S_ + 3.5, S_ + 12, 'November, its turn starts'), (254, 290, 'turn 8'), (290, 313, 'the last turn'), (313, 318, 'the fall'), (318, 322.3, 'the memories'), (322.3, 326.4, 'the hug'), (326.4, 329.6, 'the words'), (329.7, 333, 'the white')):
            W('| %s (film %.1f to %.1f) | %s | %.1f dBFS |' % (what, s0, s1, ('%.1f dBFS' % lv(X, s0, s1)) if a else '', lv(Y, s0, s1)))
open(os.path.join(H, 'MEASURES.md'), 'w').write('\n'.join(md) + '\n'); print('\n'.join(md))
