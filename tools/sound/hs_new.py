# hs_new.py: the sounds v11's new scenes need and tools/sound does not have, in the manner of hs_layers.py and hs_scenes.py:
# everything is computed from noise and sinusoids, nothing is recorded, and the same cue file always gives the same audio.
# Written against tools/sound as it stood on 29 Nov 2026 between 16:14 and 18:04 (hs_core.py md5 dbdb5f89, hs_layers.py ec82b372,
# hs_scenes.py 86a62825 then 994562b3, make_sound.py 2d784ba9 then 34b4d318). It changes nothing there until the lines in
# lab/v11/voice/README.md (section 8) are added: lab/v11/voice/patch_make_sound.py shows them or applies them.
#
#   from hs_new import LAYERS, LEVEL_DB, active          # importing it adds its cue types to hs_core's lists
#   x = LAYERS['touch'](C)                               # (n, 2) float32 at 48 kHz, the whole film long (C = hs_layers.Ctx(cues))
#   k, pre = blow(rng_for('x'), 'helmet')                # or one sound alone: every function below returns its sound and says its level
#
# THE SOUNDS (functions)                                                                     and the cue that plays each
#   blow(rng, kind)            a hand on a shell. 'helmet': the overseer's flat blow across     event 'blow'   { t, gain, kind, room }
#                              the helmet (scene 8). 'punch': knuckles on a shoulder plate,
#                              in play (scene 3). 'grip': a hand closing on an upper arm
#                              (scene 14). 'pat': a hand or an arm laid on a shell (scenes 3, 12).
#   sit_body(rng, weight)      a body dropped into a steel-legged chair (scene 8)               event 'sit'    { t, gain, who, room }
#   mass_sit(rng, ...)         448 sit as one (scene 5)                                         event 'sitall' { t, gain, spread, kind }
#   mouse_click(rng, part)     a mouse button, down and up (scenes 6, 7, 9, 10, 11)             event 'mclick' { t, gain, kind, dur }
#   mouse_move(rng, dur, v)    the mouse pushed across the desk                                 span  'mmove'  { a, b, gain, v }
#   ui_error(rng, dur)         the terminal's own alarm as the red box comes up (scene 7)       event 'uierr'  { t, gain, dur }
#   stamp(rng)                 SETTLED struck on a page of the files (scene 11)                 event 'stamp'  { t, gain }
#   flick(rng)                 one page of the files thrown onto the glass (scene 11)           event 'flick'  { t, gain }
#   fall(rng, dur, ...)        a long fall down the storage shaft, heard with the one who       span  'fall'   { a, b, gain }
#                              falls (scene 15)
#   fall_end(rng, kind)        its end: 'far' (heard from above), 'near' (where it lands)        event 'fallend' { t, gain, kind }
#   grate_step(rng, weight)    a footfall on the gangway's steel grating (scene 15)             event 'gstep'  { t, gain, who, foot }
#   shaft_ir()                 the storage shaft's own reverberation                            (span 'shaft': the film is at the shaft)
#   corr_ir()                  the cell block's corridor                                        (span 'corr': the film is in the corridor)
# LAYERS
#   touch    'blow', 'sit'        close, in whichever room the cue names (room: 'hall' unless given; 'corr', 'shaft', 'cell')
#   mass     'sitall'             the whole hall
#   gui      'mclick', 'uierr', 'stamp', 'flick', span 'mmove'      at the desk, close and dry, as layer_keys
#   shaft    span 'shaft' (the place's own air), span 'fall', 'fallend', 'gstep'
#   corr     span 'corr' (the corridor's own air), and v10's 'cstep', 'buzzer', span 'door' and 'servo' (room 'corr') when they fall in it
# Every layer returns audio at the nominal level given in its docstring; LEVEL_DB has its level in the mix.
# PLACES. 'shaft' and 'corr' are added to hs_core.PLACE_TYPES: make_sound.py's own rule then holds for them (nothing of the hall is
# heard while the film is there). Everything random is seeded by name.
import math
import numpy as np
import hs_core
from hs_core import *

EVENTS = ('blow', 'sit', 'sitall', 'mclick', 'uierr', 'stamp', 'flick', 'fallend', 'gstep')
SPANS = ('mmove', 'fall', 'shaft', 'corr')
PLACES = ('shaft', 'corr')
hs_core.EVENT_TYPES += tuple(k for k in EVENTS if k not in hs_core.EVENT_TYPES)
hs_core.SPAN_TYPES += tuple(k for k in SPANS if k not in hs_core.SPAN_TYPES)
hs_core.PLACE_TYPES += tuple(k for k in PLACES if k not in hs_core.PLACE_TYPES)

def _peak(y, peak=1.0):
    return np.asarray(y, np.float64) * (peak / (np.max(np.abs(y)) + 1e-12))

def _thump(L, f_from, f_to, glide, attack, tau, phase=0.0):
    """A body of low sound whose pitch falls from f_from to f_to over about `glide` seconds (a mass set moving, then let go)."""
    v = np.arange(L) / SR
    return np.sin(2 * math.pi * (f_to * v + (f_from - f_to) * glide * (1 - np.exp(-v / glide))) + phase) * (1 - np.exp(-v / attack)) * np.exp(-v / tau)

# ===================================================================================================================== hands
BLOW_PRE = {'helmet': 0.15, 'punch': 0.07, 'grip': 0.0, 'pat': 0.0}
BLOW_PEAK = {'helmet': 1.0, 'punch': 0.42, 'grip': 0.5, 'pat': 0.16}
def blow(rng, kind='helmet'):
    """A hand meeting a shell. -> (sound, pre): mono; the contact is `pre` seconds into it (the arm is heard coming).
    'helmet'  the overseer's flat hand across a candidate's helmet. The arm through the air for 0.15 s (a thin rush that rises);
              the heel of the hand and, 2.6 ms later, the fingers (two cracks: hard shell on hard shell); the helmet itself, a
              hollow knock of six modes from 520 Hz to 3.9 kHz and the shell's dull noise between them, gone in hundredths of a second (a head is in
              it, and a lining); the visor shaken in its gasket (three higher partials, and two small after-knocks 7 and 16 ms
              later: a rattle); the hand's own duller body; and the weight of it: the head goes with the blow, a short thump that
              falls from 150 to 72 Hz (the knock, not the thump, is what a small loudspeaker has of it).
    'punch'   knuckles on a shoulder plate, in play: a shorter swing, one softer knock on a larger, deader shell (310 Hz to
              1.4 kHz), a little of the body under it, no rattle.
    'grip'    a hand closing on an upper arm: thumb and fingers land 11 ms apart on the arm's shell, the hand's lock ratchets
              three teeth, the arm's shell answers low.
    'pat'     a hand or a forearm laid on a shell without force: one soft, low knock and the short slide of shell on shell.
    Peak: helmet 1.0, punch 0.42, grip 0.5, pat 0.16 (make_sound's level for 'touch' is set for the blow)."""
    pre = BLOW_PRE[kind]; L = int((pre + 0.62) * SR); t = np.arange(L) / SR; y = np.zeros(L)
    if kind == 'helmet':
        s = np.clip(t / pre, 0, 1)
        air = noise_shaped(L, rng, lambda f: bp(f, 280, 1500, 2))[:, 0] * (1 - s) + noise_shaped(L, rng, lambda f: bp(f, 700, 3400, 2))[:, 0] * s
        y += 0.05 * air * s ** 2.2 * (t < pre)
        place(y, pre, burst(4096, rng, 0.0016, 1300, 7000), 0.80); place(y, pre + 0.0026, burst(4096, rng, 0.0022, 900, 5200), 0.42)
        shell = modal(int(0.3 * SR), [520, 790, 1180, 1750, 2600, 3900], [0.016, 0.013, 0.010, 0.007, 0.005, 0.0035], [0.9, 0.8, 0.62, 0.45, 0.3, 0.18], phases=rng.uniform(0, 6.283, 6))
        place(y, pre, shell * np.minimum(np.arange(len(shell)) / 24.0, 1.0), 0.85)
        place(y, pre, burst(4096, rng, 0.010, 450, 3200, attack=0.0005), 0.5)
        visor = modal(int(0.3 * SR), [2250, 3480, 5150], [0.034, 0.024, 0.014], [0.5, 0.36, 0.2], phases=rng.uniform(0, 6.283, 3))
        for dt, a in ((0.0, 0.20), (0.0071, 0.11), (0.0163, 0.06)): place(y, pre + dt, visor * np.minimum(np.arange(len(visor)) / 12.0, 1.0), a)
        for dt, a in ((0.0071, 0.10), (0.0163, 0.055)): place(y, pre + dt, burst(1024, rng, 0.0006, 2500, 9000), a)
        hand = modal(int(0.3 * SR), [185, 310], [0.028, 0.02], [0.5, 0.35]) + 0.5 * np.pad(burst(4096, rng, 0.012, 120, 700, attack=0.001), (0, int(0.3 * SR) - 4096))
        place(y, pre, hand, 0.35)
        place(y, pre, _thump(int(0.5 * SR), 150.0, 72.0, 0.025, 0.002, 0.045), 0.38)
    elif kind == 'punch':
        s = np.clip(t / pre, 0, 1); y += 0.03 * noise_shaped(L, rng, lambda f: bp(f, 350, 2200, 2))[:, 0] * s ** 2.2 * (t < pre)
        place(y, pre, burst(4096, rng, 0.0022, 800, 4500), 0.75)
        shell = modal(int(0.25 * SR), [310, 520, 860, 1380], [0.022, 0.016, 0.010, 0.006], [0.9, 0.7, 0.5, 0.3], phases=rng.uniform(0, 6.283, 4))
        place(y, pre, shell * np.minimum(np.arange(len(shell)) / 30.0, 1.0), 0.9)
        place(y, pre, _thump(int(0.3 * SR), 105.0, 70.0, 0.02, 0.003, 0.04), 0.3)
    elif kind == 'grip':
        for dt, a, sc in ((0.0, 0.8, 1.0), (0.011, 1.0, 0.9)):
            place(y, dt, burst(4096, rng, 0.002, 900, 5000), 0.45 * a)
            place(y, dt, modal(int(0.2 * SR), np.array([280, 470, 790, 1250]) * sc, [0.02, 0.015, 0.01, 0.006], [0.9, 0.7, 0.5, 0.3], phases=rng.uniform(0, 6.283, 4)), 0.8 * a)
        for j in range(3): place(y, 0.03 + 0.0085 * j, burst(1024, rng, 0.0005, 2400, 8000) + 0.5 * modal(1024, [3100, 4700], [0.003, 0.002], [1.0, 0.6]), 0.16 * (1.0 - 0.2 * j))
        place(y, 0.011, _thump(int(0.3 * SR), 110.0, 78.0, 0.02, 0.003, 0.035), 0.15)
    elif kind == 'pat':
        place(y, 0.0, burst(4096, rng, 0.004, 400, 2600, attack=0.0015), 0.5)
        place(y, 0.0, modal(int(0.2 * SR), [350, 610, 1000], [0.018, 0.012, 0.007], [0.9, 0.6, 0.35], phases=rng.uniform(0, 6.283, 3)) * np.minimum(np.arange(int(0.2 * SR)) / 60.0, 1.0), 0.8)
        Ls = int(0.16 * SR); u = np.arange(Ls) / SR
        place(y, 0.03, noise_shaped(Ls, rng, lambda f: bp(f, 900, 4200, 2))[:, 0] * np.sin(math.pi * u / 0.16) ** 2 * np.maximum(0.2, 0.6 + 0.4 * noise_shaped(Ls, rng, lambda f: bp(f, 60, 500, 1))[:, 0]), 0.12)
    else: raise ValueError(kind)
    return _peak(fade_end(y, 0.1), BLOW_PEAK[kind]), pre

