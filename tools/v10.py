#!/usr/bin/env python3
"""v10.py: the film from v10 on is rendered in two layers and cut from a list.

  picture  ("plates")   every frame of the picture WITHOUT words, numbered by page time (frame = round(t * 24); the scenes outside the
                        story clock live at t >= 1000 s, so their frames are f024000 and up)          -> out/frames/<tag>_plates/fNNNNNN.jpg
  words                 what titles.js lays over that frame (titles, narration, thoughts, labels, the chart), as a PNG with alpha;
                        only frames that have words get a file                                       -> out/frames/<tag>_words/fNNNNNN.png
  film                  the frames in film order (story.js EDL), words laid over picture exactly as the engine's last pass does
                        (c = c * (1 - a) + words; the film grain that the engine adds after the words is added to them here) -> out/frames/final_<tag>/fNNNNNN.jpg

So a caption can change without one frame of the picture being rendered again, and a cut can move without anything being rendered at all.

  tools/v10.py info     [--root versions/v10]                       cut list and film-time shot table -> <root>/edl.json
  tools/v10.py plates   [--root ..] [--only shot,shot | --seg 3,4] [--q sppscale=0.75]   render the picture (skips frames that exist). Run `words` first: a frame
                        that has words is rendered to PNG, the others to JPEG (as every version so far)
  tools/v10.py words    [--root ..]                                 render the words for every stretch of the cut list
  tools/v10.py assemble [--root ..] [--from-film 0 --to-film 999]   build the film's frames
  tools/v10.py check    [--root ..]                                 which plates are missing
  A cut without captions over the same picture:  words --words-tag v10bare --wq titles=bare ;  assemble --words-tag v10bare   (-> out/frames/final_v10bare)
  Render `plates` AFTER the fullest set of words exists under --tag: only its frames are kept lossless.

  --tag v10 names the three folders. Frames a plate render replaces are never deleted: move them aside yourself first (tools/v10.py aside --only shot).
"""
import argparse, ctypes, json, math, os, subprocess, sys, time
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 24
GRAIN, GRAIN_SIZE = 0.04, 1.5        # src/film/lighting.js GRADE.grain, src/engine/filmlook.js grainSize


def sh(cmd, **kw):
    return subprocess.run(cmd, shell=isinstance(cmd, str), cwd=HERE, text=True, capture_output=True, **kw)


