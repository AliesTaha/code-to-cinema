# hs_score.py: the score, and its sub pulse. Additive synthesis only: every voice is a set of sinusoidal partials whose pitch,
# level and filtering are slow curves read from the cue file's beats.
#
#   from hs_score import layer_score, layer_pulse
#   x = layer_score(Ctx(cues))        # (n, 2) float32 at 48 kHz
#
# THE IDEA. One tonal centre, and it is the building's: R0 = 50 Hz, the mains hum, so the drone grows out of the room tone.
# Every interval is a just ratio of 50 Hz:
#   root 1/1     the floor drone (50 Hz and its harmonics through a slowly moving filter); the hall, always there
#   #4   45/32   140.6 / 281.25 / 1125 Hz: the hall's menace, from the first frame
#   b6   8/5     160 / 320 / 640 / 1280 Hz: the rule (the cold tone at 'tone' 1, the glass tone of the memo)
#   b2   16/15   53.3 / 106.7 Hz against the root: a slow rub that follows each wrong thing ('denied', "Declined.", each
#                purposely failed submission)
#   5    3/2     the fifth is the one tone never sounded. #4 and b6 are its two neighbours, a semitone below and above.
# While the four candidates deliberate two string voices sit on those neighbours (281 and 320 Hz) and lean in towards 300 Hz
# and back, never arriving; they beat against each other faster or slower as they close. At the honest Enter they close to
# within half a hertz and dissolve into a single still 300 Hz; the detuned, beating floor gives way to the same harmonics held
# exactly in tune; and what is left is a root and a fifth that do not move: the only consonance in the film, and quiet.
# The routing then puts a pedal a fourth below the root under it (37.5 Hz: the fifth becomes the bass, a half close). The same
# fifth comes back alone for the closing chart, with the 5/4 third above it, and fades.
# No melody, no rhythm but the pulse, nothing above 10 kHz.
import math
import numpy as np
from hs_core import *

SRS = 24000             # the score is made at half rate and doubled at the end
HOP = 240               # control step: 10 ms
R0 = 50.0
FLOOR = (0.32, 0.45, 0.55, 0.58, 0.52, 0.46, 0.40, 0.35, 0.30, 0.27, 0.24, 0.22)      # level of the floor's harmonics 1..12 before the filter
STILL = (1, 2, 3, 4, 6, 8, 12)          # the harmonics that are roots and fifths: all that is left of the floor after the resolution

