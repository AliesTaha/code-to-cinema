// render.mjs: drive the film page in headless Chrome (GPU) and save frames. The film is a pure function of time,
//   so every frame is rendered offline, as slowly as it needs, and written to disk.
// The page must expose  window.__film = { ready: Promise, info: {duration, fps, shots}, render({t, spp, width, height, ...}) -> Promise }
//   and draw the finished frame into <canvas id="film"> (created with preserveDrawingBuffer: true).
//
// Usage (run from the project root, video/halden_world):
//   node tools/render.mjs probe  [--page index.html] [--q "a=1&b=2"]
//   node tools/render.mjs still  --t 12.5 --out out/stills/x.png [--w 1920 --h 1080 --spp 16] [--page index.html] [--q "..."]
//   node tools/render.mjs stills --times 1,5,9.5 --prefix out/stills/pass03_ [--w --h --spp]
//   node tools/render.mjs seq    --from 0 --to 10 --dir out/frames/hall [--fps 24 --spp 32 --fmt jpg|png --w --h] [--skip-existing]
//                               [--frames 120,455,9000   exactly these frame numbers, in one session]
//   node tools/render.mjs words  --from 0 --to 10 --dir out/frames/words [--w --h]      (the words alone, PNG with alpha, for tools/v10.py)
//   node tools/render.mjs eval   --js "window.__film.debug()"      (prints the JSON result; for debugging)
// Console output and errors from the page are echoed with a [page] prefix.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