def info(root):
    """The cut list and the shots, read from the snapshot's own source (story.js and shots.js are pure modules)."""
    # (shots.js now pulls in modules that import the page's root paths, '/assets/characters/pose.js' for one: outside the browser those are resolved against the root)
    js = ("import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url'; const r = process.argv[1]; "
          "registerHooks({ resolve(spec, ctx, next) { return /^\\/(assets|src|data|node_modules)\\//.test(spec) ? { url: pathToFileURL(r + spec).href, shortCircuit: true } : next(spec, ctx); } }); "
          "Promise.all([import(r + '/src/film/story.js'), import(r + '/src/film/shots.js')]).then(([s, h]) => "
          "console.log(JSON.stringify({ edl: s.EDL, duration: s.FILM_DURATION, shots: h.SHOTS.map(x => [x.name, x.a, x.b, x.spp || 48]) })))")
    r = sh(['node', '--input-type=module', '-e', js, os.path.abspath(os.path.join(HERE, root))])
    if r.returncode != 0 or not r.stdout.strip():
        sys.exit('could not read the cut list: ' + r.stderr[-2000:])
    d = json.loads(r.stdout.strip().splitlines()[-1])
    fr = lambda t: int(round(t * FPS))
    segs, film, n = [], [], 0
    shots = sorted(d['shots'], key=lambda s: s[1])
    for i, e in enumerate(d['edl']):
        a, b = e[0], e[1]; opt = e[2] if len(e) > 2 and isinstance(e[2], dict) else {}      # [a, b] or [a, b, { panels: [a2, a3] }] (three panels: see _tile)
        fa, fb = fr(a), fr(b)
        assert abs(a * FPS - fa) < 1e-6 and abs(b * FPS - fb) < 1e-6 and fb > fa, f'cut {i} is not on a frame: {a} {b}'
        segs.append({'i': i, 'a': a, 'b': b, 'fa': fa, 'fb': fb, 'film': n})
        if opt.get('panels'):
            assert len(opt['panels']) == 2 and all(abs(p * FPS - fr(p)) < 1e-6 for p in opt['panels']), f'cut {i}: panels must be two page times on frames'
            segs[-1]['panels'] = [fr(p) for p in opt['panels']]      # the page frames at which the middle and the right panel begin
            if opt.get('rows'): segs[-1]['rows'] = True      # v11 owner18 par: { panels, rows: true }: three BANDS one over another (top, middle, bottom), the middle third of each frame's height
        first = lambda t: int(math.ceil(t * FPS - 1e-6))      # a frame belongs to the shot that has begun at its instant (shots.js shotAt)
        got = 0
        for name, sa, sb, spp in shots:                       # the shots (or parts of shots) this stretch shows, in film time
            lo, hi = max(fa, first(sa)), min(fb, first(sb))
            if hi > lo:
                film.append([name, (n + lo - fa) / FPS, (n + hi - fa) / FPS, spp, lo / FPS, hi / FPS, i]); got += hi - lo
        if got != fb - fa: print(f'  note: stretch {i} ({a}-{b}) has shots for {got} of its {fb - fa} frames', file=sys.stderr)
        n += fb - fa
    out = {'duration': n / FPS, 'frames': n, 'segments': segs, 'film_shots': film, 'shots': d['shots'], 'edl': d['edl']}
    json.dump(out, open(os.path.join(HERE, root, 'edl.json'), 'w'), indent=1)
    # the same table in the form the older tools read (qc.py, film_contact.py, diff_report.py): film time; a shot the cut shows in several pieces gets #2, #3 ...
    seen, rows = {}, []
    for name, a, b, spp, pa, pb, i in film:
        if rows and rows[-1][4] == name and abs(rows[-1][2] - a) < 1e-9 and abs(rows[-1][5] - pa) < 1e-9: rows[-1][2] = b; rows[-1][5] = pb; continue      # the same shot running on across two stretches
        seen[name] = seen.get(name, 0) + 1; rows.append([name if seen[name] == 1 else f'{name}#{seen[name]}', a, b, spp, name, pb])
    json.dump({'d': n / FPS, 'shots': [r[:4] for r in rows]}, open(os.path.join(HERE, root, 'shots.json'), 'w'))
    return out


def page_frames(I):
    """film frame -> page frame"""
    out = []
    for s in I['segments']:
        out.extend(range(s['fa'], s['fb']))
    return out


def ranges_for(I, only=None, seg=None):
    """Page-time frame ranges to render: every stretch of the cut list, or only the parts of it that belong to the named shots."""
    R = []
    if only:
        for name, fa_, fb_, spp, pa, pb, i in I['film_shots']:
            if name in only:
                R.append((int(round(pa * FPS)), int(round(pb * FPS))))
        for s in I['segments']:      # the two other panels of a three-panel stretch: the parts of them the named shots cover
            for p in s.get('panels', []):
                for name, sa, sb, spp in I['shots']:
                    if name in only:
                        lo, hi = max(p, int(math.ceil(sa * FPS - 1e-6))), min(p + s['fb'] - s['fa'], int(math.ceil(sb * FPS - 1e-6)))
                        if hi > lo: R.append((lo, hi))
    else:
        for s in I['segments']:
            if seg is None or s['i'] in seg:
                R.append((s['fa'], s['fb']))
                for p in s.get('panels', []): R.append((p, p + s['fb'] - s['fa']))
    R.sort(); M = []
    for a, b in R:
        if M and a <= M[-1][1]: M[-1][1] = max(M[-1][1], b)
        else: M.append([a, b])
    return M


