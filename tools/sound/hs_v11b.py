# hs_v11b.py: the sounds of v11's second round (the film as the owner's sixth block re-made it, 29 Nov), one function per layer, in the
# manner of hs_v11.py: everything is computed from noise and sinusoids, nothing is recorded, and the same cue file always gives the
# same audio. Every cue is written by src/film/cues.js (its block "round two"), which reads it off the running film.
#
#   from hs_v11b import LAYERS, active
#
# LAYERS
#   fly       the opening is one flight and the lens is a fly: span 'fly' { lens, where, v, vmax, pan, dist }: its wings (a wing-beat
#             of about 190 Hz that wanders, rises as it darts and is never quite steady); while it is the lens it is at the ear, once
#             it is seen it is as far and as far to one side as the lens has it; outside (where 'ext') the air past the lens, by the
#             lens's own speed, under which the wings are lost while it flies fast. 'land' (its feet on a shell: its wings stop),
#             'swat' (a flat hand on a helmet, shell on shell, in the cell's own short reflections), 'intake' (the lens passes in
#             between the blades of the intake: the air is squeezed, and the night is shut out behind it).
#             Not one of the hall's layers: it is heard in the exterior, the cell block and the cell.
#   detail    small things at a candidate's desk and in the hall, close and dry as the keys are:
#             'fopen' (the incident file opens: the glass goes black), span 'ftype' (a line is typed on the glass by the machine),
#             span 'fcount' { n } (a count runs up: n ticks, quick at first, slower as it comes to its number);
#             'keyblow' (a hand comes down on a key as a blow: the key, the keyboard's case, the desk under it);
#             'count' { n, red, last } (it counts its own ten answers: one small tick a box; from the sixth the tube's red is in it;
#             the last is lower and longer), 'held' (HELD BACK.: a dull low mark);
#             'handon' { kind 'mouse' | 'helmet' | 'keys' } (a hand laid on something, softly), span 'mmove' { v } (the mouse slid on
#             its mat: hs_new.mouse_move), 'wink' (one eye shuts: next to nothing), span 'air' (it holds a stretch: a breath of air
#             through its vents), 'neck' { dur, v, pan } (another candidate's head turns: its own small motor, as near and as far to
#             one side as the lens has it), span 'drag' { period, dist, pan } (a body dragged over the hall's floor by its wrists, far off:
#             heels on polished concrete, pulled a step at a time).
#   filling   the hall fills as the four walk in: 'fillwalk' { dur, steps } (every tread of everyone who arrives in one stretch of the picture, heard from its lens).
# What else round two needed is in hs_v11.py, in the places it belongs to: 'rattle' (a body that laughs: the corridor), span 'scrape'
# (its toes over the gangway's grating), the hit (a 'shove' that carries `hit`), the white (a 'well' span that carries `white`).
# And in make_sound.py: span 'rows' (THE COMING: the share of the rows ahead of the overseer that still type) and `in` / `out` on the
# exterior's and the cell's spans (the picture's own black at the joins of the flight).
# The owner asked for restraint: fewer, clearer sounds. Nothing here is louder or longer than its cause.
import math
import numpy as np
import hs_core
from hs_core import *
import hs_scenes, hs_new
from hs_layers import Ctx

EVENTS = ('land', 'swat', 'intake', 'rattle', 'fopen', 'count', 'held', 'keyblow', 'handon', 'wink', 'neck', 'fillwalk',
          'ftap', 'shutter', 'shutdown', 'risewave')      # (the pieces `taken` and `blow`: 'shutter', 'shutdown' and 'risewave' are made in hs_v11.py)
SPANS = ('fly', 'ftype', 'fcount', 'mmove', 'scrape', 'drag', 'rows', 'air', 'rub')
hs_core.EVENT_TYPES += tuple(k for k in EVENTS if k not in hs_core.EVENT_TYPES)
hs_core.SPAN_TYPES += tuple(k for k in SPANS if k not in hs_core.SPAN_TYPES)

def _curve(s, L, key='v', ref=None):
    """A span's profile (`key`: values across the span, 1 = `vmax`) as L audio samples, in the profile's own units (or 0..1 without vmax)."""
    v = np.asarray(s.get(key) or [1.0], np.float64) * float(s.get('vmax') or ref or 1.0)
    return np.interp((np.arange(L) + 0.5) / L, (np.arange(len(v)) + 0.5) / len(v), v)

