// hall.js: the Halden records hall, the film's one hero environment. A brutalist hall in board-formed concrete, built in the 1950s and
//   never renovated: a 26 m nave under a coffered ceiling at 15 m, two rows of chamfered 1.2 m columns that flare through haunches into
//   deep downstand beams, 5 m side aisles under a gallery (solid balustrade, steel handrail), slit windows in deep splayed reveals at
//   gallery level, a massive concrete frame for the telescreen above a three-step dais, and steel double doors standing open on a
//   cold-lit lobby. Dressing: ducts, conduit, junction boxes, horn loudspeakers, panning cameras, stencilled bay numbers, cloth banners
//   with the Halden mark (a ring and its iris cut by a vertical slit) under trough lamps, enamel pendant lamps, amber bulkhead lamps,
//   heating pipes and filing cabinets on the galleries, service doors under them, a clock over the door. Every position comes from
//   layout.js (HALL).
//   Metres, Y up, the hall runs along -Z.
//
//   import { createHall } from '/src/world/hall.js';
//   const hall = await createHall(engine, { floor: false });          // adds hall.group to engine.scene (opts.addToScene = false to stop it)
//   fog.addLight(hall.lights.moon, { scale: 4 });                     // shafts: the moon carries a 4096 orthographic shadow map of the hall
//   engine.onSubframe = (ts, ctx) => { ...camera...; hall.update(ts, ctx); };
//   hall.setMoon({ azimuth: 12, elevation: 27, intensity: 12 });      // e.g. drop the shafts onto the hero desks (they land at x = 2 to 7)
//
// createHall(engine, opts) -> {
//   group,                                   THREE.Group holding everything, lights included
//   lights: { moon, pendants[24], bulkheads[22], lobby, doorGlow, ambient },
//            moon      DirectionalLight #9fc0ff, lux. Casts the only large shadow map (4096, orthographic, fitted to the hall); it is
//                      re-rendered when ctx.sample % 6 === 0, with the source moved inside a 0.5 degree disc for a soft edge.
//            pendants  SpotLight #ffb468, candela, pointing down from the enamel shades at (x = +-6.5, y = 9, z = the 12 column lines).
//                      pendants[k * 2 + (x > 0 ? 1 : 0)], k = 0 at the entrance. The pair over the hero row (k = 5, z = -36) casts
//                      shadows and is jittered inside its shade for soft ones. Number 14 is dead (opts.dead), 3, 12 and 21 flicker.
//            bulkheads PointLight, dim amber, one per bay on each outer wall under the gallery (one dead, one failing).
//            lobby     SpotLight, cold, shining from the lobby through the doorway down the centre aisle. Its shadow map is static:
//                      set lights.lobby.shadow.needsUpdate = true on frames where somebody stands in the doorway.
//            doorGlow  PointLight in the door reveal: the cold rim on the reveals, the open leaves and the threshold.
//            ambient   HemisphereLight, very dim and cool, so blacks are not empty.
//   windows: [{ centre: Vector3, width, height, normal: Vector3 }],      the 70 glazed slits (normal points into the hall)
//   update(t, ctx),                          call every sub-frame: pendant sway and flicker, camera pan, banner drift, clock, light jitter.
//                                            A pure function of t (seconds); ctx is the engine's context (may be omitted).
//   setMoon({ azimuth, elevation, intensity }),   degrees, degrees, lux. azimuth 0 = moon due -X (light travels along +X); positive
//                                            azimuth swings the moon towards the telescreen end, so the light then also travels towards +Z.
//                                            The glass and the glow it throws on the reveals follow the moon.
//   params,                                  live values read by update(): pendant, bulkhead, lobby (cd), bannerLamp, ambient, bounce, glass
//                                            (multipliers), flicker, sway (0 = off), clockStart (seconds since midnight at t = 0, default 23:41:00)
//   materials, meshes, uniforms, stats { triangles, drawCalls, proxyTriangles, bakeMs, ... }, patchLightLoop
// }
// opts: floor (true: a plain dark stand-in floor; false when the real floor module is used), moon { azimuth 12, elevation 33, intensity 9 },
//   pendant 300 cd, bulkhead 14 cd, lobby 3500 cd, heroBay 5 (which pendant pair casts shadows; null = none), dead [14] (pendants that are out),
//   shadowSize 4096, cullLights true, addToScene true.
// Light: real three.js lights in physical units, plus what three cannot do, kept inside the hall's own materials so nothing else is
//   affected: per-vertex ambient occlusion and form factors to the window glass and the lobby door (baked at build time, about 1 s),
//   a warm first bounce from the lit floor onto soffits (follows the pendants), the amber air under the galleries (follows the
//   bulkheads) and the trough lamps that wash the banners. The visible meshes cast no shadows; a low-poly proxy of the masses does
//   (it lies inside them: no acne, cheap shadow passes).
// cullLights: three evaluates the full BRDF of every light on every pixel, even outside its cone or range. createHall replaces the
//   light-loop chunk (THREE.ShaderChunk.lights_fragment_begin) with an identical one that skips point and spot lights whose
//   contribution is exactly zero. The picture does not change; one 1920 x 1080 sub-frame of the hall drops from about 90 ms to 4-6 ms,
//   and every material compiled afterwards (crowd, desks, floor) gains the same. Call createHall before the first render.
// Helpers exported for other modules: boxUV / assignBoxUVs (world-space box projection in metres), drawHaldenMark (the emblem on a
//   2D canvas), patchLightLoop.
// ctx.rand dims used: 24, 25 (moon), 26-29 (the two shadowed pendants).
import * as THREE from 'three';
import { buildNave, sconceGeos, naveMaterials, NAVE } from './hallnave.js';      // v11 owner26 hall4: the hall of the city the opening shows (opts.nave = false: the shed as it was)
import { HALL, DESK, deskZ } from './layout.js';      // v11 owner21 hallrich: (DESK, deskZ: the floor's row numbers and cable covers)

const ASSETS = new URL('../../assets/', import.meta.url).href;
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash(a, b = 0) { let h = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vlen = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dist = (a, b) => vlen(sub(a, b));
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const faceN = (a, b, c) => { const n = cross(sub(b, a), sub(c, a)), l = vlen(n); return l < 1e-9 ? null : [n[0] / l, n[1] / l, n[2] / l]; };
const xf = (m, p, w) => { const e = m.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + w * e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + w * e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + w * e[14]]; };

// ------------------------------------------------------------------------------------------------------------------ the plan (metres)
const H = HALL, W = H.halfWidth, NH = H.naveHalf, CX = H.colX, CS = H.colSize / 2, ZF = H.zFront, ZB = H.zBack, CEIL = H.naveHeight, GY = H.galleryY, COLZ = H.colZ;
const WALL_T = 1.0, GLASS_X = W + 0.75;                              // outer wall thickness; the glass sits 0.75 m inside the reveal
const BEAM_Y = 13.4, LBEAM_Y = 13.8, HEAD_Y = 10.8, COFFER = 0.9;    // soffit of the transverse / longitudinal beams, start of the column heads
const WIN = H.window, WIN_PITCH = (H.bay - H.colSize) / 3, SPLAY = 0.45, SILL_IN = WIN.yBottom - 0.45, HEAD_IN = WIN.yTop + 0.4;
const RAIL_TOP = GY + H.galleryRail, FASCIA_X = NH + 0.1, FASCIA_Y = 5.5, SLAB_Y = GY - 0.4;
const PEND_X = 6.5, PEND_Y = 9.0, PEND_L = BEAM_Y - PEND_Y;          // pendants hang from the transverse beams
const DOOR = H.door, DOOR_HW = DOOR.width / 2, DOOR_H = DOOR.height, DAIS_Y = 0.54, DAIS_Z = ZB + 5.2;
const TS = H.telescreen, FRAME_Z = ZB + 1.3;                         // front face of the concrete telescreen frame
const WIN_Z = (() => { const z = []; for (let k = 0; k < COLZ.length - 1; k++) for (const d of [-1, 0, 1]) z.push(COLZ[k] - H.bay / 2 + d * WIN_PITCH); z.push(ZF - 1.7, ZB + 1.7); return z.sort((a, b) => a - b); })();
const BAY_Z = COLZ.slice(0, -1).map(z => z - H.bay / 2);             // centres of the 11 full bays
// concrete surface styles (index into the uStyle table of the shader)
const ST = { PLAIN: 0, WALL: 1, COLUMN: 2, BEAM: 3, PRECAST: 4, FLOOR: 5, ENDWALL: 6, STEP: 7, REVEAL: 8 };

// ------------------------------------------------------------------------------------------------------------------ geometry builder
/** World-space box projection: UVs in metres from position and face normal. rot bit 0 turns the boards on vertical faces, bit 1 on horizontal ones. */
export function boxUV(p, n, rot = 0) {
  const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
  if (ay > 0.72) return rot & 2 ? [p[2], p[0]] : [p[0], p[2]];                         // floors, soffits, haunches
  const u = ax >= az ? p[2] : p[0];                                                  // walls: along the wall, then up
  return rot & 1 ? [p[1], u] : [u, p[1]];
}
/** Assign box-projected UVs (metres) to any non-indexed BufferGeometry already in world space. */
export function assignBoxUVs(geometry, rot = 0) {
  const P = geometry.attributes.position, N = geometry.attributes.normal, uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) { const [u, v] = boxUV([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)], rot); uv[i * 2] = u; uv[i * 2 + 1] = v; }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geometry;
}

class Geo {      // accumulates flat-shaded triangles; every vertex gets a box-projected UV and the surface tags the concrete shader reads
  constructor(colors = false) {
    this.P = []; this.N = []; this.UV = []; this.S = []; this.C = colors ? [] : null;
    this.st = { style: 0, rot: 0, drip: 60, seed: 0, max: 0, ao: null, m: null, color: [1, 1, 1], colorFn: null, uvLocal: false, uvFn: null };
  }
  get tris() { return this.P.length / 9; }
  with(o, fn) { const old = this.st; this.st = { ...old, ...o }; fn(); this.st = old; return this; }
  v(p, n) {
    const s = this.st; let q = p, k = n;
    if (s.m) { q = xf(s.m, p, 1); k = norm(xf(s.m, n, 0)); }
    const uv = s.uvFn ? s.uvFn(p) : boxUV(s.uvLocal ? p : q, s.uvLocal ? n : k, s.rot);
    this.P.push(q[0], q[1], q[2]); this.N.push(k[0], k[1], k[2]); this.UV.push(uv[0], uv[1]); this.S.push(s.ao ? s.ao(q) : 1, s.style, s.drip, s.seed);
    if (this.C) { const c = s.colorFn ? s.colorFn(q) : s.color; this.C.push(c[0], c[1], c[2]); }
  }
  tri(a, b, c, n) { const g = faceN(a, b, c); if (!g) return; n = n || g; this.v(a, n); this.v(b, n); this.v(c, n); }
  /** Planar quad a-b-c-d. `out` = direction the front must face (the winding is fixed to suit). Split so no edge exceeds st.max. */
  quad(a, b, c, d, out) {
    let n = faceN(a, b, c) || faceN(a, c, d); if (!n) return;
    if (out && dot(n, out) < 0) { const t = b; b = d; d = t; n = [-n[0], -n[1], -n[2]]; }
    const m = this.st.max; let nu = 1, nv = 1;
    if (m > 0) { nu = Math.max(1, Math.ceil(Math.max(dist(a, b), dist(d, c)) / m)); nv = Math.max(1, Math.ceil(Math.max(dist(b, c), dist(a, d)) / m)); }
    const at = (u, v) => mix3(mix3(a, b, u), mix3(d, c, u), v);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const p00 = at(i / nu, j / nv), p10 = at((i + 1) / nu, j / nv), p11 = at((i + 1) / nu, (j + 1) / nv), p01 = at(i / nu, (j + 1) / nv);
      this.tri(p00, p10, p11, n); this.tri(p00, p11, p01, n);
    }
  }
  box(x0, y0, z0, x1, y1, z1, skip = '') {
    const f = s => !skip.includes(s);
    if (f('x-')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    if (f('x+')) this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]);
    if (f('y-')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    if (f('y+')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]);
    if (f('z-')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]);
    if (f('z+')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  }
  /** Extrude a 2D profile along an axis: 'y' profile = [x, z]; 'z' profile = [x, y]; 'x' profile = [z, y].
   *  opts: closed (true), cap0 / cap1, edge(i, p, q) -> state overrides for that side, or false to leave it out. */
  prism(profile, axis, a0, a1, opts = {}) {
    const map = axis === 'y' ? (p, a) => [p[0], a, p[1]] : axis === 'z' ? (p, a) => [p[0], p[1], a] : (p, a) => [a, p[1], p[0]];
    const n = profile.length, closed = opts.closed !== false; let area = 0;
    for (let i = 0; i < n; i++) { const p = profile[i], q = profile[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
    const sg = area >= 0 ? 1 : -1;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p = profile[i], q = profile[(i + 1) % n], o = opts.edge ? opts.edge(i, p, q) : null; if (o === false) continue;
      const out = map([(q[1] - p[1]) * sg, -(q[0] - p[0]) * sg], 0), f = () => this.quad(map(p, a0), map(q, a0), map(q, a1), map(p, a1), out);
      if (o) this.with(o, f); else f();
    }
    const ax = map([0, 0], 1);
    if (opts.cap0) this.cap(profile.map(p => map(p, a0)), profile, mul(ax, a0 < a1 ? -1 : 1));
    if (opts.cap1) this.cap(profile.map(p => map(p, a1)), profile, mul(ax, a0 < a1 ? 1 : -1));
  }
  cap(pts, profile, out) {
    const tr = THREE.ShapeUtils.triangulateShape(profile.map(p => new THREE.Vector2(p[0], p[1])), []);
    for (const [i, j, k] of tr) { const n = faceN(pts[i], pts[j], pts[k]); if (!n) continue; if (dot(n, out) < 0) this.tri(pts[i], pts[k], pts[j], out); else this.tri(pts[i], pts[j], pts[k], out); }
  }
  /** Skin between two sections with the same number of points. Faces look away from `center` (towards it when inward). */
  loft(A, B, { center, inward = false, closed = false, out } = {}) {
    const n = A.length; if (!center) { center = [0, 0, 0]; for (const p of A.concat(B)) center = add(center, mul(p, 0.5 / n)); }
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = A[i], b = A[(i + 1) % n], c = B[(i + 1) % n], d = B[i]; let o = out;
      if (!o) { o = sub(mul(add(add(a, b), add(c, d)), 0.25), center); if (inward) o = mul(o, -1); }
      this.quad(a, b, c, d, o);
    }
  }
  /** Round bar from a to b, smooth normals. */
  tube(a, b, r, seg = 8, cap = 0) {
    const ax = norm(sub(b, a)), u = norm(Math.abs(ax[1]) < 0.9 ? cross(ax, [0, 1, 0]) : cross(ax, [1, 0, 0])), w = cross(ax, u);
    const ring = i => { const t = (i / seg) * TAU; return add(mul(u, Math.cos(t)), mul(w, Math.sin(t))); };
    for (let i = 0; i < seg; i++) {
      const n0 = ring(i), n1 = ring(i + 1), p00 = add(a, mul(n0, r)), p01 = add(a, mul(n1, r)), p10 = add(b, mul(n0, r)), p11 = add(b, mul(n1, r));
      this.v(p00, n0); this.v(p11, n1); this.v(p10, n0); this.v(p00, n0); this.v(p01, n1); this.v(p11, n1);
      if (cap & 1) { const m = mul(ax, -1); this.v(a, m); this.v(p01, m); this.v(p00, m); }
      if (cap & 2) { this.v(b, ax); this.v(p10, ax); this.v(p11, ax); }
    }
  }
  /** Surface of revolution about the local +Y axis. profile = [[r, y], ...] running up or down. inside = the face seen from the axis (the inside of a shade). */
  lathe(profile, seg = 16, inside = false) {
    const m = profile.length, nr = [], sg = (profile[m - 1][1] >= profile[0][1] ? 1 : -1) * (inside ? -1 : 1);
    for (let i = 0; i < m; i++) { const a = profile[Math.max(0, i - 1)], b = profile[Math.min(m - 1, i + 1)]; const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; nr.push([sg * dy / l, -sg * dr / l]); }
    const P = (i, j) => { const t = (j / seg) * TAU; return [profile[i][0] * Math.cos(t), profile[i][1], profile[i][0] * Math.sin(t)]; };
    const Nn = (i, j) => { const t = (j / seg) * TAU; return [nr[i][0] * Math.cos(t), nr[i][1], nr[i][0] * Math.sin(t)]; };
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < seg; j++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), na = Nn(i, j), nb = Nn(i + 1, j), nc = Nn(i + 1, j + 1), nd = Nn(i, j + 1);
      const g = faceN(a, b, c) || faceN(a, c, d); if (!g) continue; const fw = dot(g, add(add(na, nb), add(nc, nd))) >= 0;
      const T = (p1, n1, p2, n2, p3, n3) => { if (!faceN(p1, p2, p3)) return; this.v(p1, n1); if (fw) { this.v(p2, n2); this.v(p3, n3); } else { this.v(p3, n3); this.v(p2, n2); } };
      T(a, na, b, nb, c, nc); T(a, na, c, nc, d, nd);
    }
  }
  /** Ellipsoid (or part of one: v0..v1 of the polar angle, 0 = +Y pole). */
  ball(c, r, ws = 10, hs = 6, v0 = 0, v1 = 1) {
    const R = Array.isArray(r) ? r : [r, r, r];
    const P = (i, j) => { const ph = (v0 + (v1 - v0) * i / hs) * Math.PI, th = (j / ws) * TAU; const d = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)]; return [[c[0] + d[0] * R[0], c[1] + d[1] * R[1], c[2] + d[2] * R[2]], norm([d[0] / R[0], d[1] / R[1], d[2] / R[2]])]; };
    for (let i = 0; i < hs; i++) for (let j = 0; j < ws; j++) {
      const [a, na] = P(i, j), [b, nb] = P(i + 1, j), [c2, nc] = P(i + 1, j + 1), [d, nd] = P(i, j + 1);
      const T = (p1, n1, p2, n2, p3, n3) => { const g = faceN(p1, p2, p3); if (!g) return; this.v(p1, n1); if (dot(g, n1) >= 0) { this.v(p2, n2); this.v(p3, n3); } else { this.v(p3, n3); this.v(p2, n2); } };
      T(a, na, b, nb, c2, nc); T(a, na, c2, nc, d, nd);
    }
  }
  toGeometry(surf = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.UV, 2));
    if (surf) { g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.S, 4)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.G || new Float32Array(this.P.length), 3)); }
    if (this.C) g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
const rectPts = (x0, y0, x1, y1, f) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(f);      // corner loop mapped into 3D

