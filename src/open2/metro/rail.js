// rail.js (v11 r3 open2, system `metro`). THE ELEVATED RAIL along the wall's foot (metro/plan.js RAIL): a concrete trough on hammerhead piers, RIBBED underneath
// (the ribs run the way the lens flies: at 31 m/s, 4 m under them, they are what stays sharp), one track, catenary portals over every pier, wires, signals;
// and THE DOCK on its south side: a steel platform hung off the viaduct with racks of stored units behind mesh. The train is `swarm`'s.
import { RAIL as R, DOCK as D } from './plan.js';
import { FIX } from './lamps.js';
import { label } from './signs.js';
import * as THREE from 'three';
import { hash } from './kit.js';
import { unit } from './unit.js';
import { OVER } from './over.js';

// (ROUND 2: the stored unit is the film's own android now: metro/unit.js)
export { unit };

export function buildRail(g, lamps, o = {}) {
  const x0 = R.x[0], x1 = R.x[1], zs = R.z[0], zn = R.z[1], y0 = R.soffit, P = R.parapet, ys = R.slabY, zc = R.trackZ, yr = R.railY, near = x => Math.abs(x) < 80;
  // ---- the trough: two edge beams (its walls), the slab, the ribs under it ----
  g.seen(1).mat('concrete').box(x0, y0, zs, x1, P.top, P.z[1], 63 & ~32, 2.2); g.box(x0, ys, P.z[1] - 0.001, x1, P.top, P.z[1], 32, 3);                          // the south wall (its face looks at the lens)
  g.box(x0, y0, P.z[2], x1, P.top, zn, 63 & ~16, 2.2); g.box(x0, ys, P.z[2], x1, P.top, P.z[2] + 0.001, 16, 3);
  g.mat('concreteDark').box(x0, ys - 0.02, P.z[1], x1, ys, P.z[2], 8, 3);                                                                                       // the slab's top (the track bed)
  g.seen(0.12).mat('concrete').box(x0, y0 + 0.35, P.z[1], x1, y0 + 0.351, P.z[2], 4, 1.5);                                                                     // its underside
  for (let x = x0 + 0.75; x < x1; x += 1.5) g.box(x - 0.13, y0, P.z[1], x + 0.13, y0 + 0.35, P.z[2], 4 | 1 | 2, near(x) ? 1.2 : 0);                             // the ribs
  // ---- the track; a walkway rail on the north wall; cable-duct lids ----
  g.seen(1).mat('steelRust'); for (const k of [-1, 1]) g.box(x0, ys, zc + k * R.gauge / 2 - 0.035, x1, yr, zc + k * R.gauge / 2 + 0.035, 63 & ~4);
  g.mat('galv').railing([x0, P.top, zn - 0.1], [x1, P.top, zn - 0.1], 0.95, 3, 2, 0.02, 4);
  g.mat('concretePale'); for (let x = x0; x < x1; x += 2) g.box(x + 0.02, P.top, zs + 0.03, x + 1.98, P.top + 0.03, zs + 0.23, 63 & ~4);
  // ---- under it: a tray of cables inside the ribs' depth on the north side, two pipes on the south side, tube lamps between the ribs, lying the way the lens flies ----
  g.seen(0.15).mat('galvDark').box(x0, y0 + 0.03, zn - 0.75, x1, y0 + 0.06, zn - 0.35, 4 | 16 | 32, 3); g.mat('steelRust'); for (let x = x0; x < x1; x += 9) g.tube([x, y0 + 0.12, zs + 0.5], [x + 9, y0 + 0.12, zs + 0.5], 0.07, 7).tube([x, y0 + 0.1, zs + 0.72], [x + 9, y0 + 0.1, zs + 0.72], 0.045, 6);
  for (const x of (o.lampX || [])) FIX.tube(g.seen(0.15), lamps, [x, y0 + 0.2, zc], { along: 'z', len: 1.8, cd: 150, rad: 88, glow: [2.4, 0.9] });
  // ---- small things that tell its age: drain spouts through the south wall and what runs from them; a conduit along every fourth rib with its boxes; cables that sag from rib to rib (none near the route) ----
  g.seen(1).mat('steelRust'); for (let x = -70.5; x <= 71; x += 6) g.tube([x, y0 + 0.42, zs + 0.02], [x, y0 + 0.36, zs - 0.16], 0.035, 6, 2);
  g.seen(0.15); for (let x = x0 + 0.75, k = 0; x < x1; x += 1.5, k++) { if (!near(x) || k % 4) continue; g.mat('galvDark').tube([x + 0.16, y0 + 0.28, P.z[1] + 0.1], [x + 0.16, y0 + 0.28, P.z[2] - 0.1], 0.016, 4); g.mat('steelDark').box(x + 0.13, y0 + 0.2, zc - 0.11 + 0.9 * ((k / 4) % 3 - 1), x + 0.25, y0 + 0.34, zc + 0.11 + 0.9 * ((k / 4) % 3 - 1), 63 & ~8); }
  // (ROUND 2, the critic's finding 8: "the panels between the ribs are bare, 6 to 7 m off") between every two ribs within 27 m of the route: a conduit on saddles with a box,
  //  two anchor plates with their nuts, here and there a drain stub that drips, a second cable that sags lower: none of it under y = 9.1, none within 1.2 m of the north edge
  { let k = 0; for (let x = x0 + 1.5; x < x1; x += 1.5, k++) { if (Math.abs(x) > 27) continue; const h1 = hash(k, 121), h2 = hash(k, 122), h3 = hash(k, 123), ysl = y0 + 0.35;
      if (h1 < 0.7) { const cx = x - 0.45 + 0.9 * h2; g.seen(0.15).mat('galvDark').tube([cx, ysl - 0.02, P.z[1] + 0.12], [cx, ysl - 0.02, P.z[2] - 0.12], 0.014, 4); g.mat('steelDark'); for (let z = P.z[1] + 0.5; z < P.z[2] - 0.3; z += 0.8) g.box(cx - 0.03, ysl - 0.04, z - 0.012, cx + 0.03, ysl, z + 0.012, 63 & ~8); g.box(cx - 0.07, ysl - 0.08, zc - 0.8 + 1.6 * h3 - 0.06, cx + 0.07, ysl, zc - 0.8 + 1.6 * h3 + 0.06, 63 & ~8); }
      for (const [dx, dz] of [[-0.3, -1.0 + 0.6 * h2], [0.32, 0.5 + 0.7 * h3]]) { g.seen(0.15).mat('steelRust').box(x + dx - 0.11, ysl - 0.014, zc + dz - 0.11, x + dx + 0.11, ysl, zc + dz + 0.11, 63 & ~8); g.mat('galvDark'); for (const [a, b] of [[-0.07, -0.07], [0.07, -0.07], [0.07, 0.07], [-0.07, 0.07]]) g.box(x + dx + a - 0.014, ysl - 0.036, zc + dz + b - 0.014, x + dx + a + 0.014, ysl - 0.014, zc + dz + b + 0.014, 63 & ~8); }
      if (h3 < 0.22 && Math.abs(x) > 2.6) { const z = P.z[1] + 0.5 + 2.3 * h1; g.seen(0.15).mat('steelRust').tube([x + 0.5, ysl, z], [x + 0.5, y0 + 0.02, z], 0.04, 6, 2); OVER.drips.push({ a: [x + 0.5, y0 + 0.02, z], b: [x + 0.52, y0 + 0.02, z], n: 3, level: 0.9, keep: 2.6 }); }
      if (h2 > 0.6 && Math.abs(x) > 1.0) { const z = zs + 0.9 + 1.5 * h1; g.seen(0.15).mat('rubber').cable([x - 0.62 - 1.5, y0 + 0.05, z], [x + 0.62, y0 + 0.05, z + 0.3], 0.2 + 0.08 * h3, 0.017, 8, 4); } } }
  g.mat('rubber'); for (let x = -68.25; x < 70; x += 4.5) { if (Math.abs(x) < 4) continue; const z = zs + 1.1 + 1.9 * hash(Math.round(x * 4), 21); g.cable([x - 0.62, y0 + 0.04, z], [x + 0.62, y0 + 0.04, z], 0.12 + 0.16 * hash(Math.round(x * 4), 22), 0.014, 6, 4); }
  // ---- the piers: a stem, a hammerhead that spreads under both walls, bearings, a drain, a number plate's place ----
  const pw = R.pier.w / 2, pd = R.pier.d / 2, hf = R.pier.headFrom, hd = R.pier.headD / 2, yh = y0 - 0.22;
  for (let x = R.pier.x0 - 12 * R.pier.pitch; x <= x1; x += R.pier.pitch) { const sub = near(x) ? 1.6 : 0;
    g.seen(1).mat('concrete'); if (near(x)) g.pier(x - pw, zc - pd, x + pw, zc + pd, 0, hf, { ch: 0.16, sub }); else g.prism(x - pw, zc - pd, x + pw, zc + pd, 0, hf, 0.16, sub);      // (ROUND 3: kit.js pier)
    g.quad([x + pw, hf, zc - pd], [x - pw, hf, zc - pd], [x - pw, yh - 0.4, zc - hd], [x + pw, yh - 0.4, zc - hd], sub).quad([x - pw, hf, zc + pd], [x + pw, hf, zc + pd], [x + pw, yh - 0.4, zc + hd], [x - pw, yh - 0.4, zc + hd], sub);      // the head's two sloping faces
    g.quad([x - pw, hf, zc - pd], [x - pw, hf, zc + pd], [x - pw, yh - 0.4, zc + hd], [x - pw, yh - 0.4, zc - hd], sub).quad([x + pw, hf, zc + pd], [x + pw, hf, zc - pd], [x + pw, yh - 0.4, zc - hd], [x + pw, yh - 0.4, zc + hd], sub);      // its two cheeks
    g.box(x - pw, yh - 0.4, zc - hd, x + pw, yh, zc + hd, 63 & ~4, sub); g.mat('steelDark'); for (const z of [zs + 0.13, zn - 0.13]) g.box(x - 0.3, yh, z - 0.16, x + 0.3, y0, z + 0.16, 63);
    g.mat('steelRust').tube([x + pw + 0.06, 0.1, zc + pd - 0.3], [x + pw + 0.06, yh - 0.3, zc + pd - 0.3], 0.05, 6); g.mat('yellow').prism(x - pw - 0.012, zc - pd - 0.012, x + pw + 0.012, zc + pd + 0.012, 0, 0.9, 0.165);
    if (near(x)) {      // (ROUND 2, the critic's finding 8: what a pier is at nine metres) a steel guard round its foot, a cable ladder up the face that looks at the route, a bench mark
      // (ROUND 3: a hoop before each end, inside the pier's own width, as at the bridge's piers: round 2's posts stood in the file's line)
      g.mat('steelDark'); for (const sz of [-1, 1]) { const zg = zc + sz * (pd + 0.22), xg = pw - 0.1; for (const yy of [0.5, 0.95]) g.tube([x - xg, yy, zg], [x + xg, yy, zg], 0.04, 5); for (const sx of [-1, 1]) { g.tube([x + sx * xg, 0, zg], [x + sx * xg, 1.0, zg], 0.045, 5, 2); g.tube([x + sx * xg, 0.95, zg], [x + sx * xg, 0.95, zc + sz * pd], 0.035, 5); } }
      const fx = x > 0 ? x - pw - 0.05 : x + pw + 0.05; const lz = zc - 0.72; g.mat('galvDark').ladder([fx, 0.4, lz], [fx, hf - 0.3, lz], 0.36, [0, 0, 1], 0.014); g.mat('rubber'); for (const dz of [-0.09, 0, 0.1]) g.tube([fx, 0.4, lz + dz], [fx, hf - 0.3, lz + dz], 0.022, 4);      // (ROUND 3: on the flat south of the sunk panel: it stood across the pier's number)
      g.mat('steelPale').box(x - 0.11, 1.42, zc - pd - 0.014, x + 0.11, 1.58, zc - pd, 63 & ~32); const nm = 'L2-' + String(Math.round((x - R.pier.x0) / R.pier.pitch) + 13).padStart(2, '0'); label(o.signs, nm, [x, 3.7, zc - pd], 0.58, 0.21, '-z'); label(o.signs, nm, [x - pw + 0.05, 3.7, zc], 0.9, 0.32, '-x'); label(o.signs, nm, [x + pw - 0.05, 3.7, zc], 0.9, 0.32, '+x'); }      // (on the sunk panels)
    // the catenary portal over it: two posts, a lattice beam, the registration arm; feeders on the south post
    const T = R.portals, za = T.postZ[0], zb = T.postZ[1], yb = (T.beamY[0] + T.beamY[1]) / 2;
    g.mat('steelDark').ibeam([x, P.top, za], [x, T.top, za], 0.2, 0.16, 0.02, 0.014, [0, 0, 1]).ibeam([x, P.top, zb], [x, T.top, zb], 0.2, 0.16, 0.02, 0.014, [0, 0, 1]);
    g.lattice([x, yb, za], [x, yb, zb], 0.28, T.beamY[1] - T.beamY[0], 0.62, 0.028, 0.016, 4, [0, 1, 0]);
    g.mat('galvDark').tube([x, T.beamY[0], zc - 0.5], [x, R.wireY + 0.62, zc - 0.5], 0.03, 5).tube([x, R.wireY + 0.62, zc - 0.5], [x + 0.25, R.wireY + 0.03, zc], 0.018, 4).tube([x, R.wireY + 0.62, zc - 0.5], [x, R.wireY + 0.62, zc + 0.05], 0.018, 4);
    g.mat('glass'); for (let k = 0; k < 3; k++) g.drum([x, R.wireY + 0.66 + k * 0.07, zc + 0.05], 0.055, 0.035, 6, 0.03, true);                                 // an insulator
    g.mat('steelDark').bar([x, T.top - 0.15, za], [x, T.top - 0.15, za - 0.55], 0.05, 0.05, null, true); g.mat('glass'); for (const dz of [-0.25, -0.5]) for (let k = 0; k < 2; k++) g.drum([x, T.top - 0.12 + k * 0.06, za + dz], 0.05, 0.03, 6, 0.028, true); }
  // ---- the wires: the contact wire, the messenger over it with its droppers, two feeders ----
  g.mat('black'); const pit = R.pier.pitch; for (let x = R.pier.x0 - 12 * pit; x + pit <= x1 + 0.1; x += pit) { g.tube([x, R.wireY, zc], [x + pit, R.wireY, zc], 0.011, 4); const yM = R.wireY + 0.64, sag = 0.42;
    g.cable([x, yM, zc + 0.05], [x + pit, yM, zc + 0.05], sag, 0.011, 8, 4); for (let k = 1; k < 6; k++) { const t = k / 6; g.tube([x + pit * t, yM - sag * 4 * t * (1 - t), zc + 0.03], [x + pit * t, R.wireY, zc], 0.005, 3); }
    for (const dz of [-0.25, -0.5]) g.cable([x, R.portals.top - 0.02, R.portals.postZ[0] + dz], [x + pit, R.portals.top - 0.02, R.portals.postZ[0] + dz], 0.34, 0.015, 8, 4); }
  // ---- stencils on the south wall's face: over the gate, and along the line ----
  label(o.signs, 'INTAKE 01', [1.0, y0 + 0.66, zs], 3.6, 0.62, '-z', 'paint', 2); for (const [x, t] of [[-31, 'LINE 2   WALL FOOT'], [36, 'LINE 2   WALL FOOT'], [-70, 'HALDEN CENTRAL'], [75, 'HALDEN CENTRAL']]) label(o.signs, t, [x, y0 + 0.66, zs], 5.2, 0.5, '-z');
  // ---- signals on the south wall: a post, a hooded head, a red and a white aspect ----
  for (const x of R.signals) { g.seen(1).mat('steelDark').tube([x, P.top, zs + 0.13], [x, 12.75, zs + 0.13], 0.05, 6, 2).box(x - 0.11, 12.0, zs - 0.02, x + 0.11, 12.7, zs + 0.28, 63);
    for (const s of [-1, 1]) { g.mat('lamp').glow([1.0, 0.045, 0.03], 70).box(x + s * 0.112, 12.42, zs + 0.07, x + s * 0.118, 12.56, zs + 0.19, s > 0 ? 2 : 1).glow([0.84, 0.92, 1.0], 40).box(x + s * 0.112, 12.14, zs + 0.07, x + s * 0.118, 12.28, zs + 0.19, s > 0 ? 2 : 1); }      // (the aspects look along the line; their 6 mm edges do not shine)
    lamps.add({ p: [x, 12.49, zs + 0.13], col: 'red', rad: 70, cd: 14, cone: 3.2, size: 0.14, glow: [0.9, 0.6], kind: 'signal' }); lamps.add({ p: [x, 12.21, zs + 0.13], col: 'white', rad: 40, cd: 10, cone: 3.2, size: 0.14, glow: [0.7, 0.4], kind: 'signal' }); }
  return g;
}

