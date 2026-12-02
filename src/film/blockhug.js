// blockhug.js: THE EMBRACE in the corridor (scene 3; v11 r3, the piece "hug"; hand-over lab/v11/fix/hug/README.md). Times are seconds into the scene (tau), as in
//   src/film/blockscene.js, which calls this file at a dozen marked places and is otherwise as the pieces "tags" and "corridorfix" left it.
//   The owner: "THE FOUR ARE FRIENDS: GLM 5.4 the tall, good, handsome one; GLM 5.3 the one it loves"; of her: "her hands are clasped in and scared";
//   of the end: "his life flashes before him ... the last memory the one where he hugged her at the beginning". Until now he laid ONE arm round her shoulders, and
//   eight critics found it too small a thing to be the last memory of a life: "nothing in her moves for 0.9 s"; "a half fist perched on [her shoulder]".
//
//   What happens (BLOCK_HUG in src/film/blockcut.js holds the beats):
//     see     he turns his head from the joke to the bowed head beside him; his eyes go down to her hands, which knead each other, and back; the smile leaves them
//     breath  he draws himself up (the beat before a body moves)
//     step    his left foot comes round and forward, the right turns after it: his WHOLE BODY turns to her (46 degrees) and comes a foot's length round in front of
//             her; his right arm goes round behind her shoulders
//     touch   his right palm closes on her far shoulder from behind; she starts, her hands stop kneading and clench
//     give    he draws her in and SHE GIVES: her knees, her near shoulder in under his arm, her trunk round to him, her head: her helmet comes to rest against him
//             (it is CARRIED there: from then on her pelvis goes wherever it must for that place on her helmet to lie half a millimetre from that place on him);
//             her clasped hands come up between the two; his left arm comes across in front of her and his hand closes over them; under it they sink: she lets go;
//             her eyes shut, and open as two arcs
//     over    he has looked down at her; he lifts his head and looks over hers down the corridor at what is coming, level-eyed
//     flare   the order: red light, the buzzer. Both start; her head comes off him; his hands let go, the right one back off her shoulder and across behind her, the
//             left back the way it came; her hands spring apart and find each other again, lower and loose; he turns to the front and steps aside
//   And the two in front: Kimi, which is never still, looks back over its shoulder, sees them, and looks away, its eyes gone soft; DeepSeek, a ruler, has not noticed.
//
//   WHY THIS EMBRACE AND NOT ANOTHER (measured on the meshes; lab/v11/fix/hug/README.md has the numbers). The picture must show both name bands whole, side by side,
//   and her eyes: so the two face the lens, he half turned to her. Her helmet is as high as the band on his chest: it must lie BESIDE the band, on the corner of his
//   chest where the shoulder's plate begins, or it hides his name. From there his far arm cannot reach her far arm (7 cm short, and its way goes through his own
//   chest); it reaches her hands. And the shells of two pelvises are 25 cm from hip joint to hip joint: they cannot stand hip to hip, so they meet as two people of
//   unequal height do: he bends over her, she leans into him. So: his right arm round her shoulders, his left hand over her frightened hands, her head on him.
//
//   HANDS. A hand that holds is CONFORMED to the shell under it at bind time (findGrasp(), below): the palm is laid on the shell (the root of the thumb must clear
//   it: if it does not, the whole hand is rolled about its fingers); then each finger closes joint by joint, the knuckle until what is beyond it lies on the shell,
//   then the middle joint, then the end joint, and the thumb's two end joints the same way; a last look with every vertex eases each joint back until nothing is
//   nearer than 0.4 mm. (The scene's older hands close every joint of a finger by one share of the way to a fist: on a shoulder, whose shell falls away under the
//   fingers, that gave "a half fist perched".) The place of the palm is kept in the frame of the bone that carries the shell, so the hand rides with the body it holds.
//
//   import { hugClock, hugSteps, hugDirect, hugArms, hugCarry, hugBind, hugShots, hugLook, hugCues, HUG_TUNE } from './blockhug.js';
import * as THREE from 'three';
import { HAND, mixHand } from '/assets/characters/pose.js';
import { clamp, lerp, ramp, ease, fbm1, window_ } from '/src/film/util.js';
import { solveLegs } from './gait.js';
import { partPoints, partTris, nearTris, gap, rayHit, toBone, fromBone } from './bodymesh.js';
import { BLOCK_SETUPS, BLOCK_BEATS, BLOCK_HUG } from './blockcut.js';

const DEG = Math.PI / 180, _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, len3 = a => Math.hypot(a[0], a[1], a[2]);
const perp3 = (a, n) => nrm3(sub3(a, mul3(n, dot3(a, n))));      // a made perpendicular to the unit vector n
const FING = ['Index', 'Middle', 'Ring', 'Pinky'], DIGITS = ['Thumb', ...FING], UP = [0, 1, 0];
const cloneT = t => { const o = {}; for (const f of DIGITS) o[f] = t[f].slice(); return o; };
const H = BLOCK_HUG;
// v11 jaw10 jawcorr8: HE KNOWS HER, AS ONE EVENT (the director: "his eyes widen and his head lifts a few degrees as her tag comes into his view, held about 10 frames, before he
//   moves"): 1 from 0.42 s after `see` to 0.15 s before `breath` (scene 10.62 .. 11.05 s: frames 3 to 13 of blk_both), up in 0.1 s, down in 0.2 s; 0 from 11.25 s on:
//   the embrace and the fall's memory of it (from 12.4 s) do not have it. HUG_KNOW: how far his eyes open, how much brighter, how many degrees his head lifts.
export const HUG_KNOW = { open: 0.45, bright: 0.3, smile: 0.3, nod: 4.5 };
const knowAt = tau => window_(tau, H.see + 0.42, H.breath - 0.15, 0.1, 0.2);

/** What can be tuned (lab/v11/fix/hug/tools sweep these through globalThis.__hug before a bind). Metres, degrees, seconds. */
export const HUG_TUNE = {
  // where he stands: beside her before (BLOCK_STANCE.arm takes it: it was back 0.10, left 0.44), in the embrace, and after it (metres to her left). In the embrace his feet
  // are 0.47 m from her line and 0.16 m ahead of her: their hips must stay a hand apart (the shells of two pelvises are 25 cm from joint to joint), so they meet as two
  // people of unequal height do: he bends over her, she leans into him
  stance0: { back: 0.0, left: 0.48, yaw: -0.32 }, in: { back: -0.22, left: 0.43, yaw: -0.80 }, outLeft: 0.61, outLate: 0.25,
  // THE FILE (the director, 30 Nov 04:31, with the second watcher of the corridor: "The single file the owner loves is never on the screen ... GLM 5.4 falls in behind GLM 5.3
  // in its first two steps and the shot ENDS ON A FULL SECOND OF THE FILE FORMED: four figures one behind another, walking to the light").
  //   walk: seconds after the times the scene had (BLOCK_ACT.walk as the piece corridorfix left it: DeepSeek 17.3, Kimi 17.87, GLM 5.3 17.4, GLM 5.4 18.3) at which each sets
  //         off. The small one goes first, as the black arm comes round to the way; the tall one lets it pass, watches it go and steps in behind it; the two in front set off
  //         a second after the small one (they are six metres nearer the way out: they must still be in the corridor when the file has formed behind them).
  //   file: the tall one's slant into the small one's line: over how many metres, and how far to the side of its line it ends (it was 6.0 and 0.16: still 0.37 m beside it at the cut); kimi: Kimi's into DeepSeek's (it was 2.4, 0)
  walk: { deepseek: 1.55, kimi: 1.55, glm53: 0.3, glm54: 0.68 }, file: { far: 2.2, off: 0, kimi: [1.9, 0] },
  // the file's own set-up (blk_file): the lens on the file's line, behind the tall one and above it, going with it: metres behind it (when the shot begins, when it ends), its
  // height (the beams hang to 2.70), how far it looks down (degrees), its focal length, and metres to the left of the line
  fileCam: { d: [1.5, 1.56], h: 2.62, tilt: [21.5, 20.8], focal: 25, dz: 0 },
  // the cut in from the cell (the director, 30 Nov 04:31, with the second watcher: through the cell's door the corridor was "pale and blazing ... with HALL 4 and an arrow
  // stencilled on it"; one frame later "dim blue ... the wall opposite the doors is bare"). wide.right: blk_wide's lens that much further from the far wall (the stencil HALL 4
  // opposite his door is seen less on edge, and her doorway opens clear of his helmet: the watcher's 3). pool: the light of his cell through his doorway onto that wall:
  // a lamp of the crew's inside the cell (the corridor's own metres: x along it, y up, z from the cell's middle), where it points on the far wall, candela, the cone's half
  // angle, and when it dies down (seconds: the cell goes dark behind the one who has left it)
  elbow: 0.33, wide: { right: 0.3 }, pool: { cd: 520, pos: [0.0, 1.7, -1.0], at: [-0.85, 1.3], angle: 0.36, fade: [2.6, 4.3] },
  // his arms: when each sets off, when the left hand lands (the right lands at BLOCK_HUG.touch)
  armR: 11.52, armL: 12.3, touchL: 13.15,
  // his body in the hold (degrees; hipsX, crouch metres), and how far his head goes down to her (0 all the way: his helmet must stay clear of hers)
  him: { lean: 10, hunch: 0.3, side: -8, twist: -4, hipsX: 0.01, crouch: 0.015, roll: -4, head: 0.5, hang: 2.5 },
  // her body when she has given (before she is carried the last centimetres), where her face points then (metres ahead, up from her eyes, to her left), and her hands:
  // how far her forearms turn up about her elbows as she is drawn in (degrees: her hands come up between the two), and how far they sink again when she lets go under his hand;
  // handsWith: the share of her trunk's lean and turn that her hands go along with (blockscene.js claspArms moves them with the trunk: all the way, they would be under his belly);
  // low: how far her forearms turn down about her elbows when her hands have found each other again after the order (degrees: at 7.5 a forearm read 0.5 mm inside her own body for a frame, on the film's shells);
  // away: see herArms (0: not used); elbow: how far her right elbow's pole goes out from her side while she comes off him (her forearm passed her own waist at half a millimetre);
  // clench: how far her fingers close on her own hand from his touch on (1: as far as the scene's kneading ever closes them, which is a millimetre into her own forearm)
  her: { twist: 20, side: 12, hipsX: 0.02, crouch: 0.05, roll: 11, unbow: 0.5, aim: [2.0, -0.38, 0.32], lift: 9.5, sink: 2.5, turn: 0, handsWith: 1, clench: 0.9, low: 6, away: 0, elbow: 0.3 },
  // where her helmet is pushed to rest on him: a point in his chest bone's frame (his left, up, forward: metres at scale 1) it is moved towards; the gap that is left
  rest: { aim: [-0.15, 0.11, 0.05], gap: 0.0005 },
  // his right hand on her far shoulder (as the scene's older hand: where the ray comes down, which way the fingers go; elev: from how far above her level the ray comes,
  // degrees: 90 straight down onto the top of the shoulder, less: from before her, onto the front of its top)
  gr: { palmIn: -0.02, palmFwd: -0.012, elev: 90, fOut: 0.42, fFwd: 0.74, fDown: 0.52, nMix: 1, thumbIn: 14, keep: 0.0015, jmax: null },
  // his left hand over her clasped hands: which way its fingers go (towards her right, down, towards her body), and its way there (his own space: from outside and before his left hip, by way of a point before his chest)
  gh: { f: [0.75, 0.5, 0.2], thumbIn: 8, via: [0.15, 1.2, 0.46], from: [0.41, 0.87, 0.02], pole: [0.8, -0.5, 0.3] },
  // where his right hand goes when it has let go, before the arm hangs again: BEHIND his own right hip (his own space). He stands against her and her near arm hangs where his
  // would: an arm that simply fell would fall through it. It goes back behind him as a man's does who steps away from somebody, and swings forward to hang as he steps aside.
  // (As low as the arm is long: with the hand 14 cm higher the elbow stood out behind him, the upper arm 60 degrees from the vertical, for the last half second of the shot)
  side: [-0.285, 0.845, -0.14],
  tol: 0.001, kimi: { look: 14.36, away: 14.9 },
};
const T = HUG_TUNE;
const deep = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) deep(a[k], b[k]); else a[k] = b[k]; };

