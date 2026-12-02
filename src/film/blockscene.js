// blockscene.js: the scene in the cell block (src/world/corridor.js), 16.5 s, four set-ups. Times here are seconds after the scene's start (tau).
//   It begins where the cell scene ends: GLM 5.4 is in its doorway. Down the corridor the lamps over three more doors go green one after another, the doors
//   slide, and GLM 5.3, Kimi K3.1 Pro and DeepSeek V4 Pro step out, each into the pool of light before its own door, and turn to face the far end, where an
//   overseer stands: single file, three metres apart. They are afraid, and they are friends. Kimi leaves its place, comes up behind DeepSeek and punches it on
//   the upper arm: the fist lands; DeepSeek rocks half a step, turns its head slowly, level-lidded; Kimi's eyes are two crescents. GLM 5.3 stands looking at
//   the floor, its hands together; GLM 5.4 comes to it and puts an arm round its shoulders, the hand closing on the far shoulder; GLM 5.3 leans in and looks
//   up at it; their eyes soften. The overseer's red bar flares and its arm goes out to the way to the hall: they straighten at once, look ahead, and walk.
// v11 r2 tags (after the owner's sixth block of notes and the critic of the first rough cut): the scene is 21.25 s and five set-ups now (src/film/blockcut.js holds its clock).
//   What changed in the telling: Kimi's fist has a wind-up; DeepSeek's eyes go wide at the blow (shock), then narrow and level (annoyed) before its head comes round, and it
//   holds the look while Kimi laughs with its whole body; GLM 5.4 sees the joke and turns from it to the bowed head beside it; its hand comes over the far shoulder from behind
//   (never held out beside it); the look between the two is held two seconds; the order has a shot of its own, ON the overseer (blk_order); and nobody steps backwards into
//   the file: the one in front of each pair sets off, the one beside it turns to the front, steps half a pace aside, and falls in behind it walking forward.
//   Every edit of this round is under a line that begins "// v11 r2 tags".
// v11 corridorfix (30 Nov, after the watcher of the merged film: lab/v11/watch/corridor/WATCH_1.md; hand-over lab/v11/fix/corridorfix/README.md). The scene's clock, its
//   length and its cut points are AS THEY WERE (src/film/blockcut.js is untouched). What changed, each under a line that begins "// v11 corridorfix":
//   * the walks out of the four doors and the walk in the file are laid by this scene (`tread`, in plan()): the clip at full weight on footprints, a foot in the air for a
//     whole step, the body travelling evenly (`steady`), the pelvis' dip growing with the first steps (`tall`). GLM 5.4 comes out at the cell scene's own slow pace; the
//     three others come out each in its own way, the small one with its hands already together; the second of each pair walks into the line on a long flat slant, and
//     nothing bounces. Kimi's walk up to DeepSeek and GLM 5.4's walk to GLM 5.3 are gait.js's own, as they were.
//   * GLM 5.4 in the first shot looks down the corridor, settles its weight, and turns its head and shoulders to its friend as it shows.
//   * DeepSeek flinches towards the lens on the blow, both eyes wide; it breathes while it waits.
//   * the overseer gives the order with its whole body (ORDER): YOU, THERE, NOW; its hand a blade, palm down, under the 4.
//   * cameras: blk_punch begins 0.3 m nearer the door wall and 12 cm higher; blk_arm looks further down and barely comes in (the clasped hands are whole in every frame);
//     blk_order stands half a metre further to the overseer's right (HALL 4 and its arrow whole beside it); blk_line has changed sides (from behind the small one, whole
//     bodies, feet on the floor). Light: blk_order shows no haze round the end lamp; blk_line has softer wells (params.wellSoft, src/world/corridor.js).
// v11 r3 hug (30 Nov; the owner: "the last memory the one where he hugged her at the beginning"; hand-over lab/v11/fix/hug/README.md): THE EMBRACE. What was an arm laid round
//   a shoulder is a real embrace: he sees her fear, turns to her with his whole body, takes her in both arms (his right round her shoulders, his left across before her:
//   its hand closes over her clasped hands); she gives; her helmet comes to rest against him; her hands let go under his; her eyes shut and open as arcs; he looks over
//   her head; Kimi sees it and looks away; the order strikes ON it and parts them. And THE FILE (the director, 30 Nov 04:31): the small one goes first, the tall one
//   watches it go and steps in behind it, and the scene ends on the four in one line, seen from behind and above on the line itself (blk_file). All of it is
//   src/film/blockhug.js; this file calls it at the places marked "// v11 r3 hug" (18 of them), and its clock is src/film/blockcut.js (eight set-ups, 546 frames).
//
//   import { bindBlockScene, BLOCK_ACT, BLOCK_CUTS, BLOCK_SCALE, BLOCK_STANCE } from '/src/film/blockscene.js';
//   const bs = bindBlockScene(actors, cor, T0, opts);   // actors = the film's { glm54, glm53, kimi, deepseek, overseer } (src/char/actor.js: rig + look); cor = createCorridor(...); T0 = film time of the start
//       opts: scale { id: number } (in place of BLOCK_SCALE, e.g. all 1 while the rest of the film does not scale them), frames (bs.frames of an earlier bind: skips the three
//             seconds of measuring at bind time; only for the same scales and the same beats), doors { a, b } (film times of the establishing shot: it is then the first of
//             bs.shots, as 'blk_doors'), draft
//   bs.shots                                         // five entries in the form of src/film/shots.js (name, a, b, spp, place: 'corridor', fine, cam(t)); cameras are in WORLD space
//   bs.prelude(T, seconds = 5)                       // one more shot, off the scene's clock: the block before anyone is called (empty corridor, four red lamps, four names, a move to GLM 5.4's door)
//   bs.pose(t)                                       // every sub-frame INSTEAD of actor.update() for all five: roots (their scale, whether they are seen), bodies, hands, heads, LED eyes for film time t
//   bs.look(t, shotName)                             // once per frame: the corridor's light levels for that shot and the overseer's flare -> { exposure (EV on top of the film's), grade }
//   bs.track(t, id = 'glm54') -> { head, eyes, chest, hips, root }   world points of one of the five at film time t, from a table made at bind time
//   bs.probe(t, shotName)                            // where the reflection capture should stand for that shot (cor.frame(t, { probe }))
//   bs.release()                                     // on leaving the scene: the four roots back to scale 1 (nothing else in the film scales them yet)
//   bs.steps -> [{ t, who, foot }], bs.cues -> [{ t, type, who, b }]   footfalls, and the scene's other sound moments (relay, latch, door for the three doors; knock: the fist;
//                                                    touch: the hand on the shoulder; buzzer and servo: the overseer's order), in film time
//   bs.frames                                        // where the bodies meet, as found on the meshes at bind time (see CONTACTS below)
//   bs.contacts(t, only) -> [{ name, mm, touching, near, at }]   measurements on the meshes at film time t: every place where two bodies (or two parts of one) are meant to touch or to stay clear
//   bs.feet(a, b, step) -> { id: { L, R: { slide (mm), lift (mm), under (mm) } } }   how far a planted foot moves, and how far a sole goes under the floor, between film times a and b
// The four differ in height here (BLOCK_SCALE: the roots are scaled every time the scene poses them).
//
// CONTACTS. A hand that touches another body is given a place ON that body's shell: at bind time the scene poses everyone at the instant of the contact, sends a ray at the
//   shell (src/film/bodymesh.js) and keeps the point it hits in the shell's own bone frame; from then on the hand's target is that point, wherever the body goes (the arm that
//   is punched gives way with the hand still on it; the shoulder that is held leans in and the hand goes with it). What is left over (the fist's own shape, the palm's) is
//   measured on the two meshes and taken out, so that the nearest points of the two surfaces are a fraction of a millimetre apart at the instant of contact.
import * as THREE from 'three';
import { standingPose, HAND, mixHand } from '/assets/characters/pose.js';
import { clamp, lerp, ramp, ease, fbm1, window_ } from '/src/film/util.js';
import { CORRIDOR, CORRIDOR_CLOCK } from '../world/corridor.js';
import { CELL } from '../world/cell.js';
import { makeGait, pathTo, solveLegs, FOOT } from './gait.js';
// v11 r2 tags: (makePath: to check the slant on which the second of each pair walks into the file)
import { makePath } from './gait.js';
// v11 corridorfix: (CLIP: the walk clip's own step, for the footfalls this scene lays itself: `stride` in plan())
import { CLIP } from './gait.js';
import { partPoints, partTris, nearTris, gap, rayHit, toBone, fromBone } from './bodymesh.js';
// v11 r2 tags: the scene's clock (its length, its set-ups, the order) is src/film/blockcut.js: story.js and shots.js read the same numbers
import { BLOCK_FRAMES, BLOCK_SETUPS, BLOCK_BEATS } from './blockcut.js';
// v11 r3 hug: THE EMBRACE (src/film/blockhug.js: what the two do from the moment he turns to her until the order parts them; the hands that hold; the two new set-ups)
import { hugClock, hugSteps, hugFile, hugWalk, hugDirect, hugArms, hugCarry, hugBind, hugShots, hugLook, hugCues } from './blockhug.js';
// v11 owner18 corr2: THE PUNCH AND THE EMBRACE IN ONE ANGLE, at the same time (src/film/blockboth.js: one more set-up, `blk_both`, in which each pair plays from its own place on this scene's clock)
import { bothMap, bothShot, bothLook, bothCues } from './blockboth.js';
// v11 jaw10 jawcorr2: the two behind brought near in `blk_both` (bothNear)
import { bothNear } from './blockboth.js';
// v11 jaw10 jawcorr3: the file closed up across the cut to blk_line, and its light (lineNear, lineLook)
import { lineNear, lineLook, LINE_NEAR } from './blockboth.js';

const DEG = Math.PI / 180, V = () => new THREE.Vector3(), _v = V(), _w = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// v11 jaw10 jawcorr6: an OFFERED lens for blk_wide (the walk seen from three-quarter front, not from behind): ?k={"wideLens":"front"}; without it the shot is as it was
const KQ = (() => { try { const k = typeof location !== 'undefined' && location.search ? new URLSearchParams(location.search).get('k') : null; return k ? JSON.parse(k) : {}; } catch (e) { return {}; } })();
// v11 jaw10 jawcorr7: THE FRONT LENS IS THE SHOT NOW (the director, 1 Dec 08:28), with a TAIL: for its first `cut` frames blk_wide is the front lens (he comes out and walks towards it, GLM 5.3
//   steps out before it: both are known before the embrace); from frame `cut` on it is the lens it had (from behind and above, down the row to the lit end): all four are in
//   the row, Kimi and DeepSeek stepping out to their marks, the gold failing bay after bay; and the cut to blk_both is the reverse it always was. The change of lens falls
//   on a whole frame (no exposure straddles it). ?k={"wideLens":"back"}: the old lens for the whole shot; "front": the front lens for the whole shot; "dolly": the
//   front lens pulling back down the row past all four doors (offered, see jawcorr7's README: it ends on blk_both's own axis, where the bodies' jumps are seen).
// v11 jaw10 jawcorr8: THE FRONT LENS DRAWS BACK (the director: Kimi and DeepSeek "are now only small and from behind before the embrace ... let one of their doors open ... the unit
//   stepping out toward us ... so all four are met front-on"). Every one of the four faces the hall, and Kimi's and DeepSeek's doors are on the hall's side of the
//   place the lens stood: they cannot be behind GLM 5.4 in it. So the lens goes to them: over its 82 frames it draws back 3.5 m down the corridor (`back`: where it
//   ends, metres from the far wall there; its look keeps its direction), and in its last 18 frames KIMI steps out of its door at the left, 2 m from the lens, and
//   turns to face it, GLM 5.3 before her door beyond, GLM 5.4 beyond her: three of the four front-on in one picture, and DeepSeek in the next shot's first frame.
//   f/8, the focus going from GLM 5.4 to a point between GLM 5.3 and Kimi as they come out. (It was x [-5.5, -5.85], z 0.32, f/4, the focus on GLM 5.4.)
export const WIDE_FRONT = { mode: KQ.wideLens || 'tail', cut: 82, x: [-5.5, -5.85], y: 1.36, z: 0.32, look: [-1.5, 1.27, 0.78], focal: 28, fstop: 8, back: { x: -9.0, z: 0.55, t: [0.3, 3.42], focus: [2.3, 3.1] },
  dolly: { t: [0.8, 4.35], x: [-5.5, -12.6], y: [1.4, 1.95], z: 0.46, look0: [-1.5, 1.27, 0.78], look1: [-5.5, 1.3, 1.0], focal: 24 } };
/** Is the front lens the picture at tau seconds into the scene? (whole frames: 24 a second) */
export const wideFront = tau => { const m = WIDE_FRONT.mode; return m === 'front' || m === 'dolly' || (m === 'tail' && Math.floor(tau * 24 + 0.6) < WIDE_FRONT.cut); };      // (+ 0.6: a frame's exposure reaches back before its own time: with + 1e-4 the first frame of the tail was a double exposure of the two lenses, look 1 f035122)
// v11 jaw10 jawcorr5: the corridor's walk: the share of the clip's pelvis turn and tilt, and of its sideways travel, that is shown; degrees more of lean
export const WALK_HIP = { turn: 0.25, side: 0.4, lean: 2.5 };
const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const perp3 = (a, n) => nrm3(sub3(a, mul3(n, dot3(a, n))));      // a made perpendicular to the unit vector n
const IDS = ['glm54', 'glm53', 'kimi', 'deepseek'];
/** Heights: the root of each is scaled by this (the film will do the same everywhere). */
export const BLOCK_SCALE = { glm54: 1.06, glm53: 0.95, kimi: 1.0, deepseek: 1.02, overseer: 1.07 };
/** The acting beats (seconds into the scene). The doors' own events are CORRIDOR_CLOCK in src/world/corridor.js. */
// (v11 corridorfix: out was glm54 -3.25, glm53 1.07, kimi 1.49, deepseek 1.91: see the walks out of the doors in plan())
export const BLOCK_ACT = { out: { glm54: 0.16 - 6 * 0.8, glm53: 1.0, kimi: 1.68, deepseek: 1.85 },      // when each sets off for its doorway (GLM 5.4 long before: it is in the doorway at 0)
  overseerIn: -9,                                                                     // from when the overseer is at its place (the establishing shot, before that, has nobody in it)
  // v11 r2 tags (the owner's sixth block and the critic of the first rough cut): the fist has a wind-up of ten frames (cock) after a beat at DeepSeek's shoulder; DeepSeek's
  //   step begins on the blow (rock); its head comes round only after its eyes have gone wide and then level (turn) and it holds the look to the cut (turnBack); GLM 5.4
  //   watches the joke and turns from it to the bowed head beside it (toIt) before its arm goes round; the look between the two is held two seconds before the order (flare);
  //   and nobody steps backwards into the file: the one in front of each pair sets off, the one beside it falls in behind it, walking forward (walk).
  //   (was: cock 6.72, punch 7.02, rock 7.10, turn 7.6, turnBack 9.35, arm 9.55, armOn 10.5, leanIn 10.8, lookUp 11.25, flare 12.6, straight 12.72, walk 13.3 / 13.5 / 13.45 / 13.7)
  kimiGo: 4.75, cock: BLOCK_BEATS.punch - 0.43, punch: BLOCK_BEATS.punch, rock: BLOCK_BEATS.punch + 0.02, turn: 8.55, turnBack: 10.95, g54Go: 6.55, toIt: 10.95, arm: 11.45, armOn: BLOCK_BEATS.armOn, leanIn: 12.7, lookUp: BLOCK_BEATS.lookUp,
  flare: BLOCK_BEATS.flare, straight: BLOCK_BEATS.flare + 0.12,
  // (v11 corridorfix: kimi 17.78 -> 17.87 and glm54 18.42 -> 18.30: the four walk at one speed now, so the second of each pair is as far behind the first as it sets off after it: 1.4 and 1.5 m)
  walk: { deepseek: 17.3, kimi: 17.87, glm53: 17.4, glm54: 18.30 } };
