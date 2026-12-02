#!/usr/bin/env python3
# synth.py: renders score.json with numpy/scipy only. No samples, no downloads, no models.
#   strings: every PLAYER is his own continuous bowed-string voice (band-limited Helmholtz wavetables whose brightness follows the bow, his own tuning error, drift,
#            timing, vibrato that starts late, portamento on slurs, bow noise, bow-change dips), through his own instrument BODY (a modal impulse response), from his own
#            SEAT (direct sound + early reflections by an image-source model of a shoebox hall to a spaced, angled pair), plus a diffuse TAIL (shaped noise, RT60 by band).
#   piano:   felt piano by modal synthesis (stretched partials, 2 detuned strings each, double decay, hammer low-pass by velocity, thump), through a soundboard.
# usage: synth.py <A|B> <version tag> [t0 t1]     -> work/stems_<piece>_<tag>.npz (dry stereo, low-strings dry, piano dry, tail sends)
import sys, os, json, math, time, numpy as np
from scipy import signal as ss
from multiprocessing import Pool
H = os.path.dirname(os.path.abspath(__file__)); SR = 48000; CR = 1000
P = dict(  # every tunable in one place (iterated against the references: see README)
    section=dict(vn1=9, **{'vn1.b': 5}, vn2=8, **{'vn2.b': 5}, va=6, **{'va.b': 4}, vc=6, **{'vc.b': 4}, cb=4, solo=3),
    level=dict(vn1=1.0, vn2=.9, va=.9, vc=1.3, cb=2.2, solo=1.25),
    detune_cents=5.0, note_cents=3.5, lag_ms=7.0, note_ms=9.0, vib_cents=(9, 17), vib_solo=20.0, vib_rate=(5.2, 6.4),
    fc=(2500.0, 7000.0, 16000.0), noise=0.14, wet=1.0, er=1.0, rt=dict(f=[63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000], t=[2.6, 2.6, 2.6, 2.05, 1.8, 1.75, 1.6, 1.2, .8]),
    vel_exp=0.9,
)
if os.path.exists(os.path.join(H, 'params.json')): P.update(json.load(open(os.path.join(H, 'params.json'))))

# ------------------------------------------------------------------------------------------------ wavetables
NB = 24; F0 = 30.0; TL = 8192
def tables():
    T = np.zeros((NB, 3, TL), np.float32); x = np.arange(TL) / TL
    for b in range(NB):
        fhi = F0 * 2 ** ((b + 1) / 3.0); fm = F0 * 2 ** ((b + .5) / 3.0); nh = max(1, int(17000 / fhi))
        n = np.arange(1, nh + 1)
        for k, fc in enumerate(P['fc']):
            a = (1.0 / n) * np.exp(-n * fm / fc) * (0.55 + 0.45 * np.abs(np.sin(n * np.pi * 0.105)))    # sawtooth of the Helmholtz corner, rounded by a soft bow, notched by where the bow sits
            w = np.zeros(TL)
            for i, ai in zip(n, a): w += ai * np.sin(2 * np.pi * i * x + (0 if i % 2 else np.pi))
            T[b, k] = w
    T /= np.sqrt((T[:, 2] ** 2).mean(axis=1))[:, None, None]
    return T

# ------------------------------------------------------------------------------------------------ bodies
BODY = dict(vn=(1.0, 14000), va=(.80, 11000), vc=(.37, 8000), cb=(.21, 4500))
def body_ir(kind, seed):
    sc, lp = BODY[kind]; r = np.random.default_rng(seed); n = int(.07 * SR); t = np.arange(n) / SR; h = np.zeros(n)
    modes = [(275 * sc, 14, 1.0), (460 * sc, 22, .8), (552 * sc, 25, 1.0)]
    f = 700 * sc
    while f < 7500:
        hill = 1.0 + 1.3 * math.exp(-((math.log2(f / (2500 * (sc ** .6)))) ** 2) / .5)
        modes.append((f * (1 + r.uniform(-.03, .03)), r.uniform(18, 45), hill * r.uniform(.35, 1.0) * (800 * sc / f) ** .15)); f *= 1 + r.uniform(.035, .11)
    for fm, q, g in modes:
        fm *= 1 + r.uniform(-.025, .025); h += g * (fm / 1000.0) ** .5 * np.exp(-np.pi * fm / q * t) * np.sin(2 * np.pi * fm * t + r.uniform(0, 6.28))
    h[0] += .35 * np.abs(h).max()
    sos = ss.butter(1, lp / (SR / 2), output='sos'); h = ss.sosfilt(sos, h)
    sos = ss.butter(1, 170 * sc / (SR / 2), 'high', output='sos'); h = ss.sosfilt(sos, h)
    return (h / np.sqrt((h ** 2).sum())).astype(np.float32)

