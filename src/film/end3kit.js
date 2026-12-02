// end3kit.js (v11 r3, piece end3): the tools the second act of the ending is made with (src/film/end3act.js): a body posed from plain numbers whatever way up it is,
//   feet that find their own steps under a body that is shoved or dragged, a forearm laid across another body, a hand closed round an arm anywhere on it, a palm
//   put flat on a chest, a helmet's glass. Nothing here knows about time or about the scene: every function is pure (the same numbers give the same pose).
import * as THREE from 'three';
import { HAND, mixHand, DIM, fingerRadius } from '/assets/characters/pose.js';
import { clamp, lerp, ease } from '/src/film/util.js';
import { DEG, V, X, Y, Z, sm, lerpAng } from './endkit.js';

const _v = V(), _w = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
/** Keyed vectors: keys = [[t, [..], ease?], ...] (the ease named on a key shapes the move INTO it). */
export const keyV = (t, keys) => { if (t <= keys[0][0]) return keys[0][1].slice(); for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const a = keys[i - 1], b = keys[i], u = (ease[b[2]] || ease.inOut)((t - a[0]) / Math.max(1e-6, b[0] - a[0])); return a[1].map((x, j) => lerp(x, b[1][j], u)); } return keys[keys.length - 1][1].slice(); };
/** Keyed angles (radians), the short way round. */
export const keyA = (t, keys) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const a = keys[i - 1], b = keys[i]; return lerpAng(a[1], b[1], (ease[b[2]] || ease.inOut)((t - a[0]) / Math.max(1e-6, b[0] - a[0]))); } return keys[keys.length - 1][1]; };
/** A damped answer to a knock at t0: 0 before, a swing of `amp` that dies in about `len` seconds (freq = swings a second). */
export const ring = (t, t0, amp = 1, len = 0.4, freq = 3.2) => (t <= t0 ? 0 : amp * Math.exp(-(t - t0) * 3 / len) * Math.sin((t - t0) * freq * 2 * Math.PI));
/** A pulse: 0 before a, up to 1 at a + rise, back to 0 at a + rise + fall. */
export const pulse = (t, a, rise = 0.08, fall = 0.3) => (t <= a ? 0 : t < a + rise ? ease.out((t - a) / rise) : 1 - sm((t - a - rise) / fall));

// ---- a body from numbers ----------------------------------------------------------------------------------------------------------------------------------
/** B -> the rig. Lengths in the shaft's own metres unless they are the body's own (a size of 1: hip, c). O = the shaft's origin in the world.
 *    root [x, y, z], yaw (rad), tip, bank (rad: the whole body pitched forward / rolled to its left about its root), q (a quaternion instead of the three)
 *    hip [x, y, z] the pelvis in its own space (standing: [0, 1.037, 0]); hp, hy, hr: the pelvis pitched forward, turned, rolled (degrees)
 *    sp [a, b, c] the spine's three joints bent forward (degrees); twist, side (degrees: the chest turned to its left, bent to its left)
 *    clavL, clavR [fwd, up] degrees
 *    look [x, y, z] what its face is turned to; lookW 0..1; neckShare; neckPitch; headRoll (degrees); head { pitch, yaw, roll } degrees laid over neck and head afterwards
 *    armL, armR: { hang: 1, swing, out, bend, pronate }                      hanging
 *                { w: [x, y, z], point, pointPose, quat (world) | heading, pitch, roll (its own space), pole | poleW, twist, hang: 0..1 (how far it still hangs) }
 *                { c: [x, y, z] its own space, ... the same ... }
 *    handL, handR: finger tables
 *    legL, legR: { w: [x, y, z] the floor point under its ankle (y: how far the sole is off the deck), yaw (rad, the way the foot points), pitch (degrees, toes up), pole }
 *                { c: [x, y, z] its own space, yawC, pitch, pole }
 *    fit: true = the pelvis is let down as far as its standing legs need (a wide stance, a long step: the body sinks into it) */
