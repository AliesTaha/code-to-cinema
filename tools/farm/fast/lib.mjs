// lib.mjs: what the fast farm tools share (tools/farm/fast/*.mjs). Written 29 Nov 2026 for the speed work (lab/v11/farm/speed/README.md).
//
// The browser is started EXACTLY as tools/render.mjs starts it (the same argument list in the same order, the same viewport, the same page address), because
// the picture must be the same as the present path's. If the launch call in tools/render.mjs changes, launchArgs() below must follow: launchFlavour() compares
// the text of that call with the versions this file knows and the drivers print a loud warning when it is a new one.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const arg = (argv, k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[i + 1]); };

// The launch call of tools/render.mjs as this file knows it (its text with the whitespace removed, hashed):
//   1  as it was until 29 Nov 2026, 22:01                                   2  from 22:01: '--disable-gpu-watchdog' added right after the GPU flags
// launchFlavour() reads the tools/render.mjs that stands beside the tree being rendered and says which of the two it has, so that the fast driver starts its
// browsers with the SAME command line as the present tool on the same machine. A launch call it does not know gives { known: false }: the drivers then print a
// loud warning (and still pick 1 or 2 by whether the watchdog flag is there); launchArgs() below must then be brought up to date.
const LAUNCH_SHA = { '3da9f18ab2eb5a4244fb23afba7da2310edda64b54f78017b73184e06da7ce66': 1, '7af6e837e609a88a03e5b7a367078ba9db0bb64d18d9111669b9220a35bb5292': 2 };
export function launchText(renderMjs) {
  const s = fs.readFileSync(renderMjs, 'utf8'); const a = s.indexOf('const browser = await puppeteer.launch({'), b = s.indexOf('let failed = false;', a);
  return a < 0 || b < 0 ? '' : s.slice(a, b).replace(/\s+/g, '');
}
export const launchSha = renderMjs => crypto.createHash('sha256').update(launchText(renderMjs)).digest('hex');
export function launchFlavour(renderMjs) {
  try { const t = launchText(renderMjs), sha = crypto.createHash('sha256').update(t).digest('hex'); return { v: LAUNCH_SHA[sha] || (t.includes("'--disable-gpu-watchdog'") ? 2 : 1), known: !!LAUNCH_SHA[sha], sha }; }
  catch (e) { return { v: 1, known: false, sha: 'unreadable: ' + e.message }; }
}

/** The argument list of tools/render.mjs (ENV_ARGS = the farm's flags.json; null = the Mac's own). v: which launch call (see above). */
export function launchArgs(W, H, envArgs, v = 1) {
  return [...(envArgs || ['--use-angle=metal']), ...(v >= 2 ? ['--disable-gpu-watchdog'] : []), '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1', `--window-size=${Math.min(W, 1600)},${Math.min(H, 1000)}`,
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-color-profile=srgb', '--disable-features=CalculateNativeWinOcclusion',
    '--no-first-run', '--no-default-browser-check', ...(envArgs ? [] : ['--enable-unsafe-swiftshader']), '--js-flags=--max-old-space-size=8192'];
}
export const viewport = (W, H) => ({ width: Math.min(W, 1600), height: Math.min(H, 1000), deviceScaleFactor: 1 });
export const pageUrl = (port, PAGE, W, H, Q) => `http://127.0.0.1:${port}/${PAGE}?offline=1&w=${W}&h=${H}${Q ? '&' + Q : ''}`;

const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', css: 'text/css', glb: 'model/gltf-binary', gltf: 'model/gltf+json',
  bin: 'application/octet-stream', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', hdr: 'application/octet-stream', exr: 'application/octet-stream',
  ktx2: 'image/ktx2', wasm: 'application/wasm', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', svg: 'image/svg+xml', txt: 'text/plain', glsl: 'text/plain', fbx: 'application/octet-stream' };

/** The static server of tools/render.mjs (same files, same headers) plus one thing: PUT /__put/<key> hands the body to onPut(key, Buffer) (the page sends a
 *  finished frame's bytes here, same origin, so there is no preflight). Returns { server, port, stats }. */
export async function serve(ROOT, onPut) {
  const stats = { gets: 0, getBytes: 0, puts: 0, putBytes: 0 };
  const server = http.createServer((req, res) => {
    if (req.method === 'PUT' && req.url.startsWith('/__put/')) {
      const key = decodeURIComponent(req.url.slice(7)); const parts = [];
      req.on('data', d => parts.push(d));
      req.on('end', async () => { const buf = Buffer.concat(parts); stats.puts++; stats.putBytes += buf.length;
        try { await onPut(key, buf); res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); } catch (e) { res.writeHead(500); res.end(String(e && e.message)); } });
      return;
    }
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found: ' + p); return; }
    stats.gets++; stats.getBytes += fs.statSync(f).size;
    res.writeHead(200, { 'content-type': MIME[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { server, port: server.address().port, stats };
}

/** index -> the tag Mesa's device-select layer matches (pci-dddd_bb_dd_f), from nvidia-smi: the builder's way of pinning a browser to one GPU. */
export async function gpusPci() {
  const { execFileSync } = await import('node:child_process');
  const out = execFileSync('nvidia-smi', ['--query-gpu=index,pci.bus_id', '--format=csv,noheader'], { encoding: 'utf8' }); const m = {};
  for (const line of out.trim().split('\n')) { const [i, bus] = line.split(',').map(x => x.trim()); const [dom, b, df] = bus.toLowerCase().split(':'); const [d, f] = df.split('.'); m[+i] = `pci-${dom.slice(-4)}_${b}_${d}_${f}`; }
  return m;
}
/** The environment of a browser pinned to one GPU (tools/farm/node/farm_render.py worker_env). */
export const pinEnv = (base, pciTag) => ({ ...base, DRI_PRIME: pciTag, MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE: '1' });

export const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
export const sleep = ms => new Promise(r => setTimeout(r, ms));

if (process.argv[2] === '--launch-sha') console.log(launchSha(process.argv[3]));
