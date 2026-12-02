// comingplan.js (v11 r2 coming; v11 march): THE COMING as numbers. story.js has the table (CM) and the seven windows (X.cmBoard .. X.cmLong, CM_CUT); this file turns
//   them into the event itself: its clocks, the walks of the overseer and of the two guards (src/film/comingwalk.js: the rig's own walk clip, slowed, feet held
//   where they land), where the one that looked up is torn to and how it is hauled away, its chair, and how far every desk of the hall has lowered its head.
//   Everything is a pure function of time. No rig and no scene are touched here, so the cameras (comingshots.js), the acting (coming.js) and the node tools may
//   all import it.
//
//   import { comingClock, comingPlan, bowOf, TAKEN, OV_SCALE } from './comingplan.js';
//   const K = comingClock(t);            // null outside THE COMING; else { x (the scene), part: 'a' | 'p' | 'hold', C, P, g }
//                                        //   C: seconds after the board begins to go red (part 'a': the board, the face, the feet; null afterwards)
//                                        //   P: the pass clock: seconds after the overseer is abreast of the desk of the candidate that looks up (parts 'p' and 'hold')
//                                        //   g: the overseer's own walk clock: C in part 'a', gPass + P afterwards
//   const pl = comingPlan();             // { ov, ga, gb: walk plans (comingwalk.js build(): root(t), foot(side, t), phase(t), w(t), steps); the overseer's on g, the
//                                        //     guards' on P; gPass, pace (m/s), taken(P): the one that is taken (below), carry(P): where the two carry it, chair(P) }
//   bowOf(desk, K)                       // 0..1: how far the sitter of a desk (layout.allDesks entry) has lowered its head
// Who is who: `ov` the overseer; `ga` the guard that takes the candidate (the film's actor overseer2: it walks on the candidate's side of the aisle), `gb` the
//   other (overseer3). The taken candidate sits at TAKEN.seat facing the board (yaw pi).
// WHAT HAPPENS (the pass clock; story.js CM.guards has the numbers). The overseer passes; the one at the desk looks up after it; its bar flares and its head does
//   not turn. The guard on that side breaks stride (brk), is on the desk in two quick strides, one hand shut on the back of its neck and one on its arm (neck,
//   arm), and tears it up and backwards out of its chair (pull): the chair goes over, its lamp dies, it is flung down on its back in the aisle (lower[1]). The
//   second guard comes round to its feet; each has a leg before it can turn over (ankle), and they haul it away up the aisle by the legs (haul, drag), its
//   shoulders and its head on the floor, its arms after it.
import { makeWalk, blackWalk, pchip } from './comingwalk.js';
import { X, CM, CM_CUT, interludeAt } from './story.js';
import { DESK, deskZ, deskX } from '../world/layout.js';
import { hash1 } from './util.js';

/** The overseers' size (src/char/androidlook.js OVERSEER_LOOK.scale: the film's three are made with it). */
export const OV_SCALE = 1.07;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };

/** The candidate that looks up: its desk and its seat (world metres). */
export const TAKEN = (() => { const t = CM.taken, x = deskX(t.side, t.j), z = deskZ(t.row); return { row: t.row, side: t.side, j: t.j, desk: [x, z], seat: [x, 0, z + DESK.seatZ] }; })();
/** The pass clock at the end of the last window (where a scene of CM.hold takes the event up). */
export const P_END = (() => { const x = X[CM_CUT[CM_CUT.length - 1]]; return x.cm[1] + (x.b - x.a); })();
/** Where a guard carries the leg it hauls: beside and behind its own hip on its inner side, the hand's own height (metres at its scale; comingbody.js DRAG.b.carry);
 *  pelvis: how far behind the two hands the body's pelvis rides once they walk (comingbody.js DRAG.b.back); under: how far behind them it lies as they take its
 *  legs (a hand of a standing guard is 0.9 m off the floor and a shin is taken 0.76 m from the hip: the legs it kicks up come to those hands only if its hips
 *  are nearly under them). */
