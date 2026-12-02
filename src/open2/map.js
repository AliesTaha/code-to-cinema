// map.js (v11 r3 open2, THE ARCHITECT'S: nobody else edits this file). The world of the opening, to scale, in ONE frame of reference: "O2 metres".
//
//   +Z  the way the flight goes from the wire on: through the wire, across the yard, to the wall.   z = 0 is the OUTER FENCE.   z = WALL.z (76) is the wall's outer face.
//       (AMENDMENT B of the bible: the flight BEGINS on THE REGISTER, a tower outside the wire: REGISTER, PLATE, APRON below. Nothing of a meadow is left.)
//   +Y  up. y = 0 is the yard's concrete at the wall's foot, and the apron's concrete outside the wire.
//   +X  to the LEFT of a lens that looks along the flight (+Z). A thing at negative x is on the RIGHT of the frame. (Forced: the world keeps the axes of the cell.)
//
// O2 is the world's own axes moved by O2 (no turn): world = O2 metres + O2_ORIGIN. It is chosen so that the room behind the hero window IS the cell of the cell
// scene (src/world/cell.js, origin [300, 0, 0]): the slit's outer aperture, centre (-0.5, 2.88, -2.85) in the cell's metres, is HERO.centre here.
//   cell metres = O2 metres + (-0.5, -45.6, -78.85)        world metres = O2 metres + (299.5, -45.6, -78.85)
// Nothing in this file imports anything: tools load it in node.
export const O2_ORIGIN = [299.5, -45.6, -78.85];
export const CELL_ORIGIN = [300, 0, 0];
export const toWorld = p => [p[0] + O2_ORIGIN[0], p[1] + O2_ORIGIN[1], p[2] + O2_ORIGIN[2]];
export const fromWorld = p => [p[0] - O2_ORIGIN[0], p[1] - O2_ORIGIN[1], p[2] - O2_ORIGIN[2]];
export const cellToO2 = p => [p[0] + 0.5, p[1] + 45.6, p[2] + 78.85];
export const o2ToCell = p => [p[0] - 0.5, p[1] - 45.6, p[2] - 78.85];

const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- THE MOON: the one parallel cold light. It is the light of the cell's shaft (cell.js: elevation 43, azimuth -9.5), so it is fixed. It stands BEHIND a lens that
//      looks along +Z, over its left shoulder, 43 degrees up: the wall's face and every pane are moonlit. Seen from the fence it stands BEHIND THE REGISTER (bearing 189.5 degrees:
//      the Register's face towards the city is in its own shadow, and its limbs are rimmed by it). `dir` = the way the light travels.
export const MOON = { dir: [-0.1207, -0.6820, 0.7213], to: [0.1207, 0.6820, -0.7213], color: [0.60, 0.77, 1.0], elevation: 43, azimuth: -9.5 };

// ---- THE WALL (system `city`) ---------------------------------------------------------------------------------------------------------------------------------
// One slab: its outer face is the plane z = WALL.z, it looks towards -Z. 144 cells wide, a plinth and 36 floors of cells high. Every cell is the cell of the cell
// scene: 2.7 m wide inside, 3.0 m from party wall to party wall, 3.6 m high inside, 4.2 m from floor to floor; its window is the slit of cell.js (0.36 x 1.00 m, 15
// lights of obscured glass between 2 round bars and 4 flats), high in the room: its outer aperture is centred 2.88 m over the cell's own floor.
//   cell (i, k): i = column, k = floor (0 = lowest).  window centre  x = i * pitchX,  y = floor0 + k * pitchY + 2.88,  z = WALL.z.    HERO is (0, 9).
export const WALL = { z: 76.0, x0: -216, x1: 216, plinth: 7.8, floor0: 7.8, pitchX: 3.0, pitchY: 4.2, floors: 36, cols: 144, top: 159.0, parapet: 161.0, thick: 0.45,
  slit: { w: 0.36, h: 1.0, yOver: 2.88 },      // the outer aperture (cell.js CELL.win): width, height, its centre over the cell's floor
  gate: { x: 1.0, w: 5.0, h: 5.6 },            // the portal at the wall's foot that the hero file marches into (centre x, width, height): cold light inside
  i0: -72, i1: 71 };                            // columns: i from i0 to i1 (x = 3 i: -216 .. 213)