// --root <dir>: serve another source tree with THIS copy of the tool (tools/control_v10.py renders a snapshot's frames with the live tool); default: the tree this file is in
let ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2); const cmd = argv[0];
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[i + 1]); };
{ const r = arg('root', ''); if (r && r !== true) ROOT = path.resolve(r); }
// THE RTX FARM (30 Nov): a `stills` or `seq` call for ANOTHER source tree (--root <a builder's private tree or a snapshot>) is rendered on the RTX PRO 6000 machine and
// its pictures are brought back to where this call wanted them (tools/rtx/stills.sh, seq.sh: the same arguments), while the file lab/v11/rtx/ROUTE exists. That file holds
// one number: the fewest frames worth sending (a single still is quicker here: the machine builds the page for a new tree first). If the farm is down or anything fails
// there, the call is rendered on this machine, as always. HALDEN_LOCAL=1 keeps a call here. Not routed: `still`, `words`, `eval`, the live tree, lab pages (--page),
// --png-frames, --skip-existing, another --fps. (The B200 nodes' hook that stood here, tools/farm/rr.sh, went with the nodes.)
// --frames takes a list of frame numbers; a part of it may be a range a-b (both ends rendered): "48960-49091,49200,49300-49310" (30 Nov: the briefs say a-b).
const expandFrames = v => String(v).split(',').flatMap(p => { const m = /^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(p); if (!m) return [p.trim()]; const a = +m[1], b = +m[2], o = []; for (let k = a; k <= b; k++) o.push(String(k)); return o; }).filter(x => x !== '');
{ const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), r = arg('root', ''), RF = path.join(HOME, 'lab/v11/rtx/ROUTE');
  if (!process.env.HALDEN_LOCAL && (cmd === 'stills' || cmd === 'seq') && typeof r === 'string' && r && fs.existsSync(RF) && arg('page', 'index.html') === 'index.html'
      && !argv.includes('--png-frames') && !argv.includes('--skip-existing') && +arg('fps', 24) === 24) {
    const least = +(fs.readFileSync(RF, 'utf8').trim()) || 8; let frames = '', n = 0;
    if (cmd === 'stills') n = String(arg('times', '0')).split(',').length;
    else if (arg('frames', '')) { const L = expandFrames(arg('frames')); frames = L.join(','); n = L.length; }
    else if (arg('to', '') !== '' ) { const f0 = Math.round(+arg('from', 0) * 24), f1 = Math.round(+arg('to', 0) * 24); if (f1 > f0) { frames = `${f0}-${f1 - 1}`; n = f1 - f0; } }
    if (n >= least) {
      const A = ['--root', r, '--w', String(arg('w', 1920)), '--h', String(arg('h', 1080)), '--spp', String(arg('spp', 16))];
      if (typeof arg('q', '') === 'string' && arg('q', '')) A.push('--q', arg('q'));
      // (30 Nov 08:12, the director) A LARGE CALL IS SENT AS SEVERAL SMALL JOBS. The machine admits a job only when ALL the browsers it asks for are free at the same
      // instant (tools/rtx/box/job.py admit: one browser for every 12 frames of a sequence, one for every still, 16 on a machine): with thirty builders sending small jobs
      // a job of 500 frames (16 browsers) waited 20 minutes and more while jobs of 24 frames went through in one. So a sequence goes as jobs of 24 frames (2 browsers) and
      // stills as jobs of 2, three of them at a time (HALDEN_RTX_PAR), every one with its own four tries; the pictures land where the call wanted them, as before.
      // HALDEN_RTX_CHUNK=<frames> / HALDEN_RTX_STILLS=<stills> change the size; a call that fits in one job goes as one, as it always did.
      const CH = cmd === 'stills' ? Math.max(1, +(process.env.HALDEN_RTX_STILLS || 2)) : Math.max(8, +(process.env.HALDEN_RTX_CHUNK || 24));
      const LIST = cmd === 'stills' ? String(arg('times', '0')).split(',') : expandFrames(frames), parts = [];
      for (let i = 0; i < LIST.length; i += CH) parts.push(LIST.slice(i, i + CH));
      if (parts.length > 1 && parts[parts.length - 1].length < Math.ceil(CH / 3)) { const last = parts.pop(); parts[parts.length - 1].push(...last); }
      const argsOf = p => (cmd === 'stills' ? [...A, '--times', p.join(','), '--prefix', String(arg('prefix', 'out/stills/s_'))] : [...A, '--frames', p.join(','), '--dir', String(arg('dir', 'out/frames/seq')), '--fmt', String(arg('fmt', 'jpg'))]);
      const { spawn } = await import('node:child_process'); const t0 = Date.now(), script = path.join(HOME, 'tools/rtx', cmd === 'stills' ? 'stills.sh' : 'seq.sh'), nap = ms => new Promise(res => setTimeout(res, ms));
      // (30 Nov 02:14, the owner: "I also hear my laptop's fans quite whirring. I'm concerned that they're not using the correct GPUs and they're using the laptop.")
      // A job the farm does not take is tried again there (four times, 45 s apart: an image swap or a full queue passes), and a job of more than 60 frames is
      // NEVER rendered on this laptop: it ends with status 3 and says so, and whoever asked tries again in a few minutes. HALDEN_ALLOW_LOCAL=1 lifts that.
      const runOne = B => new Promise(res => { let c; try { c = spawn(script, B, { stdio: 'inherit' }); } catch (e) { res(1); return; } c.on('close', code => res(code === null ? 1 : code)); c.on('error', () => res(1)); });
      const tryPart = async (p, i) => { let st = 1; const tag = parts.length > 1 ? ` part ${i + 1}/${parts.length}` : '';
        for (let k = 0; k < 4; k++) { const t1 = Date.now(); st = await runOne(argsOf(p));
          try { fs.appendFileSync(path.join(HOME, 'out/logs/route_jobs.log'), `${new Date().toISOString()} ${st === 0 ? 'ok' : 'fail' + st} ${cmd} ${p.length} ${((Date.now() - t1) / 1000).toFixed(0)}s ${arg('w', 1920)}x${arg('h', 1080)} ${r}${tag}\n`); } catch (e) {}
          if (st === 0) return 0;
          try { fs.appendFileSync(path.join(HOME, 'lab/v11/rtx/route_fail.log'), `${new Date().toISOString()} exit ${st} ${cmd} ${p.length} frame(s) root ${r}${tag} (try ${k + 1} of 4)\n`); } catch (e) {}
          if (k < 3) { console.error(`[rtx] the farm did not render this${tag} (exit ${st}): trying it there again in 45 s (${k + 2} of 4)`); await nap(45000); } }
        return st; };
      const PAR = Math.max(1, Math.min(8, +(process.env.HALDEN_RTX_PAR || 3))), done = new Array(parts.length).fill(null); let next = 0;
      if (parts.length > 1) console.log(`[rtx] ${n} ${cmd === 'stills' ? 'still(s)' : 'frame(s)'} sent as ${parts.length} jobs of at most ${CH}, ${Math.min(PAR, parts.length)} at a time`);
      await Promise.all(Array.from({ length: Math.min(PAR, parts.length) }, async (_, w) => { if (w) await nap(6000 * w);      // (the first job has put the source on the machine before the others ask for it)
        while (next < parts.length) { const i = next++; done[i] = await tryPart(parts[i], i); } }));
      const x = { status: done.find(st => st !== 0) ?? 0 };
      if (x.status === 0) { console.log(`${cmd} done on the RTX farm: ${n} frame(s) in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(0); }
      if (n > 60 && !process.env.HALDEN_ALLOW_LOCAL) {
        console.error(`[rtx] THE FARM DID NOT RENDER THIS AFTER FOUR TRIES (exit ${x.status}), and a job of ${n} frames is not rendered on this laptop. Nothing was rendered. Look at tools/rtx/status.sh and lab/v11/rtx/HEALTH.log, wait a few minutes, and run the same command again.`);
        process.exit(3);
      }
      console.error(`[rtx] the farm did not render this after four tries (exit ${x.status}): ${n} frame(s), rendering on this machine`);
 } } }
const W = +arg('w', 1920), H = +arg('h', 1080), SPP = +arg('spp', 16), PAGE = arg('page', 'index.html'), Q = arg('q', '');
const TIMEOUT = +arg('timeout', 600) * 1000;

const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', css: 'text/css', glb: 'model/gltf-binary', gltf: 'model/gltf+json',
  bin: 'application/octet-stream', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', hdr: 'application/octet-stream', exr: 'application/octet-stream',
  ktx2: 'image/ktx2', wasm: 'application/wasm', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', svg: 'image/svg+xml', txt: 'text/plain', glsl: 'text/plain', fbx: 'application/octet-stream' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found: ' + p); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r)); const port = server.address().port;

// The browser and its GPU flags can be set from the environment (tools/farm: Chrome for Testing on a Linux node with NVIDIA GPUs). With none of these set,
// the command line is exactly what it has always been on the Mac.
//   HALDEN_CHROME=<path>             the browser to run
//   HALDEN_CHROME_ARGS=<JSON array>  its GPU flags, in place of '--use-angle=metal'; '--enable-unsafe-swiftshader' is then left out, so a browser that cannot
//                                    reach its GPU fails instead of drawing the film in software
//   HALDEN_REQUIRE_RENDERER=<regex>  stop unless the WebGL renderer string matches (e.g. NVIDIA); the string is printed either way when this is set
const ENV_CHROME = process.env.HALDEN_CHROME || '', ENV_ARGS = process.env.HALDEN_CHROME_ARGS ? JSON.parse(process.env.HALDEN_CHROME_ARGS) : null, ENV_REQUIRE = process.env.HALDEN_REQUIRE_RENDERER || '';
// LOCAL RENDERS, AT MOST TWO AT ONCE (30 Nov 00:30). Twelve agents' test renders ran on this Mac together (over a hundred Chrome processes): 20 GB of swap filled the
// disk to 1.5 GiB free. A call now takes one of HALDEN_LOCAL_SLOTS (2) slots under out/locks/render before it starts its browser and waits its turn if none is free;
// a slot whose process has died is taken back. HALDEN_LOCAL=1 (a farm machine rendering for itself) is not counted. Calls sent to the RTX farm never get here.
let mySlot = null;
if (!process.env.HALDEN_LOCAL) {
  const SLOTS = Math.max(1, +(process.env.HALDEN_LOCAL_SLOTS || 2)), LOCKS = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'out/locks/render');
  fs.mkdirSync(LOCKS, { recursive: true });
  const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
  const t0 = Date.now(); let told = 0;
  for (;;) {
    for (let i = 0; i < SLOTS && !mySlot; i++) { const d = path.join(LOCKS, 'slot' + i);
      try { fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'pid'), String(process.pid)); mySlot = d; }
      catch (e) { let pid = 0, age = 0; try { pid = +fs.readFileSync(path.join(d, 'pid'), 'utf8'); } catch (e2) {} try { age = Date.now() - fs.statSync(d).mtimeMs; } catch (e3) {}
        if ((pid && !alive(pid)) || (!pid && age > 15000)) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e4) {} } } }
    if (mySlot) break;
    if (Date.now() - told > 30000) { console.log(`[render] waiting for one of ${SLOTS} local render slots (${((Date.now() - t0) / 1000).toFixed(0)} s so far): renders on this Mac take turns`); told = Date.now(); }
    await new Promise(r => setTimeout(r, 1500 + Math.random() * 1000)); }
  const freeSlot = () => { if (mySlot) { try { fs.rmSync(mySlot, { recursive: true, force: true }); } catch (e) {} mySlot = null; } };
  process.on('exit', freeSlot); for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { freeSlot(); process.exit(130); });
}
// '--disable-gpu-watchdog' (29 Nov): Chrome's watchdog ends a GPU task that runs for some seconds and the WebGL context is lost with it; one heavy frame at
// 3840x2160 is such a task. An offline render has no use for it: a frame that never comes back is caught by --timeout.
const browser = await puppeteer.launch({
  executablePath: ENV_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: TIMEOUT,
  args: [...(ENV_ARGS || ['--use-angle=metal']), '--disable-gpu-watchdog', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1', `--window-size=${Math.min(W, 1600)},${Math.min(H, 1000)}`,
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-color-profile=srgb', '--disable-features=CalculateNativeWinOcclusion',
    '--no-first-run', '--no-default-browser-check', ...(ENV_ARGS ? [] : ['--enable-unsafe-swiftshader']), '--js-flags=--max-old-space-size=8192'],
});
let failed = false;
try {
  const page = await browser.newPage(); await page.setViewport({ width: Math.min(W, 1600), height: Math.min(H, 1000), deviceScaleFactor: 1 });
  page.on('console', m => { const t = m.text(); if (!/Download the React DevTools|GPU stall due to ReadPixels/.test(t)) console.log(`[page:${m.type()}]`, t); });
  // A page that throws while it BUILDS never becomes ready: stop at once instead of waiting out --timeout (29 Nov: a replica without a graphics device sat ten minutes
  // at the wait below after "A WebGL context could not be created").
  let building = true, buildFail = null; const buildFailed = new Promise((_, rej) => { buildFail = rej; }); buildFailed.catch(() => {});
  page.on('pageerror', e => { console.log('[page:ERROR]', e.message, e.stack || ''); failed = true; if (building) buildFail(new Error('the page failed while it was being built: ' + e.message)); });
  page.on('console', m => { if (building && m.type() === 'error' && /WebGL context could not be created|Error creating WebGL context/i.test(m.text())) buildFail(new Error('no WebGL context: ' + m.text().slice(0, 200))); });
  page.on('requestfailed', r => console.log('[page:requestfailed]', r.url(), r.failure()?.errorText));
  page.on('response', r => { if (r.status() >= 400) console.log('[page:http' + r.status() + ']', r.url()); });
  const url = `http://127.0.0.1:${port}/${PAGE}?offline=1&w=${W}&h=${H}${Q ? '&' + Q : ''}`;
  await page.goto(url, { waitUntil: 'load', timeout: TIMEOUT });
  await Promise.race([page.waitForFunction('window.__film && window.__film.ready', { timeout: TIMEOUT }), buildFailed]);
  const info = await Promise.race([page.evaluate(async () => { await window.__film.ready; return window.__film.info || {}; }), buildFailed]); building = false;
  if (ENV_REQUIRE) {      // tools/farm only: never render a film on the wrong device
    const rs = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info'); const r = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; g && g.getExtension('WEBGL_lose_context')?.loseContext(); return r; });
    console.log('[render] renderer:', rs); if (!new RegExp(ENV_REQUIRE).test(rs)) throw new Error(`renderer does not match ${ENV_REQUIRE}: ${rs}`);
  }

  const grab = async (t, file, spp = SPP, extra = {}) => {
    const fmt = /\.jpe?g$/i.test(file) ? 'image/jpeg' : 'image/png';
    const t0 = Date.now();
    const b64 = await page.evaluate(async (o, fmt) => {
      await window.__film.render(o);
      const c = document.getElementById('film');
      // A LOST GRAPHICS CONTEXT MUST NEVER PASS AS A FRAME (29 Nov: at 3840x2160 on the Mac the context was lost in the fourth frame of a run; that frame and every
      // one after it came back black and were written as if rendered). The film's canvas is three's own WebGL2 canvas: asking it for 'webgl2' returns that context.
      const g = c.getContext('webgl2'); if (!g || g.isContextLost()) return 'LOST';
      const s = c.toDataURL(fmt, 0.97).split(',')[1];
      return g.isContextLost() ? 'LOST' : s;
    }, { t, spp, width: W, height: H, ...extra }, fmt);
    if (b64 === 'LOST') throw new Error(`the WebGL context was LOST at t=${t} (${W}x${H}, spp ${spp}): no frame written for ${file}; nothing after it in this session is rendered`);
    fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true }); fs.writeFileSync(file, Buffer.from(b64, 'base64'));
    return Date.now() - t0;
  };

  if (cmd === 'probe') {
    const gpu = await page.evaluate(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info');
      return { renderer: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?', floatRT: !!g.getExtension('EXT_color_buffer_float'), floatBlend: !!g.getExtension('EXT_float_blend'), maxTex: g.getParameter(g.MAX_TEXTURE_SIZE), maxSamples: g.getParameter(g.MAX_SAMPLES) }; });
    console.log(JSON.stringify({ gpu, info }, null, 1));
  } else if (cmd === 'still') {
    const ms = await grab(+arg('t', 0), arg('out', 'out/stills/still.png')); console.log(`still t=${arg('t', 0)} spp=${SPP} ${W}x${H} -> ${arg('out', 'out/stills/still.png')} (${ms} ms)`);
  } else if (cmd === 'stills') {
    const prefix = arg('prefix', 'out/stills/s_');
    for (const s of String(arg('times', '0')).split(',')) { const t = +s; const f = `${prefix}t${t.toFixed(2).padStart(7, '0')}.png`; const ms = await grab(t, f); console.log(`still t=${t} -> ${f} (${ms} ms)`); }
  } else if (cmd === 'seq') {
    const fps = +arg('fps', info.fps || 24), from = +arg('from', 0), to = +arg('to', info.duration || 1), dir = arg('dir', 'out/frames/seq'), fmt = arg('fmt', 'jpg'), skip = arg('skip-existing', false);
    const f0 = Math.round(from * fps), f1 = Math.round(to * fps); const t0 = Date.now(); let done = 0;
    // --png-frames <json file: a list of frame numbers>: those frames are written as PNG whatever --fmt says (tools/v10.py: a frame that will have words laid over it
    // is kept lossless, so that the film's JPEG of it is a first generation like every other frame's)
    const pngSet = arg('png-frames', '') ? new Set(JSON.parse(fs.readFileSync(arg('png-frames'), 'utf8'))) : null;
    // --frames 120,455,9000: exactly these frame numbers, in this order, in one session (tools/control_v10.py: control frames of many shots); --from / --to are then ignored
    const only = arg('frames', '') ? expandFrames(arg('frames')).map(x => Math.round(+x)).filter(x => Number.isFinite(x)) : null;
    const todo = only || Array.from({ length: Math.max(0, f1 - f0) }, (_, i) => f0 + i);
    for (let i = 0; i < todo.length; i++) { const f = todo[i];
      const file = path.join(dir, `f${String(f).padStart(6, '0')}.${pngSet && pngSet.has(f) ? 'png' : fmt}`);
      if (skip && fs.existsSync(file)) continue;
      await grab(f / fps, file, SPP, { frame: f, fps }); done++;
      if (done % 12 === 0 || i === todo.length - 1) { const el = (Date.now() - t0) / 1000; console.log(`frame ${f} (${i + 1}/${todo.length}) ${(el / done).toFixed(2)} s/frame, eta ${(((todo.length - i - 1) * el) / done / 60).toFixed(1)} min`); }
    }
    console.log(`seq done: ${done} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${dir}`);
  } else if (cmd === 'words') {
    // the words alone (titles, narration, thoughts, labels, the chart): one PNG with alpha per frame that has any (page: __film.overlay). A frame without words gets no
    // file; a file left from an earlier run for such a frame is moved to <dir>/_stale.
    const fps = +arg('fps', info.fps || 24), from = +arg('from', 0), to = +arg('to', info.duration || 1), dir = path.resolve(arg('dir', 'out/frames/words'));
    const f0 = Math.round(from * fps), f1 = Math.round(to * fps), t0 = Date.now(); let n = 0; fs.mkdirSync(dir, { recursive: true });
    for (let f = f0; f < f1; f++) { const file = path.join(dir, `f${String(f).padStart(6, '0')}.png`);
      const b64 = await page.evaluate(o => window.__film.overlay(o), { t: f / fps, frame: f, fps, width: W, height: H });
      if (b64) { fs.writeFileSync(file, Buffer.from(b64, 'base64')); n++; } else if (fs.existsSync(file)) { fs.mkdirSync(path.join(dir, '_stale'), { recursive: true }); fs.renameSync(file, path.join(dir, '_stale', path.basename(file))); } }
    console.log(`words done: ${n} of ${f1 - f0} frames have words, ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${dir}`);
  } else if (cmd === 'eval') {
    console.log(JSON.stringify(await page.evaluate(arg('js', '1')), null, 1));
  } else { console.log('unknown command', cmd); failed = true; }
} catch (e) { console.log('[render:ERROR]', e.message); failed = true; }
await browser.close(); server.close(); process.exit(failed ? 1 : 0);
