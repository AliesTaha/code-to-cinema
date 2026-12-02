// plan.js (v11 introB; THE CAMERA BUILDER'S FILE: the architect's blockout, re-flown by the camera builder, round 1: lab/v11/introB/camera/README.md). INTRO B's INSERT: ITS CLOCKS AND ITS LENS. Pure numbers (no
// three: node tools load this file). donutplan.js hands its worldFrame, worldRate and lensAt to this file while the switch is on (cut.js INTROB_ON); donutplan.js's
// carAt, toO2, frameOfPage, uOfPage and its DEBUGGING LENS (?k={"introB":1,"donut":{"cam":[px,py,pz, lx,ly,lz, focal]}}: a lens that stands still in the first
// car's frame) work as they do for the subway insert.
//
// The insert is IB.N = 408 frames of screen time, u = 0 .. 408 (page time IB.a + u / 24). THREE clocks run in it:
//   u               the screen's own: the lens; the clip on the screens (the voice is never slowed: cut.js)
//   worldFrame(u)   the frame of the opening flight that the PLACE stands at (the train on the rail, the files in the yard, the rain, the lamps): IB.J1 (170) -> IB.J2
//                   (200) in the 408: the world is in SLOW MOTION, a twentieth of its rate in the cars and while the lens hangs before the billboard; it leaves the
//                   flight at the flight's own rate, 1, and is back at 1 at the join
//   perfClock(u)    the frames of PERFORMANCE the riders have played (their hands, the sway, the straps, the lights going by in the glass: donut.js poseAll): at
//                   rate 1 until the lens is in, then SLOWED WITH THE WORLD (PERF_SLOW: the blockout's 0.30) so that a thumb takes a second to cross the glass
// THE CAR'S FRAME (donutplan.js, donut.js): x along the first car (+x = its rear: the train runs towards -x), y up from the rail's top (O2 y = 10.2), z across
// (+z = north, the wall's side); the second car's own x is this less PITCH (12.2).
//   lensAt(u) -> the same record as flight.js flightAt gives (O2 metres), C1 with the flight at both ends: at u = 0 it is flightAt(J1 / 24) with its velocity and the
//   turning of its look; at u = N it is flightAt(J2 / 24) likewise.
// WHAT THE CAMERA BUILDER MAY CHANGE: every key below. WHAT IS THE CONTRACT (cut.js; ask the integrator): N, J1, J2, V, the windows IB.W (in each the screen is the
// subject: sharp, large, its speaker's lips readable), HERO's places (laptop.js and phone.js seat their riders there) and IB.BB (billboard.js builds it there).
import { IB } from './cut.js';
import { ENTRY, entryW } from '../cellin.js';      // v11 holoentry
import * as FL from '../flight.js';
import { TRAIN2 } from '../swarm/paths.js';
import { clamp, lerp, DEG, add, sub, mul, len, hermite, track1, track3 } from './kit.js';
// v11 introB metro, round four: (the hologram's own lens: src/open2/holo/plan.js; its act's score installs itself there when the page builds it)
import * as HP from '../holo/plan.js';

export const N = IB.N, J1 = IB.J1, J2 = IB.J2, PITCH = TRAIN2.pitch, BEAT = IB.BEAT;
/** THE TWO RIDERS and their screens, the first car's frame (laptop.js / phone.js put them exactly here; donut.js RIDERS: the laptop's is seed 24, the phone's seed 31):
 *    laptop   on the north bench of the first car at x 3.10, facing south; the seat on its left (x 1.9 .. 2.7) is EMPTY: the lens hangs there, over its left shoulder
 *    phone    on the cross seat by the second car's door (the first car's x 7.60, z 0.84), facing the rear; the lens comes over its left shoulder (from the aisle) */
export const PHX = -2.9;      // v11 introB metro, round seven: where the phone's rider sits on the second car's north bench
export const HERO = {
  laptop: { seed: 24, car: 0, seat: [3.10, 0.30, 0.985], screen: [3.10, 1.06, 0.62], head: [3.10, 1.52, 0.90] },
  phone: { seed: 31, car: 1, seat: [PITCH + PHX, 0.30, -0.985], screen: [PITCH + PHX - 0.02, 1.34, -0.53], head: [PITCH + PHX, 1.52, -0.90] },
};
/** v11 introB camera: WHERE THE LENS HANGS in each of the two windows (the first car's frame): [at the window's first settled frame, at its last]. laptop.js and
 *  phone.js may read these to turn a screen a few degrees to the lens, to keep a hand or a helmet out of its line, and to light for it (hooks.js gives s.lp too). */
