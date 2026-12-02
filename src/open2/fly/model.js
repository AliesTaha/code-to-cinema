// model.js (v11 r3 open2, system `fly`). THE FLY, built for a 3840x2160 frame in which it stands 930 pixels tall: a blowfly of 14 mm (the cell scene's own animal:
// src/char/fly.js takes this model too). One unit = its body, head to tail. ITS FRAME: +Z its head, +Y its back, +X its LEFT; the origin is the middle of its body;
// what it stands on is the plane y = -HY.
//
//   buildFly({ detail }) -> { group, mesh (the body: ONE draw call, rigid bones in the shader), wings (an InstancedMesh: 2 x N copies for the blur of the beat),
//                             pose(S), bones, stats, LEG, HY, WL }
//   S (everything in the fly's own units and frame):
//     head: [yaw, pitch, roll]   abd: pitch of the abdomen   prob: 0..1 the proboscis let down   ant: [l, r] the antennae's twitch (radians)
//     legs: 6 x { A: [x, y, z] the ankle (tibia's end), d: [[..],[..],[..]] the way each of the three tarsal pieces points, pole: [x, y, z] where the knee goes }
//           (order: L1, R1, L2, R2, L3, R3; standLeg(k, toe), groomLeg(k, ph), flightLeg(k) make them)
//     wings: [{ q: THREE.Quaternion of the LEFT-wing frame (x = span, y = its upper side, z = leading edge), twist }, ...] one per blur copy and side: see wingFrame()
// Nothing here knows the time: act.js makes S from the frame.
import * as THREE from 'three';

export const HY = 0.286;      // the body's middle over the surface (map.js PLATE.fly: 4 mm out of the wall for a fly of 14 mm)
export const WL = 0.90;       // a wing's length
export const NB = 44;         // bones
export const BONE = { body: 0, head: 1, abd: 2, prob: 3, antL: 4, antR: 5, halL: 6, halR: 7, leg: k => 8 + 6 * k };      // a leg's six: coxa, femur, tibia, tarsus a, b, c
export const MAT = { thorax: 0, abdomen: 1, head: 2, eye: 3, leg: 4, bristle: 5, soft: 6, pale: 7, bead: 8 };
export const NECK = [0, 0.030, 0.300], WAIST = [0, 0.020, -0.070];
// the three legs of its left side (mirrored for the right): hip, the coxa as a vector, the lengths of femur, tibia and the three pieces of the tarsus, where the toe stands
export const LEG = [
  { hip: [0.055, -0.105, 0.235], cox: [0.024, -0.072, 0.060], lf: 0.215, lt: 0.205, la: 0.085, lb: 0.070, lc: 0.046, toe: [0.215, -HY, 0.470] },
  { hip: [0.072, -0.125, 0.115], cox: [0.026, -0.050, 0.004], lf: 0.250, lt: 0.240, la: 0.095, lb: 0.072, lc: 0.046, toe: [0.480, -HY, 0.140] },
  { hip: [0.066, -0.115, 0.005], cox: [0.024, -0.058, -0.030], lf: 0.262, lt: 0.275, la: 0.100, lb: 0.076, lc: 0.046, toe: [0.335, -HY, -0.430] }];
export const HINGE = [0.118, 0.118, 0.160];      // the left wing's root

const PI = Math.PI, TAU = 2 * PI, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const sup = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), 2 / e), gauss = (x, w) => Math.exp(-(x * x) / (2 * w * w));
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

class Geo {
  constructor() { this.P = []; this.N = []; this.Q = []; this.M = []; this.I = []; this.n = 0; }
  v(p, n, q, bone, mat, seed = 0, ao = 1) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.Q.push(q[0], q[1], q[2], q[3]); this.M.push(bone, mat, seed, ao); return this.n++; }
  quad(a, b, c, d) { this.I.push(a, b, c, a, c, d); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('aP', new THREE.Float32BufferAttribute(this.Q, 4)); g.setAttribute('aBM', new THREE.Float32BufferAttribute(this.M, 4)); g.setIndex(new THREE.Uint32BufferAttribute(this.I, 1)); return g; }
}
/** a closed skin: f(u, a) -> [x, y, z], u along (0 .. 1), a round (-PI .. PI; 0 = its back). Normals by differences, turned outward. q = (u, a / PI, k, 0) */
function loft(G, f, nu, nv, { bone = 0, mat = 0, seed = 0, k = 0, ao = null, xf = null } = {}) {
  const e = 2e-3, base = G.n, cl = u => clamp(u, 2 * e, 1 - 2 * e);
  for (let i = 0; i <= nu; i++) { const u = i / nu, uu = cl(u), c = mul(add(add(f(uu, 0), f(uu, PI)), add(f(uu, PI / 2), f(uu, -PI / 2))), 0.25);
    for (let j = 0; j <= nv; j++) { const a = -PI + TAU * j / nv; let p = f(u, a); const q0 = f(uu, a); let n = nrm(cross(sub(f(uu, a + e), f(uu, a - e)), sub(f(uu + e, a), f(uu - e, a)))); if (dot(n, sub(q0, c)) < 0) n = mul(n, -1);
      if (xf) { p = xf.p(p); n = xf.n(n); }
      G.v(p, n, [u, a / PI, k, 0], bone, mat, seed, ao ? ao(u, a, p) : 1); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j; G.quad(a, a + 1, a + nv + 2, a + nv + 1); }
}
/** a piece of a leg (or a feeler, a mouth part): along +Y from 0 to L, radius r(t); its own bone. q = (t, a / PI, L, k) */
function limb(G, L, r, nu, nv, { bone, mat = MAT.leg, seed = 0, k = 0, flat = 1, bend = 0 }) {
  loft(G, (u, a) => { const cap = 0.06, t = u < cap ? 0 : u > 1 - cap ? 1 : (u - cap) / (1 - 2 * cap), e = u < cap ? Math.sqrt(1 - (1 - u / cap) ** 2) : u > 1 - cap ? Math.sqrt(1 - (1 - (1 - u) / cap) ** 2) : 1, rr = r(t) * e,
    y = u < cap ? -r(0) * (1 - u / cap) * 0.8 : u > 1 - cap ? L + r(1) * (1 - (1 - u) / cap) * 0.8 : t * L; return [Math.sin(a) * rr, y, Math.cos(a) * rr * flat + bend * L * Math.sin(PI * clamp(y / L))]; }, nu, nv, { bone, mat, seed, k });
}
/** a bristle: from `base` along `dir`, bending towards `bend`; the "normal" it carries is its TANGENT (the shader lights it as a hair). q = (t, side -1 .. 1, length, radius) */
function bristle(G, base, dir, bend, L, r0, bone, seed, segs = 5, sides = 4, curl = 0.35) {
  const d = nrm(dir), b0 = sub(bend, mul(d, dot(bend, d))), b = len(b0) > 1e-6 ? nrm(b0) : nrm(cross(d, [0.31, 0.77, 0.55])), s = nrm(cross(d, b)), i0 = G.n;
  for (let i = 0; i <= segs; i++) { const t = i / segs, tt = Math.pow(t, 0.85), p = add(add(base, mul(d, L * tt)), mul(b, L * curl * tt * tt)), tg = nrm(add(d, mul(b, 2 * curl * tt))), r = r0 * (i === 0 ? 1.7 : Math.pow(1 - t, 0.75) * (1 - 0.25 * t) + 0.02);
    const u2 = nrm(cross(tg, s)), s2 = nrm(cross(u2, tg));
    for (let j = 0; j < sides; j++) { const a = TAU * j / sides, ca = Math.cos(a), sa = Math.sin(a); G.v(add(p, add(mul(s2, ca * r), mul(u2, sa * r))), tg, [t, ca, L, r0], bone, MAT.bristle, seed, 1); } }
  for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) { const a = i0 + i * sides + j, a1 = i0 + i * sides + (j + 1) % sides; G.quad(a, a1, a1 + sides, a + sides); }
}

