// plan.js (v11 r3 open2, system `metro`). WHERE THE CITY THAT DOES NOT MOVE STANDS: every place another system may need (the train on the rail, the carriers on
// the sky-bridge, the crawlers on the wall's service rails, the flying lamps that must not fly through steel), in O2 metres (src/open2/map.js), as plain numbers
// and pure functions. Nothing here imports three: tools load it in node. metro.js builds exactly this; `swarm` reads it through rig.metro (rig.metro.plan is this
// module's PLAN; rig.metro.rail, .bridge, .wall, .dock, .screens, .work, .solids are its parts; rig.metro.railAt, .roadAt, .wallRailAt, .catwalkAt, .inSolid its functions).
import { CITY, WALL, YARD, HERO } from '../map.js';

const B = CITY.bridge, R = CITY.rail;

/** THE SKY-BRIDGE (CITY.bridge): a steel box deck on blade piers across the whole yard; its soffit is at y = 10.0 (the lens passes 7.7 m under it at frame 168.75),
 *  its TOP IS AN OPEN ROADWAY at y = 12.4 for `swarm`'s carriers, between open railings. Over its south edge, left of the route, stands THE EYE (a great screen). */
export const BRIDGE = { x: B.x, z: B.z, y: B.y, soffit: B.y[0], deck: B.y[1],
  // the roadway on top: its surface, the box of air kept free for whoever drives on it (nothing of `metro` inside), and two lanes (z): the south one runs towards -X, the north one towards +X
  road: { y: B.y[1], x: [-88, 88], z: [46.42, 48.58], clearY: 15.6, lanes: [46.96, 48.04] },
  railing: { z: [46.14, 48.86], top: 13.5 },                // open railings (posts every 1.5 m, three rails): a carrier is SEEN through them from the yard
  piers: [-81, -63, -45, -27, -9, 9, 27, 45, 63, 81],       // blade piers: centres (x); each 0.9 m along x and 2.2 m along z (z 46.4 .. 48.6), a hammerhead from y 8.2 to 10
  pier: { w: 0.9, d: 2.2, headFrom: 8.2, headW: 3.0 },
  houses: [{ x: [-97, -90], z: [44.5, 50.5], y: [0, 19] }, { x: [90, 97], z: [44.5, 50.5], y: [0, 19] }],      // the lift houses the bridge ends in: a lit door (3.0 wide, 3.2 high) on the roadway at each end
  under: 9.25,                                              // between the piers nothing of `metro` hangs lower than this, except `loops`
  loops: [{ x: [-41, -31], y: 8.5 }, { x: [31, 41], y: 8.5 }, { x: [-77, -67], y: 8.3 }, { x: [67, 77], y: 8.3 }] };      // cable loops hanging under the soffit (their lowest point)

/** THE ELEVATED RAIL (CITY.rail): a trough girder on hammerhead piers along the wall's foot. ONE track on z = 62. The train is `swarm`'s. */
export const RAIL = { x: R.x, z: R.z, soffit: R.y[0], deck: R.y[1], trackZ: R.train.z, gauge: 1.435,
  railY: R.train.y,                                         // the top of the rails = the line the train's wheels run on (CITY.rail.train.y = 10.2: the train's floor line in the map)
  slabY: R.train.y - 0.17,                                  // the track slab between the rails
  envelope: { z: [60.50, 63.50], y: [R.train.y, 13.95] },   // the box of air kept free for the train along the whole length (the map's train is 2.6 wide and 3.0 high: 0.2 m to spare each side)
  wireY: 14.05,                                             // the contact wire over the track's middle (a pantograph may reach up to it)
  parapet: { z: [60.0, 60.26, 63.74, 64.0], top: 10.75 },   // the trough's two walls (cable ducts in them), outside the envelope
  y: R.y, piers: R.piers, pier0: R.pier0, train: R.train,                                  // (the map's own fields, under their own names)
  pier: { x0: R.pier0, pitch: R.piers, w: 0.9, d: 2.2, headFrom: 7.6, headD: 3.8 },      // centres at x = 9 + 18 n, z = 62; 0.9 m along x (ROUND 3: it was 1.3: every file line x = 1 + 4.5 n passes 1.0 m east of a pier's middle, and a figure's shoulder was 7 cm from the concrete), 2.2 m along z
  portals: { x0: R.pier0, pitch: R.piers, postZ: [60.13, 63.87], top: 15.5, beamY: [14.85, 15.25] },      // catenary portals over every pier: two posts and a beam
  signals: [-63, -27, 45, 99] };                            // signal posts on the south parapet (x): a small red and a small white lamp each, at y 12.4
