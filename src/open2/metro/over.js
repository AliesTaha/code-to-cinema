// over.js (v11 r3 open2, system `metro`, ROUND 2). THE CITY INTO THE LENS'S CONE (the critic's finding 1: "the city is not in the picture"). What stands OVER the yard
// (above y = 9, more than 2 m from the route) and on the decks' inner edge, where the dive (78 to 100), the wire (106 to 112), the reveal (118 to 131) and the dart
// along the file (145 to 176) look. Everything here is in metro/plan.js (HIGH, RACK, STACK, CTRL, DOCK2) and was placed with lab/v11/open2/metro/tools2/board.py: a
// storyboard of outlines through the flight's own lens, so that nothing stands before THE EYE's face, the gate, the heads, the diamond's line or his window.
//   THE STORE LINE   a second, higher crossing behind the sky-bridge: a through truss 94 m long, a conveyor in it with stored units hanging by their yokes under cold
//                    tubes: a frieze of hanging bodies over the eye, across the top of the frame at the reveal; feeders sag from the eye's frame up to it;
//   THE RACK         twelve units in a rack on four ropes that come down out of the top of the picture (the right-hand tower crane's long jib is 40 m over it);
//   THE STACK        (left edge) a store tower: fourteen floors, on each a row of lit bays and a unit standing in every bay: figures in lit windows;
//   YARD CONTROL     (right edge) a shaft, a glazed cab, a mast;
//   STORE C-1        the second dock on the viaduct, right of the route, its upper level two thirds empty;
//   the files' NUMBER PLATES under the bridge (one over every file: the order KEEP TO YOUR FILE made steel).
import * as THREE from 'three';
import { HIGH as H, RACK as K, STACK as S, CTRL as C, DOCK2 as D2, SCREENS, BRIDGE as B, RAIL as R } from './plan.js';
import { FIX, COL, thinAuto } from './lamps.js';
import { label } from './signs.js';
import { hash } from './kit.js';
import { unit, YOKE } from './unit.js';
import { YARD } from '../map.js';

/** what the rain drips from and where steam leaves, for metro/wet.js (filled as things are built) */
export const OVER = { drips: [], steam: [], warm: [] };