// ---- the shapes of the body ------------------------------------------------------------------------------------------------------------------------------------
const TH = { z0: -0.105, z1: 0.310, cy: 0.022 };
export function thoraxAt(u, a) {      // the thorax: a deep, humped barrel; sutures, shoulders (the humeral calli), the plates of its flank
  const z = lerp(TH.z0, TH.z1, u), pr = Math.pow(Math.sin(PI * clamp(u, 0, 1)), 0.5), ca = Math.cos(a), sa = Math.sin(a), aa = Math.abs(a);
  let w = 0.166 * pr * (1 - 0.14 * sm(0.62, 1, u)), hu = 0.186 * Math.pow(Math.sin(PI * clamp(u * 0.97 + 0.015)), 0.46) * (1 - 0.10 * sm(0.7, 1, u)), hd = 0.150 * Math.pow(Math.sin(PI * clamp(u)), 0.62);
  let d = 0;
  d -= 0.0050 * gauss(u - 0.50 - 0.05 * Math.cos(aa * 1.3), 0.012) * sm(0.16, 0.42, aa) * (1 - sm(1.25, 1.5, aa));      // the transverse suture (it does not cross the middle)
  d += 0.0130 * gauss(u - 0.86, 0.07) * gauss(aa - 0.98, 0.26);                                                             // shoulders
  d += 0.0080 * gauss(u - 0.17, 0.08) * gauss(aa - 0.88, 0.25);                                                             // the calli behind the wings
  d -= 0.0040 * gauss(u - 0.055, 0.02) * (1 - sm(0.9, 1.3, aa));                                                            // the groove before the scutellum
  for (let k = 0; k < 3; k++) d -= 0.0045 * gauss(u - (0.26 + 0.24 * k) - 0.20 * (aa - 1.9), 0.011) * sm(1.35, 1.6, aa) * (1 - sm(2.55, 2.8, aa));      // the flank's sutures
  d -= 0.0040 * gauss(aa - 1.42, 0.035) * sm(0.12, 0.3, u) * (1 - sm(0.78, 0.92, u));                                       // the seam under the wing's root
  const sc = 1 + d / Math.max(0.05, w * 0.8);
  return [w * sup(sa, 2.5) * sc, TH.cy + (ca >= 0 ? hu * sup(ca, 2.35) : hd * sup(ca, 2.0)) * sc, z];
}
const AB = { z0: -0.055, z1: -0.540, seg: [0.205, 0.445, 0.690, 0.895] };
export function abdomenAt(u, a) {      // the abdomen: an egg of four plates that overlap like tiles; under it the soft pale skin and the narrow belly plates
  const z = lerp(AB.z0, AB.z1, u), pr = Math.pow(Math.sin(PI * (0.10 + 0.90 * Math.pow(clamp(u), 0.9))), 0.62), ca = Math.cos(a), sa = Math.sin(a), aa = Math.abs(a);
  let w = 0.174 * pr, hu = 0.134 * pr, hd = 0.120 * pr, d = 0, k = 0; while (k < 4 && u > AB.seg[k]) k++;
  const u0 = k === 0 ? 0 : AB.seg[k - 1], u1 = k < 4 ? AB.seg[k] : 1, s = (u - u0) / (u1 - u0), top = 1 - sm(2.05, 2.35, aa);
  d += top * 0.0075 * (Math.pow(s, 1.6) - 0.45) * (k < 4 ? 1 : 0.4) * (1 - sm(0.985, 1.0, s) * 0);      // each plate rises to its hind edge, and the next begins lower
  d -= 0.0080 * gauss(aa - 2.28, 0.085) * sm(0.03, 0.12, u);                                             // the fold between back plates and belly
  d -= sm(2.5, 2.8, aa) * 0.004 * (0.5 + 0.5 * Math.cos(TAU * s));
  const sc = 1 + d / Math.max(0.04, w * 0.8);
  return [w * sup(sa, 2.15) * sc, 0.004 - 0.030 * u + (ca >= 0 ? hu * sup(ca, 2.2) : hd * sup(ca, 2.0)) * sc, z];
}
const HD = { c: [0, 0.018, 0.385], rx: 0.150, ry: 0.128, rzF: 0.092, rzB: 0.050 };
export function headAt(u, a) {      // the head's own capsule between and behind the eyes: poles at its sides (under the eyes); a = 0 its top, a = PI/2 its face
  const th = PI * clamp(u, 0, 1), rho = Math.sin(th), x = -Math.cos(th) * HD.rx, ca = Math.cos(a), sa = Math.sin(a), front = sa > 0;
  let ry = HD.ry * (ca >= 0 ? 1 : 1.04), rz = front ? HD.rzF : HD.rzB;
  const mid = gauss(x, 0.07);
  if (front) rz += mid * (0.014 * gauss(a - 1.05, 0.30) + 0.018 * gauss(a - 2.25, 0.33)) - 0.010 * mid * gauss(a - 1.62, 0.22);      // the brow over the feelers, the mouth's edge under them, the hollow they lie in
  else rz -= 0.022 * mid * gauss(ca, 0.6);                                                                                              // the back of the head is hollow
  return [x, HD.c[1] + ry * rho * sup(ca, 2.2), HD.c[2] + rz * rho * sup(sa, front ? 2.3 : 2.0)];
}
export const EYE = { c: [0.090, 0.036, 0.384], r: [0.078, 0.122, 0.088] };      // the left eye: an ellipsoid; its pole looks sideways

