// bridge.js (v11 r3 open2, system `metro`). THE SKY-BRIDGE over the yard (metro/plan.js BRIDGE): two plate girders 2.3 m deep on blade piers, an open roadway on
// top for the carriers, and between the girders, seen from below as the lens comes: cross girders, wind bracing, pipes, a duct, a cable tray, work lamps.
// On its south edge, left of the route: the frame that carries THE EYE (metro/screens.js makes its face). At its ends: the lift houses.
import { BRIDGE as B, SCREENS } from './plan.js';
import { FIX } from './lamps.js';
import { label } from './signs.js';
import * as THREE from 'three';
import { hash } from './kit.js';

/** g: the bridge's Geo; lamps: Lamps; o.lampX: where the work lamps under the deck hang (x), o.detail 0..1 */
export function buildBridge(g, lamps, o = {}) {
  const x0 = B.x[0], x1 = B.x[1], zs = B.z[0], zn = B.z[1], y0 = B.soffit, yd = B.deck, zS = zs + 0.2, zN = zn - 0.2, yT = yd - 0.15;      // the two webs; the girders' top
  // ---- the two plate girders: web, flanges, stiffeners, splices ----
  for (const [z, out] of [[zS, -1], [zN, 1]]) {
    g.seen(1).mat('steel').box(x0, y0 + 0.05, z - 0.016, x1, yT - 0.05, z + 0.016, out < 0 ? 16 : 32, 1.5);                                   // the web's outer face (the fascia: it catches the moon)
    g.seen(0.2).box(x0, y0 + 0.05, z - 0.016, x1, yT - 0.05, z + 0.016, out < 0 ? 32 : 16, 1.5);                                             // its inner face
    g.seen(0.6).mat('steelDark').box(x0, y0, z - 0.26, x1, y0 + 0.05, z + 0.26, 63, 1.5); g.seen(1).box(x0, yT - 0.05, z - 0.26, x1, yT, z + 0.26, 63 & ~4);      // bottom and top flanges
    g.seen(1).mat('steel'); for (let x = x0 + 0.75; x < x1; x += 1.5) g.box(x - 0.012, y0 + 0.05, z + out * 0.016, x + 0.012, yT - 0.05, z + out * 0.15, 63 & ~(out < 0 ? 32 : 16));      // stiffeners outside
    g.seen(0.2); for (let x = x0 + 1.5; x < x1; x += 3) g.box(x - 0.012, y0 + 0.05, z - out * 0.016, x + 0.012, yT - 0.05, z - out * 0.15, 63 & ~(out < 0 ? 16 : 32));               // and inside, at the cross girders
    g.seen(1).mat('steelPale'); for (let x = x0 + 9; x < x1; x += 9) { g.box(x - 0.42, y0 + 0.2, z + out * 0.016, x + 0.42, yT - 0.2, z + out * 0.04, 63);                                // splice plates, bolted
      g.mat('galvDark'); for (let i = -1; i <= 1; i += 2) for (let j = 0; j < 7; j++) g.box(x + i * 0.3 - 0.022, y0 + 0.32 + j * 0.27, z + out * 0.04, x + i * 0.3 + 0.022, y0 + 0.364 + j * 0.27, z + out * 0.058, 63); g.mat('steelPale'); } }
  // ---- the roadway: a steel deck, kerbs, open railings ----
  g.seen(1).mat('steelDark').box(x0, yT, zs, x1, yd, zn, 63 & ~4, 3); g.seen(0.15).box(x0, yT, zS + 0.26, x1, yT + 0.001, zN - 0.26, 4, 1.5);                                         // (its underside between the girders)
  g.seen(1).mat('yellow').box(x0, yd, zs, x1, yd + 0.14, zs + 0.12, 63 & ~4).box(x0, yd, zn - 0.12, x1, yd + 0.14, zn, 63 & ~4);
  g.mat('galv'); const E = SCREENS[2], ex0 = E.at[0] - E.w / 2 - 0.5, ex1 = E.at[0] + E.w / 2 + 0.5;
  for (const z of B.railing.z) { const segs = z < 47 && o.eyeBoard /* v11 owner10 openeye: (no frame: the south railing runs through) */ ? [[x0, ex0], [ex1, x1]] : [[x0, x1]]; for (const [a, b] of segs) g.railing([a, yd + 0.14, z], [b, yd + 0.14, z], B.railing.top - yd - 0.14, 1.5, 3, 0.02, 4); }
  // ---- small cold lamps on stalks along the roadway's railings (the carriers' road), every eighteen metres, on alternate sides ----
  for (let x = x0 + 9, k = 0; x < x1; x += 18, k++) { const z = k % 2 ? B.railing.z[1] : B.railing.z[0]; if (z < 47 && x > ex0 - 1 && x < ex1 + 1) continue; g.seen(1).mat('steelDark').tube([x, yd + 0.14, z], [x, yd + 2.62, z], 0.035, 5); FIX.well(g, lamps, [x, yd + 2.55, z + (k % 2 ? 0.16 : -0.16)], { cd: 120, rad: 60, glow: [1.4, 0.6] }); }      // (each on its railing's line, its glass outside it: the roadway's box stays free)
  // ---- between the girders, from below: cross girders, wind bracing ----
  g.seen(0.15).mat('steel'); for (let x = x0 + 1.5; x < x1; x += 3) g.ibeam([x, yT - 0.4, zS + 0.02], [x, yT - 0.4, zN - 0.02], 0.8, 0.26, 0.035, 0.02);
  g.mat('steelRust'); for (let x = x0 + 1.5, k = 0; x + 3 < x1; x += 3, k++) { const a = [x, y0 + 0.14, k % 2 ? zS + 0.2 : zN - 0.2], b = [x + 3, y0 + 0.14, k % 2 ? zN - 0.2 : zS + 0.2]; g.bar(a, b, 0.09, 0.09); g.bar([x, y0 + 0.14, zS + 0.2], [x, y0 + 0.14, zN - 0.2], 0.08, 0.08); }
  // ---- what the city runs along it: three pipes, a duct, a cable tray, on hangers from every cross girder ----
  const yP = y0 + 0.42, pipes = [[zS + 0.50, 0.115, 'steelPale'], [zS + 0.80, 0.085, 'steelRust'], [zS + 1.02, 0.06, 'steel']];
  for (const [z, r, m] of pipes) { g.mat(m); for (let x = x0; x < x1; x += 9) { g.tube([x, yP, z], [x + 9, yP, z], r, 8); g.mat('galvDark').tube([x + 4.5 - 0.05, yP, z], [x + 4.5 + 0.05, yP, z], r * 1.45, 8, 3).mat(m); } }      // (a flange in every length)
  g.mat('galv').box(x0, yP + 0.05, zN - 1.25, x1, yP + 0.5, zN - 0.65, 63, 3); for (let x = x0 + 1.2; x < x1; x += 2.4) g.box(x - 0.03, yP + 0.03, zN - 1.27, x + 0.03, yP + 0.52, zN - 0.63, 63);                              // the duct and its seams
  g.mat('galvDark').box(x0, yP - 0.06, zN - 0.56, x1, yP - 0.03, zN - 0.5, 63).box(x0, yP - 0.06, zN - 0.2, x1, yP - 0.03, zN - 0.14, 63); for (let x = x0 + 0.3; x < x1; x += 0.6) g.box(x - 0.012, yP - 0.06, zN - 0.5, x + 0.012, yP - 0.045, zN - 0.2, 4 | 1 | 2);      // the cable tray: a ladder
  g.mat('rubber'); for (let k = 0; k < 5; k++) { const z = zN - 0.46 + k * 0.058, r = 0.018 + 0.008 * hash(k, 3); for (let x = x0; x < x1; x += 6) g.tube([x, yP - 0.03 + r, z], [x + 6, yP - 0.03 + r, z], r, 5); }                    // cables in it
  g.mat('galvDark'); for (let x = x0 + 1.5; x < x1; x += 3) { for (const z of [zS + 0.35, zS + 1.2, zN - 1.35, zN - 0.08]) g.tube([x, yT - 0.8, z], [x, yP - 0.16, z], 0.012, 3); g.bar([x, yP - 0.16, zS + 0.3], [x, yP - 0.16, zS + 1.25], 0.05, 0.04); g.bar([x, yP - 0.02, zN - 1.4], [x, yP - 0.02, zN - 0.05], 0.05, 0.04); }
  // cable loops that hang below the girders (plan.js BRIDGE.loops)
  g.mat('rubber'); for (const L of B.loops) for (let k = 0; k < 3; k++) g.cable([L.x[0], y0 + 0.25, zN - 0.4 + k * 0.07], [L.x[1], y0 + 0.25, zN - 0.4 + k * 0.07], y0 + 0.25 - L.y - k * 0.12, 0.022 + 0.006 * k, 10, 5);
  // ---- on the fascia that looks at the lens: a tray of cables on brackets, two small pipes ----
  g.seen(1).mat('galvDark').box(x0, y0 + 0.62, zs - 0.22, x1, y0 + 0.66, zs + 0.0, 63 & ~32, 3); for (let x = x0 + 1.5; x < x1; x += 3) g.bar([x, y0 + 0.6, zS], [x, y0 + 0.6, zs - 0.24], 0.04, 0.05, null, true);
  g.mat('rubber'); for (let k = 0; k < 3; k++) for (let x = x0; x < x1; x += 6) g.tube([x, y0 + 0.69 + 0.004 * k, zs - 0.18 + k * 0.06], [x + 6, y0 + 0.69 + 0.004 * k, zs - 0.18 + k * 0.06], 0.024, 5);
  g.mat('steelRust'); for (let x = x0; x < x1; x += 9) g.tube([x, y0 + 1.5, zS - 0.1], [x + 9, y0 + 1.5, zS - 0.1], 0.04, 6); g.mat('steelPale'); for (let x = x0; x < x1; x += 9) g.tube([x, y0 + 1.72, zS - 0.08], [x + 9, y0 + 1.72, zS - 0.08], 0.028, 5);
  // ---- under the fascia, every nine metres: a camera on a bracket that looks down at the files (a housing, a hood, a glass) ----
  for (let x = x0 + 9; x < x1; x += 9) { if (Math.abs(x) < 3) continue; const T = new THREE.Matrix4().makeRotationX(0.62).setPosition(x + 2.2, y0 - 0.2, zs - 0.12); g.seen(1).mat('steelDark').bar([x + 2.2, y0, zs + 0.05], [x + 2.2, y0 - 0.14, zs - 0.1], 0.04, 0.04);
    g.at(T).mat('steelPale').box(-0.075, -0.07, -0.24, 0.075, 0.07, 0.12, 63).mat('steelDark').box(-0.09, 0.07, -0.3, 0.09, 0.085, 0.14, 63).mat('glass').box(-0.05, -0.05, -0.245, 0.05, 0.05, -0.24, 16).at(null); }
  // ---- two plates on the fascia, stencilled (they stand clear of the stiffeners) ----
  for (const [x, w, text] of [[31.5, 5.6, 'YARD 4   NO HALT ON THE DECK'], [-13.5, 4.2, 'CLEARANCE 10.0 M'], [-58.5, 4.6, 'BRIDGE B1   SOUTH'], [58.5, 4.6, 'BRIDGE B1   SOUTH']]) { g.seen(1).mat('steelDark').box(x - w / 2 - 0.1, y0 + 0.86, zS - 0.2, x + w / 2 + 0.1, y0 + 1.42, zS - 0.016, 63 & ~32); label(o.signs, text, [x, y0 + 1.14, zS - 0.2], w, 0.4, '-z'); }
  // ---- work lamps under the deck: on the south girder's bottom flange, and a second row inside ----
  for (const x of (o.lampX || [])) { FIX.bulk(g.seen(0.6), lamps, [x, y0 - 0.06, zS + 0.05], { along: 'x', len: 1.0, cd: 300, out: (o.lampOut || []).includes(x) }); }
  for (const x of (o.lampX2 || [])) FIX.bulk(g.seen(0.2), lamps, [x, yP + 0.72, (zS + zN) / 2 + 0.2], { along: 'z', len: 0.8, cd: 160, rad: 80, glow: [1.8, 0.7] });
  // ---- the piers: a blade, a hammerhead, bearings, a drain, a conduit ----
  for (const x of B.piers) { const w = B.pier.w / 2, d = B.pier.d / 2, zc = (zs + zn) / 2, hf = B.pier.headFrom, hw = B.pier.headW / 2, yh = y0 - 0.12;
    g.seen(1).mat('concrete').pier(x - w, zc - d, x + w, zc + d, 0, hf, { ch: 0.16, sub: 1.6 });      // (ROUND 3: noses, a sunk panel on each long face: kit.js pier)
    // the head: it widens along the bridge
    g.quad([x - w, hf, zc - d], [x - hw, yh - 0.5, zc - d], [x + hw, yh - 0.5, zc - d], [x + w, hf, zc - d], 1.6, 0, hf).quad([x + w, hf, zc + d], [x + hw, yh - 0.5, zc + d], [x - hw, yh - 0.5, zc + d], [x - w, hf, zc + d], 1.6, 0, hf);
    g.seen(0.4).quad([x - w, hf, zc + d], [x - hw, yh - 0.5, zc + d], [x - hw, yh - 0.5, zc - d], [x - w, hf, zc - d], 1.6).quad([x + w, hf, zc - d], [x + hw, yh - 0.5, zc - d], [x + hw, yh - 0.5, zc + d], [x + w, hf, zc + d], 1.6);
    g.seen(1).box(x - hw, yh - 0.5, zc - d, x + hw, yh, zc + d, 63 & ~4, 1.6);
    g.mat('steelDark'); for (const z of [zS, zN]) for (const dx of [-hw + 0.5, hw - 0.5]) g.box(x + dx - 0.2, yh, z - 0.22, x + dx + 0.2, y0, z + 0.22, 63);                                                        // bearings
    g.seen(1).mat('steelRust').tube([x + w + 0.07, 0.1, zc - d + 0.25], [x + w + 0.07, hf + 0.2, zc - d + 0.25], 0.055, 6).tube([x + w + 0.07, hf + 0.2, zc - d + 0.25], [x + hw - 0.1, y0 + 0.3, zs + 0.1], 0.055, 6);      // the deck's drain
    g.mat('galvDark'); for (let k = 0; k < 3; k++) g.tube([x - w - 0.04, 0.2, zc + 0.3 + k * 0.09], [x - w - 0.04, hf, zc + 0.3 + k * 0.09], 0.022, 5); g.mat('steelDark').box(x - w - 0.14, 1.1, zc + 0.2, x - w, 1.7, zc + 0.62, 63);      // conduits and their box
    g.mat('yellow').prism(x - w - 0.012, zc - d - 0.012, x + w + 0.012, zc + d + 0.012, 0, 0.9, 0.165);
    // (ROUND 2, the critic's finding 8) a steel guard round its foot; on the face that looks at the route a ladder with three cables up to the deck, a hatch
    // (ROUND 3: the guard is a hoop before each END of the pier, inside the pier's own width: round 2's stood 0.23 m out from the long faces, and every file line
    //  x = 1 + 4.5 n passes 1.0 m east of a pier's middle: a figure's shoulder was 4 cm from its post)
    g.mat('steelDark'); for (const sz of [-1, 1]) { const zg = zc + sz * (d + 0.22), xg = w - 0.1; for (const yy of [0.5, 0.95]) g.tube([x - xg, yy, zg], [x + xg, yy, zg], 0.04, 5); for (const sx of [-1, 1]) { g.tube([x + sx * xg, 0, zg], [x + sx * xg, 1.0, zg], 0.045, 5, 2); g.tube([x + sx * xg, 0.95, zg], [x + sx * xg, 0.95, zc + sz * d], 0.035, 5); } }
    { const fx = x > 0 ? x - w - 0.05 : x + w + 0.05, lz = zc - 0.35; if ((x > 0) === false) { g.mat('galvDark').ladder([fx, 0.4, lz], [fx, hf - 0.2, lz], 0.36, [0, 0, 1], 0.014); g.mat('rubber'); for (const dz of [-0.1, 0, 0.09]) g.tube([fx, 0.4, lz + dz], [fx, hf - 0.2, lz + dz], 0.022, 4); }
      g.mat('steelPale').box(fx - 0.012, 1.25, zc - 0.85, fx + 0.012, 1.85, zc - 0.5, 63); }
    label(o.signs, 'B1-' + String(B.piers.indexOf(x) + 1).padStart(2, '0'), [x, 3.5, zc - d], 0.54, 0.22, '-z'); label(o.signs, 'B1-' + String(B.piers.indexOf(x) + 1).padStart(2, '0'), [x, 3.5, zc + d], 0.54, 0.22, '+z'); }                                                                                                         // a band of worn paint at the foot
  // ---- the lift houses at the two ends: a shaft from the ground, the house from above the files' heads, a lit door on the roadway ----
  for (const H of B.houses) { const s = H.x[0] < 0 ? -1 : 1, xi = s < 0 ? H.x[1] : H.x[0], xo = s < 0 ? H.x[0] : H.x[1], zc = (H.z[0] + H.z[1]) / 2;
    g.seen(1).mat('concreteDark').box(Math.min(xi + s * 2.5, xo - s * 0.5), 0, zc - 2, Math.max(xi + s * 2.5, xo - s * 0.5), 9, zc + 2, 63 & ~12, 3);
    g.mat('facadeDark').box(H.x[0], 9, H.z[0], H.x[1], H.y[1], H.z[1], 63, 3); g.mat('steelDark').box(H.x[0] - 0.3, H.y[1], H.z[0] - 0.3, H.x[1] + 0.3, H.y[1] + 0.5, H.z[1] + 0.3, 63);
    g.mat('lamp').glow([0.84, 0.92, 1.0], 26).box(xi - s * 0.02, yd + 0.05, zc - 1.5, xi + s * 0.02, yd + 3.2, zc + 1.5, s < 0 ? 2 : 1); lamps.add({ p: [xi - s * 0.6, yd + 1.8, zc], col: 'cold', rad: 26, cd: 900, dir: [-s, 0, 0], cone: 1.4, size: 3, glow: [5, 1.2], kind: 'door' });
    g.mat('galv').box(H.x[0] + 1, H.y[1] + 0.5, H.z[0] + 1, H.x[0] + 3.2, H.y[1] + 2.2, H.z[0] + 3.4, 63).mat('steelDark').tube([xo - s * 1.2, H.y[1], zc], [xo - s * 1.2, H.y[1] + 7, zc], 0.08, 5); FIX.beacon(g, lamps, [xo - s * 1.2, H.y[1] + 7.2, zc]); }
  // ---- THE EYE's frame: portals over the road, the south posts carried up; a hood, a bezel, a service walk under the face ----
  if (o.eyeBoard) /* v11 owner10 openeye: the Eye floats free over the bridge: its frame, housing, bezel, hood, horns and walk are built only with ?k={"openEyeBoard":1} */ { const cx = E.at[0], hw = E.w / 2, ya = E.at[1] - E.h / 2, yb = E.at[1] + E.h / 2, zf = E.at[2];
    g.seen(1).mat('steelDark'); for (let k = 0; k <= 4; k++) { const x = cx - hw - 0.2 + k * (E.w + 0.4) / 4;
      g.ibeam([x, yd, zs + 0.1], [x, yb + 0.45, zs + 0.1], 0.3, 0.24, 0.03, 0.02, [0, 0, 1]); g.ibeam([x, yd, zn - 0.1], [x, B.road.clearY + 0.55, zn - 0.1], 0.26, 0.2, 0.03, 0.02, [0, 0, 1]);
      g.ibeam([x, B.road.clearY + 0.4, zs + 0.1], [x, B.road.clearY + 0.4, zn - 0.1], 0.3, 0.2); g.bar([x, yb + 0.3, zs + 0.2], [x, B.road.clearY + 0.5, zn - 0.15], 0.1, 0.1); }
    // (the face leans 4 degrees towards the yard: the housing, the bezel, the hood and the walk lean with it)
    const T = new THREE.Matrix4().makeRotationX(-Math.asin(-E.n[1])).setPosition(cx, E.at[1], zf), hh = E.h / 2; g.at(T);
    g.mat('black').box(-hw - 0.4, -hh - 0.4, 0.02, hw + 0.4, hh + 0.4, 0.5, 63 & ~16, 3);                                                                                                          // the housing behind the face
    g.box(-hw - 0.4, -hh - 0.4, -0.02, -hw, hh + 0.4, 0.02, 63).box(hw, -hh - 0.4, -0.02, hw + 0.4, hh + 0.4, 0.02, 63).box(-hw, -hh - 0.4, -0.02, hw, -hh, 0.02, 63).box(-hw, hh, -0.02, hw, hh + 0.4, 0.02, 63);      // the bezel
    g.mat('steelDark').box(-hw - 0.5, hh + 0.4, -0.55, hw + 0.5, hh + 0.48, 0.5, 63, 3);                                                                                                          // the rain hood
    // (two horns at its upper corners: the review speaks; five pilot lamps and a maker's plate under the glass)
    for (const sx of [-1, 1]) { const hx = sx * (hw + 0.95); g.mat('steelDark').bar([sx * (hw + 0.4), hh - 0.5, 0.2], [hx, hh - 0.5, 0.2], 0.08, 0.08).mat('galvDark').drum([hx, hh - 1.25, -0.1], 0.5, 0.75, 14, 0.07, false).mat('black').drum([hx, hh - 1.27, -0.1], 0.46, 0.02, 14, 0.46, true); }
    for (let k = 0; k < 5; k++) g.mat('lamp').glow([0.84, 0.92, 1.0], k === 3 ? 0.4 : 14).box(-hw + 0.5 + k * 0.32, -hh - 0.27, -0.035, -hw + 0.62 + k * 0.32, -hh - 0.15, -0.03, 16);
    g.mat('steelPale').box(hw - 2.4, -hh - 0.32, -0.035, hw - 0.4, -hh - 0.1, -0.03, 16 | 1 | 2 | 4 | 8); label(o.signs && { atlas: o.signs.atlas, g: o.signs.g.at(T) }, 'HALDEN INDICATOR WORKS   V-2', [hw - 1.4, -hh - 0.21, -0.035], 1.8, 0.14, '-z', 'paint'); o.signs && o.signs.g.at(null);
    g.at(null).mat('grate').box(cx - hw - 0.4, ya - 0.62, zf - 0.60, cx + hw + 0.4, ya - 0.58, zf + 0.1, 12, 0); g.mat('steelDark').box(cx - hw - 0.4, ya - 0.72, zf - 0.62, cx + hw + 0.4, ya - 0.56, zf - 0.56, 63);
    g.mat('galv').railing([cx - hw - 0.4, ya - 0.56, zf - 0.59], [cx + hw + 0.4, ya - 0.56, zf - 0.59], 1.0, 1.5, 2, 0.018, 4); for (let k = 0; k <= 6; k++) { const x = cx - hw + k * E.w / 6; g.mat('steelDark').bar([x, ya - 0.7, zf - 0.56], [x, ya - 1.1, zf + 0.3], 0.07, 0.07); } }
  return g;
}
