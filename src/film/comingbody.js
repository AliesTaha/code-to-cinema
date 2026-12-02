// comingbody.js (v11 march): bodies that take hold of bodies, for THE COMING. Rig-level only (no film, no scene): the node tools pose three rigs with it and
//   measure, and src/film/coming.js binds the same functions to the film's actors.
//     hands      wrapHand(k, thumb), FIST(k): finger tables;  handQuat(side, fingers, palm): a hand's orientation from where its fingers point and what its palm faces
//     limbs      limbRec(rig, bone, next, at): a place along a limb of a rig (the shell's radius round the bone there), kept in that bone's own frame so that it rides
//                with the body;  gripLimb(vr, c, grig, side, w): the arm fields that put a hand of grig round that place;  gripPoint(...): a palm on a place of a shell
//     clasp      claspBack(rig, st): the overseer's hands behind its back, the right round the left wrist
// Space: a `rig` is assets/characters/pose.js's AndroidRig, its root placed in the world. Arm fields are for rig.apply({ armL | armR }) in the rig's OWN space.
import * as THREE from 'three';
import { HAND, mixHand } from '/assets/characters/pose.js';
import { partTris, rayHit, toBone, fromBone } from './bodymesh.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len3 = a => Math.hypot(a[0], a[1], a[2]), nrm3 = a => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, perp3 = (a, n) => nrm3(sub3(a, mul3(n, dot3(a, n))));
export const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
export const charOf = (rig, p) => rig.worldToChar(_v.set(p[0], p[1], p[2])).toArray();
export const worldOf = (rig, p) => rig.charToWorld(_v.set(p[0], p[1], p[2])).toArray();
/** A world direction in a rig's own space. */
export const charDir = (rig, d) => rig.worldDirToChar(_v.set(d[0], d[1], d[2])).toArray();

// ---- hands -----------------------------------------------------------------------------------------------------------------------------------------------
/** A hand that closes on a limb (the tables of blockscene.js and of the first coming): laid flat with the thumb lifted, and shut. k: how far it has closed. */
const WRAP0 = { Thumb: [12, -8, 10, 8, 6], Index: [6, 8, 5, 5], Middle: [6, 8, 5, 0], Ring: [6, 8, 5, -4], Pinky: [6, 8, 5, -9] };
const WRAP1 = { Thumb: [18, 36, 26, 42, 36], Index: [82, 88, 54, 2], Middle: [84, 90, 56, 0], Ring: [86, 90, 56, -2], Pinky: [86, 88, 54, -5] };
export const wrapHand = (k, thumb = 1) => { const o = {}; for (const f in WRAP0) o[f] = WRAP0[f].map((x, i) => lerp(x, WRAP1[f][i], clamp(k, 0, 1.2) * (f === 'Thumb' ? thumb : 1))); return o; };
/** ... round a LIMB (the thumb lies along a limb and a limb is straight: laid in the palm's plane it is 8 mm inside the shell however far the palm is backed off.
 *  Here it is carried clear of the shell, beside the forefinger: measured, drag_test.mjs --where). */
export const limbHand = k => { const o = wrapHand(k, 0); o.Thumb = [4, -34, 4, 14, 10]; return o; };
export const FIST = k => mixHand(HAND.relaxed, HAND.fist, k);
/** A hand's orientation (a quaternion in the space the two directions are given in) from where its fingers point and what its palm faces (unit; palm is made
 *  square to the fingers). The hand bone's frame: +x to the fingertips of a LEFT hand (away from them for a right), +y the back of the hand, +z the thumb's side. */
export function handQuat(side, fingers, palm, out = new THREE.Quaternion()) { const F = nrm3(fingers), N = perp3(palm, F), T = side === 'L' ? cross3(N, F) : cross3(F, N), X = side === 'L' ? F : mul3(F, -1), Y = mul3(N, -1);
  _m.makeBasis(_v.set(X[0], X[1], X[2]), _w.set(Y[0], Y[1], Y[2]), new THREE.Vector3(T[0], T[1], T[2])); return out.setFromRotationMatrix(_m); }
/** ... the same from two WORLD directions, as a quaternion in the rig's own space (what rig.apply's `quat` wants). */
export function handQuatW(rig, side, fingers, palm, out = new THREE.Quaternion()) { handQuat(side, fingers, palm, out); rig.root.updateWorldMatrix(true, false); return out.premultiply(_q.setFromRotationMatrix(_m.extractRotation(rig.root.matrixWorld)).invert()); }

// ---- places on a body ----------------------------------------------------------------------------------------------------------------------------------------
/** A place along a limb: `at` of the way from the joint of `bone` to the joint of `next` (0..1). The shell's radius round the bone there is measured every 22.5
 *  degrees (R, metres at scale 1). Everything is kept in the bone's own frame, so the place rides with the body however it is posed afterwards. The rig must be
 *  in its bind pose at the origin, unscaled (bindComing and the tools see to that). */
export function limbRec(rig, bone, next, at, o = {}) { const J = rig.worldPos(bone).toArray(), Wr = rig.worldPos(next).toArray(), Q = add3(J, mul3(sub3(Wr, J), at)), tris = partTris(rig, new RegExp('^(' + (o.shell || bone) + ')$')), R = [];
  const ax = nrm3(sub3(Wr, J)), u = perp3(Math.abs(ax[1]) < 0.8 ? [0, 1, 0] : [0, 0, 1], ax), v = cross3(ax, u);
  for (let i = 0; i < 24; i++) { const th = 2 * Math.PI * i / 24, m = add3(mul3(u, Math.cos(th)), mul3(v, Math.sin(th))), hit = rayHit(tris, add3(Q, mul3(m, 0.25)), mul3(m, -1)); R.push({ n: toBone(rig, bone, m, true), r: hit ? 0.25 - hit.t : 0.04 }); }
  return { bone, q: toBone(rig, bone, Q), ax: toBone(rig, bone, sub3(Wr, J), true), R, off: 0.003, curl: 0.5, thumb: 0.12, ...o }; }
/** The shell at a limb's place towards a WORLD direction (the body as it is posed now): its radius there (m, world), the point of the shell, and the shell's own
 *  outward normal at that point (a limb is not round: the shin is 17 mm one way and 47 the other, and a palm laid square to the RADIUS digs an edge in). */
