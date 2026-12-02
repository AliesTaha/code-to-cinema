#!/usr/bin/env python3
"""mplan.py: for tools/farm/film.sh (the multi-node film render). Runs on the Mac AND on the farm nodes: the same file, so that both sides count the same way.

  mplan.py manifest <project root> <snapshot> [--env]
      One JSON line: source_sha = a fingerprint of everything the picture is made from as it lies under <project root>: versions/<snapshot>/src and index.html,
      assets, data, node_modules/three, and the three tools the render depends on (tools/v10.py, tools/render.mjs, tools/farm/node/flags.json): every file's
      path, size and sha256. Two machines that print the same source_sha render from the same source. --env (on a node) adds what the node itself brings to the
      picture: the browser's version, the NVIDIA driver, the font configuration and the face it answers "DIN Condensed" with.
  mplan.py plan <view> <snapshot> [--only shots] [--seg 3,4] [--from-film a --to-film b] [--ranges a-b,c-d] [--sample N[:K]] [--frames 1,2,3]
                [--mix-full shot,shot --mix-scale 0.75]
      One JSON line: the film frames this render makes (film), the page frames it needs for them (frames, in page order: tools/v10.py's own cut list, the three
      panels of a three-panel stretch included), each page frame's sample scale (scales: 1, or --mix-scale outside the --mix-full shots: tools/full_v11.sh's mix),
      and the shots (film_shots). --frames: exactly these page frames and no film frames (control frames).

The cut list is tools/v10.py's, imported from <view>/tools, so that what it writes (edl.json, shots.json) lands in the view.
"""
import argparse, contextlib, hashlib, io, json, math, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

SKIP = {'.DS_Store', '__pycache__'}


def _files(root, rel):
    """Every file under root/rel (or the file itself), as (path relative to root, absolute path). Links are not followed: a link counts as its text."""
    top = os.path.join(root, rel)
    if os.path.isfile(top) or os.path.islink(top) and not os.path.isdir(top): yield rel, top; return
    for d, dirs, files in os.walk(top):
        dirs[:] = sorted(x for x in dirs if x not in SKIP)
        for f in sorted(files):
            if f in SKIP or f.endswith('.pyc'): continue
            p = os.path.join(d, f); yield os.path.relpath(p, root), p


def _sha(p):
    if os.path.islink(p): return 'link:' + os.readlink(p), 0
    h = hashlib.sha256(); n = 0
    with open(p, 'rb') as fh:
        while True:
            b = fh.read(1 << 20)
            if not b: break
            h.update(b); n += len(b)
    return h.hexdigest(), n


def manifest(root, snap, env=False):
    root = os.path.abspath(root); S = f'versions/{snap}'
    if not os.path.isdir(os.path.join(root, S, 'src')): sys.exit(f'{S} is not under {root}')
    todo = []
    for rel in (f'{S}/src', f'{S}/index.html', 'assets', 'data', 'node_modules/three', 'tools/v10.py', 'tools/render.mjs', 'tools/farm/node/flags.json'):
        if not os.path.lexists(os.path.join(root, rel)): sys.exit(f'{rel} is not under {root}')
        todo.extend(_files(root, rel))
    with ThreadPoolExecutor(16) as ex: got = list(ex.map(lambda x: _sha(x[1]), todo))
    lines = [f'{rel.replace(S + "/", "snapshot/", 1)}\t{n}\t{h}' for (rel, _), (h, n) in zip(todo, got)]; lines.sort()
    groups = {}
    for l in lines:
        k = l.split('/', 1)[0].split('\t')[0]; g = groups.setdefault(k, hashlib.sha256()); g.update((l + '\n').encode())
    # picture_sha: the same without tools/render.mjs and tools/v10.py. A frame in the store does not depend on those two (the browsers are driven by
    # node/drive.mjs; v10.py only assembles), so a render keeps its identity, and its frames, when somebody edits one of them between two starts.
    pict = [l for l in lines if not l.startswith(('tools/render.mjs\t', 'tools/v10.py\t'))]
    out = {'snapshot': snap, 'source_sha': hashlib.sha256('\n'.join(lines).encode()).hexdigest(), 'picture_sha': hashlib.sha256('\n'.join(pict).encode()).hexdigest(), 'files': len(lines), 'bytes': sum(n for _, n in got), 'parts': {k: g.hexdigest()[:16] for k, g in sorted(groups.items())}}
    if env:
        run = lambda c: (subprocess.run(c, shell=True, capture_output=True, text=True).stdout or '').strip()
        fc = os.environ.get('FONTCONFIG_FILE', '')
        out['env'] = {'chrome': run('"$FARM_CHROME" --version'), 'driver': run('nvidia-smi --query-gpu=driver_version --format=csv,noheader | sort -u | tr "\\n" " "').strip(),
                      'gpus': run('nvidia-smi --query-gpu=name --format=csv,noheader | sort | uniq -c | tr -s " " | tr "\\n" ";"'), 'node': run('node --version'),
                      'fonts_conf': _sha(fc)[0][:16] if fc and os.path.exists(fc) else '', 'din_condensed': run('fc-match "DIN Condensed" file family style 2>/dev/null | sed "s|.*/||"'),
                      'font_files': run('cd "$HALDEN_FARM/fonts" 2>/dev/null && sha256sum * 2>/dev/null | cut -c1-16,65- | tr "\\n" ";"')}
    return out


