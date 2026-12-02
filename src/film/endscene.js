// endscene.js: THE ENDING on the gangway over the cold-storage shaft (src/world/shaft.js). Times are seconds after the scene's start (story.js X.fall).
//   v11 r3, piece end3 (30 Nov 2026): the ending re-made after the owner's eighth block: "after he is pushed down, he should turn around, she should run towards
//   him, the guards step in to stop her, he sees this unfold, and, facing her, with his back to the pit, he takes a step back and free falls, cinematic moment / slow
//   motion of him falling, hands flailing above, dignified fall. she's broken free of the guards and runs to the edge, hands stretched towards him to pull him back,
//   but too late, misses him by inches, his life flashes before him. every decision he took, back to front, the last memory the one where he hugged her at the
//   beginning, and then he snaps out, [honesty] above everything, white".
//   THE FIRST ACT is the piece end2's and is kept (this file): two overseers DRAG the candidate along the gangway (a black hand closed on each of its upper arms, its
//   trunk hanging forward between them, its toes scraping the grating); at the end of the deck they halt and open their hands: it drops on its knees and its hands,
//   its head out over the drop. They step back. It gets up by itself, looks down into the shaft, turns round to the two, looks at one and at the other. (The blow
//   with two palms is gone from the film.) Twice it is cut away from: HER, running (steel stairs after the long view of the drag; a door thrown open while it is on
//   its hands and knees: round 2, when the set-up `drag` went and `edge` became two set-ups, `edge` and `rise`, with one lens).
//   THE SECOND ACT is src/film/end3act.js (the run, the fight, the look, the step, the fall, the reach); its cameras, its light and its clocks are here.
//   (Every frame number is in src/film/endplan.js: END_SHOTS, END_CUT, ACT1, CLOCKS, MEM_PLAN, END_WORDS, WHITE.)
//
//   import { bindEndScene, END_ACT, END_CUT, END_DUR, END_FLASHES, END_FLASH_FRAMES, memoryGrade, END_VISOR } from '/src/film/endscene.js';
//   const es = bindEndScene({ hero, her, ovL, ovR }, shaft, T0);      // the film's Actors (rig, look, _eyes): GLM 5.4, GLM 5.3 and two overseers; shaft = createShaft(...); T0 = film time of the start
//   es.shots                     // one entry per set-up of endplan.js END_SHOTS, in the form of src/film/shots.js (name 'end_<set-up>', a, b, spp, place: 'shaft', cam(t)); cameras are in WORLD space
//   es.pose(t)                   // every sub-frame INSTEAD of the four actors' update(): roots, bodies, hands on bodies, the fall, the eyes, the strength of the words
//   es.look(t, shotName)         // once per frame: the place's light levels for that shot (shaft.params) -> { exposure (EV over the film's), grade (FilmLook values), bloom, white }
//   es.words                     // the three words: { ready (a promise), at(t, look, opts) }: call at(t, ...) once per frame
//   es.track(t) -> { head, eyes, chest, hips, gl, gr, sHead, sChest, sHips, sHandR, hHandL }      world points of the four (a table made at bind time, every 1/24 s)
//   es.cues, es.steps            // sound moments [{ t, type, b?, name?, who? }] and foot falls [{ t, foot, who }] (film time)
//   es.flashes, es.memory(t), es.bloomAt(t)      // where its life cuts in
//   es.clock(t) -> { d, s }      // the deck's clock and his own, seconds after he steps (endplan.js CLOCKS); es.fallS(tau): his, as the sound wants it
//   es.check(t)                  // contact report for film time t, in millimetres
// ovL is the overseer on the candidate's LEFT while they go (world -x in the shaft's frame), ovR the one on its right.
import * as THREE from 'three';
import { standingPose, HAND, mixHand, DIM, fingerRadius } from '/assets/characters/pose.js';
import { clamp, lerp, ramp, ease, fbm1, window_ } from '/src/film/util.js';
import { SHAFT } from '../world/shaft.js';
import { DESCENT_LENS, END_CUT as PLAN_CUT, END_SHOTS, ACT1, STEP, CLOCKS, MEM_SLOTS, MEM_PLAN, memBloomLen, END_WORDS, END_SAY, WORD_FADE, WHITE, bloomAt as planBloom, memBloom, whiteAt as planWhite } from './endplan.js';
import { MEMORIES } from './story.js';
import { DEG, V, _v, _w, _u, _q, _q2, _m, X, Y, Z, sm, mix3, add3, sub3, lerpAng, key, spring, blinkAt, gaze, measureShell, footAt, plantOf, turnPlants, EYE, OVEYE, mixN, HANG, placeRoot, legsFrom, standFeet, headAt, pinFeet, poseBody, toChar, GRIP, gripHand, gripFrame, lowestOf } from './endkit.js';
import { bindAct, ACT } from './end3act.js';

/** Where each shot starts, in frames into the scene (24 a second), and the scene's length (src/film/endplan.js has the numbers). */
export const END_CUT = PLAN_CUT;
export const END_DUR = END_CUT.end / 24;
/** The acting beats of the first act, seconds into the scene (endplan.js ACT1); the second act's are end3act.js ACT. */
export const END_ACT = ACT1;
/** Its life comes back: one entry per memory of the cut (story.js MEMORIES, timed by src/film/endplan.js): `at` seconds into the scene, `frames` frames that belong to
 *  ANOTHER scene of the film (the cut list lays them in; this scene does not have to render them). The fall goes on underneath. */
export const END_FLASHES = MEMORIES.map(m => ({ name: m.name, at: m.at / 24, white: 0, frames: m.frames, after: 0 }));
/** The same for the cut list, in frames into the scene: [first frame, 0, first frame that belongs to the other scene, its frames, 0] (film.js compares [2] and [3] with story.js MEMORIES). */
export const END_FLASH_FRAMES = MEMORIES.map(m => [m.at, 0, m.at, m.frames, 0]);
/** How a memory is graded while it shows (FilmLook values over the film's own): u = 0 at its first frame .. 1 at its last; m = the memory (story.js MEMORIES: its
 *  `frames`, its `name`, its own exposure `ev`). It comes out of the picture's own glow and goes back into it: bloomMix is the share of the wide blur in the picture
 *  (energy is kept: the frame gets soft, not bright). The last one (`warm`: he holds her) is warmer than the film, comes up slowly, and is cut out of hard: he snaps out. */
export const memoryGrade = (u, m = null) => { const n = m ? m.frames : 16, k = Math.round(u * (n - 1)), warm = m && m.warm ? 1 : 0, w = memBloom(k, n, !!warm), slow = warm ? 1 - sm(k / 16) : 0;
  return { exposure: (m && m.ev !== undefined ? m.ev : 0.1) + 0.12 * w + 0.25 * slow, saturation: lerp(0.8, 1.0, warm), bloomMix: lerp(0.1, 0.66, Math.max(w, 0.5 * slow)), bloomAdd: lerp(0.02, 0.1, w), lift: [0.006, 0.008, 0.012], ...(m && m.contrast ? { contrast: m.contrast } : {}),
    ...(warm ? { whiteBalance: [1.1, 1.0, 0.86], halation: 0.26 } : {}) }; };
/** The words in its visor: one at a time, each as large as the glass takes (options of look.setVisorText, src/char/androidlook.js; the film gives the colour). */
export const END_VISOR = { phrase: END_WORDS[0][2], words: [...END_WORDS.map(w => w[2]), ...END_SAY.map(w => w[2]) /* v11 owner10 endpin */], lines: [], opts: { phraseWidth: 0.128, anchorY: 1.703, slip: 0.5, depth: 0.25, phraseGain: 1.9, blockGain: 0, level: 1.0, phraseSoft: 0.2, curve: 0.1 } };
export async function makeEndVisor(o = {}) { const { createVisorText } = await import('/src/screen/visortext.js'); const vt = createVisorText({ lines: END_VISOR.lines, phrase: END_VISOR.phrase, halo: 0.35, ...o }); await vt.ready; return vt; }

// the lens of end_down, at its start and at its end: x to the right of the gangway's middle line, y over its head, z behind (+) or beyond (-) the place where it
//   stands, aim = the z it looks at, 40 m down (all in metres). (The reviewer's move: it begins over its right shoulder and ends out over the edge, looking straight down.)
const DOWN = { x: [0.50, 0.42], y: [1.75, 2.55], z: [0.60, -0.85], aim: [-9.5, -2.2] };
// ---- direction: what the three are doing at tau (plain numbers, the shaft's own metres) --------------------------------------------------------------------
// A body that is dragged, dropped and gets up again, in numbers (lengths for a size of 1): how its pelvis hangs, how its feet trail, where its knees and hands come down.
//   DRAG: its trunk hangs forward from its two upper arms, its shoulders hoisted, its legs trailing; each foot in turn tries for the deck (plant: the toes hold while the
//   body goes on), is dragged, and is brought forward again. KNEEL: on its hands and knees, toes back, its palms `hands` in front of its pelvis.
const DRAG = { hipY: 0.80, pitch: 28, spine: [5, 8, 7], clav: [6, 16], foot: [0.085, 0.1215, -0.60], reach: -0.40, back: -0.64, cyc: 1.15, plant: 0.27, hold: 0.40, lift: 0.035, footPitch: -128, wrist: [0.17, -0.3, 0.06] };
const GRIP_FOLLOW = 0.12;      // v11 end5 fall (round 3): seconds the two overseers' hands still go with its arms after they begin to open
const KNEEL = { hipY: 0.527, hipZ: -0.02, pitch: 82, spine: [6, 7, 5], clav: [4, 3], ankle: [0.088, 0.0365, -0.43], footPitch: -168, hands: [0.17, 0.40] };
/** C = { vGuard (natural ground speed of the walk clip at scale 1), sHero, sGuard (sizes), fallS(tau) (the fall's clock), fall (makeFall), plants ... }. */
/** Where its pelvis is along the deck while it is dragged (m from the end), at scene time t. */
export const dragZ = t => { const A = END_ACT, td = A.stop - A.fade, zs = A.dragZ; return t < td ? zs + A.v * A.fade / 2 + A.v * (td - t) : t < A.stop ? zs + A.v * (A.stop - t) * (A.stop - t) / (2 * A.fade) : zs; };
/** What its eyes and its head go to, in the order of the first act (the second act goes on from here: end3act.js). */
export function heroGazeKeys(sG) { const A = END_ACT, G = A.guard, farWall = [0, 1.2, SHAFT.zFar], deep = [0.1, -30, -3.5], gL = [-G.wait[-1][0], 1.76 * sG, G.wait[-1][1]], gR = [G.wait[1][0], 1.76 * sG, G.wait[1][1]];
  return [{ t: -9, p: t => [0, 0.0, dragZ(t) - 1.25] },
    // it lifts its head and sees where it is being taken; then the edge as it comes
    { t: A.lift, p: [0, 0.75, -5], hp: [0, 0.2, -5], head: 0.8, dur: 0.75, lag: 0.12 }, { t: A.stop - 0.55, p: [0, 0, -0.35], dur: 0.5, blink: true },
    // dropped: the shaft is under its face
    { t: A.release + 0.3, p: [0.05, -30, -0.9], dur: 0.4, lag: 0.02 }, { t: A.rise[0] - 0.35, p: [0, -3, -3.2], head: 0.45, dur: 0.6, blink: true },
    // getting up, its eyes on the far wall; standing, it looks down
    { t: A.rise[0] + 0.45, p: farWall, hp: [0, 0.4, SHAFT.zFar], head: 0.7, dur: 1.0, lag: 0.1 }, { t: A.rise[1] - 0.25, p: farWall, dur: 0.6 },
    { t: A.down, p: deep, dur: 0.85, lag: 0.16, blink: true },
    // (as the piece endingfix left it: its head leads the turn by 0.2 s and takes 0.58 s)
    { t: A.turn[0] - 0.2, p: [3.5, 1.3, 0.8], head: 0.55, dur: 0.58, lag: 0.05, blink: true },
    // one, then the other: each look is held
    { t: A.lookL, p: gL, hp: [-0.5, 1.64, 4], head: 0.6, dur: 0.55, lag: 0.04 }, { t: A.lookR, p: gR, hp: [0.6, 2.2, 4], head: 0.6, dur: 0.55, lag: 0.06 }]; }      // (hp y 2.2, the piece endingfix: the two nearest foot lamps are not mirrored between its eyes)
