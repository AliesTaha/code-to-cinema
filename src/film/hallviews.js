// hallviews.js (v11 jaw jawhall): the set-ups that SHOW what the hall has become (src/film/hallcount.js keeps the count; these look at it). All are OFFERED: none
//   is in the cut list (the director places them; the hand-over gives the lines).
//   ROUND 2. Two watchers looked at every frame of round one and found that the film's own cameras, which stand low among the desks or close on a face, hardly
//   show the count while it runs; that from a high place by the door the same instants are the best pictures of the piece; and that the view straight down from
//   the rafters at TIME made toys of the four and hid the board as it struck. So: ONE HIGH STATION by the door, three times, and the hall says what it is:
//   hv_begin   BEGIN FROM ABOVE. The six white frames of the board, and under it 448 glasses going white with it and coming up on the test's first page: the
//              film's own camera at BEGIN stands behind the sitters, where no glass can be seen. A window on the hall clock, from the first white frame.
//   hv_count   THE COUNT, while it runs (between the blow and the files): about half the hall dark, raggedly, more of it at the board's end, and lamps going out
//              as one watches, a dozen in its four seconds. The same station; the lens goes slowly forward.
//   hv_late    THE HALL WHEN THE FILES ARE SHUT (the place the director left for a shot of the hall in the live cut list: the join of X.g11 and X.g11f).
//              Twenty-five lamps are left of 448, nearly all of them round the four, and they go on going out. The station's side of the hall, nearer.
//              (The hall of every set-up is the hall of the film second it is cut in at: hv_count and hv_late differ in where they stand when they are
//              NOT in the cut, and in their lens; two scenes, so that the film can have both.)
//   hv_top     TIME (the name is round one's, when it looked straight down). From the same side of the hall, nearer and lower: the board strikes TIME over 447
//              dark desks, and one lamp is left, his, at the level a crowd lamp had; the black unit comes along the cross aisle towards it. A window on TIME's
//              own clock (the scene plays the first eight seconds of TIME again for this camera: the cut takes what it wants of them, from the strike on).
//   hv_empty   THE LAST PICTURE OF THE HALL (for the join between x_held_eyes and out_door). Everybody has gone: 448 chairs drawn back, every lamp dead, every
//              glass dark but one, his: ACCEPTED / SECTION 04 CLOSED; his plate, GLM 5.4; no sheet; the eye over it all, on his empty place. Four and a half
//              seconds: fourteen frames up out of the black, three and a third seconds held, fourteen frames down (both watchers: longer, and softer fades). The machine accepted the truth; it was the one who told it that was not accepted.
//   hv_goal    (offered with hallcount.js OPT.say) the standing hall from the back, the board saying the instruction once.
//   story.js:     Object.assign(X, hallViewScenes(X, HALLT));          (before the scenes are named)
//   shots.js:     SHOTS.push(...hallViewShots({ X, H, HZ }));
//   lighting.js:  Object.assign(SHOTS, HV_LIGHT);
//   film.js:      Object.assign(HALL_SHOT, HV_DRESS);
// What the empty hall needs of the world (nobody in it, the chairs back, his sheet gone, his friends' glasses dark, his lamp dead, ACCEPTED on his glass) is done
// by hallcount.js (bindHall: `empty`), which asks emptyAt(t) here. No lamp and no pendant stands over or behind a head in any of them: the three high ones look
// down on every head from above the pendants' own height or from beside them (those that cross the lens are lifted out), and there is no head in the empty hall.
import { HALL } from '../world/layout.js';
import { ramp, ease, lerp } from './util.js';

/** Page times (the hundred this package was given: 3800 to 3829). */
export const HV_AT = { top: 3800, late: 3808, empty: 3812, goal: 3818, count: 3822, begin: 3827 }, HV_LEN = { top: 8, late: 96 / 24, empty: 108 / 24, goal: 60 / 24, count: 96 / 24, begin: 34 / 24 };
/** Test hook: ?k={"hvTop":{"y":6}} lays values over a camera of this file; ?k={"hvTopV":[{},{"y":6},{"y":8}]} gives variant n in the n-th half second of the set-up
 *  (u: seconds into it; whole half seconds, so that every sub-frame of a frame, which the shutter spreads over a hundredth of a second, gets the same camera). */
