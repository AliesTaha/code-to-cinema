// fight.js (v11 round three, piece "fight"): SHE FIGHTS FOR HIM, AND IS THROWN DOWN. The second half of the scene HELD BACK (src/film/taken.js, story.js X.held), re-made
//   from the frame the two guards have brought GLM 5.4 out into the aisle. Everything before that frame is taken.js's own and is played by it.
// The owner (30 Nov, eighth block): "she doesnt fight hard enough / needs to fight / get pushed down"; (sixth) "Two arms, two guards, drag him. GLM 53 tries to stop this,
//   is pushed down, and is helped up by DeepSeek and Kimi. Then an emotional, tearful moment: he is separated from GLM 54"; (seventh) "its like he's pacifying an npc".
// What happens (seconds of the scene; FT below has every beat; "B" = the guard on his right, overseer3, the one she comes up behind; "A" = overseer2, on his left):
//   22.23        GLM 5.3 turns from her place and goes after them: out through the gap her friend left, round the end of his desk, at a jog (the walk and the run mixed)
//   24.00        THE GRAB: both her hands close on B's left forearm, the arm whose hand has him, and she throws her weight back on it. The three are stopped: B's hand is
//                dragged off his arm (24.17 to 24.3), B is turned half round, he staggers and looks round, A is pulled up short by the arm it holds
//   24.5 .. 25.1 she does not let go: she drives in between B and him, B's arm held before her in both hands like a bar, her back to him
//   25.42        B SHAKES HER OFF: one whip of that arm, out and up, and she is swung off her feet and flung back up the aisle; she keeps her feet (25.6 to 26.2: four
//                stumbling steps, a hand to the floor). B turns back and takes his arm again (26.27); the two heave him on
//   26.375       SHE COMES AGAIN: four steps and both her arms are round his waist from behind (26.875), her helmet against his back
//   26.9 .. 28.4 for a second and a half two black units haul one way and she hauls the other with him between; her feet are dragged; he looks back at her (27.3)
//   28.375       B lets go of him, steps back to her, takes her by the upper arm (28.625), tears her off him and THROWS HER DOWN the aisle the way she came: a hip (29.0),
//                a shoulder, the helmet (29.083), a slide on the mirror floor, to the end of his desk, where her friends stand
//   29.0 .. 30.6 he sees it: he WRENCHES round, out of A's hand (29.15), and gets two steps towards her, an arm out; they take him again from both sides (29.66, 29.72),
//                facing her now; he strains; they heave, and drag him away backwards on his heels, his eyes on her
//   29.62 ..     she tries to get up at once: up on one arm, the other out after him; the arm gives (30.3); she is down on her elbow, and still reaches
//   30.75 ..     Kimi and DeepSeek, who came after her and could do nothing, go down beside her, take her under the arms and lift her (31.6 to 33.1); her arm goes out
//                after him; they hold her; her face (the scene ends on it: FIGHT_LEN frames)
// How it is made: every figure is posed by src/film/fightkit.js through actor.js's `d.own`: a standing figure from footprints (src/film/gait.js: a planted foot does not
//   move), a body off its feet from keys in the world. Where two bodies meet, the one that is posed later reads the other's bones as they are at that instant (as
//   touch.js); GLM 5.3 holds an arm of a figure that is posed AFTER her, so in those seconds she poses that figure first herself (preB).
// Units: metres, seconds of the scene (tau), degrees. World: +X = along the candidates' row away from the central aisle, -Z = the telescreen (the way he is taken), +Z = the door.
import * as THREE from 'three';
import { CAST, heroDesk } from '../world/layout.js';
import { ramp, ease, lerp, clamp, window_ } from './util.js';
import { HAND, mixHand } from '/assets/characters/pose.js';
import { TOUCH_KIT as KT, touchRegister, SURF, handQuatW, onBone, dirOfBone } from './touch.js';
import { HELD, HELD_KIT } from './taken.js';
import { makeGait } from './gait.js';
import { fig, lie, kf, kfp, qUF, sm, wrap, DEG, toWorld, dirWorld, nrm, add, sub, mul, mix, cross, dot, limbHold, gripLimb, gripFingers, armBy, sampleJog, jogT, jogStride, CLIPS, footAt, mixFoot } from './fightkit.js';
import { APART, blackTouch } from './blackwalk.js';      // v11 fightjoin (APART); round 2: blackTouch for preB
import { X } from './story.js';      // round 2: (the scene's window, for the lamps that quiver: lampRock)

const { SEAT, TK, rigOf } = KT, { PUSH, LANE } = HELD_KIT, BASE = { ...KT.SCENES.held }, S53 = SEAT.glm53;
/** The scene's length in frames (story.js X.held must span exactly this). */
// ROUND 2: 948 (it was 912). Her face is no longer one hold of 84 frames (both watchers: "a still"): her, her hand out to the lens (30 frames) / HIM, from where she
// stands, his hand opening to her once more and wrenched down (36 frames) / her again: the hand comes down, her head goes down, the tear (54 frames). The brief:
// "hold her face. Longer than now if it needs it."
export const FIGHT_LEN = 948;
/** Every beat of the fight, seconds of the scene HELD BACK. dash: she sets off (taken.js HELD.dash); grab: her hands close on B's forearm; off: B's hand is dragged off his arm
 *  ([from, to]); drive: she drives in between ([from, to]); whip: B's arm throws her off ([from, she is loose]); caught: she has her feet again; regrip: B's hand is on his arm
 *  again ([from, closed]); again: she sets off again; hug: her arms are round him; strain: the hauling ([from, to]); look54: he looks back at her; turn: B lets go of him; take:
 *  B's hand has closed on her arm; loose: it lets her go; hip, shoulder, helmet: they are on the floor; rest: she lies still; wrench: he turns round ([from, to]); free: A's
 *  hand is off him; lunge: his two steps ([from, to]); caughtA, caughtB: their hands have closed on him again; heave: they go off with his arms, and he is pulled over backwards ([from, his heels trail]);
 *  prop: she pushes herself up ([from, to]); gives: her arm gives ([from, she is down]); kimi, deepseek: each is beside her; gripK, gripD: their hands on her arms ([from,
 *  closed]); lift: they lift her ([from, to]); letGo: DeepSeek lets her arm go; reach: her arm goes out ([from, to]); sink: it comes down; bow: her head goes down. */
export const FT = { dash: HELD.dash, grab: 24.0, off: [24.17, 24.3], drive: [24.5, 25.12], whip: [25.42, 25.6], caught: 26.2, regrip: [26.05, 26.27], again: 26.375, hug: 26.875, strain: [26.9, 28.4], look54: 27.3,
  turn: 28.375, take: 28.625, loose: 28.875, hip: 29.0, shoulder: 29 + 1 / 24, helmet: 29 + 2 / 24, rest: 29.5, wrench: [28.98, 29.3], free: 29.15, lunge: [29.22, 29.6], caughtB: 29.42, caughtA: 29.48, heave: [29.9, 30.73], /* v11 review24 fight6: (fault 4: x_fight_across, which opens at 29.5, opened on his second step in the air, a knee high, and an OPEN black hand coming to his shoulder: "a dance step") his turn, his two steps and the two catches are 0.23 s earlier: when the set-up opens both black hands have CLOSED on his upper arms, his feet are down, and for 0.4 s he strains against them before he is pulled over. It was wrench: [28.98, 29.45], lunge: [29.45, 29.85], caughtB: 29.66, caughtA: 29.72 */
  prop: [29.62, 30.22], gives: [30.5, 30.65], kimi: 31.0, deepseek: 31.15, gripK: [31.2, 31.42], gripD: [31.35, 31.57], lift: [31.7, 33.2],
  // v11 owner18 hold53: (the owner, eighteenth block: "they should be trying to hold her back"). DeepSeek never lets her arm go (letGo is after the scene's end). go: on her feet she goes after him, two steps ([from, held]); brace: each friend's second hand comes on her shoulder ([from, closed])
  letGo: [99, 99.3], go: [33.3, 34.05], brace: [33.62, 33.9], reach: [33.75, 34.35],
  // round 2: (close: the fingers of her hand, out to him, close on nothing; sink: the hand comes down, slowly, and falls; slump: her shoulders go with it; shake: once, her head; bow: it goes down; tear: one runs)
  close: [37.3, 37.8], sink: [37.7, 38.35], slump: [37.8, 38.5], shake: [37.95, 38.5], bow: [38.2, 39.15], tear: [38.3, 39.46], end: FIGHT_LEN / 24 };
const TG = FT.grab;

// ---- small tools ---------------------------------------------------------------------------------------------------------------------------------------------------
const L = a => a * DEG, ctx = (c, id) => ({ id, x: c.x, t: c.t, tau: c.tau, F: c.F, K: c.K, sc: CAST.some(k => k.id === id) ? c.K.scriptOf(id, c.F) : null }), at = (c, tau) => ({ ...c, tau, t: c.x.a + tau });
const OV_EYE = K => ({ ...K.EYE(), open: 0.95, squint: 0.15, roundness: 0.15, still: 0.85, lid: [0, 0], brightness: 1.15 });
/** A walk that is brought to a stand: seconds of its own clock gone by x seconds after the stop begins (its pace falls to nothing over fo), and how much of the clip is left. */
const halt = (x, fo) => (x <= 0 ? 0 : x < fo ? x - x * x / (2 * fo) : fo / 2), haltW = (x, fo) => 1 - clamp(x / fo);
/** One footfall of a gait: foot f leaves the floor at t and stands at [x, z] heading yaw (degrees) from t + sw. */
const step = (g, t, f, p, yaw, sw = 0.22, lift = 0.035, ks = 0) => g.step(t, f, { x: p[0], z: p[1], yaw: L(yaw) }, { swing: sw, lift, ks });
/** Both feet brought to stand side by side at [x, z] heading yaw (degrees). */
const gather = (g, t, p, yaw, o = {}) => g.gather(t, { x: p[0], z: p[1], yaw: L(yaw) }, { swing: 0.22, period: 0.26, ...o });
/** A gait that begins standing where a walk was brought to a stand at root r = { x, z, yaw } (actor.js's standing pose: feet 0.095 either side, 0.01 ahead). */
const gaitAt = (r, s, win = 0.36) => makeGait({ x: r.x + 0.01 * s * Math.sin(r.yaw), z: r.z + 0.01 * s * Math.cos(r.yaw), yaw: r.yaw }, { s, spread: 0.095, toeOut: 8, window: win });
/** ROUND 2 (the director, 30 Nov 07:37: "the guards' legs come first"). Where a guard only walks, is brought to a stand, or sets off, its direction is a WALK
 *  (d.walk and no d.own): src/film/blackwalk.js blackTouch then lays planted footfalls under that very trajectory, the halt with a last step and the setting off with
 *  a first one, and no foot slides (a cycle in place slid a planted foot a centimetre a frame where the body also goes sideways). What fig() would have given the
 *  trunk goes on the walk (lean, twist, side, look) and on the STAND the walk ends in or begins from (d.walk.stand: the hook in blackwalk.js blackStride), so that the
 *  figure kit takes the body over, and gives it back, in the pose it has. W = { x, z, yaw, phase (seconds of the walk clip) }; lean = the walk's own (2 = none added). */
function asWalk(d, W, lean, hips = [0, 0]) { const f = d.fig, arm = a => ({ hang: 1, swing: (a && a.swing) || 0, out: (a && a.out) ?? 7, bend: (a && a.bend) ?? 18, pronate: (a && a.pronate) ?? 22 });
  d.walk = { x: W.x, z: W.z, yaw: W.yaw, phase: W.phase, w: 1, look: f.look, lookWeight: 1, lean, twist: f.twist || 0, side: f.side || 0, limitYaw: (f.head && f.head.limitYaw) || 75,
    stand: { exact: 1, lean: f.lean ?? 2, hunch: f.hunch ?? 0.15, twist: f.twist || 0, side: f.side || 0, hipsY: 1.037 - (f.crouch || 0), hipsX: hips[0], hipsZ: hips[1], armL: arm(f.armL), armR: arm(f.armR) } };
  // v11 jaw10 jawstore8: (in the corridor the two walk UNDER A LOAD: knees bent, backs rounded: DARK_HANG.guard = [m their pelvis is carried low, how far their backs are rounded]: blackwalk.js takes d.walk.crouch and d.walk.hunch)
  if (FIGHT_DARK.on && !FIGHT_DARK.oldHang && DARK_HANG.guard) { d.walk.crouch = DARK_HANG.guard[0]; d.walk.hunch = DARK_HANG.guard[1]; }
  delete d.own; delete d.fig; return d; }
/** How far the body of a set of footprints is from a place p0 = [x, z] at its clock g, in the frame of a figure heading yaw, at size s ([to its left, ahead], m at a
 *  size of 1). Footprints' body begins to go a little before their first foot leaves the floor, and comes to rest a little after their last has landed (gait.js: its
 *  window). Where a walk hands over to footprints, or takes over from them, the standing pelvis is carried by this much, and does not jump (measured: 6 to 12 mm). */
const driftOf = (G, g, p0, yaw, s) => { const r = G.root(g), dx = r.x - p0[0], dz = r.z - p0[1], c = Math.cos(yaw), n = Math.sin(yaw); return [(dx * c - dz * n) / s, (dx * n + dz * c) / s]; };
/** The plan blackwalk.js has laid under a guard's walk at scene time tw (the halt, or the setting off), for the footprints beside it: where the walk hands over, the
 *  footprints take their feet from the plan's for a moment (a foot of the plan's is still rolling flat as the halt ends, and has begun to roll up as the walk-off
 *  begins: measured, 5 and 13 mm). Null while that plan is itself being made (it asks this file where the guard is at every instant). */
let _inPlan = false;
function planOf(c, id, tw) { if (_inPlan) return null; _inPlan = true; try { const cc = at(ctx(c, id), tw), d = blackTouch(byId[id](cc), cc, byId[id], byId); return (d && d.walk && d.walk.plan) || null; } catch (e) { if (!planOf.told) { planOf.told = true; console.warn('[fight] no plan for', id, 'at', tw, e.message); } return null; } finally { _inPlan = false; } }
/** A guard's feet where its footprints G (at clock tau) meet the walk it sets off on at tO: for the last eighth of a second the footprints take their feet from
 *  that walk's plan (its first foot has begun to roll up on to its ball as the plan begins). -> { L, R } for fightkit.js fig(), or null. */
function seamFeet(c, id, G, tau, tO) { if (tau <= tO - 0.14) return null; const W = planOf(c, id, tO + 0.3), u = sm((tau - (tO - 0.14)) / 0.1); return W ? { L: mixFoot(G.foot('L', tau), W.foot('L', tau), u), R: mixFoot(G.foot('R', tau), W.foot('R', tau), u) } : null; }
/** ROUND 2, THE HALT (the director, 30 Nov 07:37: from the cut to the stand "a planted foot slides sideways 5 to 6 mm in 1/48 s"). Each guard walks the walk that
 *  blackwalk.js plans under taken.js's own trajectory, planted footfalls, up to the instant it is stopped (tW: B at the grab, A a tenth of a second after). From there
 *  this file poses it, and its FOOTPRINTS BEGIN WHERE THAT PLAN HAS ITS FEET at tW: the foot that is down stays where it is; the foot that is in the air comes down
 *  short, a stopping step, by where the body will stand; the first turn that follows begins with the foot that was left behind.
 *  (To let the plan itself bring them to a stand, walk2's "cleaner way", was built first and measured: a body braked from 1.25 m/s to nothing in a quarter of a second
 *  is given its last two footfalls AT its final stance, the first of them half a second before it gets there: guard A stood in a split of 0.91 m, its pelvis 18 cm down.) */
const HG = {};
function haltGait(c, id, P) { if (HG[id]) return HG[id]; const isB = id === 'overseer3', k = isB ? 'B' : 'A', W = planOf(c, id, TG - 0.3), s = P.s['s' + k], r = P['r' + k], tW = TG + STOP[k][0];
  // (no plan to begin from, which should not be: the footprints begin standing where the walk is stopped, as in round 1, and the fault is said once)
  if (!W || !W.feet) { if (!haltGait.told) { haltGait.told = true; console.warn('[fight] haltGait: no plan under', id, ': its footprints begin from a stand'); } const g0 = gaitAt(r, s); (isB ? P.moveB : P.moveA)(g0, null); const G0 = g0.build(); G0.air = null; G0.tW = tW; G0.st = null; return G0; }
  const h = [Math.sin(r.yaw), Math.cos(r.yaw)], st = { L: W.foot('L', tW), R: W.foot('R', tW) };
  const g = makeGait({ x: r.x + 0.01 * s * h[0], z: r.z + 0.01 * s * h[1], yaw: r.yaw }, { s, spread: 0.095, toeOut: 8, window: 0.36 }); let air = null;
  for (const f of ['L', 'R']) { const rec = W.feet[f]; let i = rec.length - 1; while (i > 0 && rec[i].t0 > tW) i--;      // (the footfall this foot stands on, or has just left)
    g.feet[f][0].p = rec[i].p.slice(); g.feet[f][0].yaw = rec[i].yaw;
    // (in the air: it would have landed the walk's reach ahead of a body that walks on, and, as taken.js's walk also goes sideways, across the other foot's line
    //  (measured). The body is being stopped: it comes down on its own side of where the body will stand, 0.14 m before it, when the walk would have set it down or sooner)
    if (st[f].sup < 1 && rec[i + 1]) { air = f; const tL = tW + clamp(rec[i + 1].t0 - tW, 0.08, 0.2), sg = f === 'L' ? 1 : -1, half = 0.065 * s, ahead = 0.14 * s;
      g.fall(f, Math.min(rec[i].t1, tW - 0.02), tL, [r.x + Math.cos(r.yaw) * sg * half + h[0] * ahead, r.z - Math.sin(r.yaw) * sg * half + h[1] * ahead], r.yaw, { lift: 0.03, ks: 0.3 }); } }
  const along = f => { const q = g.feet[f][g.feet[f].length - 1].p; return q[0] * h[0] + q[1] * h[1]; }, rear = along('L') < along('R') ? 'L' : 'R';
  (isB ? P.moveB : P.moveA)(g, rear); const G = g.build(); G.air = air; G.tW = tW; G.st = W; return (HG[id] = G); }
/** A guard's feet for fig() while its walk is brought to a stand (tW .. tW + 0.12): the footprints', the foot that was in the air mixed in from where the plan had it. */
function haltFeet(G, tau) { const u = sm((tau - G.tW) / 0.12), W = G.st, tp = G.tW + Math.min(tau - G.tW, 0.04), F2 = { L: G.foot('L', tau), R: G.foot('R', tau) }; if (W && u < 1) for (const f of ['L', 'R']) F2[f] = mixFoot(W.foot(f, tp), F2[f], u); return F2; }      // (both: the foot that is down may have begun to roll up on to its ball in the plan)
/** Where a guard's walk has its root as it goes off with him (B: overseer3), and how far into the walk clip it is. */
const offRoot = (isB, tau, K, F, P, s) => { const off = offDist(tau, K), A = F.actors[isB ? 'overseer3' : 'overseer2'], ws = A.walkSpeed * s, o = isB ? P.offB : P.offA;
  return { x: o[0] + (isB ? 0 : 0.075 * sm(off / 1.2)), z: o[1] - off + 0.01 * s, yaw: Math.PI, phase: K.EXIT.phase + (isB ? 0 : APART) + off / ws }; };
/** A look that goes ROUND from the point a to the point b, about the looker's own head, and no further round from the way its body heads than `cap` degrees (what a
 *  neck does before the body has turned). o = { x, z, yaw }: the looker. Round 2: these looks were mixed as points, on a line that passed the looker's own head: its
 *  head went round 65 degrees in 1/96 s (measured). */
const lookRound = (o, a, b, u, cap = 125) => { const ya = Math.atan2(a[0] - o.x, a[2] - o.z), yb = ya + wrap(Math.atan2(b[0] - o.x, b[2] - o.z) - ya) * u, yy = o.yaw + clamp(wrap(yb - o.yaw), -L(cap), L(cap)), r = lerp(Math.hypot(a[0] - o.x, a[2] - o.z), Math.hypot(b[0] - o.x, b[2] - o.z), u);
  return [o.x + r * Math.sin(yy), lerp(a[1], b[1], u), o.z + r * Math.cos(yy)]; };
/** A hand of `me` closed on the upper arm of `rig` (touch.js's own hold: the same place on the arm, the same fingers, fitted there on the mesh; as taken.js gripArm). */
function armGrip(meRig, mine, rig, armSide, on, closed, away = 0, o = {}) { const h = KT.armHold(rig, armSide, o.at ?? TK.at, (o.round ?? 30) * DEG); if (o.flip) h.f = mul(h.f, -1); const G0 = TK.palm, roll = G0.roll * DEG, cr = Math.cos(roll), sr = Math.sin(roll), big = clamp((rig.root.scale.x / meRig.root.scale.x - 0.9346) / 0.0561, -0.5, 1.5);
  const th = mine === 'R' ? cross(h.n, h.f) : cross(h.f, h.n), nb = [cr * h.n[0] - sr * th[0], cr * h.n[1] - sr * th[1], cr * h.n[2] - sr * th[2]];
  return { w: on, target: add(h.p, mul(h.n, away + (o.out ?? 0) /* v11 fightB6: */)), point: [SURF.palm[0] + G0.px, SURF.palm[1] - lerp(G0.py, TK.py106, big) - (o.py ?? 0), SURF.palm[2] + G0.pz], quat: handQuatW(mine, h.f, nb), poleWorld: o.poleWorld || [0, -0.5, 0.9], fingers: mixHand(TK.open, mixHand(TK.grip, TK.grip106, big), closed), clav: { fwd: 6, up: 2 } }; }
/** An arm that hangs or is thrown about with nothing in its hand: a `touch` entry from where the wrist is (from the arm's own shoulder joint, in the frame its figure is posed
 *  in: metres at a size of 1), the way the fingers point and the way the back of the hand faces (world), where the elbow points (that frame). */
const loose = (side, k, w = 1) => ({ w, local: k.l, rel: 1, point: 'wrist', quat: handQuatW(side, k.f, k.n), pole: k.p || [side === 'L' ? 0.4 : -0.4, -1, -0.3], fingers: k.h || HAND.relaxed, clav: k.c ? { fwd: k.c[0], up: k.c[1] } : { fwd: 0, up: 0 } });
const SPLAY = { Thumb: [-10, -30, 6, 6, 4], Index: [3, 6, 4, 6], Middle: [4, 6, 4, 0], Ring: [5, 7, 4, -5], Pinky: [7, 8, 5, -10] }, CLAW = { Thumb: [6, -18, 8, 20, 14], Index: [22, 34, 20, 5], Middle: [24, 36, 22, 0], Ring: [26, 38, 22, -4], Pinky: [28, 38, 22, -8] };
/** A hand held out to somebody it cannot reach: open, the fingers a little bent, as if to close. */
const REACH = mixHand(SPLAY, CLAW, 0.34);
/** round 2: the same seen from far off (the watcher, of his hand in `across`: "a flat blade, fingers together"): the fingers stand well apart. */
const WIDE = { Thumb: [-14, -40, 4, 6, 3], Index: [6, 10, 6, 15], Middle: [7, 10, 6, 2], Ring: [8, 11, 6, -11], Pinky: [10, 12, 7, -24] };