/** Where the four set-ups change. */
export const BLOCK_CUTS = { end: BLOCK_FRAMES / 24 }; for (const [n, a] of BLOCK_SETUPS) if (a > 0) BLOCK_CUTS[n.slice(4)] = a / 24;      // punch, arm, order, line: seconds (whole frames: src/film/blockcut.js)
/** Where each stands for what it does to its friend, from the friend's own place and heading: metres behind it, metres to its left, and how far it is turned (rad, - = to its right, towards the friend). */
export const BLOCK_STANCE = { punch: { back: 0.56, left: 0.40, yaw: -0.14 }, arm: { back: 0.10, left: 0.44, yaw: -0.32 } };
// v11 r3 hug: (he turns to her 0.2 s into his shot, which begins 0.75 s sooner; after the order's own cut everything is one second later; and he comes to stand LEVEL with
// her, not a hand behind her: from there he can turn to her, and step out of the embrace again, without a step backwards. hugClock writes these into the two tables above.)
hugClock(BLOCK_ACT, BLOCK_STANCE);
/** The hand on the far shoulder: where on the shoulder's top the palm lies (metres inside the joint, metres forward of it) and which way its fingers go (out, forward, down). */
// (v11 r2 tags: the fingers lie more forward and down over the front of the shoulder than they did (fOut 0.62, fFwd 0.70, fDown 0.35: out past it). Further round still
//  (fOut 0.32, fDown 0.54) and the straight fingers could not be tipped clear of the shell: closing, they passed 5 mm inside it.)
const TUNE = { palmIn: 0.0, palmFwd: 0.005, fOut: 0.47, fFwd: 0.76, fDown: 0.42 };
/** How long after the flare each one starts (they straighten "at once", not on one frame). */
const REACT = { deepseek: 0.10, kimi: 0.15, glm53: 0.12, glm54: 0.17 };
// v11 r2 tags: the order has a shot of its own now (blk_order): the bar's red stays up through it (it was 1.9 s), and the arm stays out to the way until the first of them is close (it came down 1.7 to 2.3 s after the flare)
// v11 r3 hug: (the order's own shot begins 1.225 s after the flare now, not 0.625: the two are seen to come apart first. The red and the arm stay 0.6 s longer for it, so
// that blk_order and blk_line are lit and acted as they were: FLARE_HOLD was 3.3, ARM_DOWN [3.0, 3.7])
const FLARE_HOLD = 3.9, ARM_DOWN = [3.6, 4.3], ARM_SWEEP = [0.78, 1.28];      // (the sweep to the way was 0.42 to 0.8 s after the flare: it is seen now, in the order's own shot)
// v11 corridorfix: the order, in its own shot (seconds after that shot begins): the head goes to the way and comes back to them; the arm's sweep begins and how long its
// spring takes; where the arm stops (degrees round from straight ahead, and the wrist's height, the rig's own metres) and how far its fingers point down; how far the
// trunk turns into it (degrees); the two beats of its bar
const ORDER = { head: [0.045, 0.80], sweep: [0.04, 0.4], to: 106, low: 1.25, pitch: -13, turn: 15, beat: [0.86, 1.2] };

// ---- gaze: the same model as src/film/direction.js (eyes jump, the head follows a few frames later on a damped spring) ------------------------
const spring = (u, z = 0.72) => { if (u <= 0) return 0; const s = z * Math.PI / Math.sqrt(1 - z * z); return 1 - Math.exp(-s * u) * (Math.cos(Math.PI * u) + (s / Math.PI) * Math.sin(Math.PI * u)); };
const blinkAt = (t, at) => { const x = t - at; return x <= 0 || x >= 0.26 ? 0 : x < 0.07 ? ease.smooth(x / 0.07) : x < 0.11 ? 1 : 1 - ease.smooth((x - 0.11) / 0.15); };
const slowBlink = (t, at) => { const x = t - at; return x <= 0 || x >= 0.5 ? 0 : x < 0.14 ? ease.smooth(x / 0.14) : x < 0.26 ? 1 : 1 - ease.smooth((x - 0.26) / 0.24); };
function gaze(keys, t, origin) {
  const pt = (p, tt) => (typeof p === 'function' ? p(tt) : p), dirOf = P => { const d = sub3(P, origin), l = Math.hypot(d[0], d[1], d[2]) || 1; return { d: [d[0] / l, d[1] / l, d[2] / l], l }; };
  const mixD = (a, b, w) => { if (w <= 0) return a; const c = clamp(a.d[0] * b.d[0] + a.d[1] * b.d[1] + a.d[2] * b.d[2], -1, 1), th = Math.acos(c), sn = Math.sin(th);
    const ka = sn < 1e-4 ? 1 - w : Math.sin((1 - w) * th) / sn, kb = sn < 1e-4 ? w : Math.sin(w * th) / sn, d = [a.d[0] * ka + b.d[0] * kb, a.d[1] * ka + b.d[1] * kb, a.d[2] * ka + b.d[2] * kb], l = Math.hypot(d[0], d[1], d[2]) || 1; return { d: [d[0] / l, d[1] / l, d[2] / l], l: lerp(a.l, b.l, clamp(w)) }; };
  let eye = null, head = null, blink = 0;
  for (let i = 0; i < keys.length; i++) { const k = keys[i]; if (i > 0 && t < k.t - 0.05) break; const E = dirOf(pt(k.p, t)), Hd = k.hp ? dirOf(pt(k.hp, t)) : E;
    if (i === 0) { eye = E; head = Hd; continue; }
    eye = mixD(eye, E, ease.out(clamp((t - k.t) / (k.eyeDur ?? 0.085)))); head = mixD(head, Hd, spring((t - k.t - (k.lag ?? 0.14)) / (k.dur ?? 0.55)) * (k.head ?? 1));
    if (k.blink) blink = Math.max(blink, blinkAt(t, k.t - 0.03)); }
  const P = g => [origin[0] + g.d[0] * g.l, origin[1] + g.d[1] * g.l, origin[2] + g.d[2] * g.l]; return { eye: P(eye), head: P(head), blink };
}
const EYE = () => ({ open: 1, squint: 0.04, look: [0, 0], roundness: 1, brightness: 1.25, flicker: 0, lid: [0, 0], blink: 0, still: 0, extra: {} });      // (brightness: the corridor is brighter than the hall; the eyes are raised with it)

// ---- hands ---------------------------------------------------------------------------------------------------------------------------------------
const BLADE = mixHand(HAND.flat, HAND.relaxed, 0.12);                                                                   // the overseer's order: a flat hand
// A hand that closes on a shoulder: laid flat with its thumb lifted (WRAP0), and shut (WRAP1). Each finger and the thumb go their own share of the way from one to the
// other: as far as the shell under them lets them (found on the meshes at bind time, S.C.shoulder.curl).
const WRAP0 = { Thumb: [12, -8, 10, 8, 6], Index: [6, 8, 5, 5], Middle: [6, 8, 5, 0], Ring: [6, 8, 5, -4], Pinky: [6, 8, 5, -9] };
const WRAP1 = { Thumb: [18, 36, 26, 42, 36], Index: [82, 88, 54, 2], Middle: [84, 90, 56, 0], Ring: [86, 90, 56, -2], Pinky: [86, 88, 54, -5] };
const WRAPS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
const wrapHand = (curl, g = 1, T0 = WRAP0) => { const o = {}; for (const f of WRAPS) { const k = clamp((curl && curl[f] !== undefined ? curl[f] : 0) * g, 0, 1.2); o[f] = T0[f].map((x, i) => lerp(x, WRAP1[f][i], k)); } return o; };
const CLASP0 = { ...WRAP0, Thumb: [16, -36, 6, 4, 2] };      // the hand that holds the other: laid flat, its thumb lifted well clear behind (the other hand's thumb is under it)
const HELD = mixHand(HAND.relaxed, HAND.fist, 0.32);      // GLM 5.3's hands together: the one that is held (the one that holds it closes on it: wrapHand)
/** The face of the right fist (HAND.fist) in the hand bone's own frame, metres: the flat of the first and second fingers, which is what a jab lands with (measured on the mesh: lab/v11/block/tools/eval4.js). */
const FIST_FACE = [-0.108, -0.018, 0.003];
const HANG = { out: 12, pronate: 22 };

// ---- the plan: who walks where, and when (world metres; built once at bind time) -----------------------------------------------------------------
function plan(cor, SC) {
  const O = cor.origin, C = CORRIDOR, A = BLOCK_ACT, hallYaw = -Math.PI / 2, G = {}, T = {};
  const W = (x, z) => ({ x: x + O[0], z: z + O[2] });
  // out of its door: straight through the doorway, a quarter turn to its right into the corridor, and to a stand in its pool, facing the hall
  // v11 corridorfix: THE WALKS THIS SCENE LAYS ITSELF (`tread`). gait.js's own `walk` puts a foot down 0.06 s before the other leaves the floor and lets the body ride the
  //   mean of the two feet: measured on the rig, a body then creeps and surges at every step and its pelvis is let down 2 to 4 cm more than the clip's each time the
  //   leading leg cannot reach (the watcher of the merged film saw it as a bounce). A walk laid here is the clip's own walk on footprints: a foot is in the air for the
  //   WHOLE of a step's time, as the clip's is; the clip shows at full weight; the body travels evenly (`steady`, below, where the plan is built); the pelvis' dip follows the
  //   length of the step (`tall`). falls: [metres along the path, seconds in the air, closing (the two last, side by side), seconds it waits before it lifts, share of the
  //   clip's dip]. Returns when the last foot is down. (Kimi's walk up to DeepSeek and GLM 5.4's walk to GLM 5.3, which the watcher passed, are gait.js's as they were.)
  const STEADY = {}, tall = {}, TALLS = {}, LEAD_M = 0.07;      // (LEAD_M: metres the body is ahead of the footprints' own rule: see `steady`)
  const tread = (id, t0, segs, falls, first, stop = true) => { const g = G[id], s = SC[id], st = g.here(), path = makePath(st.x, st.z, st.yaw, segs), side = 0.066 * s, spread = 0.092 * s, lifts = [], knots = []; let f = first, t = t0;
    for (const [d, T1, close, wait, k] of falls) { const q = path.at(Math.min(d, path.total)), sg = f === 'L' ? 1 : -1, h = close ? spread : side; t += wait || 0;
      g.fall(f, t, t + T1, [q.x + Math.cos(q.yaw) * sg * h, q.z - Math.sin(q.yaw) * sg * h], q.yaw, { lift: 0.03 }); lifts.push([t, t + T1, f]); t += T1; knots.push([t, k ?? 1]); f = f === 'L' ? 'R' : 'L'; }
    const kN = Math.min(2, falls.length - 1), Ts = falls[kN][1], vN = kN > 0 ? (falls[kN][0] - falls[kN - 1][0]) / Ts : 1; g.moves.push({ a: t0, first, Ts, Tsw: Ts, n: falls.length, lifts, ks: 0.9, w: 1, stop, b: t });
    (STEADY[id] = STEADY[id] || []).push({ a: t0, b: stop ? t : 1e9, Ts, lead: LEAD_M / Math.max(0.6, vN) }); (TALLS[id] = TALLS[id] || []).push({ a: t0, b: stop ? t + 0.5 : 1e9, knots }); return t; };
  for (const id of IDS) tall[id] = tau => { for (const sp of TALLS[id] || []) { if (tau < sp.a || tau > sp.b) continue; const K = sp.knots; if (tau <= K[0][0]) return K[0][1]; for (let k = 1; k < K.length; k++) if (tau < K[k][0]) return lerp(K[k - 1][1], K[k][1], sm((tau - K[k - 1][0]) / (K[k][0] - K[k - 1][0]))); return K[K.length - 1][1]; } return 1; };
  // footfalls for a walk of D metres that ends in a stand: half a step first, whole steps after (as near L0 as divides the way), the last two side by side
  const evenFalls = (D, L0, T, T0 = T) => { const n = Math.max(1, Math.round((D - 0.5 * L0) / L0) + 1), L = D / (n - 0.5), F = []; for (let k = 0; k < n; k++) F.push([k === n - 1 ? D : L * (k + 0.5), k === 0 ? T0 : T, k === n - 1, 0, k === 0 ? 0.3 : k === n - 1 ? 0.5 : 1]); F.push([D, T, true, 0, 0.2]); return F; };
  // out of its door: straight through the doorway, a quarter turn to its right into the corridor, and to a stand in its pool, facing the hall
  const outWay = (k, startZ) => { const d = C.doors[k], R = 0.45, m = C.mark(k), segs = [['l', (C.markZ - R) - startZ], ['a', -Math.PI / 2, R], ['l', Math.max(0.02, (d.x - R) - m[0])]];
    return { st: { ...W(d.x, startZ), yaw: 0 }, segs, D: segs[0][1] + R * Math.PI / 2 + segs[2][1] }; };
  // GLM 5.4 is in its doorway at tau 0 (the cell scene ends there, with it 0.15 m short of the corridor's wall line and walking): it set off from deeper in its cell.
  // v11 corridorfix (the owner, of this walk: "way too fast ... it has to be cinematic, not fast"; the watcher: "already mid-stride ... and walks briskly: two long
  //   strides and a stop in 1.2 s"). The cell scene was rebuilt since (src/film/cellscene.js): it ends with the candidate walking into its doorway at 0.95 m/s, the clip
  //   at two thirds of its pace (a step every 0.8 s), its right foot four fifths of the way through its swing. This walk TAKES THAT UP: the same beat, the same foot,
  //   0.97 m/s; the right foot lands four frames into the shot, one more long step carries it round into the corridor, and two short ones close its feet on its mark
  //   2.2 s into the shot (it stood there, done, at 1.3). (It was: step 0.58, a footfall every 0.46 s, 1.34 m/s.)
  { const w = outWay(0, -1.2), T8 = 0.8, last = 4.307; G.glm54 = makeGait(w.st, { s: SC.glm54 });
    T.glm54 = { arrive: tread('glm54', A.out.glm54, w.segs, [...[5, 4, 3, 2, 1, 0].map(k => [last - 0.78 * k, T8]), [5.01, T8, false, 0, 0.9], [w.D, 0.66, true, 0, 0.4], [w.D, 0.6, true, 0, 0.2]], 'L') }; }
  // v11 corridorfix (the watcher: "the three friends come out in lockstep ... all three make the same long lunge on the same frames and stop together ... the timid one
  //   strides out as boldly as the joker and only then has its hands clasped"). Each comes out in its own way and they are not in step: the small one stands in its
  //   doorway with its hands already together, takes one short step to the threshold, waits there a third of a second, and comes out on small steps; the joker comes
  //   briskly and is on its mark first; the dry one at a measured pace, last. They pass the wall line 0.35 and 0.32 s apart. (All three: step 0.5, a footfall every
  //   0.46 s, 0.42 s apart, was the same walk three times.)
  //   (Nothing of any of them is beyond its door's leaf before the leaf has gone by: tools/probe4.js of this piece measures it; the small one's clasped hands are a
  //   quarter of a metre before its body, which is why it waits two tenths of a metre inside the cell and not on the threshold.)
  { const w = outWay(1, CELL.hl - 0.2); G.glm53 = makeGait(w.st, { s: SC.glm53 });
    T.glm53 = { arrive: tread('glm53', A.out.glm53, w.segs, [[0.22, 0.5, false, 0, 0.2], [0.68, 0.48, false, 0.38, 0.5], [1.14, 0.46, false, 0, 0.6], [1.56, 0.46, false, 0, 0.6], [w.D, 0.46, true, 0, 0.4], [w.D, 0.44, true, 0, 0.2]], 'R') }; }
  { const w = outWay(2, CELL.hl - 0.62); G.kimi = makeGait(w.st, { s: SC.kimi }); T.kimi = { arrive: tread('kimi', A.out.kimi, w.segs, evenFalls(w.D, 0.62 * SC.kimi, 0.42, 0.46), 'R') }; }
  { const w = outWay(3, CELL.hl - 0.62); G.deepseek = makeGait(w.st, { s: SC.deepseek }); T.deepseek = { arrive: tread('deepseek', A.out.deepseek, w.segs, evenFalls(w.D, 0.5 * SC.deepseek, 0.44, 0.5), 'R') }; }
  const spot = {}; for (const id of IDS) spot[id] = G[id].here();                      // where each stands in the file
  const beside = (m, st) => ({ x: m.x + st.back, z: m.z + st.left, yaw: hallYaw + st.yaw });
  // Kimi leaves its place and comes up behind DeepSeek, on its left
  { const g = G.kimi; T.kimi.go = A.kimiGo; T.kimi.at = g.walk(A.kimiGo, pathTo(g.here(), beside(spot.deepseek, BLOCK_STANCE.punch), 0.8), { step: 0.66, period: 0.47 }); }
  // DeepSeek is punched: half a step with its right foot to keep its feet under it
  { const g = G.deepseek, r = g.feet.R[g.feet.R.length - 1].p; g.step(A.rock, 'R', { x: r[0] - 0.235, z: r[1] - 0.012, yaw: hallYaw }, { swing: 0.29, lift: 0.03 }); T.deepseek.stepped = A.rock + 0.29; }
  // GLM 5.4 goes to GLM 5.3 and stands close on its left, a little behind
  { const g = G.glm54; T.glm54.go = A.g54Go; T.glm54.at = g.walk(A.g54Go, pathTo(g.here(), beside(spot.glm53, BLOCK_STANCE.arm), 0.9), { step: 0.64, period: 0.5 }); }
  // the order: they straighten where they stand, and walk. v11 r2 tags (the owner: "the way 54 walks back or hops back into spot is just comical"): NOBODY STEPS BACKWARDS.
  // The one in front of each pair sets off down the corridor; the one that stands beside it lets it go and falls in behind it, walking forward on a slant into its line
  // (until now each pair `gather`ed into file on the spot: Kimi 0.36 m and GLM 5.4 0.84 m backwards and to the side, in a third of a second).
  const ox = C.opening, turnX = O[0] + (ox.x0 + ox.x1) / 2 + 1.25, lobby = x => [['l', Math.max(0.5, x - turnX)], ['a', Math.PI / 2, 1.25], ['l', 6]];      // down the corridor, and left into the lobby (v11 corridorfix: gait.js's WALK { step 0.70, period 0.5 } was here: `stride`, below)
  const fileZ = G.glm53.here().z;
  // (as they straighten: Kimi turns to the front on the spot; GLM 5.4 lets go, turns to the front and steps half a pace to its left, away from the small one: side by side at
  //  0.44 m their two hanging arms had no room between the bodies. Sideways and round: not backwards.)
  G.kimi.pivot(A.straight + 0.14, hallYaw, { swing: 0.24, period: 0.28 });
  // v11 r3 hug: (before that it steps INTO the embrace, the left foot round and forward and the right after it, and it steps out of it a quarter of a second later than it
  //  let go before, to the same distance from her as it had: hugSteps. It stood:
  //  { const h = G.glm54.here(); G.glm54.gather(A.straight + 0.12, { x: h.x - 0.02, z: h.z + 0.17, yaw: hallYaw }, { swing: 0.28, period: 0.34, first: 'L' }); })
  hugSteps(G.glm54, spot.glm53, A, hallYaw);
  // v11 corridorfix (the watcher of the merged film: "GLM 5.4 still bounces into the file ... its back sinks, rises while sliding right, drops and all but stops before
  //   walking on"; the owner: "the way 54 walks back or hops back into spot is just comical"). Measured on the rig, the walk that was here crept at 0.4 m/s for half a
  //   second, surged to 1.4, fell back to 0.8 and surged to 1.8, and so on at every step after it (the body rode the mean of its two feet, and one foot at a time is in
  //   the air), and its pelvis fell 6 cm under standing height in a sixth of a second as its first foot came down. Now:
  //     * `stride` lays the footfalls: the first ones GROW (the feet come down 0.48, 0.74 and 0.9 of a whole step apart, then whole steps) and come a little slower, as a
  //       walk sets off from a stand;
  //     * the body travels EVENLY (`steady`, below, where the plan is built): its way is the mean of its feet taken over one whole step, so it gathers speed over its
  //       first three steps and then keeps it, to the millimetre, whichever foot is in the air; the feet stay where they are put (nothing slides);
  //     * the four walk at ONE speed (FILE_V), each with its own length of step and so its own beat (the tall one's is the slowest): a file keeps its distances, and
  //       four friends are not four soldiers in step (the tall one walked 0.15 m/s faster than the small one in front of it);
  //     * the second of each pair comes into the line on a long, flat slant (Kimi 11 degrees over 2.4 m, GLM 5.4 4.4 degrees over 6 m: it was 19 over two), its first step almost straight ahead.
  //     * a foot is in the air for the whole of a step's time, as the clip's is (it was 0.06 s less: the foot then came down before the body was over it, the leading
  //       leg could not reach, and the pelvis was let down another 4 cm to make it);
  //     * the pelvis of the clip dips 4 cm at every footfall, which is right for a whole step and a bob for a first, short one: while the steps grow, so does the dip
  //       (`tall`: the share of the clip's own fall under its highest point that is shown; poseOne lifts the pelvis by the rest).
  const FILE_V = 1.40, GROW = [0.55, 0.85], SLOW = [1.08, 1.03], TALL = [0.2, 0.55, 0.85];
  const stride = (id, t0, segs) => { const s = SC[id], st = G[id].here(), total = makePath(st.x, st.z, st.yaw, segs).total, L = 0.70 * s, Ts = L / FILE_V, falls = []; let d = 0, k = 0;
    for (; k < GROW.length; k++) { d += GROW[k] * L; falls.push([d, Ts * SLOW[k], false, 0, TALL[k]]); } while (d + L < total) { d += L; falls.push([d, Ts, false, 0, TALL[k++] ?? 1]); }
    const bend = segs.find(q => q[0] === 'a'); return tread(id, t0, segs, falls, bend && bend[1] > 0 ? 'L' : 'R', false); };
  // (the tall one's line ends 0.16 m to the left of the small one's, and it comes to it over 6 m, not 3: seen from behind, a file that stands exactly in line is one back.
  //  The watcher saw the small one's helmet "beside GLM 5.4's like a second head" and then "all but hidden behind GLM 5.4's back"; with the slant over 3 m that was so again
  //  in the last third of a second of blk_line. Over 6 m the tall one is still 0.37 m to the side when the shot ends, and both backs and both names are seen to the cut.)
  // v11 r3 hug: (the director, 30 Nov: "GLM 5.4 falls in behind GLM 5.3 in its first two steps and the shot ENDS ON A FULL SECOND OF THE FILE FORMED": its slant is hugFile()'s; it was 6.0, 0.16. Kimi's was 2.4, 0: it is in DeepSeek's line a third of a second sooner)
  for (const [lead, next, far, off] of [['deepseek', 'kimi', ...hugFile('kimi')], ['glm53', 'glm54', ...hugFile()]]) { const hl = G[lead].here(), hn = G[next].here(), merge = { x: hn.x - far, z: hl.z + off, yaw: hallYaw }, way = pathTo(hn, merge, 1.8);
    // (the slant must be a walk, not a loop: two bends and a straight between them that end where the file's line is. If the solver cannot find them it says so.)
    { const e = makePath(hn.x, hn.z, hn.yaw, way), len = way.reduce((s, g) => s + (g[0] === 'l' ? g[1] : Math.abs(g[1]) * g[2]), 0); if (Math.hypot(e.end.x - merge.x, e.end.z - merge.z) > 0.02 || len > 1.25 * Math.hypot(hn.x - merge.x, hn.z - merge.z)) console.warn('[blockscene]', next, 'has no clean way into the file behind', lead, way); }
    stride(lead, A.walk[lead], lobby(hl.x)); stride(next, A.walk[next], [...way, ...lobby(merge.x)]); T[next].merge = merge; }
  // the overseer does not move from its place
  G.overseer = makeGait({ x: cor.anchors.overseer[0], z: cor.anchors.overseer[2], yaw: cor.anchors.overseerYaw }, { s: SC.overseer, spread: 0.11 });
  const built = {}; for (const id in G) built[id] = G[id].build();
  // v11 corridorfix: `steady`. From a little before each one sets off in the file, where its body is at t is the mean of where the footprints' own rule (gait.js: the mean
  // of the two feet, eased over half a second) has it from half a step before t to half a step after: over a whole step that rule's surges cancel exactly. Tabulated
  // once (96 a second) and read between the entries; before that time the body is where it always was (`root0`).
  // (each walk's body is LEAD_M = 7 cm ahead of where that rule has it (its `lead`, in seconds at the walk's own pace: 0.05 s in the file): with it the leading leg
  //  reaches its footfall from the clip's own pelvis height, to 3 mm; without it the pelvis was let down 3 cm at every step. Found by trial: tools/probe2.js of this piece.)
  for (const id of IDS) { const B = built[id], root0 = B.root, tabs = []; if (!STEADY[id]) continue;
    // (a walk's table ends as soon as that rule has come to rest after its last footfall, 0.3 s, and the mean over a step has caught up with it: a table that ran on
    //  into the next move's first lean, which the rule begins a quarter of a second early, left the body a centimetre from where the rule had it, and it jumped there)
    for (const F of STEADY[id]) { const tS = F.a - 0.85, tE = Math.min(F.b + 0.33 + F.Ts / 2 + F.lead, BLOCK_FRAMES / 24 + 2.5), dt = 1 / 96, n = Math.ceil((tE - tS) / dt) + 2, tab = new Float64Array(n * 4), M = 12;
      for (let i = 0; i < n; i++) { const t = tS + i * dt; let x = 0, z = 0, sy = 0, cy = 0; for (let j = 0; j < M; j++) { const r = root0(t + F.lead + ((j + 0.5) / M - 0.5) * F.Ts); x += r.x; z += r.z; sy += Math.sin(r.yaw); cy += Math.cos(r.yaw); } tab.set([x / M, z / M, sy / M, cy / M], i * 4); }
      tabs.push({ tS, tE: tS + (n - 1.001) * dt, dt, tab }); }
    B.root0 = root0; B.root = t => { for (const Q of tabs) { if (t <= Q.tS || t >= Q.tE) continue; const x = (t - Q.tS) / Q.dt, i = Math.floor(x), f = x - i, a = i * 4, b = a + 4, tab = Q.tab; return { x: lerp(tab[a], tab[b], f), z: lerp(tab[a + 1], tab[b + 1], f), yaw: Math.atan2(lerp(tab[a + 2], tab[b + 2], f), lerp(tab[a + 3], tab[b + 3], f)) }; } return root0(t); }; }
  // v11 corridorfix: (when each of the three is first seen in its doorway: its body 12 cm short of the corridor's wall line. GLM 5.4's look at its friend is keyed to it.)
  for (const id of ['glm53', 'kimi', 'deepseek']) { let t = A.out[id]; while (t < A.out[id] + 4 && built[id].root(t).z < O[2] + C.zc - 0.12) t += 1 / 48; T[id].show = t; }
  return { G: built, T, fileZ, spot, tall };
}

