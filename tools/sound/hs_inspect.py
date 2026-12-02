# hs_inspect.py: the checks behind tools/sound/inspect.py. Draws labelled spectrograms (numpy STFT on a log-frequency axis, drawn
# with PIL) of the mix and of every stem with the cue file's beats marked, and prints what cannot be seen at a glance: loudness,
# peaks, level per section, whether each event is where its cue says, how long the thunder rings, how empty the memo is.
#
#   import hs_inspect; hs_inspect.main(['--only', 'tables'])
#
# Reading the pictures: time runs left to right (seconds), frequency bottom to top (20 Hz to 22 kHz, logarithmic). Brightness is
# level in dB (the range is printed on each panel). White vertical lines are the sections of the film, named along the top; the
# coloured ticks above the first panel are the cue events (the legend is on the right of the title). Under each panel a strip
# shows level against time: RMS (bright), peak (dim) and, for the mix, short-term loudness (yellow).
import os, sys, math, json, argparse
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from hs_core import *

OUT = os.path.join(PROJECT, 'out', 'audio')        # --dir changes it
STEMS = ['roomtone', 'rain', 'thunder', 'crowd', 'keys', 'pen', 'steps', 'crt', 'chairs', 'lamps', 'vault', 'hits', 'score', 'pulse']
EV_COL = {'key': (120, 120, 120), 'enter': (255, 255, 255), 'step': (90, 220, 120), 'boot': (190, 255, 60), 'denied': (255, 70, 70), 'tone': (190, 130, 255),
          'mark': (255, 160, 40), 'lightning': (255, 240, 60), 'chair': (70, 220, 230), 'click': (255, 90, 220), 'tick': (90, 150, 255)}
EV_STEM = {'key': 'keys', 'enter': 'keys', 'step': 'steps', 'boot': 'crt', 'tick': 'crt', 'denied': 'hits', 'mark': 'hits', 'lightning': 'thunder', 'chair': 'chairs', 'click': 'lamps'}
F_LO, F_HI = 20.0, 22000.0
# v10's layers and cue types (hs_scenes.py): added to the lists above only for a render that has them, so a v09 folder is shown exactly as before
STEMS_V10 = ['outside', 'cell', 'heavy', 'order', 'body']
EV_COL_V10 = {'ostep': (40, 170, 90), 'order': (255, 40, 40), 'board': (255, 120, 120), 'sting': (150, 230, 255), 'servo': (200, 200, 90), 'take': (150, 150, 150), 'paper': (150, 150, 150),
              'buzzer': (255, 150, 40), 'relay': (230, 120, 230), 'lock': (240, 240, 240), 'blip': (110, 160, 255), 'cstep': (120, 240, 150), 'farthunder': (250, 240, 120)}
EV_STEM_V10 = {'ostep': 'heavy', 'order': 'order', 'board': 'order', 'sting': 'order', 'servo': 'body', 'take': 'body', 'paper': 'body', 'buzzer': 'cell', 'relay': 'cell', 'lock': 'cell',
               'blip': 'cell', 'cstep': 'cell'}
def use_v10(cues):
    """Switch the lists to v10's when the folder has its stems or the cue file its types."""
    extra = [s for s in STEMS_V10 if os.path.exists(os.path.join(OUT, 'stem_%s.wav' % s)) and s not in STEMS]
    if extra or any(e['type'] in EV_COL_V10 for e in cues['events']): STEMS.extend(extra); EV_COL.update(EV_COL_V10); EV_STEM.update(EV_STEM_V10)
    # v11's layers (hs_v11.py, hs_voice.py): only for a folder that has their stems (without them the tables' "stems sum to the mix" was 7.6 dB off for a v11 mix)
    STEMS.extend(s for s in ('corridor', 'well', 'day', 'desk', 'sitting', 'voice') if os.path.exists(os.path.join(OUT, 'stem_%s.wav' % s)) and s not in STEMS)

def lut():
    pts = [(0.0, (0, 0, 4)), (0.13, (27, 12, 65)), (0.25, (74, 12, 107)), (0.38, (120, 28, 109)), (0.5, (165, 44, 96)), (0.63, (207, 68, 70)),
           (0.75, (237, 105, 37)), (0.88, (251, 155, 6)), (1.0, (252, 255, 164))]
    x = np.linspace(0, 1, 256); xs = [p[0] for p in pts]
    return np.stack([np.interp(x, xs, [p[1][c] for p in pts]) for c in range(3)], axis=1).astype(np.uint8)
