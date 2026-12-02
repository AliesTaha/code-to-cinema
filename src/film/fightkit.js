// fightkit.js (v11 round three, piece "fight"): what src/film/fight.js poses its figures with. Nothing here knows the scene.
//   fig(actor, t, d)        d.own of a figure on its feet (or going down): the body over two feet that are given outright (footprints: src/film/gait.js) or by a clip
//                           (the walk, the run, or the two mixed: a jog), the pelvis carried where the direction says, the trunk, the head, and then actor.js's own
//                           `touch` for the arms. A planted foot does not move.
//   lie(actor, t, d)        d.own of a body that is not on its feet (thrown, lying, getting up): the pelvis given outright (a place and an attitude in the world), the
//                           trunk, each limb to a place in the world or held as its key has it.
//   limbHold / gripLimb     a hand closed round a limb of another body, on that limb's own shell as it is posed at that instant (as touch.js armHold, for any arm bone)
//   kf, kfq, mixP           keys through time (numbers, arrays, attitudes), each move eased in and out
// Units: metres, seconds, degrees. A figure faces (sin yaw, cos yaw); + yaw = a turn to its left. Own space: +x its left, +y up, +z the way it faces, metres at a size of 1.
import * as THREE from 'three';
import { standingPose, HAND, mixHand } from '/assets/characters/pose.js';
import { clamp, lerp, ease } from './util.js';
import { solveLegs, FOOT } from './gait.js';
import { SURF, handQuatW } from './touch.js';
import { blackInPlace, isBlack } from './blackwalk.js';      // v11 fightjoin: a black unit that walks, walks THE walk (the director, 30 Nov 07:20; lab/v11/fix/walk2/README.md section 9)

export const DEG = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _v = V(), _w = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), Xax = V(1, 0, 0), Yax = V(0, 1, 0), _m = new THREE.Matrix4();
export const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const E = { lin: u => u, in: u => u * u, out: u => 1 - (1 - u) * (1 - u), io: ease.inOut, sm, cubIn: ease.in, cubOut: ease.out, back: ease.outBack };
const mixV = (a, b, u) => (Array.isArray(a) ? a.map((x, i) => mixV(x, b[i], u)) : a + (b - a) * u);
/** Keys [[time, value, ease?], ...] (value a number or an array; the ease named on a key shapes the move INTO it: lin, in, out, io (default), sm, cubIn, cubOut, back) -> the value at t. */
export function kf(t, K) { if (t <= K[0][0]) return K[0][1]; const n = K.length; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 1; while (K[i][0] < t) i++; const a = K[i - 1], b = K[i]; return mixV(a[1], b[1], (E[b[2]] || E.io)((t - a[0]) / (b[0] - a[0]))); }
/** The same for attitudes: values are [pitch, yaw, roll] in degrees (as pose.js has a pelvis: pitch + = tipped forward, yaw + = to its left, roll + = to its left), turned
 *  from one to the next the short way round (a slerp). -> THREE.Quaternion (own space). */
export const qPYR = (p, y, r, out = new THREE.Quaternion()) => out.setFromEuler(_e.set(p * DEG, y * DEG, -r * DEG, 'YXZ'));
export function kfq(t, K, out = new THREE.Quaternion()) { const q = k => qPYR(k[1][0], k[1][1], k[1][2], new THREE.Quaternion()); if (t <= K[0][0]) return out.copy(q(K[0])); const n = K.length; if (t >= K[n - 1][0]) return out.copy(q(K[n - 1]));
  let i = 1; while (K[i][0] < t) i++; const a = K[i - 1], b = K[i]; return out.copy(q(a)).slerp(q(b), (E[b[2]] || E.io)((t - a[0]) / (b[0] - a[0]))); }