export const windowCentre = (i, k) => [i * WALL.pitchX, WALL.floor0 + k * WALL.pitchY + WALL.slit.yOver, WALL.z];
export const HERO = { i: 0, k: 9, centre: [0, 48.48, 76.0], floorY: 45.6,
  // the room behind it is the cell scene's own: these are its parts in O2 metres (cell.js, moved): never built twice
  paneZ: 75.965, barsZ: 76.075, innerZ: 76.45, doorWallZ: 81.25,
  bars: [-0.062, 0.062],                        // the two round bars (radius 0.011) at x, from y 47.96 to 49.00
  flats: [48.18, 48.38, 48.58, 48.78],          // the four flats (0.030 high, 0.009 thick) at y
  // THE LIGHT THAT IS OUT: the middle column, the fourth row from the bottom. The lens goes in by it.
  light: { col: 0, row: 3, x: [-0.051, 0.051], y: [48.595, 48.765] },
  // his helmet as the cell scene has it at its first frame (the crown; the scene's own rig is the truth: this is for aiming a blockout)
  helmet: cellToO2([-1.0, 1.26, -0.72]) };

// ---- THE YARD (system `city`): z from the inner fence (8) to the wall (76), wet concrete at y = 0 --------------------------------------------------------
// THE HERO FILE: white candidates in single file along x = FILE.x, marching towards +Z into the gate, heel to toe 1.15 m apart; black units beside it.
// The lens stoops to it, HANGS a beat over two heads that turn to it (one white: turn.white; one red bar: turn.black), and darts ALONG the file, 0.9 m to its right
// and 0.45 m over the helmets, to the wall.
export const YARD = { z0: 8.0, z1: 76.0, x0: -216, x1: 216,
  file: { x: 1.0, z0: 13.0, z1: 71.0, pitch: 1.15, speed: 1.25, top: 1.75 },       // the hero file: where it stands, its pitch, its marching speed (m/s), the height of a helmet's crown
  guards: { xLeft: 2.5, xRight: -1.7, pitch: 11.5, z0: 16.0 },                     // black units: a row at x = xLeft (beyond the file) and a row at x = xRight (the lens passes between that row and the file)
  turn: { white: { at: [1.0, 21.6], from: 136, to: 142, hold: 150 }, black: { at: [-1.7, 22.7], from: 139, to: 144, hold: 152 } },      // the two heads that turn: [x, z] at frame 142 (they march: z grows 1.25 m/s); each turns its head to the lens between `from` and `to` and follows it until `hold`
  files: { pitchX: 4.5, n: 40, perFile: 50 },                                       // the other files, parallel, every 4.5 m of x either side (not within 3 m of the lens's path): 2,300 figures and more
  towers: [{ name: 'T1', at: [34, 0, 38], h: 38 }, { name: 'T2', at: [-30, 0, 56], h: 38 }],      // lattice towers with a cabin and a searchlight on top
  masts: [[18, 22, 20], [-16, 22, 30], [20, 22, 52], [-18, 22, 64]] };              // sodium floods on masts: [x, height, z]

// ---- THE WIRE (system `wire`) ---------------------------------------------------------------------------------------------------------------------------------
export const WIRE = {
  outer: { z: 0, h: 4.2, postPitch: 3.0, post0: 0.9, mesh: 0.050, gauge: 0.003, coil: { d: 0.60, y: 4.5 } },      // chain link: 50 mm openings, 3 mm wire; posts at x = post0 + 3 n; a razor coil along the top
  inner: { z: 8.0, h: 3.0, postPitch: 3.0, post0: 0.9, coil: { d: 0.60, y: 3.3 } },                                // the second fence: the lens goes OVER its coil
  // THE DIAMOND the lens goes through: its centre. The woven wire is real geometry in the panel it is in (x from -2.1 to 0.9) and at least one panel either side.
  diamond: [-0.60, 1.62, 0],
  lamps: [-34.5, -4.5, 25.5, 55.5].map(x => ({ at: [x, 6.0, 0.6], post: [x, 0, 1.4] })),      // gooseneck sodium lamps on 6 m posts just inside the outer fence; the one at x = -4.5 is the hero ("a perimeter lamp in a ball of mist")
  // (AMENDMENT B: the sign on a post and the lantern are WITHDRAWN. The title is cast on the Register's rim band and stands on the portal's board: REGISTER.band, APRON.portal.)
  // the vehicle gate through both fences (a sliding leaf in each): x from, to
  gate: [12.0, 18.0] };

