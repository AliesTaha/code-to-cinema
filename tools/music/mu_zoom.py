#!/usr/bin/env python3
# mu_zoom.py: a few seconds of audio drawn large enough to see each note begin: for choosing a cut, and for showing one afterwards.
#   zoom(path_or_array, a, b, out_png, marks=[(t, label, colour)], title=...)
# Panels: the level in three bands (2.5 ms steps), a spectrogram with a short window (21 ms: an attack stays where it is; log frequency 60 Hz .. 12 kHz),
# a spectrogram with a long window under 500 Hz (the bass's notes), the onset flux.
#   PY tools/music/mu_zoom.py "<recording or wav>" A B out.png [--mark T:label ...]
import os, sys, math, argparse
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mu_dsp import SR, decode, read_wav, to_db, pdb, logspec, NBINS, freq_bin, bin_freq, mmss
import mu_draw as D
from scipy import signal as ssig

def fine_spec(mono, N=1024, H=120, f1=60.0, f2=12000.0, nb=220):
    """Power in nb log-spaced bands from f1 to f2, every H samples, window N. (frames, nb)"""
    w = np.hanning(N).astype(np.float32); x = np.concatenate([np.zeros(N // 2, np.float32), mono.astype(np.float32), np.zeros(N, np.float32)])
    fr = np.lib.stride_tricks.sliding_window_view(x, N)[::H]; P = (np.abs(np.fft.rfft(fr * w, axis=1)) / (w.sum() / 2)) ** 2
    edges = f1 * (f2 / f1) ** (np.arange(nb + 1) / nb) / (SR / N); C = np.concatenate([np.zeros((P.shape[0], 1)), np.cumsum(P, axis=1)], axis=1)
    def at(u):
        a = np.clip(u + 0.5, 0, P.shape[1] - 1e-6); i = np.floor(a).astype(int); f = a - i; return C[:, i] * (1 - f) + C[:, i + 1] * f
    lo = edges[:-1]; hi = np.maximum(edges[1:], lo + 1.0)
    return (at(hi) - at(lo)).astype(np.float32)

def fine_flux(mono, N=1024, H=120, f1=150.0, f2=6000.0):
    w = np.hanning(N).astype(np.float32); x = np.concatenate([np.zeros(N // 2, np.float32), mono.astype(np.float32), np.zeros(N, np.float32)])
    fr = np.lib.stride_tricks.sliding_window_view(x, N)[::H]; k0, k1 = int(f1 * N / SR), int(f2 * N / SR)
    X = np.log1p(200 * np.abs(np.fft.rfft(fr * w, axis=1))[:, k0:k1]); d = np.zeros(len(X)); d[4:] = np.maximum(X[4:] - X[:-4], 0).sum(axis=1)
    return d

def band_env(mono, lo, hi, win=0.004):
    sos = ssig.butter(4, [lo, hi], 'bandpass', fs=SR, output='sos'); y = ssig.sosfiltfilt(sos, mono.astype(np.float64)); n = max(1, int(win * SR))
    return to_db(np.sqrt(np.convolve(y * y, np.ones(n) / n, 'same')))

def zoom(x, t_first, a, b, out_png, marks=(), title='', sub=(), pad=0.6, width=1280):
    """x: (n, 2) or (n,) audio whose first sample is at time t_first (s); the stretch a..b is drawn. marks: [(time, label, colour)]."""
    mono = x.mean(axis=1) if x.ndim == 2 else x
    i0 = max(0, int((a - pad - t_first) * SR)); i1 = min(len(mono), int((b + pad - t_first) * SR)); seg = mono[i0:i1]; ts = t_first + i0 / SR
    sh = D.Sheet(width, 900, t0=a, t1=b, title=title, sub=list(sub)); fps = SR / 120.0
    y0 = sh.panel(110, 'level dB\n4 ms rms\nwhite all\ncyan <250\nyellow\n>1.5 kHz'); tt = ts + np.arange(len(seg)) / SR; st = max(1, int(len(seg) / 6000))
    e_all = band_env(seg, 60, 12000); e_lo = band_env(seg, 40, 250); e_hi = band_env(seg, 1500, 12000); top = float(np.max(e_all)) + 3; sh.ylab(y0, 110, top - 50, top, [top - 40, top - 30, top - 20, top - 10, top], '%.0f')
    for e, col in ((e_lo, D.CYAN), (e_hi, D.ACC), (e_all, D.FG)): sh.curve(y0, 110, tt[::st], e[::st], top - 50, top, col)
    y1 = sh.panel(300, 'spectrogram\n21 ms window\n60 Hz ..\n12 kHz'); F = pdb(fine_spec(seg)); tp = float(np.percentile(F, 99.9)); sh.image(y1, 300, F, fps, tp - 60, tp, a_t0=ts)
    for f, s in ((110, '110'), (220, '220'), (440, '440'), (880, '880'), (1760, '1.8k'), (3520, '3.5k'), (7040, '7k')):
        y = y1 + 299 - math.log(f / 60.0) / math.log(200.0) * 299; sh.d.line([sh.L - 3, y, sh.L, y], fill=D.DIM); sh.d.text((sh.L - 6 - sh.d.textlength(s, font=sh.fs), y - 5), s, fill=D.DIM, font=sh.fs)
    S, _ = logspec(seg, want_flux=False); k0, k1 = int(freq_bin(35)), int(freq_bin(520)); L = pdb(S[:, k0:k1]); tp2 = float(np.percentile(L, 99.9))
    y2 = sh.panel(150, 'the bass\n35 .. 520 Hz\n341 ms\nwindow'); sh.image(y2, 150, L, 100.0, tp2 - 50, tp2, a_t0=ts)
    for f, s in ((55, 'A1'), (110, 'A2'), (220, 'A3'), (440, 'A4')):
        y = y2 + 149 - (freq_bin(f) - k0) / (k1 - k0 - 1) * 149; sh.d.line([sh.L - 3, y, sh.L, y], fill=D.DIM); sh.d.text((sh.L - 6 - sh.d.textlength(s, font=sh.fs), y - 5), s, fill=D.DIM, font=sh.fs)
    y3 = sh.panel(70, 'onset flux\n(rise over\n10 ms)'); fl = fine_flux(seg); sh.curve(y3, 70, ts + np.arange(len(fl)) / fps, fl, 0.0, float(np.percentile(fl, 99.95)) + 1e-9, D.FG)
    for (t, lab, col) in marks:
        sh.vline(t, col, dash=3 if lab.startswith('.') else None);
        if not lab.startswith('.'): sh.text(t, y0 + 2, lab, col)
    sh.time_axis()
    return sh.save(out_png)

def load(path, a, b, pad=1.0):
    if path.lower().endswith('.wav'):
        i0 = max(0, int((a - pad) * SR)); x, _ = read_wav(path, i0, int((b - a + 2 * pad) * SR)); return x, i0 / SR
    return decode(path), 0.0

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('audio'); ap.add_argument('a', type=float); ap.add_argument('b', type=float); ap.add_argument('out'); ap.add_argument('--mark', action='append', default=[]); ap.add_argument('--title', default=None)
    ap.add_argument('--grid', nargs=3, type=float, default=None, metavar=('T0', 'STEP', 'EVERY'), help='dotted lines every STEP s from T0, a full line every EVERY-th')
    q = ap.parse_args(); x, t_first = load(q.audio, q.a, q.b); marks = []
    if q.grid:
        t0, step, ev = q.grid; k = int(math.ceil((q.a - t0) / step))
        while t0 + k * step <= q.b: marks.append((t0 + k * step, ('bar' if k % int(ev) == 0 else '.'), (120, 200, 120) if k % int(ev) == 0 else (70, 110, 70))); k += 1
    for mk in q.mark: t, _, lab = mk.partition(':'); marks.append((float(t), lab or 'x', D.RED))
    print('wrote', zoom(x, t_first, q.a, q.b, q.out, marks, q.title or ('%s   %s .. %s' % (os.path.basename(q.audio)[:60], mmss(q.a, 2), mmss(q.b, 2)))))

if __name__ == '__main__':
    main()
