// lights.js (v11 r3 open2). THE LIGHT TABLE: every light of the opening by name, where it is (O2 metres: src/open2/map.js), its colour, and its level at each frame.
// OWNER: the system `air` (the colour script and the exposure are its work). The architect wrote this first version, and re-wrote its first rows for Amendment B of
// the bible (THE REGISTER: frames 0 to 112; bible B.1.5); the other systems READ it and never edit it. A fixture's builder (the gallery's floods: `register`; the
// apron's masts and the portal's board: `apron`; the perimeter lamps: `wire`; the towers, the masts, the gate: `city`) puts its lamp's glass where this table says
// the light is; `air` makes the THREE lights themselves (src/open2/air.js) and hands them to everybody in rig.lights, so there is ONE set of lights.
//
//   lightsAt(f) -> { moon, arc, star, belly, floods[], apronMasts[], board, lamps[], search[], masts[], gate, aircraft, windows, ambient }      f = frame of the flight (a real number; pure function)
//     a point or spot light: { pos [x, y, z], color [r, g, b] (linear, peak 1), cd (candela), range (m), to? [x, y, z] (a spot looks at it), cone? (half angle, radians),
//                              glow (the radiance of the lamp's own glass or arc: what its builder gives the surface that is seen to shine; x color) }
//     moon:    { dir (the way its light travels), color, lux }        windows: { color, radiance (of a lit pane), flicker }       ambient: { sky, ground (radiance colours), level }
//   heat(age) -> [r, g, b]: the radiance of a trench that was cut `age` seconds ago (it dims to nothing and never reddens)
//   cutAge(s, f): how long ago (s) the stroke at s metres along the hero line was cut, at frame f (negative: not cut yet)
//   exposureAt(f) -> EV on top of the film's own exposure;  gradeAt(f) -> FilmLook values (src/engine/filmlook.js params) laid over the film's GRADE
// THE COLOUR SCRIPT: the hot cut ORANGE-WHITE and never red (it is out before it would cool through red); the released WHITE, the same white as the wall's windows;
// sodium WARM under the gallery and on the masts; moon and mist COLD; RED only on the black units, the city's beacons and one aircraft lamp.
import { WIRE, YARD, WALL, MOON, AIRCRAFT_LAMP, REGISTER, PLATE, APRON, plateToO2, arcToO2 } from './map.js';
import { clamp, lerp, fbm1 } from '../film/util.js';

