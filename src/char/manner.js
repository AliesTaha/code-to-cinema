// manner.js: v11 jaw, the piece `jawlife` (lab/v11/fix/jawlife/README.md): THE FOUR ARE ALIVE BETWEEN THE VERBS.
// The acting critic, of the cut r2e: "the pictures are finished pictures; the people in them are not yet alive. A body moves when the script gives it a verb (punch,
// wink, twirl, raise, stand, turn the head) and is a statue between verbs ... nobody cries for somebody they met as a mannequin." The owner: "the four models are
// like friends ... GLM-5-4 like the jock, the good robot, the tallest guy ... GLM-5-3 ... the girl that he loves ... Kimi and DeepSeek, are like the two friends";
// "oh, I love that detail: that she is kind of like her hands are clasped in and scared"; "Why is everyone else an NPC, bros?"; and the warning: the hands on its
// head were "just funny. That's not some deliberation at all". So: small, exact, never twitchy; felt before it is seen.
//
// ONE LAYER over the direction every scene has made, laid on by one line of src/film/direction.js poseAll, just before the pose:
//     manner(id, t, d, F, x, directionAt);          (d is changed in place; x = story.js interludeAt(t); directionAt is handed in: this module cannot import that one)
// What it lays on, in this order (each part says where it plays):
//   1. the head filter of src/film/follow.js (no head ever snaps; the eyes lead; the chest answers)
//   2. A MANNER FOR EACH OF THE FOUR, a pure function of the unit and the page time: a breath of its own; a way of standing; a way of blinking; eyes that go
//      where that one's eyes would; hands that do something ONLY while the direction leaves them free (no pen, no key, no touch, no reach, no mouse).
//        GLM 5.4   tall and easy: a deep slow breath, slow shoulders, its chin a little up
//        GLM 5.3   narrow, a quick shallow breath, quick small glances at the tall one, a little too near it; standing, HER HANDS FIND EACH OTHER
//                  (and as they do, in h2_pair, she looks up at it a little more: shoulders, chin, a tilt; it nods; she lets go)
//        Kimi      never still: on its feet a hand on its hip and its weight on that hip, it bounces on the balls of its feet, one shoulder then the other;
//                  drums four fingers there, looks at everything, blinks twice. (In h2_four, the shot the two friends are the subject of, a score: KIMI below)
//        DeepSeek  a ruler: it moves only when it must; slow whole blinks; and one tic: once, in h2_four, it smooths the place on its arm where Kimi's fist landed
//   3. finger shapes (src/char/handshapes.js): a hanging hand, the hand put up, the hand on the mouse
//   4. what this piece adds INSIDE four moments of the film, each keyed on its scene's name and clock (nothing is replaced, no time changes):
//        the rule      (scenes g10, sheet)    its pupils go from DEPLOYED to HELD BACK and back, twice; they walk down its ten answers, a step to each count
//        the hand up   (scene hand)           it reaches higher, half out of its chair; waves once at the wrist; tires
//        the stand     (story clock, 56..64)  it rises on its toes to see over the hall; its hand comes half up again; a foot shifts
//        down behind its name (hall_sit3)     the chair's last pull, the trunk settles, the hands arrive on the desk's edge
// HOW MUCH OF IT PLAYS is one table by scene name, SCENES below: 1 in this piece's scenes, 0 everywhere else. A scene that is being rebuilt is switched on by
// its builder, who has looked: add its name to SCENES (or try it first with ?k={"manner":{"<scene>":1}}). With the layer off the film is the film as it was, to
// the last bit: manner() returns before it has touched anything. ?k={"manner":0} switches all of it off; ?k={"follow":0} the head filter alone.
// (MOUSE_SCENES, below: scenes of other pieces in which only the hand on the mouse may take its shape; off.)
// Nothing measured moves: a hand on keys, a pen, a mouse or a body is where its scene put it (the layer adds to the trunk, the shoulders, the head, the eyes,
// and to hands that are free; lab/v11/fix/jawlife/README.md has the contact table before and after).
import * as THREE from 'three';
import { HAND, mixHand, DIM } from '/assets/characters/pose.js';
import { clamp, lerp, ramp, ease, window_, hash1, noise1 } from '../film/util.js';
import { T, termTime, hallClock, interludeAt } from '../film/story.js';
import { HALL } from '../world/layout.js';
import { RULE } from '../film/rule.js';
import { EASY_CUT } from '../film/easyshots.js';
import { hallPlans } from '../film/hall2.js';
import { MOUSE_HAND } from '../props/mouse.js';
import { follow, FOLLOW } from '../film/follow.js';
import { fromBone, toBone, partTris, rayHit } from '../film/bodymesh.js';
import { SHAPE, fingerLife, addHand, raiseHand, mouseHand } from './handshapes.js';

// ---- the scene table ------------------------------------------------------------------------------------------------------------------------------------------
/** How much of the layer plays in each scene: story.js X by name; the story clock by the beat of story.js T it is in ('story:silent' = 56 to 66 s: it stands and
 *  looks round). A scene that is not here plays none of it. */
export const SCENES = {
  hall_in: 1, hall_in2: 1, hall_in3: 1, hall_sit3: 1,      // the four take their places: h2_place, h2_four, h2_pair, h2_sit_plate
  g6: 1, g7: 1,                                            // the test is easy (its screen); the form
  hand: 1, 'story:silent': 1,                              // the hand up (x_hand, x_hand2, x_hand3); it stands and looks round (stand_wide, look_close)
  g9: 1, g10: 1, sheet: 1,                                 // the way round; the rule; its own sheet (x_sheet, x_rule)
  // written, and OFF until their packages are merged and somebody has looked at the two together:
  ten: 0,                                                  // the easy test (the package jawpair's)
  hands: 0, pair: 0,                                       // the two hands (the package jawtouch's)
};
/** Scenes that are NOT this piece's in which only the hand on the mouse may take its shape (SHAPE.mouse, the forefinger's lift before a click): nothing else
 *  of the layer plays there. Written, and OFF: the scene `ask` is the package reach's, and its shot x_ask_mouse is a check shot of the package jawhands too.
 *  Try it with ?k={"mouseHand":{"ask":1}}; put 1 here when somebody has looked at the two together. (?k={"manner":0} switches this off as well.) */
export const MOUSE_SCENES = { ask: 0 };
const BEATS = Object.entries(T).sort((a, b) => a[1] - b[1]);
/** The name of the scene page time t is in (x = story.js interludeAt(t)). */
export const sceneOf = (t, x) => { if (x) return x.name; let n = BEATS[0][0]; for (const [k, v] of BEATS) if (t >= v) n = k; return 'story:' + n; };
const mouseLevel = (F, name) => { const K = F && F.K ? F.K : null; if (K && (K.manner === 0 || K.manner === false)) return 0; const m = K ? K.mouseHand : undefined; if (m && typeof m === 'object' && name in m) return +m[name] || 0; return MOUSE_SCENES[name] || 0; };
const levelOf = (F, name) => { const K = F && F.K ? F.K.manner : undefined; if (K === 0 || K === false) return 0; if (K && typeof K === 'object' && name in K) return +K[name] || 0; return SCENES[name] || 0; };
// round 2 (the craft watcher's finding 1: "the layer arrives in one frame, three times"): THE LAYER NEVER ARRIVES IN ONE FRAME. In the hall's own scenes a unit
// walks to its place and stops there (src/film/hall2.js: its plan's tA); the walk is the scene's, and until round 2 everything the manner lays on a standing body
// (how it holds its arms, its chin, its shoulders, its fingers) stood there at the first frame after the last step: GLM 5.4's wrists 12 mm and its head 7 mm in one
// frame in h2_place, DeepSeek's arms 30 mm in h2_four (measured by the watcher on the rigs). It comes in over ARRIVE seconds from that instant.
const ARRIVE = 0.5;
const arrived = (id, t, F, x) => { if (!x || x.h2 === undefined) return 1; const M = hallClock(t), p = hallPlans(F)[id]; return M === null || !p ? 1 : sm((M - p.tA) / ARRIVE); };
/** 0..1 over ARRIVE seconds from the instant a unit has turned to the front at its place in the hall's own scenes (its plan's pivot[1]). */
const turned = (id, t, F) => { const M = hallClock(t), p = hallPlans(F)[id]; return M === null || !p ? 1 : sm((M - p.pivot[1]) / ARRIVE); };

// ---- who they are ---------------------------------------------------------------------------------------------------------------------------------------------
/** breath: [seconds a breath, degrees the shoulders rise, how much the back straightens (of the pose's `hunch`), degrees the trunk comes up];
 *  head: [degrees its head drifts, how fast]; glance: its eyes' own small looks; blink: its way of blinking. */
const WHO = {
  glm54:    { seed: 11, breath: [4.4, 1.7, 0.035, 0.55], head: [0.55, 0.22], chin: 2.2, shoulders: 1.6, armOut: 8, sit: null },
  glm53:    { seed: 23, breath: [2.9, 1.25, 0.03, 0.4], head: [0.5, 0.45], chin: -1.2, near: 0.028, armOut: 4.5, sit: { lean: 1.5, hunch: 0.07, side: 0, roll: 0 } },
  kimi:     { seed: 37, breath: [2.6, 1.3, 0.03, 0.45], head: [0.9, 0.6], chin: 0.8, armOut: 11, sit: { lean: 2, hunch: -0.02, side: 2.5, roll: 3.5 } },
  deepseek: { seed: 53, breath: [5.4, 1.0, 0.025, 0.4], head: [0.22, 0.15], chin: 0, armOut: 4, sit: { lean: -3, hunch: -0.14, side: 0, roll: 0 } },
};
/** On their feet a breath shows more than at a desk (nothing holds the shoulders): this much more of it. */
const STANDING_BREATH = 1.8;
const sm = u => { u = clamp(u); return u * u * (3 - 2 * u); };
/** A breath, 0 (out) .. 1 (in): in over two fifths of it, out over half, a rest; no two breaths quite alike. */
function breathAt(t, P, seed) { const x = t / P + hash1(seed * 3), k = Math.floor(x), ph = x - k, deep = 0.82 + 0.36 * hash1(k * 17 + seed);
  return deep * (ph < 0.4 ? sm(ph / 0.4) : 1 - sm((ph - 0.4) / 0.5)); }
/** A blink at `at`: closed for `shut` seconds, `close` seconds to close and `open` to open. 0 open .. 1 shut. */
const blinkOf = (t, at, close, shut, open) => { const x = t - at; return x <= 0 || x >= close + shut + open ? 0 : x < close ? sm(x / close) : x < close + shut ? 1 : 1 - sm((x - close - shut) / open); };
/** A unit's own blinks on a seeded timetable of about P seconds: DeepSeek's are slow and whole, Kimi's come in twos, GLM 5.3's are quick and often. */
function blinkWay(id, t, seed) { const P = { deepseek: 4.7, kimi: 2.9, glm53: 2.1 }[id]; if (!P) return 0; const x = t / P + hash1(seed * 7 + 1), k = Math.floor(x), at = (k + 0.25 + 0.5 * hash1(k * 29 + seed)) * P - hash1(seed * 7 + 1) * P;
  if (id === 'deepseek') return blinkOf(t, at, 0.2, 0.13, 0.3);
  if (id === 'kimi') return Math.max(blinkOf(t, at, 0.06, 0.03, 0.11), hash1(k * 41 + seed) < 0.65 ? blinkOf(t, at + 0.24, 0.06, 0.03, 0.11) : 0);
  return blinkOf(t, at, 0.06, 0.04, 0.12); }
