#!/usr/bin/env python3
# proxy_strips.py: tile a low-resolution proxy of the film (stills every 1/3 s, made with `render.mjs stills --prefix <dir>/p_`) into sheets a
#   reviewer can read like a film strip, and write an index of which sheet and which file shows which second.
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/proxy_strips.py [proxy=out/proxy/v03] [shots=versions/v03/shots.json] [out=out/proxy/v03_strips]
# Each sheet: 6 columns x 6 rows = 36 stills = 12 s of film, cells 640 x 360, labelled with the time and the shot's name.
import sys, os, json, glob, re
from PIL import Image, ImageDraw

proxy = sys.argv[1] if len(sys.argv) > 1 else 'out/proxy/v03'
shots = json.load(open(sys.argv[2] if len(sys.argv) > 2 else 'versions/v03/shots.json'))['shots']
out = sys.argv[3] if len(sys.argv) > 3 else 'out/proxy/v03_strips'
os.makedirs(out, exist_ok=True)
def shot_of(t):
    for n, a, b, s in shots:
        if a - 1e-6 <= t < b - 1e-6: return n
    return '?'
files = sorted((float(re.search(r't(\d+\.\d+)\.png$', f).group(1)), f) for f in glob.glob(os.path.join(proxy, 'p_t*.png')))
C, R, W, H = 6, 6, 640, 360; per = C * R; index = []
for k in range(0, len(files), per):
    part = files[k:k + per]; rows = (len(part) + C - 1) // C; sh = Image.new('RGB', (C * W, rows * H), (0, 0, 0)); d = ImageDraw.Draw(sh)
    for i, (t, f) in enumerate(part):
        x, y = (i % C) * W, (i // C) * H; sh.paste(Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS), (x, y))
        lab = f'{t:6.2f} s  {shot_of(t)}'; d.rectangle([x, y, x + 8 + 7 * len(lab), y + 16], fill=(0, 0, 0)); d.text((x + 4, y + 2), lab, fill=(255, 255, 255))
    name = f'strip_{k // per:02d}.png'; sh.save(os.path.join(out, name)); index.append(f'{name}: {part[0][0]:.2f} s to {part[-1][0]:.2f} s  (shots: {", ".join(dict.fromkeys(shot_of(t) for t, f in part))})')
with open(os.path.join(out, 'INDEX.txt'), 'w') as fh:
    fh.write('Proxy of the film: one still every 1/3 s, 960 x 540, 8 samples (noisier than the final; judge content, not grain).\n')
    fh.write(f'Single stills: {proxy}/p_tSSSS.SS.png (time in seconds, e.g. p_t0058.33.png).\n\nSheets (6 x 6 stills, 12 s each, read left to right, top to bottom):\n' + '\n'.join(index) + '\n\nShots (name, start s, end s):\n' + '\n'.join(f'  {n:18s} {a:7.2f} {b:7.2f}' for n, a, b, s in shots) + '\n')
print('wrote', len(index), 'sheets to', out)