export const CARRY = { lat: 0.33, back: 0.08, y: 0.845, pelvis: 0.42, under: 0.12,
  // v11 march r2: (once they walk with it the two hold it LOWER, each as low as its own arm goes with its back bent to the load, and not at one height: the first
  //  guard's hand, which hauls, and the second's, metres at their scale; tug: at each footfall the hand that hauls goes forward and up so far and is gone again)
  yHaul: [0.795, 0.762], latHaul: 0.33, tug: [0.055, 0.028],
  // (dip: as a hand takes a shin it is this much lower: the guard bends for it; it comes up as the body is lifted. It was 0.015)
  // v11 owner9 march:
  dip: 0.12,
  // v11 owner9 march: (the owner: "the person getting dragged ... is just broken physics". The hands were 0.85 m off the floor and a leg is 0.76 from hip to hold: with its
  //  pelvis on the floor its legs stood 64 degrees up, a body held upside down. Out of every lens (between cm_row and cm_long, limpAt) the two bend lower to the
  //  load and the hands come down: yLimp, metres at their scale; the legs lie about 40 degrees up. limp: the pass clock over which that happens, and it goes limp)
  // v11 owner9 march:
  // v11 owner12 march: (walk2 moved cm_long to pass clock 4.21..8.21: it showed the struggle and the hands coming down. It goes limp as the haul ends, before cm_long's first frame. limpTug: a limp body's share of each footfall's tug)
  yLimp: [0.63, 0.61], limp: [3.7, 4.2] };
// v11 owner9 march:
export const limpAt = P => sm((P - CARRY.limp[0]) / (CARRY.limp[1] - CARRY.limp[0]));
/** The speed of a march (m/s): the clip's own step (0.758 m at scale 1) x the scale x stride, the clip's half cycle (0.48333 s) / rate. */
export const paceOf = (rate, stride, s = OV_SCALE) => 0.758 * s * stride * rate / 0.48333;