// ---- the plan: made once, from the scene as taken.js leaves it at the grab ----------------------------------------------------------------------------------------------
// Her way: taken.js's own out of the row (along the gap between the desks and the chairs, through her friend's place), round the end of his desk a little nearer it
// (WAY.xc), and half a metre down the aisle to where B's elbow will be within her reach at the grab (measured: lab/v11/fix/fight/tools/p_bones.js).
const WAY = { xc: 1.27, run: 0.45 }, STOP = { B: [0, 0.24], H: [0.02, 0.26], A: [0.10, 0.24] };      // STOP: when each of the three is brought to a stand ([seconds after the grab, over how long])
/** Where things are (world x, z). xH: the line he is on. zTurn: where he stands when B has him again; zHeave: after the heave; zTug: after the hauling (they gain a quarter
 *  of a metre on her); rest: where her pelvis comes to rest on the floor; up: where she stands when she has been lifted; kimi, deepseek: where the two stand and watch
 *  (behind the end of his desk); vOff: the pace at which he is dragged off. */
const PL = { xH: 0.34, zTurn: -37.86, zHeave: -37.92, zTug: -38.33, rest: [0.5, -36.84], up: [0.5, -37.34], kimi: [1.62, -35.95], deepseek: [2.45, -35.95], vOff: 1.25 };
/** The hauling (26.9 to 28.4). Three times the two black units heave him on (SURGE: when each heave begins; Q: metres gained by one); between the heaves she heaves him back
 *  (PULL: 0..1); her feet are dragged over the floor by each heave (SKID: metres her feet have been dragged, and SKIDDING: 0..1 while they are). */
const SURGE = [27.16, 27.66, 28.12], Q = (PL.zTug - PL.zHeave) / 3, PULL = tau => Math.max(window_(tau, 27.42, 27.7, 0.12, 0.1), window_(tau, 27.9, 28.16, 0.12, 0.1));
const SKID = tau => Q * SURGE.reduce((a, t0) => a + sm((tau - t0 - 0.06) / 0.3), 0), SKIDDING = tau => Math.max(...SURGE.map(t0 => window_(tau, t0 + 0.04, t0 + 0.38, 0.08, 0.1)));
/** The wedge (24.75 to 25.4): B wrenches at the arm she holds before it throws her off (JERK: about -0.2 .. 1, x = seconds after the grab).
 *  Round 2 (the watcher: "the wrenches tick: one blurred frame, two identical sharp ones, four times over: an 8 Hz stutter between held poses"): three wrenches, unevenly
 *  spaced (4 and 6 frames apart; the whip follows the third after 2), each struck in a sixteenth of a second, each swinging back past where it began and dying
 *  away into the next: nothing is held between them. */
const WRENCH = [[0.9, 0.8], [1.07, 1], [1.32, 0.75]], wrench1 = u => (u <= 0 ? 0 : sm(u / 0.06) * Math.exp(-Math.max(0, u - 0.06) / 0.1) * Math.cos(Math.max(0, u - 0.06) * 2 * Math.PI / 0.34));
const JERK = x => WRENCH.reduce((a, [t0, k]) => a + k * wrench1(x - t0), 0) * (1 - ramp(x, 1.4, 1.5));
// v11 owner18 hold53: HELD BACK BY HER FRIENDS. HB: where each friend stands to hold her (x: metres to her side; z: before where she was lifted, -Z is ahead), how far her pelvis goes on (go), her step, and the lean of her trunk (degrees).
const HB = { x: 0.52, z: -0.58, xD: 0.48, zD: -0.5, yawK: 80, yawD: 275, go: 0.5, step: 0.62, drop: 0.1, lean: 24, ...((globalThis.__fight && globalThis.__fight.hb) || {}) };
/** She strains after him against the four hands, twice (0..1). */
const SURGE53 = tau => Math.max(window_(tau, FT.reach[1] + 0.1, FT.reach[1] + 0.78, 0.26, 0.3), 0.8 * window_(tau, FT.reach[1] + 0.86, FT.reach[1] + 1.5, 0.24, 0.3));
// v11 fightB1: THE LOAD in x_fight_across (29.5 to 30.33 s; fault #4: 'legs hold one wide stance 13 frames' while nothing strains): held by both arms he throws himself at her TWICE more before he is pulled over (LOADB1: 0..1; LOADT: which shoulder leads, -1..1), and each time the two that hold him are loaded: they go down into their knees and their trunks answer. LOADB1K = 0 takes it out.
/* v11 fightB1: */ const LOADB1K = (globalThis.__fight && globalThis.__fight.loadB1) ?? 1, LOADB1 = tau => LOADB1K * Math.max(window_(tau, 29.52, 29.74, 0.08, 0.12), 0.85 * window_(tau, 29.74, 29.93, 0.07, 0.1)), LOADT = tau => LOADB1K * (window_(tau, 29.52, 29.74, 0.08, 0.12) - 0.85 * window_(tau, 29.74, 29.93, 0.07, 0.1));
// v11 fightB1: her helmet lay 4 to 6 mm IN the floor as it struck (the scene's frames 698 to 702) and her right arm 3 to 6 mm from 737 to 750 (tools/p_floor2.js, work/floor_0.txt): her whole body is carried that much higher in those frames (her trunk then lies 6 mm off the floor for them)
/* v11 fightB1: */ const LIFTB1 = tau => { const f = tau * 24; return Math.max(((globalThis.__fight && globalThis.__fight.liftHead) ?? 0.0065) * window_(f, 696.5, 703.5, 1.5, 1.5), 0.0065 * window_(f, 735, 752, 2, 2)); };
const kB2 = n => { try { const k = globalThis.film && globalThis.film.K && globalThis.film.K.fightB2; return (k && k[n]) || {}; } catch (e) { return {}; } };      // v11 fightB2:
// v11 fightB4: THE TAKERS' FEET SLIDE as he throws himself at her in x_fight_across (LOADB1's two lunges, 29.52 to 29.93 s): both feet of each are dragged 3 cm towards him by the first and 2.5 more by the second, and are back under them by 29.81 s, before they step off with him (the seam to their walk at 29.81 reads the plan's own feet)
const SLIDE_B4 = (globalThis.__fight && globalThis.__fight.slide) ?? 1, slideAt = tau => SLIDE_B4 * (0.03 * ramp(tau, 29.55, 29.66) + 0.025 * ramp(tau, 29.7, 29.76)) * (1 - ramp(tau, 29.76, 29.81));
function slideB4(d, G, tau) { const z = slideAt(tau); if (!(z > 0) || FIGHT_DARK.on) return; const f = sd => { const q = G.foot(sd, tau); return { ...q, p: [q.p[0], q.p[1] + z] }; }; d.fig.feet = { L: f('L'), R: f('R') }; }
const ARM_DROP_B4 = (globalThis.__fight && globalThis.__fight.armDrop) ?? 1;      // v11 fightB4:
let _PL = null;
function plan(c) { if (_PL) return _PL; const { K, F } = c, sc = id => F.actors[id].rig.root.scale.x, s53 = sc('glm53'), sB = sc('overseer3'), sA = sc('overseer2'), sH = sc('glm54'), sK = sc('kimi'), sD = sc('deepseek'), P = {};
  // -- her way and her jog: w = the run's share (it comes in as she gets going), cyc = cycles gone by, dist = metres gone, each every 1/240 s from the dash to the grab.
  //    The start is the film's own (K.EXIT.phase: the left foot under her, the right about to swing); at the grab her left foot has just come down ahead of her.
  { const g0 = [S53[0] + 0.03, S53[2]], dl = (LANE - g0[1]) / Math.sin(L(8)), way = K.makePath(g0[0], g0[1], L(278), [['l', dl], ['a', L(-8), 0.6], ['l', g0[0] - dl * Math.cos(L(8)) - 0.6 * Math.sin(L(8)) - WAY.xc], ['a', L(-90), 0.42], ['l', WAY.run]]);
    const n = Math.round((TG - FT.dash) * 240), dt = 1 / 240, c0 = K.EXIT.phase / CLIPS.walk.T, cEnd = 0.217 + 0.035, want = Math.round(way.total / (jogStride(0.45) * s53) - (cEnd - c0)) + (cEnd - c0);      // (cycles from the start to the grab: a whole number and the part that sets the left foot down)
    const run = (wMax, rate) => { const cyc = new Float64Array(n + 1), dst = new Float64Array(n + 1), ws = new Float64Array(n + 1); cyc[0] = c0;
      for (let i = 0; i < n; i++) { const t = i * dt, w = wMax * ramp(t, 0.1, 0.95), go = ramp(t, 0, 0.32, ease.linear), v = rate * go / jogT(w); ws[i] = w; cyc[i + 1] = cyc[i] + v * dt; dst[i + 1] = dst[i] + v * jogStride(w) * s53 * dt; } ws[n] = ws[n - 1]; return { cyc, dst, ws }; };
    // (two numbers are free, how much of the run there is and how fast the cycle goes: they are set so that she is at the end of her way, and at that count of her cycle, at the grab)
    let wMax = 0.45, rate = 1; for (let k = 0; k < 40; k++) { const r = run(wMax, rate), dc = r.cyc[n] - c0, per = r.dst[n] / dc; rate *= want / dc; wMax = clamp(wMax + 0.6 * (way.total / want - per) / (s53 * (jogStride(1) - jogStride(0))), 0, 1); }
    const J = run(wMax, rate); P.way = way; P.jog = { ...J, n, dt, wMax, rate, at: tau => { const x = clamp((tau - FT.dash) / dt, 0, n), i = Math.min(n - 1, Math.floor(x)), u = x - i; return { cyc: lerp(J.cyc[i], J.cyc[i + 1], u), dist: Math.min(way.total, lerp(J.dst[i], J.dst[i + 1], u)), w: lerp(J.ws[i], J.ws[i + 1], u) }; } };
    // her feet as the jog leaves them at the grab, read off her own rig (which is then put back as it was): [x, z] under each ankle, how high it is, how the foot is pitched
    const A = F.actors.glm53, rig = A.rig, keep = rig.snapshot(), e = way.at(way.total), jt = P.jog.at(TG), o = { x: e.x, z: e.z, yaw: e.yaw }; sampleJog(A, jt.cyc, jt.w);
    const ft = S2 => { const p = rig.cp(rig.bones[S2 + 'Foot']), tb = rig.cp(rig.bones[S2 + 'ToeBase']), w = toWorld(o, [p.x, p.y, p.z], s53), wt = toWorld(o, [tb.x, tb.y, tb.z], s53); return { p: [w[0], w[2]], y: w[1], pitch: Math.atan2(w[1] - wt[1], Math.hypot(wt[0] - w[0], wt[2] - w[2])) / DEG }; };
    P.feet53 = { L: ft('Left'), R: ft('Right') }; P.end53 = o; rig.applySnapshot(keep); }
  // -- where the three are brought to a stand (taken.js's own directions, their clocks slowed to nothing: no rig is posed for this)
  const stood = (id, k) => { const d = BASE[id](at(ctx(c, id), TG + STOP[k][0] + STOP[k][1] / 2)), w = d.walk; return { x: w.x, z: w.z, yaw: w.yaw ?? Math.PI }; };
  const rB = P.rB = stood('overseer3', 'B'), rA = P.rA = stood('overseer2', 'A'), rH = P.rH = stood('glm54', 'H'); P.s = { s53, sB, sA, sH, sK, sD };
  const xB = PL.xH + 0.61, xA = PL.xH - 0.60, cB1 = P.cB1 = [rB.x + 0.11, rB.z + 0.22], cB2 = P.cB2 = [cB1[0] + 0.2, cB1[1] + 0.02];
  // -- B's feet. Hauled round by its left arm it turns to its left to face what has hold of it (24.28 to 24.85: two steps). After it has thrown her off it turns back and
  //    goes up beside him (25.74 to 26.25). The heave, and three steps of the hauling. Then two steps back to her (28.4 to 28.74); it turns as it throws her (to 29.12);
  //    it takes him as he comes past, turns to the way they go (29.98 to 30.44), and stands square for the walk.
  //    (round 2: these moves are laid on footprints that begin where its walk has its feet when it is stopped: haltGait; `first`: the foot that was left behind)
  P.moveB = (g, first) => { g.pivot(TG + 0.28, L(268), { x: cB2[0], z: cB2[1], swing: 0.26, period: 0.31, lift: 0.04, ...(first ? { first } : {}) });
    gather(g, TG + 0.92, [cB2[0] + 0.07, cB2[1]], 266, { first: 'R', swing: 0.18, period: 0.2 });
    g.pivot(25.74, L(180), { x: xB, z: PL.zTurn + 0.04, first: 'R', swing: 0.24, period: 0.27, lift: 0.045 });
    gather(g, 26.36, [xB, PL.zHeave - 0.02], 180, { first: 'L', swing: 0.24, period: 0.27 });
    gather(g, SURGE[0] - 0.04, [xB, PL.zHeave + Q - 0.02], 180, { first: 'L' }); gather(g, SURGE[1] - 0.04, [xB, PL.zHeave + 2 * Q - 0.02], 180, { first: 'L' }); step(g, SURGE[2] - 0.04, 'L', [xB - 0.1, PL.zTug - 0.02], 180, 0.22);
    step(g, 28.40, 'R', [xB + 0.12, PL.zTug + 0.22], 180, 0.18); step(g, 28.58, 'L', [xB - 0.09, PL.zTug + 0.36], 184, 0.18);
    step(g, 28.77, 'R', [xB + 0.16, PL.zTug + 0.12], 228, 0.17); step(g, 28.95, 'L', [xB + 0.02, PL.zTug + 0.5], 262, 0.18, 0.05);
    g.pivot(29.5, L(180), { x: xB, z: PL.zTug + 0.12, first: 'R', swing: 0.2, period: 0.22, lift: 0.04 });
  }; P.offB = [xB, PL.zTug + 0.12];
  // -- his feet. Yanked back by the arm B has, his right foot goes back (24.26) and he is turned half to his right. A hauls him round to the front again (25.55 to 26.09);
  //    the heave; the hauling, a hand's breadth at a time. Let go from behind, he lurches a step (28.66); he turns right round to his right in four footfalls (28.98 to
  //    29.44); two steps towards her (29.46 to 29.84). Then he is held, and his feet stay where they are until he is pulled off them (fig: feet given outright).
  //    (round 2: he is yanked 0.16 m back up the aisle and a little to the side she is on, it was 0.09 and -0.02: when she drives in between, her arm is within his reach)
  { const g = gaitAt(rH, sH), x = PL.xH; g.pivot(TG + 0.26, L(128), { x: rH.x + 0.07, z: rH.z + 0.16, swing: 0.24, period: 0.3, first: 'R' });
    g.pivot(25.55, L(180), { x, z: PL.zTurn, first: 'L', swing: 0.24, period: 0.3 });
    gather(g, 26.40, [x, PL.zHeave], 180, { first: 'R', swing: 0.22, period: 0.25 });
    gather(g, SURGE[0], [x, PL.zHeave + Q], 180, { first: 'R', swing: 0.18, period: 0.2 }); gather(g, SURGE[1], [x, PL.zHeave + 2 * Q], 180, { first: 'R', swing: 0.18, period: 0.2 }); gather(g, SURGE[2], [x, PL.zTug], 180, { first: 'R', swing: 0.18, period: 0.2 });
    gather(g, 28.62, [x, PL.zTug - 0.2], 180, { first: 'L', swing: 0.16, period: 0.18 });
    // v11 owner27 fight8: (review24 fault 4, x_fight_across: "a high-knee prance". fight6 moved FT's beats 0.23 s earlier, but the FOOTFALLS stood here with their own numbers: his two
    //  steps towards her fell at 29.46 and 29.66, frames 0 to 3 and 5 to 8 of the set-up, a knee up in each (measured, tools/p_legs.js: toe 52 and 59 mm off the floor). Now the turn's four
    //  footfalls end at 29.30 and the two steps at 29.40 and 29.49: BOTH FEET ARE DOWN on the set-up's first frame (29.5) and stay down, 0.28 m apart, until he is pulled over.
    //  It was pivot(28.98, .. swing: 0.1, period: 0.115 ..); step(g, 29.46, 'R', .., 0.18, ..); step(g, 29.66, 'L', .., 0.18, ..))
    g.pivot(28.98, 0, { x: x + 0.02, z: PL.zTug - 0.12, first: 'R', swing: 0.07, period: 0.08, lift: 0.03 });
    step(g, 29.30, 'R', [x - 0.08, PL.zTug + 0.22], 0, 0.1, 0.03, 0.5); step(g, 29.39, 'L', [x + 0.13, PL.zTug + 0.5], 2, 0.1, 0.03, 0.5);
    P.gH = g; }
  // -- A's feet. Pulled up short, it turns to its right to see (24.42 to 25.0); it hauls him round and on (25.5 to 26.04); the heave; the hauling. When he tears himself
  //    out of its hand it goes on a step (29.14), then three steps back (29.36 to 30.04) to take him again, and stands square for the walk.
  P.moveA = (g, first) => { g.pivot(TG + 0.42, L(146), { x: rA.x, z: rA.z - 0.02, swing: 0.26, period: 0.32, first: first || 'R' });
    g.pivot(25.5, L(180), { x: xA, z: PL.zTurn - 0.12, first: 'L', swing: 0.24, period: 0.3 });
    gather(g, 26.34, [xA, PL.zHeave - 0.14], 180, { first: 'R', swing: 0.24, period: 0.27 });
    gather(g, SURGE[0] - 0.06, [xA, PL.zHeave + Q - 0.14], 180, { first: 'R' }); gather(g, SURGE[1] - 0.06, [xA, PL.zHeave + 2 * Q - 0.14], 180, { first: 'R' }); gather(g, SURGE[2] - 0.06, [xA, PL.zTug - 0.14], 180, { first: 'R' });
    step(g, 29.14, 'R', [xA + 0.1, PL.zTug - 0.42], 176, 0.18); step(g, 29.32, 'L', [xA - 0.1, PL.zTug - 0.04], 180, 0.18); step(g, 29.5, 'R', [xA + 0.1, PL.zTug + 0.12], 180, 0.18); step(g, 29.68, 'L', [xA - 0.1, PL.zTug + 0.12], 180, 0.18);
  }; P.offA = [xA, PL.zTug + 0.12];
  // -- her feet from the grab. Her left has just come down; the right comes up beside it, wide (24.0 to 24.2): she sits back on the arm. Three steps in between the two
  //    (24.5 to 25.1), turning to face B, her back to her friend. Flung off, three steps to keep her feet, turning to face them again (25.46 to 25.95): she stands one foot before the other. Four steps at him
  //    (26.375 to 27.02): her feet come down wide of his heels, a foot's length behind them. Then they are dragged (SKID); twice she plants one again.
  { const g = gaitAt(P.end53, s53, 0.3), f = P.feet53; g.feet.L[0].p = f.L.p.slice(); g.feet.R[0].p = f.R.p.slice(); const e = P.end53, hx = cB2[0] - 0.56, hz = cB2[1] + 0.02, x = PL.xH;
    step(g, TG + 0.0, 'R', [e.x + 0.17, e.z - 0.04], 186, 0.2, 0.05);
    step(g, 24.50, 'L', [hx + 0.02, hz + 0.2], 140, 0.2); step(g, 24.72, 'R', [hx, hz + 0.1], 100, 0.18); step(g, 24.92, 'L', [hx, hz - 0.1], 92, 0.18);
    step(g, 25.46, 'R', [hx + 0.04, hz + 0.5], 118, 0.2, 0.12); step(g, 25.5, 'L', [hx - 0.02, hz + 0.72], 150, 0.24, 0.1); step(g, 25.78, 'R', [hx + 0.16, hz + 0.98], 166, 0.17, 0.03);
    step(g, 25.97, 'L', [hx - 0.1, hz + 0.92], 141, 0.13, 0.02);      // round 2: (she has not her balance yet: the left foot is caught back, short, behind the right one's line)
    step(g, 26.375, 'R', [x + 0.3, hz + 0.33], 186, 0.165, 0.05, 0.5); step(g, 26.54, 'L', [x + 0.06, hz - 0.01], 184, 0.17, 0.05, 0.6); step(g, 26.71, 'R', [x + 0.19, PL.zHeave + 0.30], 174, 0.16, 0.04, 0.4); step(g, 26.87, 'L', [x - 0.17, PL.zHeave + 0.28], 186, 0.15);
    step(g, 27.5, 'R', [x + 0.22, PL.zHeave + 0.37], 172, 0.13, 0.03); step(g, 27.97, 'L', [x - 0.2, PL.zHeave + 0.34], 188, 0.13, 0.03);      // (planted again between two heaves; on the floor these places are SKID further on)
    P.g53 = g; P.feetTake = { L: [x - 0.2, PL.zTug + 0.34], R: [x + 0.22, PL.zTug + 0.37] }; }
  // -- Kimi and DeepSeek. Each from its place along the gap to stand behind the end of his desk (Kimi from 23.2, DeepSeek from 24.0) and turn to it. When she is down they
  //    go to her: Kimi round her head to her left side, DeepSeek down between her and the desk's end to her right (29.62 / 29.82 on); as she comes up they go with her.
  { const dl = (LANE - S53[2]) / Math.sin(L(8)), lane = (id, s, x1, t0, yawEnd, back = 0) => { const s0 = [SEAT[id][0] + 0.03, SEAT[id][2]], g = makeGait({ x: s0[0], z: s0[1], yaw: L(278) }, { s, spread: 0.095, toeOut: 8, window: 0.5 });
      const t1 = g.walk(t0, [['l', dl], ['a', L(-8), 0.6], ['l', s0[0] - dl * Math.cos(L(8)) - 0.6 * Math.sin(L(8)) - x1]], { step: 0.74, period: 0.37, swing: 0.33 }); g.pivot(t1 + 0.05, L(yawEnd), { swing: 0.24, period: 0.28, ...(back ? { x: x1 + back, z: LANE + 0.02, swing: 0.2, period: 0.23, lift: 0.04 } : {}) }); P['t1_' + id] = t1; return g; };
    // round 2 (the two watchers: "Kimi and DeepSeek are furniture ... shop dummies while she lands at their feet"). Kimi gets to the end of the desk as she is flung at
    // it: its turn to her is a start BACK, a fifth of a metre (lane's `back`); when she is up and gone past its hand it goes after her, to where it would have stood, and no further.
    const gK = lane('kimi', sK, PL.kimi[0], HELD.follow.kimi, 228, 0.2), gD = lane('deepseek', sD, PL.deepseek[0], HELD.follow.deepseek, 236), r = PL.rest, u = PL.up;
    gather(gK, Math.max(26.44, P.t1_kimi + 1.0), [PL.kimi[0], PL.kimi[1]], 228, { first: 'L', swing: 0.2, period: 0.24 });
    step(gK, 28.70, 'L', [PL.kimi[0] - 0.2, PL.kimi[1]], 226, 0.2);                                                     // (a step towards it as she is torn off him, and no further)
    // (Kimi round her head, which lies at the mouth of the gap: out into the aisle on the door side of it, and down to her left shoulder. DeepSeek on along the gap,
    //  round the corner of the desk, a hand's breadth clear of it, to her right shoulder)
    const tk = gK.walk(29.68, [['a', L(52), 0.35], ['l', 0.95], ['a', L(-100), 0.3]], { step: 0.6, period: 0.29, swing: 0.25, first: 'R' }); gather(gK, tk + 0.03, [r[0] - 0.58, r[1] + 0.66], 180, { swing: 0.2, period: 0.22 });
    const td = gD.walk(29.8, [['a', L(40), 0.3], ['l', 1.02], ['a', L(-96), 0.2]], { step: 0.62, period: 0.29, swing: 0.25, first: 'L' }); gather(gD, td + 0.03, [r[0] + 0.5, r[1] + 0.7], 180, { swing: 0.2, period: 0.22 }); P.tK = tk + 0.45; P.tD = td + 0.45;
    gather(gK, FT.lift[0] + 0.3, [u[0] - 0.5, r[1] + 0.2], 180, { first: 'R', swing: 0.24, period: 0.27 }); gather(gD, FT.lift[0] + 0.35, [u[0] + 0.53, r[1] + 0.22], 180, { first: 'L', swing: 0.24, period: 0.27 });
    gather(gK, FT.lift[0] + 1.0, [u[0] - 0.68, u[1] + 0.1], 180, { first: 'R', swing: 0.24, period: 0.27 }); gather(gD, FT.lift[0] + 1.05, [u[0] + 0.68, u[1] + 0.12], 180, { first: 'L', swing: 0.24, period: 0.27 });
    // v11 owner18 hold53: as she goes after him each turns in to her and goes with her, half a step ahead of her shoulder: it stands in her way, facing her
    // (Kimi before her left shoulder, turned to her: it stands in her way. DeepSeek at her right side, turned to her, a little behind her shoulder: her right arm is out before it)
    gK.pivot(FT.go[0] + 0.08, L(HB.yawK), { x: u[0] - HB.x, z: u[1] + HB.z, first: 'R', swing: 0.2, period: 0.23, lift: 0.04 }); gD.pivot(FT.go[0] + 0.04, L(HB.yawD), { x: u[0] + HB.xD, z: u[1] + HB.zD, first: 'R', swing: 0.2, period: 0.23, lift: 0.04 });
    P.gK = gK; P.gD = gD; }
  for (const k of ['gH', 'g53', 'gK', 'gD']) P[k] = P[k].build();      // (round 2: the two guards' footprints are made by haltGait, once the plan stands)
  return (_PL = P); }

