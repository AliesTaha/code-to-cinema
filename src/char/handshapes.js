// handshapes.js: v11 jaw, the piece `jawlife` (lab/v11/fix/jawlife/README.md): A SHAPE FOR EACH GESTURE.
// The acting critic, on 3840x2160 stills of the cut r2e: "hands that hold something are excellent (her interlaced clasped hands, the fist with the twirled pen);
// hands that hold nothing are four identical fingers: the raised hand is a board, the asking palms are trays, the hand on the mouse a rake (HAND.flat is a table
// of zeros)". Here: finger tables in the form of assets/characters/pose.js HAND (one row a finger: [knuckle, middle joint, end joint, spread] degrees, curl towards
// the palm, spread towards the thumb side; thumb: [in, down, roll, curl2, curl3]) in which no two fingers are alike: the forefinger straightest, the little finger
// most curled and a little out, the thumb opposed. And the small life of a hand that holds nothing: each finger drifting a few degrees on its own.
// Nothing here knows the film: src/char/manner.js lays these over a direction's own finger fields, and never while a pen, a key or a touch holds the fingers.
//
//   import { SHAPE, fingerLife, addHand, foldHand, drumHand, mouseHand, raiseHand } from './handshapes.js';
//   SHAPE.natural   a hand that hangs or rests            SHAPE.half, SHAPE.stretch   a hand put up: half open on the way, stretched at the top
//   SHAPE.ask       both palms up, "what is going on?": a fan (for the scene `ask`, which is the piece reach's: pass it as that scene's `fingers`)
//   SHAPE.mouse     the hand on the mouse (its forefinger's row is src/props/mouse.js MOUSE_HAND's own, so the wrist that row was solved for stays where it is)
//   fingerLife(t, seed)          -> a table of OFFSETS (degrees): slow, small, each finger its own
//   addHand(table, offsets, k)   -> a new table: table + k * offsets          foldHand(from, to, u) -> from .. to, the little finger first, the forefinger last
//   drumHand(t, seed)            -> offsets: four fingers drummed one after another, little finger first, in short runs with rests between (round 1's: since
//                                   round 2 nothing uses it: Kimi's drum is a score of its own in src/char/manner.js)
//   raiseHand(w, sinking, t, seed, tired), mouseHand(fingers, lift, t, seed, w, hook)        the two gestures as the film's own fields give them (see each)
// Pure functions of their arguments. No table is ever changed in place: every function returns a new one.
import { clamp, lerp, noise1, hash1 } from '../film/util.js';

const FOUR = ['Index', 'Middle', 'Ring', 'Pinky'], ALL = ['Thumb', ...FOUR];
const sm = u => { u = clamp(u); return u * u * (3 - 2 * u); };
export const SHAPE = {
  // hanging beside a thigh, lying in a lap: the cascade of a hand at rest (each finger closes a little more than the one before it), the thumb turned in before the forefinger
  natural: { Thumb: [15, 21, 24, 15, 11], Index: [9, 17, 9, 4.5], Middle: [19, 29, 15, 0.5], Ring: [27, 37, 20, -3.5], Pinky: [35, 43, 24, -10] },
  // a hand on its way up: half open, as it left the desk
  half: { Thumb: [11, 15, 16, 14, 10], Index: [11, 21, 11, 3.5], Middle: [18, 28, 15, 0.5], Ring: [25, 34, 18, -3], Pinky: [31, 39, 21, -8] },
  // ... and at the top: stretched to be seen. The forefinger past straight, the middle finger straight, the ring finger not quite, the little finger still a little
  // bent and well out; the fan opens from the forefinger; the thumb stands away from the palm
  stretch: { Thumb: [-9, 9, 5, 5, 3], Index: [-4, 1.5, 0.5, 6.5], Middle: [-1.5, 3.5, 1.5, 1], Ring: [2.5, 8, 4, -4.5], Pinky: [8, 15, 8, -12.5] },
  // "what is going on?": a palm turned up and offered, the fingers fanned and a little cupped, the thumb out
  ask: { Thumb: [-13, 5, 0, 5, 3], Index: [3, 7, 3, 9.5], Middle: [7, 11, 5, 2.5], Ring: [11, 16, 8, -5], Pinky: [16, 23, 12, -15] },
  // on the mouse (a left hand; src/props/mouse.js handAt solves the wrist for the FOREFINGER's row with its tip on the button: that row is MOUSE_HAND's own, to
  // the last figure, so nothing of the hand's place changes). Each of the other rows was chosen from a sweep of rows measured against the mouse's own shape
  // with the wrist where handAt has it (lab/v11/fix/jawlife/tools/mouse_sweep.js; millimetres of air under the ball of each fingertip):
  //   the middle finger lies on the button beside the forefinger, 2 mm further from it than it lay (0.3 mm over the button);
  //   the ring finger comes off the button's shoulder and lies against the mouse's left flank, half way up it (0.3 mm off it): in MOUSE_HAND it hung in
  //   the air beside the shoulder, 17 mm over the mat and 5 mm clear of the flank;
  //   the little finger, closed further and well out, stands on the mat beside it (0.3 mm over it);
  //   the thumb lies along the right flank, 1.2 mm off it (it stood 3.6 mm off it; rows that bring it nearer put its knuckle into the flank)
  // round 2 (the heart watcher's finding 5: "ring and little finger bend once at the knuckle and go straight down to the mat ... like stilts ... 10 to 15
  //  degrees more at each of the two outer joints so they lie along the flank"): Ring was [35, 43, 21.5, -10] and Pinky [40, 46, 23, -12]. Their two outer joints
  //  are bent 12 and 14 degrees further and the knuckle opened until the ball of the tip stands as near what it lies against as it did: chosen from a sweep of
  //  900 rows a finger measured against the mouse (lab/v11/fix/jawlife/r2/probe/mouse_sweep1.json), then measured on every frame of the nine shots in which
  //  the hand is on the mouse (lab/v11/fix/jawlife/tools/pr.py mouse): the ring finger's ball 0.45 to 0.52 mm off the flank, 16 mm up it; the little
  //  finger's 0.28 to 0.95 mm over the mat, 10 mm further forward than it stood. (The little finger's knuckle is 39.2 and not the sweep's 40: at 40 its ball
  //  was 0.2 mm IN the mat on a few frames: the hand's pitch changes as the mouse travels.)
  mouse: { Thumb: [4, -6, 14, 6, 4.2], Index: [24, 34, 16, 4], Middle: [26, 34, 16, -2], Ring: [25, 55, 36, -10], Pinky: [39.2, 60, 36, -12] },
};

