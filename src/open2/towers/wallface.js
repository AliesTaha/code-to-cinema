// towers/wallface.js (v11 towers4). THE WALL'S FACE AS A BUILDING. The wall of ten thousand slits (map.js WALL: 432 m wide, 36 floors) was a flat face with `metro`'s
// rails, ducts and four thin catwalks on it. This adds, in the towers' own steel (towers/skin.js) and without a line of `city`'s or `metro`'s geometry changed:
//   SHAFTS       eight lift shafts up the face, each in a blank strip between two columns of slits (clear of `metro`'s rails and ducts: metro/plan.js WALLFACE), 2.2 m wide,
//                from the plinth to over the parapet, lift rails on their faces, a light at every third floor, two cabins that ride
//   GALLERIES    two broad galleries (floors 18 and 27: 2.4 m deep, parapet, brackets, a soffit of low warm light), and A SOFFIT OF LIGHT UNDER `metro`'s FOUR CATWALKS
//                (floors 2, 5, 8, 12: the ones the yard sees): a fine warm line under each; the wall under every one of the six is washed warm (towers/wallcells.js `wash`)
//   THE CROWN    a cornice over the parapet with a fin a column, a lit attic band, a mast over every shaft with a small red beacon
// KEPT CLEAR: nothing within 21 m of his column (x = 0) below floor 24: the climb to his window (o2_face) sees the face it always saw. The galleries stop there; the
// soffit lines under `metro`'s walks stop where the walks do.
import { WALL } from '../map.js';
import { WALLFACE } from '../metro/plan.js';
import { hash } from './kit.js';
import * as THREE from 'three';

const COLD = [0.84, 0.92, 1.0], WARM = [1.0, 0.60, 0.24], RED = [1.0, 0.045, 0.03], mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const WALL_SHAFTS = [16.5, 40.5, 88.5, 136.5, 184.5, -13.5, -37.5, -97.5, -145.5, -193.5]      /* (16.5 and -13.5: in the yard's own frames; the climb to his window sees x = -6.5 .. 6.3 only: metro/plan.js) */, WALL_GALLERIES = [18, 27], CLEAR = 21, WASH_FROM = 11;
/** the y of every soffit that washes the wall under it (the two galleries, `metro`'s four catwalks): for wallcells.js */
export const washYs = () => [...WALL_GALLERIES.map(k => WALL.floor0 + k * WALL.pitchY - 0.3), ...WALLFACE.catwalks.map(c => c.y - 0.3)];

