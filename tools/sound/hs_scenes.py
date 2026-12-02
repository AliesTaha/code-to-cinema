# hs_scenes.py: the sounds of the scenes v10 adds to the film, one function per layer, in the manner of hs_layers.py: everything is
# computed from noise and sinusoids, nothing is recorded, and the same cue file always gives the same audio.
#
#   from hs_scenes import LAYERS, active
#   x = LAYERS['outside'](C)                   # (n, 2) float32 at 48 kHz, the whole film long (C = hs_layers.Ctx(cues))
#   active(cues)                               # the layers of this file that a cue file has anything for, in mix order
#
# LAYERS (and the cues each reads; the cue types are listed in make_sound.py)
#   outside   span 'ext': the building from outside at night. Heavy rain on concrete and standing water, on sheds and pipes; wind,
#             and the wind in the fence wire. Event 'farthunder': sheet lightning far off, its thunder a low roll some seconds later.
#   cell      span 'cell': the holding cell. A close dead room: a duct, a transformer, the wall terminal's tube, and the rain as a
#             cell lets it in: a drumming on the roof slab, taps on the thick glass of the slit. Events 'blip' (the notice prints),
#             'buzzer' (the call), 'relay' (the lamp over the door changes), 'lock' (the bolt), 'cstep' (a footfall on the cell's
#             floor), 'servo' with room 'cell' (it rises from the bench); span 'door' (the steel door slides open).
#   heavy     event 'ostep': the overseer's footfall. The same floor as layer_steps, a heavier machine: more of the slab, a longer
#             body, a duller click, and the hall answering.
#   order     event 'order': the hall gives an order. One blast of an alternating-current horn (100 Hz and its harmonics through a
#             horn's resonances, a second horn a minor second above it so the two grind), from high on the walls, with the hall's
#             long echo. Event 'board': the board changes its line (a contactor far off, the line's own hum stuttering on).
#             Event 'sting': the rule lands (struck glass on the rule's own pitch, 1280 Hz, with a slow beat).
#   body      event 'servo': an arm raised or lowered by its motors (a geared motor heard through a shell: more gears than whine,
#             its pitch following how fast the arm really moves, a small stop as it locks). Events 'take' (the pen picked up off
#             the desk) and 'paper' (a hand laid on the sheet).
# The owner asked for restraint: nothing here is louder or longer than its cause, and nothing is a signal for the audience alone.
# Every layer returns audio at the nominal level given in its docstring; make_sound.py sets its level and what it follows.
import math
import numpy as np
from hs_core import *

def _local(C, a, b, pad=0.3):
    """A stretch of the film to work in: start time, length in samples, control points."""
    a0 = max(0.0, a - pad); L = int(round((min(C.dur, b + pad) - a0) * SR)); return a0, L, int(L / SR * CR) + 3

def _put(out, a0, y):
    i0 = int(round(a0 * SR)); m = min(len(y), out.shape[0] - i0)
    if m > 0: out[i0:i0 + m] += y[:m].astype(np.float32)

def _drops(L, mc, rng, rate, power, gust, kernels, sigma, pans=None):
    """Poisson drops over L samples: `rate` a second times gust ** power, each one of `kernels`, placed left or right."""
    tc = np.arange(mc) / CR; lam = rate * gust ** power; lmax = float(lam.max()) * 1.02; dur = L / SR
    tt = np.sort(rng.uniform(0, dur, rng.poisson(lmax * dur))); tt = tt[rng.random(len(tt)) < np.interp(tt, tc, lam) / lmax]
    pan = rng.uniform(-1.0, 1.0, len(tt)) if pans is None else np.clip(rng.choice(pans, len(tt)) + rng.normal(0, 0.12, len(tt)), -1, 1)
    amp = rng.lognormal(0.0, sigma, len(tt)); a = (pan + 1.0) * (math.pi / 4); itd = np.round(pan * 26).astype(np.int64); p = np.round(tt * SR).astype(np.int64)
    pos = np.stack([p + np.maximum(itd, 0), p + np.maximum(-itd, 0)], axis=1)
    return grains(L, pos, rng.integers(0, len(kernels), len(tt)), np.stack([amp * np.cos(a), amp * np.sin(a)], axis=1) * math.sqrt(2), kernels)

