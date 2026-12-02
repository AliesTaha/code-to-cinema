// deskset.js: the desk set of the Halden hall. A 1950s pressed-steel ministry desk (1.1 x 0.62 x 0.74 m, one drawer pedestal, a centre drawer,
//   linoleum top in a reeded steel edge band, chipped grey-green enamel, a stencilled unit number on the back panel), a steel-tube chair with a
//   cracked vinyl seat (top at 0.46 m, centred at z = +0.55), a gooseneck lamp with an enamel shade and a tubular bulb, an A5 answer sheet,
//   a 140 mm pen, an enamelled unit-number plate on a small stand, a cable grommet with the lamp cord. Everything is modelled in code (bevelled
//   sheet-metal boxes, swept profiles, lathes, tubes) with a wear weight on every edge; surfaces use three CC0 photo sets from assets/textures
//   (green_metal_rust, linoleum_brown, brown_leather) plus generated wear, crack, fibre and desktop-history maps. The places of the CRT and the
//   keyboard (layout.js DESKTOP.monitor / keyboard) are left clear; the lamp head hangs in front of the monitor's left edge.
//
//   import { createDeskSet } from '/src/props/deskset.js';
//   const set = await createDeskSet({ renderer });                        // loads textures and fonts, builds the generated maps (about 1 s)
//
//   const h = set.hero({ number: '1608', seed: 3 });                       // full detail (28 000 triangles + a 22 000 triangle sheet)
//   h.group.position.set(x, 0, z); scene.add(h.group);                     // desk frame: origin on the floor under the desk centre, +Z to the sitter
//   h.lamp                 THREE.SpotLight in the bulb, 18 cd, about 2700 K, 1024 shadow map, aimed at the paper. intensity / visible may be
//                          animated: the bulb, the glow inside the shade and the bounce light follow by themselves. h.lampGroup.rotation.y re-aims it.
//   h.paper                Mesh, UVs 0..1 over the 148 x 210 mm sheet (v = 1 at the top edge). h.paper.material.map = any sheet texture,
//                          e.g. new Sheet(...).texture from src/props/handwriting.js; a blank printed form is there by default.
//   h.sheetToWorld(xmm, ymm, liftMm, target)   mm from the sheet's top-left corner (the units of handwriting.js) -> world point on the curled sheet
//   h.pen                  Group with the TIP at its origin and the barrel along local +Y. h.writePen(xmm, ymm, liftMm, elevation, heading) holds it
//                          as a hand would; h.restPen(xmm, ymm, angle) lays it down. Its shadow on paper and desk is analytic and follows the group.
//   h.anchors              Object3Ds: seat, keyboard, monitor (desk frame), paper (on the sheet), lampHead (at the bulb, looking down -Z along the beam)
//   h.update(ctx)          once per sub-frame: moves the light over the bulb so shadows get a true penumbra (ctx.rand dims 40-42)
//   also: h.bounce (SpotLight, the paper's glow thrown upwards), h.chair (Group), h.top, h.floorDecal, h.materials, h.number
//
//   const crowd = set.crowd(allDesks());                                   // every desk without a `hero` id: 5 650 triangles a desk, 10 instanced draws
//   scene.add(crowd.group);   crowd.update(t, ctx);                        // update: the few failing bulbs flicker (a pure function of t)
//   crowd.setDesk(desk.index, { lamp: 0, number: '0412', paperAngle: 0.2, tone: 0.7, lampYaw: 0.05 });
//   crowd.lampOf(desk.index) -> { position, direction, color (cd), cone [cos outer, cos inner] }   world space, for modules that want to light a sitter
//   also: crowd.count, crowd.meshes, crowd.materials, crowd.floorDecal, crowd.shadowCaster
//
// Units: metres, candela, linear colour. createDeskSet(opts):
//   renderer       for the anisotropy limit (optional)             assets        url of the assets folder ('/assets')
//   lampCandela    intensity of a lamp at gain 1 (18)              lampColor     linear rgb of the bulb light ([1, 0.58, 0.27])
//   wear           0..2 amount of chipped paint and cracks (1)     seed          changes every generated map
//   castShadow / receiveShadow   for the crowd (true)              floorShadow   soft contact-shadow decal under each desk (true)
// hero(o): number, seed, tone (0..1 enamel tint), wear, lamp (gain, 1), yaw (rad, of the paper), sheet (a texture), chair (true), floorShadow (true),
//   shadow (true). Every shadow-casting light in a three.js scene takes one of the 16 texture units of EVERY lit material: with the hall's four
//   shadowed lights there is room for about three more, so switch h.lamp.castShadow on only for the desk a shot is about.
// crowd(desks, o): desks = [{ x, z, index, hero, r, side, j, rotY?, number? }]; o.lampsOff (share of dead lamps, 0.045), o.chairs (true),
//   o.shadowProxy (true: shadow maps get ten boxes a desk instead of the detailed meshes), o.floorShadow (true).
//   Per-desk variation from the index: lamp level and warmth, a few lamps off or flickering, lamp, paper, pen and chair angles, plate and stencil
//   number (row + seat, see unitNumber), enamel tone, where the wear falls.
// Notes for whoever assembles the film:
//   * The crowd's light pools are not lights. Each crowd material evaluates one spot per desk from instanced attributes (bulb position, beam axis,
//     colour x candela) with the material's full BRDF, and tests the ray to the bulb against the desktop rectangle, so nothing under a desk is lit.
//   * The bulb and the inside of the shade are drawn after the opaque pass without writing depth (renderOrder 6), because the engine's screen-space
//     occlusion multiplies everything by an obscurance computed from depth and would black out a lit concave shade. A depth-only lid across the
//     mouth (renderOrder 7) then gives haze and depth of field the right distance.
//   * At the hall's default 300 cd pendants the 18 cd lamp pools are subtle; they carry the picture below about 100 cd, or with lampCandela 30-40.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { DESK, DESKTOP } from '../world/layout.js';

const T = DESK.height, W = DESK.width, D = DESK.depth, PI = Math.PI;
export const PAPER_SIZE = [0.148, 0.210];
const SLAB = 0.0345;                                   // thickness of the top
const LAMP_ANGLE = 0.40, LAMP_PENUMBRA = 1.0;          // the beam: half-angle (rad) and softness of the real SpotLight and of the faked one
const COL = {                                          // linear albedo / F0
  enamel: [0.150, 0.198, 0.172], under: [0.070, 0.092, 0.080], lamp: [0.040, 0.098, 0.068], lampBase: [0.016, 0.018, 0.017], frame: [0.060, 0.078, 0.070],
  black: [0.010, 0.010, 0.010], chrome: [0.60, 0.61, 0.62], steel: [0.50, 0.50, 0.50], alu: [0.74, 0.74, 0.73], nickel: [0.66, 0.60, 0.50],
  rubber: [0.018, 0.018, 0.018], bakelite: [0.014, 0.011, 0.010], card: [0.55, 0.47, 0.33], cord: [0.045, 0.030, 0.020], white: [0.78, 0.76, 0.70], glass: [0.80, 0.78, 0.74],
};
// v11 owner27 deskfuture: THE DESK OF THE CITY (createDeskSet({ look: 'future' }), src/film/film.js; ?k={"oldDesk":1} = the set as it was). The same desk in plan and in every
//   measure a body meets (its top, its edge band, its legs, the name plate, the stencil's panel, the chair), made as a piece of that city: satin slate instead of chipped
//   enamel (no rust, no scuffs, no photo of old paint), a dark honed top with a fine metal edge, flush drawer fronts on shadow gaps (no pulls, locks, label, ribs,
//   screws, grommet), and a lamp that is a line of light: a thin rod from a flat foot to a slim bar whose lit strip lies where the bulb was and looks where it looked
//   (LAMP_GEO is not touched: the light, its pool, the glow's levels and the embers are the old ones'). The sheet and the pen are not touched at all.
let FUT = false;
const FCOL = { body: [0.075, 0.080, 0.090], under: [0.020, 0.022, 0.025], edge: [0.36, 0.37, 0.39], rod: [0.16, 0.165, 0.175], chair: [0.032, 0.035, 0.040], lamp: [0.040, 0.043, 0.050] };
const HERO_Q = { fil: 3, corner: 6, rad: 14, lathe: 48, tube: 1, paper: [88, 124] };
const CROWD_Q = { fil: 1, corner: 2, rad: 5, lathe: 10, tube: 0.25, paper: [3, 4], crowd: true };

// ---------------------------------------------------------------- small helpers
function hash01(a, b = 0) {
  let h = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296;
}
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- mesh builders (indexed soups with an edge-wear weight per vertex)
const mk = () => ({ p: [], n: [], e: [], u: [], i: [] });
const vtx = (m, x, y, z, nx, ny, nz, e = 0, u = 0, v = 0) => { m.p.push(x, y, z); m.n.push(nx, ny, nz); m.e.push(e); m.u.push(u, v); return m.e.length - 1; };
const quad = (m, a, b, c, d) => m.i.push(a, b, c, a, c, d);
const arcP = (co, cy, r, a0, a1, n, e = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * PI / 180; return { o: co + r * Math.cos(a), y: cy + r * Math.sin(a), e }; });

/** Rounded-rectangle outline in the XZ plane: [{x, z, nx, nz, e}]. Corner arcs carry the wear weight e; the straight sides get inset points with e = 0. */
function rrLoop(w, d, r, { seg = 4, inset = 0.014, cx = 0, cz = 0, e = 0.7, mid = 0 } = {}) {
  const L = [], hw = w / 2 - r, hd = d / 2 - r, C = [[hw, hd], [-hw, hd], [-hw, -hd], [hw, -hd]];
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i <= seg; i++) { const a = (k + i / seg) * PI / 2, c = Math.cos(a), s = Math.sin(a); L.push({ x: cx + C[k][0] + r * c, z: cz + C[k][1] + r * s, nx: c, nz: s, e }); }
    const a = (k + 1) * PI / 2, nx = Math.round(Math.cos(a)), nz = Math.round(Math.sin(a)), p0 = L[L.length - 1], n = C[(k + 1) % 4];
    const p1 = { x: cx + n[0] + r * nx, z: cz + n[1] + r * nz }, len = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (inset > 0 && len > inset * 2.6) { const ts = [inset / len]; for (let j = 1; j <= mid; j++) ts.push(j / (mid + 1)); ts.push(1 - inset / len);
      for (const t of ts) L.push({ x: p0.x + (p1.x - p0.x) * t, z: p0.z + (p1.z - p0.z) * t, nx, nz, e: 0 }); }
  }
  return L;
}
const circLoop = n => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI; return { x: 0, z: 0, nx: Math.cos(a), nz: Math.sin(a), e: 0 }; });

/** Sweep a profile [{o: offset along the outline normal, y, e, s: sharp corner}] round an outline. The profile runs counter-clockwise round the
 *  solid in the (o, y) plane (up an outer wall, inwards over a top). capStart / capEnd = -1 | +1 closes that end with a flat face looking down / up. */
function sweep(loop, prof, o = {}) {
  const m = mk(), nl = loop.length, P = [];
  const sn = (a, b) => { const to = b.o - a.o, ty = b.y - a.y, l = Math.hypot(to, ty) || 1; return [ty / l, -to / l]; };
  prof.forEach((b, i) => {
    const a = prof[i - 1], c = prof[i + 1];
    if (b.no !== undefined) P.push(b);
    else if (b.s && a && c) { const n1 = sn(a, b), n2 = sn(b, c); P.push({ ...b, no: n1[0], ny: n1[1] }, { ...b, no: n2[0], ny: n2[1], dup: 1 }); }
    else { const n = sn(a || b, c || b); P.push({ ...b, no: n[0], ny: n[1] }); }
  });
  const we = (pk, l) => Math.max(pk.e || 0, (l.e || 0) * (pk.le ?? 1));
  let prev = null;
  for (const pk of P) {
    const r = loop.map(l => { const nx = l.nx * pk.no, nz = l.nz * pk.no, k = 1 / (Math.hypot(nx, pk.ny, nz) || 1); return vtx(m, l.x + l.nx * pk.o, pk.y, l.z + l.nz * pk.o, nx * k, pk.ny * k, nz * k, we(pk, l)); });
    if (prev && !pk.dup) for (let j = 0; j < nl; j++) quad(m, prev[j], prev[(j + 1) % nl], r[(j + 1) % nl], r[j]);
    prev = r;
  }
  const cap = (pk, ny) => {
    const inset = o.capInset ?? 0.014, at = (l, off) => [l.x + l.nx * off, l.z + l.nz * off];
    let ring = loop.map(l => { const q = at(l, pk.o); return vtx(m, q[0], pk.y, q[1], 0, ny, 0, we(pk, l)); }), cx = 0, cz = 0;
    for (const l of loop) { const q = at(l, pk.o); cx += q[0] / nl; cz += q[1] / nl; }
    if (inset > 0) { const r1 = loop.map(l => { const q = at(l, pk.o - inset); return vtx(m, q[0], pk.y + (o.capDish || 0) * 0.5, q[1], 0, ny, 0, 0); });
      for (let j = 0; j < nl; j++) quad(m, ring[j], ring[(j + 1) % nl], r1[(j + 1) % nl], r1[j]); ring = r1; }
    const c = vtx(m, cx, pk.y + (o.capDish || 0), cz, 0, ny, 0, 0); for (let j = 0; j < nl; j++) m.i.push(ring[j], ring[(j + 1) % nl], c);
  };
  if (o.capStart) cap(P[0], o.capStart); if (o.capEnd) cap(P[P.length - 1], o.capEnd);
  return m;
}
const lathe = (pts, n, o) => sweep(circLoop(n), pts.map(p => Array.isArray(p) ? { o: p[0], y: p[1], e: p[2] || 0, s: p[3] } : p), { capInset: 0, ...o });
const capOf = (loop, y, ny, inset = 0) => sweep(loop, [{ o: 0, y, no: 0, ny }], { capEnd: ny, capInset: inset });

/** Box centred on the origin with rounded edges: r on the horizontal edges, rv on the four vertical corners (rv >= r). Wear weight 1 on every fillet. */
function rbox(w, h, d, o = {}) {
  const r = Math.min(o.r ?? 0.003, h / 2 - 1e-5, w / 2 - 1e-5, d / 2 - 1e-5), rv = Math.min(Math.max(o.rv ?? r, r), w / 2 - 1e-5, d / 2 - 1e-5), fs = o.fs ?? 2, inset = o.inset ?? 0.014;
  const loop = rrLoop(w, d, rv, { seg: o.cs ?? fs, inset, e: o.ce ?? (rv < 0.009 ? 1 : 0.6), mid: o.mid || 0 }), pr = [];
  for (let i = 0; i <= fs; i++) { const a = -PI / 2 + i / fs * PI / 2; pr.push({ o: -r + r * Math.cos(a), y: -h / 2 + r + r * Math.sin(a), e: 1 }); }
  if (inset > 0 && h - 2 * r > inset * 2.6) pr.push({ o: 0, y: -h / 2 + r + inset, e: 0 }, { o: 0, y: h / 2 - r - inset, e: 0 });
  for (let i = 0; i <= fs; i++) { const a = i / fs * PI / 2; pr.push({ o: -r + r * Math.cos(a), y: h / 2 - r + r * Math.sin(a), e: 1 }); }
  return sweep(loop, pr, { capStart: o.noBottom ? 0 : -1, capEnd: o.noTop ? 0 : 1, capInset: Math.min(w, d) / 2 - rv > inset * 1.6 ? inset : 0 });
}
/** Tube along a THREE.Curve; rad may be a function of u. uv = (metres along, metres round), which the ribbed-metal shading relies on. */
function tube(curve, rad, { radial = 10, seg = 24, caps = true, e = 0 } = {}) {
  const m = mk(), fr = curve.computeFrenetFrames(seg, false), len = curve.getLength(), rf = typeof rad === 'function' ? rad : () => rad, rings = [];
  for (let j = 0; j <= seg; j++) { const u = j / seg, c = curve.getPointAt(u), N = fr.normals[j], B = fr.binormals[j], r = rf(u), ring = [];
    for (let i = 0; i <= radial; i++) { const a = i / radial * 2 * PI, cs = Math.cos(a), s = Math.sin(a), nx = cs * N.x + s * B.x, ny = cs * N.y + s * B.y, nz = cs * N.z + s * B.z;
      ring.push(vtx(m, c.x + r * nx, c.y + r * ny, c.z + r * nz, nx, ny, nz, e, u * len, a * r)); }
    rings.push(ring); }
  for (let j = 0; j < seg; j++) for (let i = 0; i < radial; i++) quad(m, rings[j][i], rings[j][i + 1], rings[j + 1][i + 1], rings[j + 1][i]);
  if (caps) for (const [j, sg] of [[0, -1], [seg, 1]]) { const c = curve.getPointAt(j / seg), t = fr.tangents[j], r = rf(j / seg), N = fr.normals[j], B = fr.binormals[j];
    const ce = vtx(m, c.x, c.y, c.z, t.x * sg, t.y * sg, t.z * sg, e), rg = [];
    for (let i = 0; i <= radial; i++) { const a = i / radial * 2 * PI, cs = Math.cos(a), s = Math.sin(a); rg.push(vtx(m, c.x + r * (cs * N.x + s * B.x), c.y + r * (cs * N.y + s * B.y), c.z + r * (cs * N.z + s * B.z), t.x * sg, t.y * sg, t.z * sg, e)); }
    for (let i = 0; i < radial; i++) m.i.push(ce, rg[i], rg[i + 1]); }
  return m;
}
const spline = pts => new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal');
const line = (a, b) => new THREE.LineCurve3(V(...a), V(...b));

/** Ambient occlusion against a few boxes and the floor: a build-time stand-in for a bake. */
function makeAO(boxes, { rays = 24, dist = 0.5 } = {}) {
  const dirs = []; for (let i = 0; i < rays; i++) { const u = (i + 0.5) / rays, v = (i * 0.61803398875) % 1, r = Math.sqrt(u), a = 2 * PI * v; dirs.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); }
  return (px, py, pz, nx, ny, nz) => {
    let tx, ty, tz; if (Math.abs(ny) < 0.9) { const l = Math.hypot(nz, nx); tx = nz / l; ty = 0; tz = -nx / l; } else { const l = Math.hypot(ny, nz); tx = 0; ty = -nz / l; tz = ny / l; }
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, ox = px + nx * 0.004, oy = py + ny * 0.004, oz = pz + nz * 0.004; let occ = 0;
    for (const d of dirs) {
      const dx = tx * d[0] + bx * d[1] + nx * d[2], dy = ty * d[0] + by * d[1] + ny * d[2], dz = tz * d[0] + bz * d[1] + nz * d[2]; let t = dist;
      if (dy < -1e-4 && oy > 0) t = Math.min(t, -oy / dy);
      for (const b of boxes) {
        if (ox > b[0] && ox < b[3] && oy > b[1] && oy < b[4] && oz > b[2] && oz < b[5]) continue;
        let t0 = 0, t1 = t, ok = true;
        for (let k = 0; k < 3 && ok; k++) { const o = k === 0 ? ox : k === 1 ? oy : oz, dd = k === 0 ? dx : k === 1 ? dy : dz;
          if (Math.abs(dd) < 1e-7) { if (o < b[k] || o > b[k + 3]) ok = false; } else { let a = (b[k] - o) / dd, c = (b[k + 3] - o) / dd; if (a > c) { const s = a; a = c; c = s; } t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) ok = false; } }
        if (ok) t = Math.min(t, t0);
      }
      occ += 1 - t / dist;
    }
    return Math.pow(1 - occ / rays, 1.25);
  };
}

/** Triangle soup of one material: position, normal, uv (metres, box-projected), color, aSurf = (edge wear, ambient occlusion, roughness, kind). */
class Geo {
  constructor(ao = null) { this.P = []; this.N = []; this.U = []; this.C = []; this.S = []; this.ao = ao; }
  add(m, o = {}) {
    const { color = [1, 1, 1], rough = 0.5, kind = 0, edge = 1, at, rot, uv = 'box', ao = 1, def } = o;
    let M = o.mat; if (!M) { M = new THREE.Matrix4(); if (rot) M.makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])); if (at) M.setPosition(at[0], at[1], at[2]); }
    const nm = new THREE.Matrix3().getNormalMatrix(M), nv = m.e.length, p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), a = new Float32Array(nv), v = V(0, 0, 0), w = V(0, 0, 0);
    for (let i = 0; i < nv; i++) {
      v.fromArray(m.p, i * 3); w.fromArray(m.n, i * 3); if (def) def(v, w);
      v.applyMatrix4(M); w.applyMatrix3(nm).normalize(); v.toArray(p, i * 3); w.toArray(n, i * 3);
      a[i] = ao * (this.ao && o.ao !== 0 && !o.noAO ? this.ao(v.x, v.y, v.z, w.x, w.y, w.z) : 1);
    }
    const col = typeof color === 'function' ? null : color;
    for (let t = 0; t < m.i.length; t += 3) {
      let ia = m.i[t], ib = m.i[t + 1], ic = m.i[t + 2];
      const ax = p[ia * 3], ay = p[ia * 3 + 1], az = p[ia * 3 + 2], e1x = p[ib * 3] - ax, e1y = p[ib * 3 + 1] - ay, e1z = p[ib * 3 + 2] - az, e2x = p[ic * 3] - ax, e2y = p[ic * 3 + 1] - ay, e2z = p[ic * 3 + 2] - az;
      const gx = e1y * e2z - e1z * e2y, gy = e1z * e2x - e1x * e2z, gz = e1x * e2y - e1y * e2x; if (gx * gx + gy * gy + gz * gz < 1e-22) continue;
      const sx = n[ia * 3] + n[ib * 3] + n[ic * 3], sy = n[ia * 3 + 1] + n[ib * 3 + 1] + n[ic * 3 + 1], sz = n[ia * 3 + 2] + n[ib * 3 + 2] + n[ic * 3 + 2];
      if (gx * sx + gy * sy + gz * sz < 0) { const s = ib; ib = ic; ic = s; }
      const agx = Math.abs(gx), agy = Math.abs(gy), agz = Math.abs(gz), ax0 = agx >= agy && agx >= agz ? 0 : agy >= agz ? 1 : 2;
      for (const i of [ia, ib, ic]) {
        const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; this.P.push(x, y, z); this.N.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
        if (uv === 'box') { if (ax0 === 0) this.U.push(z, y); else if (ax0 === 1) this.U.push(x, z); else this.U.push(x, y); } else this.U.push(m.u[i * 2], m.u[i * 2 + 1]);
        const c = col || color(x, y, z); this.C.push(c[0], c[1], c[2]); this.S.push(clamp(m.e[i] * edge), a[i], rough, kind);
      }
    }
    return this;
  }
  get triangles() { return this.P.length / 9; }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.S, 4));
    const m = mergeVertices(g, 1e-6); m.computeBoundingBox(); m.computeBoundingSphere(); return m;      // indexed: triangles on one face share their corners again
  }
}