def sit_body(rng, weight=1.0):
    """A body dropped into a steel-legged chair (it does not sit: it is put down). At 0 the seat takes the weight: a thump that
    falls from 108 to 62 Hz, the pressed-steel pan's own three notes, the shell of the thighs clacking on it; the legs skid a
    hand's width on the concrete (a stutter of the frame's resonances, the recipe of hs_layers.layer_chairs, 80 ms of it); 85 ms
    later the back meets the backrest (a second, lighter clack, and the frame again); the frame's joints groan under the load
    for a fifth of a second (a note that sinks from 430 to 300 Hz, sticking and slipping forty-odd times a second) and once
    more, faintly, as it settles. weight > 1 is a heavier body: lower and longer. -> mono, peak 1.0."""
    w = weight; L = int(1.0 * SR); y = np.zeros(L); v = np.arange(L) / SR
    y += 0.6 * _thump(L, 108.0 / w, 62.0 / w, 0.035, 0.004, 0.055 * w)
    place(y, 0.0, modal(int(0.4 * SR), np.array([128, 212, 345]) / w, np.array([0.06, 0.04, 0.025]) * w, [0.6, 0.5, 0.35], phases=rng.uniform(0, 6.283, 3)), 0.55)
    frame = modal(2400, [310, 540, 880, 1320, 2100], [0.012, 0.009, 0.007, 0.005, 0.003], [1.0, 0.8, 0.7, 0.45, 0.3])
    for dt, a, sc in ((0.0, 1.0, 1.0), (0.085, 0.6, 1.15)):
        clack = 0.6 * burst(4096, rng, 0.004, 600, 3800) + np.pad(modal(2400, np.array([640, 1120, 1850]) * sc, [0.012, 0.008, 0.005], [0.5, 0.36, 0.22], phases=rng.uniform(0, 6.283, 3)), (0, 4096 - 2400))
        place(y, dt, clack, 0.70 * a); place(y, dt, frame, 0.55 * a)
    Ds = 0.08; m = int(Ds * SR); ph = np.cumsum(rng.uniform(95, 120) + 40 * np.arange(m) / m) / SR; hit = np.nonzero(np.diff(np.floor(ph)) > 0)[0]
    ex = np.zeros(m + 2400); ex[hit] = rng.uniform(0.5, 1.0, len(hit)) * np.sin(math.pi * hit / m) ** 0.5
    place(y, 0.012, np.convolve(ex, frame)[:m + 2400], 0.40)
    place(y, 0.012, noise_shaped(m, rng, lambda f: bp(f, 1200, 6000, 2))[:, 0] * np.sin(math.pi * np.arange(m) / m), 0.09)
    for t0, dur, a in ((0.05, 0.19, 1.0), (0.33, 0.09, 0.35)):
        Lc = int(dur * SR); u = np.arange(Lc) / SR; f = (430.0 - 130.0 * u / dur) / w ** 0.5
        tone = np.sin(2 * math.pi * np.cumsum(f) / SR) + 0.5 * np.sin(2 * math.pi * 2.31 * np.cumsum(f) / SR + 1.0)
        slip = np.maximum(0.0, np.sin(2 * math.pi * np.cumsum(rng.uniform(36, 52) * (1 + 0.2 * np.sin(2 * math.pi * 3 * u))) / SR)) ** 3
        place(y, t0, tone * slip * np.sin(math.pi * u / dur) ** 1.5, 0.22 * a)
    return _peak(fade_end(y, 0.2))

# ====================================================================================================================== mass
def _scrape(rng, D, sc, L):
    """A chair drawn over polished concrete for D seconds (hs_layers.layer_chairs' recipe without its stop): the legs stick and
    slip 75 to 150 times a second and rattle the frame; friction hiss. L samples, peak 1."""
    u = np.arange(L) / SR; m = int(D * SR)
    rate = (rng.uniform(75, 100) + rng.uniform(25, 55) * (u / D)) * (1 + 0.12 * ctl_to_audio(smooth_noise(int((L / SR + 0.1) * CR) + 2, rng, 3, 25), L))
    ph = np.cumsum(rate) / SR; hit = np.nonzero(np.diff(np.floor(ph)) > 0)[0]; hit = hit[hit < m]
    lobes = (0.55 + 0.45 * np.abs(np.sin(math.pi * rng.uniform(1.5, 3.0) * u / D + rng.uniform(0, 3)))) * np.minimum(u / 0.03, 1.0) * (u < D) * (1 - smoothstep((u - (D - 0.04)) / 0.04))
    ex = np.zeros(L); ex[hit] = rng.uniform(0.5, 1.0, len(hit)) * lobes[hit]
    body = modal(2400, np.array([310, 540, 880, 1320, 2100]) * sc, [0.012, 0.009, 0.007, 0.005, 0.003], [1.0, 0.8, 0.7, 0.45, 0.3])
    y = np.convolve(ex, body)[:L]; y += 0.09 * np.max(np.abs(y)) * noise_shaped(L, rng, lambda f: bp(f, 1200, 6000, 2))[:, 0] * lobes
    return _peak(y)