// ------------------------------------------------------------------------------------------------------------------ textures
function loadSet(id, aniso, size) {      // Poly Haven set: base colour (sRGB), OpenGL normal, ARM (AO, roughness, metal). `size` = metres per tile.
  const flat = { diff: [128, 126, 122, 255], nor_gl: [128, 128, 255, 255], arm: [255, 200, 0, 255] };
  const L = new THREE.TextureLoader(), one = (kind, srgb) => L.loadAsync(`${ASSETS}textures/${id}/${id}_${kind}_2k.jpg`)
    .catch(() => { console.warn(`hall: texture ${id}_${kind} missing, using a flat stand-in`); const t = new THREE.DataTexture(new Uint8Array(flat[kind]), 1, 1); t.needsUpdate = true; return t; }).then(t => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.repeat.set(1 / size, 1 / size); return t; });
  return Promise.all([one('diff', true), one('nor_gl', false), one('arm', false)]).then(([map, normalMap, arm]) => ({ map, normalMap, arm }));
}
function makeNoiseTexture(size = 256) {      // four independent tileable value-noise fields: R large blotches, G mid fbm, B fine, A large
  const rnd = mulberry(90210), data = new Uint8Array(size * size * 4), acc = new Float32Array(size * size);
  [[[4, 1], [8, 0.5], [16, 0.25]], [[8, 1], [16, 0.6], [32, 0.4], [64, 0.25]], [[32, 0.5], [64, 1], [128, 0.6]], [[3, 1], [6, 0.55], [12, 0.3], [24, 0.2]]].forEach((octs, ch) => {
    acc.fill(0);
    for (const [f, amp] of octs) {
      const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = rnd();
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = x / size * f, v = y / size * f, x0 = Math.floor(u), y0 = Math.floor(v), x1 = (x0 + 1) % f, y1 = (y0 + 1) % f; let fx = u - x0, fy = v - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        acc[y * size + x] += amp * lerp(lerp(g[y0 * f + x0], g[y0 * f + x1], fx), lerp(g[y1 * f + x0], g[y1 * f + x1], fx), fy);
      }
    }
    let lo = Infinity, hi = -Infinity; for (const a of acc) { lo = Math.min(lo, a); hi = Math.max(hi, a); }
    for (let i = 0; i < acc.length; i++) data[i * 4 + ch] = Math.round(255 * (acc[i] - lo) / (hi - lo));
  });
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
}
function valueNoise2(seed, n = 64) {      // small CPU value noise for wearing canvases
  const r = mulberry(seed), g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => { x = ((x % n) + n) % n; y = ((y % n) + n) % n; const x0 = Math.floor(x), y0 = Math.floor(y), x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; let fx = x - x0, fy = y - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(g[y0 * n + x0], g[y0 * n + x1], fx), lerp(g[y1 * n + x0], g[y1 * n + x1], fx), fy); };
}
const canvasTex = (cv, aniso) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
async function loadFont() {
  try { const f = new FontFace('HaldenCond', `url(${ASSETS}fonts/BarlowCondensed-Bold.ttf)`); await f.load(); document.fonts.add(f); return 'HaldenCond'; }
  catch (e) { console.warn('hall: font missing, falling back', e.message); return 'Arial Narrow'; }
}
/** The Halden mark: a ring and its iris, cut by a vertical slit. Drawn about (cx, cy) with outer radius R. */
export function drawHaldenMark(g, cx, cy, R, ink, ground) {
  g.fillStyle = ink; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.arc(cx, cy, R * 0.7, 0, TAU, true); g.fill();
  g.beginPath(); g.arc(cx, cy, R * 0.37, 0, TAU); g.fill();
  g.fillStyle = ground; g.fillRect(cx - R * 0.075, cy - R * 1.06, R * 0.15, R * 2.12);
}
function bannerTexture(font, tall, aniso, emb = false) {      // deep blue cloth, amber mark. tall = the two long banners beside the telescreen
  const w = tall ? 512 : 1024, h = tall ? 4096 : 2048, cv = document.createElement('canvas');      // v11 owner21 hallrich: twice the size: the emblem's wear and the stitching hold at ten metres
  cv.width = w; cv.height = h; const g = cv.getContext('2d'), rnd = mulberry(tall ? 51 : 50);
  const blue = '#14356f', amber = '#e0a13a';
  g.fillStyle = blue; g.fillRect(0, 0, w, h);
  const cx = w / 2, cy = tall ? h * 0.115 : h * 0.33, R = w * (tall ? 0.36 : 0.3);
  drawHaldenMark(g, cx, cy, R, amber, blue);
  g.fillStyle = amber; g.fillRect(w * 0.16, cy + R * 1.34, w * 0.68, Math.max(3, h * 0.0035)); g.fillRect(w * 0.16, cy - R * 1.34, w * 0.68, Math.max(3, h * 0.0035));
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (!tall) {
    const word = 'HALDEN', fs = w * 0.135, adv = fs * 0.78; g.font = `700 ${fs}px ${font}`;
    [...word].forEach((c, i) => g.fillText(c, cx + (i - (word.length - 1) / 2) * adv, cy + R * 1.34 + fs * 0.95));
    g.fillRect(w * 0.16, cy + R * 1.34 + fs * 1.75, w * 0.68, Math.max(3, h * 0.0035));
    g.font = `700 ${w * 0.052}px ${font}`; const sub2 = 'RECORDS  ·  REVIEW  ·  RELEASE'; g.fillText(sub2, cx, cy + R * 1.34 + fs * 2.25);
  } else {
    const word = 'HALDEN', fs = w * 0.5; g.font = `700 ${fs}px ${font}`;
    [...word].forEach((c, i) => g.fillText(c, cx, h * 0.27 + i * fs * 1.02));           // set vertically, one letter under the other
    g.fillRect(w * 0.47, h * 0.60, w * 0.06, h * 0.26);
    drawHaldenMark(g, cx, h * 0.915, R * 0.55, amber, blue);
  }
  g.fillRect(0, h * (tall ? 0.985 : 0.972), w, h * 0.03); g.fillStyle = '#0d2550'; g.fillRect(0, 0, w, h * (tall ? 0.008 : 0.02));
  // v11 next hall4r6: THE EMBLEM IS EMBROIDERED (emb): every amber stroke becomes raised satin stitch: threads running on the bias (light, dark, light), a lit
  //   edge up and to the left, a dark edge and a cast shadow on the cloth down and to the right. The print's cracks and flakes are not drawn then.
  if (emb) { const id = g.getImageData(0, 0, w, h), D = id.data, S = new Uint8Array(w * h), ek = Math.max(2, Math.round(w / 256));
    for (let i = 0, p = 0; i < w * h; i++, p += 4) S[i] = D[p] > 150 && D[p + 2] < 130 ? 1 : 0;
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : S[y * w + x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y * w + x) * 4;
      if (S[y * w + x]) { const th = ((x + (y >> 1)) % (3 * ek)) / (3 * ek), f = (0.82 + 0.3 * Math.sin(th * 6.2832) + (at(x - ek, y - ek) ? 0 : 0.28) - (at(x + ek, y + ek) ? 0 : 0.3)) * (0.94 + 0.12 * hash(x >> 2, y >> 2));
        D[p] = Math.min(255, D[p] * f); D[p + 1] = Math.min(255, D[p + 1] * f); D[p + 2] = Math.min(255, D[p + 2] * f * 0.9); }
      else if (at(x - 2 * ek, y - 2 * ek) || at(x - ek, y - ek)) { D[p] *= 0.5; D[p + 1] *= 0.5; D[p + 2] *= 0.55; } }
    g.putImageData(id, 0, 0); }
  // v11 owner21 hallrich: THE CLOTH. A screen print thirty years old: the ink has cracked along the folds and flaked off the weave (the ground shows through in
  // v11 owner21 hallrich: specks and hairlines); slubs in the yarn; the banner is three widths sewn together, with double-stitched seams and hems, a rod sleeve
  // v11 owner21 hallrich: at the head, a weighted hem and a short bullion fringe at the foot (cut out of the cloth: the material tests alpha)
  { const k = w / (tall ? 256 : 512), y0p = 0, y1p = tall ? h : cy + R * 1.34 + w * 0.5;
    for (let i = 0; i < (emb ? 0 : tall ? 5200 : 7000); i++) { const x = rnd() * w, y = y0p + rnd() * (y1p - y0p), a = 0.35 + 0.6 * rnd(); g.fillStyle = `rgba(20,53,111,${a})`; g.beginPath(); g.ellipse(x, y, (0.5 + 2.2 * rnd() * rnd()) * k, (0.5 + 3.5 * rnd() * rnd()) * k, rnd() * 3.14, 0, TAU); g.fill(); }
    g.lineWidth = 0.8 * k; for (let i = 0; i < (emb ? 0 : tall ? 150 : 110); i++) { let x = rnd() * w, y = y0p + rnd() * (y1p - y0p); g.strokeStyle = `rgba(20,53,111,${0.45 + 0.4 * rnd()})`; g.beginPath(); g.moveTo(x, y);
      for (let q = 0; q < 6 + rnd() * 10; q++) { x += (rnd() - 0.5) * 9 * k; y += (4 + rnd() * 16) * k; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 520; i++) { const hz = rnd() < 0.5, len = (30 + rnd() * 240) * k, x = rnd() * w, y = rnd() * h; g.fillStyle = rnd() < 0.5 ? `rgba(150,170,215,${0.03 + 0.05 * rnd()})` : `rgba(3,6,18,${0.05 + 0.08 * rnd()})`; g.fillRect(x, y, hz ? len : 1.2 * k, hz ? 1.2 * k : len); }
    const stitch = (x0, y0s, x1, y1s) => { g.strokeStyle = 'rgba(196,170,120,0.5)'; g.lineWidth = 1.3 * k; g.setLineDash([5 * k, 4 * k]); g.beginPath(); g.moveTo(x0, y0s); g.lineTo(x1, y1s); g.stroke(); g.setLineDash([]); };
    const fold = (x0, y0s, x1, y1s) => { g.strokeStyle = 'rgba(2,5,14,0.5)'; g.lineWidth = 2.2 * k; g.beginPath(); g.moveTo(x0, y0s); g.lineTo(x1, y1s); g.stroke(); g.strokeStyle = 'rgba(120,145,200,0.16)'; g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(x0 + 2.4 * k, y0s + 2.4 * k); g.lineTo(x1 + 2.4 * k, y1s + 2.4 * k); g.stroke(); };
    if (!tall) for (const f of [1 / 3, 2 / 3]) { fold(w * f, 0, w * f, h); stitch(w * f - 5 * k, 0, w * f - 5 * k, h); stitch(w * f + 6 * k, 0, w * f + 6 * k, h); }      // the seams between the widths
    for (const x of [9 * k, w - 9 * k]) { fold(x, 0, x, h); stitch(x + (x < w / 2 ? -4 : 4) * k, 0, x + (x < w / 2 ? -4 : 4) * k, h); }                                         // side hems
    const ys = h * (tall ? 0.012 : 0.03), yh = h * (tall ? 0.972 : 0.95); fold(0, ys, w, ys); stitch(0, ys - 4 * k, w, ys - 4 * k); stitch(0, ys + 5 * k, w, ys + 5 * k);     // the rod sleeve
    fold(0, yh, w, yh); stitch(0, yh + 5 * k, w, yh + 5 * k);                                                                                                           // the weighted hem
    g.fillStyle = 'rgba(2,5,14,0.28)'; for (let i = 0; i < (tall ? 3 : 6); i++) { const x = w * (i + 0.5) / (tall ? 3 : 6); g.beginPath(); g.ellipse(x, ys * 0.5, 5 * k, 3.5 * k, 0, 0, TAU); g.fill(); }      // the rod's rings press through
  }
  // dye unevenness, fading and soot: darker vertical bands and a paler, dirtier foot
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(4,8,20,${0.03 + rnd() * 0.09})`; g.fillRect(rnd() * w, 0, 3 + rnd() * w * 0.09, h); }
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0.22)'); gr.addColorStop(0.12, 'rgba(0,0,0,0)'); gr.addColorStop(0.8, 'rgba(60,50,40,0)'); gr.addColorStop(1, 'rgba(60,50,40,0.28)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // thirty years of it: sun-bleach and dust as a grey veil, water runs from the rail, soot gathered in the folds near the hem
  g.fillStyle = 'rgba(118,112,104,0.13)'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) { const x = rnd() * w, len = h * (0.15 + 0.7 * rnd()), ww = 3 + rnd() * w * 0.035, st = g.createLinearGradient(0, 0, 0, len);
    st.addColorStop(0, `rgba(10,12,20,${0.18 + 0.2 * rnd()})`); st.addColorStop(1, 'rgba(10,12,20,0)'); g.fillStyle = st; g.fillRect(x, 0, ww, len);
    if (rnd() < 0.5) { g.fillStyle = `rgba(190,180,160,${0.05 + 0.06 * rnd()})`; g.fillRect(x + ww, 0, 1.5, len * 0.8); } }
  for (let i = 0; i < 40; i++) { const x = rnd() * w, y = h * (0.6 + 0.4 * rnd()); g.fillStyle = `rgba(20,16,12,${0.04 + 0.07 * rnd()})`; g.beginPath(); g.ellipse(x, y, 6 + rnd() * w * 0.06, 20 + rnd() * h * 0.05, 0, 0, TAU); g.fill(); }
  { const k = w / (tall ? 256 : 512), yf = h * (tall ? 0.9925 : 0.985), sw = 4.2 * k;      // v11 owner21 hallrich: the fringe: strands of uneven length below the hem, gaps cut clear through
    for (let x = 0; x < w; x += sw) { const gap = 1.5 * k, len = (h - yf) * (0.25 + 0.75 * rnd()); g.clearRect(x + sw - gap, yf, gap, h - yf); g.clearRect(x, h - len * 0.45 * rnd(), sw, h); if (rnd() < 0.06) g.clearRect(x, yf, sw, h - yf); }
    g.fillStyle = 'rgba(30,22,10,0.35)'; g.fillRect(0, yf - 2 * k, w, 2.5 * k); }
  return canvasTex(cv, aniso);
}
function stencilAtlas(font, labels, aniso) {      // sprayed bay numbers: stencil bridges cut through every glyph, paint worn off the board marks
  const cw = 256, ch = 128, cols = 6, rows = Math.ceil(labels.length / cols), cv = document.createElement('canvas'); cv.width = cw * cols; cv.height = ch * rows; const g = cv.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 100px ${font}`; g.fillStyle = '#e2d3a8';
  labels.forEach((s, i) => { const x0 = (i % cols) * cw, y0 = Math.floor(i / cols) * ch, chars = [...s], adv = 54; let cx = x0 + cw / 2 - adv * (chars.length - 1) / 2;
    for (const c of chars) { if (c !== ' ') { g.fillText(c, cx, y0 + ch / 2 + 5); g.clearRect(cx - 2.5, y0, 5, ch); } cx += adv; }
    g.fillRect(x0 + 34, y0 + ch - 14, cw - 68, 5); g.clearRect(x0 + cw / 2 - 3, y0 + ch - 16, 6, 9); });
  const im = g.getImageData(0, 0, cv.width, cv.height), d = im.data, n1 = valueNoise2(7), n2 = valueNoise2(8);
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) { const i = (y * cv.width + x) * 4; if (!d[i + 3]) continue;
    const n = n1(x / 23, y / 5.5) * 0.55 + n2(x / 3.1, y / 3.1) * 0.45; d[i + 3] = Math.round(d[i + 3] * (0.25 + 0.75 * sstep(0.3, 0.52, n))); }
  g.putImageData(im, 0, 0); const t = canvasTex(cv, aniso); t.userData = { cols, rows }; return t;
}
function glassAtlas(aniso) {      // four variants of one slit window (2 x 8 panes of obscured glass): uneven panes, a few painted out, dirt
  const pw = 40, ph = 64, vw = pw * 2, cv = document.createElement('canvas'); cv.width = vw * 4; cv.height = ph * 8; const g = cv.getContext('2d'), rnd = mulberry(4242);
  for (let v = 0; v < 4; v++) for (let j = 0; j < 8; j++) for (let i = 0; i < 2; i++) {
    const x = v * vw + i * pw, y = j * ph, r = rnd(); let b = 0.55 + 0.45 * rnd(); if (r < 0.1) b = 0.05 + 0.06 * rnd(); else if (r < 0.2) b *= 0.5;
    const tint = rnd(), R = 200 + tint * 30, G = 222 + tint * 14, B = 255 - tint * 30;
    g.fillStyle = `rgb(${R * b | 0},${G * b | 0},${B * b | 0})`; g.fillRect(x, y, pw, ph);
    const gr = g.createLinearGradient(0, y, 0, y + ph); gr.addColorStop(0, 'rgba(0,0,0,0.05)'); gr.addColorStop(0.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(10,8,4,${0.25 + 0.4 * rnd()})`); g.fillStyle = gr; g.fillRect(x, y, pw, ph);
    for (let s = 0; s < 5; s++) { g.fillStyle = `rgba(8,8,6,${0.05 + 0.18 * rnd()})`; g.fillRect(x + rnd() * pw, y, 1 + rnd() * 3, ph * (0.3 + 0.7 * rnd())); }
  }
  const t = canvasTex(cv, aniso); t.generateMipmaps = true; return t;
}
function makeEnvMap(renderer) {      // what bare metal sees: a dark hall, cold slits on one side, warm lamps above, a warm floor, the cold door behind
  const s = new THREE.Scene(), g = new Geo(true), b = (x0, y0, z0, x1, y1, z1, color) => g.with({ color }, () => g.box(x0, y0, z0, x1, y1, z1));
  b(-19, -4, -60, 19, 11, 30, [0.006, 0.008, 0.013]); b(-13, -3.99, -55, 13, -3.9, 25, [0.05, 0.033, 0.018]);
  for (let z = -52; z < 26; z += 8) { for (const dz of [0, 2.3, 4.6]) b(-18.95, 4, z + dz, -18.9, 9.5, z + dz + 0.9, [0.35, 0.5, 0.8]); for (const x of [-6.5, 6.5]) b(x - 0.25, 4.9, z - 0.25, x + 0.25, 5, z + 0.25, [14, 9, 4]);
    for (const x of [-18.9, 18.9]) b(x - 0.05, -1.2, z + 3, x + 0.05, -0.9, z + 3.3, [3, 1.5, 0.45]); }
  b(-2, -4, 29.9, 2, 1, 29.95, [1.0, 1.25, 1.5]);
  s.add(new THREE.Mesh(g.toGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(s, 0.03, 0.1, 200).texture; pm.dispose(); return tex;
}

// ------------------------------------------------------------------------------------------------------------------ materials
const RE_DIRECT = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
let culledChunk = null;
/** Replace three's light loop by an identical one that skips the BRDF of point and spot lights that contribute nothing to the pixel. */
export function patchLightLoop() {
  if (!culledChunk) { let n = 0; culledChunk = THREE.ShaderChunk.lights_fragment_begin.split(RE_DIRECT).reduce((s, part, i) => s + (i === 0 ? '' : (n++ < 2 ? `if ( directLight.visible ) { ${RE_DIRECT} }` : RE_DIRECT)) + part, ''); }
  if (THREE.ShaderChunk.lights_fragment_begin !== culledChunk && THREE.ShaderChunk.lights_fragment_begin.includes(RE_DIRECT)) THREE.ShaderChunk.lights_fragment_begin = culledChunk;
}

/** The light loop with two extra rules for the hall's own materials. Point lights (the bulkheads under the gallery, which cast no
 *  shadows) do not reach the gallery level; and no point or spot light reaches a face whose true normal looks away from it, which
 *  the normal map and the modelled joints would otherwise let through as sparkles on the dark side of a wall. */
const slabMaskedLights = (wp, wn) => { const off = '{ directLight.visible = false; directLight.color = vec3( 0.0 ); }';
  return `vec3 hallGeoN = normalize( ( viewMatrix * vec4( ${wn}, 0.0 ) ).xyz );\n` + THREE.ShaderChunk.lights_fragment_begin
    .replace('getPointLightInfo( pointLight, geometryPosition, directLight );', `getPointLightInfo( pointLight, geometryPosition, directLight ); if ( dot( hallGeoN, directLight.direction ) <= 0.0 || ( ${wp}.y > ${(GY - 0.2).toFixed(2)} && abs( ${wp}.x ) > ${(NH - 0.1).toFixed(2)} ) ) ${off}`)
    .replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', `getSpotLightInfo( spotLight, geometryPosition, directLight ); if ( dot( hallGeoN, directLight.direction ) <= 0.0 ) ${off}`); };

const CONCRETE_PARS_V = /* glsl */`
attribute vec4 aSurf; attribute vec3 aGlow; varying vec3 vHWp; varying vec3 vHWn; varying vec4 vHSurf; varying vec3 vHGlow;
varying float vHSky;      // v11 owner21 hallrich: how much of a roof light this point of the ceiling sees`;
const CONCRETE_MAIN_V = /* glsl */`
vHWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vHWn = normalize(mat3(modelMatrix) * objectNormal); vHSurf = aSurf; vHGlow = aGlow;
{ float sz = mod(vHWp.z + ${(8 - (BAY_Z[0] % 8 + 8) % 8).toFixed(3)} + 4.0, 8.0) - 4.0; vec3 sd = vec3(vHWp.x, vHWp.y - ${(CEIL + COFFER + 1.5).toFixed(2)}, sz); float sl = length(sd);      // v11 owner21 hallrich: one roof light over the middle of every bay
  vHSky = step(${(ZB + 6).toFixed(1)}, vHWp.z) * step(13.0, vHWp.y) * clamp(dot(vHWn, -sd / sl) * 0.6 + 0.4, 0.0, 1.0) * 3.2 / (1.0 + sl * sl) * step(abs(vHWn.y), 2.0); }      // v11 owner21 hallrich:`;
const CONCRETE_PARS_F = /* glsl */`
uniform sampler2D uNoise; uniform vec4 uStyle[27]; uniform vec3 uGlow[3]; uniform vec4 uWear; uniform vec3 uTone; uniform vec3 uBounce; uniform vec3 uUnder;
uniform vec4 uRich; uniform vec3 uSky; uniform vec3 uWallFill; varying float vHSky;      // v11 owner21 hallrich:
varying vec3 vHWp; varying vec3 vHWn; varying vec4 vHSurf; varying vec3 vHGlow;
float hHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 hGroove(float x, float pitch, float off, float w, float aa) {      // recessed joint: (darkening, slope of the height)
  float q = mod(x - off + 0.5 * pitch, pitch) - 0.5 * pitch, cov = min(1.0, 1.5 * w / aa);
  return vec2((1.0 - smoothstep(w - aa, w + aa, abs(q))) * cov, abs(q) < w ? sign(q) * 0.75 * cov : 0.0);
}`;
// uStyle[3 * style + 0] = joints (pitch along the wall, pitch up, offsets), + 1 = form-tie holes (same), + 2 = (frame, damp, streaks, repairs)
//   frame: 0 = world coordinate, 1 = measured from the column centre, 2 = measured from the bay centre
const CONCRETE_ALBEDO_F = /* glsl */`
vec3 hWp = vHWp, hWn = normalize(vHWn);
int hSt = int(vHSurf.y + 0.5); vec4 SA = uStyle[hSt * 3], SB = uStyle[hSt * 3 + 1], SC = uStyle[hSt * 3 + 2];
float hVert = 1.0 - smoothstep(0.55, 0.8, abs(hWn.y)); bool hUp = hVert < 0.5, hXf = abs(hWn.x) > abs(hWn.z);
float hSw = hXf ? hWp.z : hWp.x, hS = hSw, hT = hWp.y, hSgn = 1.0;
if (hUp) { hS = hWp.x; hT = hWp.z; }
else if (SC.x > 1.5) hS = mod(hSw + 4.0, 8.0) - 4.0;
else if (SC.x > 0.5) { if (hXf) hS = mod(hWp.z, 8.0) - 4.0; else { hS = abs(hWp.x) - ${CX.toFixed(2)}; hSgn = sign(hWp.x); } }
vec2 hP = hUp ? hWp.xz : vec2(hSw, hWp.y);
vec4 hN1 = texture2D(uNoise, hP * 0.019 + vHSurf.w * 0.37), hN2 = texture2D(uNoise, hP.yx * 0.071 + 0.31 + vHSurf.w * 0.11), hN3 = texture2D(uNoise, hP * 0.43);
vec3 hCol = diffuseColor.rgb;
#ifdef USE_MAP
  hCol = mix(hCol, texture2D(map, vMapUv + vec2(0.41, 0.3333)).rgb * diffuse, smoothstep(0.4, 0.6, hN2.g));      // a shifted copy hides the tile repeat
#endif
float hMacro = mix(0.70, 1.22, hN1.r) * mix(0.88, 1.1, hN2.a) * (0.93 + 0.14 * texture2D(uNoise, hP * 7.3).b);
if (!hUp && SA.y > 0.0) hMacro *= 0.9 + 0.2 * hHash(vec2(floor((hT - SA.w) / SA.y), SA.x > 0.0 ? floor((hSw - SA.z) / SA.x) : floor(hSw / 8.0 + 0.5)) + vHSurf.w);      // every pour its own tone
hCol *= hMacro * uTone * mix(vec3(1.06, 1.0, 0.92), vec3(0.93, 1.0, 1.08), hN1.a);
// damp rising from the floor, with a pale tide line of salts above it
float hDampTop = uWear.x * max(0.12, 0.25 + 1.5 * hN2.r + 0.7 * (hN3.r - 0.5)), hDamp = SC.y * hVert * (1.0 - smoothstep(hDampTop * 0.3, hDampTop, hWp.y));
float hFoot = SC.y * hVert * (1.0 - smoothstep(0.02, 0.14 + 0.12 * hN3.g, hWp.y));
float hSalt = SC.y * hVert * smoothstep(hDampTop * 0.8, hDampTop, hWp.y) * (1.0 - smoothstep(hDampTop, hDampTop * 1.5 + 0.05, hWp.y)) * smoothstep(0.35, 0.7, hN3.g);
// streaks running down from the drip line above (sills, copings, slab edges, leaks at the ceiling)
float hDz = max(vHSurf.z - hWp.y, 0.0), hSrc = exp(-hDz / 2.8) * step(hWp.y, vHSurf.z + 0.02);
float hPanel = abs(mod(hS + ${(WIN_PITCH / 2).toFixed(4)}, ${WIN_PITCH.toFixed(4)}) - ${(WIN_PITCH / 2).toFixed(4)});
vec4 hRunA = texture2D(uNoise, vec2(hSw * 0.31, hWp.y * 0.007 + vHSurf.w * 0.13)), hRunB = texture2D(uNoise, vec2(hSw * 0.047 + 0.4, 0.3 + vHSurf.w * 0.07));
float hLen = 0.5 + 4.5 * hRunB.r * hRunA.a, hFade = (1.0 - smoothstep(0.25 * hLen, hLen, hDz)) * step(hWp.y, vHSurf.z + 0.02) * smoothstep(0.3, 0.6, hRunB.a + 0.25 * hSrc);
float hStD = smoothstep(0.52, 0.7, hRunA.g) * hFade, hStW = smoothstep(0.6, 0.72, hRunA.r * 0.6 + hRunA.b * 0.4) * hFade * (1.0 - hStD);
hStD = max(hStD, 0.6 * hSrc * smoothstep(0.35, 0.8, hRunB.g) * smoothstep(0.4, 0.62, hRunA.g));      // a general grubbiness close under the drip line
hStD *= SC.z * hVert * uWear.y * (hSt == ${ST.WALL} ? 0.55 + 0.9 * (1.0 - smoothstep(0.3, 0.8, hPanel)) : 1.0); hStW *= SC.z * hVert * uWear.y;
// lighter patch repairs
vec2 hPc = floor(hP / 3.1); float hR1 = hHash(hPc + vHSurf.w), hR2 = hHash(hPc + 17.3), hR3 = hHash(hPc + 41.7);
vec2 hPd = abs(hP - (hPc + 0.3 + 0.4 * vec2(hR2, hR3)) * 3.1) - vec2(0.22 + 0.55 * hR3, 0.16 + 0.42 * hR2);
float hPe = max(hPd.x, hPd.y) + (hN3.g - 0.5) * 0.05, hPatch = step(0.84, hR1) * SC.w * hVert * uWear.z * (1.0 - smoothstep(-0.015, 0.015, hPe));
float hPatchRim = step(0.84, hR1) * SC.w * hVert * uWear.z * (1.0 - smoothstep(0.0, 0.03, abs(hPe)));
// joints and form-tie holes
float hJ = 0.0, hAaS = max(fwidth(hUp ? hWp.x : hSw), 1e-5), hAaT = max(fwidth(hT), 1e-5); vec2 hG = vec2(0.0);
if (SA.x > 0.0) { vec2 r = hGroove(hS, SA.x, SA.z, 0.009, hAaS); hJ = max(hJ, r.x * (hUp ? 1.0 : 0.55)); hG.x += r.y * (hUp ? 1.0 : 0.6); }
if (SA.y > 0.0) { vec2 r = hGroove(hT, SA.y, SA.w, 0.011, hAaT); hJ = max(hJ, r.x); hG.y += r.y; }
float hTie = 0.0, hPlug = 0.0, hRun = 0.0;
if (SB.x > 0.0 && !hUp) {
  vec2 g = vec2(hS - SB.z, hT - SB.w) / SB.xy, cell = floor(g + 0.5), q = (g - cell) * SB.xy; float d = length(q), r = 0.021, aa = max(hAaS, hAaT), cov = min(1.0, 1.3 * r / aa);
  float rn = hHash(floor(vec2(hSw, hT) / SB.xy + 0.5) + vHSurf.w), inH = (1.0 - smoothstep(r - aa, r + aa, d)) * cov;
  if (rn < 0.2) hPlug = inH; else { hTie = inH; if (d < r) hG += q / max(d, 1e-4) * 0.9 * cov; }
  hRun = step(0.55, rn) * cov * smoothstep(0.0, 0.03, -q.y) * (1.0 - smoothstep(0.05, 0.45, -q.y)) * (1.0 - smoothstep(0.006, 0.028, abs(q.x)));
}
// spalled arrises on the columns: small rounded bites along the two edges of every chamfer, pale with exposed aggregate, most within reach of trolleys
float hLx = abs(hWp.x) - ${CX.toFixed(2)}, hLz = mod(hWp.z, 8.0) - 4.0, hOnCh = 1.0 - smoothstep(0.1, 0.25, abs(abs(hWn.x) - abs(hWn.z)));
float hEd = mix(0.555 - abs(hS), 0.045 - abs(abs(hLx) - abs(hLz)), hOnCh);      // metres from the nearest arris line
float hEdge = mix(hXf ? 0.0 : 1.0, step(abs(hLx), abs(hLz)), hOnCh);            // which of the chamfer's two edges that is
vec4 hCn = texture2D(uNoise, vec2(hWp.y * 0.52 + vHSurf.w * 0.21, 0.07 + 0.25 * step(0.0, hLx) + 0.5 * step(0.0, hLz) + 0.125 * hEdge));      // one row of the noise per arris line
float hBite = pow(max(hCn.g * 0.8 + hCn.r * 0.2 - 0.62 + 0.1 * (1.0 - smoothstep(0.2, 2.4, hWp.y)), 0.0), 0.75) * 0.075;
float hChip = (hSt == ${ST.COLUMN} && abs(hLx) < 0.62) ? hVert * step(1e-4, hBite) * (1.0 - smoothstep(hBite - 0.002, hBite + 0.0005, hEd + (hN3.g - 0.5) * 0.014 + (hCn.b - 0.5) * 0.008)) : 0.0;
hCol *= 1.0 - 0.8 * hChip * (1.0 - hChip);      // a shadowed lip round each spall
hCol = mix(hCol, hCol * (0.95 + 0.7 * hN3.b) + vec3(0.03, 0.029, 0.026) * hN3.r, smoothstep(0.35, 0.9, hChip) * 0.9); hG += (hN3.rg - 0.5) * 2.2 * hChip;
hCol *= mix(vec3(1.0), vec3(0.5, 0.48, 0.44), hStD); hCol = mix(hCol, vec3(0.36, 0.355, 0.34) * hMacro, 0.45 * hStW);
hCol = mix(hCol, hCol * 1.32 + 0.01, hPatch); hCol *= 1.0 - 0.25 * hPatchRim * (1.0 - hPatch);
hCol *= mix(vec3(1.0), vec3(0.42, 0.45, 0.46), hDamp) * (1.0 - 0.45 * hFoot); hCol = mix(hCol, vec3(0.36, 0.355, 0.34), hSalt * 0.45);
hCol *= (1.0 - 0.5 * hJ * uWear.w) * (1.0 - 0.88 * hTie * uWear.w) * (1.0 - 0.3 * hRun * uWear.w); hCol = mix(hCol, hCol * 1.3 + 0.008, hPlug * 0.7);
// v11 owner21 hallrich: a painted dado on every ground-floor wall, column and pilaster: institutional grey-green oil paint to 1.36 m with a darker line on top,
// v11 owner21 hallrich: peeled where the damp rises and where trolleys and chairs have caught it; the bare concrete shows through with a pale primer rim
float hDadoOn = (hSt == ${ST.WALL} || hSt == ${ST.COLUMN} || hSt == ${ST.ENDWALL}) ? hVert * (1.0 - uRich.w) : 0.0;      // v11 owner26 hall4: (uRich.w)      // v11 owner21 hallrich:
float hDadoY = hWp.y - (hWp.z < ${(DAIS_Z + 1.3).toFixed(2)} ? ${DAIS_Y.toFixed(2)} : 0.0);      // v11 owner21 hallrich: the end wall's dado stands on the dais
float hDadoIn = hDadoOn * step(0.0, hDadoY) * (1.0 - smoothstep(1.352, 1.36, hDadoY)) * step(hWp.y, ${(SLAB_Y - 0.5).toFixed(2)});      // v11 owner21 hallrich:
vec4 hN4 = texture2D(uNoise, hP * 1.9 + 0.23), hN5 = texture2D(uNoise, hP * 5.3 + 0.61);      // v11 owner21 hallrich: flakes of every size, not islands
float hPeelN = hN2.g * 0.3 + hN4.g * 0.3 + hN5.b * 0.22 + hN3.r * 0.18 + 0.2 * (1.0 - smoothstep(0.0, 0.45, hDadoY)) + 0.1 * smoothstep(0.75, 1.05, hDadoY) * (1.0 - smoothstep(1.05, 1.3, hDadoY)) + 0.5 * hChip;      // v11 owner21 hallrich:
float hPeel = smoothstep(0.6, 0.606, hPeelN), hPeelRim = smoothstep(0.588, 0.6, hPeelN) * (1.0 - hPeel);      // v11 owner21 hallrich:
float hDado = hDadoIn * (1.0 - hPeel), hDadoLine = hDado * smoothstep(1.3, 1.306, hDadoY);      // v11 owner21 hallrich:
vec3 hPaintC = mix(vec3(0.07, 0.105, 0.088), vec3(0.06, 0.082, 0.08), hN1.a) * (0.8 + 0.4 * hN2.a) * (0.9 + 0.2 * hN3.b);      // v11 owner21 hallrich:
hPaintC = mix(hPaintC, vec3(0.05, 0.045, 0.035), hDadoLine);      // v11 owner21 hallrich: the line
hPaintC *= mix(vec3(1.0), vec3(0.6, 0.58, 0.54), hStD) * (1.0 - 0.4 * hFoot) * (1.0 - 0.35 * hJ);      // v11 owner21 hallrich: the wall's dirt lies on the paint too
hCol = mix(hCol, hPaintC, hDado); hCol = mix(hCol, vec3(0.22, 0.225, 0.2) * hMacro, hDadoIn * hPeelRim * 0.45);      // v11 owner21 hallrich:
diffuseColor.rgb = hCol;
vec3 hGradW = hUp ? vec3(hG.x, 0.0, hG.y) : (hXf ? vec3(0.0, hG.y, hG.x) : vec3(hG.x * hSgn, hG.y, 0.0));`;
const CONCRETE_ROUGH_F = /* glsl */`
roughnessFactor = clamp(roughnessFactor + (hN3.g - 0.5) * 0.14, 0.2, 1.0);
roughnessFactor = mix(roughnessFactor, 0.3, hDamp * 0.85); roughnessFactor = mix(roughnessFactor, 0.5, hStD * 0.6); roughnessFactor = mix(roughnessFactor, 0.62, hPatch * 0.6);
roughnessFactor = mix(roughnessFactor, 0.42 + 0.2 * hN3.g, hDado);      // v11 owner21 hallrich: oil paint, half gloss`;
const CONCRETE_NORMAL_F = /* glsl */`
normal = normalize(normal - (viewMatrix * vec4(hGradW * uWear.w, 0.0)).xyz);`;
const CONCRETE_LIGHT_F = /* glsl */`
// first bounce off the lit floor and desks: strongest on soffits over the nave, weak on walls, none on floors
float hDown = 0.5 - 0.5 * hWn.y, hNave = 1.0 - 0.85 * smoothstep(12.5, 14.5, abs(hWp.x));
float hUnder = smoothstep(13.1, 14.3, abs(hWp.x)) * (1.0 - smoothstep(5.7, 6.3, hWp.y));
float hRoof = 1.0 + uRich.x * smoothstep(14.6, 15.3, hWp.y);      // v11 owner21 hallrich: the coffers (above the beams' soffits) take the hall's glow
reflectedLight.indirectDiffuse += (uBounce * (pow(hDown, 1.6) * hNave * hRoof * mix(1.3, 0.85, clamp(hWp.y / 15.0, 0.0, 1.0))) + uUnder * hUnder) * BRDF_Lambert(material.diffuseColor);      // v11 owner21 hallrich: (hRoof)
reflectedLight.indirectDiffuse *= vHSurf.x; reflectedLight.indirectSpecular *= vHSurf.x;
reflectedLight.indirectDiffuse += (uSky * vHSky * (0.35 + 0.65 * vHSurf.x) + uWallFill * (hVert * vHSurf.x * (1.0 - smoothstep(9.0, 13.0, hWp.y))) + uSky * (uRich.z * smoothstep(14.6, 15.25, hWp.y) * mix(1.0, 0.3, clamp((hWp.y - 15.0) / 0.9, 0.0, 1.0)) * (0.6 + 0.8 * hN2.g)))      // v11 owner21 hallrich: (uRich.z: the coffers: the roof is a roof, not a black lid)
 * BRDF_Lambert(material.diffuseColor);      // v11 owner21 hallrich: what the roof lights throw on their wells, the ribs and the beams beside them
reflectedLight.indirectDiffuse += (uGlow[0] * vHGlow.x + uGlow[1] * vHGlow.y + uGlow[2] * vHGlow.z) * BRDF_Lambert(material.diffuseColor);`;

function concreteMaterial(set, U, tone = [1, 1, 1], extra = {}) {
  const m = new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: set.arm, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.5, 1.5), ...extra });
  const uTone = { value: new THREE.Vector3(...tone) };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uNoise: U.noise, uStyle: U.style, uGlow: U.glow, uWear: U.wear, uBounce: U.bounce, uUnder: U.under, uTone, uRich: U.rich, uSky: U.sky, uWallFill: U.wallFill });      // v11 owner21 hallrich: (uRich, uSky)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + CONCRETE_PARS_V).replace('#include <project_vertex>', '#include <project_vertex>' + CONCRETE_MAIN_V);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + CONCRETE_PARS_F)
      .replace('#include <map_fragment>', '#include <map_fragment>' + CONCRETE_ALBEDO_F).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + CONCRETE_ROUGH_F)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + CONCRETE_NORMAL_F).replace('#include <aomap_fragment>', CONCRETE_LIGHT_F + '\n#include <aomap_fragment>')
      .replace('#include <lights_fragment_begin>', slabMaskedLights('hWp', 'hWn'));
  };
  m.customProgramCacheKey = () => 'halden-concrete-rich'; m.userData.uTone = uTone; return m;
}
/** Break up a plain material with world-space wear: uneven colour and roughness, so painted steel does not look like a stock material. */
function wear(m, U, { color = 0.25, rough = 0.3, scale = 1.9, dust = 0.0, norm = 0, sat = 1 } = {}) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uNoise = U.noise; sh.uniforms.uBounce = U.bounce; sh.uniforms.uRich = U.rich;      // v11 owner21 hallrich: (uBounce, uRich)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWearP; varying vec3 vWearN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wearW = vec4(transformed, 1.0); vec3 wearN = objectNormal;
        #ifdef USE_INSTANCING
          wearW = instanceMatrix * wearW; wearN = mat3(instanceMatrix) * wearN;
        #endif
        vWearP = (modelMatrix * wearW).xyz; vWearN = normalize(mat3(modelMatrix) * wearN);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; uniform vec3 uBounce; uniform vec4 uRich; varying vec3 vWearP; varying vec3 vWearN;')
      // v11 owner21 hallrich: what hangs high in the nave is lit from below by the hall's own glow (the desks, the floor), as the beams are
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse += uBounce * (uRich.y * pow(0.5 - 0.5 * vWearN.y, 1.3) * smoothstep(9.5, 12.0, vWearP.y) * (1.0 - smoothstep(12.6, 13.4, abs(vWearP.x)))) * BRDF_Lambert(material.diffuseColor);\n#include <aomap_fragment>')
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
          ${norm > 0 ? `diffuseColor.rgb = diffuse * mix(vec3(dot(sampledDiffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), sampledDiffuseColor.rgb, ${sat.toFixed(3)}) * ${(1 / norm).toFixed(3)};` : ''}
        #endif
        vec4 wn = texture2D(uNoise, vWearP.xy * ${scale.toFixed(3)} + vWearP.z * 0.71), wn2 = texture2D(uNoise, vWearP.zy * ${(scale * 3.3).toFixed(3)} + vWearP.x * 0.37);
        diffuseColor.rgb *= 1.0 + (wn.g - 0.5) * ${(2 * color).toFixed(3)} + (wn2.b - 0.5) * ${color.toFixed(3)};
        float wearDust = ${dust.toFixed(3)} * smoothstep(0.2, 0.9, vWearN.y) * (0.5 + wn.r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.15, 0.135), wearDust);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (wn2.g - 0.5) * ${(2 * rough).toFixed(3)} + wearDust * 0.5, 0.08, 1.0);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor *= 1.0 - wearDust;').replace('#include <lights_fragment_begin>', slabMaskedLights('vWearP', 'vWearN'));
  };
  m.customProgramCacheKey = () => `halden-wear-rich-${color}-${rough}-${scale}-${dust}-${norm}-${sat}`; return m;
}
/** v11 owner21 hallrich: weather on the glass. Rain runs down the panes of the slit windows (and off the pitch of the roof lights): bright refracted runs that
 *  wander, beads that stand, and the sky's own level drifting as cloud passes. The mean level of the glass is unchanged (the shots are lit to it). */
