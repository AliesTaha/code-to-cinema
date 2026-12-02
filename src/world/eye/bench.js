// v11 eyeswarm arch: bench.js: THE EYE ALONE, LARGE, TURNING, IN BLUE AND RED: where a builder judges its system without the hall (lab/v11/eye/ARCH.md).
//   It is drawn by the film's own engine (sub-frames, motion blur, bloom, grade), on the film's page: index.html?eyebench=1 (the farm renders only that page and
//   sends only src/ and index.html), or eyebench.html for a look on this machine. NOT part of the film; the architect's file (ask for what the bench lacks).
//
//   node tools/render.mjs seq --root lab/v11/fix/eyeswarm/tree --q "eyebench=1" --frames 0-191 --dir lab/v11/eye/<system>/turn --fmt jpg --w 1920 --h 1080 --spp 12
//
// THE RUN is 8 s (192 frames at 24), the same for everybody (ASK below):
//   0.0 - 2.4   it surveys the hall: three places, wide turns                      2.4 - 3.9   a saccade to one candidate, the lock tightens
//   3.9 - 5.0   it looks far off to the side and up (55 degrees: the test of "a cage and not an eye"); BE SEATED comes on at 4.2
//   5.0 - 5.3   the snap to RED, on the candidate; REMAIN SEATED                   5.3 - 7.0   wrath, held          7.0 - 8.0   it lets go: blue, the survey again
// Query (all optional; after eyebench=1):
//   view=close | hall | side | below | iris      the lens (close: the Eye fills the frame; hall: a candidate's seat, 62 m; side: 50 degrees off; below: under it; iris: into the lens)
//   orbit=<degrees>      the lens swings that far to either side of its view through the run (parallax)
//   red=0 | 1            never red / red throughout (default: the run's own snap at 5.0)
//   yaw=&pitch=          degrees: hold this look (the run's other events go on); pupil=, lock=, word=A|B (| = a new line), on=
//   sys=iris,body        build only these systems (the others are absent);  swarm=0   today's Eye (src/world/holoeye.js), for comparison
//   env=0                no board, floor or helmets (black);  board=<0..3>   how pale the board behind it is (1 = as in h2_sit_high)
//   p=<json>             a system's parameters: p={"iris":{"gain":1.3}}
//   hold=<seconds>       freeze the run at this instant while time goes on (to watch a state idle)
// window.__film.cost() measures the cost of every system against today's Eye (see ARCH.md, "the budget").
import * as THREE from 'three';
import { Engine } from '../../engine/engine.js';
import { createHoloEye } from '../holoeye.js';
import { createSwarmEye, eyeModules } from './index.js';
import { SYSTEMS, BUDGET, smoother, mix, clamp } from './api.js';

const R = 3.4, CAND = [-4.5, -8.2, 46], DUR = 8;      // the Eye's radius as in the hall; a candidate's head (metres from the Eye's centre); the run
const OPTS = { radius: R, seed: 7, caption: { y: -4.35, w: 17.6, h: 2.0, z: 0.4 }, env: { floorY: -9.55, boardY: -1.05, boardZ: -5.3, boardW: 22, boardH: 9 },
  emitters: [[-10.7, 4.35], [10.7, 4.35], [-10.7, -4.2], [10.7, -4.2]].map(([x, y]) => [x, y - 1.05, 0.35 - 5.3]) };
const SURVEY = [[14, -9, 40], [-12, -8.5, 60], [6, -4, 70]], FAR = [40, 12, 28];

