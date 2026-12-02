// head.mjs: runs ON ONE farm node (the "head") for one film render: THE POOL every node draws its frames from, and THE STORE every node sends its finished
// frames to. tools/farm/film.sh starts it (through tools/farm/multi/film.py). Written 29 Nov 2026 (lab/v11/farm/multi/README.md).
//
//   node head.mjs --spec <spec.json> --plan <plan.json> --view <view> --state <dir> [--port 0] [--piece 24] [--tick 10]
//
// The pool. The frames still to render (page frames, in page order) are cut into pieces of --piece consecutive frames. A browser asks for a piece (POST /take),
// renders it, sends each frame as it is finished (PUT /frame/p/<file>, /frame/w/<file>) and asks again. A browser is handed the piece that FOLLOWS its last one
// when that is still free (it stays in one scene and keeps rendering consecutive frames); otherwise the middle of the longest run of free pieces. So the nodes
// share the film in proportion to how fast they are, nobody waits for a fixed share, and:
//   - a browser or a node that stops (no heartbeat for 60 s, or its driver says so) loses its pieces: what it had not sent goes back to the pool;
//   - when the pool is empty a free browser is handed what is left of the slowest piece still out, from its far end (two browsers then close in on each other);
//   - a piece that fails three times is cut into single frames; a single frame that fails four times is given up, and the render FAILS naming it.
// The store. A frame is kept only whole: the length and the sha256 the sender gives must match what arrived, the file must be a JPEG / PNG of the film's size,
// it is written under another name and renamed. A frame that has words is a PNG plate plus a PNG of the words, and the plate is refused until its words are
// here. Every stored frame gets a line in <state>/manifest.jsonl (who rendered it, on which GPU, in which browser session, its sha256).
// The folders are tools/v10.py's: <view>/out/frames/<tag>_plates and <tag>_words. <tag>_plates/_render.json says which render these frames belong to: a folder
// that holds another render's frames is refused (exit 2), never mixed.
// Every request must carry the run's token (x-mt-token): a random number made HERE at start (<state>/token), so that nothing else in the cluster's network can
// write into the store. It is not a credential of anybody's and is worthless when the render has ended.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { arg as A, sha256, fname, stamp, imageFault } from './mlib.mjs';

const argv = process.argv.slice(2), arg = (k, d) => A(argv, k, d);
const spec = JSON.parse(fs.readFileSync(arg('spec'), 'utf8')), plan = JSON.parse(fs.readFileSync(arg('plan'), 'utf8'));
const VIEW = path.resolve(arg('view')), STATE = path.resolve(arg('state')), PIECE = +arg('piece', spec.piece || 24), TICK = +arg('tick', 10) * 1000;
const PLATES = path.join(VIEW, 'out/frames', `${spec.tag}_plates`), WORDS = path.join(VIEW, 'out/frames', `${spec.tag}_words`);
const W = spec.w, H = spec.h, T0 = Date.now();
const log = (...a) => console.log(stamp(), ...a);
fs.mkdirSync(STATE, { recursive: true }); fs.mkdirSync(PLATES, { recursive: true }); fs.mkdirSync(WORDS, { recursive: true });

// ---- whose frames are in the folder? ---------------------------------------------------------------------------------------------------------------------------
const STAMP = path.join(PLATES, '_render.json');
{ const has = fs.readdirSync(PLATES).some(f => /^f\d{6}\.(jpg|png)$/.test(f)) || fs.readdirSync(WORDS).some(f => /^f\d{6}\.png$/.test(f));
  let old = null; try { old = JSON.parse(fs.readFileSync(STAMP, 'utf8')); } catch {}
  if (has && (!old || old.id !== spec.id)) { log(`== render REFUSED: ${PLATES} holds frames of another render (${old ? `${old.snapshot} ${old.w}x${old.h} spp ${old.spp} q "${old.q}", id ${String(old.id).slice(0, 12)}` : 'no record beside them'}); this one is ${spec.snapshot} ${W}x${H} spp ${spec.spp} q "${spec.q}", id ${spec.id.slice(0, 12)}. Use another tag, or --restart to move the old frames aside.`); process.exit(2); }
  fs.writeFileSync(STAMP, JSON.stringify({ ...spec, started_utc: new Date().toISOString() }, null, 1)); }

