// coming.js (v11 r2 coming; v11 march): THE COMING (notes/v11_screenplay_rev3.md, scene 8b). The acting of everybody in it, as pure functions of time.
//   The owner: "something just as ominous and just as high quality" as the walk on the mirror floor; "This evil guy, as he's walking in, should ... yoink some
//   random NPC ... or get them dragged out. Guards should come and drag him out ... but maybe not take up too much of the time of the scene. It should happen in
//   the background to show he's an evil person." And of the first build of it: "why ... are the evil bots moving like they shit their pants? ... its like he's
//   pacifying an npc".
//   The board goes red. Under it a black unit that nobody had seen: a red bar comes on, and it sets off down the aisle: tall, its feet almost on one line, a long
//   slow stride, heel first, its head and its bar on the candidate that stood up and never off it (src/film/comingwalk.js: the rig's own walk clip, slowed).
//   Row by row the hall lowers its heads before it. One candidate at a desk on the aisle looks up as it passes, and follows it with its head; the bar flares; it
//   does not turn. Two more black units walk behind it. The nearer breaks stride, is on the desk in two quick strides, one hand shut on the back of its neck and
//   one on its arm, and TEARS it up and backwards out of its chair: the chair goes over, its lamp dies, its eyes are wide and lit, it is flung down on its back
//   in the aisle. Every head near it goes down harder. The second has come round to its feet; each has a leg before it can turn over; and they haul it away up
//   the aisle by the legs, its shoulders and its head on the floor, its arms after it. A hand of it catches at a desk's leg and is torn loose. Nobody moves.
//
//   film.js       bake.push(...comingCrowdBake({ rig0, pose, kbZ, screenChar }))     one more pose for the crowd: a head lowered over the desk
//                 F.coming = await bindComing(F, { Actor, rig0, pose, lookMod })     makes the candidate that is taken (F.actors.taken: one more android, as the four are made)
//                 F.coming.sub(ts)      every sub-frame, before the crowd is updated: how far each of the 444 has lowered its head; the taken one's crowd double is
//                                       hidden; its chair, where this instant has it (it is put there again after the hall's own chairs have been moved)
//                 F.coming.frame(t)     every frame, after lighting.js: the taken one's desk lamp dies
//   direction.js  comingDirection(id, x, t, F, base)   the direction of anyone in the film inside THE COMING (null: not ours, ask as before); base(id, at) = directionFor
//                 comingBoard(g, x, t)                 what the board does (teleStateAt)
//   actor.js      a direction may bring its own pose: d.own(actor, t, d). The walkers (the overseer, the two guards) and the taken candidate use it.
//   F.coming.measure(t) -> the contacts at page time t in millimetres (hands on its neck, its arm, its shins; it on the floor; its chair on the floor; the walkers'
//                          planted soles), for the checks (lab/v11/fix/march/tools/measure.sh).
// Who is who: F.actors.overseer comes; F.actors.overseer2 is the guard that takes the candidate (plan `ga`), F.actors.overseer3 the other (`gb`); F.actors.taken.
// Test hooks: ?k={"cmDrag":"a" | "b" | "c"} the way it is hauled (b is the film's; a and c are kept for the comparison); {"noComing":1}; {"cmGone":1}.
import * as THREE from 'three';
import { HAND, mixHand } from '/assets/characters/pose.js';
import { clamp, lerp, ramp, ease, window_, hash1 } from './util.js';
import { CM, X, CM_CUT, storyTime, interludeAt, filmTime } from './story.js';
import { DESK, DESKTOP, HALL, CAST, allDesks, deskX, deskZ } from '../world/layout.js';
import { partPoints, partTris, gap } from './bodymesh.js';
// v11 owner9 march:
import { comingClock, comingPlan, bowOf, ovHead, TAKEN, P_END, OV_SCALE, limpAt } from './comingplan.js';
import { takenFill } from './comingshots.js';
import { poseWalk, STYLE } from './comingwalk.js';
import { gripLimb, gripPoint, takenPlaces, HOLDS, poseTaken, DRAG, carryPoint, FIST, sub3 } from './comingbody.js';

const DEG = Math.PI / 180, V = () => new THREE.Vector3(), _v = V(), _w = V(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), TELE = HALL.telescreen.center;
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const EYE = () => ({ open: 1, squint: 0.04, look: [0, 0], roundness: 1, brightness: 1, flicker: 0, lid: [0, 0], blink: 0, still: 0, extra: {} });

// ---- gaze: the film's model (direction.js): the eyes jump, the head follows a few frames later on a damped spring ---------------------------------------------
const spring = (u, z = 0.72) => { if (u <= 0) return 0; const s = z * Math.PI / Math.sqrt(1 - z * z); return 1 - Math.exp(-s * u) * (Math.cos(Math.PI * u) + (s / Math.PI) * Math.sin(Math.PI * u)); };
const blinkAt = (t, at) => { const x = t - at; return x <= 0 || x >= 0.26 ? 0 : x < 0.07 ? ease.smooth(x / 0.07) : x < 0.11 ? 1 : 1 - ease.smooth((x - 0.11) / 0.15); };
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

// ---- the film's people: where they are ---------------------------------------------------------------------------------------------------------------------
const seatOf = (F, id) => (F.actors[id] ? F.actors[id].seat.toArray() : [0, 0, 0]), scaleOf = (F, id) => (F.actors[id] ? F.actors[id].scale || 1 : 1);
/** The standing candidate's eyes (GLM 5.4, on its feet at its desk). */
const heroEye = F => { const s = seatOf(F, 'glm54'); return [s[0], 1.675 * scaleOf(F, 'glm54'), s[2] + 0.02]; };
const SEAT = TAKEN.seat, T_SCREEN = [SEAT[0], 0.985, SEAT[2] - 0.67], T_KEYS = [SEAT[0], 0.78, SEAT[2] - 0.40], T_EYE = [SEAT[0], 1.25, SEAT[2] - 0.14];
/** The taken candidate's head as the two that come for it see it, at pass clock P. */
const takenHead = P => { const r = comingPlan().taken(P), G = CM.guards; return r.phase === 'seat' ? [r.x, 1.27, r.z - 0.1] : r.phase === 'torn' ? [r.x, lerp(1.3, 0.3, r.f), r.z + 0.5 * r.f] : [r.x, 0.3, r.z + (r.k > 0.5 ? 0.9 : 0.7)]; };
/** The way it is hauled: b in the film; a and c for the comparison (?k={"cmDrag":"a"}). */
const dragWay = F => (F && F.K && F.K.cmDrag) || 'b';
/** A walk's style, with the numbers a test asks for laid over it (?k={"cmStyle":{"overseer":{"arm":{"fwd":-12}}}}). */
const styleOf = (F, n) => { const k = F && F.K && F.K.cmStyle && F.K.cmStyle[n]; return k ? { ...STYLE[n], ...k, arm: { ...STYLE[n].arm, ...(k.arm || {}) } } : STYLE[n]; };
/** True while a foot of a walk is off the floor or about to be (for the sound's footstep finder, which looks for d.walk). */
const stepping = (W, g) => W.foot('L', g).sup < 1 || W.foot('R', g).sup < 1 || W.foot('L', g + 0.12).sup < 1 || W.foot('R', g + 0.12).sup < 1;

