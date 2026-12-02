// end5/kit.js (v11 end5, the architect): THE SHARED KIT OF THE RE-MADE BRIDGE SCENE. Bodies that have weight. Read lab/v11/end5/ARCH.md (the motion law) first.
// Everything here is a pure function of what it is given (no state between frames: the film is posed at any time, in any order).
//   mass      bodyPoints(rig) -> point masses of the sixteen segments;  comOf(pts);  inertiaAbout(pts, c, axis);  angMom(ptsA, ptsB, dt)
//   feet      makePlants({ L: [stance..], R: [..] }) -> at(foot, t): a foot that bears weight is ONE world point (no slide by construction);  placeLegs(rig, s, O, fl, fr, yaw)
//   running   makeRun({...}) -> stances with a flight phase, the pelvis' bounce (a parabola in flight, a spring in stance), lean
//   falling   makeTip({...}) (a body going over about the edge it stands on);  makeFlight({...}) (a body in the air: its centre of mass on a parabola, its turning from
//             a CONSTANT angular momentum: when it folds it turns faster, when it opens it turns slower)
//   arms      reachArm(rig, side, target, o): the shoulder girdle goes with the hand, the elbow never locks and never points where an elbow cannot;  aimHand(...)
//   contact   makePin(heldRig, bone, {u, ang}) -> a point ON another body that moves with that body;  grip(holderRig, side, pin, o): a hand that closes there and stays
//   timing    act(u, {ant, over}) (anticipation, action, follow-through);  turnChain(t, t0, dur) (eyes, then head, then chest, then hips)
// Lengths are metres, world space unless a remark says "deck" (the shaft's own metres: world minus O). Sides are the FIGURE's own: 'L' is its left hand.
import * as THREE from 'three';
import { solveLegs, FOOT } from '/src/film/gait.js';

export const G = 9.81, DEG = Math.PI / 180;
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, sm5 = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const SIDE = { L: 'Left', R: 'Right' };

// ---- mass ---------------------------------------------------------------------------------------------------------------------------------------------------
/** The body's segments: [name, bone at one end, bone at the other, share of the body's mass, where along it the segment's own centre of mass lies].
 *  (Shares after Dempster / Winter; a segment is a thin rod: two half masses at +-len / (2 sqrt 3) about its centre have the rod's own moment of inertia.) */
export const SEGMENTS = [['pelvis', 'Hips', 'Spine', 0.142, 0.1], ['abdomen', 'Spine', 'Spine2', 0.139, 0.5], ['thorax', 'Spine2', 'Neck', 0.216, 0.45], ['head', 'Neck', 'HeadTop_End', 0.081, 0.55],
  ...['Left', 'Right'].flatMap(S => [['uarm' + S[0], S + 'Arm', S + 'ForeArm', 0.028, 0.436], ['farm' + S[0], S + 'ForeArm', S + 'Hand', 0.016, 0.43], ['hand' + S[0], S + 'Hand', S + 'HandMiddle1', 0.006, 0.9],
    ['thigh' + S[0], S + 'UpLeg', S + 'Leg', 0.1, 0.433], ['shank' + S[0], S + 'Leg', S + 'Foot', 0.0465, 0.433], ['foot' + S[0], S + 'Foot', S + 'ToeBase', 0.0145, 0.5]])];
const R3 = 1 / (2 * Math.sqrt(3)), _a = V(), _b = V();
/** The body as 32 point masses (world): Float64Array [x, y, z, m] x 32 (SEGMENTS.length * 8 numbers); the masses add up to 1. Call after the rig is posed. */
export function bodyPoints(rig, out = new Float64Array(SEGMENTS.length * 8)) { rig.root.updateMatrixWorld(true); let i = 0;
  for (const [, a, b, m, c] of SEGMENTS) { rig.worldPos(a, _a); rig.worldPos(b, _b); const dx = _b.x - _a.x, dy = _b.y - _a.y, dz = _b.z - _a.z;
    for (const k of [c - R3, c + R3]) { out[i++] = _a.x + dx * k; out[i++] = _a.y + dy * k; out[i++] = _a.z + dz * k; out[i++] = m / 2; } }
  return out; }