// =====================================================================================================================================================================
// GLM 5.3
// =====================================================================================================================================================================
/** Her right hand held before her own chest as she leaves her place (taken.js hold53: her desk and its lamp are at that elbow). */
const hold53 = (yaw, w) => { const f = [Math.sin(yaw), 0, Math.cos(yaw)], l = [Math.cos(yaw), 0, -Math.sin(yaw)];
  return { w, local: [0.06, -0.30, 0.16], rel: 1, point: 'wrist', quat: handQuatW('R', [0.75 * f[0] + 0.35 * l[0], -0.55, 0.75 * f[2] + 0.35 * l[2]], [0.5 * f[0] - 0.6 * l[0], 0.6, 0.5 * f[2] - 0.6 * l[2]]), pole: [-0.8, -0.6, -0.3], fingers: HAND.relaxed, clav: { fwd: 0, up: 0 } }; };
/** Where each of her hands takes B's left forearm (metres down it from the elbow), and how far that hand's fingers close for it. */
const HOLD = { L: { at: 0.14, curl: 0.62 }, R: { at: 0.06, curl: 0.56 } };
/** Her two hands on B's left forearm as B is posed now: on = taken over, closed = the fingers, away = metres off the shell, slip = metres they have slid down it. Each
 *  hand lies on the side of the forearm that faces her own shoulder, and over the top of it. */
function onForearm(rB, sh, on, closed, away, slip = 0) { const T = {};
  for (const side of ['L', 'R']) { const h0 = limbHold(rB, 'LeftForeArm', HOLD[side].at + slip, [0, 1, 0]), to = nrm(add(nrm(sub(sh[side], h0.p)), [0, 0.55, 0])), h = limbHold(rB, 'LeftForeArm', HOLD[side].at + slip, to);
    T[side] = gripLimb(side, h, 1, on, closed, away + 0.006, { curl: HOLD[side].curl, thumb: 0.45, roll: 14, poleWorld: [side === 'L' ? -0.5 : 0.5, -0.8, 0.3], clav: { fwd: 10 * on, up: 4 * on } }); }
  return T; }
/** Her two hands on his waist from behind, as he is posed now: each palm on the back of his waist, to one side (a point of his own Spine joint's frame: its shell is 78 to 116 mm
 *  from that joint's line there: lab/v11/fix/fight/tools/p_limb.js), the right hand low, the left above it, the fingers going on round him. on, away as above. */
const HUG_R = 0.103, HUG = { ...mixHand(HAND.flat, CLAW, 0.6), Thumb: [-8, -62, 6, 10, 8] };
function hugArms(r54, o, on, away = 0, open = 0) { const s = r54.root.scale.x, T = {};
  for (const [side, a, y, r] of [['R', -140, 0.03, HUG_R], ['L', 140, 0.03, HUG_R]]) { const ca = Math.cos(L(a)), sa = Math.sin(L(a)), n = dirOfBone(r54, 'Spine', [sa, 0, ca]), tng = dirOfBone(r54, 'Spine', side === 'R' ? [ca, -0.12, -sa] : [-ca, -0.12, sa]);
    const p = onBone(r54, 'Spine', [sa * (r + 0.003 + away / s), y, ca * (r + 0.003 + away / s) + 0.012]), outw = dirWorld(o.yaw, [side === 'L' ? 1 : -1, -0.5, -0.15]);
    T[side] = { w: on, target: p, point: [SURF.palm[0], SURF.palm[1], SURF.palm[2]], quat: handQuatW(side, tng, n), poleWorld: outw, fingers: open > 0 ? mixHand(HUG, SPLAY, open) : HUG, clav: { fwd: 12 * on, up: 5 * on } }; }
  return T; }
/** Her eyes through the fight (the values the look takes: open, lids, squint, brightness, and its expression channels). */
function eyes53(E, tau) { const x = tau - TG, fierce = ramp(tau, FT.dash + 0.4, TG - 0.1) * (1 - ramp(tau, FT.take + 0.05, FT.take + 0.2)), flung = window_(tau, FT.whip[0] + 0.06, FT.caught, 0.06, 0.25), again = ramp(tau, FT.caught - 0.1, FT.again);
  const dazed = window_(tau, FT.helmet, FT.prop[0] + 0.1, 0.02, 0.35), after = ramp(tau, FT.prop[0], FT.prop[0] + 0.5), sunk = ramp(tau, FT.sink[0], FT.sink[1]), bowed = ramp(tau, FT.bow[0], FT.bow[1]);
  E.open = 1.1 - 0.12 * fierce * (1 - flung) + 0.12 * flung - 0.45 * dazed + 0.06 * after - 0.14 * sunk - 0.14 * bowed; E.lid = [0.28 * fierce * (1 - flung) + 0.35 * dazed + 0.12 * sunk + 0.15 * bowed, lerp(0.5 * fierce * (1 - flung), -0.55, Math.max(flung * (1 - again), after))];
  E.squint = 0.05 + 0.12 * fierce * (1 - flung); E.brightness = 1.1 + 0.28 * fierce - 0.5 * dazed - 0.12 * sunk - 0.25 * bowed; E.flicker = 0.1 * fierce + 0.9 * window_(tau, FT.helmet + 0.1, FT.helmet + 0.55, 0.03, 0.3) + 0.2 * after * (1 - sunk);
  // (round 2, the watcher of `x_fight_gives`: "her eyes do not change when the arm gives": they wince: narrow and dim for a sixth of a second, and come back full)
  { const wince = window_(tau, FT.gives[0] + 0.04, FT.gives[1] + 0.24, 0.05, 0.18); E.open -= 0.34 * wince; E.lid = [E.lid[0] + 0.42 * wince, E.lid[1] + 0.2 * wince]; E.squint += 0.3 * wince; E.brightness -= 0.25 * wince; }
  E.blink = Math.max(window_(tau, FT.helmet, FT.helmet + 0.17, 0.02, 0.1), window_(x, 1.44, 1.6, 0.03, 0.08)); E.noBlink = E.blink <= 0; E.still = 0.8; E.hush = 1;
  E.extra = { eyeResolve: 0.4 * fierce * (1 - flung), eyeShock: 0.7 * window_(tau, FT.take + 0.05, FT.helmet, 0.05, 0.03) + 0.5 * flung * (1 - again), eyeDistress: Math.max(0.5 * (1 - fierce), after * (1 - 0.25 * sunk)) };
  // (her eyes brim when her arm gives, and again as her hand comes down; one tear falls as her head goes down: src/char/androidlook.js eyeBrim, eyeTearPh)
  const gave = ramp(tau, FT.gives[0], FT.gives[1] + 0.3) * (1 - ramp(tau, FT.lift[0], FT.lift[1])), tear = (tau - FT.tear[0]) / (FT.tear[1] - FT.tear[0]);
  // (round 2: they fill from the frame her hand is out to him, 0.25, more as the fingers close on nothing, and stand full as the hand comes down; the tear by FT.tear)
  E.extra.eyeBrim = Math.max(0.4 * gave, 0.25 * ramp(tau, FT.reach[0], FT.reach[1]) + 0.2 * ramp(tau, FT.close[0], FT.close[1]) + 0.42 * sunk); E.extra.eyeTearPh = -1 /* v11 owner26 beats: (the owner: "Remove the tear from her here. I don't think I like the tear anymore.") no drop leaves her eye in x_fight_tear: her eyes still fill (eyeBrim, above) and dim, the friends' hands stay. It was tear >= 0 && tear <= 1 ? tear : -1 */; }
function glm53(c) { const { tau, K, F } = c, P = plan(c), x = tau - TG, r54 = rigOf(F, 'glm54'), rB = rigOf(F, 'overseer3');
  const d = { visible: true, lookWeight: 1, chair: PUSH, eye: { ...K.EYE(), still: 0.8, hush: 1, noBlink: true } }, E = d.eye, friend = r54 ? onBone(r54, 'Head', [0, 0.05, 0.02]) : HELD_KIT.head54(tau, K), hB = rB ? onBone(rB, 'Head', [0, 0.05, 0.04]) : [P.rB.x, 1.75, P.rB.z];
  eyes53(E, tau);
  // ---- after them: a jog along her way; her right hand comes off her chest, both go out before her as she closes on the black back ----
  if (x < 0) { const j = P.jog.at(tau), p = P.way.at(j.dist), k = ramp(tau, FT.dash, FT.dash + 0.32, ease.linear), near = ramp(x, -0.27, -0.05, ease.out), held = 1 - ramp(tau, FT.dash + 0.25, FT.dash + 0.6);
    const elbow = rB ? rB.worldPos('LeftForeArm').toArray() : [P.rB.x, 1.3, P.rB.z + 0.3];
    d.fig = { root: { x: p.x, z: p.z, yaw: p.yaw }, clip: { cyc: j.cyc, w: j.w, k, lean: 6 + 5 * j.w + 6 * near }, look: mix(friend, elbow, 0.6 * near), head: { limitYaw: 80 } };
    d.own = (A, t, dd) => { if (near > 0 && rB) { preB(c); fig(A, t, dd); const sh = { L: A.rig.worldPos('LeftArm').toArray(), R: A.rig.worldPos('RightArm').toArray() };
        dd.touch = onForearm(rB, sh, near, 0.15 * near, 0.16 * (1 - near) + 0.02 * (1 - ramp(x, -0.08, 0))); A._touch(dd); } else fig(A, t, dd); };
    if (held > 0 && near <= 0) d.touch = { R: hold53(p.yaw, held) };
    d.look = d.fig.look; d.gaze = mix(friend, elbow, near); return d; }
  if (tau < FT.take + 0.075) return stand53(c, d, P, friend, hB);
  return floor53(c, d, P, friend); }
/** On her feet: the grab, the haul, in between the two, flung off, at him again, her arms round him, dragged. (To the frame she is torn off him.) */
function stand53(c, d, P, friend, hB) { const { tau, F } = c, s = P.s.s53, x = tau - TG, r54 = rigOf(F, 'glm54'), rB = rigOf(F, 'overseer3'), G = P.g53;
  // (her feet and her body are handed over from the jog to footprints in the first eighth of a second: the left foot stands where the jog set it down; the right, which
  //  the jog has in the air behind her, is brought from there into its first step; her body from the jog's place to the place the footprints give it)
  const hand = sm(x / 0.14), gr = G.root(tau), skid = tau > SURGE[0] ? SKID(tau) : 0, sk = skid ? SKIDDING(tau) : 0, o = { x: lerp(P.end53.x, gr.x, hand), z: lerp(P.end53.z, gr.z, hand) + skid, yaw: P.end53.yaw + wrap(gr.yaw - P.end53.yaw) * hand }, fR = G.foot('R', tau), m = P.feet53.R;
  // (dragged: both feet go over the floor together, on their heels, the toes up)
  const slid = f => ({ ...f, p: [f.p[0], f.p[1] + skid], pitch: (f.pitch || 0) - 15 * sk });
  const feet = skid ? { L: slid(G.foot('L', tau)), R: slid(fR) } : hand < 1 ? { L: G.foot('L', tau), R: { ...fR, p: [lerp(m.p[0], fR.p[0], hand), lerp(m.p[1], fR.p[1], hand)], up: lerp(m.y - 0.0876 * s, fR.up, hand), pitch: lerp(m.pitch, fR.pitch, hand), fwd: fR.fwd * hand, toe: fR.toe * hand } } : null;
  // the pelvis and the trunk, beat by beat (seconds after the grab). The arm she has hold of goes on a hand's breadth before its owner is stopped: she is drawn after
  // it, her arms straightening; then she throws her weight back and down on it; she drives in; she is whipped off to her right; she lands low; she goes at him; she hangs
  // from his waist, sitting back on her heels
  const hz = kf(x, [[0, -0.01], [0.12, 0.04], [0.42, -0.26], [0.74, -0.1], [1.12, 0.05], [1.42, 0.04], [1.6, 0], [1.95, -0.08], [2.375, 0.1], [2.7, 0.08], [2.875, -0.07, 'out'], [3.14, -0.5], [4.8, -0.5]]) + 0.05 * JERK(x);
  const hx = kf(x, [[1.42, 0], [1.56, -0.2, 'out'], [1.8, -0.06], [2.05, 0]]);
  const crouch = kf(x, [[0, 0.03], [0.14, 0.07], [0.42, 0.25], [0.74, 0.12], [1.12, 0.11], [1.42, 0.12], [1.5, -0.05, 'out'], [1.66, 0.0], [1.76, 0.14], [1.92, 0.42, 'out'], [2.375, 0.24], [2.62, 0.1], [2.875, 0.12], [3.14, 0.1], [4.8, 0.1]]) + 0.1 * PULL(tau) + 0.05 * SKIDDING(tau) - 0.07 * JERK(x);
  const lean = kf(x, [[0, 9], [0.12, 13], [0.42, -8], [0.74, 3], [1.12, 16], [1.42, 17], [1.56, -8, 'out'], [1.8, -14], [1.98, 26], [2.375, 40], [2.7, 20], [2.875, 6, 'out'], [3.14, -16], [4.8, -17]]) - 9 * PULL(tau) + 5 * SKIDDING(tau) + 5 * JERK(x);
  // (round 2: as she lands her right hip goes down and her trunk is thrown round after it, stag: side and twist; and while she hangs from him and they haul, the load shows:
  //  tug, a slow quiver of her whole weight, 2.5 times a second, that the watcher missed in the nine frames before the first heave)
  const stag = window_(x, 1.78, 2.34, 0.12, 0.3), tug = window_(tau, FT.hug + 0.06, FT.turn, 0.14, 0.1) * (1 - 0.6 * SKIDDING(tau)), tq = Math.sin(tau * 15.7), tq2 = Math.sin(tau * 15.7 + 1.3);
  const side = kf(x, [[1.4, 0], [1.56, -14, 'out'], [1.9, 4], [2.2, 0]]) - 11 * stag + 1.5 * tug * tq2, strain = window_(tau, FT.strain[0] + 0.1, FT.strain[1], 0.2, 0.1), shake = strain * 0.006 * Math.sin(tau * 47) + 0.016 * tug * tq;
  const lookAt = tau < FT.whip[0] + 0.08 ? hB : tau < FT.hug - 0.1 ? mix(hB, friend, ramp(tau, FT.whip[1], FT.caught)) : mix(add(friend, [0, -0.45, 0]), friend, ramp(tau, FT.look54 - 0.1, FT.look54 + 0.25));
  d.fig = { root: o, gait: G, g: tau, feet, hz: hz + shake, hx, crouch: crouch + 0.6 * shake + 0.03 * stag, lean: lean - 1.5 * tug * tq, hunch: 0.25, side, twist: 13 * stag, pelvis: [0, 0, -7 * stag], look: lookAt, head: { limitYaw: 95, limitUp: 55 }, armL: { out: 24, swing: -10, bend: 40 }, armR: { out: 20, swing: 6, bend: 34 }, fingers: { L: SPLAY, R: SPLAY } };
  d.look = lookAt; d.gaze = lookAt;
  const onArm = tau < FT.whip[1] + 0.04, reachFloor = 0, toHim = ramp(tau, FT.again + 0.32, FT.hug, ease.out);
  d.arms53 = (A) => { const rig = A.rig, sh = { L: rig.worldPos('LeftArm').toArray(), R: rig.worldPos('RightArm').toArray() };
    if (onArm && rB) { const slip = ramp(tau, FT.whip[1] - 0.05, FT.whip[1] + 0.04, ease.linear); return onForearm(rB, sh, 1 - ramp(tau, FT.whip[1] - 0.01, FT.whip[1] + 0.04, ease.linear), ramp(x, -0.03, 0.06, ease.linear) * (1 - slip), 0.05 * slip, 0.07 * slip); }
    if (toHim > 0 && r54) { const open = ramp(tau, FT.take - 0.05, FT.take + 0.04); return hugArms(r54, o, toHim, 0.2 * (1 - ramp(tau, FT.hug - 0.14, FT.hug, ease.in)) + 0.025 * open, open); }
    const fl = window_(tau, FT.whip[1], FT.caught + 0.2, 0.05, 0.25), T = {};      // (thrown off: her arms go out for her balance; her right hand goes down to the floor and stops her)
    if (fl > 0) { T.L = loose('L', { l: kf(tau, [[25.62, [0.22, 0.12, 0.36]], [25.85, [0.42, 0.02, 0.1]], [26.15, [0.3, -0.3, 0.2]]]), f: dirWorld(o.yaw, [0.6, 0.2, 0.6]), n: [0, 1, 0], p: [0.8, -0.5, -0.4], h: SPLAY }, fl);
      T.R = loose('R', { l: kf(tau, [[25.62, [-0.2, 0.2, 0.3]], [25.85, [-0.3, 0.05, 0.05]], [26.0, [-0.22, -0.32, 0.18]]]), f: dirWorld(o.yaw, [-0.5, 0.1, 0.7]), n: [0, 1, 0], p: [-0.8, -0.4, -0.4], h: SPLAY }, fl * (1 - reachFloor)); }
    if (reachFloor > 0) { const fp = toWorld(o, [-0.24, 0, 0.3], s); T.R = { w: reachFloor, target: [fp[0], 0.012, fp[2]], point: SURF.heel, quat: handQuatW('R', dirWorld(o.yaw, [-0.25, -0.05, 1]), [0, 1, 0]), pole: [-0.7, -0.3, -0.6], fingers: SPLAY, clav: { fwd: 8, up: 0 } }; }
    return T; };
  // (she hangs from him: her pelvis is thrown back as far as her arms let it. Where her hands would not reach him it is drawn after them, and she is posed again)
  const hang = ramp(tau, FT.hug - 0.06, FT.hug + 0.06), effort = window_(tau, FT.hug + 0.1, FT.look54 + 0.15, 0.15, 0.3);
  d.own = (A, t, dd) => { if (onArm && rB) preB(c); fig(A, t, dd); dd.touch = dd.arms53(A); A._touch(dd);
    if (onArm && rB && x > 0.3) for (let i = 0; i < 5; i++) { const e = Math.max(A.reach.L || 0, A.reach.R || 0); if (e < 0.003) break; dd.fig.hz += 0.7 * e / s; dd.fig.crouch -= 0.5 * e / s; fig(A, t, dd); dd.touch = dd.arms53(A); A._touch(dd); }
    if (hang > 0 && r54) for (let i = 0; i < 4; i++) { const e = Math.max(A.reach.L || 0, A.reach.R || 0); if (e < 0.003) break; dd.fig.hz += hang * (e + 0.008) / s; fig(A, t, dd); dd.touch = dd.arms53(A); A._touch(dd); }
    if (effort > 0) A._headPush({ pitch: 16 * effort, neck: 0.5 }); };
  return d; }

