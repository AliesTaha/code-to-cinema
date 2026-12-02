// lamps.js (v11 r3 open2, system `metro`). THE CITY'S OWN LAMPS. `metro` makes no three.js light (the bible, Amendment A): a lamp is
//   (1) a shining glass in its fixture (pushed into the city's geometry: a vertex's aEm). ROUND 2: its glass is marked (kit.js thin): the material never lets it be
//       under three pixels across (it grows and dims): a thin emitter that crosses the pixel rows of a moving frame was a ladder of dark lines (the critic's finding 2);
//   (2) light BAKED into the vertices of the city that does not move (aLit): the steel and concrete round a lamp are lit by it for nothing, in every frame;
//   (3) a ball of lit haze round it: a glow card in rig.late, turned to the lens every sub-frame. ROUND 2: its level is the lamp's own candelas scattered by the wet
//       air (radiance = sigma x cd / (4 x distance from the lamp), cut to the card), and a card is never smaller than GLOW.minPx on the screen;
//   (4) for the eight nearest the lens, a glint on wet steel (mat.js: specular only);
//   (5) ROUND 2: THE POOL IT THROWS on the yard, the helmets and the files: metro/pools.js (additive, in rig.late: no light is made).
//       ROUND 3 (the critic's finding 1: "the light on the yard ends in a ruled line on every pier"): the pool's light is ONE FUNCTION (POOL, poolOf, poolShape below), used
//       twice: by the pools' shader for whatever is not `metro`'s (the yard, the files, a mast's foot), and by the bake for `metro`'s own piers, which stand in the pools:
//       a pier's foot and its shaft are lit by the same lamps through the same function, with the pier's own concrete under the light. Nothing is cut at a height any more.
// Also baked: the bounce of the yard's four mast floods off the wet concrete (it is what lights the bridge's belly: warm, from below), the wall's glow, and (round 2,
// in aLit's fourth number) what THE EYE's lit face throws on the steel round it (the material multiplies it by the eye's level of the frame: it dims when it blinks).
import * as THREE from 'three';
import { lateMaterial } from '../late.js';
import { YARD, WALL } from '../map.js';
import { PIERS, inPier } from './plan.js';

export const COL = { sodium: [1.0, 0.60, 0.24], cold: [0.80, 0.90, 1.0], white: [0.84, 0.92, 1.0], red: [1.0, 0.045, 0.03], amber: [1.0, 0.62, 0.2] };
const CLASS = ['sodium', 'cold', 'red'];
/** the haze round a lamp: sigma = how much of a lamp's light a metre of this wet air sends to the lens (the night's own haze is 0.0034 a metre: `air`; round a lamp, after
 *  rain, over wet steel, it is three times that); core = the nearest the sight line is taken to pass the lamp (m); minPx = a card's least radius on a 1080 frame */
export const GLOW = { sigma: 0.024, core: 0.07, minPx: 9, maxLevel: 250 };

export class Lamps {
  constructor() { this.list = []; this.area = []; }
  /** p [x, y, z] (O2 m), col (a name of COL), rad (radiance of its glass), cd (what it throws: candela), dir (its axis), cone (half angle, radians: beyond it nothing),
   *  size (m: how big its glass is seen: for the tables), glow [radius m, level], kind (a word for the tables), pool (1: it throws a pool on the yard: pools.js) */
  add(L) { const l = { col: 'sodium', rad: 80, cd: 300, dir: [0, -1, 0], cone: 1.45, size: 0.3, glow: [2.2, 1], kind: 'lamp', pool: 0, ...L }; l.range = Math.min(Math.sqrt(l.cd / 0.12), 26); this.list.push(l); return l; }
  /** a lit FACE that lights what stands round it (a great screen): { p (its middle), n (the way it looks, unit), w, h (m), rad (its radiance as a sheet of light, cell units), reach (m) } */
  addArea(A) { this.area.push({ reach: 40, ...A }); return A; }
}

