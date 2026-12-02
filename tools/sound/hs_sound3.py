# hs_sound3.py: the sound of the two parts of the picture rebuilt on 1 Dec (builder `sound3`): the cues are tools/sound/sound3_cues.py's.
#
#   layer `intro3`  span 's3intro' { k }: INTRO B, film 0 to the cell. Everything is placed from k (film seconds worked out from the shots, the insert's
#                   frame u and the hologram's clock h). The flight's air and the held sky; the train heard coming; in through its window; the car
#                   (a rumble under 250 Hz, the rail's joints two by two, the gangway doors, a thin murmur at each device); out of the window (the
#                   whoosh); the night city and its rain at the board; the picture leaving the board (a shimmer that rises); the pulse over the city
#                   (a low swell that travels, the towers coming on one after another); the figure (a low warm bed, all of it under 300 Hz, that goes
#                   with the voice's own loudness); the arm; the in-breath; THE BURST (a bloom that falls from 70 to 32 Hz, a bright tail, embers);
#                   the flight along the arm; the arrival at his window.
#                   THIS LAYER IS WRITTEN AT THE LEVEL IT HAS IN THE FINISHED EFFECTS MIX (dBFS): make_sound.py adds it AFTER the mastering
#                   (hs_sound3.ABSOLUTE), because the owner's voice is laid over the mix at its own file's level by tools/make_cut4c.sh and this
#                   layer is held against that file: between 300 Hz and 4 kHz it is kept VOICE_UNDER dB under the voice while the voice plays.
#   layer `end3x`   events 's3hit' { kind }, spans 's3span' { kind }, span 's3wake': the ending's new instants in the shaft's own room (hs_v11._Room,
#                   hs_new.shaft_ir, the kernels of hs_v11c: the same sounds the gangway already has), and the stored units waking as he falls past.
#                   Mixed at the level of the layer `well` and under the mastering's gain, but NOT part of the sum the mastering is worked out on
#                   (hs_sound3.APART): every sound the film had keeps exactly the level it had.
import os, math, json
import numpy as np
import hs_core
from hs_core import *
import hs_v11, hs_v11c, hs_new

EVENTS = ('s3hit',); SPANS = ('s3intro', 's3span', 's3wake')
hs_core.EVENT_TYPES += tuple(k for k in EVENTS if k not in hs_core.EVENT_TYPES)
hs_core.SPAN_TYPES += tuple(k for k in SPANS if k not in hs_core.SPAN_TYPES)

VOICE_WAV = os.environ.get('HALDEN_VOICE_WAV') or os.path.join(PROJECT, 'out', 'audio_ib', 'clip_voice_1p1.wav')   # what make_cut4c.sh lays (unity gain)
VOICE_UNDER = 13.0            # dB: the layer's 300 Hz - 4 kHz band under the voice's (asked: 12; one more for the measuring window)
VOICE_FLOOR = -46.0           # dBFS: the voice's band level is not taken lower than this (its pauses)
BAND = (300.0, 4000.0)

def _db(x): return float(10.0 ** (x / 20.0))
def _env(t, pts):
    """Piecewise-linear curve through (time, value) points, flat outside."""
    p = sorted(pts); return np.interp(t, [a for a, _ in p], [b for _, b in p])
def _win(t, a, b, up=0.05, down=0.05): return smoothstep((t - a) / max(up, 1e-4)) * (1.0 - smoothstep((t - (b - down)) / max(down, 1e-4)))
def _unit(y, level_db): y = np.asarray(y, np.float64); return y * (_db(level_db) / (rms(y) + 1e-12))
def _pan2(y, pan):
    """mono (L,) and a pan curve or number -> (L, 2), equal power"""
    th = (np.clip(pan, -1.0, 1.0) + 1.0) * (math.pi / 4.0); return np.stack([y * np.cos(th), y * np.sin(th)], axis=1)
def _band_level(x, hop):
    """dBFS of the 300 Hz - 4 kHz band of x (L,) or (L, 2), every `hop` samples (RMS over 4 hops)."""
    m = x.mean(axis=1) if x.ndim == 2 else x; b = fft_filter(np.asarray(m, np.float64), lambda f: bp(f, BAND[0], BAND[1], 4))
    e = boxcar(b * b, 4 * hop); return 10.0 * np.log10(np.maximum(e[::hop], 1e-14))

def voice_levels(t0, n_total, hop=480):
    """The owner's voice as the cut lays it: (band level in dBFS every hop from film 0, first and last film second it is above -40 dBFS), or None."""
    if not os.path.exists(VOICE_WAV): return None
    x, sr = read_wav(VOICE_WAV)
    if sr != SR: return None
    buf = np.zeros(n_total); i0 = int(round(t0 * SR)); m = min(len(x), n_total - i0)
    if m <= 0: return None
    buf[i0:i0 + m] = x[:m].mean(axis=1); lv = _band_level(buf, hop); on = np.nonzero(lv > -40.0)[0]
    if not len(on): return None
    return lv, on[0] * hop / SR, on[-1] * hop / SR

# ---- sound4 (1 Dec, evening): the hologram scene re-timed to the picture as it now is (the pulse is a ring; the burst is a POWER SURGE; the flight holds, then moves)
V_PEAK, V_END = 35.0, 18.0    # m/s: the flight's peak speed (h 270-290) and its speed into the window (h 336): the brief's numbers
BED_DARK_DB = -60.0           # dBFS: the night city and rain after the surge (it stood at -41 before it)
S4_PULSE_SWEEP = False        # director 1 Dec 18:45, OWNER: 'the weird whirr' at the pulse must go (the rising sweep; the soft screen ticks stay)
S4_CLACKS = False             # director 1 Dec 18:45, OWNER: 'the clacking sound' at the power surge must not exist (the relay clacks)
S4_LIFT_SHIMMER = False       # director 1 Dec 22:20, OWNER on r3t: 'the sound that happens at second 34 to 35 is not that good': the rising seven-note shimmer as the picture leaves the board is out
S4_BURST_SAG = True           # the burst's own ring is pulled down with the power (from 0.5 s after it; its first half second is sound3's, untouched)
S4_PARTS = {}                 # each sound4 part ALONE, as laid (before the cut under the voice): film s, length, peak, RMS. Written to $HALDEN_S4_PARTS (a .json) if set
def _part(name, at, x, what=''):
    x = np.asarray(x, np.float64)
    if len(x): S4_PARTS[name] = {'t': round(float(at), 4), 'len': round(len(x) / SR, 3), 'peak_db': round(float(to_db(np.max(np.abs(x)) + 1e-12)), 1), 'rms_db': round(float(to_db(rms(x) + 1e-12)), 1), 'what': what}