/** Its standing body when it has turned round (lean, hunch, twist): the first act's last seconds and the second act's first are the same numbers. */
export const standNums = tau => { const A = END_ACT, life = { lean: fbm1(tau * 0.23, 22) * 0.6 + 0.3 * Math.sin(tau * 1.46 + 3), twist: fbm1(tau * 0.17, 23) * 1.0 }; return { lean: 1.5 + life.lean * 0.4, hunch: lerp(0.28, 0.14, sm((tau - A.turn[0]) / 2.2)), twist: life.twist * 0.5 }; };
export function endDirection(tau, C) {
  const A = END_ACT, G = A.guard, K = SHAFT.key, light = [K[0], K[1], K[2]], sH = C.sHero, sG = C.sGuard, PI = Math.PI;
  // -- the drag: the two walk at one pace along -Z with it between them; they halt with its pelvis zs short of the end of the deck
  const td = A.stop - A.fade, zs = A.dragZ, zOf = t => (t < td ? zs + A.v * A.fade / 2 + A.v * (td - t) : t < A.stop ? zs + A.v * (A.stop - t) * (A.stop - t) / (2 * A.fade) : zs), z = zOf(tau), walking = tau < A.stop, w = sm((z - zs) / 0.17);
  // the walk clip is at the place where one foot stands under the body when they halt; the two keep step with each other. The clip gives way to standing over the last
  // 0.17 m only (w); the last step of each (C.halt, measured at bind time) is carried to its place on an arc and the standing foot is held (pinOf).
  const phase = (v, sc, off) => 0.49 + off - (z - zs) / (v * sc);
  const pinOf = (who, end) => { const h = C.halt && C.halt[who]; if (!h || tau < h.ta) return null; const tb = A.stop - 0.07; return { end, close: h.close, from: h.from, u: (tau - h.ta) / (tb - h.ta), kc: sm((tau - h.ta) / 0.1), ks: sm((tau - h.ta) / 0.2), lift: h.lift }; };
  const hero = { visible: true, eye: EYE() }, E = hero.eye, tu = clamp((tau - A.turn[0]) / (A.turn[1] - A.turn[0])), turned = sm(tu);
  const rho = clamp((tau - A.rise[0]) / (A.rise[1] - A.rise[0])), del = tau - A.release, z0 = A.heroZ[0];
  // where its pelvis is over the deck while it is on the ground and while it gets up
  const rootZ = tau < A.rise[0] ? z : key(rho, [[0, zs], [0.26, zs + 0.07], [0.5, zs + 0.02], [0.9, z0], [1, z0]]);
  // where it looks: the deck under its hanging head, the end of the deck, the shaft under it, the far wall, the two, the light
  const farWall = [0, 1.2, SHAFT.zFar], deep = [0.1, -30, -3.5], eyeH = 1.69 * sH;
  const hx = 0, hz = tau < A.turn[0] ? z0 : lerp(A.heroZ[0], A.heroZ[1], sm((tu - 0.1) / 0.8)), yaw = PI * (1 - turned);
  // (about where its head is: the gaze turns about this point)
  const up01 = sm((rho - 0.3) / 0.65), headAt = tau < A.release ? [0, 1.13 * sH, z - 0.42 * sH] : tau < A.rise[0] ? mix3([0, 1.13 * sH, zs - 0.42 * sH], [0, 0.6 * sH, zs - 0.66 * sH], sm(del / 0.6)) : tau < A.rise[1] ? mix3([0, 0.6 * sH, zs - 0.66 * sH], [0, eyeH, z0], up01) : [hx, eyeH, hz];
  // the light: its eyes go all the way up to it, its head a part of the way (its face stays to the lens)
  const gL = [-G.wait[-1][0], 1.76 * sG, G.wait[-1][1]], gR = [G.wait[1][0], 1.76 * sG, G.wait[1][1]];
  const g = gaze(C.heroKeys, tau, headAt);
  hero.look = g.head; hero.gaze = g.eye; hero.lookWeight = 1;
  const life = { lean: fbm1(tau * 0.23, 22) * 0.6 + 0.3 * Math.sin(tau * 1.46 + 3), twist: fbm1(tau * 0.17, 23) * 1.0 };
  // its eyes: dread while it is dragged (wide when it sees the edge), the jolt of the deck, set as it gets up, fear over the drop, level for the two
  const dread = window_(tau, A.lift, A.release, 0.5, 0.3), jolt = window_(tau, A.knees - 0.03, A.palms + 0.5, 0.06, 0.45), set = window_(tau, A.rise[0] + 0.1, A.rise[1] + 0.4, 0.5, 0.6), fear = window_(tau, A.down + 0.2, A.turn[0] + 0.3, 0.4, 0.5);
  E.open = key(tau, [[0, 0.82], [A.lift, 0.86], [A.lift + 0.45, 1.16, 'out'], [A.stop, 1.1], [A.knees, 1.12], [A.knees + 0.08, 1.3, 'out'], [A.rise[0], 1.02], [A.rise[1], 0.96], [A.down, 0.94], [A.down + 0.5, 1.14, 'out'], [A.turn[0], 1.06], [A.turn[1], 0.98], [A.her, 1.0]]);
  E.squint = 0.04 + 0.1 * set; E.lid = [key(tau, [[0, 0.3], [A.lift, 0.26], [A.lift + 0.4, 0.04], [A.rise[1], 0.12], [A.down + 0.4, 0.02], [A.turn[1], 0.1], [A.her, 0.06]]), -0.2 * dread - 0.22 * fear];
  E.brightness = key(tau, [[0, 0.8], [A.lift + 0.4, 0.98], [A.rise[1], 0.95], [A.down + 0.4, 1.0], [A.her, 1.05]]);
  E.flicker = 0.1 * dread + 0.12 * fear + 0.25 * jolt; E.still = 0.5 * fear;
  E.blink = Math.max(g.blink, blinkAt(tau, 1.3), blinkAt(tau, A.rise[0] + 0.9));
  E.extra = { eyeDistress: 0.5 * dread + 0.55 * fear, eyeShock: 0.6 * jolt, eyeResolve: 0.55 * set, visorText: 0, visorPhrase: 1, visorScroll: 0 };
  if (tau < A.rise[1]) {
    // ---- dragged; dropped; on its hands and knees; getting up -------------------------------------------------------------------------------------------------
    // (lengths in g are for a size of 1 unless they are the shaft's own metres: g.legs[..].p, g.palm[..])
    const D = DRAG, N = KNEEL, toW = (c, rz) => [-c[0] * sH, c[1] * sH, rz - c[2] * sH], drag = 1 - sm((tau - (A.stop - 0.45)) / 0.5);
    // a foot that tries for the deck: plant (it holds while the body goes on), dragged, brought forward again
    const foot = (sg, off) => { const x = tau / D.cyc + off, k = Math.floor(x), tp = (k - off) * D.cyc, dt = tau - tp, cEnd = Math.max(D.back, D.reach - (zOf(tp) - zOf(tp + D.plant)) / sH); let cz, up = 0;
      if (dt < D.plant) cz = Math.max(D.back, D.reach - (zOf(tp) - zOf(tau)) / sH); else if (dt < D.plant + D.hold) cz = cEnd; else { const u = (dt - D.plant - D.hold) / (D.cyc - D.plant - D.hold); cz = lerp(cEnd, D.reach, ease.inOut(u)); up = Math.sin(PI * u); }
      return { c: [sg * D.foot[0], D.foot[1] + D.lift * up * drag, lerp(D.foot[2], cz, drag)], load: dt < D.plant ? 1 : 0 }; };
    const fL = foot(1, 0), fR = foot(-1, 0.5), sway = (fL.load - fR.load) * drag, jerk = window_(tau, A.stop - 0.12, A.stop + 0.5, 0.14, 0.4);
    const gDrag = { hip: [0.012 * sway + 0.006 * fbm1(tau * 0.9, 31), D.hipY + 0.008 * fbm1(tau * 1.3, 32) - 0.01 * jerk, 0], pitch: D.pitch + 1.5 * fbm1(tau * 0.7, 33) + 5 * jerk, roll: 2.2 * sway, spine: [D.spine[0], D.spine[1] + 2 * jerk, D.spine[2]], clav: D.clav,
      legs: { L: { p: toW(fL.c, z), pitch: D.footPitch, pole: [0.05, -0.4, 1] }, R: { p: toW(fR.c, z), pitch: D.footPitch, pole: [-0.05, -0.4, 1] } } };
    const kneelLeg = sg => ({ p: toW([sg * N.ankle[0], N.ankle[1], N.ankle[2]], zs), pitch: N.footPitch, pole: [sg * 0.03, -1, 0.3] });
    const gKneel = (hy, pitch, sp) => ({ hip: [0, hy, N.hipZ], pitch, roll: 0, spine: sp, clav: N.clav, legs: { L: kneelLeg(1), R: kneelLeg(-1) } });
    let gg;
    if (tau < A.release + 0.06) gg = gDrag;
    else if (tau < A.rise[0]) {      // the drop: its knees come down, then its trunk falls on to its hands; its elbows give, and it steadies
      const hy = key(del, [[0.03, D.hipY], [0.32, N.hipY + 0.016, 'in'], [0.44, N.hipY - 0.003, 'out'], [1.2, N.hipY]]) + 0.0015 * Math.sin(tau * 2.1), pitch = key(del, [[0.06, D.pitch], [0.32, 47, 'in'], [0.56, N.pitch + 2, 'in'], [0.70, N.pitch + 10, 'out'], [1.25, N.pitch]]) + 0.5 * Math.sin(tau * 2.1 + 1);
      const sp = [key(del, [[0.06, D.spine[0]], [0.56, 4], [0.70, 8], [1.25, N.spine[0]]]), key(del, [[0.06, D.spine[1]], [0.56, 5], [0.70, 10], [1.25, N.spine[1]]]), key(del, [[0.06, D.spine[2]], [0.56, 3], [0.70, 8], [1.25, N.spine[2]]])];      // v11 end5 fall (round 3; three critics, severity 3: 'from standing to all fours in 4 frames'): THE DROP HAS ITS WEIGHT'S TIME. Let go, its knees fall 0.27 m at g (0.26 s; it was 0.18 s = 17 m/s2), then its trunk goes over on to its hands as a body goes over about its knees (0.24 s; it was 0.13), its elbows give (0.14 s), it settles (to 1.25 s after the hands open). endplan.js ACT1.knees +0.65 > +0.73, palms +0.78 > +0.97
      const k = gKneel(hy, pitch, sp), ul = ramp(del, 0.06, 0.32, ease.in); gg = { ...k, clav: mix3([...D.clav, 0], [...N.clav, 0], sm(del / 0.6)).slice(0, 2), legs: mixN(gDrag.legs, k.legs, ul) };
    } else {      // it gets up: its hands push and leave the deck; its right foot comes through and is set down under it; it rises over that foot and brings the other up beside it
      const hy = key(rho, [[0, N.hipY], [0.26, N.hipY + 0.045], [0.5, 0.585], [0.92, 1.037], [1, 1.037]]), pitch = key(rho, [[0, N.pitch], [0.26, 42], [0.5, 36], [0.72, 21], [0.95, 1.2], [1, -0.2]]);
      const sp = [key(rho, [[0, N.spine[0]], [0.3, 7], [0.7, 5], [1, 0.8]]), key(rho, [[0, N.spine[1]], [0.3, 10], [0.7, 8], [1, 2.2]]), key(rho, [[0, N.spine[2]], [0.3, 8], [0.7, 6], [1, 2.0]])], k = gKneel(hy, pitch, sp);
      const stA = sg => [C.plants[sg].x, DIM.ankleHeight * sH, C.plants[sg].z];
      { const u = clamp((rho - 0.2) / 0.3), e = ease.inOut(u), a = k.legs.R.p, b = stA(-1); k.legs.R = { p: [lerp(a[0], b[0], e), lerp(a[1], b[1], e) + 0.2 * sH * Math.sin(PI * Math.pow(u, 0.8)), lerp(a[2], b[2], e)], pitch: N.footPitch * Math.pow(1 - u, 1.7), pole: [lerp(-0.04, -0.08, sm(rho)), lerp(lerp(-1, 0.2, sm(u)), 0, sm((rho - 0.6) / 0.4)), lerp(0.3, 1, sm(u))], yaw: 8 * sm(u) }; }
      { const r = sm((rho - 0.5) / 0.16), u = clamp((rho - 0.66) / 0.26), e = ease.inOut(u), a = [k.legs.L.p[0], lerp(k.legs.L.p[1], 0.191 * sH, Math.pow(r, 1.7)), k.legs.L.p[2]], b = stA(1);
        k.legs.L = { p: [lerp(a[0], b[0], e), lerp(a[1], b[1], e) + 0.07 * sH * Math.sin(PI * u), lerp(a[2], b[2], e)], pitch: lerp(lerp(N.footPitch, -100, r), 0, sm(u * 1.1)), pole: [lerp(0.03, 0.08, e), lerp(-1, 0, sm((rho - 0.5) / 0.3)), lerp(0.3, 1, sm((rho - 0.5) / 0.3))], yaw: 8 * e }; }
      k.clav = mix3([...N.clav, 0], [1.6, 0, 0], sm(rho)).slice(0, 2); gg = k; }
    hero.g = gg; hero.root = [0, 0, rootZ]; hero.yaw = PI;
    hero.g.palm = { L: [-N.hands[0] * sH, 0.0012, zs - N.hands[1] * sH], R: [N.hands[0] * sH, 0.0012, zs - N.hands[1] * sH] };
    // its arms: held up by the two (0), thrown down to the deck (deck 0..1), then left to hang as it gets up (hang 0..1)
    hero.g.arm = { deck: ramp(del, 0.07, A.palms - A.release, ease.in), hang: ramp(rho, 0.17, 0.44), swing: key(rho, [[0.17, 30], [0.6, 16], [1, 0]]), bend: key(rho, [[0.17, 46], [0.7, 26], [1, 18]]), out: lerp(13, HANG.out, sm(rho)), flat: ramp(del, 0.2, 0.55) * (1 - ramp(rho, 0.1, 0.4)) };
    hero.held = 1 - ramp(tau, A.release + 0.02, A.release + 0.2); hero.headRoll = -3 * dread;
  } else if (tau < A.turn[0]) {      // on its feet at the edge, its toes on the nosing: it settles; it looks down
    hero.root = [0, 0, z0]; hero.yaw = PI; hero.feet = C.heroTurn; hero.fu = 0; hero.held = 0; const st = tau - A.rise[1];
    hero.lean = 2 + life.lean * 0.4 + 4 * sm((tau - A.down) / 0.8); hero.hunch = 0.2 + 0.08 * sm((tau - A.down) / 0.8); hero.twist = life.twist * 0.5 - 9 * sm((tau - A.turn[0] + 0.25) / 0.3); hero.side = 0;
    hero.bob = 0.5 * Math.exp(-st * 4) * Math.sin(st * 8);
    // (the piece endingfix, the watcher's finding 5, carried over word for word: IT DOES NOT STAND TO ATTENTION. As it comes upright its weight settles on the leg it
    // rose over (its right: the pelvis goes over that foot and drops on the other side, the left knee gives a little), its shoulders come down and forward, its arms
    // hang close and heavy with the hands half shut, and it sways as it finds its balance on the nosing: towards the drop, back, less each time. `w` is how much of
    // that there is: all of it half a second after it stands, gone again as it gathers itself to turn.)
    { const w = sm(st / 0.5) * (1 - sm((tau - (A.turn[0] - 0.45)) / 0.4)), sway = Math.exp(-st * 1.3) * Math.sin(st * 5.2) * sm(st / 0.25);
      hero.lean += (3 + 2.4 * sway) * w; hero.hunch += 0.3 * w; hero.side = -6.5 * w; hero.hipX = -0.032 * w; hero.hipY = -0.005 * w; hero.hipRoll = 4.5 * w; hero.headRoll = -2 * w;
      hero.arms = { out: 12 - 5.5 * w + 2.5 * sway * w, bend: 18 + 9 * w, swing: 3 * w - 5 * sway * w, fist: 0.4 * w }; }
  } else {      // it turns round on the spot, to the two; then it stands with its heels on the nosing and its back to the drop (from A.her the second act poses it)
    hero.root = [0, 0, hz]; hero.yaw = yaw; hero.feet = C.heroTurn; hero.fu = tu; hero.held = 0; const st = standNums(tau);
    hero.lean = lerp(6, st.lean, turned); hero.hunch = st.hunch; hero.twist = -9 * (1 - sm(tu * 1.6)) + st.twist; hero.side = 0;
    hero.bob = Math.sin(PI * clamp(tu * 4 % 1)) * (tu > 0 && tu < 1 ? 1 : 0);
  }
  // -- the two overseers. side = -1: the one at world -x (on its left while they go), +1 the other
  const guards = {};
  for (const side of [-1, 1]) { const d = { visible: true, side, sgn: side, eye: OVEYE() }, gx = side * G.x, gz = z - G.lead, bu = clamp((tau - A.back[0]) / (A.back[1] - A.back[0]));
    const gg = gaze([{ t: -9, p: [side * 0.3, 1.5, SHAFT.zFar] }, { t: A.stop - 0.3, p: [0, 0.4, -0.2], head: 0.5, dur: 0.6 }, { t: A.release + 0.15, p: () => headAt, head: 0.75, dur: 0.45 },
      // (round 2, the heart watcher's finding 11, "two statues": as it gets to its feet the two look at each other, one and then the other, and back at it)
      ...(side > 0 ? [{ t: A.rise[0] + 1.02, p: gL, head: 0.7, dur: 0.36, lag: 0.03 }, { t: A.rise[0] + 1.5, p: () => headAt, head: 0.75, dur: 0.4 }] : [{ t: A.rise[0] + 1.2, p: gR, head: 0.55, dur: 0.3, lag: 0.03 }, { t: A.rise[0] + 1.56, p: () => headAt, head: 0.75, dur: 0.4 }])], tau, [gx, 1.76 * sG, tau < A.back[0] ? gz : lerp(gz, G.wait[side][1], sm(bu))]);
    d.look = gg.head; d.gaze = gg.eye; d.lookWeight = 0.9;
    // letting go: the fingers open and the palm comes away from the arm, which is no longer there: the hand stays by the place where the arm WAS (C.gripAt, measured at
    // bind time at the instant of release) and then goes back to the overseer's side
    d.grip = { w: 1 - ramp(tau, A.release + 0.2, A.release + 0.62), open: ramp(tau, A.release, A.release + 0.22), off: 0.1 * ramp(tau, A.release + GRIP_FOLLOW, A.release + GRIP_FOLLOW + 0.25, ease.out), frozen: tau > A.release + GRIP_FOLLOW };      // v11 end5 fall (round 3, the comic critic: 'the units' arms stay frozen in the air'): each hand goes down with its arm for three frames as it opens, and is back at the overseer's side by 0.62 s (was 0.8)
    if (walking) { d.root = [gx, 0, gz]; d.yaw = PI; d.walk = { phase: phase(C.vGuard, sG, 0), w, pin: pinOf(side < 0 ? 'ovL' : 'ovR', [gx, 0, zs - G.lead]) }; d.lean = 5.5; d.hunch = 0.2; d.twist = side * 4; d.side = side * 2.5; }
    else { d.root = [lerp(gx, side * G.wait[side][0], sm((bu - 0.1) / 0.8)), 0, lerp(zs - G.lead, G.wait[side][1], sm((bu - 0.1) / 0.8))]; d.yaw = PI; d.feet = C.guardBack[side]; d.fu = bu;
      const rel = ramp(tau, A.release, A.release + 0.5); d.lean = lerp(5.5, 2, rel) + 4 * window_(tau, A.release + 0.2, A.back[0] + 0.3, 0.3, 0.4); d.hunch = lerp(0.2, 0.15, rel); d.twist = side * 4 * (1 - rel); d.side = side * 2.5 * (1 - rel); d.bob = Math.sin(PI * clamp(bu * (side < 0 ? 4 : 2) % 1)) * (bu > 0 && bu < 1 ? 1 : 0); }
    guards[side] = d; }
  return { tau, hero, ovL: guards[-1], ovR: guards[1] };
}

