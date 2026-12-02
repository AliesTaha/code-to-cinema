// hall.js (v11 r3 open2, system `metro`; Amendment B of the bible, 15 b). THE HALL FROM OUTSIDE: the building the film enters at 71 s (src/world/hall.js,
// layout.js HALL: a nave 96 m long and 38 m wide, 15 m high inside; its outer walls carry TALL SLIT WINDOWS at gallery level, three to a bay of 8 m, twelve
// bays: thirty-six a side, seventy-two lit slits), so that the viewer knows it when the candidates sit down in it: a long concrete nave with buttress piers,
// a row of lit slits down each side, a roof with a long monitor, its name on its end wall.
// IT IS BUILT, NOT PLACED: the architect places it (map.js CITY.hall = { at: [x, z] (the middle of its floor), yaw (radians: 0 = its long axis along Z, the
// entrance end towards -Z), ground: y }); until the map has that, metro.js does not make it (test: ?k={"o2":{"metro":{"hall":"x,z,yawDegrees"}}}).
import * as THREE from 'three';
import { HALL } from '../../world/layout.js';
import { label } from './signs.js';

export function buildHall(g, lamps, o = {}) {
  const [cx, cz] = o.at || [0, 0], yaw = o.yaw || 0, y0 = o.ground || 0, T = new THREE.Matrix4().makeRotationY(yaw).setPosition(cx, y0, cz), keep = g.T; g.at(T);
  const hw = HALL.halfWidth, L = HALL.zFront - HALL.zBack, hl = L / 2, H = HALL.naveHeight + 2.4, W = HALL.window, bay = HALL.bay, nb = Math.round(L / bay), v = new THREE.Vector3();
  const world = (x, y, z) => { v.set(x, y, z).applyMatrix4(T); return [v.x, v.y, v.z]; };
  // the nave: board-formed concrete, a base course, a cornice and a parapet
  g.seen(1).mat('concrete').box(-hw, 0, -hl, hw, H, hl, 63 & ~4, 4); g.mat('concreteDark').box(-hw - 0.25, 0, -hl - 0.25, hw + 0.25, 1.3, hl + 0.25, 63 & ~4, 4);
  g.mat('concretePale').box(-hw - 0.35, H - 0.5, -hl - 0.35, hw + 0.35, H + 0.9, hl + 0.35, 63, 4);
  // down each side: a buttress pier at every bay line; between two piers three slits, each a deep reveal with a lit pane of obscured glass in it
  for (const s of [-1, 1]) { for (let b = 0; b <= nb; b++) { const z = -hl + b * bay; g.mat('concrete').box(s > 0 ? hw : -hw - 0.9, 0, z - 0.6, s > 0 ? hw + 0.9 : -hw, H + 0.3, z + 0.6, 63 & ~(4 | (s > 0 ? 1 : 2)), 4); }
    for (let b = 0; b < nb; b++) for (let k = 0; k < W.perBay; k++) { const z = -hl + b * bay + bay * (k + 1) / (W.perBay + 1), x = s * hw, a = W.width / 2;
      g.mat('concreteDark').box(x - (s > 0 ? 0 : 0.34), W.yBottom - 0.25, z - a - 0.22, x + (s > 0 ? 0.34 : 0), W.yBottom, z + a + 0.22, 63).box(x - (s > 0 ? 0 : 0.3), W.yBottom, z - a - 0.2, x + (s > 0 ? 0.3 : 0), W.yTop + 0.2, z - a, 63).box(x - (s > 0 ? 0 : 0.3), W.yBottom, z + a, x + (s > 0 ? 0.3 : 0), W.yTop + 0.2, z + a + 0.2, 63);
      g.mat('lamp').glow([0.84, 0.92, 1.0], 20).box(x + s * 0.04, W.yBottom, z - a, x + s * 0.05, W.yTop, z + a, s > 0 ? 2 : 1);
      g.mat('steelDark'); for (let m = 1; m < 6; m++) g.box(x + s * 0.05, W.yBottom + m * (W.yTop - W.yBottom) / 6 - 0.02, z - a, x + s * 0.075, W.yBottom + m * (W.yTop - W.yBottom) / 6 + 0.02, z + a, 63);      // glazing bars
      if (k === 1) lamps.add({ p: world(x + s * 0.6, (W.yBottom + W.yTop) / 2, z), col: 'white', rad: 20, cd: 700, dir: world(s, 0, 0).map((c, i) => c - world(0, 0, 0)[i]), cone: 1.5, size: 3.6, glow: [5.5, 1.3], kind: 'hall' }); } }
  // the roof: a long monitor down its middle with louvres, vent stacks, a tank
  g.seen(1).mat('steelDark').box(-hw + 0.4, H + 0.9, -hl + 0.4, hw - 0.4, H + 1.0, hl - 0.4, 8 | 3 | 48, 6); g.mat('concrete').box(-4.5, H + 0.9, -hl + 6, 4.5, H + 3.2, hl - 6, 63 & ~4, 4); g.mat('galvDark'); for (let z = -hl + 7; z < hl - 6.5; z += 1.6) for (const s of [-1, 1]) g.box(s > 0 ? 4.5 : -4.56, H + 1.4, z, s > 0 ? 4.56 : -4.5, H + 2.8, z + 1.2, 63);
  g.mat('galv'); for (let b = 1; b < nb; b += 2) for (const s of [-1, 1]) g.drum([s * 11.5, H + 0.9, -hl + b * bay + 4], 0.55, 1.9 + 0.5 * ((b * 7) % 3), 8, 0.5, true); g.mat('steelRust').drum([-12, H + 0.9, hl - 9], 2.2, 2.6, 14, 2.2, true);
  // its two ends: the doors (a lit transom over them) towards -Z, a blank wall with ducts towards +Z; its name
  g.mat('steelDark').box(-2.1, 0, -hl - 0.12, 2.1, 5.0, -hl, 63 & ~32); g.mat('lamp').glow([0.84, 0.92, 1.0], 16).box(-2.0, 5.15, -hl - 0.06, 2.0, 5.75, -hl - 0.05, 16); lamps.add({ p: world(0, 5.4, -hl - 0.7), col: 'white', rad: 16, cd: 500, dir: [0, -1, 0], cone: 1.5, size: 4, glow: [4.5, 1.2], kind: 'hall' });
  g.mat('galv'); for (const x of [-9, 9]) { g.box(x - 0.7, 1.3, hl, x + 0.7, H - 2, hl + 0.8, 63 & ~16, 4); }
  if (o.signs) { const SG = { atlas: o.signs.atlas, g: o.signs.g.at(T) }; label(SG, 'HALDEN CENTRAL REVIEW HALL', [0, 15.2, -hl], 22, 1.5, '-z', 'paint', 2); label(SG, 'HALL 1', [-13, 4.0, -hl], 5, 1.4, '-z', 'paint', 2); o.signs.g.at(null); }
  g.at(keep); return { box: [cx, cz, hw, hl, H + 3.2, yaw] };
}
