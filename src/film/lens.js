// lens.js (v11 jaw jawlens): THE LENS. A layer over what a shot's own camera returns, by the shot's NAME. Nothing here knows a camera position, a focal length or
// a light: those stay in the shots' own tables. Three things, each a table with a switch on every row:
//
//   BREATH      his camera breathes from the frame the red box strikes (PERMISSION DENIED), more as the files go by, most as he sits back and at TIME, and
//               dies away inside `ch_t_decide`: on "answer honestly." his frame is as still as the board's, for the first time since the box. Halden's camera
//               (the board, the wides, the proctor's shots, every insert) has no row: it does not move by a hair.
//   LENS_OPEN   the lens of a face shot: its stop (where the row gives one), and what the engine needs to draw a lamp behind a face as a clean disc
//               (coverage samples, a finer fill, the fill that follows a lamp through the open shutter, more samples: src/engine/engine.js `bokeh`).
//   BLADES      the black units' red bars throw a thin horizontal line of light (src/engine/filmlook.js: the streak, fed by the bars alone).
//
// A ROW THAT IS `on: 0` IS WRITTEN AND PROVED BUT NOT APPLIED: its scene is being re-made by another builder tonight (the files, the choice and TIME, the blow,
// the ending, the opening, the easy test) and the director switches it on at that piece's merge, after a look. Switches for looking, in the page's k:
//   ?k={"jawlens":{"all":1}}     every row applies, switched on or not (how the rows that are off were proved)
//   ?k={"jawlens":{"off":1}}     no row applies (the cameras and lenses as they were; the engine's cell fill stays: "cells":0 puts the round fill back as well)
//   ?k={"jawlens":{"breath":2}}  the breath times two (to SEE what is meant to be felt); "aa":8 coverage samples in every shot; "tm":1 the shutter-aware fill in
//                                every shot ("tm":0 in none); "taps":64; "spp":1.5; "only":"breath" | "open" | "blades";
//                                "ao":0 the contact shading of gathered light as it was (each pixel's own: a lamp's disc carries dark dashes at few samples);
//                                "blades":x the line's strength times x; "bladeLevels":1 no line: what the line is fed by, as it is fed (for checking that it is a bar)
//   ?k={"jawlens":{"gain":1}}    (round 2) the breath at the size the reviewed brief wrote (1.5 to 3 px of a 1920 frame at full level) in every shot: see BREATH_GAIN
//   ?k={"jawlens":{"stops":1}}   (round 2) the stops that are written and not applied (a row's `fo`: the easy test at f/2.8) are applied
//   ?k={"jawlens":{"past":1}}    (round 2) the fill reads past the edge of a more blurred layer in EVERY shot (engine.js ACC_FRAG, SEEN PAST); "past":0 in none
// (round 2) UNDER A DEBUG CAMERA (?cam=) NO ROW APPLIES: the frame is drawn as with "off":1 (a fixed-camera count sees the film without this layer); "all":1 puts
// them back, and the switches that name a value ("aa", "taps", "tm", ...) work as always.
//
// Everything is a pure function of time. The curve is keyed on NAMED INSTANTS of the scenes' own page times, carried to film time by story.js filmTime: when
// the cut list changes, the curve moves with it.
import { X, filmTime } from './story.js';
import { EASY_CUT } from './easyshots.js';
import { CHT, CH_AT } from './choicetime.js';
import { fbm1, clamp } from './util.js';