// ---- poses ---------------------------------------------------------------------------------------------------------------------------------------------------
/** The candidate while it is dragged, dropped, on its hands and knees, and getting up: d.g (endDirection) in numbers. Trunk first, then its arms from where its
 *  shoulders have come to be, then its head and its legs (their ankles are points of the deck: nothing slides that is not meant to). */
function poseGround(actor, d, O) {
  const rig = actor.rig, scale = rig.root.scale.x, g = d.g, b = rig.bones; placeRoot(rig, O, d.root, d.yaw);
  const lookC = rig.worldToChar(_v.set(d.look[0] + O[0], d.look[1] + O[1], d.look[2] + O[2])).toArray();
  rig.apply({ hips: { pos: g.hip, pitch: g.pitch, yaw: 0, roll: g.roll || 0 }, spine: { pitch: g.spine, yaw: 0, side: 0 }, clavL: { fwd: g.clav[0], up: g.clav[1] }, clavR: { fwd: g.clav[0], up: g.clav[1] } });
  const A = g.arm, flat = mixHand(HAND.relaxed, mixHand(HAND.flat, HAND.rest, 0.35), A.flat), P = { handL: flat, handR: flat };
  for (const [side, sg] of [['L', 1], ['R', -1]]) { const S = side === 'L' ? 'Left' : 'Right', sh = rig.cp(b[S + 'Arm'], V());
    // held: its upper arm lifted out to the side by the hand that has it, the forearm hanging from the elbow
    const wHeld = V().set(sh.x + sg * DRAG.wrist[0], sh.y + DRAG.wrist[1], sh.z + DRAG.wrist[2]), qHeld = rig.handQuat(side, { heading: sg * 14, pitch: -72, roll: 62 });
    // on the deck: the palm flat on the grating, the fingers ahead
    const qDeck = rig.handQuat(side, { heading: -sg * 7, pitch: 0, roll: 0 }), pc = toChar(d, g.palm[side], scale), wDeck = V().fromArray(pc).sub(rig.handPoint(side, 'palm', V(), flat).applyQuaternion(qDeck));
    const u = A.deck, wrist = wHeld.clone().lerp(wDeck, u); wrist.y += 0.05 * Math.sin(Math.PI * u) * (1 - u); wrist.z += 0.06 * Math.sin(Math.PI * u);
    P['arm' + side] = { target: wrist.toArray(), point: 'wrist', quat: qHeld.clone().slerp(qDeck, sm(u)), pole: [sg * lerp(1, 0.55, u), lerp(1.1, 0.15, u), lerp(-0.25, -1, u)], twist: 0.7, hang: A.hang, swing: A.swing, out: A.out, bend: A.bend, pronate: HANG.pronate }; }
  P.look = { target: lookC, weight: d.lookWeight ?? 1, neckShare: 0.45, neckPitch: 4, roll: d.headRoll || 0 };
  for (const [side, sg] of [['L', 1], ['R', -1]]) { const l = g.legs[side], c = toChar(d, l.p, scale); P['leg' + side] = { foot: [c[0], c[1] - DIM.ankleHeight, c[2]], yaw: l.yaw || 0, pitch: l.pitch, pole: l.pole }; }
  rig.apply(P);
}
/** The candidate in the first act. */
function poseHero(actor, d, O, C) {
  const rig = actor.rig; rig.root.visible = d.visible !== false;
  if (d.g) poseGround(actor, d, O);
  else { const A = d.arms || { out: HANG.out, bend: 18, swing: 0, fist: 0 }, a = () => ({ hang: 1, swing: A.swing, out: A.out, bend: A.bend, pronate: HANG.pronate }), hand = A.fist ? mixHand(HAND.relaxed, HAND.fist, A.fist) : HAND.relaxed; poseBody(actor, d, O, { armL: a(), armR: a(), handL: hand, handR: hand }); }
  if (actor._eyes) actor._eyes(d.tau ?? 0, { ...d, look: d.look ? add3(d.look, O) : null, gaze: d.gaze ? add3(d.gaze, O) : null });
}
/** One overseer in the first act: its body, then the hand that holds the candidate's arm. hero must be posed already. */
function poseGuard(actor, d, O, hero, C) {
  const rig = actor.rig, sG = rig.root.scale.x, hrig = hero.rig, sH = hrig.root.scale.x; rig.root.visible = d.visible !== false; poseBody(actor, d, O);
  // v11 r3 end3, round 2 (the craft watcher's finding 13, f208: "one guard's hand jumps 53 cm inside one twelfth of a frame after the throw"): which side an overseer is
  // on is d.sgn. (d.side is its trunk's bend, in degrees, by now: it reaches -0 half a second after the hands open, and the test `d.side < 0` then gave the grip to its OTHER hand.)
  const sg0 = d.sgn ?? d.side, gside = sg0 < 0 ? 'R' : 'L', S = sg0 < 0 ? 'Left' : 'Right', sh = C.shell, arms = {};      // the one at world -x holds the candidate's left arm with its own right hand
  if (d.grip.w > 0) { const R = sh.arm[S[0]], fr = d.grip.frozen && C.gripAt ? C.gripAt[S[0]] : gripFrame(hrig, S, R, sH), P = fr.P.clone().addScaledVector(fr.nr, d.grip.off);
    const T = gripHand(rig, gside, R, sH, sG), fingers = mixHand(T, HAND.relaxed, d.grip.open);
    arms['hand' + gside] = fingers; arms['arm' + gside] = { target: P.toArray(), point: 'palm', pointPose: T, quat: fr.q, pole: [d.side * 0.6 - 0.9 * Math.sin(d.yaw), -0.55, -0.9 * Math.cos(d.yaw)], twist: 0.85, hang: 1 - sm(d.grip.w), swing: 0, ...HANG };
    arms.space = 'world'; rig.apply(arms); d.gripAt = P; }
  if (actor._eyes) actor._eyes(d.tau ?? 0, { ...d, look: add3(d.look, O), gaze: add3(d.gaze, O) });
}