export function buildBody({ detail = 1, wet = true } = {}) {
  const G = new Geo(), R = rng(7), D = n => Math.max(6, Math.round(n * detail));
  const stats = { bristles: 0 };
  // ---- thorax, scutellum, abdomen ----
  loft(G, thoraxAt, D(84), D(96), { bone: BONE.body, mat: MAT.thorax, ao: (u, a) => 1 - 0.45 * sm(2.2, 3.0, Math.abs(a)) - 0.25 * gauss(u, 0.06) });
  { const c = [0, 0.104, -0.104], r = [0.104, 0.048, 0.064];      // the scutellum: a blunt triangular shield over the waist
    loft(G, (u, a) => { const th = PI * u, rho = Math.sin(th), z = c[2] - Math.cos(th) * r[2] * (1 - 0.0), tri = 1 - 0.55 * sm(0.5, 0.0, u); return [r[0] * rho * Math.sin(a) * tri, c[1] + r[1] * rho * Math.cos(a) * (Math.cos(a) > 0 ? 1 : 0.5) - 0.03 * (1 - u) * 0, z]; }, D(22), D(40), { bone: BONE.body, mat: MAT.thorax, k: 1, ao: (u, a) => 0.55 + 0.45 * sm(-0.2, 0.6, Math.cos(a)) }); }
  loft(G, abdomenAt, D(110), D(96), { bone: BONE.abd, mat: MAT.abdomen, ao: (u, a) => (1 - 0.40 * sm(2.2, 3.0, Math.abs(a))) * (0.55 + 0.45 * sm(0.0, 0.14, u)) });
  // ---- neck, head, eyes ----
  limb(G, 0.06, t => 0.045 - 0.012 * Math.sin(PI * t), D(8), D(16), { bone: BONE.head, mat: MAT.head, k: 2 }); { const i1 = G.n, n0 = i1 - (D(8) + 1) * (D(16) + 1);      // (the limb lies along +Y: turn it to lie along +Z between thorax and head)
    for (let i = n0; i < i1; i++) { const x = G.P[3 * i], y = G.P[3 * i + 1], z = G.P[3 * i + 2]; G.P[3 * i] = x; G.P[3 * i + 1] = 0.022 + z; G.P[3 * i + 2] = 0.285 + y; const nx = G.N[3 * i], ny = G.N[3 * i + 1], nz = G.N[3 * i + 2]; G.N[3 * i] = nx; G.N[3 * i + 1] = nz; G.N[3 * i + 2] = ny; } }
  loft(G, headAt, D(56), D(72), { bone: BONE.head, mat: MAT.head, ao: (u, a, p) => 0.5 + 0.5 * sm(-0.02, 0.05, p[2] - HD.c[2]) });
  for (const sx of [1, -1]) {      // q = the direction on the eye's own sphere (x = sideways, out), for the lattice of facets
    const nu = D(72), nv = D(104), base = G.n;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const th = PI * i / nu, ps = TAU * j / nv, d = [Math.cos(th), Math.sin(th) * Math.cos(ps), Math.sin(th) * Math.sin(ps)];
      const p = [sx * (EYE.c[0] + EYE.r[0] * d[0]), EYE.c[1] + EYE.r[1] * d[1], EYE.c[2] + EYE.r[2] * d[2]], n = nrm([sx * d[0] / EYE.r[0], d[1] / EYE.r[1], d[2] / EYE.r[2]]);
      G.v(p, n, [d[0], d[1], d[2], sx], BONE.head, MAT.eye, sx > 0 ? 0.13 : 0.71, 0.75 + 0.25 * sm(-0.3, 0.3, d[0])); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j; G.quad(a, a + 1, a + nv + 2, a + nv + 1); } }
  // the three simple eyes on its crown
  for (const o of [[0, 0.147, 0.392], [0.014, 0.146, 0.372], [-0.014, 0.146, 0.372]]) loft(G, (u, a) => { const th = PI * u, r = 0.0075; return [o[0] + r * Math.sin(th) * Math.sin(a), o[1] + r * Math.sin(th) * Math.cos(a) * 0.8 + 0.002, o[2] - r * Math.cos(th)]; }, 8, 12, { bone: BONE.head, mat: MAT.leg, k: 3 });
  // ---- feelers: two short joints and the long third one that hangs before the face; its feathered bristle (the arista) ----
  for (const sx of [1, -1]) { const bone = sx > 0 ? BONE.antL : BONE.antR, i0 = G.n;
    limb(G, 0.024, t => 0.0125 - 0.002 * t, 5, 10, { bone, mat: MAT.head, k: 4 }); const i1 = G.n;
    limb(G, 0.066, t => 0.0100 + 0.0040 * Math.sin(PI * Math.min(1, t * 1.25)) - 0.003 * t, 12, 14, { bone, mat: MAT.soft, k: 1, flat: 0.70 }); const i2 = G.n;
    // (both lie along +Y in the bone's frame: the second hangs from the end of the first, bent down)
    for (let i = i1; i < i2; i++) { const y = G.P[3 * i + 1], z = G.P[3 * i + 2], c = Math.cos(1.25), s = Math.sin(1.25); G.P[3 * i + 1] = 0.022 + y * c - z * s; G.P[3 * i + 2] = y * s + z * c; const ny = G.N[3 * i + 1], nz = G.N[3 * i + 2]; G.N[3 * i + 1] = ny * c - nz * s; G.N[3 * i + 2] = ny * s + nz * c; }
    const ab = [sx * 0.004, 0.030, 0.010], ad = nrm([sx * 0.50, 0.867, -0.02]), abend = [0, 0.375, 0.52], aup = [0, 0.267, -0.964]; bristle(G, ab, ad, abend, 0.105, 0.0022, bone, 0.5, 10, 4, 0.22);
    for (let i = 0; i < 26; i++) { const t = 0.08 + 0.80 * (i >> 1) / 13, up = i & 1 ? 1 : -1, tt = Math.pow(t, 0.85), p = add(add(ab, mul(ad, 0.105 * tt)), mul(nrm(sub(abend, mul(ad, dot(abend, ad)))), 0.105 * 0.22 * tt * tt));
      bristle(G, p, nrm(add(mul(ad, 0.55), mul(aup, 0.9 * up))), ad, 0.026 * (1 - 0.6 * t) + 0.004, 0.0007, bone, R(), 3, 3, 0.25); stats.bristles++; } void i0; }
  // ---- the mouth: rostrum, haustellum, the two soft lips; the two palps ----
  { const bone = BONE.prob;
    limb(G, 0.060, t => 0.030 - 0.010 * t, 8, 14, { bone, mat: MAT.head, k: 5 }); const a0 = G.n;
    limb(G, 0.058, t => 0.017 + 0.003 * Math.sin(PI * t), 8, 12, { bone, mat: MAT.leg, k: 5 }); const a1 = G.n;
    for (let i = a0; i < a1; i++) G.P[3 * i + 1] += 0.056;
    for (const sx of [1, -1]) loft(G, (u, a) => { const th = PI * u, rho = Math.sin(th); return [sx * 0.010 + 0.014 * rho * Math.sin(a), 0.124 - Math.cos(th) * 0.016, 0.004 + 0.021 * rho * Math.cos(a)]; }, 10, 14, { bone, mat: MAT.soft, k: 2 });
    for (const sx of [1, -1]) { const b0 = G.n; limb(G, 0.058, t => 0.0055 + 0.0055 * sm(0.3, 1, t), 8, 8, { bone, mat: MAT.soft, k: 3 }); for (let i = b0; i < G.n; i++) { const y = G.P[3 * i + 1], z = G.P[3 * i + 2], c = Math.cos(-1.1), s = Math.sin(-1.1); G.P[3 * i] += sx * 0.016; G.P[3 * i + 1] = 0.012 + y * c - z * s; G.P[3 * i + 2] = 0.014 + y * s + z * c; const ny = G.N[3 * i + 1], nz = G.N[3 * i + 2]; G.N[3 * i + 1] = ny * c - nz * s; G.N[3 * i + 2] = ny * s + nz * c; } } }
  // ---- the balancers (halteres) and the two pale scales behind each wing's root (calypters) ----
  for (const sx of [1, -1]) { const bone = sx > 0 ? BONE.halL : BONE.halR;
    limb(G, 0.050, t => 0.0045, 6, 8, { bone, mat: MAT.pale, k: 1 }); const a0 = G.n; loft(G, (u, a) => { const th = PI * u, rho = Math.sin(th); return [0.012 * rho * Math.sin(a), 0.058 - Math.cos(th) * 0.014, 0.010 * rho * Math.cos(a)]; }, 8, 12, { bone, mat: MAT.pale, k: 2 }); void a0;
    for (const [c, r, tilt] of [[[0.150, 0.108, 0.040], [0.034, 0.044], 0.30], [[0.152, 0.086, -0.032], [0.050, 0.064], 0.42]]) {      // each a cupped disc, its outer edge lower
      const n = 16, base = G.n, ct = Math.cos(tilt), st = Math.sin(tilt); for (let i = 0; i <= n; i++) for (let j = 0; j <= 2 * n; j++) { const rr = i / n, a = TAU * j / (2 * n), lx = rr * Math.cos(a) * r[0], lz = rr * Math.sin(a) * r[1], ly = -0.012 * rr * rr + 0.002 * Math.sin(a * 3) * rr;
          G.v([sx * (c[0] + lx * ct - ly * st), c[1] - lx * st + ly * ct, c[2] + lz], nrm([sx * st, ct, 0]), [rr, a / PI - 1, 3, 0], BONE.body, MAT.pale, 0.3, 0.8); }
      for (let i = 0; i < n; i++) for (let j = 0; j < 2 * n; j++) { const a = base + i * (2 * n + 1) + j; G.quad(a, a + 1, a + 2 * n + 2, a + 2 * n + 1); } } }
  // ---- legs ----
  for (let k = 0; k < 6; k++) { const i = k >> 1, sx = k & 1 ? -1 : 1, L = LEG[i], b = BONE.leg(k), cl = len(L.cox), FB = 0.034, TB = -0.020; void sx;
    const rf = t => 0.0130 + 0.0150 * Math.pow(Math.sin(PI * Math.pow(t, 0.62)), 1.3) + 0.0045 * gauss(t - 0.965, 0.035), rt = t => 0.0100 + 0.0036 * t + 0.0016 * Math.sin(PI * t) + 0.0020 * gauss(t - 0.03, 0.04);
    limb(G, cl, t => 0.034 - 0.007 * t, D(8), D(14), { bone: b, k: 0 });
    limb(G, L.lf, rf, D(22), D(16), { bone: b + 1, k: 1, bend: FB });
    limb(G, L.lt, rt, D(22), D(14), { bone: b + 2, k: 2, bend: TB });
    limb(G, L.la, t => 0.0105 - 0.001 * t, D(8), D(10), { bone: b + 3, k: 3 });
    { const n = 3, l = L.lb / n; for (let j = 0; j < n; j++) { const a0 = G.n; limb(G, l * 0.98, t => 0.0092 - 0.0008 * j + 0.0014 * t, D(5), D(10), { bone: b + 4, k: 3 }); for (let q = a0; q < G.n; q++) G.P[3 * q + 1] += l * j; } }
    limb(G, L.lc * 0.62, t => 0.0080 + 0.0016 * t, D(6), D(10), { bone: b + 5, k: 3 });
    // claws (two hooks) and the two pale pads under them
    for (const s of [1, -1]) { bristle(G, [s * 0.006, L.lc * 0.60, 0.002], [s * 0.35, 0.80, 0.25], [0, -0.2, -1], 0.030, 0.0042, b + 5, 0.9, 6, 5, 0.75);
      loft(G, (u, a) => { const th = PI * u, rho = Math.sin(th); return [s * 0.0070 + 0.0058 * rho * Math.sin(a), L.lc * 0.66 + (1 - Math.cos(th)) * 0.008, -0.0075 + 0.0034 * rho * Math.cos(a)]; }, 8, 10, { bone: b + 5, mat: MAT.pale, k: 4 }); }
    // bristles of the leg: rows along the thigh and the shin, spurs at the shin's end, a brush under the foot
    const rowOn = (bone, Ln, r, n, ang, l0, l1, lean, thick, bend = 0) => { for (let j = 0; j < n; j++) { const t = 0.10 + 0.82 * (j + 0.6 * R()) / n, a = ang + (R() - 0.5) * 0.5, rr = r(t), base = [Math.sin(a) * rr * 0.92, t * Ln, Math.cos(a) * rr * 0.92 + bend * Ln * Math.sin(PI * t)], out = [Math.sin(a), 0, Math.cos(a)];
        bristle(G, base, nrm(add(mul(out, Math.cos(lean)), [0, Math.sin(lean), 0])), [0, 1, 0], lerp(l0, l1, R()), thick, bone, R(), 4, 3, 0.25); stats.bristles++; } };
    rowOn(b + 1, L.lf, rf, 11, 0, 0.030, 0.060, 0.75, 0.00132, FB); rowOn(b + 1, L.lf, rf, 10, PI, 0.035, 0.070, 0.70, 0.00144, FB); rowOn(b + 1, L.lf, rf, 8, PI / 2, 0.022, 0.040, 0.85, 0.00108, FB); rowOn(b + 1, L.lf, rf, 8, -PI / 2, 0.022, 0.040, 0.85, 0.00108, FB);
    rowOn(b + 2, L.lt, rt, 9, 0, 0.020, 0.038, 0.95, 0.00108, TB); rowOn(b + 2, L.lt, rt, 8, PI, 0.020, 0.036, 0.95, 0.00108, TB); rowOn(b + 2, L.lt, rt, 6, PI / 2, 0.018, 0.030, 1.0, 0.00096, TB); rowOn(b + 2, L.lt, rt, 6, -PI / 2, 0.018, 0.030, 1.0, 0.00096, TB);
    for (let j = 0; j < Math.round(46 * detail); j++) { const t = 0.08 + 0.86 * R(), a = R() * TAU, rr = rf(t); bristle(G, [Math.sin(a) * rr * 0.9, t * L.lf, Math.cos(a) * rr * 0.9 + FB * L.lf * Math.sin(PI * t)], nrm([Math.sin(a) * 0.55, 0.83, Math.cos(a) * 0.55]), [0, 1, 0], 0.012 + 0.012 * R(), 0.0007, b + 1, R(), 3, 3, 0.2); stats.bristles++; }
    for (let j = 0; j < Math.round(40 * detail); j++) { const t = 0.06 + 0.88 * R(), a = R() * TAU, rr = rt(t); bristle(G, [Math.sin(a) * rr * 0.9, t * L.lt, Math.cos(a) * rr * 0.9 + TB * L.lt * Math.sin(PI * t)], nrm([Math.sin(a) * 0.5, 0.86, Math.cos(a) * 0.5]), [0, 1, 0], 0.010 + 0.010 * R(), 0.0007, b + 2, R(), 3, 3, 0.2); stats.bristles++; }
    for (const a of [0.3, 2.2, -1.7]) { bristle(G, [Math.sin(a) * 0.015, L.lt * 0.94, Math.cos(a) * 0.015], nrm([Math.sin(a) * 0.5, 0.86, Math.cos(a) * 0.5]), [0, 1, 0], 0.050, 0.0017, b + 2, R(), 5, 4, 0.15); stats.bristles++; }
    rowOn(b + 3, L.la, () => 0.0105, 9, PI, 0.012, 0.020, 0.9, 0.00072); rowOn(b + 3, L.la, () => 0.0105, 5, 0, 0.012, 0.018, 1.0, 0.00066);
    rowOn(b + 4, L.lb, () => 0.0095, 9, PI, 0.010, 0.017, 0.9, 0.00066); rowOn(b + 4, L.lb, () => 0.0095, 5, 0, 0.010, 0.016, 1.0, 0.00060); }
  // ---- BRISTLES of the body. Setulae: the short coat, leaning back. Macrochaetae: the long ones, in their rows ----
  const onLoft = (f, u, a) => { const e = 2e-3, p = f(u, a), n0 = nrm(cross(sub(f(u, a + e), f(u, a - e)), sub(f(u + e, a), f(u - e, a)))), c = mul(add(f(u, 0), f(u, PI)), 0.5), n = dot(n0, sub(p, c)) < 0 ? mul(n0, -1) : n0; return { p, n }; };
  const coat = (f, bone, n, uR, aR, l0, l1, r0, lean, back, skip) => { for (let i = 0; i < n; i++) { const u = lerp(uR[0], uR[1], R()), a = (R() < 0.5 ? -1 : 1) * lerp(aR[0], aR[1], Math.pow(R(), 0.8)); if (skip && skip(u, a)) continue; const { p, n: nn } = onLoft(f, u, a), bk = nrm(sub(back, mul(nn, dot(back, nn))));
      const jit = [(R() - 0.5) * 0.35, (R() - 0.5) * 0.35, (R() - 0.5) * 0.35]; bristle(G, add(p, mul(nn, -0.0015)), nrm(add(add(mul(nn, Math.cos(lean)), mul(bk, Math.sin(lean))), jit)), bk, lerp(l0, l1, R()), r0 * (0.7 + 0.35 * R()), bone, R(), 3, 3, 0.30); stats.bristles++; } };
  const socket = (p, n, r, bone) => { const t1 = nrm(cross(n, [0.3, 0.8, 0.52])), t2 = cross(n, t1), i0 = G.n, m = 8; for (const [rr, hh] of [[2.6, -0.2], [1.9, 0.9], [1.1, 0.5]]) for (let j = 0; j < m; j++) { const a = TAU * j / m, d = add(mul(t1, Math.cos(a)), mul(t2, Math.sin(a))); G.v(add(add(p, mul(d, r * rr)), mul(n, r * hh)), nrm(add(n, mul(d, hh > 0.7 ? 0.8 : -0.6))), [0.5, 0, 6, 0], bone, MAT.leg, 0.5, 0.6); }
      for (let k = 0; k < 2; k++) for (let j = 0; j < m; j++) { const a = i0 + k * m + j, b = i0 + k * m + (j + 1) % m; G.quad(a, b, b + m, a + m); } };
  const big = (f, bone, u, a, L, r00, lean, back, curl = 0.30) => { const r0 = r00 * 0.62; for (const s of a === 0 ? [1] : [1, -1]) { const { p, n } = onLoft(f, u, s * a), bk = nrm(sub(back, mul(n, dot(back, n)))); socket(p, n, r0, bone); bristle(G, add(p, mul(n, -0.002)), nrm(add(mul(n, Math.cos(lean)), mul(bk, Math.sin(lean)))), bk, L, r0, bone, R(), 8, 5, curl); stats.bristles++; } };
  const BACK = [0, 0.12, -1];
  coat(thoraxAt, BONE.body, Math.round(2600 * detail), [0.04, 0.95], [0.0, 1.35], 0.016, 0.034, 0.00095, 0.98, BACK);
  coat(thoraxAt, BONE.body, Math.round(1100 * detail), [0.10, 0.92], [1.35, 2.75], 0.014, 0.030, 0.00085, 0.85, [0, -0.3, -1]);
  // the scutum's rows (acrostichal, dorsocentral, intra-alar, supra-alar), the shoulders, the notopleuron, the calli behind the wings
  for (const [a, us, L] of [[0.13, [0.20, 0.34, 0.47, 0.60, 0.72, 0.84], 0.115], [0.36, [0.12, 0.24, 0.36, 0.48, 0.62, 0.76], 0.150], [0.66, [0.14, 0.28, 0.42, 0.60], 0.140], [0.93, [0.20, 0.34, 0.47], 0.150]]) for (const u of us) big(thoraxAt, BONE.body, u, a, L * (0.85 + 0.3 * R()), 0.0042, 0.62 + 0.2 * R(), BACK);
  for (const [u, a, L] of [[0.90, 0.80, 0.11], [0.86, 1.05, 0.12], [0.80, 1.18, 0.10], [0.62, 1.22, 0.14], [0.52, 1.25, 0.13], [0.20, 1.12, 0.16], [0.14, 0.95, 0.15], [0.30, 1.30, 0.13], [0.42, 1.95, 0.12], [0.36, 2.05, 0.13], [0.30, 2.14, 0.12], [0.24, 2.0, 0.11], [0.66, 1.9, 0.10], [0.72, 2.0, 0.10]]) big(thoraxAt, BONE.body, u, a, L, 0.0040, 0.55, [0, a > 1.6 ? -0.6 : 0.1, -1]);
  // the scutellum's edge: four long pairs, crossing at the tip
  { const c = [0, 0.104, -0.104]; for (const [ang, L] of [[0.55, 0.19], [1.05, 0.20], [1.45, 0.17], [0.20, 0.15]]) for (const s of [1, -1]) { const p = [s * 0.100 * Math.sin(ang) * 0.90, c[1] + 0.014, c[2] - 0.061 * Math.cos(ang) * 0.92]; bristle(G, p, nrm([s * Math.sin(ang) * 0.5, 0.40, -Math.cos(ang) - 0.25]), [0, -0.2, -1], L, 0.0029, BONE.body, R(), 9, 5, 0.18); stats.bristles++; }
    for (let i = 0; i < Math.round(140 * detail); i++) { const ang = (R() - 0.5) * 2.6, rr = Math.sqrt(R()) * 0.85, p = [0.100 * Math.sin(ang) * rr, c[1] + 0.044 * Math.sqrt(Math.max(0, 1 - rr * rr)), c[2] - 0.061 * Math.cos(ang) * rr]; bristle(G, p, nrm([0.2 * Math.sin(ang), 0.7, -0.7]), BACK, 0.03 + 0.02 * R(), 0.0009, BONE.body, R(), 3, 3, 0.3); stats.bristles++; } }
  // the abdomen: an appressed coat, and erect bristles along each plate's hind edge (stronger towards the tip)
  coat(abdomenAt, BONE.abd, Math.round(3600 * detail), [0.05, 0.97], [0.0, 2.15], 0.016, 0.032, 0.00090, 1.15, BACK);
  coat(abdomenAt, BONE.abd, Math.round(900 * detail), [0.06, 0.95], [2.3, 3.1], 0.020, 0.040, 0.00085, 0.85, [0, -0.4, -1]);
  AB.seg.forEach((ub, k) => { const n = [6, 9, 12, 12][k], L = [0.060, 0.085, 0.120, 0.135][k]; for (let j = 0; j < n; j++) { const a = 0.10 + 1.95 * (j + 0.5) / n; big(abdomenAt, BONE.abd, ub - 0.012, a, L * (0.8 + 0.4 * R()), 0.0038, 0.72 - 0.10 * k, BACK, 0.22); } });
  for (let j = 0; j < 9; j++) big(abdomenAt, BONE.abd, 0.955, 0.2 + 0.28 * j, 0.10 + 0.04 * R(), 0.0034, 0.9, BACK, 0.2);
  // the head: the two rows down the brow, the crown's pairs, the row behind each eye, the whiskers at the mouth's corners, the beard
  { const H = (x, y, z) => [x, y, z], hb = (p, d, bend, L, r) => { for (const s of [1, -1]) { bristle(G, [s * p[0], p[1], p[2]], nrm([s * d[0], d[1], d[2]]), [s * bend[0], bend[1], bend[2]], L, r * 0.62, BONE.head, R(), 7, 4, 0.30); stats.bristles++; } };
    for (let j = 0; j < 9; j++) { const t = j / 8, y = lerp(0.135, 0.050, t), z = lerp(0.415, 0.462, Math.sin(t * PI / 2)); hb(H(0.022 + 0.006 * t, y, z), [0.35, 0.25, 0.9], [-0.6, -0.5, 0.2], 0.070 - 0.02 * t, 0.0030); }      // frontal bristles, crossing over the brow
    hb(H(0.030, 0.142, 0.385), [0.5, 0.8, -0.3], [0, 0, -1], 0.135, 0.0040); hb(H(0.052, 0.138, 0.372), [0.9, 0.6, -0.35], [0, 0, -1], 0.120, 0.0038); hb(H(0.012, 0.150, 0.395), [0.35, 0.6, 0.75], [0, 0, 1], 0.090, 0.0030); hb(H(0.014, 0.140, 0.352), [0.2, 0.6, -0.8], [0, -1, 0], 0.075, 0.0028);
    for (let j = 0; j < 30; j++) { const t = j / 29, ps = lerp(-0.25, 2.6, t), y = EYE.c[1] + EYE.r[1] * 1.0 * Math.cos(ps), z = EYE.c[2] - 0.062 - 0.030 * Math.sin(ps), x = EYE.c[0] - 0.012 + 0.022 * Math.sin(ps); hb(H(x, y, z), [0.55, 0.35 * Math.cos(ps), -0.75], [0, 0, -1], 0.030 + 0.012 * Math.sin(ps), 0.0017); }      // the row behind the eye
    hb(H(0.040, -0.062, 0.455), [0.35, -0.35, 0.87], [0, -1, 0], 0.115, 0.0042); for (let j = 0; j < 7; j++) hb(H(0.046 + 0.004 * j, -0.074 - 0.006 * j, 0.448 - 0.012 * j), [0.4, -0.75, 0.5 - 0.1 * j], [0, -1, -0.3], 0.050 - 0.003 * j, 0.0024);      // the whiskers and the row along the mouth's edge
    for (let j = 0; j < Math.round(150 * detail); j++) { const x = 0.03 + 0.10 * R(), z = 0.335 + 0.10 * R(), y = -0.085 - 0.03 * R(); bristle(G, [(R() < 0.5 ? -1 : 1) * x, y, z], nrm([(R() - 0.5) * 0.6, -0.9, 0.1 + 0.3 * R()]), [0, 0, 1], 0.03 + 0.03 * R(), 0.0009, BONE.head, R(), 3, 3, 0.3); stats.bristles++; }      // the beard
    for (let j = 0; j < Math.round(160 * detail); j++) { const a = R() * TAU, rr = 0.03 + 0.07 * Math.sqrt(R()); bristle(G, [rr * Math.cos(a), 0.02 + rr * Math.sin(a) * 0.9, 0.340 - 0.006 * R()], nrm([Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.8]), [0, 0, -1], 0.022 + 0.02 * R(), 0.0009, BONE.head, R(), 3, 3, 0.3); stats.bristles++; } }      // the back of the head
  // ---- THE RAIN HAS JUST STOPPED: beads of water still on it (on its back, its abdomen, its folded wings, a thigh). q = the bead's own middle and its radius: the
  //      shader lets them go when it takes off (they are shed in the first beat). Those on the wings lie where the wings rest ----
  if (wet) { const bead = (c, n, r, bone) => { const t1 = nrm(cross(n, [0.31, 0.77, 0.55])), t2 = cross(n, t1), i0 = G.n, nu = 10, nv = 14, sit = 0.55;      // (it sits flattened on the skin: a cap of a ball)
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const th = PI * 0.78 * i / nu, a = TAU * j / nv, d = add(mul(n, Math.cos(th)), add(mul(t1, Math.sin(th) * Math.cos(a)), mul(t2, Math.sin(th) * Math.sin(a)))); G.v(add(add(c, mul(n, r * sit)), mul(d, r)), d, [c[0] + n[0] * r * sit, c[1] + n[1] * r * sit, c[2] + n[2] * r * sit, r], bone, MAT.bead, R(), 1); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i0 + i * (nv + 1) + j; G.quad(a, a + 1, a + nv + 2, a + nv + 1); } stats.beads = (stats.beads || 0) + 1; };
    for (const [u, a, r] of [[0.62, 0.42, 0.0105], [0.40, -0.55, 0.0075], [0.30, 0.20, 0.0060], [0.74, -0.20, 0.0050], [0.52, 1.02, 0.0085]]) { const { p, n } = onLoft(thoraxAt, u, a); bead(p, n, r, BONE.body); }
    for (const [u, a, r] of [[0.30, 0.50, 0.0115], [0.52, -0.38, 0.0080], [0.70, 0.72, 0.0095], [0.60, 1.25, 0.0065], [0.82, -0.15, 0.0055]]) { const { p, n } = onLoft(abdomenAt, u, a); bead(p, n, r, BONE.abd); }
    { const q = wingFrame(new THREE.Quaternion(), { fold: 1 }), wv = new THREE.Vector3(), wn = new THREE.Vector3();
      for (const [sx, x, z, r] of [[1, 0.46, -0.06, 0.0100], [1, 0.66, 0.03, 0.0070], [1, 0.30, -0.11, 0.0058], [1, 0.80, -0.07, 0.0082], [-1, 0.52, -0.02, 0.0090], [-1, 0.72, -0.10, 0.0062]]) { wv.set(x * WL, 0, z * WL).applyQuaternion(q); wn.set(0, 1, 0).applyQuaternion(q);
        bead([sx * (HINGE[0] + wv.x), HINGE[1] + wv.y, HINGE[2] + wv.z], [sx * wn.x, wn.y, wn.z], r, BONE.body); } } }
  const geo = G.build(); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.6); geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1.6, -1.6, -1.6), new THREE.Vector3(1.6, 1.6, 1.6));
  stats.triangles = G.I.length / 3; stats.vertices = G.n; return { geo, stats };
}