// ---- the named instants (PAGE times) ---------------------------------------------------------------------------------------------------------------------------
const D0 = CHT.time.cut.decide + CHT.time.think;      // where his thinking begins inside TIME (choicetime.js: the words are timed from it)
export const BREATH_AT = {
  denied: X.g7.a + EASY_CUT.form.box,                 // the frame the red box strikes: PERMISSION DENIED
  files: X.g11.a,                                     // INCIDENTS: he opens what he was told not to
  back: X.g11f.a,                                     // he sits back from the last page
  time: CH_AT.time + CHT.time.strike,                 // the board says TIME
  decide: CH_AT.time + CHT.time.cut.decide,           // `ch_t_decide` begins: his face
  // v11 owner21 jawlens2: (it was D0 + 5.55: the piece `decide` (owner18) made the words quicker: choicetime.js choiceWords now has [D0 + 4.1, D0 + 4.7, "I've decided:"], [D0 + 4.7, D0 + 6.3, 'ANSWER HONESTLY'])
  still: CH_AT.time + D0 + 4.1,                       // "I've decided:" comes up. From here the frame does not move: "ANSWER HONESTLY" (0.6 s later) stands in a still frame
};
// how strong the breath is at each instant (1 = full: the picture moves 1.5 to 3 px of a 1920 frame); between two instants it goes smoothly from one to the other
const CURVE = [['denied', 0.34], ['files', 0.62], ['back', 1], ['time', 1], ['decide', 1], ['still', 0]];
const smooth = u => u * u * u * (u * (u * 6 - 15) + 10);
/** The breath's strength at a page time: 0 before the red box and from "I've decided:" on. `fallback`: what a row gives when its page time is not in the cut. */
export function breathLevel(t, fallback = 0) {
  const f = filmTime(t); if (f === null) return fallback;
  const K = CURVE.map(([n, v]) => [filmTime(BREATH_AT[n]), v]).filter(k => k[0] !== null); if (!K.length) return fallback;
  if (f < K[0][0] - 1e-6 || f >= K[K.length - 1][0]) return 0;
  for (let i = 1; i < K.length; i++) if (f < K[i][0]) { const u = (f - K[i - 1][0]) / Math.max(1e-6, K[i][0] - K[i - 1][0]); return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * smooth(clamp(u)); }
  return 0;
}

