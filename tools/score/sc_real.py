#!/usr/bin/env python3
# sc_real.py: how ONE note is read: a real one out of a recording, or a computed one out of sc_inst.py, by the very same lines.
#
# The brief allows computed instruments "if you can make it stand beside a sample by measurement (attack, decay, inharmonicity,
# body)". There is no sample library here (no download without the owner's own word). What there is: the owner's own recordings on
# this Mac, in which single real notes can be found (lab/v11/score/work/r2/realnotes.py decodes them where they lie and writes
# only numbers: lab/v11/score/real_notes.json). This file is the measuring itself, so that tools/score/check_score.py can read the
# COMPUTED note with exactly what read the real one, and lay the two rows side by side (lab/v11/score/CHECK.md, section C).
#
#   a struck note   measure_note(): the series its partials lie on (f0, and the stiffness B fitted to them: f_k = k f0 sqrt(1 + B k^2)),
#                   how much of the sound lies on that one series, the partials' levels, how fast the tone comes up (10 to 90 %
#                   of its peak), how far its fundamental has fallen after a second and how fast it goes on falling, the tick of
#                   the action (5 to 14 kHz in the first 15 ms against the note)
#   a held note     held_note(): the mean pitch of one of its lines, its vibrato (how many times a second, how many cents either
#                   side), how the bow or the breath comes in (10 to 90 %), how even the level is; harmonics(): its harmonics' levels
# A recording is a mix, through a room and an MP3 encoder: what it shows of one note is less than a sample would show, and each
# figure says what it was read from. Signals are (n,) or (n, 2); for two channels powers are added, never the waveforms (a room's
# tail is not the same left and right, and a mono sum of it cancels at times that neither ear hears).
import math
import numpy as np
from sc_dsp import SR, rms, to_db, next_fast_len

def _ch(x):
    x = np.asarray(x, np.float64)
    return x[:, None] if x.ndim == 1 else x