export function puppet(actor, B, O) {
  const rig = actor.rig, s = rig.root.scale.x; rig.root.visible = B.visible !== false; if (!rig.root.visible) return;
  rig.root.position.set(B.root[0] + O[0], B.root[1] + O[1], B.root[2] + O[2]);
  if (B.q) rig.root.quaternion.copy(B.q); else { rig.root.quaternion.setFromAxisAngle(Y, B.yaw || 0); if (B.tip) rig.root.quaternion.multiply(_q2.setFromAxisAngle(X, B.tip)); if (B.bank) rig.root.quaternion.multiply(_q2.setFromAxisAngle(Z, B.bank)); }
  rig.root.updateMatrixWorld(true);
  const toC = p => rig.worldToChar(_v.set(p[0] + O[0], p[1] + O[1], p[2] + O[2])).toArray(), dirC = p => rig.worldDirToChar(_v.set(p[0], p[1], p[2])).toArray(), yaw = B.yaw || 0;
  const hip = (B.hip || [0, 1.037, 0]).slice(), legs = {};
  for (const [sd, sg] of [['L', 1], ['R', -1]]) { const l = B['leg' + sd];
    if (l && l.w) { const c = toC([l.w[0], l.w[1] || 0, l.w[2]]), dy = (l.yaw ?? yaw) - yaw; legs[sd] = { foot: c, yaw: 8 + sg * dy / DEG, pitch: l.pitch ?? 0, pole: l.pole || [sg * 0.08 + Math.sin(dy), 0, Math.cos(dy)], bear: (l.w[1] || 0) < 0.02, off: l.w[1] || 0 }; }
    else if (l && l.c) legs[sd] = { foot: l.c, yaw: l.yawC ?? 8, pitch: l.pitch ?? 0, pole: l.pole || [sg * 0.08, 0, 1], bear: false };
    else legs[sd] = { foot: [sg * 0.095, 0, 0], yaw: 8, pitch: 0, pole: [sg * 0.08, 0, 1], bear: true }; }
  // the pelvis no higher than its standing legs can reach (hip joint: 82 mm out, 68 mm under and 16 mm behind the pelvis' own point)
  // (v11 r3 end3, round 2: a foot either bore (its sole under 2 cm) or did not: the instant a far foot left the deck or came down on it the pelvis went up or down by all
  //  that leg had been holding it, 4 to 7 cm in no time (found on the final frames with a detector that looks across frame times). A foot now lets go of the pelvis as it
  //  rises from 2 cm to 9, and takes hold of it again as it comes down.)
  if (B.fit) { const Lr = (DIM.thigh + DIM.shin) * 0.992; for (const [sd, sg] of [['L', 1], ['R', -1]]) { const l = legs[sd], bw = l.bear ? 1 : l.off !== undefined ? 1 - sm((l.off - 0.02) / 0.07) : 0; if (bw <= 0) continue; const dx = hip[0] + sg * DIM.hipHalfWidth - l.foot[0], dz = hip[2] - 0.016 - l.foot[2], h2 = Lr * Lr - dx * dx - dz * dz;
      hip[1] = Math.min(hip[1], l.foot[1] + DIM.ankleHeight + Math.sqrt(Math.max(0.02, h2)) + (DIM.hipsY - DIM.hipJointY) + 0.2 * (1 - bw)); } }
  const P = { hips: { pos: hip, pitch: B.hp ?? 0, yaw: B.hy ?? 0, roll: B.hr ?? 0 }, spine: { pitch: B.sp || [0.7, 1.8, 1.4], yaw: B.twist || 0, side: B.side || 0 },
    clavL: { fwd: (B.clavL || [1.5, 0])[0], up: (B.clavL || [1.5, 0])[1] }, clavR: { fwd: (B.clavR || [1.5, 0])[0], up: (B.clavR || [1.5, 0])[1] }, handL: B.handL || HAND.relaxed, handR: B.handR || HAND.relaxed };
  for (const [sd, sg] of [['L', 1], ['R', -1]]) { const a = B['arm' + sd] || { hang: 1 }, hang = { swing: a.swing ?? 0, out: a.out ?? 12, bend: a.bend ?? 18, pronate: a.pronate ?? 22, wrist: a.wrist ?? 7 };
    if (a.w || a.c) { const d = { target: a.w ? toC(a.w) : a.c, point: a.point || 'wrist', pointPose: a.pointPose || null, pole: a.poleW ? dirC(a.poleW) : a.pole || [sg * 0.6, -0.7, -0.4], twist: a.twist ?? 0.85, hang: a.hang ?? 0, ...hang };
      if (a.quat) d.quat = new THREE.Quaternion().copy(rig.root.quaternion).invert().multiply(a.quat); else if (a.quatC) d.quat = a.quatC; else { d.heading = a.heading ?? 0; d.pitch = a.pitch ?? 0; d.roll = a.roll ?? 0; } P['arm' + sd] = d; }
    else P['arm' + sd] = { hang: 1, ...hang };
    const l = legs[sd]; P['leg' + sd] = { foot: l.foot, yaw: l.yaw, pitch: l.pitch, pole: l.pole }; }
  if (B.look) P.look = { target: toC(B.look), weight: B.lookW ?? 1, neckShare: B.neckShare ?? 0.4, neckPitch: B.neckPitch ?? 0, roll: B.headRoll || 0 };
  rig.apply(P);
  if (B.head) { const h = B.head, n = clamp(h.neck ?? 0.4); rig.nudge('Neck', { pitch: (h.pitch || 0) * n, yaw: (h.yaw || 0) * n, roll: (h.roll || 0) * n }); rig.nudge('Head', { pitch: (h.pitch || 0) * (1 - n), yaw: (h.yaw || 0) * (1 - n), roll: (h.roll || 0) * (1 - n) }); }
  if (B.ankle) for (const [sd, S] of [['L', 'Left'], ['R', 'Right']]) if (B.ankle[sd]) rig.bones[S + 'Foot'].quaternion.multiply(_q2.setFromAxisAngle(X, B.ankle[sd] * DEG));      // loose ankles (degrees, toes down)
}
/** One arm again, after the others have been posed (a hand on another body): a = an arm of B as above (w, point, pointPose, quat ...). */
export function puppetArm(actor, sd, a, O, fingers = null) {
  const rig = actor.rig, sg = sd === 'L' ? 1 : -1; rig.root.updateMatrixWorld(true);
  const d = { target: rig.worldToChar(_v.set(a.w[0] + O[0], a.w[1] + O[1], a.w[2] + O[2])).toArray(), point: a.point || 'wrist', pointPose: a.pointPose || null, pole: a.poleW ? rig.worldDirToChar(_w.set(a.poleW[0], a.poleW[1], a.poleW[2])).toArray() : a.pole || [sg * 0.6, -0.7, -0.4], twist: a.twist ?? 0.85,
    hang: a.hang ?? 0, swing: a.swing ?? 0, out: a.out ?? 12, bend: a.bend ?? 18, pronate: a.pronate ?? 22 };
  if (a.quat) d.quat = new THREE.Quaternion().copy(rig.root.quaternion).invert().multiply(a.quat); else { d.heading = a.heading ?? 0; d.pitch = a.pitch ?? 0; d.roll = a.roll ?? 0; }
  const P = { ['arm' + sd]: d }; if (fingers) P['hand' + sd] = fingers; if (a.clav) P['clav' + sd] = { fwd: a.clav[0], up: a.clav[1] };
  rig.apply(P); return rig.diag['reach' + sd] || 0;
}
/** Where a body's own root must stand for its pelvis to be at `hipW` (the shaft's metres) when it is turned by q and its pelvis is at `hip` in its own space. */
export const rootFor = (hipW, q, hip, s) => { const v = _v.set(hip[0], hip[1], hip[2]).multiplyScalar(s).applyQuaternion(q); return [hipW[0] - v.x, hipW[1] - v.y, hipW[2] - v.z]; };
/** yaw, tip, bank -> a quaternion (as puppet turns a root). */
export const quatOf = (yaw, tip = 0, bank = 0, out = new THREE.Quaternion()) => { out.setFromAxisAngle(Y, yaw); if (tip) out.multiply(_q2.setFromAxisAngle(X, tip)); if (bank) out.multiply(_q2.setFromAxisAngle(Z, bank)); return out; };

