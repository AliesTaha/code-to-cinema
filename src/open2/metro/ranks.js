// ranks.js (v11 r3 open2, system `metro`). BESIDE THE YARD, left and right, in ranks going back (|x| from 40.5 out): A CITY ON STILTS. The yard's files may march
// as far out as |x| = 91 (map.js YARD.files), so from 40.5 to 94 everything stands on a deck 9.6 m up, on columns that stand between the files' lines and
// clear of the three cross lanes (z = 30, 44, 58): under it the files and the carriers pass; on it, rank by rank:
//   1  RACK HALLS: four storeys of stored units behind mesh, facing the yard (they are `metro`'s own and do not move);
//   2  stacked blocks with lit slits, cooling drums (their steam: metro/steam.js), tanks;
//   3  taller blocks, masts with floods, a tower crane on each side;
//   and beyond the deck, to the wall's wings: great dark blocks on the ground.
// The two great screens of the map stand on it: `review` on the right over the rack halls, `count` on the left on three masts.
import { CITY, WALL } from '../map.js';
import { SCREENS, SOLIDS, BRIDGE, RAIL, RACK } from './plan.js';
import { FIX } from './lamps.js';
import { label } from './signs.js';
import * as THREE from 'three';
import { hash } from './kit.js';
import { unit } from './unit.js';

export const DECK = { xi: 40.5, xo: 94, y: 9.6, t: 0.6, slabs: [[9.5, 28.6], [31.4, 42.6], [49.6, 56.6], [64.6, 75.0]] };
const colX = s => (s > 0 ? [43.75, 52.75, 61.75, 70.75, 79.75, 88.75] : [-41.75, -50.75, -59.75, -68.75, -77.75, -86.75]);
/** where the cooling drums stand (for metro/steam.js): [x, y of the rim, z, radius] */
export const STEAM = [];