# ------------------------------------------------------------------------------------------------ the hall
ROOM = dict(x=(-12.0, 12.0), y=(-31.0, 9.0), z=(0.0, 17.0)); MIC = [(-0.45, -4.0, 3.2, -35.0), (0.45, -4.0, 3.2, 35.0)]; BETA = dict(x=.84, y=.72, z=.8)
def _img(s, a, b, n):
    L = b - a; return a + n * L + ((s - a) if n % 2 == 0 else (L - (s - a)))
def er_ir(pos, seed=0):
    """direct + early reflections (image sources to order 2 on each axis) for a source at pos (x, y, z): (n, 2)."""
    n = int(.26 * SR); out = np.zeros((n, 2)); d0 = np.zeros((n, 2)); r = np.random.default_rng(seed)
    for c, (mx, my, mz, ang) in enumerate(MIC):
        u = np.array([math.sin(math.radians(ang)), math.cos(math.radians(ang)), -.1]); u /= np.linalg.norm(u)
        for i in range(-2, 3):
            for j in range(-2, 3):
                for k in range(-1, 2):
                    p = np.array([_img(pos[0], *ROOM['x'], i), _img(pos[1], *ROOM['y'], j), _img(pos[2], *ROOM['z'], k)]) - np.array([mx, my, mz]); dist = np.linalg.norm(p)
                    g = BETA['x'] ** abs(i) * BETA['y'] ** abs(j) * BETA['z'] ** abs(k) / dist * (.5 + .5 * float(p @ u) / dist)
                    ts = (dist / 343.0 - .008) * SR; i0 = int(ts); fr = ts - i0
                    if i0 + 1 >= n or i0 < 0: continue
                    tgt = d0 if (i, j, k) == (0, 0, 0) else out
                    tgt[i0, c] += g * (1 - fr) * (1 if (i, j, k) == (0, 0, 0) else P['er']); tgt[i0 + 1, c] += g * fr * (1 if (i, j, k) == (0, 0, 0) else P['er'])
        dn = int(.004 * SR); dif = r.standard_normal(dn) * np.exp(-np.arange(dn) / (.0012 * SR)); dif /= np.sqrt((dif ** 2).sum())
        out[:, c] = ss.fftconvolve(out[:, c], dif)[:n]
    sos = ss.butter(1, 9000 / (SR / 2), output='sos'); out = ss.sosfilt(sos, out, axis=0)
    return (d0 + out).astype(np.float32)
def tail_ir(seed):
    """diffuse tail (n, 2): noise with RT60 by band, building in from 40 ms; its energy = the direct sound of a source 6 m away."""
    n = int(3.6 * SR); r = np.random.default_rng(seed); t = np.arange(n) / SR; out = np.zeros((n, 2)); fs = np.array(P['rt']['f'], float); rts = np.array(P['rt']['t'], float)
    for c in range(2):
        X = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); lf = np.log2(np.maximum(f, 1)); y = np.zeros(n)
        for k, (fc, rt) in enumerate(zip(fs, rts)):
            w = np.clip(1 - np.abs(lf - math.log2(fc)), 0, 1)
            if k == 0: w[f < fc] = 1
            if k == len(fs) - 1: w[f > fc] = 1
            y += np.fft.irfft(X * w, n) * np.exp(-6.908 * t / rt)
        out[:, c] = y * np.clip((t - .035) / .06, 0, 1) ** 1.5
    out /= np.sqrt((out ** 2).sum(axis=0).mean()); return (out / 6.0).astype(np.float32)