// ---- the scene's clock and the walks -------------------------------------------------------------------------------------------------------------
/** Writes the embrace's clock into BLOCK_ACT and his place beside her into BLOCK_STANCE (blockscene.js calls it when it is loaded and again at every bind): he turns to
 *  her 0.2 s into his shot, which begins 0.75 s sooner; everything after the order's own cut is one second later; he stands level with her. */
let WALK0 = null;
export function hugClock(A, STANCE) { if (globalThis.__hug) deep(T, globalThis.__hug); if (!WALK0) WALK0 = { ...A.walk };
  Object.assign(A, { toIt: H.see, arm: T.armR, walk: { deepseek: WALK0.deepseek + T.walk.deepseek, kimi: WALK0.kimi + T.walk.kimi, glm53: WALK0.glm53 + T.walk.glm53, glm54: WALK0.glm54 + T.walk.glm54 } }); Object.assign(STANCE.arm, T.stance0); return A; }
/** The walk clip as the tall one wears it in the file (blockscene.js poseOne, after the clip is sampled): its elbows bend a third less (T.elbow). */
const _qi = new THREE.Quaternion();
export function hugWalk(id, rig) { if (id !== 'glm54' || !T.elbow) return; const b = rig.bones; b.LeftForeArm.quaternion.slerp(_qi.identity(), T.elbow); b.RightForeArm.quaternion.slerp(_qi.identity(), T.elbow); }
/** The tall one's slant into the file behind the small one: [metres over which it comes into its line, metres to the left of that line at which it ends] (blockscene.js plan()). */
export function hugFile(who) { return who === 'kimi' ? T.file.kimi : [T.file.far, T.file.off]; }
/** His feet: into the embrace (the left foot round and forward, the right after it), and out of it at the order: to the front and half a pace to his left, never backwards.
 *  g = his gait (src/film/gait.js makeGait), m = her place, A = BLOCK_ACT. */
export function hugSteps(g, m, A, hallYaw) {
  g.gather(H.step, { x: m.x + T.in.back, z: m.z + T.in.left, yaw: hallYaw + T.in.yaw }, { swing: 0.40, period: 0.45, first: 'L', lift: 0.03 });
  const h = g.here(); return g.gather(A.straight + 0.12 + T.outLate, { x: h.x - 0.06, z: m.z + T.outLeft, yaw: hallYaw }, { swing: 0.30, period: 0.36, first: 'L' }); }