def spectrum(seg, nf=1 << 19):
    """Power spectrum of seg (Hann window, zero-padded to nf), the channels' powers added: (Hz, power)."""
    seg = _ch(seg); w = np.hanning(len(seg)); P = np.zeros(nf // 2 + 1)
    for c in range(seg.shape[1]): P += np.abs(np.fft.rfft(seg[:, c] * w, nf)) ** 2
    return np.fft.rfftfreq(nf, 1.0 / SR), P

def peak_near(fr, P, f, tol):
    """The spectral peak within f (1 +/- tol): (Hz by a parabola through its top, power) or None where the largest value lies on the edge."""
    lo, hi = np.searchsorted(fr, [f * (1 - tol), f * (1 + tol)])
    if hi - lo < 3: return None
    i = lo + int(np.argmax(P[lo:hi]))
    if i <= lo or i >= hi - 1: return None
    a, b, c = np.log(P[i - 1:i + 2] + 1e-300); df = 0.5 * (a - c) / (a - 2 * b + c)
    return fr[i] + df * (fr[1] - fr[0]), float(P[i])

def analyse(seg, fmin=60.0, fmax=1400.0, B_max=6e-3, given=None):
    """One note (from just after its onset): f0, the partials found, the stiffness B fitted to them, and how much of the sound
    between 50 and 10000 Hz lies on that one series. given: (Hz, power) to read instead of seg's own spectrum."""
    fr, P = given if given is not None else spectrum(seg); band = (fr > 50) & (fr < 10000); tot = float(P[band].sum()); top = float(P[band].max())
    if tot <= 0: return None
    lo, hi = np.searchsorted(fr, [fmin * 0.9, 6000.0]); Pm = P[lo:hi]; loc = np.flatnonzero((Pm[1:-1] > Pm[:-2]) & (Pm[1:-1] >= Pm[2:]) & (Pm[1:-1] > top * 1e-4)) + 1 + lo
    loc = loc[np.argsort(P[loc])[::-1][:10]]; cand = set()
    for i in loc:
        for k in (1, 2, 3, 4):
            f = fr[i] / k
            if fmin <= f <= fmax: cand.add(round(f, 2))
    def series(f0, B, H, tol0, tol2):
        rows = []
        for h in range(1, H + 1):
            fh = h * f0 * math.sqrt(1 + B * h * h)
            if fh > 9500: break
            p = peak_near(fr, P, fh, tol0 + tol2 * h * h)
            if p and p[1] > top * 10 ** (-5.5) and (not rows or p[0] > rows[-1][1] * 1.02): rows.append((h, p[0], p[1]))
        return rows
    scored = []
    for f0 in sorted(cand):
        rows = series(f0, 3e-4, 10, 0.010, 0.0001); got = sum(r[2] for r in rows); odd = sum(r[2] for r in rows if r[0] % 2 == 1)
        scored.append((got / tot if len(rows) >= 2 else 0.0, odd / max(got, 1e-30), f0))
    if not scored: return None
    best = max(s[0] for s in scored)
    good = [s for s in scored if s[0] >= 0.9 * best and s[1] > 0.03]       # a series whose odd lines are all missing is the octave below the note
    if not good: good = [s for s in scored if s[0] >= 0.9 * best]
    f0 = max(g[2] for g in good)                                             # of the series that hold the sound, the highest: a lower one is a subharmonic
    rows = series(f0, 3e-4, 10, 0.010, 0.0001)
    if len(rows) < 3: return None
    def fit(rows):
        # (f_h / h)^2 = f0^2 (1 + B h^2): a straight line in h^2, each line weighted by the fourth root of its power; lines that lie off it are left out and it is fitted again
        h = np.array([r[0] for r in rows], float); f = np.array([r[1] for r in rows]); a = np.array([r[2] for r in rows])
        y = (f / h) ** 2; x = h * h; wgt = a ** 0.25; ok = np.ones(len(h), bool); c0 = float(np.median(y)); c1 = 0.0
        for _ in range(3):
            if ok.sum() < 3: break
            A_ = np.stack([np.ones(ok.sum()), x[ok]], axis=1) * wgt[ok][:, None]; c0, c1 = np.linalg.lstsq(A_, y[ok] * wgt[ok], rcond=None)[0]
            res = (y - (c0 + c1 * x)) / c0; ok2 = np.abs(res) < max(2.5 * np.std(res[ok]), 4e-4)
            if ok2.sum() == ok.sum() or ok2.sum() < 3: break
            ok = ok2
        return math.sqrt(max(c0, 1e-9)), float(np.clip(c1 / max(c0, 1e-9), 0.0, B_max)), int(ok.sum())
    f0f, B, used = fit(rows)
    rows = series(f0f, B, 30, 0.006, 0.0)                                    # again, along the fitted series, closely
    if len(rows) >= 4: f0f, B, used = fit(rows)
    if not rows: return None
    on = 0.0
    for hh, ff, aa in rows:
        lo2, hi2 = np.searchsorted(fr, [ff * 0.994, ff * 1.006]); on += float(P[lo2:hi2].sum())
    lv = {int(hh): 10 * math.log10(aa / rows[0][2]) for hh, ff, aa in rows}
    return dict(f0=f0f, B=B, n_partials=len(rows), used=used, share=min(on / tot, 1.0), levels=lv, first=int(rows[0][0]), rows=[(int(h), float(f), float(a)) for h, f, a in rows],
                centroid=float(np.sum(fr[band] * P[band]) / tot), over2k=float(P[(fr > 2000) & (fr < 10000)].sum() / tot))

def band_env(x, f, rel=0.03, smooth=0.05):
    """The level of x in the band f (1 +/- rel), the channels' powers added, smoothed over `smooth` s: dB against time."""
    x = _ch(x); n = x.shape[0]; nf = next_fast_len(n); F = np.fft.fftfreq(nf, 1.0 / SR); keep = (F > f * (1 - rel)) & (F < f * (1 + rel)); p = np.zeros(n)
    for c in range(x.shape[1]):
        X = np.fft.fft(x[:, c], nf); X[~keep] = 0.0; p += np.abs(np.fft.ifft(2.0 * X)[:n]) ** 2
    k = max(1, int(smooth * SR)); p = np.convolve(p, np.ones(k) / k, 'same')
    return 10 * np.log10(np.maximum(p, 1e-24))

def decay(x, f, dur):
    """How the line at f falls: (dB lost between 0.15 s and 1.15 s after the onset, dB a second after 1.5 s, dB lost between 0.1 and 0.6 s);
    None where the note is too short for one of them. x begins at the onset."""
    e = band_env(x, f); at = lambda t: float(e[min(len(e) - 1, int(t * SR))])
    first = (at(0.15) - at(1.15)) if dur >= 1.3 else None; late = None
    if dur >= 3.0:
        t = np.arange(int(1.5 * SR), int(min(dur - 0.1, 6.0) * SR), 480); late = -float(np.polyfit(t / SR, e[t], 1)[0])
    half = (at(0.10) - at(0.60)) if dur >= 0.75 else None
    return first, late, half

def attack(x, t_on, f0):
    """How the tone comes up: (ms from 10 to 90 % of its peak, ms from 10 % to the peak), on the sound above 0.7 f0, the channels'
    powers added, 2 ms smoothing, the level before the onset taken away."""
    x = _ch(x); a = max(0, int((t_on - 0.08) * SR)); b = min(x.shape[0], int((t_on + 0.30) * SR)); seg = x[a:b]; nf = next_fast_len(len(seg)); F = np.fft.rfftfreq(nf, 1.0 / SR); p = np.zeros(len(seg))
    for c in range(seg.shape[1]): p += np.fft.irfft(np.fft.rfft(seg[:, c], nf) * (F > 0.7 * f0), nf)[:len(seg)] ** 2
    k = int(0.002 * SR); e = np.sqrt(np.convolve(p, np.ones(k) / k, 'same'))
    i_on = int(t_on * SR) - a; pre = float(np.median(e[max(0, i_on - int(0.05 * SR)):max(1, i_on - int(0.01 * SR))])); e2 = np.maximum(e - pre, 0.0)
    ipk = i_on + int(np.argmax(e2[i_on:i_on + int(0.2 * SR)])); pk = e2[ipk]
    if pk <= 0: return None, None
    j0 = max(0, i_on - int(0.02 * SR)); w = e2[j0:ipk + 1]; i10 = int(np.argmax(w > 0.1 * pk)); i90 = int(np.argmax(w > 0.9 * pk))
    return 1e3 * (i90 - i10) / SR, 1e3 * (ipk - (j0 + i10)) / SR

def tick(x, t_on):
    """The noise of the action: the level between 5 and 14 kHz in the 30 ms round the onset (4 ms smoothing, its largest) against the
    note's own level in its first 0.2 s: dB."""
    x = _ch(x); a = max(0, int((t_on - 0.01) * SR)); seg = x[a:a + int(0.25 * SR)]; nf = next_fast_len(len(seg)); F = np.fft.rfftfreq(nf, 1.0 / SR); p = np.zeros(len(seg))
    for c in range(seg.shape[1]): p += np.fft.irfft(np.fft.rfft(seg[:, c], nf) * ((F > 5000) & (F < 14000)), nf)[:len(seg)] ** 2
    k = int(0.004 * SR); eh = np.sqrt(np.convolve(p, np.ones(k) / k, 'same')); body = math.sqrt(float(np.mean(np.sum(seg[int(0.01 * SR):int(0.21 * SR)] ** 2, axis=1))))
    return float(to_db(eh[:int(0.03 * SR)].max()) - to_db(max(body, 1e-12)))

def measure_note(x, t_on, dur, fmin=60.0, fmax=1400.0, new=False, span=None):
    """Everything this file can say of one struck note that begins at t_on (s) in x and has dur seconds before the next.
    new=True: other notes still ring, so its partials are read from what CAME at the onset: the spectrum of the 0.6 s after it less
    1.5 times the spectrum of the 0.6 s before it (what was already sounding falls away)."""
    x = _ch(x); i0 = int((t_on + 0.03) * SR); D = int((span if span else min(dur - 0.05, 0.6 if new else 1.0)) * SR); seg = x[i0:i0 + D]      # (span: how much is read for the partials, even past the next onset)
    if len(seg) < int(0.25 * SR): return None
    if new:
        j1 = int((t_on - 0.02) * SR); pre = x[max(0, j1 - D):j1]; fr, Pp = spectrum(seg); Pq = spectrum(pre)[1] if len(pre) == len(seg) else np.zeros_like(Pp)
        an = analyse(seg, fmin, fmax, given=(fr, np.maximum(Pp - 1.5 * Pq, 0.0)))
    else: an = analyse(seg, fmin, fmax)
    if an is None: return None
    y = x[int(t_on * SR):int((t_on + dur) * SR)]
    an['decay1'] = decay(y, an['f0'], dur); an['decay2'] = decay(y, 2 * an['f0'] * math.sqrt(1 + 4 * an['B']), dur) if 2 in an['levels'] else (None, None, None)
    an['attack'] = attack(x, t_on, an['f0']); an['tick'] = tick(x, t_on); an['t'] = t_on; an['dur'] = dur
    return an

def fmt(an):
    lv = an['levels']; f = lambda v, s='%.1f': (s % v) if v is not None else '-'
    return ('%7.2f s  %5.2f s to the next  f0 %7.2f Hz  on one series %3.0f %%  B %8.1e (%2d lines)  up in %s ms (peak after %s)  falls %s dB in the first second, then %s dB/s (2nd partial %s, %s)  '
            'partials 2-6 %s dB  centre %4.0f Hz  over 2 kHz %4.1f %%  tick %+.0f dB' % (an['t'], an['dur'], an['f0'], 100 * an['share'], an['B'], an['used'], f(an['attack'][0], '%.0f'), f(an['attack'][1], '%.0f'),
            f(an['decay1'][0]), f(an['decay1'][1]), f(an['decay2'][0]), f(an['decay2'][1]), ' '.join(('%+.0f' % lv[k]) if k in lv else '  .' for k in range(2, 7)), an['centroid'], 100 * an['over2k'], an['tick']))

def row(an):
    """The figures of one struck note as plain numbers (what real_notes.json keeps)."""
    r = lambda v, k=2: None if v is None else round(float(v), k)
    up = an['attack'][0] if (an['attack'][0] is not None and an['attack'][0] >= 5.0) else None             # (under 5 ms is no hammer: another note was sounding at the onset and the reading is of that)
    return dict(f0=r(an['f0'], 2), B=float('%.3g' % an['B']), lines=an['used'], share=r(an['share'], 3), up_ms=r(up, 0), peak_after_ms=r(an['attack'][1], 0) if up is not None else None, first_second_db=r(an['decay1'][0], 1), then_db_per_s=r(an['decay1'][1], 1),
                half_second_db=r(an['decay1'][2], 1), partials={str(k): r(v, 1) for k, v in an['levels'].items() if 2 <= k <= 6}, centre_hz=r(an['centroid'], 0), tick_db=r(an['tick'], 0), to_next_s=r(an['dur'], 2))

# -------------------------------------------------------------------------------------------------------------- held notes
def held_note(x, t0, t1, f_line, rel=0.04):
    """One line of a held note (a harmonic of a bowed or blown tone) between t0 and t1 s, sought within f_line (1 +/- rel):
    dict(hz: its mean frequency; rate: how many times a second its pitch moves, or None where nothing between 3 and 9 Hz stands out;
    cents: how far either side (half the distance between the 5th and the 95th hundredth of its pitch, its slow drift taken away);
    rise_ms: 10 to 90 % of the line's own level; uneven_db: how much its level moves while it is held (the same, in dB))."""
    x = _ch(x); seg = x[int(t0 * SR):int(t1 * SR)]; n = seg.shape[0]
    if n < int(0.5 * SR): return None
    m = seg[:, int(np.argmax(np.sum(seg ** 2, axis=0)))]                                            # the stronger channel
    nf = next_fast_len(n); F = np.fft.fftfreq(nf, 1.0 / SR); Z = np.fft.ifft(np.where((F > f_line * (1 - rel)) & (F < f_line * (1 + rel)), 2.0 * np.fft.fft(m, nf), 0.0))[:n]
    amp = np.abs(Z); fi = np.diff(np.unwrap(np.angle(Z))) * SR / (2 * math.pi); a = amp[1:]; k = a > 0.3 * a.max()
    if k.sum() < int(0.3 * SR): return None
    fm = float(np.sum(fi[k] * a[k] ** 2) / np.sum(a[k] ** 2)); c = 1200.0 * np.log2(np.maximum(fi, 1.0) / fm)
    w = int(0.02 * SR); cs = np.convolve(c, np.ones(w) / w, 'same'); i_a, i_b = int(np.argmax(k)), len(k) - int(np.argmax(k[::-1]))
    i_a += int(0.12 * SR); i_b -= int(0.08 * SR); cs = cs[i_a:i_b]
    if len(cs) < int(0.4 * SR): return None
    ws = int(0.5 * SR); tr = np.convolve(np.pad(cs, ws // 2, mode='edge'), np.ones(ws) / ws, 'valid')[:len(cs)]; d = cs - tr
    ext = float((np.percentile(d, 95) - np.percentile(d, 5)) / 2.0)
    S = np.abs(np.fft.rfft(d * np.hanning(len(d)), 1 << 19)) ** 2; fr = np.fft.rfftfreq(1 << 19, 1.0 / SR); kk = (fr > 3.0) & (fr < 9.0); wide = (fr > 1.0) & (fr < 20.0)
    ip = int(np.argmax(S[kk])); rate = float(fr[kk][ip]); clear = float(S[kk][ip] / (np.median(S[wide]) + 1e-30))
    e = np.sqrt(np.convolve(amp ** 2, np.ones(w) / w, 'same')); pk = float(np.max(e[:int(min(n, 1.5 * SR))])); i10 = int(np.argmax(e > 0.1 * pk)); i90 = int(np.argmax(e > 0.9 * pk))
    lv = 20 * np.log10(np.maximum(e[i_a:i_b], 1e-12)); wl = int(0.5 * SR); lt = np.convolve(np.pad(lv, wl // 2, mode='edge'), np.ones(wl) / wl, 'valid')[:len(lv)]
    return dict(hz=fm, rate=rate if clear > 30.0 else None, clear=clear, cents=ext, rise_ms=1e3 * (i90 - i10) / SR, uneven_db=float((np.percentile(lv - lt, 95) - np.percentile(lv - lt, 5)) / 2.0), held_s=(i_b - i_a) / SR)

def harmonics(x, t0, t1, f0, K=8):
    """The levels of harmonics 1..K of a held note between t0 and t1 (dB against the strongest of them), each the power within 2 % of k f0."""
    fr, P = spectrum(_ch(x)[int(t0 * SR):int(t1 * SR)], nf=1 << 18); out = []
    for k in range(1, K + 1):
        lo, hi = np.searchsorted(fr, [k * f0 * 0.98, k * f0 * 1.02]); out.append(float(P[lo:hi].sum()) + 1e-30)
    out = 10 * np.log10(np.array(out)); return [float(v) for v in out - out.max()]

def held_line(x, t0, t1, f_line, rel=0.03):
    """ROUND 3. One line of a HELD note between t0 and t1 s, read for what tells several bowed players from one tone: held_note()'s figures and
    lv_p2p: how far its level moves while it is held (dB between the 5th and the 95th hundredth, its slow rise or fall taken away: several players a
            few cents apart beat on every partial, so a section's line breathes);
    rate_lv: how fast the level moves (the centre of that movement's spectrum between 0.5 and 12 Hz);
    width_cents: the width of the line itself in the long spectrum (between the points 6 dB under its top), and bin_cents: what a steady tone of
            this length would show (the window's own width).
    Below about 150 Hz the pitch figure is not to be trusted: read on a single still player at 75 Hz it shows 15 cents of movement that is the
    room's and the reader's own (lab/v11/score/work/r3/sec_probe.py)."""
    r = held_note(x, t0, t1, f_line, rel=rel)
    if not r: return None
    x = _ch(x); seg = x[int(t0 * SR):int(t1 * SR)]; m = seg[:, int(np.argmax(np.sum(seg ** 2, axis=0)))]; n = len(m); nf = 1 << 20
    P = np.abs(np.fft.rfft(m * np.hanning(n), nf)) ** 2; fr = np.fft.rfftfreq(nf, 1.0 / SR); k = np.flatnonzero((fr > r['hz'] * (1 - rel)) & (fr < r['hz'] * (1 + rel))); i = k[int(np.argmax(P[k]))]
    lo = i
    while lo > k[0] and P[lo] > P[i] / 4: lo -= 1
    hi = i
    while hi < k[-1] and P[hi] > P[i] / 4: hi += 1
    r['width_cents'] = 1200 * math.log2(fr[hi] / fr[lo]); r['bin_cents'] = 1200 * math.log2((fr[i] + 2.0 * SR / n) / fr[i])
    F = np.fft.fftfreq(n, 1.0 / SR); Z = np.fft.ifft(np.where((F > r['hz'] * (1 - rel)) & (F < r['hz'] * (1 + rel)), 2.0 * np.fft.fft(m), 0.0)); amp = np.abs(Z); a, b = int(0.15 * SR), n - int(0.1 * SR)
    r['rate_lv'] = None; r['lv_p2p'] = None
    if b - a > int(0.6 * SR):
        lv = 20 * np.log10(np.maximum(amp[a:b], 1e-12)); w = int(0.05 * SR); lv = np.convolve(lv, np.ones(w) / w, 'same')[w:-w]; d = lv - np.polyval(np.polyfit(np.arange(len(lv)), lv, 1), np.arange(len(lv)))
        S = np.abs(np.fft.rfft(d * np.hanning(len(d)), 1 << 19)) ** 2; fq = np.fft.rfftfreq(1 << 19, 1.0 / SR); kk = (fq > 0.5) & (fq < 12.0)
        r['rate_lv'] = float(np.sum(fq[kk] * S[kk]) / np.sum(S[kk])); r['lv_p2p'] = float(np.percentile(d, 95) - np.percentile(d, 5))
    return r
