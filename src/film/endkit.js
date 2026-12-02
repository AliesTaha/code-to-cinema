// endkit.js (v11 r3, piece end3): what the two halves of the ending share: small maths, the gaze model, feet that stand and step, the shell measured on the mesh,
//   a hand closed round an upper arm, a standing or walking body posed from numbers. Moved here from src/film/endscene.js (the piece end2), unchanged, so that
//   the second act (src/film/end3act.js: the run, the fight, the step, the fall, the reach) can use them too. Nothing here knows about time.
import * as THREE from 'three';
import { standingPose, HAND, mixHand, DIM, fingerRadius } from '/assets/characters/pose.js';
import { clamp, lerp, ramp, ease, fbm1, window_ } from '/src/film/util.js';
export const DEG = Math.PI / 180, V = () => new THREE.Vector3(), _v = V(), _w = V(), _u = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
export const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
export const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const lerpAng = (a, b, u) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * u; };
export const key = (t, keys) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const a = keys[i - 1], b = keys[i]; return lerp(a[1], b[1], (ease[b[2]] || ease.inOut)((t - a[0]) / Math.max(1e-6, b[0] - a[0]))); } return keys[keys.length - 1][1]; };
// ---- gaze: the model of src/film/direction.js (the eyes jump, the head follows a few frames later on a damped spring) -------------------------------------
export const spring = (u, z = 0.72) => { if (u <= 0) return 0; const s = z * Math.PI / Math.sqrt(1 - z * z); return 1 - Math.exp(-s * u) * (Math.cos(Math.PI * u) + (s / Math.PI) * Math.sin(Math.PI * u)); };
export const blinkAt = (t, at, len = 0.26) => { const x = (t - at) * 0.26 / len; return x <= 0 || x >= 0.26 ? 0 : x < 0.07 ? ease.smooth(x / 0.07) : x < 0.11 ? 1 : 1 - ease.smooth((x - 0.11) / 0.15); };
export function gaze(keys, t, origin) {
  const pt = (p, tt) => (typeof p === 'function' ? p(tt) : p), dirOf = P => { const d = sub3(P, origin), l = Math.hypot(d[0], d[1], d[2]) || 1; return { d: [d[0] / l, d[1] / l, d[2] / l], l }; };
  const mixD = (a, b, w) => { if (w <= 0) return a; const c = clamp(a.d[0] * b.d[0] + a.d[1] * b.d[1] + a.d[2] * b.d[2], -1, 1), th = Math.acos(c), sn = Math.sin(th);
    const ka = sn < 1e-4 ? 1 - w : Math.sin((1 - w) * th) / sn, kb = sn < 1e-4 ? w : Math.sin(w * th) / sn, d = [a.d[0] * ka + b.d[0] * kb, a.d[1] * ka + b.d[1] * kb, a.d[2] * ka + b.d[2] * kb], l = Math.hypot(d[0], d[1], d[2]) || 1; return { d: [d[0] / l, d[1] / l, d[2] / l], l: lerp(a.l, b.l, clamp(w)) }; };
  let eye = null, head = null, blink = 0;
  for (let i = 0; i < keys.length; i++) { const k = keys[i]; if (i > 0 && t < k.t - 0.05) break; const E = dirOf(pt(k.p, t)), Hd = k.hp ? dirOf(pt(k.hp, t)) : E;
    if (i === 0) { eye = E; head = Hd; continue; }
    eye = mixD(eye, E, ease.out(clamp((t - k.t) / (k.eyeDur ?? 0.085)))); head = mixD(head, Hd, spring((t - k.t - (k.lag ?? 0.14)) / (k.dur ?? 0.55)) * (k.head ?? 1));
    if (k.blink) blink = Math.max(blink, blinkAt(t, k.t - 0.03)); }
  const P = g => [origin[0] + g.d[0] * g.l, origin[1] + g.d[1] * g.l, origin[2] + g.d[2] * g.l]; return { eye: P(eye), head: P(head), blink };
}
// ---- the shell, measured on the mesh once per rig: how thick an upper arm is at every place round it, and where the chest plate is --------------------------
export const SHELLS = new WeakMap();
/** { arm: { L, R: R(a, g) }, chest: { L, R: { p, n, bone, off } } } in character metres (scale 1). a: 0 at the shoulder joint .. 1 at the elbow; g: angle round the bone,
 *  0 = its +Y (outwards when the arm hangs), 90 deg = its +Z (the front). The rig is put in its bind pose for the measurement and given back as it was. */