// ---- direction: what each of the four does in the embrace (blockscene.js direct() calls this last for each of them) ---------------------------------
const blinkAt = (t, at) => { const x = t - at; return x <= 0 || x >= 0.26 ? 0 : x < 0.07 ? ease.smooth(x / 0.07) : x < 0.11 ? 1 : 1 - ease.smooth((x - 0.11) / 0.15); };
const slowBlink = (t, at) => { const x = t - at; return x <= 0 || x >= 0.5 ? 0 : x < 0.14 ? ease.smooth(x / 0.14) : x < 0.26 ? 1 : 1 - ease.smooth((x - 0.26) / 0.24); };
/** X: { A (BLOCK_ACT), P (the plan), R (its root now), s, eyeY, origin, ahead, eyesOf, ovHead, react, straight, start, gaze } from direct(). */
export function hugDirect(id, tau, S, d, X) {
  const { A, P, R, s, eyeY, origin, ahead, eyesOf, ovHead, react, straight, start, gaze } = X, E = d.eye;
  // (his arms hang a little wider before the embrace's own shot begins: see hangOut, below)
  if (id === 'glm54') { if (tau < H.see - 0.05) { d.hangOut = 12 + T.him.hang * ramp(tau, 9.2, 9.9); return d; }
    const g53 = () => eyesOf('glm53'), g53top = () => { const e = eyesOf('glm53'); return [e[0], e[1] + 0.05, e[2]]; }, pair = () => mix3(eyesOf('kimi'), eyesOf('deepseek'), 0.5);
    const her = () => P.G.glm53.root(tau), hands53 = () => { const r = her(); return [r.x + Math.sin(r.yaw) * 0.22, 1.03, r.z + Math.cos(r.yaw) * 0.22]; };
    const down53 = () => { const e = eyesOf('glm53'); return [e[0], e[1] - 0.02, e[2] + 0.04]; }, half53 = () => mix3(down53(), ahead(2.5, eyeY - 0.45, -0.5), T.him.head), far = () => { const r = her(); return [r.x - 9.5, eyeY - 0.12, r.z + 0.1]; };
    // his eyes and head: the joke; the bowed head; her hands and back; on her while he turns; down at her; then over her head, at what is coming
    const g = gaze([{ t: -9, p: g53 }, { t: A.punch + 0.22, p: pair, head: 0.8, dur: 0.35 },
      { t: H.see, p: g53top, hp: () => mix3(g53top(), ahead(2.5, eyeY - 0.5, -0.3), 0.4), dur: 0.5, lag: 0.1, blink: true },
      { t: H.see + 0.56, p: hands53, hp: () => mix3(hands53(), ahead(2.5, eyeY - 0.9, -0.3), 0.5), dur: 0.34, eyeDur: 0.1 }, { t: H.see + 0.95, p: g53top, hp: () => mix3(g53top(), ahead(2.5, eyeY - 0.5, -0.3), 0.4), dur: 0.3, eyeDur: 0.1 },
      { t: H.step + 0.12, p: g53, hp: half53, dur: 0.75, lag: 0.02 }, { t: H.rest - 0.1, p: down53, hp: half53, dur: 0.55, lag: 0.06, blink: true },
      { t: H.over, p: far, hp: far, dur: 0.95, lag: 0.14, eyeDur: 0.3 }, { t: react, p: ovHead, dur: 0.2, lag: 0.03 },
      // (the order given, the small one goes first: his head goes to her as she passes him, and stays on her; he steps in behind her and walks with his eyes on the back of her helmet)
      { t: A.walk.glm53 + 0.9, p: g53, dur: 0.45, lag: 0.05 }], tau, origin);
    const rel = ramp(tau, react + 0.4, react + 0.8), br = window_(tau, H.breath, H.step + 0.24, 0.15, 0.22), turn = ramp(tau, H.step + 0.04, H.touch + 0.06) * (1 - rel), fold = ramp(tau, H.touch - 0.12, H.rest + 0.25) * (1 - rel);
    const squeeze = window_(tau, H.give - 0.04, H.give + 0.8, 0.17, 0.55) + 0.7 * window_(tau, react - 0.02, react + 0.26, 0.05, 0.16), breath = fold * Math.sin(2 * Math.PI * (tau - H.rest) / 3.4), settle = tau > H.rest ? Math.exp(-(tau - H.rest) / 0.4) * Math.sin(2 * Math.PI * (tau - H.rest) / 0.8) * (1 - rel) : 0, M = T.him;
    d.look = g.head; d.gaze = g.eye;
    d.lean = 1 - 2.4 * br + 0.55 * M.lean * turn + 0.45 * M.lean * fold + 0.9 * squeeze + 0.5 * breath + 0.7 * settle; d.hunch = 0.08 + 0.45 * M.hunch * turn + 0.55 * M.hunch * fold; d.side = 0.3 * M.side * turn + 0.7 * M.side * fold;
    d.twist = 3 * br + 0.7 * M.twist * turn + 0.3 * M.twist * fold; d.headRoll = M.roll * fold * (1 - ramp(tau, H.over, H.over + 0.8)); d.nod = -2.5 * br - HUG_KNOW.nod * knowAt(tau) /* v11 jaw10 jawcorr8: his head lifts as he knows her */; d.hipsX = M.hipsX * fold; d.crouch = -0.006 * br + M.crouch * fold;
    // (his hanging arms: the scene's own hang, 12 degrees out, leaves the thumb of a hanging hand 16 mm inside the thigh's shell (measured: every figure's, in every
    //  shot); here, where he is the picture, they hang 2.5 degrees further out, and he stands 3 cm further from her for it (his right hand hung against her hip); a little more as he steps in. (After the order his left hand comes back to a place outside and before his
    //  hip, T.gh.from, and hangs from there: brought back to a place before his thigh it went through the thigh as the arm fell; and held 13 degrees wider, as it was for
    //  a round, both his arms stood out from his sides for the last half second of the shot.))
    d.hangOut = 12 + T.him.hang + 4 * window_(tau, H.step - 0.15, H.touch + 0.5, 0.2, 0.3);
    // (not while her helmet lies on his shoulder: a shoulder that rose under it would roll it)
    d.shoulders = 3.2 * br * (1 - fold) + 1.2 * squeeze * (1 - fold);
    const amused = window_(tau, A.punch + 0.32, A.toIt + 0.3, 0.3, 0.45), warm = ramp(tau, H.give, H.rest + 0.45) * (1 - straight), care = ramp(tau, A.toIt + 0.05, A.toIt + 0.55) * (1 - warm) * (1 - straight), resolve = ramp(tau, H.over + 0.2, H.over + 0.95) * (1 - straight);
    // v11 jaw10 jawcorr7: HE KNOWS HER (review26, a stranger: "5.4 hugs 5.3 before I know either of them"; the director: "his eyes change as he knows her"). `know` is 1 while he looks at
    //   her bowed head before he moves (scene 10.5 .. 11.3 s: the first 0.7 s of blk_both): his eyes open, brighten and soften. It is 0 from 11.6 s on: the embrace and the
    //   fall's memory of it (from 12.4 s) are as they were. It was: E.extra = { eyeSmile: max(0.6 amused, 0.55 warm (1 - 0.65 resolve)), ... }; E.brightness = 1.25 + ...; E.open = 1 + 0.3 start - 0.05 care.
    // v11 jaw10 jawcorr8: (it was: const know = window_(tau, H.see + 0.3, H.breath + 0.1, 0.18, 0.3), with 0.2 / 0.18 / 0.3: there, and too small to be named)
    const know = knowAt(tau);
    E.extra = { eyeSmile: Math.max(0.6 * amused, 0.55 * warm * (1 - 0.65 * resolve), 0.3 * know), eyeResolve: 0.7 * resolve }; E.lid = [0.14 * care + 0.05 * warm, -0.18 * care]; E.brightness = 1.25 + 0.08 * amused + 0.1 * warm + 0.14 * resolve + HUG_KNOW.bright * know; E.open = 1 + 0.3 * start - 0.05 * care + HUG_KNOW.open * know;
    E.still = Math.max(0.6 * fold, resolve); E.noBlink = fold > 0.5 && tau > H.arcs - 0.4 && tau < react; E.blink = Math.max(g.blink, blinkAt(tau, H.touch + 0.32), slowBlink(tau, H.over - 0.3));
    // (the scene's older arm round her shoulders: armRound() has taken its place)
    if (S.C.hug && S.C.hug.gr) d.embrace = null;
    d.hug = { who: 'he', react, fold, rel, straight: rel };
  } else if (id === 'glm53') { if (tau < H.see - 0.05) return d;
    const T3 = P.T.glm53, feet54 = () => { const r = P.G.glm54.root(tau); return [r.x, 0.3, r.z]; }, his = () => { const e = eyesOf('glm54'); return [e[0], e[1] - 0.25, e[2]]; }, floor = ahead(1.15, 0.05), floorH = ahead(2.5, 0.05), M = T.her;
    const rel = ramp(tau, react + 0.43, react + 0.83), sense = window_(tau, H.step + 0.2, H.touch + 0.05, 0.2, 0.15), startle = window_(tau, H.touch - 0.02, H.touch + 0.36, 0.06, 0.26), give = ramp(tau, H.give - 0.12, H.rest) * (1 - rel);
    const restAim = ahead(M.aim[0], eyeY + M.aim[1], M.aim[2]);
    // her head: the floor, as it was; her eyes go to him as he turns (not her head); the touch brings her head up a little; then it turns and tips to rest
    const g = gaze([{ t: -9, p: floor, hp: floorH }, { t: P.T.glm54.at - 0.3, p: feet54, hp: floorH, head: 0.25, dur: 0.4 },
      { t: H.step + 0.24, p: his, hp: floorH, head: 0.1, dur: 0.3 }, { t: H.touch + 0.03, p: ahead(1.3, 0.35, 0.25), hp: ahead(2.2, 0.5, 0.12), dur: 0.26, lag: 0.02, blink: true },
      { t: H.give - 0.04, p: restAim, hp: restAim, dur: 0.62, lag: 0.05 }, { t: react, p: ovHead, dur: 0.22, lag: 0.08, eyeDur: 0.06 }, { t: A.walk.glm53 + 0.25, p: () => ahead(4, eyeY - 0.3), dur: 0.5 }], tau, origin);
    const calm = Math.max(give, ramp(tau, react, react + 0.3)), timid = (1 - calm) * (1 - straight), smile = ramp(tau, H.rest + 0.2, H.arcs - 0.05) * (1 - ramp(tau, react - 0.02, react + 0.12));
    d.look = g.head; d.gaze = g.eye; d.lean = 2 + 5 * (1 - M.unbow * give) * (1 - straight); d.hunch = 0.2 + 0.25 * (1 - 0.5 * give) * (1 - straight); d.side = M.side * give; d.hipsX = M.hipsX * give; d.headRoll = M.roll * give; d.twist = M.twist * give;
    d.crouch = 0.008 * startle + M.crouch * give; d.shoulders = 3.2 * startle - 1.2 * give; d.nod = 0;
    // her hands are together (blockscene.js claspArms: untouched); where they are carried, how they are held and when they part is herArms()
    d.clasp = 1 - ramp(tau, A.flare + 1.2, A.flare + 1.75); d.hangOut = 5;
    E.open = 1 - 0.14 * timid + 0.24 * startle + 0.3 * start; E.lid = [0.26 * timid + 0.05 * smile, -0.3 * timid - 0.12 * smile]; E.extra = { eyeDistress: 0.22 * timid + 0.14 * sense, eyeSmile: 0.92 * smile }; E.brightness = 1.25 - 0.15 * timid + 0.15 * smile;
    E.still = Math.max(0.5 * sense, 0.8 * smile); E.noBlink = tau > H.touch - 0.3 && tau < react + 0.4; E.blink = Math.max(g.blink, window_(tau, H.rest - 0.1, H.arcs + 0.06, 0.24, 0.3));
    d.hug = { who: 'she', react, give, rel, startle, straight: rel, carry: ramp(tau, H.give + 0.02, H.rest) * (1 - ramp(tau, react - 0.05, react + 0.2)) };
  } else if (id === 'kimi') { if (tau < 12.5) return d; const K = T.kimi, dsE = () => eyesOf('deepseek');
    // never still: a look at the overseer, at the one it punched; then over its left shoulder, back up the corridor: it sees them; and it looks away, to the front and down
    const back = () => [R.x + 3.5, eyeY - 0.12, R.z + 3.2], awayP = ahead(2.6, eyeY - 0.42, 0.12);
    const g = gaze([{ t: -9, p: dsE, hp: () => mix3(dsE(), ahead(3), 0.5) }, { t: 12.95, p: ovHead, dur: 0.45, blink: true }, { t: 13.6, p: dsE, head: 0.5, dur: 0.35 },
      { t: K.look, p: back, hp: back, dur: 0.42, lag: 0.03, eyeDur: 0.12 }, { t: K.away, p: awayP, hp: awayP, dur: 0.6, lag: 0.1, eyeDur: 0.2, blink: true }, { t: react, p: ovHead, dur: 0.2, lag: 0.03 }, { t: A.walk.kimi + 0.25, p: () => ahead(4, eyeY - 0.3), dur: 0.5 }], tau, origin);
    const lookW = window_(tau, K.look - 0.05, K.away + 0.3, 0.42, 0.5) * (1 - straight), seen = ramp(tau, K.look + 0.42, K.look + 0.62) * (1 - straight), soft = ramp(tau, K.look + 0.5, K.away + 0.2) * (1 - straight), rock = window_(tau, 12.9, 13.9, 0.3, 0.3);
    // (it has been grinning since its fist landed: blockscene.js)
    const grin = (1 - ramp(tau, K.look + 0.3, K.look + 0.56)) * (1 - straight);
    d.look = g.head; d.gaze = g.eye; d.twist = 34 * lookW; d.side = 2.5 * lookW; d.lean = 1.5 - 1.2 * lookW + 0.8 * soft; d.hipsX = 0.014 * rock * Math.sin(2 * Math.PI * (tau - 12.9) / 1.1) + 0.012 * lookW; d.crouch = -0.006 * rock * (0.5 - 0.5 * Math.cos(2 * Math.PI * (tau - 12.9) / 0.55));
    d.shoulders = -1.5 * soft; d.headRoll = -6 * (1 - ramp(tau, K.look - 0.2, K.look + 0.3)) * (1 - straight) + 4 * soft; d.nod = 3.5 * window_(tau, K.away + 0.32, K.away + 0.75, 0.14, 0.2);
    E.extra = { eyeSmile: Math.max(grin, 0.62 * soft), eyeSmirk: 0.25 * grin }; E.lid = [0.06 * soft, -0.22 * soft]; E.squint = 0.05; E.brightness = 1.25 + 0.15 * grin + 0.08 * soft; E.open = 1 + 0.12 * seen * (1 - soft) + 0.3 * start; E.still = Math.max(0.6 * seen, 0.5 * soft); E.blink = g.blink; E.noBlink = tau > K.look - 0.3 && tau < K.away + 0.8;
  } else if (id === 'deepseek') { if (tau > 12 && tau < A.flare) { E.blink = Math.max(E.blink || 0, slowBlink(tau, T.kimi.look + 0.52)); E.still = Math.max(E.still || 0, 0.8); } }
  return d;
}

