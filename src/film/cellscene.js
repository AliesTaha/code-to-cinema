// cellscene.js: the scene in the holding cell (src/world/cell.js), 27.5 s (660 frames), five shots. Times here are seconds after the scene's start.
// v11 r2 oner: the scene as the owner's sixth block of notes asks for it ("a fly ... lands on GLM 54's head, wakes him up as he swats it away"; "it's not even a
// monitor"; "he walks out way too fast ... it has to be cinematic"). What happens:
//   0 .. 4.3     the last leg of the opening flight (src/film/oner.js flyCell): the lens comes in through the door's port, goes down the cell and round by the window,
//                and comes down on the helmet of the candidate, which sits switched off on its bench. The fly leaves the lens and lands (CELL_CLOCK.land).
//   4.3 .. 6     the fly walks on the crown in darts, cleans its forelegs.
//   6 .. 8.6     it wakes: one eye strikes, the other; the lids lift, the head comes up; the fly walks on to the brow; its eyes go up to it.
//   8.6          THE SWAT: its left hand comes up off its thigh and down flat on the crown; the fly has gone a twelfth of a second before.
//   9 .. 11      the hand comes down before its face, palm up: it looks at it (nothing there), lets it sink.
//   11 .. 13.2   it looks round: up at the light, round at the door and the red lamp over it, back.
//   13.6         the wall screen strikes (a tone; the loudspeaker's line belongs here): its head goes to it; the call is written, and marked at 15.5.
//   16.96        the lamp over the door goes green; latch 17.76; the door slides 18.0 to 19.8; it watches it go.
//   19.6 .. 22.2 it rises, slowly: the hands to the knees, the weight forward over the feet, a breath, up.
//   22.1 .. 23.7 it turns to the door on the spot; from 23.8 it walks out, at an easy pace, the lens going with it; the scene ends with it in the doorway.
//   cell_fly 0 to 5.5 (frames 0 to 131), cell_face 5.5 to 11.5 (132 to 275), cell_wide 11.5 to 15 (276 to 359), cell_screen 15 to 16.75 (360 to 401), cell_rise 16.75 to 27.5 (402 to 659).
//
//   import { bindCellScene, CELL_ACT, CELL_CUTS } from '/src/film/cellscene.js';
//   const cs = bindCellScene(actor, cell, T0);      // actor = the film's Actor for the protagonist (rig + look); cell = createCell(...); T0 = film time of the scene's start
//   cs.shots                                        // five entries in the form of src/film/shots.js (name, a, b, spp, place: 'cell', cam(t)); cameras are in WORLD space
//   cs.pose(t)                                      // every sub-frame INSTEAD of actor.update(): root, body, hands, head, LED eyes for film time t; and the fly
//   cs.look(t, shotName)                            // once per frame: the cell's light levels for that shot (cell.params) -> { exposure (EV on top of the film's), grade }
//   cs.track(t) -> { head, eyes, chest, hips, root }   world points of the candidate at film time t, read from a table made at bind time (cameras and
//                                                   the reflection capture use it, so nothing depends on what pose the rig happens to be in)
//   cs.steps -> [{ t, foot }]                       when each foot lands (for sound); cs.cues -> the scene's other sound moments
//   cs.fly, cs.landing, cs.contacts(t)              the fly (src/char/fly.js); where it lands; the swatting hand against the helmet, measured on the meshes (mm)
// cellDirection(tau, cell, walkSpeed) is the direction itself (plain numbers and world points); poseCell(actor, tau, cell, dir) turns it into a pose.
import * as THREE from 'three';
import { standingPose, lerpPose, HAND, mixHand, hipsAboveSeat } from '/assets/characters/pose.js';
import { clamp, lerp, ramp, ease, fbm1 } from '/src/film/util.js';
import { CELL, CELL_CLOCK, CELL_CALL } from '../world/cell.js';
import { ONER, CELL_FLY, flyCell, flightPath } from './oner.js';
// v11 openingfix: the turn to the door and the walk out are a plan of footfalls (src/film/cellwalk.js)
import { planExit, poseExit, exitTime, EXIT } from './cellwalk.js';
import { createFly } from '../char/fly.js';
// v11 r3 open2:
import { flyCellWindow } from '../open2/flight.js';
// v11 r3 open2 fly: (the cell's first shot as the `fly` system re-made it: the architect's first path with a fly's clock: it darts, hangs where his name is read, darts. src/open2/fly/dyn.js)
import { flyCell as flyCellFly } from '../open2/fly/dyn.js';
import { partPoints, partTris, gap, rayHit, toBone, fromBone } from './bodymesh.js';
// v11 director (30 Nov 09:31), TAKEN FROM THE PIECE `jawcell` AHEAD OF ITS MERGE (its README, section 0; its module src/film/meshgap.js, unchanged): the gap between two
//   parts, the same answer as bodymesh's to the bit, from a tree of boxes. At 3840x2160 bindCellScene's fits took the plain loop minutes and the film's page was not
//   built in the farm's 240 s: no 4K render of the film was possible. When jawcell is merged its own two lines take the place of these two.
import { gap as gapTree } from './meshgap.js';
// v11 owner18 open3: (NO FLY: src/open2/nofly.js; the way in to the corner: src/open2/cellin.js)
import { NOFLY, CELL_IN, WAKE_LATE } from '../open2/nofly.js';
// v11 owner21 intro2:
import { INTRO } from '../open2/nofly.js';
import { flyIn } from '../open2/cellin.js';
import { INTROB_ON as HE_ON } from '../open2/introb/cut.js';      // v11 holoentry
import { windowMaterial as heWindow } from '../open2/holo/act/window.js';      // v11 holoentry
// v11 jaw10 jawcell4: (the lead that holds him to the wall until he is called: src/film/celltether.js; the door's own clock, for the light of the way out)
import { createTether, TETHER } from './celltether.js';
import { cellState } from '../world/cell.js';
import { NOTUBE } from '../world/cellmode.js';

const DEG = Math.PI / 180, V = () => new THREE.Vector3(), _v = V(), _w = V(), _q = new THREE.Quaternion();
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Where the five shots change: whole frames at 24 a second (src/film/shots.js CELL_CUT repeats `list`; film.js checks that it does). */
const FRAME = n => n / 24;
export const CELL_CUTS = { face: FRAME(ONER.cellIn), wide: FRAME(276), screen: FRAME(360), rise: FRAME(414), end: CELL_CLOCK.dur };      // v11 openingfix: rise 402 -> 414 (the wall screen is read for 2.25 s)
CELL_CUTS.list = [CELL_CUTS.face, CELL_CUTS.wide, CELL_CUTS.screen, CELL_CUTS.rise];
// v11 owner18 open3: (W0: its waking is WAKE_LATE seconds later on the cell's clock when there is no fly: it wakes as the lens comes round on it. It was: W0 = C0.wake)
const HE_K = (() => { let o = {}; try { o = JSON.parse(new URLSearchParams(location.search).get('k') || '{}').holoentry || {}; } catch (e) {} return { level: o.level ?? 1 }; })();      // v11 holoentry: ?k={"holoentry":{"level":1}} = the card's level in the cell scene
const C0 = CELL_CLOCK, W0 = C0.wake + (NOFLY ? WAKE_LATE : 0);
/** The waking (seconds into the scene): each eye as it strikes (its left first: the one nearer the lens), the lids, the head. (The sound's cue sheet reads `head`.) */
export const CELL_WAKE = { on: true, eye1: W0, eye2: W0 + 0.55, lids: [W0 + 0.85, W0 + 1.4], head: [W0 + 0.95, W0 + 1.7] };
/** The swat. feel: its eyes go up to what is walking on its brow. up: the hand leaves the thigh. hit: it is flat on the crown. off: it comes away. show: the hand
 *  comes down before its face and turns palm up (from, to). look: its eyes are on the palm. down: it lets the hand sink to its thigh again (from, to). */
export const SWAT = { feel: W0 + 2.42, up: W0 + 2.62, hit: W0 + 3.08, off: W0 + 3.4, show: [W0 + 3.42, W0 + 4.04], look: W0 + 3.8, down: [W0 + 4.72, W0 + 5.3] };
/** Before that the fly leaves the crown (off), goes round before its face, and settles on its brow (on): its eyes go after it. */
export const LOOP = { off: W0 + 1.14, on: W0 + 2.38 };
/** It looks round the cell: up at the light, at the door, at the lamp over it, and back to the front. */
// v11 owner18 open3: (ROUND stays where it was on the cell's clock: C0.wake, not W0)
const ROUND = { door: C0.wake + 5.78, lamp: C0.wake + 6.45, back: C0.wake + 6.98 };
/** How far it has walked from where it stood when the scene ends, and how fast it walks (metres, m/s): the corridor scene (src/film/blockscene.js) picks it up in its
 *  doorway 3.30 m from where it stood, so the walk is timed back from the scene's end. The clip's own pace is 1.57 m/s: this is two thirds of it. */
const WALK_END = 3.30, WALK_V = EXIT.step / EXIT.period;
// v11 openingfix: THE RISE in four parts, seconds after its hands first move (CELL_ACT.rise[0]). knee: its hands are on its knees. load: its weight is over its feet (the
// trunk pitched forward, the head sunk, the hips still on the bench). up: its legs are straight: the hips leave the bench and travel on ONE gentle ease (30 frames).
// trunk: from when to when the back straightens: it begins a third of a second after the hips have left the bench and ends a quarter of a second after the legs are
// straight (hips first, chest after, head last). settle: its knees have given a little and taken it back. (It was: an ease feeding a smoothstep, which packed the
// whole travel into 6 to 8 frames: "the getting-up is a pop".) T_WALK: when its first foot leaves the floor, timed back from the scene's end by the walk's own plan.
const RISE = { knee: 0.8, lead: 1.0, load: 1.6, up: 2.85, trunk: [1.95, 3.1], settle: 3.5 }, T_WALK = C0.dur - exitTime(WALK_END);
const riseOf = tau => { const x = tau - (C0.lamp0 + 2.6), u = clamp((x - RISE.load) / (RISE.up - RISE.load));
  return { x, knee: sm(x / RISE.knee), lead: sm(x / RISE.lead), load: sm((x - 0.7) / (RISE.load - 0.7)), up: u * u * (3 - 2 * u), trunk: sm((x - RISE.trunk[0]) / (RISE.trunk[1] - RISE.trunk[0])), settle: clamp((x - RISE.trunk[1]) / (RISE.settle - RISE.trunk[1])) }; };
/** The acting beats from the call on. lookScreen: its eyes go to the wall screen as it strikes. toLamp: the lamp has gone green. watch: the door is sliding: it watches.
 *  rise: from the first move of its hands to standing. pivot: it turns to the door on the spot. walk: it sets off. */
export const CELL_ACT = { wake: W0, lookScreen: NOTUBE ? C0.lamp - 0.55 : C0.screen + 0.2, toLamp: NOTUBE ? C0.lamp + 0.3 : C0.lamp + 0.2 /* v11 jaw10 jawcell7: the lamp has turned before the cut to cell_rise in both states (CELL_CLOCK.lamp) */ /* v11 jaw10 jawcell4: with no wall screen (NOTUBE) what he notices is the lamp turning: the same beat, at the lamp */, watch: C0.door[0] + 0.25, rise: [C0.lamp0 + 2.6, C0.lamp0 + 2.6 + RISE.trunk[1]], pivot: [T_WALK - 2.7, T_WALK - 1.48], back: [T_WALK - 1.62, T_WALK - 0.42],
  walk: T_WALK, walkFade: EXIT.fade, walkV: WALK_V };
/** v11 openingfix: the plan of the turn and the walk, in the cell's own metres (one for the module: the cell is always the same room). */
let EXIT_PLAN = null;
const exitPlan = () => EXIT_PLAN || (EXIT_PLAN = planExit({ stand: [CELL.stand[0], CELL.stand[2]], yaw0: CELL.yawSeat, heading: Math.atan2(CELL.door.x - CELL.stand[0], CELL.hl - CELL.stand[2]), tPivot: CELL_ACT.pivot[0], tWalk: CELL_ACT.walk }));
export const CELL_NARRATION = null;      // (v10 offered a narrator's line here; the film has no captions)
/** The fly on its helmet, in the Head bone's own frame: x towards its left, z the way it faces (metres from the bone; the height is read off the helmet at bind
 *  time). It lands at P[0] and goes on in darts: [from, to, index of the point it runs to]; between darts it stands, and twice it cleans its forelegs. */
export const FLY = { P: [[0.014, -0.012], [0.024, 0.012], [0.004, 0.03], [0.012, 0.052], [0.004, 0.092]], land: C0.land,
  darts: [[C0.land + 0.3, C0.land + 0.62, 1], [C0.land + 0.98, C0.land + 1.22, 2], [W0 + 0.62, W0 + 0.96, 3]], groom: [[C0.land + 0.64, C0.land + 0.95], [C0.land + 1.3, W0 + 0.5], [W0 + 1.05, LOOP.off - 0.12]],
  leave: CELL_FLY.leave, loop: [LOOP.off, LOOP.on], off: SWAT.hit - 0.085, gone: SWAT.hit + 0.5 };
/** The loop before its face, found when the scene is bound: where the fly leaves the crown and where it comes down on the brow (world metres, at those two instants), and the
 *  point it goes round. Until then (and for anything that asks before the scene is bound) the eyes follow a point before the face. */
const FLYLOOP = { a: null, b: null, c: null, nb: null };
/** v11 openingfix: the fly's way down to the helmet. up0: metres over the lens it leaves from; past, over: how far beyond the place it lands (as the lens sees it) and how
 *  high over it the fly turns; um: the share of its flight after which it has turned. */
const FLY_IN = { up0: 0.075, past: 0.14, over: 0.095, um: 0.5 }, FLY_NEAR = 0.34, FLY_OUT = [0.20, -0.05, 0.30];
/** Where the fly is on its loop at tau (world), or null outside it: up off the crown to a place a hand's length before the helmet, where it hangs in the air and
 *  wavers (slow enough to be seen: a fly that crosses the frame in a twenty-fourth of a second is a smear), then down on the brow. */
export function flyLoopAt(tau) { const L = FLYLOOP, [t0, t1] = FLY.loop; if (!L.a || tau < t0 || tau > t1) return null;
  // v11 openingfix: (it hung 0.27 m before the helmet: 10 to 12 px long where the acting is, "a speck". Now it comes right out to the lens, across the lit visor, and hangs a
  //  third of a metre before the glass: dark against the blue of the eyes, three times the size, soft; and goes back to the brow. The ways there and back are longer: 0.36 s.)
  const tA = t0 + 0.36, tB = t1 - 0.36, h = t => [L.c[0] + 0.007 * Math.sin(10.7 * t), L.c[1] + 0.005 * Math.sin(14.5 * t + 1), L.c[2] + 0.006 * Math.cos(8.2 * t)];
  if (tau < tA) { const u = (tau - t0) / (tA - t0), e = 1 - (1 - u) * (1 - u), p = mix3(L.a, h(tau), e); p[1] += 0.04 * Math.sin(Math.PI * u) * (1 - u); return p; }
  if (tau < tB) return h(tau);
  const u = (tau - tB) / (t1 - tB), e = u * u * (3 - 2 * u), p = mix3(h(tau), L.b, e); p[1] += 0.025 * Math.sin(Math.PI * u); return p; }

// ---- gaze: the same model as src/film/direction.js (eyes jump, the head follows a few frames later on a damped spring) ------------------------
const key = (t, keys) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const a = keys[i - 1], b = keys[i]; return lerp(a[1], b[1], (ease[b[2]] || ease.inOut)((t - a[0]) / Math.max(1e-6, b[0] - a[0]))); } return keys[keys.length - 1][1]; };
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