class Synth:
    """Bank of sinusoids with control-rate (100 Hz) frequency and amplitude, summed into three stereo groups that are treated
    differently at the end: 'low' (the drones: a little saturation, little reverberation), 'high' (strings, glass, metal: more
    reverberation), 'pure' (the still tones of the resolution: left exactly as they are, dry)."""
    def __init__(self, dur):
        self.dur = dur; self.m = int(math.ceil(dur * SRS / HOP)) + 1; self.n = (self.m - 1) * HOP; self.rate = SRS / HOP
        self.low = np.zeros((self.n, 2), np.float32); self.high = np.zeros((self.n, 2), np.float32); self.pure = np.zeros((self.n, 2), np.float32)
        self.glass = np.zeros((self.n, 2), np.float32)                              # the memo's tone, kept apart so everything else can be shut out under it
        self.ramp = (np.arange(HOP, dtype=np.float32) / HOP)[None, :]; self.idx = np.arange(HOP, dtype=np.float32)[None, :]
    def curve(self, pts, smooth=0.25): return bp_curve(pts, self.m, self.rate, smooth)
    def noise(self, rng, f_lo, f_hi): return smooth_noise(self.m, rng, f_lo, f_hi, self.rate)
    def buf(self, group): return {'low': self.low, 'pure': self.pure, 'glass': self.glass}.get(group, self.high)

    def osc(self, group, freq, amp, pan=0.0, phi0=0.0, gains=None):
        """One sinusoid. freq (Hz) and amp are arrays of m control values; phase is continuous whatever the frequency does."""
        act = np.nonzero(amp > 1e-6)[0]
        if not len(act): return
        i0, i1 = max(int(act[0]) - 1, 0), min(int(act[-1]) + 2, self.m - 1)
        f = np.broadcast_to(freq, (self.m,))[i0:i1 + 1]; a = amp[i0:i1 + 1].astype(np.float32)
        w = (math.pi / SRS) * (f[:-1] + f[1:])                                   # radians per sample over each control step
        ph = np.mod(phi0 + np.concatenate([[0.0], np.cumsum(w[:-1] * HOP)]), 2 * math.pi)
        s = np.sin(ph[:, None].astype(np.float32) + w[:, None].astype(np.float32) * self.idx)
        s *= a[:-1, None] + (a[1:] - a[:-1])[:, None] * self.ramp
        s = s.reshape(-1); gl, gr = gains if gains is not None else pan_gains(pan); b = self.buf(group)
        if gl: b[i0 * HOP:i1 * HOP, 0] += np.float32(gl) * s
        if gr: b[i0 * HOP:i1 * HOP, 1] += np.float32(gr) * s

    def voice(self, f0, partials, env, rng, group='high', cutoff=None, order=2, detune=5.0, wander=3.0, copies=3, spread=0.5,
              formant=None, breath=0.25, level=1.0, jitter=0.0, flutter=0.0):
        """An additive voice that lives: for each partial (ratio, amp) `copies` oscillators a few cents apart that wander slowly,
        each breathing on its own, each at its own place in the stereo field, so the partials beat against themselves.
        cutoff (Hz, curve or number) is a low-pass applied to the partials' levels: the 'slowly moving filter'.
        jitter (cents) and flutter (fraction) add the small fast unevenness (3-11 Hz) of a bow on a string."""
        env = np.asarray(env, np.float64) * level
        if not np.any(env > 1e-6): return
        f0 = np.broadcast_to(np.asarray(f0, np.float64), (self.m,))
        offs = np.linspace(-1.0, 1.0, copies) if copies > 1 else np.zeros(1)
        for pi_, (k, a_k) in enumerate(partials):
            for c in range(copies):
                cents = detune * offs[c] * (1 + 0.3 * rng.uniform(-1, 1)) + wander * self.noise(rng, 0.03, 0.25)
                if jitter: cents = cents + jitter * self.noise(rng, 3.0, 9.0)
                fk = k * f0 * 2.0 ** (cents / 1200.0)
                amp = env * a_k * np.maximum(0.0, 1 + breath * np.clip(self.noise(rng, 0.04, 0.3), -2.5, 2.5)) / math.sqrt(copies)
                if flutter: amp = amp * (1 + flutter * np.clip(self.noise(rng, 4.0, 11.0), -2.5, 2.5))
                if cutoff is not None: amp = amp / np.sqrt(1 + (fk / cutoff) ** (2 * order))
                if formant is not None: amp = amp * formant(fk)
                amp = np.where(fk < 0.42 * SRS, amp, 0.0)
                pan = spread * offs[c] * (1 if pi_ % 2 == 0 else -1) if copies > 1 else spread * rng.uniform(-1, 1)
                self.osc(group, fk, amp, pan, rng.uniform(0, 2 * math.pi))

    def still(self, f, env, rng, group='pure', level=1.0, width=20.0, breath=0.06):
        """A tone that does not beat: one sinusoid in each channel a fixed phase apart, so it has width and a steady level."""
        amp = np.asarray(env, np.float64) * level * np.maximum(0.0, 1 + breath * np.clip(self.noise(rng, 0.03, 0.2), -2.5, 2.5))
        phi = rng.uniform(0, 2 * math.pi); f = np.full(self.m, float(f))
        self.osc(group, f, amp, phi0=phi, gains=(1.0, 0.0)); self.osc(group, f, amp, phi0=phi + math.radians(width) * rng.choice([-1, 1]), gains=(0.0, 1.0))

    def air(self, group, env, mag, rng, level=1.0):
        """Band noise under a control-rate envelope: bow hair, breath."""
        act = np.nonzero(env > 1e-6)[0]
        if not len(act): return
        i0, i1 = max(int(act[0]) - 1, 0), min(int(act[-1]) + 2, self.m - 1); L = (i1 - i0) * HOP
        e = np.interp(np.arange(L) / HOP, np.arange(i1 - i0 + 1), env[i0:i1 + 1] * level).astype(np.float32)
        self.buf(group)[i0 * HOP:i1 * HOP] += noise_shaped(L, rng, mag, sr=SRS, ch=2) * e[:, None]

