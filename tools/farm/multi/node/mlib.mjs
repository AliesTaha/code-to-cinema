// mlib.mjs: what the multi-node farm tools share ON a node (tools/farm/multi/node/*.mjs). Written 29 Nov 2026 (lab/v11/farm/multi/README.md).
//
// The browser is started EXACTLY as tools/render.mjs starts it on a farm node (the same argument list in the same order, the same viewport, the same page
// address): the picture must be the one the builder's path gives. RENDER_LAUNCH_SHA is the fingerprint of that launch call as it stood when this file was
// written (29 Nov 22:20, with '--disable-gpu-watchdog' in it); the drivers print a loud warning when the pushed tools/render.mjs no longer matches.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

export const arg = (argv, k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[i + 1]); };
export const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const fname = (f, ext) => `f${String(f).padStart(6, '0')}.${ext}`;
export const stamp = () => new Date().toISOString().slice(11, 19);

export const RENDER_LAUNCH_SHA = '7af6e837e609a88a03e5b7a367078ba9db0bb64d18d9111669b9220a35bb5292';
export function launchSha(renderMjs) {
  const s = fs.readFileSync(renderMjs, 'utf8'); const a = s.indexOf('const browser = await puppeteer.launch({'), b = s.indexOf('let failed = false;', a);
  return a < 0 || b < 0 ? '' : sha256(s.slice(a, b).replace(/\s+/g, ''));
}
/** The argument list of tools/render.mjs on a farm node (flags = tools/farm/node/flags.json). watchdog=false leaves '--disable-gpu-watchdog' out: ONLY for the
 *  test that asks whether a B200 needs it (lab/v11/farm/multi/README.md). */
export function launchArgs(W, H, flags, watchdog = true) {
  return [...flags, ...(watchdog ? ['--disable-gpu-watchdog'] : []), '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1', `--window-size=${Math.min(W, 1600)},${Math.min(H, 1000)}`,
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-color-profile=srgb', '--disable-features=CalculateNativeWinOcclusion',
    '--no-first-run', '--no-default-browser-check', '--js-flags=--max-old-space-size=8192'];
}
export const viewport = (W, H) => ({ width: Math.min(W, 1600), height: Math.min(H, 1000), deviceScaleFactor: 1 });
export const pageUrl = (port, W, H, Q) => `http://127.0.0.1:${port}/index.html?offline=1&w=${W}&h=${H}${Q ? '&' + Q : ''}`;

const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', css: 'text/css', glb: 'model/gltf-binary', gltf: 'model/gltf+json',
  bin: 'application/octet-stream', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', hdr: 'application/octet-stream', exr: 'application/octet-stream',
  ktx2: 'image/ktx2', wasm: 'application/wasm', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', svg: 'image/svg+xml', txt: 'text/plain', glsl: 'text/plain', fbx: 'application/octet-stream' };

