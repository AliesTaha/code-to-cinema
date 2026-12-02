#!/usr/bin/env python3
"""farm_render.py: runs ON the farm node (tools/farm/render.sh starts it there). One snapshot, one tag: the words, the picture, the film's frames.

  farm_render.py <snapshot> <tag> [the options of tools/v10.py plates / words: --w --h --spp --q --only --seg --wq --words-tag]
                 [--what words,plates,assemble] [--gpus 0,1,2,3,4,5,6,7] [--per-gpu 1] [--session 240] [--flags '<JSON>'] [--sample N]
                 [--frames 120,455,9000 --fmt png]

What it does, with the cut list and the folders of tools/v10.py (out/frames/<tag>_words, <tag>_plates, final_<tag>):
  words     one browser session per stretch of the cut list (as v10.py), several at a time, spread over the GPUs
  plates    every frame of the cut list that is not on disk yet (a frame that has words is a PNG, the others JPEG: v10.py's rule), cut into blocks of
            24 consecutive frames, the blocks dealt into sessions so that every session holds a spread of the whole film, and the sessions handed to
            one browser per GPU (--per-gpu N: N browsers on each). A session that fails is handed out again, up to three times; frames on disk are
            never rendered twice, so the whole thing can be stopped and started again.
  assemble  tools/v10.py assemble
Every browser is pinned to its GPU through Mesa's Vulkan device-select layer (DRI_PRIME=pci-<address> and MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE=1:
the layer then shows ANGLE that one device only), runs with the flags in tools/farm/node/flags.json, and refuses to render unless WebGL reports an NVIDIA
renderer (tools/render.mjs HALDEN_REQUIRE_RENDERER). The live tools/render.mjs is used with --root versions/<snapshot>: a snapshot's own copy of the tool
knows only the Mac's browser.
Prints progress every 20 s and, at the end, frames per minute. Exit status 0 only if nothing is missing.
"""
import argparse, json, math, os, queue, subprocess, sys, threading, time

HERE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))      # the project root (tools/farm/node/ is three levels down)
sys.path.insert(0, os.path.join(HERE, 'tools'))
import v10      # the cut list, the ranges and the assembly are v10.py's own

FPS = 24
T0 = time.time()
log = lambda *a: print(time.strftime('%H:%M:%S'), *a, flush=True)


def gpus_pci():
    """index -> the tag Mesa's device-select layer matches (pci-dddd_bb_dd_f), from nvidia-smi."""
    out = subprocess.run(['nvidia-smi', '--query-gpu=index,pci.bus_id', '--format=csv,noheader'], capture_output=True, text=True).stdout
    m = {}
    for line in out.strip().splitlines():
        i, bus = [x.strip() for x in line.split(',')]; dom, b, df = bus.lower().split(':'); d, f = df.split('.')
        m[int(i)] = f'pci-{dom[-4:]}_{b}_{d}_{f}'
    return m


def gpu_load():
    out = subprocess.run(['nvidia-smi', '--query-gpu=index,utilization.gpu,memory.used', '--format=csv,noheader,nounits'], capture_output=True, text=True).stdout
    return ' '.join(f"{a.strip()}:{b.strip()}%/{c.strip()}M" for a, b, c in (l.split(',') for l in out.strip().splitlines()))


def worker_env(tag_pci, flags):
    e = dict(os.environ); e.update({'HALDEN_CHROME': os.environ['FARM_CHROME'], 'HALDEN_CHROME_ARGS': flags, 'HALDEN_REQUIRE_RENDERER': 'NVIDIA',
                                    'DRI_PRIME': tag_pci, 'MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE': '1'})
    return e