// ---- feet that find their own steps ---------------------------------------------------------------------------------------------------------------------
/** A body's two feet under a root that is moved about (shoved, dragged, turned): each foot stands where it is until the body has left it behind, then steps
 *  to where the body will want it. root(t) -> { x, z, yaw, wide (half the distance between the feet, m), lead (m: a foot's place before (+) or behind the body's
 *  own point along the way it faces, [left, right]), quick (0..1: short fast steps) } in the shaft's metres. A foot's life is a list of plants
 *  [{ t0, t1, x, z, yaw }]: it leaves the plant before at t0 and stands on this one from t1. first: { L: {x, z, yaw}, R: {...} } where the feet stand at ta.
 *  o: { far (m: how far a foot may be left behind before it steps), dur [least, most] seconds a step takes, ahead (s: a step is aimed at where the body will be) } */
export function makeSteps(root, ta, tb, first = null, o = {}) {
  const far = o.far ?? 0.2, dur = o.dur || [0.16, 0.34], ahead = o.ahead ?? 0.5, dt = 1 / 120, want = (t, sg) => { const r = root(t), w = (r.wide ?? 0.095) * sg, f = (r.lead ? r.lead[sg > 0 ? 0 : 1] : 0), c = Math.cos(r.yaw), sn = Math.sin(r.yaw); return { x: r.x + w * c + f * sn, z: r.z - w * sn + f * c, yaw: r.yaw }; };
  const F = { 1: [{ t0: ta - 1, t1: ta - 1, ...(first && first.L ? first.L : want(ta, 1)) }], [-1]: [{ t0: ta - 1, t1: ta - 1, ...(first && first.R ? first.R : want(ta, -1)) }] }; let busy = ta - 1, last = 0;
  for (let t = ta; t < tb; t += dt) { if (t < busy) continue; let pick = 0, worst = 0;
    for (const sg of [1, -1]) { const p = F[sg][F[sg].length - 1], w = want(t, sg), r = root(t), e = Math.hypot(w.x - p.x, w.z - p.z) + 0.25 * Math.abs(lerpAng(p.yaw, w.yaw, 1) - p.yaw), lim = far * (r.quick ? 1 - 0.45 * r.quick : 1); if (e > lim && e * (sg === last ? 0.8 : 1) > worst) { worst = e * (sg === last ? 0.8 : 1); pick = sg; } }
    if (!pick) continue; const r = root(t), d = clamp(dur[0] + (dur[1] - dur[0]) * clamp(worst / 0.6), dur[0], dur[1]) * (r.quick ? 1 - 0.3 * r.quick : 1), w = want(Math.min(tb, t + d + ahead * d), pick);
    F[pick].push({ t0: t, t1: t + d, x: w.x, z: w.z, yaw: w.yaw }); busy = t + d * 0.86; last = pick; }
  return { L: F[1], R: F[-1] };
}
/** Where a foot is at t: { x, z, yaw, up (0..1: how far through the air), y (m off the deck), pitch (degrees: toes down as it leaves, up as it lands) }. lift: the height of a step (m). */
export function stepAt(plants, t, lift = 0.07) { let p = plants[0]; for (let i = 1; i < plants.length; i++) { const q = plants[i]; if (t <= q.t0) break; if (t >= q.t1) { p = q; continue; }
    const u = (t - q.t0) / (q.t1 - q.t0), e = ease.inOut(u), h = Math.sin(Math.PI * Math.pow(u, 0.85)), far = Math.hypot(q.x - p.x, q.z - p.z); return { x: lerp(p.x, q.x, e), z: lerp(p.z, q.z, e), yaw: lerpAng(p.yaw, q.yaw, e), up: h, y: h * Math.min(lift, 0.03 + far * 0.22), pitch: -22 * Math.sin(Math.PI * u) * (1 - u) * 1.6 + 10 * sm((u - 0.6) / 0.4) * (1 - sm((u - 0.92) / 0.08)), stepping: true }; }
  return { x: p.x, z: p.z, yaw: p.yaw, up: 0, y: 0, pitch: 0, stepping: false }; }