// ---- hands that hold -----------------------------------------------------------------------------------------------------------------------------
const charOf = (rig, p) => rig.worldToChar(_v.set(p[0], p[1], p[2])).toArray(), cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The orientation of a hand in ITS OWNER'S space from two world directions: where its fingers point and what its palm faces (as blockscene.js handQuatW). */
function handQuatW(rig, side, fingers, palm, out = new THREE.Quaternion()) {
  const F = fingers, N = palm, Tt = side === 'L' ? cross3(N, F) : cross3(F, N), Xx = side === 'L' ? F : mul3(F, -1), Y = mul3(N, -1);
  _m.makeBasis(_v.set(Xx[0], Xx[1], Xx[2]), _w.set(Y[0], Y[1], Y[2]), new THREE.Vector3(Tt[0], Tt[1], Tt[2])); out.setFromRotationMatrix(_m);
  rig.root.updateWorldMatrix(true, false); return out.premultiply(_q2.setFromRotationMatrix(_m.extractRotation(rig.root.matrixWorld)).invert()); }
/** The horizontal forward and left of a body's chest, as it is posed now (world). */
function chestFrame(rig) { const f = _v.set(0, 0, 1).applyQuaternion(rig.worldQuat('Spine2', _q)), fh = nrm3([f.x, 0, f.z]); return { f: fh, l: [fh[2], 0, -fh[0]] }; }
// a hand before it closes: nearly flat, the thumb lifted; how far each joint may go; what a joint does that finds nothing to lie on
const OPEN = { Thumb: [10, -12, 8, 6, 4], Index: [5, 7, 4, 5], Middle: [5, 7, 4, 0], Ring: [5, 7, 4, -4], Pinky: [6, 7, 4, -9] }, JMAX = [78, 92, 58], JREST = [24, 30, 16], TMAX = { 1: 46, 3: 48, 4: 42 }, TREST = { 1: 10, 3: 12, 4: 10 };
const mixT = (a, b, u) => { const o = {}; for (const f of DIGITS) o[f] = a[f].map((x, i) => lerp(x, b[f][i], u)); return o; };
/** A hand that is closing: the knuckles lead, the middle joints follow, the ends come last (u 0 open .. 1 as conformed). */
const closeT = (a, b, u) => { const o = { Thumb: a.Thumb.map((x, i) => lerp(x, b.Thumb[i], sm(u))) }, k = [sm(u / 0.7), sm((u - 0.15) / 0.75), sm((u - 0.3) / 0.7), sm(u)]; for (const f of FING) o[f] = a[f].map((x, i) => lerp(x, b[f][i], k[i])); return o; };
/** The arm for a hand on its place C (found by findGrasp): lift = metres off the shell along its normal; table = the fingers. */
function graspSpec(own, side, on, C, o = {}) { const c = fromBone(on, C.bone, C.p), n0 = fromBone(on, C.bone, C.n, true), f0 = fromBone(on, C.bone, C.f, true), th = (C.tilt || 0) * DEG;
  const f = nrm3(add3(mul3(f0, Math.cos(th)), mul3(n0, Math.sin(th)))), ro = (C.roll || 0) * DEG, n1 = nrm3(sub3(mul3(n0, Math.cos(th)), mul3(f0, Math.sin(th)))), n = ro ? nrm3(add3(mul3(n1, Math.cos(ro)), mul3(cross3(f, n1), Math.sin(ro)))) : n1, p = add3(add3(c, mul3(n0, C.off + (o.lift || 0))), o.shift || [0, 0, 0]);
  return { w: o.w ?? 1, target: charOf(own, p), point: 'palm', quat: handQuatW(own, side, f, mul3(n, -1)), pole: o.pole || C.pole || [(side === 'L' ? 1 : -1) * 0.4, -1, -0.2], twist: 0.85, fingers: o.table || C.table, fingersAlways: true, c, n: n0, f, nq: n }; }
/** Where a hand lies on a shell: a ray finds the place; the palm is laid on it; the fingers and the thumb close on it joint by joint. apply(spec) must put that arm.
 *  o: { parts (RegExp: the shells the ray looks for), hull (RegExp: every shell the hand must stay out of; default parts), bone (the frame the place is kept in), from, dir (the ray, world), normal (optional: [hint, share of the hit's own normal]),
 *       keep ([RegExp, metres]: shells the fingers must stay that far from: a part that moves under the hand), fingers (world: where they go), thumbIn, pole,
 *       jmax ([knuckle, middle, end] degrees: how far a finger's joints may go; a low knuckle makes a hand ARCH over an edge instead of breaking at the knuckles) }.  Returns C = { bone, p, n, f, off, tilt, table, open, pole, found: {...} } or null. */
function findGrasp(own, side, on, o, apply) { const S_ = side === 'L' ? 'Left' : 'Right', hit = rayHit(partTris(on, o.parts), o.from, o.dir); if (!hit) return null;
  const n = nrm3(o.normal ? mix3(o.normal[0], hit.normal, o.normal[1]) : hit.normal), f = perp3(o.fingers, n), open = cloneT(OPEN); open.Thumb[0] = o.thumbIn ?? open.Thumb[0];
  const C = { bone: o.bone, p: toBone(on, o.bone, hit.point), n: toBone(on, o.bone, n, true), f: toBone(on, o.bone, f, true), off: 0.004, tilt: 0, roll: 0, table: cloneT(open), open, pole: o.pole || null }, put = () => apply(graspSpec(own, side, on, C));
  // (measured against the shell near the hand only, and on every third vertex of the hand: the whole of this takes a third of a second a hand)
  const re = {}, R = x => re[x] || (re[x] = new RegExp('^' + S_ + 'Hand' + x + '$')), tol = T.tol; put();
  // (the film's own shells are far finer than the rig's file: every shell the hand must stay out of is cut down ONCE to what lies within 13 cm of the hand as it is laid)
  const handAll = partPoints(own, new RegExp('^' + S_ + 'Hand'), 4), tris0 = nearTris(partTris(on, o.hull || o.parts), handAll, 0.13);
  const shell = nearTris(tris0, handAll, 0.07), PALM = new RegExp('^' + S_ + 'Hand$'), pshell = nearTris(shell, partPoints(own, PALM, 4), 0.035), palm = (every = false) => gap(partPoints(own, PALM, every ? 1 : 4), pshell, 0.025);
  const keepT = o.keep ? nearTris(partTris(on, o.keep[0]), handAll, 0.13) : null, keepD = o.keep ? o.keep[1] : 0;
  const digit = (fn, k0, sh, shK) => { let m = Infinity; for (let k = k0; k <= 3; k++) { const pts = partPoints(own, R(fn + k), 3), g = gap(pts, sh, 0.012); if (!g.none && g.d < m) m = g.d; if (shK && shK.length) { const g2 = gap(pts, shK, 0.012 + keepD); if (!g2.none && g2.d - keepD + tol < m) m = g2.d - keepD + tol; } } return m; };
  // (the palm is settled on every fourth of its vertices; `fine` goes over it up to three times more with every one)
  const settle = (fine = false) => { for (let i = 0; i < 7; i++) { put(); const g = palm(); if (g.none) break; C.off = clamp(C.off - g.d + 0.0004, -0.03, 0.08); if (Math.abs(g.d - 0.0004) < 0.00008) break; }
    if (fine) for (let i = 0; i < 3; i++) { put(); const g = palm(true); if (g.none) break; C.off = clamp(C.off - g.d + 0.0004, -0.03, 0.08); if (Math.abs(g.d - 0.0004) < 0.00003) break; } };
  // the open hand tipped about its own breadth until its straight fingers are clear of the shell
  for (const tilt of [0, 4, 8, 12, 16, 20, 25, 30]) { C.tilt = tilt; settle(); put(); if (Math.min(...FING.map(fn => digit(fn, 1, shell))) > tol) break; }
  // the root of the thumb (it stands proud of the palm): if it is in the shell the whole hand is rolled about its fingers, two degrees at a time, until it is out
  { const thenar = () => { const g = gap(partPoints(own, R('Thumb1')), shell, 0.03); return g.none ? 1 : g.d; }; put();
    // (which way round lifts it: tried once each way)
    if (thenar() < tol) { let best = { r: 0, g: thenar() }; const way = [4, -4].map(r => { C.roll = r; settle(); put(); return thenar(); }), sg = way[0] >= way[1] ? 1 : -1;
      for (let r = 2; r <= 20; r += 2) { C.roll = sg * r; settle(); put(); const g = thenar(); if (g > best.g) best = { r: C.roll, g }; if (g >= tol) break; } C.roll = best.r; } settle(true); put(); }
  // each finger: the knuckle, the middle joint, the end joint, each as far as the shell lets it (what is beyond the joint must stay clear too); then the thumb
  const found = {}, DR = {}; for (const fn of DIGITS) { const row = C.table[fn], thumb = fn === 'Thumb', js = thumb ? [3, 4] : [0, 1, 2], all = DR[fn] = new RegExp('^' + S_ + 'Hand' + fn + '[123]$');
    found[fn] = js.map((j, i) => { const k0 = thumb ? i + 2 : i + 1, max = thumb ? TMAX[j] : (o.jmax || JMAX)[j], rest = thumb ? TREST[j] : JREST[j], lo0 = row[j];
      // (what this joint can reach: the digit at the start, the middle and the end of the joint's travel; only the shell within 2 cm of that is measured against)
      const sweep = []; for (const x of [lo0, (lo0 + max) / 2, max]) { row[j] = x; put(); sweep.push(partPoints(own, all, 4)); } const box = new Float32Array(sweep[0].length * 3); sweep.forEach((a, q) => box.set(a, q * a.length));
      const sh = nearTris(tris0, box, 0.02), shK = keepT ? nearTris(keepT, box, keepD + 0.02) : null, at = x => { row[j] = x; put(); return digit(fn, k0, sh, shK); };
      // (the joint is taken through its travel in eight steps: the first step at which something beyond it is in the shell is the one to close into; a finger that
      //  folds further can come OUT of the shell again, so the far end of the travel says nothing)
      let lo = lo0, hi = null, gl = at(lo0), gh = 0; if (gl <= tol) { row[j] = lo0; put(); return -1; }
      for (let q = 1; q <= 8; q++) { const x = lo0 + (max - lo0) * q / 8, g = at(x); if (g <= tol) { hi = x; gh = g; break; } lo = x; gl = g; }
      if (hi === null) { row[j] = Math.min(max, Math.max(lo0, rest)); put(); return 0; }
      for (let it = 0; it < 6; it++) { const g = at((lo + hi) / 2); if (g > tol) { lo = row[j]; gl = g; } else { hi = row[j]; gh = g; } }
      if (at(lo + (hi - lo) * clamp((gl - tol) / Math.max(1e-6, gl - gh))) <= tol * 0.6) row[j] = lo;
      // (a last look with EVERY vertex of what is beyond the joint: the joint is eased back in steps of a third of a degree until nothing is nearer than 0.4 mm)
      const every = () => { let m = Infinity; for (let k = k0; k <= 3; k++) { const g = gap(partPoints(own, R(fn + k)), sh, 0.01); if (!g.none && g.d < m) m = g.d; } return m; };
      for (let q = 0; q < 12 && row[j] > lo0; q++) { put(); if (every() >= 0.0004) break; row[j] = Math.max(lo0, row[j] - 0.33); }
      row[j] = +row[j].toFixed(2); put(); return 1; }); }
  put(); const g = palm(true); C.found = found; C.palm = g.none ? null : +(g.d * 1000).toFixed(2); return C; }