// ---------------------------------------------------------------- the parts
// Surface kinds (aSurf.w): 0 enamel paint that chips, 1 plain dielectric (rubber, bakelite, cord), 2 polished metal, 3 ribbed metal (gooseneck), 4 brushed metal.
const DESK_BOXES = [[-0.55, T - SLAB, -0.31, 0.55, T, 0.31], [0.215, 0.118, -0.287, 0.535, T - SLAB, 0.302], [-0.527, 0.30, -0.287, 0.215, T - SLAB, -0.272],
  [-0.509, 0.631, 0.270, 0.215, T - SLAB, 0.299], [-0.527, 0.631, -0.287, -0.509, T - SLAB, 0.287], [-0.2, 0.405, DESK.seatZ - 0.19, 0.2, DESK.seatHeight, DESK.seatZ + 0.19]];
const PED = { x0: 0.215, x1: 0.535, z0: -0.287, z1: 0.285, y0: 0.118 };
const GROMMET = [-0.275, -0.252], PLATE_TILT = 0.56;
const LAMP_GEO = (() => {        // lamp-local frame: origin = centre of the base on the desktop. Head axis d points from the socket to the rim.
  const bulb = V(0.145, 0.335, 0.335), aim = V(DESKTOP.paper[0] + 0.05 - DESKTOP.lamp[0], 0, DESKTOP.paper[2] - DESKTOP.lamp[2]);
  const d = aim.clone().sub(bulb).normalize(), s0 = bulb.clone().addScaledVector(d, -0.095);
  return { bulb, aim, d, s0, q: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d) };
})();

function buildDesk(B, q) {
  const S = B.solid, E = FUT ? FCOL.body : COL.enamel;      // v11 owner27 deskfuture:
  const P = (m, o) => S.add(m, { color: E, rough: FUT ? 0.36 : 0.44, kind: 0, ...o });
  const C = !!q.crowd;      // the crowd version keeps wear loops only on the big panels
  const box = (x0, x1, y0, y1, z0, z1, g = {}, a = {}) => P(rbox(x1 - x0, y1 - y0, z1 - z0, { fs: q.fil, ...g, ...(C ? { mid: 0 } : {}), ...(C && !g.big ? { inset: 0 } : {}) }), { at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], ...(C && !g.big ? { edge: 0.3 } : {}), ...a });
  const metal = (m, o) => S.add(m, { color: COL.chrome, rough: 0.14, kind: 2, edge: 0, ...o });
  // top: extruded steel edge band with two reeds, linoleum inlay, painted underside
  const tl = rrLoop(W, D, 0.030, { seg: q.corner, inset: 0.04, e: 0.6 }), reed = y => [{ o: 0, y: y - 0.0026, e: 0.2 }, { o: -0.0012, y, e: 0 }, { o: 0, y: y + 0.0026, e: 0.2 }];
  const band = [{ o: -0.012, y: T - SLAB, e: 0.4 }, ...arcP(-0.002, T - SLAB + 0.002, 0.002, -90, 0, q.fil, 1), ...(q.fil > 1 ? [...reed(T - 0.0235), ...reed(T - 0.0125)] : []),
    ...arcP(-0.0016, T - 0.001, 0.0016, 0, 90, q.fil, 1), { o: -0.0102, y: T + 0.0006, e: 0.5, s: 1 }, { o: -0.0108, y: T - 0.0004, e: 0.2 }];
  S.add(sweep(tl, band), { color: FUT ? FCOL.edge : COL.alu, rough: FUT ? 0.28 : 0.36, kind: 4 });
  // v11 owner27 deskfuture4: THE NAVE'S GOLD LINE IN THE DESK'S EDGE. The hall draws its lines in gold (floor, ribs); the desk is furniture of that hall: a gold fillet 2.6 mm high runs right round its top, let into the
  //   edge band where the old band's upper reed was (0.25 mm proud of the band: under the 0.3 mm a hand may notice), and a second, hair-fine, under it. Polished: it takes the lamp as a moving glint.
  if (FUT) { const gold = { color: [0.90, 0.63, 0.26], rough: 0.16, kind: 5 /* v11 owner27 deskfuture5: (2) kind 5 = the lit gold: SOLID.emissive */, noAO: true };      // (look one: two fillets in the band's face were not seen at all. The gold is the top's own RIM now: the band's upper lip, 8 mm in over the top and 6.5 mm down its face, 0.15 mm proud: it lies in the desk lamp's light)
    S.add(sweep(tl, [{ o: 0.00015, y: T - 0.0065, e: 0 }, { o: 0.00015, y: T - 0.001, e: 0 }, ...arcP(-0.0016, T - 0.001, 0.00175, 0, 90, q.fil + 1, 0).slice(1), { o: -0.0100, y: T + 0.00075, e: 0 }, { o: -0.0104, y: T + 0.0004, e: 0 }]), gold);
    S.add(sweep(tl, [{ o: 0.00005, y: T - 0.0243, e: 0 }, { o: 0.0002, y: T - 0.0239, e: 0 }, { o: 0.0002, y: T - 0.0233, e: 0 }, { o: 0.00005, y: T - 0.0229, e: 0 }]), gold); }
  B.top.add(capOf(rrLoop(W - 0.021, D - 0.021, 0.0195, { seg: q.corner, inset: 0 }), T, 1), { rough: FUT ? 0.27 : 0.4, noAO: true });      // v11 owner27 deskfuture:
  P(capOf(rrLoop(W - 0.024, D - 0.024, 0.018, { seg: q.corner, inset: 0 }), T - SLAB, -1, 0.03), { color: FUT ? FCOL.under : COL.under, rough: 0.6 });
  // frame under the top: back panel with pressed ribs, side and front rails, centre drawer
  const yT = T - SLAB;
  box(-0.527, PED.x0, 0.30, yT, -0.287, -0.272, { r: 0.003, mid: 3, big: 1 });
  if (!FUT) /* v11 owner27 deskfuture */ for (const y of [0.385, 0.47, 0.555]) box(-0.49, 0.18, y - 0.008, y + 0.008, -0.2905, -0.284, { r: 0.0031, inset: 0 }, { edge: 0.75 });
  box(-0.527, -0.509, 0.631, yT, -0.272, 0.287, { r: 0.003 });
  box(-0.509, PED.x0, 0.631, yT, 0.270, 0.287, { r: 0.003 });
  if (!FUT) /* v11 owner27 deskfuture */ box(-0.462, 0.168, 0.640, 0.700, 0.2868, 0.2985, { r: 0.0045, rv: 0.0045, mid: 2, big: 1 });
  if (!FUT) /* v11 owner27 deskfuture */ box(-0.47, 0.176, 0.634, 0.704, 0.2845, 0.2872, { r: 0.001, inset: 0 }, { color: COL.black, kind: 1, rough: 0.9, noAO: true });
  // left legs: tapered folded-steel, chrome ferrules, glides; a low stretcher between them
  const leg = (x, z, y0, y1, w0, w1) => {
    P(sweep(rrLoop(w1, w1, 0.006, { seg: q.fil + 1, inset: 0, e: 0.9 }), [{ o: -(w1 - w0) / 2, y: y0, e: 0.5 }, { o: -(w1 - w0) / 4, y: (y0 + y1) / 2, e: 0.1 }, { o: 0, y: y1, e: 0.3 }], { capStart: -1, capInset: 0 }), { at: [x, 0, z] });
    metal(sweep(rrLoop(w0 + 0.0014, w0 + 0.0014, 0.0064, { seg: q.fil + 1, inset: 0 }), [{ o: -0.004, y: 0.015 }, { o: -0.0008, y: 0.0165 }, { o: 0, y: 0.020 }, { o: 0, y: y0 + 0.012 }, { o: -0.0012, y: y0 + 0.0135 }], { capStart: -1, capInset: 0 }), { at: [x, 0, z], rough: 0.2, ...(FUT ? { color: FCOL.rod, rough: 0.3 } : {}) /* v11 owner27 deskfuture */ });
    S.add(lathe([[0.0125, 0], [0.014, 0.002], [0.014, 0.006], [0.006, 0.0085], [0.0045, 0.016]], q.lathe >> 1, { capStart: -1 }), { at: [x, 0, z], color: COL.rubber, kind: 1, rough: 0.6 });
  };
  for (const z of [-0.262, 0.262]) leg(-0.503, z, 0.075, 0.631, 0.029, 0.044);
  box(-0.512, -0.494, 0.128, 0.150, -0.25, 0.25, { r: 0.003, mid: 1 });
  // pedestal: body, three overlay drawer fronts with shadow gaps, bow pulls, a label holder, a lock, four short legs
  const pw = PED.x1 - PED.x0, pcx = (PED.x0 + PED.x1) / 2, pcz = (PED.z0 + PED.z1) / 2;
  P(rbox(pw, yT - PED.y0, PED.z1 - PED.z0, { r: 0.003, rv: 0.014, fs: q.fil, cs: q.corner >> 1 || 1, noTop: true, mid: C ? 0 : 1 }), { at: [pcx, (PED.y0 + yT) / 2, pcz] });
  box(PED.x0 + 0.006, PED.x1 - 0.006, PED.y0 + 0.004, yT - 0.003, PED.z1 - 0.001, PED.z1 + 0.002, { r: 0.001, inset: 0 }, { color: COL.black, kind: 1, rough: 0.9, noAO: true });
  const pull = (x, y, z, half = 0.047) => {
    metal(tube(spline([[-half, 0, 0], [-half, 0, 0.011], [-half + 0.009, 0, 0.0205], [0, 0, 0.0225], [half - 0.009, 0, 0.0205], [half, 0, 0.011], [half, 0, 0]]), 0.0037, { radial: C ? 4 : Math.max(6, q.rad - 4), seg: C ? 8 : 32, caps: !C }), { at: [x, y, z], uv: 'keep' });
    if (!C) for (const s of [-1, 1]) metal(lathe([[0.0085, 0], [0.0085, 0.0018], [0.006, 0.0032]], q.lathe >> 1, { capEnd: 1 }), { at: [x + s * half, y, z], rot: [PI / 2, 0, 0], rough: 0.2 });
  };
  const fronts = [[0.566, 0.698], [0.428, 0.560], [0.128, 0.422]];
  for (const [y0, y1] of fronts) { if (FUT) { box(PED.x0 + 0.005, PED.x1 - 0.005, y0, y1, PED.z1, PED.z1 + 0.006, { r: 0.0011, rv: 0.0011, mid: 1, big: 1 }); continue; }      // v11 owner27 deskfuture: (flush fronts on their shadow gaps)
    box(PED.x0 + 0.007, PED.x1 - 0.007, y0, y1, PED.z1, PED.z1 + 0.017, { r: 0.0045, rv: 0.0045, mid: 1, big: 1 }); pull(pcx, y1 - Math.min(0.066, (y1 - y0) / 2), PED.z1 + 0.017); }
  if (!FUT) /* v11 owner27 deskfuture */ pull(-0.147, 0.668, 0.2985, 0.036);
  const lock = (x, y, z) => { metal(lathe([[0.0098, 0], [0.0098, 0.0022], [0.0082, 0.0036]], q.lathe >> 1, { capEnd: 1 }), { at: [x, y, z], rot: [PI / 2, 0, 0], rough: 0.22, color: COL.nickel });
    if (!C) S.add(rbox(0.0016, 0.008, 0.001, { r: 0.0003, inset: 0, fs: 1 }), { at: [x, y, z + 0.0037], color: COL.black, kind: 1, rough: 0.8, noAO: true }); };
  if (!FUT) /* v11 owner27 deskfuture */ { lock(0.09, 0.672, 0.2985); lock(PED.x1 - 0.04, 0.672, PED.z1 + 0.017); }
  // label holder on the file drawer: stamped frame with a card
  if (!FUT) /* v11 owner27 deskfuture */ { const lx = pcx, ly = 0.392, lz = PED.z1 + 0.017;
    S.add(rbox(0.062, 0.027, 0.0012, { r: 0.0004, inset: 0, fs: 1 }), { at: [lx, ly, lz + 0.0006], color: COL.card, kind: 1, rough: 0.85, noAO: true });
    if (!C) for (const [dx, dy, w, h] of [[0, 0.0145, 0.07, 0.004], [0, -0.0145, 0.07, 0.004], [-0.033, 0, 0.004, 0.029], [0.033, 0, 0.004, 0.029]]) metal(rbox(w, h, 0.0026, { r: 0.0008, inset: 0, fs: 1 }), { at: [lx + dx, ly + dy, lz + 0.0013], rough: 0.3, color: COL.nickel }); }
  // v11 owner21 deskrich: the desk's inventory tag, riveted to the top drawer's front: an aluminium strip with its number embossed and blacked (its face is a
  //   bucket of its own, uv 0..1; the hero desk draws the number: createDeskSet hero)
  if (!C && B.tag && !FUT /* v11 owner27 deskfuture */) { const tx = PED.x0 + 0.046, ty = 0.679, tz = PED.z1 + 0.017;
    metal(rbox(0.052, 0.0011, 0.018, { r: 0.0003, rv: 0.002, inset: 0, fs: 1, cs: 2 }), { at: [tx, ty, tz + 0.00055], rot: [PI / 2, 0, 0], rough: 0.34, color: COL.alu });
    for (const s of [-1, 1]) metal(lathe([[0.0016, 0], [0.0014, 0.0004], [0.0008, 0.0007], [0, 0.0008]], 8), { at: [tx + s * 0.0225, ty, tz + 0.0011], rot: [PI / 2, 0, 0], rough: 0.3, color: COL.steel });
    const m = mk(), id = [[-0.0195, -0.0075, 0, 0], [0.0195, -0.0075, 1, 0], [0.0195, 0.0075, 1, 1], [-0.0195, 0.0075, 0, 1]].map(([x, y, u, v]) => vtx(m, tx + x, ty + y, tz + 0.00118, 0, 0, 1, 0, u, v));
    quad(m, id[0], id[1], id[2], id[3]); B.tag.add(m, { uv: 'keep', rough: 0.36, noAO: true }); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = pcx + sx * (pw / 2 - 0.03), z = pcz + sz * ((PED.z1 - PED.z0) / 2 - 0.035);
    P(sweep(rrLoop(0.036, 0.036, 0.005, { seg: q.fil + 1, inset: 0, e: 1 }), [{ o: -0.005, y: 0.018, e: 0.9 }, { o: 0, y: PED.y0 + 0.004, e: 0.5 }], { capStart: -1, capInset: 0 }), { at: [x, 0, z] });
    S.add(lathe([[0.0115, 0], [0.013, 0.002], [0.013, 0.006], [0.006, 0.0085], [0.0045, 0.019]], q.lathe >> 1, { capStart: -1 }), { at: [x, 0, z], color: COL.rubber, kind: 1, rough: 0.6 }); }
  // screws on the back panel, the stand of the number plate, the cable grommet
  if (!C && !FUT /* v11 owner27 deskfuture */) for (const [x, y] of [[-0.50, 0.33], [-0.50, 0.675], [0.19, 0.33], [0.19, 0.675]]) metal(lathe([[0.0048, 0], [0.0042, 0.0012], [0.0022, 0.0021], [0.0, 0.0023]], q.lathe >> 2 || 6), { at: [x, y, -0.287], rot: [-PI / 2, 0, 0], rough: 0.3, color: COL.steel });
  const pm = new THREE.Matrix4().makeRotationX(PLATE_TILT).setPosition(DESKTOP.plate[0], T + 0.0265 * Math.sin(PLATE_TILT) + 0.0012, DESKTOP.plate[2]);
  P(rbox(0.106, 0.0022, 0.053, { r: 0.0009, rv: 0.004, inset: 0, fs: 1, cs: 2 }), { mat: pm, noAO: true, edge: 0.8 });
  P(rbox(0.07, 0.053 * Math.sin(PLATE_TILT), 0.002, { r: 0.0008, inset: 0, fs: 1 }), { at: [DESKTOP.plate[0], T + 0.0265 * Math.sin(PLATE_TILT), DESKTOP.plate[2] - 0.0258 * Math.cos(PLATE_TILT)], noAO: true });
  if (!C) for (const s of [-1, 1]) metal(lathe([[0.0034, 0], [0.003, 0.0009], [0.0015, 0.0015], [0, 0.0016]], 8), { mat: pm.clone().multiply(new THREE.Matrix4().makeTranslation(s * 0.0425, 0.0027, 0)), rough: 0.3, color: COL.steel });
  {      // plate face: its own bucket, uv 0..1, a little domed
    const m = mk(), nx = C ? 2 : 8, nz = C ? 1 : 4, pw2 = 0.097, ph = 0.043, id = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / nz, a = 2 * u - 1, b = 2 * v - 1;
      id.push(vtx(m, (u - 0.5) * pw2, 0.0011 + 0.0007 * (1 - a * a * a * a) * (1 - b * b * b * b), (0.5 - v) * ph, a * a * a * 0.05, 1, -b * b * b * 0.07, 0, u, v)); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) quad(m, id[j * (nx + 1) + i], id[j * (nx + 1) + i + 1], id[(j + 1) * (nx + 1) + i + 1], id[(j + 1) * (nx + 1) + i]);
    B.plate.add(m, { mat: pm, uv: 'keep', rough: 0.2, noAO: true }); }
  {      // stencilled unit number on the back panel, between the top rib and the top: read from the telescreen side, so u runs towards -X
    const m = mk(), cx = -0.156, cy = 0.633, hw = 0.15, hh = 0.052, z = -0.2874, id = [[hw, -hh, 0, 0], [-hw, -hh, 1, 0], [-hw, hh, 1, 1], [hw, hh, 0, 1]].map(([x, y, u, v]) => vtx(m, cx + x, cy + y, z, 0, 0, -1, 0, u, v));
    quad(m, id[0], id[1], id[2], id[3]); B.stencil.add(m, { uv: 'keep', rough: 0.8, noAO: true }); }
  if (FUT) return;      // v11 owner27 deskfuture: (no grommet: nothing on this desk has a lead)
  S.add(lathe([[0.0315, 0], ...arcP(0.030, 0.0013, 0.0015, 0, 90, 2).map(p => [p.o, p.y]), [0.0215, 0.0028], [0.0188, 0.0016], [0.0185, 0.0005]], q.lathe, {}), { at: [GROMMET[0], T, GROMMET[1]], color: COL.bakelite, kind: 1, rough: 0.28, noAO: true });
  S.add(capOf(circLoop(q.lathe).map(l => ({ ...l, x: l.nx * 0.0186, z: l.nz * 0.0186 })), 0.0006, 1), { at: [GROMMET[0], T, GROMMET[1]], color: [0.002, 0.002, 0.002], kind: 1, rough: 1, noAO: true });
}

