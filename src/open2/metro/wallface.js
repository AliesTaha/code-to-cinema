// wallface.js (v11 r3 open2, system `metro`). WHAT IS FIXED TO THE WALL'S FACE, away from the route (metro/plan.js WALLFACE): vertical service rails for the
// crawlers, inspection catwalks on four floors, big ducts, a run of pipes over the plinth. So that the cliff of windows is a machine, not a grid.
// Nothing here is nearer his column than 7.5 m; nothing covers a window (every part stands in the blank strips between them: columns 3 m, rows 4.2 m apart).
import { WALL } from '../map.js';
import { WALLFACE as W } from './plan.js';
import { FIX } from './lamps.js';
import { label } from './signs.js';
import { hash } from './kit.js';
import { OVER } from './over.js';

export function buildWallFace(g, lamps, o = {}) {
  const zf = W.z - 0.02, rz = W.railZ, near = x => Math.abs(x) < 46, y0 = W.y[0], y1 = W.y[1];
  // ---- vertical service rails: two rack rails on stand-offs, a toothed rack between them, a conduit beside ----
  for (const x of W.vertical) { const n = near(x), top = n ? y1 : Math.min(y1, 60 + 90 * hash(Math.round(x), 5)), hg = W.railGauge / 2;
    g.seen(1).mat(n ? 'galv' : 'galvDark'); for (const k of [-1, 1]) g.box(x + k * hg - 0.05, y0, rz, x + k * hg + 0.05, top, rz + 0.12, 63 & ~32, n ? 2.1 : 0);
    g.mat('galvDark').box(x - 0.035, y0, rz + 0.03, x + 0.035, top, rz + 0.07, 63 & ~32);
    g.mat('steel'); for (let y = y0 + 1.0; y < top; y += n ? 2.1 : 4.2) g.box(x - hg - 0.07, y - 0.05, rz + 0.1, x + hg + 0.07, y + 0.05, zf, 63 & ~32);      // stand-offs to the wall
    if (n) { for (let y = y0 + 0.4; y < top; y += 0.42) g.mat('steelDark').box(x - 0.03, y, rz + 0.01, x + 0.03, y + 0.18, rz + 0.03, 63 & ~32);                      // the rack's teeth (every third stands for three)
      for (let y = y0 + 5.2, k = 0; y < top; y += 8.4, k++) { g.mat('steelDark').box(x - hg - 0.42, y, zf - 0.22, x - hg - 0.1, y + 0.55, zf, 63 & ~32); g.mat('galvDark').tube([x - hg - 0.26, y + 0.55, zf - 0.1], [x - hg - 0.26, y + 4.0, zf - 0.1], 0.02, 4); }      // junction boxes and their conduit
      g.mat('rubber').tube([x + hg + 0.2, y0, zf - 0.05], [x + hg + 0.2, top, zf - 0.05], 0.03, 5); g.mat('galvDark'); for (let y = y0 + 2; y < top; y += 4.2) g.box(x + hg + 0.14, y, zf - 0.09, x + hg + 0.26, y + 0.04, zf, 63 & ~32); } }
  // ---- inspection catwalks: brackets every 3 m (under each blank strip), a grating, edge channels, a railing, a tray of cables under it ----
  for (const C of W.catwalks) for (const [a, b] of C.parts) { const y = C.y, za = C.z[0], zb = C.z[1];
    for (let x = Math.ceil((a - 1.5) / 3) * 3 + 1.5; x <= b; x += 3) { const n = near(x); g.seen(0.7).mat('steel').bar([x, y - 0.08, zb], [x, y - 0.08, za + 0.03], 0.07, 0.12, null, true); if (n) g.bar([x, y - 0.95, zb], [x, y - 0.14, za + 0.12], 0.06, 0.06); }
    for (const [xa, xb] of [[Math.max(a, -46), Math.min(b, 46)], [a, Math.min(b, -46)], [Math.max(a, 46), b]]) { if (xb <= xa) continue; const n = near((xa + xb) / 2);
      g.seen(0.9).mat(n ? 'grate' : 'steelDark').box(xa, y - 0.03, za, xb, y, zb, 12); g.mat('steelDark').box(xa, y - 0.14, za - 0.03, xb, y + 0.02, za + 0.03, 63 & ~32, n ? 3 : 0);
      g.mat('galv').railing([xa, y, za], [xb, y, za], C.rail, n ? 1.5 : 3, n ? 3 : 2, 0.02, 4);
      if (n) { g.mat('galvDark').box(xa, y - 0.36, zb - 0.4, xb, y - 0.33, zb - 0.08, 4 | 16, 3); g.mat('rubber'); for (let k = 0; k < 3; k++) g.tube([xa, y - 0.31, zb - 0.34 + k * 0.1], [xb, y - 0.31, zb - 0.34 + k * 0.1], 0.026, 5); } }
    // the ends by his column: a landing with a gate, a ladder down the rail
    for (const xe of [a, b]) if (Math.abs(xe) < 12) g.seen(1).mat('yellow').tube([xe, y, za], [xe, y + C.rail, za], 0.03, 5).tube([xe, y, zb - 0.05], [xe, y + C.rail, zb - 0.05], 0.03, 5).tube([xe, y + C.rail, za], [xe, y + C.rail, zb - 0.05], 0.025, 5).tube([xe, y + C.rail * 0.5, za], [xe, y + C.rail * 0.5, zb - 0.05], 0.02, 5);
    // cold well-glass lamps on the wall over the walk, where it meets a vertical rail (never nearer his window than 10 m)
    // (the two rails beside his column end the walks: on the two lower floors their landings have a lamp too: 19 m and more under his window)
    for (const x of [-7.5, 10.5]) if (C.floor <= 5 && ((x < 0 && b > -9) || (x > 0 && a < 12))) { const xl = x < 0 ? x - 1.0 : x + 1.0; g.seen(1).mat('steelDark').bar([xl, y + 2.05, zf], [xl, y + 2.05, zf - 0.3], 0.04, 0.04); FIX.well(g, lamps, [xl, y + 1.95, zf - 0.3], { cd: 170 });
      g.mat('steelDark').box(xl - 0.5, y + 1.25, zf - 0.03, xl + 0.5, y + 1.6, zf, 63 & ~32); label(o.signs, 'LEVEL ' + String(C.floor).padStart(2, '0'), [xl, y + 1.425, zf - 0.03], 0.86, 0.24, '-z'); }
    for (const x of W.vertical) if (x >= a && x <= b && Math.abs(x) < 80 && Math.abs(x) > 9) { g.seen(1).mat('steelDark').bar([x + 0.9, y + 2.05, zf], [x + 0.9, y + 2.05, zf - 0.3], 0.04, 0.04); FIX.well(g, lamps, [x + 0.9, y + 1.95, zf - 0.3], { cd: 200 }); } }
  // ---- ducts: galvanised, banded, each to its own height, an elbow into the wall ----
  for (const x of W.ducts) { const top = 40 + 100 * hash(Math.round(x), 9); g.seen(1).mat('galv').box(x - 0.65, y0, zf - 0.7, x + 0.65, top, zf, 63 & ~(32 | 4), 3); for (let y = y0 + 1.05; y < top; y += 2.1) g.box(x - 0.69, y - 0.04, zf - 0.74, x + 0.69, y + 0.04, zf, 63 & ~32); }
  // ---- over the plinth, the whole length but his gate: three pipes on brackets ----
  for (const [xa, xb] of [[WALL.x0 + 4, -8.5], [11.5, WALL.x1 - 4]]) { let k = 0; for (const [dy, r, m] of [[0.5, 0.12, 'steelPale'], [0.86, 0.09, 'steelRust'], [1.14, 0.06, 'steel']]) { g.seen(1).mat(m); for (let x = xa; x < xb; x += 12) g.tube([x, y0 + dy, zf - 0.22 - 0.02 * k], [Math.min(x + 12, xb), y0 + dy, zf - 0.22 - 0.02 * k], r, Math.abs(x) < 60 ? 7 : 5); k++; }
    g.mat('galvDark'); for (let x = xa + 1.5; x < xb; x += 3) g.box(x - 0.03, y0 + 0.3, zf - 0.4, x + 0.03, y0 + 1.3, zf, 63 & ~32); }
  // ================= ROUND 2 (the critic's finding 1: "in place the cliff of windows is still a grid": what was here was 2 to 4 pixels wide at 3840, dark on dark) =================
  // ---- (1) a strip of cold light under the outer edge of every catwalk, as far as the yard sees: the four galleries are four lines of light on the cliff. A strip in
  //      twelve has failed, some burn low. (Each is a pane 0.28 m high: the material keeps it three pixels high at any distance.) The light it throws on the walk is baked. ----
  for (const C of W.catwalks) for (const [a, b] of [[-210, -8.2], [11.2, 210]]) { const xa = Math.max(a, -156), xb = Math.min(b, 156), za = C.z[0]; let k = 0;      // (round 2's strips, where they were: the walks of floors 2 and 5 are longer now: below)
    for (let x = xa; x < xb - 0.5; x += 6, k++) { const x2 = Math.min(x + 6, xb) - 0.14, h = hash(Math.round(x * 3), C.floor * 7 + 1); if (h < 0.085) continue; const rad = (Math.abs(x) < 70 ? 5.5 : 3.6) * (h > 0.82 ? 0.45 : 1);
      FIX.pane(g.seen(1), [x + 0.14, C.y - 0.45, za - 0.055, x2, C.y - 0.17, za - 0.03], 'cold', rad, 16); lamps.add({ p: [(x + x2) / 2, C.y - 0.55, za - 0.25], col: 'cold', rad, cd: 4.4 * rad, cone: 3.2, size: 0.28, kind: 'strip', noGlow: true }); } }
  // (ROUND 3, the critic's finding 4) the inner stretch of the walks of floors 2 and 5, in to the risers: its own strip of light on each side, whole
  for (const C of W.catwalks) if (C.floor <= 5) for (const [x, x2] of [[C.parts[0][1] + 0.1, -8.2 - 0.14], [11.2 + 0.14, C.parts[1][0] - 0.1]]) { const xa = Math.min(x, x2), xb = Math.max(x, x2), za = C.z[0], rad = 5.5;
    FIX.pane(g.seen(1), [xa, C.y - 0.45, za - 0.055, xb, C.y - 0.17, za - 0.03], 'cold', rad, 16); lamps.add({ p: [(xa + xb) / 2, C.y - 0.55, za - 0.25], col: 'cold', rad, cd: 4.4 * rad, cone: 3.2, size: 0.28, kind: 'strip', noGlow: true }); }
  // ---- (2) the floors' numbers, a storey's blank band high, in the film's stencil: 02, 05, 08, 12 beside the landings (both digits in one blank strip between two columns of windows) ----
  // (ROUND 3, the critic's finding 6: "the floor numerals are half hidden by their own catwalks from below": they stood 0.37 to 2.27 m over the floor's level, behind a deck
  //  1.05 m deep and its rail as the lens under the viaduct saw them. They stand 2.35 to 4.25 m over it now, beside that floor's windows: over the rail from every lens of the flight)
  const NUM_UP = 3.3;
  for (const C of W.catwalks) { const t = String(C.floor).padStart(2, '0'), y = WALL.floor0 + C.floor * WALL.pitchY + NUM_UP;
    for (const xn of [-10.5, -37.5, -64.5, 16.5, 40.5, 67.5]) label(o.signs, t, [xn, y, zf], 2.3, 1.9, '-z', 'paint', 2); }
  // (ROUND 3, finding 4: one numeral a floor where the climb's frame has its right edge: every floor from 0 to 7, in the blank strip x = 6.2 .. 8.8)
  for (let k = 0; k <= 7; k++) { const onWalk = W.catwalks.some(c => c.floor === k && c.parts[1][0] < 8.8); label(o.signs, String(k).padStart(2, '0'), [7.5, WALL.floor0 + k * WALL.pitchY + (onWalk ? NUM_UP : 1.32), zf], 2.3, 1.9, '-z', 'paint', 2); }
  // ---- (3) the ducts breathe: louvred outlets up each of them, and at three a plume (metro/wet.js) ----
  for (const x of W.ducts) { const top = 40 + 100 * hash(Math.round(x), 9); for (let y = y0 + 9.4, k = 0; y < top - 3; y += 12.6, k++) { g.seen(1).mat('galvDark').box(x - 0.52, y, zf - 0.86, x + 0.52, y + 1.3, zf - 0.7, 63 & ~32); g.mat('black').box(x - 0.44, y + 0.1, zf - 0.865, x + 0.44, y + 1.2, zf - 0.86, 16);
      g.mat('galv'); for (let j = 0; j < 6; j++) g.box(x - 0.46, y + 0.14 + j * 0.19, zf - 0.9, x + 0.46, y + 0.17 + j * 0.19, zf - 0.86, 63 & ~32);
      if (k === 1 && Math.abs(x) < 55) OVER.steam.push([x, y + 0.7, zf - 1.6, 0.6, x < 0 ? 1.6 : -1.6, -4.0, 11]); } }
  // ---- (4) two risers beside his column, where the climb's frame has its edges (186 to 206): a downpipe with its conduits on the right, a ladder of cables on the left, a
  //      plate at every floor. Unlit; they end two floors under his window; nothing of them is nearer the route than 6.3 m (lab/v11/open2/metro/tools: measured). ----
  { const yt = 41.0; g.seen(1).mat('galv').tube([-5.15, y0, zf - 0.13], [-5.15, yt, zf - 0.13], 0.07, 7, 2); g.mat('galvDark').tube([-4.99, y0, zf - 0.05], [-4.99, yt - 0.6, zf - 0.05], 0.02, 4).tube([-4.94, y0, zf - 0.05], [-4.94, yt - 1.4, zf - 0.05], 0.016, 4);
    for (let y = y0 + 0.9; y < yt; y += 2.1) { g.mat('steelDark').box(-5.3, y - 0.035, zf - 0.22, -4.9, y + 0.035, zf, 63 & ~32); g.mat('galvDark').tube([-5.25, y, zf - 0.13], [-5.05, y, zf - 0.13], 0.085, 6, 3); }
    g.mat('steelRust').tube([-5.15, yt, zf - 0.13], [-5.15, yt + 0.25, zf - 0.02], 0.07, 6, 0);      // its shoe into the wall
    g.mat('steelDark').ladder([5.4, y0, zf - 0.09], [5.4, yt, zf - 0.09], 0.4, [1, 0, 0], 0.016); g.mat('rubber'); for (const [dx, r] of [[-0.11, 0.024], [0, 0.03], [0.1, 0.02]]) g.tube([5.4 + dx, y0, zf - 0.05], [5.4 + dx, yt - 0.3 - 1.5 * Math.abs(dx) * 10, zf - 0.05], r, 4);
    // (ROUND 3, the critic's finding 4: "what stands at 6.4 m is dark on dark": on every floor from 0 to 7 a small cold lamp on a bracket beside each riser, and under it
    //  the floor's number on a plate, lit by it. The lamps are 6.7 m and more from the route (measured: tools2/measure.mjs), the highest 11 m from his window's middle.)
    const RL = W.risers.lamps; for (let k = 0; k < RL.floors; k++) { const y = WALL.floor0 + k * WALL.pitchY + RL.dy, t = String(k).padStart(2, '0');
      for (const x of RL.x) { const s = x < 0 ? -1 : 1; g.seen(1).mat('steelDark').bar([x, y + 0.11, zf], [x, y + 0.11, RL.z], 0.035, 0.035).box(x - 0.07, y + 0.05, zf - 0.03, x + 0.07, y + 0.19, zf, 63 & ~32);
        FIX.well(g, lamps, [x, y, RL.z], { cd: 70, rad: 45, glow: [1.0, 0.5] });
        const xp = x + s * 0.2; g.mat('steelDark').box(xp - 0.27, y - 0.7, zf - 0.035, xp + 0.27, y - 0.4, zf - 0.03, 16 | 1 | 2 | 4 | 8); label(o.signs, t, [xp, y - 0.55, zf - 0.035], 0.46, 0.24, '-z'); } } }
  return g;
}