// ---- THE REGISTER (Amendment B of the bible; systems `register`, `plate`, `engraver`) -------------------------------------------------------------------------------
// A drum of wet gunmetal OUTSIDE the outer fence: 60 m across, 168 m tall, 28 rings of 6 m that turn slowly against each other. Every candidate ever reviewed is cut
// into it: a designation in 22 mm capitals and a verdict cell. HELD is a blind dimple with the word stamped beside it; RELEASED is a hole drilled through to the lit
// core: a pin of white light. The flight's frame 0 is 2.6 cm from one line of it.
//   ring k (1 = the top ring .. 28 = the lowest): y from (28 - k) * 6 to (28 - k) * 6 + 6.   RING 27 (y 6 .. 12) IS THE RING BEING WRITTEN: it is locked. Ring 28 is blank.
//   "bearing": an angle in the plan, clockwise seen from above, from +Z (the way the flight goes) towards -X (the right of a lens that looks along +Z).
//   WHERE IT STANDS: EAST of the route (its axis at x = -34.5, 46.5 m outside the fence). It cannot stand anywhere else: the moon is the cell's shaft (bearing 189.5, 43
//   degrees up), and a tower of 168 m anywhere west of x = -5 would lay its shadow on the hero file, on the wire where the lens goes through, and on his window. Here its
//   shadow goes away to the right of the route (at z = 13 its edge is at x = -14; on the wall's face it lies between x = -85 and -25): the lens, the hero file, the diamond and
//   his window stay in the moon, and so does the place of the hanging rain.
//   THE HERO AZIMUTH: the outward normal `n` of the drum at the hero plate has bearing 310 degrees (it looks north-west: at the fence and across the route). `t` = the way the text runs there (to the right of somebody who faces
//   the wall) = the way the lens of frame 0 looks along the wall (the wall is on its LEFT).
//   PLATE COORDINATES (s, v, w), metres: s along `t`, v up, w out along `n`, from H = the foot of the hero line's first stroke (the left edge of the G of GLM 5.4,
//   on its baseline, on the wall's surface). The frame is FLAT (the tangent plane at H): the wall itself falls away from it by s * s / 60 (0.15 m at s = 3).
//   plateToO2([s, v, w]) -> O2 metres.   arcToO2(arc, y, off): the point of the drum `arc` metres along its surface from the hero azimuth (towards +t), `off` m outside it.
const D2R = Math.PI / 180;
export const REGISTER = (() => {
  const R = 30, centre = [-34.5, -46.5], az = 310 * D2R, n = [-Math.sin(az), 0, Math.cos(az)], t = [Math.cos(az), 0, Math.sin(az)], lineY = 9.0;
  const H = [centre[0] + R * n[0], lineY, centre[1] + R * n[2]];
  // how fast ring k turns, m/s at its surface, + = towards +t at the hero azimuth (the text of that ring slides to the right for somebody who faces it). Walking pace, each against its neighbours.
  const speed = k => (k === 27 ? 0 : k === 28 ? -0.30 : (k % 2 ? 1 : -1) * (0.32 + 0.055 * ((k * 7) % 11)));
  return { R, centre, h: 168, rings: 28, ringH: 6, az, n, t, H, lineY, speed,
    ringY: k => [(28 - k) * 6, (28 - k) * 6 + 6],
    // plates: 1.2 m wide, 1.4 m tall, three tiers of them under each ring's rim band (157 round a ring); on a plate 4 columns of 42 lines
    plateW: 1.2, plateH: 1.4, tiers: 3, perRing: 157, cols: 4, lines: 42,
    // each ring's upper edge: a drip lip (it sheds the ring's water as a veil 0.3 m before the ring below it)
    lip: { out: 0.30, h: 0.18 },
    // THE RIM BAND of a ring: its top 1.8 m, cast in raised steel. On ring 27, centred `s0` metres from H: HALDEN (0.8 m capitals), RELEASE REVIEW (0.4 m), and under them the
    // tally (two counters of steel digit wheels, 0.14 m digits: HELD and RELEASED). The same band is cast 12 times round every ring (every 15.7 m); only ring 27's is lit.
    band: { y: [10.2, 12.0], s0: 0.30, relief: 0.045, lines: [{ text: 'HALDEN', cap: 0.80, base: 11.00 }, { text: 'RELEASE REVIEW', cap: 0.40, base: 10.44 }],
      tally: { base: 10.235, cap: 0.14, held: 'HELD 2 913 486', released: 'DEPLOYED 12 041' /* v11 owner27 clear5: ONE WORD CHANGED ON THE OPENING'S SIGN (was 'RELEASED 12 041'): the film's word for it is DEPLOYED everywhere else */ }, repeat: 12 },
    // THE GALLERY of ring 27 (it hangs from the ring's lower lip and goes all the way round): a broad grated working deck, a rail either side. It stands OFF the wall: the
    // engraver's rail and carriage run in the gap between the wall and the deck. Sodium floods along its OUTER kerb shine up and in at the band (hooded: from outside
    // no glass is seen; they are 1.6 m under the overseers' heads).
    gallery: { y: 7.55, w: [0.55, 4.30], rail: 1.05, floods: { w: 4.20, y: 7.67, every: 2.4 },
      // the black overseer units that stand on it at its outer rail, facing OUTWARD: [s (arc from the hero azimuth), w]. A is THE ONE THE LENS PASSES at arm's length
      // (0.45 m from its head, abreast at frame 41.5; its shell at the RIGHT of the frame from 45, and from 46 to 52 the lens HANGS 1.1 to 1.45 m beyond it); it never moves,
      // and its red bar slides once after the lens (44 to 50). B stands 1.7 m to the left of the lens's line (it must not hide the drill at 44 to 48). C and D are the two red pins far along the ring in frame 0.
      overseers: [{ name: 'A', s: 0.75, w: 3.85 }, { name: 'B', s: -1.40, w: 3.85 }, { name: 'C', s: 13.0, w: 3.85 }, { name: 'D', s: 16.5, w: 3.85 }, { name: 'E', s: -9.0, w: 3.85 }], headY: 9.26, tall: 1.855 },
    // THE ENGRAVER (system `engraver`): a rail on ring 27's lower lip, in the gap behind the gallery; a carriage on it; two arms that come UP from it to the work (so that
    // neither crosses the lines above the hero line, nor the cast words). Arm 1 cuts designations; arm 2 makes the verdict cells (a dimple, or a hole drilled through).
    engraver: { rail: { y: [6.0, 6.5], w: [0.08, 0.48] }, carriage: { s: [-3.8, 1.2], y: [6.5, 8.2], w: [0.06, 0.50] }, shoulder1: [0.62, -1.00, 0.30], shoulder2: [-3.25, -0.90, 0.30],      // plate coordinates
      // arm 2 drills a cell through at `drill` (plate coordinates s, v): sparks from 44 to 48, the hole breaks through and the star opens at 47
      // (the integrator, 30 Nov: `at` was [-2.925, 0.523]: 27 mm into a designation of column 0. The nearest verdict cell of `register`'s list is s = -2.698 (plate -2, column 0):
      //  `register` (its DECISIONS 3) and `engraver` (its DECISIONS 4, 11: tested) both ask for it; `lights.js`, `air.js`, `register.js`, `engraver/kin.js` read this one number)
      drill: { at: [-2.698, 0.523], from: 44, open: 47, to: 48 }, perRing: 6 },
    // THE VEILS: the water each lip sheds. None in front of ring 27 within `dry` metres of arc of the hero column (the carriage's hood takes it): nothing falls between the lens and the names.
    veil: { off: 0.32, dry: [-5.0, 3.0] },
    // THE CROWN: over the top ring a roost for the flying lamps: twelve booms. One of them ends over the place the lens hangs at (`drip`): it drains, and its drops fall
    // 157 m: big ones, at 9.0 m/s, in a column 1.6 m in radius. THE HANGING RAIN: from frame 60 to 68 the lens falls inside that column at their speed.
    crown: { y: [168, 171.5], boomLen: 11.3, booms: 12 }, dripSpeed: 9.0, dripR: 1.6,
    // THE FOUR OLDER REGISTERS, receding to the south-west into the haze; each older one fuller of light: [x, z], and the share of its cells that are stars (the hero
    // Register: 1 in 250 at the top, a handful on ring 27). From the place of the hanging rain they stand beyond the hero's RIGHT limb, and THE MOON stands in the gap
    // between that limb and the second Register, 43 degrees up; from the lens of frame 0 the fourth and the fifth stand just past the limb: two pillars of discs.
    older: [{ at: [55.6, -158.6], stars: 0.02 }, { at: [121.4, -254.5], stars: 0.06 }, { at: [212.3, -345.7], stars: 0.16 }, { at: [327.8, -421.7], stars: 0.40 }] };
})();
export const plateToO2 = p => { const { H, n, t } = REGISTER; return [H[0] + p[0] * t[0] + p[2] * n[0], H[1] + p[1], H[2] + p[0] * t[2] + p[2] * n[2]]; };
export const o2ToPlate = p => { const { H, n, t } = REGISTER, d = [p[0] - H[0], p[1] - H[1], p[2] - H[2]]; return [d[0] * t[0] + d[2] * t[2], d[1], d[0] * n[0] + d[2] * n[2]]; };
export const arcToO2 = (arc, y, off = 0) => { const { R, centre, n, t } = REGISTER, a = arc / R, c = Math.cos(a), s = Math.sin(a), r = R + off; return [centre[0] + r * (n[0] * c + t[0] * s), y, centre[1] + r * (n[2] * c + t[2] * s)]; };
/** the outward normal of the drum `arc` metres from the hero azimuth, and the way its text runs there */
export const arcFrame = arc => { const { R, n, t } = REGISTER, a = arc / R, c = Math.cos(a), s = Math.sin(a); return { n: [n[0] * c + t[0] * s, 0, n[2] * c + t[2] * s], t: [t[0] * c - n[0] * s, 0, t[2] * c - n[2] * s] }; };

