// v11 eyeswarm arch: index.js: ONE EYE FROM SIX SYSTEMS (lab/v11/eye/ARCH.md; the law is ./api.js). The architect's and the integrator's file: a builder does
//   not edit it. It has the API of src/world/holoeye.js (createHoloEye), so the hall (film.js) and the opening (open2/metro/screens.js) drive it unchanged:
//     const eye = createSwarmEye({ radius, seed, emitters, caption, env, params, only, off });
//     parent.add(eye.group); each sub-frame: eye.setState({...}); eye.aimWorld(p); eye.setWord(text, on); eye.update(t);
//   New: eye.setAskAt(dt => ({ target: [x, y, z] (world), state: {...}, word: { text, on } }))   what was asked of it dt seconds AGO (a pure function: eyeplay.js);
//        without it the past is taken to be the present (no lag, nothing else changes).
//        eye.systems[name] = { inst, P, root, ball, ok }, eye.show(name, bool), eye.failed
//   setState also takes `lock` (0..1) and `mode` (a word for motion.js), which today's Eye ignores.
// A system that does not load, or throws, is switched off with ONE loud line in the console; the others go on (six builders work in this one tree).
import * as THREE from 'three';
import { SYSTEMS, EYE, BLEND, GLSL, palette, pupilR, hash01, clamp, gazeOf, sharedUniforms } from './api.js';

const MODS = {}, LOAD_FAILED = {};
await Promise.all(SYSTEMS.map(async n => { try { const m = await import(`./${n}.js`); if (typeof m.build !== 'function') throw new Error('it exports no build(ctx)'); MODS[n] = m; }
  catch (e) { LOAD_FAILED[n] = String((e && e.message) || e); console.error(`[eye] SYSTEM ${n} DID NOT LOAD and is left out: ${LOAD_FAILED[n]}`); } }));
// v11 eye4 abyss / integ: A LIVING EYE: ./live_<name>.js stands in for iris.js AND body.js (it is built as the system `iris`; `body` is left out). Since round 4 it IS the
//   film's Eye (`abyss`, the judges' choice, with the grafts); ?k={"eyeLive":0} (or "swarm") = the swarm's iris and body, as before. Its export `tune` (what it asks of the
//   systems it does not own: hybrid's mechanism) is laid over TUNE below.
const EYE_LIVE = (() => { try { const q = new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('k'), v = q ? JSON.parse(q).eyeLive : undefined; return v === undefined || v === null ? 'abyss' : /^[a-z]+$/.test(v || '') && v !== 'swarm' ? v : ''; } catch (e) { return 'abyss'; } })();
let LIVE_TUNE = {};
if (EYE_LIVE) { try { const m = await import(`./live_${EYE_LIVE}.js`); if (typeof m.build !== 'function') throw new Error('it exports no build(ctx)'); MODS.iris = m; delete MODS.body; LIVE_TUNE = m.tune || {}; } catch (e) { console.error(`[eye] LIVE EYE ${EYE_LIVE} DID NOT LOAD, the swarm's iris and body are used: ${(e && e.message) || e}`); } }
export const eyeModules = { loaded: Object.keys(MODS), failed: LOAD_FAILED, live: EYE_LIVE };
const kEye = (() => { try { const q = new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('k'); return (q && JSON.parse(q).eye) || {}; } catch (e) { return {}; } })();
// v11 eyeswarm integ: THE SIX TUNED AS ONE OBJECT (round 1). Between a system's own PARAMS and what a page asks (opts.params, ?k={"eye":{...}}).
//   orbits: the three big rings were pale ribbons of one weight over a body full of plates, and from the hall three near-alike ellipses: they step back, the far side further.
//   iris / body: the limbal line and the socket's bezel were two bright rings side by side: the bezel is the frame, the limbal line a detail.
//   light: 2 samples of the cone (inside its share of the budget; no change seen at 12 sub-frames and more).
const TUNE = { orbits: { rings: 0.62, glyphs: 0.85, back: 0.26 }, iris: { limbus: 0.6 }, body: { rings: 0.8 }, word: { thread: 0 /* v11 eye5 hall: (the blade that writes the word stood as a hard white bar across the letters at the writing head: bench f102-111, f124, f127-133; word.js has 1; at 0.3 it was still a bar; the word is still written from left to right) */, hush: 0.85 /* (round 3: in the two fight shots the blurred letters of LEAVE THE HALL stood as a pale slab behind his head; word.js had 0.5) */ }, light: { pool: 0.045 /* v11 eye5 hall p2: (the director's stop-gap was 0.015 for the old sheet; pass 1's new pool stood at 0.07 and the close fight floor was still blue; now neutral, and off under a close lens that looks down) */, spot: 0.09 /* v11 eye5 hall: (0.05 -> 0.09: the floor's blue sheet was the drawn pool, not this lamp; this is the sheen on the black units and his rim; 1 burnt, 0.12 'figures right') */ /* director 1 Dec: at 1 the Eye's real lamp blew out every shot where it is locked on him in the NEW hall (x_held_round, x_held_liftup, x_held_out, x_fight_*: fight6's finding): he white-hot, the black units pale grey */, steps: 2, spotWrath: 0.32 /* (round 3: with the hall's own red wash and white kicker down in rs_him: reachshots.js) */, flare: 0 /* (round 3: ONE catchlight on the cornea, the iris's own small hard glint; light's was the second) */ } };
const HAZED = ['iris', 'body', 'orbits', 'word'];
const list = v => (v == null ? null : Array.isArray(v) ? v : String(v).split(',').map(s => s.trim()).filter(Boolean));