# seats: x left(-) to right(+), y depth from the stage front, metres
SEAT = dict(vn1=((-7.0, -2.2), (1.0, 4.5)), **{'vn1.b': ((-7.5, -3.0), (3.0, 6.0))}, vn2=((-3.5, -0.3), (2.5, 5.5)), **{'vn2.b': ((-4.0, -1.0), (4.5, 6.8))}, va=((0.5, 3.8), (2.5, 5.5)), **{'va.b': ((1.0, 4.2), (4.5, 6.8))},
            vc=((2.6, 6.8), (1.0, 4.2)), **{'vc.b': ((3.2, 7.2), (3.0, 5.5))}, cb=((5.0, 8.5), (5.2, 7.2)), solo=((-0.9, -0.9), (0.4, 0.4)), pno=((0.3, 0.3), (2.6, 2.6)))
KIND = dict(vn1='vn', vn2='vn', va='va', vc='vc', cb='cb', solo='vn')

# ------------------------------------------------------------------------------------------------ one player, one phrase
def ma(x, k):
    if k <= 1: return x
    c = np.cumsum(np.concatenate([np.full(k, x[0]), x, np.full(k, x[-1])])); o = (c[k:] - c[:-k]) / k; s = (len(o) - len(x)) // 2; return o[s:s + len(x)]
