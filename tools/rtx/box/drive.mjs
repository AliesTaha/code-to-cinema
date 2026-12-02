// drive.mjs: runs ON an RTX box (the image of tools/rtx; lab/v11/rtx/README.md). The render of a list of frames on all the box's cards. 29 Nov 2026.
//
// It is tools/farm/fast/fast.mjs (the speed agent's driver, proven byte for byte against tools/render.mjs on the B200 farm) with three things added:
//   --mode seq      the frames as `tools/render.mjs seq` writes them (the page draws its own words; no separate words layer)
//   --mode stills   page TIMES as `tools/render.mjs stills` renders them (the render call carries no frame number), files s000000.png, s000001.png ... in list order
//   --max-browsers  no more browsers than the work is worth; the events of a run (a browser that died, a lost context) are written into the summary
// --mode film is fast.mjs unchanged: picture without words (the caller's --q carries k={"noTitles":1}) plus the words made in the same page.
//
//   node drive.mjs --plan <plan.json> --root <tree to serve> --plates <dir> --words <dir> --render-mjs <the tools/render.mjs whose launch call is followed>
//                  [--mode film|seq|stills] [--w --h --spp --q] [--gpus 0,1,..] [--per-gpu 1] [--max-browsers N] [--chunk N] [--flush 1] [--fmt jpg|png] [--summary <file>]
//
// The same as tools/render.mjs, on purpose: the browser's command line, viewport and page address (lib.mjs = tools/farm/fast/lib.mjs), the call that renders a
// frame (window.__film.render with the same object), the call that encodes it (canvas.toDataURL(type, 0.97)), the rule for PNG (a frame that has words)
// against JPEG, the call that makes the words (window.__film.overlay). A LOST GRAPHICS CONTEXT NEVER PASSES AS A FRAME: it is asked for before and after the
// read-back; a lost one throws, no file is written, the browser is ended and a fresh one renders the frame again.
import fs from 'node:fs';
import path from 'node:path';
import { fork, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { arg as A, launchArgs, viewport, pageUrl, serve, gpusPci, launchFlavour } from './lib.mjs';

// A browser is pinned to ONE card by the box's own Vulkan layer (pick.c: the browser is shown one device only). RTX_PICK = the file server.py wrote when the box
// started: { dir, map: { <nvidia-smi index>: <number in the driver's list> } }; without it (a one-card box) nothing is pinned.
const PICK = (() => { try { return JSON.parse(fs.readFileSync(process.env.RTX_PICK || '', 'utf8')); } catch { return null; } })();
const pinEnv = (base, g) => PICK && PICK.ok && PICK.map && String(g) in PICK.map ? { ...base, NODEVICE_SELECT: '1', VK_LAYER_PATH: PICK.dir, VK_INSTANCE_LAYERS: 'VK_LAYER_HALDEN_pick', HALDEN_VK_PICK: String(PICK.map[g]) } : base;

const argv = process.argv.slice(2), arg = (k, d) => A(argv, k, d);
const SELF = fileURLToPath(import.meta.url), FPS = 24;
const W = +arg('w', 1920), H = +arg('h', 1080), SPP = +arg('spp', 0), Q = arg('q', '') === true ? '' : arg('q', '');
const ROOT = path.resolve(arg('root', '.')), PLATES = path.resolve(arg('plates', 'plates')), WORDS = path.resolve(arg('words', 'words'));
const MODE = arg('mode', 'film'), WMODE = MODE === 'film' ? 'inline' : 'none';
const CHUNK = +arg('chunk', 0) || (MODE === 'stills' ? 1 : (W * H * (SPP || 48) > 960 * 540 * 16 ? 1 : 4)), FLUSH = arg('flush', '1') !== '0', FMT = arg('fmt', 'jpg');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ============================================================ a worker: one browser =====================================================================
if (arg('worker', false) && process.env.RTX_DRY) {      // RTX_DRY=<cards>: the dealing alone, no browser (a frame is a small file after a short wait): for testing this file
  const send = m => new Promise(r => process.send(m, r)), ask = (ahead) => new Promise(res => { process.once('message', res); process.send({ type: 'want', ahead: !!ahead }); });
  await new Promise(r => setTimeout(r, 50 + Math.random() * 100)); await send({ type: 'ready', build_ms: 100, launch_ms: 0, renderer: 'dry' });
  let cur = await ask(false);
  while (cur && cur.type === 'job') { const next = await ask(true), rows = [];
    for (const j of cur.frames) { await new Promise(r => setTimeout(r, 2)); const f = path.join(PLATES, j.name + (FMT === 'png' ? '.png' : '.jpg')); if (fs.existsSync(f)) throw new Error('rendered twice: ' + j.name); fs.writeFileSync(f, arg('id', '')); rows.push([j.f, 0, 0, 2, 0, 0]); }
    await send({ type: 'rows', rows, wall: 2 * rows.length, stat: { n: 0, ms: 0, calls: 0, tris: 0, spp: 0 } }); cur = next.type === 'later' ? await ask(false) : next; }
  process.exit(0);
}
else if (arg('worker', false)) {
  const puppeteer = (await import('puppeteer-core')).default;
  const ID = arg('id', '0'), send = m => new Promise(r => process.send(m, r));
  const ENV_ARGS = process.env.HALDEN_CHROME_ARGS ? JSON.parse(process.env.HALDEN_CHROME_ARGS) : null, REQUIRE = process.env.HALDEN_REQUIRE_RENDERER || '';
  const T0 = Date.now(); let browser = null;
  const die = async (why) => { try { await send({ type: 'dead', why: String(why).slice(0, 1800) }); } catch {} try { await browser?.close(); } catch {} process.exit(1); };
  process.on('disconnect', () => process.exit(1));
  try {
    // the page PUTs  /__put/p/<file>  (picture) or  /__put/w/<file>  (words): base64 text, exactly what toDataURL gave after its comma; written whole, then renamed
    const { server, port } = await serve(ROOT, async (key, buf) => { const [kind, name] = key.split('/'); const dir = kind === 'w' ? WORDS : PLATES;
      if (!/^[fs]\d{6}\.(jpg|png)$/.test(name)) throw new Error('bad name ' + name); const f = path.join(dir, name);
      await fs.promises.writeFile(f + '.part', Buffer.from(buf.toString('latin1'), 'base64')); await fs.promises.rename(f + '.part', f); });
    browser = await puppeteer.launch({ executablePath: process.env.HALDEN_CHROME, headless: true, protocolTimeout: 7200e3, args: launchArgs(W, H, ENV_ARGS, +arg('launch-v', 1)) });
    const page = await browser.newPage(); await page.setViewport(viewport(W, H));
    const stat = { n: 0, ms: 0, calls: 0, tris: 0, spp: 0 }; let pageErr = null;
    const said = [];      // what the page said while it was being built (errors, requests that failed): shown if it is not built
    page.on('console', m => { const t = m.text(); if (t.startsWith('frame ')) { try { const o = JSON.parse(t.slice(6)); stat.n++; stat.ms += o.ms; stat.calls += o.calls; stat.tris += o.tris; stat.spp += o.spp; } catch {} } else if (m.type() === 'error' && said.length < 10) said.push('console: ' + t.slice(0, 240)); });
    page.on('requestfailed', r => { if (said.length < 10) said.push('request failed: ' + r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 160) + ' ' + (r.failure()?.errorText || '')); });
    page.on('response', r => { if (r.status() >= 400 && said.length < 10) said.push('http ' + r.status() + ': ' + r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 160)); });
    // A page that throws while it is being built never becomes ready (found by the bench agent, 29 Nov: tools/render.mjs then waits out its whole --timeout).
    // Here the wait is raced against the first page error and against --build-limit seconds: the browser ends at once and says why.
    let onErr = () => {}; const errP = new Promise((_, rej) => { onErr = rej; }); errP.catch(() => {});
    page.on('pageerror', e => { pageErr = e.message; onErr(new Error('page error: ' + e.message)); });
    // --build-limit seconds (240): a page is built in 30 to 65 s here, 80 s when 64 are built at once. A tree whose page never became ready held eight browsers
    // for three times ten minutes on 30 Nov; now it fails in four minutes, once, and says what the page said.
    const t1 = Date.now(), LIMIT = +arg('build-limit', 240) * 1000;
    try {
      await Promise.race([errP, (async () => {
        await page.goto(pageUrl(port, 'index.html', W, H, Q), { waitUntil: 'load', timeout: LIMIT });
        await page.waitForFunction('window.__film && window.__film.ready', { timeout: LIMIT });
        await page.evaluate(async () => { await window.__film.ready; }); })()]);
    } catch (e) { throw new Error('THE PAGE WAS NOT BUILT (' + ((Date.now() - t1) / 1000).toFixed(0) + ' s): ' + (e && e.message || e) + (said.length ? ' | the page said: ' + said.join(' | ') : ' | the page said nothing')); }
    const rs = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info'); const r = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; g && g.getExtension('WEBGL_lose_context')?.loseContext(); return r; });
    if (REQUIRE && !new RegExp(REQUIRE).test(rs)) throw new Error(`renderer does not match ${REQUIRE}: ${rs}`);
    if (pageErr) throw new Error('page error while building: ' + pageErr);
    // the loop that runs inside the page, one call per chunk of frames
    await page.evaluate((opt) => {
      const c = document.getElementById('film'); let pre = null;      // the words of the frame that comes next, made early
      if (opt.flush && window.engine && window.engine.renderer) { const e = window.engine, gl = e.renderer.getContext(), old = e.onSubframe; e.onSubframe = (ts, ctx) => { gl.flush(); if (old) old(ts, ctx); }; }
      const put = async (key, b64) => { const r = await fetch('/__put/' + key, { method: 'PUT', body: b64 }); if (!r.ok) throw new Error('put ' + key + ' ' + r.status); };
      const wordsOf = f => window.__film.overlay({ t: f / opt.fps, frame: f, fps: opt.fps, width: opt.W, height: opt.H });
      window.__fast = async (jobs, nextF) => { const out = [], pend = [];
        for (let i = 0; i < jobs.length; i++) { const j = jobs[i], f = j.f, t0 = performance.now(), name = j.name; let hasWords = false, wb64 = null;
          if (opt.inline) { wb64 = pre && pre.f === f ? pre.b64 : await wordsOf(f); pre = null; hasWords = !!wb64; if (wb64) await put('w/' + name + '.png', wb64); }
          const t1 = performance.now();
          // a still (tools/render.mjs stills): the time alone; a frame of a sequence or of the film (tools/render.mjs seq): its number and the rate with it
          await window.__film.render(j.t !== undefined && j.t !== null ? { t: j.t, spp: opt.spp, width: opt.W, height: opt.H } : { t: f / opt.fps, spp: opt.spp, width: opt.W, height: opt.H, frame: f, fps: opt.fps });
          const t2 = performance.now(), nf = i + 1 < jobs.length ? jobs[i + 1].f : nextF;
          if (opt.inline && nf !== null && nf !== undefined) pre = { f: nf, b64: await wordsOf(nf) };      // CPU work, while the GPU draws this frame
          const t3 = performance.now(), png = hasWords || opt.fmt === 'png';
          const g = c.getContext('webgl2'); if (!g || g.isContextLost()) throw new Error('the WebGL context was LOST before frame ' + name);
          const b64 = c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.97).split(',')[1]; const t4 = performance.now();
          if (g.isContextLost()) throw new Error('the WebGL context was LOST at frame ' + name);
          pend.push(put('p/' + name + (png ? '.png' : '.jpg'), b64)); if (pend.length > 2) await pend.shift();
          out.push([f, hasWords ? 1 : 0, Math.round(t1 - t0), Math.round(t2 - t1), Math.round(t3 - t2), Math.round(t4 - t3)]);
        }
        await Promise.all(pend); return out; };
    }, { fps: FPS, spp: SPP, W, H, inline: WMODE === 'inline', flush: FLUSH, fmt: FMT });
    await send({ type: 'ready', build_ms: Date.now() - t1, launch_ms: t1 - T0, renderer: rs });
    let next = null;      // the chunk after this one, asked for early so that the page can make its first frame's words ahead
    const ask = (ahead) => new Promise(res => { process.once('message', res); process.send({ type: 'want', ahead: !!ahead }); });
    let cur = await ask(false);
    while (cur && cur.type === 'job') {
      // the look-ahead is answered only out of the unit this browser is in ({ type: 'later' } at its end): a browser never holds a unit it has not begun,
      // so that with few units every browser gets one (found 30 Nov: of eight browsers and eight stills, four drew two each and four none)
      next = await ask(true);
      const t0 = Date.now();
      const rows = await page.evaluate((jobs, nf) => window.__fast(jobs, nf), cur.frames, next && next.type === 'job' ? next.frames[0].f : null);
      if (pageErr) throw new Error('page error: ' + pageErr);
      for (let i = 0; i < rows.length; i++) if (WMODE === 'inline' && !rows[i][1]) { const w = path.join(WORDS, cur.frames[i].name + '.png'); if (fs.existsSync(w)) { fs.mkdirSync(path.join(WORDS, '_stale'), { recursive: true }); fs.renameSync(w, path.join(WORDS, '_stale', path.basename(w))); } }
      await send({ type: 'rows', rows, wall: Date.now() - t0, stat: { ...stat } }); stat.n = stat.ms = stat.calls = stat.tris = stat.spp = 0;
      cur = next.type === 'later' ? await ask(false) : next;
    }
    await browser.close(); server.close(); process.exit(0);
  } catch (e) { await die(e && e.message || e); }
}