export function measureShell(rig) {
  if (SHELLS.has(rig)) return SHELLS.get(rig);
  const root = rig.root, keep = { snap: rig.snapshot(), p: root.position.clone(), q: root.quaternion.clone(), s: root.scale.clone() }, NA = 22, NG = 36, v = V();
  rig.reset(); root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1); root.updateMatrixWorld(true);
  const J = n => rig.cp(rig.bones[n], V()), sh = { L: J('LeftArm'), R: J('RightArm') }, el = { L: J('LeftForeArm'), R: J('RightForeArm') }, T = { L: new Float32Array(NA * NG), R: new Float32Array(NA * NG) }, front = { L: [], R: [] };
  root.traverse(o => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const g = o.geometry, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones;
    for (let i = 0; i < P.count; i++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      const name = bones[best].name.replace(/^mixamorig:?/, ''), side = name === 'LeftArm' ? 'L' : name === 'RightArm' ? 'R' : null;
      if (side) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); const a = (v.x - sh[side].x) / (el[side].x - sh[side].x); if (a < 0 || a >= 1) continue;
        const dy = v.y - sh[side].y, dz = v.z - sh[side].z, gi = ((Math.round(Math.atan2(dz, dy) / (2 * Math.PI) * NG) % NG) + NG) % NG, k = Math.floor(a * NA) * NG + gi; T[side][k] = Math.max(T[side][k], Math.hypot(dy, dz)); }
      else if (/^Spine/.test(name)) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); if (v.z > 0.06 && v.y > 1.27 && v.y < 1.42 && Math.abs(v.x) > 0.02 && Math.abs(v.x) < 0.12) front[v.x > 0 ? 'L' : 'R'].push([v.x, v.y, v.z, name, bw]); } } });
  for (const side of ['L', 'R']) { const t = T[side];      // bins no vertex fell in take the mean of their filled neighbours
    for (let pass = 0; pass < 6; pass++) for (let i = 0; i < NA; i++) for (let j = 0; j < NG; j++) { if (t[i * NG + j] > 0) continue; let s = 0, n = 0; for (const [di, dj] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const ii = i + di, jj = (j + dj + NG) % NG; if (ii < 0 || ii >= NA) continue; const x = t[ii * NG + jj]; if (x > 0) { s += x; n++; } } if (n) t[i * NG + j] = s / n; } }
  const Rf = side => (a, g) => { const t = T[side], x = clamp(a * NA - 0.5, 0, NA - 1.001), i = Math.floor(x), fx = x - i, y = ((g / (2 * Math.PI) * NG) % NG + NG) % NG, j = Math.floor(y), fy = y - j, j1 = (j + 1) % NG;
    return lerp(lerp(t[i * NG + j], t[i * NG + j1], fy), lerp(t[(i + 1) * NG + j], t[(i + 1) * NG + j1], fy), fx); };
  // the chest plate: the foremost point near (x, y) on each side, and the plane of the shell round it
  const chest = {}; for (const side of ['L', 'R']) { const sx = side === 'L' ? 1 : -1, x0 = sx * 0.066, y0 = 1.345; let best = null; for (const p of front[side]) if (Math.abs(p[0] - x0) < 0.014 && Math.abs(p[1] - y0) < 0.014 && (!best || p[2] > best[2])) best = p;
    if (!best) { chest[side] = { p: [x0, y0, 0.128], n: [0, 0, 1], bone: 'Spine1', off: [x0, y0 - 1.2426, 0.116], weight: 0 }; continue; }
    let sxx = 0, sxy = 0, syy = 0, sxz = 0, syz = 0, n = 0; for (const p of front[side]) { const dx = p[0] - best[0], dy = p[1] - best[1], dz = p[2] - best[2]; if (Math.abs(dx) > 0.028 || Math.abs(dy) > 0.028 || dz < -0.02) continue; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; sxz += dx * dz; syz += dy * dz; n++; }
    const det = sxx * syy - sxy * sxy, a = det > 1e-12 ? (sxz * syy - syz * sxy) / det : 0, b = det > 1e-12 ? (syz * sxx - sxz * sxy) / det : 0, nl = Math.hypot(a, b, 1), jb = J(best[3]);
    chest[side] = { p: best.slice(0, 3), n: [-a / nl, -b / nl, 1 / nl], bone: best[3], off: [best[0] - jb.x, best[1] - jb.y, best[2] - jb.z], weight: best[4], fit: n }; }
  rig.applySnapshot(keep.snap); root.position.copy(keep.p); root.quaternion.copy(keep.q); root.scale.copy(keep.s); root.updateMatrixWorld(true);
  const out = { arm: { L: Rf('L'), R: Rf('R') }, chest, upper: el.L.x - sh.L.x }; SHELLS.set(rig, out); return out;
}
// ---- feet: a foot stands at a plant and steps to the next one ------------------------------------------------------------------------------------------------
/** plants: [{ x, z, yaw }, { u0, u1, x, z, yaw }, ...] in the shaft's own metres; -> where the foot is at u, and how far it is off the ground (0..1). */
export function footAt(plants, u) { let p = plants[0]; for (let i = 1; i < plants.length; i++) { const q = plants[i]; if (u <= q.u0) break; const st = sm((u - q.u0) / (q.u1 - q.u0)); if (st >= 1) { p = q; continue; }
    return { x: lerp(p.x, q.x, st), z: lerp(p.z, q.z, st), yaw: lerpAng(p.yaw, q.yaw, st), up: Math.sin(Math.PI * st) }; } return { x: p.x, z: p.z, yaw: p.yaw, up: 0 }; }