/** The two feet at t as legs for puppet(). */
export const legsAt = (steps, t, lift = 0.07) => { const l = stepAt(steps.L, t, lift), r = stepAt(steps.R, t, lift); return { legL: { w: [l.x, l.y, l.z], yaw: l.yaw, pitch: l.pitch }, legR: { w: [r.x, r.y, r.z], yaw: r.yaw, pitch: r.pitch }, air: [l.up, r.up] }; };
/** Every time a foot of these plants comes down between ta and tb: [{ t, foot, x, z }]. */
export const footfalls = (steps, ta, tb) => { const out = []; for (const k of ['L', 'R']) for (const p of steps[k].slice(1)) if (p.t1 >= ta && p.t1 <= tb) out.push({ t: p.t1, foot: k, x: p.x, z: p.z }); return out.sort((a, b) => a.t - b.t); };

// ---- one body on another --------------------------------------------------------------------------------------------------------------------------------
/** A point of a rig's trunk in the world: `bone` (Hips, Spine, Spine1, Spine2, Head ...) and an offset from its joint in the bone's own frame, for a size of 1. */
export const boneAt = (rig, bone, off, out = V()) => { const s = rig.root.scale.x; return out.set(off[0], off[1], off[2]).multiplyScalar(s).applyQuaternion(rig.worldQuat(bone, _q)).add(rig.worldPos(bone, _w)); };
export const boneDir = (rig, bone, d, out = V()) => out.set(d[0], d[1], d[2]).applyQuaternion(rig.worldQuat(bone, _q)).normalize();
/** Places on the shell (bone, offset from its joint in the bone's frame at a size of 1), measured on the mesh in its bind pose (lab/v11/fix/end3/work/js/shell.mjs):
 *  the chest plate's front left and right of the breast bone, the hollow of the waist in front and behind, the belly, the small of the back, the glass of the helmet. */