/** THE DOCK: a loading platform cantilevered off the viaduct's south side between the piers at x = 9 and x = 27, level with the train's floor: racks of stored units
 *  stand on it behind mesh (they are `metro`'s and do not move); its east third (x 9.9 .. 15) is kept clear for an arm (`swarm`'s) that lifts a rack on to a train. */
export const DOCK = { x: [9.9, 26.1], z: [57.4, 60.0], y: R.train.y, clear: { x: [9.9, 15.0], y: [R.train.y, 14.4] }, edge: 60.0, racks: { x: [15.6, 25.6], z: [57.6, 58.9], h: 4.4 } };

/** ON THE WALL'S FACE (WALL.z = 76; nothing within 4.85 m of his column, nothing nearer the route than 6 m, nothing within 6 m of his window): vertical service rails for crawlers, and inspection catwalks. */
export const WALLFACE = { z: WALL.z,
  // vertical service rails: a pair of rack rails 0.9 m apart on stand-offs, in the blank strip between two columns of windows. `x` = the pair's middle. Their outer
  // face (what a crawler grips) is the plane z = railZ; they run from the plinth's top to the parapet.
  vertical: (() => { const xs = []; for (let k = 0; k < 18; k++) { xs.push(-7.5 - 12 * k); xs.push(10.5 + 12 * k); } return xs.sort((a, b) => a - b); })(),
  railZ: 75.52, railGauge: 0.9, y: [WALL.plinth, WALL.top],
  // inspection catwalks along the face: deck (top) y, 1.05 m wide (z 74.93 .. 75.98), a railing 1.1 m high on the outside. They stop either side of his column:
  // one part from x = -210 to -8.2, the other from 11.2 to 210 (their ends are landings at the first vertical rails).
  // (ROUND 3, the critic's finding 4: "the climb has nothing of metro in it": the walks of floors 2 and 5 come in to the two risers beside his column, x = -5.75 and 6.1:
  //  in the climb only x = -6.5 .. 6.3 of the face is in the frame, and only what is 4 to 8 m over the lens. Their inner ends are 6.3 m and more from the route; the walks
  //  of floors 8 and 12, level with his window and over it, end where they did)
  catwalks: [2, 5, 8, 12].map(k => ({ floor: k, y: WALL.floor0 + k * WALL.pitchY + 0.25, z: [74.93, 75.98], rail: 1.1, parts: k <= 5 ? [[-210, -5.75], [6.1, 210]] : [[-210, -8.2], [11.2, 210]] })),
  ducts: [-25.5, -49.5, 28.5, 52.5, 76.5, -85.5],         // big vertical ducts (1.3 wide, 0.7 deep) in blank strips (x = their middle)
  // (round 2) the two risers beside his column: a downpipe at x = -5.15, a cable ladder at x = 5.4, from the plinth to y = 41.0 (two floors under his window).
  // (ROUND 3) a small cold lamp on a bracket at each of them on every floor 0 to 7 (the highest at y 39.1: 11 m from his window's middle), a number plate beside it
  risers: { pipe: -5.15, ladder: 5.4, top: 41.0, lamps: { x: [-5.5, 5.8], dy: 1.9, floors: 8, z: WALL.z - 0.34 } } };

// ---- ROUND 2 (the critic's finding 1: THE CITY INTO THE LENS'S CONE): what stands OVER the yard and at its inner edges ---------------------------------------------
/** THE STORE LINE: a second crossing, one storey higher, close BEHIND the sky-bridge: a through truss between two towers on the decks, a conveyor inside it on which
 *  stored units hang by their yokes, lit by cold tubes; the two re-placed screens hang on it (SCREENS). It stands BEHIND THE EYE (z 49.3 against the eye's 45.6): from the
 *  reveal and the dive the eye stands before it and hides what of it is behind its face; its top chord shows over the eye's hood. (First built 5.4 m higher, clear over
 *  the hood from every lens: but the film's barrel lens leaves only 0.108 of the frame's height over the hood at the reveal, and the whole line was cut by the frame's top.)
 *  `city`'s mast (20, 22, 52) stands 0.7 m behind its north plane, its lamp between the chords. */
