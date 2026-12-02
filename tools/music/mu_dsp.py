#!/usr/bin/env python3
# mu_dsp.py: the music editor's own signal tools. numpy and scipy only; nothing is imported from tools/sound or tools/score, so that a
# change there cannot move a sample here. Nothing here is random: the same input always gives the same numbers.
#
# What is in it
#   decode()            a recording -> float32 (n, 2) at 48 kHz, by ffmpeg, in memory (nothing is written anywhere)
#   read_wav/write_wav24   PCM wav files (16 / 24 bit in, 24 bit out)
#   k_energy, lufs_*    BS.1770-4 loudness (K-weighting, 400 ms blocks, gates at -70 LUFS and -10 LU), momentary and short-term curves
#   true_peak           4x oversampled peak
#   logspec()           a log-frequency power spectrogram (48 bins an octave from A0), two window lengths: long under `split` Hz (to
#                       separate the notes of a bass), short above it (to keep an attack in its place)
#   chroma, key_of      pitch-class energy, and the key whose Krumhansl-Kessler profile it fits best
#   salience, melody    harmonic summation on the log axis: the most salient pitch of each frame (a solo line when there is one)
#   onset_env, tempogram, beats    spectral flux, its autocorrelation over time, a dynamic-programming beat tracker
#   novelty             where the texture changes (a checkerboard kernel over a self-similarity matrix)
import os, sys, math, json, subprocess, wave
import numpy as np
from scipy import fft as sfft
from scipy import signal as ssig
from numpy.lib.stride_tricks import sliding_window_view

SR = 48000
NOTE = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

def db(x): return 10.0 ** (np.asarray(x, dtype=np.float64) / 20.0)
def to_db(x): return 20.0 * np.log10(np.maximum(np.abs(x), 1e-12))
def pdb(p): return 10.0 * np.log10(np.maximum(p, 1e-20))
def rms(x): return float(np.sqrt(np.mean(np.square(x, dtype=np.float64)))) if np.size(x) else 0.0
def smoothstep(x): x = np.clip(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x)

def mmss(t, dec=1):
    t = float(t); s = '-' if t < 0 else ''; t = abs(t); m = int(t // 60)
    return ('%s%d:%0*.*f' % (s, m, 3 + dec if dec else 2, dec, t - 60 * m))

def note_name(midi):
    m = int(round(midi)); return '%s%d' % (NOTE[m % 12], m // 12 - 1)

# ------------------------------------------------------------------------------------------------------------------ files
def ffmpeg_version():
    try: return subprocess.run(['ffmpeg', '-version'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL).stdout.decode('utf8', 'replace').split('\n')[0].strip()
    except Exception: return 'ffmpeg not found'

def decode(path, sr=SR):
    """A recording -> float32 (n, 2) at `sr`, decoded by ffmpeg into memory. Nothing is written to disk."""
    cmd = ['ffmpeg', '-v', 'error', '-nostdin', '-i', path, '-map', '0:a:0', '-f', 'f32le', '-acodec', 'pcm_f32le', '-ac', '2', '-ar', str(sr), '-']
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0 or len(r.stdout) < 8: raise IOError('ffmpeg could not decode %r: %s' % (path, r.stderr.decode('utf8', 'replace')[-400:]))
    return np.frombuffer(r.stdout, '<f4').reshape(-1, 2).copy()

def read_wav(path, start=0, count=None):
    """16 or 24 bit PCM -> (float32 (n, ch), sample rate). start / count in frames: a stretch of a long file without reading the rest."""
    with wave.open(path, 'rb') as w:
        ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
        start = max(0, min(n, int(start))); count = n - start if count is None else max(0, min(n - start, int(count)))
        w.setpos(start); raw = w.readframes(count)
    if sw == 3:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3)
        x = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int8).astype(np.int32) << 16)).astype(np.float32) / 8388608.0
    elif sw == 2: x = np.frombuffer(raw, '<i2').astype(np.float32) / 32768.0
    else: raise ValueError('%s: %d-bit samples (16 or 24 expected)' % (path, 8 * sw))
    return x.reshape(-1, ch), sr

def wav_info(path):
    with wave.open(path, 'rb') as w: return dict(ch=w.getnchannels(), bits=8 * w.getsampwidth(), sr=w.getframerate(), n=w.getnframes())