/** THE DOCK and its racks of stored units (plan.js DOCK). */
export function buildDock(g, lamps, o = {}) {
  const xa = D.x[0], xb = D.x[1], za = D.z[0], zb = D.z[1], y = D.y, K = D.racks, zs = R.z[0], T = R.portals;
  // cantilever beams off the viaduct's south wall, an edge beam, hangers from the catenary posts
  g.seen(0.4).mat('steel'); for (let x = xa; x <= xb + 0.01; x += 2.7) { g.ibeam([x, y - 0.3, zb], [x, y - 0.3, za + 0.05], 0.5, 0.2, 0.03, 0.018); }
  g.seen(1).ibeam([xa, y - 0.3, za + 0.05], [xb, y - 0.3, za + 0.05], 0.5, 0.2, 0.03, 0.018);
  g.mat('galvDark'); for (const [px, xs] of [[R.pier.x0, [xa + 0.03]], [R.pier.x0 + R.pier.pitch, [xb - 0.3, (xa + xb) / 2 + 2]]]) for (const x of xs) g.tube([px, T.top - 0.1, T.postZ[0]], [x, y - 0.05, za + 0.06], 0.028, 5);
  // the deck: a grating over the clear end (the arm's), plate under the racks
  g.mat('grate').box(xa, y - 0.04, za, K.x[0] - 0.3, y, zb, 12); g.mat('steelDark').box(K.x[0] - 0.3, y - 0.05, za, xb, y, zb, 63, 1.5); g.mat('yellow').box(xa, y, za, K.x[0] - 0.3, y + 0.1, za + 0.06, 63 & ~4).box(xa, y, za, xa + 0.06, y + 0.1, zb, 63 & ~4);
  g.mat('galv').railing([xa, y + 0.1, za + 0.03], [K.x[0] - 0.35, y + 0.1, za + 0.03], 1.0, 1.35, 3, 0.02, 4).railing([xa + 0.03, y + 0.1, za], [xa + 0.03, y + 0.1, zb - 0.1], 1.0, 1.25, 3, 0.02, 4);
  // the racks: two levels, five bays; mesh on the face that looks at the yard and on both ends; units standing in them, three to a bay
  const lv = K.h / 2, bays = Math.round((K.x[1] - K.x[0]) / 2), z0 = K.z[0], z1 = K.z[1];
  g.mat('steel'); for (let b = 0; b <= bays; b++) for (const z of [z0, z1]) g.box(K.x[0] + b * 2 - 0.045, y, z - 0.045, K.x[0] + b * 2 + 0.045, y + K.h + 0.1, z + 0.045, 63 & ~4, 1.1);
  for (let l = 1; l <= 2; l++) { const yy = y + l * lv; for (const z of [z0, z1]) g.bar([K.x[0], yy, z], [K.x[1], yy, z], 0.06, 0.12, [0, 1, 0]); for (let b = 0; b <= bays; b++) g.bar([K.x[0] + b * 2, yy, z0], [K.x[0] + b * 2, yy, z1], 0.05, 0.1, [0, 1, 0]);
    if (l === 1) g.mat('grate').box(K.x[0], yy + 0.06, z0, K.x[1], yy + 0.09, z1, 12).mat('steel'); }
  g.mat('steelDark'); for (let b = 0; b < bays; b++) for (let l = 0; l < 2; l++) g.tube([K.x[0] + b * 2 + 0.05, y + l * lv + 0.1, z1], [K.x[0] + b * 2 + 1.95, y + (l + 1) * lv - 0.1, z1], 0.014, 3);      // back bracing
  g.mat('mesh').box(K.x[0], y + 0.12, z0 - 0.06, K.x[1], y + K.h, z0 - 0.058, 48).box(K.x[0] - 0.06, y + 0.12, z0, K.x[0] - 0.058, y + K.h, z1, 3).box(K.x[1] + 0.058, y + 0.12, z0, K.x[1] + 0.06, y + K.h, z1, 3);
  for (let l = 0; l < 2; l++) FIX.pane(g.seen(0.3), [K.x[0] + 0.1, y + l * lv + 0.2, z1 - 0.05, K.x[1] - 0.1, y + (l + 1) * lv - 0.2, z1 - 0.03], 'white', l ? 1.1 : 1.6, 16);      // (ROUND 2: a wall of light behind them: figures against light)
  let s = 0; for (let l = 0; l < 2; l++) for (let b = 0; b < bays; b++) for (let k = 0; k < 3; k++) { s++; if (hash(s, 7) < 0.1) continue; unit(g.seen(l ? 0.45 : 0.2), K.x[0] + b * 2 + 0.38 + k * 0.62, y + l * lv + (l ? 0.09 : 0), (z0 + z1) / 2 + 0.1, s, 1, (hash(s, 113) - 0.5) * 0.14); }
  // cold tubes under each level's front beam, and two over the clear end on an arm from the rack's corner
  for (let l = 1; l <= 2; l++) for (const bx of [1, 3]) FIX.tube(g.seen(0.6), lamps, [K.x[0] + bx * 2 + 1, y + l * lv - 0.14, z0 + 0.12], { along: 'x', len: 1.6, cd: 36, rad: 60, glow: [1.4, 0.5] });
  g.seen(1).mat('steelDark').bar([K.x[0], y + K.h + 0.3, (z0 + z1) / 2], [K.x[0] - 3.0, y + K.h + 0.3, (z0 + z1) / 2], 0.07, 0.1, null, true).bar([K.x[0], y + K.h + 0.1, (z0 + z1) / 2], [K.x[0], y + K.h + 0.36, (z0 + z1) / 2], 0.07, 0.07);
  for (const dx of [-1.2, -2.6]) FIX.tube(g, lamps, [K.x[0] + dx, y + K.h + 0.2, (z0 + z1) / 2], { along: 'x', len: 1.2, cd: 170, rad: 90, glow: [2.4, 0.9] });
  g.seen(1).mat('steelDark').box(K.x[0] + 1.6, y + K.h + 0.12, z0 - 0.1, K.x[1] - 1.6, y + K.h + 0.66, z0 - 0.04, 63); label(o.signs, 'STORE C-2   30 UNITS', [(K.x[0] + K.x[1]) / 2, y + K.h + 0.39, z0 - 0.1], 4.8, 0.38, '-z');
  return g;
}