// ============================================================ the coordinator ===========================================================================
else {
  const T0 = Date.now(); const plan = JSON.parse(fs.readFileSync(arg('plan'), 'utf8'));
  fs.mkdirSync(PLATES, { recursive: true }); if (WMODE === 'inline') fs.mkdirSync(WORDS, { recursive: true });
  const pci = process.env.RTX_DRY ? Object.fromEntries(Array.from({ length: +process.env.RTX_DRY }, (_, i) => [i, 'dry'])) : await gpusPci(); const use = arg('gpus', '') ? String(arg('gpus')).split(',').map(Number).filter(g => g in pci) : Object.keys(pci).map(Number).sort((a, b) => a - b); const PER = +arg('per-gpu', 1);
  const renderMjs = arg('render-mjs', ''); const LV = launchFlavour(renderMjs); let warn = '';
  if (!LV.known) { warn = `the launch call of the tools/render.mjs sent with this work is not one this image knows (${LV.sha}): the browsers may not be started exactly as that tool starts them; bring tools/farm/fast/lib.mjs launchArgs() up to date and build the image again (tools/rtx/up.sh --build)`; log('WARNING ' + warn); }
  argv.push('--launch-v', String(LV.v));
  const nm = (o, ext) => o.name + '.' + ext;
  // what is to do: a frame whose picture is on disk is not rendered again (film: a JPEG plate of a frame that has words does not count: tools/v10.py's rule)
  const has = o => { const j = fs.existsSync(path.join(PLATES, nm(o, 'jpg'))), p = fs.existsSync(path.join(PLATES, nm(o, 'png'))), w = WMODE === 'inline' && fs.existsSync(path.join(WORDS, nm(o, 'png'))); return MODE === 'film' ? (p || (j && !w)) : (FMT === 'png' ? p : j); };
  const pad = (x, c) => c + String(x).padStart(6, '0');
  const all = MODE === 'stills' ? plan.times.map((t, i) => ({ f: i, t, name: pad(i, 's'), wt: 1, cut: true }))
    : plan.frames.map((f, i) => ({ f, name: pad(f, 'f'), wt: plan.weights ? plan.weights[i] : 1, cut: plan.cut ? !!plan.cut[i] : false }));
  const todo = all.filter(o => !has(o)); const total = todo.length;
  todo.forEach((o, i) => { if (i === 0 || todo[i - 1].f !== o.f - 1) o.cut = true; });      // a gap (frames already on disk, another stretch) is a place to begin as good as a cut
  // THE DEALING. The plan marks where a UNIT of work begins (plan.cut): the first frame of every shot, and places the caller chose inside a long shot so that no unit
  // is much longer than a browser's share. A unit is rendered whole, in order, by ONE browser; the browsers draw units from one queue, the heaviest first, so
  // all of them work to the end. Why units and not fast.mjs's stretches cut in half while the run goes: a few shots of the film are not a pure function of
  // time (a frame depends a little on what the same page drew before it in that shot: lab/v11/farm/speed/README.md 5). With units, every frame has the same
  // history whichever browser draws it and however the run goes: the first frame of its unit, then the frames between, in order. So two runs of the same plan
  // give the same frames (only a browser that dies hands its frames in hand to others out of order: it is in the summary when that happens).
  const starts = [], units = [];
  todo.forEach((o, i) => { if (i === 0 || o.cut) units.push({ a: i, b: i + 1, wt: o.wt }); else { const u = units[units.length - 1]; u.b = i + 1; u.wt += o.wt; } });
  units.sort((x, y) => y.wt - x.wt || x.a - y.a); let nextUnit = 0;
  let workers = Array.from({ length: PER }, (_, k) => use.map(g => ({ g, k, id: `g${g}_${k}`, span: { a: 0, b: 0 }, busy: [], frames: 0, tries: 0, state: 'new', stolen: 0, units: 0, ms: { words: 0, issue: 0, next: 0, wait: 0 }, wall: 0 }))).flat();
  const MAXB = +arg('max-browsers', 0); if (MAXB > 0) workers = workers.slice(0, Math.max(1, MAXB)); if (total > 0) workers = workers.slice(0, Math.max(1, Math.min(total, units.length)));
  // --static: the units are dealt round the browsers beforehand, one each in turn, instead of drawn from the queue (the box's self-test: every card must draw)
  const STATIC = !!arg('static', false); workers.forEach((w, k) => { w.own = STATIC ? units.filter((_, i) => i % workers.length === k) : []; });
  log(`pinning: ${PICK && PICK.ok ? 'each browser is shown one card (pick layer; card -> number in the driver\'s list ' + JSON.stringify(PICK.map) + ')' : (use.length > 1 ? 'NONE: THE BROWSERS ARE NOT PINNED TO THEIR CARDS' : 'one card, nothing to pin')}`);
  log(`drive (${MODE}): ${all.length} frames in the plan, ${total} to render in ${units.length} units (the longest ${units.length ? units.reduce((m, u) => Math.max(m, u.b - u.a), 0) : 0} frames), ${W}x${H}, spp ${SPP || 'each shot its own'}, q "${Q}", words ${WMODE}, cards [${use}] x ${PER} = ${workers.length} browsers, chunk ${CHUNK}, flush ${FLUSH ? 'each sub-frame' : 'no'}, flags ${process.env.HALDEN_CHROME_ARGS || '(none)'}, browser started as that tools/render.mjs does (launch call ${LV.v}${LV.v >= 2 ? ', with --disable-gpu-watchdog' : ''})`);
  const perFrame = [];      // [frame, browser, has words, ms: words now, page issues the frame, words of the next, wait for the GPU + read-back + encode, ms since the start]
  const back = []; let done = 0, failed = []; const tries = new Map(); const stat = { n: 0, ms: 0, calls: 0, tris: 0, spp: 0 }; const builds = []; let rendererSeen = ''; const events = [];
  const take = (w, ahead) => {      // the next chunk for a browser: (frames handed back by a browser that died first,) then the rest of its unit, then the next unit of the queue
    const out = [];
    if (ahead) { while (out.length < CHUNK && w.span.a < w.span.b) out.push(todo[w.span.a++]); return out; }      // a look-ahead: only out of the unit it is in
    while (out.length < CHUNK && back.length) out.push(back.shift());
    if (!out.length) {
      if (w.span.a >= w.span.b) { const u = STATIC ? w.own.shift() : units[nextUnit++]; if (u) { w.span = { a: u.a, b: u.b }; w.units++; starts.push({ frame: todo[u.a].f, browser: w.id, frames: u.b - u.a }); } }
      while (out.length < CHUNK && w.span.a < w.span.b) out.push(todo[w.span.a++]); }
    return out; };
  const giveBack = (w, why) => { for (const o of w.busy) { const n = (tries.get(o.name) || 0) + 1; tries.set(o.name, n); if (n >= 3) { failed.push(o.name); log(`  frame ${o.name} FAILED three times (${why})`); } else back.push(o); } w.busy = []; };
  let alive = 0; const finished = total === 0 ? Promise.resolve() : new Promise(resolve => {
    const start = (w) => { w.tries++; w.state = 'building'; w.busy = []; alive++;
      const env = pinEnv({ ...process.env, HALDEN_REQUIRE_RENDERER: process.env.HALDEN_REQUIRE_RENDERER || 'NVIDIA' }, w.g);
      const p = w.proc = fork(SELF, ['--worker', '--id', w.id, ...argv], { env, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
      p.on('message', m => {
        if (m.type === 'ready') { w.state = 'rendering'; builds.push(m.build_ms + m.launch_ms); rendererSeen = m.renderer; if (builds.length === workers.length) log(`  every browser has built its page: ${(Math.min(...builds) / 1000).toFixed(1)} to ${(Math.max(...builds) / 1000).toFixed(1)} s; renderer: ${m.renderer}`); }
        else if (m.type === 'want') { const fr = take(w, m.ahead); if (fr.length) { w.busy.push(...fr); p.send({ type: 'job', frames: fr.map(o => ({ f: o.f, t: o.t, name: o.name })) }); } else p.send({ type: m.ahead ? 'later' : 'done' }); }
        else if (m.type === 'rows') { const n = m.rows.length; const got = w.busy.splice(0, n); w.frames += n; done += n; w.wall += m.wall;
          m.rows.forEach((r, i) => { w.ms.words += r[2]; w.ms.issue += r[3]; w.ms.next += r[4]; w.ms.wait += r[5]; perFrame.push([got[i] ? got[i].name : r[0], w.id, r[1], r[2], r[3], r[4], r[5], Date.now() - T0]); }); for (const k in stat) stat[k] += m.stat[k]; }
        else if (m.type === 'dead') { w.why = m.why; } });
      p.on('error', e => { w.why = 'the browser\'s driver could not be started: ' + (e && e.message); });      // (the box out of processes: 'exit' follows with a code)
      p.on('exit', code => { alive--;
        if (code !== 0) { const why = w.why || 'exit ' + code; events.push({ browser: w.id, card: w.g, why, lost_context: /LOST/.test(why), frames_in_hand: w.busy.map(o => o.name), at_s: +((Date.now() - T0) / 1000).toFixed(1) });
          const unbuilt = /THE PAGE WAS NOT BUILT/.test(why); if (unbuilt) w.tries = 3;      // the page itself is at fault: another start would only wait as long again
          log(`  browser ${w.id} stopped (${why}) with ${w.busy.length} frames in hand; ` + (w.tries < 3 ? 'starting it again' : 'not started again')); giveBack(w, why); w.why = ''; if (w.tries < 3) return start(w);
          for (let i = w.span.a; i < w.span.b; i++) back.push(todo[i]); w.span.a = w.span.b; }      // not started again: what was left of its unit goes to the others
        w.state = 'ended'; if (alive === 0) resolve(); }); };
    workers.forEach(start); });
  const gpuLoad = () => { try { return execFileSync('nvidia-smi', ['--query-gpu=index,utilization.gpu,memory.used,power.draw', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).trim().split('\n').map(l => { const [i, u, m, p] = l.split(',').map(x => x.trim()); return `${i}:${u}%/${m}M/${Math.round(+p)}W`; }).join(' '); } catch { return '?'; } };
  let last = [Date.now(), 0]; const tick = setInterval(() => { const now = Date.now();
    log(`  frames ${done}/${total}  ${Math.round((done - last[1]) / (now - last[0]) * 60000)} frames/min now, ${Math.round(done / (now - T0) * 60000)} since the start   ${workers.filter(w => w.state === 'rendering').length} browsers rendering   card load/memory/power: ${gpuLoad()}`); last = [now, done]; }, +arg('tick', 5) * 1000);
  await finished; clearInterval(tick);
  const left = todo.filter(o => !has(o)).map(o => o.name); const el = (Date.now() - T0) / 1000, n = total - left.length;
  if (MODE === 'film') { const pngs = plan.frames.filter(f => fs.existsSync(path.join(WORDS, pad(f, 'f') + '.png'))); fs.writeFileSync(path.join(PLATES, '_png_frames.json'), JSON.stringify(pngs)); }
  const per = k => +(workers.reduce((a, w) => a + w.ms[k], 0) / Math.max(1, done)).toFixed(1);
  const S = { mode: MODE, frames_planned: all.length, frames_rendered: n, missing: left.length, missing_names: left.slice(0, 200), failed_frames: failed, seconds: +el.toFixed(1), frames_per_min: Math.round(n / Math.max(el, 0.001) * 60), w: W, h: H, spp: SPP, q: Q,
    browsers: workers.length, gpus: use, per_gpu: PER, page_builds: builds.length, build_s: builds.length ? { min: +(Math.min(...builds) / 1000).toFixed(1), max: +(Math.max(...builds) / 1000).toFixed(1) } : null, renderer: rendererSeen,
    per_frame_ms: { words_of_this_frame_if_not_made_early: per('words'), page_issues_the_frame: per('issue'), words_of_next_frame_while_gpu_draws: per('next'), wait_for_gpu_then_readback_and_encode: per('wait'), wall_per_browser: +(workers.reduce((a, w) => a + w.wall, 0) / Math.max(1, done)).toFixed(1) },
    per_frame: { draw_calls: Math.round(stat.calls / Math.max(1, stat.n)), triangles: Math.round(stat.tris / Math.max(1, stat.n)), samples: +(stat.spp / Math.max(1, stat.n)).toFixed(1) },
    per_browser: workers.map(w => ({ id: w.id, frames: w.frames, units: w.units, starts: w.tries })), units: units.length, longest_unit: units.reduce((m, u) => Math.max(m, u.b - u.a), 0),
    events, contexts_lost: events.filter(e => e.lost_context).length, flags: process.env.HALDEN_CHROME_ARGS || '', launch_call: LV.v, launch_known: LV.known, warning: warn || undefined, ended_utc: new Date().toISOString() };
  log(`drive done: ${n} frames in ${el.toFixed(0)} s = ${S.frames_per_min} frames/min on ${workers.length} browsers, ${builds.length} page builds` + (builds.length ? ` (${S.build_s.min} to ${S.build_s.max} s each)` : '') + `; per frame and browser: page ${S.per_frame_ms.page_issues_the_frame} ms, card wait + read-back + encode ${S.per_frame_ms.wait_for_gpu_then_readback_and_encode} ms; browsers that died ${events.length}, contexts lost ${S.contexts_lost}` + (left.length ? `; MISSING ${left.length}: ${left.slice(0, 30).join(',')}` : ''));
  if (arg('summary', '')) { fs.writeFileSync(arg('summary'), JSON.stringify(S, null, 1)); fs.writeFileSync(String(arg('summary')).replace(/\.json$/, '') + '_frames.json', JSON.stringify(perFrame)); }
  process.exit(left.length ? 1 : 0);
}