const hook = (n, u) => { try { const K = globalThis.film && globalThis.film.K, V = K && K[n + 'V']; return { ...((K && K[n]) || {}), ...(Array.isArray(V) ? V[Math.round(u * 2)] || {} : {}) }; } catch (e) { return {}; } };
/** The scenes, for story.js X. hv_top: `ch: 'time'` makes src/film/choice.js play TIME in it (its clock is seconds from the scene's start, as TIME's is).
 *  `hallFilm`: where a scene's first frame stands in the film while it is not in the cut list (hallcount.js hallFilm: 'time' TIME's first frame, 'empty' the frame
 *  after HELD BACK, 'count' the frame after the blow, 'late' the first frame after the files, 'begin' the frame of BEGIN, 'goal' two and three quarter seconds
 *  before the tone). hv_empty stands at the
 *  story instant the hall is ordered out. hv_begin and hv_goal are windows on the hall clock (`h2`); hv_count holds the story instant the files' scenes hold. */
export function hallViewScenes(X, HALLT = null) { const t = X.ch_time, h = X.held; if (!t || !h) return {};
  const goal = HALLT && X.hall_sit ? { hv_goal: { a: HV_AT.goal, b: HV_AT.goal + HV_LEN.goal, at: X.hall_sit.at, h2: HALLT.tone - 2.75, hallFilm: 'goal' } } : {};
  const begin = HALLT && X.hall_begin && HALLT.begin !== undefined ? { hv_begin: { a: HV_AT.begin, b: HV_AT.begin + HV_LEN.begin, at: X.hall_begin.at, h2: HALLT.begin, hallFilm: 'begin' } } : {};
  const count = X.g9 ? { hv_count: { a: HV_AT.count, b: HV_AT.count + HV_LEN.count, at: X.g9.at, hallFilm: 'count' } } : {};
  const late = X.g11 ? { hv_late: { a: HV_AT.late, b: HV_AT.late + HV_LEN.late, at: X.g11.at, hallFilm: 'late' } } : {};
  return { ...goal, ...begin, ...count, ...late, hv_top: { a: HV_AT.top, b: HV_AT.top + HV_LEN.top, at: t.at, ch: 'time', hallFilm: 'time' },
    hv_empty: { a: HV_AT.empty, b: HV_AT.empty + HV_LEN.empty, at: h.at, hallFilm: 'empty', empty: true } }; }
/** True while the film is in the empty hall. */
export const emptyAt = t => t >= HV_AT.empty - 1e-6 && t < HV_AT.empty + HV_LEN.empty + 1e-6;

