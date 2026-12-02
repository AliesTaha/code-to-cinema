// probe.mjs: ONE browser, a list of frames, and a stopwatch on every step of a frame's way to disk. For measuring only (lab/v11/farm/speed/README.md).
//   node probe.mjs --root <tree> --frames 138,139,2447 --mode cur|split|blob|pipe|raw [--w 960 --h 540 --spp 10 --q ""] [--gpu 0] [--out <dir>] [--inflight 2] [--label x]
// Modes (each writes its frames to <out>/<mode>/, so that they can be hashed against each other and against the builder's plates):
//   cur    exactly what tools/render.mjs seq does: render, canvas.toDataURL in the page, base64 back through the DevTools protocol, node writes the file
//   split  the same, with gl.finish() and a one-pixel read between the render and toDataURL: how long the GPU process is still working after the page has issued the frame
//   blob   render, canvas.toBlob (waited for), PUT to this tool's own server (waited for)
//   pipe   render, canvas.toBlob NOT waited for, PUT in the background, the next frame starts at once (at most --inflight frames on their way); one evaluate for all frames
//   raw    render, gl.readPixels of the whole frame (timed), nothing written
// Prints one JSON line: the page build, per-frame means of every step, the wall clock per frame.
import fs from 'node:fs';
import path from 'node:path';
import { arg as A, launchArgs, viewport, pageUrl, serve, gpusPci, pinEnv, sha256 } from './lib.mjs';
import puppeteer from 'puppeteer-core';

const argv = process.argv.slice(2), arg = (k, d) => A(argv, k, d);
const ROOT = path.resolve(arg('root', '.')), W = +arg('w', 960), H = +arg('h', 540), SPP = +arg('spp', 10), Q = arg('q', '') === true ? '' : arg('q', ''), MODE = arg('mode', 'cur'), FPS = 24;
const OUT = path.resolve(arg('out', 'probe_out'), arg('label', MODE)), INFLIGHT = +arg('inflight', 2), GPU = arg('gpu', '');
const frames = String(arg('frames', '0')).split(',').map(Number);
const ENV_ARGS = process.env.HALDEN_CHROME_ARGS ? JSON.parse(process.env.HALDEN_CHROME_ARGS) : null;
const EXTRA = arg('extra', '') ? JSON.parse(arg('extra')) : [];      // extra browser flags, for experiments only (they are NOT what the film is rendered with)
fs.mkdirSync(OUT, { recursive: true });
const T0 = Date.now(); const R = { mode: MODE, label: arg('label', MODE), w: W, h: H, spp: SPP, frames: frames.length, extra: EXTRA };

const { server, port, stats } = await serve(ROOT, async (key, buf) => { await fs.promises.writeFile(path.join(OUT, path.basename(key)), buf); });
let env = { ...process.env };
if (GPU !== '') env = pinEnv(env, (await gpusPci())[+GPU]);
const browser = await puppeteer.launch({ executablePath: process.env.HALDEN_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 3600e3, env,
  args: [...launchArgs(W, H, ENV_ARGS), ...EXTRA] });
