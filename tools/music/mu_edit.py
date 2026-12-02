#!/usr/bin/env python3
# mu_edit.py: the music editor's cutting tools. numpy and scipy only. Nothing random.
#   env_db, valley_before, onset_after   where a note begins and where the gap before it is: the places a cut can go
#   xfade_join                           two stretches of audio joined on a short equal-power cross-fade
#   wsola                                time stretching by a few percent without a change of pitch (waveform-similarity overlap-add)
#   band_gains                           a gain curve of its own for each of a few frequency bands (the split is complementary: equal curves give back the input)
#   ramp, hold_curve                     gain curves from breakpoints
import math
import numpy as np
from scipy import signal as ssig
from scipy import fft as sfft

SR = 48000

def to_db(x): return 20.0 * np.log10(np.maximum(np.abs(x), 1e-12))
def db(x): return 10.0 ** (np.asarray(x, dtype=np.float64) / 20.0)

def env_db(x, lo=150.0, hi=4000.0, win=0.005, sr=SR):
    """Level (dB) of a mono signal in the band lo..hi as a running rms over `win` seconds (zero phase: the filter does not move an attack)."""
    sos = ssig.butter(4, [lo, hi], 'bandpass', fs=sr, output='sos'); y = ssig.sosfiltfilt(sos, np.asarray(x, np.float64)); w = max(1, int(win * sr))
    return to_db(np.sqrt(np.maximum(np.convolve(y * y, np.ones(w) / w, 'same'), 0.0)))

