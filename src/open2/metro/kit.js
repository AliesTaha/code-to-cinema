// kit.js (v11 r3 open2, system `metro`). A BUILDER OF STEEL AND CONCRETE: everything of the city that does not move is pushed, quad by quad, into a few
// big typed arrays (one mesh per region of the city, one material for all of them: metro/mat.js). No three.js geometry is made per part and nothing is merged
// afterwards: a city of a million triangles is built in well under a second. It needs no DOM: tools load it in node (clearance against the route, counts).
//
//   const g = new Geo('bridge');  g.mat(M.steel);  g.box(x0, y0, z0, x1, y1, z1);  g.tube(a, b, r, 6);  ...  const mesh = g.mesh(material)
//
// Per vertex: position (O2 metres), normal, uv (METRES across the face: the material turns them into its tiles), and what the surface is:
//   aCol  rgb = a tint over the material's own colour, a = KIND (see KIND)
//   aAux  x = roughness (x 0.5: 0.5 is the texture's own), y = metalness, z = rust and dirt (0 clean .. 1), w = how much of the sky and the moon it sees (0 under a deck .. 1)
//   aEm   rgb x (a x 128) = the radiance it shines with (a lamp's glass, a lit pane)
//   aLit  rgb x 64 = irradiance baked from the city's own lamps, the yard's bounce and the wall's glow (metro/lamps.js bake); a = what THE EYE's face throws on it (x 64, as a share of the light table's white)
//   aW    (round 2) for a lamp's glass only: xyz = the vertex's offset from the glass's own axis (or from its middle), w = the half of its thinnest size, metres (negative: a round glass, grown
//         about its middle). The material's vertex shader grows a glass that would be under three pixels across and dims it by the same share (mat.js): a thin emitter that crosses the pixel rows
//         in a moving frame is a ladder of dark lines in this engine (the critic's finding 2)
import * as THREE from 'three';

export const KIND = { concrete: 0, steel: 1, galv: 2, glass: 3, facade: 4, grate: 5, enamel: 6, mesh: 7, lamp: 8, rubber: 9, paint: 10 };