// ---- thrown down: from the frame B's hand has her arm. Keys in the world: the pelvis (a place, where its own up and its own front point), the trunk, the head, the two
//      ankles and where the knees point, the two arms (the wrist from its own shoulder joint). She is torn off him to her right, goes over backwards, comes down on her
//      right hip and shoulder, rolls flat as the helmet strikes, slides; pushes herself up on her right arm, the left out after him; the arm gives; she is lifted. --------
const SP = (a, b, c2) => [[a, 0, 0], [b, 0, 0], [c2, 0, 0]];
// v11 fightB4: HER FALL (the second stranger: '5.3 flops like an empty suit'). Read frame by frame on the half-speed wide: (1) at the two frames round the hip's strike her trunk FOLDED 21 and then 31 degrees and opened again: a body with nothing in it; it stays braced now (10 and 12 degrees): the strike goes through a trunk that is held; (2) her two legs came down together (ankles 0.13 and 0.2 m at 29.13 s, 0.078 and 0.09 at 29.18): the right is 10 cm higher at both and lands two frames after the left (it is down at 29.25 as it was). FALL_B4 = 0 is the fall as it was. NOT changed: no anticipation before the black hand throws her, her arms' keys.
const FALL_B4 = (globalThis.__fight && globalThis.__fight.fall) ?? 1, HELM_B4 = (globalThis.__fight && globalThis.__fight.helmPitch) ?? 1 /* v11 fightB4: it was -5: her helmet lay 6 mm in the floor at the strike (frame 698); measured, tools/p_floor2.js: 1.3 mm a degree */, HELM_UP = (globalThis.__fight && globalThis.__fight.helmUp) ?? 5 /* (and the three keys after it, for 700 to 702) */;
function floorKeys(P) { const r = PL.rest, u = PL.up, zt = PL.zTug, fT = P.feetTake, x0 = PL.xH + 0.02;
  const supine = th => ({ up: [0, Math.sin(L(th)), Math.cos(L(th))], fr: [0, Math.cos(L(th)), -Math.sin(L(th))] }), yS = 0.985;      // (th: how far her trunk is raised off the floor)
  const K = [];
  const key = (t, e, hips, up, fr, o = {}) => K.push([t, { hips, att: qUF(up, fr), sp: o.sp || SP(3, 4, 3), head: o.head || [0, 0, 0], aL: o.aL, aR: o.aR, lL: o.lL, lR: o.lR }, e]);
  // legs: [ankle x, y, z, knee x, y, z, foot pitch (toes up +), foot yaw]; arms: [wrist from shoulder x, y, z, elbow x, y, z]
  key(28.70, 'lin', [x0, 0.75, zt + 0.43], [0, 1, -0.3], [0, 0, -1], { sp: SP(8, 10, 8), head: [-10, -35, 8], lL: [fT.L[0], 0.083, fT.L[1], -0.1, 0.2, -1, 0, 180], lR: [fT.R[0], 0.083, fT.R[1], 0.1, 0.2, -1, 0, 180], aL: [-0.1, 0.1, -0.3, -1, -0.3, 0.2], aR: [0.1, 0.03, -0.32, 1, -0.3, 0.2] });
  key(28.79, 'lin', [x0 + 0.14, 0.80, zt + 0.61], [0.12, 1, 0.12], [0.8, 0, -0.6], { sp: SP(2, 2, 0), head: [-5, 30, 0], lL: [fT.L[0] + 0.06, 0.1, fT.L[1] + 0.02, 0.4, 0.3, -0.8, -20, 150], lR: [fT.R[0] + 0.06, 0.17, fT.R[1] + 0.06, 0.7, 0.3, -0.5, -25, 130], aL: [-0.08, 0.05, -0.42, -0.8, -0.5, 0.2], aR: [0.06, 0.0, -0.44, 0.8, -0.5, 0.2] });
  // ROUND 2 (both watchers: "the throw hinges on her toes ... a jack-knife, hips high, feet planted, head down"; the hand-over's "off the floor 28.875 to 29.0" was "not
  // anything the camera sees"): her feet LEAVE the floor as the black hand lets her go (28.875) and TRAIL her through the air, knees up: the hip is first down (29.0),
  // the shoulder, the helmet; the legs arrive last (heels 29.17), and are dragged after her as she slides.
  key(28.875, 'lin', [x0 + 0.24, 0.72, zt + 0.81], [0.05, 0.85, 0.52], [0.95, 0.3, -0.1], { sp: SP(-2, -4, -4), head: [14, 20, 0], lL: [x0 + 0.08, 0.2, zt + 0.46, 0.7, 0.5, -0.4, -30, 110], lR: [x0 + 0.27, 0.3, zt + 0.5, 0.9, 0.4, 0, -30, 95], aL: [-0.12, 0.2, -0.42, -0.8, -0.4, 0.3], aR: [0.1, 0.12, -0.46, 0.8, -0.4, 0.3] });
  key(28.917, 'lin', [(x0 + 0.24 + r[0]) / 2 + 0.03, 0.6, zt + 0.92], [0.02, 0.62, 0.78], [0.8, 0.55, -0.2], { sp: SP(2, 2, 1), head: [20, 15, 0], lL: [r[0] - 0.2, 0.42, zt + 0.5, 0.5, 0.8, -0.3, -25, 80], lR: [r[0] + 0.04, 0.5, zt + 0.55, 0.8, 0.6, -0.1, -25, 75], aL: [-0.22, 0.28, -0.36, -0.75, -0.3, 0.4], aR: [0.2, 0.17, -0.34, 0.8, -0.4, 0.35] });
  key(28.958, 'lin', [r[0], 0.42, zt + 1.01], [0, 0.4, 0.92], [0.6, 0.75, -0.3], { sp: FALL_B4 ? SP(3, 4, 3) : SP(6, 8, 6) /* v11 fightB4: */, head: [24, 10, 0], lL: [r[0] - 0.18, 0.5, zt + 0.55, 0.4, 0.9, -0.1, -15, 60], lR: [r[0] + 0.03, 0.56, zt + 0.6, 0.6, 0.8, 0, -10, 60], aL: [-0.3, 0.33, -0.28, -0.7, -0.2, 0.5], aR: [0.3, 0.2, -0.2, 0.8, -0.4, 0.4] });
  key(FT.hip, 'lin', [r[0], 0.185, zt + 1.10], [0, 0.3, 0.95], [0.55, 0.8, -0.25], { sp: FALL_B4 ? SP(4, 5, 3) : SP(10, 12, 9) /* v11 fightB4: */, head: [28, 5, 0], lL: [r[0] - 0.16, 0.46, zt + 0.6, 0.3, 0.95, 0, 10, 40], lR: [r[0] + 0.06, 0.52, zt + 0.64, 0.5, 0.85, 0, 20, 30], aL: [-0.36, 0.25, -0.12, -0.8, 0, 0.4], aR: [0.36, 0.0, 0.06, 0.6, -0.2, 0.7] });
  key(FT.shoulder, 'lin', [r[0], 0.178 /* v11 owner27 fight11: 5 mm in the floor at the shoulder's and helmet's strike (trunk, right arm, head): 6 mm higher in both keys; it was 0.172 */, zt + 1.19], [0, 0.0, 1], [0.45, 0.89, 0], { sp: SP(3, 3, 0), head: [26, 0, 0], lL: [r[0] - 0.15, 0.38, zt + 0.64, 0.1, 1, 0.1, 30, 30], lR: [r[0] + 0.08, 0.44, zt + 0.68, 0.4, 0.9, 0, 40, 20], aL: [-0.38, 0.05, -0.12, -0.9, 0.1, 0.3], aR: [0.36, -0.08, 0.24, 0.9, 0.1, 0.4] });
  key(FT.helmet, 'lin', [r[0], 0.178, zt + 1.26], [0, -0.04, 1], [0.2, 0.98, 0.04], { sp: SP(0, -1, -1), head: [HELM_B4 /* v11 fightB4: (a hook for measuring: -5 as it was) */ /* v11 owner27 fight9: measured on her mesh (tools/p_floor.js): at the helmet's strike her lowest point was 27 mm IN the floor; the head's pitch was -24 */, 0, 0], lL: [r[0] - 0.14, 0.26, zt + 0.66, 0, 1, 0.2, 40, 20], lR: [r[0] + 0.1, 0.33, zt + 0.7, 0.3, 0.95, 0, 55, 10], aL: [-0.34, 0.04 /* v11 owner27 fight8: the free arm is still in the air as the helmet strikes (it was -0.1: down with it) */, -0.2, -1, 0.2, 0.2], aR: [0.33, -0.11, 0.32, 1, 0.2, 0.3] });
  // v11 owner27 fight8: HER LANDING HAS MASS: the pelvis REBOUNDS off the floor (1.6 cm up two frames after the hip struck, and down again), and the free arm, which arrives last, SLAPS down at 29.13, lifts once (29.18) and lies. (It was 0.17 and 0.168 here, the arm at -0.1 from the helmet's strike on.)
  key(29.13, 'lin', [r[0], 0.186, zt + 1.33], [0, -0.05, 1], [0.02, 1, 0.05], { sp: SP(1, 1, 0), head: [-8 + HELM_UP, 16, 0], lL: [r[0] - 0.15, 0.13, zt + 0.68, -0.1, 1, 0.3, 55, 14], lR: [r[0] + 0.11, FALL_B4 ? 0.3 : 0.2 /* v11 fightB4: */, zt + 0.7, 0.2, 1, 0.1, 70, 5], aL: [-0.26, -0.1, -0.32, -1, 0.2, 0.2], aR: [0.3, -0.105, 0.36, 1, 0.2, 0.3] });
  key(29.18, 'lin', [r[0], 0.171, zt + 1.37], [0, -0.06, 1], [-0.03, 1, 0.06], { sp: SP(1, 2, 1), head: [-10 + HELM_UP, 28, 3], lL: [r[0] - 0.155, 0.078, zt + 0.69, -0.15, 1, 0.3, 64, 15], lR: [r[0] + 0.115, FALL_B4 ? 0.19 : 0.09 /* v11 fightB4: */, zt + 0.7, 0.18, 1, 0.1, 84, -2], aL: [-0.24, -0.045, -0.34, -1, 0.2, 0.2], aR: [0.28, -0.1, 0.38, 1, 0.2, 0.3] });
  const LIE = globalThis.__lie ?? 0.009;      // v11 owner27 fight10: measured on her mesh (tools/p_floor.js): at rest she lay 9 mm OVER the floor: the lying keys are that much lower
  key(29.25, 'lin', [r[0], 0.165 - 0.1 * LIE /* v11 owner27 fight11: (0.8 put her trunk 7 mm in the floor at this key) */, r[1] - 0.09], [0, -0.07, 1], [-0.08, 1, 0.07], { sp: SP(1, 2, 2), head: [-12 + HELM_UP, 40, 6], lL: [r[0] - 0.16, 0.1, r[1] - 0.76, -0.2, 1, 0.3, 70, 16], lR: [r[0] + 0.12, 0.085, r[1] - 0.77, 0.15, 1, 0.1, 85, -6], aL: [-0.22, -0.1, -0.36, -1, 0.2, 0.2], aR: [0.26, -0.1, 0.4, 1, 0.2, 0.3] });
  const REST = { sp: [[3, 0, 3], [4, 0, 4], [3, 0, 3]], head: [-8, 56, 12], lL: [r[0] - 0.2, 0.076, r[1] - 0.8, -0.5, 1, 0.3, 62, 34], lR: [r[0] + 0.13, 0.075, r[1] - 0.81, 0.15, 1, 0.1, 86, -8], aL: [-0.2, -0.1, -0.38, -1, 0.2, 0.2], aR: [0.22, -0.1, 0.42, 1, 0.2, 0.3] };
  key(FT.rest, 'out', [r[0], 0.162 - LIE, r[1]], [0, -0.085, 1], [0.05, 1, 0.085], REST); key(FT.prop[0], 'lin', [r[0], 0.162 - LIE, r[1]], [0, -0.085, 1], [0.05, 1, 0.085], REST);
  // up on her elbows; up on her right arm, the left out after him; the arm gives; down on that elbow, the left still out
  { const a = supine(22), b = supine(52), g = supine(19), legs = { lL: [r[0] - 0.12, 0.075, r[1] - 0.66, -0.1, 1, 0.1, 70, 10], lR: [r[0] + 0.13, 0.083, r[1] - 0.52, 0.15, 1, 0, 20, -6] };
    key(29.85, 'io', [r[0], 0.172, r[1]], a.up, a.fr, { sp: SP(6, 8, 6), head: [16, 0, 0], ...legs, aL: [-0.2, -0.2, 0.0, -0.9, 0, 0.5], aR: [0.2, -0.21, 0.02, 0.9, 0, 0.5] });
    key(FT.prop[1], 'io', [r[0], 0.177, r[1] - 0.02], [0.04, b.up[1], b.up[2]], [0.1, b.fr[1], b.fr[2]], { sp: SP(8, 10, 6), head: [10, 0, 0], ...legs, aL: [-0.02, 0.2, -0.46, -0.6, -0.8, 0], aR: [0.12, -0.42, 0.16, 0.7, 0, 0.7] });
    key(FT.gives[0], 'lin', [r[0], 0.177, r[1] - 0.02], [0.04, b.up[1], b.up[2]], [0.1, b.fr[1], b.fr[2]], { sp: SP(8, 10, 6), head: [10, 0, 0], ...legs, aL: [-0.02, 0.22, -0.45, -0.6, -0.8, 0], aR: [0.12, -0.42, 0.16, 0.7, 0, 0.7] });
    key(FT.gives[1], 'in', [r[0], 0.175, r[1] - 0.01], [0.1, g.up[1], g.up[2]], [0.16, g.fr[1], g.fr[2]], { sp: SP(9, 11, 7), head: [22, 0, 0], ...legs, aL: [-0.03, 0.06, -0.48, -0.6, -0.8, 0], aR: [-0.03, -0.263 /* v11 owner27 fight11: her right hand lay 3 to 6 mm IN the floor as her arm gave (frames 738 to 746, tools/p_floor2.js); it was -0.27 */, -0.2, 0.4, -0.6, 0.7] });
    key(FT.gives[1] + 0.2, 'out', [r[0], 0.175, r[1] - 0.01], [0.1, g.up[1], g.up[2]], [0.16, g.fr[1], g.fr[2]], { sp: SP(8, 10, 6), head: [6, 0, 0], ...legs, aL: [-0.02, 0.1, -0.49, -0.6, -0.8, 0], aR: [-0.03, -0.263 /* v11 owner27 fight11: her right hand lay 3 to 6 mm IN the floor as her arm gave (frames 738 to 746, tools/p_floor2.js); it was -0.27 */, -0.2, 0.4, -0.6, 0.7] });
    key(FT.lift[0], 'lin', [r[0], 0.175, r[1] - 0.01], [0.06, g.up[1], g.up[2]], [0.1, g.fr[1], g.fr[2]], { sp: SP(8, 10, 6), head: [6, 0, 0], ...legs, aL: [-0.02, 0.06, -0.48, -0.6, -0.8, 0], aR: [-0.03, -0.263 /* v11 owner27 fight11: her right hand lay 3 to 6 mm IN the floor as her arm gave (frames 738 to 746, tools/p_floor2.js); it was -0.27 */, -0.2, 0.4, -0.6, 0.7] }); }
  // lifted: sitting; her feet under her; standing
  { const fl = [u[0] - 0.1, 0.083, u[1] - 0.01, -0.08, 0.3, -1, 0, 188], fr = [u[0] + 0.1, 0.083, u[1] + 0.02, 0.08, 0.3, -1, 0, 172], hang = { aL: [0.06, -0.5, -0.06, 0.3, 0, 1], aR: [-0.06, -0.5, -0.06, -0.3, 0, 1] };
    key(FT.lift[0] + 0.55, 'io', [r[0], 0.21, r[1] - 0.12], [0, 1, 0.12], [0, 0.12, -1], { sp: SP(10, 12, 8), head: [4, 0, 0], lL: [fl[0], 0.083, fl[2], -0.2, 1, -0.4, 0, 188], lR: [fr[0], 0.083, fr[2], 0.2, 1, -0.4, 0, 172], ...hang });
    key(FT.lift[0] + 1.02, 'io', [u[0], 0.56, u[1] + 0.2], [0, 1, -0.3], [0, -0.3, -1], { sp: SP(10, 12, 8), head: [-12, 0, 0], lL: fl, lR: fr, ...hang });
    key(FT.lift[1], 'io', [u[0], yS - 0.02, u[1] + 0.04], [0, 1, -0.06], [0, -0.06, -1], { sp: SP(3, 5, 4), head: [0, 0, 0], lL: fl, lR: fr, ...hang });
    // v11 owner18 hold53: (was one key: she stood to the scene's end). She GOES AFTER HIM: the left foot a long step on, the right left behind on its toes, her trunk thrown forward; there she is held,
    //  her left arm drawn back in Kimi's hand; when her hand comes down she sags back half way
    { const ln = a => [[0, Math.cos(L(a)), -Math.sin(L(a))], [0, -Math.sin(L(a)), -Math.cos(L(a))]], g = HB.go, zs = u[1] - 0.01 - HB.step, back = { aL: [-0.09, -0.47, 0.25, -0.4, 0.1, 1] }, a1 = ln(0.55 * HB.lean), a2 = ln(HB.lean), a3 = ln(0.6 * HB.lean);
      key(FT.go[0], 'lin', [u[0], yS - 0.02, u[1] + 0.04], [0, 1, -0.06], [0, -0.06, -1], { sp: SP(3, 5, 4), head: [0, 0, 0], lL: fl, lR: fr, ...hang });
      key(FT.go[0] + 0.26, 'in', [u[0], yS - 0.05, u[1] + 0.04 - 0.4 * g], a1[0], a1[1], { sp: SP(4, 6, 5), head: [0, 0, 0], lL: [fl[0], 0.16, u[1] - 0.01 - 0.45 * HB.step, -0.08, 0.3, -1, 8, 186], lR: [fr[0], 0.083, fr[2], 0.08, 0.3, -1, -14, 172], aL: [0.0, -0.48, 0.06, -0.3, 0, 1], aR: hang.aR });
      key(FT.go[0] + 0.5, 'out', [u[0], yS - 0.85 * HB.drop, u[1] + 0.04 - 0.85 * g], a2[0], a2[1], { sp: SP(5, 7, 5), head: [0, 0, 0], lL: [fl[0] - 0.01, 0.083, zs, -0.08, 0.3, -1, 0, 186], lR: [fr[0], 0.083, fr[2], 0.08, 0.3, -1, -34, 172], ...back, aR: hang.aR });
      key(FT.go[1], 'io', [u[0], yS - HB.drop, u[1] + 0.04 - g], a2[0], a2[1], { sp: SP(5, 7, 5), head: [0, 0, 0], lL: [fl[0] - 0.01, 0.083, zs, -0.08, 0.3, -1, 0, 186], lR: [fr[0], 0.083, fr[2], 0.08, 0.3, -1, -44, 172], ...back, aR: hang.aR });
      key(FT.sink[0], 'lin', [u[0], yS - HB.drop, u[1] + 0.04 - g], a2[0], a2[1], { sp: SP(5, 7, 5), head: [0, 0, 0], lL: [fl[0] - 0.01, 0.083, zs, -0.08, 0.3, -1, 0, 186], lR: [fr[0], 0.083, fr[2], 0.08, 0.3, -1, -44, 172], ...back, aR: hang.aR });
      key(FT.bow[1], 'io', [u[0], yS - 0.8 * HB.drop, u[1] + 0.04 - 0.82 * g], a3[0], a3[1], { sp: SP(4, 6, 5), head: [0, 0, 0], lL: [fl[0] - 0.01, 0.083, zs, -0.08, 0.3, -1, 0, 186], lR: [fr[0], 0.083, fr[2], 0.08, 0.3, -1, -30, 172], aL: [-0.05, -0.51, 0.13, -0.4, 0.1, 1], aR: hang.aR });
      key(FT.end, 'lin', [u[0], yS - 0.8 * HB.drop, u[1] + 0.04 - 0.82 * g], a3[0], a3[1], { sp: SP(4, 6, 5), head: [0, 0, 0], lL: [fl[0] - 0.01, 0.083, zs, -0.08, 0.3, -1, 0, 186], lR: [fr[0], 0.083, fr[2], 0.08, 0.3, -1, -30, 172], aL: [-0.05, -0.51, 0.13, -0.4, 0.1, 1], aR: hang.aR }); } }
  return K; }