def score_plan(C):
    """The beats the score needs, with fallbacks, as plain numbers."""
    A = C.A; P = types.SimpleNamespace(**vars(A))
    P.rule_t = A.rule if A.rule is not None else A.sil_b + 7.7
    P.cut = A.lit if A.has_lit else A.mem_b                                     # where the memo's thin music is cut off
    heavy = [t for t, g in A.marks if g > 0.75 and A.mem_a < t < P.cut]
    P.mh = heavy[-1] if heavy else max(A.mem_a + 1.0, P.cut - 2.6)              # "Declined."
    # v11 (the cue file's `mix`: hs_core.anchors): the incident files' music is cut on the last stamp, and its second tone and the rub come in with the last page.
    # (mh must leave the envelopes below room to rise: at least 1.6 s before the cut, and after the files have begun)
    if getattr(A, 'cut', None) is not None and A.cut > A.mem_a + 2.0:
        P.cut = A.cut; mh = getattr(A, 'mh', None)
        P.mh = mh if (mh is not None and A.mem_a + 1.0 <= mh <= P.cut - 1.6) else max(A.mem_a + 1.0, P.cut - 2.6)
    P.c1 = A.clicks[0] if len(A.clicks) > 0 else A.exit + 3.0
    P.c2 = A.clicks[1] if len(A.clicks) > 1 else P.c1 + 1.5
    P.he = A.hall_end; P.rep = A.reprise
    P.inst_t = max(A.inst if A.inst is not None else A.res + 0.9, A.res + 0.9)  # the plain fifth gets a moment alone first
    P.sv = 0.0 if A.has_sil else 0.22                                           # how far the score drops in the silent hall
    P.Bk = A.B + [A.B4]
    P.bk = lambda i: P.Bk[min(i, len(P.Bk) - 1)]                                # safe when fewer than three other candidates are cued
    return P

VOICES = ('floor', 'tritone', 'clear', 'cold', 'glass', 'rub', 'waver', 'metal', 'bloom', 'pedal')