# =================================================================================================================== outside
def layer_outside(C):
    """Outside the building, at night, in the open: no room on any of it. A bed of rain in four bands that breathe with the gusts;
    four hundred near drops a second striking wet concrete and standing water (a tick and a small low plop); now and then one on
    the tin of a shed or a lamp's hood, off to either side; the wind itself, low; the wind in the fence and the wires, two narrow
    bands that trade places as it rises, and a thin whistle at its strongest. 'farthunder': no crack, the storm is far behind the
    tower: the rain comes on a little harder a moment after the flash, and then the thunder: six dull claps one after another,
    each darker than the last, and a rumble under them (nearly all of it under 100 Hz: small loudspeakers have the rain's surge
    and nothing of the roll), arriving `delay` seconds
    (1.9 unless the cue says) after the flash. Nominal: RMS 1.0 at an average gust (the thunder's loudest clap reaches 4 at gain 1:
    it has to be heard under the rain and through the score's opening)."""
    n = C.n; out = np.zeros((n, 2), np.float32); D = C.dur
    kr = C.rng('outside:kernels'); K = 2048
    splash = np.stack([0.7 * burst(K, kr, kr.uniform(0.0007, 0.002), 2200, 9500) + 0.5 * modal(K, [kr.uniform(380, 950), kr.uniform(1100, 2100)], [kr.uniform(0.004, 0.011), kr.uniform(0.002, 0.006)], [1.0, 0.5]) for _ in range(16)])
    tin = np.stack([0.6 * modal(K, [kr.uniform(620, 1500), kr.uniform(1700, 3300), kr.uniform(3600, 5200)], [kr.uniform(0.018, 0.045), kr.uniform(0.010, 0.020), 0.006], [1.0, 0.6, 0.25]) + 0.5 * burst(K, kr, 0.0009, 1500, 7000) for _ in range(8)])
    for si, (a, b, g0) in enumerate(runs(C.cues, 'ext')):
        rng = C.rng('outside%d' % si); a0, L, mc = _local(C, a, b); u = a0 + np.arange(L) / SR
        gust = np.exp(0.34 * smooth_noise(mc, rng, 0.04, 0.14) + 0.24 * smooth_noise(mc, rng, 0.14, 0.5) + 0.14 * smooth_noise(mc, rng, 0.5, 1.6)); gust = np.minimum(gust / gust.mean(), 1.4)
        for e in C.ev('farthunder'):                                                 # sheet lightning: the rain comes on harder a moment later (as layer_rain's does in the hall)
            tl = a0 + np.arange(mc) / CR - e['t']; gust = gust * (1.0 + 0.22 * e['gain'] * smoothstep((tl - 0.4) / 1.4) * np.exp(-np.maximum(tl - 1.8, 0.0) / 5.0))
        bal = np.clip(0.2 * smooth_noise(mc, rng, 0.04, 0.2), -0.5, 0.5); gc = (gust * (1 + bal), gust * (1 - bal))
        nf = fast_len(L); f = np.fft.rfftfreq(nf, 1.0 / SR); bed = np.zeros((L, 2), np.float32)
        for c in range(2):
            X = rfft(rng.standard_normal(nf, dtype=np.float32))
            for (f1, f2), amp, ex in (((160, 480), 0.55, 0.6), ((480, 1300), 0.85, 0.9), ((1300, 3800), 1.0, 1.2), ((3800, 11000), 0.6, 1.6)):
                y = irfft(X * bp(f, f1, f2, 2).astype(np.float32), nf)[:L]
                bed[:, c] += (amp / rms(y)) * y * ctl_to_audio((1.0 + 0.2 * smooth_noise(mc, rng, 0.08, 0.6)) * gc[c] ** ex, L)
        near = _drops(L, mc, C.rng('outside:near%d' % si), 400.0, 1.2, gust, splash, 0.6)
        roof = _drops(L, mc, C.rng('outside:tin%d' % si), 24.0, 1.0, gust, tin, 0.45, pans=(-0.75, 0.6))
        rain = BED * 0.85 * bed + near * (0.55 / rms(near)) + roof * (0.16 / rms(roof))      # (owner, 30 Nov: the bed is out, hs_core.BED: the noise of the rain and the wind; each drop that strikes is still there)
        sw = np.clip((gust - 0.55) / 0.8, 0.05, 1.5); swa = ctl_to_audio(sw, L)[:, None]
        mixc = ctl_to_audio(np.clip(0.25 + 0.6 * (gust - 0.6) + 0.15 * smooth_noise(mc, rng, 0.1, 0.5), 0, 1), L)[:, None]      # the wire's note rises as the wind does
        body = noise_shaped(L, rng, lambda f: bp(f, 45, 240, 2), ch=2) * ctl_to_audio(gust ** 1.5, L)[:, None]
        wire = (noise_shaped(L, rng, lambda f: bell(f, 330, 3.0), ch=2) * (1 - mixc) + noise_shaped(L, rng, lambda f: bell(f, 690, 3.5), ch=2) * mixc) * swa
        fw = 1250 + 60 * ctl_to_audio(smooth_noise(mc, rng, 0.3, 2.0), L) + 260 * swa[:, 0]
        wind = 0.42 * body + 0.26 * wire + (0.022 * np.sin(2 * math.pi * np.cumsum(fw) / SR) * swa[:, 0] ** 2.5)[:, None]
        ref_ = rms(fft_filter((0.85 * bed + (rain - BED * 0.85 * bed) + wind).astype(np.float32), lambda f: hp(f, 45, 2))[int(0.3 * SR):]) + 1e-9      # (the level is set as it was with the bed in: a drop is as loud as it was)
        y = rain + BED * wind
        y = fft_filter(y.astype(np.float32), lambda f: hp(f, 45, 2)); y /= ref_
        _put(out, a0, y * (g0 * place_window(u, a, b, D))[:, None])
    wins = [(a, b) for a, b, _ in runs(C.cues, 'ext')]
    for ti, e in enumerate(C.ev('farthunder')):
        rng = C.rng('farthunder%d' % ti); L = int(11 * SR); t = np.arange(L) / SR; y = np.zeros((L, 2)); mc = int(11 * CR) + 3
        nz = lambda f1, f2: noise_shaped(L, rng, lambda f: bp(f, f1, f2, 2), ch=2).astype(np.float64)
        for j, (dt, amp, fc) in enumerate(zip((0.0, 0.55, 1.15, 1.9, 2.7, 3.6), (1.0, 0.7, 0.85, 0.5, 0.6, 0.35), (520, 380, 280, 200, 150, 110))):
            ts = dt + rng.uniform(-0.08, 0.08) + 0.05; v = np.maximum(t - ts, 0.0); att = 0.10 + 0.04 * j
            env = (t >= ts) * np.minimum(v / att, 1.0) * np.exp(-np.maximum(v - att, 0) / (0.45 + 0.08 * j))
            flut = 0.6 + 0.4 * np.abs(ctl_to_audio(smooth_noise(mc, rng, 4, 14), L)) / 0.8; gl, gr = pan_gains(-0.3 + 0.12 * j)
            y += amp * nz(24, fc) * (env * flut)[:, None] * np.array([gl, gr])[None, :]
        y += 0.5 * nz(20, 62) * (np.minimum(t / 0.5, 1.0) * np.exp(-np.maximum(t - 0.5, 0) / 2.4))[:, None]
        y *= (1.0 - smoothstep((t - 9.0) / 2.0))[:, None]; y *= 4.0 * e['gain'] / (np.max(np.abs(y)) + 1e-9)
        t0 = e['t'] + float(e.get('delay', 1.9)); u = t0 + t; w = np.zeros(L)
        for a, b in wins: w = np.maximum(w, place_window(u, a, b, D))              # heard only while the film is outside
        _put(out, t0, y * w[:, None])
    return out

# ====================================================================================================================== cell
_CELL_IR = {}
def cell_ir():
    """The holding cell, 2.4 by 4.6 m and 2.6 m high, bare concrete with a steel door and a bench: the reflections of the box (close
    together: the walls are an arm's length away) and a short tail, 0.3 s. (m, 2), relative to a dry 1.0. A bare cell rings longer
    than this; the film's is dead, and close."""
    if 'ir' in _CELL_IR: return _CELL_IR['ir']
    rng = rng_for('ir:cell'); n = int(0.5 * SR); t = np.arange(n) / SR; ir = np.zeros((n, 2)); src, lis = (0.7, 1.0, 1.4), (1.6, 1.3, 3.2)
    d0 = math.dist(src, lis)
    for delay, g, o, cx in image_taps(src, lis, dims=(2.4, 2.6, 4.6), beta=((0.72, 0.72), (0.78, 0.70), (0.74, 0.74)), order=3):
        i = int(round((delay - d0 / 343.0) * SR))
        if 0 < i < n - 8: gl, gr = pan_gains(0.7 * cx); ir[i, 0] += g * d0 * gl * 0.5; ir[i, 1] += g * d0 * gr * 0.5
    ir = fft_filter(ir, lambda f: lp(f, 6500, 1) * (1 + 0.5 * bell(f, 150, 2.0)), SR, pad=0.02)
    tail = np.stack([decay_noise(n, rng, [(125, 0.42), (500, 0.34), (2000, 0.28), (8000, 0.16)]) for _ in range(2)], axis=1)
    tail *= smoothstep(t / 0.015)[:, None]; tail *= 0.22 / math.sqrt(np.sum(tail[:, 0] ** 2))
    _CELL_IR['ir'] = (ir + tail).astype(np.float32)
    return _CELL_IR['ir']