// ---- the scene bound to four actors and the shaft -----------------------------------------------------------------------------------------------------------
const EYE_LOCAL = [0, 0.052, 0.118];      // the middle of the two LED eyes in the head joint's frame (as src/film/shots.js has it)
// how far to the chin's side of the line its face looks along the last lens stands, degrees. Negative: to the crown's side. The lamp's mirror image lies where the
// glass faces half-way between the lens and the lamp: with the lens this far to the crown's side it lies over the top of the glass, on the white shell.
const LENS_LOW = -13;
// the film's own share of the wide blur in the picture (src/film/lighting.js GRADE.bloomMix): the glow round a memory starts from it
const BLOOM0 = 0.06;
/** The deck's clock and his own, from the set-up `step` on (endplan.js CLOCKS): -> { d(tau), s(tau) } seconds after he steps (before that set-up both are tau - STEP). */
function makeClocks() { const dt = 1 / 240, t0 = END_CUT.step / 24, n = Math.ceil((END_DUR - t0) / dt) + 3, D = new Float32Array(n), S = new Float32Array(n), names = END_SHOTS.map(x => x[0]), starts = names.map(nm => END_CUT[nm] / 24);
  const of = nm => CLOCKS[nm] || (/^life\d$/.test(nm) ? CLOCKS.life : null), rate = (r, x) => { if (Array.isArray(r[1])) { const K = r[1]; if (x <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (x < K[i][0]) return lerp(K[i - 1][1], K[i][1], ease.sine((x - K[i - 1][0]) / (K[i][0] - K[i - 1][0]))); return K[K.length - 1][1]; }      // (round 2: a rate may be keyed: [[seconds into the set-up, rate], ...])
    return r[2] !== undefined ? lerp(r[1], r[2], ease.sine(clamp((x - (r[4] || 0)) / (r[3] || 1)))) : r[1]; }; let d = t0 - STEP, s = t0 - STEP, cur = names.indexOf('step') - 1;
  for (let i = 0; i < n; i++) { const tau = t0 + i * dt; let k = cur; while (k + 1 < names.length && tau >= starts[k + 1] - 1e-9) k++;
    if (k !== cur) { cur = k; const c = of(names[k]); if (c && !(/^life[1-9]$/.test(names[k]))) { if (c.d[0] !== null) d = c.d[0]; if (c.s[0] !== null) s = c.s[0]; } }
    D[i] = d; S[i] = s; const c = of(names[cur]), x = tau - starts[cur]; d += dt * (c ? rate(c.d, x) : 1); s += dt * (c ? rate(c.s, x) : 1); }
  const rd = (T, tau) => { if (tau <= t0) return tau - STEP; const x = clamp((tau - t0) / dt, 0, n - 1.001), i = Math.floor(x); return lerp(T[i], T[i + 1], x - i); };
  return { d: tau => rd(D, tau), s: tau => rd(S, tau) }; }
export function bindEndScene(actors, shaft, T0 = 0) {
  const A = END_ACT, CUT = END_CUT, O = shaft.origin, Wd = p => [p[0] + O[0], p[1] + O[1], p[2] + O[2]], L = p => [p[0] - O[0], p[1] - O[1], p[2] - O[2]], { hero, her, ovL, ovR } = actors, sH = hero.rig.root.scale.x, sG = ovL.rig.root.scale.x, sS = her.rig.root.scale.x, G = A.guard, tc = k => CUT[k] / 24;
  const clocks = makeClocks(), fallS = tau => Math.max(0, clocks.s(tau));
  // the word that stands in its visor at tau and how strongly: { k: which of END_WORDS (-1: none), w: 0..1 }
  const wordAt = tau => { const f = tau * 24; /* v11 owner10 endpin: what he tells her (END_SAY): textures 3 and 4 */ for (let k = 0; k < END_SAY.length; k++) { const [a, b] = END_SAY[k]; if (f >= a - 0.5 && f < b - 0.5) return { k: END_WORDS.length + k, w: sm((f - a + 0.5) / 3) * (1 - sm((f - (b - 2.5)) / 2)) }; } if (f < END_WORDS[0][0] - 0.5) return { k: -1, w: 0 }; for (let k = END_WORDS.length - 1; k >= 0; k--) { const [a, b] = END_WORDS[k]; if (f >= a - 0.5) return { k, w: sm((f - a + 0.5) / WORD_FADE) * (k === END_WORDS.length - 1 ? 1 : 1 - sm((f - (b - 2.5)) / 2)) }; } return { k: -1, w: 0 }; };
  const C = { vGuard: ovL.walkSpeed || 1.57, sHero: sH, sGuard: sG, shell: measureShell(hero.rig), heroKeys: heroGazeKeys(sG),
    plants: { 1: plantOf(0, A.heroZ[0], Math.PI, 1, sH), [-1]: plantOf(0, A.heroZ[0], Math.PI, -1, sH) },
    heroTurn: turnPlants(0, A.heroZ[0], Math.PI, 0, A.heroZ[1], 0, sH, 2),
    guardBack: { [-1]: turnPlants(-G.x, A.dragZ - G.lead, Math.PI, -G.wait[-1][0], G.wait[-1][1], Math.PI, sG, 2), 1: turnPlants(G.x, A.dragZ - G.lead, Math.PI, G.wait[1][0], G.wait[1][1], Math.PI, sG, 1) } };
  const direction = t => endDirection(t - T0, C);
  const vis0 = [hero, her, ovL, ovR].map(a => a.rig.root.visible);
  // the last step of each of the two, read off the walk itself (the feet not yet pinned): the foot that is in the air 0.4 s before the halt (the clip is still unmixed then) closes the
  // step; ta = when its toe left the deck; from = where its ankle was then
  { const halt = {}, who = { ovL, ovR }, dtq = 1 / 96, toeY = (a, S, t) => { const D = endDirection(t, C); poseBody(a, a === ovL ? D.ovL : D.ovR, O); return a.rig.worldPos(S + 'ToeBase', _v).y - O[1]; };
    for (const k in who) { const a = who[k], close = toeY(a, 'Left', A.stop - 0.4) > toeY(a, 'Right', A.stop - 0.4) ? 'L' : 'R', S = close === 'L' ? 'Left' : 'Right'; let ta = A.stop - 0.4; while (ta > A.stop - 1.4 && toeY(a, S, ta) > 0.012 * a.rig.root.scale.x + 0.004) ta -= dtq;
      toeY(a, S, ta); const p = a.rig.worldPos(S + 'Foot', V()); halt[k] = { close, ta, from: [p.x - O[0], p.y - O[1], p.z - O[2]], lift: 0.075 * a.rig.root.scale.x }; }
    C.halt = halt; }
  // where the two hands are on its arms at the instant they open (world): measured once, on the candidate as it is posed at that instant. A hand that has let go
  // stays by the place where the arm WAS.
  { const D = endDirection(A.release + GRIP_FOLLOW, C); poseHero(hero, D.hero, O, C); C.gripAt = { L: gripFrame(hero.rig, 'Left', C.shell.arm.L, sH), R: gripFrame(hero.rig, 'Right', C.shell.arm.R, sH) }; }
  // ---- the second act ----
  const lenOf = k => END_SHOTS.find(x => x[0] === k)[1] / 24, WAY_LEAD = { her1: 0.11, her2: 0 };      // (round 2: `her1` is 20 frames, cut 0.11 s into its action)
  if (shaft.way) { shaft.way.start.her1 = tc('her1') - WAY_LEAD.her1; shaft.way.start.her2 = tc('her2') - WAY_LEAD.her2; }
  const act = bindAct({ hero, her, ovL, ovR }, { O, sH, sG, clocks, shell: C.shell, heroKeys: C.heroKeys, stand: standNums, way: shaft.way || null, cuts: { her1: [tc('her1'), tc('her1') + lenOf('her1'), WAY_LEAD.her1], her2: [tc('her2'), tc('her2') + lenOf('her2'), WAY_LEAD.her2] } });
  /** Everything at film time t. */
  const pose = (t, dir = null) => { const tau = t - T0; if (shaft.way) { shaft.way.pose(tau); shaft.way.dustY = 0; } if (tau < A.her - 1e-9) { const D = dir || direction(t); D.hero.tau = D.ovL.tau = D.ovR.tau = t; poseHero(hero, D.hero, O, C); poseGuard(ovL, D.ovL, O, hero, C); poseGuard(ovR, D.ovR, O, hero, C); act.pose(tau); return D; }
    // v11 r3 end3, round 2 (found on the final frames, with a detector that looks across frame times): the first act poses the two overseers one way (poseGuard) and the
    // second another (puppet); their hanging arms are two different arms, and AT the hand-over (A.her) their hands went 6 and 7 cm in no time. For a quarter of a second
    // after it each of the two is a mix of how the first act left it (its last instant, posed again here: a pure function of time) and how the second has it.
    const ho = tau < A.her + HAND_OVER ? HO.map(a => { const t1 = T0 + A.her - 1e-6; if (a === HO[0]) { const D1 = direction(t1); D1.hero.tau = D1.ovL.tau = D1.ovR.tau = t1; poseHero(hero, D1.hero, O, C); poseGuard(ovL, D1.ovL, O, hero, C); poseGuard(ovR, D1.ovR, O, hero, C); } return a; }).map((a, i) => ({ a, s: (hoA[i] = a.rig.snapshot(hoA[i] || undefined)), p: a.rig.root.position.clone(), q: a.rig.root.quaternion.clone() })) : null;
    wordW = wordAt(tau).w; const D = act.pose(tau); if (shaft.way) shaft.way.dustY = Math.min(0, hero.rig.worldPos('Hips', _v).y - O[1] - 1.1); if (hero.look && hero.look.set) hero.look.set({ visorText: wordW, visorPhrase: 1, visorScroll: 0 });
    if (ho) { const w = sm((tau - A.her) / HAND_OVER); ho.forEach((h, i) => { const rig = h.a.rig, b = (hoB[i] = rig.snapshot(hoB[i] || undefined)), p = rig.root.position.clone(), q = rig.root.quaternion.clone(); rig.mix(h.s, b, w); rig.root.position.copy(h.p).lerp(p, w); rig.root.quaternion.copy(h.q).slerp(q, w); rig.root.updateMatrixWorld(true); }); }
    return D; };
  let wordW = 0; const HAND_OVER = 0.25, HO = [ovL, ovR], hoA = [], hoB = [];

  // the table: where the four are, every 1/24 s of the scene (the lenses and the sound ask it; a lens that needs the instant itself asks the rigs, which pose() has just set)
  const dt = 1 / 24, t0 = -0.5, n = Math.ceil((END_DUR + 0.5 - t0) / dt) + 1, NAMES = ['head', 'eyes', 'chest', 'hips', 'gl', 'gr', 'sHead', 'sChest', 'sHips', 'sHandR', 'hHandL'], tab = Object.fromEntries(NAMES.map(k => [k, new Float32Array(n * 3)]));
  const feet = { ovL: [new Float32Array(n), new Float32Array(n)], ovR: [new Float32Array(n), new Float32Array(n)], her: [new Float32Array(n), new Float32Array(n)] };
  for (let i = 0; i < n; i++) { pose(T0 + t0 + i * dt); const h = hero.rig.worldPos('Head', _v), q = hero.rig.worldQuat('Head', _q); tab.head.set([h.x, h.y, h.z], i * 3); const e = _w.set(...EYE_LOCAL).multiplyScalar(sH).applyQuaternion(q).add(h); tab.eyes.set([e.x, e.y, e.z], i * 3);
    tab.chest.set(hero.rig.worldPos('Spine2', _v).toArray(), i * 3); tab.hips.set(hero.rig.worldPos('Hips', _v).toArray(), i * 3); tab.gl.set(ovL.rig.worldPos('Head', _v).toArray(), i * 3); tab.gr.set(ovR.rig.worldPos('Head', _v).toArray(), i * 3);
    tab.sHead.set(her.rig.worldPos('Head', _v).toArray(), i * 3); tab.sChest.set(her.rig.worldPos('Spine2', _v).toArray(), i * 3); tab.sHips.set(her.rig.worldPos('Hips', _v).toArray(), i * 3); tab.sHandR.set(act.now.herR.toArray(), i * 3); tab.hHandL.set(act.now.hisL.toArray(), i * 3);
    for (const [k, a] of [['ovL', ovL], ['ovR', ovR], ['her', her]]) { feet[k][0][i] = a.rig.worldPos('LeftToeBase', _v).y - O[1]; feet[k][1][i] = a.rig.worldPos('RightToeBase', _v).y - O[1]; } }
  [hero, her, ovL, ovR].forEach((a, i) => { a.rig.root.visible = vis0[i]; });
  const rd = (arr, x) => { const k = Math.floor(x), f = x - k, a = k * 3, b = a + 3; return [lerp(arr[a], arr[b], f), lerp(arr[a + 1], arr[b + 1], f), lerp(arr[a + 2], arr[b + 2], f)]; };
  const at = tau => { const x = clamp((tau - t0) / dt, 0, n - 1.001), o = {}; for (const k in tab) o[k] = rd(tab[k], x); return o; };
  /** A point of the table, smoothed over `win` seconds (never across lo .. hi: a lens does not know what happens after its set-up ends). */
  const smooth = (name, tau, win = 0.5, lo = -9, hi = 1e9) => { let s = [0, 0, 0], m = 0; for (let k = -4; k <= 4; k++) { const w = 5 - Math.abs(k), p = at(clamp(tau + k * win / 8, lo, hi))[name]; s = [s[0] + p[0] * w, s[1] + p[1] * w, s[2] + p[2] * w]; m += w; } return [s[0] / m, s[1] / m, s[2] / m]; };
  // (a foot fall of the two in the first act: the toe comes down and STAYS down for a fifth of a second)
  const steps = []; for (const who of ['ovL', 'ovR']) feet[who].forEach((arr, k) => { let up = false; for (let i = 1; i < n && t0 + i * dt < A.her; i++) { const y = arr[i]; if (!up && y > 0.058) up = true; else if (up && y < 0.036) { let stays = true; for (let j = 1; j <= 5 && i + j < n; j++) if (arr[i + j] > 0.05) stays = false; if (!stays) continue; up = false; steps.push({ t: +(T0 + t0 + i * dt).toFixed(3), foot: k ? 'R' : 'L', who }); } } });
  // ... and every foot fall of the second act, as the scene itself knows them (her run from the clip: two a cycle)
  //  (round 2: one of the two goes after her when she is free; those steps are on the deck's clock, which stops and starts with the cut: the film time at which each is first shown)
  const deckAt = v => { for (let f = Math.round(tc('step') * 24); f < END_CUT.end; f++) if (clocks.d(f / 24) <= v && clocks.d((f + 1) / 24) > v) return f / 24 + (v - clocks.d(f / 24)) / Math.max(1e-6, clocks.d((f + 1) / 24) - clocks.d(f / 24)) / 24; return null; };
  { const ff = act.footfalls(); for (const who in ff) for (const f of ff[who]) { const tt = f.t <= ACT.step ? f.t : deckAt(f.t - ACT.step); if (tt !== null) steps.push({ t: +(T0 + tt).toFixed(3), foot: f.foot, who }); }
    if (!(act.e5 && act.e5.B.run)) /* v11 end5 integ: her run's footfalls are the builder `run`'s (act.footfalls); the old clip's nine stood beside them */ for (let k = 0; k < 9; k++) { const t = ACT.hit - (k + 0.35) * act.RUN.dur / 2; if (t > ACT.door - 0.6) steps.push({ t: +(T0 + t).toFixed(3), foot: k % 2 ? 'R' : 'L', who: 'her', run: true }); } }
  steps.sort((a, b) => a.t - b.t);
  // (live points of the instant: the rigs as pose() has just left them, the shaft's own metres)
  const live = { p: (actor, bone) => L(actor.rig.worldPos(bone, _v).toArray()), hisL: () => L(act.now.hisL.toArray()), herR: () => L(act.now.herR.toArray()), hisN: () => L(act.now.hisN.toArray()), herN: () => L(act.now.herN.toArray()) };

  // ---- cameras (the shaft's own metres, given to the film in world space) --------------------------------------------------------------------------------
  const cut = k => T0 + CUT[k] / 24, K = SHAFT.key, sh = (name, spec) => ({ name: 'end_' + name, a: cut(name), b: T0 + (CUT[name] + END_SHOTS.find(x => x[0] === name)[1]) / 24, spp: END_SHOTS.find(x => x[0] === name)[2], place: 'shaft', ...spec, cam: t => { pose(t); const c0 = spec.cam(t); return act.e5 ? (act.e5.lens(name, t - T0, c0, { Wd, L, S2, at, live }) || c0) : c0; } });      // v11 end5 arch: a builder of src/film/end5/ may give a set-up it owns another lens      // (a lens that follows a hand or a face reads the rigs: they are posed for ITS frame first, whatever was posed before)
  // (round 2, the craft watcher's finding 6: the knock begins a frame BEFORE the blow and swings 4.6 times a second, where it stepped out 16 mm inside one frame: "a shake of the lens that moves")
  const jolt = (tau, at, amp = 0.012, len = 0.22) => { const x = tau - at + 0.03; return x < 0 ? 0 : amp * Math.exp(-Math.max(0, x - 0.03) / len) * Math.sin(x * 29) * sm(x / 0.06); };
  // his head and her head as the second act's lenses want them (smoothed inside the set-up: a lens does not jump on a cut)
  const S2 = (name, tau, k, win = 0.4) => L(smooth(name, tau, win, tc(k), tc(k) + END_SHOTS.find(x => x[0] === k)[1] / 24 - 1 / 24));
  const WIDE_Z = -1.6, edgeCam = tau => { const u = ramp(tau, tc('edge') - 0.3, tc('down') + 0.3, ease.sine), up = ramp(tau, A.rise[0] + 0.5, A.rise[1], ease.sine);
    return { pos: Wd([lerp(4.75, 4.45, u), lerp(0.74, 0.7, u), lerp(-3.0, -2.8, u)]), look: Wd([0, lerp(0.84, 1.0, up), lerp(0.55, 0.42, u)]), focal: 46, fstop: 3.5, focusOn: Wd([0, 0.9, 0.4]), sway: 0.003 }; };
  const shots = [
    // 1. The gangway from the side, long (the piece end2's set-up, two metres further up the deck: the three are that much further from its end).
    //    (round 2: the three are 2.6 m from the end of the deck when it begins and are going to it; the lens stands WIDE_Z further along the well than it did)
    sh('wide', { cam: t => { const tau = t - T0, u = ramp(tau, -0.4, tc('her1') + 0.4, ease.sine);
        return { pos: Wd([7.85, lerp(3.45, 3.1, u), lerp(5.3, 4.2, u) + WIDE_Z]), look: Wd([-9, lerp(-4.3, -4.6, u), lerp(4.7, 3.5, u) + WIDE_Z]), focal: 18, fstop: 4, focusOn: smooth('chest', tau, 0.5, -9, tc('her1') - 1 / 24), sway: 0.004 }; } }),
    // HER, the first time: steel stairs, her feet (src/world/shaftway.js has the place; its lens is given by es.wayCam)
    sh('her1', { cam: t => wayCam('her1', t - T0) }),
    // (2. the set-up `drag`, from behind and above, is out of the cut: round 2, the planner's "no third drag in a row")
    // 3. The end of the gangway from out over the drop, three quarters from the side: they halt; their hands open; it drops (end2's lens).
    sh('edge', { cam: t => edgeCam(t - T0) }),
    // HER, the second time: a door thrown open (on the deck the two step back meanwhile, and it begins to push itself up)
    sh('her2', { cam: t => wayCam('her2', t - T0) }),
    // 3b. The lens of `edge` again, as if it had never been left: the two finish their step back; it gets up.
    sh('rise', { cam: t => edgeCam(t - T0) }),
    // 4. Down the shaft, over its shoulder (the reviewer's move, DOWN): how far down it is. The fall will be measured against this.
    sh('down', { cam: t => { const tau = t - T0, u = ramp(tau, tc('down') - 0.3, tc('face') + 0.4, ease.sine), hl = L(smooth('head', tau, 0.3));
        return { pos: Wd([lerp(DOWN.x[0], DOWN.x[1], u), hl[1] + lerp(DOWN.y[0], DOWN.y[1], u), A.heroZ[0] + lerp(DOWN.z[0], DOWN.z[1], u)]), look: Wd([lerp(DOWN.x[0], DOWN.x[1], u) * 0.6, -40, lerp(DOWN.aim[0], DOWN.aim[1], u)]), focal: 14, fstop: 5.6, focusOn: Wd([0, hl[1], A.heroZ[0]]), sway: 0.002 }; } }),
    // 5. From among the two, a little above its eye line, a long lens: its back, and its name on it. It comes round to the lens between two black shoulders. It looks
    //    at one, at the other; and then its eyes go PAST them, and widen.
    sh('face', { cam: t => { const tau = t - T0, u = ramp(tau, tc('face') - 0.17, tc('come') + 0.2, ease.sine), e = smooth('eyes', tau, 0.35), el = L(e);
        return { pos: Wd([lerp(0.20, 0.08, u), el[1] + lerp(0.10, 0.06, u), el[2] + lerp(2.30, 1.56, u)]), look: Wd([el[0] * 0.8, el[1] - lerp(0.10, 0.09, u), el[2]]), focal: 60, fstop: 2.8, focusOn: e, sway: 0.0012 }; } }),
    // 6. What it sees: over its shoulder, a long lens down the whole gangway: the door, and in it, running, the small white one. Two black heads at the edges begin to turn.
    sh('come', { cam: t => { const tau = t - T0, u = ramp(tau, tc('come') - 0.2, tc('run') + 0.2, ease.sine), s = S2('sHead', tau, 'come', 0.3);
        return { pos: Wd([-0.3, 1.83, -0.62]), look: Wd([lerp(0.12, 0.05, u), lerp(1.36, 1.3, u), 6]), focal: lerp(70, 78, u), fstop: 2.8, focusOn: Wd([s[0], s[1], s[2]]), sway: 0.002 }; } }),
    // 7. Beside her, outside the rail, going with her: the first time anybody runs in this film. The posts of the rail go through the frame; at its end the two stand in her way.
    sh('run', { cam: t => { const tau = t - T0, s = S2('sHips', tau, 'run', 0.25), u = ramp(tau, tc('run'), tc('catch'), ease.sine);
        return { pos: Wd([3.3, 1.02, s[2] - lerp(0.2, 1.1, u)]), look: Wd([0, 0.98, s[2] - lerp(0.75, 0.9, u)]), focal: 30, fstop: 2.8, focusOn: Wd(s), sway: 0.006 }; } }),
    // 8. They stop her, as HE sees it: a long lens from where he stands: she runs at it, two black backs close from the sides, an arm across her; three bodies skid at the lens. It takes the knock.
    sh('catch', { cam: t => { const tau = t - T0, j = jolt(tau, ACT.hit, 0.02, 0.2), u = ramp(tau, tc('catch'), tc('seeA'), ease.sine);
        return { pos: Wd([0.06 + j, 1.5 + 0.6 * j, lerp(0.62, 0.52, u)]), look: Wd([-0.02, 1.16 + j, 3.3]), focal: lerp(58, 52, u), fstop: 2.8, focusOn: Wd(S2('sChest', tau, 'catch', 0.2)), sway: 0.006 }; } }),
    // 9. HIS face: he has started towards them; he stops himself.
    //    (round 2, the heart watcher's finding 2: "it is not in the picture, because the lens travels with his head": from the waist up, and the lens stands on the deck:
    //     he comes at it, a hand coming up, and stops)
    sh('seeA', { cam: t => { const tau = t - T0, e = live.p(hero, 'Head'), u = ramp(tau, tc('seeA'), tc('twist'), ease.sine);
        return { pos: Wd([0.2, 1.5, lerp(1.92, 1.86, u)]), look: Wd([0.0, 1.47, 0.15]), focal: 35, fstop: 2.8, focusOn: Wd([e[0], e[1] + 0.05, e[2] + 0.1]), sway: 0.002 }; } }),
    // 10. From his side, low: she goes under the arm and comes out of it at the lens, her hand at him; the hands on her other arm drag her round.
    sh('twist', { cam: t => { const tau = t - T0, s = S2('sChest', tau, 'twist', 0.3), u = ramp(tau, tc('twist'), tc('strike'), ease.sine);
        return { pos: Wd([lerp(0.3, 0.22, u), 1.0, lerp(0.5, 0.56, u)]), look: Wd([s[0] * 0.6 - 0.04, lerp(1.0, 1.1, u), s[2]]), focal: 34, fstop: 2.8, focusOn: Wd(s), sway: 0.006 }; } }),
    // 11. Close: the red bar of the one that has her arm, from before them; her free hand comes round, and the heel of it goes into the glass. The lens takes it.
    sh('strike', { cam: t => { const tau = t - T0, g = S2('gl', tau, 'strike', 0.25), j = jolt(tau, ACT.strike, 0.016, 0.16);
        return { pos: Wd([0.44 + j, 1.64, 1.82]), look: Wd([g[0] + 0.07, g[1] + 0.03 + 0.5 * j, g[2]]), focal: 58, fstop: 2.8, focusOn: Wd([g[0] + 0.1, g[1] + 0.08, g[2] - 0.08]), sway: 0.007 }; } }),
    // 12. She is lifted off her feet: from outside the rail (the side nobody stands on): the arms round her waist from behind, her legs running on nothing, her arm out at
    //     him along the gangway; beyond her the one she struck comes back for her other arm.
    sh('lift', { cam: t => { const tau = t - T0, s = S2('sChest', tau, 'lift', 0.35), u = ramp(tau, tc('lift'), tc('seeB'), ease.sine);
        // (round 2, the craft watcher's finding 14: the lens stood under the rail's top bar, which lay across her waist and hid the arms that hold her: 0.33 m higher,
        //  the bar lies across her thighs and the arms round her ribs are clear)
        return { pos: Wd([lerp(2.7, 2.5, u), lerp(1.28, 1.33, u), lerp(1.2, 1.3, u)]), look: Wd([0.05, lerp(1.2, 1.28, u), s[2] - 0.2]), focal: 40, fstop: 2.8, focusOn: Wd(s), sway: 0.006 }; } }),
    // 13. HIS face, closer: he understands what they will do to her if this goes on.
    sh('seeB', { cam: t => { const tau = t - T0, e = S2('eyes', tau, 'seeB', 0.3), u = ramp(tau, tc('seeB'), tc('held'), ease.sine);
        return { pos: Wd([lerp(-0.12, -0.08, u), e[1] + 0.02, e[2] + lerp(1.2, 1.02, u)]), look: Wd([e[0] * 0.8, e[1] - 0.04, e[2]]), focal: 85, fstop: 2.8, focusOn: Wd(e), sway: 0.0012 }; } }),
    // 14. Over his shoulder, a long lens: her, held off the deck between the two; she sees him look, and goes still.
    sh('held', { cam: t => { const tau = t - T0, s = S2('sHead', tau, 'held', 0.4), u = ramp(tau, tc('held'), tc('sign'), ease.sine);
        return { pos: Wd([-0.44, 1.8, lerp(-0.5, -0.42, u)]), look: Wd([s[0] * 0.5 + 0.03, s[1] - 0.16, s[2]]), focal: lerp(80, 90, u), fstop: 2.8, focusOn: Wd(s), sway: 0.0015 }; } }),
    // 15. HIS face: the slow shake of the head; his eyes go soft; the wink he gave her in the hall, the same eye; his open hand.
    //     (from the chest up: his name, whole; the hand that comes up beside it; his head. The eyes have a set-up of their own after it.)
    sh('sign', { cam: t => { const tau = t - T0, e = S2('eyes', tau, 'sign', 0.5), u = ramp(tau, tc('sign'), tc('wink'), ease.sine);
        return { pos: Wd([lerp(0.14, 0.1, u), e[1] - 0.12, e[2] + lerp(1.66, 1.56, u)]), look: Wd([e[0] * 0.8 - 0.05, e[1] - 0.13, e[2]]), focal: 52, fstop: 2.8, focusOn: Wd(e), sway: 0.001 }; } }),
    // 15b. HIS eyes: they go soft; the wink.
    sh('wink', { cam: t => { const tau = t - T0, e = S2('eyes', tau, 'wink', 0.3), u = ramp(tau, tc('wink'), tc('no'), ease.sine);
        return { pos: Wd([0.06, e[1] - 0.01, e[2] + lerp(1.0, 0.94, u)]), look: Wd([e[0] * 0.8 - 0.01, e[1] - 0.045, e[2]]), focal: 85, fstop: 2.8, focusOn: Wd(e), sway: 0.0008 }; } }),
    // 16. HER face: she understands.
    //     (round 2, the heart watcher's finding 3: the lens stands on the deck, so that her head is SEEN to go back and to drive forward; a little wider for it)
    sh('no', { cam: t => { const tau = t - T0, s0 = noAt(), s = live.p(her, 'Head'), u = ramp(tau, tc('no'), tc('step'), ease.sine);
        return { pos: Wd([0.55, s0[1] + 0.03, s0[2] - lerp(1.52, 1.44, u)]), look: Wd([s0[0], s0[1] + 0.035, s0[2] - 0.02]), focal: 84, fstop: 2.8, focusOn: Wd([s[0], s[1] + 0.05, s[2] - 0.1]), sway: 0.002 }; } }),
    // 17. From out over the drop, three quarters from the side (the set-up of the throw-down): all four. He stands at the end, facing them. One foot goes back on to
    //     nothing; his weight follows. Nobody touches him.
    // v11 owner10 end3: HIS EYES ON HER, before the step (the lens of `wink`, a little nearer)
    sh('eyeA', { cam: t => { const tau = t - T0, e = S2('eyes', tau, 'eyeA', 0.3), u = ramp(tau, tc('eyeA'), tc('step'), ease.sine);
        return { pos: Wd([-0.05, e[1] + 0.01, e[2] + lerp(0.98, 0.9, u)]), look: Wd([e[0] * 0.8, e[1] + 0.012, e[2]]), focal: 85, fstop: 2.8, focusOn: Wd(e), sway: 0.0008 }; } }),
    sh('step', { cam: t => { const tau = t - T0, u = ramp(tau, tc('step'), tc('free'), ease.sine);
        // v11 end5 integ (round 3; comic 2, heart 2: 'the lamps are a few red pixels, nobody is seen to give the signal, 662-692 nobody moves'): AN INSERT INSIDE THE SET-UP, 16 frames
        //   (scene 670..685; no frame number of the plan moves): from low over the lip beside his feet, up the gangway: the plate's two lamps and his shins in the foreground,
        //   and behind them the three, ovR's visor pulsing in the lamps' rhythm (hold.js) while she strains. The wide comes back 5 frames before the plate tips. globalThis.__END5_NOINS = 1: off.
        { const k = Math.round((tau - tc('step')) * 24) /* (round, not floor: a frame's sub-samples lie about its instant; with floor the two cut frames were double exposures: round3/t1_c.jpg 670, 686) */; if (act.e5 && !globalThis.__END5_NOINS && k >= 8 && k < 24) { const v = (k - 8) / 16;
            return { pos: Wd([0.5, 0.30 + 0.02 * v, -0.9 + 0.05 * v]), look: Wd([-0.2, 0.6, 2.5]), focal: 24, fstop: 5.6, focusOn: Wd([0, 0.3, 0.3]), sway: 0.002 }; } }      // (inside the rails, out over the drop: from x 1.25 a rail post stood across ovR and her)
        return { pos: Wd([lerp(4.5, 4.4, u), lerp(0.66, 0.6, u), lerp(-2.5, -2.42, u)]), look: Wd([0, lerp(0.80, 0.72, u), lerp(1.7, 1.3, u)]), focal: 34, fstop: 3.5, focusOn: Wd([0, 1.0, 0.1]), sway: 0.002 }; } }),      // v11 end5 integ (round 2): she is held at z 4.1 now (hold.js ZH): the three stood at 0.10 to 0.27 of the width; 34 mm, looking 0.55 m further up the gangway: the three at 0.21 to 0.36 > 0.18 to 0.30, he 0.72 > 0.83 (it goes with him a little as he tips) (round 1: pos 4.5 > 4.3, 0.66 > 0.58, -2.5 > -2.35; look y 0.85 > 0.62, z 1.15 > 0.95; 36 mm)
           // v11 end5 integ: (was look y 0.95 > 0.8, z 0.45 > 0.2, 44 mm) the three stand at z 3.2 to 3.4 now (hold): they were cut by the frame's left edge, and his feet left its foot from frame 700: wider, and it looks further up the gangway and lower
    // 18. She tears out: from outside the rail, at the height of her hips; the one in front of her goes back and down.
    sh('eyeB', { cam: t => eyeCam(t - T0, 'eyeB', 'free', [0.95, 0.86], [70, 76], [-0.16, 0.03], 0.012) }),      // v11 owner10 end3: his face as he goes over
    sh('free', { cam: t => { const tau = t - T0, s = S2('sHips', tau, 'free', 0.25), j = jolt(tau, tc('free') + (ACT.D.shove - CLOCKS.free.d[0]), 0.014, 0.2);
        return { pos: Wd([2.6 + j, 0.95, 1.05]), look: Wd([0.05, 0.98, lerp(s[2], 2.2, 0.5)]), focal: 36, fstop: 2.8, focusOn: Wd(s), sway: 0.008 }; } }),
    // 19. From over the lip, where she will be: he goes back and down, slow, his face up to the lens, his arms lifting out and up; under him the well, all the way down.
    //     (round 2, the heart watcher's finding 10: "is he falling or hovering?": the lens went all the way with him, so he stood in the frame, the same size, against
    //      a wall that hardly moved. It stands still now, high over the deck, a wide lens, the lip of the deck across the foot of the frame: he sinks behind
    //      that lip from his feet up, his head goes down a quarter of the frame, and he is a third smaller when it ends. She is not in it: the deck's clock stands before her dive.)
    sh('back', { cam: t => { const tau = t - T0, hd = live.p(hero, 'Head'), u = ramp(tau, tc('back'), tc('dive'), ease.sine);
        // (round 3, the heart watcher's severity 2: he LIES BACK now, and the lens looks out along him from over the lip, lower than it stood: his soles nearest, his
        //  legs trailing up to the lip, his chest, his face up at the lens, his arms rising at it; the lip is still across the foot of the frame and he still sinks behind it)
        return { pos: Wd([lerp(0.36, 0.32, u), lerp(1.6, 1.64, u), lerp(1.0, 0.94, u)]), look: Wd([0, lerp(0.5, 0.36, u), -0.8]), focal: lerp(20, 21, u), fstop: 2.8, focusOn: Wd(hd), sway: 0.002, near: 0.04 }; } }),
    // 20. Low on the deck by the last post: three strides at the lens, and she throws herself down full length; the grating takes her.
    sh('eyeC', { cam: t => eyeCam(t - T0, 'eyeC', 'dive', [0.8, 0.72], [85, 90], [0.12, 0.02], 0.012) }),      // v11 owner10 end3: his eyes in the fall
    sh('dive', { cam: t => { const tau = t - T0, s = live.p(her, 'Spine2'), u = ramp(tau, tc('dive'), tc('reach'), ease.sine), j = jolt(tau, tc('dive') + 0.9, 0.012, 0.2);
        // (round 2, the craft watcher's finding 14 and the heart watcher's 13: the lens stood outside the rail and the last post cut her in two as she landed: it is on
        //  the deck now, inside the rail, low, at the lip)
        return { pos: Wd([0.95, 0.22 + j, lerp(-0.3, -0.36, u)]), look: Wd([0.1, lerp(0.7, 0.24, u) + j, lerp(1.3, 0.42, u)]), focal: 24, fstop: 2.8, focusOn: Wd(s), sway: 0.006, near: 0.04 }; } }),
    // 21. From the side, out over the drop, a little under the deck: her arm comes out over the edge; under it he goes down, his hand still rising. The two hands come together.
    sh('reach', { cam: t => { const tau = t - T0, a = live.herR(), b = live.hisL(), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], u = ramp(tau, tc('reach'), tc('hands'), ease.sine);
        return { pos: Wd([lerp(3.2, 2.9, u), lerp(-0.3, -0.42, u), lerp(-1.9, -1.75, u)]), look: Wd([0.1, lerp(-0.1, m[1] * 0.6 - 0.1, u), lerp(-0.35, -0.5, u)]), focal: lerp(46, 52, u), fstop: 2.8, focusOn: Wd(m), sway: 0.002 }; } }),
    // 22. THE TWO HANDS, INCHES APART: from beside them, a long lens looking a little down: her arm comes into the frame from the lip, his hand from under; behind them the
    //     wall of stored units going down into the mist, and his face soft below his hand. Then the gap opens.
    //     (round 2: the lens goes by where the two fingertips WOULD be with the hands open: the fingers act now, and the frame must not act with them)
    sh('hands', { cam: t => { const tau = t - T0, x = tau - tc('hands'), a = live.herN(), b = live.hisN(), u = ramp(tau, tc('hands'), tc('below'), ease.sine), gap = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
        // (the two hands fill the frame while they are two inches apart; it opens a little as his goes; it stays with HER hand, never more than a hand's breadth under
        //  it, and when hers is alone it closes on it again, slowly)
        const w = Math.min(0.5 - 0.5 * sm((x - 0.9) / 1.4), 0.07 / gap), m = [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)], wf = Math.min(0.5, 0.06 / gap), foc = lerp(lerp(100, 84, sm((x - 0.9) / 1.3)), 97, sm((x - 2.3) / 1.4)), dy = lerp(0.038, 0.08, sm((x - 1.2) / 1.3));
        return { pos: Wd([lerp(2.0, 1.86, u), lerp(0.12, 0.2, u), lerp(-1.62, -1.5, u)]), look: Wd([m[0], m[1] + dy, m[2] - 0.005]), focal: foc, fstop: 2.8, focusOn: Wd([lerp(a[0], b[0], wf), lerp(a[1], b[1], wf), lerp(a[2], b[2], wf)]), sway: 0.0008 }; } }),
    // 23. From below, falling with him: her face and her arm over the edge, getting smaller; she does not pull the arm back. His own hand at the foot of the frame.
    sh('eyeD', { cam: t => eyeCam(t - T0, 'eyeD', 'below', [0.94, 0.8], [66, 72], [-0.22, 0.05], 0.02) }),      // v11 owner10 end3: his face under his outstretched arm, after the miss
    sh('below', { cam: t => belowCam(t - T0, 0) }),
    // v11 owner10 end7: THE DESCENT. The lens falls WITH him, 4 m off, between him and the gangway's side, the far wall's tiers 10 m behind him going up through the frame: first from a little under him,
    //   looking level (what is below is not seen); from the middle on it rises over him and looks down past him into the well.
    sh('descent', { cam: t => descentCam(t - T0, clamp((t - T0 - tc('descent')) / lenOf('descent')), false) }),      // v11 owner10 end9: one move (endplan.js DESCENT_LENS); it was a lens straight over him (end8)
    // 24. His life: the fall between the memories, from above (his face, his eyes on what is above him) and from below (her arm, further away each time).
    ...MEM_PLAN.map((m, i) => sh('life' + i, { cam: t => (!globalThis.__END9_OLDLIFE ? descentCam(t - T0, 1 + 0.02 * i, true) /* v11 owner10 end9: the glimpses of his face between the memories are the END OF THE DESCENT'S MOVE held (the same lens, the same pose: end5/index.js): the first frame after the descent is its last frame going on */ : m.view === 'above' ? aboveCam(t - T0, i) : belowCam(t - T0, i + 1)) })),
    // 25. He snaps out: the fall again, at the speed things fall. From over him, looking down the well: his face and his open arms fill the frame, and he goes away
    //     from the lens (it falls too, but not as fast) down between the tiers, which go up past it as streaks.
    //     (round 2: the set-up is 26 frames where it was 34; he is left behind as far in them: 24 m when it ends, a speck)
    sh('real', { cam: t => { const tau = t - T0, c = live.p(hero, 'Spine2'), x = (tau - tc('real')) * 34 / 24 / lenOf('real'), j = 0.014 * fbm1(tau * 11, 91), j2 = 0.014 * fbm1(tau * 11, 92), lag = 1.15 + 9.5 * x * x + 2.5 * x;
        return { pos: Wd([c[0] + 0.22 + j, c[1] + lag, c[2] + 0.38 + j2]), look: Wd([c[0], c[1], c[2] + 0.04]), up: [0, 0, -1], focal: lerp(26, 32, sm(x / 1.4)), fstop: 2.8, focusOn: Wd(c), near: 0.05 }; } }),
    // 26. Over his face, coming in: HONESTY / ABOVE / EVERYTHING in his visor; the mist comes up round him, and the picture goes to white.
    sh('words', { cam: t => aboveCam(t - T0, 9) }),
  ];
  // ---- the lenses that fall with him ----
  /** His falling body's own axes now (pose() has just set him): where a point of it is, which way a direction of it points (the shaft's metres). */
  // (round 3: by how his own clock has him (act.now.body0), not by how far he lies back on the screen's time: the lens of `below` stands where it stood)
  const bodyNow = () => { const b0 = act.now.body0, q = b0.on ? b0.q.clone() : hero.rig.root.quaternion.clone(), p = b0.on ? b0.p.clone() : hero.rig.root.position.clone(); return { q, p, at: c => L(V().fromArray(c).multiplyScalar(sH).applyQuaternion(q).add(p).toArray()), dir: c => V().fromArray(c).applyQuaternion(q).toArray() }; };
  const faceNow = () => { const h = hero.rig.worldPos('Head', V()), q = hero.rig.worldQuat('Head', new THREE.Quaternion()); return { eyes: L(V().set(...EYE_LOCAL).multiplyScalar(sH).applyQuaternion(q).add(h).toArray()), fwd: V().set(0, 0, 1).applyQuaternion(q).toArray(), up: V().set(0, 1, 0).applyQuaternion(q).toArray() }; };
  const GLINT = 0.2;
  // v11 owner10 end3: a lens that goes with his FACE in the fall (the eye set-ups): it stands before his eyes on the line of his look (he looks at her: the lens is where she is looking
  //   from), `d` metres off, `off` = [to his left, up his head] metres aside so that his own arm does not cross it, and holds his eyes `dy` metres from the middle; his head's
  //   own up is the frame's up, smoothed by nothing: the frame is his face
  const eyeCam = (tau, name, next, d, focal, off, dy) => { const F = faceNow(), u = ramp(tau, tc(name), tc(next), ease.sine), rt = V().fromArray(F.up).cross(V().fromArray(F.fwd)).normalize().toArray(), dd = lerp(d[0], d[1], u), c = [0, 1, 2].map(i => F.eyes[i] + F.up[i] * dy);
    return { pos: Wd([0, 1, 2].map(i => F.eyes[i] + F.fwd[i] * dd + rt[i] * off[0] + F.up[i] * off[1])), look: Wd(c), up: F.up, focal: lerp(focal[0], focal[1], u), fstop: 2.8, focusOn: Wd(F.eyes), near: 0.05 }; };
  /** From above his face. k: which gap of his life (0, 2, 4, 6: nearer each time), 9: the words (the visor fills the frame by the white). */
  const aboveCam = (tau, k) => { const F = faceNow(), last = k === 9, u = last ? ramp(tau, tc('words') - 0.2, END_WORDS[0][0] / 24 + 0.8, ease.sine) : 0, near = last ? ramp(tau, END_WORDS[0][0] / 24, WHITE.full / 24, ease.sine) : 0, kk = clamp(k / 8), a = tc(last ? 'words' : 'life' + k), x = tau - a;
    const cl = Math.cos(LENS_LOW * DEG), sl = Math.sin(LENS_LOW * DEG), nf = [F.fwd[0] * cl - F.up[0] * sl, F.fwd[1] * cl - F.up[1] * sl, F.fwd[2] * cl - F.up[2] * sl], hu = [F.up[0] * cl + F.fwd[0] * sl, F.up[1] * cl + F.fwd[1] * sl, F.up[2] * cl + F.fwd[2] * sl];
    const d = (last ? lerp(0.74, 0.6, u) - 0.13 * near : lerp(1.5, 0.95, kk) - 0.05 * x), off = last ? lerp(0.0, 0.022, u) : lerp(-0.2, -0.08, kk), c = [F.eyes[0] + hu[0] * off, F.eyes[1] + hu[1] * off, F.eyes[2] + hu[2] * off], dr = [0.02 * fbm1(tau * 0.45, 71), 0.02 * fbm1(tau * 0.45, 72)];
    // (round 2, the craft watcher's finding 15: "a highlight lies over part of his name" in the gap before the third memory: the lamp, mirrored in the glass of the band,
    //  stood on the 5. In that one gap the lens stands GLINT further up his body: the lamp's picture leaves the letters.)
    const gk = k === 2 ? GLINT : 0;
    return { pos: Wd([c[0] + nf[0] * d + dr[0] + hu[0] * gk, c[1] + nf[1] * d + hu[1] * gk, c[2] + nf[2] * d + dr[1] + hu[2] * gk]), look: Wd(c), up: hu, focal: last ? lerp(50, 56, u) + 5 * near : lerp(40, 52, kk), fstop: 2.8, focusOn: Wd(F.eyes), near: 0.05 }; };
  /** From below, falling with him, looking up at the lip: her arm and her face over the edge. k: 0 the set-up `below`, 1.. the gaps of his life (she is further each time). */
  // (round 2. The heart watcher's finding 13: "a white blob at the left edge": his own fingertips, 0.43 m from the lens: it stands by his other shoulder now, and higher.
  //  The craft watcher's finding 12: "two thin bright rods leave the top of the frame in a V from either side of her head and read as rays": from there the two rods
  //  the gangway hangs from are both on ONE side of her, the nearer a head's width off; and the lamp's light on them is taken down for these set-ups: look(), `key: 2000`)
  // v11 owner10 end9: the descent's one move, about his chest as the rig has it now
  const descentCam = (tau, u, face) => { const c = live.p(hero, 'Spine2'), D = DESCENT_LENS(u), j = 0.010 * fbm1(tau * 7, 71), j2 = 0.010 * fbm1(tau * 7, 72);
    const hd = live.p(hero, 'Head'), hx = hd[0] - c[0], hz = hd[2] - c[2], hn = Math.hypot(hx, hz) || 1, k = sm((u - 0.45) / 0.5), upv = [lerp(D.up[0], 0.96 * hx / hn, k), lerp(D.up[1], 0.28, k), lerp(D.up[2], 0.96 * hz / hn, k)];      // (look 1: his face stood 20 degrees askew in the last frames: his body turns; the lens's up comes to his own head's side)
    return { pos: Wd([c[0] + D.off[0] + j, c[1] + D.off[1] + j2, c[2] + D.off[2]]), look: Wd([c[0] + D.look[0], c[1] + D.look[1], c[2] + D.look[2]]), up: upv, focal: D.focal, fstop: face ? 4 : 8, focusOn: Wd([c[0] + D.look[0], c[1] + D.look[1], c[2] + D.look[2]]), near: 0.05 }; };
  const belowCam = (tau, k) => { const B = bodyNow(), lip = [0.16, 0.05, -0.08], pos = B.at([-0.8, 1.75, 0.4]), dist = Math.hypot(lip[0] - pos[0], lip[1] - pos[1], lip[2] - pos[2]);
    // (the lip of the deck lies LEVEL in the frame, as it did when the lens stood on the middle line: the lens's right is the place's -x, less what of it lies along the look)
    const fw = V().set(lip[0] - pos[0], lip[1] + 0.12 - pos[1], lip[2] - pos[2]).normalize(), rt = V().set(-1, 0, 0).addScaledVector(fw, fw.x).normalize(), up = V().crossVectors(rt, fw);
    // (round 2, after the final frames: by the other shoulder she was a third smaller in the frame than in the picture the watcher called the strongest. In `below` itself
    //  the lens begins longer (37 mm: her head as large as it was) and opens to its own law as he leaves her: she goes from him faster than he falls.)
    const f0 = clamp(lerp(26, 60, sm((dist - 1.2) / 30)), 24, 64), focal = k === 0 ? lerp(Math.max(f0, 37), f0, sm((tau - tc('below')) / 1.7)) : f0;
    return { pos: Wd(pos), look: Wd([lip[0], lip[1] + 0.12, lip[2]]), up: [up.x, up.y, up.z], focal, fstop: 2.8, focusOn: Wd(lip), near: 0.04 }; };
  // where the two hands are nearest (the middle of the gap at that instant): found once
  let handsAt = [0.14, -0.2, -0.8];
  // (round 2) where her head is as `no` begins, and where his chest is as `back` begins: lenses that stand still are aimed there (the table knows, whatever is posed now)
  const noAt = () => L(at(tc('no') + 0.02).sHead), backAt = () => { const a = at(tc('back')); return L([lerp(a.head[0], a.chest[0], 0.4), lerp(a.head[1], a.chest[1], 0.4), lerp(a.head[2], a.chest[2], 0.4)]); };
  /** HER two cut-ins: the lens of each (the place is src/world/shaftway.js, if the shaft has it: shaft.way). */
  const wayCam = (name, tau) => { const s = L(her.rig.worldPos('Hips', _v).toArray()), W = shaft.way; if (W && W.cam) { const c = W.cam(name, tau - tc(name) + (WAY_LEAD[name] || 0), s); return { ...c, pos: Wd(c.pos), look: Wd(c.look), focusOn: Wd(c.focusOn || c.look) }; }
    return { pos: Wd([s[0] + 2.2, s[1] + 0.2, s[2] - 1.2]), look: Wd([s[0], s[1], s[2]]), focal: 35, fstop: 2.8 }; };
  const shotAt = t => { for (let i = shots.length - 1; i >= 0; i--) if (t >= shots[i].a) return shots[i]; return shots[0]; };

  // ---- its life comes back: where the picture melts into its glow, and the frames that belong to other scenes --------------------------------------------------
  const flashes = MEMORIES.map(m => ({ name: m.name, at: m.at / 24, frames: m.frames, t: T0 + m.at / 24, a: m.at - memBloomLen(m.frames), memory: [m.at, m.at + m.frames], end: m.at + m.frames + memBloomLen(m.frames) }));
  /** How far the frame at film time t has melted into its own glow, 0..1 (never white: the share of the wide blur in the picture goes up, its level hardly). */
  const bloomAt = t => { const f = Math.round((t - T0) * 24), last = MEM_SLOTS[MEM_SLOTS.length - 1]; return f >= last[0] + last[1] ? 0 : planBloom(f); };      // (out of the last memory he SNAPS: no glow after it)
  const memory = t => { const fr = Math.round((t - T0) * 24); return flashes.find(f => fr >= f.memory[0] && fr < f.memory[1]) || null; };

  /** Light levels of the place for a shot at film time t (set on shaft.params), the exposure and the grade the shot wants. */
  // v11 owner10 end6: THE FLASH INTO A MEMORY: ONE SOFT WHITE PER MEMORY, on the frame before it (0.62 of white; 0.2 on the frame before that), nothing on the way out.
  //   A memory that begins less than 12 frames after the last flash has none (it is cut in): so no two peaks are nearer than 12 frames and no second holds more than three. globalThis.__END5_STROBE = 1: as it was.
  const FLASH_AT = (() => { const o = []; for (const [a] of MEM_SLOTS) if (!o.length || a - 1 - o[o.length - 1] >= 12) o.push(a - 1); return o; })(), softFlash = f => (FLASH_AT.includes(f) ? 0.62 : FLASH_AT.includes(f + 1) ? 0.2 : 0);
  const look = (t, name) => { const tau = t - T0, fr = Math.round(tau * 24), P = shaft.params, base = { key: 5200, keySize: [0.45, 1.6], keyHaze: 1.0, door: 260, doorHaze: 0.5, foot: 5, footHaze: 0.6, fill: 0.05, fillGround: [0.008, 0.006, 0.004], slot: 1, tag: 1, tagLight: 70, env: 1.0, footEach: [1, 1, 1, 1, 1, 1], footAt: null, doorAt: null, doorTo: null, doorAngle: 0.21, doorSize: 0.4, glow: 1 };
    const nm = name.replace(/^end_/, ''), fallen = nm === 'below' || nm === 'descent' || nm === 'real' || nm === 'words' || /^life\d$/.test(nm), words = nm === 'words';
    // deep = how far he has left the lamp's reach behind, 0 at 12 m under the deck .. 1 at 66 m: the mist round him, the sky of the fill and what his shell mirrors go
    // down, and the lens opens a stop and a half and no more: a pale figure sinking into a blue that darkens. pale = the mist has come up round him (the words): the
    // blue pales, the walls go, and what is left is his face. Then the white.
    // (how far down he is comes from his fall's own arithmetic, not from the rig: the film asks for a frame's light before it has posed that frame)
    const hipsY = fallen ? act.fallAt(clocks.s(tau)).hip[1] : 0, depth = Math.max(0, -hipsY), deep = sm((depth - 12) / 54), pale = words ? ramp(fr, CUT.words + 4, WHITE.from + 4, ease.sine) : 0, wh = words ? ramp(fr, WHITE.from - 14, WHITE.full, ease.in) : 0;
    // far: what the lamp still gives his shell, 1 at 10 m down .. a tenth by 34 m. The haze keeps the lamp's light; the shell is held by the sky of the fill, which mirrors nothing.
    const far = lerp(1, 0.1, sm((depth - 10) / 24)), fallEv = 0.5 + 0.8 * clamp(depth / 18) + 0.65 * clamp((depth - 18) / 40) + 0.3 * deep * (1 - pale) + 0.5 * pale;
    const fallLook = { key: 5200 * far, keyHaze: 1 / far, ev: fallEv, keySize: [0.2, 0.4], fill: lerp(lerp(0.07, 0.08, deep), 0.16, pale), fillGround: mix3([0.008, 0.006, 0.004], [0.3, 0.36, 0.46], pale), env: lerp(lerp(1, 0.35, deep), 0.8, pale), mist: lerp(lerp(1, 0.2, deep), 3.2, pale), slot: 0.06 };
    const closeFace = { ev: 0.35, fill: 0.14, door: 0, tagLight: 110, slot: 0.35, env: 0.4 }, fightSide = { ev: 0.4, fill: 0.11, tagLight: 110, door: 520, glow: 0.06 }, fromEnd = { ev: 0.45, fill: 0.13, tagLight: 110, door: 420, slot: 0.6, glow: 0.06 };      // (glow: the strip lamp of the passage behind the door is taken down wherever a lens looks that way: no lamp stands over a head)
    const by = { wide: { ev: 0.5, tagLight: 200, fill: 0.2 }, her1: { ev: -1.1, ...(shaft.way ? shaft.way.light('her1') : {}) }, her2: { ev: (act.e5 && act.e5.B.run ? -0.35 : 0.55) /* v11 end5 integ (round 3): run.js's new lens stands by the passage's wall beside the door's lamp: she was burnt out white as she passed it (run/r3/s_her2_c.jpg) */, ...(shaft.way ? shaft.way.light('her2') : {}) }, drag: { ev: 0.4, fill: 0.12, tagLight: 110, door: 480, foot: 3.2 }, edge: { ev: 0.3, fill: 0.08, tagLight: 110 }, rise: { ev: 0.3, fill: 0.08, tagLight: 110 }, down: { ev: 0.0, key: 1900, keyHaze: 2600 / 1900, fill: 0.09, mist: 1.9, tagLight: 120 },
      face: { ev: 0.35, fill: 0.14, door: 260 * (1 - ramp(tau, A.turn[0] + 0.15, A.turn[0] + 0.75)), tagLight: 110, slot: 0.35, env: lerp(1, 0.4, ramp(tau, A.turn[0] + 0.3, A.turn[1])) },
      come: { ev: 0.3, fill: 0.07, door: 1500, doorHaze: 0.12, doorAt: [2.9, 4.4, 15.2], doorTo: [0.0, 1.15, 18.4], doorAngle: 0.3, doorSize: 0.3, tagLight: 110, glow: 0.07 }, run: { ev: 0.45, fill: 0.12, door: 700, tagLight: 110 }, catch: fightSide, twist: act.e5 && act.e5.B.hold && act.e5.B.hold.PINNED ? { ...fromEnd, door: 40 } /* v11 owner10 endpin (round 2): the door's lamp stood beside a unit's head in the look */ : fromEnd, strike: { ev: 0.5, fill: 0.14, tagLight: 110, door: 300, glow: 0.06 }, lift: { ...fightSide, door: 40 } /* v11 end5 integ (round 4): hold's new lens for `lift` looks up the gangway from her front quarter: the door lamp's pool on the grating stood as a bright patch over her head 425-431 (the no-lamp law); it was fightSide's 520; at 220 the patch still burnt out */,
      seeA: act.e5 && act.e5.B.hold && act.e5.B.hold.PINNED ? { ...fromEnd, door: 40 } /* v11 owner10 endpin (round 2): `seeA` and `twist` are one picture of the struggle */ : closeFace, seeB: closeFace, sign: closeFace, wink: closeFace, eyeA: act.e5 && act.e5.B.hold && act.e5.B.hold.PINNED ? { ev: 0.5, fill: 0.14, tagLight: 110, door: 300, glow: 0.06 } /* v11 owner10 endpin: `eyeA` is HER face on the deck now */ : closeFace, eyeB: { ev: 0.4, fill: 0.14, door: 0, tagLight: 120, slot: 0.35, env: 0.5 }, eyeC: { ev: 0.45, key: 3600, fill: 0.14, door: 0, mist: 1.6, tagLight: 120 },      /* v11 end5 fall (round 3; heart 3, comic 2: 'a third eye'): the point of light between his eyes is the DOOR'S LAMP mirrored in his glass (fall/js/spot.mjs): off in these two, as closeFace has it */ eyeD: { ev: 0.55, key: 3000, fill: 0.16, mist: 1.6, tagLight: 120 },      /* v11 owner10 end3 */ held: { ev: 0.5, fill: 0.14, tagLight: 110, door: 520, slot: 0.5, glow: 0.06 }, no: act.e5 && act.e5.B.hold && act.e5.B.hold.PINNED ? closeFace : { ev: 0.5, fill: 0.14, tagLight: 110, door: 300, glow: 0.06 } /* v11 owner10 endpin: `no` is HIS face now (the lens of `wink` goes on) */,
      step: { ev: 0.3, fill: 0.08, tagLight: 110 }, free: fightSide, back: { ev: 0.25, key: 3600, fill: 0.1, mist: 1.6, tagLight: 120 }, dive: { ev: 0.35, fill: 0.1, tagLight: 110, door: 520, glow: 0.06 },
      reach: { ev: 0.35, fill: 0.1, tagLight: 120 }, hands: { ev: 0.75, fill: 0.14, tagLight: 150, slot: 0.4 }, below: { ev: 0.4, slot: 0, key: 2000, keyHaze: 1.3, fill: 0.42, fillGround: [0.36, 0.45, 0.6] }, real: fallLook, descent: { ...fallLook, ev: fallLook.ev + 0.35, fill: 0.12 }, words: fallLook }[nm] || (/^life\d$/.test(nm) ? (MEM_PLAN[+nm.slice(4)].view === 'above' ? fallLook : { ev: 0.4 + 0.7 * clamp(depth / 30), slot: 0, key: 2000, keyHaze: 1.17, fill: 0.42, fillGround: [0.36, 0.45, 0.6] }) : { ev: 0 });
    Object.assign(P, base, by); delete P.ev; delete P.mist; P.score = globalThis.__END7_SCORE ?? ({ wide: 1, edge: 0.6, rise: 0.6, down: 1, step: 0.3, back: 0.4, descent: 1 }[nm] ?? (/^life\d$/.test(nm) ? 0.1 : 0));      /* v11 owner10 end7: the bays' score plates (shaftunits.js): lit in the wide set-ups and in the fall, dark behind every close face */ P.fog.base = SHAFT.mist + (words ? Math.max(0, SHAFT.mist * -1 - depth + 6) * pale : 0); P.fog.ambient = [0.05, 0.075, 0.11].map(x => x * (by.mist ?? 1));
    const b = fallen ? bloomAt(t) : 0, grade = {};
    // v11 end5 integ (round 2): THE FLASH INTO A MEMORY LIGHTS THE FRAME, NOT THE FIGURE (a stranger's fault 5; the heart critic, severity 3: "a white glow wraps his whole figure, head and
    //   shoulders included": the owner's no-halo law). It was the picture's own glow turned up (bloomMix 0.66: whatever is bright, HE, got an aura); now an even veil over the whole
    //   frame (grade.lift, as the white's) and the glow stays where the set-up has it. The white at the end (wh) is as it was. globalThis.__END5_FLASH0 = 1: as it was.
    const F0 = globalThis.__END5_FLASH0 ? 1 : 0;
    if (b > 0 || wh > 0) { grade.bloomMix = Math.max(lerp(BLOOM0, F0 ? 0.66 : BLOOM0, b), lerp(BLOOM0, 0.5, wh)); grade.bloomAdd = 0.1 * b * F0 + 0.9 * wh; grade.saturation = lerp(1.12, 0.8, Math.max(b, wh)); const R3 = globalThis.__END5_LIFT ? 1 : 0, pk = Math.min(1, b / 0.74), lf = F0 ? 0 : (globalThis.__END5_VEIL ? 0.42 * b : R3 ? 0.9 * Math.pow(Math.min(1, 1.25 * b), 1.5) : 0); if (!F0 && !R3 && !globalThis.__END5_VEIL) grade.flash = globalThis.__END5_STROBE ? Math.pow(pk, 6) : softFlash(fr); /* v11 owner10 end6: was Math.pow(pk, 6) on BOTH sides of every memory: 18 full-white frames, six inside one second from 1165 */ /* (pk^6: on the six-frame ramp before the hug the frame two away is 0.30, the one before it 0.02: it was pk^3, 0.55, a grey veil on scene frame 1187) */      /* v11 end5 integ (round 4; heart 2 of round 3: 'means 127-173 of 255: it is fog'; the director's default): WHITE OVER THE WHOLE FRAME on the frame beside a memory (FilmLook `flash`: the graded frame mixed to white: 1 at b >= 0.74, the frame beside every memory; 0.04 two frames away, so nothing is lifted into grey on the way), no glow turned up, nothing on the figure. Round 3's black-lift (FilmLook `lift` only raises what is dark: the lamps came out as brown blotches): globalThis.__END5_LIFT = 1 */      /* v11 end5 integ (round 3; heart 2: 'the frame reads as fog, not as a flash of light'): still on the frame and not on the figure, but LIGHT: near white on the frame beside the memory (b 0.74 > lift 0.8), a fifth of that two frames away (it was an even grey veil, 0.42 b: globalThis.__END5_VEIL = 1) */ if (wh > 0 || lf > 0) grade.lift = [0.5 * wh + lf * 0.96, 0.52 * wh + lf * 0.98, 0.55 * wh + lf]; }
    return { exposure: (by.ev || 0) + (globalThis.__END5_FLASH0 || globalThis.__END5_VEIL ? 0.12 * b : globalThis.__END5_LIFT ? 0.45 * b : 0.6 * (globalThis.__END5_STROBE ? Math.min(1, b / 0.74) : softFlash(fr))) + 3.4 * wh, grade, bloom: b, white: planWhite(fr) }; };
  // ---- the words: one texture each, given to its visor when the word changes (film.js calls words.at once per frame; lab pages may do the same) ------------------
  const words = { tex: [], ready: null,
    /** The word for film time t on its visor (opts: what look.setVisorText is to be given besides END_VISOR.opts: the film's colour). */
    // (set at every frame, never remembered: the film gives the visor other words whenever it cuts into this place, a memory's frames included)
    at(t, look, opts = {}) { const i = Math.max(0, wordAt(t - T0).k); if (words.tex[i]) look.setVisorText(words.tex[i].texture, { ...opts, ...END_VISOR.opts }); } };
  words.ready = typeof document === 'undefined' ? Promise.resolve(words) : (async () => { const { createVisorText } = await import('/src/screen/visortext.js'); for (const w of END_VISOR.words) { const vt = createVisorText({ lines: [], phrase: w, size: 1024, band: 0.28 }); await vt.ready; words.tex.push(vt); } return words; })();
  // ---- what happens when, for the sound (film time) ----
  const B2 = ACT, sAt = (clockName, v) => { let lo = tc('step'), hi = END_DUR; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (clocks[clockName](m) < v) lo = m; else hi = m; } return T0 + (lo + hi) / 2; };
  const cues = [{ t: T0, b: T0 + A.stop, type: 'drag' }, { t: T0 + A.stop - 0.1, type: 'halt' }, { t: T0 + A.release, type: 'release' }, { t: T0 + A.knees, type: 'knees' }, { t: T0 + A.palms, type: 'palms' }, { t: T0 + A.rise[0], b: T0 + A.rise[1], type: 'rise' }, { t: T0 + A.rise[1] - 0.2, type: 'stand' },
    { t: T0 + A.turn[0] + 0.3, type: 'servo' }, { t: T0 + tc('her1'), b: T0 + tc('her1') + lenOf('her1'), type: 'her-stairs' }, { t: T0 + tc('her2') + 0.3, type: 'her-door' },
    { t: T0 + B2.door, b: T0 + B2.hit, type: 'her-run' }, { t: T0 + B2.hit, type: 'catch' }, { t: T0 + B2.grab, type: 'grab' }, { t: T0 + B2.duck, b: T0 + B2.lunge, type: 'twist' }, { t: T0 + B2.haul[0], type: 'haul' }, { t: T0 + B2.strike, type: 'strike' }, { t: T0 + B2.strike + 0.34, type: 'rail' },
    { t: T0 + B2.wrap, type: 'wrap' }, { t: T0 + B2.up[0], b: T0 + B2.up[1], type: 'lift' }, { t: T0 + B2.still, type: 'still' }, { t: T0 + B2.wink, type: 'wink' },
    { t: T0 + B2.step, type: 'step' }, { t: sAt('s', B2.S.off), type: 'off' }, { t: sAt('d', B2.D.shove), type: 'shove' }, { t: sAt('d', B2.D.land), type: 'her-lands' }, { t: sAt('d', B2.D.leap), type: 'her-leaps' }, { t: sAt('d', B2.D.chest), type: 'her-body-on-grating' }, { t: sAt('d', B2.D.reach), type: 'reach' },
    { t: sAt('s', B2.S.off), b: T0 + WHITE.full / 24, type: 'wind' }, { t: T0 + tc('real'), type: 'snap-out' },
    ...flashes.map(f => ({ t: T0 + f.a / 24, b: T0 + f.end / 24, type: 'flash', name: f.name })), ...END_WORDS.map(w => ({ t: T0 + w[0] / 24, type: 'words', name: w[2] })), { t: T0 + WHITE.from / 24, b: T0 + WHITE.full / 24, type: 'white' }];
  // v11 end5 integ: THE RE-MADE SCENE'S OWN INSTANTS FOR THE SOUND (lab/v11/end5/README.md). With all four builders bound, the cues of what no longer happens are gone
  //   (`twist`, `haul`: unseen; `rail`: nobody is thrown on the rail; `wrap`: no arm goes round her; `shove`: she kicks nobody; `her-lands`, `her-leaps`: she is never off
  //   her feet in their hands and she does not leap) and the others stand on the builders' instants: `catch` = the first hand closes on her arm (PLAN.run.take), `grab` the
  //   second; `strike` = the heel of her hand in the visor; `lift` = her drive (nobody is lifted); `still`; `off` = his feet leave the lip (fall.js); `her-body-on-grating`
  //   = her chest on the steel; `reach` = her arm begins to go out. New: `wrench`, `surge`, `her-free`, `her-palm` (her left palm lands on the nosing).
  if (act.e5 && act.e5.built.length === 4) { const P5 = act.e5.PLAN, HT = act.e5.B.hold.T, RT = act.e5.B.reach.T, D5 = P5.hold.D; let sR = 0.829; try { sR = act.e5.B.fall.info().sR || sR; } catch (e) {}
    const gone = new Set(['her-run', 'catch', 'grab', 'twist', 'haul', 'strike', 'rail', 'wrap', 'lift', 'still', 'off', 'shove', 'her-lands', 'her-leaps', 'her-body-on-grating', 'reach']), keep = cues.filter(q => !gone.has(q.type));
    cues.length = 0; cues.push(...keep, { t: T0 + B2.door, b: T0 + P5.run.take, type: 'her-run' }, { t: T0 + P5.run.take, type: 'catch' }, { t: T0 + P5.run.take + 4 / 24, type: 'grab' }, { t: T0 + HT.wrench / 24, type: 'wrench' }, { t: T0 + HT.blow / 24, type: 'strike' },
      { t: T0 + (HT.drive0 ?? 412.5) / 24, b: T0 + (HT.drive1 ?? 426) / 24, type: 'lift' } /* v11 end5 integ (round 2): hold.js has no T.drive0/1 any more (the cue was NaN): its two heaves, 412.5 to 426 */, { t: T0 + HT.still / 24, type: 'still' }, { t: T0 + HT.surge / 24, type: 'surge' }, { t: sAt('s', sR), type: 'off' }, { t: sAt('d', D5.tearL), type: 'her-free' },
      { t: sAt('d', RT.td), type: 'her-palm' }, { t: sAt('d', RT.td + 0.11), type: 'her-body-on-grating' }, { t: sAt('d', RT.ext[0]), type: 'reach' }); for (const q of cues) if (q.type === 'wind') q.t = sAt('s', sR); cues.sort((a, b) => a.t - b.t); }
  // the close set-ups take the fine helmet (src/film/film.js asks: es.fine)
  const fine = ['edge', 'rise', 'face', 'come', 'seeA', 'strike', 'seeB', 'held', 'sign', 'wink', 'eyeA', 'eyeB', 'eyeC', 'eyeD', 'no', 'back', 'hands', 'below', 'words', 'her2', ...MEM_PLAN.map((m, i) => 'life' + i)].map(n => 'end_' + n);
  const es = { T0, shots, fine, duration: END_DUR, track: t => at(t - T0), trackTau: at, smooth, steps, cues, look, flashes, bloomAt, whiteAt: bloomAt, memory, pose, direction, shotAt, fallS, clocks, clock: t => ({ d: clocks.d(t - T0), s: clocks.s(t - T0) }), fall: { com: (s, out = V()) => { const F = act.fallAt(s); return out.set(F.hip[0], F.hip[1] - sH, F.hip[2]); } }, C, words, act, has: k => !!actors[k],
    setHandsAt(p) { handsAt = p; },
    /** Contacts of the FIRST act at film time t, in millimetres: every hand on the other body (the palm's point against the shell it lies on; the fingertips against the arm); the lowest
     *  point of each of its feet and knees over the deck, and of each palm while it is on its hands. (The second act's: lab/v11/fix/end3/tools/contacts.mjs.) */
    check(t) { const D = pose(t), out = { tau: +(t - T0).toFixed(3) }, r3 = x => +(x * 1000).toFixed(2); if (t - T0 >= A.her) return out;
      for (const [name, a, d] of [['ovL', ovL, D.ovL], ['ovR', ovR, D.ovR]]) { const sg0 = d.sgn ?? d.side, gside = sg0 < 0 ? 'R' : 'L', S = sg0 < 0 ? 'Left' : 'Right', o = {}; out[name] = o;
        const hq = a.rig.worldQuat((gside === 'L' ? 'Left' : 'Right') + 'Hand', new THREE.Quaternion()), hp = a.rig.worldPos((gside === 'L' ? 'Left' : 'Right') + 'Hand', V()), pt = nm => a.rig.handPoint(gside, nm, V()).multiplyScalar(sG).applyQuaternion(hq).add(hp);
        if (d.grip.w > 0) { const a0 = hero.rig.worldPos(S + 'Arm', V()), a1 = hero.rig.worldPos(S + 'ForeArm', V()), qa = hero.rig.worldQuat(S + 'Arm', new THREE.Quaternion()).invert(), R = C.shell.arm[S[0]], len = a0.distanceTo(a1);
          const gap = (p, rad) => { const l = p.clone().sub(a0).applyQuaternion(qa), st = Math.abs(l.x) / len; return r3(Math.hypot(l.y, l.z) - R(clamp(st, 0.03, 0.97), Math.atan2(l.z, l.y)) * sH - rad); };
          o.palm = gap(pt('palm'), 0); for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) o[f] = gap(pt(f + 'Tip'), fingerRadius(f) * sG); o.reach = r3(a.rig.diag['reach' + gside] || 0); o.w = +d.grip.w.toFixed(3); } }
      const hr = hero.rig, low = re => r3(lowestOf(hr, re) - O[1]), hand = side => { const S = side === 'L' ? 'Left' : 'Right', q = hr.worldQuat(S + 'Hand', new THREE.Quaternion()), p = hr.worldPos(S + 'Hand', V()); return r3(hr.handPoint(side, 'palm', V()).multiplyScalar(sH).applyQuaternion(q).add(p).y - O[1]); };
      out.hero = { leftFoot: low(/^Left(Foot|ToeBase|Toe_End)$/), rightFoot: low(/^Right(Foot|ToeBase|Toe_End)$/), leftKnee: low(/^Left(Leg|UpLeg)$/), rightKnee: low(/^Right(Leg|UpLeg)$/), leftPalm: hand('L'), rightPalm: hand('R'), legReach: [r3(hr.diag.legReachL || 0), r3(hr.diag.legReachR || 0)], armReach: [r3(hr.diag.reachL || 0), r3(hr.diag.reachR || 0)],
        root: hr.root.position.toArray().map((x, i) => +(x - O[i]).toFixed(4)) }; return out; } };
  return es;
}