def layer_score(C, solo=None):
    """The score (see the top of this file). `solo`: optional set of voice names (VOICES) to render alone, for checking balances.
    Level is absolute, not normalised: the mix level in make_sound.py sets it against the rest."""
    P = score_plan(C); S = Synth(C.dur); D = C.dur; c = S.curve; res = P.res; he = P.he
    on = lambda nm: solo is None or nm in solo
    rg = lambda nm: rng_for('score:' + nm)
    cello = lambda f: 1 + 1.2 * bell(f, 250, 2) + 0.8 * bell(f, 550, 2.5)
    viola = lambda f: 1 + 0.8 * bell(f, 300, 2) + 0.6 * bell(f, 900, 3)
    settle = c([(0, 0), (res - 0.2, 0), (res + 1.1, 1), (D, 1)], 0.1)          # 0 while everything beats, 1 once it is still
    bank = {}                                                                   # the still tones, one oscillator pair per frequency: f -> level curve
    def hold(f, curve): bank[f] = bank.get(f, 0.0) + np.asarray(curve, np.float64)

    if on('floor'):                                                             # ---- the root: 50 Hz and its harmonics
        env = [(0, 0), (1.2, 0.22), (4.6, 0.70), (8.5, 0.55), (P.arr, 0.48), (P.arr + 6, 0.52), (P.sit, 0.42), (P.sit + 5, 0.30), (P.pen_a, 0.24),
               (P.den - 0.4, 0.22), (P.den + 0.05, 0.22), (P.den + 2.2, 0.5), (P.sil_a + 0.3, 0.42), (P.sil_a + 2.2, P.sv), (P.sil_b - 0.5, P.sv), (P.sil_b + 3.5, 0.28),
               (P.rule_t, 0.32), (P.rule_t + 4, 0.42), (P.mem_a - 1.3, 0.42), (P.mem_a - 0.5, 0.0), (P.four - 0.5, 0.0), (P.four + 3, 0.36),
               (P.Bk[0], 0.42), (P.Bk[-1], 0.58), (P.Bk[-1] + 5, 0.44), (P.typ, 0.28), (res - 0.1, 0.22), (res + 1.0, 0.20), (res + 4, 0.20), (P.exit, 0.18),
               (P.c1, 0.14), (P.c2 + 0.5, 0.09), (he - 1.2, 0.05), (he - 0.2, 0.0)]
        cut = [(0, 70), (4.6, 420), (9, 200), (P.arr, 170), (P.arr + 6, 260), (P.sit, 180), (P.pen_a, 140), (P.den, 140), (P.den + 2.2, 300), (P.sil_a + 2, 120),
               (P.sil_b, 110), (P.rule_t + 4, 220), (P.mem_a - 0.5, 150), (P.four, 110), (P.Bk[0], 150), (P.Bk[-1], 175), (P.typ, 150), (res + 1.2, 460), (P.exit, 380), (he, 150)]
        if P.rep is not None:
            env += [(P.rep - 0.3, 0.0), (P.rep + 2.5, 0.27), (D - 6.5, 0.25), (D - 0.6, 0.0)]; cut += [(P.rep, 200), (P.rep + 3, 440), (D - 0.6, 250)]
        e = c(env); cf = c(cut, 0.5) * (1 + 0.12 * S.noise(rg('floor:f'), 0.03, 0.15))
        S.voice(R0, list(enumerate(FLOOR, 1)), e * (1 - settle), rg('floor'), group='low', cutoff=cf, order=1.5, detune=7.0, wander=4.0, spread=0.45, breath=0.3)
        for k in STILL: hold(R0 * k, e * settle * FLOOR[k - 1] / np.sqrt(1 + (R0 * k / cf) ** 3))          # once it is still: octaves and fifths only

    if on('tritone'):                                                           # ---- #4, low strings: the hall watching
        env = c([(0.8, 0), (5, 0.42), (9, 0.3), (P.arr + 2, 0.36), (P.sit - 1, 0.25), (P.sit + 4, 0.0), (P.den + 0.3, 0.0), (P.den + 2.4, 0.4),
                 (P.sil_a + 0.2, 0.36), (P.sil_a + 2.0, P.sv), (P.sil_b, 0.0)])
        cf = c([(0, 380), (5, 900), (9, 520), (P.sit, 420), (P.den, 420), (P.den + 2.4, 800), (P.sil_a + 2, 400)], 0.5)
        S.voice(R0 * 45 / 16, [(k, k ** -1.1) for k in range(1, 10)], env, rg('tritone'), cutoff=cf, formant=cello, detune=6.0, wander=4.0, spread=0.55, level=0.55, jitter=2.5, flutter=0.07)
        S.air('high', env, lambda f: bp(f, 200, 2500, 1) * cello(f), rg('tritone:bow'), 0.012)

    if on('clear'):                                                             # ---- the candidate: the root, high and plain
        env = c([(P.arr + 0.2, 0), (P.arr + 3, 0.3), (P.arr + 8, 0.2), (P.sit - 0.5, 0.0), (P.pen_a + 0.5, 0.0), (P.pen_a + 3, 0.22), (P.pen_b - 1, 0.2), (P.pen_b + 1.5, 0.0)])
        S.voice(R0 * 16, [(1, 1.0), (2, 0.12)], env, rg('clear'), detune=1.2, wander=0.8, copies=2, spread=0.6, breath=0.15, level=0.20)

    if on('cold'):                                                              # ---- b6: the rule
        env = c([(P.rule_t, 0), (P.rule_t + 1.6, 0.5), (P.rule_t + 5, 0.42), (P.mem_a - 1.3, 0.45), (P.mem_a - 0.6, 0.0)]) * (P.rule_gain / 0.6)
        S.voice(R0 * 64 / 5, [(1, 1.0), (2, 0.3), (3, 0.06)], env, rg('cold'), detune=1.6, wander=1.0, spread=0.7, breath=0.15, level=0.30, jitter=1.0, flutter=0.04)
        S.voice(R0 * 16 / 5, [(1, 1.0), (2, 0.5), (3, 0.2)], env * c([(P.rule_t + 1.5, 0), (P.rule_t + 6, 1)]), rg('cold:low'), group='low', detune=4, wander=3, cutoff=420, level=0.20)
        S.air('high', env, lambda f: bp(f, 600, 3000, 1), rg('cold:air'), 0.009)

    if on('glass'):                                                             # ---- the memo: one high glass tone, then its neighbour
        env = c([(P.mem_a + 0.2, 0), (P.mem_a + 2.5, 0.45), (P.mh, 0.5), (P.cut - 0.05, 0.6), (P.cut + 0.12, 0.0)], 0.08)
        S.voice(R0 * 128 / 5, [(1, 1.0), (2, 0.28), (3, 0.05), (2.756, 0.035)], env, rg('glass'), group='glass', detune=1.0, wander=0.7, spread=0.75, breath=0.2, level=0.17)
        env2 = c([(P.mh, 0), (P.mh + 1.2, 0.3), (P.cut - 0.05, 0.42), (P.cut + 0.12, 0.0)], 0.08)
        S.voice(R0 * 45 / 2, [(1, 1.0), (2, 0.25)], env2, rg('glass:2'), group='glass', detune=1.0, wander=0.7, spread=0.75, breath=0.2, level=0.17)

    if on('rub'):                                                               # ---- b2 against the root: something wrong was done
        e = c([(P.den + 0.15, 0), (P.den + 1.8, 0.6), (P.sil_a, 0.5), (P.sil_a + 1.8, 0.0)])
        e = np.maximum(e, c([(P.mh, 0), (P.mh + 1.5, 0.22), (P.cut, 0.30), (P.cut + 0.2, 0.0)], 0.08))
        for k, E in enumerate(P.E): e = np.maximum(e, c([(E, 0), (E + 0.9, 0.30 + 0.08 * k), (E + 3, 0.2), (E + 6.5, 0.0)]))
        e = e * (c([(0, 1), (res - 2.5, 1), (res - 1.0, 0), (D, 0)]))
        S.voice(R0 * 16 / 15, [(1, 0.6), (2, 1.0), (4, 0.25)], e, rg('rub'), group='low', cutoff=420, detune=2.0, wander=2.0, spread=0.3, level=0.42)
        S.voice(R0, [(1, 0.6), (2, 1.0), (4, 0.25)], e, rg('rub:root'), group='low', cutoff=420, detune=1.0, wander=1.0, spread=0.3, level=0.42)

    if on('waver'):                                                             # ---- the two neighbours of the fifth
        fa = [(0, 320.0), (P.four, 320.0)]; fb = [(0, 281.25), (P.four, 281.25)]
        shapes = (((0.8, 0), (3.2, 15), (4.6, 16), (-2.2, 14), (-0.5, 0)),                      # one lean in and back
                  ((0.6, 0), (2.2, 16), (3.3, 6), (4.6, 17), (-2.0, 15), (-0.4, 0)),            # back and forth
                  ((0.8, 0), (3.6, 17.5), (5.0, 17.5), (-1.6, 12), (-0.3, 0)))                  # a long one
        for k, E in enumerate(P.E):
            B = P.Bk[k]
            for dt, lean in shapes[k % 3]:
                t = (B + dt) if dt >= 0 else (E + dt)
                fa.append((t, 320.0 - lean)); fb.append((t + 0.35, 281.25 + lean * 0.8))
        B4 = P.Bk[-1]                                                           # the fourth: closer and closer, the beat slowing: 5.5, 2.9, 1.5, 1, 0.5 Hz
        fa += [(B4 + 0.8, 320.0), (B4 + 4.5, 303.0), (P.pd, 301.5), (P.typ, 300.8), (res - 0.05, 300.5), (res + 0.6, 300.25), (D, 300.25)]
        fb += [(B4 + 1.2, 281.25), (B4 + 5.0, 297.5), (P.pd, 298.6), (P.typ, 299.3), (res - 0.05, 299.5), (res + 0.6, 299.75), (D, 299.75)]
        ea = c([(P.four + 0.5, 0), (P.four + 3, 0.30), (P.Bk[0], 0.34), (P.typ, 0.30), (res - 0.05, 0.32), (res + 1.0, 0.0)])
        eb = c([(P.four + 2.5, 0), (P.four + 5, 0.26), (P.Bk[0], 0.32), (P.typ, 0.28), (res - 0.05, 0.32), (res + 1.0, 0.0)])
        for nm, fpts, env in (('waver:a', fa, ea), ('waver:b', fb, eb)):
            S.voice(c(fpts, 0.45), [(k, k ** -1.6) for k in range(1, 8)], env, rg(nm), cutoff=1400, formant=viola, detune=3.0, wander=2.0, copies=2, spread=0.5, breath=0.22, level=0.30, jitter=2.0, flutter=0.06)
            S.air('high', env, lambda f: bp(f, 250, 2800, 1) * viola(f), rg(nm + ':bow'), 0.010)

    if on('metal'):                                                             # ---- bowed metal, far off: partials that come and go
        ea = c([(1.5, 0), (6, 0.5), (10, 0.3), (P.arr + 8, 0.25), (P.sit + 2, 0.0), (P.four, 0.0), (P.four + 4, 0.3), (P.bk(1), 0.4), (P.Bk[-1], 0.45), (P.Bk[-1] + 5, 0.2), (P.typ - 0.2, 0.0)])
        eb = c([(P.rule_t + 1, 0), (P.rule_t + 5, 0.25), (P.mem_a - 1.3, 0.25), (P.mem_a - 0.6, 0.0), (P.Bk[0], 0.0), (P.bk(2), 0.25), (P.Bk[-1] + 3, 0.2), (P.typ - 0.2, 0.0)])
        r = rg('metal')
        for base, ratios, env, lvl in ((100.0, (1.0, 1.506, 2.0, 2.514, 2.662, 3.30, 3.578, 4.166, 5.433, 6.795), ea, 0.16),
                                       (400.0, (1.0, 1.59, 2.14, 2.30, 2.65, 2.92, 3.16, 3.50), eb, 0.07)):
            for q in ratios:
                sw = np.clip(0.3 + 0.9 * S.noise(r, 0.04, 0.14), 0.0, 2.0) ** 1.5
                for det in (0.0, 1.8):
                    S.osc('high', np.full(S.m, base * q * 2 ** (det / 1200)), env * sw * lvl * q ** -0.8 / 1.4, r.uniform(-0.8, 0.8), r.uniform(0, 6.283))

    ped = np.zeros(S.m)
    if on('pedal'):                                                             # ---- the routing: a pedal a fourth below the root
        ped = c([(P.inst_t, 0), (P.inst_t + 1.6, 0.6), (P.exit, 0.55), (P.exit + 3.5, 0.0)]) * (P.inst_gain / 0.7); r = rg('pedal')
        S.still(R0 * 0.75, ped, r, level=0.34, width=30); S.still(R0 * 1.5, ped, r, level=0.40, width=40)
        for k in range(16, 37): S.osc('high', np.full(S.m, R0 * 0.75 * k), ped * 0.004 * (k / 16.0) ** -1.0, 0.0, 0.0)          # a little electrical edge

    if on('bloom'):                                                             # ---- the fifth, at last: still, in tune, quiet
        e1 = c([(res - 0.1, 0), (res + 0.9, 0.5), (res + 3, 0.5), (res + 5, 0.42), (P.exit + 1, 0.34), (P.c1, 0.25), (P.c2 + 1, 0.14), (he - 0.3, 0.0)])
        e2 = c([(P.rep - 0.2, 0), (P.rep + 3, 0.58), (D - 6.5, 0.55), (D - 0.6, 0.0)]) * (P.reprise_gain / 0.5) if P.rep is not None else np.zeros(S.m)
        e3 = e2 * c([(0, 0), (P.rep + 1.5, 0), (P.rep + 5, 1), (D, 1)]) if P.rep is not None else e2          # the 5/4 third: late, soft, only at the end
        for f, a in ((150.0, 0.5), (300.0, 0.6), (600.0, 0.5), (200.0, 0.3), (400.0, 0.3), (800.0, 0.35), (1200.0, 0.2)): hold(f, (e1 + e2) * a * 0.27)
        for f, a in ((250.0, 0.14), (500.0, 0.22), (1000.0, 0.07)): hold(f, e3 * a * 0.27)
    hold(150.0, ped * 0.09)                                                     # the pedal's octaves reach up into the fifth that is already there
    r = rg('still')
    for f in sorted(bank): S.still(f, bank[f], r)

    ir = score_ir(SRS)
    low = np.tanh(0.45 * S.low) / 0.45                                          # the drones lean on the tape a little: warmth, and grit in the rub
    y = low + 0.30 * convolve_ir(low, ir, cross=0.3) + 0.70 * S.high + 0.80 * convolve_ir(S.high, ir, cross=0.3)
    if C.A.has_memo:                                                            # the memo is thin: no seven-second tail of the drone lingering under the glass tone
        gate = c([(0, 1), (P.mem_a - 1.25, 1), (P.mem_a - 0.45, 0), (P.mh - 0.35, 0), (P.mh - 0.05, 1), (D, 1)], 0.05)
        y *= np.interp(np.arange(S.n) / HOP, np.arange(S.m), gate).astype(np.float32)[:, None]
    y += 0.70 * S.glass + 0.80 * convolve_ir(S.glass, ir, cross=0.3) + S.pure
    # (no reverberation on the still tones: a room gives each steady sinusoid a random level in each ear, and these are meant to be plain)
    bal = math.sqrt(rms(y[:, 1]) / (rms(y[:, 0]) + 1e-12)); bal = min(max(bal, 0.84), 1.19)      # the random phases leave one side a touch heavier: level them
    y[:, 0] *= bal; y[:, 1] /= bal
    y = resample_fft(y, SR // SRS)
    out = np.zeros((C.n, 2), np.float32); m = min(C.n, len(y)); out[:m] = y[:m]
    return out

def layer_pulse(C):
    """The sub pulse. In the memo a slow heartbeat (two soft thumps, 44 and 50 Hz, the pair every 1.28 s closing to 1.12 s),
    stopped dead by the lightning; while the four deliberate a single soft throb on the root every four seconds, which stops
    before the fourth decides; and a low dry thud, a softer cousin of 'Permission denied', under each purposely failed submission.
    Each thump carries some second and third harmonic so it survives small loudspeakers. Nominal: the thud under a failed submission peaks at 0.75, a heartbeat's first thump at 0.3 rising to 0.55."""
    P = score_plan(C); n = C.n; out = np.zeros((n + 3 * SR, 2), np.float32)
    def thump(f1, f0, tau, att, L=1.6, h2=0.34, knock=0.0, drop=0.03):
        u = np.arange(int(L * SR)) / SR; ph = 2 * math.pi * (f0 * u + (f1 - f0) * drop * (1 - np.exp(-u / drop)))
        e = (0.5 - 0.5 * np.cos(math.pi * np.minimum(u / att, 1.0))) * np.exp(-u / tau)
        y = (np.sin(ph) + h2 * np.sin(2 * ph + 0.6) + 0.3 * h2 * np.sin(3 * ph + 1.1)) * e
        if knock: y += knock * modal(len(u), [185.0, 260.0], [0.03, 0.02], [1.0, 0.6])
        return (fade_end(y, 0.25) / np.max(np.abs(y))).astype(np.float32)
    lub, dub = thump(58, 44, 0.13, 0.012), thump(64, 50, 0.10, 0.010)
    # (v11: the incident files have a rhythm of their own, the stamps: the cue file says so and no heartbeat is laid under them)
    if C.A.has_memo and getattr(C.A, 'heartbeat', True):
        t = P.mem_a + 0.9; end = P.cut - 0.45
        while t < end:
            u = (t - P.mem_a) / max(1e-6, P.cut - P.mem_a); a = 0.24 + 0.22 * u
            place(out, t, lub, a); place(out, t + 0.29, dub, 0.62 * a); t += 1.28 - 0.16 * u
    throb = thump(52, 50, 0.42, 0.08, L=2.4)
    t = P.Bk[0]
    while t < P.Bk[-1] + 4.5 and t < P.typ - 3.0: place(out, t, throb, 0.45); t += 4.0
    thud = thump(62, 46, 0.22, 0.005, knock=0.25)
    for E in P.E: place(out, E + 0.02, thud, 0.75)
    return out[:n]