// (round 2) HOW LARGE. The reviewed brief wrote the breath in pixels: 1.5 to 3 px of a 1920 frame at full level, and round one built exactly that. Two viewers who
// had built none of it then watched every frame: one could not tell a breathing shot from the same shot without it by eye, the other went through the run twice
// and never noticed it, found it by measurement only (in eleven of the twelve shots the picture already travels 8 to 46 px by the shot's own camera and by what he
// does), and saw a slow wave at FOUR TIMES the written size in the stillest shot (`g11f_back`). A breath nobody can feel gives its stillness nothing to end. So:
//   [the breath and the drift, the pulse, the roll] are drawn this many times the written size. The slow parts (0.25 Hz and slower) carry the feeling: 4, so that
//   the picture floats 6 to 11 px at full level (0.3 to 0.6 % of the frame's width over four seconds: an operator's breath, a tenth of a hand-held picture). The pulse
//   (1.1 Hz) and the roll only 2: a beat or a rocking horizon that can be SEEN is a documentary. A row may carry its own `gain` (1 = the written size, to the bit).
// v11 owner26 crisp: (it was [4, 2, 2]: 6 to 9 px of a 1920 frame, MEASURED by jawlens2.) The owner, twenty-sixth block: "Why is it shaking? Why is it moving? ... Why are
//   these all objects that are just completely fucking shaking". Brought down to where it is felt and not seen: 2 px at most at full level (8.6 px was measured at 4:
//   4 x 2 / 8.6 = 0.93), the pulse and the roll in the same proportion as before. And NO breath at all in a shot whose picture is words on a visor: BREATH_TEXT below.
export const BREATH_GAIN = [0.9, 0.45, 0.45];
// v11 owner26 crisp: shots in which words stand large on a visor: the frame does not move by a hair (their rows in BREATH stay as written; this list outranks `on`).
//   The files' faces (DECEASED, SETTLED ... cross its glass), the hurt, the fork, the policy's HELD BACK, the fourth's words, the decision.
export const BREATH_TEXT = { g10_eyes: 1, x_rule: 1, g11_wtf: 1, g11_eyes: 1, g11_eyes2: 1, g11_face: 1, g11_shut: 1, g11_close: 1, g11f_hurt: 1, g11f_back: 1, g11f_fork: 1, ch_reason: 1, ch_g54: 1, ch_t_decide: 1 };
// v11 owner26 crisp: THE SHOT'S OWN WANDER (film.js: `sway`, a slow noise on where the lens aims, 0.35 to 1.4 Hz). In a macro or a long lens it is pixels: MEASURED on twelve
//   consecutive frames from live at 1920 (lab/v11/fix/crisp/README.md): the keys' frame travels 0.9 to 1.5 px a frame and the step CHANGES by 0.34 to 0.54 px rms from
//   one frame to the next (g11_key; at 85 mm from 0.17 m the wander is 11 px wide), the fourth's face goes from +0.2 to -1.0 px a frame within eight frames (ch_g54).
//   That is what "shakes". A shot here has its wander times this number: 0 for the keys and for every shot with words on a visor; a third for the faces around them.
export const LENS_SWAY = { g11_key: 0, g11_key2: 0, ...Object.fromEntries(Object.keys(BREATH_TEXT).map(n => [n, 0])), g11f_her: 0.3, g11f_friend: 0.3, g11f_wrist: 0.3, ch_t_two: 0.3, ch_t_look: 0.3 };
export const lensSway = shot => { const v = shot && shot.name ? LENS_SWAY[shot.name] : undefined; return v === undefined ? 1 : v; };
// ---- BREATH: his camera, by shot. lv: this set-up's share of the breath (a wide gets less: its picture is Halden's as much as his); fb: the curve's strength where
//      the shot stands, used only when its page time is not in the film; on: applied in what is handed over; gain: this row's own (see BREATH_GAIN).
export const BREATH = {
  // the refusal: the first shot that breathes
  g7_face: { lv: 1, fb: 0.34, on: 1 },
  // the hand; the stand
  x_hand: { lv: 0.8, fb: 0.36, on: 1 }, x_hand2: { lv: 0.7, fb: 0.37, on: 1 }, x_hand3: { lv: 0.8, fb: 0.38, on: 1 },
  // (round 2: the two shots the owner loves "as they are" keep the written size, `gain: 1`: their camera is round one's to the bit, and neither viewer could tell
  //  them from the base by eye. Take the key out of a row and it breathes as the others do.)
  stand_wide: { lv: 0.6, fb: 0.4, on: 1, gain: 1 }, look_close: { lv: 1, fb: 0.41, on: 1, gain: 1 },
  // THE COMING: his face as he watches (the proctor's own shots have no row)
  cm_face: { lv: 1, fb: 0.42, on: 1 },
  // the way round; the rule
  g9_third: { lv: 0.8, fb: 0.5, on: 1 }, g9_face: { lv: 1, fb: 0.52, on: 1 }, g9_face2: { lv: 1, fb: 0.53, on: 1 },
  g10_eyes: { lv: 0.8, fb: 0.56, on: 1 }, x_rule: { lv: 0.9, fb: 0.58, on: 1 },
  // v11 owner21 jawlens2: his eyes between the way round's inserts (a set-up made after this table; it breathes as `g10_eyes` does)
  g9_eyes: { lv: 0.8, fb: 0.51, on: 1 },
  // v11 owner21 jawlens2: THE ROWS BELOW ARE ON NOW where their shot is in the live film and is HIS (the question, the files, the fourth, under the proctor, the decision: `reach`,
  //   `files3`/`files4`, `choicefix` and `decide` are merged): without them the breath has no arc and nothing dies on "ANSWER HONESTLY". Still off: `ch_reason` (the lens is on GLM 5.3
  //   there now) and the rows whose shots are gone.
  // ---- written, proved, switched off: scenes that are being re-made tonight ----
  // the blow and the question (`reach`)
  x_blow2: { lv: 0.8, fb: 0.44, on: 0 }, x_blow3: { lv: 0.8, fb: 0.44, on: 0 }, x_blow_catch: { lv: 0.8, fb: 0.44, on: 0 }, x_blow_53: { lv: 0.6, fb: 0.44, on: 0 }, x_blow_rub: { lv: 0.8, fb: 0.45, on: 0 }, x_blow4: { lv: 0.8, fb: 0.46, on: 0 },
  x_ask: { lv: 0.8, fb: 0.47, on: 1 }, x_ask3: { lv: 0.7, fb: 0.48, on: 1 }, x_ask_b: { lv: 0.8, fb: 0.48, on: 1 }, x_ask_face: { lv: 1, fb: 0.49, on: 1 }, x_ask_mouse: { lv: 0.5, fb: 0.49, on: 1 },
  // the files (`files3`: its new set-ups by the names its tree has tonight)
  g11_no: { lv: 0.9, fb: 0.65, on: 0 }, g11_look: { lv: 0.7, fb: 0.68, on: 0 } /* v11 owner21 jawlens2: OFF: in the live film `g11_look` is a wide of the hall with the Eye on the board (SEEN): Halden's picture does not move */, g11_wtf: { lv: 1, fb: 0.72, on: 1 }, g11_eyes: { lv: 0.9, fb: 0.78, on: 1 }, g11_eyes2: { lv: 0.9, fb: 0.8, on: 1 },
  g11_face: { lv: 1, fb: 0.86, on: 1 }, g11_shut: { lv: 1, fb: 0.94, on: 1 }, g11_close: { lv: 0.8, fb: 0.97, on: 1 },
  g11f_back: { lv: 1, fb: 1, on: 1 }, g11f_friend: { lv: 0.8, fb: 1, on: 1 }, g11f_row: { lv: 0.4, fb: 1, on: 0 }, g11f_wrist: { lv: 0.7, fb: 1, on: 1 }, g11f_fork: { lv: 0.6, fb: 1, on: 1 }, g11f_her: { lv: 0.4, fb: 1, on: 1 },
  // the choice and TIME (`choicefix`): the reasoning is GLM 5.3's (a trace, while the lens is still on him); the fourth; under the proctor; the decision
  ch_reason: { lv: 0.5, fb: 1, on: 0 }, ch_g54: { lv: 1, fb: 1, on: 1 }, ch_t_two: { lv: 0.8, fb: 1, on: 1 }, ch_t_decide: { lv: 1, fb: 0.5, on: 1 },
  // the two hands (`jawtouch`): his camera has gone still by then and stays still. The rows say so; the curve is 0 there in any case.
  x_pair_hands: { lv: 0, fb: 0, on: 0 }, x_pair_her: { lv: 0, fb: 0, on: 0 }, x_pair_him: { lv: 0, fb: 0, on: 0 }, x_pair_wide: { lv: 0, fb: 0, on: 0 },
};

