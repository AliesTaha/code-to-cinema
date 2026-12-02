// touch.js (v11): the acting in the hall where two bodies meet. Three scenes outside the story clock (story.js X.blow, X.hands, X.taken), each a pure function of the
//   seconds since its start that gives EVERY figure its direction for src/char/actor.js: the four candidates and the three overseers.
//     blow    scene 8: GLM 5.4 is on its feet, looking for help. The overseer comes up the aisle fast, turns in beside it and strikes it once, backhanded, across the side
//             of the helmet; it goes down into its chair. The overseer looks down at it and goes. GLM 5.3 looks; GLM 5.4, head down, opens a hand to it twice (it is all
//             right); then its eyes narrow.
//     hands   scene 12: seated, each reaches across the gap between the desks; GLM 5.4's hand closes over GLM 5.3's and holds; GLM 5.3 shakes its head once; they part.
//     taken   scene 14: two overseers take GLM 5.4 by the upper arms, lift it and walk it down the aisle between them; GLM 5.3 stands, a hand out; a third overseer's
//             arm comes down across its chest.
//   direction.js routes to this file:   if (x && TOUCH[x.name]) return touchDirection(id, x, t, F, TOUCH_HELP);      (TOUCH_HELP: gaze, key, blinkAt, makePath, scriptOf, directionFor ...)
// How contact is made. The candidates are posed before the overseers, GLM 5.4 before GLM 5.3 (the order of film.actors: film.js must add the overseers after the cast).
//   Whoever is posed later reads the other's bones as they are at that instant and puts its hand there: a point of its own hand (given in the hand bone's frame) on a
//   point of the other's bone (given in that bone's frame), the hand turned to lie on the surface (handQuatW). Both points are on the meshes' real surfaces (measured:
//   lab/v11/touch/tools/probe_*.js), so the gap is what the README says it is, at any scale of either root. Nothing is kept from one instant to the next.
// Units: metres, seconds from the scene's start (tau), degrees. World: +X = towards GLM 5.3 and the rest of the row, -X = the central aisle, -Z = the telescreen.
import * as THREE from 'three';
import { HALL, CAST, DESK, heroDesk } from '../world/layout.js';
import { storyTime, X } from './story.js';
import { ramp, ease, lerp, clamp, window_ } from './util.js';
import { HAND, mixHand } from '/assets/characters/pose.js';
// v11 r3 walk2: the black units' one walk (src/film/blackwalk.js): under every black unit this file walks, and the overseer's way in to the blow and away from it
import { blackScript, blackTouch, poseBlack, APART, BLACK, ENTRY } from './blackwalk.js';      // v11 owner10 walk2: ENTRY
import { STYLE as BLACK_STYLE } from './comingwalk.js';
// v11 owner17 reach: the scene `remain` (REMAIN SEATED: the eye orders him down; no black unit, no blow) and whether the blow is in the cut at all
import { remainScene, REMAIN, blowInFilm } from './remain.js';

/** Length of each scene in frames at 24 a second (story.js X.blow / X.hands / X.taken must span exactly this). */
export const TOUCH_LEN = { blow: 312, hands: 204, taken: 312 };
/** The scenes this file directs (direction.js asks TOUCH[x.name]), with the beats other files time themselves by (cameras: src/film/touchshots.js; sound: README). */
export const TOUCH = {
  hands: { reach54: 1.4, reach53: 1.9, meet: 2.9, closed: 3.3, squeeze: 3.55, shake: [4.55, 5.5], open: 5.45, part: 5.8, back: 6.9 },
  // the blow: seconds from the scene's start. see: the candidate sees the overseer coming; ask: its hand begins to go up; hit: the hand meets the helmet; catch: its hands
  // come down on the desk's edge; sit .. seated: it goes down into its chair; pull: it draws the chair in under the desk; look: the overseer looks down at it until `turn`,
  // turns on the spot until turn[1] and walks from `go`; ok: the two times its near hand opens to GLM 5.3 ([down, up, down, up]); anger: its eyes narrow
  blow: (h => ({ see: 0.9, ask: h - 2.35, hit: h, catchR: h + 0.22, catchL: h + 0.36, sit: h + 0.38, seated: h + 1.2, pull: [h + 2.1, h + 2.8], turn: [h + 1.95, h + 2.85], go: h + 2.85, leave: h + 2.85,
    ok: [h + 4.2, h + 4.75, h + 4.95, h + 5.5], anger: h + 6.1 }))(globalThis.__bl?.hit ?? 4.8),
  // the taking: arrive: the two are at its chair; grabA / grabB: each hand comes to its arm and closes ([from, closed]); lift: it is brought to its feet; drag: it is
  // pulled sideways out of its place into the aisle; walk: the three set off down the aisle; rise53: GLM 5.3 gets up; reach53: its hand goes out; bar: the third
  // overseer's arm comes down ([from, on its chest]); back: GLM 5.4 looks back ([from, to]); sink53: GLM 5.3's hand comes down
  taken: { arrive: 1.3, grabA: [1.35, 1.72], grabB: [1.52, 1.9], lift: [2.0, 3.2], drag: [3.3, 4.95], walk: 4.95, rise53: [3.3, 4.45], reach53: [4.2, 4.85], bar: [4.5, 4.9], back: [6.7, 8.0], sink53: [10.7, 12.3] },
};

const TELE = HALL.telescreen.center, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _m = new THREE.Matrix4();
const SEAT = Object.fromEntries(CAST.map(c => { const p = heroDesk(c); return [c.id, [p.x, 0, p.z + DESK.seatZ]]; }));      // where each candidate sits (world)
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const RAD = Math.PI / 180, DESK_EDGE = heroDesk(CAST[0]).z + DESK.depth / 2, DESK_TOP = DESK.height;      // the near edge of the candidates' desks (world z) and their tops (y)
/** A point given in a standing figure's own space (metres at scale 1: +x its left, +z the way it faces), in the world, for a root at o = { x, z, yaw } of scale s. */
const own = (o, p, s = 1) => { const c = Math.cos(o.yaw), n = Math.sin(o.yaw); return [o.x + s * (p[0] * c + p[2] * n), s * p[1], o.z + s * (-p[0] * n + p[2] * c)]; };
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len3 = a => Math.hypot(a[0], a[1], a[2]), nrm3 = a => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- surfaces, measured on the mesh in the bind pose (character metres; lab/v11/touch/work/rig_probe.json, hand_probe.json) --------------------------------------
// Points of a hand are given as for a LEFT hand in the hand bone's frame: +x to the fingertips, +y the back of the hand, +z the thumb side (the actor mirrors x for a right hand).
export const SURF = {
  palm: [0.055, -0.0205, -0.004],            // the hollow of the palm (the skin there is 20.5 mm under the bone's plane; pose.js's 'palm' point is 12 mm inside the hand)
  heel: [0.012, -0.0315, -0.004],            // the heel of the hand
  back: [0.040, 0.0315, -0.005],             // the crown of the back of the hand
  knuckles: [0.092, 0.0165, -0.003],
  headSide: 0.0881, headSideY: 0.088,        // the helmet's round side plates: half the helmet's width, and their height above the head joint
  upperArm: { at: 0.185, r: 0.0465 },        // the narrow of the upper arm: metres from the shoulder joint along the bone, and its radius there
  chestFront: 0.143,                         // the front of the chest plate, metres in front of the Spine2 joint (at its height)
};

// ---- helpers ------------------------------------------------------------------------------------------------------------------------------------------------------
/** The hand bone's WORLD orientation for a hand whose fingers point along f and whose back faces n (world directions; n is made square to f). */
export function handQuatW(side, f, n) { const x = V(...f).normalize(); if (side === 'R') x.negate(); const y = V(...n); y.addScaledVector(x, -y.dot(x)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(x, y, V().crossVectors(x, y))); }
/** A point given in a bone's own frame (character metres), in the world, as the rig is posed now. `side`: the point is a hand point written for a left hand. */
export function onBone(rig, bone, local, side = null) { const s = rig.root.scale.x, p = V(side === 'R' ? -local[0] : local[0], local[1], local[2]).multiplyScalar(s); return rig.worldPos(bone).add(p.applyQuaternion(rig.worldQuat(bone))).toArray(); }
/** A direction given in a bone's own frame, in the world. */
export function dirOfBone(rig, bone, local) { return V(...local).applyQuaternion(rig.worldQuat(bone)).normalize().toArray(); }
const rigOf = (F, id) => (F.actors[id] ? F.actors[id].rig : null);
// ---- what the board says and where its eye looks --------------------------------------------------------------------------------------------------------------------
/** Called by direction.js teleStateAt inside these scenes. g = { target, state } as the story has it at the cut-in; H = the protagonist's seated head. */
export function touchTele(x, tau, g, H, W) {
  // v11 r2 taken: a registered scene writes the board itself
  if (MORE[x.name] && MORE[x.name].tele) return MORE[x.name].tele(x, tau, g, H, W);
  if (x.name === 'blow') { const B = TOUCH.blow, down = ramp(tau, B.hit ?? 2, (B.hit ?? 2) + 0.9); g.target = [H[0], H[1] + 0.45 * (1 - down), H[2]];
    // (the order is on the board when the scene begins: it went up as the overseer set out, in the film's COMING, and stands until the overseer has gone)
    const v = 1 - ramp(tau, (B.leave ?? 4) + 0.9, (B.leave ?? 4) + 1.5); if (v > 0) { g.state.verdict = v; g.state.text = W.SEATED_ORDER; } }
  return g;
}

/** How bright a candidate's desk lamp is at page time t, as a factor on what the story has it (direction.js lampLevel): GLM 5.4's goes out as it is walked away. */
export function touchLamp(id, t) { const B = TOUCH.taken, x = X.taken; return x && id === 'glm54' && t >= x.a && t < x.b + 1e-6 ? 1 - ramp(t - x.a, B.walk + 0.9, B.walk + 1.15, ease.out) : moreLamp(id, t); }
// v11 r2 taken: (the same for a registered scene)
const moreLamp = (id, t) => { let v = 1; for (const k in MORE) if (MORE[k].lamp) v *= MORE[k].lamp(id, t); return v; };

// ---- the scenes ------------------------------------------------------------------------------------------------------------------------------------------------------
/** The direction of actor `id` at page time t inside scene x. K = direction.js TOUCH_HELP. */
export function touchDirection(id, x, t, F, K) {
  const tau = t - x.a, cast = CAST.some(c => c.id === id);
  if (!F || !F.actors || !F.actors[id]) return { visible: false };
  const S = SCENES[x.name]; if (!S) return { visible: false };
  const fn = S[id] || (cast ? S.others : null); if (!fn) return { visible: false };
  // v11 r3 walk2: (a black unit that a scene of this file walks gets feet under it: src/film/blackwalk.js blackTouch lays THE walk under the scene's own trajectory)
  const c = { id, x, t, tau, F, K, sc: cast ? K.scriptOf(id, F) : null }; return blackTouch(fn(c), c, fn, S);
}
/** A candidate as the story has it at the cut-in, with everything a scene may not inherit switched off (a blink in mid-air, a pen in the hand, a hand at the head). */
function fromStory(c) { const d = c.K.directionFor(c.id, c.x.at, c.F), E = d.eye; E.blink = 0; E.hush = 1; E.noBlink = false; E.extra = {};
  d.pen = null; d.hold = 0; d.keyHover = null; d.toHead = null; d.lift = null; d.pivot = null; d.walk = null; d.stand = 0; d.chair = 0; d.hipsBack = 0; d.shift = 0; d.headRoll = 0; return d; }
/** Fixations (times in seconds of the scene) -> d.look, d.gaze and the cued blinks. */
function gz(c, d, keys, origin) { const g = c.K.gaze(keys.map(k => ({ ...k, t: c.x.a + k.t })), c.t, origin); d.look = g.head; d.gaze = g.eye; d.eye.blink = Math.max(d.eye.blink || 0, g.blink); return g; }
/** The three who are not in a scene carry on as the story has them (its ambient clock). */
const carryOn = c => c.K.directionFor(c.id, storyTime(c.t), c.F);

const SCENES = { hands: {}, blow: {}, taken: {} };
// v11 r2 taken: the scenes of src/film/taken.js are of this kind too and register here: a name, its beats (for TOUCH), a direction for each figure, and
// `more`: { tele(x, tau, g, H, W): what the board says, lamp(id, t): a factor on a candidate's desk lamp }
const MORE = {};
export function touchRegister(name, beats, byId, more = {}) { TOUCH[name] = beats; SCENES[name] = byId; MORE[name] = more; }

// =====================================================================================================================================================================
// HANDS (scene 12). Where the two hands meet: over the gap between the two desks, level with the desks' near edges.
// GLM 5.3 offers its left hand palm up. GLM 5.4's right hand comes down across it at a right angle and closes over its four fingers: the heel of GLM 5.4's palm on
// GLM 5.3's forefinger, its own fingers hooked round GLM 5.3's little finger, its thumb clear of the fingertips. (Palm on palm did not work for these hands: the ball of
// each thumb stands 25 mm proud of the hollow of the palm, and two of them cannot share one place.) GLM 5.4 is posed first; GLM 5.3's fingers are put under GLM 5.4's
// palm as that palm really is at that instant.
// =====================================================================================================================================================================
const HN = (() => { const a = SEAT.glm54, b = SEAT.glm53, c45 = Math.SQRT1_2, M = [(a[0] + b[0]) / 2, 0.905, a[2] - 0.20], f54 = [c45, 0, -c45], f53 = [-c45, 0, -c45];
  const roll = (globalThis.__hn?.roll ?? 10) * Math.PI / 180, n54 = [c45 * Math.sin(roll), Math.cos(roll), c45 * Math.sin(roll)];      // its hand is rolled 10 degrees, thumb side up: the ball of its thumb rides clear of GLM 5.3's fingertips
  return { M, f54, f53, q54: handQuatW('R', f54, n54),
    P53: [0.135, -0.0100, -0.0065],      // GLM 5.3's hand: the pads of its fingers, half way along (left-hand frame)
    P54: [globalThis.__hn?.x ?? 0.0305, -(globalThis.__hn?.sep ?? 36.3) / 1000 + 0.010, globalThis.__hn?.z ?? -0.020],      // GLM 5.4's hand: the point 37 mm under its palm that lies on them (its bone plane is then 47 mm over GLM 5.3's: the heel is 32 deep, a finger 10)
    open54: { Thumb: [-6, -20, 8, 8, 6], Index: [8, 10, 6, 3], Middle: [9, 11, 6, 0], Ring: [10, 12, 7, -3], Pinky: [12, 13, 7, -7] },
    shut54: { Thumb: [-4, -12, 10, 12, 8], Index: [78, 36, 52, 2], Middle: [82, 34, 55, 0], Ring: [84, 34, 55, -2], Pinky: [86, 32, 52, -5] },
    flat53: { Thumb: [-14, globalThis.__hn?.th ?? -28, 0, 6, 4], Index: [globalThis.__hn?.ext ?? -8, 2, 0, 2], Middle: [globalThis.__hn?.ext ?? -8, 2, 0, 0], Ring: [(globalThis.__hn?.ext ?? -8) + 1, 2, 0, -2], Pinky: [(globalThis.__hn?.ext ?? -8) + 1, 2, 0, -5] },      // pressed flat, a little past straight, under the hand that holds them
    easy53: { Thumb: [4, -12, 6, 10, 8], Index: [16, 24, 12, 3], Middle: [18, 26, 14, 0], Ring: [20, 28, 14, -3], Pinky: [22, 28, 14, -6] } }; })();
/** How far each has gone into the reach (0 at its desk .. 1 leaning across), and how far the hold is on. */
function handsBeats(tau) { const B = TOUCH.hands;
  return { u54: ramp(tau, B.reach54, B.reach54 + 1.05) * (1 - ramp(tau, B.part + 0.1, B.back)), u53: ramp(tau, B.reach53, B.reach53 + 0.85) * (1 - ramp(tau, B.part + 0.55, B.back + 0.6)),
    down: ramp(tau, B.meet - 0.32, B.meet, ease.inOut), close: ramp(tau, B.meet + 0.02, B.closed) * (1 - ramp(tau, B.open, B.open + 0.3)), hold: tau >= B.meet - 0.34 && tau < B.open + 0.3,
    squeeze: window_(tau, B.squeeze, B.squeeze + 0.75, 0.16, 0.4), lift: ramp(tau, B.open + 0.22, B.part + 0.25) }; }
/** GLM 5.4's right hand: where the point HN.P54 of it is, and its fingers. */
function hand54(tau) { const b = handsBeats(tau), M = HN.M, hover = 0.05;
  const from = add(M, [-0.20, 0.07, 0.06]), over = add(M, [0, hover, 0]), u = ramp(tau, TOUCH.hands.reach54, TOUCH.hands.reach54 + 1.0);
  let p = mix3(from, over, u); p = add(p, [-0.05 * b.lift, -hover * b.down + 0.06 * b.lift, 0.03 * b.lift]);
  return { p, fingers: mixHand(HN.open54, HN.shut54, clamp(0.9 * b.close + 0.1 * b.squeeze * b.close)) }; }
SCENES.hands.glm54 = c => { const { tau, sc } = c, d = fromStory(c), B = TOUCH.hands, b = handsBeats(tau), E = d.eye, other = [SEAT.glm53[0] - 0.12, 1.2, SEAT.glm53[2] - 0.2], h = hand54(tau);
  d.rest = { L: 0, R: 1 - ramp(tau, B.back - 0.5, B.back + 0.5) }; d.onKeys = 1;
  d.touch = { R: { w: ramp(tau, B.reach54, B.reach54 + 0.55) * (1 - ramp(tau, B.part + 0.2, B.back + 0.1)), target: h.p, point: HN.P54, quat: HN.q54, pole: [-0.6, -1, -0.55], fingers: h.fingers, clav: { fwd: 6 + 8 * b.u54, up: 4 * b.u54 } } };
  d.lean = lerp(11, 14, b.u54); d.hunch = lerp(0.4, 0.5, b.u54); d.side = -14 * b.u54; d.twist = -11 * b.u54; d.hipsRoll = -1.5 * b.u54; d.hipsX = -0.02 * b.u54; d.headRoll = -3 * b.u54;
  gz(c, d, [{ t: -1, p: sc.sh(121, 92), hp: mix3(sc.sh(121, 92), sc.S.c, 0.4) }, { t: 0.45, p: other, head: 0.9, dur: 0.6, blink: true }, { t: B.reach54 + 0.55, p: HN.M, head: 0.75, dur: 0.5 },
    { t: B.closed + 0.1, p: other, head: 0.9, dur: 0.5, blink: true }, { t: B.open - 0.05, p: HN.M, head: 0.6, dur: 0.45 }, { t: B.part + 0.35, p: sc.S.c, hp: sc.S.c, dur: 0.8, lag: 0.15, blink: true }], sc.eyeSeat);
  const warm = window_(tau, 0.6, B.part + 0.3, 0.6, 0.6), firm = ramp(tau, B.part + 0.3, B.back);
  E.open = lerp(0.96, 0.9, warm) + 0.12 * firm; E.squint = 0.06; E.lid = [0.1 * warm, -0.18 * warm]; E.still = 0.5; E.brightness = 1 + 0.08 * warm + 0.1 * firm; E.extra = { eyeSmile: 0.28 * warm * (1 - firm), eyeResolve: 0.35 * warm + 0.6 * firm };
  return d; };