const K_ROLL = 7;      // (the lens's bank in the phone's window: the phone lies across the lens's line, the bank levels it in the frame)
// v11 introB metro, ROUND SEVEN (the director, 11:37: "if no lens gives it, change the WORLD behind them"):
//   THE LAPTOP: the lens is LOWER beside the rider's shoulder (1.33 m, it was 1.49) and looks less steeply down: behind the screen the aisle, the pole, the legs of the one
//               who stands there and, in the top of the frame, the one on the bench opposite with its lit phone (riders.js seats it there).
//   THE PHONE:  its rider now sits on the NORTH BENCH of the second car (x -2.9), its back to the glass, the phone up before its chest in its left hand; the lens is beside
//               its left shoulder, level with the phone: behind the phone the aisle, the one opposite with its own lit screen, and the south windows with the yard going by.
export const HOLD = {
  laptop: [[2.64, 1.34, 0.97], [2.76, 1.31, 0.97]],
  // v11 introB metro, ROUND TEN (the owner, 1 Dec 14:50: "the person who holds the phone ... should just mirror him. He should be sitting on the left"): the phone's rider
  // sits on the SOUTH bench (the lens's LEFT; the laptop's is on the north, its right): round seven's set-up mirrored across the aisle.
  phone: [[PITCH + PHX - 0.48, 1.50, -1.00], [PITCH + PHX - 0.43, 1.485, -0.99]],      // (higher and further out than the first try, g1 of 11:45: its own shoulder covered the phone's foot)
};
/** v11 introB camera: what the lens AIMS AT in the two windows: the middle of the PICTURE as laptop.js and phone.js draw it (measured in stills of 30 Nov 19:40:
 *  the laptop's player window sits up and left of the lid's middle; the phone lies on its side in both hands, lower and nearer the aisle than HERO.phone.screen) */
export const AIM = { laptop: [3.07, 1.09, 0.59], phone: [PITCH + PHX - 0.07, 1.34, -0.48] /* (round ten: aimed 7 cm to the phone's right: the screen sits left of the frame's centre, the laptop's mirror) */ /* v11 introB metro, round six: (the phone is held further to the aisle: riders.js `at`) */, phone2: [PITCH - 2.20 + 0.29, 1.70, -0.12], tablet: [2 * PITCH - 4.60 + 0.19, 0.975, 0.84] };
// v11 introB metro, ROUND THREE: THE THIRD SCREEN IS A TABLET in the hands of a small unit on the cross seat of a THIRD car (its own x -4.60, z 0.84, facing the rear): the lens hangs
// over its left shoulder, and the tablet is turned square to it (donut.js `tablet`; riders.js seats it). The phone at the strap is gone.
// v11 introB metro, ROUND SIX: from across the aisle and LOW (it was over the helmet, looking down at the seat: a flat green field): behind the tablet the north wall and
// its window, the yard's lights going by in the glass. The lens aims above the tablet (AIMT): the tablet sits in the lower half of the frame, the window over it.
// (round seven: STEADY (a drift of 3 cm along the car, no rise), a little under the tablet looking up: the tablet 30 % of the frame's width, the window in its top quarter;
//  aimed 5 cm to the tablet's far side so that the unit's helmet stands at the frame's edge)
// v11 introB metro, ROUND TEN (the owner: "I don't like this child at all ... the third is going to be one of these monitors up top ... in the center, up top here, before it
// leaves the subway"): THE THIRD DWELL IS THE THIRD CAR'S MIDDLE HUNG MONITOR (riders.js hangs three in each car: this one at x -0.92 of its car, its middle 2.47 m over
// the rail; the face that looks up the car). The lens is on the aisle's centre line, rising 9 cm and closing from 2.15 to 1.65 m: the monitor grows to a third of the
// frame's width (32 mm), dead centre and high; under it the car's length and its riders. MON: the monitor's middle. The small unit and its tablet are gone.
export const MON = [2 * PITCH - 0.92 - 0.027, 2.47, 0];
export const HOLDT = [[MON[0] - 2.15, 1.66, 0], [MON[0] - 1.65, 1.75, 0]], AIMT = [MON[0], 2.19, 0];
// v11 introB metro: THE THIRD SCREEN: one on its feet at a strap in the second car (its own x -2.20, z -0.27, facing the rear), its phone in its right hand: the lens
// hangs over its right shoulder for five seconds, then goes out by the open light beside it. riders.js stands it there.
export const HERO3 = { seed: 43, car: 1, stand: [-2.20, -0.27], yaw: 90 };
export const HOLD3 = [[PITCH - 2.20 - 0.36, 1.97, 0.12], [PITCH - 2.20 - 0.20, 1.94, 0.10]];
export const PLACE = { winIn: [-2.9, 1.70, -1.27], winOut: [2 * PITCH - 1.45, 1.70, -1.27], outDir: [-0.10, 0.10, -0.99] };      // (round three, 23:17: the way out is a SOUTH window of the third car: the lens's left)      // (donutplan.js's own two lights: the way in, the way out)