R.launch_ms = Date.now() - T0;
let failed = false; const pageLog = [];
try {
  const page = await browser.newPage(); await page.setViewport(viewport(W, H));
  const FR = { n: 0, calls: 0, tris: 0, ms: 0 };
  page.on('console', m => { const t = m.text(); if (!t.startsWith('frame ')) pageLog.push(`[${((Date.now() - T0) / 1000).toFixed(1)}] ${t}`); else { try { const o = JSON.parse(t.slice(6)); FR.n++; FR.calls += o.calls; FR.tris += o.tris; FR.ms += o.ms; } catch {} } });
  page.on('pageerror', e => { console.error('[page:ERROR]', e.message); failed = true; });
  const t1 = Date.now();
  await page.goto(pageUrl(port, 'index.html', W, H, Q), { waitUntil: 'load', timeout: 3600e3 });
  R.load_ms = Date.now() - t1;
  await page.waitForFunction('window.__film && window.__film.ready', { timeout: 3600e3 });
  await page.evaluate(async () => { await window.__film.ready; });
  R.build_ms = Date.now() - t1; R.ready_at_ms = Date.now() - T0; R.build_gets = stats.gets; R.build_get_mb = Math.round(stats.getBytes / 1048576);
  R.renderer = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info'); const r = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; g && g.getExtension('WEBGL_lose_context')?.loseContext(); return r; });
  const name = f => `f${String(f).padStart(6, '0')}.jpg`;
  const per = []; const tw = Date.now();
  if (MODE === 'flush') {      // cur, but the page flushes its commands to the GPU process at the start of every sub-frame (no effect on the picture: gl.flush only sends what is queued)
    await page.evaluate(() => { const e = window.engine, gl = e.renderer.getContext(), old = e.onSubframe; e.onSubframe = (ts, ctx) => { gl.flush(); if (old) old(ts, ctx); }; });
  }
  if (MODE === 'pbo') {       // render, read the frame back WITHOUT waiting (pixel-pack buffer + fence), start the next frame at once; raw pixels are PUT when the fence has signalled
    const rows = await page.evaluate(async (jobs, opt) => {
      const gl = window.engine.renderer.getContext(), out = [], pend = [], W = opt.W, H = opt.H, pool = [];
      const settle = async (block) => { while (pend.length && (block || pend.length >= opt.inflight || gl.clientWaitSync(pend[0].sync, 0, 0) !== gl.TIMEOUT_EXPIRED)) { const p = pend[0];
          let st = gl.clientWaitSync(p.sync, 0, 0); while (st === gl.TIMEOUT_EXPIRED) { await new Promise(r => setTimeout(r, 2)); st = gl.clientWaitSync(p.sync, 0, 0); }
          pend.shift(); gl.deleteSync(p.sync); const px = new Uint8Array(W * H * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, p.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); pool.push(p.pbo);
          p.row.ready = performance.now() - p.t1; if (opt.put) { const r = await fetch('/__put/' + p.key, { method: 'PUT', body: px }); if (!r.ok) throw new Error('put ' + r.status); } p.row.stored = performance.now() - p.t1; } };
      for (const j of jobs) {
        const t0 = performance.now(); await window.__film.render({ t: j.f / opt.fps, spp: opt.spp, width: W, height: H, frame: j.f, fps: opt.fps }); const t1 = performance.now();
        let pbo = pool.pop(); if (!pbo) { pbo = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 4, gl.STREAM_READ); } else gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); const row = { f: j.f, render: t1 - t0, queue: performance.now() - t1 };
        pend.push({ sync, pbo, row, t1, key: j.key }); const tw = performance.now(); await settle(false); row.waited = performance.now() - tw; row.wall = performance.now() - t0; out.push(row);
      }
      await settle(true); return out;
    }, frames.map(f => ({ f, key: name(f).replace('.jpg', '.rgba') })), { spp: SPP, W, H, fps: FPS, inflight: INFLIGHT, put: !!arg('put', false) });
    per.push(...rows);
  } else if (MODE === 'cur' || MODE === 'split' || MODE === 'flush') {
    for (const f of frames) { const t0 = Date.now();
      const r = await page.evaluate(async (o, split) => {
        const T = {}; let t = performance.now(); await window.__film.render(o); T.render = performance.now() - t;
        const c = document.getElementById('film');
        if (split) { const gl = window.engine.renderer.getContext(); t = performance.now(); gl.finish(); T.finish = performance.now() - t;
          t = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); T.read1 = performance.now() - t; }
        t = performance.now(); const b64 = c.toDataURL('image/jpeg', 0.97).split(',')[1]; T.toDataURL = performance.now() - t;
        return { T, b64 };
      }, { t: f / FPS, spp: SPP, width: W, height: H, frame: f, fps: FPS }, MODE === 'split');
      const t2 = Date.now(); fs.writeFileSync(path.join(OUT, name(f)), Buffer.from(r.b64, 'base64')); const t3 = Date.now();
      per.push({ f, ...r.T, write: t3 - t2, wall: t3 - t0 }); }
  } else if (MODE === 'blob') {
    for (const f of frames) { const t0 = Date.now();
      const T = await page.evaluate(async (o, key) => {
        const T = {}; let t = performance.now(); await window.__film.render(o); T.render = performance.now() - t;
        const c = document.getElementById('film'); t = performance.now();
        const p = new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob gave nothing')), 'image/jpeg', 0.97)); T.toBlobCall = performance.now() - t;
        const b = await p; T.toBlobDone = performance.now() - t; t = performance.now();
        const r = await fetch('/__put/' + key, { method: 'PUT', body: b }); if (!r.ok) throw new Error('put ' + r.status); T.put = performance.now() - t; return T;
      }, { t: f / FPS, spp: SPP, width: W, height: H, frame: f, fps: FPS }, name(f));
      per.push({ f, ...T, wall: Date.now() - t0 }); }
  } else if (MODE === 'pipe') {
    const rows = await page.evaluate(async (jobs, opt) => {
      const c = document.getElementById('film'), pend = new Set(), out = [];
      for (const j of jobs) {
        const t0 = performance.now(); await window.__film.render({ t: j.f / opt.fps, spp: opt.spp, width: opt.W, height: opt.H, frame: j.f, fps: opt.fps }); const t1 = performance.now();
        const row = { f: j.f, render: t1 - t0 };
        const p = new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob gave nothing')), 'image/jpeg', 0.97))
          .then(b => { row.encoded = performance.now() - t1; return fetch('/__put/' + j.key, { method: 'PUT', body: b }); }).then(r => { if (!r.ok) throw new Error('put ' + r.status); row.stored = performance.now() - t1; });
        row.toBlobCall = performance.now() - t1; pend.add(p); p.finally(() => pend.delete(p));
        const tw = performance.now(); while (pend.size >= opt.inflight) await Promise.race(pend); row.waited = performance.now() - tw;
        row.wall = performance.now() - t0; out.push(row);
      }
      await Promise.all(pend); return out;
    }, frames.map(f => ({ f, key: name(f) })), { spp: SPP, W, H, fps: FPS, inflight: INFLIGHT });
    per.push(...rows);
  } else if (MODE === 'raw') {
    for (const f of frames) { const t0 = Date.now();
      const T = await page.evaluate(async (o) => {
        const T = {}; let t = performance.now(); await window.__film.render(o); T.render = performance.now() - t;
        const gl = window.engine.renderer.getContext(); t = performance.now(); const px = new Uint8Array(o.width * o.height * 4); gl.readPixels(0, 0, o.width, o.height, gl.RGBA, gl.UNSIGNED_BYTE, px); T.readAll = performance.now() - t; return T;
      }, { t: f / FPS, spp: SPP, width: W, height: H, frame: f, fps: FPS });
      per.push({ f, ...T, wall: Date.now() - t0 }); }
  } else throw new Error('unknown mode ' + MODE);
  R.seq_ms = Date.now() - tw; R.s_per_frame = +(R.seq_ms / 1000 / frames.length).toFixed(4);
  const keys = [...new Set(per.flatMap(o => Object.keys(o)))].filter(k => k !== 'f'); R.mean_ms = {};
  for (const k of keys) { const v = per.map(o => o[k]).filter(x => typeof x === 'number'); R.mean_ms[k] = +(v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)).toFixed(1); }
  { const v = per.map(o => o.wall).filter(x => typeof x === 'number').sort((x, y) => x - y); R.median_wall_ms = v.length ? +v[v.length >> 1].toFixed(1) : null; }
  R.per = arg('per', false) ? per : undefined; R.puts = stats.puts; R.per_frame = { draw_calls: Math.round(FR.calls / Math.max(1, FR.n)), triangles: Math.round(FR.tris / Math.max(1, FR.n)), page_ms: Math.round(FR.ms / Math.max(1, FR.n)) };
  R.build_log = pageLog.filter(l => /built|environment/.test(l)).slice(-3);
} catch (e) { console.error('[probe:ERROR]', e.message); failed = true; R.error = e.message; }
await browser.close(); server.close();
R.files = fs.readdirSync(OUT).length; R.total_ms = Date.now() - T0;
console.log(JSON.stringify(R)); process.exit(failed ? 1 : 0);