SCENES.hands.glm53 = c => { const { tau, sc, F } = c, d = fromStory(c), B = TOUCH.hands, b = handsBeats(tau), E = d.eye, other = [SEAT.glm54[0] + 0.12, 1.2, SEAT.glm54[2] - 0.2], r54 = rigOf(F, 'glm54');
  d.rest = 1; d.onKeys = 0;
  // its hand: out from its desk, turning palm up as it comes; then its fingers wherever GLM 5.4's palm really is
  const turn = ramp(tau, B.reach53 + 0.1, B.reach53 + 0.75), ang = Math.PI * turn, fl = HN.f53, th = [-fl[2], 0, fl[0]];      // (th: where its thumb points with the palm down)
  const q = handQuatW('L', fl, [-Math.sin(ang) * th[0], Math.cos(ang) - 0.0001, -Math.sin(ang) * th[2]]);
  const from = add(HN.M, [0.22, -0.05, 0.07]); let p = mix3(from, HN.M, ramp(tau, B.reach53, B.reach53 + 0.8));
  if (b.hold && r54) { const under = onBone(r54, 'RightHand', HN.P54, 'R'), k = ramp(tau, B.meet - 0.34, B.meet - 0.1) * (1 - ramp(tau, B.open + 0.1, B.open + 0.3)); p = mix3(p, [under[0], Math.min(p[1], under[1]), under[2]], k); }      // (while GLM 5.4's hand is still coming down, GLM 5.3's waits under it, level)
  const after = ramp(tau, B.open + 0.12, B.part + 0.5); p = add(p, [0.015 * after, -0.02 * after, 0]);
  const slack = ramp(tau, B.part + 0.5, B.back + 0.4), given = ramp(tau, B.reach53 + 0.2, B.reach53 + 0.8) * (1 - slack);
  d.touch = { L: { w: ramp(tau, B.reach53, B.reach53 + 0.5) * (1 - ramp(tau, B.part + 0.6, B.back + 0.7)), target: p, point: HN.P53, quat: q, pole: [0.6, -1, -0.55],
    fingers: mixHand(HN.easy53, HN.flat53, given), clav: { fwd: 6 + 8 * b.u53, up: 4 * b.u53 } } };
  d.lean = lerp(12, 15, b.u53); d.hunch = lerp(0.5, 0.55, b.u53); d.side = 15 * b.u53; d.twist = 11 * b.u53; d.hipsRoll = 0; d.hipsX = 0.02 * b.u53; d.headRoll = 3 * b.u53;
  const reachPt = tt => hand54(tt - c.x.a).p;
  gz(c, d, [{ t: -1, p: other, hp: other }, { t: B.reach54 + 0.4, p: reachPt, head: 0.7, dur: 0.45 }, { t: B.meet + 0.05, p: HN.M, head: 0.7, dur: 0.3 }, { t: B.squeeze + 0.2, p: other, head: 0.92, dur: 0.5, blink: true },
    { t: B.open + 0.25, p: HN.M, head: 0.5, dur: 0.4 }, { t: B.part + 0.55, p: other, head: 0.9, dur: 0.6, blink: true }], sc.eyeSeat);
  // it understands, and says no with its head: once to its right, once to its left, and back
  const [s0, s1] = B.shake, ph = clamp((tau - s0) / (s1 - s0)), shake = Math.sin(2 * Math.PI * ph) * Math.sin(Math.PI * ph); d.headPush = { yaw: 15 * shake, neck: 0.4 };
  const knows = ramp(tau, B.squeeze + 0.25, B.squeeze + 0.7), start = window_(tau, B.squeeze + 0.25, s0 + 0.2, 0.2, 0.5), grief = ramp(tau, s0 - 0.3, s0 + 0.5);
  E.open = lerp(0.95, 1.16, start) - 0.1 * grief; E.squint = 0.05; E.lid = [0.16 * grief, -0.45 * grief]; E.still = 0.6 * knows; E.noBlink = tau > B.squeeze && tau < s0; E.blink = Math.max(E.blink, c.K.blinkAt(tau, s1 + 0.15));
  E.brightness = 1 + 0.08 * start; E.flicker = 0.12 * grief; E.extra = { eyeShock: 0.45 * start, eyeDistress: 0.85 * grief };
  return d; };
SCENES.hands.others = carryOn;

// =====================================================================================================================================================================
// THE BLOW (scene 8 c) and THE QUESTION (scene 8 d), as rebuilt in round two (lab/v11/fix/blow/README.md; what lab/v11/touch built is in the three lines of history
// below). The owner: "He should hit him ... on the head in a non-comical fashion, like something that actually hurts, and then he rubs his head or something, and then
// he sits down." And: "There's no hesitation ... looking at his friends ... two hands up, asking, 'What's going on?' Palms to the sky."
//   blow   GLM 5.4 is on its feet where the film's COMING leaves it: its weight back, its eyes wide on what is coming. The overseer comes on up the aisle as it came
//          the length of the hall (the same line, the same slow heavy step from footprints: src/film/gait.js), rounds the corner of the desk, and stands at its left
//          shoulder. The candidate's hand goes half up, open: it only wanted to ask. The overseer says nothing and orders nothing: its last foot comes down, and its
//          left hand opens and whips back across, the back of the flat hand on the side plate of the helmet. The head goes over to its right shoulder and forward, the
//          body after it; its right foot scuffs a step to the side; its right hand comes down flat on the top of its terminal and takes its weight, the elbow giving.
//          It stays so: bent over its desk, its head hanging, its eyes shut. The overseer takes half a step back and stands over it. Its left hand, which the blow
//          has brought up before its chest, goes up to the place, slowly, lies on the plate and rubs it, twice, the head bowed into the hand. Then it lets itself down
//          into its chair, slowly, by itself, the hand still at its head; the hand comes down to the desk. When it is down the overseer turns away and walks on up the
//          aisle, behind the row. The order leaves the board; the red dies. GLM 5.3 has watched with wide eyes and not dared to turn its head; Kimi and DeepSeek
//          have not dared to look at all.
//   ask    Seated. The steps go away behind them. It lifts its head, turns to its friends, and both hands come off the desk, open, palms up, the shoulders with them:
//          what is going on? GLM 5.3 shakes its head a little. Kimi shrugs. DeepSeek looks at its own glass. Its hands sink. It turns to its screen and looks at
//          it; at the mouse; its left hand goes out over the mouse, stops short, and takes it. It ends in the pose the next scene (X.g9, the way round) begins in.
// The candidates are posed first: the overseer's hand is put on the plate where the head really is at that instant. The candidate's own hand on its own helmet is
// put there by the actor after its head is posed (actor.js touch.self). Nothing is kept from one instant to the next.
// (lab/v11/touch had: the overseer in at 0.86 of a walk's pace on the walk clip; the candidate knocked down into its chair in eight tenths of a second, both hands on
//  the desk; the overseer turning on the spot and going back down the aisle; "it is all right" with an open hand to GLM 5.3; anger. The strike itself is that piece's.)
// =====================================================================================================================================================================
import { standingPose } from '/assets/characters/pose.js';
import { makeGait, solveLegs, FOOT } from './gait.js';
import { termTime } from './story.js';
// v11 r3 reach: the blow as a blow, and the one beside it who reaches to hold it (src/film/reach.js lays itself over this section's directions)
import { reachBind, reachBeats, reachAskBeats, REACH_LEN, reachOverseer, reachHero, reachFriend, reachAskHero } from './reach.js';
// v11 r2 blow: the beats of the two scenes (the table at the head of this file keeps what lab/v11/touch had for `blow`; these stand). Seconds from the start of `blow`.
//   hit: the hand meets the helmet (4.8, as it was: the cut list comes in 2.05 s before it, at 2.75). ask: its hand goes half up ([from, to]). catchR: its right hand is
//   down on the top of its terminal (there is no catchL any more: the left hand finds nothing). still: it does not move ([from, to]). up: its left hand goes up to the place ([from, on the plate]). rub: the hand rubs ([from, to]; `strokes`
//   times there and back). sit .. seated: it lets itself down into its chair. off: the hand leaves its helmet and comes down to the desk ([from, to]). pull: it draws
//   its chair in. turn: the overseer's first foot leaves the floor to turn away. leave: touchTele (above) takes the order off the board 0.9 to 1.5 s after it.
//   red: the board's red dies ([from, to]; touchshots.js touchRed).
// v11 r3 walk2:
/** The overseer's walk: THE ONE WALK (src/film/blackwalk.js), at the pace and stride THE COMING has (story.js CM.rate 0.563, CM.stride 0.9: 0.85 m/s, a step of 0.73 m
 *  every 0.86 s), on the coming's line down the aisle. (It was a walk from footprints: a step of 0.556 m every 0.78 s, a foot 0.44 s in the air, a seventh of the walk
 *  clip in its trunk and arms, its pelvis carried 45 mm low, its feet 20 cm apart: the owner's "like they shit their pants".) */
// v11 owner10 walk2: (the owner, 30 Nov 11:20: "the walk of the proctors is still too slow ... take the code of ... the initial walk ... at entry ... and literally
//  give that code ... to the evil proctor's walk". It walks as the four walk into the hall: the clip whole, at its own speed and stride, 1.68 m/s at its size
//  (blackwalk.js ENTRY, comingwalk.js poseWalk, actor.js _walkClip). It was pace 0.85, stride 0.9.)
const OVW = { pace: ENTRY.pace(1.07), stride: ENTRY.k, lane: 0.55 };      // v11 owner10 walk2:
TOUCH.blow = (h => ({ hit: h, see: 0, ask: [h - 1.8, h - 1.05], catchR: h + 0.3, still: [h + 0.9, h + 1.45], up: [h + 1.45, h + 2.2], rub: [h + 2.2, h + 4.2], strokes: 2, sit: h + 4.4, seated: h + 6.5,
  off: [h + 5.45, h + 6.75], pull: [h + 7.15, h + 7.95], turn: h + 6.1, leave: h + 7.2, red: [h + 8.3, h + 9.5] }))(globalThis.__bl?.hit ?? 4.8);
TOUCH_LEN.blow = 348;
// v11 r3 reach: what follows the hit is 35 frames later (GLM 5.3 holds it; the bar finds GLM 5.3; it lets go), and the scene has more beats: reach.js reachBeats
Object.assign(TOUCH.blow, reachBeats()); TOUCH_LEN.blow = REACH_LEN.blow;
// `ask`: seconds from ITS start. turn: its head goes to its friends ([eyes, head there]). palms: its hands come up ([from, up]); again: the second, smaller lift; sink:
// they go down ([from, down]). no: GLM 5.3 shakes its head ([from, to]). shrug: Kimi's shoulders ([from, up, down, gone]). peek: DeepSeek's eyes, and back ([from, to]).
// glass: it turns to its screen. mouse: its eyes go to the mouse. reach: its left hand goes out ([from, over it, stopped until, on it]). join: it settles into the
// first frame of the scene that follows ([from, to]).
TOUCH.ask = { turn: [0.4, 1.3], palms: [1.0, 1.8], again: 1.9, sink: [3.75, 4.6], no: [2.55, 3.6], shrug: [2.85, 3.25, 3.7, 4.15], peek: [3.2, 3.6], glass: 4.5, mouse: 5.6, reach: [5.9, 6.6, 6.95, 7.55], join: [7.5, 8.2] };
TOUCH_LEN.ask = 198;
// v11 r3 reach: in `ask` GLM 5.3 looks at its friend a moment longer than the others (8 frames more: reach.js reachAskBeats)
Object.assign(TOUCH.ask, reachAskBeats()); TOUCH_LEN.ask = REACH_LEN.ask;
// (`ask` runs on from the end of `blow`: the overseer is on the same clock in both)
const LB = () => TOUCH_LEN.blow / 24;

const BL = { s54: null };
/** A heavy foot (the coming's own): it leaves the floor late and low and is set down flat: the share of the walk clip's swing each footfall takes is cut. */
const heavyFeet = (g, k = 0.6, from = 1) => { for (const f of ['L', 'R']) g.feet[f].forEach((b, i) => { if (i >= from) b.ks *= k; }); return g; };
/** The blow's numbers. Where the overseer comes to stand depends on how tall the candidate is (a taller one's helmet is further up from the overseer's shoulder: it stands
 *  nearer), so they are made when the scene is first played, and again if the candidate's size has changed. */
function blowSetup(F) { const s54 = F && F.actors && F.actors.glm54 ? F.actors.glm54.rig.root.scale.x : 1, g = globalThis.__bl || {}; if (BL.s54 === s54 && BL.rev === (g.rev ?? 0)) return BL;
  const S = SEAT.glm54, B = TOUCH.blow, yaw = (g.yaw ?? 78) * RAD, end = { x: S[0] + (g.dx ?? -0.497 + 0.7 * (s54 - 1)), z: S[2] + (g.dz ?? 0.08), yaw };
  const ov = F && F.actors && F.actors.overseer, s = ov ? ov.rig.root.scale.x : 1.07, lane = g.lane ?? OVW.lane, R = (end.x - lane) / (1 - Math.cos(yaw)), zArc = end.z - R * Math.sin(yaw);
  // Its feet (gait.js). In: up its line and round one arc to stand beside the candidate, the last foot down four tenths of a second before the hand lands (its body is still
  // coming to rest over its feet as the arm comes up).
  // After the blow: half a step back, one foot and then the other, and it stands off and looks down at what it has struck (so the one it struck has room for its
  // elbow when it sits). Away: it turns on the spot to its right and walks on, back on to its line and up the aisle behind the row.
  // v11 r3 walk2: (the same moves at the same times on THE ONE WALK, src/film/blackwalk.js: it is already walking when the scene begins, six strides up its line; round
  //  the arc, its feet held where they land; its last foot down `lead` before the hand lands; the step back; the turn on the spot, right foot then left, down at
  //  B.turn + 1.0 as before; and on. reach.js's own beats are read where it has laid them: B.lead (the last foot before the hit), B.back0 (the step back after it))
  const Ls = 12 * 0.758 * s * OVW.stride, mk = t0 => { const q = blackScript({ x: lane, z: zArc - Ls, yaw: 0 }, { who: 'overseer', scale: s, entry: true /* v11 owner10 walk2: */ }); return { q, e: q.walk(t0, [['l', Ls], ['a', yaw, R]], { pace: OVW.pace, stride: OVW.stride, moving: true, stop: true, first: g.first }) }; };
  const gt = mk(B.hit - (g.lead ?? B.lead ?? 0.4) - mk(0).e).q, yawGo = (g.go ?? -22) * RAD, away = g.away ?? 0.06, back = g.back ?? 0.15, x1 = end.x - back * Math.sin(yaw) - away + 0.6 * Math.sin(yawGo), R2 = (x1 - lane) / (1 - Math.cos(yawGo));
  gt.shift(B.hit + (g.bk0 ?? B.back0 ?? 0.75), { x: end.x - back * Math.sin(yaw), z: end.z - back * Math.cos(yaw), yaw }, { swing: 0.4, period: 0.62, first: 'R' });
  const tp = gt.turn(B.turn, yawGo, { to: { x: end.x - back * Math.sin(yaw) - away, z: end.z - back * Math.cos(yaw) + 0.03 }, period: 0.56, swing: 0.44 }); gt.walk(tp + 0.14, [['l', 0.6], ['a', -yawGo, R2], ['l', 70]], { pace: OVW.pace, stride: OVW.stride });
  return Object.assign(BL, { s54, rev: g.rev ?? 0, end, R, lane, zArc, gait: gt.build().plan, go: tp + 0.14,
    // the crown of the helmet's left side plate in the Head bone's frame, and the crown of the back of the hand in the hand's (character metres)
    plate: [0.0881, g.py ?? 0.090, g.pz ?? 0.010], hand: [g.hx ?? SURF.back[0], g.hy ?? SURF.back[1] + 0.0004, g.hz ?? SURF.back[2]],
    // the whip: how long before the hit it starts, how long the hand stays on the plate, and where it starts from relative to where it lands (further round the shoulder, nearer it, lower)
    whip: g.whip ?? 0.125, stay: g.stay ?? 0.04, da: (g.da ?? 46) * RAD, dr: g.dr ?? 0.3, dy: g.dy ?? 0.3, through: (g.through ?? 10) * RAD }); }
blowSetup(null);
/** Where the overseer is on the blow's clock (seconds from the start of `blow`; `ask` runs on from its end): { x, z, yaw } of its root. */
const ovRoot = tb => BL.gait.root(tb);
/** Where the overseer is while it comes up the aisle (for the camera that watches it come): { x, z }. */
export const blowApproach = tau => { const r = ovRoot(tau); return { x: r.x, z: r.z }; };
// v11 r3 walk2: (the overseer's walk at the blow, for tools and for the sound: its plan (src/film/comingwalk.js: root, foot, steps = every heel strike on the blow's clock))
export const blowWalk = () => BL.gait;
/** v11 r2 blow: where the overseer is at page time t while `blow` or `ask` plays ({ x, z, yaw }; null at any other time): for whoever keeps the hall's heads down
 *  round it (the piece `coming` holds its own state through these scenes: its ovRoot may ask this). */
export function blowOverseerAt(t) { const xb = X.blow, xa = X.ask; if (xb && t >= xb.a - 1e-6 && t < xb.b + 1e-6) return ovRoot(t - xb.a); if (xa && t >= xa.a - 1e-6 && t < xa.b + 1e-6) return ovRoot(LB() + t - xa.a); return null; }
const ovHead = tb => { const p = ovRoot(tb); return [p.x + 0.05 * Math.sin(p.yaw), 1.80, p.z + 0.05 * Math.cos(p.yaw)]; };
/** A candidate as the story has it at the cut-in, on its feet or seated as the story has it; only what a scene may not inherit is switched off. */
function asStory(c) { const d = c.K.directionFor(c.id, c.x.at, c.F), E = d.eye; E.blink = 0; E.hush = 1; E.noBlink = false; E.extra = {}; d.pen = null; d.hold = 0; d.keyHover = null; d.toHead = null; d.lift = null; d.pivot = null; d.walk = null; return d; }
/** A blow's push: 0 at the hit, up in two frames, dying away over `tail` seconds. */
const jolt = (x, tail = 0.4, rise = 0.03) => (x <= 0 ? 0 : (1 - Math.exp(-x / rise)) * Math.exp(-x / tail));
/** Where an elbow points while it goes from one side of its arm to another: the directions `from` and `to` (world), each taken square to the line from shoulder to
 *  hand (`axis`), and turned from the one to the other about that line by u (0..1), the short way round. */