export const COLOR = { arc: [1.0, 0.74, 0.46], sodium: [1.0, 0.60, 0.24], moon: MOON.color, search: [0.80, 0.90, 1.0], window: [0.84, 0.92, 1.0], gate: [0.70, 0.85, 1.0], red: [1.0, 0.045, 0.03] };
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/** a value keyed on frames, eased between: [[frame, value], ...] */
const key = (K, f) => { if (f <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (f <= K[i][0]) { const u = sm((f - K[i - 1][0]) / (K[i][0] - K[i - 1][0])), a = K[i - 1][1], b = K[i][1]; return Array.isArray(a) ? a.map((x, j) => lerp(x, b[j], u)) : lerp(a, b, u); } return K[K.length - 1][1]; };

// the searchlights: where each one's beam meets the ground or the wall, frame by frame. S1 (tower T1) swings through the wet air BEHIND the wire as the lens hangs
// before it (frames 104 .. 112: the drops on the mesh light up), and crosses the hero file ahead of the lens at 157 .. 163 (the lens goes through the beam at 160 .. 163).
// S2 (tower T2) rakes the wall's face to the RIGHT of his window (x < -10) as the lens climbs.
// NO LIGHT OF THIS TABLE BUT THE MOON AND THE AMBIENT MAY REACH HIS CELL (BIBLE.md, "The join"): the ranges below end before it.
// (`air`, 30 Nov: two things `metro` found, lab/v11/open2/metro/README.md section 9: from 78 to 88 the shaft lay across the right of THE EYE while it blinks: its foot is
//  now ten metres further right until 90 and comes to the wire after that; and from 166 the beam met the sky-bridge's roadway and its pool lay UNDER the deck (z 46 to
//  49): its foot now stays south of z = 45 after it has crossed the hero file.)
const S1 = [[0, [-36, 0, 24]], [70, [-30, 0, 15]], [90, [-26, 0, 8]], [100, [-11, 0, 4.5]], [106, [-3, 0, 4]], [112, [4, 0, 5]], [124, [14, 0, 20]], [150, [10, 0, 34]], [157, [3, 0, 40]], [163, [-2, 0, 42]], [176, [-14, 0, 43.5]], [240, [-40, 0, 40]]];
const S2 = [[0, [-60, 60, WALL.z]], [110, [-40, 40, WALL.z]], [176, [-18, 30, WALL.z]], [204, [-12, 42, WALL.z]], [240, [-14, 62, WALL.z]]];      // (on T2's own side of his column: its beam never crosses the lens's climb, and never comes within 6 m of his window)

/** The radiance of a trench that was cut `age` seconds ago: white-orange, orange, dim orange, nothing. Its hue never goes under 22 degrees: it DIMS, it does not redden. */
const HEAT = [[0, [70, 57.4, 38.5]], [0.5, [30, 18.6, 9.0]], [2, [12, 6.0, 2.16]], [5, [5, 2.1, 0.6]], [8, [2.2, 0.88, 0.22]], [12, [0, 0, 0]]];
export const heat = age => (age < 0 ? [0, 0, 0] : key(HEAT, age));
/** How long ago (seconds) the stroke at s metres along the hero line (0 = the G's left edge, 0.100 = the end of the 4) was cut, at frame f. The cutter took 6.6 s over
 *  the word and finishes it at frame 13. Negative: not cut yet. */
export const cutAge = (s, f) => (f - 13) / 24 + 6.6 * (PLATE.heroLen - clamp(s, 0, PLATE.heroLen)) / PLATE.heroLen;
const GAL = REGISTER.gallery, BD = APRON.portal.board, DRILL = REGISTER.engraver.drill;
/** THE FLOODS ARE BARN-DOORED TO THE CAST BAND (bible B.1.11, 5): nothing of their light meets the wall under y = cut[0] (the band's foot: a hard edge) or over cut[1]
 *  (the ring's lip). The THREE lights carry it as a cookie (air.js); a shader that lights the band from this table multiplies by the same window of the wall's y. */
export const FLOOD_CUT = [REGISTER.band.y[0], REGISTER.band.y[1] + 0.05];

/** THE LAST OF THE ARC (`air`, 30 Nov). The bible wants two things of the arc after it is out (PLATE.arcOn is 0 from 14.5): the fly's GIANT SHADOW as it jumps
 *  (15 to 17, graft 4) and its underside "lit orange from below by the trench and the last of the arc" (16, 17). So the light does not die with the cut: the
 *  nozzle's tip goes on shining as the head lifts off the wall, orange-white, dimming to nothing by 17.5 (it never reddens), and it rises with the head: 9 mm off
 *  the wall while it cuts, 59 mm by frame 17. A fly that leaves the wall at 15 is between that light and the wall until 17, and ever nearer the light's own
 *  height: its shadow on the wall runs away to the left along the names and grows without end. arcAfter(f): the afterglow's level (0 .. 0.6 cd);
 *  arcOff(f): how far off the wall the arc's light stands (m).
 *  ITS LEVEL (round 8): a light that lifts off a wall lights the wall MORE for the same candela (at 9 mm it rakes it at 6 degrees, at 29 mm at 14), so the
 *  afterglow has to fall faster than it rises or the wall flashes when the arc goes out (seen: with 1 cd held to 15 the frame's mean at 15 stood above the
 *  cut's own). On the wall at the fly's place, of the cut's level (lab/v11/open2/air/tools/afterglow.mjs): 65 % at 13.5, 40 % at 14, 34 % at 14.5, 27 % at 15,
 *  15 % at 15.5, 6 % at 16, 1 % at 16.5, nothing at 17. */
export const arcAfter = f => (f > 13 && f < 17.5 ? 0.6 * sm((17.5 - f) / 3.5) ** 2 : 0);
export const arcOff = f => PLATE.arcStandoff + 0.05 * sm((f - 13.5) / 3.5);
/** THE CITY'S LIGHT ON THE REGISTER'S FACE (`air`, 30 Nov, round 7). The hero plate looks north-west, straight at the wall of ten thousand lit slits (its normal has
 *  bearing 310; the wall stands 100 to 160 m off and fills the sky to 43 degrees up). With the floods barn-doored to the cast band (bible B.1.11, 5) nothing lit
 *  the names while they are read: frames 24 to 32 measured 7 of 255 on average against 77 to 135 in the architect's blockout, whose floods spilled on them: a
 *  black frame with one orange word in it. The names are lit "by the cut's heat, the stars and the sky": this is the sky's share, and the cliff of cells' that
 *  stands in it: a broad cold light of the windows' own white from the wall's side, 20 degrees above the level, 5 lux on a surface that faces it (a third of the
 *  moon), falling off round a form as half of (1 + cosine): the light of a source that fills half the sky. It throws no shadow and makes NO HIGHLIGHT of its own
 *  (as a parallel THREE light it laid a white glare on the wet names, seen in round 7: it is a THREE hemisphere light): its mirror image is the wall of slits in
 *  rig.env. It is on from frame 0 (the macro's cold fill: the fly's back and wings, the wall the arc does not reach) and gone by 70 (the saccade; from the dive
 *  on the lens looks the other way). It never reaches the yard, the wire or his cell: it is out before they are in the picture. */
const CITY_DIR = (() => { const n = REGISTER.n, c = Math.cos(20 * Math.PI / 180), s_ = Math.sin(20 * Math.PI / 180); return [-n[0] * c, -s_, -n[2] * c]; })();
export const cityLux = f => 5 * (1 - sm((f - 62) / 8));
export function lightsAt(f) {
  const t = f / 24, flick = 1 + 0.12 * fbm1(t * 50.0, 5, 2), drilling = f >= DRILL.from && f <= DRILL.to - 0.5;
  return {
    moon: { dir: MOON.dir, color: COLOR.moon, lux: 15 },
    city: { dir: CITY_DIR, color: COLOR.window, lux: cityLux(f) },      // (the way its light travels; a broad soft light without highlight or shadow: see above. A shader that takes the table: + color * lux * (0.5 - 0.5 * dot(N, dir)) * albedo / pi)      // (the cell's shaft is this light: cell.js params.shaft, 15 in its first shot. So every level here is in the cell's own units, and the exposure below is what makes it night)
    // THE CUTTING ARC: the key of the macro (frames 0 to 14.5): 240 lux at the fly, orange-white. The same light is the drill's burst, three metres to the left, 44 to 47.5.
    arc: drilling ? { pos: plateToO2([DRILL.at[0], DRILL.at[1], PLATE.arcStandoff]), color: COLOR.arc, cd: 60 * flick, range: 9, glow: 2000, shadow: false }
      : { pos: plateToO2([PLATE.headAt(f), PLATE.cellV, arcOff(f)]), color: COLOR.arc, cd: Math.max(2.4 * flick * PLATE.arcOn(f), arcAfter(f)), range: 2.5, glow: 2000 * PLATE.arcOn(f), after: arcAfter(f), shadow: true },
    // THE STAR beside the fly: the light that comes out of the drilled hole (4 mm outside its mouth). It rims a wing and comes through it; it lights nothing 0.3 m away.
    star: { pos: plateToO2([PLATE.star[0], PLATE.star[1], 0.004]), color: COLOR.window, cd: 0.06, range: 0.5, glow: 96 },
    // the trench under the fly, as a light on its belly and legs (the trench's own radiance is heat(cutAge)): frames 0 to 16
    belly: { pos: plateToO2([PLATE.fly[0], PLATE.fly[1], 0.0005]), color: [1.0, 0.42, 0.12], cd: 0.02 * clamp((16 - f) / 2), range: 0.2, glow: heat(cutAge(PLATE.fly[0], f))[0] },
    // the gallery's sodium floods that are THREE lights (the three under the cast words): on the outer kerb, aimed up and in at the band's middle. NOTHING of them under
    // y = 10.0 on the wall (the macro has no sodium), and they are 1.6 m under the overseers' heads.
    floods: [-2.1, 0.3, 2.7].map(s_ => ({ arc: s_, pos: arcToO2(s_, GAL.floods.y, GAL.floods.w), to: arcToO2(s_, 11.1, 0), cone: 0.42, penumbra: 0.25, color: COLOR.sodium, cd: 2000, range: 14, glow: 120, cut: FLOOD_CUT })),
    apronMasts: APRON.masts.map(m => ({ pos: [m[0], m[1], m[2]], to: [m[0], 0, m[2]], cone: 1.05, color: COLOR.sodium, cd: 6000, range: 45, glow: 120 })),      // (floods that shine DOWN on the apron: 23 lux under each)
    // the portal's board: white phosphor. As a light it shines down and out on the apron before it (not more than 6 lux at the diamond: the level of 106 to 112 is as it was)
    board: { pos: [BD.centre[0], BD.centre[1], BD.centre[2] - 0.3], to: [BD.centre[0], 0, BD.centre[2] - 9], cone: 1.0, color: COLOR.window, cd: 900, range: 25, glow: BD.radiance },
    lamps: WIRE.lamps.map((l, i) => ({ pos: l.at, to: [l.at[0], 0, l.at[2] - 0.6], cone: 1.15, color: COLOR.sodium, cd: i === 1 ? 3200 : 2600, range: 70, glow: 120 })),      // (they shine DOWN: nothing of them goes up the wall)
    search: [{ pos: [YARD.towers[0].at[0], YARD.towers[0].h + 1.2, YARD.towers[0].at[2]], to: key(S1, f), color: COLOR.search, cd: 1.5e6, range: 320, cone: 0.035, glow: 250 },
      { pos: [YARD.towers[1].at[0], YARD.towers[1].h + 1.2, YARD.towers[1].at[2]], to: key(S2, f), color: COLOR.search, cd: 1.5e6, range: 320, cone: 0.035, glow: 250 }],
    masts: YARD.masts.map(m => ({ pos: [m[0], m[1], m[2]], to: [m[0], 0, m[2]], cone: 1.05, color: COLOR.sodium, cd: 30000, range: 60, glow: 120 })),      // (floods that shine DOWN on the yard: a cone of 60 degrees)
    gate: { pos: [WALL.gate.x, 3.2, WALL.z - 1.5], color: COLOR.gate, cd: 3000, range: 30, glow: 22 },
    aircraft: { pos: AIRCRAFT_LAMP, color: COLOR.red, glow: 90, level: 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / 1.6) > 0.72 ? 1 : 0.06 },
    windows: { color: COLOR.window, radiance: 30, flicker: 0.0, dark: 0.12 },      // a lit pane, seen from outside; `dark`: the share of cells whose light is out. HIS IS OUT, and the three beside it (i = -1, -2, -3): the lens goes to a dark window
    // THE PINS of the Register: the same white as the windows. A pin inside 3 m is a real hole of radiance `near`; beyond, a disc never smaller than 1.3 pixels, dimmed as it is widened.
    pins: { color: COLOR.window, near: 96, far: 60 },
    ambient: { sky: [0.050, 0.075, 0.130], ground: [0.020, 0.018, 0.016], level: 12 } };
}
/** EV on top of the film's exposure. Three stops under the cell's own: night, in which the moon is a dim fill and every lamp is a lamp. Over the last second the place
 *  opens it to the cell's exposure (src/open2/place.js: the eye opens as it goes into the dark room, and the moon that was a fill is the room's key).
 *  (Amendment B: -3.2 for the macro: the arc-lit steel is the brightest thing but the arc and the star; -2.9 at the cast words; -2.8 from 70: AS IT WAS from 66 to 112.) */