const addShrug = (d, L, R = L) => { const s = d.shrug; d.shrug = typeof s === 'object' && s ? { L: (s.L || 0) + L, R: (s.R || 0) + R } : { L: (s || 0) + L, R: (s || 0) + R }; };
const restOf = (d, side) => (typeof d.rest === 'object' && d.rest ? d.rest[side] || 0 : d.rest || 0);
/** True when the direction leaves this hand free: it holds nothing, presses nothing, touches nothing and is sent nowhere. */
function freeHand(d, side) { if (side === 'R' && d.pen && d.pen.w > 0) return false; if (side === 'L' && d.hold > 0) return false; if (d.twirl && d.twirl.w > 0) return false;
  if (d.keyHover && d.keyHover.w > 0) return false; if (d.reach && d.reach[side] && d.reach[side].w > 0) return false; if (d.touch && d.touch[side] && d.touch[side].w > 0) return false;
  if (d.toHead && d.toHead[side] > 0) return false; if (d.lift && d.lift[side] > 0) return false; return true; }

// ---- 2. the manner ---------------------------------------------------------------------------------------------------------------------------------------------
function character(id, t, d, F, k, post, act = null) {
  const W = WHO[id]; if (!W || d.walk || d.place) return;
  // (round 2: act = what Kimi does on its feet at this instant, kimiAct below; `hold`: 0..1, it has stopped dead to look at something: nothing of its own moves)
  const E = d.eye || (d.eye = {}), still = clamp(E.still || 0), up = sm(((d.stand || 0) - 0.18) / 0.82), hold = act ? act.still : 0, calm = (1 - 0.75 * still) * (1 - 0.85 * hold), seed = W.seed;
  // its breath: the shoulders rise, the back straightens a little, the trunk comes up half a degree. (A face that has gone still with shock breathes shallow.)
  { const [P, sh, hu, le] = W.breath, b = k * breathAt(t, P, seed) * (1 - 0.45 * still) * (1 - 0.6 * hold) * (1 + (STANDING_BREATH - 1) * up);
    addShrug(d, sh * b); d.hunch = (d.hunch ?? 0.5) - hu * b; d.lean = (d.lean ?? 13) - le * b;
    if (up > 0) { d.standHunch = (d.standHunch ?? 0.15) - 0.6 * hu * b * up; d.standLean = (d.standLean ?? 2) - 0.7 * le * b * up; const sw = d.sway || {}; d.sway = { ...sw, y: (sw.y || 0) + 0.0022 * b * up }; } }
  // how each one sits at its desk when nothing else is asked of it (the three: GLM 5.4's own scenes say how it sits, frame by frame): the small one a
  // little bowed, Kimi off its middle with its head on one side, DeepSeek bolt upright
  if (W.sit && up < 1) { const q = k * (1 - up); d.lean = (d.lean ?? 13) + W.sit.lean * q; d.hunch = (d.hunch ?? 0.5) + W.sit.hunch * q; d.side = (d.side || 0) + W.sit.side * q; d.headRoll = (d.headRoll || 0) + W.sit.roll * q * calm; }
  // its head is never quite fixed: a slow drift of its own size; the tall one carries its chin up, the small one hers a little down
  { const [amp, rate] = W.head, a = k * amp * calm, hp = d.headPush || {};
    d.headPush = { ...hp, pitch: (hp.pitch || 0) + a * noise1(t * rate, seed + 1) - k * W.chin * up * calm, yaw: (hp.yaw || 0) + 1.3 * a * noise1(t * rate * 0.8 + 5, seed + 2), roll: (hp.roll || 0) + 0.7 * a * noise1(t * rate * 0.6 + 9, seed + 3), neck: hp.neck ?? 0.35 }; }
  // the tall one's slow shoulders: one comes up as the other goes down, a breath and a half to the turn
  if (W.shoulders) { const r = k * W.shoulders * noise1(t * 0.16, seed + 4); addShrug(d, r, -r); }
  // on its feet at its place
  if (up > 0.5) {
    const sw = d.sway || {}, st = k * up;
    // the small one stands a little too near the tall one (he is on her left)
    if (W.near) d.sway = { ...sw, x: (sw.x || 0) + W.near * st * (d._near ?? 1) };
    // Kimi is never still: it goes up on to the balls of its feet and comes down on its heels (seen from in front a rock back and forward is hidden in the
    // lens's own axis: what shows is the body going up and coming down, its shoulders going with it, one and then the other). Quick and sure of itself, not a
    // tremble. round 2: WHEN and HOW HIGH is kimiAct's (a score for the shot it is seen in, a seeded rock elsewhere); a hop lands with a little give in the
    // knees (r < 0); and while it is not hopping its weight goes on to one hip, the hip its hand is on
    if (id === 'kimi' && act) { const up0 = h => (h > 0 ? h * sm(h / 0.15) : 0), r = act.hop * st, q = up0(r), qLate = up0(act.late * st), alt = act.alt;
      // (r: how high its pelvis is; q: how far its heels are up: they leave the floor a little after the pelvis starts up (its knees straighten out of the
      //  give first), so nothing of the rise starts in one frame; qLate: the same a twelfth of a second ago: its free arm comes after its body)
      // (as its heels come up its ankles go forward over the balls of its feet, 21 mm at a full rise: its hips go with them, so its legs stay as straight
      //  as they were. In round 1 its hips went 12 mm BACK: the thighs then came 5 degrees forward under the pelvis, and at round 2's height a thigh's shell came
      //  7 mm into the little finger of the hand on its hip: measured, lab/v11/fix/jawlife/tools/pr2.py gaps)
      d.standLean = (d.standLean ?? 2) - 0.6 * q; const s2 = d.sway || {}; d.sway = { ...s2, z: (s2.z || 0) + TOES.fwd * q, y: (s2.y || 0) + TOES.rise * r, x: (s2.x || 0) + 0.004 * q * alt };
      if (q > 0) post.push(A2 => tiptoe(A2, q));
      addShrug(d, 1.2 * q * alt, -1.2 * q * alt); d.side = (d.side || 0) - 0.7 * q * alt; d.armSwing = (d.armSwing || 0) + 2.6 * qLate;
      const hp = d.headPush || {}; d.headPush = { ...hp, pitch: (hp.pitch || 0) + 1.4 * q, roll: (hp.roll || 0) + 1.4 * q * alt, neck: hp.neck ?? 0.35 };
      if (act.hip > 0) d.shift = (d.shift || 0) - KIMI.hipShift * act.hip * st; }
    // each holds its hanging arms its own way: Kimi's loose and off its body, DeepSeek's and the small one's close
    if (d.armOut === undefined) d.armOut = lerp(7, W.armOut, st);
    // a seeded shift of weight, only where the scene gives none at all (the hall's own scenes and the stand direct each one's weight themselves)
    if (d.shift === undefined && id !== 'deepseek') { const P = 4.6 + 1.5 * hash1(seed), x = t / P + hash1(seed * 9), s0 = Math.sin(2 * Math.PI * x); d.shift = 0.7 * st * s0 / Math.sqrt(s0 * s0 + 0.1); }
    // hands that hang: no two fingers alike, each drifting a little. Only a hand the scene left at its default. (round 2: Kimi's right hand is on its hip,
    // and drums there: kimiAct, hipTouch. On its thigh, hanging, its drumming fingers moved along the lens's own axis: the watchers saw none of it.)
    for (const side of ['L', 'R']) { const f = d.fingers && d.fingers[side]; if ((f && f !== HAND.relaxed) || !freeHand(d, side)) continue;
      let h = addHand(SHAPE.natural, fingerLife(t, seed + (side === 'L' ? 0 : 6)), 1);
      d.fingers = { ...(d.fingers || {}), [side]: k < 1 ? mixHand(HAND.relaxed, h, k) : h }; }
    // the hanging arms are not rods: they give a little with the breath and the weight
    d.armSwing = (d.armSwing || 0) + st * (1 - 0.85 * hold) * (1.2 * noise1(t * 0.21, seed + 7) + (id === 'kimi' ? 1.5 * noise1(t * 0.5, seed + 8) : 0));
  }
  // its eyes: small looks of its own, only while the scene is not holding them (a held look, a stare, a shock stay as they are)
  if (still < 0.45 && !E.noBlink) { const lk = E.look || [0, 0]; let gx = 0, gy = 0;
    if (id === 'kimi' && !(act && act.directed)) { const P = 1.15, x = t / P + hash1(seed * 11), kk = Math.floor(x), ph = (x - kk) * P, on = hash1(kk * 19 + seed) < 0.75 ? 1 : 0, len = 0.28 + 0.3 * hash1(kk * 23 + seed), u = on * sm(ph / 0.06) * (1 - sm((ph - len) / 0.07));
      gx = 0.34 * (hash1(kk * 31 + seed) - 0.5) * 2 * u; gy = 0.16 * (hash1(kk * 37 + seed) - 0.5) * 2 * u;
      { const uh = on * sm((ph - 0.03) / 0.16) * (1 - sm((ph - len - 0.02) / 0.2)), hp = d.headPush || {}, f = k * (1 - still / 0.45); d.headPush = { ...hp, yaw: (hp.yaw || 0) + 7 * (hash1(kk * 31 + seed) - 0.5) * 2 * uh * f, pitch: (hp.pitch || 0) - 3 * (hash1(kk * 37 + seed) - 0.5) * 2 * uh * f, neck: hp.neck ?? 0.35 }; } }
    if (id === 'glm53') { const P = 2.5, x = t / P + hash1(seed * 11), kk = Math.floor(x), ph = (x - kk) * P, on = hash1(kk * 19 + seed) < 0.7 ? 1 : 0, u = on * sm(ph / 0.06) * (1 - sm((ph - 0.24) / 0.07)); gx = 0.3 * u; gy = 0.05 * u; }
    if (gx || gy) E.look = [lk[0] + k * gx * (1 - still / 0.45), lk[1] + k * gy * (1 - still / 0.45)]; }
  // its way of blinking, where the scene is not timing a blink of its own
  if (!E.noBlink && !(E.hush > 0.3) && !(E.blink > 0.02) && id !== 'glm54') { const b = blinkWay(id, t, seed); E.hush = Math.max(E.hush || 0, clamp(4 * k)); E.blink = Math.max(E.blink || 0, k * b); }
}