export function buildRanks(g, lamps, s, o = {}) {      // s = +1 the left of the frame (+X), -1 the right
  const D = DECK, X = v => s * v, yd = D.y, hi = o.detail ?? 1, solid = (x0, y0, z0, x1, y1, z1) => SOLIDS.push([Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1)]);
  const bx = (xa, ya, za, xb, yb, zb, f = 63, sub = 0) => g.box(Math.min(X(xa), X(xb)), ya, za, Math.max(X(xa), X(xb)), yb, zb, f, sub);
  // ---- the deck on its columns; a fascia beam and a railing towards the yard; floods on the edge ----
  D.slabs.forEach(([za, zb], si) => {
    g.seen(1).mat('concrete'); bx(D.xi, yd - D.t, za, D.xo, yd, zb, 63, 6); g.mat('concreteDark'); bx(D.xi - 0.15, yd - 1.0, za, D.xi + 0.25, yd + 0.12, zb, 63, 3);
    g.seen(0.5).mat('concrete'); for (const x of colX(s)) for (let z = za + 1.4; z <= zb - 1.2; z += Math.max(4.4, (zb - za - 2.6) / Math.max(1, Math.round((zb - za - 2.6) / 6.2)))) { g.box(x - 0.36, 0, z - 0.36, x + 0.36, yd - D.t - 0.4, z + 0.36, 63 & ~12, 3); g.box(x - 0.7, yd - D.t - 0.4, z - 0.7, x + 0.7, yd - D.t, z + 0.7, 63 & ~8); }
    g.seen(1).mat('galv').railing([X(D.xi), yd + 0.12, za + 0.1], [X(D.xi), yd + 0.12, zb - 0.1], 1.05, 1.6, 3, 0.022, 4);
    solid(X(D.xi), yd - 1, za, X(D.xo), yd, zb); label(o.signs, ['STORAGE 3', 'STORAGE 4', 'PLANT 2', 'TANK FARM'][si], [X(D.xi - 0.15), yd - 0.42, (za + zb) / 2], 5.4, 0.6, s < 0 ? '+x' : '-x');
    for (let z = za + 2.2, k = 0; z < zb - 1; z += 9.5, k++) { g.mat('steelDark').tube([X(D.xi + 0.4), yd, z], [X(D.xi + 0.4), yd + 4.2, z], 0.06, 6).bar([X(D.xi + 0.4), yd + 4.2, z], [X(D.xi + 1.5), yd + 4.5, z], 0.06, 0.08);
      FIX.flood(g, lamps, [X(D.xi + 1.5), yd + 4.42, z], { dir: [-s * 0.5, -1, 0], cd: 500, glow: [3.6, 1.2] }); } });
  // ---- RANK 1: the rack halls on the first two slabs: posts, four floors of grating, mesh to the yard, units in rows, a cold tube over every other bay, a roof ----
  const halls = D.slabs.slice(0, 2).map(([za, zb]) => ({ za: za + 1.0, zb: zb - 1.0 })), LV = 2.3, NL = 4, xa = 42.4, xb = 50.6;
  halls.forEach((H, hi2) => { const len = H.zb - H.za, bays = Math.round(len / 2.1), bay = len / bays, top = yd + NL * LV;
    g.seen(1).mat('steel'); for (let b = 0; b <= bays; b++) for (const xx of [xa, (xa + xb) / 2, xb]) { const z = H.za + b * bay; g.box(X(xx) - 0.06, yd, z - 0.06, X(xx) + 0.06, top + 0.3, z + 0.06, 63 & ~12, 2.3); }
    for (let l = 1; l <= NL; l++) { const y = yd + l * LV; g.mat('steel'); for (const xx of [xa, xb]) g.bar([X(xx), y, H.za], [X(xx), y, H.zb], 0.07, 0.14, [0, 1, 0]); g.seen(0.5).mat(l < NL ? 'grate' : 'steelDark'); bx(xa, y + 0.07, H.za, xb, y + 0.1, H.zb, 12, l < NL ? 0 : 3); }
    g.seen(1).mat('steelDark'); bx(xa - 0.3, top + 0.1, H.za - 0.3, xb + 0.3, top + 0.42, H.zb + 0.3, 63, 4);                                                    // the roof
    g.mat('mesh'); bx(xa - 0.07, yd + 0.15, H.za, xa - 0.068, top, H.zb, 3); g.box(Math.min(X(xa), X(xb)), yd + 0.15, H.za - 0.07, Math.max(X(xa), X(xb)), top, H.za - 0.068, 48); g.box(Math.min(X(xa), X(xb)), yd + 0.15, H.zb + 0.068, Math.max(X(xa), X(xb)), top, H.zb + 0.07, 48);
    // the units: one row at the mesh on every floor, facing the yard; a second row behind on the floors the lens can look into
    let q = hi2 * 1000 + (s > 0 ? 5000 : 0); for (let l = 0; l < NL; l++) for (let b = 0; b < bays; b++) for (let k = 0; k < 3; k++) { q++; if (hash(q, 3) < 0.12) continue; const z = H.za + b * bay + 0.4 + k * (bay - 0.5) / 2.6;
      unit(g.seen(0.12), X(xa + 0.55), yd + l * LV + (l ? 0.1 : 0), z, q, 3, s > 0 ? Math.PI / 2 : -Math.PI / 2); if (hi > 0.5 && k !== 1 && hash(q, 4) < 0.7) unit(g, X(xa + 1.5), yd + l * LV + (l ? 0.1 : 0), z + 0.2, q + 77, 3, s > 0 ? Math.PI / 2 : -Math.PI / 2); }      // (under four floors and a roof: the moon does not find them; a tube here and there does)
    // ROUND 2 ("light the left ranks: they are a black slab"): behind the two rows on every floor A WALL OF LIGHT, frosted panel by panel (one in eight dead, each its own level):
    // from the yard the units are figures against light, bay after bay, floor over floor. What it throws on the hall's own steel is baked (one small lamp a floor).
    for (let l = 0; l < NL; l++) { const y = yd + l * LV; for (let b = 0; b < bays; b++) { const z = H.za + b * bay, hh = hash(hi2 * 100 + l * 17 + b, s + 40); if (hh < 0.12) continue;
        FIX.pane(g.seen(0.3), [Math.min(X(xa + 2.2), X(xa + 2.23)), y + 0.24, z + 0.1, Math.max(X(xa + 2.2), X(xa + 2.23)), y + LV - 0.3, z + bay - 0.1], 'white', 1.3 + 2.0 * hh, s > 0 ? 1 : 2); }
      lamps.add({ p: [X(xa + 1.9), y + LV * 0.55, (H.za + H.zb) / 2], col: 'white', rad: 2, cd: 44, dir: [-s, 0, 0], cone: 1.5, size: 2, kind: 'bay', noGlow: true }); }
    for (let l = 1; l <= NL; l++) for (let b = 1; b < bays; b += 3) FIX.tube(g.seen(0.6), lamps, [X(xa + 0.5), yd + l * LV - 0.16, H.za + b * bay], { along: 'z', len: 1.5, cd: 26, rad: 50, glow: [1.3, 0.4], trough: false });      // (behind the mesh, bare: from far away they are not seen; before the mesh, out of focus, a tube is a smear of dots)
    // two cold floods on the hall's face, over its third floor, that look down at the deck's edge and out at the yard (a glass 0.55 x 0.4 m: out of focus a clean disc)
    for (const u of [0.28, 0.74]) { const z = H.za + len * u, y = yd + 3 * LV - 0.35; g.seen(1).mat('steelDark').bar([X(xa - 0.07), y + 0.25, z], [X(xa - 0.75), y + 0.25, z], 0.06, 0.08, null, true); FIX.flood(g, lamps, [X(xa - 0.75), y + 0.2, z], { dir: [-s * 0.55, -1, 0], col: 'cold', rad: 80, cd: 900, glow: [3.4, 1.0] }); }
    solid(X(xa - 0.9), yd, H.za - 0.3, X(xb + 0.3), top + 0.5, H.zb + 0.3); });
  // ---- RANK 2 and 3: blocks, cooling, tanks ----
  const block = (x0, z0, w, d, h, m = 'facade', roof = true) => { g.seen(1).mat(m); bx(x0, yd, z0, x0 + w, yd + h, z0 + d, 63 & ~4, 0); solid(X(x0), yd, z0, X(x0 + w), yd + h, z0 + d);
    if (roof) { g.mat('steelDark'); bx(x0 - 0.25, yd + h, z0 - 0.25, x0 + w + 0.25, yd + h + 0.45, z0 + d + 0.25, 63); g.mat('galv'); bx(x0 + 1, yd + h + 0.45, z0 + 1, x0 + 1 + w * 0.3, yd + h + 2.1, z0 + 1 + d * 0.4, 63);
      g.mat('galvDark'); for (let k = 0; k < 3; k++) g.tube([X(x0 + w * (0.55 + 0.14 * k)), yd + h + 0.45, z0 + d * 0.6], [X(x0 + w * (0.55 + 0.14 * k)), yd + h + 1.6 + 1.2 * hash(k, Math.round(x0 * 7 + z0)), z0 + d * 0.6], 0.22, 6, 2); } };
  // (a fire stair up the face of a block that looks at the lens: flights, landings, a rail)
  const stair = (x0, z0, h, w = 2.6) => { const n = Math.floor(h / 3.4); g.seen(1); for (let k = 0; k < n; k++) { const ya = yd + k * 3.4, d = k % 2 ? -1 : 1, xa = x0 + (d > 0 ? 0 : w), xb = x0 + (d > 0 ? w : 0);
      g.mat('steelDark').bar([X(xa), ya, z0 - 0.5], [X(xb), ya + 3.4, z0 - 0.5], 0.9, 0.06, [0, 0, 1]).box(Math.min(X(x0 - 0.9), X(x0 + w + 0.9)), ya + 3.36, z0 - 1.0, Math.max(X(x0 - 0.9), X(x0 + w + 0.9)), ya + 3.4, z0, 63);
      g.mat('galv').tube([X(xa), ya + 1.0, z0 - 0.95], [X(xb), ya + 4.4, z0 - 0.95], 0.02, 4).tube([X(x0 - 0.9), ya + 4.4, z0 - 0.98], [X(x0 + w + 0.9), ya + 4.4, z0 - 0.98], 0.02, 4); }
    g.mat('steelDark'); for (const dx of [-0.9, w + 0.9]) g.tube([X(x0 + dx), yd, z0 - 0.98], [X(x0 + dx), yd + n * 3.4 + 1, z0 - 0.98], 0.035, 4); };
  { block(55, 11, 13, 16, 22 + 9 * hash(1, s), 'facade'); if (s < 0) block(55.5, 32.2, 12, 9.6, 15, 'facadeDark'); block(73, 10.5, 17, 17, 38 + 10 * hash(2, s), 'facadeDark'); block(74, 32, 16, 10, 27 + 12 * hash(3, s), 'facade'); block(72, 65.5, 19, 9, 46 + 8 * hash(4, s), 'facade');
    stair(57, 11, 22 + 9 * hash(1, s)); stair(80, 10.5, 38 + 10 * hash(2, s)); stair(76, 32, 27 + 12 * hash(3, s)); if (s < 0) stair(58, 32.2, 15); }
  // between the blocks of rank 2 and rank 3, high up: two enclosed walks with a strip of lit glass; on the roofs: aerials and a dish; up two faces: ducts
  for (const [xa2, xb2, y, z] of [[68, 73, yd + 14.5, 20], [67.5, 74, yd + 9.5, 34.2]]) { g.seen(1).mat('steelDark'); bx(xa2, y, z - 1.1, xb2, y + 2.6, z + 1.1, 63, 3); g.mat('lamp').glow([0.84, 0.92, 1.0], 5); bx(xa2 + 0.3, y + 1.3, z - 1.12, xb2 - 0.3, y + 1.9, z - 1.1, 16); g.mat('steel'); for (let x = xa2; x <= xb2; x += 1.25) g.bar([X(x), y - 0.3, z - 1.1], [X(x), y - 0.3, z + 1.1], 0.08, 0.3); }
  for (const [x, z, yb, h] of [[61, 19, yd + 31, 9], [82, 19, yd + 48, 14], [81, 37, yd + 39, 7]]) { if (s < 0 && x === 81) continue; g.seen(1).mat('steelDark').lattice([X(x), yb - 9, z], [X(x), yb + h, z], 0.5, 0.5, 1.5, 0.03, 0.018, 4); for (let k = 1; k <= 3; k++) g.tube([X(x) - 0.9, yb + h * k / 4, z], [X(x) + 0.9, yb + h * k / 4, z], 0.015, 3); }
  g.mat('galv').drum([X(78), yd + 48.5, 15], 1.3, 0.5, 14, 0.2, false).tube([X(78), yd + 46, 15], [X(78), yd + 48.5, 15], 0.06, 5);
  g.mat('galv'); for (const [x, z, h] of [[58.5, 11, 20], [77, 10.5, 34], [78.5, 32, 22]]) { bx(x, yd, z - 0.55, x + 0.8, yd + h, z, 63 & ~32, 4); for (let y = yd + 1.2; y < yd + h; y += 2.4) bx(x - 0.04, y, z - 0.59, x + 0.84, y + 0.07, z, 63 & ~32); }
  // along the deck's edge: a rack of three pipes on posts; two cabins with a lit pane
  g.seen(1); for (const [za, zb] of D.slabs.slice(0, 3)) { g.mat('steelDark'); for (let z = za + 0.6; z <= zb - 0.4; z += 3.1) g.box(X(D.xi + 0.9) - 0.05, yd, z - 0.05, X(D.xi + 0.9) + 0.05, yd + 2.1, z + 0.05, 63 & ~4);
    let k = 0; for (const [dy, r, m] of [[1.55, 0.1, 'steelPale'], [1.85, 0.07, 'steelRust'], [2.05, 0.05, 'steel']]) { g.mat(m).tube([X(D.xi + 0.9 + 0.12 * k), yd + dy, za + 0.3], [X(D.xi + 0.9 + 0.12 * k), yd + dy, zb - 0.3], r, 6); k++; } }
  for (const z of [29.2, 43.2]) { if (s > 0 && z > 40) continue; g.mat('steelPale'); bx(D.xi + 1.6, yd, z - 1.2, D.xi + 4.4, yd + 2.5, z + 1.2 - (z > 40 ? 0.0 : 0), 63 & ~4, 0); g.mat('lamp').glow([1.0, 0.60, 0.24], 7); bx(D.xi + 1.58, yd + 1.2, z - 0.7, D.xi + 1.6, yd + 1.9, z + 0.3, s < 0 ? 2 : 1); }
  // a portal crane over the tank farm: two legs, a girder, a crab and its hook; a flood under the girder
  { const xa = 53.6, xb = 71.6, z = 70, yt = yd + 9.2; g.seen(1).mat('yellow'); for (const x of [xa, xb]) { g.lattice([X(x), yd, z - 2.2], [X(x), yt, z - 0.4], 0.5, 0.5, 2, 0.045, 0.026, 4); g.lattice([X(x), yd, z + 2.2], [X(x), yt, z + 0.4], 0.5, 0.5, 2, 0.045, 0.026, 4); }
    g.lattice([X(xa - 1.5), yt + 0.6, z], [X(xb + 1.5), yt + 0.6, z], 0.9, 1.2, 1.8, 0.05, 0.03, 4, [0, 1, 0]); g.mat('steelDark').box(Math.min(X(60), X(62)), yt - 0.5, z - 0.8, Math.max(X(60), X(62)), yt + 0.1, z + 0.8, 63);
    g.mat('black').tube([X(61), yt - 0.5, z], [X(61), yd + 4.4, z], 0.02, 4); g.mat('yellow').box(X(61) - 0.3, yd + 3.9, z - 0.18, X(61) + 0.3, yd + 4.4, z + 0.18, 63); FIX.flood(g, lamps, [X(66), yt - 0.1, z], { cd: 1800, glow: [4, 1.3] }); solid(X(xa - 1.5), yd, z - 2.4, X(xb + 1.5), yt + 1.4, z + 2.4); }
  // cooling drums on the third slab, a pipe bridge between them, a tank farm on the fourth
  for (const [x, z, r, h] of [[58.5, 53.1, 3.1, 8.6], [66.5, 53.1, 3.1, 8.6]]) { g.seen(1).mat('galv').drum([X(x), yd, z], r, h, 20, r * 0.86, false, 2.2); g.mat('steelDark').drum([X(x), yd + h, z], r * 0.9, 0.5, 20, r * 0.9, false); g.mat('black').drum([X(x), yd + h + 0.25, z], r * 0.86, 0.02, 20, r * 0.86, true);
    g.mat('galvDark'); for (let k = 0; k < 4; k++) g.drum([X(x), yd + 1.6 + k * 2, z], r * (1 - 0.14 * (1.6 + k * 2) / h) + 0.05, 0.12, 20, r * (1 - 0.14 * (1.72 + k * 2) / h) + 0.05, false);
    g.mat('steel').ladder([X(x) - s * (r + 0.1), yd, z], [X(x) - s * (r * 0.87 + 0.1), yd + h + 0.4, z], 0.45, [0, 0, 1]); STEAM.push([X(x), yd + h + 0.4, z, r * 0.8]); solid(X(x) - r, yd, z - r, X(x) + r, yd + h + 0.6, z + r); }
  g.mat('steelRust').tube([X(58.5), yd + 3.2, 53.1], [X(66.5), yd + 3.2, 53.1], 0.3, 8).tube([X(62.5), yd + 3.2, 53.1], [X(62.5), yd + 0.2, 51.0], 0.2, 7);
  for (let k = 0; k < 3; k++) { const x = 56 + k * 5.2, z0 = 66.5, z1 = 73.5, r = 1.75; g.mat(k % 2 ? 'steelPale' : 'steel'); g.tube([X(x), yd + r + 0.5, z0 + r], [X(x), yd + r + 0.5, z1 - r], r, 12).ball([X(x), yd + r + 0.5, z0 + r], r, 12).ball([X(x), yd + r + 0.5, z1 - r], r, 12); g.mat('concreteDark'); for (const z of [z0 + 1.6, z1 - 1.6]) g.box(X(x) - 1.3, yd, z - 0.3, X(x) + 1.3, yd + 0.9, z + 0.3, 63 & ~4);
    solid(X(x) - r, yd, z0, X(x) + r, yd + 2 * r + 0.6, z1); }
  // rank 3 masts with floods; a red lamp on the tallest block
  for (const [x, z, h, k] of [[70.5, 27.9, 26, 1], [90, 54, 32, 2], [71, 61.5, 22, 3]]) { if (z > 59 && z < 64.5) continue; g.seen(1).mat('steelDark').lattice([X(x), yd, z], [X(x), yd + h, z], 0.9, 0.9, 2.4, 0.05, 0.028, 4); g.bar([X(x) - 1.3, yd + h, z], [X(x) + 1.3, yd + h, z], 0.1, 0.1, null, true);
    for (const dx of [-0.9, 0, 0.9]) FIX.flood(g, lamps, [X(x) + dx, yd + h - 0.12, z - 0.2], { dir: [-s * 0.5, -1, -0.25], cd: 5200, glow: [6.5, 2.0] }); solid(X(x) - 0.6, yd, z - 0.6, X(x) + 0.6, yd + h + 0.4, z + 0.6); }
  FIX.beacon(g, lamps, [X(81.5), yd + 46 + 8 * hash(4, s) + 2.6, 70], { r: 0.22 }); g.mat('steelDark').tube([X(81.5), yd + 46 + 8 * hash(4, s), 70], [X(81.5), yd + 46 + 8 * hash(4, s) + 2.4, 70], 0.07, 5);
  // ---- a tower crane: a lattice mast, a slewing jib out over the yard's edge, a counter-jib, a cab, a hook block; a red lamp on top, a flood on the jib ----
  // (ROUND 2: the right-hand crane's jib is 66 m long and lies over the yard: THE RACK hangs from it right of the route (over.js buildRack; plan.js RACK). It is 40 m over
  //  the rack and never in the frame: what the lens sees of it is four ropes that come down out of the top of the picture)
  { const cx = X(71.5), cz = s < 0 ? 37.0 : 38.2, h = s < 0 ? 44 : 52, long = s < 0, yaw = long ? Math.atan2(cz - RACK.at[1], RACK.at[0] - cx) : -0.4, jl = long ? 66 : 30, cjl = long ? 16 : 9, dx = -s * Math.cos(yaw), dz = -Math.sin(Math.abs(yaw)) * (s < 0 ? 1 : -1), yt = yd + h;
    g.seen(1).mat('yellow').lattice([cx, yd, cz], [cx, yt, cz], 1.5, 1.5, 3, 0.07, 0.04, 4); g.mat('steelDark').box(cx - 1, yt, cz - 1, cx + 1, yt + 0.5, cz + 1, 63); g.mat('yellow').lattice([cx, yt + 0.5, cz], [cx, yt + (long ? 13 : 6.5), cz], 0.9, 0.9, 2, 0.05, 0.03, 4);
    const J = [cx + dx * jl, yt + 1.4, cz + dz * jl], Cj = [cx - dx * cjl, yt + 1.4, cz - dz * cjl]; g.lattice([cx, yt + 1.4, cz], J, 1.0, 1.1, 2.5, 0.055, 0.03, 4, [0, 1, 0]); g.lattice([cx, yt + 1.4, cz], Cj, 1.0, 0.9, 2.5, 0.055, 0.03, 4, [0, 1, 0]);
    g.mat('black').tube([cx, yt + (long ? 13 : 6.5), cz], [cx + dx * jl * (long ? 0.86 : 0.75), yt + 2.0, cz + dz * jl * (long ? 0.86 : 0.75)], 0.02, 4).tube([cx, yt + (long ? 13 : 6.5), cz], Cj, 0.02, 4); if (long) g.tube([cx, yt + 13, cz], [cx + dx * jl * 0.45, yt + 2.0, cz + dz * jl * 0.45], 0.02, 4); g.mat('concreteDark').box(Cj[0] - 1.1, yt - 0.6, Cj[2] - 1.1, Cj[0] + 1.1, yt + 0.9, Cj[2] + 1.1, 63);
    g.mat('steelDark').box(cx + dx * 1.2 - 0.8, yt - 1.6, cz + dz * 1.2 - 0.8, cx + dx * 1.2 + 0.8, yt + 0.1, cz + dz * 1.2 + 0.8, 63); g.mat('lamp').glow([0.84, 0.92, 1.0], 9).box(cx + dx * 2.02 - 0.5, yt - 1.2, cz + dz * 2.02 - 0.5, cx + dx * 2.02 + 0.5, yt - 0.4, cz + dz * 2.02 + 0.5, 63);
    if (long) { g.mat('steelDark').box(RACK.at[0] - 0.9, yt + 0.25, RACK.at[1] - 0.7, RACK.at[0] + 0.9, yt + 0.85, RACK.at[1] + 0.7, 63); }      // the trolley over the rack
    else { const hk = [cx + dx * jl * 0.62, yt + 0.6, cz + dz * jl * 0.62]; g.mat('black').tube(hk, [hk[0], yt - 14, hk[2]], 0.018, 4); g.mat('yellow').box(hk[0] - 0.35, yt - 15, hk[2] - 0.2, hk[0] + 0.35, yt - 14, hk[2] + 0.2, 63); }
    FIX.beacon(g, lamps, [cx, yt + (long ? 13.4 : 6.9), cz], { r: 0.2 }); FIX.flood(g, lamps, [cx + dx * jl * 0.45, yt + 0.7, cz + dz * jl * 0.45], { dir: [0, -1, 0], cd: 3200, glow: [5, 1.5] }); /* v11 lastfix: (was FIX.beacon(g, lamps, [J[0], J[1] + 0.9, J[2]], { r: 0.14, glow: [1.2, 0.6] });) the watcher on cut r3o: the red lamp on the tip of the crane's jib lay over the speaker's hand and chest on the great screen (insert u 493 .. 504): the jib's tip has no lamp; the mast's own red lamp stands */
    solid(cx - 1.2, yd, cz - 1.2, cx + 1.2, yt + 7, cz + 1.2); solid(Math.min(J[0], Cj[0]) - 0.6, yt, Math.min(J[2], Cj[2]) - 0.6, Math.max(J[0], Cj[0]) + 0.6, yt + 2.2, Math.max(J[2], Cj[2]) + 0.6); }
  // (ROUND 2: the two great screens of the map stood here, `review` behind the portal's board and `count` behind the tower T1 as the lens saw them. They hang on the store
  //  line now: plan.js SCREENS, over.js)
  // ---- beyond the deck, to the wings: great blocks on the ground, going back into the haze; lit slits; two with a flood on the roof, one red lamp ----
  for (let k = 0; k < 7; k++) { const h1 = hash(k * 13 + 1, s + 3), h2 = hash(k * 7 + 2, s + 3), w = 22 + 16 * h2, d = 13 + 9 * hash(k, 9), hh = 34 + 62 * h1 * (0.55 + 0.45 * k / 6), x = 98 + k * 15 + 6 * h2, z = 9 + ((k * 23) % 22) + 4 * h1;      // (south of the rail: nothing of them reaches z = 58)
    g.seen(1).mat(k % 2 ? 'facadeDark' : 'facade').box(Math.min(X(x), X(x + w)), 0, z, Math.max(X(x), X(x + w)), hh, z + d, 63 & ~4); g.mat('steelDark').box(Math.min(X(x), X(x + w)) - 0.3, hh, z - 0.3, Math.max(X(x), X(x + w)) + 0.3, hh + 0.6, z + d + 0.3, 63);
    solid(X(x), 0, z, X(x + w), hh + 1, z + d); if (k === 1 || k === 4) FIX.flood(g, lamps, [X(x + 1), hh + 1.6, z + 1], { dir: [-s * 0.6, -1, -0.3], cd: 4000, glow: [6, 1.8] }); if (k === 3) FIX.beacon(g, lamps, [X(x + w / 2), hh + 2.4, z + d / 2], { r: 0.22 }); }
  return g;
}

/** The skyline beyond the wall: taller blocks and stacks fading into the haze (it is seen only where a lens sees over the parapet, and in whatever mirrors the sky). */
export function buildSkyline(g, lamps) {
  for (let k = 0; k < 22; k++) { const h = hash(k * 13, 1), x = (k % 2 ? 1 : -1) * (40 + 330 * hash(k * 7, 2)), z = WALL.z + 40 + 230 * hash(k * 5, 9), hh = 130 + 190 * h, w = 26 + 40 * hash(k * 3, 4);
    g.seen(1).mat('facadeDark').box(x - w / 2, 0, z - w / 2, x + w / 2, hh, z + w / 2, 63 & ~4); if (h > 0.55) FIX.beacon(g, lamps, [x, hh + 2, z], { r: 0.6, glow: [5, 1.0] }); }
  for (let k = 0; k < 5; k++) { const x = -260 + 130 * k + 40 * hash(k, 31), z = WALL.z + 60 + 90 * hash(k, 32); g.mat('concreteDark').drum([x, 0, z], 5, 210 + 50 * hash(k, 33), 10, 3.2, true); }
  return g;
}