// ---- the frames ------------------------------------------------------------------------------------------------------------------------------------------------
const need = plan.frames, scaleOf = new Map(need.map((f, i) => [f, plan.scales ? plan.scales[i] : 1])), wantSet = new Set(need);
const have = new Map();      // frame -> { ext, words } once its plate (and its words, if it has any) are in the store
const MAN = path.join(STATE, 'manifest.jsonl'); const man = fs.createWriteStream(MAN, { flags: 'a' }); const record = o => man.write(JSON.stringify(o) + '\n');
const known = new Map();     // file name -> sha256, from earlier runs of this render
try { for (const l of fs.readFileSync(MAN, 'utf8').split('\n')) { if (!l) continue; try { const o = JSON.parse(l); if (o.k === 'p' || o.k === 'w') known.set(o.k + '/' + o.name, o.sha); } catch {} } } catch {}
{ let found = 0, bad = 0; const aside = (dir, name, why) => { fs.mkdirSync(path.join(dir, '_bad'), { recursive: true }); fs.renameSync(path.join(dir, name), path.join(dir, '_bad', name)); bad++; log(`  ${name} in the store is not a whole frame (${why}): moved to _bad, it will be rendered again`); };
  const wordsOk = new Set();
  for (const name of fs.readdirSync(WORDS)) { if (!/^f\d{6}\.png$/.test(name)) continue; const why = imageFault(fs.readFileSync(path.join(WORDS, name)), W, H); if (why) aside(WORDS, name, why); else wordsOk.add(+name.slice(1, 7)); }
  for (const name of fs.readdirSync(PLATES)) { if (!/^f\d{6}\.(jpg|png)$/.test(name)) continue; const f = +name.slice(1, 7), ext = name.slice(8);
    if (!wantSet.has(f)) continue;
    const why = imageFault(fs.readFileSync(path.join(PLATES, name)), W, H); if (why) { aside(PLATES, name, why); continue; }
    if (ext === 'png' || !wordsOk.has(f)) { have.set(f, { ext, words: wordsOk.has(f) && ext === 'png' }); found++; } }      // tools/v10.py's rule: a JPEG plate of a frame that has words does not count
  if (found || bad) log(`the store already holds ${found} of the ${need.length} frames of this render` + (bad ? `; ${bad} broken files moved aside` : '')); }

const pieces = [];           // { id, frames, state: 'free' | 'out' | 'done' | 'poison', leases: Map(worker -> t), tries }
{ let cur = []; const flush = () => { if (cur.length) pieces.push({ id: pieces.length, frames: cur, state: 'free', leases: new Map(), tries: 0 }); cur = []; };
  for (const f of need) { if (have.has(f)) { flush(); continue; } if (cur.length && (f !== cur[cur.length - 1] + 1 || cur.length >= PIECE)) flush(); cur.push(f); } flush(); }
const todoAtStart = need.length - have.size;
const left = p => p.frames.filter(f => !have.has(f));
const workers = new Map();   // id "n2:g3_0" -> { node, gpu, last piece id, piece, frames, ms, lost, sess }
const nodes = new Map();     // node -> { beat, gpus, host, browsers, stored, bytes, dead, gpuLoad, said_bye }
const events = { lost: [], failed: [], poison: [], dup: 0, refused: 0, node_dead: [] };
const perFrame = new Map();  // frame -> stats row
let stored = 0, storedBytes = 0, finished = false, finishedAt = 0, lastStoreAt = Date.now();