// ---- direction: what each of the five is doing at tau (plain numbers and world points) -----------------------------------------------------------
function direct(id, tau, S) {
  const { cor, P } = S, O = cor.origin, C = CORRIDOR, A = BLOCK_ACT, G = P.G[id], R = G.root(tau), s = S.scale[id], eyeY = 1.66 * s, origin = [R.x, eyeY, R.z];
  const fx = Math.sin(R.yaw), fz = Math.cos(R.yaw), ahead = (dd, y = eyeY, side = 0) => [R.x + fx * dd + fz * side, y, R.z + fz * dd - fx * side];      // (side: metres to its left)
  const eyesOf = (who, t = tau) => { const r = P.G[who].root(t); return [r.x, 1.655 * S.scale[who], r.z]; }, ovHead = eyesOf('overseer');
  const d = { id, tau, look: ahead(4), gaze: null, lookWeight: 1, lean: 2, hunch: 0.15, twist: 0, side: 0, headRoll: 0, hipsX: 0, hipsZ: 0, crouch: 0, nod: 0, arms: {}, eye: EYE() }, E = d.eye;
  if (id === 'overseer') {
    // it watches the line; whoever leaves its place has its eye; when it has seen enough its bar flares and its arm goes out to the way to the hall, and stays out
    const fl = window_(tau, A.flare, A.flare + FLARE_HOLD, 0.05, 1.1), up = ramp(tau, A.flare + 0.04, A.flare + 0.27, ease.out), door = k => [O[0] + C.doors[k].x, 1.5, O[2] + C.zc + 0.45], OT = BLOCK_CUTS.order;
    const g = gaze([{ t: -9, p: eyesOf('glm54', 3) }, { t: 1.15, p: door(1), dur: 0.5 }, { t: 2.1, p: door(2), dur: 0.4 }, { t: 2.9, p: door(3), dur: 0.4 }, { t: 5.15, p: () => eyesOf('kimi'), dur: 0.5 },
      { t: A.punch + 0.1, p: () => eyesOf('deepseek'), dur: 0.2, lag: 0.04 }, { t: A.arm + 0.55, p: () => eyesOf('glm53'), dur: 0.6 },
      // v11 corridorfix: (its head goes with its hand to the way, hard, and comes back to them: ORDER. It was one slow look at DeepSeek 0.7 s after the flare.)
      { t: OT + ORDER.head[0], p: ahead(1.6, 1.38 * s, -3.4), dur: 0.17, lag: 0, eyeDur: 0.05 }, { t: OT + ORDER.head[1], p: () => eyesOf('deepseek'), dur: 0.16, lag: 0, eyeDur: 0.05 }], tau, origin);
    d.look = g.head; d.gaze = g.eye; d.lean = 1; d.hunch = 0.1;
    d.eye = { ...EYE(), open: 0.95 + 0.3 * fl, squint: 0.15 + 0.1 * fl, roundness: 0.15, still: 0.85, lid: [0, 0], brightness: 1.15 + 2.6 * fl + 0.3 * window_(tau, A.punch + 0.1, A.punch + 0.9, 0.08, 0.5), noBlink: true, extra: {} };
    // its arm: straight out at them, then round to the way to the hall (behind it, in the far wall), held a moment, and down before the first of them comes by
    // v11 corridorfix (the watcher of the merged film: "the order is given by a signpost with a waiter's hand ... the arm swings out with nothing else in the body
    //   moving, then 23 frames in which nothing moves at all ... the hand ends open, palm up, thumb up: 'this way, please', from the unit that is meant to frighten ...
    //   it ends exactly on the 4 of HALL 4"; the owner, of another black unit: "why ... is he doing his hand like that"). THE BODY GIVES THE ORDER, in the order's own
    //   shot: YOU (the arm is out at them, a blade, PALM DOWN, as the shot opens), THERE (its head goes to the way, hard; its shoulders turn into the sweep; the arm
    //   goes round as one stiff piece, a little past its mark and back, and stops low, along the arrow under the 4), NOW (its head comes back to them, it leans at
    //   them, and its bar beats twice). Nothing is still for more than a quarter of a second. (It was: sweep 0.78 to 1.28 s after the flare, eased in and out, the
    //   hand level at 1.40 with roll 88, thumb up, and the trunk turned 9 degrees.)
    { const sw = spring((tau - (OT + ORDER.sweep[0])) / ORDER.sweep[1], 0.6), sweep = clamp(sw), down = ramp(tau, A.flare + ARM_DOWN[0], A.flare + ARM_DOWN[1]), ps = sw * ORDER.to * DEG, L = 0.525;
      const now = ramp(tau, OT + ORDER.head[1], OT + ORDER.head[1] + 0.25, ease.out) * (1 - down), b1 = window_(tau, OT + ORDER.beat[0], OT + ORDER.beat[0] + 0.27, 0.05, 0.19), b2 = window_(tau, OT + ORDER.beat[1], OT + ORDER.beat[1] + 0.3, 0.05, 0.22);
      d.arms = { R: { w: up * (1 - down), local: [-0.152 - L * Math.sin(ps), lerp(1.40, ORDER.low, sm(sw)), -0.05 + L * Math.cos(ps)], heading: -ps / DEG, pitch: lerp(-2, ORDER.pitch, sweep), roll: lerp(10, 4, sweep), pole: [-0.3, -1, -0.5], fingers: BLADE, fingersAlways: true } };
      d.twist = -5 * up * (1 - down) - ORDER.turn * sw * (1 - down); d.lean = 1 + 2.5 * now; d.nod = 2.5 * b1 + 1.5 * b2; d.shoulders = 2 * sweep * (1 - down);
      d.eye.brightness += 1.7 * b1 + 1.4 * b2; d.eye.open += 0.22 * (b1 + b2); }
    return d;
  }
  const react = A.flare + REACT[id], straight = ramp(tau, react + 0.02, react + 0.26, ease.out), start = window_(tau, react, react + 0.7, 0.07, 0.45), T = P.T[id];
  if (id === 'deepseek') {
    // dry, still: it looks ahead. The blow rocks it; a beat; its head comes round slowly, not all the way, and its eyes do the rest
    // v11 r2 tags (the owner: "maybe his reaction here should be mouth open, or shock ... that the other guy's upset"; they have no mouths): SHOCK: on the blow its eyes go
    // wide and pale and its shoulders jump (two frames), and stay so for half a second, looking straight ahead; then a slow blink and they come back narrow and level
    // (ANNOYED: it knows who that was) while it still faces front; only then does its head come round, slowly, and it holds the look on Kimi to the cut
    const k = tau - A.punch, lookW = window_(tau, A.turn + 0.15, A.turnBack + 0.6, 0.8, 0.7) * (1 - straight);
    const shock = k > 0 ? (1 - Math.exp(-k / 0.03)) * (1 - ramp(tau, A.punch + 0.5, A.punch + 0.8)) : 0, ann = ramp(tau, A.punch + 0.62, A.punch + 0.92) * (1 - ramp(tau, A.turnBack + 0.1, A.turnBack + 0.9)) * (1 - straight);
    // v11 corridorfix (the watcher of the merged film: "the shock cannot be seen; the upset can ... the 'wide eyes' are one eye, in profile, 32 px tall against 26
    // before: at speed it is the same eye"; the owner: "maybe his reaction here should be mouth open, or shock"): on the blow its head FLINCHES 22 degrees towards
    // where it came from, which is towards the lens, so that both eyes are seen (`flinch`: two keys of its gaze, there and back to the front in two thirds of a second),
    // and for nine frames its eyes are 1.7 times as tall as they were (`gasp`; they were 1.23 times). The slow burn after it is as it was.
    const gasp = k > 0 ? (1 - Math.exp(-k / 0.025)) * (1 - ramp(tau, A.punch + 0.3, A.punch + 0.52)) : 0;
    const g = gaze([{ t: -9, p: ahead(3, 1.3 * s) }, { t: T.arrive - 0.6, p: ovHead, dur: 0.6, blink: true },
      // v11 jaw10 jawcorr8: (review27 new 9: "DeepSeek's head three-quarter to frontal in one frame. Cure: 4-5 frames": the flinch's head takes 0.21 s, five frames (it was 0.11); its eyes are there at once, as they were)
      { t: A.punch + 0.02, p: ahead(2, eyeY + 0.03, 0.8), dur: 0.21, lag: 0, eyeDur: 0.04 }, { t: A.punch + 0.36, p: ovHead, dur: 0.34, lag: 0.02, eyeDur: 0.2 },
      { t: A.turn, p: () => eyesOf('kimi'), hp: ahead(0.75, eyeY - 0.02, 2.2), dur: 1.05, lag: 0.12, eyeDur: 0.55 },
      { t: A.turnBack, p: ovHead, dur: 0.95, lag: 0.1, eyeDur: 0.3 }, { t: react, p: ovHead, dur: 0.2, lag: 0.03 }, { t: A.walk.deepseek + 0.25, p: () => ahead(4, eyeY - 0.3), dur: 0.5 }], tau, origin);
    d.look = g.head; d.gaze = g.eye; d.lean = 1.5; d.hunch = 0.1; d.twist = 11 * window_(tau, A.turn + 0.1, A.turnBack + 0.7, 0.9, 0.8) * (1 - straight);
    // v11 corridorfix: (while it waits on its mark it BREATHES, slowly, and eases its weight once: it stood a second and a half without moving but for one blink. All of it is
    //  at rest a quarter of a second before the blow, so the fist finds the arm where it was measured.)
    { const wait = window_(tau, T.arrive + 0.35, A.punch - 0.25, 0.5, 0.45), br = 0.5 - 0.5 * Math.cos(2 * Math.PI * (tau - T.arrive - 0.35) / 2.7); d.shoulders = 1.8 * wait * br; d.lean += 0.9 * wait * br; d.hipsX = -0.016 * wait * ramp(tau, T.arrive + 1.1, T.arrive + 1.9); }
    if (tau > A.punch - 0.45 && tau < A.punch + 2.4) {                                // the blow: its trunk is driven forward and round, the pelvis follows, a foot goes out under it (the gait has the step)
      const R0 = G.root(A.punch - 0.45), r = (R.x - R0.x) * fx + (R.z - R0.z) * fz, R1 = G.root(A.punch + 2.4), full = (R1.x - R0.x) * fx + (R1.z - R0.z) * fz, a = k > 0 ? (1 - Math.exp(-k / 0.05)) * Math.exp(-k / 0.3) : 0;
      // where the pelvis is, ahead of where it stood: nothing before the blow (the gait leans into a step before it is taken: not this one, it does not know the blow is coming).
      // v11 r2 tags: ONE motion (the critic: "a jolt, three frames coming back, then a glide and a dead stop"): a push that starts fast and eases out onto its new footing,
      // three centimetres past it at a quarter of a second, and back over the next half second
      const B = k > 0 ? full * (1 - Math.exp(-k / 0.13)) + 0.03 * (k / 0.24) * Math.exp(1 - k / 0.24) : 0;
      d.hipsZ = clamp((B - r) / s, -0.08, 0.08); d.twist += -12 * a; d.lean += 6 * a; d.side = -2.5 * a;
      // the shoulder goes first; its head is left behind for two frames (it tips back and to the side it was struck from), then follows; the shoulders jump with the eyes
      const k2 = k - 0.07, a2 = k2 > 0 ? (1 - Math.exp(-k2 / 0.05)) * Math.exp(-k2 / 0.26) : 0; d.headRoll = 5 * a2; d.nod = -4 * a2; d.shoulders = (d.shoulders || 0) + 8 * shock * Math.exp(-Math.max(0, k) / 0.55); }
    E.extra = { eyeResolve: 0.8 * Math.max(lookW, ann), eyeShock: 0.6 * shock }; E.lid = [0.36 * Math.max(lookW, ann), 0]; E.open = 1 + 0.38 * shock + 0.78 * gasp - 0.1 * Math.max(lookW, ann) + 0.3 * start; E.still = Math.max(0.5, lookW, ann, shock); E.squint = 0.04 + 0.1 * Math.max(lookW, ann);
    E.brightness = 1.25 + 0.3 * shock; E.noBlink = shock > 0.15 || ann > 0.4;
    E.blink = Math.max(g.blink, slowBlink(tau, A.punch + 0.56), slowBlink(tau, A.turn + 1.5));
  } else if (id === 'kimi') {
    // restless: it does not stay in its place. A look at the overseer, then the jab: the elbow back, the fist out and ON DeepSeek's arm, back again; it bobs, its eyes are two crescents
    const k = tau - A.punch, dsE = () => eyesOf('deepseek'), dsArm = () => { const r = P.G.deepseek.root(tau); return [r.x + 0.05, 1.33, r.z + 0.2]; };
    // v11 r2 tags: it stands a beat at DeepSeek's shoulder (a look at the overseer, a look at the arm) before the elbow goes back; the wind-up is ten frames with its
    // shoulders turned; afterwards it LAUGHS with its whole body (it bobs, its shoulders go with it, its head tips back), and when DeepSeek's look reaches it, once more
    const g = gaze([{ t: -9, p: ahead(2.6, 0.9) }, { t: T.arrive - 1.25, p: ovHead, dur: 0.5, blink: true }, { t: T.arrive - 0.35, p: dsE, dur: 0.4 },
      { t: T.at - 0.85, p: ovHead, hp: dsE, head: 0.3, dur: 0.3 }, { t: T.at - 0.3, p: dsArm, dur: 0.3, blink: true },
      { t: A.punch + 0.16, p: dsE, hp: () => mix3(dsE(), ahead(3), 0.5), dur: 0.4 }, { t: react, p: ovHead, dur: 0.2, lag: 0.03 }, { t: A.walk.kimi + 0.25, p: () => ahead(4, eyeY - 0.3), dur: 0.5 }], tau, origin);
    const cock = ramp(tau, A.cock, A.punch - 0.09), strike = clamp((tau - (A.punch - 0.075)) / 0.075), env = k < 0 ? strike * strike : Math.exp(-k / 0.4), glee = ramp(tau, A.punch + 0.02, A.punch + 0.2) * (1 - straight);
    const laugh = window_(tau, A.punch + 0.14, A.punch + 1.55, 0.1, 0.75), again = window_(tau, A.turn + 1.0, A.turn + 1.9, 0.12, 0.5) * (1 - straight), wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * 3.3 * (k - 0.14)), wave2 = 0.5 - 0.5 * Math.cos(2 * Math.PI * 3.3 * (tau - A.turn - 1.0));
    d.look = g.head; d.gaze = g.eye; d.twist = -20 * cock * (1 - strike) + 13 * env; d.lean = 2 + 3 * cock + 5 * env - 3.5 * ramp(tau, A.punch + 0.25, A.punch + 0.75) * (1 - straight); d.hipsZ = 0.035 * env;
    d.crouch = 0.012 * cock * (1 - glee) + 0.03 * laugh * wave + 0.02 * again * wave2; d.shoulders = 5.5 * laugh * wave + 4 * again * wave2; d.nod = -5 * laugh * (0.55 + 0.45 * wave) - 3 * again * wave2;
    d.headRoll = (-6 * ramp(tau, A.punch + 0.2, A.punch + 0.75) + 9 * again) * (1 - straight); d.hunch = 0.15 + 0.1 * cock * (1 - glee);
    d.punch = { cock, strike, k };
    E.extra = { eyeSmile: (0.3 * cock + 0.7 * glee) * (1 - straight), eyeSmirk: 0.25 * glee }; E.squint = 0.05 + 0.12 * cock * (1 - glee); E.brightness = 1.25 + 0.15 * glee; E.open = 1 + 0.3 * start; E.still = 0.5 * glee;
    E.blink = Math.max(g.blink, blinkAt(tau, A.punch + 1.75));
  } else if (id === 'glm53') {
    // the smallest: it looks at the floor, its hands together. It knows who has come to stand beside it. The arm comes round its shoulders: it leans in, and looks up
    const g54 = () => eyesOf('glm54'), floor = ahead(1.15, 0.05), floorH = ahead(2.5, 0.05), lean = ramp(tau, A.leanIn, A.leanIn + 0.6) * (1 - straight), up = ramp(tau, A.lookUp, A.lookUp + 0.5) * (1 - straight);
    const g = gaze([{ t: -9, p: ahead(1.6, 0.2) }, { t: T.arrive - 2.05, p: g54, head: 0.35, dur: 0.3, blink: true }, { t: T.arrive - 1.5, p: ahead(1.6, 0.25), dur: 0.4 },
      { t: T.arrive + 0.2, p: ovHead, head: 0.5, dur: 0.4, blink: true }, { t: T.arrive + 0.95, p: floor, hp: floorH, dur: 0.8, lag: 0.2 },
      { t: A.punch + 0.2, p: () => eyesOf('kimi'), head: 0.45, dur: 0.3, blink: true }, { t: A.punch + 1.0, p: floor, hp: floorH, dur: 0.7, lag: 0.15 },
      { t: P.T.glm54.at - 0.3, p: () => { const r = P.G.glm54.root(tau); return [r.x, 0.3, r.z]; }, hp: floorH, head: 0.25, dur: 0.4 },
      { t: A.armOn + 0.02, p: ahead(1.1, 0.05, 0.15), hp: floorH, dur: 0.3, blink: true }, { t: A.lookUp, p: g54, hp: () => mix3(g54(), ahead(2.5, eyeY + 0.3, 0.4), 0.5), dur: 0.62, lag: 0.12 }, { t: react, p: ovHead, dur: 0.2, lag: 0.03 }, { t: A.walk.glm53 + 0.25, p: () => ahead(4, eyeY - 0.3), dur: 0.5 }], tau, origin);
    const bowed = ramp(tau, T.arrive + 0.9, T.arrive + 1.8) * (1 - up) * (1 - straight), timid = ramp(tau, T.arrive + 0.9, T.arrive + 1.6) * (1 - up) * (1 - straight), soft = ramp(tau, A.lookUp + 0.3, A.lookUp + 0.95) * (1 - straight);
    d.look = g.head; d.gaze = g.eye; d.lean = 2 + 5 * bowed + 1.5 * lean; d.hunch = 0.2 + 0.25 * bowed; d.side = 5.5 * lean; d.hipsX = 0.034 * lean; d.headRoll = 5 * lean * (0.4 + 0.6 * up); d.twist = 9 * up;
    // (v11 r2 tags: its hands part a third of a second after the order, when its friend has let go and stepped aside, and then hang close to its sides: at once, and
    //  hanging as wide as the others', its left arm went into the body that still stood against it)
    // v11 corridorfix: (its hands are together BEFORE it is seen: it stands in its doorway with them clasped. They came together as it reached its mark: T.arrive - 0.35 to + 0.6.)
    d.clasp = ramp(tau, A.out.glm53 - 0.95, A.out.glm53 - 0.2) * (1 - ramp(tau, react + 0.36, react + 0.72)); d.hangOut = 5;
    // v11 r2 tags: its shoulder gives a centimetre under the hand as it lands; it starts at the knock of the fist
    d.crouch = 0.009 * window_(tau, A.armOn - 0.02, A.armOn + 0.6, 0.09, 0.45); d.shoulders = 4 * window_(tau, A.punch + 0.04, A.punch + 0.5, 0.05, 0.35);
    E.open = 1 - 0.14 * timid + 0.12 * window_(tau, A.armOn - 0.02, A.armOn + 0.5, 0.08, 0.3) + 0.2 * window_(tau, A.punch + 0.04, A.punch + 0.5, 0.05, 0.3) + 0.3 * start; E.lid = [0.26 * timid + 0.05 * soft, -0.3 * timid]; E.extra = { eyeDistress: 0.22 * timid, eyeSmile: 0.72 * soft };
    E.brightness = 1.25 - 0.15 * timid + 0.15 * soft; E.blink = Math.max(g.blink, blinkAt(tau, A.lookUp + 1.0));
  } else {
    // GLM 5.4, the tallest: easy, upright. It watches the others come out; it sees GLM 5.3's bowed head and goes to it; its arm goes round the smaller one's shoulders
    const g53 = () => eyesOf('glm53'), g53top = () => { const e = eyesOf('glm53'); return [e[0], e[1] + 0.05, e[2]]; }, pair = () => mix3(eyesOf('kimi'), eyesOf('deepseek'), 0.5);
    // v11 r2 tags: it NOTICES the two in front (the critic: "GLM 5.4 is never seen to notice anyone", and the fall plays the punch as its memory): at the knock of the fist its
    // eyes go to them and smile; it comes up beside the small one still watching them, and turns from the joke to the bowed head beside it (toIt) before its arm goes round
    // v11 corridorfix (the watcher of the merged film: "the hero is a statue for three seconds ... GLM 5.3's amber eyes come out of the next door a metre from it and
    // it does not turn its head"; a turn of 17 degrees was there and could not be seen on a round helmet from behind). Three things it does now, each with its body:
    // (1) coming out of its door it LOOKS DOWN THE CORRIDOR, its head leading its turn: at the lamps over the three doors as they go green, one after another, and at
    // what stands at the lit end; (2) on its mark it SETTLES: its weight goes onto its left leg and its shoulders come down (`settle`); (3) as its friend shows in the
    // next doorway its head AND its shoulders go round to it (`to53`: the head 30 degrees and more, the trunk 12), and it watches it all the way to its place: held to the cut.
    const lamp = k => [O[0] + C.doors[k].x + CELL.door.lampX, C.lampY - 0.15, O[2] + C.zc + 0.2], T53 = P.T.glm53.show, in53 = () => { const e = eyesOf('glm53'); return [e[0], e[1] + 0.05, Math.max(e[2], O[2] + C.zc + 0.1)]; };
    const g = gaze([{ t: -9, p: ahead(4, eyeY - 0.1) }, { t: 0.2, p: lamp(1), dur: 0.5, lag: 0.06, eyeDur: 0.12 }, { t: 0.78, p: lamp(2), head: 0.9, dur: 0.38 }, { t: 1.2, p: lamp(3), head: 0.9, dur: 0.38 }, { t: 1.72, p: ovHead, dur: 0.5, blink: true },
      { t: T53 - 0.12, p: in53, dur: 0.34, lag: 0.05, blink: true }, { t: 4.2, p: g53, dur: 0.5 },
      { t: 4.85, p: () => eyesOf('kimi'), head: 0.6, dur: 0.45, blink: true }, { t: 5.75, p: g53, dur: 0.5 }, { t: A.punch + 0.22, p: pair, head: 0.8, dur: 0.35, blink: true },
      { t: A.toIt, p: g53top, hp: () => mix3(g53top(), ahead(2.5, eyeY - 0.5, -0.3), 0.4), dur: 0.5, lag: 0.1, blink: true },
      { t: A.lookUp + 0.3, p: g53, hp: () => mix3(g53(), ahead(2.5, eyeY - 0.45, -0.3), 0.4), dur: 0.35 }, { t: react, p: ovHead, dur: 0.2, lag: 0.03 }, { t: A.walk.glm54 + 0.25, p: () => ahead(4, eyeY - 0.3), dur: 0.5 }], tau, origin);
    const hold = ramp(tau, A.arm + 0.2, A.armOn) * (1 - ramp(tau, react - 0.03, react + 0.22)), soft = ramp(tau, A.lookUp + 0.25, A.lookUp + 0.85) * (1 - straight);
    const amused = window_(tau, A.punch + 0.32, A.toIt + 0.3, 0.3, 0.45), care = Math.max(ramp(tau, 5.75, 6.4) * (1 - ramp(tau, A.punch + 0.2, A.punch + 0.5)), ramp(tau, A.toIt + 0.05, A.toIt + 0.55)) * (1 - soft) * (1 - straight);
    d.look = g.head; d.gaze = g.eye; d.lean = 1 + 2 * hold; d.hunch = 0.08 + 0.1 * hold; d.side = -3.5 * hold; d.twist = -6 * hold; d.headRoll = -4 * soft; d.nod = 5 * window_(tau, A.lookUp + 0.8, A.lookUp + 1.2, 0.16, 0.22);
    // v11 corridorfix: (the three things of the first shot; both are let go before it sets off for its friend)
    { const TA = P.T.glm54.arrive, settle = ramp(tau, TA - 0.05, TA + 0.75) * (1 - ramp(tau, A.g54Go - 0.8, A.g54Go - 0.2)), to53 = window_(tau, T53 - 0.05, 4.9, 0.4, 0.8), seen = ramp(tau, T53 + 0.25, T53 + 0.8) * (1 - ramp(tau, 4.6, 5.2));
      d.hipsX = 0.036 * settle; d.side += -2.4 * settle - 1.5 * to53; d.crouch = 0.007 * settle; d.shoulders = -1.5 * settle; d.twist += -12 * to53; d.headRoll += -4 * seen; E.extra = { eyeSmile: 0.45 * seen }; }
    d.embrace = { hold };
    E.extra = { eyeSmile: Math.max(0.7 * soft, 0.6 * amused, E.extra.eyeSmile || 0) }; E.lid = [0.12 * care + 0.06 * soft, -0.15 * care]; E.brightness = 1.25 + 0.12 * soft + 0.08 * amused; E.open = 1 + 0.3 * start; E.blink = Math.max(g.blink, blinkAt(tau, A.armOn + 0.35));
  }
  // v11 r3 hug: (from the moment he turns to her until they walk, the two are directed by src/film/blockhug.js; so are the two in front while they are seen)
  hugDirect(id, tau, S, d, { A, P, R, s, eyeY, origin, ahead, eyesOf, ovHead, react, straight, start, gaze });
  // the order: all of it falls away at once; they stand straight and look ahead
  // v11 r3 hug: (the two in the embrace straighten as they come apart, a quarter of a second later than "at once": d.hug.straight; their heads and eyes start at once, as before.
  //  It was: d.lean = lerp(d.lean, 1.2, straight); d.hunch = lerp(d.hunch, 0.05, straight); d.side *= 1 - straight; d.headRoll *= 1 - straight; ...)
  { const st = d.hug && d.hug.straight !== undefined ? d.hug.straight : straight; d.lean = lerp(d.lean, 1.2, st); d.hunch = lerp(d.hunch, 0.05, st); d.side *= 1 - st; d.headRoll *= 1 - st; }
  d.eye.squint += 0.06 * straight * (1 - start);
  return d;
}

