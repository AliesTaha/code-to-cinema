#!/usr/bin/env python3
"""diff_report.py: where do the frames of a try folder differ from the frames they will replace?
  python tools/diff_report.py <try frames dir> <reference frames dir> <shots.json> [threshold=14] [out sheet.jpg]
Per shot: the number of frames, the mean difference, the share of pixels that differ by more than the threshold on the worst frame,
and the box that holds every such pixel over the whole shot. A change that was meant to touch one place must show a box round that place
and nothing else. With an output name, a sheet is written: for three frames of each shot the new frame and its difference map (x8)."""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw
tr, ref, sj = sys.argv[1:4]; thr = int(sys.argv[4]) if len(sys.argv) > 4 else 14; out = sys.argv[5] if len(sys.argv) > 5 else None
S = json.load(open(sj)); S = S['shots'] if isinstance(S, dict) else S
names = sorted(f for f in os.listdir(tr) if f.startswith('f') and f.endswith('.jpg'))
nums = [int(f[1:7]) for f in names]
def shot_of(f):
    t = f / 24 + 1e-9      # the renderer draws frame f at f / 24 s: a frame on a cut boundary belongs to the shot that holds that instant
    for n, a, b, *_ in S:
        if a <= t < b: return n
    return '?'
groups = {}
for f in nums: groups.setdefault(shot_of(f), []).append(f)
rows = []
for n, a, b, *_ in S:
    fs = groups.get(n)
    if not fs: continue
    box = None; worst = 0; mean = 0; cnt = 0; ident = 0; picks = [fs[len(fs) // 6], fs[len(fs) // 2], fs[-1 - len(fs) // 6]]; tiles = []
    for f in fs:
        pa = f'{tr}/f{f:06d}.jpg'; pb = f'{ref}/f{f:06d}.jpg'
        if not os.path.exists(pb): continue
        if open(pa, 'rb').read() == open(pb, 'rb').read(): ident += 1; cnt += 1; continue
        A = np.asarray(Image.open(pa).convert('RGB')).astype(np.int16); B = np.asarray(Image.open(pb).convert('RGB')).astype(np.int16)
        d = np.abs(A - B).max(axis=2); mean += d.mean(); cnt += 1; m = d > thr; share = m.mean(); worst = max(worst, share)
        if m.any():
            ys, xs = np.where(m); bx = [xs.min(), ys.min(), xs.max(), ys.max()]
            box = bx if box is None else [min(box[0], bx[0]), min(box[1], bx[1]), max(box[2], bx[2]), max(box[3], bx[3])]
        if out and f in picks:
            im = Image.fromarray(A.astype(np.uint8)).resize((480, 270), Image.LANCZOS); dm = Image.fromarray(np.clip(d * 8, 0, 255).astype(np.uint8)).convert('RGB').resize((480, 270), Image.BILINEAR)
            ImageDraw.Draw(im).text((4, 2), f'{n} f{f}', fill=(255, 255, 255)); tiles.append((im, dm))
    print(f'{n:18s} frames {len(fs):4d}  identical {ident:4d}  mean diff {mean / max(cnt - ident, 1):6.3f}  worst share >{thr}: {worst * 100:6.3f} %  box {box}')
    if out and tiles: rows.append(tiles)
if out and rows:
    sh = Image.new('RGB', (480 * 6, 270 * len(rows)))
    for j, tiles in enumerate(rows):
        for i, (im, dm) in enumerate(tiles): sh.paste(im, (i * 960, j * 270)); sh.paste(dm, (i * 960 + 480, j * 270))
    sh.save(out, quality=88); print('sheet', out, sh.size)