// ---- the overseer ------------------------------------------------------------------------------------------------------------------------------------------
function overseerDir(K, F) {
  const pl = comingPlan(), W = pl.ov, g = K.g, hero = heroEye(F), C = K.part === 'a' ? K.C : 99, T = CM.taken;
  // its bar: dark until the board has gone red; it comes on with a stutter. When the one at the desk looks up at it the bar flares; its head does not turn
  const lit = ramp(C, CM.bar, CM.bar + 0.1, ease.linear) * (C < CM.bar + 0.38 && hash1(Math.floor(C * 24) * 13 + 5) < 0.3 ? 0.35 : 1), flare = K.part === 'a' ? 0 : window_(K.P, T.flare, T.flare + 0.95, 0.1, 0.6);
  // v11 march: (it was poseWalker on a gait from footprints: the pelvis lowered 45 mm, a seventh of the walk clip, arms 9 degrees out, fists, a nod on each footfall)
  // (comingwalk.js blackWalk made this walk, comingplan.js: its direction at clock g, with what this scene adds: where it looks, its bar)
  return pl.ovWalk.direction(g, { style: styleOf(F, 'overseer'), walk: g > CM.go - 0.1 ? { x: CM.x, z: W.root(g).z, yaw: 0 } : undefined, look: hero, gaze: hero, lookWeight: 1,
    eye: { ...EYE(), open: 0.95 + 0.2 * flare, squint: 0.15, roundness: 0.15, still: 0.85, brightness: (1.25 + 1.3 * flare) * lit, noBlink: true } });
}

// ---- the two that follow it --------------------------------------------------------------------------------------------------------------------------------
function guardDir(id, K, F) {
  const pl = comingPlan(), first = id === 'overseer2', W = first ? pl.ga : pl.gb, P = K.P, G = CM.guards, R = W.root(P), way = dragWay(F), D = DRAG[way];
  const ahead = [R.x + 7 * Math.sin(R.yaw), 1.55, R.z + 7 * Math.cos(R.yaw)], th = takenHead(P);
  // they look where they walk; from the instant the one at the desk has looked up, at it; once they have its legs, where they are going
  const on = ramp(P, CM.taken.flare + 0.1, CM.taken.flare + 0.4) * (1 - ramp(P, G.haul[1] - 0.1, G.haul[1] + 0.5)), look = mix3(ahead, th, on);
  // how the body works. The first: it leans into its two strides; over the desk as its hands shut; back and round as it tears (its trunk turns to its right, the way
  // it throws); over the legs as it takes one; into the weight as it hauls. The second: over the legs; into the weight.
  // v11 march r2: (for b the stoop lasts as long as the hand is low: it comes up with the shin it has taken, comingplan.js CARRY.dip. It was over before the leg was up)
  const hauling = ramp(P, G.haul[0], G.haul[1] + 0.3), tA0 = G.ankle[first ? 0 : 1], stoop = way === 'b' ? ramp(P, tA0 - 0.4, tA0 - 0.08) * (1 - sm((P - G.haul[0] - 0.05) / (G.haul[1] - G.haul[0]))) / Math.max(0.2, 1 - hauling) : window_(P, tA0 - 0.3, G.haul[0] + 0.25, 0.25, 0.3) * 0.6;
  let lean = STYLE.guard.lean, twist = 0, crouch = 0, hunch = STYLE.guard.hunch, side = 0;
  if (first) { const lunge = window_(P, G.brk, G.neck, 0.2, 0.15), over = ramp(P, G.neck - 0.2, G.neck), tear = ramp(P, G.pull[0], G.let[1], ease.out), after = ramp(P, G.let[1] + 0.05, G.turn[0] + 0.45);
    // (it throws as a body throws: bent over what it has, turning with it to its right, the way it goes; then it comes up)
    const fling = ramp(P, G.let[0] - 0.02, G.let[1] + 0.16, ease.out);
    lean += 9 * lunge + (19 * over + 4 * tear - 8 * fling) * (1 - after); twist = (8 * over - 16 * tear - 50 * fling) * (1 - after); crouch = (0.06 * over + 0.06 * tear) * (1 - after); side = -5 * fling * (1 - after); hunch += 0.12 * over * (1 - after); }
  lean += 13 * stoop * (1 - hauling) + (D.lean - STYLE.guard.lean) * hauling; crouch += 0.07 * stoop * (1 - hauling) + D.crouch * hauling; hunch += 0.1 * hauling; twist += (first ? 1 : -1) * 10 * stoop * (1 - hauling);
  // v11 march r2: (they stood all but upright and its legs flew up into their hands. They BEND for the legs now: down, and over to the side the leg lies on; the
  //  hand takes the shin lower (comingplan.js CARRY.dip) and brings it up as they straighten. Seen from the head's shot: two backs that go down to it and come up)
  // (bendB: how far it is bent over to the leg at this instant: its free arm is carried that much further out, clear of the thigh it bends over)
  const bendB = way === 'b' ? stoop * (1 - hauling) : 0; if (way === 'b') { crouch += 0.07 * bendB; side += (first ? 1 : -1) * 14 * bendB; }
  // INTO THE WEIGHT (what is seen of it from behind, small and far): the trunk turned to the arm that hauls, that shoulder back and down; the body listing away from
  // the load and rocking over each foot as it takes the weight; the head lowered
  const sgn = first ? 1 : -1, work = hauling * ramp(P, G.drag - 0.1, G.drag + 0.7), rock = Math.sin(2 * Math.PI * (W.phase(P) - 0.26)) * work, st0 = styleOf(F, 'guard');
  // (it rocks towards what it hauls more than away from it: the arm that hauls is at its full length)
  twist += sgn * 15 * hauling; side += -sgn * 1.0 * hauling + 3.0 * rock * (sgn * rock < 0 ? 0.35 : 1); if (work > 0) look[1] = lerp(look[1], 0.95, work);
  // v11 march r2: (the watcher: "mirror twins and show no effort": upright, level shoulders, the free arm held out and still. Each bends to its load (comingbody.js
  //  DRAG.b lean, crouch: the second a little more, its hand is the lower), the shoulder that hauls drawn further back; at each of its own footfalls it gives to the
  //  tug; the free arm works, bent, with the walk's own swing. When the body is held by the desk's leg the arm that hauls is pulled out behind it and it digs in)
  const cc = work > 0 ? pl.carry(P) : null, tugMe = cc ? (first ? cc.tug.R : cc.tug.L) : 0, tautMe = cc ? cc.taut : 0;
  if (work > 0) { lean += (first ? 0 : 4) * work + 4 * tugMe * work + 6 * tautMe - 5 * (cc.loose || 0); twist += sgn * (7 * work + 5 * tugMe + 12 * tautMe); crouch += (first ? 0 : 0.03) * work + 0.02 * tautMe; side += sgn * 2.5 * tautMe; }
  // (and they are not one figure twice from behind: the first's free arm works close to its side; the second's is carried wider and more bent, for its balance: it is
  //  the one bent lower. As the body is held by the desk's leg the first looks back and down at it over the shoulder that hauls, until it has come loose)
  // v11 owner9 march: (the two bend to a load that is dead weight, and their hands come down with it: comingplan.js CARRY.yLimp)
  // v11 owner9 march:
  { const lp = limpAt(P); lean += (first ? 27 : 22) * lp; crouch += 0.13 * lp; hunch += 0.12 * lp; }
  if (first && work > 0 && pl.catch) { const lb = window_(P, pl.catch.check - 0.1, pl.catch.loose + 0.45, 0.14, 0.3); if (lb > 0) for (let i = 0; i < 3; i++) look[i] = lerp(look[i], th[i], 0.9 * lb); }
  const st = work > 0 ? { ...st0, roll: lerp(st0.roll, 0.9, work), sway: lerp(st0.sway, 0.95, work), arm: { ...st0.arm, k: lerp(st0.arm.k, first ? 0.8 : 0.5, work), fwd: lerp(st0.arm.fwd, first ? 2 : -4, work) } } : st0;
  // (the first, as it lets fly: its arms follow the throw through, bent before it and clear of its own legs; then they hang)
  const thrown = first ? window_(P, G.let[0], G.turn[0] + 0.4, 0.07, 0.35) : 0, armOut = thrown > 0 ? { L: st0.arm.out + 12 * thrown, R: st0.arm.out + 22 * thrown } : undefined, armSwing = thrown > 0 ? { L: 55 * thrown, R: 25 * thrown } : undefined, armBend = thrown > 0 ? { L: st0.arm.bend + 55 * thrown, R: st0.arm.bend + 30 * thrown } : undefined;
  // v11 owner12 march: (walk2 gave the three the candidates' walk clip: upright, lean held to 12 degrees, no crouch. Under it the two that haul could not bend to the low
  //  hold: their hands stood 0.2 m over the shins they have. From the instant they take its legs they walk as they did in round 3, bent to the load: entry false = the
  //  plan's own walk, comingwalk.js poseWalk. They stand at that instant: nothing jumps)
  const entryG = P >= G.haul[0] ? false : undefined;
  // v11 owner12 march:
  return { entry: entryG, visible: true, own: poseWalk, plan: W, g: P, style: st, walk: stepping(W, P) ? { x: R.x, z: R.z, yaw: R.yaw } : undefined, look, gaze: look, lookWeight: 0.95, lean, hunch, twist, side, crouch,
    fingers: { L: FIST(0.3 + 0.5 * work), R: FIST(0.3 + 0.5 * work) }, armOut: armOut || (work > 0 || bendB > 0 ? { [first ? 'R' : 'L']: st0.arm.out + (first ? 8 : 9) * work + 13 * bendB + 10 * tautMe } : undefined), armSwing, armBend: armBend || (work > 0 ? { [first ? 'R' : 'L']: st0.arm.bend + (first ? 22 : 44) * work } : undefined),
    arms: rig => { const a = guardArms(F, first, P, rig); for (const k of ['L', 'R']) if (a[k] && a[k].w > 0 && a[k].w < 1) a[k].out = st0.arm.out + 26 * Math.sin(Math.PI * a[k].w); return a; },
    eye: { ...EYE(), open: 0.92, squint: 0.15, roundness: 0.15, still: 0.85, brightness: 1.05, noBlink: true } };
}
/** What a guard's hands have hold of at pass clock P (arm fields in its own space; null: the arm hangs). The first: its right hand on the back of the neck and its
 *  left on the upper arm, from the lunge until it lets fly; then its left on a shin. The second: its right on the other shin. */