/** Offsets (degrees) that keep a hand which holds nothing alive: every finger drifts on its own slow clock, the middle joint more than the knuckle, the end joint
 *  with the middle one; the thumb a little. About +-3 degrees at a knuckle; nothing faster than a third of a second. */
export function fingerLife(t, seed = 1) { const o = {};
  FOUR.forEach((f, i) => { const s = seed * 17 + i * 5, a = noise1(t * (0.31 + 0.05 * i) + 3.1 * i, s), b = noise1(t * (0.43 - 0.04 * i) + 1.7 * i, s + 1), c = noise1(t * 0.19 + i, s + 2);
    o[f] = [2.6 * a + 1.0 * b, 3.4 * b + 1.2 * a, 1.9 * b, 0.9 * c]; });
  { const s = seed * 17 + 41, a = noise1(t * 0.27, s), b = noise1(t * 0.36 + 2, s + 1); o.Thumb = [2.2 * a, 1.8 * b, 1.5 * a, 1.6 * b, 1.2 * b]; }
  return o; }
/** table + k * offsets (a new table). */
export function addHand(table, off, k = 1) { const o = {}; for (const f of ALL) o[f] = table[f].map((x, i) => x + k * ((off[f] && off[f][i]) || 0)); return o; }
/** A hand that closes (or opens) finger by finger: at u = 0 it is `from`, at 1 `to`; the little finger goes first and the forefinger last, each over a little
 *  more than half of the way; the thumb goes with the middle of it. */
export function foldHand(from, to, u) { const o = {}, ord = { Pinky: 0, Ring: 1, Middle: 2, Index: 3 };
  for (const f of FOUR) { const w = sm((clamp(u) * 1.6 - 0.2 * ord[f])); o[f] = from[f].map((x, i) => lerp(x, to[f][i], w)); }
  { const w = sm(clamp(u) * 1.6 - 0.3); o.Thumb = from.Thumb.map((x, i) => lerp(x, to.Thumb[i], w)); }
  return o; }
/** Four fingers drummed one after another (offsets, degrees): the little finger first and the forefinger last, 0.075 s apart, each tap a finger that lifts at
 *  the knuckle and falls back (a hand that hangs beside a thigh has nothing under its fingers to go into). Two or three runs, then a rest: a run every 0.55 s inside a burst, bursts on a seeded timetable of about 2.6 s of which the first 1.3 are drummed. */