export function limbSurface(vr, c, dirW) { const N = c.R.length, uB = c.R[0].n, vB = c.R[N / 4].n, d = toBone(vr, c.bone, dirW, true), th = Math.atan2(dot3(d, vB), dot3(d, uB)), x = ((th / (2 * Math.PI) * N) % N + N) % N, i = Math.floor(x), fr = x - i;
  const rr = k => c.R[((k % N) + N) % N].r, r = lerp(rr(i), rr(i + 1), fr), dr = (lerp(rr(i + 1), rr(i + 2), fr) - lerp(rr(i - 1), rr(i), fr)) / (2 * 2 * Math.PI / N), cs = Math.cos(th), sn = Math.sin(th);
  const nB = add3(mul3(uB, cs), mul3(vB, sn)), tB = add3(mul3(uB, -sn), mul3(vB, cs)), nsB = nrm3(sub3(mul3(nB, r), mul3(tB, dr))), k = vr.root.scale.x, Q = fromBone(vr, c.bone, c.q), nW = nrm3(fromBone(vr, c.bone, nB, true));
  return { r: r * k, point: add3(Q, mul3(nW, r * k)), normal: nrm3(fromBone(vr, c.bone, nsB, true)), radial: nW, Q }; }
export const limbRadius = (vr, c, dirW) => limbSurface(vr, c, dirW).r;
/** A hand of rig `grig` round a limb of rig `vr` at place c: the palm on the side of the limb that faces `from` (a world point: by default the gripping arm's own
 *  shoulder), flat on the shell there, the four fingers round it, the thumb along it. flip: the fingers go round the other way. Returns the fields of an arm for
 *  rig.apply (grig's own space) with w (0..1: how far the hand has come) and the fingers for that instant. */
export function gripLimb(vr, c, grig, side, w = 1, o = {}) {
  const Q0 = fromBone(vr, c.bone, c.q), ax = nrm3(fromBone(vr, c.bone, c.ax, true)), from = o.from || grig.worldPos(side === 'L' ? 'LeftArm' : 'RightArm').toArray(), S = limbSurface(vr, c, perp3(sub3(from, Q0), ax)), n = S.normal;
  let f = cross3(n, ax); if ((side === 'L') === !!(o.flip ?? c.flip)) f = mul3(f, -1); const hand = limbHand(c.curl);
  return { w, target: charOf(grig, add3(S.point, mul3(n, c.off))), point: 'palm', quat: handQuatW(grig, side, f, mul3(n, -1)), pole: o.pole || c.pole, twist: 0.85, fingers: w >= 1 ? hand : mixHand(o.open || HAND.relaxed, hand, sm(w * 1.3 - 0.3)), at: S.point, n }; }
/** A palm of grig on a place of a shell of vr (c: { bone, p, n: outward normal, f: where the fingers point; all in the bone's frame }). */
export function gripPoint(vr, c, grig, side, w = 1, o = {}) { const p = fromBone(vr, c.bone, c.p), n = nrm3(fromBone(vr, c.bone, c.n, true)), f = perp3(fromBone(vr, c.bone, c.f, true), n), hand = wrapHand(c.curl, c.thumb);
  return { w, target: charOf(grig, add3(p, mul3(n, c.off))), point: 'palm', quat: handQuatW(grig, side, f, mul3(n, -1)), pole: o.pole || c.pole, twist: 0.85, fingers: w >= 1 ? hand : mixHand(o.open || HAND.relaxed, hand, sm(w * 1.3 - 0.3)), at: p, n }; }
/** One hold going over into another. */
export function mixGrip(a, b, k) { if (!b || k <= 0) return a; if (!a || k >= 1) return b ? { ...b, w: a ? a.w : b.w } : a;
  return { ...a, target: mix3(a.target, b.target, k), quat: a.quat.clone().slerp(b.quat, k), pole: a.pole && b.pole ? mix3(a.pole, b.pole, k) : a.pole || b.pole, fingers: mixHand(a.fingers, b.fingers, k) }; }
/** The fields of an arm for rig.apply from a grip (or any { target, quat | heading.., pole, w }): hang = how far the arm still hangs as it did. */
export const armFields = (a, hang = null) => ({ target: a.target, point: a.point || 'wrist', quat: a.quat || undefined, heading: a.heading || 0, pitch: a.pitch || 0, roll: a.roll || 0, pole: a.pole || undefined, twist: a.twist ?? 0.85, hang: hang ?? 1 - clamp(a.w ?? 1) });

// ---- the overseer's hands behind its back ----------------------------------------------------------------------------------------------------------------------
/** THE HANDS BEHIND THE BACK. This android's hips are wider than its shoulders: an arm at its side stands 10 to 14 degrees off the trunk or goes through the thigh
 *  (comingwalk.js ARM_CLEAR). The overseer carries its hands BEHIND ITS BACK instead: both arms hang down behind the pelvis, the hands loosely shut, side by side,
 *  their palms to the rear. Still, low, close; from the front (and it is only ever seen from the front) it is one column.
 *  (One hand HOLDING the other was tried twice and is not here: the forearm's cuff is as thick as a hand is wide and no hand of this android closes on it; palm
 *  to palm the held hand's thumb stands in the holding hand's wrist. Side by side they are a centimetre apart and touch nothing: clasp_fit.mjs.)
 *  Numbers in the pelvis' own frame (the Hips bone: the hands ride with it), metres at scale 1, for the LEFT arm; the right is its mirror image. */
export const CLASP = { wrist: [0.07, -0.03, -0.203], fingers: [-0.3, -0.94, -0.1], palm: [0.25, 0.1, -1], pole: [0.8, 0.15, -0.55], fist: 0.6 };
/** Both arms behind the back (rig.apply is called here). k 0..1: how far the arms have come from hanging at its sides (hang: { L, R } the arm fields they hang with). */
export function claspBack(rig, k = 1, hang = null, C = CLASP) {
  const b = rig.bones, hq = rig.cq(b.Hips, new THREE.Quaternion()), hp = rig.cp(b.Hips, new THREE.Vector3()), H = v => { _v.set(v[0], v[1], v[2]).applyQuaternion(hq); return [_v.x, _v.y, _v.z]; }, Hp = v => { const d = H(v); return [d[0] + hp.x, d[1] + hp.y, d[2] + hp.z]; };
  const w = sm(k), o = { handL: FIST(C.fist), handR: FIST(C.fist) };
  for (const [side, sx] of [['L', 1], ['R', -1]]) { const mir = v => [sx * v[0], v[1], v[2]], h = hang && hang[side];
    o['arm' + side] = { target: Hp(mir(C.wrist)), point: 'wrist', quat: handQuat(side, H(mir(C.fingers)), H(mir(C.palm))), pole: H(mir(C.pole)), twist: 0.85, hang: 1 - w, ...(h ? { swing: h.swing, out: h.out, bend: h.bend, pronate: h.pronate } : {}) }; }
  return rig.apply(o); }