const ASK0 = { yaw: 0, pitch: 0, target: [0, 0, 30], dist: 30, level: 1, pupil: 0.45, open: 1, wrath: 0, pulse: 0, alert: 0, gain: 1, beam: 0.3, glare: 0, lock: 0, mode: '', haze: 1 /* v11 eyeswarm integ: (round 2: the Eye burns through the hall's haze: film.js) */, hush: 0 /* v11 eyeswarm integ: (round 2: a head is close before it: orbits put their rings out) */, pool: 1 /* v11 next hall4r12: (the hall's builder, for the fight's floor: how much of the pool DRAWN on the floor a set-up keeps; film.js asks it per shot; 1 = as it was) */, word: { text: '', on: 0 } };

export function createSwarmEye(opts = {}) {
  const o = { radius: 3, seed: 7, emitters: [], scan: 62, caption: null, env: null, params: {}, only: null, off: null, ...opts }, R = o.radius;
  const only = list(o.only ?? kEye.only), off = list(o.off ?? kEye.off) || [];
  const group = new THREE.Group(); group.name = 'holo-eye';
  const U = sharedUniforms(o), own = [], failed = { ...LOAD_FAILED }, systems = {};
  const rand = (i, j = 0) => hash01(Math.round(o.seed * 131) + (i | 0) * 7919, j | 0);
  const fail = (name, where, e) => { if (failed[name]) return; failed[name] = `${where}: ${(e && e.message) || e}`; console.error(`[eye] SYSTEM ${name} THREW in ${where} and is switched off: ${(e && e.stack) || e}`); const s = systems[name]; if (s) { s.ok = false; s.root.visible = s.ball.visible = false; } };

  for (const name of SYSTEMS) { const mod = MODS[name]; if (!mod || (only && !only.includes(name)) || off.includes(name)) continue;
    const root = new THREE.Group(), ball = new THREE.Group(), gaze = new THREE.Group(), lid = new THREE.Group(); root.name = `eye-${name}-root`; ball.name = `eye-${name}-ball`; gaze.name = `eye-${name}-gaze`; lid.name = `eye-${name}-lid`;
    ball.scale.setScalar(R); group.add(root, ball); ball.add(gaze, lid);
    const P = { gain: 1, ...(mod.PARAMS || {}), ...((EYE_LIVE && name === 'iris') ? {} : TUNE[name] || {}), ...((name !== 'iris' && LIVE_TUNE[name]) || {}) /* v11 eye4 integ */, ...((o.params && o.params[name]) || {}), ...(kEye[name] || {}) };
    const material = (frag, m = {}) => { const mat = new THREE.ShaderMaterial({ ...BLEND[m.blend || 'add'], side: m.side ?? THREE.DoubleSide, vertexShader: m.vert || GLSL.vert, fragmentShader: GLSL.head + frag,
      uniforms: { ...U, uGain: { value: 1 }, ...(m.uniforms || {}) } }); own.push(mat); return mat; };
    const put = (x, parent, layer) => { x.renderOrder = layer; x.frustumCulled = false; (parent || ball).add(x); if (x.geometry) own.push(x.geometry); return x; };
    const ctx = { THREE, R, seed: o.seed, P, root, ball, gaze, lid, U, material, rand, opts: o, env: o.env || null,
      mesh: (geo, mat, parent, layer = 8) => put(new THREE.Mesh(geo, mat), parent, layer), points: (geo, mat, parent, layer = 8) => put(new THREE.Points(geo, mat), parent, layer), own };
    const s = systems[name] = { name, mod, P, root, ball, gaze, lid, inst: null, ok: true };
    try { s.inst = mod.build(ctx) || {}; } catch (e) { fail(name, 'build', e); } }

  // ---- what is asked of it (holoeye.js's setState / aim / setWord), and what was asked before
  const A = JSON.parse(JSON.stringify(ASK0)); let askAt = null;
  const _v = new THREE.Vector3(), _m = new THREE.Matrix4();
  const look = (a, x, y, z) => { a.target = [x, y, z]; a.dist = Math.max(1e-3, Math.hypot(x, y, z)); a.yaw = Math.atan2(x, z); a.pitch = Math.atan2(-y, Math.hypot(x, z)); return a; };
  const take = (a, f) => { if (!f) return a; for (const k in f) { if (f[k] == null) continue; if (k === 'red') a.wrath = f[k]; else if (k === 'word') a.word = { text: String(f[k].text || ''), on: clamp(f[k].on ?? 1) }; else if (k in ASK0 && k !== 'target' && k !== 'yaw' && k !== 'pitch' && k !== 'dist') a[k] = f[k]; } return a; };
  function setState(f = {}) { take(A, f); }
  function aim(p) { _v.set(p[0] ?? p.x, p[1] ?? p.y, p[2] ?? p.z).sub(group.position).applyQuaternion(group.quaternion.clone().invert()); look(A, _v.x, _v.y, _v.z); return [A.yaw, A.pitch]; }
  function aimWorld(p) { group.updateWorldMatrix(true, false); _v.set(p[0] ?? p.x, p[1] ?? p.y, p[2] ?? p.z); group.worldToLocal(_v); look(A, _v.x, _v.y, _v.z); return [A.yaw, A.pitch]; }
  function setAngles(y, p) { A.yaw = y; A.pitch = p; A.dist = 30; A.target = gazeOf(y, p).multiplyScalar(30).toArray(); }
  function setWord(text, on = 1) { const k = String(text || ''); A.word = { text: k, on: k ? clamp(on) : 0 }; }
  function setAskAt(fn) { askAt = typeof fn === 'function' ? fn : null; }
  const cloneAsk = a => ({ ...a, target: a.target.slice(), word: { ...a.word } });
  const pastAsk = (now, dt) => { let r = null; try { r = askAt(dt); } catch (e) { r = null; } if (!r) return now; const a = take(cloneAsk(now), r.state || r); if (r.word) a.word = { text: String(r.word.text || ''), on: clamp(r.word.on ?? 0) };
    if (r.target) { _v.set(r.target[0], r.target[1], r.target[2]); group.worldToLocal(_v); look(a, _v.x, _v.y, _v.z); } else if (r.yaw != null) { a.yaw = r.yaw; a.pitch = r.pitch ?? 0; } return a; };

  // ---- the state every system reads
  const S = { t: 0, R, seed: o.seed, yaw: 0, pitch: 0, roll: 0, gaze: new THREE.Vector3(0, 0, 1), target: [0, 0, 30], dist: 30, omega: { yaw: 0, pitch: 0 }, speed: 0, saccade: 0,
    pupil: 0.45, pupilR: pupilR(0.45), lidU: 0.6, lidL: 0.66, wrath: 0, alert: 0, level: 1, beam: 0.3, pulse: 0, lock: 0, mode: '', modeT: 0, word: { text: '', on: 0 }, ask: A, pub: {}, rand, past: () => null };
  const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const fill = (p, a) => { p = p || {}; const gl = clamp(a.glare), op = clamp(a.open, 0.3, 1.4);
    return { yaw: num(p.yaw, a.yaw), pitch: num(p.pitch, a.pitch), roll: num(p.roll, 0), pupil: clamp(num(p.pupil, a.pupil)), lidU: num(p.lidU, 0.60 * op * (1 - 0.45 * gl)), lidL: num(p.lidL, 0.66 * op * (1 - 0.10 * gl)),
      wrath: clamp(num(p.wrath, a.wrath)), alert: clamp(num(p.alert, a.alert)), level: num(p.level, a.level) * a.gain, beam: clamp(num(p.beam, a.beam), 0, 1.5), pulse: clamp(num(p.pulse, a.pulse)), lock: clamp(num(p.lock, a.lock)),
      saccade: clamp(num(p.saccade, 0)), mode: p.mode || a.mode || 'ask', modeT: num(p.modeT, 0) }; };

  function update(t = 0) {
    group.updateWorldMatrix(true, false);
    const now = cloneAsk(A), asks = new Map(), poses = new Map(), key = d => Math.round(Math.max(0, d) * 1e4);
    const askRel = d => { if (d <= 1e-6 || !askAt) return now; const k = key(d); let a = asks.get(k); if (!a) { a = pastAsk(now, d); asks.set(k, a); } return a; };
    const mo = systems.motion && systems.motion.ok && systems.motion.inst && typeof systems.motion.inst.pose === 'function' ? systems.motion.inst : null;
    const poseAt = d => { d = Math.max(0, d); const k = key(d); let p = poses.get(k); if (p) return p; let raw = null;
      if (mo && systems.motion.ok) { try { raw = mo.pose(t - d, dt => askRel(d + Math.max(0, dt || 0))); } catch (e) { fail('motion', 'pose', e); } }
      p = fill(raw, askRel(d)); p.gaze = gazeOf(p.yaw, p.pitch).toArray(); poses.set(k, p); return p; };
    // v11 eye5 hall: THE COST ON THE FARM (work/cost1: the whole Eye 2.5 x the pre-swarm Eye, and 46 % of it was this file and motion.pose with nothing drawn: orbits ask the past at 16
    //   delays a sub-frame, every one a whole pose of 34 requests). The past is now worked out at steps of `pastGrid` seconds (0.16: five poses for orbits' sixteen) and read between
    //   them in a straight line: continuous in t (the steps are delays from NOW, not instants), exact at d = 0. ?k={"eye":{"pastGrid":0}} = every delay worked out, as before.
    const PG = typeof kEye.pastGrid === 'number' ? kEye.pastGrid : 0.16, LERP = ['yaw', 'pitch', 'roll', 'pupil', 'lidU', 'lidL', 'wrath', 'alert', 'level', 'beam', 'pulse', 'lock', 'saccade'];
    const pastOf = d => { if (!(PG > 0) || d <= 1e-6) return poseAt(d); const i = Math.floor(d / PG + 1e-9), f = d / PG - i, a = poseAt(i * PG); if (f < 1e-6) return a; const b = poseAt((i + 1) * PG), o = { ...b }; for (const k of LERP) o[k] = a[k] + (b[k] - a[k]) * f; o.gaze = gazeOf(o.yaw, o.pitch).toArray(); return o; };
    const p0 = poseAt(0), H = 1 / 96, p1 = poseAt(H);
    { const { gaze: g0, ...rest } = p0; Object.assign(S, rest); S.gaze.fromArray(g0); } S.t = t; S.ask = now; S.target = S.gaze.clone().multiplyScalar(now.dist).toArray(); S.dist = now.dist; S.pupilR = pupilR(S.pupil); S.word = now.word; S.past = pastOf; S.wordPast = d => askRel(d).word;      /* v11 eyeswarm integ: what the word was d seconds ago (word.js: a change without a blank frame) */
    S.omega.yaw = (p0.yaw - p1.yaw) / H; S.omega.pitch = (p0.pitch - p1.pitch) / H; S.speed = Math.hypot(S.omega.yaw * Math.cos(S.pitch), S.omega.pitch);
    // the shared uniforms
    palette(S.wrath, U.uCA.value, U.uCB.value, U.uCC.value, U.uCD.value);
    U.uTime.value = t; U.uLevel.value = S.level; U.uWrath.value = S.wrath; U.uAlert.value = S.alert; U.uPulse.value = S.pulse; U.uBeam.value = S.beam; U.uLock.value = S.lock; U.uSaccade.value = S.saccade; U.uSpeed.value = S.speed;
    U.uPupil.value = S.pupilR; U.uPupil01.value = S.pupil; U.uGaze.value.copy(S.gaze); U.uOmega.value.set(S.omega.yaw, S.omega.pitch);
    const fy = EYE.lidFollow[0], fp = EYE.lidFollow[1]; U.uLids.value.set(S.lidU + (1 - fp) * S.pitch, S.lidL - (1 - fp) * S.pitch, 0, 0);
    U.uRootInv.value.copy(_m.copy(group.matrixWorld).invert());
    if (o.caption) { const C = { y: -4.4, w: 17.6, h: 2.0, ...o.caption }; U.uWordBox.value.set(0, C.y, C.w * 0.5, C.h * 0.5); U.uWordOn.value = S.word.text ? clamp(S.word.on * 4) : 0; } else U.uWordOn.value = 0;
    for (const name in systems) { const s = systems[name]; s.gaze.rotation.set(S.pitch, S.yaw, S.roll, 'YXZ'); s.lid.rotation.set(S.pitch * fp, S.yaw * fy, 0, 'YXZ'); }
    // v11 eyeswarm integ: (round 2) IT BURNS THROUGH THE HAZE. The hall's haze (fx/volumetric.js) is laid over every sub-frame down to the scene's depth: from a seat 60 m
    //   off a third of the Eye's light arrived, under a veil of lit air (the owner: "faint"). film.js asks `haze` (>= 1: what the haze took, given back); it multiplies the
    //   gain of what is MADE OF ITS LIGHT (iris, body, orbits, word), not the request's level: the real spotlight and the cone stay what they are from every lens.
    { const hz = clamp(num(now.haze, 1), 1, 4), hu = clamp(num(now.hush, 0)); for (const n of HAZED) { const s = systems[n]; if (!s) continue; if (s.gain0 == null) s.gain0 = s.P.gain; s.P.gain = s.gain0 * (n === 'word' ? 1 + 0.5 * (hz - 1) : hz * (1 - 0.72 * hu)); } }      // (hush: a head is close before it: the globe and iris go DIM, not only the rings: no bright disc behind a head)
    for (const name of SYSTEMS) { const s = systems[name]; if (!s || !s.ok || !s.inst || typeof s.inst.update !== 'function') continue; try { s.inst.update(S); } catch (e) { fail(name, 'update', e); } }
  }
  function show(name, on) { const s = systems[name]; if (s) { s.root.visible = s.ball.visible = !!on && s.ok; } }
  function dispose() { for (const name in systems) { try { systems[name].inst && systems[name].inst.dispose && systems[name].inst.dispose(); } catch (e) { /* */ } } for (const x of own) x.dispose && x.dispose(); }
  setState(o.state || {}); update(0);
  return { group, update, aim, aimWorld, setAngles, setState, setWord, setAskAt, show, state: S, radius: R, dispose, systems, failed, swarm: true };
}
