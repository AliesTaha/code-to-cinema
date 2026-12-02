// end5/hold.js (v11 end5): the builder `hold`, ROUND 4 (what round 4 changed is told above the instants; the beat list below is round 2's and 3's). OWNS: HER from H1 (the cut into `seeA`) to H2 (deck clock PLAN.H2.d after his step), and the two units from H1 to the end.
//   Law and choreography: lab/v11/end5/ARCH.md. Shared: ./kit.js, ./plan.js. Measure: node lab/v11/end5/tools/measure.mjs. The story of this file: lab/v11/end5/hold/README.md
//   (round 1 of this file: lab/v11/end5/hold/js/hold_r1.js).
//
// WHAT THE THREE DO ("deck frames" df = 24 x the deck's time: until he steps they are the scene's own frames; after it df = 24 x (STEP + d). Places: deck metres, the lip is
//   z 0, HE is at z 0.085, she heads for -z (yaw PI), her left is -x: the side of ovL. ZH = where she stands held (her pelvis' z: found from PLAN.H2, about 3.98), Z0 = ZH - 0.18):
//   THE GRIP (round 2): each unit stands OUTSIDE her arm, turned in to it, and has that upper arm between two hands that are CLOSED ROUND it (fingers across the limb): its
//            near hand from behind (the palm on the back of her arm, fingers round the inside, thumb round the outside), its outer hand lower, by the elbow (the palm on the
//            front-outer side). Nothing of a unit is ever before her chest or belly. ovR holds higher and stands further behind her than ovL: they are not mirrors.
//   330-381  (not seen) H1 from `run`; each unit takes a small step out to that stance
//   382-387  she tears her right arm DOWN AND BACK out of ovR's two hands: ovR is pulled in, thrown back a half step (its arms flung), and from 392 comes in again after the arm
//   388.5    the drive: rear foot, pelvis, chest, arm. 394.7 THE BLOW: the heel of her right hand in ovL's visor, from below; the hand is on the glass ONE frame and a half and
//            goes on through and past; the head snaps back (a frame), then the trunk, then ITS right foot a long step back; its front hand is flung off; ITS NEAR HAND NEVER LETS GO
//            of her left arm (held out at her side, never across her), and that arm stops her. Her head follows her hand and comes back to HIM over six frames
//   404, 406.5 ovR has her right arm again (from behind and outside it), 408 ovL's second hand
//   410-433  `lift` (nobody is lifted): she drives for HIM, low: two heaves (412.5-417: 0.17 m gained; 421-426: 0.16 m), each hauled back 0.06 m; a foot re-set after each; the
//            two lean back against her, their arms give and take up, and each drags a foot forward after each heave
//   434-470  (not seen) they haul her back up the gangway to ZH: six steps each
//   474-502  `held`: two more surges, smaller (477, 487), each taken up; 484 she sees him look; 496-502 she stops and stands, leaning on their hands; 499 ovR looks to him, 503 ovL
//   607-631  `no`: she understands; 618-622 ONE surge with her whole weight; held
//   d 0.06   HIS FOOT GOES BACK: her head, then her chest go after him; d 0.12-0.36 she LUNGES (0.20 m, a step), both units are hauled a step and haul her back 0.10 m;
//            d 0.68-0.92 she heaves again (a step) as he tips; d 0.95 the two SEE HIM GO (eyes, heads, chests) and their hands slacken
//   d 1.20   she lets her weight DROP (0.17 m in 0.24 s: no faster than a body falls): her arms are torn down out of the two outer hands (d 1.27)
//   d 1.40   she turns left: her right arm tears forward out of ovR's near hand (d 1.48): ovR staggers back a half step
//   d 1.46   she drives against ovL's one hand, turning right: ovL is dragged off its balance; d 1.68 her left arm tears out behind her and SHE IS AWAY: 0.9 m/s at that instant,
//            2.0 m/s three frames later, 3.0 m/s (PLAN.H2.v) at take-off; three footfalls; her arms drive
//   d 1.72   ovR LUNGES after her: one long step, its right hand closing on air a hand's breadth behind her shoulder (d 1.90); it stumbles on and RUNS after her, four strides,
//            and pulls up short two metres from the lip as she dives. ovL goes down on a long step, catches itself, follows three steps and stops. Both look down after him.
// HOW: footfalls first (kit.makePlants: a bearing foot is one point), the pelvis' path over them (monotone curves through keys), the trunk, then the arms; the held body first,
//   then the holders' trunks (a unit's pelvis is HERS plus an offset while it holds her: it gives and takes up with her), then their hands on the pins.
// bind(ctx) -> { pose(st), lens(name, tau, cam, H), contacts, flights, footfalls(), diag }
import * as THREE from 'three';
import { HAND, mixHand } from '/assets/characters/pose.js';
import { STEP } from '../endplan.js';
import { EYE, OVEYE } from '../endkit.js';

