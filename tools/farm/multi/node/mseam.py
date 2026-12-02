#!/usr/bin/env python3
"""mseam.py: runs ON THE HEAD after a film render: is there a seam where two nodes (or two browsers) meet? 29 Nov 2026 (lab/v11/farm/multi/README.md).

  mseam.py --plan <plan.json> --state <run dir> --view <view> --tag <tag> --out <dir> [--strips 6] [--jobs 64]

For every pair of consecutive film frames inside one shot it measures how much the picture changes from one frame to the next, two ways:
  fine    the mean absolute difference of the two frames, in levels of 255 (dominated by the film's grain and the sampling noise, which are new in every frame);
  coarse  the same after each frame is averaged over blocks of 16x16 pixels (grain and noise average away: what is left is the picture really changing, by
          motion, or by a step in brightness or in a reflection over an area).
A pair is a BORDER when its two frames were rendered by different nodes (or, second class, by different browsers of one node), read from the store's manifest.
A seam would show as a border pair that changes more than the pairs around it do. So for every pair the script takes the ratio of its change to the mean
change of the two pairs before and the two after it (1.0 = like its neighbours), and compares the ratios of the borders with the ratios of all other pairs.
Writes <out>/seam.json (every pair, the two distributions) and strips of the six frames across the worst borders (three frames from each side).
"""
import argparse, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import multiprocessing


def load(p):
    from PIL import Image
    import numpy as np
    return np.asarray(Image.open(p).convert('RGB'), np.float32)