let PLAN = null;
export function comingPlan() {
  if (PLAN) return PLAN;
  const s = OV_SCALE, G = CM.guards, [xS, , zS] = TAKEN.seat, v = paceOf(CM.rate, CM.stride);
  // v11 march r2: (a test hook, read once as the plan is made: ?k={"cmWalk":{"width":0.115,"toeOut":5,"pass":0.008}} lays numbers over the three walks' feet, to
  //  look at this scene with the track and the toe-out another piece (walk2) is giving every black unit. Nothing in the film sets it)
  const tw = (() => { try { return (globalThis.film && globalThis.film.K && globalThis.film.K.cmWalk) || {}; } catch (e) { return {}; } })(), wW = tw.width ?? CM.width;
  // ---- the overseer: from under the board, the length of the hall on one line, every step the same ----
  // (comingwalk.js blackWalk: the one call any scene makes for a black unit's walk. It stands under the board and sets off at CM.go)
  const ovWalk = blackWalk({ who: 'overseer', scale: s, start: { x: CM.x, z: CM.z0, yaw: 0 }, t0: CM.go, moving: false, path: [['l', 80]], rate: CM.rate, stride: CM.stride, width: wW, toeOut: tw.toeOut, first: 'R' }), ov = ovWalk.plan;
  let lo = CM.go, hi = CM.go + 80; for (let i = 0; i < 48; i++) { const m = (lo + hi) / 2; if (ov.root(m).z < zS) lo = m; else hi = m; } const gPass = (lo + hi) / 2;
  // ---- where it is flung down, and the line it is hauled along. It lands on its back, its head towards the door and a little across the aisle (yaw: the way
  //      it would face if it sat up); the two stand either side of its legs, their backs to the door, and go back the way they came ----
  const land = { x: G.land[0], z: zS + G.land[1], yaw: G.land[2] }, xV = G.line, gap = G.gap, vd = paceOf(G.dragA[0], G.dragA[1]);
  const zg0 = land.z - CARRY.under - CARRY.back * s;      // where the two stand as they take its legs: either side of its knees, their hands over its hips
  // ---- the guard that takes it. It marches a little behind the overseer on the candidate's side of the aisle; breaks stride; two quick strides to the desk, turning
  //      to it; it stands there, one foot before the other, and tears; then a quarter turn to its left and a step into the aisle, its back to the door; and away ----
  const wa = makeWalk({ x: G.x[0], z: zS - G.follow[0] + v * G.start[0], yaw: 0 }, { s, width: wW, toeOut: tw.toeOut, pass: tw.pass });
  // (first: so that its LEFT foot is the one before the desk as it tears: what it throws goes by on its right, where no leg of its own stands)
  wa.march(G.start[0], [['l', 60]], { rate: CM.rate, stride: CM.stride, from: 'moving', until: G.brk, first: 'R', kh: 0.85 });
  const standA = { x: xS - G.reach[0], z: zS + G.reach[1], yaw: 1.62 }, pA = wa.here(), rA = (standA.x - pA.x) / (1 - Math.cos(standA.yaw)), lineA = standA.z - rA * Math.sin(standA.yaw) - pA.z;
  const tA1 = wa.march(G.brk, [['l', Math.max(0.05, lineA)], ['a', standA.yaw, rA]], { rate: G.lungeRate, stride: G.lungeStride, from: 'moving', v0: v, ta: 0.16, td: 0.2, stop: true, close: false, hard: 1, kh: 0.9, ds: 0.06 });
  const endA = wa.here(), haulA = { x: xV + gap, z: zg0, yaw: Math.PI };
  // ... the turn to haul: its left foot back into the aisle, its right after it, to stand beside the legs facing the board
  wa.step(G.turn[0], 'L', { x: haulA.x - 0.085 * s, z: haulA.z + 0.02, yaw: Math.PI }, { swing: 0.3, ks: 0.5, kh: 0.5 }); wa.step(G.turn[0] + 0.34, 'R', { x: haulA.x + 0.085 * s, z: haulA.z - 0.02, yaw: Math.PI }, { swing: 0.3, ks: 0.5, kh: 0.5 });
  { const a = G.turn[0] - 0.08, b = G.turn[0] + 0.7, fx = pchip([[a, endA.x], [b, haulA.x]]), fz = pchip([[a, endA.z], [b, haulA.z]]), fy = pchip([[a, endA.yaw], [b, haulA.yaw]]); wa.root(a, b, t => ({ x: fx(t), z: fz(t), yaw: fy(t) })); }
  // v11 march r2: (each has its own cadence with it: they were mirror twins, their inner feet landing 1.7 frames apart the whole way)
  wa.march(G.drag, [['l', 70]], { rate: G.dragA[0], stride: G.dragA[1], from: 'rest', stop: false, first: 'R', ta: 0.5, kh: 0.6, hard: 0.8 });
  const ga = wa.build();
  // ---- the other. Down the far side of the overseer's line, quicker now; round to the feet of what its fellow has thrown down (a half turn as it walks, to its
  //      left: it comes to stand beside the legs, its back to the door); and away ----
  const wb = makeWalk({ x: G.x[1], z: zS - G.follow[1] + v * G.start[1], yaw: 0 }, { s, width: wW, toeOut: tw.toeOut, pass: tw.pass });
  wb.march(G.start[1], [['l', 60]], { rate: CM.rate, stride: CM.stride, from: 'moving', until: G.brk2, first: 'R', kh: 0.85 });
  const pB = wb.here(), rU = (xV - gap - pB.x) / 2, tB1 = wb.march(G.brk2, [['l', Math.max(0.05, zg0 - pB.z)], ['a', Math.PI, rU]], { rate: G.rate2, stride: CM.stride, from: 'moving', v0: v, ta: 0.35, td: 0.45, stop: true, close: true, kh: 0.85 });
  wb.march(G.drag + G.lagB, [['l', 70]], { rate: G.dragB[0], stride: G.dragB[1], from: 'rest', stop: false, first: 'L', ta: 0.5, kh: 0.6, hard: 0.8 });
  const gb = wb.build();
  // ---- where the two carry its legs (world): the first guard's left hand, the second's right; each footfall the arm that hauls gives and takes up again ----
  // v11 march r2: (a footfall TUGS: the hand that hauls is forward and up within two frames and has given again in six; it was a slow swell of 35 mm.
  //  THE CATCH: its hand has a desk's leg (CM.guards.catch). From `check` seconds before it is torn loose its arm is at its length: the body is held where it is
  //  while the two walk on, so the two hands stay behind in the hall (lag: metres) and the arms that haul are drawn back, taut; torn loose, it comes after them in
  //  three frames, a little too far, and settles)
  const tugOf = (W, P) => { if (P < G.drag + 0.2) return 0; let last = -1e9; for (const st of W.steps) { if (st.t > P) break; last = st.t; } const dt = P - last; return dt < 0 || dt > 0.6 ? 0 : Math.sin(Math.PI / 2 * Math.min(1, dt / 0.085)) * Math.exp(-Math.max(0, dt - 0.085) / 0.12); };
  // v11 owner9 march: (no catch at a desk's leg any more: a limp body catches at nothing. The line is kept: CATCH_ON = true brings it back)
  // v11 owner9 march:
  const CATCH_ON = false;
  // v11 owner9 march:
  const cT = CATCH_ON && G.catch && G.catch[1] > G.catch[0] ? { shut: G.catch[0], loose: G.catch[1], check: G.catch[1] - (G.check ?? 0.17), row: G.catch[2] } : null;
  const lagAt = P => { if (!cT || P <= cT.check) return 0; const L0 = 0.92 * vd * (Math.min(P, cT.loose) - cT.check); if (P <= cT.loose) return L0; const x = P - cT.loose; return L0 * Math.exp(-x / 0.07) * Math.cos(11 * x); };
  /** How far the body is stretched between the desk's leg and the two hands (0..1), and the jolt as it is torn loose (1 at once, gone in a third of a second). */
  const tautAt = P => (cT ? sm((P - cT.check + 0.12) / 0.16) * (1 - sm((P - cT.loose) / 0.05)) : 0), looseAt = P => { if (!cT) return 0; const x = P - cT.loose; return x <= 0 ? 0 : Math.min(1, x / 0.04) * Math.exp(-x / 0.13); };
  // v11 owner9 march:
  // v11 owner12 march:
  const carryOf = (W, P, sgn, i) => { const R = W.root(P), sn = Math.sin(R.yaw), cs = Math.cos(R.yaw), kh = sm((P - G.drag - 0.1) / 0.9), lat = lerp(CARRY.lat, CARRY.latHaul, kh) * s * sgn, tug = tugOf(W, P), tugL = 1 - 0.6 * limpAt(P), back = CARRY.back * s - CARRY.tug[0] * tug * tugL + lagAt(P), y = lerp(lerp(CARRY.y, CARRY.yHaul[i], kh), CARRY.yLimp[i], limpAt(P));
    // (as it takes the leg the hand is a little lower: the arm reaches down for it; it comes up as the body is lifted)
    // v11 owner12 march:
    return [R.x + cs * lat - sn * back, y * s + CARRY.tug[1] * tug * tugL - CARRY.dip * s * (1 - sm((P - G.haul[0]) / (G.haul[1] - G.haul[0]))), R.z - sn * lat - cs * back]; };
  const carry = P => ({ A: carryOf(ga, P, 1, 0), B: carryOf(gb, P, -1, 1), tug: { R: tugOf(ga, P), L: tugOf(gb, P) }, taut: tautAt(P), loose: looseAt(P), lag: lagAt(P) });
  // ---- the one that is taken: in its chair ('seat'); torn out and flung down ('torn': u 0..1 over the pull, f 0..1 until it is on the floor); down on its back
  //      ('down'); its legs taken and pulled straight, when it comes round into line behind the two ('hauled': k 0..1). x, z: the floor point under its pelvis;
  //      yaw: the way its pelvis faces ----
  const tFly = G.lower[1], tH = G.haul;
  const taken = P => { if (P <= G.pull[0]) return { x: xS, z: zS, yaw: Math.PI, u: 0, f: 0, k: 0, phase: 'seat' };
    const f = clamp((P - G.pull[0]) / (tFly - G.pull[0])), u = clamp((P - G.pull[0]) / (G.pull[1] - G.pull[0]));
    // (out of its chair BACKWARDS first and then across: it goes round the one that has it, on that one's right, and is thrown down in the aisle behind it. Slowly
    //  at first: it is LIFTED before it is thrown)
    const fx = lerp(xS, land.x, Math.pow(f, 2.2)), fz = lerp(zS, land.z, 1 - Math.pow(1 - f, 1.7)) + 0.2 * Math.sin(Math.PI * f), fyaw = lerp(Math.PI, land.yaw, sm(f * 1.1));
    if (P < tH[0]) return { x: fx, z: fz, yaw: fyaw, u, f, k: 0, phase: P < tFly ? 'torn' : 'down', back: CARRY.under };
    // (its legs taken: its pelvis comes off the floor (k); as the two set off it is left behind the hands that hold it, and follows)
    const k = sm((P - tH[0]) / (tH[1] - tH[0])), c = carry(P), mx = (c.A[0] + c.B[0]) / 2, mz = (c.A[2] + c.B[2]) / 2, back = lerp(CARRY.under, CARRY.pelvis, sm((P - G.drag - 0.05) / 0.75));
    return { x: lerp(land.x, mx, k), z: lerp(land.z, mz + back, k), yaw: lerp(land.yaw, Math.PI, k), u: 1, f: 1, k, phase: 'hauled', back }; };
  // ---- its chair: it is knocked over backwards and to its right as the legs come out of it, and it lies there. tip: radians it has gone over about the line of
  //      its rear feet (it rocks once as its back strikes the floor); skid: metres it has been shoved (to its right, back); yaw: radians it has turned ----
  const chair = P => { const x = P - (G.pull[0] + 0.06), c = clamp(x / 0.42), fall = 1 - Math.pow(1 - c, 2.2), k2 = sm(clamp(x / 0.75)), r = x - 0.42;
    return { fall, tip: fall * (Math.PI / 2) - (r > 0 ? 0.11 * Math.exp(-r / 0.09) * Math.abs(Math.sin(r * 30)) : 0), skid: [0.34 * k2, 0.62 * k2], yaw: -0.5 * k2 }; };
  ov.entry = ga.entry = gb.entry = true;      // v11 owner10 walk2: (the three WALK as the four walk into the hall: comingwalk.js poseWalk, actor.js _walkClip)
  return (PLAN = { ov, ovWalk, ga, gb, gPass, pace: v, dragPace: vd, taken, carry, chair, land, standA, haulA, standB: { x: xV - gap, z: zg0 }, zg0, xV, tA1, tB1, catch: cT });
}