MASS_L = int(0.52 * SR)
def mass_kernels(rng, V=6):
    """What one of the 448 does as it sits, V variants of each of four sounds, every row MASS_L samples:
    rows 0 .. V-1 the chair drawn in under it (a scrape 0.28 to 0.42 s long that ends 40 ms before the row's last sample is
    reached: `scrape_len` gives each one's length), V .. 2V-1 the body on the seat (a thump and the pan), 2V .. 3V-1 the shell
    on the seat (a clack), 3V .. 4V-1 the back on the backrest and the frame. -> (kernels (4V, MASS_L) float32, scrape_len (V,))"""
    L = MASS_L; K = np.zeros((4 * V, L)); slen = np.zeros(V)
    for k in range(V):
        sc = rng.uniform(0.88, 1.14); D = rng.uniform(0.28, 0.42); slen[k] = D
        K[k] = 0.2 * _scrape(rng, D, sc, L)
        th = _thump(L, rng.uniform(98, 118) / sc, rng.uniform(58, 68) / sc, 0.035, 0.004, rng.uniform(0.07, 0.10)) + 0.5 * modal(L, np.array([128, 212, 345]) * rng.uniform(0.9, 1.1), [0.06, 0.04, 0.025], [0.6, 0.5, 0.35], phases=rng.uniform(0, 6.283, 3))
        K[V + k] = 0.55 * _peak(th)
        cl = 0.6 * burst(L, rng, 0.004, 600, 3800) + modal(L, np.array([640, 1120, 1850]) * sc, [0.012, 0.008, 0.005], [0.5, 0.36, 0.22], phases=rng.uniform(0, 6.283, 3))
        K[2 * V + k] = 1.5 * _peak(cl)
        bk = 0.5 * burst(L, rng, 0.004, 700, 4200) + modal(L, np.array([310, 540, 880, 1320, 2100]) * sc, [0.012, 0.009, 0.007, 0.005, 0.003], [1.0, 0.8, 0.7, 0.45, 0.3], phases=rng.uniform(0, 6.283, 5))
        K[3 * V + k] = 1.0 * _peak(bk)
    return K.astype(np.float32), slen

def mass_sit(rng, spread=0.035, kind='sit', listener=(1.95, -36.6), hero=True, pre=0.75, post=6.5):
    """Four hundred and forty-eight sit as one. Every desk of the hall (hs_core.hall_desks) is a body and a chair at its real place:
    the chair drawn in under it, the body on the seat, the shell on the seat a moment later, the back on the backrest. They are
    machines and they move together: each lands within `spread` seconds (one standard deviation) of the same instant. What
    spreads it is the hall: the row beside the listener is heard 5 ms later, the far end 150 ms later, so the one great thump
    arrives as a front that rolls away down the hall, and the hall's own reverberation carries it on for seconds. Those within
    6 m are heard directly, left and right by their bearing; those to 17 m more dully; all of them drive the reverberation.
      kind    'sit' (as above), or 'stand': chairs pushed back and no thump (448 rise as one)
      hero    False leaves out the listener's own desk (when the film gives the protagonist a 'sit' or 'chair' of its own)
    -> (sound (L, 2), pre): the instant they land is `pre` seconds into it; `post` seconds of the hall follow. Peak 1.0."""
    desks = hall_desks(); dx = desks[:, 0] - listener[0]; dz = desks[:, 1] - listener[1]; d = np.sqrt(dx * dx + dz * dz + 0.25)
    keep = np.ones(len(d), bool) if hero else d > 1.0
    dx, dz, d = dx[keep], dz[keep], d[keep]; nd = len(d); V = 6; kern, slen = mass_kernels(rng, V)
    land = np.clip(rng.normal(0.0, spread, nd), -2.5 * spread, 2.5 * spread) + d / 343.0
    var = rng.integers(0, V, nd); strength = rng.lognormal(0.0, 0.2, nd)
    T, KI, I, A = [], [], [], []
    if kind == 'sit':
        parts = ((0, lambda i: land[i] - 0.05 - slen[var[i]], 1.0), (1, lambda i: land[i], 1.0), (2, lambda i: land[i] + rng.uniform(0.004, 0.02), 1.0), (3, lambda i: land[i] + rng.uniform(0.07, 0.11), 1.0))
    else:
        parts = ((0, lambda i: land[i], 1.3), (3, lambda i: land[i] + slen[var[i]] + rng.uniform(0.0, 0.05), 0.7))
    for row, when, a in parts:
        for i in range(nd): T.append(when(i)); KI.append(row * V + var[i]); I.append(i); A.append(a * strength[i])
    T = np.array(T) + pre; KI = np.array(KI); I = np.array(I); A = np.array(A) * rng.choice([-1.0, 1.0], len(T))
    L = int((pre + post) * SR); p = np.round(T * SR).astype(np.int64); pan = 0.9 * dx[I] / d[I]
    ang = (pan + 1.0) * (math.pi / 4); itd = np.round(pan * 30).astype(np.int64); pos2 = np.stack([p + np.maximum(itd, 0), p + np.maximum(-itd, 0)], axis=1)
    fore = np.where(d < 3.0, 1.8, np.where(d < 6.0, 1.3, 0.8))
    amp2 = (A * fore[I] / np.maximum(d[I], 1.6) * math.sqrt(2))[:, None] * np.stack([np.cos(ang), np.sin(ang)], axis=1)
    near = d[I] < 6.0; mid = (d[I] >= 6.0) & (d[I] < 17.0); nf = 1 << 18
    y_near = grains(L, pos2[near], KI[near], amp2[near], kern, nfft=nf)
    y_mid = grains(L, pos2[mid], KI[mid], amp2[mid], kern, nfft=nf, kern_mag=lambda f: lp(f, 5000, 1))
    send = grains(L, p, KI, A, kern, nfft=nf)[:, 0]
    wet = convolve_ir(send, hall_ir('crowd'))
    return _peak(y_near + y_mid + wet), pre

# ======================================================================================================================= gui
def mouse_click(rng, part='down'):
    """One half of a mouse click: a snap-action switch under a plastic button, in a shell the size of a bar of soap, on a desk.
    'down': the switch's leaf goes over centre (a tick with all its energy above 2.5 kHz, two partials at 3.9 and 5.6 kHz that
    are gone in 3 ms), the shell answers (1.15, 1.8 and 2.6 kHz) and the desk under it gives a small thud. 'up': the leaf goes
    back: softer, a little higher, no thud. -> mono, 60 ms; 'down' peaks at 1.0, 'up' at 0.55."""
    L = int(0.06 * SR); j = rng.uniform(0.96, 1.04)
    if part == 'down':
        y = 0.8 * burst(L, rng, 0.0006, 2500, 9000) + modal(L, [3900 * j, 5600 * j], [0.0025, 0.0018], [0.5, 0.3]) + modal(L, [1150 * j, 1780 * j, 2600 * j], [0.006, 0.0045, 0.003], [0.5, 0.35, 0.25]) + 0.3 * modal(L, [240], [0.010], [1.0])
        return _peak(y, 1.0)
    y = 0.8 * burst(L, rng, 0.0005, 3000, 10000) + modal(L, [4300 * j, 6100 * j], [0.002, 0.0015], [0.5, 0.3]) + 0.5 * modal(L, [1240 * j, 1920 * j, 2800 * j], [0.005, 0.004, 0.0025], [0.5, 0.35, 0.25])
    return _peak(y, 0.55)

def mouse_move(rng, dur, v=None):
    """The mouse pushed across the desk for `dur` seconds: the shell's feet sliding on the desk top (a soft hiss between 1.5 and
    6.5 kHz), the ball rolling under it (a small rumble between 150 and 600 Hz) and the ball's two rollers ticking round (a
    grain of clicks, 60 to 220 a second with the speed). All of it follows the speed of the hand, which the cue gives as `v`
    (speeds at any number of instants across the move, 1 = the fastest; without it one smooth push). -> mono; a full-speed push
    has an RMS of about 0.1 (it is a small sound: a click is 1.0)."""
    L = int((dur + 0.08) * SR); u = np.arange(L) / SR; x = np.clip(u / dur, 0, 1)
    sp = (np.interp(x, (np.arange(len(v)) + 0.5) / len(v), np.asarray(v, float)) if v is not None and len(v) else np.sin(math.pi * x) ** 1.2) * (u < dur)
    sp = boxcar(sp, int(0.02 * SR))
    slide = noise_shaped(L, rng, lambda f: bp(f, 1500, 6500, 2) * (1 + 0.8 * bell(f, 3200, 2.0)))[:, 0] * np.maximum(0.3, 0.7 + 0.3 * noise_shaped(L, rng, lambda f: bp(f, 20, 200, 1))[:, 0])
    roll = noise_shaped(L, rng, lambda f: bp(f, 150, 600, 2))[:, 0]
    ph = np.cumsum(60.0 + 160.0 * sp) / SR; hit = np.nonzero(np.diff(np.floor(ph)) > 0)[0]; ticks = np.zeros(L); tk = burst(96, rng, 0.0003, 5000, 12000)
    for i in hit:
        if sp[i] > 0.05 and i + 96 < L: ticks[i:i + 96] += tk * rng.uniform(0.5, 1.0) * sp[i]
    return 0.2 * (0.7 * slide * sp ** 1.2 + 0.22 * roll * sp + 0.25 * ticks)

