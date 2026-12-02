// hall2shots.js: the cameras of the hall on its feet (notes/v11_screenplay_rev3.md, scenes 4 and 5), in the form of src/film/shots.js entries, with their
//   lighting rows and what each lifts out of the hall.
//   import { HALL2_SHOTS, HALL2_LIGHT, HALL2_DRESS } from './hall2shots.js';
//   shots.js:     export const SHOTS = [ ..., ...HALL2_SHOTS ];
//   lighting.js:  Object.assign(SHOTS, HALL2_LIGHT);                  (a row per shot name, in that file's own terms)
//   film.js:      Object.assign(HALL_SHOT, HALL2_DRESS);              (lamps and the lit dial a shot lifts out so that none sits over or beside a head)
// v11 r2 (piece `hall`, after the owner's sixth block): seven shots, each a window on the hall clock (story.js X.hall_arr, hall_in, hall_in2, hall_in3, hall_sit,
// hall_sit3, hall_begin; H2). Every camera is written on the HALL CLOCK, not on its window's page time: a window that is moved or trimmed shows the same
// instant from the same place.
//   h2_arrive     hall clock -9 .. -5.3        behind and above the four as they walk in, rising: the hall under the eye, FILLING
//   h2_place      1.3 .. 4.0                   from in front: GLM 5.4 comes round the end of its desk into its place and squares to the board
//   h2_four       9.2 .. 12.8                  the two friends from in front, over their names: DeepSeek steps in, Kimi grins at it, DeepSeek's slow look
//   h2_pair       12.8 .. 15.45                the small one and the tall one, closer and lower; the tone (15.1): both look to the board
//   h2_sit_high   15.45 .. 18.1                BE SEATED across the board; 448 helmets under it sink row by row towards the lens (the sitting: seen once)
//   h2_sit_plate  18.1 .. 19.45                GLM 5.4 down behind its name on its desk; the focus goes from the name to its eyes as they come up to the board
//   h2_begin      19.45 .. 21.1                the board again: BEGIN, black on white, then white on black; the hall bows to its screens
// Gone since lab/v11/hall2: h2_row_in (three bodies stacked in depth along the walk behind the row: the critic could not tell who did what, and GLM 5.3's turn
// in between the chairs was in the middle of it), h2_high (the second wide of a standing hall: the arrival shows the hall now), h2_line (the four in one
// frame from across the aisle: h2_place takes its seconds) and h2_sit_row (the sitting a second time).
// Positions are metres in the hall (src/world/layout.js); the candidates' row is at z = HZ, their seats 0.55 m behind it (+Z). Nothing here changes door,
// walk_low or walk_face.
import { X, H2 } from './story.js';
import { HALL, CAST, heroDesk, deskZ, HERO_ROW, DESKTOP, DESK } from '../world/layout.js';
import { lerp, ramp, ease } from './util.js';
export const H2_WATCH = false;      // v11 next hall4r8: the two offered views (false = the film as it was)

const D = Object.fromEntries(CAST.map(c => [c.id, heroDesk(c)])), HZ = deskZ(HERO_ROW), TELE = HALL.telescreen.center, H = D.glm54;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
// M: the hall clock inside a window
const M = (x, t) => x.h2 + (t - x.a), TN = H2.tone;
const WR = X.hall_arr, WA = X.hall_in, WB = X.hall_in2, WC = X.hall_in3, S1 = X.hall_sit, S3 = X.hall_sit3, SB = X.hall_begin;
/** GLM 5.4's name on its desk: the stencil on the desk's front panel (src/props/deskset.js: centred 0.156 m to the aisle side, 0.633 m up), world metres.
 *  (The small enamel plate on the desk top is tilted towards the sitter: it cannot be read from in front. PLATE = where it stands.) */
