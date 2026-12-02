#!/usr/bin/env python3
"""speed_native.py: THE BODY OF THE FILM AT 1.25x, RENDERED AT 1.25x (1 Dec 2026; review24 faults 13, 14, 37; lab/v11/fix/speed/README.md).

tools/speed15.sh made the owner's 1.25x in the edit: every fifth frame of the 24 fps render was dropped, so every fourth step of a pan was 2 frames long
and the others 1 (judder), and each frame's motion blur was that of the slower film. This tool makes a SPED SNAPSHOT instead: a copy of a snapshot whose
page draws, for the body, the instants 1.25/24 s apart, each with a shutter 1.25 times as long in page time (the same 180 degrees of the frame that is
shown), so the farm renders whole frames 0..N of a shorter film and nothing is retimed afterwards.

  tools/speed_native.py make <snapshot> [--out <name>] [--rate 1.25] [--from-shot <first shot of the 1x ending, default out_back>] [--same-spp] [--dir versions]
      -> versions/<snapshot>x  (the name is printed), with
         src/film/speedmap.js   generated: the map (runs) and the cut list of the sped film
         src/film/story.js      two changes: `export let EDL`, and at its end: outside a browser (tools/v10.py info, the farm's plan) EDL is the sped cut list.
                                IN THE PAGE EDL IS THE TRUE ONE: the hall's clock, the count on the board and every scene read the film's time from it.
         index.html             render() and overlay() pass what they are asked through speedWarp(): page frame -> true page time, fps / rate, samples x rate
         speed.json             what the edit needs: A, B (film seconds of the body in the 1x film), the white second of both films, the bands
  tools/speed_native.py check <sped snapshot>      the map again from its files, and that every frame of the sped film has one source

THE GRID. The body is the film frames [FA, FB) of the 1x film (FA: the end of cell_intro, or the first shot that is not the opening's; FB: the start of
out_back). Sped frame g of the body shows the film instant FA + g x rate (in 1x frames, a fraction), wherever that falls in the cut list: so inside every
stretch the steps are exactly rate/24 s, a cut falls on a whole frame at the place where the sound (the 1x mix, atempo rate over the same seconds) has it,
to within one frame, and nothing drifts. The first frame of a stretch is 0, 1/4, 1/2, 3/4 or 1 frame into it (with 1.25).
THE NUMBERS. A stretch [fa, fb) of the body keeps its first page frame: its m sped frames are page frames fa .. fa+m-1 of the sped snapshot (inside the
range it had, so they meet nothing else), and the page draws page frame fa + j as the true page time (fa + d + j x rate) / 24. Panels likewise.
"""
import argparse, json, math, os, re, shutil, subprocess, sys
from fractions import Fraction as Fr

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PY = '/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python'
MARK = '// v11 owner speed:'


def info(root):
    r = subprocess.run([PY if os.path.exists(PY) else sys.executable, 'tools/v10.py', 'info', '--root', root], cwd=HERE, text=True, capture_output=True)
    if r.returncode != 0: sys.exit('speed_native: tools/v10.py info failed for ' + root + ': ' + (r.stderr or r.stdout)[-1500:])
    return json.load(open(os.path.join(HERE, root, 'edl.json')))


def body_of(I, from_shot):
    """(FA, FB, white): film frames of the body in the 1x film, exactly as tools/speed15.sh chose its seconds; the film frame at which end_card begins."""
    rows = I['film_shots']; fr = lambda t: int(round(t * 24))
    a = next((r[1] for r in rows if not r[0].startswith('o2_') and r[1] > 0), None)
    ai = next((r[2] for r in rows if r[0] == 'cell_intro'), None)
    if ai is not None: a = ai
    b = next((r[1] for r in rows if r[0] == from_shot), None)
    w = next((r[1] for r in rows if r[0] == 'end_card'), None)
    if a is None or b is None or w is None or not (0 < a < b <= w): sys.exit(f'speed_native: could not find the body (A={a} B={b} white={w})')
    return fr(a), fr(b), fr(w)