def write_wav24(path, x, sr=SR):
    """(n, ch) float -> 24 bit PCM. Values outside +-1 are clipped (the caller checks that there are none)."""
    x = np.asarray(x)
    if x.ndim == 1: x = x[:, None]
    with wave.open(path, 'wb') as w:
        w.setnchannels(x.shape[1]); w.setsampwidth(3); w.setframerate(sr)
        for i in range(0, x.shape[0], 1 << 20):
            q = np.clip(np.round(x[i:i + (1 << 20)].astype(np.float64) * 8388607.0), -8388608, 8388607).astype('<i4')
            w.writeframes(np.ascontiguousarray(q).view(np.uint8).reshape(-1, 4)[:, :3].tobytes())

# ------------------------------------------------------------------------------------------------------------------ loudness
def _kcoef(sr=SR):
    """BS.1770-4 K-weighting as two biquads for the rate sr (the standard's analogue prototypes, bilinear transform)."""
    K = math.tan(math.pi * 1681.974450955533 / sr); Vh = 10 ** (3.999843853973347 / 20); Vb = Vh ** 0.4996667741545416; Q = 0.7071752369554196
    a0 = 1 + K / Q + K * K
    s1 = (np.array([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0]), np.array([1.0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]))
    K = math.tan(math.pi * 38.13547087602444 / sr); Q = 0.5003270373238773; a0 = 1 + K / Q + K * K
    s2 = (np.array([1.0, -2.0, 1.0]), np.array([1.0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]))
    return s1, s2

def k_weight(x, sr=SR):
    """x (n,) or (n, ch) through the K-weighting filter (float64)."""
    y = np.asarray(x, np.float64)
    for b, a in _kcoef(sr): y = ssig.lfilter(b, a, y, axis=0)
    return y

def k_energy(x, sr=SR, hop=None):
    """K-weighted mean square in steps of 100 ms, channels summed: the raw material of every loudness figure here."""
    x = np.asarray(x)
    if x.ndim == 1: x = x[:, None]
    hop = hop or sr // 10; nh = x.shape[0] // hop; e = np.zeros(nh)
    for c in range(x.shape[1]):
        y = k_weight(x[:, c], sr)[:nh * hop]
        e += np.square(y).reshape(nh, hop).mean(axis=1)
    return e

def lufs(e): return -0.691 + 10.0 * np.log10(np.maximum(e, 1e-20))

def integrated(e):
    """Gated integrated loudness (LUFS) from 100 ms energies: 400 ms blocks with 75 % overlap, gates at -70 LUFS and at 10 LU under the ungated mean."""
    if len(e) < 4: return -120.0
    c = np.concatenate([[0.0], np.cumsum(e)]); blk = (c[4:] - c[:-4]) / 4.0; l = lufs(blk)
    g = blk[l > -70.0]
    if not len(g): return -120.0
    g2 = blk[(l > -70.0) & (l > lufs(g.mean()) - 10.0)]
    return float(lufs(g2.mean())) if len(g2) else -120.0