/** An attitude in the world from where a body's own up and its own front point (world directions; the front is made square to the up). */
export const qUF = (up, front, out = new THREE.Quaternion()) => { const y = V(up[0], up[1], up[2]).normalize(), z = V(front[0], front[1], front[2]); z.addScaledVector(y, -z.dot(y)).normalize(); return out.setFromRotationMatrix(_m.makeBasis(V().crossVectors(y, z), y, z)); };
/** Two pose keys mixed: numbers and arrays go straight, attitudes (THREE.Quaternion) the short way round, anything else changes over half way. A part one key lacks is the other's. */
export function mixP(A, B, u) { if (A === undefined || A === null) return B; if (B === undefined || B === null) return A; if (typeof A === 'number' && typeof B === 'number') return A + (B - A) * u;
  if (A.isQuaternion && B.isQuaternion) return A.clone().slerp(B, u); if (Array.isArray(A) && Array.isArray(B)) return A.map((x, i) => mixP(x, B[i], u));
  if (typeof A === 'object' && typeof B === 'object') { const o = {}; for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) o[k] = mixP(A[k], B[k], u); return o; } return u < 0.5 ? A : B; }
/** Pose keys through time: [[time, key, ease?], ...] -> the key at t (mixP). */
export function kfp(t, K) { if (t <= K[0][0]) return K[0][1]; const n = K.length; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 1; while (K[i][0] < t) i++; const a = K[i - 1], b = K[i]; return mixP(a[1], b[1], (E[b[2]] || E.io)((t - a[0]) / (b[0] - a[0]))); }
/** A point given in a figure's own space, in the world (o = { x, z, yaw }, s its size), and back. */
export const toWorld = (o, p, s = 1) => { const c = Math.cos(o.yaw), n = Math.sin(o.yaw); return [o.x + s * (p[0] * c + p[2] * n), s * p[1] + (o.y || 0), o.z + s * (-p[0] * n + p[2] * c)]; };
export const toOwn = (o, p, s = 1) => { const dx = p[0] - o.x, dz = p[2] - o.z, c = Math.cos(o.yaw), n = Math.sin(o.yaw); return [(dx * c - dz * n) / s, (p[1] - (o.y || 0)) / s, (dx * n + dz * c) / s]; };
/** A direction given in own space, in the world. */
export const dirWorld = (yaw, d) => { const c = Math.cos(yaw), n = Math.sin(yaw); return [d[0] * c + d[2] * n, d[1], -d[0] * n + d[2] * c]; };
export const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ---- the clips: the walk, the run, and the two mixed --------------------------------------------------------------------------------------------------------------
/** The walk clip (0.9667 s a cycle of two steps, 1.5685 m/s at a size of 1) and the run clip (0.7 s, 3.70 m/s: measured on the planted foot, lab/v11/fix/fight/tools/p_run.js).
 *  A cycle is counted 0..1 on the WALK's clock; the run's own cycle is `off` ahead of it, so that the left foot comes down at the same count in both. */
export const CLIPS = { walk: { T: 0.9666666388511658, v: 1.5685 }, run: { T: 0.7, v: 3.70, off: 0.108 } };
/** How long a cycle takes and how far it carries the body (m at a size of 1) for a mix w of the two (0 = the walk .. 1 = the run). */
export const jogT = w => lerp(CLIPS.walk.T, CLIPS.run.T, w), jogStride = w => lerp(CLIPS.walk.v * CLIPS.walk.T, CLIPS.run.v * CLIPS.run.T, w);
/** Write the mixed clip into the rig (in place): cyc = cycles counted on the walk's clock, w = the run's share. */
export function sampleJog(A, cyc, w) { const rig = A.rig, M = A._fk || (A._fk = {});
  if (w <= 0.001) { rig.sampleClip('walk', cyc * CLIPS.walk.T, { inPlace: true }); return; }
  rig.sampleClip('walk', cyc * CLIPS.walk.T, { inPlace: true }); M.ja = rig.snapshot(M.ja || undefined); rig.sampleClip('run', (cyc + CLIPS.run.off) * CLIPS.run.T, { inPlace: true }); M.jb = rig.snapshot(M.jb || undefined); rig.mix(M.ja, M.jb, clamp(w)); }