/** Where a foot stands when the figure stands at (x, z) facing yaw: sg = +1 its left foot, -1 its right; scale = the figure's size. */
export const plantOf = (x, z, yaw, sg, scale, spread = 0.095, fz = 0.0) => ({ x: x + scale * (sg * spread * Math.cos(yaw) + fz * Math.sin(yaw)), z: z + scale * (-sg * spread * Math.sin(yaw) + fz * Math.cos(yaw)), yaw });
/** A turn on the spot (and a move with it) in four steps, the foot on the side of the turn first: plants for both feet between (x0, z0, yaw0) at u = 0 and (x1, z1, yaw1) at u = 1. */
export function turnPlants(x0, z0, yaw0, x1, z1, yaw1, scale, steps = 2) {
  const dy = yaw1 - yaw0, first = dy > 0 ? 1 : -1, P = { 1: [plantOf(x0, z0, yaw0, 1, scale)], [-1]: [plantOf(x0, z0, yaw0, -1, scale)] }, n = steps * 2;
  for (let k = 0; k < n; k++) { const sg = k % 2 === 0 ? first : -first, f = (Math.floor(k / 2) + 1) / steps, u0 = 0.03 + 0.94 * k / n, u1 = 0.03 + 0.94 * (k + 1) / n;
    P[sg].push({ u0, u1, ...plantOf(lerp(x0, x1, f), lerp(z0, z1, f), yaw0 + dy * f, sg, scale) }); }
  return P; }
