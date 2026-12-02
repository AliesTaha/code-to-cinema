#!/usr/bin/env python3
# mu_draw.py: drawing for the music editor's cards and checks (Pillow only; there is no matplotlib here).
# A Sheet is one picture with stacked panels that share a time axis: a curve, an image (spectrogram, chroma, tempogram), marks, labels.
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

BG = (16, 17, 20); FG = (222, 222, 218); DIM = (120, 122, 128); GRID = (52, 54, 60); ACC = (255, 196, 64); RED = (255, 92, 80); CYAN = (96, 208, 255); GREEN = (120, 220, 130); VIOLET = (190, 140, 255)

_STOPS = [(0.0, (0, 0, 4)), (0.13, (31, 12, 72)), (0.25, (85, 15, 109)), (0.38, (136, 34, 106)), (0.5, (186, 54, 85)), (0.63, (227, 89, 51)),
          (0.75, (249, 140, 10)), (0.88, (249, 201, 50)), (1.0, (252, 255, 164))]
def _lut():
    xs = np.array([s[0] for s in _STOPS]); cs = np.array([s[1] for s in _STOPS], np.float64); u = np.linspace(0, 1, 256)
    return np.stack([np.interp(u, xs, cs[:, c]) for c in range(3)], axis=1).astype(np.uint8)
LUT = _lut()

def font(size=12, mono=True):
    for p in (('/System/Library/Fonts/Menlo.ttc', '/System/Library/Fonts/SFNSMono.ttf', '/System/Library/Fonts/Monaco.ttf') if mono else ('/System/Library/Fonts/Helvetica.ttc', '/System/Library/Fonts/SFNS.ttf')):
        try: return ImageFont.truetype(p, size)
        except Exception: pass
    return ImageFont.load_default()

def pool_cols(A, t0, t1, width, how='max'):
    """A (frames, rows) over the time span [t0, t1) of its own frame axis (in frames, may be fractional) -> (width, rows): each output column is the
    max (or mean) of the frames that fall in it; a column narrower than a frame takes the nearest frame."""
    n = A.shape[0]; edges = np.linspace(t0, t1, width + 1); out = np.zeros((width, A.shape[1]), A.dtype)
    lo = np.clip(np.floor(edges[:-1]).astype(int), 0, n - 1); hi = np.clip(np.ceil(edges[1:]).astype(int), 1, n)
    hi = np.maximum(hi, lo + 1)
    valid = (edges[1:] > 0) & (edges[:-1] < n)
    for i in range(width):
        if not valid[i]: continue
        seg = A[lo[i]:hi[i]]
        out[i] = seg.max(axis=0) if how == 'max' else seg.mean(axis=0)
    return out

