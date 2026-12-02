#!/usr/bin/env python3
# sc_inst.py: the instruments of the score. All of them are COMPUTED (numpy): no sample is used. Each is built from what is
# known of the real instrument, and lab/v11/score/CHECK.md measures each against those figures:
#
#   piano    a felted piano heard from close. Every string partial is a pair (or three) of decaying sinusoids a fraction of a cent
#            apart with different decay rates: the prompt sound and the aftersound of coupled strings (Weinreich 1977), so the
#            tone has a real piano's double decay and its slow inner movement. Partials are stretched by the string's stiffness
#            (f_n = n f0 sqrt(1 + B n^2), B from the register); the hammer strikes at 0.118 of the string (the comb in the
#            spectrum) through felt (a low-pass that opens with the velocity); the soundboard colours every partial with fixed
#            resonances of its own; and the action is heard: the thump of the blow in the soundboard, the key on the key bed,
#            the dampers coming back.
#   harp     a plucked string by the same means (one decay, plucked at 0.36 of its length).
#   strings  a small section, desk by desk: each player is a sawtooth (the Helmholtz motion of a bowed string) read from a
#            band-limited table, with its own tuning, its own slow drift, its own vibrato (rate, depth, when it begins), its own
#            bow changes; the players are summed through the fixed resonances of a body (air and plate modes, the bridge hill),
#            so the vibrato moves each partial up and down the resonances as on a real instrument. 'solo' is one violin.
#   oboe     one reed: a narrow pulse through the oboe's two formants.
#
# TUNING. The building hums at 50 Hz (tools/sound/hs_layers.py: three transformers at 50.000, 50.031 and 49.978 Hz; the lamps and
# the horns at 100 Hz). 50 Hz is a G, 35 cents above concert pitch. The score is tuned to the building: G1 = 50 Hz exactly, so
# A4 = 448.985 Hz, equal temperament. Every pitch in this project's notes means that pitch.
import math
import numpy as np
from sc_dsp import *

G1_HZ = 50.0
A4_HZ = G1_HZ * 8.0 * 2.0 ** (2.0 / 12.0)            # 448.985 Hz
def hz(m): return A4_HZ * 2.0 ** ((m - 69) / 12.0)
_STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
def midi(name):
    """'F#5' -> 78, 'F5' -> 77, 'Bb3' -> 58. C4 is 60."""
    s = name.strip(); step = _STEP[s[0].upper()]; i = 1; acc = 0
    while i < len(s) and s[i] in '#b': acc += 1 if s[i] == '#' else -1; i += 1
    return 12 * (int(s[i:]) + 1) + step + acc
