// act/score.js (v11 holo act; THE ACT BUILDER'S FILE). THE OWNER'S CHOREOGRAPHY (lab/v11/holo/BRIEF.md), SECOND BY SECOND: its clock, its envelopes and its lens.
// Pure numbers (no three: node tools load it; lab/v11/holo/act/tools/path.mjs prints it). It REPLACES the architect's clock and lens of ../plan.js.
// ROUND 3 (the act, 1 Dec 07:05; BRIEF.md "THE DIRECTOR'S VERDICT ON ROUND 2 INTEGRATED" 3, 4, 6 and CRITICS_R2.md):
//   OUT      the lens leaves the train by a window on the board's side and climbs; the board is ALREADY playing
//   FLAT     the board is a true flat screen, 112 x 63 m, graded to the city; the lens LEVEL with its middle (no keystone: it read as rolled 8 degrees)
//   MORPH    ONE EVENT: the room drains to violet while the speaker turns to light and gets brighter; then the screen's own cells lift off, from his FACE outwards
//            (act/glsl.js actDepAt; act/motes.js): his own cells ride the growing relief out of the plane, the room's cells fly into him; nothing is left behind
//   FIGURE   it towers: the lens below the face, the head's crown near the frame's top, the city at its chest. Front-on first (the gaze on the lens), then the lens
//            TRAVELS round to KNOB.arc (38) degrees: the turn is the proof; then back to the front for the arm
//   GOLD     a curved, ragged front from the far shoulder to the pointing hand
//   BURST    on the closed mouth (clip still 770): from the HEART. The body is dust within 7 frames
//   THE ARM  STANDS ALONE FOR A FULL SECOND (h 230 .. 254), level in the frame (no roll), against the sky (the lens goes down under it), then goes, the hand last
//   THROUGH  the lens rises through the place where he stood, into the hanging gold
//   U-TURN   one turn to the LEFT, the way the hand pointed, 13 m in radius, behind the picture's plane: as it comes round THE HALDEN WALL stands in the frame whole,
//            90 m off, its crown against the sky, the gold falling between; then the run at his window. EXIT below.
import { HOLO, DEG, pyr, toPyr, holoPoint, FACE_AT } from '../plan.js';

const cl = x => Math.min(1, Math.max(0, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); }, lin = (h, a, b) => cl((h - a) / (b - a));
/** THE BEATS (h = the hologram's own frames, 24 a second). The bench has 336. HOLD: the stretches intro B may stretch (the lens only drifts there).
 *  THE CLIP: still = STILL0 + 1.1 h. STILL0 526 puts still 770 (mouth closed, the hand furthest out) at h 222 and the clip's last still (779) at h 230. */
// v11 holo5: (the owner, 1 Dec 11:40: THE BOARD IS A NORMAL SCREEN to h 108; THE LIFT IS 12 FRAMES, 108 .. 120, the blue figure a blink inside it (it fades 113 .. 118); from 119 the hologram is the
//  GOLD MANNEQUIN of act/mannequin.js. It was: lift 106, dep 110, depEnd 131, rise 14, own 110, barTop 110, boardGone 132, free 140, moteOut 158, gild 198, gilded 218. THE LENS IS NOT MOVED: it reads
//  lensLift / lensDep / lensFree / lensGild, the old numbers.)
export const BEAT = { out: 0, clear: 12, flat: 52, lift: 108, dep: 108, depEnd: 116, rise: 4, own: 108, barTop: 108, boardGone: 117, free: 117, moteOut: 130, /* v11 holobody3: (142 > 130; and blue0 125.5 > 108, blue1 130 > 110, manIn 128.5 > 110, manOn 136.5 > 126: NO BLUE STAGE (the owner, 1 Dec 20:30): the picture's own points go gold and the figure gathers as they arrive; `holo.noBlue=0` puts round 2's numbers back, in setKnobs) */ /* v11 holobody2: (was 130: the blue stage holds 12 frames longer; blue0 113.5 > 125.5, blue1 118 > 130, manIn 116.5 > 128.5, manOn 124.5 > 136.5) */ /* v11 owner10 holotrans2: (moteOut was 127: the embers live longer) */ /* v11 owner10 holotrans: (was depEnd 114, rise 5, boardGone 115, moteOut 120: the lift is 18 frames, 108 .. 126: act/lift.js) */ threeQ: 168, threeQEnd: 180, front: 204,
  lensLift: 106, lensDep: 110, lensFree: 140, lensGild: 198, blue0: 108, blue1: 110, mote0: 117, /* v11 holobody3 */ /* v11 holobody2 */ /* director 1 Dec 14:55: the face matters more than "points alone": the sculpted blue figure stays under the lift for its blink (holotrans2 had 109.4, 109.5) */ /* v11 owner10 holotrans2: (was 113.5, 118: the old sculpted blue figure does not draw under the lift's points: the ghost is the points alone) */ manIn: 110, manOn: 126, /* v11 holobody3 */ /* v11 holobody2 */ /* v11 owner10 holotrans: (was blue0 112, blue1 117, manIn 111.5, manOn 119.5) */ armOut: 186, armOutEnd: 204,
  gild: 219, gilded: 222, /* (gild: the old figure is not drawn then; act/gold.js's sparks need it at 1 by the burst) */ letGo: 222, bodyGone: 230, armGo: 254, gone: 266, through: 268, bankEnd: 304, end: 336, HOLD: [[52, 106], [168, 180]] };