// ---- direction: what the candidate is doing at tau --------------------------------------------------------------------------------------------
/** Distance walked tau seconds after setting off: the clip fades in over `fade` s and the ground covered follows the fade, so the feet do not slide. */
const walked = (tau, v, fade) => (tau <= 0 ? 0 : v * (tau < fade ? tau * tau / (2 * fade) : tau - fade / 2));      // (a camera's own travel)
// v11 owner21 intro2: HIS ACTING IN THE INTRODUCTION (src/film/introclip.js; the beats are src/open2/nofly.js INTRO, whole frames of the insert). The owner: "we're going
// to have him turn on the TV ... so it looks like he is watching the video"; "he should also be the one who turns on the TV screen and perhaps even turns it off".
// The insert stands at ONE instant of the cell's clock (frame INTRO.at: his head is up, he is at rest). setIntroAct(x) says how many seconds of the insert have
// gone (null: not in it, and then nothing below is used and the scene is what it was, to the bit). What he does, on top of that instant's pose:
//   0.12 s      his eyes, then his head, go to the wall screen on his left; his trunk turns a little that way and comes up
//   0.3 s ..    his LEFT hand leaves his thigh and is held out to the screen, forefinger out; at INTRO.strike the finger taps the air: the screen strikes on
//   .. + 1.2 s  the hand goes back to the thigh; he WATCHES (blinks; at "GLM 5.4", his own name, he comes forward a little and his eyes open)
//   INTRO.off   the hand is out again as the last word is said; it taps: the picture goes to static; the hand sinks, and he turns back to the front
// and at the insert's last frame he is in the pose of frame INTRO.at again, exactly (the cell scene goes on from there).
let INTRO_X = null;
export function setIntroAct(x) { INTRO_X = (x === null || x === undefined) ? null : x; }
const introBeats = () => ({ ON: INTRO.strike / 24, OFF: INTRO.off / 24, END: INTRO.frames / 24, MID: (INTRO.pushB + INTRO.pullA) / 48 });
/** the small life of his body runs on through the insert; while the clip is the whole frame (nobody sees him) its clock is put back, so that it arrives at the insert's end where it began */
const introLife = x => { const B = introBeats(); return x < B.MID ? x : x - B.END; };
const tapAt = q => (q <= -0.11 || q >= 0.2 ? 0 : q < 0 ? sm((q + 0.11) / 0.11) : 1 - sm(q / 0.2));
function introAct(d, E, x, origin, term) {
  const B = introBeats(), base = { look: d.look, gaze: d.gaze };
  const g = gaze([{ t: -9, p: base.gaze, hp: base.look }, { t: 0.12, p: term, dur: 0.6, lag: 0.1, head: 0.92, blink: true }, { t: B.OFF + 0.14, p: base.gaze, hp: base.look, dur: 0.62, lag: 0.08, blink: true }], x, origin);
  const home = sm((x - (B.END - 0.3)) / 0.3); d.look = mix3(g.head, base.look, home); d.gaze = mix3(g.eye, base.gaze, home);
  const w = sm((x - 0.12) / 0.9) * (1 - sm((x - (B.OFF + 0.12)) / 0.85)), name = sm((x - B.ON - 2.75) / 0.5) * (1 - sm((x - B.ON - 6.0) / 2.5));
  d.lean += -5.5 * w + 2.6 * name * w; d.hunch += -0.2 * w; d.twist += 12 * w; d.headRoll += 3 * w - 2 * name * w;
  E.open = lerp(E.open, 1.1 + 0.12 * name, w); E.lid = [lerp(E.lid[0], 0.02, w), lerp(E.lid[1], 0.03, w)]; E.brightness = lerp(E.brightness, 1.08, w); E.roundness = lerp(E.roundness, 1.0, w); E.still = lerp(E.still, 0.7, w);
  // (it blinks as it watches: about every four seconds, never on a beat)
  { const n = Math.round((x - 2.6) / 3.9), tb = 2.6 + 3.9 * n + 0.9 * Math.sin(n * 12.9898 + 1.3); if (n >= 0 && tb < B.OFF - 1.2) E.blink = Math.max(E.blink, blinkAt(x, tb)); }
  E.blink = Math.max(E.blink, g.blink * (1 - home));
  const uOn = sm((x - 0.3) / (B.ON - 0.42)) * (1 - sm((x - (B.ON + 0.32)) / 0.9)), uOff = sm((x - (B.OFF - 0.82)) / 0.7) * (1 - sm((x - (B.OFF + 0.24)) / 0.74));
  const u = Math.max(uOn, uOff), tap = Math.max(tapAt(x - B.ON), tapAt(x - B.OFF));
  // v11 jaw10 jawcell7: (fault 33: 28 frames with not one pixel of him changed while he watches: he BREATHES (the trunk, 3.6 s) and his head is never quite still; nothing of it is left at the insert's two ends)
  { const live = sm(x / 0.8) * (1 - sm((x - (B.END - 1.0)) / 0.8)); d.lean += 1.1 * Math.sin(2 * Math.PI * x / 3.6) * live; d.hunch += 0.035 * Math.sin(2 * Math.PI * x / 3.6 + 0.6) * live; d.headRoll += (1.6 * Math.sin(x * 0.83 + 1) + 0.8 * Math.sin(x * 2.1)) * live; d.twist += 1.4 * Math.sin(x * 0.47) * live; d.side = (d.side || 0) + 0.9 * Math.sin(x * 0.61 + 2) * live; }
  if (u > 0) d.point = { u, tap, at: term, x };      // v11 jaw10 jawcell6: (x: the insert's seconds, for the held arm's drift)
}
export function cellDirection(tau, cell, v = CELL_ACT.walkV, seed = 3) {
  // v11 owner18 open3: (sw: the keys of the fly and the swat, which are left out when there is no fly; nf: the keys that hold a level in their place)
  const sw = (...q) => (NOFLY ? [] : q), nf = (...q) => (NOFLY ? q : []), WUP = CELL_WAKE.lids[1] + 0.2;
  const A = CELL_ACT, W = CELL_WAKE, S = SWAT, an = cell.anchors, seat = an.seat, stand = an.stand, door = an.door, scr = an.screen(), term = [scr.center.x, scr.center.y, scr.center.z];
  const heading = Math.atan2(door[0] - stand[0], door[2] - stand[2]), fx = Math.sin(an.yawSeat), fz = Math.cos(an.yawSeat);      // it sits facing (fx, fz); it walks along `heading`
  // v11 openingfix: (from the instant it stands, where it is and which way it faces are the plan's: the turn and the walk)
  const RS = riseOf(tau), rise = RS.knee, up = RS.up, PL = exitPlan(), out = tau >= A.rise[1], Rg = out ? PL.root(tau) : null, O = cell.origin, walking = out;
  const root = out ? [Rg.x + O[0], stand[1], Rg.z + O[2]] : stand.slice(), yaw = out ? Rg.yaw : an.yawSeat;
  // what it looks at. at(f, y, l): a point f metres before where it will stand, y up, l to its left
  const at = (f, y, l = 0) => [stand[0] + fx * f + fz * l, y, stand[2] + fz * f - fx * l];
  const floorFar = at(1.75, 0.1, -0.1), floorNear = at(0.72, 0.02, -0.06), front = at(1.9, 1.02, 0);
  const doorP = [door[0] + 0.04, 1.5, door[2]], lampP = [an.lamp[0], an.lamp[1], an.lamp[2] - 0.08], outP = [door[0], 1.52, door[2] + 5.5], light = [an.window[0] + 0.15, an.window[1] - 0.25, an.window[2] + 0.5];
  const handP = [REACH_AT[0] + cell.origin[0], REACH_AT[1] + cell.origin[1], REACH_AT[2] + cell.origin[2]];      // v11 jaw10 jawcell6:
  const boltP = [door[0] - 0.42, 1.3, door[2] + 0.3];      // v11 jaw10 jawcell4: (the lock: the bolts on the leaf's edge)
  const eyeSeat = [seat[0] + fx * 0.36, 1.19, seat[2] + fz * 0.36], eyeStand = [stand[0], 1.69, stand[2]], origin = walking ? [root[0], lerp(1.69, 1.67, PL.w(tau)), root[2]] : mix3(eyeSeat, eyeStand, up);
  const floorDown = at(0.9, 0.1, 0.4), floorDownH = at(OFF.headAt, OFF.headUp, OFF.headLeft);      // v11 jaw10 jawcell7: (his eyes with his head; it was at(0.5, 0.02, -0.03) and at(OFF.headAt, 0.05, -0.06))
  const brow = at(0.62, 2.25, 0.05), palm = at(0.22, 1.0, 0.115), palmH = at(0.5, 0.72, 0.06);
  // v11 jaw10 jawcell4: (THE RELEASE: the lead lets go of his back: his eyes, then his head, go over his right shoulder to where it fell; and back to what he was looking at)
  const TREL = TETHER.on ? [{ t: TETHER.release + 0.12, p: at(-0.4, 0.5, -0.5), hp: at(-0.05, 0.75, -0.6), head: 0.16 /* v11 jaw10 jawcell7b: 0.16 (0.5) and 0.08 (0.22): at 0.5 the lens saw the back of his helmet for 1.5 s: his EYES go over his shoulder and to the lock, his head a little */, dur: 0.4, lag: 0.05, eyeDur: 0.1, blink: true },
    { t: TETHER.release + 0.62, p: boltP, hp: boltP, head: 0.08, dur: 0.5, lag: 0.1, blink: true }] : [];
  const G = [{ t: -9, p: floorDown, hp: floorDownH },                                                         // switched off: its head hangs
    { t: W.head[0], p: floorNear, hp: floorFar, dur: W.head[1] - W.head[0], lag: 0.06, eyeDur: 0.5 },         // the head comes up
    // v11 owner18 open3: (the six keys of the fly and the swat are in sw(): with no fly its head comes up and it looks at the door)
    ...sw(
    { t: LOOP.off + 0.1, p: tt => flyLoopAt(Math.min(Math.max(tt, LOOP.off), LOOP.on)) || at(0.75, 1.36, 0.1), hp: at(1.75, 1.0, -0.1), head: 0.12, dur: 0.3, lag: 0.05, eyeDur: 0.1 },      // the fly goes round before its face: its eyes go after it, the head hardly
    { t: S.feel, p: brow, hp: at(1.6, 1.25, 0), head: 0.5, dur: 0.4, lag: 0.1, eyeDur: 0.12 },                // it has come down on its brow: its eyes go up to it, the head tips back a little
    { t: S.hit + 0.16, p: at(1.2, 1.3, 0.1), hp: at(1.6, 0.9, 0), dur: 0.3, lag: 0.02, blink: true },         // the slap: a blink, the head comes down under it
    { t: S.show[0] + 0.26, p: palm, hp: palmH, dur: 0.5, lag: 0.1 },                                          // its hand, coming down before it
    { t: S.look + 0.62, p: at(0.25, 0.985, 0.075), hp: palmH, dur: 0.3, head: 0.3 },                          // nothing in it: the fingers
    { t: S.down[0] - 0.08, p: front, dur: 0.55, lag: 0.08, blink: true },                                     // it lets the hand go, and looks up
    ),
    // v11 jaw10 jawcell6: (with no wall screen: his hand goes out into the light and he watches it, palm down, then into the palm; a shadow passes over it and his eyes go up to the window; these three keys take the place of the look round at the door)
    ...(NOTUBE ? [{ t: WAIT.reach[0] + 0.1, p: handP, hp: handP, head: 0.62, dur: 0.6, lag: 0.08, blink: true }, { t: WAIT.turn[0] + 0.08, p: [handP[0], handP[1] + 0.03, handP[2]], hp: handP, head: 0.72, dur: 0.4, lag: 0.1 },
      { t: WAIT.pass[0] + 0.2, p: light, hp: [light[0], light[1] - 0.9, light[2] + 0.6], head: 0.55, dur: 0.5, lag: 0.07, eyeDur: 0.1, blink: true },
      { t: WAIT.end + 0.05, p: floorNear, hp: floorFar, dur: 0.8, lag: 0.15, blink: true }] : [
    { t: ROUND.door, p: doorP, head: 0.85, dur: 0.85, lag: 0.13, blink: true },                               // the door (the wide set-up stands at the door end: it looks towards the lens)
    { t: ROUND.lamp, p: lampP, hp: doorP, head: 0.15, dur: 0.45 },                                            // the red lamp over it
    { t: ROUND.back, p: floorNear, hp: floorFar, dur: 0.9, lag: 0.2, blink: true }]),                         // nothing: back down
    // v11 jaw10 jawcell4: (TREL: the two keys of the release, below; with no wall screen they come before the look at the lamp, and he looks back down, not at a screen)
    // v11 jaw10 jawcell6: (with no screen: his HEAD comes up to the front as his eyes go to the lamp: hp is a point before him at eye height, a little to the lens' side; it was the door at 0.12, and his face stayed down in its own shadow)
    { t: A.lookScreen, p: NOTUBE ? lampP : term, hp: NOTUBE ? at(1.8, 1.22, 0.35) : undefined, dur: NOTUBE ? 0.7 : 0.5, lag: 0.1, head: NOTUBE ? 0.85 : 0.92 },      // v11 jaw10 jawcell5: (0.12, it was 0.3: his eyes go to the lamp, the lens keeps his face)
    // v11 jaw10 jawcell4: (THE RELEASE: the lead lets go of his back: his eyes, then his head, go over his right shoulder to where it fell; and back to the screen that called him)
    // v11 jaw10 jawcell4: (with no wall screen: the lock's bolts are being drawn (cellState.bolt: the upper strikes home a twentieth of a second before this key): his HEAD goes to the door's lock; it was the lamp, mostly with his eyes)
    { t: A.toLamp, p: lampP, hp: NOTUBE ? at(1.8, 1.22, 0.35) : doorP, head: NOTUBE ? 0.6 : 0.3, dur: 0.55, lag: 0.12, blink: true },
    // v11 jaw10 jawcell7: (fault 38: THE UNPLUG IS IN cell_rise NOW, IN BOTH STATES: TREL: the lead lets go of his back: eyes, then head, over his right shoulder; then to the lock, whose bolts are being drawn)
    ...TREL,      // v11 jaw10 jawcell5: (0.2, it was 0.46: at 0.46 the lens saw the side and back of his helmet for two seconds: a small turn of the head, the eyes do the looking)                       // the lamp has gone green: mostly with its eyes (its face stays to the lens)
    { t: A.watch, p: doorP, head: 0.26 /* v11 jaw10 jawcell7b: 0.26 (0.42): his eyes watch the door go, his face stays three-quarters to the lens */, dur: 0.8, lag: 0.12 },                                                // the door slides: it watches it go
    { t: A.rise[0] + 0.05, p: at(1.2, 0.55, 0), hp: at(2.0, 1.05, 0), dur: 0.9, lag: 0.1, blink: true },      // it gathers itself and looks where it will stand
    // v11 openingfix: (it looked at the door WHILE it came up and turned as it rose. Now: its eyes come up with it, level; once it is up it looks at the open door;
    //  it turns; one look back over its left shoulder at the screen that called it, which is where the lens is; and away)
    { t: A.rise[0] + RISE.trunk[0] + 0.25, p: at(2.6, 1.5, 0), hp: at(2.6, 1.46, 0), dur: 0.9, lag: 0.14 },   // coming up: its eyes come up with it
    { t: A.rise[0] + RISE.up + 0.12, p: doorP, dur: 0.8, lag: 0.12, head: 0.9, blink: true },                 // its legs are straight: the open door
    { t: A.pivot[0] + 0.5, p: outP, dur: 0.85, lag: 0.05 },                                                   // turning: out through the doorway
    { t: A.back[0], p: [term[0], term[1] + 0.06, term[2]], dur: 0.95, lag: 0.1, eyeDur: 0.16, blink: true },  // one look back, over its left shoulder (the head takes half a second: no snap)
    { t: A.back[1], p: outP, dur: 0.72, lag: 0.05, blink: true }];                                            // and away
  const g = gaze(G, tau, origin);
  // the body (switched off it does not stir: the small life of the body comes in as it comes up)
  const awake = sm((tau - W.head[0]) / 1.3), k = (t0, v0, e) => [t0, v0, e];
  // v11 owner21 intro2: (tl: the clock of the body's small life. It is tau, as it was, but in the introduction's insert, where tau stands still and the life goes on)
  const tl = INTRO_X === null ? tau : tau + introLife(INTRO_X);
  const life = { lean: (fbm1(tl * 0.23, seed * 7 + 1) * 0.8 + 0.35 * Math.sin(tl * 1.46 + seed)) * awake, twist: fbm1(tl * 0.17, seed * 7 + 2) * 1.2 * awake, side: (1.5 * Math.sin((tl + 1.1) * 2 * Math.PI / 7.3) + 0.5 * fbm1(tl * 0.3, seed * 7 + 4)) * awake };
  const slap = !NOFLY && tau > S.hit ? Math.exp(-(tau - S.hit) / 0.11) * Math.sin(Math.min(1, (tau - S.hit) / 0.05) * Math.PI / 2) : 0;      // what the slap does to the head under it: down, and back
  const d = { tau, visible: true, root, yaw, rise, up, heading, x: RS.x, knee: RS.knee, lead: RS.lead, load: RS.load, trunk: RS.trunk, out: out ? { plan: PL } : null,
    // (the settle: its knees give 9 mm and take it back, its chest rocks back a little and returns; then its weight goes a little over its right leg until it turns)
    sink: 0.009 * Math.sin(Math.PI * RS.settle) ** 2, leanAdd: -1.6 * Math.sin(Math.PI * Math.min(1, RS.settle * 1.25)) ** 2,
    look: g.head, gaze: g.eye, lookWeight: 1,
    lean: key(tau, [k(0, OFF.lean), k(W.head[0], OFF.lean), k(W.head[1], 31), ...sw(k(S.feel, 31), k(S.feel + 0.4, 28.5), k(S.hit, 27), k(S.hit + 0.12, 29.5, 'out'), k(S.show[1], 30), k(S.down[0], 30)), k(ROUND.door + 0.6, 27), k(ROUND.back, 28), k(ROUND.back + 0.5, 31),
      k(A.lookScreen + 0.05, 31), k(A.lookScreen + 0.7, 25, 'out'), k(A.rise[0], 24.5)]) + life.lean,
    hunch: key(tau, [k(0, OFF.hunch), k(W.head[0], OFF.hunch), k(W.head[1], 0.64), ...sw(k(S.feel, 0.64), k(S.up + 0.3, 0.5), k(S.off, 0.52), k(S.show[1], 0.62), k(S.down[0], 0.6)), k(ROUND.door + 0.6, 0.46), k(ROUND.back, 0.5), k(ROUND.back + 0.5, 0.64),
      k(A.lookScreen + 0.05, 0.64), k(A.lookScreen + 0.7, 0.42, 'out')]),
    twist: key(tau, [k(0, OFF.twist), k(W.head[0], OFF.twist), k(W.head[1], 0), ...sw(k(S.up, 0), k(S.hit, 5), k(S.off, 4), k(S.show[1], 3), k(S.down[0], 2)), k(ROUND.door, 0), k(ROUND.door + 0.8, -16), k(ROUND.back, -16), k(ROUND.back + 0.6, 0),
      k(A.lookScreen, 0), k(A.lookScreen + 0.7, NOTUBE ? -7 : 11), k(A.toLamp, NOTUBE ? -7 : 11) /* v11 jaw10 jawcell4: with no screen his trunk turns towards the door, not towards the screen */, k(A.toLamp + 0.6, -5), k(A.rise[0] + 0.3, -3), k(A.rise[0] + 1.2, 0), k(A.pivot[0] - 0.3, 0), k(A.pivot[0] + 0.3, -9), k(A.pivot[1] - 0.15, 0), k(A.back[0] - 0.05, 0), k(A.back[0] + 0.75, 10), k(A.back[1] - 0.1, 10) /* v11 jaw10 jawcell4: it was 25 and 25: with his trunk turned that far to the lens the name on his back went round out of sight ("G...5."): the head does the looking back, the back stays to the lens */, k(A.back[1] + 0.5, 0)]) + life.twist * (1 - up),
    side: life.side * (1 - up) + key(tau, [k(0, 2.4), k(W.head[0], 2.4), k(W.head[1] - 0.1, 0)]),
    headRoll: key(tau, [k(0, 7), k(W.head[0], 7), k(W.head[1] - 0.1, 0), ...sw(k(S.feel, 0), k(S.feel + 0.35, -5), k(S.hit, -4), k(S.hit + 0.25, 0), k(S.look, 0), k(S.look + 0.5, 4), k(S.down[0], 3), k(S.down[0] + 0.5, 0)),
      k(A.lookScreen, 0), k(A.lookScreen + 0.5, 3.5), k(A.toLamp, 3.5), k(A.toLamp + 0.5, 0)]),
    nod: 9 * slap,
    // (shift: it used to put its weight a little on its right leg for a moment once it was up. Since the turn was brought forward there is half a second between
    //  standing and the turn's own shift of weight (cellwalk.js), the keys of that moment stood out of order, and the whole body jumped 10 mm at f1043: it is gone.)
    shift: 0,
    fingers: 0.5 + 0.5 * fbm1(tl * 0.5, seed * 7 + 6) * awake, eye: null };      // v11 owner21 intro2: (tl; it was tau)
  const E = d.eye = { open: 1, squint: 0.04, look: [0, 0], roundness: 1, brightness: 1, flicker: 0, lid: [0, 0], blink: 0, still: 0, noBlink: true };      // every blink in this scene is cued
  E.open = key(tau, [k(0, 0.8), ...sw(k(S.feel, 0.8), k(S.feel + 0.15, 1.12, 'out'), k(S.up, 1.05), k(S.hit - 0.06, 0.9), k(S.hit + 0.3, 0.85), k(S.show[1], 1.0), k(S.look + 0.2, 1.1), k(S.down[0], 0.95)), ...nf(k(WUP, 0.8)), k(ROUND.door, 0.95), k(ROUND.door + 0.2, 1.0), k(ROUND.back, 1.0), k(ROUND.back + 0.5, 0.8),
    k(A.lookScreen - 0.02, 0.8), k(A.lookScreen + 0.22, 1.24, 'out'), k(A.lookScreen + 0.95, 1.12), k(A.rise[0], 1.04), k(A.walk, 1.0)]);
  E.lid = [key(tau, [k(0, 0.26), ...sw(k(S.feel, 0.26), k(S.feel + 0.15, 0.04), k(S.up + 0.2, 0.3), k(S.hit, 0.42), k(S.off, 0.3), k(S.show[1], 0.16), k(S.down[0], 0.2)), ...nf(k(WUP, 0.26)), k(ROUND.door, 0.2), k(ROUND.door + 0.22, 0.06), k(ROUND.back, 0.08), k(ROUND.back + 0.5, 0.28),
    k(A.lookScreen - 0.02, 0.28), k(A.lookScreen + 0.18, 0)]), key(tau, [k(0, -0.14), k(A.lookScreen, -0.14), k(A.lookScreen + 0.2, 0.05), k(A.rise[0], 0)])];
  E.brightness = key(tau, [k(0, 0.8), ...sw(k(S.feel, 0.8), k(S.feel + 0.2, 0.95)), ...nf(k(WUP, 0.8), k(ROUND.door + 0.2, 0.95)), k(ROUND.back, 0.95), k(ROUND.back + 0.5, 0.8), k(A.lookScreen, 0.8), k(A.lookScreen + 0.22, 1.16, 'out'), k(A.lookScreen + 1.1, 1.05), k(A.walk, 1.0)]);
  E.roundness = key(tau, [k(0, 0.9), k(A.lookScreen, 0.9), k(A.lookScreen + 0.25, 1.0)]);
  E.squint = key(tau, [k(0, 0.05), ...sw(k(S.up, 0.05), k(S.hit, 0.3), k(S.off + 0.2, 0.12), k(S.down[0], 0.05)), k(A.rise[0], 0.05), k(A.rise[0] + 0.5, 0.1), k(A.walk, 0.06)]);
  E.blink = Math.max(g.blink, blinkAt(tau, W.lids[1] + 0.16), NOFLY ? 0 : blinkAt(tau, S.look + 1.0), blinkAt(tau, A.walk + 1.4));
  E.still = key(tau, [k(0, 1), ...sw(k(S.off, 1), k(S.off + 0.3, 0.2)), ...nf(k(WUP, 1), k(WUP + 0.3, 0.2)), k(A.lookScreen, 0), k(A.lookScreen + 0.2, 0.8), k(A.toLamp, 0.8), k(A.toLamp + 0.4, 0.2)]);
  // the eyes as it wakes: dark; one strikes (a surge, a sag, rows dropping in and out), then the other; thin lines until the lids lift
  const strike = q => (q < 0 ? 0 : key(q, [[0, 0], [0.05, 1.15, 'out'], [0.22, 0.4], [0.72, 1]])), flick = q => (q < 0 ? 0 : key(q, [[0, 0.85], [0.4, 0.42], [0.78, 0]]));
  if (tau < W.lids[1] + 0.2) { const lift = sm((tau - W.lids[0]) / (W.lids[1] - W.lids[0]));
    E.brightness = tau < W.eye1 ? 0 : lerp(0.62, 0.8, lift); E.open = lerp(0.2, 0.8, lift); E.roundness = lerp(0.12, 0.9, lift); E.lid = [lerp(0.62, 0.26, sm((tau - W.lids[0]) / (W.lids[1] + 0.15 - W.lids[0]))), E.lid[1]];
    E.flicker = Math.max(flick(tau - W.eye1), flick(tau - W.eye2)); E.still = 1; }
  // (its left eye narrows as it looks up at the thing on its brow, and again at its empty palm: puzzled, then put out)
  E.extra = { eyeGain: [strike(tau - W.eye1), strike(tau - W.eye2)], eyePuzzle: NOFLY ? 0 : 0.55 * sm((tau - S.feel) / 0.25) * (1 - sm((tau - S.up - 0.2) / 0.25)) + 0.5 * sm((tau - S.look) / 0.3) * (1 - sm((tau - S.down[0] + 0.2) / 0.4)) };
  // the hand that swats (its left): w = how much of the arm is the swat's (0 at rest on the thigh), top = flat on the crown, show = before its face, palm up
  { const rise0 = clamp((tau - S.up) / (S.hit - S.up)), strikeU = rise0 < 0.45 ? 0.32 * sm(rise0 / 0.45) : 0.32 + 0.68 * Math.pow((rise0 - 0.45) / 0.55, 1.7), show = ease.inOut(clamp((tau - S.show[0]) / (S.show[1] - S.show[0]))), down = ease.inOut(clamp((tau - S.down[0]) / (S.down[1] - S.down[0])));
    if (!NOFLY && tau > S.up && tau < S.down[1]) d.swat = { up: tau < S.hit ? strikeU : 1, hit: tau >= S.hit, show, down, k: tau - S.look, press: tau >= S.hit && tau < S.off ? 1 - 0.5 * sm((tau - S.hit) / 0.12) : 0 }; }
  // v11 jaw10 jawcell4: (THE RELEASE: he feels it: a small start of the trunk as the plug springs out, his eyes wide for a moment, his trunk turned a little after his head)
  if (TETHER.on && tau > TETHER.release) { const q = tau - TETHER.release, b = Math.sin(Math.min(1, q / 0.07) * Math.PI / 2) * Math.exp(-q / 0.28), w = sm(q / 0.35) * (1 - sm((q - 0.8) / 0.45));
    d.lean += -3.4 * b; d.hunch += -0.09 * b; d.twist += -5 * w; /* jawcell7b: -5 (-15): his trunk hardly turns from the lens */ E.open += 0.16 * b; E.brightness += 0.1 * b; }
  // v11 jaw10 jawcell6: (the hand in the light, with no wall screen: out from WAIT.reach, turned over in WAIT.turn; it falls back to the thigh as the lead lets go of him)
  if (NOTUBE) { const u = sm((tau - WAIT.reach[0]) / (WAIT.reach[1] - WAIT.reach[0])) * (1 - sm((tau - WAIT.end) / 0.5));      /* v11 jaw10 jawcell7: it sinks by itself at WAIT.end: the unplug is in cell_rise now */
    if (u > 0) d.lean += 5 * u; /* v11 jaw10 jawcell7: he leans to it */ if (u > 0) d.reach = { u, turn: sm((tau - WAIT.turn[0]) / (WAIT.turn[1] - WAIT.turn[0])), at: handP, x: tau - WAIT.reach[0] }; }
  // v11 jaw10 jawcell4: (THE DOOR'S LIGHT ARRIVES ON HIM, with no wall screen: his eyes narrow as its edge comes over him, a blink, and he draws back a little; then they open to it)
  if (NOTUBE) { const q = tau - (C0.door[0] + 0.45), n = sm(q / 0.18) * (1 - sm((q - 0.5) / 0.6)); E.squint += 0.22 * n; E.blink = Math.max(E.blink, blinkAt(tau, C0.door[0] + 0.5)); d.lean += -1.8 * n; }
  // v11 owner21 intro2:
  if (INTRO_X !== null) introAct(d, E, INTRO_X, origin, term);
  return d;
}