def plan(I, FA, FB, rate):
    """-> runs [[f0, m, p0 (a fraction), panel f0s...]], the sped cut list (page frames), the bands, the count of sped body frames."""
    runs, edl, M = [], [], 0
    for s in I['segments']:
        fa, n, film = s['fa'], s['fb'] - s['fa'], s['film']; pan = s.get('panels', []); raw = I['edl'][s['i']]; opt0 = raw[2] if len(raw) > 2 and isinstance(raw[2], dict) else {}
        parts = [(film, min(film + n, FA), False), (max(film, FA), min(film + n, FB), True), (max(film, FB), film + n, False)]
        for u, v, sped in parts:
            if v <= u: continue
            k0 = u - film; opt = {}
            if pan: opt['panels'] = [p + k0 for p in pan]
            if s.get('rows'): opt['rows'] = True
            if not sped:
                if 'slow' in opt0 and k0 == 0 and v - u == n: opt['slow'] = opt0['slow']
                edl.append([fa + k0, fa + k0 + (v - u), opt]); continue
            g0, g1 = math.ceil(Fr(u - FA) / rate), math.ceil(Fr(v - FA) / rate); m = g1 - g0; M += m
            if m <= 0: print(f'  note: stretch {s["i"]} ({v - u} frames of the body) falls between two frames of the sped film and is not shown', file=sys.stderr); continue
            d = FA + g0 * rate - u; assert 0 <= d < rate and (m - 1) * rate + d < v - u, (s['i'], d, m)
            for f0 in [fa + k0] + [p + k0 for p in pan]: runs.append([f0, m, Fr(f0) + d])
            if 'slow' in opt0: opt['slow'] = opt0['slow']
            edl.append([fa + k0, fa + k0 + m, opt])
    # no page frame of the sped snapshot may mean two things
    iv = sorted([(r[0], r[0] + r[1], 'sped') for r in runs] + [(a + 0, b + 0, '1x') for a, b, o in edl if not any(r[0] == a for r in runs)]
                + [(p, p + (b - a), '1x') for a, b, o in edl if not any(r[0] == a for r in runs) for p in o.get('panels', [])])
    for x, y in zip(iv, iv[1:]):
        if y[0] < x[1] and not (x[2] == '1x' and y[2] == '1x'): sys.exit(f'speed_native: page frames {y[0]}..{min(x[1], y[1]) - 1} would be both {x[2]} and {y[2]}: this cut list shows the same page frames twice; the in-place numbering does not fit it')
    return runs, edl, M