// ---- THE WING: its outline (span 0 .. 1 from the root, z towards the leading edge), shared by the mesh and by the drawing of its veins (shade.js) -----------------
const cubic = pts => x => { let i = 0; while (i < pts.length - 2 && pts[i + 1][0] < x) i++; const a = pts[i], b = pts[i + 1], t = clamp((x - a[0]) / (b[0] - a[0])), m = j => { const p = pts[Math.max(0, j - 1)], q = pts[Math.min(pts.length - 1, j + 1)]; return (q[1] - p[1]) / (q[0] - p[0]); }, h = b[0] - a[0], t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * m(i) + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * h * m(i + 1); };
const LEAD0 = cubic([[0, 0.016], [0.05, 0.042], [0.15, 0.082], [0.30, 0.114], [0.50, 0.136], [0.70, 0.138], [0.84, 0.118], [0.93, 0.082], [0.985, 0.036], [1.0, 0.0]]);
const TRAIL0 = cubic([[0, -0.016], [0.035, -0.070], [0.085, -0.108], [0.130, -0.094], [0.19, -0.130], [0.30, -0.196], [0.45, -0.232], [0.60, -0.230], [0.75, -0.198], [0.87, -0.140], [0.95, -0.078], [0.99, -0.030], [1.0, 0.0]]);
const tipR = x => Math.sqrt(Math.max(0, 1 - Math.pow(sm(0.90, 1.0, x), 6)));      // (the tip is round, not a point)
export const wingLead = x => LEAD0(clamp(x)) * tipR(x) + 0.0, wingTrail = x => TRAIL0(clamp(x)) * tipR(x);
export const WING_Z = [-0.25, 0.16];      // what the drawing covers across
export const WING_EDGE = [0.013, 0.008];      // how far the mesh reaches past the outline: before the leading edge, behind the hind edge
export function buildWing({ detail = 1 } = {}) {
  const nx = Math.round(48 * detail), nz = Math.round(18 * detail), P = [], UV = [], I = [];      // (a wing is all but flat: 1,700 triangles; thirty-two of them are drawn while it beats)
  for (let i = 0; i <= nx; i++) { const x = Math.pow(i / nx, 0.9) * 1.012, zl = wingLead(x) + WING_EDGE[0], zt = wingTrail(x) - WING_EDGE[1];
    for (let j = 0; j <= nz; j++) { const z = lerp(zt, zl, j / nz), y = 0.030 * x * (1 - x) * (0.6 - (z + 0.05) * 2.2) - 0.25 * (z + 0.02) * (z + 0.02) * (0.3 + x);      // a little camber and washout
      P.push(x * WL, y * WL, z * WL); UV.push(x, (z - WING_Z[0]) / (WING_Z[1] - WING_Z[0])); } }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j; I.push(a, a + 1, a + nz + 2, a, a + nz + 2, a + nz + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2.0); return { geo: g, triangles: I.length / 3 };
}