const swivel = (axis, from, to, u) => { if (globalThis.__bl?.ps === 0) return [lerp(from[0], to[0], u), lerp(from[1], to[1], u), lerp(from[2], to[2], u)]; const ax = nrm3(axis), sq = v => { const k = v[0] * ax[0] + v[1] * ax[1] + v[2] * ax[2]; return nrm3([v[0] - k * ax[0], v[1] - k * ax[1], v[2] - k * ax[2]]); }, a = sq(from), b = sq(to);
  const th = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)), sn = Math.sin(th); if (sn < 1e-4) return u < 0.5 ? a : b; const ka = Math.sin((1 - u) * th) / sn, kb = Math.sin(u * th) / sn; return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb]; };
const ASK = { Thumb: [0, 2, 4, 6, 4], Index: [3, 6, 4, 4], Middle: [5, 9, 6, 0], Ring: [8, 13, 8, -3], Pinky: [12, 17, 10, -7] };       // a hand half raised, open, to someone
// a hand flat on the top of the terminal, its heel on the front frame: every finger bent just so far that it lies on the casing behind it, the thumb held level with
// them (fitted on the top as it is, probed by rays: lab/v11/fix/blow/tools/fit_top2.js)
// v11 owner27 deskfuture3: THE DISPLAY HAS NO TOP NOW (a thin sheet of glass: src/props/crt.js FLAT_GLASS). The hand that the blow throws forward takes the sheet's TOP EDGE:
//   the palm comes down on the edge, the fingers go over it and down its back, the thumb stays on its face: it holds on, and the sheet nods under it (reach.js). EDGE: the
//   edge's height over the desk top and its place before TOP.z0 (the sheet's top, 0.318 in the monitor's frame, leaned back 5 degrees). GRIPF: the fingers of that grip.
//   NOT FITTED on the meshes (the blow is not in the cut of 30 Nov: no shot lies on pages 2900 to 2913); every number can be tried through globalThis.__bl.
const EDGE = { y: 0.3341, z: 0.153 }, GRIPF = { Thumb: [20, 22, 10, 26, 16], Index: [62, 35, 18, 4], Middle: [64, 39, 18, 0], Ring: [64, 36, 18, -3], Pinky: [62, 36, 16, -7] };      // v11 owner27 deskfuture4: FITTED on the meshes (lab/v11/fix/deskfuture4/work/tools/m_grip.js, 531 candidates, the hand as it holds at hit + 1.0 s): no vertex of the hand in the glass; the palm 0.1 mm off the top edge, the thumb's pad 0.9 mm off the face, the four fingertips 0 to 1.2 mm off the back (was: thumb 3 mm IN the glass, palm 10.6 mm off, fingers 15 to 30 mm off). With tz 0.050, tdy 0.012, tdn 0.5 below.
const TOPF = { Thumb: [-10, -27.7, 6, 6, 4], Index: [12.1, 7.8, 5.6, 5], Middle: [12.6, 8, 5.8, 0], Ring: [12.2, 7.9, 5.7, -5], Pinky: [10.4, 7.2, 5.1, -10] };
// the overseer's hands as it walks (the coming's); a hand come up before its chest, half shut; a hand held out open, palm up: the fingers a little curled, as an
// open hand's are
const FIST = mixHand(HAND.relaxed, HAND.fist, 0.85);
const GUARD = { Thumb: [10, 6, 8, 14, 10], Index: [34, 44, 24, 2], Middle: [38, 48, 26, 0], Ring: [42, 50, 28, -2], Pinky: [46, 50, 28, -5] };
const OPEN = { Thumb: [-8, -14, 6, 8, 6], Index: [6, 10, 8, 5], Middle: [8, 12, 8, 0], Ring: [10, 14, 9, -4], Pinky: [13, 16, 10, -9] };

// ---- a figure walked from footprints: its pose (actor.js hands over to this through d.own; the hook is the piece `coming`'s, and this is its walker's twin) -----------
/** d: { gait (a built gait), g (its clock), look (world), lookWeight, lean, hunch, twist, side, crouch (m the pelvis is carried low), clip (share of the walk clip's trunk
 *  and arms), sway (m the pelvis goes over the standing foot), nod (deg), fingers, armOut, armBend, touch }. A planted foot does not move. */
// v11 r3 walk2: (it posed a standing body over footprints, lowered its pelvis until the legs reached, and mixed a share of the walk clip in. It hands the body to the
//  one walk now: src/film/blackwalk.js poseBlack, comingwalk.js poseWalk under it. d.gait is a plan of theirs; lean, hunch, twist, side, crouch (m lower: it stands at
//  its full height, so less than 0 is 0), fingers and `touch` are read as before; sway, clip and nod no longer are)
function ownWalker(A, t, d) { poseBlack(A, t, { ...d, plan: d.gait, style: d.style || BLACK_STYLE.overseer, nod: 0 }); }
/** The weight of a footfall, 0..1: nothing until a foot is down, most 70 ms after, gone in a third of a second. */
const footHit = (G, g) => { let last = -1e9; for (const st of G.steps) { if (st.t > g) break; last = st.t; } const dt = g - last; return dt < 0 || dt > 0.6 ? 0 : (dt / 0.07) * Math.exp(1 - dt / 0.07); };
/** True while a foot of the gait is off the floor or about to be (the sound's footstep finder looks for d.walk). */
const stepping = (G, g) => G.foot('L', g).sup < 1 || G.foot('R', g).sup < 1 || G.foot('L', g + 0.12).sup < 1 || G.foot('R', g + 0.12).sup < 1;

// ---- the overseer, on the blow's clock tb (in `ask`: the length of `blow` + that scene's own seconds) ---------------------------------------------------------------
function overseerAt(c, tb) { blowSetup(c.F); const { F } = c, A = F.actors.overseer, s = A.rig.root.scale.x, B = TOUCH.blow, TH = B.hit, G = BL.gait, r54 = rigOf(F, 'glm54'), S54 = SEAT.glm54, x = tb - TH, tau = tb;
  const head54 = r54 ? onBone(r54, 'Head', [0, 0.07, 0.05]) : [S54[0], 1.66, S54[2] - 0.1], R = ovRoot(tb), hit = footHit(G, tb), far = [OVW.lane - 0.3, 1.6, R.z + 9];
  // its head and its bar are on the candidate all the way in and for as long as it stands over it; when the candidate is down they go to where it is going
  // v11 r3 walk2 (round 2): (its look leaves the candidate by angle, over half a second, eased: lookTurn below. It was look = mix3(head54, far, gone) with gone =
  //  ramp(tb, B.turn - 0.25, B.turn + 0.45): the mixed point went past its own head, and the bar swung from him to the far wall in three frames)
  const gone = ramp(tb, B.turn - 0.25, B.turn + 0.45), look = lookTurn([R.x, 1.8 * s / 1.07, R.z], head54, far, ramp(tb, B.turn - 0.25, B.turn + 0.3, ease.inOut)), stands = ramp(tb, TH - 0.4, TH + 0.4) * (1 - ramp(tb, B.turn + 0.3, BL.go + 0.8));
  // v11 r3 walk2: (the walk's own lean, its full height, its own arms: it was lean 4.5, the pelvis 45 mm low, a nod on each footfall, arms 9 degrees out and bent 15)
  const d = { visible: true, own: ownWalker, gait: G, g: tb, walk: stepping(G, tb) ? { x: R.x, z: R.z, yaw: R.yaw } : undefined, look, gaze: look, lookWeight: 0.97, lean: lerp(BLACK_STYLE.overseer.lean, 3.2, stands) + 2.2 * window_(tb, TH + 0.5, B.turn, 0.5, 0.4), hunch: 0.1,
    crouch: 0, fingers: { L: FIST, R: FIST },
    eye: { ...c.K.EYE(), open: 0.95, squint: 0.15, roundness: 0.15, still: 0.85, lid: [0, 0], brightness: 1.25, noBlink: true } };
  d.twist = -7 * window_(tau, TH - 0.3, TH - 0.06, 0.2, 0.06) + 12 * jolt(x + 0.03, 0.35, 0.05);
  // the arm. The hand's own path is a turn about its left shoulder: from across its body round to its left and through. For the frames of the hit it is put on the
  // plate itself. (lab/v11/touch's, as it was; the fist opens flat as the arm comes up, and shuts again as it falls)
  if (tau > TH - 0.45 && tau < TH + 1.1) { const Sh = own(BL.end, [0.1516, 1.4378, -0.0503], s), s54 = r54 ? r54.root.scale.x : 1;
    const plate = r54 ? onBone(r54, 'Head', BL.plate) : [S54[0] - 0.02, 1.68, S54[2]], nP = r54 ? dirOfBone(r54, 'Head', [1, 0, 0]) : [-0.2, 0, 0.98];
    // (the plate as it was when the hand reached it: the helmet's own place, the head turned to the overseer)
    const hj = [S54[0] + 0.009 * s54, 1.594 * s54, S54[2] - 0.051 * s54], f0 = nrm3([BL.end.x - hj[0], 0, BL.end.z - hj[2]]), plate0 = [hj[0] + s54 * (BL.plate[0] * f0[2] + BL.plate[2] * f0[0]), hj[1] + s54 * BL.plate[1], hj[2] + s54 * (-BL.plate[0] * f0[0] + BL.plate[2] * f0[2])];
    const P0 = x <= 0 ? plate : plate0, q = sub3(P0, Sh), aC = Math.atan2(q[2], q[0]), rC = Math.hypot(q[0], q[2]), yC = P0[1];
    const a = x <= 0 ? 1 - clamp(1 + x / BL.whip) ** 2 : 0, e = x <= 0 ? 0 : 1 - Math.exp(-x / (globalThis.__bl?.te ?? 0.06)), rec = ramp(tau, TH + BL.stay + 0.04, TH + BL.stay + 0.32), recY = ramp(tau, TH + BL.stay + (globalThis.__bl?.ry0 ?? 0.04), TH + BL.stay + (globalThis.__bl?.ry1 ?? 0.32)), recR = ramp(tau, TH + BL.stay + (globalThis.__bl?.rr0 ?? 0.02), TH + BL.stay + (globalThis.__bl?.rr1 ?? 0.2)), az = aC + BL.da * a - BL.through * e + (BL.through + (globalThis.__bl?.rca ?? 16) * RAD) * rec, rr = rC - BL.dr * a + 0.02 * e - (globalThis.__bl?.rcr ?? 0.26) * recR, yy = yC - BL.dy * a - (globalThis.__bl?.rcy ?? 0.42) * recY;
    // (after the hit the hand goes on a hand's breadth; then it is drawn back towards its own shoulder first (recR: two tenths of a second), the elbow still up, and
    //  only then does the elbow come down and the arm fall to its side (recY, near): an arm that comes straight down from where it struck comes down through the
    //  shoulder and upper arm of the one it struck, which is under it. It does not come up again.)
    const mine = [Sh[0] + rr * Math.cos(az), yy, Sh[2] + rr * Math.sin(az)], rad = nrm3([Math.cos(az), (yy - Sh[1]) / Math.max(0.2, rr), Math.sin(az)]), tan = [Math.sin(az), 0, -Math.cos(az)];
    // on the plate: the back of the hand square to it, the fingers along it, the elbow out on the side the plate faces (so the forearm leaves the helmet, not lies along it)
    const on = ramp(tau, TH - 0.085, TH - 0.002, ease.linear) * (1 - ramp(tau, TH + BL.stay, TH + BL.stay + 0.07, ease.linear)), nB = [-nP[0], -nP[1], -nP[2]], dn = rad[0] * nB[0] + rad[1] * nB[1] + rad[2] * nB[2], f0B = nrm3([rad[0] - dn * nB[0], rad[1] - dn * nB[1], rad[2] - dn * nB[2]]), tl = globalThis.__bl?.tilt ?? 0.22, fB = nrm3([f0B[0] + tl * nB[0], f0B[1] + tl * nB[1], f0B[2] + tl * nB[2]]), nT = nrm3([nB[0] - tl * f0B[0], nB[1] - tl * f0B[1], nB[2] - tl * f0B[2]]);
    // (tipped twelve degrees, fingers towards the helmet: the ball of the wrist and the forearm behind it stand off the helmet, which they would be in if the hand lay flat)
    const off = x > 0 ? 0.075 * (1 - on) : 0, qH = handQuatW('L', rad, tan).slerp(handQuatW('L', fB, nT), on), target = mix3(mine, [plate[0] + off * nP[0], plate[1] + off * nP[1], plate[2] + off * nP[2]], on);
    // (as it lets go the hand comes off the plate along the plate's own normal: the head is turning under it)
    // (near: while the arm is at the helmet, and until it has drawn back from it, the elbow is carried out and up: the forearm then comes to the plate from the side, clear of
    //  the helmet's lower rim and of the shoulder under it, which a forearm rising from a hanging elbow goes through when the candidate is the taller one)
    const near = ramp(tau, TH - 0.085, TH - 0.002, ease.linear) * (1 - ramp(tau, TH + BL.stay + (globalThis.__bl?.nr0 ?? 0.16), TH + BL.stay + (globalThis.__bl?.nr1 ?? 0.4)));
    // (swivel: the elbow goes from the one to the other round the line from shoulder to hand at an even rate. Mixing the two directions themselves, as lab/v11/touch
    //  did, takes the elbow through a third of a metre in three hundredths of a second on the way down: 86 mm in 4 ms, through the other's upper arm)
    const flat = ramp(tau, TH - 0.3, TH - 0.14) * (1 - ramp(tau, TH + 0.7, TH + 1.25));
    d.touch = { L: { w: ramp(tau, TH - (globalThis.__bl?.aw0 ?? 0.3), TH - (globalThis.__bl?.aw1 ?? 0.125)) * (1 - ramp(tau, TH + (globalThis.__bl?.rw0 ?? 0.2), TH + (globalThis.__bl?.rw1 ?? 0.62))), target, point: BL.hand, quat: qH, poleWorld: swivel(sub3(target, Sh), [-0.25, -0.8, -0.2], [-0.25 + (globalThis.__bl?.pk ?? 1.6) * nP[0], globalThis.__bl?.pky ?? 0, -0.2 + (globalThis.__bl?.pk ?? 1.6) * nP[2]], near), fingers: mixHand(HAND.flat, HAND.relaxed, 0.12), clav: { fwd: 4 - 8 * a, up: 5 } } };
    d.fingers = { L: mixHand(FIST, mixHand(HAND.flat, HAND.relaxed, 0.12), flat), R: FIST }; }
  // (its right arm is held in to its body while it turns on the spot: swinging loose it would go through the arm of the one it has just struck)
  { const tuck = window_(tau, B.turn - 0.3, BL.go + 0.9, 0.35, 0.6); if (tuck > 0) d.touch = { ...(d.touch || {}), R: { w: tuck, hang: { out: 0, swing: 14, bend: 34, pronate: 30 } } }; }
  { const order = window_(tau, TH - 0.15, TH + 0.9, 0.1, 0.6); d.eye.open = 0.95 + 0.15 * order; d.eye.squint = 0.15 + 0.1 * order; d.eye.brightness = 1.25 + 0.6 * window_(tau, TH - 0.1, TH + 0.5, 0.08, 0.4); }
  // v11 r3 reach: the strike is its right arm's now, with its body behind it; and its bar goes up to the one that holds the candidate
  reachOverseer(d, c, tb);
  return d; }
SCENES.blow.overseer = c => overseerAt(c, c.tau);

// ---- GLM 5.4 --------------------------------------------------------------------------------------------------------------------------------------------------------
/** The top of the terminal's casing (src/props/crt.js as it stands on a candidate's desk): a plane, y0 above the desk top at z0 (the middle of the monitor, world),
 *  rising `slope` metres a metre towards the sitter, flat for 0.15 m either side of the desk's middle, from 0.2 m behind z0 to 0.12 m before it. There the casing
 *  ends in a seam 2 mm deep, and the monitor's front frame goes on to 0.165 m: 2.4 mm proud of this plane at its back, level with it at 0.15 m, 1 mm under it at
 *  its front edge (lab/v11/fix/blow/tools/p_topmap.js). */
const TOP = { y0: 0.3254, slope: 0.1833, z0: heroDesk(CAST[0]).z - 0.12 };
// Its own hand on its own helmet (the rub). All in the Head bone's frame, character metres: +x its left, +y up, +z the way the face points.
//   at: the place on the helmet's left side (the plate the blow landed on) where a point of the palm lies when the hand is at rest on it (palm: that point, in the
//   hand's frame as for a left hand: the hollow of the palm); a: degrees the fingers' line is tipped back from straight up (they point up and back over the plate, the
//   thumb under it); stroke: metres the hand slides along its fingers' line for u = 1, and across it for v = 1; rock: degrees the hand turns on the place as it
//   goes; mid, amp: the stroke runs between u = mid - amp (14 mm before the place: further forward the ball of the thumb would hold the palm off the shell) and
//   mid + amp (28 mm behind it).
//   The helmet is round and a hand is not flat: off(u, v) is how far the palm's point stands off the helmet's widest plane at stroke position u (along the fingers,
//   -1 .. 1) and v (across), and curl(u) how far each finger is bent to lie on it there: both fitted on the two meshes (lab/v11/fix/blow/tools/fit_rub2.js), so that
//   palm, thumb and every finger are within a millimetre or two of the shell and none is in it. The fingers bend as the hand goes back over the curve of the
//   helmet and straighten as it comes forward.
const RUB = (() => { const g = globalThis.__bl || {}, a = (g.ra ?? 60) * RAD, f = [0, Math.cos(a), -Math.sin(a)], t = [0, Math.sin(a), Math.cos(a)], o = g.ro || [11.62, 1.575, 0.125, 0.6, 2.17], c = g.rc || [[24, 13.0], [25, 12.45], [21.7, 11.75], [19.5, 11.2]];
  const row = (k, u, spread) => { const x = c[k][0] + c[k][1] * u; return [x, 0.5 * x + 4, 0.3 * x + 3, spread]; };
  return { at: [0.0881, g.ry ?? 0.085, g.rz ?? 0.004], f, t, n: [1, 0, 0], palm: [g.rpx ?? 0.062, SURF.palm[1], g.rpz ?? -0.002], stroke: [g.rs ?? 0.028, g.rt ?? 0.008], rock: g.rk ?? 4, mid: g.rmid ?? 0.25, amp: g.ramp ?? 0.75,
    off: (u, v) => (o[0] + o[1] * u + o[2] * u * u + o[3] * v + o[4] * v * v + (g.rm ?? 0.25)) / 1000,
    fingers: u => ({ Thumb: [-6, g.rtd ?? -40, 4, 6, 4], Index: row(0, u, 4), Middle: row(1, u, 0), Ring: row(2, u, -4), Pinky: row(3, u, -8) }) }; })();
