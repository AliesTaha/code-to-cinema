# hs_layers.py: every sound in the hall and in the vault, one function per layer. All of it is synthesised here from noise and
# sinusoids; nothing is recorded.
#
#   from hs_layers import Ctx, LAYERS
#   C = Ctx(load_cues())                       # cue file + the beats read from it (C.A) + helpers
#   x = LAYERS['crowd'](C)                     # (n, 2) float32 at 48 kHz, the whole film long
#
# Each layer returns audio at a nominal level of 1.0 (stated in its docstring: RMS for beds, peak for events), with its own reverb
# already on it. make_sound.py sets the level of each layer in the mix and applies the automation that follows the story.
#
# Distances are physical where it matters: a source d metres from the listener is 1/d dry and 1.0 into hall_ir(), whose energy is
# that of a 39,000 m3 room with a 3.5 s reverberation time. So the far typists are nearly all reverberation, the near ones are not.
import math, os
import numpy as np
from hs_core import *

class Ctx:
    """What a layer needs: the cue file, the beats (A), the film length in samples (n) and in control points (m), named randomness."""
    def __init__(self, cues):
        self.cues = cues; self.dur = cues['duration']; self.n = int(round(self.dur * SR)); self.m = int(math.ceil(self.dur * CR)) + 2
        self.A = anchors(cues)
    def rng(self, name): return rng_for(name)
    def ev(self, ty, who=None): return events(self.cues, ty, who)
    def sp(self, ty): return spans(self.cues, ty)
    def curve(self, pts, smooth=0.0): return ctl_to_audio(bp_curve(pts, self.m, CR, smooth), self.n)
    def tc(self): return np.arange(self.m) / CR

def activity(times, m, hold=0.6, smooth=0.9, rate=CR):
    """0..1 curve (control rate) that is up while events are happening: used to pull the room back when the camera is on the keys."""
    y = np.zeros(m)
    for t in times:
        a, b = int(max(0, (t - 0.15) * rate)), int(min(m, (t + hold) * rate))
        if b > a: y[a:b] = 1.0
    w = int(smooth * rate)
    return boxcar(boxcar(y, w), w) if w > 1 else y

def hero_activity(C):
    """Where the protagonist (or the candidate in close-up) is typing or writing."""
    ts = [e['t'] for e in C.cues['events'] if e['type'] in ('key', 'enter') or (e['type'] == 'step' and e['who'] in HERO and e['gain'] >= 0.7)]
    for s in C.sp('pen'): ts += list(np.arange(s['a'], s['b'], 0.3))
    return activity(ts, C.m)