/** (kept for callers: nothing has to be measured in advance) */
export function bindClasp() { return null; }

// ---- the one that is taken: where hands close on it, and how it lies when it is dragged --------------------------------------------------------------------------
/** How far down the shin a hand takes it (0 the knee .. 1 the ankle). */
export const SHIN_AT = 0.7;
/** The places on its shell that a guard's hand closes on (rig: in its bind pose at the origin, unscaled). neck: the back of its neck, under the helmet; armL, armR:
 *  its upper arms above the elbow; pitL, pitR: the same, a little higher (the hold of drags a and c); shinL, shinR: its shins. */
export function takenPlaces(rig) { const P = {};
  // (the scruff: the top of its back under the neck, a little to its left. Its neck is 8 cm long between helmet and chest: no hand of this android goes round
  //  it without standing in both; and the chest's shell is open round the neck, where a fingertip would be over the hole. So the palm lies on the back's shell a
  //  hand's breadth under its rim, the fingers up towards the neck and a little shut)
  { const tris = partTris(rig, /^Spine2$/), hit = rayHit(tris, [0.03, 1.33, -0.6], [0, 0, 1]), n = hit ? hit.normal : [0, 0.1, -1]; P.neck = { bone: 'Spine2', p: toBone(rig, 'Spine2', hit ? hit.point : [0.03, 1.33, -0.126]), n: toBone(rig, 'Spine2', n, true), f: toBone(rig, 'Spine2', [-0.25, 1, 0], true), off: 0.004, curl: 0.25, thumb: 0.4, found: !!hit }; }
  // (the shin is thinnest two thirds of the way down, the upper arm just above the elbow: a hand closes there. Nearer the ankle and nearer the shoulder the shell is
  //  as thick as a hand is wide: shin_probe.mjs)
  for (const [k, S] of [['L', 'Left'], ['R', 'Right']]) { P['arm' + k] = limbRec(rig, S + 'Arm', S + 'ForeArm', 0.66); P['pit' + k] = limbRec(rig, S + 'Arm', S + 'ForeArm', 0.62); P['shin' + k] = limbRec(rig, S + 'Leg', S + 'Foot', SHIN_AT, { thumb: 0.7 }); }
  return P; }
/** How far each hand closes and how far its palm stays off the shell, as fitted on the two meshes (lab/v11/fix/march/tools/fit_holds.mjs): curl 0..1.1, off metres. */
export const HOLDS = { neck: { curl: 0.02, off: 0.0416 }, armL: { curl: 0.38, off: 0.0055 }, armR: { curl: 0.38, off: 0.0055 }, pitL: { curl: 0.44, off: 0.002 }, pitR: { curl: 0.44, off: 0.002 }, shinL: { curl: 0.5, off: 0.0075 }, shinR: { curl: 0.5, off: 0.0085 } };

const DEG = Math.PI / 180;
/** The android's leg at scale 1 (src/film/gait.js FOOT.leg; its shin from knee to ankle; its thigh). */
const FOOT_LEG = 0.889, SHIN = 0.4453, THIGH = FOOT_LEG - SHIN;
/** How a body lies when it is hauled over the floor, three ways (the brief's a, b, c; DRAG[v] holds each one's numbers, metres at scale 1, degrees):
 *    b  ON ITS BACK, BY THE LEGS, feet first: its legs go up to the two hands (a hand of a walking guard is 0.9 m off the floor and a leg is 0.89 long: its
 *       pelvis is carried a hand's breadth clear), its shoulders and its head trail on the floor, its arms after them.
 *    a  on its back, by the upper arms, head first: it hangs from the two hands, its heels on the floor.
 *    c  face down, by the upper arms, head first: it hangs from the two hands, its knees and the tops of its feet on the floor.
 *  o: { v, HL, HR: where its LEFT and its RIGHT limb is held (world: the middle of the shin above the ankle for b; the middle of the upper arm under the shoulder
 *  for a and c), e: [ex, ez] the way it is hauled (unit), s: its scale, t: seconds (its struggle), jerk: -1..1 (which of the two is pulling harder now),
 *  life: 0..1 how much it still struggles, look: [x,y,z] world (what it looks at, if anything), reach: { L | R: { p: [x,y,z] world, w: 0..1 } } a hand that has
 *  caught at something, headUp: 0..1 }.   The root is placed here; returns { rho: [x, z] the floor point under its pelvis, yaw }. */