export function comOf(pts, out = V()) { let x = 0, y = 0, z = 0, m = 0; for (let i = 0; i < pts.length; i += 4) { const w = pts[i + 3]; x += pts[i] * w; y += pts[i + 1] * w; z += pts[i + 2] * w; m += w; } return out.set(x / m, y / m, z / m); }
/** The moment of inertia (per unit of body mass, m^2) about the line through c along the unit vector `axis`. */
export function inertiaAbout(pts, c, axis) { let I = 0; for (let i = 0; i < pts.length; i += 4) { const rx = pts[i] - c.x, ry = pts[i + 1] - c.y, rz = pts[i + 2] - c.z, al = rx * axis.x + ry * axis.y + rz * axis.z; I += pts[i + 3] * (rx * rx + ry * ry + rz * rz - al * al); } return I; }
/** The angular momentum about the centre of mass (per unit of body mass, m^2/s) from the body's points at two instants dt apart (central: give t - h and t + h, dt = 2h). */
export function angMom(pA, pB, dt, out = V()) { const cA = comOf(pA, _a), cB = comOf(pB, _b); let Lx = 0, Ly = 0, Lz = 0;
  for (let i = 0; i < pA.length; i += 4) { const m = pA[i + 3], rx = (pA[i] + pB[i]) / 2 - (cA.x + cB.x) / 2, ry = (pA[i + 1] + pB[i + 1]) / 2 - (cA.y + cB.y) / 2, rz = (pA[i + 2] + pB[i + 2]) / 2 - (cA.z + cB.z) / 2,
      vx = (pB[i] - pA[i] - cB.x + cA.x) / dt, vy = (pB[i + 1] - pA[i + 1] - cB.y + cA.y) / dt, vz = (pB[i + 2] - pA[i + 2] - cB.z + cA.z) / dt;
    Lx += m * (ry * vz - rz * vy); Ly += m * (rz * vx - rx * vz); Lz += m * (rx * vy - ry * vx); }
  return out.set(Lx, Ly, Lz); }
/** The rig's centre of mass now (world). */
export const comRig = (rig, out = V()) => comOf(bodyPoints(rig), out);
/** Move the rig's ROOT so that its centre of mass is at `c` (world). The pose and the root's turning are kept. */
export function putCom(rig, c) { const now = comRig(rig, _a); rig.root.position.x += c.x - now.x; rig.root.position.y += c.y - now.y; rig.root.position.z += c.z - now.z; rig.root.updateMatrixWorld(true); return rig; }

// ---- feet ---------------------------------------------------------------------------------------------------------------------------------------------------
/** Where the ankle is against the floor point under a flat foot's ankle when the foot is pitched about its ball (toes down, deg > 0) or its heel (deg < 0): [forward, up], metres at a size of 1. */
export function pitched(deg) { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG); return deg >= 0 ? [FOOT.ballFwd * (1 - c) + FOOT.ballDown * s, FOOT.ballDown * (c - 1) + FOOT.ballFwd * s] : [-FOOT.heelBack * (1 - c) + FOOT.ankle * s, FOOT.ankle * (c - 1) - FOOT.heelBack * s]; }
/** FEET FROM STANCES. `stances` = { L: [{ t0, t1, x, z, yaw, off?, on? }, ...], R: [...] } in time order (deck metres; yaw: the way the toes point, three.js: (sin, cos)).
 *  From t0 to t1 the foot STANDS at (x, z): the point under its ankle does not move at all. In the last `off` seconds (default 0.1) its heel rises about the ball
 *  (to `offDeg`, default 38: the ball stays where it is); in the first `on` seconds (default 0.05) it comes down from `onDeg` (default -8: heel first; give +10 for a
 *  forefoot landing at a run). Between two stances it SWINGS: along the line between them (quintic: it leaves and arrives with no speed over the ground), up by
 *  `lift` (m, default 0.09 x the distance + 0.05; it is 2 cm clear of the deck within a twelfth of the swing at either end; `swing: 3` on the stance it goes TO = a
 *  gentler start and end over the ground, for a run) with the heel kicked up behind (`kick` deg, default 30 + 25 x distance).
 *  Before its first stance a foot stands at its first stance: begin the lists early enough.
 *  -> at(foot, t) = { p: [x, z], yaw, pitch, up, fwd, toe, sup (1 standing .. 0 in the air), k (index of the stance it is in or going to), u (0..1 of a swing) }: what gait.solveLegs takes. */
