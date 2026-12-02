#!/usr/bin/env python3
# sc_dsp.py: the score's own signal tools. numpy and scipy.fft only; nothing is imported from tools/sound, so that a change
# there cannot move a note here. Everything random is seeded by name: the same call always gives the same samples.
import math, hashlib, wave
import numpy as np
try:
    from scipy import fft as _f
    rfft, irfft, next_fast_len = _f.rfft, _f.irfft, _f.next_fast_len
except ImportError:                                   # numpy's FFT gives the same numbers, more slowly
    rfft, irfft = np.fft.rfft, np.fft.irfft
    def next_fast_len(n):
        m = 1
        while m < n: m *= 2
        return m

SR = 48000

def rng_for(name):
    """A random generator that depends on nothing but its name."""
    return np.random.default_rng(int.from_bytes(hashlib.sha256(name.encode()).digest()[:8], 'little'))

def db(x): return 10.0 ** (np.asarray(x, dtype=np.float64) / 20.0)
def to_db(x): return 20.0 * np.log10(np.maximum(np.abs(x), 1e-12))
def rms(x): return float(np.sqrt(np.mean(np.square(x, dtype=np.float64)))) if np.size(x) else 0.0
def smoothstep(x): x = np.clip(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x)
def bell(f, f0, q): return 1.0 / (1.0 + ((f / f0 - f0 / np.maximum(f, 1e-6)) * q) ** 2)
def lp(f, fc, order=2): return 1.0 / np.sqrt(1.0 + (f / fc) ** (2 * order))
def hp(f, fc, order=2): return 1.0 / np.sqrt(1.0 + (fc / np.maximum(f, 1e-6)) ** (2 * order))

def pan_gains(p):
    """Constant-power pan, p in -1 (left) .. +1 (right)."""
    a = (float(np.clip(p, -1.0, 1.0)) + 1.0) * math.pi / 4.0
    return math.cos(a), math.sin(a)

def smooth_noise(n, rng, f_lo, f_hi, sr):
    """Band-limited noise of n samples at rate sr, unit RMS: the slow unevenness of a hand or a bow."""
    nf = next_fast_len(max(16, n)); X = rfft(rng.standard_normal(nf)); f = np.fft.rfftfreq(nf, 1.0 / sr)
    X *= (f >= f_lo) & (f <= f_hi)
    y = irfft(X, nf)[:n]; r = np.sqrt(np.mean(y * y))
    return y / r if r > 0 else y

def shaped_noise(n, rng, mag, sr=SR):
    """White noise of n samples through a zero-phase magnitude filter mag(f); not normalised."""
    nf = next_fast_len(max(16, n)); X = rfft(rng.standard_normal(nf)); f = np.fft.rfftfreq(nf, 1.0 / sr)
    return irfft(X * mag(f), nf)[:n]

def fft_filter(x, mag, sr=SR):
    """Zero-phase filtering of x (n,) or (n, 2) by the magnitude curve mag(f)."""
    x = np.asarray(x, np.float64); n = x.shape[0]; pad = int(0.1 * sr); nf = next_fast_len(n + 2 * pad)
    H = mag(np.fft.rfftfreq(nf, 1.0 / sr))
    if x.ndim == 1: return irfft(rfft(x, nf) * H, nf)[:n]
    return np.stack([irfft(rfft(x[:, c], nf) * H, nf)[:n] for c in range(x.shape[1])], axis=1)