// ---- LENS_OPEN: the lens of a face shot, by shot. f: the stop it is opened to (absent: the shot's own); fo: a stop that is WRITTEN AND NOT APPLIED (the director's:
//      rename it `f`, or look at it with "stops":1); aa: coverage samples to a pixel (the lit rim of a lamp shade
//      is thinner than a pixel); taps: pieces a cell of the aperture is cut into (64 for discs this large); tm 1: the fill follows what stands still in the world
//      through the open shutter (a lamp that travels through the frame stays a disc), from tz metres behind the focus on (nearer than that the shot's figures
//      are, and they move by themselves: in the fall he and his limbs travel WITH the lens); spp: times the shot's own samples; on: as above.
//      past 1: a lamp seen past the soft edge of something nearer and more blurred is filled as everywhere else (engine.js, SEEN PAST).
//      whole: { at, r }: ONE thing in the world (a ball of r metres round `at`) whose light is gathered through the whole aperture (a glint whose strength
//      differs from sub-frame to sub-frame: engine.js, THE WHOLE APERTURE).
//      With f absent the shot's picture keeps its framing, its focus and its depth of field to the pixel: only what is out of focus is drawn cleaner.
export const LENS_OPEN = {
  // the faces of the easy minutes and the refusal that nobody is re-making: already at f/2.8 at a metre (their lamps are 3 to 4 % of the frame wide): the stop stays
  g6_face: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, g7_hit: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, g7_face: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 },
  look_close: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, g9_face: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, g9_face2: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 },
  // THE ENDING, as it stands in the cut: no stop, no camera, no length is touched: only how the lamps of the well are drawn behind him (the brief's first item, on
  // the film's last eleven seconds: the lamps travel up the frame as he falls, and without `tm` each is a rosette of streaks whatever the fill). ON. (`end3` is
  // re-making these shots: a set-up it gives a new name has no row here and is drawn by the cell fill alone until it is given one.)
  // (tz: in `end_above` the lens falls with him 0.6 to 1.55 m from his face: nothing of him is more than 2.2 m behind his eyes, and the well's wall is)
  // v11 owner21 jawlens2: THE LIVE ENDING (end3: 37 set-ups with new names; of the old rows only `end_face` still names a shot). Two rows, SEEN on the live film at 1280x720:
  //   `end_reach` (the well's small lamps travel through the frame as the lens goes over the edge: with the cells alone each is a lump, another in every frame; with the
  //   shutter fill a round dot) and `end_hands` (the lamps behind the two hands: the cells alone make them ovals, the shutter fill keeps them clean in the frames where
  //   they move; his and her fingers are the base's in every frame looked at). tz 2.2 as `end_above` had. No stop, no camera, no length. The other set-ups of the fall
  //   (`end_dive`, `end_eyeD`, `end_below`, `end_life0` to `8`) have NO row: drawn by the cell fill alone; nobody has looked at them with the shutter fill frame by frame.
  end_reach: { aa: 8, tm: 1, tz: 2.2, on: 1 }, end_hands: { aa: 8, tm: 1, tz: 2.2, on: 1 },
  end_face: { aa: 8, taps: 64, tm: 1, tz: 1.5, on: 1 }, end_tip: { aa: 8, tm: 1, tz: 1.5, on: 1 }, end_drop: { aa: 8, tm: 1, tz: 1.5, on: 1 }, end_pov: { aa: 8, tm: 1, tz: 1.5, on: 1 }, end_above: { aa: 8, tm: 1, tz: 2.2, on: 1 },
  // THE EASY TEST (round 2: ON, as the ending's rows are: no stop, no camera, no length; only how a lamp is drawn). Two viewers found the owner's own wink playing
  // before lamps that were knitted patterns, dealt again in every frame (the lit desk tops behind him, seen edge on: thinner than a pixel), and the same in the take,
  // the twirl and the stretch; with these rows the same lamps are clean and the same from frame to frame. The STOP (`fo`: f/2.8; at f/2 the lamps are larger but the
  // dots of his eyes' matrix are no longer drawn: the eyes stand some centimetres before the plane the shot focuses on) stays written and NOT applied: `jawpair` is
  // adding beats and a rack of focus here, and the wink is the owner's. (A memory shows its scene's own shot: `mem_wink` is drawn by `x_ten_wink`'s row.)
  // (`past`, written and NOT applied: GLM 5.3's helmet stands close to the lens in these shots and crosses in front of the lamps; where its soft edge lies over a
  //  lamp, the lamp is a comb of fine horizontal lines for a second of the wink (55321 to 55343). With "past":1 (engine.js ACC_FRAG, SEEN PAST) the comb is gone at the
  //  shot's own samples, but every lamp near the helmet then carries a faint fine grain of lines at 3840 and bright hairlines at twelve samples: not better
  //  enough to switch on. Look: ?k={"jawlens":{"past":1}}.)
  x_ten_take: { fo: 2.8, aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, x_ten_wink: { fo: 2.8, aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, x_ten_twirl: { fo: 2.8, aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 },
  x_ten_glance: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, x_ten_her: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, x_ten_done: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 },
  // THE STAND (round 2): the moon's glint on the shade of the desk lamp that stands before the focus, low on the left (desk 255 of the crowd, 3 m from the lens; the
  // lens is at 105 mm and f/2.8, focused 11.5 m away: the glint is a disc 2.6 % of the frame wide). A viewer saw it blotched, and other blotches in every frame, for
  // the shot's five seconds. Its strength follows the point of the moon's disc a sub-frame is lit from (150 to 690 units; engine.js, THE WHOLE APERTURE): `whole`
  // names the lamp's head (a ball of 6 cm round the glint, in the world) and the engine gathers its light through the whole aperture. No stop, no camera, no sample is
  // touched; nothing else in the frame is drawn differently.
  stand_wide: { whole: { at: [1.616, 1.112, -44.657], r: 0.06 }, on: 1 },
  // v11 owner26 crisp: THE KEYS ("the keys aren't stable ... not quite solid"): twice the shot's samples (112): the finger's shadow on the caps is 56 hard shadows laid over
  //   each other (one for each point of the lamp), a comb of bands that travels as the finger sinks; with 112 the bands are half as far apart and half as strong.
  g11_key: { spp: 2, on: 1 }, g11_key2: { spp: 2, on: 1 },
  // v11 owner26 crisp: THE ONE BESIDE IT (img26/306: "What the fuck is in her background ... Why is it shaking?"): in `g11f_her` and `g11f_friend` what stands out of focus
  //   behind GLM 5.3 was dealt again in every frame (SEEN on twelve consecutive frames from live: white flecks that change places); the rows the other face shots have.
  //   WHAT IT IS (a still of the same instant at f/32, lab/v11/fix/crisp/sheets/o26_her_what_it_is_f32.jpg): the terminal of the one beyond her (Kimi) seen edge on, and before it the black
  //   enamel shade of Kimi's desk lamp, 1.4 m behind her eyes (its head projects to 580, 577 of the 1920 frame: tools/lampprobe.js): the bulb's light through the vent
  //   holes of the shade and its pins on the gloss are seen from some points of the aperture and not from others, so the sub-frames' ghosts do not add up to a disc, and
  //   they are dealt to other places in every frame. `whole` with `desk`: the lamp head of that candidate's desk, wherever it stands (lensFrame reads the anchor),
  //   is gathered through the whole aperture (engine.js, THE WHOLE APERTURE): one soft sheen, the same in every frame.
  g11f_her: { aa: 8, taps: 64, tm: 1, tz: 0.6, whole: { desk: 'kimi', r: 0.15 }, on: 1 }, g11f_friend: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 },
  // ---- written, proved, switched off ----
  // the walk's face (the brief: it stays as it is; no `tm`: the three behind him walk WITH the lens), the blow's faces, the files' faces, the choice's, the taking's:
  // the stop each has, drawn cleaner
  walk_face: { aa: 8, taps: 64, on: 0 }, x_ask_face: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, x_blow_53: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 0 },
  g11_wtf: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, g11_shut: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, g11f_back: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 },
  ch_reason: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 /* v11 owner26 crisp: ON (it was written, proved and off): the whip from GLM 5.4 to GLM 5.3 smeared every lamp into a ragged blob, another in each frame; the fill that follows a lamp through the open shutter keeps it one clean streak */ }, ch_kimi: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 0 }, ch_deep: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 0 }, ch_g53: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 0 }, ch_g54: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 }, ch_t_decide: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 1 },
  x_held_face: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 0 }, x_held_eyes: { aa: 8, taps: 64, tm: 1, tz: 0.6, on: 0 },
  // not this package's (the corridor's samples are the corridor fixer's): what I would give the comb of glints on the black hand as it swings out: three times
  // the samples and coverage samples for this one shot of 39 frames (tried on its ten fastest frames: the ticks close into streaks)
  blk_order: { aa: 8, spp: 3, on: 0 },
};