export const EYE = () => ({ open: 1, squint: 0.04, look: [0, 0], roundness: 1, brightness: 1, flicker: 0, lid: [0, 0], blink: 0, still: 0, noBlink: true, extra: {} });
export const OVEYE = () => ({ ...EYE(), open: 0.82, squint: 0.3, roundness: 0.5, still: 0.85, lid: [0.12, 0.35], brightness: 1.15 });
export const mixN = (a, b, u) => (Array.isArray(a) ? a.map((x, i) => mixN(x, b[i], u)) : typeof a === 'object' && a ? Object.fromEntries(Object.keys(a).map(k => [k, mixN(a[k], b[k], u)])) : lerp(a, b, u));
export const HANG = { out: 12, pronate: 22 };
export const snaps = new WeakMap();
export function placeRoot(rig, O, p, yaw) { rig.root.position.set(p[0] + O[0], p[1] + O[1], p[2] + O[2]); rig.root.quaternion.setFromAxisAngle(Y, yaw); rig.root.updateMatrixWorld(true); }
/** Legs of a standing figure from its two feet (the shaft's metres) given where its root is and which way it faces. */
export function legsFrom(P, d, scale) { const c = Math.cos(d.yaw), sn = Math.sin(d.yaw);
  for (const [sideName, sg] of [['L', 1], ['R', -1]]) { const f = footAt(d.feet[sg], d.fu), dx = (f.x - d.root[0]) / scale, dz = (f.z - d.root[2]) / scale, leg = P['leg' + sideName];
    leg.foot = [dx * c - dz * sn, 0.05 * f.up, dx * sn + dz * c]; leg.yaw = 8 + sg * (f.yaw - d.yaw) / DEG; leg.pitch = -8 * f.up; leg.pole = [sg * 0.08 + Math.sin(f.yaw - d.yaw), 0, Math.cos(f.yaw - d.yaw)]; }
  return P; }
// ---- feet at the halt -------------------------------------------------------------------------------------------------------------------------------------
export const STAND_FEET = new WeakMap();
/** The ankles and the feet's orientation of a rig that stands (character space). Measured once per rig; the rig is given back as it was. */
export function standFeet(rig) { let f = STAND_FEET.get(rig); if (f) return f; const keep = rig.snapshot(), b = rig.bones; rig.apply(standingPose({ footSpread: 0.095, footZ: 0 }));
  f = { L: { a: rig.cp(b.LeftFoot, V()), q: rig.cq(b.LeftFoot).clone() }, R: { a: rig.cp(b.RightFoot, V()), q: rig.cq(b.RightFoot).clone() } }; rig.applySnapshot(keep); STAND_FEET.set(rig, f); return f; }
/** Where the head joint of a rig that stands is (character space, as the fall's first pose has its trunk). Measured once per rig; the rig is given back as it was. */
export const HEAD_AT = new WeakMap();
export function headAt(rig) { let h = HEAD_AT.get(rig); if (h) return h; const keep = rig.snapshot(); rig.apply(standingPose({ lean: 2, hunch: 0.14, footSpread: 0.095, footZ: 0 }));
  h = rig.cp(rig.bones.Head, V()); rig.applySnapshot(keep); HEAD_AT.set(rig, h); return h; }
/** d.walk.pin = { end: [x, 0, z] (where the root will stand), close: 'L' | 'R' (the foot that takes the last step), from: its ankle when it left the deck, u: 0..1 through that
 *  step, kc / ks: 0..1 how firmly the closing / the standing foot is held, lift (m) }. The legs are solved again after the walk clip and the standing pose are mixed. */