export const SHELL = { chestL: ['Spine2', [0.07, -0.02, 0.146]], chestR: ['Spine2', [-0.07, -0.02, 0.146]], chestC: ['Spine2', [0, -0.03, 0.151]], collarL: ['Spine2', [0.09, 0.06, 0.125]], collarR: ['Spine2', [-0.09, 0.06, 0.125]],
  waistF: ['Spine', [0, 0.01, 0.058]], waistL: ['Spine', [0.078, 0.01, 0.0]], waistR: ['Spine', [-0.078, 0.01, 0.0]], waistB: ['Spine', [0, 0.01, -0.094]], bellyL: ['Hips', [0.07, 0.0, 0.11]], bellyR: ['Hips', [-0.07, 0.0, 0.11]],
  ribF: ['Spine1', [0, 0.01, 0.143]], ribFL: ['Spine1', [0.07, 0.01, 0.136]], ribFR: ['Spine1', [-0.07, 0.01, 0.136]], ribL: ['Spine1', [0.107, 0.01, 0.01]], ribR: ['Spine1', [-0.107, 0.01, 0.01]], ribQL: ['Spine1', [0.097, 0.01, 0.085]], ribQR: ['Spine1', [-0.097, 0.01, 0.085]], backL: ['Spine2', [0.08, -0.03, -0.105]], backR: ['Spine2', [-0.08, -0.03, -0.105]], hipF: ['Hips', [0, -0.05, 0.11]], visor: ['Head', [0, 0.072, 0.137]], brow: ['Head', [0, 0.13, 0.13]], crown: ['Head', [0, 0.2, 0.0]], nape: ['Head', [0, 0.02, -0.105]] };
export const shellAt = (rig, name, out = V(), lift = 0) => { const [bone, off] = SHELL[name]; return boneAt(rig, bone, lift ? [off[0], off[1], off[2] + (off[2] >= 0 ? lift : -lift)] : off, out); };
/** A FOREARM LAID ALONG A LINE (an arm barred across a chest, an arm round a waist): the elbow of `rig`'s arm `sd` comes to lie on the line through A (the elbow's end)
 *  and Bp (the wrist's end), both world points already clear of the other body by the forearm's own thickness; the wrist is slid along the line until the upper arm
 *  reaches. -> an arm for puppetArm: { w: the wrist, poleW, quat: the hand's turn (its back the way `back` faces, world) }. */
export function barArm(rig, sd, A, Bp, back, O, o = {}) {
  const s = rig.root.scale.x, S = sd === 'L' ? 'Left' : 'Right', sh = rig.worldPos(S + 'Arm', V()), along = Bp.clone().sub(A).normalize(), Lu = DIM.upperArm * s, Lf = DIM.foreArm * s;
  // the elbow E = A + along * k with |sh - E| = Lu (the root nearest to A)
  // (v11 r3 end3, round 2: "the root nearest to A" is -b - s while the shoulder is on one side of A along the line (b < 0) and -b + s on the other: as the shoulder passed A
  //  the elbow went from one root to the other, 2 s along the line, in no time (a hand of the arms round her ribs: 15 cm inside one frame of `lift`). Within 2.5 cm of that
  //  place the elbow now glides from the one to the other.)
  const d = A.clone().sub(sh), b = d.dot(along), c = d.lengthSq() - Lu * Lu, disc = b * b - c; let k = disc >= 0 ? -b + Math.sqrt(disc) * (2 * sm(0.5 + b / 0.05) - 1) : -b;
  k = clamp(k, o.kMin ?? -0.12, o.kMax ?? 0.12); const E = A.clone().addScaledVector(along, k), W = E.clone().addScaledVector(along, Lf);
  const sg = sd === 'L' ? 1 : -1, fingers = along.clone().multiplyScalar(sg), yv = V().copy(back).addScaledVector(fingers, -back.dot(fingers)).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(fingers, yv, V().crossVectors(fingers, yv)));
  return { w: [W.x - O[0], W.y - O[1], W.z - O[2]], poleW: E.clone().sub(sh).toArray(), quat: q, twist: o.twist ?? 0.6, E, W };
}
/** A HAND CLOSED ROUND AN ARM, anywhere on it and from any side. R(a, g): the arm's shell (endkit.js measureShell(rig).arm.L / .R; forearm: foreShell below);
 *  hrig: whose arm; bone 'LeftArm' | 'RightForeArm' ...; st: 0 at its upper joint .. 1 at its lower; ang: where round it the palm lies (rad; 0 = the bone's +Y).
 *  -> { P (world: the palm's point), nr (the way the palm's back faces), q (the hand's turn, world), ax } */
export function holdFrame(hrig, bone, R, st, ang, skin = 0.0008) { const child = /ForeArm$/.test(bone) ? bone.replace('ForeArm', 'Hand') : bone.replace('Arm', 'ForeArm'), sH = hrig.root.scale.x, a0 = hrig.worldPos(bone, V()), a1 = hrig.worldPos(child, V()), qa = hrig.worldQuat(bone, new THREE.Quaternion());
  const ax = a0.clone().sub(a1).normalize(), nr = V().set(0, Math.cos(ang), Math.sin(ang)).applyQuaternion(qa), P = a0.clone().lerp(a1, st).addScaledVector(nr, R(st, ang) * sH + skin);
  return { P, nr, ax, q: new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(V().crossVectors(nr, ax).normalize(), nr, ax)) }; }
