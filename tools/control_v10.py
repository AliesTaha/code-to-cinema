#!/usr/bin/env python3
"""control_v10.py: are plates that were rendered from an EARLIER snapshot still what the FINAL snapshot draws?

  python tools/control_v10.py --root versions/v10 --tag v10 --shots hall_wide,door,exit [--full hall_wide,door] [--n 2] [--q sppscale=0.75]

For each named shot it picks --n frames (spread through the shot, never its first or last), renders them again from --root in ONE renderer session per
quality (the shots named in --full at each shot's whole sample count, the others with --q, exactly as tools/v10.py plates renders them: same size, same
file type as the plate has), and compares each with the plate in out/frames/<tag>_plates:
  identical   the files are the same bytes (the renderer is a pure function of time: an unchanged source gives the same file)
  same        not the same bytes, but no pixel differs by more than 2 levels (a different encoder run; has not been seen so far)
  DIFFERENT   pixels differ: the mean difference, the largest, the share of pixels over 8 levels, and the box that holds them
A shot with a DIFFERENT frame must be rendered again from the final snapshot:  tools/v10.py aside --root <root> --tag <tag> --only <shot> ; plates.
The control frames stay in out/frames/<tag>_ctl (small). A sheet of every differing frame (plate, control, difference x 8) is written beside the report.
Exit status: the number of shots that differ.
"""
import argparse, json, os, subprocess, sys
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(HERE, 'tools'))
import v10                                                                      # info(), FPS
FPS = v10.FPS


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', default='versions/v10'); ap.add_argument('--tag', default='v10'); ap.add_argument('--shots', required=True); ap.add_argument('--full', default='')
    ap.add_argument('--n', type=int, default=2); ap.add_argument('--q', default='sppscale=0.75'); ap.add_argument('--w', type=int, default=1920); ap.add_argument('--h', type=int, default=1080)
    ap.add_argument('--out', default=''); args = ap.parse_args()
    I = v10.info(args.root); plates = os.path.join(HERE, 'out/frames', f'{args.tag}_plates'); ctl = os.path.join(HERE, 'out/frames', f'{args.tag}_ctl'); os.makedirs(ctl, exist_ok=True)
    want, full = [s for s in args.shots.split(',') if s], set(s for s in args.full.split(',') if s)
    picks = {}                                                                  # shot -> [page frames]
    for name in want:
        fr = []
        for nm, fa, fb, spp, pa, pb, i in I['film_shots']:
            if nm == name: fr.extend(range(int(round(pa * FPS)), int(round(pb * FPS))))
        if len(fr) < 3: print(f'  {name}: not in the cut list (or under three frames)'); continue
        have = [f for f in fr[1:-1] if any(os.path.exists(os.path.join(plates, f'f{f:06d}.{e}')) for e in ('jpg', 'png'))]
        if not have: print(f'  {name}: no plate on disk yet'); continue
        picks[name] = sorted({have[min(len(have) - 1, int((k + 0.5) / args.n * len(have)))] for k in range(args.n)})
    if not picks: sys.exit('nothing to check')
    for group, q in ((sorted(n for n in picks if n in full), ''), (sorted(n for n in picks if n not in full), args.q)):
        frames = [f for n in group for f in picks[n]]
        if not frames: continue
        for f in frames:                                                        # a control frame from an earlier run is rendered again
            for e in ('jpg', 'png'):
                p = os.path.join(ctl, f'f{f:06d}.{e}')
                if os.path.exists(p): os.remove(p)
        png = [f for f in frames if os.path.exists(os.path.join(plates, f'f{f:06d}.png'))]; lst = os.path.join(ctl, '_png_frames.json'); json.dump(png, open(lst, 'w'))
        qq = (q + '&' if q else '') + 'k=%7B%22noTitles%22%3A1%7D'
        cmd = ['node', 'tools/render.mjs', 'seq', '--root', args.root, '--frames', ','.join(map(str, frames)), '--fps', str(FPS), '--spp', '0', '--w', str(args.w), '--h', str(args.h), '--dir', ctl, '--fmt', 'jpg', '--png-frames', lst, '--timeout', '7200', '--q', qq]
        print(f'  rendering {len(frames)} control frames ({"full samples" if not q else q}): {", ".join(group)}', flush=True)
        r = subprocess.run(cmd, cwd=HERE, capture_output=True, text=True)
        if r.returncode != 0 or 'seq done' not in (r.stdout or ''): print('  RENDER FAILED:', (r.stdout or '')[-600:], (r.stderr or '')[-600:]); sys.exit(99)
    import numpy as np
    from PIL import Image
    rows, bad, sheet = [], set(), []
    for name in sorted(picks):
        for f in picks[name]:
            e = 'png' if os.path.exists(os.path.join(plates, f'f{f:06d}.png')) else 'jpg'; a, b = os.path.join(plates, f'f{f:06d}.{e}'), os.path.join(ctl, f'f{f:06d}.{e}')
            if not os.path.exists(b): rows.append((name, f, 'NO CONTROL FRAME', '')); bad.add(name); continue
            if open(a, 'rb').read() == open(b, 'rb').read(): rows.append((name, f, 'identical', '')); continue
            A, B = (np.asarray(Image.open(x).convert('RGB'), np.int16) for x in (a, b)); d = np.abs(A - B).max(axis=2)
            if d.max() <= 2: rows.append((name, f, 'same', f'max {int(d.max())}')); continue
            ys, xs = np.where(d > 8); box = f'x {xs.min()}..{xs.max()}, y {ys.min()}..{ys.max()}' if len(xs) else 'none over 8'
            rows.append((name, f, 'DIFFERENT', f'mean {d.mean():.2f}, max {int(d.max())}, {100 * (d > 8).mean():.2f} % of pixels over 8 levels, box: {box}')); bad.add(name)
            sheet.append((name, f, A, B, d))
    rep = args.out or os.path.join(ctl, 'report.txt')
    with open(rep, 'w') as fh:
        for r in rows: line = f'{r[0]:18s} f{r[1]:06d}  {r[2]:10s} {r[3]}'; print('  ' + line); fh.write(line + '\n')
        tail = f'{len(picks)} shots checked, {len(bad)} differ' + (': ' + ', '.join(sorted(bad)) if bad else ''); print(tail); fh.write(tail + '\n')
    if sheet:
        W = 640; H = W * args.h // args.w; im = Image.new('RGB', (W * 3, H * len(sheet)))
        for i, (name, f, A, B, d) in enumerate(sheet):
            for j, arr in enumerate((A, B, np.clip(d * 8, 0, 255)[..., None].repeat(3, 2))): im.paste(Image.fromarray(arr.astype(np.uint8)).resize((W, H)), (W * j, H * i))
        p = os.path.splitext(rep)[0] + '_sheet.jpg'; im.save(p, quality=90); print('sheet:', p)
    sys.exit(len(bad))


if __name__ == '__main__':
    main()