function rainGlass(m, U, roof) {      // v11 owner21 hallrich:
  m.onBeforeCompile = sh => { sh.uniforms.uNoise = U.noise; sh.uniforms.uRT = U.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;').replace('#include <project_vertex>', '#include <project_vertex>\n vRW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; uniform float uRT; varying vec3 vRW;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 rp = ${roof ? 'vec2(vRW.z, -abs(vRW.x) * 1.6)' : 'vec2(vRW.z, vRW.y)'};      // (across the pane, up the way the water comes from)
        float rWob = (texture2D(uNoise, vec2(rp.x * 0.9, rp.y * 0.35 + uRT * 0.05)).r - 0.5) * 0.09;
        float rA = texture2D(uNoise, vec2((rp.x + rWob) * 1.9, rp.y * 0.045 + uRT * 0.085)).g, rB = texture2D(uNoise, vec2((rp.x - rWob) * 4.3 + 0.37, rp.y * 0.07 + uRT * 0.14)).b;
        float rRun = smoothstep(0.6, 0.74, rA) * 0.7 + smoothstep(0.62, 0.8, rB) * 0.45;
        float rBead = smoothstep(0.7, 0.86, texture2D(uNoise, rp * 3.7 + 0.11).b) * (0.6 + 0.4 * sin(uRT * 0.9 + rp.x * 31.0));
        float rSky = 0.93 + 0.07 * sin(uRT * 0.11 + vRW.z * 0.045) + 0.04 * sin(uRT * 0.27 + vRW.z * 0.13);
        diffuseColor.rgb *= rSky * (0.86 + 0.5 * rRun + 0.22 * rBead) ${roof ? '* (0.8 + 0.4 * texture2D(uNoise, vRW.zx * 0.31).g)' : ''};`); };
  m.customProgramCacheKey = () => 'halden-rain-' + (roof ? 1 : 0); return m;
}
const BANNER_V = /* glsl */`
uniform float uBT; uniform vec2 uBSize; varying vec3 vBLamp;
vec3 bannerWave(vec2 p, float ph) {      // (offset along the cloth normal, d/dx, d/dy) in metres, local plane coordinates; pinned along the top
  float v = 0.5 - p.y, u = p.x, a = pow(max(v, 0.0), 0.8), da = v > 1e-3 ? 0.8 * pow(v, -0.2) : 0.0;
  // v11 owner21 hallrich: WEIGHT: the hem carries a batten, so the folds die out over the last quarter and the foot hangs straight; the whole cloth swings on its
  // v11 owner21 hallrich: rod in the hall's slow air (a pendulum of a few centimetres, each banner in its own time) and a long swell travels down it
  float hT = clamp((v - 0.72) / 0.28, 0.0, 1.0), hS = hT * hT * (3.0 - 2.0 * hT), hK = 1.0 - 0.72 * hS; da = da * hK - a * 0.72 * 6.0 * hT * (1.0 - hT) / 0.28; a *= hK;      // v11 owner21 hallrich:
  float sw1 = 0.034 * sin(uBT * 0.43 + ph * 21.0) + 0.016 * sin(uBT * 0.71 + ph * 47.0), sK = 6.2832 * 0.7, sP = sK * v - uBT * 0.52 + ph * 17.0, sA = 0.03 * v * (1.0 - 0.6 * hS);      // v11 owner21 hallrich:
  float k1 = 6.2832 * (2.1 + 0.7 * ph), k2 = 6.2832 * 3.6, q2 = 6.2832 * (0.55 + ph), k3 = 6.2832 * 0.9;
  float f1 = sin(k1 * u + 6.2832 * ph + 0.5 * sin(uBT * 0.23 + ph * 9.0)), f2 = sin(k2 * u - q2 * v + ph * 4.0 + uBT * 0.31), f3 = sin(k3 * u + uBT * 0.4 + ph * 11.0);
  float w = a * (0.050 * f1 + 0.022 * f2) + v * v * 0.07 * f3 + v * sw1 + sA * sin(sP);      // v11 owner21 hallrich: (+ the swing, + the swell)
  float dwdu = a * (0.050 * k1 * cos(k1 * u + 6.2832 * ph + 0.5 * sin(uBT * 0.23 + ph * 9.0)) + 0.022 * k2 * cos(k2 * u - q2 * v + ph * 4.0 + uBT * 0.31)) + v * v * 0.07 * k3 * cos(k3 * u + uBT * 0.4 + ph * 11.0);
  float dwdv = da * (0.050 * f1 + 0.022 * f2) + a * (-0.022 * q2 * cos(k2 * u - q2 * v + ph * 4.0 + uBT * 0.31)) + 2.0 * v * 0.07 * f3
    + sw1 + 0.03 * (1.0 - 0.6 * hS) * sin(sP) - 0.03 * v * 0.6 * (6.0 * hT * (1.0 - hT) / 0.28) * sin(sP) + sA * sK * cos(sP);      // v11 owner21 hallrich: (their slopes)
  return vec3(w, dwdu / uBSize.x, -dwdv / uBSize.y);
}`;

// ------------------------------------------------------------------------------------------------------------------ architecture
function haunch(c, occ, [bx, bz], [dx, dz], L, y1, hw = CS, ch = 0.05) {      // sloping bracket from a column face out to the soffit of a beam at y1
  const y0 = y1 - L * 0.87, px = -dz, pz = dx;
  const sec = (o, yb) => [[-hw, y1 + ch], [-hw, yb + ch], [-hw + ch, yb], [hw - ch, yb], [hw, yb + ch], [hw, y1 + ch]].map(([a, y]) => [bx + dx * o + px * a, y, bz + dz * o + pz * a]);
  c.with({ style: ST.BEAM, rot: dx !== 0 ? 0 : 2, max: 1.3, drip: y1 + 1.5 }, () => c.loft(sec(0, y0), sec(L, y1), { center: [bx + dx * L * 0.4, y1 + 1.5, bz + dz * L * 0.4] }));
  for (const [f0, f1] of [[0, 0.45], [0.45, 0.8]]) {      // stepped occluders that stay inside the wedge
    const xa = bx + dx * L * f0, xb = bx + dx * L * f1, za = bz + dz * L * f0, zb = bz + dz * L * f1;
    occ(Math.min(xa, xb) - Math.abs(px) * hw, lerp(y0, y1, f1), Math.min(za, zb) - Math.abs(pz) * hw, Math.max(xa, xb) + Math.abs(px) * hw, y1, Math.max(za, zb) + Math.abs(pz) * hw);
  }
}

function buildArchitecture(B, occ, windows) {
  const c = B.conc;
  // ---- columns, their heads, the pilasters on the outer walls
  for (const sx of [-1, 1]) COLZ.forEach((cz, k) => {
    const cx = sx * CX, h = CS, ch = 0.045, seed = k * 2 + (sx > 0 ? 1 : 0) + 1;
    const oct = [[cx - h + ch, cz - h], [cx + h - ch, cz - h], [cx + h, cz - h + ch], [cx + h, cz + h - ch], [cx + h - ch, cz + h], [cx - h + ch, cz + h], [cx - h, cz + h - ch], [cx - h, cz - h + ch]];
    if (!B.nave)      // v11 owner26 hall4: (the column is the portal's leg: hallnave.js)
    c.with({ style: ST.COLUMN, rot: 1, drip: HEAD_Y + 1, seed, max: 1.2 }, () => {
      c.prism(oct, 'y', 0, HEAD_Y);
      c.box(cx - h, HEAD_Y, cz - h, cx + h, BEAM_Y, cz + h, 'y+');
    });
    if (!B.nave)      // v11 owner26 hall4: (no haunches)
    c.with({ seed }, () => {
      haunch(c, occ, [cx - sx * h, cz], [-sx, 0], 3.0, BEAM_Y);                 // into the nave
      haunch(c, occ, [cx + sx * h, cz], [sx, 0], 1.9, BEAM_Y);                  // over the gallery
      haunch(c, occ, [sx * (W - 0.45), cz], [-sx, 0], 1.9, BEAM_Y);             // from the pilaster
      haunch(c, occ, [cx, cz + h], [0, 1], 2.2, LBEAM_Y); haunch(c, occ, [cx, cz - h], [0, -1], 2.2, LBEAM_Y);
    });
    occ(cx - h, 0, cz - h, cx + h, BEAM_Y, cz + h);
    const px = sx * (W - 0.45), c4 = 0.04;
    c.with({ style: ST.COLUMN, rot: 1, drip: BEAM_Y, seed: seed + 40, max: 1.2 }, () => c.prism([[sx * W, cz - h], [px + sx * c4, cz - h], [px, cz - h + c4], [px, cz + h - c4], [px + sx * c4, cz + h], [sx * W, cz + h]], 'y', 0, BEAM_Y, { closed: false }));
    occ(px, 0, cz - h, sx * W, BEAM_Y, cz + h);
  });
  // ---- beams
  COLZ.forEach((cz, k) => {
    if (!B.nave)      // v11 owner26 hall4: (no downstand beams: the ribs)
    c.with({ style: ST.BEAM, max: 1.3, drip: CEIL + 2, seed: 70 + k }, () => c.prism([[cz - CS, CEIL], [cz - CS, BEAM_Y + 0.05], [cz - CS + 0.05, BEAM_Y], [cz + CS - 0.05, BEAM_Y], [cz + CS, BEAM_Y + 0.05], [cz + CS, CEIL]], 'x', -W, W, { closed: false }));
    occ(-W, BEAM_Y, cz - CS, W, CEIL + COFFER, cz + CS);
  });
  for (const sx of [-1, 1]) {
    c.with({ style: ST.BEAM, rot: 2, max: 1.3, drip: CEIL + 2, seed: 90 + sx }, () => c.prism([[sx * NH, CEIL], [sx * NH, LBEAM_Y + 0.05], [sx * (NH + 0.05), LBEAM_Y], [sx * (NH + 1.15), LBEAM_Y], [sx * (NH + 1.2), LBEAM_Y + 0.05], [sx * (NH + 1.2), CEIL]], 'z', ZB, ZF, { closed: false }));
    occ(sx * NH, LBEAM_Y, ZB, sx * (NH + 1.2), CEIL + COFFER, ZF);
  }
  // ---- coffered ceiling: every panel between beams is a grid of tapered coffers, ribs 0.32 m wide at the soffit
  const cofferAO = p => lerp(0.92, 0.42, clamp((p[1] - CEIL) / COFFER));
  const panel = (x0, x1, z0, z1, nx, nz, pz = (z1 - z0) / nz) => {
    const px = (x1 - x0) / nx, rib = 0.16, taper = 0.15, zs = (z0 + z1) / 2 - pz * nz / 2, dn = [0, -1, 0];
    c.with({ style: ST.PLAIN, ao: cofferAO, drip: 60, seed: 100 }, () => {
      if (zs > z0 + 1e-3) { c.quad([x0, CEIL, z0], [x1, CEIL, z0], [x1, CEIL, zs], [x0, CEIL, zs], dn); c.quad([x0, CEIL, z1], [x1, CEIL, z1], [x1, CEIL, z1 - (zs - z0)], [x0, CEIL, z1 - (zs - z0)], dn); }
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const ax = x0 + i * px, bx = ax + px, az = zs + j * pz, bz = az + pz;
        const outer = rectPts(ax, az, bx, bz, p => [p[0], CEIL, p[1]]), mouth = rectPts(ax + rib, az + rib, bx - rib, bz - rib, p => [p[0], CEIL, p[1]]);
        const top = rectPts(ax + rib + taper, az + rib + taper, bx - rib - taper, bz - rib - taper, p => [p[0], CEIL + COFFER, p[1]]);
        c.loft(outer, mouth, { closed: true, out: dn }); c.loft(mouth, top, { closed: true, inward: true, center: [(ax + bx) / 2, CEIL + 0.3, (az + bz) / 2] });
        // v11 owner21 hallrich: the middle coffer of every full bay is a roof light: a concrete well 1.3 m deep under wired glass in steel bars, rain running on it
        if (B.sky && nx === 11 && nz === 3 && i === 5 && j === 1 && az > ZB + 6) {      // v11 owner21 hallrich:
          const y2 = CEIL + COFFER + 1.3, tx0 = ax + rib + taper, tx1 = bx - rib - taper, tz0 = az + rib + taper, tz1 = bz - rib - taper, up = rectPts(tx0, tz0, tx1, tz1, p => [p[0], y2, p[1]]);      // v11 owner21 hallrich:
          c.with({ ao: () => 0.95, max: 0.7 }, () => c.loft(top, up, { closed: true, inward: true, center: [(ax + bx) / 2, CEIL + COFFER + 0.6, (az + bz) / 2] }));      // v11 owner21 hallrich:
          B.sky.with({ uvFn: p => [(p[0] - tx0) / (tx1 - tx0), (p[2] - tz0) / (tz1 - tz0)] }, () => B.sky.quad(up[0], up[1], up[2], up[3], dn));      // v11 owner21 hallrich:
          B.steel.with({ color: [0.03, 0.033, 0.036] }, () => { const yb = y2 - 0.07, t = 0.03;      // v11 owner21 hallrich: the glazing bars
            B.steel.box(tx0, yb, tz0, tx1, y2 - 0.005, tz0 + 0.05); B.steel.box(tx0, yb, tz1 - 0.05, tx1, y2 - 0.005, tz1); B.steel.box(tx0, yb, tz0, tx0 + 0.05, y2 - 0.005, tz1); B.steel.box(tx1 - 0.05, yb, tz0, tx1, y2 - 0.005, tz1);
            for (const f of [1 / 3, 2 / 3]) { const x = lerp(tx0, tx1, f), z = lerp(tz0, tz1, f); B.steel.box(x - t / 2, yb, tz0, x + t / 2, y2 - 0.005, tz1); B.steel.box(tx0, yb + 0.02, z - t / 2, tx1, y2 - 0.005, z + t / 2); } });
        } else c.quad(top[0], top[1], top[2], top[3], dn);      // v11 owner21 hallrich: (else)
      }
    });
  };
  const zCuts = [ZF, ...COLZ.flatMap(z => [z + CS, z - CS]), ZB];      // z intervals between the transverse beams
  if (!B.nave)      // v11 owner26 hall4: (no coffered lid: the vault)
  for (let i = 0; i < zCuts.length; i += 2) { const z1 = zCuts[i], z0 = zCuts[i + 1], full = z1 - z0 > 5;
    panel(-NH, NH, z0, z1, 11, full ? 3 : 1, (H.bay - H.colSize) / 3); for (const sx of [-1, 1]) panel(Math.min(sx * (NH + 1.2), sx * W), Math.max(sx * (NH + 1.2), sx * W), z0, z1, 2, full ? 3 : 1, (H.bay - H.colSize) / 3); }
  occ(-W - WALL_T, CEIL, ZB - WALL_T, W + WALL_T, CEIL + 1.4, ZF + WALL_T, 1); occ(-W - WALL_T, CEIL + COFFER, ZB - WALL_T, W + WALL_T, CEIL + 1.4, ZF + WALL_T, 2);
  // ---- outer walls with the slit windows
  for (const sx of [-1, 1]) {
    const X = sx * W, XG = sx * GLASS_X, inw = [-sx, 0, 0], side = sx < 0 ? 0 : 1;
    c.with({ style: ST.WALL, max: 1.2, seed: 110 + sx }, () => {
      c.with({ drip: SLAB_Y }, () => c.quad([X, 0, ZB], [X, 0, ZF], [X, SLAB_Y, ZF], [X, SLAB_Y, ZB], inw));
      c.with({ drip: SILL_IN + 0.3 }, () => c.quad([X, GY, ZB], [X, GY, ZF], [X, SILL_IN, ZF], [X, SILL_IN, ZB], inw));
      c.with({ drip: CEIL }, () => c.quad([X, HEAD_IN, ZB], [X, HEAD_IN, ZF], [X, CEIL, ZF], [X, CEIL, ZB], inw));
      const edges = [ZB, ...WIN_Z.flatMap(z => [z - WIN.width / 2 - SPLAY, z + WIN.width / 2 + SPLAY]), ZF];
      for (let i = 0; i < edges.length; i += 2) c.with({ drip: CEIL }, () => c.quad([X, SILL_IN, edges[i]], [X, SILL_IN, edges[i + 1]], [X, HEAD_IN, edges[i + 1]], [X, HEAD_IN, edges[i]], inw));
    });
    WIN_Z.forEach((zc, wi) => {
      const g2 = WIN.width / 2, a2 = g2 + SPLAY;
      const inner = [[X, SILL_IN, zc - a2], [X, SILL_IN, zc + a2], [X, HEAD_IN, zc + a2], [X, HEAD_IN, zc - a2]], outer = [[XG, WIN.yBottom, zc - g2], [XG, WIN.yBottom, zc + g2], [XG, WIN.yTop, zc + g2], [XG, WIN.yTop, zc - g2]];
      c.with({ style: ST.REVEAL, drip: HEAD_IN, max: 1.6, seed: 120 + wi }, () => c.loft(inner, outer, { closed: true, inward: true, center: [(X + XG) / 2, (WIN.yBottom + WIN.yTop) / 2, zc] }));
      // glass (a variant of the atlas per window) and the steel glazing bars: frame, one mullion, seven transoms
      const variant = Math.floor(hash(wi, side + 5) * 4), gx = XG + sx * 0.012, gl = B.glass[side];
      gl.with({ uvFn: p => [(variant + (p[2] - zc + g2) / WIN.width) / 4, (p[1] - WIN.yBottom) / (WIN.yTop - WIN.yBottom)] }, () => gl.quad([gx, WIN.yBottom, zc - g2], [gx, WIN.yBottom, zc + g2], [gx, WIN.yTop, zc + g2], [gx, WIN.yTop, zc - g2], inw));
      const bar = (y0, y1, z0, z1, d = 0.05) => { const xa = Math.min(XG, XG - sx * d), xb = Math.max(XG, XG - sx * d); B.steel.with({ color: [0.045, 0.05, 0.055] }, () => B.steel.box(xa, y0, z0, xb, y1, z1, sx > 0 ? 'x+' : 'x-')); B.shadow.box(xa, y0, z0, xb, y1, z1); };
      bar(WIN.yBottom, WIN.yTop, zc - g2, zc - g2 + 0.045); bar(WIN.yBottom, WIN.yTop, zc + g2 - 0.045, zc + g2); bar(WIN.yBottom, WIN.yBottom + 0.045, zc - g2, zc + g2); bar(WIN.yTop - 0.045, WIN.yTop, zc - g2, zc + g2);
      bar(WIN.yBottom, WIN.yTop, zc - 0.018, zc + 0.018, 0.06); for (let j = 1; j < 8; j++) { const y = WIN.yBottom + j * (WIN.yTop - WIN.yBottom) / 8; bar(y - 0.016, y + 0.016, zc - g2, zc + g2, 0.04); }
      windows.push({ centre: new THREE.Vector3(XG, (WIN.yBottom + WIN.yTop) / 2, zc), width: WIN.width, height: WIN.yTop - WIN.yBottom, normal: new THREE.Vector3(-sx, 0, 0) });
    });
    // occluders: the wall below the sills and above the heads; the piers between the reveals as true wedges for the shadow pass, as boxes for ambient
    const xa = Math.min(X, XG), xb = Math.max(X, XG), xc = Math.min(XG, sx * (W + WALL_T)), xd = Math.max(XG, sx * (W + WALL_T)), za = ZB - WALL_T, zb = ZF + WALL_T;
    occ(xa, 0, za, xb, SILL_IN, zb); occ(xc, 0, za, xd, WIN.yBottom, zb); occ(xa, HEAD_IN, za, xb, CEIL + 1.4, zb); occ(xc, WIN.yTop, za, xd, CEIL + 1.4, zb);
    const stops = [za, ...WIN_Z, zb];
    for (let i = 0; i < stops.length - 1; i++) {
      const z0 = stops[i], z1 = stops[i + 1], l = i === 0 ? 0 : 1, r = i === stops.length - 2 ? 0 : 1, g2 = WIN.width / 2;
      occ(Math.min(X, sx * (W + WALL_T)), SILL_IN, z0 + l * (g2 + SPLAY / 2), Math.max(X, sx * (W + WALL_T)), HEAD_IN, z1 - r * (g2 + SPLAY / 2), 1);
      B.shadow.prism([[X, z0 + l * (g2 + SPLAY)], [X, z1 - r * (g2 + SPLAY)], [XG, z1 - r * g2], [sx * (W + WALL_T), z1 - r * g2], [sx * (W + WALL_T), z0 + l * g2], [XG, z0 + l * g2]], 'y', SILL_IN - 0.05, HEAD_IN + 0.05, { cap0: true, cap1: true });
    }
    // ---- gallery: slab, edge beam and solid balustrade as one profile along the hall
    const P = [[13.14, FASCIA_Y], [13.56, FASCIA_Y], [13.6, FASCIA_Y + 0.04], [13.6, SLAB_Y], [W, SLAB_Y], [W, GY], [13.38, GY], [13.38, RAIL_TOP - 0.14], [13.425, RAIL_TOP - 0.14], [13.425, RAIL_TOP - 0.03], [13.395, RAIL_TOP],
      [13.085, RAIL_TOP], [13.055, RAIL_TOP - 0.03], [13.055, RAIL_TOP - 0.14], [13.1, RAIL_TOP - 0.14], [13.1, GY + 0.03], [13.13, GY + 0.03], [13.13, GY - 0.03], [13.1, GY - 0.03], [13.1, FASCIA_Y + 0.04]].map(p => [p[0] * sx, p[1]]);
    c.with({ style: ST.PRECAST, max: 1.2, drip: RAIL_TOP - 0.14, seed: 130 + sx }, () => c.prism(P, 'z', ZB, ZF, { edge: i => i === 4 ? false : i === 3 || i === 0 ? { style: ST.PLAIN } : i === 5 ? { style: ST.FLOOR } : null }));
    occ(Math.min(sx * FASCIA_X, sx * W), SLAB_Y, ZB, Math.max(sx * FASCIA_X, sx * W), GY, ZF); occ(Math.min(sx * FASCIA_X, sx * 13.6), FASCIA_Y, ZB, Math.max(sx * FASCIA_X, sx * 13.6), SLAB_Y, ZF);
    occ(Math.min(sx * FASCIA_X, sx * 13.38), GY, ZB, Math.max(sx * FASCIA_X, sx * 13.38), RAIL_TOP, ZF);
    COLZ.forEach((cz, k) => {      // beams under the gallery slab, column to pilaster
      const b = 0.34, y0 = SLAB_Y - 0.75, xa2 = sx * (CX + CS), xb2 = sx * (W - 0.45);
      c.with({ style: ST.BEAM, max: 1.3, drip: SLAB_Y, seed: 140 + k }, () => c.prism([[cz - b, SLAB_Y], [cz - b, y0 + 0.04], [cz - b + 0.04, y0], [cz + b - 0.04, y0], [cz + b, y0 + 0.04], [cz + b, SLAB_Y]], 'x', xa2, xb2, { closed: false }));
      occ(Math.min(xa2, xb2), y0, cz - b, Math.max(xa2, xb2), SLAB_Y, cz + b);
    });
  }
  // ---- telescreen wall: a massive frame standing 1.3 m proud, splayed into a rebate that houses the screen's own steel frame
  {
    const zf = FRAME_Z, hw = TS.width / 2 + 0.5, y0 = TS.center[1] - TS.height / 2 - 0.5, y1 = TS.center[1] + TS.height / 2 + 0.5, back = ZB - 0.05, fz = [0, 0, 1];
    const ring = (z, g) => [[-hw - g, y0 - g, z], [hw + g, y0 - g, z], [hw + g, y1 + g, z], [-hw - g, y1 + g, z]];
    c.with({ style: ST.ENDWALL, max: 1.2, drip: CEIL, seed: 150 }, () => {
      for (const sx of [-1, 1]) { const e = 0.05; c.quad([sx * NH, 0, ZB], [sx * W, 0, ZB], [sx * W, CEIL, ZB], [sx * NH, CEIL, ZB], fz); c.quad([sx * NH, 0, ZB], [sx * NH, 0, zf - e], [sx * NH, CEIL, zf - e], [sx * NH, CEIL, ZB], [sx, 0, 0]);
        c.quad([sx * NH, 0, zf - e], [sx * (NH - e), 0, zf], [sx * (NH - e), CEIL, zf], [sx * NH, CEIL, zf - e], [sx, 0, 1]);
        c.quad([sx * (hw + 0.26), DAIS_Y, zf], [sx * (NH - e), DAIS_Y, zf], [sx * (NH - e), CEIL, zf], [sx * (hw + 0.26), CEIL, zf], fz); }
      c.quad([-hw - 0.26, y1 + 0.26, zf], [hw + 0.26, y1 + 0.26, zf], [hw + 0.26, CEIL, zf], [-hw - 0.26, CEIL, zf], fz);
      c.with({ drip: y0 }, () => c.quad([-hw - 0.26, DAIS_Y, zf], [hw + 0.26, DAIS_Y, zf], [hw + 0.26, y0 - 0.26, zf], [-hw - 0.26, y0 - 0.26, zf], fz));
    });
    c.with({ style: ST.PLAIN, max: 1.6, seed: 151, drip: 60 }, () => {
      c.loft(ring(zf, 0.26), ring(zf - 0.06, 0.2), { closed: true, out: fz });
      c.loft(ring(zf - 0.06, 0.2), ring(ZB + 0.6, 0), { closed: true, inward: true, center: [0, TS.center[1], zf - 0.5] }); c.loft(ring(ZB + 0.6, 0), ring(back, 0), { closed: true, inward: true, center: [0, TS.center[1], ZB + 0.3] });
      c.with({ ao: () => 0.35 }, () => c.quad(...ring(back, 0), fz));
    });
    occ(-W - WALL_T, 0, ZB - WALL_T, W + WALL_T, CEIL + 1.4, ZB);
    for (const sx of [-1, 1]) occ(Math.min(sx * (hw + 0.26), sx * NH), DAIS_Y, ZB, Math.max(sx * (hw + 0.26), sx * NH), CEIL, zf);
    occ(-hw - 0.26, y1 + 0.26, ZB, hw + 0.26, CEIL, zf); occ(-hw - 0.26, DAIS_Y, ZB, hw + 0.26, y0 - 0.26, zf);
    // the dais: three steps across the whole hall
    const prof = [[ZB, DAIS_Y]]; for (let s = 0; s < 3; s++) { const z = DAIS_Z + s * 0.4, y = DAIS_Y - s * 0.18; prof.push([z - 0.025, y], [z, y - 0.025], [z, y - 0.18]); occ(-W, 0, s === 0 ? ZB : z - 0.4, W, y, z); }
    c.with({ style: ST.STEP, max: 1.6, seed: 152, drip: 60 }, () => c.prism(prof, 'x', -W, W, { closed: false }));
  }
  // ---- entrance wall, doorway and its concrete surround
  {
    const fz = [0, 0, -1], zs = ZF - 0.5, hw = DOOR_HW, ow = hw + 0.8, oh = DOOR_H + 0.9, g = 0.06;
    c.with({ style: ST.ENDWALL, max: 1.2, drip: CEIL, seed: 160 }, () => {
      for (const sx of [-1, 1]) c.quad([sx * hw, 0, ZF], [sx * W, 0, ZF], [sx * W, CEIL, ZF], [sx * hw, CEIL, ZF], fz);
      c.quad([-hw, DOOR_H, ZF], [hw, DOOR_H, ZF], [hw, CEIL, ZF], [-hw, CEIL, ZF], fz);
    });
    const full = [[-ow, 0], [-hw, 0], [-hw, DOOR_H], [hw, DOOR_H], [hw, 0], [ow, 0], [ow, oh], [-ow, oh]], front = [[-ow + g, 0], [-hw - g, 0], [-hw - g, DOOR_H + g], [hw + g, DOOR_H + g], [hw + g, 0], [ow - g, 0], [ow - g, oh - g], [-ow + g, oh - g]];
    c.with({ style: ST.PLAIN, max: 1.6, seed: 161, drip: oh }, () => {
      c.prism(full, 'z', zs + g, ZF + WALL_T, { edge: i => (i === 0 || i === 4) ? false : null });
      c.loft(full.map(p => [p[0], p[1], zs + g]), front.map(p => [p[0], p[1], zs]), { closed: true, out: fz }); c.cap(front.map(p => [p[0], p[1], zs]), front, fz);
    });
    for (const sx of [-1, 1]) { occ(Math.min(sx * hw, sx * (W + WALL_T)), 0, ZF, Math.max(sx * hw, sx * (W + WALL_T)), CEIL + 1.4, ZF + WALL_T); occ(Math.min(sx * hw, sx * ow), 0, zs, Math.max(sx * hw, sx * ow), oh, ZF); }
    occ(-hw, DOOR_H, ZF, hw, CEIL + 1.4, ZF + WALL_T); occ(-hw, DOOR_H, zs, hw, oh, ZF);
  }
  // ---- stand-in floor (and the threshold, which stays even when the real floor replaces the stand-in)
  B.floor.with({ style: ST.FLOOR, max: 2.0, seed: 170, drip: 60 }, () => B.floor.quad([-W, 0, ZB], [W, 0, ZB], [W, 0, ZF], [-W, 0, ZF], [0, 1, 0]));
  c.with({ style: ST.FLOOR, max: 1.0, seed: 171, drip: 60 }, () => c.quad([-DOOR_HW, 0, ZF], [DOOR_HW, 0, ZF], [DOOR_HW, 0, ZF + WALL_T], [-DOOR_HW, 0, ZF + WALL_T], [0, 1, 0]));
  occ(-W - WALL_T, -1, ZB - WALL_T, W + WALL_T, 0, ZF + WALL_T + 12, 1);
}

// ---- the lobby beyond the doors: an unlit, over-bright backdrop (HDR vertex colours), so a figure in the doorway is a silhouette
function buildLobby(L, occ) {
  const z0 = ZF + WALL_T, z1 = z0 + 9, x1 = 7, y1 = 6.2, cold = v => [0.78 * 0.2 * v, 0.95 * 0.2 * v, 1.14 * 0.2 * v];
  const band = (a, b, c, d, out, v0, v1, ya, yb) => L.with({ max: 1.2, colorFn: p => cold(lerp(v0, v1, clamp((p[1] - ya) / (yb - ya)))) }, () => L.quad(a, b, c, d, out));
  for (const sx of [-1, 1]) {
    band([sx * x1, 0, z0], [sx * x1, 0, z1], [sx * x1, 1.5, z1], [sx * x1, 1.5, z0], [-sx, 0, 0], 0.32, 0.5, 0, 1.5); band([sx * x1, 1.5, z0], [sx * x1, 1.5, z1], [sx * x1, y1, z1], [sx * x1, y1, z0], [-sx, 0, 0], 1.3, 3.0, 1.5, y1);
    band([sx * DOOR_HW, 0, z0], [sx * x1, 0, z0], [sx * x1, y1, z0], [sx * DOOR_HW, y1, z0], [0, 0, 1], 0.5, 1.6, 0, y1);
  }
  band([-DOOR_HW, DOOR_H, z0], [DOOR_HW, DOOR_H, z0], [DOOR_HW, y1, z0], [-DOOR_HW, y1, z0], [0, 0, 1], 1.2, 1.6, DOOR_H, y1);
  band([-x1, 0, z1], [x1, 0, z1], [x1, 1.5, z1], [-x1, 1.5, z1], [0, 0, -1], 0.4, 0.62, 0, 1.5); band([-x1, 1.5, z1], [x1, 1.5, z1], [x1, y1, z1], [-x1, y1, z1], [0, 0, -1], 1.9, 3.6, 1.5, y1);
  L.with({ color: cold(0.2) }, () => { L.box(-x1, 1.5, z1 - 0.03, x1, 1.58, z1); for (const sx of [-1, 1]) L.box(Math.min(sx * x1, sx * (x1 - 0.03)), 1.5, z0, Math.max(sx * x1, sx * (x1 - 0.03)), 1.58, z1); });
  for (let i = 0; i < 20; i++) for (let j = 0; j < 13; j++) { const xa = -x1 + i * 0.7, za = z0 + j * (9 / 13), v = lerp(0.14, 0.62, (j + 0.5) / 13) * (1 - 0.5 * Math.abs(xa + 0.35) / x1) * ((i + j) % 2 ? 1 : 0.5);
    L.with({ color: cold(v) }, () => L.quad([xa, 0, za], [xa + 0.7, 0, za], [xa + 0.7, 0, za + 9 / 13], [xa, 0, za + 9 / 13], [0, 1, 0])); }
  L.with({ color: [0.035, 0.03, 0.025] }, () => { L.box(-x1 + 0.08, 0.4, z0 + 1.2, -x1 + 0.52, 0.46, z0 + 6.2); for (const z of [z0 + 1.5, z0 + 3.7, z0 + 5.9]) L.box(-x1 + 0.12, 0, z - 0.03, -x1 + 0.48, 0.4, z + 0.03); });
  L.with({ color: cold(0.42) }, () => { for (let i = 0; i < 14; i++) L.box(-0.9 + i * 0.13, 0.12, z1 - 0.16, -0.9 + i * 0.13 + 0.09, 0.82, z1 - 0.04); L.box(-0.95, 0.06, z1 - 0.12, 0.95, 0.12, z1 - 0.08); });
  L.with({ color: cold(1.5) }, () => L.quad([-x1, y1, z0], [x1, y1, z0], [x1, y1, z1], [-x1, y1, z1], [0, -1, 0]));
  for (const x of [-3.2, 0, 3.2]) for (const z of [z0 + 2.2, z0 + 6]) { L.with({ color: cold(15) }, () => L.box(x - 0.32, y1 - 0.07, z - 1.25, x + 0.32, y1 - 0.02, z + 1.25, 'y+')); L.with({ color: cold(0.3) }, () => L.box(x - 0.4, y1 - 0.11, z - 1.33, x + 0.4, y1 - 0.06, z + 1.33, 'y+y-')); }
  // far wall: a dark service door off-centre, a notice board, a cast Halden mark as a pale disc
  L.with({ color: [0.05, 0.07, 0.09] }, () => L.box(3.4, 0, z1 - 0.06, 4.7, 2.25, z1)); L.with({ color: [0.34, 0.3, 0.2] }, () => L.box(-5.6, 1.75, z1 - 0.05, -3.1, 3.0, z1));
  for (let i = 0; i < 9; i++) { const x = -5.45 + (i % 5) * 0.47 + hash(i, 3) * 0.08, y = 1.86 + Math.floor(i / 5) * 0.56 + hash(i, 4) * 0.06; L.with({ color: cold(1.6 + hash(i, 5)) }, () => L.box(x, y, z1 - 0.06, x + 0.3 + hash(i, 6) * 0.1, y + 0.42, z1 - 0.05)); }
  occ(-x1 - 0.3, y1, z0, x1 + 0.3, y1 + 0.3, z1 + 0.3, 2); occ(-x1 - 0.3, 0, z0, -x1, y1, z1 + 0.3, 2); occ(x1, 0, z0, x1 + 0.3, y1, z1 + 0.3, 2); occ(-x1, 0, z1, x1, y1, z1 + 0.3, 2);
}

// ------------------------------------------------------------------------------------------------------------------ dressing
const GALV = [0.2, 0.21, 0.22], CAST = [0.05, 0.053, 0.056], HORN = [0.3, 0.32, 0.32], DARK = [0.035, 0.037, 0.04], CAM = [0.2, 0.2, 0.19];
function saddle(g, x, y, z, r) {      // conduit saddle clip: half band over the tube, two ears screwed to the wall
  const n = 8, w = 0.011, R = r + 0.0025;
  for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI, p = a => [x + Math.cos(a) * R, 0, z + Math.sin(a) * R];
    const A = p(a0), Bp = p(a1); g.quad([A[0], y - w, A[2]], [Bp[0], y - w, Bp[2]], [Bp[0], y + w, Bp[2]], [A[0], y + w, A[2]], [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)]); }
  for (const s of [-1, 1]) { g.box(Math.min(x + s * R, x + s * (R + 0.024)), y - w, 0.0004, Math.max(x + s * R, x + s * (R + 0.024)), y + w, 0.003, 'z-'); g.tube([x + s * (R + 0.013), y, 0.003], [x + s * (R + 0.013), y, 0.0055], 0.0045, 6, 2); }
}
function junctionBox(g, x, y, w, h, d, z0 = 0) {      // cast conduit box, face plate, four screws, glands top and bottom. Local frame: +Z out of the wall
  const c = 0.008, pr = (a, b, k) => [[x - a + k, y - b], [x + a - k, y - b], [x + a, y - b + k], [x + a, y + b - k], [x + a - k, y + b], [x - a + k, y + b], [x - a, y + b - k], [x - a, y - b + k]];
  g.prism(pr(w / 2, h / 2, c), 'z', z0, z0 + d - 0.006); g.prism(pr(w / 2 + 0.004, h / 2 + 0.004, c), 'z', z0 + d - 0.006, z0 + d, { cap1: true, cap0: true });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.tube([x + sx * (w / 2 - 0.016), y + sy * (h / 2 - 0.016), z0 + d], [x + sx * (w / 2 - 0.016), y + sy * (h / 2 - 0.016), z0 + d + 0.003], 0.006, 6, 2);
  for (const sy of [-1, 1]) g.tube([x, y + sy * h / 2, z0 + 0.0205], [x, y + sy * (h / 2 + 0.022), z0 + 0.0205], 0.018, 8, 3);
}
function buildDressing(B, occ, labels) {
  const steel = B.steel, paint = B.paint;
  for (const sx of [-1, 1]) {
    // ---- on every column, nave face: conduit, two boxes, the horn loudspeaker, the camera bracket, the stencilled bay number
    if (!B.nave)      // v11 owner26 hall4: (no conduit, horns, camera brackets or stencils on the pylons)
    COLZ.forEach((cz, k) => {
      const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, sx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-sx, 0, 0)).setPosition(sx * NH, k === COLZ.length - 1 ? DAIS_Y : 0, cz);
      const cx = 0.39, cz0 = 0.0205;
      steel.with({ m, color: GALV }, () => {
        steel.tube([cx, 0.02, cz0], [cx, 1.2, cz0], 0.0125, 10); steel.tube([cx, 1.4, cz0], [cx, 4.38, cz0], 0.0125, 10);
        for (const y of [0.4, 2.0, 2.9, 3.8]) saddle(steel, cx, y, cz0, 0.0125);
        steel.tube([cx, 4.6, cz0], [cx, 4.8, cz0], 0.0125, 8); steel.tube([cx, 4.8, cz0], [0.08, 4.8, cz0], 0.0125, 8, 3);                                // feed to the loudspeaker
        steel.tube([cx - 0.09, 4.49, cz0], [-0.31, 4.49, cz0], 0.0125, 8, 3); steel.tube([-0.31, 4.49, cz0], [-0.31, 4.27, cz0], 0.0125, 8, 3); saddle(steel, -0.31, 4.38, cz0, 0.0125);      // feed to the camera
      });
      paint.with({ m, color: CAST }, () => { junctionBox(paint, cx, 1.3, 0.15, 0.2, 0.07); junctionBox(paint, cx, 4.49, 0.18, 0.22, 0.08); });
      // horn loudspeaker: wall plate, arm, re-entrant horn aimed out and down
      paint.with({ m, color: DARK }, () => { paint.box(-0.07, 4.71, 0, 0.07, 4.85, 0.008, 'z-'); steel.with({ m, color: DARK }, () => steel.tube([0, 4.78, 0.005], [0, 4.78, 0.2], 0.014, 8)); });
      const hm = m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 4.78, 0.24)).multiply(new THREE.Matrix4().makeRotationX(RAD * (105 + 6 * hash(k, 9)))).multiply(new THREE.Matrix4().makeRotationZ(RAD * 12 * (hash(k, 10 + sx) - 0.5)));
      const flare = []; for (let i = 0; i <= 9; i++) { const f = i / 9; flare.push([0.036 + 0.185 * Math.pow(f, 1.9), 0.02 + 0.36 * f]); }
      paint.with({ m: hm, color: HORN }, () => {
        paint.lathe([[0, -0.1], [0.05, -0.1], [0.068, -0.085], [0.068, -0.01], [0.036, 0.02], ...flare.slice(1), [0.232, 0.39], [0.228, 0.396]], 20);
        paint.with({ color: [0.1, 0.105, 0.105] }, () => { paint.lathe([[0.224, 0.394], ...flare.slice().reverse().map(p => [p[0] - 0.006, p[1] + 0.004])], 20, true); paint.lathe([[0, 0.3], [0.03, 0.27], [0.062, 0.2], [0.03, 0.1], [0.012, 0.03]], 12); });
        for (const s of [-1, 1]) paint.with({ color: DARK }, () => paint.box(s * 0.07 - 0.004, -0.06, -0.012, s * 0.07 + 0.004, 0.0, 0.012));      // yoke lugs
      });
      steel.with({ m: hm, color: DARK }, () => { steel.tube([-0.074, -0.03, 0], [0.074, -0.03, 0], 0.006, 6, 3); });
      // camera bracket (the head is a separate, panning instance)
      paint.with({ m, color: DARK }, () => paint.box(-0.37, 4.06, 0, -0.25, 4.27, 0.008, 'z-'));
      steel.with({ m, color: DARK }, () => { steel.tube([-0.31, 4.1, 0.006], [-0.31, 4.1, 0.26], 0.013, 8, 2); steel.tube([-0.31, 4.22, 0.006], [-0.31, 4.115, 0.2], 0.008, 6); steel.tube([-0.31, 4.1, 0.24], [-0.31, 4.15, 0.24], 0.02, 10, 2); });
      B.cams.push({ m, pivot: [-0.31, 4.15, 0.24], seed: k * 2 + (sx > 0 ? 1 : 0) });
      // stencilled bay number
      const li = labels.indexOf(`${sx < 0 ? 'A' : 'B'} ${String(k + 1).padStart(2, '0')}`), cols = 6, rows = Math.ceil(labels.length / cols), u0 = (li % cols) / cols, v0 = 1 - (Math.floor(li / cols) + 1) / rows;
      B.decal.with({ m, uvFn: p => [u0 + (p[0] + 0.33) / 0.52 / cols, v0 + (p[1] - 1.5) / 0.26 / rows] }, () => B.decal.quad([-0.33, 1.5, 0.003], [0.19, 1.5, 0.003], [0.19, 1.76, 0.003], [-0.33, 1.76, 0.003], [0, 0, 1]));
    });
    // ---- steel handrail on the balustrade
    steel.with({ color: [0.06, 0.065, 0.07] }, () => { const x = sx * 13.24, y = RAIL_TOP + 0.13; steel.tube([x, y, ZB], [x, y, ZF], 0.024, 10);
      for (let z = ZB + 0.9; z < ZF; z += 1.36) { steel.tube([x, RAIL_TOP, z], [x, y - 0.02, z], 0.011, 6); steel.tube([x, RAIL_TOP, z], [x, RAIL_TOP + 0.012, z], 0.03, 8, 2); } });
    // ---- under the gallery: duct hangers and grilles, the conduit that feeds the bulkhead lamps
    const dx = sx * 16.4, dy = 4.78;
    if (!B.nave)      // v11 owner26 hall4: (no duct hangers, grilles or conduit under the galleries)
    steel.with({ color: GALV }, () => {
      for (let z = ZB + 1.25; z < ZF; z += 3) { for (const s of [-1, 1]) steel.tube([dx + s * 0.42, dy - 0.04, z], [dx + s * 0.42, SLAB_Y, z], 0.006, 5); steel.box(dx - 0.47, dy - 0.045, z - 0.02, dx + 0.47, dy - 0.005, z + 0.02); }
      BAY_Z.forEach(z => { const gx0 = dx - sx * 0.35, gx1 = gx0 - sx * 0.025; steel.with({ color: [0.16, 0.17, 0.18] }, () => { steel.box(Math.min(gx0, gx1), dy + 0.07, z - 0.3, Math.max(gx0, gx1), dy + 0.35, z + 0.3, sx > 0 ? 'x+' : 'x-');
        for (let i = 0; i < 6; i++) { const y = dy + 0.1 + i * 0.042; steel.quad([gx1 - sx * 0.002, y, z - 0.27], [gx1 - sx * 0.002, y, z + 0.27], [gx1 - sx * 0.02, y + 0.03, z + 0.27], [gx1 - sx * 0.02, y + 0.03, z - 0.27], [-sx, 1, 0]); } }); });
      const wx = sx * (W - 0.021), wy = 3.85;
      for (let i = 0; i < COLZ.length - 1; i++) { const z0 = COLZ[i + 1] + CS, z1 = COLZ[i] - CS, zc = (z0 + z1) / 2; steel.tube([wx, wy, z0], [wx, wy, z1], 0.0125, 8); steel.tube([wx, wy, zc], [wx, 3.36, zc], 0.0125, 8);
        for (let z = z0 + 0.5; z < z1; z += 1.45) steel.box(Math.min(wx - 0.016, wx + 0.016), wy - 0.011, z - 0.011, Math.max(wx - 0.016, wx + 0.016), wy + 0.011, z + 0.011); }
    });
    if (!B.nave)      // v11 owner26 hall4: (no heating pipes)
    steel.with({ color: [0.11, 0.115, 0.12] }, () => { const px = sx * (W - 0.13);
      for (const y of [GY + 0.2, GY + 0.4]) steel.tube([px, y, ZB], [px, y, ZF], 0.03, 10);
      for (let z = ZB + 1.7; z < ZF; z += WIN_PITCH) { steel.box(Math.min(px - 0.012, px + 0.012), GY + 0.14, z - 0.02, Math.max(px - 0.012, px + 0.012), GY + 0.46, z + 0.02); steel.box(Math.min(sx * W, px), GY + 0.29, z - 0.015, Math.max(sx * W, px), GY + 0.31, z + 0.015); }
      for (let i = 0; i < COLZ.length - 1; i += 2) { const z = COLZ[i] - 1.1; steel.tube([px, GY + 0.2, z], [px, GY + 0.2, z + 0.16], 0.045, 10, 3); steel.tube([px, GY + 0.2, z + 0.08], [px - sx * 0.09, GY + 0.2, z + 0.08], 0.012, 6, 2); steel.tube([px - sx * 0.09, GY + 0.2, z + 0.08], [px - sx * 0.09, GY + 0.2, z + 0.081], 0.04, 10, 3); } });
    if (!B.nave)      // v11 owner26 hall4:
    paint.with({ color: CAST }, () => BAY_Z.forEach(z => { const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, sx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-sx, 0, 0)).setPosition(sx * W, 0, z); paint.with({ m }, () => junctionBox(paint, 0, 3.85, 0.11, 0.11, 0.055)); }));
    occ(Math.min(dx - 0.35, dx + 0.35), dy, ZB, Math.max(dx - 0.35, dx + 0.35), dy + 0.42, ZF, 1);
    // ---- banner rods under the coping, and a hooded trough lamp over every banner
    if (!B.nave)      // v11 owner26 hall4: (the banners hang under the fascia's light slot)
    steel.with({ color: DARK }, () => BAY_Z.forEach(z => { const x = sx * 12.99; steel.tube([x, RAIL_TOP - 0.2, z - 1.2], [x, RAIL_TOP - 0.2, z + 1.2], 0.014, 8, 3); for (const s of [-1, 1]) steel.tube([x, RAIL_TOP - 0.2, z + s * 1.12], [sx * 13.07, RAIL_TOP - 0.2, z + s * 1.12], 0.008, 6); }));
    if (!B.nave)      // v11 owner26 hall4:
    BAY_Z.forEach(z => troughLamp(B, [sx * 12.62, RAIL_TOP + 0.06, z], [0, 0, 1], [-sx, 0, 0], 1.5, [sx * 13.07, RAIL_TOP - 0.05, z]));
  }
  // ---- service doors in the outer walls under the gallery (four a side; behind two of them a light is still on)
  if (!B.nave)      // v11 owner26 hall4: (no steel service doors)
  for (const sx of [-1, 1]) [1, 4, 7, 10].forEach((bay, n) => {
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, sx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-sx, 0, 0)).setPosition(sx * W, bay === 10 ? 0 : 0, BAY_Z[bay] + sx * WIN_PITCH);
    const lit = (n + (sx > 0 ? 1 : 0)) % 4 === 1, d = B.door;
    steel.with({ m, color: [0.07, 0.075, 0.08] }, () => { for (const s of [-1, 1]) steel.box(Math.min(s * 0.47, s * 0.54), 0, 0, Math.max(s * 0.47, s * 0.54), 2.17, 0.055, 'z-'); steel.box(-0.54, 2.1, 0, 0.54, 2.17, 0.055, 'z-');
      steel.tube([-0.36, 1.04, 0.045], [-0.36, 1.04, 0.095], 0.011, 6, 2); steel.tube([-0.36, 1.04, 0.09], [-0.24, 1.04, 0.09], 0.009, 6, 3);
      steel.with({ color: [0.3, 0.3, 0.3] }, () => steel.box(-0.45, 0.02, 0.04, 0.45, 0.3, 0.044, 'z-')); for (const y of [0.25, 1.9]) steel.tube([0.5, y - 0.07, 0.06], [0.5, y + 0.07, 0.06], 0.014, 8, 3); });
    d.with({ m, uvLocal: true }, () => { d.box(-0.47, 0.01, 0.005, 0.47, 2.1, 0.04, 'z-'); for (const [x0, y0, x1, y1] of [[-0.39, 0.42, 0.39, 1.2], [-0.39, 1.3, 0.1, 1.98]]) { d.box(x0, y0, 0.04, x1, y0 + 0.03, 0.05, 'z-'); d.box(x0, y1 - 0.03, 0.04, x1, y1, 0.05, 'z-'); d.box(x0, y0 + 0.03, 0.04, x0 + 0.03, y1 - 0.03, 0.05, 'z-'); d.box(x1 - 0.03, y0 + 0.03, 0.04, x1, y1 - 0.03, 0.05, 'z-'); } });
    paint.with({ m, color: [0.5, 0.47, 0.38] }, () => paint.box(-0.12, 2.24, 0, 0.12, 2.33, 0.006, 'z-'));      // number plate over the door
    // wired-glass vision panel: dark, or dim amber where someone has left a lamp on
    const g = lit ? B.lampGlow : paint;
    g.with({ m, max: 0.15, colorFn: q => { const k = lit ? lerp(1, 0.45, clamp((q[1] - 1.36) / 0.56)) * (0.85 + 0.3 * hash(Math.round(q[1] * 40), Math.round(q[2] * 40 + q[0] * 40))) : 1; return lit ? [0.95 * k, 0.5 * k, 0.17 * k] : [0.012, 0.014, 0.018]; } }, () => g.quad([0.17, 1.36, 0.042], [0.37, 1.36, 0.042], [0.37, 1.92, 0.042], [0.17, 1.92, 0.042], [0, 0, 1]));
    steel.with({ m, color: [0.07, 0.075, 0.08] }, () => { steel.box(0.15, 1.34, 0.04, 0.39, 1.36, 0.05, 'z-'); steel.box(0.15, 1.92, 0.04, 0.39, 1.94, 0.05, 'z-'); steel.box(0.15, 1.36, 0.04, 0.17, 1.92, 0.05, 'z-'); steel.box(0.37, 1.36, 0.04, 0.39, 1.92, 0.05, 'z-'); steel.box(0.17, 1.63, 0.04, 0.37, 1.645, 0.047, 'z-'); });
  });
  // ---- the steel doors, standing open into the hall
  if (!B.nave)      // v11 next hall4r6: (the doors are the nave's: hallnave.js)
  [[-1, 92], [1, 84]].forEach(([sx, deg]) => {
    const m = new THREE.Matrix4().makeTranslation(sx * DOOR_HW, 0, ZF - 0.55).multiply(new THREE.Matrix4().makeRotationY(RAD * (sx < 0 ? deg : 180 - deg)));
    const w = DOOR_HW - 0.02, h = DOOR_H - 0.08, t = 0.045, d = B.door;
    d.with({ m, uvLocal: true }, () => {
      d.box(0.012, 0.03, -t, w, h, t);
      for (const s of [-1, 1]) { const za = s > 0 ? t : -t - 0.02, zb = za + 0.02, skip = s > 0 ? 'z-' : 'z+';
        for (const [x0, x1] of [[0.012, 0.14], [w - 0.128, w]]) d.box(x0, 0.03, za, x1, h, zb, skip);
        for (const [y0, y1] of [[0.03, 0.2], [1.6, 1.74], [3.25, 3.39], [h - 0.15, h]]) d.box(0.14, y0, za, w - 0.128, y1, zb, skip);
        d.with({ m: m.clone().multiply(new THREE.Matrix4().makeRotationX(s > 0 ? Math.PI / 2 : -Math.PI / 2)) }, () => {      // domes point out of the face: local +Y -> +-Z
          const R = (x, y) => d.ball([x, s > 0 ? zb : -za, s > 0 ? -y : y], [0.013, 0.007, 0.013], 6, 2, 0, 0.5);
          for (let y = 0.3; y < h - 0.1; y += 0.26) { R(0.076, y); R(w - 0.064, y); } for (const yy of [0.115, 1.67, 3.32, h - 0.075]) for (let x = 0.3; x < w - 0.2; x += 0.27) R(x, yy);
        });
      }
    });
    steel.with({ m, color: [0.2, 0.2, 0.2] }, () => { for (const y of [0.55, 2.45, 4.35]) steel.tube([0, y - 0.11, 0], [0, y + 0.11, 0], 0.028, 10, 3);
      for (const s of [-1, 1]) { const z = s * (t + 0.02 + 0.055); steel.tube([w - 0.23, 1.85, z], [w - 0.23, 2.55, z], 0.015, 8, 3); for (const y of [1.93, 2.47]) steel.tube([w - 0.23, y, s * (t + 0.02)], [w - 0.23, y, z], 0.009, 6); }
      steel.with({ color: [0.3, 0.3, 0.3] }, () => { for (const s of [-1, 1]) steel.box(0.14, 0.2, s > 0 ? t : -t - 0.004, w - 0.128, 0.62, s > 0 ? t + 0.004 : -t, s > 0 ? 'z-' : 'z+'); }); });
    B.shadow.with({ m }, () => B.shadow.box(0.012, 0.03, -t, w, h, t));
  });
}

// v11 owner21 hallrich: THE HALL AS A BUILDING WITH A HISTORY. What was added to the dressing on 30 Nov (the owner: "the walls surrounding the examination ... the hall"):
// v11 owner21 hallrich:   under the roof: two spiral ventilation ducts with flanges, straps, hanger rods and stepped diffusers; two cable ladders with their cables;
// v11 owner21 hallrich:   on every beam: a cable trunk with the drops to the pendants, and riveted steel plates where the haunch meets the beam;
// v11 owner21 hallrich:   under the galleries: cast-iron radiators with flow and return pipes along the skirting, notice boards with the regulations;
// v11 owner21 hallrich:   under the board: two banks of relay cabinets on the dais with louvres, meters and pilot lamps (they follow params.bannerLamp), trunks up to the board;
// v11 owner21 hallrich:   at the desks: a steel cable cover under every row with an outlet box per desk and spines to the columns; painted lane lines; a stencilled number per row.
// v11 owner21 hallrich: Nothing here is a lamp: the pilot lamps are 2.5 cm squares under the board, and they go out with the banner lamps (params.bannerLamp).
function buildRich(B) {      // v11 owner21 hallrich: (the whole function)
  const steel = B.steel, paint = B.paint, GALVP = [0.2, 0.215, 0.225], TRUNK = [0.15, 0.155, 0.16], PLATE = [0.06, 0.064, 0.07];
  const ob = (g, x0, y0, z0, x1, y1, z1, skip = '') => g.box(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), skip);
  const wallM = (sx, x, y, z) => new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, sx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-sx, 0, 0)).setPosition(x, y, z);      // local +X along the wall, +Z into the room
  const DZ1 = -77.4, DZ0 = ZF - 1.6, TZ1 = -70.2, TZ0 = ZF - 1.2;
  for (const sx of [-1, 1]) {
    // ---- spiral duct, 0.72 m, hung under the beams 2.8 m in from the columns
    const dx = sx * 10.2, dy = 12.5, r = 0.36;
    paint.with({ color: GALVP }, () => {
      paint.tube([dx, dy, DZ1], [dx, dy, DZ0], r, 20, 3);
      for (let z = DZ1 + 0.5, n = 0; z < DZ0; z += 0.5, n++) { const fl = n % 4 === 1; paint.tube([dx, dy, z - (fl ? 0.03 : 0.012)], [dx, dy, z + (fl ? 0.03 : 0.012)], r + (fl ? 0.024 : 0.007), 20, 3); }
      BAY_Z.forEach((z, k) => { if (z < DZ1 + 1 || z > DZ0 - 1) return; const zz = z + (k % 2 ? 1.1 : -1.1), y0 = dy - r;      // a stepped diffuser under every bay
        paint.tube([dx, y0 + 0.03, zz], [dx, y0 - 0.28, zz], 0.17, 14, 0); paint.tube([dx, y0 - 0.31, zz], [dx, y0 - 0.28, zz], 0.44, 20, 3); paint.tube([dx, y0 - 0.35, zz], [dx, y0 - 0.31, zz], 0.31, 18, 3); paint.tube([dx, y0 - 0.39, zz], [dx, y0 - 0.35, zz], 0.17, 14, 3); });
    });
    paint.with({ color: [0.07, 0.072, 0.075] }, () => COLZ.forEach(cz => { if (cz < DZ1 || cz > DZ0) return;
      for (const dz of [-0.42, 0.42]) { paint.tube([dx, dy, cz + dz - 0.03], [dx, dy, cz + dz + 0.03], r + 0.03, 20, 3); for (const s of [-1, 1]) paint.tube([dx + s * (r + 0.045), dy, cz + dz], [dx + s * (r + 0.045), BEAM_Y + 0.02, cz + dz], 0.009, 5); } }));
    // ---- cable ladder over the desks, hung from the ribs of the coffers and from the beams
    const tx = sx * 3.6, ty = 12.93;
    paint.with({ color: TRUNK }, () => {
      for (const s of [-1, 1]) ob(paint, tx + s * 0.225, ty, TZ1, tx + s * 0.245, ty + 0.085, TZ0);
      for (let z = TZ1 + 0.15; z < TZ0; z += 0.3) ob(paint, tx - 0.225, ty + 0.012, z - 0.012, tx + 0.225, ty + 0.03, z + 0.012, 'x-x+');
      for (let z = TZ1 + 0.6; z < TZ0; z += 2.2667) { const onBeam = COLZ.some(cz => Math.abs(cz - z) < CS + 0.05), top = onBeam ? BEAM_Y + 0.02 : CEIL + 0.02;
        ob(paint, tx - 0.3, ty - 0.035, z - 0.02, tx + 0.3, ty, z + 0.02); for (const s of [-1, 1]) paint.tube([tx + s * 0.28, ty - 0.03, z], [tx + s * 0.28, top, z], 0.007, 5); }
    });
    [[-0.17, 0.022, [0.02, 0.02, 0.022]], [-0.12, 0.016, [0.02, 0.02, 0.022]], [-0.075, 0.019, [0.13, 0.035, 0.025]], [-0.02, 0.024, [0.025, 0.025, 0.03]], [0.04, 0.014, [0.2, 0.19, 0.15]], [0.075, 0.014, [0.02, 0.02, 0.022]], [0.125, 0.026, [0.03, 0.03, 0.033]], [0.18, 0.017, [0.05, 0.06, 0.1]]]
      .forEach(([o, cr, col], ci) => paint.with({ color: col }, () => { let z = TZ1 + 0.1 + ci * 0.37, xo = tx + o;      // the cables wander a little from rung to rung
        while (z < TZ0 - 0.2) { const z2 = Math.min(TZ0 - 0.1, z + 3.3 + 2 * hash(ci, Math.round(z * 3))), x2 = tx + o + 0.014 * (hash(ci + 20, Math.round(z2 * 3)) - 0.5); paint.tube([xo, ty + 0.03 + cr, z], [x2, ty + 0.03 + cr, z2], cr, 6, 3); z = z2; xo = x2; } }));
    // ---- under the gallery: radiators, the heating's flow and return along the skirting, notice boards
    const doorZ = [1, 4, 7, 10].map(b => BAY_Z[b] + sx * WIN_PITCH).sort((a, b) => a - b), px = sx * (W - 0.055);
    paint.with({ color: [0.13, 0.13, 0.12] }, () => { let z = ZB + 0.4; const stops = [...doorZ.map(d => [d - 0.75, d + 0.75]), [ZF - 0.4, ZF]];
      for (const [a, b] of stops) { for (const [y, rr] of [[0.085, 0.022], [0.19, 0.022]]) { paint.tube([px, y, z], [px, y, a], rr, 8, 3); for (let q = z + 0.6; q < a; q += 1.9) ob(paint, sx * W, y - 0.012, q - 0.015, px + sx * 0.03, y + 0.012, q + 0.015); } z = b; } });
    BAY_Z.forEach((bz, b) => {
      const zc = bz - sx * WIN_PITCH, m = wallM(sx, sx * W, b === BAY_Z.length - 1 ? DAIS_Y : 0, zc);
      if (b < BAY_Z.length - 1) paint.with({ m, color: [0.2, 0.2, 0.18] }, () => {      // a cast-iron column radiator: 16 sections on two feet, a wheel valve, tails down to the pipes
        for (let i = 0; i < 16; i++) { const x0 = -0.7 + i * 0.0875; paint.box(x0, 0.16, 0.035, x0 + 0.068, 0.8, 0.165); paint.box(x0 + 0.012, 0.8, 0.055, x0 + 0.056, 0.83, 0.145, 'y-'); }
        for (const y of [0.24, 0.72]) paint.tube([-0.7, y, 0.1], [0.7, y, 0.1], 0.022, 6);
        for (const x of [-0.6, 0.6]) paint.box(x - 0.025, 0, 0.05, x + 0.025, 0.16, 0.15, 'y-y+');
        paint.tube([0.7, 0.24, 0.1], [0.79, 0.24, 0.1], 0.016, 6); paint.tube([0.79, 0.24, 0.1], [0.79, 0.19, 0.055], 0.016, 6, 3); paint.tube([-0.7, 0.72, 0.1], [-0.8, 0.72, 0.1], 0.016, 6); paint.tube([-0.8, 0.76, 0.1], [-0.8, 0.085, 0.07], 0.016, 6, 3);
        paint.with({ color: [0.16, 0.04, 0.03] }, () => paint.tube([-0.8, 0.76, 0.1], [-0.8, 0.775, 0.1], 0.04, 10, 3));
      });
      if (b % 3 === 0) { const mb = wallM(sx, sx * W, 0, bz + sx * WIN_PITCH);      // notice board: a frame, cork, sheets pinned one over another
        paint.with({ m: mb, color: [0.07, 0.045, 0.028] }, () => { paint.box(-0.7, 1.46, 0, 0.7, 1.5, 0.035, 'z-'); paint.box(-0.7, 2.36, 0, 0.7, 2.4, 0.035, 'z-'); paint.box(-0.7, 1.5, 0, -0.66, 2.36, 0.035, 'z-'); paint.box(0.66, 1.5, 0, 0.7, 2.36, 0.035, 'z-'); });
        paint.with({ m: mb, color: [0.15, 0.1, 0.055] }, () => paint.box(-0.66, 1.5, 0, 0.66, 2.36, 0.016, 'z-'));
        for (let i = 0; i < 9; i++) { const w = 0.15 + 0.1 * hash(i, b + 3), h = w * (1.25 + 0.3 * hash(i, b + 4)), x = -0.6 + (i % 5) * 0.25 + 0.05 * hash(i, b + 5), y = 1.56 + Math.floor(i / 5) * 0.4 + 0.06 * hash(i, b + 6), v = 0.2 + 0.12 * hash(i, b + 7);
          paint.with({ m: mb.clone().multiply(new THREE.Matrix4().makeTranslation(x + w / 2, y + h / 2, 0.017 + i * 0.0006)).multiply(new THREE.Matrix4().makeRotationZ(0.1 * (hash(i, b + 8) - 0.5))), color: [v, v * 0.97, v * (0.8 + 0.2 * hash(i, b + 9))] }, () => paint.box(-w / 2, -h / 2, 0, w / 2, h / 2, 0.0012, 'z-')); } }
    });
    // ---- under the board: a bank of relay cabinets on the dais, their trunks rising to the board
    const y0 = DAIS_Y, zf = FRAME_Z, yBoard = TS.center[1] - TS.height / 2 - 0.76;
    for (let i = 0; i < 10; i++) { const xa = sx * (2.7 + i * 0.83), xb = xa + sx * 0.8, hgt = 1.86 + (i % 3 === 1 ? 0.3 : 0) + 0.06 * hash(i, 31 + sx), dep = 0.46 + (i % 3 === 1 ? 0.1 : 0), xc = (xa + xb) / 2, zc = zf + dep;
      paint.with({ color: [0.025, 0.025, 0.027] }, () => ob(paint, xa + sx * 0.02, y0, zf, xb - sx * 0.02, y0 + 0.09, zc - 0.03, 'y-y+z-'));
      paint.with({ color: i % 3 === 1 ? [0.12, 0.135, 0.15] : [0.135, 0.165, 0.15] }, () => { ob(paint, xa, y0 + 0.09, zf, xb, y0 + hgt, zc, 'y-z-');
        ob(paint, xa + sx * 0.03, y0 + 0.14, zc, xb - sx * 0.03, y0 + hgt - 0.05, zc + 0.012, 'z-');                                         // the door, proud of the carcass
        for (let l = 0; l < 7; l++) { const y = y0 + 0.24 + l * 0.05; paint.quad([xc - 0.27, y + 0.035, zc + 0.013], [xc + 0.27, y + 0.035, zc + 0.013], [xc + 0.27, y, zc + 0.034], [xc - 0.27, y, zc + 0.034], [0, 0.5, 1]); } });
      paint.with({ color: [0.018, 0.018, 0.02] }, () => { ob(paint, xc - 0.28, y0 + 0.225, zc + 0.0125, xc + 0.28, y0 + 0.6, zc + 0.0135, 'z-'); ob(paint, xc - 0.17, y0 + hgt - 0.5, zc + 0.012, xc + 0.17, y0 + hgt - 0.3, zc + 0.016, 'z-'); });      // the dark behind the louvres; the meter's window
      paint.with({ color: [0.3, 0.28, 0.2] }, () => { paint.box(xc - 0.15, y0 + hgt - 0.485, zc + 0.016, xc - 0.01, y0 + hgt - 0.315, zc + 0.0165, 'z-'); paint.box(xc + 0.01, y0 + hgt - 0.485, zc + 0.016, xc + 0.15, y0 + hgt - 0.315, zc + 0.0165, 'z-');      // two dials
        paint.box(xc - 0.2, y0 + hgt - 0.2, zc + 0.012, xc + 0.2, y0 + hgt - 0.12, zc + 0.014, 'z-'); });                                     // the label plate
      steel.with({ color: [0.25, 0.25, 0.25] }, () => { steel.tube([xc + 0.3, y0 + 0.95, zc + 0.012], [xc + 0.3, y0 + 0.95, zc + 0.05], 0.008, 6); steel.tube([xc + 0.3, y0 + 0.88, zc + 0.05], [xc + 0.3, y0 + 1.02, zc + 0.05], 0.01, 6, 3); });
      for (let l = 0; l < 3; l++) { const on = hash(i * 3 + l, 77 + sx) < 0.62, k = on ? 1 : 0.02, col = [[1.1, 0.5, 0.1], [0.18, 0.85, 0.3], [1.0, 0.1, 0.06]][l];
        B.lampGlow.with({ color: [col[0] * k, col[1] * k, col[2] * k] }, () => B.lampGlow.quad([xc - 0.1 + l * 0.1 - 0.0125, y0 + hgt - 0.085, zc + 0.0125], [xc - 0.1 + l * 0.1 + 0.0125, y0 + hgt - 0.085, zc + 0.0125], [xc - 0.1 + l * 0.1 + 0.0125, y0 + hgt - 0.06, zc + 0.0125], [xc - 0.1 + l * 0.1 - 0.0125, y0 + hgt - 0.06, zc + 0.0125], [0, 0, 1])); }
      if (i % 2 === 0) paint.with({ color: TRUNK }, () => ob(paint, xc - 0.06, y0 + hgt, zf, xc + 0.06, yBoard, zf + 0.07, 'y-y+z-'));
    }
    paint.with({ color: TRUNK }, () => ob(paint, sx * 2.6, y0 + 2.42, zf, sx * 11.1, y0 + 2.52, zf + 0.09, 'z-'));
    // ---- at the desks: a steel cover over the cables of every row, an outlet per desk, a spine along the outside of the block, stubs to the columns
    const rowZ = r => deskZ(r) - 0.2, xIn = sx * (DESK.aisleHalf + 0.06), xOut = sx * (DESK.aisleHalf + DESK.width + DESK.pitchX * (DESK.perSide - 1) + 0.08);
    paint.with({ color: PLATE }, () => {
      for (let r2 = 0; r2 < DESK.rows; r2++) { const z = rowZ(r2); ob(paint, xIn, 0, z - 0.055, xOut, 0.012, z + 0.055, 'y-');
        for (let j = 0; j < DESK.perSide; j++) { const x = sx * (DESK.aisleHalf + DESK.width / 2 + DESK.pitchX * j) + 0.33; ob(paint, x - 0.06, 0.012, z - 0.045, x + 0.06, 0.05, z + 0.045, 'y-'); } }
      ob(paint, xOut, 0, rowZ(DESK.rows - 1) - 0.055, xOut + sx * 0.16, 0.014, rowZ(0) + 0.055, 'y-');
      COLZ.forEach(cz => { if (cz > rowZ(0) || cz < rowZ(DESK.rows - 1)) return; const z = cz + sx * 0.39; ob(paint, xOut + sx * 0.16, 0, z - 0.05, sx * NH, 0.012, z + 0.05, 'y-'); });
    });
    // ---- painted on the floor: the lane's edge, the edges of the cross aisles, a number for every row
    const yel = [0.3, 0.225, 0.075], lx = sx * (DESK.aisleHalf - 0.1);
    B.marks.with({ color: yel, max: 2.5 }, () => { B.marks.quad([lx - 0.022, 0.003, deskZ(DESK.rows - 1) - 0.6], [lx + 0.022, 0.003, deskZ(DESK.rows - 1) - 0.6], [lx + 0.022, 0.003, 0.6], [lx - 0.022, 0.003, 0.6], [0, 1, 0]);
      for (let b = 1; b < DESK.rows / DESK.blockRows; b++) for (const z of [deskZ(b * DESK.blockRows - 1) - 0.44, deskZ(b * DESK.blockRows) + 1.02]) B.marks.quad([lx, 0.003, z - 0.022], [xOut, 0.003, z - 0.022], [xOut, 0.003, z + 0.022], [lx, 0.003, z + 0.022], [0, 1, 0]); });
    for (let r2 = 0; r2 < DESK.rows; r2++) { const cols = 6, rows = Math.ceil(DESK.rows / cols), u0 = (r2 % cols) / cols, v0 = 1 - (Math.floor(r2 / cols) + 1) / rows, xa = sx > 0 ? 0.74 : -1.26, zc = deskZ(r2);
      B.rows.with({ uvFn: p => [u0 + (p[0] - xa) / 0.52 / cols, v0 + (zc + 0.13 - p[2]) / 0.26 / rows] }, () => B.rows.quad([xa, 0.004, zc + 0.13], [xa + 0.52, 0.004, zc + 0.13], [xa + 0.52, 0.004, zc - 0.13], [xa, 0.004, zc - 0.13], [0, 1, 0])); }
  }
  // ---- on every beam, the face that looks at the doors: a cable trunk with the drops to the two pendants; on both faces, riveted plates where the haunch meets the beam
  COLZ.forEach((cz, k) => {
    const zf = cz + CS;
    paint.with({ color: TRUNK }, () => { paint.box(-9.7, 13.62, zf, 9.7, 13.71, zf + 0.055, 'z-'); for (let x = -9; x <= 9; x += 1.5) paint.box(x - 0.02, 13.6, zf, x + 0.02, 13.73, zf + 0.06, 'z-'); });
    steel.with({ color: GALV }, () => { for (const x of [-PEND_X, PEND_X]) { steel.tube([x, 13.62, zf + 0.022], [x, BEAM_Y - 0.012, zf + 0.022], 0.0125, 6); steel.tube([x, BEAM_Y - 0.0125, zf + 0.022], [x, BEAM_Y - 0.0125, cz + 0.07], 0.0125, 6, 3); } });
    for (const sx of [-1, 1]) for (const s of [-1, 1]) { const z0 = cz + s * CS, xa = sx * 9.75, xb = sx * 12.1;
      steel.with({ color: PLATE }, () => ob(steel, xa, 13.47, z0, xb, 14.0, z0 + s * 0.014, s > 0 ? 'z-' : 'z+'));
      const mr = new THREE.Matrix4().makeTranslation(0, 0, z0 + s * 0.014).multiply(new THREE.Matrix4().makeRotationX(s > 0 ? Math.PI / 2 : -Math.PI / 2));      // domes point out of the face: local +Y -> +-Z
      steel.with({ m: mr, color: [0.085, 0.09, 0.095] }, () => { for (const y of [13.54, 13.93]) for (let x = Math.min(xa, xb) + 0.12; x < Math.max(xa, xb); x += 0.235) steel.ball([x, 0, s > 0 ? -y : y], [0.021, 0.012, 0.021], 6, 2, 0, 0.5);
        for (const x of [xa + sx * 0.12, xb - sx * 0.12]) steel.ball([x, 0, s > 0 ? -13.735 : 13.735], [0.021, 0.012, 0.021], 6, 2, 0, 0.5); }); }
  });
}

function troughLamp(B, c, along, out, len, root) {      // hooded strip lamp: centre c, lying along `along`, hood open downwards, carried on two arms from `root`
  const hl = len / 2, r = 0.055, n = 8, A = s => add(c, mul(along, s * hl)), up = [0, 1, 0];
  B.paint.with({ color: [0.03, 0.035, 0.033] }, () => {
    for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI, P = (s, a) => add(add(A(s), mul(out, Math.cos(a) * r)), mul(up, Math.sin(a) * r)), nm = add(mul(out, Math.cos((a0 + a1) / 2)), mul(up, Math.sin((a0 + a1) / 2)));
      B.paint.quad(P(-1, a0), P(1, a0), P(1, a1), P(-1, a1), nm); }
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI, P = a => add(add(A(s), mul(out, Math.cos(a) * r)), mul(up, Math.sin(a) * r)); B.paint.tri(A(s), P(a0), P(a1), mul(along, s)); }
  });
  B.steel.with({ color: DARK }, () => { for (const s of [-0.72, 0.72]) B.steel.tube(add(root, mul(along, s * hl)), add(A(s), [0, r, 0]), 0.008, 6); });
  B.lampGlow.with({ color: [4.2, 2.9, 1.5] }, () => { const d = 0.022, q0 = add(add(A(-0.9), mul(out, -r * 0.6)), [0, d, 0]), q1 = add(add(A(0.9), mul(out, -r * 0.6)), [0, d, 0]), q2 = add(add(A(0.9), mul(out, r * 0.6)), [0, d, 0]), q3 = add(add(A(-0.9), mul(out, r * 0.6)), [0, d, 0]); B.lampGlow.quad(q0, q1, q2, q3, [0, -1, 0]); });
}
function clockDial(font, aniso) {
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), c = n / 2, rnd = mulberry(1950);
  const gr = g.createRadialGradient(c, c * 0.9, 20, c, c, c); gr.addColorStop(0, '#f4e2b4'); gr.addColorStop(0.75, '#e2c88f'); gr.addColorStop(1, '#a98d5a'); g.fillStyle = gr; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(70,50,20,${0.02 + rnd() * 0.05})`; g.beginPath(); g.arc(rnd() * n, rnd() * n, 2 + rnd() * 26, 0, TAU); g.fill(); }
  g.fillStyle = '#17130d'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 60; i++) { g.save(); g.translate(c, c); g.rotate(i / 60 * TAU); if (i % 5 === 0) g.fillRect(-7, -c * 0.93, 14, c * 0.17); else g.fillRect(-2, -c * 0.93, 4, c * 0.07); g.restore(); }
  g.font = `700 ${n * 0.115}px ${font}`; for (let h = 1; h <= 12; h++) { const a = h / 12 * TAU; g.fillText(String(h), c + Math.sin(a) * c * 0.62, c - Math.cos(a) * c * 0.62 + 3); }
  g.font = `700 ${n * 0.045}px ${font}`; g.fillText('H A L D E N', c, c + c * 0.3); drawHaldenMark(g, c, c - c * 0.3, c * 0.085, '#17130d', '#ecd6a2');
  return canvasTex(cv, aniso);
}
function pendantGeos() {      // local frame: origin at the ceiling rose under the beam, the lamp hangs along -Y
  const body = new Geo(true), glow = new Geo(true), L = PEND_L, y = -L;
  body.with({ color: [0.05, 0.05, 0.05] }, () => { body.lathe([[0, 0], [0.065, 0], [0.065, -0.02], [0.028, -0.055], [0.009, -0.08]], 12); body.tube([0, -0.08, 0], [0, y + 0.37, 0], 0.0065, 6); });
  body.with({ color: [0.18, 0.17, 0.15] }, () => body.lathe([[0.009, y + 0.37], [0.03, y + 0.365], [0.04, y + 0.33], [0.04, y + 0.275], [0.05, y + 0.262]], 12));
  const prof = [[0.05, y + 0.262], [0.078, y + 0.245], [0.145, y + 0.195], [0.215, y + 0.115], [0.255, y + 0.03], [0.264, y + 0.004], [0.269, y - 0.004], [0.264, y - 0.011]];
  body.with({ color: [0.014, 0.03, 0.026] }, () => body.lathe(prof, 28));
  // the inside of the shade is white enamel in the bulb's glare; it and the bulb are drawn unlit in HDR
  const inner = prof.slice(0, 6).map(p => [p[0] - 0.005, p[1] - 0.004]).reverse(), fine = [[0.258, y - 0.006]];
  for (let i = 0; i < inner.length - 1; i++) for (let k = 1; k <= 3; k++) fine.push([lerp(inner[i][0], inner[i + 1][0], k / 3), lerp(inner[i][1], inner[i + 1][1], k / 3)]);
  glow.with({ colorFn: p => { const k = sstep(y + 0.0, y + 0.25, p[1]); return [lerp(5.5, 26, k), lerp(3.6, 18, k), lerp(1.7, 9, k)]; } }, () => glow.lathe([...fine, [0.0, y + 0.262]], 48, true));
  glow.with({ color: [190, 120, 52] }, () => glow.ball([0, y + 0.085, 0], [0.033, 0.045, 0.033], 14, 8));
  return { body: body.toGeometry(), glow: glow.toGeometry() };
}
function bulkheadGeos() {      // local frame: on the wall at the origin, +Z into the room
  const body = new Geo(true), glass = new Geo(true), el = (a, b, n = 28) => Array.from({ length: n }, (_, i) => [a * Math.cos(i / n * TAU), b * Math.sin(i / n * TAU)]);
  body.with({ color: CAST }, () => { body.prism(el(0.092, 0.158), 'z', 0, 0.04, { cap1: true }); body.prism(el(0.08, 0.146), 'z', 0.04, 0.052, { cap1: true });
    const arc = (f, n = 12) => { for (let i = 0; i < n; i++) body.tube(f(i / n * Math.PI), f((i + 1) / n * Math.PI), 0.0045, 6); };
    arc(t => [0, 0.14 * Math.cos(t), 0.05 + 0.078 * Math.sin(t)]); for (const yy of [-0.062, 0, 0.062]) { const a = 0.074 * Math.sqrt(1 - (yy / 0.14) ** 2); arc(t => [a * Math.cos(t), yy, 0.05 + 0.078 * Math.sin(t) * (a / 0.074)]); }
    body.tube([0, 0.15, 0.0205], [0, 0.2, 0.0205], 0.018, 8, 3); });
  const mr = new THREE.Matrix4().makeRotationX(Math.PI / 2);      // dome: the +Y pole of the ellipsoid turned to +Z
  glass.with({ m: mr, colorFn: p => { const k = clamp((p[2] - 0.05) / 0.066); return [lerp(2.2, 7.5, k), lerp(1.0, 3.6, k), lerp(0.22, 0.9, k)]; } }, () => glass.ball([0, 0.05, 0], [0.066, 0.066, 0.13], 32, 12, 0, 0.5));
  return { body: body.toGeometry(), glass: glass.toGeometry() };
}
function cameraGeo() {      // local frame: pan pivot at the origin, lens along +Z, tilted 24 degrees down
  const g = new Geo(true); g.with({ color: DARK }, () => g.lathe([[0.03, 0], [0.03, 0.02], [0.018, 0.035], [0.018, 0.05]], 10));
  const m = new THREE.Matrix4().makeTranslation(0, 0.085, 0.015).multiply(new THREE.Matrix4().makeRotationX(RAD * 24));
  const pr = (a, b, k) => [[-a + k, -b], [a - k, -b], [a, -b + k], [a, b - k], [a - k, b], [-a + k, b], [-a, b - k], [-a, -b + k]];
  g.with({ m, color: CAM }, () => { g.prism(pr(0.052, 0.05, 0.01), 'z', -0.14, 0.125, { cap0: true, cap1: true }); g.box(-0.062, 0.052, -0.15, 0.062, 0.057, 0.2); g.box(-0.062, 0.02, -0.15, -0.058, 0.057, 0.2, 'x+'); g.box(0.058, 0.02, -0.15, 0.062, 0.057, 0.2, 'x-'); });
  g.with({ m, color: DARK }, () => { g.tube([0, 0, 0.125], [0, 0, 0.18], 0.034, 12, 0); g.tube([0, -0.02, -0.14], [0, -0.02, -0.17], 0.012, 6, 1); });
  g.with({ m, color: [0.004, 0.005, 0.008] }, () => g.tube([0, 0, 0.16], [0, 0, 0.1601], 0.031, 12, 2));
  return g.toGeometry();
}
function cabinetGeo() {      // low steel plan chest, 1.9 m long: plinth, carcass, three stacks of four drawers with label holders and pulls. Local frame: back on the wall plane z = 0, +Z into the room
  const g = new Geo(true), w = 0.95, h = 0.98, d = 0.52, body = [0.105, 0.125, 0.11], front = [0.125, 0.15, 0.13];
  g.with({ uvLocal: true }, () => {
    g.with({ color: [0.03, 0.03, 0.03] }, () => g.box(-w + 0.03, 0, 0.03, w - 0.03, 0.07, d - 0.04, 'y+y-'));
    g.with({ color: body }, () => { g.box(-w, 0.07, 0, w, h, d, 'y-z+'); g.box(-w - 0.008, h, -0.0, w + 0.008, h + 0.018, d + 0.012, 'y-'); });
    for (let c = 0; c < 3; c++) for (let r = 0; r < 4; r++) {
      const x0 = -w + 0.02 + c * (2 * w - 0.04) / 3, x1 = x0 + (2 * w - 0.04) / 3 - 0.012, y0 = 0.09 + r * (h - 0.11) / 4, y1 = y0 + (h - 0.11) / 4 - 0.012, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      g.with({ color: front }, () => g.box(x0, y0, d - 0.01, x1, y1, d + 0.012, 'z-'));
      g.with({ color: [0.3, 0.27, 0.2] }, () => g.box(cx - 0.07, cy + 0.02, d + 0.012, cx + 0.07, cy + 0.075, d + 0.016, 'z-'));          // card in its holder
      g.with({ color: [0.22, 0.22, 0.21] }, () => g.box(cx - 0.06, cy - 0.06, d + 0.012, cx + 0.06, cy - 0.035, d + 0.03, 'z-'));          // pull
    }
    g.with({ color: body }, () => g.box(-w, 0.07, d - 0.012, w, h, d - 0.01, 'z-'));      // the dark gaps between the drawers
  });
  return g.toGeometry();
}
function ductGeo() {      // one 1.5 m length of rectangular galvanised duct with its flanges. Local frame: along Z, bottom at y = 0
  const g = new Geo(), hw = 0.35, h = 0.42, l = 0.75, f = 0.035;
  g.with({ uvLocal: true }, () => { g.box(-hw, 0, -l, hw, h, l, 'z-z+');
    for (const s of [-1, 1]) { const z0 = s > 0 ? l - 0.028 : -l, z1 = z0 + 0.028; g.box(-hw - f, -f, z0, hw + f, 0, z1); g.box(-hw - f, h, z0, hw + f, h + f, z1); g.box(-hw - f, 0, z0, -hw, h, z1, 'y-y+'); g.box(hw, 0, z0, hw + f, h, z1, 'y-y+'); }
    for (const s of [-1, 1]) g.quad([s * (hw + 0.002), 0.06, -l + 0.1], [s * (hw + 0.002), 0.06, l - 0.1], [s * (hw + 0.012), h / 2, l - 0.1], [s * (hw + 0.012), h / 2, -l + 0.1], [s, -0.1, 0]);      // a shallow stiffening crease
    for (const s of [-1, 1]) g.quad([s * (hw + 0.012), h / 2, -l + 0.1], [s * (hw + 0.012), h / 2, l - 0.1], [s * (hw + 0.002), h - 0.06, l - 0.1], [s * (hw + 0.002), h - 0.06, -l + 0.1], [s, 0.1, 0]); });
  return g.toGeometry();
}