def run_pool(jobs, workers, runner, label):
    """jobs: a list; workers: a list of worker ids; runner(worker, job) -> list of jobs to hand out again. Returns when the queue is empty."""
    q = queue.Queue(); [q.put(j) for j in jobs]
    def loop(w):
        while True:
            try: j = q.get_nowait()
            except queue.Empty: return
            try:
                for again in runner(w, j) or []: q.put(again)
            except Exception as e: log(f'  [{label}] worker {w}: {e!r}')
    th = [threading.Thread(target=loop, args=(w,), daemon=True) for w in workers]
    [t.start() for t in th]
    return th


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('snapshot'); ap.add_argument('tag')
    ap.add_argument('--only', default=''); ap.add_argument('--seg', default=''); ap.add_argument('--words-tag', default=''); ap.add_argument('--out-tag', default=''); ap.add_argument('--wq', default='')
    ap.add_argument('--w', type=int, default=1920); ap.add_argument('--h', type=int, default=1080); ap.add_argument('--spp', type=int, default=0); ap.add_argument('--q', default='sppscale=0.75')
    ap.add_argument('--from-film', type=int, default=0); ap.add_argument('--to-film', type=int, default=10 ** 9); ap.add_argument('--jobs', type=int, default=32)
    ap.add_argument('--what', default='words,plates,assemble'); ap.add_argument('--gpus', default=''); ap.add_argument('--per-gpu', type=int, default=1); ap.add_argument('--words-per-gpu', type=int, default=3)
    ap.add_argument('--session', type=int, default=240); ap.add_argument('--block', type=int, default=24); ap.add_argument('--flags', default='')
    ap.add_argument('--frames', default='')      # exactly these page frames (comma separated), whatever the cut list says: control frames. Implies --what plates
    ap.add_argument('--fmt', default='jpg')      # png: every plate lossless (for measuring)
    ap.add_argument('--sample', default='')      # N or N:K : render only every Nth block of 24 frames (the Kth of each N): a spread of the whole film at 1/N of the cost, for speed tests
    args = ap.parse_args(); what = set(args.what.split(','))
    os.chdir(HERE); root = f'versions/{args.snapshot}'; tag = args.tag; wtag = args.words_tag or tag
    if not os.path.isdir(os.path.join(root, 'src')): sys.exit(f'{root} is not on the node: tools/farm/push.sh {args.snapshot}')
    flags = args.flags or open(os.path.join(HERE, 'tools/farm/node/flags.json')).read().strip(); json.loads(flags)
    pci = gpus_pci(); use = [int(x) for x in args.gpus.split(',')] if args.gpus else sorted(pci)
    I = v10.info(root)
    R = v10.ranges_for(I, set(args.only.split(',')) if args.only else None, set(map(int, args.seg.split(','))) if args.seg else None)
    frames = [f for a, b in R for f in range(a, b)]
    if args.frames: frames = [int(x) for x in args.frames.split(',')]; what = {'plates'}
    log(f'farm: {args.snapshot} -> tag {tag}: {len(R)} stretches, {len(frames)} frames, {args.w}x{args.h}, spp {args.spp or "each shot own"}, q "{args.q}", GPUs {use} x {args.per_gpu} browser(s), flags {flags}')
    os.makedirs('out/logs', exist_ok=True); summary = {'snapshot': args.snapshot, 'tag': tag, 'w': args.w, 'h': args.h, 'spp': args.spp, 'q': args.q, 'gpus': use, 'per_gpu': args.per_gpu, 'flags': flags}
    bad = 0

    # ---- words -----------------------------------------------------------------------------------------------------------------------------
    if 'words' in what:
        wd = f'out/frames/{wtag}_words'; os.makedirs(wd, exist_ok=True); t0 = time.time(); fails = []
        def words(w, r):
            a, b = r[:2]; n = r[2] if len(r) > 2 else 0
            cmd = ['node', 'tools/render.mjs', 'words', '--root', root, '--from', f'{a / FPS:.6f}', '--to', f'{b / FPS:.6f}', '--dir', wd, '--timeout', '3600', '--w', str(args.w), '--h', str(args.h)] + (['--q', args.wq] if args.wq else [])
            p = subprocess.run(cmd, env=worker_env(pci[w[0]], flags), capture_output=True, text=True)
            ok = p.returncode == 0 and 'words done' in p.stdout
            if not ok:
                tail = ' | '.join(l for l in p.stdout.splitlines() if 'ERROR' in l or 'rror' in l)[-300:]
                if n < 2: log(f'  words {a}..{b - 1} failed on GPU {w[0]} (try {n + 1}): {tail}'); return [(a, b, n + 1)]
                fails.append((a, b)); log(f'  words {a}..{b - 1} FAILED three times: {tail}')
        workers = [(g, k) for g in use for k in range(args.words_per_gpu)]
        for t in run_pool([tuple(r) for r in R], workers, words, 'words'): t.join()
        n = len([f for f in os.listdir(wd) if f.endswith('.png')])
        log(f'words: {n} frames have words, {len(R)} stretches in {time.time() - t0:.0f} s' + (f'; FAILED stretches: {fails}' if fails else '')); summary['words_s'] = round(time.time() - t0, 1); summary['words_files'] = n; bad += len(fails)

    # ---- plates ----------------------------------------------------------------------------------------------------------------------------
    if 'plates' in what:
        pd, wd = f'out/frames/{tag}_plates', f'out/frames/{wtag}_words'; os.makedirs(pd, exist_ok=True)
        png = [f for f in frames if args.fmt == 'png' or os.path.exists(os.path.join(wd, f'f{f:06d}.png'))]; pngset = set(png); lst = os.path.join(pd, '_png_frames.json'); json.dump(png, open(lst, 'w'))
        path = lambda f: os.path.join(pd, f'f{f:06d}.{"png" if f in pngset else "jpg"}')
        todo = [f for f in frames if not os.path.exists(path(f))]
        q = (args.q + '&' if args.q else '') + 'k=%7B%22noTitles%22%3A1%7D'
        workers = [(g, k) for g in use for k in range(args.per_gpu)]
        log(f'plates: {len(todo)} of {len(frames)} frames to render ({len(png)} of all are PNG, under words), {len(workers)} browsers')
        if todo:
            blocks, cur = [], []
            for f in todo:
                if cur and (f != cur[-1] + 1 or len(cur) >= args.block): blocks.append(cur); cur = []
                cur.append(f)
            blocks.append(cur)
            if args.sample:
                N, K = (list(map(int, args.sample.split(':'))) + [0])[:2]; blocks = [b for i, b in enumerate(blocks) if i % N == K]; todo = [f for b in blocks for f in b]
                frames = sorted(set(todo) | set(f for f in frames if os.path.exists(path(f)))); log(f'plates: --sample {args.sample}: {len(todo)} frames in {len(blocks)} blocks')
            ns = max(len(workers), math.ceil(len(todo) / args.session)); ns = min(ns, len(blocks))
            sessions = [[] for _ in range(ns)]
            for i, b in enumerate(blocks): sessions[i % ns].extend(b)
            done_at_start = len(frames) - len(todo); t0 = time.time(); stats = []; lock = threading.Lock(); gave_up = []
            def plates(w, job):
                fr, n = job; g, k = w; lf = f'out/logs/farm_{tag}_g{g}_{k}.log'; ts = time.time()
                cmd = ['node', 'tools/render.mjs', 'seq', '--root', root, '--frames', ','.join(map(str, fr)), '--fps', str(FPS), '--spp', str(args.spp), '--w', str(args.w), '--h', str(args.h), '--dir', pd, '--fmt', 'jpg', '--skip-existing',
                       '--timeout', '7200', '--png-frames', lst, '--q', q]
                with open(lf, 'a') as fh:
                    fh.write(f'== session of {len(fr)} frames ({fr[0]}..{fr[-1]}), try {n + 1}, {time.strftime("%H:%M:%S")}\n'); fh.flush()
                    p = subprocess.run(cmd, env=worker_env(pci[g], flags), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
                    keep = [l for l in p.stdout.splitlines() if not l.startswith('[page:log] frame ')]; fh.write('\n'.join(keep[-60:]) + '\n')
                left = [f for f in fr if not os.path.exists(path(f))]; el = time.time() - ts
                inpage = sum(json.loads(l.split('frame ', 1)[1]).get('ms', 0) for l in p.stdout.splitlines() if l.startswith('[page:log] frame {')) / 1000
                seq = next((float(l.split(' frames in ')[1].split(' s')[0]) for l in p.stdout.splitlines() if l.startswith('seq done')), None)
                with lock: stats.append({'gpu': g, 'frames': len(fr) - len(left), 'wall': el, 'seq': seq, 'inpage': inpage, 'exit': p.returncode})
                if left:
                    err = ' | '.join(l for l in p.stdout.splitlines() if 'ERROR' in l)[-240:]
                    if n < 2: log(f'  GPU {g}: a session left {len(left)} of {len(fr)} frames (exit {p.returncode}) {err}: handed out again'); return [(left, n + 1)]
                    with lock: gave_up.extend(left)
                    log(f'  GPU {g}: {len(left)} frames FAILED three times {err}')
            th = run_pool([(s, 0) for s in sessions], workers, plates, 'plates'); last = (time.time(), 0)
            while any(t.is_alive() for t in th):
                time.sleep(20); n = len(frames) - done_at_start - len([f for f in todo if not os.path.exists(path(f))]); now = time.time()
                rate = (n - last[1]) / (now - last[0]) * 60; avg = n / (now - t0) * 60; last = (now, n)
                log(f'  plates {n}/{len(todo)}  {rate:.0f} frames/min now, {avg:.0f} since the start, about {(len(todo) - n) / max(avg, 1e-6):.1f} min left   GPU load% / memory: {gpu_load()}')
            el = time.time() - t0; n = len(todo) - len([f for f in todo if not os.path.exists(path(f))])
            seq = sum(s['seq'] or 0 for s in stats); inpage = sum(s['inpage'] for s in stats); wall = sum(s['wall'] for s in stats); per = {}
            for s in stats: per[s['gpu']] = per.get(s['gpu'], 0) + s['frames']
            log(f'plates: {n} frames in {el:.0f} s = {n / el * 60:.0f} frames/min on {len(workers)} browsers ({len(sessions)} sessions; per GPU {dict(sorted(per.items()))})')
            log(f'        per browser: {seq / max(n, 1):.2f} s/frame while rendering ({inpage / max(n, 1):.2f} s of it inside the page), {wall / max(n, 1):.2f} s/frame with start-up and loading; {wall - seq:.0f} browser-seconds of start-up in all')
            summary.update({'plates_frames': n, 'plates_s': round(el, 1), 'plates_fpm': round(n / el * 60, 1), 'browsers': len(workers), 'sessions': len(sessions), 'seq_s_per_frame': round(seq / max(n, 1), 3),
                            'inpage_s_per_frame': round(inpage / max(n, 1), 3), 'wall_s_per_frame_per_browser': round(wall / max(n, 1), 3), 'startup_browser_s': round(wall - seq), 'failed_frames': len(gave_up)})
        missing = [f for f in frames if not os.path.exists(path(f))]
        if missing: log(f'plates MISSING: {v10._runs(missing)}'); bad += len(missing)

    # ---- the film's frames -----------------------------------------------------------------------------------------------------------------
    if 'assemble' in what:
        # v10.py's own assemble, called here and not as a command: Python 3.14 starts worker processes on Linux through a "forkserver" whose handshake fails
        # on these nodes (BlockingIOError; found 29 Nov 2026). With the start method set to fork (what Linux had before 3.14) the same code runs.
        import contextlib, io, multiprocessing
        try: multiprocessing.set_start_method('fork', force=True)
        except Exception as e: log(f'  (could not set the fork start method: {e})')
        t0 = time.time(); buf = io.StringIO(); A = argparse.Namespace(words_tag=args.words_tag, out_tag=args.out_tag, from_film=args.from_film, to_film=args.to_film, jobs=args.jobs)
        try:
            with contextlib.redirect_stdout(buf): rc = v10.assemble(tag, I, A)
        except Exception as e: rc = 1; buf.write(f'assemble raised {e!r}\n')
        for l in buf.getvalue().strip().splitlines()[-6:]: log('  ' + l)
        log(f'assemble: {time.time() - t0:.0f} s, {"ok" if not rc else f"{rc} PROBLEM(S)"}'); summary['assemble_s'] = round(time.time() - t0, 1); bad += 1 if rc else 0
    summary['total_s'] = round(time.time() - T0, 1); summary['ok'] = bad == 0
    sf = f'out/logs/farm_{tag}_summary.json'; hist = []      # one entry per run of this tag, oldest first
    try: hist = json.load(open(sf)); hist = hist if isinstance(hist, list) else [hist]
    except Exception: pass
    summary['ended_utc'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()); summary['what'] = sorted(what); summary['only'] = args.only; summary['sample'] = args.sample
    json.dump(hist + [summary], open(sf, 'w'), indent=1)
    log(f'== farm done: {"OK" if bad == 0 else "WITH ERRORS"} in {time.time() - T0:.0f} s   summary: out/logs/farm_{tag}_summary.json')
    sys.exit(0 if bad == 0 else 1)


if __name__ == '__main__':
    main()
