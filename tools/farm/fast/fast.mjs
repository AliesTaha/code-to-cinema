// fast.mjs: runs ON the farm node. The fast render of a list of frames: one browser per GPU, ONE page build per browser for the whole run, frames dealt out
// while it runs so that every browser works until the last frame, the words made in the same pages. Written 29 Nov 2026 (lab/v11/farm/speed/README.md).
//
//   node fast.mjs --plan <plan.json> --root <tree to serve> --plates <dir> --words <dir> [--w 960 --h 540 --spp 10 --q ""] [--gpus 0,1,..] [--per-gpu 1]
//                 [--words-mode inline|existing|none] [--chunk 4] [--flush 1] [--summary <file>] [--fmt jpg|png]
//   (tools/farm/fast/node_run.sh makes the plan with tools/v10.py's own cut list and calls this; use that.)
//
// What is the same as tools/render.mjs (the present path), on purpose:
//   the browser's command line, viewport and page address (lib.mjs), the call that renders a frame (window.__film.render with the same object), the call that
//   encodes it (canvas.toDataURL(type, 0.97)), the rule for PNG (a frame that has words) against JPEG, the call that makes the words (window.__film.overlay).
//   So a frame's file is the same bytes: checked by hashing whole runs against the builder's (README).
// What is different:
//   1 one page build per browser (the present path: one per session of 240 frames, 29 for the rough cut);
//   2 the frames are dealt while the run goes: each browser starts on its own stretch of the film (consecutive frames, so it stays in one scene), and one that
//     runs out takes half of what the most loaded one still has. Nobody waits at the end; a browser that dies is started again and its frames go back;
//   3 the words are made in the SAME page, for the next frame, while the GPU is still drawing the present one (the page for the picture and the page for the
//     words differ only in a switch the words do not read: checked, and the words' files hash the same). No separate pass of 44 page builds;
//   4 a frame's bytes go from the page straight to this tool's own server (PUT, same origin) and a whole chunk of frames is one call through the DevTools
//     protocol, not one per frame. (This saves about 1 % only: the read-back, the encode and the hand-off were 9 ms of a 720 ms frame. See README.)
//   5 the page sends its queued commands to the GPU at the start of every sub-frame (gl.flush): the GPU starts on a frame while the page is still issuing it.
import fs from 'node:fs';
import path from 'node:path';
import { fork, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { arg as A, launchArgs, viewport, pageUrl, serve, gpusPci, pinEnv, launchFlavour } from './lib.mjs';

const argv = process.argv.slice(2), arg = (k, d) => A(argv, k, d);
const SELF = fileURLToPath(import.meta.url), FPS = 24;
const W = +arg('w', 1920), H = +arg('h', 1080), SPP = +arg('spp', 0), Q = arg('q', '') === true ? '' : arg('q', '');
const ROOT = path.resolve(arg('root', '.')), PLATES = path.resolve(arg('plates', 'plates')), WORDS = path.resolve(arg('words', 'words'));
// frames handed to a browser at a time (it holds two such chunks): 4 for cheap frames (a rough cut: about 0.6 s each), 1 for dear ones (full quality: 4 to 13 s each), so that
// little is in a browser's hands when the others have nothing left
const WMODE = arg('words-mode', 'inline'), CHUNK = +arg('chunk', 0) || (W * H * (SPP || 48) > 960 * 540 * 16 ? 1 : 4), FLUSH = arg('flush', '1') !== '0', FMT = arg('fmt', 'jpg');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const fname = (f, ext) => `f${String(f).padStart(6, '0')}.${ext}`;

// ============================================================ a worker: one browser =====================================================================
if (arg('worker', false)) {
  const puppeteer = (await import('puppeteer-core')).default;
  const ID = arg('id', '0'), send = m => new Promise(r => process.send(m, r));
  const ENV_ARGS = process.env.HALDEN_CHROME_ARGS ? JSON.parse(process.env.HALDEN_CHROME_ARGS) : null, REQUIRE = process.env.HALDEN_REQUIRE_RENDERER || '';
  const T0 = Date.now(); let browser = null;
  const die = async (why) => { try { await send({ type: 'dead', why: String(why).slice(0, 600) }); } catch {} try { await browser?.close(); } catch {} process.exit(1); };
  process.on('disconnect', () => process.exit(1));
  try {
    // the page PUTs  /__put/p/<file>  (a plate) or  /__put/w/<file>  (words): base64 text, exactly what toDataURL gave after its comma; written whole, then renamed
    const { server, port } = await serve(ROOT, async (key, buf) => { const [kind, name] = key.split('/'); const dir = kind === 'w' ? WORDS : PLATES;
      if (!/^f\d{6}\.(jpg|png)$/.test(name)) throw new Error('bad name ' + name); const f = path.join(dir, name);
      await fs.promises.writeFile(f + '.part', Buffer.from(buf.toString('latin1'), 'base64')); await fs.promises.rename(f + '.part', f); });
    browser = await puppeteer.launch({ executablePath: process.env.HALDEN_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 7200e3, args: launchArgs(W, H, ENV_ARGS, +arg('launch-v', 1)) });
    const page = await browser.newPage(); await page.setViewport(viewport(W, H));
    const stat = { n: 0, ms: 0, calls: 0, tris: 0, spp: 0 }; let pageErr = null;
    page.on('console', m => { const t = m.text(); if (t.startsWith('frame ')) { try { const o = JSON.parse(t.slice(6)); stat.n++; stat.ms += o.ms; stat.calls += o.calls; stat.tris += o.tris; stat.spp += o.spp; } catch {} } });
    page.on('pageerror', e => { pageErr = e.message; });
    const t1 = Date.now();
    await page.goto(pageUrl(port, 'index.html', W, H, Q), { waitUntil: 'load', timeout: 7200e3 });
    await page.waitForFunction('window.__film && window.__film.ready', { timeout: 7200e3 });
    await page.evaluate(async () => { await window.__film.ready; });
    const rs = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info'); const r = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; g && g.getExtension('WEBGL_lose_context')?.loseContext(); return r; });
    if (REQUIRE && !new RegExp(REQUIRE).test(rs)) throw new Error(`renderer does not match ${REQUIRE}: ${rs}`);
    if (pageErr) throw new Error('page error while building: ' + pageErr);
    // the loop that runs inside the page, one call per chunk of frames
    await page.evaluate((opt) => {
      const c = document.getElementById('film'); let pre = null;      // the words of the frame that comes next, made early
      if (opt.flush) { const e = window.engine, gl = e.renderer.getContext(), old = e.onSubframe; e.onSubframe = (ts, ctx) => { gl.flush(); if (old) old(ts, ctx); }; }
      const put = async (key, b64) => { const r = await fetch('/__put/' + key, { method: 'PUT', body: b64 }); if (!r.ok) throw new Error('put ' + key + ' ' + r.status); };
      const wordsOf = f => window.__film.overlay({ t: f / opt.fps, frame: f, fps: opt.fps, width: opt.W, height: opt.H });
      window.__fast = async (jobs, nextF) => { const out = [], pend = [];
        for (let i = 0; i < jobs.length; i++) { const j = jobs[i], f = j.f, t0 = performance.now(), name = 'f' + String(f).padStart(6, '0'); let hasWords = !!j.words, wb64 = null;
          if (opt.inline) { wb64 = pre && pre.f === f ? pre.b64 : await wordsOf(f); pre = null; hasWords = !!wb64; if (wb64) await put('w/' + name + '.png', wb64); }
          const t1 = performance.now();
          await window.__film.render({ t: f / opt.fps, spp: opt.spp, width: opt.W, height: opt.H, frame: f, fps: opt.fps });
          const t2 = performance.now(), nf = i + 1 < jobs.length ? jobs[i + 1].f : nextF;
          if (opt.inline && nf !== null && nf !== undefined) pre = { f: nf, b64: await wordsOf(nf) };      // CPU work, while the GPU draws this frame
          const t3 = performance.now(), png = hasWords || opt.fmt === 'png';
          // a lost graphics context must never pass as a frame (tools/render.mjs, 29 Nov): asking three's own canvas for 'webgl2' returns its context
          const g = c.getContext('webgl2'); if (!g || g.isContextLost()) throw new Error('the WebGL context was LOST before frame ' + f);
          const b64 = c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.97).split(',')[1]; const t4 = performance.now();
          if (g.isContextLost()) throw new Error('the WebGL context was LOST at frame ' + f);
          pend.push(put('p/' + name + (png ? '.png' : '.jpg'), b64)); if (pend.length > 2) await pend.shift();
          out.push([f, hasWords ? 1 : 0, Math.round(t1 - t0), Math.round(t2 - t1), Math.round(t3 - t2), Math.round(t4 - t3)]);
        }
        await Promise.all(pend); return out; };
    }, { fps: FPS, spp: SPP, W, H, inline: WMODE === 'inline', flush: FLUSH, fmt: FMT });
    await send({ type: 'ready', build_ms: Date.now() - t1, launch_ms: t1 - T0, renderer: rs });
    let next = null;      // the chunk after this one, asked for early so that the page can make its first frame's words ahead
    const ask = () => new Promise(res => { process.once('message', res); process.send({ type: 'want' }); });
    let cur = await ask();
    while (cur && cur.type === 'job') {
      next = await ask();      // may be { type: 'done' }: then there is no next frame
      const t0 = Date.now();
      const rows = await page.evaluate((jobs, nf) => window.__fast(jobs, nf), cur.frames, next && next.type === 'job' ? next.frames[0].f : null);
      if (pageErr) throw new Error('page error: ' + pageErr);
      for (const r of rows) if (WMODE === 'inline' && !r[1]) { const w = path.join(WORDS, fname(r[0], 'png')); if (fs.existsSync(w)) { fs.mkdirSync(path.join(WORDS, '_stale'), { recursive: true }); fs.renameSync(w, path.join(WORDS, '_stale', path.basename(w))); } }
      await send({ type: 'rows', rows, wall: Date.now() - t0, stat: { ...stat } }); stat.n = stat.ms = stat.calls = stat.tris = stat.spp = 0;
      cur = next;
    }
    await browser.close(); server.close(); process.exit(0);
  } catch (e) { await die(e && e.message || e); }
}