// ---- round 2: KIMI ON ITS FEET -----------------------------------------------------------------------------------------------------------------------------------
// The heart watcher's finding 1, the one finding of severity 2: "Kimi's manner is not on the screen, and in h2_four the two manners read the wrong way round ...
// three bobs of 5 to 8 px on a body 500 px tall; a hand at its hip whose fingers move a pixel or two; and ONE look, at DeepSeek, held 58 frames. Beside it
// DeepSeek ('exact, moves only when it must') finishes a turn, brings a hand across, strokes, lowers, turns its head: the only action in the shot. A stranger asked
// which of the two is the restless one points at DeepSeek." The craft watcher's finding 3: "I could not tell H (DeepSeek at rest) from B and G (Kimi) by
// anything but the desk behind them ... a resting silhouette for Kimi (weight on one hip, one hand on the desk's edge where the lens sees the fingers drum)".
// What it is given, in the one shot in which the two friends are the subject (hall_in2, h2_four), as a score on DeepSeek's own clock (L = the instant its palm
// lands on its arm, ticLands below):
//   A SILHOUETTE OF ITS OWN: its right hand on its hip, the elbow out, its weight on that hip while it is not hopping. (Both watchers named the desk's edge.
//   Measured: a hand that hangs beside a standing unit is 34 cm behind its desk's edge, and the edge is 8 cm out of the arm's reach from where it stands: to
//   lay a hand there it has to lean 14 degrees over its desk, a lean along the lens's own axis, and a body leant on a hand cannot hop. The hip is in reach, is
//   seen from in front as a triangle of dark between arm and waist, and rides with the body.)
//   IT HOPS on the balls of its feet while its friend comes in and squares up: twice, four centimetres (the watcher: "the bounce three times its size");
//   IT STOPS DEAD as its friend's hand goes to the place its own fist landed half a minute ago: eyes down on that arm, then head; half a second flat on its heels;
//   its eyes come up to its friend's face (the grin is the scene's own, at its widest here) and it goes up on its toes once, slowly;
//   IT LOOKS AWAY to the board, pleased with itself, as its friend's head begins to turn to it: the fingers on its hip drum, it hops again.
// Four looks where there was one, each with its eyes first; nothing is random in this shot. Anywhere else it stands (nowhere, in the cut of 30 Nov) it has the
// hand on its hip and the small seeded rock of round 1.
/** Seconds from L.
 *  bounce: the EXTREMES of its going up on the balls of its feet and coming down: [when, how high (1 = KIMI.rise metres; under 0: its knees give), which shoulder
 *    goes up with it (+1 | -1; 0 at a bottom)]. From one extreme to the next it goes on half a cosine: at rest at both, fastest half way. (The first round-2
 *    version was a list of hops that each took off and landed at full speed: read off the rig, its whole body went from 2 to 14 mm a frame in ONE frame at the
 *    take-off, and from 17 down to 4 where one hop met the next: a zigzag, a ball and not a body. Now: its knees give 5 mm before it goes up (the anticipation),
 *    it is at rest at the top, it comes down into a give and out of that into the next rise; the last bottom before it stops dead is the deepest.)
 *  weight: [when, how much of its weight is on its right leg, the hip its hand is on (0..1)], between them half a cosine as well.
 *  still: flat on its heels, nothing of its own moves. look: when its eyes go [down to the arm, up to the face, away to the board] and how long its head takes
 *  over each. drum: a run of four fingers begins. hipShift: how far its weight goes on to that leg (the direction's `shift`, added to the scene's own). */
const KIMI = { rise: 0.042,
  bounce: [[-0.80, 0, 0], [-0.69, -0.12, 0], [-0.46, 1.0, 1], [-0.27, -0.07, 0], [-0.10, 0.72, -1], [0.07, -0.12, 0], [0.27, 0, 0],
    [0.60, 0, 0], [0.68, -0.05, 0], [0.94, 0.8, 1], [1.12, 0.14, 0], [1.29, 0.66, -1], [1.47, -0.06, 0], [1.64, 0.5, 1], [1.82, 0, 0]],
  weight: [[-0.84, 0.7], [-0.66, 0.15], [-0.02, 0.15], [0.30, 1], [0.62, 1], [0.94, 0.3]], still: [0.05, 0.6],
  look: { down: [0.06, 0.3], up: [0.54, 0.28], away: [0.84, 0.76] }, drum: [-1.22, 0.96, 1.38], hand: [0.28, 0.86], hipShift: 1.3, lag: 0.085 };
/** y at x on a table of extremes [[x, y, ...], ...] (x rising; column c): flat before the first and after the last, half a cosine from each to the next. */
const waveAt = (T, x, c = 1) => { const n = T.length; if (x <= T[0][0]) return T[0][c]; if (x >= T[n - 1][0]) return T[n - 1][c]; let i = 1; while (T[i][0] < x) i++;
  return lerp(T[i - 1][c], T[i][c], 0.5 - 0.5 * Math.cos(Math.PI * (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0]))); };
/** A run of four fingers drummed on what the hand lies on, u seconds into it (offsets, degrees): the little finger first and the forefinger last, 0.07 s apart,
 *  each lifted at its knuckle and let fall (0.19 s a finger: the run takes 0.4 s). (30 degrees at the knuckle: the tip comes 3 cm off the hip. It was 21.) */
function drumRun(u) { const o = { Thumb: [0, 0, 0, 0, 0] }; ['Index', 'Middle', 'Ring', 'Pinky'].forEach((f, i) => { const r = u - 0.07 * (3 - i), a = r > 0 && r < 0.19 ? Math.pow(Math.sin(Math.PI * r / 0.19), 2) : 0; o[f] = [-30 * a, -12 * a, -4 * a, 0]; }); return o; }
/** The instant (hall clock) DeepSeek's palm lands on its own arm in hall_in2: 0.07 s after it has squared to the board. */
const ticLands = F => { const p = hallPlans(F).deepseek; return p ? p.pivot[1] + 0.07 : 10.48; };
/** What Kimi does on its feet at page time t: { hop: how high it is, in units of TOES.rise (negative: the knees give), late: the same KIMI.lag seconds ago (what
 *  hangs from it comes after it: its free arm), alt: -1..1 (which shoulder goes up with this hop, and how much), still: 0..1, hip: 0..1 (its weight on its right
 *  hip), hand: 0..1 (its right hand on that hip), drum: finger offsets | null, directed: true where the score plays (its eyes and head are then the score's
 *  too: kimiLooks) }. */
function kimiAct(t, F, x, name, seed) {
  const M = x && x.h2 !== undefined ? hallClock(t) : null, p = M !== null ? hallPlans(F).kimi : null, hand = p ? ramp(M - p.tA, KIMI.hand[0], KIMI.hand[1]) : 1, top = KIMI.rise / TOES.rise;
  // (the seeded rock of round 1: 0.86 s a rock, a large one, a middle one, a small one in a seeded order)
  const rock = tt => { const P = 0.86, y = tt / P + hash1(seed * 5), i = Math.floor(y), ph = y - i, amp = [1, 0.62, 0.3][Math.floor(3 * hash1(i * 13 + seed))], h = 0.55 * Math.pow(Math.sin(Math.PI * ph), 2) * amp; return { hop: h, alt: i % 2 ? -1 : 1 }; };
  if (name !== 'hall_in2' || M === null) return { ...rock(t), late: rock(t - KIMI.lag).hop, still: 0, hip: 0.4, hand, drum: null, directed: false };
  const u = M - ticLands(F), K = KIMI; let hop = top * waveAt(K.bounce, u, 1), late = top * waveAt(K.bounce, u - K.lag, 1); const alt = waveAt(K.bounce, u, 2);
  // (it turns on the spot until its plan's pivot is over: no hop before that)
  if (p && M < p.pivot[1]) { const g = sm((M - p.pivot[1] + 0.12) / 0.12); hop *= g; late *= g; }
  const still = window_(u, K.still[0], K.still[1] + 0.1, 0.1, 0.16), hip = waveAt(K.weight, u, 1);
  let drum = null; for (const a of K.drum) if (u > a && u < a + 0.44) drum = drumRun(u - a);
  return { hop, late, alt, still, hip, hand, drum, directed: true }; }
/** Its right hand on its right hip. The place is found once on the unit's own shell (the pelvis: src/film/bodymesh.js), in its bind pose at the origin (so that
 *  it is the same to the last bit whatever was rendered before: see armPlace), and kept in the Hips bone's own frame: the hand rides with the body. */
// (phi: degrees round its pelvis from straight right towards its front; dy: metres over the Hips joint; gap: metres the hand's `palm` point is put off the shell
//  along its normal; f: the line its fingers lie along, in the Hips bone's frame; fingers: each row closed until that finger's shell stands 2.0 mm off its
//  body's; under: how the arm is held as the hand is half way there. life: how much of a free hand's drift the fingers keep, lying there.)
// The first round-2 placement (phi 22, dy 0.003, f [0.2, -0.5, 0.85]: the least bent wrist of 72 tried, 14 degrees) laid the hand on the FRONT of the hip with its
// fingers hanging down over the seam between pelvis and thigh. Seen at 1920x1080 (lab/v11/fix/jawlife/r2/sheets/a/hip_trials_hand.jpg, row P): the fingertips
// were behind the corner of its terminal whenever it stood flat, and it read as a hand in a pocket; measured: the thigh turns under the pelvis as it goes up on
// its toes and the little finger, 2 mm off the thigh at rest, was 4.8 mm INSIDE it at the top of a hop. This one (row A of the same sheet; 30 more placements
// swept, lab/v11/fix/jawlife/tools/hip_sweep3.js) lies on the SIDE of the hip, a centimetre higher, fingers forward round it and the thumb up along it: the
// whole hand is over the terminal for this lens, the little finger is 13 mm clear of the thigh, a drummed finger goes 2.5 cm sideways and up in the picture
// (it went 1.5, mostly at the lens), and the wrist is bent 47 degrees, as a hand on a hip is. The thumb's row is from a sweep of its own (hip_sweep4.json): the
// fitted one stood 4 cm off the hip like a hitch-hiker's.
const HIP = { phi: 6, dy: 0.015, gap: -0.004, f: [0.3, -0.12, 0.95], pole: [-1, -0.1, -0.5], life: 0.6, under: { swing: 6, bend: 42, out: 24, pronate: 28 },
  fingers: { Thumb: [-10, -33, 0, 12, 18], Index: [28.8, 30.3, 14.6, 5], Middle: [29.9, 33.5, 15.8, 0], Ring: [26.4, 32.1, 15.1, -4], Pinky: [27.7, 34.2, 16.1, -9] } };