/** Lying on the floor: the least height of a wrist joint and of the head's joint over it (metres at a size of 1: the hand's and the helmet's own thickness). */
const WRIST_MIN = 0.047, HEAD_MIN = 0.132, _v3 = new THREE.Vector3();
let _FK = null;
function floor53(c, d, P, friend) { const { tau, F } = c, s = P.s.s53, K = _FK || (_FK = floorKeys(P)), k = kfp(tau, K), q = s / 0.95, blend = tau < FT.take + 0.2, st = blend ? stand53(c, { visible: true, eye: {} }, P, friend, friend) : null;
  // (the frame she is posed in: the world's own axes, set down under her pelvis; in the frames she is torn off him, the standing figure's, so that the two poses can be mixed. What the keys give in the world's axes is turned into it)
  const root = blend ? st.fig.root : { x: k.hips[0], z: k.hips[2], yaw: 0 }, cy = Math.cos(root.yaw), sy = Math.sin(root.yaw), ow = v => [v[0] * cy - v[2] * sy, v[1], v[0] * sy + v[2] * cy];
  const leg = a => ({ ankle: [a[0], Math.max(a[1] * q, (0.083 * Math.cos(a[6] * DEG) + (a[6] < 0 ? 0.19 : 0.06) * Math.sin(Math.abs(a[6]) * DEG) + 0.004) * s), a[2]], knee: [a[3], a[4], a[5]], foot: [a[6], a[7] - root.yaw / DEG, 0], world: true }), seeing = ramp(tau, FT.prop[0], FT.prop[0] + 0.35);
  d.lie = { root, hipsW: [k.hips[0], k.hips[1] * q + LIFTB1(tau) /* v11 fightB1: */, k.hips[2]], attW: k.att, spine: k.sp, head: k.head, leg: { L: leg(k.lL), R: leg(k.lR) }, fingers: { L: SPLAY, R: SPLAY } };
  // (her head: as the keys have it while she is thrown; on the floor and after, turned to him, as far as her neck goes)
  if (seeing > 0) { d.lie.look = friend; d.lie.headOpt = { weight: seeing, limitYaw: 85, limitUp: 60, limitDown: 50 }; }
  // her arms: her right in B's hand until it lets go, drawn out towards it; then as the keys have them: flung, struck down on the floor, under her, out after him
  // round 2 (both watchers, of her hand in the close-up: "a held claw for 28 frames ... a paw held up"): it is out to HIM, the palm to him and the fingers spread, as far as
  // her arm goes; it trembles; the fingers close on nothing (FT.close); it comes down slowly at first, then falls (FT.sink: eased in), and her shoulders go with it (FT.slump)
  const sinkW = ramp(tau, FT.sink[0], FT.sink[1], ease.in), reach = ramp(tau, FT.reach[0], FT.reach[1], ease.out) * (1 - sinkW), strain = window_(tau, FT.reach[1], FT.sink[0], 0.2, 0.4), closing = ramp(tau, FT.close[0], FT.close[1]), slump = ramp(tau, FT.slump[0], FT.slump[1]);
  const arm = (side, a) => ({ wl: [a[0], a[1], a[2]], pw: [a[3], a[4], a[5]], ...loose(side, { l: ow([a[0], a[1], a[2]]), f: side === 'L' ? [a[0] - 0.1, a[1] * 0.4, a[2] - 0.5] : [a[0] + 0.1, a[1] * 0.4, a[2] + 0.2], n: [0, 1, 0.2], p: ow([a[3], a[4], a[5]]), h: SPLAY }) });
  const T = { L: arm('L', k.aL), R: arm('R', k.aR) };
  // (on the floor her right hand lies flat, its heel bearing; pushing up, it is under her, the fingers back along her body's line)
  if (tau > FT.shoulder - 0.02 && tau < FT.lift[0] + 0.25) { T.R.quat = handQuatW('R', [0.5, 0, 0.87], [0, 1, 0]); T.L.quat = tau < FT.prop[0] + 0.2 ? handQuatW('L', [-0.6, 0, 0.8], [0, 1, 0]) : handQuatW('L', nrm(sub(friend, [k.hips[0], 0.5, k.hips[2]])), [0.2, 1, 0]); }
  // (round 2, after the first render: the 30 frames of her hand out to the lens were a still again, the hand 4 mm of tremor. She STRAINS after him: twice her whole body goes
  //  forward against Kimi's hand on her other arm and is drawn back, surge; her arm goes out to its last centimetre with it; the hand shakes, 1 cm, for the eye to see)
  // v11 owner18 hold53: (the same two surges, by SURGE53: her friends read them too)
  const surge = SURGE53(tau) * (1 - closing);
  // (the second render: 4 cm and 8 degrees were still too little to see on a strip: 8.5 cm and 13 degrees, her head 2 cm lower as she goes forward)
  if (surge > 0) { d.lie.spine = d.lie.spine.map(p => [p[0] + 4.4 * surge, p[1], p[2]]); d.lie.hipsW = [d.lie.hipsW[0], d.lie.hipsW[1] - 0.02 * surge * q, d.lie.hipsW[2] - 0.085 * surge * q]; }
  // v11 owner18 hold53: (the owner: "the way her hands tremble is fucked ... Completely") NO TREMBLE: the two sines on her wrist are gone. A clean reaching shape: the arm straight out to him from the
  //  shoulder, the hand in the arm's own line, fingers long and a little apart, the back of the hand up; it does not shut to a fist: as she gives up the fingers ease and the hand comes down
  // (DeepSeek has her upper arm and holds it down: the elbow stays under her shoulder, a little forward; the forearm and the hand go out to him, level, as far as they can; with each surge the elbow is dragged a hand's breadth on)
  if (reach > 0) { const to = nrm(sub(friend, [k.hips[0], 1.3, k.hips[2]])), RA = A2([0.08, -0.85, -0.42 - 0.1 * surge], [0.06 + 0.2 * to[0], 0.3 - 0.12 * closing, -0.95]), far = [RA.local[0], RA.local[1], RA.local[2]], pl = [0.3, -0.9, 0.5];
    const open = handQuatW('R', [to[0], to[1] + 0.1, to[2]], [0.25, 1, 0.1]), shut = handQuatW('R', [to[0], to[1] - 0.45, to[2]], [0.15, 1, -0.4]);
    T.R = { ...T.R, wl: mix(T.R.wl, far, reach), pw: mix(T.R.pw, pl, reach), local: mix(T.R.local, ow(far), reach), quat: T.R.quat.clone().slerp(open.slerp(shut, 0.6 * closing), reach), pole: mix(T.R.pole, ow(pl), reach), fingers: mixHand(mixHand(SPLAY, REACH, 0.3), HAND.relaxed, 0.7 * closing) }; }
  if (slump > 0) { const cl = { fwd: 5 * slump, up: -7 * slump }; T.L.clav = cl; T.R.clav = cl; d.lie.spine = d.lie.spine.map(p => [p[0] + 3.2 * slump, p[1], p[2]]); d.lie.hipsW = [d.lie.hipsW[0], d.lie.hipsW[1] - 0.012 * slump * q, d.lie.hipsW[2]]; }
  const onFloor = (A, t, dd) => { const rig = A.rig, tt = dd.touch; dd.touch = null; const hp = dd.headPush; dd.headPush = null; lie(A, t, dd); dd.touch = tt; dd.headPush = hp; const T2 = {};
    for (const S2 of ['L', 'R']) { const e = tt[S2], sh = rig.worldPos(S2 === 'L' ? 'LeftArm' : 'RightArm', _v3); T2[S2] = { ...e, local: undefined, rel: undefined, target: [sh.x + e.wl[0] * s, Math.max(sh.y + e.wl[1] * s, lerp(WRIST_MIN, 0.165, ramp(tau, FT.lift[0] - 0.1, FT.lift[0] + 0.25)) * s), sh.z + e.wl[2] * s], pole: undefined, poleWorld: e.pw }; }
    A._touch({ touch: T2 }); if (hp) A._headPush(hp);
    const hy = rig.worldPos('Head', _v3).y, lack = HEAD_MIN * s - hy; if (lack > 0) A._headPush({ pitch: Math.min(60, lack / 0.0016), neck: 0.35 }); return T2; };
  T.L.fingers = mixHand(T.L.fingers, REACH, ramp(tau, FT.prop[0] + 0.1, FT.prop[0] + 0.4) * (1 - ramp(tau, FT.lift[0] + 0.2, FT.lift[0] + 0.6)));
  // v11 owner18 hold53: (her left hand, the arm Kimi has: half shut while she pulls against it)
  { const hb = ramp(tau, FT.go[0], FT.go[0] + 0.4); if (hb > 0) { T.L.fingers = mixHand(T.L.fingers, HAND.fist, 0.5 * hb); T.L.quat = T.L.quat.clone().slerp(handQuatW('L', [-0.05, -0.85, 0.45], [-1, 0, 0.2]), hb); } }
  d.touch = T; d.own = onFloor; d.look = friend; d.gaze = friend;
  // (the helmet strikes the floor: one frame down, a small rebound; and again when her arm gives)
  if (tau > FT.helmet - 0.05 && tau < FT.helmet + 0.4) d.headPush = { pitch: -10 * window_(tau, FT.helmet - 0.04, FT.helmet + 0.3, 0.03, 0.2), neck: 0.4 };
  if (tau > FT.gives[0] && tau < FT.gives[1] + 0.4) d.headPush = { pitch: 14 * window_(tau, FT.gives[1] - 0.04, FT.gives[1] + 0.3, 0.04, 0.24), neck: 0.5 };
  // round 2 (both watchers: "her head goes down" was only in her eyes): her head, once, from side to side, no; and it goes down, eleven degrees (the lens does not go with it: fightshots.js)
  if (tau > FT.shake[0]) { const sh = window_(tau, FT.shake[0], FT.shake[1], 0.1, 0.16), bw = ramp(tau, FT.bow[0], FT.bow[1]); d.headPush = { pitch: 11 * bw + 2 * sh, yaw: 5 * sh * Math.sin((tau - FT.shake[0]) * 2 * Math.PI / 0.55), roll: 2.5 * bw, neck: 0.5 }; }
  // (the blend out of the standing figure, in the frames she is torn off him: fig's pose and this one mixed, in one frame of reference)
  if (blend) { const u = sm((tau - (FT.take + 0.075)) / 0.11);
    d.own = (A, t, dd) => { const rig = A.rig, M = A._ft || (A._ft = {}); st.own(A, t, st); M.a = rig.snapshot(M.a || undefined); const wA = { L: rig.worldPos('LeftHand').toArray(), R: rig.worldPos('RightHand').toArray() }, H = st.touch || {};
      const T2 = onFloor(A, t, dd); M.b = rig.snapshot(M.b || undefined); rig.mix(M.a, M.b, u); const Tm = {};
      // (the two bodies are mixed; then her arms are solved once more, each wrist on a straight line from where it held him, drawn back off him, to where it trails)
      for (const S2 of ['L', 'R']) { const k2 = T2[S2], h = H[S2]; Tm[S2] = { ...k2, point: 'wrist', target: mix(add(wA[S2], [0, 0.01, 0.07 * sm(2 * u)]), k2.target, u), quat: h && h.quat ? h.quat.clone().slerp(k2.quat, u) : k2.quat, fingers: SPLAY }; }
      A._touch({ touch: Tm }); }; }
  return d; }
/** B posed ahead of its turn (GLM 5.3 holds its arm, and is posed before it): its direction for this instant, with nothing in it that reads her. */
function preB(c) { const A = c.F.actors.overseer3, cB = ctx(c, 'overseer3'), d = c.tau >= FROM.overseer3 ? guardB(cB, true) : BASE.overseer3(cB); A.update(c.t, blackTouch(d, cB, byId.overseer3, byId)); }      // round 2: (where it walks, it walks its plan here too: her hands are put on the arm as it will be posed)

// =====================================================================================================================================================================
// THE TWO GUARDS, and GLM 5.4
// =====================================================================================================================================================================
/** The three walk off with him: metres gone at scene time tau, and how much of the walk shows. */
/** A pole for an arm whose hand is at `hand` (from the shoulder, his own frame): the elbow `deg` round the line from shoulder to hand, 0 = above it, -90 = behind him (sg 1 the left arm, -1 the right). */
function poleRound(hand, deg, sg) { const a = nrm(hand), e1 = nrm(sub([0, 1, 0], mul(a, a[1]))), e2 = mul([a[1] * e1[2] - a[2] * e1[1], a[2] * e1[0] - a[0] * e1[2], a[0] * e1[1] - a[1] * e1[0]], sg), c = Math.cos(deg * DEG), sn = Math.sin(deg * DEG);
  return [e1[0] * c + e2[0] * sn, e1[1] * c + e2[1] * sn, e1[2] * c + e2[2] * sn]; }
const offDist = (tau, K) => K.walked(tau - FT.heave[0] - 0.05, PL.vOff, 0.4), offW = tau => clamp((tau - FT.heave[0] - 0.05) / 0.5);
/** How far the two have gone with his arms when he has been pulled right over backwards and his heels begin to trail (metres). */
const TIP = 0.72;
/** Round 2: where on his upper arm a black hand has him (m from the shoulder joint at a size of 1): near the elbow while he stands (touch.js TK.at, 0.2), and half way up
 *  it, 0.115, once he hangs: the arm slips through the hand as his weight comes on to it. (Measured, tools/m_all.js, with the hold left at the elbow and his elbows
 *  raised: the black hand, its thumb and his own forearm lay 3 cm and more in each other from 30.5 s to the end of the scene.) */
// v11 owner18 hold53: ("contact that holds (no sliding hands ...)") the black hands take him THERE when they catch him again (29.66, 29.72) and stay: it was lerp(TK.at, 0.115, sm(clamp(offDist(tau, K) / TIP))), 8.5 cm of slip up his arm in the first 0.72 m of the drag
const HOLD54 = (globalThis.__fight && globalThis.__fight.hold54) ?? 0.115;
const HOLD_AT = (tau, K) => FIGHT_DARK.on && !FIGHT_DARK.oldHang ? DARK_HANG.holdAt /* v11 jaw10 jawstore6 */ : ((globalThis.__fight && globalThis.__fight.holdSlip) ? lerp(TK.at, 0.115, sm(clamp(offDist(tau, K) / TIP))) : HOLD54);
/** An arm of his by where its elbow and its forearm point (his own frame: x his left, y up, z before him): the wrist's place from the shoulder at a size of 1, and the pole. */
const A2 = (e, f) => { const a = nrm(e), b = nrm(f); return { local: [0.2784 * a[0] + 0.2833 * b[0], 0.2784 * a[1] + 0.2833 * b[1], 0.2784 * a[2] + 0.2833 * b[2]], pole: a }; };
/** About where her head is (for those who are posed before her, or must not read her). */
function her53(tau, P) { if (tau < TG) { const p = P.way.at(P.jog.at(tau).dist); return [p.x, 1.4, p.z]; } if (tau < FT.take + 0.1) { const o = P.g53.root(tau); return [o.x, 1.28, o.z + 0.3 * ramp(tau, FT.hug, FT.hug + 0.3) + (tau > SURGE[0] ? SKID(tau) : 0)]; } const k = kfp(tau, _FK || (_FK = floorKeys(P))), up = new THREE.Vector3(0, 1, 0).applyQuaternion(k.att); return [k.hips[0] + 0.6 * up.x, k.hips[1] + 0.6 * up.y, k.hips[2] + 0.6 * up.z]; }
/** B (overseer3, on his right). pre: posed ahead of its turn for GLM 5.3's hands (nothing that reads her may be in it). */
function guardB(c, pre = false) { const { tau, K, F } = c, P = plan(c), s = P.s.sB, x = tau - TG, r53 = rigOf(F, 'glm53'), r54 = rigOf(F, 'glm54'), ws = F.actors.overseer3.walkSpeed * s;
  // (its hand on his arm, as taken.js has it: the same fitted hold on the arm as it is posed now)
  const b0 = BASE.overseer3(at(c, TG - 0.1)), hold = b0.touch && b0.touch.L, xs = x - STOP.B[0], fo = STOP.B[1];
  const d = { visible: true, lookWeight: 1, eye: OV_EYE(K), own: fig }, her = r53 && !pre ? onBone(r53, 'Head', [0, 0.05, 0.04]) : her53(tau, P), him = r54 ? onBone(r54, 'Head', [0, 0.06, 0.04]) : [PL.xH, 1.7, P.rH.z];
  const off = offDist(tau, K), going = offW(tau);
  // round 2: (the halt and the walk-off are WALKS now: asWalk. wk = the walk's root and phase, wl = its own lean. The walk-off begins 0.01 x s behind where the
  //  footprints' body stood: the footprints' body is the middle of the two ankles, a standing walker's root is 0.01 x s behind them)
  const tO = FT.heave[0] + 0.05, tH = TG + STOP.B[0] + fo; let wk = null, wl = 2;
  if (_inPlan) return tau >= tO ? { visible: true, walk: offRoot(true, tau, K, F, P, s) } : { visible: true, own: fig };      // (blackwalk.js is asking where it walks: no more is wanted, and its footprints may not be made yet)
  const G = haltGait(c, 'overseer3', P);
  if (tau >= tO) { wk = offRoot(true, tau, K, F, P, s); wl = 2 + 6 * going + (FIGHT_DARK.on && !FIGHT_DARK.oldHang ? DARK_HANG.haul : 0) /* v11 jaw10 jawstore6 */; d.fig = { root: wk }; }
  else if (xs < fo) { const w = BASE.overseer3(at(c, TG + STOP.B[0] + halt(xs, fo))).walk; d.fig = { root: { x: w.x, z: w.z, yaw: w.yaw ?? Math.PI }, clip: { cyc: w.phase / CLIPS.walk.T, w: 0, k: haltW(Math.max(xs, 0), fo), lean: 2 }, feet: haltFeet(G, tau) }; }
  // (footprints: for a third of a second after the stand the pelvis is carried from where the walk stopped it to where the footprints' own body is: it does not jump)
  else { const q = G.root(tH), R2 = G.root(tau), dx = P.rB.x - (q.x - 0.01 * s * Math.sin(q.yaw)), dz = P.rB.z - (q.z - 0.01 * s * Math.cos(q.yaw)), cy = Math.cos(R2.yaw), sy = Math.sin(R2.yaw), e = 1 - sm((tau - tH) / 0.35);
    d.fig = { gait: G, g: tau, hz: -0.01 + e * (dx * sy + dz * cy) / s, hx: e * (dx * cy - dz * sy) / s, pel: { x: R2.x + e * dx, z: R2.z + e * dz, yaw: R2.yaw } }; const ft = seamFeet(c, 'overseer3', G, tau, tO); if (ft) d.fig.feet = ft; else slideB4(d, G, tau); /* v11 fightB4: */ }
  const o = d.fig.root || d.fig.pel, ahead = [o.x, 1.55, o.z - 8], hips = wk ? driftOf(G, tau, P.offB, Math.PI, s) : null;
  // the trunk and the head, beat by beat: yanked round; faced to her, braced against her push; the whip; turned back to him; the heave and the hauling, leaning into it;
  // it lets go and turns on her; the throw; it turns to him as he comes; the haul
  const yank = window_(x, 0.0, 0.5, 0.12, 0.3), turnL = ramp(x, 0.04, 0.34, ease.out) * (1 - ramp(x, 0.3, 0.9)), whip = window_(tau, FT.whip[0], FT.whip[1] + 0.25, 0.14, 0.3), hauls = window_(tau, 26.3, FT.turn, 0.15, 0.12), surge = hauls * (0.5 + 0.5 * Math.max(window_(tau, 26.36, 26.9, 0.1, 0.25), ...SURGE.map(t0 => window_(tau, t0 - 0.06, t0 + 0.3, 0.08, 0.2))));
  const onHer = window_(tau, FT.turn + 0.05, FT.loose + 0.25, 0.18, 0.3), sling = window_(tau, FT.take + 0.08, FT.loose + 0.2, 0.12, 0.3), holds = ramp(tau, FT.caughtB - 0.1, FT.caughtB + 0.1), heave = ramp(tau, FT.heave[0] - 0.05, FT.heave[0] + 0.25) * (1 - going);
  Object.assign(d.fig, { lean: 2 - 7 * yank + 4 * ramp(x, 0.6, 1.2) * (1 - ramp(tau, FT.whip[0], FT.whip[0] + 0.1)) - 5 * whip + 13 * surge - 6 * PULL(tau) - 4 * JERK(x) + 7 * onHer + 4 * sling + 10 * heave + 8 * LOADB1(tau) /* v11 fightB1: */, hunch: 0.15 + 0.1 * hauls, twist: 34 * turnL + 9 * JERK(x) + 26 * whip - 12 * onHer + 44 * sling - 20 * holds * (1 - going) + 13 * going, side: 5 * yank - 6 * whip - 5 * hauls + 9 * onHer + 4 * going, crouch: 0.02 * yank + 0.05 * surge + 0.07 * onHer + 0.05 * heave + 0.06 * LOADB1(tau) /* v11 fightB1: */,
    look: tau < 25.75 ? lookRound(o, ahead, her, ramp(x, 0.02, 0.26)) : tau < FT.turn ? lookRound(o, her, mix(him, ahead, 0.5), ramp(tau, 25.75, 26.1)) : tau < FT.loose + 0.3 ? lookRound(o, mix(him, ahead, 0.5), her, ramp(tau, FT.turn, FT.turn + 0.15)) : lookRound(o, her, lookRound(o, him, ahead, going), ramp(tau, FT.loose + 0.3, FT.caughtB - 0.1)),
    head: { limitYaw: 150 }, armR: { out: 9 + 10 * yank + 8 * whip + 10 * sling, swing: -8 * yank - 10 * surge - 14 * sling, bend: 22 + 14 * surge } });
  d.look = d.fig.look; d.gaze = d.look; d.eye.brightness = 1.15 + 0.5 * ramp(x, 0, 0.2) * (1 - 0.5 * going) + 0.5 * Math.max(whip, sling); const twistB = d.fig.twist || 0; if (wk && FIGHT_DARK.on && !FIGHT_DARK.oldHang) d.fig.side = (d.fig.side || 0) - DARK_HANG.tilt; if (wk && !FIGHT_DARK.on) d.fig.side = (d.fig.side || 0) - (kB2('tilt').v ?? TILT_B3) * going; /* v11 fightB3: in the hall too B leans out from his weight */ /* v11 jaw10 jawstore7: (B leans out from the load) */ if (wk) asWalk(d, wk, wl, hips); if (!hold) return d;
  const shL = toWorld(o, [0.1516, 1.4378, -0.0503], s), yawN = o.yaw + L(twistB), T = {};
  // its left arm. (1) on his arm; dragged off it by the weight on its forearm: the arm is pulled out straight at her; turned to her, it fights the arm in before its chest;
  // the whip: out to its left and up, and through. (2) on his arm again. (3) on her arm: it tears her off him and slings her down the aisle. (4) on his other arm, to the end.
  if (tau < FT.regrip[0] - 0.25) { const offU = ramp(tau, FT.off[0], FT.off[1], ease.in), toHer = nrm(sub(add(her53(tau, P), [0, -0.2, 0]), shL)), inOwn = ramp(x, 0.52, 0.95), wh = ramp(tau, FT.whip[0], FT.whip[1] - 0.02, ease.in), fall = ramp(tau, FT.whip[1] + 0.12, FT.whip[1] + 0.5);
    const eD = mix(mix(mix(dirWorld(yawN, [-0.3, -0.62, -0.72]), nrm(add(toHer, [0, -0.25, 0])), ramp(x, 0.14, 0.36, ease.out)), mix(dirWorld(o.yaw, [0.45, -0.8, 0.35]), dirWorld(o.yaw, [0.62, -0.5, -0.05]), 0.36 * JERK(x)), inOwn), dirWorld(o.yaw, [0.95, -0.12, -0.25]), wh);
    const fD = mix(mix(mix(dirWorld(yawN, [0.9, 0.05, 0.4]), nrm(add(toHer, [0, -0.05, 0])), ramp(x, 0.2, 0.38, ease.out)), mix(dirWorld(o.yaw, [-0.85, 0.1, 0.45]), dirWorld(o.yaw, [-0.7, 0.6, 0.3]), 0.36 * JERK(x)), inOwn), dirWorld(o.yaw, [0.85, 0.42, -0.3]), wh);
    const arm = armBy(shL, mix(eD, dirWorld(o.yaw, [0.25, -0.95, 0.1]), fall), mix(fD, dirWorld(o.yaw, [0.1, -0.95, 0.3]), fall), s), fw = nrm(mix(fD, dirWorld(o.yaw, [0.1, -0.95, 0.3]), fall));
    T.L = offU <= 0 ? { ...hold, w: 1, clav: { fwd: 6 - 10 * yank + 8 * wh, up: 2 + 5 * yank + 8 * wh } } : { w: 1 - fall, target: mix(hold.target, arm.target, offU), point: hold.point, quat: hold.quat.clone().slerp(handQuatW('L', fw, dirWorld(o.yaw, [0.7, 0.5, -0.5])), sm(offU)), poleWorld: mix(hold.poleWorld || dirWorld(o.yaw, hold.pole || [0.5, -1, -0.4]), arm.poleWorld, sm(offU)),
      fingers: mixHand(hold.fingers, mixHand(HAND.relaxed, HAND.fist, 0.4), offU), clav: { fwd: 6 - 10 * yank + 8 * wh, up: 2 + 5 * yank + 8 * wh } }; }
  else if (tau < FT.turn + 0.1) { const on = ramp(tau, FT.regrip[0] - 0.25, FT.regrip[0] + 0.02), closed = ramp(tau, FT.regrip[0] + 0.08, FT.regrip[1]) * (1 - ramp(tau, FT.turn, FT.turn + 0.06)), away = 0.1 * (1 - ramp(tau, FT.regrip[0] - 0.1, FT.regrip[0] + 0.1)) + 0.12 * ramp(tau, FT.turn + 0.02, FT.turn + 0.1);
    T.L = { ...hold, w: on * (1 - ramp(tau, FT.turn + 0.04, FT.turn + 0.1)), target: [hold.target[0] + away * 0.9, hold.target[1], hold.target[2] + away * 0.4], fingers: mixHand(TK.open, hold.fingers, closed) }; }
  else if (tau < FT.loose + 0.4) { if (r53 && !pre) { const closed = ramp(tau, FT.take - 0.07, FT.take) * (1 - 0.25 * ramp(tau, FT.take + 0.06, FT.take + 0.12)) * (1 - ramp(tau, FT.loose - 0.03, FT.loose + 0.03, ease.linear));
      const g = armGrip(F.actors.overseer3.rig, 'L', r53, 'R', 1, closed, 0.2 * (1 - ramp(tau, FT.take - 0.15, FT.take - 0.03)) + 0.1 * ramp(tau, FT.loose, FT.loose + 0.08)), thru = armBy(shL, dirWorld(o.yaw, [0.9, -0.3, -0.35]), dirWorld(o.yaw, [0.75, -0.55, -0.4]), s), fall = ramp(tau, FT.loose + 0.08, FT.loose + 0.4);
      T.L = { ...g, w: ramp(tau, FT.turn + 0.1, FT.take - 0.1) * (1 - fall), target: mix(g.target, thru.target, ramp(tau, FT.loose, FT.loose + 0.1)), poleWorld: [0.3, -0.7, 0.6] }; } }
  else if (r54) { const on = ramp(tau, FT.caughtB - 0.28, FT.caughtB - 0.08), closed = ramp(tau, FT.caughtB - 0.07, FT.caughtB);
    T.L = { ...armGrip(F.actors.overseer3.rig, 'L', r54, 'L', on, closed, 0.12 * (1 - ramp(tau, FT.caughtB - 0.16, FT.caughtB - 0.03)), { flip: 1, round: -30, at: HOLD_AT(tau, K), out: 0.028, py: 0.02 /* v11 fightB6: (fightB5's measured grip, tools/p_grip2.js: the two hands lay 20 to 27 mm IN his upper arms: the palm stands off 28 mm and lies 20 mm along itself: palm and fingers within 1.5 mm of his arm in the hall; the corridor now holds him at the same place on the arm) */ }), poleWorld: [0.5, -0.6, 0.6] }; }
  d.touch = T; return d; }