export const STILL0 = 526, CELLS = 400;
/** THE SHELL of the burst (m/s, 1/s): its front stands v (1 - exp(-k a)) / k metres from the chest a seconds after BEAT.letGo */
export const SHELL = { v: 176, k: 1.15 };
/** the knobs (the bench: `--q "bench=holo&holo.arc=30"`; intro B: K.holo): how far round the lens goes (degrees off the figure's axis at its nearest view; ROUND 3: 38:
 *  the figure builder's "the face of light holds to about 45", less 7), the figure's turn towards the lens (0), the U-turn's radius (m), roll (degrees), side (-1 = LEFT) */
export const KNOB = { arc: 38, turn: 0, bankR: 13, bankRoll: 30, bankSide: -1 };
export const setKnobs = K => { if (K.noBlue === 0) Object.assign(BEAT, { blue0: 125.5, blue1: 130, manIn: 128.5, manOn: 136.5, moteOut: 142, mote0: 129 }); /* v11 holobody3: the old blue stage (with holo.wave0=124 for the pulse) */ for (const k of Object.keys(KNOB)) if (typeof K[k] === 'number') KNOB[k] = K[k]; TR = null; };

// ---- THE ENVELOPES ----------------------------------------------------------------------------------------------------------------------------------------------
const TINT = [1, 1, 1];
export function scoreAt(h, o = {}) { const B = BEAT;
  const boardGo = sm(lin(h, B.dep + 1, B.depEnd)), gild = lin(h, B.gild, B.gilded), rel = lin(h, B.letGo, B.gone), a = (h - B.letGo) / 24;
  o.h = h; o.pre = h < Math.max(B.depEnd + B.rise + 2, B.moteOut) /* v11 owner10 holotrans: (the lift's points live to B.moteOut) */ ? 1 : 0;                  /* uActPre: 1 while the cells' clock counts, 0 once everything is the figure's */
  o.front = o.pre ? -0.1 : 1.5; o.bar = 0; o.recede = 0;              /* (kept for whoever read them) */
  o.morph = sm(lin(h, B.dep + 2, B.free));                            /* 0 flat .. 1 the whole relief (for a part that does not use actRise) */
  o.dim = 0; /* v11 holo5: (no violet drain on the board: was sm(lin(h, B.lift, B.dep + 4))) */                              /* the ROOM on the board drains to violet (0 .. 1) */
  o.drain = 0; o.blueOut = lin(h, B.blue0, B.blue1); /* v11 holo5: (no turning to light on the board: was sm(lin(h, B.lift + 1, B.dep + 3)); blueOut: the blue figure and its light go) */                        /* the speaker's pixels turn to the hologram's light and get brighter (0 .. 1), BEFORE the cells leave */
  o.board = 1 - boardGo; o.boardGo = boardGo;                         /* the board: the share of its cells still on it, 1 .. 0 (from the face outwards) */
  o.moteOut = lin(h, B.mote0 /* v11 holobody3: (was B.free + 12) */ /* v11 holobody2: (the glitter holds with the blue figure: it thinned from 117) */, B.moteOut);                              /* the glitter the cells left on him thins out (0 .. 1) */
  o.charge = sm(lin(h, B.dep, B.free)) * (1 - sm(gild));              /* the figure stands free as light (0 .. 1: `light` may lift the body by it) */
  o.gild = gild; o.rel = rel;                                         /* gild: THE FRONT's progress 0 .. 1, LINEAR (the local gold is GLSL actGildAt(uv)); rel: the letting go, LINEAR (44 frames) */
  o.gold = sm(gild);                                                  /* how much of the body is gold, as one number (for pools and fans) */
  o.energy = sm(rel * 9) * (0.26 + 0.74 * Math.exp(-Math.max(0, a) / 0.9)) * (1 - sm(lin(h, B.gone + 30, B.gone + 90)));       /* gold light in the air (for pools): up with the burst, down over the run */
  /* THE BURST's light on everything (0 .. 1): two frames up, then a breath, for the canyon, the towers and the sky */
  o.burst = a < 0 ? 0 : Math.min(1, a * 12) * Math.exp(-Math.max(0, a - 1 / 12) / 0.34);
  o.core = a < 0 ? 0 : Math.min(1, a * 16) * Math.exp(-Math.max(0, a - 1 / 16) / 0.20);      /* the white-hot heart (0 .. 1) */
  o.shellR = a <= 0 ? 0 : SHELL.v * (1 - Math.exp(-SHELL.k * a)) / SHELL.k;
  { const rho = a <= 0 ? 1e9 : len(sub(tracks().POS(h), CHEST)); o.lensRho = rho; o.wave = a <= 0 ? (h >= 215.5 ? 0.004 : 0) /* v11 holoburst2: (a floor from h 215.5 so that act.js shows the veil for THE IN-BREATH's heart; gold.js's veil takes no city light from it before the burst) */ : Math.min(1, a * 10) * Math.exp(-Math.max(0, a - 0.1) / 0.42); }      // v11 holoburst: (o.wave is now THE CITY'S GOLD LIGHT, 0 .. 1, for act/gold.js's veil: two frames up, then a breath. It was the front passing the lens, drawn as a wash over the whole frame: gone)
  o.arm = sm(lin(h, B.letGo + 2, B.bodyGone)) * (1 - sm(lin(h, B.armGo, B.gone)));       /* THE ARM STANDS ALONE (0 .. 1): hold it brighter than anything else in the frame */
  { const g = Math.max(sm(gild), sm(lin(h, B.manIn, B.manOn))) /* v11 holo5: (the mast's slots and mist turn gold with the mannequin) */; TINT[1] = 1 - 0.34 * g; TINT[2] = 1 - 0.78 * g; o.tint = TINT; }
  o.turn = 0;
  o.beat = h < B.flat ? 'out' : h < B.lift ? 'flat' : h < B.free ? 'lift' : h < B.gild ? '3d' : h < B.through ? 'gold' : h < B.bankEnd ? 'bank' : 'exit'; return o; }