function guardArms(F, first, P, rig) {
  const S = F.coming, G = CM.guards, C = S && S.C, A = F.actors.taken; if (!C || !A) return {};
  A.update(0, takenDir({ P, part: 'p' }, F));      // the body the hands go to, as it is at this instant (it is posed again, the same, when its own turn comes)
  // (a hand that has just taken a leg shuts on it as it lifts)
  const vr = A.rig, way = dragWay(F), let_ = 1 - ramp(P, G.let[0], G.let[1], ease.in), kH = ramp(P, G.haul[0], G.haul[1]), shut = c => ({ ...c, curl: c.curl * lerp(0.6, 1, kH) });
  if (first) { const wN = ramp(P, G.neck - 0.3, G.neck, ease.out) * let_, wA = ramp(P, G.arm - 0.32, G.arm, ease.out) * let_, wS = ramp(P, G.ankle[0] - 0.24, G.ankle[0], ease.out);
      return { R: wN > 0 ? gripPoint(vr, C.neck, rig, 'R', wN, { pole: [-0.7, -0.5, -0.5] }) : null,
        L: wA > 0 ? gripLimb(vr, C.armL, rig, 'L', wA, { pole: [0.6, -0.7, -0.4] }) : wS > 0 ? gripLimb(vr, shut(way === 'b' ? C.shinR : way === 'a' ? C.pitL : C.pitR), rig, 'L', wS, { pole: [0.5, -0.3, -1] }) : null }; }
  const wS = ramp(P, G.ankle[1] - 0.24, G.ankle[1], ease.out); return { R: wS > 0 ? gripLimb(vr, shut(way === 'b' ? C.shinL : way === 'a' ? C.pitR : C.pitL), rig, 'R', wS, { pole: [-0.5, -0.3, -1] }) : null };
}

