#!/usr/bin/env python3
"""plan.py: runs ON the farm node, for tools/farm/fast/node_run.sh. The cut list and the assembly are tools/v10.py's own (imported from the project view, so that
what it writes lands in the speed work's folder and not in the builder's project copy).

  plan.py plan <view> <snapshot> [--only shots] [--seg 3,4] [--frames 1,2,3] [--sample N[:K]] [--stretch 600] [--spp 0] [--sppscale 1]   -> one JSON line: frames, weights
  plan.py assemble <view> <snapshot> <tag> [--jobs 32] [--words-tag x] [--out-tag y]

plan: every frame of the cut list (or of the named shots), in page order, each with a weight = the samples it will be rendered with (so that the browsers get
stretches of equal work). --sample N[:K]: every Nth block of 24 consecutive frames (the builder's --sample: the same frames). --stretch M: about M frames spread
evenly over the film in runs of 12 consecutive frames (for timing full quality without rendering all of it).
"""
import argparse, io, contextlib, json, math, os, sys


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('cmd', choices=['plan', 'assemble']); ap.add_argument('view'); ap.add_argument('snapshot'); ap.add_argument('tag', nargs='?', default='')
    ap.add_argument('--only', default=''); ap.add_argument('--seg', default=''); ap.add_argument('--frames', default=''); ap.add_argument('--sample', default=''); ap.add_argument('--stretch', type=int, default=0)
    ap.add_argument('--spp', type=int, default=0); ap.add_argument('--sppscale', type=float, default=1.0); ap.add_argument('--jobs', type=int, default=32); ap.add_argument('--words-tag', default=''); ap.add_argument('--out-tag', default='')
    a = ap.parse_args(); view = os.path.abspath(a.view); sys.path.insert(0, os.path.join(view, 'tools')); os.chdir(view)
    import v10
    assert os.path.abspath(v10.HERE) == view, f'tools/v10.py thinks the project is {v10.HERE}, not the view {view}'
    with contextlib.redirect_stderr(io.StringIO()): I = v10.info(f'versions/{a.snapshot}')
    if a.cmd == 'plan':
        R = v10.ranges_for(I, set(a.only.split(',')) if a.only else None, set(map(int, a.seg.split(','))) if a.seg else None)
        frames = [f for x, y in R for f in range(x, y)]
        if a.frames: frames = [int(x) for x in a.frames.split(',') if x.strip()]
        if a.sample:      # the builder's rule: blocks of 24 consecutive frames, every Nth
            N, K = (list(map(int, a.sample.split(':'))) + [0])[:2]; blocks, cur = [], []
            for f in frames:
                if cur and (f != cur[-1] + 1 or len(cur) >= 24): blocks.append(cur); cur = []
                cur.append(f)
            blocks.append(cur); frames = [f for i, b in enumerate(blocks) if i % N == K for f in b]
        if a.stretch and a.stretch < len(frames):      # runs of 12, evenly spaced
            n = max(1, a.stretch // 12); step = len(frames) / n; frames = sorted({frames[min(len(frames) - 1, int(i * step) + j)] for i in range(n) for j in range(12)})
        shots = sorted(I['shots'], key=lambda s: s[1]); first = lambda t: int(math.ceil(t * v10.FPS - 1e-6))
        def spp_of(f):
            if a.spp: return a.spp
            for name, sa, sb, spp in shots:
                if first(sa) <= f < first(sb): return max(8, round(spp * a.sppscale))
            return max(8, round(48 * a.sppscale))
        starts = {first(sa) for name, sa, sb, spp in shots}      # a frame at which a shot begins (a cut), or one that does not follow the frame before it in the list
        cut = [1 if (i == 0 or f in starts or f != frames[i - 1] + 1) else 0 for i, f in enumerate(frames)]
        print(json.dumps({'snapshot': a.snapshot, 'film_frames': I['frames'], 'stretches': len(R), 'frames': frames, 'weights': [spp_of(f) for f in frames], 'cut': cut}))
    else:
        import multiprocessing      # Python 3.14 starts workers through a forkserver whose handshake fails on these nodes (the builder found it): fork, as before 3.14
        try: multiprocessing.set_start_method('fork', force=True)
        except Exception as e: print('could not set the fork start method:', e)
        A = argparse.Namespace(words_tag=a.words_tag, out_tag=a.out_tag, from_film=0, to_film=10 ** 9, jobs=a.jobs)
        sys.exit(1 if v10.assemble(a.tag, I, A) else 0)


if __name__ == '__main__':
    main()