def sliding(e, hops):
    """Loudness (LUFS) over a window of `hops` 100 ms steps centred on each step (30: short-term, 4: momentary)."""
    c = np.concatenate([[0.0], np.cumsum(e)]); i = np.arange(len(e)); lo = np.clip(i - hops // 2, 0, max(0, len(e) - hops)); hi = np.minimum(len(e), lo + hops)
    return lufs((c[hi] - c[lo]) / np.maximum(1, hi - lo))

def loudness_range(e):
    """EBU Tech 3342 loudness range (LU) from 100 ms energies: short-term values, 1 s apart, gated at -70 LUFS and at 20 LU under their mean; 95th less 10th percentile."""
    st = sliding(e, 30)[15::10]
    if not len(st): return 0.0
    p = 10 ** ((st + 0.691) / 10); a = st > -70
    if not a.any(): return 0.0
    rel = lufs(p[a].mean()) - 20.0; v = np.sort(st[a & (st > rel)])
    return float(np.percentile(v, 95) - np.percentile(v, 10)) if len(v) > 1 else 0.0

def true_peak(x, os=4, chunk=SR * 20):
    """Largest absolute value of the waveform between the samples (4x oversampling, a polyphase FIR), linear."""
    x = np.asarray(x)
    if x.ndim == 1: x = x[:, None]
    pk = 0.0; pad = 2048
    for c in range(x.shape[1]):
        for i in range(0, x.shape[0], chunk):
            seg = x[max(0, i - pad):i + chunk + pad, c].astype(np.float64)
            if seg.size: pk = max(pk, float(np.max(np.abs(ssig.resample_poly(seg, os, 1)))))
    return pk

# ------------------------------------------------------------------------------------------------------------------ spectra
BPO = 48                       # log-frequency bins an octave: four a semitone
FMIN = 27.5                    # bin 0 is A0; bin k is at FMIN * 2 ** (k / BPO)
NBINS = 9 * BPO + 10           # up to 16 kHz

def bin_freq(k, tuning=0.0): return FMIN * 2.0 ** ((np.asarray(k, np.float64)) / BPO) * 2.0 ** (tuning / 1200.0)
def freq_bin(f): return BPO * np.log2(np.maximum(np.asarray(f, np.float64), 1e-6) / FMIN)
def bin_midi(k): return 21.0 + np.asarray(k, np.float64) * 12.0 / BPO

def _frames(x, nfft, hop):
    """Frames of nfft samples whose CENTRES are at 0, hop, 2 hop, ... (the signal padded with zeros)."""
    xp = np.concatenate([np.zeros(nfft // 2, np.float32), np.asarray(x, np.float32), np.zeros(nfft, np.float32)])
    nfr = int(math.ceil(len(x) / hop))
    return sliding_window_view(xp, nfft)[::hop][:nfr]

def _logmap(nfft, sr, k0, k1, minw=3.0):
    """For log bins k0 .. k1-1: the two edges of each bin's band, in units of the FFT's bins. A band narrower than `minw` FFT bins is widened to it
    (a tone's main lobe is that wide: narrower would only cut it up)."""
    k = np.arange(k0, k1); fc = bin_freq(k); df = sr / nfft
    lo = fc * 2 ** (-0.5 / BPO) / df; hi = fc * 2 ** (0.5 / BPO) / df; c = fc / df
    narrow = (hi - lo) < minw
    lo = np.where(narrow, c - minw / 2, lo); hi = np.where(narrow, c + minw / 2, hi)
    return lo, hi

def _integrate(P, lo, hi):
    """Power between the positions lo and hi (in FFT bins; bin i covers i-0.5 .. i+0.5) for each row of P (frames, bins)."""
    nb = P.shape[1]; C = np.concatenate([np.zeros((P.shape[0], 1), P.dtype), np.cumsum(P, axis=1, dtype=np.float64).astype(np.float64)], axis=1)
    def at(u):
        a = np.clip(u + 0.5, 0, nb - 1e-6); i = np.floor(a).astype(np.int64); f = a - i
        return C[:, i] * (1 - f) + C[:, i + 1] * f
    return (at(hi) - at(lo)).astype(np.float32)

def logspec(x, sr=SR, hop=480, n_lo=16384, n_hi=4096, split=440.0, chunk=256, workers=4, want_flux=True):
    """Log-frequency power spectrogram of a mono signal. Returns (S (frames, NBINS) float32, flux_bands (frames, nb) float32 or None).
    S[t, k]: power in the band of log bin k (A0 * 2^(k/48)) in the frame centred at t * hop. A full-scale sine reads about 0 dB (+1.8) in its bin.
    Under `split` Hz the window is n_lo samples long (341 ms: 2.9 Hz bins, to separate the notes of a bass); above it n_hi (85 ms).
    flux_bands: the short-window spectrum in 12 bands an octave, as magnitudes: the onset detector's food."""
    x = np.asarray(x, np.float32); ks = int(math.ceil(freq_bin(split)))
    S = np.zeros((int(math.ceil(len(x) / hop)), NBINS), np.float32)
    FB = None
    for nfft, k0, k1 in ((n_lo, 0, ks), (n_hi, ks, NBINS)):
        w = ssig.get_window('hann', nfft, fftbins=True).astype(np.float32); norm = (w.sum() / 2.0) ** 2
        lo, hi = _logmap(nfft, sr, k0, k1); fr = _frames(x, nfft, hop)
        if nfft == n_hi and want_flux:
            nbf = 12 * 8 + 1; fcs = 60.0 * 2.0 ** (np.arange(nbf + 1) / 12.0 - 1.0 / 24.0) / (sr / nfft)      # 60 Hz .. 15.4 kHz, a semitone each
            FB = np.zeros((fr.shape[0], nbf), np.float32)
        for i in range(0, fr.shape[0], chunk):
            X = sfft.rfft(fr[i:i + chunk] * w, axis=1, workers=workers)
            P = (X.real ** 2 + X.imag ** 2) / norm
            S[i:i + chunk, k0:k1] = _integrate(P, lo, hi)
            if nfft == n_hi and want_flux: FB[i:i + chunk] = np.sqrt(np.maximum(_integrate(P, fcs[:-1], fcs[1:]), 0.0))
    return S, FB

def stft_mag(x, nfft=4096, hop=480, sr=SR, chunk=256, workers=4):
    """Plain magnitude spectrogram (frames, nfft/2+1) float32, frames centred at t * hop; a full-scale sine reads 1.0 in its bin."""
    x = np.asarray(x, np.float32); w = ssig.get_window('hann', nfft, fftbins=True).astype(np.float32); fr = _frames(x, nfft, hop)
    M = np.zeros((fr.shape[0], nfft // 2 + 1), np.float32)
    for i in range(0, fr.shape[0], chunk):
        M[i:i + chunk] = np.abs(sfft.rfft(fr[i:i + chunk] * w, axis=1, workers=workers)) / (w.sum() / 2.0)
    return M

def centroid(S, kmin=None):
    """Brightness: the power-weighted mean frequency (Hz) of each frame of a logspec, from 60 Hz up."""
    k0 = int(freq_bin(60.0)) if kmin is None else kmin; f = bin_freq(np.arange(k0, S.shape[1])); P = S[:, k0:].astype(np.float64)
    return (P * f).sum(axis=1) / np.maximum(P.sum(axis=1), 1e-20)

# ------------------------------------------------------------------------------------------------------------------ pitch, key
KK_MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
KK_MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])

def tuning_of(S, f1=110.0, f2=1760.0):
    """How far the recording stands from A = 440 Hz, in cents (-50 .. +50), from where the energy of the strongest partials lies inside a semitone."""
    k0, k1 = int(freq_bin(f1)), int(freq_bin(f2)); M = np.sqrt(S[:, k0:k1].astype(np.float64))
    thr = np.percentile(M, 99.0) * 0.25; pk = (M[:, 1:-1] > M[:, :-2]) & (M[:, 1:-1] >= M[:, 2:]) & (M[:, 1:-1] > thr)
    ti, ki = np.nonzero(pk); ki = ki + 1
    if len(ki) < 50: return 0.0
    a, b, c = M[ti, ki - 1], M[ti, ki], M[ti, ki + 1]; d = 0.5 * (a - c) / np.minimum(a - 2 * b + c, -1e-12)          # parabolic offset in bins
    pos = (k0 + ki + d) * (1200.0 / BPO); dev = (pos + 50.0) % 100.0 - 50.0                                              # cents from the nearest semitone of A = 440
    ang = dev / 100.0 * 2 * math.pi; wgt = b
    return float(math.atan2((wgt * np.sin(ang)).sum(), (wgt * np.cos(ang)).sum()) / (2 * math.pi) * 100.0)

def chroma(S, tuning=0.0, f1=65.0, f2=2100.0, power=0.5):
    """Pitch-class energy (frames, 12), C first: the magnitudes (power ** `power`) of the log bins between f1 and f2, each given to the semitone it lies
    in (triangular weights a semitone wide, moved by the recording's tuning)."""
    k = np.arange(S.shape[1]); m = bin_midi(k) - tuning / 100.0; ok = (bin_freq(k) >= f1) & (bin_freq(k) <= f2)
    W = np.zeros((S.shape[1], 12))
    near = np.round(m); wt = np.maximum(0.0, 1.0 - np.abs(m - near) * 2.0) + 0.25      # a bin on the semitone counts 1.25, half way between 0.25
    for j in np.nonzero(ok)[0]: W[j, int(near[j]) % 12] = wt[j]
    return (np.power(np.maximum(S, 0.0), power).astype(np.float64) @ W).astype(np.float32)

def key_of(c):
    """The key a chroma vector (12, C first) fits best: (name, correlation, second name, second correlation, all 24 correlations: 12 major then 12 minor)."""
    c = np.asarray(c, np.float64); r = np.zeros(24)
    if c.std() < 1e-12: return ('-', 0.0, '-', 0.0, r)
    for i in range(12):
        r[i] = np.corrcoef(c, np.roll(KK_MAJ, i))[0, 1]; r[12 + i] = np.corrcoef(c, np.roll(KK_MIN, i))[0, 1]
    o = np.argsort(-r); nm = lambda i: NOTE[i % 12] + ('' if i < 12 else 'm')
    return (nm(o[0]), float(r[o[0]]), nm(o[1]), float(r[o[1]]), r)

HARM = [(h, int(round(BPO * math.log2(h)))) for h in range(1, 9)]

def salience(S, f1=98.0, f2=2100.0, decay=0.8):
    """Harmonic summation on the log axis: for each frame and each candidate pitch between f1 and f2 (a log bin), the sum of the magnitudes at its first
    eight harmonics, the h-th weighted decay^(h-1). Returns (sal (frames, nk), k0): sal[:, j] is the pitch of log bin k0 + j."""
    k0, k1 = int(freq_bin(f1)), int(freq_bin(f2)); M = np.sqrt(np.maximum(S, 0.0)); out = np.zeros((S.shape[0], k1 - k0), np.float32)
    for h, off in HARM:
        a, b = k0 + off, k1 + off
        if a >= S.shape[1]: break
        b2 = min(b, S.shape[1]); out[:, :b2 - a] += (decay ** (h - 1)) * M[:, a:b2]
    return out, k0

def melody(sal, k0, jump=0.35):
    """The most salient pitch of each frame with a cost for leaping (a Viterbi path over the salience): (midi (frames,), strength (frames,) 0..1).
    The cost of a leap of d bins is jump * |d| / BPO (the frame's top salience is 1): a line is followed through a louder accompaniment note only
    if it is close. The maximum over all predecessors is two running maxima along pitch (from below, from above), not a K x K table."""
    T, K = sal.shape; mx = sal.max(axis=1) + 1e-9; nrm = (sal / mx[:, None]).astype(np.float64)
    c = jump / BPO; ramp = c * np.arange(K); back = np.zeros((T, K), np.int16); score = nrm[0].copy()
    for t in range(1, T):
        # best[j] = max_i (score[i] - c |i - j|): from below max_i<=j (score[i] + c i) - c j ; from above max_i>=j (score[i] - c i) + c j
        up = score + ramp; iu = np.maximum.accumulate(np.where(up >= np.maximum.accumulate(up), np.arange(K), 0))
        up_m = np.maximum.accumulate(up) - ramp
        dn = (score - ramp)[::-1]; idn = np.maximum.accumulate(np.where(dn >= np.maximum.accumulate(dn), np.arange(K), 0)); dn_m = np.maximum.accumulate(dn)[::-1] + ramp
        idn = (K - 1 - idn)[::-1]
        take_up = up_m >= dn_m
        back[t] = np.where(take_up, iu, idn); score = np.where(take_up, up_m, dn_m) + nrm[t]
    path = np.zeros(T, np.int64); path[-1] = int(np.argmax(score))
    for t in range(T - 1, 0, -1): path[t - 1] = back[t, path[t]]
    # strength: 0 where the frame is 30 dB under the recording's loud frames (silence), else how near the path is to the frame's own top
    loud = mx >= 0.03 * (np.percentile(mx, 99) + 1e-9)
    return bin_midi(k0 + path), np.where(loud, sal[np.arange(T), path] / mx, 0.0).clip(0, 1)

# ------------------------------------------------------------------------------------------------------------------ time
def onset_env(FB, fps=100.0, lag=3):
    """Spectral flux: the summed rise of the log magnitude in semitone bands over `lag` frames, less its own running mean, never below zero. (frames,)"""
    L = np.log1p(1000.0 * FB.astype(np.float64)); d = np.zeros(L.shape[0])
    d[lag:] = np.maximum(L[lag:] - L[:-lag], 0.0).sum(axis=1)
    w = int(fps * 0.6) | 1; m = np.convolve(d, np.ones(w) / w, mode='same')
    return np.maximum(d - m, 0.0).astype(np.float32)

def tempogram(o, fps=100.0, win=10.0, hop=1.0, bpm=(30.0, 240.0), nb=120):
    """Autocorrelation of the onset envelope in windows: (G (windows, nb) 0..1, the nb tempi in BPM (log spaced), the windows' centre times)."""
    W = int(win * fps); H = int(hop * fps); tempi = bpm[0] * (bpm[1] / bpm[0]) ** (np.arange(nb) / (nb - 1.0)); lags = 60.0 * fps / tempi
    cent = np.arange(W // 2, max(W // 2 + 1, len(o) - W // 2), H); G = np.zeros((len(cent), nb), np.float32); hw = np.hanning(W)
    for i, c in enumerate(cent):
        seg = o[c - W // 2:c - W // 2 + W].astype(np.float64)
        if len(seg) < W or seg.std() < 1e-9: continue
        seg = (seg - seg.mean()) * hw; ac = ssig.correlate(seg, seg, mode='full', method='fft')[W - 1:]; ac = ac / (ac[0] + 1e-12)
        G[i] = np.interp(lags, np.arange(len(ac)), ac)
    return np.maximum(G, 0.0), tempi, cent / fps

def tempo_of(G, tempi, centre=90.0, width=1.0):
    """One tempo for a stretch: the peak of the mean tempogram under a prior that is a bell in log tempo round `centre` BPM, `width` octaves wide.
    Returns (bpm, clarity 0..1: the mean autocorrelation at that tempo)."""
    m = G.mean(axis=0); pr = np.exp(-0.5 * (np.log2(tempi / centre) / width) ** 2); i = int(np.argmax(m * pr))
    return float(tempi[i]), float(m[i])

def beats(o, bpm, fps=100.0, tight=100.0):
    """Ellis's dynamic programming beat tracker: the beat times (s) that best follow the onset envelope at about `bpm`."""
    per = 60.0 * fps / bpm; n = len(o); o = o.astype(np.float64) / (o.std() + 1e-9)
    lo, hi = int(round(per * 0.5)), int(round(per * 2.0)); pr = np.arange(-hi, -lo + 1); pen = -tight * np.log(-pr / per) ** 2
    C = o.copy(); B = np.full(n, -1, np.int64)
    for t in range(hi, n):
        sc = C[t + pr] + pen; j = int(np.argmax(sc)); C[t] = o[t] + sc[j]; B[t] = t + pr[j]
    t = int(np.argmax(C[-int(per) - 1:]) + n - int(per) - 1); out = [t]
    while B[t] >= 0: t = int(B[t]); out.append(t)
    return np.array(out[::-1]) / fps

def novelty(F, kern=24):
    """Where the texture changes: Foote's checkerboard kernel (2 * kern frames across, Gaussian tapered) run along the diagonal of the cosine
    self-similarity of the feature rows F (frames, d). Returns (frames,) >= 0."""
    X = F - F.mean(axis=0); X = X / (X.std(axis=0) + 1e-9); X = X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-9)
    n = X.shape[0]; g = np.exp(-0.5 * (np.arange(-kern, kern) + 0.5) ** 2 / (0.5 * kern) ** 2); sgn = np.sign(np.arange(-kern, kern) + 0.5)
    Kc = np.outer(g * sgn, g * sgn); out = np.zeros(n)
    Xp = np.concatenate([np.repeat(X[:1], kern, axis=0), X, np.repeat(X[-1:], kern, axis=0)])
    for i in range(n):
        seg = Xp[i:i + 2 * kern]; out[i] = float((seg @ seg.T * Kc).sum())
    return np.maximum(out, 0.0)

def pick_peaks(v, min_dist, thr):
    """Indices of local maxima of v that are at least thr and at least min_dist apart (the larger wins)."""
    idx = [i for i in range(1, len(v) - 1) if v[i] >= thr and v[i] > v[i - 1] and v[i] >= v[i + 1]]
    idx.sort(key=lambda i: -v[i]); keep = []
    for i in idx:
        if all(abs(i - j) >= min_dist for j in keep): keep.append(i)
    return sorted(keep)
