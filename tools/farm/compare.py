#!/usr/bin/env python3
"""compare.py: is the farm's picture the Mac's?  Every frame of two renders of the same snapshot, measured.

  tools/farm/compare.py <snapshot root> <the Mac's plates folder> <the farm's plates folder> --name farm1 [--sheets 12] [--only-frames a,b,c]

Per frame (paired by page-frame number; JPEG against JPEG, PNG against PNG, or mixed if one side has words where the other has none):
  mean     mean absolute difference over all pixels and channels, in levels of 255
  max      the largest difference of any channel of any pixel
  >8, >16  the share of pixels (%) where some channel differs by more than 8 / 16 levels
  farm minus Mac   the mean signed difference: positive = the farm's frame is brighter
  blk      the share (%) of 8x8-pixel blocks whose AVERAGE colour differs by more than 4 levels: what is left when grain and single-pixel edge noise are
           averaged away, i.e. a patch that is really brighter, darker, or somewhere else. This is the number that says whether an eye could tell.
Writes  lab/v11/farm/work/compare_<name>_frames.csv   one line per frame
        lab/v11/farm/work/compare_<name>_shots.json   per shot: frames, the mean and the worst of each measure, the worst frame
        lab/v11/farm/work/compare_<name>_table.md     the per-shot table, worst first (pasted into lab/v11/farm/COMPARE.md)
        lab/v11/farm/sheets/<name>_worst_NN.jpg       with --sheets N: the worst frame of each of the N worst shots, Mac | farm | difference x 8, full size
"""
import argparse, csv, json, math, os, sys
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FPS = 24


def load(p):
    import numpy as np; from PIL import Image
    return np.asarray(Image.open(p).convert('RGB'), np.int16)