/** The rub at scene time tau: { u: where the hand is on its stroke (-1 .. 1 along its fingers' line), v: across it, on: 0..1 how far the hand has come to the plate }. */
function rubAt(tau) { const B = TOUCH.blow, [r0, r1] = B.rub, ph = clamp((tau - r0) / (r1 - r0)), env = sm(ph * 8) * sm((1 - ph) * 8), a = 2 * Math.PI * B.strokes * ph;
  return { u: RUB.mid + RUB.amp * env * Math.sin(a), v: 0.6 * env * Math.sin(a + 1.2), s: env * Math.sin(a) }; }

SCENES.blow.glm54 = c => { blowSetup(c.F); const { tau, sc, K } = c, d = asStory(c), B = TOUCH.blow, TH = B.hit, E = d.eye, H = sc.seat, kf = keys => K.key(tau, keys), x = tau - TH, G = globalThis.__bl || {};
  // on its feet until it lets itself down, slowly, after the hand has been to its head; the chair stands where its legs pushed it when it stood up; later it draws the chair in
  const sit = ramp(tau, B.sit, B.seated, ease.linear), up = sm(((1 - sit) - 0.18) / 0.82), pull = ramp(tau, B.pull[0], B.pull[1]);
  d.stand = 1 - sit; d.armOut = G.ao ?? 15; d.chair = (G.ch ?? 0.27) * (1 - pull); d.hipsBack = (G.hb ?? 0.24) * ramp(tau, B.sit - 0.1, B.sit + 0.25) * (1 - pull); d.rest = 1; d.onKeys = 0;
  // the head: on the overseer all the way in; the blow; it hangs, turned from the one that struck it; to its desk as the hand comes up; a look, eyes only, at the black
  // legs beside it before it dares to sit; down
  const knocked = [H[0] + 0.4, 0.95, H[2] - 0.8], hung = [H[0] + (G.hgx ?? 0.34), G.hgy ?? 0.86, H[2] - (G.hgz ?? 0.85)], desk = [H[0] + (G.dkx ?? 0.02), G.dky ?? 0.92, H[2] - (G.dkz ?? 1.0)], down = [H[0] + 0.05, 0.8, H[2] - 0.42], legs = t => { const r = ovRoot(t - c.x.a); return [r.x, 0.5, r.z]; };
  gz(c, d, [{ t: -1, p: t => ovHead(t - c.x.a) }, { t: TH + 0.035, p: knocked, head: 1, dur: 0.2, lag: 0, eyeDur: 0.05 }, { t: TH + 0.42, p: hung, dur: 0.7, lag: 0.05 },
    { t: B.up[0] + 0.25, p: desk, dur: 0.9, lag: 0.1 }, { t: B.sit - 0.55, p: legs, head: 0.1, dur: 0.3 }, { t: B.sit + 0.3, p: down, dur: 1.0, lag: 0.1 }], mix3(sc.eyeSeat, sc.eyeStand, up));
  const j = jolt(x, 0.42, G.jr ?? 0.05), j2 = K.spring((x - 0.045) / 0.3), away = ramp(tau, TH + 0.1, TH + 0.5) * (1 - ramp(tau, B.up[0], B.up[1])), into = window_(tau, B.up[1] - 0.25, B.off[0] + 0.3, 0.5, 0.6);
  d.headPush = { roll: -30 * j - 6 * away + 4 * into + 1.5 * rubAt(tau).s, pitch: 10 * j + 3 * into + 1.2 * rubAt(tau).s, yaw: -8 * j - 5 * away, neck: 0.5 }; d.headRoll = 0;
  // the body. Before: as the coming leaves it, its weight back and its shoulders up; it gives a little more as the black unit comes round the desk to its side. The
  // blow pitches it forward over its desk: the trunk forward and round to its right, the knees giving a little, a step to the side; the arm that catches it gives,
  // and holds. `fold` is how far it is bent over: 1 as the hand lands, more as the elbow gives, a little less as it holds. It does not straighten: it stays so,
  // propped on that arm, while the other hand goes to its head, and goes down into its chair from there.
  const fold = x <= 0 ? 0 : kf([[TH, 0], [B.catchR, 1, 'out'], [B.catchR + 0.26, 1.2], [TH + 1.0, 1.06], [B.up[0], 1.06], [B.up[1] + 0.2, 1.0], [B.sit, 0.96], [B.sit + 0.7, 0.4], [B.seated, 0]]);
  d.twist = (x <= 0 ? kf([[0, 3], [TH - 1.6, 5], [TH - 0.5, 12], [TH, 14]]) : 14 * (1 - j2)) - (G.ftw ?? 12) * fold * (1 - 0.45 * ramp(tau, B.up[0], B.up[1])) * (1 - sit);
  d.shift = kf([[0, -0.5], [TH, -0.5], [TH + 0.3, 0.15], [B.sit, 0]]); d.standLean = kf([[0, -3], [TH - 1.2, -3.2], [TH - 0.2, -4.5], [TH, -4.5]]) + (G.fl ?? 19) * fold; d.standHunch = 0.34 + (G.fh ?? 0.2) * fold;
  d.sway = { x: -(G.sx ?? 0.03) * fold, y: -(G.sy ?? 0.035) * fold, z: -(G.sz ?? 0.045) * fold - (G.sitz ?? 0.25) * Math.sin(Math.PI * clamp(sit * 1.25)), yaw: -6 * j2 * (1 - ramp(tau, TH + 0.6, TH + 1.4)), roll: -3 * fold, pitch: (G.sp ?? 9) * fold };
  { const st = ramp(tau, TH + 0.06, TH + 0.3); d.feetOff = { R: [-(G.fx ?? 0.085) * st, (G.fy ?? 0.012) * Math.sin(Math.PI * st), -0.015 * st] }; }
  d.lean = kf([[0, 17], [B.seated, 17], [B.seated + 0.8, 15.5], [B.pull[0], 15.5], [B.pull[1], 14.5]]); d.hunch = 0.7; d.side = 0;
  // its hands. The right: half raised to the overseer, open (it has a question). The blow throws the body forward and the hand comes down on the nearest thing
  // that will hold it: the top of its own terminal, by the front corner on its right. It lands flat, and the arm takes the weight. (TOP: the casing's top is a plane
  // that rises 10.4 degrees towards the sitter; the heel of the hand lies on the front frame, which stands a little proud of it, the fingers on the casing behind:
  // 0.4 mm over the top as it is, tools/fit_top2.js; the place is as far forward as the arm will go.) It stays there while the other hand is at its head; as the
  // body goes down into the chair it comes off, up over the front edge and towards itself, and down before the keyboard on to the desk's edge, where the film
  // always has a hand at rest (actor.js `rest`): there the film takes it back.
  const roll = (G.roll ?? 5) * RAD, held = 1 - ramp(tau, B.seated + 0.15, B.seated + 0.75), asks = ramp(tau, B.ask[0], B.ask[1]), fallR = ramp(tau, TH + 0.04, B.catchR, ease.smooth), downR = ramp(tau, B.sit + (G.dr0 ?? -0.2), B.sit + (G.dr1 ?? 0.8));
  const tz = G.tz ?? 0.050, tdn = G.tdn ?? 0.50 /* v11 owner27 deskfuture4: fitted (0.30) */, topAt = [H[0] + (G.tx ?? 0.095), DESK_TOP + EDGE.y + (G.tdy ?? 0.012 /* v11 owner27 deskfuture4: fitted (0.016) */), TOP.z0 + EDGE.z + tz] /* v11 owner27 deskfuture3: (the heel 5 cm before the sheet's top edge and 16 mm over it: was on the casing's top) */, ask = [H[0] + 0.25, 1.40 + 0.012 * Math.sin(tau * 2.3), H[2] - 0.36];
  // (on the terminal: flat, along its slope, rolled five degrees, thumb side up: the ball of the thumb stands proud of the heel of the hand)
  const qAsk = handQuatW('R', [0.08, 0.95, -0.3], [0.55, 0, 0.83]), qDeskR = handQuatW('R', [-0.15, 0, -1], [Math.sin(roll), Math.cos(roll), 0]), qTop = handQuatW('R', [-(G.tin ?? 0.12), -tdn, -1], [Math.sin(roll), Math.cos(roll), -tdn]) /* v11 owner27 deskfuture3: (the palm tipped 17 degrees down over the edge) */;
  // (where it ends: the film's own place for a hand at rest, a loose fist on the desk's edge before the keyboard: actor.js rests.R.edge, given in its own frame, in
  //  which it sits turned half round at its seat. The heel of that hand, in the world: the arm is led there, so that nothing moves when the film takes it back.)
  const A54 = c.F.actors && c.F.actors.glm54, re = A54 && A54.rests && A54.rests.R ? A54.rests.R.edge : null, sA = BL.s54 || 1, qEdge = re ? new THREE.Quaternion(0, 1, 0, 0).multiply(re.q) : qDeskR, hl = V(-SURF.heel[0], SURF.heel[1], SURF.heel[2]).applyQuaternion(qEdge);
  const edgeR = re ? [H[0] + sA * (hl.x - re.p.x), sA * (re.p.y + hl.y), H[2] + sA * (hl.z - re.p.z)] : [H[0] + 0.16, DESK_TOP + 0.035, DESK_EDGE + 0.02], restF = re ? re.fingers : mixHand(HAND.relaxed, HAND.fist, 0.3);
  // (off the terminal: up first, five centimetres: the front edge of the top is higher than where the hand lay; then towards itself, level, until its fingers are
  //  clear of the face of the monitor; only then down, before the keyboard. A straight line from the one place to the other takes the fingers 5 cm into the glass
  //  and the hand down through the keys: lab/v11/fix/blow/tools/p_off.js.)
  const offUp = (G.ol ?? 0.11 /* v11 owner27 deskfuture3: (0.05: the fingers hang 7 cm down the sheet's back now) */) * ramp(downR, 0, 0.18), offZ = ramp(downR, G.oz0 ?? 0.08, G.oz1 ?? 0.62), offY = clamp((downR - (G.oy0 ?? 0.4)) / (1 - (G.oy0 ?? 0.4))) ** (G.oy ?? 1.8), offQ = ramp(downR, 0.3, 0.95), onTop = mix3(ask, topAt, fallR);
  const pR = [lerp(onTop[0], edgeR[0], offZ), lerp(onTop[1] + offUp, edgeR[1], offY), lerp(onTop[2], edgeR[2], offZ)];
  // The left: while it stands it hangs a little before its thigh, the elbow a little bent (`under`: beside the thigh, held out to clear it, the hand is in the leg of
  // the black unit that has come to stand at that shoulder). The blow leaves it behind for a fifth of a second (`trail`: the body goes, the arm follows), then
  // throws it forward too, low before its body, half open, and it finds nothing: there it hangs (the place is given on its own chest: it goes with the body). Then
  // up to the side of its helmet, the fingers opening as it goes, the last of the way slowly; the palm lies on the plate and rubs it; it stays there while the
  // body goes down; it comes off (out from the helmet first, then down) and down to the desk.
  const trail = ramp(tau, TH + (G.tr0 ?? 0.02), TH + (G.tr1 ?? 0.2)), guardW = ramp(tau, TH + (G.gw0 ?? 0.2), TH + (G.gw1 ?? 0.58)), upU = ramp(tau, B.up[0], B.up[1] - 0.25, ease.smooth), onU = ramp(tau, B.up[1] - 0.4, B.up[1], ease.out), leave = ramp(tau, B.off[0], B.off[0] + 0.45), backW = 1 - ramp(tau, B.off[0] + 0.2, B.off[1]), r = rubAt(tau), sitE = ramp(tau, B.sit - 0.15, B.sit + 0.45);
  const standOff = RUB.off(r.u, r.v) + (G.rso ?? 0.07) * (1 - onU) + (G.lvx ?? 0.08) * leave, at = [RUB.at[0] + standOff, RUB.at[1] + RUB.f[1] * RUB.stroke[0] * r.u + RUB.t[1] * RUB.stroke[1] * r.v - (G.lvy ?? 0.05) * leave * leave, RUB.at[2] + RUB.f[2] * RUB.stroke[0] * r.u + RUB.t[2] * RUB.stroke[1] * r.v + (G.lvz ?? 0.14) * leave * leave];
  const rk = RUB.rock * RAD * r.u, fR = [0, RUB.f[1] * Math.cos(rk) + RUB.t[1] * Math.sin(rk), RUB.f[2] * Math.cos(rk) + RUB.t[2] * Math.sin(rk)], qRub = handQuatW('L', fR, RUB.n), qGuard = handQuatW('L', [-0.12, -0.42, 0.9], [0.45, 0.8, 0.4]);
  d.touch = { R: { w: Math.max(asks * (1 - ramp(tau, TH + 0.06, TH + 0.12)), ramp(tau, TH, TH + 0.06) * held), target: pR, point: SURF.heel, quat: qAsk.clone().slerp(qTop, fallR).slerp(qEdge, offQ), pole: [-0.75, -1, -0.3], fingers: mixHand(mixHand(ASK, G.flatHand ? TOPF : (G.grip || GRIPF) /* v11 owner27 deskfuture3 */, fallR), restF, offQ), clav: { fwd: 6, up: 6 * asks * (1 - fallR) } },
    L: { w: guardW * backW, self: { bone: 'Head', at, quat: qRub, u: upU, from: { bone: 'Spine2', at: [G.gx ?? 0.15, G.gy ?? -0.2, G.gz ?? 0.27], quat: qGuard }, under: { w: 1 - ramp(tau, TH + 0.6, TH + 1.2), out: lerp(G.uo ?? 14, G.uo2 ?? 18, trail), swing: lerp(G.us ?? 22, G.us2 ?? 0, trail), bend: lerp(G.ub ?? 26, G.ub2 ?? 20, trail), pronate: 22 } }, point: RUB.palm, pole: [0.9, lerp(-0.7, -0.55, sitE), lerp(lerp(-0.35, 0.45, upU), G.pz ?? -0.35, sitE)], fingers: mixHand(mixHand(GUARD, RUB.fingers(r.u), sm(clamp(upU * (G.rfo ?? 1.7)))), OPEN, sm(clamp(leave * 2))), clav: { fwd: 6 + 4 * upU, up: 4 + 7 * upU } } };
  // the eyes: wide on the overseer; shut by the blow, and they stay shut while it does not move; they come open narrow and unsteady as the hand goes up; low while it sits
  const fear = 1 - ramp(tau, TH - 0.02, TH), plea = fear * ramp(tau, B.ask[0], B.ask[1]), shut = window_(tau, TH - 0.01, B.still[1] - 0.1, 0.02, 0.5), hurt = window_(tau, TH + 0.1, B.off[1], 0.1, 0.8), low = ramp(tau, B.sit + 0.3, B.seated + 0.5);
  E.open = lerp(1.28 - 0.08 * plea, lerp(0.5, 0.72, low), 1 - fear); E.squint = lerp(0, 0.2, hurt * (1 - low)); E.lid = [lerp(0, lerp(0.34, 0.22, low), 1 - fear), lerp(0, -0.55, hurt)]; E.roundness = 1;
  E.blink = Math.max(E.blink, shut, K.blinkAt(tau, B.sit - 0.6), K.blinkAt(tau, B.seated + 0.9)); E.noBlink = fear > 0.5; E.hush = 1;
  E.flicker = 0.75 * window_(tau, TH, TH + 0.55, 0.01, 0.3) + 0.22 * hurt * (1 - low); E.brightness = (1.06 - 0.02 * plea) * (1 - 0.35 * window_(tau, TH + 0.02, TH + 0.5, 0.01, 0.3)) * lerp(1, 0.86, hurt); E.still = Math.max(0.85 * fear, 0.5 * hurt);
  E.extra = { eyeShock: 0.75 * fear - 0.15 * plea, eyeDistress: 0.75 * hurt * (1 - 0.3 * low) };
  // v11 r3 reach: it sees the arm go up; the blow takes it further; it looks at the one that held it; its desk answers
  reachHero(d, c);
  return d; };

/** One of the three beside it: it carries on as the story has it, and on top of that looks where `keys` say (fixations as for gz; a key without p goes back to its own work). */
function beside(c, keys) { const { K, F, id, sc } = c, d = carryOn(c), own = tt => { const b = K.directionFor(id, storyTime(tt), F); return b.gaze || b.look || sc.S.c; }, ownH = tt => { const b = K.directionFor(id, storyTime(tt), F); return b.look || sc.S.c; };
  const g = K.gaze([{ t: c.x.a - 1, p: own, hp: ownH }, ...keys.map(k => ({ ...k, t: c.x.a + k.t, p: k.p || own, hp: k.p ? k.hp : ownH }))], c.t, sc.eyeSeat); d.look = g.head; d.gaze = g.eye; d.eye.blink = Math.max(d.eye.blink || 0, g.blink); return d; }