/** THE STORE LINE. */
export function buildHighLine(g, lamps, o = {}) {
  const x0 = H.x[0], x1 = H.x[1], zs = H.z[0], zn = H.z[1], yb = H.y[0], yt = H.y[1], np = Math.round((x1 - x0) / H.panel), pw = (x1 - x0) / np, zc = (zs + zn) / 2;
  // ---- two planes of truss: chords, verticals, diagonals (a Warren with posts), gussets ----
  for (const [z, out] of [[zs, -1], [zn, 1]]) { g.seen(out < 0 ? 1 : 0.6).mat('steel');
    g.box(x0, yb - 0.17, z - 0.17, x1, yb + 0.17, z + 0.17, 63, pw).box(x0, yt - 0.17, z - 0.17, x1, yt + 0.17, z + 0.17, 63, pw);
    for (let k = 0; k <= np; k++) { const x = x0 + k * pw; g.mat('steel').ibeam([x, yb + 0.17, z], [x, yt - 0.17, z], 0.24, 0.2, 0.025, 0.016, [1, 0, 0]);
      if (k < np) { const a = k % 2 ? [x, yt - 0.17, z] : [x, yb + 0.17, z], b = k % 2 ? [x + pw, yb + 0.17, z] : [x + pw, yt - 0.17, z]; g.mat(hash(k, 61) < 0.25 ? 'steelRust' : 'steel').bar(a, b, 0.2, 0.2); }
      g.mat('steelPale'); for (const y of [yb, yt]) g.box(x - 0.42, y - 0.36, z + out * 0.17, x + 0.42, y + 0.36, z + out * 0.2, 63 & ~(out < 0 ? 32 : 16)); } }
  // ---- between the planes: floor beams and a plate walk on the north side, top beams, wind bracing in the roof ----
  g.seen(0.5).mat('steelDark'); for (let k = 0; k <= np; k++) { const x = x0 + k * pw; g.ibeam([x, yb, zs], [x, yb, zn], 0.3, 0.2, 0.025, 0.016); g.ibeam([x, yt, zs], [x, yt, zn], 0.26, 0.18, 0.025, 0.016);
    if (k < np) { g.mat('steelRust').tube(k % 2 ? [x, yt, zs] : [x, yt, zn], k % 2 ? [x + pw, yt, zn] : [x + pw, yt, zs], 0.045, 4).mat('steelDark'); } }
  g.seen(0.7).mat('grate').box(x0, yb + 0.15, zn - 0.95, x1, yb + 0.18, zn - 0.2, 12); g.mat('galv').railing([x0, yb + 0.18, zn - 0.95], [x1, yb + 0.18, zn - 0.95], 1.05, pw / 3, 2, 0.02, 4);
  // what the city runs along it: two pipes and a tray of cables on the bottom chord's inside, south
  g.seen(0.8).mat('steelPale'); for (let x = x0; x < x1 - 1; x += 9.4) { g.tube([x, yb + 0.42, zs + 0.42], [Math.min(x + 9.4, x1), yb + 0.42, zs + 0.42], 0.11, 7); g.mat('galvDark').tube([x + 4.6, yb + 0.42, zs + 0.42], [x + 4.8, yb + 0.42, zs + 0.42], 0.16, 7, 3).mat('steelPale'); }
  g.mat('steelRust'); for (let x = x0; x < x1 - 1; x += 9.4) g.tube([x, yb + 0.36, zs + 0.72], [Math.min(x + 9.4, x1), yb + 0.36, zs + 0.72], 0.07, 6);
  g.mat('galvDark').box(x0, yb + 0.2, zn - 1.45, x1, yb + 0.23, zn - 1.05, 63); g.mat('rubber'); for (let k = 0; k < 4; k++) for (let x = x0; x < x1 - 1; x += 9.4) g.tube([x, yb + 0.26, zn - 1.4 + k * 0.1], [Math.min(x + 9.4, x1), yb + 0.26, zn - 1.4 + k * 0.1], 0.028, 4);
  // ---- THE CONVEYOR: a rail under the roof, a trolley every 1.57 m, a rod, a yoke, and a unit hanging by it (one hook in seven is empty) ----
  const ry = H.railY, rz = H.railZ; g.seen(0.6).mat('steelDark').ibeam([x0, ry, rz], [x1, ry, rz], 0.3, 0.16, 0.025, 0.014);
  for (let k = 0; k <= np; k++) { const x = x0 + k * pw; g.mat('steelDark').bar([x, ry + 0.15, rz], [x, yt - 0.13, rz], 0.07, 0.07); }
  let q = 0; for (let x = x0 + 2.2; x < x1 - 2; x += 1.57) { q++; const inScreen = x > SCREENS[0].at[0] - SCREENS[0].w / 2 - 0.6 && x < SCREENS[0].at[0] + SCREENS[0].w / 2 + 0.6;      // (none behind the clock: its housing fills the truss there)
    g.seen(0.6).mat('galvDark').box(x - 0.16, ry - 0.19, rz - 0.1, x + 0.16, ry - 0.03, rz + 0.1, 63).mat('steelDark').tube([x, ry - 0.19, rz], [x, ry - 0.19 - 0.62, rz], 0.016, 4);
    const yy = ry - 0.81; g.mat('galv').bar([x - 0.27, yy, rz], [x + 0.27, yy, rz], 0.035, 0.05, null, true).tube([x - 0.24, yy, rz], [x - 0.24, yy - 0.1, rz], 0.012, 3).tube([x + 0.24, yy, rz], [x + 0.24, yy - 0.1, rz], 0.012, 3);
    if (inScreen || hash(q, 71) < 0.14) continue;
    unit(g.seen(0.55), x, yy - 0.06 - YOKE, rz + 0.03, 9000 + q, Math.abs(x) < 26 ? 1 : 2, (hash(q, 72) - 0.5) * 0.5, { pose: 'hang' }); }
  // cold tubes under the south top chord, looking down at them; three red lamps on the roof
  for (let x = x0 + pw * 1.5; x < x1; x += pw * 2) { if (x > SCREENS[0].at[0] - SCREENS[0].w / 2 - 0.8 && x < SCREENS[0].at[0] + SCREENS[0].w / 2 + 0.8) continue; FIX.tube(g.seen(0.6), lamps, [x, yt - 0.3, zs + 0.3], { along: 'x', len: 1.8, cd: 190, rad: 80, glow: [2.0, 0.8] }); }
  for (const x of [-38.5, 38.5]) { g.seen(1).mat('steelDark').tube([x, yt + 0.17, zc], [x, yt + 0.75, zc], 0.04, 5); FIX.beacon(g, lamps, [x, yt + 0.9, zc], { r: 0.15, glow: [1.4, 0.8] }); }
  // stencil plates on the south bottom chord
  for (const [x, w, t] of [[30.5, 6.4, 'LINE 3   STORE TO INTAKE'], [-40.0, 4.8, 'LINE 3   HIGH LEVEL']]) { g.seen(1).mat('steelDark').box(x - w / 2 - 0.1, yb + 0.24, zs - 0.21, x + w / 2 + 0.1, yb + 0.86, zs - 0.17, 63 & ~32); label(o.signs, t, [x, yb + 0.55, zs - 0.21], w, 0.44, '-z'); }
  OVER.drips.push({ a: [x0 + 3, yb - 0.17, zs - 0.1], b: [x1 - 3, yb - 0.17, zs - 0.1], n: 46, level: 0.7 });
  // ---- the two towers: a lattice shaft on the deck, landings with a lamp, a transfer house where the line goes into the ranks ----
  for (const [xa, xb] of H.towers) { const cx = (xa + xb) / 2, cz = (H.towerZ[0] + H.towerZ[1]) / 2, s = cx > 0 ? 1 : -1;
    g.seen(1).mat('steelDark').lattice([cx, 9.6, cz], [cx, H.towerTop, cz], xb - xa - 0.3, H.towerZ[1] - H.towerZ[0] - 0.3, 2.9, 0.11, 0.06, 4);
    for (let y = 9.6 + 5.8, k = 0; y < H.towerTop - 2; y += 5.8, k++) { g.mat('grate').box(xa, y, H.towerZ[0], xb, y + 0.04, H.towerZ[1], 12); g.mat('galv').railing([xa, y + 0.04, H.towerZ[0]], [xb, y + 0.04, H.towerZ[0]], 1.0, 1.6, 2, 0.02, 4); FIX.well(g, lamps, [cx - s * 1.2, y + 2.3, H.towerZ[0] + 0.2], { cd: 150, rad: 60, glow: [1.5, 0.7] }); }
    g.mat('facadeDark').box(Math.min(cx + s * 1.9, cx + s * 6.2), yb - 1.2, zs - 0.7, Math.max(cx + s * 1.9, cx + s * 6.2), yt + 1.4, zn + 0.7, 63, 3); g.mat('steelDark').box(Math.min(cx + s * 1.7, cx + s * 6.4), yt + 1.4, zs - 0.9, Math.max(cx + s * 1.7, cx + s * 6.4), yt + 1.75, zn + 0.9, 63);
    FIX.beacon(g, lamps, [cx, H.towerTop + 0.5, cz], { r: 0.16 }); g.mat('steelDark').ladder([cx - s * 1.45, 9.6, H.towerZ[0] - 0.06], [cx - s * 1.45, H.towerTop, H.towerZ[0] - 0.06], 0.45, [1, 0, 0]); }
  // ---- the housings of the two screens that hang on it (their faces: metro/screens.js), and the hangers ----
  for (const Sc of [SCREENS[0], SCREENS[1]]) { const hw = Sc.w / 2, hh = Sc.h / 2, T = new THREE.Matrix4().makeRotationX(-Math.asin(-Sc.n[1])).setPosition(Sc.at[0], Sc.at[1], Sc.at[2]); g.at(T).seen(1);
    g.mat('black').box(-hw - 0.35, -hh - 0.35, 0.02, hw + 0.35, hh + 0.35, 0.45, 63 & ~16, 3);
    g.box(-hw - 0.35, -hh - 0.35, -0.03, -hw, hh + 0.35, 0.02, 63 & ~32).box(hw, -hh - 0.35, -0.03, hw + 0.35, hh + 0.35, 0.02, 63 & ~32).box(-hw, -hh - 0.35, -0.03, hw, -hh, 0.02, 63 & ~32).box(-hw, hh, -0.03, hw, hh + 0.35, 0.02, 63 & ~32);
    g.mat('steelDark').box(-hw - 0.45, hh + 0.35, -0.5, hw + 0.45, hh + 0.42, 0.45, 63, 3); g.at(null);
    if (Sc.at[1] + hh < yb) for (let k = 0; k <= 4; k++) { const x = Sc.at[0] - hw + 0.4 + k * (Sc.w - 0.8) / 4; g.mat('steelDark').bar([x, Sc.at[1] + hh + 0.4, Sc.at[2] + 0.25], [x, yb - 0.17, zs], 0.09, 0.09).bar([x, Sc.at[1] - hh, Sc.at[2] + 0.4], [x, yb - 0.17, zs + 0.9], 0.07, 0.07); }
    OVER.drips.push({ a: [Sc.at[0] - hw, Sc.at[1] - hh - 0.36, Sc.at[2] - 0.05], b: [Sc.at[0] + hw, Sc.at[1] - hh - 0.36, Sc.at[2] - 0.05], n: 10, level: 0.5, floor: Sc.at[1] - hh - 9 }); }
  // ---- catenaries at the frame's edges: from each tower's head to the store tower / yard control behind it, and down to the rack hall's roof before it ----
  g.seen(1).mat('black'); for (const [xa, xb] of H.towers) { const cx = (xa + xb) / 2, s = cx > 0 ? 1 : -1, far = s > 0 ? [S.x[0] + 2.4, S.y[1] + 0.4, S.z[0]] : [(C.x[0] + C.x[1]) / 2 - 1, C.mast - 0.4, (C.z[0] + C.z[1]) / 2];
    for (let k = 0; k < 3; k++) g.cable([cx + (k - 1) * 0.5, H.towerTop, H.towerZ[1]], [far[0] + (k - 1) * 0.3, far[1] - k * 0.5, far[2]], 2.2 + 0.7 * k, 0.03, 12, 4);
    for (let k = 0; k < 2; k++) g.cable([cx - s * 1.2, H.towerTop - 1.2, H.towerZ[0]], [s * (42.6 + 3.5 * k), 19.25, 41.2], 1.6 + 0.6 * k, 0.03, 10, 4); }
  // ---- feeders from THE EYE's frame up to the line: bundles that sag (a drip loop in each) ----
  if (o.eyeBoard) /* v11 owner10 openeye: (the cables to the Eye's frame go with the frame) */ { const E = SCREENS[2], top = E.at[1] + E.h / 2 + 0.45; g.seen(1).mat('rubber'); for (const [x, dx] of [[9.3, 1.2], [13.4, -0.8], [19.2, 0.9], [22.9, -1.1]]) for (let k = 0; k < 3; k++) g.cable([x + k * 0.09, top, B.z[0] + 0.12], [x + dx + k * 0.09, yt + 0.17, zs - 0.05 + k * 0.05], 0.7 + 0.2 * k + 0.4 * hash(Math.round(x * 3), k), 0.032, 10, 5); }
  return g;
}