// ---- a figure on its feet -----------------------------------------------------------------------------------------------------------------------------------------
const setHipsY = (rig, dy, s) => { const hp = rig.cp(rig.bones.Hips, _v); hp.y -= dy / s; rig.bones.Hips.position.copy(hp).sub(rig.armature.position).applyQuaternion(_q.copy(rig.armature.quaternion).invert()).divideScalar(rig.unit); };
/** d.fig = { root: { x, z, yaw } (where the standing pose is set down: default the footprints' own body, G.root(g)), gait: a built gait, g: its clock, or feet: { L, R } (foot
 *    states as gait.js gives them: { p: [x, z], yaw, pitch, fwd, up, toe }) outright,
 *    clip: { cyc, w (the run's share), k (0 = the standing pose .. 1 = the clip, legs and all), lean } instead of footprints: a walk or a jog in place under the root,
 *    hx, hz (m the pelvis is carried to its left / ahead of the root), crouch (m it is carried low), pelvis: [pitch, yaw, roll] added to the standing pose's,
 *    lean, hunch, twist, side (the trunk, as standingPose), spine: [a, b, c] degrees of pitch added to its three joints,
 *    look: [x, y, z] world, head: { weight, neckShare, limitYaw, limitUp, limitDown, roll },
 *    armL, armR: { swing, out, bend, pronate } (how an arm hangs when `touch` leaves it alone), fingers: { L, R } }
 *  then d.touch and d.headPush as actor.js has them. */