JS = r'''// speedmap.js: GENERATED by tools/speed_native.py (do not edit; make the sped snapshot again). %(about)s
%(mark)s the body of the film is drawn at %(rate_s)sx: page frame f of a run [f0, f0 + m) is the true page time (p0 + (f - f0) x rate) / 24
export const SPEED = %(speed)s;
// [f0, m, p0]: the first page frame of the run in this snapshot's numbering, its frames, the true page frame (a fraction) of the first
export const RUNS = %(runs)s;
// the cut list of the sped film, in page seconds of this snapshot's numbering (what tools/v10.py info and the farm's plan read: story.js, last lines)
export const SPED_EDL = %(edl)s;
// what the page is asked for ({ t, frame, fps, spp, ... }) -> what it draws: the true instant, a frame interval of rate/24 s (the shutter is a fraction of the
// interval that is SHOWN: 180 degrees of a frame that covers rate/24 s of the scene), and the shot's samples times the rate (the same spacing of the sub-frames
// along a moving thing's path as at 1x). `frame` stays the number of the frame in this snapshot (the grain and the sampling patterns are numbered by it).
export function speedWarp(o) { const x = o.t * 24;
  for (const [f0, m, p0] of RUNS) if (x >= f0 - 1e-6 && x < f0 + m - 1e-6) { const p = p0 + (x - f0) * SPEED.rate;
    // (an instant that is not a whole page frame is moved 1 microsecond on: the scenes change set-up half a frame before a whole frame, `t >= cut`, and a sped frame
    //  can stand exactly there: it is then surely the new set-up's, whatever the rounding. A whole page frame is the very number the 1x film hands the page.)
    return { ...o, t: p / 24 + (Math.abs(p - Math.round(p)) < 1e-9 ? 0 : 1e-6), fps: (o.fps || 24) / SPEED.rate, sppMul: SPEED.sppMul, speedFrom: o.t }; }
  return o; }
// THE SHUTTER NEVER STRADDLES A CHANGE OF SET-UP (1 Dec, review25: one-frame ghosts at cuts). film.js keeps a frame's sub-frames inside its SHOT; but many shots
// change set-up inside themselves, and the scenes put those changes half a frame before a whole page frame, where no shutter of the 1x film reaches (frames stand on
// whole page frames, the shutter is a quarter frame each side). A sped frame stands on quarter frames with a shutter of 0.3125 each side: frames next to such a
// change exposed both set-ups. So, for every frame of a run, after the film's onFrame, the film's own camera is asked for at the two ends of the frame's shutter
// (calls of onSubframe: poses only, nothing is drawn); if it differs there, the interval is halved towards the larger difference until it is a 250th of a frame
// wide: a camera that MOVES differs less and less, a camera that is CUT still differs as much (3 cm, 1.5 degrees or 2 percent of the focal length): that is a cut,
// wherever in the shutter it lies (also inside a slowed stretch, whose scene does not stand on half page frames). The frame's sub-frames are kept on the side that
// holds the frame's own instant: the frame belongs to the set-up that has begun at its instant, as a frame belongs to its shot. Each clamp is said on the console
// (`speedclamp {...}`) and kept in guard.log.
export function speedGuard(engine, film) { const inner = film.onSubframe, frame0 = film.onFrame, log = []; let lim = null;
  const jump = (a, b) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), q = Math.abs(a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6]), ang = 2 * Math.acos(Math.min(1, q)) * 180 / Math.PI;
    return Math.max(d / 0.03, ang / 1.5, Math.abs(a[7] / b[7] - 1) / 0.02); };
  const limits = ctx => { const L = engine.lens, c = ctx.t * 24, span = L.shutter / ctx.fps * 24, ph = (L.shutterPhase || 0) * span, lo0 = c - span / 2 + ph, hi0 = c + span / 2 + ph, cuts = [], keep = [ctx.sample, ctx.ts]; let probes = 0;
    const cam = e => { ctx.sample = 0; inner((e - ph) / 24, ctx); probes++; const k = engine.camera; return [k.position.x, k.position.y, k.position.z, k.quaternion.x, k.quaternion.y, k.quaternion.z, k.quaternion.w, L.focal]; };
    const find = (x0, s0, x1, s1, depth) => { if (x1 - x0 < 0.004 || jump(s0, s1) < 1) return; let a = x0, sa = s0, b = x1, sb = s1;
      while (b - a > 0.004) { const m = (a + b) / 2, sm = cam(m); if (jump(sa, sm) >= jump(sm, sb)) { b = m; sb = sm; } else { a = m; sa = sm; } }
      if (jump(sa, sb) < 1) return; cuts.push((a + b) / 2);
      if (depth < 2) { if (a - x0 > 0.01) find(x0, s0, a - 0.004, cam(a - 0.004), depth + 1); if (x1 - b > 0.01) find(b + 0.004, cam(b + 0.004), x1, s1, depth + 1); } };
    find(lo0, cam(lo0), hi0, cam(hi0), 0); ctx.sample = keep[0]; ctx.ts = keep[1]; if (!cuts.length) return null;
    let lo = -Infinity, hi = Infinity; for (const p of cuts) { if (p <= c + 0.003) lo = Math.max(lo, p); else hi = Math.min(hi, p); }
    return { lo, hi, ph, cuts: cuts.sort((x, y) => x - y).map(x => +x.toFixed(3)), c, half: span / 2, probes }; };
  const note = ctx => { if (lim) { const e = { frame: ctx.frame, at: +lim.c.toFixed(3), shutter: [+(lim.c - lim.half + lim.ph).toFixed(3), +(lim.c + lim.half + lim.ph).toFixed(3)], cuts: lim.cuts }; log.push(e); return e; } return null; };
  const onFrame = async (t, ctx) => { lim = null; await frame0(t, ctx); if (ctx.speedFrame && ctx.spp > 1) { lim = limits(ctx); const e = note(ctx); if (e) console.log('speedclamp ' + JSON.stringify(e)); } };
  const onSubframe = (ts, ctx) => { if (lim) { const e = Math.min(Math.max(ts * 24 + lim.ph, lim.lo + 0.004), lim.hi - 0.004); ts = (e - lim.ph) / 24; ctx.ts = ts; } inner(ts, ctx); };
  const probe = ctx => { lim = limits(ctx); note(ctx); lim = null; };      // (the scan's quick way: the cameras alone, without the frame's onFrame)
  return { onFrame, onSubframe, probe, log }; }
// every frame of the runs whose shutter holds a change of set-up, without drawing anything (index.html __film.speedScan; tools/render.mjs eval): [{frame, at, shutter, cuts}].
// lensOf (t -> { shutter, shutterPhase } of the shot at t) given: the quick way, without each frame's onFrame (the cameras do not need it); without it: the whole onFrame.
export async function speedScan(engine, guard, from = 0, to = 1e9, lensOf = null) { const n0 = guard.log.length, ctx = engine.ctx;
  for (const [f0, m] of RUNS) for (let f = Math.max(f0, from); f < Math.min(f0 + m, to); f++) { const o = speedWarp({ t: f / 24, frame: f, fps: 24 });
    ctx.fps = o.fps; ctx.t = o.t; ctx.frame = f; ctx.spp = 16; ctx.sample = 0; ctx.ts = o.t; ctx.speedFrame = true;
    if (lensOf) { Object.assign(engine.lens, lensOf(o.t)); guard.probe(ctx); } else await guard.onFrame(o.t, ctx); }
  ctx.speedFrame = false; return guard.log.slice(n0); }
// the shots in THIS snapshot's page-frame numbers, for a tool outside the browser (shots.js, last lines): a shot's part inside a run begins on the first sped frame
// whose instant it holds; what of it lies outside the runs keeps its numbers. One shot may be several pieces of the same name.
export function spedShots(SHOTS) { const out = [], R = SPEED.rate, iv = RUNS.map(([f0, m]) => [f0, f0 + m]).sort((a, b) => a[0] - b[0]);
  for (const s of SHOTS) { const a = s.a * 24, b = s.b * 24;
    for (const [f0, m, p0] of RUNS) { const j0 = Math.max(0, Math.ceil((a - p0) / R - 1e-6)), j1 = Math.min(m, Math.ceil((b - p0) / R - 1e-6)); if (j1 > j0) out.push({ ...s, a: (f0 + j0) / 24, b: (f0 + j1) / 24 }); }
    let x = a; for (const [u, v] of iv) { if (v <= x || u >= b) continue; if (u > x) out.push({ ...s, a: x / 24, b: u / 24 }); x = Math.max(x, v); } if (x < b - 1e-6) out.push({ ...s, a: x / 24, b: b / 24 }); }
  return out; }
'''