export const STENCIL = [H.x - 0.156, 0.633, H.z - 0.2874], PLATE = [H.x + DESKTOP.plate[0], DESK.height + 0.035, H.z + DESKTOP.plate[2]];
/** The wide over the heads of the last rows (h2_sit_high, and again for BEGIN): one slow move on the hall clock, at rest from the tone + 3.25 s. */
const sitHigh = m => { const u = ramp(m, TN - 0.25, TN + 3.25, ease.sine); return { pos: [-4.2, 2.4 - 0.1 * u, 1.0 - 0.5 * u], look: [-3.2, 2.9 - 0.4 * u, -60], focal: 70, fstop: 8, focusOn: [-3.4, 1.6, -22], sway: 0.006 }; };

export const HALL2_SHOTS = [
  // WE ARRIVE WITH THE FOUR. From just behind and above them on the hall's axis as they walk in, two and two (their names across their backs), and RISING as
  // they walk away from us: the hall opens over their heads: the eye at the far end, the shafts of the moon, the far ranks on their feet, and on both sides
  // files of candidates still coming down the side strips and sliding into their rows. One move, a jib going up and a little back (1.2 m/s at its fastest).
  // (The first picture of the hall: it takes the place of hall_wide and hall_rows, in which 448 stood waiting before anybody had come in.)
  // v11 next hall4r9: (h2_door, the arrival's first second from inside looking back at the doors, is OUT for good: lab/v11/fix/hall4r9/README.md)
  { name: 'h2_arrive', a: WR.a, b: WR.b, spp: 40, cam: t => { const m = M(WR, t), u = ramp(m, -9.5, -4.9, ease.sine);
      return { pos: [0.12, lerp(3.2, 7.4, u), lerp(-2.0, 0.3, u)], look: [0, lerp(1.25, 1.0, u), lerp(-13, -52, u)], focal: 21, fstop: 5.6, focusOn: [0, 1.2, lerp(-8, -30, u)], sway: 0.012 }; } },
  // GLM 5.4 TAKES ITS PLACE. From the cross aisle in front of its row, at the aisle's edge: it comes round the end of its desk towards us, steps in behind
  // its name, squares to the board and looks up, the tallest thing in the frame; behind it the three file past along the walk behind the chairs, soft.
  // (Their own steps in between the chairs are not shown: the film comes back when the last of them, DeepSeek, squares up, from in front, its legs behind
  // its desk. The old shot along the walk behind the row had three bodies stacked in depth and GLM 5.3's turn in the middle of it.)
  { name: 'h2_place', a: WA.a, b: WA.b, spp: 48, focusId: 'glm54', cam: (t, A) => { const m = M(WA, t), u = ramp(m, 0.9, 4.5, ease.sine), e = A.head('glm54');
      return { pos: [0.42 + 0.12 * u, 1.5, HZ - 2.8], look: [2.15, 1.2, HZ + 0.45], focal: 35, fstop: 2.8, focusOn: [e[0], e[1] - 0.05, e[2]], sway: 0.004 }; } },
  // The two friends from in front, on their feet, as the voice speaks. Square to the row, so they stand at their true heights over their own names (the
  // stencils on the desks' fronts). DeepSeek, the last, steps up to its desk and squares to the board; Kimi, who has watched it come, grins at it; DeepSeek
  // turns its head to Kimi, slowly, holds, and turns back.
  // (r2: 30 mm where it was 27, centred between the two: the candidate of the next desk no longer stands half in the frame at its left edge, nor GLM 5.3's arm at its right)
  { name: 'h2_four', a: WB.a, b: WB.b, spp: 48, cam: t => { const m = M(WB, t), u = ramp(m, WB.h2 - 0.5, WB.h2 + 4.1, ease.sine), x = (D.kimi.x + D.deepseek.x) / 2 + 0.12 - 0.14 * u;
      return { pos: [x, 1.24, HZ - 2.5], look: [x - 0.04, 1.03, HZ + 0.55], focal: 30, fstop: 4, focusOn: [x, 1.5, HZ + 0.5], sway: 0.004 }; } },
  // ... then the small one, looking up at the tall one beside it; GLM 5.4 turns to it, and its eyes warm; GLM 5.3 looks down. The tone: both look to the board.
  // Closer and lower than the two-shot before it (40 mm from 3.2 m, at the height of the small one's shoulder), so the cut is a change of size and not the
  // same frame moved three metres along the row (the critic: the two figures seemed to change heads).
  { name: 'h2_pair', a: WC.a, b: WC.b, spp: 48, cam: t => { const m = M(WC, t), u = ramp(m, WC.h2 - 0.5, WC.h2 + 3.1, ease.sine), x = (D.glm53.x + D.glm54.x) / 2 - 0.02 - 0.1 * u;
      // (the lens stands straight in front of the small one: the candidate of the next row then stands exactly behind it, and not as a second head at its shoulder)
      return { pos: [D.glm53.x + 0.04 - 0.08 * u, 1.2, HZ - 2.75], look: [x, 1.36, HZ + 0.5], focal: 40, fstop: 3.2, focusOn: [x, 1.5, HZ + 0.5], sway: 0.003 }; } },
  // The tone has gone. From just over the heads of the last rows on the moon's side, on a long lens: 448 helmets in their ranks under the board, and across
  // the whole board the order. The hall sits: the helmets sink row by row from the board towards the lens, and the lamps come up between them.
  // v11 next hall4r3: h2_up (NEW, offered for the first second of the sitting): THE ROOM AS ARCHITECTURE THAT POINTS AT THE EYE. On the hall's axis in the first cross
  // aisle, at the height of a seated head, an 18 mm lens tilted 17 degrees up: the twelve portals stand one inside the other round the board, the vault and its
  // spine over them, the hall on its feet at both sides. A slow push of a metre. (Window X.hall_up: the same second of the hall clock as hall_sit's first.)
  ...(X.hall_up ? [{ name: 'h2_up', a: X.hall_up.a, b: X.hall_up.b, spp: 40, cam: t => { const u = (t - X.hall_up.a) / (X.hall_up.b - X.hall_up.a);
      return { pos: [0, 1.15, -19.9 - 0.9 * u], look: [0, 9.9 + 0.5 * u, -50.5], focal: 18, fstop: 8, focusOn: [0, 8.5, -80], sway: 0.004 }; } }] : []),
  { name: 'h2_sit_high', a: S1.a + (H2_WATCH ? 2 : 0) /* v11 next hall4r9: (h2_watch takes the first second of it that is in the cut: page 2241 to 2242) */, b: S1.b, spp: 40, cam: t => sitHigh(M(S1, t)) },
  // v11 next hall4r8: h2_watch (OFFERED: H2_WATCH; no length changes): WHO IS UP THERE, ONCE, CLOSE: THE LAST SECOND OF THE SITTING FROM THE EAST GALLERY. From a metre
  // behind the rail, looking along it, 28 mm: black units one behind the other at the rail on the left, and below on the right the hall going down into its
  // seats, the candidates' row among them. (The watchers are the film's black unit now: film.js, the crowd's part.)
  ...(H2_WATCH ? [{ name: 'h2_watch', a: S1.a + 1, b: S1.a + 2, spp: 48, cam: t => { const u = t - (S1.a + 1);
      return { pos: [12.7, 8.5, -29.0 - 0.3 * u], look: [13.75, 6.0, -59], focal: 20, fstop: 5.6, focusOn: [13.8, 8.2, -32.0], sway: 0.003 }; } }] : []),      // v11 next hall4r10: WITH THE BOARD IN THE PICTURE: from outside the rail, looking along it to the board: the three at the right, the Eye and its word at the left, the hall below (it was from behind them, the board out of frame)
       // v11 next hall4r9: three at the rail of one bay, one behind the other; a second earlier, while the hall is going down
  // Its name on its desk (the stencil on the desk's front), and the candidate that has just sat down behind it. From in front of its desk, a little to its
  // neighbour's side and a metre up: the name, the back of its terminal, and over them its helmet; its hands come to the desk's edge, and its eyes come up
  // from them to the board. The focus goes from the name to its eyes as they do.
  { name: 'h2_sit_plate', a: S3.a, b: S3.b, spp: 56, focusId: 'glm54', cam: (t, A) => { const m = M(S3, t), u = ramp(m, TN + 2.6, TN + 4.9, ease.sine), pull = ramp(m, TN + 3.2, TN + 3.85), e = A.head('glm54');
      return { pos: [H.x + 0.65 - 0.05 * u, 1.02, HZ - 1.6 + 0.04 * u], look: [H.x - 0.05, 0.93, HZ], focal: 33, fstop: 2.8, focusOn: mix(STENCIL, [e[0], e[1] - 0.05, e[2] - 0.1], pull), sway: 0.002 }; } },
  // BEGIN. The frame the hall sat down in, at rest now: the order still on the board, one dark frame, and the whole board burns white with the word in black,
  // five frames; then the word in white on the dark board. Under it 448 heads go down to their screens.
  { name: 'h2_begin', a: SB.a, b: SB.b, spp: 40, cam: t => sitHigh(M(SB, t)) },
];