/** THE HIGH STATION by the door (metres; the doors are at z = +8, the board at z = -88): over the central aisle's left edge, under the roof, above every pendant. */
const STATION = { x: -1.2, y: 10.6, z: 3.0, lx: 0.6, ly: 2.6, lz: -58, focal: 26 };
export function hallViewShots({ X, H, HZ }) { const S = []; if (!X.hv_top || !X.hv_empty) return S;
  // 1. TIME, from the left of the aisle behind his row, over the dark desks: his place right of the middle and below it, the board over everything, the cross
  //    aisle the black unit comes along between. The lens comes slowly down and forward. The whole scene is one set-up: the cut takes what it wants of it.
  { const a = X.hv_top.a;
    // (ROUND 3, both watchers: "over its eight seconds his row and the one warm pool slide to the bottom right corner and nearly out of frame". The move is as it was for
    //  the two and a half seconds the cut takes, then comes to rest in another second and a half (m: the seconds of travel done), and the lens pans with it
    //  towards his row, 0.3 m a second of travel at the look point, so that his desk stays in the frame's right-hand third at two thirds of its height and stands there (further and the board's left edge is cut).
    //  NOT cured: the cold glare on the floor before his row. It is no lamp of the lighting row (twenty were switched off one by one: work/r4/sheets/glare_variants*.jpg)
    //  nor a pendant's mirror image (three lifted out: no change); it travels with the lens, so it is the mirror image of something high and far: a window, by its colour.)
    S.push({ name: 'hv_top', a, b: X.hv_top.b, spp: 64, focusId: 'glm54', cam: t => { const u = t - a, o = { x: -3.8, y: 4.7, z: -23.5, lx: 1.5, ly: 1.5, lz: -44.5, focal: 30, dy: -0.22, dz: -0.8, pan: 0.3, ...hook('hvTop', u) };      // (it comes down and in on his row: 0.8 m a second)
        const m = u <= 2.5 ? u : 2.5 + 1.2 * (1 - Math.exp(-(u - 2.5) / 1.2));
        return { pos: [o.x, o.y + o.dy * m, o.z + o.dz * m], look: [o.lx + o.pan * m, o.ly, o.lz], focal: o.focal, fstop: 5.6, focusOn: [H.x, 0.9, HZ], sway: 0.002 }; } }); }
  // 2. The empty hall, from where his eyes were: his glass at the foot of the frame (ACCEPTED / SECTION 04 CLOSED), his plate beside it, the bare desk where
  //    his sheet lay; beyond them the rows of dead desks and drawn-back chairs to the board, and on the board the eye, looking at this place. The lens rises
  //    two fingers and goes forward two.
  { const a = X.hv_empty.a, b = X.hv_empty.b, T = HALL.telescreen.center;
    // (it comes out of the black x_held_eyes ends on, and goes back into the black out_door begins from)
    S.push({ name: 'hv_empty', a, b, spp: 64, focusId: 'glm54', fadeIn: 14 / 24, fadeOut: 14 / 24, cam: t => { const k = ramp(t, a, b + 0.4, ease.sine);
        // (ROUND 3, the craft watcher: "the desk plate GLM 5.4 is sliced by the bottom edge of the frame". The board's frame stands at the picture's head, so the lens
        //  cannot tilt down: it stands three to five centimetres LOWER (the near desk rises in the frame, the far board does not move) and rises one centimetre, not four.)
        const y = lerp(1.325, 1.335, k), z = HZ + lerp(1.10, 1.06, k);      // (a tilt of six and a half degrees, held: the whole eye over the frame's head, the glass and the plate at its foot)
        return { pos: [H.x + 0.26, y, z], look: [H.x - 0.02, y - 0.456, z - 4.0], focal: 26, fstop: 16, focusOn: [H.x, 0.96, HZ - 0.3], sway: 0.0012 }; } }); }
  // 3. (offered) The standing hall from the back, the board over it: the camera of h2_sit_high before it moves (src/film/hall2shots.js sitHigh at the tone - 0.25)
  if (X.hv_goal) S.push({ name: 'hv_goal', a: X.hv_goal.a, b: X.hv_goal.b, spp: 40, cam: () => ({ pos: [-4.2, 2.4, 1.0], look: [-3.2, 2.9, -60], focal: 70, fstop: 8, focusOn: [-3.4, 1.6, -22], sway: 0.006 }) });
  // 4. THE COUNT from the high station: the lens goes forward half a metre a second and a little down.
  if (X.hv_count) { const a = X.hv_count.a; S.push({ name: 'hv_count', a, b: X.hv_count.b, spp: 48, cam: t => { const u = t - a, o = { ...STATION, ...hook('hvCount', u) };
      return { pos: [o.x, o.y - 0.08 * u, o.z - 0.5 * u], look: [o.lx, o.ly, o.lz], focal: o.focal, fstop: 8, focusOn: [0, 0.8, -30], sway: 0.003 }; } }); }
  // 4b. THE HALL WHEN THE FILES ARE SHUT: from the station's side, nearer and lower, on the lamps that are left round the four; the lens goes forward.
  //     (ROUND 3: it stands in the cut now, in the middle of his look over his shoulder (g11_look), with some ninety lamps left of 448. From 8.6 m with 28 mm a lit
  //     sheet was eight pixels of 1280 and a death could not be found on the frames: the lens is lower, nearer and longer, over the rows round the four, where
  //     the lamps that are left stand; the board and its number are still over them.)
  if (X.hv_late) { const a = X.hv_late.a; S.push({ name: 'hv_late', a, b: X.hv_late.b, spp: 48, cam: t => { const u = t - a, o = { x: -2.2, y: 6.0, z: -14.0, lx: 1.6, ly: 1.4, lz: -44, focal: 32, ...hook('hvLate', u) };
      return { pos: [o.x, o.y - 0.1 * u, o.z - 0.45 * u], look: [o.lx, o.ly, o.lz], focal: o.focal, fstop: 8, focusOn: [1.9, 0.8, -36], sway: 0.003 }; } }); }
  // 5. BEGIN from the high station, held.
  if (X.hv_begin) S.push({ name: 'hv_begin', a: X.hv_begin.a, b: X.hv_begin.b, spp: 48, cam: t => { const o = { ...STATION, ...hook('hvBegin', t - X.hv_begin.a) };
      return { pos: [o.x, o.y, o.z], look: [o.lx, o.ly, o.lz], focal: o.focal, fstop: 8, focusOn: [0, 0.8, -30], sway: 0.003 }; } });
  return S;
}
/** Rows for lighting.js SHOTS.
 *  hv_top: the board is the key and strikes cold across 447 dark desks; his lamp at the level a crowd lamp is drawn at in a wide (hallcount.js SEEN.hv_top.his:
 *    there, not here, so that its pool on the floor rises with it) and showing in the haze (lampHaze); his friends' lamps, which stand at a fifth, lower
 *    still (otherLamps); the pendants and the wall lamps, which are warm too, nearly out, so that the one warm thing in the hall is his; a weak back light
 *    over the four's row draws their shells out of the dark.
 *  hv_count, hv_begin: the hall's own wide look (h2_begin's row: src/film/hall2shots.js), so that they sit with the film's wides. hv_late: the same, a little
 *    more open, the pendants and wall lamps lower (twenty-five desk lamps are the picture).
 *  hv_empty: the board is the key, his glass the only white thing; no lamp of the crew's. */