// ---- POSING: bones from a pose ------------------------------------------------------------------------------------------------------------------------------------
const V = () => new THREE.Vector3(), _x = V(), _y = V(), _z = V(), _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** the matrix of a piece that lies from a to b (its +Y), its +Z turned towards `ref` */
function along(M, a, b, ref) { _y.subVectors(b, a).normalize(); _z.copy(ref).addScaledVector(_y, -ref.dot(_y)); if (_z.lengthSq() < 1e-10) _z.set(0.3, 0.2, 0.9).addScaledVector(_y, -_y.dot(_z)); _z.normalize(); _x.crossVectors(_y, _z); M.makeBasis(_x, _y, _z); M.setPosition(a); return M; }
const about = (M, pivot, e) => { M.makeRotationFromEuler(e); _a.set(pivot[0], pivot[1], pivot[2]); _b.copy(_a).applyMatrix4(M); M.setPosition(_a.x - _b.x, _a.y - _b.y, _a.z - _b.z); return M; };
/** where a leg's pieces go for a toe that stands at `toe` on the surface (the fly's own frame): the ankle, the three ways the tarsus points, the knee's pole */
export function standLeg(k, toe, { beta = 0.90, kneeUp = 1, lift = 0 } = {}) { const i = k >> 1, sx = k & 1 ? -1 : 1, L = LEG[i], T = [sx * (L.hip[0] + L.cox[0]), L.hip[1] + L.cox[1], L.hip[2] + L.cox[2]], t = [toe[0], toe[1] + 0.006 + lift, toe[2]];
  const dh = nrm([t[0] - T[0], 0, t[2] - T[2]]), p2 = [t[0] - dh[0] * L.lc, t[1] + 0.006, t[2] - dh[2] * L.lc], p1 = [p2[0] - dh[0] * L.lb, p2[1] + 0.002, p2[2] - dh[2] * L.lb], A = [p1[0] - dh[0] * L.la * Math.cos(beta), p1[1] + L.la * Math.sin(beta), p1[2] - dh[2] * L.la * Math.cos(beta)];
  return { A, d: [nrm(sub(p1, A)), nrm(sub(p2, p1)), nrm(sub(t, p2))], pole: [dh[0] * 0.25, kneeUp, dh[2] * 0.25] }; }
