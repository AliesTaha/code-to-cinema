#!/usr/bin/env python3
# qc.py: look at every rendered frame of the film without watching it.
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/qc.py [frames=out/frames/final] [shots=out/stills/p07/v03_shots.json] [out=out/qc/final]
# For every frame on disk: mean level, share of black and of clipped pixels, change from the frame before (after a 2x2 mean, so grain counts little).
# Reports: missing frames; frames that are black inside a shot; frames identical to the one before; single-frame jumps (a frame that differs
# from both neighbours much more than they differ from each other: a glitch or a flash); the cut list as found against the shot list.
# Writes <out>/levels.png (level and change against time, shots marked), <out>/report.txt, and <out>/strip_NN.png contact sheets (one frame every
# half second, 8 across) so the whole film can be read in a few pictures.
import sys, os, json, glob, math
import numpy as np
from PIL import Image, ImageDraw

frames = sys.argv[1] if len(sys.argv) > 1 else 'out/frames/final'
shots_file = sys.argv[2] if len(sys.argv) > 2 else 'out/stills/p07/v03_shots.json'
out = sys.argv[3] if len(sys.argv) > 3 else 'out/qc/final'
FPS = 24
os.makedirs(out, exist_ok=True)
S = json.load(open(shots_file)); shots = S['shots']; N = int(round(S['d'] * FPS))
cuts = sorted({int(math.ceil(a * FPS - 1e-6)) for n, a, b, s in shots} | {N})      # the first frame whose time is inside the shot
def shot_of(f):
    t = f / FPS
    for n, a, b, s in shots:
        if a - 1e-6 <= t < b - 1e-6: return n
    return '?'

have = {int(os.path.basename(p)[1:7]): p for p in glob.glob(os.path.join(frames, 'f*.jpg'))}
missing = [f for f in range(N) if f not in have]
lev = np.full(N, np.nan); blk = np.full(N, np.nan); clip = np.full(N, np.nan); dif = np.full(N, np.nan)
prev = None; prev_f = None; thumbs = {}
for f in range(N):
    if f not in have: prev = None; continue
    try: im = Image.open(have[f]).convert('RGB')
    except Exception as e: print('unreadable', have[f], e); prev = None; continue
    if f % 12 == 0: thumbs[f] = im.resize((480, 270), Image.BILINEAR)
    a = np.asarray(im.reduce(2), np.float32); y = a @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    lev[f] = y.mean(); blk[f] = (y < 6).mean(); clip[f] = (y > 250).mean()
    if prev is not None and prev_f == f - 1: dif[f] = np.abs(y - prev).mean()
    prev = y; prev_f = f

rep = []
rep.append(f'frames on disk {len(have)} of {N}; missing {len(missing)}' + (f' (first {missing[:8]})' if missing else ''))
# black frames inside shots (fades at the film's ends and at the vault are expected)
black = [f for f in range(N) if lev[f] == lev[f] and lev[f] < 1.5]
def runs(xs):
    r = [];
    for x in xs:
        if r and x == r[-1][1] + 1: r[-1][1] = x
        else: r.append([x, x])
    return r
rep.append('black frames (level under 1.5): ' + (', '.join(f'{a}-{b} ({a / FPS:.2f}-{b / FPS:.2f} s, {shot_of(a)})' for a, b in runs(black)) or 'none'))
same = [f for f in range(1, N) if dif[f] == dif[f] and dif[f] < 0.02 and lev[f] > 3]
rep.append('frames identical to the one before, not black: ' + (', '.join(f'{a}-{b} ({a / FPS:.2f} s, {shot_of(a)})' for a, b in runs(same)) or 'none'))
# single-frame jumps: d(f) and d(f+1) both large against the local median, away from cuts
jumps = []
for f in range(2, N - 2):
    if f in cuts or f + 1 in cuts or any(dif[k] != dif[k] for k in (f - 1, f, f + 1, f + 2)): continue
    loc = [dif[k] for k in range(max(1, f - 8), min(N, f + 10)) if dif[k] == dif[k] and k not in (f, f + 1) and k not in cuts]
    if len(loc) < 6: continue
    m = float(np.median(loc))
    if dif[f] > 3 * m + 1.5 and dif[f + 1] > 3 * m + 1.5: jumps.append((f, dif[f], dif[f + 1], m))