export const exposureAt = f => key([[0, -3.2], [15, -3.2], [20, -3.0], [56, -2.9], [70, -2.8], [112, -2.8], [129, -2.6], [190, -2.4], [240, -2.4]], f);
export const gradeAt = f => ({ bloomMix: 0.075, halation: 0.16, streak: 0.0, saturation: 1.0 });
/** The shutter, as a share of the frame's interval (the film's is 0.5: 180 degrees). Bible B.1.11, 6: the dart back from the cast words (frames 52 to 58) is shot with
 *  270 degrees, so that its 30 m/s is one long smear and not a lurch; every other frame of the flight has the film's own. air.js sets it (engine.lens.shutter). */
// v11 r3 open2 (the integrator, 30 Nov 11:30): THE DARTS ARE SHOT WITH A SHORT SHUTTER, NOT A LONG ONE. The director, 10:57, on the integrated frames: "frame 32 of the
//   240 is a near-black smear with one lit streak, and frames 56 to 60 a blur: in the first five seconds no beat may be unreadable at speed". The 270 degrees of B.1.11, 6
//   made the dart back one smear of seven frames; the dart from the name to the cast words (31 to 37, 9 to 15 m/s a metre or two off the wall) was a zoom-blur at the
//   film's own 180. A fly's dart is seen sharp: SHUTTER[frame] is the share for the frames named; every other frame has the film's 0.5. (?k={"o2Shutter":{"33":0.5}} overrides.)
//   (17 to 19: the swing to face the name, so that GLM 5.4 is read from 17; 30: the dart's first frame; 43 to 45: the hop back before the cast words.)
//   (20 to 29, the name being read: the lens backs off at 0.8 m/s from 0.22 to 0.58 m of the wall: at the film's 180 degrees that is a zoom of 3 to 8 % inside one
//    frame, and the three friends' names at the frame's top were smeared 30 px at 1920 (seen: the full-sample still of 24). A quarter of a frame: 90 degrees.)
export const SHUTTER = { 17: 0.25, 18: 0.25, 19: 0.25, 20: 0.25, 21: 0.25, 22: 0.25, 23: 0.25, 24: 0.25, 25: 0.25, 26: 0.25, 27: 0.25, 28: 0.25, 29: 0.25, 30: 0.25, 31: 0.15, 32: 0.15, 33: 0.15, 34: 0.15, 35: 0.15, 36: 0.15, 37: 0.2, 43: 0.3, 44: 0.3, 45: 0.3, 52: 0.3, 53: 0.25, 54: 0.25, 55: 0.25, 56: 0.25, 57: 0.25, 58: 0.25, 59: 0.3 };
export const shutterAt = f => { const k = Math.floor(f + 1e-4); return SHUTTER[k] ?? 0.5; };