const HOLDS = new WeakMap();
/** The finger table of that hand: every fingertip on the shell (solved once for each hand, arm, place and side). grig: whose hand; gside 'L' | 'R'. flip: the hand lies the other way along the arm. */
export function holdHand(grig, gside, R, sT, st, ang, keyName = '') {
  let m = HOLDS.get(grig); if (!m) HOLDS.set(grig, (m = {})); const id = gside + keyName + st.toFixed(3) + ang.toFixed(3) + sT.toFixed(3); if (m[id]) return m[id];
  const sG = grig.root.scale.x, sx = gside === 'L' ? 1 : -1, len = DIM.upperArm, T = { Thumb: [10, 30, 30, 22, 18], Index: [0, 0, 0, 2], Middle: [0, 0, 0, 0], Ring: [0, 0, 0, -2], Pinky: [0, 0, 0, -5] };
  const palm = grig.handPoint(gside, 'palm', V()), R0 = R(st, ang) * sT / sG, ax = V().set(palm.x, palm.y - R0 - 0.0008 / sG, 0);
  const where = p => { const dx = p.x - ax.x, dy = p.y - ax.y, r = Math.hypot(dx, dy), a = st - (p.z - palm.z) * sG / (len * sT), g = ang - sx * Math.atan2(dx, dy); return { r, need: R(clamp(a, 0.05, 0.95), g) * sT / sG }; };
  const curl = (f, c) => (f === 'Thumb' ? [10, 12 + 52 * c, 26, 34 * c, 26 * c] : [44 * c, 66 * c, 40 * c, T[f][3]]);
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) { let lo = 0, hi = 1.5; const name = f.toLowerCase() + 'Tip', gap = c => { const t = { ...T, [f]: curl(f, c) }, w = where(grig.handPoint(gside, name, _v, t)); return w.r - w.need - fingerRadius(f) - 0.0004; };
    if (gap(hi) > 0) { T[f] = curl(f, hi); continue; } for (let i = 0; i < 26; i++) { const mid = (lo + hi) / 2; if (gap(mid) > 0) lo = mid; else hi = mid; } T[f] = curl(f, lo); }
  return (m[id] = T);
}
/** The forearm's shell, as endkit.js measureShell gives the upper arm's: R(a, g) metres at a size of 1 (a: 0 at the elbow .. 1 at the wrist). Measured once a rig. */
const FORE = new WeakMap();
export function foreShell(rig) { if (FORE.has(rig)) return FORE.get(rig);
  const root = rig.root, keep = { snap: rig.snapshot(), p: root.position.clone(), q: root.quaternion.clone(), s: root.scale.clone() }, NA = 16, NG = 24, v = V();
  rig.reset(); root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1); root.updateMatrixWorld(true);
  const el = { L: rig.cp(rig.bones.LeftForeArm, V()), R: rig.cp(rig.bones.RightForeArm, V()) }, wr = { L: rig.cp(rig.bones.LeftHand, V()), R: rig.cp(rig.bones.RightHand, V()) }, T = { L: new Float32Array(NA * NG), R: new Float32Array(NA * NG) };
  root.traverse(o => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const g = o.geometry, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones;
    for (let i = 0; i < P.count; i++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      const name = bones[best].name.replace(/^mixamorig:?/, ''), side = name === 'LeftForeArm' ? 'L' : name === 'RightForeArm' ? 'R' : null; if (!side) continue;
      o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); const a = (v.x - el[side].x) / (wr[side].x - el[side].x); if (a < 0 || a >= 1) continue;
      const dy = v.y - el[side].y, dz = v.z - el[side].z, gi = ((Math.round(Math.atan2(dz, dy) / (2 * Math.PI) * NG) % NG) + NG) % NG, k = Math.floor(a * NA) * NG + gi; T[side][k] = Math.max(T[side][k], Math.hypot(dy, dz)); } });
  for (const side of ['L', 'R']) { const t = T[side]; for (let pass = 0; pass < 6; pass++) for (let i = 0; i < NA; i++) for (let j = 0; j < NG; j++) { if (t[i * NG + j] > 0) continue; let sum = 0, n = 0; for (const [di, dj] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const ii = i + di, jj = (j + dj + NG) % NG; if (ii < 0 || ii >= NA) continue; const x = t[ii * NG + jj]; if (x > 0) { sum += x; n++; } } if (n) t[i * NG + j] = sum / n; } }
  const Rf = side => (a, g) => { const t = T[side], x = clamp(a * NA - 0.5, 0, NA - 1.001), i = Math.floor(x), fx = x - i, y = ((g / (2 * Math.PI) * NG) % NG + NG) % NG, j = Math.floor(y), fy = y - j, j1 = (j + 1) % NG;
    return lerp(lerp(t[i * NG + j], t[i * NG + j1], fy), lerp(t[(i + 1) * NG + j], t[(i + 1) * NG + j1], fy), fx); };
  rig.applySnapshot(keep.snap); root.position.copy(keep.p); root.quaternion.copy(keep.q); root.scale.copy(keep.s); root.updateMatrixWorld(true);
  const out = { L: Rf('L'), R: Rf('R') }; FORE.set(rig, out); return out; }