export const DRAG = {
  // v11 march r2: (b as the watcher saw it was a doll: both legs locked straight, side by side and level, its pelvis carried clear of the floor, its arms out in a
  //  flat T, nothing moving but a wobble. Now: its pelvis is ON the floor (hy); the first guard's leg is the one that hauls and is pulled straight (taut: the share of
  //  its length from hip to hold), the other is bent, its knee out, and kicks; each footfall of a guard tugs its leg: the pelvis swings to it (tugYaw), rolls
  //  (tugTwist) and is jerked up off the floor, the body tipping on its shoulders (tugPitch); the trunk lies askew (skew) and is twisted; one arm trails, the other claws at the floor; it is CHECKED when its hand
  //  has a desk's leg (catchTwist, catchSkew) and lurches when it is torn loose. floor: what the pelvis, the back and a shoulder are thick (joint to floor, m))
  b: { back: 0.47, hy: 0.171, pitch: -96, spine: [2, 3, 4], taut: 0.995, slack: 0.11, tugYaw: 7, tugTwist: 9, tugPitch: 6, skew: 6, twist: -7, catchSkew: 15, catchTwist: 20, kick: 0.05,
    floor: { pelvis: 0.160, back: 0.129, shoulder: 0.075 }, arm: { out: 0.30, along: 0.50, y: 0.036, claw: 0.082 }, carry: { lat: 0.33, back: 0.08, y: 0.845 }, lean: 16, crouch: 0.105, gap: 0.46 },
  a: { pitch: -44, spine: [6, 8, 8], heel: 0.72, toe: 58, carry: { lat: 0.24, back: 0.10, y: 0.84 }, lean: 16, crouch: 0.03, gap: 0.44 },
  c: { pitch: 46, spine: [-4, -5, -5], toe: 0.74, foot: 162, ankle: -0.002, carry: { lat: 0.24, back: 0.10, y: 0.84 }, lean: 16, crouch: 0.03, gap: 0.44 },
};
export function poseDragged(rig, o) {
  const s = o.s || rig.root.scale.x || 1, D = { ...DRAG[o.v], ...(o.tune || {}) }, e = o.e, C = mix3(o.HL, o.HR, 0.5), b = rig.bones, t = o.t || 0, jerk = o.jerk || 0, life = o.life ?? 1, root = rig.root;
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), wob = (f, ph = 0) => Math.sin(t * f + ph);
  if (o.v === 'b') {
    // v11 march r2: (rewritten: DRAG.b above says why)
    // v11 owner9 march: (lp: 0..1 it has gone limp)
    const yaw0 = Math.atan2(e[0], e[1]), E = [e[0], 0, e[1]], tug = o.tug || {}, tA = tug.R || 0, tB = tug.L || 0, bump = Math.max(tA, tB), taut = clamp(o.taut || 0), loose = o.loose || 0, hu = clamp(o.headUp ?? 0.6), ct = o.reach && o.reach.R, cw = ct ? sm(ct.w) : 0, bk = o.back ?? D.back, lp = clamp(o.limp || 0);
    // ---- the pelvis on the floor behind the two hands; the trunk on its back, askew (it squirms to the side its free hand claws at), each tug swinging it ----
    // (skew: degrees its trunk lies turned on the floor about its pelvis, + = its head towards its own right, the side its free hand claws at)
    // v11 owner12 march: (the owner: "his arms are moving left and straight, left and straight": limp, the trunk no longer swings to each footfall, so the arms that trail from it lie still)
    const skew = D.skew * (0.6 + 0.4 * life * wob(1.3, 0.7)) * (1 - cw) + (D.catchSkew + 8 * taut) * cw + D.tugYaw * (tA - tB) * (1 - lp) - 9 * loose, twist = D.twist * (1 - cw) + D.tugTwist * (tA - tB) * (1 - 0.85 * lp) + 3 * life * wob(3.1) + D.catchTwist * cw * (0.5 + 0.5 * taut) - 14 * loose;
    root.position.set(C[0] - e[0] * bk * s, 0, C[2] - e[1] * bk * s); root.rotation.set(0, yaw0, 0); root.updateMatrixWorld(true);
    // v11 owner9 march:
    // v11 owner12 march: (the jolt small)
    rig.apply({ hips: { pos: [0, D.hy, 0], pitch: D.pitch - D.tugPitch * bump * (1 - 0.8 * lp) + 4 * taut, yaw: 0, roll: -skew }, spine: { pitch: D.spine.map((x, i) => (x + (i === 2 ? 10 * hu : 3 * hu)) * (1 - 0.6 * taut)), yaw: 0.8 * twist + 5 * life * wob(2.3, 1), side: 0.35 * skew }, clavL: { fwd: 0, up: 14 }, clavR: { fwd: 0, up: 14 + 10 * cw }, handL: o.handL || HAND.relaxed, handR: o.handR || HAND.relaxed });
    // (the pelvis rolls about the body's own length with each tug: one hip up, one down)
    b.Hips.quaternion.multiply(_q.setFromAxisAngle(_w.set(0, 1, 0), 0.45 * twist * DEG));
    // (nothing of it under the floor: the pelvis, the back and the lower shoulder each rest on it or over it; a tug bumps it off)
    { const F = D.floor, need = Math.max(F.pelvis * s - rig.worldPos('Hips', _v).y, F.back * s - rig.worldPos('Spine2', _v).y, F.shoulder * s - rig.worldPos('LeftArm', _v).y, F.shoulder * s - rig.worldPos('RightArm', _v).y);
      root.position.y = need + 0.012 * s * Math.max(0, loose); root.updateMatrixWorld(true); }
    // (the leg that hauls is the first guard's, its RIGHT: it is all but straight, so the pelvis is where that hand has pulled it to)
    const dT = (FOOT_LEG - (1 - SHIN_AT) * SHIN) * s * (D.taut + 0.012 * taut - 0.05 * Math.max(0, loose));
    { const hip = rig.worldPos('RightUpLeg', _v).toArray(), v = sub3(o.HR, hip), a = dot3(v, E), q = a * a - dot3(v, v) + dT * dT, d = clamp(a - Math.sqrt(Math.max(0, q)), -0.3, 0.3); root.position.x += E[0] * d; root.position.z += E[2] * d; root.updateMatrixWorld(true); }
    const yawW = yaw0, rho = [root.position.x, root.position.z], lift = root.position.y;
    // ---- its legs. Each shin is where a hand has it (the hold, SHIN_AT down the shin, ON the hand's place): the knee bends as far as the hold is nearer than the
    //      leg is long. The left is the slack one: its knee out and up, kicking against the hand that has it; in the catch both are pulled straight ----
    const kk = life * (1 - taut) * Math.max(0, wob(7.3, 0.4)) ** 2 * (0.55 + 0.45 * wob(1.7, 2.0)), ankles = [], poles = [];
    for (const [S, H0, sg] of [['Left', o.HL, 1], ['Right', o.HR, -1]]) { const hip = rig.worldPos(S + 'UpLeg', _v).toArray(), side = [Math.cos(yawW) * sg, 0, -Math.sin(yawW) * sg];
      const H = sg > 0 ? add3(H0, add3(mul3(E, D.slack * s * taut - D.kick * s * kk), [0, 0.5 * D.kick * s * kk, 0])) : H0, v = sub3(H, hip), d = len3(v), u = mul3(v, 1 / (d || 1)), a = THIGH * s, g = SHIN_AT * SHIN * s;
      const pole = nrm3(add3(add3(mul3(side, sg > 0 ? 0.8 + 0.4 * lp : 0.25), [0, 0.6 - 0.4 * lp, 0]), mul3(E, -0.25))), w = perp3(pole, u);
      let ank; if (d >= a + g - 1e-4) ank = add3(hip, mul3(u, Math.min(d + (1 - SHIN_AT) * SHIN * s, FOOT_LEG * s))); else { const x = (a * a - g * g + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)), K = add3(hip, add3(mul3(u, x), mul3(w, h))); ank = add3(K, mul3(nrm3(sub3(H, K)), SHIN * s)); }
      ankles.push(ank); poles.push(w); rig.ikLeg(S[0], V3(ank[0], ank[1], ank[2]), V3(w[0], w[1], w[2]));
      // (its feet hang in line with its shins: across them, they would stand in the forearms that hold it)
      b[S + 'Foot'].quaternion.setFromAxisAngle(_w.set(1, 0, 0), (52 + 8 * life * wob(5.3, sg) - 20 * (sg > 0 ? kk : 0)) * DEG); b[S + 'ToeBase'].quaternion.identity(); }
    // ---- its arms. The LEFT trails over the floor beyond its head, limp (it lags at every tug); now and then it comes up at the hand that has its leg. The RIGHT
    //      claws at the floor: the hand is set down beside it and stays where it is while the body is hauled on, until the arm is at its length; then again.
    //      When it has a desk's leg the arm is stretched to it ----
    // (targets in its own space: the floor is `lift` under the root's own)
    const arms = {}, v = o.speed ?? 1.0, shL = rig.cp(b.LeftArm, _v).toArray(), shR = rig.cp(b.RightArm, _v).toArray(), grab = clamp(o.grab || 0), fy = D.arm.y - lift / s;
    // (the left trails along the body's OWN line, pelvis to shoulders, wherever the trunk lies turned: set by the root's line it stood out to the side whenever the
    //  trunk was askew, and with the right arm at the desk's leg the two made the flat T again. And all but at its length: a wrist half a metre off left the
    //  elbow standing out to the side)
    // v11 owner12 march: (limp: the left arm lies where it fell; a slow drift, no more)
    { const hc = rig.cp(b.Hips, _v).toArray(), ax = nrm3([(shL[0] + shR[0]) / 2 - hc[0], 0, (shL[2] + shR[2]) / 2 - hc[2]]), lf = [-ax[2], 0, ax[0]], al = 0.545 + 0.012 * bump * (1 - lp) - 0.07 * Math.max(0, loose), sw = 0.02 + 0.03 * wob(2.7, 1.3) * (1 - lp) + 0.012 * lp * wob(0.5, 0.4);
      const restL = [shL[0] + ax[0] * al + lf[0] * sw, fy, shL[2] + ax[2] * al + lf[2] * sw], upL = [shL[0] - ax[0] * 0.30 + lf[0] * 0.06, 0.40, shL[2] - ax[2] * 0.30 + lf[2] * 0.06], tg = mix3(restL, upL, sm(grab));
      arms.armL = { target: tg, point: 'wrist', quat: handQuat('L', mix3([0.15, 0.05, -1], [0.1, 0.5, 1], sm(grab)), mix3([0, 1, 0.2], [0, 0.3, 1], sm(grab))), pole: [1, 0.45, 0.1], twist: 0.85, hang: 0 }; }
    // v11 owner9 march: (limp: bent, its elbow out on the floor, left behind a little at every tug)
    // v11 owner12 march:
    { const Tc = 0.98, ph = (((t - 0.31) / Tc) % 1 + 1) % 1, on = 0.6, amp = (0.35 + 0.65 * life) * (1 - cw) * (1 - lp), fc = fy - D.arm.y + D.arm.claw, trail = mix3([-0.22, fc, shR[2] - 0.47], [-0.25 + 0.01 * wob(0.4, 2), fc, shR[2] - 0.45], lp);
      const claw = ph < on ? [-0.40, fc, shR[2] + 0.10 - v * ph * Tc / s] : (() => { const u = (ph - on) / (1 - on), q = sm(u); return [-0.40 + 0.10 * Math.sin(Math.PI * u), fc + 0.13 * Math.sin(Math.PI * u), shR[2] + 0.10 - v * on * Tc / s * (1 - q)]; })();
      // (torn loose, it is thrown up and out before it finds the floor again)
      const free = mix3(mix3(trail, claw, amp), [-0.46, 0.26, shR[2] - 0.22], clamp(1.6 * Math.max(0, loose))), tg = ct && ct.w > 0 ? mix3(free, charOf(rig, ct.p), cw) : free, hold = ct && ct.w > 0.5;
      // v11 owner9 march:
      arms.armR = { target: tg, point: 'wrist', quat: handQuat('R', hold ? [-0.25, 0, -1] : [-0.35, 0.05, -0.9], hold ? [0, -1, 0.2] : [0, -1, 0.15]), pole: mix3([-0.75, 0.85, 0], [-1, 0.12, 0.1], lp), twist: 0.85, hang: 0 }; }
    rig.apply(arms);
    // its head: off the floor, on whoever has its feet; from side to side; every tug knocks it
    // v11 owner9 march:
    const lk = o.look ? charOf(rig, o.look) : [0.9 * wob(1.7) * life, 0.9, 1.4]; rig.lookAt(_v.set(lk[0], lk[1], lk[2]), { weight: clamp(0.25 + 0.75 * hu - 0.3 * bump) * (1 - lp), neckShare: 0.5, limitYaw: 70, limitUp: 60, limitDown: 60 });
    // (and from side to side: the helmet's dark band comes round to one side, then the other)
    { const turn = (o.headTurn ?? 0) * DEG; if (turn) { b.Neck.quaternion.multiply(_q.setFromAxisAngle(_w.set(0, 1, 0), turn * 0.45)); b.Head.quaternion.multiply(_q.setFromAxisAngle(_w.set(0, 1, 0), turn * 0.55)); } }
    return { rho, yaw: yawW, ankles, poles, lift }; }
  // a, c: hung from its two upper arms. The shoulders between the two hands; the pelvis behind and below them; the legs after it
  const face = o.v === 'a' ? -1 : 1, yaw = Math.atan2(face * e[0], face * e[1]), sh = [C[0], C[1] + 0.12 * s, C[2]], hipW = [sh[0] - e[0] * D.hang * s, sh[1] - (0.40 * s * Math.cos(Math.abs(D.pitch) * DEG) + D.drop * s * 0), sh[2] - e[1] * D.hang * s];
  // (the trunk is 0.40 long from the hip joints' line to the shoulders' and leans D.pitch: the pelvis hangs where that puts it)
  const lean = Math.abs(D.pitch) * DEG, hx = 0.40 * s * Math.sin(lean), hyy = sh[1] - 0.40 * s * Math.cos(lean) - 0.0 * s; hipW[0] = sh[0] - e[0] * hx; hipW[2] = sh[2] - e[1] * hx; hipW[1] = hyy;
  root.position.set(hipW[0], 0, hipW[2]); root.rotation.set(0, yaw, 0); root.updateMatrixWorld(true);
  rig.apply({ hips: { pos: [0, hipW[1] / s + 0.0, 0], pitch: D.pitch, yaw: 3 * jerk, roll: 4 * jerk + 2 * life * wob(2.9) }, spine: { pitch: D.spine, yaw: 5 * life * wob(2.1), side: -3 * jerk }, clavL: { fwd: 0, up: 22 }, clavR: { fwd: 0, up: 22 }, handL: HAND.relaxed, handR: HAND.relaxed });
  // the arms: the upper arm to the hand that has it, the forearm hanging from the elbow
  { const arms = {}; for (const [k, S, H, sg] of [['L', 'Left', o.HL, 1], ['R', 'Right', o.HR, -1]]) { const shj = rig.worldPos(S + 'Arm', _v).toArray(), u = nrm3(sub3(H, shj)), elb = add3(shj, mul3(u, 0.2784 * s)), wr = add3(elb, [-e[0] * 0.06 * s, -0.275 * s, -e[1] * 0.06 * s]);
      arms['arm' + k] = { target: charOf(rig, wr), point: 'wrist', quat: handQuat(k, [0, -1, face * -0.2], [-sg, 0, 0]), pole: charDir(rig, [u[0], u[1] + 0.4, u[2]]), twist: 0.85, hang: 0 }; } rig.apply(arms); }
  // the legs after it
  for (const [S, sg] of [['Left', 1], ['Right', -1]]) { const side = [Math.cos(yaw) * sg, 0, -Math.sin(yaw) * sg], hip = rig.worldPos(S + 'UpLeg', _v).toArray(), kick = life * Math.max(0, wob(4.1, sg * 2)) * (o.v === 'a' ? 0.12 : 0.05);
    if (o.v === 'a') { const d = D.heel * s, heel = [hip[0] - e[0] * d + side[0] * 0.03 * s, 0, hip[2] - e[1] * d + side[2] * 0.03 * s], th = D.toe * DEG, ank = [heel[0] - e[0] * (0.0506 * Math.cos(th) - 0.0876 * Math.sin(th)) * s * 0 + e[0] * 0.0 , (0.0876 * Math.cos(th) + 0.0506 * Math.sin(th) - 0.0245) * s + kick * s, heel[2]];
      rig.ikLeg(S[0], V3(ank[0], ank[1], ank[2]), V3(side[0] * 0.25, 1, side[2] * 0.25)); rig.setCQ(b[S + 'Foot'], _q.setFromEuler(new THREE.Euler(-th, sg * 0.25, 0, 'YXZ'))); b[S + 'ToeBase'].quaternion.identity(); }
    else { const d = D.toe * s, ank = [hip[0] - e[0] * d + side[0] * 0.02 * s, D.ankle * s + kick * s, hip[2] - e[1] * d + side[2] * 0.02 * s];
      rig.ikLeg(S[0], V3(ank[0], ank[1], ank[2]), V3(e[0] * 0.6 + side[0] * 0.15, -1, e[1] * 0.6 + side[2] * 0.15)); rig.setCQ(b[S + 'Foot'], _q.setFromEuler(new THREE.Euler(D.foot * DEG, sg * 0.2, 0, 'YXZ'))); b[S + 'ToeBase'].quaternion.identity(); } }
  const hu = clamp(o.headUp ?? 0.5), lk = o.look ? charOf(rig, o.look) : o.v === 'a' ? [0.5 * wob(1.9) * life, hipW[1] / s + 0.5 + 0.5 * hu, 2] : [0.4 * wob(1.6) * life, 0.2 + 0.5 * hu, 1.2];
  rig.lookAt(_v.set(lk[0], lk[1], lk[2]), { weight: 0.3 + 0.7 * hu, neckShare: 0.5, limitYaw: 75, limitUp: 55, limitDown: 60 });
  return { rho: [hipW[0], hipW[2]], yaw };
}
/** Where a guard that hauls carries what it has hold of: beside and behind its own hip on its inner side (R: its root { x, z, yaw }, sg: +1 its left hand, -1 its
 *  right; s its scale; lift: metres higher or lower). World. */
