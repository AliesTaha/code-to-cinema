# measure.py: the same measurements for a reference recording (decoded in memory) and for our renders.
import sys, os, json, numpy as np
from scipy import signal as ss
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools', 'music'))
import mu_dsp as mu
SR = 48000
THIRD = 1000.0 * 2.0 ** (np.arange(-17, 13) / 3.0)   # 20 Hz .. 16 kHz

def loud(x):
    e = mu.k_energy(x, SR); I = mu.integrated(e)
    try: lra = mu.loudness_range(e)
    except Exception: lra = float('nan')
    return e, float(I if np.isscalar(I) else I[0] if hasattr(I, '__len__') else I), lra

def st_curve(x, win=3.0, hop=0.5):
    """short-term loudness (plain K-weighted mean square over win) every hop s."""
    k = mu.k_weight(x, SR); p = np.sum(np.square(k, dtype=np.float64), axis=1)
    c = np.concatenate([[0], np.cumsum(p)]); n = int(win * SR); h = int(hop * SR)
    idx = np.arange(0, max(1, len(p) - n), h); v = (c[idx + n] - c[idx]) / n
    return idx / SR + win / 2, -0.691 + 10 * np.log10(np.maximum(v, 1e-12))

def ltas(x, a=None, b=None):
    m = x[int((a or 0) * SR):int(b * SR) if b else None].mean(axis=1)
    f, P = ss.welch(m, SR, nperseg=16384, noverlap=8192)
    out = []
    for fc in THIRD:
        k = (f >= fc * 2 ** (-1 / 6)) & (f < fc * 2 ** (1 / 6)); out.append(10 * np.log10(P[k].sum() + 1e-20))
    out = np.array(out); return out - out.max()

def tilt(l3, f1=250, f2=8000):
    k = (THIRD >= f1) & (THIRD <= f2); return float(np.polyfit(np.log2(THIRD[k]), l3[k], 1)[0])

def bands(x):
    m = x.mean(axis=1); s = (x[:, 0] - x[:, 1]) / 2; f, Pm = ss.welch(m, SR, nperseg=8192); _, Ps = ss.welch(s, SR, nperseg=8192)
    r = {}; tot = Pm.sum()
    for nm, lo, hi in (('<120', 0, 120), ('120-500', 120, 500), ('500-2k', 500, 2000), ('2k-6k', 2000, 6000), ('>6k', 6000, 24000)):
        k = (f >= lo) & (f < hi); r[nm] = dict(share_db=round(float(10 * np.log10(Pm[k].sum() / tot + 1e-20)), 1), side_minus_mid_db=round(float(10 * np.log10((Ps[k].sum() + 1e-20) / (Pm[k].sum() + 1e-20))), 1))
    r['lr_corr'] = round(float(np.corrcoef(x[:, 0], x[:, 1])[0, 1]), 3); return r