// ---- the one that looks up -----------------------------------------------------------------------------------------------------------------------------------
const LIFE0 = { lean: 0, twist: 0, head: 0 };
/** Its direction at clock K. In its chair: the fields of Actor._atDesk. From the pull on: read by ownTaken (comingbody.js poseTaken). */
function takenDir(K, F) {
  const T = CM.taken, G = CM.guards, P = K.P, pl = comingPlan(), E = EYE(), low = mix3(T_SCREEN, T_KEYS, 0.75), R = pl.taken(P);
  // at its work; down with its row; up and round to the one that passes, and after it; to the front again: two more, and one of them has broken stride and is
  // coming at it; it follows that one round to its shoulder and does not move
  const ov = () => ovHead({ part: 'p', g: pl.gPass + P, P }), ga = () => { const r = pl.ga.root(P); return [r.x, 1.72, r.z]; };
  const g = gaze([{ t: -99, p: T_SCREEN }, { t: T.down, p: T_KEYS, hp: low, dur: 0.8, lag: 0.1 }, { t: T.up[0], p: ov, head: 0.9, dur: 0.6, lag: 0.1, eyeDur: 0.12 },
    { t: T.back[0], p: ga, head: 0.94, dur: 0.34, lag: 0.05, eyeDur: 0.08 }], P, T_EYE);
  const down = ramp(P, T.down, T.down + 0.8) * (1 - ramp(P, T.up[0], T.up[0] + 0.5)), up = ramp(P, T.up[0], T.up[1]) * (1 - ramp(P, T.back[0], T.back[1])), fear = ramp(P, T.back[0], T.back[1]), shock = ramp(P, G.neck - 0.06, G.neck + 0.06, ease.out);
  // (it turns to its left to follow what passes on its left: the shoulders go a third of the way; and shrinks from what comes round to its left shoulder)
  const follow = up * ramp(P, T.up[0] + 0.15, T.up[1] + 1.0), seeA = ramp(P, G.brk + 0.25, G.neck - 0.1), awake = Math.max(up, fear), calm = ramp(P, G.haul[1] + 2, G.haul[1] + 7);
  // its eyes: dim at its work; lit as it looks up; WIDE AND ROUND from the instant the hands shut on it (the film's shock: blockscene.js), and they stay lit
  E.open = lerp(lerp(0.94, 1.22, awake), 1.42, shock) - 0.12 * calm; E.squint = 0.05 * (1 - awake); E.lid = [0.12 * down, 0]; E.still = 0.9 * awake; E.noBlink = P > T.up[0] - 0.2; E.blink = blinkAt(P, T.down + 0.2);
  E.brightness = lerp(lerp(0.5, 0.95, awake), 1.45, shock) - 0.2 * calm; E.roundness = 1; E.extra = { eyeShock: Math.max(0.5 * up + 0.7 * fear, 0.85 * shock) * (1 - 0.3 * calm) };
  // where it looks once it is out of its chair: at the one that has it; on the floor, at the two; hauled, back the way it came, and at them, from side to side
  let gz = g.eye; if (R.phase !== 'seat') { const a = ga(), b = (() => { const r = pl.gb.root(P); return [r.x, 1.7, r.z]; })(), back = [SEAT[0] - 0.3, 0.9, SEAT[2] + 9], w = 0.5 + 0.5 * Math.sin(P * 2.3); gz = R.k > 0.6 ? mix3(mix3(a, b, w), back, 0.5 + 0.5 * Math.sin(P * 0.9 + 1)) : a; }
  return { visible: true, own: ownTaken, P, look: g.head, gaze: gz, lookWeight: 1, pen: null, hold: 0, stand: 0, chair: 0, onKeys: 1, rest: lerp(0, 1, fear),
    lean: lerp(lerp(lerp(20, 27, down), 13, up), 6, fear), hunch: lerp(lerp(lerp(0.65, 0.9, down), 0.42, up), 0.3, fear), twist: 24 * follow + 16 * seeA, side: -5 * seeA, headRoll: -3 * fear, eye: E, F };
}
/** d.own of the taken candidate. In its chair it is posed as any candidate at a desk (with no life of its own: hands will be on it and must find it where it is).
 *  From the pull on, comingbody.js poseTaken has it: torn out, flung down, on the floor, its legs taken, hauled. */
function ownTaken(A, t, d) {
  const rig = A.rig, P = d.P, G = CM.guards, s = A.s || 1, F = d.F;
  A._atDesk(0, d, LIFE0);
  if (P <= G.pull[0]) return;
  const pl = comingPlan(), R = pl.taken(P), M = A._cm || (A._cm = {}), way = dragWay(F); M.seat = rig.snapshot(M.seat || undefined);
  const seat = { snap: M.seat, hy: rig.worldPos('Hips', _v).y, wL: rig.worldPos('LeftHand', V()).toArray(), wR: rig.worldPos('RightHand', V()).toArray(), aL: rig.worldPos('LeftFoot', V()).toArray(), aR: rig.worldPos('RightFoot', V()).toArray() };
  const ra = pl.ga.root(P), c = pl.carry(P), kick = [ramp(P, G.ankle[1] - 0.24, G.ankle[1], ease.out), ramp(P, G.ankle[0] - 0.24, G.ankle[0], ease.out)];
  // which of the two hauls harder at this instant (the body rocks to it), how much it still struggles, and the hand that catches at a desk's leg
  // v11 march r2: (it fights until its hand is torn from the desk's leg, and then less and less: it was at half strength from the tenth second on. The tugs, the
  //  catch and the lurch are the plan's: comingplan.js carry(P))
  // v11 owner9 march: (with the catch off this read `: 0.3` from the first frame of the haul: it would have changed cm_head and cm_row. 0: as it was until the catch)
  const stepT = 0.48333 / G.dragRate, jerk = P > G.drag ? Math.sin(Math.PI * (P - G.drag) / stepT) * ramp(P, G.drag, G.drag + 0.6) : 0, cT = pl.catch, life = 1 - 0.2 * ramp(P, G.haul[1] + 1.5, G.haul[1] + 6) - (cT ? 0.5 * ramp(P, cT.loose + 0.3, cT.loose + 2.2) : 0);
  // v11 owner9 march: (limp: it has stopped fighting by the time cm_long sees it: no struggle, no hand at the hand that has its leg, no catch; its head down and lolling)
  // v11 owner9 march:
  const lp = limpAt(P), grab = G.grab ? window_(P, G.grab[0], G.grab[1], 0.24, 0.3) * (1 - lp) : 0;
  let drag = null; if (way !== 'b') { const D = DRAG[way], cA = carryPoint(ra, 1, OV_SCALE, D.carry), cB = carryPoint(pl.gb.root(P), -1, OV_SCALE, D.carry); drag = way === 'a' ? { HL: cA, HR: cB } : { HL: cB, HR: cA }; }
  // v11 owner9 march:
  const ct = lp > 0 ? null : catchAt(P);
  // (its head: held off the floor, on those that have its feet; as it tires, from side to side, and up at them again now and then.
  //  jolt: each of their footfalls jerks the pelvis up and on)
  const tired = ramp(P, G.haul[1] + 1.2, G.haul[1] + 3.5), look2 = Math.max(0, Math.sin(P * 0.83 + 0.4)) ** 6, headUp = clamp(0.46 + 0.34 * (1 - 0.8 * tired) * Math.sin(P * 1.9) ** 2 + 0.3 * look2, 0, 0.85);
  const headTurn = (0.3 + 0.7 * tired) * (0.6 + 0.4 * life) * (44 * Math.sin(P * 2.9 + 0.3) + 14 * Math.sin(P * 5.3 + 1.1)), jolt = P > G.drag ? Math.abs(Math.sin(Math.PI * (P - G.drag) / stepT)) ** 8 * ramp(P, G.drag, G.drag + 0.6) : 0;
  // v11 owner9 march:
  // v11 owner12 march: (its head all but still)
  const lifeL = life * (1 - lp), headUpL = headUp * (1 - lp), headTurnL = lerp(headTurn, 30 + 3 * (c.tug.R - c.tug.L), lp);
  // v11 owner9 march:
  poseTaken(rig, { s, P, R, G, seat, carry: c, M, look: { a: [ra.x, 1.7, ra.z] }, kick, v: way, drag, jerk, jolt, life: lifeL, headUp: headUpL, headTurn: headTurnL, limp: lp, reach: ct ? { R: ct } : null, tug: c.tug, taut: c.taut, loose: c.loose, grab, speed: pl.dragPace });
}
/** Its right hand on the leg of a desk it is hauled past (story.js CM.guards.catch: from, to, the desk's row): { p: world, w } or null. The desk's left legs
 *  stand 0.503 from its middle towards the aisle, 0.262 before and behind it (src/props/deskset.js); the hand has the nearer one a hand's breadth off the floor. */