export const HIGH = { x: [-47, 47], z: [49.3, 51.3], y: [20.0, 24.2], panel: 4.7, railY: 23.46, railZ: 50.1, towers: [[43.4, 46.6], [-46.6, -43.4]], towerZ: [49.0, 51.6], towerTop: 27.4 };
/** THE RACK ON THE HOOK: twelve stored units in a rack that hangs over the files right of the route from the long jib of the right-hand tower crane (ranks.js: the jib is
 *  at y = 55, never in the frame: four ropes come down out of the top of the picture). It hangs still. */
export const RACK = { x: [-12.5, -7.3], z: [33.1, 34.4], y: [10.6, 15.2], spreader: 15.62, hook: 17.0, jibY: 54.6, at: [-9.9, 33.75] };
/** THE STACK (left) and YARD CONTROL (right): tall lit things on the decks' inner edge, where the frame's edges are at the reveal and in the dive. */
export const STACK = { x: [42.6, 47.4], z: [67.4, 73.4], y: [9.6, 46.0], level: 2.6, levels: 14 };
// (ROUND 3, the critic's finding 5: "the right edge of the frame is dark where the control cab stands": from the reveal's lens the bridge, the count and the store line's
//  truss hide everything of this tower under y = 34.7, and the frame's top is at y = 40 there (lab/v11/open2/metro/tools3/probe.mjs ctrl): round 2's cab, at 26.2 to 30.4,
//  stood exactly behind the truss. The shaft is 8.2 m taller: the lit cab stands over the store line and its roof and mast run out of the top of the picture, as the store
//  tower does on the left. floodY: where the two sodium floods that light the deck's edge hang (they stay where they were))
//  (and it stands 0.5 m further south than in round 2: `swarm`'s wall lamp wl2 passes at (-47.1, 38.1, 73.6), which was over the old cab and is level with the new one)
export const CTRL = { x: [-47.6, -42.4], z: [66.7, 72.7], shaft: { x: [-46.7, -43.3], z: [68.0, 71.4] }, y: [9.6, 34.4], cab: [34.4, 39.0], mast: 53.0, floodY: 25.95 };
/** THE SECOND DOCK, right of the route (between the viaduct's piers at x = -27 and -9): STORE C-1, its upper level two thirds empty. */
export const DOCK2 = { x: [-26.1, -9.9], z: [57.4, 60.0], y: R.train.y, racks: { x: [-25.6, -13.6], z: [57.6, 58.9], h: 4.4 } };

/** THE GREAT SCREENS. `at` = centre, `n` = the way the face looks (unit, O2), `w`, `h` = the lit face (22 : 9, the telescreen's own).
 *  ROUND 2: 0 and 1 are NO LONGER WHERE map.js CITY.screens PUTS THEM (there `review` stood behind `apron`'s portal board from frame 82 and `count` behind the tower T1: the
 *  critic's findings 1 and 9): both hang on THE STORE LINE, where the dive (78 to 87), the wire (106 to 112) and the reveal (118 to 131) see them: 0 = THE CLOCK on the truss
 *  over the gate's axis, 1 = THE COUNT under the truss on the right. 2 is THE EYE on the bridge, exactly where it was. (map.js is the architect's: section 9 of the hand-over.) */
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const SCREENS = [
  { name: 'review', at: [-4.4, 22.1, 49.02], w: 8.8, h: 3.6, n: nrm([0, -0.05, -1]), mast: false },          // THE CLOCK (23:41:07 and counting), struck on the dimmed eye: on the truss, right of the gate's axis
  { name: 'count', at: [-27.5, 16.55, 49.22], w: 13.2, h: 5.4, n: nrm([0, -0.07, -1]), mast: false },         // CANDIDATES IN REVIEW / the count, which falls as they go in at the gate: under the truss, right
  { name: 'eye', at: [16.0, 16.75, 45.62], w: 17.6, h: 7.2, n: nrm([0, -0.07, -1]), mast: false } ];                                        // THE EYE over its text board, on the bridge's south edge: x 7.2 .. 24.8, y 13.15 .. 20.35