export function carryPoint(R, sg, s, o = {}) { const sn = Math.sin(R.yaw), cs = Math.cos(R.yaw), lat = (o.lat ?? 0.19) * s * sg, back = (o.back ?? 0.1) * s;
  return [R.x + cs * lat - sn * back, (o.y ?? 0.845) * s + (o.lift || 0), R.z - sn * lat - cs * back]; }

// ---- the one that is taken: torn out of its chair, flung down, on the floor, its legs taken --------------------------------------------------------------------
const key = (K, x) => { if (x <= K[0][0]) return K[0][1]; const n = K.length - 1; if (x >= K[n][0]) return K[n][1]; let i = 0; while (K[i + 1][0] < x) i++; const a = K[i], b = K[i + 1], u = sm((x - a[0]) / (b[0] - a[0])); return Array.isArray(a[1]) ? a[1].map((v, j) => lerp(v, b[1][j], u)) : lerp(a[1], b[1], u); };
/** How it goes (f: 0 = in its chair, 1 = on the floor on its back; metres at scale 1, degrees). It is LIFTED first (the hands that have it pull up and back), its
 *  trunk goes back, its knees come up under the desk; then it is thrown: it falls on its back, its legs after it. */
export const TEAR = {
  lift: [[0, 0], [0.2, 0.2], [0.42, 0.18], [0.72, -0.14], [0.9, -0.40], [1, -0.471]],      // the pelvis' height over its height in the chair (0.64): it ends at 0.169, on the floor
  pitch: [[0, 5], [0.16, -6], [0.3, -14], [0.5, -36], [0.74, -62], [0.92, -82], [1, -86]],
  spine: [[0, [5.6, 11.8, 10.8]], [0.28, [-4, -6, -2]], [1, [-3, -3, 2]]], twist: 18, roll: -9,
  // its ankles, in its own space (the floor point under its pelvis, the way the pelvis faces): its knees up; flung up as it goes back; still up as its back strikes
  leg: [[0.3, [0.12, 0.52, 0.30]], [0.6, [0.13, 0.78, 0.28]], [1, [0.13, 0.52, 0.40]]],
  // its wrists once they are torn from the desk's edge (release: from, to): thrown up before it; out to its sides on the floor as it lands
  // (heights over its pelvis: they reach for the desk they are torn from; where they strike the floor)
  release: [0.16, 0.3], arm: [[0.3, [0.2, 0.52, 0.62]], [0.62, [0.36, 0.42, 0.40]], [1, [0.5, 0.2, 0.0]]], armShift: -0.2, armEnd: [0.52, 0.085, -0.2],
};
/** On the floor (t: seconds since its back struck): the pelvis bounces once; it tries to come up on an elbow; its knees up, feet on the floor. */
export const DOWN = { hy: 0.169, pitch: -86, spine: [-3, -3, 2], rise: { pitch: 9, hy: 0.012, spine: [8, 14, 14], at: [0.14, 0.42] }, leg: [0.11, 0.0876, 0.50], legAt: 0.24, armUp: [-0.2, 0.55, 0.1], armDown: [0.32, 0.085, -0.36] };
/** d.own of the one that is taken, from the pull on: rig-level (the caller has posed it in its chair this instant and hands over what that pose has).
 *  o: { s, P, R: comingplan taken(P), G: story.js CM.guards, seat: { snap, hy, wL, wR, aL, aR }: the seated pose's snapshot, the height of its pelvis, its wrists and
 *  ankles in the world; carry: { A, B } where the two carry its legs (world); M: an object to keep scratch snapshots in; look: { a: [x,y,z] the first guard's head },
 *  v: the way it is hauled ('b'; 'a' and 'c' for the comparison), drag: for a and c { HL, HR }, catchR: { p, w } its right hand on a desk's leg, life }.
 *  Returns { ankles: [L, R] world, k }. */