// ---- the world's clock ---------------------------------------------------------------------------------------------------------------------------------------
// (to 20 as the subway insert has it; in the cars a twentieth; all but still before the billboard (the rain hangs, the train slides under the lens); it picks up
// again as the lens dives for the billboard's face (384 on) and is back at 1 at the join)
const WF = track1([[0, J1], [8, J1 + 6.3], [20, J1 + 8.8], [140, J1 + 11.3], [320.5, J1 + 15.0], [BEAT.out, J1 + 17.45], [BEAT.holoEnd, J1 + 27.5], [N - 5, J1 + 35], [N, J1 + 40]], 1, 1);      // v11 holoflight3: THE PLACE'S CLOCK STOPS SHORT OF THE FLIGHT'S LAST FRAMES (was [N - 5, J2 - 5], [N, J2]: with J2 240 the place ran into the flight's cold end state by u 827 and his window went from warm to cold blue in six frames, 87227 - 87233: look 2); the cut to the cell follows, nothing joins the flight any more      // (round four: the place all but stands while the hologram plays: 0.03 of its rate, the swarm's own; then up to the flight's 226)      // (the lens goes WEST after the window: the train, which runs west, goes with it)      // v11 introB metro: (round three)
export const worldFrame = u => (u <= 0 ? J1 + u : u >= N ? J2 + (u - N) : WF(u)[0]);
export const worldRate = u => (u <= 0 || u >= N ? 1 : WF(u)[1]);
// ---- the riders' clock: A SPEED RAMP OF THE WORLD IN THE CARS ----------------------------------------------------------------------------------------------------
// v11 introB camera: the frames of performance the riders have played (hands, thumbs, the sway, the straps, the lights going by in the glass: donut.js poseAll runs
// ALL of them on this one clock). UP TO u = 128 IT IS THE BLOCKOUT'S, TO THE DIGIT (laptop.js keys its acting on it: 31.8 at u 40, 58.2 at u 128): real until the
// lens is in, then PERF_SLOW. AFTER 128 the rate has a rise added: up to PERF_SLOW + PERF_DASH in the dash through the door (the lens is quick there and the riders
// pick up with it, as a speed ramp does), PERF_SLOW again all through the phone's window (158 .. 228), up a little as it leaves. The clip on the screens is NEVER slowed.
export const PERF_SLOW = 0.30, PERF_DASH = 0.40;
const PF = track1([[0, 0], [20, 20], [34, 30], [BEAT.out, 30 + (BEAT.out - 34) * PERF_SLOW], [N, 30 + (BEAT.out - 34) * PERF_SLOW + (N - BEAT.out) * PERF_SLOW]], 1, PERF_SLOW);
const PB = track1([[0, 0], [138.5, 0], [147.5, PERF_DASH], [154, PERF_DASH], [170, 0], [253.5, 0], [270.5, PERF_DASH], [308, PERF_DASH], [325.5, 0], [462, 0], [484, 0.30], [N, 0.30]], 0, 0);      // v11 introB metro: (round three: the riders pick up while the lens travels the second car)
const PT = (() => { const h = 0.125, n = Math.round(N / h), a = new Float64Array(n + 1); for (let i = 1; i <= n; i++) { const u0 = (i - 1) * h; a[i] = a[i - 1] + h * (PB(u0)[0] + 4 * PB(u0 + h / 2)[0] + PB(u0 + h)[0]) / 6; } return { h, n, a }; })();
const dash = u => { const x = u / PT.h, i = Math.min(PT.n - 1, Math.floor(x)); return PT.a[i] + (PT.a[i + 1] - PT.a[i]) * (x - i); };
export const perfClock = u => (u <= 0 ? u : PF(Math.min(u, N))[0] + dash(Math.min(u, N)));
export const perfRate = u => (u <= 0 ? 1 : PF(Math.min(u, N))[1] + PB(Math.min(u, N))[0]);

// ---- the car ------------------------------------------------------------------------------------------------------------------------------------------------
export const carAtFrame = f => [TRAIN2.carX(0, f), TRAIN2.y, TRAIN2.z];
export const carAt = u => carAtFrame(worldFrame(u));
const carVel = u => { const h = 0.25, a = carAt(u - h), b = carAt(u + h); return mul(sub(b, a), 1 / (2 * h)); };