def buzzer_small(rng, dur=0.42):
    """A wall buzzer: an armature struck a hundred times a second against its stop, never twice quite alike, in a pressed-steel
    housing that rattles at 620, 1750 and 3100 Hz. It starts at once and stops with the click of the armature falling back."""
    L = int((dur + 0.15) * SR); u = np.arange(L) / SR
    jit = 1 + 0.006 * noise_shaped(L, rng, lambda f: bp(f, 15, 120, 1))[:, 0]; ph = 2 * math.pi * np.cumsum(100.0 * jit) / SR
    y = np.zeros(L)
    for k in range(1, 56):
        fk = 100.0 * k; y += k ** -0.5 * (0.25 + 2.0 * bell(fk, 620, 2.2) + 1.6 * bell(fk, 1750, 2.8) + 1.1 * bell(fk, 3100, 3.2)) * lp(fk, 5200, 2) * np.sin(k * ph)
    y *= (1 + 0.22 * np.sin(2 * math.pi * 50 * u + 0.6)) * (1 + 0.12 * noise_shaped(L, rng, lambda f: bp(f, 30, 400, 1))[:, 0])
    env = np.minimum(u / 0.002, 1.0) * (1 - 0.12 * np.minimum(u / dur, 1.0)) * (1 - smoothstep((u - dur) / 0.012))
    y = y / (np.max(np.abs(y)) + 1e-9) * env
    place(y, 0.0, burst(1024, rng, 0.003, 500, 4200), 0.45); place(y, dur + 0.004, burst(1024, rng, 0.004, 400, 3200) + 0.5 * modal(1024, [620, 1750], [0.012, 0.006], [1.0, 0.6]), 0.4)
    return y

def step_kernels(rng, L, weight=1.0):
    """Five heels and five soles for each foot, on polished concrete (the recipe of hs_layers.layer_steps; weight > 1 is a heavier
    walker: lower, longer, the click of its heel duller)."""
    w = weight
    def heel(j):
        return (modal(L, [rng.uniform(95, 125) * j / w, rng.uniform(190, 240) * j / w, rng.uniform(900, 1300) / w ** 0.5, rng.uniform(2200, 2900) / w ** 0.5, 3600 / w ** 0.5],
                      np.array([0.022, 0.014, 0.005, 0.003, 0.008]) * w, [0.7, 0.45, 0.8, 0.5, 0.1]) + 1.2 * burst(L, rng, 0.0012 * w, 1200 / w, 5000 / w))
    def sole(j):
        return (0.5 * burst(L, rng, 0.016 * w, 500 / w, 3500 / w, attack=0.004) + modal(L, [rng.uniform(140, 180) * j / w], [0.015 * w], [0.3])
                + 0.06 * burst(L, rng, 0.03, 2000, 6000, attack=0.01) * (rng.random() < 0.5))
    bank = [[(heel(j), sole(j)) for _ in range(5)] for j in (1.0, 0.94)]
    k = 1.0 / np.mean([np.max(np.abs(h)) for ft in bank for h, _ in ft])
    return [[((k * h).astype(np.float32), (k * s).astype(np.float32)) for h, s in ft] for ft in bank]

