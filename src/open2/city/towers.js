// city/towers.js (v11 r3 open2, system `city`). THE YARD'S IRON: the two searchlight towers (map.js YARD.towers: lattice, 38 m, a cabin, a searchlight on a yoke that
// follows the light table's beam), the four sodium masts (YARD.masts: 22 m, a head of four hooded floods that shine DOWN). Bodies only: the light, the beam and the
// mist are `air`'s (bible 9.3). A lamp's glass is the surface that is seen to shine: its radiance is the table's `glow` (the engine clamps a sample at 96).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { YARD } from '../map.js';

const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _Y = new THREE.Vector3(0, 1, 0);
/** A member from a to b: a square tube of side s (lattice steel is angle and tube: a box reads as both at these sizes). */
function strut(a, b, s) { _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); const d = _b.clone().sub(_a), l = d.length(), g = new THREE.BoxGeometry(s, l, s); _q.setFromUnitVectors(_Y, d.normalize()); g.applyMatrix4(_m.compose(_a.clone().add(_b).multiplyScalar(0.5), _q, new THREE.Vector3(1, 1, 1))); return g; }
const flat = gs => mergeGeometries(gs.map(g => { const c = g.index ? g.toNonIndexed() : g; c.deleteAttribute('uv'); return c; }));

/** One lattice tower at the origin: four legs that taper, a ring and two diagonals a face every bay, a ladder with hoops up one face, a cabin with a strip of lit
 *  glass, a deck with a rail. Returns { steel, glass (the cabin's lit strip), top: the yoke's pivot height }. */