/** A (overseer2, on his left). */
function guardA(c) { const { tau, K, F } = c, P = plan(c), s = P.s.sA, x = tau - TG, r54 = rigOf(F, 'glm54'), b0 = BASE.overseer2(at(c, TG - 0.1)), hold = b0.touch && b0.touch.R, xs = x - STOP.A[0], fo = STOP.A[1], ws = F.actors.overseer2.walkSpeed * s;
  const d = { visible: true, lookWeight: 1, eye: OV_EYE(K), own: fig }, her = her53(tau, P), him = r54 ? onBone(r54, 'Head', [0, 0.06, 0.04]) : [PL.xH, 1.7, P.rH.z], off = offDist(tau, K), going = offW(tau);
  // round 2: (as guard B: the halt and the walk-off are walks. v11 fightjoin: APART, it was half a cycle: the two set every foot down together)
  const tO = FT.heave[0] + 0.05, tH = TG + STOP.A[0] + fo; let wk = null, wl = 2;
  if (_inPlan) return tau >= tO ? { visible: true, walk: offRoot(false, tau, K, F, P, s) } : { visible: true, own: fig };
  const G = haltGait(c, 'overseer2', P);
  // (it closes on him by 7.5 cm in its first steps, offRoot: measured, its hand was 10 to 60 mm short of the arm it drags him by)
  if (tau >= tO) { wk = offRoot(false, tau, K, F, P, s); wl = 2 + 6 * going + (FIGHT_DARK.on && !FIGHT_DARK.oldHang ? DARK_HANG.haul : 0) /* v11 jaw10 jawstore6 */; d.fig = { root: wk }; }
  else if (xs < fo) { const w = BASE.overseer2(at(c, TG + STOP.A[0] + halt(xs, fo))).walk; d.fig = { root: { x: w.x, z: w.z, yaw: w.yaw ?? Math.PI }, clip: { cyc: w.phase / CLIPS.walk.T, w: 0, k: haltW(Math.max(xs, 0), fo), lean: 2 }, feet: haltFeet(G, tau) }; }
  else { const q = G.root(tH), R2 = G.root(tau), dx = P.rA.x - (q.x - 0.01 * s * Math.sin(q.yaw)), dz = P.rA.z - (q.z - 0.01 * s * Math.cos(q.yaw)), cy = Math.cos(R2.yaw), sy = Math.sin(R2.yaw), e = 1 - sm((tau - tH) / 0.35);
    d.fig = { gait: G, g: tau, hz: -0.01 + e * (dx * sy + dz * cy) / s, hx: e * (dx * cy - dz * sy) / s, pel: { x: R2.x + e * dx, z: R2.z + e * dz, yaw: R2.yaw } }; const ft = seamFeet(c, 'overseer2', G, tau, tO); if (ft) d.fig.feet = ft; else slideB4(d, G, tau); /* v11 fightB4: */ }
  const hips = wk ? driftOf(G, tau, P.offA, Math.PI, s) : null;
  const o = d.fig.root || d.fig.pel, ahead = [o.x, 1.55, o.z - 8], seen = ramp(x, 0.22, 0.5), hauls = window_(tau, 25.5, FT.free, 0.2, 0.06), surge = hauls * (0.45 + 0.55 * Math.max(window_(tau, 25.5, 26.1, 0.15, 0.2), window_(tau, 26.34, 26.9, 0.1, 0.25), ...SURGE.map(t0 => window_(tau, t0 - 0.08, t0 + 0.3, 0.08, 0.2)), window_(tau, 28.6, FT.free, 0.1, 0.05)));
  const lost = window_(tau, FT.free, FT.caughtA, 0.06, 0.2), holds = ramp(tau, FT.caughtA - 0.1, FT.caughtA + 0.1), heave = ramp(tau, FT.heave[0] - 0.05, FT.heave[0] + 0.25) * (1 - going);
  // round 2: (the wedge: he strains to her, and this one hauls back on the arm it has, and takes a new hold of it: brace, regrip. The hall, 36.6: his free hand has opened
  //  to her once more, and this one wrenches the arm it holds back and down: wrest)
  const brace = window_(tau, 24.62, FT.whip[0] + 0.1, 0.16, 0.2), regrip = window_(tau, 24.8, 25.0, 0.06, 0.1), JK = !FIGHT_DARK.on && DRAG.hall.jerk, wrest = JK ? window_(tau, JK[0] - 0.03, JK[1], 0.08, 0.2) : 0;
  Object.assign(d.fig, { lean: 2 + 3 * seen * (1 - hauls) + 12 * surge - 6 * PULL(tau) + 9 * lost + 10 * heave + 8 * LOADB1(tau) /* v11 fightB1: */ - 6 * brace * (1 - 0.6 * JERK(x)) - 3 * wrest, hunch: 0.15 + 0.1 * hauls, twist: -18 * seen * (1 - ramp(x, 0.5, 1.0)) - 22 * lost + 20 * holds * (1 - going) - 12 * wrest - 14 * going, side: 5 * hauls + 4 * brace - 4 * going, crouch: 0.05 * surge + 0.05 * heave + 0.035 * brace + 0.06 * LOADB1(tau) /* v11 fightB1: */,
    look: tau < FT.free ? lookRound(o, ahead, mix(her, him, ramp(tau, 25.4, 26.0)), seen * (1 - 0.6 * ramp(tau, 26.3, 26.8))) : lookRound(o, him, ahead, going), head: { limitYaw: 150 }, armL: { out: 9, swing: -8 * surge, bend: 20 + 14 * surge } });
  d.look = d.fig.look; d.gaze = d.look; d.eye.brightness = 1.15 + 0.3 * seen + 0.4 * lost; if (wk && FIGHT_DARK.on && !FIGHT_DARK.oldHang) d.fig.side = (d.fig.side || 0) + DARK_HANG.tilt; if (wk && !FIGHT_DARK.on) d.fig.side = (d.fig.side || 0) + (kB2('tilt').v ?? TILT_B3) * going; /* v11 fightB3: and A */ /* v11 jaw10 jawstore7: (A leans out from the load) */ if (wk) asWalk(d, wk, wl, hips); if (!hold) return d;
  // its right hand: on his left arm until he tears it out (the fingers are forced open, the hand is left in the air); then on his right arm, to the end
  if (tau < FT.free + 0.3) { const tear = ramp(tau, FT.free - 0.07, FT.free + 0.02, ease.linear), drop = ramp(tau, FT.free + 0.04, FT.free + 0.3), sh = toWorld(o, [-0.1516, 1.4378, -0.0503], s), air = armBy(sh, dirWorld(o.yaw, [-0.5, -0.6, 0.6]), dirWorld(o.yaw, [0.3, -0.2, 0.93]), s);
    d.touch = { R: { ...hold, w: 1 - drop, target: mix(hold.target, air.target, tear), fingers: mixHand(hold.fingers, TK.open, Math.max(tear, 0.6 * regrip)) } }; }
  else if (r54) { const on = ramp(tau, FT.caughtA - 0.3, FT.caughtA - 0.08), closed = ramp(tau, FT.caughtA - 0.07, FT.caughtA);
    d.touch = { R: { ...armGrip(F.actors.overseer2.rig, 'R', r54, 'R', on, closed, 0.12 * (1 - ramp(tau, FT.caughtA - 0.16, FT.caughtA - 0.03)), { flip: 1, round: -30, at: HOLD_AT(tau, K), out: 0.028, py: 0.02 /* v11 fightB6: (fightB5's measured grip, tools/p_grip2.js: the two hands lay 20 to 27 mm IN his upper arms: the palm stands off 28 mm and lies 20 mm along itself: palm and fingers within 1.5 mm of his arm in the hall; the corridor now holds him at the same place on the arm) */ }), poleWorld: [-0.5, -0.6, 0.6] } }; d.touch.R.target = add(d.touch.R.target, mul([-1, 0.2, 0], 0.1 * (1 - ramp(tau, FT.caughtA - 0.2, FT.caughtA - 0.04)))); }
  return d; }
// ---- ROUND 2: HE IS DRAGGED, AND HE FIGHTS IT -----------------------------------------------------------------------------------------------------------------------------
// The director (30 Nov 07:47, of `out_dark`): "he is carried like a man sitting on a chair that is not there ... a body hauled backwards by its arms HANGS from its
// shoulders: the trunk leans back 25 to 35 degrees, the pelvis is behind and below the shoulders and well ahead of the heels, the legs are long (knees 20 to 40
// degrees, not 90), the heels drag and the toes point up; and this one is not limp: he fights it." The watcher: "the last sight of him is a statue".
// hang: how he hangs once he is pulled right over (crouch: m his pelvis is under standing height; lean, pelvis: degrees his trunk and his pelvis are tipped back; clavUp: his
//   shoulders are up at his ears; feet: how far before his pelvis his heels trail, x his size; pitch: his feet's, toes up; toe: turned out).
// The beats, each on its own clock. hall: seconds of the scene. dark: seconds into `out_dark`, which plays the scene's last DRAG.len seconds again in the corridor
//   (src/film/outscene.js sets FIGHT_DARK.on while it asks for them): what he does there is NOT what the hall has just shown of the same seconds.
//   lunge: he wrenches himself up and round to her against the two hands ([from]); dig: a heel dug in, that holds for a sixth of a second, skids, and is torn loose
//   ([from, which]); stand: a leg drawn under him, to stand on: he is up on it for a quarter of a second and is pulled off it ([from, which]); open: his free forearm
//   comes up once more, the hand opening to her ([from, open]); jerk: the black arm wrenches that arm back and down ([from, to]); sag: his head goes down ([from, down])
//   and, in the corridor, comes up once more to the light as the dark takes him ([.., .., from, up]).
/** Set by src/film/outscene.js while it poses the three in the corridor to STORAGE. */
export const FIGHT_DARK = { on: false };
// v11 owner21 fixc: (rev_c 2: "HIP POP in out_dark") how far beyond its trailing place the heel skids before it is torn loose, x his size, in the corridor. It was 0.032
//  (the hall's number): in the corridor he hangs lower, with both legs already at their full length, so those 3 cm were beyond the leg's reach, and fightkit.js fig()'s
//  `give` let the pelvis down to the heel: 12.3 cm in three frames (0.551 -> 0.428 m, his head with it), and back up in TWO when the heel tore loose (measured every
//  quarter frame: lab/v11/fix/fixc/work/hip_base.txt, frames 21 to 26 of out_dark = film frames 6733 to 6738). Now the heel skids to the leg's own length and no further.
const SKID_DARK = globalThis.__skidDark ?? -0.022;
const KNEE_UP_DARK = globalThis.__kneeUp ?? 1.6;      // v11 owner18 end4: the height of the knees' pole while he is dragged down the corridor (gait.js solveLegs o.poleY)
// (the third look, 09:40: on the farm's frames of `out_dark` he still SAT: pelvis 0.70 m off the floor, one knee at 51 degrees, his upper arms level out to the two
//  hands like the arms of a chair. Measured (tools/p_dark.js), then: the pelvis 0.14 m lower, the legs at nearly their full length (0.96 m: knees about 20 and 30
//  degrees), the heels 0.85 x his size behind it and close together, and his ELBOWS ABOVE HIS SHOULDERS: the two hands have his upper arms and he hangs under them.)
// v11 jaw10 jawstore6: THE CORRIDOR'S OWN HANG (from the corridor on the drag is jawstore's: the director, 1 Dec). Two reviews running: "dragged sitting upright with legs
//  straight out like a doll on a sledge". The pose was right by the numbers it was built to (legs long, heels trailing) and wrong for the lens: a trunk only 26
//  degrees back over a pelvis half a metre up IS a sitting man. In the corridor (FIGHT_DARK.on) he hangs so now (the hall keeps DRAG.hang): the pelvis 12 cm lower
//  and tipped further under him, the trunk 40 degrees back (his weight is in the two grips), one leg drawn in and bent (`bent`: which, how far x his size), the other
//  long, its heel the one that catches; his pelvis rolls and yaws as the two step (`sway`: degrees of yaw and of roll, cycles a second), his trunk against it; his
//  head hangs on his chest as the set-up begins and comes up to the lens (`headUp`: from, to; `headDown`: degrees). The two lean into the load (`haul`: degrees).
//  HIS ARMS TAKE HIS WEIGHT: the two have him by the upper arms just above the elbows (`holdAt`: m from the shoulder; it was 0.115), and his upper arms go UP from
//  his shoulders to their hands (`armL`, `armR`: where the elbow and the forearm point): he hangs UNDER the two grips, his shoulders a hand's length below them.
// v11 jaw10 jawstore7: (the fault hunt on cut r3c, N23: "nobody leans against the load, his pelvis floats at a constant height") his pelvis 10 cm lower (crouch 0.68, was 0.58), with a
//  BOB as the two step (`bob`: m, cycles a second); the two lean 15 degrees into it (haul, was 9) and `tilt` degrees OUT from it, each to its own side.
// v11 jaw10 jawstore8: (round eight) the two have a pose of their own under the load (`guard`), lean 14 degrees and not 26 (they "looked hurried"), and he hangs 5 cm lower again (crouch 0.69)
// v11 fightB6: (the owner, 1 Dec, of the corridor's drag: 'he looks like a fucking chicken wing': seen from before him he SAT between the two, both knees up and splayed, feet planted, held by the wrists with his arms straight up) THE CORRIDOR'S HANG IS THE HALL'S (HANG_B2, fightB3 / B4): he hangs from the two black hands under his upper arms (holdAt 0.115 for 0.26; the elbows up and back, the forearms hanging: the hall's arm vectors, for arms straight up), pelvis 0.31 m under standing for 0.69, trunk 18 degrees back for 40, legs all but straight to heels 0.66 m before the pelvis for 0.82, knees NOT forced up (0.01 for 0.85), no leg drawn in (bent 0 for 0.15), feet a hand apart. It was: crouch: 0.69, lean: -40, pelvis: -22, hunch: 0.32, feet: 0.82, wide: 0.11, stag: 0.05, bent: ['R', 0.15], kneeUp: 0.85, holdAt: 0.26, armL: [[0.3, 0.92, -0.25], [-0.05, -0.98, 0.15]], armR: [[-0.3, 0.92, -0.25], [0.05, -0.95, 0.3]]. guard, bob, tilt, sway, headUp, headDown, haul are the storage builder's and are not touched. ?fight={"darkHang":{...}} on a lab page tries others.
const DARK_HANG = { guard: [0.1, 0.5], bob: [0.016, 1.92], tilt: 9, crouch: 0.37 /* v11 fightB7: it was 0.31, and feet 0.66: hip to heel is now 0.99 m, the leg's whole length: the knee cannot bend (at 1080 he still hung with his knees bent 45 degrees and his feet resting before him: 'seated on air') */, lean: -18, pelvis: -6, hunch: 0.24, feet: 0.76, pitch: -22, wide: 0.095, stag: 0.014, bent: ['R', 0], kneeUp: 0.01, holdAt: 0.115, armL: [[0.6, 0.35, -0.5], [-0.1, -0.97, 0.2]] /* v11 fightB7: the elbows are 25 degrees lower (they were [0.56, 0.72, -0.45] and [-0.5, 0.73, -0.47]: his upper arms stood out level, a T): he hangs from the armpits */, armR: [[-0.55, 0.36, -0.5], [0.05, -0.9, 0.42]], sway: [8, 5, 0.42], headUp: [1.25, 1.85], headDown: 32, haul: 14, ...((globalThis.__fight && globalThis.__fight.darkHang) || {}) };
// v11 fightB2: (the second stranger: 'the hero is dragged sitting, legs splayed, like a mannequin') IN THE HALL, through x_fight_drag, he lies further back in the two hands (trunk 38 degrees back for 26, pelvis 9 cm lower and tipped 20 for 12) and his knees point up, not out to the sides; from 32.0 to 33.2 s of the scene (he is small and far in x_fight_lift and x_fight_hold) he comes back to the hang the hall had, which x_fight_him's lens was set for. ?k={"fightB2":{"hang":{...},"kneeUp":{"v":0}}} tries others.
const HANG_B2 = { lean: -12, crouch: 0.31, pelvis: -4, feet: 0.66, pitch: -22, hunch: 0.2 } /* v11 fightB3: (the director: 'he still SITS in the air with thighs level ... pelvis about 0.75 m under the hands, trunk long and hanging from the arms, legs long behind him, heels trailing') he HANGS: pelvis 0.77 m up (measured, tools/p_bones.js; it was 0.46), trunk 12 degrees back, his elbows up in the two hands at 1.43 m, heels 0.66 m before the pelvis on legs all but straight. It was { lean: -38, crouch: 0.6, pelvis: -20 } */, KNEE_B2 = 0.01 /* v11 fightB3: it was 0.85: knees up made the level thighs */; let _hangTau = 0; const hangW = () => ((kB2('stay').v ?? HANG_STAY_B3) ? 1 : 1 - ramp(_hangTau, 32.0, 33.2, ease.inOut)) /* v11 fightB3: */, HANG_STAY_B3 = 1 /* (he hangs so to the scene's end: x_fight_him too) */, TILT_B3 = 7 /* (degrees each taker leans out from his weight) */;      // v11 fightB3: (tried from the page: ?k={"fightB2":{"stay":{"v":1},"tilt":{"v":7}}})
const hangOf = () => { if (FIGHT_DARK.on && !FIGHT_DARK.oldHang) return { ...DRAG.hang, ...DARK_HANG }; const w = hangW(), to = { ...HANG_B2, ...kB2('hang') }, H = { ...DRAG.hang }; for (const k in to) if (typeof to[k] === 'number' && typeof H[k] === 'number') H[k] = lerp(H[k], to[k], w); return H; };      // v11 fightB2:
const DRAG = { len: 4.5, hang: { crouch: 0.51, lean: -26, pelvis: -12, hunch: 0.26, clavUp: 24, feet: 0.853, pitch: -40, toe: 22, wide: 0.095, stag: 0.014 },
  hall: { lunge: [31.04, 32.6], dig: [/* v11 fightB2: (a catch at 30.95 s was tried for x_fight_drag: torn loose, the leg folds and comes up: from before him it reads as a STEP. Taken out; the heels already hold from 31.25 to 31.5 s: his feet go 0.18 m in six frames for 0.45) */ [33.95, 'L']], stand: [], open: [36.0, 36.52], jerk: [36.6, 36.86], sag: [36.9, 37.32, 99, 100] },
  // v11 owner10 fight: (was dig: [[0.45, 'L']], stand: [[1.55, 'R']]. The owner, 30 Nov 11:20, of the corridor: "the physics are fucked up where he's getting dragged". With
  //  the leg drawn under him to stand (1.55 to 2.55 s of the shot) one knee stood up before his chest for a second: he sat between the two again. No leg is drawn up now:
  //  he hangs from the two hands, both legs long, the heels trailing; a heel digs in and is torn loose twice, the left and then the right)
  dark: { lunge: [], dig: [] /* v11 fightB6: it was [[0.45, 'L'], [1.9, 'R']]: each catch of a heel ends with the leg torn loose, FOLDED and flying up (look 1: a knee up and a foot in the air on 34151 to 34154, 34186, 34187 and through 34225 to 34241): 'never knees up': his heels only trail and bump now */, stand: [], open: null, jerk: null, sag: [2.72, 3.12, 3.42, 3.8] } };
/** One foot of his as he is dragged on his heels: sd 'L' | 'R'; tb = the beats' clock, tau = the scene's; o = his pelvis' frame; zAt(t) = where that frame is (world z)
 *  at scene time t; B = the beats; pull = how far it is drawn in, x his size. A foot state for fightkit.js fig(). */