export function drumHand(t, seed = 1) { const o = { Thumb: [0, 0, 0, 0, 0] }, P = 2.6, x = t / P + hash1(seed * 31), k = Math.floor(x), ph = (x - k) * P, on = hash1(k * 59 + seed * 7) < 0.8 ? 1 : 0;
  FOUR.forEach((f, i) => { let a = 0; if (on && ph < 1.45) { const r = (ph - 0.075 * (3 - i)) % 0.55; if (r > 0 && r < 0.2) a = Math.sin(Math.PI * r / 0.2); }
    o[f] = [-11 * a, -5 * a, -2 * a, 0]; });
  return o; }

/** THE HAND PUT UP. w = how far the film's own table for it is from flat towards relaxed (src/film/easy.js handActs: 0.75 as it leaves the desk, 0.25 at the top,
 *  0.95 when it has sunk; read off its forefinger's knuckle, so this follows that module's timing whatever it becomes). sinking: false on the way up and at the
 *  top, true once the arm comes down. Up: half open, the fingers stretch as it arrives. Down: they fold one by one, the little finger first.
 *  tired: 0..1 (see below). */
export function raiseHand(w, sinking, t, seed = 1, tired = 0) {
  const life = fingerLife(t, seed + 3), mix = (A, B, u) => { const o = {}; for (const f of ALL) o[f] = A[f].map((x, i) => lerp(x, B[f][i], u)); return o; };
  // (tired, 0..1: the stretch has gone out of it a little before the arm comes down; the two branches meet where the sink begins)
  if (!sinking) return addHand(mix(mix(SHAPE.half, SHAPE.stretch, sm(clamp((0.75 - w) / 0.5))), SHAPE.half, 0.3 * tired), life, 0.4);
  return addHand(foldHand(mix(SHAPE.stretch, SHAPE.half, 0.3 * tired), SHAPE.natural, clamp((w - 0.25) / 0.7)), life, 0.4); }

// (degrees the forefinger's three joints open for a lift of 1: measured, lab/v11/fix/jawlife/README.md: its tip then stands 3 mm over where it lay)
const LIFT = [1.7, 0.9, 0.3];
/** THE HAND ON THE MOUSE. fingers = the table src/props/mouse.js handAt made (its forefinger carries the click: kept as it is); lift = how far the forefinger is
 *  raised off the button, 0..1 (1 = about three millimetres at its tip: before a click); w = how much of this shape there is (0 = the table as it came).
 *  The three other fingers and the thumb take SHAPE.mouse, with a breath of life in the two that press nothing (the ring and the little finger).
 *  hook (round 2), 0..1: how far the ring and the little finger are DOWN the mouse's far flank. They are only while the hand lies on the mouse: as it sets off
 *  for the keys they let go first and are back in the table as it came before the hand has gone three millimetres, and as it comes they go down in the last
 *  instant. (Without this the hand left sideways with the ring finger still hooked down the flank: its tip went THROUGH the mouse, 10 mm deep on one frame of
 *  g7_copy (p37023) in round 1's shape: measured, lab/v11/fix/jawlife/tools/pr.py mouse; nobody saw it: the hand does 40 to 60 mm a frame there.) */
export function mouseHand(fingers, lift = 0, t = 0, seed = 1, w = 1, hook = 1) {
  const life = fingerLife(t, seed + 9), o = { Index: [fingers.Index[0] - LIFT[0] * lift, fingers.Index[1] - LIFT[1] * lift, fingers.Index[2] - LIFT[2] * lift, fingers.Index[3]] };
  // (the life of the two that hold nothing down only ever LIFTS them a little off what they lie against: it opens the KNUCKLE alone, which carries the tip up
  //  and away, a millimetre or two. Round 1 opened all three joints: with round 2's rows, whose outer joints are bent further, that pushed the little finger's
  //  tip 0.2 mm INTO the mat: measured)
  // (and the two go down in two movements that overlap: OUT first (their spread, over the first half of `hook`), then closed (their three joints, from
  //  three tenths of it on): the tip goes round the mouse's shoulder. All four numbers at one pace took it through the shoulder's edge, 1.5 mm deep on one
  //  frame as the hand landed in x_ask_mouse: measured)
  const out = sm(hook / 0.5), shut = sm((hook - 0.3) / 0.7);
  for (const f of ['Thumb', 'Middle', 'Ring', 'Pinky']) { const down = f === 'Ring' || f === 'Pinky';
    o[f] = fingers[f].map((x, i) => lerp(x, SHAPE.mouse[f][i] - (down && i === 0 ? 0.45 * Math.abs(life[f][0]) : 0), down ? w * (i === 3 ? out : shut) : w)); }
  return o; }