def ui_error(rng, dur=0.46):
    """The terminal's own alarm as the red box comes up and the picture shakes. Its sounder is a small paper cone behind the
    case's grille, driven by two square waves a minor second apart (250 and 266.7 Hz: the interval of the film's 'Permission
    denied'), so the note grinds 17 times a second and its harmonics faster; two blats, 0.13 s and the rest of `dur`, 70 ms apart, cut
    square at both ends; the cone and the case pass 350 Hz to 4.5 kHz and ring at 900 and 2600 Hz (half the fundamental is lost: a rasp with the pitch of 250 Hz). Under it the tube: the
    picture is thrown about, so the deflection coils buzz (the 50 Hz raster's harmonics, shaken 14 times a second and dying
    over a third of a second) and the high tension ticks once as it starts. -> mono, peak 1.0."""
    L = int((dur + 0.5) * SR); u = np.arange(L) / SR; gate = np.zeros(L)
    for a, b in ((0.0, 0.13), (0.20, max(0.28, dur))):
        gate += np.clip((u - a) / 0.002, 0, 1) * np.clip((b - u) / 0.002, 0, 1)
    sq = lambda f0, ph: sum(np.sin(2 * math.pi * f0 * k * u + k * ph) / k for k in range(1, int(9000 / f0), 2))
    buzz = sq(250.0, rng.uniform(0, 6.283)) + 0.9 * sq(266.667, rng.uniform(0, 6.283))
    buzz = fft_filter(buzz * gate, lambda f: bp(f, 350, 4500, 2) * (1 + 1.6 * bell(f, 900, 2.5) + 1.2 * bell(f, 2600, 3.0)), pad=0.05)
    p = sum(k ** -1.1 * np.sin(2 * math.pi * 50 * k * u + rng.uniform(0, 6.283)) for k in range(3, 25))
    shake = p / rms(p) * (0.55 + 0.45 * np.sin(2 * math.pi * 14.0 * u)) * np.minimum(u / 0.004, 1.0) * np.exp(-u / 0.33)
    y = _peak(buzz) + 0.16 * shake
    place(y, 0.0, burst(1024, rng, 0.0004, 3000, 9000), 0.3)
    return _peak(fade_end(y, 0.1))

def stamp(rng):
    """SETTLED struck on a page: the screen draws a stamp and the terminal's printer head answers it. A solenoid throws a steel
    slug on a platen: one hard knock (a crack, the slug's 1.4 and 2.3 kHz), the platen's bar under it (210 and 340 Hz, damped: gone in
    a twentieth of a second, so that a run of them stays a run of blows), the return spring's tick 38 ms later. Made to be struck many times in a row, each one a little different.
    -> mono, 0.3 s, peak 1.0."""
    L = int(0.3 * SR); j = rng.uniform(0.95, 1.05); y = np.zeros(L)
    place(y, 0.0, burst(4096, rng, 0.0018, 700, 6000), 0.8)
    place(y, 0.0, modal(L, [1400 * j, 2300 * j, 3700 * j], [0.008, 0.005, 0.003], [0.6, 0.45, 0.25], phases=rng.uniform(0, 6.283, 3)), 0.7)
    place(y, 0.0, modal(L, [210 * j, 340 * j], [0.022, 0.016], [0.8, 0.5]) * np.minimum(np.arange(L) / 60.0, 1.0), 0.45)
    place(y, 0.0, _thump(L, 95.0, 60.0, 0.02, 0.002, 0.04), 0.4)
    place(y, 0.038, burst(1024, rng, 0.0006, 2500, 8000) + 0.5 * modal(1024, [3300 * j], [0.004], [1.0]), 0.14)
    return _peak(fade_end(y, 0.05))

def flick(rng):
    """One page of the files thrown onto the glass: the tube's beam jumps, so the deflection coils give a tick (a click with a
    1.9 kHz body) and the phosphor's new page lights with a breath of static (a hiss above 4 kHz that is gone in 30 ms).
    -> mono, 80 ms, peak 1.0 (it is mixed low: many of them make a flutter)."""
    L = int(0.08 * SR); j = rng.uniform(0.9, 1.1); u = np.arange(L) / SR
    y = 0.7 * burst(L, rng, 0.0008, 1200, 6000) + modal(L, [1900 * j, 2850 * j], [0.006, 0.004], [0.6, 0.3])
    y += 0.25 * noise_shaped(L, rng, lambda f: bp(f, 4000, 12000, 2))[:, 0] * np.minimum(u / 0.002, 1.0) * np.exp(-u / 0.012)
    return _peak(y)

# ===================================================================================================================== rooms
_IRS = {}
def corr_ir():
    """The cell block's corridor, 2.2 m wide, 2.6 m high (src/world/cell.js CELL.corridor) and 46 m long (a guess), painted concrete with a sealed floor: the box's own
    reflections (the side walls an arm's length away: a flutter) and a tail of about two seconds. (m, 2), relative to a dry 1.0
    for a source three metres off (the dimensions and decay times of lab/v11/voice/pa_hall.py, which puts the loudspeaker there)."""
    if 'corr' in _IRS: return _IRS['corr']
    rng = rng_for('ir:corr'); n = int(2.6 * SR); t = np.arange(n) / SR; ir = np.zeros((n, 2)); src, lis = (0.9, 1.2, 21.0), (1.3, 1.6, 24.0); d0 = math.dist(src, lis)
    for delay, g, o, cx in image_taps(src, lis, dims=(2.2, 2.6, 46.0), beta=((0.90, 0.90), (0.93, 0.86), (0.55, 0.55)), order=5):
        i = int(round((delay - d0 / 343.0) * SR))
        if 0 < i < n - 8: gl, gr = pan_gains(0.7 * cx); ir[i, 0] += g * d0 * gl * 0.6 * 0.8 ** (o - 1); ir[i, 1] += g * d0 * gr * 0.6 * 0.8 ** (o - 1)
    ir = fft_filter(ir, lambda f: lp(f, 6000, 1), SR, pad=0.02)
    tail = np.stack([decay_noise(n, rng, [(125, 2.3), (500, 2.0), (2000, 1.5), (8000, 0.7)]) for _ in range(2)], axis=1)
    tail *= smoothstep(t / 0.03)[:, None]; tail *= 0.45 / math.sqrt(np.sum(tail[:, 0] ** 2))
    ir = (ir + tail) * (1.0 - smoothstep((t - 2.2) / 0.4))[:, None]
    _IRS['corr'] = ir.astype(np.float32); return _IRS['corr']

SHAFT_RT = [(63, 6.0), (125, 5.6), (250, 5.2), (500, 4.6), (1000, 3.9), (2000, 2.8), (4000, 1.7), (8000, 0.9)]
def shaft_ir(length=7.5):
    """The cold-storage shaft: two walls of racks seven metres apart going down out of sight, a steel gangway across the top.
    Between the racks a sound goes to and fro (an echo every 20 ms, left and right in turn, each duller: a flutter that the ear
    hears as a hard metallic edge on everything), and the depth below answers late and long: a tail of six seconds in the
    bass, four at 1 kHz, that swells for a quarter of a second before it starts to die (the first of it has a long way to come
    back). (m, 2), relative to a dry 1.0."""
    key = ('shaft', length)
    if key in _IRS: return _IRS[key]
    rng = rng_for('ir:shaft'); n = int(length * SR); t = np.arange(n) / SR; ir = np.zeros((n, 2))
    for k in range(1, 15):
        i = int(k * 7.0 / 343.0 * SR); g = 0.55 * 0.72 ** (k - 1); c = k % 2; Lb = 24 + 10 * k; b = rng.standard_normal(Lb) * np.exp(-np.arange(Lb) / (Lb / 3.0)); b *= 1.0 / math.sqrt(np.sum(b * b))
        ir[i:i + Lb, c] += g * 0.8 * b; ir[i:i + Lb, 1 - c] += g * 0.35 * b
    ir = fft_filter(ir, lambda f: lp(f, 5200, 1), SR, pad=0.02)
    tail = np.stack([decay_noise(n, rng, third_octaves(SHAFT_RT)) for _ in range(2)], axis=1)
    tail = fft_filter(tail, lambda f: hp(f, 30, 2) * lp(f, 9000, 1), SR, pad=0.05); tail *= smoothstep(t / 0.25)[:, None]; tail *= 0.55 / math.sqrt(np.sum(tail[:, 0] ** 2))
    ir = (ir + tail) * (1.0 - smoothstep((t - (length - 0.5)) / 0.5))[:, None]
    _IRS[key] = ir.astype(np.float32); return _IRS[key]