export function makePlants(stances, o = {}) { const s = o.s ?? 1;
  const std = (st, t) => { const off = st.off ?? 0.1, on = st.on ?? 0.05, offDeg = st.offDeg ?? 38, onDeg = st.onDeg ?? -8; let pitch = 0;
    if (t > st.t1 - off && st.t1 < 1e8) pitch = offDeg * sm5((t - (st.t1 - off)) / off); else if (t < st.t0 + on && st.t0 > -1e8) pitch = onDeg * (1 - sm((t - st.t0) / on));
    const [fwd, up] = pitched(pitch); return { p: [st.x, st.z], yaw: st.yaw, pitch, up: up * s, fwd: fwd * s, toe: pitch > 0 ? pitch * 0.9 : 0, sup: 1 }; };
  const at = (foot, t) => { const L = stances[foot]; let k = 0; while (k < L.length - 1 && t >= L[k + 1].t0) k++; const a = L[k];
    if (t <= a.t1 || k === L.length - 1) return { ...std(a, clamp(t, a.t0, Math.max(a.t0, a.t1))), k, u: 0 };
    const b = L[k + 1], u = clamp((t - a.t1) / Math.max(1e-6, b.t0 - a.t1)), A = std(a, a.t1), B = std(b, b.t0), h = b.swing === 3 ? sm(u) : sm5(u), d = Math.hypot(b.x - a.x, b.z - a.z);
    const lift = (b.lift ?? (0.05 + 0.09 * d)) * s, kick = b.kick ?? (30 + 25 * Math.min(1.4, d)), bell = Math.sin(Math.PI * u) ** 2, early = Math.sin(Math.PI * Math.min(1, u * 1.6)) ** 2;
    let dy = b.yaw - a.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    const pitch = lerp(A.pitch, B.pitch, sm(u)) + kick * early * (1 - u), pa = [a.x + Math.sin(a.yaw) * A.fwd, a.z + Math.cos(a.yaw) * A.fwd], pb = [b.x + Math.sin(b.yaw) * B.fwd, b.z + Math.cos(b.yaw) * B.fwd];
    // (the ankle itself travels from where the heel-off left it to where the landing wants it: no jump at either end)
    return { p: [lerp(pa[0], pb[0], h), lerp(pa[1], pb[1], h)], yaw: a.yaw + dy * sm(u), pitch, up: lerp(A.up, B.up, h) + lift * bell + 0.02 * s * sm(u / 0.08) * sm((1 - u) / 0.08), fwd: 0, toe: 0, sup: 0, k: k + 1, u }; };
  return { at, stances }; }
/** Place both legs (the trunk and the pelvis are posed already). fl, fr: makePlants(...).at('L' | 'R', t), deck metres; O: the shaft's origin; yaw: the pelvis' heading.
 *  The pelvis is lowered if a leg would be overstretched. o.poleY: how far up the knees are aimed (gait.solveLegs). -> { drop, reachL, reachR } */
export function placeLegs(rig, s, O, fl, fr, yaw, o = {}) { const w = f => ({ ...f, p: [f.p[0] + O[0], f.p[1] + O[2]], up: f.up + O[1] }); rig.root.updateMatrixWorld(true); const r = solveLegs(rig, s, w(fl), w(fr), yaw, o); rig.root.updateMatrixWorld(true); return r; }

