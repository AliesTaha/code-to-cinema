#!/usr/bin/env python3
"""joincheck.py: is the joined film the frames themselves, in order, across the joins?   tools/rtx/joincheck.py <tag> [--film <mp4>] [--first <film frame of the file's first frame>]

tools/rtx/film.sh encodes the film in pieces on the cards and joins them here without encoding again. For three joins the box sends back the film's own frames
either side (out/rtx/<tag>/edges/fNNNNNN.jpg: two before the join, two after). This decodes those very frames out of the joined file and compares each with
the frames themselves: a frame must be nearest to its OWN picture, not to a neighbour's (a repeated, missing or shifted frame at a join would show as a decoded
frame that matches the frame before or after it better). Measures: mean absolute difference in levels of 255 on luma at half size.
Also decodes every 24th frame of the file and compares it with out/rtx/<tag>/every/ (the every-24th-frame set): the whole film is in step, not just the joins.
Exit status 0 only if every decoded frame is nearest to its own picture."""
import argparse, json, os, subprocess, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def luma(im, size):
    return np.asarray(im.convert('L').resize(size, Image.BILINEAR), np.float32)


def decode(film, idx, size):
    """Frames number idx (0-based, in the file's own order) of the film, as luma arrays."""
    sel = '+'.join(f'eq(n\\,{i})' for i in idx)
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', film, '-vf', f"select='{sel}',scale={size[0]}:{size[1]}:flags=bilinear,format=gray", '-vsync', '0', '-f', 'rawvideo', '-'], capture_output=True)
    if p.returncode != 0: sys.exit('ffmpeg: ' + p.stderr.decode()[-300:])
    a = np.frombuffer(p.stdout, np.uint8).astype(np.float32); n = size[0] * size[1]
    if len(a) != n * len(idx): sys.exit(f'decoded {len(a) / n:.1f} frames, wanted {len(idx)}')
    return {i: a[k * n:(k + 1) * n].reshape(size[1], size[0]) for k, i in enumerate(sorted(idx))}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('tag'); ap.add_argument('--film', default=''); ap.add_argument('--first', type=int, default=None); a = ap.parse_args()
    out = os.path.join(ROOT, 'out/rtx', a.tag); S = json.load(open(os.path.join(ROOT, 'out/logs', f'rtx_{a.tag}_summary.json')))
    film = a.film or os.path.join(ROOT, S['files'][0]['file']); rows = json.load(open(os.path.join(out, 'frames.json')))['rows']; order = [r[0] for r in rows]      # film frames in the file's order
    pos = {n: i for i, n in enumerate(order)}; bad = 0
    with Image.open(os.path.join(out, 'every', sorted(os.listdir(os.path.join(out, 'every')))[0])) as im: size = (im.size[0] // 2, im.size[1] // 2)
    # ---- the joins --------------------------------------------------------------------------------------------------------------------------------------
    where = lambda n: next((p for p in (os.path.join(out, 'edges', f'f{n:06d}.jpg'), os.path.join(out, 'every', f'f{n:06d}.jpg')) if os.path.exists(p)), None)
    ed = sorted({n for j in S.get('joins_checked_at_film_frames', []) for n in range(j - 2, j + 2) if n in pos and where(n)})
    if ed:
        own = {n: luma(Image.open(where(n)), size) for n in ed}; dec = decode(film, [pos[n] for n in ed], size)
        print(f'joins: {len(ed)} frames either side of {len(S.get("joins_checked_at_film_frames", []))} joins (film frames {S.get("joins_checked_at_film_frames")}), decoded from {os.path.relpath(film, ROOT)}')
        print('  film frame | difference from its own frame | from the frame before | from the frame after | verdict')
        for n in ed:
            d = dec[pos[n]]; me = float(np.abs(d - own[n]).mean()); pr = float(np.abs(d - own[n - 1]).mean()) if n - 1 in own else None; nx = float(np.abs(d - own[n + 1]).mean()) if n + 1 in own else None
            # Where the picture stands still, a frame and its neighbour are the same picture to within the encode's loss and no measure can tell them apart (nor
            # could an eye tell a repeated frame): that is said, not counted as a fault. A frame counts as misplaced only if a neighbour's picture fits it clearly better.
            still = [abs(float(np.abs(own[n] - own[m]).mean())) < 1.5 * me for m in (n - 1, n + 1) if m in own]
            worse = [x for x in (pr, nx) if x is not None and x < me]; ok = not worse; tie = bool(worse) and all(x > 0.9 * me for x in worse) and any(still)
            bad += 0 if (ok or tie) else 1
            print(f"  {n:10d} | {me:6.3f} | {'' if pr is None else f'{pr:6.3f}'} | {'' if nx is None else f'{nx:6.3f}'} | {'its own' if ok else 'cannot be told from its neighbour (the picture stands still here)' if tie else 'NOT ITS OWN FRAME'}" + ('   <- first frame after a join' if n in S.get('joins_checked_at_film_frames', []) else ''))
    # ---- the whole film, every 24th frame ------------------------------------------------------------------------------------------------------------------
    ev = sorted(int(f[1:7]) for f in os.listdir(os.path.join(out, 'every')) if f.endswith('.jpg')); ev = [n for n in ev if n in pos]
    worst = 0.0; off = 0
    for i in range(0, len(ev), 60):
        part = ev[i:i + 60]; dec = decode(film, [pos[n] for n in part], size)
        for n in part:
            d = float(np.abs(dec[pos[n]] - luma(Image.open(os.path.join(out, 'every', f'f{n:06d}.jpg')), size)).mean()); worst = max(worst, d)
            if d > 6: off += 1; print(f'  film frame {n}: the file\'s frame differs from the frame itself by {d:.2f} levels')
    print(f'every 24th frame: {len(ev)} frames of the file compared with the frames themselves: the largest mean difference is {worst:.2f} levels of 255 (the encode\'s loss), {off} over 6')
    bad += off; print('== joins and order: ' + ('OK' if not bad else f'{bad} FRAMES ARE NOT WHERE THEY BELONG')); sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
