// drive.mjs: runs ON EVERY farm node that takes part in a film render: one browser per free GPU, each with ONE page build for the whole run, each drawing its
// frames piece by piece from the head's pool (head.mjs) and sending every finished frame to the head's store. tools/farm/film.sh starts it. 29 Nov 2026.
//
//   MT_TOKEN=<the run's token>  node drive.mjs --head http://<ip>:<port> --node <n> --spec <spec.json> --view <view> --local <dir> --gpus 0,1,.. [--per-gpu 1]
//                               [--chunk 4] [--flush 1] [--max-starts 6]
//
// What is the same as tools/render.mjs (the builder's path) and tools/farm/fast/fast.mjs (the speed agent's), on purpose: the browser's command line, viewport and
// page address (mlib.mjs), the pin to one GPU, the call that renders a frame (window.__film.render with the same object), the call that encodes it
// (canvas.toDataURL(type, 0.97)), the rule for PNG (a frame that has words) against JPEG, the call that makes the words (window.__film.overlay, in the picture's
// own page, as fast.mjs does). So a frame's file is the same bytes as theirs: checked against the builder's farm3 frames (lab/v11/farm/multi/README.md).
// What is this file's own:
//   - A LOST GRAPHICS CONTEXT CANNOT WRITE A FRAME. The page asks the film's canvas for its context before the frame, before the read-back and after it, listens
//     for the 'webglcontextlost' event, and refuses a frame that drew nothing (0 draw calls). Any of these ends the browser session at once: nothing is written
//     for that frame or after it, the driver tells the head, the frame goes back to the pool and a NEW browser is started in this one's place.
//   - Every frame is written here first (<local>/p, <local>/w: whole, then renamed) and then sent to the head, which checks length, sha256 and size again.
//     If the head is lost, a new head gets these frames from here instead of from a new render (the driver offers what it holds when it joins).
//   - A browser that does not return a chunk of frames in time (20 times the usual, at least 10 minutes) is ended and started again.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fork, execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { arg as A, launchArgs, launchSha, RENDER_LAUNCH_SHA, viewport, pageUrl, serve, gpusPci, pinEnv, gpuLoad, call, putFile, fname, stamp, sleep, imageFault } from './mlib.mjs';

const argv = process.argv.slice(2), arg = (k, d) => A(argv, k, d);
const SELF = fileURLToPath(import.meta.url), FPS = 24, TOKEN = process.env.MT_TOKEN || '';
const HEAD = arg('head'), NODE = String(arg('node')), spec = JSON.parse(fs.readFileSync(arg('spec'), 'utf8'));
const VIEW = path.resolve(arg('view')), LOCAL = path.resolve(arg('local')), ROOT = path.join(VIEW, 'versions', spec.snapshot);
const W = spec.w, H = spec.h, CHUNK = +arg('chunk', spec.chunk || 4), FLUSH = String(arg('flush', '1')) !== '0';
const Q = (spec.q ? spec.q + '&' : '') + 'k=%7B%22noTitles%22%3A1%7D';      // tools/v10.py plates: the picture without its words
// --software 1 (a test only: "are CPUs as good?"): the film drawn by Chrome's software rasteriser (SwiftShader) on the node's CPU cores, no GPU; --cpus 0-7 pins
// that browser to those cores, to stand for a machine of that size.
const SOFTWARE = String(arg('software', '0')) === '1', CPUS = arg('cpus', '');
const FLAGS = SOFTWARE ? ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] : JSON.parse(fs.readFileSync(path.join(VIEW, 'tools/farm/node/flags.json'), 'utf8'));
const REQUIRE = SOFTWARE ? 'SwiftShader' : 'NVIDIA', WATCHDOG_OFF = String(arg('watchdog-flag', '1')) !== '0';
const log = (...a) => console.log(stamp(), ...a);
const opts = { token: TOKEN };