def make(a):
    rate = Fr(a.rate); src = os.path.join(a.dir, a.snap); name = a.out or a.snap + 'x'; dst = os.path.join(a.dir, name)
    if rate <= 1 or rate > 2: sys.exit('speed_native: --rate between 1 and 2')
    if not os.path.isdir(os.path.join(HERE, src, 'src')): sys.exit('speed_native: no snapshot ' + src)
    if os.path.exists(os.path.join(HERE, src, 'src/film/speedmap.js')): sys.exit('speed_native: ' + src + ' is itself a sped snapshot')
    I = info(src); FA, FB, WH = body_of(I, a.from_shot); runs, edl, M = plan(I, FA, FB, rate)
    if os.path.exists(os.path.join(HERE, dst)):
        if not os.path.exists(os.path.join(HERE, dst, 'speed.json')): sys.exit('speed_native: ' + dst + ' exists and is not a sped snapshot: not touched')
        shutil.rmtree(os.path.join(HERE, dst))
    r = subprocess.run(['cp', '-Rc', os.path.join(HERE, src), os.path.join(HERE, dst)])      # an APFS clone: no bytes; the links to assets, data, node_modules stay links
    if r.returncode != 0: sys.exit('speed_native: could not copy the snapshot')
    for f in ('edl.json', 'shots.json'):
        if os.path.exists(os.path.join(HERE, dst, f)): os.remove(os.path.join(HERE, dst, f))
    fl = lambda x: float(x) if Fr(x).denominator != 1 else int(x)
    sec = lambda e: [e[0] / 24, e[1] / 24] + ([{**e[2], **({'panels': [p / 24 for p in e[2]['panels']]} if 'panels' in e[2] else {})}] if e[2] else [])
    speed = {'rate': fl(rate), 'sppMul': 1 if a.same_spp else fl(rate), 'from': a.snap, 'filmFrames1x': [FA, FB], 'bodyFrames': M}
    js = JS % {'about': f'From {src}: film frames {FA}..{FB - 1} of the 1x film ({(FB - FA) / 24:.3f} s) are {M} frames here ({M / 24:.3f} s).', 'mark': MARK, 'rate_s': str(fl(rate)),
               'speed': json.dumps(speed), 'runs': json.dumps([[r[0], r[1], fl(r[2])] for r in runs]), 'edl': json.dumps([sec(e) for e in edl])}
    open(os.path.join(HERE, dst, 'src/film/speedmap.js'), 'w').write(js)
    # story.js: the cut list a tool reads outside a browser is the sped one; the page keeps the true one
    p = os.path.join(HERE, dst, 'src/film/story.js'); s = open(p).read()
    if s.count('export const EDL = [') != 1: sys.exit('speed_native: story.js has no single `export const EDL = [`')
    s = s.replace('export const EDL = [', f'export let EDL = [      {MARK} (`let`: see the last lines of this file)\n ', 1)
    s += (f"\n{MARK} THIS IS A SPED SNAPSHOT (tools/speed_native.py; src/film/speedmap.js). Outside a browser (tools/v10.py info, the farm's plan, the edit tools) the cut list is the\n"
          f"// sped film's, in this snapshot's page-frame numbers. In the page EDL stays the true cut list above: the film's clock, the board's count and filmTime() read it,\n"
          f"// and the page is handed true page times (index.html speedWarp). The SOUND is always built from the snapshot this was made from, never from this one.\n"
          f"import {{ SPED_EDL }} from './speedmap.js';\nif (typeof window === 'undefined') EDL = SPED_EDL;\n")
    open(p, 'w').write(s)
    p = os.path.join(HERE, dst, 'src/film/shots.js'); s = open(p).read()
    if 'export const SHOTS = [' not in s: sys.exit('speed_native: shots.js has no `export const SHOTS = [`')
    s += (f"\n{MARK} A SPED SNAPSHOT: outside a browser (tools/v10.py info, the farm's plan) the shots stand in this snapshot's page-frame numbers (speedmap.js spedShots), so the\n"
          f"// shot table names every frame by the shot that is DRAWN in it. In the page SHOTS is untouched.\n"
          f"import {{ spedShots }} from './speedmap.js';\nif (typeof window === 'undefined') {{ const S_ = spedShots(SHOTS); SHOTS.length = 0; SHOTS.push(...S_); }}\n")
    open(p, 'w').write(s)
    # index.html: the two doors of the page
    p = os.path.join(HERE, dst, 'index.html'); h = open(p).read()
    reps = [("import { buildFilm } from '/src/film/film.js';", f"import {{ buildFilm }} from '/src/film/film.js';\nimport {{ speedWarp, speedGuard, speedScan }} from '/src/film/speedmap.js';      {MARK}"),
            ("async render(o) { await ready; const s = await engine.renderFrame({ ...o, spp: o.spp || Math.max(8, Math.round(window.film.sppFor(o.t) * (+q.get('sppscale') || 1))) });",
             f"async render(o) {{ await ready; o = speedWarp(o); engine.ctx.speedFrame = o.speedFrom !== undefined; /* {MARK[3:]} the true instant, the longer shutter, the samples */ const s = await engine.renderFrame({{ ...o, spp: o.spp || Math.max(8, Math.round(window.film.sppFor(o.t) * (+q.get('sppscale') || 1) * (o.sppMul || 1))) }});"),
            ("engine.onFrame = film.onFrame; engine.onSubframe = film.onSubframe;", f"const guard = speedGuard(engine, film); window.__speedGuard = guard; engine.onFrame = guard.onFrame; engine.onSubframe = guard.onSubframe; /* {MARK[3:]} no sub-frame across a change of set-up (speedmap.js) */"),
            ("window.__film = { ready, info: { duration: 176, fps: 24, shots: [] },", f"window.__film = {{ ready, info: {{ duration: 176, fps: 24, shots: [] }},\n  async speedScan(a, b, whole) {{ await ready; const {{ shotAt }} = await import('/src/film/shots.js'), {{ memAt }} = await import('/src/film/story.js'); return speedScan(engine, window.__speedGuard, a, b, whole ? null : t => {{ const m = memAt(t), s = shotAt(m ? m.t : t); return {{ shutter: s.shutter ?? 0.5, shutterPhase: s.shutterPhase ?? 0 }}; }}); }},      {MARK}"),
            ("async overlay(o) { await ready; const c = engine.ctx;", f"async overlay(o) {{ await ready; o = speedWarp(o); /* {MARK[3:]} */ const c = engine.ctx;")]
    for old, new in reps:
        if h.count(old) != 1: sys.exit('speed_native: index.html is not the page this tool knows (not found once: ' + old[:60] + ' ...)')
        h = h.replace(old, new, 1)
    open(p, 'w').write(h)
    # the sped film, as tools/v10.py reads it
    J = info(dst); want = I['frames'] - (FB - FA) + M
    if J['frames'] != want: sys.exit(f"speed_native: the sped film has {J['frames']} frames, {want} expected")
    # the shot table of the sped film must name every frame by the shot that holds its instant in the snapshot it was made from
    pf1 = []
    for s_ in I['segments']: pf1.extend(range(s_['fa'], s_['fb']))
    sh1 = sorted(I['shots'], key=lambda q: q[1]); name1 = lambda pg: max((q for q in sh1 if q[1] * 24 <= pg + 1e-6), key=lambda q: q[1])[0]
    rows = {}
    for nm, fa_, fb_, *_ in J['film_shots']:
        for n in range(round(fa_ * 24), round(fb_ * 24)): rows.setdefault(n, []).append(nm)
    wrong = 0
    for n in range(J['frames']):
        x = n if n < FA else (FA + (n - FA) * rate if n < FA + M else n - M + (FB - FA)); k = int(math.floor(x + 1e-9)); want = name1(pf1[k] + float(x - k))
        if rows.get(n) != [want]: wrong += 1
    if wrong: sys.exit(f'speed_native: the shot table of the sped snapshot names {wrong} frames by another shot than the one drawn in them')
    bands = [{'film': s['film'], 'frames': s['fb'] - s['fa'], 'pages': [s['fa']] + s['panels']} for s in J['segments'] if s.get('rows')]
    out = {'from': a.snap, 'name': name, 'rate': fl(rate), 'sppMul': speed['sppMul'], 'A': FA / 24, 'B': FB / 24, 'white_1x': WH / 24, 'frames_1x': I['frames'],
           'body_frames_1x': FB - FA, 'body_frames': M, 'white': (WH - (FB - FA) + M) / 24, 'frames': J['frames'], 'duration': J['frames'] / 24, 'runs': len(runs), 'bands': bands,
           'first_frame_offsets': sorted({str(r[2] - r[0]) for r in runs})}
    json.dump(out, open(os.path.join(HERE, dst, 'speed.json'), 'w'), indent=1)
    print(f"speed_native: {dst}: body {FA / 24:.3f}-{FB / 24:.3f} s of {a.snap} ({FB - FA} frames) -> {M} frames at {fl(rate)}x in {len(runs)} runs; film {J['frames']} frames, {J['frames'] / 24:.3f} s; white at {out['white']:.3f} s", file=sys.stderr)
    print(name)