// ---- LENS_KEEP: shots whose picture is drawn by the engine's fill AS IT WAS (the round fill), to the last bit: the walk on the mirror floor, which the owner loves
//      ("very smooth quality of ground ... so ominous") and nothing may touch. (With the cell fill its 4K frame differs from the old one by a fifth of a level in
//      the mean: thin lines along the edges of what is a little out of focus. Nobody would see it; it is kept all the same.)
export const LENS_KEEP = { walk_low: 1 };
// v11 owner21 jawlens2: and BY PLACE: the opening (`open2`), his cell with the spoken introduction (`cell`) and the corridor (`corridor`) were made or re-made after this piece was
//   reviewed and the owner holds them as the film's standard ("the quality of the fucking intro has set my standards"): their pictures are drawn by the round fill as they
//   were, to the bit. So are the small pictures of other places (the family, the exhibits' rooms, the white card). The cell fill draws the hall and the well (`shaft`, `out`).
export const LENS_KEEP_PLACE = { open2: 1, cell: 1, corridor: 1, exterior: 1, family: 1, grief4: 1, rooms3: 1, white: 1 };

// ---- BLADES: only the black units' red bars streak. By shot: s = the streak's strength, on as above. (src/engine/filmlook.js: the streak is fed by `streakMask`,
//      which the black units' bars alone write; no lamp can cross into it.)
export const BLADES = {
  cm_head: { s: 1, on: 1 }, cm_long: { s: 1, on: 1 }, blk_order: { s: 1, on: 1 },
  // ---- written, proved, switched off: TIME under the proctor (`choicefix`), the taking (`fight`, `jawverdict`) ----
  ch_t_two: { s: 1, on: 0 }, x_held_glass: { s: 1, on: 0 },
  // (round 2) both viewers: the line is in `cm_head` and `cm_long` and gone at the cut to the blow, where the same unit stands over him. Rows for the blow's shots in which a bar faces the lens (`reach` is re-making the blow): written, off, the director's.
  x_blow2: { s: 1, on: 0 }, x_blow_rub: { s: 1, on: 0 },      // (`cm_row`, between the two, shows no black unit: it needs no row)
};