/** THE RACK ON THE HOOK. */
export function buildRack(g, lamps, o = {}) {
  const xa = K.x[0], xb = K.x[1], za = K.z[0], zb = K.z[1], y0 = K.y[0], y1 = K.y[1], lv = (y1 - y0 - 0.2) / 2, zc = (za + zb) / 2, xc = (xa + xb) / 2, bays = 6, bw = (xb - xa) / bays;
  // the frame: posts, three decks of grating on angle frames, bracing at the back, two safety bars a level at the front
  g.seen(1).mat('steel'); for (let b = 0; b <= bays; b += 2) for (const z of [za, zb]) g.box(xa + b * bw - 0.045, y0, z - 0.045, xa + b * bw + 0.045, y1, z + 0.045, 63, 1.2);
  for (let l = 0; l <= 2; l++) { const y = y0 + 0.1 + l * lv; g.mat('steel'); for (const z of [za, zb]) g.bar([xa, y, z], [xb, y, z], 0.07, 0.12, [0, 1, 0]); for (const x of [xa, xb]) g.bar([x, y, za], [x, y, zb], 0.07, 0.12, [0, 1, 0]);
    if (l < 2) { g.seen(0.6).mat('grate').box(xa, y + 0.06, za, xb, y + 0.09, zb, 12); g.seen(1).mat('galv'); for (const h of [0.95, 1.32]) g.tube([xa, y + h, za - 0.02], [xb, y + h, za - 0.02], 0.016, 4); } }
  g.mat('steelDark'); for (let b = 0; b < bays; b += 2) for (let l = 0; l < 2; l++) g.tube([xa + b * bw, y0 + 0.1 + l * lv, zb], [xa + (b + 2) * bw, y0 + 0.1 + (l + 1) * lv, zb], 0.014, 3);
  g.mat('steelDark').box(xa, y1 - 0.02, za - 0.1, xb, y1 + 0.06, zb + 0.1, 63, 1.3);      // a rain roof
  // the units: two levels of six, facing the yard's south (the lens of the reveal)
  let q = 0; for (let l = 0; l < 2; l++) for (let b = 0; b < bays; b++) { q++; unit(g.seen(l ? 0.5 : 0.3), xa + (b + 0.5) * bw, y0 + 0.19 + l * lv, zc + 0.08, 7000 + q, 0, (hash(q, 81) - 0.5) * 0.12); }
  // a cold tube under each level's front beam; the plate
  for (let l = 1; l <= 2; l++) FIX.tube(g.seen(0.8), lamps, [xc, y0 + 0.1 + l * lv - 0.16, za + 0.16], { along: 'x', len: 2.2, cd: 44, rad: 60, glow: [1.5, 0.6] });
  g.seen(1).mat('steelDark').box(xc - 1.9, y0 - 0.26, za - 0.06, xc + 1.9, y0 + 0.04, za - 0.02, 63 & ~32); label(o.signs, 'RACK 14   12 UNITS   INTAKE 01', [xc, y0 - 0.11, za - 0.06], 3.6, 0.22, '-z');
  // the spreader, four slings, the hook block with its red lamp, four ropes up out of the picture to the jib
  const ys = K.spreader; g.mat('yellow').box(xa - 0.2, ys, zc - 0.14, xb + 0.2, ys + 0.3, zc + 0.14, 63, 1.4); for (const x of [xa + 0.1, xb - 0.1]) g.box(x - 0.1, ys + 0.02, za - 0.05, x + 0.1, ys + 0.22, zb + 0.05, 63);
  g.mat('black'); for (const x of [xa + 0.1, xb - 0.1]) for (const z of [za, zb]) g.tube([x, y1 + 0.06, z], [x, ys + 0.04, z], 0.014, 4);
  for (const sx of [-1, 1]) g.tube([xc + sx * 1.9, ys + 0.3, zc], [xc + sx * 0.22, K.hook - 0.35, zc], 0.02, 4);
  g.mat('yellow').box(xc - 0.36, K.hook - 0.4, zc - 0.16, xc + 0.36, K.hook + 0.45, zc + 0.16, 63); g.mat('steelDark'); for (const sx of [-1, 1]) g.drum([xc + sx * 0.2, K.hook + 0.45, zc], 0.2, 0.06, 10, 0.2, true);
  FIX.beacon(g, lamps, [xc, K.hook - 0.52, zc - 0.2], { r: 0.07, rad: 80, glow: [0.9, 0.7] });
  g.mat('black'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.tube([xc + sx * 0.2, K.hook + 0.5, zc + sz * 0.07], [xc + sx * 0.2, K.jibY, zc + sz * 0.07], 0.017, 4);
  OVER.drips.push({ a: [xa, y0, za], b: [xb, y0, za], n: 9, level: 0.9, keep: 0 }, { a: [xa, y0, zb], b: [xb, y0, zb], n: 5, level: 0.7, keep: 0 });
  return g;
}

/** THE STACK: a store tower on the left deck's inner edge. Each floor: a row of lit bays to the south and to the yard, a unit standing in every bay. */
export function buildStack(g, lamps, o = {}) {
  const xa = S.x[0], xb = S.x[1], za = S.z[0], zb = S.z[1], y0 = S.y[0], LV = S.level, NL = S.levels, top = y0 + NL * LV, nS = 3, nE = 4, bs = (xb - xa) / nS, be = (zb - za) / nE;
  // columns at the corners and between the bays, the floors' edge beams
  g.seen(1).mat('steel'); for (let i = 0; i <= nS; i++) g.box(xa + i * bs - 0.11, y0, za - 0.11, xa + i * bs + 0.11, top + 0.3, za + 0.11, 63 & ~12, LV);
  for (let j = 1; j <= nE; j++) g.box(xa - 0.11, y0, za + j * be - 0.11, xa + 0.11, top + 0.3, za + j * be + 0.11, 63 & ~12, LV);
  g.box(xb - 0.11, y0, zb - 0.11, xb + 0.11, top + 0.3, zb + 0.11, 63 & ~12, 0);
  for (let l = 0; l <= NL; l++) { const y = y0 + l * LV; g.seen(1).mat('steelDark').box(xa - 0.16, y - 0.16, za - 0.16, xb + 0.12, y + 0.1, za - 0.02, 63, bs).box(xa - 0.16, y - 0.16, za - 0.02, xa - 0.02, y + 0.1, zb + 0.12, 63, be); if (l < NL) g.seen(0.4).box(xa, y + 0.06, za, xb, y + 0.1, zb, 8, 3); }
  // the two blind faces (north, and away from the yard): ribbed sheet
  g.seen(1).mat('facadeDark').box(xb, y0, za, xb + 0.06, top, zb, 2, 0).box(xa, y0, zb, xb, top, zb + 0.06, 32, 0);
  // every floor: the wall of light behind the units (frosted panels, one in nine dead), two bars before them, the units
  let q = 0; for (let l = 0; l < NL; l++) { const y = y0 + l * LV, lod = 2;
    // (ROUND 3, the critic's finding 6: "the store tower's bays are flat lit quads at 100 % of 4K": a white unit under the night's own light before a white pane was pale on
    //  pale. A bay is deep: the unit in it sees a twentieth of the sky and stands dark against its light; and each bay has a kick plate, two posts and a shelf line before the pane)
    for (let i = 0; i < nS; i++) { q++; const x = xa + (i + 0.5) * bs, dead = hash(q, 91) < 0.11; if (!dead) FIX.pane(g.seen(0.3), [x - bs / 2 + 0.16, y + 0.2, za + 1.02, x + bs / 2 - 0.16, y + LV - 0.26, za + 1.05], 'white', 2.6 + 3.4 * hash(q, 92), 16); else g.mat('steelDark').box(x - bs / 2 + 0.16, y + 0.2, za + 1.02, x + bs / 2 - 0.16, y + LV - 0.26, za + 1.05, 16);
      g.seen(0.3).mat('black').box(x - bs / 2 + 0.11, y + 0.1, za + 0.02, x + bs / 2 - 0.11, y + 0.46, za + 0.05, 16 | 8).box(x - bs / 2 + 0.16, y + 1.34, za + 0.94, x + bs / 2 - 0.16, y + 1.42, za + 1.0, 16 | 4 | 8); for (const dx of [-bs / 4 - 0.1, bs / 4 + 0.1]) g.box(x + dx - 0.035, y + 0.46, za + 0.02, x + dx + 0.035, y + LV - 0.26, za + 0.06, 16 | 1 | 2);
      if (hash(q, 93) > 0.08) unit(g.seen(0.05), x, y + 0.1, za + 0.52, 5000 + q, lod, (hash(q, 94) - 0.5) * 0.16); }
    for (let j = 0; j < nE; j++) { q++; const z = za + (j + 0.5) * be, dead = hash(q, 91) < 0.11; if (j === 0) continue;      // (the corner bay is the south row's)
      if (!dead) FIX.pane(g.seen(0.3), [xa + 1.02, y + 0.2, z - be / 2 + 0.16, xa + 1.05, y + LV - 0.26, z + be / 2 - 0.16], 'white', 2.6 + 3.4 * hash(q, 92), 1); else g.mat('steelDark').box(xa + 1.02, y + 0.2, z - be / 2 + 0.16, xa + 1.05, y + LV - 0.26, z + be / 2 - 0.16, 1);
      g.seen(0.3).mat('black').box(xa + 0.02, y + 0.1, z - be / 2 + 0.11, xa + 0.05, y + 0.46, z + be / 2 - 0.11, 1 | 8).box(xa + 0.94, y + 1.34, z - be / 2 + 0.16, xa + 1.0, y + 1.42, z + be / 2 - 0.16, 1 | 4 | 8); for (const dz of [-be / 4 - 0.08, be / 4 + 0.08]) g.box(xa + 0.02, y + 0.46, z + dz - 0.035, xa + 0.06, y + LV - 0.26, z + dz + 0.035, 1 | 16 | 32);
      if (hash(q, 93) > 0.08) unit(g.seen(0.05), xa + 0.52, y + 0.1, z, 5000 + q, lod, Math.PI / 2 + (hash(q, 94) - 0.5) * 0.16); }
    g.seen(1).mat('galv'); for (const h of [0.95, 1.3]) { g.tube([xa, y + 0.1 + h, za - 0.03], [xb, y + 0.1 + h, za - 0.03], 0.018, 4); g.tube([xa - 0.03, y + 0.1 + h, za], [xa - 0.03, y + 0.1 + h, zb], 0.018, 4); }
    // (the light the bays throw on what stands before them: one small lamp a floor and face, baked; no glow, no pool)
    lamps.add({ p: [(xa + xb) / 2, y + LV * 0.55, za + 0.9], col: 'white', rad: 2, cd: 26, dir: [0, 0, -1], cone: 1.5, size: 2, kind: 'bay', noGlow: true }); lamps.add({ p: [xa + 0.9, y + LV * 0.55, (za + zb) / 2 + 0.6], col: 'white', rad: 2, cd: 26, dir: [-1, 0, 0], cone: 1.5, size: 2, kind: 'bay', noGlow: true }); }
  // the lift that serves it, on the corner towards the lens: two guide rails, a cage standing at the ninth floor, its counterweight
  { const lx = xb + 0.75, lz = za - 0.1; g.seen(1).mat('steelDark'); for (const dx of [-0.6, 0.6]) g.box(lx + dx - 0.05, y0, lz - 0.05, lx + dx + 0.05, top + 2.4, lz + 0.05, 63 & ~12, LV); for (let y = y0 + 1.3; y < top + 2; y += LV) g.bar([lx - 0.6, y, lz], [lx + 0.6, y, lz], 0.05, 0.05);
    const cy = y0 + 8 * LV + 0.1; g.mat('steelPale').box(lx - 0.52, cy, lz - 0.7, lx + 0.52, cy + 2.2, lz + 0.42, 63, 0); FIX.pane(g, [lx - 0.36, cy + 1.15, lz - 0.72, lx + 0.36, cy + 1.75, lz - 0.7], 'cold', 5, 16); unit(g.seen(0.3), lx, cy + 0.08, lz - 0.2, 4441, 2, 0, { collar: false });
    g.mat('black').tube([lx, cy + 2.2, lz], [lx, top + 2.3, lz], 0.016, 4); g.mat('concreteDark').box(lx + 0.66, y0 + 14.2, lz - 0.2, lx + 0.9, y0 + 16.4, lz + 0.3, 63); }
  // the roof: a machine house, a flood that looks down the yard face, a red lamp; the name
  g.seen(1).mat('steelDark').box(xa - 0.3, top, za - 0.3, xb + 0.3, top + 0.4, zb + 0.3, 63, 3); g.mat('facadeDark').box(xa + 0.6, top + 0.4, za + 1.2, xb - 0.2, top + 2.9, zb - 0.6, 63 & ~4, 0);
  FIX.flood(g, lamps, [xa - 0.5, top + 0.2, (za + zb) / 2], { dir: [-0.25, -1, -0.1], col: 'cold', rad: 80, cd: 1500, glow: [3.2, 0.9] }); FIX.flood(g, lamps, [(xa + xb) / 2, top + 0.2, za - 0.5], { dir: [-0.1, -1, -0.25], col: 'cold', rad: 80, cd: 1500, glow: [3.2, 0.9] });
  g.mat('steelDark').tube([xb - 0.6, top + 2.9, zb - 1], [xb - 0.6, top + 5.4, zb - 1], 0.05, 5); FIX.beacon(g, lamps, [xb - 0.6, top + 5.6, zb - 1], { r: 0.2 });
  g.mat('steelDark').box(xa + 0.2, y0 + 0.5 * LV - 0.5, za - 0.2, xb - 0.2, y0 + 0.5 * LV + 0.3, za - 0.16, 63 & ~32); label(o.signs, 'STORE 7', [(xa + xb) / 2, y0 + 0.5 * LV - 0.1, za - 0.2], 3.6, 0.62, '-z', 'paint', 2);
  OVER.drips.push({ a: [xa - 0.16, y0, za - 0.16], b: [xb, y0, za - 0.16], n: 6, level: 0.6, keep: 0, floor: 9.6 }); OVER.steam.push([xb - 1.2, top + 2.9, za + 2.4, 0.7]);
  return g;
}

/** YARD CONTROL: the right deck's inner edge. A concrete shaft, a glazed cab that leans out over the yard, a mast. */
export function buildControl(g, lamps, o = {}) {
  const sx0 = C.shaft.x[0], sx1 = C.shaft.x[1], sz0 = C.shaft.z[0], sz1 = C.shaft.z[1], y0 = C.y[0], y1 = C.y[1], ca = C.cab[0], cb = C.cab[1], cx = (C.x[0] + C.x[1]) / 2, cz = (C.z[0] + C.z[1]) / 2;
  g.seen(1).mat('concrete').box(sx0, y0, sz0, sx1, y1, sz1, 63 & ~12, 2.4);
  // slit lights up the shaft's two seen faces (a stair inside), a ladder cage, a duct
  for (let y = y0 + 3.2, k = 0; y < y1 - 2; y += 4.1, k++) { if (hash(k, 101) > 0.2) FIX.pane(g, [sx0 + 0.9, y, sz0 - 0.012, sx0 + 1.25, y + 1.5, sz0 - 0.01], 'white', 6, 16); if (hash(k, 102) > 0.35) FIX.pane(g, [sx1 + 0.01, y + 1.2, sz0 + 1.3, sx1 + 0.012, y + 2.7, sz0 + 1.65], 'white', 6, 2); }
  g.mat('galv').box(sx1 - 0.9, y0, sz0 - 0.5, sx1 - 0.2, y1 - 1.5, sz0, 63 & ~32, 4); for (let y = y0 + 1.2; y < y1 - 1.5; y += 2.4) g.box(sx1 - 0.94, y, sz0 - 0.54, sx1 - 0.16, y + 0.07, sz0, 63 & ~32);
  g.mat('steelDark').ladder([sx0 + 0.45, y0, sz0 - 0.2], [sx0 + 0.45, ca, sz0 - 0.2], 0.45, [1, 0, 0]);
  // the cab: a floor that oversails, glazing all round between a sill and a deep roof, mullions, a walk with a rail under it
  g.seen(1).mat('steelDark').box(C.x[0], ca, C.z[0], C.x[1], ca + 0.3, C.z[1], 63, 3); g.mat('concreteDark').box(C.x[0] - 0.4, cb - 0.6, C.z[0] - 0.4, C.x[1] + 0.4, cb, C.z[1] + 0.4, 63, 3);
  g.mat('steelPale').box(C.x[0] + 0.1, ca + 0.3, C.z[0] + 0.1, C.x[1] - 0.1, ca + 1.15, C.z[1] - 0.1, 63 & ~12, 3);
  // (ROUND 3, the critic's finding 5: "light the control cab and its mast as the store tower is lit": the cab's glass was 3.2 and stood behind the store line's truss as the
  //  reveal saw it (plan.js CTRL: the tower is 8.2 m taller now). 7.5: as bright as the store tower's brightest bays; a dado of dimmer glass under it, a lit soffit over it)
  FIX.pane(g.seen(0.6), [C.x[0] + 0.14, ca + 1.15, C.z[0] + 0.12, C.x[1] - 0.14, cb - 0.6, C.z[0] + 0.14], 'white', 7.5, 16); FIX.pane(g, [C.x[1] - 0.14, ca + 1.15, C.z[0] + 0.14, C.x[1] - 0.12, cb - 0.6, C.z[1] - 0.14], 'white', 7.5, 2);
  FIX.pane(g, [C.x[0] + 0.3, ca + 0.42, C.z[0] + 0.085, C.x[1] - 0.3, ca + 0.98, C.z[0] + 0.1], 'white', 1.6, 16); FIX.pane(g, [C.x[1] - 0.1, ca + 0.42, C.z[0] + 0.3, C.x[1] - 0.085, ca + 0.98, C.z[1] - 0.3], 'white', 1.6, 2);
  g.seen(1).mat('steelDark'); for (let x = C.x[0] + 0.1; x <= C.x[1] - 0.05; x += (C.x[1] - C.x[0] - 0.2) / 5) g.box(x - 0.04, ca + 1.15, C.z[0] + 0.06, x + 0.04, cb - 0.6, C.z[0] + 0.12, 63); for (let z = C.z[0] + 0.1; z <= C.z[1] - 0.05; z += (C.z[1] - C.z[0] - 0.2) / 6) g.box(C.x[1] - 0.12, ca + 1.15, z - 0.04, C.x[1] - 0.06, cb - 0.6, z + 0.04, 63);
  // (inside, against the light: the desks' dark line and three standing shapes that are racks of relays, not people)
  g.mat('black').box(C.x[0] + 0.5, ca + 1.15, C.z[0] + 0.5, C.x[1] - 0.5, ca + 1.75, C.z[0] + 0.9, 63); for (const [dx, h] of [[1.1, 1.0], [2.6, 1.35], [3.9, 0.8]]) g.box(C.x[0] + dx, ca + 1.75, C.z[0] + 0.55, C.x[0] + dx + 0.55, ca + 1.75 + h, C.z[0] + 0.85, 63);
  lamps.add({ p: [cx, ca + 2.2, C.z[0] - 0.6], col: 'white', rad: 3, cd: 150, dir: [0, -0.4, -1], cone: 1.5, size: 3, kind: 'bay', noGlow: true }); lamps.add({ p: [C.x[1] + 0.6, ca + 2.2, cz], col: 'white', rad: 3, cd: 150, dir: [1, -0.4, 0], cone: 1.5, size: 3, kind: 'bay', noGlow: true });
  g.mat('grate').box(C.x[0] - 0.9, ca - 0.04, C.z[0] - 0.9, C.x[1] + 0.9, ca, C.z[0], 12).box(C.x[1], ca - 0.04, C.z[0], C.x[1] + 0.9, ca, C.z[1], 12); g.mat('galv').railing([C.x[0] - 0.9, ca, C.z[0] - 0.9], [C.x[1] + 0.9, ca, C.z[0] - 0.9], 1.05, 1.5, 3, 0.02, 4).railing([C.x[1] + 0.9, ca, C.z[0] - 0.9], [C.x[1] + 0.9, ca, C.z[1]], 1.05, 1.5, 3, 0.02, 4);
  for (const x of [C.x[0] + 0.6, C.x[1] - 0.6]) g.mat('steelDark').bar([x, ca - 0.04, C.z[0] - 0.9], [x, ca - 1.6, sz0], 0.08, 0.08);
  // two sodium floods under the cab that look down at the deck's edge and the files; the name; the mast and its red lamp, a horn
  // (the two floods hang where they hung, on arms off the shaft now that the cab is 8 m over them: plan.js CTRL.floodY; metro.js gives them their pools)
  for (const dz of [1.6, 4.4]) { const z = C.z[0] + dz, fy = C.floodY + 0.25; g.seen(1).mat('steelDark').bar([sx1, fy + 0.12, z], [C.x[1] + 0.5, fy + 0.12, z], 0.08, 0.1, null, true); FIX.flood(g, lamps, [C.x[1] + 0.5, fy - 0.25, z], { dir: [0.55, -1, -0.1], cd: 1700, glow: [3.4, 1.1] }); }
  g.mat('steelDark').box(cx - 2.3, cb - 0.52, C.z[0] - 0.44, cx + 2.3, cb - 0.08, C.z[0] - 0.4, 63 & ~32); label(o.signs, 'YARD 4   CONTROL', [cx, cb - 0.3, C.z[0] - 0.44], 4.2, 0.34, '-z');
  g.mat('steelDark').lattice([cx - 1, cb, cz], [cx - 1, C.mast, cz], 0.6, 0.6, 1.6, 0.035, 0.02, 4); for (let k = 1; k <= 3; k++) g.tube([cx - 1.9, cb + (C.mast - cb) * k / 4, cz], [cx - 0.1, cb + (C.mast - cb) * k / 4, cz], 0.015, 3);
  // (ROUND 3: the mast is lit from its foot: a cold flood on the cab's roof that looks up it (the bake lights the lattice), two small lamps on its cross-arms)
  FIX.flood(g.seen(1), lamps, [cx - 0.35, cb + 0.3, cz - 0.5], { dir: [-0.16, 1, 0.12], col: 'cold', rad: 60, cd: 1100, glow: [2.6, 0.8], cone: 0.7, w: 0.4, h: 0.3 }); for (const k of [1, 2]) FIX.well(g, lamps, [cx - 1.9, cb + (C.mast - cb) * k / 4 + 0.12, cz], { cd: 90, rad: 50, glow: [1.1, 0.5] });
  FIX.beacon(g, lamps, [cx - 1, C.mast + 0.25, cz], { r: 0.18 }); g.mat('galvDark').drum([C.x[1] - 0.6, cb + 0.9, C.z[0] + 0.6], 0.45, 0.7, 12, 0.07, false); g.mat('steelDark').tube([C.x[1] - 0.6, cb, C.z[0] + 0.6], [C.x[1] - 0.6, cb + 0.9, C.z[0] + 0.6], 0.04, 4);
  OVER.drips.push({ a: [C.x[0] - 0.4, cb - 0.6, C.z[0] - 0.4], b: [C.x[1] + 0.4, cb - 0.6, C.z[0] - 0.4], n: 6, level: 0.6, keep: 0, floor: ca });
  return g;
}

/** STORE C-1: the second dock, hung off the viaduct right of the route. Six bays, two levels; the upper one two thirds empty (their hangers are there). */
export function buildDock2(g, lamps, o = {}) {
  const xa = D2.x[0], xb = D2.x[1], za = D2.z[0], zb = D2.z[1], y = D2.y, Q = D2.racks, T = R.portals, lv = Q.h / 2, bays = Math.round((Q.x[1] - Q.x[0]) / 2), z0 = Q.z[0], z1 = Q.z[1];
  g.seen(0.4).mat('steel'); for (let x = xa; x <= xb + 0.01; x += 2.7) g.ibeam([x, y - 0.3, zb], [x, y - 0.3, za + 0.05], 0.5, 0.2, 0.03, 0.018); g.seen(1).ibeam([xa, y - 0.3, za + 0.05], [xb, y - 0.3, za + 0.05], 0.5, 0.2, 0.03, 0.018);
  g.mat('galvDark'); for (const [px, xs] of [[-27, [xa + 0.3, (xa + xb) / 2 - 2]], [-9, [xb - 0.03]]]) for (const x of xs) g.tube([px, T.top - 0.1, T.postZ[0]], [x, y - 0.05, za + 0.06], 0.028, 5);
  // the deck: plate under the racks, a grating over the end towards the route, its rail
  g.mat('steelDark').box(xa, y - 0.05, za, Q.x[1] + 0.3, y, zb, 63, 1.5); g.mat('grate').box(Q.x[1] + 0.3, y - 0.04, za, xb, y, zb, 12); g.mat('yellow').box(Q.x[1] + 0.3, y, za, xb, y + 0.1, za + 0.06, 63 & ~4).box(xb - 0.06, y, za, xb, y + 0.1, zb, 63 & ~4);
  g.mat('galv').railing([Q.x[1] + 0.35, y + 0.1, za + 0.03], [xb, y + 0.1, za + 0.03], 1.0, 1.35, 3, 0.02, 4).railing([xb - 0.03, y + 0.1, za], [xb - 0.03, y + 0.1, zb - 0.1], 1.0, 1.25, 3, 0.02, 4);
  g.mat('steel'); for (let b = 0; b <= bays; b++) for (const z of [z0, z1]) g.box(Q.x[0] + b * 2 - 0.045, y, z - 0.045, Q.x[0] + b * 2 + 0.045, y + Q.h + 0.1, z + 0.045, 63 & ~4, 1.1);
  for (let l = 1; l <= 2; l++) { const yy = y + l * lv; for (const z of [z0, z1]) g.bar([Q.x[0], yy, z], [Q.x[1], yy, z], 0.06, 0.12, [0, 1, 0]); for (let b = 0; b <= bays; b++) g.bar([Q.x[0] + b * 2, yy, z0], [Q.x[0] + b * 2, yy, z1], 0.05, 0.1, [0, 1, 0]); if (l === 1) g.mat('grate').box(Q.x[0], yy + 0.06, z0, Q.x[1], yy + 0.09, z1, 12).mat('steel'); }
  g.mat('steelDark'); for (let b = 0; b < bays; b++) for (let l = 0; l < 2; l++) g.tube([Q.x[0] + b * 2 + 0.05, y + l * lv + 0.1, z1], [Q.x[0] + b * 2 + 1.95, y + (l + 1) * lv - 0.1, z1], 0.014, 3);
  g.mat('mesh').box(Q.x[0], y + 0.12, z0 - 0.06, Q.x[1], y + lv, z0 - 0.058, 48).box(Q.x[0] - 0.06, y + 0.12, z0, Q.x[0] - 0.058, y + Q.h, z1, 3);      // (mesh before the lower level only: the upper one stands open, its gates up)
  // the wall of light behind the units, as in the store tower: figures against light
  for (let l = 0; l < 2; l++) FIX.pane(g.seen(0.3), [Q.x[0] + 0.1, y + l * lv + 0.2, z1 - 0.05, Q.x[1] - 0.1, y + (l + 1) * lv - 0.2, z1 - 0.03], 'white', l ? 0.9 : 1.5, 16);
  let s = 0; for (let l = 0; l < 2; l++) for (let b = 0; b < bays; b++) for (let k = 0; k < 3; k++) { s++; const x = Q.x[0] + b * 2 + 0.38 + k * 0.62, gone = l ? hash(s, 111) < 0.68 : hash(s, 111) < 0.08;
      if (gone) { if (l) g.seen(0.5).mat('galv').tube([x, y + 2 * lv - 0.12, (z0 + z1) / 2], [x, y + 2 * lv - 0.62, (z0 + z1) / 2], 0.012, 3).bar([x - 0.24, y + 2 * lv - 0.62, (z0 + z1) / 2], [x + 0.24, y + 2 * lv - 0.62, (z0 + z1) / 2], 0.03, 0.04, null, true); continue; }
      unit(g.seen(l ? 0.45 : 0.2), x, y + l * lv + (l ? 0.09 : 0), (z0 + z1) / 2 + 0.1, 3000 + s, 1, (hash(s, 112) - 0.5) * 0.14); }
  for (let l = 1; l <= 2; l++) for (const bx of [1, 4]) FIX.tube(g.seen(0.6), lamps, [Q.x[0] + bx * 2 + 1, y + l * lv - 0.14, z0 + 0.12], { along: 'x', len: 1.6, cd: 36, rad: 60, glow: [1.4, 0.5] });
  g.seen(1).mat('steelDark').box(Q.x[0] + 2.2, y + Q.h + 0.12, z0 - 0.1, Q.x[1] - 2.2, y + Q.h + 0.66, z0 - 0.04, 63); label(o.signs, 'STORE C-1   36 UNITS', [(Q.x[0] + Q.x[1]) / 2, y + Q.h + 0.39, z0 - 0.1], 4.8, 0.38, '-z');
  OVER.drips.push({ a: [xa, y - 0.5, za], b: [xb, y - 0.5, za], n: 14, level: 0.8 });
  return g;
}

/** STEAM WHERE THE LENS LOOKS (the critic: "steam and beacons: in no frame I saw"): two flanges that have let go on the bridge's big pipe (one left of THE EYE: its plume goes
 *  up past the store line and away from the eye; one far right), and two low outlets on the wall's face under the second floor's walk, seen from under the bridge (139 to 165). */
export function buildVents(g, o = {}) {
  const yP = B.soffit + 0.42, zP = B.z[0] + 0.2 + 0.5;
  for (const [x, dx] of [[29.0, 1.6], [-37.5, -3.5]]) { g.seen(0.6).mat('galvDark').tube([x - 0.09, yP, zP], [x + 0.09, yP, zP], 0.19, 8, 3); g.mat('steelRust').tube([x, yP, zP], [x, yP + 0.1, zP - 0.42], 0.035, 5, 2); OVER.steam.push([x, yP + 0.2, zP - 0.5, 0.62, dx, -1.2, 13]); }
  for (const x of [-13.5, 19.5]) { const y = 18.3, zf = 75.98; g.seen(1).mat('galvDark').box(x - 0.6, y, zf - 0.5, x + 0.6, y + 1.0, zf, 63 & ~32); g.mat('black').box(x - 0.5, y + 0.1, zf - 0.505, x + 0.5, y + 0.9, zf - 0.5, 16); g.mat('galv'); for (let j = 0; j < 5; j++) g.box(x - 0.52, y + 0.14 + j * 0.17, zf - 0.54, x + 0.52, y + 0.17 + j * 0.17, zf - 0.5, 63 & ~32);
    OVER.steam.push([x, y + 0.6, zf - 1.5, 0.75, x < 0 ? 1.4 : -1.4, -4.2, 13]); }
  return g;
}

/** THE FILES' NUMBER PLATES: under the bridge's south girder, one over every file (the hero file is 01; odd numbers to its left, even to its right). Steel and paint: no lamp. */
export function buildPlates(g, o = {}) {
  const F = YARD.file, y0 = B.soffit, zs = B.z[0] + 0.2; let n = 0;
  for (let k = -19; k <= 19; k++) { const x = F.x + k * YARD.files.pitchX; if (Math.abs(x) > 88 || (k !== 0 && Math.abs(x - 0.1) <= 3)) continue; const num = k === 0 ? 1 : k > 0 ? 1 + 2 * k : -2 * k, t = String(num).padStart(2, '0'), yp = y0 - 0.62;
    g.seen(0.7).mat('galvDark'); for (const dx of [-0.34, 0.34]) g.tube([x + dx, y0, zs - 0.06], [x + dx, yp + 0.2, zs - 0.06], 0.012, 3);
    g.mat('steelDark').box(x - 0.47, yp - 0.24, zs - 0.09, x + 0.47, yp + 0.24, zs - 0.06, 63); label(o.signs, t, [x, yp, zs - 0.09], 0.78, 0.4, '-z'); n++; }
  return n;
}