export function poseTaken(rig, o) {
  const s = o.s || 1, P = o.P, R = o.R, G = o.G, b = rig.bones, M = o.M || (o.M = {}), root = rig.root, f = R.f, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const toW = c => { const sn = Math.sin(R.yaw), cs = Math.cos(R.yaw); return [R.x + (cs * c[0] + sn * c[2]) * s, c[1] * s, R.z + (-sn * c[0] + cs * c[2]) * s]; };
  root.position.set(R.x, 0, R.z); root.rotation.set(0, R.yaw, 0); root.updateMatrixWorld(true);
  const t = P - G.lower[1], down = R.phase !== 'torn', lookA = o.look && o.look.a ? charOf(rig, o.look.a) : [0.3, 1.4, 0.8];
  let ankT, wrT, poleA = [[1, -0.4, -0.3], [-1, -0.4, -0.3]], handQ = null;
  if (!down) {
    // ---- torn: lifted, back, thrown ----
    const hy = o.seat.hy / s + key(TEAR.lift, f), tw = TEAR.twist * Math.sin(Math.PI * Math.min(1, f / 0.7));
    rig.apply({ hips: { pos: [0, hy, 0], pitch: key(TEAR.pitch, f), yaw: 0.4 * tw, roll: TEAR.roll * Math.sin(Math.PI * f) }, spine: { pitch: key(TEAR.spine, f), yaw: 0.6 * tw, side: -6 * Math.sin(Math.PI * f) }, clavL: { fwd: 0, up: 16 * (1 - f) }, clavR: { fwd: 0, up: 6 }, handL: wrapHand(0.5 * (1 - sm((f - 0.2) / 0.2))), handR: wrapHand(0.5 * (1 - sm((f - 0.2) / 0.2))) });
    // (its head: left behind as the body is snatched back, chin down; then thrown back; up again as it lands)
    const hk = key([[0, [0, hy + 0.15, 0.7]], [0.3, [0, hy - 0.1, 0.8]], [0.7, [0.1, hy + 0.9, 0.25]], [1, [0, 0.7, 1.0]]], f); rig.lookAt(_v.set(hk[0], hk[1], hk[2]), { weight: 1, neckShare: 0.5, limitUp: 60, limitDown: 60 });
    if (f < 0.14 && o.seat.snap) { M.t = rig.snapshot(M.t || undefined); rig.mix(o.seat.snap, M.t, sm(f / 0.14)); }
    // (its legs: up under it and swept to its right, the side it came from: the one that has it stands on its left)
    const lk = key(TEAR.leg, f), wl = sm(f / 0.3), sh = -0.12 * Math.sin(Math.PI * clamp(f / 0.9)); ankT = [[lk[0] + sh, lk[1], lk[2]], [-lk[0] + sh, lk[1], lk[2]]].map((c, i) => mix3(i === 0 ? o.seat.aL : o.seat.aR, toW(c), wl));
    const hold = 1 - sm((f - TEAR.release[0]) / (TEAR.release[1] - TEAR.release[0])), ak = key(TEAR.arm, f), ae = sm((f - 0.66) / 0.34), ay = lerp(hy + ak[1], TEAR.armEnd[1], ae); wrT = [1, -1].map((sg, i) => mix3(toW([sg * lerp(ak[0], TEAR.armEnd[0], ae) + TEAR.armShift * (1 - ae), ay, lerp(ak[2], TEAR.armEnd[2], ae)]), i === 0 ? o.seat.wL : o.seat.wR, hold)); poleA = [[1, 0.5, -0.2], [-1, 0.5, -0.2]];
  } else {
    // ---- down: on its back; it bounces once; tries to come up; its knees up ----
    const D = DOWN, rise = sm((t - D.rise.at[0]) / (D.rise.at[1] - D.rise.at[0])) * (1 - 0.5 * R.k), bounce = t < 0.3 ? 0.03 * Math.exp(-t / 0.06) * Math.abs(Math.sin(t * 26)) : 0;
    rig.apply({ hips: { pos: [0, D.hy + D.rise.hy * rise + bounce, 0], pitch: D.pitch + D.rise.pitch * rise, yaw: 0, roll: -3 * rise }, spine: { pitch: D.spine.map((x, i) => x + D.rise.spine[i] * rise), yaw: -8 * rise, side: 0 }, clavL: { fwd: 0, up: 6 }, clavR: { fwd: 0, up: 6 }, handL: HAND.relaxed, handR: mixHand(HAND.flat, HAND.relaxed, 0.5) });
    rig.lookAt(_v.set(lookA[0], lookA[1], lookA[2]), { weight: 0.35 + 0.65 * sm(t / 0.2), neckShare: 0.5, limitUp: 60, limitDown: 60 });
    const l0 = key(TEAR.leg, 1), wl = sm(t / D.legAt), lg = [lerp(l0[0], D.leg[0], wl), lerp(l0[1], D.leg[1], wl) + 0.05 * Math.sin(Math.PI * wl), lerp(l0[2], D.leg[2], wl)]; ankT = [toW([lg[0], lg[1], lg[2]]), toW([-lg[0], lg[1], lg[2]])];
    const a0 = TEAR.armEnd, wa = sm((t - 0.1) / 0.3), aL = mix3([a0[0], a0[1], a0[2]], D.armDown, wa), aR = mix3([-a0[0], a0[1], a0[2]], D.armUp, wa); wrT = [toW(aL), toW(aR)]; poleA = [[1, 0.6, 0], [-1, lerp(0.5, -0.6, wa), -0.2]];
  }
  // ---- hauled: its legs go up to the two hands (each as that hand takes it), its pelvis comes off the floor, it comes round into line ----
  let k = R.k, armsDone = false, dr = null;
  if (R.phase === 'hauled' || (o.kick && (o.kick[0] > 0 || o.kick[1] > 0))) {
    const v = o.v || 'b', c = o.carry, HL = v === 'b' ? c.B : o.drag.HL, HR = v === 'b' ? c.A : o.drag.HR;
    if (k > 0) { M.a = rig.snapshot(M.a || undefined); const keep = { x: root.position.x, z: root.position.z, yaw: root.rotation.y };
      // v11 owner9 march:
      const r = poseDragged(rig, { v, HL, HR, e: o.e || [0, -1], s, t: P, jerk: o.jerk || 0, jolt: o.jolt || 0, life: o.life ?? 1, headUp: o.headUp ?? 0.6, headTurn: o.headTurn || 0, look: o.lookDrag, reach: o.reach, back: v === 'b' ? R.back : undefined, tug: o.tug, taut: o.taut, loose: o.loose, grab: o.grab, speed: o.speed, limp: o.limp }); M.b = rig.snapshot(M.b || undefined);
      // (its wrists go over from where they were on the floor to where the haul has them: they jumped there in one frame as the lift ended)
      if (v === 'b' && k < 1 && wrT) { const dw = [rig.worldPos('LeftHand', _v).toArray(), rig.worldPos('RightHand', _v).toArray()]; wrT = wrT.map((w, i) => { const q = mix3(w, dw[i], sm(k)); q[1] = Math.max(q[1], 0.088 * s); return q; }); poleA = poleA.map((q, i) => mix3(q, i === 0 ? [1, 0.45, 0.1] : [-0.75, 0.85, 0], sm(Math.min(1, 2.5 * k)))); }
      // v11 march r2: (as it is lifted into the haul the body goes from where it lay to where the haul has it: the place too, and its height over the floor)
      if (k < 1) { rig.mix(M.a, M.b, k); const q = sm(k); if (v === 'b') root.position.set(lerp(R.x, r.rho[0], q), (r.lift || 0) * q, lerp(R.z, r.rho[1], q)); else root.position.set(R.x, 0, R.z); root.rotation.set(0, lerp(R.yaw, r.yaw, v === 'b' ? q : 0), 0); root.updateMatrixWorld(true); } else armsDone = true;
      if (v !== 'b') return { ankles: null, k }; dr = r; }
    // (b: each ankle where its hand has it, from where it was. v11 march r2: once it is hauled, where poseDragged solved the leg: a held shin, a bent knee)
    const kick = o.kick || [k, k]; if (dr && k >= 1) return { ankles: dr.ankles, k };
    ankT = ankT.map((a, i) => { const H = i === 0 ? HL : HR, hip = rig.worldPos((i === 0 ? 'Left' : 'Right') + 'UpLeg', _v).toArray(), u = nrm3(sub3(H, hip)), held = dr ? mix3(add3(H, mul3(u, (1 - SHIN_AT) * 0.4453 * s)), dr.ankles[i], sm(k)) : add3(H, mul3(u, (1 - SHIN_AT) * 0.4453 * s)); return mix3(a, held, sm(kick[i])); });
    if (armsDone) wrT = null;
  }
  // ---- its legs and its arms where this instant has them ----
  const yawW = root.rotation.y; ankT.forEach((a, i) => { const S = i === 0 ? 'Left' : 'Right', sg = i === 0 ? 1 : -1, side = [Math.cos(yawW) * sg, 0, -Math.sin(yawW) * sg], fw = [Math.sin(yawW), 0, Math.cos(yawW)];
    // v11 march r2: (the knee goes over to where the haul has it as the leg is taken)
    const pl0 = [side[0] * 0.05 + fw[0] * 0.3, 1, side[2] * 0.05 + fw[2] * 0.3], pl = dr ? mix3(pl0, dr.poles[i], sm(k) * sm((o.kick || [k, k])[i])) : pl0;
    rig.ikLeg(S[0], V3(a[0], a[1], a[2]), V3(pl[0], pl[1], pl[2])); b[S + 'Foot'].quaternion.setFromAxisAngle(_w.set(1, 0, 0), (down ? 6 + 46 * sm((o.kick || [0, 0])[i]) : 14) * DEG); b[S + 'ToeBase'].quaternion.identity(); });
  if (wrT) { const arms = {}; wrT.forEach((w, i) => { const kk = i === 0 ? 'L' : 'R', sg = i === 0 ? 1 : -1; arms['arm' + kk] = { target: charOf(rig, w), point: 'wrist', quat: handQuat(kk, down ? [sg * 0.3, 0.1, -1] : [0, 0.3, 1], down ? [0, i === 0 ? -1 : 0.3, i === 0 ? 0 : 1] : [0, -1, 0.3]), pole: poleA[i], twist: 0.85, hang: 0 }; }); rig.apply(arms); }
  return { ankles: ankT, k };
}
