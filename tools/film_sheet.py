#!/usr/bin/env python3
"""film_sheet.py: one still from the middle of every shot of the cut as the LIVE source has it, laid out in film order.
  python tools/film_sheet.py <prefix> [--w 640 --h 360 --spp 8] [--at 0.5] [--root .]
Writes out/stills/<prefix>/s_NNN_<shot>.png and out/stills/<prefix>/sheet_<k>.jpg (30 stills a sheet). Reads the cut list with tools/v10.py info."""
import argparse, os, re, subprocess, sys
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser(); ap.add_argument('prefix'); ap.add_argument('--w', type=int, default=640); ap.add_argument('--h', type=int, default=360); ap.add_argument('--spp', type=int, default=8)
ap.add_argument('--at', type=float, default=0.5); ap.add_argument('--root', default='.'); ap.add_argument('--only', default=''); ap.add_argument('--no-render', action='store_true'); a = ap.parse_args()
PY = sys.executable
out = subprocess.run([PY, 'tools/v10.py', 'info', '--root', a.root], cwd=HERE, capture_output=True, text=True).stdout
rows = []
for l in out.splitlines():
    m = re.match(r'\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+(\S+)\s+page\s+([\d.]+)-\s*([\d.]+)', l)
    if m: rows.append((float(m[1]), float(m[2]), m[4], float(m[5]), float(m[6])))
if a.only: rows = [r for r in rows if any(r[2].startswith(p) for p in a.only.split(','))]
d = os.path.join(HERE, 'out/stills', a.prefix); os.makedirs(d, exist_ok=True)
times = [round((r[3] + (r[4] - r[3]) * a.at) * 24) / 24 for r in rows]
cmd = ['node', 'tools/render.mjs', 'stills', '--times', ','.join(f'{t:.4f}' for t in times), '--prefix', os.path.join('out/stills', a.prefix, 'raw_'), '--w', str(a.w), '--h', str(a.h), '--spp', str(a.spp), '--timeout', '3600', '--q', 'k=%7B%22noTitles%22%3A1%7D']
if a.root != '.': cmd += ['--root', a.root]
R = subprocess.run(cmd if not a.no_render else ['true'], cwd=HERE, capture_output=True, text=True)
if not a.no_render: open(os.path.join(d, 'render.log'), 'w').write(R.stdout + R.stderr)
from PIL import Image, ImageDraw
W, H, cols, per = 480, 270, 6, 36
for k in range(0, len(rows), per):
    part = rows[k:k + per]; n = (len(part) + cols - 1) // cols; im = Image.new('RGB', (W * cols, (H + 18) * n), (12, 12, 12)); dr = ImageDraw.Draw(im)
    for i, r in enumerate(part):
        t = times[k + i]; x, y = (i % cols) * W, (i // cols) * (H + 18)
        f = next((c for c in (os.path.join(d, 'raw_t' + f'{v:.2f}'.zfill(7) + '.png') for v in (t, t + 0.004, t - 0.004, t + 0.006, t - 0.006)) if os.path.exists(c)), '')      # (the renderer names a still by JS toFixed(2), padded to 7)
        if f: im.paste(Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS), (x, y))
        dr.text((x + 4, y + H + 3), f'{r[0]:6.1f}s {r[2]}  ({r[1] - r[0]:.1f}s) p{t:.2f}', fill=(225, 225, 225))
    p = os.path.join(d, f'sheet_{k // per + 1}.jpg'); im.save(p, quality=86); print(p, im.size)
print(len(rows), 'shots;', 'errors in log:', (R.stdout + R.stderr).count('[page:error]'))
