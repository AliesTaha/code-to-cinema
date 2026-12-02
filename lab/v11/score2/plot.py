# plot.py: tiny line/heat plots with PIL (no matplotlib on this machine).
import numpy as np
from PIL import Image, ImageDraw, ImageFont
COL = [(31, 119, 180), (214, 80, 40), (44, 160, 44), (148, 103, 189), (120, 120, 120), (227, 119, 194)]
def _font(sz=13):
    for p in ('/System/Library/Fonts/Helvetica.ttc', '/System/Library/Fonts/Supplemental/Arial.ttf'):
        try: return ImageFont.truetype(p, sz)
        except Exception: pass
    return ImageFont.load_default()
def lines(path, series, title='', xlabel='', ylabel='', logx=False, ylim=None, xlim=None, marks=(), size=(1300, 480)):
    """series: list of (label, x, y). marks: list of (x, text)."""
    W, H = size; L, R, T, B = 70, 20, 34, 46
    im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im); f = _font(); fb = _font(15)
    xs = np.concatenate([np.asarray(s[1], float) for s in series]); ys = np.concatenate([np.asarray(s[2], float) for s in series])
    ys = ys[np.isfinite(ys)]
    x0, x1 = xlim if xlim else (xs.min(), xs.max()); y0, y1 = ylim if ylim else (ys.min(), ys.max())
    if y1 - y0 < 1e-9: y1 = y0 + 1
    tx = (lambda x: np.log10(np.maximum(x, 1e-9))) if logx else (lambda x: np.asarray(x, float))
    a0, a1 = float(tx(x0)), float(tx(x1))
    X = lambda x: L + (tx(x) - a0) / (a1 - a0) * (W - L - R); Y = lambda y: T + (1 - (np.asarray(y, float) - y0) / (y1 - y0)) * (H - T - B)
    d.rectangle([L, T, W - R, H - B], outline=(0, 0, 0))
    for k in range(6):
        yv = y0 + (y1 - y0) * k / 5; yy = float(Y(yv)); d.line([L, yy, W - R, yy], fill=(225, 225, 225)); d.text((6, yy - 7), '%.4g' % yv, fill=(0, 0, 0), font=f)
    if logx: ticks = [t for t in (20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 0.5, 1, 2, 5, 10) if x0 <= t <= x1]
    else: ticks = list(np.linspace(x0, x1, 11))
    for t in ticks:
        xx = float(X(t)); d.line([xx, T, xx, H - B], fill=(225, 225, 225)); d.text((xx - 14, H - B + 4), '%.4g' % t, fill=(0, 0, 0), font=f)
    for i, (lab, x, y) in enumerate(series):
        x = np.asarray(x, float); y = np.asarray(y, float); ok = np.isfinite(y) & (x >= x0) & (x <= x1)
        pts = list(zip(X(x[ok]).tolist(), np.clip(Y(y[ok]), T, H - B).tolist()))
        if len(pts) > 1: d.line(pts, fill=COL[i % len(COL)], width=2)
        d.text((L + 10 + 260 * i, T + 4), lab, fill=COL[i % len(COL)], font=f)
    for i, (mx, txt) in enumerate(marks):
        if x0 <= mx <= x1:
            xx = float(X(mx)); d.line([xx, T, xx, H - B], fill=(200, 0, 0)); d.text((xx + 3, T + 22 + 14 * (i % 8)), txt, fill=(160, 0, 0), font=f)
    d.text((L, 8), title, fill=(0, 0, 0), font=fb); d.text((W // 2 - 40, H - 20), xlabel, fill=(0, 0, 0), font=f); d.text((4, 8), ylabel, fill=(90, 90, 90), font=f)
    im.save(path)

def spec(path, x, sr=48000, t0=0.0, fmin=40.0, fmax=12000.0, title='', size=(1400, 620), dyn=75.0):
    """log-frequency spectrogram of mono x."""
    from scipy import signal as ss
    W, H = size; L, R, T, B = 60, 10, 28, 30
    f, t, Z = ss.stft(x, sr, nperseg=4096, noverlap=4096 - 480); S = 20 * np.log10(np.abs(Z) + 1e-9)
    fy = fmin * (fmax / fmin) ** (np.arange(H - T - B)[::-1] / (H - T - B - 1)); fi = np.clip(np.searchsorted(f, fy), 0, len(f) - 1)
    ti = np.clip((np.arange(W - L - R) / (W - L - R) * len(t)).astype(int), 0, len(t) - 1)
    I = S[fi][:, ti]; I = np.clip((I - (S.max() - dyn)) / dyn, 0, 1)
    rgb = np.stack([np.clip(I * 3 - 1, 0, 1), np.clip(I * 3 - 2, 0, 1) * .9 + I * .1, np.clip(I * 3, 0, 1) * (1 - I) + I * .2], axis=2)
    im = Image.new('RGB', (W, H), 'white'); im.paste(Image.fromarray((rgb * 255).astype(np.uint8)), (L, T)); d = ImageDraw.Draw(im); fn = _font()
    for fv in (50, 100, 200, 500, 1000, 2000, 5000, 10000):
        if fmin <= fv <= fmax:
            yy = T + (1 - np.log(fv / fmin) / np.log(fmax / fmin)) * (H - T - B); d.text((4, yy - 7), '%d' % fv, fill=(0, 0, 0), font=fn); d.line([L - 4, yy, L, yy], fill=(0, 0, 0))
    dur = len(x) / sr
    for k in range(11):
        xx = L + k / 10 * (W - L - R); d.text((xx - 10, H - B + 4), '%.1f' % (t0 + dur * k / 10), fill=(0, 0, 0), font=fn)
    d.text((L, 6), title, fill=(0, 0, 0), font=_font(15)); im.save(path)