export const ignitionAt = h => 1, lockAt = h => 0, cleanAt = h => 0, outAt = h => 0;      /* (the board plays from the first frame; nothing locks; the gold needs no `out`) */

// ---- THE LENS ---------------------------------------------------------------------------------------------------------------------------------------------------
function hermite(X, Y) { const n = X.length, d = [], m = new Array(n); for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (() => { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); })();
  return x => { if (x <= X[0]) return Y[0] + (x - X[0]) * m[0]; if (x >= X[n - 1]) return Y[n - 1] + (x - X[n - 1]) * m[n - 1]; let i = 0; while (X[i + 1] < x) i++; const h = X[i + 1] - X[i], u = (x - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * Y[i + 1] + (u3 - u2) * h * m[i + 1]; }; }
const track = keys => { const X = keys.map(k => k[0]), n = keys[0][1].length, F = []; for (let c = 0; c < n; c++) F.push(hermite(X, keys.map(k => k[1][c]))); return h => F.map(f => f(h)); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], len = a => Math.hypot(a[0], a[1], a[2]), mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
const FP = toPyr(FACE_AT), EP = [0, 0, HOLO.D];      /* the face (the bridge of the nose) and the eye point, in the pyramid's own metres [r along R, y over the axis, n before the plane] */
/* THE FIGURE'S AXIS: from the face to the eye point (the lens that filmed them). Angles "off" are measured from it: [0, 0] is the speaker's own front. */
const AX = (() => { const d = sub(EP, FP); return [Math.atan2(d[0], d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2]))]; })();
/** the place `rho` metres from the face, `az` degrees to the side of the figure's axis (+ = the picture's right, the train's side) and `el` over it; O2 metres */
export const orb = (az, el, rho) => { const a = AX[0] + az * DEG, e = AX[1] + el * DEG; return pyr([FP[0] + rho * Math.sin(a) * Math.cos(e), FP[1] + rho * Math.sin(e), FP[2] + rho * Math.cos(a) * Math.cos(e)]); };
export const HERO_WINDOW = [0, 48.48, 76.0], TRAIN_WINDOW = [20, 12.0, 60.3];      /* (map.js HERO.centre; the carriage's south window on the bench: the rail's middle is z 62) */
const CHEST_OLD = holoPoint(0.595, 0.42, 2); void CHEST_OLD;      // v11 holoburst: (CHEST is now the mannequin's own core, defined after MAN_O below; it was this point of the clip's old body, 6 m off)
// v11 holo6: THE MANNEQUIN'S PLACE AND ITS POINTING ARM (act/mannequin.js reads these). Local metres: x along HOLO.R (the viewer's right), y up, z along HOLO.N (towards the eye point); the origin is the head's middle.
// THE ARM POINTS EXACTLY AT HIS WINDOW (HERO_WINDOW) and the lens flies along that line (the owner, 1 Dec 12:10).
export const MAN_O = [0, 1, 2].map(i => HOLO.C[i] + HOLO.R[i] * (HOLO.FACE[0] - 0.5) * HOLO.W + HOLO.U[i] * (HOLO.FACE[1] - 0.5) * HOLO.H + HOLO.N[i] * 3), MAN_SH = [-17, -14.8, -0.5], ARM_LEN = 37;
export const manWorld = p => [0, 1, 2].map(i => MAN_O[i] + HOLO.R[i] * p[0] + HOLO.U[i] * p[1] + HOLO.N[i] * p[2]);
export const CHEST = manWorld([0, -21, 0.6]);      // v11 holoburst: THE BURST'S HEART IS THE MANNEQUIN'S CORE (act.js gives it to the veil; act/gold.js floods from it)
export const ARM = (() => { const sh = manWorld(MAN_SH), d = sub(HERO_WINDOW, sh), L = len(d), dir = mul(d, 1 / L), dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return { sh, dir, toWin: L, local: [dt(dir, HOLO.R), dir[1], dt(dir, HOLO.N)] }; })();
/* THE RUN ALONG THE ARM: the lens is on the arm's own line from h RUN.h0 on, RUN.v metres a frame of h; it is `s` metres from the shoulder (the hand's tip is ARM_LEN); the exit (h 336) is RUN.exit m before the window */
// v11 holoburst: THE LENS FLIES JUST ABOVE AND BESIDE THE ARM (the owner: "the drone must follow / go through the arm, exactly in the arms direction"): RUN.off metres off the arm's own line (RUN_U up, RUN_SIDE to
//   the side the lens comes from), from RUN.h1 (it is over the shoulder then) to the wrist; over the hand it sinks into the line itself and is ON it from RUN.hOn to the exit: the exit pose is the same.
export const RUN = { h0: 264, v: 0.75, exit: 30, h1: 274, hOn: 331, off: [5.8, 3.3], sOff: [0, 29] }; export const runS = h => (ARM.toWin - RUN.exit) - (BEAT.end - h) * RUN.v, onArm = s => add(ARM.sh, mul(ARM.dir, s));
const RUN_U = (() => { const d = ARM.dir, u = [-d[0] * d[1], 1 - d[1] * d[1], -d[2] * d[1]], l = len(u); return mul(u, 1 / l); })(), RUN_SIDE = (() => { const d = ARM.dir, u = RUN_U; return [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; })();
/** the lens's place on its run along the arm at h (h >= RUN.h1): on the arm's line at runS(h), lifted off it by runOff */
export const runOff = h => { const s = runS(h), sEnd = runS(RUN.hOn), o = RUN.off[0] + (RUN.off[1] - RUN.off[0]) * cl((s - RUN.sOff[0]) / (RUN.sOff[1] - RUN.sOff[0])); return h >= RUN.hOn ? 0 : s <= RUN.sOff[1] ? o : RUN.off[1] * (1 - sm((s - RUN.sOff[1]) / (sEnd - RUN.sOff[1]))); };
export const runAt = h => { const o = runOff(h); return add(onArm(runS(h)), add(mul(RUN_U, 0.85 * o), mul(RUN_SIDE, -0.53 * o))); };
// v11 holoflight: the curve from the hold (the lens at the burst) to the run at h 302: a cubic whose last leg lies along the arm
// v11 holoflight2: THE LENS RIDES THE RAY (the owner, 1 Dec 18:30: "the camera should follow that light angle without diverging from it and go straight into the room"). The ray is the arm's own line from the
//   index fingertip (onArm(ARM_LEN)) to HERO_WINDOW. rayAt(h): on that line at runS(h), RAY_OFF m over it (so the ray is a line converging ahead, a little under the frame's middle). flyAt: ONE cubic from the
//   hold to the ray, its last leg along the ray from behind the fingertip (the hand is gone by then); it joins the ray at h FLY_J and the lens is on the ray from there to the exit and beyond.
export const RAY_OFF = 0.25, FLY_J = 318, rayAt = h => add(onArm(runS(h)), mul(RUN_U, RAY_OFF));
// v11 holoflight3: ON THE RAY FROM THE MOMENT THE RAY EXISTS (the director, 1 Dec 20:20: "change the HOLD, not the travel ... a clean cut at h 236 to the on-ray view is better than a swing"). At h RAY_CUT (236: the ray
//   leaves the fingertip) the lens CUTS from the hold in front of the figure to the ray's own line BEHIND the hand (7 m behind the wrist), RAY_OFF over it,
//   looking down the line at his window, and from there it only moves ALONG the line. No sideways move after h 236. THE EXIT (h 336) IS A NEW PLACE on the same line (14.6 m before the window; it was 30 m).
export const RAY_CUT = 236;
/* THE RIDE IS ONE CURVE IN SCREEN FRAMES (look 1: it crept behind the fingertip for fifty frames, the ray end-on and unseen, a dark wall with a dot). RIDE: [x, metres to his window], x = intro B's frame u - 738 (u 738 = h 254;
   pageX below is plan.js hOfU, inverted): it starts 7 m behind the wrist (look 2: at 2 m the hand was a wall of gold across the whole frame), follows the hand's light into the ray, is over the fingertip (36.45 m) by x 16 (page 87154) so that the ray lies under the lens to the window,
   and eases as the window fills; x 84 (u 822) is where intro B's way in leaves the line (introb/plan.js TAIL_B, which reads rideX too). */
const RIDE = [[57, 21.0], /* v11 holoflight4: (the ride begins at x 57 now, where the lens comes onto the line: were [-18, 56.0] .. [50, 18.5] from the cut at h 236; FROM x 70 THE KEYS ARE AS THEY WERE, so the last 24 frames, x 84 .. 108, are the same to the digit) */ [70, 11.6], [84, 7.9], [96, 3.9], [102, 1.5], [106, -0.2], [108, -1.0]] /* (from x 84: on down the SAME line, through his window at x 105.5 (page 87243) and 1 m into the room: intro B's N is 846 now) */, RIDE_F = hermite(RIDE.map(k => k[0]), RIDE.map(k => k[1])), WRX = 76 / 54;
export const pageX = h => h <= 254 ? h - 254 : h >= 254 + 12 + (WRX - 1) * 6 ? 12 + (h - (254 + 12 + (WRX - 1) * 6)) / WRX : (() => { const a = (WRX - 1) / 24; return (-1 + Math.sqrt(1 + 4 * a * (h - 254))) / (2 * a); })();
export const RIDE_END = 108, rideWin = x => RIDE_F(Math.min(x, RIDE_END)), rideX = x => { const w = rideWin(x); return add(onArm(ARM.toWin - w), mul(RUN_U, RAY_OFF * sm((w - 3) / 9))); } /* (the 0.25 m over the ray closes to nothing between 12 and 3 m before the window: the lens goes in ON the line) */, rideS = h => ARM.toWin - rideWin(pageX(h));
export const rideAt = h => rideX(pageX(h));
// v11 holoflight4 (the owner, 1 Dec 21:35: "Pause, then a flicker ... Let everything here become a silhouette except for the finger, and then let its ray be built from the finger ... and then we should follow the ray"):
//   NO CUT. h 222 .. HOLD0 the burst, as it was; HOLD0 .. MOVE0 THE PAUSE in the same wide view (the lens's place and aim are FROZEN as they stand at h 236, but for a drift of 3 cm a frame towards the hand): the flicker
//   (figure2.js), then the ray is built from the finger (trail.js RAY0 262 .. RAY1 276), seen from the side; from MOVE0 ONE curve (a cubic) over the fingertip onto the ray's line, joined at screen frame x XJ (22 m before
//   the window), the look sliding from the hold's aim to the beam's own direction; from XJ the ride (rideX), on the line.
export const HOLD0 = 236, MOVE0 = 276, XJ = 57;
const FLY_U = [[228, 0.0020], [234, 0.0050], [240, 0.0145], [246, 0.0380], [252, 0.0815], [258, 0.1355], [264, 0.1905], [270, 0.2475], [276, 0.3070], [282, 0.3700], [288, 0.4385], [294, 0.5155], [300, 0.6070], [306, 0.7310], [311, 0.8690], [315, 0.9535]];
export const flyAt = u => { const P0 = orb(26, -2, 62), J = rayAt(FLY_J), P2 = add(J, mul(ARM.dir, -18)), P1 = add(mix(P0, P2, 0.5), [0, 3, 0]), v = 1 - u;
  return [0, 1, 2].map(i => v * v * v * P0[i] + 3 * v * v * u * P1[i] + 3 * v * u * u * P2[i] + u * u * u * J[i]); };
const HEAD_TOP = HOLO.C[1] + (HOLO.FACE[1] + HOLO.HEAD[1] - 0.5) * HOLO.H + 1.0;      /* the crown's height (m) */
const ARM_AT = onArm(ARM_LEN * 0.90) /* v11 holoflight2: (the HAND, which alone stays: was the arm's middle, 0.55) */ /* v11 holo6: (the mannequin's arm: was holoPoint(0.20, 0.215, 5)) */, BOARD_AIM = [HOLO.C[0] + 0.5, HOLO.C[1] + 1.5, HOLO.C[2]];
let TR = null;
/* THE WALL stands at z 76 (in the pyramid's metres: n = 72.2 + 0.577 r): every key before the through keeps 6 m off its face (n <= 65 + 0.577 r). */
function tracks() { if (TR) return TR; const B = BEAT, A = KNOB.arc, R = KNOB.bankR, S = KNOB.bankSide, TH = B.through, BE = B.bankEnd;
  /* THE THROUGH: the place of his chest's left half, 9 m under the picture's middle; THE U-TURN: a half circle of R metres to the LEFT (S -1), behind the plane, sinking
     5 m; then the run at his window from 78 m, the exit 50 m before it */
  const T0 = [4, -9, 0], ctr = [T0[0] + S * R, 0, -5], bank = [], n = 8;
  for (let i = 1; i <= n; i++) { const u = i / n, th = u * Math.PI, p = [ctr[0] - S * R * Math.cos(th), T0[1] - 5 * sm(u), ctr[2] - R * Math.sin(th)]; bank.push([TH + 3 + (BE - TH - 3) * (0.62 * u + 0.38 * u * u), pyr(p)]); }
  const last = bank[bank.length - 1][1], toWin = sub(HERO_WINDOW, last), dW = len(toWin), exitP = add(last, mul(toWin, (dW - 50) / dW)), farP = add(last, mul(toWin, (dW - 36) / dW));
  const POS = track([[0, TRAIN_WINDOW], [8, [19.9, 12.9, 59.6]], [17, [25.5, 20.5, 59.0]], [28, orb(31, -21, 99)], [40, orb(30, -6, 98)],
    [B.flat, pyr([40, 3, 86])], [B.lensLift, pyr([33, 2.5, 82])],                                                  /* FLAT: level with the board's middle, 95 .. 88 m, 25 .. 22 degrees to its right */
    [B.lensFree, orb(12, -5, 68)],      /* (z 66.7: at orb(7, -5, 74) the lens stood 1.2 m from the wall's face, inside its galleries: SEVEN BLACK FRAMES, h 135 .. 141, in look 1) */ [B.threeQ, orb(A, -5, 60)], [B.threeQEnd, orb(A - 2, -4.5, 58)],      /* FIGURE: front-on, then ROUND to A degrees: the proof */
    /* v11 holo6: (was: [B.front, orb(9, -3, 66)], [B.letGo, orb(3, -2, 60)], [B.letGo + 14, pyr([3, -13, 49])], [B.armGo - 2, pyr([-3, -22, 35])], [TH, pyr(T0)], ...bank, [B.end, exitP], [B.end + 20, farP]: the through and the U-turn.)
       The lens stays on the figure's right (30 .. 26 degrees) while the arm goes out, so that the arm, which points at his window, goes to the picture's LEFT; after the burst it comes over where the chest was
       to the arm's own line behind the shoulder (h 264) and FLIES ALONG THE ARM, through the hand, straight at his window: no turn. */
    /* v11 holoburst: (was: [242, manWorld([-2, 4, 24])], [RUN.h0, onArm(runS(RUN.h0))], [288 ..], [312 ..]: over the chest in 20 frames at 60 m/s and then INSIDE the arm.)
       After the burst the lens comes over the pointing arm from its front, looking down on it (the arm alone), settles above and beside the shoulder (RUN.h1) and flies the arm's length just over it;
       over the hand it sinks into the arm's own line and is on it from RUN.hOn: the exit (B.end) is the same place, look and speed. */
    // v11 holoflight: THE LENS FROM THE BURST TO THE RUN (was: [243, [1, 89, 41]], [261, [-25, 91, 25]] and the run's keys from RUN.h1: up to 65 m/s and 8 degrees a frame, 87123 - 87138 a smear).
    //   It HOLDS on the standing arm (a drift of 5 m to h 242), then ONE curve (a cubic from the hold to the run's own line, arriving ALONG the arm from behind and above it) that joins the run at h 302,
    //   over the upper arm; from there the run is as it was (18 m/s, the exit pose the same to the last digit). FLY_U: how far along the curve at each key (it eases in and arrives at the run's speed).
    [B.front, orb(30, -3, 66)], [B.letGo, orb(26, -2, 62)], [RAY_CUT + 18, orb(24.6, -2, 60)], [RAY_CUT + 40, orb(24, -2, 59)]]);      // v11 holoflight3: (the hold only drifts, about 1 m by the cut; were FLY_U's curve to the ray and rayAt's keys from FLY_J: from RAY_CUT the lens is rideAt, in lensAt)
  const roll = KNOB.bankRoll * S;
  const LENS = track([[0, [17, 0]], [B.clear, [14, 0]], [34, [12.5, 0]], [B.lensLift, [12.5, 0]], [B.lensFree, [16, 0]], [B.threeQ, [24, 0]], [B.threeQEnd, [24, 0]], [B.front, [17, 0]], [B.letGo, [15, 0]], [B.armGo, [17, 0]], [TH - 2, [15, 0]], /* v11 holo6: (no banked turn: the keys TH + 8 .. BE + 6 with their roll are gone) */ [B.end, [18, 0]], [B.end + 20, [20, 0]]]);
  return (TR = { POS, LENS }); }
/** The lens at h: the record ../plan.js lensAt gives (O2 metres; src/open2/flight.js flightAt's shape) */
// v11 holoburst2: THE LENS HOLDS FOR THE BURST (the director, 1 Dec 16:14): from h 222 to 254 the lens's place and its look run on a slowed clock, hw = 222 + 32 s((h - 222) / 32), s(u) = 0.12 u + 2.64 u^3 - 1.76 u^4
//   (s(1) = 1, s'(1) = 1: it rejoins the track AT h 254 with the same place, look and speed; at 12 frames it has gone 2.3 frames' worth; it is fastest, 1.6 x the track, at h 246). Before 222 and from 254 hw = h: nothing after 254 is changed.
const holdW = h => { if (h <= 222 || h >= 254) return h; const u = (h - 222) / 32; return 222 + 32 * (0.12 * u + 2.64 * u * u * u - 1.76 * u * u * u * u); };
export function lensAt(h0) { const { POS, LENS } = tracks(), B = BEAT, TH = B.through, BE = B.bankEnd; h0 = Math.max(0, Math.min(B.end + 20, h0)); const h = holdW(Math.min(h0, HOLD0)) /* v11 holoflight4: (the aim's clock stands still from HOLD0) */, X0 = pageX(MOVE0), PH = x => { const p = POS(holdW(HOLD0)), d = sub(ARM_AT, p), l = len(d) || 1; return add(p, mul(d, 0.03 * (x - HOLD0) / l)); }, FLY = u => { const P0 = PH(MOVE0), J = rideX(XJ), P2 = add(add(J, mul(ARM.dir, -14)), mul(RUN_U, 2)), P1 = add(mix(P0, P2, 0.5), [0, 3, 0]), v = 1 - u; return [0, 1, 2].map(i => v * v * v * P0[i] + 3 * v * v * u * P1[i] + 3 * v * u * u * P2[i] + u * u * u * J[i]); },
    PW = x => x < HOLD0 ? POS(holdW(x)) : x < MOVE0 ? PH(x) : (() => { const X = pageX(x); if (X >= XJ) return rideX(X); const q = (X - X0) / (XJ - X0); return FLY(2.1 * q * q - 1.1 * q * q * q); })() /* v11 holoflight4: the hold, the curve onto the ray, the ride (was the cut at RAY_CUT) /* v11 holoflight3: THE CUT ONTO THE RAY at RAY_CUT */, pos = PW(h0), [focal0, roll] = LENS(h0), focal = h0 < HOLD0 ? focal0 : mix([LENS(HOLD0)[0]], [focal0], sm(lin(h0, MOVE0, MOVE0 + 30)))[0] /* v11 holoflight4: the lens does not zoom in the pause */;
  const ha = h0 - 0.25, hb = h0 + 0.25 /* v11 holoflight4: (no cut any more) */, a = PW(ha), b = PW(hb), v = mul(sub(b, a), 24 / (hb - ha)), sp = len(v);
  /* WHAT IT LOOKS AT. Out of the window: the yard; then THE WHOLE BOARD; with the morph, THE FIGURE, framed so that the crown stands at 0.80 of the way from the
     frame's middle to its top whatever the distance and the focal length (he towers; the city is at his chest); in the gold the frame leans 20 m to the pointing arm;
     while the arm stands alone and goes, the forearm; then its own way through him; in the turn, the Halden wall high up (its crown and the sky), down to his window. */
  const yard = [-6, 26, 30], wB = sm(lin(h, 8, 40)), wF = sm(lin(h, B.lensDep, B.lensFree - 6));
  const dh = Math.hypot(pos[0] - FACE_AT[0], pos[2] - FACE_AT[2]), fig = [FACE_AT[0], pos[1] + dh * Math.tan(Math.atan2(HEAD_TOP - pos[1], dh) - 0.80 * Math.atan(10.125 / focal)), FACE_AT[2]];
  let look = mix(mix(yard, BOARD_AIM, wB), fig, wF);
  { const wA = sm(lin(h, B.lensGild - 12, B.lensGild + 6)); if (wA > 0) look = add(look, mul(HOLO.R, -20 * wA)); }
  { const wArm = sm(lin(h, B.letGo + 5, B.letGo + 18)); if (wArm > 0) look = mix(look, ARM_AT, wArm); }
  const XX = pageX(h0), wOn = sm(lin(h0, 276, 298)); if (wOn > 0) { const tw = mix([38], [2], lin(h0, 278, 306))[0] - 42 * sm(lin(XX, X0 + 18, XJ - 2)); look = mix(mix(look, onArm(ARM.toWin - tw), wOn), add(pos, mul(ARM.dir, 60)), sm(lin(XX, XJ - 6, XJ))); }      // v11 holoflight4: THE LENS AND ITS AIM STAND STILL WHILE THE RAY IS BUILT (h 262 .. 280: the first finals panned after its head and the ray was built inside a whip of blur); from h 276 the aim goes down the ray after it, from the fingertip to his window (h 306: his window is outside the wide view), from MOVE0 the aim slides on through the window as the lens comes round (the beam stays through the frame's middle), and is the beam's own direction when the lens joins the line (was: from the cut the look is along the ray)
  const d = sub(look, pos), l = len(d) || 1, dir = mul(d, 1 / l), wE = h0 >= MOVE0 ? sm(lin(XX, X0, XJ)) : 0 /* v11 holoflight4: (the focus stays on the hand's distance in the pause and goes to his window with the look) */, fo = mix([len(sub(mix(BOARD_AIM, FACE_AT, wF), pos))], [len(sub(HERO_WINDOW, pos))], wE)[0], focus = Math.max(2, fo);
  return { pos, look, roll: roll * DEG, focal, fstop: 5.6, focus, focusOn: add(pos, mul(dir, focus)), near: 0.1, far: 3000, speed: sp, v, dir, h: h0 }; }
/** [azimuth, elevation] of a place off the FIGURE's axis, seen from the face (degrees), and its distance from the face */
export function offFigure(pos) { const d = sub(toPyr(pos), FP); return [(Math.atan2(d[0], d[2]) - AX[0]) / DEG, (Math.atan2(d[1], Math.hypot(d[0], d[2])) - AX[1]) / DEG, len(d)]; }
/** THE EXIT (for the integrator and intro B): the lens at BEAT.end, heading for his window; beyond it lensAt goes on for 20 frames on the same line */
export const exitPose = () => { const L = lensAt(BEAT.end); return { h: BEAT.end, pos: L.pos, look: L.look, focal: L.focal, roll: L.roll, speed: L.speed, v: L.v, toWindow: len(sub(HERO_WINDOW, L.pos)) }; };
export const FACE = { at: FACE_AT, pyr: FP, axis: AX.map(x => x / DEG) };