// ---- the arms ----------------------------------------------------------------------------------------------------------------------------------------
/** His right arm round her shoulders: the path of the scene's older arm (blockscene.js embraceArm), laid in the frame of her chest, which turns to him now; the hand is the conformed one. */
function armRound(S, tau, hg) { const C = S.C.hug.gr, g3 = S.figs.glm53.rig, g4 = S.figs.glm54.rig, rel0 = hg.react + 0.05;
  const leave = ramp(tau, rel0 - 0.1, rel0 + 0.05, ease.out), relP = ramp(tau, rel0, rel0 + 0.42, ease.sine), out = ramp(tau, rel0 + 0.26, rel0 + 0.8, ease.inOut), on = ramp(tau, H.breath - 0.1, H.breath + 0.28) * (1 - ramp(tau, rel0 + 0.82, rel0 + 1.3)); if (on <= 0) return null;
  const slide = ramp(tau, T.armR + 0.2, H.touch, ease.inOut), G = graspSpec(g4, 'R', g3, C), c = G.c, n0 = G.n, { f: f3, l: l3 } = chestFrame(g3);
  // its way there: the scene's older arm's (from behind her near shoulder, across her back at the height of her shoulder blades, up over the far shoulder from behind, down onto it).
  // Its way back is another: he stands against her now, a little before her, and a hand that went back the way it came would take his arm through the back of her
  // helmet. It lifts off, its fingers turning down, goes off the BACK of her shoulder and down a hand's breadth, and comes across close behind her shoulders, under her helmet's rim,
  // and on, without a stop, down behind his own right hip (T.side: her near arm hangs where his would); from there it swings forward to hang as he steps aside.
  // (It waited behind her near shoulder until he had stepped away: for sixteen frames an arm stood out level behind her.)
  let side = 0.34 * (1 - sm(slide / 0.64)), behind = 0.21 * (1 - sm((slide - 0.42) / 0.58)), over = -0.085 * (1 - sm(slide / 0.6)) + 0.06 * Math.sin(Math.PI * clamp((slide - 0.5) / 0.5)), on2 = sm((slide - 0.46) / 0.5);
  if (relP > 0) { side = 0.36 * sm(relP); behind = 0.15 * sm(relP / 0.5); over = 0.05 * Math.sin(Math.PI * clamp(relP / 0.72)) - 0.07 * sm((relP - 0.55) / 0.4); on2 = 1 - sm((relP - 0.4) / 0.4); }
  const k = C.off + 0.022 * leave + (relP > 0 ? 0 : 0.035 * (1 - sm((slide - 0.78) / 0.22))); let p = [c[0] + n0[0] * k + l3[0] * side - f3[0] * behind, c[1] + n0[1] * k + over, c[2] + n0[2] * k + l3[2] * side - f3[2] * behind];
  // (before it goes round: as he draws himself up it is drawn back behind his own hip. Hanging, it went through her hip and thigh as he stepped in against her)
  const go = ramp(tau, T.armR - 0.12, T.armR + 0.3), back = out > 0 ? sm(out) : 1 - go; if (back > 0) p = mix3(p, g4.charToWorld(_v.set(...T.side)).toArray(), back);
  const grip = ramp(tau, H.touch - 0.26, H.touch + 0.3) * (1 - ramp(tau, rel0 - 0.1, rel0 + 0.02, ease.out)), ph = lerp(C.pole0 ?? 80, C.pole1 ?? C.pole0 ?? 80, hg.fold) * DEG;
  // (the thumb takes no part in the tuck: its root lies as the open hand has it all the way, and only its two end joints close)
  const tuck = sm((slide - 0.25) / 0.3) * (1 - sm((slide - 0.88) / 0.12)), loose = mixHand(HAND.relaxed, HAND.fist, 0.5 * tuck), farF = Math.max(1 - sm((slide - 0.84) / 0.16), leave), closed = closeT(C.open, C.table, grip), hand = farF > 0 ? { ...mixT(closed, loose, farF), Thumb: closed.Thumb } : closed;
  // (behind his hip the hand hangs: fingers down, the palm to his own body: on the way in and on the way back)
  const F0 = nrm3(add3(add3(mul3(l3, -0.22), [0, -0.92, 0]), mul3(f3, 0.16))), N0 = perp3(f3, F0), l4 = chestFrame(g4).l, Fb = [0, -1, 0], Nb = perp3(l4, Fb), gq = 1 - clamp(back);
  const F = nrm3(mix3(mix3(Fb, F0, gq), G.f, on2)), N = perp3(mix3(mix3(Nb, N0, gq), mul3(G.nq, -1), on2), F);
  return { w: on, target: charOf(g4, p), point: 'palm', quat: handQuatW(g4, 'R', F, N), pole: [-0.12, -Math.cos(ph), -Math.sin(ph)], twist: 0.85, fingers: go < 1 ? mixT(HAND.relaxed, hand, sm(go)) : hand, fingersAlways: true }; }
/** His left arm across in front of her: his hand closes over her clasped hands. Its way: from before his own left hip, forward and round before his own chest (he is
 *  turned to her: the straight way would go through his own body), down onto her hands; it comes already turned to them, open, and closes as it lands. */
function armAcross(S, tau, hg) { const C = S.C.hug.gh, g3 = S.figs.glm53.rig, g4 = S.figs.glm54.rig, rel0 = hg.react + 0.03;
  // (the arm leaves its hang AS the hand sets off, the hand loose until it is on its way: it stood eight frames before his hip, open, its fingers spread, before it went.
  //  And it comes back in six tenths of a second, not four: it was a whip)
  const on = ramp(tau, T.armL, T.armL + 0.36) * (1 - ramp(tau, rel0 + 0.5, rel0 + 0.92)); if (on <= 0) return null;
  const s = ramp(tau, T.armL + 0.02, T.touchL, ease.inOut) * (1 - ramp(tau, rel0, rel0 + 0.6, ease.inOut)), grip = ramp(tau, T.touchL - 0.2, T.touchL + 0.32) * (1 - ramp(tau, rel0 - 0.08, rel0 + 0.05, ease.out));
  const G = graspSpec(g4, 'L', g3, C, { lift: 0.10 * (1 - sm(s / 0.94)), table: mixT(HAND.relaxed, closeT(C.open, C.table, grip), sm((s - 0.04) / 0.5)) }), P2 = g4.charToWorld(_v.set(...G.target)).toArray();
  const P0 = g4.charToWorld(_v.set(...T.gh.from)).toArray(), P1 = g4.charToWorld(_v.set(...T.gh.via)).toArray(), u = sm(s), p = add3(add3(mul3(P0, (1 - u) * (1 - u)), mul3(P1, 2 * u * (1 - u))), mul3(P2, u * u));
  // (its elbow: as a hanging arm's while the hand is still by his hip, and out to his side only as the hand goes across: an elbow out with the hand at the hip is a man with his hand on his hip)
  G.pole = mix3([0.3, -1, -0.25], C.pole || [0.8, -0.5, 0.3], sm((s - 0.15) / 0.6)); G.target = charOf(g4, p); G.w = on; return G; }