/** THE RUN: what is asked of the Eye at second u of it (a pure function; the shape eyeplay.js gives: { target (world), state, word }) */
export function benchAsk(u, F = {}) {
  u = ((u % DUR) + DUR) % DUR; const P = (a, b, k) => a.map((v, i) => mix(v, b[i], k)), step = (t0, d) => smoother((u - t0) / d);
  let target = P(P(SURVEY[0], SURVEY[1], step(0.8, 0.5)), SURVEY[2], step(1.7, 0.45)), lock = 0, red = 0, word = { text: '', on: 0 };
  if (u >= 2.4) { target = P(target, CAND, step(2.4, 0.12)); lock = step(2.5, 0.6); }
  if (u >= 3.9) { target = P(CAND, FAR, step(3.9, 0.35)); lock = 1 - step(3.9, 0.2); }
  if (u >= 4.2) word = { text: 'BE SEATED', on: step(4.2, 0.5) };
  if (u >= 5.0) { target = P(FAR, CAND, step(5.0, 0.14)); lock = step(5.0, 0.2); red = step(5.0, 0.25); word = { text: 'REMAIN SEATED', on: step(5.1, 0.5) }; }
  if (u >= 7.0) { target = P(CAND, SURVEY[0], step(7.0, 0.9)); lock = 1 - step(7.0, 0.5); red = 1 - step(7.0, 0.6); word = { text: 'REMAIN SEATED', on: 1 - step(7.0, 0.4) }; }
  if (F.red != null) red = F.red; if (F.lock != null) lock = F.lock;
  if (F.yaw != null || F.pitch != null) { const y = (F.yaw || 0) * Math.PI / 180, p = (F.pitch || 0) * Math.PI / 180; target = [Math.sin(y) * Math.cos(p) * 40, -Math.sin(p) * 40, Math.cos(y) * Math.cos(p) * 40]; }
  if (F.word != null) word = { text: F.word, on: F.on ?? 1 };
  const words = Math.sin(Math.PI * clamp(word.on)) * (word.text ? 1 : 0);      // as eyeplay.js: the swell while a word is struck on
  return { target, word, state: { level: 1 + 0.45 * words + 0.15 * red, pupil: F.pupil ?? clamp((mix(0.62, 0.30, lock) + 0.35 * words) * (1 - 0.9 * red)), open: 1 + 0.08 * lock, red, pulse: clamp(word.on), alert: 0, lock,
    beam: clamp(0.22 + 0.5 * lock + 0.6 * red, 0, 1.3), glare: red, gain: 1, mode: '@' + (u + 100) /* v11 eyeswarm integ: (round 2: a page time with no score: motion.js's strobe in a saccade) */ } };
}

const VIEWS = { close: { pos: [0, -1.2, 30], look: [0, -1.2, 0], focal: 50 }, hall: { pos: [0, -8.2, 62], look: [0, -1.2, 0], focal: 35 }, side: { pos: [20, -2, 17], look: [0, -0.6, 0], focal: 50 },
  below: { pos: [-2, -8.4, 13], look: [0, -0.5, 0], focal: 28 }, iris: { pos: [0, 0, 13], look: [0, 0, 0], focal: 85 } };