def fine_flux(mono, N=1024, H=120, f1=150.0, f2=6000.0, sr=SR):
    """Onset flux at 400 values a second: the summed rise, over 10 ms, of the log magnitudes of a 21 ms spectrum between f1 and f2."""
    w = np.hanning(N).astype(np.float32); x = np.concatenate([np.zeros(N // 2, np.float32), np.asarray(mono, np.float32), np.zeros(N, np.float32)])
    fr = np.lib.stride_tricks.sliding_window_view(x, N)[::H]; k0, k1 = int(f1 * N / sr), int(f2 * N / sr); out = np.zeros(len(fr)); prev = None
    for i in range(0, len(fr), 8192):
        X = np.log1p(200.0 * np.abs(sfft.rfft(fr[i:i + 8192] * w, axis=1))[:, k0:k1]).astype(np.float64)
        if prev is not None: X = np.concatenate([prev, X])
        d = np.maximum(X[4:] - X[:-4], 0.0).sum(axis=1)
        if prev is None: out[4:4 + len(d)] = d
        else: out[i:i + len(d)] = d
        prev = X[-4:]
    return out

def pulse_offset(flux, tc, period, half=2.0, fps=400.0, side=0):
    """How far (s, within half a period either way) the pulse of the given period lies from the instant tc: the phase of that period in the onset flux.
    side 0: over tc +- half seconds (Hann weighted); side -1: over the `half` seconds BEFORE tc, weighted towards tc (where the notes that are playing as
    a cut is reached fall); side +1: over the `half` seconds AFTER it, weighted towards tc. Also its strength (0..1)."""
    if side == 0: i0, i1 = int((tc - half) * fps), int((tc + half) * fps)
    elif side < 0: i0, i1 = int((tc - half) * fps), int(tc * fps)
    else: i0, i1 = int(tc * fps), int((tc + half) * fps)
    i0 = max(i0, 0); f = flux[i0:i1] - flux[i0:i1].mean(); n = len(f); t = np.arange(i0, i0 + n) / fps
    w = np.hanning(n) if side == 0 else (np.sin(0.5 * np.pi * (np.arange(n) + 0.5) / n) ** 2 if side < 0 else np.cos(0.5 * np.pi * (np.arange(n) + 0.5) / n) ** 2)
    c = np.sum(f * w * np.exp(-2j * np.pi * (t - tc) / period)); return float(-np.angle(c) / (2 * np.pi) * period), float(abs(c) / (np.sum(np.abs(f) * w) + 1e-12))

def attack_near(mono, tp, lo=150.0, hi=4000.0, sr=SR):
    """Round the instant tp (where a note of the pulse is expected to begin): (valley, onset). onset: where the band's 5 ms level rises fastest (over
    15 ms) within 30 ms of tp. valley: the lowest 5 ms level in the 45 ms before that: the gap before the note, where a cut is least heard."""
    a = max(0, int((tp - 0.25) * sr)); b = min(len(mono), int((tp + 0.25) * sr)); e = env_db(mono[a:b], lo, hi, 0.005, sr)
    k = int(0.015 * sr); d = e[k:] - e[:-k]; c = int((tp - a / sr) * sr); w0 = max(0, c - int(0.03 * sr) - k // 2); w1 = min(len(d), c + int(0.03 * sr) - k // 2)
    i = w0 + int(np.argmax(d[w0:w1])); on = i + k // 2; v0 = max(0, on - int(0.045 * sr)); v = v0 + int(np.argmin(e[v0:on + 1]))
    return (a + v) / sr, (a + on) / sr

def rise_point(mono, t, span=0.4, lo=200.0, hi=1500.0, rise=12.0, floor_win=0.25, sr=SR):
    """The instant near t at which the band's 5 ms level first stands `rise` dB over its own median in the quarter second before the search window:
    the first unmistakable sound of an entry after a quiet stretch."""
    a = max(0, int((t - span - floor_win) * sr)); b = min(len(mono), int((t + span) * sr)); e = env_db(mono[a:b], lo, hi, 0.005, sr); k0 = int(floor_win * sr)
    base = float(np.median(e[:k0])); idx = np.nonzero(e[k0:] > base + rise)[0]
    return ((a + k0 + int(idx[0])) / sr if len(idx) else None), base

def fall_point(mono, t0, t1, hold=(0.0, 1.5), drop=3.0, lo=150.0, hi=4000.0, sr=SR):
    """A held sound is let go: the first instant after t1 - 0.5 at which the band's 20 ms level is `drop` dB under its median over [t0 + hold[0], t0 + hold[1]]."""
    a = int(t0 * sr); b = min(len(mono), int((t1 + 3.0) * sr)); e = env_db(mono[a:b], lo, hi, 0.02, sr)
    ref = float(np.median(e[int(hold[0] * sr):int(hold[1] * sr)])); s = int((t1 - 0.5 - t0) * sr); idx = np.nonzero(e[s:] < ref - drop)[0]
    return ((a + s + int(idx[0])) / sr if len(idx) else None), ref

def cos_in(n): return 0.5 - 0.5 * np.cos(np.pi * (np.arange(n) + 0.5) / n)
def eq_in(n): return np.sin(0.5 * np.pi * (np.arange(n) + 0.5) / n)            # equal power: in^2 + out^2 = 1
def eq_out(n): return np.cos(0.5 * np.pi * (np.arange(n) + 0.5) / n)

def xfade_join(a, b, n):
    """a then b, the last n samples of a cross-faded (equal power) with the first n of b. Both (m, ch). The result is len(a) + len(b) - n long."""
    n = int(min(n, len(a), len(b)))
    if n <= 0: return np.concatenate([a, b])
    out = np.concatenate([a[:-n], a[-n:] * eq_out(n)[:, None] + b[:n] * eq_in(n)[:, None], b[n:]])
    return out

def _ncc_scan(mp, a, b, tgt):
    """How like tgt (m samples) the stretch mp[p:p + m] is, for every p from a to b (inclusive): normalised cross-correlation, 1 = the same waveform."""
    m = len(tgt); seg = mp[a:b + m]; num = ssig.correlate(seg, tgt, mode='valid', method='fft')
    c2 = np.concatenate([[0.0], np.cumsum(seg * seg)]); den = np.sqrt(np.maximum(c2[m:] - c2[:-m], 1e-12) * max(float((tgt * tgt).sum()), 1e-12))
    return num / den

def wsola(x, i0, i1, out_len, frame=2048, tol=480, lam=0.12, aim=6, close=None):
    """The stretch x[i0:i1] of x (n, ch) made out_len samples long at the same pitch: waveform-similarity overlap-add. Frames of `frame` samples, half
    overlapped (Hann: the windows sum to one), are taken from the input at positions that advance, on average, (i1 - i0) / out_len times as fast as they
    are laid down; each is taken where, within +-tol samples of its ideal position, it best continues the frame before it (normalised cross-correlation
    on the mid signal, less lam * (distance from the ideal position / tol)^2: the natural continuation is kept until a good place to step turns up, and
    no later than the tolerance allows).
    BOTH ENDS ARE THE RECORDING ITSELF, AND THE RESULT SAYS WHERE ITS END IS (round 3). The result begins exactly as x[i0:] does. Its last two frames
    run on from the one before them, so its end is one unbroken piece of the recording too, sample for sample: the recording up to info['end'], which
    lies near i1 and IS NOT i1. WHAT FOLLOWS THE STRETCH MUST BE TAKEN FROM x[info['end']:], never from x[i1:]. (Round 2's callers laid x[i1:] against the
    stretcher's end, which lay "within 60 samples" of it: the waveform stepped in one sample there, 0.30 of full scale at the fall in the cut r2k: the
    second measurer's finding 1.) No step is forced to bring the end on to i1 (a forced step is taken wherever it must be, like or unlike: tried, and its
    two halves correlated 0.2 to 0.7 where the stretcher's own steps correlate 0.8 to 0.96). Instead the stretch is AIMED: made up to `aim` times, each
    time towards i1 less the distance by which the last try's end missed it, and the try whose end lies nearest i1 is the result (it stops at half a
    millisecond). Every step in the result is one the stretcher chose because the waveform continues there. If no try ends within 5 ms, one more is made
    whose tolerance closes over its last frames (`close` samples a frame; so is every try when `close` is given).
    Returns (y (out_len, ch), info): end (the index in x of the sample that follows the result's last), end_err_ms (end - i1), tries, exact_ms (how much
    of the result's head and tail is the recording to the bit), the number of splices (frames not taken where the last one ran on), the largest step and
    the largest distance from the ideal position in ms, and how like a continuation its steps are (the correlations' median and least)."""
    x = np.asarray(x, np.float32); n = x.shape[0]; i0 = int(i0); i1 = int(i1); out_len = int(out_len)
    if out_len == i1 - i0: return x[i0:i1].copy(), dict(splices=0, max_step_ms=0.0, max_err_ms=0.0, ratio=1.0, end=i1, end_err_ms=0.0, tries=0)
    N = int(frame); H = N // 2; w = ssig.get_window('hann', N, fftbins=True).astype(np.float32); mid = x.mean(axis=1).astype(np.float64)
    nfr = int(math.ceil(out_len / H)) + 1; K = nfr - 1
    off = N + tol + 8; padz = np.zeros((off, x.shape[1]), np.float32)
    xp = np.concatenate([padz, x, padz]); mp = np.concatenate([np.zeros(off), mid, np.zeros(off)])
    lim = lambda q: int(min(max(q, -off), n + off - N))
    def path(target, close):
        """The frames' positions for a stretch aimed at `target`: (Q, how like a continuation each step is, the largest distance from the ideal line, the frame of the last step, where the result ends)."""
        rate = (target - i0) / float(out_len); Q = np.zeros(nfr, np.int64); own = []; max_err = 0.0
        for k in range(nfr):
            ideal = i0 + (k * H - H) * rate if k else float(i0 - H)         # frame k covers the output u = k*H - H .. k*H - H + N, and output u comes from input i0 + u * rate (frame 0: so that frame 1 runs on from it at i0)
            tl = int(min(tol, 60 * k, (close * (K - 1 - k)) if close else tol)) if k < K - 1 else 0      # the tolerance opens from nothing (the start is exact); the last two frames are not searched
            if k == 0: q = lim(int(round(ideal)))
            elif tl <= 0: q = lim(int(Q[k - 1]) + H)                        # they run on from the frame before them: the end of the result is one unbroken piece of the recording
            else:
                nat = int(Q[k - 1]) + H; lo = lim(int(round(ideal)) - tl); hi = lim(int(round(ideal)) + tl)
                s = _ncc_scan(mp, off + lo, off + hi, mp[off + nat:off + nat + H])        # against what would come next if nothing were stretched
                pos = np.arange(lo, hi + 1); score = s - lam * ((pos - ideal) / float(tl)) ** 2
                if lo <= nat <= hi: score[nat - lo] = 1.0 - lam * ((nat - ideal) / float(tl)) ** 2 + 1e-6      # the natural continuation is a perfect match by definition
                b = int(np.argmax(score)); q = int(pos[b])
                if q != nat: own.append(float(s[b]))
            Q[k] = q; max_err = max(max_err, abs(q - ideal))
        g = next((k for k in range(K, 0, -1) if Q[k] != Q[k - 1] + H), 0)   # frames g .. K lie on one line of the recording: output u comes from input Q[g] + u - (g - 1) * H
        return Q, own, max_err, g, int(Q[g]) + out_len - (g - 1) * H
    best = None; target = i1; tries = 0
    for it in range(max(1, int(aim))):
        r = path(target, close); err = r[4] - i1; tries += 1
        if best is None or abs(err) < abs(best[0]): best = (err, r)
        if abs(err) <= SR // 2000: break
        target -= err
    if abs(best[0]) > 0.005 * SR and not close:
        r = path(i1, 240); tries += 1
        if abs(r[4] - i1) < abs(best[0]): best = (r[4] - i1, r)
    Q, own, max_err, g, end = best[1]
    y = np.zeros((nfr * H + N, x.shape[1]), np.float32)
    for k in range(nfr): y[k * H:k * H + N] += xp[off + int(Q[k]):off + int(Q[k]) + N] * w[:, None]
    out = y[H:H + out_len].copy(); steps = np.abs(np.diff(Q) - H)
    # where the frames that make a sample all lie on one line of the recording, the sum of their windows is one and the output IS the recording. Written so, to the bit
    f = next((k for k in range(1, nfr) if Q[k] != Q[k - 1] + H), nfr); u_a = max(0, min(out_len, (f - 1) * H)); out[:u_a] = xp[off + i0:off + i0 + u_a]
    u_b = max(u_a, min(out_len, g * H))
    if u_b < out_len and end - (out_len - u_b) >= -off and end <= n + off: out[u_b:] = xp[off + end - (out_len - u_b):off + end]
    return out, dict(splices=int(np.sum(steps > 0)), max_step_ms=round(1000.0 * float(steps.max()) / SR, 2), max_err_ms=round(1000.0 * max_err / SR, 2), ratio=round(out_len / float(i1 - i0), 6),
                     end=end, end_err_ms=round(1000.0 * (end - i1) / SR, 3), tries=tries, exact_ms=[round(1000.0 * u_a / SR, 1), round(1000.0 * (out_len - u_b) / SR, 1)],
                     steps_ncc=([round(float(np.median(own)), 3), round(float(min(own)), 3)] if own else None))

def curve(points, n, sr=SR, shape='cos'):
    """A gain curve of n samples from breakpoints [(time s, value)], eased (raised cosine) between them, held before the first and after the last."""
    pts = sorted(points); t = np.arange(n) / float(sr); out = np.full(n, float(pts[0][1]))
    for (ta, va), (tb, vb) in zip(pts[:-1], pts[1:]):
        m = (t >= ta) & (t < tb)
        if tb > ta and m.any():
            u = (t[m] - ta) / (tb - ta); u = 0.5 - 0.5 * np.cos(np.pi * u) if shape == 'cos' else u
            out[m] = va + (vb - va) * u
    out[t >= pts[-1][0]] = pts[-1][1]
    return out

def band_split(x, edges, sr=SR, order=4):
    """x (n, ch) -> a list of len(edges) + 1 signals that add up to x exactly: zero-phase Butterworth-shaped magnitudes in the frequency domain
    (squared responses, so that neighbours cross at -6 dB and sum to one)."""
    x = np.asarray(x, np.float32); n = x.shape[0]; padn = int(0.25 * sr); nf = sfft.next_fast_len(n + 2 * padn); f = np.fft.rfftfreq(nf, 1.0 / sr)
    lows = [1.0 / (1.0 + (f / fc) ** (2 * order)) for fc in edges]         # low-pass power responses, each from 1 down to 0
    masks = []; prev = np.zeros_like(f)
    for lp in lows: masks.append(lp - prev); prev = lp
    masks.append(1.0 - prev)
    xp = np.concatenate([np.zeros((padn, x.shape[1]), np.float32), x, np.zeros((nf - n - padn, x.shape[1]), np.float32)])
    X = sfft.rfft(xp, axis=0)
    return [sfft.irfft(X * m[:, None], nf, axis=0)[padn:padn + n].astype(np.float32) for m in masks]

def band_gains(x, edges, gains, sr=SR):
    """x through band_split(edges), each band times its own gain curve (n,), summed."""
    bands = band_split(x, edges, sr); out = np.zeros_like(bands[0])
    for b, g in zip(bands, gains): out += b * np.asarray(g, np.float32)[:, None]
    return out