// ---- running ------------------------------------------------------------------------------------------------------------------------------------------------
/** A RUN in a straight line, at a steady speed, that ENDS with a given foot coming down at a given instant (so that what follows can be written from that footfall).
 *  o: from [x, z] deck metres (where the pelvis is at t1), dir yaw (the way she runs), v (m/s), s (her size), t1 (the instant of the LAST footfall of the run),
 *     last ('L' | 'R': which foot that is), n (how many footfalls before it), Ts (s from footfall to footfall: default from v: 0.40 - 0.02 v), tc (s a foot is on the
 *     deck: default 0.62 Ts: the rest is FLIGHT, nobody on the ground), half (m: half the width between the two lines of footfalls, default 0.045 s), yTO (m: the
 *     pelvis' height at take-off, default 0.94 x its standing height), over (0.38: how far through a stance the pelvis is over the foot: it lands a little ahead
 *     of the body and leaves well behind it, on its toes).
 *  -> { stances: { L, R } for makePlants (forefoot landings, a high heel behind), root(t) -> { x, z, y (the pelvis' height), vy, air (true in flight), ph (0..1 through
 *       the stride: 0 = the last foot's touch-down), lean (deg: the trunk is forward of upright) }, Ts, tc, tf, falls: [{ t, foot, x, z }] }
 *  THE BOUNCE IS PHYSICS: in flight the pelvis is on a parabola (g); in stance it goes down and up again like a mass on a spring, leaving with the speed the next
 *  flight needs: depth = g tf tc / (2 pi). Feet stand under the body's path (the body passes OVER the foot: no sliding by construction). */
export function makeRun(o) { const s = o.s ?? 1, v = o.v, Ts = o.Ts ?? (0.4 - 0.02 * v), tc = o.tc ?? 0.62 * Ts, tf = Ts - tc, n = o.n ?? 8, half = (o.half ?? 0.045) * s, sn = Math.sin(o.dir), cs = Math.cos(o.dir);
  const over = o.over ?? 0.38, yTO = o.yTO ?? 0.94 * 1.0399 * s, depth = G * tf * tc / (2 * Math.PI), SG = { L: 1, R: -1 }, stances = { L: [], R: [] }, falls = [];
  const along = t => (t - o.t1 - tc * over) * v, at = t => [o.from[0] + sn * along(t), o.from[1] + cs * along(t)];      // (`over` of the way through the last stance the pelvis is over `from`)
  for (let k = n; k >= 0; k--) { const t0 = o.t1 - k * Ts, foot = (k % 2 === 0) === (o.last === 'L') ? 'L' : 'R', p = at(t0 + tc * over), x = p[0] + cs * SG[foot] * half, z = p[1] - sn * SG[foot] * half;
    stances[foot].push({ t0, t1: t0 + tc, x, z, yaw: o.dir, on: 0.04, onDeg: 10, off: tc * 0.55, offDeg: 52, lift: 0.3, kick: 62, swing: 3 }); falls.push({ t: t0, foot, x, z }); }
  const root = t => { const q = ((t - o.t1) % Ts + Ts) % Ts, p = at(t); let y, vy, air = false;
    if (q < tc) { y = yTO - depth * Math.sin(Math.PI * q / tc); vy = -depth * Math.PI / tc * Math.cos(Math.PI * q / tc); } else { const u = q - tc; y = yTO + G * tf / 2 * u - G * u * u / 2; vy = G * tf / 2 - G * u; air = true; }
    return { x: p[0], z: p[1], y, vy, air, ph: (((t - o.t1) / (2 * Ts)) % 1 + 1) % 1, lean: 4 + 2.2 * v }; };
  return { stances, root, Ts, tc, tf, depth, falls, v }; }

// ---- falling ------------------------------------------------------------------------------------------------------------------------------------------------
/** A BODY GOING OVER about the edge it stands on (an inverted pendulum: nobody pushes it). o: th0 (rad from upright at t = 0), w0 (rad/s), r (m from the pivot to
 *  the centre of mass), k2 (the body's own radius of gyration squared about its centre, m^2: about 0.09 x height^2 for a body held straight), g.
 *  -> at(t) -> { th, w } (integrated once, 1/480 s);  tAt(th) -> the instant it reaches an angle. It goes slowly for a long time and then fast: THAT is what a fall looks like. */
export function makeTip(o) { const g = o.g ?? G, r = o.r, k2 = o.k2 ?? 0.09 * (2 * r) * (2 * r), a = g * r / (r * r + k2), h = 1 / 480, T = [[o.th0 ?? 0.02, o.w0 ?? 0]];
  for (let i = 1; i < 480 * (o.max ?? 6); i++) { let [th, w] = T[i - 1]; const w2 = w + a * Math.sin(th) * h; th += (w + w2) / 2 * h; T.push([th, w2]); if (th > Math.PI * 0.75) break; }
  const at = t => { const x = clamp(t / h, 0, T.length - 1.001), i = Math.floor(x), f = x - i; return { th: lerp(T[i][0], T[i + 1][0], f), w: lerp(T[i][1], T[i + 1][1], f) }; };
  const tAt = th => { for (let i = 1; i < T.length; i++) if (T[i][0] >= th) return (i - 1 + (th - T[i - 1][0]) / Math.max(1e-9, T[i][0] - T[i - 1][0])) * h; return (T.length - 1) * h; };
  return { at, tAt, alpha: a }; }