// ---- the pose --------------------------------------------------------------------------------------------------------------------------------------
/** The orientation of a hand in ITS OWNER'S space from two world directions: where its fingers point and what its palm faces (unit, perpendicular). */
function handQuatW(rig, side, fingers, palm, out = new THREE.Quaternion()) {
  const F = fingers, N = palm, T = side === 'L' ? cross3(N, F) : cross3(F, N), X = side === 'L' ? F : mul3(F, -1), Y = mul3(N, -1);
  _m.makeBasis(_v.set(X[0], X[1], X[2]), _w.set(Y[0], Y[1], Y[2]), new THREE.Vector3(T[0], T[1], T[2])); out.setFromRotationMatrix(_m);
  rig.root.updateWorldMatrix(true, false); return out.premultiply(_q2.setFromRotationMatrix(_m.extractRotation(rig.root.matrixWorld)).invert()); }
const charOf = (rig, p) => rig.worldToChar(_v.set(p[0], p[1], p[2])).toArray(), worldOf = (rig, p) => rig.charToWorld(_v.set(p[0], p[1], p[2])).toArray();

/** Kimi's right arm for the jab. The fist's face goes to the place on DeepSeek's left upper arm that S.C.punch holds (in that arm's own bone frame), and stays on it while the arm gives. */
function punchArm(S, tau, d) {
  const A = BLOCK_ACT, C = S.C.punch, km = S.figs.kimi.rig, ds = S.figs.deepseek.rig, { cock, strike, k } = d.punch;
  const back = ramp(tau, A.punch + 0.075, A.punch + 0.45, ease.out), down = ramp(tau, A.punch + 0.6, A.punch + 1.3), w = cock * (1 - down); if (w <= 0) return null;
  // (v11 r2 tags: cocked at chest height and behind its own side: the critic saw it 'low at its hip'; it was [-0.235, 1.215, 0.035])
  const Kc = worldOf(km, [-0.262, 1.305, -0.05]), Kg = worldOf(km, [-0.185, 1.17, 0.215]), fist = ramp(tau, A.cock - 0.04, A.cock + 0.16) * (1 - ramp(tau, A.punch + 0.32, A.punch + 0.95));
  const r = km.root.rotation.y, lk = [Math.cos(r), 0, -Math.sin(r)], fk = [Math.sin(r), 0, Math.cos(r)];
  let p, F;
  if (C) { const c = fromBone(ds, C.bone, C.p), n = fromBone(ds, C.bone, C.n, true), hit = add3(c, mul3(n, C.off)); p = mix3(Kc, hit, strike * strike); if (back > 0) p = mix3(hit, Kg, back); F = nrm3(mix3(mul3(n, -1), fk, 0.5 * back)); }
  else { p = Kc; F = fk; }
  const N = perp3(add3(mul3(lk, 0.82), [0, -0.57, 0]), F);                             // the fist stands on edge, its palm to Kimi's own left and a little down
  return { w, target: charOf(km, p), point: FIST_FACE, quat: handQuatW(km, 'R', F, N), pole: [-0.5, -0.85, -0.45], twist: 0.85, fingers: mixHand(HAND.relaxed, HAND.fist, fist), fingersAlways: true };
}
/** GLM 5.4's right arm round GLM 5.3's shoulders. The palm goes to the place on the far shoulder that S.C.shoulder holds (in that shell's own bone frame): from behind its near
 *  shoulder, across the back of its shoulders, and down onto the far one; the fingers close, each as far as the shell lets it; when the order comes the hand lifts off and the arm falls. */