/** a foreleg held up before the face and rubbed on the other: ph = the rub's phase (radians), amp its stroke */
export function groomLeg(k, ph, amp = 1) { const sx = k & 1 ? -1 : 1, s = Math.sin(ph) * sx, c = Math.cos(ph) * sx, A = [sx * (0.050 + 0.004 * c * amp), -0.100 + 0.010 * c * amp, 0.545 + 0.028 * s * amp], g = nrm([-sx * 0.42, -0.10 + 0.05 * c * amp, 0.90]);
  return { A, d: [g, nrm([g[0] * 1.15, g[1] - 0.10, g[2]]), nrm([g[0] * 1.3, g[1] - 0.22, g[2]])], pole: [sx * 1.0, 0.55, -0.1] }; }
/** a leg in flight: fore tucked under the head, the others trailing; `kick` 0..1: thrown straight back and down (the jump's push) */
export function flightLeg(k, kick = 0) { const i = k >> 1, sx = k & 1 ? -1 : 1; const F = [{ A: [0.052, -0.168, 0.300], g: [0.02, -0.45, -0.89], pole: [0.5, -0.2, 0.7] }, { A: [0.128, -0.186, 0.020], g: [0.06, -0.34, -0.93], pole: [0.6, 0.1, -0.5] }, { A: [0.100, -0.142, -0.400], g: [0.04, -0.20, -0.98], pole: [0.5, 0.2, -0.7] }][i],
    K = [{ A: [0.085, -0.300, 0.300], g: [0.05, -0.90, -0.40] }, { A: [0.200, -0.500, -0.120], g: [0.08, -0.95, -0.30] }, { A: [0.170, -0.440, -0.380], g: [0.05, -0.85, -0.50] }][i];
  const A = [sx * lerp(F.A[0], K.A[0], kick), lerp(F.A[1], K.A[1], kick), lerp(F.A[2], K.A[2], kick)], g = nrm([sx * lerp(F.g[0], K.g[0], kick), lerp(F.g[1], K.g[1], kick), lerp(F.g[2], K.g[2], kick)]);
  const P0 = [sx * F.pole[0], F.pole[1], F.pole[2]], P1 = [sx * 0.9, 0.45, i === 2 ? -0.5 : 0.2];      // (tucked: the knees lie along the body; kicked: out and up)
  return { A, d: [g, nrm([g[0], g[1] + 0.12, g[2] - 0.10]), nrm([g[0], g[1] + 0.25, g[2] - 0.22])], pole: [lerp(P0[0], P1[0], kick), lerp(P0[1], P1[1], kick), lerp(P0[2], P1[2], kick)] }; }