// ---- the pose ---------------------------------------------------------------------------------------------------------------------------------
// The bench pose. Thigh and forearm were measured on the mesh (the thigh's top line and half width, the forearm's thickness, by position along
// each). The upper arm hangs from the shoulder towards the nearest place on the top of the thigh; the forearm leaves the elbow along the thigh,
// turned inwards, and is tipped down until it first touches the thigh's surface. So at every instant of the idle sway the forearm rests on the
// leg, never in it and never above it, and nothing in the rule jumps: it is a smooth function of where the trunk and the legs are.
const THIGH_TOP = [0.094, 0.108, 0.110, 0.109, 0.104, 0.096, 0.085, 0.077, 0.086, 0.087];      // metres from the thigh's axis to its top line, by tenths from hip to knee
const THIGH_W = [0.124, 0.128, 0.129, 0.126, 0.117, 0.097, 0.085, 0.078, 0.084, 0.084];        // its half width
const tab = (T, a) => { const x = clamp(a * 10 - 0.5, 0, 8.999), i = Math.floor(x); return lerp(T[i], T[i + 1], x - i); };
const R_ELBOW = 0.054, R_KNEE = 0.088, L_UPPER = 0.2784, L_FORE = 0.2833, foreR = s => lerp(0.050, 0.030, clamp(s / L_FORE));
const REST = { lo: 0.14, hi: 0.80, inward: 26, wrist: 36, roll: 66, turn: -20, slack: 0.004 };      // where along the thigh the elbow may be, how the forearm crosses the thigh, how the hand hangs
const SEAT = { footZ: 0.40, spread: 0.165, toeOut: 13, kneeOut: 0.26 };
function benchPose(p) {
  const pelvis = p.lean * 0.42 - 6 * p.hunch, z0 = -CELL.standOut;
  const P = { hips: { pos: [p.shiftX || 0, CELL.bench.top + hipsAboveSeat(pelvis), z0], pitch: pelvis, yaw: 0, roll: p.roll || 0 },
    spine: { pitch: [p.lean * 0.16 + 5 * p.hunch, p.lean * 0.22 + 12 * p.hunch, p.lean * 0.20 + 11 * p.hunch], yaw: p.twist, side: p.side },
    clavL: { fwd: 6 + 8 * p.hunch, up: 3 * p.hunch }, clavR: { fwd: 6 + 8 * p.hunch, up: 3 * p.hunch },
    look: { target: p.look, weight: p.lookWeight, neckShare: 0.4, neckPitch: 10 * p.hunch, roll: p.headRoll },
    legL: { foot: [SEAT.spread, 0, z0 + SEAT.footZ], yaw: SEAT.toeOut, pitch: 0, pole: [SEAT.kneeOut, 0.4, 1] }, legR: { foot: [-SEAT.spread, 0, z0 + SEAT.footZ], yaw: SEAT.toeOut, pitch: 0, pole: [-SEAT.kneeOut, 0.4, 1] } };
  return P;
}
/** One forearm at rest on its thigh (trunk and legs must already be posed): { p: wrist, q: hand orientation, pole, along, gap, tilt } in character space. */
function restArm(rig, side, o = REST) {
  const S = side === 'L' ? 'Left' : 'Right', s = side === 'L' ? 1 : -1, b = rig.bones, hip = rig.cp(b[S + 'UpLeg'], V()), knee = rig.cp(b[S + 'Leg'], V()), sh = rig.cp(b[S + 'Arm'], V());
  const len = knee.distanceTo(hip), ax = knee.clone().sub(hip).normalize(), top = V().set(0, 1, 0).addScaledVector(ax, -ax.y).normalize(), lat = V().crossVectors(top, ax).normalize(), C = V();
  // the elbow: the place on the thigh's top line (raised by the elbow's own thickness) that is nearest the shoulder
  const dist = a => C.copy(hip).addScaledVector(ax, a * len).addScaledVector(top, tab(THIGH_TOP, a) + R_ELBOW).distanceTo(sh);
  let lo = o.lo, hi = o.hi; const g = 0.6180339887; let x1 = hi - g * (hi - lo), x2 = lo + g * (hi - lo), f1 = dist(x1), f2 = dist(x2);
  for (let i = 0; i < 30; i++) { if (f1 < f2) { hi = x2; x2 = x1; f2 = f1; x1 = hi - g * (hi - lo); f1 = dist(x1); } else { lo = x1; x1 = x2; f1 = f2; x2 = lo + g * (hi - lo); f2 = dist(x2); } }
  const along = (lo + hi) / 2, d0 = dist(along), gap = d0 - L_UPPER, E = sh.clone().addScaledVector(C.clone().sub(sh), Math.min(1, L_UPPER / d0));
  if (gap < 0) E.copy(C).addScaledVector(lat, s * Math.sqrt(Math.max(0, L_UPPER * L_UPPER - d0 * d0)));      // the shoulder is closer than an upper arm: the elbow rests further out on the thigh instead of in it
  // the forearm: along the thigh, turned inwards, tipped down until it first touches the thigh (or the knee)
  const ci = Math.cos(o.inward * DEG), si = Math.sin(o.inward * DEG), rel = E.clone().sub(hip), hE = rel.dot(top), xE = rel.dot(lat), aE = rel.dot(ax) / len; let tilt = 1.2;
  for (let k = 1; k <= 14; k++) { const sl = k * 0.02, a = aE + sl * ci / len, x = xE - s * sl * si; let surf;
    if (a <= 1) { const w = tab(THIGH_W, a), t = tab(THIGH_TOP, a); surf = Math.abs(x) < w ? t * Math.sqrt(1 - (x / w) * (x / w)) : -1; } else { const dz = (a - 1) * len, r2 = R_KNEE * R_KNEE - dz * dz - x * x; surf = r2 > 0 ? Math.sqrt(r2) : -1; }
    if (surf < 0) continue; const need = (hE - foreR(sl) - o.slack - surf) / sl; tilt = Math.min(tilt, Math.asin(clamp(need, -0.5, 0.95))); }
  const ct = Math.cos(tilt), st = Math.sin(tilt), dF = ax.clone().multiplyScalar(ci * ct).addScaledVector(lat, -s * si * ct).addScaledVector(top, -st).normalize(), wrist = E.clone().addScaledVector(dF, L_FORE), pole = E.clone().sub(sh).normalize();
  const heading = Math.atan2(dF.x, dF.z) / DEG, pitch = Math.asin(clamp(dF.y, -1, 1)) / DEG;
  const q = rig.handQuat(side, { heading: heading - s * o.turn, pitch: pitch - o.wrist, roll: o.roll }, new THREE.Quaternion());
  return { p: wrist, q, pole: pole.toArray(), along, gap, tilt: tilt / DEG, elbow: E.clone() };
}
const mixArm = (A, B, w, lift = 0) => { if (w <= 0) return A; if (w >= 1) return B; const p = A.p.clone().lerp(B.p, w); if (lift) p.y += Math.sin(Math.PI * w) * lift; p.z += Math.sin(Math.PI * w) * lift * 0.6;
  return { p, q: A.q.clone().slerp(B.q, w), pole: mix3(A.pole, B.pole, w) }; };