// ============================================================ a worker: one browser =====================================================================
if (arg('worker', false)) {
  const puppeteer = (await import('puppeteer-core')).default;
  const ID = arg('id'), GPU = +arg('gpu'), STARTS = +arg('starts', 1), SESS = `${ID}#${STARTS}.${process.pid}`, T0 = Date.now(); let browser = null;
  const die = async (why) => { try { await Promise.race([new Promise(r => process.send({ type: 'dead', why: String(why).slice(0, 600), sess: SESS }, r)), sleep(3000)]); } catch {} try { await Promise.race([browser?.close(), sleep(5000)]); } catch {} process.exit(1); };
  process.on('disconnect', () => process.exit(1)); process.on('unhandledRejection', e => die('unhandled: ' + (e && e.message || e)));
  // the driver says stop (the film is done, or the head is lost): the browser is closed, and killed if it does not close; this process ends clean
  process.on('message', async m => { if (!m || m.type !== 'stop') return; const pr = browser?.process?.(); try { await Promise.race([browser?.close(), sleep(4000)]); } catch {} try { pr && pr.kill('SIGKILL'); } catch {} process.exit(0); });
  try {
    const PD = path.join(LOCAL, 'p'), WD = path.join(LOCAL, 'w'); const up = new Map(), wordsSeen = new Set(); let piece = -1, upErr = null;
    const { server, port } = await serve(ROOT, async (key, b64) => {      // the page hands over a finished file: write it here, whole; then send it to the head
      const [kind, name] = key.split('/'); if (!/^[pw]$/.test(kind) || !/^f\d{6}\.(jpg|png)$/.test(name)) throw new Error('bad name ' + key);
      const buf = Buffer.from(b64.toString('latin1'), 'base64'), f = +name.slice(1, 7), file = path.join(kind === 'w' ? WD : PD, name);
      const why = imageFault(buf, W, H); if (why) throw new Error(`${name}: ${why}`);
      await fs.promises.writeFile(file + '.part', buf); await fs.promises.rename(file + '.part', file);
      if (kind === 'w') wordsSeen.add(f);
      const meta = { node: NODE, gpu: GPU, w: ID, sess: SESS, piece, spec: spec.id, words: kind === 'p' && wordsSeen.has(f) ? 1 : 0 };
      const prev = up.get(f) || Promise.resolve();      // a frame's words reach the head before its plate
      up.set(f, prev.then(() => putFile(HEAD, kind, name, buf, meta, opts)).catch(e => { upErr = upErr || e; }));
    });
    browser = await puppeteer.launch({ executablePath: process.env.FARM_CHROME, headless: true, protocolTimeout: 7200e3, args: launchArgs(W, H, FLAGS, WATCHDOG_OFF) });
    const page = await browser.newPage(); await page.setViewport(viewport(W, H)); let pageErr = null;
    page.on('pageerror', e => { pageErr = e.message; });
    const t1 = Date.now();
    await page.goto(pageUrl(port, W, H, Q), { waitUntil: 'load', timeout: 7200e3 });
    await page.waitForFunction('window.__film && window.__film.ready', { timeout: 7200e3 });
    await page.evaluate(async () => { await window.__film.ready; });
    const rs = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info'); const r = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; g && g.getExtension('WEBGL_lose_context')?.loseContext(); return r; });
    if (REQUIRE && !new RegExp(REQUIRE).test(rs)) throw new Error(`renderer does not match ${REQUIRE}: ${rs}`);
    if (pageErr) throw new Error('page error while building: ' + pageErr);
    // the loop that runs inside the page, one call per chunk of frames
    await page.evaluate((opt) => {
      const c = document.getElementById('film'), g = c.getContext('webgl2'); let pre = null, lostEvent = false;      // the film's canvas is three's own: asking it for 'webgl2' returns that context
      c.addEventListener('webglcontextlost', () => { lostEvent = true; });
      const lost = () => lostEvent || !g || g.isContextLost();
      if (opt.flush) { const e = window.engine, gl = e.renderer.getContext(), old = e.onSubframe; e.onSubframe = (ts, ctx) => { gl.flush(); if (old) old(ts, ctx); }; }
      const put = async (key, b64) => { const r = await fetch('/__put/' + key, { method: 'PUT', body: b64 }); if (!r.ok) throw new Error('put ' + key + ' ' + r.status + ' ' + (await r.text()).slice(0, 160)); };
      const wordsOf = f => window.__film.overlay({ t: f / opt.fps, frame: f, fps: opt.fps, width: opt.W, height: opt.H });
      window.__mt = async (jobs) => { const out = [], pend = [];
        for (let i = 0; i < jobs.length; i++) { const j = jobs[i], f = j.f, t = f / opt.fps, t0 = performance.now(), name = 'f' + String(f).padStart(6, '0');
          const wb64 = opt.inline ? (pre && pre.f === f ? pre.b64 : await wordsOf(f)) : null; pre = null; const hasWords = !!wb64;
          if (wb64) await put('w/' + name + '.png', wb64);
          const t1 = performance.now();
          if (lost()) throw new Error('CONTEXT LOST before frame ' + f);
          // each shot's own samples times this frame's scale, by the page's own rule (index.html __film.render); a fixed count when the render names one
          const spp = opt.spp || (j.scale && j.scale !== 1 ? Math.max(8, Math.round(window.film.sppFor(t) * j.scale)) : 0);
          await window.__film.render({ t, spp, width: opt.W, height: opt.H, frame: f, fps: opt.fps });
          const st = window.engine.stats || {}, t2 = performance.now();
          if (opt.loseAt === f) g.getExtension('WEBGL_lose_context').loseContext();      // the test of this guard only (MT_TEST_LOSE_AT)
          if (opt.inline && i + 1 < jobs.length) { const nf = jobs[i + 1].f; pre = { f: nf, b64: await wordsOf(nf) }; }      // the next frame's words: CPU work, while the GPU draws this frame
          const t3 = performance.now(), png = hasWords || opt.png;
          if (lost()) throw new Error('CONTEXT LOST in frame ' + f + ' (seen before the read-back)');
          const b64 = c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.97).split(',')[1];
          if (lost()) throw new Error('CONTEXT LOST in frame ' + f + ' (seen after the read-back)');
          if (!st.calls) throw new Error('frame ' + f + ' drew nothing (0 draw calls): CONTEXT LOST or a dead page');
          const t4 = performance.now();
          pend.push(put('p/' + name + (png ? '.png' : '.jpg'), b64)); if (pend.length > 2) await pend.shift();
          out.push([f, hasWords ? 1 : 0, Math.round(t1 - t0), Math.round(t2 - t1), Math.round(t3 - t2), Math.round(t4 - t3), st.spp || 0, st.calls || 0, st.triangles || 0, Math.round(performance.now() - t0)]);
        }
        await Promise.all(pend); return out; };
    }, { fps: FPS, spp: spec.spp || 0, W, H, inline: spec.words !== 'none', flush: FLUSH, png: !!spec.png, loseAt: STARTS === 1 && process.env.MT_TEST_LOSE_AT ? +process.env.MT_TEST_LOSE_AT : -1 });
    const build_ms = Date.now() - T0;
    await call(HEAD, '/ready', { worker: ID, node: NODE, gpu: GPU, sess: SESS, build_ms, renderer: rs }, opts);
    process.send({ type: 'ready', build_ms, page_ms: Date.now() - t1, renderer: rs, chrome: browser.process()?.pid || 0 });
    const chunkMs = []; let frames = 0;
    for (;;) {
      const t = await call(HEAD, '/take', { worker: ID, node: NODE }, opts);
      if (t.done) break; if (t.wait) { await sleep(t.wait * 1000); continue; }
      piece = t.piece;
      for (let i = 0; i < t.frames.length; i += CHUNK) {
        const chunk = t.frames.slice(i, i + CHUNK), still = new Set((await call(HEAD, '/need', { frames: chunk.map(o => o.f) }, opts)).frames), jobs = chunk.filter(o => still.has(o.f));
        if (!jobs.length) continue;
        const med = chunkMs.length ? [...chunkMs].sort((a, b) => a - b)[chunkMs.length >> 1] : 0, limit = Math.max(600e3, med * 20), ts = Date.now(); let timer;
        const rows = await Promise.race([page.evaluate(js => window.__mt(js), jobs), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`no answer for ${Math.round(limit / 1000)} s in frames ${jobs[0].f}..: the browser hangs`)), limit); })]); clearTimeout(timer);
        if (pageErr) throw new Error('page error: ' + pageErr);
        chunkMs.push((Date.now() - ts) / jobs.length * CHUNK); if (chunkMs.length > 40) chunkMs.shift();
        await Promise.all(jobs.map(o => up.get(o.f))); for (const o of jobs) up.delete(o.f);
        if (upErr) throw new Error('could not hand a frame to the head: ' + upErr.message);
        frames += rows.length; await call(HEAD, '/rows', { worker: ID, node: NODE, rows }, opts); process.send({ type: 'rows', n: rows.length, ms: rows.reduce((a, r) => a + r[9], 0) });
      }
      await call(HEAD, '/done', { worker: ID, piece: t.piece }, opts);
    }
    await browser.close(); server.close(); process.exit(0);
  } catch (e) { await die(e && e.message || e); }
}

