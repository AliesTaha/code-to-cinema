// taken.js (v11 round two, piece "taken"): HELD BACK, scene 14 of notes/v11_screenplay_rev3.md, as ONE scene on one clock (story.js X.held, 34 s), and the last
//   look at the candidate before the bridge (the third set-up of X.out, `out_dark`: src/film/outscene.js plays this scene's last seconds again in the corridor of src/world/out.js).
// The owner (29 Nov, sixth block): "Proctor looks at the screen and looks at the solution, reads the answers on the paper, commands everyone to leave, and holds back
//   GLM 54. Two arms, two guards, drag him. GLM 53 tries to stop this, is pushed down, and is helped up by DeepSeek and Kimi. Then an emotional, tearful moment: he is
//   separated from GLM 54, who is then forcefully dragged to the bridge".
// What happens (seconds of the scene; HELD below has every beat):
//    0 .. 3.9   the proctor (the overseer that stood before the desk when the board said TIME) turns to its way in two steps (to 0.6) and comes round behind the candidate's chair to its right shoulder
//    4 .. 6.2   it bends to the glass (ACCEPTED) and reads it
//    6.2 .. 9.7 its left hand comes down on the candidate's answer sheet and draws it over; the forefinger of its right hand goes down the ten letters, one by one, and taps the tenth
//    9.8 .. 11  it straightens, its hands come back to its sides, it turns its head up to the board: its bar flares (it makes no sign with a hand)
//   11 .. 16.8  the board: the eye dims and the four results are struck on line by line, the fourth in red: GLM 5.4  10 / 10  HELD BACK   (the proctor walks out to the far side of the aisle)
//   16.8        the board: LEAVE THE HALL / GLM 5.4  HELD BACK. The hall gets up and files out (src/film/takencrowd.js). The three get up. GLM 5.4 sits.
//   17.6 = T1   the taking, as lab/v11/touch built and measured it, on its own clock from here: two guards (who have been coming down the aisle since the scene began)
//               take it by the upper arms (T1 + 1.45, + 1.6), bring it to its feet, pull it sideways out of its place and walk it down the aisle
//   T1 + 4.63   GLM 5.3 goes after it, through its friend's own place, into the aisle; within reach of them its right hand is flung out (T1 + 7.2)
//   T1 + 7.73   the guard on that side, without breaking its stride, draws its free arm back and drives the heel of its hand into GLM 5.3's chest plate (HELD.hit): it is thrown
//               back two steps, its right knee comes down on the floor, then both hands; its helmet does not bounce. GLM 5.4 has looked back and seen it: it stops
//               walking; it is dragged, its feet trailing on the floor, its head turned back as far as it goes
//   T1 + 9.2    on its knee, GLM 5.3 lifts its head, and one hand off the floor after its friend. Kimi and DeepSeek have come after it: one at each side, a hand under
//               each of its arms (T1 + 10.2, + 11.05), they bring it to its feet (T1 + 11.4 .. 12.6). DeepSeek lets go and its arm goes out again (T1 + 13). The proctor comes
//               over and points to the door (in no frame of the present cut).
//   T1 + 13.8   its hand comes down; Kimi's hand stays on its arm; its eyes stay on the way its friend went, and then its head goes down (T1 + 14.9 .. 16). The film
//               cuts to the door marked DEPLOYMENT.
// How contact is made: as in src/film/touch.js (whoever is posed later reads the other's bones as they are at that instant and puts its hand there). The candidates are
//   posed in the order GLM 5.4, GLM 5.3, Kimi, DeepSeek, then the three overseers. The guards' grips are touch.js's own code and numbers, called from here.
// Units: metres, seconds of the scene (tau), degrees. World: +X = along the row away from the central aisle, -Z = the telescreen, +Z = the door.
import * as THREE from 'three';
import { CAST, DESK, heroDesk } from '../world/layout.js';
import { X } from './story.js';
import { ramp, ease, lerp, clamp, window_ } from './util.js';
import { HAND, mixHand, standingPose, lerpPose } from '/assets/characters/pose.js';
import { TOUCH_KIT as KT, touchRegister, SURF, handQuatW, onBone, dirOfBone } from './touch.js';
// v11 r3 walk2 (round 2): the proctor's way round the chair is a walk of its own (src/film/blackwalk.js blackScript), and a black unit that stands, stands as the walk stands
import { blackScript, BLACK, ENTRY } from './blackwalk.js';      // v11 owner10 walk2: ENTRY
import { hangingArm, STYLE as BLACK_STYLE, bwHook } from './comingwalk.js';
import { makePath as gaitPath } from './gait.js';

const { SEAT, TK, fromStory, gz, own, rigOf, add, mix3, sub3, nrm3, sm, TELE } = KT, OLD = KT.SCENES.taken, B0 = { arrive: 1.3, grabA: [1.35, 1.72], grabB: [1.52, 1.9], lift: [2.0, 3.2], drag: [3.3, 4.95], walk: 4.95 };      // (B0: the taking's own beats, touch.js TOUCH.taken)
const DEG = Math.PI / 180, H54 = heroDesk(CAST[0]), HZ = H54.z, S54 = SEAT.glm54, S53 = SEAT.glm53, G = () => globalThis.__held || {};
/** When the taking's own clock starts, and the scene's length in frames (story.js X.held must span exactly this). */
const T1 = 17.6;
export const HELD_LEN = 816;
const CHAIR_TIP_B4 = 0;      // v11 fightB4: 1 = his chair goes over as he is taken (see below)
/** Every beat of the scene, seconds from its start (cameras: src/film/takenshots.js; the crowd: src/film/takencrowd.js; sound: the README).
 *  round: the proctor's walk round the chair; bend: to the glass; glass: it reads it; hands: its hands go to the sheet; draw: the sheet is drawn over; finger: the forefinger
 *  goes down the ten letters; tap: on the tenth; up: it straightens; arm: it looks up at the board and its bar flares (from, full); armDown: the flare dies; board: the eye begins to dim; lines: when each of the four
 *  results begins to be struck on (lineDur: how long that takes); order: the board says LEAVE THE HALL; rise: the hall begins to get up; out: the proctor leaves the row
 *  (it turns, walks, turns to face the row); take: T1; rise53 / riseK / riseD: the three get up; seen: GLM 5.3 sees the hands close; dash: it sets off; hit: the hand is on
 *  its chest; knee, hands: they are on the floor; headUp; reach: its hand leaves the floor after its friend; follow: Kimi and DeepSeek set off; gripK, gripD: their hands
 *  are on its arms; lift: it is brought to its feet; bow: at the very end its head goes down; reachBack: its hand goes back to the floor; letGo: DeepSeek lets its right arm go; reach2: on its feet, the hand goes out again; come: the proctor walks over; point: its arm is out; sink: GLM 5.3's hand comes down; limp: GLM 5.4 stops walking and
 *  is dragged (from, to); lampOut: its desk lamp goes out. */
// v11 r3 walk2 (round 2): round was [0.6, 3.9] (it stood for 0.6 s, then 4.48 m and two right angles in 3.3 s: 1.57 m/s, and it landed bow-legged before the lens).
//   Now [when it sets off, when its last foot is down beside the chair]: it sets off five seconds BEFORE the scene begins (while the film is on the glass that says
//   ACCEPTED), so the scene opens on it already walking, behind the chair, at the pace it walked the row at TIME. handOver: when the scene's own pose takes the
//   body over from the walk (the cut to the glass: src/film/takenshots.js HELD_CUT.glass is this number).
// v11 owner10 walk2: THE OWNER, 30 Nov 11:34, of the count: "his left hand is on the frame. What's his left hand doing, bro? ... Why is he making a crab dance? As he
//   ends, why are his hands 10? He should point up to the proctor or something, point up to the eye at the top, and signal with his hands, like 10. Then what does the
//   screen even say? The screen just sounds garbled. The screen should just say something like, 'Hold him back'". So: its LEFT hand never comes to the desk (it hangs
//   at its side, behind the desk's edge); its right forefinger alone goes down the ten letters; it straightens (up), its RIGHT ARM POINTS UP AT THE EYE of the board
//   (sign.point: from, there; it holds), and then BOTH HANDS GO UP OPEN, ten fingers spread, their palms to the board (sign.ten: from, there; they stand to the cut
//   and come down after it, sign.down). The board answers: HOLD HIM BACK (board: the eye dims; say: the words are struck on, from, to).
//   Changed for it: up was [9.8, 10.7]; armDown [11.7, 12.4]; board 11.0 (the cut to the board, takenshots.js HELD_CUT.board, was 11.0 and is 13.0: the set-up from
//   behind the row has the whole sign, 3.25 s; the board 2.75 s); out was { turn: [12.4, 13.3], walk: [13.3, 16.9] }: it leaves the row when its hands are down, and
//   walks as the four walk (1.68 m/s; it was 1.37). lines: the four results are no longer on the board; the times stay for what was timed to them (the three's
//   faces, the red on GLM 5.4's).
export const HELD = { round: [-5.2, 3.05], handOver: 4.0, bend: [4.0, 4.9], glass: [4.9, 6.2], hands: [6.2, 7.0], draw: [7.0, 7.5], finger: [7.6, 9.4], tap: 9.55, up: [9.8, 10.5], arm: [10.1, 10.9], armDown: [12.9, 13.4],      // v11 owner10 walk2:
  sign: { t0: 10.15, point: [10.3, 10.8], ten: [10.95, 11.33], open: [11.5, 11.62], down: [13.0, 13.45] } /* v11 owner26 beats: ten was [11.5, 12.1]; open is new: the frames in which the ten fingers snap open (three frames into the set-up x_held_ten: the Eye sees two fists, and then ten) */, say: [13.2, 13.75],      // v11 owner10 walk2:
  board: 13.0, lines: [11.6, 12.5, 13.4, 15.0], lineDur: 0.45, order: 16.8, rise: 16.85, out: { turn: [13.45, 14.15], walk: [14.15, 16.9], face: [16.9, 17.8] },      // v11 owner10 walk2:
  take: T1, riseK: [17.3, 18.6], riseD: [17.55, 18.9], rise53: [17.45, 18.8], seen: T1 + 1.5, dash: T1 + 4.63, hit: T1 + 7.73, knee: T1 + 7.73 + 0.6, hands53: T1 + 7.73 + 0.85, headUp: T1 + 9.2, reach: [T1 + 9.5, T1 + 10.1], reachBack: [T1 + 10.45, T1 + 10.9], letGo: [T1 + 12.65, T1 + 12.95], reach2: [T1 + 13.0, T1 + 13.5],
  follow: { kimi: T1 + 5.6, deepseek: T1 + 6.4 }, gripK: [T1 + 10.2, T1 + 10.5], gripD: [T1 + 11.05, T1 + 11.35], lift: [T1 + 11.4, T1 + 12.6], come: [T1 + 10.5, T1 + 13.45], point: [T1 + 13.4, T1 + 14.0],
  sink: [T1 + 13.8, T1 + 14.65], bow: [T1 + 14.9, T1 + 16.0], limp: [T1 + 7.9, T1 + 8.85], lampOut: [T1 + 5.85, T1 + 6.1], end: HELD_LEN / 24 };

// ---- small tools ---------------------------------------------------------------------------------------------------------------------------------------------------
/** The scene's context on the taking's own clock (touch.js's scene functions take it for their own scene). */
const shift = c => ({ ...c, tau: c.tau - T1, x: { ...c.x, a: c.x.a + T1 } });
/** Metres walked at t on a walk that sets off at t0, goes at v and stops at t1: the clip fades in over fi and out over fo and the ground covered follows the fade (no foot slides). */
const trav = (t, t0, v, fi = 0.4, t1 = 1e9, fo = 0.3) => { const a = Math.max(0, Math.min(t, t1) - t0); let d = v * (a < fi ? a * a / (2 * fi) : a - fi / 2); const b = clamp(Math.min(t, t1) - (t1 - fo), 0, fo); return d - v * b * b / (2 * fo); };
const travW = (t, t0, fi = 0.4, t1 = 1e9, fo = 0.3) => clamp((t - t0) / fi) * clamp((t1 - t) / fo);
/** A world point in the own space of a figure whose root is at o = { x, z, yaw }, of scale s (the other way round from touch.js `own`). */
const toOwn = (o, p, s = 1) => { const dx = p[0] - o.x, dz = p[2] - o.z, c = Math.cos(o.yaw), n = Math.sin(o.yaw); return [(dx * c - dz * n) / s, p[1] / s, (dx * n + dz * c) / s]; };
/** Turning on the spot by `total` radians (+ = to its left) in n steps, u 0..1: the body's turn so far, and each foot's own heading behind it (actor.js place.step). */
function spotTurn(u, total, n = 4) { const body = total * sm(u), step = {}, first = total > 0 ? 'L' : 'R';
  for (const side of ['L', 'R']) { let done = 0, lift = 0; for (let k = side === first ? 0 : 1; k < n; k += 2) { const st = sm((u - (0.03 + 0.94 * k / n)) / (0.94 / n)); done += st; lift = Math.max(lift, Math.sin(Math.PI * st)); }
    step[side] = { turn: (total * done / (n / 2) - body) / DEG, lift: 0.04 * lift, toe: -6 * lift }; }
  return { body, step: u > 0 && u < 1 ? step : null }; }