export function pinFeet(rig, d, O) {
  const p = d.walk.pin, f = standFeet(rig), b = rig.bones, sc = rig.root.scale.x, cy = Math.cos(d.yaw), sy = Math.sin(d.yaw), fwd = new THREE.Vector3(sy, 0, cy);
  for (const side of ['L', 'R']) { const S = side === 'L' ? 'Left' : 'Right', a = f[side].a, to = V().set(p.end[0] + O[0] + sc * (a.x * cy + a.z * sy), O[1] + sc * a.y, p.end[2] + O[2] + sc * (-a.x * sy + a.z * cy)), closing = side === p.close, k = closing ? p.kc : p.ks; if (k <= 0) continue;
    let tgt = to; if (closing && p.u < 1) { const u = clamp(p.u); tgt = V().set(p.from[0] + O[0], p.from[1] + O[1], p.from[2] + O[2]).lerp(to, ease.inOut(u)); tgt.y += p.lift * Math.sin(Math.PI * u); }
    rig.ikLeg(side, rig.worldPos(S + 'Foot', V()).lerp(tgt, k), fwd); rig.setCQ(b[S + 'Foot'], rig.cq(b[S + 'Foot']).clone().slerp(f[side].q, k)); }
}
/** Walking on a line, or standing (its feet where the direction says), with look and trunk as given. arms: descriptors that replace the hanging arms. */
export function poseBody(actor, d, O, arms = null) {
  const rig = actor.rig, scale = rig.root.scale.x; placeRoot(rig, O, d.root, d.yaw);
  const lookC = rig.worldToChar(_v.set(d.look[0] + O[0], d.look[1] + O[1], d.look[2] + O[2])).toArray(), hang = { hang: 1, swing: 0, ...HANG };
  const stand = () => { const P = standingPose({ look: lookC, lookWeight: d.lookWeight ?? 1, lean: d.lean ?? 2, hunch: d.hunch ?? 0.15, twist: d.twist || 0, side: d.side || 0, headRoll: d.headRoll || 0, footSpread: 0.095, footZ: 0, armL: hang, armR: hang });
    if (d.feet) legsFrom(P, d, scale); if (d.bob) P.hips.pos[1] -= 0.012 * d.bob;
    // (the piece endingfix: a body that sinks on its legs, d.hipY, m at a size of 1; a pelvis carried over one foot that drops on the other side: d.hipX, m; d.hipRoll, degrees)
    if (d.hipY) P.hips.pos[1] += d.hipY; if (d.hipX) P.hips.pos[0] += d.hipX; if (d.hipRoll) P.hips.roll = d.hipRoll;
    return P; };
  if (d.walk) { const w = d.walk, bw = w.w; let S = snaps.get(rig); if (!S) snaps.set(rig, (S = { a: null, b: null }));
    if (bw < 1) { rig.apply(stand()); S.a = rig.snapshot(S.a || undefined); }
    rig.sampleClip('walk', w.phase, { inPlace: true }); if (bw < 1) { S.b = rig.snapshot(S.b || undefined); rig.mix(S.a, S.b, ease.inOut(bw)); }
    rig.nudge('Spine1', { pitch: 2 * bw + (d.lean ?? 2) * 0.6 * bw }); if (d.side) rig.nudge('Spine', { roll: d.side * bw }); rig.lookAt(_v.set(...lookC), { weight: d.lookWeight ?? 1, neckShare: 0.4, limitYaw: 70 }); if (w.pin) pinFeet(rig, d, O);
  } else rig.apply(stand());
  if (arms) rig.apply(arms);
}
/** A point of the shaft's own metres in the character's metres, for a figure whose root stands at d.root facing d.yaw. */
export const toChar = (d, p, scale) => { const c = Math.cos(d.yaw), sn = Math.sin(d.yaw), dx = (p[0] - d.root[0]) / scale, dz = (p[2] - d.root[2]) / scale; return [dx * c - dz * sn, (p[1] - (d.root[1] || 0)) / scale, dx * sn + dz * c]; };
/** Finger tables of a hand closed round an upper arm: every fingertip on the shell (solved once per pair of rigs). g: the overseer's rig, side its hand; R: the arm's radius table. */
export const GRIPS = new WeakMap();
export const GRIP = { st: 0.42, ang: -62 * DEG, skin: 0.0006 };      // where the palm lies on the upper arm: how far down it, and where round it (back and outside)
export function gripHand(grig, gside, R, sHero, sGuard) {
  let m = GRIPS.get(grig); if (!m) GRIPS.set(grig, (m = {})); if (m[gside]) return m[gside];
  const sx = gside === 'L' ? 1 : -1, len = 0.2784, T = { Thumb: [10, 30, 30, 22, 18], Index: [0, 0, 0, 2], Middle: [0, 0, 0, 0], Ring: [0, 0, 0, -2], Pinky: [0, 0, 0, -5] };
  // in the palm's own frame (the hand bone's frame): the arm's axis is the hand's Z through a point R below the palm; a fingertip at p is r from that axis
  const palm = grig.handPoint(gside, 'palm', V()), R0 = R(GRIP.st, GRIP.ang) * sHero / sGuard, ax = V().set(palm.x, palm.y - R0 - GRIP.skin / sGuard, 0);
  const where = p => { const dx = p.x - ax.x, dy = p.y - ax.y, r = Math.hypot(dx, dy), a = GRIP.st - (p.z - palm.z) * sGuard / (len * sHero), g = GRIP.ang - sx * Math.atan2(dx, dy); return { r, need: R(clamp(a, 0.05, 0.95), g) * sHero / sGuard }; };
  const curl = (f, c) => { const row = f === 'Thumb' ? [10, 12 + 52 * c, 26, 34 * c, 26 * c] : [44 * c, 66 * c, 40 * c, T[f][3]]; return row; };
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) { let lo = 0, hi = 1.5; const name = f.toLowerCase() + 'Tip', gap = c => { const t = { ...T, [f]: curl(f, c) }, w = where(grig.handPoint(gside, name, _v, t)); return w.r - w.need - fingerRadius(f) - 0.0004; };
    if (gap(hi) > 0) { T[f] = curl(f, hi); continue; } for (let i = 0; i < 26; i++) { const mid = (lo + hi) / 2; if (gap(mid) > 0) lo = mid; else hi = mid; } T[f] = curl(f, lo); }
  return (m[gside] = T);
}
/** Where an overseer's palm lies on the candidate's upper arm, and how the hand is turned (world): from the arm as the candidate is posed NOW. */
export function gripFrame(hrig, S, R, sH) { const a0 = hrig.worldPos(S + 'Arm', V()), a1 = hrig.worldPos(S + 'ForeArm', V()), qa = hrig.worldQuat(S + 'Arm', new THREE.Quaternion());
  const ax = a0.clone().sub(a1).normalize(), nr = V().set(0, Math.cos(GRIP.ang), Math.sin(GRIP.ang)).applyQuaternion(qa), P = a0.clone().lerp(a1, GRIP.st).addScaledVector(nr, R(GRIP.st, GRIP.ang) * sH + GRIP.skin);
  return { P, nr, q: new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(V().crossVectors(nr, ax).normalize(), nr, ax)) }; }