function buildChair(B, q) {       // chair-local: origin on the floor under the seat centre, +Z = behind the sitter
  const S = B.solid, F = FUT ? FCOL.chair : COL.frame /* v11 owner27 deskfuture */, sy = DESK.seatHeight, rad = Math.max(6, q.rad - 2), sg = n => Math.max(3, Math.round(n * q.tube));
  const fr = (m, o) => S.add(m, { color: F, rough: 0.4, kind: 0, uv: 'keep', edge: 0, ...o });
  const T1 = (pts, r, n = 10) => fr(tube(pts.length > 2 ? spline(pts) : line(pts[0], pts[1]), r, { radial: rad, seg: pts.length > 2 ? sg(n * 3) : 1, e: 0.55 }), { edge: 1 });
  /* v11 owner27 deskfuture6: THE SEAT OF THIS HALL. The seat's pan and cushion and the back's pad and shell are the old ones to the micrometre (bodies sit on them); what carries them is new: no four tube legs,
     rails and rubber feet, but two flat blades, each one piece: a runner on the floor, a post at the back, a rail under the seat and the back's upright (a cantilever: nothing stands
     before the sitter's legs), and one bar across between the runners at the back. */
  if (FUT) { const bl = (w, h, d, at, rx = 0) => fr(rbox(w, h, d, { r: 0.0015, rv: 0.0015, fs: q.fil > 1 ? 2 : 1, inset: 0 }), { mat: new THREE.Matrix4().makeRotationX(rx).setPosition(at[0], at[1], at[2]), uv: 'box', edge: 0.4 });
    for (const s of [-1, 1]) { bl(0.028, 0.010, 0.385, [s * 0.166, 0.0055, 0.012]); bl(0.028, sy - 0.062, 0.011, [s * 0.166, (sy - 0.052) / 2 + 0.005, 0.199]); bl(0.028, 0.010, 0.345, [s * 0.166, sy - 0.057, 0.030]);
      bl(0.028, 0.385, 0.011, [s * 0.156, sy + 0.135, 0.2135], 0.17); }
    bl(0.304, 0.010, 0.028, [0, 0.0055, 0.190]); bl(0.290, 0.010, 0.026, [0, sy - 0.057, 0.190]); }
  else {
  for (const s of [-1, 1]) {
    T1([[s * 0.176, 0.014, -0.168], [s * 0.160, sy - 0.062, -0.150]], 0.0105);
    T1([[s * 0.186, 0.014, 0.196], [s * 0.172, 0.24, 0.174], [s * 0.160, sy - 0.05, 0.158], [s * 0.156, sy + 0.10, 0.176], [s * 0.150, sy + 0.235, 0.205], [s * 0.147, sy + 0.335, 0.224]], 0.0105, 10);
    T1([[s * 0.160, sy - 0.066, -0.150], [s * 0.160, sy - 0.066, 0.158]], 0.009);
    T1([[s * 0.1755, 0.165, -0.167], [s * 0.1775, 0.165, 0.181]], 0.008);
    for (const [x, z] of [[s * 0.176, -0.168], [s * 0.186, 0.196]]) S.add(lathe([[0.0118, 0], [0.0132, 0.002], [0.0132, 0.02], [0.0118, 0.022]], q.lathe >> 1, { capStart: -1 }), { at: [x, 0, z], color: COL.rubber, kind: 1, rough: 0.65 });
  }
  T1([[-0.160, sy - 0.066, -0.150], [0.160, sy - 0.066, -0.150]], 0.009); T1([[-0.160, sy - 0.066, 0.158], [0.160, sy - 0.066, 0.158]], 0.009);
  T1([[-0.1758, 0.20, -0.166], [0.1758, 0.20, -0.166]], 0.008); T1([[-0.1775, 0.165, 0.181], [0.1775, 0.165, 0.181]], 0.008);
  }
  // seat: steel pan, vinyl cushion with a piped seam, a slight dish where it has been sat on
  const sl = (w, d, r) => rrLoop(w, d, r, { seg: q.corner, inset: q.crowd ? 0 : 0.03, e: 0.5, mid: q.fil > 1 ? 2 : 0 });
  fr(sweep(sl(0.385, 0.365, 0.05), [...arcP(-0.004, sy - 0.052, 0.004, -90, 0, q.fil, 1), { o: 0, y: sy - 0.036, e: 1 }], { capStart: -1, capInset: 0.03 }), { uv: 'box', edge: 1 });
  const cush = [{ o: -0.005, y: sy - 0.037, e: 0.2 }, { o: 0.001, y: sy - 0.034, e: 0.6 }, { o: 0.006, y: sy - 0.026, e: 0.3 }, { o: 0.0065, y: sy - 0.017, e: 0.5 }, ...arcP(0.0065 - 0.016, sy - 0.016, 0.016, 0, 90, q.fil + 1, 1)];
  B.vinyl.add(sweep(sl(0.40, 0.38, 0.062), cush, { capEnd: 1, capInset: 0.044, capDish: -0.004 }), { rough: 0.42 });
  if (!q.crowd) B.vinyl.add(sweep(sl(0.40, 0.38, 0.062), arcP(0.0055, sy - 0.0305, 0.0028, -150, 120, q.fil + 2, 1)), { rough: 0.4 });
  // backrest: a curved vinyl pad in a steel shell, leaning back
  const bend = (v, n) => { const R = 0.45, a = v.x / R, c = Math.cos(a), s = Math.sin(a), z = v.z; v.x = (R + z) * s; v.z = (R + z) * c - R; const nx = n.x * c + n.z * s; n.z = -n.x * s + n.z * c; n.x = nx; };
  const bm = new THREE.Matrix4().makeRotationX(0.17).setPosition(0, sy + 0.268, 0.214);
  B.vinyl.add(rbox(0.33, 0.125, 0.030, { r: 0.013, rv: 0.013, fs: q.fil + 1, mid: q.fil > 1 ? 6 : 2, inset: 0.02 }), { mat: bm, def: bend, rough: 0.42 });
  fr(rbox(0.336, 0.131, 0.012, { r: 0.004, rv: 0.004, fs: q.fil, mid: q.fil > 1 ? 6 : 2, inset: 0.02 }), { mat: bm.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.012)), def: bend, uv: 'box', edge: 1 });
}


// v11 owner27 deskfuture: the lamp of the city: a line of light. A flat foot, a thin rod in one arc, a slim bar across the beam (b: level, square to the beam) with
//   a lit strip sunk between two cheeks on the face that looks along the beam: it is seen from where the old shade's mouth was seen, and from nowhere else. The bulb's
//   place (LAMP_GEO.bulb, where the SpotLight is) is the middle of the bar's mouth; nothing stands in the beam. Glow kinds: 3 = the strip (GLOW.emissive).
const LAMP_LOUVRE = { n: 8, pitch: 0.020, h: 0.006, lean: 0.005 };      /* v11 owner27 deskfuture6: */
const LAMP_BAR = 0.085;      // half the bar's length
function lampBarAxis() { return V().crossVectors(LAMP_GEO.d, V(0, 1, 0)).normalize(); }
function buildLampFuture(B, q) {
  const S = B.solid, L = LAMP_GEO, n = q.lathe, b = lampBarAxis(), t = V().crossVectors(b, L.d).normalize(), hb = new THREE.Matrix4().makeBasis(b, L.d, t).setPosition(L.bulb);
  const at = (x, y, z) => hb.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)), o = { color: FCOL.lamp, rough: 0.32, kind: 0, noAO: true }, fs = q.crowd ? 1 : 2, HL = LAMP_BAR;
  S.add(lathe([[0.050, 0.0004, 1], [0.0535, 0.0012, 1], [0.0535, 0.0046, 1], [0.0525, 0.0056, 0.6], [0.0085, 0.0062, 0], [0.0062, 0.011, 0]], n, { capStart: -1 }), { ...o, ao: 0.4 /* v11 owner27 deskfuture3 */ });
  const s1 = L.bulb.clone().addScaledVector(L.d, -0.0145), curve = new THREE.CubicBezierCurve3(V(0, 0.009, 0), V(0, 0.40, 0), s1.clone().addScaledVector(L.d, -0.15), s1);
  S.add(tube(curve, 0.0040, { radial: q.crowd ? 5 : q.rad, seg: q.crowd ? 16 : 80, caps: false }), { uv: 'keep', color: [0.010, 0.011, 0.013], rough: 0.95, kind: 1, noAO: true, ao: 0.1 });      // v11 owner27 deskfuture3: THE PALE ARC'S CAUSE: not the rod's colour (0.04 -> 0.01 changed nothing) but the hall's ambient and its mirror image in the surface (image-based light, both diffuse and the 4 % every surface mirrors at a glance), which the lamp took whole: its parts are built `noAO`, so nothing shaded it. The rod now carries an occlusion of 0.1 (ambient x 0.1, mirror x 0.01), its foot 0.4.      // v11 owner27 deskfuture2: (in the high wides the rods were pale arcs under the hall's light: near black, matt)      // (look one: as bright metal the rod was a white hair-line across bodies: it is the lamp's own dark satin)
  S.add(rbox(2 * HL, 0.0085, 0.058 /* v11 owner27 deskfuture3: (0.022: from before the desk the bar was seen end on, a rod with nothing on it: the head is a leaf 58 mm deep now, the lit line down its middle) */, { r: 0.0012, rv: 0.0012, fs, inset: 0 }), { mat: at(0, -0.00975, 0), ...o });                                          // the bar: 14 to 5.5 mm behind its mouth
  for (const s of [-1, 1]) S.add(rbox(2 * HL, 0.0057, 0.0035, { r: 0.0008, fs: 1, inset: 0 }), { mat: at(0, -0.00285, s * 0.00925), ...o });                 // the two cheeks
  for (const s of [-1, 1]) S.add(rbox(0.003, 0.0057, 0.016, { r: 0.0008, fs: 1, inset: 0 }), { mat: at(s * (HL - 0.0015), -0.00285, 0), ...o });
  /* v11 owner27 deskfuture6: THE LOUVRE (the owner's sorest law: no lamp by a head). The lit strip was seen from before the desk too: a neighbour's bar stood bright beside a face (x_ten_twirl). Eight thin fins
     stand across the strip, 20 mm apart, 6 mm high, each leaning 5 mm TOWARDS THE SITTER: a lens before the desk looks along the bar against the lean and meets fin after fin (nothing of the
     strip at the angles such a lens has); from the sitter's side and from over the sheet the strip is seen between them. The light itself (the SpotLight, the pool) is not touched. */
  for (let i = 0; i < LAMP_LOUVRE.n; i++) S.add(rbox(0.0006, Math.hypot(LAMP_LOUVRE.h, LAMP_LOUVRE.lean) + 0.0004, 0.0150, { r: 0.0002, fs: 1, inset: 0 }), { mat: at(-HL + 0.010 + i * LAMP_LOUVRE.pitch + LAMP_LOUVRE.lean / 2, -0.0052 + LAMP_LOUVRE.h / 2, 0).multiply(new THREE.Matrix4().makeRotationZ(-Math.atan2(LAMP_LOUVRE.lean, LAMP_LOUVRE.h))), color: [0.012, 0.013, 0.015], rough: 0.6, kind: 1, noAO: true });
  { const m = mk(), id = [[-HL + 0.003, -0.0075], [HL - 0.003, -0.0075], [HL - 0.003, 0.0075], [-HL + 0.003, 0.0075]].map(([x, z]) => vtx(m, x, -0.0052, z, 0, 1, 0)); quad(m, id[0], id[1], id[2], id[3]); B.glow.add(m, { mat: hb, color: COL.white, kind: 3, noAO: true }); }
  { const m = mk(), id = [[-HL, -0.011], [HL, -0.011], [HL, 0.011], [-HL, 0.011]].map(([x, z]) => vtx(m, x, 0, z, 0, 1, 0)); quad(m, id[0], id[1], id[2], id[3]); B.cap.add(m, { mat: hb, noAO: true }); }      // the depth-only lid over the mouth
}
function buildLamp(B, q) {        // lamp-local: origin = centre of the base on the desktop
  if (FUT) return buildLampFuture(B, q);      // v11 owner27 deskfuture:
  const S = B.solid, L = LAMP_GEO, n = q.lathe, nh = q.crowd ? 20 : n, hm = new THREE.Matrix4().compose(L.s0, L.q, V(1, 1, 1));      // nh: segments round the head, which is seen close and from the front
  // weighted base with a toggle switch, stem collar
  S.add(lathe([[0.062, 0.0006, 1], [0.0695, 0.003, 1], [0.0705, 0.007, 1], [0.0695, 0.012, 0.6], [0.064, 0.0175, 0.2], [0.050, 0.0245, 0], [0.034, 0.030, 0], [0.022, 0.0345, 0], [0.0155, 0.042, 0], [0.0128, 0.056, 0.2]], n, { capStart: -1 }), { color: COL.lampBase, rough: 0.5, kind: 0, noAO: true });
  S.add(lathe([[0.0128, 0.056], [0.0112, 0.058], [0.0112, 0.069], [0.0122, 0.0705], [0.0122, 0.0745], [0.0085, 0.077]], n >> 1), { color: COL.chrome, rough: 0.16, kind: 2, noAO: true });
  if (!q.crowd) S.add(lathe([[0.0048, 0], [0.0048, 0.006], [0.0024, 0.0075], [0.0019, 0.016], [0.0034, 0.020], [0.0034, 0.0225], [0, 0.0245]], n >> 2 || 6), { mat: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.45, 0, -0.25)).setPosition(0.022, 0.0305, 0.038), color: COL.chrome, rough: 0.14, kind: 2, noAO: true });
  // gooseneck: a ribbed flexible tube from the stem to the socket
  const curve = new THREE.CubicBezierCurve3(V(0, 0.0745, 0), V(0, 0.33, 0), L.s0.clone().addScaledVector(L.d, -0.15), L.s0.clone().addScaledVector(L.d, -0.006));
  S.add(tube(curve, 0.0061, { radial: q.rad, seg: q.crowd ? 18 : 96, caps: false }), { uv: 'keep', color: COL.nickel, rough: 0.2, kind: 3, noAO: true });
  // head: socket shell with a turn switch, enamel shade (dark outside, rolled rim), white inside, vent holes, tubular bulb
  S.add(lathe([[0.0075, -0.020], [0.0092, -0.018], [0.0092, -0.007], [0.0135, -0.003], [0.0166, 0.003], [0.0166, 0.012], [0.0176, 0.0135], [0.0166, 0.015], [0.0166, 0.031], [0.0205, 0.035]], n >> 1, { capStart: -1 }), { mat: hm, color: COL.nickel, rough: 0.24, kind: 2, noAO: true });
  const kd = V().crossVectors(L.d, V(0, 0, 1)).normalize();
  if (!q.crowd) S.add(lathe([[0.0024, 0], [0.0024, 0.011], [0.0058, 0.0115], [0.0062, 0.0135], [0.0062, 0.019], [0.0045, 0.0215], [0, 0.022]], n >> 2 || 6), { mat: new THREE.Matrix4().compose(L.s0.clone().addScaledVector(L.d, 0.022).addScaledVector(kd, 0.0155), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), kd), V(1, 1, 1)), color: COL.bakelite, kind: 1, rough: 0.3, noAO: true });
  const rim = 0.0478, sr = 0.163, rb = 0.0021, ext = [[0.0200, 0.031, 0.3], [0.0218, 0.036, 0.5], [0.0235, 0.043, 0.1], [0.0290, 0.060, 0], [0.0352, 0.085, 0], [0.0408, 0.112, 0], [0.0452, 0.140, 0.2], [rim, sr - 0.004, 0.8]];
  S.add(lathe([...ext, ...arcP(rim, sr, rb, 0, 90, q.fil + 1, 1)], nh), { mat: hm, color: COL.lamp, rough: 0.17, kind: 0, noAO: true });
  B.glow.add(lathe([...arcP(rim, sr, rb, 90, 180, q.fil + 1, 0), [rim - rb - 0.0004, sr - 0.004], [0.0440, 0.140], [0.0396, 0.112], [0.0340, 0.085], [0.0278, 0.060], [0.0222, 0.043], [0.0205, 0.036], [0.017, 0.035]], nh), { mat: hm, color: COL.white, rough: 0.3, kind: 1, noAO: true });
  // v11 owner21 deskrich: the shade is riveted to its neck: six domed heads round it, and a rolled bead under them (body only: nothing of the light is touched)
  if (!q.crowd) { for (let i = 0; i < 6; i++) S.add(lathe([[0.0017, 0], [0.00155, 0.00035], [0.001, 0.00062], [0, 0.00072]], 8), { mat: hm.clone().multiply(new THREE.Matrix4().makeRotationY((i + 0.5) / 6 * 2 * PI)).multiply(new THREE.Matrix4().makeRotationZ(-PI / 2 - 0.243).setPosition(0.03135, 0.070, 0)), color: COL.nickel, rough: 0.22, kind: 2, noAO: true });
    S.add(lathe([[0.0292, 0.0612], [0.0299, 0.0618], [0.0301, 0.0628], [0.0298, 0.0638]], nh), { mat: hm, color: COL.lamp, rough: 0.17, kind: 0, noAO: true }); }
  B.cap.add(lathe([[rim - rb * 0.5, sr - 0.0006], [0, sr - 0.0006]], nh), { mat: hm, noAO: true });      // depth-only lid over the mouth, see materials()
  for (let i = 0; i < 8 && q.fil > 1; i++) { const a = i / 8 * 2 * PI, rr = 0.0263, hole = lathe([[0.0027, 0.0003], [0, 0.0003]], 8);
    B.glow.add(hole, { mat: hm.clone().multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeRotationZ(-PI / 2 - 0.31).setPosition(rr, 0.051, 0)), color: COL.white, kind: 2, noAO: true }); }
  B.glow.add(lathe([[0.0098, 0.036], [0.0125, 0.047], [0.0125, 0.118], ...arcP(0, 0.118, 0.0125, 0, 90, Math.max(3, q.fil + 2), 0).slice(1).map(p => [p.o, p.y])], Math.max(8, n >> 1)), { mat: hm, color: COL.glass, rough: 0.35, kind: 0, noAO: true });
  // cord from the base to the grommet
  const gx = GROMMET[0] - DESKTOP.lamp[0], gz = GROMMET[1] - DESKTOP.lamp[2];
  S.add(tube(spline([[-0.012, 0.0045, -0.062], [-0.004, 0.0032, -0.092], [0.05, 0.003, -0.112], [gx - 0.03, 0.0035, gz - 0.016], [gx - 0.004, 0.003, gz - 0.002], [gx + 0.001, -0.008, gz]]), 0.0029, { radial: q.crowd ? 4 : 7, seg: q.crowd ? 8 : 44, caps: !q.crowd }), { uv: 'keep', color: COL.cord, kind: 1, rough: 0.85, noAO: true });
}

function buildPen(B, q) {         // tip at the origin, barrel along +Y, 140 mm
  if (q.crowd) { const o = { noAO: true }; B.solid.add(lathe([[0, 0], [0.0032, 0.016]], 6), { color: COL.chrome, rough: 0.2, kind: 2, ...o }); B.solid.add(lathe([[0.0034, 0.016], [0.0043, 0.03], [0.0043, 0.136], [0, 0.14]], 6), { color: COL.bakelite, rough: 0.15, kind: 1, ...o }); return; }
  const S = B.solid, n = Math.max(8, q.lathe >> 1), st = { color: COL.chrome, rough: 0.16, kind: 2, noAO: true }, bk = FUT ? { color: [0.105, 0.110, 0.120], rough: 0.3, kind: 2, noAO: true } /* v11 owner27 deskfuture6: the pen of this hall is turned from dark metal (was glossy bakelite); its body is the old one to the micrometre */ : { color: COL.bakelite, rough: 0.11, kind: 1, noAO: true };
  S.add(lathe([[0, 0], [0.00045, 0.0004], [0.0012, 0.003], [0.0031, 0.0155], [0.0034, 0.0166]], n), st);
  // v11 owner21 deskrich: the grip is turned with five rounded grooves (0.08 mm deep: the barrel's own radius everywhere else, so a finger lies where it lay),
  //   and the barrel carries two gilt bands, 0.05 mm proud, either side of the maker's place
  { const grip = [[0.0034, 0.0166], [0.0041, 0.0195]]; for (let i = 0; i < 5; i++) { const y = 0.0225 + i * 0.0036, R = yy => 0.0041 + 0.0002 * (yy - 0.0195) / 0.0255; for (let j = 0; j <= 6; j++) grip.push([R(y + j * 0.0003) - 0.00008 * Math.sin(j / 6 * PI), y + j * 0.0003]); }      // (round two: nine sharp grooves sparkled out of focus)
    grip.push([0.0043, 0.045]); S.add(lathe(grip, n), { ...bk, rough: 0.3 }); S.add(lathe([[0.0043, 0.045], [0.0043, 0.1115]], n), bk);
    for (const y of [0.0478, 0.1068]) S.add(lathe([[0.0043, y], [0.00435, y + 0.00012], [0.00435, y + 0.00098], [0.0043, y + 0.0011]], n), { color: FUT ? [0.90, 0.63, 0.26] : [0.78, 0.56, 0.24] /* v11 owner27 deskfuture6: (the hall's gold) */, rough: FUT ? 0.16 : 0.2, kind: 2, noAO: true }); }
  S.add(lathe([[0.0043, 0.1115], [0.0046, 0.1123], [0.0046, 0.1167], [0.0043, 0.1175]], n), st);
  S.add(lathe([[0.0043, 0.1175], [0.0041, 0.134], ...arcP(0, 0.1358, 0.0041, 0, 90, 3, 0).slice(1).map(p => [p.o, p.y])], n), bk);
  S.add(rbox(0.0009, 0.041, 0.0024, { r: 0.0004, inset: 0, fs: 1 }), { at: [0.0043 + 0.0011, 0.0965, 0], ...st });
  S.add(rbox(0.002, 0.003, 0.0024, { r: 0.0004, inset: 0, fs: 1 }), { at: [0.0043 + 0.0004, 0.1155, 0], ...st });
  S.add(lathe([[0, -0.0013], [0.0009, -0.0009], [0.0013, 0], [0.0009, 0.0009], [0, 0.0013]], 8), { at: [0.0043 + 0.0009, 0.0765, 0], ...st });
}