/** A BODY IN THE AIR. o: rig; shape(t): poses the rig's JOINTS at flight time t (seconds after release; it must not touch rig.root);
 *     q0 (the root's quaternion at release), com0 [x, y, z] and v0 [x, y, z] (world, m and m/s: the centre of mass at release), axis [x, y, z] (world: what it turns
 *     about) and w0 (rad/s about it at release), t1 (how long it is followed, s), g.
 *  -> place(t): poses the rig at flight time t: the centre of mass is ON the parabola, and the body has turned by the integral of L / I(t): its angular momentum L is
 *     the one it left with, for ever; I(t) is what the shape of the instant gives. So if he draws his arms in he turns faster, and nothing else can turn him.
 *     theta(t), com(t) -> Vector3, omega(t), L, I(t).
 *  (What his limbs take as they move, about `axis`, the whole body gives back: the sum stays L. About the other two axes nothing is given back: keep limbs slow there.) */
export function makeFlight(o) { const { rig, shape } = o, g = o.g ?? G, h = 1 / 240, t1 = o.t1 ?? 4, axis = V().fromArray(o.axis).normalize(), q0 = o.q0.clone(), n = Math.ceil(t1 / h) + 2, I = new Float64Array(n), TH = new Float64Array(n);
  const keepP = rig.root.position.clone(), keepQ = rig.root.quaternion.clone(), pts = new Float64Array(SEGMENTS.length * 8), c = V();
  const Iat = t => { shape(t); rig.root.quaternion.copy(q0); rig.root.updateMatrixWorld(true); bodyPoints(rig, pts); comOf(pts, c); return inertiaAbout(pts, c, axis); };
  // (the limbs' own angular momentum as the shape changes, seen with the trunk held still: what the limbs take, the whole body gives back, so that the SUM stays L)
  const PT = [], HR = new Float64Array(n), W = new Float64Array(n), _L = V(); for (let i = 0; i < n; i++) { I[i] = Iat(i * h); PT.push(pts.slice()); }
  for (let i = 0; i < n; i++) { const a = PT[Math.max(0, i - 1)], b = PT[Math.min(n - 1, i + 1)], dt = (Math.min(n - 1, i + 1) - Math.max(0, i - 1)) * h; HR[i] = angMom(a, b, dt, _L).dot(axis); }
  const L = I[0] * o.w0 + HR[0]; for (let i = 0; i < n; i++) W[i] = (L - HR[i]) / I[i]; for (let i = 1; i < n; i++) TH[i] = TH[i - 1] + h * (W[i - 1] + W[i]) / 2;
  rig.root.position.copy(keepP); rig.root.quaternion.copy(keepQ);
  const rd = (A, t) => { const x = clamp(t / h, 0, n - 1.001), i = Math.floor(x), f = x - i; return lerp(A[i], A[i + 1], f); }, _q = Q(), _c = V();
  const com = (t, out = V()) => out.set(o.com0[0] + o.v0[0] * t, o.com0[1] + o.v0[1] * t - g * t * t / 2, o.com0[2] + o.v0[2] * t);
  const place = t => { shape(t); rig.root.quaternion.copy(_q.setFromAxisAngle(axis, rd(TH, t))).multiply(q0); rig.root.updateMatrixWorld(true); putCom(rig, com(t, _c)); return rig; };
  return { place, com, theta: t => rd(TH, t), omega: t => rd(W, t), I: t => rd(I, t), L }; }