// ---- the lens's path ------------------------------------------------------------------------------------------------------------------------------------------
let PLAN = null;
function plan() { if (PLAN) return PLAN;
  const st = f => { const c = FL.flightAt(f / 24), h = 0.25, a = FL.flightAt((f - h) / 24), b = FL.flightAt((f + h) / 24), ang = q => { const e = sub(q.look, q.pos), m = len(e); return [Math.atan2(e[0], e[2]) / DEG, Math.asin(e[1] / m) / DEG]; }, A = ang(a), B = ang(b);
    return { c, v: mul(sub(b.pos, a.pos), 1 / (2 * h)), ang: ang(c), dang: [(B[0] - A[0]) / (2 * h), (B[1] - A[1]) / (2 * h)], droll: (b.roll - a.roll) / (2 * h) / DEG }; };
  const S1 = st(J1), S2 = st(J2), LS = AIM.laptop, PS = AIM.phone, TA = AIMT, OUT = BEAT.out, BB = IB.BB.c, B = BEAT;
  // v11 introB camera (round 1). IN THE CARS (the first car's frame), u = 20 .. OUT:
  //   20 .. 34   in by the broken light, a left turn, down the aisle on its north side (the one who reads at a strap stands on the south side)
  //   34 .. 46   round the back of the lid of the one who types on the north bench and into the empty seat on its left: the screen turns to the lens as "Today" is said
  //   46 .. 128  THE LAPTOP: over its left shoulder, beside its helmet (the helmet is out of the frame's right edge: the lens is level with it, not behind it), 0.6 m
  //              from the screen; a drift of 0.2 m along the bench and a slow push (38 -> 44 mm): it never stops, and it does not leave before 130 (frame 128 is sharp)
  //   128 .. 152 up and back into the aisle, STRAIGHT down it (the lens looks along the car's axis from 138 to 147: the doorway is a doorway, its two posts go by
  //              evenly), the open door (144), the gangway
  //   152 .. 158 over the back of the cross seat to the left shoulder of the one with the phone
  //   158 .. 230 THE PHONE: beside its helmet on the aisle's side, 0.42 m from the glass, 55 -> 60 mm, a drift of 0.08 m; it does not leave before 232 (frame 230 is sharp)
  //   230 .. 247 past the sleeper and out by the second car's open light
  const vIn = [0.10, 0.012, 0.22], WO = PLACE.winOut, OD = PLACE.outDir, onAxis = s => [WO[0] + OD[0] * s, WO[1] + OD[1] * s, WO[2] + OD[2] * s], vOut = [OD[0] * 0.30, OD[1] * 0.30 + 0.01, OD[2] * 0.30];
  const LOC = track3([[20, PLACE.winIn], [24, [-2.45, 1.78, -0.45]], [28, [-1.60, 1.86, 0.12]], [31, [-0.60, 1.86, 0.30]], [34, [0.55, 1.82, 0.36]], [38, [1.50, 1.72, 0.52]], [42, [2.22, 1.58, 0.80]], [46, HOLD.laptop[0]], [140, HOLD.laptop[1]],
    [144.5, [2.84, 1.60, 0.56]], [147.5, [3.45, 1.70, 0.08]], [151.5, [4.55, 1.58, 0.0]], [155, [5.50, 1.52, 0.0]], [159.5, [6.50, 1.54, 0.0]], [164.5, [7.75, 1.56, -0.52]], [170, HOLD.phone[0]], [258, HOLD.phone[1]],
    // v11 introB metro: up out of the cross seat, down the aisle to the right shoulder of the one at the strap (248 .. 362: THE SECOND PHONE), out by the open light
    [264, [9.45, 1.62, -0.50]], [272, [10.6, 1.58, 0.40]], [283, [12.3, 1.56, 0.44]], [291, [13.8, 1.54, 0.50]] /* v11 introB metro, round seven: (past the one who stands at x 13.8, z -0.30, BESIDE its shoulder: it flew at its chest) */, [301, [15.6, 1.52, 0.18]], [310.5, [17.0, 1.52, 0.0]], [315.5, [17.95, 1.52, 0.0]], [320.5, [19.3, 1.58, 0.0]], [328, HOLDT[0]], [462, HOLDT[1]], [469.5, [22.05, 1.74, -0.06]], [476.5, [22.45, 1.71, -0.50]], [481, [22.72, 1.70, -0.94]], [OUT, WO]], vIn, vOut);
  const pIn = add(carAt(20), PLACE.winIn), vInW = add(carVel(20), vIn), lOut = LOC(OUT), pOut = add(carAt(OUT), lOut.p), vOutW = add(carVel(OUT), vOut);
  // up from the yard, over the parapet and in (the subway insert's own way)
  const A = track3([[0, S1.c.pos], [6, [pIn[0] + 0.72, 4.75, 55.7]], [12, [pIn[0] + 0.42, 8.95, 58.35]], [16, [pIn[0] + 0.16, 11.12, 59.6]], [20, pIn]], S1.v, vInW);
  // v11 introB metro: out of the second car's window, and up the face to the flight (no billboard)
  // v11 introB metro, round two: THE BILLBOARD. Out of the window and it rises BACKWARDS over the train, looking up at the wall: the billboard comes square (B.wide: three
  // quarters of the frame's width, 24 mm). It holds; from B.push it goes in (a short move and the lens 24 -> 34 mm) until the picture IS the frame (B.clean .. B.cleanEnd: the lens
  // stands square, 16.79 m before the face: HBC); back out to B.pulled; holds until the last word; B.dive: a swoop down and in, and up the face into the flight's frame J2.
  // ROUND THREE: the field is 44 x 25 m. THE REVEAL: out of the window LOW, and it tilts up at once: the screen stands over the train and fills the view (OUT + 8); then it
  // falls back and up, over the train, over the viaduct, to 39 m before it (B.wide: the whole of it, the train under its foot, 18 mm); in (B.push) to HBC, square, 23.45 m
  // before its middle, 19 mm: the picture IS the frame; back; the dive goes 35 m to the dark face and up it.
  // THE OWNER'S CHOREOGRAPHY (23:02, 23:17, 23:20, 23:24). ONE LEFT-HAND ARC from the third car to the wall:
  //   OUT          out by a LEFT (south) window of the third car, heading south
  //   OUT .. wide  it bears left (west) and rises over the line: the billboard stands ahead, south of the line and west of the lens, the yard, the city and the sky behind it
  //   wide .. blank it HOLDS on the billboard (12 mm), creeping 5.5 m towards it in 11.5 s; the speech ends; the billboard goes dark (the swarm `holo`: flat, 3D, gold)
  //   dive (= blank) STRAIGHT ON, through where the gold falls, 14 m in 26 frames
  //   turn         ONE banked turn to the LEFT (north): THE HALDEN BUILDING's wall comes into the frame, his window over the lens; on to the flight's frame J2 at its foot
  // It never stops and never backs. (The clean full-frame beat is out: 23:20.)
  // (the yard's gallery of racks and its trusses stand south of the line from z 58 down, up to about y 30: the lens climbs steeply beside the train and holds OVER the line)
  const HB0 = [BB[0] + 21.0, BB[1] + 0.5, BB[2] + 15.0], HB1 = [BB[0] + 16.5, BB[1] + 0.5, BB[2] + 13.0], TH = [BB[0] + 9.5, BB[1] - 1.0, BB[2] + 8.5];
  const F = track3([[OUT, pOut], [OUT + 10, [pOut[0] - 0.9, 21.0, 61.6]],      /* (round four: straight up over the car's own roof: the yard's crane jib stands south of the line) */ [OUT + 26, [HB0[0] + 4.5, HB0[1] - 9.0, HB0[2] - 0.4]], [B.wide, HB0], [B.blank, HB1], [B.turn, TH], [B.turn + 12, [BB[0] + 5.8, BB[1] - 4.0, BB[2] + 11.5]], [B.turn + 24, [BB[0] + 5.6, BB[1] - 11.0, BB[2] + 16.5]], [N - 6, [-0.5, 21.2, 67.9]], [N, S2.c.pos]], vOutW, S2.v);
  const pos = u => (u <= 20 ? A(u) : u < OUT ? (() => { const l = LOC(u); return { p: add(carAt(u), l.p), v: add(carVel(u), l.v) }; })() : F(u));
  // where it looks: keys of two angles (yaw: 0 = +z, + = towards +x; pitch), found from a target in the first car's frame (c), in O2 metres (w), or given
  const LK = [[8, { c: [-2.9, 1.82, -1.3] }], [13, { c: PLACE.winIn }], [17, { c: [-2.8, 1.72, -0.9] }], [20, { c: [-2.3, 1.80, 0.7] }], [24, { c: [-1.2, 1.66, 0.62] }], [29, { c: [1.2, 1.50, 0.40] }], [35, { c: [2.9, 1.25, 0.66] }], [40, { c: [LS[0], LS[1] + 0.04, LS[2] + 0.04] }], [45, { c: LS }], [140, { c: LS }],
    [146.5, { c: [4.9, 1.34, 0.06] }], [150.5, { c: [7.6, 1.44, 0.0] }], [154, { c: [9.6, 1.46, 0.0] }], [158, { c: [10.4, 1.40, 0.0] }], [163.5, { c: [9.0, 1.34, -0.50] }], [169, { c: PS }], [170, { c: PS }], [214, { c: PS }], [258, { c: PS }], [265.5, { c: [11.6, 1.50, 0.20] }], [279, { c: [14.0, 1.42, -0.12] }] /* (the one who stands, and the phone it reads) */, [292, { c: [16.5, 1.46, 0.0] }], [305.5, { c: [21.0, 1.60, 0.0] }], [316.5, { c: [22.6, 1.95, 0.0] }], [325.5, { c: TA }], [328, { c: TA }], [395, { c: TA }], [462, { c: TA }] /* v11 introB metro, round seven: (aimed exactly from the first frame of the hold: the angle of 325.5 was the lens's of 325.5, and the picture crept for two seconds) */, [471, { c: [22.6, 1.66, -1.0] }],
    [478.5, { c: onAxis(0.5) }], [OUT, { c: add(onAxis(1.6), [0, 1.15, 0]) }] /* v11 introB metro, round five: (it is already looking up as it passes the glass) */, [OUT + 5, { w: [pOut[0] - 3, 40, 52] }], [OUT + 12, { w: [BB[0] + 10, BB[1] + 8, BB[2] + 4] }], [OUT + 24, { w: BB }], [B.wide, { w: BB }], [B.blank, { w: BB }], [B.turn - 8, { w: [BB[0] + 1, BB[1] - 3, BB[2] + 2] }],
    [B.turn + 8, { w: [BB[0] + 3, BB[1] - 4, BB[2] + 24] }], [B.turn + 22, { w: [0.5, 30, 76] }], [N - 5, { yaw: S2.ang[0] + 1.5, pitch: S2.ang[1] - 2.5 }]];
  const AK = [[0, S1.ang]]; for (const [u, k] of LK) { let a; if (k.yaw !== undefined) a = [k.yaw, k.pitch]; else { const p = pos(u).p, q = k.w || add(carAt(u), k.c), d = sub(q, p), l = len(d); a = [Math.atan2(d[0], d[2]) / DEG, Math.asin(d[1] / l) / DEG]; }
    const last = AK[AK.length - 1][1]; while (a[0] - last[0] > 180) a[0] -= 360; while (a[0] - last[0] < -180) a[0] += 360; AK.push([u, a]); }
  { const a = S2.ang.slice(), last = AK[AK.length - 1][1]; while (a[0] - last[0] > 180) a[0] -= 360; while (a[0] - last[0] < -180) a[0] += 360; AK.push([N, a]); }
  const YAW = hermite(AK.map(k => k[0]), AK.map(k => k[1][0]), AK.map((k, i) => (i === 0 ? S1.dang[0] : i === AK.length - 1 ? S2.dang[0] : undefined)));
  const PIT = hermite(AK.map(k => k[0]), AK.map(k => k[1][1]), AK.map((k, i) => (i === 0 ? S1.dang[1] : i === AK.length - 1 ? S2.dang[1] : undefined)));
  // (+ = it banks to its LEFT, as the flight's)
  const ROLL = track1([[0, S1.c.roll / DEG], [10, -3], [20, 7], [25, 15], [32, 3], [40, -5], [47.5, -1], [140, 1.5], [146, 5], [153.5, 0], [156.5, 0], [163.5, 4], [170, 0], [258, 0], [270.5, 2], [283, 0], [320.5, 2], [328, 0], [462, 0], [475, 8], [OUT, 9], [OUT + 12, 14], [OUT + 30, 6], [B.wide, 0], [B.blank, 0], [B.turn - 6, 6], [B.turn + 6, 22], [B.turn + 20, 12], [N - 8, 3], [N, S2.c.roll / DEG]], S1.droll, S2.droll);
  const FOCAL = track1([[0, S1.c.focal], [34, 20], [46, 38], [140, 44], [148.5, 20], [159.5, 20], [170, 50], [258, 56], [268, 22], [313, 22], [328, 31], [462, 32], [473, 20], [OUT + 30, 14], [B.wide, 12], [B.blank, 13], [B.turn, 15], [N, S2.c.focal]], 0, 0);
  const FSTOP = track1([[0, S1.c.fstop], [20, 2.8], [30, 4], [44, 5.6], [140, 5.6], [147.5, 4], [161.5, 4], [170, 5.6], [258, 5.6], [270.5, 4], [315.5, 4], [328, 5.6], [462, 5.6], [475, 4], [OUT, 4], [OUT + 14, 2.8], [B.wide, 5.6], [B.blank, 5.6], [N, S2.c.fstop]], 0, 0);
  const NEAR = track1([[0, S1.c.near], [12, S1.c.near], [18, 0.03], [OUT - 2, 0.03], [OUT + 8, S2.c.near], [N, S2.c.near]], 0, 0);
  // what is held sharp: metres along the axis (a number), or the distance to a place of the car (c) or of the world (w)
  const FK = [[0, S1.c.focus], [8, { c: PLACE.winIn }], [16, { c: PLACE.winIn }], [20, 1.3], [28, 1.6], [36, { c: LS }], [44, { c: LS }], [140, { c: LS }], [146.5, 1.8], [153.5, 2.6], [161.5, { c: PS }], [169, { c: PS }], [258, { c: PS }], [265.5, 1.6], [293, 2.4], [313, 1.8], [323, { c: TA }], [462, { c: TA }], [473, 1.3], [OUT, 1.6],
    [OUT + 14, 7], [OUT + 30, { w: BB }], [B.blank, { w: BB }], [B.turn, 9], [N - 10, 7], [N, S2.c.focus]].map(([u, k]) => [u, typeof k === 'number' ? k : Math.max(0.05, len(sub(k.w || add(carAt(u), k.c), pos(u).p)))]);
  const FOCUS = track1(FK, 0, 0);
  return (PLAN = { pos, YAW, PIT, ROLL, FOCAL, FSTOP, NEAR, FOCUS, S1, S2 }); }