function dragFoot(sd, tb, tau, o, zAt, s, B, pull = 0) { const sg = sd === 'L' ? 1 : -1, H = hangOf() /* v11 jaw10 jawstore6: (was DRAG.hang) */, at = (k, pitch, up = 0) => footAt([o.x + sg * H.wide * s, o.z + (k + H.stag * sg) * s], L(sg * H.toe), pitch, up, s);      // (one heel a hand's breadth before the other, the feet fallen outwards)
  for (const [t0, side] of B.dig) { const x = tb - t0; if (side !== sd || x <= 0 || x >= 1.02) continue;
    // drawn in, the heel struck down (0.16); HELD where it struck while the body goes on (to 0.3); it skids, the leg at its full length (to 0.56); torn loose, it flies up (to 0.8); it falls back and trails
    const NH = FIGHT_DARK.on && !FIGHT_DARK.oldHang;      // v11 jaw10 jawstore7: (the director: in the travelling shot his near leg "comes at the lens with the knee high and the foot large": in the corridor the heel that catches flies up a third as high when it is torn loose. Drawing it in less far was tried (0.72, 0.66) and thrown away: the leg then overran its length while the heel held and the pelvis was pulled down 27 and 5 cm in a frame: measured)
    const kp = 0.62, full = H.feet + (FIGHT_DARK.on ? SKID_DARK : 0.032) /* v11 owner21 fixc: (rev_c 2, the hip pop of out_dark) see SKID_DARK */, up = H.feet - 0.15, held = kp + (zAt(tau - x + 0.16) - zAt(tau - Math.max(0, x - 0.3))) / s;      // (how far before his pelvis the heel is while it holds, and when it lets go)
    if (x < 0.16) { const u = sm(x / 0.16); return at(lerp(H.feet, kp, u), lerp(H.pitch, -14, u), 0.035 * s * Math.sin(Math.PI * u)); }
    if (x < 0.3) return at(held, lerp(-14, -6, (x - 0.16) / 0.14));
    if (x < 0.56) { const u = (x - 0.3) / 0.26; return at(lerp(held, full, sm(u)), lerp(-6, -30, u) + 2.5 * Math.sin(x * 70) * (1 - u)); }
    if (x < 0.8) { const u = (x - 0.56) / 0.24; return at(lerp(full, up, sm(u)), lerp(-30, NH ? -38 : -46, u), (NH ? 0.028 : 0.085) * s * Math.sin(Math.PI * u)); }
    const u = sm((x - 0.8) / 0.22); return at(lerp(up, H.feet, u), lerp(-46, H.pitch, u)); }
  for (const [t0, side] of B.stand) { const x = tb - t0; if (side !== sd || x <= 0 || x >= 1.0) continue;
    // drawn under him, the knee up (0.26); the foot flat on the floor, HELD there: he is up on it while the body goes on (to 0.56); pulled off it: it rolls back on to its heel and is dragged out (to 0.8)
    const ku = 0.25, held = ku + (zAt(tau - x + 0.26) - zAt(tau - Math.max(0, x - 0.56))) / s;
    if (x < 0.26) { const u = sm(x / 0.26); return at(lerp(H.feet, ku, u), lerp(H.pitch, 0, sm((x - 0.1) / 0.16)), 0.07 * s * Math.sin(Math.PI * u)); }
    if (x < 0.56) return at(held, 0);
    const u = sm((x - 0.56) / 0.3); return at(lerp(held, H.feet, u), lerp(0, H.pitch, sm((x - 0.56) / 0.14))); }
  // (pull: how far this heel is drawn in while he gets himself up: on the other leg, or against the two hands. Measured before it was there: the trailing leg was at its
  //  full length, and the pelvis could not come up at all: the body's `give` took the whole rise back)
  { const bump = Math.pow( /* v11 fightB6: the heels bump in the corridor too (it was 0 there) */ Math.max(0, Math.sin(2 * Math.PI * 1.7 * tau + (sd === 'L' ? 0 : 2.2))), 8); /* v11 fightB3: in the hall his heels trail ON the floor and leave it only in bumps: 2.5 cm, a twelfth of a second, each heel in its own time */
  return at(H.feet - pull, H.pitch + 14 * clamp(pull / 0.26) - 6 * bump, 0.025 * s * bump); } }
/** The wedge: his right hand laid over the cap of HER left shoulder, from behind and above: the hollow of the palm on the top of the ball, a little to its back and its
 *  outer side (clear of her helmet's side plate, which stands 5 to 6 cm in from the joint), the fingers going on over the front of it, the thumb on her neck's side.
 *  CAP53: the ball's radius, m at a size of 1 (measured on her mesh as posed, lab/v11/fix/fight/work/r3/_cap.js: 73.9 to 76.7 mm at her size, 0.95, over the top,
 *  the back and the front of it). on, closed, away as gripLimb. */
const CAP53 = 0.0795, WH = () => ({ n: [0.3, 1, -0.5], f: [0, -0.3, 1], curl: 0.62, thumb: 0.6, px: 0.012, roll: 0, ...((globalThis.__fight && globalThis.__fight.wh) || {}) });
function wedgeHold(r53, on, closed, away, poleWorld, sh) { const K = WH(), sc = r53.root.scale.x, yaw = r53.root.rotation.y, J = r53.worldPos('LeftArm').toArray(), n = nrm(dirWorld(yaw, K.n)), f0 = dirWorld(yaw, K.f), f = nrm(sub(f0, mul(n, dot(f0, n))));
  const th = cross(n, f), rl = K.roll * DEG, nb = [Math.cos(rl) * n[0] - Math.sin(rl) * th[0], Math.cos(rl) * n[1] - Math.sin(rl) * th[1], Math.cos(rl) * n[2] - Math.sin(rl) * th[2]];
  // (it comes to the cap, and leaves it, from his own side and from above: `away` metres off along app. Straight along the cap's own normal it passed through her helmet as she drove in under it: measured, 25 mm at 24.81 s)
  const to = sh ? nrm([sh[0] - J[0], 0, sh[2] - J[2]]) : [0, 0, 0], app = nrm(add(mul(n, 0.7), to));
  return { w: on, target: add(add(J, mul(n, CAP53 * sc + (K.off || 0))), mul(app, away)), point: [SURF.palm[0] + K.px, SURF.palm[1], SURF.palm[2]], quat: handQuatW('R', f, nb), fingers: gripFingers(closed, K.curl, K.thumb), poleWorld, clav: { fwd: 14 * on, up: 4 * on } }; }
/** GLM 5.3 posed ahead of her turn (he takes hold of her arm in the wedge, and is posed before her): her own direction for this instant. Nothing in it reads him in
 *  those seconds (her eyes are on the black helmet, her hands on the black arm). */
function pre53(c) { const A = c.F.actors.glm53; A.update(c.t, glm53(ctx(c, 'glm53'))); }
/** GLM 5.4. */
function glm54(c) { _hangTau = c.tau; /* v11 fightB2: */ const { tau, K, F } = c, P = plan(c), s = P.s.sH, x = tau - TG, xs = x - STOP.H[0], fo = STOP.H[1], dark = FIGHT_DARK.on, B = dark ? DRAG.dark : DRAG.hall, tb = dark ? tau - (FT.end - DRAG.len) + (FIGHT_DARK.lead || 0) /* v11 jaw10 jawstore5: (lead: seconds by which the corridor's set-up begins before the drag's last DRAG.len: its beats keep their instants in THAT set-up; 0 = as it was) */ : tau, H = hangOf() /* v11 jaw10 jawstore6: (was DRAG.hang) */, DHK = dark && !FIGHT_DARK.oldHang ? DARK_HANG : null, swy = DHK ? Math.sin(tb * 2 * Math.PI * DHK.sway[2]) : 0;
  // (taken.js's own direction at the instant the walk is stopped: his eyes, his arms as they hang from the hands that hold them, his sheet, his chair)
  const d = BASE.glm54(at(c, xs < 0 ? tau : TG + STOP.H[0] + halt(xs, fo))), w = d.walk, E = d.eye, G = P.gH, h53 = her53(tau, P), off = offDist(tau, K);
  // (pulled over backwards: the two go off with his arms, and his feet stay where they stand; his pelvis goes after his shoulders until his legs are straight out before him)
  const dragged = clamp(off / TIP), r0 = tau >= FT.heave[0] ? G.root(FT.heave[0]) : null, offZ = (P.offA[1] + P.offB[1]) / 2, zAt = t => offZ - offDist(t, K) + 0.28;
  const o = xs < fo ? { x: w.x, z: w.z, yaw: w.yaw ?? Math.PI } : tau < FT.heave[0] ? G.root(tau) : { x: lerp(r0.x, PL.xH + 0.005, sm(dragged)), z: offZ - off + lerp(r0.z - offZ, 0.28, dragged), yaw: wrap(r0.yaw) * (1 - sm(dragged)) };
  // the trunk, beat by beat: yanked back by one arm; turned to her; hauled round and on; stretched between them, looking back at her; let go from behind; round; towards
  // her; held, straining; pulled over backwards, and dragged
  const yank = window_(x, 0.02, 0.6, 0.12, 0.35), seen = ramp(x, 0.12, 0.42) * (1 - ramp(tau, 25.55, 26.0)), fwd = window_(tau, 26.3, FT.turn, 0.2, 0.1), back = window_(tau, FT.look54, FT.wrench[0] + 0.1, 0.3, 0.12), strainF = window_(tau, FT.caughtA - 0.05, FT.heave[0] + 0.6, 0.12, 0.3), lunge = window_(tau, FT.lunge[0], FT.caughtA + 0.05, 0.15, 0.1);
  // round 2, THE WEDGE (both watchers, severity 2: "he stands with an open palm while she is shaken beside him"; the brief: "Let him try, too"): as she drives in between
  // the black unit and him his free hand goes to her and CLOSES on her arm (hold: it is the first time he holds her); he strains to her against the hand that has
  // his other arm, and every wrench of the black arm goes through her into him (JERK); the whip tears her out of his hand, and the hand goes after her (after54).
  // (the second builder: the arm is his hold's from 24.86 s, while the hand is still 12 cm off her, it was 24.96: the mix of the two arm poses no longer passes through her; and it is given back as late, 25.48 to 25.6, when she is gone from under it)
  const hold = ramp(tau, 24.64, 24.86, ease.out) * (1 - ramp(tau, FT.whip[0] + 0.06, FT.whip[0] + 0.18, ease.linear)), gripped = ramp(tau, 24.95, 25.06) * (1 - ramp(tau, FT.whip[0] - 0.01, FT.whip[0] + 0.05, ease.linear)), after54 = window_(tau, FT.whip[0] + 0.02, FT.regrip[0] + 0.02, 0.1, 0.32), jk = hold * JERK(x);
  // round 2, THE DRAG: the beats (see DRAG)
  const lungeD = Math.max(0, ...B.lunge.map(t0 => window_(tb, t0, t0 + 0.46, 0.14, 0.22))), digs = B.dig.map(([t0, sd]) => [window_(tb - t0, 0.14, 0.64, 0.07, 0.22), window_(tb - t0, 0.56, 0.95, 0.06, 0.25), sd === 'L' ? 1 : -1]), digW = digs.reduce((a, q) => a + q[0] * q[2], 0), tornW = Math.max(0, ...digs.map(q => q[1]));
  const rise = Math.max(0, ...B.stand.map(([t0]) => window_(tb - t0, 0.24, 0.68, 0.14, 0.2))), fell = Math.max(0, ...B.stand.map(([t0]) => window_(tb - t0, 0.6, 1.0, 0.1, 0.25))), openW = B.open ? ramp(tb, B.open[0], B.open[1], ease.out) * (1 - ramp(tb, B.jerk[0], B.jerk[0] + 0.12, ease.out)) : 0, jerked = B.jerk ? ramp(tb, B.jerk[0], B.jerk[0] + 0.14, ease.out) : 0, jerkP = B.jerk ? window_(tb, B.jerk[0], B.jerk[1], 0.07, 0.18) : 0;
  const sag = ramp(tb, B.sag[0], B.sag[1]) * (1 - ramp(tb, B.sag[2], B.sag[3])), upAgain = ramp(tb, B.sag[2], B.sag[3]), live = 0.6 + 0.4 * Math.sin(tau * 3.1 + 1);      // (live: what is left of his struggle between the beats: it never dies away)
  d.fig = xs < fo ? { root: o, clip: { cyc: w.phase / CLIPS.walk.T, w: 0, k: haltW(Math.max(xs, 0), fo) * (w.w ?? 1), lean: w.lean ?? 2 } } : { root: tau < FT.heave[0] ? undefined : o, gait: G, g: tau };
  // (round 2: where his walk is brought to a stand and his footprints take over, his standing pelvis is where the footprints' body will have it: it was 0.01 x s behind that, and the footprints' body had begun to go: measured, his arm jumped 24 mm there, and the black hand on it)
  const d54 = xs < fo ? driftOf(G, tau, [P.rH.x + 0.01 * s * Math.sin(P.rH.yaw), P.rH.z + 0.01 * s * Math.cos(P.rH.yaw)], P.rH.yaw, s) : [0, 0];
  Object.assign(d.fig, { lean: 4 - 9 * yank - 8 * fwd - 8 * PULL(tau) + 14 * lunge + 22 * strainF * (1 - dragged) + 7 * LOADB1(tau) * (1 - dragged) /* v11 fightB1: */ + 8 * hold + 4 * jk + dragged * (H.lean + 13 * lungeD + 10 * rise - 4 * fell - 5 * tornW + 4 * sag - 4 * jerkP),
    hunch: 0.2 + 0.2 * strainF + dragged * (H.hunch + 0.14 * sag - 0.12 * rise - 0.1 * lungeD), twist: -34 * seen - 24 * back + 3 * strainF * Math.sin(tau * 9) + 9 * LOADT(tau) * (1 - dragged) /* v11 fightB1: */ - 7 * jk + dragged * (3 * live * Math.sin(tau * 10.3) + 15 * lungeD + 4 * digW - 9 * jerkP - (DHK ? 0.7 * DHK.sway[0] * swy : 0)),
    side: -6 * yank + 3 * jk + dragged * (2 * live * Math.sin(tau * 7.1 + 1) - 2 * digW + 4 * jerkP), crouch: 0.04 * fwd + 0.04 /* v11 owner27 fight8: it was 0.1: held and straining he sank 10 cm onto a bent front leg, and from the low lens of x_fight_across the front thigh still read as a raised knee (look 1); he stands taller in the hold */ * strainF * (1 - dragged) + dragged * ((DHK ? DHK.bob[0] * Math.sin(tb * 2 * Math.PI * DHK.bob[1]) : 0) /* v11 jaw10 jawstore7: the bob */ + H.crouch - 0.12 * lungeD - 0.2 * rise + 0.02 * Math.abs(digW) + 0.03 * fell + 0.02 * sag),      // (0.02, not 0.03, at the heel: with 0.03 the two black hands were 3 and 4 cm short of his arms for an instant)
    hz: (xs < fo ? d54[1] : -0.01) + 0.05 * fwd - 0.09 * PULL(tau) - 0.05 * strainF * (1 - dragged) + 0.03 * hold, hx: xs < fo ? d54[0] : 0, pelvis: [-6 * fwd + dragged * (H.pelvis + 5 * rise), -9 * digW * dragged + (xs < fo ? wrap(G.root(tau).yaw - P.rH.yaw) / DEG : 0) + (DHK ? DHK.sway[0] * swy * dragged : 0), DHK ? DHK.sway[1] * Math.sin(tb * 2 * Math.PI * DHK.sway[2] + 0.9) * dragged : 0] /* v11 jaw10 jawstore6: sway */,
    look: tau < 25.55 ? mix(d.look || [o.x, 0.4, o.z - 2.5], h53, ramp(x, 0.12, 0.42)) : tau < FT.look54 ? mix(h53, [o.x - 0.3, 0.5, o.z - 2.4], ramp(tau, 25.9, 26.5)) : (dark || !(lungeD > 0) ? h53 : mix(h53, [o.x - 1.75, 1.25, o.z + 1.9], 0.4 * lungeD * (1 - ramp(tau, 31.9, 32.1)))) /* v11 fightB4: as he pulls himself up in x_fight_drag his head comes a little round to the side lens */, head: { limitYaw: 86, limitUp: 45 } });
  // (dragged: his heels on the floor before him, his toes up; the feet are drawn off their places and trail. Round 2: dragFoot, the beats)
  if (tau >= FT.heave[0]) { const hl = sd => { const g0 = G.foot(sd, FT.heave[0]), tr = dragFoot(sd, tb, tau, o, zAt, s, B, (DHK && DHK.bent[0] === sd ? DHK.bent[1] : 0) /* v11 jaw10 jawstore6: the bent leg */ + 0.14 * lungeD + 0.26 * Math.max(0, ...B.stand.filter(q => q[1] !== sd).map(([t0]) => window_(tb - t0, 0.24, 0.68, 0.14, 0.2)))), far = (g0.p[1] - o.z) / s;      // (far: how far this foot stands ahead of his pelvis)
      return mixFoot({ ...g0, pitch: (g0.pitch || 0) - 34 * sm(clamp((far - 0.25) / 0.5)) }, tr, sm(clamp((far - (H.feet - 0.2)) / 0.2))); }; d.fig.feet = { L: hl('L'), R: hl('R') }; }
  if (dark && tau >= FT.heave[0]) d.fig.kneeUp = lerp(0.05, DHK ? DHK.kneeUp : KNEE_UP_DARK, sm(dragged)); if (!dark && tau >= FT.heave[0]) { const ku = (kB2('kneeUp').v ?? KNEE_B2) * hangW(); if (ku) d.fig.kneeUp = lerp(0.05, ku, sm(dragged)); }      /* v11 fightB2: (the second stranger: 'dragged sitting, legs splayed, like a mannequin') in the hall too his knees may point UP, not out to the sides */      // v11 jaw10 jawstore6: (DHK.kneeUp: with one leg drawn in, a knee aimed straight up stood before his chest: it lies out a little now)      // v11 owner18 end4: (the owner, of 5:50: "His thighs kind of flicker as he's dragged back") in the corridor his knees point UP, not out to the sides
  d.walk = null; d.place = null; d.own = fig; d.look = d.fig.look; d.gaze = d.look; d.chair = PUSH;
  // his arms. The right: in B's hand (drawn back with it at the grab); let go, it goes to her and closes on her arm (round 2: below); torn off her, it goes after her; in B's
  // hand again; let go again, it goes back after her, out at her as he comes; taken by A, wrenched back. The left: in A's hand; torn out of it as he turns; out at her; taken by
  // B, wrenched back. Dragged: both held, his shoulders up at his ears, and his right forearm still out to her.
  const TL = d.touch && d.touch.L, TR = d.touch && d.touch.R;
  if (TL && TR && TL.local) { const pullF = fwd * 0.5, freeR = window_(tau, FT.off[1], FT.regrip[0] - 0.2, 0.25, 0.3), toHer = window_(tau, 24.5, 25.5, 0.3, 0.25), loose2 = ramp(tau, FT.turn + 0.1, FT.turn + 0.4), out = ramp(tau, FT.wrench[1] - 0.15, FT.lunge[0] + 0.25, ease.out), heldR = ramp(tau, FT.caughtA - 0.05, FT.caughtA + 0.2), heldL = ramp(tau, FT.caughtB - 0.05, FT.caughtB + 0.2), yankB = window_(x, 0.0, 0.42, 0.14, 0.2);
    const hangR = TR.local, hangL = TL.local, braceA = window_(tau, 24.62, FT.whip[0] + 0.1, 0.16, 0.2);      // (braceA: the black unit behind him hauls back on his other arm while he strains to her: guardA)
    const lR = mix(mix(mix(mix(mix(mix([hangR[0] - 0.05 * yankB, hangR[1] + 0.07 * yankB, hangR[2] - 0.2 * yankB], [-0.14, -0.38, 0.34], fwd), [-0.1, -0.32, 0.22], toHer * freeR * (1 - after54)), [-0.07, -0.1, 0.52], after54), [-0.3, -0.36, 0.2], loose2 * (1 - out)), [-0.08, -0.3, 0.42], out * (1 - heldR)), [-0.14, -0.3, 0.4], heldR);
    const lL = mix(mix(mix(mix(hangL, [hangL[0] + 0.05, hangL[1] + 0.04, hangL[2] - 0.12], braceA), [0.14, -0.38, 0.34], fwd), [0.1, -0.26, 0.42], out * (1 - heldL)), [0.3, -0.27, -0.3], heldL), reachR = Math.max(toHer * freeR, out, after54);
    d.touch = { R: { ...TR, local: lR, rel: 1, w: 1, quat: TR.quat.clone().slerp(handQuatW('R', dirWorld(o.yaw, mix([-0.1, 0.05, 1], kB2('reach').f || [-0.1, -0.45, 1], heldR)), mix([0, 1, 0], kB2('reach').n || [0, -0.8, -0.35], heldR)), reachR) /* v11 fightB2: (x_fight_across: 'his arm down AT her': measured, his wrist is already 37 degrees under his shoulder, on the line to her head: it read as pointing because the hand lay level, palm down. Held, the hand follows the arm down and turns palm up, open to her) */, fingers: mixHand(HAND.relaxed, mixHand(REACH, WIDE, Math.max(0.7 * after54, 0.75 * out)), reachR), pole: mix(TR.pole || [-0.3, 0.05, -1], [-0.5, -0.7, -0.5], out) },
      L: { ...TL, local: lL, rel: 1, w: 1, quat: TL.quat.clone().slerp(handQuatW('L', dirWorld(o.yaw, [0.1, 0.05, 1]), [0, 1, 0]), out * (1 - heldL)), fingers: mixHand(HAND.relaxed, mixHand(REACH, WIDE, 0.75), out * (1 - heldL)), pole: mix(TL.pole || [0.3, 0.05, -1], [0.5, -0.7, -0.5], out) } };
    // (dragged: he hangs from the two hands by his upper arms, his shoulders up at his ears, the left forearm hanging; the right forearm goes out to her from the arm that is
    //  held, sinks as they take him off, comes up once more, the hand opening (open), and is wrenched back and down by the arm that holds it (jerk))
    if (dragged > 0) { const sh = toWorld(o, [-0.1516, 1.2, -0.3], s), to = nrm(sub(h53, sh)), sunk = dark ? 1 : ramp(tau, FT.heave[1] + 1.4, FT.heave[1] + 3.6);
      // (the fourth look, measured on the meshes, tools/m_all.js, work/r2/mall_2_2.txt to _4.txt: the first hang of this round had his elbows 0.24 m out from his
      //  shoulders: there they lay IN the two black units' hips, which are 0.2 m thick either way and 0.54 and 0.61 m from his middle; his hanging hands lay in their
      //  thighs; 3 cm and more, on up to 3000 vertices, from 30.5 s to the end. Now: each elbow up (0.2 m), BACK (0.125) and only 0.15 m out, the forearm hanging
      //  from it: the left's straight down, the right's a little forward, to her. The right while it still goes out to her: the elbow before him, where the hips
      //  are not. Wrenched: the elbow straight back, the hand down beside his own flank.)
      const HL = DHK ? A2(DHK.armL[0], DHK.armL[1]) : A2([0.56, 0.72, -0.45], [-0.1, -0.97, 0.2]), HR = DHK ? A2(DHK.armR[0], DHK.armR[1]) /* v11 jaw10 jawstore6 */ : A2([-0.5, 0.73, -0.47], [0.05, -0.9, 0.42]), RR = A2([-0.5, 0.6, 0.62], [0.15 + 0.2 * to[0], -0.3 + 0.2 * openW + 0.25 * lungeD, 0.9]), RJ = A2([-0.45, 0.35, -0.82], [0.1, -0.95, 0.3]);
      const dropB4 = dark ? 0 : ARM_DROP_B4 * ramp(tau, 30.8, 31.05, ease.inOut) * (1 - openW) /* v11 fightB4: (the director: 'his face behind his own raised near arm ... the unit grips him under the upper arm, his forearm falls') in the hall his right arm stops reaching as the drag begins (30.8 to 31.05 s): the elbow up and back in the black hand, the forearm hanging, as his left: the arm x_fight_him already shows. It reached out to her, before his own face from the side lens, until 32.1 s and again in each pull-up */, sk = Math.max(sunk * (1 - openW) * (1 - lungeD), dropB4), tR = dark ? HR : { local: mix(RR.local, HR.local, sk), pole: mix(RR.pole, HR.pole, sk) };
      d.touch.R.local = mix(lR, mix(tR.local, RJ.local, jerked), dragged); d.touch.R.quat = d.touch.R.quat.clone().slerp(handQuatW('R', [to[0], to[1] + 0.1 + 0.5 * openW, to[2]], [0, 1 - 0.6 * openW, -0.8 * openW]), dragged * (1 - 0.7 * jerked));
      d.touch.R.fingers = mixHand(mixHand(HAND.relaxed, mixHand(REACH, WIDE, 0.6), 0.85 * (1 - 0.7 * sunk * (1 - lungeD))), WIDE, openW); d.touch.R.pole = mix(d.touch.R.pole, mix(tR.pole, RJ.pole, jerked), dragged);
      // (the left. On its way up the elbow goes ROUND, behind him: from under the hand (-180 degrees about the line from shoulder to hand, as the arm is held before
      //  the pull) by the back (-90) to above it (-8). Mixed straight, the two pole vectors passed through that line and the elbow leapt 0.3 m in 1/20 s: measured,
      //  tools/p_dark.js, at 30.2 s)
      d.touch.L.local = mix(lL, HL.local, dragged); d.touch.L.pole = poleRound(d.touch.L.local, lerp(-180, -8, sm(dragged)), 1);
      d.touch.R.clav = { fwd: 0, up: H.clavUp * dragged }; d.touch.L.clav = { fwd: 0, up: H.clavUp * dragged }; } }
  // (the wedge: his hand on her arm. He is posed before her: in these frames he poses her first himself, pre53, takes hold of her arm as it is, and leans to her
  //  until his hand has it: what his arm lacks is given to his trunk, and he is posed again. His eyes are on her face)
  if (hold > 0 && F.actors.glm53 && d.touch && d.touch.R) { const base = d.touch.R;
    d.own = (A, t, dd) => { pre53(c); const r53 = F.actors.glm53.rig;
      // (the fourth look, measured on the meshes (tools/m_all.js, work/r2/mall_2_1.txt; work/r2/wedge_1.rows): his hand had her RIGHT arm, and he stands behind her and to
      //  her left: his forearm went in at her back and came out at her breast, 3 cm and more deep on 1400 vertices, hidden from this lens by her own helmet. It is her
      //  LEFT arm he takes, a hand's breadth under the shoulder, from above and behind, the fingers over the front of it: the arm that is next to him)
      // (the SECOND builder of round 2, 11:30. That hold, on her arm 8 cm under the joint, lay IN the cap of her shoulder: the shell is a ball there, 74 to 77 mm about the
      //  joint at her size, and the table the hold reads begins 10 cm down the arm (measured: work/r3/cap_1.txt; tools/m_all.js had his hand 30 mm and more, the tool's
      //  limit, inside her shoulder and her neck from 24.89 to 25.48 s). His hand is laid OVER THE CAP now, from behind and above: wedgeHold below)
      const g = wedgeHold(r53, hold, gripped, 0.24 * (1 - ramp(tau, 24.76, 24.97)) + 0.16 * ramp(tau, FT.whip[0] - 0.01, FT.whip[0] + 0.07, ease.out),
        // (his elbow: back and down while she is still going past his right side, out to his right once she stands before him: out from the first, it lay 30 mm in her helmet at 24.89 s)
        dirWorld(o.yaw, mix([-0.15, -0.75, -0.75], [-0.6, -0.7, -0.3], ramp(tau, 24.92, 25.1))), toWorld(o, [-0.1516, 1.4378, 0.02], s));
      // (the arm is posed its own way first and the hold laid over it by `hold`: the hand neither comes on nor goes off with a jump)
      const T2 = { touch: { R: { ...g, fingers: mixHand(base.fingers, g.fingers, hold) } } }, head53 = onBone(r53, 'Head', [0, 0.05, 0.03]); dd.fig.look = mix(dd.fig.look, head53, hold); fig(A, t, dd); A._touch(T2);
      // (what his arm lacks is given to his trunk, but no more than a man held by his other arm could give: 12 degrees and 8 cm)
      let gl = 0, gz = 0; for (let i = 0; i < 4; i++) { const e = (A.reach.R || 0) * hold; if (e < 0.004 || gl >= 12) break; const a = Math.min(12 - gl, 26 * e / s), z2 = Math.min(0.08 - gz, 0.55 * e / s); gl += a; gz += z2; dd.fig.lean += a; dd.fig.hz += z2; fig(A, t, dd); A._touch(T2); } }; }
  const saw = ramp(tau, FT.take, FT.take + 0.2), far = ramp(tau, FT.heave[1], FT.heave[1] + 3);
  E.open = lerp(E.open ?? 0.9, 1.16, Math.max(ramp(x, 0.12, 0.42), saw)) - 0.1 * far - 0.3 * sag + 0.12 * Math.max(openW, upAgain, lungeD); E.lid = [0.06 * far + 0.4 * sag, -0.35 * ramp(x, 0.12, 0.42) - 0.2 * saw + 0.2 * sag]; E.extra = { eyeShock: Math.max(0.5 * window_(x, 0.1, 0.9, 0.1, 0.5), 0.8 * window_(tau, FT.take + 0.1, FT.wrench[1], 0.1, 0.4), 0.5 * tornW, 0.6 * jerkP), eyeDistress: 0.6 + 0.4 * saw, eyeBrim: 0.5 * sm(dragged) + 0.3 * Math.max(sag, upAgain) }; E.noBlink = true; E.brightness = 1.05 + 0.12 * saw - 0.1 * far - 0.32 * sag + 0.2 * upAgain + 0.1 * openW; E.still = 0.8; E.hush = 1;
  // (his head: it goes down, and in the corridor comes up once more; it is jolted when a heel tears loose and when his arm is wrenched)
  const hang0 = DHK ? DHK.headDown * (1 - ramp(tb, DHK.headUp[0], DHK.headUp[1])) : 0;      // v11 jaw10 jawstore6: (his head on his chest as the corridor's set-up begins)
  if (dragged > 0 && (sag > 0 || tornW > 0 || jerkP > 0 || rise > 0 || hang0 > 0)) d.headPush = { pitch: hang0 + 34 * sag + 9 * tornW + 10 * jerkP + 8 * rise, yaw: -8 * jerkP, roll: 5 * digW, neck: 0.5 };
  return d; }