// ---- arms ---------------------------------------------------------------------------------------------------------------------------------------------------
const _s = V(), _c0 = V(), _d = V(), _t = V(), _p = V(), _q1 = Q(), _q2 = Q(), _q3 = Q(), _ax = V();
/** The chest's own axes in the world: { side (towards the figure's LEFT), up, fwd }. */
export function chestFrame(rig) { const q = rig.worldQuat('Spine2', Q()); return { side: V().set(1, 0, 0).applyQuaternion(q), up: V().set(0, 1, 0).applyQuaternion(q), fwd: V().set(0, 0, 1).applyQuaternion(q) }; }
/** The whole arm's length, shoulder joint to wrist, at this rig's size. */
export const armLen = rig => { const b = rig.bones, s = rig.root.scale.x * rig.unit; return (b.LeftForeArm.position.length() + b.LeftHand.position.length()) * s; };
/** A HAND GOES TO A PLACE, and the arm behaves like an arm. target: where the WRIST is wanted (world Vector3). The trunk is posed already.
 *    1. the shoulder girdle goes with it: from `carry0` (0.72) of the arm's length on, the collar bone swings towards the target, up to `clavMax` degrees (24):
 *       a reach comes from the shoulder, and the builder leans and turns the trunk for what is further (the returned `short` says how much is missing);
 *    2. the elbow never locks: the wrist is never further from the shoulder than `maxExt` (0.985: about 160 degrees at the elbow) of the arm's length;
 *    3. the elbow never points where an elbow cannot: `pole` (world direction the elbow is to point; default: down, back and outwards) is brought inside what the
 *       shoulder allows (never across the body's middle by more than a little, never forward of the chest, never above the shoulder on the inside).
 *  o.clav = false leaves the collar bone as the builder posed it. -> { ext (0..1 of full length), elbow (deg, 180 = straight), clav (deg it swung), short (m the
 *  target was out of reach), pole (the one used, world) } */
export function reachArm(rig, side, target, o = {}) { const S = SIDE[side], sg = side === 'L' ? 1 : -1, b = rig.bones, clavB = b[S + 'Shoulder'], len = armLen(rig), maxExt = o.maxExt ?? 0.985; let clav = 0;
  if (o.clav !== false) { clavB.quaternion.copy(rig.rest.get(clavB).q); rig.root.updateMatrixWorld(true);
    rig.worldPos(S + 'Arm', _s); rig.worldPos(S + 'Shoulder', _c0); _d.copy(target).sub(_s); const dist = _d.length(), need = sm((dist / len - (o.carry0 ?? 0.72)) / 0.3);
    if (need > 1e-4 && dist > 1e-6) { const arm = _t.copy(_s).sub(_c0), to = _p.copy(arm).addScaledVector(_d.normalize(), arm.length() * 0.9 * need).normalize(); arm.normalize();
      let ang = Math.acos(clamp(arm.dot(to), -1, 1)); const max = (o.clavMax ?? 24) * DEG * need; if (ang > max) ang = max; _ax.crossVectors(arm, to);
      if (_ax.lengthSq() > 1e-12 && ang > 1e-5) { _q1.setFromAxisAngle(_ax.normalize(), ang); const wq = rig.worldQuat(S + 'Shoulder', _q2), pq = rig.worldQuat('Spine2', _q3); clavB.quaternion.copy(pq.invert()).multiply(_q1.multiply(wq)); rig.root.updateMatrixWorld(true); clav = ang / DEG; } } }
  rig.worldPos(S + 'Arm', _s); _d.copy(target).sub(_s); const dist = _d.length(), reachMax = len * maxExt, short = Math.max(0, dist - reachMax), wrist = _t.copy(target); if (short > 0) wrist.copy(_s).addScaledVector(_d, reachMax / dist);
  // the elbow's side, in the chest's own axes: x = outwards (away from the body's middle), y = up, z = forward
  const F = chestFrame(rig), pole = o.pole ? V().copy(o.pole).normalize() : V().addScaledVector(F.side, 0.6 * sg).addScaledVector(F.up, -0.6).addScaledVector(F.fwd, -0.5).normalize();
  let px = pole.dot(F.side) * sg, py = pole.dot(F.up), pz = pole.dot(F.fwd); if (px < -0.25) px = -0.25; if (pz > 0.3) pz = 0.3; if (py > 0.35 && px < 0.2) px = 0.2; if (py > 0.8) py = 0.8;
  pole.set(0, 0, 0).addScaledVector(F.side, px * sg).addScaledVector(F.up, py).addScaledVector(F.fwd, pz).normalize();
  rig.ikArm(side, wrist, pole); rig.root.updateMatrixWorld(true);
  const ext = Math.min(dist, reachMax) / len, a = b[S + 'ForeArm'].position.length(), c = b[S + 'Hand'].position.length(), dd = Math.min(dist, reachMax) / (rig.root.scale.x * rig.unit);
  return { ext, elbow: Math.acos(clamp((a * a + c * c - dd * dd) / (2 * a * c), -1, 1)) / DEG, clav, short, pole }; }