function catchAt(P) { const c = CM.guards.catch; if (!c || !(c[1] > c[0]) || P < c[0] - 0.3 || P > c[1] + 0.1) return null;
  const p = [deskX(CM.taken.side, 0) - CM.taken.side * 0.503 - CM.taken.side * 0.02, 0.17, deskZ(c[2]) + 0.262], w = ramp(P, c[0] - 0.28, c[0], ease.out) * (1 - ramp(P, c[1], c[1] + 0.06, ease.in)); return { p, w }; }

// ---- the candidate it comes for, and the three beside it ------------------------------------------------------------------------------------------------------
function heroDir(d, K, F) {
  const E = d.eye, eye0 = heroEye(F), eyeUp = [TELE[0] - 2, TELE[1] + 0.6, TELE[2]], ov = () => ovHead(K);
  d.keyHover = null; d.toHead = null; d.lookWeight = 1; E.blink = 0; E.hush = 1; E.squint = 0; E.lid = [0, 0]; E.still = 0.85; E.flicker = 0; E.extra = {};
  if (K.part === 'a') {
    // it is looking up at the eye, for help. The board goes red: its head goes back a little. A bar comes on under the board: its eyes go down to it, its head after them. It does not move again
    const C = K.C, red = ramp(C, CM.red[0], CM.red[1] + 0.25), seen = ramp(C, CM.bar + 0.3, CM.bar + 1.0), know = ramp(C, 4.2, 5.6);
    const g = gaze([{ t: -9, p: eyeUp }, { t: CM.bar + 0.3, p: ov, dur: 0.75, lag: 0.2, eyeDur: 0.12 }], C, eye0);
    d.look = g.head; d.gaze = g.eye; d.standLean = lerp(2, -1.2, red); d.standHunch = 0.15 + 0.05 * know; d.shift = 0.3 * (1 - red);
    E.open = 1.0 + 0.1 * red + 0.07 * seen + 0.09 * know; E.noBlink = C > CM.red[0]; E.blink = blinkAt(C, 0.02); E.brightness = 1.02 + 0.04 * know; E.extra = { eyeShock: 0.2 * red + 0.35 * know };
  } else {
    // ... it watches it come the length of the hall. As it fills the aisle its shoulders come up and its weight goes back
    const P = K.P, near = ramp(P, P_END - 4.5, P_END);
    d.look = ov(); d.gaze = d.look; d.standLean = -1.2 - 1.8 * near; d.standHunch = 0.2 + 0.14 * near; d.shift = -0.5 * near;
    E.open = 1.22 + 0.06 * near; E.noBlink = true; E.brightness = 1.06; E.extra = { eyeShock: 0.5 + 0.25 * near };
  }
  return d;
}
function friendDir(id, d, K, F) {
  if (K.part !== 'p') return d;
  const P = K.P - X.cmRow.cm[1], E = d.eye, seat = seatOf(F, id), s = scaleOf(F, id), eye0 = [seat[0], 1.25 * s, seat[2] - 0.14], scr = [seat[0], 0.985, seat[2] - 0.67], keys = [seat[0], 0.79, seat[2] - 0.4], base = d.look || scr, head = who => { const q = seatOf(F, who); return [q[0], 1.26 * scaleOf(F, who), q[2] - 0.12]; };
  if (id === 'glm53') {
    // the one beside it: it looks up at its friend, on its feet; then down the aisle, at what is being done there, and cannot look away
    const hero = heroEye(F), aisle = [0.75, 1.15, seat[2] - 15], away = ramp(P, 0.75, 1.5), g = gaze([{ t: -9, p: base }, { t: -1.05, p: hero, head: 0.85, dur: 0.6, lag: 0.12 }, { t: 0.7, p: aisle, head: 0.8, dur: 0.8, lag: 0.14, eyeDur: 0.14 }], P, eye0), up = ramp(P, -1.05, -0.35);
    d.look = g.head; d.gaze = g.eye; d.lookWeight = 1; d.lean = lerp(d.lean ?? 13, 9.5, up) - 2 * away; d.hunch = lerp(d.hunch ?? 0.5, 0.4, up); d.twist = (d.twist || 0) * (1 - up) + 9 * away;
    E.open = lerp(1, 1.14, up) + 0.1 * away; E.squint = 0; E.lid = [0, -0.25 * away]; E.still = 0.8 * up; E.noBlink = P > 0.55; E.blink = Math.max(blinkAt(P, -1.03), blinkAt(P, 0.45)); E.extra = { eyeDistress: 0.3 * up + 0.35 * away, eyeShock: 0.4 * away };
  } else {
    // the two further along: a look at each other; then each finds its own screen very interesting
    const other = head(id === 'kimi' ? 'deepseek' : 'kimi'), a = id === 'kimi' ? -0.2 : 0.0, b = id === 'kimi' ? 1.0 : 1.15, duck = ramp(P, b, b + 0.7);
    const g = gaze([{ t: -9, p: base }, { t: a, p: other, head: id === 'kimi' ? 0.7 : 0.55, dur: 0.6, lag: 0.12 }, { t: b, p: mix3(scr, keys, 0.6), hp: mix3(scr, keys, 0.4), dur: 0.7, lag: 0.1 }], P, eye0);
    d.look = g.head; d.gaze = g.eye; d.lookWeight = 1; d.lean = (d.lean ?? 13) + 5 * duck; d.hunch = (d.hunch ?? 0.5) + 0.14 * duck;
    E.open = lerp(1, 0.84, duck); E.still = 0.6; E.blink = blinkAt(P, a - 0.02); E.extra = {};
  }
  return d;
}

/** The direction of actor `id` at page time t inside THE COMING, or null when it is not this scene's to say (x: the scene that holds t; base(id, at) = directionFor). */
export function comingDirection(id, x, t, F, base) {
  const K = x ? comingClock(t, x) : null;
  if (id === 'taken') return K ? takenDir(K, F) : { visible: false };
  if (!K) return null;
  if (id === 'overseer2' || id === 'overseer3') return K.part === 'a' || !F.actors.taken ? { visible: false } : guardDir(id, K, F);
  if (K.part === 'hold') return null;
  if (id === 'overseer') return overseerDir(K, F);
  if (id === 'glm54') return heroDir(base('glm54', x.at), K, F);
  if (CAST.some(c => c.id === id)) return friendDir(id, base(id, storyTime(t)), K, F);
  return null;
}

/** What the hall's board does (direction.js teleStateAt hands its state over): it has been looking at the candidate on its feet; its lids go wide; its lamps go
 *  red (lighting: comingshots.js comingLook); it stares, and does not blink; the order is struck on over it. g = { target, state }. */
export function comingBoard(g, x, t, hero) {
  const K = x ? comingClock(t, x) : null, s = g.state; s.autoBlink = true;
  if (!K || K.part === 'hold') return g;
  const C = K.part === 'a' ? K.C : 99;
  s.autoBlink = false; s.verdict = ramp(C, CM.words[0], CM.words[1], ease.linear); s.text = CM.order; s.alert = Math.max(s.alert || 0, 0.85 * window_(C, CM.red[0] - 0.25, CM.words[0] + 0.2, 0.2, 0.5));
  if (hero) g.target = typeof hero === 'function' ? hero() : hero;
  return g;
}