def check(a):
    root = os.path.join(a.dir, a.snap); S = json.load(open(os.path.join(HERE, root, 'speed.json'))); J = info(root)
    js = open(os.path.join(HERE, root, 'src/film/speedmap.js')).read(); runs = json.loads(re.search(r'export const RUNS = (.*);', js).group(1)); rate = S['rate']
    I = info(os.path.join(a.dir, S['from'])); FA, FB = round(S['A'] * 24), round(S['B'] * 24); pf1 = []
    for s in I['segments']: pf1.extend(range(s['fa'], s['fb']))
    pfx = []
    for s in J['segments']: pfx.extend(range(s['fa'], s['fb']))
    bad = 0; worst = 0.0
    for n, f in enumerate(pfx):
        run = next((r for r in runs if r[0] <= f < r[0] + r[1]), None); true = run[2] + (f - run[0]) * rate if run else f
        x = n if n < FA else (FA + (n - FA) * rate if n < FA + S['body_frames'] else n - S['body_frames'] + (FB - FA))      # the 1x film instant this frame must show
        k = int(math.floor(x + 1e-9)); want = pf1[k] + (x - k)
        if abs(true - want) > 1e-6: bad += 1; worst = max(worst, abs(true - want))
    print(f"check {root}: {len(pfx)} frames, {len(runs)} runs; frames whose page instant is not the 1x film's at that film time: {bad}" + (f' (worst {worst:.3f} frames)' if bad else ''))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('cmd', choices=['make', 'check']); ap.add_argument('snap'); ap.add_argument('--out', default=''); ap.add_argument('--rate', default=os.environ.get('HALDEN_SPEED', '1.25'))
    ap.add_argument('--from-shot', default=os.environ.get('HALDEN_SLOW_FROM', 'out_back')); ap.add_argument('--same-spp', action='store_true'); ap.add_argument('--dir', default='versions')
    a = ap.parse_args(); (make if a.cmd == 'make' else check)(a)
