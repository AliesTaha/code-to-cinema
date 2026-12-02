// expressions.js: what the android's two LED eyes say. A table of expressions (the values a director would otherwise look up one by one), a blend
//   between any two, and the two ways of applying one: straight to a look (look.set) or as the `eye` part of an actor's direction.
//   The eyes themselves are drawn by src/char/androidlook.js; this file is plain numbers, with no state and no randomness.
//
//   import { EXPRESSIONS, mixExpression, toLook, toDirection, readingScan } from '/src/char/expressions.js';
//   look.set(toLook(EXPRESSIONS.sly));                                              // a look on its own (a lab page, a still)
//   d.eye = { ...d.eye, ...toDirection(mixExpression('neutral', 'shock', u)) };     // inside src/film/direction.js: actor.js passes eye.extra to look.set
//
// An expression: { open, squint, roundness, lid: [down, tilt], brightness, flicker, look: [x, y] (added to the aim), still (0..1 no small saccades), noBlink,
//                  smile, smirk, puzzle, shock, distress, tear, resolve }   the last seven are the look's expression channels (eyeSmile ... eyeResolve), 0 at rest:
//   smile     0..1   the lower lid rises in an arc: the eye becomes an upward crescent (pleased, sly, happy)
//   smirk    -1..1   asymmetry of the smile: + its left eye smiles more, its right less (it scales `smile`; 0.3 turns a smile into a sly one)
//   puzzle   -1..1   the two eyes differ: + its left eye narrows under a lowered lid and sits lower, its right opens rounder and sits higher; - the other way
//   shock     0..1   the lit field falls back to a pale ring round the outline and a small white-hot core burns in the middle (it leads the gaze like a pupil)
//   distress  0..1   a tremble of the eyes (a pure function of time, about 10 Hz, a third of an emitter) and light welling along the lower rim
//   tear      0..1   one drop of light leaves its left eye and runs down a column of the matrix (every 3.4 s). Off in every preset: see the README
//   resolve   0..1   level lids above and below: a steady band
const Z = { open: 1, squint: 0.04, roundness: 1, lid: [0, 0], brightness: 1, flicker: 0, look: [0, 0], still: 0, smile: 0, smirk: 0, puzzle: 0, shock: 0, distress: 0, tear: 0, resolve: 0 };
export const EXPRESSIONS = {
  neutral:  { ...Z },
  reading:  { ...Z, open: 0.92, squint: 0.08, lid: [0.20, 0], look: [0, -0.08], still: 0.3 },                                              // the upper lid a little down, steady on the line
  sly:      { ...Z, open: 0.88, squint: 0.22, lid: [0.04, 0.5], brightness: 1.1, look: [0.2, -0.04], still: 0.5, smile: 0.85, smirk: 0.3 },      // "this is easy": crescents, one more than the other, a glance aside
  happy:    { ...Z, open: 1.0, squint: 0.06, lid: [0, -0.3], brightness: 1.15, still: 0.3, smile: 1 },                                     // both domes full, their outer ends a little down (level as the film's face shots see them, from above a bowed head)
  puzzled:  { ...Z, open: 0.93, squint: 0.15, lid: [0.1, -0.1], look: [-0.1, 0.1], still: 0.5, puzzle: 1 },                                 // one lid down, one eye round
  shock:    { ...Z, open: 1.32, squint: 0, brightness: 1.14, still: 1, noBlink: true, shock: 1 },                                           // wide, a ring and a hot core
  distress: { ...Z, open: 0.84, squint: 0.2, lid: [0.3, -0.5], brightness: 0.95, flicker: 0.12, look: [0, -0.1], still: 0.5, distress: 1 },      // lids down and out, trembling, wet below
  resolve:  { ...Z, open: 0.96, squint: 0.08, lid: [0.04, 0], brightness: 1.3, still: 1, resolve: 1 },                                       // level, steady, bright
};
const CH = ['smile', 'smirk', 'puzzle', 'shock', 'distress', 'tear', 'resolve'], NAME = c => 'eye' + c[0].toUpperCase() + c.slice(1);
const get = e => (typeof e === 'string' ? EXPRESSIONS[e] : e) || Z, lerp = (a, b, u) => a + (b - a) * u;
/** Blend two expressions (names or objects): every number goes straight from one to the other, so any path between any two is continuous. */
export function mixExpression(a, b, u) { const A = { ...Z, ...get(a) }, B = { ...Z, ...get(b) }, o = {}; u = Math.min(1, Math.max(0, u));
  for (const k in Z) o[k] = Array.isArray(Z[k]) ? [lerp(A[k][0], B[k][0], u), lerp(A[k][1], B[k][1], u)] : lerp(A[k], B[k], u);
  o.noBlink = u < 0.5 ? !!A.noBlink : !!B.noBlink; return o; }
/** The seven channels of an expression as look.set names: { eyeSmile, eyeSmirk, eyePuzzle, eyeShock, eyeDistress, eyeTear, eyeResolve }. */
export function channels(e) { const E = { ...Z, ...get(e) }, o = {}; for (const c of CH) o[NAME(c)] = E[c]; return o; }
/** Everything for look.set (a look used without an Actor). aim: [x, y] where the eyes point (eyeLook units), blink: 1 open .. 0 closed. */
export function toLook(e, aim = [0, 0], blink = 1) { const E = { ...Z, ...get(e) };
  return { eyeOpen: E.open * (0.12 + 0.88 * blink), squint: E.squint, roundness: E.roundness, eyeLid: E.lid, brightness: E.brightness, flicker: E.flicker,
    eyeLook: [Math.max(-1, Math.min(1, aim[0] + E.look[0])), Math.max(-1, Math.min(1, aim[1] + E.look[1] - 0.1 * (1 - blink)))], ...channels(E) }; }
/** The `eye` part of a direction for src/char/actor.js: its own fields, and the channels in eye.extra (which the actor hands to look.set). */
export function toDirection(e) { const E = { ...Z, ...get(e) };
  return { open: E.open, squint: E.squint, roundness: E.roundness, lid: E.lid, brightness: E.brightness, flicker: E.flicker, look: E.look, still: E.still, noBlink: !!E.noBlink, extra: channels(E) }; }
/** Eyes that read: where the gaze is on a page of text, as a pure function of time. Returns { x: -1..1 along the line, line: lines read so far (use it as visorScroll) }.
 *  lps = lines a second; each line is swept left to right in three or four fixations, then the eyes fly back. */
export function readingScan(t, lps = 2.35, seed = 0) { const l = Math.max(0, t * lps), i = Math.floor(l), f = l - i, n = 3 + ((i * 7 + seed) % 2), k = Math.min(n - 1, Math.floor(f * 1.12 * n)), into = Math.min(1, (f * 1.12 * n - k) / 0.22);
  const at = j => -1 + 2 * (j + 0.5) / n, s = into * into * (3 - 2 * into), x = f * 1.12 >= 1 ? at(n - 1) + (at(0) - at(n - 1)) * Math.min(1, (f * 1.12 - 1) / 0.12 * 1.0) : (k === 0 ? at(0) : at(k - 1) + (at(k) - at(k - 1)) * s);
  return { x, line: l }; }