/** The three on the blow's clock tb (`ask` runs on from the end of `blow`: what each does there is laid over this). */
function friendAt(c, tb) { const { K, F, sc, id } = c, B = TOUCH.blow, TH = B.hit, d = carryOn(c), E = d.eye, r54 = rigOf(F, 'glm54'), S54 = SEAT.glm54, head54 = r54 ? onBone(r54, 'Head', [0, 0.05, 0.04]) : [S54[0], 1.2, S54[2] - 0.2];
  const scr = sc.S.c, low = mix3(scr, sc.keys, 0.6), lowH = mix3(scr, sc.keys, 0.4), gzb = keys => { const g = K.gaze(keys, tb, sc.eyeSeat); d.look = g.head; d.gaze = g.eye; E.blink = Math.max(E.blink || 0, g.blink); return g; };
  d.rest = 1; d.onKeys = 0; d.lift = null; d.pen = null; d.hold = 0; E.extra = {}; E.flicker = 0; E.noBlink = false; E.hush = 1; E.blink = 0;
  if (id === 'glm53') {
    // The one beside it. As the coming leaves it: turned to the aisle, on what is coming, and it cannot look away. When the black unit stands at its friend's shoulder
    // its head comes most of the way back to its own desk (it must not be seen to look) and only its eyes stay on the two; the blow jerks its head round and its
    // shoulders up; it watches its friend bent over the desk, wide-eyed, without moving: only its eyes go up once to the black unit that stands over them both, and
    // come back. When the overseer has turned away it turns to its friend altogether.
    const ovh = () => ovHead(tb), gone = B.turn + 0.9, flinch = jolt(tb - TH - 0.07, 0.5, 0.05);
    gzb([{ t: -9, p: ovh, hp: () => mix3(scr, ovHead(tb), 0.75) }, { t: TH - 1.35, p: ovh, hp: lowH, head: 0.55, dur: 0.6, lag: 0.1 }, { t: TH + 0.07, p: head54, head: 0.62, dur: 0.22, lag: 0.03 }, { t: TH + 1.0, p: head54, head: 0.4, dur: 0.8, lag: 0.1 },
      { t: TH + 1.12, p: ovh, head: 0, eyeDur: 0.07 }, { t: TH + 1.44, p: head54, head: 0, eyeDur: 0.07 }, { t: gone, p: head54, head: 0.92, dur: 0.7, lag: 0.12, blink: true }]);
    const turned = ramp(tb, gone, gone + 0.8), watch = ramp(tb, TH + 0.07, TH + 0.3);
    d.lean = lerp(7.5, 12, ramp(tb, TH - 1.4, TH - 0.6)) - 3 * flinch + 1.5 * turned; d.hunch = 0.42 + 0.1 * ramp(tb, TH - 1.4, TH - 0.6) + 0.06 * flinch; d.twist = lerp(9, 3, ramp(tb, TH - 1.4, TH - 0.6)) + 3 * flinch + 12 * turned; d.side = 5 * turned; d.hipsRoll = 0; d.headRoll = 0;
    d.lift = { L: 0.02 * flinch, R: 0.02 * flinch };
    const shock = window_(tb, TH + 0.07, gone + 0.4, 0.06, 0.9), worry = ramp(tb, TH + 1.0, TH + 2.2);
    E.open = lerp(1.24, 1.14, ramp(tb, TH - 1.4, TH - 0.6)) + 0.14 * shock - 0.08 * turned; E.squint = 0; E.lid = [0.06 * worry, -0.3 * worry]; E.still = 0.85; E.noBlink = tb < gone - 0.1; E.brightness = 1 + 0.08 * shock;
    E.extra = { eyeShock: 0.4 + 0.3 * shock - 0.3 * turned, eyeDistress: 0.35 + 0.35 * worry };
  } else {
    // The two further along have their heads down over their keys since the black unit set out, and they keep them there. The blow goes through them all the same:
    // the shoulders jump, the eyes shut. Kimi's eyes come round to the end of the row, once, when the overseer has turned away; DeepSeek's do not leave its glass.
    const kimi = id === 'kimi', flinch = jolt(tb - TH - (kimi ? 0.1 : 0.14), 0.45, 0.05), gone = B.turn + (kimi ? 1.6 : 9);
    gzb([{ t: -9, p: low, hp: lowH }, ...(kimi ? [{ t: gone, p: head54, hp: lowH, head: 0.3, dur: 0.4 }, { t: gone + 1.5, p: low, hp: lowH, dur: 0.5, blink: true }] : [])]);
    d.lean = (d.lean ?? 13) + 5 - 2 * flinch; d.hunch = (d.hunch ?? 0.5) + 0.14 + 0.05 * flinch; d.twist = 0; d.lift = { L: 0.012 * flinch, R: 0.012 * flinch };
    E.open = 0.84; E.squint = kimi ? 0.08 : 0.12; E.lid = [0.12, 0]; E.still = 0.7; E.blink = Math.max(E.blink, window_(tb, TH + (kimi ? 0.08 : 0.12), TH + 0.5, 0.03, 0.2));
  }
  // v11 r3 reach: GLM 5.3 is out of its chair with a hand on its friend; the other two flinch
  reachFriend(d, c, tb);
  return d; }
SCENES.blow.glm53 = c => friendAt(c, c.tau); SCENES.blow.kimi = c => friendAt(c, c.tau); SCENES.blow.deepseek = c => friendAt(c, c.tau);

// ---- `ask` (scene 8 d): what is going on? --------------------------------------------------------------------------------------------------------------------------
SCENES.ask = {};
// v11 owner17 reach: (with the blow out of the cut no black unit has come: none walks away behind the row)
SCENES.ask.overseer = c => (blowInFilm() ? overseerAt(c, LB() + c.tau) : { visible: false });
/** A hand of one of the four where the film rests it on its desk's edge (actor.js rests[side].edge, given in its own frame, in which it sits turned half round at
 *  its seat), in the world: { p: the wrist, q: the hand's attitude, fingers }, or null. A hand that leaves the desk from there, straight up and a little towards
 *  itself, as it lies, and only then turns over, keeps its fingertips off the keyboard (they rest 8 mm before it: turned over where it lies they swing into it). */
const restHand = (F, id, side) => { const a = F.actors && F.actors[id], re = a && a.rests && a.rests[side] ? a.rests[side].edge : null; if (!re) return null; const s = a.rig.root.scale.x, S = SEAT[id];
  return { p: [S[0] - s * re.p.x, s * re.p.y, S[2] - s * re.p.z], q: new THREE.Quaternion(0, 1, 0, 0).multiply(re.q), fingers: re.fingers }; };
/** A hand held out, open: its fingers along f (a direction in the plan, own space: +x its left, +z the way it faces), the palm turned up by `turn` degrees from palm
 *  down (90 = the thumb up), about the fingers' own line, the way a forearm turns it. World orientation for an android that sits at its desk (it faces -Z). */
const openHandQ = (side, f, turn, dip = 0.1) => { const sg = side === 'L' ? 1 : -1, l = Math.hypot(f[0], f[2]) || 1, fw = [-f[0] / l, -dip, -f[2] / l], outb = [-sg * (-fw[2]), 0, -sg * fw[0]], a = turn * RAD;
  return handQuatW(side, fw, [Math.sin(a) * outb[0], Math.cos(a), Math.sin(a) * outb[2]]); };
SCENES.ask.glm54 = c => { blowSetup(c.F); const { tau, sc, K, F } = c, A = TOUCH.ask, d = fromStory(c), E = d.eye, H = sc.seat, G = globalThis.__bl || {}, s54 = BL.s54 || 1;
  const r53 = rigOf(F, 'glm53'), S53 = SEAT.glm53, face53 = r53 ? onBone(r53, 'Head', [0, 0.05, 0.08]) : [S53[0], 1.18, S53[2] - 0.2], kimi = [SEAT.kimi[0], 1.2, SEAT.kimi[2] - 0.15];
  const down = [H[0] + 0.05, 0.8, H[2] - 0.42], glass = sc.S.c, m = F.mice && F.mice.glm54, g9 = X.g9 ? X.g9.a : null, tm = termTime('glm54', c.t), mouseW = m && m.worldAt ? m.worldAt(tm) : [H[0] - 0.33, 0.77, H[2] - 0.42];
  d.stand = 0; d.chair = 0; d.hipsBack = 0; d.onKeys = 0; d.shift = 0; d.reach = null; d.sway = null; d.feetOff = null;
  // its head: down, as the blow left it. Up and round to the one beside it, its eyes first; along the row to the two beyond, and back; down as its hands sink; its
  // screen; the mouse; its screen
  // v11 r3 reach: (A.mouseHead, A.mouseDur, A.mouseLag: how far, how long and how late its head goes after its eyes to the mouse: it went 25 degrees in three frames)
  gz(c, d, [{ t: -1, p: down }, { t: A.turn[0], p: face53, head: 0.92, dur: A.turn[1] - A.turn[0] - 0.2, lag: 0.16, blink: true }, { t: A.again - 0.2, p: kimi, head: 0.9, dur: 0.4, lag: 0.08 }, { t: A.again + 0.6, p: face53, head: 0.92, dur: 0.4, lag: 0.08 },
    { t: A.sink[0] + 0.15, p: down, hp: mix3(down, glass, 0.3), dur: 0.8, lag: 0.12, blink: true }, { t: A.glass, p: glass, hp: glass, dur: 0.7, lag: 0.12 }, { t: A.mouse, p: mouseW, head: A.mouseHead ?? 0.5, dur: A.mouseDur ?? 0.45, lag: A.mouseLag ?? 0.1 },
    { t: A.reach[3] - 0.2, p: glass, hp: glass, dur: 0.5, lag: 0.1, blink: true }], sc.eyeSeat);
  // the body: bowed over its desk; it comes up and round to its right, to them; back; forward to its glass
  const turned = ramp(tau, A.turn[0] + 0.2, A.turn[1]) * (1 - ramp(tau, A.sink[0] + 0.1, A.glass + 0.4)), asking = ramp(tau, A.palms[0], A.palms[1]) * (1 - ramp(tau, A.sink[0], A.sink[1])), again = window_(tau, A.again, A.again + 0.8, 0.22, 0.45), front = ramp(tau, A.glass, A.glass + 0.8);
  d.lean = lerp(lerp(14.5, 9, turned), 13, front); d.hunch = lerp(lerp(0.7, 0.42, turned), 0.55, front); d.twist = -(G.atw ?? 24) * turned; d.side = -4 * turned; d.hipsX = 0; d.hipsRoll = 0; d.headRoll = -5 * asking;
  // its hands: off the desk's edge, turning over as they come up beside its chest, nearly as high as its shoulders, and out to them open, palms up, the fingers
  // higher than the wrists, the elbows down by its sides, the shoulders going up with them ("two hands up ... palms to the sky"); a second, smaller lift (well?);
  // down again. Each is given from its own shoulder, so it goes with the trunk; the gesture is turned 42 degrees to its right of the way it sits, and each hand
  // points 30 degrees outward of that. (They leave the desk as they lie on it (restHand): 8.5 cm straight up and 3.5 cm towards itself, and turn over only
  // when they are up there: a loose fist that turns over where it lies has its thumb and its fingers in the desk for two tenths of a second, 17 mm at the
  // worst, and its fingertips swing into the front of the keyboard: lab/v11/fix/blow/tools/m_desk.js, p_term.js. The same for Kimi's shrug. The left hand is
  // given no further forward than the right: 3 cm more, and its fingertips are in the front edge of the terminal.)
  const phi = (G.aph ?? 42) * RAD, g = [-Math.sin(phi), 0, Math.cos(phi)], lat = [g[2], 0, -g[0]], rise = sm(asking), turnUp = lerp(18, G.apt ?? 158, sm(clamp((asking - 0.15) / 0.85)));
  const hand = (side, sg) => { const out = G.apo ?? 0.22, sep = sg * ((G.aps ?? 0.07) + 0.016 * again), y = -(G.apy ?? 0.1) + 0.026 * again, loc = [g[0] * out + lat[0] * sep, y, g[2] * out + lat[2] * sep + (side === 'L' ? (G.alz ?? 0) : 0)];
    const R0 = restHand(F, 'glm54', side), w0 = R0 ? [R0.p[0], R0.p[1] + (G.ay0 ?? 0.085), R0.p[2] + (G.az0 ?? 0.035)] : [H[0] - sg * 0.16 * s54, DESK_TOP + 0.09, DESK_EDGE + 0.025], spl = (G.apl ?? 30) * RAD * sg, f = [g[0] * Math.cos(spl) + lat[0] * Math.sin(spl), 0, g[2] * Math.cos(spl) + lat[2] * Math.sin(spl)];
    const qOpen = openHandQ(side, f, turnUp, -(G.apd ?? 0.16) - 0.05 * again), over = sm(clamp((asking - 0.3) / 0.5)), fist = R0 ? R0.fingers : mixHand(HAND.relaxed, HAND.fist, 0.3);
    return { w: ramp(tau, A.palms[0] - 0.05, A.palms[0] + 0.3) * (1 - ramp(tau, A.sink[1] - 0.3, A.sink[1] + 0.05)), target: w0, local: loc, rel: rise, point: 'wrist', quat: R0 ? R0.q.clone().slerp(qOpen, over) : qOpen, pole: [sg * 0.55, -1, -0.45],
      fingers: mixHand(fist, OPEN, sm(clamp((asking - 0.2) * 1.6))), clav: { fwd: 5, up: (G.apc ?? 11) * rise + 3 * again }, twist: 0.9 }; };
  d.touch = { L: hand('L', 1), R: hand('R', -1) };
  // ... and at last the left goes out to the mouse: over it, stopped short; then on it (src/props/mouse.js lays it there as it lays it in every scene: on the mouse
  // where this scene draws it, which is where the screen's last scene left it)
  const e = ramp(tau, A.join[0], A.join[1]), [m0, m1, m2, m3] = A.reach, mw = K.key(tau, [[m0, 0], [m1, 0.58], [m2, 0.58], [m3, 1]]);
  if (m && mw > 0) d.reach = { L: m.handAt(tm, F.actors.glm54, mw, { lift: G.ml ?? 0.07 }) };
  d.rest = { L: 1, R: 1 - e }; d.onKeys = e;
  // its eyes: low; wide and asking; low again when nobody knows; on its glass; narrow, as the next scene finds them
  const q = ramp(tau, A.turn[0] + 0.1, A.turn[1]) * (1 - ramp(tau, A.sink[0] + 0.2, A.sink[1])), read = ramp(tau, A.glass + 0.1, A.glass + 0.7);
  E.open = lerp(lerp(0.74, 1.14, q), 0.94, read); E.squint = 0.05; E.lid = [lerp(0.22, 0, q) * (1 - read) + 0.08 * read, -0.4 * (1 - q) * (1 - read)]; E.roundness = 1; E.still = 0.6 * q + 0.4 * read; E.brightness = lerp(0.9, 1.05, Math.max(q, read)); E.flicker = 0; E.noBlink = q > 0.5;
  E.blink = Math.max(E.blink, K.blinkAt(tau, A.glass + 1.0)); E.extra = { eyePuzzle: (G.apz ?? 0.75) * q, eyeDistress: 0.5 * (1 - q) * (1 - read), eyeShock: 0.15 * q };
  // (the last of it: the scene that follows has it low and hard at its glass. Everything goes over into what that scene's first frame has)
  if (e > 0 && g9 !== null && K.directionAt) { const n = K.directionAt('glm54', g9, F), N = n.eye || {};
    for (const k of ['lean', 'hunch', 'twist', 'headRoll', 'side']) d[k] = lerp(d[k] || 0, n[k] ?? (d[k] || 0), e);
    if (n.look) d.look = mix3(d.look, n.look, e); if (n.gaze) d.gaze = mix3(d.gaze, n.gaze, e);
    for (const k of ['open', 'squint', 'brightness', 'still', 'roundness']) if (typeof N[k] === 'number') E[k] = lerp(E[k] ?? 1, N[k], e); if (N.lid) E.lid = [lerp(E.lid[0], N.lid[0], e), lerp(E.lid[1], N.lid[1], e)];
    const X2 = { ...(E.extra || {}) }; for (const k of new Set([...Object.keys(X2), ...Object.keys(N.extra || {})])) X2[k] = lerp(X2[k] || 0, (N.extra || {})[k] || 0, e); E.extra = X2; }
  // v11 r3 reach: its sheet and its pen lie where the blow left them
  reachAskHero(d, c);
  return d; };
/** A shake of the head, a little: `n` times there and back between a and b, swelling and dying. Degrees of yaw at 1. */
const headNo = (tau, a, b, n = 2) => { const ph = clamp((tau - a) / (b - a)); return Math.sin(2 * Math.PI * n * ph) * Math.sin(Math.PI * ph); };
SCENES.ask.glm53 = c => { const { tau, K, F, sc } = c, A = TOUCH.ask, d = friendAt(c, LB() + tau), E = d.eye, r54 = rigOf(F, 'glm54'), S54 = SEAT.glm54, head54 = r54 ? onBone(r54, 'Head', [0, 0.05, 0.04]) : [S54[0], 1.2, S54[2] - 0.2];
  // It is turned to its friend. The hands come up before it: its eyes go down to them, and back to the face. It shakes its head, a little: it does not know either,
  // and: do not ask. Then its eyes go to its own desk, and it turns back to it.
  // v11 r3 reach: (A.linger: its eyes stay on its friend that much longer before it turns back to its desk)
  const hands = r54 ? onBone(r54, 'RightHand', [0.08, 0, 0], 'R') : [S54[0] + 0.4, 0.95, S54[2] - 0.3], back = ramp(tau, A.no[1] + 0.25 + (A.linger ?? 0), A.no[1] + 1.3 + (A.linger ?? 0));
  const g = K.gaze([{ t: -9, p: head54, hp: head54 }, { t: A.palms[0] + 0.55, p: hands, hp: head54, head: 0.9, dur: 0.3 }, { t: A.palms[1] + 0.3, p: head54, head: 0.92, dur: 0.35 }, { t: A.no[1] + 0.25 + (A.linger ?? 0), p: sc.keys, hp: sc.low, dur: 0.9, lag: 0.15, blink: true }], tau, sc.eyeSeat);
  d.look = g.head; d.gaze = g.eye; E.blink = Math.max(E.blink || 0, g.blink); d.headPush = { yaw: 10 * headNo(tau, A.no[0], A.no[1]), neck: 0.4 };
  d.twist = lerp(d.twist, 2, back); d.side = lerp(d.side || 0, 0, back); d.lean = lerp(d.lean, 15, back); d.hunch = lerp(d.hunch, 0.6, back);
  const no = window_(tau, A.no[0] - 0.2, A.no[1] + 0.4, 0.3, 0.5); E.open = lerp(E.open, 0.98, no) - 0.14 * back; E.lid = [0.1 + 0.12 * back, -0.45 * Math.max(no, back)]; E.noBlink = false; E.still = 0.7;
  E.extra = { eyeDistress: 0.55 + 0.15 * no, eyeShock: 0.1 * (1 - no) * (1 - back) };
  return d; };