const HIPS = new WeakMap();
function hipPlace(A) { let P = HIPS.get(A); if (P) return P; const rig = A.rig, H = HIP, was = rig.snapshot(), p0 = rig.root.position.clone(), q0 = rig.root.quaternion.clone();
  rig.reset(); rig.root.position.set(0, 0, 0); rig.root.quaternion.identity(); rig.root.updateMatrixWorld(true);
  // (a ray in from its right side, H.phi degrees round towards its front, H.dy metres over the Hips joint: where it meets the pelvis' shell the palm lies)
  const a = H.phi * Math.PI / 180, dir = new THREE.Vector3(...fromBone(rig, 'Hips', [-Math.cos(a), 0, Math.sin(a)], true)).normalize(), o = new THREE.Vector3(...fromBone(rig, 'Hips', [0, H.dy, 0])).addScaledVector(dir, 0.6 * rig.root.scale.x);
  const hit = rayHit(partTris(rig, /^Hips$/), o.toArray(), dir.clone().negate().toArray()), N = hit ? new THREE.Vector3(...hit.normal) : dir.clone(); if (N.dot(dir) < 0) N.negate();
  const at = hit ? new THREE.Vector3(...hit.point) : o.clone().addScaledVector(dir, -0.44 * rig.root.scale.x);
  // the right hand on it: the back of the hand out along the shell's normal, the fingers forward and down along H.f, made square to that normal (a right hand
  // bone has its fingers along -X and its back along +Y); all of it in the Hips bone's own frame
  const nB = new THREE.Vector3(...toBone(rig, 'Hips', N.toArray(), true)).normalize(), fB = new THREE.Vector3(...H.f).normalize(); fB.addScaledVector(nB, -fB.dot(nB)).normalize();
  const Xb = fB.clone().negate(), Zb = new THREE.Vector3().crossVectors(Xb, nB), quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xb, nB, Zb)), pB = toBone(rig, 'Hips', at.toArray());
  rig.applySnapshot(was); rig.root.position.copy(p0); rig.root.quaternion.copy(q0); rig.root.updateMatrixWorld(true);
  P = { at: [pB[0] + nB.x * H.gap, pB[1] + nB.y * H.gap, pB[2] + nB.z * H.gap], quat }; HIPS.set(A, P); return P; }
/** The direction's `touch` for its right hand at w (0 = the arm as the pose has it .. 1 = the hand on its hip); drum: finger offsets (drumRun) | null.
 *  (under: the arm the touch is blended away from is brought out from its side and bent as the hand is half way: the hand goes up OUTSIDE its thigh's shell.) */
function hipTouch(A, w, drum, t, seed) { const P = hipPlace(A), mid = Math.sin(Math.PI * clamp(w)); let fingers = addHand(HIP.fingers, fingerLife(t, seed + 12), 0.25 * HIP.life);
  if (drum) fingers = addHand(fingers, drum, 1);
  return { w, point: 'palm', self: { bone: 'Hips', at: P.at, quat: P.quat, under: { w: mid, ...HIP.under } }, pole: HIP.pole, fingers, twist: 0.85 }; }
/** ITS FOUR LOOKS in hall_in2 (laid on after the head filter, which has by then brought its head round to its friend and left it there): its eyes go, a twelfth
 *  of a second; its head sets off with them and takes K.look[..][1] seconds, from rest to rest. Looks are blended as directions from where its eyes are. */
function kimiLooks(d, t, F, x, A, directionAt) { const M = hallClock(t), L = ticLands(F), K = KIMI.look, PD = hallPlans(F).deepseek, u = M - L; if (!PD || u < K.down[0] || !d.look) return;
  // (where the scene has its head while it watches its friend: read at the instant the hand lands, when it has long been at rest there)
  const H1 = (directionAt('kimi', x.a + (L - x.h2), F) || {}).look; if (!H1) return;
  const s = A.scale || 1, o = [A.seat.x, 1.69 * s, A.seat.z + 0.03], TE = HALL.telescreen.center, board = [TE[0], TE[1] - 0.6, TE[2]], face = PD.head, arm = [PD.seat[0] - 0.17 * PD.s, 1.33 * PD.s, PD.seat[2] + 0.06];
  // (two points blended as seen from where its eyes are: the direction along the great circle, the distance evenly: a look that goes from something a metre
  //  away to the board at fifty sweeps evenly, and at w = 0 the point is the first one exactly: nothing steps where the score takes over from the filter)
  const mixP = (A0, B0, w) => { if (w <= 0) return A0; if (w >= 1) return B0; const a = [A0[0] - o[0], A0[1] - o[1], A0[2] - o[2]], b = [B0[0] - o[0], B0[1] - o[1], B0[2] - o[2]], la = Math.hypot(a[0], a[1], a[2]) || 1, lb = Math.hypot(b[0], b[1], b[2]) || 1;
    const c = clamp((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb), -1, 1), th = Math.acos(c), sn = Math.sin(th), ka = sn < 1e-5 ? 1 - w : Math.sin((1 - w) * th) / sn, kb = sn < 1e-5 ? w : Math.sin(w * th) / sn, r = lerp(la, lb, w);
    return [o[0] + (a[0] / la * ka + b[0] / lb * kb) * r, o[1] + (a[1] / la * ka + b[1] / lb * kb) * r, o[2] + (a[2] / la * ka + b[2] / lb * kb) * r]; };
  // its head: at its friend (H1), down by the ANGLE the arm is under the face as it sees them (the point its head aims at is some metres off: the scene's own
  // way of having the head go most of the way to what the eyes are on), back up (a little higher: it looks its friend in the face), to the board
  const dir = P => { const v = [P[0] - o[0], P[1] - o[1], P[2] - o[2]], l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l, l]; }, h1 = dir(H1), dF = dir(face), dA = dir(arm);
  const off = (dx, dy, dz) => { const v = [h1[0] + dx, h1[1] + dy, h1[2] + dz], l = Math.hypot(v[0], v[1], v[2]) || 1; return [o[0] + v[0] / l * h1[3], o[1] + v[1] / l * h1[3], o[2] + v[2] / l * h1[3]]; };
  const hDown = off(dA[0] - dF[0], dA[1] - dF[1], dA[2] - dF[2]), hUp = off(0, 0.035, 0), mv = ([a, len]) => ease.inOut(clamp((u - a) / len));
  d.look = mixP(mixP(mixP(H1, hDown, mv(K.down)), hUp, mv(K.up)), board, mv(K.away));
  // its eyes: on the arm, on the face, on the board, each a quick move at the instant its head sets off
  const sac = a => ease.out(clamp((u - a) / 0.085));
  d.gaze = mixP(mixP(mixP(face, arm, sac(K.down[0])), face, sac(K.up[0])), board, sac(K.away[0]));
  // its trunk, which the scene has turned to its friend, comes round to the front after its head
  d.twist = (d.twist || 0) * (1 - ramp(u, K.away[0] + 0.15, K.away[0] + 0.75));
  // (and it blinks as it looks away)
  const E = d.eye || (d.eye = {}); E.blink = Math.max(E.blink || 0, blinkOf(u, K.away[0] - 0.02, 0.06, 0.04, 0.12)); }

// ---- GLM 5.3: her hands find each other --------------------------------------------------------------------------------------------------------------------------
// (the hands of src/film/hall2.js CLASP, the piece hallfix's, written again here: that module keeps its own to itself. The left hand before her belly, palm to her
//  body; the right laid over the back of it, each finger closed as far as the hand under it lets it. `up`: metres higher than she carries them as she walks.)
const CLASP = { at: [0.047, 1.085, 0.21], heading: -86, pitch: -7, roll: 84, pole: [0.42, -1, -0.45], back: [0.052, 0.026, -0.004], follow: 0.7, up: 0.105,
  held: mixHand(HAND.relaxed, HAND.fist, 0.32), over: { Thumb: [16, -36, 6, 4, 2], Index: [21.2, 24, 14.8, 4.4], Middle: [21.6, 24.4, 15.2, 0], Ring: [22, 24.4, 15.2, -3.6], Pinky: [22, 24, 14.8, -8.2] } };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
/** Her two arms brought from where the pose has them (hanging) to her clasp, u = 0..1; `wring`: 0..1, the upper hand closes on the lower and the two come up
 *  two centimetres and a centimetre in towards her. Laid on the posed rig. */
function clasp(A, u, wring = 0) {
  const rig = A.rig, b = rig.bones, C = CLASP, e = ease.inOut(clamp(u)), eR = ease.inOut(clamp((u - 0.14) / 0.86)); if (e <= 0) return;
  // round 2 (the craft watcher's finding 1a: "both of GLM 5.3's elbows go out 12 mm on the first frame after the cut while her wrists and shoulders stay"): at
  // the first instant of this the wrists are where they hung, but the arms are solved for them with this gesture's own elbows, at once. The arms as the pose
  // had them are kept, and what is solved here is laid over them by `soft`, which is nothing at the start and all of it a quarter of the way in.
  const soft = sm(clamp(u) / 0.25), keep = []; if (soft < 1) for (const S of ['Left', 'Right']) for (const n of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) keep.push(b[S + n]);
  const kept = keep.map(o => o.quaternion.clone());
  const hips = rig.cp(b.Hips, _a).clone(), wL = rig.cp(b.LeftHand, new THREE.Vector3()), qL = rig.cq(b.LeftHand, new THREE.Quaternion()), qR = rig.cq(b.RightHand, new THREE.Quaternion());
  const pR = rig.handPoint('R', 'palm', new THREE.Vector3()).applyQuaternion(qR).add(rig.cp(b.RightHand, _b));
  // the left hand: before the belly, riding on the hips; on its way it comes forward of the hip it hung beside
  const at = new THREE.Vector3(C.at[0] + C.follow * hips.x, C.at[1] + C.up + 0.02 * wring + C.follow * (hips.y - DIM.hipsY), C.at[2] - 0.012 * wring + C.follow * hips.z), arc = Math.sin(Math.PI * e);
  const pl = wL.clone().lerp(at, e); pl.z += 0.05 * arc; pl.x += 0.02 * arc;
  rig.apply({ handL: mixHand(SHAPE.natural, C.held, e), armL: { target: pl.toArray(), point: 'wrist', quat: qL.clone().slerp(rig.handQuat('L', C, new THREE.Quaternion()), e), pole: C.pole, twist: 0.85, hang: 0 } });
  // the right hand: its palm on the back of the left, wherever that is now, its fingers along the left's and a little down, closed over it
  const pw = fromBone(rig, 'LeftHand', C.back), fl = fromBone(rig, 'LeftHand', [-1, 0, 0], true), nb = fromBone(rig, 'LeftHand', [0, -1, 0], true);
  const Fd = _a.set(fl[0], fl[1] - 0.12, fl[2]), N = _c.set(nb[0], nb[1], nb[2]).normalize(); Fd.addScaledVector(N, -Fd.dot(N)).normalize();
  const X = Fd.clone().negate(), Y = N.clone().negate(), Z = new THREE.Vector3().crossVectors(X, Y); _m.makeBasis(X, Y, Z); const q = new THREE.Quaternion().setFromRotationMatrix(_m);
  rig.root.updateWorldMatrix(true, false); q.premultiply(_q.setFromRotationMatrix(new THREE.Matrix4().extractRotation(rig.root.matrixWorld)).invert());
  // (it is over its place a fifth of the way before the end, a hand's thickness off the back of the left hand, and comes down on to it from there: straight
  //  in from its side it went 5 mm through the left hand's knuckles for four frames: measured, tools/pr.py gaps)
  const to = rig.worldToChar(_b.set(pw[0], pw[1], pw[2]), new THREE.Vector3()), eS = ease.inOut(clamp((u - 0.14) / 0.68)), off = rig.worldDirToChar(new THREE.Vector3(-nb[0], -nb[1], -nb[2]), new THREE.Vector3()).normalize();
  const pr = pR.clone().lerp(to, eS).addScaledVector(off, 0.034 * (1 - eR) * eS), arcR = Math.sin(Math.PI * eS); pr.z += 0.05 * arcR; pr.x -= 0.02 * arcR;
  const over = wring > 0 ? addHand(C.over, { Index: [2.5, 3, 1.5, 0], Middle: [3, 3.5, 2, 0], Ring: [3, 3.5, 2, 0], Pinky: [2.5, 3, 1.5, 0], Thumb: [0, 0, 0, 2, 1] }, wring) : C.over;
  rig.apply({ handR: mixHand(SHAPE.natural, over, eR), armR: { target: pr.toArray(), point: 'palm', quat: qR.clone().slerp(q, eR), pole: [-C.pole[0], C.pole[1], C.pole[2]], twist: 0.85, hang: 0 } });
  keep.forEach((o, i) => o.quaternion.copy(kept[i].slerp(o.quaternion, soft)));
}

