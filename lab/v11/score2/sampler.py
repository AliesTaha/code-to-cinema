#!/usr/bin/env python3
# sampler.py: plays score.json with the VSCO 2 CE string samples (CC0; samples/vsco2/Strings, data only) in place of synth.py's oscillator.
#   sampler.py index            -> work/samples_index.json (each file: instrument, articulation, layer, MEASURED pitch and tuning, onset, level)
#   used by synth.py when SAMPLES=1: voice_job_s() returns the same thing voice_job() does (dry stereo at the voice's seats, mono tail send).
# A voice is 2 or 3 "desks". Each desk plays every note from a DIFFERENT recorded sample (the nearest pitch below, above, the next one), shifted to pitch,
# with its own tuning, timing and start point, so no two desks and no two repeats are the same recording played the same way.
import os, sys, re, json, math, wave, numpy as np
from scipy import signal as ss
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, 'samples', 'vsco2', 'Strings'); SR = 48000
INST = {'Violin Section': 'vn', 'Viola Section': 'va', 'Cello Section': 'vc', 'Solo Contrabass': 'cb', 'Solo Violin': 'sv'}
ART = {'susvib': 'sus', 'arco vib': 'sus', 'spic': 'spic', 'trem': 'trem'}
PCN = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}

def read(path):
    with wave.open(path, 'rb') as w:
        ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes(); raw = w.readframes(n)
    if sw == 3:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3); x = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int8).astype(np.int32) << 16)).astype(np.float32) / 8388608.0
    else: x = np.frombuffer(raw, '<i2').astype(np.float32) / 32768.0
    return x.reshape(-1, ch), sr

def f0_of(m, sr, a, b):
    seg = m[a:b].astype(np.float64); seg = seg - seg.mean()
    if len(seg) < 2048: return 0.0
    X = np.fft.rfft(seg * np.hanning(len(seg)), 1 << 17); f = np.fft.rfftfreq(1 << 17, 1 / sr); S = np.abs(X)
    # harmonic product over candidates 28 Hz .. 2800 Hz on a log grid
    cand = 28.0 * 2 ** (np.arange(0, 80 * 12) / 144.0); cand = cand[cand < 2800]; sc = np.zeros(len(cand))
    for i, c in enumerate(cand):
        hs = np.arange(1, 9) * c; hs = hs[hs < sr / 2 - 50]; k = np.round(hs / (f[1])).astype(int)
        sc[i] = np.sum(np.log(S[k] + 1e-9 * S.max())) / len(hs) + 0.5 * np.log(S[k[0]] + 1e-9 * S.max()) / 4
    return float(cand[int(np.argmax(sc))])

def build_index():
    out = []
    for d, inst in INST.items():
        for sub in sorted(os.listdir(os.path.join(ROOT, d))):
            art = ART.get(sub.lower())
            if not art: continue
            for fn in sorted(os.listdir(os.path.join(ROOT, d, sub))):
                if not fn.lower().endswith('.wav'): continue
                mt = re.search(r'_([A-G]#?)(-?\d)_', fn)
                if not mt: continue
                x, sr = read(os.path.join(ROOT, d, sub, fn)); m = x.mean(axis=1); pk = float(np.abs(m).max()) + 1e-9
                on = int(np.argmax(np.abs(m) > .03 * pk)); on = max(0, on - int(.004 * sr))
                a = on + int((.25 if art != 'spic' else .02) * sr); b = min(len(m), a + int((1.2 if art != 'spic' else .22) * sr)); f0 = f0_of(m, sr, a, b)
                pc = PCN[mt.group(1)]; mm = 69 + 12 * math.log2(max(f0, 1) / 440.0); cands = [k for k in range(20, 110) if k % 12 == pc]; midi = min(cands, key=lambda k: abs(k - mm))
                lay = re.search(r'_(v\d|p|f)[_.]', fn); lay = lay.group(1) if lay else 'v1'; loud = lay in ('v2', 'v3', 'f')
                rms = float(np.sqrt(np.mean(m[a:b] ** 2))) if art != 'spic' else pk
                out.append(dict(file=os.path.join(d, sub, fn), inst=inst, art=art, midi=midi, name=mt.group(1) + mt.group(2), f0=round(f0, 2), est=round(mm, 2), loud=loud, onset=on, sr=sr, dur=round(len(m) / sr, 2), lvl=rms, _ab=(a, b)))
    # the octave of a name is the same for every file of an instrument: majority vote, then the fine tuning against that pitch
    import collections
    vote = collections.defaultdict(list)
    for o in out:
        o['nominal'] = 12 * (int(o['name'][-1]) + 1) + PCN[o['name'][:-1]]; vote[(o['inst'], o['art'])].append((o['est'] - o['nominal']) / 12.0)
    for o in out:
        o['midi'] = o['nominal'] + 12 * int(round(float(np.median(vote[(o['inst'], o['art'])])))); a, b = o.pop('_ab'); o['cents'] = 0.0
        if True:
            x, sr = read(os.path.join(ROOT, o['file'])); m = x.mean(axis=1)
            fe = 440.0 * 2 ** ((o['midi'] - 69) / 12.0); h = max(1, int(round(900.0 / fe))); seg = m[a:b] * np.hanning(b - a); X = np.abs(np.fft.rfft(seg, 1 << 18)); f = np.fft.rfftfreq(1 << 18, 1 / sr)
            k = (f > h * fe * 2 ** (-60 / 1200)) & (f < h * fe * 2 ** (60 / 1200)); o['cents'] = round(float(np.clip(1200 * math.log2(f[k][np.argmax(X[k])] / (h * fe)), -35, 35)), 1)
    json.dump(out, open(os.path.join(H, 'work', 'samples_index.json'), 'w'), indent=0)
    for inst in INST.values():
        for art in ('sus', 'spic', 'trem'):
            s = [o for o in out if o['inst'] == inst and o['art'] == art]
            if s: print(inst, art, len(s), 'files, midi', min(o['midi'] for o in s), 'to', max(o['midi'] for o in s), ' dur %.1f..%.1f s' % (min(o['dur'] for o in s), max(o['dur'] for o in s)), ' tuning cents %.0f..%.0f' % (min(o['cents'] for o in s), max(o['cents'] for o in s)),
                         ' octave doubt:', [(o['name'], o['midi'], o['est']) for o in s if abs(o['est'] - o['midi']) > 1.5][:6])