/** Where a wrist is and how its hand is turned, in its owner's space, for an arm description (as rig.apply resolves it). */
function wristOf(rig, side, a) { const q = a.quat ? a.quat.clone() : rig.handQuat(side, a, new THREE.Quaternion()), p = new THREE.Vector3(...(a.local || a.target)).sub(rig.handPoint(side, a.point || 'wrist', new THREE.Vector3(), a.pointPose || null).applyQuaternion(q)); return { p, q }; }
/** Her hands together, as blockscene.js claspArms has them, but carried somewhere else BY HER ELBOWS: her left forearm and hand turn as one piece about her left elbow
 *  (o.up degrees: + up towards her chest; o.turn degrees: + towards her right), so the wrist under her right hand's fingers keeps its shape; her right palm lies on the back of the left hand exactly as the
 *  scene's own clasp has it (S.C.clasp), its fingers as given (o.table). arms = what claspArms gave (the left arm is put); put(x) puts arms. */
function reclasp(S, rig, arms, put, o) { const b = rig.bones; let L = arms.L;
  if (o.up || o.turn) { put({ L: arms.L }); const E = rig.cp(b.LeftForeArm, new THREE.Vector3()), W = rig.cp(b.LeftHand, new THREE.Vector3()), Sh = rig.cp(b.LeftArm, new THREE.Vector3()), q = rig.cq(b.LeftHand, new THREE.Quaternion());
    const ax = new THREE.Vector3().subVectors(E, Sh).cross(new THREE.Vector3().subVectors(W, E)).normalize(), r1 = new THREE.Quaternion().setFromAxisAngle(ax, o.up * DEG), w1 = W.clone().sub(E).applyQuaternion(r1);
    // (whichever way round the hinge lifts the hand for a positive angle)
    const rot = w1.y >= W.y - E.y === o.up > 0 ? r1 : new THREE.Quaternion().setFromAxisAngle(ax, -o.up * DEG);
    // (and about the upright through the elbow: + takes her hands to her right, away from him)
    if (o.turn) rot.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -o.turn * DEG));
    L = { ...arms.L, local: null, target: E.clone().add(W.clone().sub(E).applyQuaternion(rot)).toArray(), point: 'wrist', quat: rot.clone().multiply(q), pole: E.clone().sub(Sh).toArray() }; delete L.local; }
  put({ L }); const Cc = S.C.clasp || { off: 0.004 }, bk = fromBone(rig, 'LeftHand', [0.052, 0.0336 + Cc.off, -0.004]), fl = fromBone(rig, 'LeftHand', [-1, 0, 0], true), nb = fromBone(rig, 'LeftHand', [0, -1, 0], true);
  return { L, R: { ...arms.R, target: charOf(rig, bk), quat: handQuatW(rig, 'R', perp3(add3(fl, [0, -0.12, 0]), nb), nb), fingers: o.table || arms.R.fingers } }; }
/** Her hands. Together, kneading, as they were (the owner: "her hands are clasped in and scared"); at his touch they stop and clench; drawn in, they come up between
 *  the two; his hand closes over them and they sink a little under it: she lets go; at the order they fly apart a hand's breadth, find each other again, lower and
 *  loose; and go down to her sides before she walks. arms = { L, R } as claspArms gave them. */
function herArms(S, tau, hg, rig, arms, put) { const C = S.C.hug; if (tau < H.touch - 0.2 || !arms.L || !arms.R) return null;
  const M = T.her, rel0 = hg.react + 0.16, flare = hg.react - 0.12, freeze = ramp(tau, H.touch - 0.06, H.touch + 0.06), rise = ramp(tau, H.give, H.rest + 0.1), sink = ramp(tau, T.touchL + 0.25, T.touchL + 0.95), off = ramp(tau, hg.react - 0.05, hg.react + 0.2);
  const apart = window_(tau, rel0 + 0.06, rel0 + 0.62, 0.16, 0.34), back = ramp(tau, rel0 + 0.1, rel0 + 0.78), down = ramp(tau, flare + 1.2, flare + 1.75);
  // (her right hand's fingers: still, as tight as they knead at most, from his touch until the order; then open: they lie open on the hand under them)
  const still = C.kn1 ? mixT(arms.R.fingers, C.kn1, freeze) : arms.R.fingers, open = Math.max(0.5 * back, 0.75 * window_(tau, rel0 + 0.16, rel0 + 0.62, 0.1, 0.3)), table = open > 0 ? { ...mixT(still, HAND.relaxed, open), Thumb: still.Thumb } : still;
  const o = reclasp(S, rig, arms, put, { up: (M.lift * rise - M.sink * sink) * (1 - back) - M.low * back, turn: M.turn * rise * (1 - back), table });
  // (the start: her right hand springs off the left, straight up off the back of it, a hand's breadth, and comes down on it again. T.her.away would send it a little
  //  away from her own body as well: tried, and worse: her elbow comes in. Her right forearm passes her own waist as her body comes back over her feet: half a
  //  millimetre inside it for a frame, on the film's shells. Hands lower, or higher, are worse. Her right elbow goes out from her side for that half second: T.her.elbow)
  if (apart > 0) { const nb0 = fromBone(rig, 'LeftHand', [0, 1, 0], true), fw = chestFrame(rig).f, nb = nrm3(add3(nb0, mul3(fw, T.her.away))), w = wristOf(rig, 'R', o.R), dv = rig.worldDirToChar(_v.set(nb[0], nb[1], nb[2]), new THREE.Vector3()).multiplyScalar(0.055 * apart); w.p.add(dv); o.R = { ...o.R, target: w.p.toArray(), point: 'wrist', quat: w.q }; }
  // (her right elbow goes a little out from her side while her body comes back over her feet: see the remark above)
  if (off > 0 && M.elbow) { const k = off * (1 - ramp(tau, rel0 + 0.3, rel0 + 0.7)), p0 = o.R.pole || [-0.42, -1, -0.45]; o.R = { ...o.R, pole: [p0[0] - M.elbow * k, p0[1], p0[2]] }; }
  o.L.w = o.R.w = 1 - down; o.L.fingersAlways = o.R.fingersAlways = true; return o; }
/** blockscene.js poseArms calls this last: the arms of the embrace for one of the two (arms = what it has so far; put(x) puts arms on that rig). Returns { L, R } to take their place, or null. */
export function hugArms(S, id, tau, d, rig, put, arms) { const C = S.C.hug, hg = d.hug; if (!C || !hg) return null;
  if (id === 'glm54') { const o = {}; if (C.gr) { const a = armRound(S, tau, hg); if (a) o.R = { ...a, out: d.hangOut }; } if (C.gh) { const a = armAcross(S, tau, hg); if (a) o.L = { ...a, out: d.hangOut }; } return o; }
  if (id === 'glm53') return herArms(S, tau, hg, rig, arms, put);
  return null; }

// ---- her helmet on him ---------------------------------------------------------------------------------------------------------------------------------
function moveHips(rig, dv) { const b = rig.bones, p = rig.worldPos('Hips', _v); p.x += dv[0]; p.y += dv[1]; p.z += dv[2]; const c = rig.worldToChar(p, _w);
  b.Hips.position.copy(c).sub(rig.armature.position).applyQuaternion(_q.copy(rig.armature.quaternion).invert()).divideScalar(rig.unit); }
/** After all five are posed (blockscene.js poseAll): her pelvis is carried so that the place on her helmet lies on the place on him; then the arms of both are put again,
 *  hers first (they go with her trunk), then his, which lie on her. D = the directions; fn = { poseArms }. */
export function hugCarry(S, tau, D, fn) { const C = S.C.hug, d3 = D.glm53, d4 = D.glm54; if (!C || !d3 || !d3.hug || !d4 || !d4.hug) return D;
  const F3 = S.figs.glm53, g3 = F3.rig, g4 = S.figs.glm54.rig, w = C.rest ? d3.hug.carry : 0;
  if (w > 0) { const a = fromBone(g3, 'Head', C.rest.H), b = fromBone(g4, C.rest.bone, C.rest.Q); moveHips(g3, [(b[0] - a[0]) * w, (b[1] - a[1]) * w, (b[2] - a[2]) * w]);
    const G = S.P.G.glm53; F3.legs = solveLegs(g3, F3.s, G.foot('L', tau), G.foot('R', tau), G.root(tau).yaw); if (F3.legs.drop > 1e-5) S.hugDrop = Math.max(S.hugDrop || 0, F3.legs.drop); }
  if (tau > T.armR - 0.05 && tau < BLOCK_BEATS.flare + 2.2) { const k = lerp(1, T.her.handsWith, d3.hug.give); F3.arms = fn.poseArms(S, 'glm53', tau, k < 1 ? { ...d3, side: (d3.side || 0) * k, twist: (d3.twist || 0) * k } : d3); S.figs.glm54.arms = fn.poseArms(S, 'glm54', tau, d4); }
  return D; }

// ---- bind time: where everything lies -----------------------------------------------------------------------------------------------------------------
/** Finds, once: the place on her helmet and the place on him that meet; his right hand on her far shoulder; his left hand over her clasped hands; where his elbows go. fn = { poseAll, putArms }.
 *  Everything is kept in S.C.hug (plain numbers: it travels with the scene's other frames). */