const OV_EYE = K => ({ ...K.EYE(), open: 0.95, squint: 0.15, roundness: 0.15, still: 0.85, lid: [0, 0], brightness: 1.15 });
const TEN = { Thumb: [-12, -36, 2, 2, 2], Index: [0, 2, 2, 12], Middle: [0, 2, 2, 2], Ring: [0, 2, 2, -9], Pinky: [0, 3, 2, -20] };      // v11 owner10 walk2: an open hand, five fingers spread: one of the two that show ten
const POINT = { ...HAND.fist, Thumb: [18, 22, 20, 30, 30], Index: [6, 9, 6, 2] }, SPLAY = { Thumb: [-10, -30, 6, 6, 4], Index: [3, 6, 4, 6], Middle: [4, 6, 4, 0], Ring: [5, 7, 4, -5], Pinky: [7, 8, 5, -10] };
/** A whole-body pose given outright for actor.js place.pose (its own space, metres at scale 1: +x its left, +z the way it faces). */
const body = o => ({ hips: { pos: [o.hx || 0, o.hy, o.hz || 0], pitch: o.pitch || 0, yaw: o.hyaw || 0, roll: o.roll || 0 }, spine: { pitch: o.spine || [0, 0, 0], yaw: o.twist || 0, side: o.side || 0 },
  clavL: { fwd: o.clav || 0, up: 0 }, clavR: { fwd: o.clav || 0, up: 0 }, armL: { hang: 1, swing: o.swing || 0, out: o.out ?? 7, bend: o.bend ?? 18 }, armR: { hang: 1, swing: o.swing || 0, out: o.out ?? 7, bend: o.bend ?? 18 },
  legL: { foot: o.footL, yaw: o.toeL ?? 8, pitch: o.pitchL || 0, pole: o.poleL || [0.08, 0, 1] }, legR: { foot: o.footR, yaw: o.toeR ?? 8, pitch: o.pitchR || 0, pole: o.poleR || [-0.08, 0, 1] } });
/** ... through keys [[time, pose], ...] (each move eased in and out), with the head aimed at world point `look` from root o. */
function poseAt(t, keys, o, s, look, lookOpt = {}) { let P = keys[0][1]; for (let i = 1; i < keys.length; i++) { if (t <= keys[i - 1][0]) break; const a = keys[i - 1], b = keys[i]; P = t >= b[0] ? b[1] : lerpPose(a[1], b[1], (b[2] || ease.inOut)(clamp((t - a[0]) / (b[0] - a[0])))); }
  return { ...P, look: { target: toOwn(o, look, s), weight: 1, neckShare: 0.4, ...lookOpt } }; }