/** The static server of tools/render.mjs (same files, same headers) plus PUT /__put/<key>: the page hands a finished frame's bytes (base64 text) to onPut. */
export async function serve(ROOT, onPut) {
  const server = http.createServer((req, res) => {
    if (req.method === 'PUT' && req.url.startsWith('/__put/')) {
      const key = decodeURIComponent(req.url.slice(7)); const parts = [];
      req.on('data', d => parts.push(d));
      req.on('end', async () => { try { await onPut(key, Buffer.concat(parts)); res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); } catch (e) { res.writeHead(500); res.end(String(e && e.message)); } });
      return;
    }
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found: ' + p); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { server, port: server.address().port };
}

const run = (cmd, args) => new Promise(res => execFile(cmd, args, { encoding: 'utf8', timeout: 20000 }, (e, out) => res(e ? '' : out)));
/** index -> the tag Mesa's device-select layer matches (pci-dddd_bb_dd_f): the builder's way of pinning a browser to one GPU (tools/farm/node/farm_render.py). */
export async function gpusPci() {
  const out = await run('nvidia-smi', ['--query-gpu=index,pci.bus_id', '--format=csv,noheader']); const m = {};
  for (const line of out.trim().split('\n').filter(Boolean)) { const [i, bus] = line.split(',').map(x => x.trim()); const [dom, b, df] = bus.toLowerCase().split(':'); const [d, f] = df.split('.'); m[+i] = `pci-${dom.slice(-4)}_${b}_${d}_${f}`; }
  return m;
}
export const pinEnv = (base, pciTag) => ({ ...base, DRI_PRIME: pciTag, MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE: '1' });
/** [{ i, util, mem, watts }] for every GPU of this node. */
export async function gpuLoad() {
  const out = await run('nvidia-smi', ['--query-gpu=index,utilization.gpu,memory.used,power.draw', '--format=csv,noheader,nounits']);
  return out.trim().split('\n').filter(Boolean).map(l => { const [i, u, m, p] = l.split(',').map(x => x.trim()); return { i: +i, util: +u, mem: +m, watts: Math.round(+p) }; });
}

/** One JSON request to the head (POST by default). Retries a refused or reset connection: the head may be a moment away. */
export function call(head, pathname, body, { token = '', tries = 6, method = 'POST', timeout = 60000 } = {}) {
  const u = new URL(pathname, head); const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
  const once = () => new Promise((resolve, reject) => {
    const req = http.request(u, { method, agent: KEEP, timeout, headers: { 'x-mt-token': token, ...(data ? { 'content-type': 'application/json', 'content-length': data.length } : {}) } }, res => {
      const parts = []; res.on('data', d => parts.push(d)); res.on('end', () => { const t = Buffer.concat(parts).toString('utf8');
        if (res.statusCode !== 200) return reject(Object.assign(new Error(`head ${pathname}: http ${res.statusCode} ${t.slice(0, 200)}`), { status: res.statusCode }));
        try { resolve(t ? JSON.parse(t) : {}); } catch (e) { reject(e); } }); });
    req.on('timeout', () => req.destroy(new Error('timeout'))); req.on('error', reject); if (data) req.write(data); req.end(); });
  return (async () => { let last; for (let i = 0; i < tries; i++) { try { return await once(); } catch (e) { last = e; if (e.status && e.status < 500) throw e; await sleep(500 * (i + 1) ** 2); } } throw last; })();
}
export const KEEP = new http.Agent({ keepAlive: true, maxSockets: 8 });
/** PUT one finished file to the head. The head checks the length and the sha256 before it keeps the file. */
export function putFile(head, kind, name, buf, meta, { token = '', tries = 6 } = {}) {
  const u = new URL(`/frame/${kind}/${name}`, head);
  const once = () => new Promise((resolve, reject) => {
    const req = http.request(u, { method: 'PUT', agent: KEEP, timeout: 120000, headers: { 'x-mt-token': token, 'content-type': 'application/octet-stream', 'content-length': buf.length, 'x-mt-sha': sha256(buf), 'x-mt-meta': JSON.stringify(meta) } }, res => {
      const parts = []; res.on('data', d => parts.push(d)); res.on('end', () => res.statusCode === 200 ? resolve() : reject(Object.assign(new Error(`head put ${name}: http ${res.statusCode} ${Buffer.concat(parts).toString('utf8').slice(0, 200)}`), { status: res.statusCode }))); });
    req.on('timeout', () => req.destroy(new Error('timeout'))); req.on('error', reject); req.end(buf); });
  return (async () => { let last; for (let i = 0; i < tries; i++) { try { return await once(); } catch (e) { last = e; if (e.status === 409 || e.status === 403) throw e; await sleep(500 * (i + 1) ** 2); } } throw last; })();
}

/** Is this buffer a whole JPEG / PNG of the size asked for? Returns '' or what is wrong. (JPEG: SOI, a SOF with the size, EOI at the end. PNG: signature, IHDR, IEND at the end.) */
export function imageFault(buf, W, H) {
  if (buf.length < 64) return 'too short';
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    if (buf[buf.length - 2] !== 0xff || buf[buf.length - 1] !== 0xd9) return 'JPEG without its end marker (truncated)';
    let i = 2; while (i + 9 < buf.length) { if (buf[i] !== 0xff) return 'JPEG marker out of place'; const m = buf[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { const h = buf.readUInt16BE(i + 5), w = buf.readUInt16BE(i + 7); return (W && (w !== W || h !== H)) ? `JPEG is ${w}x${h}, not ${W}x${H}` : ''; } i += 2 + buf.readUInt16BE(i + 2); }
    return 'JPEG without a frame header';
  }
  if (buf.readUInt32BE(0) === 0x89504e47 && buf.readUInt32BE(4) === 0x0d0a1a0a) {
    if (buf.toString('latin1', buf.length - 8, buf.length - 4) !== 'IEND') return 'PNG without its end chunk (truncated)';
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20); return (W && (w !== W || h !== H)) ? `PNG is ${w}x${h}, not ${W}x${H}` : '';
  }
  return 'neither JPEG nor PNG';
}