function freeLeases(wid, why) {
  for (const p of pieces) if (p.leases.has(wid)) { p.leases.delete(wid);
    if (p.state === 'out' && p.leases.size === 0) { const l = left(p);
      if (!l.length) { p.state = 'done'; continue; }
      if (why) { p.tries++; events.failed.push({ piece: p.id, frames: l.length, first: l[0], worker: wid, why: String(why).slice(0, 300), at: stamp() }); }
      if (p.tries >= 3 && l.length > 1) { p.state = 'done'; p.frames = p.frames.filter(f => have.has(f)); for (const f of l) pieces.push({ id: pieces.length, frames: [f], state: 'free', leases: new Map(), tries: 0, single: true }); log(`  piece ${p.id} failed ${p.tries} times: its ${l.length} frames left are now dealt one by one`); }
      else if (p.tries >= 4) { p.state = 'poison'; events.poison.push(...l); log(`  frame(s) ${l.join(',')} FAILED ${p.tries} times (${String(why).slice(0, 200)}): given up`); }
      else p.state = 'free'; } }
}
function take(wid) {
  const w = workers.get(wid); let p = null;
  for (const q of pieces) if (q.state === 'free' && !left(q).length) q.state = 'done';      // its frames came another way (a helper, or a node offering what it already held)
  if (w.last !== null && w.last + 1 < pieces.length) { const n = pieces[w.last + 1], cur = pieces[w.last]; if (n.state === 'free' && n.frames[0] === cur.frames[cur.frames.length - 1] + 1) p = n; }
  if (!p) {      // the longest run of free pieces: its start if nobody is working towards it, else its middle
    let best = null, a = -1; const runs = [];
    for (let i = 0; i <= pieces.length; i++) { const free = i < pieces.length && pieces[i].state === 'free' && !pieces[i].single; if (free && a < 0) a = i; if (!free && a >= 0) { runs.push([a, i]); a = -1; } }
    for (const r of runs) if (!best || r[1] - r[0] > best[1] - best[0]) best = r;
    if (best) { const [x, y] = best, prev = x > 0 ? pieces[x - 1] : null; const followed = prev && prev.state === 'out' && prev.frames[prev.frames.length - 1] + 1 === pieces[x].frames[0];
      p = pieces[followed ? x + Math.floor((y - x) / 2) : x]; }
    else p = pieces.find(q => q.state === 'free') || null;      // the single frames of a piece that kept failing
  }
  if (p) { p.state = 'out'; p.leases.set(wid, Date.now()); w.last = p.id; return { piece: p.id, frames: left(p).map(f => ({ f, scale: scaleOf.get(f) })) }; }
  // nothing free: help with the piece that has most left, from its far end (never one this browser's own node is the only one working on, unless it is stuck)
  let slow = null, most = 1;
  for (const q of pieces) if (q.state === 'out' && q.leases.size === 1 && !q.leases.has(wid)) { const n = left(q).length, age = Date.now() - [...q.leases.values()][0]; if (n > most && age > 15000) { most = n; slow = q; } }
  if (slow) { slow.leases.set(wid, Date.now()); events.dup++; return { piece: slow.id, dup: true, frames: left(slow).reverse().map(f => ({ f, scale: scaleOf.get(f) })) }; }
  return null;
}
const allDone = () => have.size >= need.length;
const outstanding = () => pieces.filter(p => p.state === 'free' || p.state === 'out').length;