def measure(job):
    import numpy as np
    p, a, b = job
    try: A, B = load(a), load(b)
    except Exception as e: return (p, None, str(e))
    if A.shape != B.shape: return (p, None, f'sizes differ {A.shape} {B.shape}')
    s = B - A; d = np.abs(s); m = d.max(axis=2); h, w = m.shape; hb, wb = h // 8 * 8, w // 8 * 8      # signed: the farm minus the Mac (positive = the farm is brighter)
    blk = np.abs(s[:hb, :wb].reshape(hb // 8, 8, wb // 8, 8, 3).mean(axis=(1, 3))).max(axis=2)
    mse = float((d.astype(np.float32) ** 2).mean())
    return (p, round(float(d.mean()), 4), int(d.max()), round(float((m > 8).mean() * 100), 4), round(float((m > 16).mean() * 100), 4), round(float((blk > 4).mean() * 100), 4),
            round(10 * math.log10(65025 / mse), 2) if mse > 0 else 99.0, round(float(s.mean()), 4))


def plate(d, f):
    for e in ('jpg', 'png'):
        p = os.path.join(d, f'f{f:06d}.{e}')
        if os.path.exists(p): return p
    return None


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('root'); ap.add_argument('mac'); ap.add_argument('farm'); ap.add_argument('--name', default='farm1'); ap.add_argument('--sheets', type=int, default=0)
    ap.add_argument('--only-frames', default=''); ap.add_argument('--jobs', type=int, default=8); ap.add_argument('--out', default='lab/v11/farm')
    args = ap.parse_args(); os.chdir(HERE)
    I = json.load(open(os.path.join(args.root, 'edl.json'))); pf = [f for s in I['segments'] for f in range(s['fa'], s['fb'])]; film_of = {p: n for n, p in enumerate(pf)}
    shot_of = {}
    for name, a, b, spp, pa, pb, i in I['film_shots']:
        for f in range(int(round(pa * FPS)), int(round(pb * FPS))): shot_of.setdefault(f, name)
    frames = [int(x) for x in args.only_frames.split(',')] if args.only_frames else pf
    jobs, lack = [], []
    for p in frames:
        a, b = plate(args.mac, p), plate(args.farm, p)
        if a and b: jobs.append((p, a, b))
        else: lack.append((p, 'mac' if not a else 'farm'))
    os.makedirs(os.path.join(args.out, 'work'), exist_ok=True); os.makedirs(os.path.join(args.out, 'sheets'), exist_ok=True)
    with ProcessPoolExecutor(max_workers=args.jobs) as ex: res = list(ex.map(measure, jobs, chunksize=16))
    bad = [r for r in res if r[1] is None]; res = [r for r in res if r[1] is not None]; ext = {p: (os.path.splitext(a)[1][1:], os.path.splitext(b)[1][1:]) for p, a, b in jobs}
    with open(os.path.join(args.out, 'work', f'compare_{args.name}_frames.csv'), 'w', newline='') as fh:
        w = csv.writer(fh); w.writerow(['page_frame', 'film_frame', 'shot', 'mac_ext', 'farm_ext', 'mean', 'max', 'pct_gt8', 'pct_gt16', 'pct_blocks_gt4', 'psnr_db', 'farm_minus_mac_mean'])
        for r in res: w.writerow([r[0], film_of.get(r[0], ''), shot_of.get(r[0], '?'), *ext[r[0]], *r[1:]])
    shots, order = {}, []
    for r in res:
        n = shot_of.get(r[0], '?')
        if n not in shots: shots[n] = []; order.append(n)
        shots[n].append(r)
    S = []
    for n in order:
        R = shots[n]; k = len(R); worst = max(R, key=lambda r: (r[5], r[3]))
        S.append({'shot': n, 'frames': k, 'film_first': film_of.get(R[0][0]), 'mean': round(sum(r[1] for r in R) / k, 3), 'mean_worst': max(r[1] for r in R), 'max': max(r[2] for r in R), 'gt8': round(sum(r[3] for r in R) / k, 3), 'gt8_worst': max(r[3] for r in R),
                  'gt16': round(sum(r[4] for r in R) / k, 3), 'blk': round(sum(r[5] for r in R) / k, 3), 'blk_worst': max(r[5] for r in R), 'psnr': round(sum(r[6] for r in R) / k, 2), 'signed': round(sum(r[7] for r in R) / k, 3), 'worst_frame': worst[0]})
    json.dump({'name': args.name, 'mac': args.mac, 'farm': args.farm, 'frames': len(res), 'missing': lack, 'unreadable': [(b[0], b[2]) for b in bad], 'shots': S}, open(os.path.join(args.out, 'work', f'compare_{args.name}_shots.json'), 'w'), indent=1)
    n = len(res); tot = lambda i: sum(r[i] for r in res) / max(n, 1)
    lines = [f'{n} frames compared ({len(lack)} missing on one side, {len(bad)} unreadable). Over all of them: mean difference {tot(1):.3f} levels, {tot(3):.2f}% of pixels more than 8 levels apart, '
             f'{tot(4):.2f}% more than 16, {tot(5):.2f}% of 8x8 blocks more than 4 levels apart on average, PSNR {tot(6):.1f} dB; the largest single difference {max((r[2] for r in res), default=0)} levels.', '',
             '| shot | film s | frames | mean | worst frame mean | >8 % | worst >8 % | >16 % | blocks >4 % | worst blocks % | max | PSNR dB | farm minus Mac |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|']
    for s in sorted(S, key=lambda s: -s['blk']):
        lines.append(f"| {s['shot']} | {s['film_first'] / FPS:.1f} | {s['frames']} | {s['mean']:.2f} | {s['mean_worst']:.2f} | {s['gt8']:.2f} | {s['gt8_worst']:.2f} | {s['gt16']:.2f} | {s['blk']:.2f} | {s['blk_worst']:.2f} | {s['max']} | {s['psnr']:.1f} | {s['signed']:+.2f} |")
    open(os.path.join(args.out, 'work', f'compare_{args.name}_table.md'), 'w').write('\n'.join(lines) + '\n')
    print(lines[0])
    for s in sorted(S, key=lambda s: -s['blk'])[:14]: print(f"  {s['shot']:16s} frames {s['frames']:4d}  mean {s['mean']:5.2f}  >8 {s['gt8']:5.2f}%  blocks>4 {s['blk']:6.2f}%  worst frame f{s['worst_frame']:06d}")
    if args.sheets:
        import numpy as np; from PIL import Image, ImageDraw
        pick = sorted(S, key=lambda s: -s['blk'])[:args.sheets]
        for i in range(0, len(pick), 4):
            rows = []
            for s in pick[i:i + 4]:
                p = s['worst_frame']; A, B = load(plate(args.mac, p)), load(plate(args.farm, p)); D = np.clip(np.abs(A - B) * 8, 0, 255)
                im = Image.fromarray(np.concatenate([A, B, D], axis=1).astype(np.uint8)); g = ImageDraw.Draw(im)
                g.rectangle([0, 0, im.width, 22], fill=(0, 0, 0)); g.text((6, 5), f"{s['shot']}   page frame {p}   Mac | farm | difference x 8      mean {s['mean']:.2f}, {s['gt8']:.2f}% of pixels >8, {s['blk']:.2f}% of blocks >4 (shot averages)", fill=(255, 255, 255))
                rows.append(np.asarray(im))
            Image.fromarray(np.concatenate(rows, axis=0)).save(os.path.join(args.out, 'sheets', f'{args.name}_worst_{i // 4 + 1:02d}.jpg'), quality=93)
        print(f'sheets: {args.out}/sheets/{args.name}_worst_*.jpg')


if __name__ == '__main__':
    main()