// ---- the paths (made once: direction.js's makePath comes in with K) --------------------------------------------------------------------------------------------------------
// The gap the three leave their places by: between the row's desks (their near edges at z = HZ + 0.3) and its chairs once those have been thrust back 0.75 m (HELD.push):
// 0.8 m wide, its middle line at z = LANE. A figure of 0.46 m walks it facing the aisle with a hand's breadth to spare on either side (lab/v11/fix/taken/README.md, measured).
const PUSH = 0.75, LANE = HZ + 0.65, PROC = { at: [H54.x + 0.72, S54[2] + 0.05], far: [-0.95, HZ + 1.45] };
let _P = null;
const paths = K => { if (_P) return _P; const mk = K.makePath, L = a => a * DEG;
  // the proctor: from where the scene TIME leaves it (before the desk's aisle corner: src/film/choice.js PROCTOR, read 29 Nov 21:22) up the aisle side of the desk, round behind
  // the chair and in between the two chairs; out again behind the row and across the aisle; later down the aisle to stand before the three
  const pIn = mk(H54.x - 0.66, HZ - 0.75, L(-38), [['l', 0.75], ['a', L(38), 1.0], ['l', 0.293], ['a', L(90), 0.45], ['l', 1.284], ['a', L(90), 0.32], ['l', 0.28]]);      // (wide of the desk's corner and its lamp: 0.37 m from the corner to its middle line)
  const pOut = mk(PROC.at[0], PROC.at[1], 0, [['l', 0.5], ['a', L(-90), 0.35], ['l', PROC.at[0] - 0.35 - PROC.far[0]]]);
  const pCome = mk(pOut.end[0], pOut.end[1], L(90), [['a', L(85), 0.3], ['l', 1.5], ['a', L(-85), 0.3]]);
  // GLM 5.3: from its place along the gap, through GLM 5.4's place, round the end of the desk into the aisle and down it to where the guard's hand meets it
  const g0 = [S53[0] + 0.03, S53[2]], dl = (LANE - g0[1]) / Math.sin(L(8)), g53 = mk(g0[0], g0[1], L(278), [['l', dl], ['a', L(-8), 0.6], ['l', g0[0] - dl * Math.cos(L(8)) - 0.6 * Math.sin(L(8)) - 1.45], ['a', L(-90), 0.42], ['a', L(-(G().veer ?? 5.5)), 1.0], ['l', G().run ?? 2.23]]);
  // Kimi and DeepSeek: the same way to the aisle; then Kimi down the aisle to GLM 5.3's left shoulder, DeepSeek clear of the desk's corner, round behind its feet, to its right
  const e3 = g53.at(g53.total), nb = [-Math.sin(e3.yaw) + 0.2, -Math.cos(e3.yaw)], nl = Math.hypot(nb[0], nb[1]), F0 = [e3.x + 0.7 * nb[0] / nl, e3.z + 0.7 * nb[1] / nl], y1 = e3.yaw + (G().spin ?? 32) * DEG;
  const fw = [Math.sin(y1), Math.cos(y1)], lf = [Math.sin(y1 + Math.PI / 2), Math.cos(y1 + Math.PI / 2)], at = (f, l) => [F0[0] + f * fw[0] + l * lf[0], F0[1] + f * fw[1] + l * lf[1]], hs = G().hs ?? 0.5, hf = G().hf ?? 0.22, hsD = G().hsD ?? 0.56, hfD = G().hfD ?? 0.17;
  // (from the end of the desk, J = (1.03, HZ + 0.23) heading down the aisle. Kimi: a shade to its left and straight to its place, turning the last of the way to face as
  //  GLM 5.3 faces. DeepSeek: on past the desk's corner, out to the right behind GLM 5.3's feet, and round to its right side; the last straight is as long as its place asks)
  const lane = (x0, tail) => { const s0 = [x0 + 0.03, SEAT.kimi[2]]; return mk(s0[0], s0[1], L(278), [['l', dl], ['a', L(-8), 0.6], ['l', s0[0] - dl * Math.cos(L(8)) - 0.6 * Math.sin(L(8)) - 1.45], ['a', L(-90), 0.42], ...tail]); };
  const J = [1.03, LANE - 0.42], tK = at(hf, hs), aK = ((Math.atan2(tK[0] - J[0], tK[1] - J[1]) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI, tD = at(hfD, -hsD), dz0 = J[1] - 0.45 - 0.45 * Math.sin(L(60)) - 0.55 * Math.cos(L(60)) - 0.45 * (Math.sin(L(60)) + Math.sin(L(15)));
  _P = { pIn, pOut, pCome, g53, kimi: lane(SEAT.kimi[0], [['a', aK, 1.0], ['l', Math.hypot(tK[0] - J[0], tK[1] - J[1]) - 0.24], ['a', y1 - Math.PI - aK, 0.3]]),
    deepseek: lane(SEAT.deepseek[0], [['l', 0.45], ['a', L(-60), 0.45], ['l', 0.55], ['a', L(75), 0.45], ['l', Math.max(0.1, (dz0 - tD[1]) / Math.cos(L(15)))]]), F0, y1 };
  return _P; };
/** Where GLM 5.3 is thrown to and how it lies there: C = where the hand meets it (the end of its way), n = the way it is thrust (from the guard), F = where it comes down, yaw: how it faces at each. */
let _F = null;
const fallPlan = K => { if (_F) return _F; const P = paths(K).g53, e = P.at(P.total), n = nrm3([-Math.sin(e.yaw) + 0.2, 0, -Math.cos(e.yaw)]);
  _F = { C: [e.x, e.z], yaw0: e.yaw, n, F: [e.x + 0.7 * n[0], e.z + 0.7 * n[2]], yaw1: e.yaw + (G().spin ?? 32) * DEG }; return _F; };
/** GLM 5.3's root (x, z, yaw) from the instant the hand is on it: driven back along n, turning, slowing. */
const root53 = (K, x) => { const P = fallPlan(K), xp = Math.max(0, x), xe = xp * xp / (xp + 0.07), u = 1 - Math.exp(-xe / 0.2), w = clamp(u / (1 - Math.exp(-0.62 / 0.2))); return { x: lerp(P.C[0], P.F[0], w), z: lerp(P.C[1], P.F[1], w), yaw: lerp(P.yaw0, P.yaw1, sm(x / 0.7)) }; };
/** About where GLM 5.3's head is at scene time tau (for the others to look at: they need not wait for its pose). */
const head53 = (tau, K) => { const A = HELD, P = paths(K).g53; if (tau < A.rise53[0]) return [S53[0], 1.2, S53[2] - 0.1]; if (tau < A.dash) return [S53[0], 1.58, S53[2] - 0.05];
  if (tau < A.hit) { const p = P.at(went53(tau, K)); return [p.x, 1.58, p.z]; } const r = root53(K, tau - A.hit), up = ramp(tau, A.lift[0], A.lift[1]), dn = ramp(tau, A.hit + 0.25, A.hit + 0.8);
  return [r.x + 0.35 * dn * (1 - up) * Math.sin(r.yaw), lerp(lerp(1.58, 0.72, dn), 1.56, up), r.z + 0.35 * dn * (1 - up) * Math.cos(r.yaw)]; };
const VK = { kimi: 2.05, deepseek: 2.15 }, CYC = 0.9667;
/** GLM 5.3's pace after its friend: what brings it to the end of its way exactly as the hand meets it. It does not slow for the hand: it walks into it. went53: how
 *  far along its way it is at scene time tau. */
const v53 = K => paths(K).g53.total / (HELD.hit - HELD.dash - 0.2), went53 = (tau, K) => Math.min(paths(K).g53.total, trav(tau, HELD.dash, v53(K), 0.4));
/** Where in the walk clip that walk starts and how fast the clip goes by the metre, so that the hand lands with its left foot under it and its right passing it, level, a hand's breadth
 *  off the floor (0.53 s into the clip: the staggering back that follows begins from exactly that, and no toe is driven into the floor as the walk gives way): the start is the film's own (left foot or right foot under the body), the stride
 *  is its own to within a few hundredths. */
let _PH = null;
const ph53 = (K, ws) => { if (_PH) return _PH; const raw = paths(K).g53.total / ws; for (const s0 of [K.EXIT.phase, K.EXIT.phase + CYC / 2]) for (let n = 1; n < 12; n++) { const k = (n * CYC + 0.53 - s0) / raw; if (!_PH || Math.abs(k - 1) < Math.abs(_PH.k - 1)) _PH = { s0, k }; } return _PH; };
/** About where GLM 5.4's head is (touch.js's own estimate on the taking's clock; before it, at its desk). */
const head54 = (tau, K) => (tau < T1 ? [S54[0], 1.3, S54[2] - 0.12] : KT.tkHead54(tau - T1, K));

// =====================================================================================================================================================================
// THE PROCTOR (the film's `overseer`).
// =====================================================================================================================================================================
// v11 owner10 walk2: (draw was { dx: 0.035, dz: 0.05, yaw: 0.1 }: no hand draws the sheet over any more, so it lies where the candidate left it)
const SHEET = { hold: [38, 162], col: 128, top: 40.6, pitch: 11.6, draw: { dx: 0, dz: 0, yaw: 0 } };      // sheet mm: where its left fingertips lie; the line its forefinger goes down (right of the letters); how far the sheet is drawn over
// v11 r3 walk2 (round 2): HOW A BLACK UNIT STANDS in this scene: as the one walk stands (blackwalk.js BLACK.stand: ankles 160 mm apart at this size, where this scene had 235:
//   the watchers' "thighs apart with the desk showing between them"), toes out as it walks, its pelvis at the height at which a leg is all but straight (1.042: a knee
//   bent 6 degrees; the film's standing height, 1.037, bends it 15), and its arms where the walk carries them, close and a little behind the hip.
const HAUL = { k: 1, ...((globalThis.__held && globalThis.__held.haul) || {}) };      // v11 review24 fight6:
const HAULD = { k: 1, on: [22.72, 23.0], off: [23.05, 23.8] /* (measured: over 0.28 s his toes came back under him at 128 mm a frame; fight8: over 0.75 s) */, ...((globalThis.__held && globalThis.__held.hauld) || {}) };      // v11 owner27 fight7:
const LAP = { k: 1, ...((globalThis.__held && globalThis.__held.lap) || {}) };      // v11 owner27 fight9:
const STAND = { footZ: 0.01, footSpread: 0.1 /* v11 review24 fight6: (fault 18: "the proctor settles into a bow-legged squat behind him") its ankles under its hip joints, 20 cm apart; it was BLACK.stand / 2 = 7.5 cm: thighs apart at the hips and ankles together */, toeOut: BLACK.toeOut, hipsY: 1.042 }, STAND_AS = { spread: STAND.footSpread, footZ: STAND.footZ, toe: STAND.toeOut };
/** Its arms as it stands: u = 0 as the walk carries them .. 1 as actor.js's standing pose hangs them (pose.js _hangArm's own numbers), for a body that bends to a desk. */
const standArms = (u = 0) => { const a = BLACK_STYLE.overseer.arm, w = hangingArm(a.fwd, a.out, a.bend, a), e = sm(u), arm = { hang: 1, swing: lerp(w.swing, 0, e), out: lerp(w.out, 7, e), bend: lerp(w.bend, 18, e), pronate: lerp(w.pronate, 22, e) }; return { armL: arm, armR: { ...arm } }; };
/** v11 r3 walk2 (round 2): THE PROCTOR'S WAY ROUND THE CHAIR. From where TIME leaves it (before the desk's aisle corner, turned to the candidate) it turns to its way,
 *  goes up the aisle side of the desk, round behind the chair (`lane` metres behind the desk's middle line: 1.45, where it was 1.2, which leaves the last corner a
 *  radius of 0.6 m instead of 0.32) and in between the two chairs, where it comes to rest square to the desk. pace: TIME's (choiceshots.js PROCTOR.pace). slow: its
 *  pace round the last corner, which it comes down to over `ta` seconds from `from` metres before it. td: seconds over which it comes to a stand at the end
 *  (its last stride lands where it will stand, and the other foot is brought up beside it as the body arrives). The plan is made so
 *  that its last foot is down at HELD.round[1]; everything before the scene's first frame happens unseen. -> { plan, B (blackwalk.js), t0, t1, tEnd } */
// v11 owner10 walk2: (it walks as the four walk into the hall, comingwalk.js ENTRY: the clip whole, at the clip's own beat. Between the desk and the chairs, round
//  two right angles, its steps are shorter, as the small one's are in the hall: 1.35 m/s, 0.95 round the last corner. It was pace 0.9, slow 0.58: the clip slowed.)
const ROUND = { pace: 1.35, lane: 1.45, r2: 0.45, r3: 0.6, slow: 0.95, from: 0.5, ta: 0.5, td: 0.6 };      // v11 owner10 walk2:
let _RW = null;
function roundWalk(s) { const h = bwHook().round || {}, key = s + JSON.stringify(h); if (_RW && _RW.key === key) return _RW; const o = { ...ROUND, ...h }, L = a => a * DEG, down = h.down ?? HELD.round[1];
  const P0 = { x: H54.x - 0.66, z: HZ - 0.75, yaw: Math.atan2(0.66, 1.15) }, p1 = gaitPath(P0.x, P0.z, L(-38), [['l', 0.75], ['a', L(38), 1.0]]).end, xc = PROC.at[0] - o.r3, xs = xc - o.from;
  // (the way as far as the last corner at its own pace; from `from` metres before that corner it slows to `slow`, a step as much shorter as it is slower, the beat
  //  kept, and goes round it so: at 0.9 m/s a step is seventy degrees of that corner, and the leg behind is left across the body's own line as the body turns away)
  const segsA = [['l', 0.75], ['a', L(38), 1.0], ['l', HZ + o.lane - o.r2 - p1.z], ['a', L(90), o.r2], ['l', xc - (p1.x + o.r2) + 1]], segsB = [['l', o.from], ['a', L(90), o.r3], ['l', HZ + o.lane - o.r3 - PROC.at[1]]];
  // (it begins in the stance TIME leaves it in: src/film/choiceshots.js proctorWalk, the `as` of its turn)
  const kOf = v => ENTRY.k * v / ENTRY.pace(s);      // v11 owner10 walk2: (the stride that keeps the clip's own beat at a pace)
  const make = (t0, tU) => { const sc = blackScript(P0, { who: 'proctor', scale: s, entry: true /* v11 owner10 walk2: */, feet: { spread: 0.11, footZ: 0.01, toe: 8 } }), t1 = sc.turn(t0, L(-38)); if (tU === undefined) { sc.walk(t1 + 0.1, segsA, { pace: o.pace, stride: kOf(o.pace), track: true }); return { B: sc.build(), t0, t1 }; }
    sc.walk(t1 + 0.1, segsA, { pace: o.pace, stride: kOf(o.pace), until: tU, track: true }); const tEnd = sc.walk(tU, segsB, { track: true, moving: true, v0: o.pace, pace: o.slow, stride: kOf(o.slow) /* v11 owner10 walk2: */, ta: o.ta, stop: true, td: o.td, closeSwing: o.close || undefined, as: STAND_AS }); return { B: sc.build(), t0, t1, tEnd, tU }; };
  // (when it is `from` metres before the corner: found on the first part walked alone)
  const dry = make(0).B.plan; let lo = 0, hi = 30; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, r = dry.root(m); if (r.yaw > L(89) && r.x >= xs) hi = m; else lo = m; }
  const one = make(0, hi), W = make(down - one.tEnd, hi + down - one.tEnd), tall = { own: true, lean: 2, hunch: 0.15, twist: 0, side: 0, hipsY: STAND.hipsY }, over = { ...tall, lean: 7, twist: 13, hipsY: STAND.hipsY + 0.012 }; W.B.plan.seam = { a: W.t0, b: W.tEnd, A: tall, B: over };      // v11 owner27 fight9: (measured, tools/p_legs.js: it does NOT squat: its pelvis is at 1.10 to 1.11 m from the frame it stands; what read as "a bow-legged squat" is a square, symmetric stand seen from before it) it comes to rest TURNED TO HIM and over him, 13 degrees round and 5 forward, a centimetre taller: a figure that looms, not one that waits. It was B: tall
  return (_RW = { ...W, plan: W.B.plan, key }); }
/** Which answer the forefinger is at (0 .. 9, with a stop on each), and how far it has dipped in the tap. */
const fingerAt = tau => { const [a, b] = HELD.finger, x = clamp((tau - a) / (b - a)) * 9, i = Math.floor(Math.min(x, 8.999)), f = x - i; return { row: i + sm(clamp(f / 0.62)), tap: window_(tau, HELD.tap - 0.09, HELD.tap + 0.16, 0.08, 0.14) }; };
function proctor(c) { const { tau, K, F } = c, A = HELD, me = F.actors.overseer, s = me.rig.root.scale.x, ws = me.walkSpeed * s, P = paths(K), sc = K.scriptOf('glm54', F), r54 = rigOf(F, 'glm54'), g = G();
  const d = { visible: true, lean: 2, hunch: 0.15, lookWeight: 1, eye: OV_EYE(K) }, cand = r54 ? onBone(r54, 'Head', [0, 0.06, 0.04]) : [S54[0], 1.3, S54[2]], glass = sc.S.c, v = 1.3;      // (v: its pace when it comes over to the three; round the chair and out of the row its pace is what brings it there on the beat: 1.57 and 1.37 m/s, the clip's own being 1.68)
  const board = [TELE[0], TELE[1], TELE[2]], sheetC = sc.sh(74, 105), h53 = head53(tau, K), tk = tau - T1;
  // v11 r3 walk2 (round 2): (it was: a turn on the spot to 0.6 s in the scene's own posing, then `d.walk` along paths().pIn at 1.57 m/s with THE walk's feet laid
  //  under it (blackwalk.js blackTouch), into a stand with the ankles 235 mm apart at 3.9 s, after the cut. The watchers: it hurries, whips round the last corner
  //  (a swinging ankle 374 mm out) and squats. Now the walk is its own, roundWalk() above: it is behind the chair when the scene opens, crosses behind the candidate's
  //  head at 0.9 m/s, comes round and in on a corner of 0.6 m, slowing, and stands, tall, its feet together, most of a second before the cut. Its bar stays on the
  //  candidate all the way round; as it stands its head comes down to the glass.)
  if (tau < A.handOver) { const RW = roundWalk(s), R = RW.plan.root(tau), down = ramp(tau, A.round[1] - 0.15, A.handOver - 0.05, ease.inOut);
    d.walk = { x: R.x, z: R.z, yaw: R.yaw, plan: RW.plan, g: tau, look: mix3(cand, glass, down), lookWeight: 0.9, limitYaw: 82, lean: 2 }; d.gaze = d.walk.look; d.eye.brightness = 1.15 + 0.2 * down; return d; }
  if (tau < A.out.turn[0]) { const at = PROC.at, bend = ramp(tau, A.bend[0], A.bend[1]) * (1 - ramp(tau, A.up[0], A.up[1])), deep = ramp(tau, A.hands[0], A.hands[1]) * (1 - ramp(tau, A.up[0], A.up[0] + 0.6)), fa = fingerAt(tau);
    // v11 r3 walk2 (round 2): (the stance was footSpread 0.11, hipsY 1.037 - ...: now STAND, and tall while it is not bent. Bent over the glass and the sheet its pelvis is
    //  where the hands on the sheet were fitted: the 5 mm go with the bend)
    d.place = { x: at[0], y: 0, z: at[1], yaw: Math.PI, feet: { ...STAND, hipsY: lerp(STAND.hipsY, 1.037, sm(bend)) - (g.dy ?? 0.14) * deep - 0.03 * bend }, pose: standArms(bend) };
    d.lean = 2 + 20 * bend + (g.lean ?? 24) * deep; d.hunch = 0.15 + 0.2 * bend; d.twist = 20 * bend * (1 - deep) + (g.tw ?? 9) * deep;
    // v11 owner10 walk2: (its LEFT ARM: at its side, drawn a little back as it bends, so that it hangs beside its own hip behind the desk's edge, out of the glass's
    //  frame and out of the sheet's. It was held bent before its chest, then four fingertips on the sheet's margin)
    { const P = d.place.pose, a0 = P.armL, k = sm(bend); P.armL = { ...a0, swing: lerp(a0.swing, -30 - 8 * deep, k), out: lerp(a0.out, 10, k), bend: lerp(a0.bend, 16, k) }; }
    const tip = sc.sh(SHEET.col - 2.2 * (1 - ramp(fa.row, 0, 2)), SHEET.top + SHEET.pitch * fa.row), gk = [{ t: -1, p: glass }, { t: A.glass[0], p: sc.onScr(-0.5, 0.5), hp: glass, dur: 0.3 }, { t: A.glass[0] + 0.45, p: sc.onScr(0.3, 0.1), hp: glass, dur: 0.2 }, { t: A.glass[0] + 0.85, p: sc.onScr(-0.2, -0.45), hp: glass, dur: 0.2 },
      { t: A.hands[0] - 0.1, p: sheetC, head: 0.9, dur: 0.55 }, { t: A.finger[0] - 0.15, p: () => sc.sh(121, SHEET.top + SHEET.pitch * fingerAt(c.tau).row), hp: sheetC, dur: 0.3 }, { t: A.up[0] + 0.1, p: cand, head: 0.7, dur: 0.5 }, { t: A.arm[0] + 0.15, p: board, head: 0.9, dur: 0.6 }];
    const gg = K.gaze(gk.map(k => ({ ...k, t: c.x.a + k.t })), c.t, [at[0] - 0.1, 1.55, at[1] - 0.35]); d.look = gg.head; d.gaze = gg.eye;
    // Its hands. Each comes up before its chest first (`ready`: a place given from its own shoulder), and from there down onto the sheet from above; it leaves the same
    // way: so no hand ever goes to the desk, or from it, through the desk's edge. The left lays four fingertips on the sheet's lower margin and draws it over; the right
    // forefinger goes down the answers, a stop at each, and taps the tenth. As it straightens both hands come back to its sides, the elbows coming in (they stand out
    // only while it leans on the desk); it looks up at the board, and its bar flares: that is all the sign it makes.
    const rT = 0.0088 * s, hold = sc.sh(SHEET.hold[0], SHEET.hold[1]), fL = nrm3([hold[0] - (at[0] - 0.16), -(g.fy ?? 0.5), hold[2] - (at[1] - 0.3)]), fR = nrm3([tip[0] - (at[0] + 0.16), -(g.fy ?? 0.5), tip[2] - (at[1] - 0.3)]);
    const onL = ramp(tau, A.bend[0] - 0.1, A.bend[0] + 0.5) * (1 - ramp(tau, A.up[0] + 0.5, A.up[0] + 1.0)), toL = ramp(tau, A.hands[0] + 0.25, A.hands[1]) * (1 - ramp(tau, A.up[0] + 0.05, A.up[0] + 0.45)), carry = ramp(tau, A.hands[0] - 0.25, A.hands[0] + 0.3);
    const call = ramp(tau, A.arm[0], A.arm[1]) * (1 - ramp(tau, A.armDown[0], A.armDown[1])), tuck = ramp(tau, A.up[0], A.up[0] + 0.5), onR = ramp(tau, A.hands[0] + 0.25, A.hands[0] + 0.65) * (1 - ramp(tau, A.up[0] + 0.5, A.up[0] + 1.0)), toR = ramp(tau, A.hands[1] - 0.1, A.finger[0] - 0.05) * (1 - ramp(tau, A.up[0] - 0.05, A.up[0] + 0.3));
    const hovL = 0.0004 + 0.03 * (1 - ramp(tau, A.hands[1] - 0.25, A.hands[1])) + 0.03 * ramp(tau, A.up[0] + 0.05, A.up[0] + 0.3), hovR = 0.0021 + 0.03 * (1 - ramp(tau, A.finger[0] - 0.3, A.finger[0] - 0.05)) + 0.03 * ramp(tau, A.up[0] - 0.05, A.up[0] + 0.2) + 0.009 * sm(clamp((tau - (A.tap - 0.33)) / 0.25)) * (1 - sm(clamp((tau - (A.tap - 0.06)) / 0.085)));      // v11 owner21 fixd: (rev_cut 5: "PROCTOR'S FINGER POPS two frames: up half a row with its shadow and back") that WAS the tap on the tenth box: 4 mm up in three frames, down in two, and up again 4 mm on the shot's last frame as the window let go. Now one tap that reads: 9 mm up over six frames, down in two, and it STAYS on the box to the cut. It was + 0.004 * (1 - fa.tap) * ramp(tau, A.tap - 0.25, A.tap - 0.1) * (1 - ramp(tau, A.tap + 0.15, A.tap + 0.3))      // (the first two letters a little nearer the boxes: the pen lies by them)
    const readyQ = side => handQuatW(side, [side === 'L' ? 0.25 : -0.25, -0.35, -1], [0, 1, -0.3]), idle = [0.04, -0.47, 0.16];
    // (while it reads the glass its left arm is held a little before it, clear of the arm of the one that sits there)
    d.touch = { L: { w: onL, target: [hold[0], hold[1] + rT + hovL, hold[2]], local: mix3(idle, [0.05, -0.30, 0.30], carry), rel: 1 - toL, point: 'middleTip', quat: readyQ('L').slerp(handQuatW('L', fL, [0, 1, 0]), sm(toL)), pole: mix3([0.7, -0.4, -0.6], [0.3, -1, -0.3], tuck), fingers: mixHand(HAND.relaxed, mixHand(HAND.flat, HAND.relaxed, 0.45), toL), clav: { fwd: 8 * deep, up: 0 } } };
    if (onR > 0) d.touch.R = { w: onR, target: [tip[0], tip[1] + rT + hovR, tip[2]], local: [-0.05, -0.30, 0.30], rel: 1 - toR, point: 'indexTip', quat: readyQ('R').slerp(handQuatW('R', fR, [0, 1, 0]), sm(toR)),
      pole: mix3([-0.7, -0.4, -0.6], [-0.3, -1, -0.3], tuck), fingers: mixHand(HAND.relaxed, POINT, toR), clav: { fwd: 8 * deep, up: 0 } };
    // v11 owner10 walk2: THE SIGN (HELD.sign). No left hand on the desk. From sign.t0 its right hand, which has come up off the sheet before its chest, goes on up:
    //  the arm out and up at the eye of the board, forefinger out (point); then both hands up beside its head, open, ten fingers spread, palms to the board (ten);
    //  they come down after the cut (down). Places are given from each arm's own shoulder (its own space: +x its left, +z the way it faces; it faces the board).
    delete d.touch.L;
    // v11 owner26 beats: IT SHOWS TEN TO THE EYE (the owner, twenty-sixth block: "He counts 10, and then, what the fuck is this, dude? Why isn't he signaling 10, right?
    //  He should be signaling the number 10 ... What's he pointing at there? He should be saying 10 out of 10."). fixc had cut the sign to the one raised arm (ten = 0:
    //  walk2's two open hands hung beside its head and read as surrender). Now a COUNT, made at the Eye: the arm points at the Eye (point) and holds; then BOTH FISTS
    //  are driven up and forward, high, over and before its head, at the Eye (ten: from, there); the ten fingers SNAP OPEN in three frames (open), the hands going a
    //  hand's breadth further at the Eye as they open; ten spread fingers stand there, palms to the Eye, to the cut (the board answers), and come down after it (down).
    { const Sg = A.sign, ten = ramp(tau, Sg.ten[0], Sg.ten[1], ease.inOut), opn = ramp(tau, Sg.open[0], Sg.open[1]), off = 1 - ramp(tau, Sg.down[0], Sg.down[1]), push = 0.035 * opn - 0.012 * window_(tau, Sg.open[1], Sg.open[1] + 0.3, 0.02, 0.25) + 0.02 * ramp(tau, Sg.open[1] + 0.2, Sg.open[1] + 1.3, ease.inOut) + 0.003 * opn * Math.sin(tau * 8.5) /* v11 fightB3: (fault hunt 64: 'he holds ten fingers motionless 26 frames') the ten is pushed 2 cm further at the Eye while it is held, with 3 mm of life */;
      const TEN_AT = sg => [-sg * 0.06, 0.36 + 0.8 * push, 0.40 + push] /* (from each shoulder: a little inwards, up and forward along the line its arm pointed at the Eye: the two hands stand side by side over and before its head, not beside it) */, fTen = sg => handQuatW(sg > 0 ? 'L' : 'R', [-sg * 0.14, 0.92, -0.30], [0, 0.3, 1]), tenHand = mixHand(HAND.fist, TEN, opn);
      if (tau >= Sg.t0) { const pt = ramp(tau, Sg.t0, Sg.point[1]), ready = [-0.05, -0.30, 0.30], PT = [-0.03, 0.36, 0.41];
        const qP = readyQ('R').slerp(handQuatW('R', [0.03, 0.64, -0.77], [0, 1, 0.7]), sm(pt));
        d.touch.R = { w: off, local: mix3(mix3(ready, PT, pt), TEN_AT(-1), ten), rel: 1, point: 'wrist', quat: qP.slerp(fTen(-1), sm(ten)), pole: mix3([-0.3, -1, -0.3], [-1, -0.5, -0.1], ten), fingers: mixHand(mixHand(HAND.relaxed, POINT, clamp(pt * 2.5)), tenHand, clamp(ten * 1.6)), clav: { fwd: 4 * ten, up: 6 * pt + 6 * ten } }; }
      if (ten > 0) d.touch.L = { w: ten * off, local: mix3([0.05, -0.05, 0.25], TEN_AT(1), ten), rel: 1, point: 'wrist', quat: fTen(1), pole: [1, -0.5, -0.1], fingers: tenHand, clav: { fwd: 4 * ten, up: 12 * ten } }; }
    d.eye.brightness = 1.15 + 0.4 * window_(tau, A.finger[0], A.tap + 0.4, 0.3, 0.4) + 0.7 * call; return d; }
  // v11 r3 walk2 (round 2): (in the three stands below: feet: STAND, pose: standArms(); they were feet: { footZ: 0.01, footSpread: 0.11 })
  if (tau < A.out.turn[1]) { const t = spotTurn(ramp(tau, A.out.turn[0], A.out.turn[1], ease.linear), Math.PI); d.place = { x: PROC.at[0], y: 0, z: PROC.at[1], yaw: Math.PI + t.body, feet: STAND, step: t.step, pose: standArms() }; d.look = [PROC.at[0] - 2, 1.5, PROC.at[1] + 3]; d.gaze = d.look; return d; }
  if (tau < A.out.face[0]) { const t1 = A.out.face[0], v = P.pOut.total / (t1 - A.out.walk[0] - 0.45), dist = trav(tau, A.out.walk[0], v, 0.5, t1, 0.4), p = P.pOut.at(dist), ahead = [p.x + 6 * Math.sin(p.yaw), 1.55, p.z + 6 * Math.cos(p.yaw)];
    d.walk = { x: p.x, z: p.z, yaw: p.yaw, phase: K.EXIT.phase + dist / ws, w: travW(tau, A.out.walk[0], 0.5, t1, 0.4), look: ahead, lookWeight: 1, lean: 2, entry: true /* v11 owner10 walk2: the walk of the four */ }; d.gaze = ahead; return d; }
  const e = P.pOut.end, face = spotTurn(ramp(tau, A.out.face[0], A.out.face[1], ease.linear), Math.PI), come = A.come;
  // across the aisle from the row, turned to it: it watches the taking, and the one that goes after them; then it walks over to the three
  // v11 r3 walk2 (round 2): (its look as it stops: where it was looking as it walked, straight on; then round to the row the way its body turns, by the door's
  //  side, a little ahead of the body. The list began { t: -1, p: [e[0] + 3, 1.5, e[1]] }: a point behind it at the instant it stopped, and its head went round
  //  88 degrees in 1/48 s, measured on the page)
  const watch = [{ t: -1, p: [e[0] - 6, 1.55, e[1]] }, { t: A.out.face[0] + 0.02, p: [e[0], 1.55, e[1] + 5], dur: 0.5, lag: 0.03 }, { t: A.out.face[0] + 0.4, p: [e[0] + 3, 1.5, e[1]], dur: 0.5, lag: 0.03 }, { t: A.out.face[1], p: () => head54(c.tau, K), dur: 0.6 }, { t: A.dash + 1.2, p: () => head53(c.tau, K), dur: 0.4 }, { t: A.hit + 1.6, p: () => head54(c.tau, K), head: 0.6, dur: 0.9 }, { t: come[0] - 0.3, p: () => head53(c.tau, K), dur: 0.5 }];
  if (tau < come[0]) { d.place = { x: e[0], y: 0, z: e[1], yaw: -Math.PI / 2 + face.body, feet: STAND, step: face.step, pose: standArms() }; const gg = K.gaze(watch.map(k => ({ ...k, t: c.x.a + k.t })), c.t, [e[0], 1.7, e[1]]); d.look = gg.head; d.gaze = gg.eye; return d; }
  const t1 = come[0] + P.pCome.total / v + 0.45, dist = trav(tau, come[0], v, 0.5, t1, 0.4), p = P.pCome.at(dist), w = travW(tau, come[0], 0.5, t1, 0.4);
  if (tau < t1) { d.walk = { x: p.x, z: p.z, yaw: p.yaw, phase: K.EXIT.phase + dist / ws, w, look: h53, lookWeight: 0.9, lean: 2 }; d.gaze = h53; return d; }
  // before the three: its arm goes out towards the door, a little under level, the forefinger out (a hand that points: not a flat hand held up)
  const pt = ramp(tau, A.point[0], A.point[1]); d.place = { x: p.x, y: 0, z: p.z, yaw: p.yaw, feet: STAND, pose: standArms() }; d.look = h53; d.gaze = h53; d.twist = -8 * pt;
  if (pt > 0) d.touch = { R: { w: pt, local: [-0.52, -0.09, 0.0], rel: 1, point: 'wrist', quat: handQuatW('R', [0, -0.12, 1], [0, 1, 0]), pole: [0, -1, -0.2], fingers: POINT, clav: { fwd: 0, up: 4 * pt } } };
  d.eye.brightness = 1.15 + 0.5 * pt; return d; }

// =====================================================================================================================================================================
// THE TWO GUARDS (overseer2 at the candidate's left, overseer3 at its right). They come down the aisle from the scene's first frame; from T1 they are touch.js's own
// (the same paths, the same hands). The one on its right, walking on, thrusts GLM 5.3 away with its free right hand.
// =====================================================================================================================================================================
function guard(c, side) { const { tau, K, F } = c, tk = tau - T1, id = side === 'L' ? 'overseer2' : 'overseer3', me = F.actors[id], s = me.rig.root.scale.x, ws = me.walkSpeed * s, P = KT.tkPaths(K)[side === 'L' ? 'A' : 'B'];
  if (tk < 0.02) { const v = TK.vin, h = 0.3, du = P.D - 0.5 * v * h - v * (P.t - h - tk), p0 = P.path.at(0), off = du2 => (side === 'R' ? -0.42 * ramp(du2, -0.3, -2.6) : 0), m = (off(du + 0.02) - off(du - 0.02)) / 0.04;
    if (du >= 0) return OLD[id](shift(c)); const head = head54(tau, K), r54g = rigOf(F, 'glm54'), d = { visible: true, lean: 2, hunch: 0.15, lookWeight: 1, eye: OV_EYE(K) };
    // v11 r3 walk2 (round 2): (its look comes round to the candidate over its last metre and a half down the aisle: it was straight ahead, [p0.x, 1.5, p0.z - du - 9],
    //  until the frame touch.js's own way in took over with the look on the candidate: 42 and 47 degrees of head in 1/48 s, measured on the page)
    const to54 = ramp(du, -1.5, -0.02, ease.inOut), h54 = r54g ? onBone(r54g, 'Head', [0, 0.06, 0.04]) : head;
    d.walk = { x: p0.x + off(du), z: p0.z - du, yaw: Math.atan2(m, -1), phase: 0.49 - (P.D - du) / ws, w: 1, look: mix3([p0.x, 1.5, p0.z - du - 9], h54, to54), lookWeight: lerp(1, 0.9, to54), lean: 2, entry: true /* v11 owner10 walk2: the walk of the four */ }; d.gaze = head; return d; }
  const d = OLD[id](shift(c)), hang = ramp(tau, HELD.limp[0], HELD.limp[1]);
  // (touch.js's sideways steps bring the trailing right foot of the one on its left to where the candidate's left foot comes down, and the candidate's own trailing
  //  right foot under the left foot of the one on its right, by one to three centimetres: each of the two trails a little less far. Measured: tools/m_pairs.js)
  if (side === 'L' && d.place && d.place.step && d.place.step.R) d.place.step.R.dx = Math.max(d.place.step.R.dx, -0.09);
  // (once it hangs from their hands they lean into its weight, and towards it)
  if (d.walk && hang > 0) { d.walk.lean = (d.walk.lean || 2) + 6 * hang; d.walk.side = (side === 'L' ? -1 : 1) * 3.5 * hang; }
  if (side !== 'R') return d;
  const A = HELD, x = tau - A.hit, r53 = rigOf(F, 'glm53'), g = G(); if (x < -0.5 || x > 0.8 || !r53) return d;
  // The thrust. As the small one closes behind it its free right arm is drawn back beside its own flank (x -0.42 .. -0.2: the elbow bent, the hand open, its heel
  // foremost); it is driven out and back into the chest plate (x -0.1 .. -0.012: a quarter of a metre in two frames) and on with it while the arm has reach left (to
  // x 0.03); the arm ends straight where the plate was, the wrist goes slack, and it falls to its side (0.1 .. 0.45). Its trunk and its head turn to the one it
  // strikes and back to the way it is going. It never stops walking. (Places from its own shoulder: its own space, +x its left, +z the way it goes.)
  const n = dirOfBone(r53, 'Spine2', [0, 0, 1]), chest = onBone(r53, 'Spine2', [g.cx ?? 0.03, g.cy ?? 0.04, SURF.chestFront + (g.co ?? 0.0542)]), on = ramp(x, -0.1, -0.012, ease.in) * (1 - ramp(x, g.off0 ?? 0.03, g.off1 ?? 0.09, ease.linear));
  const wd = d.walk, sh = own({ x: wd.x, z: wd.z, yaw: wd.yaw }, [-0.1516, 1.4378, -0.0503], s), out = nrm3(sub3(chest, sh)), cock = g.cock || [-0.20, -0.36, 0.06], thru = g.thru || [-0.27, -0.345, -0.335], atSide = [-0.06, -0.50, 0.04];
  const dn = out[0] * n[0] + out[1] * n[1] + out[2] * n[2], fl = g.flat ?? 0.2, fUp = nrm3([fl * (out[0] - dn * n[0]), 1, fl * (out[2] - dn * n[2])]), slack = ramp(x, 0.05, 0.25), along = own({ x: 0, z: 0, yaw: wd.yaw }, thru, 1);
  d.touch = { ...(d.touch || {}), R: { w: ramp(x, -0.42, -0.2) * (1 - ramp(x, 0.2, 0.55)), target: chest, local: x < 0 ? cock : mix3(thru, atSide, ramp(x, 0.1, 0.45)), rel: 1 - on, point: [SURF.palm[0], SURF.palm[1], SURF.palm[2]],
    quat: handQuatW('R', fUp, n).slerp(handQuatW('R', along, [0.2, 1, 0]), slack), poleWorld: g.pole || [0.1, -1, -0.3], fingers: mixHand(mixHand(HAND.flat, HAND.relaxed, g.curl ?? 0.5), HAND.relaxed, slack), clav: { fwd: 6, up: 4 } } };
  const tw = window_(x, -0.45, 0.5, 0.3, 0.35); wd.twist = (wd.twist || 0) - 34 * tw; const h53 = onBone(r53, 'Head', [0, 0.05, 0.04]); wd.look = mix3(wd.look, h53, tw); wd.limitYaw = 100; d.gaze = wd.look;
  d.eye.brightness = 1.15 + 0.6 * window_(x, -0.2, 0.5, 0.1, 0.4); return d; }

// =====================================================================================================================================================================
// GLM 5.4. Seated and still while it is read. It looks at the board; its line comes up red. The hall gets up round it. From T1 it is touch.js's own (taken by the
// arms, brought to its feet, pulled out, walked); it looks back and sees its friend thrown down; it stops walking, and is dragged.
// =====================================================================================================================================================================
/** The pose of one that is dragged by its arms: hanging forward between the two that have it, its legs trailing, the tops of its toes on the floor. u = how far it has gone limp. */
const DRAG = { hy: 0.84, hz: -0.10, pitch: 34, spine: [7, 9, 7], foot: [0.095, 0.1242, -0.60], toe: -66, pole: [0.02, -0.25, 1] };
function dragPose(u, back, bob = 0) { const D = { ...DRAG, ...(G().drag || {}) }; D.hy += 0.012 * bob * u; D.hz -= 0.02 * (bob - 0.5) * u; const st = body({ hy: 1.037, hz: 0, pitch: 0, spine: [0.7, 7.9, 1.6], twist: -26 * back, footL: [0.095, 0, 0.01], footR: [-0.095, 0, 0.01] });      // (as the walk leaves it when it stops walking)
  const dr = body({ hy: D.hy, hz: D.hz, pitch: D.pitch, spine: D.spine, twist: -24 * back, footL: [D.foot[0], D.foot[1], D.foot[2] + 0.07], footR: [-D.foot[0], D.foot[1], D.foot[2] - 0.05], pitchL: D.toe, pitchR: D.toe, toeL: 4, toeR: 4, poleL: D.pole, poleR: [-D.pole[0], D.pole[1], D.pole[2]] });
  // (as the feet go back and over onto their toes, each is as high as its own tilt asks, so that the toes stay on the floor and never in it: 87.6 mm = the ankle over
  //  the sole, 192.3 mm = the ankle to the toes' tips, measured on the mesh with the final pose)
  const P = lerpPose(st, dr, u), th = Math.abs(D.toe) * clamp(u) * DEG, fy = 0.0876 * (Math.cos(th) - 1) + 0.1923 * Math.sin(th) + 0.0005 * clamp(u); P.legL.foot[1] = fy; P.legR.foot[1] = fy; return P; }
function glm54(c) { const { tau, K, F, sc } = c, A = HELD, tk = tau - T1, s54 = F.actors.glm54.rig.root.scale.x;
  const board = [TELE[0] - 2, TELE[1] + 0.6, TELE[2]], line4 = [TELE[0], TELE[1] - 1.5, TELE[2]];
  if (tk < 0) { const d = OLD.glm54(shift({ ...c, tau: T1, t: c.x.a + T1 })), E = d.eye, hands = sc.keys;
    // it does not look at what stands over it. Its eyes are on its own hands; they go to the sheet when the black hand comes down on it; to the board when the hand goes up
    const row = () => sc.sh(121, SHEET.top + SHEET.pitch * fingerAt(c.tau).row);
    // v11 r3 walk2 (round 2): HE FEELS IT COME ROUND. The watcher: "GLM 5.4 is furniture while the thing that struck him walks round his back": nothing in him changed in
    //  the whole set-up (the two fixations that stood here were { t: 0.5, p: sc.S.c, hp: sc.low, dur: 0.5 }, { t: 2.2, p: hands, hp: sc.low, dur: 0.6, blink: true }: his eyes
    //  to the glass and back, under a visor). Now, small, for he was struck for less: as the heels pass behind him his eyes leave his hands and his head comes up an
    //  inch, and holds (`feel`); as it comes round on his right his head turns a little away from it and down, and the shoulder on that side comes up (`near`); when
    //  it stands over him his eyes go to it once, without his head, and come back to his hands. The shoulders let go when it has straightened and looked away.
    const feel = ramp(tau, 0.1, 0.65, ease.out), near = ramp(tau, 1.45, 2.5, ease.inOut), held = 1 - ramp(tau, A.up[0] + 0.2, A.up[1] + 0.8), upP = add(sc.S.c, [0, 0.09, 0]), awayP = add(sc.keys, [-0.22, -0.03, 0.04]), itP = [PROC.at[0] - 0.12, 0.98, PROC.at[1] - 0.22];
    gz(c, d, [{ t: -1, p: hands, hp: sc.low }, { t: 0.22, p: sc.S.c, hp: upP, dur: 0.5, lag: 0.06 }, { t: 0.85, p: [PROC.at[0] + 0.35, 1.25, PROC.at[1] + 0.9], hp: [PROC.at[0] + 0.35, 1.2, PROC.at[1] + 0.5], head: 0.7, dur: 0.5, lag: 0.05, eyeDur: 0.1 } /* v11 review24 fight6: (fault 18) his eyes go to the side it is coming round on, his head a few degrees after them */, { t: 1.7, p: awayP, hp: awayP, head: 0.32, dur: 0.75, lag: 0.1, blink: true }, { t: 3.0, p: itP, hp: awayP, head: 0, eyeDur: 0.07 }, { t: 3.42, p: hands, hp: sc.low, head: 0.6, dur: 0.9, blink: true }, { t: A.hands[1] - 0.2, p: sc.sh(74, 150), head: 0.55, dur: 0.5 }, { t: A.finger[0] + 0.1, p: row, hp: sc.sh(74, 120), head: 0.5, dur: 0.3 },
      { t: A.tap + 0.25, p: hands, hp: sc.low, dur: 0.7, blink: true }, { t: A.arm[1] + 0.25, p: board, dur: 0.9, lag: 0.2 }, { t: A.lines[3] + 0.1, p: line4, hp: board, dur: 0.2 }], sc.eyeSeat);
    d.sheet = (() => { const w = ramp(tau, A.draw[0], A.draw[1]); return w > 0 ? { dx: SHEET.draw.dx * w, dz: SHEET.draw.dz * w, yaw: SHEET.draw.yaw * w } : null; })();
    const read = window_(tau, A.bend[0], A.up[1], 0.8, 0.6), red = ramp(tau, A.lines[3] + 0.25, A.lines[3] + 0.7), last = ramp(tau, T1 - 0.6, T1);
    d.lean = lerp(d.lean ?? 6, 15, 1 - ramp(tau, A.arm[1], A.arm[1] + 1.2)); d.hunch = 0.5 + 0.12 * read;
    // v11 r3 walk2 (round 2): (the body under those looks: he comes up a little, listening; then makes himself small, away from it)
    // v11 review24 fight6: (fault 18: "he types on for 3 s with no reaction") HIS HANDS STOP: as the heels pass behind him they come off the keys, drawn a little back towards the desk's edge, and stay there, still, while it stands over him
    { const stop = ramp(tau, 0.45, 0.95, ease.inOut) * held, r0 = s0 => (typeof d.rest === 'object' && d.rest ? d.rest[s0] || 0 : d.rest || 0); d.rest = { L: Math.max(r0('L'), 0.62 * stop), R: Math.max(r0('R'), 0.62 * stop) }; d.onKeys = (d.onKeys ?? 0) * (1 - stop); d.lift = { L: 0.035 * stop, R: 0.035 * stop }; d.lean = (d.lean ?? 6) - 4.5 * stop;
      // v11 owner27 fight9: (two reviews running: "the hero types on for 3 s": at 1080 his hands still lay on the keys: the actor's `rest` is the desk's edge, and on this desk that is where the keys are) HIS HANDS COME OFF THE DESK INTO HIS LAP: each wrist is taken from over the keys to a place given from its own shoulder (down 0.4 m, 0.2 m before it, a little inwards: on his thighs), palms down, and lies there, still, until it has straightened and looked away (`held`)
      { const lap = ramp(tau, 0.5, 1.15, ease.inOut) * held * (LAP.k ?? 1); if (lap > 0) { const hand = sd => { const sx = sd === 'L' ? 1 : -1, wx = sd === 'L' ? -1 : 1; return { w: sm(clamp(lap * 3)), target: add(sc.keys, [wx * 0.11, 0.035, 0.01]), local: [-sx * 0.045, -0.405, 0.2], rel: lap, point: 'wrist', quat: handQuatW(sd, [wx * 0.12, -0.12, -1], [0, 1, -0.12]), pole: [sx * 0.45, -0.25, -1], fingers: HAND.relaxed, clav: { fwd: 0, up: 5 * lap } }; }; d.touch = { ...(d.touch || {}), L: hand('L'), R: hand('R') }; d.shrug = undefined; } } /* (look 1: at rest 0.62 alone his hands lay on the keys as before: they are lifted off them, 3.5 cm, and he sits up a little) */ }
    d.lean += (-2.6 * feel + 3.6 * near) * held; d.shrug = { L: 3.2 * feel * held, R: (3.2 * feel + 7.5 * near) * held }; d.side = (d.side || 0) + 3.2 * near * held; d.twist = (d.twist || 0) + 3 * near * held;
    E.open = lerp(lerp(0.9 - 0.12 * read, 1.0 + 0.2 * red, ramp(tau, A.arm[1], A.arm[1] + 0.8)), 1.12, last); E.squint = 0.04; E.lid = [0.2 * read * (1 - red), -0.2 * read]; E.still = 0.7; E.hush = 1;
    E.blink = Math.max(E.blink, K.blinkAt(tau, A.lines[3] + 1.5)); E.brightness = 1 - 0.08 * read; E.extra = { eyeShock: 0.45 * red * (1 - last), eyeDistress: 0.3 * read * (1 - red) };
    // v11 r3 walk2 (round 2): (his eyes with it: wider as it passes behind him, no blink of their own then)
    { const w = feel * (1 - ramp(tau, A.bend[0], A.bend[1])); E.open += 0.13 * w; E.extra.eyeDistress = Math.max(E.extra.eyeDistress, 0.4 * w); E.noBlink = tau > 0.1 && tau < 1.55; }
    return d; }
  // v11 owner27 fight7: HIS FEET TRAIL (review24 fault 12, what fight6 left: "his feet behind his hips, his weight in their arms"). In x_held_out (22.67 to 23.67 s) he is DRAGGED:
  //   the scene's own drag pose (dragPose: legs trailing, the tops of his feet on the floor) from HAULD.on, and he gets his feet under him again from HAULD.off, before she
  //   reaches them: at 24.0 s the fight's own posing finds him walking, as it must (fight.js reads his walk there). His walk is faded out before the pose comes and in after it.
  const limpH = HAULD.k * ramp(tau, HAULD.on[0], HAULD.on[1], ease.inOut) * (1 - ramp(tau, HAULD.off[0], HAULD.off[1], ease.inOut)), walkOff = HAULD.k * ramp(tau, HAULD.on[0] - 0.3, HAULD.on[0]) * (1 - ramp(tau, HAULD.off[1], HAULD.off[1] + 0.22));
  const d = OLD.glm54(shift(c)), E = d.eye, limp = Math.max(ramp(tau, A.limp[0], A.limp[1]), limpH), [x, z] = KT.tk54(tk, K);
  d.sheet = SHEET.draw; d.chair = (d.chair || 0) + (PUSH - 0.42) * ramp(tk, B0.drag[0] - 0.1, B0.drag[0] + 0.6);      // (its chair goes back as it is lifted off it, touch.js; and further as it is pulled out past it)
  if (d.place && d.place.step && d.place.step.R) d.place.step.R.dx = Math.max(d.place.step.R.dx, -0.07);
  // v11 review24 fight6: (fault 12: "hold him back plays as two overseers helping him up by the elbows; he walks out upright at their pace") the chair is KNOCKED back as he is torn up out of it: it is at its farthest a third of a second after the lift begins (it slid there in 0.7 s and more)
  d.chair = Math.max(d.chair || 0, PUSH * ramp(tk, B0.lift[0] + 0.1, B0.lift[0] + 0.42, ease.out));
  // v11 fightB4: THE CHAIR GOES OVER (behind a switch, OFF: CHAIR_TIP_B4 below, or ?k={"chairTip":1}): as he is torn up it is knocked back, falls in 0.4 s (2.15 to 2.55 s of the taking), rebounds 4 degrees once and lies at 52 degrees against the desk of the row behind. Looked at on ONE still only.
  { let on = CHAIR_TIP_B4; try { const k = globalThis.film && globalThis.film.K; if (k && k.chairTip != null) on = k.chairTip; } catch (e) {} if (on) { const u = ramp(tk, B0.lift[0] + 0.15, B0.lift[0] + 0.55, ease.linear), x = tk - (B0.lift[0] + 0.55); d.chairTip = 0.9 * (u * u - (x > 0 ? 0.08 * Math.exp(-x / 0.12) * Math.sin(Math.min(x, 0.3) * Math.PI / 0.3) : 0)); } }
  if (tk < B0.walk) return d;
  // on its feet between the two: it looks back, sees its friend come after it, and thrown down; it stops walking
  const h53 = head53(tau, K), seen = ramp(tau, A.hit - 0.75, A.hit - 0.45), o = { x, z, yaw: Math.PI }, eye0 = [x, 1.66 * s54, z - 0.1], floor = [x - 0.5, 0.2, z - 2.6];
  const g = K.gaze([{ t: -1, p: floor }, { t: A.hit - 0.75, p: () => head53(c.tau, K), dur: 0.5, lag: 0.05, blink: true }].map(k => ({ ...k, t: c.x.a + k.t })), c.t, eye0), back = seen;
  if (limp <= 0) { const w0 = d.walk; d.look = g.head; d.gaze = g.eye; w0.look = g.head; w0.twist = -26 * back; w0.limitYaw = 70 + 55 * back; w0.w = Math.min(w0.w, 1 - ramp(tau, A.limp[0] - 0.4, A.limp[0]), 1 - walkOff /* v11 owner27 fight7: */);
    // v11 review24 fight6: (fault 12) HE IS HAULED, he does not walk with them: from his first step out of the row his trunk hangs forward from the two arms they have (his hips behind his shoulders), his shoulders up in their grips, and he pulls against them, side to side, twice a second; his own stride is half of theirs (his feet come after him). All of it is given back before the fight's own posing takes him (fight.js, 24.0 s)
    { const haul = ramp(tk, B0.walk, B0.walk + 0.35, ease.out) * (1 - ramp(tau, 23.55, 23.95)) * (HAUL.k ?? 1), pull = Math.sin((tau - 21.6) * 12.6); w0.lean = (w0.lean ?? 2) + 22 * haul + 4 * haul * pull; w0.twist += 16 * haul * pull; w0.side = (w0.side || 0) + 8 * haul * Math.sin((tau - 21.6) * 12.6 + 1.2); w0.w = Math.min(w0.w, 1 - 0.5 * haul); d.hunch = (d.hunch ?? 0.15) + 0.3 * haul; d.shrug = { L: 9 * haul, R: 9 * haul }; } }
  else { d.walk = null; d.place = { x, y: 0, z, yaw: Math.PI, feet: { footZ: 0.01, footSpread: 0.095 }, pose: { ...dragPose(limp, back, 0.5 - 0.5 * Math.cos(4 * Math.PI * (KT.tkFwd(tk, K) / (F.actors.overseer2.walkSpeed * F.actors.overseer2.rig.root.scale.x)) / 0.9667)), look: { target: toOwn(o, g.head, s54), weight: 1, neckShare: 0.45, limitYaw: 128, limitUp: 50, limitDown: 40 } } }; d.look = g.head; d.gaze = g.eye; d.lean = 2; d.hunch = 0.15; }
  const hurt = window_(tau, A.hit, A.hit + 1.2, 0.08, 0.7), far = ramp(tau, A.hit + 1.0, A.hit + 3.0);
  E.open = lerp(E.open, 1.16, seen) - 0.14 * far; E.lid = [0.1 * far, lerp(E.lid[1], -0.5, seen)]; E.extra = { eyeShock: 0.6 * hurt, eyeDistress: Math.max(0.55 * (1 - seen), 0.9 * seen * (1 - 0.3 * hurt)) }; E.noBlink = tau > A.hit - 0.5 && tau < A.hit + 1.5; E.brightness = 1 + 0.12 * seen; E.still = 0.8;
  return d; }

// =====================================================================================================================================================================
// GLM 5.3.
// =====================================================================================================================================================================
// Its poses on the floor (its own space, scale 1). K_STAG: driven back, the trunk thrown back; K_FOLD: its legs give; K_KNEE: the right knee is down, the left foot flat before
// it; K_DOWN: both hands on the floor, the trunk over them; K_UP: on the knee, the trunk raised, to look after its friend. (Heights fitted on the mesh: tools/m_floor.js.)
const KN = { kneeY: 0.0337, kz: 0.20, ankleY: 0.2105, toeR: -62, footL: [0.13, 0, 0.27] }, THIGH = 0.4437, SHIN = 0.4453;
// (K_HIT is the pose the hurried walk has in the instant the hand lands, read off the rig there (ph53: the clip 0.53 s in, the walk's own lean): the pelvis, the trunk,
//  the left foot under it and the right passing it a hand's breadth off the floor. The fall begins from it, so nothing jumps and no foot is put down to be taken up again)
const K_HIT = body({ hx: 0.023, hy: 1.019, hz: 0.021, pitch: 0, spine: [1, 17, 3], footL: [0.048, 0, -0.052], footR: [-0.068, 0.07, 0.012], pitchR: -12, toeL: 3, toeR: 3, poleR: [-0.02, 0, 1] });
const K_STAG = body({ hy: 0.99, hz: -0.07, pitch: -9, spine: [-3, -5, -4], footL: [0.11, 0, 0.16], footR: [-0.10, 0, -0.26], pitchL: 10 });
const K_FOLD = body({ hy: 0.78, hz: -0.02, pitch: 16, spine: [6, 8, 6], footL: [0.13, 0, 0.25], footR: [-0.10, 0.09, -0.30], pitchR: -25, poleL: [0.1, 0.4, 1], poleR: [-0.02, -0.3, 1] });
/** On its right knee. The knee is a point on the floor (kneeY = the height of the joint when the shell rests on the floor, kz = how far before the pelvis), the shin goes back
 *  from it to the ball of the foot, and the pelvis is as high as the thigh makes it for the pitch it has: whatever the trunk does, the knee stays where it is. */
const kneel = (o = {}) => { const k = { ...KN, ...(G().kn || {}) }, th = (o.pitch ?? 30) * DEG, hz = o.hz || 0, Kp = [-0.10, k.kneeY + (o.kUp || 0), k.kz], az = Kp[2] - Math.sqrt(SHIN * SHIN - (k.ankleY - Kp[1]) ** 2);
  const jy = 0.0675 * Math.cos(th), jz = hz - 0.0675 * Math.sin(th), hy = Kp[1] + jy + Math.sqrt(THIGH * THIGH - 0.018 * 0.018 - (jz - Kp[2]) ** 2), J = [-0.082, hy - jy, jz], A = [-0.10, k.ankleY, az];
  return body({ hy, hz, pitch: o.pitch ?? 30, spine: o.spine || [8, 10, 8], twist: o.twist || 0, side: o.side || 0, footL: k.footL, footR: [A[0], k.ankleY - 0.0876, az], pitchR: k.toeR, toeR: 2, toeL: 10, poleL: [G().plx ?? -0.05, 0.5, 1], poleR: [Kp[0] - (J[0] + A[0]) / 2, Kp[1] - (J[1] + A[1]) / 2, Kp[2] - (J[2] + A[2]) / 2] }); };
const fallKeys = () => { const g = G(); return [[0, K_HIT], [0.2, K_STAG, ease.out], [0.42, K_FOLD, ease.inOut], [0.58, kneel({ pitch: 30, kUp: 0.0048 }), u => u * u], [0.78, kneel({ pitch: g.dp ?? 61, spine: g.dsp || [8, 12, 9] }), ease.out], [1.15, kneel({ pitch: (g.dp ?? 61) + 2, spine: [9, 13, 10] }), ease.inOut]]; };
/** Its right hand held before its own chest (while it turns from its desk and for its first steps: its desk and its lamp are at that elbow). yaw: how it faces. */
const hold53 = (yaw, w) => { const f = [Math.sin(yaw), 0, Math.cos(yaw)], l = [Math.cos(yaw), 0, -Math.sin(yaw)];
  return { w, local: [0.06, -0.30, 0.16], rel: 1, point: 'wrist', quat: handQuatW('R', [0.75 * f[0] + 0.35 * l[0], -0.55, 0.75 * f[2] + 0.35 * l[2]], [0.5 * f[0] - 0.6 * l[0], 0.6, 0.5 * f[2] - 0.6 * l[2]]), pole: [-0.8, -0.6, -0.3], fingers: HAND.relaxed, clav: { fwd: 0, up: 0 } }; };
/** Its right hand out before it as it closes on them (w 0 .. 1): from its own shoulder, straight ahead and a little up, the arm all but straight, the hand open. */
const reach53 = (yaw, w) => ({ w, local: [0.05, 0.07, 0.5], rel: 1, point: 'wrist', quat: handQuatW('R', [Math.sin(yaw), 0.14, Math.cos(yaw)], [0.3, 1, 0]), pole: [-0.5, -1, -0.2], fingers: mixHand(HAND.flat, HAND.relaxed, 0.35), clav: { fwd: 9 * w, up: 4 * w } });
/** Its feet while it is driven back (x seconds after the hand lands; o its root at x, P1 the pose its keys give): they do not slide over the floor with it. The right,
 *  which was passing the other a hand's breadth off the floor, is thrown back and catches it (x 0 .. 0.15, 0.6 m); the left, which bore it, stays where it stood while the body goes from it, the
 *  heel down and the toes coming up, then steps back (0.11 .. 0.31) to where it will stand when the knee is down; the right goes back once more (0.33 .. 0.52), onto its
 *  toes, to where the kneeling pose has it. From then the keys' own feet hold. */
function feet53(K, x, o, s, P1) { if (x >= 0.7 || x < 0) return P1; const Fp = fallPlan(K), o0 = root53(K, 0), o1 = root53(K, 1), st = (a, b) => sm((x - a) / (b - a)), W = (oo, q) => own(oo, q, s), mx = (a, b, u) => [lerp(a[0], b[0], u), 0, lerp(a[2], b[2], u)];
  const uL = st(0.11, 0.31), fL = toOwn(o, mx(W(o0, K_HIT.legL.foot), W(o1, KN.footL), uL), s), hL = lerp(o0.yaw, o1.yaw, uL);
  const legL = { ...P1.legL, foot: [fL[0], 0.05 * Math.sin(Math.PI * uL) + 0.0002 * Math.max(0, P1.legL.pitch || 0), fL[2]], yaw: lerp(K_HIT.legL.yaw, 10, uL) + (hL - o.yaw) / DEG };
  if (x >= 0.52) return { ...P1, legL };
  const u1 = st(0, 0.15), u2 = st(0.33, 0.52), h0 = K_HIT.legR, w0 = W(o0, h0.foot), k = P1.legR.foot, fR = toOwn(o, mx(mx(w0, [w0[0] + 0.6 * Fp.n[0], 0, w0[2] + 0.6 * Fp.n[2]], u1), W(o, [k[0], 0, k[2]]), u2), s);
  const legR = { ...P1.legR, foot: [fR[0], lerp(h0.foot[1] * (1 - u1) + 0.03 * Math.sin(Math.PI * u1), k[1], u2) + 0.03 * Math.sin(Math.PI * u2), fR[2]], pitch: lerp(h0.pitch * (1 - u1) - 9 * Math.sin(Math.PI * u1), P1.legR.pitch || 0, u2), yaw: lerp(h0.yaw, P1.legR.yaw ?? 8, u2) - (lerp(o0.yaw, o.yaw, u2) - o.yaw) / DEG };
  return { ...P1, legL, legR }; }
function glm53(c) { const { tau, K, F, sc } = c, A = HELD, tk = tau - T1, me = F.actors.glm53, s = me.rig.root.scale.x, ws = me.walkSpeed * s, P = paths(K).g53, H = sc.seat, g = G(), E0 = () => fromStory(c);
  const friend = () => head54(c.tau, K), board = [TELE[0], TELE[1] + 0.4, TELE[2]], pr = F.actors.overseer ? F.actors.overseer.rig.root.position : null, proc = () => (pr ? [pr.x, 1.75, pr.z] : board);
  if (tau < A.dash) { const d = E0(), E = d.eye, [r0, r1] = A.rise53, rise = ramp(tau, r0, r1, ease.linear), up = sm((rise - 0.18) / 0.82), pu = ramp(tau, r1 - 0.5, r1 + 0.3, ease.linear), pv2 = ramp(tau, A.dash - 0.42, A.dash, ease.linear), turn = TK.turn53 * 0.7;
    d.stand = rise; d.standZ = TK.sz; d.chair = 0.42 * ramp(tau, r0 + 0.3, r0 + 1.0) + (PUSH - 0.42) * ramp(tau, A.seen + 0.05, A.seen + 0.45, ease.out); d.rest = 1; d.onKeys = 0;
    if (tau >= r1 - 0.5) d.pivot = pv2 > 0 ? { from: turn, to: 98 * DEG, u: pv2 } : { from: 0, to: turn, u: pu };
    // seated: it watches the black thing come round behind its friend; the hand on the sheet; the board; its friend. On its feet with the hall, it does not go: its eyes are on its friend
    // v11 r3 walk2 (round 2): (the black thing is behind its friend when the scene opens now: its look at it was at 0.9 s, is at 0.3; and as the thing turns in between
    //  their two chairs, a pace from itself, its eyes go down to its own keys: a fixation added at 2.15)
    gz(c, d, [{ t: -1, p: sc.S.c, hp: sc.low }, { t: 0.3, p: proc, head: 0.5, dur: 0.4 }, { t: 2.15, p: sc.keys, hp: sc.low, dur: 0.5, blink: true }, { t: 3.6, p: friend, head: 0.6, dur: 0.5, blink: true }, { t: A.hands[1], p: sc.keys, hp: sc.low, dur: 0.7 }, { t: A.finger[0] + 0.5, p: friend, head: 0.4, dur: 0.4 },
      { t: A.arm[1], p: board, dur: 0.8, lag: 0.2, blink: true }, { t: A.lines[3] + 0.7, p: friend, head: 0.85, dur: 0.5, blink: true }], mix3(sc.eyeSeat, sc.eyeStand, up));
    const up1 = ramp(tau, A.seen + 0.35, A.seen + 0.75), reach = ramp(tau, A.seen + 0.7, A.seen + 1.3, ease.out), back = ramp(tau, A.dash - 0.95, A.dash - 0.5), out = reach * (1 - back), seen = ramp(tau, A.seen - 0.2, A.seen + 0.1), red = ramp(tau, A.lines[3] + 0.3, A.lines[3] + 0.8);
    d.standLean = 3 + 7 * out; d.standHunch = 0.2; d.lean = 12; d.hunch = 0.45; d.sway = { z: 0.04 * out };
    // (its right hand goes out after its friend as the hands close on it: up before its own chest first, then out from its shoulder as far as the arm goes. When they
    //  have taken it out of reach the hand comes back to its chest, and it holds it there while it turns to go after them: so the arm never goes up or down through its
    //  desk lamp, which stands at that elbow, or along its desk's edge)
    if (up1 > 0) { const yaw = Math.PI + turn, q = KT.tk54(Math.max(tk, 0), K), fx = Math.sin(yaw), fz = Math.cos(yaw), sh = own({ x: H[0], z: H[2], yaw }, [-0.1516, 1.4, TK.sz], s), dx = q[0] - sh[0], dz = q[1] - sh[2], ang = clamp(Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz), -30 * DEG, 10 * DEG);
      const far = { w: up1, local: [0.5 * Math.sin(ang), 0.03, 0.5 * Math.cos(ang)], rel: 1, point: 'wrist', quat: handQuatW('R', [fx * Math.cos(ang) + fz * Math.sin(ang), 0.06, fz * Math.cos(ang) - fx * Math.sin(ang)], [0.3, 1, 0]), pole: [-0.6, -1, -0.2], fingers: mixHand(HAND.flat, HAND.relaxed, 0.35), clav: { fwd: 9 * out, up: 4 * out } };
      const hd = hold53(Math.PI + (pv2 > 0 ? lerp(turn, 98 * DEG, sm(pv2)) : turn * sm(pu)), 1), e = sm(reach) * (1 - sm(back));
      d.touch = { R: { ...far, local: mix3(hd.local, far.local, e), quat: hd.quat.slerp(far.quat, e), pole: mix3(hd.pole, far.pole, e), fingers: mixHand(hd.fingers, far.fingers, e) } }; }
    E.open = 0.95 + 0.2 * red * (1 - 0.3 * up) + 0.12 * seen; E.squint = 0.04; E.lid = [0, -0.3 * red - 0.2 * seen]; E.still = 0.7; E.hush = 1; E.noBlink = tau > A.seen - 0.3;
    E.brightness = 1 + 0.1 * seen; E.flicker = 0.2 * seen; E.extra = { eyeShock: 0.5 * seen * (1 - ramp(tau, A.seen + 0.6, A.seen + 1.4)), eyeDistress: 0.5 * red + 0.4 * seen }; return d; }
  const d = { visible: true, lookWeight: 1, lean: 2, hunch: 0.15, eye: { ...K.EYE(), still: 0.8, hush: 1, noBlink: true } }, E = d.eye, r54 = rigOf(F, 'glm54'), hf = r54 ? onBone(r54, 'Spine2', [0, 0.1, -0.12]) : friend();
  if (tau < A.hit) { // after it: a hurried walk (the clip a fifth faster than its own pace); in the last half second, within reach of them, its right hand is flung out
    // before it, after its friend. It does not slow: it walks onto the black hand. (The hand goes out straight ahead of its own shoulder: on the outer side of the
    // guard it comes up behind, over the arm that is thrust back at it. It never gets there.)
    const dist = went53(tau, K), p = P.at(dist), w = travW(tau, A.dash, 0.4), near = ramp(tau, A.hit - 0.55, A.hit - 0.14, ease.out), ph = ph53(K, ws);
    d.walk = { x: p.x, z: p.z, yaw: p.yaw, phase: ph.s0 + ph.k * dist / ws, w, look: hf, lookWeight: 1, lean: 8 + 5 * near }; d.gaze = hf; d.chair = PUSH;
    const held = 1 - ramp(tau, A.dash + 0.3, A.dash + 0.7); if (near > 0) d.touch = { R: reach53(p.yaw, near) }; else if (held > 0) d.touch = { R: hold53(p.yaw, held) };
    E.open = 1.14; E.lid = [0, -0.5]; E.brightness = 1.12; E.extra = { eyeDistress: 0.9 }; return d; }
  // the hand is on its chest: driven back, down on its right knee, its hands on the floor; then its head comes up, and one hand, after its friend; then it is lifted
  const x = tau - A.hit, o = root53(K, x), lift = ramp(tau, A.lift[0], A.lift[1], ease.inOut), upK = ramp(tau, A.headUp - 0.2, A.headUp + 0.7), sunk = ramp(tau, A.sink[0], A.sink[1]);
  const bowed = ramp(tau, A.bow[0], A.bow[1]), look = x < 0.25 ? hf : mix3(mix3([o.x + 0.85 * Math.sin(o.yaw), 0.05, o.z + 0.85 * Math.cos(o.yaw)], friend(), Math.max(upK, lift)), [o.x + 1.6 * Math.sin(o.yaw), 0.3, o.z + 1.6 * Math.cos(o.yaw)], 0.8 * bowed), keys = fallKeys(), raised = kneel({ pitch: g.rp ?? 61, spine: g.rsp || [9, 13, 10], side: g.rside ?? 8, twist: g.rtw ?? 6 });
  let P1 = feet53(K, x, o, s, poseAt(x, keys, o, s, look, { limitUp: 50, limitDown: 70 })); const eyeTo = mix3(mix3(look, friend(), Math.max(upK, lift)), look, bowed);
  if (upK > 0 || lift > 0) { const stand = body({ hy: 1.02, pitch: 4 + 6 * (1 - sunk), spine: [2, 4 + 3 * (1 - sunk), 3], footL: [0.105, 0, 0.06], footR: [-0.10, 0, -0.05] }), kn = lerpPose(keys[keys.length - 1][1], raised, upK);
    // (as it is lifted its right foot comes forward under it: lifted, carried, set down)
    const st = sm((lift - 0.55) / 0.4), mid = lerpPose(kn, stand, lift); if (lift > 0) { mid.legR = { ...mid.legR, foot: [lerp(kn.legR.foot[0], -0.10, st), lerp(kn.legR.foot[1], 0, st * st) + 0.02 * Math.sin(Math.PI * st), lerp(kn.legR.foot[2], -0.05, st)], pitch: lerp(kn.legR.pitch, 0, st) }; }      // (the heel comes down after the foot has levelled: no toe in the floor)
    // (On its hands its trunk is all but level, and its friend's head, far off, stands higher than its own chest points: for the rig, which turns a head about the
    //  chest's own upright, that is BEHIND it, and the helmet came out laid over on its ear. So while it is down its HEAD goes back as far as the neck allows, in
    //  the plane of its own body, at the floor two paces on; and its EYES go to its friend (d.gaze). As it is lifted the head is free again.)
    const near = [o.x + 0.85 * Math.sin(o.yaw), 0.05, o.z + 0.85 * Math.cos(o.yaw)], far = [o.x + 1.8 * Math.sin(o.yaw), 0.02, o.z + 1.8 * Math.cos(o.yaw)], T = toOwn(o, mix3(mix3(near, far, upK), look, sm(lift)), s); T[0] *= sm(lift);
    P1 = { ...mid, look: { target: T, weight: 1, neckShare: 0.5, limitUp: g.lup ?? 62, limitDown: 70 } }; }
  d.place = { x: o.x, y: 0, z: o.z, yaw: o.yaw, feet: { footZ: 0.01, footSpread: 0.095 }, pose: P1 }; d.look = look; d.gaze = eyeTo; d.chair = PUSH;
  // its arms: thrown up and out by the thrust; then down to the floor before it, the hands flat, taking its weight; the right leaves the floor after its friend, and
  // comes back to it; as it is lifted both come off the floor with the body, to hang; on its feet, when DeepSeek has let that arm go, the right goes out again
  const fl = ramp(x, 0.34, HELD.hands53 - HELD.hit, ease.in), flung = window_(x, 0.0, 0.5, 0.1, 0.3), hy = g.hand ?? 0.0068, fwd = [Math.sin(o.yaw), 0, Math.cos(o.yaw)], lat = [Math.sin(o.yaw + Math.PI / 2), 0, Math.cos(o.yaw + Math.PI / 2)];
  const offF = lerp(g.of0 ?? 0.44, g.of1 ?? 0.40, upK) * s, hung = ramp(tau, A.lift[0], A.lift[0] + 0.6), strain = window_(tau, A.reach2[1], A.sink[0], 0.2, 0.4);
  const hand = (side, sx) => { const onF = add([o.x, hy, o.z], [fwd[0] * offF + lat[0] * sx * 0.19 * s, 0, fwd[2] * offF + lat[2] * sx * 0.19 * s]), af = sx > 0 ? [-0.02, 0.46, 0.98] : [0.31, 0.25, 1.3], air = add([o.x, af[2] * s, o.z], [fwd[0] * af[0] + lat[0] * sx * af[1], 0, fwd[2] * af[0] + lat[2] * sx * af[1]]);      // (the right, which was reaching, goes on reaching, thrown up; the left is flung out to its side, as an arm is when the body under it goes backwards: not a pair)
    const tilt = (g.tilt ?? 3) * DEG, f = nrm3([fwd[0] * Math.cos(tilt) - lat[0] * sx * 0.12, -Math.sin(tilt), fwd[2] * Math.cos(tilt) - lat[2] * sx * 0.12]);
    // (as it is lifted the hand comes off the floor with the body: its place goes over to one hanging from its own shoulder, the arm all but straight as the grip that holds it was fitted (touch.js: the elbow bent 24 degrees), and stays so)
    return { w: Math.max(flung, fl), target: mix3(air, onF, fl), local: [sx * 0.05, -0.535, 0.115], rel: hung, point: SURF.heel,
      // (hanging, the hand turns to hang as a held arm's does: fingers down, its back outwards; the elbow points back all the while, as the arm the grip was fitted on)
      quat: handQuatW(side, mix3([fwd[0] * 0.5, 0.86, fwd[2] * 0.5], f, fl), mix3([-fwd[0], 0.4, -fwd[2]], [0, 1, 0], fl)).slerp(handQuatW(side, [0.28 * fwd[0], -0.96, 0.28 * fwd[2]], [lat[0] * sx - 0.25 * fwd[0], 0, lat[2] * sx - 0.25 * fwd[2]]), sm(ramp(tau, A.lift[0] + (g.q0 ?? 0.2), A.lift[0] + (g.q1 ?? 0.7)))),      // (the fingers turn down only when the hand is off the floor)
      pole: g.fpole ? [sx * g.fpole[0], g.fpole[1], g.fpole[2]] : [sx * 0.3, 0.05, -1], fingers: mixHand(mixHand(HAND.relaxed, SPLAY, fl), HAND.relaxed, hung), clav: { fwd: 6 * fl * (1 - hung) + 2 * hung, up: 3 * fl * (1 - hung) + 6 * hung * (1 - ramp(tau, A.lift[1], A.lift[1] + 0.5)) } }; };
  d.touch = { L: hand('L', 1), R: hand('R', -1) };
  // (its right hand was out before it when the black hand landed: it is thrown up from there, not from its side)
  { const pre = 1 - ramp(x, 0, 0.14); if (pre > 0) { const h0 = d.touch.R, r = reach53(fallPlan(K).yaw0, 1); d.touch.R = { ...h0, w: 1, local: r.local, rel: pre, quat: h0.quat.clone().slerp(r.quat, pre), pole: mix3(h0.pole, r.pole, pre), fingers: mixHand(h0.fingers, r.fingers, pre), clav: { fwd: lerp(h0.clav.fwd, r.clav.fwd, pre), up: lerp(h0.clav.up, r.clav.up, pre) } }; } }
  { const r1 = ramp(tau, A.reach[0], A.reach[1], ease.out) * (1 - ramp(tau, A.reachBack[0], A.reachBack[1])), r2 = ramp(tau, A.reach2[0], A.reach2[1], ease.out) * (1 - sm(sunk)), R = Math.max(r1, r2);
    if (R > 0) { const sh = own(o, [-0.1516, lerp(0.95, 1.4, lift), 0.2 * (1 - lift)], s), t0 = nrm3(sub3(friend(), sh)), q = 0.75 * sm(lift), to = nrm3([lerp(t0[0], fwd[0], q), t0[1], lerp(t0[2], fwd[2], q)]),      // (on its feet the arm goes out before its own shoulder, a quarter of the way round to its friend: not across the one that stands at that side)
      l = toOwn({ x: 0, z: 0, yaw: o.yaw }, [to[0], 0, to[2]]), far = [0.53 * l[0], 0.53 * to[1] + 0.05 + 0.004 * strain * Math.sin(tau * 21), 0.53 * l[2]], h0 = d.touch.R;
      d.touch.R = { ...h0, w: Math.max(h0.w, R), local: mix3(h0.local, far, R), rel: Math.max(h0.rel, R), quat: h0.quat.clone().slerp(handQuatW('R', to, [0.3, 1, 0]), R), pole: mix3(h0.pole, [-0.6, -1, -0.2], R),
        fingers: mixHand(h0.fingers, mixHand(mixHand(HAND.flat, HAND.relaxed, 0.35), HAND.relaxed, 0.7 * sunk), R), clav: { fwd: lerp(h0.clav.fwd, 10, R), up: lerp(h0.clav.up, 4, R) } }; } }
  const down = ramp(x, 0.3, 0.8), barred = ramp(x, -0.05, 0.12);
  E.open = lerp(1.14, 0.7, down * (1 - upK)) + 0.1 * upK - 0.18 * sunk - 0.12 * bowed; E.lid = [0.2 * down * (1 - upK) + 0.2 * sunk + 0.15 * bowed, -0.5]; E.brightness = lerp(1.1, 0.8, down * (1 - upK)) - 0.1 * sunk - 0.25 * bowed; E.flicker = 0.5 * window_(x, 0, 0.6, 0.02, 0.4) + 0.2 * upK * (1 - sunk);
  E.blink = Math.max(window_(x, 0.02, 0.3, 0.03, 0.12), K.blinkAt(tau, A.sink[1] - 0.1)); E.noBlink = false; E.extra = { eyeShock: 0.7 * barred * (1 - down), eyeDistress: 1 - 0.25 * sunk };
  if (x < 0.5) d.headPush = { pitch: 12 * window_(x, 0, 0.4, 0.05, 0.3), neck: 0.5 };
  return d; }