/** PLACES OF WORK that `swarm` may use (a welding crew's sparks fall from `weld`; a crawler may stand at `service`): [x, y, z]. All are on steel that is built. */
export const WORK = {
  weld: [[-19.5, 29.35, 75.0], [34.5, 16.75, 75.0], [-27.0, 15.3, 60.13]],      // on the catwalk of floor 5 at the vertical rail x = -19.5 (S2 rakes the face there); on the catwalk of floor 2 at x = 34.5; on a catenary portal
  service: [[-7.5, 20.0, 75.52], [10.5, 35.0, 75.52], [22.5, 60.0, 75.52]],      // on vertical service rails
  arm: [12.4, 10.2, 58.7] };                              // where an arm that loads the train may stand: on the dock's clear east third (its base on the dock's deck)

// ---- ROUND 3 (the critic's finding 1: the light on the yard ended in a ruled line on every pier) ----------------------------------------------------------------------
/** THE PIERS' FOOTPRINTS: where a pier of the bridge or of the viaduct stands on the yard, grown by `pad` (its end guards, its drain, its conduits, its ladder are inside).
 *  Inside one of these, above the ground, the pools (metro/pools.js) add nothing: a pier is `metro`'s own surface and takes the same lamps' light from the bake
 *  (metro/lamps.js), by one function from its foot to its head. Both piers stand at x = 9 + 18 n. The same numbers are in the pools' shader (PIERS.glsl). */
export const PIERS = { pitch: 18, x0: 9, pad: 0.28, ground: 0.05,
  bridge: { hx: BRIDGE.pier.w / 2, hz: BRIDGE.pier.d / 2, zc: (B.z[0] + B.z[1]) / 2, xMax: 82 },
  rail: { hx: RAIL.pier.w / 2, hz: RAIL.pier.d / 2, zc: R.train.z, xMax: 1e4 } };
/** is (x, z) inside a pier's grown footprint? (O2 metres) */
export const inPier = (x, z) => { const px = Math.abs((((x - PIERS.x0 + PIERS.pitch / 2) % PIERS.pitch) + PIERS.pitch) % PIERS.pitch - PIERS.pitch / 2), b = PIERS.bridge, r = PIERS.rail, g = PIERS.pad;
  return (px < b.hx + g && Math.abs(z - b.zc) < b.hz + g && Math.abs(x) < b.xMax) || (px < r.hx + g && Math.abs(z - r.zc) < r.hz + g); };

// ---- beside the yard: the ranks (|x| >= 40). Boxes that are solid: [x0, y0, z0, x1, y1, z1]. Filled by metro/ranks.js when the module is built (so that a flying lamp can ask). ----
export const SOLIDS = [
  [B.x[0], B.y[0] - 0.75, B.z[0], B.x[1], BRIDGE.railing.top, B.z[1]],                                       // the bridge's deck, what hangs under it, its railings
  [5.6, B.y[1], 44.9, 26.4, 21.4, 46.2],                                                                     // THE EYE, its frame, its hood and its two horns (04:05: it was 7 .. 25 before the horns)
  [R.x[0], R.y[0] - 0.6, R.z[0], R.x[1], RAIL.parapet.top, R.z[1]],                                          // the viaduct
  [DOCK.x[0], DOCK.y - 0.9, DOCK.z[0], DOCK.x[1], DOCK.y + DOCK.racks.h + 0.4, DOCK.z[1]],                   // the dock and its racks
  [-216, WALL.plinth, 74.9, -8.2, WALL.parapet, 76], [11.2, WALL.plinth, 74.9, 216, WALL.parapet, 76],      // what is fixed to the wall's face (rails, catwalks, ducts)
  // ROUND 2 (a flying lamp that asks inSolid is kept out of these too; `swarm`'s hiA and hiB cross the first: DECISIONS.md)
  [HIGH.x[0], HIGH.y[0] - 0.9, HIGH.z[0] - 0.3, HIGH.x[1], HIGH.y[1] + 0.6, HIGH.z[1] + 0.3],              // the store line's truss, what hangs under its bottom chord
  [HIGH.towers[0][0], 9.6, HIGH.towerZ[0], HIGH.towers[0][1], HIGH.towerTop, HIGH.towerZ[1]], [HIGH.towers[1][0], 9.6, HIGH.towerZ[0], HIGH.towers[1][1], HIGH.towerTop, HIGH.towerZ[1]],
  [-34.6, 13.4, 48.9, -20.4, 20.0, 49.8], [-9.2, 19.8, 48.8, 0.4, 24.4, 49.6],                             // the count's housing, the clock's
  [RACK.x[0] - 0.3, RACK.y[0] - 0.3, RACK.z[0] - 0.3, RACK.x[1] + 0.3, RACK.hook + 0.8, RACK.z[1] + 0.3], [RACK.at[0] - 0.5, RACK.hook, RACK.at[1] - 0.5, RACK.at[0] + 0.5, RACK.jibY, RACK.at[1] + 0.5],      // the rack on the hook, its ropes
  [STACK.x[0] - 0.4, 9.6, STACK.z[0] - 0.4, STACK.x[1] + 1.6, STACK.y[1] + 3.4, STACK.z[1] + 0.4], [CTRL.x[0] - 0.9, 9.6, CTRL.z[0] - 0.9, CTRL.x[1] + 0.9, CTRL.cab[1] + 1.6, CTRL.z[1]], [(CTRL.x[0] + CTRL.x[1]) / 2 - 1.6, CTRL.cab[1], (CTRL.z[0] + CTRL.z[1]) / 2 - 0.6, (CTRL.x[0] + CTRL.x[1]) / 2 - 0.4, CTRL.mast, (CTRL.z[0] + CTRL.z[1]) / 2 + 0.6],
  [DOCK2.x[0], DOCK2.y - 0.9, DOCK2.z[0], DOCK2.x[1], DOCK2.y + DOCK2.racks.h + 0.4, DOCK2.z[1]],
  [-6.3, WALL.plinth, 75.3, -4.85, 41.2, 76], [5.15, WALL.plinth, 75.3, 6.3, 41.2, 76],                     // the two risers beside his column (they end two floors under his), their lamps and plates
  // ROUND 3: the inner ends of the walks of floors 2 and 5 (what hangs under them, their rails)
  ...WALLFACE.catwalks.filter(c => c.floor <= 5).flatMap(c => [[-8.2, c.y - 1.0, 74.9, c.parts[0][1], c.y + c.rail + 0.2, 76], [c.parts[1][0], c.y - 1.0, 74.9, 11.2, c.y + c.rail + 0.2, 76]]) ];