/** A hand's turn in the world from the way its fingers point and the way its back faces (sd 'L' | 'R'). */
export const handQuatW = (sd, fingers, back, out = new THREE.Quaternion()) => { const sg = sd === 'L' ? 1 : -1, x = V().copy(fingers).normalize().multiplyScalar(sg), y = V().copy(back).addScaledVector(x, -back.dot(x)).normalize(); return out.setFromRotationMatrix(_m.makeBasis(x, y, V().crossVectors(x, y))); };
/** How far a point of a hand is from a place, mm (for the contact report): the hand's point `name` of rig's hand sd, as it is posed now. */
export const handPointW = (rig, sd, name, out = V(), table = null) => { const S = sd === 'L' ? 'Left' : 'Right', s = rig.root.scale.x; return rig.handPoint(sd, name, out, table).multiplyScalar(s).applyQuaternion(rig.worldQuat(S + 'Hand', _q)).add(rig.worldPos(S + 'Hand', _w)); };

// ---- the same action the other way round ----------------------------------------------------------------------------------------------------------------
/** A body's numbers (as puppet takes them) mirrored in the plane x = 0 of the shaft: what its left did its right does, where it stood at x it stands at -x.
 *  (The second act's fight is written once, with the forearm coming from the left; the film plays its mirror image, so that the side the lenses stand on is clear.) */
const mq = q => new THREE.Quaternion(q.x, -q.y, -q.z, q.w), nx = p => (p ? [-p[0], p[1], p[2]] : p);
export const mirrorArm = a => { if (!a) return a; const m = { ...a }; if (a.w) m.w = nx(a.w); if (a.c) m.c = nx(a.c); if (a.target) m.target = nx(a.target); if (a.pole) m.pole = nx(a.pole); if (a.poleW) m.poleW = nx(a.poleW); if (a.heading !== undefined) m.heading = -a.heading; if (a.quat) m.quat = mq(a.quat); if (a.quatC) m.quatC = mq(a.quatC); return m; };
export const mirrorLeg = l => { if (!l) return l; const m = { ...l }; if (l.w) m.w = nx(l.w); if (l.c) m.c = nx(l.c); if (l.foot) m.foot = nx(l.foot); if (l.yaw !== undefined && l.w) m.yaw = -l.yaw; if (l.pole) m.pole = nx(l.pole); return m; };
export function mirrorB(B) { const o = { ...B };
  if (B.root) o.root = nx(B.root); if (B.yaw !== undefined) o.yaw = -B.yaw; if (B.bank) o.bank = -B.bank; if (B.q) o.q = mq(B.q); if (B.hip) o.hip = nx(B.hip); if (B.hy) o.hy = -B.hy; if (B.hr) o.hr = -B.hr; if (B.twist) o.twist = -B.twist; if (B.side) o.side = -B.side;
  if (Array.isArray(B.look)) o.look = nx(B.look); if (B.headRoll) o.headRoll = -B.headRoll; if (B.head) o.head = { ...B.head, yaw: -(B.head.yaw || 0), roll: -(B.head.roll || 0) };
  o.armL = mirrorArm(B.armR); o.armR = mirrorArm(B.armL); o.legL = mirrorLeg(B.legR); o.legR = mirrorLeg(B.legL); o.handL = B.handR; o.handR = B.handL; o.clavL = B.clavR; o.clavR = B.clavL; if (B.ankle) o.ankle = { L: B.ankle.R, R: B.ankle.L }; return o; }
/** The same for a descriptor of rig.apply made of arms and hands only (armL, armR, handL, handR, clavL, clavR in the body's own space). */
export const mirrorP = P => { const o = {}; for (const [a, b] of [['L', 'R'], ['R', 'L']]) { if (P['arm' + a]) o['arm' + b] = mirrorArm(P['arm' + a]); if (P['hand' + a]) o['hand' + b] = P['hand' + a]; if (P['clav' + a]) o['clav' + b] = P['clav' + a]; } return o; };
/** A line laid on a body must clear it: A, B (world, changed in place) are moved along `out` (unit: away from the body) until every point of `pts` (points of
 *  the body's shell, world) lies at least r behind the line as seen along `out`. -> how far they were moved (m). */