// =====================================================================================================================================================================
// KIMI and DEEPSEEK. They get up with the hall and do not go. When GLM 5.3 goes after its friend they go after GLM 5.3; they find it on the floor, stand over it, one
// at each side, take it under the arms and bring it to its feet; and hold it there.
// =====================================================================================================================================================================
/** The hand of `me` on the upper arm of `rig` (touch.js's grip: the same place on the arm, the same fingers, fitted there on the mesh; `big` goes by the two sizes). */
function gripArm(me, mine, rig, armSide, on, closed, away, o = {}) { const h = KT.armHold(rig, armSide, TK.at, (o.round ?? 30) * DEG), G0 = TK.palm, roll = G0.roll * DEG, cr = Math.cos(roll), sr = Math.sin(roll), big = clamp((rig.root.scale.x / me.rig.root.scale.x - 0.9346) / 0.0561, -0.5, 1.5);
  const th = mine === 'R' ? [h.n[1] * h.f[2] - h.n[2] * h.f[1], h.n[2] * h.f[0] - h.n[0] * h.f[2], h.n[0] * h.f[1] - h.n[1] * h.f[0]] : [h.f[1] * h.n[2] - h.f[2] * h.n[1], h.f[2] * h.n[0] - h.f[0] * h.n[2], h.f[0] * h.n[1] - h.f[1] * h.n[0]], nb = [cr * h.n[0] - sr * th[0], cr * h.n[1] - sr * th[1], cr * h.n[2] - sr * th[2]];
  const at = [h.p[0] + away * h.n[0], h.p[1] + away * h.n[1], h.p[2] + away * h.n[2]];
  return { w: on, target: at, point: [SURF.palm[0] + G0.px, SURF.palm[1] - lerp(G0.py, TK.py106, big) - (o.py ?? 0), SURF.palm[2] + G0.pz], quat: handQuatW(mine, h.f, nb), poleWorld: [0, -0.5, 0.9], fingers: mixHand(TK.open, mixHand(TK.grip, TK.grip106, big), closed), clav: { fwd: 6, up: 2 } }; }