/** A point of the sheet: flat coordinates (x right, z towards the reader, metres from the centre) -> position with the curled corner and the slight waviness. */
function paperSurf(x, z, sd = 0) {
  const [pw, ph] = PAPER_SIZE, dx = 0.78, dz = 0.626, fold = 0.019 + 0.010 * hash01(sd, 5), R = 0.058 + 0.03 * hash01(sd, 6);
  const s = (x - pw / 2) * dx + (z - ph / 2) * dz + fold; let px = x, pz = z, py = 0.00028;
  if (s > 0) { const a = s / R, ds = R * Math.sin(a) - s; px += dx * ds; pz += dz * ds; py += R * (1 - Math.cos(a)); }
  const s2 = -(x + pw / 2) * 0.6 - (z + ph / 2) * 0.8 + 0.03; if (s2 > 0) py += s2 * s2 * 1.6;
  py += 0.00035 * (0.5 + 0.5 * Math.sin(x * 37 + sd) * Math.sin(z * 26 + 1.3 * sd)) + 0.0006 * Math.max(0, Math.sin((z / ph + 0.5) * PI)) * (0.3 + 0.7 * hash01(sd, 7));
  return [px, py, pz];
}
function paperGeometry([nx, nz], sd = 0) {
  const [pw, ph] = PAPER_SIZE, P = [], U = [], I = [], S = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / nz; P.push(...paperSurf((u - 0.5) * pw, (v - 0.5) * ph, sd)); U.push(u, 1 - v); S.push(0, 1, 0.9, 0); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aSurf', new THREE.Float32BufferAttribute(S, 4));
  g.setIndex(I); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}

/** A few boxes that lie just inside the desk, chair and lamp: what the crowd puts into shadow maps instead of its 5000 triangles a desk. */
function shadowProxy() {
  const B = [[-0.54, 0.712, -0.30, 0.54, 0.734, 0.30], [0.223, 0.125, -0.279, 0.527, 0.706, 0.295], [-0.52, 0.31, -0.283, 0.22, 0.706, -0.276], [-0.50, 0.64, 0.275, 0.21, 0.706, 0.283],
    [-0.517, 0.02, -0.276, -0.489, 0.706, -0.248], [-0.517, 0.02, 0.248, -0.489, 0.706, 0.276], [-0.19, 0.41, DESK.seatZ - 0.18, 0.19, 0.455, DESK.seatZ + 0.18], [-0.16, 0.67, DESK.seatZ + 0.205, 0.16, 0.79, DESK.seatZ + 0.225],
    [DESKTOP.lamp[0] - 0.06, T + 0.002, DESKTOP.lamp[2] - 0.06, DESKTOP.lamp[0] + 0.06, T + 0.03, DESKTOP.lamp[2] + 0.06], [-0.34, T + 0.295, 0.115, -0.24, T + 0.375, 0.195]];
  const P = [], I = []; B.forEach((b, k) => { for (let i = 0; i < 8; i++) P.push(b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]); const o = k * 8;
    for (const f of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]) I.push(o + f[0], o + f[1], o + f[2], o + f[0], o + f[2], o + f[3]); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}

function buildSet(q) {
  const ao = makeAO(DESK_BOXES), chairAO = makeAO(DESK_BOXES.map(b => [b[0], b[1], b[2] - DESK.seatZ, b[3], b[4], b[5] - DESK.seatZ]));
  const desk = { solid: new Geo(ao), top: new Geo(), plate: new Geo(), stencil: new Geo(), ...(q.crowd ? {} : { tag: new Geo() }) /* v11 owner21 deskrich: the inventory tag's face */ }, chair = { solid: new Geo(chairAO), vinyl: new Geo(chairAO) }, lamp = { solid: new Geo(), glow: new Geo(), cap: new Geo() }, pen = { solid: new Geo() };
  buildDesk(desk, q); buildChair(chair, q); buildLamp(lamp, q); buildPen(pen, q);
  const out = { deskSolid: desk.solid, deskTop: desk.top, plate: desk.plate, stencil: desk.stencil, chairSolid: chair.solid, chairVinyl: chair.vinyl, lampSolid: lamp.solid, lampGlow: lamp.glow, lampCap: lamp.cap, pen: pen.solid }, geo = {}, tris = {};
  if (desk.tag && desk.tag.triangles) out.tag = desk.tag;      // v11 owner21 deskrich
  for (const k in out) { tris[k] = out[k].triangles; geo[k] = out[k].build(); }
  tris.total = Object.values(tris).reduce((a, b) => a + b, 0);
  return { geo, tris };
}

// ---------------------------------------------------------------- generated maps
/** Tiling RGBA noise: R soft blotches, G chip field (equalised: a threshold t leaves a share 1 - t), B scratches, A fine grain. */
function makeWearTex(S, seed) {
  const r = rng(seed), lat = n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const vn = (L, n, x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), i0 = xi % n, i1 = (i0 + 1) % n, j0 = yi % n, j1 = (j0 + 1) % n;
    return (L[j0 * n + i0] * (1 - sx) + L[j0 * n + i1] * sx) * (1 - sy) + (L[j1 * n + i0] * (1 - sx) + L[j1 * n + i1] * sx) * sy; };
  const fbm = (oct, n0) => { const Ls = []; for (let o = 0; o < oct; o++) Ls.push(lat(n0 << o)); return (u, v) => { let s = 0, a = 0.5, t = 0; for (let o = 0; o < oct; o++) { const n = n0 << o; s += a * vn(Ls[o], n, u * n, v * n); t += a; a *= 0.55; } return s / t; }; };
  const fR = fbm(5, 3), fG = fbm(6, 6), fA = fbm(3, 48), WN = 13, pts = []; for (let i = 0; i < WN * WN; i++) pts.push(r(), r(), r());
  const N = S * S, R = new Float32Array(N), G = new Float32Array(N), Bc = new Float32Array(N), A = new Float32Array(N);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, k = y * S + x, wx = u * WN, wy = v * WN, xi = Math.floor(wx), yi = Math.floor(wy); let f1 = 9, id = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const cx = xi + dx, cy = yi + dy, c = ((cy + WN) % WN) * WN + ((cx + WN) % WN), d = Math.hypot(cx + pts[c * 3] - wx, cy + pts[c * 3 + 1] - wy); if (d < f1) { f1 = d; id = pts[c * 3 + 2]; } }
    R[k] = fR(u, v); A[k] = fA(u, v); G[k] = 0.62 * fG(u, v) + 0.38 * Math.max(0, 1 - f1 * (1.1 + 2.2 * id)) * (id > 0.4 ? 1 : 0.35);
  }
  for (let i = 0; i < 150; i++) {       // scratches: thin wrapped lines, mostly short
    let x = r() * S, y = r() * S; const a = r() < 0.6 ? (r() - 0.5) * 0.7 + (r() < 0.5 ? 0 : PI / 2) : r() * PI, len = S * (0.02 + 0.3 * r() * r()), st = 0.25 + 0.75 * r(), cu = (r() - 0.5) * 0.004; let ang = a;
    for (let s = 0; s < len; s++) { ang += cu; x += Math.cos(ang); y += Math.sin(ang); const xi = ((Math.floor(x) % S) + S) % S, yi = ((Math.floor(y) % S) + S) % S, f = y - Math.floor(y);
      Bc[yi * S + xi] = Math.max(Bc[yi * S + xi], st * (1 - f)); Bc[((yi + 1) % S) * S + xi] = Math.max(Bc[((yi + 1) % S) * S + xi], st * f); } }
  const eq = F => { const idx = Array.from({ length: N }, (_, i) => i).sort((a, b) => F[a] - F[b]), o = new Float32Array(N); for (let i = 0; i < N; i++) o[idx[i]] = i / (N - 1); return o; };
  const Re = eq(R), Ge = eq(G), Ae = eq(A), d = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) { d[i * 4] = Re[i] * 255; d[i * 4 + 1] = Ge[i] * 255; d[i * 4 + 2] = Bc[i] * 255; d[i * 4 + 3] = Ae[i] * 255; }
  return dataTex(d, S, S);
}
/** Tiling crack network for the vinyl: R closeness to a cell border (1 on the crack), G a random value per cell, B blotches. */
function makeCrackTex(S, seed) {
  const r = rng(seed), WN = 20, pts = []; for (let i = 0; i < WN * WN; i++) pts.push(0.15 + 0.7 * r(), 0.15 + 0.7 * r(), r());
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = x / S * WN, wy = y / S * WN, xi = Math.floor(wx), yi = Math.floor(wy); let f1 = 9, f2 = 9, id = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const cx = xi + dx, cy = yi + dy, c = ((cy + WN) % WN) * WN + ((cx + WN) % WN), dd = Math.hypot(cx + pts[c * 3] - wx, cy + pts[c * 3 + 1] - wy); if (dd < f1) { f2 = f1; f1 = dd; id = pts[c * 3 + 2]; } else if (dd < f2) f2 = dd; }
    const k = (y * S + x) * 4; d[k] = 255 * clamp(1 - (f2 - f1) / 0.11); d[k + 1] = id * 255; d[k + 2] = 255 * clamp(0.5 + 0.5 * Math.sin(wx * 0.9 + id * 6) * Math.cos(wy * 0.7 + id * 4)); d[k + 3] = 255;
  }
  return dataTex(d, S, S);
}
function dataTex(d, w, h, srgb = false) {
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// v11 uhd: a candidate's own desk is seen close: its plate, its stencil, its blank form and the wear of its top follow the frame
// (the import stands here, by its first use, and not with the others at the top: every builder adds its imports there, and two insertions at one place do not merge)
import { UHD } from '../engine/uhd.js';
// v11 owner21 deskrich: (the stock and the works' marks of a printed form: src/props/paperprint.js)
import { paperStock, printExtras } from './paperprint.js';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function canvasData(...cs) {        // grey canvases -> the channels of one RGBA array
  const w = cs[0].width, h = cs[0].height, d = new Uint8Array(w * h * 4).fill(255);
  cs.forEach((c, k) => { if (!c) return; const s = c.getContext('2d').getImageData(0, 0, w, h).data; for (let i = 0; i < w * h; i++) d[i * 4 + k] = s[i * 4]; });
  return d;
}
/** Paper: R formation and fibres (albedo), G tooth (height), B cloudiness (how much light gets through). Tiles every 60 mm. */
function makeFibreTex(S, seed) {
  const r = rng(seed), A = canvas(S, S), H = canvas(S, S), a = A.getContext('2d'), h = H.getContext('2d');
  const cloud = (g, amp, cell, al) => {      // value noise that wraps: a small random image with its first row and column repeated, drawn enlarged half a cell off
    const n = Math.round(S / cell), m = n + 1, im = g.createImageData(m, m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const k = (y * m + x) * 4, src = ((y % n) * m + (x % n)) * 4;
      const v = (x < n && y < n) ? 128 + (r() - 0.5) * amp : im.data[src]; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; }
    const t = canvas(m, m); t.getContext('2d').putImageData(im, 0, 0); const c = S / n; g.globalAlpha = al; g.imageSmoothingEnabled = true; g.drawImage(t, -c / 2, -c / 2, m * c, m * c); g.globalAlpha = 1; };
  a.fillStyle = '#808080'; a.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
  cloud(a, 46, 64, 0.5); cloud(a, 46, 32, 0.4); cloud(a, 46, 8, 0.3); cloud(h, 150, 2, 0.9); cloud(h, 120, 4, 0.5);
  for (let i = 0; i < 5200; i++) {
    const x = r() * S, y = r() * S, l = 5 + r() * 26, an = r() * 6.283, bend = (r() - 0.5) * 12, dk = r() < 0.5, al = 0.06 + r() * 0.2, lw = 0.6 + r() * 1.1;
    for (const ox of [0, x < 40 ? S : x > S - 40 ? -S : null]) for (const oy of [0, y < 40 ? S : y > S - 40 ? -S : null]) { if (ox === null || oy === null) continue;
      for (const [g, st] of [[a, dk ? `rgba(70,60,45,${al})` : `rgba(235,235,230,${al})`], [h, `rgba(215,215,215,${al * 1.6})`]]) { g.strokeStyle = st; g.lineWidth = lw; g.beginPath(); g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(x + ox + Math.cos(an) * l / 2 - Math.sin(an) * bend, y + oy + Math.sin(an) * l / 2 + Math.cos(an) * bend, x + ox + Math.cos(an) * l, y + oy + Math.sin(an) * l); g.stroke(); } }
  }
  const B = canvas(S, S), b = B.getContext('2d'); b.fillStyle = '#808080'; b.fillRect(0, 0, S, S); cloud(b, 110, 128, 0.6); cloud(b, 110, 32, 0.5);
  return dataTex(canvasData(A, H, B), S, S);
}
/** The life of one desktop, painted once: R albedo (128 = unchanged), G gloss (128 = unchanged, brighter = shinier), B height (128 = level), A dust. v runs with +z (towards the sitter). */
function makeTopWear(Wp, Hp, seed) {
  const r = rng(seed), A = canvas(Wp, Hp), G = canvas(Wp, Hp), H = canvas(Wp, Hp), Dc = canvas(Wp, Hp), a = A.getContext('2d'), g = G.getContext('2d'), h = H.getContext('2d'), d = Dc.getContext('2d');
  const X = x => (x / W + 0.5) * Wp, Z = z => (z / D + 0.5) * Hp, M = m => m / W * Wp, grey = v => `rgb(${v},${v},${v})`;
  for (const c of [a, g, h]) { c.fillStyle = grey(128); c.fillRect(0, 0, Wp, Hp); c.lineCap = 'round'; }
  const blob = (c, x, z, rx, rz, v, al) => { c.save(); c.translate(X(x), Z(z)); c.scale(1, rz / rx); const gr = c.createRadialGradient(0, 0, 0, 0, 0, M(rx)); gr.addColorStop(0, `rgba(${v},${v},${v},${al})`); gr.addColorStop(0.55, `rgba(${v},${v},${v},${al * 0.55})`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = gr; c.fillRect(-M(rx), -M(rx), 2 * M(rx), 2 * M(rx)); c.restore(); };
  // where forearms and the sheet have rubbed for years: paler and duller; where the machine stood: darker, still glossy
  blob(a, -0.27, 0.22, 0.2, 0.13, 190, 0.5); blob(a, 0.33, 0.2, 0.22, 0.15, 196, 0.6); blob(a, 0.03, 0.27, 0.3, 0.07, 185, 0.45);
  blob(g, -0.27, 0.22, 0.2, 0.13, 70, 0.55); blob(g, 0.33, 0.2, 0.22, 0.15, 64, 0.6); blob(g, 0.03, 0.27, 0.3, 0.07, 70, 0.5);
  a.filter = g.filter = `blur(${M(0.006)}px)`; a.fillStyle = 'rgba(96,96,96,0.5)'; a.fillRect(X(-0.2), Z(-0.3), M(0.4), M(0.36)); g.fillStyle = 'rgba(176,176,176,0.5)'; g.fillRect(X(-0.2), Z(-0.3), M(0.4), M(0.36));
  a.fillStyle = 'rgba(100,100,100,0.35)'; a.fillRect(X(-0.215), Z(0.06), M(0.43), M(0.16)); a.filter = g.filter = 'none';
  // cloth wipe marks: wide faint arcs that only show in the gloss
  for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * W, z = (r() - 0.5) * D, rad = 0.12 + r() * 0.5, a0 = r() * 6.283, v = r() < 0.5 ? 60 : 200; g.strokeStyle = `rgba(${v},${v},${v},${0.05 + r() * 0.1})`; g.lineWidth = M(0.012 + r() * 0.05);
    g.beginPath(); g.arc(X(x) + Math.cos(a0) * M(rad), Z(z) + Math.sin(a0) * M(rad), M(rad), a0 + PI - 0.5 - r(), a0 + PI + 0.5 + r()); g.stroke(); }
  // ring stains from cups, some doubled, some broken
  for (let i = 0; i < 7; i++) { const x = i < 2 ? -0.36 + r() * 0.12 : (r() - 0.5) * 0.95, z = i < 2 ? 0.02 + r() * 0.18 : (r() - 0.5) * 0.5, rad = 0.029 + r() * 0.013, parts = 1 + (r() * 3 | 0);
    for (let k = 0; k < parts; k++) { const a0 = r() * 6.283, a1 = a0 + 1.2 + r() * 4.2, dk = r() < 0.75; a.strokeStyle = dk ? `rgba(60,60,60,${0.2 + r() * 0.3})` : `rgba(200,200,200,${0.18 + r() * 0.2})`; a.lineWidth = M(0.0012 + r() * 0.0022); a.beginPath(); a.arc(X(x), Z(z), M(rad + k * 0.0006), a0, a1); a.stroke();
      g.strokeStyle = `rgba(215,215,215,${0.3 + r() * 0.3})`; g.lineWidth = M(0.002 + r() * 0.002); g.beginPath(); g.arc(X(x), Z(z), M(rad), a0, a1); g.stroke(); }
    blob(a, x, z, rad * 0.95, rad * 0.95, 96, 0.14); }
  // ink: blots and a few flicked droplets near the writing place
  for (let i = 0; i < 16; i++) { const x = 0.16 + r() * 0.36, z = -0.12 + r() * 0.4, rad = 0.0006 + r() * r() * 0.0035; a.fillStyle = `rgba(22,22,26,${0.55 + r() * 0.4})`; a.beginPath(); a.ellipse(X(x), Z(z), M(rad), M(rad * (0.7 + r() * 0.5)), r() * 3, 0, 6.283); a.fill();
    g.fillStyle = 'rgba(190,190,190,0.5)'; g.beginPath(); g.arc(X(x), Z(z), M(rad), 0, 6.283); g.fill();
    for (let k = 0; k < 3 && rad > 0.002; k++) { a.beginPath(); a.arc(X(x + (r() - 0.5) * 0.02), Z(z + (r() - 0.5) * 0.02), M(0.0004 + r() * 0.0006), 0, 6.283); a.fill(); } }
  // scratches: light hairlines, a few deep ones that also dent
  for (let i = 0; i < 560; i++) { const deep = r() < 0.07, x = (r() - 0.5) * W, z = (r() - 0.5) * D, an = r() < 0.55 ? PI / 2 + (r() - 0.5) * 0.9 : r() * PI, len = (deep ? 0.04 : 0.008) + r() * r() * (deep ? 0.22 : 0.11), bend = (r() - 0.5) * len * 0.3, al = deep ? 0.5 + r() * 0.4 : 0.12 + r() * 0.3;
    const x1 = x + Math.cos(an) * len, z1 = z + Math.sin(an) * len, mx = (x + x1) / 2 - Math.sin(an) * bend, mz = (z + z1) / 2 + Math.cos(an) * bend;
    for (const [c, st, lw] of [[a, `rgba(205,205,205,${al})`, deep ? 0.0007 : 0.00035], [h, `rgba(${deep ? 20 : 70},${deep ? 20 : 70},${deep ? 20 : 70},${al})`, deep ? 0.0008 : 0.0004], [g, `rgba(70,70,70,${al * 0.8})`, deep ? 0.0012 : 0.0006]]) { c.strokeStyle = st; c.lineWidth = Math.max(0.8, M(lw)); c.beginPath(); c.moveTo(X(x), Z(z)); c.quadraticCurveTo(X(mx), Z(mz), X(x1), Z(z1)); c.stroke(); } }
  for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * W, z = (r() - 0.5) * D, rad = 0.0006 + r() * 0.0016; h.fillStyle = `rgba(30,30,30,${0.4 + r() * 0.5})`; h.beginPath(); h.arc(X(x), Z(z), M(rad), 0, 6.283); h.fill(); a.fillStyle = 'rgba(190,190,190,0.25)'; a.beginPath(); a.arc(X(x), Z(z), M(rad), 0, 6.283); a.fill(); }
  // dust: settles at the back and in the corners, wiped away where hands work
  d.fillStyle = grey(70); d.fillRect(0, 0, Wp, Hp); const gr = d.createLinearGradient(0, 0, 0, Hp); gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); d.fillStyle = gr; d.fillRect(0, 0, Wp, Hp);
  d.filter = `blur(${M(0.02)}px)`; d.fillStyle = 'rgba(0,0,0,0.7)'; d.beginPath(); d.ellipse(X(0.05), Z(0.22), M(0.42), M(0.16), 0, 0, 6.283); d.fill(); d.filter = 'none';
  for (let i = 0; i < 14; i++) { d.strokeStyle = `rgba(0,0,0,${0.15 + r() * 0.25})`; d.lineWidth = M(0.02 + r() * 0.04); const x = (r() - 0.5) * W, z = -0.3 + r() * 0.3; d.beginPath(); d.moveTo(X(x), Z(z)); d.quadraticCurveTo(X(x + (r() - 0.5) * 0.3), Z(z + 0.1), X(x + (r() - 0.5) * 0.5), Z(z + (r() - 0.3) * 0.25)); d.stroke(); }
  const t = dataTex(canvasData(A, G, H, Dc), Wp, Hp); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