rep.append('single-frame jumps (a frame unlike both neighbours): ' + (', '.join(f'{f} ({f / FPS:.2f} s, {shot_of(f)}: {a:.1f}/{b:.1f} against {m:.1f})' for f, a, b, m in jumps) or 'none'))
# level steps inside a shot: mean level changing by more than 12 % of itself (and 2 levels) from one frame to the next
steps = [f for f in range(1, N) if f not in cuts and lev[f] == lev[f] and lev[f - 1] == lev[f - 1] and abs(lev[f] - lev[f - 1]) > max(2.0, 0.12 * max(lev[f], lev[f - 1]))]
rep.append('level steps inside a shot (more than 12 % in one frame): ' + (', '.join(f'{a}-{b} ({a / FPS:.2f} s, {shot_of(a)}, {lev[a - 1]:.1f} to {lev[b]:.1f})' for a, b in runs(steps)) or 'none'))
# cuts as found: the largest changes should sit exactly on the shot list
big = [f for f in range(1, N) if dif[f] == dif[f] and dif[f] > 14]
off = [f for f in big if f not in cuts]
rep.append(f'large changes (over 14): {len(big)}, of which not on a listed cut: ' + (', '.join(f'{f} ({f / FPS:.2f} s, {shot_of(f)}, {dif[f]:.1f})' for f in off) or 'none'))
quiet = [c for c in cuts[1:-1] if dif[c] == dif[c] and dif[c] < 3]
rep.append('listed cuts with almost no change: ' + (', '.join(f'{c} ({c / FPS:.2f} s, into {shot_of(c)}, {dif[c]:.1f})' for c in quiet) or 'none'))
rep.append('')
rep.append('per shot: frames, mean level, darkest and brightest frame, mean change, share of clipped pixels (max)')
for n, a, b, s in shots:
    r = range(int(math.ceil(a * FPS - 1e-6)), int(math.ceil(b * FPS - 1e-6))); L = [lev[f] for f in r if lev[f] == lev[f]]; D = [dif[f] for f in r if dif[f] == dif[f] and f not in cuts]; C = [clip[f] for f in r if clip[f] == clip[f]]
    if not L: rep.append(f'  {n:18s} not rendered'); continue
    rep.append(f'  {n:18s} {len(L):4d}/{len(r):4d}  level {np.mean(L):6.1f}  ({min(L):5.1f} .. {max(L):5.1f})  change {np.mean(D) if D else 0:5.2f}  clipped {100 * max(C):5.2f} %')
open(os.path.join(out, 'report.txt'), 'w').write('\n'.join(rep) + '\n'); print('\n'.join(rep))

# levels plot
W, H = 2400, 520; im = Image.new('RGB', (W, H), (14, 14, 18)); d = ImageDraw.Draw(im); x = lambda f: 40 + (W - 60) * f / N
for i, (n, a, b, s) in enumerate(shots):
    xa = x(a * FPS); d.line([(xa, 20), (xa, H - 20)], fill=(60, 60, 70)); d.text((xa + 2, 22 + 11 * (i % 3)), n[:14], fill=(150, 150, 160))
for arr, col, sc, base in [(lev, (240, 200, 90), 2.2, H - 30), (dif, (110, 190, 255), 6.0, H - 30)]:
    pts = [(x(f), base - min(arr[f] * sc, H - 80)) for f in range(N) if arr[f] == arr[f]]
    if len(pts) > 1: d.line(pts, fill=col, width=1)
d.text((44, H - 16), 'yellow: mean level (x2.2)   blue: change from the frame before (x6)', fill=(200, 200, 200)); im.save(os.path.join(out, 'levels.png'))

# contact strips: every 12th frame, 8 across, 9 rows a sheet
keys = sorted(thumbs); per = 72
for k in range(0, len(keys), per):
    part = keys[k:k + per]; rows = math.ceil(len(part) / 8); sh = Image.new('RGB', (8 * 480, rows * 270), (0, 0, 0)); dr = ImageDraw.Draw(sh)
    for i, f in enumerate(part):
        sh.paste(thumbs[f], ((i % 8) * 480, (i // 8) * 270)); dr.rectangle([(i % 8) * 480, (i // 8) * 270, (i % 8) * 480 + 118, (i // 8) * 270 + 15], fill=(0, 0, 0)); dr.text(((i % 8) * 480 + 4, (i // 8) * 270 + 2), f'{f / FPS:6.1f} s  {shot_of(f)[:10]}', fill=(255, 255, 255))
    sh.save(os.path.join(out, f'strip_{k // per:02d}.png'))
print('wrote', out)