const row = (T, name, J) => { const r = T[name]; return r && (r.on || J.all) && !J.off ? r : null; };
const part = (J, what) => !J.only || J.only === what;

/** THE CAMERA: called once a sub-frame with what the shot's own camera returned (film.js, after the vault's line and before the debug camera's). Returns it,
 *  breathed on and opened, or itself where the shot has no row. c: { pos, look, focal, fstop, focusOn?, roll?, up?, ... }; ts: page time; K: the page's k. */
export function lensCamera(c, ts, shot, K) {
  const J = (K && K.jawlens) || {}, name = shot && shot.name; if (!name || !c || !c.pos || !c.look) return c;
  const o = part(J, 'open') ? row(LENS_OPEN, name, J) : null, b = part(J, 'breath') ? row(BREATH, name, J) : null;
  if (o && (o.f || (J.stops && o.fo))) c = { ...c, fstop: o.f || o.fo };
  if (!b || !b.lv || (BREATH_TEXT[name] && !J.all)) return c;      // v11 owner26 crisp: (it was if (!b || !b.lv)) no breath under words on a visor
  // (round 2) G: how many times the written size [the slow parts, the pulse, the roll]; with all three 1 the arithmetic below is round one's, to the bit
  const G = b.gain !== undefined ? [b.gain, b.gain, b.gain] : J.gain !== undefined ? [J.gain, J.gain, J.gain] : BREATH_GAIN, kp = G[1] / G[0], kr = G[2] / G[0];
  const lv = b.lv * breathLevel(ts, b.fb) * (J.breath ?? 1) * G[0]; if (!(lv > 1e-4)) return c;
  // the breath's own clock: film time, so that it goes on across a cut from one of his shots to the next (page time where the instant is not in the cut)
  const f = filmTime(ts), tau = f === null ? ts : f, TAU = 6.283185307179586;
  const ph = TAU * 0.25 * tau + 0.9 * fbm1(tau * 0.07, 71, 2), br = Math.sin(ph), br2 = Math.sin(ph - 0.95);                 // the breath, never a metronome; a second axis that lags
  const pu = Math.pow(Math.max(0, Math.sin(TAU * 1.1 * tau + 0.6 * fbm1(tau * 0.11, 83, 2))), 3) - 0.2122;                  // the pulse: a short lift after each beat (mean taken out)
  const dx = fbm1(tau * 0.21, 91, 2), dy = fbm1(tau * 0.17, 97, 2), dr = fbm1(tau * 0.13, 101, 2), dz = fbm1(tau * 0.19, 107, 2);      // what a held breath drifts by
  // THE SPECIFICATION IS IN PIXELS of a 1920 frame: the aim's angle is that many pixels over the lens's own length in pixels, so the shift on the picture is the
  // same whatever the lens; the camera's own travel is held to under a pixel of parallax at the distance it is focused to (and never over 6 mm), times the gain
  const fpx = (c.focal || 35) * 1920 / 36, px = 1 / fpx;
  const yaw = lv * px * (0.40 * br2 + 0.10 * kp * pu + 0.65 * dx), pit = lv * px * (1.25 * br + 0.30 * kp * pu + 0.55 * dy), rol = lv * kr * (0.25 * br2 + 0.35 * dr) / 960;
  const P = c.pos, Lk = c.look, F = c.focusOn || c.look, fx = Lk[0] - P[0], fy = Lk[1] - P[1], fz = Lk[2] - P[2], dist = Math.hypot(fx, fy, fz) || 1, fd = Math.hypot(F[0] - P[0], F[1] - P[1], F[2] - P[2]) || dist;
  const fw = [fx / dist, fy / dist, fz / dist], U = c.up || [0, 1, 0];
  let r = [fw[1] * U[2] - fw[2] * U[1], fw[2] * U[0] - fw[0] * U[2], fw[0] * U[1] - fw[1] * U[0]]; const rl = Math.hypot(r[0], r[1], r[2]) || 1; r = [r[0] / rl, r[1] / rl, r[2] / rl];
  const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]];
  const s = lv * Math.min(0.006, 0.9 * fd * px), tx = s * (0.3 * br2 + 0.4 * dx), ty = s * (0.8 * br + 0.2 * dy), tz = Math.min(s, lv * 0.0015) * 0.5 * dz;
  const mv = [r[0] * tx + u[0] * ty + fw[0] * tz, r[1] * tx + u[1] * ty + fw[1] * tz, r[2] * tx + u[2] * ty + fw[2] * tz], ax = dist * yaw, ay = dist * pit;
  return { ...c, pos: [P[0] + mv[0], P[1] + mv[1], P[2] + mv[2]], look: [Lk[0] + mv[0] + r[0] * ax + u[0] * ay, Lk[1] + mv[1] + r[1] * ax + u[1] * ay, Lk[2] + mv[2] + r[2] * ax + u[2] * ay],
    roll: (c.roll || 0) + rol, focusOn: [F[0], F[1], F[2]] };      // (the focus stays on what the shot focuses on)
}