/** The lens u frames into the insert (a real number), O2 metres: the record flight.js flightAt gives. */
/** v11 introB metro, round four: THE HOLOGRAM'S FRAME for a state of index.js (null: it is not drawn): h = u - H0 from a second before the lens leaves the train */
// v11 introB metro, round five: h is u - H0 up to h = HW (254: the arm begins to go); from there the hologram's frames are played faster: the rate eases 1 -> WR over 12
// frames, so that its frame 336 falls on u = BEAT.holoEnd (798: 82 of its frames in 60 of mine). The lips are not touched: the clip ends at h 230.
const WR = 76 / 54;
export const hOfU = u => { const x = u - (IB.H0 + IB.HW); return x <= 0 ? u - IB.H0 : x < 12 ? IB.HW + x + (WR - 1) * x * x / 24 : IB.HW + 12 + (WR - 1) * 6 + WR * (x - 12); };
export const holoFrameOf = s => (!s || s.u === null || s.u === undefined || s.u < IB.H0 - 24 ? null : Math.max(0, hOfU(s.u)));
export const DBGX = { theirExit: false };
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], sm3 = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/** THE WAY IN FROM THE HOLOGRAM (u = H0 + HN .. N): from its exit pose, heading for his window at 29 m/s, to the flight's frame J2 before the bars: one line, slowing */
let TAIL = null, TAILKEY = null;
function tail() { if (TAIL && TAILKEY === HP.SCORE.on) return TAIL; const E = HP.lensAt(IB.HN), a = HP.lensAt(IB.HN - 0.5), b = HP.lensAt(IB.HN + 0.5), vE = mul(E.v ? mul(E.v, 1 / 24) : sub(b.pos, a.pos), WR) /* v11 introB metro, round five: (its frames go by WR times faster there) */, T0 = BEAT.holoEnd;
  const S = FL.flightAt(J2 / 24), s0 = FL.flightAt((J2 - 0.25) / 24), s1 = FL.flightAt((J2 + 0.25) / 24), vS = mul(sub(s1.pos, s0.pos), 2);
  // v11 holoflight2: THE WAY IN STAYS ON THE RAY (the owner, 1 Dec 18:30: "it should completely follow the ray of light ... and go straight into the room"). It was one curve from the exit to the flight's frame J2,
  //   which bowed 3.8 m off the hand's ray and turned the look 41 degrees over the whole way (a dive along the wall). Now the lens goes on down the SAME straight line (the exit's place -> the exit's look = his window)
  //   to 7.6 m before the window (u TAIL_B), looking down it, and only in the last ten frames, the window filling the frame, comes level into the flight's frame J2 (its place, look and speed: not changed).
  // v11 holoflight3: the way in to TAIL_B IS THE SCORE'S OWN RIDE (holo/act/score.js rideX: one curve in screen frames from the cut onto the ray, h 236, to 7.6 m before the window), so the lens's speed has no seam at
  //   the hologram's last frame; from TAIL_B one curve into the flight's frame J2 (not changed). (round two: keys onRay(23.8 .. 7.6) from an exit 30 m out.)
  // v11 holoflight3 (the owner, 1 Dec 20:35: "We should enter the room directly through this beam of light"): THE WHOLE WAY IN IS THE BEAM'S LINE, through his window and 1 m into the room (score.js rideX to x 108 = u 846 = N);
  //   it no longer curves into the flight's frame J2 (cut.js: J2 is the flight's last frame now, the insert has its 14 frames). The lens looks along the beam's own direction to the last frame.
  const SCO = HP.SCORE.on, X0 = IB.H0 + IB.HW, ride0 = SCO && SCO.rideX ? u => SCO.rideX(u - X0) : null, eOff = ride0 ? sub(ride0(X0 + ENTRY.x0), SCO.onArm(SCO.ARM.toWin - SCO.rideWin(ENTRY.x0))) : null, ride = ride0 ? u => u - X0 <= ENTRY.x0 ? ride0(u) : add(SCO.onArm(SCO.ARM.toWin - entryW(u - X0)), mul(eOff, 1 - sm3((u - X0 - ENTRY.x0) / 6))) : null /* v11 holoentry: THE LAST TWELVE FRAMES SLOW ON THE SAME LINE and end 0.80 m BEFORE his window at 4.56 m/s (cellin.js ENTRY, entryW): the cell scene's own bars are what the lens passes */, LIN = track3([[T0, E.pos], [N, S.pos]], vE, vS);
  TAILKEY = HP.SCORE.on; return (TAIL = { E, S, T0, ride: !!ride, P: u => ride ? { p: ride(u), v: sub(ride(u + 0.5), ride(u - 0.5)) } : LIN(u) }); }      // v11 holoflight3:
const TAIL_B = 822;      // v11 holoflight2: the lens is on the ray up to this u
// v11 introB metro, ROUND FIVE: THE WAY OUT IS MINE up to the hologram's frame HJ (52: where its lens stands before the flat board). The swarm's own lens climbs h 0 .. 20 in
// the 2.5 m between the train and the yard's gallery of racks, looking south-west THROUGH the racks and their mesh (a smear of lit shelves). Mine: out of the window, the
// look goes UP at once (the night, the board's light coming in at the top of the frame), it rises over the car's own roof at 50 m/s (the racks are a few frames of dark
// streaks at the frame's foot), and from 25 m up, the racks under the frame, it settles on the board, which grows and comes square as the lens arrives at their pose of h 52.
let EXIT = null, EXITKEY = null;
function exitPath() { if (EXIT && EXITKEY === HP.SCORE.on) return EXIT; const c = lensCars(IB.H0), J = HP.lensAt(IB.HJ), ja = HP.lensAt(IB.HJ - 0.5), jb = HP.lensAt(IB.HJ + 0.5), u0 = IB.H0;
  const P = track3([[u0, c.pos], [u0 + 7, [c.pos[0] + 0.5, 24.5, 61.7]], [u0 + 16, [c.pos[0] + 4.5, 45, 62.6]], [u0 + 34, [c.pos[0] + 0.62 * (J.pos[0] - c.pos[0]), 74, 65.6]], [u0 + IB.HJ, J.pos]], mul(c.v, 1 / 24), sub(jb.pos, ja.pos));
  EXITKEY = HP.SCORE.on; return (EXIT = { c, J, P }); }