# ---------------------------------------------------------------------------------------------------------------- playing
IDX = None; CACHE = {}
def idx():
    global IDX
    if IDX is None:
        IDX = {}
        for o in json.load(open(os.path.join(H, 'work', 'samples_index.json'))): IDX.setdefault((o['inst'], o['art'], o['loud']), []).append(o)
    return IDX
def load(o, ch):
    k = (o['file'], ch)
    if k not in CACHE:
        x, sr = read(os.path.join(ROOT, o['file'])); CACHE[k] = (x[o['onset']:, ch % x.shape[1]] / o['lvl']).astype(np.float32)
    return CACHE[k]
def pick(inst, art, loud, midi, j, rng):
    c = idx().get((inst, art, loud)) or idx().get((inst, art, not loud))
    if not c: return None
    pitches = sorted(set(o['midi'] for o in c), key=lambda p: (abs(p - midi), p)); p = pitches[j % min(4, len(pitches))]
    if abs(p - midi) > 5: p = pitches[0]
    v = [o for o in c if o['midi'] == p]; return v[int(rng.integers(0, len(v)))]
def extend(src, need, sr, rng):
    """a sustained sample made long enough: cross-faded repeats of its steady middle (0.6 s equal-power joins at random points)."""
    if len(src) >= need: return src
    a = min(int(1.2 * sr), len(src) // 3); b = max(a + sr // 2, len(src) - int(1.5 * sr)); b = min(b, len(src)); xf = min(int(.6 * sr), (b - a) // 2); out = src[:b].copy()
    while len(out) < need:
        s = a + int(rng.integers(0, max(1, (b - a) // 3))); seg = src[s:b]; w = np.sin(np.linspace(0, np.pi / 2, xf)) ** 2
        out[-xf:] = out[-xf:] * np.sqrt(1 - w) + seg[:xf] * np.sqrt(w); out = np.concatenate([out, seg[xf:]])
    return out
def take(src, rate, start, n, glide=None):
    """n output samples from src, read at `rate` source samples per output sample from `start` (Catmull-Rom); glide = (semitones at t=0, seconds)."""
    r = np.full(n, rate, np.float64)
    if glide:
        g = min(n, int(glide[1] * SR)); x = np.linspace(0, 1, g); r[:g] *= 2 ** (glide[0] * (1 - x * x * (3 - 2 * x)) / 12.0)
    p = start + np.concatenate([[0.0], np.cumsum(r[:-1])]); i = np.floor(p).astype(np.int64); t = (p - i).astype(np.float32)
    i = np.clip(i, 1, len(src) - 3); y0 = src[i - 1]; y1 = src[i]; y2 = src[i + 1]; y3 = src[i + 2]
    return y1 + .5 * t * (y2 - y0 + t * (2 * y0 - 5 * y1 + 4 * y2 - y3 + t * (3 * (y1 - y2) + y3 - y0)))

def desk_track(notes, n, inst, j, seed, solo=False, level=1.0):
    """one desk's mono track for a voice's notes."""
    rng = np.random.default_rng(seed); out = np.zeros(n + SR, np.float32); det = rng.normal(0, 2.0 if solo else 5.5); lag = abs(rng.normal(0, .003 if solo else .007)); ch = j % 2; prev = None
    for q, nt in enumerate(notes):
        a = nt['art']; m = nt['m']; d = nt['d']; v0 = nt['vel']; v1 = nt.get('vel2', v0); vm = max(.02, (v0 + v1) / 2) if d > .6 else v0
        leg = a == 'leg' and q > 0 and notes[q - 1]['t'] + notes[q - 1]['d'] > nt['t'] - .08
        nxt_leg = q + 1 < len(notes) and notes[q + 1]['art'] == 'leg' and notes[q + 1]['t'] < nt['t'] + d + .08
        ins = inst
        if inst == 'vn' and m > 87: ins = 'sv'
        short = (a == 'det' and d < .34)
        kind = 'trem' if a == 'trem' else 'spic' if short else 'sus'
        wl = float(np.clip((vm - .3) / .45, 0, 1)); wl = wl * wl * (3 - 2 * wl)
        if a == 'harm': wl = 0.0
        if a == 'acc': wl = 1.0
        t0 = nt['t'] + lag + rng.normal(0, (.004 if leg else .008) * (.4 if solo else 1)); t0 = max(0.0, t0); i0 = int(t0 * SR)
        hv = (1 + rng.normal(0, .06)) * level; parts = []
        for loud, w in ((False, 1 - wl), (True, wl)):
            if w < .12: continue
            o = pick(ins, kind, loud, m, j, rng)
            if o is None: continue
            parts.append((o, math.sqrt(w) * (1.0 if loud else .62)))
        if a == 'acc':
            o = pick(ins, 'spic', True, m, j, rng)
            if o is not None: parts.append((o, .8))
        for o, g in parts:
            src = load(o, ch); rate = o['sr'] / SR * 2 ** ((m - o['midi']) / 12.0 + (det + rng.normal(0, 2.5) - o['cents']) / 1200.0)
            if o['art'] == 'spic':
                k = min(int((len(src) - 4) / rate), int(max(d + .35, .5) * SR)); y = take(src, rate, 0.0, k)
                fo = min(k, int(.12 * SR)); y[-fo:] *= np.linspace(1, 0, fo) ** 2; env = np.full(k, v0 ** .9, np.float32)
            else:
                rel = .09 if nxt_leg else (.22 if d > .6 else .12); k = int((d + rel) * SR)
                st = (rng.uniform(.10, .30) if leg else 0.0) * o['sr']
                src2 = extend(src, int(st + k * rate + 8), o['sr'], rng); gl = None
                if leg and prev is not None and 0 < abs(prev - m) <= 7: gl = ((prev - m) * .35, rng.uniform(.05, .08))
                y = take(src2, rate, st, k, gl); env = (np.linspace(v0, v1, k) if d > .6 else np.full(k, v0)) ** .9
                fi = int((.07 if leg else (.02 + .12 * (1 - vm) if a in ('sus', 'harm') else .008)) * SR); fi = min(fi, k // 2)
                if fi > 1: env[:fi] *= np.sin(np.linspace(0, np.pi / 2, fi)) ** 2
                r = int(rel * SR); env[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
                if a in ('sus', 'harm') and d > 1.2 and 'vel2' not in nt: env *= (1 + .1 * np.sin(np.pi * np.linspace(0, 1, k))).astype(np.float32)
            e = min(len(out), i0 + len(y)); out[i0:e] += (y[:e - i0] * env[:e - i0] * g * hv).astype(np.float32)
        prev = m
    hp = ss.sosfilt(ss.butter(1, 3200 / (SR / 2), 'high', output='sos'), out)          # the players are 8 to 14 m from the pair, not at a close microphone: the top comes down 4.5 dB
    return (out - .4 * hp)[:n].astype(np.float32)

SECT = dict(vn1=5, vn2=5, va=4, vc=4, cb=4, solo=1); SECT_B = 3
LEVEL = dict(vn1=1.0, vn2=.9, va=.95, vc=1.35, cb=2.7, solo=1.35)
def voice_job_s(a):
    import synth as S
    voice, notes, length, seed = a; base = voice.split('.')[0]; n = int(length * SR); dry = np.zeros((n, 2), np.float32); send = np.zeros(n, np.float32)
    inst = dict(vn1='vn', vn2='vn', va='va', vc='vc', cb='cb', solo='sv')[base]; nd = SECT[base] if '.' not in voice else SECT_B; lev = LEVEL[base] / math.sqrt(nd)
    (xa, xb), (ya, yb) = S.SEAT[voice]; rs = np.random.default_rng(seed + 5)
    desks = [(inst, j, lev) for j in range(nd)]
    if base == 'solo': desks.append(('vn', 1, lev * .3))          # a quiet desk behind the soloist
    for q, (ins, j, lv) in enumerate(desks):
        y = desk_track(notes, n, ins, j, seed * 100 + q, solo=(base == 'solo' and q == 0), level=lv)
        px = xa + (xb - xa) * ((q + .5) / len(desks)) if xb != xa else xa + (0 if q == 0 else -1.2); py = ya + (yb - ya) * rs.uniform(0, 1) + (0 if q == 0 or xb != xa else 1.5)
        he = S.er_ir((px, py, 1.15), seed + q)
        for c in (0, 1): dry[:, c] += ss.oaconvolve(y, he[:, c])[:n].astype(np.float32)
        send += y
    return voice, dry, send, (xa + xb) / 2
if __name__ == '__main__':
    if sys.argv[1:] == ['index']: build_index()