// v11 openingfix: (RISE_FOLD: degrees the pelvis and the two upper joints of the spine pitch on as its weight goes over its feet)
const HANG_OUT = 14, HANG_PRONATE = 22, RISE_FOLD = [13, 5, 3], PALM_KICK = 0.2;
/** v11 openingfix: the hand on the knee. back: metres up the thigh from the knee joint the wrist stands; over: metres over the thigh's top line (before the fit: KNEEC.off is
 *  added); pitch: degrees the hand tips down from the thigh over the kneecap. backUp, pitchUp: the same when it has slid up the thigh. clear: metres the wrist is kept
 *  off the thigh's surface as the hand comes away. KNEEC: found when the scene is bound, for each hand: off (m), the bend of each finger at its knuckle (degrees), and
 *  up: metres the wrist stands over the thigh's top line when the hand lies FLAT on the thigh (as it slides up it). */
const KNEE = { back: 0.075, over: 0.031, pitch: -22, backUp: 0.23, pitchUp: -5, clear: 0.045 };
const KNEEC = { L: { off: 0, up: 0.03, curl: { Thumb: 0, Index: 0, Middle: 0, Ring: 0, Pinky: 0 } }, R: { off: 0, up: 0.03, curl: { Thumb: 0, Index: 0, Middle: 0, Ring: 0, Pinky: 0 } }, ready: false };
const THIGH_HAND = mixHand(HAND.flat, HAND.rest, 0.6), KNEE_OPEN = mixHand(HAND.flat, HAND.rest, 0.5);
/** v11 openingfix: the hand's way to the knee (fractions are of its way there; it starts hanging inside the thigh, fingers down, and ends on top of it). q: it has turned
 *  palm down by then; out, outBy: metres its wrist first comes away from the thigh (straight out from the thigh's axis), full between outBy[0] and outBy[1] and gone
 *  by outBy[2]; pitch: degrees it tips from the thigh's line until it comes down; land: from there it comes down and tips over the kneecap; open: its fingers open out
 *  between these; curl: from there they close on the knee. */
const ARR = { q: 0.55, out: 0.02, outBy: [0.2, 0.3, 0.8], pitch: -2, land: 0.6, open: [0.3, 0.7], curl: 0.78 };
// (GUARD_IN: as the hands leave the thighs the wrist is pushed out to a hand's thickness off the thigh over this first part of the way round; at once, it was a 17 mm jump of
//  both hands in one instant. EXIT_POLE: where gait.js solveLegs points a knee of a foot toed out as the seat's are: sin, 0.05, cos of 0.75 x the toe-out + 0.10 rad.)
// (SLIDE: the hands sliding up the thighs as its legs straighten. By rule alone they stood from 3.6 mm in the thigh to 4.8 mm off it, frame by frame (the thigh is not the
//  table THIGH_TOP says it is, to that accuracy). So the way up is FITTED too: at n instants of the first u of the legs' straightening the wrist's height over the thigh
//  is corrected until the nearest points of hand and leg are mm millimetres apart; from `from` on, where the hands let go, that distance opens to mm + off, so they
//  peel off the thigh and do not dip into it as they turn away. The fit takes the page nine seconds, so it is not made when the page is built: SLIDE.sl is its result
//  (metres, for each hand), MEASURED with lab/v11/fix/openingfix/tools/slide_fit.mjs (bindCellScene(..., { fitSlide: true })) and written here; the page only checks
//  it at three instants and, if it no longer fits (the rise, the seat or the rig were changed), says so in the console and goes without it.)
const SLIDE = { u: 0.6, n: 36, mm: 0.9, from: 0.5, off: 12, sl: {
  L: [0, 0.00039, 0.00053, 0.00053, 0.00069, 0.00098, 0.00151, 0.00229, 0.0028, 0.0028, 0.00155, -0.00124, -0.00304, -0.00357, -0.00374, -0.00348, -0.00148, 0.00105, 0.0031, 0.00584, 0.00263, -0.00135, -0.00009, 0.00341, 0.00473, 0.00234, -0.00053, -0.00254, -0.0057, -0.00862, -0.0096, -0.00739, -0.00281, 0.0034, 0.01131, 0.0216, 0.0216],
  R: [0, 0.0002, 0.00129, 0.00239, 0.00055, 0.00106, 0.00194, 0.00312, 0.00438, 0.00518, 0.00429, 0.00159, -0.00216, -0.00454, -0.00512, -0.00316, -0.00184, 0, 0.00238, 0.00293, 0.00131, -0.0017, -0.00082, 0.00313, 0.0044, 0.00194, -0.0006, -0.00326, -0.00645, -0.00971, -0.00993, -0.00759, -0.00325, 0.00211, 0.0098, 0.0207, 0.02163] } };
const slideFit = (kc, x) => { const sl = kc.sl; if (!sl) return 0; const f = clamp((x - RISE.load) / (RISE.up - RISE.load) / SLIDE.u) * (sl.length - 1), i = Math.min(sl.length - 2, Math.floor(f)); return lerp(sl[i], sl[i + 1], f - i); };
const GUARD_IN = 0.3, EXIT_POLE = [Math.sin(0.75 * 13 * Math.PI / 180 + 0.10), 0.05, Math.cos(0.75 * 13 * Math.PI / 180 + 0.10)];
/** The hand that lies on a knee: all but flat, each finger bent on until it lies on the knee under it (KNEEC.curl). */
const kneeHand = side => { const h = mixHand(HAND.flat, HAND.rest, 0.5), c = KNEEC[side].curl, o = {}; for (const f in h) o[f] = h[f].slice(); o.Thumb = HAND.rest.Thumb.slice(); o.Thumb[1] += c.Thumb;
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { o[f][0] += c[f]; o[f][1] += 0.55 * c[f]; o[f][2] += 0.3 * c[f]; } return o; };      // degrees its hanging arms are held away from the body: the rig's 7 leaves the thumbs in the hip shells
/** Where the swatting hand goes, found once when the scene is bound (bindCellScene): top = the place on the crown, in the Head bone's own frame (p, n), and how far off the
 *  shell the palm is held (off, metres), so that the hand lies ON the helmet: 0.3 to 0.8 mm between the nearest points of the two meshes. */