// ---- DeepSeek: once, it smooths the place on its arm where Kimi's fist landed ---------------------------------------------------------------------------------
// (src/film/blockscene.js: the fist lands on its LEFT upper arm, 44 hundredths of the way from the shoulder to the elbow.) The place and the hand's attitude on it
// are found once on the unit's own shell (src/film/bodymesh.js) and kept in that arm's bone frame, so the palm rides on the arm whatever the body does.
const ARM = new WeakMap();
// (gap: where the hand's `palm` point is put against the shell, metres along its normal: the palm's own skin stands 9.5 mm proud of that point, so -6.5 mm
//  lays the skin a millimetre and a half off the arm. The rows: the fingers closed round the arm, the thumb held up off it. grip: how much further each finger
//  closes at its knuckle, degrees, at four places of the stroke (u: how far down it the hand is): the arm is thickest under the shoulder's cap and the hand
//  turns on it as it goes down, so a hand of ONE shape stood 5 to 19 mm off it; with these every finger lies 2 to 4 mm off the shell all the way. Measured part
//  by part on the shells themselves: lab/v11/fix/jawlife/tools/tic_sweep.js, tools/pr.py gaps)
// round 2: its TIMES, seconds from the instant L the palm lands on the arm (ticLands: 0.07 s after it has squared to the board; Kimi's score runs on the same
//  clock). reach: how long the hand takes from its side (the craft watcher's finding 2: "DeepSeek's reach peaks at 40 px a frame ... reads more like a grab than
//  something exact smoothing its arm", and its fingers were a comb of copies at that speed: it was 0.62 s on the film's steepest ease; now 0.75 s on a gentler
//  one, 26 px a frame at its fastest). stroke, leave: the hand goes down the arm; it goes back to its side. swing, past (the craft watcher's finding 7: "the
//  arm stops dead at its side on the way back"): it comes to its side `swing` degrees past where it hangs, and swings back to rest, once.
//  (second builder of round 2: that swing was a turn of the upper arm BACK at the shoulder: in depth for the lens of h2_four, which stands in front: read off
//  the rig, the wrist went 0.4 to 0.9 px a frame in the picture while it went 13 mm a frame in the hall: from in front the arm still stopped dead. A hand that
//  comes down from across the chest is going OUT and down and back as it arrives: so it passes its side outwards, `out` degrees at the shoulder (6 degrees
//  carry the wrist 54 mm to its right and 21 px in this picture: lab/v11/fix/jawlife/tools/nudge_axes.js), and a little back, and comes in again, once, no
//  second swing: past = { from: when it begins, peak: seconds to its furthest, out, back }, a bump x^4 e^(4 - 4x). And the way back is 0.62 s on a sine ease
//  (it was 0.68 on the film's steepest: its fastest instant is 8 % slower and it is at its side a frame and a half sooner, so that the lens sees it come in again.)
const TICT = { reach: 0.75, stroke: [-0.04, 0.6], leave: [0.58, 1.2], past: { from: 1.02, peak: 0.22, out: 3.2, back: 2.5 } };
const TIC = { at: 0.44, from: 0.33, to: 0.58, gap: -0.0065, fingers: { Thumb: [-20, -58, 0, 0, 0], Index: [36, 40, 19, 4], Middle: [40, 44, 21, 0], Ring: [41, 45, 22, -3], Pinky: [40, 44, 22, -7] },
  grip: { u: [0.025, 0.329, 0.791, 1], Index: [11.8, 6.1, 3.2, 3.3], Middle: [5.6, 4.6, 5.1, 7.0], Ring: [1.3, 1.4, 4.9, 7.7], Pinky: [2.7, 5.0, 11.1, 13.9] } };
const along = (xs, ys, x) => { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return lerp(ys[i - 1], ys[i], (x - xs[i - 1]) / (xs[i] - xs[i - 1])); return ys[ys.length - 1]; };
function armPlace(A) { let P = ARM.get(A); if (P) return P; const rig = A.rig;
  // round 2 (the heart watcher's finding 6: one frame of the stroke, rendered after a jump from another scene, differed in 90 pixels from the same frame rendered
  // in a run): this place is found once and kept, and it was found with the unit in whatever pose the frame rendered BEFORE the first frame of the stroke had left
  // it in. The shell is rigid, but its points are worked out in the world, in single precision: from another pose they come out a few thousandths of a
  // millimetre elsewhere (measured on the rigs: the hand's fingertips 0.010 to 0.014 mm apart between four orders of posing), and a ray that passes near an edge
  // of the shell then takes its normal from the next triangle. Now the unit is put in ONE pose for the measuring, its bind pose at the origin, and put back
  // exactly as it was: the place is the same to the last bit whatever was rendered before.
  const was = rig.snapshot(), p0 = rig.root.position.clone(), q0 = rig.root.quaternion.clone();
  rig.reset(); rig.root.position.set(0, 0, 0); rig.root.quaternion.identity(); rig.root.updateMatrixWorld(true);
  // (everything is said in the LeftArm bone's own frame, which does not depend on the pose the unit happens to be in when this is first asked: with the arm
  //  hanging, the bone's +Y is the outer side of the arm and its +Z the front; the shell rides rigidly on the bone)
  const J = rig.worldPos('LeftArm', new THREE.Vector3()), El = rig.worldPos('LeftForeArm', new THREE.Vector3()), ax = El.clone().sub(J), L = ax.length(); ax.normalize();
  // outward and forward of the arm, square to its axis: where a right hand that comes across the body lands
  const out = new THREE.Vector3(...fromBone(rig, 'LeftArm', [0, 0.62, 0.78], true)); out.addScaledVector(ax, -out.dot(ax)).normalize();
  const tris = partTris(rig, /^LeftArm$/), nrm = new THREE.Vector3();
  const at = s => { const Q = J.clone().addScaledVector(ax, s * L), hit = rayHit(tris, Q.clone().addScaledVector(out, 0.3).toArray(), out.clone().negate().toArray());
    // (the shell's own normal where the hand lies, turned to face out of it: the palm is laid flat on the shell, not square to the ray that found it)
    if (hit) { const h = new THREE.Vector3(...hit.normal); if (h.dot(out) < 0) h.negate(); nrm.add(h); }
    return toBone(rig, 'LeftArm', (hit ? new THREE.Vector3(...hit.point) : Q.addScaledVector(out, 0.05 * rig.root.scale.x)).toArray()); };
  // (the shell's surface along the stroke, at nine places: between them it is as good as straight)
  const N = 8, pts = Array.from({ length: N + 1 }, (_, i) => at(lerp(TIC.from, TIC.to, i / N))), p = s => { const x = clamp((s - TIC.from) / (TIC.to - TIC.from)) * N, i = Math.min(N - 1, Math.floor(x)), f = x - i; return [0, 1, 2].map(c => lerp(pts[i][c], pts[i + 1][c], f)); };
  if (nrm.lengthSq() < 1e-6) nrm.copy(out); nrm.normalize();
  const n = toBone(rig, 'LeftArm', nrm.toArray(), true), a = toBone(rig, 'LeftArm', ax.toArray(), true);
  // the right hand on it: its palm to the arm (the back of the hand faces out), its fingers round the arm towards the back of it and a little up. In the arm
  // bone's own frame; a right hand bone has its fingers along -X and its back along +Y.
  const nV = new THREE.Vector3(...n).normalize(), aV = new THREE.Vector3(...a).normalize(), fV = new THREE.Vector3().crossVectors(aV, nV).normalize();
  if (fV.z > 0) fV.negate(); fV.addScaledVector(aV, -0.25).normalize(); fV.addScaledVector(nV, -fV.dot(nV)).normalize();
  const Xb = fV.clone().negate(), Zb = new THREE.Vector3().crossVectors(Xb, nV), quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xb, nV, Zb));
  rig.applySnapshot(was); rig.root.position.copy(p0); rig.root.quaternion.copy(q0); rig.root.updateMatrixWorld(true);
  P = { p, n: [nV.x, nV.y, nV.z], quat, L }; ARM.set(A, P); return P; }
/** The direction's `touch` for its right hand at `w` (0 = its arm as the pose has it .. 1 = the palm on the arm), `s` (how far down the arm, 0..1 from the
 *  shoulder) and `grip` (0 = the fingers as they come to the arm and as they leave it .. 1 = closed on it). */
function armTouch(A, w, s, grip = 1) { const P = armPlace(A), p = P.p(s), g = TIC.gap, mid = Math.sin(Math.PI * clamp(w)), u = clamp((s - TIC.from) / (TIC.to - TIC.from)), fingers = { Thumb: TIC.fingers.Thumb };
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { const r = TIC.fingers[f]; fingers[f] = [r[0] + grip * along(TIC.grip.u, TIC.grip[f], u), r[1], r[2], r[3]]; }
  // (under: the arm the touch is blended away from is not the one hanging at its side but one brought forward and bent as the hand is half way: the hand goes
  //  out and round before its body, not through it)
  return { w, point: 'palm', self: { bone: 'LeftArm', at: [p[0] + P.n[0] * g, p[1] + P.n[1] * g, p[2] + P.n[2] * g], quat: P.quat, under: { w: mid, swing: 34, bend: 78, out: 10, pronate: 50 } }, pole: [-0.35, -0.9, 0.35], fingers, twist: 0.85 }; }

// ---- on its toes ---------------------------------------------------------------------------------------------------------------------------------------------------
/** Standing: the heels come up `h` of a full rise (0..1), the balls of the feet stay where they are, the toes stay flat. Laid on the posed rig (its pelvis has
 *  been raised by the direction's sway.y: TOES.rise * h). */