def plan(a):
    view = os.path.abspath(a.view); sys.path.insert(0, os.path.join(view, 'tools')); os.chdir(view)
    import v10
    assert os.path.abspath(v10.HERE) == view, f'tools/v10.py thinks the project is {v10.HERE}, not the view {view}'
    err = io.StringIO()
    with contextlib.redirect_stderr(err): I = v10.info(f'versions/{a.snapshot}')
    FPS = v10.FPS; pf = v10.page_frames(I); N = len(pf); three = {}
    for s in I['segments']:
        if s.get('panels'):
            for k in range(s['fb'] - s['fa']): three[s['film'] + k] = [s['fa'] + k] + [p + k for p in s['panels']]
    pages = lambda n: three.get(n, [pf[n]])
    if a.frames:
        film, need = [], sorted({int(x) for x in a.frames.split(',') if x.strip()})
    else:
        film = list(range(N))
        if a.only or a.seg:
            R = v10.ranges_for(I, set(a.only.split(',')) if a.only else None, set(map(int, a.seg.split(','))) if a.seg else None)
            ok = set(f for x, y in R for f in range(x, y)); film = [n for n in film if all(p in ok for p in pages(n))]
        lo, hi = max(0, a.from_film), min(N, a.to_film); film = [n for n in film if lo <= n < hi]
        if a.ranges:
            rs = [tuple(int(v) for v in r.split('-')) for r in a.ranges.split(',') if r.strip()]; film = [n for n in film if any(x <= n < y for x, y in rs)]
        if a.sample:      # every Nth block of 24 consecutive film frames (the Kth of each N): a spread of the whole film at 1/N of the cost
            Ns, K = (list(map(int, a.sample.split(':'))) + [0])[:2]; film = [n for n in film if (n // 24) % Ns == K]
        need = sorted({p for n in film for p in pages(n)})
    shots = sorted(I['shots'], key=lambda s: s[1]); first = lambda t: int(math.ceil(t * FPS - 1e-6))
    def shot_of(f):
        for name, sa, sb, spp in shots:
            if first(sa) <= f < first(sb): return name, spp
        return '', 48
    full = set(a.mix_full.split(',')) if a.mix_full else None
    scales = [1 if (full is None or shot_of(f)[0] in full) else a.mix_scale for f in need]
    spp = [shot_of(f)[1] for f in need]
    print(json.dumps({'snapshot': a.snapshot, 'film_frames': N, 'duration': I['duration'], 'stretches': len(I['segments']), 'three_panel_frames': len(three), 'film': film,
                      'film_pages': [pages(n) for n in film] if len(film) <= 20000 else [], 'frames': need, 'scales': scales, 'shot_spp': spp,
                      'film_shots': I['film_shots'], 'notes': [l for l in err.getvalue().splitlines() if l.strip()][:20]}))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('cmd', choices=['manifest', 'plan']); ap.add_argument('view'); ap.add_argument('snapshot')
    ap.add_argument('--env', action='store_true'); ap.add_argument('--only', default=''); ap.add_argument('--seg', default=''); ap.add_argument('--frames', default=''); ap.add_argument('--ranges', default='')
    ap.add_argument('--from-film', type=int, default=0); ap.add_argument('--to-film', type=int, default=10 ** 9); ap.add_argument('--sample', default='')
    ap.add_argument('--mix-full', default=''); ap.add_argument('--mix-scale', type=float, default=0.75)
    a = ap.parse_args()
    if a.cmd == 'manifest': print(json.dumps(manifest(a.view, a.snapshot, a.env)))
    else: plan(a)


if __name__ == '__main__':
    main()