# ====================================================================================================================== fly
WING_HZ = 190.0     # a house fly's wing-beat
def wings(rng, L, v, lens=True):
    """A fly's wings for L samples. v: how fast it flies (m/s) at every sample. The wing-beat is a buzz, not a tone: a fundamental
    near 190 Hz that wanders by a few per cent several times a second and rises when it darts (up to a fifth at 3 m/s), its
    harmonics falling off slowly (the wing is a membrane clapped twice a beat: the second harmonic is as strong as the first), a
    hiss of the wing's edge in time with it, and a tremor: no two tenths of a second alike. lens: it is at the ear (all of it,
    and the body's low hum); else it is seen, a little way off (thinner: nothing below 300 Hz). -> (L,) mono, RMS about 1."""
    vv = np.clip(np.asarray(v, np.float64), 0.0, 60.0)
    f = WING_HZ * (1.0 + 0.035 * lfo(L, rng, 1.5, 9.0) + 0.012 * lfo(L, rng, 12.0, 35.0)) * (1.0 + 0.2 * smoothstep(vv / 3.0))
    ph = 2 * math.pi * np.cumsum(f) / SR; y = np.zeros(L)
    for k in range(1, 22):
        a = (1.0 if k <= 2 else k ** -0.85) * (1.0 + 1.2 * float(bell(np.array([k * WING_HZ]), 2600.0, 1.4)[0]))
        y += a * np.sin(k * ph + rng.uniform(0, 6.283) + 0.5 * k * 0.02 * lfo(L, rng, 3.0, 20.0))
    edge = noise_shaped(L, rng, lambda fr: bp(fr, 2500, 9000, 2))[:, 0] * np.abs(np.sin(ph)) ** 3
    y = y / (rms(y) + 1e-9) + 0.22 * edge / (rms(edge) + 1e-9)
    y *= np.clip(1.0 + 0.22 * lfo(L, rng, 6.0, 18.0) + 0.12 * lfo(L, rng, 0.6, 3.0), 0.35, 1.8)
    y = fft_filter(y, (lambda fr: hp(fr, 120, 2) * lp(fr, 9000, 2)) if lens else (lambda fr: hp(fr, 320, 2) * lp(fr, 7000, 2)), pad=0.05)
    return y / (rms(y) + 1e-9)

V_AIR = 30.0        # the speed (m/s) at which the air past the lens is at its full level
def air_past(rng, L, v):
    """The air past a small thing that flies fast in the open: a rush between 150 Hz and 3 kHz that grows with the square of its
    speed (nothing under 3 m/s: indoors there is none), buffeted, never the same in both ears. v: m/s at every sample.
    -> (L, 2), RMS about 1 at V_AIR."""
    s = np.clip(np.asarray(v, np.float64) / V_AIR, 0.0, 1.4)
    low = noise_shaped(L, rng, lambda f: bp(f, 60, 400, 2), ch=2); mid = noise_shaped(L, rng, lambda f: bp(f, 400, 3200, 2) * (1 + 0.7 * bell(f, 900, 1.3)), ch=2)
    buff = np.clip(1.0 + 0.35 * lfo(L, rng, 1.5, 7.0), 0.3, 2.0); out = np.zeros((L, 2))
    for c in range(2): out[:, c] = (0.75 * low[:, c] * s ** 1.8 * buff + 0.65 * mid[:, c] * s ** 2.2) * (1.0 + 0.2 * lfo(L, rng, 0.2, 1.5) * (1 if c else -1))
    return out

def swat_kernel(rng):
    """Its own flat hand on its own helmet: shell on shell. -> (mono, pre): the contact is `pre` s into it. The arm through the air
    (a thin rush that rises, 90 ms), then the clack: no flesh in it, a hard flat slap with all its edge, the helmet's shell answering
    (four notes that die in a few hundredths: a bowl, damped by the head in it), and the hand's own shell. Peak 1.0."""
    pre = 0.09; L = int(0.5 * SR); y = np.zeros(L); n0 = int(pre * SR); u = np.arange(n0) / SR
    y[:n0] += 0.05 * noise_shaped(n0, rng, lambda f: bp(f, 500, 3500, 2))[:, 0] * (u / pre) ** 2.5
    k = 1.0 * burst(L - n0, rng, 0.0022, 700, 7500, attack=0.0002) + 0.9 * modal(L - n0, [640 * rng.uniform(0.96, 1.04), 1490, 2380, 3950], [0.030, 0.020, 0.012, 0.007], [0.9, 0.7, 0.5, 0.3])
    k += 0.5 * modal(L - n0, [1180, 2900], [0.008, 0.005], [0.6, 0.4]) + 0.45 * np.sin(2 * math.pi * 170 * np.arange(L - n0) / SR) * np.exp(-np.arange(L - n0) / SR / 0.028) * np.minimum(np.arange(L - n0) / 48.0, 1.0)
    y[n0:] += k / np.max(np.abs(k)); y = fade_end(y, 0.08)
    return y, pre