/** Turn the HAND (after reachArm): its fingers along `fingers`, the back of the hand towards `back` (world directions); the wrist is not bent further than `max` degrees (65)
 *  from the forearm's own line: what is over is left undone (the forearm must be brought round instead). -> degrees the wrist is bent. */
export function aimHand(rig, side, fingers, back, o = {}) { const S = SIDE[side], sg = side === 'L' ? 1 : -1, b = rig.bones, hand = b[S + 'Hand'], rest = rig.rest.get(hand).q;
  const x = V().copy(fingers).normalize().multiplyScalar(sg), y = V().copy(back).addScaledVector(x, -back.dot(x)).normalize(), wq = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)));
  const local = rig.worldQuat(S + 'ForeArm', _q2).invert().multiply(wq), ang = 2 * Math.acos(clamp(Math.abs(local.dot(rest)), 0, 1)) / DEG, max = o.max ?? 65;
  hand.quaternion.copy(ang > max ? _q3.copy(rest).slerp(local, max / ang) : local); rig.root.updateMatrixWorld(true); return Math.min(ang, max); }

// ---- contact ------------------------------------------------------------------------------------------------------------------------------------------------
/** The radius of a limb's shell at a size of 1 (m): where a palm lies when it holds it. */
export const LIMB_R = { Arm: 0.047, ForeArm: 0.04, Shoulder: 0.06, UpLeg: 0.075, Leg: 0.055 };
/** A PLACE ON ANOTHER BODY: on the bone `bone` of `held` (e.g. 'LeftArm': the upper arm, from the shoulder joint to the elbow), `u` of the way along it (0..1),
 *  at the angle `ang` (degrees) round it (0 = the limb's OUTER side: the deltoid's side of an upper arm, 90 = its front, -90 = its back, 180 = the side against the body), on its surface (r: m at a size
 *  of 1; default LIMB_R). It is fixed IN THE LIMB'S OWN FRAME (limbFrame): wherever the held body goes the place goes too, so a hand that is put there every frame has closed and stays closed.
 *  -> at() = { p (the point on the surface, world), n (outwards from the limb, world, unit), axis (along the limb, towards its far end, world, unit) } */
export function makePin(held, bone, o = {}) { const u = o.u ?? 0.5, ang = (o.ang ?? 0) * DEG, part = bone.replace(/^(Left|Right)/, ''), r = o.r ?? LIMB_R[part] ?? 0.05;
  return { held, bone, u, at() { const Fm = limbFrame(held, bone), n = V().addScaledVector(Fm.e0, Math.cos(ang)).addScaledVector(Fm.e1, Math.sin(ang)).normalize(); return { p: V().copy(Fm.A).lerp(Fm.B, u).addScaledVector(n, r * held.root.scale.x), n, axis: Fm.axis }; } }; }
/** A limb's own frame, free of the twist the arm solver happens to give the bone: A, B (its two joints, world), axis (A to B), e0 (across it, AWAY from the body's
 *  middle: from the chest for an arm, from the pelvis for a leg), e1 (across both, towards the figure's FRONT). The measure tool reads a pin's drift in this frame. */