/** One enamel number plate drawn into a canvas cell. */
function drawPlate(g, x, y, w, h, text, sd, font) {
  const r = rng(sd * 131 + 7), u = h / 64; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#d9d2ba'; g.fillRect(x, y, w, h);
  const gr = g.createRadialGradient(x + w * 0.45, y + h * 0.4, h * 0.1, x + w / 2, y + h / 2, w * 0.62); gr.addColorStop(0, 'rgba(255,252,238,0.35)'); gr.addColorStop(1, 'rgba(120,108,80,0.3)'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.strokeStyle = '#15171a'; g.lineWidth = 2.2 * u; g.strokeRect(x + 4.5 * u, y + 4.5 * u, w - 9 * u, h - 9 * u);
  // (v10: a plate may carry a name instead of a four-figure number; a text too long for the plate is set smaller until it fits between the screws)
  let fs = 40 * u; g.fillStyle = '#14161a'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `700 ${fs}px ${font}`; try { g.letterSpacing = `${2.5 * u}px`; } catch (e) { /* older canvas */ }
  { const tw = g.measureText(text).width, room = w * 0.72; if (tw > room) { fs *= room / tw; g.font = `700 ${fs}px ${font}`; try { g.letterSpacing = `${2.5 * u * room / tw}px`; } catch (e) { /* older canvas */ } } }
  g.fillText(text, x + w / 2 + 1.2 * u, y + h / 2 + 14 * u * fs / (40 * u));
  for (const sx of [0.085, 0.915]) { const cx = x + w * sx, cy = y + h / 2; g.fillStyle = 'rgba(120,70,30,0.55)'; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, rr = (4.2 + r() * 3.4) * u; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.fill();
    g.fillStyle = '#2a2622'; g.beginPath(); g.arc(cx, cy, 3.6 * u, 0, 6.283); g.fill(); }
  for (let i = 0; i < 5; i++) { const e = r() * 4 | 0, t = r(), cx = x + (e === 0 ? 0 : e === 1 ? w : t * w), cy = y + (e === 2 ? 0 : e === 3 ? h : t * h), rr = (1.5 + r() * 4.5) * u;
    g.fillStyle = 'rgba(110,64,28,0.6)'; g.beginPath(); g.arc(cx, cy, rr * 1.35, 0, 6.283); g.fill(); g.fillStyle = '#1d1b19'; g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, q = rr * (0.6 + r() * 0.5); g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.fill(); }
  g.strokeStyle = 'rgba(60,50,40,0.25)'; g.lineWidth = 0.5 * u; for (let i = 0; i < 3; i++) { g.beginPath(); let px = x + r() * w, py = y + r() * h; g.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (r() - 0.5) * 16 * u; py += (r() - 0.5) * 9 * u; g.lineTo(px, py); } g.stroke(); }
  g.restore();
}
/** The same number sprayed through a stencil: pale paint on a transparent ground, bridged and worn. */
function drawStencil(g, x, y, w, h, text, sd, font) {
  const r = rng(sd * 977 + 3), u = h / 64; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.clearRect(x, y, w, h);
  let fs = 50 * u; g.fillStyle = 'rgba(206,200,180,0.9)'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `700 ${fs}px ${font}`; try { g.letterSpacing = '0px'; } catch (e) { /* older canvas */ }
  let gap = 7 * u, ws = [...text].map(c => g.measureText(c).width), tw = ws.reduce((a, b) => a + b, 0) + gap * (text.length - 1);
  if (tw > w * 0.9) { const k = w * 0.9 / tw; fs *= k; gap *= k; g.font = `700 ${fs}px ${font}`; ws = [...text].map(c => g.measureText(c).width); tw = ws.reduce((a, b) => a + b, 0) + gap * (text.length - 1); }      // (v10: a name instead of a number is sprayed smaller)
  let px = x + (w - tw) / 2; const kf = fs / (50 * u);
  [...text].forEach((c, i) => { g.fillText(c, px, y + h / 2 + 18 * u * kf); if ('0235689ABDOPQR'.includes(c)) g.clearRect(px + ws[i] / 2 - 1.6 * u * kf, y, 3.2 * u * kf, h); px += ws[i] + gap; });
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(0,0,0,${0.35 + r() * 0.65})`; g.beginPath(); g.arc(x + r() * w, y + r() * h, (0.5 + r() * r() * 5) * u, 0, 6.283); g.fill(); }
  for (let i = 0; i < 7; i++) { g.strokeStyle = `rgba(0,0,0,${0.4 + r() * 0.5})`; g.lineWidth = (0.5 + r() * 1.4) * u; g.beginPath(); const sx = x + r() * w, sy = y + r() * h; g.moveTo(sx, sy); g.lineTo(sx + (r() - 0.5) * 70 * u, sy + (r() - 0.5) * 24 * u); g.stroke(); }
  const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${0.15 + r() * 0.35})`); g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.restore();
}
/** A blank printed answer form, used until the film supplies its own sheet texture. */
function drawForm(c, unit, fonts) {
  const g = c.getContext('2d'), k = c.width / 148, mm = v => v * k, r = rng(41); g.fillStyle = '#e7e0cd'; g.fillRect(0, 0, c.width, c.height);
  // v11 owner21 deskrich: shives and specks in the stock
  paperStock(g, c.width, c.height, k, 41);
  const P = 'rgba(40,50,84,0.86)', Pd = 'rgba(40,50,84,0.3)', F = (w, s, f) => `${w} ${mm(s)}px ${f}`; g.fillStyle = P; g.strokeStyle = P;
  g.font = F(700, 8.2, fonts.sign); g.fillText('HALDEN', mm(10), mm(17)); g.font = F(600, 3.4, fonts.sign); g.fillText('CAPABILITY REVIEW   SECTION 04   ARITHMETIC', mm(10), mm(23.4));
  g.textAlign = 'right'; g.fillText('ANSWER SHEET', mm(138), mm(13.4)); g.font = F(400, 2.9, fonts.mono); g.fillText(`UNIT ${unit}`, mm(138), mm(18.6)); g.textAlign = 'left';
  g.lineWidth = mm(0.5); g.beginPath(); g.moveTo(mm(10), mm(27)); g.lineTo(mm(138), mm(27)); g.stroke(); g.font = F(600, 2.7, fonts.sign); g.fillText('WORKINGS', mm(10), mm(33)); g.fillText('ANSWER', mm(113), mm(33));
  g.strokeStyle = Pd; g.lineWidth = mm(0.12); for (let x = 10; x <= 100; x += 5) { g.beginPath(); g.moveTo(mm(x), mm(36)); g.lineTo(mm(x), mm(186)); g.stroke(); } for (let y = 36; y <= 186; y += 5) { g.beginPath(); g.moveTo(mm(10), mm(y)); g.lineTo(mm(100), mm(y)); g.stroke(); }
  g.strokeStyle = P; g.lineWidth = mm(0.3); g.font = F(500, 3.3, fonts.mono);
  for (let i = 0; i < 10; i++) { const y = 37 + i * 11.6; g.strokeRect(mm(113), mm(y), mm(17), mm(9.2)); g.fillText(String(i + 1).padStart(2, '0'), mm(104.6), mm(y + 6.4)); }
  g.font = F(400, 2.3, fonts.mono); g.fillText('One point per item. Work the items out yourself.', mm(10), mm(194)); g.fillText('FORM CR-4/A', mm(10), mm(203)); void r;
  // v11 owner21 deskrich: register crosses, the stub, timing marks, the serial (the margins only)
  printExtras(g, k, { unit: /^\d+$/.test(String(unit)) ? unit : '0000', mono: fonts.mono, sign: fonts.sign });
}

// ---------------------------------------------------------------- shading
const V_PARS = /* glsl */`
attribute vec4 aSurf; varying vec4 vSurf; varying vec3 vLocal; varying vec2 vUvM; varying vec3 vObjN;
uniform vec3 uBarAxis; varying vec3 vBarV;      /* v11 owner27 deskfuture6: the lamp bar's own line, towards the sitter, in view space (the glow alone reads it) */
#ifdef DESK_CROWD
  attribute vec4 iLampPos;      // xyz bulb in this instance's frame, w enamel tone
  attribute vec4 iLampDir;      // xyz beam axis in this instance's frame, w seed
  attribute vec3 iLampCol;      // colour x candela, 0 = lamp off
  varying vec3 vLampPos; varying vec3 vLampDir; varying vec3 vLampCol; varying vec3 vLampLocal; varying vec2 vInst;
#endif
#ifdef DESK_ATLAS
  attribute vec2 iCell; uniform vec2 uCell;
#endif
`;
const V_MAIN = /* glsl */`
vSurf = aSurf; vLocal = position; vUvM = uv; vObjN = normal;
#ifdef DESK_CROWD
  mat4 deskMV = modelViewMatrix * instanceMatrix; vBarV = mat3(deskMV) * uBarAxis;
#else
  vBarV = mat3(modelViewMatrix) * uBarAxis;
#endif
#ifdef DESK_CROWD
  vLampPos = (deskMV * vec4(iLampPos.xyz, 1.0)).xyz; vLampDir = normalize(mat3(deskMV) * iLampDir.xyz); vLampCol = iLampCol; vLampLocal = iLampPos.xyz; vInst = vec2(iLampPos.w, iLampDir.w);
#endif
`;
const F_PARS = /* glsl */`
varying vec4 vSurf; varying vec3 vLocal; varying vec2 vUvM; varying vec3 vObjN; varying vec3 vBarV; uniform float uPoolShot;      /* v11 owner27 deskfuture9: */
uniform sampler2D uWearTex; uniform vec4 uDesk;       // tone, seed, wear amount, how much the occlusion also dims direct light
#ifdef DESK_CROWD
  varying vec3 vLampPos; varying vec3 vLampDir; varying vec3 vLampCol; varying vec3 vLampLocal; varying vec2 vInst;
  uniform vec4 uPool;            // cos of the cone, cos where the falloff starts, height of the desktop, half thickness test
  #define DESK_TONE vInst.x
  #define DESK_SEED vInst.y
#else
  #define DESK_TONE uDesk.x
  #define DESK_SEED uDesk.y
#endif
vec3 deskBump(vec3 p, vec3 n, float h) {      // h in metres: physically scaled bump from screen-space derivatives (Mikkelsen)
  vec3 dpx = dFdx(p), dpy = dFdy(p); float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
  return normalize(abs(det) * n - sign(det) * (hx * r1 + hy * r2));
}
#ifdef DESK_PEN
  uniform vec3 uPen[2]; uniform vec4 uLampV;    // pen tip and end (view space), lamp position (view space) and pen radius
  float deskCap(vec3 ro, vec3 rd, vec3 a, vec3 b, float r, float k) {      // soft shadow of a capsule (after Inigo Quilez)
    vec3 ba = b - a, oa = ro - a; float oad = dot(oa, rd), dba = dot(rd, ba), baba = dot(ba, ba), oaba = dot(oa, ba);
    vec2 th = vec2(-oad * baba + dba * oaba, oaba - oad * dba) / max(baba - dba * dba, 1e-9);
    th.x = max(th.x, 0.00005); th.y = clamp(th.y, 0.0, 1.0);
    float d = length(a + ba * th.y - (ro + rd * th.x)) - r; float s = clamp(k * d / th.x + 0.5, 0.0, 1.0); return s * s * (3.0 - 2.0 * s);
  }
#endif
`;
const F_RE = /* glsl */`
#if defined(DESK_PEN) || defined(DESK_TRANSLUCENT)
  #ifdef DESK_TRANSLUCENT
    uniform vec3 uTrans;
  #endif
  void RE_Direct_Desk(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
    IncidentLight l = directLight;
    #ifdef DESK_PEN
      vec3 toLamp = normalize(uLampV.xyz - geometryPosition);
      if (dot(toLamp, l.direction) > 0.9997) {
        vec3 ax = normalize(uPen[1] - uPen[0]);
        l.color *= deskCap(geometryPosition, toLamp, uPen[0] + ax * 0.020, uPen[1] - ax * uLampV.w, uLampV.w, 26.0) * deskCap(geometryPosition, toLamp, uPen[0] + ax * 0.002, uPen[0] + ax * 0.019, 0.0016, 26.0);
      }
    #endif
    RE_Direct_Physical(l, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    #ifdef DESK_TRANSLUCENT
      reflectedLight.directDiffuse += saturate(dot(-geometryNormal, l.direction)) * l.color * uTrans * BRDF_Lambert(material.diffuseColor);
    #endif
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Desk
#endif
`;
const F_LIGHT = /* glsl */`
{
  float dAO = vSurf.y, dK = mix(1.0, dAO, uDesk.w);
  reflectedLight.directDiffuse *= dK; reflectedLight.directSpecular *= dK; reflectedLight.indirectDiffuse *= dAO; reflectedLight.indirectSpecular *= dAO * dAO;
  #ifdef DESK_CROWD
    vec3 lv = vLampPos - geometryPosition; float ld2 = dot(lv, lv); vec3 ldir = lv * inversesqrt(ld2);
    float sp = smoothstep(uPool.x, uPool.y, dot(-ldir, normalize(vLampDir)));
    #ifdef DESK_POOL_OCC
      vec3 rl = vLampLocal - vLocal; vec3 qd = vLocal + rl * ((uPool.z - vLocal.y) / max(rl.y, 1e-4));
      if (vLocal.y < uPool.z - 0.0015 && abs(qd.x) < ${(W / 2).toFixed(4)} && abs(qd.z) < ${(D / 2).toFixed(4)}) sp = 0.0;
    #endif
    if (sp > 0.0) { IncidentLight fl; fl.direction = ldir; fl.color = vLampCol * sp / max(ld2, 0.0004) * uPoolShot /* v11 owner27 deskfuture9: */; fl.visible = true;
      RE_Direct(fl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
  #endif
}
`;
function patch(mat, key, { defines = {}, uniforms = {}, pars = '', color = '', rough = '', normal = '', emissive = '', light = '', vpars = '', vuv = '' }) {
  mat.defines = { ...(mat.defines || {}), ...defines }; mat.userData.u = uniforms;
  mat.customProgramCacheKey = () => 'deskset:' + key + ':' + Object.keys(mat.defines).sort().join(',');
  mat.onBeforeCompile = sh => {
    for (const k in uniforms) if (uniforms[k]) sh.uniforms[k] = uniforms[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + V_PARS + vpars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + V_MAIN).replace('#include <uv_vertex>', '#include <uv_vertex>\n' + vuv);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + F_PARS + pars)
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + F_RE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + color).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + rough)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emissive)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + F_LIGHT + light);
  };
  return mat;
}