const norm3 = a => { const l = len(a) || 1; return mul(a, 1 / l); };
function lensExit(u) { const X = exitPath(), c = X.c, J = X.J, h = u - IB.H0, q = X.P(u), up = norm3([-0.36, 0.90, -0.26]), k1 = sm3(h / 3.2), k2 = sm3((h - 4) / 7) /* v11 introB metro, round six: (the board is in the frame's middle by u 495: it was u 514) */;
  const toB = norm3(sub(J.look, q.p)), dir = norm3(mix3(norm3(mix3(c.dir, up, k1)), toB, k2)), focal = lerp(lerp(c.focal, 24, sm3(h / 6)), J.focal, sm3((h - 9) / 40)), focus = lerp(Math.max(2, c.focus), len(sub(J.look, q.p)), k2), v = mul(q.v, 24);
  return { ...J, pos: q.p, look: add(q.p, mul(dir, 40)), dir, roll: lerp(c.roll, J.roll || 0, sm3(h / 18)), focal, fstop: lerp(c.fstop, J.fstop || 5.6, k2), focus, focusOn: add(q.p, mul(dir, focus)), near: lerp(c.near, J.near || 0.1, sm3(h / 8)), far: Math.max(c.far, J.far || 3000), speed: len(v), v, s: 0, frame: worldFrame(u), u, yaw: Math.atan2(dir[0], dir[2]) / DEG, pitch: Math.asin(dir[1]) / DEG }; }