def minphase_ir(mag, n_out=7200, nfft=32768, sr=SR):
    """The minimum-phase impulse response whose magnitude is mag(f): a body, a soundboard, a reed's formants.
    (Real cepstrum folded on to positive time.) Minimum phase puts the ringing of every resonance AFTER the sound, as a
    real body does; a zero-phase filter would ring before it."""
    f = np.fft.rfftfreq(nfft, 1.0 / sr); H = np.maximum(np.asarray(mag(f), np.float64), 1e-5)
    cep = irfft(np.log(H), nfft); w = np.zeros(nfft); w[0] = 1.0; w[1:nfft // 2] = 2.0; w[nfft // 2] = 1.0
    h = irfft(np.exp(rfft(cep * w, nfft)), nfft)[:n_out].copy()
    m = n_out // 8; h[-m:] *= 0.5 + 0.5 * np.cos(np.linspace(0.0, math.pi, m))
    return h

def conv(x, h):
    """Full convolution of x (n,) or (n, 2) with h (m,) or (m, 2): length n + m - 1. A mono h acts on each channel;
    a stereo h takes the left of x through its left and the right through its right."""
    x = np.asarray(x, np.float64); h = np.asarray(h, np.float64); n, m = x.shape[0], h.shape[0]; L = n + m - 1; nf = next_fast_len(L)
    if x.ndim == 1 and h.ndim == 1: return irfft(rfft(x, nf) * rfft(h, nf), nf)[:L]
    if x.ndim == 1: x = np.stack([x, x], axis=1)
    out = np.empty((L, 2))
    for c in range(2):
        hc = h if h.ndim == 1 else h[:, c]
        out[:, c] = irfft(rfft(x[:, c], nf) * rfft(hc, nf), nf)[:L]
    return out

def reverb(x, ir, cross=0.25):
    """x (n, 2) through a stereo room ir (m, 2): (n + m - 1, 2). `cross` lets each side into the other's room."""
    x = np.asarray(x, np.float64); n, m = x.shape[0], ir.shape[0]; L = n + m - 1; nf = next_fast_len(L)
    XL, XR = rfft(x[:, 0], nf), rfft(x[:, 1], nf); a, b = 1.0 - cross, cross
    return np.stack([irfft((a * XL + b * XR) * rfft(ir[:, 0], nf), nf)[:L], irfft((b * XL + a * XR) * rfft(ir[:, 1], nf), nf)[:L]], axis=1)

# ----------------------------------------------------------------------------------------------------------------- rooms
def _decay_noise(n, rng, rt, sr=SR):
    """White noise whose octave bands each die away at their own reverberation time. rt: [(centre Hz, RT60 s), ...]."""
    X = rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1.0 / sr)
    lf = np.log2(np.maximum(f, 1e-3)); lc = np.log2([b[0] for b in rt]); t = np.arange(n) / sr; out = np.zeros(n); eye = np.eye(len(rt))
    for i, (_, r) in enumerate(rt):
        out += irfft(X * np.interp(lf, lc, eye[i]), n) * np.exp(-6.9078 * t / r)
    return out

_IR = {}
ROOM_RT = [(63, 0.60), (125, 0.55), (250, 0.50), (500, 0.45), (1000, 0.42), (2000, 0.38), (4000, 0.32), (8000, 0.24)]
HALL_RT = [(63, 3.3), (125, 3.2), (250, 3.0), (500, 2.8), (1000, 2.6), (2000, 2.2), (4000, 1.6), (8000, 1.0)]
SYMP_RT = [(63, 6.0), (125, 7.0), (250, 6.5), (500, 5.5), (1000, 4.2), (2000, 2.8), (4000, 1.5), (8000, 0.8)]

def ir_room():
    """The quiet room the piano stands in, heard from close: a dozen early reflections between 4 and 40 ms (each a little duller
    and more smeared than the one before, the first 14 dB under the direct sound) and a diffuse tail of 0.45 s. (m, 2), in units
    where the direct sound is 1.0: all of it together is 13 dB under the direct sound, as close microphones have it."""
    if 'room' in _IR: return _IR['room']
    rng = rng_for('ir:room'); n = int(0.9 * SR); t = np.arange(n) / SR; ir = np.zeros((n, 2))
    for k in range(14):
        ms = 4.0 + 36.0 * ((k + rng.uniform(0.1, 0.9)) / 14.0) ** 1.4; g = 0.20 * (4.0 / ms) ** 0.9 * rng.choice([-1.0, 1.0]); gl, gr = pan_gains(rng.uniform(-0.8, 0.8))
        i = int(ms * 1e-3 * SR); Lb = 6 + 3 * k; w = np.exp(-np.arange(Lb) / (Lb / 3.0)); b = rng.standard_normal(Lb) * w; b[0] = 2.5; b /= np.sqrt(np.sum(b * b))
        ir[i:i + Lb, 0] += g * gl * b; ir[i:i + Lb, 1] += g * gr * b
    ir = fft_filter(ir, lambda f: lp(f, 6500.0, 1))
    tail = np.stack([_decay_noise(n, rng, ROOM_RT) for _ in range(2)], axis=1) * smoothstep((t - 0.008) / 0.03)[:, None]
    tail *= 0.20 / np.sqrt(np.sum(tail[:, 0] ** 2))
    out = fft_filter(ir + tail, lambda f: hp(f, 45.0, 2) * lp(f, 12000.0, 1)); out *= (1.0 - smoothstep((t - 0.75) / 0.15))[:, None]
    _IR['room'] = out
    return out