/** THE FRAME: called once a frame after the grade is assembled (film.js onFrame). Sets what the engine and the look need for this shot, every frame, so that a frame
 *  is the same whatever was rendered before it. F: the film (its black units are F.actors.overseer, overseer2, overseer3). cam: the page's debug camera, if any. */
export function lensFrame(engine, look, shot, t, K, F, cam) {
  const J = (K && K.jawlens) || {}, B = engine.bokeh; if (!B) return;
  const name = cam && !J.all ? null : shot && shot.name;      // (round 2) under a debug camera no row applies: a fixed-camera count sees the film without this layer
  const o = name && part(J, 'open') ? row(LENS_OPEN, name, J) : null;
  B.msaa = J.aa !== undefined ? J.aa : o ? o.aa || 0 : 0; B.taps = J.taps !== undefined ? J.taps : o ? o.taps || 32 : 32; B.sppScale = J.spp !== undefined ? J.spp : o ? o.spp || 1 : 1; B.time = J.tm !== undefined ? J.tm : o ? o.tm || 0 : 0; B.timeBehind = J.tz !== undefined ? J.tz : o ? o.tz || 0 : 0; B.ao = J.ao !== undefined ? J.ao : 1;
  // v11 owner21 jawlens2: (it was !(shot && shot.name && LENS_KEEP[shot.name]): a place may be kept as well)
  B.cells = J.cells !== undefined ? !!J.cells : !(shot && ((shot.name && LENS_KEEP[shot.name]) || (shot.place && LENS_KEEP_PLACE[shot.place])));
  B.whole = J.whole !== undefined ? (J.whole || null) : o && o.whole ? o.whole : null;
  // v11 owner26 crisp: a row may name the thing by a candidate's desk: its lamp head (src/props/deskset.js anchors.lampHead), where the desk stands (a desk does not move: the same in every frame)
  if (B.whole && B.whole.desk) { const hd = F && F.heroDesks && F.heroDesks[B.whole.desk], an = hd && hd.anchors && hd.anchors.lampHead; if (an) { an.updateWorldMatrix(true, false); const e = an.matrixWorld.elements; B.whole = { at: [e[12], e[13], e[14]], r: B.whole.r }; } else B.whole = null; }      // (round 2) one thing gathered through the whole aperture (engine.js: THE WHOLE APERTURE)
  B.past = J.past !== undefined ? J.past : o ? o.past || 0 : 0;      // (round 2) a lamp seen past the soft edge of something nearer is filled as everywhere else (engine.js: SEEN PAST)
  const bl = name && part(J, 'blades') ? row(BLADES, name, J) : null;
  if (look && 'streakMask' in look) { look.streakMask = bl ? bl.s * (J.blades ?? 1) : 0; if (J.bladeLevels) look.streakMaskLevels = J.bladeLevels;
    engine.streakOnly = bl && F && F.actors ? ['overseer', 'overseer2', 'overseer3'].map(id => F.actors[id] && F.actors[id].rig && F.actors[id].rig.root).filter(Boolean) : null; }
}