/* v11 owner27 deskfuture8: the crowd's lamp strips, one level for the hall: 1, or what the film sets for a shot (film.js: 0 in the three side shots of a candidate at its desk, where far bars were lit dashes) */
export const STRIP_SHOT = { value: 1 };
/* v11 owner27 deskfuture9: the pools the crowd's lamps throw on their own desks, one level for the hall: 1, or what the film sets for a shot (film.js: a third where they stand as warm shapes against a candidate's visor or behind its helmet: review27 new 46, new 49) */
export const POOL_SHOT = { value: 1 };
/* v11 owner27 deskfuture8: the light under the desks' lips, one level for the hall: 0, and what the film sets in the hall's wides (film.js). Lit in every shot it stood as warm bands behind the heads of the face shots (x_ten_take, x_ten_twirl): the first render of this round. */
export const LIP_SHOT = { value: 0 };
const SOLID = {
  /* v11 owner27 deskfuture5: THE DESK'S GOLD IS THE HALL'S GOLD. The nave draws its lines in light (src/world/hallnave.js: lineCol 2.0, 1.25, 0.55); the desk's rim (kind 5) carries the same colour at a
     fifth of it, and it lives by its own desk's lamp: at full while the lamp burns, down to the ember's 3.5 % when its candidate has handed in (the crowd reads the lamp's own
     instanced colour, the hero its SpotLight's level): the rows of desks draw the nave's lines down to the board, and go out one by one. */
  emissive: /* glsl */`
    if (dKind > 4.5) {
      #ifdef DESK_CROWD
        float rimLv = clamp(vLampCol.r / uRimLv, 0.0, 1.3);
      #else
        float rimLv = uRimLv;
      #endif
      /* v11 owner27 deskfuture6: THE RIM'S LIGHT IS SEEN FROM ABOVE ONLY. Round five lit the whole rim; with the rims lit and unlit rendered side by side (49 face frames, lab/v11/fix/deskfuture6/work/rim_diff.txt)
         the far desks' rims were plain gold lines behind and beside heads in x_ten_*, x_ask*, g11f_friend. Now only the rim's upper face lights, and only for a lens that looks down on it by more
         than 9 degrees (full from 25): a lens at a face's height sees the far desks' tops edge on, and their rims are dark; a lens over the hall sees them drawn in gold. */
      rimLv *= step(0.5, vObjN.y) * smoothstep(0.26, 0.50, dot(normal, normalize(vViewPosition))) * step(0.02, abs(projectionMatrix[0][0] - projectionMatrix[1][1])) * smoothstep(2.2, 3.5, length(vViewPosition) / projectionMatrix[1][1]) /* v11 owner27 deskfuture7: (and only where the picture is a wide one AT THAT DESK: distance over the lens's magnification. At 2.1 a head there is 6 % of the frame's height: a face shot, and a lit rim is a line beside a helmet (x_ask3 and x_ten_pair2 through long lenses, ch_f_wide close by). Past 3.5 a head is under 4 %: the rows of a wide, where the lines belong. The step: not in a square picture, which is the film's reflection capture: the lit rims stood as a glint in every visor, par_d_eyes, g11f_her, walk_face) */;      /* v11 owner27 deskfuture7: (0.16, 0.42: in 36 face frames rims of desks in the middle distance still stood lit at a head's height beside it: x_ten_see, x_ten_ans, x_ten_her, x_ask. A lens must now look down on a rim by 15 degrees to see it lit, 30 for the whole of it) */
      totalEmissiveRadiance += uRim * rimLv;
    }
    /* v11 owner27 deskfuture8: THE LIP'S LIGHT. Round seven took the rim's own light from the desks near a lens (a lit rim there is a line at a head's height); those desks stood unlit in h2_place and h2_arrive.
       What they get back is under the top, not on it: a hair of light along the under side of the lip on the board's side, and its wash down the panel that carries the desk's number, gone in
       12 cm. (The top overhangs the panel by 2.3 cm: the panel's upper edge is at 0.705.) It is 70 cm over the floor and looks at the board: a lens sees it only from the front, under the chest of whoever sits there. It lives by its desk's lamp as the rim does. */
    #ifdef DESK_LIP
    /* v11 owner27 deskfuture9: THE SAME HAIR ON THE SITTER'S SIDE: along the foot of the top's edge that looks at the chair (6 mm high, 71 cm over the floor). A lens behind and above the desks sees it (h2_arrive, where
       the board's side is turned away); from the front the desk hides it. Same level, same lamp, same shots. */
    if (uLip > 0.0 && vObjN.z > 0.6 && vLocal.z > 0.27 && vLocal.y > 0.7055 && vLocal.y < 0.7135) {
      #ifdef DESK_CROWD
        float lipS = clamp(vLampCol.r / uRimLv, 0.0, 1.3);
      #else
        float lipS = uRimLv;
      #endif
      totalEmissiveRadiance += uRim * uLip * lipS * 4.0 * step(0.02, abs(projectionMatrix[0][0] - projectionMatrix[1][1])) * smoothstep(0.0, 0.05, ${(W / 2 - 0.02).toFixed(4)} - abs(vLocal.x)) * (1.0 - smoothstep(0.7105, 0.7135, vLocal.y));
    }
    if (uLip > 0.0 && vObjN.z < -0.6 && vLocal.z < -0.27 && vLocal.y < 0.7055) {
      #ifdef DESK_CROWD
        float lipB = clamp(vLampCol.r / uRimLv, 0.0, 1.3);
      #else
        float lipB = uRimLv;
      #endif
      float lipD = 0.7055 - vLocal.y, lipX = smoothstep(0.0, 0.05, ${(W / 2 - 0.02).toFixed(4)} - abs(vLocal.x));
      totalEmissiveRadiance += uRim * uLip * lipB * lipX * step(0.02, abs(projectionMatrix[0][0] - projectionMatrix[1][1])) * (4.0 * (1.0 - smoothstep(0.002, 0.005, lipD)) + 0.7 * exp(-lipD / 0.04));
    }
    #endif
  `,
  pars: /* glsl */`
    #ifndef USE_TRANSMISSION
    uniform mat4 projectionMatrix;      /* v11 owner27 deskfuture7: (the renderer sets it for the program; the fragment stage of this material does not declare it itself) */
    #endif
    uniform float uLip;      /* v11 owner27 deskfuture8: */
    uniform float uGlintK;      /* v11 owner27 deskfuture9: */
    uniform vec3 uRim; uniform float uRimLv;      // v11 owner27 deskfuture5: the gold rim's own light (the nave's line colour at a low level) and: hero = its lamp's level 0..1, crowd = the candelas of a lamp at gain 1
    uniform sampler2D uPaintTex; uniform vec4 uPaint; uniform vec4 uSolid;      // uPaint: mean of the paint photo, tiles per metre. uSolid: floor scuffs, dust, -, -`,
  /* v11 owner27 deskfuture9: the gold rim takes the desk top's soft limit on a mirror glint (deskfuture8, review26 N59): a small glint was left on the rim's corner in ch_t_track */
  light: /* glsl */`
    if (floor(vSurf.w + 0.5) > 4.5) { float gl = dot(reflectedLight.directSpecular, vec3(0.2126, 0.7152, 0.0722)); reflectedLight.directSpecular *= 1.0 / (1.0 + gl / uGlintK); }
    /* v11 owner27 deskfuture10: REVIEW27 NEW 21 (x_ten_her: a cluster of bright blobs on a black shape at the left that changes every frame). The black shape is not a display's back: it is A CANDIDATE'S OWN LAMP BAR close
       to the lens and unsharp (hidden with the candidates' desks: gone; with the displays: there), and the blobs are pin-point mirror glints of its own light on the louvre's fins and its metal,
       a different one in every sample. On a candidate's lamp every mirror glint is softly limited, harder than on the desk tops (a glint of 1 comes back as 0.5, of 20 as 0.95). */
    #ifdef DESK_LAMP_GLINT
    { float gl = dot(reflectedLight.directSpecular, vec3(0.2126, 0.7152, 0.0722)); reflectedLight.directSpecular *= 1.0 / (1.0 + gl / 2.5) /* v11 owner27 deskfuture11: (was 1.0 / (1.0 + gl): see the satin, above) */; }
    #endif`,
  color: /* glsl */`
    float dKind = floor(vSurf.w + 0.5), dPaint = 1.0 - step(0.5, dKind), dMetal = step(1.5, dKind);
    vec2 dSo = vec2(DESK_SEED * 7.31, DESK_SEED * 3.17);
    vec4 wA = texture2D(uWearTex, vUvM * 2.9 + dSo), wB = texture2D(uWearTex, vUvM * 13.0 + dSo.yx);
    vec3 dPtx = texture2D(uPaintTex, vUvM * uPaint.w + dSo).rgb / uPaint.rgb; float dArm = 0.32 + 0.36 * wA.a;
    float dTone = DESK_TONE; vec3 dBase = diffuseColor.rgb;
    vec3 dCol = dBase * mix(vec3(1.0), clamp(dPtx, 0.3, 2.2), 0.85 * dPaint * uSolid.z /* v11 owner27 deskfuture: (uSolid.z: 1 as it was) */) * (0.88 + 0.24 * wA.r);
    dCol *= mix(vec3(1.0), mix(0.78, 1.18, dTone) * mix(vec3(1.06, 1.0, 0.92), vec3(0.93, 1.0, 1.08), fract(dTone * 7.13)), dPaint * uSolid.w /* v11 owner27 deskfuture: (uSolid.w: 1 as it was) */);
    float dKick = dPaint * smoothstep(0.34, 0.03, vLocal.y) * uSolid.x;
    float dField = wA.g * 0.62 + wB.g * 0.38;
    float dDrive = clamp(vSurf.x * 0.74 + dKick * 0.22 + (wA.r - 0.45) * 0.22, 0.0, 1.0) * uDesk.z;
    float dThr = mix(0.985, 0.47, clamp(dDrive, 0.0, 1.0));
    float dChip = smoothstep(dThr, dThr + 0.03, dField) * dPaint;
    float dHalo = smoothstep(dThr - 0.10, dThr, dField) * dPaint * (1.0 - dChip);
    float dRust = smoothstep(0.48, 0.86, wA.r * 0.6 + wB.r * 0.4 + (1.0 - vSurf.y) * 0.3);
    float dScr = smoothstep(0.55, 0.9, max(wA.b, wB.b * 0.8)) * dPaint * uSolid.z;      // v11 owner27 deskfuture: (x uSolid.z)
    vec3 dSteel = mix(vec3(0.20, 0.195, 0.19) * (0.7 + 0.6 * wB.a), vec3(0.082, 0.046, 0.025) * (0.6 + 0.8 * wB.r), dRust);
    dCol = mix(dCol, dCol * 1.35 + 0.012, dScr * 0.55);
    dCol = mix(dCol, mix(dCol * 0.55, vec3(0.30, 0.27, 0.12), 0.6 * smoothstep(0.02, 0.12, dot(dBase, vec3(0.3333)))), dHalo * 0.85);
    dCol = mix(dCol, dSteel, dChip);
    float dGrime = (1.0 - smoothstep(0.25, 0.95, vSurf.y)) * (0.5 + 0.5 * wA.a);
    dCol *= 1.0 - 0.5 * dGrime * (1.0 - 0.5 * dMetal);
    float dDust = smoothstep(0.55, 0.95, vObjN.y) * (0.3 + 0.7 * wA.r) * uSolid.y;
    dCol = mix(dCol, vec3(0.20, 0.185, 0.16), dDust * 0.35 * (1.0 - dMetal));
    vec3 dMet = dBase * (0.82 + 0.3 * wA.r) * mix(vec3(1.0), vec3(0.78, 0.66, 0.5), smoothstep(0.5, 0.85, wA.r * wB.r * 2.2) * (dKind > 3.5 ? 0.2 : 0.6) * uSolid.z /* v11 owner27 deskfuture */);
    diffuseColor.rgb = mix(dCol, dMet, dMetal);
  `,
  rough: /* glsl */`
    float dR = vSurf.z * mix(1.0, 0.5 + dArm, dPaint);
    dR = mix(dR, 0.7, dScr * 0.6); dR = mix(dR, 0.75, dHalo * 0.7); dR = mix(dR, mix(0.42, 0.9, dRust), dChip); dR = mix(dR, 0.95, dDust * 0.6) + dGrime * 0.2;
    float dMR = vSurf.z * (0.7 + 1.3 * wA.a * wB.r) + 0.3 * dGrime;
    float dBrush = abs(vObjN.y) > 0.6 ? wB.a : texture2D(uWearTex, vec2(vUvM.x * 1.3, vUvM.y * 55.0)).a;
    if (dKind > 3.5) dMR = vSurf.z * (0.85 + 0.3 * dBrush) + 0.25 * dGrime + 0.12 * wA.r;
    roughnessFactor = clamp(mix(dR, dMR, dMetal), 0.045, 1.0);
    /* v11 owner27 deskfuture11: A CANDIDATE'S LAMP: A SOFT STREAK, NOT PIN-POINTS. Round ten limited the mirror glints of the lamp's metal hard (x_ten_her's blobs), and the bar looked dead where it is large in the frame.
       The cause of the pin-points is the polish, not the amount: the lamp's metal is satin now (its gloss no finer than 0.42), which spreads a light's image into a soft streak along the bar,
       and the limit is loosened to let that streak stand (deskset SOLID.light). */
    #ifdef DESK_LAMP_GLINT
      roughnessFactor = max(roughnessFactor, 0.42);
    #endif
    metalnessFactor = max(dMetal, dChip * (1.0 - dRust));
  `,
  normal: /* glsl */`
    float dH = -(dChip + dHalo * 0.4) * 0.00016 + (wB.a - 0.5) * 0.00002 * dPaint - dScr * 0.00004;
    if (dKind > 2.5 && dKind < 3.5) dH += 0.00021 * cos(6.2831853 * vUvM.x / 0.0023) * (1.0 - smoothstep(0.1, 0.38, fwidth(vUvM.x) / 0.0023));
    if (dKind > 3.5) dH += (dBrush - 0.5) * 0.000008;
    normal = deskBump(-vViewPosition, normal, dH);
  `,
};
const TOP = {
  pars: /* glsl */`uniform float uGlintK;      /* v11 owner27 deskfuture9: */
    uniform float uLee;      /* v11 owner27 deskfuture7: */
    uniform vec4 uTopLook;      // v11 owner27 deskfuture: how much of the linoleum's photo, of the top's history and of its mottling shows (1, 1, 1 as it was)
    uniform sampler2D uLinoTex, uTopWear; uniform vec4 uLino; uniform vec3 uTopTint; uniform vec4 uTopObj;      // uLino: mean of the photo, tiles per metre. uTopObj: lamp base xz, plate xz
    #ifdef DESK_PAPER
      uniform vec4 uPaperX; uniform vec2 uPaperL;       // paper centre xz, cos, sin of its yaw; direction the light travels across the desk
    #endif`,
  color: /* glsl */`
    vec2 tSo = vec2(DESK_SEED * 5.3, DESK_SEED * 9.1); float tFlip = step(0.5, fract(DESK_SEED * 3.7)) * 2.0 - 1.0;
    vec2 tUv = vec2(vLocal.x * tFlip / ${W.toFixed(3)} + 0.5, vLocal.z / ${D.toFixed(3)} + 0.5);
    vec4 tW = texture2D(uTopWear, tUv); vec4 tN = texture2D(uWearTex, vLocal.xz * 9.0 + tSo);
    vec3 tPh = texture2D(uLinoTex, vLocal.xz * uLino.w + tSo).rgb / uLino.rgb;
    vec3 tCol = uTopTint * mix(vec3(1.0), clamp(tPh, 0.35, 2.4), uTopLook.x) * mix(1.0, 0.8 + 0.4 * tN.a, uTopLook.z) * mix(1.0, 0.3 + 1.4 * tW.r, uTopLook.y);      // v11 owner27 deskfuture: (the two mixes)
    float tDust = tW.a * (0.9 + 0.1 * tN.r);
    tCol = mix(tCol, vec3(0.13, 0.12, 0.105), tDust * 0.09 * uTopLook.y);      // v11 owner27 deskfuture:
    float tAO = (0.55 + 0.45 * smoothstep(0.066, 0.086, length(vLocal.xz - uTopObj.xy))) * (0.6 + 0.4 * smoothstep(0.0, 0.016, max(abs(vLocal.x - uTopObj.z) - 0.053, abs(vLocal.z - uTopObj.w) - 0.024)));
    tAO *= 0.7 + 0.3 * smoothstep(0.0, 0.012, min(${(W / 2 - 0.0105).toFixed(4)} - abs(vLocal.x), ${(D / 2 - 0.0105).toFixed(4)} - abs(vLocal.z)));
    #ifdef DESK_PAPER
      vec2 pq = vLocal.xz - uPaperX.xy - uPaperL * 0.0004; pq = vec2(pq.x * uPaperX.z - pq.y * uPaperX.w, pq.x * uPaperX.w + pq.y * uPaperX.z);
      float pd = max(abs(pq.x) - ${(PAPER_SIZE[0] / 2).toFixed(4)}, abs(pq.y) - ${(PAPER_SIZE[1] / 2).toFixed(4)});
      tAO *= 0.45 + 0.55 * smoothstep(-0.0002, 0.0016, pd);
    #endif
    diffuseColor.rgb = tCol * tAO;
  `,
  rough: /* glsl */`roughnessFactor = clamp(vSurf.z * (0.82 + 0.36 * tN.r) + ((0.5 - tW.g) * 0.62 + tDust * 0.3) * uTopLook.y /* v11 owner27 deskfuture */, 0.07, 1.0);`,
  /* v11 owner27 deskfuture7: REVIEW25 B16. The bright strip along the foot of g12_insert (from its frame 81 on, when the lens goes down to the score and 6 % of the frame lies under the sheet's lower
     edge) is NOT this desk's and not the display's: it is the Eye's light meshes (`eye-light-root` under `holo-eye` in the telescreen, src/world/eye), which are drawn over the candidate's desk
     there (hidden with a test switch: the strip's level falls from 243 to 119 of 255; the screen's pool, its lit lower edge, the foot plate, the keyboard and the desk's top were each switched off
     or made matt before that, and the white strip stayed). What is left then is the board's light on the desk's top behind the display, a blue band. In a shot that is a screen and nothing
     else (film.js sets uLee there, 0 everywhere else) that strip of the candidate's desk takes a twelfth of its light: the dark under a display. No other shot is touched. */
  /* v11 owner27 deskfuture8: REVIEW26 N59. The blown orange-white spot on the crowd desk before GLM 5.4 (ch_t_track, ch_f_wide, g12_third, x_held_arm) is the MIRROR GLINT OF A LIGHT OF THE TELESCREEN
     (by the mirror line the Eye's look spot, `eye-look` under `eye-light-root`, 7 250 cd: not switched off alone) on the desk's satin top: the one desk that lies on the lens's mirror line throws it whole into the lens (gone with the
     telescreen off; not the desk's own lamp, glow, paper, rim, the candidates' lamps, the gaffer's lights, the reflection capture, dust: each was switched off and the spot stayed).
     A desk's top now gives back a glint softly limited (a glint of 3 comes back as 1.5, of 30 as 2.7): the spot is gone into the white the Eye's light makes of every top. */
  light: /* glsl */`
    { float gl = dot(reflectedLight.directSpecular, vec3(0.2126, 0.7152, 0.0722)); reflectedLight.directSpecular *= 1.0 / (1.0 + gl / uGlintK); }      /* v11 owner27 deskfuture9: (uGlintK: 3, or ?k={"glintK":8} for the choice) */
    #ifdef DESK_PAPER
    { float tLee = 1.0 - uLee * (1.0 - smoothstep(0.30, 0.46, abs(vLocal.x))) * smoothstep(-0.275, -0.21, vLocal.z) * (1.0 - smoothstep(0.20, 0.27, vLocal.z));
      reflectedLight.directDiffuse *= tLee; reflectedLight.directSpecular *= tLee; reflectedLight.indirectDiffuse *= tLee; reflectedLight.indirectSpecular *= tLee; }
    #endif`,
  normal: /* glsl */`
    { vec2 dU = dFdx(tUv), dV = dFdy(tUv); float h0 = tW.b, hx = texture2D(uTopWear, tUv + dU).b - h0, hy = texture2D(uTopWear, tUv + dV).b - h0;
      vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition), r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
      normal = normalize(abs(det) * normal - sign(det) * 0.00028 * uTopLook.y /* v11 owner27 deskfuture */ * (hx * r1 + hy * r2)); }
    normal = deskBump(-vViewPosition, normal, (tN.a - 0.5) * 0.000015);
  `,
};
const VINYL = {
  pars: /* glsl */`uniform sampler2D uCrack; uniform vec3 uVinyl;`,
  color: /* glsl */`
    // old vinyl: the surface crazes into a net of cracks where it has been flexed, the cracks pale at their lips, a few open to the cloth backing, and whole flakes are gone near the edges
    vec2 cSo = vec2(DESK_SEED * 4.1, DESK_SEED * 6.7);
    vec4 cK = texture2D(uCrack, vUvM * 3.4 + cSo), cW = texture2D(uWearTex, vUvM * 2.6 + cSo), cF = texture2D(uCrack, vUvM * 13.0 + cSo.yx);
    float cWear = clamp(vSurf.x * 0.7 + (cW.r - 0.3) * 1.5, 0.0, 1.0) * uDesk.z;
    float cLine = smoothstep(1.0 - 0.30 * cWear, 1.0 - 0.10 * cWear, cK.r) * step(0.2, cK.g + cWear * 0.6);
    float cFine = smoothstep(1.0 - 0.22 * cWear, 1.0 - 0.06 * cWear, cF.r) * smoothstep(0.25, 0.7, cWear);
    float cLip = smoothstep(0.5, 0.88, cK.r) * smoothstep(0.25, 0.8, cWear) * (1.0 - cLine);
    float cOpen = smoothstep(0.80, 0.94, cK.r) * smoothstep(0.5, 0.85, cWear);
    float cFlake = step(1.03 - 0.17 * smoothstep(0.55, 1.0, cWear), cK.g) * smoothstep(0.6, 0.9, cWear);
    float cCr = clamp(cLine + 0.6 * cFine, 0.0, 1.0);
    vec3 cCol = uVinyl * (0.75 + 0.5 * cW.a) * mix(1.0, 1.8, smoothstep(0.3, 0.9, cWear) * cW.g);
    cCol = mix(cCol, vec3(0.075, 0.062, 0.048), cLip * 0.4);
    cCol = mix(cCol, vec3(0.006, 0.005, 0.004), cCr * 0.85);
    diffuseColor.rgb = mix(cCol, vec3(0.22, 0.17, 0.115) * (0.5 + 0.7 * cF.g) * (0.65 + 0.6 * cW.a), max(cOpen, cFlake));
  `,
  rough: /* glsl */`roughnessFactor = clamp(mix(vSurf.z * (0.75 + 0.5 * cW.r) + 0.25 * cLip, 0.92, max(cCr * 0.6, max(cOpen, cFlake))), 0.08, 1.0);`,
  normal: /* glsl */`normal = deskBump(-vViewPosition, normal, -(cCr * 0.0005 + max(cOpen, cFlake) * 0.0006) + cLip * 0.00012);`,
};
const PAPERS = {
  pars: /* glsl */`uniform sampler2D uFibre; uniform vec3 uPaperTint;`,
  color: /* glsl */`
    vec4 pF = texture2D(uFibre, vUvM * vec2(${(PAPER_SIZE[0] / 0.06).toFixed(4)}, ${(PAPER_SIZE[1] / 0.06).toFixed(4)}) + DESK_SEED * 3.1);
    // v11 owner21 deskrich: the sheet in macro. (1) handwriting.js takes a third of the map's ALPHA away under every stroke of the pen: pInk = written by hand
    //   (a print keeps alpha 1). (2) pNear: 1 while a pixel covers less than 0.06 mm of paper, 0 from 0.32 mm: the fibre, the tooth and the broken ink are there
    //   for the macro shots and fade before they could crawl in a wide one. (3) ink and print break up over the high fibres: they sit IN the paper, not on it.
    //   (4) the edges have yellowed. The line that was here: diffuseColor.rgb *= uPaperTint * (0.90 + 0.2 * pF.r);
    float pInk = clamp((1.0 - diffuseColor.a) / 0.34, 0.0, 1.0); diffuseColor.a = 1.0;
    vec2 pMm = vUvM * vec2(${(PAPER_SIZE[0] * 1000).toFixed(1)}, ${(PAPER_SIZE[1] * 1000).toFixed(1)}); float pPx = max(length(dFdx(pMm)), length(dFdy(pMm)));
    float pNear = 1.0 - smoothstep(0.06, 0.32, pPx);
    vec4 pG = texture2D(uFibre, vUvM * vec2(${(PAPER_SIZE[0] / 0.024).toFixed(4)}, ${(PAPER_SIZE[1] / 0.024).toFixed(4)}) + DESK_SEED * 5.7);
    float pDark = 1.0 - smoothstep(0.08, 0.5, dot(diffuseColor.rgb, vec3(0.3333)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.76, 0.64), pDark * pNear * 0.62 * smoothstep(0.50, 0.74, 0.6 * pG.g + 0.4 * pF.g));
    diffuseColor.rgb *= uPaperTint * (0.90 + 0.2 * pF.r) * (1.0 + pNear * (2.6 * (pF.r - 0.5) + 1.1 * (pG.r - 0.5)));
    float pEdge = min(min(pMm.x, ${(PAPER_SIZE[0] * 1000).toFixed(1)} - pMm.x), min(pMm.y, ${(PAPER_SIZE[1] * 1000).toFixed(1)} - pMm.y));
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.79, 0.64), 0.5 * (1.0 - smoothstep(0.0, 9.0, pEdge)) * (0.5 + pF.b));
  `,
  // v11 owner21 deskrich: (a ball pen's line shines against the matt sheet, and lies in a groove 80 micrometres deep: the two terms with pInk)
  rough: /* glsl */`roughnessFactor = mix(0.86 + 0.1 * pF.g, 0.33, 0.85 * pInk);`,
  normal: /* glsl */`normal = deskBump(-vViewPosition, normal, ((pF.g - 0.5) * 0.00005 + (pF.b - 0.5) * 0.00011 + pNear * ((pG.g - 0.5) * 0.00009 + (pF.g - 0.5) * 0.00010) - pInk * 0.00008) * faceDirection);`,
};
const PLATE = {
  normal: /* glsl */`
    #ifdef USE_MAP
      normal = deskBump(-vViewPosition, normal, (1.0 - dot(texture2D(map, vMapUv).rgb, vec3(0.3333))) * 0.00012);
    #endif`,
  vuv: /* glsl */`
    #if defined(DESK_ATLAS) && defined(USE_MAP)
      vMapUv = vMapUv * uCell + iCell;
    #endif`,
};
const GLOW = {
  pars: /* glsl */`
    #ifndef USE_TRANSMISSION
    uniform mat4 projectionMatrix;      /* v11 owner27 deskfuture7: */
    #endif
    uniform float uStripLv;      /* v11 owner27 deskfuture7: how much of the lit strip shows: the crowd's 1, a candidate's own lamp 0 */
    uniform vec4 uGlow; uniform vec3 uGlowCol; uniform vec3 uBulbPos; uniform vec3 uBulbAxis;      // uGlow: bulb radiance, shade radiance, crowd reference candela, vent holes`,
  emissive: /* glsl */`
    #ifdef DESK_CROWD
      vec3 gC = vLampCol / uGlow.z;
    #else
      vec3 gC = uGlowCol;
    #endif
    // the tubular bulb lights the inside of the shade like a line source: brightest deep in the cone, falling off towards the rim
    vec3 gp = vLocal - uBulbPos; float gNV = saturate(dot(normal, normalize(vViewPosition))), gT = vSurf.w;
    vec3 gv = gp - uBulbAxis * clamp(dot(gp, uBulbAxis), -0.048, 0.03); float gd = max(length(gv), 0.012);
    float gE = gT > 2.5 ? uStripLv * step(0.02, abs(projectionMatrix[0][0] - projectionMatrix[1][1])) /* v11 owner27 deskfuture7: (not in the reflection capture: see the rim) */ * uGlow.x * 0.36 * (0.35 + 0.65 * gNV) * smoothstep(0.14 /* v11 owner27 deskfuture7: (-0.02, 0.22: seen from the side of a row a bar was lit. A harder gate, 0.30 to 0.62, changed nothing in g7_copy: the dashes left there are far bars seen from their sitters' side, as in any wide) */, 0.46, dot(normalize(vViewPosition), normalize(vBarV + vec3(1e-6)))) /* v11 owner27 deskfuture: kind 3, the lit strip of the city's lamp */ : gT < 0.5 ? uGlow.x * (0.14 + 0.86 * gNV * gNV * gNV) : (gT < 1.5 ? uGlow.y * pow(0.03 / gd, 2.2) * saturate(-dot(normalize(vObjN), gv / gd) * 1.2) : uGlow.w);
    totalEmissiveRadiance += gC * gE * (gT > 0.5 && gT < 1.5 ? vec3(1.0, 0.84, 0.6) : vec3(1.0));
  `,
};