def tile(period_wave, n): return np.tile(period_wave, n // len(period_wave) + 1)[:n].astype(np.float32)

# ================================================================================================================= room tone
def layer_roomtone(C):
    """The hall with nobody in it: deep ventilation rumble, mains hum from three transformers a few hundredths of a hertz apart
    (so the 100 Hz line beats slowly and wanders across the room), air, and the faint buzz of the protagonist's two lamps.
    Each 'click' event puts a lamp out: its buzz stops and the hum steps down 3 dB. Nominal: RMS 0.8 before the lamps go out."""
    n, A = C.n, C.A; rng = C.rng('roomtone'); t = np.arange(n) / SR
    vent = lambda f: hp(f, 17, 2) * lp(f, 50, 1) * lp(f, 170, 2) * (1 + 1.5 * bell(f, 31.5, 9) + 1.0 * bell(f, 44, 8) + 0.8 * bell(f, 63, 10) + 0.45 * bell(f, 88, 9))
    rum = 0.8 * noise_shaped(n, rng, vent, ch=1) + 0.6 * noise_shaped(n, rng, vent, ch=2)
    rum *= 0.6 * (1.0 + 0.2 * lfo(n, rng, 0.03, 0.22))[:, None] / rms(rum)
    harm_db = [-6, 0, -14, -9, -22, -16, -28, -24, -33, -30]
    hum = np.zeros((n, 2), np.float32)
    for f0, pan, a in ((50.000, -0.35, 1.0), (50.031, 0.40, 0.8), (49.978, 0.05, 0.6)):
        gl, gr = pan_gains(pan); s = np.zeros(n, np.float32)
        for k, d in enumerate(harm_db, 1):
            drift = 1.0 + 0.25 * lfo(n, rng, 0.01, 0.08)
            s += (float(db(d)) * np.sin(2 * math.pi * f0 * k * t + rng.uniform(0, 2 * math.pi))).astype(np.float32) * drift
        hum[:, 0] += gl * a * s; hum[:, 1] += gr * a * s
    hum /= rms(hum)
    air = noise_shaped(n, rng, lambda f: hp(f, 400, 1) * lp(f, 6500, 2) * (np.maximum(f, 100.0) / 1000.0) ** -0.45, ch=2)
    air *= (1.0 + 0.15 * lfo(n, rng, 0.05, 0.4))[:, None]
    # the two lamps (exactly periodic at 100 Hz: one period is 480 samples)
    p = np.arange(480) / SR
    desk = sum(k ** -1.2 * (1 + 3.0 * bell(100.0 * k, 1200, 2.5)) * np.sin(2 * math.pi * 100 * k * p + rng.uniform(0, 6.283)) for k in range(1, 15))
    over = sum(k ** -0.8 * (1 + 5.0 * bell(100.0 * k, 2500, 1.4)) * np.sin(2 * math.pi * 100 * k * p) for k in range(1, 37))
    desk = tile(desk / rms(desk), n); over = tile(over / rms(over), n)
    over = over * (1.0 + 0.2 * noise_shaped(n, rng, lambda f: bp(f, 20, 300, 1))[:, 0])               # the arc is never quite steady
    near = [(0, 0.3), (A.sit, 0.3), (A.sit + 2.5, 0.65), (max(A.exit - 3.0, A.sit + 3), 0.65), (max(A.exit, A.sit + 4), 1.0), (C.dur, 1.0)]
    on_a = [(0, 1.0)] + ([(A.clicks[0] - 0.001, 1.0), (A.clicks[0] + 0.012, 0.0)] if len(A.clicks) > 0 else []) + [(C.dur + 1, 0.0 if A.clicks else 1.0)]
    on_b = [(0, 1.0)] + ([(A.clicks[1] - 0.001, 1.0), (A.clicks[1] + 0.012, 0.0)] if len(A.clicks) > 1 else []) + [(C.dur + 1, 0.0 if len(A.clicks) > 1 else 1.0)]
    nearc = C.curve(near, 0.5)
    lamps = np.zeros((n, 2), np.float32)
    lamps[:, 0] = (desk * 1.25) * C.curve(on_a) * nearc * 0.10 + over * C.curve(on_b) * nearc * 0.085
    lamps[:, 1] = (desk * 0.75) * C.curve(on_a) * nearc * 0.10 + over * C.curve(on_b) * nearc * 0.085
    hg, pts = 1.0, [(0, 1.0)]
    for i, tc in enumerate(A.clicks):
        g2 = hg * float(db(-3.0 if i < 2 else -1.0)); pts += [(tc, hg), (tc + 0.04, g2)]; hg = g2
    pts.append((C.dur + 1, hg))
    out = rum + hum * (0.63 * C.curve(pts))[:, None] + air * 0.16 + lamps
    ref = rms(rum + hum * 0.63 + air * 0.16) / 0.78
    return (out / ref).astype(np.float32)

# ====================================================================================================================== rain
def layer_rain(C):
    """Rain on the high slit windows, heard from the floor of the hall: a bed in four bands that each breathe on their own, coloured
    by the panes' resonances; a patter of separate drops (two or three hundred a second, each a small struck pane); a few heavy
    drops with a glassy ring; a little wind. Gusts swell it and brighten it, and move from one wall to the other. All of it comes
    down through the hall's reverberation, because the windows are twenty metres away. A lightning event brings a surge.
    Nominal: RMS 1.0 at average gust strength."""
    n, A = C.n, C.A; rng = C.rng('rain'); tc = C.tc()
    g = np.exp(0.40 * smooth_noise(C.m, rng, 0.01, 0.05) + 0.30 * smooth_noise(C.m, rng, 0.05, 0.2) + 0.22 * smooth_noise(C.m, rng, 0.2, 0.9)); g /= g.mean()
    g = np.minimum(g, 1.5)
    if A.has_lit: g *= 1.0 + 0.5 * smoothstep((tc - A.lit - 0.3) / 1.2) * np.exp(-np.maximum(tc - A.lit - 1.5, 0.0) / 6.0)
    bal = np.clip(0.25 * smooth_noise(C.m, rng, 0.02, 0.18), -0.6, 0.6); gc = (g * (1 + bal), g * (1 - bal))
    glass = lambda f: 1 + 0.9 * bell(f, 430, 2.2) + 0.7 * bell(f, 1150, 2.5) + 0.5 * bell(f, 2500, 2.5)
    bands = (((140, 420), 0.75, 0.6), ((420, 1100), 1.0, 0.9), ((1100, 3000), 0.60, 1.3), ((3000, 8500), 0.24, 1.9))
    nf = fast_len(n); f = np.fft.rfftfreq(nf, 1.0 / SR); bed = np.zeros((n, 2), np.float32)
    for c in range(2):
        X = rfft(rng.standard_normal(nf, dtype=np.float32))
        for (f1, f2), a, ex in bands:
            y = irfft(X * (bp(f, f1, f2, 2) * glass(f)).astype(np.float32), nf)[:n]
            mod = (1.0 + 0.22 * smooth_noise(C.m, rng, 0.05, 0.5)) * gc[c] ** ex
            bed[:, c] += (a / rms(y)) * y * ctl_to_audio(mod, n)
    # drops: Poisson in time, rate following the gusts
    def drops(rate, power, kernels, sigma, name):
        r = C.rng('rain:' + name); lam = rate * g ** power; lmax = float(lam.max()) * 1.02
        tt = np.sort(r.uniform(0, C.dur, r.poisson(lmax * C.dur))); tt = tt[r.random(len(tt)) < np.interp(tt, tc, lam) / lmax]
        side = np.where(r.random(len(tt)) < 0.5, -1.0, 1.0); pan = side * r.uniform(0.3, 1.0, len(tt))
        amp = r.lognormal(0.0, sigma, len(tt)) * (1.0 + side * -np.interp(tt, tc, bal))
        a = (pan + 1.0) * (math.pi / 4); itd = np.round(pan * 28).astype(np.int64); p = np.round(tt * SR).astype(np.int64)
        pos = np.stack([p + np.maximum(itd, 0), p + np.maximum(-itd, 0)], axis=1)
        return grains(n, pos, r.integers(0, len(kernels), len(tt)), np.stack([amp * np.cos(a), amp * np.sin(a)], axis=1) * math.sqrt(2), kernels)
    kr = C.rng('rain:kernels'); L = 2048
    pat = np.stack([0.9 * modal(L, [kr.uniform(250, 700), kr.uniform(700, 1500)], [kr.uniform(0.006, 0.02), kr.uniform(0.004, 0.012)], [1.0, 0.7])
                    + 0.45 * burst(L, kr, kr.uniform(0.0006, 0.0014), 1800, 7000) for _ in range(16)])
    big = np.stack([0.5 * modal(L, [kr.uniform(1600, 3600), kr.uniform(350, 650)], [kr.uniform(0.012, 0.03), 0.01], [1.0, 0.8])
                    + 0.6 * burst(L, kr, 0.001, 1500, 8000) for _ in range(8)])
    patter = drops(260.0, 1.2, pat, 0.55, 'patter'); heavy = drops(7.0, 1.0, big, 0.35, 'heavy')
    wind = noise_shaped(n, rng, lambda f: bp(f, 170, 520, 2), ch=2) * ctl_to_audio(0.5 + 0.5 * smooth_noise(C.m, rng, 0.05, 0.3), n)[:, None] \
        + noise_shaped(n, rng, lambda f: bp(f, 420, 900, 2), ch=2) * ctl_to_audio(0.5 - 0.5 * smooth_noise(C.m, rng, 0.05, 0.3), n)[:, None]
    wind *= ctl_to_audio(g ** 1.6, n)[:, None]
    src = 0.8 * bed + patter * (0.75 / rms(patter)) + heavy * (0.20 / rms(heavy))
    dry = fft_filter(src, lambda f: lp(f, 5500, 1)) * 0.30
    wet = convolve_ir(src, hall_ir('sky'), cross=0.35) / 0.167
    out = dry + wet + wind * 0.10
    out = fft_filter(out, lambda f: hp(f, 90, 2))
    return (out / rms(out)).astype(np.float32)

# =================================================================================================================== thunder
def layer_thunder(C):
    """Lightning: a few faint ticks of static at the flash; 0.28 s later the crack (a torn burst of noise), a pressure thump that
    drops from 74 to 34 Hz, then eight duller and duller claps rolling across the sky, some swelling again, a sub rumble, and the high windows rattling.
    Half of it arrives through the hall's reverberation, whose low bands take 4.5 s to die: the tail is long. Nominal: peak 1.0."""
    n = C.n; out = np.zeros((n, 2), np.float32)
    for li, e in enumerate(C.ev('lightning')):
        rng = C.rng('thunder%d' % li); L = int(14 * SR); t = np.arange(L) / SR; dry = np.zeros((L, 2))
        nz = lambda f1, f2, o=2: noise_shaped(L, rng, lambda f: bp(f, f1, f2, o), ch=2).astype(np.float64)
        for ms, a in ((0, 0.05), (7, 0.035), (16, 0.045), (33, 0.025)): place(dry, ms * 1e-3, burst(1024, rng, 0.0003, 3000, 10000), a, rng.uniform(-0.5, 0.5))
        T0 = 0.28; tt = np.maximum(t - T0, 0.0); on = (t >= T0)
        tear = 0.35 + 0.65 * np.abs(ctl_to_audio(smooth_noise(int(14 * CR) + 2, rng, 25, 90), L)) / 0.8
        crack = nz(70, 4500) * (on * np.minimum(tt / 0.002, 1.0) * (0.65 * np.exp(-tt / 0.035) + 0.35 * np.exp(-tt / 0.18)) * tear)[:, None]
        crack = 0.6 * crack + 0.4 * crack.mean(axis=1, keepdims=True)
        t2 = np.maximum(t - T0 - 0.02, 0.0)
        boom = np.sin(2 * math.pi * (34 * t2 + 40 * 0.18 * (1 - np.exp(-t2 / 0.18)))) * (1 - np.exp(-t2 / 0.01)) * np.exp(-t2 / 0.8) * (t >= T0 + 0.02)
        dry += 0.75 * crack + 0.7 * boom[:, None]
        for j, (dt, a, fc) in enumerate(zip((0.36, 0.78, 1.25, 1.70, 2.30, 2.90, 3.50, 4.10), (0.85, 0.50, 0.78, 0.42, 0.62, 0.36, 0.30, 0.20), (1500, 1100, 800, 600, 450, 330, 250, 190))):
            ts = T0 + dt + rng.uniform(-0.07, 0.07); u = np.maximum(t - ts, 0.0); att = 0.04 + 0.02 * j
            env = (t >= ts) * np.minimum(u / att, 1.0) * np.exp(-np.maximum(u - att, 0) / (0.20 + 0.04 * j))
            flut = 0.55 + 0.45 * np.abs(ctl_to_audio(smooth_noise(int(14 * CR) + 2, rng, 6, 22), L)) / 0.8
            gl, gr = pan_gains(-0.6 + 0.17 * j)
            dry += a * nz(22, fc) * (env * flut)[:, None] * np.array([gl, gr])[None, :]
        u = np.maximum(t - T0, 0.0)
        dry += 0.35 * nz(20, 70) * ((t >= T0) * np.minimum(u / 0.3, 1.0) * np.exp(-u / 1.8))[:, None]
        # the windows rattle: bursts of band noise gated at 40-65 Hz
        gate = (np.sin(2 * math.pi * np.cumsum(50 + 12 * ctl_to_audio(smooth_noise(int(14 * CR) + 2, rng, 1, 6), L)) / SR) > 0.55).astype(np.float64)
        gate = boxcar(gate, 48)
        u = np.maximum(t - T0 - 0.05, 0.0)
        dry += 0.035 * nz(1100, 3800) * (gate * (t >= T0 + 0.05) * np.minimum(u / 0.05, 1.0) * (np.exp(-u / 0.7) + 0.3 * np.exp(-u / 2.0)))[:, None]
        wet = convolve_ir(dry.astype(np.float32), hall_ir('sky'), cross=0.4) / 0.167
        y = (0.5 * dry + 0.9 * wet) * (1.0 - smoothstep((t - 12.0) / 2.0))[:, None]
        y = np.tanh(y * (1.35 / np.max(np.abs(y))))                               # the crack saturates, as thunder does: more roll under the same peak
        y *= e['gain'] / (np.max(np.abs(y)) + 1e-9)
        # v11: a thunder that struck in a stretch the cut leaves out is heard only from the instant the film cuts in (`cutin`, film s): its roll, already under way
        if e.get('cutin') is not None: y *= smoothstep((e['t'] + t - (float(e['cutin']) - 0.01)) / 0.03)[:, None]
        i0 = int(e['t'] * SR); m = min(L, n - i0); out[i0:i0 + m] += y[:m].astype(np.float32)
    return out

# ===================================================================================================================== crowd
def crowd_kernels(rng, bodies=10, L=2048):
    """Forty small mechanical clicks: ten keyboards, each with two key-down sounds, a key-up and an Enter. Each is a damped
    resonant body (a low thock, two keycap modes, a high tick, a faint spring ping) excited by a millisecond of noise."""
    K = np.zeros((bodies * 4, L))
    for b in range(bodies):
        s = rng.uniform(0.82, 1.22)
        th, tt = rng.uniform(210, 330) * s, rng.uniform(0.007, 0.012)
        m1, t1 = rng.uniform(900, 1500) * s, rng.uniform(0.003, 0.006); m2, t2 = rng.uniform(1900, 2900) * s, rng.uniform(0.002, 0.004)
        hi, t3 = rng.uniform(3800, 6200) * s, rng.uniform(0.0008, 0.002); pg, t4 = rng.uniform(3300, 4800), rng.uniform(0.012, 0.022)
        for v in range(2):
            j = 1 + rng.uniform(-0.05, 0.05)
            K[b * 4 + v] = modal(L, [th * j, m1 * j, m2 * j, hi * j, pg], [tt, t1, t2, t3, t4], [0.20, 0.55, 0.50, 0.32, 0.07]) + 0.6 * burst(L, rng, 0.0005, 1800, 9000)
        K[b * 4 + 2] = 0.55 * (modal(L, [th * 1.1, m1 * 1.18, m2 * 1.15, hi], [tt * 0.7, t1, t2, t3], [0.12, 0.45, 0.42, 0.32]) + 0.42 * burst(L, rng, 0.0004, 3000, 10000))
        e = modal(L, [th * 0.72, m1 * 0.8, m2, hi, pg], [tt * 1.6, t1 * 1.3, t2, t3, t4 * 1.3], [0.45, 0.6, 0.4, 0.2, 0.09]) + 0.6 * burst(L, rng, 0.0006, 1500, 8000)
        e[288:] += 0.5 * (0.6 * burst(L, rng, 0.0006, 1500, 8000))[:L - 288]
        K[b * 4 + 3] = 1.4 * e
    K = hp_causal(K, 160.0)                                             # a key radiates no bass: without this 6000 clicks a second pile up as rumble
    K *= 1.0 / np.sqrt(np.mean(np.sum(K[np.arange(bodies * 4) % 4 < 2] ** 2, axis=1)))
    return K.astype(np.float32)

def layer_crowd(C):
    """The sea of typing: every one of the hall's 447 other terminals, each at its real desk position. An android types in even
    bursts of 9-16 keys a second (key down, key up 30 ms later), stops to read, ends some lines with a heavier Enter. Those within
    6 m are heard directly, placed left and right by their bearing with the arrival-time difference between the ears; those to
    17 m more dully (bodies and monitors are in the way); every one of them drives the hall's reverberation, which is where the
    hundreds further off are heard. Physics alone buries the neighbours in the wash, so the three nearest desks are mixed
    forward as foreground typists (their rhythm is what makes it keyboards and not rain), the very tips of their clicks rounded.
    Eight zones of the hall busy and slacken on their own over tens of seconds, so the sea is never level.
    The 'crowd' span gain is presence: near and mid fall away faster than the wash as it drops. Nominal: RMS 1.0 at gain 1."""
    n = C.n; rng = C.rng('crowd'); cs = C.sp('crowd')
    if not cs: return np.zeros((n, 2), np.float32)
    T1 = min(C.dur, max(s['b'] for s in cs) + 1.0)
    desks = hall_desks(); dx = desks[:, 0] - 1.95; dz = desks[:, 1] + 36.6; d = np.sqrt(dx * dx + dz * dz + 0.25)
    keep = d > 1.0; dx, dz, d = dx[keep], dz[keep], d[keep]; nd = len(d)
    zone = (dx > 0).astype(int) + 2 * np.clip(((-dz - 36.6 + 75.0) // 19.0).astype(int), 0, 3)        # 8 zones: side x quarter of the hall
    slack = np.exp(0.55 * np.stack([smooth_noise(C.m, rng, 0.015, 0.07) for _ in range(8)]))             # each zone's pauses stretch and shrink
    T, I, KD = [], [], []
    for i in range(nd):
        r = float(np.clip(rng.normal(13.0, 1.3), 9.5, 16.5)); t = rng.uniform(-5.0, 0.5)
        while t < T1:
            nk = max(2, int(min(rng.lognormal(math.log(2.2), 0.6), 9.0) * r))
            kt = t + (np.arange(nk) + rng.normal(0, 0.06, nk)) / r
            T.append(kt); I.append(np.full(nk, i)); KD.append(rng.integers(0, 2, nk)); t = float(kt[-1])
            if rng.random() < 0.55:
                t += rng.uniform(0.12, 0.28); T.append(np.array([t])); I.append(np.array([i])); KD.append(np.array([3]))
            t += (0.5 + rng.exponential(2.1) + (rng.uniform(3.0, 9.0) if rng.random() < 0.1 else 0.0)) * slack[zone[i], min(C.m - 1, max(0, int(t * CR)))]
    T = np.concatenate(T); I = np.concatenate(I); KD = np.concatenate(KD)
    up = KD < 2                                                           # every key comes up again
    T = np.concatenate([T, T[up] + rng.uniform(0.026, 0.040, int(up.sum())), T[KD == 3] + rng.uniform(0.07, 0.11, int((KD == 3).sum()))])
    I = np.concatenate([I, I[up], I[KD == 3]]); KD = np.concatenate([KD, np.full(int(up.sum()), 2), np.full(int((KD == 3).sum()), 2)])
    ok = (T > 0.0) & (T < T1); T, I, KD = T[ok], I[ok], KD[ok]
    strength = rng.lognormal(0.0, 0.17, nd)[I] * rng.lognormal(0.0, 0.25, len(T)) * rng.choice([-1.0, 1.0], len(T))
    kern = crowd_kernels(C.rng('crowd:kernels')); kidx = (I % 10) * 4 + KD
    p = np.round(T * SR).astype(np.int64); pan = 0.9 * dx[I] / d[I]
    a = (pan + 1.0) * (math.pi / 4); itd = np.round(pan * 30).astype(np.int64)
    pos2 = np.stack([p + np.maximum(itd, 0), p + np.maximum(-itd, 0)], axis=1)
    fore = np.where(d < 3.0, 2.2, np.where(d < 6.0, 1.4, 0.8))             # mixed forward of where physics puts them: the three nearest desks are the foreground typists
    amp2 = (strength * fore[I] / np.maximum(d[I], 2.4) * math.sqrt(2))[:, None] * np.stack([np.cos(a), np.sin(a)], axis=1)
    near = d[I] < 6.0; mid = (d[I] >= 6.0) & (d[I] < 17.0)
    y_near = grains(n, pos2[near], kidx[near], amp2[near], kern)
    y_near = 0.20 * np.tanh(y_near / 0.20)                               # the very tip of the nearest clicks rounded off: body forward, peaks held
    y_mid = grains(n, pos2[mid], kidx[mid], amp2[mid], kern, kern_mag=lambda f: lp(f, 6000, 1) * hp(f, 250, 1))
    send = grains(n, p, kidx, strength, kern, kern_mag=lambda f: lp(f, 9000, 1) * hp(f, 350, 1))[:, 0]     # far off it is the clicks that carry, not the thocks
    wet = 0.7 * convolve_ir(send, hall_ir('crowd'))                      # a little drier than the hall would give: the clicks keep their edges
    w = slice(int(min(20.0, 0.3 * T1) * SR), int(min(60.0, T1) * SR)); ref = rms((y_near + y_mid + wet)[w]) + 1e-9
    if os.environ.get('HALDEN_DEBUG'):
        fg = d[I] < 3.0; hfe = lambda x: rms(fft_filter(x[w], lambda f: hp(f, 1500, 2)))
        y_fg = grains(n, pos2[fg], kidx[fg], amp2[fg], kern)
        print('crowd debug: rms near %.4f (of which the %d foreground desks %.4f)  mid %.4f  wet %.4f  total %.4f | above 1.5 kHz: fg %.4f near %.4f mid %.4f wet %.4f | events/s %.0f, fg peak %.3f'
              % (rms(y_near[w]), int((d < 3.0).sum()), rms(y_fg[w]), rms(y_mid[w]), rms(wet[w]), ref, hfe(y_fg), hfe(y_near), hfe(y_mid), hfe(wet), len(T) / T1, np.abs(y_fg).max()))
    g = ctl_to_audio(np.maximum(span_curve(C.cues, 'crowd', C.m, smooth=0.7), 0.0), n)
    out = y_near * (g ** 2.6)[:, None] + y_mid * (g ** 1.4)[:, None] + wet * (g ** 0.8)[:, None]
    return (out / ref).astype(np.float32)

# ====================================================================================================================== keys
_BANKS = {}
def key_bank(name, V=20):
    """One terminal keyboard: V key-down sounds and their key-ups (softer, brighter), a space bar, a heavy Enter.
    A key is a noise click exciting the case (three low modes), the keycap (two modes), a spring that pings, and the desk under it."""
    if name in _BANKS: return _BANKS[name]
    rng = rng_for('keybank:' + name); s0 = rng.uniform(0.93, 1.08)
    Ld, Lu, Le = int(0.13 * SR), int(0.07 * SR), int(0.32 * SR)
    plate = np.array([rng.uniform(250, 330), rng.uniform(430, 560), rng.uniform(720, 900)]) * s0
    cap = np.array([rng.uniform(1500, 2100), rng.uniform(2600, 3400)]) * s0; ping = rng.uniform(3900, 5100)
    def down(L, j, low=1.0, long=1.0, a_plate=0.5, a_cap=0.42, a_thud=0.30, a_click=0.55, a_ping=0.06, thud=None):
        y = a_plate * modal(L, plate * j * low, np.array([0.018, 0.012, 0.009]) * long, [1.0, 0.7, 0.55])
        y += a_cap * modal(L, cap * j * low ** 0.5, [0.005, 0.0035], [1.0, 0.75])
        y += a_ping * modal(L, [ping * j, ping * 1.47 * j], np.array([0.028, 0.017]) * long, [1.0, 0.5])
        y += a_thud * modal(L, [thud or rng.uniform(105, 135)], [0.014 * long], [1.0])
        return y + a_click * burst(L, rng, 0.0007, 1800, 9000)
    def up(L, j, a=1.0):
        return a * (0.12 * modal(L, plate * 1.08 * j, [0.012, 0.008, 0.006], [1.0, 0.7, 0.5]) + 0.30 * modal(L, cap * 1.17 * j, [0.004, 0.0028], [1.0, 0.75])
                    + 0.02 * modal(L, [ping * j], [0.02], [1.0]) + 0.35 * burst(L, rng, 0.0005, 2500, 10000))
    B = types.SimpleNamespace()
    js = rng.uniform(0.94, 1.06, V)
    B.down = [down(Ld, j) for j in js]; B.up = [0.5 * up(Lu, j) for j in js]
    e = down(Le, 1.0, low=0.72, long=1.7, a_plate=0.8, a_cap=0.4, a_thud=0.6, a_click=0.6, a_ping=0.09, thud=rng.uniform(85, 100))
    e[336:] += 0.3 * burst(Le, rng, 0.0007, 1800, 9000)[:Le - 336]                                      # the stabiliser bar lands 7 ms late
    B.enter_down = 1.5 * e
    eu = up(Lu, 0.9, 1.3); eu[240:] += 0.5 * up(Lu, 1.0)[:Lu - 240]; B.enter_up = 0.8 * eu
    B.space_down = 1.15 * down(Le, 1.0, low=0.82, long=1.3, a_plate=0.65, a_thud=0.45); B.space_up = 0.6 * up(Lu, 0.92, 1.1)
    k = 1.0 / np.mean([np.max(np.abs(x)) for x in B.down])
    B.down = [(x * k).astype(np.float32) for x in B.down]; B.up = [(x * k).astype(np.float32) for x in B.up]
    for nm, pk in (('enter_down', 1.7), ('enter_up', 0.75), ('space_down', 1.2), ('space_up', 0.5)):   # peak against an ordinary key's 1.0
        x = getattr(B, nm); setattr(B, nm, (x * (pk / np.max(np.abs(x)))).astype(np.float32))
    _BANKS[name] = B
    return B

def layer_keys(C):
    """The keys the film is looking at: the protagonist's, and each candidate's in its close-up. Close and dry: the key, the same
    key coming up a few hundredths later (sooner in a fast run), a short reflection off the desk and monitor and a 0.4 s room,
    and very little of the hall. Every key is a different one of twenty; the space bar is heavier; Enter is heaviest.
    Nominal: an ordinary key at gain 1 peaks at 1.0, Enter about 1.5. Handles thousands of events."""
    n = C.n; dry = np.zeros((n + SR, 2), np.float32)
    evs = [e for e in C.cues['events'] if e['type'] in ('key', 'enter')]
    by = {}
    for e in evs: by.setdefault('hero' if e['who'] in HERO else e['who'], []).append(e)
    for who, lst in by.items():
        B = key_bank(who); r = C.rng('keys:' + who); ts = np.array([e['t'] for e in lst])
        for i, e in enumerate(lst):
            nxt = float(ts[i + 1] - ts[i]) if i + 1 < len(lst) else 9.0
            g = e['gain'] * float(db(r.normal(0, 1.2))); pan = float(np.clip(r.normal(0, 0.16), -0.4, 0.4))
            if e['type'] == 'enter':
                place(dry, e['t'], B.enter_down, g, 0.22); place(dry, e['t'] + float(np.clip(0.5 * nxt, 0.085, 0.12)), B.enter_up, g * r.uniform(0.8, 1.0), 0.22)
            elif (e['ch'] == ' ') if isinstance(e.get('ch'), str) else (r.random() < 0.14 and nxt < 0.4):   # the space bar: named by the cue's optional "ch", else one key in seven
                place(dry, e['t'], B.space_down, g, 0.0); place(dry, e['t'] + float(np.clip(0.5 * nxt, 0.024, 0.07)), B.space_up, g * r.uniform(0.7, 1.0), 0.0)
            else:
                v = int(r.integers(len(B.down)))
                place(dry, e['t'], B.down[v], g, pan); place(dry, e['t'] + float(np.clip(0.52 * nxt, 0.022, 0.075)), B.up[v], g * r.uniform(0.7, 1.0), pan)
    dry = dry[:n]
    near = dry + convolve_ir(dry, desk_ir())
    near = 1.6 * np.tanh(near / 1.6)                                     # the tip of the hardest keys rounded: Enter keeps its weight, not its spike
    out = near + 0.42 * convolve_ir(dry.mean(axis=1), hall_ir('near'))
    return out.astype(np.float32)

# ======================================================================================================================= pen
def pen_strokes(style, a, b, rng):
    """When the pen is on the paper: [(start, length, speed 0..1, weight of the pen-down tick)]."""
    S = []; t = a + 0.05
    if b - a < 0.6:                                                      # one letter: a down stroke and its bowl
        d = max(0.05, 0.45 * (b - a)); return [(a, d, 0.8, 0.8), (a + 0.55 * (b - a), d, 0.8, 0.6)]
    if style == 'strike':
        while t < b - 0.15:
            d = rng.uniform(0.20, 0.30); S.append((t, min(d, b - t), 1.0, 1.0)); t += d + rng.uniform(0.10, 0.16)
    elif style == 'letter':
        while t < b - 0.15:
            d = rng.uniform(0.16, 0.34); S.append((t, min(d, b - t), rng.uniform(0.4, 0.7), 0.6)); t += d + rng.uniform(0.12, 0.30)
    else:                                                                # figures, fast: a digit is one to three strokes
        k = 0; row = int(rng.integers(4, 8))
        while t < b - 0.08:
            for _ in range(int(rng.choice([1, 1, 2, 2, 3]))):
                d = rng.uniform(0.055, 0.15)
                if t + d > b: break
                S.append((t, d, rng.uniform(0.6, 1.0), 0.7)); t += d + rng.uniform(0.02, 0.06)
            t += rng.uniform(0.06, 0.14); k += 1
            if k >= row:                                                 # end of a row: now and then rule a line under it
                k = 0; row = int(rng.integers(4, 8)); t += rng.uniform(0.18, 0.36)
                if rng.random() < 0.4 and t + 0.4 < b:
                    d = rng.uniform(0.28, 0.4); S.append((t, d, 1.0, 0.9)); t += d + rng.uniform(0.15, 0.3)
    return S

def layer_pen(C):
    """A pen on paper on a hard desk. Friction noise in two bands (the paper's body, the scratch) whose balance follows the speed of
    each stroke: faster is brighter; a faint rumble of the desk under the hand; the tooth of the paper as a fast flutter; a tiny
    tick and tap where the tip lands and a smaller one where it lifts. Three hands are recognised from the span's length (or its
    optional "style"): fast figures, a slow letter, crossing-out; a span under 0.6 s is the pen being laid down on the desk.
    Nominal: a full-speed stroke peaks near 1.0."""
    n = C.n; dry = np.zeros((n + SR, 2), np.float32)
    for si, s in enumerate(C.sp('pen')):
        rng = C.rng('pen%d' % si); style = pen_style(s); g = s['gain']
        if style == 'down':                                              # barrel, then tip, then a short roll
            for dt, a, sc in ((0.0, 1.0, 1.0), (0.062, 0.6, 1.12), (0.14, 0.22, 1.2), (0.19, 0.13, 1.25), (0.23, 0.07, 1.3)):
                k = modal(4800, [1850 * sc, 3200 * sc, 245], [0.009, 0.006, 0.016], [0.5, 0.35, 0.5]) + 0.5 * burst(4800, rng, 0.0008, 1500, 8000)
                place(dry, s['a'] + dt, (1.1 * k).astype(np.float32), g * a, 0.15)
            continue
        L = int((s['b'] - s['a'] + 0.3) * SR); t0 = s['a']
        A_ = noise_shaped(L, rng, lambda f: bp(f, 700, 2600, 2) * (1 + 1.2 * bell(f, 1250, 2.5)))[:, 0]
        B_ = noise_shaped(L, rng, lambda f: bp(f, 2600, 9500, 2) * (1 + 1.5 * bell(f, 3400, 2.0) + 1.0 * bell(f, 5800, 2.5)))[:, 0]
        R_ = noise_shaped(L, rng, lambda f: bp(f, 120, 420, 2))[:, 0]
        tooth = np.maximum(0.15, 0.62 + 0.38 * noise_shaped(L, rng, lambda f: bp(f, 80, 900, 1))[:, 0])        # the paper's grain: the nib catches and slips
        ea, eb, er = np.zeros(L), np.zeros(L), np.zeros(L); ticks = np.zeros(L)
        for (ts, d, sp, wt) in pen_strokes(style, s['a'], s['b'], rng):
            i0 = int((ts - t0) * SR); m = int(d * SR)
            if m < 16 or i0 + m >= L: continue
            u = np.linspace(0, 1, m); v = np.sin(math.pi * u) ** 0.7 * (0.7 + 0.3 * np.cos(2 * math.pi * rng.choice([1, 1.5, 2, 2.5]) * u + rng.uniform(0, 6.283))) * sp
            ea[i0:i0 + m] += v ** 0.8 * (1 - 0.35 * v); eb[i0:i0 + m] += v ** 1.5; er[i0:i0 + m] += 0.5 * v
            tk = 0.6 * burst(600, rng, 0.0006, 2000, 6500) + 0.5 * modal(600, [rng.uniform(220, 320)], [0.006], [1.0])
            place(ticks, i0 / SR, tk, wt * (0.28 + 0.28 * sp)); place(ticks, (i0 + m) / SR, tk, 0.10 * wt)
        y = (ea * A_ * 0.38 + eb * B_ * 0.26 + er * R_ * 0.08) * tooth + ticks * 0.8
        pan = np.linspace(-0.05, 0.25, L) if style == 'write' else np.full(L, 0.12)
        a = (pan + 1) * (math.pi / 4); i0 = int(t0 * SR); m = min(L, dry.shape[0] - i0)
        dry[i0:i0 + m, 0] += (g * math.sqrt(2) * np.cos(a) * y)[:m]; dry[i0:i0 + m, 1] += (g * math.sqrt(2) * np.sin(a) * y)[:m]
    dry = dry[:n]
    return (dry + 0.8 * convolve_ir(dry, desk_ir())).astype(np.float32)

# ===================================================================================================================== steps
def layer_steps(C):
    """Footsteps on polished concrete: the heel (a low thump and a hard click), then the sole 85-115 ms later (a broader, softer
    slap, sometimes a scuff), left and right feet a little different, and a faint metallic tick because the walker is a machine.
    The event gain is nearness (1 = 2.5 m): the dry step scales with it, the hall's answer hardly does, so distant steps are mostly
    echo. Each walker (who) has its own weight and pace. Nominal: a step at gain 1 peaks near 1.0."""
    n = C.n; dry = np.zeros((n + SR, 2), np.float32); far = np.zeros((n + SR, 2), np.float32); send = np.zeros(n + SR, np.float32)
    by = {}
    for e in C.ev('step'): by.setdefault('hero' if e['who'] in HERO else e['who'], []).append(e)
    L = int(0.22 * SR)
    for who, lst in by.items():
        rng = C.rng('steps:' + who); sc = {'hero': 1.0}.get(who, rng.uniform(0.9, 1.12))
        def heel(j):
            return (modal(L, [rng.uniform(95, 125) * sc * j, rng.uniform(190, 240) * sc * j, rng.uniform(900, 1300) * sc, rng.uniform(2200, 2900) * sc, 3600 * sc],
                          [0.022, 0.014, 0.005, 0.003, 0.008], [0.7, 0.45, 0.8, 0.5, 0.1]) + 1.2 * burst(L, rng, 0.0012, 1200, 5000))
        def sole(j):
            return (0.5 * burst(L, rng, 0.016, 500, 3500, attack=0.004) + modal(L, [rng.uniform(140, 180) * sc * j], [0.015], [0.3])
                    + 0.06 * burst(L, rng, 0.03, 2000, 6000, attack=0.01) * (rng.random() < 0.5))
        bank = [[(heel(j), sole(j)) for _ in range(5)] for j in (1.0, 0.94)]                       # left foot, right foot
        k = 1.0 / np.mean([np.max(np.abs(h)) for ft in bank for h, _ in ft])
        side = -1.0 if who == 'hero' else abs(float(rng.choice([-1.0, 1.0])))
        for i, e in enumerate(lst):
            h, s = bank[i % 2][int(rng.integers(5))]; g = e['gain']; gj = g * float(db(rng.normal(0, 1.0)))
            pan = 0.07 * (1 if i % 2 else -1) + (0.0 if who == 'hero' else side * (0.25 + 0.35 * i / max(1, len(lst) - 1)))
            dt = rng.uniform(0.085, 0.115); nearness = float(np.clip((g - 0.3) / 0.4, 0.0, 1.0))
            for buf, w in ((dry, nearness), (far, 1.0 - nearness)):
                if w > 0: place(buf, e['t'], (k * h).astype(np.float32), gj * w, pan); place(buf, e['t'] + dt, (k * s).astype(np.float32), gj * w, pan)
            place(send, e['t'], (k * h).astype(np.float32), g ** 0.4); place(send, e['t'] + dt, (k * s).astype(np.float32), g ** 0.4)
    far = fft_filter(far[:n], lambda f: lp(f, 3800, 1))                                           # distance dulls the direct sound
    out = dry[:n] + far + 2.5 * 0.75 * convolve_ir(send[:n], hall_ir('far'))
    return out.astype(np.float32)

# ======================================================================================================================= crt
def layer_crt(C):
    """The cathode-ray tubes. From the first frame a faint sheen at the line frequency (15.625 kHz) from 450 screens, each a few
    hertz off the next. A 'boot' event is this desk's terminal coming on: a relay click, the degauss coil (a 100 Hz buzz that
    thumps in and dies in a third of a second), static building on the glass, the line oscillator whistling up to 15.6 kHz, and a
    raster hum whose harmonics arrive one after another; then its own steady whine and 50 Hz raster buzz, nearer while the keys are
    in use. A 'tick' is the terminal's small confirmation blip. Nominal: the boot peaks at 1.0."""
    n, A = C.n, C.A; rng = C.rng('crt'); out = np.zeros((n, 2), np.float32); t = np.arange(n) / SR
    sheen = noise_shaped(n, rng, lambda f: bell(f, 15625.0, 170.0), ch=2)
    out += BED * 0.0014 * sheen                                          # (owner, 30 Nov: the bed is out: hs_core.BED)
    boots = C.ev('boot'); tb = boots[0]['t'] if boots else A.sit + 0.4
    pres = bp_curve([(0, 0), (tb + 0.3, 0), (tb + 1.2, 1), (C.dur, 1)], C.m, CR) * (0.45 + 0.55 * np.clip(hero_activity(C), 0, 1))
    pres = ctl_to_audio(pres, n)
    whine = np.sin(2 * math.pi * 15625.0 * t + 1.5 * lfo(n, rng, 0.05, 0.6)).astype(np.float32)
    p = np.arange(960) / SR
    raster = sum(k ** -1.3 * np.sin(2 * math.pi * 50 * k * p + rng.uniform(0, 6.283)) for k in range(3, 25)); raster = tile(raster / rms(raster), n)
    out += BED * ((0.003 * whine + 0.007 * raster) * pres)[:, None]
    send = np.zeros(n, np.float32)
    for bi, e in enumerate(boots):
        L = int(3.2 * SR); u = np.arange(L) / SR; r = C.rng('crt:boot%d' % bi)
        y = 0.35 * np.pad(burst(2048, r, 0.0006, 1500, 7000) + 0.6 * modal(2048, [480], [0.008], [1.0]), (0, L - 2048))
        deg = sum(a * np.sin(2 * math.pi * 100 * k * u) for k, a in enumerate([1.0, 0.55, 0.3, 0.18, 0.1, 0.06], 1)) + 0.5 * np.sin(2 * math.pi * 50 * u)
        y += 0.42 * deg * (1 - np.exp(-u / 0.006)) * np.exp(-u / 0.21) * (1 + 0.25 * np.sin(2 * math.pi * 11 * u) * np.exp(-u / 0.15))
        y += 0.6 * np.sin(2 * math.pi * (55 * u + 30 * 0.05 * (1 - np.exp(-u / 0.05)))) * (1 - np.exp(-u / 0.004)) * np.exp(-u / 0.07)
        crackle = noise_shaped(L, r, lambda f: bp(f, 4000, 13000, 2))[:, 0] * (0.3 + 0.7 * (r.random(L) < 0.02))
        y += 0.05 * boxcar(crackle, 3) * smoothstep((u - 0.1) / 0.2) * np.exp(-np.maximum(u - 0.3, 0) / 0.25)
        fch = 15625.0 - 9600.0 * np.exp(-u / 0.09)                                                # the line oscillator finding its frequency
        y += 0.03 * np.sin(2 * math.pi * np.cumsum(fch) / SR) * smoothstep(u / 0.05) * (1 - smoothstep((u - 0.9) / 0.5))
        hum = sum(k ** -1.0 * np.sin(2 * math.pi * 50 * k * u + r.uniform(0, 6.283)) * smoothstep((u - 0.08 * k) / 1.1) for k in range(2, 13))
        y += 0.10 * hum * (1 - smoothstep((u - 1.6) / 1.5))
        y = fade_end(y, 0.2)
        y *= e['gain'] / 0.80
        place(out, e['t'], y.astype(np.float32), 1.0, -0.05); place(send, e['t'], y.astype(np.float32), 1.0)
    tick = 0.5 * burst(2880, rng, 0.0004, 2000, 8000) + modal(2880, [2093.0, 3140.0], [0.012, 0.007], [0.6, 0.3]) * np.minimum(np.arange(2880) / 48.0, 1.0)
    for e in C.ev('tick'): place(out, e['t'], (0.90 * tick).astype(np.float32), e['gain'], 0.0); place(send, e['t'], (0.90 * tick).astype(np.float32), e['gain'])
    out += 0.6 * 0.6 * convolve_ir(send, hall_ir('near'))
    return out

# ==================================================================================================================== chairs
def layer_chairs(C):
    """A steel-legged chair pushed back on polished concrete: the legs stick and slip 70-150 times a second, which rattles the
    frame's own resonances; friction hiss; sometimes a thin squeal; a thump as it stops. Then the hall answers. Each android's
    chair is a slightly different size. Nominal: a scrape at gain 1 peaks near 1.0."""
    n = C.n; dry = np.zeros((n + 2 * SR, 2), np.float32); send = np.zeros(n + 2 * SR, np.float32)
    for ci, e in enumerate(C.ev('chair')):
        rng = C.rng('chair%d' % ci); g = e['gain']; D = (0.36 + 0.28 * g) + 0.2 * rng.random(); L = int((D + 0.35) * SR); u = np.arange(L) / SR
        sc = rng.uniform(0.88, 1.14); m = int(D * SR)
        rate = (rng.uniform(75, 100) + rng.uniform(25, 55) * (u / D)) * (1 + 0.12 * ctl_to_audio(smooth_noise(int((D + 0.4) * CR) + 2, rng, 3, 25), L))
        ph = np.cumsum(rate) / SR; hit = np.nonzero(np.diff(np.floor(ph)) > 0)[0]; hit = hit[hit < m]
        lobes = (0.55 + 0.45 * np.abs(np.sin(math.pi * rng.uniform(1.5, 3.0) * u / D + rng.uniform(0, 3)))) * np.minimum(u / 0.03, 1.0) * (u < D)
        ex = np.zeros(L); ex[hit] = rng.uniform(0.5, 1.0, len(hit)) * lobes[hit]
        body = modal(2400, np.array([310, 540, 880, 1320, 2100]) * sc, [0.012, 0.009, 0.007, 0.005, 0.003], [1.0, 0.8, 0.7, 0.45, 0.3])
        y = np.convolve(ex, body)[:L]
        y += 0.25 * np.max(np.abs(y)) * noise_shaped(L, rng, lambda f: bp(f, 1200, 6000, 2))[:, 0] * lobes * 0.35
        if rng.random() < 0.7:
            fs = rng.uniform(2300, 2900) * (1 + 0.02 * ctl_to_audio(smooth_noise(int((D + 0.4) * CR) + 2, rng, 4, 30), L))
            y += 0.05 * np.max(np.abs(y)) * np.sin(2 * math.pi * np.cumsum(fs) / SR) * lobes ** 3
        place(y, D, modal(4096, [150 * sc, 290 * sc], [0.025, 0.012], [0.5, 0.3]) + 0.2 * burst(4096, rng, 0.002, 600, 3000), 0.5 * np.max(np.abs(y)))
        y *= 1.0 / (np.max(np.abs(y)) + 1e-9)
        pan = {'deepseek': -0.6, 'kimi': -0.1, 'glm53': 0.3}.get(e['who'], -0.1)
        place(dry, e['t'], y.astype(np.float32), g, pan); place(send, e['t'], y.astype(np.float32), g ** 0.6)
    out = dry[:n] + 3.0 * 0.6 * convolve_ir(send[:n], hall_ir('near'))
    return out.astype(np.float32)

# ===================================================================================================================== lamps
def layer_lamps(C):
    """'click' events. The first is the desk lamp's switch, close: the toggle and its snap 9 ms apart, and the tin shade ringing.
    The second (and every even one after) is the lamp overhead going out, further off: a contactor's clunk, the arc buzzing itself
    out over a quarter of a second, two small ticks as the glass cools; mostly heard in the hall's reverberation.
    (The drop in the room's hum is in layer_roomtone.) Nominal: each click peaks near 1.0."""
    n = C.n; dry = np.zeros((n + 3 * SR, 2), np.float32); send = np.zeros(n + 3 * SR, np.float32)
    for ci, e in enumerate(C.ev('click')):
        rng = C.rng('lamp%d' % ci); g = e['gain']
        if (e.get('kind') or ('desk' if ci % 2 == 0 else 'overhead')) == 'desk':
            L = 9600; y = np.zeros(L)
            place(y, 0.0, 0.7 * burst(2400, rng, 0.0004, 2000, 9000) + modal(2400, [3100, 5200, 780], [0.003, 0.0015, 0.006], [0.5, 0.3, 0.4]))
            place(y, 0.009, 0.8 * (0.7 * burst(2400, rng, 0.0004, 2000, 9000) + modal(2400, [2600, 4400, 690], [0.003, 0.0015, 0.007], [0.5, 0.3, 0.45])))
            place(y, 0.009, modal(L - 480, [1900, 4300, 2870], [0.04, 0.025, 0.03], [0.08, 0.04, 0.03]))
            y /= np.max(np.abs(y)); place(dry, e['t'], y.astype(np.float32), g, -0.3); place(send, e['t'], y.astype(np.float32), 0.7 * g * 0.5)
        else:
            L = int(1.6 * SR); u = np.arange(L) / SR; y = np.zeros(L)
            place(y, 0.0, modal(4800, [160, 420, 910], [0.03, 0.018, 0.008], [0.4, 0.6, 0.4]) + 0.7 * burst(4800, rng, 0.001, 1000, 4000))
            buzz = sum(k ** -0.4 * np.sin(2 * math.pi * 100 * k * u) for k in range(1, 25)); buzz /= np.max(np.abs(buzz))
            y += 0.45 * buzz * np.exp(-u / 0.30) * (0.6 + 0.4 * (noise_shaped(L, rng, lambda f: bp(f, 8, 40, 1))[:, 0] > -0.3)) * (u > 0.004)
            for dt, a in ((0.42, 0.05), (1.07, 0.03)): place(y, dt, modal(2400, [3800 + 600 * rng.random()], [0.03], [1.0]), a)
            y /= np.max(np.abs(y)); place(dry, e['t'], y.astype(np.float32), 1.0 * g, 0.05); place(send, e['t'], y.astype(np.float32), 5.0 * 0.55 * g * 0.6)
    out = dry[:n] + convolve_ir(send[:n], hall_ir('near'))
    return out.astype(np.float32)

# ===================================================================================================================== vault
def layer_vault(C):
    """Cold storage: close, dead air. A compressor whose motor turns just under mains speed (48.6 Hz) against the 100 Hz of its own
    supply, so the hum throbs 2.8 times a second; a fan; dull air with no room in it; a thin wind through a door seal that rises
    and whistles; frost ticking; one creak of cold metal. Nominal: RMS 1.0."""
    n = C.n; out = np.zeros((n, 2), np.float32)
    for vi, s in enumerate(C.sp('vault')):
        rng = C.rng('vault%d' % vi); a, b = s['a'], s['b']; L = int((b - a + 0.2) * SR); u = np.arange(L) / SR; mc = int((b - a + 0.4) * CR) + 2
        hum = sum(x * np.sin(2 * math.pi * 100 * k * u + rng.uniform(0, 6.283)) for k, x in enumerate([1.0, 0.5, 0.22, 0.12, 0.06, 0.03], 1))
        mech = sum(x * np.sin(2 * math.pi * 48.6 * k * u + rng.uniform(0, 6.283)) for k, x in enumerate([0.8, 0.9, 0.35, 0.3, 0.12, 0.1, 0.05, 0.04], 1))
        y = np.zeros((L, 2)); y += (0.55 * (hum + mech) / rms(hum + mech))[:, None]
        fan = noise_shaped(L, rng, lambda f: bp(f, 160, 520, 2), ch=2) * 0.22 + (0.08 * np.sin(2 * math.pi * 141 * u))[:, None]
        air_c = noise_shaped(L, rng, lambda f: hp(f, 120, 1) * lp(f, 1600, 2))[:, :1]; air_s = noise_shaped(L, rng, lambda f: hp(f, 120, 1) * lp(f, 1600, 2), ch=2)
        y += fan + 0.10 * (0.85 * air_c + 0.5 * air_s)
        breath = (0.5 + 0.5 * np.sin(2 * math.pi * np.arange(mc) / CR / 5.3 - 1.9)) ** 2                     # the wind comes about every five seconds
        swell = np.clip(0.06 + 0.9 * breath * (1 + 0.35 * smooth_noise(mc, rng, 0.2, 1.2)), 0.03, 1.6); sw = ctl_to_audio(swell, L)
        mix = ctl_to_audio(np.clip(0.2 + 0.7 * breath + 0.2 * smooth_noise(mc, rng, 0.1, 0.5), 0, 1), L)      # and rises in pitch as it comes
        w1 = noise_shaped(L, rng, lambda f: bell(f, 390, 3.0), ch=2); w2 = noise_shaped(L, rng, lambda f: bell(f, 820, 3.5), ch=2)
        y += 0.42 * (w1 * (1 - mix)[:, None] + w2 * mix[:, None]) * sw[:, None]
        fw = 1480 + 70 * ctl_to_audio(smooth_noise(mc, rng, 0.3, 2.0), L) + 220 * sw
        y += (0.03 * np.sin(2 * math.pi * np.cumsum(fw) / SR) * sw ** 2.5)[:, None]
        for tk in np.sort(rng.uniform(0.3, max(0.31, b - a - 0.3), rng.poisson(1.3 * (b - a)))):
            place(y, tk, burst(480, rng, 0.0004, 5000, 13000), rng.uniform(0.03, 0.09), rng.uniform(-0.7, 0.7))
        for tk in (4.50, 4.79, 4.96, 5.25):                                          # the tube over the figure stutters at these moments (the picture's own dips, measured on the frames)
            if tk < b - a - 0.2: place(y, tk, burst(480, rng, 0.0008, 2000, 9000), 0.3, 0.0)
        ck = modal(int(1.2 * SR), [310, 487, 733, 1180], [0.5, 0.35, 0.25, 0.15], [1.0, 0.7, 0.5, 0.3]) * np.minimum(np.arange(int(1.2 * SR)) / (0.02 * SR), 1.0)
        place(y, 0.56 * (b - a), ck, 0.035, -0.3)
        mid = y[int(1.0 * SR):int(max(2.0, b - a - 1.5) * SR)]; y /= rms(mid if len(mid) > SR // 4 else y) + 1e-9
        env = smoothstep(u / 0.03) * smoothstep((u + 0.1) / 0.6) * (1 - smoothstep((u - (b - a - 1.2)) / 1.2))
        i0 = int(a * SR); m = min(L, n - i0); out[i0:i0 + m] += (y * env[:, None] * s['gain'])[:m].astype(np.float32)
    return out

# ====================================================================================================================== hits
def layer_hits(C):
    """Designed impacts. 'denied': hard, dry and low: a click, a body that falls from 118 to 48 Hz in a few hundredths of a second,
    a knock, and a minor second (100 against 106.7 Hz) left beating for a second; no hall on it at all.
    'mark': a soft felt thump with one struck-glass partial hanging in the hall; as its gain rises it grows deeper, longer and
    darker, and above 0.6 brings a low dissonant ring of its own. Nominal: 'denied' peaks at 1.0, a full mark about 0.3, a soft one 0.05."""
    n = C.n; dry = np.zeros((n + 7 * SR, 2), np.float32); send = np.zeros(n + 7 * SR, np.float32)
    for hi_, e in enumerate(C.ev('denied')):
        rng = C.rng('denied%d' % hi_); L = int(4.0 * SR); u = np.arange(L) / SR
        ph = 2 * math.pi * (48 * u + 70 * 0.018 * (1 - np.exp(-u / 0.018)))
        y = (np.sin(ph) + 0.3 * np.sin(2 * ph + 0.6) + 0.25 * np.sin(3 * ph + 1.1) + 0.15 * np.sin(5 * ph + 0.4)) * (1 - np.exp(-u / 0.0015)) * np.exp(-u / 0.16)
        y += modal(L, [150, 215, 330, 470, 705, 1050], [0.09, 0.07, 0.05, 0.035, 0.025, 0.015], [0.30, 0.54, 0.54, 0.42, 0.30, 0.18]) + 0.9 * np.pad(burst(2048, rng, 0.005, 500, 4000), (0, L - 2048))
        y += 0.3 * noise_shaped(L, rng, lambda f: lp(f, 300, 2))[:, 0] / 3.0 * np.exp(-u / 0.05)
        y += modal(L, [100.0, 106.667, 200.0, 213.333, 400.0, 426.667], [0.7, 0.7, 0.6, 0.6, 0.45, 0.45], [0.10, 0.10, 0.14, 0.14, 0.10, 0.10]) * np.minimum(u / 0.01, 1.0)
        y = fade_end(y, 0.8); y /= np.max(np.abs(y)); place(dry, e['t'], y.astype(np.float32), e['gain'], 0.0)
    for mi, e in enumerate(C.ev('mark')):
        rng = C.rng('mark%d' % mi); g = e['gain']; hv = float(smoothstep((g - 0.55) / 0.35)); L = int(6.0 * SR); u = np.arange(L) / SR
        f1, f0, tau, att = 60 + 10 * hv, 47 - 7 * hv, 0.30 + 0.30 * hv, 0.014 - 0.008 * hv
        y = np.sin(2 * math.pi * (f0 * u + (f1 - f0) * 0.03 * (1 - np.exp(-u / 0.03)))) * np.minimum(u / att, 1.0) * np.exp(-u / tau) * (0.08 + 0.32 * hv)
        y += 0.2 * hv * modal(L, [120.0], [0.08], [1.0]) + hv * modal(L, [100.0, 106.667, 200.0, 213.333], [1.6, 1.6, 1.0, 1.0], [0.07, 0.07, 0.03, 0.03]) * np.minimum(u / 0.02, 1.0)
        tink = modal(L, [1280.0, 2970.0, 5440.0], [1.1, 0.6, 0.25], [0.5, 0.25, 0.08]) * np.minimum(u / 0.004, 1.0) * (0.055 - 0.005 * hv)
        y = fade_end(y, 1.0); tink = fade_end(tink, 1.0)
        place(dry, e['t'], (0.7 * y).astype(np.float32), g ** 0.5, 0.0); place(dry, e['t'], (0.7 * tink).astype(np.float32), g ** 0.5, 0.2)
        place(send, e['t'], (0.7 * (tink + 0.25 * hv * y)).astype(np.float32), g ** 0.5)
    out = dry[:n] + 6.0 * convolve_ir(send[:n], hall_ir('near'))
    return out.astype(np.float32)

LAYERS = {'roomtone': layer_roomtone, 'rain': layer_rain, 'thunder': layer_thunder, 'crowd': layer_crowd, 'keys': layer_keys, 'pen': layer_pen,
          'steps': layer_steps, 'crt': layer_crt, 'chairs': layer_chairs, 'lamps': layer_lamps, 'vault': layer_vault, 'hits': layer_hits}