export const blendLeg = (p, q, u) => (u <= 0 ? p : u >= 1 ? q : { A: [lerp(p.A[0], q.A[0], u), lerp(p.A[1], q.A[1], u), lerp(p.A[2], q.A[2], u)], d: [0, 1, 2].map(j => nrm([lerp(p.d[j][0], q.d[j][0], u), lerp(p.d[j][1], q.d[j][1], u), lerp(p.d[j][2], q.d[j][2], u)])), pole: [lerp(p.pole[0], q.pole[0], u), lerp(p.pole[1], q.pole[1], u), lerp(p.pole[2], q.pole[2], u)] });

/** THE LEFT WING'S FRAME for a state: fold 1 = at rest over its back; else the beat: stroke (radians, + = forward and down), dev, pitch (the wing's turn about its span) */
export const WINGREST = { sweep: 0.42, roof: 0.34, rise: 0.045 }, STROKE_TILT = 0.62;
const _w = { x: V(), y: V(), z: V(), el: V(1, 0, 0), ef: V(), ns: V(), em: V(), m: new THREE.Matrix4(), q0: new THREE.Quaternion(), q1: new THREE.Quaternion() };
export function wingFrame(out, { fold = 1, stroke = 0, dev = 0, pitch = 1.0, roof = WINGREST.roof, sweep = WINGREST.sweep } = {}) {
  const w = _w;
  // at rest: the span back and out, the leading edge outward and a little down (the wings lie like a low roof)
  w.x.set(Math.sin(sweep), WINGREST.rise, -Math.cos(sweep)).normalize(); w.z.set(Math.cos(sweep), 0, Math.sin(sweep)); w.y.crossVectors(w.z, w.x).normalize(); w.z.crossVectors(w.x, w.y).normalize();
  w.z.multiplyScalar(Math.cos(roof)).addScaledVector(w.y, -Math.sin(roof)); w.y.crossVectors(w.z, w.x).normalize(); w.q0.setFromRotationMatrix(w.m.makeBasis(w.x, w.y, w.z));
  if (fold >= 1) return out.copy(w.q0);
  // beating: the stroke plane holds `el` (sideways) and `ef` (forward and down); `ns` is its normal (up and forward)
  w.ef.set(0, -Math.sin(STROKE_TILT), Math.cos(STROKE_TILT)); w.ns.set(0, Math.cos(STROKE_TILT), Math.sin(STROKE_TILT));
  w.x.copy(w.el).multiplyScalar(Math.cos(stroke)).addScaledVector(w.ef, Math.sin(stroke)); w.em.copy(w.el).multiplyScalar(-Math.sin(stroke)).addScaledVector(w.ef, Math.cos(stroke));
  w.x.multiplyScalar(Math.cos(dev)).addScaledVector(w.ns, Math.sin(dev)).normalize(); w.z.copy(w.em).multiplyScalar(Math.cos(pitch)).addScaledVector(w.ns, Math.sin(pitch)); w.z.addScaledVector(w.x, -w.z.dot(w.x)).normalize(); w.y.crossVectors(w.z, w.x).normalize();
  w.q1.setFromRotationMatrix(w.m.makeBasis(w.x, w.y, w.z)); return fold <= 0 ? out.copy(w.q1) : out.copy(w.q1).slerp(w.q0, fold);
}