def layer_fly(C):
    """The fly. Nominal: its wings at the ear have an RMS of 0.06; seen, at a hand's length from the lens (gain 1), 0.05; the air
    past the lens at 30 m/s 0.14; the swat peaks at 0.8; the intake's air at 0.3."""
    n = C.n; out = np.zeros((n + 3 * SR, 2), np.float32); cell = np.zeros((n + 3 * SR, 2), np.float32)
    for i, s in enumerate(C.sp('fly')):
        L = int((s['b'] - s['a']) * SR)
        if L < 64: continue
        r = C.rng('fly:%d:%.3f' % (i, round(s['a'], 3))); v = _curve(s, L); lens = bool(s.get('lens')); where = s.get('where')
        w = wings(r, L, v, lens)
        # as it is the lens the buzz is drowned by the air it flies through once it flies fast (a tenth of it at 12 m/s)
        g = 0.06 / (1.0 + (v / 4.0) ** 2) if lens else 0.05 * float(s.get('gain') or 1.0) * min(1.0, 0.35 / max(float(s.get('dist') or 0.35), 0.12))
        e = np.minimum(np.arange(L) / (0.04 * SR), 1.0) * np.minimum((L - np.arange(L)) / (0.012 * SR), 1.0)      # (its wings stop in a hundredth of a second: it has landed)
        pan = 0.0 if lens else float(s.get('pan') or 0.0); gl, gr = pan_gains(pan); i0 = int(round(s['a'] * SR)); m = min(L, out.shape[0] - i0)
        y = (w * g * e)[:m]
        # (at the ear the two wings are not one point: a slow drift between the ears)
        dr = 0.25 * lfo(L, r, 0.3, 2.0)[:m] if lens else np.zeros(m)
        buf = cell if where == 'cell' else out
        buf[i0:i0 + m, 0] += (y * gl * (1.0 - dr)).astype(np.float32); buf[i0:i0 + m, 1] += (y * gr * (1.0 + dr)).astype(np.float32)
        if lens and where == 'ext':
            # (0.14, was 0.22: at 0.22 the air past the lens was the loudest sustained thing in the film, 5 to 8 dB over the tower's own wind and rain for five
            #  seconds, its crests on the master's limiter: measured on the build of 30 Nov 00:54. At 0.14 it stands with the tower's wind, not over it)
            a = air_past(r, L, v) * (0.14 * e)[:, None]; out[i0:i0 + m] += a[:m].astype(np.float32)
    for i, e in enumerate(C.ev('land')):
        r = C.rng('fly:land%d' % i); k = np.zeros(1024)
        for dt in sorted(r.uniform(0.0, 0.012, 6)): place(k, dt, burst(256, r, 0.0004, 3000, 11000), r.uniform(0.5, 1.0))
        place(cell, e['t'], (0.10 * k / np.max(np.abs(k))).astype(np.float32), e['gain'] * min(1.0, 0.3 / max(float(e.get('dist') or 0.3), 0.1)), float(e.get('pan') or 0.0))
    for i, e in enumerate(C.ev('swat')):
        k, pre = swat_kernel(C.rng('fly:swat%d' % i)); place(cell, max(0.0, e['t'] - pre), (0.8 * k).astype(np.float32), e['gain'], float(e.get('pan') or 0.0))
    for i, e in enumerate(C.ev('intake')):
        # the air squeezed between two blades: it swells over a third of a second to the instant the lens is between them, two chops as the blades pass
        r = C.rng('fly:intake%d' % i); pre = 0.34; d = float(np.clip(e.get('dur') or 0.25, 0.08, 0.6)); L = int((pre + d + 0.1) * SR); u = np.arange(L) / SR
        y = noise_shaped(L, r, lambda f: bp(f, 180, 1400, 2) * (1 + 1.2 * bell(f, 420, 3.0)), ch=2) * (smoothstep(u / pre) ** 2 * (1.0 - smoothstep((u - pre - d) / 0.1)))[:, None]
        for dt in (pre - 0.07, pre + 0.03): y += (0.9 * np.exp(-0.5 * ((u - dt) / 0.018) ** 2))[:, None] * noise_shaped(L, r, lambda f: bp(f, 90, 600, 2), ch=2)
        i0 = int(round((e['t'] - pre) * SR)); k0 = max(0, -i0); i0 = max(i0, 0); m = min(L - k0, out.shape[0] - i0)
        if m > 0: out[i0:i0 + m] += (0.3 * e['gain'] * y[k0:k0 + m] / (np.max(np.abs(y)) + 1e-9)).astype(np.float32)
    out = out[:n]; cell = cell[:n]
    if np.any(cell): out = out + cell + 0.5 * convolve_ir(cell, hs_scenes.cell_ir())
    return out.astype(np.float32)