def env(x, ms=5.0):
    m = np.abs(ss.hilbert(x.mean(axis=1)[: (len(x) // 2) * 2])) if len(x) < SR * 60 else np.abs(x.mean(axis=1))
    b, a = ss.butter(2, 1000.0 / ms / (SR / 2) / 6.28 * 2); return ss.filtfilt(b, a, m)

def mod_spectrum(x, a, b):
    """modulation spectrum of the broadband envelope between a and b seconds: (Hz, dB re mean level)."""
    m = np.abs(x[int(a * SR):int(b * SR)].mean(axis=1)); e = ss.resample_poly(m, 1, 240)   # 200 Hz
    bb, aa = ss.butter(2, 30 / 100); e = ss.filtfilt(bb, aa, e); mean = e.mean(); e = e - mean
    f, P = ss.welch(e, 200, nperseg=min(len(e), 2048)); return f, 10 * np.log10(P * (f[1] - f[0]) * 2 / mean ** 2 + 1e-12)

def rises(x, a, b):
    """10-90 % rise times (ms) of envelope swells at onsets between a and b; returns percentiles 10/50/90 and onsets per second."""
    seg = x[int(a * SR):int(b * SR)]; e = env(seg, 4.0); d = ss.resample_poly(e, 1, 48)   # 1 kHz
    dd = np.diff(np.log(np.maximum(d, 1e-6))); dd = np.convolve(dd, np.ones(10) / 10, 'same')
    pk, _ = ss.find_peaks(dd, height=np.percentile(dd, 93), distance=60); out = []
    for p in pk:
        lo = max(0, p - 150); hi = min(len(d), p + 300); w = d[lo:hi]; mn = w[:p - lo + 1].min(); mx = w[p - lo:].max()
        if mx < 2 * mn or mx < 0.02 * d.max(): continue
        i0 = p - lo
        while i0 > 0 and w[i0] > mn + 0.1 * (mx - mn): i0 -= 1
        i1 = p - lo
        while i1 < len(w) - 1 and w[i1] < mn + 0.9 * (mx - mn): i1 += 1
        out.append(i1 - i0)
    if not out: return None
    return dict(n=len(out), per_s=round(len(out) / (b - a), 2), p10=float(np.percentile(out, 10)), p50=float(np.percentile(out, 50)), p90=float(np.percentile(out, 90)))

def decay_rt60(x, t_stop, span=3.0):
    """RT60 by octave band from the free decay after a hard stop at t_stop."""
    seg = x[int((t_stop - 0.3) * SR):int((t_stop + span) * SR)].mean(axis=1); r = {}
    for fc in (125, 250, 500, 1000, 2000, 4000):
        sos = ss.butter(3, [fc / 1.414 / (SR / 2), fc * 1.414 / (SR / 2)], 'band', output='sos'); y = ss.sosfilt(sos, seg)
        p = np.convolve(y * y, np.ones(1920) / 1920, 'same'); L = 10 * np.log10(p + 1e-14); L -= L[: int(0.3 * SR)].max()
        t = np.arange(len(L)) / SR - 0.3
        k = (t > 0.02); i5 = np.argmax(k & (L < -5)); i25 = np.argmax(k & (L < -25))
        if i25 > i5 > 0: r[str(fc)] = round(float(60.0 * (t[i25] - t[i5]) / 20.0), 2)
    return r

def vibrato(x, a, b, flo=800, fhi=3500):
    """rate (Hz) and extent (+-cents) of the strongest partial between flo and fhi over [a,b]."""
    m = x[int(a * SR):int(b * SR)].mean(axis=1); f, P = ss.welch(m, SR, nperseg=16384); k = (f > flo) & (f < fhi); f0 = f[k][np.argmax(P[k])]
    sos = ss.butter(4, [f0 * 0.96 / (SR / 2), f0 * 1.04 / (SR / 2)], 'band', output='sos'); z = ss.hilbert(ss.sosfiltfilt(sos, m))
    ph = np.unwrap(np.angle(z)); fi = np.diff(ph) * SR / 2 / np.pi; fi = ss.resample_poly(fi, 1, 480)[5:-5]   # 100 Hz
    c = 1200 * np.log2(np.maximum(fi, 1) / np.median(fi)); c = c - ss.savgol_filter(c, 51, 2)
    ff, PP = ss.welch(c, 100, nperseg=min(len(c), 256)); kk = (ff >= 3) & (ff <= 9)
    return dict(partial_hz=round(float(f0), 1), rate_hz=round(float(ff[kk][np.argmax(PP[kk])]), 2), extent_cents=round(float(np.sqrt(2) * c.std()), 1))

def summary(x, name):
    e, I, lra = loud(x); l3 = ltas(x); tp = mu.true_peak(x)
    r = dict(name=name, seconds=round(len(x) / SR, 2), lufs=round(I, 2), lra=round(float(lra), 1) if lra == lra else None, true_peak_db=round(float(20 * np.log10(tp)) if tp > 0 else -99, 2),
             crest_db=round(float(20 * np.log10(np.abs(x).max() / (mu.rms(x) + 1e-12))), 1), tilt_db_per_oct=round(tilt(l3), 2), bands=bands(x), ltas=[round(float(v), 1) for v in l3])
    return r

def tonality(x, a, b):
    """How pure the partials are: in frames of 0.34 s, the 97th percentile of the power spectrum over its median (dB), by band. Real sections fill the valleys (noise, many players, the hall)."""
    m = x[int(a * SR):int(b * SR)].mean(axis=1); f, t, Z = ss.stft(m, SR, nperseg=16384, noverlap=8192); Pw = np.abs(Z) ** 2; r = {}
    for nm, lo, hi in (('250-1k', 250, 1000), ('1k-4k', 1000, 4000), ('4k-10k', 4000, 10000)):
        k = (f >= lo) & (f < hi); q = 10 * np.log10(np.percentile(Pw[k], 97, axis=0) / (np.median(Pw[k], axis=0) + 1e-20) + 1e-20); r[nm] = round(float(np.median(q)), 1)
    return r