const PI = Math.PI, DEG = PI / 180, V = () => new THREE.Vector3(), YA = new THREE.Vector3(0, 1, 0), FPS = 24;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, sm5 = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const Dd = d => (STEP + d) * FPS, fr = n => n / FPS, dd = d => STEP + d;      // deck frames of a deck-clock instant; seconds of a frame; seconds of a deck-clock instant
/** A monotone curve through keys [[deck frame, value], ...] (Fritsch-Carlson): it does not stop at a key unless the value stops there, and it never overshoots. */
function curve(keys) { const n = keys.length, X = keys.map(k => k[0]), Yv = keys.map(k => k[1]), h = [], dl = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h.push(X[i + 1] - X[i]); if (h[i] <= 0) throw new Error('hold.js curve: keys out of order at ' + X[i + 1]); dl.push((Yv[i + 1] - Yv[i]) / h[i]); }
  for (let i = 1; i < n - 1; i++) if (dl[i - 1] * dl[i] > 0) { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / dl[i - 1] + w2 / dl[i]); }
  return x => { if (x <= X[0]) return Yv[0]; if (x >= X[n - 1]) return Yv[n - 1]; let i = 0; while (x > X[i + 1]) i++; const t = (x - X[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * Yv[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * Yv[i + 1] + (t3 - t2) * h[i] * m[i + 1]; }; }
/** What a body does when it is hit: nothing before, a peak of 1 at `rise` frames after, gone (and a little the other way) by about 5 x rise. */
const knock = (x, rise) => (x <= 0 ? 0 : (x / rise) * Math.exp(1 - x / rise) * (1 - 0.25 * sm((x - 2 * rise) / (3 * rise))));
const GRIP = { Thumb: [4, -30, 6, 6, 4], Index: [4, 10, 8, 2], Middle: [5, 11, 9, 0], Ring: [5, 11, 9, -2], Pinky: [4, 10, 8, -4] }, GRIP2 = { Thumb: [4, -30, 6, 6, 4], Index: [-2, 5, 4, 2], Middle: [-1, 6, 5, 0], Ring: [-1, 6, 5, -2], Pinky: [-2, 5, 4, -4] }, SLACK = GRIP2, OPEN = { ...mixHand(HAND.relaxed, HAND.flat, 0.55), Thumb: [4, -24, 6, 6, 4] }, TENSE = mixHand(HAND.relaxed, HAND.fist, 0.8), LOOSE = mixHand(HAND.relaxed, HAND.fist, 0.15);
const HEEL = mixHand(HAND.relaxed, HAND.fist, 0.95);      /* round 4: the palm bent back, the fingers FOLDED tight on themselves (they stood up spread on the glass: a slap) */      // the heel of the hand: the palm open and bent back, the fingers folded at their middle joints
const mixH = (a, b, u) => (u <= 0 ? a : u >= 1 ? b : mixHand(a, b, u));
import { PLAN } from './plan.js';
import * as PINNED from './pin.js';      // v11 owner10 endpin: the pin (pin.js) replaces this file's acting; globalThis.__ENDPIN_OFF = 1: this file's own
// round 2: A HAND CLOSED ROUND HER ARM: [mcp, pip, dip, spread] of each finger; k = how hard (degrees more in the middle joints; minus = slack)
const TH = globalThis.__HOLD_THUMB || [-30, 60, 20, 20, 25], wrapH = k => ({ Thumb: [TH[0], TH[1], TH[2], TH[3] + k, TH[4] + k], Index: [16 + 0.3 * k, 38 + k, 24 + k, 3], Middle: [20 + 0.3 * k, 42 + k, 28 + k, 0], Ring: [22 + 0.3 * k, 44 + k, 28 + k, -2], Pinky: [20 + 0.3 * k, 42 + k, 26 + k, -5] });
const EASY = mixHand(HAND.relaxed, HAND.flat, 0.25);

// ---- the instants (deck frames), and her run to H2 ---------------------------------------------------------------------------------------------------------------
// ROUND 4 (lab/v11/end5/BRIEF.md "ROUND 4", items 1 to 4; round 3 of this file: lab/v11/end5/hold/js/hold_r3.js). What changed in the action:
//   THE TWO STAND AT HER SIDES (0.66 m out from her pelvis' line, 0.08 to 0.25 m behind it, never behind her pelvis), turned three quarters in to her, BOTH hands of each closed
//   round her upper arm one above the other (palm on the back of the arm, fingers round its inside: a rope), trunks leaning AWAY from her (outwards and back up the gangway).
//   strike: the wrench is the wind-up (elbow back and low, weight on the rear foot, hips turned away: ovL is drawn forward by her turn), then rear foot, hips, shoulder, arm in
//   four frames; the heel of the hand on the glass; the arm comes BACK (never round a neck); ovL keeps BOTH hands on her arm, is knocked outwards a step and hangs on it.
//   held: one slow loaded pull that builds to 497 (a foot slips, a step, both units dragged half a step), fails, and stays under tension. step: from the first lamp she strains
//   with rising force; as the plate tips ONE lunge (a long driving step, her right arm and head thrust at him): both units dragged a full step, and she hangs at full stretch.
//   free: a twist (right shoulder dropped and through: the right arm slips out, ovR falls BACK a step and another), then the long low drive: the left arm tears out of ovL's two
//   hands, ovL goes back on to a catching step; she is away on four footfalls, each longer; the two turn and come after her two metres behind.
const H2 = globalThis.__ENDPIN_OFF ? PLAN.H2 : { d: 2.42, her: { foot: 'R', at: [0.14, 1.78, PI], hips: [0.09, 1.96], v: 3.0, yaw: PI } } /* v11 owner10 endpin: PLAN.H2 is the release now (d 1.06, prone); this file's old keys keep the old hand-over so that the module still loads */, H2d = H2.d, H2Z = H2.her.hips[1], H2X = H2.her.hips[0], AIR = 0.09;
const RUN = { d0: 1.34, dT: 1.56, vT: 1.1, dK: 1.72, vK: 2.1, dto: H2d - AIR, v: H2.her.v };      // she drives against ovL's hands from d0 (0 to vT), is torn free at dT, is at vK at dK, in the air at dto at PLAN's speed
/** How far her pelvis has gone since d0 (deck clock d). */
const sRun = d => { const R = RUN; if (d <= R.d0) return 0; const u = clamp((d - R.d0) / (R.dT - R.d0)), seg = (x, D, v0, v1) => { x = Math.min(x, D); return v0 * x + (v1 - v0) * x * x / (2 * D); };
  let s = R.vT * (R.dT - R.d0) * (u * u * u - u * u * u * u / 2); if (d <= R.dT) return s; s += seg(d - R.dT, R.dK - R.dT, R.vT, R.vK); if (d <= R.dK) return s;
  s += seg(d - R.dK, R.dto - R.dK, R.vK, R.v); return d <= R.dto ? s : s + R.v * (d - R.dto); };
// WHERE SHE STANDS follows from where PLAN.H2 wants her at what speed: Z0 = where she is when she breaks out (after her lunge); ZS = where she stands held from `held`'s end to the
//   lamps (0.44 m further up: the creep under the lamps and the lunge); ZH = where they haul her to before `held` (her one pull in `held` gains 0.10 m).
const Z0 = H2Z + sRun(H2d), ZS = Z0 + 0.22 /* v11 owner10 end6 */ /* (was 0.69: no creep under the lamps, a lunge that nets 0.22) r4p2: 0.17 m under the lamps and a lunge of 0.52 m (it was 0.44: a lunge of 0.30 m did not read in the wide) */, ZH = ZS + 0.07 /* v11 owner10 end6 */ /* (was 0.34: `held` is ONE short surge that fails) r4p2: `held` is one drive that wins 0.34 m in three unequal steps (it was 0.10) */, zRun = d => Z0 - sRun(d), ZEL = H2Z + 0.09, ZER = H2Z - 0.03; RUN.z0 = Z0; RUN.zh = ZH; RUN.zs = ZS;      // (ZEL, ZER: where the two pull up behind her at the end: as round 3 had them)
const T = { h1: 330, wrench: 384, wind: 388.5, drive: 390.5, blow: 394.7, off: 396.2, retake: 403.5, retakeF: 406.5, lamp: Dd(-1.05), sees: 484, still: 506, knows: 607, surge: 618,
  tip: Dd(0), see: Dd(0.02), look: Dd(0.95), slack: Dd(1.0), drop: Dd(1.10), tearR: Dd(1.32), go: Dd(RUN.d0), tearL: Dd(RUN.dT), air: Dd(RUN.dto), h2: Dd(H2d) };

// ---- footfalls: a list of stances for each foot, written as steps (seconds: fr(frame) or dd(deck clock)) -----------------------------------------------------------
const stances = init => { const F = { L: [{ t0: -1e9, t1: 1e9, ...init.L }], R: [{ t0: -1e9, t1: 1e9, ...init.R }] };
  /** the foot k leaves the deck at tUp and stands again from tDown at `to` (what `to` does not say stays as it was) */
  F.step = (k, tUp, tDown, to = {}) => { const a = F[k], last = a[a.length - 1]; if (tUp < last.t0 || tDown <= tUp) throw new Error('hold.js: a step out of order: ' + k + ' ' + (tUp * FPS).toFixed(1)); last.t1 = tUp; a.push({ t0: tDown, t1: 1e9, x: last.x, z: last.z, yaw: last.yaw, ...to }); return F; };
  /** both feet walk to `end` { L: {x, z, yaw}, R: {...} }: n steps each between ta and tb, the foot `first` first */
  F.walk = (first, ta, tb, end, n) => { const ks = first === 'L' ? ['L', 'R'] : ['R', 'L'], D = (tb - ta) / (2 * n), from = { L: { ...F.L[F.L.length - 1] }, R: { ...F.R[F.R.length - 1] } };
    for (let i = 0; i < 2 * n; i++) { const k = ks[i % 2], u = (Math.floor(i / 2) + 1) / n, a = from[k], b = end[k]; F.step(k, ta + i * D, ta + (i + 0.8) * D, { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), yaw: lerp(a.yaw, b.yaw, u) }); } return F; };
  /** round 4: strides under a pelvis that goes along zOf(deck frame): from deck clock d0 to d1, one footfall every Tp seconds, each `ahead(d)` metres before the pelvis as it lands */
  F.run = (first, d0, d1, Tp, zOf, x, ahead) => { const ks = first === 'L' ? ['L', 'R'] : ['R', 'L']; let i = 0; for (let d = d0; d < d1 - 1e-9; d += Tp, i++) { const k = ks[i % 2], dn = d + 0.74 * Tp; F.step(k, dd(d), dd(dn), { x: x[k], z: zOf(Dd(dn)) - ahead(dn), yaw: PI }); } return F; };
  return F; };
const runTo = (d, x, ahead, o) => ({ x, z: zRun(d) - ahead, yaw: PI, on: 0.04, onDeg: 8, off: 0.1, offDeg: 36, swing: 3, ...o });      // a footfall of her run: `ahead` of her pelvis as it lands

// ---- HER: footfalls, and the body over them -------------------------------------------------------------------------------------------------------------------
const HER_FEET = stances({ L: { x: -0.11, z: 2.50, yaw: PI, off: 0.4, offDeg: 30 }, R: { x: 0.12, z: 3.05, yaw: PI + 0.1, off: 0.22, offDeg: 44 } })      // H1's own: left foot forward
  .step('R', fr(395.2), fr(400.2), { x: 0.15, z: 2.66, yaw: PI + 0.25, off: 0.3, offDeg: 32, lift: 0.06 })      // round 4: the rear foot DRIVES the blow (it bears to 395.2) and comes up half a step to catch her
  .step('L', fr(418.4), fr(421.6), { x: -0.11, z: 2.04, off: 0.3, offDeg: 30, lift: 0.05 })                      // after the first heave the front foot goes on, long and low: the RIGHT trails and drives the second heave, long behind her
  .walk('L', fr(436), fr(470), { L: { x: -0.11, z: ZH + 0.30, yaw: PI }, R: { x: 0.12, z: ZH - 0.02, yaw: PI } }, 7)      // hauled back (not in the film); she stands RIGHT foot forward
  .step('L', fr(480.4), fr(483.2), { z: ZH + 0.21, lift: 0.02 }) /* v11 owner10 end6 */ // the driving foot slips once and is set again: her only step in `held`
  //      /* r4p2 `held`: ONE DRIVE for the whole set-up: the rear foot slips and is set again, the front foot wins a step, twice, unequal; the last lands three frames before the cut */
  .step('L', fr(536), fr(541), { z: ZS + 0.24 })                                                               // (not seen) the rear foot comes up under her
  // /* v11 owner10 end6 */ no step under the lamps: .step('L', dd(-0.76), dd(-0.67), { z: ZS + 0.31, lift: 0.025 })                                              // round 4, the lamps: she strains, the driving foot slips
  // .step('R', dd(-0.36), dd(-0.21), { z: ZS - 0.22, lift: 0.05 })                                               // a short step won
  .step('L', dd(0.06), dd(0.30), { z: ZS - 0.31, lift: 0.07 }) /* v11 owner10 end6 */ /* one stride, half as long; then she is jerked back */      /* r4p2: a full stride: the pelvis goes 0.52 m and ends OVER this foot, the rear leg long behind (she hung back over a short step, seat out) */                                                 // THE PLATE TIPS: her one lunge: the rear leg comes through long
  .step('R', dd(1.36), dd(1.56), runTo(1.56, 0.12, 0.22, { lift: 0.10, kick: 36 }))                           // AWAY: the rear foot comes through as her left arm tears out; four footfalls and a take-off
  .step('L', dd(1.60), dd(1.80), runTo(1.80, -0.06, 0.20, { lift: 0.12, kick: 42 }))
  .step('R', dd(1.84), dd(2.06), runTo(2.06, 0.13, 0.20, { lift: 0.14, kick: 46 }))
  .step('L', dd(2.10), dd(2.24), runTo(2.24, -0.04, 0.14, { lift: 0.14, kick: 50 }))
  .step('R', dd(2.26), dd(H2d), { x: H2.her.at[0], z: H2.her.at[1], yaw: PI, on: 0.04, onDeg: 8, lift: 0.3, kick: 62, swing: 3 })      // H2
  .step('L', dd(RUN.dto), dd(H2d + 0.235), { x: 0.02, z: H2.her.at[1] - 0.61, yaw: PI, on: 0.04, onDeg: 8, lift: 0.26, kick: 62, swing: 3 });      // (`reach`'s: where the swing is going)
for (const k of ['L', 'R']) for (const st of HER_FEET[k]) if (st.swing !== 3) { st.kick ??= 10; st.lift ??= 0.075; }
const HK = {      // her pelvis and trunk: [deck frame, value]
  x: curve([[330, 0], [380, 0], [388, 0.05], [394.7, -0.03], [398, -0.05], [406, -0.02], [412, 0], [T.drop, 0], [Dd(1.26), -0.03], [Dd(1.44), 0.03], [T.tearL, 0.0], [T.h2, H2X]]),
  z: curve([[330, 2.75], [381, 2.75], [384, 2.78], [388.5, 2.87], [390.5, 2.86], [393, 2.72], [394.7, 2.64], [397.5, 2.57], [404, 2.56], [410, 2.55], [412, 2.54], [418, 2.34], [421.5, 2.41], [428, 2.12], [433, 2.20], [436, 2.22], [440, 2.22 + 0.11 * (ZH - 2.22)], [466, ZH - 0.11 * (ZH - 2.22)],
    [470, ZH], [474, ZH - 0.005], [476.5, ZH + 0.015], [480, ZH - 0.06], [484, ZH - 0.14], [486, ZH - 0.15], [489, ZH - 0.09], [493, ZH - 0.07], [533, ZS] /* v11 owner10 end6 */, [612, ZS], [617, ZS + 0.03], [622.5, ZS - 0.16], [631, ZS - 0.02], [640, ZS],
    [T.lamp, ZS], [Dd(-0.80), ZS - 0.02], [Dd(-0.36), ZS - 0.04], [Dd(0.0), ZS - 0.04], [Dd(0.05), ZS - 0.05], [Dd(0.30), ZS - 0.32], [Dd(0.36), ZS - 0.33], [Dd(0.50), ZS - 0.23], [Dd(0.80), ZS - 0.22], [Dd(1.0), Z0] /* v11 owner10 end6 */, [T.go, Z0]]),
  yaw: curve([[330, 0], [381, 0], [387.5, -0.38], [390, -0.38], [393, 0.20], [394.7, 0.48], [397, 0.54], [401, 0.34], [404.5, 0.16], [409, 0.03], [413, 0], [T.drop, 0], [Dd(1.26), 0.30], [Dd(1.36), 0.26], [Dd(1.58), -0.20], [Dd(1.74), -0.05], [Dd(1.90), 0]]),      // + = to her left
  tw: curve([[330, 0], [381, 0], [387.5, -30], [390.4, -32], [393.4, 10], [394.7, 32], [397, 40], [403, 28], [409, 12], [414, 0], [T.drop, 0], [Dd(1.24), 30], [Dd(1.34), 22], [Dd(1.60), -24], [Dd(1.80), 9], [Dd(2.06), -9], [Dd(2.24), 8], [T.h2, -7]]),      // the chest against the pelvis, degrees
  lean: curve([[330, 16], [381, 16], [385, 10], [388.5, 6], [391, 8], [394.7, 18], [398, 20], [406, 16], [410, 34], [412, 44], [418, 54], [421.5, 48], [428, 58], [433, 52], [436, 52], [470, 32], [474, 33], [476.5, 28], [481, 50], [485, 58], [489, 44], [494, 38], [536, 34], [604, 31], [609, 17], [614, 11], [617, 14],
    [622.5, 53], [631, 34], [640, 31], [T.lamp, 32], [Dd(-0.80), 40], [Dd(-0.62), 37], [Dd(-0.36), 45], [Dd(-0.20), 42], [Dd(0.0), 48], [Dd(0.06), 46], [Dd(0.30), 60], [Dd(0.50), 44], [Dd(0.82), 50], [Dd(1.0), 52], [T.drop, 50], [Dd(1.24), 50], [Dd(1.36), 60], [Dd(1.56), 66], [Dd(1.80), 64], [Dd(2.06), 56], [Dd(2.24), 44], [T.air, 22], [T.h2, 10.6]]),
  drop: curve([[330, 0.03], [381, 0.03], [384, 0.06], [388.5, 0.10], [391, 0.09], [394.7, 0.03], [400, 0.05], [410, 0.08], [412.5, 0.12], [417, 0.11], [421, 0.13], [427, 0.12], [433, 0.13], [470, 0.07], [476.5, 0.10], [481, 0.09], [485, 0.07], [490, 0.08], [512, 0.05], [612, 0.05], [617, 0.08], [622.5, 0.10], [631, 0.05],
    [T.lamp, 0.05], [Dd(-0.80), 0.08], [Dd(-0.62), 0.07], [Dd(-0.36), 0.10], [Dd(0.0), 0.11], [Dd(0.28), 0.13], [Dd(0.52), 0.11], [Dd(1.0), 0.10], [T.drop, 0.10], [Dd(1.24), 0.14], [Dd(1.36), 0.13], [Dd(1.56), 0.11], [Dd(1.80), 0.10], [Dd(2.2), 0.08], [T.air, 0.05], [T.h2, 0.06]]),
  roll: curve([[330, 0], [383, 0], [388.5, -5], [394.7, 6], [399, 3], [408, 0], [T.drop, 0], [Dd(1.24), -16], [Dd(1.36), -10], [Dd(1.54), 10], [Dd(1.74), 0]]),      // + = to her left (round 4: the right shoulder DROPS and goes through as she twists out)
  // her left arm (held): the upper arm forward of hanging (degrees; minus = behind her), out from her side, the elbow's bend
  aLf: curve([[330, -30], [382, -30], [388.5, -12], [394.7, -34], [399, -26], [406, -28], [412.5, -40], [417, -52], [421, -44], [427, -56], [433, -48], [470, -34], [476.5, -28], [481, -38], [485, -44], [489, -38], [494, -36], [536, -34], [612, -30], [617, -24], [622.5, -50], [631, -32], [640, -30],
    [T.lamp, -30], [Dd(-0.80), -40], [Dd(-0.62), -36], [Dd(-0.36), -46], [Dd(-0.2), -42], [Dd(0), -50], [Dd(0.40), -62], [Dd(0.60), -54], [Dd(0.82), -58], [T.drop, -50], [Dd(1.30), -44], [Dd(1.50), -62], [Dd(1.80), -42], [Dd(2.06), 40], [Dd(2.24), -38], [T.h2, 36]]),
  aLo: curve([[330, 16], [382, 22], [388.5, 30], [394.7, 28], [399, 26], [407, 32], [412.5, 38], [436, 38], [466, 8], [526, 8], [545, 38], [T.drop, 38], [Dd(1.50), 40], [Dd(1.80), 8], [T.h2, 8]]),
  aLb: curve([[330, 60], [384, 66], [388.5, 84], [394.7, 108], [399, 108], [407, 70], [412.5, 48], [417, 62], [421, 50], [427, 66], [433, 54], [470, 42], [476.5, 50], [485, 36], [489, 50], [494, 46], [536, 42], [614, 40], [622.5, 62], [632, 42], [T.lamp, 42], [Dd(-0.80), 52], [Dd(-0.62), 48], [Dd(-0.36), 58], [Dd(0), 62], [Dd(0.40), 72], [Dd(0.60), 60], [Dd(0.82), 66], [T.drop, 56], [Dd(1.50), 30], [Dd(1.80), 84], [Dd(2.06), 78], [Dd(2.24), 88], [T.h2, 84]]),
  // her right arm
  aRf: curve([[330, -30], [381.5, -30], [384, -26], [387, -50], [390.6, -54], [396.5, 14], [399, -4], [403, -18], [406, -26], [410, -30], [412.5, -40], [417, -52], [421, -44], [427, -56], [433, -48], [470, -34], [476.5, -28], [481, -38], [485, -44], [489, -38], [494, -36], [536, -34], [612, -30], [617, -24], [622.5, -50], [631, -32], [640, -30],
    [T.lamp, -24], [Dd(-0.80), -28], [Dd(-0.62), -26], [Dd(-0.36), -32], [Dd(-0.2), -30], [Dd(0), -34], [Dd(0.40), -38], [Dd(0.82), -36], [T.drop, -34], [Dd(1.22), -30], [Dd(1.36), 34], [Dd(1.56), -36], [Dd(1.80), 40], [Dd(2.06), -40], [Dd(2.24), 36], [T.h2, -34]]),
  aRo: curve([[330, 16], [379, 16], [382, 14], [387, 10], [390.6, 10], [397, -4], [402, 10], [406, 30], [412.5, 38], [436, 38], [466, 14], [526, 14], [545, 38], [T.drop, 38], [Dd(1.28), 32], [Dd(1.42), 7], [Dd(1.84), 10], [T.h2, 8]]),
  aRb: curve([[330, 60], [379, 60], [382, 74], [387, 96], [390.6, 100], [396.5, 84], [400, 100], [404, 88], [409, 62], [412.5, 48], [417, 62], [421, 50], [427, 66], [433, 54], [470, 42], [476.5, 50], [485, 36], [489, 50], [494, 46], [536, 42], [614, 40], [622.5, 62], [632, 42], [T.lamp, 42], [Dd(-0.80), 52], [Dd(-0.62), 48], [Dd(-0.36), 58], [Dd(0), 62], [Dd(0.40), 72], [Dd(0.60), 60], [Dd(0.82), 66], [T.drop, 56], [Dd(1.36), 90], [Dd(1.56), 84], [Dd(1.80), 80], [Dd(2.06), 86], [Dd(2.24), 78], [T.h2, 70]]),
};

// ---- the two units -------------------------------------------------------------------------------------------------------------------------------------------
// round 4: EACH STANDS AT HER SIDE. OL, OR = how far behind her pelvis its pelvis is at rest (it lags more while she heaves: its arms go long). ovL's LEFT foot and ovR's RIGHT foot
//   are the ones towards the lip (the braced ones); the other foot is behind it, up the gangway. The pelvis after she is gone (LC, RC): thrown BACK by the tear, then after her.
const OL = 0.08, OR = 0.07, ORA = -0.14 /* r4p2: where ovR's pelvis is against hers from the lamps to the break-out: half a step AHEAD */, ORG = -0.10;
const LC = curve([[T.go, Z0 + OL + 0.08], [Dd(1.46), Z0 + 0.08], [T.tearL, Z0 - 0.06], [Dd(1.66), Z0 - 0.05], [Dd(1.84), Z0 + 0.16], [Dd(2.02), Z0 + 0.36], [Dd(2.18), Z0 + 0.40], [Dd(2.40), Z0 + 0.12], [Dd(2.66), ZEL + 1.80], [Dd(3.0), ZEL + 1.14], [Dd(3.375), ZEL + 0.41], [Dd(3.57), ZEL + 0.11], [Dd(3.75), ZEL], [Dd(4.1), ZEL - 0.11]]);
const RC = curve([[T.go, Z0 + ORG], [Dd(1.56), Z0 + 0.22], [Dd(1.78), Z0 + 0.46], [Dd(1.95), Z0 + 0.58], [Dd(2.10), Z0 + 0.52], [Dd(2.34), Z0 + 0.20], [Dd(2.6), ZER + 1.90], [Dd(2.975), ZER + 1.17], [Dd(3.35), ZER + 0.44], [Dd(3.55), ZER + 0.12], [Dd(3.75), ZER], [Dd(3.85), ZER]]);      /* (they come after her at a jog, under 2 m/s: a unit has no flight phase here, and a faster pelvis over planted feet dipped 12 to 17 cm in single frames) */
const brakeA = (d0, d1) => d => 0.10 + 0.12 * sm((d - d0) / 0.25) * (1 - sm((d - d1) / 0.25));      // (a foot lands further before the pelvis while it brakes)
const OVL_FEET = stances({ L: { x: -0.32, z: 2.66, yaw: PI - 0.4 }, R: { x: -0.68, z: 3.14, yaw: PI - 0.7 } })
  .step('L', fr(338), fr(343.5), { x: -0.70, z: 2.56, yaw: PI - 0.75 }).step('R', fr(348), fr(353), { x: -0.62, z: 3.10, yaw: PI - 1.15 })      // (not seen) out to her side, turned in to her arm
  .step('L', fr(385.5), fr(389), { x: -0.70, z: 2.42, lift: 0.04 })                                        // drawn forward by her turn (her left side comes round as she coils)
  .step('R', fr(396), fr(400.5), { x: -0.76, z: 3.04, lift: 0.05 })                                        // THE BLOW: knocked outwards: the step that catches it (the rail is at -1.03)
  .step('L', fr(402), fr(405.5), { x: -0.74, z: 2.38 }).step('R', fr(406.5), fr(410), { x: -0.64, z: 2.90 })
  .step('L', fr(412.4), fr(415), { x: -0.72, z: 2.14 }).step('R', fr(415.2), fr(417.8), { x: -0.62, z: 2.60 })   // dragged by each heave: the braced foot goes on first, the other is set again behind it
  .step('L', fr(422), fr(424.6), { x: -0.72, z: 1.90 }).step('R', fr(424.8), fr(427.4), { x: -0.62, z: 2.34 })
  .walk('L', fr(435), fr(469), { L: { x: -0.70, z: ZS - 0.30, yaw: PI - 0.75 }, R: { x: -0.62, z: ZS + 0.36, yaw: PI - 1.15 } }, 7) /* v11 owner10 end6 */ /* braced where it will stand through `held`: no steps there */
  //      /* r4p2 `held`: her drive drags it in three unequal gives (it stood through 48 frames and took one step) */
  //      /* the lamps: she gains ground, it sets its rear foot again */
  .step('L', dd(0.12), dd(0.27), { z: ZS - 0.43 }).step('R', dd(0.29), dd(0.44), { z: ZS + 0.11 })      /* her lunge as the plate tips: dragged a full step (0.60 and 0.52 m) */
  .step('R', dd(1.64), dd(1.82), { x: -0.70, z: Z0 + 0.62, yaw: PI - 0.9, lift: 0.06 })                    // her arm is out of its hands: it goes BACK on to a catching step
  .step('L', dd(1.84), dd(2.02), { x: -0.74, z: Z0 + 0.28, yaw: PI - 0.4 })
  .run('R', 2.06, 3.62, 0.2, LC, { L: -0.70, R: -0.50 }, brakeA(3.3, 3.55))                                // and after her, at a jog: two metres behind
  .step('L', dd(3.78), dd(4.06), { x: -0.68, z: ZEL - 0.21, yaw: PI + 0.05 });      // (seen in slow motion in `below`: it comes a step nearer to where she lies, looking down at her)
const OVR_FEET = stances({ R: { x: 0.32, z: 2.60, yaw: PI + 0.4 }, L: { x: 0.68, z: 3.08, yaw: PI + 0.7 } })
  .step('R', fr(336), fr(341.5), { x: 0.70, z: 2.62, yaw: PI + 0.75 }).step('L', fr(346), fr(351), { x: 0.62, z: 3.14, yaw: PI + 1.15 })      // (not seen) out to her side
  .step('L', fr(386), fr(389.5), { x: 0.80, z: 3.40, lift: 0.05 })                                         // thrown back by the arm that tears out
  .step('L', fr(397.5), fr(401.5), { x: 0.62, z: 2.88 })                                                   // and in again after it (its braced foot never left the deck)
  .step('R', fr(412), fr(414.6), { x: 0.72, z: 2.20 }).step('L', fr(414.8), fr(417.4), { x: 0.62, z: 2.58 })      // dragged by each heave: two quick steps
  .step('R', fr(421.6), fr(424.2), { x: 0.72, z: 1.92 }).step('L', fr(424.4), fr(427), { x: 0.62, z: 2.30 })
  .walk('R', fr(435.5), fr(469.5), { R: { x: 0.70, z: ZS - 0.28, yaw: PI + 0.75 }, L: { x: 0.62, z: ZS + 0.42, yaw: PI + 1.15 } }, 7)
  //      /* r4p2 `held`: three unequal gives, not in step with ovL */
  .step('L', fr(538), fr(542), { z: ZS + 0.10 }).step('R', fr(544), fr(548), { z: ZS - 0.36 })      /* r4p2 (not seen): it sets itself HALF A STEP AHEAD of her pelvis, its braced foot well before her: in `step`'s wide (a lens from her front quarter) it stood in her seat's line */
  .step('R', dd(0.13), dd(0.28), { z: ZS - 0.58 }).step('L', dd(0.30), dd(0.45), { z: ZS - 0.11 })
  .step('L', dd(1.36), dd(1.54), { x: 0.74, z: Z0 + 0.56, yaw: PI + 0.9, lift: 0.05 })      /* her arm slips out of its hands: it falls BACK a step, and another */
  .step('R', dd(1.56), dd(1.74), { x: 0.82, z: Z0 + 0.30, yaw: PI + 0.5 })
  .run('L', 2.0, 3.6, 0.2, RC, { L: 0.40, R: 0.60 }, brakeA(3.28, 3.53));
for (const F of [OVL_FEET, OVR_FEET]) for (const k of ['L', 'R']) for (const st of F[k]) { st.kick ??= 10; st.lift = Math.max(st.lift ?? 0, 0.10); }
/** A unit's pelvis along the gangway: its own path until 410 (A), then HERS plus an offset while it holds her (it gives and takes up with her), then its own again from the instant she drives (C). */
const seg3 = (A, offKeys, C) => { const o410 = A(410) - HK.z(410), OFF = curve([[410, o410], ...offKeys]); return f => (f <= 410 ? A(f) : f <= T.go ? HK.z(f) + OFF(f) : C(f)); };
const LK = {      // ovL
  x: curve([[330, -0.52], [338, -0.52], [356, -0.66], [384, -0.66], [389, -0.70], [394.7, -0.70], [399, -0.70], [404, -0.70], [410, -0.67], [436, -0.67], [470, -0.66], [T.tearL, -0.66], [Dd(1.80), -0.70], [Dd(2.16), -0.66], [Dd(2.6), -0.60], [Dd(3.5), -0.61]]),
  z: seg3(curve([[330, 2.93], [338, 2.93], [356, 2.83], [384, 2.83], [389, 2.70], [394.7, 2.68], [399, 2.67], [404, 2.66], [410, 2.63]]),
    [[470, OL], [477, OL], [485, OL + 0.09], [489, OL + 0.04], [494, OL + 0.02], [533, OL], [T.lamp, OL], [Dd(0.05), OL + 0.03], [Dd(0.33), OL + 0.16], [Dd(0.64), OL + 0.06], [T.go, OL + 0.08]], LC),      /* r4p2: it LAGS as she drives (its arms go long) and comes after */
  yaw: curve([[330, -0.52], [338, -0.52], [356, -0.95], [394.7, -0.95], [399, -0.75], [408, -0.95], [T.look, -0.95], [T.drop, -0.85], [T.tearL, -0.80], [Dd(1.80), -0.9], [Dd(2.05), -0.3], [Dd(2.4), -0.03]]),
  lean: curve([[330, 4], [383, 2], [389, 6], [394.7, 6], [396, 2], [399, -2], [404, -6], [410, -10], [414, -14], [417, -24], [421, -14], [427, -26], [433, -16], [470, -10], [477, -12], [485, -24], [489, -18], [494, -14], [530, -12], [617, -12], [622.5, -20], [631, -12],
    [T.lamp, -12], [Dd(-0.80), -17], [Dd(-0.62), -14], [Dd(-0.36), -21], [Dd(-0.2), -18], [Dd(0), -20], [Dd(0.18), -6], [Dd(0.38), 4], [Dd(0.64), -16], [Dd(0.84), -18], [Dd(0.98), -12], [T.drop, -10], [T.go, -14], [T.tearL, -22], [Dd(1.70), -30], [Dd(1.90), -8], [Dd(2.16), 18], [Dd(2.5), 26], [Dd(2.85), 14], [Dd(3.1), -8], [Dd(3.4), 2], [Dd(3.7), 1], [Dd(4.2), 8]]),
  away: curve([[330, 0], [356, 6], [394.7, 6], [397, 0], [400, -7], [405, 2], [410, 10], [470, 10], [485, 15], [492, 11], [T.lamp, 10], [Dd(0), 14], [Dd(0.3), 6], [Dd(0.55), 12], [T.drop, 10], [T.tearL, 6], [Dd(1.70), 4], [Dd(1.95), 0]]),      // round 4: degrees its trunk leans AWAY from her, outwards (hauling on a rope)
  drop: curve([[330, 0.04], [384, 0.04], [390, 0.13], [394.7, 0.13], [399, 0.12], [410, 0.08], [414, 0.10], [433, 0.11], [470, 0.08], [485, 0.13], [492, 0.09], [617, 0.08], [623, 0.11], [634, 0.08], [T.lamp, 0.08], [Dd(0), 0.12], [Dd(0.3), 0.10], [Dd(0.55), 0.13], [T.drop, 0.10], [T.tearL, 0.12], [Dd(1.76), 0.22], [Dd(1.96), 0.14], [Dd(2.3), 0.10], [Dd(2.9), 0.12], [Dd(3.5), 0.03]]),
  tw: curve([[330, 0], [383, 0], [389, -6], [394.7, -6], [398.5, 14], [406, 0], [T.look + 1, 0], [T.drop, 10], [T.tearL, 6], [Dd(2.2), 0]]),
};
const RK = {      // ovR
  x: curve([[330, 0.52], [336, 0.52], [354, 0.66], [384, 0.66], [388, 0.78], [393, 0.78], [400, 0.66], [408, 0.66], [T.tearR, 0.66], [Dd(1.52), 0.74], [Dd(1.70), 0.78], [Dd(1.95), 0.62], [Dd(2.3), 0.50], [Dd(3.2), 0.50]]),
  z: seg3(curve([[330, 2.87], [336, 2.87], [354, 2.88], [384, 2.88], [386, 2.93], [390, 3.04], [394, 3.02], [400, 2.84], [404, 2.78], [410, 2.62]]),
    [[470, OR], [477.5, OR], [485.5, OR + 0.10], [489.5, OR + 0.05], [494, OR + 0.03], [533, OR], [536, OR], [552, ORA], [T.lamp, ORA], [Dd(0.05), ORA], [Dd(0.33), ORA + 0.14], [Dd(0.64), ORA + 0.04], [Dd(1.0), ORA + 0.04], [T.go, ORG]], RC),
  yaw: curve([[330, 0.52], [336, 0.52], [354, 0.95], [384, 0.95], [388, 1.1], [394, 1.0], [402, 0.95], [T.look - 1, 0.95], [Dd(1.2), 0.9], [T.tearR, 0.9], [Dd(1.6), 1.0], [Dd(1.9), 0.5], [Dd(2.15), 0.06], [Dd(3.2), 0.0]]),
  lean: curve([[330, 4], [382, 2], [385, 10], [388, -14], [391, -4], [398, 6], [404, -2], [410, -10], [414, -14], [417.5, -24], [421.5, -14], [427.5, -26], [433, -16], [470, -12], [477.5, -13], [485.5, -26], [489.5, -19], [494, -15], [530, -14], [617, -14], [622.5, -22], [631, -14],
    [640, -9], [T.lamp, -8], [Dd(-0.78), -11], [Dd(-0.60), -9], [Dd(-0.34), -13], [Dd(-0.18), -11], [Dd(0.02), -12], [Dd(0.20), -4], [Dd(0.40), 4], [Dd(0.66), -9], [Dd(0.86), -10], [Dd(0.98), -9], [T.drop, -10], [T.tearR, -18], [Dd(1.46), -30], [Dd(1.66), -14], [Dd(1.9), 2], [Dd(2.15), 20], [Dd(2.5), 26], [Dd(2.8), 14], [Dd(3.05), -8], [Dd(3.35), 3], [Dd(3.7), 3], [Dd(4.3), 14]]),
  away: curve([[330, 0], [354, 6], [384, 6], [388, 16], [393, 6], [410, 10], [470, 10], [485.5, 15], [492, 11], [536, 10], [556, 4], [T.lamp, 4], [Dd(0.02), 6], [Dd(0.32), 2], [Dd(0.57), 5], [T.tearR, 10], [Dd(1.46), 18], [Dd(1.7), 6], [Dd(1.95), 0]]),
  drop: curve([[330, 0.04], [382, 0.04], [386, 0.06], [390, 0.14], [398, 0.08], [410, 0.09], [414, 0.11], [433, 0.12], [470, 0.10], [485.5, 0.14], [492, 0.10], [617, 0.06], [623, 0.09], [634, 0.06], [T.lamp, 0.05], [Dd(0.02), 0.07], [Dd(0.32), 0.05], [Dd(0.57), 0.08], [T.drop, 0.08], [T.tearR, 0.12], [Dd(1.52), 0.20], [Dd(1.7), 0.14], [Dd(1.95), 0.12], [Dd(2.3), 0.10], [Dd(2.9), 0.12], [Dd(3.4), 0.04], [Dd(3.7), 0.04], [Dd(4.3), 0.16]]),
  tw: curve([[330, 0], [382, 0], [385.5, -12], [392, 0], [T.look - 1, 0], [Dd(1.1), -12], [T.tearR, -6], [Dd(1.9), 10], [Dd(2.2), 0]]),
};
// the free arms of the two (what an arm does while its hand is not on her): the upper arm forward of hanging, out from the side, the elbow's bend: [deck frame, degrees].
//   round 4: ovL's hands never leave her arm before the tear. A unit that has lost her arm throws its arms up before it as it goes back (a hauler whose rope has parted), then they drive as it runs.
const AL = { Lf: curve([[380, 30], [393.4, 24], [396.5, -14], [401, -8], [409, 26], [Dd(1.10), 30], [Dd(1.3), 34], [T.tearL - 2, 36], [T.tearL + 2.5, -24], [Dd(1.84), 14], [Dd(2.0), 10], [Dd(2.2), -30], [Dd(2.44), 40], [Dd(2.68), -30], [Dd(2.92), 30], [Dd(3.2), 5], [Dd(3.5), 6]]),
  Lo: curve([[380, 15], [393.4, 18], [397, 30], [402, 24], [409, 15], [T.tearL, 30], [T.tearL + 2.5, 12], [Dd(1.9), 14], [Dd(2.2), 10], [Dd(3.2), 8]]), Lb: curve([[380, 80], [393.4, 80], [397, 50], [402, 62], [409, 80], [Dd(1.10), 80], [Dd(1.3), 70], [T.tearL, 60], [T.tearL + 2.5, 50], [Dd(1.85), 70], [Dd(2.1), 80], [Dd(2.9), 80], [Dd(3.5), 18]]),
  Rf: curve([[T.tearL, 16], [T.tearL + 2.5, -24], [Dd(1.84), 14], [Dd(2.0), -10], [Dd(2.2), 40], [Dd(2.44), -30], [Dd(2.68), 40], [Dd(2.92), 10], [Dd(3.4), 5]]), Ro: curve([[T.tearL, 44], [T.tearL + 2.5, 12], [Dd(1.95), 14], [Dd(2.3), 12], [Dd(3.4), 8]]), Rb: curve([[T.tearL, 30], [T.tearL + 2.5, 50], [Dd(1.85), 70], [Dd(2.1), 80], [Dd(2.9), 80], [Dd(3.4), 18]]) };
const AR = { Lf: curve([[380, 20], [T.wrench, 26], [386.5, 40], [389.5, 50], [393, 36], [399, 34], [403.5, 40], [T.tearR, 20], [T.tearR + 2.5, -24], [Dd(1.6), 10], [Dd(1.8), 20], [Dd(2.0), -20], [Dd(2.24), 40], [Dd(2.48), -30], [Dd(2.72), 40], [Dd(2.96), 10], [Dd(3.4), 5]]),
  Lo: curve([[380, 10], [386.5, 22], [389.5, 30], [396, 16], [403.5, 12], [T.tearR, 40], [T.tearR + 2.5, 12], [Dd(1.8), 14], [Dd(2.2), 8], [Dd(3.3), 8]]), Lb: curve([[380, 80], [T.wrench, 70], [386.5, 50], [389.5, 60], [393, 84], [399, 84], [T.tearR, 60], [T.tearR + 2.5, 50], [Dd(1.7), 70], [Dd(2.0), 80], [Dd(2.9), 80], [Dd(3.4), 18]]),
  Rf: curve([[380, 35], [T.wrench, 40], [386.5, 52], [389.5, 56], [393, 40], [401, 40], [406.5, 45], [T.tearR, 30], [T.tearR + 2.5, -24], [Dd(1.6), 10], [Dd(1.8), 30], [Dd(2.0), 40], [Dd(2.24), -30], [Dd(2.48), 40], [Dd(2.72), -20], [Dd(2.96), 20], [Dd(3.4), 8], [Dd(3.7), 12], [Dd(4.2), 34]]),      // (far later, slowly, towards her where she lies)
  Ro: curve([[380, 12], [386.5, 26], [389.5, 34], [396, 18], [T.tearR - 3, 15], [T.tearR, 34], [T.tearR + 2.5, 12], [Dd(1.8), 14], [Dd(2.2), 12], [Dd(3.4), 8]]), Rb: curve([[380, 85], [386.5, 50], [389.5, 58], [394, 84], [401, 80], [T.tearR, 70], [T.tearR + 2.5, 50], [Dd(1.7), 70], [Dd(2.0), 80], [Dd(2.24), 85], [Dd(2.9), 80], [Dd(3.1), 40], [Dd(3.5), 18], [Dd(4.2), 28]]) };
// the hands of the two: how far each has closed on its place (0 = its own arm, 1 = closed): [deck frame, w]. bk = a unit's REAR hand (the lower place on her arm), ft = its FRONT hand (the upper place, under her shoulder cap)
const lin = keys => { const X = keys.map(k => k[0]), Yv = keys.map(k => k[1]); return x => { if (x <= X[0]) return Yv[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) return lerp(Yv[i - 1], Yv[i], (x - X[i - 1]) / (X[i] - X[i - 1])); return Yv[X.length - 1]; }; };
const GW = {
  bkL: lin([[330, 1], [T.tearL, 1], [T.tearL + 0.9, 0]]),
  ftL: lin([[330, 1], [393.4, 1], [394.9, 0], [402, 0], [409, 1], [Dd(1.10), 1], [Dd(1.18), 0]]),      /* round 4: its front hand is knocked off her arm by the blow and is back within ten frames (the arm never above its hip); it is the first to slacken when the two look at HIM */
  bkR: lin([[330, 1], [T.wrench, 1], [T.wrench + 2.0, 0], [398, 0], [T.retake, 1], [T.tearR, 1], [T.tearR + 1.4, 0]]),
  ftR: lin([[330, 1], [T.wrench - 0.4, 1], [T.wrench + 1.6, 0], [401, 0], [T.retakeF, 1], [T.tearR - 1.2, 1], [T.tearR + 0.2, 0]]),
};
/** round 4: HOW FAR A UNIT'S PELVIS GOES AFTER A PLACE ON HER ARM (fit): 1 while the hand is closed; it comes in with the hand, and FADES OVER SIX FRAMES after the hand has lost her
 *  (it was all or nothing: ovR's whole body jumped 0.30 m inside frame 754 as her arm left its hand, and 6 to 9 cm at 405.5, 749, 759). */
const fade = g => f => { let m = 0; for (let k = 0; k <= 24; k++) { const tau = k / 4, w = g(f - tau) * sm(1 - tau / 6); if (w > m) m = w; } return m; };
const FW = { bkL: fade(GW.bkL), ftL: fade(GW.ftL), bkR: fade(GW.bkR), ftR: fade(GW.ftR) };
const S0 = T.h1 / FPS - STEP, dOf = f => f / FPS - STEP;      // (the contacts are declared on the deck's clock: before the step it is the scene's time less STEP)
const CONTACTS = [
  { who: 'ovL', hand: 'R', on: 'her', bone: 'LeftArm', from: S0, to: RUN.dT - 0.012, clock: 'd' },
  { who: 'ovL', hand: 'L', on: 'her', bone: 'LeftArm', from: S0, to: dOf(393.4) - 0.012, clock: 'd' }, { who: 'ovL', hand: 'L', on: 'her', bone: 'LeftArm', from: dOf(409), to: 1.10 - 0.012, clock: 'd' },
  { who: 'ovR', hand: 'L', on: 'her', bone: 'RightArm', from: S0, to: dOf(T.wrench) - 0.012, clock: 'd' }, { who: 'ovR', hand: 'L', on: 'her', bone: 'RightArm', from: dOf(T.retake), to: dOf(T.tearR) - 0.012, clock: 'd' },
  { who: 'ovR', hand: 'R', on: 'her', bone: 'RightArm', from: S0, to: dOf(T.wrench - 0.4) - 0.012, clock: 'd' }, { who: 'ovR', hand: 'R', on: 'her', bone: 'RightArm', from: dOf(T.retakeF), to: dOf(T.tearR - 1.2) - 0.012, clock: 'd' },
];
export function bind(ctx) {
  if (!globalThis.__ENDPIN_OFF) return PINNED.bind(ctx);      // v11 owner10 endpin
  const { actors, O, PLAN, kit } = ctx, { her, ovL, ovR, hero } = actors, hr = her.rig, lr = ovL.rig, rr = ovR.rig, sS = hr.root.scale.x, sG = lr.root.scale.x, H1T = PLAN.H1.t, H2D = PLAN.H2.d;
  const Wv = (x, y, z) => V().set(x + O[0], y + O[1], z + O[2]), deck = v => [v.x - O[0], v.y - O[1], v.z - O[2]];
  const plants = (F, s) => { const P = kit.makePlants(F, { s }); return { at: (k, t) => { const f = P.at(k, t); if (f.pitch > 0) { f.toe = f.sup ? f.pitch + 4 : f.pitch * 0.9; if (f.sup) f.up += 0.006 * s * Math.min(1, f.pitch / 18); } return f; } }; };
  const herFeet = plants(HER_FEET, sS), lFeet = plants(OVL_FEET, sG), rFeet = plants(OVR_FEET, sG);
  // THE FOUR PLACES ON HER (round 2). A place: u along her upper arm from the shoulder, ang round it (0 = the outer side, + towards her front, - towards her back), and
  //   wr = the way the fingers go ROUND the limb from the palm (+1 towards her front, -1 towards her back). at() -> { p (on the skin), n (outwards), axis, t (the fingers' way) }.
  //   bk: a unit's NEAR hand: the palm on the BACK of her arm, the fingers going round its inside. ft: its OUTER hand: the palm on the front-outer side just above the elbow,
  //   the fingers going on round the front. ovR holds higher than ovL. (kit.makePin has no `t`: this is the same place, with the fingers' way added.)
  let curF = 0; const mkPin = (bone, o) => ({ held: hr, bone, u: o.u, th: 1, at() { const Fm = kit.limbFrame(hr, bone), a = (typeof o.ang === 'function' ? o.ang(curF) : o.ang) * DEG, n = V().addScaledVector(Fm.e0, Math.cos(a)).addScaledVector(Fm.e1, Math.sin(a)).normalize();
    return { p: V().copy(Fm.A).lerp(Fm.B, o.u).addScaledVector(n, (o.r ?? 0.055) * sS), n, axis: Fm.axis, t: V().addScaledVector(Fm.e0, -Math.sin(a) * o.wr).addScaledVector(Fm.e1, Math.cos(a) * o.wr).normalize() }; } });
  const PV = globalThis.__HOLD_PIN || {}, PIN = { bkL: mkPin('LeftArm', { u: 0.54, ang: -70, wr: -1, r: 0.058, ...PV.bk, ...PV.bkL }), ftL: mkPin('LeftArm', { u: 0.22, ang: -62, wr: -1, r: 0.058, ...PV.ft, ...PV.ftL }),      /* round 4: BOTH hands of a unit on the BACK of her upper arm, one above the other, fingers round its inside (the front hand lay on the front of her arm with its fingertips on her chest plate) */
    bkR: mkPin('RightArm', { u: 0.56, ang: f => lerp(-92, -74, sm((f - 536) / 16)), wr: -1, r: 0.058, ...PV.bk, ...PV.bkR }), ftR: mkPin('RightArm', { u: 0.25, ang: f => lerp(-54, -48, sm((f - 536) / 16)), wr: -1, r: 0.058, ...PV.ft, ...PV.ftR }) };
  const diag = {};

  // ---- a body: root, pelvis, trunk, legs (from nothing) -------------------------------------------------------------------------------------------------------
  /** B: { p: [x, z] the pelvis (deck), yaw, drop (m), lean (deg forward: the pelvis takes 0.4 of it, the spine the rest), roll (deg, + = to its left), tw (deg: the chest
   *  against the pelvis, + = to its left), hunch (deg added in the spine alone), fl, fr (feet: makePlants.at) } */
  const body = (rig, B) => { const s = rig.root.scale.x, b = rig.bones, r0 = rig.rest.get(b.Hips).p; rig.reset();
    rig.root.position.set(B.p[0] + O[0], O[1], B.p[1] + O[2]); rig.root.quaternion.setFromAxisAngle(YA, B.yaw); rig.root.updateMatrixWorld(true);
    b.Hips.position.set(r0.x, r0.y - (B.drop || 0) / (s * rig.unit), r0.z); rig.nudge('Hips', { pitch: 0.4 * B.lean, roll: 0.5 * (B.roll || 0) });
    const sp = (0.6 * B.lean + (B.hunch || 0)) / 3, ty = (B.tw || 0) / 3, rl = 0.5 * (B.roll || 0) / 3; for (const n of ['Spine', 'Spine1', 'Spine2']) rig.nudge(n, { pitch: sp, yaw: ty, roll: rl });
    rig.root.updateMatrixWorld(true); kit.placeLegs(rig, s, O, B.fl, B.fr, B.yaw, { poleY: B.poleY }); return rig; };
  /** An arm of its own: the upper arm `fwd` degrees forward of hanging (minus: behind) and `out` degrees from the side, the elbow bent `bend` degrees, the forearm folding
   *  towards g (the chest's own axes: [out, up, forward]). hang: 0..1 = how far "hanging" is the world's down and not the chest's. -> the wrist (world). */
  const arm = (rig, side, a) => { const sg = side === 'L' ? 1 : -1, S = side === 'L' ? 'Left' : 'Right', Fm = kit.chestFrame(rig), cf = Math.cos(a.fwd * DEG), sf = Math.sin(a.fwd * DEG), co = Math.cos(a.out * DEG), so = Math.sin(a.out * DEG);
    const down = Fm.up.clone().negate().lerp(V().set(0, -1, 0), a.hang ?? 0.5).normalize(), fw = Fm.fwd.clone().addScaledVector(down, -Fm.fwd.dot(down)).normalize(), sd = V().crossVectors(fw, down);      // (sd: towards its left)
    const u = V().addScaledVector(sd, sg * so).addScaledVector(down, cf * co).addScaledVector(fw, sf * co).normalize(), g0 = a.g || [0, 0.2, 1], g = V().addScaledVector(sd, sg * g0[0]).addScaledVector(down, -g0[1]).addScaledVector(fw, g0[2]); g.addScaledVector(u, -g.dot(u)).normalize();
    const bd = a.bend * DEG, fd = V().addScaledVector(u, Math.cos(bd)).addScaledVector(g, Math.sin(bd)), sh = rig.worldPos(S + 'Arm', V()), sc = rig.root.scale.x * rig.unit, la = rig.bones[S + 'ForeArm'].position.length() * sc, lb = rig.bones[S + 'Hand'].position.length() * sc;
    const el = sh.clone().addScaledVector(u, la), wr = el.clone().addScaledVector(fd, lb), pole = el.clone().sub(sh.clone().add(wr).multiplyScalar(0.5)); if (pole.lengthSq() < 1e-8) pole.copy(g).negate();
    rig.ikArm(side, wr, pole.normalize()); rig.root.updateMatrixWorld(true); return wr; };
  /** Where a holder's elbow goes: so that the forearm comes to the hand along the hand's own line (the wrist is not asked to bend), as far as a shoulder allows (kit.reachArm sees to that). */
  const poleFor = (rig, side, pin) => { const P = pin.at(), sg = side === 'L' ? 1 : -1, fd = V().crossVectors(P.n, P.axis).multiplyScalar(sg * pin.th).normalize(), Fm = kit.chestFrame(rig);
    return V().addScaledVector(fd, -1).addScaledVector(Fm.side, 0.2 * sg).addScaledVector(Fm.up, -0.25).addScaledVector(Fm.fwd, -0.1).normalize(); };
  /** Turn a hand: fingers along `fingers`, the back of the hand towards `back` (world). The turn ABOUT the forearm's own length is the forearm's (free); what the wrist
   *  itself must bend (the hand's line against the forearm's) is kept under `max` degrees. -> that bend. (kit.aimHand counts the forearm's turn as the wrist's.) */
  const XA = new THREE.Vector3(1, 0, 0), aim = (rig, side, fingers, back, max = 68) => { const S = side === 'L' ? 'Left' : 'Right', sg = side === 'L' ? 1 : -1, hand = rig.bones[S + 'Hand'];
    const x = V().copy(fingers).normalize().multiplyScalar(sg), y = V().copy(back).addScaledVector(x, -back.dot(x)).normalize(), wq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)));
    const local = rig.worldQuat(S + 'ForeArm', new THREE.Quaternion()).invert().multiply(wq), v = XA.clone().applyQuaternion(local), ang = v.angleTo(XA) / DEG;
    if (ang > max) { const ax = V().crossVectors(v, XA); if (ax.lengthSq() > 1e-10) local.premultiply(new THREE.Quaternion().setFromAxisAngle(ax.normalize(), (ang - max) * DEG)); }
    hand.quaternion.copy(local); rig.root.updateMatrixWorld(true); return Math.min(ang, max); };
  /** The way a palm lies on a place: its fingers go ROUND the limb (the place's own `t`): a hand that has closed on an arm, not one that rests on it. */
  const fingersOn = (rig, side, P) => P.t.clone();
  /** A hand on its way to a pin (w 0..1) from where its own arm had it (`a`: arm()'s numbers); closed at 1: the PALM is on the place whatever the wrist could not give
   *  (the wrist is moved by what the palm is off, a few times). fingers: the closed hand; freeH: the hand while it is its own. */
  const hold = (rig, side, pin, w, a, fingers, freeH) => { const S = side === 'L' ? 'Left' : 'Right'; if (w >= 1) { rig.setHand(side, fingers || GRIP); const P = pin.at(), s = rig.root.scale.x, fd = fingersOn(rig, side, P), at = P.p.clone().addScaledVector(P.n, 0.02 * s).addScaledVector(fd, -0.075 * s);
      const palm = () => rig.worldPos(S + 'Hand', V()).lerp(rig.worldPos(S + 'HandMiddle1', V()), 0.75), want = P.p.clone().addScaledVector(P.n, 0.02 * s), wr = at.clone(); let r = null;
      const front = (rig === lr) === (side === 'L'), PL = front ? (globalThis.__HOLD_POLEF || [-0.8, 0, 1]) : globalThis.__HOLD_POLE || [-0.6, 0.3, 0.9] /* round 4: a holder's elbows are UP AND OUT, its hands come down on to the back of her arm (they pointed back and down: its forearm went through her elbow) */, Fc = kit.chestFrame(rig), pole = V().addScaledVector(Fc.fwd, PL[0]).addScaledVector(Fc.up, PL[1]).addScaledVector(Fc.side, (side === 'L' ? 1 : -1) * PL[2]).normalize();
      for (let i = 0; i < 6; i++) { r = kit.reachArm(rig, side, wr, globalThis.__HOLD_POLE === 0 ? {} : { pole });
        // (the fingers go round the limb a little askew, the way the forearm comes: a wrist gives 68 degrees and no more)
        const fa = rig.worldPos(S + 'Hand', V()).sub(rig.worldPos(S + 'ForeArm', V())); fa.addScaledVector(P.n, -fa.dot(P.n)); if (fa.lengthSq() > 1e-4 && i < 3) fd.copy(P.t).lerp(fa.normalize(), globalThis.__HOLD_SKEW ?? 0.35).normalize();
        const bent = aim(rig, side, fd, P.n); (diag.wrist = diag.wrist || {})[(rig === lr ? 'L' : 'R') + side] = +bent.toFixed(0); if (i < 5) wr.add(want.clone().sub(palm())); else if (bent > 50 && fingers) { const x = clamp((bent - 50) / 18), F = fingers; rig.setHand(side, { ...F, Index: [F.Index[0] - 10 * x, F.Index[1] - 16 * x, F.Index[2] - 14 * x, F.Index[3]], Middle: [F.Middle[0] - 6 * x, F.Middle[1] - 9 * x, F.Middle[2] - 8 * x, F.Middle[3]] }); } } return r; }
    const from = arm(rig, side, a); rig.setHand(side, mixH(freeH || OPEN, fingers || GRIP, sm((w - 0.5) / 0.5))); if (w <= 0) return null;
    const P = pin.at(), s = rig.root.scale.x, fingersD = fingersOn(rig, side, P), at = P.p.clone().addScaledVector(P.n, 0.02 * s).addScaledVector(fingersD, -0.075 * s), e = sm(w);
    // (it comes in from OUTSIDE the limb, on the side the palm will lie on, and turns as it comes)
    const outw = rig.worldPos(S + 'Arm', V()).sub(P.p); outw.y *= 0.3; outw.normalize().lerp(P.n, 0.3).normalize(); const tgt = from.clone().lerp(at, e * e).addScaledVector(outw, 0.22 * s * Math.min(1, 6 * (1 - e)) * Math.min(1, 2.5 * e)).addScaledVector(fingersD, -0.10 * s * Math.min(1, 6 * (1 - e)) * Math.min(1, 2.5 * e)); kit.reachArm(rig, side, tgt, {});
    const hand = rig.bones[S + 'Hand'], q0 = hand.quaternion.clone(); aim(rig, side, fingersD, P.n); const q1 = hand.quaternion.clone(); hand.quaternion.copy(q0).slerp(q1, e); rig.root.updateMatrixWorld(true); return null; };
  /** A holder whose hands cannot reach their pins goes after them with its pelvis (never more than 0.3 m), its feet staying where they stand. */
  const fit = (rig, B, pins, lk = 0.93) => { const s = rig.root.scale.x, len = kit.armLen(rig) * lk, wm = Math.min(1, Math.max(...pins.map(q => q[2]))); let dx = 0, dz = 0; if (wm < 0.002) return [0, 0]; const hx = hr.worldPos('Hips', V()).x - O[0], sgx = B.p[0] > hx ? 1 : -1, SD = lerp(0.5, globalThis.__HOLD_SIDE ?? 0.62, sm((curF - 334) / 16)) - 0.07 * sm((curF - 395) / 2.5) * (1 - sm((curF - 403) / 6));      /* r4p2: for eight frames after the blow ovL may be drawn in to 0.55 m (0.25 m of air between the hips) */      /* (H1 hands the two over 0.52 m out: they step out to 0.62 in the unseen frames after it) */
    // round 4: the whole way is found (as if every hand that is coming or going were closed), then the pelvis goes wm of it: the weight is a factor of the RESULT (as a factor of each pass it only slowed the passes: the pelvis still went the whole way at once)
    for (let it = 0; it < 10; it++) { let ax = 0, az = 0, n = 0; for (const [side, pin, w] of pins) { if (w < 0.002) continue; const P = pin.at().p, sh = rig.worldPos((side === 'L' ? 'Left' : 'Right') + 'Arm', V()), d = P.clone().sub(sh), L = d.length(), over = L - len; n += w; if (over <= 0) continue; const hz = Math.hypot(d.x, d.z) || 1, k = Math.min(3, L / hz) * over * 1.3; ax += w * d.x / hz * k; az += w * d.z / hz * k; }      /* (each hand pulls as far as it has closed: a hand that fades out lets go smoothly) */
      if (!n) break; dx += ax / Math.max(n, wm); dz += az / Math.max(n, wm); const m = Math.hypot(dx, dz); if (m > 0.3) { dx *= 0.3 / m; dz *= 0.3 / m; } { /* it never comes nearer her pelvis' line than SD (air between her hips and its own) */ if (sgx * (B.p[0] + dx - hx) < SD) dx = Math.max(dx * sgx, SD - sgx * (B.p[0] - hx)) * sgx; } body(rig, { ...B, p: [B.p[0] + dx, B.p[1] + dz] }); }
    dx *= wm; dz *= wm;
    body(rig, { ...B, p: [B.p[0] + dx, B.p[1] + dz] }); return [dx, dz]; };
  const lookAt = (rig, p, o = {}) => rig.lookAt(rig.worldToChar(V().set(p[0] + O[0], p[1] + O[1], p[2] + O[2])), { weight: 1, neckShare: 0.42, limitYaw: 78, limitUp: 42, limitDown: 55, ...o });
  /** A look that goes from one thing to the next: [[deck frame, point, frames it takes], ...] -> the point at f (the first one stands before its time). */
  const gazeAt = (list, f) => { let p = list[0][1].slice(); for (let i = 1; i < list.length; i++) { const [t0, q, dur] = list[i]; if (f <= t0) break; const e = sm5((f - t0) / (dur || 4)); p = [lerp(p[0], q[0], e), lerp(p[1], q[1], e), lerp(p[2], q[2], e)]; } return p; };
  const visorOf = rig => { const s = rig.root.scale.x; return V().set(0, 0.03 * s, 0.126 * s).applyQuaternion(rig.worldQuat('Head', new THREE.Quaternion())).add(rig.worldPos('Head', V())); };

  // ---- the three at deck time t (seconds) -------------------------------------------------------------------------------------------------------------------
  // round 3: HER ARMS WHILE SHE IS HELD. The upper arms are back in the grips; the forearms go FORWARD, OUTSIDE her hips (they folded in before her belly: "akimbo", and her fists
  //   went through her own pelvis 490-497): g = the way the forearm folds [out, up, forward]. Her left is a fist that pulls; her right opens and reaches for HIM as she strains.
  //   In the long hold (heldK) her shoulders are turned (the right one forward, that arm half out of its grip): she is not a mirror between two mirrors.
  const heldK = f => sm((f - 462) / 8) * (1 - sm((f - T.drop) / 5)), gArm = f => { const r = sm((f - T.tearL + 1) / 5); return [lerp(0.12, 0.05, r), lerp(0.2, 0.5, r), 1]; };
  /** (her elbows while she is held: the keys say how hard she strains, 38 = at rest .. 70; the elbow folds from 60 to 111 degrees with it, so that the forearm comes FORWARD under her shoulder: with less it trailed behind her like a wing) */
  const bnd = (b, f) => (f > 409 ? lerp(b, 60 + (b - 38) * 1.6, sm((f - 409) / 3) * (1 - sm((f - T.drop) / 6))) : b);
  /** round 4: in the strike her LEFT forearm folds UP, the fist before her own shoulder (it hung at ovL's thigh: 395) */
  const gL = f => { const k = sm((f - 384) / 4) * (1 - sm((f - T.tearL + 2) / 5)), g = gArm(f); return [lerp(g[0], globalThis.__HOLD_GL?.[0] ?? -0.05, k), lerp(g[1], globalThis.__HOLD_GL?.[1] ?? 0.3, k), lerp(g[2], globalThis.__HOLD_GL?.[2] ?? 1, k)]; };      /* (and while she is held: a fist curled up before her own shoulder, pulling: folded forward and out it lay in ovL's hips now that ovL stands beside her) */
  /** round 4: HER RIGHT ARM THRUST AT HIM past the grips (ovR's two hands go with it, its arms long): a little at the top of her pull in `held`, wholly in her lunge as the plate tips, to the instant she twists out */
  const thrustK = f => (globalThis.__HOLD_THRUST ?? 0) * Math.max(      /* (after look 2: OFF. With two hands of ovR on that upper arm it cannot come further forward than straight down without carrying ovR's hands before her chest (TOUCH) or opening them; pointing down it read as a hand hanging before her thigh. Her reach is her trunk and her head.) */ 0.5 * sm((f - 413) / 3.5) * (1 - sm((f - 418) / 3.5)), 0.55 * sm((f - 423) / 3.5) * (1 - sm((f - 428.5) / 4)), 0.5 * sm((f - 489) / 6) * (1 - sm((f - 499) / 7)), sm((f - Dd(0.06)) / 5) * (1 - sm((f - Dd(1.04)) / 4)) * (0.84 + 0.16 * Math.sin((f - Dd(0.3)) * 0.5)));
  const reachK = f => (f > 409 && f < T.drop + 2 ? Math.max(0.55 * heldK(f), clamp((HK.lean(f) - 22) / 22)) * sm((f - 409) / 3) : 0), OPENR = mixHand(HAND.relaxed, HAND.flat, 0.7);
  /** A look that SWINGS from a to b as seen from `from` (deck points): by angle, round her front, never through her own head (the point between the two passed 0.3 m from it: 94 degrees in one frame). */
  const swing = (from, a, b, w) => { if (w <= 0) return a; if (w >= 1) return b; const da = [a[0] - from[0], a[1] - from[1], a[2] - from[2]], db = [b[0] - from[0], b[1] - from[1], b[2] - from[2]], ya = Math.atan2(da[0], da[2]), yb = Math.atan2(db[0], db[2]); let dy = yb - ya; while (dy > PI) dy -= 2 * PI; while (dy < -PI) dy += 2 * PI;
    const pa = Math.atan2(da[1], Math.hypot(da[0], da[2])), pb = Math.atan2(db[1], Math.hypot(db[0], db[2])), y = ya + dy * w, pt = lerp(pa, pb, w), R = Math.max(1.2, lerp(Math.hypot(...da), Math.hypot(...db), w)); return [from[0] + R * Math.cos(pt) * Math.sin(y), from[1] + R * Math.sin(pt), from[2] + R * Math.cos(pt) * Math.cos(y)]; };
  const herB = (t, f) => { const d = t - STEP, z = d > RUN.d0 ? zRun(d) : HK.z(f), br = 0.5 * Math.sin(t * 2.1) * (1 - sm((f - 380) / 3) + sm((f - 522) / 6)) * (1 - sm((f - T.see) / 3)),
      strain = 0.6 * Math.sin(t * 9.3) * Math.sin(t * 5.1) * (sm((f - 408) / 4) * (1 - sm((f - 524) / 6)) + sm((f - T.lamp - 2) / 6) * (1 - sm((f - T.drop) / 3)));      // (the quiver of a body that pushes against what holds it)
    // round 3: SHE IS NEVER A STATUE while she is held: breath and small pulls against the hands, to the last frame of every set-up (the motion critic: 19 and 31 frames at 0.000 m/s)
    const lw = sm((f - 520) / 8) * (1 - sm((f - T.lamp) / 5)), hk = heldK(f), lx = 0.012 * lw * Math.sin(t * 1.1 + 0.5), lz = -lw * (0.016 * Math.sin(t * 1.45) + 0.011 * Math.sin(t * 2.7 + 1)), ll = lw * (2.5 * Math.sin(t * 1.45 - 0.5) + 1.5 * Math.sin(t * 2.7 + 0.6));
    return { p: [HK.x(f) + lx, z + (d > RUN.d0 ? 0 : lz)], yaw: PI + HK.yaw(f), drop: HK.drop(f) + 0.005 * lw * Math.sin(t * 2.7), lean: HK.lean(f) + br + strain + ll, roll: HK.roll(f) + 2.5 * hk, tw: HK.tw(f) + 10 * hk, hunch: -0.12 * HK.lean(f), fl: herFeet.at('L', t), fr: herFeet.at('R', t), poleY: 0.05 }; };
  // (a unit's lean is ALONG THE GANGWAY (+ = towards the lip, the way she pulls), whatever way it faces: turned in to her arm, most of it is a lean to its side)
  const unitB = (K, feet, t, f, k) => { const y = K.yaw(f), L = K.lean(f) + 1.2 * Math.sin(t * 1.3 + 2 * k); const aw = K.away ? K.away(f) * (K === LK ? -1 : 1) : 0;      /* round 4: and it leans AWAY from her, outwards (ovL towards -x, ovR towards +x) */ return { p: [K.x(f) + 0.008 * Math.sin(t * 1.3 + k), K.z(f) + 0.007 * Math.sin(t * 1.9 + 2 * k)], yaw: PI + y, drop: K.drop(f) + (globalThis.__HOLD_DROP ?? 0.05) * sm((f - 350) / 20) * (1 - sm((f - T.tearL) / 6)), lean: L * Math.cos(y) - aw * Math.sin(y) + 0.3 * Math.sin(t * 1.7 + k), tw: K.tw(f), roll: -L * Math.sin(y) - aw * Math.cos(y), fl: feet.at('L', t), fr: feet.at('R', t) }; };
  const heroHead = () => { const h = hero.rig.worldPos('Head', V()); return [h.x - O[0], h.y - O[1] + 0.06, h.z - O[2]]; };
  /** Her trunk, legs and left arm (the one that is held from first to last); then ovL's trunk and head (her right hand needs its visor). */
  const stage1 = (t, f, him, tH = t) => { const fH = tH * FPS, B = herB(tH, fH); body(hr, B);
    arm(hr, 'L', { fwd: HK.aLf(fH) - 6 * heldK(fH), out: HK.aLo(fH), bend: lerp(Math.min(fH > 409 && fH < T.drop ? 100 : 180, bnd(HK.aLb(fH), fH)), (globalThis.__HOLD_LB ?? 112) + 0.2 * (HK.aLb(fH) - 40), sm((fH - 384) / 4) * (1 - sm((fH - T.tearL + 2) / 5))), hang: 0.35, g: gL(fH) }); hr.setHand('L', fH > T.tearL ? mixH(TENSE, LOOSE, sm((fH - T.tearL - 2) / 5)) : TENSE);
    // ovL: its trunk; what the blow does to it (head, then trunk: the pelvis' own path and its step back are in LK and OVL_FEET)
    const BL = unitB(LK, lFeet, t, f, 1), kn = knock(f - T.blow - 0.15, 1.3) /* r4p2 */, kt = knock(f - T.blow - 0.7, 2.6); BL.hunch = -9 * kt; body(lr, BL); const fitL = fit(lr, BL, [['R', PIN.bkL, FW.bkL(f)], ['L', PIN.ftL, FW.ftL(f)]], 0.93 - 0.13 * sm((f - 394.5) / 2.5) * (1 - sm((f - 403) / 5)) /* r4p2: knocked away it keeps its elbow BENT on the arm it holds (its arm lay straight and level to her for five frames) */);
    return { B, BL, kn, kt, fitL }; };
  /** Where the visor is at the blow, and the way the blow goes: found once, by posing that instant. */
  let VC = null; const visC = him => { if (VC) return VC; const fB = T.blow, tB = fB / FPS, S2 = stage1(tB, fB, him); headL(tB, fB, S2, him, [0, 1.3, 2.7]); const v0 = visorOf(lr);
    const shd = hr.worldPos('RightArm', V()), fO = T.blow + 0.8, S3 = stage1(fO / FPS, fO, him); headL(fO / FPS, fO, S3, him, [0, 1.3, 2.7]); VC = { v0, dir: v0.clone().sub(shd).normalize(), vOn: visorOf(lr) /* r4p2: where the glass is when the fist leaves it */ }; return VC; };
  /** ovL's head: where it looks, and the blow. */
  const headL = (t, f, S, him, herHead) => { const coil = [0.3, 1.0, 3.0];
    const g = gazeAt([[0, herHead, 1], [T.wrench - 0.5, coil, 3.5], [400, herHead, 5], [503, him, 8], [512, herHead, 6], [T.knows + 6, herHead, 7], [T.lamp + 1.5, PLATE, 4], [Dd(-0.72), herHead, 5], [Dd(0.10), him, 4], [Dd(0.34), herHead, 4], [T.look + 1.2, him, 5], [T.drop + 3, herHead, 4], [Dd(4.4), him, 24]], f);
    lookAt(lr, g, { limitYaw: 58, limitDown: 34, weight: 0.9 }); if (S.kn > 0.001) { lr.nudge('Neck', { pitch: -16 * S.kn, yaw: 6 * S.kn }); lr.nudge('Head', { pitch: -24 * S.kn, yaw: 9 * S.kn, roll: -6 * S.kn }); } return g; };

  const G0 = [0.1, 0.5, 0.9], PLATE = [0.1, 0.02, 0.15];
  // round 3: THE SIGNAL IS A UNIT'S: ovR's visor pulses in the rhythm of the two lamps at the plate, from one pulse BEFORE they light (fall.js: they blink from 1.05 s before the plate moves, 0.3 s a pulse)
  const signal = d => (d > -1.36 && d < 0.02 ? (Math.sin((d + 1.337) * 2 * PI / 0.3 - PI / 2) > -0.2 ? 1 : 0.1) : 0);
  const poseAll = (st, parts) => { curF = st.td * FPS; const t = st.td, f = t * FPS, d = t - STEP, him = heroHead(), tau = st.tau, doHer = parts.her, R = {};
    // (in the air, RUN.dto to H2, her joints are as she left the deck: a body that nothing touches keeps its angular momentum, and 0.09 s is two frames)
    const tH = d > RUN.dto && d < H2D ? dd(RUN.dto) : t, fH = tH * FPS;
    // where her head will be (for the two's eyes) before she is posed: her pelvis' place and height
    const C0 = f > 384 && f < 414 ? visC(him) : null;
    const S = stage1(t, f, him, tH), herHead = (() => { const h = hr.worldPos('Head', V()); return [h.x - O[0], h.y - O[1] + 0.05, h.z - O[2]]; })();
    const after = d > H2D ? [0.1, lerp(1.25, 0.3, sm((d - H2D) / 0.7)), lerp(H2Z, 0.3, sm((d - H2D) / 0.75))] : herHead;      // (after H2 she is `reach`'s: the two's eyes go with her to the lip)
    const gL = headL(t, f, S, him, after);
    // ---- HER: the rest of her ----
    const vis = visorOf(lr), wv = sm((f - (T.drive - 1.5)) / 2.5) * (1 - sm((f - 397) / 9)), hdP = deck(hr.worldPos('Head', V())), visP = C0 && f > T.off ? deck(C0.v0) : deck(vis);
    // round 3: her head goes to the visor and comes back to HIM by ANGLE, over six frames and a half from 397.6 (it leads her trunk's return); at the first lamp her eyes and head drop to the plate and come back
    const glance = sm((f - T.lamp - 1) / 2.5) * (1 - sm((f - T.lamp - 8) / 5)), look0 = swing(hdP, him, visP, wv), look = glance > 0 ? swing(hdP, look0, [0.1, 0.02, 0.15], 0.75 * glance) : look0;
    if (doHer) { const hkR = heldK(fH), rch = 0 * reachK(fH), kR = fH > 409 ? sm((fH - 409) / 3) * (1 - sm((fH - T.tearR + 3) / 3)) : 0,      /* round 4: no reach of the forearm alone any more (the open hand hung before her thighs): the fist is by her hip like the left one, and the whole arm is THRUST at him (thrustK) */ tk = f > 409 ? thrustK(fH) : 0, gRa = f < 404 ? [0.15, lerp(0.45, 0.12, sm((f - 381) / 4)), 1] /* round 4: the wind-up: the forearm level, the hand by her ribs (it was up by her ear: a wave) */ : (() => { const g = gArm(fH), e = sm((f - 404) / 5); return [lerp(0.15, lerp(lerp(g[0], 0.02, kR), 0.05, tk), e), lerp(0.12, lerp(lerp(g[1], 0.5, kR), 0.3, tk), e), 1]; })(), aR = ff => ({ fwd: lerp(lerp(HK.aRf(ff), globalThis.__HOLD_RF ?? 8, hkR * Math.min(1, 1.7 * rch)), globalThis.__HOLD_TF ?? 30, tk), out: lerp(HK.aRo(ff) - 8 * hkR, 12, tk), bend: lerp(lerp(Math.min(ff > 409 && ff < 440 ? 84 : (globalThis.__HOLD_RB ?? 112), bnd(HK.aRb(ff), ff) + 30 * rch * hkR), (globalThis.__HOLD_RB2 ?? 110) + 0.2 * (HK.aRb(ff) - 40), kR), globalThis.__HOLD_TB ?? 16, tk), hang: lerp(0.35, globalThis.__HOLD_TH ?? 0.5, tk), g: gRa });
      // her right arm: its own (HK), and from the drive to the follow-through a hand that is THROWN: the wrist goes from where the cocked arm has it to the glass, and on past it
      const wr0 = arm(hr, 'R', aR(fH)); let hand = f < T.wrench - 2 ? TENSE : f < T.blow + 2 ? HEEL : mixH(HEEL, TENSE, sm((f - T.blow - 2) / 6)); if (f > 409) hand = mixH(TENSE, OPENR, Math.max(rch * hkR, tk)); if (f > T.tearL) hand = mixH(TENSE, LOOSE, sm((f - T.tearL) / 5));      /* round 3: after the blow the hand closes (it spread: a wave); held, it opens towards HIM as she strains */
      if (f < T.wrench - 2) hand = TENSE; else if (f < T.wrench + 3) hand = mixH(TENSE, HEEL, sm((f - T.wrench + 2) / 5));
      hr.setHand('R', hand);
      const thr = clamp((f - 391.3) / (T.blow - 391.3)), back = sm((f - T.blow - 1.0) / 2.8), ON = T.blow + 0.8;      /* round 4: the arm is thrown in three frames and a half, after the hips; it comes BACK to her (it went on round ovL's neck) */      // round 3: the arm goes THROUGH and settles over nine frames (it was back in six and she stood neutral at 402)
      if (thr > 0 && back < 1) { const C = visC(him); stage1Again(t, f, S); arm(hr, 'R', aR(f)); hr.setHand('R', hand);
        // (on the glass until T.off: a frame and a half; then THROUGH: on along the blow's own line and up, past where the head was)
        const past = f <= ON ? 0 : 1 - Math.exp(-(f - ON) / 1.2), e = Math.pow(thr, 1.7), tgt = f <= ON ? vis.clone() : C.vOn.clone().addScaledVector(C.dir, 0.10 * past),      /* round 3: on along the blow's own line (it went off 0.3 m to the lens' side: a swat) */ fingers = C.dir.clone().add(V().set(0, 0.25, 0)).normalize(), bk = V().set(0, 1, 0).addScaledVector(V().crossVectors(C.dir, YA), -0.5).normalize();      /* r4p2: the hand goes ALONG the blow (it stood upright, heel first, the forearm upright under the visor: a raised fist beside a head) */
        // (the heel of the hand on the place: the wrist is put where that leaves it; twice, the second for what the hand's own turn changed)
        let wr = wr0.clone().lerp(tgt, e); for (let i = 0; i < 2; i++) { const r = kit.reachArm(hr, 'R', wr, { pole: V().set(-0.9, -0.35, -0.3).applyQuaternion(hr.root.quaternion) }); const hq = hr.bones.RightHand.quaternion.clone(); aim(hr, 'R', fingers, bk, 72); if (e < 1) { const q1 = hr.bones.RightHand.quaternion.clone(); hr.bones.RightHand.quaternion.copy(hq).slerp(q1, sm(e * 1.4)); hr.root.updateMatrixWorld(true); }
          if (e < 0.5) break; const heel = hr.worldPos('RightHandMiddle1', V()).lerp(hr.worldPos('RightHandIndex1', V()), 0.5).addScaledVector(C.dir, 0.02 * sS);      /* (the knuckles) */ wr.add(tgt.clone().sub(heel).multiplyScalar(sm((e - 0.5) * 2))); if (f <= ON) R.heelGap = heel.distanceTo(tgt); R.short = r.short; R.elbow = r.elbow; }
        if (back > 0) { const now = hr.snapshot(), p = hr.root.position.clone(); arm(hr, 'R', aR(f)); const own = hr.snapshot(); hr.mix(now, own, back); hr.root.position.copy(p); hr.root.updateMatrixWorld(true); } }
      // her head: on HIM; at the visor from just before the drive; it follows her hand through and comes back to him over six frames. Then what her face does.
      lookAt(hr, look, { limitUp: 50, limitDown: 62, limitYaw: 62, neckShare: 0.5 }); const kn2 = knock(f - T.knows, 3); if (kn2 > 0.001) hr.nudge('Head', { pitch: -4 * kn2 });
      // in the air (RUN.dto .. H2): her centre of mass is on the parabola she left the deck with
      if (d > RUN.dto) flightHer(t);
      const wE = sm((f - (T.drive - 3)) / 2) * (1 - sm((f - (T.blow + 1.5)) / 3)), eLook = [lerp(him[0], vis.x - O[0], wE), lerp(him[1], vis.y - O[1], wE), lerp(him[2], vis.z - O[2], wE)];
      const fury = sm((f - 380) / 5) * (1 - sm((f - 436) / 20)), calm = sm((f - T.still) / 8) * (1 - sm((f - T.knows) / 3)), dread = sm((f - T.knows) / 4), wide = knock(f - T.knows, 4) + sm((f - T.see) / 4);
      ctx.eyes(her, tau, eLook, { ...EYE(), open: 1.12 + 0.12 * wide - 0.1 * fury + 0.04 * calm, brightness: 1.15 + 0.1 * fury + 0.08 * wide, squint: 0.02 + 0.2 * fury, still: 0.4 + 0.3 * calm, lid: [0.06 * fury, -0.25 + 0.3 * fury - 0.12 * calm], extra: { eyeDistress: 0.55 + 0.4 * dread - 0.35 * calm - 0.2 * fury, eyeResolve: 0.6 * fury + 0.5 * sm((f - T.drop) / 4) } }); }
    // ---- the hands: how hard they hold (her lean is her push; when the two look at HIM their hands slacken) ----
    const push = clamp((HK.lean(f) - 10) / 36), slackK = sm((f - T.look) / 4), hard = wrapH(lerp(2 * push, -12, slackK)), hardR = wrapH(lerp(lerp(2 * push, -12, slackK), -34, sm((f - T.drop) / (T.tearR - T.drop)))), hardL = wrapH(lerp(lerp(2 * push, -12, slackK), -30, sm((f - T.tearL + 3.5) / 3)));
    // ---- ovL: its hands ----
    const wBL = GW.bkL(f), wFL = GW.ftL(f), dfL = S.fitL;
    hold(lr, 'R', PIN.bkL, wBL, { fwd: AL.Rf(f), out: AL.Ro(f), bend: AL.Rb(f), hang: 0.6, g: G0 }, hardL, EASY);
    hold(lr, 'L', PIN.ftL, wFL, { fwd: AL.Lf(f), out: AL.Lo(f), bend: AL.Lb(f), hang: 0.6, g: G0 }, hard, f < 410 && f > 393 ? LOOSE : EASY);
    ctx.eyes(ovL, tau, gL, { ...OVEYE(), brightness: 1.15 + 0.5 * knock(f - T.blow, 1.2), flicker: 0.6 * knock(f - T.blow, 2.5), open: 0.82 + 0.25 * sm((f - T.look) / 3) * (1 - sm((f - Dd(3)) / 20)) });
    // ---- ovR ----
    const BR = unitB(RK, rFeet, t, f, 2.3); body(rr, BR); const wBR = GW.bkR(f), wFR = GW.ftR(f); const dfR = fit(rr, BR, [['L', PIN.bkR, FW.bkR(f)], ['R', PIN.ftR, FW.ftR(f)]]);
    const gR = gazeAt([[0, after, 1], [T.wrench + 0.5, [0.25, 1.05, 2.95], 3], [392, after, 4], [499, him, 8], [517, after, 6], [T.knows + 3, after, 7], [T.lamp - 4, PLATE, 5], [Dd(-0.55), him, 5], [Dd(0.18), him, 4], [Dd(0.42), after, 4], [T.look, him, 5], [T.drop + 1.5, after, 3.5], [Dd(4.6), him, 24]], f);
    lookAt(rr, gR, { limitYaw: 58, limitDown: 34, weight: 0.9 });
    hold(rr, 'L', PIN.bkR, wBR, { fwd: AR.Lf(f), out: AR.Lo(f), bend: AR.Lb(f), hang: 0.6, g: G0 }, hardR, f < 410 ? TENSE : EASY);
    const clench = sm((d - 1.37) / 0.05) * (1 - sm((d - 1.62) / 0.2)), wrR = hold(rr, 'R', PIN.ftR, wFR, { fwd: AR.Rf(f), out: AR.Ro(f), bend: AR.Rb(f), hang: 0.6, g: G0 }, hard, d > 1.3 ? mixH(EASY, TENSE, clench) : f < 410 ? TENSE : EASY);
    // THE LUNGE (d 1.74 .. 1.96): its right hand goes for her right shoulder from behind and closes on air a hand's breadth short of it
    const lunge = 0; void wrR;
    if (lunge > 0.001 && d < H2D) { const sh = hr.worldPos('RightArm', V()), tgt = sh.add(V().set(0.05, 0.05, 0.21)), now = rr.worldPos('RightHand', V()), w3 = now.lerp(tgt, lunge); kit.reachArm(rr, 'R', w3, {});
      const q0 = rr.bones.RightHand.quaternion.clone(); aim(rr, 'R', tgt.clone().sub(rr.worldPos('RightArm', V())).normalize(), V().set(0.5, 0.85, 0)); const q1 = rr.bones.RightHand.quaternion.clone(); rr.bones.RightHand.quaternion.copy(q0).slerp(q1, lunge); rr.root.updateMatrixWorld(true); }
    ctx.eyes(ovR, tau, gR, { ...OVEYE(), brightness: 1.15 + 1.7 * signal(d), flicker: 0.5 * signal(d), open: 0.82 + 0.25 * sm((f - T.look + 1) / 3) * (1 - sm((f - Dd(3)) / 20)) });
    R.fitL = dfL; R.fitR = dfR; return R; };
  /** (stage1 again, after another instant was posed to find the visor) */
  const stage1Again = (t, f, S) => { const S2 = stage1(t, f); headL(t, f, S2, heroHead(), [0, 1.3, 2.7]); };

  // ---- her 0.09 s in the air -------------------------------------------------------------------------------------------------------------------------------------
  let FL = null; const comAt = t => { const f = t * FPS; stage1(t, f); arm(hr, 'R', { fwd: HK.aRf(f), out: HK.aRo(f), bend: HK.aRb(f), hang: 0.35, g: [0.1, 0.35, 1] }); return kit.comRig(hr, V()); };
  const flightHer = t => { if (!FL) { const keep = hr.snapshot(), p = hr.root.position.clone(), q = hr.root.quaternion.clone(), t0 = dd(RUN.dto), h = 1 / 480, a = comAt(t0 - 2 * h), b = comAt(t0 - h), c = comAt(t0); FL = { t0, c0: c.clone(), v0: c.clone().sub(a).multiplyScalar(1 / (2 * h)) }; FL.v0.x = (c.x - a.x) / (2 * h); hr.applySnapshot(keep); hr.root.position.copy(p); hr.root.quaternion.copy(q); hr.root.updateMatrixWorld(true);
      // (she leaves the deck going up just enough to come down on the next foot: what a stride at 3 m/s does)
      FL.v0.y = Math.max(FL.v0.y, 0.6); diag.flight = { v0: FL.v0.toArray(), c0: deck(FL.c0) }; const snap = hr.snapshot(), pp = hr.root.position.clone(); void snap; void pp; }
    const x = t - FL.t0, c = V().set(FL.c0.x + FL.v0.x * x, FL.c0.y + FL.v0.y * x - 0.5 * kit.G * x * x, FL.c0.z + FL.v0.z * x); kit.putCom(hr, c); };

  // ---- the lenses of the set-ups that are this builder's ---------------------------------------------------------------------------------------------------------
  //   round 2: `strike` from HER RIGHT, higher: the cocked hand at her hip is on the lens' side, the blow goes across the picture, and the visor it lands on is clear of her head.
  //   `lift` from low, three quarters in front, STILL (so that what she gains and loses is seen against the deck), wide enough for the feet of all three.
  //   `free` from the front, three quarters, further off: the drop, the two tears, her run at the lens and the two after her.
  const lens = (name, tau, cam, H) => { const f = tau * FPS, LV = globalThis.__HOLD_LENS || {};
    // ROUND 4: ALL FOUR FROM HER FRONT QUARTER, inside the rails (they are at x +-1.03, 1.08 m high), so that the air between her hips and theirs is seen.
    //   `strike` from her right-front, a little higher, cut at the waist (it was cut at the three pelvises): the coil at her ribs, the blow across the picture on to the glass that faces the lens.
    if (name === 'strike') { const u = sm((f - 382) / 27), j = 0.012 * knock(f - T.blow, 1.2) * Math.sin((f - T.blow) * 2.2), L = LV.strike || [-0.80, 1.75, 0.30, -0.28, 1.25, 2.62, 45] /* r4p2: from her LEFT front: she turns to ovL as she strikes, so her visor and the glass she hits are both seen three quarters, the blow goes across the picture; ovR whole in the background (from her right front only the back of her helmet was seen) */ /* (the door's lamp must stay out of the top of the frame: it stood over her head in look 1) */; return { pos: H.Wd([L[0] + j, L[1], lerp(L[2], L[2] - 0.06, u)]), look: H.Wd([L[3], L[4] + 0.5 * j, L[5]]), focal: L[6], fstop: 2.8, focusOn: H.Wd([-0.3, 1.45, 2.66]), sway: 0.004 }; }
    //   `lift` from before her, a little to her right, at chest height, wide: she comes AT the lens between the two, who lean back and away at her sides.
    if (name === 'lift') { const u = sm((f - 410) / 24), L = LV.lift || [0.45, 1.95, 0.62, 0.0, 1.04, 2.35, 23] /* (from above head height, looking down: all three whole, the door's lamp out of the frame, her lean seen) */; return { pos: H.Wd([L[0], L[1], lerp(L[2], L[2] - 0.05, u)]), look: H.Wd([L[3], L[4], L[5]]), focal: L[6], fstop: 2.8, focusOn: H.Wd([0, 1.1, 2.3]), sway: 0.004 }; }
    //   `held` three-quarter from before her left (round 3's), looking lower: hips and knees of all three are in the picture.
    if (name === 'held') { const u = sm((f - 474) / 48), L = LV.held || [-0.95, 2.25, -3.9, 0.02, 0.7, -0.1, 34] /* r4p2: from above head height, looking down: the far wall's two white lamps stood at the edges of the units' helmets from 1.45 m */; return { pos: H.Wd([lerp(L[0], L[0] + 0.05, u), L[1], ZH + L[2]]), look: H.Wd([L[3], L[4], ZH + L[5]]), focal: L[6], fstop: 2.8, focusOn: H.Wd([0, 1.35, ZH - 0.1]), sway: 0.002 }; }
    //   `free` from before her right, above head height, going with her: she bursts out of the two AT the lens while they go back, away from it (from high beside the gangway her faces and her drive were lost).
    if (name === 'free') { const u = clamp((f - 744) / 36), e = sm((u - 0.3) / 0.7), L = LV.free || [0.9, 2.5, -3.8, 0.0, 0.9, 0.1, -2.0, 32]; return { pos: H.Wd([L[0], lerp(L[1], L[1] - 0.1, e), Z0 + L[2]]), look: H.Wd([L[3], L[4], Z0 + lerp(L[5], L[6], e)]), focal: L[7], fstop: 2.8, focusOn: H.Wd([0.05, 1.0, Z0 + lerp(0, -1.6, e)]), sway: 0.006 }; }
    return null; };

  // (after H2 she is `reach`'s: this file poses her to find where the two look, and puts her back as it found her)
  const poseSafe = st => { if (st.tau < H1T - 1e-9) return; const d = st.td - STEP;
    if (d < H2D - 1e-9) { diag.last = poseAll(st, { her: true }); return; }
    const keep = hr.snapshot(), p = hr.root.position.clone(), q = hr.root.quaternion.clone(); diag.last = poseAll(st, { her: false }); hr.applySnapshot(keep); hr.root.position.copy(p); hr.root.quaternion.copy(q); hr.root.updateMatrixWorld(true); };
  const steps = (F, a, b) => { const out = []; for (const k of ['L', 'R']) for (const s of F[k].slice(1)) if (s.t0 >= a && s.t0 <= b) out.push({ t: s.t0, foot: k, x: s.x, z: s.z }); return out.sort((p, q) => p.t - q.t); };
  const footfalls = ff => { const keepBefore = (list, t) => (list || []).filter(x => x.t < t), mine = { her: steps(HER_FEET, H1T, dd(H2D) - 0.01), ovL: steps(OVL_FEET, H1T, 1e8), ovR: steps(OVR_FEET, H1T, 1e8) }, out = {};
    out.her = [...keepBefore(ff.her, H1T), ...mine.her, ...(ff.her || []).filter(x => x.t >= dd(H2D) - 0.01)].sort((p, q) => p.t - q.t); out.ovL = [...keepBefore(ff.ovL, H1T), ...mine.ovL]; out.ovR = [...keepBefore(ff.ovR, H1T), ...mine.ovR]; return out; };
  return { GW, pose: poseSafe, lens, contacts: CONTACTS, flights: [{ who: 'her', from: RUN.dto, to: H2D, clock: 'd' }], footfalls, diag, T, RUN, HK, LK, RK, Z0, ZH, feet: { her: HER_FEET, ovL: OVL_FEET, ovR: OVR_FEET } };
}