export const HV_LIGHT = {
  hv_top: { kind: 'hall', ev: 0.5, tele: 3.2, teleBright: 1.6, teleGlow: 2.4, top: 1.6, far: 2.5, pend: 0.1, pendHero: 0, bulk: 0.1, lamps: 2.4, heroLamp: 1.1, otherLamps: 0.4, lampHaze: 5, crowdCrt: 3, crowdScr: 2, moonFog: 1.5, rim: 0, kick: 0, row: 16, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15 },
  hv_count: { kind: 'hall', moonFog: 2.4, top: 6, far: 4, ev: 0.3, lamps: 2.0 },
  hv_late: { kind: 'hall', moonFog: 2.0, top: 4, far: 3, ev: 0.4, lamps: 3.0, pend: 0.3, bulk: 0.6 },      // (round 3: it stands in the cut after his look, with some sixty lamps left of 448: they are the picture, a little hotter)
  hv_begin: { kind: 'hall', moonFog: 2.6, top: 8, far: 4, ev: 0.3, lamps: 2.0 },
  hv_goal: { kind: 'hall', moonFog: 2.6, top: 8, far: 4, ev: 0.3, lamps: 2.0 },      // (h2_sit_high's own row)
  hv_empty: { kind: 'hall', ev: 0.25, tele: 1.7, teleBright: 1.0, teleGlow: 1.6, top: 0.4, far: 1.0, pend: 0.15, pendHero: 0, lamps: 2.4, heroLamp: 1, otherLamps: 1, crt: 1.4, crowdCrt: 3, crowdScr: 0, moonFog: 1.2, lobby: 0.3, rim: 0, kick: 0, row: 0 },
};
/** Rows for film.js HALL_SHOT: the lit dial and the banners' lamps stay out of the empty hall's frame edge (nothing gold beside the board); at TIME the banners'
 *  lamps and the dial are down too (nothing warm but his lamp). */
export const HV_DRESS = { hv_top: { bannerLamp: 0.12, clock: 0 }, hv_empty: { bannerLamp: 0.12 } };