# =================================================================================================================== detail
def keyblow_kernel(rng):
    """A hand brought down on one key as a blow (it shuts the file). The key bottoms hard, the keyboard's case takes it, the desk
    under it answers. -> mono, peak 1.0."""
    L = int(0.45 * SR); v = np.arange(L) / SR
    y = 1.0 * burst(L, rng, 0.0035, 900, 6500, attack=0.0002) + 0.8 * modal(L, [236 * rng.uniform(0.97, 1.03), 418, 815, 1620], [0.045, 0.03, 0.018, 0.009], [1.0, 0.8, 0.5, 0.3])
    y += 0.9 * np.sin(2 * math.pi * (84 * v + 38 * 0.02 * (1 - np.exp(-v / 0.02)))) * (1 - np.exp(-v / 0.002)) * np.exp(-v / 0.07)
    place(y, 0.055, 0.25 * burst(2048, rng, 0.0015, 1500, 7000))          # the key coming up again under the hand
    y = fade_end(y, 0.1); return y / np.max(np.abs(y))

def layer_detail(C):
    """Small things at a desk and in the hall (see the header). Nominal peaks at gain 1: 'fopen' 0.5, a typed character 0.12, a
    cell of the count 0.14, 'keyblow' 1.0, a count 0.55 (the tenth 0.75), 'held' 0.7, 'handon' 0.45, a mouse slid 0.06 RMS, 'wink'
    0.7 (a chirp of two notes: owner, 30 Nov), 'neck' 0.35, the drag 0.05 RMS, the breath of air 0.025 RMS, 'ftap' 0.09 (its tap 0.2), a hand that rubs a helmet 0.035 RMS."""
    n = C.n; dry = np.zeros((n + 3 * SR, 2), np.float32); far = np.zeros(n + 3 * SR, np.float32); r0 = C.rng('detail')
    side = {'hero': -0.28, 'glm54': -0.28, 'glm53': 0.2, 'kimi': -0.05, 'deepseek': -0.45}
    # ---- the incident file opens
    for i, e in enumerate(C.ev('fopen')):
        r = C.rng('detail:fopen%d' % i); L = int(0.3 * SR); v = np.arange(L) / SR
        y = 0.8 * burst(L, r, 0.0012, 1200, 7000) + 0.7 * np.sin(2 * math.pi * (95 * v + 60 * 0.03 * (1 - np.exp(-v / 0.03)))) * (1 - np.exp(-v / 0.002)) * np.exp(-v / 0.05)
        y += 0.2 * modal(L, [15625.0 / 8, 3350], [0.03, 0.02], [1.0, 0.5])
        place(dry, e['t'], (0.5 * y / np.max(np.abs(y))).astype(np.float32), e['gain'], -0.05)
    for i, s in enumerate(C.sp('ftype')):
        r = C.rng('detail:ftype%d' % i)
        for tk in np.arange(s['a'], s['b'] - 1e-6, 1 / 42.0): place(dry, tk + r.uniform(-0.002, 0.002), (0.12 * burst(480, r, 0.0005, 2500, 9000)).astype(np.float32), s['gain'] * r.uniform(0.7, 1.0), -0.05)
    for i, s in enumerate(C.sp('fcount')):
        r = C.rng('detail:fcount%d' % i); N = int(s.get('n') or 0) or max(1, int(round((s['b'] - s['a']) * 30)))
        for k in range(1, N + 1):
            tk = s['a'] + (s['b'] - s['a']) * (1.0 - (1.0 - k / N) ** (1 / 2.2)); last = k == N
            y = 0.14 * hs_new.flick(C.rng('detail:fcount%d:%d' % (i, k))) * (1.6 if last else 1.0)
            place(dry, tk, y.astype(np.float32), s['gain'] * r.uniform(0.75, 1.0), -0.05)
    # ---- a blow on a key
    for i, e in enumerate(C.ev('keyblow')): place(dry, e['t'], keyblow_kernel(C.rng('detail:keyblow%d' % i)).astype(np.float32), e['gain'], side.get(e['who'] or 'hero', -0.2) + 0.2)
    # ---- the count on its own sheet
    for i, e in enumerate(C.ev('count')):
        r = C.rng('detail:count%d' % i); last = bool(e.get('last')); red = bool(e.get('red')); L = int((0.5 if last else 0.16) * SR); v = np.arange(L) / SR
        y = 0.6 * np.pad(burst(1024, r, 0.0005, 2200, 9000), (0, L - 1024)) + modal(L, [784.0 if last else 1568.0, 2352.0 if last else 3136.0], [0.11 if last else 0.02, 0.05 if last else 0.01], [0.7, 0.3]) * np.minimum(v / 0.001, 1.0)
        if red:      # (the tube's red: its supply buzz under the tick, as under a red page of the files)
            d = 0.22 if last else 0.07; bz = sum(k ** -0.5 * (0.4 + 1.8 * float(bell(np.array([100.0 * k]), 1100, 1.6)[0])) * np.sin(2 * math.pi * 100 * k * v + r.uniform(0, 6.283)) for k in range(2, 30))
            y += 0.5 * bz / np.max(np.abs(bz)) * np.clip(v / 0.002, 0, 1) * np.clip((d - v) / 0.004, 0, 1)
        place(dry, e['t'], ((0.75 if last else 0.55) * y / np.max(np.abs(y))).astype(np.float32), e['gain'], -0.1)
    for i, e in enumerate(C.ev('held')):
        r = C.rng('detail:held%d' % i); L = int(0.7 * SR); v = np.arange(L) / SR
        y = np.sin(2 * math.pi * (52 * v + 34 * 0.03 * (1 - np.exp(-v / 0.03)))) * (1 - np.exp(-v / 0.004)) * np.exp(-v / 0.16) + 0.35 * burst(L, r, 0.012, 150, 1100, attack=0.003)
        bz = sum(k ** -0.5 * np.sin(2 * math.pi * 100 * k * v + r.uniform(0, 6.283)) for k in range(2, 24)); y += 0.3 * bz / np.max(np.abs(bz)) * np.clip(v / 0.003, 0, 1) * np.exp(-v / 0.12)
        place(dry, e['t'], (0.7 * fade_end(y, 0.2) / np.max(np.abs(y))).astype(np.float32), e['gain'], -0.1)
    # ---- a hand laid on something
    for i, e in enumerate(C.ev('handon')):
        r = C.rng('detail:handon%d' % i); kind = e.get('kind') or 'mouse'; L = int(0.2 * SR); v = np.arange(L) / SR
        if kind == 'keys':
            y = np.zeros(L)
            for dt in sorted(r.uniform(0.0, 0.035, 5)): place(y, dt, modal(1024, [r.uniform(1500, 2600), r.uniform(3200, 4800)], [0.004, 0.003], [1.0, 0.5]) + 0.5 * burst(1024, r, 0.0006, 1500, 7000), r.uniform(0.5, 1.0))
        elif kind == 'helmet':
            y = 0.7 * burst(L, r, 0.004, 400, 3200, attack=0.002) + modal(L, [660 * r.uniform(0.97, 1.03), 1520, 2400], [0.028, 0.018, 0.01], [0.8, 0.5, 0.25]) * np.minimum(v / 0.002, 1.0)
        else:
            y = burst(L, r, 0.012, 350, 2600, attack=0.004) + 0.5 * modal(L, [520 * r.uniform(0.95, 1.05), 1110], [0.014, 0.008], [1.0, 0.5]) * np.minimum(v / 0.003, 1.0)
        place(dry, e['t'], (0.45 * y / np.max(np.abs(y))).astype(np.float32), e['gain'], float(e['pan']) if e.get('pan') is not None else side.get(e['who'] or 'hero', -0.2))
    for i, s in enumerate(C.sp('mmove')):
        d = max(0.06, s['b'] - s['a']); y = hs_new.mouse_move(C.rng('detail:mmove%d' % i), d, s.get('v'))
        place(dry, s['a'], (0.6 * y).astype(np.float32), s['gain'], -0.3)
    for i, e in enumerate(C.ev('wink')):
        if e.get('room') == 'well': continue                                         # (round three: the wink on the gangway is made in the shaft: hs_v11c.well_extra)
        # (owner, 30 Nov, twelfth block: "His wink should have some sort of sound effect on it." It was a tick at 0.1, next to nothing. Now: the lid's own tick as it
        #  shuts (what it was), and on it a soft chirp of two notes, a fifth apart, the second as the lid is down (0.085 s: the eye shuts in two frames): G6 and D7,
        #  each a struck sine with a little of its octave, the second ringing on for a fifth of a second with a bright tail (D8 and the twelfth above D7). Peak 0.7.)
        r = C.rng('detail:wink%d' % i); L = int(0.75 * SR); v = np.arange(L) / SR; j = r.uniform(0.985, 1.015); y = np.zeros(L)
        tk = modal(1440, [2650 * r.uniform(0.97, 1.03), 4100], [0.005, 0.003], [1.0, 0.5]) + 0.4 * burst(1440, r, 0.0004, 3000, 9000); y[:1440] += 0.30 * tk / np.max(np.abs(tk))
        for t0, f0, tau, amp in ((0.0, 1567.98 * j, 0.040, 0.75), (0.085, 2349.32 * j, 0.110, 1.0)):
            u = np.maximum(v - t0, 0.0); env = (v >= t0) * (1 - np.exp(-u / 0.0025)) * np.exp(-u / tau); ph = 2 * math.pi * f0 * (u + 0.0006 * (1 - np.exp(-u / 0.02)))      # (a few cents up as it speaks)
            y += amp * env * (np.sin(ph) + 0.22 * np.sin(2 * ph + 0.4))
        u = np.maximum(v - 0.085, 0.0); y += (v >= 0.085) * (1 - np.exp(-u / 0.002)) * (0.16 * np.exp(-u / 0.16) * np.sin(2 * math.pi * 4698.64 * j * u) + 0.09 * np.exp(-u / 0.10) * np.sin(2 * math.pi * 7047.96 * j * u))
        y = fade_end(y, 0.1)
        place(dry, e['t'], (0.7 * y / np.max(np.abs(y))).astype(np.float32), e['gain'], 0.0)
    for i, s in enumerate(C.sp('air')):
        r = C.rng('detail:air%d' % i); L = int((s['b'] - s['a']) * SR); v = np.arange(L) / max(L, 1)
        if L < 256: continue
        y = noise_shaped(L, r, lambda f: bp(f, 900, 5200, 2) * (1 + 0.8 * bell(f, 2300, 2.0)), ch=2) * (np.sin(math.pi * v) ** 1.5 * (1.0 + 0.15 * lfo(L, r, 2.0, 9.0)))[:, None]
        i0 = int(round(s['a'] * SR)); m = min(L, dry.shape[0] - i0); dry[i0:i0 + m] += (0.025 * s['gain'] * y[:m]).astype(np.float32)
    # ---- (the pieces `taken` and `blow`) 'ftap': a fingertip on a sheet of paper that lies on a desk: soft, dull (kind 'tap': it taps the letter, a nail's worth harder).
    # span 'rub' { strokes, t0, len }: a hand rubs its own helmet: plastic over shell, soft: the palm swells and dies once for each stroke, there and back
    for i, e in enumerate(C.ev('ftap')):
        r = C.rng('detail:ftap%d' % i); L = int(0.09 * SR); tap = e.get('kind') == 'tap'
        if e.get('kind') == 'wrist':
            # v11 owner21 sound4: THE WRIST TAP (the proctor's forefinger on the back of its own wrist, where a watch would be: three of these): a fingertip's shell on a
            # forearm's shell. Small, hard and dry: the click of the contact, the forearm's tube answering (two close notes near 1.3 kHz and a higher one), a little of
            # its hollow under it; over in a twentieth of a second. Each a touch different (the finger never lands twice in one place). Peak 0.4 at gain 1 (at 0.16 it peaked at -20 dBFS in the mix, 13 dB under the arm's own motor a second before: three ticks nobody would hear).
            sc = r.uniform(0.96, 1.05); y = 0.8 * burst(L, r, 0.0012, 1400, 7500) + modal(L, [1310 * sc, 1385 * sc, 2950 * sc, 640 * sc], [0.011, 0.009, 0.005, 0.014], [0.7, 0.5, 0.35, 0.3])
            place(dry, e['t'], (0.4 * r.uniform(0.88, 1.0) * y / np.max(np.abs(y))).astype(np.float32), e['gain'], float(e['pan']) if e.get('pan') is not None else 0.0)
            continue
        y = 0.6 * burst(L, r, 0.003 if tap else 0.006, 500, 3200 if tap else 1800) + modal(L, [172 * r.uniform(0.95, 1.05), 320, 640], [0.02, 0.014, 0.008], [0.7, 0.4, 0.2])
        place(dry, e['t'], ((0.2 if tap else 0.09) * y / np.max(np.abs(y))).astype(np.float32), e['gain'], float(e['pan']) if e.get('pan') is not None else -0.2)
    for i, s in enumerate(C.sp('rub')):
        r = C.rng('detail:rub%d' % i); L = int((s['b'] - s['a']) * SR)
        if L < 256: continue
        pg0 = float(s['page'][0]) if s.get('page') else 0.0; t0 = float(s.get('t0', pg0)); ln = max(0.2, float(s.get('len') or (s['b'] - s['a'])))
        ph = np.clip((pg0 + np.arange(L) / SR - t0) / ln, 0.0, 1.0) * float(s.get('strokes') or 4); env = np.abs(np.sin(math.pi * ph)) ** 0.8
        y = noise_shaped(L, r, lambda f: bp(f, 1100, 5200, 2) * (1 + 1.1 * bell(f, 2400, 2.5)), ch=2) * (env * (0.75 + 0.25 * lfo(L, r, 8.0, 30.0)))[:, None]
        y += 0.25 * (noise_shaped(L, r, lambda f: bp(f, 380, 900, 2) * (1 + bell(f, 640, 4.0)))[:, 0] * env)[:, None]                 # the shell under the palm
        ed = np.minimum(np.arange(L) / (0.02 * SR), 1.0) * np.minimum((L - np.arange(L)) / (0.02 * SR), 1.0); gl, gr = pan_gains(float(s.get('pan') or 0.0))
        i0 = int(round(s['a'] * SR)); m = min(L, dry.shape[0] - i0); yy = 0.035 * float(s['gain']) * y[:m] * ed[:m, None] / (rms(y) + 1e-9)
        dry[i0:i0 + m, 0] += (gl * yy[:, 0]).astype(np.float32); dry[i0:i0 + m, 1] += (gr * yy[:, 1]).astype(np.float32)
    # ---- another candidate's head turns
    for i, e in enumerate(C.ev('neck')):
        y = hs_scenes.servo(C.rng('detail:neck%d' % i), {'dur': float(np.clip(e.get('dur') or 0.3, 0.1, 1.5)), 'who': e['who'], 'limb': 'head', 'dir': 1, 'v': e.get('v'), 'gain': 1.0})
        place(dry, e['t'], (0.45 * y).astype(np.float32), e['gain'], float(e.get('pan') or 0.0))
    # ---- a body dragged over the hall's floor, far off: heels on polished concrete, pulled a step at a time by the two that hold its wrists
    for i, s in enumerate(C.sp('drag')):
        r = C.rng('detail:drag%d' % i); L = int((s['b'] - s['a'] + 0.1) * SR); v = np.arange(L) / SR; per = float(s.get('period') or 0.64)
        if L < 256: continue
        pull = 0.45 + 0.55 * np.maximum(0.0, np.sin(2 * math.pi * v / per)) ** 1.5
        y = noise_shaped(L, r, lambda f: bp(f, 350, 2600, 2) * (1 + 1.3 * bell(f, 780, 4.0) + 0.9 * bell(f, 1450, 5.0)))[:, 0] * pull * np.maximum(0.25, 0.7 + 0.3 * noise_shaped(L, r, lambda f: bp(f, 20, 200, 1))[:, 0])
        y *= np.minimum(v / 0.08, 1.0) * np.minimum((L / SR - v) / 0.08, 1.0); g = float(s['gain']); pan = float(s.get('pan') or 0.0); gl, gr = pan_gains(pan)
        i0 = int(round(s['a'] * SR)); m = min(L, n + 3 * SR - i0); yy = (0.05 * g * y[:m]).astype(np.float32)
        dry[i0:i0 + m, 0] += 0.5 * gl * yy; dry[i0:i0 + m, 1] += 0.5 * gr * yy; far[i0:i0 + m] += yy
    dry = dry[:n]; far = far[:n]
    out = dry + 0.8 * convolve_ir(dry, desk_ir()) + 0.15 * convolve_ir(dry.mean(axis=1), hall_ir('near'))
    if np.any(far): out = out + 1.2 * convolve_ir(fft_filter(far, lambda f: lp(f, 3000, 1)), hall_ir('crowd'))
    return out.astype(np.float32)