def layer_cell(C):
    """The holding cell. The room: a ventilation duct (a rumble with the duct's own notes at 47, 71 and 94 Hz), the transformer of
    its lamps, a little air, and the wall terminal's tube (its 50 Hz raster buzz and a trace of the line whistle). The rain: the
    roof slab drumming under it, dull, swelling with the gusts, and single drops on the thick glass of the slit, each a soft tap.
    When the door has slid open the corridor's air is in the room. Everything that happens here is dry and close, in the cell's
    own short reflections: 'blip' (the terminal's blip as the notice starts, then the faint tick of each character while it
    prints, for the cue's `dur`), 'buzzer' (the call), 'relay' (two contacts and the lamp's glass), 'lock' (a solenoid draws the
    bolt: a clack, the bolt's end seating, the door's plate ringing a little), span 'door' (rollers on a track under a heavy leaf:
    a rumble that follows the leaf's speed, the wheels ticking over the track's joints, a faint singing of steel, and the buffer
    at the end), 'cstep' (a footfall), 'servo' with room 'cell' (see layer_body).
    Nominal: the buzzer peaks at 1.0 at gain 1; the room and the rain together have an RMS of 0.05."""
    n = C.n; out = np.zeros((n, 2), np.float32); D = C.dur; cells = runs(C.cues, 'cell')
    if not cells: return out
    kr = C.rng('cell:kernels'); K = 2048
    tap = np.stack([modal(K, [kr.uniform(520, 980), kr.uniform(1150, 1900)], [kr.uniform(0.007, 0.014), kr.uniform(0.004, 0.008)], [1.0, 0.45]) + 0.25 * burst(K, kr, 0.0012, 900, 3500) for _ in range(12)])
    dry = np.zeros((n + 2 * SR, 2), np.float32); ir = cell_ir()
    doors = runs(C.cues, 'door')
    for si, (a, b, g0) in enumerate(cells):
        rng = C.rng('cell%d' % si); a0, L, mc = _local(C, a, b); u = a0 + np.arange(L) / SR; p = np.arange(960) / SR
        duct = noise_shaped(L, rng, lambda f: hp(f, 24, 2) * lp(f, 150, 2) * (1 + 1.6 * bell(f, 47, 9) + 1.2 * bell(f, 71, 9) + 0.8 * bell(f, 94, 10)), ch=2)
        duct *= (1.0 + 0.15 * lfo(L, rng, 0.05, 0.3))[:, None]
        hum = np.zeros(L); t = np.arange(L) / SR
        for f0, am in ((50.0, 1.0), (50.043, 0.6)):
            for k, d in enumerate((-4, 0, -12, -10, -22, -18), 1): hum += am * float(db(d)) * np.sin(2 * math.pi * f0 * k * t + rng.uniform(0, 6.283))
        hum /= rms(hum)
        air = noise_shaped(L, rng, lambda f: hp(f, 500, 1) * lp(f, 5200, 2) * (np.maximum(f, 100.0) / 1000.0) ** -0.5, ch=2)
        raster = sum(k ** -1.3 * np.sin(2 * math.pi * 50 * k * p + rng.uniform(0, 6.283)) for k in range(3, 25)); raster = np.tile(raster / rms(raster), L // 960 + 1)[:L]
        whine = np.sin(2 * math.pi * 15625.0 * t + 1.5 * lfo(L, rng, 0.05, 0.6))
        gust = np.exp(0.30 * smooth_noise(mc, rng, 0.04, 0.14) + 0.22 * smooth_noise(mc, rng, 0.14, 0.5)); gust = np.minimum(gust / gust.mean(), 1.6)
        slab = noise_shaped(L, rng, lambda f: bp(f, 55, 420, 2) * (1 + 0.8 * bell(f, 130, 3.0) + 0.5 * bell(f, 260, 3.0)), ch=2)
        slab *= (ctl_to_audio(gust ** 1.3, L) * (1.0 + 0.35 * noise_shaped(L, rng, lambda f: bp(f, 6, 30, 1))[:, 0]))[:, None]      # a drumming, not a hiss
        glass = _drops(L, mc, C.rng('cell:glass%d' % si), 16.0, 1.2, gust, tap, 0.5, pans=(-0.55,))
        glass = fft_filter(glass, lambda f: lp(f, 2200, 2))
        opened = np.zeros(L)
        for da, db_, _ in doors: opened = np.maximum(opened, smoothstep((u - da) / max(0.3, db_ - da)))
        room = 0.50 * duct + (0.20 * hum + 0.035 * raster + 0.008 * whine)[:, None] + 0.075 * air * (1 + 1.6 * opened)[:, None]
        rain = 0.52 * slab + glass * (0.20 / (rms(glass) + 1e-9))
        y = room + rain; y = fft_filter(y.astype(np.float32), lambda f: hp(f, 24, 2)); y *= BED * 0.05 / (rms((room + rain)[int(0.3 * SR):]) + 1e-9)      # (owner, 30 Nov: the bed is out, hs_core.BED: the duct, the hum, the tube, the rain on the slab)
        _put(out, a0, y * (g0 * place_window(u, a, b, D))[:, None])
    # ---- what happens in the room
    for i, e in enumerate(C.ev('buzzer')): place(dry, e['t'], buzzer_small(C.rng('cell:buzzer%d' % i), float(e.get('dur') or 0.42)).astype(np.float32), e['gain'], -0.25)
    tick = 0.5 * burst(2880, kr, 0.0004, 2000, 8000) + modal(2880, [2093.0, 3140.0], [0.012, 0.007], [0.6, 0.3]) * np.minimum(np.arange(2880) / 48.0, 1.0)      # the terminal's own blip (hs_layers.layer_crt)
    for i, e in enumerate(C.ev('blip')):
        r = C.rng('cell:blip%d' % i); place(dry, e['t'], (0.22 * tick).astype(np.float32), e['gain'], 0.3)
        for tk in np.arange(0.03, float(e.get('dur') or 0.0), 1 / 42.0): place(dry, e['t'] + tk + r.uniform(-0.003, 0.003), (0.035 * burst(480, r, 0.0005, 2500, 9000)).astype(np.float32), e['gain'] * r.uniform(0.6, 1.0), 0.3)
    for i, e in enumerate(C.ev('relay')):
        r = C.rng('cell:relay%d' % i); y = np.zeros(int(0.5 * SR))
        place(y, 0.0, 0.7 * burst(2400, r, 0.0005, 1500, 8000) + modal(2400, [1250, 2700, 560], [0.006, 0.003, 0.012], [0.6, 0.35, 0.5]))
        place(y, 0.007, 0.7 * (0.7 * burst(2400, r, 0.0005, 1500, 8000) + modal(2400, [1080, 2380, 500], [0.007, 0.003, 0.014], [0.6, 0.3, 0.5])))
        place(y, 0.11, modal(int(0.3 * SR), [3350, 4720], [0.05, 0.03], [0.05, 0.03]))                      # the lamp's glass as the filament changes
        place(dry, e['t'], (0.5 * y / np.max(np.abs(y))).astype(np.float32), e['gain'], 0.45)
    for i, e in enumerate(C.ev('lock')):
        r = C.rng('cell:lock%d' % i); Lk = int(0.9 * SR); v = np.arange(Lk) / SR; y = np.zeros(Lk)
        place(y, 0.0, 0.9 * burst(4096, r, 0.003, 500, 4500) + modal(4096, [182, 418, 965, 2280], [0.07, 0.045, 0.028, 0.012], [0.9, 0.8, 0.55, 0.3]))      # the bolt is drawn
        place(y, 0.085, 0.5 * (0.7 * burst(4096, r, 0.004, 400, 3000) + modal(4096, [150, 372, 840], [0.06, 0.04, 0.02], [0.9, 0.7, 0.4])))                 # and seats
        y += 0.55 * np.sin(2 * math.pi * (58 * v + 30 * 0.02 * (1 - np.exp(-v / 0.02)))) * (1 - np.exp(-v / 0.002)) * np.exp(-v / 0.09)                    # the weight of it in the frame
        y += modal(Lk, [311, 733, 1187], [0.22, 0.14, 0.09], [0.06, 0.04, 0.025]) * np.minimum(v / 0.004, 1.0)                                           # the door's plate rings a little
        place(dry, e['t'], (0.85 * fade_end(y, 0.2) / np.max(np.abs(y))).astype(np.float32), e['gain'], 0.5)
    for i, (a, b, g0) in enumerate(doors):
        r = C.rng('cell:door%d' % i); Dd = max(0.4, b - a); Ld = int((Dd + 0.9) * SR); v = np.arange(Ld) / SR; s = np.clip(v / Dd, 0, 1)
        speed = np.sin(math.pi * s) ** 0.8 * (v < Dd)                                                         # heavy: slow off the mark, a soft stop
        rumble = noise_shaped(Ld, r, lambda f: bp(f, 32, 230, 2) * (1 + 1.2 * bell(f, 74, 4) + 0.8 * bell(f, 148, 4)))[:, 0]
        wheel = np.cumsum(4.0 + 13.0 * speed) / SR; joints = np.maximum(0.0, np.sin(2 * math.pi * wheel)) ** 6      # the wheels over the track's joints
        sing = noise_shaped(Ld, r, lambda f: bell(f, 1130, 9) + 0.6 * bell(f, 2360, 10))[:, 0]
        motor = sum(k ** -0.9 * np.sin(2 * math.pi * 100 * k * v + r.uniform(0, 6.283)) for k in range(1, 9))
        y = 0.9 * rumble * speed * (1 + 0.8 * joints) + 0.05 * sing * speed ** 2 + 0.035 * motor * np.minimum(speed * 3, 1.0)
        y += 0.10 * noise_shaped(Ld, r, lambda f: bp(f, 700, 3200, 2))[:, 0] * joints * speed
        y = 0.10 * y / (rms(y[:int(Dd * SR)]) + 1e-9)
        place(y, Dd, modal(int(0.8 * SR), [47, 83, 131, 262], [0.14, 0.10, 0.06, 0.03], [1.0, 0.8, 0.5, 0.25]) + 0.3 * np.pad(burst(4096, r, 0.006, 250, 1800), (0, int(0.8 * SR) - 4096)), 0.17)      # the buffer
        place(dry, a, fade_end(y, 0.2).astype(np.float32), g0, 0.5)
    by = {}
    for e in C.ev('cstep'): by.setdefault(e['who'] or 'hero', []).append(e)
    for who, lst in by.items():
        r = C.rng('cell:steps:' + who); bank = step_kernels(r, int(0.22 * SR))
        for i, e in enumerate(lst):
            h, s = bank[i % 2][int(r.integers(5))]; g = e['gain'] * float(db(r.normal(0, 1.0))); pan = 0.15 + 0.06 * (1 if i % 2 else -1)
            place(dry, e['t'], h, 0.62 * g, pan); place(dry, e['t'] + r.uniform(0.085, 0.115), s, 0.62 * g, pan)
    for i, e in enumerate(x for x in C.ev('servo') if x.get('room') == 'cell'):
        y = servo(C.rng('cell:servo%d' % i), e); place(dry, e['t'] + servo_lead(y, e), y.astype(np.float32), 0.5 * e['gain'], 0.0)
    dry = dry[:n]; t = np.arange(n) / SR; w = np.zeros(n)
    for a, b, _ in cells: w = np.maximum(w, place_window(t, a, b, D))
    return (out + (dry + 0.9 * convolve_ir(dry, ir)) * w[:, None].astype(np.float32)).astype(np.float32)

# ===================================================================================================================== heavy
def layer_heavy(C):
    """'ostep': the overseer's footfall on the hall's polished concrete. The recipe of layer_steps for a machine a good deal
    heavier: everything a third lower and longer, and under the heel the slab itself, a thump that falls from 92 to 58 Hz. The sole
    comes down sooner than the candidate's (it walks faster). A `kind` of 'close' is the foot drawn up as it halts: the sole
    alone, no heel. The event gain is nearness (1 = 2.5 m from the camera), as for 'step'; the hall answers every one of them, so
    a far one is mostly its echo. Nominal: a step at gain 1 peaks near 1.0."""
    n = C.n; dry = np.zeros((n + SR, 2), np.float32); far = np.zeros((n + SR, 2), np.float32); send = np.zeros(n + SR, np.float32)
    evs = C.ev('ostep')
    if not evs: return np.zeros((n, 2), np.float32)
    rng = C.rng('heavy'); L = int(0.34 * SR); bank = step_kernels(rng, L, weight=1.38); v = np.arange(L) / SR
    slab = (np.sin(2 * math.pi * (58 * v + 34 * 0.03 * (1 - np.exp(-v / 0.03)))) * (1 - np.exp(-v / 0.003)) * np.exp(-v / 0.075)).astype(np.float32)
    servo_tick = (modal(L, [2750, 4150], [0.006, 0.004], [1.0, 0.6])).astype(np.float32)                    # the knee locking: it is a machine
    knock = (modal(L, [640, 1180, 1990], [0.012, 0.008, 0.005], [1.0, 0.7, 0.45]) * np.minimum(v / 0.0006, 1.0)).astype(np.float32)      # the heel's plate on the concrete: what a small loudspeaker has of the step
    bank = [[(h + 0.75 * knock, s) for h, s in ft] for ft in bank]
    norm = 1.0 / np.mean([np.max(np.abs(h + 0.62 * slab)) for ft in bank for h, _ in ft])                  # a heel with the slab under it peaks at 1.0
    for i, e in enumerate(evs):
        foot = 1 if e.get('foot') == 'R' else 0 if e.get('foot') == 'L' else i % 2; h, s = bank[foot][int(rng.integers(5))]
        g = e['gain']; gj = g * float(db(rng.normal(0, 0.7))); pan = 0.10 * (1 if foot else -1) - 0.12; nearness = float(np.clip((g - 0.25) / 0.4, 0.0, 1.0)); dt = rng.uniform(0.070, 0.092)
        close = e.get('kind') == 'close'
        # v11, THE COMING: in a step that carries `dist` with `by` every step is the same step (one heel and sole for both feet, no change of level from
        # one to the next but what its distance gives): a machine that does not vary, and a level and a brightness that rise shot by shot and never fall
        # back because a softer or duller step happened to be drawn. (The draws above are made all the same: other steps keep the sounds they had.)
        if e.get('by') and e.get('dist'): h, s = bank[0][0]; gj = g
        k = norm * ((0.55 * s + 0.35 * slab) if close else (h + 0.62 * slab)); s = norm * s; tick = 0.06
        # v11, THE COMING: a step that says how far the overseer is from the one it is coming for (`dist`, metres, with `by`) is dulled by that
        # distance too, so that it comes nearer in brightness as well as in level, shot by shot: open at 2.5 m, 1.6 kHz at 30 m. A cue without
        # them (every cue of v10) is made exactly as before.
        if e.get('by') and e.get('dist'):
            fc = float(np.clip(12000.0 * (2.5 / max(float(e['dist']), 2.5)) ** 0.8, 1400.0, 12000.0))
            k = fft_filter(np.asarray(k, np.float32), lambda f: lp(f, fc, 1)); s = fft_filter(np.asarray(s, np.float32), lambda f: lp(f, fc, 1)); tick *= float(lp(3400.0, fc, 1))
        for buf, w in ((dry, nearness), (far, 1.0 - nearness)):
            if w > 0:
                place(buf, e['t'], k, gj * w, pan)
                if not close: place(buf, e['t'] + dt, s, 0.9 * gj * w, pan); place(buf, e['t'] + 0.022, servo_tick, tick * gj * w, pan)
        place(send, e['t'], k, g ** 0.4)
        if not close: place(send, e['t'] + dt, s, 0.9 * g ** 0.4)
    far = fft_filter(far[:n], lambda f: lp(f, 3200, 1))
    out = dry[:n] + far + 2.5 * 0.75 * convolve_ir(send[:n], hall_ir('far'))
    return out.astype(np.float32)

# ===================================================================================================================== order
def horn(rng, dur, f0=100.0):
    """One alternating-current horn: a diaphragm driven against its stop twice in every cycle of the mains, so a pulse train at
    100 Hz and all its harmonics, through the horn's own resonances (430, 1150 and 2500 Hz); the stroke is never quite even, and
    every other one is a little harder (that is the 50 Hz in it). The harmonics' phases are spread, as a horn's throat spreads
    them: the same rasp without the needle on every stroke."""
    L = int((dur + 0.2) * SR); u = np.arange(L) / SR
    ph = 2 * math.pi * np.cumsum(f0 * (1 + 0.004 * noise_shaped(L, rng, lambda f: bp(f, 12, 90, 1))[:, 0])) / SR; y = np.zeros(L)
    for k in range(1, int(5600 / f0) + 1):
        fk = f0 * k; y += k ** -0.55 * (0.3 + 2.2 * bell(fk, 430, 2.0) + 1.5 * bell(fk, 1150, 2.5) + 0.9 * bell(fk, 2500, 3.0)) * lp(fk, 5000, 2) * np.sin(k * ph + rng.uniform(0, 6.283))
    y *= (1 + 0.18 * np.sin(2 * math.pi * (f0 / 2) * u + rng.uniform(0, 6.283))) * (1 + 0.10 * noise_shaped(L, rng, lambda f: bp(f, 25, 300, 1))[:, 0])
    y = np.tanh(1.6 * y / (rms(y) + 1e-9))                                           # the diaphragm is driven hard against its stop: it does not get louder, it gets harsher
    env = np.minimum(u / 0.005, 1.0) * (1 - 0.10 * np.minimum(u / dur, 1.0)) * (1 - smoothstep((u - dur) / 0.03))
    return y * env

def layer_order(C):
    """The hall's own voice. 'order': one blast of the horns high on the walls, 0.62 s unless the cue gives `dur`: two horns, at
    100 Hz and a minor second above it (106.7 Hz, the interval of 'Permission denied'), so every harmonic grinds against its
    neighbour; the relay's clack as it comes on and as it lets go; and the hall's reverberation, which rings on for three or four
    seconds after the blast has stopped. It is mixed forward of where physics would put it (the direct sound a little over the
    hall's answer), so that it barks and does not swell.
    'board': the board at the far end changes its line: a contactor's dull clunk a long way off and the hum of the new line coming
    up; where the cue lists `flicker` (the instants at which the line goes off and on again before it holds) the hum stutters with it.
    'sting': the rule lands. Struck glass on the rule's pitch (1280 Hz, as in the memo's marks), a second partial 4.6 Hz above it
    so that it beats slowly, cold upper partials, and no thump.
    Nominal: the order's blast has an RMS of 0.4 at gain 1 (it is a driven horn, flat-topped: its peaks are about 1.3); a board
    change peaks about 1.0; the sting about 0.4."""
    n = C.n; out = np.zeros((n + 7 * SR, 2), np.float32); orders = C.ev('order'); boards = C.ev('board'); stings = C.ev('sting'); swells = C.sp('redswell')
    if not (orders or boards or stings or swells): return out[:n]
    # v11 owner21 sound4: span 'redswell' { v }: THE HALL GOES RED (REMAIN SEATED; the owner: the Eye is voiceless). A low swell and nothing else: the mains under
    # the hall's lamp rows as they are driven red, 55 Hz and its fifth and octave, each a pair of partials a third of a hertz apart so that it turns slowly, a little
    # of the second octave so that a small loudspeaker has it too, and the breath of the roof under it; as loud at each instant as the hall is red (`v`, 0..1 across
    # the span: it comes up with the red, stands under the stare, dies as the red dies), smoothed over a fifth of a second so that it swells and never strikes.
    # Nominal: an RMS of 0.09 at gain 1 while the hall is fully red (at 0.16 it was the loudest thing in the scene, -20 dBFS in the mix: a swell is under the picture). No attack, no clack, no voice.
    for i, s in enumerate(swells):
        rng = C.rng('redswell%d' % i); d_ = float(s['b'] - s['a'])
        if d_ < 0.2: continue
        L = int((d_ + 1.2) * SR); v = np.arange(L) / SR; pr = np.asarray(s.get('v') or [1.0], np.float64)
        env = np.interp(v, (np.arange(len(pr)) + 0.5) / len(pr) * d_, pr, left=float(pr[0]), right=0.0) * np.clip(v / 0.25, 0, 1) * np.clip((d_ + 1.0 - v) / 1.0, 0, 1)
        k = int(0.2 * SR); env = np.convolve(np.pad(env, (k, k), mode='edge'), np.hanning(2 * k + 1) / np.hanning(2 * k + 1).sum(), mode='same')[k:-k]
        y = np.zeros(L)
        for f0, a_ in ((55.0, 1.0), (82.5, 0.62), (110.0, 0.5), (165.0, 0.2), (220.0, 0.12), (330.0, 0.05)):
            for det in (-0.17, 0.17): y += 0.5 * a_ * np.sin(2 * math.pi * (f0 + det * (f0 / 55.0) ** 0.5) * v + rng.uniform(0, 6.283))
        y = y * (0.9 + 0.1 * lfo(L, rng, 0.2, 0.9)) + 0.5 * rms(y) * noise_shaped(L, rng, lambda f: bp(f, 45, 260, 2))[:, 0] * (0.7 + 0.3 * lfo(L, rng, 0.3, 1.5))
        y *= env ** 1.3; body = y[env > 0.6 * env.max()] if env.max() > 0 else y; y *= 0.09 * float(s.get('gain', 1.0)) * float(np.max(pr)) / (rms(body) + 1e-9)
        st = np.stack([y, y], axis=1).astype(np.float32); wet = convolve_ir(np.pad(st, ((0, int(3.0 * SR)), (0, 0))), hall_ir('sky'), cross=0.35)
        _put(out, s['a'], 0.8 * np.pad(st, ((0, int(3.0 * SR)), (0, 0))) + 0.5 * wet * (rms(st) / (rms(wet[:L]) + 1e-9)))
    for i, e in enumerate(orders):
        rng = C.rng('order%d' % i); dur = float(e.get('dur') or 0.62); a_, b_ = horn(rng, dur, 100.0), horn(rng, dur, 106.667); L = len(a_)
        d = np.stack([a_ + 0.42 * b_, 0.42 * a_ + b_], axis=1)
        clack = 0.9 * burst(2048, rng, 0.004, 300, 3200) + modal(2048, [240, 610, 1480], [0.02, 0.012, 0.006], [0.6, 0.5, 0.3])
        for c in range(2): place(d[:, c], 0.0, clack, 0.5); place(d[:, c], dur + 0.01, clack, 0.3)
        d = 1.15 * np.tanh(d / 1.15)                                                 # the amplifier behind the horns has no more to give either: the two together are held under what one of them alone would reach
        pad = np.zeros((L + int(5.5 * SR), 2), np.float32); pad[:L] = d
        wet = convolve_ir(pad, hall_ir('sky'), cross=0.35); steady = rms(wet[int(min(0.35, 0.5 * dur) * SR):int(dur * SR)]) + 1e-9
        y = 0.75 * fft_filter(pad, lambda f: lp(f, 6000, 1)) + wet * (0.62 * rms(d[int(min(0.1, 0.2 * dur) * SR):int(dur * SR)]) / steady)
        y *= 0.4 * e['gain'] / (rms(y[int(min(0.1, 0.2 * dur) * SR):int(dur * SR)]) + 1e-9); _put(out, e['t'], y)      # set by its body, not by the clack that starts it
    send = np.zeros(n + 7 * SR, np.float32); dry = np.zeros((n + 7 * SR, 2), np.float32)
    for i, e in enumerate(boards):
        rng = C.rng('board%d' % i); L = int(1.6 * SR); v = np.arange(L) / SR; y = np.zeros(L)
        clunk = modal(8192, [112, 236, 468, 905, 1740], [0.09, 0.06, 0.035, 0.02, 0.01], [0.6, 0.8, 0.8, 0.6, 0.35]) + 0.8 * np.pad(burst(4096, rng, 0.004, 500, 3600), (0, 4096))      # a contactor the size of a fist, in a steel cabinet
        place(y, 0.0, clunk / np.max(np.abs(clunk)))
        buzz = sum(k ** -0.4 * (0.4 + 2.0 * bell(100.0 * k, 900, 1.6)) * np.sin(2 * math.pi * 100 * k * v + rng.uniform(0, 6.283)) for k in range(2, 31)); buzz /= np.max(np.abs(buzz))
        tog = [0.0] + [float(x) for x in (e.get('flicker') or [])]; on = np.zeros(L)
        for j in range(0, len(tog), 2):                                              # on from tog[j] to tog[j + 1]; the last time it stays on, and its hum settles
            t1 = tog[j + 1] if j + 1 < len(tog) else None
            on += (v >= tog[j]) * (1.0 if t1 is None else (v < t1)) * np.clip((v - tog[j]) / 0.004, 0, 1) * (np.exp(-np.maximum(v - tog[j] - 0.05, 0) / 0.32) if t1 is None else 1.0)
            if j > 0: place(y, tog[j], clunk / np.max(np.abs(clunk)), 0.28)
        y += 0.45 * buzz * np.clip(on, 0, 1)
        y = fade_end(y, 0.3); y *= 1.0 / np.max(np.abs(y))
        place(dry, e['t'], (0.6 * y).astype(np.float32), e['gain'], 0.0); place(send, e['t'], y.astype(np.float32), e['gain'])
    snd2 = np.zeros(n + 7 * SR, np.float32)
    for i, e in enumerate(stings):
        rng = C.rng('sting%d' % i); L = int(4.0 * SR); v = np.arange(L) / SR
        y = modal(L, [1280.0, 1284.6, 2566.0, 2970.0, 5440.0, 640.0], [1.3, 1.3, 0.7, 0.45, 0.2, 0.9], [0.5, 0.45, 0.22, 0.20, 0.07, 0.16], phases=[0, 0.4, 1.1, 2.0, 0.3, 0.9]) * np.minimum(v / 0.003, 1.0)
        y += 0.10 * np.pad(burst(4096, rng, 0.012, 2500, 9000), (0, L - 4096))
        y = fade_end(y, 1.0); y *= 0.42 / np.max(np.abs(y))
        place(dry, e['t'], (0.6 * y).astype(np.float32), e['gain'], 0.15); place(snd2, e['t'], y.astype(np.float32), e['gain'])
    out += dry + 4.0 * convolve_ir(send, hall_ir('far')) + 2.5 * convolve_ir(snd2, hall_ir('near'))
    return out[:n].astype(np.float32)

# ====================================================================================================================== body
def servo(rng, e):
    """One move of an arm (or, limb 'rise', of the whole body off a bench) by its motors: a small geared motor inside a shell.
    What is heard is the gear train, not a whistle: four mesh notes that are not harmonics of one another (1 : 1.37 : 2.11 : 3.05),
    each smeared over some tens of hertz because teeth are never evenly loaded, and a band of gear noise that the mesh chops;
    all of it through the shell (which keeps 300 Hz to 4 kHz and rings a little at 1.1 kHz). Pitch and level follow the speed of
    the move, which the cue gives as `v` (the speed at twelve instants, 1 = the fastest; without it a smooth rise and fall); the
    motor takes 35 ms to follow, so even a move that starts at full speed is heard to spin up; at low speed it is nearly silent.
    A small click as the joint locks at the end. The overseer's is the same thing a size larger: lower, rougher, and it stops with
    a clack. A move down (dir -1) is helped by the limb's own weight: softer and lower.
    Peak about 0.75 for a long fast move of the candidate's arm at gain 1 (make_sound.py's level for 'body' is set for that)."""
    dur = float(np.clip(e.get('dur') or 0.6, 0.08, 4.0)); L = int((dur + 0.3) * SR); u = np.arange(L) / SR
    big = e.get('who') == 'overseer'; rise = str(e.get('limb') or '').startswith('rise'); down = (e.get('dir') or 1) < 0
    v = e.get('v'); kc = np.arange(int((dur + 0.3) * 1000)) / 1000.0; x = np.clip(kc / dur, 0, 1)                    # the command, at 1 kHz
    cmd = (np.interp(x, (np.arange(len(v)) + 0.5) / len(v), np.asarray(v, float), left=float(v[0]), right=float(v[-1])) if v else np.sin(math.pi * x) ** 1.2) * (kc < dur)
    lag = np.exp(-np.arange(200) / 35.0); sp = np.interp(u, kc, np.convolve(cmd, lag / lag.sum())[:len(kc)])           # what the motor does
    f1 = 240.0 if rise else 380.0 if big else 760.0
    if down: f1 *= 0.84
    f = f1 * (0.5 + 0.5 * sp ** 0.6) * (1 + 0.004 * noise_shaped(L, rng, lambda fr: bp(fr, 8, 60, 1))[:, 0]); ph = 2 * math.pi * np.cumsum(f) / SR; y = np.zeros(L)
    for ratio, amp in ((1.0, 1.0), (1.37, 0.7), (2.11, 0.6), (3.05, 0.35)):
        y += amp * np.sin(ratio * ph + 1.1 * noise_shaped(L, rng, lambda fr: lp(fr, 45, 2))[:, 0] + rng.uniform(0, 6.283))
    lo, hi = (250, 1300) if rise else (320, 1800) if big else (800, 3400)
    gear = noise_shaped(L, rng, lambda fr: bp(fr, lo, hi, 2))[:, 0] * (1 + 0.6 * np.sin(ph))
    y = (0.30 * y + (0.20 if big else 0.14) * gear) * sp ** 1.3 * (0.72 if down else 1.0) * (1.5 if big else 1.0)
    y = fft_filter(y, lambda fr: bp(fr, 300 if not (big or rise) else 180, 4000, 2) * (1 + 0.8 * bell(fr, 1100, 2.5)))
    stop = (burst(2048, rng, 0.0015, 1500, 6000) + 0.6 * modal(2048, [1900, 3100], [0.004, 0.003], [1.0, 0.6])) if not big else (burst(2048, rng, 0.003, 500, 3600) + modal(2048, [700, 1500, 2600], [0.012, 0.008, 0.004], [1.0, 0.7, 0.4]))
    snap = big and dur < 0.4                                                          # a short hard move of the big arm: it is heard by how it stops
    g = float(e.get('gain') or 1.0); hard = max(g, 0.85) / max(g, 0.05) if snap else 1.0      # (however little the arm travels: a jab of a few centimetres stops as hard as a sweep)
    place(y, dur + 0.02, stop, (0.34 if big else 0.10) * (0.6 if down and not snap else 1.0) * (1.8 * hard if snap else 1.0) * float(np.clip(cmd.max(), 0.3, 1.0)))
    if snap: place(y, 0.0, stop, 0.2 * hard)                                          # and by the brake letting go as it starts
    return y * 0.78

def servo_lead(y, e, fc=150.0):
    """Where a servo's sound is laid against its cue (seconds, + = later), so that it is HEARD as the move is first SEEN.
    The cue (src/film/cues.js) is where the motor starts to turn: where the direction's curve starts to move. The pose eases that
    curve once more, so the arm is not seen to move for another 0.13 to 0.26 s after a slow start; and the sound swells from nothing
    with the speed, so it is not heard at once either. Left to themselves the two delays differ from move to move by up to 50 ms
    either way (and by 0.1 s for the rise from the bench). So the cue carries `seen`: how long after it the wrist (for the rise:
    the hips) has travelled one centimetre on the rig. This measures the rendered sound y: the instant its energy (2 ms windows,
    above fc) first reaches a tenth of the peak it has during the move, which is about where it can be heard; and returns
    seen minus that. A cue without `seen` (a film without the rig) is laid on its cue as before."""
    seen = e.get('seen')
    if seen is None: return 0.0
    dur = float(np.clip(e.get('dur') or 0.6, 0.08, 4.0)); z = hp_causal(np.asarray(y[:int(dur * SR) + 1], np.float64), fc); w = int(0.002 * SR)
    c = np.concatenate([[0.0], np.cumsum(z * z)]); en = c[w:] - c[:-w]
    if len(en) < 2 or en.max() <= 0: return 0.0
    heard = float(np.argmax(en >= 0.1 * en.max())) / SR + 0.001
    return float(np.clip(float(seen) - heard, -0.25, 0.25))

def servo_leads(C):
    """[(event, seconds)] for every servo of the cue file: where its sound is laid against its cue (for a check that looks for the
    parts of a servo's sound: its swell, the click of its joint locking)."""
    out = []
    for i, e in enumerate(x for x in C.ev('servo') if x.get('room') != 'cell'): out.append((e, servo_lead(servo(C.rng('servo%d' % i), e), e)))
    for i, e in enumerate(x for x in C.ev('servo') if x.get('room') == 'cell'): out.append((e, servo_lead(servo(C.rng('cell:servo%d' % i), e), e)))
    return out

def layer_body(C):
    """What a body does with its hands, close: the hall is hardly in it.
    'servo' (not those with room 'cell', which layer_cell makes): see servo(); it is laid so that it is heard as the move is first
    seen (servo_lead()).
    'take': the pen picked up off the desk: the barrel's end ticks on the wood as the fingers close and lift it (the laying-down
    of layer_pen, backwards and much lighter).  'paper': a hand laid on the sheet: a soft pat and a short slide.
    Thin stretches of the mix (the memo, a hush) are quiet for these too: make_sound.py brings them down there.
    Nominal: a long fast move of the candidate's arm at gain 1 peaks near 0.75 (the overseer's about 1.2); 'take' at gain 1 about
    1.0; 'paper' about 1.0."""
    n = C.n; dry = np.zeros((n + 5 * SR, 2), np.float32)
    evs = [e for e in C.ev('servo') if e.get('room') != 'cell']
    for i, e in enumerate(evs):
        big = e['who'] == 'overseer'; side = -1 if str(e.get('limb') or '').endswith('L') else 1; y = servo(C.rng('servo%d' % i), e)
        place(dry, e['t'] + servo_lead(y, e), y.astype(np.float32), e['gain'], (-0.35 if big else 0.0) + 0.12 * side)
    for i, e in enumerate(C.ev('take')):
        r = C.rng('take%d' % i)
        for dt, a, sc in ((0.0, 0.45, 1.25), (0.055, 1.0, 1.08), (0.10, 0.30, 1.0)):
            k = modal(4800, [1850 * sc, 3200 * sc, 245], [0.007, 0.005, 0.012], [0.5, 0.35, 0.35]) + 0.5 * burst(4800, r, 0.0007, 1500, 8000)
            place(dry, e['t'] + dt, (k / np.max(np.abs(k))).astype(np.float32), e['gain'] * a, 0.15)
        rub = noise_shaped(int(0.2 * SR), r, lambda f: bp(f, 1200, 6000, 2))[:, 0] * np.sin(math.pi * np.linspace(0, 1, int(0.2 * SR))) ** 2
        place(dry, e['t'] + 0.06, (0.16 * rub).astype(np.float32), e['gain'], 0.15)
    for i, e in enumerate(C.ev('paper')):
        r = C.rng('paper%d' % i); L = int(0.42 * SR); v = np.arange(L) / SR
        pat = noise_shaped(L, r, lambda f: bp(f, 500, 3600, 2) * (1 + bell(f, 1500, 1.5)))[:, 0] * np.minimum(v / 0.006, 1.0) * np.exp(-v / 0.035) + 0.3 * modal(L, [205, 330], [0.03, 0.02], [1.0, 0.5])
        slide = noise_shaped(L, r, lambda f: bp(f, 900, 5200, 2) * (1 + bell(f, 2400, 2.0)))[:, 0] * smoothstep((v - 0.06) / 0.08) * (1 - smoothstep((v - 0.2) / 0.2)) * np.maximum(0.2, 0.6 + 0.4 * noise_shaped(L, r, lambda f: bp(f, 60, 700, 1))[:, 0])
        y = pat / np.max(np.abs(pat)) * 1.0 + 0.16 * slide
        place(dry, e['t'] - 0.004, y.astype(np.float32), e['gain'], -0.2)
    dry = dry[:n]
    return (dry + 0.7 * convolve_ir(dry, desk_ir()) + 0.25 * convolve_ir(dry.mean(axis=1), hall_ir('near'))).astype(np.float32)

LAYERS = {'outside': layer_outside, 'cell': layer_cell, 'heavy': layer_heavy, 'order': layer_order, 'body': layer_body}
NEEDS = {'outside': (('farthunder',), ('ext',)), 'cell': (('blip', 'buzzer', 'relay', 'lock', 'cstep'), ('cell', 'door')), 'heavy': (('ostep',), ()),
         'order': (('order', 'board', 'sting'), ('redswell',)), 'body': (('servo', 'take', 'paper'), ())}
def active(cues):
    """The layers of this file that the cue file has anything for, in mix order (none for a cue file made before v10)."""
    ev = {e['type'] for e in cues['events']}; sp = {s['type'] for s in cues['spans']}
    return [k for k in LAYERS if ev & set(NEEDS[k][0]) or sp & set(NEEDS[k][1])]