export function wallFace(g, life, lod = 1) { const Z = WALL.z, fy = k => WALL.floor0 + k * WALL.pitchY, top = WALL.parapet;
  // (the wall looks towards -Z: a frame whose +z is OUT of the wall, +x to the right of somebody who faces it)
  g.frame(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1)).setPosition(0, 0, Z)); const X = x => -x;      // (local x = -O2 x)
  // ---- shafts
  WALL_SHAFTS.forEach((sx, i) => { const x = X(sx); g.steel(0.42, 0.3, 60 + i).box(x - 1.1, WALL.plinth, 0, x + 1.1, top + 7, 1.7, 63 & ~4 & ~16); g.steel(1.9, -0.15).box(x - 0.7, WALL.plinth, 1.7, x - 0.52, top + 4, 1.84, 63 & ~12).box(x + 0.52, WALL.plinth, 1.7, x + 0.7, top + 4, 1.84, 63 & ~12);
    g.glass(mul(COLD, 2.4)); for (let k = 1; k < WALL.floors; k += 3) for (const s of [-1, 1]) g.box(x + s * 1.13 - 0.02, fy(k) + 1.2, 0.7, x + s * 1.13 + 0.02, fy(k) + 1.5, 1.2, s < 0 ? 1 : 2);
    g.steel(1.4, -0.05); for (const [a, b] of [[-0.9, -0.4], [0.9, 0.4]]) g.strut([x + a, top + 7, 0.6], [x + b, top + 21, 0.6], 0.22); g.strut([x - 0.4, top + 21, 0.6], [x + 0.4, top + 21, 0.6], 0.22).strut([x, top + 21, 0.6], [x, top + 27, 0.6], 0.14); g.glass(mul(RED, 30), { blink: 0.13 + 0.29 * i }).box(x - 0.16, top + 27, 0.44, x + 0.16, top + 27.35, 0.76);
    // v11 towers5: (the two shafts in the yard's own frames carry their number in the Register's letter, lit, at floor 4, and each a cabin)
    if (i === 0 || i === 5) { const y = fy(4) + 0.5; g.sign(i + 1, 0.78, 2.0, 1.2, 1.1).quad([[x - 1.0, y, 1.74], [x + 1.0, y, 1.74], [x + 1.0, y + 1.2, 1.74], [x - 1.0, y + 1.2, 1.74]], [0, 0, 1], [[-1.0, -0.6], [1.0, -0.6], [1.0, 0.6], [-1.0, 0.6]]); }
    if (i === 0 || i === 5 || i === 2 || i === 7) { const ph = hash(i, 77), span = top - WALL.plinth - 12, tri = u => { u = ((u % 2) + 2) % 2; const v = u < 1 ? u : 2 - u; return v * v * (3 - 2 * v); };
      life.movers.push({ build(m) { m.frame(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1)).setPosition(0, 0, Z)); m.steel(0.7, 0.1).box(x - 0.95, 0, 1.86, x + 0.95, 3.0, 3.1); m.glass(mul(WARM, 12), { mullion: 0.6 }).box(x - 0.98, 1.05, 2.0, x + 0.98, 2.35, 3.13, 63 & ~12 & ~16); m.frame(null); }, at: tau => ({ y: WALL.plinth + 3 + span * tri(ph * 2 + tau * 6 / span) }) }); } });
  // ---- the two galleries (not before his column below floor 24)
  for (const k of WALL_GALLERIES) { const y = fy(k), parts = k < 24 ? [[WALL.x0, -CLEAR], [CLEAR, WALL.x1]] : [[WALL.x0, WALL.x1]];
    for (const [a, b] of parts) { const x0 = Math.min(X(a), X(b)), x1 = Math.max(X(a), X(b)); g.deck(k).box(x0, y - 0.05, 0, x1, y, 2.4, 8); g.steel(0.45, 0.3, k).box(x0, y - 0.3, 2.2, x1, y, 2.4, 63 & ~8).box(x0, y - 0.3, 0, x1, y - 0.05, 0.35, 4); g.steel(0.6, 0.2, k).box(x0, y, 2.3, x1, y + 1.1, 2.4);
      g.glass(mul(WARM, 0.5), { mullion: 1.5 }).box(x0, y - 0.31, 0.35, x1, y - 0.3, 2.2, 4);
      if (lod < 2) { g.steel(1.1); for (let x = x0 + 1.5; x < x1; x += 6) g.strut([x, y - 2.6, 0], [x, y - 0.3, 2.2], 0.16); } } }
  // ---- a fine line of warm light under each of `metro`'s catwalks
  for (const c of WALLFACE.catwalks) for (const [a0, b0] of c.parts) { const a = Math.sign(a0) * Math.max(Math.abs(a0), 7.5), b = Math.sign(b0) * Math.max(Math.abs(b0), 7.5), x0 = Math.min(X(a), X(b)), x1 = Math.max(X(a), X(b)); g.glass(mul(WARM, 2.6)).box(x0 + 0.5, c.y - 0.34, 0.45, x1 - 0.5, c.y - 0.32, 0.60, 4); }
  // ---- the crown: a cornice, a fin a column, a lit attic band
  g.steel(0.45, 0.3, 71).box(X(WALL.x1), top, -0.4, X(WALL.x0), top + 2.6, 1.3, 63 & ~4); g.glass(mul(WARM, 1.2), { mullion: 3.0 }).box(X(WALL.x1), top + 0.9, 1.3, X(WALL.x0), top + 1.5, 1.32, 32);
  g.steel(0.9, 0.1); for (let i = WALL.i0; i <= WALL.i1; i += (lod < 2 ? 1 : 2)) { const x = X(i * WALL.pitchX + 1.5); g.box(x - 0.1, top + 2.6, 0.1, x + 0.1, top + 5.4 + 1.2 * hash(i, 5), 1.1, 63 & ~4); }
  g.frame(null); }