export function fig(A, t, d) { const rig = A.rig, root = rig.root, s = A.s || 1, f = d.fig, G = f.gait, g = f.g, R = f.root || G.root(g), b = rig.bones;
  root.position.set(R.x, R.y || 0, R.z); root.rotation.set(0, R.yaw, 0); root.updateMatrixWorld(true);
  const lookC = f.look ? rig.worldToChar(_w.set(f.look[0], f.look[1], f.look[2])).toArray() : [0, 1.6, 3], hd = f.head || {}, cl = f.clip, kc = cl ? clamp(cl.k ?? 1) : 0;
  if (kc < 1) { const P = standingPose({ lookWeight: 0, lean: f.lean ?? 2, hunch: f.hunch ?? 0.15, twist: f.twist || 0, side: f.side || 0, hipsX: f.hx || 0, hipsY: 1.037 - (f.crouch || 0), hipsZ: f.hz || 0, footZ: 0.01, footSpread: 0.095,
      fingersL: f.fingers && f.fingers.L, fingersR: f.fingers && f.fingers.R });
    if (f.pelvis) { P.hips.pitch += f.pelvis[0]; P.hips.yaw = (P.hips.yaw || 0) + f.pelvis[1]; P.hips.roll = (P.hips.roll || 0) + f.pelvis[2]; }
    if (f.spine) P.spine.pitch = P.spine.pitch.map((x, i) => x + f.spine[i]);
    if (f.clav) { P.clavL = { fwd: P.clavL.fwd + (f.clav.L ? f.clav.L[0] : 0), up: f.clav.L ? f.clav.L[1] : 0 }; P.clavR = { fwd: P.clavR.fwd + (f.clav.R ? f.clav.R[0] : 0), up: f.clav.R ? f.clav.R[1] : 0 }; }
    delete P.look; if (!cl) { delete P.legL; delete P.legR; }
    for (const side of ['L', 'R']) { const a = f['arm' + side] || {}; P['arm' + side] = { hang: 1, swing: a.swing || 0, out: a.out ?? 7, bend: a.bend ?? 18, pronate: a.pronate ?? 22 }; }
    rig.apply(P); }
  // v11 fightjoin (the director, 30 Nov 07:25): where a black unit walks (the clip with no run in it) the walk that is mixed in is THE ONE WALK of src/film/blackwalk.js,
  //   whole (blackInPlace at 1: it poses pelvis, legs, trunk, arms and head, with its own lean, twist and side), and the stand it is brought to, or set going from, stays
  //   this file's own: the mix below is what it was. (Handing blackInPlace the share itself dropped the pelvis 59 mm in one frame where the two set off with him: its
  //   stand is not this file's.) A test switch, ?k={"figBare":1}, gives the bare clip back.
  const bw = cl && kc > 0 && !(cl.w > 0) && isBlack(A.id) && !(globalThis.film && globalThis.film.K && globalThis.film.K.figBare);
  if (cl && kc > 0) { const M = A._fk || (A._fk = {}); if (kc < 1) M.sa = rig.snapshot(M.sa || undefined);
    if (bw) blackInPlace(A, { x: R.x, z: R.z, yaw: R.yaw }, cl.cyc * CLIPS.walk.T, 1, { look: f.look, lean: (cl.lean || 0) - 2, twist: f.twist, side: f.side, limitYaw: hd.limitYaw, fingers: f.fingers });
    else sampleJog(A, cl.cyc, cl.w || 0);
    if (kc < 1) { M.sb = rig.snapshot(M.sb || undefined); rig.mix(M.sa, M.sb, ease.inOut(kc)); }
    if (!bw) { if (f.twist || f.side) for (const bn of ['Spine', 'Spine1', 'Spine2']) rig.nudge(bn, { yaw: (f.twist || 0) * kc / 3, roll: (f.side || 0) * kc / 3 });
      rig.nudge('Spine1', { pitch: (3 + (cl.lean || 0)) * kc }); } if (cl.crouch) setHipsY(rig, cl.crouch * kc * s, s);
    // (a walk that is brought to a stand, or set going, is a mix of two poses: where the mix would put a toe under the floor the figure is raised by what its toe joint lacks, and as much again for the toe's end)
    if (kc < 1 && !f.feet) { root.updateMatrixWorld(true); const lo = Math.min(rig.worldPos('LeftToeBase', _v).y, rig.worldPos('RightToeBase', _w).y); if (lo < -0.001) { root.position.y -= 3.5 * lo; root.updateMatrixWorld(true); } } }
  // (round 2: a clip AND feet given outright, f.feet: the body is the clip's, mixed with the stand as above, and its legs are then laid to those feet: a walk that is
  //  brought to a stand on footprints, each foot where it is put down and no foot sliding: src/film/fight.js haltGait)
  if (!cl || f.feet) { const fl = f.feet ? f.feet.L : G.foot('L', g), fr = f.feet ? f.feet.R : G.foot('R', g);
    // (the pelvis gives as a stride opens: by a smooth share of what the legs need, so that its path has no corner: as touch.js ownWalker)
    let need = -1; const maxLen = FOOT.leg * s * 0.992; for (const [S2, ft] of [['Left', fl], ['Right', fr]]) { const Hp = rig.worldPos(S2 + 'UpLeg', _v), ax = ft.p[0] + Math.sin(ft.yaw) * ft.fwd, az = ft.p[1] + Math.cos(ft.yaw) * ft.fwd, dh = Math.hypot(Hp.x - ax, Hp.z - az), dv = Hp.y - (FOOT.ankle * s + ft.up);
      need = Math.max(need, dh < maxLen ? dv - Math.sqrt(maxLen * maxLen - dh * dh) : dv - 0.25 * s); }
    const e = 0.011, give = need > 10 * e ? need : e * Math.log(1 + Math.exp(need / e)); if (give > 1e-5) setHipsY(rig, give, s);
    A._legs = solveLegs(rig, s, fl, fr, R.yaw + (f.kneeYaw || 0) * DEG, f.kneeUp !== undefined ? { poleY: f.kneeUp } : {}); }      // v11 owner18 end4: f.kneeUp -> gait.js solveLegs o.poleY
  rig.lookAt(_w.set(lookC[0], lookC[1], lookC[2]), { weight: hd.weight ?? 1, neckShare: hd.neckShare ?? 0.4, limitYaw: hd.limitYaw ?? 75, limitUp: hd.limitUp ?? 45, limitDown: hd.limitDown ?? 55, roll: hd.roll || 0 });
  A.reach = { L: 0, R: 0 }; if (f.noArms) return; if (d.touch) A._touch(d); if (d.headPush) A._headPush(d.headPush); }

/** A foot's state for fig(): the floor point p = [x, z] under its ankle when it stands flat there, heading yaw (radians), pitched (degrees: + = up on its ball, heel off the
 *  floor; - = back on its heel, toes up), lifted `up` metres. s = the figure's size. */
export const footAt = (p, yaw, pitch = 0, up = 0, s = 1) => { const c = Math.cos(pitch * DEG), n = Math.sin(pitch * DEG), fw = pitch >= 0 ? FOOT.ballFwd * (1 - c) + FOOT.ballDown * n : -FOOT.heelBack * (1 - c) + FOOT.ankle * n, u2 = pitch >= 0 ? FOOT.ballDown * (c - 1) + FOOT.ballFwd * n : FOOT.ankle * (c - 1) - FOOT.heelBack * n;
  return { p, yaw, pitch, fwd: fw * s, up: u2 * s + up, toe: Math.max(0, pitch), sup: 1, u: 0 }; };
