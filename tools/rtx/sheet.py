#!/usr/bin/env python3
"""sheet.py: the every-24th-frame set of a film rendered by tools/rtx/film.sh, laid out in film order to be looked at.
  tools/rtx/sheet.py <tag> [--cols 6 --per 36 --w 480]      -> out/rtx/<tag>/sheets/every24_NN.jpg  (each thumbnail labelled with its film frame and second)
The frames themselves (full size, the film's own JPEGs) are in out/rtx/<tag>/every/."""
import argparse, os, sys
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ap = argparse.ArgumentParser(); ap.add_argument('tag'); ap.add_argument('--cols', type=int, default=6); ap.add_argument('--per', type=int, default=36); ap.add_argument('--w', type=int, default=480); a = ap.parse_args()
d = os.path.join(ROOT, 'out/rtx', a.tag, 'every'); out = os.path.join(ROOT, 'out/rtx', a.tag, 'sheets'); os.makedirs(out, exist_ok=True)
fr = sorted(f for f in os.listdir(d) if f.endswith('.jpg'))
if not fr: sys.exit('no frames in ' + d)
with Image.open(os.path.join(d, fr[0])) as im: W = a.w; H = round(a.w * im.size[1] / im.size[0])
for k in range(0, len(fr), a.per):
    part = fr[k:k + a.per]; rows = (len(part) + a.cols - 1) // a.cols; sheet = Image.new('RGB', (W * a.cols, (H + 16) * rows), (12, 12, 12)); dr = ImageDraw.Draw(sheet)
    for i, f in enumerate(part):
        n = int(f[1:7]); im = Image.open(os.path.join(d, f)).convert('RGB'); im.draft('RGB', (W * 2, H * 2)); x, y = (i % a.cols) * W, (i // a.cols) * (H + 16)
        sheet.paste(im.resize((W, H), Image.LANCZOS), (x, y)); dr.text((x + 4, y + H + 2), f'film frame {n}   {n / 24:.1f} s', fill=(200, 200, 200))
    p = os.path.join(out, f'every24_{k // a.per:02d}.jpg'); sheet.save(p, quality=88); print(os.path.relpath(p, ROOT))