// ============================================================ the node's driver ========================================================================
else {
  const pci = await gpusPci(); const use = String(arg('gpus', Object.keys(pci).join(','))).split(',').filter(x => x !== '').map(Number), PER = +arg('per-gpu', 1), MAXSTARTS = +arg('max-starts', 6);
  for (const d of ['p', 'w']) fs.mkdirSync(path.join(LOCAL, d), { recursive: true });
  { const sf = path.join(LOCAL, '_render.json'); let old = null; try { old = JSON.parse(fs.readFileSync(sf, 'utf8')); } catch {}      // frames of another render are never offered to this one
    if (old && old.id !== spec.id) { const aside = `${LOCAL}.other_${Date.now()}`; fs.renameSync(LOCAL, aside); for (const d of ['p', 'w']) fs.mkdirSync(path.join(LOCAL, d), { recursive: true }); log(`this node held frames of another render under this tag: moved to ${aside}`); }
    fs.writeFileSync(sf, JSON.stringify(spec)); }
  try { const sha = launchSha(path.join(VIEW, 'tools/render.mjs')); if (sha !== RENDER_LAUNCH_SHA) log('WARNING tools/render.mjs starts its browser differently from when this driver was written: check mlib.mjs launchArgs() against it'); } catch {}
  log(`driver: node ${NODE} (${os.hostname()}), GPUs [${use}] x ${PER}, ${W}x${H}, q "${Q}", chunk ${CHUNK}, flags ${JSON.stringify(launchArgs(W, H, FLAGS, WATCHDOG_OFF).slice(0, FLAGS.length + 1))}, head ${HEAD}`);
  const hello = await call(HEAD, '/hello', { node: NODE, host: os.hostname(), gpus: use, per_gpu: PER, spec: spec.id, want_have: true }, { ...opts, tries: 10 });
  { const got = new Set(hello.have || []); let n = 0, bad = 0;      // what this node rendered for an earlier head: offered again, words first
    for (const [kind, dir] of [['w', 'w'], ['p', 'p']]) for (const name of fs.readdirSync(path.join(LOCAL, dir)).sort()) { if (!/^f\d{6}\.(jpg|png)$/.test(name)) continue; const f = +name.slice(1, 7); if (got.has(f)) continue;
      const buf = fs.readFileSync(path.join(LOCAL, dir, name)); if (imageFault(buf, W, H)) { bad++; continue; }
      const words = kind === 'p' && fs.existsSync(path.join(LOCAL, 'w', fname(f, 'png'))) && name.endsWith('.png') && !spec.png ? 1 : 0;
      try { await putFile(HEAD, kind, name, buf, { node: NODE, gpu: -1, w: 'resent', sess: 'resent', piece: -1, spec: spec.id, words, resent: 1 }, { ...opts, tries: 2 }); if (kind === 'p') n++; } catch (e) { bad++; } }
    if (n || bad) log(`offered the head ${n} frames this node already held` + (bad ? ` (${bad} not taken)` : '')); }
  const workers = use.flatMap(g => Array.from({ length: PER }, (_, k) => ({ g, k, id: `n${NODE}:g${g}_${k}`, starts: 0, state: 'new', frames: 0, ms: 0 })));
  let alive = 0, headGone = 0, ended = false; const builds = [];
  // No browser is ever left behind (found 29 Nov: browsers whose worker was killed outright lived on, idle, each holding a GB of a GPU's memory, and made the
  // GPU look taken). A worker is asked to stop and closes its own browser; one that has not gone after 8 s loses its browser first, then is killed. And every
  // browser whose profile is in this run's own temporary folder is swept away when the driver starts and when it ends.
  const sweep = () => new Promise(r => { const dir = process.env.TMPDIR || ''; if (!/\/multi\/tmp\/mt_/.test(dir)) return r(); execFile('pkill', ['-KILL', '-f', `user-data-dir=${dir}/`], () => r()); });
  const stopAll = () => { for (const w of workers) { if (w.state === 'ended' || w.state === 'gave up' || !w.proc || w.proc.exitCode !== null) continue; try { w.proc.send({ type: 'stop' }); } catch {}
      setTimeout(() => { if (w.proc.exitCode === null) { try { w.chrome && process.kill(-w.chrome, 'SIGKILL'); } catch {} try { w.proc.kill('SIGKILL'); } catch {} } }, 8000); } };
  await sweep();
  const finished = new Promise(resolve => {
    const start = (w) => { w.starts++; w.state = 'building'; w.why = ''; alive++;
      const soft = () => { const e = { ...process.env }; for (const k of ['VK_ICD_FILENAMES', 'VK_DRIVER_FILES', 'DRI_PRIME', 'MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE', '__EGL_VENDOR_LIBRARY_FILENAMES']) delete e[k]; return e; };
      const p = w.proc = fork(SELF, ['--worker', '--id', w.id, '--gpu', String(w.g), '--starts', String(w.starts), ...argv], { env: SOFTWARE ? soft() : pinEnv(process.env, pci[w.g]), stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
        ...(CPUS && CPUS !== true ? { execPath: 'taskset', execArgv: ['-c', String(CPUS), process.execPath] } : {}) });
      p.on('message', m => { if (m.type === 'ready') { w.state = 'rendering'; w.chrome = m.chrome; builds.push(m.build_ms); if (builds.length === workers.length) log(`every browser has built its page: ${(Math.min(...builds) / 1000).toFixed(1)} to ${(Math.max(...builds) / 1000).toFixed(1)} s; renderer: ${m.renderer}`); }
        else if (m.type === 'rows') { w.frames += m.n; w.ms += m.ms; } else if (m.type === 'dead') { w.why = m.why; w.sess = m.sess; } });
      p.on('exit', async code => { alive--;
        if (code !== 0 && !ended) { const why = w.why || (code === null ? 'killed by a signal' : 'exit ' + code); log(`browser ${w.id} stopped (${why}); ` + (w.starts < MAXSTARTS ? 'starting a new one' : 'not started again'));
          try { await call(HEAD, '/fail', { worker: w.id, node: NODE, why, sess: w.sess || `${w.id}#${w.starts}` }, { ...opts, tries: 3 }); } catch {}
          if (w.starts < MAXSTARTS) { await sleep(1500); return start(w); } w.state = 'gave up'; }
        else w.state = 'ended';
        if (alive === 0) resolve(); }); };
    workers.forEach(start); });
  const beat = setInterval(async () => {
    try { const r = await call(HEAD, '/beat', { node: NODE, gpus: (await gpuLoad()).filter(g => use.includes(g.i)), browsers: workers.filter(w => w.state === 'rendering').length }, { ...opts, tries: 1, timeout: 8000 }); headGone = 0;
      if (r.done && !ended) { ended = true; stopAll(); } }      // every frame is in the store: whatever a browser is still drawing (a piece it was helping with) is not needed
    catch { if (++headGone >= 24 && !ended) { log('THE HEAD DOES NOT ANSWER (2 minutes): this driver stops; the frames it rendered stay under ' + LOCAL); ended = true; stopAll(); } }
  }, 5000);
  const tick = setInterval(() => log(`  ${workers.reduce((a, w) => a + w.frames, 0)} frames from this node; ${workers.filter(w => w.state === 'rendering').length}/${workers.length} browsers rendering; per browser ${workers.map(w => `g${w.g}${PER > 1 ? '_' + w.k : ''}:${w.frames}${w.frames ? '@' + (w.ms / w.frames / 1000).toFixed(2) + 's' : ''}`).join(' ')}`), 30000);
  await finished; clearInterval(beat); clearInterval(tick); await sweep();
  try { await call(HEAD, '/bye', { node: NODE }, { ...opts, tries: 2 }); } catch {}
  const gaveUp = workers.filter(w => w.state === 'gave up').length;
  log(`== driver done: node ${NODE}: ${workers.reduce((a, w) => a + w.frames, 0)} frames; per browser ${workers.map(w => `g${w.g}${PER > 1 ? '_' + w.k : ''}:${w.frames}${w.frames ? '@' + (w.ms / w.frames / 1000).toFixed(2) + 's' : ''}(${w.starts} start${w.starts > 1 ? 's' : ''})`).join(' ')}` + (gaveUp ? `; ${gaveUp} browser(s) gave up` : '') + (headGone >= 24 ? '; THE HEAD WAS LOST' : ''));
  process.exit(headGone >= 24 ? 3 : 0);
}