const SWATC = { top: null, off: 0.004, ready: false, curl: { Thumb: 0, Index: 0, Middle: 0, Ring: 0, Pinky: 0 } };
/** The hand that lies on the crown: all but flat, the thumb beside it, and each finger bent on until it lies on the helmet under it (SWATC.curl, degrees at its knuckle, found at bind time). */
const crownHand = () => { const h = mixHand(HAND.flat, HAND.rest, 0.5), c = SWATC.curl, o = {}; for (const f in h) o[f] = h[f].slice(); o.Thumb = HAND.rest.Thumb.slice(); o.Thumb[1] += c.Thumb;
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { o[f][0] += c[f]; o[f][1] += 0.55 * c[f]; o[f][2] += 0.3 * c[f]; } return o; };
/** The arm of the swat. arms.armL is the arm at rest on the thigh (as poseCell has just made it); d.swat says where between rest, crown and palm-up it is. */
function swatArm(rig, arms, sw, rest, d) {
  const a = arms.armL, p0 = new THREE.Vector3(...a.target), q0 = a.quat.clone(), pole0 = a.pole;
  // on the crown: the palm on the place the fly stood, the fingers over the top towards its right, the elbow out to its left
  const T = SWATC.top || { p: [0.004, 0.2, 0.05], n: [0, 1, 0] }, hq = rig.cq(rig.bones.Head, new THREE.Quaternion()), hp = rig.cp(rig.bones.Head, V());
  const n = V().set(...T.n).applyQuaternion(hq).normalize(), pt = V().set(...T.p).applyQuaternion(hq).add(hp).addScaledVector(n, SWATC.off);
  const tilt = new THREE.Quaternion().setFromUnitVectors(_v.set(0, 1, 0), n), qTop = tilt.clone().multiply(rig.handQuat('L', { heading: -78, pitch: -6, roll: 4 }, new THREE.Quaternion()));
  const flatHand = crownHand();
  // before its face, palm up
  const pShow = V().set(0.06, 0.985, 0.13), qShow = rig.handQuat('L', { heading: -18, pitch: 22, roll: 148 }, new THREE.Quaternion()), poleShow = [0.75, -1, -0.25];
  let p, q, pole, point = 'wrist', hand, hang = 0;
  if (!sw.hit) { const u = sw.up;      // up: off the thigh, round before its shoulder, and down on the crown from above (a curve through a point over the helmet's left: the hand never goes through the head)
    const wr = pt.clone().sub(rig.handPoint('L', 'palm', V(), flatHand).applyQuaternion(qTop)), ctrl = wr.clone().addScaledVector(n, 0.2).add(_w.set(0.13, 0, 0.1)), a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
    p = p0.clone().multiplyScalar(a).addScaledVector(ctrl, b).addScaledVector(wr, c);
    q = q0.clone().slerp(qTop, sm(u * 1.3)); pole = mix3(mix3(pole0, [0.8, -0.2, 0.3], sm(u * 2.2)), [1, 0.25, -0.15], sm(u * 1.6 - 0.6)); hand = mixHand(rest, flatHand, sm(u * 1.6)); }
  else { const wr = pt.clone().sub(rig.handPoint('L', 'palm', V(), flatHand).applyQuaternion(qTop));
    // it comes off the crown: up and forward first (through a point before its brow: never through the helmet), then down before its face, turning over
    { const u = sw.show, ctrl = wr.clone().addScaledVector(n, 0.11).add(_w.set(0.03, 0, 0.17)), a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
      p = wr.clone().multiplyScalar(a).addScaledVector(ctrl, b).addScaledVector(pShow, c); q = qTop.clone().slerp(qShow, sm((u - 0.2) / 0.8)); pole = mix3([1, 0.25, -0.15], poleShow, u); }
    // its fingers, as it looks into the palm: open, a ripple from the forefinger to the little finger, once
    const open = mixHand(HAND.flat, HAND.relaxed, 0.5), tab = {}; for (const f in open) tab[f] = open[f].slice();
    ['Index', 'Middle', 'Ring', 'Pinky'].forEach((f, i) => { const x = clamp((sw.k - 0.45 - 0.06 * i) / 0.3), c = 30 * Math.sin(Math.PI * x) ** 2; tab[f][0] += c; tab[f][1] += 1.1 * c; tab[f][2] += 0.6 * c; });
    { const x = clamp((sw.k - 0.4) / 0.3), c = Math.sin(Math.PI * x) ** 2; tab.Thumb[0] += 12 * c; tab.Thumb[3] += 14 * c; }
    hand = mixHand(flatHand, tab, sw.show);
    if (sw.down > 0) { p.lerp(p0, sw.down); p.y += 0.03 * Math.sin(Math.PI * sw.down); q.slerp(q0, sw.down); pole = mix3(pole, pole0, sw.down); hand = mixHand(hand, rest, sw.down); } }
  { const sh = rig.cp(rig.bones.LeftArm, V()), dv = p.clone().sub(sh), L = dv.length(), Lmax = 0.535; if (L > Lmax) { const kk = Lmax + (0.5617 - Lmax) * (1 - Math.exp(-(L - Lmax) / (0.5617 - Lmax))); p = sh.addScaledVector(dv, kk / L); } }
  arms.armL = { target: p.toArray(), point, quat: q, pole, twist: 0.85, hang, swing: 0 }; rig.setHand('L', hand);
}
// v11 owner21 intro2: THE HAND HELD OUT TO THE SCREEN (its left: the screen is on its left). arms.armL is the arm at rest on the thigh; pt.u says how far it is out
// (0 on the thigh .. 1 held out), pt.tap the tap of the forefinger (0 .. 1 .. 0), pt.at the screen (world). The hand goes up and out on a curve over the thigh, never
// through it; held out it is under the line from the shoulder to the screen, the elbow low and bent: a hand held out to a set across a room, not a salute.
const POINT_HAND = (() => { const c = mixHand(HAND.relaxed, HAND.fist, 0.72), o = {}; for (const f in c) o[f] = c[f].slice(); o.Index = [5, 8, 5, 0]; o.Thumb = mixHand(HAND.relaxed, HAND.fist, 0.35).Thumb.slice(); return o; })();
function pointArm(rig, arms, pt, rest) {
  const a = arms.armL, p0 = new THREE.Vector3(...a.target), q0 = a.quat.clone(), sh = rig.cp(rig.bones.LeftArm, V()), at = rig.worldToChar(V().set(...pt.at)), dir = at.sub(sh).normalize();
  // v11 jaw10 jawcell6: (fault N78: "a ruler-straight arm held still": the hand stands 0.33 m out, not 0.40 (the elbow keeps a bend), and while it is held it drifts and sinks a little as a held arm does)
  const tgt = sh.clone().addScaledVector(dir, 0.27); tgt.y -= 0.12;      // v11 jaw10 jawcell7: (0.27 and 0.12: seen on the insert's frames, 0.33 still read nearly straight)
  { const x = pt.x || 0; tgt.y += 0.007 * Math.sin(2.1 * x) - 0.014 * sm((x - 0.6) / 1.2); tgt.x += 0.006 * Math.sin(1.4 * x + 0.7); } const hd = Math.atan2(dir.x, dir.z) / DEG, pitch = Math.asin(clamp(dir.y, -1, 1)) / DEG;
  const q1 = rig.handQuat('L', { heading: hd, pitch: pitch + 6 - 15 * pt.tap, roll: 14 }, new THREE.Quaternion());
  const u = pt.u, ctrl = p0.clone().lerp(tgt, 0.45); ctrl.y += 0.085; ctrl.x += 0.05; const ka = (1 - u) * (1 - u), kb = 2 * u * (1 - u), kc = u * u;
  const p = p0.clone().multiplyScalar(ka).addScaledVector(ctrl, kb).addScaledVector(tgt, kc); p.y -= 0.016 * pt.tap * u;
  const q = q0.clone().slerp(q1, sm(u * 1.25)), pole = mix3(a.pole, [0.9, -0.5, -0.12], sm(u * 1.5)), hand = mixHand(rest, POINT_HAND, sm(u * 1.4)); hand.Index = hand.Index.slice(); hand.Index[0] += 20 * pt.tap * u; hand.Index[1] += 8 * pt.tap * u;
  { const dv = p.clone().sub(sh), L = dv.length(), Lmax = 0.535; if (L > Lmax) { const kk = Lmax + (0.5617 - Lmax) * (1 - Math.exp(-(L - Lmax) / (0.5617 - Lmax))); p.copy(sh).addScaledVector(dv, kk / L); } }
  arms.armL = { target: p.toArray(), point: 'wrist', quat: q, pole, twist: 0.85, hang: 0, swing: 0 }; rig.setHand('L', hand);
}
// v11 jaw10 jawcell6: WHAT HE DOES WHILE HE WAITS (with no wall screen). His RIGHT hand leaves his thigh and goes out into the shaft of light from the window, open, palm
// down; he turns it over in the light and looks into the palm. rc = { u: how far out (0 on the thigh .. 1 in the light), turn: 0 palm down .. 1 palm up, at: world point,
// x: seconds since it left the thigh (the hand is never still: it drifts as a held hand does) }. Free air: nothing is touched on the way but the thigh it leaves.
const REACH_AT = [-0.58, 1.0, -0.28];      // v11 jaw10 jawcell7: (where the shaft lies once it has moved off him: see WAIT.swing; jawcell6 had [-0.76, 0.95, -0.34])
const REACH_AT6 = [-0.76, 0.95, -0.34];      // cell metres: in the beam (at this height it is 0.4 m wide about x -0.83 and reaches from z -1.15 to -0.07), LOW AT HIS RIGHT SIDE, over the bench (it was [-0.72, 1.15, -0.40]: before his visor, and read as a hand held to his face)
function reachArm(rig, arms, rc, rest) {
  const a = arms.armR, p0 = new THREE.Vector3(...a.target), q0 = a.quat.clone(), sh = rig.cp(rig.bones.RightArm, V()), tgt = rig.worldToChar(V().set(...rc.at));
  tgt.x += 0.006 * Math.sin(1.9 * rc.x); tgt.y += 0.007 * Math.sin(1.3 * rc.x + 1) - 0.012 * rc.turn; tgt.z += 0.005 * Math.cos(1.6 * rc.x);
  const u = rc.u, ctrl = p0.clone().lerp(tgt, 0.5); ctrl.y += 0.07; ctrl.x -= 0.05; const ka = (1 - u) * (1 - u), kb = 2 * u * (1 - u), kc = u * u, p = p0.clone().multiplyScalar(ka).addScaledVector(ctrl, kb).addScaledVector(tgt, kc);
  const q1 = rig.handQuat('R', { heading: 14 + 6 * rc.turn, pitch: lerp(-4, 20, rc.turn), roll: lerp(18, 150, sm(rc.turn)) }, new THREE.Quaternion());
  const q = q0.clone().slerp(q1, sm(u * 1.2)), pole = mix3(a.pole, [-0.9, -0.2, -0.5], sm(u * 1.4)), open = mixHand(HAND.flat, HAND.relaxed, 0.45 + 0.3 * rc.turn), hand = mixHand(rest, open, sm(u * 1.3));
  { const dv = p.clone().sub(sh), L = dv.length(), Lmax = 0.53; if (L > Lmax) p.copy(sh).addScaledVector(dv, Lmax / L); }
  arms.armR = { target: p.toArray(), point: 'wrist', quat: q, pole, twist: 0.85, hang: 0, swing: 0 }; rig.setHand('R', hand);
}
/** Put the candidate in its pose for tau. actor = { rig, look, _eyes() } (the film's Actor). Returns the direction it used. */
export function poseCell(actor, tau, cell, dir = null) {
  const rig = actor.rig, root = rig.root, d = dir || cellDirection(tau, cell, CELL_ACT.walkV, actor.seed || 3);
  root.visible = d.visible !== false; if (!root.visible) return d;
  root.position.set(d.root[0], d.root[1], d.root[2]); root.rotation.set(0, d.yaw, 0); root.updateMatrixWorld(true);
  const lookC = rig.worldToChar(_v.set(...d.look)).toArray();
  if (d.out) {      // v11 openingfix: it is on its feet. The settle, the turn to the door, the look back and the walk out are one plan of footfalls (src/film/cellwalk.js)
    d.exit = poseExit(rig, d.tau, d.out.plan, { origin: cell.origin, look: d.look, lookWeight: d.lookWeight, twist: d.twist, headRoll: d.headRoll, hand: mixHand(HAND.relaxed, HAND.rest, 0.35 + 0.3 * d.fingers), sink: d.sink, leanAdd: d.leanAdd, shift0: d.shift, hangOut: HANG_OUT, hangPronate: HANG_PRONATE });
  } else {
    const up = d.up, toKnee = d.knee, seat = o => benchPose({ lean: d.lean + o, hunch: d.hunch, twist: d.twist, side: d.side, look: lookC, lookWeight: d.lookWeight, headRoll: d.headRoll });
    const P = seat(0);
    let Q = P;
    if (d.knee > 0) {      // v11 openingfix: THE RISE. Its hands go to its knees and the trunk comes forward (lead); its weight goes over its feet (load: the trunk pitches on, the hips
      // still on the bench); the hips leave the bench, forward over the feet first and up on one ease (up), and the legs straighten; the back straightens after them
      // (trunk: hips first, chest after); the feet do not move. (From the instant it stands upright the plan of its footfalls has it: d.out, above.)
      const ut = d.trunk, fold = d.load * (1 - ut);
      const S = standingPose({ hipsZ: 0, footZ: -CELL.standOut + SEAT.footZ, footSpread: SEAT.spread, toeOut: SEAT.toeOut, look: lookC, lookWeight: d.lookWeight, twist: d.twist, side: 0, lean: 2, hunch: 0.15, headRoll: d.headRoll });
      Q = {}; for (const k of ['spine', 'clavL', 'clavR', 'look']) Q[k] = lerpPose(P[k], S[k], ut, k); for (const k of ['legL', 'legR']) Q[k] = lerpPose(P[k], S[k], up, k);
      Q.hips = { pos: [lerp(P.hips.pos[0], S.hips.pos[0], up), lerp(P.hips.pos[1], S.hips.pos[1], up), lerp(P.hips.pos[2], 0, sm(up * 1.5))], pitch: lerp(P.hips.pitch, S.hips.pitch, ut) + 9 * d.lead * (1 - ut) + RISE_FOLD[0] * fold, yaw: 0, roll: 0 };
      Q.spine.pitch[1] += RISE_FOLD[1] * fold; Q.spine.pitch[2] += RISE_FOLD[2] * fold; { const kp = sm((d.x - RISE.up) / (RISE.trunk[1] - RISE.up)), px = lerp(0.1, EXIT_POLE[0], kp), py = EXIT_POLE[1] * kp, pz = lerp(1, EXIT_POLE[2], kp);      // (the knees: by the time the plan has it they point where the plan's leg solver points them)
        Q.legL.pole = mix3(P.legL.pole, [px, py, pz], up); Q.legR.pole = mix3(P.legR.pole, [-px, py, pz], up); }
    }
    if (d.nod) Q.look = { ...Q.look, neckPitch: (Q.look.neckPitch || 0) + d.nod };      // (the slap on its crown: the neck gives)
    const rel = mixHand(HAND.relaxed, HAND.rest, 0.35 + 0.3 * d.fingers);
    // v11 openingfix: THE HANDS IN THE RISE. They were laid on the knees by rule and nobody saw them (they were under the frame); now they are the picture, and measured
    // on the meshes they stood 16 mm in the thigh and their fingers 33 mm in the knee, and went through the thigh as they came away. Now: (1) on the knee each hand is
    // FITTED when the scene is bound (KNEEC, as the hand on the crown is): the heel of the hand 0.6 mm off the thigh, each finger bent on until it lies 0.8 mm off the
    // knee under it. (2) As the legs straighten the hands do not jump to its sides: they SLIDE up the front of the thighs, flat, as far as the middle of the thigh
    // (slide), the weight still on them. (3) Then they let go and come round the outside of the thigh to hang (toSide, hang), the wrist held clear of the thigh's surface.
    // (flat: as the knee straightens under the hand the shin comes up into fingers that are bent over the kneecap: they go flat, and the hand lies along the thigh,
    //  in the first seventh of the way up, while its heel is still where it was)
    const flat = sm(up / 0.14), slide = sm((up - 0.1) / 0.45), toSide = sm((up - 0.5) / 0.44), hang = sm((up - 0.72) / 0.26), onLeg = toKnee * (1 - toSide), arms = {};
    // (THE HANDS' WAY TO THE KNEES, ARR: measured on the meshes, the heel of each palm went 9 mm and its little finger 13 mm through the thigh on the way there, and the
    //  little finger 8 mm into the kneecap as it arrived: the hand turned over and tipped down while it was still coming. Now its wrist first comes straight away from the
    //  thigh (ARR.out), it turns palm down early (ARR.q), comes over the thigh open and along the thigh's own line (ARR.pitch, ARR.open), and comes DOWN on the knee: the
    //  heel of the hand first, then the fingers tip over the kneecap and close on it (land, ARR.curl). Nearest points on the way: 11 mm or more; on the knee as fitted.)
    const land = toKnee < 1 ? sm((toKnee - ARR.land) / (1 - ARR.land)) : 1;
    const fingers = side => (onLeg <= 0 ? rel : toKnee < 1 ? mixHand(mixHand(rel, KNEE_OPEN, sm((toKnee - ARR.open[0]) / (ARR.open[1] - ARR.open[0]))), kneeHand(side), sm((toKnee - ARR.curl) / (1 - ARR.curl)))
      : mixHand(rel, mixHand(kneeHand(side), THIGH_HAND, flat), sm((onLeg - 0.55) / 0.45)));
    rig.apply({ hips: Q.hips, spine: Q.spine, clavL: Q.clavL, clavR: Q.clavR, handL: fingers('L'), handR: fingers('R'), legL: Q.legL, legR: Q.legR });
    for (const side of ['L', 'R']) { const s = side === 'L' ? 1 : -1, S = side === 'L' ? 'Left' : 'Right';
      let W = toKnee < 1 ? restArm(rig, side) : null; if (W) d['rest' + side] = { along: +W.along.toFixed(3), gap: +W.gap.toFixed(4), tilt: +W.tilt.toFixed(1) };
      const hip = rig.cp(rig.bones[S + 'UpLeg'], V()), knee = rig.cp(rig.bones[S + 'Leg'], V()), len = knee.distanceTo(hip), ax = knee.clone().sub(hip).normalize();
      if (toKnee > 0) { const top = V().set(0, 1, 0).addScaledVector(ax, -ax.y).normalize(), slope = Math.asin(clamp(ax.y, -1, 1)) / DEG, kc = KNEEC[side], back = lerp(KNEE.back, KNEE.backUp, slide);
        const K = { p: knee.clone().addScaledVector(ax, -back).addScaledVector(top, tab(THIGH_TOP, 1 - back / len) + lerp(KNEE.over + kc.off, kc.up, flat) - 0.007 * Math.sin(Math.PI * flat) + 0.004 * sm((slide - 0.2) / 0.3) + slideFit(kc, d.x)).add(_w.set(-s * 0.012 * (1 - slide), 0, 0)),
          q: rig.handQuat(side, { heading: -s * 10 * (1 - slide), pitch: Math.max(slope, -62) + lerp(lerp(ARR.pitch, KNEE.pitch, land), KNEE.pitchUp, flat), roll: lerp(16, 8, slide) }, new THREE.Quaternion()), pole: [s * 0.75, -0.25, -0.6] };      // the heel of the hand on the thigh just above the knee, fingers over the kneecap; then flat on the front of the thigh, further up
        if (W) { const M = mixArm(W, K, toKnee, 0.045); M.q = W.q.clone().slerp(K.q, sm(toKnee / ARR.q));
          const rel2 = M.p.clone().sub(hip), rad = rel2.addScaledVector(ax, -rel2.dot(ax)), r = rad.length();
          if (r > 1e-4) M.p.addScaledVector(rad, ARR.out / r * sm(toKnee / ARR.outBy[0]) * (1 - sm((toKnee - ARR.outBy[1]) / (ARR.outBy[2] - ARR.outBy[1]))));
          W = M; } else W = K; }
      if (toSide > 0) { const hipY = Q.hips.pos[1], sideP = { p: V().set(s * 0.225, hipY - 0.27 + 0.02 * up, Q.hips.pos[2] + 0.03), q: rig.handQuat(side, { heading: 0, pitch: -80, roll: 88 }, new THREE.Quaternion()), pole: [s * 0.35, -0.3, -1] };
        W = mixArm(W, sideP, toSide, 0.035);
        // (round the thigh, not through it: the wrist is never nearer the thigh's axis than the thigh's own surface there and a hand's thickness)
        { const rel2 = W.p.clone().sub(hip), a = rel2.dot(ax), rad = rel2.addScaledVector(ax, -a), r = rad.length(), rmin = Math.max(tab(THIGH_TOP, clamp(a / len)), tab(THIGH_W, clamp(a / len))) + KNEE.clear;
          if (a > -0.05 && a < len + 0.05 && r < rmin && r > 1e-4) W = { ...W, p: W.p.clone().addScaledVector(rad, (rmin - r) / r * sm(toSide / GUARD_IN) * (1 - sm((toSide - 0.8) / 0.2))) }; } }
      { const sh = rig.cp(rig.bones[S + 'Arm'], V()), dv = W.p.clone().sub(sh), L = dv.length(), Lmax = 0.535; if (L > Lmax) { const k = Lmax + (0.5617 - Lmax) * (1 - Math.exp(-(L - Lmax) / (0.5617 - Lmax))); W = { ...W, p: sh.addScaledVector(dv, k / L) }; } }      // never at full stretch: the reach closes in softly, so the elbow does not snap straight
      arms['arm' + side] = { target: W.p.toArray(), point: 'wrist', quat: W.q, pole: W.pole, twist: 0.85, hang, swing: 0, out: HANG_OUT, pronate: HANG_PRONATE }; }
    // the swat: its left hand up to the crown, down before its face, and back to the thigh (the head is posed first: the hand goes where the helmet is)
    if (d.swat) { rig.apply({ look: Q.look }); swatArm(rig, arms, d.swat, rel, d); }
    // v11 owner21 intro2: (the introduction: its left hand held out to the wall screen)
    if (d.point) pointArm(rig, arms, d.point, rel);
    if (d.reach) reachArm(rig, arms, d.reach, rel);      // v11 jaw10 jawcell6:
    rig.apply({ armL: arms.armL, armR: arms.armR, look: Q.look });
  }
  if (actor._eyes) actor._eyes(d.tau, d);
  return d;
}

