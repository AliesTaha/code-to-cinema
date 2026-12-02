import sys, os
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
# usage: hsheet.py out.png cols cellw dir id1 id2 ...
out, cols, cw, d = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
ids = sys.argv[5:]
ch = cw // 2
try:
    font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 13)
except Exception:
    font = ImageFont.load_default()
pad, lab = 6, 36

def aces(x):
    a, b, c, dd, e = 2.51, 0.03, 2.43, 0.59, 0.14
    return np.clip((x * (a * x + b)) / (x * (c * x + dd) + e), 0, 1)

def tonemap(hdr, key=0.18):
    lum = 0.2126 * hdr[..., 0] + 0.7152 * hdr[..., 1] + 0.0722 * hdr[..., 2]
    h = hdr.shape[0]
    # solid-angle weights for equirect
    w = np.cos((np.arange(h) + 0.5) / h * np.pi - np.pi / 2)[:, None] * np.ones_like(lum)
    logavg = np.exp(np.sum(w * np.log(lum + 1e-6)) / np.sum(w))
    mean = np.sum(w * lum) / np.sum(w)
    ex = key / max(logavg, 1e-6)
    ldr = aces(hdr * ex)
    ldr = np.where(ldr <= 0.0031308, 12.92 * ldr, 1.055 * np.power(ldr, 1 / 2.4) - 0.055)
    return (np.clip(ldr, 0, 1) * 255 + 0.5).astype(np.uint8), logavg, mean, float(lum.max()), ex

rows = (len(ids) + cols - 1) // cols
W = cols * (cw + pad) + pad
H = rows * (ch + lab + pad) + pad
im = Image.new('RGB', (W, H), (12, 12, 14))
dr = ImageDraw.Draw(im)
for n, i in enumerate(ids):
    x = pad + (n % cols) * (cw + pad)
    y = pad + (n // cols) * (ch + lab + pad)
    p = os.path.join(d, i + '.hdr')
    bgr = cv2.imread(p, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)
    if bgr is None:
        dr.text((x + 4, y + 4), 'ERR ' + i, fill=(255, 80, 80), font=font)
        continue
    rgb = bgr[..., ::-1].astype(np.float64)
    ldr, logavg, mean, mx, ex = tonemap(rgb)
    t = Image.fromarray(ldr).resize((cw, ch), Image.LANCZOS)
    im.paste(t, (x, y))
    dr.text((x + 2, y + ch + 2), i, fill=(235, 235, 235), font=font)
    dr.text((x + 2, y + ch + 18), 'mean %.4f  logavg %.4f  max %.0f  exp x%.1f' % (mean, logavg, mx, ex), fill=(150, 160, 170), font=font)
im.save(out)
print(out, im.size)