export const inSolid = (p, pad = 0) => SOLIDS.some(b => p[0] > b[0] - pad && p[0] < b[3] + pad && p[1] > b[1] - pad && p[1] < b[4] + pad && p[2] > b[2] - pad && p[2] < b[5] + pad);

// ---- functions for whoever rides on them ---------------------------------------------------------------------------------------------------------------------
/** The track's middle at x: [x, y of the rail heads, z]. The track is straight and level. */
export const railAt = x => [x, RAIL.railY, RAIL.trackZ];
/** The bridge's roadway at x on lane 0 (south, towards -X) or 1 (north, towards +X): [x, y of the surface, z]. */
export const roadAt = (x, lane = 0) => [Math.max(BRIDGE.road.x[0], Math.min(BRIDGE.road.x[1], x)), BRIDGE.road.y, BRIDGE.road.lanes[lane ? 1 : 0]];
/** A vertical service rail: i = index into WALLFACE.vertical; -> [x, y, z of the rails' outer face]; a crawler's outward normal there is (0, 0, -1). */
export const wallRailAt = (i, y) => [WALLFACE.vertical[Math.max(0, Math.min(WALLFACE.vertical.length - 1, i))], Math.max(WALLFACE.y[0], Math.min(WALLFACE.y[1], y)), WALLFACE.railZ];
/** A catwalk: j = index into WALLFACE.catwalks, x; -> [x (kept on a built part), y of its deck, z of its middle]. */
export const catwalkAt = (j, x) => { const c = WALLFACE.catwalks[Math.max(0, Math.min(WALLFACE.catwalks.length - 1, j))]; let xx = x; if (x > c.parts[0][1] && x < c.parts[1][0]) xx = x < 1.5 ? c.parts[0][1] : c.parts[1][0];
  return [Math.max(c.parts[0][0], Math.min(c.parts[1][1], xx)), c.y, (c.z[0] + c.z[1]) / 2]; };

export const PLAN = { piers: PIERS, bridge: BRIDGE, rail: RAIL, dock: DOCK, wall: WALLFACE, screens: SCREENS, work: WORK, solids: SOLIDS, side: CITY.side, hero: HERO.centre, yard: [YARD.z0, YARD.z1], high: HIGH, rack: RACK, stack: STACK, ctrl: CTRL, dock2: DOCK2 };