/** What each of these shots lifts out of the hall so that no lamp or lit dial sits over, behind or beside a head (the owner's note: nothing that reads as a halo):
 *  rows for film.js HALL_SHOT (hidePendants: lamp numbers, clock: the lit dial's level). Found by projecting the hall's 24 pendants into each shot.
 *  Hiding a pendant takes its fitting out of the picture; its light stays.
 *  `leads: false` (independent review of lab/v11/hall2; it needs the film.js hunk "a shot may lift the four terminals' mains leads out"): the black mains lead of
 *  each of the four terminals hangs down the front of its desk 7 cm inside the stencilled name, and from in front it crossed every one of them. */
export const HALL2_DRESS = {
  // v11 r2 hall: the owner's shot, its lens, floor and light as they were. The left row of pendants runs to the same vanishing point as the two walkers. In the
  // rough cut the owner saw, GLM 5.3 walked 1.3 m nearer the lens and its helmet and shoulder stood in front of those lamps (measured in versions/v11r1: the
  // lamps' centres inside its helmet's outline). Abreast of GLM 5.4 and at its distance (the critic's 2 and 7) it no longer covers them: a lit shade stood
  // between the two helmets for the whole shot, 24 to 47 px (of 1920) from the tall one's at the height of its neck and 65 to 77 px over the small one's.
  // Those four fittings are lifted out, so the two heads have the dark roof behind them as they had; the lamps' light stays.
  walk_low: { hidePendants: [10, 12, 14, 16] },
  // (projected at every frame, lab/v11/fix/hall/tools/measure_hall.js lamps: pendant 1 hung 207 px over GLM 5.4's helmet as it came into the frame)
  // bannerLamp: the amber ring printed on the banner behind GLM 5.4's place stood lit over its helmet, 30 px (of 1920) clear of it, from the moment it reached
  // its place to the cut (and the ring of the banner before that one crossed the helmet as it walked in): with the lamps out the ring is cloth in the dark
  h2_place: { hidePendants: [1], clock: 0, leads: false, bannerLamp: 0 },
  // pendant 0 stood on the top of Kimi's helmet, 2 over it at the frame's edge; the dial was a gold disc beside its head. (r2: with the frame moved a third of
  // a metre towards DeepSeek, 1 and 3 stood 74 and 116 px from its helmet as it steps in, 5 and 4 some 200 px over the two heads: all six are out)
  // bannerLamp: the hooded lamps over the far banners, two small warm bars: with the 30 mm frame one stood 27 px (of 960) over DeepSeek's helmet and one 20 px
  // beside it; at 0.1 both were still two warm ticks, at 0 they are gone and the banners (lit by the hall, not by their lamps, at this distance) are as they were
  h2_four: { hidePendants: [0, 1, 2, 3, 4, 5], clock: 0, leads: false, bannerLamp: 0 },
  // no pendant is left in this shot (0 and 2 stood over GLM 5.4's head, 1 and 3 over the small one's shoulder, 4 and 5 at the top of the frame); the dial between their heads
  // (bannerLamp: one of those bars stood 115 px (of 1920) beside GLM 5.4's helmet)
  h2_pair: { hidePendants: [0, 1, 2, 3, 4, 5], clock: 0, leads: false, bannerLamp: 0 },
  // 2 hung 53 px (of 1920) over the top of the seated helmet and 4 over it at the frame's top edge; 0 stood 43 px beside the helmet's top; the lit dial was a
  // gold disc beside the head. 1 and 3 stay, far left. bannerLamp (as film.js look_close): a lit ring stood 39 px beside the visor and the bar of its lamp
  // 64 px beside the top of the helmet; at 0.12 neither can be found and the hall keeps a trace of its banners.
  h2_sit_plate: { hidePendants: [0, 2, 4], clock: 0, leads: false, bannerLamp: 0.12 },
};
/** Lighting rows for src/film/lighting.js SHOTS (multipliers on its LIGHT, as its own rows are). `top`: the cold light from high over the board end: with the hall
 *  on its feet it is what draws heads and shoulders out of the dark. */
