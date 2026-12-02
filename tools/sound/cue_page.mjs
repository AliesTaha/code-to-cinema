// cue_page.mjs: evaluate something in the film page of ANY folder, in one headless Chrome, with THIS tree's src/film/cues.js.
//
//   node tools/sound/cue_page.mjs <root> [--js "<expression>"] [--q "draft=1"] [--timeout 300] [--w 640 --h 360] [--serve /url/path=local/file ...]
//
// <root>/tools/render.mjs eval does the same for its own folder, serving that folder as it is. This serves <root> too (index.html, src, assets, data, node_modules,
// links followed), with two differences:
//   * /src/film/cues.js is always THIS tree's file (the one beside tools/sound/): a snapshot made before a fix to cues.js gets the fix, and a folder that has no
//     cues.js can be read at all. tools/sound/build_v10.sh uses this whenever <root>'s own cues.js is not this tree's.
//   * --serve /url/path=local/file serves one more file of this tree at that address (a probe for a check: a snapshot has no lab/ of its own).
// The default --js is the cue sheet:  import('/src/film/cues.js').then(m => m.sheet()).  Prints page logs with a [page:..] prefix and then the result as JSON, exactly
// as render.mjs eval does. Chrome is started with the flags render.mjs uses (the film needs the GPU); nothing is rendered.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url)), TREE = path.resolve(HERE, '..', '..');
const argv = process.argv.slice(2), ROOT = path.resolve(argv[0] && !argv[0].startsWith('--') ? argv[0] : '.');
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[i + 1]); };
const W = +arg('w', 640), H = +arg('h', 360), Q = arg('q', ''), TIMEOUT = +arg('timeout', 300) * 1000, JS = arg('js', "import('/src/film/cues.js').then(m => m.sheet())");
const over = { '/src/film/cues.js': path.join(TREE, 'src', 'film', 'cues.js') };
for (let i = 0; i < argv.length; i++) if (argv[i] === '--serve' && argv[i + 1]) { const k = argv[i + 1].indexOf('='); if (k > 0) over[argv[i + 1].slice(0, k)] = path.resolve(argv[i + 1].slice(k + 1)); }
if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.log('[render:ERROR] no index.html in ' + ROOT); process.exit(1); }
for (const u in over) if (!fs.existsSync(over[u])) { console.log('[render:ERROR] nothing to serve at ' + u + ': ' + over[u] + ' is missing'); process.exit(1); }

const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', css: 'text/css', glb: 'model/gltf-binary', gltf: 'model/gltf+json',
  bin: 'application/octet-stream', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', hdr: 'application/octet-stream', exr: 'application/octet-stream',
  ktx2: 'image/ktx2', wasm: 'application/wasm', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', svg: 'image/svg+xml', txt: 'text/plain', glsl: 'text/plain', fbx: 'application/octet-stream' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = over[p] || path.join(ROOT, p);
  if ((!over[p] && !f.startsWith(ROOT)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found: ' + p); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r)); const port = server.address().port;
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: TIMEOUT,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1', `--window-size=${Math.min(W, 1600)},${Math.min(H, 1000)}`,
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-color-profile=srgb', '--disable-features=CalculateNativeWinOcclusion',
    '--no-first-run', '--no-default-browser-check', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=8192'],
});
let failed = false;
try {
  const page = await browser.newPage(); await page.setViewport({ width: Math.min(W, 1600), height: Math.min(H, 1000), deviceScaleFactor: 1 });
  page.on('console', m => { const t = m.text(); if (!/Download the React DevTools|GPU stall due to ReadPixels/.test(t)) console.log(`[page:${m.type()}]`, t); });
  page.on('pageerror', e => { console.log('[page:ERROR]', e.message, e.stack || ''); failed = true; });
  page.on('requestfailed', r => console.log('[page:requestfailed]', r.url(), r.failure()?.errorText));
  page.on('response', r => { if (r.status() >= 400) console.log('[page:http' + r.status() + ']', r.url()); });
  console.log('[cue_page] ' + ROOT + ' with ' + Object.entries(over).map(([u, f]) => u + ' = ' + f).join(', '));
  await page.goto(`http://127.0.0.1:${port}/index.html?offline=1&w=${W}&h=${H}${Q && Q !== true ? '&' + Q : ''}`, { waitUntil: 'load', timeout: TIMEOUT });
  await page.waitForFunction('window.__film && window.__film.ready', { timeout: TIMEOUT });
  await page.evaluate(async () => { await window.__film.ready; });
  console.log(JSON.stringify(await page.evaluate(JS), null, 1));
} catch (e) { console.log('[render:ERROR]', e.message); failed = true; }
await browser.close(); server.close(); process.exit(failed ? 1 : 0);