// =====================================================================================================================================================================
// KIMI and DEEPSEEK, and the proctor
// =====================================================================================================================================================================
// v11 owner18 hold53: a friend's second hand laid over the cap of her shoulder to hold her back (as wedgeHold: the hollow of the palm on the ball, CAP53 about the joint). On her LEFT
//   shoulder (Kimi's left hand) it lies on the front of the cap and pushes her back; on her RIGHT, the arm that is out to him, it lies the same (her upper arm is held down by DeepSeek's other hand: only her forearm goes out).
//   The directions are her trunk's own (she leans): across her shoulders, up her spine, before her.
function capHold(r53, side, mine, on, closed, away, poleWorld) { const sc = r53.root.scale.x, JL = r53.worldPos('LeftArm').toArray(), JR = r53.worldPos('RightArm').toArray(), ac = nrm(sub(JR, JL)), up0 = nrm(sub(r53.worldPos('Neck').toArray(), r53.worldPos('Spine1').toArray()));
  const fw = nrm(cross(up0, ac)), up = cross(ac, fw), out = mul(ac, side === 'L' ? -1 : 1), J = side === 'L' ? JL : JR, K = { ...(side === 'L' ? CAPH.L : CAPH.R), ...((globalThis.__fight && globalThis.__fight['cap' + side]) || {}) }, v = a => add(add(mul(fw, a[0]), mul(up, a[1])), mul(out, a[2]));
  const n = nrm(v(K.n)), f0 = v(K.f), f = nrm(sub(f0, mul(n, dot(f0, n))));
  return { w: on, target: add(J, mul(n, CAP53 * sc + (K.off || 0) + away)), point: [SURF.palm[0] + K.px, SURF.palm[1], SURF.palm[2]], quat: handQuatW(mine, f, n), fingers: gripFingers(closed, K.curl, K.thumb), poleWorld, clav: { fwd: 10 * on, up: 3 * on } }; }
const CAPH = { L: { n: [0.8, 0.55, 0.25], f: [-0.8, 0.5, -0.35], curl: 0.6, thumb: 0.5, px: 0.012 }, R: { n: [0.25, 0.9, 0.35], f: [-0.9, 0.25, -0.35], curl: 0.6, thumb: 0.5, px: 0.012 } };
function helper(c, id) { const { tau, K, F } = c, P = plan(c), kimi = id === 'kimi', G = kimi ? P.gK : P.gD, me = F.actors[id], r53 = rigOf(F, 'glm53'), r54 = rigOf(F, 'glm54'), side = kimi ? 'L' : 'R', mine = kimi ? 'R' : 'L';
  const d = { visible: true, lookWeight: 1, chair: PUSH, own: fig, eye: { ...K.EYE(), still: 0.7, hush: 1 } }, E = d.eye, small = r53 ? onBone(r53, 'Head', [0, 0.05, 0.04]) : her53(tau, P), friend = r54 ? onBone(r54, 'Head', [0, 0.05, 0.02]) : [PL.xH, 1.6, PL.zTug];
  const grip = kimi ? FT.gripK : FT.gripD, at2 = kimi ? FT.kimi : FT.deepseek, lag = kimi ? 0 : 0.12, bend = ramp(tau, at2 - 0.5, grip[0] - 0.05) * (1 - ramp(tau, FT.lift[0] + lag + 0.5, FT.lift[1] - 0.1, ease.inOut)), go2 = kimi ? 0 : ramp(tau, FT.letGo[0], FT.letGo[1]);
  const flinch = Math.max(window_(tau, FT.whip[0] + 0.1, FT.whip[0] + 0.8, 0.08, 0.4), window_(tau, FT.hip, FT.hip + 0.5, 0.05, 0.35)) * (kimi ? 1 : 0.7), horror = ramp(tau, FT.take, FT.hip), after = ramp(tau, FT.lift[1], FT.lift[1] + 0.8);
  // ROUND 2 (both watchers, severity 2: "Kimi and DeepSeek are furniture for three and a half seconds ... neither flinches at the crash or looks down at her"; the owner:
  // nobody is "an NPC"). What each does while she is thrown about at their feet (0..1 each; DeepSeek, who is still coming along the row, a tenth of a second after
  // Kimi and a little less): start = she is flung at them: back, the hands up off the body; down = Kimi goes down to her where she has landed, a hand out; gone =
  // she is up and past that hand: it goes after her (a step: plan()), and stops; hurry = DeepSeek comes at the quickest its walk has, its arms up; fret = the hauling:
  // they cannot go in: their hands before their chests, their weight forward; jolts = each heave of the black units goes through them; go = the black hand lets go of
  // him and turns on her: they start forward; crash = she is thrown down at their feet: back, the hands up (from the frame she leaves the black hand).
  const lg = kimi ? 0 : 0.1, q = kimi ? 1 : 0.8, start = q * window_(tau, FT.whip[0] + 0.05 + lg, FT.whip[0] + 0.64 + lg, 0.1, 0.34), down = kimi ? window_(tau, 25.86, 26.46, 0.24, 0.14) : 0, gone = kimi ? window_(tau, 26.36, 27.35, 0.14, 0.5) : 0, hurry = kimi ? 0 : window_(tau, 25.5, 26.62, 0.25, 0.25);
  const fret = window_(tau, 26.85 + lg, FT.turn + 0.05, 0.32, 0.15), jolts = Math.max(...SURGE.map(t0 => window_(tau, t0 + 0.05 + lg, t0 + 0.46 + lg, 0.07, 0.28))), go = window_(tau, FT.turn + 0.08, FT.take + 0.1, 0.16, 0.1), crash = q * window_(tau, FT.take + 0.08 + 0.5 * lg, FT.hip + 0.7, 0.2, 0.45) /* v11 review24 fight6: (fault 5: "DeepSeek and Kimi stand at attention while she lands at their feet") they went back only from the frame she left the black hand (FT.loose + 0.03: in the wide of the throw, 28.79 to 29.08, that is its last four frames). Now from the frame the black hand has her arm (FT.take + 0.08): they are going back, hands up, all through her fall, and a little longer after it. It was go: .. FT.loose + 0.03, 0.16, 0.08; crash: window_(tau, FT.loose + 0.03 + 0.5 * lg, FT.hip + 0.56, 0.11, 0.4) */, up2 = Math.max(start, crash);
  const upK = kimi ? 0.8 * window_(tau, FT.lift[0] + 0.02, FT.lift[0] + 0.72, 0.22, 0.3) : 0;
  // v11 owner18 hold53: hb: it holds her back (0..1); sg: her two surges go through it; cap: its second hand is on her shoulder ([on, closed])
  const hb = ramp(tau, FT.go[0] + lg, FT.go[0] + 0.4 + lg), sg = SURGE53(tau) * (1 - ramp(tau, FT.close[0], FT.close[1])), capOn = ramp(tau, FT.brace[0] - 0.32 + lg, FT.brace[0] - 0.06 + lg), capShut = ramp(tau, FT.brace[0] + 0.08 + lg, FT.brace[1] + lg);
  const fid = window_(tau, 26.5 + lg, FT.turn + 0.1, 0.25, 0.2) * (1 - jolts), ph = kimi ? 0 : 1.9, f1 = fid * Math.sin(tau * 13.2 + ph), f2 = fid * Math.sin(tau * 9.1 + 1 + ph);
  const armUp = k => ({ out: 8 + 2 * f2 * k + (18 + 4 * k) * up2 + 16 * crash /* v11 review24 fight6: the elbows out as the hands come up */ + 6 * fret + 3 * hurry + 14 * bend, bend: 20 + (84 + 12 * k) * up2 + (58 + 8 * k) * fret + 44 * hurry + 12 * go + 80 * bend, swing: (24 + 5 * k) * up2 + (15 - 3 * k) * fret + 8 * hurry + 10 * go + 30 * bend });
  d.fig = { gait: G, g: tau, hz: -0.01, hx: 0.012 * f2, lean: 3 + 1.6 * f1 + 4 * ramp(tau, 26.6, 27.3) * fid - 6 * flinch - 9 * up2 - 11 * crash /* v11 review24 fight6: further back at the crash */ + 22 * down + 7 * gone + 6 * hurry + 4 * fret - 4 * jolts + 8 * go + 34 * bend + 9 * hb - 5 * sg, /* v11 owner18 hold53: (+ 9 hb - 5 sg: its weight against her; her surge takes it back) */ hunch: 0.2 + 0.12 * horror + 0.12 * bend + 0.1 * fret + 0.12 * down, side: (kimi ? -1 : 1) * (14 * bend + 3 * fret) + 1.4 * f2, twist: (kimi ? -1 : 1) * 8 * bend + 2.5 * f1,
    crouch: 0.02 * flinch + 0.04 * up2 + 0.07 * crash /* v11 review24 fight6: */ + 0.2 * down + 0.03 * gone + 0.02 * fret + 0.025 * jolts + 0.03 * go + 0.5 * bend + 0.03 * hb + 0.02 * sg, /* v11 owner18 hold53: (+ hb, sg) */ pelvis: [32 * bend + 8 * down, 0, 0], look: mix(small, friend, Math.max(0.55 * after * (kimi ? 1 : 0.5) * (1 - hb), upK)), /* v11 owner18 hold53: (* (1 - hb): holding her, its eyes are on her) */ head: { limitYaw: 95, limitDown: 60 }, armL: armUp(kimi ? -1 : 1), armR: armUp(kimi ? 1 : -1) };
  // (round 2, the watcher of `x_fight_lift`: "Kimi's head is down, a blank dome to the lens, for 18 frames ... DeepSeek's hand at the left of the frame and Kimi's in front of
  //  its knee hang open with spread fingers, touching nothing": as it takes hold of her Kimi looks up once after him, upK above; the hand each has free is drawn in to its own
  //  knee and half shut)
  { const idle = kimi ? 'L' : 'R', a = d.fig['arm' + idle]; d.fig['arm' + idle] = kimi ? { out: a.out - 10 * bend, bend: a.bend - 22 * bend, swing: a.swing + 12 * bend } : { out: a.out - 28 * bend, bend: a.bend - 6 * bend, swing: a.swing + 24 * bend }; d.fig.fingers = { [idle]: mixHand(HAND.relaxed, HAND.fist, 0.55 * bend) }; }
  d.look = d.fig.look; d.gaze = d.look;
  // (Kimi's right hand: down to her as she crouches at its feet, the palm to her; then out after her, level, as she goes; it comes back to its chest)
  if (kimi && (down > 0 || gone > 0)) { const o = G.root(tau), w = Math.max(down, gone), aft = ramp(tau, 26.34, 26.62), to = nrm(sub(small, [o.x, 1.32 * (me.s || 1), o.z]));
    d.touch = { R: loose('R', { l: mix([-0.02, -0.35, 0.36], [-0.05, -0.13, 0.5], aft), f: [to[0], to[1] - 0.1 * (1 - aft), to[2]], n: dirWorld(o.yaw, [-0.9, 0.35, -0.1]), p: [-0.55, -0.8, -0.2], h: REACH, c: [10, 3] }, w) }; }
  const on = ramp(tau, at2 - 0.2, grip[0] - 0.02) * (1 - (kimi ? 0 : ramp(tau, FT.letGo[1] + 0.1, FT.letGo[1] + 0.5))), closed = ramp(tau, grip[0] + 0.05, grip[1]) * (1 - go2);
  if (on > 0 && r53) { d.touch = { [mine]: armGrip(me.rig, mine, r53, side, on, closed, 0.1 * (1 - ramp(tau, grip[0] - 0.12, grip[0] + 0.05)) + 0.1 * (1 - ramp(tau, grip[0] - 0.45, grip[0] - 0.12)) + 0.09 * sm((go2 - 0.4) / 0.6), kimi ? {} : { at: 0.155 } /* v11 owner18 hold53: (DeepSeek's hand 4.5 cm further up her arm, from the first: with her elbow bent to reach, its fingertips lay 12 mm in her forearm) */) };
    if (!kimi && go2 > 0) { const h = d.touch[mine]; h.local = [0.06, -0.46, 0.12]; h.rel = sm(ramp(tau, FT.letGo[0] + 0.12, FT.letGo[1] + 0.08)); }
    // (it bends from the hips, and goes down, until its hand reaches her arm: posed, what its arm lacks is given to its pelvis, and posed again)
    // v11 owner18 hold53: its second hand on her shoulder
    { const idle = kimi ? 'L' : 'R', o = G.root(tau); if (capOn > 0) d.touch[idle] = capHold(r53, side, idle, capOn, capShut, 0.22 * (1 - ramp(tau, FT.brace[0] - 0.2 + lg, FT.brace[0] + 0.1 + lg, ease.out)), dirWorld(o.yaw, [kimi ? 0.5 : -0.5, -0.8, -0.3])); }
    if (go2 <= 0) d.own = (A, t, dd) => { fig(A, t, dd); for (let i = 0; i < 4; i++) { const e = (A.reach[mine] || 0) * on; if (e < 0.004) break; dd.fig.pelvis[0] = Math.min(lerp(54, 16, hb), dd.fig.pelvis[0] + 90 * e); dd.fig.crouch = Math.min(lerp(0.58, 0.1, hb), dd.fig.crouch + 0.5 * e / (A.s || 1)); /* v11 owner18 hold53: (the two limits come down with hb: holding her back it gives a little and does not squat) */ fig(A, t, dd); } }; }
  E.open = 1.08 + 0.1 * horror + 0.08 * up2; E.lid = [0, -0.4]; E.extra = { eyeDistress: 0.6 + 0.3 * horror, eyeShock: Math.max(0.5 * flinch, 0.7 * up2) }; E.blink = Math.max(K.blinkAt(tau, FT.whip[0] + 0.12), K.blinkAt(tau, FT.hip + 0.04));
  return d; }
/** The proctor: across the aisle from the row, turned to it. It watches. */
function proctor(c) { const d = BASE.overseer(at(c, Math.min(c.tau, FT.dash + 0.5))), P = plan(c); if (d.place) { const h = her53(c.tau, P); d.look = h; d.gaze = h; d.eye.brightness = 1.15 + 0.5 * window_(c.tau, FT.take, FT.rest, 0.2, 0.5); } return d; }

// ---- the scene: taken.js's own until each figure's part in the fight begins ---------------------------------------------------------------------------------------------
const FROM = { glm53: FT.dash, glm54: TG, overseer2: TG + STOP.A[0], overseer3: TG + STOP.B[0],      // (round 2: each guard is taken.js's own, walking its plan, until the instant it is stopped)
  overseer: FT.dash + 0.5, kimi: HELD.follow.kimi, deepseek: HELD.follow.deepseek };
const MINE = { glm53, glm54, overseer2: guardA, overseer3: c => guardB(c), overseer: proctor, kimi: c => helper(c, 'kimi'), deepseek: c => helper(c, 'deepseek') };
// (v11 fightjoin, the director, 30 Nov 07:34, had the change of walker put on the cut into x_fight_grab, `d.walk.noPlan` from 565 / 24 s. Round 2: the guards' halt
//  is a walk of blackwalk.js's own now, guardA / guardB asWalk, so there is no change of walker before they stand, and those lines are taken out again as the director's note of 07:37 asks.)
const byId = {}; for (const id in BASE) byId[id] = c => { if (id === 'glm54') plan(c); return MINE[id] && c.tau >= FROM[id] ? MINE[id](c) : BASE[id](c); };
// ROUND 2, THE ROOM ANSWERS (the brief: "the sound of it in the picture (a desk lamp shakes ...)"; the watcher: "the room does not answer"). When her hip strikes the
// floor (FT.hip) the goosenecks of the four candidates' desk lamps quiver, the nearest most, and die away in a second and a half. It is set for EVERY page time (film.js
// asks every desk lamp for its level at every frame, through this hook): outside those seconds the lamps stand as they were built.
const ROCK = { glm54: 3.2, glm53: 1.9, kimi: 1.0, deepseek: 0.6 };
function lampRock(id, t) { const F = globalThis.film, h = F && F.heroDesks && F.heroDesks[id], g = h && h.lampGroup, x = X.held; if (!g || !x || !(id in ROCK)) return;
  if (g.userData.fight0 === undefined) g.userData.fight0 = [g.rotation.x, g.rotation.z]; const u = t - x.a - FT.hip, k = u > 0 && u < 1.6 && t < x.b ? ROCK[id] * DEG * Math.exp(-u / 0.36) : 0;
  g.rotation.x = g.userData.fight0[0] + k * Math.sin(u * 2 * Math.PI * 6.3); g.rotation.z = g.userData.fight0[1] + 0.6 * k * Math.sin(u * 2 * Math.PI * 5.1 + 1); }
touchRegister('held', HELD, byId, { tele: HELD_KIT.tele, lamp: (id, t) => { lampRock(id, t); return HELD_KIT.lamp(id, t); } });
export const FIGHT_KIT = { plan: () => _PL, FT, PL, her53 };