export function startBench(canvas, q) {
  const has = k => q.has(k) && q.get(k) !== '', n = (k, d) => (has(k) ? +q.get(k) : d), F = { red: has('red') ? n('red') : null, lock: has('lock') ? n('lock') : null, yaw: has('yaw') ? n('yaw') : null, pitch: has('pitch') ? n('pitch') : null,
    pupil: has('pupil') ? n('pupil') : null, word: has('word') ? q.get('word').replace(/\|/g, '\n') : null, on: has('on') ? n('on') : null };
  const engine = new Engine({ canvas, width: n('w', 1920), height: n('h', 1080) }); window.engine = engine;
  const scene = engine.scene, view = VIEWS[q.get('view')] || VIEWS.close, swing = n('orbit', 0) * Math.PI / 180, hold = has('hold') ? n('hold') : null;
  let params = {}; try { params = JSON.parse(q.get('p') || '{}'); } catch (e) { console.error('[bench] p is not JSON'); }
  const env = new THREE.Group(); scene.add(env); env.visible = n('env', 1) !== 0;
  { const b = n('board', 1), basic = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k) });      // (unlit: what the hall's light makes of them in h2_sit_high, roughly)
    const board = new THREE.Mesh(new THREE.PlaneGeometry(22, 9), basic([0.045, 0.075, 0.125], b)); board.position.set(0, -1.05, -5.3); env.add(board);
    for (const [w, h, x, y] of [[23, 0.3, 0, 3.6], [23, 0.3, 0, -5.7], [0.3, 9.6, -11.3, -1.05], [0.3, 9.6, 11.3, -1.05]]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), basic([0.20, 0.24, 0.30])); bar.position.set(x, y, -5.2); env.add(bar); }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 100), basic([0.010, 0.012, 0.016])); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -9.55, 44); env.add(floor);
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 16, 12), basic([0.03, 0.033, 0.04]), 17 * 16), M = new THREE.Matrix4(); let i = 0;
    for (let ix = 0; ix < 17; ix++) for (let iz = 0; iz < 16; iz++) heads.setMatrixAt(i++, M.makeTranslation((ix - 8) * 2 + (ix >= 8 ? 0.7 : -0.7), -8.2, 10 + iz * 3.2)); env.add(heads); }
  const mk = swarm => (swarm ? createSwarmEye({ ...OPTS, params, only: has('sys') ? q.get('sys') : null }) : createHoloEye({ ...OPTS, swarm: 0 }));
  let eye = mk(n('swarm', 1) !== 0); scene.add(eye.group);
  const bad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xff0000, depthTest: false })); bad.renderOrder = 99; bad.visible = false; scene.add(bad);      // a red bar across the top: a system failed (read the console)
  const lookM = new THREE.Matrix4(), _p = new THREE.Vector3(), _l = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const drive = (e, t) => { const u = hold ?? t, a = benchAsk(u, F); e.setState(a.state); e.aimWorld(a.target); e.setWord(a.word.text, a.word.on); if (e.setAskAt) e.setAskAt(dt => benchAsk(u - (hold != null ? 0 : dt), F)); e.update(t); };
  engine.onSubframe = (ts) => { const a = swing * Math.sin(2 * Math.PI * ts / DUR), c = Math.cos(a), s = Math.sin(a);
    _l.fromArray(view.look); _p.fromArray(view.pos).sub(_l); _p.set(_p.x * c + _p.z * s, _p.y, -_p.x * s + _p.z * c).add(_l);
    engine.camera.position.copy(_p); engine.camera.quaternion.setFromRotationMatrix(lookM.lookAt(_p, _l, UP)); Object.assign(engine.lens, { focal: view.focal, fstop: 16, focus: _p.distanceTo(_l), shutter: 0.5 });
    drive(eye, ts);
    const f = eye.failed && Object.keys(eye.failed).length; bad.visible = !!f; if (f) { engine.camera.updateMatrixWorld(); bad.position.set(0, 0.19, -1).applyMatrix4(engine.camera.matrixWorld); bad.quaternion.copy(engine.camera.quaternion); bad.scale.set(2, 0.02, 1); } };
  const ready = (async () => { try { const f = new FontFace('HaldenOswald', 'url(/assets/fonts/Oswald-Variable.ttf)', { weight: '200 700' }); await f.load(); document.fonts.add(f); } catch (e) { /* the word falls back to a system face */ } return true; })();
  const info = { duration: DUR, fps: 24, shots: [], eye: { modules: eyeModules, swarm: !!eye.swarm } };

  /** THE COST: ms of one sub-frame at 1920x1080 in the `close` view at 5.5 s of the run (red, the word coming on); noiseMs = two empty runs apart: a share under that is nothing: nothing, today's Eye, the swarm's, each system alone.
   *  { today, swarm, ratio (swarm / today: the law is <= BUDGET.total), systems: { name: { ms, share (of today's), budget, calls, tris } } } */
  async function cost({ reps = 9, spp = 24, w = 1920, h = 1080, t = 5.5 } = {}) { await ready;
    const today = createHoloEye({ ...OPTS, swarm: 0 }), sw = eye.swarm ? eye : createSwarmEye({ ...OPTS, params }), gl = engine.renderer.getContext(), px = new Uint8Array(4), keepOn = engine.onSubframe, keepEye = eye;
    scene.remove(eye.group); scene.add(today.group, sw.group); const V = VIEWS.close; let cur = null;
    engine.onSubframe = ts => { engine.camera.position.fromArray(V.pos); engine.camera.quaternion.setFromRotationMatrix(lookM.lookAt(_p.fromArray(V.pos), _l.fromArray(V.look), UP)); Object.assign(engine.lens, { focal: V.focal, fstop: 16, focus: 30 }); if (cur) drive(cur, ts); };
    const run = async () => { let best = 1e9, st = null; for (let i = 0; i < reps + 1; i++) { const t0 = performance.now(); st = await engine.renderFrame({ t, spp, width: w, height: h }); engine.renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i) best = Math.min(best, performance.now() - t0); }
      return { ms: best / spp, calls: st.calls / spp, tris: st.triangles / spp }; };
    const set = (a, b, only) => { today.group.visible = a; sw.group.visible = b; cur = a ? today : b ? sw : null; for (const s of SYSTEMS) sw.show(s, only === undefined || only === s); };
    const r2 = x => Math.round(x * 1000) / 1000;
    set(false, false); await run(); const none = await run(), none2 = await run(); set(true, false); const T = await run(); set(false, true); const S = await run(); set(false, true, null); const bare = await run();      // (bare: the swarm driven, nothing of it drawn = its CPU)
    const eyeMs = Math.max(T.ms - none.ms, 1e-3);
    const out = { size: [w, h], spp, emptyMs: r2(none.ms), noiseMs: r2(Math.abs(none2.ms - none.ms)), today: { ms: r2(eyeMs), calls: Math.round(T.calls - none.calls), tris: Math.round(T.tris - none.tris) },
      swarm: { ms: r2(S.ms - none.ms), calls: Math.round(S.calls - none.calls), tris: Math.round(S.tris - none.tris) }, ratio: r2((S.ms - none.ms) / eyeMs), law: BUDGET.total,
      cpu: { ms: r2(bare.ms - none.ms), share: r2((bare.ms - none.ms) / eyeMs), note: 'index.js + motion.pose + every update(), nothing drawn' }, systems: {} };
    for (const s of SYSTEMS) { if (!sw.systems[s] || s === 'motion') continue; set(false, true, s); const x = await run(); out.systems[s] = { ms: r2(x.ms - bare.ms), share: r2((x.ms - bare.ms) / eyeMs), budget: BUDGET[s].share, calls: Math.round(x.calls - none.calls), capCalls: BUDGET[s].calls, tris: Math.round(x.tris - none.tris), capTris: BUDGET[s].tris }; }
    set(false, true); scene.remove(today.group); if (sw !== keepEye) scene.remove(sw.group); scene.add(keepEye.group); keepEye.group.visible = true; today.dispose(); if (sw !== keepEye) sw.dispose(); engine.onSubframe = keepOn; return out; }

  window.__film = { ready, info, cost, async overlay() { return null; },
    // v11 eye5 hall: ?eyebench=1&cost=1 = THE COST MEASURED WHERE THE FRAME IS RENDERED (the farm's card): cost() runs once in this browser and its numbers are written on the frame
    async render(o) { await ready; if (q.get('cost') && !window.__cost) { const RN = []; for (let i = 0; i < 7; i++) RN.push(await cost({ reps: 9 })); RN.sort((a, b) => a.noiseMs - b.noiseMs); window.__cost = RN[0]; console.log('cost', JSON.stringify(RN)); const C = window.__cost /* (the card is shared: seven rounds, the quietest one in full, every round's ratio under it) */, cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 1920, 1080); c.fillStyle = '#9a9a9a'; c.font = '30px monospace';
        const L = [`COST ${C.size.join('x')} spp ${C.spp}  empty ${C.emptyMs} ms  noise ${C.noiseMs} ms`, `pre-swarm Eye ${C.today.ms} ms  calls ${C.today.calls} tris ${C.today.tris}`, `whole Eye ${C.swarm.ms} ms  calls ${C.swarm.calls} tris ${C.swarm.tris}`, `RATIO ${C.ratio}  (law ${C.law})  cpu ${C.cpu.ms} ms`, ...Object.entries(C.systems).map(([k, v]) => `${k.padEnd(7)} ${String(v.ms).padEnd(6)} ms  share ${String(v.share).padEnd(6)} calls ${v.calls} tris ${v.tris}`), 'rounds (noise ms : ratio): ' + RN.map(r => r.noiseMs + ' : ' + r.ratio).join('   ')];
        L.forEach((l, i) => c.fillText(l, 60, 90 + i * 62)); const hud = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, depthWrite: false, toneMapped: false })); hud.renderOrder = 100; hud.frustumCulled = false; eye.group.visible = false; env.visible = false; scene.add(hud);
        const on0 = engine.onSubframe; engine.onSubframe = ts => { on0(ts); engine.camera.updateMatrixWorld(); hud.position.set(0, 0, -1).applyMatrix4(engine.camera.matrixWorld); hud.quaternion.copy(engine.camera.quaternion); const hh = 2 * Math.tan(engine.camera.fov * Math.PI / 360); hud.scale.set(hh * engine.camera.aspect, hh, 1); }; }
      const s = await engine.renderFrame({ ...o, spp: o.spp || 12 }); console.log('frame', JSON.stringify({ t: o.t, ms: Math.round(s.ms), spp: s.spp, calls: s.calls, tris: s.triangles, failed: Object.keys(eye.failed || {}) })); } };
  window.eye = eye; return window.__film;
}