/** Plate text of a desk: row (01-32) then seat (01-14, counted from the -X wall). */
export const unitNumber = d => `${String((d.r ?? 0) + 1).padStart(2, '0')}${String((d.side ?? 1) < 0 ? DESK.perSide - (d.j ?? 0) : DESK.perSide + 1 + (d.j ?? 0)).padStart(2, '0')}`;

// ---------------------------------------------------------------- the set
export async function createDeskSet(opts = {}) {
  const { renderer = null, assets = '/assets', seed = 11, wear = 1, castShadow = true, receiveShadow = true, floorShadow = true, lampCandela = 18, lampColor = [1.0, 0.58, 0.27] } = opts;
  STRIP_SHOT.value = opts.strips ?? 1 /* v11 owner27 deskfuture8: */; FUT = opts.look === 'future';      // v11 owner27 deskfuture:
  const aniso = renderer ? Math.min(16, renderer.capabilities.getMaxAnisotropy()) : 8, TL = new THREE.TextureLoader();
  const load = async (id, map, tile, srgb = false) => { const t = await TL.loadAsync(`${assets}/textures/${id}/${id}_${map}_2k.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile); t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const fonts = { sign: 'sans-serif', mono: 'monospace' };
  const font = async (fam, file, weight, key) => { try { const f = new FontFace(fam, `url(${assets}/fonts/${file})`, { weight }); await f.load(); document.fonts.add(f); fonts[key] = `"${fam}"`; } catch (e) { console.warn('deskset: font not loaded', file); } };
  const [paintD, paintN, linoD, linoN, leatherN] = await Promise.all([load('green_metal_rust', 'diff', 1, true), load('green_metal_rust', 'nor_gl', 1),
    load('linoleum_brown', 'diff', 0.7, true), load('linoleum_brown', 'nor_gl', 0.7), load('brown_leather', 'nor_gl', 0.26),
    font('DeskSign', 'BarlowCondensed-Bold.ttf', '700', 'sign'), font('DeskSign', 'BarlowCondensed-SemiBold.ttf', '600', 'sign'), font('DeskMono', 'IBMPlexMono-Regular.ttf', '400', 'mono'), font('DeskMono', 'IBMPlexMono-Medium.ttf', '500', 'mono')]);
  const wearTex = makeWearTex(512, seed), crackTex = makeCrackTex(512, seed + 1), fibreTex = makeFibreTex(1024, seed + 2), topWear = makeTopWear(2048, 1152, seed + 3);
  for (const t of [wearTex, crackTex, fibreTex, topWear]) t.anisotropy = aniso;
  const lampCol = new THREE.Color(lampColor[0], lampColor[1], lampColor[2]), cosOut = Math.cos(LAMP_ANGLE), cosIn = Math.cos(LAMP_ANGLE * (1 - LAMP_PENUMBRA));
  const L = LAMP_GEO, lampAt = V(DESKTOP.lamp[0], T, DESKTOP.lamp[2]);

  /** Materials for one desk (hero) or for the instanced crowd. u = shared per-desk uniform objects. */
  function materials(crowd, u = {}) {
    const dv = { value: new THREE.Vector4(u.tone ?? 0.5, u.seed ?? 0.37, wear * (u.wear ?? 1) * (FUT ? 0.03 : 1) /* v11 owner27 deskfuture */, 0.3) }, cd = crowd ? { DESK_CROWD: 1 } : {}, pool = { value: new THREE.Vector4(cosOut, cosIn, T, 0) };
    const common = { uWearTex: { value: wearTex }, uDesk: dv, uPool: pool, uGlintK: { value: opts.glintK ?? 3 } /* v11 owner27 deskfuture9: */, uPoolShot: POOL_SHOT };
    const solid = (kick, dust, extra = {}, f = FUT /* v11 owner27 deskfuture: f: the city's finish (the pen keeps its own) */) => patch(new THREE.MeshPhysicalMaterial({ vertexColors: true, normalMap: paintN, normalScale: f ? new THREE.Vector2(0.1, 0.1) : new THREE.Vector2(1.3, 1.3), roughness: 1, metalness: 0 }), 'solid',
      { defines: { ...cd, ...extra }, uniforms: { ...common, uLip: LIP_SHOT /* v11 owner27 deskfuture8: */, uPaintTex: { value: paintD }, uPaint: { value: new THREE.Vector4(0.052, 0.074, 0.034, 1) }, uSolid: { value: f ? new THREE.Vector4(kick * 0.2, dust * 0.2, 0.1, 0.2) : new THREE.Vector4(kick, dust, 1, 1) /* v11 owner27 deskfuture: (z, w: 1 as it was) */ }, uRim: { value: new THREE.Vector3(2.0, 1.25, 0.55).multiplyScalar(opts.rimGold ?? 0.2) }, uRimLv: crowd ? { value: lampCandela * lampCol.r } : (u.rimLv || { value: 1 }) /* v11 owner27 deskfuture5: */ }, ...SOLID });
    const m = {};
    m.deskSolid = solid(1, 1, crowd ? { DESK_POOL_OCC: 1, DESK_LIP: 1 } : { DESK_LIP: 1 } /* v11 owner27 deskfuture8: */); m.chairSolid = solid(1, 0.6); m.lampSolid = solid(0, 0.45, crowd ? {} : { DESK_LAMP_GLINT: 1 } /* v11 owner27 deskfuture10: */); m.pen = solid(0, 0) /* v11 owner27 deskfuture6: (the pen takes the hall's clean finish now: it was kept on the old one) */;
    m.deskTop = patch(new THREE.MeshPhysicalMaterial({ normalMap: linoN, normalScale: FUT ? new THREE.Vector2(0.08, 0.08) : new THREE.Vector2(0.9, 0.9) /* v11 owner27 deskfuture */, roughness: 1, metalness: 0 }), 'top',
      { defines: { ...cd, ...(crowd ? {} : { DESK_PAPER: 1, DESK_PEN: 1 }) }, uniforms: { ...common, uLinoTex: { value: linoD }, uTopWear: { value: u.topWear || topWear }, uLino: { value: new THREE.Vector4(0.315, 0.2, 0.102, 1 / 0.7) }, uTopTint: { value: FUT ? new THREE.Vector3(0.022, 0.024, 0.028) : new THREE.Vector3(0.040, 0.027, 0.020) }, uTopLook: { value: FUT ? new THREE.Vector4(0.1, 0.12, 0.4, 0) : new THREE.Vector4(1, 1, 1, 0) } /* v11 owner27 deskfuture */,
        uTopObj: { value: new THREE.Vector4(DESKTOP.lamp[0], DESKTOP.lamp[2], DESKTOP.plate[0], DESKTOP.plate[2]) }, uPaperX: u.paperX, uPaperL: u.paperL, uPen: u.pen, uLampV: u.lampV, uLee: u.lee || { value: 0 } /* v11 owner27 deskfuture7: */ }, ...TOP });
    m.chairVinyl = patch(new THREE.MeshPhysicalMaterial({ normalMap: leatherN, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 1, metalness: 0 }), 'vinyl',
      { defines: cd, uniforms: { ...common, uCrack: { value: crackTex }, uVinyl: { value: new THREE.Vector3(0.020, 0.017, 0.015) } }, ...VINYL });
    m.paper = patch(new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 1, metalness: 0, specularIntensity: 0.35, map: u.sheet || null }), 'paper',
      { defines: { ...cd, DESK_TRANSLUCENT: 1, ...(crowd ? {} : { DESK_PEN: 1 }) }, uniforms: { ...common, uFibre: { value: fibreTex }, uPaperTint: { value: new THREE.Vector3(1, 1, 1) }, uTrans: { value: new THREE.Vector3(0.34, 0.27, 0.19) }, uPen: u.pen, uLampV: u.lampV }, ...PAPERS });
    m.plate = patch(new THREE.MeshPhysicalMaterial({ map: u.plateTex || null, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1 }), 'plate',
      { defines: { ...cd, ...(crowd ? { DESK_ATLAS: 1 } : {}) }, uniforms: { ...common, uCell: u.cell || { value: new THREE.Vector2(1, 1) } }, ...PLATE });
    // v11 owner21 deskrich: the inventory tag's face (embossed: the plate's own bump, dark = proud)
    if (u.tagTex) m.tag = patch(new THREE.MeshPhysicalMaterial({ map: u.tagTex, roughness: 0.36, metalness: 0.8 }), 'plate', { defines: { ...cd }, uniforms: { ...common, uCell: { value: new THREE.Vector2(1, 1) } }, ...PLATE });
    m.stencil = patch(new THREE.MeshPhysicalMaterial({ map: u.stencilTex || u.plateTex || null, transparent: true, depthWrite: false, roughness: 0.85, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'stencil',
      { defines: { ...cd, ...(crowd ? { DESK_ATLAS: 1 } : {}) }, uniforms: { ...common, uCell: u.cell || { value: new THREE.Vector2(1, 1) } }, vuv: PLATE.vuv });
    m.lampGlow = patch(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, metalness: 0, transparent: true, depthWrite: false }), 'glow',
      { defines: cd, uniforms: { ...common, uGlow: { value: new THREE.Vector4(70, 0.85, lampCandela, 2.2) }, uGlowCol: u.glowCol || { value: new THREE.Vector3() }, uBulbPos: { value: L.bulb.clone() }, uBulbAxis: { value: L.d.clone() }, uStripLv: (crowd ? STRIP_SHOT : { value: (opts.strips ?? 1) * (opts.heroStrip ?? 0) }) /* v11 owner27 deskfuture7: THE FOUR CANDIDATES' OWN LAMPS SHOW NO LIT STRIP AT ALL. After round six a candidate's own bar still stood lit beside its own head whenever the lens was behind or beside it (ch_t_track, ch_f_wide, x_held_arm, g7_copy). Lowering the bar under the helmet's line would have moved the light on the sheet (19 % dimmer, longer shadows in the sheet macros); the strip is put out instead: the bar is a dark louvred head, its pool on the sheet is untouched. The crowd's far bars keep theirs (seen from behind only). ?k={"lampStrips":0}: every strip out (for the difference test). */, uBarAxis: { value: lampBarAxis() } /* v11 owner27 deskfuture6: the strip lights only towards the sitter's side of its bar (the louvre's fins lean that way): from before the desk it is dark. Local probe: with the fins alone a neighbour's bar was still a row of bright dashes beside the face in x_ten_twirl */ }, ...GLOW });
    // The glow is drawn without depth, so that the engine's depth-based occlusion does not see a deep hollow and black it out; then this lid writes the
    //   depth of a flat disc across the mouth, which is what haze, depth of field and the occlusion pass should find there.
    m.lampCap = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
    for (const k in m) m[k].userData.desk = dv;
    return m;
  }
  /** Soft contact shadow under a desk and its chair: a decal that multiplies whatever is under it. */
  const shadowGeo = new THREE.PlaneGeometry(2.1, 2.3).rotateX(-PI / 2).translate(0, 0.004, 0.24);
  const shadowMat = (inst) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: /* glsl */`varying vec3 vP; void main() { vP = position; vec4 p = vec4(position, 1.0); ${inst ? 'p = instanceMatrix * p;' : ''} gl_Position = projectionMatrix * modelViewMatrix * p; }`,
    fragmentShader: /* glsl */`varying vec3 vP;
      float box(vec2 p, vec2 c, vec2 h, float r) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
      void main() { vec2 p = vP.xz;
        float a = 0.62 * (1.0 - smoothstep(-0.10, 0.34, box(p, vec2(0.0, 0.0), vec2(0.50, 0.27), 0.03)));
        a = max(a, 0.9 * (1.0 - smoothstep(-0.02, 0.07, box(p, vec2(0.375, 0.0), vec2(0.15, 0.27), 0.01))));
        a = max(a, 0.5 * (1.0 - smoothstep(-0.05, 0.22, box(p, vec2(0.0, ${DESK.seatZ.toFixed(3)}), vec2(0.17, 0.17), 0.03))));
        for (int i = 0; i < 2; i++) a = max(a, 0.85 * (1.0 - smoothstep(0.012, 0.05, length(p - vec2(-0.503, i == 0 ? -0.262 : 0.262)))));
        gl_FragColor = vec4(vec3(1.0 - a), 1.0); }` });

  let heroSet = null, crowdSet = null, heroCount = 0;
  const info = { triangles: {}, crowdTriangles: {} };

  function hero(o = {}) {
    if (!heroSet) { heroSet = buildSet(HERO_Q); info.triangles = heroSet.tris; }
    const id = heroCount++, sd = o.seed ?? id + 1, number = o.number ?? String(1608 + id), G = heroSet.geo, group = new THREE.Group(); group.name = 'deskHero' + id;
    // per-desk canvases: number plate and a blank form
    const pc = canvas(512, 256); drawPlate(pc.getContext('2d'), 0, 0, 512, 256, number, sd, fonts.sign); const plateTex = new THREE.CanvasTexture(pc); plateTex.colorSpace = THREE.SRGBColorSpace; plateTex.anisotropy = aniso;
    const sc = canvas(768, 256); drawStencil(sc.getContext('2d'), 0, 0, 768, 256, number, sd, fonts.sign); const stencilTex = new THREE.CanvasTexture(sc); stencilTex.colorSpace = THREE.SRGBColorSpace; stencilTex.anisotropy = aniso;
    // v11 r2 hall: a LONG name is sprayed through a WIDER stencil. The stencil is 30 cm wide and a text is shrunk to fit it: KIMI K3.1 PRO and DEEPSEEK V4 PRO
    //   came out at under half the letter height of GLM 5.4 and could not be read in the shot that names them. o.stencilWide = how many times as wide (default:
    //   twice for a text of more than nine characters, else once): same height, the letters as large as the short names', centred where the stencil always was.
    const stencilWide = o.stencilWide ?? (String(number).length > 9 ? 2 : 1);
    if (stencilWide > 1) { sc.width = Math.round(768 * stencilWide); drawStencil(sc.getContext('2d'), 0, 0, sc.width, 256, number, sd, fonts.sign); stencilTex.needsUpdate = true; }
    let sheet = o.sheet || null; if (!sheet) { const fc = canvas(1184, 1680); drawForm(fc, number, fonts); sheet = new THREE.CanvasTexture(fc); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = aniso; }
    const ownTop = heroCount > 1 || o.seed !== undefined ? makeTopWear(UHD.px(2048, 4096), UHD.px(1152, 2304), seed + 31 * sd + 5) : topWear; ownTop.anisotropy = aniso;      // each hero desk has its own history of rings and scratches
    // v11 uhd: above 1080 this desk's own canvases (plate, stencil, blank form) are drawn again q times finer: each drawing is written in the units of its canvas, so only
    // the sizes change (a stencil that another piece has made wider keeps its width, times q); the wear of its top, in the line above, is made at the finer size at once
    if (UHD.q > 1) { const again = (c, draw, tex) => { c.width = UHD.px(c.width, 4096); c.height = UHD.px(c.height, 4096); draw(c); tex.needsUpdate = true; };
      again(pc, c => drawPlate(c.getContext('2d'), 0, 0, c.width, c.height, number, sd, fonts.sign), plateTex); again(sc, c => drawStencil(c.getContext('2d'), 0, 0, c.width, c.height, number, sd, fonts.sign), stencilTex);
      if (!o.sheet && sheet.image && sheet.image.getContext) again(sheet.image, c => drawForm(c, number, fonts), sheet); }
    // v11 owner21 deskrich: the inventory tag: HALDEN, the hall's property mark and a five-figure number of this desk's own
    const tc = canvas(UHD.px(624, 2048), UHD.px(240, 800)), tagTex = new THREE.CanvasTexture(tc); tagTex.colorSpace = THREE.SRGBColorSpace; tagTex.anisotropy = aniso;
    { const g = tc.getContext('2d'), w = tc.width, h = tc.height, e = h / 240, r = rng(sd * 613 + 29); g.fillStyle = '#b9b7b0'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '255,255,255' : '70,70,70'},${0.05 + r() * 0.12})`; g.lineWidth = (0.6 + r()) * e; const y = r() * h, x = r() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (20 + r() * 160) * e, y + (r() - 0.5) * 3 * e); g.stroke(); }
      g.fillStyle = '#17181a'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `600 ${52 * e}px ${fonts.sign}`; try { g.letterSpacing = `${9 * e}px`; } catch (er) { /* older canvas */ } g.fillText('HALDEN  PROPERTY', w / 2, 70 * e);
      g.font = `700 ${118 * e}px ${fonts.sign}`; try { g.letterSpacing = `${14 * e}px`; } catch (er) { /* older canvas */ } g.fillText(`D ${String(10000 + Math.floor(hash01(sd, 21) * 89999))}`, w / 2, 196 * e);
      g.strokeStyle = '#17181a'; g.lineWidth = 3 * e; g.strokeRect(10 * e, 10 * e, w - 20 * e, h - 20 * e); }
    const u = { tagTex, tone: o.tone ?? hash01(sd, 3), seed: hash01(sd, 4), wear: o.wear ?? 1, sheet, plateTex, stencilTex, topWear: ownTop, rimLv: { value: 1 } /* v11 owner27 deskfuture5: */, lee: { value: 0 } /* v11 owner27 deskfuture7: */, paperX: { value: new THREE.Vector4() }, paperL: { value: new THREE.Vector2(1, 0) }, pen: { value: [V(0, 0, 0), V(0, 1, 0)] }, lampV: { value: new THREE.Vector4(0, 0, 0, 0.0042) }, glowCol: { value: new THREE.Vector3() } };
    const M = materials(false, u), mesh = (k, parent = group, cast = true) => { const x = new THREE.Mesh(G[k], M[k]); x.name = k; x.castShadow = cast; x.receiveShadow = true; parent.add(x); return x; };
    mesh('deskSolid'); const top = mesh('deskTop', group, false); mesh('plate', group, false); if (G.tag && M.tag) mesh('tag', group, false);      // v11 owner21 deskrich: (the tag's face)
    mesh('stencil', group, false).renderOrder = 3;
    // v11 r2 hall: (the wide stencil's quad, scaled about its own centre: -0.156 m is where buildSet puts it)
    if (stencilWide > 1) { const sq = group.getObjectByName('stencil'); sq.scale.x = stencilWide; sq.position.x = -0.156 * (1 - stencilWide); }
    const chair = new THREE.Group(); chair.position.set(0, 0, DESK.seatZ); chair.rotation.y = (hash01(sd, 8) - 0.5) * 0.12; group.add(chair); mesh('chairSolid', chair); mesh('chairVinyl', chair); chair.visible = o.chair !== false;
    const lampGroup = new THREE.Group(); lampGroup.position.copy(lampAt); group.add(lampGroup); mesh('lampSolid', lampGroup); const glow = mesh('lampGlow', lampGroup, false); glow.renderOrder = 6; const lid = mesh('lampCap', lampGroup, false); lid.renderOrder = 7; lid.receiveShadow = false;
    // paper and pen
    const paper = new THREE.Mesh(paperGeometry(HERO_Q.paper, sd), M.paper); paper.name = 'paper'; paper.castShadow = paper.receiveShadow = true; paper.position.set(DESKTOP.paper[0], T, DESKTOP.paper[2]); paper.rotation.y = o.yaw ?? 0.13 + 0.1 * (hash01(sd, 9) - 0.5); group.add(paper);
    /* v11 owner27 deskfuture5: the sheet does not lie alone: a second, blank sheet of the same stock lies under it, a few millimetres out of true (7 mm to the left, 9 mm towards the sitter, 3 degrees), so the answer sheet has an edge of paper under its edge. It is the sheet's child (it goes where the sheet goes, and is hidden with it) and lies 0.14 mm over the desk, 0.14 mm under the sheet (no depth offset: with one, the local probe showed it THROUGH the sheet): nothing a hand lies on has moved. */
    /* v11 owner27 deskfuture6: THE SHEET WAS TORN FROM ITS FEED: along its right edge (the edge the sheet macros see) stand the nibs of the perforation, one every 1.27 mm, each its own width and length (0.15 to
       0.5 mm out), lying where the paper lies; where the corner curls there are none. Outside the sheet: nothing a hand lies on has moved. */
    if (FUT) { const P = [], I = [], r = rng(sd * 131 + 7), pw = PAPER_SIZE[0], ph = PAPER_SIZE[1]; let n = 0;
      for (let z = -ph / 2 + 0.003; z < ph / 2 - 0.003; z += 0.00127) { const a = paperSurf(pw / 2, z, sd), c = paperSurf(pw / 2, z + 0.0006, sd); if (a[1] > 0.0016) { r(); r(); r(); continue; } const w = 0.00035 + 0.00035 * r(), out = 0.00015 + 0.00035 * r() * r(), z0 = z + (r() - 0.5) * 0.0003;
        P.push(a[0] - 0.0001, a[1] + 0.00001, z0, a[0] + out, a[1], z0 + w * 0.25, a[0] + out * 0.8, c[1], z0 + w * 0.8, a[0] - 0.0001, c[1] + 0.00001, z0 + w); I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }
      const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ng.setIndex(I); ng.computeVertexNormals(); const nibs = new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ color: new THREE.Color(0.70, 0.66, 0.55), roughness: 0.95, side: THREE.DoubleSide })); nibs.name = 'paperNibs'; nibs.receiveShadow = true; paper.add(nibs); }
    if (FUT) { const p2 = new THREE.Mesh(new THREE.PlaneGeometry(PAPER_SIZE[0], PAPER_SIZE[1]).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: new THREE.Color(0.60, 0.565, 0.47), roughness: 0.93 })); p2.name = 'paperUnder'; p2.receiveShadow = true; p2.position.set(-0.007, 0.00014, 0.009); p2.rotation.y = 0.05; paper.add(p2); }
    const pen = new THREE.Group(); pen.name = 'penGroup'; mesh('pen', pen); group.add(pen);
    const _a = V(0, 0, 0), _b = V(0, 0, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
    /** mm from the sheet's top-left corner (x right, y down), lift in mm -> world position on the curled sheet. */
    const sheetToWorld = (xmm, ymm, lift = 0, target = V(0, 0, 0)) => { const p = paperSurf(xmm / 1000 - PAPER_SIZE[0] / 2, ymm / 1000 - PAPER_SIZE[1] / 2, sd); paper.updateWorldMatrix(true, false); return target.set(p[0], p[1] + lift / 1000, p[2]).applyMatrix4(paper.matrixWorld); };
    /** Lay the pen down on the sheet: tip at (xmm, ymm), barrel pointing at `angle` (rad, 0 = to the right of the page, positive towards the reader). */
    const restPen = (xmm = 84, ymm = 112, angle = 0.5) => {
      group.updateWorldMatrix(true, true); const tip = sheetToWorld(xmm, ymm, 0.45, _a), gi = _m.copy(group.matrixWorld).invert(); tip.applyMatrix4(gi);
      const yaw = paper.rotation.y, dir = V(Math.cos(angle), 0, Math.sin(angle)).applyAxisAngle(V(0, 1, 0), yaw), el = Math.asin((0.0043 - 0.0003) / 0.118); dir.multiplyScalar(Math.cos(el)).setY(Math.sin(el)).normalize();
      pen.position.copy(tip); pen.quaternion.setFromUnitVectors(V(0, 1, 0), dir); pen.quaternion.multiply(_q.setFromAxisAngle(V(0, 1, 0), 1.9));
    };
    /** Hold the pen in a writing attitude: tip on the sheet at (xmm, ymm) raised by liftMm, barrel `elevation` rad above the sheet, leaning towards `heading` (rad, as in restPen). */
    const writePen = (xmm, ymm, lift = 0, elevation = 0.95, heading = 0.75) => {
      group.updateWorldMatrix(true, true); const tip = sheetToWorld(xmm, ymm, lift + 0.4, _a).applyMatrix4(_m.copy(group.matrixWorld).invert());
      const dir = V(Math.cos(heading) * Math.cos(elevation), Math.sin(elevation), Math.sin(heading) * Math.cos(elevation)).applyAxisAngle(V(0, 1, 0), paper.rotation.y);
      pen.position.copy(tip); pen.quaternion.setFromUnitVectors(V(0, 1, 0), dir); pen.quaternion.multiply(_q.setFromAxisAngle(V(0, 1, 0), 2.6));
    };
    restPen();
    // the lamp: a warm spot in the bulb, its bounce off the paper, and the glow that follows the light's intensity
    const lamp = new THREE.SpotLight(lampCol, lampCandela * (o.lamp ?? 1), 5, LAMP_ANGLE, LAMP_PENUMBRA, 2); lamp.name = 'deskLamp'; lamp.position.copy(L.bulb); lamp.castShadow = o.shadow !== false;
    lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.camera.near = 0.075; lamp.shadow.camera.far = 3.2; lamp.shadow.bias = -0.00022; lamp.shadow.normalBias = 0.0006; lamp.shadow.radius = 1.6;
    lamp.target.position.copy(L.bulb).addScaledVector(L.d, 0.7); lampGroup.add(lamp, lamp.target);
    const bounce = new THREE.SpotLight(new THREE.Color(lampCol.r, lampCol.g * 0.92, lampCol.b * 0.8), 0, 2.2, 1.35, 1, 2); bounce.name = 'deskBounce'; bounce.position.set(DESKTOP.paper[0] - 0.03, T + 0.02, DESKTOP.paper[2]); bounce.target.position.set(DESKTOP.paper[0] - 0.08, T + 1, DESKTOP.paper[2] + 0.1); group.add(bounce, bounce.target);
    Object.defineProperty(bounce, 'intensity', { get: () => (lamp.visible ? lamp.intensity * 0.016 : 0), set: () => {} });
    const anchors = {}; for (const [k, p] of Object.entries({ seat: [0, DESK.seatHeight, DESK.seatZ], keyboard: [DESKTOP.keyboard[0], T, DESKTOP.keyboard[2]], monitor: [DESKTOP.monitor[0], T, DESKTOP.monitor[2]] })) { const a = new THREE.Object3D(); a.name = k; a.position.set(...p); group.add(a); anchors[k] = a; }
    anchors.paper = new THREE.Object3D(); anchors.paper.name = 'paper'; paper.add(anchors.paper);
    anchors.lampHead = new THREE.Object3D(); anchors.lampHead.name = 'lampHead'; anchors.lampHead.position.copy(L.bulb); anchors.lampHead.quaternion.setFromUnitVectors(V(0, 0, -1), L.d); lampGroup.add(anchors.lampHead);
    let floorDecal = null; if (floorShadow && o.floorShadow !== false) { floorDecal = new THREE.Mesh(shadowGeo, shadowMat(false)); floorDecal.renderOrder = 2; group.add(floorDecal); }
    // uniforms that depend on where things are right now are refreshed just before each mesh draws
    const sync = (_r, _s, camera) => {
      const k = lamp.visible ? lamp.intensity / lampCandela : 0; u.glowCol.value.set(lampCol.r * k, lampCol.g * k, lampCol.b * k); u.rimLv.value = Math.min(1, k) /* v11 owner27 deskfuture5: (the rim lives by this desk's lamp) */;
      lamp.getWorldPosition(_a).applyMatrix4(camera.matrixWorldInverse); u.lampV.value.set(_a.x, _a.y, _a.z, 0.0042);
      pen.updateWorldMatrix(true, false); u.pen.value[0].set(0, 0, 0).applyMatrix4(pen.matrixWorld).applyMatrix4(camera.matrixWorldInverse); u.pen.value[1].set(0, 0.14, 0).applyMatrix4(pen.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      const c = Math.cos(paper.rotation.y), s = Math.sin(paper.rotation.y); u.paperX.value.set(paper.position.x, paper.position.z, c, s);
      lamp.getWorldPosition(_a); lamp.target.getWorldPosition(_b); _b.sub(_a); group.updateWorldMatrix(true, false); _b.transformDirection(_m.copy(group.matrixWorld).invert()); u.paperL.value.set(_b.x, _b.z).normalize();
    };
    top.onBeforeRender = sync; paper.onBeforeRender = sync; glow.onBeforeRender = sync; { const ds = group.getObjectByName('deskSolid'); if (ds) ds.onBeforeRender = sync; } /* v11 owner27 deskfuture5: */
    const base = L.bulb.clone();
    /** Call once per sub-frame: moves the light over the bulb so shadows get a true penumbra. */
    const update = ctx => { const a = ctx.rand(40) * 2 * PI, r = Math.sqrt(ctx.rand(41)) * 0.011, s = (ctx.rand(42) - 0.5) * 0.05; _a.set(Math.cos(a) * r, s, Math.sin(a) * r).applyQuaternion(L.q); lamp.position.copy(base).add(_a); };
    return { group, lamp, bounce, paper, pen, anchors, lampGroup, chair, top, lee: u.lee /* v11 owner27 deskfuture7: */, materials: M, sheetToWorld, restPen, writePen, update, floorDecal, number, info };
  }

  function crowd(desks, o = {}) {
    if (!crowdSet) { crowdSet = buildSet(CROWD_Q); info.crowdTriangles = crowdSet.tris; }
    const list = desks.filter(d => !d.hero), n = list.length, G = crowdSet.geo, group = new THREE.Group(), slot = new Map(); group.name = 'deskCrowd'; list.forEach((d, i) => slot.set(d.index ?? i, i));
    const NX = 16, NY = 64, NH = 32, cw = 128, chh = 64, atlas = canvas(NX * cw, NY * chh), ag = atlas.getContext('2d'), atlasTex = new THREE.CanvasTexture(atlas); atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.anisotropy = aniso;
    const fc = canvas(592, 840); drawForm(fc, '0000', fonts); const sheet = new THREE.CanvasTexture(fc); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = aniso;
    const M = materials(true, { sheet, plateTex: atlasTex, cell: { value: new THREE.Vector2(1 / NX, 1 / NY) } });
    const st = list.map((d, i) => { const k = d.index ?? i, h = j => hash01(k * 7 + 13, j); return { d, k, seed: h(0), tone: h(1), gain: h(2) < (o.lampsOff ?? 0.045) ? 0 : 0.6 + 0.6 * h(3), warm: h(4), lampYaw: (h(5) - 0.5) * 0.14, paperYaw: 0.13 + (h(6) - 0.5) * 0.55, paperDx: (h(7) - 0.5) * 0.03, paperDz: (h(8) - 0.5) * 0.03,
      chairYaw: (h(9) - 0.5) * 0.16, penA: 0.3 + h(10) * 0.9, penX: 60 + h(11) * 50, penY: 90 + h(12) * 70, number: d.number ?? unitNumber(d), flick: h(13) < 0.02 ? 1 : 0 }; });
    const iCol = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), iCell = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2), iCellS = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2), meshes = {}, mats = {}, lampW = [], dirW = [], barW = [] /* v11 owner27 deskfuture */;
    const mD = new THREE.Matrix4(), mT = new THREE.Matrix4(), mR = new THREE.Matrix4(), inv = new THREE.Matrix4(), p = V(0, 0, 0), dd = V(0, 0, 0), q = new THREE.Quaternion(), Y = V(0, 1, 0);
    const deskM = s => mD.makeRotationY(s.d.rotY || 0).setPosition(s.d.x, s.d.y || 0, s.d.z);
    const frames = {       // the instance frame of each part, relative to the desk
      desk: () => mT.identity(), chair: s => mT.makeRotationY(s.chairYaw).setPosition(0, 0, DESK.seatZ), lamp: s => mT.makeRotationY(s.lampYaw).setPosition(lampAt.x, lampAt.y, lampAt.z),
      paper: s => mT.makeRotationY(s.paperYaw).setPosition(DESKTOP.paper[0] + s.paperDx, T, DESKTOP.paper[2] + s.paperDz),
      pen: s => { const yaw = s.paperYaw, lx = (s.penX / 1000 - PAPER_SIZE[0] / 2), lz = (s.penY / 1000 - PAPER_SIZE[1] / 2), c = Math.cos(yaw), sn = Math.sin(yaw), el = 0.034;
        dd.set(Math.cos(s.penA), 0, Math.sin(s.penA)).applyAxisAngle(Y, yaw).multiplyScalar(Math.cos(el)).setY(Math.sin(el)); q.setFromUnitVectors(Y, dd).multiply(new THREE.Quaternion().setFromAxisAngle(Y, 1.9));
        return mT.compose(p.set(DESKTOP.paper[0] + s.paperDx + lx * c + lz * sn, T + 0.0008, DESKTOP.paper[2] + s.paperDz - lx * sn + lz * c), q, V(1, 1, 1)); },
    };
    const parts = [['deskSolid', 'desk'], ['deskTop', 'desk'], ['plate', 'desk'], ['stencil', 'desk'], ['chairSolid', 'chair'], ['chairVinyl', 'chair'], ['lampSolid', 'lamp'], ['lampGlow', 'lamp'], ['lampCap', 'lamp'], ['paper', 'paper'], ['pen', 'pen']];
    const paperGeo = paperGeometry(CROWD_Q.paper, 3), proxy = castShadow && o.shadowProxy !== false;
    for (const [name, frame] of parts) {
      if (o.chairs === false && frame === 'chair') continue;
      const g = (name === 'paper' ? paperGeo : G[name]).clone(), im = new THREE.InstancedMesh(g, M[name], n); im.name = 'crowd_' + name; im.userData.frame = frame;
      g.setAttribute('iLampPos', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('iLampDir', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('iLampCol', iCol); if (name === 'plate') g.setAttribute('iCell', iCell); if (name === 'stencil') g.setAttribute('iCell', iCellS);
      im.castShadow = castShadow && !proxy && name !== 'lampGlow' && name !== 'lampCap' && name !== 'deskTop' && name !== 'stencil'; im.receiveShadow = receiveShadow && name !== 'lampCap'; if (name === 'lampGlow') im.renderOrder = 6; if (name === 'lampCap') im.renderOrder = 7; if (name === 'stencil') im.renderOrder = 3; meshes[name] = im; mats[name] = M[name]; group.add(im);
    }
    const place = i => {       // matrices and the lamp, as seen from each part's own frame
      const s = st[i]; deskM(s); const D0 = mD.clone(), lw = L.bulb.clone().applyMatrix4(frames.lamp(s)).applyMatrix4(D0), dw = L.d.clone().transformDirection(frames.lamp(s)).transformDirection(D0); lampW[i] = lw; dirW[i] = dw; barW[i] = lampBarAxis().transformDirection(frames.lamp(s)).transformDirection(D0); /* v11 owner27 deskfuture: the bar's line, for the ember */
      for (const name in meshes) { const im = meshes[name], m = mR.multiplyMatrices(D0, frames[im.userData.frame](s)); im.setMatrixAt(i, m); inv.copy(m).invert();
        p.copy(lw).applyMatrix4(inv); dd.copy(dw).transformDirection(inv); im.geometry.attributes.iLampPos.setXYZW(i, p.x, p.y, p.z, s.tone); im.geometry.attributes.iLampDir.setXYZW(i, dd.x, dd.y, dd.z, s.seed); }
    };
    const light = i => { const s = st[i], w = 0.8 + 0.4 * s.warm, k = lampCandela * s.gain; iCol.setXYZ(i, lampCol.r * k, lampCol.g * k * (0.9 + 0.1 * w), lampCol.b * k * w * 0.9); };
    // v11 owner21 jawhall2: the hall keeps the count (src/film/hallcount.js). lampBuilt: every desk's gain as it was built (0 = a dead bulb). lampGain: three numbers a
    //   desk (r, g, b), 1 as built: the level its lamp is at, which the flicker of the few failing bulbs (update, below) must carry too. lampRelit: 1 = a bulb that
    //   was built dead burns (at the gain it would have had). lampRGB(i): colour x candela of desk i's lamp, lit.
    const lampBuilt = Float32Array.from(st, s => s.gain), lampGain = new Float32Array(n * 3).fill(1), lampRelit = new Float32Array(n), relitGain = st.map(s => 0.6 + 0.6 * hash01(s.k * 7 + 13, 3));
    const lampRGB = i => { const s = st[i], w = 0.8 + 0.4 * s.warm, k = lampCandela * (s.gain || relitGain[i]); return [lampCol.r * k, lampCol.g * k * (0.9 + 0.1 * w), lampCol.b * k * w * 0.9]; };
    const plate = i => { const cx = i % NX, cy = Math.floor(i / NX); drawPlate(ag, cx * cw, cy * chh, cw, chh, st[i].number, st[i].k, fonts.sign); iCell.setXY(i, cx / NX, 1 - (cy + 1) / NY);
      drawStencil(ag, cx * cw, (cy + NH) * chh, cw, chh, st[i].number, st[i].k, fonts.sign); iCellS.setXY(i, cx / NX, 1 - (cy + NH + 1) / NY); };
    for (let i = 0; i < n; i++) { place(i); light(i); plate(i); }
    const flush = () => { for (const name in meshes) { const im = meshes[name]; im.instanceMatrix.needsUpdate = true; im.geometry.attributes.iLampPos.needsUpdate = true; im.geometry.attributes.iLampDir.needsUpdate = true; im.computeBoundingSphere(); im.computeBoundingBox(); } iCol.needsUpdate = true; iCell.needsUpdate = true; iCellS.needsUpdate = true; atlasTex.needsUpdate = true; };
    flush();
    let caster = null; if (proxy) { caster = new THREE.InstancedMesh(shadowProxy(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), n); caster.name = 'crowd_shadowProxy'; caster.castShadow = true; st.forEach((s, i) => caster.setMatrixAt(i, deskM(s))); caster.instanceMatrix.needsUpdate = true; caster.computeBoundingSphere(); group.add(caster); }
    let decal = null; if (floorShadow && o.floorShadow !== false) { decal = new THREE.InstancedMesh(shadowGeo, shadowMat(true), n); decal.renderOrder = 2; st.forEach((s, i) => decal.setMatrixAt(i, deskM(s))); decal.instanceMatrix.needsUpdate = true; decal.computeBoundingSphere(); group.add(decal); }
    /** Change one desk (index as in layout.allDesks): lamp (gain, 0 = off), number (plate text), paperAngle (rad), tone (0..1), lampYaw (rad). */
    function setDesk(index, f = {}) {
      const i = slot.get(index); if (i === undefined) return false; const s = st[i];
      if (f.lamp !== undefined) { s.gain = f.lamp; light(i); iCol.needsUpdate = true; }
      if (f.number !== undefined) { s.number = String(f.number); plate(i); atlasTex.needsUpdate = true; iCell.needsUpdate = true; iCellS.needsUpdate = true; }
      if (f.paperAngle !== undefined || f.tone !== undefined || f.lampYaw !== undefined) { if (f.paperAngle !== undefined) s.paperYaw = f.paperAngle; if (f.tone !== undefined) s.tone = f.tone; if (f.lampYaw !== undefined) s.lampYaw = f.lampYaw; place(i);
        for (const name in meshes) { const im = meshes[name]; im.instanceMatrix.needsUpdate = true; im.geometry.attributes.iLampPos.needsUpdate = true; im.geometry.attributes.iLampDir.needsUpdate = true; } }
      return true;
    }
    const flick = st.map((s, i) => (s.flick ? i : -1)).filter(i => i >= 0);
    /** Pure function of time: the few failing bulbs flicker. */
    function update(t) {
      if (!flick.length) return;
      // v11 owner21 jawhall2: (x lampGain, which is 1 as built; a bulb built dead burns when lampRelit says so)
      for (const i of flick) { const s = st[i], f = Math.floor(t * 24), g = hash01(f + s.k * 977, 3) < 0.12 ? 0.25 + 0.5 * hash01(f, s.k) : 1, k = lampCandela * (s.gain || (lampRelit[i] ? relitGain[i] : 0)) * g, w = 0.8 + 0.4 * s.warm; iCol.setXYZ(i, lampCol.r * k * lampGain[i * 3], lampCol.g * k * (0.9 + 0.1 * w) * lampGain[i * 3 + 1], lampCol.b * k * w * 0.9 * lampGain[i * 3 + 2]); }
      iCol.needsUpdate = true;
    }
    const lampOf = index => { const i = slot.get(index); return i === undefined ? null : { position: lampW[i], direction: dirW[i], color: [iCol.getX(i), iCol.getY(i), iCol.getZ(i)], cone: [cosOut, cosIn] }; };
    // v11 owner21 jawhall2: THE EMBERS. A lamp that has died keeps a point of orange in its bulb (the filament, going cold) while its light on the desk is all but gone: one
    //   small additive body in every bulb, coloured a desk at a time (embers.setColorAt(i, colour x radiance)). It is not drawn until the film asks for it
    //   (embers.visible): nothing of it is in any frame before a lamp has died, and no shader of the desk set is changed for it.
    const emberGeo = new THREE.SphereGeometry(1, 16, 12); if (FUT) emberGeo.scale(0.003, 0.003, LAMP_BAR - 0.01); /* v11 owner27 deskfuture: the ember of a line of light is a line, in the bar's mouth */ else emberGeo.scale(0.0048, 0.0048, 0.026);
    const embers = new THREE.InstancedMesh(emberGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), n);
    embers.name = 'crowd_embers'; embers.frustumCulled = false; embers.renderOrder = 6; embers.visible = false;
    { const m = new THREE.Matrix4(), q2 = new THREE.Quaternion(), Z = V(0, 0, 1), one = V(1, 1, 1), c0 = new THREE.Color(0, 0, 0);
      for (let i = 0; i < n; i++) { q2.setFromUnitVectors(Z, FUT ? barW[i] : dirW[i]); m.compose(p.copy(lampW[i]).addScaledVector(dirW[i], FUT ? -0.002 : -0.009) /* v11 owner27 deskfuture */, q2, one); embers.setMatrixAt(i, m); embers.setColorAt(i, c0); }
      embers.instanceMatrix.needsUpdate = true; embers.instanceColor.needsUpdate = true; }
    group.add(embers);
    return { group, update, setDesk, lampOf, count: n, meshes, materials: mats, floorDecal: decal, shadowCaster: caster, info, lampBuilt, lampGain, lampRelit, lampRGB, embers };
  }
  return { hero, crowd, info, lamp: { candela: lampCandela, color: lampCol, angle: LAMP_ANGLE, penumbra: LAMP_PENUMBRA, bulb: L.bulb.clone().add(lampAt), axis: L.d.clone() }, textures: { wearTex, crackTex, fibreTex, topWear } };
}
/** For tests and tools only. */
export const __internals = { buildSet, HERO_Q, CROWD_Q, LAMP_GEO, paperSurf, sweep, lathe, rbox, tube, Geo };