/** Fixtures: geometry into g (metro/kit.js Geo) and the lamp into `lamps`. Each returns the lamp. */
export const FIX = {
  /** a bulkhead work lamp under a deck: a pressed-steel body, a long glass, a wire guard. p = the middle of its glass; `along` = 'x' or 'z' */
  bulk(g, lamps, p, { along = 'x', len = 0.9, col = 'sodium', rad = 90, cd = 260, glow = [2.6, 1], out = false, pool = 0 } = {}) { const [x, y, z] = p, a = along === 'x', hw = a ? len / 2 : 0.09, hd = a ? 0.09 : len / 2;
    g.mat('steelDark').box(x - hw - 0.05, y + 0.02, z - hd - 0.05, x + hw + 0.05, y + 0.12, z + hd + 0.05); if (out) g.mat('glass'); else g.mat('lamp').glow(COL[col], rad); const n0 = g.n; g.box(x - hw, y - 0.035, z - hd, x + hw, y + 0.02, z + hd, 63 & ~8);
    if (!out) g.thin(n0, [x, y + 0.02, z], a ? [1, 0, 0] : [0, 0, 1], 0.045);      // (it grows DOWN and out from its seat: its body is over it)
    g.mat('galv'); for (const k of [-0.6, 0, 0.6]) { const o = k * (a ? hw : hd); if (a) g.tube([x + o, y + 0.02, z - hd - 0.03], [x + o, y - 0.07, z], 0.006, 3).tube([x + o, y - 0.07, z], [x + o, y + 0.02, z + hd + 0.03], 0.006, 3); else g.tube([x - hw - 0.03, y + 0.02, z + o], [x, y - 0.07, z + o], 0.006, 3).tube([x, y - 0.07, z + o], [x + hw + 0.03, y + 0.02, z + o], 0.006, 3); }
    return out ? null : lamps.add({ p: [x, y - 0.04, z], col, rad, cd, cone: 1.4, size: len, glow, kind: 'work', pool }); },      // (out: its lamp has failed: the fixture hangs there dark)
  /** a bare tube in a trough reflector (cold): p = its middle, `along` its axis */
  tube(g, lamps, p, { along = 'z', len = 1.5, col = 'cold', rad = 80, cd = 150, glow = [2.2, 0.8], trough = true, pool = 0 } = {}) { const [x, y, z] = p, a = along === 'x', hw = a ? len / 2 : 0.05, hd = a ? 0.05 : len / 2, ax = a ? [1, 0, 0] : [0, 0, 1];
    // (its trough is lit by it: a strip 18 cm wide and a quarter as bright. Far out of focus a bare tube is a line, and the engine's lens makes a rosette of a line; a strip comes out a disc)
    const tw = a ? 0 : 0.09, td = a ? 0.09 : 0; g.mat('galvDark').box(x - hw - 0.04 - tw, y + 0.035, z - hd - 0.04 - td, x + hw + 0.04 + tw, y + 0.08, z + hd + 0.04 + td, 63 & ~4);
    if (trough) { const n0 = g.n; g.mat('lamp').glow(COL[col], rad * 0.25).box(x - hw - tw, y + 0.03, z - hd - td, x + hw + tw, y + 0.035, z + hd + td, 4); g.thin(n0, [x, y + 0.035, z], null, 0.09); }      // (its underside alone shines: its 5 mm edges were emitters a hair thin, and combed as the lens went under them. ROUND 3, the critic's finding 3: it is marked as a ROUND glass now: seen end-on from the yard, 60 m off and 6 degrees under it, a strip 1.8 m long that grew only sideways was 3.5 px high, thinner than the 4.5 px every other glass is kept at, and its streak in the tilt carried twice the rungs of the bridge's lamps: it now grows about its middle)
    g.mat('lamp').glow(COL[col], rad); const n1 = g.n; if (a) g.tube([x - hw, y, z], [x + hw, y, z], 0.022, 5, 3); else g.tube([x, y, z - hd], [x, y, z + hd], 0.022, 5, 3); g.thin(n1, [x, y, z], ax, 0.022);
    return lamps.add({ p: [x, y, z], col, rad, cd, cone: 1.4, size: len, glow, kind: 'tube', pool }); },
  /** a flood on a bracket: p = its glass, aimed along dir (it tips its glass that way) */
  flood(g, lamps, p, { dir = [0, -1, 0], w = 0.55, h = 0.4, col = 'sodium', rad = 96, cd = 2600, glow = [4.5, 1.6], cone = 1.15, pool = 0 } = {}) { const [x, y, z] = p, d = new THREE.Vector3(...dir).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d), m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
    g.at(m).mat('steelDark').box(-w / 2 - 0.04, 0.0, -h / 2 - 0.04, w / 2 + 0.04, 0.2, h / 2 + 0.04).mat('lamp').glow(COL[col], rad); const n0 = g.n; g.box(-w / 2, -0.02, -h / 2, w / 2, 0.0, h / 2, 4).at(null); g.thin(n0, [x, y, z], null, Math.min(w, h) / 2);
    return lamps.add({ p: [x + d.x * 0.03, y + d.y * 0.03, z + d.z * 0.03], col, rad, cd, dir: [d.x, d.y, d.z], cone, size: Math.max(w, h), glow, kind: 'flood', pool }); },
  /** a red warning lamp: a small globe on a stub */
  beacon(g, lamps, p, { r = 0.16, rad = 90, glow = [1.6, 0.9] } = {}) { const [x, y, z] = p; g.mat('steelDark').tube([x, y - 0.3, z], [x, y - r * 0.6, z], 0.04, 5).mat('lamp').glow(COL.red, rad); const n0 = g.n; g.ball([x, y, z], r, 8); g.thin(n0, p, null, r);
    return lamps.add({ p, col: 'red', rad, cd: 60, cone: 3.2, size: r * 2, glow, kind: 'beacon' }); },
  /** a small cold lamp on a post or a wall (a well-glass fitting) */
  well(g, lamps, p, { col = 'cold', rad = 70, cd = 160, glow = [1.5, 0.7], pool = 0 } = {}) { const [x, y, z] = p; g.mat('steelDark').tube([x, y + 0.07, z], [x, y + 0.14, z], 0.07, 6, 3).mat('lamp').glow(COL[col], rad); const n0 = g.n; g.ball([x, y, z], 0.075, 8, false, 1.2); g.thin(n0, p, null, 0.075);
    return lamps.add({ p, col, rad, cd, cone: 3.2, size: 0.15, glow, kind: 'well', pool }); },
  /** (round 2) a pane of light that is no lamp of the tables' kind: a lit strip, a diffuser, a cabin's window. Pushes box [x0, y0, z0, x1, y1, z1] (faces) shining with col x rad and marks it
   *  so that it is never under three pixels across. Returns nothing (give it a lamp of its own with lamps.add if it throws light) */
  pane(g, b, col, rad, faces = 63) { g.mat('lamp').glow(Array.isArray(col) ? col : COL[col], rad); const n0 = g.n; g.box(b[0], b[1], b[2], b[3], b[4], b[5], faces); thinAuto(g, n0); return g; } };