# ===================================================================================================================== shaft
FALL_G, FALL_VT, RACK_H, RACK_A = 9.81, 54.0, 2.4, 1.7
# the fall's level inside layer_shaft (fall() itself is at RMS 1.0 at full speed): with LEVEL_DB['shaft'] it peaks the film's loudness as it ends
FALL_LEVEL = 0.22
# the lamps' hum at the instant of release, in fall()'s own units: FALL_LEVEL * FALL_HUM * (the hum's RMS, 0.88) = 0.065, the hum of the place's own air
# (layer_shaft), which it takes over from as the place is left behind
FALL_HUM = 0.335
def fall_speed(t):
    """Speed (m/s) and depth (m) of a body falling flat on its back from rest, with the air's drag: v = vt tanh(g t / vt), vt = 54 m/s."""
    return FALL_VT * np.tanh(FALL_G * t / FALL_VT), (FALL_VT ** 2 / FALL_G) * np.log(np.cosh(FALL_G * t / FALL_VT))

def fall(rng, dur):
    """A long fall down the storage shaft, heard with the one who falls (it falls on its back, its eyes on the light above).
    Everything follows the fall's own speed and depth (fall_speed: 10 m/s and 5 m down after one second, 27 m/s and 42 m after
    three, 43 m/s and 150 m after six):
      the air   past the body: a buffeting rumble under 260 Hz (it grows as the speed to the power 1.6 and shudders 2 to 9 times a
                second), a rush between 260 Hz and 2.4 kHz (power 2.2), a hiss above it (power 3: at first there is none).
      the racks every 2.4 m a level of dark units goes by, 1.7 m from the body, left and right in turn. Each is a gap in the wall:
                the rush swells and slackens once per level (4 a second after one second, 18 a second at the end: a flutter that
                tightens into a buzz), and each unit's own 100 Hz hum is heard coming up from below a little sharp, loudest
                and true as it passes, and flat as it goes away above (the Doppler shift: 8 % each way at 27 m/s).
      the light the lamps of the gangway hum at 100 Hz; as the body leaves them faster and faster their hum sinks (3 % flat
                after one second, 8 % after three: a semitone and a half), thins and is gone. It starts at the level the hum has
                in the place's own air (layer_shaft, which lets its air go as the fall begins), and it is kept audible longer
                than distance alone would allow (it falls as 1 / (1 + depth / 8 m)): it is the last of the world above.
    The units and the lamps are heard through the shaft (shaft_ir); the air is not: it is at the ear.
    -> (L, 2), `dur` seconds and 0.3 s more. Level: the air's RMS reaches about 1.0 at full speed (after six seconds; 0.3 after three)."""
    L = int((dur + 0.3) * SR); t = np.arange(L) / SR; v, depth = fall_speed(t); s = v / FALL_VT; mc = int((dur + 0.5) * CR) + 3
    buff = np.clip(1.0 + 0.4 * lfo(L, rng, 2.0, 9.0), 0.2, 2.2)
    low = noise_shaped(L, rng, lambda f: bp(f, 32, 260, 2), ch=2); mid = noise_shaped(L, rng, lambda f: bp(f, 260, 2400, 2) * (1 + 0.6 * bell(f, 700, 1.2)), ch=2); high = noise_shaped(L, rng, lambda f: bp(f, 2400, 10000, 2), ch=2)
    ph = np.cumsum(v / RACK_H) / SR
    gapL = (0.5 + 0.5 * np.cos(2 * math.pi * ph)) ** 3; gapR = (0.5 + 0.5 * np.cos(2 * math.pi * (ph + 0.5))) ** 3
    bal = np.clip(0.2 * lfo(L, rng, 0.2, 1.2), -0.5, 0.5)
    air = np.zeros((L, 2))
    for c, gap, bl in ((0, gapL, 1 + bal), (1, gapR, 1 - bal)):
        air[:, c] = (0.95 * low[:, c] * s ** 1.6 * buff + 0.80 * mid[:, c] * s ** 2.2 * (0.55 + 0.9 * gap) + 0.5 * high[:, c] * s ** 3.0 * (0.6 + 0.8 * gap)) * bl
    # ---- the units going by, and the lamps going away
    tone = np.zeros((L, 2)); nlev = int(depth[-1] / RACK_H) + 6; hk = np.array([1.0, 0.6, 0.35, 0.3, 0.16, 0.12, 0.07, 0.05])
    for k in range(1, nlev + 1):
        zk = k * RACK_H - 0.9; along = zk - depth; near = np.nonzero(np.abs(along) < 13.0)[0]
        if not len(near): continue
        a0, a1 = near[0], near[-1] + 1; al = along[a0:a1]; r = np.sqrt(RACK_A ** 2 + al ** 2)
        f0 = 100.0 * (1 + 0.006 * rng.standard_normal()); dop = 1.0 + (v[a0:a1] / 343.0) * (al / r); phk = 2 * math.pi * np.cumsum(f0 * dop) / SR
        amp = (RACK_A / r) ** 1.6 * smoothstep((13.0 - np.abs(al)) / 3.0); y = sum(h * np.sin((j + 1) * phk + rng.uniform(0, 6.283)) for j, h in enumerate(hk))
        gl, gr = pan_gains(-0.75 if k % 2 else 0.75); tone[a0:a1, 0] += gl * amp * y; tone[a0:a1, 1] += gr * amp * y
    phl = 2 * math.pi * np.cumsum(100.0 * (1.0 - v / 343.0)) / SR
    lamp = sum((j + 1) ** (-(1.0 + depth / 25.0)) * np.sin((j + 1) * phl + rng.uniform(0, 6.283)) for j in range(10)) / (1.0 + depth / 8.0)
    wet = convolve_ir((tone + 0.25 * lamp[:, None]).astype(np.float32), shaft_ir(), cross=0.3)
    y = air + 0.22 * tone + 0.10 * wet + (FALL_HUM * lamp)[:, None]
    ref = rms(air[int(min(dur, 6.0) * SR) - SR // 2:int(min(dur, 6.0) * SR)]) / (fall_speed(np.array([min(dur, 6.0)]))[0][0] / fall_speed(np.array([6.0]))[0][0]) ** 2.0
    return y / (ref + 1e-9)

def fall_end(rng, kind='far'):
    """The fall's end.
    'far'   heard from the gangway, or over black: it lands a long way down. Nothing sharp gets back up the shaft: a dull double
            blow (the body, and 60 ms later what it struck giving way), all of it under 700 Hz, a low thud that falls from 70 to
            36 Hz, a few pieces of steel going on down, and then the shaft itself answering for eight seconds.
    'near'  where it lands: the same blow with its top on (the shell breaking: a crack and a spray of small hard pieces), the
            rack's steel ringing at 140, 233, 371 and 590 Hz for half a second, and the shaft.
    -> (L, 2), nine seconds, peak 1.0. (To end the fall on the cut to black use neither: end the 'fall' span there. It stops in 12 ms.)"""
    L = int(9.0 * SR); t = np.arange(L) / SR; dry = np.zeros(L); far = kind == 'far'
    for dt, a in ((0.0, 1.0), (0.06, 0.6)):
        place(dry, dt, _thump(int(1.2 * SR), 70.0, 36.0, 0.05, 0.004, 0.32), 0.9 * a)
        place(dry, dt, np.pad(burst(8192, rng, 0.03, 60, 700, attack=0.002), (0, 0)), 0.8 * a)
        place(dry, dt, modal(int(0.8 * SR), [140, 233, 371, 590], [0.5, 0.36, 0.24, 0.15], [0.5, 0.4, 0.3, 0.2], phases=rng.uniform(0, 6.283, 4)) * np.minimum(np.arange(int(0.8 * SR)) / 96.0, 1.0), (0.12 if far else 0.4) * a)
    if not far:
        place(dry, 0.0, burst(8192, rng, 0.004, 900, 8000), 0.9)
        for tk in np.sort(rng.uniform(0.02, 0.5, 26)): place(dry, tk, burst(1024, rng, rng.uniform(0.0006, 0.002), 1500, 9000), rng.uniform(0.04, 0.2) * math.exp(-tk / 0.2))
    for tk in np.sort(rng.uniform(0.25, 2.4, 7)):
        place(dry, tk, modal(int(0.4 * SR), [rng.uniform(260, 520), rng.uniform(700, 1300)], [0.12, 0.06], [1.0, 0.5]) * np.minimum(np.arange(int(0.4 * SR)) / 48.0, 1.0), rng.uniform(0.02, 0.07) * math.exp(-tk / 1.2))
    if far: dry = fft_filter(dry, lambda f: lp(f, 700, 2))
    wet = convolve_ir(dry.astype(np.float32), shaft_ir(), cross=0.4)
    y = (0.45 if far else 1.0) * np.stack([dry, dry], axis=1) + (2.4 if far else 1.3) * wet
    return _peak(y * (1.0 - smoothstep((t - 8.0) / 1.0))[:, None])

def grate_step(rng, weight=1.0, foot=0):
    """One footfall on the gangway's steel grating: the heel's knock, the panel it lands on ringing (seven partials from 150 Hz
    to 1.9 kHz, the middle ones strongest, all of them gone within a quarter of a second: welded bar grating clanks, it does not chime), the panel rattling once in its frame
    14 ms later, and the sole. weight > 1 is the overseer (lower, longer). foot 0 / 1: left and right are tuned 6 % apart.
    -> mono, 0.9 s, peak 1.0 (the shaft's answer is put on by the layer)."""
    w = weight; j = (1.0, 0.94)[foot % 2] * rng.uniform(0.97, 1.03); L = int(0.9 * SR); y = np.zeros(L)
    ring = modal(L, np.array([152, 233, 371, 548, 815, 1260, 1930]) * j / w ** 0.5, np.array([0.10, 0.09, 0.08, 0.065, 0.05, 0.035, 0.022]) * w, [0.3, 0.55, 0.8, 0.7, 0.55, 0.4, 0.25], phases=rng.uniform(0, 6.283, 7))
    place(y, 0.0, ring * np.minimum(np.arange(L) / 30.0, 1.0), 0.8); place(y, 0.014, ring, 0.22)
    place(y, 0.0, burst(4096, rng, 0.0014 * w, 1000 / w, 5200 / w), 0.75); place(y, 0.014, burst(2048, rng, 0.001, 1800, 7000), 0.2)
    place(y, 0.0, _thump(int(0.3 * SR), 96.0 / w, 60.0 / w, 0.02, 0.002, 0.05 * w), 0.3)
    place(y, rng.uniform(0.075, 0.1), 0.5 * burst(4096, rng, 0.012 * w, 500 / w, 3200 / w, attack=0.004) + np.pad(modal(2048, [233 * j / w ** 0.5, 548 * j / w ** 0.5], [0.05, 0.03], [0.5, 0.3]), (0, 2048)), 0.35)
    return _peak(fade_end(y, 0.1))

# ==================================================================================================================== layers
def _room_send(room):
    """(impulse response, how much of a dry 1.0 goes into it) for an event's room."""
    if room == 'corr': return corr_ir(), 1.0
    if room == 'shaft': return shaft_ir(), 0.9
    if room == 'cell':
        import hs_scenes
        return hs_scenes.cell_ir(), 0.9
    return hall_ir('near'), 1.8

def _by_room(C, n, pad, items):
    """Sum events into one dry buffer per room and return dry + each room's answer. items: [(room, t, kernel, gain, pan)]."""
    out = np.zeros((n + pad, 2), np.float32)
    for room in sorted({it[0] for it in items}):
        dry = np.zeros((n + pad, 2), np.float32)
        for r, t, k, g, pan in items:
            if r == room: place(dry, t, np.asarray(k, np.float32), g, pan)
        ir, send = _room_send(room); out += dry + send * convolve_ir(dry, ir)
    return out[:n]

def layer_touch(C):
    """What bodies do to one another, close. 'blow' { t, gain, kind: 'helmet' | 'punch' | 'grip' | 'pat', room, pan }: t is the
    CONTACT (the arm's rush comes before it: see blow()). 'sit' { t, gain, who, room }: t is the instant the seat takes the
    weight; `who` 'overseer' is a heavier body. Each is heard in the room its cue names (the hall unless it says 'corr',
    'shaft' or 'cell'): dry, and that room's answer (the hall's is long: a blow in the silent hall rings for three seconds).
    Nominal: the helmet blow peaks at 1.0 at gain 1, a dropped body at 0.8; the others as blow() says."""
    n = C.n; items = []
    for i, e in enumerate(C.ev('blow')):
        kind = e.get('kind') or 'helmet'; k, pre = blow(C.rng('blow%d' % i), kind)
        items.append((e.get('room') or 'hall', e['t'] - pre, k, e['gain'], float(e.get('pan') if e.get('pan') is not None else -0.1)))
    for i, e in enumerate(C.ev('sit')):
        k = 0.8 * sit_body(C.rng('sit%d' % i), 1.38 if e['who'] == 'overseer' else 1.0)
        items.append((e.get('room') or 'hall', e['t'], k, e['gain'], float(e.get('pan') if e.get('pan') is not None else -0.1)))
    if not items: return np.zeros((n, 2), np.float32)
    return _by_room(C, n, 8 * SR, items).astype(np.float32)

def layer_mass(C):
    """'sitall' { t, gain, spread, kind: 'sit' | 'stand', hero }: all 448 at once (mass_sit). t is the instant they land (for
    'stand': the instant the chairs start back). spread: seconds, one standard deviation of how far apart they are (0.035).
    hero: false leaves the protagonist's own chair out. Nominal: peaks at 1.0 at gain 1; the hall carries it for six seconds."""
    n = C.n; out = np.zeros((n + 8 * SR, 2), np.float32)
    for i, e in enumerate(C.ev('sitall')):
        y, pre = mass_sit(C.rng('sitall%d' % i), float(e.get('spread') or 0.035), e.get('kind') or 'sit', hero=e.get('hero', True) is not False)
        i0 = int(round((e['t'] - pre) * SR)); k0 = max(0, -i0); i0 = max(i0, 0); m = min(len(y) - k0, out.shape[0] - i0)
        if m > 0: out[i0:i0 + m] += (e['gain'] * y[k0:k0 + m]).astype(np.float32)
    return out[:n]

def layer_gui(C):
    """The screen with folders, and the hand on its mouse: close and dry, as the keys are (a short reflection off the desk and the
    monitor, a little of the room, hardly any hall).
    'mclick' { t, gain, kind: 'click' | 'double' | 'down' | 'up', dur }: t is the button going down; 'click' lets it up `dur`
              seconds later (0.09); 'double' is two clicks 0.19 s apart (or `dur`).
    span 'mmove' { a, b, gain, v }: the mouse pushed across the desk (mouse_move).
    'uierr'  { t, gain, dur }: the terminal's alarm (ui_error). 'stamp', 'flick' { t, gain }: the files of scene 11.
    Nominal: a button going down peaks at 1.0 at gain 1; the alarm at 1.0; a stamp at 1.0; a page at 0.3; a push of the mouse has an RMS of 0.1."""
    n = C.n; dry = np.zeros((n + 2 * SR, 2), np.float32); r = C.rng('gui')
    for i, e in enumerate(C.ev('mclick')):
        kind = e.get('kind') or 'click'; g = e['gain'] * float(db(r.normal(0, 0.8))); hold = float(e.get('dur') or (0.19 if kind == 'double' else 0.09)); pan = 0.3
        seq = {'down': ((0.0, 'down'),), 'up': ((0.0, 'up'),), 'click': ((0.0, 'down'), (hold, 'up')), 'double': ((0.0, 'down'), (0.07, 'up'), (hold, 'down'), (hold + 0.07, 'up'))}[kind]
        for dt, part in seq: place(dry, e['t'] + dt, mouse_click(C.rng('mclick%d%s%.2f' % (i, part, dt)), part).astype(np.float32), g, pan)
    for i, s in enumerate(C.sp('mmove')):
        place(dry, s['a'], mouse_move(C.rng('mmove%d' % i), s['b'] - s['a'], s.get('v')).astype(np.float32), s['gain'], 0.3)
    for i, e in enumerate(C.ev('uierr')): place(dry, e['t'], ui_error(C.rng('uierr%d' % i), float(e.get('dur') or 0.46)).astype(np.float32), e['gain'], -0.05)
    for i, e in enumerate(C.ev('stamp')): place(dry, e['t'], stamp(C.rng('stamp%d' % i)).astype(np.float32), e['gain'], -0.05)
    for i, e in enumerate(C.ev('flick')): place(dry, e['t'], (0.3 * flick(C.rng('flick%d' % i))).astype(np.float32), e['gain'], -0.05)
    dry = dry[:n]
    return (dry + 0.8 * convolve_ir(dry, desk_ir()) + 0.15 * convolve_ir(dry.mean(axis=1), hall_ir('near'))).astype(np.float32)

def layer_shaft(C):
    """The storage shaft. Span 'shaft': the film is there. Its own air: the hum of hundreds of cold units, each a few hundredths
    of a hertz from the next, so the 100 Hz and its harmonics beat slowly and wander; a draught that rises from below every
    seven seconds or so and moans in the racks (two bands that trade places as it comes); the deep itself, a rumble under 60 Hz;
    cold steel ticking. Span 'fall' { a, b, gain, holes, since }: the fall, from the instant it is let go (fall()); the span's end
    cuts it off in 12 ms (the dark); `since`: seconds it has already been falling at `a` (0; for a second span after the film
    has cut away and come back: the fall is then picked up where it would be); `holes`: [[film s, film s], ...] stretches in which the fall is not heard at all (the flashes of
    what it has seen: a few frames of dead air, or of whatever other cue the film puts there; the fall goes on behind them). While it falls the place's own air is left behind (24 dB down within 0.7 s; it is back the instant
    the fall span ends, for a cut back up to the gangway: end the 'shaft' span with the fall if the film does not go back). 'fallend' { t, gain, kind: 'far' | 'near' }: fall_end(). 'gstep' { t, gain, who, foot }: a footfall
    on the gangway (grate_step: the overseers' are heavier), with the shaft's answer.
    Nominal: the place's air has an RMS of 0.1; the fall's air reaches an RMS of 0.22 after six seconds (FALL_LEVEL); an end peaks
    at 1.0, a step at 1.0."""
    n = C.n; out = np.zeros((n + 10 * SR, 2), np.float32); D = C.dur
    falls = runs(C.cues, 'fall')
    for si, (a, b, g0) in enumerate(runs(C.cues, 'shaft')):
        rng = C.rng('shaft%d' % si); a0 = max(0.0, a - 0.3); L = int(round((min(D, b + 0.3) - a0) * SR)); u = a0 + np.arange(L) / SR; t = np.arange(L) / SR; mc = int(L / SR * CR) + 3
        hum = np.zeros((L, 2))
        for q in range(9):
            f0 = 100.0 * (1 + 0.0009 * rng.standard_normal()); gl, gr = pan_gains(rng.uniform(-0.9, 0.9)); x = np.zeros(L)
            for k, d_ in enumerate((0, -5, -11, -15, -21, -26), 1): x += float(db(d_)) * np.sin(2 * math.pi * f0 * k * t + rng.uniform(0, 6.283))
            x *= 1.0 + 0.25 * lfo(L, rng, 0.02, 0.15); hum[:, 0] += gl * x; hum[:, 1] += gr * x
        hum /= rms(hum)
        deep = noise_shaped(L, rng, lambda f: hp(f, 18, 2) * lp(f, 60, 2), ch=2) * (1.0 + 0.2 * lfo(L, rng, 0.03, 0.2))[:, None]
        breath = (0.5 + 0.5 * np.sin(2 * math.pi * np.arange(mc) / CR / 7.1 - 1.2)) ** 2; sw = ctl_to_audio(np.clip(0.08 + 0.9 * breath * (1 + 0.3 * smooth_noise(mc, rng, 0.2, 1.0)), 0.04, 1.5), L)
        mixc = ctl_to_audio(np.clip(0.2 + 0.7 * breath, 0, 1), L)
        moan = noise_shaped(L, rng, lambda f: bell(f, 180, 3.0), ch=2) * (1 - mixc)[:, None] + noise_shaped(L, rng, lambda f: bell(f, 265, 3.5), ch=2) * mixc[:, None]
        air = noise_shaped(L, rng, lambda f: hp(f, 200, 1) * lp(f, 2400, 2), ch=2)
        dryt = np.zeros((L, 2))
        for tk in np.sort(rng.uniform(0.3, max(0.31, L / SR - 0.3), rng.poisson(0.6 * L / SR))): place(dryt, tk, modal(4800, [rng.uniform(900, 2600), rng.uniform(2800, 5200)], [0.02, 0.01], [1.0, 0.5]), rng.uniform(0.02, 0.07), rng.uniform(-0.8, 0.8))
        y = 0.55 * hum + 0.65 * deep + 0.5 * moan * sw[:, None] + 0.07 * air + dryt + 0.6 * convolve_ir(dryt.astype(np.float32), shaft_ir(), cross=0.4)
        y *= 0.1 / (rms((0.55 * hum + 0.65 * deep + 0.07 * air)[int(0.3 * SR):]) + 1e-9)
        left = np.ones(L)
        for fa, fb, _ in falls: left *= 1.0 - 0.94 * smoothstep((u - fa) / 0.7) * (1.0 - smoothstep((u - fb) / 0.06))
        i0 = int(round(a0 * SR)); m = min(L, out.shape[0] - i0); out[i0:i0 + m] += (y * (g0 * left * place_window(u, a, b, D))[:, None])[:m].astype(np.float32)
    for si, (a, b, g0) in enumerate(falls):
        # (`since`: the seconds it has already been falling at `a`, when the film cuts away from the fall and back into it)
        since = max([float(s_.get('since') or 0.0) for s_ in C.sp('fall') if abs(s_['a'] - a) < 2e-3] + [0.0])
        y = fall(C.rng('fall%d' % si), since + b - a)[int(round(since * SR)):]; L = len(y); u = np.arange(L) / SR
        y = y * (np.minimum(u / (0.05 if since == 0 else 0.012), 1.0) * (1.0 - smoothstep((u - (b - a - 0.012)) / 0.012)))[:, None]
        for sp_ in C.sp('fall'):
            for ha, hb in (sp_.get('holes') or []):
                if a <= ha < b: y = y * (1.0 - smoothstep((u - (ha - a - 0.008)) / 0.008) * (1.0 - smoothstep((u - (hb - a)) / 0.008)))[:, None]
        i0 = int(round(a * SR)); m = min(L, out.shape[0] - i0); out[i0:i0 + m] += (FALL_LEVEL * g0 * y[:m]).astype(np.float32)
    for i, e in enumerate(C.ev('fallend')):
        y = fall_end(C.rng('fallend%d' % i), e.get('kind') or 'far'); i0 = int(round(e['t'] * SR)); m = min(len(y), out.shape[0] - i0)
        if m > 0: out[i0:i0 + m] += (e['gain'] * y[:m]).astype(np.float32)
    steps = C.ev('gstep')
    if steps:
        dry = np.zeros((out.shape[0], 2), np.float32); r = C.rng('gstep')
        for i, e in enumerate(steps):
            foot = 1 if e.get('foot') == 'R' else 0 if e.get('foot') == 'L' else i % 2
            place(dry, e['t'], grate_step(C.rng('gstep%d' % i), 1.38 if e['who'] == 'overseer' else 1.0, foot).astype(np.float32), e['gain'] * float(db(r.normal(0, 0.8))), 0.1 * (1 if foot else -1))
        out += dry + 0.5 * convolve_ir(dry, shaft_ir(), cross=0.4)
    return out[:n]

def door_slide(rng, dur):
    """A cell's steel door sliding open, heard from the corridor (the recipe of hs_scenes.layer_cell's door, which is heard from
    inside): rollers on a track under a heavy leaf, a rumble that follows the leaf's speed (slow off the mark, a soft stop), the
    wheels ticking over the track's joints, a faint singing of steel, the buffer at the end. -> mono, dur + 0.9 s; the rolling has
    an RMS of 0.1 (the buzzer is 1.0)."""
    Dd = max(0.4, dur); Ld = int((Dd + 0.9) * SR); v = np.arange(Ld) / SR; s = np.clip(v / Dd, 0, 1); speed = np.sin(math.pi * s) ** 0.8 * (v < Dd)
    rumble = noise_shaped(Ld, rng, lambda f: bp(f, 32, 230, 2) * (1 + 1.2 * bell(f, 74, 4) + 0.8 * bell(f, 148, 4)))[:, 0]
    wheel = np.cumsum(4.0 + 13.0 * speed) / SR; joints = np.maximum(0.0, np.sin(2 * math.pi * wheel)) ** 6
    sing = noise_shaped(Ld, rng, lambda f: bell(f, 1130, 9) + 0.6 * bell(f, 2360, 10))[:, 0]
    y = 0.9 * rumble * speed * (1 + 0.8 * joints) + 0.05 * sing * speed ** 2 + 0.10 * noise_shaped(Ld, rng, lambda f: bp(f, 700, 3200, 2))[:, 0] * joints * speed
    y = 0.10 * y / (rms(y[:int(Dd * SR)]) + 1e-9)
    place(y, Dd, modal(int(0.8 * SR), [47, 83, 131, 262], [0.14, 0.10, 0.06, 0.03], [1.0, 0.8, 0.5, 0.25]) + 0.3 * np.pad(burst(4096, rng, 0.006, 250, 1800), (0, int(0.8 * SR) - 4096)), 0.17)
    return fade_end(y, 0.2)

def layer_corr(C):
    """Span 'corr': the film is in the cell block's corridor. Its own air: a long duct overhead (a rumble with the duct's notes at
    39, 58 and 77 Hz), the ballasts of a row of lamps (100 Hz and its harmonics from six places along the ceiling, never quite in
    step), the rain a long way off through the roof, a little air. And what v10 gave the cell, when its cue falls inside a 'corr'
    span, in the corridor's own long reflections instead (hs_scenes.layer_cell makes these only while the film is in a cell):
    'cstep' { t, gain, who } a footfall (the overseer's heavier), 'buzzer' { t, gain, dur } the wall buzzer, span 'door' { a, b }
    a cell's door sliding, heard from outside (door_slide), and 'servo' with room 'corr' (hs_scenes.servo: an arm, a head; laid
    by hs_scenes.servo_lead when the cue carries `seen`, as the hall's are).
    ('blow' and 'sit' with room 'corr' are layer_touch's.) Nominal: the air has an RMS of 0.05; the buzzer peaks at 1.0, a
    footfall at 0.6 (as in the cell: the same level in the mix)."""
    n = C.n; out = np.zeros((n, 2), np.float32); D = C.dur; corrs = runs(C.cues, 'corr')
    if not corrs: return out
    for si, (a, b, g0) in enumerate(corrs):
        rng = C.rng('corr%d' % si); a0 = max(0.0, a - 0.3); L = int(round((min(D, b + 0.3) - a0) * SR)); u = a0 + np.arange(L) / SR; t = np.arange(L) / SR
        duct = noise_shaped(L, rng, lambda f: hp(f, 22, 2) * lp(f, 140, 2) * (1 + 1.5 * bell(f, 39, 9) + 1.1 * bell(f, 58, 9) + 0.7 * bell(f, 77, 10)), ch=2) * (1.0 + 0.15 * lfo(L, rng, 0.05, 0.3))[:, None]
        hum = np.zeros((L, 2))
        for q in range(6):
            f0 = 100.0 * (1 + 0.0006 * rng.standard_normal()); gl, gr = pan_gains(rng.uniform(-0.8, 0.8)); x = np.zeros(L)
            for k, d_ in enumerate((0, -7, -9, -16, -15, -22, -24, -28), 1): x += float(db(d_)) * np.sin(2 * math.pi * f0 * k * t + rng.uniform(0, 6.283))
            hum[:, 0] += gl * x; hum[:, 1] += gr * x
        hum /= rms(hum)
        slab = noise_shaped(L, rng, lambda f: bp(f, 60, 380, 2), ch=2) * (1.0 + 0.3 * lfo(L, rng, 0.05, 0.4))[:, None]
        air = noise_shaped(L, rng, lambda f: hp(f, 400, 1) * lp(f, 4800, 2) * (np.maximum(f, 100.0) / 1000.0) ** -0.5, ch=2) * (1.0 + 0.3 * lfo(L, rng, 0.05, 0.25))[:, None]
        y = 0.55 * duct + 0.30 * hum + 0.22 * slab + 0.10 * air; y = fft_filter(y.astype(np.float32), lambda f: hp(f, 22, 2)); y *= 0.05 / (rms(y[int(0.3 * SR):]) + 1e-9)
        i0 = int(round(a0 * SR)); m = min(L, n - i0); out[i0:i0 + m] += (y * (g0 * place_window(u, a, b, D))[:, None])[:m].astype(np.float32)
    # ---- what happens there
    inside = lambda t: any(a <= t < b for a, b, _ in corrs)
    steps = [e for e in C.ev('cstep') if inside(e['t'])]; buzz = [e for e in C.ev('buzzer') if inside(e['t'])]; doors = [d for d in runs(C.cues, 'door') if inside(d[0])]
    servos = [e for e in C.ev('servo') if e.get('room') == 'corr']
    if not (steps or buzz or doors or servos): return out
    import hs_scenes
    dry = np.zeros((n + 3 * SR, 2), np.float32); by = {}
    for e in steps: by.setdefault(e['who'] or 'hero', []).append(e)
    for who, lst in sorted(by.items()):
        r = C.rng('corr:steps:' + who); bank = hs_scenes.step_kernels(r, int(0.3 * SR), weight=1.38 if who == 'overseer' else 1.0); side = {'hero': 0.0, 'glm54': 0.0, 'glm53': 0.2, 'kimi': -0.25, 'deepseek': -0.4, 'overseer': 0.45}.get(who, 0.1)
        for i, e in enumerate(lst):
            h, s = bank[i % 2][int(r.integers(5))]; g = e['gain'] * float(db(r.normal(0, 1.0))); pan = side + 0.06 * (1 if i % 2 else -1)
            place(dry, e['t'], h, 0.62 * g, pan); place(dry, e['t'] + r.uniform(0.085, 0.115), s, 0.62 * g, pan)
    for i, e in enumerate(buzz): place(dry, e['t'], hs_scenes.buzzer_small(C.rng('corr:buzzer%d' % i), float(e.get('dur') or 0.42)).astype(np.float32), e['gain'], 0.3)
    for i, (a, b, g0) in enumerate(doors): place(dry, a, door_slide(C.rng('corr:door%d' % i), b - a).astype(np.float32), g0, (-0.5, 0.5, -0.2, 0.2)[i % 4])
    lead = getattr(hs_scenes, 'servo_lead', lambda y, e: 0.0)
    for i, e in enumerate(servos):
        y = hs_scenes.servo(C.rng('corr:servo%d' % i), e); place(dry, e['t'] + lead(y, e), y.astype(np.float32), 0.5 * e['gain'], 0.0)
    dry = dry[:n]; t = np.arange(n) / SR; w = np.zeros(n)
    for a, b, _ in corrs: w = np.maximum(w, place_window(t, a, b, D))
    return (out + (dry + 1.0 * convolve_ir(dry, corr_ir())) * w[:, None].astype(np.float32)).astype(np.float32)

def automation(C, G):
    """Optional (the last of the lines for make_sound.py). The score in the corridor, by the rule make_sound.automation() has for
    the cell: it is the same block, and the score is heard there as through the walls, 17 dB down (without this line the score
    plays in the corridor at its full level, 16 dB over the corridor's own air). The shaft is left alone: what the score does over
    the fall is the film's to say. G: make_sound's dict of control-rate gain curves; returned changed."""
    tc = C.tc(); corr = np.zeros(C.m)
    for a, b, _ in runs(C.cues, 'corr'): corr = np.maximum(corr, smoothstep((tc - (a - 0.05)) / 0.25) * (1 - smoothstep((tc - (b - 0.10)) / 0.20)))
    if 'score' in G: G['score'] = G['score'] * (1.0 - 0.86 * corr)
    return G

LAYERS = {'touch': layer_touch, 'mass': layer_mass, 'gui': layer_gui, 'shaft': layer_shaft, 'corr': layer_corr}
NEEDS = {'touch': (('blow', 'sit'), ()), 'mass': (('sitall',), ()), 'gui': (('mclick', 'uierr', 'stamp', 'flick'), ('mmove',)), 'shaft': (('fallend', 'gstep'), ('shaft', 'fall')), 'corr': ((), ('corr',))}
# (a 'cstep', a 'buzzer' or a 'door' inside a 'corr' span needs no entry: the span itself brings the layer in)
# level of each layer in the mix (dB on its nominal 1.0), in the manner of make_sound.LEVEL_DB
LEVEL_DB = {'touch': -10.0, 'mass': -12.0, 'gui': -17.0, 'shaft': -11.0, 'corr': -15.0}
# the layers that belong to the hall: make_sound.py fades HALL_LAYERS out while the film is in another place
HALL_LAYERS = ('mass', 'gui')
def active(cues):
    """The layers of this file that the cue file has anything for, in mix order (none for a cue file made before v11)."""
    ev = {e['type'] for e in cues['events']}; sp = {s['type'] for s in cues['spans']}
    return [k for k in LAYERS if ev & set(NEEDS[k][0]) or sp & set(NEEDS[k][1])]