// ---- the scene bound to an actor and a cell: the fly, the track table, cameras, light levels ------------------------------------------------------------
// v11 jaw10 jawcell4: (RISE_LIGHT: what the door's opening adds to cell_rise: the blade's level, and how much more the dust shows in it: see riseLook in look())
const RISE_LIGHT = { blade: 70, dust: 0.25, lock: 5, fill: 0.16 };
// v11 jaw10 jawcell6: (OFF: how he sits while he is switched off. The stranger's fault: as the lens comes down the cell over him he was folded so far (lean 37.5, hunch 0.9: his trunk
//  57 degrees forward, his helmet hung out of sight) that his back and shoulders read as a rear presented to the lens. Now 31 and 0.62 (40 degrees) and his head hangs less (it looks
//  at the floor 1.9 m before him, not 1.2): from above he is a seated figure with a helmet. It was { lean: 37.5, hunch: 0.9, headAt: 1.2 })
// v11 jaw10 jawcell7: (and his head is already lifted a little and turned a quarter to his left, the side the lens comes down on, with his trunk 9 degrees after it: headUp, headLeft, twist.
//  From above, s228..236, the picture has his helmet's face and both shoulders in it, not his back alone.)
const OFF = { lean: 29, hunch: 0.55, headAt: 1.7, headUp: 0.42, headLeft: 0.85, twist: 9 };
// v11 jaw10 jawcell6: (WAIT: what he does while he waits, with no wall screen, seconds of the cell's clock: the hand goes out, is turned over, the shadow passes outside the window)
const WAIT = { reach: [283 / 24, 296 / 24], turn: [298 / 24, 306 / 24], pass: [303 / 24, 318 / 24], end: 332 / 24, swing: [236 / 24, 290 / 24] };      // v11 jaw10 jawcell7: (swing: the shaft travels off him and comes to lie beside him: P.shaftSwing)
const FOCAL_RISE = 27, EYE_LOCAL = [0, 0.052, 0.118];      // the middle of the two LED eyes in the head joint's frame (as src/film/shots.js has it)
export function bindCellScene(actor, cell, T0 = 0, opt = {}) {
  const A = CELL_ACT, C = CELL_CLOCK, CUT = CELL_CUTS, O = cell.origin, Wd = p => [p[0] + O[0], p[1] + O[1], p[2] + O[2]], Lc = p => [p[0] - O[0], p[1] - O[1], p[2] - O[2]], rig = actor.rig;
  const wasVisible = rig.root.visible, me = { rig, look: actor.look, walkSpeed: actor.walkSpeed, seed: actor.seed };
  const gap = gapTree;      // v11 director (30 Nov 09:31): in this function `gap` is meshgap's (see the import)
  // ---- the helmet, measured on the mesh the close shots draw (the fine one): its height over the Head bone on a grid, in that bone's own frame; and where the hand lies on it
  const fineOn = on => { try { if (actor.look && actor.look.setFine) actor.look.setFine(on); } catch (e) { /* the standard helmet then */ } };
  const GX = [-0.07, 0.07], GZ = [-0.06, 0.12], GS = 0.01, nx = Math.round((GX[1] - GX[0]) / GS) + 1, nz = Math.round((GZ[1] - GZ[0]) / GS) + 1, hgt = new Float32Array(nx * nz);
  fineOn(true); poseCell(me, C.land, cell); rig.root.updateMatrixWorld(true);
  // (the crown alone is measured against: the triangles of the helmet that reach more than 9 cm over the Head bone, kept in that bone's own frame, where they never move)
  const capOf = () => { const tris = partTris(rig, /^Head$/), hp = rig.worldPos('Head', V()), qi = rig.worldQuat('Head', new THREE.Quaternion()).invert(), out = [], a = V();
    for (let t = 0; t < tris.length; t += 9) { const loc = []; let top = -1; for (let k = 0; k < 9; k += 3) { a.set(tris[t + k] - hp.x, tris[t + k + 1] - hp.y, tris[t + k + 2] - hp.z).applyQuaternion(qi); loc.push(a.x, a.y, a.z); if (a.y > top) top = a.y; } if (top > 0.09) out.push(...loc); }
    return new Float32Array(out); };
  const cap = capOf(); { let miss = 0;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const h = rayHit(cap, [GX[0] + i * GS, 0.6, GZ[0] + j * GS], [0, -1, 0]); if (h) hgt[i * nz + j] = h.point[1]; else { hgt[i * nz + j] = NaN; miss++; } }
    for (let k = 0; k < hgt.length; k++) if (Number.isNaN(hgt[k])) hgt[k] = 0.2; if (miss) console.warn('[cell] the helmet was missed by', miss, 'of', nx * nz, 'rays'); }
  /** The left hand (every `step`-th vertex of it, or of the part named) in the Head bone's frame, as the rig is posed now: to be measured against `cap`. */
  const handInHead = (re = /^LeftHand/, step = 1) => { const pts = partPoints(rig, re, step), hp = rig.worldPos('Head', V()), qi = rig.worldQuat('Head', new THREE.Quaternion()).invert(), a = V(); for (let i = 0; i < pts.length; i += 3) { a.set(pts[i] - hp.x, pts[i + 1] - hp.y, pts[i + 2] - hp.z).applyQuaternion(qi); pts[i] = a.x; pts[i + 1] = a.y; pts[i + 2] = a.z; } return pts; };
  const hAt = (x, z) => { const fx = clamp((x - GX[0]) / GS, 0, nx - 1.001), fz = clamp((z - GZ[0]) / GS, 0, nz - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, w = fz - j;
    return lerp(lerp(hgt[i * nz + j], hgt[(i + 1) * nz + j], u), lerp(hgt[i * nz + j + 1], hgt[(i + 1) * nz + j + 1], u), w); };
  const nAt = (x, z) => { const e = 0.006, n = [-(hAt(x + e, z) - hAt(x - e, z)) / (2 * e), 1, -(hAt(x, z + e) - hAt(x, z - e)) / (2 * e)], l = Math.hypot(n[0], n[1], n[2]); return [n[0] / l, n[1] / l, n[2] / l]; };
  const onHelm = (x, z) => [x, hAt(x, z), z];
  // the fly's loop before its face: where it leaves the crown, where it comes down on the brow (each as the head is at that instant), the point it goes round
  // (before the face, towards the waking's lens). The head hardly follows the fly, so two passes settle where the brow is when it lands.
  { const P3 = FLY.P[3], P4 = FLY.P[4], an = cell.anchors, f = [Math.sin(an.yawSeat), 0, Math.cos(an.yawSeat)];
    for (let it = 0; it < 2; it++) { poseCell(me, LOOP.off, cell); const a = fromBone(rig, 'Head', onHelm(P3[0], P3[1])); poseCell(me, LOOP.on, cell); const b = fromBone(rig, 'Head', onHelm(P4[0], P4[1])), nb = fromBone(rig, 'Head', nAt(P4[0], P4[1]), true);
      const ctr = fromBone(rig, 'Head', onHelm(0.035, 0.072)), cam = Wd([0.05, 1.02, -1.31]), to = [cam[0] - ctr[0], cam[1] - ctr[1], cam[2] - ctr[2]], tl = Math.hypot(to[0], to[1], to[2]), rt = [to[2] / tl, 0, -to[0] / tl];
      // (the place it hangs: 0.27 m from the helmet towards the waking's lens, on the line from that lens to the middle of the white between crown and brow: seen against
      // the white of the shell and not against the dark disc over its ear, and near enough to the eyes' own distance to be sharp)
      // v11 openingfix: (the place it hangs is now on the line from that lens to the middle of the visor, FLY_NEAR metres before the lens, a little to the visor's lit side)
      const eyesW = fromBone(rig, 'Head', EYE_LOCAL), te = [eyesW[0] - cam[0], eyesW[1] - cam[1] + 0.012, eyesW[2] - cam[2]], el = Math.hypot(te[0], te[1], te[2]);
      Object.assign(FLYLOOP, { a, b, nb, c: [cam[0] + te[0] / el * FLY_NEAR, cam[1] + te[1] / el * FLY_NEAR, cam[2] + te[2] / el * FLY_NEAR] }); } }
  // the hand on the crown: where the fly stood last, a little back; held off the shell until the nearest points of hand and helmet are half a millimetre apart
  { const fp = FLY.P[FLY.P.length - 1], hx = fp[0] - 0.002, hz = fp[1] - 0.045, tHit = SWAT.hit + 0.2; SWATC.top = { p: onHelm(hx, hz), n: nAt(hx, hz) }; SWATC.off = 0.02; for (const f in SWATC.curl) SWATC.curl[f] = 0; SWATC.curl.Thumb = -34; for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) SWATC.curl[f] = -24;
    const gapOf = re => { poseCell(me, tHit, cell); rig.root.updateMatrixWorld(true); const g = gap(handInHead(re, 2), cap, 0.04); return g.none ? 40 : g.mm; };
    // the palm: held off the shell until the nearest points of palm and helmet are half a millimetre apart (the fingers and the thumb are up out of the way while this is found)
    for (let it = 0; it < 7; it++) { const mm = gapOf(/^LeftHand$/); if (Math.abs(mm - 0.5) < 0.1) break; SWATC.off += (0.5 - mm) / 1000; }
    // each finger bent on until it is 0.8 mm off the helmet under it (or as far as 50 degrees), the thumb let down likewise
    // (bisection between a finger held well up off it and one bent well into it)
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { const re = new RegExp('^LeftHand' + f); let lo = -24, hi = 50; for (let it = 0; it < 8; it++) { const mid = (lo + hi) / 2; SWATC.curl[f] = mid; if (gapOf(re) > 0.8) lo = mid; else hi = mid; } SWATC.curl[f] = lo; }
    { let lo = -34, hi = 30; for (let it = 0; it < 8; it++) { const mid = (lo + hi) / 2; SWATC.curl.Thumb = mid; if (gapOf(/^LeftHandThumb/) > 0.8) lo = mid; else hi = mid; } SWATC.curl.Thumb = lo; }
    // v11 openingfix: the hands on the knees, fitted the same way at the instant its weight is over its feet (the hips still on the bench): the heel of each hand 0.6 mm off
    // its thigh (the fingers held up out of the way while that is found), then each finger bent on until it is 0.8 mm off the leg under it
    { const tFit = A.rise[0] + RISE.load - 0.02;
      for (const side of ['L', 'R']) { const Sd = side === 'L' ? 'Left' : 'Right', kc = KNEEC[side], legRe = new RegExp('^' + Sd + '(UpLeg|Leg)$'); kc.off = 0.02; kc.curl = { Thumb: -30, Index: -22, Middle: -22, Ring: -22, Pinky: -22 };
        const gk = re => { poseCell(me, tFit, cell); rig.root.updateMatrixWorld(true); const g = gap(partPoints(rig, re, 2), partTris(rig, legRe), 0.06); return g.none ? 60 : g.mm; };
        for (let it = 0; it < 9; it++) { const mm = gk(new RegExp('^' + Sd + 'Hand$')); if (Math.abs(mm - 0.6) < 0.1) break; kc.off += (0.6 - mm) / 1000; }
        for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { const re = new RegExp('^' + Sd + 'Hand' + f); let lo = -22, hi = 60; for (let it = 0; it < 8; it++) { const mid = (lo + hi) / 2; kc.curl[f] = mid; if (gk(re) > 0.8) lo = mid; else hi = mid; } kc.curl[f] = lo; }
        { const re = new RegExp('^' + Sd + 'HandThumb'); let lo = -30, hi = 30; for (let it = 0; it < 8; it++) { const mid = (lo + hi) / 2; kc.curl.Thumb = mid; if (gk(re) > 0.8) lo = mid; else hi = mid; } kc.curl.Thumb = lo; }
        kc.mm = { palm: +gk(new RegExp('^' + Sd + 'Hand$')).toFixed(2), hand: +gk(new RegExp('^' + Sd + 'Hand')).toFixed(2) };
        // ... and flat on the thigh, a third of the way up (the hips off the bench, the hand sliding): the whole hand 1.5 mm off the thigh
        { const tUp = A.rise[0] + RISE.load + 0.363 * (RISE.up - RISE.load), re = new RegExp('^' + Sd + 'Hand'), thigh = new RegExp('^' + Sd + 'UpLeg$'), gu = () => { poseCell(me, tUp, cell); rig.root.updateMatrixWorld(true); const g = gap(partPoints(rig, re, 2), partTris(rig, thigh), 0.08); return g.none ? 80 : g.mm; };
          kc.up = 0.035; for (let it = 0; it < 9; it++) { const mm = gu(); if (Math.abs(mm - 1.5) < 0.15) break; kc.up += (1.5 - mm) / 1000; } kc.mm.flat = +gu().toFixed(2); }
        // ... and all the way up the thigh (SLIDE): the measured table, checked at three instants; or, for the tool that measures it, the fit itself
        { const re = new RegExp('^' + Sd + 'Hand'), tOf = i => A.rise[0] + RISE.load + (i / SLIDE.n) * SLIDE.u * (RISE.up - RISE.load), want = i => SLIDE.mm + SLIDE.off * sm(((i / SLIDE.n) * SLIDE.u - SLIDE.from) / (SLIDE.u - SLIDE.from));
          const gs = i => { poseCell(me, tOf(i), cell); rig.root.updateMatrixWorld(true); const g = gap(partPoints(rig, re, 2), partTris(rig, legRe), 0.06); return g.none ? 60 : g.mm; };
          if (opt.fitSlide) { const sl = new Array(SLIDE.n + 1).fill(0); kc.sl = sl;
            for (let i = 1; i <= SLIDE.n; i++) { sl[i] = sl[i - 1]; for (let it = 0; it < 8; it++) { const mm = gs(i); if (Math.abs(mm - want(i)) < 0.1) break; sl[i] += (want(i) - mm) / 1000; } }
          } else { kc.sl = SLIDE.sl[side] && SLIDE.sl[side].length === SLIDE.n + 1 ? SLIDE.sl[side] : null; kc.mm.slide = [];
            if (kc.sl) for (const i of [9, 18, 27]) { const mm = gs(i); kc.mm.slide.push(+mm.toFixed(2));
              if (mm < want(i) - 1 || mm > want(i) + 2) { console.warn('cell: the measured slide of the ' + Sd + ' hand up its thigh no longer fits (' + mm.toFixed(1) + ' mm where ' + want(i).toFixed(1) + ' was fitted): measure SLIDE.sl again (lab/v11/fix/openingfix/tools/slide_fit.mjs); going without it'); kc.sl = null; break; } } } } }
      KNEEC.ready = true; }
    SWATC.ready = true; SWATC.mm = { palm: gapOf(/^LeftHand$/), hand: gapOf(/^LeftHand/), thumb: gapOf(/^LeftHandThumb/), index: gapOf(/^LeftHandIndex/), middle: gapOf(/^LeftHandMiddle/), ring: gapOf(/^LeftHandRing/), pinky: gapOf(/^LeftHandPinky/), curl: { ...SWATC.curl } }; }
  // ---- the table: where its head, eyes, chest and feet are, every 1/48 s
  const dt = 1 / 48, t0 = -1, n = Math.ceil((C.dur + 2) / dt) + 1, tab = { head: new Float32Array(n * 3), eyes: new Float32Array(n * 3), chest: new Float32Array(n * 3), hips: new Float32Array(n * 3), root: new Float32Array(n * 3), fl: new Float32Array(n), fr: new Float32Array(n), al: new Float32Array(n), ar: new Float32Array(n) };
  for (let i = 0; i < n; i++) { const tau = t0 + i * dt, d = poseCell(me, tau, cell);
    const h = rig.worldPos('Head', _v), q = rig.worldQuat('Head', _q); tab.head.set([h.x, h.y, h.z], i * 3); const e = _w.set(...EYE_LOCAL).applyQuaternion(q).add(h); tab.eyes.set([e.x, e.y, e.z], i * 3);
    const c = rig.worldPos('Spine2', _v); tab.chest.set([c.x, c.y, c.z], i * 3); const p = rig.worldPos('Hips', _v); tab.hips.set([p.x, p.y, p.z], i * 3); tab.root.set(d.root, i * 3);
    tab.fl[i] = rig.worldPos('LeftToeBase', _v).y; tab.fr[i] = rig.worldPos('RightToeBase', _v).y; tab.al[i] = rig.worldPos('LeftFoot', _v).y; tab.ar[i] = rig.worldPos('RightFoot', _v).y; }
  // where the fly lands (the candidate does not move until it wakes, so this is where the crown is for the whole of the flight): cell metres
  poseCell(me, C.land, cell); const land = { p: Lc(fromBone(rig, 'Head', onHelm(...FLY.P[0]))), n: fromBone(rig, 'Head', nAt(...FLY.P[0]), true), f: [Math.sin(cell.anchors.yawSeat), 0, Math.cos(cell.anchors.yawSeat)] };
  const headLand = { p: rig.worldPos('Head', V()).clone(), q: rig.worldQuat('Head', new THREE.Quaternion()).clone() };      // (the Head bone while it sits switched off)
  // v11 jaw10 jawcell4: (the tether is bound while the fine shell is on and the table is made: it finds its socket on the mesh)
  const tether = TETHER.on ? createTether(rig, cell, tau => poseCell(me, tau, cell)) : null;
  fineOn(false); rig.root.visible = wasVisible;
  const rd = (arr, x) => { const k = Math.floor(x), f = x - k, a = k * 3, b = a + 3; return [lerp(arr[a], arr[b], f), lerp(arr[a + 1], arr[b + 1], f), lerp(arr[a + 2], arr[b + 2], f)]; };
  const at = tau => { const x = clamp((tau - t0) / dt, 0, n - 1.001); return { head: rd(tab.head, x), eyes: rd(tab.eyes, x), chest: rd(tab.chest, x), hips: rd(tab.hips, x), root: rd(tab.root, x) }; };
  /** A short moving average: a camera may follow the figure without copying every bob of its walk. */
  const smooth = (name, tau, win = 0.5) => { let s = [0, 0, 0], m = 0; for (let k = -4; k <= 4; k++) { const w = 5 - Math.abs(k), p = at(tau + k * win / 8)[name]; s = [s[0] + p[0] * w, s[1] + p[1] * w, s[2] + p[2] * w]; m += w; } return [s[0] / m, s[1] / m, s[2] / m]; };
  // footfalls of the turn and of the walk: the instant a foot that was lifted stands flat again (its ankle back at standing height and its toe down; in mid swing the
  // toe passes low once, with the ankle still high, and that is not a step). These are the instants the sole is down, about a tenth of a second after the heel.
  // v11 openingfix: (they are the plan's own now: the two of the turn and those of the walk that fall inside the scene)
  const steps = exitPlan().steps.filter(q => q.t < C.dur).map(q => ({ t: +(T0 + q.t).toFixed(3), foot: q.foot }));
  steps.sort((a, b) => a.t - b.t);

  // ---- cameras ---------------------------------------------------------------------------------------------------------------------------------------------
  const scr = cell.anchors.screen(), sc = scr.center.toArray(), sn = scr.normal.toArray(), sf = cell.crt.focusPoint(V()).toArray(), doorL = [CELL.door.x, 1.2, CELL.hl];
  // The close set-up, used twice. First for the waking: low and close on its left side, a wide lens, the cell deep behind it, the door and its red lamp far off at the
  // left of the frame; it creeps in while the eyes strike, and gives a little ground as the hand goes up. After the call: the lamp behind it turns green, it rises and the
  // camera gives ground and tilts up with it; it turns and walks to the door, and the lens goes with it, down the cell behind its shoulder, slower than it walks, so that
  // it draws away into the lit doorway: the frame ends on the doorway, the figure in it, HALL 4 beyond. (The lamp over the door is dark by then: nothing is lit over its head.)
  // v11 openingfix: the same set-up and the same one move, re-composed for what the watcher found. (1) THE RISE: while it leans the lens tilts down with its sinking head and
  // gives a little ground, so that at the push its hands on its knees and the knees themselves are in the picture; it holds there through the first half of the way up, then
  // tilts up and gives ground with it. (2) THE LOOK BACK: when it has turned to the door the lens stands on the line from its head to the screen that called it, so the one
  // look over its shoulder is a look into the lens. (3) THE WALK: the lens was between its hips and its chest, a metre and a half behind ("a catwalk seen from the hips"): now
  // it rises to the height of its shoulders, falls further behind and looks level at its shoulder blades, so the helmet, the name on its back and the lit doorway are the
  // picture and the pelvis is at the foot of the frame; it ends, as before, on the figure in the doorway, HALL 4 beyond. (No lamp is lit over its head as it goes.)
  const R0 = A.rise[0], headBack = at(A.back[0] + 0.85).head, camBack = [0, 1, 2].map(i => headBack[i] + 0.70 * (sc[i] - headBack[i]) - (i === 1 ? 0.035 : 0));
  const UP0 = R0 + RISE.load, UP1 = R0 + RISE.up;      // the hips leave the bench .. the legs are straight
  const camPath = flightPath([[CUT.rise - 1, Wd([0.30, 0.93, -1.50])], [R0 - 0.1, Wd([0.30, 0.93, -1.50]), true], [UP0 - 0.1, Wd([0.47, 0.85, -1.74])], [UP0 + 0.5, Wd([0.52, 0.88, -1.82])], [UP1 + 0.3, Wd([0.52, 1.08, -1.94])],
    [A.pivot[0] + 0.45, Wd([0.48, 1.22, -1.97])], [A.back[0] + 0.6, camBack], [A.back[1] + 0.1, [camBack[0] - 0.01, camBack[1] + 0.01, camBack[2] + 0.02]], [A.walk + 1.5, Wd([0.36, 1.47, -1.36])], [C.dur, Wd([0.10, 1.50, 0.02])], [C.dur + 0.6, Wd([0.06, 1.50, 0.34])]]);      // v11 jaw10 jawcell7: fault 22: the walk's lens stands 0.3 m further to his left (x 0.36, 0.10, 0.06; it was 0.10, -0.22, -0.26): his head is on the door's dark jamb, not in the middle of the doorway
  const tiltPath = flightPath([[CUT.rise - 1, [1.25, 0, 0]], [R0, [1.25, 0, 0], true], [UP0 - 0.05, [0.86, 0, 0], true], [UP0 + 0.5, [0.94, 0, 0]], [UP0 + 0.72, [1.13, 0, 0]], [UP0 + 0.95, [1.27, 0, 0]], [UP1 + 0.05, [1.39, 0, 0]], [UP1 + 0.5, [1.50, 0, 0], true], [A.pivot[0], [1.50, 0, 0], true],
    [A.back[0] + 0.6, [1.53, 0, 0]], [A.walk + 0.5, [1.49, 0, 0]], [C.dur, [1.47, 0, 0]], [C.dur + 1, [1.47, 0, 0]]]);
  const closeCam = t => { const tau = t - T0, u = ramp(tau, R0 - 0.1, A.pivot[1], ease.sine), e = smooth('eyes', tau, 0.4), h = smooth('head', tau, 0.4), c = smooth('chest', tau, 0.6);
    const pos = camPath(tau);
    const subj = mix3(e, c, 0.3), dW = Wd(doorL), k = key(tau, [[CUT.rise, 0.18], [R0, 0.18], [A.rise[1], 0.12], [A.back[0], 0.16], [A.walk + 0.4, 0.22], [C.dur, 0.42]]);
    const lx = lerp(subj[0], dW[0], k), lz = lerp(subj[2], dW[2], k);
    // tilt: down with the lean, held through the push, up with the rise; then level on its shoulder blades
    const y = tiltPath(tau)[0] + O[1];
    // focus: the eyes while they are towards the lens, then the back of its helmet
    const turned = sm((tau - A.pivot[0]) / 0.9), focus = mix3(e, h, turned);
    return { pos, look: [lx, y, lz], focal: FOCAL_RISE, fstop: lerp(2.8, 3.5, u), focusOn: focus, sway: 0.003 }; };
  // The waking's own set-up: the same side and the same low height, nearer and a little longer in the lens, so that the head, the shoulders and the arm that
  // comes up are the picture; the door and its red lamp are at the left edge behind it. It creeps in while the eyes strike, and gives ground and tilts up as the hand goes up.
  const S_DOWN0 = SWAT.down[0];
  const wakeCam = t => { const tau = t - T0, e = smooth('eyes', tau, 0.5), h = smooth('head', tau, 0.5);
    const cr = ramp(tau, CUT.face - 0.2, SWAT.feel, ease.sine), back = ramp(tau, SWAT.feel, SWAT.hit - 0.05, ease.sine), rd = ramp(tau, S_DOWN0, S_DOWN0 + 0.9, ease.sine);
    const pos = Wd([0.12 - 0.07 * cr + 0.16 * back + 0.05 * rd, 1.0 + 0.02 * cr - 0.02 * back, -1.36 + 0.05 * cr - 0.14 * back - 0.04 * rd]);
    const dW = Wd(doorL), k = 0.065, lx = lerp(e[0], dW[0], k), lz = lerp(e[2], dW[2], k), y = lerp(e[1], h[1], 0.3) + 0.035 + 0.05 * back;
    return { pos, look: [lx, y, lz], focal: 28, fstop: 2.8, focusOn: e, sway: 0.003 }; };
  // v11 owner18 open3: (wideCam: the wide set-up's own lens, as it was in the shot's own line; IN_A, IN_REST: seconds of the scene at which the way in begins and is at rest)
  const IN_A = CELL_IN.from / 24, IN_REST = CELL_IN.rest / 24;
  // v11 holoentry: INTRO B'S ARRIVAL (nothing of this exists with intro B off): the lens comes in from 0.8 m outside on the beam's line. For the first half second the pane of obscured glass is lifted out (an open
  //   window: the bars and the room are seen through it; it is back before the window can be in a frame again), and the warm light in the air at the pane (the hologram scene's own window card, act/window.js,
  //   with no painted room) stands outside it and is gone as the lens reaches the pane: the same function of the lens's place on both sides of the cut.
  const heU = HE_ON ? { uLateHaze: { value: new THREE.Vector4(0, 0, 0, 1) }, uTrG: { value: HE_K.level }, uWin: { value: new THREE.Vector3(1, 0, 1) } } : null; let heCard = null, hePane = null;      // v11 holoentry
  const heArrive = x => { if (!HE_ON) return; if (!heCard) { heCard = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), heWindow(heU)); heCard.position.set(CELL.win.x, (CELL.win.y0 + CELL.win.y1) / 2, -CELL.hl - CELL.win.t - 0.045); heCard.frustumCulled = false; heCard.renderOrder = 7; heCard.name = 'cell-holoentry-card'; cell.group.add(heCard); hePane = cell.group.getObjectByName('cell-pane'); }      // v11 holoentry
    heCard.visible = x > -0.1 && x < 0.30; if (hePane) hePane.visible = !(x > -0.1 && x < 0.50); };      // v11 holoentry
  const wideCam = t => { const tau = t - T0, u = ramp(tau, CUT.wide - 0.4, CUT.screen + 0.6, ease.sine);
        return { pos: Wd([lerp(0.58, 0.46, u), lerp(2.02, 1.9, u), lerp(2.2, 1.62, u)]), look: Wd([lerp(-0.3, -0.12, u), lerp(1.0, 1.06, u), -1.6]), focal: lerp(17, 19, u), fstop: 4, focusOn: smooth('chest', tau), sway: 0.005 }; };
  // v11 jaw10 jawcell7: A TEST HOOK FOR STILLS AT MACRO RANGE: ?k={"cellMacro":n} gives every shot of the cell lens n of MACRO instead of its own (the pose, the light and the
  //   time are the shot's). Off (no key), nothing is changed.
  const MACRO = [null, { pos: Wd([-0.22, 1.02, 0.42]), look: Wd([-1.13, 0.80, -0.52]), focal: 58, fstop: 5.6, focusOn: Wd([-1.14, 0.88, -0.56]) },      // 1 the lead, its plug and socket, the bench's top (from the door side, over the bench)
    { pos: Wd([-0.08, 2.05, -1.25]), look: Wd([-0.48, 2.78, -2.42]), focal: 55, fstop: 5.6, focusOn: Wd([-0.5, 2.8, -2.6]) },                             // 2 the window: bars, glass, the dust in the shaft
    { pos: Wd([0.05, 1.50, -1.75]), look: Wd([-0.32, 1.52, -2.40]), focal: 75, fstop: 5.6, focusOn: Wd([-0.32, 1.52, -2.40]) }];                          // 3 the cold wall under the sill
  const macroN = (() => { try { if (typeof location !== 'undefined' && location.search) { const kk = new URLSearchParams(location.search).get('k'); return kk ? +(JSON.parse(kk).cellMacro || 0) : 0; } } catch (e) {} return 0; })();
  const shots = [
    // The flight's last leg (src/film/oner.js): in through the port and round the cell to the helmet; it ends close on the crown, the fly on it.
    // v11 r3 open2: (was flyCell: in by the door's port, with fadeIn: ONER.fade / 24. The lens comes in by the window now: src/open2/flight.js flyCellWindow, which begins where the opening flight ends)
    // v11 r3 open2 fly: (flyCellFly in place of flyCellWindow, in the line below)
    { name: 'cell_fly', a: T0, b: T0 + CUT.face, spp: 64, place: 'cell', cam: t => { const c = flyCellFly(t - T0, land); return { ...c, pos: Wd(c.pos), look: Wd(c.look), focusOn: Wd(c.focusOn) }; } },
    { name: 'cell_face', a: T0 + CUT.face, b: T0 + CUT.wide, spp: 64, place: 'cell', cam: wakeCam },
    // The whole cell from the door end, from above head height, a wide lens: the slit and its shaft at the far end, the figure small under it on its bench, its name on the
    // wall and under the name the screen. It strikes here, with the candidate in the frame: a screen in a room. A slow push.
    // v11 owner18 open3: (with no fly `cell_wide` begins CELL_IN.from frames into the scene, at the flight's join, and until CELL_IN.rest the lens is on its way in: src/open2/cellin.js flyIn,
    //   which ends at rest where the wide's own slow push begins. One shot, no cut. It was: a: T0 + CUT.wide, cam: wideCam alone.)
    { name: 'cell_wide', a: T0 + (NOFLY ? IN_A : CUT.wide), b: T0 + CUT.screen, spp: 64, place: 'cell', cam: t => { const tau = t - T0; heArrive(tau - IN_A); /* v11 holoentry */ if (!NOFLY || tau >= IN_REST) return wideCam(t);
        // (W0c: the wide set-up before its slow push begins, which is where the way in ends; Wt: the wide as it is now: its push's first 0.4 s ride on the way in)
        const W0c = wideCam(T0 + CUT.wide - 0.4), Wt = wideCam(t), c = flyIn(tau - IN_A, { dur: IN_REST - IN_A, endPos: Lc(W0c.pos), endLook: Lc(W0c.look), endFocal: W0c.focal, endFstop: W0c.fstop }), fo = mix3(Wd(c.focusOn), smooth('chest', tau), c.w);
        // v11 jaw10 jawcell7b: (s216..240 of the way in: the lens passed 2.2 m up and close before him, looking down his back: "a pale rounded mass" at s226..229. Over those frames it is
        //  carried up to 0.5 m further out before his knees and 0.3 m lower (a bump that is nothing at both ends: the join to the flight and the way's end are untouched), so that it
        //  looks at his visor and chest, not down on his shoulders. The way in itself, src/open2/cellin.js, is not touched.)
        { const q = clamp((tau - (HE_ON ? 226 : 216) / 24) / (24 / 24)) /* v11 holoentry: (with intro B the lens is still between the bars at s216: the bump begins ten frames later) */, bmp = Math.sin(Math.PI * q) ** 2; c.pos = [c.pos[0] + 0.5 * bmp, c.pos[1] - 0.3 * bmp, c.pos[2] + 0.1 * bmp]; }
        return { ...c, pos: add3(Wd(c.pos), sub3(Wt.pos, W0c.pos)), look: add3(Wd(c.look), sub3(Wt.look, W0c.look)), focal: c.focal + Wt.focal - W0c.focal, focusOn: fo, sway: W0c.sway * c.w }; } },
    // The screen, nearer, from beside the candidate's own line of sight: the steel housing, its bolts and its lead, the wall it hangs on; the call. A slow push.
    { name: 'cell_screen', a: T0 + CUT.screen, b: T0 + CUT.rise, spp: 56, place: 'cell', cam: t => { const tau = t - T0, u = ramp(tau, CUT.screen - 0.2, CUT.rise + 0.5, ease.sine), c = [sc[0] - 0.02, sc[1] - 0.045, sc[2]];
        return { pos: [c[0] + sn[0] * 1.5 - lerp(0.56, 0.5, u), c[1] - 0.05, c[2] + lerp(1.3, 1.2, u)], look: c, focal: 42, fstop: 4, focusOn: sf, sway: 0.0012 }; } },
    { name: 'cell_rise', a: T0 + CUT.rise, b: T0 + CUT.end, spp: 64, place: 'cell', cam: closeCam },
  ];
  /** Light levels of the cell for a shot at film time t (set on cell.params), and the exposure and grade the shot wants. */
  const look = (t, name) => { const P = cell.params, base = { shaftSoft: 0.10, shaft: 16, shaftHaze: 1.0, corridor: 60, corridorHaze: 0.2, corridorWall: 18, lamp: 2.4, lampHaze: 1.2, crt: 1.5, crtHaze: 0.15, bounce: 0.5, ambient: 0.8, glass: 5.5, env: 1.6, dust: 1, portGlass: 1, screenGain: 1, bars: 1, palm: 0, blade: 0, lockLight: 0, pass: -1, shaftSwing: 0, well: 26, wellHaze: 0.1 };      // v11 jaw10 jawcell4, jawcell5: (blade, lockLight: 0 in every shot but cell_rise)
    const close = { ev: -0.1, shaftHaze: 3.2, shaft: 12, ambient: 0.5, lamp: 3.0, crt: 1.8 };
    // v11 openingfix: cell_face: the open palm it looks into has the light its own lit shell throws back on it (cell.js palm). cell_fly. bars: the window's bars cast no shadow once the helmet is large in the frame (it was: the lamp behind the window grown from 0.10 to 0.34 m to
    // blur them, shaftSoft: 10 to 16 lamps side by side in a draft, a tartan on the dome; and still a faint one at 64 samples). mac: the macro is exposed two thirds of a stop
    // lower and the shaft is taken down with it (the bars took a fifth of its light): the dome is pale grey with a highlight, not a white field, and the cut to the
    // dark visor that follows does not flash (the frame's mean level went from 148 to 28 of 255 in one frame).
    const mac = sm((t - T0 - 3.5) / 1.1);
    // v11 jaw10 jawcell4: THE DOOR'S LIGHT IS A BLADE, NOT FOG. cell_rise keeps the levels it had (`close`: its contrast, the name on his back). What is added rides the door's
    //   own clock (cellState(tau).slide): one hard lamp low in the corridor (src/world/cell.js `blade`) that the sliding leaf uncovers, so that a hard edge of light travels
    //   over the floor and across him as the door opens, with the room's dust lit in it. No haze is added and nothing behind his head is made brighter.
    const riseLook = tau => { const s = cellState(tau).slide; return { ...close, ambient: close.ambient + RISE_LIGHT.fill * s /* v11 jaw10 jawcell6: what the lit floor throws back on his face */, blade: RISE_LIGHT.blade * sm(s / 0.12), dust: 1 + RISE_LIGHT.dust * s, lockLight: RISE_LIGHT.lock /* v11 jaw10 jawcell5: the lamp's light on its own door */ }; };
    const by = { cell_fly: { ev: lerp(-0.05, -0.8, mac), shaftHaze: 3.6, shaft: lerp(15, 8.5, mac), ambient: 1.0, bounce: 0.9, lamp: 2.6, portGlass: 0, bars: 1 - sm((t - T0 - 2.1) / 1.0) }, cell_face: { ...close, palm: PALM_KICK * sm((t - T0 - SWAT.show[0] - 0.1) / 0.45) * (1 - sm((t - T0 - SWAT.down[0]) / 0.5)) }, cell_wide: { ev: 0.0, shaftHaze: 4, shaft: 20, ambient: 1.5, bounce: 1.2, crt: 3, lamp: 1.0 },
      cell_screen: { ev: 0.05, shaftHaze: 1.6, ambient: 1.5, bounce: 0.6, crt: 1.6, crtHaze: 0.06, dust: 0.4, lamp: 0.12 }, cell_rise: close }[name] || { ev: 0 };
    // v11 jaw10 jawcell4: (cell_rise's levels ride the door: riseLook)
    if (name === 'cell_rise') Object.assign(by, riseLook(t - T0));
    // v11 jaw10 jawcell6: (the shadow that passes outside the window, with no wall screen: P.pass, and the pane dims a little as it goes by)
    if (NOTUBE && name === 'cell_wide') { const u = (t - T0 - WAIT.pass[0]) / (WAIT.pass[1] - WAIT.pass[0]); by.pass = u; by.shaftSwing = sm((t - T0 - WAIT.swing[0]) / (WAIT.swing[1] - WAIT.swing[0])); by.bounce = 1.2 + 0.5 * by.shaftSwing; /* v11 jaw10 jawcell7: the shaft moves off him; its pool's light back on him a little more */ if (u > 0 && u < 1) by.glass = 5.5 * (1 - 0.3 * Math.sin(Math.PI * u)); }
    // v11 owner18 open3: (on its way in the wide's levels come up from those the flight's last frame is joined to: cell_fly's at its first instant; every level is a number)
    if (NOFLY && name === 'cell_wide' && t - T0 < CUT.wide) { const w = sm((t - T0 - IN_A - 0.5) / (CUT.wide - IN_A - 0.7)), f0 = { ...base, ev: -0.05, shaftHaze: 3.6, shaft: 15, ambient: 1.0, bounce: 0.9, lamp: 2.6, portGlass: 0, bars: 1 }, f1 = { ...base, ...by }, o = {};
      for (const q in f1) o[q] = typeof f1[q] === 'number' && typeof f0[q] === 'number' ? lerp(f0[q], f1[q], w) : f1[q]; Object.assign(P, o); delete P.ev; return { exposure: o.ev || 0, grade: {} }; }
    Object.assign(P, base, by); delete P.ev; return { exposure: by.ev || 0, grade: name === 'cell_rise' ? { halation: 0.04 } : {} }; };      // v11 owner21 fixa: (cell_rise: the film's halation, 0.2, put a red-orange flare on three glints of a few frames each: the end of its name band as it rose, the edge of its helmet twice as it crossed the door's light)

  // ---- the fly ---------------------------------------------------------------------------------------------------------------------------------------------------
  const BEAM = cell.anchors.beam;      // (the way the window's light goes: the fly's shadow falls that way)
  const fly0 = createFly({ length: 0.014 }); cell.group.add(fly0.group); fly0.group.visible = false;
  // (it hangs in the cell's group: what it is given in world metres is handed on in the cell's own)
  const fly = { ...fly0, set: o => fly0.set(o.pos ? { ...o, pos: Lc(o.pos), shadow: o.shadow && o.shadow.at ? { ...o.shadow, at: Lc(o.shadow.at) } : o.shadow } : o) };
  const F = FLY, Pn = F.P, _m = new THREE.Matrix4(), _x = V(), _y = V(), _z = V(), _fq = new THREE.Quaternion();
  /** Where on the helmet it is at tau (the Head bone's frame, x and z), which way it faces there (radians from the bone's +z towards +x), how far it has walked. */
  const walkAt = tau => { let p = Pn[0], hd = 0.5, walk = 0, from = Pn[0];
    for (const [a, b, i] of F.darts) { const q = Pn[i], dx = q[0] - from[0], dz = q[1] - from[1], len = Math.hypot(dx, dz), want = Math.atan2(dx, dz);
      if (tau >= a - 0.14) hd = lerp(hd, want, sm((tau - (a - 0.14)) / 0.12));      // it turns on the spot, then runs
      if (tau >= b) { p = q; walk += len; from = q; continue; } if (tau > a) { const u = ease.inOut((tau - a) / (b - a)); p = [lerp(from[0], q[0], u), lerp(from[1], q[1], u)]; walk += len * u; } break; }
    return { p, hd, walk }; };
  const frameOn = (x, z, hd) => { const nL = nAt(x, z), nW = fromBone(rig, 'Head', nL, true), fW = fromBone(rig, 'Head', [Math.sin(hd), 0, Math.cos(hd)], true); _y.set(...nW).normalize(); _z.set(...fW); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.crossVectors(_y, _z);
    return { pos: fromBone(rig, 'Head', onHelm(x, z)), quat: _fq.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)).clone(), n: nW }; };
  const quatFor = (fwd, upv) => { _z.set(...fwd).normalize(); _y.set(...upv); _y.addScaledVector(_z, -_y.dot(_z)).normalize(); _x.crossVectors(_y, _z); return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); };
  const herm = (p0, v0, p1, v1, u, T) => { const u2 = u * u, u3 = u2 * u; return [0, 1, 2].map(k => (2 * u3 - 3 * u2 + 1) * p0[k] + (u3 - 2 * u2 + u) * T * v0[k] + (-2 * u3 + 3 * u2) * p1[k] + (u3 - u2) * T * v1[k]); };
  /** Set the fly for scene time tau (the rig must be posed for tau: its feet are on the helmet wherever the head is). ts = the sub-frame's own time, for its wings. */
  const flyAt = (tau, ts = tau) => {
    // v11 owner18 open3: (NOFLY: it is never there)
    if (NOFLY || tau < F.leave || tau > F.gone) { fly.set({ visible: false }); return null; }
    if (tau < F.land) {      // v11 openingfix: OVER the lens, on beyond the crown, and back down on it from the far side
      // (it came out from 3 cm UNDER the lens and crossed the frame a hand's breadth from it: for two frames a white bristling lump a third of the frame wide. Now it leaves
      //  over the top of the frame, goes on past the place it will land, turns, and comes down on the crown from the far side: it is in the picture only when it is
      //  nearly down, small and growing, its shadow on the dome before it.)
      // v11 r3 open2: (the lens the fly leaves is the new one's, and so is the lens that says which side of the crown is the far one: flyCellWindow in place of flyCell, in the two lines below)
      // v11 r3 open2 fly: (flyCellFly in place of flyCellWindow, in the two lines below)
      const T = F.land - F.leave, u = (tau - F.leave) / T, c0 = flyCellFly(F.leave, land), lf = nrm3(sub3(c0.look, c0.pos)), start = Wd(add3(add3(c0.pos, [0, FLY_IN.up0, 0]), [lf[0] * 0.02, lf[1] * 0.02, lf[2] * 0.02]));
      const end = frameOn(Pn[0][0], Pn[0][1], 0.5), c1 = flyCellFly(CELL_FLY.hold + 0.1, land), far = nrm3([land.p[0] - c1.pos[0], 0, land.p[2] - c1.pos[2]]), um = FLY_IN.um;
      const M = [end.pos[0] + far[0] * FLY_IN.past, end.pos[1] + FLY_IN.over, end.pos[2] + far[2] * FLY_IN.past], back = sub3(end.pos, M);
      const v0 = [lf[0] * (c0.speed + 0.5), lf[1] * (c0.speed + 0.5) + 0.3, lf[2] * (c0.speed + 0.5)], vM = [far[0] * 0.25 + back[0] * 1.6, -0.18, far[2] * 0.25 + back[2] * 1.6], v1 = [-end.n[0] * 0.16, -end.n[1] * 0.16, -end.n[2] * 0.16];
      const path = x => (x <= um ? herm(start, v0, M, vM, x / um, T * um) : herm(M, vM, end.pos, v1, (x - um) / (1 - um), T * (1 - um)));
      const hook = Math.sin(Math.PI * u) * Math.sin(2.2 * Math.PI * u) * (1 - sm((u - 0.55) / 0.3)), p = path(u), side = nrm3([lf[2], 0, -lf[0]]); p[0] += side[0] * 0.03 * hook; p[2] += side[2] * 0.03 * hook; p[1] += 0.008 * Math.sin(Math.PI * u) * Math.cos(3.1 * Math.PI * u);
      const e = 0.004, pa = path(Math.max(0, u - e)), pb = path(Math.min(1, u + e)), vel = sub3(pb, pa), settle = sm((u - 0.8) / 0.2);
      const ef = new THREE.Vector3(0, 0, 1).applyQuaternion(end.quat).toArray(), q = quatFor(mix3(nrm3([vel[0], vel[1] * 0.4, vel[2]]), ef, settle), mix3([0, 1, 0], end.n, settle)); q.slerp(end.quat, sm((u - 0.9) / 0.1));
      const hN = clamp((1 - u) * 6); fly.set({ pos: p, quat: q, t: ts, flying: 1 - sm((u - 0.93) / 0.07), walk: 0, shadow: { n: end.n, k: sm((u - 0.72) / 0.28), at: end.pos }, visible: true }); return { pos: p, flying: true, h: hN }; }
    if (tau < F.loop[0]) {      // on the crown: standing, running in darts, cleaning its forelegs; a flinch as it touches down
      const w = walkAt(tau), fr = frameOn(w.p[0], w.p[1], w.hd), since = tau - F.land, groom = Math.max(...F.groom.map(([a, b]) => sm((tau - a) / 0.09) * (1 - sm((tau - b + 0.09) / 0.09))));
      fly.set({ pos: fr.pos, quat: fr.quat, t: ts, flying: 0, walk: w.walk, groom, crouch: Math.exp(-since / 0.07) * 0.9 + 0.6 * sm((tau - (F.loop[0] - 0.06)) / 0.06), shadow: { n: fr.n, k: 1, light: BEAM }, visible: true }); return { pos: fr.pos, flying: false }; }
    if (tau < F.loop[1]) {      // up off the crown, round before its face, down on its brow
      const u = (tau - F.loop[0]) / (F.loop[1] - F.loop[0]), p = flyLoopAt(tau), e = 0.012, pa = flyLoopAt(Math.max(F.loop[0], tau - e)), pb = flyLoopAt(Math.min(F.loop[1], tau + e)), vel = nrm3(sub3(pb, pa)), w0 = walkAt(F.loop[0]), fa = frameOn(w0.p[0], w0.p[1], w0.hd), fb = frameOn(Pn[4][0], Pn[4][1], 0.15);
      const q = quatFor([vel[0], vel[1] * 0.35, vel[2]], [0, 1, 0]); if (u < 0.12) q.slerpQuaternions(fa.quat, q.clone(), sm(u / 0.12)); if (u > 0.86) q.slerp(fb.quat, sm((u - 0.86) / 0.14));
      // v11 r3 open2: (shine: the new animal's beating wings send back a fifth of their light while it hangs before the dark visor: src/open2/fly/cellfly.js `shine`)
      fly.set({ pos: p, quat: q, t: ts, flying: sm(u / 0.06) * (1 - sm((u - 0.94) / 0.06)), shadow: u < 0.5 ? { n: fa.n, k: 1 - sm(u / 0.12), at: fa.pos } : { n: fb.n, k: sm((u - 0.8) / 0.2), at: fb.pos }, visible: true, shine: 1 - 0.88 * sm(u / 0.2) * (1 - sm((u - 0.8) / 0.2)) }); return { pos: p, flying: true }; }
    if (tau < F.off) {      // on the brow: it stands, cleans its forelegs; and crouches to go
      const fr = frameOn(Pn[4][0], Pn[4][1], 0.15), since = tau - F.loop[1];
      fly.set({ pos: fr.pos, quat: fr.quat, t: ts, flying: 0, walk: 0, groom: sm((since - 0.14) / 0.08) * (1 - sm((tau - (F.off - 0.16)) / 0.08)), crouch: Math.exp(-since / 0.07) * 0.9 + 0.6 * sm((tau - (F.off - 0.07)) / 0.07), shadow: { n: fr.n, k: 1, light: BEAM }, visible: true }); return { pos: fr.pos, flying: false }; }
    // gone: up off the brow before the hand is there, past the lens and out of the frame
    // v11 openingfix: (it went at a point a third of a metre from the lens at 5 m/s2: ten frames of a smear at the edge that nobody could find: "it is not seen to get
    //  away". Now it comes off the brow as the hand lands and goes for the lens' left shoulder (FLY_OUT, from the lens): out from before the helmet and across the dark
    //  of the cell to the left edge of the frame, pale against it (in this light its wings are what is seen of it), growing: seven frames in the picture, clear of the hand.)
    { const fr = frameOn(Pn[4][0], Pn[4][1], 0.15), k = tau - F.off, cam = wakeCam(T0 + F.off).pos, to = nrm3(sub3([cam[0] + FLY_OUT[0], cam[1] + FLY_OUT[1], cam[2] + FLY_OUT[2]], fr.pos)), s = 0.9 * k + 3.2 * k * k;
      const wob = [0.012 * Math.sin(31 * k), 0.009 * Math.sin(23 * k + 1), 0.012 * Math.cos(27 * k)], p = [fr.pos[0] + fr.n[0] * 0.035 * sm(k / 0.06) + to[0] * s + wob[0] * sm(k / 0.1), fr.pos[1] + fr.n[1] * 0.035 * sm(k / 0.06) + to[1] * s + wob[1] * sm(k / 0.1), fr.pos[2] + fr.n[2] * 0.035 * sm(k / 0.06) + to[2] * s + wob[2] * sm(k / 0.1)];
      fly.set({ pos: p, quat: quatFor(to, [0, 1, 0]), t: ts, flying: 1, shadow: { n: fr.n, k: 1 - sm(k / 0.06), at: fr.pos }, visible: true }); return { pos: p, flying: true }; } };
  const nrm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  land.track = tau => { const w = walkAt(Math.max(tau, F.land)), v = V().set(...onHelm(w.p[0], w.p[1])).applyQuaternion(headLand.q).add(headLand.p); return Lc([v.x, v.y, v.z]); };
  /** The swatting hand against the helmet, measured on the meshes as they are posed for film time t: mm between their nearest points (negative: that deep inside). */
  const contacts = (t, step = 3) => { fineOn(true); poseCell(actor, t - T0, cell); rig.root.updateMatrixWorld(true); const g = gap(handInHead(/^LeftHand/, step), cap, 0.06), pl = gap(handInHead(/^LeftHand$/, step), cap, 0.06), ar = gap(handInHead(/^LeftForeArm$/, step + 1), cap, 0.08); fineOn(false);
    return { hand: g.none ? null : +g.mm.toFixed(2), palm: pl.none ? null : +pl.mm.toFixed(2), forearm: ar.none ? null : +ar.mm.toFixed(1) }; };

  // sound: what happens when (film time): the fly (its wings from the first frame until it lands, again while it hangs before the face, and again as it goes), its landings, each eye as it strikes, the neck,
  // the hand on the helmet, the screen's tone and its writing, the call marked, the lamp's relay, the latch, the door, the motor of the rise
  const cues = [{ t: T0, b: T0 + C.land, type: 'fly' }, { t: T0 + C.land, type: 'land' }, { t: T0 + CELL_WAKE.eye1, type: 'strike' }, { t: T0 + CELL_WAKE.eye2, type: 'strike' }, { t: T0 + CELL_WAKE.head[0], type: 'servo' },
    { t: T0 + LOOP.off, b: T0 + LOOP.on, type: 'fly' }, { t: T0 + LOOP.on, type: 'land' },
    { t: T0 + SWAT.up, b: T0 + SWAT.hit, type: 'servo' }, { t: T0 + FLY.off, b: T0 + FLY.gone, type: 'fly' }, { t: T0 + SWAT.hit, type: 'swat' }, { t: T0 + C.screen, type: 'tone' }, { t: T0 + C.notice, type: 'print' }, { t: T0 + C.noticeDone, type: 'chime' },
    { t: T0 + C.lamp, type: 'relay' }, { t: T0 + C.latch, type: 'latch' }, { t: T0 + C.door[0], b: T0 + C.door[1], type: 'door' }, { t: T0 + A.rise[0] + 0.2, b: T0 + A.rise[1], type: 'servo' }];
  // v11 owner18 open3: (with no fly the sound's sheet has no wings, no landing, no swat and no servo of the swatting arm)
  if (NOFLY) for (let i = cues.length - 1; i >= 0; i--) if (['fly', 'land', 'swat'].includes(cues[i].type) || (cues[i].type === 'servo' && Math.abs(cues[i].t - (T0 + SWAT.up)) < 1e-6)) cues.splice(i, 1);
  if (macroN > 0 && MACRO[macroN]) for (const sh of shots) { sh.cam = () => ({ ...MACRO[macroN], sway: 0 }); }      // v11 jaw10 jawcell7: (the macro lens, see MACRO)
  return { T0, shots, duration: C.dur, track: t => at(t - T0), trackTau: at, smooth, steps, cues, look, fly, flyAt, landing: land, contacts, swat: SWATC, knee: KNEEC,
    // v11 jaw10 jawcell4: (tether.update: the lead follows the pose, every sub-frame)
    tether,
    pose: (t, dir) => { const tau = t - T0, d = poseCell(actor, tau, cell, dir); flyAt(tau, tau); if (tether) tether.update(tau); return d; }, direction: t => cellDirection(t - T0, cell, CELL_ACT.walkV, actor.seed || 3),
    shotAt: t => { for (let i = shots.length - 1; i >= 0; i--) if (t >= shots[i].a) return shots[i]; return shots[0]; } };
}
