// test_head.mjs: the pool and the store (node/head.mjs) tested WITHOUT a farm, on this machine: no browser, no GPU; small made-up frames are sent as a
// driver would send them. Run from the project root:   node tools/farm/multi/test_head.mjs      (ends "== head self-test: N of N passed")
// It works in lab/v11/farm/multi/work/headtest (made and removed by itself). Written 30 Nov 2026, after the farm's nodes had been released: it checks the
// rules that the renders on the farm exercised only in part (refusals, a frame offered twice, a browser that stops, a second head over the same store).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..'), W = path.join(ROOT, 'lab/v11/farm/multi/work/headtest');
const PY = '/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python';
fs.rmSync(W, { recursive: true, force: true }); fs.mkdirSync(path.join(W, 'view/out/frames'), { recursive: true }); fs.mkdirSync(path.join(W, 'img'), { recursive: true });
execFileSync(PY, ['-c', `
from PIL import Image
import random
random.seed(1)
def im(w, h, mode='RGB'): return Image.frombytes(mode, (w, h), bytes(random.randrange(256) for _ in range(w * h * len(mode))))
im(16, 16).save('${W}/img/a.jpg', quality=97); im(16, 16).save('${W}/img/b.jpg', quality=97); im(16, 16).save('${W}/img/p.png'); im(16, 16, 'RGBA').save('${W}/img/w.png'); im(8, 8).save('${W}/img/small.jpg')
`]);
const img = n => fs.readFileSync(path.join(W, 'img', n)); const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const spec = id => ({ id, tag: 't', snapshot: 's', w: 16, h: 16, spp: 1, q: '', png: false, piece: 4 });
const plan = { frames: [10, 11, 12, 13, 14, 15, 16, 17, 30], scales: [1, 1, 1, 1, 1, 1, 1, 1, 1] };
fs.writeFileSync(path.join(W, 'plan.json'), JSON.stringify(plan));
let H = null, TOKEN = '';
const start = (id, state = 'state') => new Promise(res => { fs.writeFileSync(path.join(W, `spec_${id}.json`), JSON.stringify(spec(id))); fs.rmSync(path.join(W, state, 'head.json'), { force: true });
  const p = spawn('node', [path.join(HERE, 'node/head.mjs'), '--spec', path.join(W, `spec_${id}.json`), '--plan', path.join(W, 'plan.json'), '--view', path.join(W, 'view'), '--state', path.join(W, state), '--tick', '1'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; }); p.out = () => out; p.code = null; p.on('exit', c => { p.code = c; });
  const t = setInterval(() => { if (p.code !== null) { clearInterval(t); res(p); } else if (fs.existsSync(path.join(W, state, 'head.json'))) { clearInterval(t); H = JSON.parse(fs.readFileSync(path.join(W, state, 'head.json'), 'utf8')).url.replace(/\/\/[^:]+:/, '//127.0.0.1:'); TOKEN = fs.readFileSync(path.join(W, state, 'token'), 'utf8'); res(p); } }, 50); });
const req = (method, p, { body, headers = {}, token = TOKEN } = {}) => new Promise(res => { const b = body === undefined ? null : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  const r = http.request(new URL(p, H), { method, headers: { 'x-mt-token': token, ...(b ? { 'content-length': b.length } : {}), ...headers } }, x => { const parts = []; x.on('data', d => parts.push(d)); x.on('end', () => { let j = {}; try { j = JSON.parse(Buffer.concat(parts).toString()); } catch {} res({ status: x.statusCode, ...j }); }); });
  r.on('error', e => res({ status: 0, error: String(e) })); if (b) r.write(b); r.end(); });
const put = (kind, name, buf, meta = {}, o = {}) => req('PUT', `/frame/${kind}/${name}`, { body: buf, headers: { 'x-mt-sha': o.sha || sha(buf), 'x-mt-meta': JSON.stringify({ node: '1', gpu: 0, w: 'n1:g0_0', sess: 's1', piece: 0, spec: 'A', words: 0, ...meta }) }, token: o.token });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, n = 0; const ok = (what, cond, got) => { n++; if (cond) pass++; console.log(`${cond ? 'ok  ' : 'FAIL'}  ${what}` + (cond ? '' : `   (got ${JSON.stringify(got)})`)); };