function tower(h) {
  const S = [], G = [], b0 = 3.1, b1 = 1.25, bays = 9, half = y => b0 + (b1 - b0) * (y / (h - 4)), corner = (y, k) => { const r = half(y); return [(k & 1 ? 1 : -1) * r, y, (k & 2 ? 1 : -1) * r]; };
  const ht = h - 4;      // the lattice ends under the cabin
  for (let k = 0; k < 4; k++) S.push(strut(corner(0, k), corner(ht, k), 0.26));
  const order = [0, 1, 3, 2];
  for (let j = 0; j <= bays; j++) { const y = ht * j / bays; for (let e = 0; e < 4; e++) { const a = order[e], b = order[(e + 1) % 4]; S.push(strut(corner(y, a), corner(y, b), 0.13));
      if (j < bays) { const y2 = ht * (j + 1) / bays; S.push(strut(corner(y, a), corner(y2, b), 0.09), strut(corner(y, b), corner(y2, a), 0.09)); } } }
  // footings
  for (let k = 0; k < 4; k++) { const c = corner(0, k); S.push(box(1.1, 0.5, 1.1, c[0], 0.25, c[2])); }
  // the ladder up the -Z face (the face towards the fence), its hoops
  for (const dx of [-0.24, 0.24]) S.push(strut([dx, 0.3, -half(0) - 0.12], [dx, ht, -half(ht) - 0.12], 0.05));
  for (let y = 0.5; y < ht; y += 0.32) { const z = -half(y) - 0.12; S.push(box(0.48, 0.025, 0.025, 0, y, z)); }
  for (let y = 3; y < ht; y += 1.5) { const z = -half(y) - 0.12, n = 7; for (let i = 0; i < n; i++) { const a0 = Math.PI * i / n, a1 = Math.PI * (i + 1) / n; S.push(strut([0.36 * Math.cos(a0), y, z - 0.36 * Math.sin(a0)], [0.36 * Math.cos(a1), y, z - 0.36 * Math.sin(a1)], 0.03)); } }
  // the deck under the cabin, its rail; the cabin: a steel box, a strip of glass round it, a roof with an overhang
  S.push(box(4.6, 0.16, 4.6, 0, ht, 0)); for (const [x, z, w, d] of [[0, -2.3, 4.6, 0.05], [0, 2.3, 4.6, 0.05], [-2.3, 0, 0.05, 4.6], [2.3, 0, 0.05, 4.6]]) { S.push(box(w, 0.05, d, x, ht + 1.05, z), box(w, 0.05, d, x, ht + 0.55, z)); }
  for (const [x, z] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3], [0, -2.3], [0, 2.3], [-2.3, 0], [2.3, 0]]) S.push(box(0.05, 1.05, 0.05, x, ht + 0.52, z));
  S.push(box(3.0, 1.0, 3.0, 0, ht + 0.6, 0), box(3.0, 0.6, 3.0, 0, ht + 2.5, 0), box(3.6, 0.14, 3.6, 0, ht + 2.87, 0));
  for (const [x, z] of [[-1.47, -1.47], [1.47, -1.47], [-1.47, 1.47], [1.47, 1.47]]) S.push(box(0.09, 1.1, 0.09, x, ht + 1.65, z));
  for (const [x, z, w, d] of [[0, -1.49, 2.86, 0.02], [0, 1.49, 2.86, 0.02], [-1.49, 0, 0.02, 2.86], [1.49, 0, 0.02, 2.86]]) G.push(box(w, 1.1, d, x, ht + 1.65, z));
  // the searchlight's post on the roof
  S.push(box(0.3, 1.0, 0.3, 0, ht + 3.4, 0), box(0.9, 0.12, 0.9, 0, ht + 2.98, 0));
  return { steel: flat(S), glass: flat(G), top: h + 1.2 };
}
/** The searchlight: a drum on a yoke; it looks along -Z in its own space (the group is aimed with lookAt at the beam's foot). */
function searchlight() {
  const S = [], d = new THREE.CylinderGeometry(0.42, 0.36, 0.95, 28, 1, true); d.rotateX(Math.PI / 2); d.translate(0, 0, -0.1); S.push(d);
  const back = new THREE.CylinderGeometry(0.36, 0.2, 0.25, 28); back.rotateX(Math.PI / 2); back.translate(0, 0, 0.5); S.push(back);
  const rim = new THREE.TorusGeometry(0.43, 0.03, 8, 28); rim.translate(0, 0, -0.575); S.push(rim);
  for (const sx of [-1, 1]) S.push(box(0.05, 0.9, 0.12, sx * 0.5, -0.35, 0), box(0.1, 0.1, 0.1, sx * 0.46, 0, 0)); S.push(box(1.05, 0.06, 0.14, 0, -0.8, 0));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; const f = box(0.012, 0.84, 0.012, 0, 0, -0.585); f.rotateZ(a); S.push(f); }      // a guard over the glass
  const glass = new THREE.CircleGeometry(0.40, 32); glass.rotateY(Math.PI); glass.translate(0, 0, -0.55);
  return { steel: flat(S), glass: flat([glass]) };
}
/** A mast: a tapered pole on a plinth, a cross head, four hooded floods that look down; `glass` their four shining faces. */
function mast(h) {
  const S = [], G = [], pole = new THREE.CylinderGeometry(0.11, 0.2, h, 12); pole.translate(0, h / 2, 0); S.push(pole, box(0.7, 0.6, 0.7, 0, 0.3, 0), box(2.6, 0.12, 0.12, 0, h - 0.1, 0), box(0.12, 0.12, 1.0, 0, h - 0.1, 0), box(0.3, 0.5, 0.2, 0, 1.5, 0.2));
  // (the head is 1.04 m along z, no more: `metro`'s store line passes 0.7 m south of the mast at (20, 22, 52) and asked for under 1.2 m: metro/DECISIONS.md, round 2)
  for (const [x, z] of [[-1.1, 0], [-0.4, 0.30], [0.4, -0.30], [1.1, 0]]) { S.push(box(0.56, 0.2, 0.4, x, h - 0.26, z), box(0.60, 0.03, 0.44, x, h - 0.37, z)); const g = new THREE.PlaneGeometry(0.46, 0.30); g.rotateX(Math.PI / 2); g.translate(x, h - 0.372, z); G.push(g); }
  // climbing pegs
  for (let y = 2.4; y < h - 1; y += 0.45) S.push(box(0.34, 0.02, 0.02, 0, y, 0));
  return { steel: flat(S), glass: flat(G) };
}
const place = (g, x, y, z) => { const c = g.clone(); c.translate(x, y, z); return c; };

/** @returns { steel: BufferGeometry (all the fixed steel), sodium: BufferGeometry (the masts' glass), cabin: BufferGeometry (the cabins' lit strips),
 *             search: [{ group (aim it), steel, glass }], triangles } */
export function createTowers() {
  const steel = [], sodium = [], cabin = [], search = [];
  for (const T of YARD.towers) { const t = tower(T.h); steel.push(place(t.steel, T.at[0], 0, T.at[2])); cabin.push(place(t.glass, T.at[0], 0, T.at[2])); const s = searchlight(); search.push({ at: [T.at[0], T.h + 1.2, T.at[2]], steel: s.steel, glass: s.glass }); }
  for (const m of YARD.masts) { const t = mast(m[1]); steel.push(place(t.steel, m[0], 0, m[2])); sodium.push(place(t.glass, m[0], 0, m[2])); }
  const S = mergeGeometries(steel), N = mergeGeometries(sodium), C = mergeGeometries(cabin);
  return { steel: S, sodium: N, cabin: C, search, triangles: (S.attributes.position.count + N.attributes.position.count + C.attributes.position.count) / 3 };
}