SCENES.ask.kimi = c => { const { tau, K, F, sc } = c, A = TOUCH.ask, G = globalThis.__bl || {}, d = friendAt(c, LB() + tau), E = d.eye, H = sc.seat, s = F.actors.kimi ? F.actors.kimi.rig.root.scale.x : 1, r54 = rigOf(F, 'glm54'), S54 = SEAT.glm54, head54 = r54 ? onBone(r54, 'Head', [0, 0.05, 0.04]) : [S54[0], 1.2, S54[2] - 0.2];
  // Its head comes up from its keys and round to the end of the row. A shrug: the shoulders up, both hands up off the desk to the height of its chest and turned
  // over, open (the same question back: how should I know); and down. Back to its keys. (The hands are up 8 cm before the desk's edge and their fingers point 39
  // degrees outward: the head of its desk lamp hangs over the left of its keyboard, and with the hands 3 cm further from its chest and their fingers 24 degrees
  // outward the left one was 5 mm from the lamp all the while it was up, and brushed it on the way down. Now 50 mm, 21 in passing: lab/v11/fix/blow/tools/p_lamp.js.)
  const [s0, s1, s2, s3] = A.shrug, up = ramp(tau, s0, s1) * (1 - ramp(tau, s2, s3)), look = ramp(tau, s0 - 0.6, s0 - 0.1) * (1 - ramp(tau, s3 - 0.1, s3 + 0.6)), low = mix3(sc.S.c, sc.keys, 0.6), lowH = mix3(sc.S.c, sc.keys, 0.4);
  const g = K.gaze([{ t: -9, p: low, hp: lowH }, { t: s0 - 0.6, p: head54, head: 0.62, dur: 0.45, lag: 0.1 }, { t: s3 - 0.05, p: low, hp: lowH, dur: 0.7, lag: 0.12, blink: true }], tau, sc.eyeSeat); d.look = g.head; d.gaze = g.eye; E.blink = Math.max(E.blink || 0, g.blink);
  d.lean = lerp(d.lean, 10, look); d.hunch = lerp(d.hunch, 0.42, look); d.twist = 9 * look; d.headRoll = 4 * up;
  const hand = (side, sg) => { const R0 = restHand(F, 'kimi', side), t0 = R0 ? [R0.p[0], R0.p[1] + (G.ky0 ?? 0.085), R0.p[2] + (G.kz0 ?? 0.035)] : [H[0] - sg * 0.17 * s, DESK_TOP + 0.09, DESK_EDGE + 0.025], t1 = [H[0] - sg * (G.kx1 ?? 0.26) * s, DESK_TOP + (G.ky1 ?? 0.29), DESK_EDGE + (G.kz1 ?? 0.08)];
    const qOpen = openHandQ(side, [sg * (G.kfx ?? 0.8), 0, 1], lerp(15, 150, sm(up)), -0.2 * up), over = sm(clamp((up - 0.3) / 0.5)), fist = R0 ? R0.fingers : mixHand(HAND.relaxed, HAND.fist, 0.3);
    return { w: ramp(tau, s0 - 0.1, s0 + 0.2) * (1 - ramp(tau, s3 - 0.25, s3 + 0.05)), target: mix3(t0, t1, up), point: 'wrist', quat: R0 ? R0.q.clone().slerp(qOpen, over) : qOpen, pole: [sg * 0.6, -1, -0.4],
      fingers: mixHand(fist, OPEN, sm(clamp((up - 0.2) * 1.6))), clav: { fwd: 5, up: 12 * up }, twist: 0.9 }; };
  d.touch = { L: hand('L', 1), R: hand('R', -1) };
  E.open = lerp(0.84, 1.0, look); E.lid = [0.12 * (1 - look), 0.2 * up]; E.still = 0.6; E.extra = { eyePuzzle: -0.35 * up };
  return d; };
SCENES.ask.deepseek = c => { const { tau, K, F, sc } = c, A = TOUCH.ask, d = friendAt(c, LB() + tau), E = d.eye, r54 = rigOf(F, 'glm54'), S54 = SEAT.glm54, head54 = r54 ? onBone(r54, 'Head', [0, 0.05, 0.04]) : [S54[0], 1.2, S54[2] - 0.2];
  // It has lifted its head from its keys to its glass, and that is where it looks. Once its eyes go along the row, and come straight back. Its head does not move.
  const upAt = 0.5, glass = sc.S.c, low = mix3(sc.S.c, sc.keys, 0.6), lowH = mix3(sc.S.c, sc.keys, 0.4), read = t => { const k = Math.floor((t - c.x.a) / 0.55); return sc.cell(3 + (k % 4) * 0.9, 0.2 + 0.6 * (((k * 7) % 5) / 4)); };
  const g = K.gaze([{ t: -9, p: low, hp: lowH }, { t: c.x.a + upAt, p: read, hp: glass, dur: 0.8, lag: 0.15 }, { t: c.x.a + A.peek[0], p: head54, hp: glass, head: 0.04, dur: 0.2 }, { t: c.x.a + A.peek[1], p: read, hp: glass, dur: 0.3 }], c.t, sc.eyeSeat); d.look = g.head; d.gaze = g.eye;
  const up = ramp(tau, upAt, upAt + 0.9); d.lean = lerp(d.lean, 12.5, up); d.hunch = lerp(d.hunch, 0.5, up); E.open = lerp(0.84, 0.94, up); E.squint = 0.12; E.lid = [0.1, 0]; E.still = 0.75; E.extra = { eyeResolve: 0.4 * up };
  return d; };

// =====================================================================================================================================================================
// TAKEN (scene 14). The board has given the four results. Two overseers come up behind GLM 5.4's chair, one from the aisle to its left, one round behind the row to
// its right; each takes an upper arm in its near hand, and the hand closes; they bring it to its feet (its chair goes back between them); they pull it sideways out of
// the gap between its desk and its chair into the aisle, all three facing the telescreen, the two stepping together, its own feet late; then they walk it down the
// aisle between them, towards the telescreen, away from the door the other three will leave by. It looks back once. GLM 5.3 has got up, turned after it, one hand out;
// a third overseer has come along behind the row, and its arm comes down across GLM 5.3's chest like a barrier: it stops against it. Kimi and DeepSeek do not move.
// Order of posing: the candidates, then the overseers. The two that hold GLM 5.4 read its upper arm bones and put their hands there; the third reads GLM 5.3's chest.
// =====================================================================================================================================================================
// the arm that bars GLM 5.3: where on the forearm it bears on the chest (0 = the elbow .. 1 = the wrist) and the forearm's thickness there, towards the chest (m at scale 1)
// (rf95, tip95: the same against a chest 0.95 times the size)
const BAR = { u: globalThis.__tk?.bu ?? 0.72, rf: 0.0279, tip: 0.13, rf95: 0.031, tip95: 0.27 }, DIM_UPPER = 0.2784, DIM_FORE = 0.2833;
const TK = (() => { const g = globalThis.__tk || {}, S = SEAT.glm54, S3 = SEAT.glm53, sz = -0.03, X0 = S[0], Z0 = S[2] - sz, N = 5, Ls = (g.M ?? 1.35) / N;
  // v11 r3 walk2 (round 2): (vin, the pace at which the two come down the aisle to take him, was 1.75 m/s: a heel every 0.46 s, twice the beat of every other black
  //  walk in the film; the watcher: "the two guards trot up the aisle". It is the pace they walk him out at, `v`. They are that much nearer when the scene begins.)
  // v11 owner10 walk2: (vin: the two come down the aisle as the four came into the hall, the clip at its own speed and stride: 1.68 m/s at their size. It was 1.25:
  //  the clip slowed to three quarters. They are that much further up the aisle when the scene begins.)
  return { X0, Z0, sz, N, Ls, M: N * Ls, v: g.v ?? 1.25, vin: g.vin ?? ENTRY.pace(1.07), drift: g.drift ?? 0.35, lag: g.lag ?? 0.14, lagD: g.lagD ?? 0.12,
    // where the two stand, from where it stands (world x, z), and where the third stands
    offA: [g.ax ?? -0.6, g.az ?? 0.10], offB: [g.bx ?? 0.6, g.bz ?? 0.0], C: [S3[0] - (g.cx ?? 0.58), S3[2] + (g.cz ?? 0.19)], turn53: (g.t53 ?? 50) * RAD, tA: 1.25, tB: 1.42, tC: 4.4,
    // the hold, fixed to the arm it holds: how far down the upper arm (m from the shoulder joint), which side of it the palm is on (degrees round from straight out
    // towards the back), the arm's radius there, and the fingers closed round it (fitted on the mesh: lab/v11/touch/tools/fit_grip.js)
    at: g.at ?? 0.2, round: (g.round ?? 30) * RAD, r: g.r ?? SURF.upperArm.r, grip: g.grip ?? { Thumb: [4, -25.7, 12, 55, 23.5], Index: [37.1, 49.4, 29, 4], Middle: [39.3, 52.4, 30.7, 0], Ring: [37.7, 50.2, 29.6, -3], Pinky: [34.4, 45.9, 26.8, -7] },
    // (the same for an arm 1.06 times the size, the holder's hand being 1.07: fitted again; between and beyond the two the fingers go in proportion)
    grip106: { Thumb: [4, -31.1, 12, 55, 50], Index: [35.8, 47.7, 28, 4], Middle: [38.5, 51.4, 30.6, 0], Ring: [36.9, 49.2, 28.8, -3], Pinky: [33.3, 44.4, 26.5, -7] }, py106: -0.0046,
    // where the palm sits: from the hollow of the palm 15 mm towards the fingers and 8 mm towards the little finger, the hand rolled 20 degrees, thumb side off the arm
    palm: { px: 0.015, py: -0.0036, pz: -0.012, roll: 20 },
    open: { Thumb: [-6, -30, 8, 4, 4], Index: [8, 12, 8, 4], Middle: [9, 13, 8, 0], Ring: [10, 14, 9, -3], Pinky: [12, 15, 9, -7] } }; })();
let _tkA = null, _tkB = null, _tkC = null;
const tkPaths = K => { if (!_tkA) { const a = 33.4 * RAD, DA = TK.vin * (TK.tA - 0.3) + 0.15 * TK.vin, DB = 0.4 + 0.45 * Math.PI / 2 + 1.17 + 0.38 * Math.PI / 2 + 0.36, DC = TK.vin * (TK.tC - 0.3) + 0.15 * TK.vin, xa = TK.X0 + TK.offA[0], za = TK.Z0 + TK.offA[1], xb = TK.X0 + TK.offB[0], zb = TK.Z0 + TK.offB[1];
    // A: down the aisle clear of the desks' ends, then in beside the chair. B: out of the aisle, along behind the row, in between the two chairs. C: the same way, later, further along.
    _tkA = { D: DA, t: TK.tA, path: K.makePath(xa - 0.33, za + 1.1 + (DA - 2 * a), Math.PI, [['l', DA - 2 * a], ['a', -a, 1.0], ['a', a, 1.0]]) };
    _tkB = { D: DB, t: TK.tB, path: K.makePath(xb - 2.0, zb + 1.19 + 0.4, Math.PI, [['l', 0.4], ['a', -Math.PI / 2, 0.45], ['l', 1.17], ['a', Math.PI / 2, 0.38], ['l', 0.36]]) };
    const lc = TK.C[0] - 0.38 - 0.9, L0 = DC - (0.45 * Math.PI / 2 + lc + 0.38 * Math.PI / 2 + 0.5);
    _tkC = { D: DC, t: TK.tC, path: K.makePath(0.45, TK.C[1] + 0.5 + 0.38 + 0.45 + L0, Math.PI, [['l', L0], ['a', -Math.PI / 2, 0.45], ['l', lc], ['a', Math.PI / 2, 0.38], ['l', 0.5]]) }; }
  return { A: _tkA, B: _tkB, C: _tkC }; };
/** Metres along its way in at scene time tau (an even pace, slowing over the last 0.3 s to stand at P.t). */
const cameIn = (P, tau, v = TK.vin, h = 0.3) => (tau >= P.t ? P.D : tau > P.t - h ? P.D - 0.5 * v * (P.t - tau) ** 2 / h : Math.max(0, P.D - 0.5 * v * h - v * (P.t - h - tau)));
/** The sideways pull: metres to its left at scene time tau; the walk: metres down the aisle. */
// v11 r3 walk2 (round 2): (it was TK.M * ease.inOut(...): a glide that crept off, ran at one and a half metres a second in the middle and crept to rest, with ten
//  small steps a second under it. The watcher: "three rigid figures gliding". Now sidePace: up to speed over a fifth of the time, even, and down again: the three
//  strides the two that pull take are then of one length; where each of the three is at the start and at the end is what it was)
const SIDE = { n: 3, ramp: 0.2, lead: 0.12, lag: 0.15, spread: 0.1, out: [0.03, 0.44], up: [0.5, 0.93], kh: 0.42, lean: 5, sway: 0.03, rise: 0.22 };
const sidePace = u => { const a = SIDE.ramp; u = clamp(u); return u < a ? u * u / (2 * a * (1 - a)) : u > 1 - a ? 1 - (1 - u) * (1 - u) / (2 * a * (1 - a)) : (u - a / 2) / (1 - a); };
const tkSide = tau => TK.M * sidePace((tau - TOUCH.taken.drag[0]) / (TOUCH.taken.drag[1] - TOUCH.taken.drag[0]));
const tkFwd = (tau, K) => K.walked(tau - TOUCH.taken.walk, TK.v, 0.6);
/** A look that turns from a to b about `o` (where the head is) by angle, u 0..1: mixing the two points themselves takes the target past the head, and the head whips. */
const lookTurn = (o, a, b, u) => { const da = nrm3(sub3(a, o)), db = nrm3(sub3(b, o)), th = Math.acos(clamp(da[0] * db[0] + da[1] * db[1] + da[2] * db[2], -1, 1)), sn = Math.sin(th); if (sn < 1e-4) return mix3(a, b, u);
  const ka = Math.sin((1 - u) * th) / sn, kb = Math.sin(u * th) / sn, l = lerp(len3(sub3(a, o)), len3(sub3(b, o)), u); return [o[0] + (da[0] * ka + db[0] * kb) * l, o[1] + (da[1] * ka + db[1] * kb) * l, o[2] + (da[2] * ka + db[2] * kb) * l]; };
/** v11 r3 walk2 (round 2): THE TWO THAT PULL HIM OUT OF HIS PLACE STEP SIDEWAYS, three strides of 0.45 m each (TK.M / SIDE.n), on the black units' own walker
 *  (src/film/blackwalk.js): the left foot is put out, the body goes over, the right is brought up; a planted foot stays where it is; the pelvis comes down to
 *  meet each wide step and rises as the feet close. Each foot goes when the body has gone that share of a stride (SIDE.out: the left foot leaves the floor and
 *  lands; SIDE.up: the right; the right leaves the floor when the body is half way between the two, so neither leg is left at its full stretch). They are not
 *  copies: the one on his left (side 'L', towards the aisle) goes first, `lead` seconds ahead of him, and draws him after it; the one on his right comes `lag`
 *  seconds after him and is there with the others at the end. That also keeps the feet of neighbours out of one another's way (he stands 0.6 m from each).
 *  -> { plan, xAt(tau): where its body is, going(tau): 0..1 how fast it is going (for its lean), t0, t1 } on the taking's own clock, for a unit of scale s. */
const _SS = {};
function sideSteps(side, s) { const key = side + s; if (_SS[key]) return _SS[key]; const B = TOUCH.taken, off = side === 'L' ? TK.offA : TK.offB, t0 = side === 'L' ? B.drag[0] - SIDE.lead : B.drag[0] + SIDE.lag, t1 = side === 'L' ? B.drag[1] - SIDE.lead : B.drag[1];
  const n = SIDE.n, Ls = TK.M / n, x0 = TK.X0 + off[0], z = TK.Z0 + off[1], xAt = t => x0 - TK.M * sidePace((t - t0) / (t1 - t0)), half = BLACK.stand / 2 * s, fz = z - 0.01 * s;
  // (when the body has gone q strides: sidePace turned round)
  const when = q => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (sidePace(m) * n < q) lo = m; else hi = m; } return t0 + hi * (t1 - t0); };
  const sc = blackScript({ x: x0, z, yaw: Math.PI }, { who: 'guard', scale: s, feet: { spread: SIDE.spread, footZ: 0.01, toe: 8 } }), w = sc.raw;
  for (let k = 0; k < n; k++) { const xr = x0 - (k + 1) * Ls, l0 = when(k + SIDE.out[0]), l1 = when(k + SIDE.out[1]), r0 = when(k + SIDE.up[0]), r1 = when(k + SIDE.up[1]);
    w.step(l0, 'L', { x: xr - half, z: fz, yaw: Math.PI }, { swing: l1 - l0, ks: 0.2, kh: SIDE.kh }); w.step(r0, 'R', { x: xr + half, z: fz, yaw: Math.PI }, { swing: r1 - r0, ks: 0.2, kh: SIDE.kh }); }
  w.root(t0, t1, t => ({ x: xAt(t), z, yaw: Math.PI })); const Bd = sc.build(); Bd.plan.swayCap = SIDE.sway; Bd.plan.styleOf = { ...Bd.plan.styleOf, rise: SIDE.rise };
  const going = t => { const h = 0.02; return clamp(Math.abs(xAt(t + h) - xAt(t - h)) / (2 * h) / (TK.M / ((t1 - t0) * (1 - SIDE.ramp)))); };
  return (_SS[key] = { plan: Bd.plan, xAt, going, t0, t1 }); }
/** Where GLM 5.4 is (its root, world x and z) once it is on its feet, at scene time tau. */
const tk54 = (tau, K) => { const f = tkFwd(tau, K); return [TK.X0 - tkSide(tau) - TK.drift * sm(f / 2.5), TK.Z0 - f]; };
/** A foot in a sidestep to the left: phi = steps taken so far (the left foot goes first), o = 0 for the left foot, 0.5 for the right. -> { dx (own space, + = its left), lift 0..1 } */
const sideStep = (phi, M, Ls, o) => { const x = phi - o, n = Math.floor(x), f = clamp((x - n) / 0.5); return { dx: Ls * (n + sm(f)) - M, lift: Math.sin(Math.PI * f) }; };
/** Where a hand takes hold of an upper arm, in the arm's own terms, so that the hand keeps its place on the arm whatever either body does: `at` metres down the bone
 *  from the shoulder joint, on the outside of the arm, `round` towards its back. -> { p: the point of the surface, n: the way the surface faces there, f: the way round
 *  the arm to its front (where the fingers go) } (world) */
function armHold(rig, side, at = TK.at, round = TK.round, r = TK.r) { const sc = rig.root.scale.x, name = side === 'L' ? 'LeftArm' : 'RightArm', q = rig.worldQuat(name), c = Math.cos(round), sn = Math.sin(round);
  const n = V(0, c, -sn).applyQuaternion(q), f = V(0, sn, c).applyQuaternion(q), p = rig.worldPos(name).add(V((side === 'L' ? 1 : -1) * at, r * c, -r * sn).multiplyScalar(sc).applyQuaternion(q)); return { p: p.toArray(), n: n.toArray(), f: f.toArray() }; }