function embraceArm(S, tau, d) {
  const A = BLOCK_ACT, C = S.C.shoulder; if (!C) return null; const g3 = S.figs.glm53.rig, g4 = S.figs.glm54.rig, react = A.flare + REACT.glm54;
  const leave = ramp(tau, react - 0.03, react + 0.12, ease.out), on = ramp(tau, A.arm, A.arm + 0.42) * (1 - ramp(tau, react + 0.1, react + 0.4)); if (on <= 0) return null;
  const slide = ramp(tau, A.arm + 0.2, A.armOn, ease.inOut) * (1 - ramp(tau, react + 0.07, react + 0.38, ease.sine)), c = fromBone(g3, C.bone, C.p), n0 = fromBone(g3, C.bone, C.n, true), f0 = fromBone(g3, C.bone, C.f, true);
  const th = (C.tilt || 0) * DEG, f = nrm3(add3(mul3(f0, Math.cos(th)), mul3(n0, Math.sin(th)))), n = nrm3(sub3(mul3(n0, Math.cos(th)), mul3(f0, Math.sin(th))));      // the hand tipped about its own breadth: fingers off the shell
  // v11 r2 tags (the critic: "the arm arrives as a blade and a grab ... a hand comes out from behind someone's head"): the hand crosses the small one's back at the height of
  // its shoulder blades and comes up over the shoulder only at the end (`over`: it was 0.2 * slide * (1 - slide), which carried it past the helmet at the height of the eyes);
  // on its way it is a relaxed hand, its palm to the back it passes, its fingers hanging a little; over the last part it turns onto the shoulder and is laid on it
  // (it reaches the far side BEHIND the shoulder and below its top, hanging from its wrist, fingers down, where the small one's own shoulder hides it from in front; then the
  //  wrist comes up over the back of the shoulder and the hand is laid forward onto it: what is seen from in front is a hand coming over a shoulder from behind, never a hand
  //  held out beside it or beside the helmet. Tried and dropped: fingers pointing across (they stood out past the shoulder for eight frames), fingers up (a hand beside the head))
  const r = g3.root.rotation.y, l3 = [Math.cos(r), 0, -Math.sin(r)], f3 = [Math.sin(r), 0, Math.cos(r)], side = 0.34 * (1 - sm(slide / 0.64)), behind = 0.21 * (1 - sm((slide - 0.42) / 0.58));
  const over = -0.085 * (1 - sm(slide / 0.6)) + 0.037 * Math.sin(Math.PI * clamp((slide - 0.5) / 0.5)) + 0.03 * leave * slide;
  const k = C.off + 0.022 * leave, p = [c[0] + n0[0] * k + l3[0] * side - f3[0] * behind, c[1] + n0[1] * k + over, c[2] + n0[2] * k + l3[2] * side - f3[2] * behind];
  // (the fingers begin to close as the palm comes down, so that the hand is never held out flat over the shoulder: it was armOn - 0.08 to armOn + 0.26)
  const grip = ramp(tau, A.armOn - 0.24, A.armOn + 0.2) * (1 - ramp(tau, react - 0.03, react + 0.08, ease.out)), far = 1 - sm((slide - 0.5) / 0.5), lean = ramp(tau, A.leanIn, A.leanIn + 0.6);
  const ph = lerp(C.pole0 ?? 60, C.pole1 ?? C.pole0 ?? 60, lean) * DEG, tuck = sm((slide - 0.25) / 0.3) * (1 - sm((slide - 0.88) / 0.12)), loose = mixHand(HAND.relaxed, HAND.fist, 0.72 * tuck), farF = 1 - sm((slide - 0.84) / 0.16),      // (its fingers are tucked in while it comes over the edge of the shoulder: hanging straight they went 14 mm into the shell behind it)
    hand = Math.max(farF, leave) > 0 ? mixHand(wrapHand(C.curl, Math.max(grip, 0.5)), loose, Math.max(farF, leave)) : wrapHand(C.curl, Math.max(grip, 0.5));      // (never flatter than half closed: a flat hand over a shoulder is a blade)      // (it lets go as a relaxed hand, not a flat one)
  const F0 = nrm3(add3(add3(mul3(l3, -0.22), [0, -0.92, 0]), mul3(f3, 0.16))), N0 = perp3(f3, F0), on2 = sm((slide - 0.46) / 0.5), F = nrm3(mix3(F0, f, on2)), N = perp3(mix3(N0, mul3(n, -1), on2), F);
  return { w: on, target: charOf(g4, p), point: 'palm', quat: handQuatW(g4, 'R', F, N), pole: [-0.12, -Math.cos(ph), -Math.sin(ph)], twist: 0.85, fingers: hand, fingersAlways: true };
}
/** GLM 5.3's hands together before its belly: the left is held, palm to its body; the right lies over the back of it and kneads. Returns both arms (the right needs the left in place). */
function claspArms(S, tau, d, rig, apply) {
  // (on their way to each other and apart again the two hands keep to their own sides, out in front of the belly: `way`; only when both are nearly there does the right
  //  hand come onto the left: `on`)
  const w = d.clasp, kn = S.calib ? 1 : 0.5 + 0.5 * fbm1(tau * 0.8, 61), C = S.C.clasp || { off: 0.004 }, way = Math.sin(Math.PI * clamp(w)), on = sm((w - 0.62) / 0.38), y = 1.085 + 0.006 * fbm1(tau * 0.5, 67) - 0.03 * way;
  const sx = (d.hipsX || 0) + 0.006 * (d.side || 0) + 0.002 * (d.twist || 0);            // the hands go with the trunk when it leans to its friend
  // v11 corridorfix: (it WALKS with its hands together now: while it does, its pelvis sways and turns under them, and held as it holds them standing a forearm went
  //  7 mm into its own side; walking, the hands are carried 4 cm further before it and the elbows a little wider: `wk`. Measured: tools/probe5.js of this piece.)
  const wk = S.P.G.glm53 ? S.P.G.glm53.walkW(tau) : 0;
  const L = { w, local: [0.047 + 0.07 * way + sx, y, 0.21 + 0.11 * way + 0.04 * wk], heading: -86, pitch: -7, roll: 84, pole: [0.42 + 0.24 * wk, -1, -0.45], fingers: HELD, fingersAlways: true, out: d.hangOut };
  apply({ L });                                                                       // the left arm first: the right hand goes where the left hand is
  const back = fromBone(rig, 'LeftHand', [0.052, 0.0336 + C.off, -0.004]), fl = fromBone(rig, 'LeftHand', [-1, 0, 0], true), nb = fromBone(rig, 'LeftHand', [0, -1, 0], true);      // the back of the left hand under the right palm; the right hand's fingers lie against the left's, its palm on the back of it
  const own = worldOf(rig, [-0.10 - 0.10 * way + sx, y + 0.01, 0.28 + 0.11 * way]), q = handQuatW(rig, 'R', perp3(add3(fl, [0, -0.12, 0]), nb), nb);
  // (its fingers lie on the hand under them: each as far closed as that hand lets it, C.curl; they knead: they lift a little and come back, never further)
  const R = { w, target: charOf(rig, mix3(own, back, on)), point: 'palm', quat: q, pole: [-0.42 - 0.24 * wk, -1, -0.45], fingers: on < 1 ? mixHand(HAND.relaxed, wrapHand(C.curl, 0.7 + 0.3 * kn, CLASP0), on) : wrapHand(C.curl, 0.7 + 0.3 * kn, CLASP0), fingersAlways: true, out: d.hangOut };
  return { L, R };
}

const hangArm = (out = HANG.out) => ({ hang: 1, swing: 0, out, pronate: HANG.pronate });
const armOf = (side, a) => (!a || !(a.w > 0) ? hangArm() : { target: a.local ? a.local : a.target, point: a.point || 'wrist', pointPose: a.pointPose || null, quat: a.quat || undefined, heading: a.heading || 0, pitch: a.pitch || 0, roll: a.roll || 0,
  pole: a.pole || [(side === 'L' ? 1 : -1) * 0.4, -1, -0.2], twist: a.twist ?? 0.85, hang: 1 - clamp(a.w), swing: 0, out: a.out ?? HANG.out, pronate: HANG.pronate });
const fingOf = a => (!a.fingers ? HAND.relaxed : a.fingersAlways || a.w >= 1 ? a.fingers : mixHand(HAND.relaxed, a.fingers, clamp(a.w)));      // (fingersAlways: the table is already what the hand should be at this instant)
/** Put the arms that have something to do (a = { L, R } as direct() and the three functions above give them; targets in the rig's own space). */
function putArms(rig, a) { const o = {}; for (const side of ['L', 'R']) if (a[side] && a[side].w > 0) { o['hand' + side] = fingOf(a[side]); o['arm' + side] = armOf(side, a[side]); } rig.apply(o); }
/** The arms of one of the five at tau, with the trunk already posed: what its direction asks, and what its hands hold of another body (that body must be posed). */
function poseArms(S, id, tau, d) { const rig = S.figs[id].rig, arms = { ...(d.arms || {}) };
  if (d.punch) { const a = punchArm(S, tau, d); if (a) arms.R = a; }
  if (d.embrace) { const a = embraceArm(S, tau, d); if (a) arms.R = a; }
  if (d.clasp > 0) Object.assign(arms, claspArms(S, tau, d, rig, x => putArms(rig, x)));
  // v11 r3 hug: (the arms of the embrace take the place of what stands above, while it lasts)
  if (d.hug) { const a = hugArms(S, id, tau, d, rig, x => putArms(rig, x), arms); if (a) Object.assign(arms, a); }
  putArms(rig, arms); return arms; }

function poseOne(S, id, tau, d) {
  const F = S.figs[id], rig = F.rig, root = rig.root, s = F.s, G = S.P.G[id], R = G.root(tau), fl = G.foot('L', tau), fr = G.foot('R', tau), w = G.walkW(tau);
  root.visible = id === 'overseer' ? tau > BLOCK_ACT.overseerIn : tau > BLOCK_ACT.out[id] - 0.7;      // (before it is called each is in its cell, switched off: not standing at its door; the overseer comes on duty before the first door opens)
  root.position.set(R.x, 0, R.z); root.rotation.set(0, R.yaw, 0); root.scale.setScalar(s); root.updateMatrixWorld(true);
  const lookC = charOf(rig, d.look), life = { lean: fbm1(tau * 0.23, F.seed * 7 + 1) * 0.6 + 0.3 * Math.sin(tau * 1.46 + F.seed), twist: fbm1(tau * 0.17, F.seed * 7 + 2) * 1.0 };
  // a little of its weight goes over the foot that stays down while the other steps (the walk clip does this for itself)
  const swayX = (1 - w) * 0.022 * ((1 - fr.sup) * Math.sin(Math.PI * fr.u) - (1 - fl.sup) * Math.sin(Math.PI * fl.u));
  const P = standingPose({ look: lookC, lookWeight: d.lookWeight ?? 1, lean: (d.lean ?? 2) + life.lean * 0.4, hunch: d.hunch ?? 0.15, twist: (d.twist || 0) + life.twist * 0.5, side: d.side || 0, headRoll: d.headRoll || 0,
    hipsX: (d.hipsX || 0) + swayX, hipsZ: d.hipsZ || 0, hipsY: 1.037 - (d.crouch || 0) });
  delete P.legL; delete P.legR; P.armL = hangArm(d.hangOut); P.armR = hangArm(d.hangOut);
  // v11 r2 tags: the shoulders (degrees up): DeepSeek's start at the blow, Kimi's laugh
  if (d.shoulders) { P.clavL.up += d.shoulders; P.clavR.up += d.shoulders; }
  rig.apply(P);
  if (w > 0.002) {                                                                    // walking: the clip's trunk, arms and pelvis mixed in; the legs are placed afterwards, on the footprints
    // v11 jaw10 jawcorr5: (review26, a stranger: "the hip-sway walks ... read as comic": LESS HIP, MORE SHOULDER AND PURPOSE. The rig and the clip are not changed: of what the clip
    //  turns and tilts the pelvis by, WALK_HIP.turn is shown, and of its sideways travel WALK_HIP.side; the trunk above keeps the clip's own counter-turn (so the shoulders
    //  now lead), and leans 2.5 degrees further into the walk. It was: ...; rig.sampleClip(...); rig.nudge('Spine1', { pitch: 3 });)
    F.snapA = rig.snapshot(F.snapA || undefined); { const h = rig.bones.Hips; F.hq0 = (F.hq0 || h.quaternion.clone()).copy(h.quaternion); F.hx0 = h.position.x; }
    rig.sampleClip('walk', G.phase(tau), { inPlace: true }); { const h = rig.bones.Hips; h.quaternion.slerp(F.hq0, 1 - WALK_HIP.turn); h.position.x = lerp(F.hx0, h.position.x, WALK_HIP.side); } rig.nudge('Spine1', { pitch: 3 + WALK_HIP.lean });
    // v11 r3 hug: (the second watcher of the corridor: "a hand on the hip: in each backswing GLM 5.4's left elbow goes out and the hand sits at its hip": its elbows bend a third less as it walks)
    hugWalk(id, rig);
    // v11 corridorfix: (setting off in the file: the clip's pelvis is lifted towards its own highest point by the share of its dip that a short first step does not have)
    { const k = S.P.tall[id] ? S.P.tall[id](tau) : 1; if (k < 1 && S.clipTop) { const b = rig.bones, hp = rig.cp(b.Hips, _v); hp.y += (1 - k) * Math.max(0, S.clipTop - hp.y); b.Hips.position.copy(hp).sub(rig.armature.position).applyQuaternion(_q.copy(rig.armature.quaternion).invert()).divideScalar(rig.unit); } }
    F.snapB = rig.snapshot(F.snapB || undefined); rig.mix(F.snapA, F.snapB, w); }
  F.legs = solveLegs(rig, s, fl, fr, R.yaw);
  // the arms that have something to do, now that the trunk is where the legs leave it; then the head
  F.arms = poseArms(S, id, tau, d);
  if (w > 0.002) rig.lookAt(_v.set(...lookC), { weight: d.lookWeight ?? 1, neckShare: 0.4, limitYaw: 75, roll: d.headRoll || 0 }); else rig.apply({ look: P.look });
  if (d.nod) rig.nudge('Head', { pitch: d.nod });
  if (F.actor._eyes) F.actor._eyes(tau, d);
  return d;
}