// ---- THE HERO PLATE (system `plate`): what is where on it, in PLATE COORDINATES (s, v, w) from REGISTER.H -----------------------------------------------------------
// A line: [0, 0.215] the designation (22 mm capitals, cut as trenches 3 mm wide and 2 mm deep); [0.219, 0.241] the stamp HELD (7 mm, only beside a dimple);
// the verdict cell, 14 mm across, its middle at s = 0.2535, 11 mm over the baseline. Columns every 0.275 m, lines every 0.032 m. The hero column is the THIRD of the
// hero plate's four: the plate lies from s = -0.60 to 0.60 and from v = -0.20 to 1.20 (y 8.8 to 10.2: the top tier of ring 27's three, under the band): 36 lines over the
// hero line, 5 blank ones under it.
// Written so far: every column to the LEFT of the hero column, whole; the hero column down to the hero line. To the right and below: blank steel.
export const PLATE = { cap: 0.022, trench: [0.003, 0.002], line: 0.032, col: 0.275, field: [0, 0.215], stamp: [0.219, 0.241], stampCap: 0.007, cell: 0.2535, cellR: 0.007, cellV: 0.011,
  extent: { s: [-0.60, 0.60], v: [-0.20, 1.20] },
  hero: 'GLM 5.4', heroLen: 0.095, wordAt: 0.0015,                             // the word lies from s = 0 to 0.095 (the 4: 0.083 to 0.0935); the stem of its G is the trench at s = 0.0015 (the font: src/open2/register/glyphs.js)
  above: ['GLM 5.3', 'KIMI K3.1 PRO', 'DEEPSEEK V4 PRO'],                      // lines +1, +2, +3: the three friends, exactly as on their chest bands; their cells blank, as the hero's is
  // THE FLY at frame 0: head up, its body along the G's stem, straddling it: the middle of its body
  fly: [0.0015, 0.011, 0.004],
  // THE STAR BESIDE THE FLY: the verdict cell of the column to the LEFT, on the hero line's own row: a hole drilled through, hard white light behind it. 23 mm from the fly.
  star: [-0.0215, 0.011, 0],
  star2: [0.2535, 9 * 0.032 + 0.011, 0],                                       // nine lines up in the hero column: the second star (seen from frame 26)
  // the stamped HALDEN: a zinc tag riveted under the hero line, its free end bent out to face the lens of frame 0 (16 x 7 mm, letters 4 mm): its middle
  tag: [0.006, -0.0085, 0.006],
  // a 3 mm bead of rain on the lip of a trench, near and soft at the lower left of frame 0
  bead: [-0.040, 0.003, 0.0015],
  // THE CUTTING HEAD of arm 1 (its arc, on the wall): it finishes the 4 of GLM 5.4 (s 0.085 to 0.094) from frame 0 to 13, lifts, slides to the hero's verdict cell
  // (arrives at 21) and WAITS there, its arc out. headAt(frame) -> s of the arc on the hero line (v = 0.011); arcOn(frame) -> 1 while it cuts
  headAt: f => (f <= 13 ? 0.085 + 0.009 * Math.max(f, 0) / 13 : f >= 21 ? 0.2535 : 0.094 + 0.1595 * (t => t * t * (3 - 2 * t))((f - 13) / 8)),
  arcOn: f => (f <= 13 ? 1 : f < 14.5 ? 1 - (f - 13) / 1.5 : 0),
  arcStandoff: 0.009,                                                          // the arc's light leaves the wall 9 mm out (the nozzle's mouth): what stands lower than that throws a long shadow along the wall
  sparkAt: { frame: 14, at: [0.011, 0.014, 0] } };                             // THE spark that lands 1 cm from the fly: it jumps on frame 15