/** (round 2) mark what was pushed since n0 as one glass, its axis and its size read from its own box (see kit.js thin) */
export function thinAuto(g, n0) { if (g.n <= n0) return g; const P = g.pos, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = n0; i < g.n; i++) for (let k = 0; k < 3; k++) { const v = P[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const d = [0, 1, 2].map(k => [hi[k] - lo[k], k]).sort((a, b) => b[0] - a[0]), c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  if (d[0][0] >= 2.5 * d[1][0]) { const a = [0, 0, 0]; a[d[0][1]] = 1; g.thin(n0, c, a, Math.max(d[1][0] / 2, 0.004)); } else g.thin(n0, c, null, Math.max(d[1][0] / 2, 0.004)); return g; }

// ---- ROUND 3: THE POOL A LAMP THROWS, AS ONE FUNCTION ------------------------------------------------------------------------------------------------------------------
/** y0, top: the pool's light is whole up to y0 metres over the ground and fades to nothing at `top` (it never reaches the steel over the lamps' heads: the bake lights
 *  that); fill: the share of the light that reaches a surface whatever way it faces (what the lit yard throws back up at it); gain, rho: the level on the yard (as in
 *  round 2: a lamp's candela x pool x gain, on a ground of reflectance rho); pier: what `metro`'s own concrete takes of that level through the bake (its albedo is
 *  about 0.15, the yard's 0.065: at 0.35 a pier's lit face is a little under the ground beside it, as an upright face under a high lamp is). */
export const POOL = { y0: 2.4, top: 7.0, fill: 0.3, gain: 10, rho: 0.065, pier: 0.35, eyeRad: 25, eyeGain: 4, max: 48 };
/** where a lamp's pool lies: its middle [x, z], its radius (beyond 1.3 heights a lamp that shines down gives a fifth of what it gives under itself: the pool ends there), the cosine of its cone */
export function poolOf(l) { const h = Math.max(l.p[1], 1), dy = Math.min(l.dir[1], -0.3), t = h / -dy; return { c: [l.p[0] + l.dir[0] * t * 0.6, l.p[2] + l.dir[2] * t * 0.6], r: Math.min(20, h * 1.3 + 1.5), cosC: Math.cos(Math.min(l.cone, 1.5)) }; }
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** what a lamp l (q = poolOf(l)) sends to the point (x, y, z) whose surface looks along (nx, ny, nz), without its level: cone x rim x height x cosine / distance squared.
 *  THE SAME ARITHMETIC AS pools.js poolLight (GLSL): change both or neither. */
export function poolShape(l, q, x, y, z, nx, ny, nz) { if (y > POOL.top) return 0; const rim = 1 - ss(0.72, 1.0, Math.hypot(x - q.c[0], z - q.c[1]) / q.r); if (rim <= 0) return 0;
  const dx = l.p[0] - x, dy = l.p[1] - y, dz = l.p[2] - z, r2 = dx * dx + dy * dy + dz * dz, il = 1 / Math.sqrt(r2), ca = -(dx * l.dir[0] + dy * l.dir[1] + dz * l.dir[2]) * il, cone = ss(q.cosC, q.cosC + (1 - q.cosC) * 0.45, ca);
  const up = Math.max(dy * il, 0), nl = Math.max((nx * dx + ny * dy + nz * dz) * il, 0), W = 1 - ss(POOL.y0, POOL.top, y);
  return cone * rim * W * (nl + (up - nl) * POOL.fill) / Math.max(r2, 6.0); }

/** The light that never changes, at every vertex of g: Uint16 x 4 (rgb x 64 = irradiance; a x 64 = what the lit faces of lamps.area throw on it). */
export function bake(g, lamps, { bounce = true, wallGlow = [0.50, 0.55, 0.60], pools = true, poolGain = POOL.gain } = {}) {
  const n = g.n, out = new Uint16Array(n * 4), P = g.pos, N = g.nor, cell = 8, grid = new Map(), key = (i, j, k) => (i + 512) + (j + 512) * 1024 + (k + 512) * 1048576;
  for (const l of lamps.list) { const r = l.range, i0 = Math.floor((l.p[0] - r) / cell), i1 = Math.floor((l.p[0] + r) / cell), j0 = Math.floor((l.p[1] - r) / cell), j1 = Math.floor((l.p[1] + r) / cell), k0 = Math.floor((l.p[2] - r) / cell), k1 = Math.floor((l.p[2] + r) / cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) { const q = key(i, j, k); let a = grid.get(q); if (!a) grid.set(q, a = []); a.push(l); } }
  const masts = YARD.masts, SOD = COL.sodium, RHO = 0.11, CD = 30000, cc = Math.cos, lampCos = new Map(); for (const l of lamps.list) lampCos.set(l, [cc(Math.min(l.cone, Math.PI)), cc(Math.min(l.cone * 0.7, Math.PI))]);
  // (ROUND 3) the lamps that throw a pool, and where: a vertex of a pier that stands in a pool takes that pool's light here (the pools' shader leaves the piers alone)
  const PL = new Map(); if (pools) for (const l of lamps.list) if (l.pool > 0) PL.set(l, poolOf(l));
  // the lit faces: a few points on each, each a small Lambert emitter
  const AREA = lamps.area.map(A => { const nn = A.n, rt = [nn[2], 0, -nn[0]], rl = Math.hypot(rt[0], rt[2]) || 1, R = [rt[0] / rl, 0, rt[2] / rl], U = [nn[1] * R[2] - nn[2] * R[1], nn[2] * R[0] - nn[0] * R[2], nn[0] * R[1] - nn[1] * R[0]], pts = [], nu = 6, nv = 3;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u = ((i + 0.5) / nu - 0.5) * A.w, v = ((j + 0.5) / nv - 0.5) * A.h; pts.push([A.p[0] + R[0] * u + U[0] * v, A.p[1] + R[1] * u + U[1] * v, A.p[2] + R[2] * u + U[2] * v]); }
    return { A, pts, dA: A.w * A.h / (nu * nv) }; });
  for (let v = 0; v < n; v++) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx = N[v * 3] / 127, ny = N[v * 3 + 1] / 127, nz = N[v * 3 + 2] / 127; let r = 0, gg = 0, b = 0, ea = 0;
    const a = grid.get(key(Math.floor(x / cell), Math.floor(y / cell), Math.floor(z / cell)));
    const pier = PL.size > 0 && y > PIERS.ground && y < POOL.top && inPier(x, z);
    if (a) for (const l of a) { const dx = l.p[0] - x, dy = l.p[1] - y, dz = l.p[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.range * l.range) continue; const d = Math.sqrt(d2) || 1e-3, lx = dx / d, ly = dy / d, lz = dz / d;
      const nl = Math.max(0, (nx * lx + ny * ly + nz * lz) * 0.8 + 0.2), ca = -(lx * l.dir[0] + ly * l.dir[1] + lz * l.dir[2]), [c0, c1] = lampCos.get(l), cone = l.cone >= 3.1 ? 1 : Math.min(1, Math.max(0, (ca - c0) / Math.max(c1 - c0, 1e-3)));
      const fall = 1 - Math.min(1, Math.max(0, (d - l.range * 0.6) / (l.range * 0.4))), c = COL[l.col]; let e = l.cd * nl * cone * fall / Math.max(d2, 0.7);
      // (ROUND 3: round 2 faded this out under 2.4 m "to make room for the pool", and the pool lit only what was under 2.23 m: two lights of different strength met at a ruled
      //  line on every pier. A pier now takes the lamp whole, and on top of it the pool's own light by the pool's own function, with the pier's concrete under it)
      if (pier) { const q = PL.get(l); if (q) e += l.cd * l.pool * poolGain * POOL.pier * poolShape(l, q, x, y, z, nx, ny, nz); }
      r += c[0] * e; gg += c[1] * e; b += c[2] * e; }
    if (bounce && y > 1.5 && z > 6 && z < 80) { let e = 0; for (const m of masts) { const rx = x - m[0], rz = z - m[2], h = m[1], rr = Math.hypot(rx, rz), t = rr / h; if (t > 1.9) continue; e += CD * h / Math.pow(h * h + rr * rr, 1.5) * (1 - Math.min(1, Math.max(0, (t - 1.2) / 0.7))); }
      e *= RHO * Math.max(0, 0.22 - 0.78 * ny) * Math.min(1, 9 / Math.max(y, 9)); r += SOD[0] * e; gg += SOD[1] * e; b += SOD[2] * e; }      // (what looks down sees the whole lit yard; what stands sees a strip of it)
    if (wallGlow && z < WALL.z - 0.5) { const e = Math.PI * 0.5 * Math.max(0, 0.15 + 0.85 * nz) * Math.min(1, 60 / Math.max(WALL.z - z, 20)); r += wallGlow[0] * e; gg += wallGlow[1] * e; b += wallGlow[2] * e; }
    for (const S of AREA) { const A = S.A, cx = x - A.p[0], cy = y - A.p[1], cz = z - A.p[2], c2 = cx * cx + cy * cy + cz * cz; if (c2 > A.reach * A.reach) continue; if (cx * A.n[0] + cy * A.n[1] + cz * A.n[2] < -0.3) continue; let e = 0;
      for (const q of S.pts) { const dx = q[0] - x, dy = q[1] - y, dz = q[2] - z, d2 = Math.max(dx * dx + dy * dy + dz * dz, 0.6), d = Math.sqrt(d2), co = -(dx * A.n[0] + dy * A.n[1] + dz * A.n[2]) / d, ci = (nx * dx + ny * dy + nz * dz) / d; if (co <= 0) continue; e += co * Math.max(0, ci * 0.85 + 0.15) / d2; }
      ea += A.rad * S.dA * e * (1 - Math.min(1, Math.max(0, (Math.sqrt(c2) - A.reach * 0.6) / (A.reach * 0.4)))); }
    out[v * 4] = Math.min(65535, r * 1023.98); out[v * 4 + 1] = Math.min(65535, gg * 1023.98); out[v * 4 + 2] = Math.min(65535, b * 1023.98); out[v * 4 + 3] = Math.min(65535, ea * 1023.98); }
  return out;
}