/** Where an overseer's palm lands on the candidate's chest, the way it faces and how the hand is turned (world), from the chest as the candidate is posed NOW. */
export function chestFrame(hrig, cs, gside, sH) { const jb = hrig.worldPos(cs.bone, V()), qb = hrig.worldQuat(cs.bone, new THREE.Quaternion()), n = V().fromArray(cs.n).applyQuaternion(qb), P = V().fromArray(cs.off).multiplyScalar(sH).applyQuaternion(qb).add(jb), upB = V().set(0, 1, 0).applyQuaternion(qb);
  const u = upB.addScaledVector(n, -upB.dot(n)).normalize(), xh = gside === 'L' ? u.clone() : u.clone().negate(); return { P, n, up: u.clone(), q: new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(xh, n, V().crossVectors(xh, n))) }; }
/** The lowest point of the shell skinned mostly to the bones that `re` names, as the rig is posed now (world y). For the contact report. */
export function lowestOf(rig, re) { rig.root.updateMatrixWorld(true); let y = Infinity; const v = V();
  rig.root.traverse(o => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const g = o.geometry, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones;
    for (let i = 0; i < P.count; i++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      if (!re.test(bones[best].name.replace(/^mixamorig:?/, ''))) continue; o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); if (v.y < y) y = v.y; } });
  return y; }
