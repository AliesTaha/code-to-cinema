#!/usr/bin/env python
"""par_tile2.py (v11 par2): the three BANDS of the film, tiled one way everywhere. Used by par_bands2.sh.

  par_tile2.py tile  <plates dir> <out dir> <K frames> <P first page frame of the top band> [--open N] [--gap G] [--line L]
  par_tile2.py check <tiles dir> <K> [--gap G] [--open N]     every frame: the dividers' rows, the three bands' light, the frame each band cuts on

THE LAYOUT (one for every band shot; at 1920 x 1080: bands at rows 0-355, 362-717, 724-1079, dividers at rows 356-361 and 718-723):
  three bands of EQUAL height hb = (H - 2 g) / 3, each the rows of its plate round the plate's own middle line (so what a camera sets on the frame's middle line is on
  its band's middle line, in all three), two dividers of g rows (6 at 1080, 12 at 2160) of black. (tools/v10.py _tile(rows) made bands of 356, 352 and 356 rows, the
  middle one's picture 2 rows off its middle line.)
  --line L (0..255, default 0): a hairline of that grey on the middle third of each divider (the glass's thin white rule). Default none: black, as the three columns.
THE OPENING (--open N, default 0 here AND in tools/par_bands4.sh since par3: review25 B8 read it as a fault at 8 frames; ask for it with PAR_OPEN=12 or more): the first N frames of a stretch, the middle band OPENS from the frame's middle
  line between the other two, which begin as the two halves of the screen: every band's picture stays on its own band's middle line all the way, so three pairs of
  eyes come apart from one place. Eased in and out (par3; it was eased out); frame N on is the layout above. It takes no frame from anything: the stretch is as long as it was.
"""
import os, sys


def layout(H, gap=None):
    g = gap if gap else max(3, round(H / 180))
    while (H - 2 * g) % 3: g += 1
    hb = (H - 2 * g) // 3
    return g, hb


def spans(H, g, hb, u):
    """[(y0 on screen, height)] for top, middle, bottom, and the dividers [(y0, height)], at opening u (1 = open)."""
    if u >= 1: return [(0, hb), (hb + g, hb), (2 * (hb + g), hb)], [(hb, g), (2 * hb + g, g)]
    hm = int(round(hb * u)); hm -= hm % 2
    if hm <= 0: a = H // 2 - g // 2; return [(0, a), (0, 0), (a + g, H - a - g)], [(a, g)]
    m0 = H // 2 - hm // 2; return [(0, m0 - g), (m0, hm), (m0 + hm + g, H - (m0 + hm + g))], [(m0 - g, g), (m0 + hm, g)]


def tile(srcs, out, u=1.0, gap=None, line=0):
    from PIL import Image
    ims = [Image.open(p).convert('RGB') for p in srcs]; W, H = ims[0].size; g, hb = layout(H, gap); im = Image.new('RGB', (W, H), (0, 0, 0))
    S, D = spans(H, g, hb, u)
    for src, (y, h) in zip(ims, S):
        if h > 0: c0 = (H - h) // 2; im.paste(src.crop((0, c0, W, c0 + h)), (0, y))
    if line:
        t = max(1, g // 3)
        for (y, h) in D: im.paste((line, line, line), (0, y + (h - t) // 2, W, y + (h - t) // 2 + t))
    im.save(out + '.part', 'JPEG', quality=97, subsampling=2); os.replace(out + '.part', out)


def ease(k, n): x = (k + 1) / (n + 1); return x * x * (3 - 2 * x)      # v11 par3: (was 1 - (1 - x) ** 3: nine tenths open in four frames: it read as a jump, review25 B8) in and out, even: a move, N frames long


def main():
    a = sys.argv[1:]; opt = lambda k, d: (type(d)(a[a.index(k) + 1]) if k in a else d)
    if a[0] == 'tile':
        D, O, K, P = a[1], a[2], int(a[3]), int(a[4]); n_open, gap, line = opt('--open', 0), opt('--gap', 0), opt('--line', 0); os.makedirs(O, exist_ok=True); n = 0
        for k in range(K):
            ps = [f'{D}/f{b + k:06d}.jpg' for b in (P, P + 240, P + 480)]
            if all(os.path.exists(p) for p in ps): tile(ps, f'{O}/b{k:03d}.jpg', ease(k, n_open) if k < n_open else 1.0, gap or None, line); n += 1
        print(n, 'of', K, 'tiled'); sys.exit(0 if n == K else 3)
    if a[0] == 'check':
        import numpy as np; from PIL import Image
        O, K = a[1], int(a[2]); gap, n_open = opt('--gap', 0), opt('--open', 0); bad = []; means = []; prev = None; jumps = [[], [], []]
        for k in range(K):
            A = np.asarray(Image.open(f'{O}/b{k:03d}.jpg').convert('L')).astype(np.float32); H = A.shape[0]; g, hb = layout(H, gap or None)
            S, D = spans(H, g, hb, ease(k, n_open) if k < n_open else 1.0)
            for (y, h) in D:
                m = float(A[y + 1:y + h - 1].max()) if h > 2 else 0.0      # (the JPEG rings one row into a divider)
                if m > 24: bad.append(f'frame {k}: divider at row {y} is lit ({m:.0f})')
            bands = [A[y + 2:y + h - 2] for (y, h) in S]; means.append([float(b.mean()) if b.size else 0.0 for b in bands])
            if k >= n_open:
                if prev is not None:
                    for i in range(3): jumps[i].append((float(np.abs(bands[i] - prev[i]).mean()), k))
                prev = bands
            else: prev = None
        # a cut: the whole band changes on ONE frame (four times what it changes on the frame before and on the frame after; a pen crossing a sheet changes it for many)
        cutf = [[k for n, (d, k) in enumerate(j) if d > 8 and d > 4 * max(j[n - 1][0] if n else 0, j[n + 1][0] if n + 1 < len(j) else 0)] for j in jumps]
        print('mean light of the bands (top, middle, bottom), every 8th frame:'); [print(f'  {k:3d}  ' + '  '.join(f'{m:6.1f}' for m in means[k])) for k in range(0, K, 8)]
        print('frames on which a band changes its whole picture (a cut):', cutf)
        # a band that cuts a frame or two before or after another one is LATE (a fault); a change in one band alone, far from any cut of the others, is its own
        # picture's (GLM 5.3's eyes go across its glass in one frame at frame 5 of the first stretch): it is listed, not refused
        allc = sorted(set(sum(cutf, [])))
        for k in allc:
            has = [k in c for c in cutf]; near = [any(abs(k - q) <= 2 and q != k for q in c) for c in cutf]
            if not all(has) and any(near): bad.append(f'a band is late at the cut near frame {k}: {cutf}')
            elif not all(has): print(f'  (frame {k}: one band alone changes its whole picture: bands {[i for i in range(3) if has[i]]}; not a cut of the three)')
        print('\n'.join(bad) if bad else f'ok: {K} frames, dividers black in every frame, the three bands cut together'); sys.exit(1 if bad else 0)


if __name__ == '__main__': main()