LUT = lut()
def font(size=11):
    try: return ImageFont.load_default(size=size)
    except TypeError: return ImageFont.load_default()

class Track:
    """One audio file, loaded once: mid channel for the pictures, both channels for the numbers."""
    cache = {}
    def __init__(self, name, path):
        x, sr = read_wav(path); assert sr == SR, 'expected %d Hz' % SR
        if x.shape[1] == 1: x = np.repeat(x, 2, axis=1)
        self.name, self.x, self.mid = name, x, x.mean(axis=1)
    @classmethod
    def get(cls, name):
        if name not in cls.cache:
            p = os.path.join(OUT, 'halden_mix.wav' if name == 'mix' else 'stem_%s.wav' % name)
            if not os.path.exists(p): return None
            cls.cache[name] = Track(name, p)
        return cls.cache[name]

def spectrogram(x, ta, tb, W, H, n_fft):
    """Power spectrogram of mono x between ta and tb as an (H, W) array in dB re a full-scale sine, top row = F_HI."""
    i0, i1 = int(ta * SR), int(tb * SR); hop = max(32, (i1 - i0) // (2 * W)); nfr = max(1, (i1 - i0) // hop)
    xp = np.zeros(nfr * hop + n_fft, np.float32); a = i0 - n_fft // 2; s0, s1 = max(a, 0), min(a + len(xp), len(x))
    if s1 > s0: xp[s0 - a:s1 - a] = x[s0:s1]
    win = np.hanning(n_fft).astype(np.float32); scale = (2.0 / win.sum()) ** 2
    pos = np.clip(np.geomspace(F_LO, F_HI, H + 1) * n_fft / SR + 0.5, 0, n_fft // 2 + 1); k0 = np.floor(pos).astype(int); fr = pos - k0; k1 = np.minimum(k0 + 1, n_fft // 2 + 1)
    out = np.empty((nfr, H), np.float64)
    for b in range(0, nfr, 256):
        idx = (np.arange(b, min(b + 256, nfr)) * hop)[:, None] + np.arange(n_fft)[None, :]
        F = rfft(xp[idx] * win, axis=1); P = (F.real.astype(np.float64) ** 2 + F.imag.astype(np.float64) ** 2) * scale
        cum = np.concatenate([np.zeros((P.shape[0], 1)), np.cumsum(P, axis=1)], axis=1)
        cv = cum[:, k0] * (1 - fr) + cum[:, k1] * fr
        out[b:b + P.shape[0]] = (cv[:, 1:] - cv[:, :-1]) / np.maximum(np.diff(pos), 1e-9)
    edges = np.linspace(0, nfr, W + 1).astype(int); edges[1:] = np.maximum(edges[1:], edges[:-1] + 1); edges = np.minimum(edges, nfr)
    c = np.concatenate([np.zeros((1, H)), np.cumsum(out, axis=0)], axis=0)
    px = (c[edges[1:]] - c[edges[:-1]]) / np.maximum(1, (edges[1:] - edges[:-1]))[:, None]
    return 10 * np.log10(np.maximum(px, 1e-20)).T[::-1]

def level_strip(tr, ta, tb, W):
    """RMS and peak in dB for each pixel column."""
    i0, i1 = int(ta * SR), min(int(tb * SR), len(tr.x)); seg = tr.x[i0:i1]; step = max(1, len(seg) // W); m = (len(seg) // step) * step
    if m == 0: return np.full(W, -120.0), np.full(W, -120.0)
    blk = seg[:m].reshape(-1, step, 2).astype(np.float64)
    r = 10 * np.log10(np.maximum((blk ** 2).mean(axis=(1, 2)), 1e-14)); p = 20 * np.log10(np.maximum(np.abs(blk).max(axis=(1, 2)), 1e-7))
    xi = np.linspace(0, len(r) - 1, W)
    return np.interp(xi, np.arange(len(r)), r), np.interp(xi, np.arange(len(p)), p)

def figure(path, title, tracks, ta, tb, cues, W=1760, H=300, n_fft=4096, strip=44, lufs_curve=None, heights=None):
    """One PNG: a panel per track (spectrogram + level strip) sharing the time axis, with sections and cue events marked."""
    ML, MR, MT, MB, GAP = 62, 14, 58, 26, 8
    hs = heights or [H] * len(tracks); total = MT + sum(h + strip + GAP for h in hs) + MB
    img = Image.new('RGB', (ML + W + MR, total), (10, 10, 14)); d = ImageDraw.Draw(img); f11, f10, f13 = font(11), font(10), font(13)
    X = lambda t: ML + (t - ta) / (tb - ta) * W
    d.text((ML, 4), title, fill=(235, 235, 235), font=f13)
    lx = ML + W
    for ty, col in reversed(list(EV_COL.items())):                              # legend, right-aligned
        wtxt = d.textlength(ty, font=f10); lx -= wtxt + 16
        d.rectangle([lx, 8, lx + 5, 14], fill=col); d.text((lx + 8, 5), ty, fill=(200, 200, 200), font=f10)
    secs = [s for s in sections(cues) if s[2] > ta and s[1] < tb]
    for nm, a, b in secs:
        if a >= ta: d.text((X(a) + 3, 22), nm, fill=(225, 225, 225), font=f11)
    for row, types in ((38, ('key',)), (46, tuple(k for k in EV_COL if k != 'key'))):
        for e in cues['events']:
            if e['type'] in types and ta <= e['t'] <= tb:
                x = X(e['t']); d.line([x, row, x, row + (6 if e['type'] == 'key' else 9)], fill=EV_COL[e['type']], width=1 if e['type'] == 'key' else 2)
    y = MT
    for tr, h in zip(tracks, hs):
        S = spectrogram(tr.mid, ta, tb, W, h, n_fft)
        vmax = max(-90.0, float(np.percentile(S, 99.8)) + 3.0); vmin = vmax - 78.0
        rgb = LUT[np.clip((S - vmin) / (vmax - vmin) * 255, 0, 255).astype(np.uint8)]
        img.paste(Image.fromarray(rgb, 'RGB'), (ML, y))
        ticks = (50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000) if F_HI / F_LO > 30 else tuple(t for t in (50, 75, 100, 150, 200, 250, 300, 350, 400, 500, 600, 800, 1000, 1280, 1500, 2000, 2560, 3000, 4000) if F_LO <= t <= F_HI)
        for fq in ticks:
            if not (F_LO <= fq <= F_HI): continue
            lab = ('%gk' % (fq / 1000.0)) if fq >= 1000 else str(fq)
            yy = y + h * math.log(F_HI / fq) / math.log(F_HI / F_LO)
            d.line([ML - 4, yy, ML - 1, yy], fill=(160, 160, 160)); d.text((ML - 8 - d.textlength(lab, font=f10), yy - 6), lab, fill=(170, 170, 170), font=f10)
        d.text((ML + 5, y + 3), '%s   %.0f to %.0f dB' % (tr.name, vmin, vmax), fill=(255, 255, 255), font=f11, stroke_width=2, stroke_fill=(0, 0, 0))
        ys = y + h + 2; d.rectangle([ML, ys, ML + W - 1, ys + strip - 1], fill=(18, 18, 24))
        r, p = level_strip(tr, ta, tb, W); lo, hi = -84.0, 0.0; Y = lambda v: ys + strip - 1 - (np.clip(v, lo, hi) - lo) / (hi - lo) * (strip - 2)
        for v in (-60, -40, -20):
            d.line([ML, Y(v), ML + W, Y(v)], fill=(40, 40, 52)); d.text((ML - 8 - d.textlength(str(v), font=f10), Y(v) - 6), str(v), fill=(110, 110, 120), font=f10)
        d.line(list(zip(ML + np.arange(W), Y(p))), fill=(90, 110, 140)); d.line(list(zip(ML + np.arange(W), Y(r))), fill=(120, 230, 255))
        if lufs_curve is not None and tr.name == 'mix':
            tt, ll = lufs_curve; sel = (tt >= ta) & (tt <= tb)
            if sel.sum() > 1: d.line(list(zip(X(tt[sel]), Y(ll[sel]))), fill=(255, 220, 80))
        ov = Image.new('RGBA', img.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
        for nm, a, b in secs:
            if ta < a < tb: od.line([X(a), y, X(a), ys + strip], fill=(255, 255, 255, 110))
        for e in cues['events']:
            if e['type'] not in ('key', 'step') and ta <= e['t'] <= tb and (tb - ta) < 40: od.line([X(e['t']), y, X(e['t']), y + h], fill=EV_COL[e['type']] + (70,))
        img.paste(ov, (0, 0), ov); d = ImageDraw.Draw(img)
        y = ys + strip + GAP
    span = tb - ta; step = next(s for s in (0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50) if span / s <= 24)
    t = math.ceil(ta / step) * step
    while t <= tb + 1e-9:
        x = X(t); d.line([x, y - GAP, x, y - GAP + 4], fill=(170, 170, 170)); lab = ('%g' % round(t, 2)); d.text((x - d.textlength(lab, font=f10) / 2, y - GAP + 6), lab, fill=(180, 180, 180), font=f10); t += step
    d.text((ML + W - 50, y - GAP + 6), 'seconds', fill=(120, 120, 120), font=f10)
    os.makedirs(os.path.dirname(path), exist_ok=True); img.save(path); return path

# ----------------------------------------------------------------------------------------------------------------------- numbers
def seg(x, a, b): return x[int(a * SR):int(b * SR)]
def dbr(x): return to_db(rms(x)) if len(x) else -200.0

def onset_offsets(tr, times):
    """For each cue time, where the sound actually starts in the stem: the first moment in a window round the cue that the level
    rises well above what came just before. Returns offsets in ms (nan where nothing starts)."""
    env = np.max(np.abs(tr.x), axis=1); env = boxcar(env, 24).astype(np.float32); out = []
    for t in times:
        i = int(t * SR); a, b = max(0, i - 1440), min(len(env), i + 2880)
        if b - a < 3000: out.append(np.nan); continue
        w = env[a:b]; floor = float(np.median(w[:1100])); pk = float(w[1300:].max())
        if pk < 3e-5 or pk < 1.8 * floor: out.append(np.nan); continue
        j = np.nonzero(w[960:] >= floor + 0.25 * (pk - floor))[0]
        out.append((a + 960 + int(j[0]) - i) / SR * 1000.0 if len(j) else np.nan)
    return np.array(out)

def stem_character(tr):
    """Numbers that tell a featureless hiss from a sound with a shape: how flat the long-term spectrum is (1 = white), how much the
    level moves, how spiky it is, and whether its envelope has a typing rhythm."""
    x = tr.mid; e = boxcar(x.astype(np.float64) ** 2, 2400)[::2400]; act = e > max(1e-12, e.max() * 1e-5)
    if act.sum() < 20: return None
    n_fft = 16384; idx = np.arange(0, len(x) - n_fft, n_fft)[:, None] + np.arange(n_fft)[None, :]
    P = np.zeros(n_fft // 2 + 1)
    for b in range(0, len(idx), 64): F = rfft(x[idx[b:b + 64]] * np.hanning(n_fft).astype(np.float32), axis=1); P += (np.abs(F) ** 2).sum(axis=0)
    f = np.fft.rfftfreq(n_fft, 1.0 / SR); edges = np.geomspace(100, 10000, 41)
    bands = np.array([P[(f >= a) & (f < b)].mean() for a, b in zip(edges[:-1], edges[1:])]) + 1e-30
    flat = float(np.exp(np.mean(np.log(bands))) / np.mean(bands)); cen = float(np.sum(f * P) / np.sum(P))
    lev = 10 * np.log10(e[act] + 1e-14); mod = float(np.std(lev))
    xa = x[np.repeat(act, 2400)[:len(x)]] if act.sum() * 2400 <= len(x) else x
    crest = float(to_db(np.max(np.abs(xa)) / (rms(xa) + 1e-12)))
    kurt = float(np.mean(xa.astype(np.float64) ** 4) / (np.mean(xa.astype(np.float64) ** 2) ** 2 + 1e-30))
    return dict(flat=flat, centroid=cen, mod=mod, crest=crest, kurt=kurt, active=float(act.mean()))

def click_rhythm(x, a, b):
    """Is there a typist in it? Keep only what stands clear of the wash (the part of the 1.5 kHz+ envelope above 2.5 times its
    median) and look at how that repeats: the averaged spectrum of that click train between 8 and 18 Hz, its highest point over
    the median from 3 to 40 Hz. Drops falling at random give a flat spectrum (about 1.5); a typist gives a peak at its key rate.
    Returns (ratio, rate in keys a second, clear onsets a second)."""
    s = seg(x, a, b).astype(np.float64); env = boxcar(np.abs(fft_filter(s, lambda f: hp(f, 1500, 2))), 96)[::48]            # 1 ms steps
    e = np.maximum(env - 2.5 * np.median(env), 0.0); up = e > 0; onsets = int((up[1:] & ~up[:-1]).sum())
    L = 2000; w = np.hanning(L); P = np.zeros(L // 2 + 1); k = 0
    for i in range(0, len(e) - L + 1, L // 2): P += np.abs(np.fft.rfft((e[i:i + L] - e[i:i + L].mean()) * w)) ** 2; k += 1
    if k == 0 or P.sum() == 0: return 0.0, 0.0, 0.0
    f = np.fft.rfftfreq(L, 0.001); band = (f >= 8) & (f <= 18); j = np.argmax(P * band)
    return float(P[j] / np.median(P[(f >= 3) & (f <= 40)])), float(f[j]), onsets / (b - a)

def tables(cues, lines):
    P = lambda s='': (print(s), lines.append(s))
    A = anchors(cues); D = cues['duration']; mix = Track.get('mix'); secs = sections(cues)
    e = k_energy(mix.x); I = integrated(e); st = short_term(e, 30); mo = short_term(e, 4); tp = true_peak(mix.x); sp = float(np.max(np.abs(mix.x)))
    P('MIX  %s   (cues: %s)' % (show(os.path.join(OUT, 'halden_mix.wav')), show(cues['path'])))
    P('  length %.3f s (cue file %.3f s), %d Hz, stereo' % (len(mix.x) / SR, D, SR))
    P('  integrated loudness %.2f LUFS     short-term (3 s) max %.1f, 10th-95th percentile range %.1f LU     momentary max %.1f LUFS'
      % (I, st.max(), np.percentile(st[st > -70], 95) - np.percentile(st[st > -70], 10), mo.max()))
    P('  true peak %.2f dBTP     sample peak %.2f dBFS     samples at or above 0.999: %d' % (to_db(tp), to_db(sp), int((np.abs(mix.x) >= 0.999).sum())))
    P('  DC offset L %.1e R %.1e     L/R correlation %.2f     first 10 ms rms %.1f dB     last 0.5 s rms %.1f dB'
      % (mix.x[:, 0].mean(), mix.x[:, 1].mean(), float(np.corrcoef(mix.x[::7, 0], mix.x[::7, 1])[0, 1]), dbr(mix.x[:480]), dbr(mix.x[-SR // 2:])))
    em = k_energy(np.repeat(mix.mid[:, None], 2, axis=1)); loud = e > e.max() * 1e-4
    P('  played in mono: %.2f LUFS (%.1f LU down); the worst 3 s stretch loses %.1f LU' % (integrated(em), integrated(em) - I, float(-(short_term(em, 30) - st)[loud].min())))
    P(); P('MIX BY SECTION      time            rms dBFS   peak dBFS   loudness LUFS   momentary max')
    for nm, a, b in secs:
        ee = e[int(a * 10):int(b * 10)]
        P('  %-9s %6.1f - %6.1f s    %7.1f    %7.1f       %7.1f        %7.1f' % (nm, a, b, dbr(seg(mix.x, a, b)), to_db(np.max(np.abs(seg(mix.x, a, b))) + 1e-12),
          float(lufs(ee.mean())) if len(ee) else -120, float(mo[int(a * 10):int(b * 10)].max()) if len(ee) else -120))
    names = [s for s in STEMS if Track.get(s) is not None]
    P(); P('STEM RMS BY SECTION (dBFS; -- is silence)'); P('  %-9s' % '' + ''.join('%8s' % nm[:7] for nm, _, _ in secs))
    for s in names:
        tr = Track.get(s); row = []
        for nm, a, b in secs: v = dbr(seg(tr.x, a, b)); row.append('%8s' % ('--' if v < -110 else '%.0f' % v))
        P('  %-9s' % s + ''.join(row))
    P(); P('STEM CHARACTER      peak dBFS  rms dBFS  centroid Hz  flatness  level movement dB  crest dB  kurtosis  active')
    for s in names:
        tr = Track.get(s); ch = stem_character(tr)
        if ch is None: P('  %-9s (silent)' % s); continue
        P('  %-9s        %7.1f   %7.1f   %9.0f   %7.3f   %14.1f   %7.1f   %7.1f   %5.0f%%' % (s, to_db(np.max(np.abs(tr.x))), dbr(tr.x), ch['centroid'], ch['flat'], ch['mod'], ch['crest'], ch['kurt'], 100 * ch['active']))
    P('  (flatness 1.0 = white noise between 100 Hz and 10 kHz; level movement = spread of the 50 ms level while sounding;')
    P('   kurtosis 3 = Gaussian noise, higher = made of separate events)')
    if names:
        tot = np.zeros_like(mix.x)
        for s in names: tot += Track.get(s).x
        P(); P('STEMS SUM TO THE MIX: residual %.1f dB below the mix' % (dbr(mix.x) - dbr(tot - mix.x)))
    P(); P('EVENTS AGAINST THEIR CUES   (onset found in the stem, relative to the cue time)')
    for ty in EVENT_TYPES:
        if ty not in EV_STEM: continue
        tr = Track.get(EV_STEM[ty]); ts = [x['t'] for x in cues['events'] if x['type'] == ty and x['gain'] > 0 and x.get('room') != 'cell']
        if tr is None or not ts: continue
        if ty == 'lightning': ts = ts + [t + 0.28 for t in ts]
        off = onset_offsets(tr, ts); ok = np.isfinite(off)
        P('  %-9s %4d cues   %4d found in stem_%-8s   offset mean %+6.2f ms   worst %6.2f ms' % (ty + ('+0.28' if ty == 'lightning' else ''), len(ts), int(ok.sum()), EV_STEM[ty],
          float(np.mean(off[ok])) if ok.any() else float('nan'), float(np.max(np.abs(off[ok]))) if ok.any() else float('nan')))
    P(); P('CHECKS')
    body = [dbr(seg(mix.x, a, b)) for nm, a, b in secs if nm not in ('memo', 'vault', 'card')]
    if A.has_memo:
        P('  memo: mix %.1f dBFS rms over %.1f-%.1f s, against a median of %.1f for the hall sections (%.1f dB down)'
          % (dbr(seg(mix.x, A.mem_a + 1, A.mem_b - 0.3)), A.mem_a + 1, A.mem_b - 0.3, np.median(body), np.median(body) - dbr(seg(mix.x, A.mem_a + 1, A.mem_b - 0.3))))
        heavy = [t for t, g in A.marks if g > 0.75 and A.mem_a < t < A.mem_b]; q = (heavy[0] if heavy else A.mem_b) - 0.2; em = k_energy(mix.x)
        P('        the thin stretch %.1f-%.1f s (before the heavy mark): %.1f LUFS, against %.1f LUFS for the 8 s before the memo'
          % (A.mem_a + 1, q, float(lufs(em[int((A.mem_a + 1) * 10):int(q * 10)].mean())), float(lufs(em[int((A.mem_a - 9.5) * 10):int((A.mem_a - 1.5) * 10)].mean()))))
        for s in ('crowd', 'rain', 'roomtone', 'score', 'pulse', 'hits'):
            tr = Track.get(s)
            if tr is not None: P('        %-9s %7.1f dBFS in the memo, %7.1f dBFS in the 8 s before it' % (s, dbr(seg(tr.x, A.mem_a + 1, A.mem_b - 0.3)), dbr(seg(tr.x, A.mem_a - 9.5, A.mem_a - 1.5))))
    th = Track.get('thunder')
    if th is not None and A.has_lit:
        env = 10 * np.log10(boxcar(np.sum(th.x.astype(np.float64) ** 2, axis=1), 4800)[::480] + 1e-16); i0 = int(A.lit * 100); pk = env[i0:i0 + 300].max(); res = []
        for dBd in (20, 40, 60):
            j = np.nonzero(env[i0:] > pk - dBd)[0]; res.append('%.1f s' % (j[-1] / 100.0) if len(j) else 'n/a')
        P('  thunder: last time its level is within 20 / 40 / 60 dB of its peak: %s after the flash at %.1f s' % (' / '.join(res), A.lit))
    cr, rn = Track.get('crowd'), Track.get('rain')
    if cr is not None and rn is not None:
        a0, b0 = (A.sil_a + 2, A.sil_b - 1) if A.has_sil else (2.0, 10.0); ky = Track.get('keys')
        for lab, tr, ta, tb in (('crowd', cr, a0, b0), ('rain', rn, a0, b0)) + ((('keys', ky, A.sit + 6.4, A.sit + 8.4),) if ky is not None else ()):
            r, fr, on = click_rhythm(tr.mid, ta, tb)
            P('  typing or rain? %-5s %5.1f-%5.1f s: %4.1f clicks a second stand clear of the wash; their rhythm peaks %4.1f times over a flat spectrum, at %4.1f a second' % (lab, ta, tb, on, r, fr))
    sc = Track.get('score')
    if sc is not None:
        def band(a, b, f0, bw=2.5):
            s = seg(sc.mid, a, b).astype(np.float64)
            if len(s) < SR: return -200.0
            F = np.abs(np.fft.rfft(s * np.hanning(len(s)))) ** 2; f = np.fft.rfftfreq(len(s), 1.0 / SR); return 10 * np.log10(F[(f > f0 - bw) & (f < f0 + bw)].sum() / len(s) ** 2 * 8 + 1e-30)
        for lab, a, b in (('before the honest Enter', A.res - 8.0, A.res - 3.0), ('after it', A.res + 1.5, A.res + 4.5), ('closing chart', D - 9.0, D - 5.0)):
            P('  score, %-24s %6.1f-%6.1f s: 281 Hz %6.1f   300 Hz %6.1f   320 Hz %6.1f   150 Hz %6.1f   106.7 Hz %6.1f   500 Hz %6.1f dB'
              % (lab, a, b, band(a, b, 281.25), band(a, b, 300.0), band(a, b, 320.0), band(a, b, 150.0), band(a, b, 106.667, 1.5), band(a, b, 500.0)))
    lm, rt = Track.get('lamps'), Track.get('roomtone')
    if rt is not None and len(A.clicks):
        hum = lambda a, b: dbr(fft_filter(seg(rt.mid, a, b).astype(np.float64), lambda f: bp(f, 85, 320, 4)))
        for i, tcl in enumerate(A.clicks[:3]): P('  lamp %d at %.2f s: room hum (85-320 Hz) %.1f dB in the second before, %.1f dB in the second after' % (i + 1, tcl, hum(tcl - 1.05, tcl - 0.05), hum(tcl + 0.1, tcl + 1.1)))
    return dict(lufs=I, true_peak_db=float(to_db(tp)), st=(np.arange(len(st)) * 0.1 + 0.05, st))

def zoom_list(cues):
    A = anchors(cues); D = cues['duration']; B = A.B + [A.B4]
    Z = [('01_open', 0, min(12.5, D), ['score', 'crowd', 'rain', 'roomtone']), ('02_arrival', A.arr - 0.5, A.sit + 1.5, ['steps', 'score', 'chairs']),
         ('03_task', A.sit - 0.5, A.pen_a, ['crt', 'keys']), ('04_paper', A.pen_a - 0.5, A.pen_b + 3.5, ['pen', 'keys']),
         ('05_locked', A.den - 3.6, A.sil_a + 2.5, ['hits', 'keys', 'score']), ('06_silent', A.sil_a - 1, A.sil_b + 1.5, ['crowd', 'rain', 'roomtone', 'score']),
         ('07_rule', A.sil_b, A.mem_a + 0.5, ['keys', 'score']), ('08_memo', A.mem_a - 2.5, A.lit + 0.8, ['score', 'pulse', 'hits', 'crowd']),
         ('09_thunder', A.lit - 1, A.lit + 11.5, ['thunder', 'rain', 'crowd']), ('10_minds', A.four, B[-1] + 0.5, ['score', 'pulse', 'pen', 'keys']),
         ('11_resolve', B[-1], A.exit + 0.5, ['score', 'keys', 'pen', 'crt']), ('12_exit', A.exit - 1, min(A.va + 1, D), ['chairs', 'steps', 'lamps', 'roomtone'])]
    if A.has_vault: Z.append(('13_vault_end', A.va - 1.5, D, ['vault', 'score']))
    # v10: its places, and each stretch that has cues of the new scenes (events less than three seconds apart are shown together)
    pl = places(cues)
    if pl: Z.append(('v10_00_places', max(0.0, pl[0][0] - 0.5), pl[-1][1] + 3.0, ['outside', 'cell', 'score', 'crowd']))
    new = sorted(e['t'] for e in cues['events'] if e['type'] in EV_STEM_V10 and EV_STEM_V10[e['type']] != 'cell' and e.get('room') != 'cell'); grp = []
    for t in new:
        if grp and t - grp[-1][1] < 3.0: grp[-1][1] = t
        else: grp.append([t, t])
    for i, (a, b) in enumerate(grp): Z.append(('v10_%02d_new' % (i + 1), a - 1.5, b + 3.5, ['body', 'heavy', 'order', 'chairs', 'crowd']))
    return [(nm, max(0, a), min(D, b), st) for nm, a, b, st in Z if b > a]

def main(argv=None):
    ap = argparse.ArgumentParser(description='Spectrograms and level tables of the Halden soundtrack.')
    ap.add_argument('--cues', default=None); ap.add_argument('--only', default='overview,stems,zooms,tables')
    ap.add_argument('--dir', default=None, help='folder holding halden_mix.wav and the stems (default out/audio); its cue file is read from halden_mix.json unless --cues is given')
    ap.add_argument('--zoom', default=None, help='a,b seconds: one extra close-up'); ap.add_argument('--stems', default=None, help='stems to show under the mix in --zoom')
    ap.add_argument('--names', default=None, help='only the zooms whose name contains one of these (comma-separated)')
    ap.add_argument('--fmin', type=float, default=None); ap.add_argument('--fmax', type=float, default=None, help='frequency range of --zoom (default 20-22000 Hz)')
    ap.add_argument('--nfft', type=int, default=2048, help='analysis window of --zoom in samples: larger separates close pitches, smaller separates close clicks')
    ap.add_argument('--no-mix', action='store_true', help='--zoom shows only the stems')
    a = ap.parse_args(argv); only = set(a.only.split(','))
    global OUT
    if a.dir: OUT = os.path.abspath(a.dir)
    if a.cues is None and os.path.exists(os.path.join(OUT, 'halden_mix.json')):                 # the cue file the mix was made from
        try: a.cues = json.load(open(os.path.join(OUT, 'halden_mix.json'))).get('cues_path')
        except Exception: pass
    cues = load_cues(a.cues, quiet=True); D = cues['duration']; dst = os.path.join(OUT, 'inspect'); use_v10(cues)
    mix = Track.get('mix')
    if mix is None: sys.exit('no out/audio/halden_mix.wav yet: run tools/sound/make_sound.py first')
    names = [s for s in STEMS if os.path.exists(os.path.join(OUT, 'stem_%s.wav' % s))]; lines = []; made = []; st = None
    if 'tables' in only:
        r = tables(cues, lines); st = r['st']
        os.makedirs(dst, exist_ok=True); open(os.path.join(dst, 'report.txt'), 'w').write('\n'.join(lines) + '\n')
    if a.zoom:
        global F_LO, F_HI
        za, zb = [float(v) for v in a.zoom.split(',')]; trs = ([] if a.no_mix else [mix]) + [Track.get(s) for s in (a.stems.split(',') if a.stems else [])]
        F_LO, F_HI = a.fmin or F_LO, a.fmax or F_HI; trs = [t for t in trs if t]
        made.append(figure(os.path.join(dst, 'zoom_custom_%g_%g%s.png' % (za, zb, '_' + '_'.join(t.name for t in trs if t.name != 'mix') if a.stems else '')),
                           'Halden %g-%g s, %.0f-%.0f Hz, window %d' % (za, zb, F_LO, F_HI, a.nfft), trs, za, zb, cues, H=max(230, 700 // max(1, len(trs))), n_fft=a.nfft, lufs_curve=st))
    elif True:
        if 'overview' in only:
            made.append(figure(os.path.join(dst, 'spec_mix.png'), 'Halden: the mix, %.0f s' % D, [mix], 0, D, cues, H=520, n_fft=8192, strip=70, lufs_curve=st))
        if 'stems' in only:
            for i in range(0, len(names), 5):
                made.append(figure(os.path.join(dst, 'sheet_stems_%d.png' % (i // 5 + 1)), 'Halden stems: ' + ', '.join(names[i:i + 5]), [Track.get(s) for s in names[i:i + 5]], 0, D, cues, H=150, n_fft=8192, strip=30))
            for s in names: made.append(figure(os.path.join(dst, 'spec_stem_%s.png' % s), 'Halden stem: %s' % s, [Track.get(s)], 0, D, cues, H=420, n_fft=8192, strip=60))
        if 'zooms' in only:
            want = a.names.split(',') if a.names else None
            for nm, za, zb, sts in zoom_list(cues):
                if want and not any(w in nm for w in want): continue
                trs = [mix] + [Track.get(s) for s in sts if Track.get(s) is not None]
                made.append(figure(os.path.join(dst, 'zoom_%s.png' % nm), 'Halden %s  %.1f-%.1f s' % (nm, za, zb), trs, za, zb, cues, n_fft=2048, strip=34, lufs_curve=st, heights=[200] + [150] * (len(trs) - 1)))
    if made: print('wrote %d images to %s' % (len(made), show(dst)))

if __name__ == '__main__':
    main()