const CHEST_OUT = (globalThis.__tk && globalThis.__tk.chestOut) ?? 0.225;      // v11 owner27 fight11:
const SEIZE = { k: 1, ...((globalThis.__tk && globalThis.__tk.seize) || {}) };      // v11 owner27 fight7:
SCENES.taken.glm54 = c => { const { tau, sc, K, F } = c, d = fromStory(c), B = TOUCH.taken, E = d.eye, H = sc.seat, s54 = F.actors.glm54.rig.root.scale.x, kf = keys => K.key(tau, keys), P = tkPaths(K);
  // v11 owner27 fight7: THE LIFT IS A SEIZURE (the owner: no gentle violence; review24 fault 12: "two overseers helping him up by the elbows"). He was raised evenly in 1.2 s. Now he is
  //   TORN UP: three quarters of the way in 0.36 s; his legs are not under him and his weight DROPS back into the two hands (a fifth of the way down, a quarter of a second);
  //   they take it, and he is up when he was (B.lift[1]): nothing after the lift is later. SEIZE.k = 0 gives the even rise back.
  const SZ = SEIZE.k, riseL = ramp(tau, B.lift[0], B.lift[1], ease.linear), riseS = K.key(tau, [[B.lift[0], 0], [B.lift[0] + 0.36, 0.76, 'inOut'] /* (measured, tools/p_feet.js: with 0.3 s and ease.out his toes went 228 mm in the first frame) */, [B.lift[0] + 0.64, 0.58, 'inOut'], [B.lift[1], 1, 'inOut']]), rise = lerp(riseL, riseS, SZ), up = sm((rise - 0.18) / 0.82), [x, z] = tk54(tau, K);
  const yank = SZ * window_(tau, B.lift[0], B.lift[0] + 0.34, 0.1, 0.22), dropW = SZ * window_(tau, B.lift[0] + 0.3, B.lift[0] + 0.66, 0.12, 0.3);      // v11 owner27 fight7:
  d.chair = 0.42 * ramp(tau, B.lift[0] + 0.25, B.lift[0] + 0.95); d.rest = 1; d.onKeys = 0;
  // what it looks at: the board with its result; the hand on its left arm, the one on its right; its ten true answers as it is lifted off them; the floor; once, back at GLM 5.3
  const hA = [TK.X0 + TK.offA[0], 1.76, TK.Z0 + TK.offA[1]], hB = [TK.X0 + TK.offB[0], 1.76, TK.Z0 + TK.offB[1]], f = tkFwd(tau, K), eye0 = [x, lerp(1.25, 1.69 * s54, up), z - 0.1];
  const g53 = [SEAT.glm53[0], 1.6, SEAT.glm53[2] - 0.05], floor = [x - 0.5, 0.2, z - 2.6], ahead = [x, 1.1, z - 5];
  gz(c, d, [{ t: -1, p: [TELE[0] - 2, TELE[1] + 0.6, TELE[2]] }, { t: 1.08, p: hA, head: 0.75, dur: 0.38, blink: true }, { t: 1.72, p: hB, head: 0.8, dur: 0.42 }, { t: B.lift[0] + 0.2, p: sc.sh(121, 92), head: 0.8, dur: 0.6, blink: true },
    { t: B.drag[0] + 0.15, p: floor, head: 0.8, dur: 0.7 }, { t: B.back[0], p: g53, head: 1, dur: 0.55, lag: 0.05, blink: true }, { t: B.back[1], p: ahead, head: 0.9, dur: 0.8, lag: 0.1 }, { t: B.back[1] + 1.6, p: floor, head: 0.85, dur: 1.4, lag: 0.2 }], eye0);
  // its arms are not its own: held out from its sides and a little back, its shoulders drawn up by the hands that lift it
  // Its hands come off the desk as the two step up beside it (it does not hold on, and it does not fight): up and back clear of the desk's edge, then down to hang beside the chair, out from its
  // body while it sits (clear of the seat), in against its thighs once it is on its feet (clear of the legs of the two that hold it). The place is given from its own
  // shoulder, so the arm hangs the same whatever its body does; the hands that hold it follow the arm.
  const lifted = window_(tau, B.lift[0], B.drag[1] + 1.2, 0.5, 1.4), out = lerp(15, 5, up) * RAD, sw = lerp(-4, -2, up) * RAD, reach = 0.5495;
  const armOf = (side, g0) => { const sx = side === 'L' ? 1 : -1, wx = side === 'L' ? -1 : 1, w = ramp(tau, g0 - 0.08, g0 + 0.2), rel = ramp(tau, g0 + 0.16, g0 + 0.55);
    return { w, target: [H[0] + wx * 0.2, DESK_TOP + 0.1, DESK_EDGE + 0.1], local: [sx * reach * Math.sin(out), -reach * Math.cos(out) * Math.cos(sw), reach * Math.cos(out) * Math.sin(sw)], rel, point: 'wrist',
      quat: handQuatW(side, [-wx * 0.15, 0.1, -1], [0, 1, 0]).slerp(handQuatW(side, [0, -0.96, -0.28], [wx, 0, 0.25]), sm(rel)), pole: [sx * 0.3, 0.05, -1], clav: { fwd: 2, up: 4 + 11 * lifted + 9 * yank + 6 * dropW /* v11 owner27 fight7: the shoulders torn up */ }, fingers: HAND.relaxed }; };
  // (the hand leaves the desk as it lay on it, palm down, and turns to hang only as it goes down beside the chair: turned sooner its fingers would go through the desk top)
  d.touch = { L: armOf('L', B.arrive - 0.38), R: armOf('R', B.arrive - 0.26) };
  // (the arm is nearly straight when it hangs, the elbow bent 24 degrees: bent further the forearm would lie where the fingers of the hand that holds it close)
  const back = window_(tau, B.back[0], B.back[1], 0.45, 0.6);
  if (tau < B.drag[0]) { d.stand = rise; d.standZ = TK.sz; d.standLean = 5; d.standHunch = 0.3; d.lean = kf([[0, d.lean ?? 13], [B.grabA[0], d.lean ?? 13], [B.lift[0], 11]]); d.hunch = 0.5; d.twist = kf([[0.9, 0], [1.3, 7], [1.7, 7], [2.0, -5], [2.5, 0]]);
    d.lean += 12 * yank + 9 * dropW; d.hunch += 0.14 * dropW; d.twist += -11 * yank + 8 * dropW; d.standLean = 5 + 10 * dropW; /* v11 owner27 fight7: his trunk is thrown forward as his arms are torn up and back, and hangs from them as his weight drops; his head goes with it */ }
  // v11 r3 walk2 (round 2): (its own feet come after it on the pace it is pulled at, sidePace: `late` was TK.N * ease.inOut(...))
  else if (tau < B.walk) { const late = TK.N * sidePace((tau - B.drag[0] - TK.lagD) / (B.drag[1] - B.drag[0] - TK.lagD)), M = tkSide(tau), L = sideStep(late, M, TK.Ls, 0), R = sideStep(late, M, TK.Ls, 0.5), trail = clamp(-(L.dx + R.dx) / 0.3); L.dx = Math.max(L.dx, -0.12); R.dx = Math.max(R.dx, -0.12);
    // (its feet are never more than a hand's breadth behind where they belong: further, and the trailing one would be under the feet of the overseer on that side)
    // pulled to its left: its feet come after it, a third of a second behind the two that pull, and hardly leave the floor
    d.place = { x, y: 0, z, yaw: Math.PI, feet: { footZ: 0.01, footSpread: 0.095 }, step: { L: { dx: L.dx, lift: 0.02 * L.lift, toe: 4 * L.lift }, R: { dx: R.dx, lift: 0.015 * R.lift, toe: 6 * R.lift } } };
    d.lean = 5 + 2 * trail; d.hunch = 0.3 + 0.1 * trail; d.side = 7 * trail; d.twist = 0; }
  else { const A = F.actors.glm54, ws = A.walkSpeed * s54, late = tkFwd(tau - TK.lag, K), w = clamp((tau - B.walk - TK.lag) / 0.7);
    // walked down the aisle: its feet walk, but late (what its body did a seventh of a second ago), and it hangs forward from the hands that have it
    d.walk = { x, z, yaw: Math.PI, phase: K.EXIT.phase + 0.24 + late / ws, w, look: d.look, lookWeight: 1, lean: 7 - 2 * ramp(tau, B.walk + 2, B.walk + 4), twist: -26 * back, limitYaw: 70 + 55 * back }; }
  // its eyes: on the board, wide; they close as the hands close; open, and quiet; when it looks back they are soft
  const taken = ramp(tau, B.grabA[0], B.grabB[1]), quiet = ramp(tau, B.lift[0] + 0.3, B.lift[1]);
  E.open = lerp(lerp(1.12, 0.9, taken), 0.84, quiet) + 0.14 * back; E.squint = 0.04; E.lid = [0.18 * quiet * (1 - back), -0.35 * quiet - 0.15 * back]; E.still = 0.6; E.hush = 1;
  E.blink = Math.max(E.blink, window_(tau, B.grabB[1] - 0.05, B.grabB[1] + 0.3, 0.1, 0.15)); E.brightness = lerp(1, 0.88, quiet) + 0.14 * back; E.extra = { eyeShock: 0.5 * (1 - taken) * ramp(tau, 0.9, 1.2), eyeDistress: 0.55 * quiet * (1 - 0.5 * back), eyeSmile: 0.22 * back };
  return d; };

/** One of the two that take it. side: 'L' = the one on its left (its right hand on GLM 5.4's left arm), 'R' = the one on its right. */
// v11 fightB1: the free hands on his chest lay 9 to 27 mm INSIDE it from the scene's frame 483 to 492 (tools/p_arms.js, work/arms_0.log): they stand that much further out, frame by frame as measured (u: frames after the lift begins, 470.4)
// v11 fightB1: tools/p_arms2.js named the parts: it was the FINGERS of each open hand in HIS OWN UPPER ARM on the holder's side (17 to 27 mm through the hold; the palm itself was clear). The hand is FLAT now (HAND.flat for TK.open) and lies 4 cm further across his chest (0.09 for 0.05 along his own trunk's axis): no part of either hand is inside any part of him from 483 to 499 but 2.8 mm at 484 (work/arms_3.txt); the last term brings the flat hand back down on to his chest after 489 (flat, it stood 35 to 48 mm off)
/* v11 fightB1: */ const chestB1 = u => 0.012 * (1 - ramp(u, 21.1, 23.1)) + 0.016 * (1 - ramp(u, 18.6, 20.6)) - 0.011 * window_(u, 13.4, 16.8, 1.2, 1.2) - 0.046 * ramp(u, 18.6, 22.6);
const HAULB1 = { k: 1, lean: 11, heave: 4, side: 9, twist: 7, crouch: 0.06, lookY: 0.9, ...((globalThis.__tk && globalThis.__tk.haulB1) || {}) };      // v11 fightB1:
function taker(c, side) { const { tau, F, K } = c, B = TOUCH.taken, me = F.actors[c.id], s = me.rig.root.scale.x, ws = me.walkSpeed * s, P = tkPaths(K)[side === 'L' ? 'A' : 'B'], off = side === 'L' ? TK.offA : TK.offB, grab = side === 'L' ? B.grabA : B.grabB, r54 = rigOf(F, 'glm54'), mine = side === 'L' ? 'R' : 'L';
  const d = { visible: true, lean: 2, hunch: 0.15, lookWeight: 1, eye: { ...K.EYE(), open: 0.95, squint: 0.15, roundness: 0.15, still: 0.85, lid: [0, 0], brightness: 1.15 } };
  const head54 = r54 ? onBone(r54, 'Head', [0, 0.06, 0.04]) : [TK.X0, 1.2, TK.Z0], [x54, z54] = tk54(tau, K), x = x54 + off[0], z = z54 + off[1], ahead = [x, 1.55, z - 8];
  if (tau < P.t) { const dist = cameIn(P, tau), p = P.path.at(dist), halt = ramp(tau, P.t - 0.3, P.t);
    // v11 r3 walk2 (round 2): (as it comes to a stand its head is given the reach the standing figure's has, lookWeight 1 and 84 degrees: it was 0.9 and the walk's
    //  75 to the last frame of the walk, and the head went 16 and 30 degrees in 1/48 s where the scene's own pose took over, measured on the page)
    d.walk = { x: p.x, z: p.z, yaw: p.yaw, phase: 0.49 - (P.D - dist) / ws, w: 1 - halt, look: head54, lookWeight: lerp(0.9, 1, halt), limitYaw: lerp(75, 84, halt), lean: 2, entry: true /* v11 owner10 walk2: the walk of the four */ }; d.gaze = head54; }
  else if (tau < B.walk) { const bend = window_(tau, grab[0] - 0.3, B.lift[1] - 0.2, 0.35, 0.8), sg = side === 'L' ? -1 : 1, SS = sideSteps(side, s), go = SS.going(tau), stand = { lean: 2 + 16 * bend, hunch: 0.15 + 0.1 * bend, side: sg * 7 * bend + SIDE.lean * go, twist: sg * 6 * bend, hipsY: 1.037 - 0.09 * bend };
    // v11 owner27 fight8: THE TWO ANSWER HIS WEIGHT in the seizure (touch.js SEIZE): as they tear him up they heave back and up (yank); as his weight drops into their hands they are pulled DOWN AND IN towards him (their pelvis 4 cm, their trunk over him), and brace; their feet do not move (d.place below: they are pinned)
    { const yk = SEIZE.k * window_(tau, B.lift[0], B.lift[0] + 0.34, 0.1, 0.22), dr = SEIZE.k * window_(tau, B.lift[0] + 0.34, B.lift[0] + 0.74, 0.12, 0.32); stand.lean += -6 * yk + 8 * dr; stand.side += sg * 5 * dr; stand.hipsY -= 0.04 * dr - 0.012 * yk; stand.hunch += 0.07 * dr; stand.twist += sg * 4 * dr; }
    // (it bends at the knees and the waist to reach the arm of one who is sitting, and straightens as it lifts)
    // v11 r3 walk2 (round 2): (from the instant it begins to pull, SS.t0, its legs are the walker's on the plan of sideSteps() above, and its body is where that plan has
    //  it; above the legs it is the same standing figure the scene posed here before, bent and straightening, `stand`, leaning the way it goes while it goes. It was
    //  d.place with actor.js's `step`: five steps of 0.27 m for each foot in 1.65 s, both units on the same half-frames, the pelvis at one height throughout.)
    // (the one that leads looks where it is taking him, towards the aisle; the other keeps its bar on him, and both look down the aisle as they set off. The looks turn
    //  by angle, lookTurn: mixing the points, as this line did, sent the bar round in three frames)
    const going = tau >= SS.t0, xg = going ? SS.xAt(tau) : TK.X0 + off[0], eye = [xg, 1.72 * s, z], aisle = [xg - 1.6, 1.5, z - 2.6], off54 = [x54, 1.5, z54 - 0.15], away = [xg, 1.55, z - 8];
    const lookTo = lookTurn(eye, lookTurn(eye, head54, side === 'L' ? aisle : off54, ramp(tau, B.drag[0] - 0.25, B.drag[0] + 0.45, ease.inOut)), away, ramp(tau, B.walk - 0.6, B.walk, ease.inOut));
    if (going) d.walk = { x: xg, z, yaw: Math.PI, plan: SS.plan, g: tau, seam: stand, look: lookTo, lookWeight: 1, lean: 2 };
    else { d.place = { x: xg, y: 0, z, yaw: Math.PI, feet: { footZ: 0.01, footSpread: SIDE.spread, hipsY: stand.hipsY } };
      // v11 owner27 fight9: A BRACED FOOTFALL: as his weight drops into their hands each one's FAR foot goes out 9 cm and a little back, is set down and takes the weight (0.2 s in the air, 3 cm up); it comes back as he is taken up
      { const t0 = B.lift[0] + 0.36, u = ramp(tau, t0, t0 + 0.2), back = ramp(tau, B.lift[1] - 0.25, B.lift[1] + 0.05), far = side === 'L' ? 'L' : 'R', out = (side === 'L' ? 1 : -1) * 0.09 * SEIZE.k * (sm(u) - sm(back)), air = Math.max(Math.sin(Math.PI * u), Math.sin(Math.PI * back)) * SEIZE.k; if (tau > t0 && tau < B.lift[1] + 0.05) d.place.step = { [far]: { dx: out, lift: 0.03 * air, toe: 5 * air } }; } }
    d.look = lookTo; d.gaze = d.look; d.lean = stand.lean; d.hunch = stand.hunch; d.side = stand.side; d.twist = stand.twist; }
  else { const f = tkFwd(tau, K);
    // v11 r3 walk2: (the two that walk it out are not copies of one another: the one on its right is BLACK.apart of a stride on in its walk: src/film/blackwalk.js APART,
    //  seconds of the walk clip. The scene says it, so whatever reads this phase, the walk under it and any scene that takes the figure over from here, has the same beat)
    d.walk = { x, z, yaw: Math.PI, phase: K.EXIT.phase + (side === 'R' ? APART : 0) + f / ws, w: clamp((tau - B.walk) / 0.6), look: ahead, lookWeight: 1, lean: 2 }; d.gaze = ahead;
    // v11 owner27 fight8: in the drag (taken.js HAULD: his legs go from under him, 5.12 to 6.15 s of the taking) each leans AWAY from him against his weight and forward into the pull
    { const dg = ramp(tau, 5.12, 5.42, ease.inOut) * (1 - ramp(tau, 5.45, 6.2, ease.inOut)), away = side === 'L' ? 1 : -1; d.walk.side = away * 6 * dg; d.walk.lean = 2 + 5 * dg;
      // v11 fightB1: THEY HAUL (x_held_out, 5.07 to 6.07 s of the taking: the reading: 'he hangs between them but THEY walk upright at a stroll'). From the first frame of that set-up to the frame the fight's own bodies take over each one is bent into the pull (trunk 13 degrees forward, 9 away from him, its inner shoulder drawn back to him 7), its pelvis 6 cm low, its head down the way it goes, and it heaves on each footfall (a pulse on the lean, the two a third of a beat apart). HAULB1.k = 0 takes it out.
      /* v11 fightB1: */ const hk = HAULB1.k * ramp(tau, 4.95, 5.2, ease.inOut) * (1 - ramp(tau, 5.95, 6.2, ease.inOut)); if (hk > 0) { const beat = 0.5 + 0.5 * Math.sin(2 * Math.PI * 2.3 * tau + (side === 'R' ? 2.1 : 0)); d.walk.lean = Math.max(d.walk.lean, 2 + hk * (HAULB1.lean + HAULB1.heave * beat)); d.walk.side = away * hk * HAULB1.side; d.walk.twist = -away * hk * HAULB1.twist; d.walk.crouch = hk * HAULB1.crouch; d.walk.look = [x, lerp(1.55, HAULB1.lookY, hk), z - lerp(8, 2.2, hk)]; d.gaze = d.walk.look; } } }
  // the hand: up from its side to the arm, open; it closes; it does not let go
  if (tau > grab[0] - 0.55 && r54) { const h = armHold(r54, side), closed = ramp(tau, grab[0] + 0.1, grab[1]), g = globalThis.__tk || {}, G = TK.palm, roll = (g.roll ?? G.roll) * RAD, cr = Math.cos(roll), sr = Math.sin(roll), big = clamp((r54.root.scale.x - 1) / 0.06, -0.5, 1.5);
    // (the hand is rolled a little about its own length, thumb side off the arm: the ball of the thumb stands proud of the palm and would be in the arm otherwise)
    const th = mine === 'R' ? [h.n[1] * h.f[2] - h.n[2] * h.f[1], h.n[2] * h.f[0] - h.n[0] * h.f[2], h.n[0] * h.f[1] - h.n[1] * h.f[0]] : [h.f[1] * h.n[2] - h.f[2] * h.n[1], h.f[2] * h.n[0] - h.f[0] * h.n[2], h.f[0] * h.n[1] - h.f[1] * h.n[0]], nb = [cr * h.n[0] - sr * th[0], cr * h.n[1] - sr * th[1], cr * h.n[2] - sr * th[2]];
    const away = 0.09 * (1 - ramp(tau, grab[0] - 0.1, grab[0] + 0.08)) + 0.14 * (1 - ramp(tau, grab[0] - 0.5, grab[0] - 0.1)), at = [h.p[0] + away * h.n[0], h.p[1] + away * h.n[1], h.p[2] + away * h.n[2]];
    // (the open hand comes to the arm square on, from a hand's breadth off it; then it closes)
    d.touch = { [mine]: { w: ramp(tau, grab[0] - 0.55, grab[0] - 0.15), target: at, point: [SURF.palm[0] + (g.px ?? G.px), SURF.palm[1] - (g.py ?? lerp(G.py, TK.py106, big)), SURF.palm[2] + (g.pz ?? G.pz)], quat: handQuatW(mine, h.f, nb), poleWorld: [side === 'L' ? -0.5 : 0.5, -0.6, 0.8], fingers: mixHand(TK.open, g.grip || mixHand(TK.grip, TK.grip106, big), closed), clav: { fwd: 6, up: 2 } } }; }
  // v11 owner27 fight10: THE FREE ARM ACROSS HIS CHEST: as his weight drops into their hands each one's other hand comes across, flat on his chest, and bars him; it leaves as he is taken up and walked. SEIZE.arm = 0 takes it out.
  if (r54 && (SEIZE.arm ?? 1) > 0 && tau > B.lift[0] + 0.3 && tau < B.walk) { const free = mine === 'R' ? 'L' : 'R', w = (SEIZE.arm ?? 1) * SEIZE.k * window_(tau, B.lift[0] + 0.34, B.drag[0] + 0.2, 0.2, 0.35), ch = r54.worldPos('Spine2').toArray(), dirx = Math.sign(ch[0] - me.rig.root.position.x) || 1, up = side === 'L' ? 0.05 : -0.04;
    if (w > 0.001) { d.touch = d.touch || {}; d.touch[free] = { w, target: onBone(r54, 'Spine2', [dirx * 0.09 /* v11 fightB1: it was 0.05: see chestB1 */, up, CHEST_OUT + 0.032 * (1 - ramp(tau, B.lift[0] + 0.92, B.lift[0] + 1.08)) + chestB1((tau - B.lift[0]) * 24) /* v11 fightB1: */ /* (while he hangs and is taken up his chest plate stands further out: measured 17 to 36 mm inside without this) */]) /* v11 owner27 fight11: on his chest in his OWN trunk's axes (it was a world offset from the bone, ch[2] - 0.15: as he hangs forward the chest came through the hands: measured, tools/p_arms.js, 30 to 50 mm inside) */, point: [SURF.palm[0], SURF.palm[1], SURF.palm[2]], quat: handQuatW(free, [dirx, 0.12, 0.05], [0, 0.15, -1]), poleWorld: [-dirx * 0.4, -0.7, -0.5], fingers: mixHand(HAND.flat, TK.open, ((globalThis.__tk && globalThis.__tk.chestCurl) ?? 0.2) * ramp((tau - B.lift[0]) * 24, 16, 19) /* (the curl comes once the hand lies on him, the scene's 486 to 489: curled as it came in, the fingers went 34 mm through his upper arm for a frame) */ /* v11 fightB2: ('gripping hands, not flat boards') a fifth of the open hand's curl: the fingertips press on him; more, and they are in his chest and through his upper arm again (0.45: 10 mm and 35 to 50 mm, tools/p_arms2.js) */) /* v11 fightB1: it was TK.open: see chestB1 */, clav: { fwd: 10 * w, up: 3 * w } }; } }
  return d; }