// ============================================================ the coordinator ===========================================================================
else {
  const T0 = Date.now(); const plan = JSON.parse(fs.readFileSync(arg('plan'), 'utf8'));
  fs.mkdirSync(PLATES, { recursive: true }); fs.mkdirSync(WORDS, { recursive: true });
  const pci = await gpusPci(); const use = arg('gpus', '') ? String(arg('gpus')).split(',').map(Number) : Object.keys(pci).map(Number).sort((a, b) => a - b); const PER = +arg('per-gpu', 1);
  // the browsers are started as the tools/render.mjs beside this tree starts its own (lib.mjs launchFlavour)
  const renderMjs = arg('render-mjs', '') || path.join(path.dirname(ROOT), '..', 'tools', 'render.mjs'); const LV = launchFlavour(renderMjs); let warn = '';
  if (!LV.known) { warn = `the launch call of ${renderMjs} is not one this driver knows (${LV.sha}): the browsers may not be started exactly as the present tool starts them; bring tools/farm/fast/lib.mjs launchArgs() up to date`; log('WARNING ' + warn); }
  argv.push('--launch-v', String(LV.v));
  // what is to do: a frame whose plate is on disk is not rendered again (a JPEG plate of a frame that has words does not count: tools/v10.py's rule)
  const has = f => { const j = fs.existsSync(path.join(PLATES, fname(f, 'jpg'))), p = fs.existsSync(path.join(PLATES, fname(f, 'png'))), w = fs.existsSync(path.join(WORDS, fname(f, 'png'))); return p || (j && !w); };
  const all = plan.frames.map((f, i) => ({ f, wt: plan.weights ? plan.weights[i] : 1, cut: plan.cut ? !!plan.cut[i] : false, words: WMODE === 'existing' && fs.existsSync(path.join(WORDS, fname(f, 'png'))) }));
  const todo = all.filter(o => !has(o.f)); const total = todo.length;
  todo.forEach((o, i) => { if (i === 0 || todo[i - 1].f !== o.f - 1) o.cut = true; });      // a gap (frames already on disk, another stretch) is a place to begin as good as a cut
  // A browser should begin a stretch of frames at a CUT (the first frame of a shot) and render the shot in order from there: some shots of the film are not a pure
  // function of time (a frame depends a little on what the same page drew before it: README), so a browser that jumps into the middle of a shot gives slightly
  // different frames from one that came through it in order. snap() moves a wanted place to the nearest cut within tol frames, or says there is none (-1).
  const snap = (want, lo, hi, tol) => { for (let k = 0; k <= tol; k++) { for (const i of [want - k, want + k]) if (i > lo && i < hi && todo[i].cut) return i; } return -1; };
  const MINSPLIT = +arg('min-split', 24), starts = [];      // a shot is split between two browsers only when at least this many of its frames are left (the end of a run)
  log(`fast: ${plan.frames.length} frames in the plan, ${total} to render, ${W}x${H}, spp ${SPP || 'each shot its own'}, q "${Q}", words ${WMODE}, GPUs [${use}] x ${PER}, chunk ${CHUNK}, flush ${FLUSH ? 'each sub-frame' : 'no'}, flags ${process.env.HALDEN_CHROME_ARGS || '(the Mac\'s)'}, browser started as tools/render.mjs does (launch call ${LV.v}${LV.v >= 2 ? ', with --disable-gpu-watchdog' : ''})`);
  const workers = use.flatMap(g => Array.from({ length: PER }, (_, k) => ({ g, k, id: `g${g}_${k}`, span: null, busy: [], frames: 0, tries: 0, state: 'new', stolen: 0, ms: { words: 0, issue: 0, next: 0, wait: 0 }, wall: 0 })));
  // every browser gets a stretch of consecutive frames of about the same weight (a frame's weight is its sample count)
  const sumW = todo.reduce((a, o) => a + o.wt, 0); { let i = 0, acc = 0; const tol = Math.floor(todo.length / workers.length * 0.35);
    workers.forEach((w, k) => { const a = i, lim = sumW * (k + 1) / workers.length; while (i < todo.length && (acc + todo[i].wt / 2 <= lim || k === workers.length - 1)) acc += todo[i++].wt;
      if (k < workers.length - 1 && i < todo.length) { const c = snap(i, a, todo.length, tol); if (c >= 0) { while (i < c) acc += todo[i++].wt; while (i > c) acc -= todo[--i].wt; } }
      w.span = { a, b: i }; if (i > a) starts.push({ frame: todo[a].f, browser: w.id, at_a_cut: !!todo[a].cut, why: 'first' }); }); }
  const perFrame = [];      // [frame, browser, has words, ms: words now, page issues the frame, words of the next, wait for the GPU + read-back + encode, ms since the start]
  const back = []; let done = 0, failed = []; const tries = new Map(); const stat = { n: 0, ms: 0, calls: 0, tris: 0, spp: 0 }; const builds = []; let rendererSeen = '';
  const remaining = s => { let x = 0; for (let i = s.a; i < s.b; i++) x += todo[i].wt; return x; };
  const take = (w) => {      // the next chunk for a browser: frames handed back first, then its own stretch, then half of the heaviest stretch left
    const out = []; while (out.length < CHUNK && back.length) out.push(back.shift());
    if (!out.length && w.span.a >= w.span.b) {      // nothing left of its own: the back half of the heaviest stretch another browser still has, from a cut if there is one near the middle
      const cand = workers.filter(o => o !== w && o.span.b - o.span.a >= 2 * CHUNK).map(o => [remaining(o.span), o]).sort((x, y) => y[0] - x[0]);
      for (const [, o] of cand) { const s = o.span, n = s.b - s.a, want = s.b - Math.floor(n / 2); let cut = snap(want, s.a + CHUNK - 1, s.b, n), atCut = cut >= 0;      // the cut nearest the middle of what is left, wherever it is
        if (cut < 0) { if (n < MINSPLIT) continue; cut = want; }
        w.span = { a: cut, b: s.b }; s.b = cut; w.stolen += w.span.b - w.span.a; starts.push({ frame: todo[cut].f, browser: w.id, at_a_cut: atCut, why: 'taken from ' + o.id }); break; } }
    while (out.length < CHUNK && w.span.a < w.span.b) out.push(todo[w.span.a++]);
    return out; };
  const giveBack = (w, why) => { for (const o of w.busy) { const n = (tries.get(o.f) || 0) + 1; tries.set(o.f, n); if (n >= 3) { failed.push(o.f); log(`  frame ${o.f} FAILED three times (${why})`); } else back.push(o); } w.busy = []; w.queued = []; };
  if (arg('dry', false)) {      // --dry: no browser. The dealing alone, with made-up costs (each shot 0.4 to 1.4 times its weight, each frame a little more or less): for testing take()
    const h = x => ((Math.imul(x, 2654435761) >>> 0) % 1000) / 1000; let m = 1; const cost = new Map(); for (const o of todo) { if (o.cut) m = 0.4 + h(o.f); cost.set(o.f, o.wt * m * (0.9 + 0.2 * h(o.f * 7 + 1)) * 0.06); }
    const T = new Map(workers.map((w, i) => [w, 19 + i * 0.1])), active = new Set(workers), seen = new Set(); let n = 0;
    while (active.size) { const w = [...active].sort((a, b) => T.get(a) - T.get(b))[0], fr = take(w); if (!fr.length) { active.delete(w); continue; }
      for (const o of fr) { if (seen.has(o.f)) throw new Error('frame dealt twice: ' + o.f); seen.add(o.f); } T.set(w, T.get(w) + fr.reduce((a, o) => a + cost.get(o.f), 0)); w.frames += fr.length; n += fr.length; }
    const ends = workers.map(w => T.get(w)); log(`dry run: ${n} of ${total} frames dealt, each once; the browsers end between ${Math.min(...ends).toFixed(0)} and ${Math.max(...ends).toFixed(0)} s (made-up costs); ideal ${(19 + [...cost.values()].reduce((a, b) => a + b, 0) / workers.length).toFixed(0)} s`);
    log(`  frames per browser: ${workers.map(w => `${w.id}:${w.frames}`).join(' ')}`); log(`  stretches begun: ${starts.length}, at a cut ${starts.filter(x => x.at_a_cut).length}; inside a shot: ${JSON.stringify(starts.filter(x => !x.at_a_cut))}`);
    process.exit(n === total ? 0 : 1); }
  let alive = 0; const finished = new Promise(resolve => {
    const start = (w) => { w.tries++; w.state = 'building'; w.busy = []; w.queued = []; alive++;
      const env = pinEnv({ ...process.env, HALDEN_REQUIRE_RENDERER: process.env.HALDEN_REQUIRE_RENDERER || 'NVIDIA' }, pci[w.g]);
      const p = w.proc = fork(SELF, ['--worker', '--id', w.id, ...argv], { env, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
      p.on('message', m => {
        if (m.type === 'ready') { w.state = 'rendering'; builds.push(m.build_ms + m.launch_ms); rendererSeen = m.renderer; if (builds.length === workers.length) log(`  every browser has built its page: ${(Math.min(...builds) / 1000).toFixed(1)} to ${(Math.max(...builds) / 1000).toFixed(1)} s; renderer: ${m.renderer}`); }
        else if (m.type === 'want') { const fr = take(w); if (fr.length) { w.queued.push(fr); w.busy.push(...fr); p.send({ type: 'job', frames: fr.map(o => ({ f: o.f, words: o.words })) }); } else p.send({ type: 'done' }); }
        else if (m.type === 'rows') { const set = new Set(m.rows.map(r => r[0])); w.busy = w.busy.filter(o => !set.has(o.f)); w.frames += m.rows.length; done += m.rows.length; w.wall += m.wall;
          for (const r of m.rows) { w.ms.words += r[2]; w.ms.issue += r[3]; w.ms.next += r[4]; w.ms.wait += r[5]; perFrame.push([r[0], w.id, r[1], r[2], r[3], r[4], r[5], Date.now() - T0]); } for (const k in stat) stat[k] += m.stat[k]; }
        else if (m.type === 'dead') { w.why = m.why; } });
      p.on('exit', code => { alive--;
        if (code !== 0) { log(`  browser ${w.id} stopped (${w.why || 'exit ' + code}) with ${w.busy.length} frames in hand; ` + (w.tries < 3 ? 'starting it again' : 'not started again')); giveBack(w, w.why || 'exit ' + code); if (w.tries < 3) return start(w); }
        w.state = 'ended'; if (alive === 0) resolve(); }); };
    workers.forEach(start); });
  const gpuLoad = () => { try { return execFileSync('nvidia-smi', ['--query-gpu=index,utilization.gpu,memory.used,power.draw', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).trim().split('\n').map(l => { const [i, u, m, p] = l.split(',').map(x => x.trim()); return `${i}:${u}%/${m}M/${Math.round(+p)}W`; }).join(' '); } catch { return '?'; } };
  let last = [Date.now(), 0], firstFrameAt = 0; const tick = setInterval(() => { const now = Date.now(); if (done && !firstFrameAt) firstFrameAt = now;
    log(`  plates ${done}/${total}  ${Math.round((done - last[1]) / (now - last[0]) * 60000)} frames/min now, ${Math.round(done / (now - T0) * 60000)} since the start   ${workers.filter(w => w.state === 'rendering').length} browsers rendering   GPU load/memory/power: ${gpuLoad()}`); last = [now, done]; }, +arg('tick', 10) * 1000);
  await finished; clearInterval(tick);
  // frames nobody rendered (every browser gave up): they stay in the stretches or the hand-back list
  const left = todo.filter(o => !has(o.f)).map(o => o.f); const el = (Date.now() - T0) / 1000, n = total - left.length;
  const pngs = plan.frames.filter(f => fs.existsSync(path.join(WORDS, fname(f, 'png')))); fs.writeFileSync(path.join(PLATES, '_png_frames.json'), JSON.stringify(pngs));
  const per = k => +(workers.reduce((a, w) => a + w.ms[k], 0) / Math.max(1, done)).toFixed(1);
  const S = { frames_planned: plan.frames.length, frames_rendered: n, missing: left.length, failed_frames: failed.length, seconds: +el.toFixed(1), frames_per_min: Math.round(n / el * 60), w: W, h: H, spp: SPP, q: Q, words_mode: WMODE, words_files: pngs.length,
    browsers: workers.length, gpus: use, per_gpu: PER, page_builds: builds.length, build_s: { min: +(Math.min(...builds) / 1000).toFixed(1), max: +(Math.max(...builds) / 1000).toFixed(1) }, renderer: rendererSeen,
    per_frame_ms: { words_of_this_frame_if_not_made_early: per('words'), page_issues_the_frame: per('issue'), words_of_next_frame_while_gpu_draws: per('next'), wait_for_gpu_then_readback_and_encode: per('wait'), wall_per_browser: +(workers.reduce((a, w) => a + w.wall, 0) / Math.max(1, done)).toFixed(1) },
    per_frame: { draw_calls: Math.round(stat.calls / Math.max(1, stat.n)), triangles: Math.round(stat.tris / Math.max(1, stat.n)), samples: +(stat.spp / Math.max(1, stat.n)).toFixed(1) },
    per_browser: workers.map(w => ({ id: w.id, frames: w.frames, taken_from_others: w.stolen, starts: w.tries })), stretches_begun: starts.length, begun_at_a_cut: starts.filter(x => x.at_a_cut).length, begun_inside_a_shot: starts.filter(x => !x.at_a_cut), flags: process.env.HALDEN_CHROME_ARGS || '', launch_call: LV.v, warning: warn || undefined, ended_utc: new Date().toISOString() };
  log(`plates: ${n} frames in ${el.toFixed(0)} s = ${S.frames_per_min} frames/min on ${workers.length} browsers, ${builds.length} page builds (${S.build_s.min} to ${S.build_s.max} s each); per frame and browser: page ${S.per_frame_ms.page_issues_the_frame} ms, GPU wait + read-back + encode ${S.per_frame_ms.wait_for_gpu_then_readback_and_encode} ms, words ${(S.per_frame_ms.words_of_next_frame_while_gpu_draws + S.per_frame_ms.words_of_this_frame_if_not_made_early).toFixed(1)} ms`);
  log(`        a browser began a stretch of frames ${starts.length} times, ${starts.filter(x => x.at_a_cut).length} of them at a cut` + (starts.some(x => !x.at_a_cut) ? `; inside a shot at frames ${starts.filter(x => !x.at_a_cut).map(x => x.frame).join(', ')}` : ''));
  log(`        frames per browser: ${workers.map(w => `${w.id}:${w.frames}`).join(' ')}; ${pngs.length} frames have words` + (left.length ? `; MISSING ${left.length}: ${left.slice(0, 30).join(',')}` : ''));
  if (arg('summary', '')) { fs.writeFileSync(arg('summary'), JSON.stringify(S, null, 1)); fs.writeFileSync(String(arg('summary')).replace(/\.json$/, '') + '_frames.json', JSON.stringify(perFrame)); }
  process.exit(left.length ? 1 : 0);
}