def note_name(m): return _NAMES[m % 12] + str(m // 12 - 1)

# ============================================================================================================== piano
def piano_B(m):
    """Inharmonicity coefficient of the string of key m: falls through the wound bass strings, rises through the plain ones.
    About 3e-4 at C4, 7e-4 at A4, 3e-3 at C6: the range measured on grand pianos."""
    return math.exp(0.0926 * m - 13.64) + math.exp(-0.0847 * m - 5.82)

def piano_T1(m):
    """T60 of the aftersound of the fundamental (s): 18 s at C4, halving every 16 semitones."""
    return float(np.clip(18.0 * 2.0 ** (-(m - 60) / 16.0), 0.8, 26.0))

_BODY = {}
def _board(name, f, n=46, lo=70.0, octaves=7.2, depth=2.8):
    """A soundboard's own unevenness: n fixed resonances, log-spaced, each a few dB up or down. Returns the gain at f."""
    if name not in _BODY:
        r = rng_for('board:' + name); fc = lo * 2.0 ** (np.arange(n) / n * octaves) * (1 + 0.04 * r.uniform(-1, 1, n))
        _BODY[name] = (fc, r.uniform(-1.0, 1.0, n) * depth, r.uniform(5.0, 11.0, n))
    fc, g, q = _BODY[name]; f = np.atleast_1d(np.asarray(f, np.float64)); d = np.zeros_like(f)
    for a, b, c in zip(fc, g, q): d += b * bell(f, a, c)
    return db(d)

PIANO_FELT = (1300.0, 0.0075, 0.869, 1.7)            # the hammer through the felt, a low-pass (1 + (f / fc)^2)^-PIANO_FELT_ORDER:
PIANO_FELT_ORDER = 2.0                               # fc = 1300 Hz at C4 x (0.0075 + 0.869 vel^1.7), rising 2^(1/24) a semitone.
PIANO_FELT_FULL = 0.62                               # the blow past which the felt opens no further (the loudest real notes measured: second partial 14 to 15 dB under the first)
PIANO_FELT_SHELF = 0.05                              # in the BASS the real one's third to fifth partials do not go on falling: there the felt lets a floor through, this much of the
# fundamental at C3 and below, less key by key up to C4, none above (the real F#3: partials 3 to 5 at -27, -26, -34 dB; without the floor this piano had -36, -43, -52)
# ROUND 2: these four numbers and the order were set from single notes of a real felted piano: track 5 of the owner's playlist, measured
# where it lies (lab/v11/score/work/r2/realnotes.py; lab/v11/score/CHECK.md, section C). Softly struck, its second partial lies 23 dB under
# the first at F#4, the third 34, the fourth 44 (the first version of this piano had them at 4, 14 and 22); struck harder, the second comes up
# to 14. So fc is HALF the note's own pitch for a soft blow (185 Hz at F#4 for vel 0.3), the note's pitch for a middling one, twice it for a hard one.
PIANO_ACTION = 0.030                                  # the action's own sound against a note struck at 1.0 (it grows with the 0.8th power of the blow, the note with its square)
PIANO_THUMP = ((58.0, 0.050), (91.0, 0.045), (112.0, 0.040), (138.0, 0.036), (171.0, 0.032), (204.0, 0.030), (248.0, 0.026), (297.0, 0.024), (356.0, 0.022), (420.0, 0.020))

PIANO_TICK = 0.10
_THUMP = {}
def _piano_thump(m):
    """What the blow does besides sounding the string: the soundboard's low modes knocked (a third of a second), the hammer's own
    dull knock, and 6 ms later the key on the key bed. Unit peak. The same for a key every time it is played."""
    if m in _THUMP: return _THUMP[m]
    r = rng_for('piano:thump:%d' % m); L = int(0.36 * SR); t = np.arange(L) / SR; y = np.zeros(L)
    for F, tau in PIANO_THUMP: y += r.uniform(0.3, 1.0) * np.sin(2 * math.pi * F * (1 + 0.01 * r.uniform(-1, 1)) * t + r.uniform(0, 2 * math.pi)) * np.exp(-t / tau)
    y *= 1.0 - np.exp(-t / 0.0012); y /= np.max(np.abs(y))
    knock = shaped_noise(L, r, lambda f: hp(f, 180.0, 2) * lp(f, 1400.0, 2)) * np.exp(-t / 0.012); knock /= np.max(np.abs(knock))
    click = shaped_noise(L, r, lambda f: hp(f, 1500.0, 2) * lp(f, 4200.0, 2)) * np.exp(-np.maximum(t - 0.006, 0.0) / 0.0025) * (t >= 0.006); click /= np.max(np.abs(click))
    tick = shaped_noise(L, r, lambda f: hp(f, 4500.0, 2) * lp(f, 12500.0, 2)) * np.exp(-t / 0.0030); tick /= np.max(np.abs(tick))      # ROUND 2: the felt on the string: the real
    # felted piano's every note begins with a tick that reaches 14 kHz, 24 to 47 dB under the note (5 to 14 kHz, its first 15 ms)
    out = 0.75 * y + 0.5 * knock + 0.14 * click; out = out / np.max(np.abs(out)) + PIANO_TICK * tick; out *= 1.0 - smoothstep((t - 0.30) / 0.06)      # (the tick is laid on AFTER the thump is brought to 1.0: as loud on every key)
    _THUMP[m] = out
    return _THUMP[m]

def damper_noise(tag, level=1.0):
    """The dampers coming back on the strings: a soft felt thud, and the key coming up 45 ms later. Unit peak x level."""
    r = rng_for('piano:damper:' + tag); L = int(0.25 * SR); t = np.arange(L) / SR
    thud = shaped_noise(L, r, lambda f: hp(f, 110.0, 2) * lp(f, 800.0, 2)) * np.exp(-t / 0.030) * (1 - np.exp(-t / 0.004)); thud /= np.max(np.abs(thud))
    up = shaped_noise(L, r, lambda f: hp(f, 900.0, 2) * lp(f, 3200.0, 2)) * np.exp(-np.maximum(t - 0.045, 0.0) / 0.004) * (t >= 0.045); up /= np.max(np.abs(up))
    return level * (thud + 0.22 * up)

def _struck(m, vel, hold, name, alpha, slope, fc, board, T1, b3, comps, B, tau_a, tau_rel, pan=0.0, spread=0.0, order=1.3, trim=None, flat=False, shelf=0.0):
    """The string part of a struck or plucked note: (n, 2) float64, from the blow to the end of the release.
    comps: [(amplitude, decay x, cents), ...] the normal modes each partial is made of (see the top of the file).
    pan, spread: where the note lies between two close microphones, and how far its partials lie apart there: a soundboard does
    not radiate every partial from one point, and a close pair hears each a little to one side or the other (the fundamental least)."""
    f0 = hz(m); r = rng_for('%s:%d' % (name, m))
    N = int(min(72, 0.42 * SR / f0)); n = np.arange(1, N + 1, dtype=np.float64)
    fn = f0 * n * np.sqrt((1.0 + B * n * n) / (1.0 + B)); ok = fn < 0.42 * SR; n, fn = n[ok], fn[ok]
    al = alpha + 0.006 * r.uniform(-1, 1); comb = np.sin(math.pi * n * al)
    felt = (1.0 + (fn / fc) ** 2) ** -order
    a = np.abs(comb) * n ** -slope * (felt + shelf * felt[0] * (1.0 + (fn / 2000.0) ** 2) ** -0.75) * (1.0 if flat else _board(board, fn)) * hp(fn, 62.0, 2) * lp(fn, 5200.0, 1)
    a /= math.sqrt(float(np.sum(a * a))); sgn = np.sign(comb); sgn[sgn == 0] = 1.0
    if trim is not None: a[:len(trim)] *= np.asarray(trim, np.float64)[:len(a)]            # the voicing of the key's lowest partials (piano_voicing)
    w2 = (2 * math.pi * fn) ** 2; b1 = 6.908 / T1
    jit = r.normal(0.0, 0.12, len(n)); eps = r.uniform(0.35, 1.1)
    tail = 7.0 * tau_rel; L = int((hold + tail) * SR) + 1; t = np.arange(L) / SR; y = np.zeros((L, 2))
    floor = 10.0 ** (-96.0 / 20.0) * float(a.max())
    u = r.uniform(-1.0, 1.0, len(n)); u[0] *= 0.35; gp = [pan_gains(pan + spread * x) for x in u]
    for amp, dk, cents in comps:
        s = b1 * dk + b3 * (1.6 if dk > 1.0 else 1.0) * w2            # the prompt sound loses its upper partials faster still
        fk = fn * 2.0 ** ((cents * eps + jit) / 1200.0)
        for i in range(len(n)):
            A = amp * a[i]
            if A <= floor: continue
            Lc = min(L, int(math.log(A / floor) / s[i] * SR) + 1)
            z = (A * sgn[i]) * np.exp(-s[i] * t[:Lc]) * np.sin((2 * math.pi * fk[i]) * t[:Lc])
            y[:Lc, 0] += gp[i][0] * z; y[:Lc, 1] += gp[i][1] * z
    y *= (1.0 - np.exp(-t / tau_a))[:, None]
    ih = int(hold * SR)
    if ih < L: y[ih:] *= np.exp(-(t[ih:] - hold) / tau_rel)[:, None]
    y[-256:] *= np.linspace(1.0, 0.0, 256)[:, None]
    return y

def _piano_string(m, vel, hold, pan=0.0, spread=0.0, trim=None, flat=False):
    """The strings of one key, struck: (n, 2) float64, the partials' energy at the blow normalised to 1."""
    fref, f_a, f_b, f_p = PIANO_FELT
    fc = fref * 2.0 ** ((m - 60) / 24.0) * (f_a + f_b * min(vel, PIANO_FELT_FULL) ** f_p)      # (the felt stays on: past PIANO_FELT_FULL a harder blow is louder, not brighter)
    strings = 1 if m < 34 else (2 if m < 46 else 3)
    # the prompt sound and the aftersound. ROUND 2, from the same real notes: above the tenor the felted piano's tone falls 13 to 20 dB in its
    # first second (F#4, G4, B4) and only 1 to 5 dB in the bass (E3, F#3). So from E3 up the prompt sound goes faster and has more of the
    # note, key by key, until F#4; below E3 nothing is changed.
    u = float(np.clip((m - 52) / 14.0, 0.0, 1.0))
    comps = [(1.0, 1.6 + 3.4 * u, -0.45), (0.62 - 0.47 * u, 1.0, 0.55)] + ([(0.18 - 0.10 * u, 1.4 + 1.0 * u, -0.80)] if strings == 3 else [])
    if strings == 1: comps = [(1.0, 1.8, -0.05), (0.40, 1.0, 0.10)]
    tau_a = 0.052 * 2.0 ** (-(m - 60) / 36.0) * (1.45 - 0.9 * vel)       # through felt the tone comes up slowly. ROUND 2: the real felted piano's notes take
    # 45 to 105 ms from 10 to 90 % of their peak when softly struck (the first version of this piano: 13 to 23 ms). A hard blow packs the felt: faster.
    tau_rel = float(np.clip(0.11 * 2.0 ** (-(m - 60) / 30.0), 0.07, 0.35))
    return _struck(m, vel, hold, 'piano', 0.118, 0.9, fc, 'piano', piano_T1(m), 6e-9, comps, piano_B(m), tau_a, tau_rel, pan, spread, order=PIANO_FELT_ORDER, trim=trim, flat=flat, shelf=PIANO_FELT_SHELF * float(np.clip((60 - m) / 12.0, 0.0, 1.0)))

_VOICED = {}
VOICED_PARTIALS = 3
PIANO_ROOM = None            # how the piano is heard, y (n, 2) -> (n, 2): make_score.py sets it to its own piano bus (the note, the quiet room, the hall, the rest of
# the piano ringing), so that the piano is voiced through exactly what it is heard through; unset, the note and the quiet room alone
def _low_partials(y, m, a=0.05, b=0.45):
    """The power of a key's first partials in y (n, 2) between a and b seconds after the blow."""
    seg = y[int(a * SR):int(b * SR)]; w = np.hanning(len(seg)); nf = 1 << 17; fr = np.fft.rfftfreq(nf, 1.0 / SR); P = np.zeros(nf // 2 + 1); B = piano_B(m); out = []
    for c in range(seg.shape[1]): P += np.abs(rfft(seg[:, c] * w, nf)) ** 2
    for k in range(1, VOICED_PARTIALS + 1):
        c0 = hz(m) * k * math.sqrt((1.0 + B * k * k) / (1.0 + B)); lo, hi = np.searchsorted(fr, [c0 * 0.975, c0 * 1.025]); out.append(float(P[lo:hi].sum()) + 1e-300)
    return np.array(out)

def piano_voicing(m, pan=0.0, spread=0.3):
    """The piano is VOICED, as a technician voices one, at the microphones in its room (the note and the quiet room's own answer, sc_dsp.ir_room):
    (1) the key's first three partials are trimmed until they stand to one another as the strings and the felt alone would have them: a
        soundboard, a room and a hall each lift one partial and drop another, key by key, and unvoiced the four keys of the theme were four
        colours (round 1: the second partial of D5 stood 1 dB OVER its fundamental, that of F#5 14 dB under it). No trim over 12 dB;
    (2) the key is then made as loud as every other at one and the same blow (0.5) over its first 0.4 s.
    Returns (gain, the trims of partials 1..3)."""
    key = (m, round(float(pan), 3), round(float(spread), 3))
    if key not in _VOICED:
        room = PIANO_ROOM if PIANO_ROOM is not None else (lambda y: y + reverb(y, ir_room())[:len(y)])
        want = _low_partials(_piano_string(m, 0.5, 0.5, pan, spread, flat=True), m)
        trim = np.ones(VOICED_PARTIALS)
        for _ in range(2):                                        # (twice: the second pass takes up what the first left)
            got = _low_partials(room(_piano_string(m, 0.5, 0.5, pan, spread, trim=trim)), m)
            trim *= np.sqrt((want / want[0]) / (got / got[0])); trim = np.clip(trim / trim[0], 10 ** (-12 / 20.0), 10 ** (12 / 20.0))
        y = room(_piano_string(m, 0.5, 0.5, pan, spread, trim=trim))[:int(0.4 * SR)]
        _VOICED[key] = (0.95 / math.sqrt(float(np.mean(np.sum(y * y, axis=1)))), trim)
    return _VOICED[key]

def piano_note(m, vel, hold, pan=0.0, spread=0.3):
    """One note of the felted piano: (n, 2) float64, dry and close. vel 0..1 sets the hammer's speed: the level goes with vel^2
    (40 log10 vel dB) and the felt opens with it. `hold` (s) is how long the string is free: until the key or the pedal comes up.
    The fundamental sounds at hz(m) exactly; the partials above it are stretched. pan: where the key lies between the two
    microphones; spread: how far its partials lie apart there (0: a point)."""
    g, trim = piano_voicing(m, pan, spread)
    y = _piano_string(m, vel, hold, pan, spread, trim=trim) * (g * vel ** 2)
    th = _piano_thump(m); k = min(len(th), len(y)); gl, gr = pan_gains(pan); y[:k, 0] += (PIANO_ACTION * vel ** 0.8 * gl) * th[:k]; y[:k, 1] += (PIANO_ACTION * vel ** 0.8 * gr) * th[:k]
    return y

def harp_note(m, vel, hold, pan=0.0, spread=0.12):
    """One plucked string of a harp: (n, 2) float64. Plucked at 0.36 of its length, gut: darker and shorter than the piano's wire."""
    T1 = float(np.clip(7.0 * 2.0 ** (-(m - 48) / 14.0), 1.2, 9.0))
    y = _struck(m, vel, hold, 'harp', 0.36, 1.7, 3500.0 * (0.5 + 0.8 * vel), 'harp', T1, 2.5e-8, [(1.0, 1.0, 0.0), (0.2, 0.6, 0.4)], 2e-5 * 2.0 ** ((m - 48) / 12.0), 0.0009, 0.25, pan, spread) * vel ** 2
    r = rng_for('harp:finger:%d' % m); L = min(len(y), int(0.03 * SR)); t = np.arange(L) / SR; gl, gr = pan_gains(pan)
    fg = shaped_noise(L, r, lambda f: hp(f, 600.0, 2) * lp(f, 3000.0, 2)) * np.exp(-t / 0.004); fg *= 0.02 * vel / np.max(np.abs(fg)); y[:L, 0] += gl * fg; y[:L, 1] += gr * fg
    return y

# ============================================================================================================ sustained
TABLE_M = 4096
_TAB = {}
def _table(f0, f_bright, slope, top=9000.0):
    """One cycle of a band-limited wave: harmonics k^-slope / (1 + (k f0 / f_bright)^2) up to `top` Hz, all in sine phase
    (slope 1 with a high f_bright is the sawtooth of a bowed string). Unit RMS. (TABLE_M + 1,) with the first sample repeated."""
    key = (round(f0, 3), round(f_bright, 1), slope, top)
    if key in _TAB: return _TAB[key]
    K = max(1, int(top / f0)); k = np.arange(1, K + 1, dtype=np.float64); h = k ** -slope / (1.0 + (k * f0 / f_bright) ** 2)
    ph = 2 * math.pi * np.arange(TABLE_M) / TABLE_M; T = (h[:, None] * np.sin(k[:, None] * ph[None, :])).sum(axis=0)
    _TAB[key] = np.append(T, T[0]) / math.sqrt(float(np.sum(h * h)) / 2.0)
    return _TAB[key]

def _read(table, cycles):
    x = (cycles % 1.0) * TABLE_M; i = x.astype(np.int64); fr = x - i
    return table[i] * (1.0 - fr) + table[i + 1] * fr

# who sits where, how many, how each plays.  det: spread of the players' tuning (cents, one sigma, about a mean of exactly 0); vib: depth of vibrato (cents);
# dark/bright: the source's cutoff at the softest and at the fullest bow (Hz); pan: seat and width; body: the resonator.
KINDS = {
    'vn1':  dict(players=4, det=2.5, vib=10.0, dark=1100.0, bright=3000.0, pan=(-0.30, 0.12), body=('violin', 0), slope=1.0, noise=0.010),
    'vn2':  dict(players=3, det=2.5, vib=9.0, dark=1000.0, bright=2800.0, pan=(-0.10, 0.10), body=('violin', 1), slope=1.0, noise=0.010),
    'vla':  dict(players=3, det=2.5, vib=9.0, dark=850.0,  bright=2500.0, pan=(0.12, 0.10),  body=('viola', 0),  slope=1.0, noise=0.010),
    'vc':   dict(players=3, det=2.5, vib=8.0, dark=600.0,  bright=1900.0, pan=(0.28, 0.10),  body=('cello', 0),  slope=1.0, noise=0.009),
    'cb':   dict(players=2, det=1.5, vib=4.0,  dark=320.0,  bright=1000.0, pan=(0.34, 0.08),  body=('bass', 0),   slope=1.0, noise=0.008),
    'solo': dict(players=1, det=0.0, vib=18.0, dark=1300.0, bright=3000.0, pan=(0.0, 0.0),  body=('violin', 2), slope=1.0, noise=0.013, rate=(5.1, 6.1)),
    'oboe': dict(players=1, det=0.0, vib=16.0, dark=5000.0, bright=9000.0, pan=(0.0, 0.0),   body=('oboe', 0),   slope=0.55, noise=0.006, rate=(5.3, 6.1)),
    # ROUND 2, from real notes in the owner's recordings (lab/v11/score/CHECK.md, section C): the oboe of track 9 moves 16 to 22 cents either side, 5.8 times a second
    # (round 1's: 4.5 cents); the one long violin note of track 3 that stands clear, 27 cents either side, 6.0 times a second (round 1's solo: 9 to 14 cents at 4.7 to
    # 5.7). The solo violin is brought to 13 to 21 cents, still the narrow side of the real one, on purpose; the sections are as they were.
}
CR = 400                                              # control rate of the slow curves (Hz)
LAG_MAX = 0.06                                        # how late the latest player of a section may be with its bow (s)

def _curve(n, pts):
    """Breakpoints [(s, level), ...] -> n audio samples, eased (each segment a half cosine)."""
    ts = np.array([p[0] for p in pts], np.float64); vs = np.array([p[1] for p in pts], np.float64); t = np.arange(n) / SR
    i = np.clip(np.searchsorted(ts, t, side='right') - 1, 0, len(ts) - 2); u = np.clip((t - ts[i]) / np.maximum(ts[i + 1] - ts[i], 1e-9), 0.0, 1.0)
    return vs[i] + (vs[i + 1] - vs[i]) * (0.5 - 0.5 * np.cos(math.pi * u))

def bowed(kind, m, dur, env, tag, vib=1.0, trem=False):
    """One note of a section (or of the solo violin, or of the oboe): (n, 2) float64, BEFORE the body (see body_ir).
    env: breakpoints [(s from the note's start, level 0..1), ...]: the bow's (or the breath's) pressure: level and brightness
    follow it. vib scales the vibrato (0: none, and one player only: a still tone). trem: each player's bow goes to and fro 11 to 13 times a second.
    The players are tuned round hz(m): their mean is the note."""
    K = KINDS[kind]; f0 = hz(m); n0 = int(dur * SR) + 1; nc = n0 * CR // SR + 2; tc = np.arange(nc) / CR
    P = K['players'] if vib > 0 else 1; dets = np.zeros(P)      # a STILL tone (the building's) is one player: two would beat it away and back
    n = n0 + (int(LAG_MAX * SR) + 64 if P > 1 else 0)           # ROUND 2: room for the player whose bow is latest to finish its stroke (it was cut where the note's array ended: a step of -69 dBFS)
    t = np.arange(n) / SR
    up = lambda c: np.interp(t, tc, c)
    e = np.maximum(_curve(n, env), 0.0); out = np.zeros((n, 2)); ec2 = np.interp(tc, t[:n0], e[:n0]) ** 2
    if P > 1: e[n0:] *= 1.0 - smoothstep(np.arange(n - n0) / max(1.0, 0.25 * (n - n0)))      # (an env that does not end at nothing is let go after the note's own length)
    dark, bright = _table(f0, K['dark'], K['slope']), _table(f0, K['bright'], K['slope'])
    if P > 1:
        d0 = rng_for('%s:%s:det' % (kind, tag)).normal(0.0, K['det'] * (0.5 if trem else 1.0), P); dets = d0 - d0.mean()      # the section's mean is the note
    for p in range(P):
        r = rng_for('%s:%s:%d' % (kind, tag, p))
        rate = r.uniform(*K.get('rate', (4.7, 5.7))) * (1.0 + 0.04 * smooth_noise(nc, r, 0.1, 0.6, CR))
        depth = vib * K['vib'] * r.uniform(0.75, 1.15) * smoothstep((tc - r.uniform(0.25, 0.55)) / 0.6)
        vibc = depth * np.sin(2 * math.pi * np.cumsum(rate) / CR + r.uniform(0, 2 * math.pi))
        drift = 1.5 * smooth_noise(nc, r, 0.05, 0.5, CR)
        jit = 1.2 * smooth_noise(nc, r, 4.0, 12.0, CR)
        dev = drift + jit + vibc; dev -= float(np.sum(dev * ec2) / max(float(np.sum(ec2)), 1e-12))  # no player sits sharp or flat over a whole note: what moves, moves round the note
        cents = up(dets[p] + dev)
        cyc = np.cumsum(f0 * 2.0 ** (cents / 1200.0)) / SR + r.uniform(0, 1)
        lag = r.uniform(-0.04, LAG_MAX) if P > 1 else 0.0
        a = np.interp(t - lag, t, e, left=0.0, right=0.0) * up(1.0 + 0.06 * smooth_noise(nc, r, 0.3, 2.5, CR))
        if dur > 4.5 and not trem:                                                                   # bow changes, each player in its own time
            tb = r.uniform(1.6, 4.2); dip = np.ones(nc)
            while tb < dur - 1.0:
                dip *= 1.0 - (0.5 if P > 1 else 0.3) * (smoothstep((tc - (tb - 0.05)) / 0.05) * (1.0 - smoothstep((tc - tb) / 0.07)))
                tb += r.uniform(2.8, 5.2)
            a *= up(dip)
        if trem:
            ph = np.cumsum(r.uniform(11.0, 13.0) * (1.0 + 0.05 * smooth_noise(nc, r, 0.2, 1.5, CR))) / CR + r.uniform(0, 1)
            a *= up(0.22 + 0.78 * np.abs(np.sin(math.pi * ph)) ** 0.7)
        beta = np.clip(np.clip(e, 0.0, 1.0) ** 0.6 * r.uniform(0.8, 1.2), 0.0, 1.0)                    # each instrument a little brighter or duller than its neighbour
        a = a * up(1.0 + 0.025 * smooth_noise(nc, r, 8.0, 25.0, CR))                                    # the bow's own small unevenness
        s = ((1.0 - beta) * _read(dark, cyc) + beta * _read(bright, cyc)) * a / math.sqrt(P)
        gl, gr = pan_gains((K['pan'][0] if vib > 0 else 0.0) + (K['pan'][1] * r.uniform(-1, 1) if P > 1 else 0.0))      # a still tone has no seat: it is the building's, and stands in the middle
        out[:, 0] += gl * s; out[:, 1] += gr * s
    r = rng_for('%s:%s:bow' % (kind, tag))                                                            # the hair on the string, the breath in the reed
    hiss = shaped_noise(n0, r, lambda f: hp(f, 1500.0, 2) * lp(f, 6500.0, 2)); hiss *= K['noise'] / (np.sqrt(np.mean(hiss * hiss)) + 1e-12)
    gl, gr = pan_gains(K['pan'][0] if vib > 0 else 0.0); hz_ = hiss * e[:n0] * (1.0 + 0.3 * smooth_noise(n0, r, 2.0, 9.0, SR))
    out[:n0, 0] += gl * hz_; out[:n0, 1] += gr * hz_
    return out

_BIR = {}
def body_mag(kind, variant=0):
    """The magnitude response of a string instrument's body (or of the oboe's bore): what makes a sawtooth a violin.
    violin: the air resonance at 275 Hz, the two plate modes at 460 and 550 Hz, a score of smaller ones above them, the bridge hill
    round 2.6 kHz, nothing below the lowest string; viola, cello and bass are the same body scaled down (x 0.78, 0.36, 0.19).
    oboe: formants at 1150 and 2850 Hz. Each returns gain against frequency, about 1 through the middle."""
    if kind == 'oboe':
        # ROUND 2: from the real oboe of the owner's track 9 (Previn, LSO; six long F sharps): its second harmonic stands 9 to 15 dB OVER its fundamental,
        # the third 14 to 23 dB under the second, the fourth 18 to 29 under. Round 1's oboe had the fundamental level with the second and the fourth
        # only 6 under it. One formant at 1400 Hz, a faint one at 2850, almost nothing of the fundamental above the staff.
        return lambda f: (0.03 + 1.0 * bell(f, 1400.0, 2.6) + 0.12 * bell(f, 2850.0, 3.0) + 0.10 * bell(f, 560.0, 2.0)) * hp(f, 200.0, 2) * lp(f, 4200.0, 3) * 1.6
    base = {'violin': 1.0, 'viola': 0.78, 'cello': 0.36, 'bass': 0.19}[kind]; r = rng_for('body:%s:%d' % (kind, variant))
    main = [(275.0, 1.8, 7.0), (460.0, 1.4, 11.0), (550.0, 1.6, 11.0), (760.0, 0.7, 9.0), (980.0, 0.9, 8.0), (1300.0, 1.0, 7.0), (1700.0, 0.8, 7.0)]
    more = [(600.0 * 10.0 ** (k / 22.0) * (1 + 0.03 * r.uniform(-1, 1)), r.uniform(0.2, 0.9), r.uniform(7.0, 14.0)) for k in range(22)]
    pk = [(F * base * (1 + 0.025 * r.uniform(-1, 1)), g, q) for F, g, q in main] + [(F * base, g, q) for F, g, q in more]
    def mag(f):
        f = np.asarray(f, np.float64); d = 0.32 + sum(g * bell(f, F, q) for F, g, q in pk)
        return 0.62 * d * (1.0 + 1.3 * bell(f, 2600.0 * base ** 0.6, 1.1)) * hp(f, 185.0 * base, 3) * lp(f, 5200.0 * base ** 0.45, 2)
    return mag

def body_ir(kind, variant=0):
    """The body as a minimum-phase impulse response (150 ms)."""
    key = (kind, variant)
    if key not in _BIR: _BIR[key] = minphase_ir(body_mag(kind, variant))
    return _BIR[key]

def body_level(kind, name_or_midi):
    """How strongly one note of a section comes through its instrument's body, for a full bow: the rms of its harmonics
    (the source's own slope, the bright table) weighted by the body's response at each. Relative: for setting two notes level."""
    m = midi(name_or_midi) if isinstance(name_or_midi, str) else name_or_midi; K = KINDS[kind]; f0 = hz(m); k = np.arange(1, max(2, int(9000.0 / f0)) + 1, dtype=np.float64)
    h = k ** -K['slope'] / (1.0 + (k * f0 / K['bright']) ** 2); kb, var = K['body']
    return float(np.sqrt(np.sum((h * body_mag(kb, var)(k * f0)) ** 2)))