SCENES.taken.overseer2 = c => taker(c, 'L'); SCENES.taken.overseer3 = c => taker(c, 'R');
/** About where GLM 5.4's head is at scene time tau (for the others to look at; they are posed after it, but look where it will be just as well). */
const tkHead54 = (tau, K) => { const B = TOUCH.taken, up = sm((ramp(tau, B.lift[0], B.lift[1], ease.linear) - 0.18) / 0.82), [x, z] = tk54(tau, K); return [x, lerp(1.2, 1.64, up), z - 0.12 * (1 - up)]; };
// GLM 5.3: it sees the two come, and the hands close on its friend; it gets up as GLM 5.4 is pulled out, turns after it, a hand out; it starts forward, and the black
// arm comes down across its chest: it stops against it, its hand still out. GLM 5.4 looks back; then the hand comes down.
SCENES.taken.glm53 = c => { const { tau, sc, K, F } = c, d = fromStory(c), B = TOUCH.taken, E = d.eye, H = sc.seat, s53 = F.actors.glm53.rig.root.scale.x, [r0, r1] = B.rise53;
  const rise = ramp(tau, r0, r1, ease.linear), up = sm((rise - 0.18) / 0.82), pu = ramp(tau, r1 - 0.5, r1 + 0.3, ease.linear), yaw = Math.PI + TK.turn53 * sm(pu), h54 = t => tkHead54(t - c.x.a, K);
  d.stand = rise; d.standZ = TK.sz; d.chair = 0.42 * ramp(tau, r0 + 0.3, r0 + 1.0); d.rest = 1; d.onKeys = 0; if (tau >= r1 - 0.5) d.pivot = { from: 0, to: TK.turn53, u: pu };
  gz(c, d, [{ t: -1, p: [TELE[0], TELE[1] + 0.4, TELE[2]] }, { t: 1.2, p: h54, head: 0.85, dur: 0.4, lag: 0.05, blink: true }, { t: B.back[1] + 2.2, p: h54, hp: t => { const q = h54(t); return [q[0], 0.9, q[2]]; }, head: 0.8, dur: 2.2, lag: 0.3 }], mix3(sc.eyeSeat, sc.eyeStand, up));
  // forward, and stopped: the lean and the one step it gets before the arm is across its chest; then it gives a little
  const go = ramp(tau, r1 - 0.2, B.bar[1], ease.out), give = ramp(tau, B.bar[1], B.bar[1] + 0.7), push = go * (1 - 0.4 * give), st = ramp(tau, r1 + 0.28, r1 + 0.5), sunk = ramp(tau, B.sink53[0], B.sink53[1]);
  d.standLean = 3 + 11 * push - 2 * sunk; d.standHunch = 0.2 + 0.25 * sunk; d.sway = { z: 0.06 * push }; d.feetOff = { L: [0.01 * st, 0.05 * Math.sin(Math.PI * st), 0.2 * st] }; d.twist = 6 * ramp(tau, 1.2, 1.8) * (1 - up); d.lean = 12; d.hunch = 0.45;
  // its right hand, out after it: from its shoulder towards GLM 5.4's back, as far as the arm goes
  { const sh = own({ x: H[0], z: H[2], yaw }, [-0.1516, 1.4, TK.sz + 0.03 + 0.07 * push], s53), q = tk54(tau, K), fx = Math.sin(yaw), fz = Math.cos(yaw), dx = q[0] - sh[0], dz = q[1] - sh[2], ang = clamp(Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz), -25 * RAD, 6 * RAD), to = nrm3([fx * Math.cos(ang) + fz * Math.sin(ang), 0.06, fz * Math.cos(ang) - fx * Math.sin(ang)]), out = ramp(tau, B.reach53[0], B.reach53[1], ease.out) * (1 - sunk), strain = window_(tau, B.bar[1], B.sink53[0], 0.2, 0.8);
    const nl = Math.hypot(1, 0.06), at = [0.548 * Math.sin(ang) / nl, 0.548 * 0.06 / nl + 0.004 * strain * Math.sin(tau * 21), 0.548 * Math.cos(ang) / nl];
    // (from its own shoulder joint, in its own space: the arm is as straight as this says wherever its body is)
    d.touch = { R: { w: out, local: at, rel: 1, point: 'wrist', quat: handQuatW('R', to, [0.3, 1, 0]), pole: [-0.6, -1, -0.2], fingers: mixHand(mixHand(HAND.flat, HAND.relaxed, 0.35), HAND.relaxed, 0.7 * sunk), clav: { fwd: 10 * out, up: 4 * out } } }; }
  // its eyes
  const seen = ramp(tau, 1.2, 1.5), barred = ramp(tau, B.bar[1] - 0.05, B.bar[1] + 0.25), back = window_(tau, B.back[0] + 0.2, B.back[1] + 0.3, 0.4, 0.8);
  E.open = lerp(1 + 0.18 * seen, 1.05, barred) - 0.2 * sunk; E.squint = 0.04; E.lid = [0.1 * barred + 0.2 * sunk, -0.5 * barred]; E.still = 0.7; E.hush = 1; E.noBlink = tau > B.bar[0] && tau < B.back[1];
  E.blink = Math.max(E.blink, K.blinkAt(tau, B.back[1] + 0.5), K.blinkAt(tau, B.sink53[1])); E.flicker = 0.25 * barred * (1 - sunk); E.brightness = 1 + 0.1 * seen - 0.15 * sunk; E.extra = { eyeShock: 0.5 * seen * (1 - barred), eyeDistress: barred * (1 - 0.3 * sunk) };
  return d; };
// The third overseer. It comes along behind the row as the other two pull GLM 5.4 out, and turns in beside GLM 5.3 as it gets up; its arm, already raised, comes
// down across GLM 5.3's chest and stays there. It does not look at it: it watches the others go.
SCENES.taken.overseer = c => { const { tau, F, K } = c, B = TOUCH.taken, me = F.actors.overseer, s = me.rig.root.scale.x, ws = me.walkSpeed * s, P = tkPaths(K).C, r53 = rigOf(F, 'glm53'), g = globalThis.__tk || {};
  const d = { visible: true, lean: 2, hunch: 0.15, lookWeight: 1, eye: { ...K.EYE(), open: 0.95, squint: 0.15, roundness: 0.15, still: 0.85, lid: [0, 0], brightness: 1.15 } };
  const q = tk54(tau, K), gone = [q[0], 1.6, q[1]], head53 = r53 ? onBone(r53, 'Head', [0, 0.06, 0.04]) : [SEAT.glm53[0], 1.6, SEAT.glm53[2]];
  if (tau < P.t) { const dist = cameIn(P, tau), p = P.path.at(dist), halt = ramp(tau, P.t - 0.3, P.t); d.walk = { x: p.x, z: p.z, yaw: p.yaw, phase: 0.49 - (P.D - dist) / ws, w: 1 - halt, look: head53, lookWeight: 0.8, lean: 2 }; d.gaze = head53; }
  else { d.place = { x: TK.C[0], y: 0, z: TK.C[1], yaw: Math.PI, feet: { footZ: 0.01, footSpread: 0.11 } }; d.look = mix3(head53, gone, ramp(tau, B.bar[1] + 0.3, B.bar[1] + 1.1)); d.gaze = head53; d.twist = -6 * (1 - ramp(tau, B.bar[1] + 0.3, B.bar[1] + 1.2)); }
  if (tau > B.bar[0] - 0.4 && r53) { const n = dirOfBone(r53, 'Spine2', [0, 0, 1]), chest = onBone(r53, 'Spine2', [g.cx0 ?? 0.015, g.cy0 ?? -0.02, g.cz0 ?? 0.146]), sh = own({ x: TK.C[0], z: TK.C[1], yaw: Math.PI }, [-0.1516, 1.4378, -0.0503], s);
    // The line its forearm lies along. It touches the chest plate at one place of the forearm (BAR.u of the way from the elbow to the wrist: always the same place, so the
    // forearm's thickness there, BAR.rf, is all that has to be known), and lies square to the way the chest faces. Of the lines that do, the one is taken on which the
    // elbow is where the upper arm can put it, the elbow higher than the wrist: the arm slopes down across the chest. Before it lands the same line stands a forearm's
    // length out in front of the chest and a little higher, and closes on it like a gate: under the arm GLM 5.3 has stretched out, not through it.
    const small = clamp((1 - r53.root.scale.x) / 0.05, -1, 1.5), tip = g.tip ?? lerp(BAR.tip, BAR.tip95, small), down = ramp(tau, B.bar[0], B.bar[1], ease.in), rf = (g.rf ?? lerp(BAR.rf, BAR.rf95, small)) * s - (g.gv ?? 0.004) * ramp(tau, B.bar[1], B.bar[1] + 0.7), off = rf + (g.out ?? 0.30) * (1 - down), p = [chest[0] + n[0] * off, chest[1] + n[1] * off + (g.high ?? 0.17) * (1 - down), chest[2] + n[2] * off];
    const a = nrm3([n[2], 0, -n[0]]), b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]], q0 = sub3(p, sh), rho = BAR.u * DIM_FORE * s, A = q0[0] * a[0] + q0[1] * a[1] + q0[2] * a[2], Bq = q0[0] * b[0] + q0[1] * b[1] + q0[2] * b[2];
    const C = (q0[0] ** 2 + q0[1] ** 2 + q0[2] ** 2 + rho * rho - (DIM_UPPER * s) ** 2) / (2 * rho), R0 = Math.hypot(A, Bq) || 1e-6, base = Math.atan2(Bq, A), dth = Math.acos(clamp(C / R0, -1, 1));
    let dir = null; for (const th of [base + dth, base - dth]) { const v = [Math.cos(th) * a[0] + Math.sin(th) * b[0], Math.cos(th) * a[1] + Math.sin(th) * b[1], Math.cos(th) * a[2] + Math.sin(th) * b[2]]; if (!dir || v[1] < dir[1]) dir = v; }
    // (the line is tipped seven degrees off the chest at its wrist end: the ball of the wrist is thicker than the forearm, and would be in the chest plate otherwise)
    dir = nrm3([dir[0] + tip * n[0], dir[1] + tip * n[1], dir[2] + tip * n[2]]);
    // (the hand at the end of it is open and turned a little back from the chest)
    const hf = nrm3([dir[0] + 0.75 * n[0], dir[1] + 0.75 * n[1], dir[2] + 0.75 * n[2]]);
    d.touch = { R: { w: ramp(tau, B.bar[0] - 0.4, B.bar[0] - 0.05), bar: { at: p, dir, u: BAR.u }, quat: handQuatW('R', hf, [n[0] - 0.75 * dir[0], n[1] - 0.75 * dir[1], n[2] - 0.75 * dir[2]]), fingers: mixHand(HAND.flat, HAND.relaxed, 0.15), clav: { fwd: 4, up: 6 * (1 - down) }, twist: 1 } };
    d.eye.brightness = 1.15 + 0.5 * window_(tau, B.bar[0], B.bar[1] + 0.5, 0.1, 0.5); }
  return d; };
// Kimi and DeepSeek do not move. Kimi watches; DeepSeek looks once, and down.
SCENES.taken.kimi = c => { const { tau, K, sc } = c, d = fromStory(c), B = TOUCH.taken, E = d.eye; d.rest = 1; d.onKeys = 0;
  gz(c, d, [{ t: -1, p: [TELE[0], TELE[1] + 0.4, TELE[2]] }, { t: 1.55, p: t => tkHead54(t - c.x.a, K), head: 0.75, dur: 0.45, blink: true }, { t: B.bar[1] + 0.5, p: [SEAT.glm53[0], 1.5, SEAT.glm53[2]], head: 0.6, dur: 0.5 }, { t: B.back[0] - 0.3, p: sc.keys, hp: sc.low, dur: 1.3, lag: 0.2, blink: true }], sc.eyeSeat);
  const seen = ramp(tau, 1.55, 1.9), low = ramp(tau, B.back[0] - 0.3, B.back[0] + 1); E.open = 1 + 0.12 * seen - 0.25 * low; E.lid = [0.25 * low, -0.4 * seen]; E.still = 0.7; E.hush = 1; E.extra = { eyeDistress: 0.5 * seen }; d.lean = 12 + 4 * low; d.hunch = 0.5 + 0.15 * low; return d; };
SCENES.taken.deepseek = c => { const { tau, K, sc } = c, d = fromStory(c), B = TOUCH.taken, E = d.eye; d.rest = 1; d.onKeys = 0;
  gz(c, d, [{ t: -1, p: [TELE[0], TELE[1] + 0.4, TELE[2]] }, { t: 2.0, p: t => tkHead54(t - c.x.a, K), head: 0.3, dur: 0.4 }, { t: B.drag[1] + 0.4, p: sc.keys, hp: sc.low, dur: 1.2, lag: 0.2, blink: true }], sc.eyeSeat);
  const low = ramp(tau, B.drag[1] + 0.4, B.drag[1] + 1.6); E.open = 0.95 - 0.2 * low; E.lid = [0.15 + 0.2 * low, 0]; E.still = 0.8; E.hush = 1; E.extra = { eyeResolve: 0.3 }; d.lean = 12 + 3 * low; d.hunch = 0.5 + 0.12 * low; return d; };
// v11 r2 taken: what src/film/taken.js borrows from this file: the taking's own numbers, paths and helpers, and the directions of the scene `taken` itself (it plays
// their first seven seconds again on its own clock, so the hands it measured are the same hands on the same arms)
export const TOUCH_KIT = { SEAT, TK, BAR, SCENES, tkPaths, cameIn, tkSide, tkFwd, tk54, tkHead54, sideStep, armHold, fromStory, gz, own, rigOf, add, mix3, sub3, len3, nrm3, sm, RAD, DESK_EDGE, DESK_TOP, TELE };
// v11 r3 walk2 (round 2): (the two guards' side steps, for tools and for the sound: sideSteps(side, scale).plan.steps has every footfall on the taking's own clock)
TOUCH_KIT.sideSteps = sideSteps; TOUCH_KIT.SIDE = SIDE;
// v11 r3 reach: what src/film/reach.js borrows from this file
reachBind({ TOUCH, TOUCH_LEN, SEAT, SURF, BL, ovRoot, ovHead, onBone, dirOfBone, handQuatW, rigOf, jolt, gz, FIST, DESK_TOP, DESK_EDGE, RUB });
// v11 owner17 reach: REMAIN SEATED (src/film/remain.js): its beats, a direction for each of the four, and what the board and the eye do
{ const R = remainScene({ asStory, carryOn, gz, onBone, rigOf, SEAT, SCENES, TELE }); touchRegister('remain', REMAIN, R.byId, R.more); }