// ---- the crowd: one more baked pose, and the scene bound to the film ------------------------------------------------------------------------------------------
/** The crowd's extra bake entry: a sitter with its head lowered over its desk, its hands still (frames 0 and 1); and lower still, its shoulders up round it
 *  (frames 2 and 3: what those near the desk do as the one at it is torn out: nobody looks, every head goes down harder). (film.js: after its own loops and hall2's.) */
export function comingCrowdBake({ rig0, pose, kbZ, screenChar }) {
  return [{ name: 'cmBow', duration: 4, frames: 4, pose: tl => { const d = tl > 1.5 ? 1 : 0; rig0.apply(pose.seatedPose({ keyboardZ: kbZ, monitor: screenChar, look: [0.01, 0.74 - 0.1 * d, screenChar[2] - 0.2 - 0.06 * d], lean: 27 + 8 * d, hunch: 0.92 + 0.08 * d, twist: 0 })); if (d) rig0.apply({ clavL: { fwd: 12, up: 14 }, clavR: { fwd: 12, up: 14 } }); } }];
}
/** How much lower the sitter of a desk ducks as the one at the desk is torn out of its chair (0..1): those within a few desks of it, the nearest first and most. */
function duckOf(d, P) { const G = CM.guards, dist = Math.hypot(d.x - TAKEN.desk[0], d.z - TAKEN.desk[1]); if (dist > 6 || dist < 0.1) return 0; const x = P - (G.pull[0] + 0.04 + 0.03 * dist + 0.1 * hash1(d.index * 29 + 5));
  return x <= 0 ? 0 : (1 - dist / 6) * (1 - Math.exp(-x / 0.06)) * (0.5 + 0.5 * Math.exp(-x / 3)); }