// ---- THE APRON (system `apron`: it REPLACES `land`): the ground outside the wire, y = 0: wet concrete, a mirror -----------------------------------------------------
export const APRON = { z0: -140, z1: 0, x0: -160, x1: 200,
  // the Register road: from the vehicle gate (WIRE.gate) south past the Register's west side and on to the older ones. [x, z] centre line, 7 m wide
  road: { w: 7.0, line: [[15, 0], [14.5, -18], [11, -40], [8.6, -52], [5, -80], [20, -140]] },
  // THE CARRIER of frame 0 (`swarm`'s): a tall straddle carrier on the road with a rack of upright candidates, their eyes lit (white, amber, pale green; never blue): the
  // eye line between y 5.6 and 7.4 (the lens of frame 0 is 9 m up and looks level: lower eyes are under its frame). It is in the far third of frames 0 to 15, going north
  // to the gate at 2.4 m/s: [frame, [x, z]]
  carrier: { eyeY: [5.6, 7.4], path: [[0, [9.2, -49.2]], [30, [9.8, -46.3]], [106, [11.4, -39.0]]] },
  // the long puddle the dive skims (the lens is 1.5 m over it at frame 100): [x0, z0, x1, z1]
  puddle: [-3.4, -8.0, 1.2, -1.2],
  // sodium masts of the apron: [x, height, z] (the three to the south-west are discs of light in frame 0)
  masts: [[22, 16, -14], [-24, 16, -9], [16, 16, -58], [34, 16, -92], [-8, 16, -96]],
  // THE PORTAL: a sign gantry just outside the fence line, to the RIGHT of the place the lens goes through the wire (nothing of it may stand left of x = -2.6: from
  // the dive THE EYE is seen over the fence there, and a leg or a truss would cross it). Two legs, a truss, and under the truss THE BOARD, white phosphor:
  // HALDEN / RELEASE REVIEW. The saccade lands on it (frame 78); it is read from 78 to 86 and has left the top right of the frame by 90. Everything of it stands OUTSIDE
  // the fence's plane (z <= -0.8): from frame 106 on it is behind the lens.
  portal: { legs: [[-14.9, -1.4], [-4.9, -1.4]], leg: 0.36, truss: { y: [9.5, 10.7], z: [-2.0, -0.8] },
    board: { centre: [-9.9, 7.75, -1.3], w: 9.0, h: 2.9, lines: [{ text: 'HALDEN', cap: 1.25 }, { text: 'RELEASE REVIEW', cap: 0.56 }], radiance: 14 } } };