FILL_LEVEL = 1.1    # the treads of the hall filling inside the layer (0.4 at first: the stem then lay 18 to 25 dB under the four's own footsteps in those shots)
def layer_filling(C):
    """The hall fills as the four walk in: 'fillwalk' { t, dur, steps: [[seconds into the stretch, metres to the right of the lens, metres in front of
    it, weight], ...] }: every tread of everyone who arrives in that stretch of the picture. Each is the film's own footstep (hs_scenes.step_kernels: a heel,
    then the sole), as loud and as far to one side as the lens has it and as late as sound takes to cross the hall; nobody is nearer than ten metres, so what
    is heard directly is dull, and most of it is the hall answering: a wash of feet up the hall, not a march (they do not walk in step: each has its own
    place in its own walk). The stretch's direct sound ends with the stretch, in the film's own 60 ms; the hall's answer rings on over the cut.
    Nominal: one tread 10 m from the lens peaks at about 0.07 (FILL_LEVEL)."""
    n = C.n; out = np.zeros((n + 8 * SR, 2), np.float32); evs = C.ev('fillwalk')
    if not evs: return out[:n]
    Lk = int(0.44 * SR); bank = hs_scenes.step_kernels(C.rng('filling:kernels'), int(0.3 * SR)); ks = []
    for foot in (0, 1):
        for var in range(5):
            h, s = bank[foot][var]; k = np.zeros(Lk); k[:len(h)] += 0.62 * np.asarray(h); place(k, 0.1, 0.62 * np.asarray(s)); ks.append(k)
    kern = np.stack(ks).astype(np.float32); nf = 1 << 18
    for wi, e in enumerate(evs):
        st = e.get('steps') or []
        if not st: continue
        rng = C.rng('filling:%d' % wi); dur = float(e.get('dur') or 3.0); L = int((dur + 0.35) * SR) + Lk; S = np.asarray([list(q) + [1.0] * (4 - len(q)) for q in st], np.float64)
        T = S[:, 0]; X = S[:, 1]; Z = S[:, 2]; A = S[:, 3] * rng.lognormal(0.0, 0.25, len(S)) * rng.choice([-1.0, 1.0], len(S)); KI = rng.integers(0, len(ks), len(S))
        d = np.sqrt(X * X + Z * Z + 1.0); T = T + d / 343.0; ok = (T >= 0.0) & (T < dur); T, X, A, KI, d = T[ok], X[ok], A[ok], KI[ok], d[ok]
        if not len(T): continue
        p = np.round(T * SR).astype(np.int64); pan = 0.9 * X / d; ang = (pan + 1.0) * (math.pi / 4); pos2 = np.stack([p, p], axis=1)
        amp2 = (A / np.maximum(d, 2.5) * math.sqrt(2))[:, None] * np.stack([np.cos(ang), np.sin(ang)], axis=1); near = d < 12.0; y = np.zeros((L, 2), np.float32)
        if near.any(): y += grains(L, pos2[near], KI[near], amp2[near], kern, nfft=nf, kern_mag=lambda f: lp(f, 5000, 1))
        if (~near).any(): y += grains(L, pos2[~near], KI[~near], amp2[~near], kern, nfft=nf, kern_mag=lambda f: lp(f, 2200, 1))
        cut = (1.0 - smoothstep((np.arange(L) / SR - (dur - EDGE)) / (2 * EDGE))).astype(np.float32)
        send = grains(L, p, KI, 0.06 * A, kern, nfft=nf)[:, 0] * cut; tail = np.zeros(L + int(6.0 * SR), np.float32); tail[:L] = send
        y = np.concatenate([y * cut[:, None], np.zeros((int(6.0 * SR), 2), np.float32)]) + convolve_ir(tail, hall_ir('crowd'))
        i0 = int(round(e['t'] * SR)); m = min(len(y), out.shape[0] - i0)
        if m > 0: out[i0:i0 + m] += (FILL_LEVEL * e['gain'] * y[:m]).astype(np.float32)
    return out[:n]

LAYERS = {'fly': layer_fly, 'detail': layer_detail, 'filling': layer_filling}
NEEDS = {'fly': (('land', 'swat', 'intake'), ('fly',)), 'filling': (('fillwalk',), ()),
         'detail': (('fopen', 'count', 'held', 'keyblow', 'handon', 'wink', 'neck', 'ftap'), ('ftype', 'fcount', 'mmove', 'drag', 'air', 'rub'))}
# level of each layer in the mix (dB on its nominal 1.0), in the manner of make_sound.LEVEL_DB
LEVEL_DB = {'fly': -14.0, 'detail': -13.0, 'filling': -13.0}
HALL_LAYERS = ('detail', 'filling')
def active(cues):
    """The layers of this file that the cue file has anything for, in mix order (none for a cue file made before round two)."""
    ev = {e['type'] for e in cues['events']}; sp = {s['type'] for s in cues['spans']}
    return [k for k in LAYERS if ev & set(NEEDS[k][0]) or sp & set(NEEDS[k][1])]