/** Materials by name: [tint r, g, b, kind, roughness scale, metalness, rust]. The tint multiplies the kind's own texture. */
export const M = {
  concrete: [0.92, 0.96, 1.0, KIND.concrete, 0.5, 0, 0.4], concreteDark: [0.58, 0.60, 0.64, KIND.concrete, 0.5, 0, 0.65], concretePale: [1.18, 1.2, 1.2, KIND.concrete, 0.5, 0, 0.25],
  steel: [0.52, 0.60, 0.70, KIND.steel, 0.5, 0, 0.24], steelDark: [0.30, 0.32, 0.35, KIND.steel, 0.5, 0, 0.3], steelRust: [0.75, 0.66, 0.58, KIND.steel, 0.55, 0, 0.9], steelPale: [0.95, 0.97, 1.0, KIND.steel, 0.5, 0, 0.25],
  yellow: [1.05, 0.86, 0.42, KIND.steel, 0.5, 0, 0.6],          // hazard paint: handrails' ends, crane hooks (the script's warm, worn: never bright)
  galv: [0.9, 0.93, 0.95, KIND.galv, 0.5, 1, 0.25], galvDark: [0.5, 0.52, 0.54, KIND.galv, 0.55, 1, 0.45],
  black: [0.16, 0.17, 0.18, KIND.steel, 0.5, 0, 0.15], rubber: [0.10, 0.10, 0.11, KIND.rubber, 0.7, 0, 0.1],
  glass: [0.5, 0.55, 0.6, KIND.glass, 0.1, 0, 0], grate: [0.55, 0.58, 0.62, KIND.grate, 0.5, 0.6, 0.4], mesh: [0.7, 0.72, 0.75, KIND.mesh, 0.5, 0.8, 0.3],
  paint: [1.0, 0.98, 0.9, KIND.paint, 0.5, 0, 0.45], paintYellow: [1.25, 0.92, 0.32, KIND.paint, 0.5, 0, 0.5],      // stencilled paint (a sign: metro/signs.js): only where the atlas says
  lamp: [1.0, 1.0, 1.0, KIND.lamp, 0.4, 0, 0],                 // a lamp's glass (give it its radiance with .glow())
  enamel: [1.0, 1.0, 1.0, KIND.enamel, 0.35, 0, 0.2], facade: [0.8, 0.8, 0.82, KIND.facade, 0.5, 0, 0.5], facadeDark: [0.5, 0.5, 0.53, KIND.facade, 0.5, 0, 0.6] };

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class Geo {
  constructor(name, cap = 1 << 15) { this.name = name; this.n = 0; this.ni = 0; this.cap = cap; this.icap = cap * 2;
    this.pos = new Float32Array(cap * 3); this.nor = new Int8Array(cap * 3); this.uv = new Float32Array(cap * 2); this.col = new Uint8Array(cap * 4); this.aux = new Uint8Array(cap * 4); this.em = new Uint8Array(cap * 4); this.wd = new Float32Array(cap * 4);
    this.idx = new Uint32Array(this.icap); this.m = M.steel; this.e = [0, 0, 0, 0]; this.sky = 1; this.T = null; this.flip = false; }
  _grow(nv, ni) { if (this.n + nv > this.cap) { let c = this.cap; while (this.n + nv > c) c *= 2; const g = (A, k) => { const B = new A.constructor(c * k); B.set(A.subarray(0, this.n * k)); return B; };
      this.pos = g(this.pos, 3); this.nor = g(this.nor, 3); this.uv = g(this.uv, 2); this.col = g(this.col, 4); this.aux = g(this.aux, 4); this.em = g(this.em, 4); this.wd = g(this.wd, 4); this.cap = c; }
    if (this.ni + ni > this.icap) { let c = this.icap; while (this.ni + ni > c) c *= 2; const B = new Uint32Array(c); B.set(this.idx.subarray(0, this.ni)); this.idx = B; this.icap = c; } }
  /** the material of what is pushed next: a row of M, or its name */
  mat(m) { this.m = typeof m === 'string' ? M[m] : m; if (!this.m) throw new Error('metro kit: no such material: ' + m); this.e = [0, 0, 0, 0]; return this; }
  /** ... and it shines: colour (peak 1) and radiance (up to 127) */
  glow(rgb, radiance) { this.e = [rgb[0], rgb[1], rgb[2], Math.min(radiance / 128, 1)]; return this; }
  /** (round 2) the vertices pushed since `n0` are ONE LAMP'S GLASS: c = a point on its axis (or its middle), a = its axis (unit, O2; null: a round glass), r = the half of its thinnest
   *  size (m). In O2 metres as built (after any .at() transform). The material never lets it be under three pixels across (it grows across its axis, and dims). */
  thin(n0, c, a, r) { const P = this.pos, W = this.wd; for (let i = n0; i < this.n; i++) { let dx = P[i * 3] - c[0], dy = P[i * 3 + 1] - c[1], dz = P[i * 3 + 2] - c[2]; if (a) { const t = dx * a[0] + dy * a[1] + dz * a[2]; dx -= a[0] * t; dy -= a[1] * t; dz -= a[2] * t; }
      W[i * 4] = dx; W[i * 4 + 1] = dy; W[i * 4 + 2] = dz; W[i * 4 + 3] = a ? r : -r; } return this; }
  /** how much of the sky and the moon the next parts see (0 = under a deck) */
  seen(s) { this.sky = s; return this; }
  /** a transform for what is pushed next (a THREE.Matrix4 in O2 metres), or null */
  at(m) { this.T = m; return this; }
  _vert(x, y, z, nx, ny, nz, u, v) { const i = this.n++, m = this.m, e = this.e;
    if (this.T) { _v.set(x, y, z).applyMatrix4(this.T); x = _v.x; y = _v.y; z = _v.z; _n.set(nx, ny, nz).transformDirection(this.T); nx = _n.x; ny = _n.y; nz = _n.z; }
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.nor[i * 3] = Math.round(nx * 127); this.nor[i * 3 + 1] = Math.round(ny * 127); this.nor[i * 3 + 2] = Math.round(nz * 127); this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
    this.col[i * 4] = Math.min(255, m[0] * 128); this.col[i * 4 + 1] = Math.min(255, m[1] * 128); this.col[i * 4 + 2] = Math.min(255, m[2] * 128); this.col[i * 4 + 3] = m[3] * 17;      // (tint x 0.5 so that it may brighten; kind x 17 = kind / 15)
    this.aux[i * 4] = m[4] * 255; this.aux[i * 4 + 1] = m[5] * 255; this.aux[i * 4 + 2] = m[6] * 255; this.aux[i * 4 + 3] = this.sky * 255;
    this.em[i * 4] = e[0] * 255; this.em[i * 4 + 1] = e[1] * 255; this.em[i * 4 + 2] = e[2] * 255; this.em[i * 4 + 3] = e[3] * 255; return i; }
  /** a quad a, b, c, d (counter-clockwise seen from its front), each [x, y, z]; its normal is computed; uv in metres along a->b and a->d. `sub` = the longest
   *  piece it may be cut into (so that light baked at its corners has somewhere to be). */
  quad(a, b, c, d, sub = 0, u0 = 0, v0 = 0) {
    _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); _d.set(d[0], d[1], d[2]); _e1.subVectors(_b, _a); _e2.subVectors(_d, _a); const lu = _e1.length(), lv = _e2.length(); _n.crossVectors(_e1, _e2).normalize(); const nx = _n.x, ny = _n.y, nz = _n.z;
    const nu = sub > 0 ? Math.max(1, Math.ceil(lu / sub)) : 1, nv = sub > 0 ? Math.max(1, Math.ceil(lv / sub)) : 1; this._grow((nu + 1) * (nv + 1), nu * nv * 6); const base = this.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, w0 = (1 - s) * (1 - t), w1 = s * (1 - t), w2 = s * t, w3 = (1 - s) * t;
      this._vert(a[0] * w0 + b[0] * w1 + c[0] * w2 + d[0] * w3, a[1] * w0 + b[1] * w1 + c[1] * w2 + d[1] * w3, a[2] * w0 + b[2] * w1 + c[2] * w2 + d[2] * w3, nx, ny, nz, u0 + s * lu, v0 + t * lv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = base + j * (nu + 1) + i, q = p + nu + 1; const I = this.idx; let k = this.ni; I[k++] = p; I[k++] = p + 1; I[k++] = q + 1; I[k++] = p; I[k++] = q + 1; I[k++] = q; this.ni = k; }
    return this; }
  /** a painted sign: the quad a, b, c, d (a = its lower left as it is read, b lower right, c upper right, d upper left), its cell in the atlas [u0, v0, u1, v1] (metro/signs.js) */
  decal(a, b, c, d, rect) { _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); _d.set(d[0], d[1], d[2]); _e1.subVectors(_b, _a); _e2.subVectors(_d, _a); _n.crossVectors(_e1, _e2).normalize(); const nx = _n.x, ny = _n.y, nz = _n.z; this._grow(4, 6); const p = this.n;
    this._vert(a[0], a[1], a[2], nx, ny, nz, rect[0], rect[1]); this._vert(b[0], b[1], b[2], nx, ny, nz, rect[2], rect[1]); this._vert(c[0], c[1], c[2], nx, ny, nz, rect[2], rect[3]); this._vert(d[0], d[1], d[2], nx, ny, nz, rect[0], rect[3]);
    const I = this.idx; let k = this.ni; I[k++] = p; I[k++] = p + 1; I[k++] = p + 2; I[k++] = p; I[k++] = p + 2; I[k++] = p + 3; this.ni = k; return this; }
  /** an axis-aligned box. faces: bits 1 -x, 2 +x, 4 -y, 8 +y, 16 -z, 32 +z (63 = all). sub: see quad. */
  box(x0, y0, z0, x1, y1, z1, faces = 63, sub = 0) {
    if (x1 < x0) [x0, x1] = [x1, x0]; if (y1 < y0) [y0, y1] = [y1, y0]; if (z1 < z0) [z0, z1] = [z1, z0];
    if (faces & 1) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], sub, z0, y0);      // -x: u runs along +z
    if (faces & 2) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], sub, -z1, y0);
    if (faces & 4) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], sub, x0, z0);       // -y (a soffit): u along x, v along z
    if (faces & 8) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], sub, x0, -z1);
    if (faces & 16) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], sub, -x1, y0);    // -z (it looks at the lens): u along -x
    if (faces & 32) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], sub, x0, y0);
    return this; }
  /** (round 2) an upright prism with chamfered corners (a cast pier, a column): the box x0 .. x1, z0 .. z1 from y0 to y1, its four corners cut by `ch`; no top, no bottom */
  prism(x0, z0, x1, z1, y0, y1, ch = 0.1, sub = 0) { const P = [[x1 - ch, z0], [x0 + ch, z0], [x0, z0 + ch], [x0, z1 - ch], [x0 + ch, z1], [x1 - ch, z1], [x1, z1 - ch], [x1, z0 + ch]]; let u = 0;
    for (let i = 0; i < 8; i++) { const a = P[i], b = P[(i + 1) % 8]; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], sub, u, y0); u += Math.hypot(b[0] - a[0], b[1] - a[1]); } return this; }
  /** (round 3) an upright shaft of any plan: P = [[x, z], ...] round it in prism()'s own order (seen from above with +z up and +x right: clockwise), from y0 to y1; no top, no bottom */
  shaft(P, y0, y1, sub = 0) { let u = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], sub, u, y0); u += Math.hypot(b[0] - a[0], b[1] - a[1]); } return this; }
  /** (round 3, the critic's "the piers are still plain slabs") A CAST PIER: the box x0 .. x1, z0 .. z1 from y0 to y1, its corners cut by `ch` (its two ends are noses), and on
   *  each long face (they look along x) a panel sunk `dp` deep between y = pa and y = pb, `pm` metres in from each nose, with splayed sides and its two ledges: the shutter's own shape */
  pier(x0, z0, x1, z1, y0, y1, { ch = 0.16, dp = 0.05, pm = 0.42, pa = 1.15, pb = null, sub = 0 } = {}) { pb = pb ?? y1 - 0.55;
    const plain = [[x1 - ch, z0], [x0 + ch, z0], [x0, z0 + ch], [x0, z1 - ch], [x0 + ch, z1], [x1 - ch, z1], [x1, z1 - ch], [x1, z0 + ch]], za = z0 + ch + pm, zb = z1 - ch - pm;
    if (!(dp > 0) || zb - za < 0.3 || pb - pa < 0.5) return this.shaft(plain, y0, y1, sub);
    const sunk = [[x1 - ch, z0], [x0 + ch, z0], [x0, z0 + ch], [x0, za], [x0 + dp, za + dp], [x0 + dp, zb - dp], [x0, zb], [x0, z1 - ch], [x0 + ch, z1], [x1 - ch, z1], [x1, z1 - ch], [x1, zb], [x1 - dp, zb - dp], [x1 - dp, za + dp], [x1, za], [x1, z0 + ch]];
    this.shaft(plain, y0, pa, sub).shaft(sunk, pa, pb, sub).shaft(plain, pb, y1, sub);
    // the panels' ledges: the lower one looks up (it holds the rain), the upper one down
    for (const [xa, xb] of [[x0, x0 + dp], [x1 - dp, x1]]) {      // (the splays' corners are left square: 5 cm)
      this.quad([xa, pa, zb], [xb, pa, zb], [xb, pa, za], [xa, pa, za]); this.quad([xa, pb, za], [xb, pb, za], [xb, pb, zb], [xa, pb, zb]); }
    return this; }
  /** a box given by its middle and its size */
  cbox(cx, cy, cz, w, h, d, faces = 63, sub = 0) { return this.box(cx - w / 2, cy - h / 2, cz - d / 2, cx + w / 2, cy + h / 2, cz + d / 2, faces, sub); }
  /** a round member from a to b: radius r (r1 at b if given), n sides, smooth; caps: 0 none, 1 at a, 2 at b, 3 both */
  tube(a, b, r, n = 6, caps = 0, r1 = r) {
    _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); _c.subVectors(_b, _a); const L = _c.length(); if (L < 1e-6) return this; _c.multiplyScalar(1 / L);
    _e1.crossVectors(Math.abs(_c.y) > 0.99 ? _d.set(1, 0, 0) : UP, _c).normalize(); _e2.crossVectors(_c, _e1);
    const e1 = [_e1.x, _e1.y, _e1.z], e2 = [_e2.x, _e2.y, _e2.z], ax = [_c.x, _c.y, _c.z]; this._grow((n + 1) * 2 + (caps ? (n + 1) * 2 : 0), n * 6 + (caps ? n * 6 : 0)); const base = this.n, circ = 2 * Math.PI * r;
    for (let k = 0; k < 2; k++) { const P = k ? b : a, rr = k ? r1 : r; for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI, cs = Math.cos(t), sn = Math.sin(t), nx = e1[0] * cs + e2[0] * sn, ny = e1[1] * cs + e2[1] * sn, nz = e1[2] * cs + e2[2] * sn;
        this._vert(P[0] + nx * rr, P[1] + ny * rr, P[2] + nz * rr, nx, ny, nz, i / n * circ, k * L); } }
    for (let i = 0; i < n; i++) { const p = base + i, q = base + n + 1 + i, I = this.idx; let k = this.ni; I[k++] = p; I[k++] = p + 1; I[k++] = q + 1; I[k++] = p; I[k++] = q + 1; I[k++] = q; this.ni = k; }
    for (let k = 0; k < 2; k++) if (caps & (k + 1)) { const P = k ? b : a, rr = k ? r1 : r, s = k ? 1 : -1, c0 = this.n; this._vert(P[0], P[1], P[2], ax[0] * s, ax[1] * s, ax[2] * s, 0, 0);
      for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI, cs = Math.cos(t), sn = Math.sin(t); this._vert(P[0] + (e1[0] * cs + e2[0] * sn) * rr, P[1] + (e1[1] * cs + e2[1] * sn) * rr, P[2] + (e1[2] * cs + e2[2] * sn) * rr, ax[0] * s, ax[1] * s, ax[2] * s, cs * rr, sn * rr); }
      for (let i = 0; i < n; i++) { const I = this.idx; let q = this.ni; if (k) { I[q++] = c0; I[q++] = c0 + 1 + i; I[q++] = c0 + 1 + (i + 1) % n; } else { I[q++] = c0; I[q++] = c0 + 1 + (i + 1) % n; I[q++] = c0 + 1 + i; } this.ni = q; } }
    return this; }
  /** a run of round members through points (pipes with bends, cables) */
  run(pts, r, n = 6) { for (let i = 0; i + 1 < pts.length; i++) this.tube(pts[i], pts[i + 1], r, n, 0); return this; }
  /** a cable hanging from a to b with `sag` metres at its middle (a parabola, `seg` pieces) */
  cable(a, b, sag, r = 0.02, seg = 8, n = 4) { let p = a; for (let i = 1; i <= seg; i++) { const t = i / seg, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; this.tube(p, q, r, n, 0); p = q; } return this; }
  /** a square member (a box) from a to b: w wide (across), h deep; `up` = which way its depth lies ([x, y, z], default: as near +Y as it can) */
  bar(a, b, w, h = w, up = null, caps = false) {
    _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); _c.subVectors(_b, _a); const L = _c.length(); if (L < 1e-6) return this; _c.multiplyScalar(1 / L);
    if (up) _d.set(up[0], up[1], up[2]); else _d.copy(Math.abs(_c.y) > 0.99 ? _e2.set(0, 0, 1) : UP); _e1.crossVectors(_d, _c).normalize(); _e2.crossVectors(_c, _e1);
    const s = [_e1.x * w / 2, _e1.y * w / 2, _e1.z * w / 2], u = [_e2.x * h / 2, _e2.y * h / 2, _e2.z * h / 2], P = (o, i, j) => [o[0] + i * s[0] + j * u[0], o[1] + i * s[1] + j * u[1], o[2] + i * s[2] + j * u[2]];
    this.quad(P(a, -1, -1), P(b, -1, -1), P(b, -1, 1), P(a, -1, 1)); this.quad(P(a, 1, 1), P(b, 1, 1), P(b, 1, -1), P(a, 1, -1)); this.quad(P(a, -1, 1), P(b, -1, 1), P(b, 1, 1), P(a, 1, 1)); this.quad(P(a, 1, -1), P(b, 1, -1), P(b, -1, -1), P(a, -1, -1));
    if (caps) { this.quad(P(a, -1, -1), P(a, -1, 1), P(a, 1, 1), P(a, 1, -1)); this.quad(P(b, -1, -1), P(b, 1, -1), P(b, 1, 1), P(b, -1, 1)); }
    return this; }
  /** an I-beam from a to b: depth h (along `up`), flange width w, flange thickness tf, web thickness tw */
  ibeam(a, b, h, w, tf = 0.03, tw = 0.02, up = null) {
    _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); _c.subVectors(_b, _a).normalize(); if (up) _d.set(up[0], up[1], up[2]); else _d.copy(Math.abs(_c.y) > 0.99 ? _e2.set(0, 0, 1) : UP);
    _e1.crossVectors(_d, _c).normalize(); _e2.crossVectors(_c, _e1); const u = [_e2.x, _e2.y, _e2.z], o = (p, k) => [p[0] + u[0] * k, p[1] + u[1] * k, p[2] + u[2] * k], k = (h - tf) / 2;
    this.bar(o(a, k), o(b, k), w, tf, u); this.bar(o(a, -k), o(b, -k), w, tf, u); this.bar(a, b, tw, h - 2 * tf, u); return this; }
  /** a lattice member from a to b (a mast, a jib, a truss): four chords w x d apart, braced every `bay` metres; chord and brace radius; n sides */
  lattice(a, b, w, d, bay, rc = 0.06, rb = 0.035, n = 4, up = null) {
    _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); _c.subVectors(_b, _a); const L = _c.length(); _c.multiplyScalar(1 / L); if (up) _d.set(up[0], up[1], up[2]); else _d.copy(Math.abs(_c.y) > 0.99 ? _e2.set(0, 0, 1) : UP);
    _e1.crossVectors(_d, _c).normalize(); _e2.crossVectors(_c, _e1); const ax = [_c.x, _c.y, _c.z], s = [_e1.x * w / 2, _e1.y * w / 2, _e1.z * w / 2], u = [_e2.x * d / 2, _e2.y * d / 2, _e2.z * d / 2];
    const P = (t, i, j) => [a[0] + ax[0] * t + i * s[0] + j * u[0], a[1] + ax[1] * t + i * s[1] + j * u[1], a[2] + ax[2] * t + i * s[2] + j * u[2]], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [i, j] of C) this.tube(P(0, i, j), P(L, i, j), rc, n);
    const nb = Math.max(1, Math.round(L / bay)); for (let k = 0; k < nb; k++) { const t0 = k / nb * L, t1 = (k + 1) / nb * L; for (let f = 0; f < 4; f++) { const c0 = C[f], c1 = C[(f + 1) % 4], z = (k + f) % 2; this.tube(P(t0, ...(z ? c0 : c1)), P(t1, ...(z ? c1 : c0)), rb, 3); if (k === 0 || rb > 0.05) this.tube(P(t0, ...c0), P(t0, ...c1), rb, 3); } }
    for (let f = 0; f < 4; f++) this.tube(P(L, ...C[f]), P(L, ...C[(f + 1) % 4]), rb, 3);
    return this; }
  /** a railing from a to b (level or sloping): posts every `pitch`, `rails` round rails up to height h */
  railing(a, b, h = 1.1, pitch = 1.5, rails = 3, r = 0.022, n = 4) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), np = Math.max(1, Math.round(L / pitch));
    for (let k = 0; k <= np; k++) { const t = k / np, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; this.tube(p, [p[0], p[1] + h, p[2]], r * 1.25, n); }
    for (let k = 1; k <= rails; k++) { const y = h * k / rails; this.tube([a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], r, n); }
    return this; }
  /** a ladder from a to b: two stiles w apart (across `side`), rungs every 0.3 m */
  ladder(a, b, w = 0.45, side = [1, 0, 0], r = 0.018) { const s = [side[0] * w / 2, side[1] * w / 2, side[2] * w / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), nr = Math.floor(L / 0.3);
    for (const k of [-1, 1]) this.tube([a[0] + k * s[0], a[1] + k * s[1], a[2] + k * s[2]], [b[0] + k * s[0], b[1] + k * s[1], b[2] + k * s[2]], r * 1.2, 4);
    for (let i = 1; i < nr; i++) { const t = i / nr, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; this.tube([p[0] - s[0], p[1] - s[1], p[2] - s[2]], [p[0] + s[0], p[1] + s[1], p[2] + s[2]], r, 3); }
    return this; }
  /** an upright cylinder (a tank, a stack, a column): centre of its foot, radius, height, sides; r1 = radius at the top; a cap on top */
  drum(c, r, h, n = 16, r1 = r, cap = true, sub = 0) { const ny = sub > 0 ? Math.max(1, Math.ceil(h / sub)) : 1; this._grow((n + 1) * (ny + 1) + (cap ? n + 1 : 0), n * ny * 6 + (cap ? n * 3 : 0)); const base = this.n, sl = (r - r1) / h;
    for (let j = 0; j <= ny; j++) { const t = j / ny, rr = r + (r1 - r) * t; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, cs = Math.cos(a), sn = Math.sin(a), il = 1 / Math.hypot(1, sl); this._vert(c[0] + cs * rr, c[1] + h * t, c[2] + sn * rr, cs * il, sl * il, sn * il, a * r, h * t); } }
    for (let j = 0; j < ny; j++) for (let i = 0; i < n; i++) { const p = base + j * (n + 1) + i, q = p + n + 1, I = this.idx; let k = this.ni; I[k++] = p; I[k++] = q + 1; I[k++] = p + 1; I[k++] = p; I[k++] = q; I[k++] = q + 1; this.ni = k; }
    if (cap) { const c0 = this.n; this._vert(c[0], c[1] + h, c[2], 0, 1, 0, 0, 0); for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; this._vert(c[0] + Math.cos(a) * r1, c[1] + h, c[2] + Math.sin(a) * r1, 0, 1, 0, Math.cos(a) * r1, Math.sin(a) * r1); }
      for (let i = 0; i < n; i++) { const I = this.idx; let k = this.ni; I[k++] = c0; I[k++] = c0 + 1 + (i + 1) % n; I[k++] = c0 + 1 + i; this.ni = k; } }
    return this; }
  /** a ball (a tank's head, a lamp's globe): centre, radius, n sides; `half` = only the upper half */
  ball(c, r, n = 10, half = false, sy = 1) { const m = Math.max(3, Math.round(n / 2)), rows = half ? Math.ceil(m / 2) : m; this._grow((n + 1) * (rows + 1), n * rows * 6); const base = this.n;
    for (let j = 0; j <= rows; j++) { const ph = j / m * Math.PI, sp = Math.sin(ph), cp = Math.cos(ph); for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; this._vert(c[0] + r * sp * Math.cos(a), c[1] + r * cp * sy, c[2] + r * sp * Math.sin(a), sp * Math.cos(a), cp, sp * Math.sin(a), a * r, ph * r); } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const p = base + j * (n + 1) + i, q = p + n + 1, I = this.idx; let k = this.ni; I[k++] = p; I[k++] = p + 1; I[k++] = q + 1; I[k++] = p; I[k++] = q + 1; I[k++] = q; this.ni = k; }
    return this; }
  /** (round 2) a ready-made mesh, placed by T (a THREE.Matrix4, O2 metres): tpl = { pos Float32Array (x3), nor Float32Array (x3), mat: Uint8Array (one index into `mats` a vertex), idx Uint32Array,
   *  mats: [rows of M] }. Its vertices take `this.sky`; uv = its own position (metres). */
  pushMesh(tpl, T, tint = null) { const nv = tpl.pos.length / 3, ni = tpl.idx.length; this._grow(nv, ni); const base = this.n, keepM = this.m, keepE = this.e, keepT = this.T; this.T = T; this.e = [0, 0, 0, 0];
    for (let i = 0; i < nv; i++) { const m = tpl.mats[tpl.mat[i]]; this.m = tint && m[3] === KIND.enamel ? [m[0] * tint[0], m[1] * tint[1], m[2] * tint[2], m[3], m[4], m[5], m[6]] : m; this._vert(tpl.pos[i * 3], tpl.pos[i * 3 + 1], tpl.pos[i * 3 + 2], tpl.nor[i * 3], tpl.nor[i * 3 + 1], tpl.nor[i * 3 + 2], tpl.pos[i * 3] + tpl.pos[i * 3 + 2], tpl.pos[i * 3 + 1]); }
    const I = this.idx; let k = this.ni; for (let i = 0; i < ni; i++) I[k++] = base + tpl.idx[i]; this.ni = k; this.m = keepM; this.e = keepE; this.T = keepT; return this; }
  get triangles() { return this.ni / 3; }
  /** the THREE.BufferGeometry of what was pushed (typed arrays cut to size; `lit` = Uint16Array of the baked light, 4 per vertex, or none) */
  geometry(lit = null) { const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 3), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true)); g.setAttribute('aAux', new THREE.BufferAttribute(this.aux.slice(0, n * 4), 4, true)); g.setAttribute('aEm', new THREE.BufferAttribute(this.em.slice(0, n * 4), 4, true));
    g.setAttribute('aLit', new THREE.BufferAttribute(lit || new Uint16Array(n * 4), 4, true)); g.setAttribute('aW', new THREE.BufferAttribute(this.wd.slice(0, n * 4), 4)); g.setIndex(new THREE.BufferAttribute(this.idx.slice(0, this.ni), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
  mesh(material, lit = null) { const m = new THREE.Mesh(this.geometry(lit), material); m.name = 'open2-metro-' + this.name; m.matrixAutoUpdate = false; return m; }
}

/** a stable number in [0, 1) from integers */
export const hash = (a, b = 0) => { let h = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; };