function lensHolo(u) { const h = hOfU(u);
  if (u <= BEAT.holoEnd) { if (h < IB.HJ && !DBGX.theirExit) return lensExit(u); const H = HP.lensAt(Math.min(h, IB.HN)); return { ...H, frame: worldFrame(u), u }; }
  const TL = tail(), q = TL.P(u), k = sm3((u - TL.T0) / (N - TL.T0)), S = TL.S, E = TL.E, eDir = sub(E.look, E.pos), look = TL.ride ? add(q.p, eDir) /* v11 holoflight3: along the beam to the last frame (was a turn into the flight's look over the last twelve frames) */ : mix3(add(q.p, mul(sub(E.look, E.pos), 1)), add(q.p, sub(S.look, S.pos)), k), d = sub(look, q.p), l = len(d) || 1, dir = mul(d, 1 / l), focus = lerp(E.focus || 40, S.focus, k), v = mul(q.v, 24);
  return { pos: q.p, look, dir, roll: lerp(E.roll || 0, S.roll, k), focal: lerp(E.focal, S.focal, k), fstop: lerp(E.fstop || 5.6, S.fstop, k), focus, focusOn: add(q.p, mul(dir, focus)), near: lerp(E.near || 0.1, S.near, k), far: Math.max(E.far || 3000, FL.FAR), speed: len(v), v, s: 0, frame: worldFrame(u), u, yaw: Math.atan2(dir[0], dir[2]) / DEG, pitch: Math.asin(dir[1]) / DEG }; }
export function lensAt(u) {
  if (u <= 0) return FL.flightAt((J1 + u) / 24); if (u >= N) return FL.flightAt((J2 + u - N) / 24);
  return u > IB.H0 ? lensHolo(u) : lensCars(u); }
/** the lens in the three cars and out of the window (u 0 .. H0) */
function lensCars(u) {
  const P = plan(), q = P.pos(u), y = P.YAW(u)[0] * DEG, p = P.PIT(u)[0] * DEG, dir = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], focus = Math.max(0.03, P.FOCUS(u)[0]);
  const v = mul(q.v, 24);
  return { pos: q.p, look: add(q.p, mul(dir, Math.max(focus, 0.2))), roll: P.ROLL(u)[0] * DEG, focal: P.FOCAL(u)[0], fstop: P.FSTOP(u)[0], focus, focusOn: add(q.p, mul(dir, focus)), near: Math.max(0.003, P.NEAR(u)[0]), far: FL.FAR, speed: len(v), v, s: 0, frame: worldFrame(u), u, dir, yaw: P.YAW(u)[0], pitch: P.PIT(u)[0] };
}
/** the lens in the first car's own frame (for the builders' checks) */
export const lensInCar = u => { const c = lensAt(u), o = carAt(u); return { pos: sub(c.pos, o), look: sub(c.look, o), focal: c.focal, focus: c.focus }; };

// v11 introB metro, round two: THE CLEAN PICTURE. How far the frame's finished pixels are the clip's own (0 .. 1) at the insert's frame u, and the ray set-up the film's last
// pass wants (src/engine/filmlook.js `clean`, builder intro2's), in the billboard's own metres (x to the viewer's right = O2 -X, y up, z out from the wall = O2 -Z): the lens as it
// stands in the middle of the frame's exposure.
// (round three: THE LOCK: the mix is driven only while the lens STANDS STILL, square, the picture exactly the frame: BEAT.clean .. BEAT.cleanEnd; it comes in over 8 frames and
// goes in 8: two pictures that are the same pixels in the same place are mixed, never two that are placed differently)
export const cleanK = u => { const B = BEAT, a = clamp((u - B.clean) / 8), b = clamp((B.cleanEnd - u) / 8), k = Math.min(a, b); return k * k * (3 - 2 * k); };
/** how far the film's own lens faults (its bend, its fringe, its vignette) are taken out: 1 from 6 frames before the lens stops to 6 after it leaves */
export const lockW = u => { const B = BEAT, a = clamp((u - (B.clean - 30)) / 24), b = clamp((B.cleanEnd + 30 - u) / 24), k = Math.min(a, b); return k * k * (3 - 2 * k); };
export function cleanRay(u, aspect = 16 / 9) { const c = lensAt(u + 0.25), BBc = IB.BB.c, f = sub(c.look, c.pos), fl = len(f), fw = mul(f, 1 / fl), rt0 = [-fw[2], 0, fw[0]], rl = Math.hypot(rt0[0], rt0[2]) || 1, rt = [rt0[0] / rl, 0, rt0[2] / rl];
  const up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]], FCc = IB.BB.face === 1 ? 1 : -1, loc = v => [FCc * v[0], v[1], FCc * v[2]], th = 18 / c.focal, tv = th / aspect, F0 = loc(fw), R0 = loc(rt), U0 = loc(up);
  return { c: loc(sub(c.pos, BBc)), d0: [F0[0] - R0[0] * th - U0[0] * tv, F0[1] - R0[1] * th - U0[1] * tv, F0[2] - R0[2] * th - U0[2] * tv], dx: mul(R0, 2 * th), dy: mul(U0, 2 * tv), size: [IB.BB.w, IB.BB.h] }; }