export function makePoser(bones /* Matrix4[NB] */, wings /* InstancedMesh | null */, NW /* blur copies a side */) {
  const hipV = V(), T = V(), A = V(), K = V(), P1 = V(), P2 = V(), P3 = V(), pole = V(), e = V(), ref = V(), wm = new THREE.Matrix4(), ws = new THREE.Vector3(1, 1, 1), wp = V(), wq = new THREE.Quaternion(), mir = new THREE.Matrix4().makeScale(-1, 1, 1);
  return function pose(S) {
    bones[BONE.body].identity();
    { const h = S.head || [0, 0, 0]; _e.set(h[1], h[0], h[2], 'YXZ'); about(bones[BONE.head], NECK, _e); }
    { _e.set(S.abd || 0, 0, 0, 'XYZ'); about(bones[BONE.abd], WAIST, _e); }
    // the mouth hangs from the head's underside; the feelers from the middle of its face; the balancers under the wings' roots (they beat against the wings in flight)
    { const pr = S.prob ?? 0.25; _e.set(PI - 0.50 + 0.55 * pr, 0, 0, 'XYZ'); _m.makeRotationFromEuler(_e); _m.scale(_a.set(1, 0.55 + 0.45 * pr, 1)); _m.setPosition(0, -0.070, 0.418); bones[BONE.prob].multiplyMatrices(bones[BONE.head], _m); }
    for (const sx of [1, -1]) { const tw = (S.ant || [0, 0])[sx > 0 ? 0 : 1]; _e.set(1.30 + tw, sx * 0.20, 0, 'YXZ'); _m.makeRotationFromEuler(_e); _m.setPosition(sx * 0.021, 0.040, 0.458); bones[sx > 0 ? BONE.antL : BONE.antR].multiplyMatrices(bones[BONE.head], _m);
      const hb = (S.halt || [0, 0])[sx > 0 ? 0 : 1]; _e.set(-0.7 + hb, 0, -sx * 1.25, 'ZXY'); _m.makeRotationFromEuler(_e); _m.setPosition(sx * 0.094, 0.035, -0.050); bones[sx > 0 ? BONE.halL : BONE.halR].copy(_m); }
    for (let k = 0; k < 6; k++) { const i = k >> 1, sx = k & 1 ? -1 : 1, L = LEG[i], b = BONE.leg(k), g = S.legs[k];
      hipV.set(sx * L.hip[0], L.hip[1], L.hip[2]); T.set(sx * (L.hip[0] + L.cox[0]), L.hip[1] + L.cox[1], L.hip[2] + L.cox[2]); A.set(g.A[0], g.A[1], g.A[2]); pole.set(g.pole[0], g.pole[1], g.pole[2]);
      // two-bone reach from the coxa's end to the ankle; a target out of reach is met as far as the leg goes
      e.subVectors(A, T); let d = e.length(); const dm = (L.lf + L.lt) * 0.996, dn = Math.abs(L.lf - L.lt) + 0.01; if (d > dm) { e.multiplyScalar(dm / d); d = dm; } else if (d < dn) { e.multiplyScalar(dn / Math.max(d, 1e-6)); d = dn; } e.multiplyScalar(1 / d);
      const x = (L.lf * L.lf - L.lt * L.lt + d * d) / (2 * d), h = Math.sqrt(Math.max(L.lf * L.lf - x * x, 0)); pole.addScaledVector(e, -pole.dot(e)); if (pole.lengthSq() < 1e-8) pole.set(0, 1, 0).addScaledVector(e, -e.y); pole.normalize();
      K.copy(T).addScaledVector(e, x).addScaledVector(pole, h); A.copy(T).addScaledVector(e, d);
      ref.set(sx, 0.2, 0); along(bones[b], hipV, T, ref); along(bones[b + 1], T, K, pole); along(bones[b + 2], K, A, pole);
      P1.copy(A).addScaledVector(_c.set(g.d[0][0], g.d[0][1], g.d[0][2]), L.la); P2.copy(P1).addScaledVector(_c.set(g.d[1][0], g.d[1][1], g.d[1][2]), L.lb); P3.copy(P2).addScaledVector(_c.set(g.d[2][0], g.d[2][1], g.d[2][2]), L.lc);
      ref.set(0, 1, 0); along(bones[b + 3], A, P1, ref); along(bones[b + 4], P1, P2, ref); along(bones[b + 5], P2, P3, ref); }
    if (wings && S.wings) { const n = S.wings.length; wings.count = n; for (let j = 0; j < n; j++) { const W = S.wings[j], sx = W.sx; wp.set(HINGE[0], HINGE[1], HINGE[2]); wm.compose(wp, W.q, ws); if (sx < 0) wm.premultiply(mir); wings.setMatrixAt(j, wm); wings.geometry.attributes.aW.setXYZW(j, W.twist || 0, sx, W.w ?? 1, W.ph ?? 0); }
      wings.instanceMatrix.needsUpdate = true; wings.geometry.attributes.aW.needsUpdate = true; void NW; }
  };
}