def render(root, tag, I, args, what):
    R = ranges_for(I, set(args.only.split(',')) if args.only else None, set(map(int, args.seg.split(','))) if args.seg else None)
    total = sum(b - a for a, b in R); print(f'{what}: {len(R)} stretches, {total} frames', flush=True)
    for a, b in R:
        t0 = time.time()
        if what == 'plates':
            q = (args.q + '&' if args.q else '') + 'k=%7B%22noTitles%22%3A1%7D'
            # a frame that has words is rendered to PNG: the film's JPEG of it is then made once, from lossless picture and words (a JPEG saved twice loses colour at sharp edges)
            wd = os.path.join(HERE, 'out/frames', f'{tag}_words'); png = [f for f in range(a, b) if os.path.exists(os.path.join(wd, f'f{f:06d}.png'))]
            lst = os.path.join(HERE, 'out/frames', f'{tag}_plates', '_png_frames.json'); os.makedirs(os.path.dirname(lst), exist_ok=True); json.dump(png, open(lst, 'w'))
            # a JPEG plate of a frame that now has words (or a PNG plate of one that no longer has) does not count as rendered
            cmd = f'PNGF="{lst}" NOENC=1 tools/final.sh {root} {args.w} {args.h} {args.spp} {a / FPS:.6f} {b / FPS:.6f} {tag}_plates "{q}"'
            r = subprocess.run(cmd, shell=True, cwd=HERE)
        else:
            cmd = ['node', f'{root}/tools/render.mjs', 'words', '--from', f'{a / FPS:.6f}', '--to', f'{b / FPS:.6f}', '--dir', f'out/frames/{args.words_tag or tag}_words', '--timeout', '3600', '--w', str(args.w), '--h', str(args.h)] + (['--q', args.wq] if args.wq else [])
            r = subprocess.run(cmd, cwd=HERE, capture_output=True, text=True)
            tail = [l for l in (r.stdout or '').splitlines() if 'words done' in l or 'ERROR' in l or 'rror' in l]
            print('  ' + ' | '.join(tail[-3:]), flush=True)
        print(f'  frames {a}..{b - 1}: {time.time() - t0:.0f} s, exit {r.returncode}', flush=True)


# ---- laying the words over the picture -------------------------------------------------------------------------------------------------
def _np():
    import numpy as np
    return np


def _hash12(np, x, y):
    """filmlook.js hash12 (float32, as the shader computes it)."""
    f32 = np.float32
    p3x, p3y, p3z = np.modf(x * f32(.1031))[0], np.modf(y * f32(.1031))[0], np.modf(x * f32(.1031))[0]
    d = p3x * (p3y + f32(33.33)) + p3y * (p3z + f32(33.33)) + p3z * (p3x + f32(33.33))
    p3x, p3y, p3z = p3x + d, p3y + d, p3z + d
    return np.modf((p3x + p3y) * p3z)[0].astype(f32)


def _grain(np, h, w, frame):
    """filmlook.js grainNoise for every pixel of a frame: soft value noise 1.5 px wide mixed with per-pixel noise, in -0.5 .. 0.5."""
    f32 = np.float32; seed = f32((frame % 1000) + 1)
    yy, xx = np.mgrid[0:h, 0:w].astype(f32); px, py = xx + f32(0.5), (h - 1 - yy) + f32(0.5)      # gl_FragCoord: origin bottom left, pixel centres
    # v11 uhd: above 1080 the soft part keeps its size in the picture (cells of GRAIN_SIZE 1080-pixels) and each part its strength in the picture (filmlook.js uPx, uGrainGain)
    s = max(1.0, h / 1080.0)
    gx, gy = px / f32(GRAIN_SIZE * s), py / f32(GRAIN_SIZE * s); ix, iy = np.floor(gx), np.floor(gy); fx, fy = gx - ix, gy - iy
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy); ox, oy = seed * f32(37.0), seed * f32(91.0)
    n = (_hash12(np, ix + ox, iy + oy) * (1 - fx) + _hash12(np, ix + 1 + ox, iy + oy) * fx) * (1 - fy) + (_hash12(np, ix + ox, iy + 1 + oy) * (1 - fx) + _hash12(np, ix + 1 + ox, iy + 1 + oy) * fx) * fy
    if s > 1: return (f32(0.55 * (1 + 0.12 * (1 - 1 / (s * s)))) * (n - f32(0.5)) + f32(0.45 * s) * (_hash12(np, px + ox * f32(1.7), py + oy * f32(1.7)) - f32(0.5))).astype(f32)
    return (n * f32(0.55) + _hash12(np, px + ox * f32(1.7), py + oy * f32(1.7)) * f32(0.45) - f32(0.5)).astype(f32)