const TOES = { deg: 15, rise: 0.031, fwd: 0.021 };
function tiptoe(A, h) { if (!(h > 0)) return; const rig = A.rig, b = rig.bones, th = TOES.deg * h * Math.PI / 180;
  for (const side of ['L', 'R']) { const S = side === 'L' ? 'Left' : 'Right', sg = side === 'L' ? 1 : -1, an = rig.cp(b[S + 'Foot'], new THREE.Vector3()), tj = rig.cp(b[S + 'ToeBase'], new THREE.Vector3());
    const v = an.sub(tj), y = v.y * Math.cos(th) - v.z * Math.sin(th), z = v.y * Math.sin(th) + v.z * Math.cos(th);
    rig.apply({ ['leg' + side]: { foot: [tj.x + v.x, tj.y + y - DIM.ankleHeight, tj.z + z], yaw: 8, pitch: -TOES.deg * h, pole: [sg * 0.08, 0, 1] } });
    b[S + 'ToeBase'].quaternion.setFromAxisAngle(_b.set(1, 0, 0), -th); } }

// ---- 4. what this piece adds inside four moments ---------------------------------------------------------------------------------------------------------------
/** THE RULE. Its eyes were two rings with a hot core that did not move while the count ran in its visor (measured: eyeLook within 0.005 of one place for 58
 *  frames of x_rule; 20 frames of g10_eyes). The gaze of both scenes already goes where it reads (src/film/rule.js), but the head goes with it and the eye's own
 *  offset stays near nothing. Here the eyes are given their own way, added to eye.look (x: to its left, y: up; one unit moves an eye 12 mm across its visor and
 *  9 mm up it, and the hot core a quarter as far again):
 *    g10, in the shot of its eyes: they are on HELD BACK (the red word over the scale); to DEPLOYED, at the other end of the scale's head, and back; and again; and stay.
 *    sheet: down its answers, a step to each count the lens sees (6 to 10 of 10); they stop under 10 / 10, and stay there while HELD BACK. stands; they are let go as it looks up.
 *  After half a second of the shock the rings tremble a little (the look's own distress, 0.25). Every move has a target and a time; nothing is random. */
function ruleEyes(name, tau, d) { const E = d.eye; if (!E) return; const lk = E.look || [0, 0], X0 = E.extra || {}, sac = (at, dur = 0.07) => ease.out(clamp((tau - at) / dur));
  if (name === 'g10') { const e0 = RULE.g10.cut.eyes; if (tau < e0 - 0.1) return;
    // (DEPLOYED is 165 dots to the reader's left of HELD BACK on a glass 0.22 m wide at half a metre: nine degrees, 0.16 of the look's unit, to ITS left: +x.
    //  Played larger, RULE_EYES.deployed: at 0.16 the cores moved a tenth of an eye's width and the look was not seen to leave the word)
    const a = e0 + 0.97, D = RULE_EYES.deployed * (sac(a) - sac(a + 0.3) + sac(a + 0.56) - sac(a + 0.8));
    E.look = [lk[0] + D, lk[1] - 0.03 * D / 0.16]; E.still = Math.min(E.still ?? 0, 0.35);
    E.extra = { ...X0, eyeDistress: Math.max(X0.eyeDistress || 0, 0.25 * ramp(tau, e0 + 1.3, e0 + 1.7) * (1 - ramp(tau, e0 + 1.95, e0 + 2.3))) }; }
  if (name === 'sheet') { const S = RULE.sheet, ten = S.tick(10), end = S.count.held[1] / 24, st = RULE_EYES.step; let n = 0;
    // (the lens is on its face from the fifth count: the four before it are on its paper, and its eyes wait at the top of what will be seen. Each step goes a
    //  quarter too far and comes back in the next two frames: a tick, as an eye lands on a line)
    // round 2 (the heart watcher's finding 3: "five steps of 3.8 to 4.6 px ... at the edge of sight ... the red digit changing above it takes the eye"): each
    // step is larger (RULE_EYES.step), and the eye goes ONE FRAME BEFORE its number changes: the eye leads and the number answers. (at was S.tick(i) - 0.01.)
    // (second builder of round 2: a count changes ON a frame. With a lead of 1/24 + 0.01 s the eye was 37 % of its way on the frame before and landed WITH its
    //  number: read off the rig. With 2/24 - 0.006 it is 88 % of its way on the frame before the number changes and at rest on the number's own frame.)
    for (let i = 6; i <= 10; i++) { const at = S.tick(i) - RULE_EYES.lead; n += sac(at) + 0.25 * sac(at) * (1 - ramp(tau, at + 0.07, at + 0.17)); }
    const y = st * (2.5 - n) * (1 - ramp(tau, end - 0.2, end + 0.02));
    E.look = [lk[0], lk[1] + y]; E.still = Math.min(E.still ?? 0, 0.35);
    E.extra = { ...X0, eyeDistress: Math.max(X0.eyeDistress || 0, 0.25 * ramp(tau, ten + 0.5, ten + 0.9)) }; } }
/** deployed: how far its eyes go from HELD BACK to DEPLOYED (the look's unit: 12 mm of an eye's place across its visor). step: how far down they go at each count
 *  (9 mm a unit up and down, and the hot core a quarter as far again): five steps in the shot, from 2.5 steps over the middle to 2.5 under it. */
const RULE_EYES = { deployed: 0.26, step: 0.27, lead: 2 / 24 - 0.006 };

/** THE HAND UP (scene `hand`, src/film/easy.js handActs; the arm is reach.R). The critic: "one straight pole with a flat hand for 4.2 s". Added inside the hold,
 *  between the arm's arrival and its sinking, which stay as they are:
 *    nobody comes: it reaches HIGHER, and since the arm is already straight the body has to do it: the shoulder goes up, the trunk bends away from the arm and
 *    comes up off its lean, the pelvis leaves the seat (the feet draw back under it, the other hand is on the desk's edge): six centimetres at the wrist
 *    (measured on the rig against the live film: `stand` 0.3 gave 4.7, the arm being straight already; lab/v11/fix/jawlife/README.md);
 *    seen from behind, before the eye: it waves once at the wrist; the board answers; it tires: the reach goes out of it before the arm sinks.
 *  Times are seconds into the scene; the cut points are easyshots.js EASY_CUT.hand; the sink begins 1.55 s before the scene's end (handActs' own s0). */
const HC = EASY_CUT.hand, HANDUP = { reach: [HC[0] + 0.5, HC[0] + 1.25], wave: [HC[1] + 0.1, HC[1] + 0.94], tire: [HC[1] + 1.03, HC[1] + 1.98], high: 0.062, shrug: 4, side: 3.2, lean: -6.5, hunch: -0.07, stand: 0.335, waveDeg: 15 };
const _e = new THREE.Euler(), _q0 = new THREE.Quaternion(), _qz = new THREE.Quaternion(), ZAX = new THREE.Vector3(0, 0, 1), YAX = new THREE.Vector3(0, 1, 0), XAX = new THREE.Vector3(1, 0, 0), DEG = Math.PI / 180;
function handUp(tau, d, x, t, k) { const R = d.reach && d.reach.R; if (!R || !(R.w > 0)) return; const H = HANDUP, L = x.b - x.a, s0 = L - 1.55, sinking = tau >= s0;
  const more = k * ramp(tau, H.reach[0], H.reach[1]) * (1 - ramp(tau, H.tire[0], H.tire[1])), tire = ramp(tau, H.tire[0], H.tire[1]), tired = k * tire * (1 - ramp(tau, s0 + 0.1, s0 + 0.6));
  const local = [R.local[0], R.local[1] + H.high * more - 0.022 * tired, R.local[2] + 0.012 * tired]; let heading = R.heading || 0, pitch = (R.pitch || 0) - 7 * tired, roll = R.roll || 0;
  // one wave at the wrist: the hand tips to one side, to the other, and stands again. The palm goes on facing the front: a turn about the line it faces along,
  // put back into the three angles a reach takes (the hand's attitude is Ry(heading + 90) Rz(-pitch) Rx(-roll) for a right hand: pose.js handQuat)
  { const [w0, w1] = H.wave, u = clamp((tau - w0) / (w1 - w0)), th = k * H.waveDeg * Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * u) * 1.3;
    if (th) { _q0.setFromAxisAngle(YAX, (heading + 90) * DEG).multiply(_qz.setFromAxisAngle(ZAX, -pitch * DEG)).multiply(_qz.setFromAxisAngle(XAX, -roll * DEG)); _q0.premultiply(_qz.setFromAxisAngle(ZAX, th * DEG));
      _e.setFromQuaternion(_q0, 'YZX'); heading = _e.y / DEG - 90; pitch = -_e.z / DEG; roll = -_e.x / DEG; } }
  // its fingers: half open on the way, stretched at the top, folding one by one as it sinks (the film's own table says how far along it is)
  const w = R.fingers && R.fingers.Index ? R.fingers.Index[0] / HAND.relaxed.Index[0] : 0.25, fingers = raiseHand(w, sinking, t, 5, tire);
  d.reach = { ...d.reach, R: { ...R, local, heading, pitch, roll, fingers: k < 1 ? mixHand(R.fingers || HAND.relaxed, fingers, k) : fingers } };
  if (more > 0) { addShrug(d, 0, H.shrug * more); d.side = (d.side || 0) + H.side * more; d.lean = (d.lean ?? 13) + H.lean * more; d.hunch = (d.hunch ?? 0.5) + H.hunch * more; d.stand = Math.max(d.stand || 0, H.stand * more); }
}

/** THE STAND (the story clock: it stands at T.silent + 0.45 and looks round the hall; stand_wide, look_close). The critic: "everything under his head unchanged
 *  for 2.8 s". Added inside it (seconds from T.silent; its rise from the chair, 0.45 to 1.95, and every look stay as they are):
 *    as it looks away over the rows to its left it rises on its TOES to see over the hall, and comes down;
 *    its right hand comes HALF UP again, open, at its shoulder: is anybody there? It sinks as it turns the other way;
 *    as the trunk turns to the right the right FOOT shifts out under it, and comes back as it turns to the front. */