/** The clocks of THE COMING at page time t (x: the scene that holds t, if the caller has it): null outside it. */
export function comingClock(t, x = interludeAt(t)) {
  if (!x || t < 900) return null;
  if (x.cm) { const tau = t - x.a, pl = comingPlan(); if (x.cm[0] === 'a') { const C = x.cm[1] + tau; return { x, part: 'a', C, P: C - pl.gPass, g: C }; } const P = x.cm[1] + tau; return { x, part: 'p', C: null, P, g: pl.gPass + P }; }
  if (CM.hold && CM.hold.includes(x.name)) { const pl = comingPlan(), P = P_END + (t - x.a); return { x, part: 'hold', C: null, P, g: pl.gPass + P }; }
  return null;
}
/** Where the overseer is on the floor at clock K (in a scene of CM.hold the film's own overseer plays: there it is taken to have come as far as the end of the last window). */
export function ovRoot(K) { const pl = comingPlan(); return pl.ov.root(K.part === 'hold' ? pl.gPass + P_END : K.g); }
/** Its head, about: where a figure that watches it looks (world). */
export function ovHead(K) { const r = ovRoot(K); return [r.x, 1.735, r.z]; }

/** How far the sitter of a desk has lowered its head, 0..1. The hall goes down before it like grass: a row starts down when it is CM.bow[0] metres off and is
 *  down at CM.bow[1]; the seats nearest the aisle first, no two at the same instant; and it stays down. The rows round the place where it stands as the board
 *  goes red go down as its bar comes on. d: { x, z, j, index } (layout.allDesks). */
// v11 r3 reach: a scene of CM.hold may lower heads of its own: HOLD_BOW.fn(desk, the scene's name, seconds into it) -> 0..1 (src/film/reach.js registers its own for `blow` and `ask`)
export const HOLD_BOW = { fn: null };
export function bowOf(d, K) {
  const zo = ovRoot(K).z, h = hash1(d.index * 41 + 9), ahead = d.z + DESK.seatZ - zo + 1.0 * (h - 0.5) + 0.2 * d.j;
  let w = 1 - sm((ahead - CM.bow[1]) / (CM.bow[0] - CM.bow[1]));
  if (K.part === 'a') w *= sm((K.C - CM.bar - 0.15 - 0.5 * hash1(d.index * 67 + 3)) / 0.7);
  // v11 r3 reach: (the greater of the two)
  if (K.part === 'hold' && HOLD_BOW.fn && K.x) w = Math.max(w, HOLD_BOW.fn(d, K.x.name, K.P - P_END));
  return w;
}