def _compose(job):
    plate, words, out, frame = job
    np = _np(); from PIL import Image
    p = np.asarray(Image.open(plate).convert('RGB'), np.float32) / 255
    Wd = np.asarray(Image.open(words).convert('RGBA'), np.float32) / 255
    if Wd.shape[:2] != p.shape[:2]: raise SystemExit(f'size mismatch {plate} {words}')
    a = Wd[..., 3:4]
    if not (a > 0).any():      # a words file with nothing in it (the first or last instant of a fade): the film's frame is the plate itself, as a JPEG
        if plate.endswith('.png'): _to_jpeg((plate, out))
        else: _clone(plate, out)
        return 0
    c = p * (1 - a) + Wd[..., :3] * a
    lum = lambda x: x[..., 0] * 0.2126 + x[..., 1] * 0.7152 + x[..., 2] * 0.0722
    sstep = lambda e0, e1, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - e0) / (e1 - e0), 0, 1))
    amp = lambda l: (0.35 + 0.65 * sstep(0.0, 0.12, l)) * (1.0 + (0.45 - 1.0) * sstep(0.35, 1.0, l))
    # the engine adds grain after the words, by the luminance of the finished pixel; the plate carries grain for its own luminance, of which (1 - a) is left under the words
    c += (_grain(np, p.shape[0], p.shape[1], frame) * GRAIN * (amp(lum(c)) - (1 - a[..., 0]) * amp(lum(p))))[..., None]
    Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out + '.part', 'JPEG', quality=97, subsampling=2); os.replace(out + '.part', out)      # as Chrome writes the plates: the same tables, 4:2:0
    return 1


def _to_jpeg(job):
    """A lossless plate whose frame has no words (any more): the film's JPEG of it."""
    plate, out = job; from PIL import Image
    Image.open(plate).convert('RGB').save(out + '.part', 'JPEG', quality=97, subsampling=2); os.replace(out + '.part', out); return 1


_libc = None


def _clone(src, dst):
    """A copy-on-write copy (APFS clonefile): no bytes are duplicated, and neither file depends on the other."""
    global _libc
    if os.path.exists(dst): os.remove(dst)
    try:
        if _libc is None: _libc = ctypes.CDLL('libc.dylib', use_errno=True)
        if _libc.clonefile(src.encode(), dst.encode(), 0) == 0: return
    except Exception:
        pass
    import shutil; shutil.copy2(src, dst)


