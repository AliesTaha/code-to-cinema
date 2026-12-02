#!/usr/bin/env python3
"""cmp.py: the same frames from two places, measured and laid side by side.   tools/rtx/cmp.py <dir A> <dir B> [--name x] [--sheets N] [--strip a,b]

Pairs the files of the two folders by name (after an optional prefix is taken off each: --strip "s_,box_") and measures every pair with tools/farm/compare.py's
own measure(): mean absolute difference (levels of 255), the largest difference, the share of pixels more than 8 levels apart, the share of 8x8 blocks whose
average differs by more than 4 levels, B minus A. Says how many pairs are the same BYTES and how many the same PIXELS.
--sheets N: for the N pairs that differ most, lab/v11/rtx/farm/sheets/<name>_<file>.jpg: A | B | difference x8 at half size, and under it a 100 % crop of the
place that differs most. The table is printed and written to lab/v11/rtx/farm/work/cmp_<name>.json."""
import argparse, hashlib, json, os, sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'tools/farm'))
from compare import measure

ap = argparse.ArgumentParser(); ap.add_argument('a'); ap.add_argument('b'); ap.add_argument('--name', default='cmp'); ap.add_argument('--sheets', type=int, default=0); ap.add_argument('--strip', default=','); a = ap.parse_args()
sa, sb = (a.strip.split(',') + [''])[:2]
key = lambda f, s: f[len(s):] if s and f.startswith(s) else f
A = {key(f, sa): os.path.join(a.a, f) for f in os.listdir(a.a) if f.lower().endswith(('.png', '.jpg'))}; B = {key(f, sb): os.path.join(a.b, f) for f in os.listdir(a.b) if f.lower().endswith(('.png', '.jpg'))}
both = sorted(set(A) & set(B)); rows = []; same_bytes = same_px = 0
if not both: sys.exit('no file of the same name in both folders')
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
for f in both:
    r = measure((f, A[f], B[f]))
    if r[1] is None: print(f, 'UNREADABLE', r[2]); continue
    sbyte = sha(A[f]) == sha(B[f]); spx = r[2] == 0; same_bytes += sbyte; same_px += spx
    rows.append({'file': f, 'mean': round(r[1], 3), 'max': int(r[2]), 'pct_gt8': round(r[3], 3), 'pct_blocks_gt4': round(r[5], 2), 'b_minus_a': round(r[7], 3), 'same_bytes': sbyte, 'same_pixels': spx})
print(f'{len(rows)} pairs ({a.a} | {a.b}): {same_bytes} the same bytes, {same_px} the same pixels')
print('  file | mean diff | max | pixels >8 % | 8x8 blocks >4 % | B minus A')
for r in rows: print(f"  {r['file']} | {r['mean']:.3f} | {r['max']} | {r['pct_gt8']:.3f} | {r['pct_blocks_gt4']:.2f} | {r['b_minus_a']:+.3f}" + ('   (the same bytes)' if r['same_bytes'] else '   (the same pixels)' if r['same_pixels'] else ''))
m = lambda k: sum(r[k] for r in rows) / len(rows)
print(f"  all | {m('mean'):.3f} | {max(r['max'] for r in rows)} | {m('pct_gt8'):.3f} | {m('pct_blocks_gt4'):.2f} | {m('b_minus_a'):+.3f}")
os.makedirs(os.path.join(ROOT, 'lab/v11/rtx/farm/work'), exist_ok=True); json.dump(rows, open(os.path.join(ROOT, 'lab/v11/rtx/farm/work', f'cmp_{a.name}.json'), 'w'), indent=1)
if a.sheets:
    out = os.path.join(ROOT, 'lab/v11/rtx/farm/sheets'); os.makedirs(out, exist_ok=True)
    for r in sorted(rows, key=lambda r: -r['mean'])[:a.sheets]:
        x = np.asarray(Image.open(A[r['file']]).convert('RGB'), np.int16); y = np.asarray(Image.open(B[r['file']]).convert('RGB'), np.int16); d = np.abs(y - x); H, W = d.shape[:2]
        u8 = lambda z: Image.fromarray(np.clip(z, 0, 255).astype(np.uint8)); hw = (W // 2, H // 2) if W > 1400 else (W, H); cw, ch = min(W, 640), min(H, 360)
        dm = d.max(axis=2).astype(np.float64); I = np.pad(dm.cumsum(0).cumsum(1), ((1, 0), (1, 0))); bx = by = 0; bv = -1
        for yy in range(0, H - ch + 1, 40):
            for xx in range(0, W - cw + 1, 40):
                v = I[yy + ch, xx + cw] - I[yy, xx + cw] - I[yy + ch, xx] + I[yy, xx]
                if v > bv: bv, bx, by = v, xx, yy
        S = Image.new('RGB', (3 * max(hw[0], cw) + 40, hw[1] + ch + 80), (24, 24, 24)); D = ImageDraw.Draw(S); col = max(hw[0], cw) + 10
        for k, (im, lab) in enumerate(((u8(x), 'A: ' + a.a), (u8(y), 'B: ' + a.b), (u8(d * 8), 'difference x 8'))):
            S.paste(im.resize(hw, Image.LANCZOS) if hw != (W, H) else im, (10 + k * col, 24)); D.text((10 + k * col, 6), lab[-70:], fill=(220, 220, 220))
            S.paste(im.crop((bx, by, bx + cw, by + ch)), (10 + k * col, hw[1] + 56)); D.text((10 + k * col, hw[1] + 38), f'100 % crop at {bx},{by} (where they differ most)', fill=(220, 220, 220))
        p = os.path.join(out, f"{a.name}_{os.path.splitext(r['file'])[0]}.jpg"); S.save(p, quality=92); print('  sheet', os.path.relpath(p, ROOT), f"(mean {r['mean']}, max {r['max']})")