class Sheet:
    def __init__(self, width=1280, height=960, left=96, right=12, t0=0.0, t1=1.0, title=None, sub=None):
        self.W, self.H, self.L, self.R = width, height, left, right; self.t0, self.t1 = float(t0), float(t1)
        self.im = Image.new('RGB', (width, height), BG); self.d = ImageDraw.Draw(self.im)
        self.f = font(11); self.fb = font(13); self.fs = font(10); self.y = 6
        if title: self.d.text((8, self.y), title, fill=FG, font=self.fb); self.y += 18
        for line in (sub or []): self.d.text((8, self.y), line, fill=DIM, font=self.f); self.y += 14
        self.y += 4; self.panels = []
    @property
    def pw(self): return self.W - self.L - self.R
    def x(self, t): return self.L + (np.asarray(t, np.float64) - self.t0) / (self.t1 - self.t0) * self.pw
    def panel(self, h, label=None, gap=6):
        y0 = self.y; self.y += h + gap; self.d.rectangle([self.L - 1, y0 - 1, self.L + self.pw, y0 + h], outline=GRID)
        if label:
            for i, ln in enumerate(label.split('\n')): self.d.text((4, y0 + 2 + 11 * i), ln, fill=DIM, font=self.fs)
        self.panels.append((y0, h)); return y0
    def ylab(self, y0, h, v0, v1, ticks, fmt='%g', log=False, grid=True):
        for v in ticks:
            u = (math.log(v / v0) / math.log(v1 / v0)) if log else (v - v0) / (v1 - v0)
            if not (0 <= u <= 1): continue
            y = y0 + h - 1 - u * (h - 1)
            if grid: self.d.line([self.L, y, self.L + self.pw - 1, y], fill=GRID)
            s = fmt % v if not callable(fmt) else fmt(v); self.d.text((self.L - 4 - self.d.textlength(s, font=self.fs), y - 5), s, fill=DIM, font=self.fs)
    def curve(self, y0, h, t, v, v0, v1, color=FG, width=1, log=False):
        t = np.asarray(t, np.float64); v = np.asarray(v, np.float64); ok = (t >= self.t0) & (t <= self.t1) & np.isfinite(v)
        if ok.sum() < 2: return
        t, v = t[ok], v[ok]
        u = (np.log(np.maximum(v, 1e-12) / v0) / math.log(v1 / v0)) if log else (v - v0) / (v1 - v0)
        xs = self.x(t); ys = y0 + h - 1 - np.clip(u, 0, 1) * (h - 1)
        if len(xs) > 4 * self.pw:                         # more points than pixels: draw the envelope column by column
            col = np.clip((xs - self.L).astype(int), 0, self.pw - 1)
            for c in np.unique(col):
                m = col == c; self.d.line([self.L + c, ys[m].min(), self.L + c, ys[m].max() + 0.01], fill=color, width=width)
        else: self.d.line(list(zip(xs.tolist(), ys.tolist())), fill=color, width=width)
    def image(self, y0, h, A, fps, lo, hi, a_t0=0.0, flip=True, how='max', lut=True):
        """A (frames, rows): frame i is at a_t0 + i / fps. Values lo..hi map to the colour scale. Row 0 is drawn at the bottom when flip."""
        cols = pool_cols(A, (self.t0 - a_t0) * fps, (self.t1 - a_t0) * fps, self.pw, how)
        u = np.clip((cols.astype(np.float64) - lo) / (hi - lo), 0, 1); g = (u * 255).astype(np.uint8).T      # (rows, width)
        if flip: g = g[::-1]
        rgb = LUT[g] if lut else np.repeat(g[:, :, None], 3, axis=2)
        im = Image.fromarray(rgb, 'RGB')
        if im.size[1] != h: im = im.resize((self.pw, h), Image.BILINEAR if im.size[1] > h else Image.NEAREST)
        self.im.paste(im, (self.L, y0))
    def vline(self, t, color=GRID, y0=None, y1=None, width=1, dash=None):
        if not (self.t0 <= t <= self.t1): return
        x = float(self.x(t)); ya = self.panels[0][0] if y0 is None else y0; yb = (self.panels[-1][0] + self.panels[-1][1]) if y1 is None else y1
        if dash:
            y = ya
            while y < yb: self.d.line([x, y, x, min(yb, y + dash)], fill=color, width=width); y += 2 * dash
        else: self.d.line([x, ya, x, yb], fill=color, width=width)
    def span(self, a, b, y0, h, color, outline=None):
        a, b = max(a, self.t0), min(b, self.t1)
        if b <= a: return
        self.d.rectangle([float(self.x(a)), y0, float(self.x(b)), y0 + h - 1], fill=color, outline=outline)
    def text(self, t, y, s, color=FG, f=None, anchor='l', clip=True):
        f = f or self.fs; x = float(self.x(t)); w = self.d.textlength(s, font=f)
        if anchor == 'm': x -= w / 2
        elif anchor == 'r': x -= w
        if clip: x = min(max(x, self.L + 1), self.L + self.pw - w - 1)
        self.d.text((x, y), s, fill=color, font=f)
    def ticks(self, y0, h, times, color=ACC, frac=0.5, top=True):
        for t in times:
            if self.t0 <= t <= self.t1:
                x = float(self.x(t)); self.d.line([x, y0 if top else y0 + h * (1 - frac), x, y0 + h * frac if top else y0 + h - 1], fill=color)
    def time_axis(self, step=None, fmt=None):
        span = self.t1 - self.t0
        if step is None:
            for step in (0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120):
                if span / step <= 26: break
        y = self.y; t = math.ceil(self.t0 / step - 1e-9) * step
        while t <= self.t1 + 1e-9:
            x = float(self.x(t)); self.d.line([x, y - 4, x, y + 2], fill=DIM)
            m = int(abs(t) // 60); s = abs(t) - 60 * m
            lab = fmt(t) if fmt else (('%d:%02d' % (m, int(round(s)))) if step >= 1 else ('%d:%05.2f' % (m, s)))
            self.d.text((x - self.d.textlength(lab, font=self.fs) / 2, y + 4), lab, fill=DIM, font=self.fs)
            for (py, ph) in self.panels: self.d.line([x, py + ph - 3, x, py + ph - 1], fill=DIM)
            t += step
        self.y += 20
    def note(self, s, color=DIM):
        self.d.text((8, self.y), s, fill=color, font=self.fs); self.y += 12
    def save(self, path):
        if self.y + 4 < self.H: self.im = self.im.crop((0, 0, self.W, self.y + 4))
        self.im.save(path, optimize=True)
        return path