// round 2 (the craft watcher's finding 2: the half-raised hand was a comb of finger copies on the two fastest frames of its rise, 21 px a frame at 1280 wide):
// hand was [3.05, 3.75, 4.3, 4.95] on the film's steepest ease; it now takes 0.82 s to come up and 0.68 s to go down on a gentler one (15 and 18 px a frame at
// their fastest; they were 21 and 23), and is down before the cut to look_close as before. (The first round-2 version, [3.0, 3.85, 4.23, 4.95], left it at its
// height for 0.38 s where it had been for 0.55: the heart watcher calls this hand "the best new thing in the piece" as it stood, at its height for 17 frames by
// that watcher's count. It sets off a tenth of a second sooner instead, as its heels reach their height, and is up for 0.53 s.)
const STANDUP = { toes: [2.5, 2.95, 3.4, 3.95], hand: [2.92, 3.74, 4.27, 4.95], foot: [4.5, 5.0, 6.5, 7.0], step: 0.05 };
function standUp(tau, d, t, k, post) { const S = STANDUP, up = sm(((d.stand || 0) - 0.18) / 0.82); if (!(up > 0.9)) return;
  const toes = k * ramp(tau, S.toes[0], S.toes[1]) * (1 - ramp(tau, S.toes[2], S.toes[3]));
  // (on its toes it peers: its weight goes a little the way it looks, its chin comes up)
  if (toes > 0) { const sw = d.sway || {}, hp = d.headPush || {}; d.sway = { ...sw, y: (sw.y || 0) + TOES.rise * toes, x: (sw.x || 0) + 0.014 * toes }; d.standLean = (d.standLean ?? 2) + 1.2 * toes;
    d.headPush = { ...hp, pitch: (hp.pitch || 0) - 2.5 * toes, neck: hp.neck ?? 0.35 }; post.push(A => tiptoe(A, toes)); }
  const hand = k * ramp(tau, S.hand[0], S.hand[1], ease.smooth) * (1 - ramp(tau, S.hand[2], S.hand[3], ease.smooth));
  if (hand > 0 && freeHand(d, 'R')) { const lift = 0.012 * Math.sin(tau * 2.1);
    d.touch = { ...(d.touch || {}), R: { w: hand, local: [-0.075, -0.115 + lift, 0.285], rel: 1, heading: 6, pitch: 66, roll: 14, pole: [-0.55, -1, -0.15], fingers: addHand(mixHand(SHAPE.half, SHAPE.stretch, 0.45), fingerLife(t, 17), 0.6), twist: 0.85 } };
    addShrug(d, 0, 2.2 * hand); }
  const out = ramp(tau, S.foot[0], S.foot[1]), back = ramp(tau, S.foot[2], S.foot[3]), step = out * (1 - back), air = Math.sin(Math.PI * out) + Math.sin(Math.PI * back);
  if (step > 0 || air > 0) { const f = d.feetOff || {}, r = f.R || [0, 0, 0]; d.feetOff = { ...f, R: [r[0] - S.step * k * step, r[1] + 0.03 * k * air, r[2] - 0.012 * k * step] }; }
}

/** DOWN BEHIND ITS NAME (hall_sit3, h2_sit_plate). The hall's second watcher: "GLM 5.4's body is a statue: from the first frame its arms, hands and trunk do not
 *  move against the desk ... a moment after the hall has landed in its chairs. A settle: the trunk comes in two or three centimetres with the chair's last pull
 *  over the first eight frames, and the hands arrive on the keys instead of lying there." u = seconds into the window.
 *  The chair's last pull is made with both hands on the seat beside its hips (the actor's own `sides`); the trunk comes in with it, goes a little past upright
 *  and settles; then the hands come up and ARRIVE on the desk's edge, where the hall's own direction has them. (On the keys they would be behind the terminal
 *  for this lens, which looks at it from in front: tried, and the arm then ends at the monitor. At the edge the right hand is in the picture.) */
// round 2 (the craft watcher's finding 4: "The settle's arms are a whip and a crawl: his wrists go from 1 to 49 px a frame (1280 wide) in five frames, fall to
// 8 in three, then creep twelve frames to the desk's edge ... the speed has no single ease"). The arms are the actor's own between `sides` 1 (hanging beside the
// hips) and 0 (the hands on the desk's edge, where the hall has them): but HOW FAR ALONG ITS WAY the wrist is for a value of `sides` is far from even (a third
// of the way goes by between 0.68 and 0.59 of it, a quarter between 0.47 and 0). `sides` ran down evenly in time: hence the whip and the crawl. SETTLE.path is
// that relation, measured on the rig (each wrist against its hips at every frame of the shot, lab/v11/fix/jawlife/tools/pr2.py: [the share of its way, the
// value of `sides` that puts it there]). Now the wrist goes along its way on ONE ease, from SETTLE.from to SETTLE.to seconds: 18 frames, 22 px a frame at its
// fastest. As the hands land the shoulders give under them and come back (land): the arms take the weight.
const SETTLE = { from: 0.25, to: 1.0, land: [0.96, 1.33],
  path: [[0, 0.82], [0.005, 0.806], [0.021, 0.764], [0.06, 0.721], [0.151, 0.679], [0.319, 0.636], [0.521, 0.594], [0.67, 0.551], [0.733, 0.509], [0.765, 0.466], [0.797, 0.423], [0.827, 0.381], [0.856, 0.338],
    [0.885, 0.296], [0.913, 0.253], [0.937, 0.211], [0.959, 0.168], [0.976, 0.126], [0.989, 0.083], [0.997, 0.041], [1, 0]] };
/** y at x on a table [[x, y], ...] (x rising), through its points on a smooth curve (a cubic through each pair with the slopes of its neighbours). */
function smoothAlong(T, x) { const n = T.length; if (x <= T[0][0]) return T[0][1]; if (x >= T[n - 1][0]) return T[n - 1][1]; let i = 1; while (T[i][0] < x) i++;
  const [x0, y0] = T[i - 1], [x1, y1] = T[i], h = x1 - x0, u = (x - x0) / h, sl = j => (j <= 0 ? (T[1][1] - T[0][1]) / (T[1][0] - T[0][0]) : j >= n - 1 ? (T[n - 1][1] - T[n - 2][1]) / (T[n - 1][0] - T[n - 2][0]) : (T[j + 1][1] - T[j - 1][1]) / (T[j + 1][0] - T[j - 1][0]));
  const m0 = sl(i - 1) * h, m1 = sl(i) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * m1; }
function sitSettle(u, d, k) { const pull = k * (1 - ease.out(clamp(u / 0.4))), S = SETTLE;
  d.chair = (d.chair || 0) + 0.028 * pull; d.hipsBack = (d.hipsBack || 0) + 0.028 * pull;
  d.lean = (d.lean ?? 13) + 3.2 * pull - 1.1 * k * window_(u, 0.36, 1.05, 0.22, 0.4); d.hunch = (d.hunch ?? 0.5) + 0.05 * pull;
  // (round 2: was k * (1 - clamp((u - 0.06) / 0.98)). Down to 0.82 of it nothing of the arm moves: that goes by under the chair's pull)
  const sides = u < S.from ? lerp(1, S.path[0][1], sm(u / S.from)) : clamp(smoothAlong(S.path, ease.inOut(clamp((u - S.from) / (S.to - S.from)))));
  d.sides = Math.max(d.sides || 0, k * sides);
  const land = k * window_(u, S.land[0], S.land[1], 0.12, 0.25); addShrug(d, 1.6 * pull - 1.3 * land); d.lean += 0.6 * land; }

/** THE HAND ON THE MOUSE (src/props/mouse.js handAt made reach.L: the table is its own, MOUSE_HAND, but for the forefinger's knuckle, which carries the click).
 *  Its other fingers take SHAPE.mouse, k of it; the actor blends the whole table in as the hand goes to the mouse, as it did. */
/** True for a finger table that is the mouse's own (src/props/mouse.js MOUSE_HAND, whose forefinger's knuckle carries the click). */
const mouseTable = f => !!(f && f.Middle && f.Pinky && f.Thumb && f.Middle[0] === MOUSE_HAND.Middle[0] && f.Pinky[0] === MOUSE_HAND.Pinky[0] && f.Thumb[1] === MOUSE_HAND.Thumb[1]);
/** How far unit `id`'s left hand is on its mouse at page time tt: the weight of the reach that lays it there. A scene may lay it there itself (the scene `ask`
 *  does: its own direction carries the mouse's reach); otherwise src/film/direction.js poseAll does, and its line is said again here: the mouse's own useAt,
 *  less whatever else the direction has that hand doing. For asking a little ahead and a little behind. */
function mouseUse(id, tt, F, M, directionAt) { if (!directionAt) return M.useAt(termTime(id, tt)); const d = directionAt(id, tt, F); if (!d || d.visible === false) return 0;
  const RL = d.reach && d.reach.L; if (RL && mouseTable(RL.fingers)) return RL.w ?? 1;
  if (d.walk || d.place || d.stand > 0) return 0;
  const restL = typeof d.rest === 'object' && d.rest ? d.rest.L || 0 : d.rest || 0, busy = Math.max(d.hold || 0, (d.toHead && d.toHead.L) || 0, (RL && RL.w) || 0, restL);
  return M.useAt(termTime(id, tt)) * (1 - Math.min(1, busy)); }
function mouseShape(id, t, d, F, k, directionAt = null) { const R = d.reach && d.reach.L, f = R && R.fingers, M = F.mice && F.mice[id];
  if (!(M && mouseTable(f))) return;
  const tm = termTime(id, t); let lift = 0;
  // before a click the forefinger comes up off the button: three millimetres, from a quarter of a second before it; it is down again as the button goes
  if (M.mouseAt(tm).press < 0.02) { let tc = -1; for (let i = 1; i <= 30; i++) if (M.mouseAt(tm + i / 96).press > 0.5) { tc = i / 96; break; } if (tc > 0) lift = sm((0.3 - tc) / 0.12) * sm((tc - 0.035) / 0.075); }
  // (round 2: the two fingers down the mouse's flank let go BEFORE the hand sets off and go down AFTER it has landed: `hook`, handshapes.js. How far the
  //  hand is on the mouse is a pure function of time (mouseUse, above), so the layer asks a tenth of a second ahead and a twelfth behind: the fingers are off
  //  the flank two frames before the wrist moves, and close on it in the two frames after the wrist has come to rest. Tied to this instant's weight alone
  //  (the first try) they closed while the wrist was still 3 mm short: the ring finger 1.0 mm INSIDE the flank on one frame of x_ask_mouse with its switch
  //  on: measured, lab/v11/fix/jawlife/tools/pr.py mouse. This instant's weight is in it as well, for whatever the look ahead cannot know.)
  const hook = sm((Math.min(mouseUse(id, t - MOUSE_HOOK.after, F, M, directionAt), mouseUse(id, t + MOUSE_HOOK.before, F, M, directionAt)) - 0.9) / 0.1) * sm(((R.w ?? 1) - 0.86) / 0.14);
  d.reach = { ...d.reach, L: { ...R, fingers: mouseHand(f, k * lift, t, WHO[id].seed, k, hook) } }; }
const MOUSE_HOOK = { before: 0.10, after: 0.08 };