/** Two foot states mixed. */
export const mixFoot = (a, b, u) => ({ p: [lerp(a.p[0], b.p[0], u), lerp(a.p[1], b.p[1], u)], yaw: a.yaw + wrap(b.yaw - a.yaw) * u, pitch: lerp(a.pitch, b.pitch, u), fwd: lerp(a.fwd, b.fwd, u), up: lerp(a.up, b.up, u), toe: lerp(a.toe, b.toe, u), sup: 1, u: 0 });

// ---- a body off its feet --------------------------------------------------------------------------------------------------------------------------------------------
/** d.lie = { root: { x, z, yaw } (a frame on the floor: everything below that is `own` is given in it), hips: [x, y, z] own (the pelvis joint), att: Quaternion own (its attitude),
 *    spine: [[pitch, yaw, side] x 3] degrees (each joint's own bend), clav: { L: [fwd, up], R },
 *    look: [x, y, z] world | head: [pitch, yaw, roll] degrees (neck and head together, own to the chest), headOpt,
 *    leg: { L, R: { ankle: [x, y, z] own | world: true, knee: [x, y, z] the way the knee points (own, or world with world: true), foot: [pitch, yaw, roll] of the foot own to the
 *           figure's frame (0, 0, 0 = flat, toes ahead), toe } },
 *    arm: { L, R: { hang: { swing, out, bend, pronate } } } (arms that `touch` leaves alone), fingers: { L, R } }, then d.touch and d.headPush. */