def pair(job):
    import numpy as np
    n, pa, pb = job
    try: a, b = load(pa), load(pb)
    except Exception: return n, None, None, None
    fine = float(np.abs(a - b).mean()); h, w = a.shape[:2]; H, W = h // 16 * 16, w // 16 * 16
    blk = lambda x: x[:H, :W].reshape(H // 16, 16, W // 16, 16, 3).mean(axis=(1, 3))
    d = blk(a) - blk(b); return n, fine, float(np.abs(d).mean()), float(d.mean())


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--plan', required=True); ap.add_argument('--state', required=True); ap.add_argument('--view', required=True); ap.add_argument('--tag', required=True)
    ap.add_argument('--out', required=True); ap.add_argument('--strips', type=int, default=6); ap.add_argument('--jobs', type=int, default=64); ap.add_argument('--also', default='')
    a = ap.parse_args(); plan = json.load(open(a.plan)); os.makedirs(a.out, exist_ok=True)
    try: multiprocessing.set_start_method('fork', force=True)
    except Exception: pass
    import numpy as np
    from PIL import Image, ImageDraw
    who = {}
    for l in open(os.path.join(a.state, 'manifest.jsonl')):
        try: o = json.loads(l)
        except Exception: continue
        if o.get('k') == 'p': who[o['f']] = (str(o.get('node')), o.get('w'), o.get('sess'), o.get('piece'))
    film = plan['film']; pages = dict(zip(film, plan['film_pages'])); FI = os.path.join(a.view, 'out/frames', f'final_{a.tag}'); fp = lambda n: os.path.join(FI, f'f{n:06d}.jpg')
    shot_of = {}
    for name, fa, fb, spp, pa, pb, i in plan['film_shots']:
        for n in range(int(round(fa * 24)), int(round(fb * 24))): shot_of[n] = name
    sel = set(film); jobs = [(n, fp(n), fp(n + 1)) for n in film if n + 1 in sel and shot_of.get(n) == shot_of.get(n + 1) and len(pages[n]) == 1 and len(pages[n + 1]) == 1]
    with ProcessPoolExecutor(max_workers=a.jobs) as ex: res = {n: (f, c, s) for n, f, c, s in ex.map(pair, jobs, chunksize=8) if f is not None}
    rows = []
    for n in sorted(res):
        nb = [res[k] for k in (n - 2, n - 1, n + 1, n + 2) if k in res and shot_of.get(k) == shot_of.get(n) and shot_of.get(k + 1) == shot_of.get(n)]
        if len(nb) < 3: continue      # too near a cut to have neighbours
        A, B = who.get(pages[n][0]), who.get(pages[n + 1][0])
        if not A or not B: continue
        kind = 'node' if A[0] != B[0] else 'browser' if A[1] != B[1] else 'piece' if A[3] != B[3] else 'inside'
        f, c, s = res[n]; mf = sum(x[0] for x in nb) / len(nb); mc = sum(x[1] for x in nb) / len(nb)
        rows.append({'n': n, 'shot': shot_of[n], 'kind': kind, 'a': A[1], 'b': B[1], 'fine': round(f, 4), 'coarse': round(c, 4), 'signed': round(s, 4), 'fine_ratio': round(f / max(mf, 1e-6), 4), 'coarse_ratio': round(c / max(mc, 1e-6), 4), 'coarse_excess': round(c - mc, 4)})
    def dist(xs):
        xs = sorted(xs)
        if not xs: return None
        q = lambda p: xs[min(len(xs) - 1, int(p * len(xs)))]
        return {'n': len(xs), 'median': round(q(.5), 3), 'p90': round(q(.9), 3), 'p99': round(q(.99), 3), 'max': round(xs[-1], 3), 'mean': round(sum(xs) / len(xs), 3)}
    S = {'tag': a.tag, 'pairs': len(rows), 'by_kind': {}}
    for k in ('node', 'browser', 'piece', 'inside'):
        R = [r for r in rows if r['kind'] == k]
        S['by_kind'][k] = {'pairs': len(R), 'fine_ratio': dist([r['fine_ratio'] for r in R]), 'coarse_ratio': dist([r['coarse_ratio'] for r in R]), 'coarse_excess_levels': dist([r['coarse_excess'] for r in R]), 'coarse_levels': dist([r['coarse'] for r in R])}
    borders = sorted([r for r in rows if r['kind'] in ('node', 'browser')], key=lambda r: -r['coarse_excess'])
    S['worst_borders'] = borders[:20]; S['rows'] = rows
    # strips: the six frames across a border, three from each side, each with who rendered it; under them the difference of each neighbouring pair x 8
    want = borders[:a.strips] + [r for r in rows if a.also and str(r['n']) in a.also.split(',')]
    for r in want:
        n = r['n']; ns = [k for k in range(n - 2, n + 4) if k in sel]; ims = [Image.open(fp(k)).convert('RGB') for k in ns]; W, H = ims[0].size; sc = 640 / W; w, h = 640, int(H * sc)
        sheet = Image.new('RGB', (w * len(ns), h * 2 + 44), (16, 16, 16)); d = ImageDraw.Draw(sheet)
        for i, (k, im) in enumerate(zip(ns, ims)):
            sheet.paste(im.resize((w, h), Image.LANCZOS), (i * w, 22)); wk = who.get(pages[k][0], ('?', '?'))[1]
            d.text((i * w + 6, 4), f'film frame {k}   rendered by {wk}', fill=(255, 220, 120) if k in (n, n + 1) else (200, 200, 200))
            if i + 1 < len(ims):
                df = np.abs(np.asarray(im, np.float32) - np.asarray(ims[i + 1], np.float32)) * 8; di = Image.fromarray(np.clip(df, 0, 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)
                sheet.paste(di, (i * w + w // 2, h + 44)); rr = res.get(k)
                d.text((i * w + w // 2 + 6, h + 26), f'|{k} - {k + 1}| x 8    fine {rr[0]:.2f}  coarse {rr[1]:.3f}' + ('   <- THE BORDER' if k == n else ''), fill=(255, 220, 120) if k == n else (200, 200, 200))
        sheet.save(os.path.join(a.out, f"seam_{a.tag}_f{n:06d}_{r['shot']}_{r['kind']}.jpg"), quality=90)
    json.dump(S, open(os.path.join(a.out, f'seam_{a.tag}.json'), 'w'))
    for k, v in S['by_kind'].items(): print(k, json.dumps(v))
    print('worst borders:', json.dumps([{x: r[x] for x in ('n', 'shot', 'kind', 'a', 'b', 'fine', 'coarse', 'coarse_ratio', 'coarse_excess')} for r in borders[:8]]))


if __name__ == '__main__':
    main()