export function hugBind(S, fn) { const t0 = performance.now(), tH = H.rest + 0.8, g3 = S.figs.glm53.rig, g4 = S.figs.glm54.rig, C = S.C.hug = { rest: null, gr: null, gh: null, kn1: null, log: {} }, log = C.log, ms = log.ms = {};
  const put3 = a => fn.putArms(g3, a), put4 = a => fn.putArms(g4, a), lap = (k, t) => { ms[k] = Math.round(performance.now() - t); };
  // 1. her helmet: pushed level towards the place on his chest until the two shells are half a millimetre apart (the half of the helmet that faces him, against the
  //    shells of his that lie before it: coarsely first, then every second vertex against what lies within three centimetres)
  { const t1 = performance.now(); fn.poseAll(tH); const hc = fromBone(g3, 'Head', [0, 0.0816, 0.0188]), aim = fromBone(g4, 'Spine2', T.rest.aim), u = nrm3([aim[0] - hc[0], 0, aim[2] - hc[2]]);
    const all = partPoints(g3, /^Head$/), facing = []; for (let k = 0; k < all.length; k += 3) if ((all[k] - hc[0]) * u[0] + (all[k + 2] - hc[2]) * u[2] > -0.01) facing.push(all[k], all[k + 1], all[k + 2]);
    const helm = Float32Array.from(facing), coarse = helm.filter((_, i) => Math.floor(i / 3) % 9 === 0), parts = ['Spine2', 'RightShoulder', 'RightArm', 'Neck', 'Spine1'], his = partTris(g4, new RegExp('^(' + parts.join('|') + ')$'));
    const moved = (P, sh) => { const o = new Float32Array(P.length); for (let k = 0; k < P.length; k += 3) { o[k] = P[k] + u[0] * sh; o[k + 1] = P[k + 1]; o[k + 2] = P[k + 2] + u[2] * sh; } return o; };
    let shift = 0, g = null; { const far = moved(coarse, 0.12), box = new Float32Array(coarse.length + far.length); box.set(coarse); box.set(far, coarse.length); const shell = nearTris(his, box, 0.03);
      for (let i = 0; i < 10; i++) { g = gap(moved(coarse, shift), shell, 0.2); if (g.none) { shift += 0.04; continue; } const e = g.d - 0.004; if (Math.abs(e) < 0.0005) break; shift += e * 0.9; } }
    if (g && !g.none) { const shell = nearTris(his, moved(helm, shift), 0.03); for (let i = 0; i < 9; i++) { g = gap(moved(helm, shift), shell, 0.06); if (g.none) break; const e = g.d - T.rest.gap; if (Math.abs(e) < 0.00003) break; shift += e; } }
    if (g && !g.none) { let bone = 'Spine2', best = Infinity; for (const b of parts) { const tr = partTris(g4, new RegExp('^' + b + '$')); if (!tr.length) continue; const gg = gap(new Float32Array(g.p), tr, 0.02); if (!gg.none && Math.abs(gg.d) < best) { best = Math.abs(gg.d); bone = b; } }
      C.rest = { H: toBone(g3, 'Head', [g.p[0] - u[0] * shift, g.p[1], g.p[2] - u[2] * shift]), bone, Q: toBone(g4, bone, g.p), u }; log.rest = { shift_mm: +(shift * 1000).toFixed(1), on: bone, gap_mm: g.mm, at: g.p.map(x => +x.toFixed(3)), inChest: toBone(g4, 'Spine2', g.p).map(x => +x.toFixed(3)) }; }
    else log.rest = 'her helmet did not find him'; lap('rest', t1); }
  // clear of each other: the least distance between every 14th vertex of some shells and the near part of others (a clearance, to a few millimetres: for choosing an elbow)
  const clear = (ra, pa, rb, tb) => { const pts = partPoints(ra, pa, 14), g = gap(pts, nearTris(tb, pts, 0.1), 0.1); return g.none ? 0.1 : g.d; };
  // 2. his right hand on her far shoulder
  { const t1 = performance.now(); fn.poseAll(tH); const { f, l } = chestFrame(g3), J = g3.worldPos('RightArm').toArray(), e = T.gr.elev * DEG, rd = nrm3(add3(mul3(f, Math.cos(e)), mul3(UP, Math.sin(e)))), o = add3(add3(add3(J, mul3(l, T.gr.palmIn)), mul3(f, T.gr.palmFwd)), mul3(rd, 0.3));
    const parts = /^RightShoulder$/, bone = 'RightShoulder';
    C.gr = findGrasp(g4, 'R', g3, { parts, hull: /^(RightShoulder|RightArm|Spine2|Spine1|Neck|Head)$/, keep: [/^RightArm$/, T.gr.keep], jmax: T.gr.jmax, bone, from: o, dir: mul3(rd, -1), normal: [UP, T.gr.nMix], fingers: add3(add3(mul3(l, -T.gr.fOut), mul3(UP, -T.gr.fDown)), mul3(f, T.gr.fFwd)), thumbIn: T.gr.thumbIn }, a => put4({ R: { ...a, pole: [-0.12, -Math.cos(80 * DEG), -Math.sin(80 * DEG)] } }));
    if (C.gr) { // the elbow: where his arm is furthest from her back, her neck, her helmet and his own trunk (at the touch, and in the hold)
      const scan = t => { fn.poseAll(t); const hers = partTris(g3, /^(Spine2|Spine1|LeftShoulder|RightShoulder|LeftArm|Neck|Head)$/), own = partTris(g4, /^(Spine2|Spine1|Head)$/); let best = null;
        for (let ph = 64; ph <= 124; ph += 12) { put4({ R: { ...graspSpec(g4, 'R', g3, C.gr), pole: [-0.12, -Math.cos(ph * DEG), -Math.sin(ph * DEG)] } }); const a = clear(g4, /^(RightForeArm|RightArm)$/, g3, hers), b2 = clear(g4, /^RightForeArm$/, g4, own), m = Math.min(a, b2) - 0.0003 * Math.abs(ph - 84); if (!best || m > best.m) best = { ph, m: +m.toFixed(4), her_mm: +(a * 1000).toFixed(1), own_mm: +(b2 * 1000).toFixed(1) }; } return best; };
      const s0 = scan(H.touch + 0.04), s1 = scan(tH); C.gr.pole0 = s0.ph; C.gr.pole1 = s1.ph; log.gr = { bone, off_mm: +(C.gr.off * 1000).toFixed(2), tilt: C.gr.tilt, palm_mm: C.gr.palm, table: C.gr.table, found: C.gr.found, elbow: [s0, s1] }; } else log.gr = 'no place for his right hand'; lap('gr', t1); }
  // 3. his left hand over her clasped hands: on the back of her right hand, which lies on her left; its fingers close round both
  { const t1 = performance.now(); S.calib = true; fn.poseAll(tH); C.kn1 = cloneT(S.figs.glm53.arms.R.fingers); S.calib = false; fn.poseAll(tH);
    // (her own fingers, clenched under his touch: NOT the tightest the scene's kneading goes: at its peaks her fingertips stand a millimetre inside her own left forearm
    //  (measured on the film's shells: -1.4 mm). The scene's kneading closes her fingers by a share g = 0.7 + 0.3 kn of the way from open to wrapped, kn = 0.5 + 0.5
    //  fbm1(0.8 tau, 61) (blockscene.js claspArms), and the table is linear in g: from the tightest (g = 1) and the table of one other moment the table of any g follows.
    //  She clenches to g = T.her.clench: 0.9 is 0.6 mm clear of the hand and the forearm under them on the film's shells; the solver that found that by halves cost the bind half a minute)
    { const ts = H.see + 0.3, gs = 0.7 + 0.3 * (0.5 + 0.5 * fbm1(ts * 0.8, 61)), tight = C.kn1; fn.poseAll(ts); const tb = S.figs.glm53.arms.R.fingers;
      if (tb && gs < 0.97) { C.kn1 = mixT(tb, tight, (T.her.clench - gs) / (1 - gs)); log.kn1 = { g: T.her.clench, from_g: +gs.toFixed(3) }; } else log.kn1 = 'her fingers are as the scene has them at their tightest'; fn.poseAll(tH); }
    const { f, l } = chestFrame(g3), bc = fromBone(g3, 'RightHand', [-0.055, 0.034, -0.004]), nb = fromBone(g3, 'RightHand', [0, 1, 0], true), hint = nrm3(add3(add3(mul3(l, -T.gh.f[0]), [0, -T.gh.f[1], 0]), mul3(f, -T.gh.f[2])));
    const poles = T.gh.pole ? [T.gh.pole] : [[0.6, -0.8, 0.1], [0.3, -0.7, 0.6], [0.9, -0.3, 0.2], [0.6, -0.4, 0.7], [0.2, -1, 0.2], [0.45, -1, 0.45], [0.9, -0.6, 0.5], [0.8, -0.2, 0.8], [1, -0.1, 0.4], [0.5, -0.2, 1], [0.2, -0.5, 1], [0.8, -0.5, 0.3], [1, -0.4, 0.1], [0.7, -0.7, 0.3]];
    C.gh = findGrasp(g4, 'L', g3, { parts: /^RightHand$/, hull: /^(RightHand.*|LeftHand.*|RightForeArm|LeftForeArm)$/, keep: [/^(RightForeArm|LeftForeArm|LeftHand.*)$/, 0.002], bone: 'RightHand', from: add3(bc, mul3(nb, 0.25)), dir: mul3(nb, -1), fingers: hint, thumbIn: T.gh.thumbIn, pole: poles[0] }, a2 => put4({ L: a2 }));
    if (C.gh) { const hers = partTris(g3, /^(Spine2|Spine1|Spine|Hips|LeftForeArm|RightForeArm|LeftArm)$/), own = partTris(g4, /^(Spine2|Spine1|Spine|Hips|RightUpLeg|LeftUpLeg)$/); let best = null;
      for (const pole of poles) { put4({ L: { ...graspSpec(g4, 'L', g3, C.gh), pole } }); const a3 = clear(g4, /^(LeftForeArm|LeftArm)$/, g3, hers), b3 = clear(g4, /^LeftForeArm$/, g4, own), m = Math.min(a3, b3) - 0.3 * g4.diag.reachL; if (!best || m > best.m) best = { pole, m: +m.toFixed(4), her_mm: +(a3 * 1000).toFixed(1), own_mm: +(b3 * 1000).toFixed(1), reach_mm: +(g4.diag.reachL * 1000).toFixed(1) }; }
      C.gh.pole = best.pole; log.gh = { off_mm: +(C.gh.off * 1000).toFixed(2), tilt: C.gh.tilt, roll: C.gh.roll, palm_mm: C.gh.palm, table: C.gh.table, found: C.gh.found, elbow: best }; } else log.gh = 'no place for his left hand'; lap('gh', t1); }
  // 4. her helmet again, now that his arms are round her (his raised upper arm stands a little differently by her helmet than his hanging one did): measured BOTH ways
  //    (her helmet's vertices against his shells, the vertices of his shells against her helmet), the place on him is moved back along the way she was pushed until
  //    the nearer of the two is the gap again
  if (C.rest && C.gr) { const t1 = performance.now(), u = C.rest.u, hisP = /^(Spine2|Spine1|RightShoulder|RightArm|Neck)$/, both = () => { fn.poseAll(tH); const hp = partPoints(g3, /^Head$/), a = gap(hp, nearTris(partTris(g4, hisP), hp, 0.03), 0.03), pp = partPoints(g4, hisP), b = gap(pp, nearTris(partTris(g3, /^Head$/), pp, 0.03), 0.03); return Math.min(a.none ? 1 : a.d, b.none ? 1 : b.d); };
    let m = both(), back = 0; for (let i = 0; i < 5 && Math.abs(m - T.rest.gap) > 0.00004; i++) { const e = T.rest.gap - m, q = fromBone(g4, C.rest.bone, C.rest.Q); C.rest.Q = toBone(g4, C.rest.bone, [q[0] - u[0] * e, q[1], q[2] - u[2] * e]); back += e; m = both(); }
    log.rest2 = { back_mm: +(back * 1000).toFixed(2), least_mm: +(m * 1000).toFixed(2) }; lap('rest2', t1); }
  fn.poseAll(tH); ms.all = Math.round(performance.now() - t0); log.drop_mm = +((S.hugDrop || 0) * 1000).toFixed(2); console.log('[blockhug] bound in ' + ms.all + ' ms', JSON.stringify(ms)); return C; }