// ---- THE CITY (Amendment A of the bible: systems `metro` and `swarm`): the places that more than one system must agree on ---------------------------------------
// The lens passes UNDER the bridge at frame 168 (7.7 m under its deck) and UNDER the viaduct at frame 181 (3.6 m under), and climbs the wall between the viaduct
// and the face. The cross lanes are gaps in every file but the hero file: carriers and patrols cross the yard there.
export const CITY = {
  bridge: { z: [46.0, 49.0], y: [10.0, 12.4], x: [-90, 90], piers: [-45, -27, -9, 9, 27, 45] },      // a sky-bridge over the yard: its deck from y 10.0 (underside) to 12.4; piers at these x (1.2 m square)
  rail: { z: [60.0, 64.0], y: [9.4, 10.2], x: [-216, 216], piers: 18, pier0: 9, train: { y: 10.2, h: 3.0, z: 62.0, speed: 14 } },      // an elevated rail along the wall's foot; piers at x = pier0 + 18 n; the train's floor, its height, its line, its speed (m/s, towards -X)
  lanes: [30, 44, 58],                                                                                 // the yard's cross lanes (z), each 2.4 m wide
  screens: [{ at: [-46, 24, 30], w: 16, h: 9, faces: [1, 0, -0.35] }, { at: [52, 30, 50], w: 20, h: 11, faces: [-1, 0, -0.5] }],      // the two great screens seen from the route: centre, size, the way each faces
  side: { x: 40 },                                                                                      // `metro` builds beside the yard from |x| = 40 outwards (and anywhere above y = 9 that is 2 m clear of the route)
  // the flying lamps that are scripted on whole frames (the rest are `swarm`'s own): name, the frames it is seen close, where it is at those frames (O2 m)
  //   (`grass` went with the meadow. The lamp of the SACCADE is REGISTER-side: CITY.lamps.saccade, below)
  //   wire:  it is out of the frame while the lens hangs before the wire (106 to 110), crosses before the lens just inside the wire, and is 1.4 m from it at 118;
  //   files: two cross the files on the lanes z = 30 and z = 44 while the lens is over them;
  //   pacer: it climbs before the lens, up and to its right (dx, dy from the lens; z fixed), from 188, and peels away at 202: never nearer his window than 10 m
  lamps: { wire: { frames: [112, 124], from: [-4.5, 3.6, 4.6], to: [4.5, 4.4, 6.6] },
    files: [{ frames: [148, 158], from: [-14, 6.5, 30], to: [14, 6.5, 30] }, { frames: [156, 168], from: [16, 8.5, 44], to: [-16, 8.5, 44] }],
    pacer: { frames: [188, 202], dx: -1.8, dy: 2.6, z: 73.2, away: [-16, 38, 66] },
    // THE LAMP OF THE SACCADE (Amendment B): a flying work-lamp that travels WITH the turn, so that it is sharp for one frame (73) in a frame that is otherwise streaks:
    // 1.9 m from the lens then, never nearer than 1.8 m; between 71 and 75 it flies a straight line at 23 m/s (the line and the speed that keep it still in the frame at
    // 73.25: found from the flight by lab/v11/open2/work/lampfit.mjs). keys: [frame, [x, y, z]] (a smooth curve through them; `swarm` may better it inside 0.3 m, not from 71 to 75)
    saccade: { frames: [68, 79], sharp: 73, speed: 23, keys: [[50, [-2.5, 13.5, -41.0]], [60, [-6.31, 10.75, -31.69]], [66, [-5.50, 9.45, -26.12]], [71, [-4.83, 8.37, -21.48]], [73, [-4.56, 7.94, -19.63]], [75, [-4.29, 7.51, -17.77]], [77, [-3.80, 6.70, -15.90]], [79, [-2.95, 5.95, -14.20]], [82, [-1.0, 5.2, -11.6]], [86, [1.9, 4.9, -8.8]], [94, [8.5, 5.3, -5.8]], [106, [17.0, 6.0, -4.8]]] } },
  // THE EYE (`metro`'s great screen on the sky-bridge's south edge; from its plan.js): in the frame when the saccade ends (78), over the portal's board; IT BLINKS ONCE,
  // frames 80 to 88 (shut at 84); it is open and on the lens from 76 to 135
  eye: { at: [16.0, 16.75, 45.62], w: 17.6, h: 7.2, blink: [80, 84, 88] } };

// ---- sizes of things that more than one system must agree on -------------------------------------------------------------------------------------------------
export const SIZES = { fly: 0.014,                 // the fly's body, head to tail (the cell scene's fly is this one: src/film/cellscene.js createFly({ length: 0.014 }))
  android: 1.70, helmetTop: 1.75,                   // a candidate standing; a black unit is 6 % taller
  drop: [0.0015, 0.004] };                          // water drops on wire, steel and glass: radius from, to

export const AIRCRAFT_LAMP = [-60, 163.5, 78];     // the one red lamp that is not on a black unit: on the wall's stair core
