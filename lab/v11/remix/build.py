#!/usr/bin/env python3
# build.py: Claude's remix of the two recordings the film plays over. The recordings are decoded in memory where they lie; every added note is a pitch
# MEASURED in the recording at that moment (chords: analyse.py), played on the CC0 VSCO 2 strings through lab/v11/score2/sampler.py. Time is untouched:
# remix second = recording second, so tempo, key and the film's placement (November's 6:04 on the white) are the originals' by construction.
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import *
sys.path.insert(0, os.path.join(H, '..', 'score2')); import sampler
from scipy.signal import fftconvolve
T0 = time.time(); LOG = []; TUN = {}; CH = {}
def say(*a): print('%5.0fs' % (time.time() - T0), *a, flush=True)
def db(v): return 20 * np.log10(max(float(v), 1e-12))
def rms(x): return float(np.sqrt(np.mean(np.square(x, dtype=np.float64)) + 1e-20))
def sl(a, b): return slice(int(a * SR), int(b * SR))
def ramp(n, t, pts):
    """piecewise-linear curve over n samples: pts = [(second, value), ...]"""
    return np.interp(np.arange(n) / SR, [p[0] for p in pts], [p[1] for p in pts]).astype(np.float32)

def hall_ir(rt_lo, rt_hi, seed, pre=0.03):
    rng = np.random.default_rng(seed); n = int(3.2 * rt_lo * SR) // 2; t = np.arange(n) / SR; ir = np.zeros((n + int(pre * SR), 2), np.float32)
    lo = ss.butter(2, 700 / (SR / 2), 'low', output='sos'); hi = ss.butter(2, 700 / (SR / 2), 'high', output='sos'); top = ss.butter(1, 5000 / (SR / 2), 'low', output='sos')
    for c in range(2):
        w = rng.standard_normal(n); a = ss.sosfilt(lo, w) * np.exp(-6.91 * t / rt_lo) + ss.sosfilt(top, ss.sosfilt(hi, w)) * np.exp(-6.91 * t / rt_hi)
        a[:int(.02 * SR)] *= np.linspace(0, 1, int(.02 * SR)) ** 2; ir[int(pre * SR):, c] = a
    return ir / np.sqrt((ir ** 2).sum(0).mean())
def conv(x, ir): return np.stack([fftconvolve(x[:, c], ir[:, c]) for c in range(2)], 1).astype(np.float32)

BANK = [450, 700, 1100, 1700, 2700, 4300, 7000, 20000]
def sweep(x, fc):
    """a low-pass whose corner moves with fc (Hz per sample): zero-phase 2-pole filters cross-faded on a log scale."""
    ys = [x if f >= 20000 else ss.sosfiltfilt(ss.butter(2, f / (SR / 2), 'low', output='sos'), x, axis=0).astype(np.float32) for f in BANK]
    p = np.interp(np.log(np.clip(fc, BANK[0], BANK[-1])), np.log(BANK), np.arange(len(BANK))); i = np.clip(np.floor(p).astype(int), 0, len(BANK) - 2); w = (p - i).astype(np.float32); out = np.zeros_like(x)
    for k in range(len(BANK) - 1):
        m = i == k
        if m.any(): out[m] = ys[k][m] * (1 - w[m])[:, None] + ys[k + 1][m] * w[m][:, None]
    return out

def envelope(x, win):
    e = np.sqrt(ss.sosfiltfilt(ss.butter(2, (1.0 / win) / (SR / 2), 'low', output='sos'), (x ** 2).mean(1)).clip(0)); return e.astype(np.float32)

def onset_near(x, a, b, up=True):
    """the 10 ms step with the largest rise (or fall) of level between a and b seconds."""
    h = SR // 100; e = np.array([rms(x[i:i + 4 * h]) for i in range(int(a * SR), int(b * SR), h)]); d = 20 * np.log10(e[4:] / e[:-4]); k = int(np.argmax(d if up else -d)); return a + (k + 4) / 100.0