// ---- cameras, light, sound ---------------------------------------------------------------------------------------------------------------------------------
/** The embrace's three set-ups (blockscene.js hands over its own list of shots and what its cameras use). blk_arm keeps its name and its place in the list; its lens is new. */
export function hugShots(shots, { T0, CUT, at, smooth, sp, A, Wd, C, fileZ }) { const i = shots.findIndex(x => x.name === 'blk_arm'), X3 = sp.glm53.x, Z3 = sp.glm53.z, pairEyes = tau => mix3(at(tau, 'glm53').eyes, at(tau, 'glm54').eyes, 0.35);
  // The two from in front, square on, as the piece before had them (the lens on the door side of her, looking up the corridor; her clasped hands whole in the frame for as
  // long as they are clasped: they stay clasped, under his hand). As he turns to her it comes in, slowly, a hand's length in five seconds, rises a little with their heads and
  // goes a hand's breadth to his side: two helmets, two names, and at the foot of the frame his hand over hers. The same move goes on through the two in front (blk_seen) into blk_hug: one lens, one line.
  // (When the order has parted them the lens goes back to the door side of her, and a hand's breadth further: she stands upright again, and from where the embrace had
  //  the lens the far signal lamps of the row came to 1.16 head radii of her helmet: tools/halo.js. From there they are two radii off.)
  const two = tau => { const push = ramp(tau, H.step - 0.1, CUT.order + 0.2, ease.sine), up = ramp(tau, H.give, H.arcs + 0.5), part = ramp(tau, A.flare + 0.1, A.flare + 0.9, ease.sine);
    return { pos: [X3 - lerp(2.68, 2.5, push), lerp(1.46, 1.5, up), Z3 - lerp(lerp(0.2, 0.1, push), 0.29, part)], look: [X3 + 0.1, lerp(1.375, 1.42, up), Z3 + lerp(0.04, 0.2, push)], focal: 45, fstop: 2.8, focusOn: pairEyes(tau), sway: 0.003 }; };
  shots[i] = { ...shots[i], b: T0 + CUT.seen, cam: t => two(t - T0) };
  // The two in front, from before them and from the far wall's side: DeepSeek at the left, square to the hall, Kimi beside and behind it; and behind Kimi's shoulder, far up the
  // corridor and soft, the two as one shape under the light well. The lens is above their eyes and looks down a little: the wells are above the frame.
  const seen = { name: 'blk_seen', a: T0 + CUT.seen, b: T0 + CUT.hug, spp: 64, place: 'corridor', fine: true, cam: t => { const tau = t - T0, u = ramp(tau, CUT.seen - 0.3, CUT.hug + 0.3, ease.sine), k = at(tau, 'kimi');
      return { pos: [sp.deepseek.x - lerp(1.62, 1.56, u), 1.74, Z3 + lerp(1.1, 1.12, u)], look: [sp.deepseek.x + 0.72, 1.5, Z3 + 0.26], focal: 40, fstop: 2.8, focusOn: k.eyes, sway: 0.003 }; } };
  const hug = { name: 'blk_hug', a: T0 + CUT.hug, b: T0 + CUT.order, spp: 64, place: 'corridor', fine: true, cam: t => two(t - T0) };
  shots.splice(i + 1, 0, seen, hug);
  // THE CUT IN FROM THE CELL (blk_wide): the lens stands 0.3 m further from the far wall (T.wide.right); it looks where it looked.
  { const k = shots.findIndex(x => x.name === 'blk_wide'), cam0 = shots[k].cam; if (Wd && T.wide.right) shots[k] = { ...shots[k], cam: t => { const c = cam0(t); return { ...c, pos: [c.pos[0], c.pos[1], c.pos[2] - T.wide.right] }; } }; }
  // THE FILE. blk_line is as the piece corridorfix left it for as long as it lasts (the lens a quarter of a metre further back when it begins: the tall one's soles stood on
  // the frame's lower edge), but it ends when the tall one has stepped in behind the small one; and the scene ends on a set-up of its own, blk_file: the lens ON the file's
  // line, behind the tall one and over its head, looking down the line to the way out and going with it: four helmets and the names on four backs, one above another up the
  // frame, HALL 4 on the end wall over them. (Seen from behind at their own height a file that stands in line is one back: the piece before kept the tall one beside the
  // line for that reason, and the owner's single file was never on the screen.)
  if (Wd && CUT.file) { const k = shots.findIndex(x => x.name === 'blk_line'), F = T.fileCam;
    shots[k] = { ...shots[k], b: T0 + CUT.file, cam: t => { const tau = t - T0, u = ramp(tau, CUT.line - 0.2, CUT.line + 3.9, ease.sine);
      return { pos: Wd([lerp(1.25, 0.2, u), lerp(2.18, 2.08, u), C.markZ - lerp(0.26, 0.31, u)]), look: Wd([-12, lerp(-0.56, -0.14, u), C.markZ + lerp(1.34, 0.86, u)]), focal: 45, fstop: 3.5, focusOn: smooth('glm54', 'chest', tau), sway: 0.004 }; } };
    shots.splice(k + 1, 0, { name: 'blk_file', a: T0 + CUT.file, b: T0 + CUT.end, spp: 64, place: 'corridor', cam: t => { const tau = t - T0, u = ramp(tau, CUT.file - 0.2, CUT.end + 0.3, ease.sine), r = smooth('glm54', 'root', tau, 0.5), x = r[0] + lerp(F.d[0], F.d[1], u), dn = lerp(F.tilt[0], F.tilt[1], u) * DEG;
      return { pos: [x, F.h, fileZ + F.dz], look: [x - 3 * Math.cos(dn), F.h - 3 * Math.sin(dn), fileZ], focal: F.focal, fstop: 4, focusOn: at(tau, 'glm53').head, sway: 0.002 }; } }); }
  return shots; }
/** The light of the two new set-ups (blockscene.js look() assigns this over its own row, which is empty for a name it does not know). */
export function hugLook(name, X = {}) { const { Wd, C } = X, P = T.pool;
  if (name === 'blk_hug') return { ev: -0.35, endKey: 150, wells: 17, flareCd: 240, wellsHaze: 0.35 }; if (name === 'blk_seen') return { ev: -0.35, endKey: 150, wells: 17, flareCd: 300 };
  // (as blk_line)
  if (name === 'blk_file') return { ev: -0.15, flareCd: 60, spill: 3.5, hall: 150, wells: 15, wellSoft: 3.5 };
  // blk_wide: the light of his cell falls through his doorway, across the floor and onto the far wall, where HALL 4 and its arrow are stencilled (the wall the cell's last
  // frames show through that doorway); his own shadow goes before him into it. It dies down as the cell goes dark behind him: beyond it the corridor is as dark as it was.
  if (name === 'blk_wide' && Wd && P.cd > 0) return { gaffer: [tau => { const k = 1 - ramp(tau, P.fade[0], P.fade[1]); return k > 0 ? { cd: P.cd * k, pos: Wd(P.pos), at: Wd([P.at[0], P.at[1], C.zf]), angle: P.angle, penumbra: 0.45, range: 14, color: [0.80, 0.90, 1.0], soft: 0.05 } : null; }] };
  return null; }
/** For the ear (film time): the instant she gives. (The first contact is the scene's own cue `touch`.) */
export function hugCues(T0) { return [{ t: T0 + H.give, type: 'embrace', who: 'glm53' }]; }
/** Which set-ups the embrace is seen in. */
export const HUG_SETUPS = BLOCK_SETUPS.filter(q => ['blk_arm', 'blk_seen', 'blk_hug'].includes(q[0])).map(q => q[0]);