let head = await start('A');
ok('the head starts and says where it listens', !!H && head.code === null, head.out());
let r = await req('POST', '/take', { body: { worker: 'x' }, token: 'wrong' }); ok('a request without the run\'s token is refused (403)', r.status === 403, r);
await req('POST', '/hello', { body: { node: '1', host: 'test', gpus: [0, 1], per_gpu: 1, spec: 'A' } });
r = await req('POST', '/hello', { body: { node: '9', host: 'test', gpus: [0], per_gpu: 1, spec: 'ANOTHER' } }); ok('a driver started for another render is refused (409)', r.status === 409, r);
await req('POST', '/ready', { body: { worker: 'n1:g0_0', node: '1', gpu: 0, sess: 's1' } }); await req('POST', '/ready', { body: { worker: 'n1:g1_0', node: '1', gpu: 1, sess: 's2' } });
const t1 = await req('POST', '/take', { body: { worker: 'n1:g0_0', node: '1' } }); ok('the first browser is handed the first piece: frames 10 to 13', JSON.stringify(t1.frames?.map(x => x.f)) === '[10,11,12,13]', t1);
const t2 = await req('POST', '/take', { body: { worker: 'n1:g1_0', node: '1' } }); ok('the second browser is handed another piece, not the same frames', t2.frames && !t2.frames.some(x => [10, 11, 12, 13].includes(x.f)), t2);
r = await put('p', 'f000010.jpg', img('a.jpg')); ok('a whole JPEG plate of the right size is kept', r.status === 200 && fs.existsSync(path.join(W, 'view/out/frames/t_plates/f000010.jpg')), r);
r = await req('POST', '/need', { body: { frames: [10, 11] } }); ok('the store then lacks frame 11 and no longer frame 10', JSON.stringify(r.frames) === '[11]', r);
r = await put('p', 'f000011.jpg', img('a.jpg'), {}, { sha: 'f'.repeat(64) }); ok('bytes that do not match the sha256 sent with them are refused (400)', r.status === 400, r);
r = await put('p', 'f000011.jpg', img('small.jpg')); ok('a frame of another size is refused (409)', r.status === 409, r);
r = await put('p', 'f000011.jpg', img('a.jpg').subarray(0, 300)); ok('a truncated file is refused (409)', r.status === 409, r);
r = await put('p', 'f000099.jpg', img('a.jpg')); ok('a frame that is not in this render is refused (409)', r.status === 409, r);
r = await put('p', 'f000011.jpg', img('a.jpg'), { spec: 'ANOTHER' }); ok('a frame that belongs to another render is refused (409)', r.status === 409, r);
r = await put('p', 'f000011.png', img('p.png'), { words: 1 }); ok('a plate with words is refused while its words are not here (409)', r.status === 409, r);
r = await put('p', 'f000011.jpg', img('a.jpg'), { words: 1 }); ok('a frame with words must be a PNG: a JPEG is refused (409)', r.status === 409, r);
r = await put('w', 'f000011.png', img('w.png')); const r2 = await put('p', 'f000011.png', img('p.png'), { words: 1 }); ok('words first, then the PNG plate: both kept', r.status === 200 && r2.status === 200, [r, r2]);
r = await put('p', 'f000010.jpg', img('b.jpg'), { node: '2', w: 'n2:g0_0' }); ok('a frame offered a second time is answered "had", and the first one stays', r.had === true && sha(fs.readFileSync(path.join(W, 'view/out/frames/t_plates/f000010.jpg'))) === sha(img('a.jpg')), r);
await req('POST', '/fail', { body: { worker: 'n1:g0_0', node: '1', why: 'CONTEXT LOST in frame 12 (seen before the read-back)', sess: 's1' } });
await req('POST', '/ready', { body: { worker: 'n1:g0_0', node: '1', gpu: 0, sess: 's1b' } });
const t3 = await req('POST', '/take', { body: { worker: 'n1:g0_0', node: '1' } }); ok('after a lost context the piece comes back with only the frames not yet stored: 12 and 13', JSON.stringify(t3.frames?.map(x => x.f)) === '[12,13]', t3);
r = await req('GET', '/status'); ok('the lost context is counted', r.events?.context_lost === 1, r.events);
for (const f of [12, 13, 14, 15, 16, 17]) await put('p', `f0000${f}.jpg`, img('a.jpg'), { sess: 's1b', resent: f > 15 ? 1 : 0 });
r = await req('POST', '/take', { body: { worker: 'n1:g1_0', node: '1' } }); ok('a piece whose frames all came another way is not handed out empty: the browser that holds the last frame is told to wait', r.wait > 0 && !r.frames, r);
await put('p', 'f000030.jpg', img('a.jpg'));
r = await req('POST', '/take', { body: { worker: 'n1:g0_0', node: '1' } }); ok('when every frame is stored a browser that asks is told "done"', r.done === true, r);
await req('POST', '/bye', { body: { node: '1' } });
for (let i = 0; i < 80 && head.code === null; i++) await sleep(100);
const done = JSON.parse(fs.readFileSync(path.join(W, 'state/render_done.json'), 'utf8'));
ok('the head ends clean: exit 0, every frame accounted for, the lost frame named', head.code === 0 && done.ok === true && done.have === 9 && done.events_detail.lost[0].frame === 12, [head.code, done.ok, done.have]);
ok('frames that have words are listed for tools/v10.py (_png_frames.json)', fs.readFileSync(path.join(W, 'view/out/frames/t_plates/_png_frames.json'), 'utf8') === '[11]');
const lines = fs.readFileSync(path.join(W, 'state/manifest.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(o => o.k === 'p'); ok('the manifest names who rendered each frame, in which session, with its sha256', lines.length === 9 && lines.every(o => o.sha && o.sess && o.node), lines.length);
head = await start('A', 'state2');
for (let i = 0; i < 80 && head.code === null; i++) await sleep(100);
ok('a second head over the same store keeps every frame and has nothing to render', /already holds 9 of the 9 frames/.test(head.out()) && head.code === 0, head.out().slice(-300));
fs.writeFileSync(path.join(W, 'view/out/frames/t_plates/f000013.jpg'), img('a.jpg').subarray(0, 200));
head = await start('A', 'state3'); ok('a frame truncated on the disk is moved aside and goes back to the pool', /f000013.jpg in the store is not a whole frame/.test(head.out()) && /8 of the 9 frames/.test(head.out()), head.out().slice(-400)); head.kill();
head = await start('B', 'state4'); for (let i = 0; i < 50 && head.code === null; i++) await sleep(100);
ok('a head for ANOTHER render over this store refuses to mix (exit 2)', head.code === 2 && /REFUSED/.test(head.out()), [head.code, head.out().slice(-200)]);
fs.rmSync(W, { recursive: true, force: true });
console.log(`== head self-test: ${pass} of ${n} passed`); process.exit(pass === n ? 0 : 1);