// ---- the server ------------------------------------------------------------------------------------------------------------------------------------------------
const TOKEN = crypto.randomBytes(24).toString('hex'); fs.writeFileSync(path.join(STATE, 'token'), TOKEN, { mode: 0o600 });
const body = req => new Promise((res, rej) => { const parts = []; req.on('data', d => parts.push(d)); req.on('end', () => res(Buffer.concat(parts))); req.on('error', rej); });
const json = (res, code, o) => { const b = Buffer.from(JSON.stringify(o)); res.writeHead(code, { 'content-type': 'application/json', 'content-length': b.length }); res.end(b); };
const server = http.createServer(async (req, res) => {
  try {
    if (req.headers['x-mt-token'] !== TOKEN) { events.refused++; req.resume(); return json(res, 403, { error: 'no token' }); }
    const url = new URL(req.url, 'http://x');
    if (req.method === 'PUT' && url.pathname.startsWith('/frame/')) {
      const [, , kind, name] = url.pathname.split('/'); const buf = await body(req); const meta = JSON.parse(req.headers['x-mt-meta'] || '{}');
      if (!/^[pw]$/.test(kind) || !(kind === 'p' ? /^f\d{6}\.(jpg|png)$/ : /^f\d{6}\.png$/).test(name)) return json(res, 400, { error: 'bad name' });
      const f = +name.slice(1, 7), ext = name.slice(8);
      if (!wantSet.has(f)) return json(res, 409, { error: `frame ${f} is not in this render` });
      if (meta.spec !== spec.id) return json(res, 409, { error: 'this frame belongs to another render' });
      if (+req.headers['content-length'] !== buf.length || req.headers['x-mt-sha'] !== sha256(buf)) return json(res, 400, { error: 'the bytes that arrived are not the bytes that were sent' });
      const why = imageFault(buf, W, H); if (why) return json(res, 409, { error: `${name}: ${why}` });
      const dir = kind === 'p' ? PLATES : WORDS, dst = path.join(dir, name);
      if (kind === 'p') {
        if (have.has(f)) return json(res, 200, { ok: true, had: true });      // another browser was first: the first one stays
        if (meta.words && !fs.existsSync(path.join(WORDS, fname(f, 'png')))) return json(res, 409, { error: `the words of frame ${f} are not here yet` });
        if (!!meta.words !== (ext === 'png') && !spec.png) return json(res, 409, { error: `frame ${f}: a frame with words is a PNG, one without a JPEG` });
      }
      await fs.promises.writeFile(dst + '.part', buf); await fs.promises.rename(dst + '.part', dst);
      record({ k: kind, name, f, bytes: buf.length, sha: req.headers['x-mt-sha'], node: meta.node, gpu: meta.gpu, w: meta.w, sess: meta.sess, piece: meta.piece, resent: meta.resent || undefined, at: Date.now() });
      if (kind === 'p') { have.set(f, { ext, words: !!meta.words }); stored++; storedBytes += buf.length; lastStoreAt = Date.now(); const n = nodes.get(meta.node); if (n) { n.stored++; n.bytes += buf.length; }
        for (const other of ext === 'png' ? ['jpg'] : ['png']) { const o = path.join(PLATES, fname(f, other)); if (fs.existsSync(o)) { fs.mkdirSync(path.join(PLATES, '_stale'), { recursive: true }); fs.renameSync(o, path.join(PLATES, '_stale', fname(f, other))); } }
        if (!meta.words) { const o = path.join(WORDS, fname(f, 'png')); if (fs.existsSync(o)) { fs.mkdirSync(path.join(WORDS, '_stale'), { recursive: true }); fs.renameSync(o, path.join(WORDS, '_stale', fname(f, 'png'))); } } }
      return json(res, 200, { ok: true });
    }
    if (req.method === 'GET' && url.pathname === '/status') return json(res, 200, status());
    if (req.method !== 'POST') return json(res, 404, { error: 'no such thing' });
    const o = JSON.parse((await body(req)).toString('utf8') || '{}');
    if (url.pathname === '/hello') {      // a node's driver: here I am, with these GPUs
      if (o.spec !== spec.id) return json(res, 409, { error: `node ${o.node} was started for another render` });
      nodes.set(o.node, { ...(nodes.get(o.node) || { stored: 0, bytes: 0 }), beat: Date.now(), host: o.host, gpus: o.gpus, per_gpu: o.per_gpu, browsers: 0, dead: false, said_bye: false, hello: Date.now(), renderer: '', gpuLoad: [] });
      log(`  node ${o.node} (${o.host}) joins: GPUs [${o.gpus}] x ${o.per_gpu} browser(s)`);
      return json(res, 200, { ok: true, have: o.want_have ? [...have.keys()] : undefined });
    }
    if (url.pathname === '/beat') { const n = nodes.get(o.node); if (n) { n.beat = Date.now(); n.gpuLoad = o.gpus || []; n.browsers = o.browsers ?? n.browsers; if (n.dead) { n.dead = false; log(`  node ${o.node} is back`); } } return json(res, 200, { ok: true, done: finished || allDone() }); }
    if (url.pathname === '/ready') {      // a browser has built its page
      workers.set(o.worker, { ...(workers.get(o.worker) || { frames: 0, ms: 0, lost: 0, starts: 0 }), node: o.node, gpu: o.gpu, last: null, sess: o.sess, build_ms: o.build_ms, renderer: o.renderer });
      const w = workers.get(o.worker); w.starts++; const n = nodes.get(o.node); if (n) n.renderer = o.renderer; return json(res, 200, { ok: true }); }
    if (url.pathname === '/take') { if (!workers.has(o.worker)) return json(res, 409, { error: 'say /ready first' });
      if (allDone()) return json(res, 200, { done: true }); const t = take(o.worker); return json(res, 200, t || (outstanding() ? { wait: 3 } : { done: true })); }
    if (url.pathname === '/need') return json(res, 200, { frames: (o.frames || []).filter(f => !have.has(f)) });      // before each chunk: which of these does the store still lack?
    if (url.pathname === '/rows') { const w = workers.get(o.worker); for (const r of o.rows || []) { perFrame.set(r[0], r); if (w) { w.frames++; w.ms += r[9] || 0; } } record({ k: 'r', worker: o.worker, node: o.node, rows: o.rows }); return json(res, 200, { ok: true }); }
    if (url.pathname === '/done') { const p = pieces[o.piece]; if (p) { p.leases.delete(o.worker); if (!left(p).length) p.state = 'done'; else if (p.leases.size === 0 && p.state === 'out') p.state = 'free'; } return json(res, 200, { ok: true }); }
    if (url.pathname === '/fail') {      // a browser stopped (its driver tells): what it held goes back
      const lost = /CONTEXT LOST|drew nothing/.test(o.why || ''); if (lost) { events.lost.push({ worker: o.worker, sess: o.sess, frame: +(String(o.why).match(/frame (\d+)/) || [0, -1])[1], why: String(o.why).slice(0, 300), at: stamp() }); const w = workers.get(o.worker); if (w) w.lost++; }
      log(`  browser ${o.worker} stopped: ${String(o.why).slice(0, 220)}` + (lost ? '   (no frame was written; what it held goes back to the pool)' : '')); freeLeases(o.worker, o.why || 'stopped'); return json(res, 200, { ok: true }); }
    if (url.pathname === '/bye') { const n = nodes.get(o.node); if (n) { n.said_bye = true; n.browsers = 0; } for (const [id, w] of workers) if (w.node === o.node) freeLeases(id, null); return json(res, 200, { ok: true }); }
    return json(res, 404, { error: 'no such thing' });
  } catch (e) { try { json(res, 500, { error: String(e && e.message) }); } catch {} }
});
server.keepAliveTimeout = 65000; server.requestTimeout = 600000;
server.listen(+arg('port', 0), '0.0.0.0', () => {
  const ip = Object.values(os.networkInterfaces()).flat().find(i => i && i.family === 'IPv4' && !i.internal)?.address || '127.0.0.1';
  fs.writeFileSync(path.join(STATE, 'head.json'), JSON.stringify({ url: `http://${ip}:${server.address().port}`, pid: process.pid, spec: spec.id, started_utc: new Date().toISOString() }));
  log(`head: ${spec.snapshot} -> ${spec.tag}  ${W}x${H} spp ${spec.spp || 'each shot its own'} q "${spec.q}"${spec.mix ? ' (set pieces full, the rest x' + spec.mix_scale + ')' : ''}: ${need.length} frames in the plan, ${todoAtStart} to render in ${pieces.length} pieces of up to ${PIECE}; listening on ${ip}:${server.address().port}`);
});