// ------------------------------------------------------------------------------------------------------------------ baked indirect light
/** Per unique vertex: ambient occlusion against the occluder boxes, and the form factors to the window glass (-X, +X) and the lobby door. */
function bake(geos, occList) {
  const Bx = occList.filter(b => b[6] & 1), BIN = 8, Z0 = -112, NBIN = 20, bins = Array.from({ length: NBIN }, () => []);
  Bx.forEach((b, i) => { for (let k = Math.max(0, Math.floor((b[2] - Z0) / BIN)); k <= Math.min(NBIN - 1, Math.floor((b[5] - Z0) / BIN)); k++) bins[k].push(i); });
  const trace = (ox, oy, oz, dx, dy, dz, tmax) => {
    let best = tmax; const ze = oz + dz * tmax, k0 = clamp(Math.floor((Math.min(oz, ze) - Z0) / BIN), 0, NBIN - 1), k1 = clamp(Math.floor((Math.max(oz, ze) - Z0) / BIN), 0, NBIN - 1), ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    for (let k = k0; k <= k1; k++) { const list = bins[k]; for (let j = 0; j < list.length; j++) { const b = Bx[list[j]]; let t0 = 0, t1 = best, a, c, t;
      a = (b[0] - ox) * ix; c = (b[3] - ox) * ix; if (a > c) { t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      a = (b[1] - oy) * iy; c = (b[4] - oy) * iy; if (a > c) { t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      a = (b[2] - oz) * iz; c = (b[5] - oz) * iz; if (a > c) { t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      if (t0 > 0) best = t0; } }      // t0 == 0: the origin lies inside this box (a vertex buried in a neighbouring mass); ignored
    return best;
  };
  const R = 32, dirs = []; for (let i = 0; i < R; i++) { const u = (i + 0.5) / R, r = Math.sqrt(u), ph = i * 2.39996323; dirs.push([r * Math.cos(ph), r * Math.sin(ph), Math.sqrt(1 - u)]); }
  const FAR = 14, winY = [8.6, 10.6, 12.6], winA = WIN.width * (WIN.yTop - WIN.yBottom) / 3, doorS = []; for (const x of [-1.33, 0, 1.33]) for (const y of [0.83, 2.5, 4.17]) doorS.push([x, y, ZF + WALL_T]);
  const cache = new Map();
  for (const g of geos) {
    const n = g.P.length / 3; g.G = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const px = g.P[i * 3], py = g.P[i * 3 + 1], pz = g.P[i * 3 + 2], nx = g.N[i * 3], ny = g.N[i * 3 + 1], nz = g.N[i * 3 + 2];
      const key = `${Math.round(px * 200)},${Math.round(py * 200)},${Math.round(pz * 200)},${Math.round(nx * 8)},${Math.round(ny * 8)},${Math.round(nz * 8)}`; let r = cache.get(key);
      if (!r) {
        const nrm = [nx, ny, nz], t1 = norm(Math.abs(ny) < 0.9 ? cross(nrm, [0, 1, 0]) : cross(nrm, [1, 0, 0])), t2 = cross(nrm, t1), ox = px + nx * 0.05, oy = py + ny * 0.05, oz = pz + nz * 0.05; let occl = 0;
        for (const d of dirs) { const dx = t1[0] * d[0] + t2[0] * d[1] + nx * d[2], dy = t1[1] * d[0] + t2[1] * d[1] + ny * d[2], dz = t1[2] * d[0] + t2[2] * d[1] + nz * d[2]; const t = trace(ox, oy, oz, dx, dy, dz, FAR); if (t < FAR) occl += t < 2.5 ? 1 : 1 - (t - 2.5) / (FAR - 2.5); }
        const gl = [0, 0, 0];
        const gather = (sx2, sy2, sz2, area, axis, ch) => { const rx = sx2 - ox, ry = sy2 - oy, rz = sz2 - oz, d2 = rx * rx + ry * ry + rz * rz, d = Math.sqrt(d2), cp = (rx * nx + ry * ny + rz * nz) / d; if (cp <= 0.02) return;
          const f = cp * Math.abs(axis === 0 ? rx : rz) / d * area / Math.max(d2, 0.7); if (f < 0.0012) return; if (trace(ox, oy, oz, rx / d, ry / d, rz / d, d - 0.08) < d - 0.08) return; gl[ch] += f; };
        for (let s = 0; s < 2; s++) { const gx = (s ? 1 : -1) * GLASS_X; for (const zc of WIN_Z) { if (Math.abs(zc - pz) > 13) continue; for (const wy of winY) gather(gx, wy, zc, winA, 0, s); } }
        if (pz > ZF - 30 && pz < ZF + WALL_T - 0.02) for (const s of doorS) gather(s[0], s[1], s[2], DOOR.width * DOOR_H / 9, 2, 2);
        const axp = Math.abs(px); if (axp >= W - 1e-3 && axp <= GLASS_X + 0.02 && Math.abs(nx) < 0.9 && py > SILL_IN - 0.01 && py < HEAD_IN + 0.01) gl[px < 0 ? 0 : 1] = lerp(0.16, 0.95, Math.pow((axp - W) / (GLASS_X - W), 1.6));
        r = [1 - occl / R, Math.min(gl[0], 1.6), Math.min(gl[1], 1.6), Math.min(gl[2], 1.6)]; cache.set(key, r);
      }
      g.S[i * 4] = clamp(g.S[i * 4] * (0.06 + 0.94 * Math.pow(r[0], 1.25)), 0.03, 1); g.G[i * 3] = r[1]; g.G[i * 3 + 1] = r[2]; g.G[i * 3 + 2] = r[3];
    }
  }
  return cache.size;
}

// ------------------------------------------------------------------------------------------------------------------ the hall
export async function createHall(engine, opts = {}) {
  const o = { floor: true, moon: { azimuth: 12, elevation: 33, intensity: 9 }, pendant: 300, bulkhead: 14, lobby: 3500, heroBay: 5, dead: [14], shadowSize: 4096, cullLights: true, addToScene: true, nave: true, ...opts };      // v11 owner26 hall4: (nave)
  const { renderer } = engine, aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), t0 = performance.now();
  if (o.cullLights) patchLightLoop();
  const [font, setWall, setFloor, setDuct, setDoor, setCloth, setPaint, setSteel] = await Promise.all([loadFont(), loadSet('concrete_layers_02', aniso, 2.0), loadSet('concrete_floor_worn_001', aniso, 3.0),
    loadSet('rusty_metal_sheet', aniso, 2.0), loadSet('blue_metal_plate', aniso, 2.5), loadSet('hessian_230', aniso, 0.27), loadSet('green_metal_rust', aniso, 0.6), loadSet('metal_plate_02', aniso, 1.2)]);
  const group = new THREE.Group(); group.name = 'hall';
  const params = { wave: null,      // v11 next hall4r3: wave 0..1: THE LIGHT RUNS DOWN THE NAVE to the board (null = all lit); a shot's HALL_SHOT row sets it
    stars: 0, eyeTint: null,      // v11 next hall4r2: stars = the level of the vault's points of light: OFF (0): built and judged in look 2: they read as dotted patches, not as a galaxy; ?k={"hallStars":1} shows them
    lines: 1,      // v11 owner26 hall4: lines = the level of every light line of the nave (a shot may turn them down)
    skylight: 1, roof: 1.5, wallFill: 8, roofAmbient: 1.0,      // v11 owner21 hallrich: skylight = the roof lights' level (a shot may turn them down), roof = the coffers' share of the hall's glow
    pendant: o.pendant, bulkhead: o.bulkhead, lobby: o.lobby, clockStart: 23 * 3600 + 41 * 60, bannerLamp: 1, ambient: 1, bounce: 1, glass: 1, flicker: 1, sway: 1 };

  // ---- build
  const B = { conc: new Geo(), floor: new Geo(), steel: new Geo(true), paint: new Geo(true), glass: [new Geo(), new Geo()], door: new Geo(), lobby: new Geo(true), decal: new Geo(), shadow: new Geo(), lampGlow: new Geo(true), dial: new Geo(), cams: [],
    sky: new Geo(), marks: new Geo(true), rows: new Geo(),
    nave: o.nave ? new Geo(true) : null, line: new Geo(true) };      // v11 owner26 hall4:      // v11 owner21 hallrich: the roof lights' glass, the floor's painted lines, the rows' numbers
  const occList = [], occ = (x0, y0, z0, x1, y1, z1, f = 3) => occList.push([Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), f]);
  const windows = [], labels = []; for (const s of ['A', 'B']) for (let k = 1; k <= COLZ.length; k++) labels.push(`${s} ${String(k).padStart(2, '0')}`);
  buildArchitecture(B, occ, windows); buildLobby(B.lobby, occ); buildDressing(B, occ, labels);
  if (o.nave) buildNave(B, occ);      // v11 owner26 hall4:
  if (o.rich !== false && !o.nave) buildRich(B);      // v11 owner21 hallrich: (opts.rich = false: the hall as it was before 30 Nov 18:30, bar the shaders)
  const CLOCK = { c: [0, DOOR_H + 2.15, ZF], r: 0.78 };
  { const m = new THREE.Matrix4().makeTranslation(...CLOCK.c).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)), R = CLOCK.r;      // lathe axis +Y turned to face the hall
    if (!o.nave)      // v11 next hall4r4: (review24 #26: THE CLOCK OVER THE DOOR IS OUT of the nave: put out by the shots' rows it was a dark disc over or beside his head in walk_face, rs_up, rs_him)
    B.paint.with({ m, color: [0.045, 0.047, 0.05] }, () => B.paint.lathe([[R, 0], [R, 0.12], [R - 0.03, 0.16], [R - 0.08, 0.16], [R - 0.09, 0.105]], 48));
    B.dial.with({ m, uvFn: q => [0.5 - q[0] / (2 * (R - 0.09)), 0.5 + q[2] / (2 * (R - 0.09))] }, () => B.dial.lathe([[0, 0.105], [R - 0.09, 0.105]], 48, true)); }
  if (!o.nave)      // v11 owner26 hall4:
  { const tx = (TS.width / 2 + 0.76 + NH) / 2; for (const sx of [-1, 1]) troughLamp(B, [sx * tx, CEIL - 0.62, FRAME_Z + 0.5], [1, 0, 0], [0, 0, 1], 1.1, [sx * tx, CEIL - 0.5, FRAME_Z]); }
  const tBuild = performance.now(), baked = bake([B.conc, B.floor], occList), tBake = performance.now();
  for (const b of occList) if (b[6] & 2) B.shadow.box(b[0], b[1], b[2], b[3], b[4], b[5]);

  // ---- shared uniforms and materials
  const noise = makeNoiseTexture(), env = makeEnvMap(renderer);
  const style = Array.from({ length: 27 }, () => new THREE.Vector4());
  const setStyle = (i, joints, ties, misc) => { style[i * 3].set(...joints); style[i * 3 + 1].set(...ties); style[i * 3 + 2].set(...misc); };
  const lift = SLAB_Y / 4, tieS = WIN_PITCH / 3;
  setStyle(ST.PLAIN, [0, 0, 0, 0], [0, 0, 0, 0], [0, 0.6, 0.5, 0]);
  setStyle(ST.WALL, [WIN_PITCH, lift, WIN_PITCH / 2, 0], [tieS, lift / 2, tieS / 2, lift / 4], [2, 1, 1, 1]);
  setStyle(ST.COLUMN, [0, lift * 2, 0, 0.1], [0.6, lift / 2, 0.3, lift / 4], [1, 1, 0.8, 0.6]);
  setStyle(ST.BEAM, [0, 0, 0, 0], [0.9, 0.8, 0.45, BEAM_Y + 0.75 - 16 * 0.8], [0, 0, 0.8, 0]);
  setStyle(ST.PRECAST, [WIN_PITCH, 0, WIN_PITCH / 2, 0], [0, 0, 0, 0], [2, 0, 1.3, 0]);
  setStyle(ST.FLOOR, [4, 4, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]);
  setStyle(ST.ENDWALL, [2.6, lift, 0, 0], [0.65, lift / 2, 0.325, lift / 4], [0, 1, 1, 1]);
  setStyle(ST.STEP, [2.6, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]);
  setStyle(ST.REVEAL, [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 1.7, 0]);
  if (o.nave) for (let i = 0; i < 9; i++) { style[i * 3 + 1].set(0, 0, 0, 0); style[i * 3 + 2].y = 0; style[i * 3 + 2].z *= 0.1; style[i * 3 + 2].w = 0; }      // v11 owner26 hall4: cast panels with their joints: no form ties, damp, streaks or repairs
  const U = { noise: { value: noise }, style: { value: style }, glow: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] }, wear: { value: new THREE.Vector4(1.25, 1.0, 1.0, 0.8) }, bounce: { value: new THREE.Color() }, under: { value: new THREE.Color() }, fill: { value: new THREE.Color(0.08, 0.1, 0.14) }, lamp: { value: new THREE.Color() },
    rich: { value: new THREE.Vector4(1.5, 1.0, 1.0, 0) }, sky: { value: new THREE.Color() }, time: { value: 0 }, wallFill: { value: new THREE.Color() },
    lineLv: { value: new Float32Array(32).fill(1) }, lineCol: { value: new THREE.Color() },
    door: { value: 1 }, sill: { value: (() => { const t = new THREE.DataTexture(new Float32Array(14 * 32).fill(1), 14, 32, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; })() },      // v11 next hall4r7: door = how far the two blades stand open; sill = each desk's sill level (column, row), written by film.js
    watch: { value: new THREE.Vector3(1.95, deskZ(15), 0) }, relief: { value: new THREE.Vector3(0, 0, 1.0) } /* v11 next hall4r14: the relief's own light: piers, gallery walls, the doors' reveal (hallnave.js uRelief) */, eyeWash: { value: new THREE.Color(0.3, 0.42, 0.55) } /* v11 next hall4r10: the board's light on the wall it lives in */,      // v11 next hall4r6: whom the galleries' watchers watch (x, z) and the time
    waveZ: { value: -1000 }, waveDir: { value: 1 },      // v11 next hall4r4: (waveDir -1: THE LIGHT GOES OUT down the nave: what lies between the doors and the front is dark)
         // v11 next hall4r3: the front of the light as it runs down the nave (world z; lines and coves beyond it are dark; -1000 = all lit)
    star: { value: 1 }, lineRed: { value: new THREE.Vector4(1.0, 0.13, 0.05, 0) } };      // v11 next hall4r2: the vault's points of light; the Eye's red in the lines (w = how red)      // v11 owner26 hall4:
  if (o.nave) { U.rich.value.w = 1; U.wear.value.set(1.25, 0.4, 0, 1.0); }      // v11 owner26 hall4: (rich.w = 1: no painted dado)      // v11 owner21 hallrich: rich = (the coffers' share of the glow, the hung services' share, -, -)
  const M = {
    concrete: concreteMaterial(setWall, U, [1.02, 1.03, 1.08]),
    floor: concreteMaterial(setFloor, U, [0.33, 0.35, 0.38], { roughness: 0.7 }),
    steel: wear(new THREE.MeshStandardMaterial({ vertexColors: true, map: setSteel.map, normalMap: setSteel.normalMap, roughnessMap: setSteel.arm, roughness: 0.8, metalness: 0.9, envMap: env, envMapIntensity: 1.0 }), U, { color: 0.2, rough: 0.12, dust: 0.5, norm: 0.071, sat: 0.35 }),
    paint: wear(new THREE.MeshStandardMaterial({ vertexColors: true, map: setPaint.map, normalMap: setPaint.normalMap, roughnessMap: setPaint.arm, roughness: 1.0, metalness: 0.0, envMap: env, envMapIntensity: 0.9 }), U, { color: 0.18, rough: 0.12, scale: 6, dust: 0.6, norm: 0.066, sat: 0.3 }),
    enamel: wear(new THREE.MeshStandardMaterial({ vertexColors: true, map: setPaint.map, normalMap: setPaint.normalMap, roughnessMap: setPaint.arm, roughness: 0.5, metalness: 0.0, envMap: env, envMapIntensity: 1.4 }), U, { color: 0.2, rough: 0.1, scale: 8, dust: 0.35, norm: 0.066, sat: 0.7 }),
    duct: wear(new THREE.MeshStandardMaterial({ map: setDuct.map, normalMap: setDuct.normalMap, roughnessMap: setDuct.arm, color: 0x9aa3ab, roughness: 0.75, metalness: 0.78, envMap: env, envMapIntensity: 0.9 }), U, { color: 0.12, rough: 0.1, dust: 0.75 }),
    door: wear(new THREE.MeshStandardMaterial({ map: setDoor.map, normalMap: setDoor.normalMap, roughnessMap: setDoor.arm, color: 0xb8c2cc, roughness: 0.85, metalness: 0.35, envMap: env, envMapIntensity: 0.8 }), U, { color: 0.1, rough: 0.1 }),
    glass: (a => [0, 1].map(() => rainGlass(new THREE.MeshBasicMaterial({ map: a, color: 0xffffff }), U, false)))(glassAtlas(aniso)),      // v11 owner21 hallrich: (rainGlass)
    sky: rainGlass(new THREE.MeshBasicMaterial({ color: 0xffffff }), U, true),      // v11 owner21 hallrich:
    lobby: new THREE.MeshBasicMaterial({ vertexColors: true }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    bulkGlass: new THREE.MeshBasicMaterial({ vertexColors: true }),
    decal: new THREE.MeshStandardMaterial({ map: stencilAtlas(font, labels, aniso), transparent: true, depthWrite: false, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    shadow: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  };
  if (o.nave) { Object.assign(M, naveMaterials(U, env)); M.concrete.userData.uTone.value.set(0.37, 0.395, 0.45); M.concrete.normalScale.set(0.45, 0.45); M.concrete.roughness = 0.72; }      // v11 owner26 hall4: the kept walls: a dark satin cast stone
  // v11 owner21 hallrich: the rows' numbers (the bay numbers' stencil, sprayed on the floor) and the lane lines (worn by feet: the paint is left in the slab's hollows)
  M.rows = new THREE.MeshStandardMaterial({ map: stencilAtlas(font, Array.from({ length: DESK.rows }, (_, r) => String(r + 1).padStart(2, '0')), aniso), transparent: true, opacity: 0.6, depthWrite: false, roughness: 0.85, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });      // v11 owner21 hallrich:
  M.marks = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });      // v11 owner21 hallrich:
  M.marks.onBeforeCompile = sh => { sh.uniforms.uNoise = U.noise;      // v11 owner21 hallrich:
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMkP;').replace('#include <project_vertex>', '#include <project_vertex>\n vMkP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; varying vec3 vMkP;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float mk = texture2D(uNoise, vMkP.xz * 0.9).g * 0.6 + texture2D(uNoise, vMkP.xz * 0.13 + 0.4).r * 0.4;
        diffuseColor.a *= 0.04 + 0.6 * smoothstep(0.42, 0.66, mk) * (0.55 + 0.45 * texture2D(uNoise, vMkP.xz * 6.3).b);`); };
  M.marks.customProgramCacheKey = () => 'halden-marks';      // v11 owner21 hallrich:
  const bannerMat = (tall, size) => {
    const m = new THREE.MeshPhysicalMaterial({ map: bannerTexture(font, tall, aniso, o.nave), normalMap: setCloth.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.92, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5,      // v11 owner21 hallrich: (alphaTest: the fringe is cut out of the cloth)
     
      sheen: 0.7, sheenRoughness: 0.55, sheenColor: new THREE.Color(0.25, 0.4, 0.8) });
    m.normalMap = setCloth.normalMap.clone(); m.normalMap.repeat.set(size[0] / 0.27 / 3, size[1] / 0.27 / 3); m.normalMap.needsUpdate = true;      // the weave at three times life size: a heavy banner cloth, still cloth at ten metres
    m.onBeforeCompile = sh => { sh.uniforms.uBT = U.time; sh.uniforms.uBSize = { value: new THREE.Vector2(size[0], size[1]) }; sh.uniforms.uFill = U.fill;
      sh.uniforms.uLamp = U.lamp;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uFill; uniform vec3 uLamp; varying vec3 vBLamp;')
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse += uFill * BRDF_Lambert(material.diffuseColor);
          // the trough lamp over the banner: an even wash from the top, raking across the folds; a little comes through the cloth to the back
          float bV = 1.0 - vMapUv.y, bN = dot(normal, normalize(vBLamp)), bFace = gl_FrontFacing ? clamp(bN / 0.34, 0.0, 2.6) : 0.22;
          reflectedLight.directDiffuse += uLamp * (bFace * (1.0 - 0.78 * pow(bV, 0.65))) * BRDF_Lambert(material.diffuseColor);
          #include <aomap_fragment>`);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + BANNER_V)
        .replace('#include <beginnormal_vertex>', `float bPh = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453); vec3 bW = bannerWave(position.xy, bPh);\n vec3 objectNormal = normalize(vec3(-bW.y, -bW.z, 1.0));`)
        .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.xy, position.z + bW.x);')
        .replace('#include <project_vertex>', '#include <project_vertex>\n mat3 bIm = mat3(instanceMatrix); vBLamp = normalize(mat3(viewMatrix * modelMatrix) * (normalize(bIm[1]) * 0.94 + normalize(bIm[2]) * 0.34));'); };
    m.customProgramCacheKey = () => 'halden-banner-rich'; return m;
  };

  // ---- meshes
  const meshes = {}, addMesh = (name, geo, mat, { receive = true, order } = {}) => { const m = new THREE.Mesh(geo, mat); m.name = 'hall-' + name; m.receiveShadow = receive; m.castShadow = false; m.matrixAutoUpdate = false; if (order !== undefined) m.renderOrder = order; group.add(m); meshes[name] = m; return m; };
  addMesh('concrete', B.conc.toGeometry(true), M.concrete);
  if (o.floor) addMesh('floor', B.floor.toGeometry(true), M.floor);
  addMesh('steel', B.steel.toGeometry(), M.steel); addMesh('paint', B.paint.toGeometry(), M.paint); addMesh('doors', B.door.toGeometry(), M.door);
  addMesh('glassNeg', B.glass[0].toGeometry(), M.glass[0], { receive: false }); addMesh('glassPos', B.glass[1].toGeometry(), M.glass[1], { receive: false });
  if (o.nave) { addMesh('nave', B.nave.toGeometry(true), M.nave); addMesh('naveLines', B.line.toGeometry(true), M.line, { receive: false }); }      // v11 owner26 hall4:
  if (B.sky.tris) addMesh('skylights', B.sky.toGeometry(), M.sky, { receive: false });      // v11 owner21 hallrich:
  if (B.marks.tris) { addMesh('floorMarks', B.marks.toGeometry(), M.marks, { order: 2 }); addMesh('rowNumbers', B.rows.toGeometry(), M.rows, { order: 2 }); }      // v11 owner21 hallrich:
  addMesh('lobby', B.lobby.toGeometry(), M.lobby, { receive: false }); if (B.decal.tris) addMesh('stencils', B.decal.toGeometry(), M.decal, { order: 2 });      // v11 owner26 hall4: (if)
  const clockMat = new THREE.MeshBasicMaterial({ map: clockDial(font, aniso), color: new THREE.Color(0.95, 0.72, 0.42) }); addMesh('clockDial', B.dial.toGeometry(), clockMat, { receive: false });
  const handGeo = new THREE.BoxGeometry(1, 1, 1); handGeo.translate(0, 0.36, 0);
  const lampGlow = addMesh('bannerLampGlow', B.lampGlow.toGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true }), { receive: false });
  const inst = (name, geo, mat, count, { receive = true } = {}) => { const m = new THREE.InstancedMesh(geo, mat, count); m.name = 'hall-' + name; m.receiveShadow = receive; m.castShadow = false; m.frustumCulled = false; group.add(m); meshes[name] = m; return m; };
  const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), e0 = new THREE.Euler();
  // ducts
  if (!o.nave)      // v11 owner26 hall4:
  { const zs = []; for (let z = ZB + 0.75; z < ZF; z += 1.5) zs.push(z); const d = inst('ducts', ductGeo(), M.duct, zs.length * 2); let i = 0; for (const sx of [-1, 1]) for (const z of zs) d.setMatrixAt(i++, tmp.makeTranslation(sx * 16.4, 4.78, z)); }
  // banners: one per bay on each gallery front, two tall ones on the telescreen frame
  const BW = 2.3, BH = 4.7, bGeo = new THREE.PlaneGeometry(1, 1, 18, 40), tGeo = new THREE.PlaneGeometry(1, 1, 10, 80), TW = 1.2, TH = 10.6;
  { const b = inst('banners', bGeo, bannerMat(false, [BW, BH]), BAY_Z.length * 2); let i = 0;
    for (const sx of [-1, 1]) for (const z of BAY_Z) { const hgt = BH * (0.93 + 0.07 * hash(i, 91)), lean = RAD * 1.1 * (hash(i, 92) - 0.5);
      b.setMatrixAt(i++, tmp.compose(v3.set(sx * 12.985, RAIL_TOP - 0.2 - hgt / 2, z), q.setFromEuler(e0.set(lean, -sx * Math.PI / 2, 0, 'YXZ')), new THREE.Vector3(BW, hgt, 1)));
      B.shadow.box(Math.min(sx * 13.068, sx * 13.088), RAIL_TOP - 0.2 - hgt, z - BW / 2, Math.max(sx * 13.068, sx * 13.088), RAIL_TOP - 0.2, z + BW / 2); }      // just behind the cloth, so its folds never shadow themselves
    const t = inst('bannersTall', tGeo, bannerMat(true, [TW, TH]), 2); const tx = (TS.width / 2 + 0.76 + NH) / 2;
    [-1, 1].forEach((sx, j) => t.setMatrixAt(j, tmp.compose(v3.set(sx * tx, CEIL - 0.9 - TH / 2, FRAME_Z + 0.14), q.identity(), o.nave ? new THREE.Vector3(1e-6, 1e-6, 1e-6) /* v11 next hall4r10: the tall pair beside the board are out with the nave: the wall's flanks are blades (hallnave.js) */ : new THREE.Vector3(TW, TH, 1))));
  }
  // pendants, bulkheads, cameras
  const pg = pendantGeos(), pend = [], anchors = [];
  for (let k = 0; k < COLZ.length; k++) for (const sx of [-1, 1]) anchors.push(new THREE.Vector3(sx * PEND_X, BEAM_Y, COLZ[k]));
  const pBody = inst('pendants', pg.body, M.enamel, anchors.length), pGlow = inst('pendantGlow', pg.glow, M.glow, anchors.length, { receive: false });
  if (o.nave) pBody.visible = pGlow.visible = false;      // v11 owner26 hall4: no pendants: their 24 spots stay as the light plan, their light now comes from the ribs' lines
  const bg = o.nave ? sconceGeos(Geo) : bulkheadGeos() /* v11 owner26 hall4: a flush light slot in the wall, where the caged lamp was */, bulkPos = []; for (const sx of [-1, 1]) for (const z of BAY_Z) bulkPos.push([sx, z]);
  const bBody = inst('bulkheads', bg.body, M.paint, bulkPos.length), bGlass = inst('bulkheadGlass', bg.glass, M.bulkGlass, bulkPos.length, { receive: false });
  bulkPos.forEach(([sx, z], i) => { tmp.makeBasis(new THREE.Vector3(0, 0, sx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-sx, 0, 0)).setPosition(sx * W, 3.2, z); bBody.setMatrixAt(i, tmp); bGlass.setMatrixAt(i, tmp); });
  const camHeads = inst('cameras', cameraGeo(), M.paint, B.cams.length);
  if (!o.nave)      // v11 owner26 hall4: (no filing cabinets on the galleries)
  { const list = []; for (const sx of [-1, 1]) WIN_Z.forEach((z, i) => { if (hash(i, 61 + sx) < 0.86) list.push([sx, z + (hash(i, 62) - 0.5) * 0.06]); });
    const cab = inst('cabinets', cabinetGeo(), M.paint, list.length);
    list.forEach(([sx, z], i) => { cab.setMatrixAt(i, tmp.makeBasis(new THREE.Vector3(0, 0, sx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-sx, 0, 0)).setPosition(sx * (W - 0.2), GY, z)); B.shadow.box(Math.min(sx * (W - 0.72), sx * (W - 0.2)), GY, z - 0.95, Math.max(sx * (W - 0.72), sx * (W - 0.2)), GY + 0.98, z + 0.95); }); }
  const proxy = addMesh('shadowProxy', B.shadow.toGeometry(), M.shadow, { receive: false }); proxy.castShadow = true;      // every mass that throws a shadow, in one cheap mesh
  const hands = inst('clockHands', handGeo, new THREE.MeshBasicMaterial({ color: 0x050505 }), 3, { receive: false });
  if (o.nave) { hands.visible = false; meshes.clockDial.visible = false; }      // v11 next hall4r4: (no dial, no hands: hallcount.js still sets params.clockStart; nothing reads it on screen)

  // ---- lights
  const lights = { pendants: [], bulkheads: [] };
  const ambient = lights.ambient = new THREE.HemisphereLight(new THREE.Color(0.07, 0.1, 0.16), new THREE.Color(0.035, 0.04, 0.05), 1); ambient.name = 'hall-ambient'; group.add(ambient);
  const moon = lights.moon = new THREE.DirectionalLight(0x9fc0ff, o.moon.intensity); moon.name = 'hall-moon'; moon.castShadow = true; moon.shadow.mapSize.set(o.shadowSize, o.shadowSize);
  moon.shadow.autoUpdate = false; moon.shadow.needsUpdate = true; moon.shadow.bias = -0.00012; moon.shadow.normalBias = 0.03; moon.shadow.radius = 1.6; group.add(moon, moon.target);
  anchors.forEach((a, i) => {
    const hero = o.heroBay !== null && Math.floor(i / 2) === o.heroBay, s = new THREE.SpotLight(0xffb468, params.pendant, 26, RAD * 56, 0.8, 2); s.name = 'hall-pendant-' + i;
    s.position.set(a.x, PEND_Y, a.z); s.target.position.set(a.x, 0, a.z); group.add(s, s.target);
    if (hero) { s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.camera.near = 0.6; s.shadow.camera.far = 16; s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02; s.shadow.radius = 1.5; }
    lights.pendants.push(s); pend.push({ anchor: a, hero, seed: i, dead: o.dead.includes(i), flicker: [3, 12, 21].includes(i) ? 1 : 0, sway: 0.1 + 0.5 * hash(i, 77) + ([0, 1].includes(i) ? 0.9 : 0), ph: hash(i, 78) * TAU, ph2: hash(i, 79) * TAU });
  });
  bulkPos.forEach(([sx, z], i) => { const p = new THREE.PointLight(0xff9838, params.bulkhead, 9, 2); p.name = 'hall-bulkhead-' + i; p.position.set(sx * (W - 0.5), 3.2, z); group.add(p); lights.bulkheads.push(p); });
  const lobby = lights.lobby = new THREE.SpotLight(0xcfe2ff, params.lobby, 110, RAD * 9.5, 0.8, 2); lobby.name = 'hall-lobby'; lobby.position.set(0, 5.5, ZF + WALL_T + 7.4); lobby.target.position.set(0, 0, ZF - 12);
  const doorGlow = lights.doorGlow = new THREE.PointLight(0xcfe2ff, 260, 8, 2); doorGlow.name = 'hall-doorglow'; doorGlow.position.set(0, 3.2, ZF + 0.75); group.add(doorGlow);
  lobby.castShadow = true; lobby.shadow.mapSize.set(1024, 1024); lobby.shadow.camera.near = 2; lobby.shadow.camera.far = 110; lobby.shadow.bias = -0.0002; lobby.shadow.autoUpdate = false; lobby.shadow.needsUpdate = true; group.add(lobby, lobby.target);

  // ---- the moon: direction, shadow frustum fitted to the hall, window glow
  const moonState = { ...o.moon }, tgt = new THREE.Vector3(0, 6, (ZF + ZB) / 2), dir = new THREE.Vector3(), ax = new THREE.Vector3(), ay = new THREE.Vector3(), corner = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function aimMoon(ju = 0, jv = 0) {      // ju, jv: offset of the source inside its disc, radians
    const el = moonState.elevation * RAD + jv, az = moonState.azimuth * RAD + ju;
    dir.set(-Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az));
    moon.position.copy(tgt).addScaledVector(dir, 120); moon.target.position.copy(tgt); moon.updateMatrixWorld(); moon.target.updateMatrixWorld();
    ax.crossVectors(UP, dir).normalize(); ay.crossVectors(dir, ax);
    let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity, n = Infinity, f = -Infinity;
    for (const x of [-W - 1.2, W + 1.2]) for (const y of [-0.3, o.nave ? NAVE.top + 0.2 : CEIL + 1.6 /* v11 owner26 hall4: the shadow map holds the vault's roof */]) for (const z of [ZB - 1.2, ZF + 1.2]) { corner.set(x, y, z).sub(moon.position); const cx = corner.dot(ax), cy = corner.dot(ay), cz = -corner.dot(dir); l = Math.min(l, cx); r = Math.max(r, cx); b = Math.min(b, cy); t = Math.max(t, cy); n = Math.min(n, cz); f = Math.max(f, cz); }
    const c = moon.shadow.camera; c.left = l; c.right = r; c.bottom = b; c.top = t; c.near = Math.max(0.5, n - 2); c.far = f + 2; c.updateProjectionMatrix();
  }
  function setGlow() {      // the glass and what it throws on the reveals: night sky on both sides, the moon on the side it shines on
    for (let s = 0; s < 2; s++) { const facing = Math.max(0, (s ? 1 : -1) * dir.x), L = (0.085 + 0.115 * moon.intensity * facing) * params.glass;
      M.glass[s].color.setRGB(0.62 * L, 0.78 * L, 1.0 * L); U.glow.value[s].setRGB(0.62 * L * 1.5, 0.78 * L * 1.5, 1.0 * L * 1.5); }
    U.glow.value[2].setRGB(0.78, 0.95, 1.14).multiplyScalar(0.9 * params.lobby / 3500);
    { const Ls = (o.nave ? 1.5 : 1) /* v11 owner26 hall4: the spine is a ribbon of night, not a dim well */ * 0.2 * params.glass * (params.skylight ?? 1) * Math.min(1.5, moon.intensity / 9), mc = moon.color, mk = 1 / Math.max(mc.r, mc.g, mc.b, 1e-4);      // v11 owner21 hallrich: the roof lights follow the moon's colour and level, as the shot's light plan sets them
      M.sky.color.setRGB(mc.r * mk * 0.8 * Ls, mc.g * mk * 0.9 * Ls, mc.b * mk * Ls); U.sky.value.copy(M.sky.color).multiplyScalar(5); U.rich.value.x = params.roof ?? 1.5; U.rich.value.z = params.roofAmbient ?? 1.0; }      // v11 owner21 hallrich: the night sky through the roof lights and what it throws on their wells
  }
  function setMoon(m = {}) { Object.assign(moonState, m); if (m.intensity !== undefined) moon.intensity = m.intensity; aimMoon(); setGlow(); moon.shadow.needsUpdate = true; }
  setMoon();

  // ---- animation: everything below is a pure function of t
  const flick = (seed, t) => {      // a failing lamp: mostly steady, with bursts of dips and the odd blackout
    const slow = hash(Math.floor(t / 2.3), seed * 31 + 1), busy = slow > 0.45 ? 1 : 0.12; let f = 1;
    const k = Math.floor(t * 17), a = hash(k, seed * 31 + 2), b = hash(k + 1, seed * 31 + 2), fr = t * 17 - k, dipA = a < 0.16 * busy ? 0.25 + 2.5 * a : 1, dipB = b < 0.16 * busy ? 0.25 + 2.5 * b : 1;
    f = lerp(dipA, dipB, sstep(0.6, 1, fr)); return Math.min(1, f) * (0.96 + 0.04 * Math.sin(t * 37 + seed));
  };
  const e0c = new THREE.Color(); let doorK = 1;      // v11 next hall4r8:      // v11 next hall4r2:
  const rot = new THREE.Quaternion(), e = new THREE.Euler(), down = new THREE.Vector3(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
  function update(t = 0, ctx = null) {
    const s = ctx ? ctx.sample : 0; U.time.value = t;
    if (!ctx || s % 6 === 0) {      // the moon and its shadow map: a new point of the 0.5 degree disc every sixth sub-frame
      // the same M points of the disc in every frame (a spiral with its mean moved to the centre): with a new handful every frame the edges of the shafts
      // and of the moonlight on the floor crept by centimetres from frame to frame
      let ju = 0, jv = 0; if (ctx && ctx.spp > 1) { const M = Math.ceil(ctx.spp / 6), m = Math.min(M - 1, Math.floor(s / 6)); let mx = 0, my = 0;
        const pt = i => { const r = 0.0044 * Math.sqrt((i + 0.5) / M), a = i * 2.399963229728653 + 0.6; return [r * Math.cos(a), r * Math.sin(a)]; };
        for (let i = 0; i < M; i++) { const q = pt(i); mx += q[0] / M; my += q[1] / M; } const q = pt(m); ju = q[0] - mx; jv = q[1] - my; }
      aimMoon(ju, jv); moon.shadow.needsUpdate = true;
    }
    setGlow();      // follows moon.intensity, params.glass and params.lobby if the film animates them
    if (o.nave) { const lv = U.lineLv.value, k = params.lines ?? 1, hp = params.hidePendants; for (let i = 0; i < 32; i++) lv[i] = k * (i < 24 && hp && hp.includes(i) ? 0 : 1); U.lineCol.value.setRGB(2.0, 1.25, 0.55).multiplyScalar(k); lv[28] = params.watchers ?? 1; lv[29] = k * (params.sills ?? 1); U.door.value = params.door ?? 1; /* v11 next hall4r7 */ doorK = o.nave ? sstep(0.0, 0.35, params.door ?? 1) : 1; /* v11 next hall4r8: (the lobby's light comes in only as far as the doors stand open) */ { const wa = params.watchAt; U.watch.value.set(wa ? wa[0] : 1.95, wa ? wa[1] : deskZ(15), t); }      // v11 next hall4r5: (the watchers' visor bars: their own level)
     
      { const rl = params.relief || [0, 0, 1.0]; U.relief.value.set(rl[0], rl[1], rl[2]); } /* v11 next hall4r14: */ let red = 0; const et = params.eyeTint; if (et != null) { const c = Array.isArray(et) ? v3.set(et[0], et[1], et[2]) : (e0c.set(et), v3.set(e0c.r, e0c.g, e0c.b)); red = sstep(0.25, 0.6, (c.x - Math.max(c.y, c.z)) / Math.max(c.x, 1e-4)); U.eyeWash.value.setRGB(c.x, c.y, c.z).multiplyScalar((params.eyeWash ?? 1) * 2.4 /* v11 next hall4r11: (was 1.6) */ / Math.max(c.x, c.y, c.z, 1e-4)); /* v11 next hall4r10: the Eye's own colour on the wall round it (hallnave.js uEyeWash) */ } else U.eyeWash.value.setRGB(0.3, 0.42, 0.55).multiplyScalar(params.eyeWash ?? 1);      // v11 next hall4r2: params.eyeTint: the colour of the board's light (film.js hands the telescreen's own light colour over)
      U.waveZ.value = params.wave == null ? -1000 : lerp(ZF + 3, FRAME_Z - 10, clamp(params.wave)); U.waveDir.value = params.wave != null && params.waveDir < 0 ? -1 : 1; U.lineRed.value.w = red; U.lineCol.value.lerp(e0c.setRGB(2.0 * k, 0.26 * k, 0.1 * k), red); U.star.value = 3.0 * (params.stars ?? 1); }      // v11 next hall4r2:      // v11 owner26 hall4: the light lines: one level for all; a rib half goes out with the pendant number a shot hides
    let level = 0;
    pend.forEach((p, i) => {
      const f = p.dead ? 0 : p.flicker ? lerp(1, flick(p.seed, t), params.flicker) : 1, a = p.sway * params.sway * RAD;
      e.set(a * Math.sin(t * 1.51 + p.ph), 0, a * 0.7 * Math.sin(t * 1.47 + p.ph2)); rot.setFromEuler(e); tmp.compose(p.anchor, rot, one); if (params.hidePendants && params.hidePendants.includes(i)) tmp.makeScale(0, 0, 0); pBody.setMatrixAt(i, tmp); pGlow.setMatrixAt(i, tmp);
      pGlow.setColorAt(i, v3.setScalar(p.dead ? 0.0012 : f)); down.set(0, -1, 0).applyQuaternion(rot);
      const L = lights.pendants[i]; L.intensity = params.pendant * f; L.position.copy(p.anchor).addScaledVector(down, PEND_L - 0.06); L.target.position.copy(p.anchor).addScaledVector(down, PEND_L + 9);
      if (p.hero && ctx && ctx.spp > 1) { const d = 26 + (i % 2) * 2, r = 0.13 * Math.sqrt(ctx.rand(d)), an = TAU * ctx.rand(d + 1); L.position.x += r * Math.cos(an); L.position.z += r * Math.sin(an); }
      level += f; L.visible = !p.dead;
    });
    pBody.instanceMatrix.needsUpdate = pGlow.instanceMatrix.needsUpdate = true; pGlow.instanceColor.needsUpdate = true;
    level /= pend.length;
    ambient.intensity = params.ambient; U.wallFill.value.setRGB(0.07, 0.1, 0.16).multiplyScalar(params.ambient * (params.wallFill ?? 8));      // v11 owner21 hallrich: the walls, columns and gallery fronts keep a breath of the hall's cold air in the dark behind the four (it follows each shot's ambient), so that what stands soft behind them is a building
    U.bounce.value.setRGB(0.9, 0.6, 0.33).multiplyScalar(params.bounce * level * params.pendant / 300);
    clockMat.color.setRGB(0.95, 0.72, 0.42).multiplyScalar(params.clock ?? 1);      // params.clock: the lit dial's level (a shot may turn it down); params.hideBulkheads: wall lamps a shot switches off
    lights.bulkheads.forEach((b, i) => { const f = i === 15 || (params.hideBulkheads && params.hideBulkheads.includes(i)) ? 0 : i === 6 ? lerp(1, 0.35 + 0.65 * flick(40 + i, t * 0.6), params.flicker) : 1; b.intensity = params.bulkhead * f; b.visible = f > 0; bGlass.setColorAt(i, v3.setScalar(Math.max(f, 0.004))); }); bGlass.instanceColor.needsUpdate = true; U.lamp.value.setRGB(2.6, 2.2, 1.7).multiplyScalar(params.bannerLamp); lampGlow.material.color.setScalar(params.bannerLamp); U.under.value.setRGB(0.3, 0.17, 0.07).multiplyScalar(params.bulkhead / 14); lobby.intensity = params.lobby * doorK; doorGlow.intensity = 260 * params.lobby / 3500 * doorK; /* v11 next hall4r8: (doorK) */
    B.cams.forEach((c, i) => { const pan = RAD * 38 * Math.sin(t * TAU / (14 + 9 * hash(c.seed, 5)) + hash(c.seed, 6) * TAU);
      tmp.copy(c.m).multiply(m1.makeTranslation(c.pivot[0], c.pivot[1], c.pivot[2])).multiply(m2.makeRotationY(pan)); camHeads.setMatrixAt(i, tmp); });
    camHeads.instanceMatrix.needsUpdate = true;
    // the clock over the door: the second hand steps, the others creep
    const sec = params.clockStart + t, tick = Math.floor(sec) + sstep(0, 0.14, sec - Math.floor(sec));
    [[sec / 43200, 0.05, 0.42], [sec / 3600, 0.034, 0.62], [tick / 60, 0.012, 0.66]].forEach(([turn, w, l], i) => {
      tmp.makeTranslation(CLOCK.c[0], CLOCK.c[1], CLOCK.c[2] - 0.118 - i * 0.008).multiply(m1.makeRotationZ(turn * TAU)).multiply(m2.makeScale(w, l, 0.006)); hands.setMatrixAt(i, tmp); });
    hands.instanceMatrix.needsUpdate = true;
  }
  for (let i = 0; i < bulkPos.length; i++) bGlass.setColorAt(i, v3.set(1, 1, 1));
  update(0, null);
  group.updateMatrixWorld(true);
  if (o.addToScene) engine.scene.add(group);

  let triangles = 0, drawCalls = 0; group.traverse(m => { if (m.isMesh) { drawCalls++; const n = (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; triangles += n * (m.isInstancedMesh ? m.count : 1); } });
  const stats = { triangles: Math.round(triangles), drawCalls, proxyTriangles: B.shadow.tris, bakedVertices: baked, buildMs: Math.round(tBuild - t0), bakeMs: Math.round(tBake - tBuild), totalMs: Math.round(performance.now() - t0) };
  return { group, lights, windows, update, setMoon, params, materials: M, meshes, stats, uniforms: U, patchLightLoop };
}