export function lie(A, t, d) { const rig = A.rig, root = rig.root, s = A.s || 1, f = d.lie, R = f.root, b = rig.bones;
  root.position.set(R.x, R.y || 0, R.z); root.rotation.set(0, R.yaw, 0); root.updateMatrixWorld(true);
  // (hipsW, attW: the same given in the world, whatever frame `root` is)
  const hp = f.hipsW ? toOwn(R, f.hipsW, s) : f.hips, att = f.attW ? _q2.setFromAxisAngle(Yax, -R.yaw).multiply(f.attW) : f.att;
  b.Hips.position.set(hp[0], hp[1], hp[2]).sub(rig.armature.position).applyQuaternion(_q.copy(rig.armature.quaternion).invert()).divideScalar(rig.unit); rig.setCQ(b.Hips, att);
  const sp = f.spine || [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; ['Spine', 'Spine1', 'Spine2'].forEach((bn, i) => b[bn].quaternion.copy(qPYR(sp[i][0], sp[i][1], sp[i][2], _q)));
  const P = { clavL: { fwd: f.clav && f.clav.L ? f.clav.L[0] : 0, up: f.clav && f.clav.L ? f.clav.L[1] : 0 }, clavR: { fwd: f.clav && f.clav.R ? f.clav.R[0] : 0, up: f.clav && f.clav.R ? f.clav.R[1] : 0 },
    handL: (f.fingers && f.fingers.L) || HAND.relaxed, handR: (f.fingers && f.fingers.R) || HAND.relaxed };
  for (const side of ['L', 'R']) { const a = (f.arm && f.arm[side] && f.arm[side].hang) || {}; P['arm' + side] = { hang: 1, swing: a.swing || 0, out: a.out ?? 7, bend: a.bend ?? 18, pronate: a.pronate ?? 22 }; }
  rig.apply(P);
  if (f.look) { const hd = f.headOpt || {}; rig.lookAt(rig.worldToChar(_w.set(f.look[0], f.look[1], f.look[2])), { weight: hd.weight ?? 1, neckShare: hd.neckShare ?? 0.45, limitYaw: hd.limitYaw ?? 80, limitUp: hd.limitUp ?? 50, limitDown: hd.limitDown ?? 60, roll: hd.roll || 0 }); }
  else { const h = f.head || [0, 0, 0]; b.Neck.quaternion.copy(qPYR(h[0] * 0.45, h[1] * 0.45, h[2] * 0.45, _q)); b.Head.quaternion.copy(qPYR(h[0] * 0.55, h[1] * 0.55, h[2] * 0.55, _q)); }
  for (const side of ['L', 'R']) { const l = f.leg && f.leg[side]; if (!l) continue; const S2 = side === 'L' ? 'Left' : 'Right';
    const ank = l.world ? rig.worldToChar(_v.set(l.ankle[0], l.ankle[1], l.ankle[2]), V()) : V(l.ankle[0], l.ankle[1], l.ankle[2]), pole = l.world ? rig.worldDirToChar(_w.set(l.knee[0], l.knee[1], l.knee[2]), V()) : V(l.knee[0], l.knee[1], l.knee[2]);
    rig.solveLimb(b[S2 + 'UpLeg'], b[S2 + 'Leg'], b[S2 + 'Foot'], ank, pole, Xax); const ft = l.foot || [0, 0, 0]; rig.setCQ(b[S2 + 'Foot'], qPYR(-ft[0], ft[1], ft[2], _q)); b[S2 + 'ToeBase'].quaternion.setFromAxisAngle(Xax, -(l.toe || 0) * DEG); }
  A.reach = { L: 0, R: 0 }; if (f.noArms) return; if (d.touch) A._touch(d); if (d.headPush) A._headPush(d.headPush); }

// ---- a hand on a limb ---------------------------------------------------------------------------------------------------------------------------------------------
// How thick the shell of a forearm and of an upper arm is, mm at a size of 1, at stations along the bone from its joint (m) and every 45 degrees round it (0 = +Y of the
// bone's own frame: the top of a T-pose arm, the outer side of a hanging one; 90 = its back, -Z): rays cast at the axis in the bind pose (lab/v11/fix/fight/tools/p_limb.js).
// The forearm is open along its inner side (180 to 225): a hand is put on the half from 315 round to 135.
const SHELL = { ForeArm: { at: [0.04, 0.08, 0.12, 0.16, 0.20, 0.24], r: [[49.7, 48.6, 52.1, 51.4, 49.4, 33.8, 52.2, 62.8], [47, 50.5, 52.9, 44.7, 39.4, 31.5, 47.4, 60.9], [40, 45.2, 45.1, 35.8, 24.4, 19.5, 33.2, 53.7], [32.7, 39, 35.7, 23.9, 11, 10.3, 23.2, 45.4], [33.4, 34.6, 32.9, 21.6, 11, 12.2, 33.2, 42.8], [37.2, 37.4, 41.8, 30.8, 21.7, 27.7, 44.8, 42]] },
  Arm: { at: [0.10, 0.15, 0.20, 0.24], r: [[50, 51.6, 62.1, 62.3, 58.2, 50.6, 52, 53.2], [43.3, 41.5, 48.4, 49.6, 46.6, 41.1, 40.9, 45.2], [32.6, 34.6, 42.7, 37.8, 41.9, 39.5, 34.1, 32.5], [42.8, 46.6, 47.9, 42.1, 52, 47.4, 40.7, 39.3]] } };
function shellR(kind, at, a) { const T = SHELL[kind], n = T.at.length; let i = 0; while (i < n - 2 && T.at[i + 1] < at) i++; const u = clamp((at - T.at[i]) / (T.at[i + 1] - T.at[i])), x = (((a / DEG) % 360) + 360) % 360 / 45, k = Math.floor(x) % 8, v = x - Math.floor(x);
  const row = j => lerp(T.r[j][k], T.r[j][(k + 1) % 8], v); return lerp(row(i), row(i + 1), u) / 1000; }
/** Where a hand takes hold of an arm: `bone` = 'LeftArm' | 'RightForeArm' ..., `at` metres down it from its joint (at a size of 1), on the side of it that faces `to` (a world
 *  direction: it is made square to the bone). -> { p: the point of the shell, n: the way the shell faces there, ax: the bone's own line (towards the hand) } (world arrays). */
export function limbHold(rig, bone, at, to, o = {}) { const sc = rig.root.scale.x, q = rig.worldQuat(bone), sx = /^Right/.test(bone) ? -1 : 1, ax = V(sx, 0, 0).applyQuaternion(q), yb = V(0, 1, 0).applyQuaternion(q), zb = V(0, 0, 1).applyQuaternion(q);
  const n = V(to[0], to[1], to[2]); n.addScaledVector(ax, -n.dot(ax)).normalize(); const a = Math.atan2(-n.dot(zb), n.dot(yb)), r = (o.r ?? shellR(/Fore/.test(bone) ? 'ForeArm' : 'Arm', at, a)) * sc;
  return { p: rig.worldPos(bone).addScaledVector(ax, at * sc).addScaledVector(n, r).toArray(), n: n.toArray(), ax: ax.toArray(), r }; }
/** The fingers closed round an arm (touch.js TK.grip: fitted there on an upper arm 46.5 mm thick) and open before it; `curl` scales the closing for a thicker or a thinner limb. */
const GRIP = { Thumb: [4, -25.7, 12, 55, 23.5], Index: [37.1, 49.4, 29, 4], Middle: [39.3, 52.4, 30.7, 0], Ring: [37.7, 50.2, 29.6, -3], Pinky: [34.4, 45.9, 26.8, -7] }, OPEN = { Thumb: [-6, -30, 8, 4, 4], Index: [8, 12, 8, 4], Middle: [9, 13, 8, 0], Ring: [10, 14, 9, -3], Pinky: [12, 15, 9, -7] };
export const gripFingers = (closed, curl = 1, thumb = 1) => { const g = {}; for (const k in GRIP) g[k] = GRIP[k].map((x, i) => (k === 'Thumb' ? (i === 1 ? x : i >= 3 ? x * curl * thumb : x) : i < 3 ? x * curl : x)); return mixHand(OPEN, g, clamp(closed)); };
/** A `touch` entry (actor.js) for hand `mine` ('L' | 'R') closed on the place `h` (limbHold): the hollow of the palm on the shell, the fingers going round the limb towards
 *  `over` (a world direction: which way round; or +1 / -1: the sense of the turn about the limb's own line, which never flips as the limb moves), the hand rolled a little, thumb side off the limb (the ball of the thumb stands proud of the palm: touch.js).
 *  on = the arm is taken over (0..1); closed = the fingers; away = metres the hand is held off the shell along its normal (it comes to the limb square on).
 *  o: { roll (20), px, py, pz (where on the palm: touch.js TK.palm), curl, pole | poleWorld, clav, slide: metres the hand has slipped along the limb } */
export function gripLimb(mine, h, over, on, closed, away = 0, o = {}) { const ax = h.ax, n = h.n, t0 = cross(ax, n), f = (typeof over === 'number' ? over >= 0 : dot(t0, over) >= 0) ? t0 : mul(t0, -1), th = mine === 'R' ? cross(n, f) : cross(f, n), roll = (o.roll ?? 20) * DEG, cr = Math.cos(roll), sr = Math.sin(roll);
  const nb = [cr * n[0] - sr * th[0], cr * n[1] - sr * th[1], cr * n[2] - sr * th[2]], sl = o.slide || 0, at = [h.p[0] + away * n[0] + sl * ax[0], h.p[1] + away * n[1] + sl * ax[1], h.p[2] + away * n[2] + sl * ax[2]];
  const e = { w: on, target: at, point: [SURF.palm[0] + (o.px ?? 0.015), SURF.palm[1] - (o.py ?? -0.0036), SURF.palm[2] + (o.pz ?? -0.012)], quat: handQuatW(mine, f, nb), fingers: gripFingers(closed, o.curl ?? 1, o.thumb ?? 1), clav: o.clav || { fwd: 6, up: 2 } };
  if (o.pole) e.pole = o.pole; else e.poleWorld = o.poleWorld || [0, -0.5, 0.9]; return e; }
/** An arm given by where its elbow and its forearm point (world directions from the shoulder joint `sh`, the figure's size s): a `touch` entry's target (the wrist) and pole. */
export const armBy = (sh, eDir, fDir, s) => { const e = nrm(eDir), f = nrm(fDir); return { target: [sh[0] + s * (0.2784 * e[0] + 0.2833 * f[0]), sh[1] + s * (0.2784 * e[1] + 0.2833 * f[1]), sh[2] + s * (0.2784 * e[2] + 0.2833 * f[2])], poleWorld: e }; };