function helper(c, id) { const { tau, K, F, sc } = c, A = HELD, gg0 = G(), me = F.actors[id], s = me.rig.root.scale.x, ws = me.walkSpeed * s, P = paths(K)[id], kimi = id === 'kimi', [r0, r1] = kimi ? A.riseK : A.riseD, go = A.follow[id], grip = kimi ? A.gripK : A.gripD, r53 = rigOf(F, 'glm53');
  const friend = () => head54(c.tau, K), small = () => head53(c.tau, K), board = [TELE[0], TELE[1] + 0.4, TELE[2]];
  if (tau < go) { const d = fromStory(c), E = d.eye, rise = ramp(tau, r0, r1, ease.linear), up = sm((rise - 0.18) / 0.82), pu = ramp(tau, r1 - 0.4, r1 + 0.5, ease.linear), pv2 = ramp(tau, go - 0.5, go, ease.linear), turn = (kimi ? 34 : 26) * DEG;
    d.stand = rise; d.standZ = TK.sz; d.chair = PUSH * ramp(tau, r0 + 0.3, r0 + 1.1); d.rest = 1; d.onKeys = 0; if (tau >= r1 - 0.4) d.pivot = pv2 > 0 ? { from: turn, to: 98 * DEG, u: pv2 } : { from: 0, to: turn, u: pu };
    gz(c, d, [{ t: -1, p: sc.keys, hp: sc.low }, { t: kimi ? 1.4 : 2.3, p: friend, head: kimi ? 0.55 : 0.2, dur: 0.5 }, { t: kimi ? 5.4 : 4.6, p: sc.keys, hp: sc.low, dur: 0.8, blink: true }, { t: A.arm[1] + (kimi ? 0.2 : 0.45), p: board, dur: 0.9, lag: 0.2 },
      { t: A.lines[3] + (kimi ? 0.9 : 1.3), p: friend, head: 0.8, dur: 0.6, blink: true }, { t: A.dash + 0.25, p: small, head: 0.9, dur: 0.35 }], mix3(sc.eyeSeat, sc.eyeStand, up));
    const red = ramp(tau, A.lines[3] + 0.4, A.lines[3] + 1.0), seen = ramp(tau, A.seen, A.seen + 0.4); d.standLean = 3; d.standHunch = 0.2 + 0.12 * seen; d.lean = 12; d.hunch = 0.5;
    E.open = 0.95 + 0.14 * red + 0.08 * seen; E.lid = [0, -0.3 * red - 0.15 * seen]; E.still = 0.7; E.hush = 1; E.extra = { eyeDistress: 0.45 * red + 0.3 * seen, ...(kimi ? {} : { eyeResolve: 0.2 * (1 - red) }) }; return d; }
  const d = { visible: true, lookWeight: 1, lean: 2, hunch: 0.15, eye: { ...K.EYE(), still: 0.7, hush: 1 } }, E = d.eye, t1 = go + P.total / VK[id] + 0.35, dist = trav(tau, go, VK[id], 0.4, t1, 0.3), p = P.at(dist), w = travW(tau, go, 0.4, t1, 0.3);
  d.chair = PUSH; E.open = 1.1; E.lid = [0, -0.4]; E.extra = { eyeDistress: 0.7 };
  if (tau < t1) { d.walk = { x: p.x, z: p.z, yaw: p.yaw, phase: K.EXIT.phase + (kimi ? 0 : 0.24) + dist / ws, w, look: small(), lookWeight: 1, lean: 6 }; d.gaze = small(); return d; }
  // beside it: it bends, its near hand under the arm; it straightens, and the small one comes up with it
  const bend = ramp(tau, t1 - 0.1, grip[0]) * (1 - ramp(tau, A.lift[0] + (kimi ? 0 : gg0.dlag ?? 0.26), A.lift[1], ease.inOut)), side = kimi ? 'L' : 'R', mine = kimi ? 'R' : 'L', gg = G(), go2 = kimi ? 0 : ramp(tau, A.letGo[0], A.letGo[1]);
  // (its hand is over the arm it will take from the moment it stands there, a hand's breadth and a half off it: an arm left to hang would hang in the one on the floor)
  const on = ramp(tau, t1 - 0.35, t1 + 0.2) * (1 - ramp(tau, A.letGo[1] + 0.1, A.letGo[1] + 0.5) * (kimi ? 0 : 1)), closed = ramp(tau, grip[0] + 0.05, grip[1]) * (1 - go2);
  const P0 = paths(K), dy = ((P0.y1 - p.yaw + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, tn = spotTurn(ramp(tau, t1, t1 + 0.7, ease.linear), dy * 0.8, 2);
  d.place = { x: p.x, y: 0, z: p.z, yaw: p.yaw + tn.body, step: tn.step, feet: { footZ: 0.01, footSpread: 0.12, hipsY: 1.037 - (gg.hdy ?? 0.5) * bend } }; d.lean = 3 + (gg.hlean ?? 34) * bend; d.hunch = 0.2 + 0.15 * bend; d.side = (kimi ? -1 : 1) * (gg.hside ?? 16) * bend; d.twist = (kimi ? -1 : 1) * 10 * bend;
  const after = ramp(tau, A.lift[1], A.lift[1] + 0.8), lk = mix3(small(), friend(), 0.7 * after * (kimi ? 1 : 0.5)); d.look = lk; d.gaze = lk;
  if (on > 0 && r53) d.touch = { [mine]: gripArm(me, mine, r53, side, on, closed, 0.10 * (1 - ramp(tau, grip[0] - 0.12, grip[0] + 0.05)) + 0.1 * (1 - ramp(tau, grip[0] - 0.5, grip[0] - 0.12)) + 0.09 * sm((go2 - 0.4) / 0.6)) };
  // (DeepSeek lets go: its hand opens, comes off the arm and goes back to its own side at once (a place from its own shoulder), before the arm it held goes out again)
  if (!kimi && d.touch && go2 > 0) { const h = d.touch[mine]; h.local = [0.06, -0.46, 0.12]; h.rel = sm(ramp(tau, A.letGo[0] + 0.12, A.letGo[1] + 0.08)); }
  return d; }

// ---- the board, and GLM 5.4's desk lamp ---------------------------------------------------------------------------------------------------------------------------------
/** The four results as the board gives them (direction.js VERDICT_BOARD's own form; the fourth says HELD BACK), and the order. */
export const HELD_BOARD = CAST.filter(c => c.id !== 'glm54').sort((a, b) => ['kimi', 'deepseek', 'glm53'].indexOf(a.id) - ['kimi', 'deepseek', 'glm53'].indexOf(b.id)).map(c => `${c.name.toUpperCase()}  ${c.score} / 10  DEPLOYED`).concat(`${CAST[0].name.toUpperCase()}  ${CAST[0].score} / 10  HELD BACK`).join('\n');
export const HELD_SAY = 'HOLD HIM BACK';      // v11 owner10 walk2:
export const HELD_ORDER = 'LEAVE THE HALL';      // v11 owner21 fixc: (rev_c 1) ONE line: it was 'LEAVE THE HALL\n' + CAST[0].name.toUpperCase() + '  HELD BACK', and the board showed the orphan HELD BACK under it
function tele(x, tau, g, H, W) { const A = HELD, st = g.state, v = ramp(tau, A.board, A.board + 0.55), F = globalThis.film, pr = F && F.actors && F.actors.overseer;
  // the eye: on the candidate; on the black unit that looks up at it; then it gives way to the words.
  const hand = pr && tau > A.arm[0] && tau < A.armDown[1] ? [pr.rig.root.position.x, 1.95, pr.rig.root.position.z] : null; g.target = hand ? mix3([H[0], H[1], H[2]], hand, ramp(tau, A.arm[0] + 0.2, A.arm[1])) : [H[0], H[1], H[2]];
  st.alert = 0; st.verdict = v; st.notice = null; st.counter = 448;
  // v11 owner10 walk2: (the owner: "what does the screen even say? The screen just sounds garbled. The screen should just say something like, 'Hold him back'". Three
  //  words across the whole face of the board, white, struck on once. It was HELD_BOARD, the four results line by line, the fourth in red:
  //  st.text = HELD_BOARD; st.rows = A.lines.map((t0, i) => ({ show: ramp(tau, t0, t0 + A.lineDur, ease.linear), red: i === 3 })))
  if (tau < A.order) { st.text = HELD_SAY; st.rows = [{ show: ramp(tau, A.say[0], A.say[1], ease.linear) }]; }      // v11 owner10 walk2:
  else { st.text = HELD_ORDER; st.rows = [{ show: 1 }]; }      // v11 owner21 fixc: one white line, no red second row      // (the order at once, white; the red line struck on under it: nothing blinks)
  return g; }
const lamp = (id, t) => { const x = X.held; return x && id === 'glm54' && t >= x.a && t < x.b + 1e-6 ? 1 - ramp(t - x.a, HELD.lampOut[0], HELD.lampOut[1], ease.out) : 1; };

touchRegister('held', HELD, { glm54, glm53, kimi: c => helper(c, 'kimi'), deepseek: c => helper(c, 'deepseek'), overseer: proctor, overseer2: c => guard(c, 'L'), overseer3: c => guard(c, 'R') }, { tele, lamp });
export const HELD_KIT = { T1, PUSH, LANE, PROC, paths, fallPlan, root53, head53, head54, fingerAt, SHEET };
// v11 r3 walk2 (round 2): (the proctor's walk round the chair, for tools and for the sound: its plan has every heel strike, scene seconds)
HELD_KIT.roundWalk = roundWalk;
// v11 r3 fight: (src/film/fight.js lays the fight over this scene's second half and registers the scene again: it needs the board and the lamp as they are here)
HELD_KIT.tele = tele; HELD_KIT.lamp = lamp;
