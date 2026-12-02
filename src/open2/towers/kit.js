// towers/kit.js (v11 towers). A small builder for the architecture of the opening: it pushes quads into ONE set of vertex arrays (one mesh, one draw call a set of
// towers). No three.js light, no texture: everything a surface needs to know rides on the vertex:
//   uv   kind 0 (a wall of cells): x = the cell's number along the wall (a real number: 12.5 = the middle of cell 12), y = metres over the tower's foot
//        every other kind: metres on the face (y = up on an upright face)
//   aK   [kind, seed, a, b]     kind 0: a = metres a cell, b = cells round the wall (or along the face)          kind 2 (glass that shines): a = the mullions' pitch (m; 0 = none), b = blink seed (0 = steady)
//   aE   [x, y, z]              kind 0: [share of the cells that are lit, share of the lit that are warm, cells from one stencilled number to the next]
//                               kind 1 (steel): [tone, roughness added, 0]       kind 2: its radiance       kind 3 (a deck, a roof): unused
// Kinds: src/open2/towers/skin.js.
import * as THREE from 'three';

export const hash = (a, b = 0) => { let h = Math.imul((a | 0) ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((b | 0) + 0x7F4A7C15, 0xC2B2AE35); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15; return (h >>> 0) / 4294967296; };

export class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.k = []; this.e = []; this.i = []; this.count = 0; this.K = [1, 0, 0, 0]; this.E = [1, 0, 0]; this.M = null; }
  /** what the next things are: kind, and the numbers that ride with it */
  set(kind, { seed = 0, a = 0, b = 0, e = [1, 0, 0] } = {}) { this.K = [kind, seed, a, b]; this.E = e; return this; }
  steel(tone = 1, rough = 0, seed = 0) { return this.set(1, { seed, e: [tone, rough, 0] }); }
  glass(rad, { mullion = 0, blink = 0 } = {}) { return this.set(2, { a: mullion, b: blink, e: rad }); }
  deck(seed = 0) { return this.set(3, { seed }); }
  /** v11 towers4: a sign: the next quad (uv = metres from its middle) is a dark plate w x h with `number` in the Register's letter, capitals `cap` m, shining at `rad` */
  sign(number, cap, w, h, rad = 2.5) { return this.set(4, { a: number, b: cap, e: [w / 2, h / 2, rad] }); }
  /** v11 towers6: the tally board (kind 5: the cast band's two lines; towers/skin.js): capitals `cap` m; the plate wants 16.5 x cap by 3.6 x cap */
  tally(cap, rad = 1.6) { return this.set(5, { a: 0, b: cap, e: [8.25 * cap * 0.62, 1.8 * cap, rad] }); }
  /** a frame for what follows: a THREE.Matrix4 (a turn and a move, no scale), or null */
  frame(m) { this.M = m; return this; }
  v(x, y, z, nx, ny, nz, u, w) { if (this.M) { const e = this.M.elements, X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14], NX = e[0] * nx + e[4] * ny + e[8] * nz, NY = e[1] * nx + e[5] * ny + e[9] * nz, NZ = e[2] * nx + e[6] * ny + e[10] * nz; x = X; y = Y; z = Z; nx = NX; ny = NY; nz = NZ; }
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, w); this.k.push(this.K[0], this.K[1], this.K[2], this.K[3]); this.e.push(this.E[0], this.E[1], this.E[2]); return this.count++; }
  tri(a, b, c) { this.i.push(a, b, c); }
  /** a quad a, b, c, d (round its edge), one normal, uv at each corner */
  quad(P, n, UV) { const a = this.v(...P[0], ...n, ...UV[0]), b = this.v(...P[1], ...n, ...UV[1]), c = this.v(...P[2], ...n, ...UV[2]), d = this.v(...P[3], ...n, ...UV[3]); this.i.push(a, b, c, a, c, d); return this; }
  /** a band of a surface of revolution round the upright axis through c = [x, z]: radius r0 at y0 to r1 at y1, `seg` facets, from angle a0 to a1 (0 = +Z, towards +X).
   *  u runs from u0 to u1 round it, v = y - base (kind 0: u = cells) or metres (u1 undefined: the arc in metres) */
  ring(c, r0, y0, r1, y1, { seg = 64, a0 = 0, a1 = 2 * Math.PI, u0 = 0, u1, base = 0, inward = false } = {}) { const sl = (r0 - r1) / Math.max(y1 - y0, 1e-6), nl = Math.hypot(1, sl), s = inward ? -1 : 1, first = this.count; if (u1 === undefined) u1 = u0 + (a1 - a0) * (r0 + r1) / 2;
    for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, sx = Math.sin(a), cz = Math.cos(a), u = u0 + (u1 - u0) * i / seg;
      this.v(c[0] + r0 * sx, y0, c[1] + r0 * cz, s * sx / nl, s * sl / nl, s * cz / nl, u, y0 - base); this.v(c[0] + r1 * sx, y1, c[1] + r1 * cz, s * sx / nl, s * sl / nl, s * cz / nl, u, y1 - base); }
    for (let i = 0; i < seg; i++) { const a = first + i * 2; this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } return this; }
  /** a flat ring (a deck, a roof, an underside) at height y between the radii r0 and r1; up = 1 or -1 */
  disc(c, r0, r1, y, { seg = 64, up = 1, a0 = 0, a1 = 2 * Math.PI } = {}) { const first = this.count;
    for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, sx = Math.sin(a), cz = Math.cos(a); this.v(c[0] + r0 * sx, y, c[1] + r0 * cz, 0, up, 0, r0 * sx, r0 * cz); this.v(c[0] + r1 * sx, y, c[1] + r1 * cz, 0, up, 0, r1 * sx, r1 * cz); }
    for (let i = 0; i < seg; i++) { const a = first + i * 2; this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } return this; }
  /** an upright wall from a = [x, z] to b = [x, z], from y0 to y1; its normal is to the RIGHT of somebody who walks from a to b seen from above with +Z up the page
   *  ((dz, -dx)); u from u0 to u1 along it, v = y - base */
  wall(a, b, y0, y1, { u0 = 0, u1, base = 0 } = {}) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), n = [dz / l, 0, -dx / l]; if (u1 === undefined) u1 = u0 + l;
    return this.quad([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], n, [[u0, y0 - base], [u1, y0 - base], [u1, y1 - base], [u0, y1 - base]]); }
  /** a box by its two corners (in the current frame); uv = metres on each face, v up on the upright faces. faces: a mask of 6 bits (x-, x+, y-, y+, z-, z+), 63 = all */
  box(x0, y0, z0, x1, y1, z1, faces = 63) {
    if (faces & 1) this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], [[z0, y0], [z1, y0], [z1, y1], [z0, y1]]);
    if (faces & 2) this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], [[z1, y0], [z0, y0], [z0, y1], [z1, y1]]);
    if (faces & 4) this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
    if (faces & 8) this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]);
    if (faces & 16) this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], [[x1, y0], [x0, y0], [x0, y1], [x1, y1]]);
    if (faces & 32) this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    return this; }
  /** a member from a to b: a square tube of side s (in the current frame) */
  strut(a, b, s) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); if (l < 1e-6) return this; const keep = this.M, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), m = new THREE.Matrix4().compose(new THREE.Vector3(a[0], a[1], a[2]), q, new THREE.Vector3(1, 1, 1));
    this.M = keep ? keep.clone().multiply(m) : m; this.box(-s / 2, 0, -s / 2, s / 2, l, s / 2, 63 & ~12); this.M = keep; return this; }
  /** a flat plate: the polygon `poly` ([[z, y], ...], convex, in the current frame's z-y plane) from x0 to x1 */
  plate(poly, x0, x1) { const n = poly.length; for (const [x, nx] of [[x0, -1], [x1, 1]]) { const f = poly.map(q => this.v(x, q[1], q[0], nx, 0, 0, q[0], q[1])); for (let i = 1; i + 1 < n; i++) this.i.push(f[0], f[i], f[i + 1]); }
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1; this.quad([[x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]]], [0, dz / l, -dy / l], [[x0, 0], [x1, 0], [x1, l], [x0, l]]); } return this; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(this.e, 3)); g.setIndex(this.i); return g; }
  get triangles() { return this.i.length / 3; }
}
/** the frame of a thing that stands on a round tower: origin on the axis through c = [x, z] at the ground, local z = out from the axis at angle `a` (0 = +Z, towards +X),
 *  local x = along the wall (to the right of somebody outside who faces it... the way the angle grows), y = up */
export function radial(c, a) { const sx = Math.sin(a), cz = Math.cos(a); return new THREE.Matrix4().makeBasis(new THREE.Vector3(cz, 0, -sx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(sx, 0, cz)).setPosition(c[0], 0, c[1]); }