def _swept(L, rng, fa, fb, nseg=10):
    """Noise whose band climbs (or falls) from fa to fb over its length: overlapping pieces, each a band round its own centre. -> (L, 2)"""
    y = np.zeros((L, 2)); hopn = max(64, L // nseg)
    for i in range(nseg + 1):
        c = i * hopn; fc = fa * (fb / fa) ** (i / nseg); a = max(0, c - hopn); b = min(L, c + hopn)
        if b - a < 128: continue
        w = 0.5 + 0.5 * np.cos(math.pi * (np.arange(a, b) - c) / hopn)
        y[a:b] += noise_shaped(b - a, rng, lambda f, fc=fc: bell(f, fc, 1.5), ch=2) * w[:, None]
    return y
def relay_clack(rng):
    """A big relay dropping out: the contact's click, its frame's short knock, a smaller bounce 22 ms on. -> mono, peak 1."""
    L = int(0.16 * SR); y = np.zeros(L)
    for dt, a in ((0.0, 1.0), (0.022, 0.4)):
        Lk = int(0.12 * SR); kk = modal(Lk, np.array([330.0, 610.0, 1250.0]) * rng.uniform(0.93, 1.07), [0.03, 0.018, 0.009], [1.0, 0.7, 0.5], phases=rng.uniform(0, 6.283, 3)) * np.minimum(np.arange(Lk) / 48.0, 1.0)
        kk = kk / (np.max(np.abs(kk)) + 1e-12) + 0.7 * np.pad(burst(1200, rng, 0.006, 900, 5500, attack=0.0005), (0, Lk - 1200))
        place(y, dt, kk, a)
    y = fade_end(y, 0.02); return y / (np.max(np.abs(y)) + 1e-12)

# ================================================================================================================ the intro
def rail_clack(rng, bright=1.0):
    """A wheel over a rail joint, heard inside the car: the floor's thump (three low notes) and a little of the steel. -> mono, peak 1."""
    L = int(0.35 * SR); v = np.arange(L) / SR
    y = modal(L, np.array([68, 117, 196]) * rng.uniform(0.96, 1.04), [0.07, 0.05, 0.03], [1.0, 0.7, 0.4], phases=rng.uniform(0, 6.283, 3)) * np.minimum(v / 0.003, 1.0)
    y += 0.18 * bright * burst(L, rng, 0.012, 250, 1400, attack=0.001)
    return fade_end(y, 0.05) / (np.max(np.abs(y)) + 1e-12)

def car_door(rng):
    """The door between two cars as the lens goes through it: the seal's air, the gangway's rattle louder for a moment, a soft latch. -> (L, 2), peak 1."""
    L = int(1.3 * SR); v = np.arange(L) / SR; c = 0.55
    air = noise_shaped(L, rng, lambda f: bp(f, 180, 1500, 2), ch=2) * (np.exp(-0.5 * ((v - c) / 0.2) ** 2))[:, None]
    rattle = np.zeros(L)
    for dt in np.sort(rng.uniform(c - 0.3, c + 0.3, 9)): place(rattle, dt, burst(1500, rng, 0.004, 400, 2200), rng.uniform(0.2, 0.5))
    latch = np.zeros(L); place(latch, c + 0.33, modal(4000, [310, 520, 190], [0.03, 0.02, 0.05], [0.8, 0.5, 1.0]) * np.minimum(np.arange(4000) / 96.0, 1.0), 0.8)
    y = 0.55 * air / (np.max(np.abs(air)) + 1e-12) + _pan2(0.5 * rattle + latch, 0.0)
    return y / (np.max(np.abs(y)) + 1e-12)

def burst_bloom(rng):
    """THE BURST: a deep bloom (a tone that falls from 70 to 32 Hz and a low cloud that opens), a bright tail (sixteen high notes that are not a chord
    and die over two seconds, a spray of air above 4 kHz). -> (L, 2), peak 1."""
    L = int(4.2 * SR); v = np.arange(L) / SR
    ph = 2 * math.pi * np.cumsum(32.0 + 38.0 * np.exp(-v / 0.22)) / SR
    sub = np.sin(ph) * np.minimum(v / 0.006, 1.0) * np.exp(-v / 0.75)
    cloud = noise_shaped(L, rng, lambda f: bp(f, 35, 260, 2), ch=2) * (np.minimum(v / 0.03, 1.0) * np.exp(-v / 0.6))[:, None]
    body = noise_shaped(L, rng, lambda f: bp(f, 250, 2200, 1), ch=2) * (np.minimum(v / 0.004, 1.0) * np.exp(-v / 0.16))[:, None]
    tail = np.zeros((L, 2))
    for f in np.geomspace(1700, 9200, 16) * rng.uniform(0.97, 1.03, 16):
        tau = rng.uniform(0.7, 2.2) * (2500.0 / f) ** 0.3; on = rng.uniform(0.0, 0.12)
        p = np.sin(2 * math.pi * f * v + rng.uniform(0, 6.283)) * np.exp(-np.maximum(v - on, 0) / tau) * smoothstep((v - on) / 0.02 + 1e-9) * (1 + 0.3 * np.sin(2 * math.pi * rng.uniform(3, 9) * v))
        tail += _pan2(p * rng.uniform(0.4, 1.0), rng.uniform(-0.8, 0.8))
    spray = noise_shaped(L, rng, lambda f: hp(f, 4000, 2) * lp(f, 13000, 2), ch=2) * (np.minimum(v / 0.003, 1.0) * np.exp(-v / 0.9))[:, None]
    # (first build: the tone under 120 Hz was 15 to 20 dB over everything else: on a small loudspeaker the burst would have been nearly nothing. The body and the
    #  bright tail carry it now; the deep tone is under them)
    y = 0.55 * _pan2(sub, 0.0) + 0.2 * cloud + 0.3 * body + 0.13 * tail + 0.1 * spray
    y = fade_end(y, 0.5); y = np.tanh(2.2 * y / (np.max(np.abs(y)) + 1e-12))      # (its crests rounded: fuller at the same peak)
    return y / (np.max(np.abs(y)) + 1e-12)

def layer_intro3(C):
    n = C.n; out = np.zeros((n, 2), np.float32)
    for s in C.sp('s3intro'):
        k = s.get('k') or {}; A, B = k['donut']; t_end = float(s['b']); r = C.rng('intro3')
        L = min(n, int(round((t_end + 0.0) * SR))); t = np.arange(L) / SR; y = np.zeros((L, 2))
        g = lambda name, d=None: k.get(name, d)
        def add(x, at=0.0):
            i = int(round(at * SR)); m = min(len(x), L - i)
            if m > 0 and i >= 0: y[i:i + m] += x[:m]
        f0 = float(s['a']); out_t = g('out', B)
        # ---- the flight before the train: the air past the lens, slower than it was (the stretch is slowed): soft; the held sky: the air nearly gone, a thin high air
        if A - f0 > 0.2:
            sky = g('sky'); lv = [(f0, -60.0), (f0 + 0.5, -34.0)]
            if sky: lv += [(sky[0] - 0.25, -34.0), (sky[0] + 0.3, -43.0), (sky[1] - 0.3, -43.0), (sky[1] + 0.3, -33.0)]
            lv += [(A - 0.6, -31.0), (A, -29.0), (A + 0.35, -70.0)]
            e = 10 ** (_env(t, lv) / 20.0) * (1 + 0.25 * lfo(L, r, 0.3, 1.5))
            air = noise_shaped(L, r, lambda f: bp(f, 140, 1700, 1) * (1 + 0.8 * bell(f, 480, 1.0)), ch=2); y += air * e[:, None]
            if sky:
                hi = noise_shaped(L, r, lambda f: bp(f, 2500, 9000, 2), ch=2); y += hi * (_db(-47.0) * _win(t, sky[0], sky[1], 0.4, 0.4))[:, None]
            # the train heard coming, from the sky's end (or the last two seconds) to the window: its rumble and its joints, far, rising
            ta = max(f0, (sky[1] if sky else A - 2.0)); tin = g('in', [A, A + 0.8])
            rum = noise_shaped(L, r, lambda f: bp(f, 38, 240, 2), ch=2) * (10 ** (_env(t, [(ta, -60.0), (A - 0.2, -33.0), (tin[0] + 0.2, -31.0), (tin[1], -60.0)]) / 20.0))[:, None]; y += rum
        # ---- in through the window: the air squeezed for a moment
        tin = g('in', [A, A + 0.8]); Lw = int(0.5 * SR); u = np.arange(Lw) / SR
        whup = noise_shaped(Lw, r, lambda f: bp(f, 160, 1300, 2), ch=2) * (np.exp(-0.5 * ((u - 0.22) / 0.07) ** 2))[:, None]
        add(whup * _db(-24.0) / (rms(whup[int(0.15 * SR):int(0.3 * SR)]) + 1e-12), tin[0] - 0.12)
        # ---- the car: its rumble (under 250 Hz), a little air, the joints two by two, the sway
        ca, cb = tin[0] + 0.1, out_t
        if cb - ca > 0.5:
            wcar = _win(t, ca, cb + 0.25, 0.5, 0.45)
            low = noise_shaped(L, r, lambda f: bp(f, 30, 210, 2) * (1 + 0.5 * bell(f, 62, 2.0) + 0.3 * bell(f, 124, 2.0)), ch=2) * (1 + 0.1 * lfo(L, r, 0.2, 0.9))[:, None]
            y += low * (_db(-34.0) * wcar)[:, None]      # (no strong note in it: a rumble, not a fan)
            airc = noise_shaped(L, r, lambda f: bp(f, 300, 2400, 1), ch=2); y += airc * (_db(-47.0) * wcar)[:, None]
            # (bogies: two wheels 0.115 s apart, a rail joint every 0.86 s, a second bogie 0.3 s after the first: da-dum .. da-dum)
            tj = ca + 0.25; j = 0
            while tj < cb + 0.1:
                for dt, a in ((0.0, 1.0), (0.115, 0.85), (0.30, 0.6), (0.415, 0.5)):
                    kk = rail_clack(r); add(_pan2(kk * (_db(-20.0) * a * r.uniform(0.8, 1.0)), r.uniform(-0.3, 0.3)), tj + dt)      # (-27 at first: not to be found in the rumble by measurement)
                tj += 0.86 * r.uniform(0.985, 1.015); j += 1
            # ---- the doors between the cars
            for name, lev in (('door1', -28.0), ('door2', -30.0)):
                td = g(name)
                if td is not None: add(car_door(C.rng('intro3:' + name)) * _db(lev), td - 0.55)
            # ---- a thin murmur at each device (the stream's own small loudspeaker is the voice itself: this is only the device's presence)
            for name, pan in (('laptop', 0.3), ('phone', -0.3), ('monitor', 0.0)):
                w = g(name)
                if not w: continue
                Lm = int((w[1] - w[0]) * SR); um = np.arange(Lm) / SR
                mm = noise_shaped(Lm, C.rng('intro3:' + name), lambda f: bp(f, 700, 2600, 2) * (1 + 2.0 * bell(f, 1500, 3.0)))[:, 0]
                mm *= (0.5 + 0.5 * np.sin(2 * math.pi * 3.7 * um + 6.283 * boxcar(C.rng('intro3:w' + name).standard_normal(Lm), 4800))) ** 2 * _win(um, 0.0, um[-1], 0.5, 0.5)
                add(_pan2(mm * _db(-52.0) / (rms(mm) + 1e-12), pan), w[0])
        # ---- out of the window: the whoosh (it gathers from the whip, peaks as the lens passes the glass, and opens into the night)
        tw = g('whip', out_t - 0.9); Lo = int((out_t - tw + 1.3) * SR); uo = np.arange(Lo) / SR; pk = out_t - tw
        eo = np.where(uo < pk, np.exp((uo - pk) / 0.28), np.exp(-(uo - pk) / 0.33))
        wo = np.zeros((Lo, 2))
        for fc, a in ((260, 1.0), (620, 0.8), (1400, 0.55), (3000, 0.3)):
            wo += a * noise_shaped(Lo, r, lambda f, fc=fc: bell(f, fc, 1.2), ch=2) * (eo ** (1.0 + fc / 1500.0))[:, None]
        i0, i1 = int((pk - 0.15) * SR), int((pk + 0.15) * SR); add(wo * _db(-19.0) / (rms(wo[max(0, i0):i1]) + 1e-12), tw)
        # ---- the night city and its rain, from the window on (lower once the figure is there, a little again along the arm)
        hb = g('burst', B); hl = g('lift', [hb, hb]); fe = g('flight_end', B)
        if B - out_t > 1.0:
            dark = g('dark')
            if dark is not None and dark > hb + 0.2:     # sound4: THE POWER SURGE: the city's bed and its rain fall with the lights and STAY down (19 dB) to the cell
                ec = 10 ** (_env(t, [(out_t - 0.25, -80.0), (out_t + 0.5, -37.0), (hl[0], -37.0), (hl[1] + 0.8, -40.0), (hb, -41.0), (hb + 0.1, -41.0), (dark, BED_DARK_DB), (t_end - 0.05, BED_DARK_DB), (t_end, -80.0)]) / 20.0)
            else: ec = 10 ** (_env(t, [(out_t - 0.25, -80.0), (out_t + 0.5, -37.0), (hl[0], -37.0), (hl[1] + 0.8, -40.0), (hb, -41.0), (hb + 2.0, -39.0), (fe, -41.0), (t_end - 0.05, -70.0)]) / 20.0)
            rain = noise_shaped(L, r, lambda f: hp(f, 1800, 1) * lp(f, 11000, 2) * (1 + 0.7 * bell(f, 4500, 1.0)), ch=2) * (1 + 0.18 * lfo(L, r, 0.15, 0.8))[:, None]
            hum = noise_shaped(L, r, lambda f: bp(f, 45, 210, 2), ch=2)
            bedx = (0.8 * rain + 1.0 * hum) * ec[:, None]; y += bedx
            if dark is not None:
                _part('bed_before_surge', hb - 0.9, bedx[int((hb - 0.9) * SR):int(hb * SR)], 'the night city and rain ALONE, the 0.9 s before h 222')
                _part('bed_after_dark', dark, bedx[int(dark * SR):int(fe * SR)], 'the night city and rain ALONE, h 242 to h 336')
            del bedx
            m0 = int(out_t * SR)
            for td in np.sort(r.uniform(out_t + 0.4, max(out_t + 0.5, fe), int(max(0, fe - out_t) * 5))):
                fq = r.uniform(1300, 3200); kk = modal(1800, [fq, fq * 1.7], [0.008, 0.005], [1.0, 0.4]); lvd = r.uniform(-52.0, -44.0); pnd = r.uniform(-0.9, 0.9)
                if dark is not None and td > hb: continue      # (sound4: no drips once the power goes: near silence)
                add(_pan2(kk * _db(lvd), pnd), td)
        # ---- the picture leaves the board: a shimmer that rises (seven notes an octave up over the lift, a little bright air)
        if g('lift') and S4_LIFT_SHIMMER:
            la, lb = hl; Ls = int((lb - la + 1.2) * SR); us = np.arange(Ls) / SR; d_ = lb - la; pr = np.clip(us / d_, 0.0, 1.3)
            sh = np.zeros((Ls, 2)); rr = C.rng('intro3:lift')
            for i, f in enumerate((392.0, 523.0, 659.0, 784.0, 1047.0, 1319.0, 1568.0)):
                ph = 2 * math.pi * np.cumsum(f * 2.0 ** (np.minimum(pr, 1.0))) / SR
                p = np.sin(ph + rr.uniform(0, 6.283)) * (1 + 0.5 * np.sin(2 * math.pi * rr.uniform(4, 9) * us)) / (1 + i * 0.35)
                sh += _pan2(p, rr.uniform(-0.6, 0.6))
            sh += 0.6 * noise_shaped(Ls, rr, lambda f: bp(f, 4200, 10000, 2), ch=2)
            es = smoothstep(us / (0.75 * d_)) ** 1.5 * np.where(us < d_, 1.0, np.exp(-(us - d_) / 0.3))
            add(sh * (es * _db(-31.0) / (rms(sh) + 1e-12))[:, None], la)
        # ---- sound4: THE PULSE IS A RING OF LIGHT that leaves the figure's chest and grows until its edge leaves the frame; the billboards switch on as it
        #      crosses them. A rising sweep that opens from the centre outward (a low note that climbs two octaves, 55 > 220 Hz, and an air band that climbs
        #      4.5 > 9 kHz, above the voice's band), loudest as the edge leaves the frame, over by the pulse's end; one soft "on" tick per billboard.
        if g('pulse'):
            pa, pb = g('pulse'); po = g('pulse_out', pa + 0.8 * (pb - pa)); d_ = pb - pa; Lp = int((d_ + 0.2) * SR); up = np.arange(Lp) / SR; rr = C.rng('intro3:pulse')
            x = np.clip(up / max(po - pa, 0.1), 0.0, 1.0); envp = smoothstep(up / max(po - pa, 0.1)) ** 1.3 * (1.0 - smoothstep((up - (po - pa)) / max(pb - po, 0.05)))
            ph = 2 * math.pi * np.cumsum(55.0 * 4.0 ** x) / SR; b1 = np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.22 * np.sin(3 * ph); b2 = np.sin(1.004 * ph + 1.3) + 0.5 * np.sin(2.008 * ph + 0.4) + 0.22 * np.sin(3.012 * ph)
            body = (_pan2(b1, -0.9 * x) + _pan2(b2, 0.9 * x)) * envp[:, None]
            air = _swept(Lp, rr, 4500.0, 9000.0); air = (_pan2(air[:, 0], -0.95 * x) + _pan2(air[:, 1], 0.95 * x)) * envp[:, None]
            i0, i1 = int(0.5 * (po - pa) * SR), int((po - pa) * SR)
            pl = body * (_db(-27.0) / (rms(body[i0:i1]) + 1e-12)) + air * (_db(-36.0) / (rms(air[i0:i1]) + 1e-12))
            if S4_PULSE_SWEEP: add(pl, pa)
            _part('pulse_sweep', pa, pl, 'the ring: rising sweep, centre outward (h %s)' % 'pulse')
            for i, tb in enumerate(g('boards_on') or []):
                pn = (0.3, -0.55, 0.8, -0.9)[i % 4]; fq = rr.uniform(170, 230)
                kk = modal(9600, [fq, fq * 2.01, fq * 3.2], [0.09, 0.05, 0.03], [1.0, 0.4, 0.2]) * np.minimum(np.arange(9600) / 192.0, 1.0)      # (4 ms of attack: a screen coming on)
                kk = kk * _db(-27.0) / (np.max(np.abs(kk)) + 1e-12); kk[:1200] += burst(1200, rr, 0.005, 4500, 9500, attack=0.0005) * _db(-22.0)      # (first build: -32 / -30, not to be found in the layer by measurement)
                add(_pan2(kk, pn), tb); _part('board_on_%d' % (i + 1), tb, kk, 'a billboard switches ON as the ring crosses it (pan %+.2f)' % pn)
        # ---- the figure: a low warm bed (55 / 82.5 / 110 / 165 Hz, slowly beating: all under 300 Hz) that goes with the voice's loudness
        vl = voice_levels(k['voice_t0'], L) if k.get('voice_t0') is not None else None
        if g('figure'):
            fa, fb = g('figure'); wf = _win(t, fa, fb, 1.2, 0.25); rr = C.rng('intro3:figure'); bed = np.zeros((L, 2))
            for f, a in ((55.0, 1.0), (82.5, 0.7), (110.0, 0.55), (165.0, 0.3), (220.0, 0.12)):
                for c in (0, 1): bed[:, c] += a * np.sin(2 * math.pi * (f * (1 + 0.004 * (c - 0.5))) * t + rr.uniform(0, 6.283)) * (1 + 0.1 * np.sin(2 * math.pi * rr.uniform(0.15, 0.5) * t + rr.uniform(0, 6.283)))
            if vl is not None:
                lvv = np.interp(np.arange(L), np.arange(len(vl[0])) * 480, boxcar(np.clip(vl[0], -50.0, 0.0), 16))      # (0.16 s: the word's loudness, not each syllable's)
                follow = np.clip((lvv + 50.0) / 30.0, 0.0, 1.0)                                                           # -50 dBFS: 0; -20 dBFS: 1
            else: follow = np.full(L, 0.6)
            y += bed * ((0.12 + 0.88 * follow ** 1.5) * wf * _db(-27.0) / (rms(bed) + 1e-12))[:, None]
            if g('galaxy'):      # sound4: the galaxy that turns in its skull: three high partials (above the voice's band) that turn slowly from side to side, with the bed's own level
                ga, gb = g('galaxy'); wg_ = _win(t, ga, gb, 1.5, 0.2); rg = C.rng('intro3:galaxy'); gx = np.zeros((L, 2))
                for f, a in ((4699.0, 1.0), (5920.0, 0.7), (7040.0, 0.5)):
                    gx += _pan2(a * np.sin(2 * math.pi * f * t + rg.uniform(0, 6.283)) * (1 + 0.4 * np.sin(2 * math.pi * rg.uniform(0.3, 0.7) * t + rg.uniform(0, 6.283))), 0.7 * np.sin(2 * math.pi * 0.22 * t + rg.uniform(0, 6.283)))
                gx *= ((0.3 + 0.7 * follow ** 1.5) * wg_ * _db(-50.0) / (rms(gx) + 1e-12))[:, None]; y += gx
                _part('galaxy_shimmer', ga, gx[int(ga * SR):int(gb * SR)], 'the galaxy in the skull: faint slow shimmer on the figure\'s bed'); del gx
        # ---- the arm goes out: a soft sweep of air to the side it points to
        if g('arm'):
            aa, ab = g('arm'); La = int((ab - aa + 0.3) * SR); ua = np.arange(La) / SR
            sw = noise_shaped(La, C.rng('intro3:arm'), lambda f: bp(f, 350, 1800, 2))[:, 0] * np.sin(math.pi * np.clip(ua / (ab - aa + 0.25), 0, 1)) ** 2
            add(_pan2(sw * _db(-36.0) / (rms(sw) + 1e-12), 0.3 - 0.9 * np.clip(ua / (ab - aa), 0, 1)), aa)
        # ---- the in-breath: the air drawn in to the instant before the burst (60 ms of nothing, then the burst)
        if g('burst') is not None:
            br = g('breath', [hb - 0.65, hb - 0.05]); ba = br[0]; Lb = int((hb - 0.06 - ba) * SR)
            if Lb > 2000:
                ub = np.arange(Lb) / SR; d_ = Lb / SR; rr = C.rng('intro3:breath')
                ib = np.zeros((Lb, 2))
                for fc, a in ((300, 1.0), (800, 0.8), (2000, 0.6), (5000, 0.4)): ib += a * noise_shaped(Lb, rr, lambda f, fc=fc: bell(f, fc, 1.0), ch=2) * (np.exp((ub - d_) / (0.3 - 0.05 * math.log2(fc / 300.0))))[:, None]
                ib *= (np.minimum((d_ - ub) / 0.012, 1.0))[:, None]
                add(ib * _db(-21.0) / (rms(ib[-int(0.15 * SR):]) + 1e-12), ba)
            # ---- THE BURST, and the embers that fall after it
            bb = burst_bloom(C.rng('intro3:burst')) * _db(-4.5); dark = g('dark'); sg = g('surge')
            if S4_BURST_SAG and dark is not None and dark > hb + 0.5:
                # sound4: the burst's ring goes down with the power: untouched for 0.5 s, 14 dB down by the dark + 0.2 s, 34 dB down a second later (it rang for two seconds)
                ub_ = np.arange(len(bb)) / SR; bb = bb * (10 ** (_env(ub_, [(0.5, 0.0), (dark - hb + 0.2, -14.0), (dark - hb + 1.2, -34.0)]) / 20.0))[:, None]
            add(bb, hb)
            if sg:
                # sound4: THE POWER-DOWN: a big transformer spinning down: a note that falls 520 > 48 Hz with its hum shaking it, sagging in level, 0.7 s; from 60 ms after the burst and up over 0.14 s (so it does not add to the burst's own peak)
                sa, sb = sg; sa = sa + 0.06; d_ = max(sb - sa, 0.3); Lw = int((d_ + 0.25) * SR); uw = np.arange(Lw) / SR; xw = np.clip(uw / d_, 0.0, 1.0)
                ph = 2 * math.pi * np.cumsum(520.0 * (48.0 / 520.0) ** (xw ** 0.8)) / SR
                ew = smoothstep(uw / 0.14) * (1.0 - 0.5 * xw) * (1.0 - smoothstep((uw - d_) / 0.22)) * (1 + 0.35 * np.sin(2 * math.pi * 100.0 * uw) * (1 - xw))
                w1 = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.33 * np.sin(3 * ph) + 0.18 * np.sin(5 * ph)) * ew; w2 = (np.sin(1.006 * ph + 0.9) + 0.5 * np.sin(2.012 * ph) + 0.33 * np.sin(3.018 * ph + 2.0) + 0.18 * np.sin(5.03 * ph)) * ew
                wh = _pan2(w1, -0.5) + _pan2(w2, 0.5); wh *= _db(-22.0) / (rms(wh[:int(d_ * SR)]) + 1e-12); add(wh, sa); _part('power_down_whine', sa, wh, 'the power-down: a falling whine, 520 > 48 Hz')
                rc = C.rng('intro3:clacks')
                for i, tc in enumerate((g('clacks') or []) if S4_CLACKS else []):
                    pn = (-0.25, 0.45, -0.65, 0.8, -0.9, 0.9)[i % 6]; kk = relay_clack(rc) * _db((-11.0, -9.0, -8.0, -8.0, -8.0, -8.0)[i % 6])      # (the first two lie in the burst's loudest half second: lower, not to raise its peak)
                    add(_pan2(kk, pn), tc); _part('relay_clack_%d' % (i + 1), tc, kk, 'a billboard cuts out: relay (pan %+.2f)' % pn)
            rr = C.rng('intro3:embers'); te = hb + 0.25; tlast = min(t_end - 0.3, hb + 4.5) if dark is None else min(t_end - 0.3, dark)      # (sound4: no embers in the dark)
            while te < tlast:
                x = (te - hb) / 4.5; fq = rr.uniform(2400, 7200) * (1 - 0.35 * x); kk = modal(4800, [fq, fq * 1.48], [rr.uniform(0.02, 0.06), 0.012], [1.0, 0.35]) * np.minimum(np.arange(4800) / 24.0, 1.0)
                add(_pan2(kk * _db(-31.0 - 16.0 * x + rr.uniform(-4, 2)), rr.uniform(-0.9, 0.9)), te); te += rr.exponential(1.0 / (22.0 * (1 - x) ** 2 + 1.5))
        # ---- the flight along the arm (its air, a held note that rises a fifth; dark and dull as the lens goes THROUGH), and the arrival at his window
        fa2 = g('arm_alone'); face = g('face')
        if fa2 is not None:
            arr = face[0] if face else B; he = g('hold_end'); spk = g('speed_peak')
            if he is not None and spk:
                # sound4: the lens HOLDS on the standing arm to h 242, then ONE accelerating move (peak V_PEAK over h 270-290), V_END into the window: the air goes
                # with the speed: nothing during the hold, thin wind that rises with the move. (sound3's dulled second "through the arm" and its rising note are gone:
                # nothing electrical sounds after the dark.) The thread's faint high shimmer toward the window, 5.2 - 9 kHz.
                v = np.interp(t, [he, spk[0], spk[1], fe], [0.0, V_PEAK, V_PEAK, V_END]); v = np.where(t < he, 0.0, v); u_ = np.clip((t - he) / max(spk[0] - he, 0.1), 0, 1)
                v = np.where((t >= he) & (t < spk[0]), V_PEAK * u_ ** 1.8, v)                      # (accelerating: slow off the hold)
                ldb = -62.0 + 35.0 * np.sqrt(np.clip(v / V_PEAK, 0.0, 1.0))                        # 0 m/s: -62; 18 m/s: -37; 35 m/s: -27 dBFS
                ldb = np.where(t > fe, _env(t, [(fe, -62.0 + 35.0 * math.sqrt(V_END / V_PEAK)), (arr, -30.0), (t_end - 0.12, -30.0), (t_end - 0.02, -80.0)]), ldb)
                e = 10 ** (ldb / 20.0) * (1 + 0.2 * lfo(L, r, 0.5, 2.5)) * (t >= he)
                rush = noise_shaped(L, r, lambda f: bp(f, 260, 3200, 1) * (1 + 0.9 * bell(f, 900, 1.2)), ch=2)
                fw = rush * e[:, None]; y += fw; _part('flight_wind_hold', hb + 0.2, fw[int((hb + 0.2) * SR):int(he * SR)], 'the flight\'s air during the HOLD (h 222+ to 242): none')
                _part('flight_wind_peak', spk[0], fw[int(spk[0] * SR):int(spk[1] * SR)], 'the flight\'s air at peak speed (h 270-290)'); _part('flight_wind_end', fe - 0.5, fw[int((fe - 0.5) * SR):int(fe * SR)], 'the flight\'s air, last half second before h 336'); del fw
                Ln = int((arr - he) * SR)
                if Ln > 4800:
                    un = np.arange(Ln) / SR; xs = un / un[-1]; rs = C.rng('intro3:thread'); shm = np.zeros((Ln, 2))
                    for f, a in ((5200.0, 1.0), (6900.0, 0.7), (8300.0, 0.5), (9100.0, 0.3)):
                        shm += _pan2(a * np.sin(2 * math.pi * np.cumsum(f * (1 + 0.1 * xs)) / SR + rs.uniform(0, 6.283)) * (0.6 + 0.4 * np.sin(2 * math.pi * rs.uniform(4, 8) * un + rs.uniform(0, 6.283))), rs.uniform(-0.5, 0.5) * (1 - xs))
                    shm *= (_win(un, 0.0, un[-1], 0.8, 0.3) * 10 ** ((-47.0 + 6.0 * xs) / 20.0) / (rms(shm) + 1e-12))[:, None]; add(shm, he); _part('thread_shimmer', he, shm, 'the thread\'s faint high shimmer toward the window')
            else:
                th = g('through', fa2 + 0.6); wall = g('wall', fe)
                lv = [(fa2 - 0.2, -70.0), (fa2 + 0.5, -33.0), (th - 0.1, -27.0), (th + 0.15, -34.0), (th + 0.9, -31.0), (wall, -27.0), (fe, -25.0), (arr, -27.0), (t_end - 0.12, -30.0), (t_end - 0.02, -80.0)]
                e = 10 ** (_env(t, lv) / 20.0) * (1 + 0.2 * lfo(L, r, 0.5, 2.5))
                rush = noise_shaped(L, r, lambda f: bp(f, 150, 2600, 1) * (1 + 0.9 * bell(f, 650, 1.2)), ch=2)
                dull = fft_filter(rush, lambda f: lp(f, 500, 2)) * 1.6; dk = (_win(t, th - 0.1, th + 0.95, 0.1, 0.4))[:, None]
                y += (rush * (1 - dk) + dull * dk) * e[:, None]
                Ln = int((fe - fa2) * SR)
                if Ln > 4800:
                    un = np.arange(Ln) / SR; ph = 2 * math.pi * np.cumsum(220.0 * 1.5 ** np.clip(un / un[-1], 0, 1)) / SR
                    note = (np.sin(ph) + 0.4 * np.sin(2.005 * ph)) * _win(un, 0.0, un[-1], 0.6, 0.5); add(_pan2(note * _db(-40.0) / (rms(note) + 1e-12), 0.0), fa2)
            # the arrival: the air closes as the lens comes to his bars; a soft low knock of air at the window (no steel: the cell's own sounds begin at the cut)
            ta = (face[0] + 0.5 * (face[1] - face[0])) if face else B - 0.2; Lk = int(0.6 * SR); uk = np.arange(Lk) / SR
            kn = np.sin(2 * math.pi * np.cumsum(46.0 + 30.0 * np.exp(-uk / 0.05)) / SR) * np.minimum(uk / 0.012, 1.0) * np.exp(-uk / 0.11) + 0.15 * noise_shaped(Lk, r, lambda f: bp(f, 120, 700, 2))[:, 0] * np.exp(-uk / 0.05)
            add(_pan2(fade_end(kn, 0.1) * _db(-17.0) / np.max(np.abs(kn)), 0.0), ta - 0.012)
        # ---- under the voice: the band 300 Hz - 4 kHz of all of this is kept VOICE_UNDER dB under the voice's own, as long as the voice plays
        y *= (np.minimum((t_end - t) / 0.02, 1.0).clip(0.0, 1.0))[:, None]
        if vl is not None:
            hop = 480; lv_v, v0, v1 = vl
            band = np.stack([fft_filter(y[:, c], lambda f: bp(f, BAND[0], BAND[1], 4)) for c in (0, 1)], axis=1); rest = y - band
            lv_m = _band_level(band, hop); nn = min(len(lv_v), len(lv_m)); th_ = np.arange(nn) * hop / SR
            # the voice's level over a third of a second (so the layer does not pump with each syllable), never taken under the floor
            ref = np.maximum(10 * np.log10(boxcar(10 ** (lv_v[:nn] / 10.0), 33)), VOICE_FLOOR)
            need = np.minimum(0.0, ref - VOICE_UNDER - lv_m[:nn])                                                           # (dB, <= 0)
            need = -np.maximum.reduce([np.roll(-need, sft) for sft in range(-12, 13)])                                        # the deepest cut within 0.12 s either side
            need = np.where((th_ >= v0 - 0.15) & (th_ <= v1 + 0.15), need, 0.0); need = -boxcar(-need, 6)
            gd = 10 ** (np.interp(np.arange(L), np.arange(nn) * hop, need) / 20.0)
            y = rest + band * gd[:, None]
        out[:L] += y.astype(np.float32)
        if os.environ.get('HALDEN_S4_PARTS'):
            try: json.dump(S4_PARTS, open(os.environ['HALDEN_S4_PARTS'], 'w'), indent=1)
            except OSError: pass
    return out