const M54 = t => hallClock(t) ?? 0;
// ---- round 2: the two of them in h2_pair (hall_in3): an answer that is seen -----------------------------------------------------------------------------------
// The heart watcher's finding 2, "the ONE change I would make": "His answer to her is not seen ... his eye-line dips 5.5 px against his own name plate; his head
// is 135 px tall. I did not see a nod ... And she begins to turn away at 2178, at the bottom of it. This is the first time the two the film is about answer each
// other." Measured on the rig before: its chin went down 4.6 px of a 1280 frame. Now (seconds from g1, the instant she looks up at it: hall2.js hallDirection):
//   NOD: its chin comes up a little first (lift, of the nod), goes down `deg` degrees over six frames from 1.34, stays three, is half way up at 1.88 and up at
//   2.04, a touch past, and settles; its trunk bows `lean` degrees with it and its eye closes most of the way at the bottom (a nod given with the eyes).
//   HER: she holds her look at it until it has nodded: her whole direction (head, eyes, trunk, weight: the scene's own, src/film/hall2.js, not edited) runs
//   HER.late seconds late from 1.72 on, eased in from 1.25 (stagedAt, below); and what this layer lays on her (shoulders up, hands closed and raised, chin up, head
//   over to one side) lets go after the nod, not at the bottom of it (was: tense to 2.05, tilt to 2.3).
const NOD = { lift: [1.2, 1.34], down: [1.34, 1.59], hold: 1.715, up: [1.715, 2.04], settle: [2.04, 2.26], deg: 15, lean: 2.6, blink: 0.75 };
// (second builder of round 2: with her look held five frames longer she stood without a movement for 17 frames, +32 to +49 of h2_pair, by the acting critic's
//  measure (lab/v11/fix/jawlife/tools/jl.py still: 0.71 s; the brief's limit is half a second, and round 1 had brought this same stretch down to it). Her
//  shoulders and hands now rise as its head goes down in the nod (from 1.3, not 1.0: a reaction to it, where it was something she did by herself before
//  it had looked at her), and her head goes over to one side while it holds the nod and comes up (from 1.6, not 1.4). With 1.22 and 1.56 the measure
//  still read 13 frames.)
const HER = { late: 5 / 24, from: 1.25, to: 1.72, tense: [1.3, 2.32, 0.36, 0.4], tilt: [1.6, 2.54, 0.36, 0.32] };
/** How far its head is down in the nod, u seconds from g1: -0.14 (chin up) .. 1 .. a touch past 0 .. 0. */
const nodAt = u => -0.14 * ramp(u, NOD.lift[0], NOD.lift[1]) + 1.14 * ramp(u, NOD.down[0], NOD.down[1]) - 1.05 * ramp(u, NOD.up[0], NOD.up[1]) + 0.05 * ramp(u, NOD.settle[0], NOD.settle[1]);
/** g1 (hall clock): the instant the small one looks up at the tall one (src/film/hall2.js hallDirection: g0 + 2.2, g0 = the later of the two friends' arrivals + 0.25). */
const hallG1 = F => { const PL = hallPlans(F); return Math.max(PL.deepseek.pivot[1], PL.kimi.pivot[1]) + 2.45; };
/** The scene's own direction of unit `id` at page time t AS THIS PIECE STAGES IT: directionAt's, but for GLM 5.3 in hall_in3, whose direction is the scene's of
 *  a little earlier (HER, above). The head filter reads its looks through this, and the layer lays it over what poseAll made. A pure function of t. */
export function stagedAt(id, t, F, directionAt) { const x = interludeAt(t);
  if (id === 'glm53' && x && x.name === 'hall_in3' && levelOf(F, x.name) > 0) { const u = hallClock(t) - hallG1(F); return directionAt(id, t - HER.late * sm((u - HER.from) / (HER.to - HER.from)), F); }
  return directionAt(id, t, F); }
// ---- the layer -------------------------------------------------------------------------------------------------------------------------------------------------
/** Lay the piece's layer over direction d of unit `id` at page time t (in place). x = story.js interludeAt(t); directionAt = src/film/direction.js's own. */
export function manner(id, t, d, F, x, directionAt) {
  if (!d || d.visible === false || !F || !F.actors) return d; const name = sceneOf(t, x), k = levelOf(F, name);
  // (a scene that is not this piece's: nothing. But for the one thing MOUSE_SCENES may switch on there)
  if (!(k > 0)) { const km = mouseLevel(F, name); if (km > 0 && F.actors[id] && WHO[id] && !d.own) mouseShape(id, t, d, F, km, directionAt); return d; }
  const A = F.actors[id]; if (!A || !WHO[id] || d.own) return d;
  const tau = x ? t - x.a : t - T.silent, post = [];
  // round 2: (the scene's direction as this piece stages it: stagedAt. Laid over what poseAll made, and what the head filter reads its looks through)
  const dirS = directionAt ? (id2, tc, F2) => stagedAt(id2, tc, F2, directionAt) : null;
  if (dirS && id === 'glm53' && name === 'hall_in3') Object.assign(d, dirS(id, t, F));
  // 1. no head snaps
  // (the chest's share of the head's turn: a fifth, src/film/follow.js. NONE for GLM 5.4 while its hand is up: its trunk there is the gesture's own (handUp
  //  below lifts it, leans it, raises that shoulder), and a chest turned 17 degrees after its head turned its NAME edge on to the camera of x_hand2: seen,
  //  lab/v11/fix/jawlife/sheets/final/plates_4.jpg)
  // (second builder of round 2: and in the hall's own scenes the share comes IN over half a second from the instant a unit has turned to the front on the spot
  //  (hall2.js: its plan's pivot; follow.js gives the chest no share while that lasts). It came on in the one frame the pivot ended: DeepSeek's left elbow
  //  and wrist 4.0 mm in one frame at p53310, the frames beside it 0.2 mm: lab/v11/fix/jawlife/tools/pr2.py steps)
  const chest = id === 'glm54' && name === 'hand' ? 0 : x && x.h2 !== undefined ? FOLLOW.chest * turned(id, t, F) : undefined;
  if (dirS && !(F.K && F.K.follow === 0)) follow(id, t, d, F, x, dirS, chest);
  // 4. inside the scenes (before the manner: what they set is what the manner breathes on)
  if (id === 'glm54') {
    if (name === 'g10' || name === 'sheet') ruleEyes(name, tau, d);
    if (name === 'hand') handUp(tau, d, x, t, k);
    if (name === 'story:silent') standUp(tau, d, t, k, post);
    if (name === 'hall_sit3') sitSettle(tau, d, k);
  }
  // 3. the hand on the mouse
  mouseShape(id, t, d, F, k, directionAt);
  // 2. the manner
  // (in the shot of the two she comes that little nearer in the picture, while she looks up at it: set before the manner reads it)
  if (id === 'glm53' && name === 'hall_in3') { const g1 = hallG1(F); d._near = 0.25 + 1.0 * ramp(hallClock(t), g1 + 0.6, g1 + 2.0); }
  // round 2: (Kimi on its feet: what it does at this instant; in the shot of the two friends its four looks, laid over what the head filter left)
  // (from the instant it begins to stand, 0.18, not 0.5: the hand's weight below follows the standing pose all the way down, so that the hand leaves the hip
  //  as it sits and is not let go in one frame half way. No frame of this cut is touched: in every scene of the table Kimi either stands or sits.)
  const act = id === 'kimi' && !d.walk && (d.stand || 0) > 0.18 ? kimiAct(t, F, x, name, WHO.kimi.seed) : null;
  if (act && act.directed && directionAt) kimiLooks(d, t, F, x, A, directionAt);
  // round 2: (ka: in the hall's own scenes the manner comes in over half a second from the instant the unit stops at its place: `arrived`)
  character(id, t, d, F, k * arrived(id, t, F, x), post, act);
  if (act && act.hand > 0 && freeHand(d, 'R')) { const up = sm(((d.stand || 0) - 0.18) / 0.82), w = k * act.hand * up; if (w > 0) { d.touch = { ...(d.touch || {}), R: hipTouch(A, w, act.drum, t, WHO.kimi.seed) }; addShrug(d, 0, 1.2 * w); } }
  // GLM 5.3, on her feet at her place: her hands find each other (in the shot of the two of them, as she looks up at the tall one); they part as she sits
  if (id === 'glm53' && x && x.h2 !== undefined) { const M = hallClock(t), p = hallPlans(F).glm53, up = sm(((d.stand || 0) - 0.18) / 0.82);
    // (g1: the instant she looks up at the tall one: src/film/hall2.js hallDirection)
    if (M !== null && p && !d.walk && up > 0) { const g1 = hallG1(F), H = HER;
      // (and as they meet she looks up at the tall one a little more: her shoulders come up, her hands close on each other and rise before her, her chin lifts;
      //  then her head goes over to one side. When the tall one has nodded to her (below: its head is down from g1 + 1.59 to 1.72 and up again at 2.04) all of
      //  that lets go)
      const w = k * ramp(M, g1 + 0.0, g1 + 1.12, ease.linear) * up, tense = window_(M, g1 + H.tense[0], g1 + H.tense[1], H.tense[2], H.tense[3]), tilt = window_(M, g1 + H.tilt[0], g1 + H.tilt[1], H.tilt[2], H.tilt[3]);
      if (w > 0) { post.push(A2 => clasp(A2, w, tense)); addShrug(d, 4.6 * tense * w); const hp = d.headPush || {};
        d.headPush = { ...hp, pitch: (hp.pitch || 0) - 4.5 * tense * w, roll: (hp.roll || 0) + 6.5 * tilt * w, neck: hp.neck ?? 0.35 }; } } }
  // GLM 5.4 has turned to her: it sees her hands find each other, and nods, once: it is all right (round 2: a nod that is seen: NOD, above)
  if (id === 'glm54' && name === 'hall_in3') { const u = M54(t) - hallG1(F), n = k * nodAt(u), hp = d.headPush || {};
    if (n) { d.headPush = { ...hp, pitch: (hp.pitch || 0) + NOD.deg * n, neck: hp.neck ?? 0.35 }; d.standLean = (d.standLean ?? 2) + NOD.lean * Math.max(n, 0);
      const E = d.eye || (d.eye = {}); E.blink = Math.max(E.blink || 0, k * NOD.blink * window_(u, NOD.down[1] - 0.1, NOD.up[0] + 0.14, 0.1, 0.14)); } }
  // DeepSeek, as it squares to the board in h2_four: its right hand comes across, smooths the place once, downwards, and goes back to its side. It does not look at Kimi
  if (id === 'deepseek' && name === 'hall_in2' && !d.walk) { const u = hallClock(t) - ticLands(F), C = TICT;
    const w = k * ramp(u, -C.reach, 0, ease.smooth) * (1 - ramp(u, C.leave[0], C.leave[1], ease.sine)), s = lerp(TIC.from, TIC.to, ramp(u, C.stroke[0], C.stroke[1])), grip = sm((u + 0.15) / 0.2) * (1 - sm((u - C.leave[0]) / 0.22));
    if (w > 0) { d.touch = { ...(d.touch || {}), R: armTouch(A, w, s, grip) }; addShrug(d, 0, 1.5 * w); }
    // (the swing past its side: out and a little back at the shoulder as the hand arrives, and in again: a bump that starts and ends at rest)
    { const xx = (u - C.past.from) / C.past.peak, sw = xx <= 0 ? 0 : k * Math.pow(xx, 4) * Math.exp(4 - 4 * xx);
      if (sw > 1e-4) post.push(A2 => A2.rig.nudge('RightArm', { roll: C.past.out * sw, yaw: -C.past.back * sw })); } }
  // what must be laid on the posed body itself (the clasp, the toes) rides in on the direction's own hook for a pose of its own (src/char/actor.js `own`):
  // the body is posed as ever, then these are laid over it, then the eyes and the pen follow as for any direction
  if (post.length) d.own = (A2, tt, dd) => { dd.own = null; A2.update(tt, dd); for (const f of post) f(A2); };
  return d;
}