export function limbFrame(rig, bone) { const S = /^Left/.test(bone) ? 'Left' : 'Right', part = bone.replace(/^(Left|Right)/, ''), next = { Arm: 'ForeArm', ForeArm: 'Hand', UpLeg: 'Leg', Leg: 'Foot', Shoulder: 'Arm' }[part], core = /Leg$/.test(part) ? 'Hips' : 'Spine2';
  rig.root.updateMatrixWorld(true); const A = rig.worldPos(bone, V()), B = rig.worldPos(S + next, V()), axis = V().copy(B).sub(A).normalize(), q = rig.worldQuat(core, Q()), C = rig.worldPos(core, V()), up = V().set(0, 1, 0).applyQuaternion(q), fwd = V().set(0, 0, 1).applyQuaternion(q);
  // away from the body's middle LINE (the spine), not from a point: so that it does not swing round as the arm is raised
  const mid = V().copy(A).lerp(B, 0.5).sub(C); mid.addScaledVector(up, -mid.dot(up)); let e0 = mid.addScaledVector(axis, -mid.dot(axis)); if (e0.lengthSq() < 1e-4) e0 = V().copy(up).addScaledVector(axis, -up.dot(axis)); e0.normalize();
  let e1 = V().copy(fwd).addScaledVector(axis, -fwd.dot(axis)).addScaledVector(e0, -fwd.dot(e0)); if (e1.lengthSq() < 1e-4) e1 = V().crossVectors(axis, e0); e1.normalize(); return { A, B, axis, e0, e1 }; }
/** A HAND CLOSES ON A PIN. The palm lies on the place, the fingers go round the limb (across it), the thumb's side towards `thumb` (+1: the limb's far end, -1: its near end).
 *  o.w (0..1): how far the hand has come from where the builder's own pose had the wrist (`from`: world Vector3) to the pin: w = 1 from the instant it has closed.
 *  o.pole: the holder's elbow (world direction). The holder's fingers are the builder's (rig.setHand): closed round a limb = HAND.fist mixed towards flat by about 0.45.
 *  -> { p (the palm's place), err (m the palm is short of it: the holder's body is too far: bring it nearer), ...reachArm's } */
export function grip(holder, side, pin, o = {}) { const P = pin.at(), s = holder.root.scale.x, sg = side === 'L' ? 1 : -1, thumb = o.thumb ?? 1;
  // the fingers point round the limb: across its axis and across the palm's normal; the back of the hand faces outwards (n)
  const fingers = V().crossVectors(P.n, P.axis).multiplyScalar(sg * thumb).normalize(), wristAt = V().copy(P.p).addScaledVector(P.n, 0.02 * s).addScaledVector(fingers, -0.085 * s);
  const w = o.w ?? 1, tgt = w >= 1 || !o.from ? wristAt : V().copy(o.from).lerp(wristAt, sm(w)), r = reachArm(holder, side, tgt, o); if (w > 0.5) aimHand(holder, side, fingers, P.n, { max: o.wristMax ?? 70 });
  const S = SIDE[side], got = holder.worldPos(S + 'Hand', V()); return { ...r, p: P.p, err: got.distanceTo(wristAt) }; }

// ---- timing -------------------------------------------------------------------------------------------------------------------------------------------------
/** AN ACTION: u 0..1 through it -> how far it has gone: first BACK by `ant` (the wind-up: it takes the first `antT` of the time), then fast through to 1 + `over`
 *  (the follow-through), then it settles on 1. Defaults: ant 0.14, antT 0.28, over 0.07, settle from 0.72. */
export function act(u, o = {}) { const ant = o.ant ?? 0.14, aT = o.antT ?? 0.28, over = o.over ?? 0.07, sT = o.settle ?? 0.72; u = clamp(u);
  if (u < aT) return -ant * sm5(u / aT);
  if (u < sT) { const x = (u - aT) / (sT - aT); return lerp(-ant, 1 + over, x * x * (3 - 2 * x)); }
  return 1 + over * (1 - sm((u - sT) / (1 - sT))); }
/** A TURN LED BY THE EYES: at time t of a turn that begins at t0 and takes `dur` seconds for the body -> { eyes, head, chest, hips } each 0..1: the eyes go first
 *  (done in a fifth of the time), the head after 0.06 x dur, the chest after 0.22, the hips after 0.34; each arrives in its own order. */
export function turnChain(t, t0, dur) { const u = (t - t0) / Math.max(1e-6, dur), part = (a, b) => sm5((u - a) / (b - a)); return { eyes: part(0, 0.2), head: part(0.06, 0.55), chest: part(0.22, 0.85), hips: part(0.34, 1) }; }