def stop_of(x, a, b):
    h = SR // 20; ref = rms(x[sl(a - 1.0, a)])
    for i in range(int(a * SR), int(b * SR), h // 5):
        if rms(x[i:i + h]) < ref * 10 ** (-3 / 20): return i / SR
    return b
CENTS = 0.0   # the recording's measured distance from A = 440: our strings and the sub are tuned to it
def note(inst, m, d, vel, seed, desks, solo=False, art='sus'):
    """one held note, `desks` players, mono per desk -> list of mono arrays (length d + 1 s)."""
    n = int((d + 1.0) * SR); return [sampler.desk_track([dict(art=art, m=m + CENTS / 100.0, d=d + .6, t=0.02, vel=vel)], n, inst, j, seed * 31 + j * 7 + m, solo=solo) for j in range(desks)]
def place(out, ys, t, pans, att, rel, gain=1.0):
    for y, p in zip(ys, pans):
        n = len(y); e = np.ones(n, np.float32); a = min(n // 2, int(att * SR)); r = min(n // 2, int(rel * SR)); e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2; e[-r:] = np.cos(np.linspace(0, np.pi / 2, r)) ** 2
        i = int(t * SR); k = min(len(out), i + n) - i
        if k <= 0 or i < 0: continue
        th = (p + 1) * np.pi / 4; out[i:i + k, 0] += y[:k] * e[:k] * np.cos(th) * gain; out[i:i + k, 1] += y[:k] * e[:k] * np.sin(th) * gain

def chord_notes(nm, a, b):
    """for every chord span between a and b: the pitch classes to play, each one measured as present in the recording there."""
    if nm in CH: t, C, B = CH[nm]
    else: z = np.load(os.path.join(H, 'work', 'chroma_%s.npz' % nm)); t, C, B = z['t'], z['C'], z['B']
    pth, _ = chords(C, B, ALLOWED[nm]); sg = [s for s in segs(pth, t) if s[1] > a and s[0] < b]
    merged = []
    for s in sg:
        if merged and s[1] - s[0] < 1.2: merged[-1] = (merged[-1][0], s[1], merged[-1][2]); continue
        merged.append(s)
    out = []
    for (s0, s1, c) in merged:
        k = (t >= s0 + .2) & (t < s1 - .1); v = np.sqrt(C[k]).mean(0); v = v / v.max(); bv = np.sqrt(B[k]).mean(0); tri = [c[0], (c[0] + (3 if c[1] else 4)) % 12, (c[0] + 7) % 12]
        keep = [p for p in tri if v[p] >= .30]
        if c not in ALLOWED[nm]: keep = [int(p) for p in np.argsort(-v)[:3] if v[p] >= .60]
        if not keep: keep = [int(np.argmax(v))]   # (a chord the reader does not know, the diminished bar: only the pitch classes measured strongest; a known chord: only its own notes, and only those measured there)
        bass = int(np.argmax(bv)); root = bass if bass in keep else keep[0]
        out.append(dict(a=max(a, s0), b=min(b, s1), label=cname(c), pcs=keep, root=root, bass=bass, strength=[round(float(v[p]), 2) for p in keep]))
    return out
ALLOWED = dict(andante=[(0, 1), (8, 0), (5, 1), (7, 0), (3, 0), (10, 0), (7, 1)], november=[(9, 1), (4, 0), (5, 0), (5, 1), (2, 1), (0, 0), (7, 0), (4, 1)])

def near(pc, prev, lo, hi):
    c = [m for m in range(lo, hi + 1) if m % 12 == pc]; return min(c, key=lambda m: abs(m - prev))
def pad(nm, a, b, n, seed):
    """held strings over the chord spans a..b: cellos on the measured bass, violas and violins on the other measured chord tones, nearest-note voice leading."""
    out = np.zeros((n, 2), np.float32); cn = chord_notes(nm, a, b); pv = dict(vc=43, va=60, vn=70); rows = []
    for q, s in enumerate(cn):
        d = s['b'] - s['a']; others = [p for p in s['pcs'] if p != s['root']] or [s['root']]
        mv = dict(vc=near(s['root'], pv['vc'], 36, 50)); mv['va'] = near(others[0], pv['va'], 53, 65); mv['vn'] = near(others[-1] if len(others) > 1 else s['root'], pv['vn'], 64, 77)
        for inst, pans in (('vc', (.45, .3, .15)), ('va', (.25, .05, .15)), ('vn', (-.5, -.3, -.4))):
            place(out, note(inst, mv[inst], d + .35, .5, seed + q, 3), s['a'] - .3, pans, .7 if q else 2.5, .9, gain={'vc': 1.2, 'va': 1.0, 'vn': .85}[inst])
        pv = mv; rows.append((s['a'], s['b'], s['label'], [NAMES[p] for p in s['pcs']], NAMES[s['root']], [sampler_name(mv[k]) for k in ('vc', 'va', 'vn')]))
    return out, rows, cn
def sampler_name(m): return NAMES[m % 12] + str(m // 12 - 1)

def sub(x, cn, n, lo=28, hi=39):
    """a sine on the measured bass note (41 to 78 Hz), its level following the recording's own low band."""
    low = ss.sosfiltfilt(ss.butter(2, 120 / (SR / 2), 'low', output='sos'), x.mean(1)); env = np.sqrt(ss.sosfiltfilt(ss.butter(2, 6 / (SR / 2), 'low', output='sos'), low ** 2).clip(0)); f = np.zeros(n); g = np.zeros(n, np.float32)
    for s in cn:
        m = near(s['bass'], 33, lo, hi); f[sl(s['a'], s['b'])] = 440 * 2 ** ((m - 69 + CENTS / 100.0) / 12); g[sl(s['a'] + .05, s['b'] - .05)] = 1
    g = ss.sosfiltfilt(ss.butter(1, 5 / (SR / 2), 'low', output='sos'), g).astype(np.float32); f[f == 0] = 55; ph = 2 * np.pi * np.cumsum(f) / SR
    y = (np.sin(ph) + .25 * np.sin(2 * ph)) * env[:n] * g; return np.stack([y, y], 1).astype(np.float32)

def match(x, layer, a, b, rel_db):
    """gain that puts the layer's level rel_db under the recording's over a..b."""
    return 10 ** ((db(rms(x[sl(a, b)])) + rel_db - db(rms(layer[sl(a, b)]))) / 20)
def sat(x, drive):
    return (np.tanh(x * drive) / drive).astype(np.float32)

def strike(x, t):
    """the struck chord nearest t: the 5 ms step with the largest rise of level above 150 Hz within 0.4 s."""
    a = int((t - .4) * SR); seg = ss.sosfilt(ss.butter(2, 150 / (SR / 2), 'high', output='sos'), x[a:int((t + .4) * SR)].mean(1)); h = SR // 200; e = np.array([rms(seg[i:i + 4 * h]) for i in range(0, len(seg) - 4 * h, h)]); d = e[4:] / (e[:-4] + 1e-5); return (a + (int(np.argmax(d)) + 4) * h) / SR
JOIN = (90.9, 21.1)   # Andante is carried longer by playing its seconds 21.1 to 90.9 a second time: both points are the strike of C minor after four bars of G (chord table)
def extended(x0):
    """the recording with its middle played twice: ...G | Cm at 90.9 is followed by the Cm of 21.1 on. Equal-power cross-fade over the 70 ms before the strike."""
    J, T = strike(x0, JOIN[0]), strike(x0, JOIN[1]); j, t = int(J * SR) - 480, int(T * SR) - 480; f = int(.07 * SR); w = np.sin(np.linspace(0, np.pi / 2, f))[:, None] ** 2
    xe = np.concatenate([x0[:j - f], x0[j - f:j] * np.sqrt(1 - w) + x0[t - f:t] * np.sqrt(w), x0[t:]]).astype(np.float32); return xe, j / SR, t / SR

def andante():
    x0 = decode(AND); xe, J, T = extended(x0); D = J - T; L = len(xe) / SR; n = int((L + 7) * SR); x = np.zeros((n, 2), np.float32); x[:len(xe)] = xe; say('andante decoded; join: recording %.3f s is followed by %.3f s; %.1f s longer, %.1f s' % (J, T, D, L))
    ret = onset_near(x, 59.3, 61.5); ret2 = ret + D; say('the return, measured:', ret, 'and again at', ret2)
    global CENTS; CENTS = tuning(x0, 61, 99); TUN['andante'] = CENTS; say('andante stands %.1f cents from A = 440' % CENTS)
    t, C, B, _ = chroma(x); CH['andante'] = (t, C, B); ev = []
    # 1. a filter that opens from the first frame to the hologram's burst (film 38.0 s)
    k = sl(0, 40); fc = np.exp(np.interp(np.arange(k.stop) / SR, [0, 9, 34, 38.0, 40], np.log([450, 700, 2000, 20000, 20000]))); dry = x.copy(); dry[k] = sweep(x[k], fc); ev.append((0.0, 38.0, 'the recording through a low-pass that opens: 450 Hz at the first frame, 700 Hz at 9 s, 2 kHz at 34 s, fully open at 38.0 s (the hologram bursts)'))
    # 2. a high line of ours over the burst
    hi = np.zeros((n, 2), np.float32); place(hi, note('sv', 79, 6.2, .42, 5, 2, solo=True, art='harm'), 33.6, (-.25, .2), 4.3, 1.4); place(hi, note('sv', 84, 4.4, .42, 6, 2, solo=True, art='harm'), 39.9, (.2, -.25), 1.2, 1.2)
    hi *= match(x, hi, 37.5, 44.5, -11); ev.append((33.6, 45.3, 'solo-violin held notes of ours, G5 (swelling to the burst at 38.0) then C6 at 39.9 over the next chord, out by the cut to the cell (44.8); 11 dB under the recording'))
    # 3. a reversed swell into the return, both times
    ir = hall_ir(3.0, 1.8, 11); src = x[sl(ret, ret + 3.5)].copy(); src[-SR // 2:] *= np.linspace(1, 0, SR // 2)[:, None] ** 2; w = conv(src, ir)[:int(4.2 * SR)]; w = ss.sosfilt(ss.butter(2, 220 / (SR / 2), 'high', output='sos'), w, axis=0)[::-1].astype(np.float32)
    w *= (np.linspace(0, 1, len(w)) ** 2.2)[:, None]; w[-int(.3 * SR):] *= np.linspace(1, 0, int(.3 * SR))[:, None]; sw = np.zeros((n, 2), np.float32); w *= 10 ** ((db(rms(x[sl(ret + 1, ret + 3)])) - 10 - db(rms(w[-SR:]))) / 20)
    for r_, g_ in ((ret, 1.0), (ret2, .8)): i = int((r_ + .55) * SR) - len(w); sw[i:i + len(w)] += w * g_
    ev.append((ret + .55 - 4.2, ret + .55, 'a reversed swell made of the return itself, rising through the breath into the return (%.2f s); its last second 10 dB under the full return' % ret)); ev.append((ret2 + .55 - 4.2, ret2 + .55, 'the same swell, 2 dB lower, into the second return (%.2f s)' % ret2))
    # 4. held strings of ours on the measured chords: under the first return, on through the join and under the whole second pass (lower under the quiet first section, held through the second breath), full under the second return, leaving over the last chord
    fin = 98.7 + D; pd, rows, cn = pad('andante', ret - .3, fin + 15.0, n, 100); e = envelope(x, 1.5); e = (e / np.median(e[sl(ret, J)])).clip(.35, 1.5) ** .7; pd *= e[:, None]
    pd *= ramp(n, 0, [(0, 1), (J - 1, 1), (J + 2, .75), (ret2 - 4, .75), (ret2 + 1, 1), (fin + .3, 1), (fin + 5.3, .6), (fin + 11.3, .3), (fin + 15, 0), (L + 7, 0)])[:, None]
    pd *= match(x, pd, ret + 1, J - 1, -7.5); g = ramp(n, 0, [(0, 0), (ret, 0), (ret + .5, 1), (J - .5, 1), (J + .5, 0), (ret2, 0), (ret2 + .5, 1), (fin + .3, 1), (fin + 6.3, 0), (L + 7, 0)]); sb = sub(x, cn, n) * g[:, None] * .5
    ev.append((ret, fin + 15, 'held strings of ours (cellos, violas, violins, three desks each) on the chord measured in the recording, bar by bar: 7.5 dB under the first return, carried across the join at %.1f s, about 2.5 dB lower under the repeated first section and held through the second breath, full again under the second return (%.1f s), leaving over the last chord (%.1f s on)' % (J, ret2, fin)))
    ev.append((ret, J, 'a sub sine on the measured bass note (41 to 78 Hz) under the first return, 6 dB under the recording\'s own low band')); ev.append((ret2, fin + 6.3, 'the same sub under the second return'))
    ev.append((J - .07, J, 'THE JOIN: the recording\'s %.2f s (the strike of C minor that ends the return\'s third round) is followed by its %.2f s (the strike of C minor that opens the first section): equal-power cross-fade over the 70 ms before the strike. Seconds %.1f to %.1f of the recording are heard twice; everything after is %.1f s later' % (J, T, T, J, D)))
    # 5. hall: a longer room on everything, most on the last chord
    irl = hall_ir(4.2, 2.4, 12); send = (dry + .8 * pd + hi) * ramp(n, 0, [(0, .10), (fin - 1.7, .12), (fin + 1.3, .5), (L + 7, .5)])[:, None]; wet = conv(send, irl)[:n]
    ev.append((fin, L + 5, 'a 4.2 s hall on the last chord (the dominant, G): it rings on under November\'s entry'))
    y = sat(dry + pd + sb + hi + sw + wet, 1.15); y[-3 * SR:] *= np.linspace(1, 0, 3 * SR)[:, None] ** 2
    json.dump(dict(rows=rows), open(os.path.join(H, 'work', 'andante_pad_notes.json'), 'w'), indent=0)
    return xe, y, ev, dict(ret=ret, ret2=ret2, join=J, join_from=T, added=D, length=L, last_chord=fin)

NOV_ENTRY = 212.9   # November is first heard on its E major bar before a turn starts (chord table: E from 212.9 to 216.4 s, A minor and the turn at 216.4)
def bridge(xa, xn):
    global CENTS; CENTS = 0.0
    """the tone both pieces hold: B (third of Andante's last chord, G major; fifth of the chord November is entered on, E major). film seconds 100..118 -> file starts at film 100."""
    n = int(18 * SR); b = np.zeros((n, 2), np.float32)
    place(b, note('va', 59, 11.0, .45, 40, 3), 3.5, (.2, 0, .1), 5.0, 2.6); place(b, note('vn', 71, 10.0, .40, 41, 3), 4.5, (-.4, -.2, -.3), 5.0, 2.4, gain=.7)
    c = np.interp(np.arange(n) / SR, [0, 9.0, 13.5, 18], [TUN['andante'], TUN['andante'], TUN['november'], TUN['november']]); pos = np.cumsum(2 ** (c / 1200.0)); pos -= pos[0]   # film 109 to 113.5: from Andante's tuning to November's
    b = np.stack([np.interp(pos, np.arange(n), b[:, ch]) for ch in range(2)], 1).astype(np.float32); b = b + .6 * conv(b, hall_ir(3.5, 2.2, 13))[:n]; ref = rms(xn[sl(NOV_ENTRY + 4, NOV_ENTRY + 6)]) * 10 ** (-3 / 20)   # November at -3 dB as laid, after its fade-in
    b *= ref * 10 ** (-9 / 20) / rms(b[sl(9, 13)]); b[-SR // 2:] *= np.linspace(1, 0, SR // 2)[:, None]; return b

def november():
    x0 = decode(NOV); L = len(x0) / SR; n = int(376 * SR); x = np.zeros((n, 2), np.float32); x[:len(x0)] = x0; say('november decoded', L)
    stop = stop_of(x, 360.0, 361.5); say('the stop, measured:', stop); ev = []; WH = 364.0
    global CENTS; CENTS = tuning(x, 147.3, stop); TUN['november'] = CENTS; say('november stands %.1f cents from A = 440' % CENTS)
    # 1. the fall: the recording recedes behind a low-pass over the descent (15.6 to 12.1 s before the white) and opens again into the hug
    a, b_ = WH - 15.625, WH - 12.125; k = sl(a - 2, WH - 6.5); t = np.arange(k.start, k.stop) / SR; fc = np.exp(np.interp(t, [a - 1.0, a + .3, b_, WH - 7.3], np.log([20000, 1300, 1300, 20000]))); dry = x.copy(); dry[k] = sweep(x[k], fc)
    ev.append((a - 1.0, WH - 7.3, 'the recording recedes behind a low-pass (down to 1.3 kHz) as he falls, and opens again through the memories into the hug; our held strings stay open above it'))
    # 2. held strings of ours from the end of the fight to the stop, and a sub under the last turn
    pa = 180.5; pd, rows, cn = pad('november', pa, stop - .05, n, 200); e = envelope(x, 1.5); e = (e / np.median(e[sl(324.5, stop)])).clip(.35, 1.5) ** .7; pd *= e[:, None]
    pd *= 10 ** (ramp(n, 0, [(0, -5), (pa, -5), (252.3, -4.5), (288.4, -3.5), (316.5, -2.5), (324.5, 0), (376, 0)])[:, None] / 20); pd *= match(x, pd, 326, stop - .5, -8.5); q = int(stop * SR); pd[q + SR // 5:] = 0; pd[q:q + SR // 5] *= np.linspace(1, 0, SR // 5)[:, None] ** 2
    sb = sub(x, [s for s in cn if s['a'] >= 324.0], n) * ramp(n, 0, [(0, 0), (324.5, 0), (328, 1), (stop - .02, 1), (stop + .08, 0), (376, 0)])[:, None] * .4
    ev.append((pa, stop, 'held strings of ours (cellos, violas, violins, three desks each) on the chord measured in the recording, bar by bar, under its moving notes: from the start of its turn at 180.5 s at 13.5 dB under the recording, 12 dB under from 288.4 s, 11 from 316.5 s, and 8.5 dB under through the last turn (324.5 s on); they stop with it')); ev.append((324.5, stop, 'a sub sine on the measured bass note under the last turn, 8 dB under the recording\'s own low band'))
    # 3. a long hall on the last hammered bars, and a reversed swell of that chord rising under the words into the white; the white itself stays silent
    irl = hall_ir(5.0, 2.8, 21); send = (dry + pd) * ramp(n, 0, [(0, .06), (316.5, .06), (356.6, .10), (stop - 1.5, .22), (376, .22)])[:, None]; send[int(stop * SR) + SR // 2:] = 0; wet = conv(send, irl)[:n]
    ev.append((356.6, stop + 3.0, 'a 5 s hall on the last hammered bars (the recording\'s own is 2 s): the cut-off dominant rings longer under the words'))
    src = x[sl(stop - 3.0, stop)].copy(); src[:SR // 4] *= np.linspace(0, 1, SR // 4)[:, None]; w = conv(src, hall_ir(3.0, 2.0, 22)); w = w[int(2.6 * SR):int(2.6 * SR) + int(2.7 * SR)]; w = ss.sosfilt(ss.butter(2, 300 / (SR / 2), 'high', output='sos'), w, axis=0)[::-1].astype(np.float32)
    w *= (np.linspace(0, 1, len(w)) ** 2.5)[:, None]; f = int(.06 * SR); w[-f:] *= np.linspace(1, 0, f)[:, None] ** 2; sw = np.zeros((n, 2), np.float32); i = int(WH * SR) - len(w); sw[i:i + len(w)] = w
    sw *= 10 ** ((db(rms(x[sl(stop - 2, stop)])) - 17 - db(rms(w[-SR:]))) / 20); ev.append((WH - 2.7, WH, 'a reversed swell of the last chord rising under the words and cut at the white (its last second 17 dB under the hammered bars); the white is silent, as in the recording'))
    y = sat(dry + pd + sb + wet + sw, 1.1); g = ramp(n, 0, [(0, 1), (WH - .02, 1), (WH + .05, .12), (WH + 4, 0), (376, 0)]); y *= g[:, None]
    json.dump(dict(rows=rows), open(os.path.join(H, 'work', 'november_pad_notes.json'), 'w'), indent=0)
    return x0, y, ev, dict(stop=stop)

if __name__ == '__main__':
    xa, ya, eva, ia = andante(); say('andante built')
    xn, yn, evn, inn = november(); say('november built')
    br = bridge(xa, xn)
    # loudness: each remix brought to its original's integrated loudness (the film's part of November: 147.3 s on)
    res = {}
    for nm, src, y, a in (('andante', AND, ya, 0.0), ('november', NOV, yn, NOV_ENTRY)):
        o = ebur_arr((xa if nm == 'andante' else xn)[int(a * SR):]); r = ebur_arr(y[int(a * SR):]); g = 10 ** ((o['lufs'] - r['lufs']) / 20); y *= g
        pk = float(np.abs(y).max()); res_r = r; say(nm, 'original', o, 'remix before gain', r, 'gain dB', db(g), 'sample peak', db(pk))
        if pk > .89: y *= .89 / pk; say('  peak held at -1 dBFS: gain', db(.89 / pk))
        write_wav(os.path.join(H, 'out', 'remix_%s.wav' % nm), y); res[nm] = dict(original=o, gain_db=db(g))
    write_wav(os.path.join(H, 'out', 'remix_bridge.wav'), br)
    json.dump(dict(andante=dict(events=eva, **ia), november=dict(events=evn, entry=NOV_ENTRY, **inn), loud=res, tuning_cents=TUN), open(os.path.join(H, 'work', 'build.json'), 'w'), indent=1); say('written')