def _tile(job):
    """Three plates as three panels: the middle third of each, side by side, thin black gutters between (tools/tri.py is the same picture for a builder's stills)."""
    srcs, out = job[0], job[1]; rows = len(job) > 2 and job[2]; from PIL import Image      # v11 owner18 par: (a job may carry a third field: True = three bands one over another)
    ims = [Image.open(p).convert('RGB') for p in srcs]; W, H = ims[0].size; w = W // 3; g = max(2, round(W / 480)); im = Image.new('RGB', (W, H), (0, 0, 0)); x0 = (W - w) // 2
    if rows:      # v11 owner18 par: the middle third of the HEIGHT of each plate, one over another, the same thin black gutters between
        h = H // 3; y0 = (H - h) // 2; g = max(4, round(W / 240))      # (twice the panels' gutter: three sheets of the same paper one over another must not read as one)
        for i, src in enumerate(ims):
            a = i * h + (g // 2 if i else 0); b = (i + 1) * h - (g - g // 2 if i < 2 else 0) + (H - 3 * h if i == 2 else 0); im.paste(src.crop((0, y0, W, y0 + (b - a))), (0, a))
        im.save(out + '.part', 'JPEG', quality=97, subsampling=2); os.replace(out + '.part', out); return 1
    for i, src in enumerate(ims):
        a = i * w + (g // 2 if i else 0); b = (i + 1) * w - (g - g // 2 if i < 2 else 0) + (W - 3 * w if i == 2 else 0); im.paste(src.crop((x0, 0, x0 + (b - a), H)), (a, 0))
    im.save(out + '.part', 'JPEG', quality=97, subsampling=2); os.replace(out + '.part', out); return 1


def assemble(tag, I, args):
    plates, words, out = [os.path.join(HERE, 'out/frames', x) for x in (f'{tag}_plates', f'{args.words_tag or tag}_words', f'final_{args.out_tag or args.words_tag or tag}')]
    os.makedirs(out, exist_ok=True); pf = page_frames(I); lo, hi = max(0, args.from_film), min(len(pf), args.to_film)
    jobs, conv, missing, second, n_clone = [], [], [], [], 0
    tiles, three = [], {}      # film frame -> the page frames of its three panels
    rows_at = set()      # v11 owner18 par: the film frames whose three plates are bands one over another
    for s in I['segments']:
        if s.get('panels'):
            for k in range(s['fb'] - s['fa']): three[s['film'] + k] = [s['fa'] + k] + [p + k for p in s['panels']]
            if s.get('rows'): rows_at.update(range(s['film'], s['film'] + s['fb'] - s['fa']))      # v11 owner18 par:
    plate_of = lambda q: next((x for x in (os.path.join(plates, f'f{q:06d}.jpg'), os.path.join(plates, f'f{q:06d}.png')) if os.path.exists(x)), None)
    for n in range(lo, hi):
        if n in three:
            srcs = [plate_of(q) for q in three[n]]
            if all(srcs): tiles.append((srcs, os.path.join(out, f'f{n:06d}.jpg'), n in rows_at))      # v11 owner18 par: (the third field)
            else: missing.extend(q for q, x in zip(three[n], srcs) if not x)
            continue
        p = pf[n]; jpg, png = os.path.join(plates, f'f{p:06d}.jpg'), os.path.join(plates, f'f{p:06d}.png'); w = os.path.join(words, f'f{p:06d}.png'); dst = os.path.join(out, f'f{n:06d}.jpg')
        if os.path.exists(w):
            if os.path.exists(png): jobs.append((png, w, dst, p))
            elif os.path.exists(jpg): jobs.append((jpg, w, dst, p)); second.append(p)      # words over a JPEG plate: the result is a JPEG of a JPEG
            else: missing.append(p)
        elif os.path.exists(jpg): _clone(jpg, dst); n_clone += 1
        elif os.path.exists(png): conv.append((png, dst))
        else: missing.append(p)
    t0 = time.time(); done = 0
    with ProcessPoolExecutor(max_workers=args.jobs) as ex:
        for r in ex.map(_compose, jobs, chunksize=8): done += r
        for r in ex.map(_to_jpeg, conv, chunksize=8): pass
        for r in ex.map(_tile, tiles, chunksize=8): pass
    print(f'film frames {lo}..{hi - 1}: {n_clone} without words (cloned), {len(conv)} without words from a lossless plate, {done} with words (composed in {time.time() - t0:.0f} s), {len(tiles)} of three panels, {len(missing)} plates missing', flush=True)
    if second: print(f'  NOTE {len(second)} frames have words over a JPEG plate (second-generation JPEG): render them again as PNG (tools/v10.py aside, then plates). Page frames:', _runs(second))
    if missing: print('  missing page frames:', _runs(missing))
    # every frame of the film must be a JPEG (a PNG under a .jpg name is read by Pillow and dropped by ffmpeg: found 29 Nov, 16:33)
    notjpg = []
    for n in range(lo, hi):
        d = os.path.join(out, f'f{n:06d}.jpg')
        if os.path.exists(d):
            with open(d, 'rb') as fh:
                if fh.read(2) != b'\xff\xd8': notjpg.append(n)
    print(f'  {hi - lo - len(notjpg) - len(missing)} of {hi - lo} film frames are JPEG files' + (f'; NOT JPEG: {_runs(notjpg)}' if notjpg else ''), flush=True)
    return len(missing) + len(second) + len(notjpg)


def _runs(xs):
    xs = sorted(xs); out = []; a = b = xs[0]
    for x in xs[1:]:
        if x == b + 1: b = x
        else: out.append((a, b)); a = b = x
    out.append((a, b)); return ', '.join(f'{a}-{b}' if b > a else str(a) for a, b in out[:40]) + (' ...' if len(out) > 40 else '')


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('cmd', choices=['info', 'plates', 'words', 'assemble', 'check', 'aside'])
    ap.add_argument('--root', default='versions/v10'); ap.add_argument('--tag', default='v10'); ap.add_argument('--only', default=''); ap.add_argument('--seg', default='')
    ap.add_argument('--words-tag', default=''); ap.add_argument('--out-tag', default=''); ap.add_argument('--wq', default='')      # a second set of words over the same picture: words --words-tag v10bare --wq titles=bare; assemble --words-tag v10bare
    ap.add_argument('--w', type=int, default=1920); ap.add_argument('--h', type=int, default=1080); ap.add_argument('--spp', type=int, default=0)      # a rough cut: --w 960 --h 540 --spp 10 --tag <its own>
    ap.add_argument('--q', default='sppscale=0.75'); ap.add_argument('--from-film', type=int, default=0); ap.add_argument('--to-film', type=int, default=10 ** 9); ap.add_argument('--jobs', type=int, default=8)
    args = ap.parse_args(); I = info(args.root)
    if args.cmd == 'info':
        print(f"film: {I['duration']:.3f} s, {I['frames']} frames, {len(I['segments'])} stretches, {len(I['film_shots'])} shots or parts of shots")
        for name, a, b, spp, pa, pb, i in I['film_shots']: print(f'  {a:8.3f} {b:8.3f} {b - a:6.3f}  {name:18s} page {pa:9.3f}-{pb:9.3f}  spp {spp}')
    elif args.cmd in ('plates', 'words'): render(args.root, args.tag, I, args, args.cmd)
    elif args.cmd == 'assemble': sys.exit(1 if assemble(args.tag, I, args) else 0)
    elif args.cmd == 'check':
        d = os.path.join(HERE, 'out/frames', f'{args.tag}_plates'); miss = [p for p in page_frames(I) if not os.path.exists(os.path.join(d, f'f{p:06d}.jpg')) and not os.path.exists(os.path.join(d, f'f{p:06d}.png'))]
        print(f"{I['frames'] - len(miss)} of {I['frames']} plates on disk" + (f'; missing page frames: {_runs(miss)}' if miss else ''))
    elif args.cmd == 'aside':
        d = os.path.join(HERE, 'out/frames', f'{args.tag}_plates'); old = os.path.join(HERE, 'out/frames', f'{args.tag}_plates_replaced', time.strftime('%H%M%S')); n = 0
        for a, b in ranges_for(I, set(args.only.split(',')) if args.only else None, set(map(int, args.seg.split(','))) if args.seg else None):
            for f in range(a, b):
                for ext in ('jpg', 'png'):
                    p = os.path.join(d, f'f{f:06d}.{ext}')
                    if os.path.exists(p): os.makedirs(old, exist_ok=True); os.replace(p, os.path.join(old, f'f{f:06d}.{ext}')); n += 1
        print(f'moved {n} plates aside to {old}')


if __name__ == '__main__':
    main()