def player(notes, T, seed, solo, T3, NZ):
    r = np.random.default_rng(seed); nc = int(T * CR) + 2; tc = np.arange(nc) / CR
    det = r.normal(0, P['detune_cents'] * (.55 if solo else 1)); lag = abs(r.normal(0, P['lag_ms'] * (.4 if solo else 1))) / 1000
    vr = r.uniform(*P['vib_rate']); vd = P['vib_solo'] if solo else r.uniform(*P['vib_cents']); gl = r.uniform(.045, .08) * (1.5 if solo else 1.0)
    pitch = np.zeros(nc); env = np.zeros(nc); velc = np.zeros(nc); vdep = np.zeros(nc); burst = np.zeros(nc); trem = np.zeros(nc); over = np.zeros(nc)
    st = []; prev_end = 0
    for i, nt in enumerate(notes):
        leg = nt['art'] == 'leg' and i > 0
        j = r.normal(0, (P['note_ms'] * (.45 if leg else 1.0) * (.4 if solo else 1)) / 1000)
        st.append(max(0.0, nt['t'] + lag + j))
    for i, nt in enumerate(notes):
        a = nt['art']; leg = a == 'leg' and i > 0; s = st[i]; e = st[i + 1] if (i + 1 < len(notes) and (notes[i + 1]['art'] == 'leg' or st[i + 1] < s + nt['d'])) else s + nt['d']
        nxt_leg = i + 1 < len(notes) and notes[i + 1]['art'] == 'leg'
        i0 = int(s * CR); i1 = max(i0 + 2, int(e * CR)); i1 = min(i1, nc - 1); d = (i1 - i0) / CR
        p = nt['m'] * 100 + det + r.normal(0, P['note_cents'] * (.6 if solo else 1) * (1 + max(0, nt['m'] - 84) / 10.0))
        if leg and i0 > 0:
            g = int(gl * CR); pp = pitch[i0 - 1]; pitch[i0:] = p; a0 = max(1, i0 - g // 2); b0 = min(nc, i0 + g // 2); x = np.linspace(0, 1, b0 - a0); pitch[a0:b0] = pp + (p - pp) * x * x * (3 - 2 * x)
        else: pitch[i0:] = p
        if i == 0: pitch[:i0] = p
        hv = 1 + r.normal(0, .07); v0 = nt['vel'] * hv; v1 = nt.get('vel2', nt['vel']) * hv; x = np.linspace(0, 1, i1 - i0); lv = v0 + (v1 - v0) * x
        if a in ('sus', 'harm') and d > 1.2 and 'vel2' not in nt: lv = lv * (1 + .1 * np.sin(np.pi * x))
        ee = np.ones(i1 - i0)
        if not leg:
            at = dict(det=r.uniform(.022, .04), sus=r.uniform(.09, .2) * (1.5 - v0), harm=r.uniform(.15, .3), acc=r.uniform(.012, .02), trem=r.uniform(.03, .06)).get(a, .05); na = min(len(ee), max(2, int(at * CR)))
            ee[:na] *= .5 - .5 * np.cos(np.pi * np.arange(na) / na)
            bl = min(nc - i0, int(.045 * CR)); burst[i0:i0 + bl] += (.5 if a in ('det', 'acc') else .2) * v0 * np.exp(-np.arange(bl) / (.012 * CR))
            if a == 'acc': ol = min(nc - i0, int(.4 * CR)); over[i0:i0 + ol] = np.maximum(over[i0:i0 + ol], .7 * np.exp(-np.arange(ol) / (.11 * CR)))
            if a == 'det': ol = min(nc - i0, int(.2 * CR)); over[i0:i0 + ol] = np.maximum(over[i0:i0 + ol], .22 * np.exp(-np.arange(ol) / (.05 * CR)))
        else:
            nd = min(len(ee), int(.035 * CR)); ee[:nd] *= 1 - .2 * np.cos(np.pi * np.arange(nd) / nd / 2) ** 2
        env[i0:i1] = np.maximum(env[i0:i1], ee); velc[i0:] = lv[-1]; velc[i0:i1] = lv
        if not nxt_leg:
            rl = min(nc - i1, int((.06 if a in ('det', 'acc', 'leg') and d < .5 else .13) * CR))
            if rl > 0: env[i1:i1 + rl] = np.maximum(env[i1:i1 + rl], ee[-1] * (.5 + .5 * np.cos(np.pi * np.arange(rl) / rl)))
        dep = vd * (.55 + .6 * v0) * (0.12 if a == 'harm' else 1.0) * (.25 if d < .28 else min(1.0, d / .6))
        dl = 0 if leg else int(r.uniform(.1, .22) * CR); vdep[i0:i1] = dep
        if not leg: k = min(i1 - i0, dl + int(.3 * CR)); rr = np.clip((np.arange(k) - dl) / (.3 * CR), 0, 1); vdep[i0:i0 + k] *= rr
        if a == 'trem': trem[i0:i1] = 1
    env = ma(env, 4); vdep = ma(vdep, 70); velc = ma(velc, 12)
    slow = ma(r.standard_normal(nc), 400) * 20 * 1.2; jit = ma(r.standard_normal(nc), 40) * 6.3 * 1.5; rate = vr * (1 + .05 * ma(r.standard_normal(nc), 900) * 30)
    vph = 2 * np.pi * np.cumsum(rate) / CR + r.uniform(0, 6.28)
    cents = pitch + vdep * np.sin(vph) + slow * (1.2 if solo else 2.5) + jit
    f = 440.0 * 2 ** ((cents - 6900) / 1200.0)
    shim = 1 + .07 * ma(r.standard_normal(nc), 90) * 9.5
    amp = velc ** P['vel_exp'] * env * shim * (1 + .06 * np.sin(vph + 1.0) * (vdep / max(vd, 1e-6)))
    if trem.any():
        tr = r.uniform(11.5, 15.0); amp = amp * (1 - trem * .78 * (.5 - .5 * np.cos(2 * np.pi * tr * tc + r.uniform(0, 6.28))) ** .7)
    bri = np.clip(2.0 * np.clip(velc, 0, 1) ** .85 * (.5 + .5 * env) + over + .25 * trem, 0, 1.999)
    nz = amp * (P['noise'] * (1.0 + .3 * bri)) + burst * velc ** P['vel_exp'] * .5
    n = int(T * SR); ta = np.arange(n) / SR
    fa = np.interp(ta, tc, f); ph = np.cumsum(fa / SR) + r.uniform(0, 1); fr = ph - np.floor(ph); idx = (fr * TL).astype(np.int32) % TL
    band = np.repeat(np.clip(np.floor(3 * np.log2(f / F0)), 0, NB - 1).astype(np.int32), SR // CR)[:n]
    ba = np.interp(ta, tc, bri).astype(np.float32); b0 = ba.astype(np.int32); w = ba - b0
    o = T3[band, b0, idx] * (1 - w) + T3[band, np.minimum(b0 + 1, 2), idx] * w
    nzz = np.resize(np.roll(NZ, -int(r.integers(0, len(NZ)))), n)
    y = np.interp(ta, tc, amp).astype(np.float32) * o + np.interp(ta, tc, nz).astype(np.float32) * nzz * (.5 + fr.astype(np.float32))
    return y.astype(np.float32)

# ------------------------------------------------------------------------------------------------ one voice (all its players, phrases, bodies, seats)
G = {}
def init():
    G['T'] = tables(); r = np.random.default_rng(7); z = r.standard_normal(SR * 30)
    sos = ss.butter(2, [2500 / (SR / 2), 14000 / (SR / 2)], 'band', output='sos'); G['NZ'] = (ss.sosfilt(sos, z) * 1.6).astype(np.float32)
def voice_job(a):
    voice, notes, length, seed = a
    if 'T' not in G: init()
    base = voice.split('.')[0]; n = int(length * SR); dry = np.zeros((n, 2), np.float32); send = np.zeros(n, np.float32)
    npl = P['section'][voice]; solo = base == 'solo'; lev = P['level'][base] / math.sqrt(npl) * (1.25 if '.' in voice else 1.0)
    # phrases
    ph = []; cur = [notes[0]]
    for nt in notes[1:]:
        if nt['t'] > cur[-1]['t'] + cur[-1]['d'] + 1.0: ph.append(cur); cur = [nt]
        else: cur.append(nt)
    ph.append(cur)
    (xa, xb), (ya, yb) = SEAT[voice]; rs = np.random.default_rng(seed + 99)
    for p in range(npl):
        px = xa + (xb - xa) * ((p // 2 * 2 + .5 + .9 * (p % 2)) / max(1.0, npl)) if npl > 1 else xa; py = ya + (yb - ya) * (rs.uniform(0, 1) if npl > 1 else 0)
        hb = body_ir(KIND[base], seed * 31 + p); he = er_ir((px, py, 1.15), seed + p)
        hl = ss.fftconvolve(hb, he[:, 0]).astype(np.float32); hr = ss.fftconvolve(hb, he[:, 1]).astype(np.float32)
        for k, nts in enumerate(ph):
            t0 = max(0.0, nts[0]['t'] - .05); T = nts[-1]['t'] + nts[-1]['d'] + .45 - t0
            loc = [dict(nt, t=nt['t'] - t0) for nt in nts]
            y = player(loc, T, seed * 1000 + p * 37 + k, solo, G['T'], G['NZ']) * lev
            i0 = int(t0 * SR)
            for c, hh in ((0, hl), (1, hr)):
                z = ss.oaconvolve(y, hh).astype(np.float32); m = min(len(z), n - i0)
                if m > 0: dry[i0:i0 + m, c] += z[:m]
            z = ss.oaconvolve(y, hb).astype(np.float32); m = min(len(z), n - i0)
            if m > 0: send[i0:i0 + m] += z[:m]
    return voice, dry, send, (xa + xb) / 2

# ------------------------------------------------------------------------------------------------ felt piano
def piano_note(m, vel, d, r):
    f0 = 440.0 * 2 ** ((m - 69) / 12.0); B = 1.6e-4 * 2 ** ((m - 45) / 13.0); T = min(d + .5, 14.0); n = int(T * SR); t = np.arange(n) / SR; y = np.zeros(n)
    tf = 3.2 * 2 ** (-(m - 36) / 17.0); fc = 500 + 3300 * vel ** 1.6; k = 1
    while True:
        fk = k * f0 * math.sqrt(1 + B * k * k)
        if fk > 9000 or k > 70: break
        a = (1.0 / k) * math.exp(-fk / fc) * abs(math.sin(k * math.pi / 8.3)) + (.012 / k if m < 55 else 0)
        tk = tf / (1 + (fk / 1800.0) ** 1.1)
        for s in range(2):
            fd = fk * (1 + r.normal(0, 2.5e-4)); phs = r.uniform(0, 6.28)
            y += a * .5 * (.78 * np.exp(-t / tk) + .22 * np.exp(-t / (tk * 4.5))) * np.sin(2 * np.pi * fd * t + phs)
        k += 1
    y *= 1 - np.exp(-t / (.004 + .006 * (1 - vel)))
    th = r.standard_normal(int(.05 * SR)) * np.exp(-np.arange(int(.05 * SR)) / (.01 * SR)); sos = ss.butter(2, [70 / (SR / 2), 380 / (SR / 2)], 'band', output='sos'); th = ss.sosfilt(sos, th)
    y[:len(th)] += th * .05 * (.4 + vel)
    i1 = int(d * SR)
    if i1 < n: y[i1:] *= np.exp(-np.arange(n - i1) / (.18 * SR))
    return (y * vel ** 1.5).astype(np.float32)
def piano_job(a):
    notes, length, seed = a; n = int(length * SR); mono = np.zeros(n + SR * 15, np.float32); r = np.random.default_rng(seed)
    for nt in notes:
        y = piano_note(nt['m'], nt['vel'], nt['d'], r); i0 = int(nt['t'] * SR); mono[i0:i0 + len(y)] += y
    mono = mono[:n]
    rr = np.random.default_rng(5); k = int(.09 * SR); t = np.arange(k) / SR; h = np.zeros(k); f = 55.0
    while f < 6000: h += rr.uniform(.3, 1) * np.exp(-np.pi * f / rr.uniform(15, 40) * t) * np.sin(2 * np.pi * f * t + rr.uniform(0, 6.28)); f *= 1 + rr.uniform(.03, .09)
    h /= np.sqrt((h ** 2).sum()); h[0] += 1.2; h /= np.sqrt((h ** 2).sum())
    mono = ss.oaconvolve(mono, h)[:n].astype(np.float32); he = er_ir((SEAT['pno'][0][0], SEAT['pno'][1][0], 1.0), 3)
    dry = np.stack([ss.oaconvolve(mono, he[:, c])[:n] for c in (0, 1)], axis=1).astype(np.float32)
    return 'pno', dry, mono, 0.3

def main():
    piece, tag = sys.argv[1], sys.argv[2]; t0, t1 = (float(sys.argv[3]), float(sys.argv[4])) if len(sys.argv) > 4 else (0.0, 1e9)
    S = json.load(open(os.path.join(H, 'score.json'))); notes = [n for n in S['notes'] if n['p'] == piece and n['t'] < t1 and n['t'] + n['d'] > t0]
    for n in notes: n['t'] = n['t'] - t0 if len(sys.argv) > 4 else n['t']
    notes = [n for n in notes if n['t'] >= 0]
    length = max(n['t'] + n['d'] for n in notes) + 4.5; voices = {}
    for n in notes: voices.setdefault(n['v'], []).append(n)
    jobs = []; seed = 11 if piece == 'A' else 23
    for i, (v, ns) in enumerate(sorted(voices.items())):
        ns.sort(key=lambda n: n['t'])
        if v != 'pno': jobs.append((v, ns, length, seed + 13 * i))
    t = time.time(); n = int(length * SR)
    vj = voice_job
    if os.environ.get('SAMPLES'):
        sys.path.insert(0, H); import sampler; vj = sampler.voice_job_s
    out = dict(hi=np.zeros((n, 2), np.float32), lo=np.zeros((n, 2), np.float32), solo=np.zeros((n, 2), np.float32), pno=np.zeros((n, 2), np.float32), sendL=np.zeros(n, np.float32), sendR=np.zeros(n, np.float32))
    with Pool(int(os.environ.get('NPROC', '7')), initializer=init) as pool:
        res = [pool.apply_async(vj, (j,)) for j in jobs]
        if 'pno' in voices: res.append(pool.apply_async(piano_job, ((voices['pno'], length, seed),)))
        for rr in res:
            v, dry, send, x = rr.get(); base = v.split('.')[0]
            out['pno' if base == 'pno' else 'solo' if base == 'solo' else 'lo' if base in ('vc', 'cb') else 'hi'] += dry
            g = 1.0 if base != 'pno' else 1.0; wl = .5 - .5 * max(-1, min(1, x / 7.0)); out['sendL'] += send * wl * g; out['sendR'] += send * (1 - wl) * g
            print('  %-6s %.0f s' % (v, time.time() - t)); sys.stdout.flush()
    sc = max(float(np.abs(v).max()) for v in out.values()) + 1e-9
    np.savez(os.path.join(H, 'work', 'stems_%s_%s.npz' % (piece, tag)), scale=sc, **{k: np.round(v / sc * 32000).astype(np.int16) for k, v in out.items()})
    print('synth %s: %.1f s of music in %.0f s' % (piece, length, time.time() - t))
if __name__ == '__main__': main()