/** The glows: one mesh a colour for rig.late. update(camPos (O2), pxPerRad (the frame's pixels a radian: its height / (2 tan(half the vertical angle))), scale) turns every card to
 *  the lens, never lets one be smaller than GLOW.minPx (of a 1080 frame) and keeps its light when it grows. */
export function makeGlows(lamps, { sigma = GLOW.sigma } = {}) {
  const sets = CLASS.map(name => { const L = lamps.list.filter(l => !l.noGlow && (l.col === name || (name === 'cold' && l.col === 'white') || (name === 'sodium' && l.col === 'amber'))), n = L.length; if (!n) return null;
    const pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = new Uint32Array(n * 6); for (let i = 0; i < n; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    // the haze round a lamp: what a metre of wet air sends to the lens of the lamp's own light, along a sight line that passes it at r (in card radii): the whole part of
    // the card's u holds sigma x cd / R x 16 (R = its radius, m): radiance = that / (2 pi r) x atan(sqrt(1 - r r) / r): a ball of light, brightest at the lamp, gone at the card's rim
    const mat = lateMaterial({ color: COL[name], soft: 1.2, body: `float lateShape() { float lv = floor(vUv.x) / 16.0; vec2 q = vec2(fract(vUv.x), vUv.y) * 2.0 - 1.0; float r = max(length(q), ${(0.035).toFixed(3)}); float w = 1.0 - r * r; return lv / (6.2832 * r) * atan(sqrt(max(w, 0.0)), r) * w * (1.0 - smoothstep(0.75, 1.0, r)); }` });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = 'open2-metro-glow-' + name; return { L, pos, uv, mesh: m, attr: g.attributes.position, uattr: g.attributes.uv }; }).filter(Boolean);
  const r = new THREE.Vector3(), u = new THREE.Vector3(), f = new THREE.Vector3();
  return { meshes: sets.map(s => s.mesh), count: sets.reduce((a, s) => a + s.L.length, 0),
    update(cam, pxPerRad = 1067, scale = 1) { const minR = GLOW.minPx * (pxPerRad / 1067) / pxPerRad;      // (the least radius, in radians)
      for (const s of sets) { const P = s.pos, U = s.uv; for (let i = 0; i < s.L.length; i++) { const l = s.L[i], p = l.p, dist = Math.hypot(cam[0] - p[0], cam[1] - p[1], cam[2] - p[2]), R0 = l.glow[0] * scale, R = Math.max(R0, minR * dist), k = R0 / R;
          f.set(cam[0] - p[0], cam[1] - p[1], cam[2] - p[2]).normalize(); r.set(f.z, 0, -f.x); if (r.lengthSq() < 1e-6) r.set(1, 0, 0); r.normalize().multiplyScalar(R); u.crossVectors(f, r).normalize().multiplyScalar(R);
          const o = i * 12, cx = p[0] + f.x * 0.25, cy = p[1] + f.y * 0.25 - R0 * 0.18, cz = p[2] + f.z * 0.25;      // (a lamp that shines down: its ball hangs a little under it)
          P[o] = cx - r.x - u.x; P[o + 1] = cy - r.y - u.y; P[o + 2] = cz - r.z - u.z; P[o + 3] = cx + r.x - u.x; P[o + 4] = cy + r.y - u.y; P[o + 5] = cz + r.z - u.z; P[o + 6] = cx + r.x + u.x; P[o + 7] = cy + r.y + u.y; P[o + 8] = cz + r.z + u.z; P[o + 9] = cx - r.x + u.x; P[o + 10] = cy - r.y + u.y; P[o + 11] = cz - r.z + u.z;
          const lv = Math.min(4000, Math.round(Math.min(GLOW.maxLevel, sigma * l.cd * (l.glow[1] ?? 1) * (l.cone >= 3.1 ? 1 : (1 - Math.cos(l.cone)) / 2 + 0.25) / R0) * k * k * 16)), q = i * 8; U[q] = lv + 0.02; U[q + 1] = 0.02; U[q + 2] = lv + 0.98; U[q + 3] = 0.02; U[q + 4] = lv + 0.98; U[q + 5] = 0.98; U[q + 6] = lv + 0.02; U[q + 7] = 0.98; }
        s.attr.needsUpdate = true; s.uattr.needsUpdate = true; } } };
}