// ---- progress, the dead, the end -------------------------------------------------------------------------------------------------------------------------------
function status() {
  const el = (Date.now() - T0) / 1000, per = {}; for (const [id, w] of workers) { const n = per[w.node] = per[w.node] || { frames: 0, ms: 0, browsers: 0, lost: 0 }; n.frames += w.frames; n.ms += w.ms; n.lost += w.lost; }
  return { tag: spec.tag, spec: spec.id, frames: need.length, have: have.size, todo_at_start: todoAtStart, stored, stored_mb: +(storedBytes / 2 ** 20).toFixed(1), seconds: +el.toFixed(1), frames_per_min: +(stored / el * 60).toFixed(1), finished,
    pieces: { all: pieces.length, free: pieces.filter(p => p.state === 'free').length, out: pieces.filter(p => p.state === 'out').length, poison: pieces.filter(p => p.state === 'poison').length },
    nodes: Object.fromEntries([...nodes].map(([k, n]) => [k, { host: n.host, gpus: n.gpus, per_gpu: n.per_gpu, browsers: n.browsers, stored: n.stored, mb: +(n.bytes / 2 ** 20).toFixed(1), dead: n.dead, renderer: n.renderer, s_per_frame_per_browser: per[k] && per[k].frames ? +(per[k].ms / per[k].frames / 1000).toFixed(2) : null, lost: per[k]?.lost || 0 }])),
    workers: Object.fromEntries([...workers].map(([k, w]) => [k, { frames: w.frames, s_per_frame: w.frames ? +(w.ms / w.frames / 1000).toFixed(2) : null, starts: w.starts, lost: w.lost, build_s: w.build_ms ? +(w.build_ms / 1000).toFixed(1) : null }])),
    events: { context_lost: events.lost.length, failed_pieces: events.failed.length, given_up_frames: events.poison, helped_pieces: events.dup, refused_requests: events.refused, nodes_dead: events.node_dead } };
}
let last = [Date.now(), 0, new Map()];
const tick = setInterval(() => {
  const now = Date.now();
  for (const [k, n] of nodes) if (!n.dead && !n.said_bye && now - n.beat > 60000) { n.dead = true; events.node_dead.push({ node: k, at: stamp() }); log(`  NODE ${k} IS SILENT (no heartbeat for ${Math.round((now - n.beat) / 1000)} s): its pieces go back to the pool`); for (const [id, w] of workers) if (w.node === k) freeLeases(id, null); }
  const rate = (stored - last[1]) / (now - last[0]) * 60000, avg = stored / (now - T0) * 60000, togo = need.length - have.size;
  const perNode = [...nodes].sort().map(([k, n]) => { const was = last[2].get(k) || 0; const r = (n.stored - was) / (now - last[0]) * 60000; const ws = [...workers.values()].filter(w => w.node === k && w.frames); const spf = ws.length ? ws.reduce((a, w) => a + w.ms, 0) / ws.reduce((a, w) => a + w.frames, 0) / 1000 : 0;
    return `n${k}${n.dead ? ' SILENT' : ''}: ${Math.round(r)}/min, ${n.browsers} br, ${spf ? spf.toFixed(2) : '?'} s/frame/GPU, load ${n.gpuLoad.map(g => g.util).join(' ') || '?'}`; }).join(' | ');
  if (!finished) log(`  frames ${have.size}/${need.length}  ${Math.round(rate)} frames/min now, ${Math.round(avg)} since the start, about ${avg > 0 ? (togo / Math.max(rate, avg * 0.5, 1e-6)).toFixed(1) : '?'} min left | ${perNode}` + (events.lost.length ? ` | contexts lost ${events.lost.length}` : ''));
  last = [now, stored, new Map([...nodes].map(([k, n]) => [k, n.stored]))];
  const done = allDone(), stuck = !done && outstanding() === 0;      // every frame is here, or only given-up frames are missing
  const alive = [...nodes.values()].some(n => !n.dead && !n.said_bye), idle = now - Math.max(lastStoreAt, T0);
  if (!finished && (done || stuck || (!alive && idle > 240000) || idle > +arg('idle', 1800) * 1000)) {
    finished = true; finishedAt = now; const el = (now - T0) / 1000; const miss = need.filter(f => !have.has(f));
    const words = need.filter(f => have.get(f)?.words); fs.writeFileSync(path.join(PLATES, '_png_frames.json'), JSON.stringify(words));
    const S = { ...status(), ok: done, missing: miss.length, missing_frames: miss.slice(0, 400), words_files: words.length, piece: PIECE, per_frame_rows: perFrame.size, events_detail: events, ended_utc: new Date().toISOString(), why: done ? '' : stuck ? 'frames given up' : !alive ? 'no node is rendering' : 'nothing arrived for too long' };
    fs.writeFileSync(path.join(STATE, 'render_done.json'), JSON.stringify(S, null, 1));
    log(done ? `== render done: ${stored} frames in ${el.toFixed(0)} s = ${Math.round(stored / el * 60)} frames/min from ${nodes.size} node(s); ${have.size} of ${need.length} in the store; contexts lost ${events.lost.length}, pieces handed out again ${events.failed.length}`
             : `== render FAILED (${S.why}): ${miss.length} of ${need.length} frames are not in the store` + (events.poison.length ? `; given up: ${events.poison.slice(0, 40).join(',')}` : ''));
  }
  if (finished && (now - finishedAt > 90000 || [...nodes.values()].every(n => n.said_bye || n.dead))) { clearInterval(tick); man.end(() => process.exit(allDone() ? 0 : 1)); }      // the drivers hear "done" on their next heartbeat, stop their browsers and say goodbye
}, TICK);