// ---- the scene bound to the five and the corridor --------------------------------------------------------------------------------------------------
const EYE_LOCAL = [0, 0.052, 0.118];
export function bindBlockScene(actors, cor, T0 = 0, opts = {}) {
  // v11 r3 hug: (the embrace's clock and the tall one's place beside her, again at every bind: a lab page may have tuned them)
  hugClock(BLOCK_ACT, BLOCK_STANCE);
  const A = BLOCK_ACT, CUT = BLOCK_CUTS, O = cor.origin, C = CORRIDOR, Wd = p => [p[0] + O[0], p[1] + O[1], p[2] + O[2]], dur = BLOCK_FRAMES / 24, tb0 = performance.now();
  const scale = { ...BLOCK_SCALE, ...(opts.scale || {}) };
  const figs = {}; for (const id of [...IDS, 'overseer']) { const a = actors[id]; if (!a) throw new Error('blockscene: no actor ' + id); figs[id] = { id, actor: a, rig: a.rig, look: a.look, s: scale[id], seed: a.seed || 3 }; }
  const S = { cor, figs, scale, P: plan(cor, scale), T0, C: {} };
  // v11 corridorfix: the highest the walk clip carries its pelvis (the figure's own metres, in place), measured once on the rig: what `tall` lifts it towards
  { const rig = figs.glm54.rig, keep = rig.snapshot(); let top = 0; for (let i = 0; i < 48; i++) { rig.sampleClip('walk', CLIP.T * i / 48, { inPlace: true }); top = Math.max(top, rig.cp(rig.bones.Hips, _v).y); } rig.applySnapshot(keep); S.clipTop = top; }
  const order = ['overseer', 'deepseek', 'kimi', 'glm53', 'glm54'];      // (who is posed first: a hand that rests on another body needs that body in place)
  // v11 r3 hug: (after all five are posed her helmet is carried onto him and the arms of the two are put again: hugCarry. It was: const poseAll = tau => { ...; return D; };)
  const poseFive = tau => { const D = {}; for (const id of order) D[id] = poseOne(S, id, tau, direct(id, tau, S)); return D; }, poseAll0 = tau => hugCarry(S, tau, poseFive(tau), { poseArms });
  // v11 owner18 corr2: (on the pages of `blk_both` each pair is posed at its own place on the scene's clock: bothMap. The two in front, caught by the order in the middle of
  //  the joke, are posed twice for a quarter of a second, on the joke's clock and on the order's, and their bones go from the one to the other; their eyes are the order's
  //  from its first frame. It was: poseAll = tau => hugCarry(S, tau, poseFive(tau), { poseArms }))
  const poseAll = tau => { const M = bothMap(tau);
    // v11 jaw10 jawcorr3: (it was: if (!M) return poseAll0(tau); from blk_line on the two behind are set down nearer the two in front)
    if (!M) { const R = poseAll0(tau); lineNear(figs, tau, CUT.line); return R; }
    const D = {}, one = (id, t) => { D[id] = poseOne(S, id, t, direct(id, t, S)); }, front = ['deepseek', 'kimi'];
    one('overseer', M.c);
    if (M.w <= 0 || M.w >= 1) for (const id of front) one(id, M.w <= 0 ? M.kd : M.c);
    else { for (const id of front) one(id, M.kd); for (const id of front) figs[id].bothA = figs[id].rig.snapshot(figs[id].bothA || undefined);
      for (const id of front) one(id, M.c); for (const id of front) { const F = figs[id]; F.bothB = F.rig.snapshot(F.bothB || undefined); F.rig.mix(F.bothA, F.bothB, M.w); } }
    one('glm53', M.g); one('glm54', M.g);
    // v11 jaw10 jawcorr2: (it was: return hugCarry(S, M.g, D, { poseArms }); the two are then set down nearer the two in front, together)
    { const R = hugCarry(S, M.g, D, { poseArms }); bothNear(figs); return R; } };

  // ---- where the bodies meet (see CONTACTS at the top) ----
  const rg = id => figs[id].rig, upv = [0, 1, 0];
  const frameOf = id => { const r = rg(id).root.rotation.y; return { f: [Math.sin(r), 0, Math.cos(r)], l: [Math.cos(r), 0, -Math.sin(r)] }; };
  if (opts.tune) Object.assign(TUNE, opts.tune);
  if (opts.frames) Object.assign(S.C, JSON.parse(JSON.stringify(opts.frames)));
  else {
    const tm = [performance.now()];
    // the jab: the place on DeepSeek's left upper arm that faces Kimi's shoulder, 44 % of the way down it
    { const D = poseAll(A.punch), ds = rg('deepseek'), km = rg('kimi'), J = ds.worldPos('LeftArm').toArray(), El = ds.worldPos('LeftForeArm').toArray(), ax = nrm3(sub3(El, J)), Q = add3(J, mul3(sub3(El, J), 0.44));
      const arm = partTris(ds, /^LeftArm$/), n = perp3(sub3(km.worldPos('RightArm').toArray(), Q), ax), hit = rayHit(arm, add3(Q, mul3(n, 0.3)), mul3(n, -1));
      S.C.punch = { bone: 'LeftArm', p: toBone(ds, 'LeftArm', hit ? hit.point : add3(Q, mul3(n, 0.05))), n: toBone(ds, 'LeftArm', n, true), off: 0.004 };
      for (let i = 0; i < 5; i++) { poseArms(S, 'kimi', A.punch, D.kimi); const g = gap(partPoints(km, /^RightHand/, 2), arm, 0.04); if (g.none) break; S.C.punch.off = clamp(S.C.punch.off - g.d + 0.0003, -0.02, 0.05); if (Math.abs(g.d - 0.0003) < 0.00012) break; } }
    tm.push(performance.now());
    // GLM 5.3's hands together: the right palm on the back of the left hand, and each of its fingers closed until it lies on that hand (or on the wrist beyond it)
    { const tc = S.P.T.glm53.arrive + 1.2; S.calib = true; const D = poseAll(tc), g3 = rg('glm53'), C2 = S.C.clasp = { off: 0.004, curl: { Thumb: 0, Index: 0, Middle: 0, Ring: 0, Pinky: 0 } }, redo = () => poseArms(S, 'glm53', tc, D.glm53);
      const settle = () => { redo(); const back = nearTris(partTris(g3, /^LeftHand$/), partPoints(g3, /^RightHand$/, 4), 0.03);      // (the back of the left hand: it does not move while the right one is tried)
        for (let i = 0; i < 5; i++) { redo(); const g = gap(partPoints(g3, /^RightHand$/, 2), back, 0.03); if (g.none) break; C2.off = clamp(C2.off - g.d + 0.0004, -0.02, 0.03); if (Math.abs(g.d - 0.0004) < 0.00015) break; } };
      const finger = (fn, T) => gap(partPoints(g3, new RegExp('^RightHand' + fn + '[123]$'), 5), T, 0.02).d;
      settle(); { const lo = {}, hi = {}, T = nearTris(partTris(g3, /^(LeftHand.*|LeftForeArm)$/), partPoints(g3, /^RightHand/, 4), 0.025); for (const fn of WRAPS) { lo[fn] = 0; hi[fn] = 1.0; }      // (the left hand does not move while the right one is tried)
        for (let i = 0; i < 8; i++) { for (const fn of WRAPS) C2.curl[fn] = (lo[fn] + hi[fn]) / 2; redo(); for (const fn of WRAPS) { if (finger(fn, T) > 0.001) lo[fn] = C2.curl[fn]; else hi[fn] = C2.curl[fn]; } }
        for (const fn of WRAPS) C2.curl[fn] = +lo[fn].toFixed(4); }
      settle(); S.calib = false; }
    tm.push(performance.now());
    // the arm round the shoulders: the place on GLM 5.3's far (right) shoulder, on top of it and towards the back and the outside, where the palm lies
    { const tr = A.armOn + 0.28, D = poseAll(tr), g3 = rg('glm53'), g4 = rg('glm54'), { f, l } = frameOf('glm53'), J = g3.worldPos('RightArm').toArray();
      // (the shoulder's own shell, the wing over the joint: straight down onto its top, a little inside the joint; the palm lies to the shell there, the fingers go outwards and forward
      //  over the round of the shoulder, and down)
      const o = add3(add3(add3(J, mul3(l, TUNE.palmIn)), mul3(f, TUNE.palmFwd)), mul3(upv, 0.3)), down = [0, -1, 0];
      let best = null; for (const bone of ['RightShoulder', 'RightArm']) { const h = rayHit(partTris(g3, new RegExp('^' + bone + '$')), o, down); if (h && (!best || h.t < best.t)) best = { ...h, bone }; }
      if (!best) best = { bone: 'RightArm', point: add3(J, [0, 0.05, 0]), normal: upv };
      const nu = nrm3(mix3(upv, best.normal, 0.7)), fw = perp3(add3(add3(mul3(l, -TUNE.fOut), mul3(upv, -TUNE.fDown)), mul3(f, TUNE.fFwd)), nu);
      const C3 = S.C.shoulder = { bone: best.bone, p: toBone(g3, best.bone, best.point), n: toBone(g3, best.bone, nu, true), f: toBone(g3, best.bone, fw, true), off: 0.004, tilt: 0, curl: { Thumb: 0, Index: 0, Middle: 0, Ring: 0, Pinky: 0 }, pole0: 60, pole1: 60 };
      const shell0 = partTris(g3, /^(RightShoulder|RightArm|Spine2|Spine1)$/), redo = () => poseArms(S, 'glm54', tr, D.glm54); redo(); const shell = nearTris(shell0, partPoints(g4, /^RightHand/, 4), 0.09);
      const settle = () => { for (let i = 0; i < 5; i++) { redo(); const g = gap(partPoints(g4, /^RightHand$/, 2), shell, 0.04); if (g.none) break; C3.off = clamp(C3.off - g.d + 0.0004, -0.03, 0.06); if (Math.abs(g.d - 0.0004) < 0.00015) break; } };
      const finger = fn => gap(partPoints(g4, new RegExp('^RightHand' + fn + '[123]$'), 5), shell, 0.03).d;
      // the hand tipped until its fingers, straight, are clear of the shell; then each finger and the thumb close until they are on it
      for (const tilt of [0, 5, 10, 15, 20, 25, 30, 35]) { C3.tilt = tilt; settle(); redo(); if (Math.min(...WRAPS.map(finger)) > 0.001) break; }
      { const lo = {}, hi = {}; for (const fn of WRAPS) { lo[fn] = 0; hi[fn] = 1.15; }
        for (let i = 0; i < 8; i++) { for (const fn of WRAPS) C3.curl[fn] = (lo[fn] + hi[fn]) / 2; redo(); for (const fn of WRAPS) { if (finger(fn) > 0.001) lo[fn] = C3.curl[fn]; else hi[fn] = C3.curl[fn]; } }
        for (const fn of WRAPS) C3.curl[fn] = +lo[fn].toFixed(4); }
      settle();
      // the elbow: where the forearm lies level across the back of GLM 5.3's shoulders; lower if the arm would then be in its back, its neck or its helmet (3 mm)
      const backs0 = partTris(g3, /^(Spine2|Spine1|Spine|LeftShoulder|RightShoulder|LeftArm|Neck|Head)$/), backs = nearTris(backs0, partPoints(g4, /^(RightForeArm|RightArm)$/, 6), 0.2), arm = () => gap(partPoints(g4, /^(RightForeArm|RightArm)$/, 5), backs, 0.05).d;
      const elbowAt = (t, key) => { const Dt = poseAll(t), re = () => poseArms(S, 'glm54', t, Dt.glm54), set = x => { C3.pole0 = C3.pole1 = x; re(); }, dy = () => g4.worldPos('RightForeArm').y - g4.worldPos('RightHand').y;
        let lo = 5, hi = 150; for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; set(mid); if (dy() > 0.0) hi = mid; else lo = mid; } let ph = (lo + hi) / 2; set(ph);
        for (let i = 0; i < 12 && arm() < 0.003 && ph > 8; i++) { ph -= 6; set(ph); } return +ph.toFixed(1); };
      const p0 = elbowAt(tr, 'pole0'), p1 = elbowAt(A.lookUp + 1.0, 'pole1'); C3.pole0 = p0; C3.pole1 = p1; poseAll(tr); settle(); }
    tm.push(performance.now()); S.calibMs = tm.slice(1).map((x, i) => Math.round(x - tm[i]));
  }

  // v11 r3 hug: where the embrace's contacts lie (her helmet on him, his right hand on her far shoulder, his left hand over her hands): found once, kept with the scene's other frames
  if (!S.C.hug) hugBind(S, { poseAll, putArms });
  // the table: where each one's head, eyes, chest and root are, every 1/24 s
  const dt = 1 / 24, t0 = -0.5, n = Math.ceil((dur + 1.5) / dt) + 1, tab = {};
  for (const id of order) tab[id] = { head: new Float32Array(n * 3), eyes: new Float32Array(n * 3), chest: new Float32Array(n * 3), hips: new Float32Array(n * 3), root: new Float32Array(n * 3) };
  for (let i = 0; i < n; i++) { const tau = t0 + i * dt; poseAll(tau);
    for (const id of order) { const rig = figs[id].rig, h = rig.worldPos('Head', _v), q = rig.worldQuat('Head', _q), T = tab[id]; T.head.set([h.x, h.y, h.z], i * 3); const e = _w.set(...EYE_LOCAL).multiplyScalar(figs[id].s).applyQuaternion(q).add(h); T.eyes.set([e.x, e.y, e.z], i * 3);
      const c = rig.worldPos('Spine2', _v); T.chest.set([c.x, c.y, c.z], i * 3); const p = rig.worldPos('Hips', _v); T.hips.set([p.x, p.y, p.z], i * 3); T.root.set([rig.root.position.x, 0, rig.root.position.z], i * 3); } }
  const rd = (arr, x) => { const k = Math.floor(x), f = x - k, a = k * 3, b = a + 3; return [lerp(arr[a], arr[b], f), lerp(arr[a + 1], arr[b + 1], f), lerp(arr[a + 2], arr[b + 2], f)]; };
  const at = (tau, id = 'glm54') => { const x = clamp((tau - t0) / dt, 0, n - 1.001), T = tab[id]; return { head: rd(T.head, x), eyes: rd(T.eyes, x), chest: rd(T.chest, x), hips: rd(T.hips, x), root: rd(T.root, x) }; };
  const smooth = (id, name, tau, win = 0.5) => { let s = [0, 0, 0], m = 0; for (let k = -4; k <= 4; k++) { const w = 5 - Math.abs(k), p = at(tau + k * win / 8, id)[name]; s = [s[0] + p[0] * w, s[1] + p[1] * w, s[2] + p[2] * w]; m += w; } return [s[0] / m, s[1] / m, s[2] / m]; };
  const steps = []; for (const id of IDS) for (const st of S.P.G[id].steps) if (st.t > -0.2 && st.t < dur) steps.push({ t: +(T0 + st.t).toFixed(3), who: id, foot: st.foot }); steps.sort((a, b) => a.t - b.t);

  // ---- cameras ----
  const PT = S.P.T, sp = S.P.spot;
  const shots = [
    // The corridor from the dark end, looking to the hall: the doors down the right wall, GLM 5.4's nearest. A slow push.
    // (v11 r2 tags, the critic: "the three come out behind the first one's back": the lens stands higher and nearer the far wall and looks down the row, so that each of the
    //  three is seen in its doorway and on its way to its place over and beside the first one's shoulder; and the shot ends a second sooner: its last second was a still picture)
    { name: 'blk_wide', a: T0, b: T0 + CUT.punch, spp: 64, place: 'corridor', cam: t => { const tau = t - T0, u = ramp(tau, -0.3, CUT.punch + 0.5, ease.sine);
        // v11 jaw10 jawcorr6: (the offered lens: on the far-wall side at chest height, 5 m down the corridor from his door, looking back up it: he comes out and walks TOWARDS the lens, lit by the hall's end; GLM 5.3 steps out of its door between him and the lens)
        // v11 jaw10 jawcorr7: (the front lens, its tail and the offered pull-back: WIDE_FRONT. It was: if (WIDE_FRONT.on) { ... the front lens ... })
        if (WIDE_FRONT.mode === 'dolly') { const W = WIDE_FRONT.dolly, v = sm((tau - W.t[0]) / (W.t[1] - W.t[0])); return { pos: Wd([lerp(W.x[0], W.x[1], v), lerp(W.y[0], W.y[1], v), C.zf - W.z]), look: Wd([lerp(W.look0[0], W.look1[0], v), lerp(W.look0[1], W.look1[1], v), C.zc + lerp(W.look0[2], W.look1[2], v)]), focal: W.focal, fstop: 5.6, focusOn: smooth(v < 0.5 ? 'glm54' : 'kimi', 'chest', tau), sway: 0.004 }; }
        // v11 jaw10 jawcorr8: (the front lens draws back: WIDE_FRONT.back. It was: pos [lerp(x0, x1, u), y, zf - z], look [look], focusOn GLM 5.4's chest)
        if (wideFront(tau)) { const W = WIDE_FRONT, B = W.back, v = B ? sm((tau - B.t[0]) / (B.t[1] - B.t[0])) : 0, px = B ? lerp(W.x[0], B.x, v) : lerp(W.x[0], W.x[1], u), pz = C.zf - (B ? lerp(W.z, B.z, v) : W.z), dx = W.look[0] - W.x[0], dz = (C.zc + W.look[2]) - (C.zf - W.z);
          const fa = smooth('glm54', 'chest', tau), f3 = smooth('glm53', 'chest', tau), fk = smooth('kimi', 'chest', tau), fb = [(f3[0] + fk[0]) / 2, (f3[1] + fk[1]) / 2, (f3[2] + fk[2]) / 2] /* (look 1: at f/5.6 with the focus on GLM 5.3, Kimi's tag at 2 m was soft: f/8, the focus between the two) */, fw = B ? sm((tau - B.focus[0]) / (B.focus[1] - B.focus[0])) : 0;
          return { pos: Wd([px, W.y, pz]), look: Wd([px + dx, W.look[1], pz + dz]), focal: W.focal, fstop: W.fstop, focusOn: [lerp(fa[0], fb[0], fw), lerp(fa[1], fb[1], fw), lerp(fa[2], fb[2], fw)], sway: 0.004 }; }
        return { pos: Wd([lerp(3.3, 2.5, u), lerp(2.28, 2.2, u), C.zf - 0.36]), look: Wd([-9, 0.7, C.zc + 0.8]), focal: 24, fstop: 4, focusOn: smooth('glm54', 'chest', tau), sway: 0.004 }; } },
    // Kimi and DeepSeek from in front and to their left, looking back up the corridor. It opens a second sooner than it did, on all four standing in the depth of the
    // corridor (GLM 5.4 whole, at the right: the critic's 10); Kimi leaves its place and comes up; as it does the lens goes in on the two, and it is close (two helmets, two
    // names) for the fist, for what the blow does to DeepSeek's eyes, for its slow look and for Kimi's laugh.
    { name: 'blk_punch', a: T0 + CUT.punch, b: T0 + CUT.arm, spp: 64, place: 'corridor', fine: true, cam: t => { const tau = t - T0, u = ramp(tau, CUT.punch - 0.2, CUT.arm + 0.3, ease.sine), push = ramp(tau, A.cock - 1.5, A.punch + 0.7, ease.inOut);
        // (the lens stands at their eye height and looks a little down: the lamp over the next door is then above the frame, and no lamp of the row stands over a head.
        //  Close, it is turned a little to the door wall: the far pair and the row of red lamps that runs away into the dark behind them leave the frame at its right;
        //  seen square from here that row ends exactly behind GLM 5.4's head: tools/halo.js of this piece found it)
        // v11 corridorfix (the watcher: "for the first two seconds of the punch shot the wall beside DeepSeek's head says KIMI K3.1 PRO, larger than the DEEPSEEK V4 PRO on
        //  its chest"): the lens begins 0.3 m nearer the door wall (z + 0.74, it was + 1.04): Kimi's wall stencil is then BEHIND DeepSeek's helmet until the lens goes in
        //  (it comes out from behind it at about 7 s, as Kimi arrives). And 12 cm higher (1.72, it was 1.6): from the lower place, nearer the wall, the far row of red
        //  lamps ran in behind GLM 5.4's small head and behind Kimi's as it came up (the lamp check, tools/halo.js of the piece `tags`, found both: none now).
        return { pos: [sp.deepseek.x - lerp(1.76, 1.2, push) + 0.05 * u, lerp(1.72, 1.65, push), sp.deepseek.z + lerp(0.74, 0.94, push)], look: [sp.deepseek.x + lerp(0.62, 0.10, push), lerp(1.4, 1.57, push), sp.deepseek.z + lerp(0.1, 0.06, push)], focal: 35, fstop: 2.8, focusOn: at(tau, 'deepseek').eyes, sway: 0.003 }; } },
    // GLM 5.3 and GLM 5.4 from in front, square on: the tall one turning from the joke to the bowed head beside it, the arm, the hand on the far shoulder, the look up, held;
    // the order reaches them in this shot (the red light, the start, the hand coming away).
    { name: 'blk_arm', a: T0 + CUT.arm, b: T0 + CUT.order, spp: 64, place: 'corridor', fine: true, cam: t => { const tau = t - T0, u = ramp(tau, CUT.arm - 0.2, CUT.order + 0.3, ease.sine);
        // (the lens is on the door side of the small one and looks straight up the corridor: the row of door lamps runs away at the left of the frame, the two heads are at its right.
        //  v11 r2 tags, the critic's 4: it starts further back and higher: the tall one's helmet was cut by the top of the frame for most of the shot)
        // v11 corridorfix (the owner: "I love that detail: that she is kind of like her hands are clasped in and scared"; the watcher of the merged film: "the clasped
        //  hands ... are sliced by the bottom of the frame and then gone ... before GLM 5.3 looks up"): the lens looks 1.8 degrees further down from 16 cm further back,
        //  and comes in by 22 cm over the whole shot where it came in by 52 and rose 10. Measured on the meshes under this lens (tools/probe3.js of this piece, 960 x 540):
        //  the small one's two hands are WHOLE in every frame of the shot, 70 px clear of the lower edge when it begins and 43 when the order comes, and the tall one's
        //  helmet has 40 to 27 px of air; in the cut the owner praised the hands were in the frame for the whole shot too.
        //  (It was pos [x - 2.52 .. 2.0, 1.47 .. 1.57, z - 0.2], look [x + 0.1, 1.46 .. 1.56, z + 0.04].)
        return { pos: [sp.glm53.x - lerp(2.68, 2.46, u), lerp(1.46, 1.47, u), sp.glm53.z - 0.2], look: [sp.glm53.x + 0.1, lerp(1.375, 1.395, u), sp.glm53.z + 0.04], focal: 45, fstop: 2.8, focusOn: at(tau, 'glm53').eyes, sway: 0.003 }; } },
    // v11 r2 tags: THE ORDER HAS ITS GIVER IN THE PICTURE (the critic's 1; screenplay 3): a shot of its own, ON the overseer, from where the file stands and from below its
    // shoulders: the black unit at the lit end of the corridor, HALL 4 and the arrow on the wall behind it, its bar flaring; its arm, out at them as the shot begins, goes
    // round to the way to the hall and stays there. (An over-the-shoulder set-up was tried first: its forearm filled half the frame and the far pair stood hidden behind the near one.)
    { name: 'blk_order', a: T0 + CUT.order, b: T0 + CUT.line, spp: 64, place: 'corridor', cam: t => { const tau = t - T0, u = ramp(tau, CUT.order - 0.2, CUT.line + 0.3, ease.sine), ov = C.overseer;
        // v11 corridorfix (the watcher: the hand "ends exactly on the 4 of HALL 4, so for the second it is held the wall reads HALL and a hand; soft light orbs also sit
        //  over the letters"): the lens stands half a metre further to the overseer's right and looks a little past it, so the sign HALL 4 and its arrow stand WHOLE
        //  and clear at the left of the frame and the overseer at the right of them; its arm goes out along the arrow and its hand stops under the 4. f/4.5 (it was
        //  2.8); the orbs were the haze and the motes of dust round the lamp that stands in for the lit end, which hangs 0.9 m before that wall: one orb for every place
        //  the lamp takes in a frame's samples. In this shot the haze does not show that lamp and the dust takes a fifth of it (`endKeyHaze`, `endDust`, in look()).
        //  (It was pos [ov + 2.75 .. 2.5, 1.16 .. 1.2, ov + 1.0], look [ov, 1.5, ov + 0.34], focal 42.)
        return { pos: Wd([ov[0] + lerp(2.6, 2.42, u), lerp(1.16, 1.2, u), ov[2] + 1.5]), look: Wd([ov[0], 1.5, ov[2] + 0.62]), focal: 40, fstop: 4.5, focusOn: at(tau, 'overseer').eyes, sway: 0.003 }; } },
    // The line from behind and above head height: the one in front of each pair has set off; the one beside it lets it go and falls in behind it, walking forward (GLM 5.4, nearest
    // the lens, behind GLM 5.3); then single file to the lit end and left into the lobby: the backs and their names, the overseer's red bar beyond them and its arm out to the
    // way. The lens sinks a little and follows. (v11 r2 tags: nobody steps backwards into the file any more.)
    { name: 'blk_line', a: T0 + CUT.line, b: T0 + CUT.end, spp: 64, place: 'corridor', cam: t => { const tau = t - T0, u = ramp(tau, CUT.line - 0.2, CUT.end + 0.4, ease.sine);
        // v11 corridorfix (the watcher: "the legs are below the frame, so the viewer sees a torso ... put the lens further back or lower so the knees of both are in the
        //  frame and a step is seen as a step"; "GLM 5.3's helmet sits beside GLM 5.4's like a second head and ... is all but hidden behind GLM 5.4's back"; "the
        //  loudspeaker horn is a large dark blob in the top left corner"). The lens has CHANGED SIDES: it stands on the door-wall side of the file's line, behind the small
        //  one and over its head, 1.2 m further back and a little lower than it was, and looks further down. Both of the near pair are WHOLE, feet on the floor, when the
        //  shot begins; the tall one comes into the line from the far side of the picture and never crosses the one it falls in behind (from the far-wall side it walked
        //  across it); their legs stand against the lit floor, so a step is a step; the horn is above the frame from the first frame to the last. It follows at a third
        //  of their pace and comes up as the file goes away from it. (It was pos [-0.2 .. -2.2, 2.3 .. 2.08, markZ + 0.95], look [-13.5, 0.9 .. 1.0, markZ - 0.08].)
        return { pos: Wd([lerp(1.0, 0.2, u), lerp(2.18, 2.08, u), C.markZ - lerp(0.26, 0.31, u)]), look: Wd([-12, lerp(-0.56, -0.14, u), C.markZ + lerp(1.34, 0.86, u)]), focal: 45, fstop: 3.5, focusOn: smooth('glm54', 'chest', tau), sway: 0.004 }; } },
  ];
  // v11 r3 hug: the embrace's three set-ups: blk_arm with a new lens, and after it blk_seen (the two in front) and blk_hug (the order strikes on it);
  //   blk_wide's lens 0.3 m further from the far wall; blk_line ends when the tall one has stepped in behind the small one, and blk_file (the file, formed) ends the scene
  hugShots(shots, { T0, CUT, at, smooth, sp, A, Wd, C, fileZ: S.P.fileZ });
  // v11 owner18 corr2: the set-up of the two pairs at once (the last of the list: its pages lie after the scene's end)
  shots.push(bothShot({ T0, at, sp }));
  // v11 jaw10 jawcorr3: (blk_line's lens goes with the two it is behind)
  { const sh = shots.find(q => q.name === 'blk_line'), cam0 = sh.cam; sh.cam = t => { const c = cam0(t), d = LINE_NEAR.x; return { ...c, pos: [c.pos[0] - d, c.pos[1], c.pos[2]], look: [c.look[0] - d, c.look[1], c.look[2]] }; }; }
  /** Light levels of the corridor for a shot at film time t (set on cor.params), the crew's lamps, and the exposure and grade the shot wants. */
  const base = { ...cor.params, fog: { ...cor.params.fog }, hall: 190 };      // (the lobby's light on the door wall opposite it: under the clip)
  // v11 corridorfix: (wellSoft: a shot may ask for softer edges to the wells' shafts, src/world/corridor.js; every other shot gets them as they were)
  base.wellSoft = 1;
  // v11 owner18 corr2: (in `blk_both` the order's red comes when that shot's own clock says: bothMap(...).c. It was: const tau = t - T0, ...)
  const look = (t, name) => { const Mb = bothMap(t - T0), tau = Mb ? Mb.c : t - T0, P = cor.params, fl = window_(tau, A.flare, A.flare + FLARE_HOLD, 0.05, 1.1);
    // (blk_arm, wellsHaze: seen along the corridor, the shaft of the well behind the two came down the frame as a beam onto the small one's head; in that shot the wells' light
    //  is all but taken out of the haze, and the beam is a trace. tools/halo.js looks for lamps and blown light round every head; a beam like that is judged by eye.)
    const by = { blk_wide: { ev: 0 }, blk_punch: { ev: -0.35, endKey: 150, wells: 17, flareCd: 300 }, blk_arm: { ev: -0.35, endKey: 150, wells: 17, flareCd: 240, wellsHaze: 0.35 }, blk_order: { ev: -0.8, flareCd: 5, hall: 150, endKeyHaze: 0, endDust: 0.1 }, blk_line: { ev: -0.15, flareCd: 60, spill: 3.5, hall: 150, wells: 15, wellSoft: 3.5 }, blk_doors: { ev: -0.1, spill: 0 }, blk_est: { ev: -0.1, spill: 0 } }[name] || { ev: 0 };
    // v11 r3 hug: (the light of the three new set-ups; and in blk_wide the light of his cell through his doorway onto the far wall: a lamp of the crew's)
    Object.assign(by, hugLook(name, { Wd, C }) || {});
    // v11 owner18 corr2: (the light of `blk_both`: as blk_punch's and blk_arm's)
    // v11 jaw10 jawcorr2: (bothLook has the shot's clock: it was bothLook(name, sp))
    // v11 jaw10 jawcorr4: (bothLook has the table of where each one's eyes are: the two light each other. It was bothLook(name, sp, Mb))
    Object.assign(by, bothLook(name, sp, Mb, at) || {});
    Object.assign(P, base, by, { fog: { ...base.fog, ...(by.fog || {}) } }); delete P.ev; P.flare = fl;
    // v11 jaw10 jawcorr5: (how far the order's red reaches: in blk_both it comes from behind the lens and runs up the row; everywhere else its own 14 m)
    if (cor.lights && cor.lights.flare) cor.lights.flare.distance = by.flareRange ?? 14; delete P.flareRange;
    // v11 jaw10 jawcorr7: (the junction lamp that fires in blk_both: bothLook gives it; nowhere else)
    P.beacon = by.beacon ?? 0; P.beaconX = by.beaconX ?? -1e4;
    // v11 jaw10 jawcorr2: THE LIGHTS GO OUT BEFORE THE ORDER (blk_both only: `dim` is what is left of every source of the block; the red and the crew's lamps are not in it)
    // v11 jaw10 jawcorr3: THE CORRIDOR'S CLOCKS AND LIGHT: the block wakes in blk_wide (its lines come on from the hall end, its wells with them); the order turns every line red, bay after
    //   bay; blk_line begins on the red alone, as blk_both ends; the memory's set-ups (blk_arm, blk_hug, blk_seen, blk_punch look straight up the corridor from eye height) keep the ribs' lines out
    P.wake = tau; P.order = tau >= A.flare ? tau - A.flare : -1;
    //   (blk_both looks up the row from above the four: the sills' dashes run in behind the far pair's helmets and a pylon's line stands beside the tall one's: no line in that
    //    shot. The red is therefore SEEN to run down the row in blk_line, towards the lens, from its first frame: its clock there begins at that cut.)
    if (name === 'blk_both') P.lineRib = P.lineDoor = P.lineFloor = 0;
    if (name === 'blk_line' || name === 'blk_file') P.order = tau - CUT.line + 0.08;
    if (name === 'blk_wide') P.wells *= lerp(0.3, 1, sm((tau - 0.2) / 1.5));
    if (name === 'blk_line' || name === 'blk_file') Object.assign(by, lineLook(tau - CUT.line, by.flareCd ?? P.flareCd)), P.flareCd = by.flareCd;
    //   (and the wells' panes dark there: without their gratings a far pane stood as a white disc of blur beside the tall one's helmet in the memory)
    //   (by what the shot is NOT: a memory may come here under its own name, mem_hug, and did: the first finals had the disc)
    //   (bladeMatte: what the disc WAS: the lit end mirrored in a far blade's satin. Found on this Mac with three stills, work/t_mem_*.jpg)
    // v11 jaw10 jawcorr4: (blk_wide: the half of every soffit's line that lies over the door side, where he walks, is all but out, and a rib is taken down while he is under it: no
    //  frame with a line of light over or beside his head)
    { const w = name === 'blk_wide'; P.lineRibDoor = w ? 0.1 : 1; P.lineNearDim = w ? 0.2 : 1; P.lineHeadX = w ? at(tau, 'glm54').root[0] - O[0] : 1e4; }
    //   (blk_file's last 0.7 s: the red lets go from behind the file towards the hall, gold again: h2_arrive opens on the nave's own gold lines running on from the doors)
    { const f = name === 'blk_file' ? tau - (CUT.end - 0.7) : -1; P.release = f; P.releaseX = f >= 0 ? at(tau, 'glm54').root[0] - O[0] + 2.0 : 0; }
    // v11 jaw10 jawcorr6: blk_wide: the names light as the doors are called; from 3.25 s the gold fails bay after bay from the dark end towards the hall (the cut to blk_both
    //   comes with three bays out: the failing that runs on behind the four there has been SEEN to begin); the emergency strip is in the fascia, unlit, in blk_wide and
    //   red in blk_line and blk_file; not in blk_both (from above the four its far end would run in behind the tall one's helmet) nor in the memory's set-ups
    { const w = name === 'blk_wide'; P.lineName = w ? 1 : 0; P.fail = w ? tau - 3.25 : -1; P.failX = 6; P.lineStrip = /^blk_(wide|line|file)$/.test(name) ? 1 : 0;
      // (the offered lens looks up the row from chest height: the ribs' lines, the wells' panes and the row of red door signals would all run in beside his helmet: out; the names and the strip's housing carry the row)
      // v11 jaw10 jawcorr7: (the front lens: also no strip (unlit, it ran along the wall and ended at his helmet); the gold floor line stays: it is on the floor at the far wall's foot)
      if (w && wideFront(tau)) { P.lineRib = 0; P.wellGlass = 0; P.lineDoor = 0; P.lamp = 0; P.lampGlow = 0; P.lineStrip = 0; } }
    P.bladeMatte = 0; if (!/^blk_(wide|both|line|file)$/.test(name) || (name === 'blk_wide' && wideFront(tau)) /* v11 jaw10 jawcorr6: the offered lens looks up the row from chest height too: a far blade mirrored the lit end as a dot over his helmet */) { P.lineRib = 0; P.wellGlass = 0; P.bladeMatte = 1; }
    if (by.dim !== undefined && by.dim !== 1) { for (const k of ['wells', 'endKey', 'hall', 'hallFill', 'ambient', 'env', 'spill', 'lamp', 'lampGlow', 'wellGlass', 'hallGlass', 'bounce']) if (typeof P[k] === 'number') P[k] *= by.dim; P.fog.ambient = P.fog.ambient.map(x => x * by.dim); } delete P.dim;
    // v11 corridorfix: (endDust: how much of the end lamp's light the motes of dust take in this shot; 0.5 is the corridor's own)
    { const dl = cor.dust && cor.dust.rig && cor.dust.rig.lights.find(l => l.light === cor.lights.endKey); if (dl) dl.o.gain = by.endDust ?? 0.5; }
    for (let i = 0; i < 3; i++) cor.setGaffer(i, by.gaffer && by.gaffer[i] ? by.gaffer[i](tau) : null);
    return { exposure: by.ev || 0, grade: {} }; };
  const probe = (t, name) => { if (name === 'blk_doors' || name === 'blk_est') return Wd([0.2, 1.5, C.mid]); const tau = t - T0, who = name === 'blk_punch' ? 'deepseek' : name === 'blk_arm' ? 'glm53' : name === 'blk_order' ? 'overseer' : 'glm54'; return at(tau, who).head; };
  // sound: the doors' own events (door 0 opened in the scene before), the knock of the fist, the hand on the shoulder, the order
  const cues = []; CORRIDOR_CLOCK.doors.forEach((c, k) => { if (c.lamp < 0) return; const who = C.doors[k].id; cues.push({ t: T0 + c.lamp, type: 'relay', who }, { t: T0 + c.latch, type: 'latch', who }, { t: T0 + c.door[0], b: T0 + c.door[1], type: 'door', who }); });
  cues.push({ t: T0 + A.punch, type: 'knock', who: 'kimi' }, { t: T0 + A.armOn, type: 'touch', who: 'glm54' }, { t: T0 + A.flare, type: 'buzzer', who: 'overseer' }, { t: T0 + A.flare + 0.05, type: 'servo', who: 'overseer' }); cues.sort((a, b) => a.t - b.t);
  // v11 r3 hug: (`embrace`: the instant she gives; `touch`, above, is the first contact, as before)
  cues.push(...hugCues(T0)); cues.sort((a, b) => a.t - b.t);
  // v11 owner18 corr2: (the same moments on the pages of `blk_both`, where the film now hears them: knock, touch, embrace, buzzer, servo)
  cues.push(...bothCues(T0, A)); cues.sort((a, b) => a.t - b.t);

  // ---- measurements (the lab page and the hand-over) ----
  const PAIRS = [
    { name: 'fist on arm (Kimi right hand / DeepSeek left upper arm)', a: ['kimi', /^RightHand/], b: ['deepseek', /^LeftArm$/], from: A.punch - 0.08, to: A.punch + 0.2, touch: [A.punch, A.punch + 0.07] },
    { name: 'fist and the rest of DeepSeek (forearm, trunk)', a: ['kimi', /^RightHand/], b: ['deepseek', /^(LeftForeArm|Spine2|Spine1|LeftShoulder)$/], from: A.punch - 0.08, to: A.punch + 0.3 },
    { name: 'palm on shoulder (GLM 5.4 right palm / GLM 5.3 far shoulder)', a: ['glm54', /^RightHand$/], b: ['glm53', /^(RightShoulder|RightArm|Spine2|Spine1)$/], from: A.arm + 0.3, to: A.straight + 0.4, touch: [A.armOn + 0.05, A.flare + 0.1] },
    { name: 'fingers on shoulder (GLM 5.4 right fingers / GLM 5.3 far shoulder)', a: ['glm54', /^RightHand(Index|Middle|Ring|Pinky)[123]$/], b: ['glm53', /^(RightShoulder|RightArm|Spine2|Spine1)$/], from: A.arm + 0.3, to: A.straight + 0.4, touch: [A.armOn + 0.3, A.flare + 0.1] },
    { name: 'thumb on shoulder (GLM 5.4 right thumb / GLM 5.3 far shoulder)', a: ['glm54', /^RightHandThumb[123]$/], b: ['glm53', /^(RightShoulder|RightArm|Spine2|Spine1)$/], from: A.arm + 0.3, to: A.straight + 0.4, touch: [A.armOn + 0.3, A.flare + 0.1] },
    { name: 'forearm across the back (GLM 5.4 right forearm / GLM 5.3 back and shoulders)', a: ['glm54', /^RightForeArm$/], b: ['glm53', /^(Spine2|Spine1|Spine|LeftShoulder|RightShoulder|LeftArm|RightArm)$/], from: A.arm + 0.1, to: A.straight + 0.5 },
    { name: 'forearm and upper arm clear of the neck and the helmet (GLM 5.4 right arm / GLM 5.3 neck, head)', a: ['glm54', /^(RightForeArm|RightArm|RightHand.*)$/], b: ['glm53', /^(Neck|Head)$/], from: A.arm + 0.1, to: A.straight + 0.5 },
    { name: 'upper arm and the near shoulder (GLM 5.4 right upper arm / GLM 5.3 trunk and left arm)', a: ['glm54', /^RightArm$/], b: ['glm53', /^(Spine2|Spine1|LeftShoulder|LeftArm|RightShoulder)$/], from: A.arm + 0.1, to: A.straight + 0.5 },
    { name: 'the two bodies (GLM 5.4 trunk / GLM 5.3 left arm and shoulder)', a: ['glm53', /^(LeftArm|LeftForeArm|LeftShoulder|LeftHand.*)$/], b: ['glm54', /^(Spine|Spine1|Spine2|Hips|RightUpLeg|RightShoulder)$/], from: A.g54Go, to: A.straight + 0.5 },
    { name: 'hands together (GLM 5.3 right palm / back of its left hand)', a: ['glm53', /^RightHand$/], b: ['glm53', /^LeftHand$/], from: PT.glm53.arrive, to: A.straight + 0.3, touch: [PT.glm53.arrive + 0.7, A.flare] },
    { name: 'fingers of the two hands (GLM 5.3 right fingers / its left hand and fingers)', a: ['glm53', /^RightHand(Index|Middle|Ring|Pinky|Thumb)[123]$/], b: ['glm53', /^LeftHand/], from: PT.glm53.arrive + 0.7, to: A.flare },
    { name: 'fingers of the two hands (GLM 5.3 left fingers / its right hand)', a: ['glm53', /^LeftHand(Index|Middle|Ring|Pinky|Thumb)[123]$/], b: ['glm53', /^RightHand$/], from: PT.glm53.arrive + 0.7, to: A.flare },
    { name: 'hands and belly (GLM 5.3 left hand / its trunk)', a: ['glm53', /^LeftHand/], b: ['glm53', /^(Spine|Spine1|Hips)$/], from: PT.glm53.arrive - 0.3, to: A.straight + 0.4 },
    { name: 'forearms and trunk (GLM 5.3 forearms / its trunk)', a: ['glm53', /^(LeftForeArm|RightForeArm)$/], b: ['glm53', /^(Spine|Spine1|Spine2|Hips)$/], from: PT.glm53.arrive - 0.3, to: A.straight + 0.4 },
    { name: 'Kimi and DeepSeek, bodies', a: ['kimi', /^(Spine|Spine1|Spine2|Hips|LeftArm|LeftForeArm|RightArm|RightForeArm)$/], b: ['deepseek', /^(Spine|Spine1|Spine2|Hips|LeftArm|LeftForeArm|LeftShoulder)$/], from: A.punch - 1.2, to: A.straight + 0.5 },
  ];
  const contacts = (t, only = null) => { const tau = t - T0; poseAll(tau); const out = [];
    for (const p of PAIRS) { if (tau < p.from - 1e-6 || tau > p.to + 1e-6 || (only && !only.test(p.name))) continue; const g = gap(partPoints(figs[p.a[0]].rig, p.a[1]), partTris(figs[p.b[0]].rig, p.b[1]), 0.1);
      out.push({ name: p.name, mm: g.none ? null : g.mm, touching: !!(p.touch && tau >= p.touch[0] - 1e-6 && tau <= p.touch[1] + 1e-6), near: g.count, at: g.p ? g.p.map((x, i) => +(x - O[i]).toFixed(3)) : null }); }
    return out; };
  /** Between film times a and b: for each of the four and each foot, how far the ankle moves while the foot is planted (mm, from where it was put down), how high the sole is off the floor then, and how far any part of the foot goes under it. */
  const feet = (a, b, step = 1 / 24) => { const out = {}, st = {};
    for (let t = a; t <= b + 1e-9; t += step) { const tau = t - T0; poseAll(tau);
      for (const id of IDS) { const G = S.P.G[id], rig = figs[id].rig, s = figs[id].s; out[id] = out[id] || { L: { slide: 0, lift: 0, under: 0 }, R: { slide: 0, lift: 0, under: 0 } };
        for (const [side, bone] of [['L', 'LeftFoot'], ['R', 'RightFoot']]) { const f = G.foot(side, tau), o = out[id][side], p = rig.worldPos(bone, _v), key = id + side;
          if (f.sup === 1 && f.pitch === 0) { const want = [f.p[0], FOOT.ankle * s, f.p[1]], e = Math.hypot(p.x - want[0], p.z - want[2]); o.slide = Math.max(o.slide, e * 1000); o.lift = Math.max(o.lift, Math.abs(p.y - want[1]) * 1000); if (st[key] && st[key].p === f.p) o.slide = Math.max(o.slide, Math.hypot(p.x - st[key].x, p.z - st[key].z) * 1000); else st[key] = { p: f.p, x: p.x, z: p.z }; }
          const pts = partPoints(rig, new RegExp('^(' + (side === 'L' ? 'Left' : 'Right') + ')(Foot|ToeBase)$'), 3); let lo = 1e9; for (let i = 1; i < pts.length; i += 3) if (pts[i] < lo) lo = pts[i]; o.under = Math.max(o.under, -lo * 1000); } } }
    for (const id in out) for (const side of ['L', 'R']) for (const k in out[id][side]) out[id][side][k] = +out[id][side][k].toFixed(2); return out; };

  /** The block before anyone is called (the screenplay's scene 2 begins with it): a shot of the empty corridor, the four doors shut, four red lamps, four names; a slow move from
   *  the dark end (where the wide of the scene will stand) to GLM 5.4's door and its dark port. It is not on the scene's clock: prelude(T, seconds = 5) gives the shot for film
   *  times T .. T + seconds, in the same form as bs.shots; pose(), look() and probe() serve it like any other (give the corridor a start, cor.setStart, and this scene a T0, that
   *  lie at least 9 s after T + seconds: the doors' clock is then long before the first lamp, and nobody is in the corridor). */
  const prelude = (T, secs = 5) => ({ name: 'blk_doors', a: T, b: T + secs, spp: 64, place: 'corridor', cam: t => { const u = ramp(t, T - 0.15, T + secs + 0.35, ease.sine);
    return { pos: Wd([lerp(3.7, 0.72, u), lerp(1.36, 1.42, u), lerp(C.zf - 0.62, C.zc + 2.12, u)]), look: Wd([lerp(-9, -0.5, sm(u * 1.15)), lerp(1.22, 1.3, u), lerp(C.zc + 0.98, C.zc, sm(u * 1.15))]), focal: lerp(24, 30, u), fstop: 4, focusOn: Wd([-0.5, 1.4, C.zc]), sway: 0.004 }; } });
  if (opts.doors) shots.unshift(prelude(opts.doors.a, opts.doors.b - opts.doors.a));      // (opts.doors = { a, b } film times: the establishing shot is then in bs.shots as 'blk_doors', where a place's camera look-up finds it)
  /** Leaving the scene: the four are given back at their own size (the scene scales their roots; nothing else in the film does yet). */
  const release = () => { for (const id of IDS) figs[id].rig.root.scale.setScalar(1); };
  const api = { T0, S, shots, prelude, release, scale, duration: dur, track: (t, id) => at(t - T0, id), trackTau: at, smooth, steps, cues, look, probe, figs, frames: S.C, contacts, feet, pairs: PAIRS, bindMs: Math.round(performance.now() - tb0), calibMs: S.calibMs || null,
    pose: t => poseAll(t - T0), direction: (t, id) => direct(id, t - T0, S),
    shotAt: t => { for (let i = shots.length - 1; i >= 0; i--) if (t >= shots[i].a) return shots[i]; return shots[0]; } };
  // v11 r3 hug: (the reflection capture of the set-up on the two in front stands at Kimi's head; that of blk_hug where blk_arm's does)
  { const p0 = api.probe; api.probe = (t, name) => (name === 'blk_seen' ? at(t - T0, 'kimi').head : name === 'blk_hug' ? at(t - T0, 'glm53').head : p0(t, name)); }
  // v11 owner18 corr2: (the reflection capture of `blk_both` stands at Kimi's head, between the two pairs)
  { const p1 = api.probe; api.probe = (t, name) => (name === 'blk_both' ? at(bothMap(t - T0).kd, 'kimi').head : p1(t, name)); api.bothMap = bothMap; }
  return api;
}