# ================================================================================================================ the ending
# (first build: at 0.85 / 0.95 the take-down stood at -1.6 dBFS and the peak limiter took 5 dB off everything for a third of a second: it is 9 dB lower now, and
#  `her-body-on-grating` at the lip stays the hardest sound of the ending)
END_LEVEL = {'palm': 0.2, 'knee': 0.3, 'hitpalms': 0.16, 'hitchest': 0.29, 'hitchest_weight': 0.33, 'pressed': 0.27, 'handoff': 0.12, 'palms2': 0.26, 'tear': 0.045, 'strain': 0.045, 'toes': 0.08}
WAKE_RMS = 0.045       # the stored units waking, at its fullest (nominal; the layer goes in at the level of `well`)

def layer_end3x(C):
    n = C.n; R = hs_v11._Room(n, 9 * SR); out = np.zeros((n, 2), np.float32); nth = hs_v11c._counter()
    for e in C.ev('s3hit'):
        kind = e.get('kind'); r = C.rng(nth('end3x:' + str(kind))); g = e['gain']; pan = float(e.get('pan') or 0.0); t = e['t']
        if kind == 'hitchest':
            # THE TAKE-DOWN: her chest on the grating (the gangway's own `her-body-on-grating`, a little under it: that one stays the hardest sound of the ending)
            ck, wg = hs_v11c.body_grating(r); g = max(g, 0.8)
            R.put(t, ck, g, pan, level=END_LEVEL['hitchest'], wet=1.3); R.put(t, wg, g, pan, level=END_LEVEL['hitchest_weight'], wet=0.6)
        elif kind == 'hitpalms':
            for dt, pn in ((0.0, -0.15), (0.011, 0.15)): R.put(t + dt, hs_v11c.body_floor(r, 'hand'), max(g, 0.8), pan + pn, level=END_LEVEL['hitpalms'], wet=0.8)
        elif kind == 'palms2':
            for dt, pn in ((0.0, -0.15), (0.018, 0.15)): R.put(t + dt, hs_v11c.body_floor(r, 'hand'), g, pan + pn, level=END_LEVEL['palms2'], wet=0.6)
        elif kind == 'palm': R.put(t, hs_v11c.body_floor(r, 'hand'), g, pan, level=END_LEVEL['palm'], wet=0.6)
        elif kind == 'knee': R.put(t, hs_v11c.deck_land(r), g, pan, level=END_LEVEL['knee'], wet=0.8)
        elif kind == 'pressed': R.put(t, hs_v11c.plate_hit(r, 0.55, 1.0), g, pan, level=END_LEVEL['pressed'], wet=0.8)
        elif kind == 'handoff':                                          # a hand lets go: the grip's own sound, small, without its closing weight
            kk = np.asarray(hs_v11c.grip2(r, 'arm', 1), np.float64); kk = hp_causal(kk, 500.0); R.put(t, kk / (np.max(np.abs(kk)) + 1e-12), g, pan, level=END_LEVEL['handoff'], wet=0.3)
    for s in C.sp('s3span'):
        kind = s.get('kind'); d_ = s['b'] - s['a']; r = C.rng(nth('end3x:' + str(kind)))
        if d_ < 0.03: continue
        if kind in ('tear', 'strain'):
            L = int((d_ + 0.05) * SR); ld = (np.linspace(0.4, 1.0, L) if kind == 'tear' else np.sin(math.pi * np.linspace(0.1, 0.9, L)))
            R.put(s['a'], hs_v11c.creak(r, d_, ld), s['gain'], float(s.get('pan') or 0.0), level=END_LEVEL[kind], wet=0.4)
        elif kind == 'toes':
            L = int(d_ * SR); sp_ = np.sin(math.pi * np.linspace(0.0, 1.0, L)) ** 0.7
            kk = hs_v11c.skid(r, L, sp_, 'grating') * np.minimum(np.arange(L) / (0.01 * SR), 1.0) * np.minimum((L - np.arange(L)) / (0.02 * SR), 1.0)
            R.put(s['a'], kk, s['gain'], float(s.get('pan') or 0.0), level=END_LEVEL['toes'], wet=0.5)
    out += R.out(hs_new.shaft_ir(), 0.35, far_lp=3600.0, cross=0.4)
    # ---- the stored units wake as he falls past their tiers: each a small motor's note that comes up (a third up over its life) and is left above him
    #      (it falls in pitch as it is passed), with the tick of a relay; more of them toward the middle of the descent; gone by his face.
    for s in C.sp('s3wake'):
        a, b = s['a'], s['b']; d_ = b - a; face = s.get('face') or (a + 0.78 * d_); L = int((d_ + 0.6) * SR); r = C.rng('end3x:wake'); y = np.zeros((L, 2)); N = int(26 * d_ / 3.5)
        for i in range(N):
            x = r.beta(2.2, 2.0); t0 = x * (face - a - 0.15); life = r.uniform(0.35, 0.8); Lk = int(life * SR); u = np.arange(Lk) / SR
            f = r.uniform(150, 420); fr = f * (1 + 0.26 * smoothstep(u / (0.4 * life))) * (1 - 0.12 * smoothstep((u - 0.5 * life) / (0.5 * life)))
            ph = 2 * math.pi * np.cumsum(fr) / SR; kk = (np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.15 * np.sin(3.01 * ph)) * np.sin(math.pi * u / life) ** 1.5 * (1 + 0.3 * np.sin(2 * math.pi * r.uniform(18, 34) * u))
            pan = r.choice([-1, 1]) * r.uniform(0.35, 0.95); i0 = int(t0 * SR); m = min(Lk, L - i0)
            y[i0:i0 + m] += _pan2(kk * r.uniform(0.4, 1.0), pan)[:m]
            place(y, t0 + 0.02, 0.5 * burst(900, r, 0.002, 1500, 6000), r.uniform(0.2, 0.5), pan)
        tt = np.arange(L) / SR; env = smoothstep(tt / 0.5) * (1 - smoothstep((tt - (face - a - 0.45)) / 0.45))
        y *= env[:, None]; mid = y[int(0.3 * (face - a) * SR):int(0.8 * (face - a) * SR)]
        y *= WAKE_RMS / (rms(mid) + 1e-12)
        wet = np.stack([fft_filter(y[:, c], lambda f: lp(f, 2500, 1)) for c in (0, 1)], axis=1)
        i0 = int(a * SR); m = min(L, n - i0); out[i0:i0 + m] += (0.6 * y[:m] + 0.6 * np.roll(wet, int(0.037 * SR), axis=0)[:m]).astype(np.float32)
    return out

LAYERS = {'intro3': layer_intro3, 'end3x': layer_end3x}
NEEDS = {'intro3': ((), ('s3intro',)), 'end3x': (('s3hit',), ('s3span', 's3wake'))}
LEVEL_DB = {'intro3': 0.0, 'end3x': hs_v11.LEVEL_DB['well']}
ABSOLUTE = ('intro3',)         # written at its level in the finished mix: added after the mastering, at unity
APART = ('intro3', 'end3x')    # not part of the sum the mastering's gain is worked out on: what the film had keeps its level
HALL_LAYERS = ()
def active(cues):
    ev = {e['type'] for e in cues['events']}; sp = {s['type'] for s in cues['spans']}
    return [k for k in LAYERS if ev & set(NEEDS[k][0]) or sp & set(NEEDS[k][1])]