def ir_hall(length=5.0, tag='ir:hall'):
    """A long, dark, smooth hall for the strings and for the piano's far tail: 22 ms before anything comes back, a slow build over
    70 ms, then 2.8 s at 500 Hz falling to 1.0 s at 8 kHz. (m, 2), each channel unit energy.
    tag: which draw of it (the same hall, another roll of the dice: the same level and the same times, another fine structure)."""
    key = ('hall', length, tag)
    if key in _IR: return _IR[key]
    rng = rng_for(tag); n = int(length * SR); t = np.arange(n) / SR
    ir = np.stack([_decay_noise(n, rng, HALL_RT) for _ in range(2)], axis=1)
    ir *= (smoothstep((t - 0.022) / 0.07) * (1.0 - smoothstep((t - (length - 0.5)) / 0.5)))[:, None]
    ir = fft_filter(ir, lambda f: hp(f, 40.0, 2) * lp(f, 7000.0, 1))
    ir /= np.sqrt(np.sum(ir ** 2, axis=0, keepdims=True))
    _IR[key] = ir
    return ir

def ir_symp(length=6.0):
    """What the rest of the piano does while the pedal is down: every undamped string and the soundboard ring with whatever is
    played. A long, low, dark decay (7 s at 125 Hz, 1.5 s at 4 kHz) that comes up over 40 ms. (m, 2), unit energy."""
    key = ('symp', length)
    if key in _IR: return _IR[key]
    rng = rng_for('ir:symp'); n = int(length * SR); t = np.arange(n) / SR
    ir = np.stack([_decay_noise(n, rng, SYMP_RT) for _ in range(2)], axis=1)
    ir *= (smoothstep(t / 0.04) * (1.0 - smoothstep((t - (length - 0.6)) / 0.6)))[:, None]
    ir = fft_filter(ir, lambda f: hp(f, 70.0, 2) * lp(f, 3200.0, 2))
    ir /= np.sqrt(np.sum(ir ** 2, axis=0, keepdims=True))
    _IR[key] = ir
    return ir

# ------------------------------------------------------------------------------------------------------------- peaks
def _boxcar(x, w, causal=False):
    """The running mean of x over w samples (the last w if causal, else centred), each end padded with its own last value."""
    xp = np.concatenate([np.full(w, x[0]), x, np.full(w, x[-1])]); c = np.concatenate([[0.0], np.cumsum(xp)]); n = len(x); i = np.arange(n) + w
    if causal: return (c[i + 1] - c[i + 1 - w]) / w
    h = w // 2; return (c[i + h + 1] - c[i - h]) / (2 * h + 1)

def peak_hold(x, ceiling, lookahead=0.005, release=0.06, sr=SR):
    """The gain (n,) that keeps |x| (n, 2) at or under `ceiling` (linear): a look-ahead hold, the two channels as one. It comes
    down over `lookahead` before a peak and lets go over about twice `release` after it; 1.0 wherever nothing is over.
    (Written here, not taken from tools/sound; the shape is that of the build's own limiter, hs_core.limiter_gain.)"""
    from scipy.ndimage import minimum_filter1d
    pk = np.max(np.abs(np.asarray(x, np.float64)), axis=1); req = np.minimum(1.0, ceiling / np.maximum(pk, 1e-12)); n = len(req)
    if n == 0 or float(req.min()) >= 1.0: return np.ones(n)
    W = max(2, int(lookahead * sr)); H = max(2, int(release * sr)); h2 = H // 2
    ahead = minimum_filter1d(req, size=2 * W + 1, mode='constant', cval=1.0)                    # min(req[k-W .. k+W])
    m = minimum_filter1d(req, size=2 * h2 + 1, mode='constant', cval=1.0)                       # min(req[j-h2 .. j+h2]) ...
    behind = np.concatenate([np.ones(h2), m[:n - h2]]) if n > h2 else np.ones(n)                # ... read h2 later: min(req[k-2 h2 .. k])
    g1 = np.minimum(ahead, behind)                                                             # what is needed from H before here to W after
    fast = _boxcar(g1, W, causal=True)                                                         # the mean of the last W of those: at or under req at every sample
    slow = _boxcar(_boxcar(g1, H), H)                                                          # the same dip, eased: a soft release
    return np.minimum(np.minimum(fast, slow), 1.0)