export const HALL2_LIGHT = {
  // v11 r2 hall: the door, with the four in it (this row takes the place of lighting.js's own `door`: the same, and a `kick`). The two at the back of the queue
  // stand under the lamp in the door's reveal and were white; GLM 5.4 and GLM 5.3, in front of it, were two dark figures beside two bright ones, and the eye
  // went to the wrong pair. A cold lamp from the hall's side, five metres in front of them at head height (the board's light, as it were), on all four fronts.
  door: { kind: 'hall', ev: -0.3, door: 1.0, lobby: 1.0, lobbyHaze: 0.4, fogAmb: 0.6, crowdScr: 6, rim: 14, rimBack: 2.0, rimSide: 0.6, rimUp: 1.5, rimReach: 1.5,
    kick: 5, kickBack: -5.5, kickSide: 0.4, kickUp: 0.5, kickAim: -0.35, kickAngle: 0.42, kickReach: 7 },
  // (the walkers have to read as white figures at a hundredth of the frame's height, and the four must not stand in a glare: lit by the hard source at the top
  //  of the board (`far`: a rim on every head and shoulder, its streak down the aisle ahead of them) and the moon's shafts in the haze, as the film's first wide
  //  was. NOT by `top`, the lamp high over the board's end that the standing wides use: seen from up here its mirror image in the wet aisle lies exactly under
  //  the four as a burnt-out patch (found by switching the groups of lights off one at a time). door, lobby: the lit doorway behind
  //  the lens, held down in the floor's mirror.)
  h2_arrive: { kind: 'hall', moonFog: 1.3 /* v11 eyeswarm integ: (round 3; was 3.0: the window shafts' haze lay over the board as a pale veil and the Eye was pale on pale, the owner's FAINT: light's proof lab/v11/eye/light/r3b/s_haze.jpg) */, top: 0, far: 4.5, ev: 0.85, lamps: 2.0, door: 0.3, lobby: 0.55 },
  h2_up: { kind: 'hall', moonFog: 1.3 /* director: as h2_arrive (eyeswarm) */, top: 3, far: 4.5, ev: 0.6, lamps: 2.0, rim: 7, rimAt: [-1.97, 1.59, -22.8], rimBack: 1.1, rimSide: -1.0, rimUp: 0.75, rimAim: 0, rimAngle: 0.55, rimReach: 0.7, rimHaze: 0, tap: 7, tapAt: [1.95, 1.6, -22.83], tapBack: 1.1, tapSide: 1.0, tapUp: 0.75, tapAngle: 0.55, tapReach: 0.7 /* v11 crowd6: (the two standing units nearest the lens, row 9's aisle seats, rimmed as the candidates are) */, autoFill: 0.35 /* v11 crowd4: (low key: top 3 for 0, a quarter of the fill: as lighting.js g6_third) */ },      // v11 next hall4r3:
  // (the hero's first frame at its desk: lit as the two-shots that follow are, the board on its front, its own lamp and its friends' held down so that the
  //  shells stay white: lit by the desk lamps alone a white leg is the colour of skin, as the critic saw in the old shot)
  //  (rim, used here as a key that goes with its head: in the aisle it is outside the row's light, and for its first half second in the frame it was a BLACK
  //  figure, which in this film is an overseer. A cold lamp from the lens's side, a little to the board's side of it and above its head.)
  h2_place: { kind: 'hall', ev: 0.55, moonFog: 1.6, top: 5, far: 3, autoFill: 1, /* v11 next hall4r10: (review26 N21: it was a near-black hall with orange lamps between two wides of a bright blue vault: ev 0.3 and none of the wides' cold light. Lifted, with the board's cold sources the wides have: tried as ?k row variants, sheets/var_light_1.jpg column B) */ crowdScr: 3, tele: 1.6, row: 90, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15, moonEl: 23, heroLamp: 0.5, otherLamps: 0.4, lamps: 1.0, door: 0.22, lobby: 0.15,      // v11 owner21 fixa: (door: h2_pair's level; lobby 0.15: the lit lobby door and the lobby lamp's streak on the floor under it came into the right edge of the frame from the shot's 42nd frame and its glare, red-fringed by the film's halation, grew up the edge as a pink smear)
    rim: 6, rimBack: -2.4, rimSide: 0.9, rimUp: 0.7, rimAim: -0.35, rimAngle: 0.55, rimReach: 2.2, rimHaze: 0 },
  // (lamps: the desk lamps of the crowd beside them: at full a white leg under one was the colour of skin at the frame's edge)
  h2_four: { kind: 'hall', ev: 0.3, crowdScr: 3, tele: 1.6, row: 90, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15, moonEl: 23, lamps: 1.1 },
  // (door, lobby: the lit doorway stood as a white rectangle exactly between the two heads)
  // v11 hallfix: visCut: the board's own mirror image in the visors is down to a fifth (lighting.js, androidlook.js uVisCut): a sharp white block the size of an
  //   eye slid over GLM 5.4's visor each time its face came round to the board (at a third it still stood under its eye as a grey patch at 1920 x 1080)
  h2_pair: { kind: 'hall', ev: 0.3, crowdScr: 3, tele: 1.6, row: 90, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15, moonEl: 23, door: 0.22, lobby: 0.5, lamps: 1.1, visCut: 0.8 },
  // v11 owner21 jawcrowd2: (the reviewer of 0 to 75 s: "candidates seen from behind are charcoal to black in the near two thirds of the frame: reads as a hall of black units".
  //   fill: a soft neutral light from the lens's side, high over the door end and to the lens's left, down the hall: the backs of the white shells read pale)
  h2_sit_high: { kind: 'hall', moonFog: 1.05 /* v11 eyeswarm integ: (round 3; was 2.6: the Eye on a dark board the first time the hall meets it) */, top: 8, far: 4, ev: 0.3, lamps: 2.0, fill: 0.3, fillFrom: [-15, 9, 2], fillTo: [3, 0.6, -15], fillAngle: 0.6 /* v11 owner21 fixd: (rev_cut 2: "CROWD AS CLAY: uniform pale grey figures, no shading, under a washed board. Cure: the crowd as in h2_arrive; the fill at half strength, directional not ambient") a quarter of the lux, and from the lens's LEFT, over the side aisle, across the rows: dark grey shells with a lit side over their lit desks, neither clay nor black. It was fill: 1.3 from [-6, 16, 8] to [-2, 0.5, -14], 0.62: from over the lens, flat on every back. Rendered: 1.3 (r2y), 0.65 (look 1), 0.3 (look 2), none (look 2): lab/v11/fix/fixd/strips/l2_sit_high_fill030_vs_065.jpg; 0.65 is the paler one if wanted */ },      // (look 1: 5 lux from [-10, 9, 11] at 0.8 rad washed the whole hall flat and lit the walls and the board's frame; a narrower cone from higher up, on the desks only, a quarter as strong)
  // v11 hallfix: visCut: as h2_pair (here the block lay on its left eye for three frames, in the shot whose point is its eyes coming up; this row drives the
  //   board's light five times as hard as the hall's rows do, so more of its image goes: 0.85)
  h2_sit_plate: { kind: 'face', tele: 5, rim: 8, kick: 5, visCut: 0.85 },
  h2_begin: { kind: 'hall', moonFog: 2.6, top: 8, far: 4, ev: 0.3, lamps: 2.0 },
};
