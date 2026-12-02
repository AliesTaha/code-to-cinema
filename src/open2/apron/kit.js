// kit.js (v11 r3 open2, system `apron`). Small geometry helpers of the apron's own: bars, tubes, plates, metre UVs, a seeded hash. Nothing here knows the film.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const hsh = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _y = new THREE.Vector3(0, 1, 0), _one = new THREE.Vector3(1, 1, 1);

/** a box w (x) by h (y) by d (z), its middle at (x, y, z) */
export const box = (w, h, d, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
/** a box between two heights: from (x0, y0, z0) to (x1, y1, z1) */
export const slab = (x0, y0, z0, x1, y1, z1) => box(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** a rectangular bar from a to b: w across, h the other way (a steel angle or flat seen from a few metres) */
export function bar(a, b, w, h = w) { _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); _d.subVectors(_b, _a); const L = _d.length(); if (!(L > 1e-6)) return new THREE.BoxGeometry(w, h, 1e-4);
  const g = new THREE.BoxGeometry(w, h, L); _q.setFromUnitVectors(_z, _d.normalize()); _m.compose(_a.add(_b).multiplyScalar(0.5), _q, _one); g.applyMatrix4(_m); return g; }
/** a round tube from a to b, radius r (r1 at b), `seg` sides */
export function tube(a, b, r, seg = 8, r1 = r, open = false) { _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); _d.subVectors(_b, _a); const L = _d.length(); if (!(L > 1e-6)) return new THREE.CylinderGeometry(r1, r, 1e-4, seg);
  const g = new THREE.CylinderGeometry(r1, r, L, seg, 1, open); _q.setFromUnitVectors(_y, _d.normalize()); _m.compose(_a.add(_b).multiplyScalar(0.5), _q, _one); g.applyMatrix4(_m); return g; }
/** a tube along a polyline (straight pieces with a ball at each joint): cables, conduits, handrails */
export function pipe(points, r, seg = 6) { const parts = []; for (let i = 0; i + 1 < points.length; i++) parts.push(tube(points[i], points[i + 1], r, seg));
  for (let i = 1; i + 1 < points.length; i++) { const s = new THREE.SphereGeometry(r, seg, Math.max(3, seg >> 1)); s.translate(points[i][0], points[i][1], points[i][2]); parts.push(s); } return merge(parts); }
/** a sagging cable from a to b: `sag` metres at its middle */
export function cable(a, b, sag, r = 0.012, n = 10, seg = 5) { const pts = []; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]); } return pipe(pts, r, seg); }
/** every geometry given the same attributes (position, normal, uv), then one */
export function merge(list) { const L = list.filter(Boolean).map(g => { let x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') x.deleteAttribute(k); if (!x.attributes.normal) x.computeVertexNormals();
    if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); return x; }); return L.length ? mergeGeometries(L, false) : new THREE.BufferGeometry(); }
/** UVs in metres by the face's own direction (floors x z, walls along and up): a scanned set tiles at its real size on anything */
export function metreUV(g, k = 1) { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v; if (ay > 0.72) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); } uv[2 * i] = u * k; uv[2 * i + 1] = v * k; }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; }
export const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
/** a lattice column or girder between a and b: four chords at the corners of a rectangle (wu along `u`, wv along `v`), zig-zag lacing on its four faces every `pitch` */
export function lattice(a, b, u, v, wu, wv, pitch, chord = 0.07, lace = 0.035) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), U = new THREE.Vector3(...u).normalize(), Vv = new THREE.Vector3(...v).normalize(), L = A.distanceTo(B), n = Math.max(1, Math.round(L / pitch)), parts = [];
  const P = (su, sv, t) => { const p = A.clone().lerp(B, t).addScaledVector(U, su * wu / 2).addScaledVector(Vv, sv * wv / 2); return [p.x, p.y, p.z]; };
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) parts.push(bar(P(su, sv, 0), P(su, sv, 1), chord, chord));
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, f = i % 2 ? 1 : -1;
    for (const sv of [-1, 1]) { parts.push(bar(P(-f, sv, t0), P(f, sv, t1), lace, lace * 0.5)); parts.push(bar(P(-1, sv, t1), P(1, sv, t1), lace, lace * 0.5)); }
    for (const su of [-1, 1]) { parts.push(bar(P(su, -f, t0), P(su, f, t1), lace, lace * 0.5)); parts.push(bar(P(su, -1, t1), P(su, 1, t1), lace, lace * 0.5)); } }
  return merge(parts); }