# ------------------------------------------------------------------------------------------------------------- wav files
def write_wav24(path, x, sr=SR):
    """(n,) or (n, ch) float -> 24-bit PCM, with the standard library."""
    x = np.asarray(x)
    if x.ndim == 1: x = x[:, None]
    i = np.clip(np.round(x.astype(np.float64) * 8388607.0), -8388608, 8388607).astype('<i4')
    b = np.ascontiguousarray(i).view(np.uint8).reshape(-1, 4)[:, :3]
    with wave.open(path, 'wb') as w:
        w.setnchannels(x.shape[1]); w.setsampwidth(3); w.setframerate(sr); w.writeframes(b.tobytes())

def read_wav(path):
    """16 or 24-bit PCM -> (float32 (n, ch), sample rate)."""
    with wave.open(path, 'rb') as w:
        ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes(); raw = w.readframes(n)
    if sw == 3:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3)
        i = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int8).astype(np.int32) << 16))
        x = i.astype(np.float32) / 8388608.0
    elif sw == 2: x = np.frombuffer(raw, '<i2').astype(np.float32) / 32768.0
    else: raise ValueError('unsupported sample width %d in %s' % (sw, path))
    return x.reshape(-1, ch), sr

# ---------------------------------------------------------------------------------------------------------------- loudness
# ITU-R BS.1770-4, written out from the recommendation's own 48 kHz coefficients (not taken from tools/sound/hs_core.py, which
# derives its filter another way: the two agree to a hundredth of a LU, see lab/v11/score/CHECK.md).
K_SHELF = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585])
K_HIGH = ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])

def k_energy(x, sr=SR):
    """K-weighted mean square in 100 ms steps, channels summed: (n // 4800,). x: (n,) or (n, ch)."""
    assert sr == 48000
    from scipy.signal import lfilter
    x = np.asarray(x, np.float64)
    if x.ndim == 1: x = x[:, None]
    hop = sr // 10; nh = x.shape[0] // hop; e = np.zeros(nh)
    for c in range(x.shape[1]):
        y = lfilter(K_HIGH[0], K_HIGH[1], lfilter(K_SHELF[0], K_SHELF[1], x[:, c]))[:nh * hop]
        e += np.square(y).reshape(nh, hop).mean(axis=1)
    return e

def lufs(e): return -0.691 + 10.0 * np.log10(np.maximum(e, 1e-20))

def integrated(e):
    """Gated integrated loudness (400 ms blocks, 75 % overlap, gates at -70 LUFS and 10 LU under the ungated mean)."""
    if len(e) < 4: return -120.0
    c = np.concatenate([[0.0], np.cumsum(e)]); blk = (c[4:] - c[:-4]) / 4.0; l = lufs(blk); g = blk[l > -70.0]
    if not len(g): return -120.0
    g2 = blk[(l > -70.0) & (l > lufs(g.mean()) - 10.0)]
    return float(lufs(g2.mean())) if len(g2) else -120.0

def sliding(e, hops):
    """Loudness over a window of `hops` 100 ms steps ENDING at each step (4: momentary, 30: short-term)."""
    c = np.concatenate([[0.0], np.cumsum(e)]); i = np.arange(len(e)) + 1; lo = np.maximum(0, i - hops)
    return lufs((c[i] - c[lo]) / np.maximum(1, i - lo))

def true_peak(x, os=4):
    """Largest absolute value of the band-limited waveform between the samples (4x oversampling by FFT), linear."""
    x = np.asarray(x, np.float64)
    if x.ndim == 1: x = x[:, None]
    pk = 0.0; n = x.shape[0]; nf = next_fast_len(n)
    for c in range(x.shape[1]):
        X = rfft(x[:, c], nf); Y = np.zeros(nf * os // 2 + 1, np.complex128); Y[:len(X)] = X
        pk = max(pk, float(np.max(np.abs(irfft(Y, nf * os)))) * os)
    return pk