export function clearLine(A, B, pts, out, r) { const ab = B.clone().sub(A), l2 = ab.lengthSq(); let need = 0;
  for (const p of pts) { const t = p.clone().sub(A).dot(ab) / l2, c = A.clone().addScaledVector(ab, t), gap = c.sub(p).dot(out); if (r - gap > need) need = r - gap; }
  A.addScaledVector(out, need); B.addScaledVector(out, need); return need; }
// ---- the shell itself, where an arm is laid on it ---------------------------------------------------------------------------------------------------------
const SAMPLES = new WeakMap();
/** Vertices of a rig's trunk (the part of its shell that goes with its pelvis and spine), every `every`-th one, chosen once for each rig. */
export function trunkSample(rig, every = 4) { let s = SAMPLES.get(rig); if (s) return s; s = [];
  rig.root.traverse(o => { if (!o.isSkinnedMesh) return; const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones; let n = 0;
    for (let i = 0; i < g.attributes.position.count; i++) { let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k); } } if (!/^(Hips|Spine|Spine1|Spine2)$/.test(bones[bi].name.replace(/^mixamorig:?/, ''))) continue; if (n++ % every === 0) s.push([o, i]); } });
  SAMPLES.set(rig, s); return s; }
/** Where those vertices are in the world as the rig is posed NOW. */
export function trunkPoints(rig, every = 4) { const s = trunkSample(rig, every), seen = new Set(), out = []; rig.root.updateMatrixWorld(true);
  for (const [o, i] of s) { if (!seen.has(o)) { o.skeleton.update(); seen.add(o); } const v = new THREE.Vector3(); o.getVertexPosition(i, v); out.push(v.applyMatrix4(o.matrixWorld)); } return out; }
/** A limb of thickness r laid along A-B on a body: A, B (world, changed in place) are moved along `out` (unit: away from the body) until no point of `pts` (the
 *  body's shell, world) that lies beside the stretch A-B (within the limb's own thickness above and below it) is nearer its axis than r. -> how far they moved. */
export function clearLimb(A, B, pts, out, r) { const ab = B.clone().sub(A), len = ab.length(), d = ab.clone().multiplyScalar(1 / len), w = new THREE.Vector3().crossVectors(d, out).normalize(), o2 = new THREE.Vector3().crossVectors(w, d).normalize(); let need = -1e9;
  for (const p of pts) { const rel = p.clone().sub(A), t = rel.dot(d); if (t < -0.03 || t > len + 0.03) continue; const v = rel.dot(w); if (Math.abs(v) >= r) continue; const depth = rel.dot(o2) + Math.sqrt(r * r - v * v); if (depth > need) need = depth; }
  if (need === -1e9) return 0; A.addScaledVector(o2, need); B.addScaledVector(o2, need); return need; }
/** Two arms as barArm / layForearm give them, mixed (u: 0 = a, 1 = b): the wrist's place, the pole, the hand's turn. */
export function mixArm(a, b, u) { return { w: a.w.map((x, i) => lerp(x, b.w[i], u)), poleW: a.poleW.map((x, i) => lerp(x, b.poleW[i], u)), quat: a.quat.clone().slerp(b.quat, u), twist: lerp(a.twist, b.twist, u), E: a.E.clone().lerp(b.E, u), W: a.W.clone().lerp(b.W, u) }; }
/** A FOREARM LAID ON A BODY, to the millimetre: barArm along A-B, then the line is moved until the forearm where it has actually come to lie (elbow to wrist) just
 *  touches the shell `pts` on the side `out`, twice over. A, B are changed in place. -> the arm (as barArm gives it). */
export function layForearm(rig, sd, A, B, back, out, pts, r, O, o = {}) { let arm = barArm(rig, sd, A, B, back, O, o), last = null;
  for (let i = 0; i < (o.passes ?? 3); i++) { const E = arm.E.clone(), W = arm.W.clone(), e0 = E.clone(); clearLimb(E, W, pts, out, r); const sh = E.sub(e0); if (sh.lengthSq() < 1e-10) { last = null; break; } if (o.maxShift && sh.length() > o.maxShift) sh.setLength(o.maxShift); last = sh.clone(); A.add(sh); B.add(sh); arm = barArm(rig, sd, A, B, back, O, o); }
  // v11 r3 end3, round 2 (found on the final frames with a detector that looks across frame times): where the shoulder can only just reach the line, the passes do not
  // settle: the forearm is laid 10 cm along the line on one pass and back on the next, and which of the two the last pass left changed from one instant to the next (a
  // hand of the arms round her ribs: 15 cm in no time, in `lift`, in `held`). When the passes have not settled the line is left half-way between the last two: the same
  // place whichever came last, and where they do settle, within half a last shift (hundredths of a millimetre) of where it was.
  if (last) { A.addScaledVector(last, -0.5); B.addScaledVector(last, -0.5); arm = barArm(rig, sd, A, B, back, O, o); }
  return arm; }