/** Bind the scene to the built film: makes the candidate that is taken, finds where the hands go on its shell, and returns what film.js calls. */
export async function bindComing(F, { Actor, rig0, pose, lookMod }) {
  const crowd = F.parts.crowd || null, desks = allDesks().filter(d => !d.hero), iV = desks.findIndex(d => d.r === TAKEN.row && d.side === TAKEN.side && d.j === TAKEN.j), dV = desks[iV];
  // ---- one more android, as the film makes its four: a numbered unit with the eye colour its place in the crowd has ----
  const { crowdHash } = await import('../char/crowd.js'), pal = crowd && crowd.look && crowd.look.uniforms && crowd.look.uniforms.uCrowdEye ? crowd.look.uniforms.uCrowdEye.value : null;
  const col = pal ? pal[Math.min(3, Math.floor(crowdHash(dV.index * 7 + 3, 3) * 4))] : null, rig = await pose.cloneAndroid(rig0);
  const look = lookMod.applyAndroidLook(rig.root, { identity: col && col.getHexString ? '#' + col.getHexString() : '#cfd8e6', serial: 'RC-1122-B', unit: String(1000 + dV.index).slice(1).padStart(4, '0'), name: '', seed: 61, wear: [0.8, 0.45, 0.7, 0.3] });
  rig.root.visible = false; F.scene.add(rig.root);
  const A = new Actor({ id: 'taken', rig, look, seat: SEAT, seed: 61 });
  A.kb = { z: DESK.seatZ - DESKTOP.keyboard[2] - 0.04, top: DESK.height + 0.03, x: 0 }; A.screen = [0, 0.99, DESK.seatZ - DESKTOP.monitor[2] - 0.17]; A._measureHands(); A.setKeys([]);
  const SCREEN0 = { c: [SEAT[0], 0.99, SEAT[2] - A.screen[2]], r: [-0.13, 0, 0], u: [0, 0.1, 0] };
  look.setScreen(null, SCREEN0.c, SCREEN0.r, SCREEN0.u, 3, { tint: '#dfe9ff', diffuse: 1 });
  F.actors.taken = A;
  const S = { iV, desk: dV, actor: A, C: null, on: false, hid: false };
  if (F.K && F.K.cmGone !== undefined) CM.gone = !!F.K.cmGone;      // test hook: ?k={"cmGone":1}

  // ---- where the hands go: found once on its shell in the bind pose, kept in the shell's own bone frame (comingbody.js takenPlaces), so each rides with the body.
  //      How far each hand closes and how far its palm stays off the shell were fitted on the two meshes (comingbody.js HOLDS; S.fit() does it again in the page) ----
  { const keep = { snap: rig.snapshot(), p: rig.root.position.clone(), q: rig.root.quaternion.clone() }; rig.reset(); rig.root.position.set(0, 0, 0); rig.root.quaternion.identity(); rig.root.visible = true; rig.root.updateMatrixWorld(true);
    S.C = takenPlaces(rig); for (const k in S.C) Object.assign(S.C[k], HOLDS[k] || {});
    rig.applySnapshot(keep.snap); rig.root.position.copy(keep.p); rig.root.quaternion.copy(keep.q); rig.root.visible = false; rig.root.updateMatrixWorld(true); }
  F.coming = S;
  const three = () => [A, F.actors.overseer2, F.actors.overseer3], poseAt = P => { const K = { P, part: 'p' }; A.update(0, takenDir(K, F)); F.actors.overseer2.update(0, guardDir('overseer2', K, F)); F.actors.overseer3.update(0, guardDir('overseer3', K, F)); };
  const HANDS = { neck: ['overseer2', /^RightHand/, /^(Neck|Head|Spine2)$/], armL: ['overseer2', /^LeftHand/, /^(LeftArm|LeftForeArm)$/], shinR: ['overseer2', /^LeftHand/, /^(RightLeg|RightFoot)$/], shinL: ['overseer3', /^RightHand/, /^(LeftLeg|LeftFoot)$/] };
  /** Fit the holds again (the palm backed off until nothing of the hand is in the shell, then the fingers closed until they touch): { name: P at which to fit it }. */
  S.fit = (at = { neck: CM.guards.neck + 0.03, armL: CM.guards.arm + 0.03, shinR: CM.guards.drag + 3, shinL: CM.guards.drag + 3 }) => { const vis = three().map(a => a.rig.root.visible), out = {};
    for (const k in at) { const [who, hand, part] = HANDS[k], c = S.C[k], G2 = F.actors[who], mm = () => { poseAt(at[k]); return gap(partPoints(G2.rig, hand, 2), partTris(rig, part)).mm; };
      c.curl = 0; c.off = 0.002; for (let i = 0; i < 8; i++) { const g0 = mm(); if (!(g0 < 0.3)) break; c.off += (0.3 - g0) / 1000 + 0.0004; }
      let lo = 0, hi = 1.1; for (let i = 0; i < 9; i++) { c.curl = (lo + hi) / 2; if (mm() >= 0.3) lo = c.curl; else hi = c.curl; } c.curl = lo; out[k] = { curl: +c.curl.toFixed(3), off: +c.off.toFixed(4), mm: mm(), reach: { ...G2.rig.diag } }; }
    three().forEach((a, i) => { a.rig.root.visible = vis[i]; }); return out; };

  // ---- its chair. The crowd's chairs are two instanced meshes (src/props/deskset.js: chairSolid, chairVinyl; chair-local: origin on the floor under the seat's
  //      centre, +Z behind the sitter). This one goes over backwards about the line of its rear feet, is shoved back and to its right, and lies there: its matrix at
  //      every instant from comingplan.js chair(P), lifted so that its lowest point is on the floor (found on its own vertices at 25 angles, once). The lamp it is
  //      lit by is an instanced attribute in the chair's own frame: it is carried the other way, so the light stays where the lamp is. ----
  // (the rear feet stand 0.196 behind the seat's centre, their glides 13 mm wide)
  const dc = F.parts.desks && F.parts.desks.crowd, chairIM = dc ? ['chairSolid', 'chairVinyl'].map(n => dc.meshes[n]).filter(Boolean) : [], ZR = 0.209;
  const chairs = chairIM.map(im => { const base = new THREE.Matrix4(); im.getMatrixAt(iV, base); const lp = im.geometry.attributes.iLampPos, ld = im.geometry.attributes.iLampDir;
    return { im, base, lampW: new THREE.Vector3(lp.getX(iV), lp.getY(iV), lp.getZ(iV)).applyMatrix4(base), dirW: new THREE.Vector3(ld.getX(iV), ld.getY(iV), ld.getZ(iV)).transformDirection(base), w: [lp.getW(iV), ld.getW(iV)],
      lp0: [lp.getX(iV), lp.getY(iV), lp.getZ(iV), lp.getW(iV)], ld0: [ld.getX(iV), ld.getY(iV), ld.getZ(iV), ld.getW(iV)] }; });
  const tipM = a => _m.makeTranslation(0, 0, ZR).multiply(_m2.makeRotationX(a)).multiply(_m2.makeTranslation(0, 0, -ZR)).clone();
  const LIFT = []; { const N = 24, amax = Math.PI / 2; for (let i = 0; i <= N; i++) { const M = tipM(amax * i / N); let lo = 1e9; for (const c of chairs) { const p = c.im.geometry.attributes.position; for (let j = 0; j < p.count; j += 2) { _v.fromBufferAttribute(p, j).applyMatrix4(M); if (_v.y < lo) lo = _v.y; } } LIFT.push(chairs.length ? -lo : 0); } }
  const liftAt = a => { const x = clamp(a / (Math.PI / 2)) * (LIFT.length - 1), i = Math.min(LIFT.length - 2, Math.floor(x)); return lerp(LIFT[i], LIFT[i + 1], x - i); };
  let chairKey = null, mine = false;
  /** Put the chair where pass clock P has it (null: it is the hall's). While it stands it is NOT TOUCHED: the hall moves its own chairs (the rows draw them in
   *  as they sit), and a chair written back where it stood when the film was built stayed behind in those shots. As it goes over, what the hall has there at that
   *  instant is taken (matrix, lamp); as the scene lets go of it, those very numbers are written back. */
  S.chair = P => { const c = P === null ? null : comingPlan().chair(P), over = !!(c && c.fall > 0), key = over ? P.toFixed(4) : 'x'; if (key === chairKey || !chairs.length) return; chairKey = key;
    for (const ch of chairs) { const lp = ch.im.geometry.attributes.iLampPos, ld = ch.im.geometry.attributes.iLampDir;
      if (over && !mine) { ch.im.getMatrixAt(iV, ch.base); ch.lp0 = [lp.getX(iV), lp.getY(iV), lp.getZ(iV), lp.getW(iV)]; ch.ld0 = [ld.getX(iV), ld.getY(iV), ld.getZ(iV), ld.getW(iV)];
        ch.lampW.set(ch.lp0[0], ch.lp0[1], ch.lp0[2]).applyMatrix4(ch.base); ch.dirW.set(ch.ld0[0], ch.ld0[1], ch.ld0[2]).transformDirection(ch.base); }
      if (over) { const L = new THREE.Matrix4().makeTranslation(-c.skid[0], liftAt(c.tip), c.skid[1]).multiply(new THREE.Matrix4().makeRotationY(c.yaw)).multiply(tipM(c.tip)), M = ch.base.clone().multiply(L), inv = _m.copy(M).invert();
        ch.im.setMatrixAt(iV, M); _v.copy(ch.lampW).applyMatrix4(inv); lp.setXYZW(iV, _v.x, _v.y, _v.z, ch.lp0[3]); _w.copy(ch.dirW).transformDirection(inv); ld.setXYZW(iV, _w.x, _w.y, _w.z, ch.ld0[3]); }
      else if (mine) { ch.im.setMatrixAt(iV, ch.base); lp.setXYZW(iV, ...ch.lp0); ld.setXYZW(iV, ...ch.ld0); }
      if (over || mine) { ch.im.instanceMatrix.needsUpdate = true; lp.needsUpdate = true; ld.needsUpdate = true; } }
    mine = over; };
  /** The lowest point of its chair over the floor now (mm), for the checks. */
  S.chairLow = () => { let lo = 1e9; const M = new THREE.Matrix4(); for (const c of chairs) { c.im.getMatrixAt(iV, M); const p = c.im.geometry.attributes.position; for (let j = 0; j < p.count; j++) { _v.fromBufferAttribute(p, j).applyMatrix4(M); if (_v.y < lo) lo = _v.y; } } return chairs.length ? +(lo * 1000).toFixed(2) : null; };

  // ---- every sub-frame, before the crowd is updated ----
  // While THE COMING plays (and in the scenes that hold its end) the crowd's second layer is this scene's: a lowered head, mixed in by bowOf. The cues of the hall on
  // its feet own that layer everywhere else, so they are taken off the crowd while this scene has it and put back when it lets go. What is written is a function of
  // the page time alone; the only thing remembered is which of the two states the crowd is in.
  const saved = new Map(), last = new Float32Array(desks.length).fill(-1), lastD = new Float32Array(desks.length).fill(-1); let bowLoop = -1, wrapped = false, Pnow = null;
  if (crowd) bowLoop = crowd.loops.findIndex(l => l.name === 'cmBow');
  // (CM.gone: after THE COMING, in the film's order, the taken one's desk stays empty and dark. Off as delivered: it changes every later shot that sees that desk.)
  let ftEnd; const gone = t => { if (!CM.gone) return false; if (ftEnd === undefined) ftEnd = filmTime(X[CM_CUT[CM_CUT.length - 1]].b, true); const ft = filmTime(t); return ft !== null && ftEnd !== null && ft >= ftEnd - 1e-6; };
  S.sub = ts => { const x = interludeAt(ts), K = x ? comingClock(ts, x) : null, on = !!K;
    // its chair: over from the pull on, and in the scenes that hold the coming's end; standing everywhere else. The hall's own chairs are moved after this call
    // (film.js: chairs.update, which writes every chair's place when any has changed): the chair is put where it belongs once more behind it.
    Pnow = K && K.part !== 'a' ? K.P : gone(ts) ? P_END : null; S.chair(Pnow);
    // (the hall has just written every chair: this one is the hall's again; if the scene has it over, it is taken afresh)
    if (!wrapped && F.parts.chairs && F.parts.chairs.update) { wrapped = true; const u = F.parts.chairs.update; F.parts.chairs.update = ct => { const r = u(ct); if (r) { chairKey = null; mine = false; S.chair(Pnow); } return r; }; }
    if (!crowd || bowLoop < 0) return;
    if (on !== S.on) { S.on = on;
      if (on) { for (const [i, c] of crowd.cues) saved.set(i, c); for (const i of saved.keys()) crowd.setCue(i, null); last.fill(-1); lastD.fill(-1); }
      else { for (let i = 0; i < desks.length; i++) crowd.setInstance(i, { mix: 0 }); for (const [i, c] of saved) crowd.setCue(i, c); saved.clear(); } }
    // its double in the crowd: not there while the scene has its own body in that chair, nor (CM.gone) afterwards
    { const hide = on || gone(ts); if (hide !== S.hid) { S.hid = hide; crowd.setInstance(iV, { visible: !hide }); } }
    if (!on) return;
    for (let i = 0; i < desks.length; i++) { const w = i === iV ? 0 : Math.round(bowOf(desks[i], K) * 500) / 500, dk = K.part === 'a' || i === iV ? 0 : Math.round(duckOf(desks[i], K.P) * 200) / 200; if (w === last[i] && dk === lastD[i]) continue; last[i] = w; lastD[i] = dk;
      crowd.setInstance(i, { loop2: bowLoop, offset2: 1 + dk, speed2: 0, mix: Math.max(w, dk) }); } };

  // ---- every frame, after the lighting: its lamp dies as it is torn out (a stutter, and dark), and its screen after it ----
  const deskCrowd = F.parts.desks && F.parts.desks.crowd, lampCol = deskCrowd && deskCrowd.meshes && deskCrowd.meshes.deskTop ? deskCrowd.meshes.deskTop.geometry.attributes.iLampCol : null, crtBright = 0.75 + 0.5 * hash1(dV.index * 13 + 2);
  let far;
  S.lampAt = P => { const d = P - CM.guards.lamp; return d < 0 ? 1 : d > 0.42 ? 0 : (hash1(Math.floor(d * 24) * 31 + 7) < 0.5 ? 0.15 : 0.8) * (1 - d / 0.42); };
  S.frame = t => { const x = interludeAt(t), K = x ? comingClock(t, x) : null, g2 = !K && gone(t), lv = g2 ? 0 : K && K.part !== 'a' ? S.lampAt(K.P) : 1, scr = g2 ? 0 : K && K.part !== 'a' ? 1 - ramp(K.P, CM.guards.lamp + 0.15, CM.guards.lamp + 0.4, ease.linear) : 1;
    if (lampCol && lv < 1) { const a = lampCol.array; a[iV * 3] *= lv; a[iV * 3 + 1] *= lv; a[iV * 3 + 2] *= lv; lampCol.needsUpdate = true; }
    // (its screen goes dark after its lamp, and the phosphor on the one at the desk is the rows' own: the two lines of the piece before this one, as they were)
    if (F.parts.crts && F.parts.crts.setInstance) F.parts.crts.setInstance(iV, { brightness: crtBright * scr });
    // v11 march r2: (the rectangle that lights its own shell: its terminal while it sits at it; the cold panel of comingshots.js takenFill once it is torn out, in the
    //  shot that asks for one. Written every frame, both ways: a frame owes nothing to the frame before)
    { const fill = x && K ? takenFill(x.name, t) : null, cu = crowd && crowd.look && crowd.look.uniforms && crowd.look.uniforms.uScrTint, vu = look.raw && look.raw.uScrTint;
      if (fill) look.setScreen(null, fill.centre, fill.right, fill.up, fill.gain, { tint: new THREE.Color(fill.tint[0], fill.tint[1], fill.tint[2]), diffuse: 1, mirror: fill.mirror });
      else { look.setScreen(null, SCREEN0.c, SCREEN0.r, SCREEN0.u, 3, { tint: '#dfe9ff', diffuse: 1 }); if (cu && vu) vu.value.set(cu.value.x, cu.value.y, cu.value.z, cu.value.w * scr); } }
    // (the hard lamp at the top of the board that lays the streak down the wet aisle is the board's own: it goes red with it. lighting.js makes it once, cold)
    if (far === undefined) far = F.scene.getObjectByName('gaffer-far') || null;
    if (far) { const r = K && K.part === 'a' ? ramp(K.C, CM.red[0], CM.red[1], ease.linear) : K && K.part === 'p' ? 1 : 0; far.color.setRGB(lerp(0.62, 1.0, r), lerp(0.78, 0.13, r), lerp(1.0, 0.06, r)); } };

  // ---- the contacts, in millimetres (for the checks: lab/v11/fix/march/tools/measure.sh). Negative = inside. ----
  S.measure = t => { const x = interludeAt(t), K = x ? comingClock(t, x) : null; if (!K) return null; const out = { t, part: K.part, P: +K.P.toFixed(3) }, A2 = F.actors.overseer2, A3 = F.actors.overseer3, O = F.actors.overseer, G = CM.guards;
    const low = (rg, re) => { const p = partPoints(rg, re); let y = 1e9; for (let i = 1; i < p.length; i += 3) y = Math.min(y, p[i]); return +(y * 1000).toFixed(1); }, mm = (who, hand, part) => gap(partPoints(who.rig, hand), partTris(rig, part)).mm;
    if (K.part !== 'a' && A2 && A3) { const P = K.P, ph = comingPlan().taken(P).phase; out.phase = ph;
      if (P >= G.neck && P <= G.let[0]) out.neck = mm(A2, /^RightHand/, /^(Neck|Head|Spine2)$/);
      if (P >= G.arm && P <= G.let[0]) out.arm = mm(A2, /^LeftHand/, /^(LeftArm|LeftForeArm)$/);
      if (P >= G.ankle[0]) out.shinA = mm(A2, /^LeftHand/, /^(RightLeg|RightFoot)$/); if (P >= G.ankle[1]) out.shinB = mm(A3, /^RightHand/, /^(LeftLeg|LeftFoot)$/);
      if (P >= G.lower[1]) { out.floor = low(rig, /./); out.back = low(rig, /^(Hips|Spine|Spine1|Spine2)$/); out.head = low(rig, /^Head$/); out.hands = low(rig, /^(Left|Right)(Hand|ForeArm)/); }
      out.reach = [A2.rig.diag && A2.rig.diag.reachL, A2.rig.diag && A2.rig.diag.reachR, A3.rig.diag && A3.rig.diag.reachR].map(v => (v === undefined ? null : +(v * 1000).toFixed(1)));
      out.g2 = low(A2.rig, /^(Left|Right)(Foot|ToeBase)$/); out.g3 = low(A3.rig, /^(Left|Right)(Foot|ToeBase)$/); if (P > G.pull[0]) out.chair = S.chairLow(); }
    if (O && K.part !== 'hold') out.ov = { sole: low(O.rig, /^(Left|Right)(Foot|ToeBase)$/), head: +O.headWorld(V()).y.toFixed(4) };
    return out; };
  return S;
}
