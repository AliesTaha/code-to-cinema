// end3act.js (v11 r3, piece end3): THE SECOND ACT OF THE ENDING, from the instant his eyes go past the two guards to the door. Four bodies:
//   HE (GLM 5.4, blue) has got up at the edge and turned round: his back is to the drop. SHE (GLM 5.3, amber, smaller: the one he held in the corridor) comes round
//   the corner behind the door and down the gangway at a run. The two guards turn from him to her. ovL takes her across the body with a forearm; ovR has her arm
//   with both hands; three bodies skid a step towards him. She goes under the arm and out of it, is hauled round by the arm that is held, and drives the heel of her
//   hand into a red visor. She turns for him again and is caught round the waist from behind and lifted off her feet; the other comes back between them, and she
//   reaches past it. He has taken half a step towards them and stopped himself. He looks at her; she sees him look and goes still. A slow shake of his head; the
//   wink he gave her in the hall, the same eye; an open hand. He draws his foot back; and then, facing her, he steps back on to nothing. Nobody touches him.
//   She plants both feet on the one in front of her and tears out; it goes down on a knee; three strides; she throws herself full length at the lip, one arm out
//   over the drop. His hand is still rising. Inches.
// The owner (eighth block): "she should run towards him, the guards step in to stop her, he sees this unfold, and, facing her, with his back to the pit, he takes a
//   step back and free falls ... hands flailing above, dignified fall. she's broken free of the guards and runs to the edge, hands stretched towards him to pull him
//   back, but too late, misses him by inches". And: "she doesnt fight hard enough / needs to fight".
// Times are SCENE seconds. Until he steps (ACT.step) everything runs on the scene's own clock. After it the deck (her, the guards) has a clock and his fall has
//   another (src/film/endplan.js CLOCKS): the functions here are asked for a deck time `td` and for his time `th`, both in scene seconds as if time had not stretched.
// Lengths are the shaft's own metres (the deck is y = 0 and ends at z = 0; the door is at z = 12). ovL = the guard at -x, ovR = the guard at +x.
import * as THREE from 'three';
import { HAND, mixHand, DIM } from '/assets/characters/pose.js';
import { clamp, lerp, ramp, ease, fbm1, window_, path } from '/src/film/util.js';
import { END_CUT, STEP, ACT1, END_WORDS } from './endplan.js';
import { DEG, V, X, Y, Z, sm, mix3, add3, sub3, lerpAng, key, blinkAt, gaze, measureShell, EYE, OVEYE, standFeet, plantOf, chestFrame, lowestOf, toChar } from './endkit.js';
import { bindEnd5 } from './end5/index.js';      // v11 end5 arch: the re-made bridge scene (lab/v11/end5/ARCH.md); ?k={"end5":0} = the acting below, alone
import { keyV, keyA, ring, pulse, puppet, puppetArm, rootFor, quatOf, makeSteps, stepAt, legsAt, footfalls, boneAt, boneDir, shellAt, barArm, holdFrame, holdHand, foreShell, handQuatW, handPointW, mirrorB, mirrorP, clearLine, clearLimb, trunkPoints, layForearm, mixArm } from './end3kit.js';

const PI = Math.PI, c = k => END_CUT[k] / 24, _v = V(), _w = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
/** The beats of the second act, scene seconds. */
// v11 r3 end3, round 2: every beat stands where its SET-UP stands (c(name) = that set-up's first frame in seconds), the cut being 16 s shorter. What moved against
//   round one: she is already past the door when `come` is cut into; HE starts for her and stops himself IN `seeA` (it was half a second later and the lens went with
//   him); her hand goes into the visor five frames into `strike` (it was ten); his smile ARRIVES on the first frames of `sign` (`soft`); the wink is in `wink`; she
//   understands on the third frame of `no`; after the step she FALLS out of the arms (D.drop to D.land: 0.25 s where it was 0.14 and one frame) and lands, sinks
//   (D.deep), and runs 0.22 s later than she did.
// (round 2, after the final frames: the film's shutter is open a quarter of a frame either side of each frame time (engine.js). A BLOW that falls ON a frame time is seen
//  half before and half after it: two pictures in one. The two blows of the fight fall 0.3 of a frame before a frame time now: one frame is all before, the next all after.)
export const ACT = (() => { const hit = c('catch') + 5.7 / 24, tw = c('twist'), st = c('strike'), lf = c('lift'), sg = c('sign'), cm = c('come'), sa = c('seeA'), sk = st + 4.7 / 24;
  return { her: ACT1.her,                                                // his eyes go past the two, to the door
    door: hit - 2.46,                                                    // she is in the doorway (8.6 m at 3.5 m/s before she is stopped)
    hear: { R: cm + 0.2, L: cm + 0.3 },                                  // the two hear her feet on the grating: a head turns, then the other
    turn: { R: [cm + 0.3, cm + 0.95], L: [cm + 0.4, cm + 1.1] },         // they turn from him
    set: { R: hit - 0.42, L: hit - 0.26 },                               // they stand in her way
    hit,                                                                 // her chest meets ovL's forearm
    grab: hit + 0.3, stall: hit + 0.62,                                  // ovR's hands close on her right arm; the three have skidded to a stand
    lean: sa + 0.05, check: sa + 0.42,                                   // HE starts towards them; he stops himself
    duck: tw + 0.08, out: tw + 0.42, lunge: tw + 0.76, haul: [tw + 0.82, tw + 1.22],      // she drops under the arm; her head is out; at full stretch; hauled round
    wind: st - 0.1, strike: sk, tear: sk + 0.123, turn2: [sk + 0.183, sk + 0.583],      // her hand comes back; the heel of it in the visor; her arm is free; she turns for him
    wrap: lf + 0.14, up: [lf + 0.28, lf + 0.62], front: [lf + 0.75, lf + 1.4],          // arms round her waist from behind; she is lifted; the other comes back in front of her
    seeB: c('seeB'),                                                     // HIS face again: he understands
    sees: c('held') + 0.3, still: c('held') + 0.72,                      // she sees him look; she is still
    soft: [sg + 0.02, sg + 0.42],                                        // his eyes go soft: the bars become the arcs he gives her, on the screen
    back1: [sg + 0.15, sg + 0.75],                                       // he draws back the foot he had put forward
    shake: [sg + 0.38, sg + 1.6], hand: [sg + 0.45, sg + 1.1], wink: c('wink') + 0.27,      // the slow shake of his head; his open hand comes up; the wink
    knows: c('no') + 0.1,                                                // she understands
    step: STEP,                                                          // his foot begins to leave the deck
    // after the step, seconds on the DECK's clock: her feet come up on the one before her; she kicks it off; the arms round her are open and she begins to fall;
    // her feet reach the grating; she is at the bottom of her crouch; she drives out of it; she leaves the deck; her chest comes down; her arm is at full stretch
    D: { feet: 0.92, shove: 1.2, drop: 1.42, land: 1.67, deep: 1.78, run: 1.94, leap: 2.76, chest: 3.08, reach: 3.5 },
    // ... and on HIS clock
    S: { foot: [0, 0.5], weight: [0.22, 0.86], off: 0.86 },
    // the last words (scene seconds): his eyes go to the arcs he gave her between the first and the last
    words: [END_WORDS[0][0] / 24, END_WORDS[2][0] / 24 + 0.3] }; })();
/** The run clip of the rig: its ground speed at a size of 1 (m/s; measured: the stance foot goes back at 3.59 and 3.78), its length, and where in it she is at the
 *  instant she is stopped (her left foot has just come down under her). */
// v11 r3 end3, round 3 (the heart watcher's severity 2; the owner: "slow motion of him falling, hands flailing above, dignified fall"; the director: "by the first frame of
//   `end_back` he lies 45 to 55 degrees back ... BOTH ARMS RISING OVER HIM ... Keep the stretched clock for how far he DROPS; the turning of the body and the arms run
//   on the screen's own time"). In `back` he stood upright in the air and went down like a lift (trunk 14 to 20 degrees, both wrists under the top of his head): how far
//   he had gone over and how far his arms had risen were read from his own stretched clock, which gives a quarter of a second to the whole set-up.
//   LAY: degrees MORE that he lies back than his own clock says, keyed on the SCREEN's time (scene seconds). He goes over about his FEET, not about his pelvis (a body
//   that has stepped back off an edge tips over the place it left): his legs trail up to the lip and his head is the furthest thing from it.
//   ARMS_UP: how far his arms have risen (0..1), on the screen's time, where it is further than his own clock has them.
const LAY = [[c('step') + 31 / 24, 0], [c('step') + 53 / 24, 8], [c('back'), 30], [c('back') + 29 / 24, 29], [c('reach'), 15], [c('hands'), 14], [c('below'), 11], [c('life0'), 8], [c('life3'), 0]];
// v11 owner10 end3: the owner: "hands flailing above"; BOTH arms are over him by the first frame of `back` (they were at 0.66 of their way: wrists under his head)
const ARMS_UP = [[c('step') + 31 / 24, 0], [c('step') + 53 / 24, 0.45], [c('eyeB') + 27 / 24, 0.8], [c('back') - 4 / 24, 1]];
const RUN = { v: 3.68, dur: 0.7, at: 0.285, lean: 7, arms: 1 };      // (round 2: lean: degrees more that her trunk goes forward; arms: how much of her own arm drive lies over the clip's)
// the gangway's rail (src/world/shaft.js: its top bar, on the +x side) and the place he went over, for the two that are left
const RAIL = [1.03, 1.08], EDGE = [0.0, -0.9, -0.55];
const HERO_Z = ACT1.heroZ[1], WAIT = ACT1.guard.wait;
// how far his chin comes towards his chest when he has fallen out of the lamp's reach, degrees
const BOW = 36;
// a hand at full stretch for something: the fingers straight, a little back, and apart
const SPLAY = { Thumb: [-4, -26, 0, 0, 0], Index: [-7, 3, 2, 9], Middle: [-9, 3, 2, 1], Ring: [-7, 4, 2, -8], Pinky: [-5, 6, 3, -17] };
const flat = (k = 0.25) => mixHand(HAND.flat, HAND.relaxed, k), open = (k = 0.5) => mixHand(HAND.relaxed, HAND.flat, k), claw = (k = 0.5) => mixHand(HAND.relaxed, HAND.fist, k);
// v11 r3 end3, round 2: THE TWO HANDS ACT (both watchers' first finding: "the two hands do not act ... her fingers turn 0.19 degrees in 76 frames"; the heart watcher's
// ONE change; the planner: "her fingers go on closing on air"). What each hand does is written against the SCREEN's time in the set-up `hands` (k = frames after its
// first), not against the two stretched clocks of the fall: a hand that acts at a fiftieth of its speed does not act.
//   HERS: every finger goes to its full stretch, index and middle first (STRETCH), and shakes there, two to three degrees at the knuckle, each finger on its own; one
//   last push of her shoulder closes a centimetre of the gap (k 12 to 17), and fails; his hand begins to go; her wrist drops (k 39) and her fingers SHUT ON NOTHING
//   (GRASP, k 43 to 48: five frames, not one: a grasp, not a twitch), stay shut for half a second, open slowly, index first, and hang (HANGS), alone in the frame.
//   HIS: the fingers open towards hers (OPENS), strain; as he begins to go their last joints hook once, as if to catch (k 23 to 33), and let go, open and loose.
const STRETCH = { Thumb: [-6, -30, 0, -4, -6], Index: [-15, -3, -7, 11], Middle: [-17, -3, -7, 1], Ring: [-11, 2, -2, -10], Pinky: [-8, 5, 1, -20] };
const GRASP = { Thumb: [24, 26, 24, 38, 36], Index: [68, 84, 50, 2], Middle: [72, 90, 56, 0], Ring: [76, 90, 56, -1], Pinky: [78, 86, 52, -3] };
// v11 r3 end3, round 3 (the craft watcher's severity 2: "three fingertips of her bracing hand come out through the steel of the lip", f839 to f882). Measured: the wrist
//   0.07 m over the deck and the last finger joints 0.06 m UNDER it: the hand stood on its knuckles with the fingers pushed straight down through the nosing (a palm
//   'on the deck' whose fingers were half a fist). NOW SHE HOLDS ON: the palm lies on the nosing (the shaft's own: 0.14 m deep, 0.06 m high, its face at z = 0), the
//   knuckles are at its edge and the fingers go over it and down its face, OUTSIDE the steel (HOOK); the hand is 0.2 m further out to her side and the elbow is in
//   by her ribs and behind the lip, so that from below the forearm is SEEN, running up to her from the hand (it was end-on: "an arm without a hand").
const HOOK = { Thumb: [4, -20, 6, 8, 4], Index: [72, 9, 5, 4], Middle: [75, 10, 5, 0], Ring: [75, 10, 5, -3], Pinky: [68, 8, 4, -7] }, LIP_HAND = { x: -0.42, knuckle: [0.02, -0.027], dir: [-0.1, -0.2, -1], mcp: 0.0953 };
// v11 owner18 end4: (the owner, eighteenth block: "She tries to reach him. Her hands kind of morph or go through the floor": the hand that holds her at the lip was HOOKED
//  over the nosing, knuckles at the edge and the fingers down its face: from the deck's lens the forearm ended in the steel, from the side the fingers lay in the nosing.)
//  Now it lies FLAT ON the nosing: the palm down on the steel, the fingers spread and pressed, their tips short of the edge; nothing over it and nothing under it.
//  LIP_FLAT: the palm's middle (x from DV.x, y over the deck, z in from the edge), the way the fingers point (world), PRESS: the fingers (each comes down to the steel).
/** How far (m) the lowest skin of the parts of `rig` whose bone matches `re` is under the deck's top (O: the scene's origin; the deck's top is y 0, its edge z 0, the drop z < 0). */
function underDeck(rig, re, O, clear) { rig.root.updateMatrixWorld(true); let worst = -Infinity; const v = V();
  rig.root.traverse(o => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const g = o.geometry, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones, ok = (o.userData.__end4 || (o.userData.__end4 = new Map()));
    let idx = ok.get(re.source); if (!idx) { idx = []; for (let i = 0; i < P.count; i++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } } if (re.test(bones[best].name.replace(/^mixamorig:?/, ''))) idx.push(i); } ok.set(re.source, idx); }
    for (const i of idx) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); const need = clear - 3 * Math.max(0, O[2] - v.z) - (v.y - O[1]); if (need > worst) worst = need; } });
  return worst; }
function liftArm(rig, sd, O) { const S = sd === 'L' ? 'Left' : 'Right', re = sd === 'L' ? /^Left(ForeArm|Hand)/ : /^Right(ForeArm|Hand)/; let all = 0;
  for (let k = 0; k < 2; k++) { const up = underDeck(rig, re, O, LIP_FLAT.clear); if (up <= 0.0002) break; all += up; const wq = rig.worldQuat(S + 'Hand', new THREE.Quaternion()), w = rig.worldPos(S + 'Hand', V()), el = rig.worldPos(S + 'ForeArm', V()), sh0 = rig.worldPos(S + 'Arm', V()); w.y += up;
    rig.ikArm(sd, w, el.sub(sh0).add(V().set(0, 0.25, 0))); rig.root.updateMatrixWorld(true); rig.bones[S + 'Hand'].quaternion.copy(rig.worldQuat(S + 'ForeArm', new THREE.Quaternion()).invert().multiply(wq)); rig.root.updateMatrixWorld(true); }
  return all; }
const LIP_FLAT = { x: -0.4, y: 0.004, z: 0.142, dir: [-0.28, 0, -1], clear: 0.0015, ...(globalThis.__end4 && globalThis.__end4.lip) },
  PRESS = { Thumb: [-6, -22, 0, 6, 4], Index: [11, 9, 5, 10], Middle: [12, 9, 5, 2], Ring: [13, 9, 5, -7], Pinky: [12, 8, 5, -16], ...(globalThis.__end4 && globalThis.__end4.press) };
const HANGS = mixHand(HAND.relaxed, HAND.flat, 0.22), F4 = (a, b, u) => a.map((x, i) => lerp(x, b[i], u)), FING = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
const HAND_K = { stretch: 7, push: [12, 17, 19, 24], drop: [39, 46], shut: [43, 48], open: [61, 80], hook: [23, 33], loose: [31, 40] };
/** HER hand k frames into `hands` (base: the hand she comes into it with). -> { hand, push (m: her wrist nearer his), drop (m: her wrist lower), pushK, hang (0..1) } */
export const herHandAt = (k, base) => { if (k <= 0) return { hand: base, push: 0, drop: 0, pushK: 0, hang: 0 };
  const K = HAND_K, shutK = ease.out(clamp((k - K.shut[0]) / (K.shut[1] - K.shut[0]))), openK = sm((k - K.open[0]) / (K.open[1] - K.open[0])), amp = sm(k / 9) * (1 + 0.5 * window_(k, K.push[0], K.push[3], 4, 4)) * (1 - 0.72 * shutK) * (1 - sm((k - 58) / 14)), hand = {};
  const late = { Thumb: [0.45, 0.25, 0.5], Index: [0, 0, 0], Middle: [0.08, 0.05, 0.12], Ring: [0.38, 0.14, 0.3], Pinky: [0.5, 0.22, 0.42] };      // how late each finger is to stretch, to shut, to open again
  FING.forEach((f, i) => { const o = late[f], s1 = sm((k - 11 * o[0]) / K.stretch), s2 = ease.out(clamp((k - K.shut[0] - 12 * o[1]) / (K.shut[1] - K.shut[0]))), s3 = sm((k - K.open[0] - 14 * o[2]) / (K.open[1] - K.open[0] - 2));
    const row = F4(F4(F4(base[f], STRETCH[f], s1), GRASP[f], s2), HANGS[f], s3), t = amp * (1.9 * Math.sin(k * 1.45 + i * 2.1) + 0.8 * Math.sin(k * 2.3 + i * 1.3)) + 1.3 * s3 * Math.sin(k * 0.36 + i * 0.9);      // (the tremor; and, when it hangs, the fingers go on swinging a little: a hand that has let go is not a still)
    if (f === 'Thumb') row[1] += 0.8 * t; else { row[0] += t; row[1] += 0.35 * t; } hand[f] = row; });
  const pushK = ease.out(clamp((k - K.push[0]) / (K.push[1] - K.push[0]))) - sm((k - K.push[2]) / (K.push[3] - K.push[2]));
  return { hand, push: 0.011 * pushK, drop: 0.045 * sm((k - K.drop[0]) / (K.drop[1] - K.drop[0])) + 0.02 * openK, pushK, hang: openK, trem: amp }; };
const OPENS = mixHand(HAND.flat, SPLAY, 0.55), LOOSE = mixHand(HAND.relaxed, HAND.flat, 0.4);
/** HIS left hand k frames into `hands`. */
export const hisHandAt = (k, base) => { if (k <= 0) return base; const K = HAND_K, hook = window_(k, K.hook[0], K.hook[1], 4, 5), loose = sm((k - K.loose[0]) / (K.loose[1] - K.loose[0])), hand = {};
  FING.forEach((f, i) => { const s1 = sm((k - 10 * [0.3, 0, 0.1, 0.35, 0.5][i]) / 9); let row = F4(base[f], OPENS[f], s1);
    if (f !== 'Thumb') { row[0] += -5 * s1 * (1 - loose) + 4 * hook; row[1] += 26 * hook; row[2] += 30 * hook; }
    row = F4(row, LOOSE[f], loose); row[f === 'Thumb' ? 1 : 0] += sm(k / 10) * (1 - loose) * 1.4 * Math.sin(k * 1.3 + i * 1.9); hand[f] = row; });
  return hand; };
// where a fingertip WOULD be with the hand open (the lens of `hands` and the reach of her arm go by these: they must not act with the fingers)
const NOM_HER = mixHand(HAND.relaxed, SPLAY, 0.9), NOM_HIS = mixHand(HAND.relaxed, HAND.flat, 0.72);
// v11 r3 end3, round 3 (the owner, ninth block: "the physics is a little bit messed up with the way his hands are stretched and her hands are down"; the director: "his
//   stretched UP to hers, hers DOWN to his, wrists not broken"). Measured on round 2 at the nearest instant (f732 to f760): HER elbow bent 64 degrees and her wrist 30,
//   HIS elbow 73 and his wrist 22: two arms with a third of their length to spare, two inches apart. CAUSE: her arm's stretch was read from the deck's clock, which all
//   but stops in `reach` (it was at 0.65 of its way when the hands were nearest), and the gap was KEPT by shortening her arm as his hand sank past; his arm was a
//   pose of its own that knew nothing of her. NOW the two arms lie on ONE line, from her shoulder to his: hers goes to its full length on the SCREEN's time (by the
//   twelfth frame of `reach`), his goes up it to within GAP of her fingertips and no further than ITS full length; his clock (endplan.js CLOCKS) holds him there for
//   the hold, and when he goes on down the gap opens because two straight arms have no more to give. Both hands lie along that line: no wrist is bent.
const REACH_X = { her: [c('reach'), c('reach') + 12 / 24], his: [c('reach') - 2 / 24, c('reach') + 9 / 24], off: [c('life1'), c('life3')] };
// THE FIGHT IS WRITTEN ONCE, with the forearm coming from her left and the two hands on her right arm, and PLAYED AS ITS MIRROR IMAGE (MIR): the forearm and the arms
// round her waist are then ovR's (it waited on the +x side), the hands on her arm and the visor she strikes are ovL's, the arm she reaches for him with is her RIGHT
// (the one that goes out over the edge for his hand), and the side of the gangway the lenses stand on (+x) has nobody in the way. Below, everything named L, R, gl,
// gr or given as an x is the WRITTEN side: SD, SN, MX and mir() turn it into the played one; gA, gB are the actors that play gl, gr.
const MIR = true, MX = MIR ? -1 : 1, SD = MIR ? { L: 'R', R: 'L' } : { L: 'L', R: 'R' }, SN = { L: SD.L === 'L' ? 'Left' : 'Right', R: SD.R === 'R' ? 'Right' : 'Left' }, mir = B => (MIR ? mirrorB(B) : B), mirP = P => (MIR ? mirrorP(P) : P), mx3 = p => [MX * p[0], p[1], p[2]];
const WAITA = MIR ? WAIT[1] : WAIT[-1], WAITB = MIR ? WAIT[-1] : WAIT[1];

// ---- where the three are on the deck (their own points on the grating, the way they face) -----------------------------------------------------------------
const A = ACT, T = A.hit, DS = k => A.step + A.D[k];
/** SHE: from the instant she is stopped to the instant he steps. */
const HER_XZ = [[T, [0.02, 3.50]], [T + 0.12, [0.02, 3.27], 'linear'], [A.stall, [-0.02, 2.97], 'out'], [A.duck, [0.0, 2.88]], [A.out, [0.07, 2.62], 'in'], [A.lunge, [0.13, 2.14], 'out'], [A.haul[1], [0.08, 2.40]],
  [A.strike, [0.17, 2.38]], [A.turn2[0], [0.12, 2.42]], [A.turn2[1] + 0.2, [0.04, 2.14]], [A.wrap, [0.02, 2.16]], [A.up[1], [-0.07, 2.46]], [A.up[1] + 1.2, [-0.08, 2.58]]];
const HER_YAW = [[T, PI], [A.duck, PI], [A.out, PI - 0.55], [A.lunge, PI - 0.2], [A.haul[0], PI - 0.3], [A.haul[1], 1.3], [A.strike, 1.1], [A.turn2[0], 1.25], [A.turn2[1], PI], [A.up[1], PI]];
/** While the arm bars her she drives at it: `surge` 0..1, three times and a half (2.3 a second); the three give ground towards him with each and take it back. */
const surgeAt = td => { const w = window_(td, T + 0.24, A.duck + 0.02, 0.1, 0.08), x = Math.sin((td - T - 0.24) * 2.3 * PI); return w * x * x; };
const overAt = td => Math.max(window_(td, T + 0.56, T + 1.02, 0.13, 0.14), window_(td, T + 1.36, A.duck - 0.02, 0.14, 0.1));      // her free hand goes over the arm, at him
const herRoot = td => { const p = keyV(td, HER_XZ), sw = window_(td, T + 0.3, A.duck, 0.2, 0.15), _x = (p[0] += 0.03 * sw * Math.sin(td * 9.3)), _z = (p[1] += 0.035 * sw * Math.sin(td * 7.1 + 1) - 0.085 * surgeAt(td)), quick = window_(td, T + 0.1, A.duck, 0.2, 0.2) * 0.8 + window_(td, A.out, A.haul[0], 0.1, 0.1) * 0.6; return { x: p[0], z: p[1], yaw: keyA(td, HER_YAW), wide: 0.11 + 0.05 * window_(td, A.stall, A.duck, 0.3, 0.2), lead: [-0.3 * window_(td, T + 0.2, A.duck, 0.2, 0.2), -0.52 * window_(td, T + 0.2, A.duck, 0.2, 0.2)], quick }; };
/** ovL: the forearm, and later the arms round her waist. */
const GL_P0 = [-WAITA[0], WAITA[1]], GL_P1 = [-0.40, 3.03], glOn = u => [lerp(GL_P0[0], GL_P1[0], u), lerp(GL_P0[1], GL_P1[1], u)];
// (round 2: at a walk it can walk: 1.4 m/s. It covered these 2 m in an eased 1.3 s, 2.5 m/s at the middle: its feet could not follow and its pelvis sank to 0.34 m for six frames)
const GL_XZ = [[A.turn.L[0], GL_P0], [A.turn.L[0] + 0.35, glOn(0.12), 'in'], [A.set.L - 0.3, glOn(0.86), 'linear'], [A.set.L, GL_P1, 'out'], [T, [-0.40, 3.03]], [T + 0.12, [-0.42, 2.88], 'linear'], [A.stall, [-0.38, 2.52], 'out'], [A.duck, [-0.38, 2.44]], [A.out + 0.22, [-0.44, 2.6]], [A.haul[1], [-0.36, 2.76]],
  [A.wrap - 0.26, [-0.3, 2.78]], [A.wrap, [-0.05, 2.5]], [A.up[1], [-0.07, 2.8]], [A.up[1] + 1.2, [-0.08, 2.92]],
  // v11 r3 end3, round 2 (the craft watcher's finding 3: "both overseers are statues from the moment she is free ... nobody is an NPC"): AFTER HIS STEP (deck seconds
  // after it, DS): it is rocked back as she kicks off the other and falls out of its arms; ONE LONG STEP after her; then two strides, and it stops beside her legs
  [DS('shove'), [-0.08, 2.92]], [DS('drop') + 0.06, [-0.10, 3.0], 'out'], [DS('run') - 0.02, [-0.10, 2.98]], [DS('run') + 0.26, [-0.19, 2.6], 'out'], [DS('run') + 0.52, [-0.22, 2.5]], [DS('leap') + 0.1, [-0.36, 1.95]], [DS('chest') + 0.3, [-0.44, 1.56], 'out'], [DS('chest') + 3, [-0.44, 1.52]]];
const GL_YAW = [[A.turn.L[0], PI], [A.turn.L[1], 0.08], [A.duck, 0.12], [A.out + 0.1, 0.5], [A.haul[1], PI + 0.1], [A.wrap, PI], [A.up[1], PI], [DS('run'), PI], [DS('chest') + 0.3, PI + 0.16]];
/** gl's one long step after her: 0..1 at deck time td. */
const lungeAt = td => window_(td - A.step, A.D.run - 0.04, A.D.run + 0.62, 0.24, 0.3);
const glRoot = td => { const lg = lungeAt(td), p = keyV(td, GL_XZ), sw = window_(td, T + 0.3, A.duck, 0.2, 0.15), _x = (p[0] += 0.03 * sw * Math.sin(td * 9.3)), _z = (p[1] += 0.035 * sw * Math.sin(td * 7.1 + 1) - 0.12 * surgeAt(td)), brace = window_(td, A.set.L - 0.1, A.out, 0.2, 0.2); return { x: p[0], z: p[1], yaw: keyA(td, GL_YAW), wide: 0.1 + 0.07 * brace + 0.05 * window_(td, A.wrap, A.step + 0.9, 0.2, 0.2) + 0.03 * lg, lead: [0.16 * brace + 0.36 * lg, -0.2 * brace - 0.3 * lg], quick: window_(td, T, A.stall, 0.05, 0.2) * 0.7 + 0.7 * window_(td - A.step, A.D.run + 0.4, A.D.chest + 0.3, 0.1, 0.2) + 0.8 * window_(td, A.turn.L[0], A.set.L, 0.15, 0.15) }; };
/** ovR: the two hands on her arm; the visor she strikes; then the one between her and him. */
const GR_XZ = [[A.turn.R[0], [WAITB[0], WAITB[1]]], [A.set.R, [0.56, 2.30]], [T + 0.04, [0.56, 2.30]], [A.grab, [0.50, 2.74]], [A.duck, [0.5, 2.72]], [A.lunge, [0.54, 2.34], 'out'], [A.haul[1], [0.58, 2.42]], [A.strike, [0.58, 2.42]], [A.strike + 0.36, [0.82, 2.52], 'out'],
  [A.front[0], [0.8, 2.5]], [A.front[1], [0.46, 2.45]], [A.front[1] + 1, [0.46, 2.43]]];
const GR_YAW = [[A.turn.R[0], PI], [A.turn.R[1], 2 * PI - 0.1], [T, 2 * PI - 0.15], [A.grab, 2 * PI - 0.75], [A.lunge, 2 * PI - 1.2], [A.haul[1], 2 * PI - 1.4], [A.strike + 0.36, 2 * PI - 1.5], [A.front[0], 2 * PI - 1.3], [A.front[1], 2 * PI - 1.25]];
const grRoot = td => { const p = keyV(td, GR_XZ), brace = window_(td, A.grab, A.strike, 0.2, 0.1), _z = (p[1] -= 0.05 * surgeAt(td - 0.05) * ramp(td, A.grab, A.grab + 0.2)); return { x: p[0], z: p[1], yaw: keyA(td, GR_YAW), wide: 0.1 + 0.07 * brace + 0.04 * window_(td, A.front[1], A.step + 0.7, 0.2, 0.1), lead: [-0.12 * brace, 0.14 * brace], quick: window_(td, A.duck, A.haul[0], 0.1, 0.1) * 0.6 + window_(td, A.strike, A.strike + 0.5, 0.02, 0.2) * 0.8 }; };

/** The scene's second act bound to the four. K = { O (the shaft's origin), sH, sS, sG (sizes), clocks: { d(tau), s(tau) } seconds after ACT.step, heroKeys (his gaze until now),
 *  heroFeet (where his feet stand when he has turned), stand(tau) (his standing body's numbers) }. */
export function bindAct(actors, K) {
  const { hero, her, ovL, ovR } = actors, gA = MIR ? ovR : ovL, gB = MIR ? ovL : ovR, { O, sH, sG } = K, sS = her.rig.root.scale.x, vRun = RUN.v * sS;
  // ---- her run: round the corner behind the door wall, through the door, and down the gangway to where she is stopped ------------------------------------------
  const PTS = [[1.02, 0, 15.3], [0.96, 0, 14.3], [0.5, 0, 13.1], [0.06, 0, 12.1], [MX * 0.02, 0, 10.5], [MX * 0.02, 0, 7], [MX * 0.02, 0, 3.5]], pathFn = path(PTS, 0.5);
  let pathLen = 0; { let p = pathFn(0); for (let i = 1; i <= 400; i++) { const q = pathFn(i / 400); pathLen += Math.hypot(q[0] - p[0], q[2] - p[2]); p = q; } }
  // v11 r3 end3, round 2 (found on the final frames: two heads of her at the blow). How she banks is read from the path 0.02 before and after where she is. AT the end of
  // the path (the instant she is stopped) the point after was the point itself: a direction of no length, read as "north", a turn of half a circle, the bank at its limit:
  // her whole body went over 8.5 degrees (her head 21 cm) in no time, on the very frame of the blow. The bank is read no nearer the path's end than 0.02 now.
  const runAt = td => { const u = clamp(1 - vRun * (T - td) / pathLen, 0, 1), p = pathFn(u), p2 = pathFn(Math.min(1, u + 0.003)), p0 = pathFn(Math.max(0, u - 0.003)), yaw = Math.atan2(p2[0] - p0[0], p2[2] - p0[2]), ub = Math.min(u, 0.98), pb = pathFn(ub), y3 = pathFn(ub + 0.02), y1 = pathFn(Math.max(0, ub - 0.02));
    const turn = lerpAng(Math.atan2(pb[0] - y1[0], pb[2] - y1[2]), Math.atan2(y3[0] - pb[0], y3[2] - pb[2]), 1) - Math.atan2(pb[0] - y1[0], pb[2] - y1[2]); return { x: p[0], z: p[2], yaw, bank: clamp(-turn * 2.2, -0.2, 0.2), u }; };
  const snapA = { her: null }, snapB = { her: null }, HX = c('hands');
  const poseRun = (td, look) => { const rig = her.rig, r = runAt(td); rig.root.visible = true; rig.root.position.set(r.x + O[0], O[1], r.z + O[2]); rig.root.quaternion.setFromAxisAngle(Y, r.yaw).multiply(_q2.setFromAxisAngle(Z, r.bank)); rig.root.updateMatrixWorld(true);
    rig.sampleClip('run', RUN.at + (td - T), { inPlace: true });
    // v11 r3 end3, round 3 (the owner, ninth block: "the way that she's running ... is just messed up"; both watchers: "she runs with her arms hanging ... hands 10 to 20 cm
    //   BELOW her pelvis in every frame, elbows bent only 28 to 39 degrees"). CAUSE: round 2's arm drive was handed to the rig under a name it does not know (`c`: that is
    //   end3kit.puppet's word; the rig's own is `target`), so it was never applied and the clip's hanging arms were all there was. NOW: elbows near a right angle, each
    //   fist driving from behind her hip to the height of her chest AGAINST the leg of its side (her left foot is under her at T: her left arm is passing forward),
    //   her shoulders turning against her pelvis, and she runs upright with her head up (the 12 degrees of lean were all in her spine: a hunch).
    { const aL = Math.sin(2 * PI * (td - T) / RUN.dur), drive = (sg, a) => ({ target: [sg * (0.2 - 0.07 * a), 1.17 + 0.12 * a, 0.03 + 0.27 * a], point: 'wrist', heading: -sg * (8 + 14 * a), pitch: 38 + 34 * a, roll: 70, pole: [sg * 0.55, -0.25, -1], twist: 0.8, hang: 0 }), sa = rig.snapshot(snapA.run || undefined); snapA.run = sa;
      rig.apply({ armL: drive(1, aL), armR: drive(-1, -aL), handL: claw(0.7), handR: claw(0.7), clavL: { fwd: 6 * aL, up: 2 }, clavR: { fwd: -6 * aL, up: 2 } }); const sb = rig.snapshot(snapB.run || undefined); snapB.run = sb; rig.mix(sa, sb, RUN.arms); rig.nudge('Spine2', { yaw: -9 * aL }); rig.nudge('Spine1', { yaw: -4 * aL }); }
    rig.nudge('Spine', { pitch: RUN.lean * 0.45 }); rig.nudge('Spine1', { pitch: 3 + RUN.lean * 0.55 }); if (look) rig.lookAt(rig.worldToChar(_v.set(look[0] + O[0], look[1] + O[1], look[2] + O[2])), { weight: 1, neckShare: 0.45, limitYaw: 60 }); return r; };
  // where her feet are as she is stopped (the clip's own), for the first plants of the fight
  const first = (() => { poseRun(T, null); const f = {}; for (const k of ['L', 'R']) { const p = her.rig.worldPos(SN[k] + 'Foot', V()); f[k] = { x: MX * (p.x - O[0]), z: p.z - O[2], yaw: PI }; } return f; })();
  // ---- the feet of the three: found once, from where their bodies go ----------------------------------------------------------------------------------------
  const tEnd = A.step + A.D.chest + 3.2, stepsHer = makeSteps(herRoot, T - 0.02, A.up[0] + 0.1, first, { far: 0.17, dur: [0.12, 0.24], ahead: 0.7 });
  const gFirst = (x, z) => ({ L: plantOf(x, z, PI, 1, sG), R: plantOf(x, z, PI, -1, sG) });
  const stepsGL = makeSteps(glRoot, A.turn.L[0], tEnd, gFirst(-WAITA[0], WAITA[1]), { far: 0.2, dur: [0.2, 0.34], ahead: 0.5 }), stepsGR = makeSteps(grRoot, A.turn.R[0], A.step + 0.6, gFirst(WAITB[0], WAITB[1]), { far: 0.2, dur: [0.2, 0.34], ahead: 0.5 });
  const shellHer = measureShell(her.rig), foreHer = foreShell(her.rig), shellHero = K.shell;
  // ---- HE ----------------------------------------------------------------------------------------------------------------------------------------------------
  const eyeH = 1.69 * sH, herHead = { p: [0.02, 1.5, 12] }, hisHead = [0, eyeH, HERO_Z];
  /** Where her head is (for his eyes, the guards' and the lenses): the place she is posed at now (set by pose), smoothed by nobody. */
  const heroKeys = [...K.heroKeys, { t: A.her, p: () => herHead.p, hp: () => [herHead.p[0] * 0.5, 1.55, 6], head: 0.75, dur: 0.5, lag: 0.08 }, { t: A.hit - 0.1, p: () => herHead.p, dur: 0.35, lag: 0.02 }];
  const heroDir = (tau, th) => { const st = K.stand(tau), g = gaze(heroKeys, Math.min(tau, A.step + 0.2), hisHead), d = { tau, visible: true, look: g.head, gaze: g.eye, lookWeight: 1, eye: EYE() }, E = d.eye, s = th - A.step;
    // he starts towards them when she is stopped; he stops himself; in the end he draws the foot back
    // v11 r3 end3, round 2 (the heart watcher: "he is a bystander while she is struck ... it is not in the picture, because the lens travels with his head"): HE STARTS
    // FOR HER AND STOPS HIMSELF, in the set-up that shows him. go: a long half step in seven frames, his shoulders after it; lurch: what of that is not yet checked;
    // reach1: his left hand comes up at her, open; chk: he stops: his weight goes back off the foot (which stays where it landed until `sign`), the hand shuts and falls.
    const go = ramp(tau, A.lean, A.lean + 0.3, ease.out), chk = ramp(tau, A.check, A.check + 0.3), lurch = go * (1 - chk), fwd = go * (1 - ramp(tau, A.back1[0], A.back1[1])), stop = window_(tau, A.check, A.check + 0.9, 0.12, 0.6), reach1 = ramp(tau, A.lean + 0.04, A.lean + 0.3, ease.out) * (1 - ramp(tau, A.check + 0.02, A.check + 0.46)), shake = window_(tau, A.shake[0], A.shake[1], 0.25, 0.3), hand = ramp(tau, A.hand[0], A.hand[1]) * (1 - ramp(tau, A.step - 0.75, A.step - 0.1));
    // (in `seeB` he starts again, less, and his head sinks with his lids: he has understood)
    const start2 = window_(tau, A.seeB + 0.03, A.seeB + 0.36, 0.1, 0.2), sink = window_(tau, A.seeB + 0.36, A.seeB + 0.84, 0.14, 0.26), joy = ramp(tau, A.words[0], A.words[1]);
    const dread = window_(tau, A.her + 0.1, A.sees, 0.3, 0.6), know = ramp(tau, A.seeB + 0.4, A.seeB + 0.95), soft = ramp(tau, A.soft[0], A.soft[1]), winkHold = window_(tau, A.wink, A.wink + 0.36, 0.08, 0.13), watch = dread * (1 - know);
    d.fwd = fwd; d.reach1 = reach1; d.chk = chk; d.root = [0.0, 0, HERO_Z + (0.2 - 0.07 * chk) * fwd + 0.05 * lurch + 0.02 * start2]; d.yaw = 0; d.lean = st.lean + 3 * fwd + 9 * lurch - 4 * stop - 2 * soft + 3.5 * start2; d.hunch = st.hunch + 0.1 * fwd * (1 - soft) + 0.22 * lurch + 0.08 * start2; d.twist = st.twist * (1 - 0.6 * dread) + 5 * Math.sin((tau - A.shake[0]) * 2 * PI / 1.3) * shake * 0.35; d.hipY = 1.037 - 0.02 * fwd - 0.025 * lurch;
    d.feet = { L: [0.1 * sH, HERO_Z + (0.03 + 0.33 * fwd) * 1], R: [-0.1 * sH, HERO_Z] }; d.step = fwd;
    // the slow shake of the head: two swings, no more (it is laid over the look: his eyes stay on her)
    d.head = { yaw: 11 * Math.sin((tau - A.shake[0]) * 2 * PI / 1.3) * shake + 2.2 * Math.sin(tau * 6.1) * watch, pitch: -3 * soft + 2.5 * shake + 8 * sink + 1.4 * Math.sin(tau * 4.3 + 1) * watch, roll: 3 * soft - 3.5 * winkHold, neck: 0.35 };      // (round 2: his head follows her while he watches; it sinks with his lids; it tips to the eye that winks)
    // his right hand comes up, open, the palm to her: not a wave, not a stop: it is all right
    d.hand = hand; d.fist = 0.5 * dread * (1 - soft) + 0.35 * window_(tau, A.hit, A.hit + 0.6, 0.05, 0.4) + 0.3 * window_(tau, A.strike, A.up[1] + 0.5, 0.1, 0.5) + 0.5 * window_(tau, A.check + 0.05, A.check + 1.3, 0.2, 0.6);
    E.open = key(tau, [[A.her, 1.0], [A.her + 0.12, 1.22, 'out'], [A.door + 0.9, 1.12], [A.hit - 0.05, 1.12], [A.hit + 0.08, 1.3, 'out'], [A.lean - 0.07, 1.14], [A.lean + 0.03, 1.36, 'out'], [A.check + 0.3, 1.16], [A.strike, 1.1], [A.up[0], 1.12], [A.up[1] + 0.2, 1.2, 'out'], [A.seeB + 0.4, 1.06], [A.seeB + 0.95, 0.94], [A.sees, 0.96], [A.soft[1], 1.0], [A.step, 1.02], [A.step + 1.2, 1.06]]) * (1 - 0.1 * joy);
    E.squint = 0.04 + 0.1 * know * (1 - soft) + 0.05 * soft; E.lid = [0.06 * (1 - dread) + 0.1 * know * (1 - soft), -0.25 * dread * (1 - know)]; E.brightness = 1.05 + 0.12 * dread + 0.1 * soft + 0.12 * winkHold; E.flicker = 0.1 * dread * (1 - know); E.still = Math.max(0.4 * dread, know);
    E.blink = Math.max(g.blink, blinkAt(tau, A.door + 0.55), blinkAt(tau, A.seeB + 0.42, 0.4), blinkAt(tau, c('eyeA') + 0.4, 0.34));      // v11 owner10 end3: the slow blink before the step is IN the close set-up of his eyes (it was A.step - 0.42)
    E.extra = { eyeDistress: 0.7 * dread * (1 - know), eyeShock: 0.5 * window_(tau, A.her + 0.02, A.her + 0.7, 0.06, 0.4) + 0.55 * window_(tau, A.hit, A.hit + 0.5, 0.04, 0.35) + 0.7 * window_(tau, A.lean - 0.05, A.lean + 0.4, 0.05, 0.3), eyeResolve: (0.7 * know * (1 - soft) + 0.3 * ramp(s, -0.3, 0.1)) * (1 - joy), eyeSmile: Math.max(0.62 * soft * (1 - 0.5 * ramp(s, 1.9, 2.8)) + 0.16 * window_(tau, c('eyeB') - 0.2, c('dive') + 0.2, 0.2, 0.2) + 0.2 * window_(tau, c('eyeD') + 0.3, c('below') + 0.2, 0.6, 0.2) /* v11 owner10 end3: the arcs through the eye set-ups; they deepen after the miss */, 0.8 * joy) + 0.2 * winkHold,      /* round 3: the arcs he gave her are on his face as he goes back (they had half gone by `back`) */      // (round 2, the planner and the heart watcher: his LAST face has the arcs he gave her: `joy`, as the three words come)
      eyeWink: [0, winkHold], visorText: 0, visorPhrase: 1, visorScroll: 0 };
    return d; };
  /** HIS FALL: he steps back off the end of the gangway. s = seconds on his own clock after his foot begins to leave the deck. His left foot (the one the lens of
   *  the step sees) goes back on to nothing and sinks; his weight follows it over the edge while his right foot is still on the nosing; then he is in the air: he
   *  drops all but straight down, close by the end of the gangway, turning slowly on to his back. -> { hip: where his pelvis is, th (rad: how far he has gone
   *  over backwards), on: 0..1 how much of him still stands on the deck, t: seconds in the air, v (m/s down) } */
  const FALL = { off: A.S.off, z0: HERO_Z, back: 0.36, sink: 0.12, th0: 0.11, w0: 0.95, thInf: 1.42, vz: 0.5, kz: 1.3, v0: 0.35, vT: 36 };
  const fallAt = s => { const F = FALL; if (s <= 0) return { hip: [0, 1.037 * sH, F.z0], th: 0, t: 0, v: 0, air: 0 };
    const wu = ramp(s, A.S.weight[0], A.S.weight[1], ease.in), zb = F.z0 - F.back * wu, yb = (1.037 - F.sink * wu) * sH, thb = F.th0 * ramp(s, 0.5, F.off, ease.in);
    if (s <= F.off) return { hip: [0.012 * wu, yb, zb], th: thb, t: 0, v: 0, air: 0 };
    const t = s - F.off, g = 9.81, drop = F.v0 * t * Math.exp(-t) + (F.vT * F.vT / g) * Math.log(Math.cosh(g * t / F.vT)), v = F.vT * Math.tanh(g * t / F.vT), th = F.th0 + (F.thInf - F.th0) * (1 - Math.exp(-t * F.w0 / (F.thInf - F.th0)));
    return { hip: [0.012 + 0.02 * (1 - Math.exp(-t)), yb - drop, zb - F.vz * (1 - Math.exp(-F.kz * t)) / F.kz - 0.25 * F.back * (1 - Math.exp(-3 * t))], th, t, v, air: sm(t / 0.25) }; };
  const poseHero = (tau, th) => { const d = heroDir(tau, th), rig = hero.rig, s = th - A.step, n = k => fbm1(tau * 0.5 + s * 0.6, 60 + k), look = d.look, B = { visible: true, look, lookW: 1, neckShare: 0.42, head: d.head };
    const handUp = d.hand, fist = clamp(d.fist), hang = sg => ({ hang: 1, swing: 2 + 6 * d.fwd * (sg > 0 ? 1 : 0.4), out: 12 - 2 * fist, bend: 18 + 22 * fist + 8 * d.fwd });
    const r1 = d.reach1 || 0; B.handL = mixHand(mixHand(HAND.relaxed, HAND.fist, 0.55 * fist), mixHand(open(0.9), SPLAY, 0.4), sm(r1 * 1.3)); B.handR = mixHand(mixHand(HAND.relaxed, HAND.fist, 0.55 * fist), open(0.75), sm(handUp));
    now.body0.on = 0;
    if (s <= 0) {      // on the deck: standing, a foot forward, the foot back, the hand, the head
      B.root = d.root; B.yaw = 0; B.hip = [0, d.hipY, 0]; B.hp = d.lean * 0.3 - 0.6; B.sp = [d.lean * 0.2 + 2 * d.hunch, d.lean * 0.3 + 8 * d.hunch, d.lean * 0.2 + 8 * d.hunch]; B.twist = d.twist; B.clavL = B.clavR = [8 * d.hunch, 0]; B.fit = true;
      const fl = d.feet.L, up = Math.sin(PI * clamp(d.step)) * (d.step > 0 && d.step < 1 ? 1 : 0);
      B.legL = { w: [fl[0], 0.055 * up, fl[1]], yaw: 0, pitch: -10 * up }; B.legR = { w: [d.feet.R[0], 0, d.feet.R[1]], yaw: 0 };
      B.armL = r1 > 0.001 ? { ...hang(1), c: [0.2 - 0.04 * r1, 1.0 + 0.31 * r1, 0.2 + 0.44 * r1], point: 'wrist', heading: -10, pitch: -6 * r1, roll: 10 + 6 * r1, pole: [0.9, -0.8, -0.1], hang: 1 - sm(r1) } : hang(1); B.armR = handUp > 0.001 ? { ...hang(-1), c: [-0.2 - 0.04 * handUp, 1.02 + 0.39 * handUp, 0.2 + 0.14 * handUp], point: 'wrist', heading: 8, pitch: 62 * handUp,      /* round 2: 9 cm higher: the foot of the frame cut it at the heel of the palm */ roll: 8 + 14 * handUp, pole: [-0.9, -0.8, -0.1], hang: 1 - sm(handUp) } : hang(-1);      // (the hanging arm's numbers first: `hang` after them is how much of it is left)
    } else {      // the step back, and the fall
      // (round 3: `lay` more degrees back, about his feet: q0 is how his own clock has him, q how he is; the lenses that fall with him go by q0: now.body0)
      const F = fallAt(s), lay = key(tau, LAY) * DEG * sm(F.t / 0.12), q0 = quatOf(0.06 * sm(F.t / 2), -F.th, 0.05 * Math.sin(F.t * 0.8) * F.air), q = quatOf(0.06 * sm(F.t / 2), -F.th - lay, 0.05 * Math.sin(F.t * 0.8) * F.air + 0.035 * Math.sin(tau * 1.9) * sm(lay * 4)), air = F.air; B.q = q; B.hip = [0, 1.037, 0];
      { const foot = _v.set(0, -0.93 * sH, 0.06 * sH), a = foot.clone().applyQuaternion(q0), b = foot.clone().applyQuaternion(q); F.hip0 = F.hip; F.hip = [F.hip[0] + a.x - b.x, F.hip[1] + a.y - b.y, F.hip[2] + a.z - b.z - 0.2 * clamp(lay / (30 * DEG))];      /* (and 0.2 m further out: his toes, turned up, stay clear of the lip's face) */ const r0 = rootFor(F.hip0, q0, B.hip, sH); now.body0.q.copy(q0); now.body0.p.set(r0[0] + O[0], r0[1] + O[1], r0[2] + O[2]); now.body0.on = 1; }
      B.root = rootFor(F.hip, q, B.hip, sH);
      const wu = ramp(s, A.S.weight[0], A.S.weight[1], ease.in), fu = clamp((s - A.S.foot[0]) / (A.S.foot[1] - A.S.foot[0])), fe = ease.inOut(fu), fl = sm(F.t / 0.6), mixc = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
      // his trunk stays upright as his weight goes back (he does not look down and he does not crouch); in the air it lengthens: the chest opens, the pelvis is late
      // (NOT A BOARD: in the air he is a body that gives: his pelvis goes first and his chest and his head are late, so his trunk is a shallow curve, open to her)
      const give = sm(F.t / 0.5); B.hp = lerp(-0.6 - 2 * wu, 5, give); B.sp = [lerp(0.6, 3, give), lerp(1.8 - wu, 6.5 + 1.5 * n(1), give), lerp(1.4, 5, give)]; B.twist = 4 * n(2) * air; B.side = 3 * n(3) * air; B.clavL = B.clavR = [2 + 2 * air, 5 * air];
      // his left foot goes back on to nothing, finds nothing, and sinks; his right stays on the nosing until he is gone. In the air his legs stay under him as they stood,
      // a little bent, a little apart, never still (nothing pulls them anywhere: a falling body keeps the shape it left with)
      // (they trail: the knees soft, the feet late and a little before him, the leg he stepped back with the lower of the two)
      const legAir = (sg, k) => { const hi = 0.5 + 0.5 * n(k), late = sg > 0 ? 0.7 : 1.1; return [sg * (0.1 + 0.05 * fl + 0.02 * fl * n(k + 7)), fl * (0.06 + 0.08 * hi) * late, fl * (0.13 + 0.12 * hi + 0.03 * n(k + 5)) * late]; };
      const bell = Math.sin(PI * fu) ** 2;      // v11 owner18 end4: (the lift began at its full speed: sin; his knee went 15 degrees in the first frame)
      const lw = [0.1 * sH + 0.01 * fe, 0.11 * bell /* v11 owner10 end3: the foot that steps back is lifted clear of the deck (0.06): the step is seen */ - 0.2 * sm((s - 0.4) / 0.5), HERO_Z + 0.03 - 0.4 * fe], rw = [-0.1 * sH, 0, HERO_Z];
      const toC = p => rig.worldToChar(_v.set(p[0] + O[0], p[1] + O[1], p[2] + O[2])).toArray();
      rig.root.position.set(B.root[0] + O[0], B.root[1] + O[1], B.root[2] + O[2]); rig.root.quaternion.copy(q); rig.root.updateMatrixWorld(true);
      // (round 3: as he lies back his legs trail: the knees give, the feet stay late, up towards the lip he left; the leg he stepped back with the lower of the two; they
      //  are not a pair and they are never still: `lz` is how far he lies back, 0..1 at 30 degrees more)
      const lz = clamp(lay / (30 * DEG)), tr = (sg, a) => [a[0] + sg * 0.03 * lz, a[1] + lz * (sg > 0 ? 0.1 : 0.2) + 0.03 * lz * Math.sin(tau * 2.3 + sg), a[2] + lz * (sg > 0 ? 0.16 : 0.3) + 0.04 * lz * Math.sin(tau * 1.7 + 2 * sg)];
      const lc = toC(lw), rc = toC(rw), la = tr(1, legAir(1, 4)), ra = tr(-1, legAir(-1, 6));
      // v11 owner18 end4: THE THIGHS THAT FLICKER (the owner, eighteenth block, img18/279). Measured (lab/v11/fix/end4/work/js/legs.mjs, work/legs_0.txt): (1) the foot that
      //  steps back reaches for a place its leg cannot reach: the knee went 43, 32, 16, 4 degrees and stood LOCKED at 4 for twelve frames (the solver's limit), then
      //  (2) both legs went from where they stood to how they trail in 0.14 s of his own clock, which is three frames there: thigh 6, 17, 24 degrees, the right foot
      //  16 cm off the nosing in three frames. Now: (1) a leg near its full length gives (softLeg: it comes to 0.992 of its length and no further, with no corner);
      //  (2) the two legs take 0.2 s of his clock to let go (ten frames on the screen, as his clock slows), and are as they were from there on (`back` begins at 0.26).
      const softLeg = (c, sg, w) => { if (w <= 0) return c; const hx = sg * DIM.hipHalfWidth, hy = B.hip[1] - (DIM.hipsY - DIM.hipJointY), hz = -0.016, dx = c[0] - hx, dy = c[1] + DIM.ankleHeight - hy, dz = c[2] - hz, r = Math.hypot(dx, dy, dz) / (DIM.thigh + DIM.shin), a = 0.955, top = 0.992; if (r <= a) return c;
        const k = lerp(1, (a + (top - a) * (1 - Math.exp(-(r - a) / (top - a)))) / r, w); return [hx + dx * k, hy + dy * k - DIM.ankleHeight, hz + dz * k]; }, LEGS_GO = 0.2, gone = 1 - sm((F.t - LEGS_GO) / 0.15);      // (gone: from 0.35 s of his fall on the legs are untouched by softLeg: everything after `back` is as it was)
      B.legL = { c: softLeg(mixc(lc, la, sm(F.t / LEGS_GO)), 1, ramp(s, 0.2, 0.36) * gone), yawC: 8, pitch: lerp(-14 * bell - 20 * sm((s - 0.4) / 0.4), 0, air), pole: [0.08 + 0.05 * fl, 0.1 * fl, 1] };
      B.legR = { c: softLeg(mixc(rc, ra, sm((F.t - 0.02) / (LEGS_GO - 0.02))), -1, sm(F.t / 0.06) * gone), yawC: 8, pitch: -16 * sm((F.t - 0.03) / 0.2) * (1 - fl), pole: [-0.08 - 0.05 * fl, 0.1 * fl, 1] }; B.ankle = { L: 26 * fl, R: 26 * fl };
      // his arms: they leave his sides as his weight goes, lift out and up as he drops, and stay over him, open, the fingers loose; the two are not a pair
      // (round 3: `up` is on the screen's time where that is further (ARMS_UP); and they FLAIL: each arm swings on the screen's time, slowly, on its own, the wrists
      //  loose: open hands that find nothing to hold. Not a thrash: under one swing a second, a hand's breadth)
      const upX = key(tau, ARMS_UP), up = Math.max(sm((s - 0.5) / 1.3), upX), upL = up, upR = Math.max(sm((s - 0.5) / 1.3), key(tau - 0.21, ARMS_UP)),      /* (the right arm is five frames behind the left) */ over = Math.max(sm((F.t - 0.3) / 1.0), upX), fk = sm(F.t / 0.2), sway = k => 0.01 * n(k) * (0.3 + 0.7 * over);      // v11 owner12 end3: the owner, twelfth block: "His arms are still flailing when he's falling ... His arms should be dignified": no swing at all; the arms rise once, open, and are HELD (a centimetre of drift, no more)      // v11 owner10 end3: they flail a little wider (0.055, 0.03)
      // (out from his sides, low; wide, at the height of his shoulders, the elbows soft; then up before him and over him. The left reaches furthest: it is the one her hand comes for)
      const arm = (sg, k, fin, rot, up = upL) => { const c = keyV(up, [[0, [sg * 0.2, 0.86, 0.1]], [0.3, [sg * 0.37, 1.0, 0.08]], [0.62, [sg * 0.5, 1.34, 0.15]], [1, [sg * fin[0], fin[1], fin[2]]]]); return { c: [c[0] + sway(k), c[1] + sway(k + 1), c[2] + sway(k + 2)], point: 'wrist', heading: sg * (6 + 16 * up), pitch: lerp(-72, rot[0], up) + 2 * n(k + 3) /* v11 owner12 end3: was 8 */, roll: lerp(80, rot[1], sm(up * 1.4)), pole: [sg * 0.8, -0.7, -0.4], twist: 0.8, hang: 1 - sm(up * 3.2), swing: 4, out: 14 + 10 * up, bend: 22 }; };
      B.armL = arm(1, 8, [0.26, 1.74, 0.58], [50, 30]); B.armR = arm(-1, 12, [0.5, 1.68, 0.52], [42, 40], upR);      // v11 owner10 end3: both end higher over him, towards her      // (round 3: the right arm ends over him too: it stopped at the height of his shoulder)
      { const k = sm((F.t - 0.25) / 0.35), lip = V().set(0.24 + O[0], 0.28 + O[1], -0.03 + O[2]), sho = V().set(0.17 * sH, 1.44 * sH, -0.05 * sH).applyQuaternion(q).add(V().set(B.root[0] + O[0], B.root[1] + O[1], B.root[2] + O[2])), dir = lip.sub(sho).normalize();
        if (k > 0.001) { const qa = rig.handQuat('L', B.armL), qc = new THREE.Quaternion().copy(q).invert().multiply(handQuatW('L', dir, V().set(-0.55, 0.2, -0.8))); B.armL.quatC = qa.slerp(qc, k * (0.85 - 0.25 * sm((F.t - 1.2) / 1.5))); } }
      const loose = 0.42 + 0.18 * n(16), fgr = 0 /* v11 owner12 end3: the fingers are still too */; B.handL = hisHandAt((tau - HX) * 24, mixHand(HAND.relaxed, HAND.flat, clamp(lerp(0.1, loose + 0.2, up) + fgr))); B.handR = mixHand(HAND.relaxed, HAND.flat, clamp(lerp(sm(handUp) * 0.6, loose - 0.08, up) - fgr));      // (round 3: the fingers open and ease, loosely, on the screen's time)
      // far down, his head comes forward like his limbs (BOW degrees, chin to chest) and only his eyes stay up (square to the lamp, the lamp stood mirrored in his glass over his eyes: end2)
      B.head = { pitch: BOW * sm((F.t - 0.95) / 0.9), neck: 0.5 };
    }
    puppet(hero, B, O); if (hero._eyes) hero._eyes(tau, { ...d, look: add3(d.look, O), gaze: add3(d.gaze, O) }); return d; };

  // ---- SHE and the two, on the deck -------------------------------------------------------------------------------------------------------------------------
  const guardEye = (td, extra = 0) => { const e = OVEYE(); e.brightness = 1.15 + extra; return e; };
  /** Everything of the three at deck time td (and where he is, for their eyes): poses them. */
  const poseDeck = (tau, td, heroAt) => {
    const d = td - A.step, lookHim = mx3(heroAt || hisHead), out = {};
    // ---------------- before she is stopped: the run ----------------
    const fight = td >= T - 0.05, lifted = sm((td - A.up[0]) / (A.up[1] - A.up[0])), free = d >= A.D.drop;
    // v11 r3 end3, round 2. lng (the heart watcher's finding 12: "her reaching arm is a straight rod at one height for 1.6 s"): lifted, she LUNGES for him twice with her
    // whole trunk, the arm at its full length past the helmet in front of her, and is hauled back each time (haulB). recoil, drive (finding 3: "'she understands' is a
    // blink"): when she understands her head and her chest go BACK from it, and then she drives at the arms that hold her, and does not stop until her feet come up.
    const lng = lifted * Math.max(pulse(td, A.up[1] + 0.08, 0.14, 0.3), pulse(td, A.up[1] + 0.52, 0.14, 0.3)), haulB = lifted * Math.max(pulse(td, A.up[1] + 0.24, 0.12, 0.28), pulse(td, A.up[1] + 0.68, 0.12, 0.28));
    const recoil = window_(tau, A.knows + 0.06, A.knows + 0.6, 0.13, 0.2), drive = ramp(tau, A.knows + 0.46, A.knows + 0.8) * (1 - ramp(d, A.D.feet - 0.2, A.D.feet)), strive = drive * (0.75 + 0.25 * Math.sin(tau * 13.5));
    const HR = herRoot(td), GLr = glRoot(td), GRr = grRoot(td);
    // ---- ovL (the forearm; the arms round her waist) ----
    const gl = { visible: true }, gr = { visible: true };
    { const r = GLr, tu = clamp((td - A.turn.L[0]) / (A.turn.L[1] - A.turn.L[0])), brace = window_(td, A.set.L - 0.15, A.out, 0.25, 0.15), hitK = ring(td, T, 1, 0.55, 2.2), push = window_(td, T + 0.25, A.out, 0.3, 0.1), lurch = pulse(td, A.out, 0.14, 0.5), wrapK = ramp(td, A.wrap - 0.2, A.wrap), carry = lifted;
      const sees = pulse(d, 0.1, 0.25, 0.9), D_ = A.D, lost = ramp(d, D_.drop - 0.02, D_.drop + 0.18) * (1 - ramp(d, D_.run - 0.12, D_.run + 0.1));
      // (round 2: while her feet are up on the other and her back comes into its chest, its head goes back over hers: the two helmets were 13 mm into each other
      //  through the hold and 13 cm at the instant she kicked; it bows after her only when she has dropped out of its arms)
      const hup = ramp(d, D_.feet - 0.28, D_.feet + 0.05) * (1 - ramp(d, D_.drop, D_.drop + 0.15));
      // (round 2: stag: her kick off the other rocks it back; grabD: it comes down after her with both hands as she falls out of them; lg: one long step, low, an arm
      //  out for the foot she drives off; run2: after her; arrive: it stops beside her legs; gone: its head goes from her to the empty edge)
      const stag = pulse(d, D_.shove, 0.08, 0.34), grabD = window_(d, D_.drop - 0.04, D_.run + 0.04, 0.12, 0.16), lg = lungeAt(td), run2 = ramp(d, D_.run + 0.45, D_.run + 0.7) * (1 - ramp(d, D_.chest + 0.05, D_.chest + 0.35)), arrive = ramp(d, D_.chest + 0.1, D_.chest + 0.5), gone = sm((d - (D_.chest + 0.62)) / 0.14);
      const fold = window_(td, T + 0.22, A.duck, 0.25, 0.1);
      // (she is out from under its arm: it comes round after her with both hands, and has nothing; then it has her from behind)
      const chase = window_(td, A.out + 0.12, A.wrap - 0.12, 0.22, 0.16), grab2 = chase * (0.6 + 0.4 * Math.sin(td * 6.3));
      gl._chase = chase; Object.assign(gl, { root: [r.x, 0, r.z], yaw: r.yaw, hip: [0, 1.037 - 0.05 * brace - 0.04 * pulse(td, T, 0.06, 0.3) - 0.09 * fold - 0.1 * wrapK * (1 - carry) - 0.03 * carry * (1 - ramp(d, D_.drop, D_.run)) - 0.07 * grabD - 0.33 * lg - 0.02 * arrive, -0.02 * hitK], fit: true,
        hp: 1 + 7 * brace - 9 * pulse(td, T, 0.07, 0.35) + 6 * push + 6 * surgeAt(td - 0.03) + 15 * fold + 14 * lurch + 12 * chase + 12 * wrapK * (1 - carry) - 7 * carry * (1 - ramp(d, D_.drop, D_.run)) + 10 * lost - 8 * stag + 13 * grabD + 42 * lg + 12 * run2 + 9 * arrive * (1 - 0.5 * gone) + 6 * lng - 7 * haulB + 5 * strive, sp: [1 + 3 * brace + 4 * fold + 4 * lurch - 1 * carry + 2 * grabD + 5 * lg + 2 * arrive, 2 + 5 * brace + 7 * fold + 6 * lurch + 4 * wrapK * (1 - carry) - 3 * carry + 4 * grabD + 9 * lg + 4 * arrive, 2 + 4 * brace + 6 * fold + 5 * lurch - 2 * carry + 3 * grabD + 7 * lg + 3 * arrive], twist: -14 * brace + 16 * pulse(td, T, 0.06, 0.4) - 8 * lurch, side: -3 * brace,
        look: td < A.hear.L ? hisHead : gone > 0 ? mix3(mx3(herHead.p), EDGE, gone) : mx3(herHead.p), lookW: 0.9, neckShare: 0.4, eye: guardEye(td, 0.5 * pulse(td, T, 0.05, 0.5) + 0.6 * sees + 0.5 * pulse(d, D_.shove, 0.05, 0.5) + 0.7 * pulse(d, D_.chest + 0.62, 0.1, 1.4)), ...legsAt(stepsGL, td, 0.06 + 0.04 * lg) });
      gl.armR = { hang: 1, swing: 4 + 18 * brace + 52 * grab2 - 38 * lg + 16 * run2 * Math.sin(td * 9.5) + 10 * arrive, out: 14 + 6 * brace + 8 * chase + 18 * lg + 10 * arrive, bend: 24 + 30 * brace + 14 * chase + 16 * run2 + 14 * arrive }; gl.armL = { hang: 1, swing: 6 + 62 * chase * (0.7 + 0.3 * Math.cos(td * 6.3)) - 16 * run2 * Math.sin(td * 9.5) + 16 * arrive, out: 12 + 6 * chase + 9 * arrive, bend: 22 + 22 * chase + 16 * run2 + 18 * arrive }; gl.handL = gl.handR = mixHand(mixHand(claw(0.2 + 0.2 * brace), open(0.7), chase), open(0.8), Math.max(grabD, arrive)); gl.head = { pitch: -10 * pulse(td, T, 0.05, 0.3) + -8 * sees + 7 * lg - 14 * hup, yaw: 0, roll: 0 }; gl.sp[1] -= 4 * hup; gl.sp[2] -= 6 * hup; gl._lg = lg; gl._grabD = grabD; }
    // ---- ovR (the hands on her arm; the visor; the one in front) ----
    { const r = GRr, brace = window_(td, A.grab - 0.1, A.strike, 0.2, 0.05), pull = window_(td, A.lunge - 0.1, A.strike, 0.15, 0.05), hitK = pulse(td, A.strike, 0.04, 0.42) /* v11 owner12 end3: its head snaps back and is back in ten frames (0.05, 0.75) */, reel = pulse(td, A.strike, 0.1, 1.1), front = ramp(td, A.front[0], A.front[1]), hold = front * (1 - ramp(d, A.D.shove - 0.02, A.D.shove + 0.08));
      const shoved = ramp(d, A.D.shove, A.D.shove + 0.5, ease.out), knee = ramp(d, A.D.shove + 0.12, A.D.shove + 0.7), D_ = A.D;
      // (round 2: railK: its hand goes back for the rail it was thrown against; up2: it hauls itself half up by it, turning after her; goneR: its head goes to the edge)
      const railK = ramp(d, D_.shove + 0.66, D_.shove + 1.06), up2 = ramp(d, D_.run + 0.42, D_.leap + 0.4), goneR = sm((d - (D_.chest + 0.5)) / 0.14);
      // (thrown back by her two feet: back and to the rail, and down on a knee)
      const rx = r.x + 0.36 * shoved, rz = r.z - 0.22 * shoved;
      const lowHold = window_(td, A.grab - 0.1, A.out, 0.25, 0.2);
      Object.assign(gr, { root: [rx, 0, rz], yaw: r.yaw + 0.25 * shoved, hip: [0, 1.037 - 0.05 * brace - 0.13 * lowHold - 0.06 * hitK - 0.03 * hold - 0.42 * knee, 0.02 * pull - 0.06 * hitK], fit: true,
        hp: 1 + 4 * brace + 20 * lowHold - 9 * pull - 12 * hitK + 8 * hold + 18 * knee - 7 * up2 + 4 * strive * hold, hy: -12 * up2, sp: [1 + 2 * brace - 3 * pull - 4 * hitK + 3 * hold + 6 * knee - 2 * up2, 2 + 3 * brace - 5 * pull - 7 * hitK + 5 * hold + 8 * knee - 3 * up2, 2 + 2 * brace - 4 * pull - 5 * hitK + 4 * hold + 6 * knee - 2 * up2], twist: 10 * brace - 14 * hitK - 22 * up2, side: 4 * reel - 5 * railK * (1 - up2),
        look: td < A.hear.R ? hisHead : goneR > 0 ? mix3(mx3(herHead.p), EDGE, goneR) : mx3(herHead.p), lookW: 0.9 * (1 - 0.7 * reel), neckShare: 0.4, eye: guardEye(td, 1.2 * pulse(td, A.strike, 0.03, 0.6) + 0.8 * pulse(d, D_.shove, 0.04, 0.6) + 0.7 * pulse(d, D_.chest + 0.5, 0.1, 1.4)), head: { pitch: -42 * hitK + 10 * knee * (1 - up2), yaw: -20 * hitK, roll: 8 * hitK, neck: 0.5 } /* v11 owner12 end3: a harder snap (-26, -16) */ });
      if (d < A.D.shove) Object.assign(gr, legsAt(stepsGR, td, 0.06));
      else { const kn = knee, c0 = Math.cos(gr.yaw), s0 = Math.sin(gr.yaw), fw = (a, b) => [rx + a * c0 + b * s0, 0, rz - a * s0 + b * c0]; const l0 = stepAt(stepsGR.L, A.step + A.D.shove, 0.06), r0 = stepAt(stepsGR.R, A.step + A.D.shove, 0.06), su = sm(shoved * 1.3), lf = fw(0.14, 0.2), rf = fw(-0.12, -0.34);
        gr.legL = { w: [lerp(l0.x, lf[0], su), 0.05 * Math.sin(PI * su), lerp(l0.z, lf[2], su)], yaw: gr.yaw }; gr.legR = { w: [lerp(r0.x, rf[0], su), 0.04 * Math.sin(PI * su) + 0.15 * kn * (1 - 0.55 * up2), lerp(r0.z, rf[2], su)], yaw: gr.yaw, pitch: -74 * kn * (1 - 0.5 * up2) }; gr.fit = false; gr.hip[1] = lerp(lerp(1.0, 0.5, kn), 0.79, up2); }
      gr.eye.flicker = 0.7 * pulse(td, A.strike, 0.02, 0.9); gr.armL = { hang: 1, swing: 8 * brace, out: 14, bend: 24 }; gr.armR = { hang: 1, swing: 8 * brace + 14 * up2, out: 14 + 8 * knee, bend: 24 + 20 * knee }; gr.handL = gr.handR = claw(0.25);
      // (the rail it was thrown against is behind its left shoulder: the palm goes on to the top bar, the fingers over it)
      if (railK > 0.001) { gr.armL = { ...gr.armL, w: [RAIL[0] - 0.012, RAIL[1] + 0.024, rz + 0.3 - 0.06 * up2], point: 'palm', heading: 84, pitch: -24, roll: 8, pole: [0.9, -0.5, -0.4], twist: 0.8, hang: 1 - sm(railK) }; gr.handL = mixHand(claw(0.25), mixHand(HAND.relaxed, HAND.fist, 0.62), sm(railK * 1.3 - 0.3)); } }
    // ---- SHE ----
    const sh = { visible: td > A.door - 1.6 }; let runR = null;
    if (!fight || td < T + 0.1) runR = poseRun(Math.min(td, T + 0.1), heroAt || hisHead);
    if (fight && d < A.D.land) ((td, d) => { const HR = herRoot(td), GLr = glRoot(td), r = HR, n = k => fbm1(td * 2.1, 80 + k), hitK = pulse(td, T, 0.05, 0.3), over = window_(td, T + 0.22, A.duck, 0.25, 0.1), strain = over * (0.8 + 0.2 * Math.sin(td * 9)), duck = window_(td, A.duck, A.out + 0.12, 0.26, 0.22), lunge = window_(td, A.out, A.haul[0] + 0.1, 0.3, 0.14), hauled = pulse(td, A.haul[0], 0.16, 0.5);
      const surge = surgeAt(td), thr = over * Math.sin((td - T - 0.24) * 2.3 * PI + 0.6), ovr = overAt(td);
      const wind = window_(td, A.wind, A.strike - 0.05, 0.14, 0.1), hitG = pulse(td, A.strike, 0.04, 0.3), turn2 = ramp(td, A.turn2[0], A.turn2[1]), kick = lifted * (1 - sm((td - A.sees) / (A.still - A.sees))) , still = sm((td - A.sees) / (A.still - A.sees)) * (1 - ramp(tau, A.knows + 0.3, A.knows + 0.6)), panic = ramp(tau, A.knows + 0.04, A.knows + 0.26) * (1 - ramp(d, A.D.feet - 0.1, A.D.feet + 0.1));
      const lift = 0.27 * lifted * sS, hipY = key(td, [[T, 0.955], [T + 0.1, 0.9], [T + 0.3, 0.9], [A.stall, 0.9], [A.duck, 0.89], [A.duck + 0.26, 0.6, 'in'], [A.out + 0.05, 0.64], [A.lunge, 0.86, 'out'], [A.haul[1], 0.94], [A.wind + 0.2, 0.9], [A.strike, 0.97, 'in'], [A.turn2[1], 0.94], [A.wrap, 0.92], [A.up[0], 0.9], [A.up[1], 0.99]]);
      // lifted, she is carried by the arms round her waist: where her pelvis is then is said by where ovL stands
      const cy = Math.cos(GLr.yaw), sy = Math.sin(GLr.yaw), carryAt = [GLr.x + (0.25 + 0.05 * lng - 0.03 * recoil + 0.04 * strive) * sy, 0, GLr.z + (0.25 + 0.05 * lng - 0.03 * recoil + 0.04 * strive) * cy], rx = lerp(r.x, carryAt[0], lifted), rz = lerp(r.z, carryAt[2], lifted), buck = kick * Math.sin(td * 11.5), feetUp = ramp(d, A.D.feet - 0.28, A.D.feet + 0.05);
      Object.assign(sh, { root: [rx, lift + 0.012 * kick * Math.sin(td * 7), rz], yaw: r.yaw + 0.16 * buck * lifted, hip: [0.012 * n(1) * over, hipY, 0.05 * hitK - 0.03 * over], fit: lifted <= 0,
        hp: -13 * hitK + 23 * strain + 4 * surge + 34 * duck + 24 * lunge - 8 * hauled + 6 * (1 - wind) * window_(td, A.wind, A.turn2[0], 0.1, 0.2) + 12 * turn2 * (1 - lifted) + lifted * (4 + 16 * buck * 0.6 - 10 * still - 26 * feetUp + 15 * lng - 5 * haulB - 8 * recoil + 14 * strive * (1 - feetUp)),
        sp: [-4 * hitK + 5 * strain + 1 * surge + 11 * duck + 6 * lunge + lifted * (6 * buck + 3 * still + 3 * lng - 2 * recoil + 4 * strive), -9 * hitK + 9 * strain + 2 * surge + 17 * duck + 9 * lunge + lifted * (9 * buck + 6 * still + 10 * feetUp + 5 * lng - 3 * recoil + 6 * strive), -6 * hitK + 7 * strain + 15 * duck + 7 * lunge + lifted * (7 * buck + 5 * still + 8 * feetUp + 4 * lng - 3 * recoil + 5 * strive)],
        twist: 12 * thr - 44 * duck - 22 * lunge + 24 * hauled + 34 * wind - 44 * hitG /* v11 owner12 end3: her shoulder goes through with the blow (-30) */ + lifted * 24 * Math.sin(td * 8.3) * kick, side: 5 * n(2) * over + 6 * thr + 6 * duck + 10 * Math.sin(td * 6.1) * kick,
        look: td > A.wind - 0.1 && td < A.tear ? 'visor' : lookHim, lookW: 1 - 0.5 * duck, neckShare: 0.45, head: { pitch: 16 * hitK - 10 * strain + 9 * surge - 18 * lunge - 6 * kick * Math.sin(td * 9.4) - 9 * recoil + 7 * strive, yaw: -7 * thr + 3 * strive * Math.sin(tau * 9.1), roll: 5 * n(3) * over - 6 * thr } });
      if (lifted <= 0) Object.assign(sh, legsAt(stepsHer, td, 0.06));
      else { // off her feet: she runs on nothing; then her legs hang; then both feet come up for the one in front of her
        const ph = td * 10.2, lk = (sg, o) => { const a = Math.sin(ph + o), b = Math.cos(ph + o); return [sg * 0.1, lerp(0.02, 0.1 + 0.26 * (0.5 + 0.5 * a), kick + 0.5 * panic), lerp(0.03, 0.14 + 0.42 * b, kick + 0.5 * panic)] /* v11 owner12 end3: "she's not kicking with her leg": her legs drive, knee high and heel far (0.16, 0.26) */; }, st = sm(lifted * 3);
        const lf = stepAt(stepsHer.L, A.up[0], 0.06), rf = stepAt(stepsHer.R, A.up[0], 0.06), fe = sm(feetUp), tuck = [0.085, 0.42, 0.34];
        const cl = lk(1, 0), cr = lk(-1, PI); sh.legL = { c: [lerp(cl[0], tuck[0], fe), lerp(cl[1], tuck[1], fe), lerp(cl[2], tuck[2], fe)], yawC: 6, pitch: lerp(-34 * (1 - 0.6 * kick), 20, fe), pole: [0.1, 0.3, 1] }; sh.legR = { c: [lerp(cr[0], -tuck[0], fe), lerp(cr[1], tuck[1], fe), lerp(cr[2], tuck[2], fe)], yawC: 6, pitch: lerp(-34 * (1 - 0.6 * kick), 20, fe), pole: [-0.1, 0.3, 1] };
        // (round 2: her feet LEAVE the grating: from where they stood, in her own space, to where they hang and run)
        if (st < 1) { const base = { root: [rx, lift, rz], yaw: r.yaw }; for (const [k, f] of [['legL', lf], ['legR', rf]]) { const c0 = toChar(base, [f.x, f.y, f.z], sS), L = sh[k]; sh[k] = { ...L, c: [lerp(c0[0], L.c[0], st), lerp(c0[1], L.c[1], st), lerp(c0[2], L.c[2], st)], pitch: lerp(0, L.pitch, st) }; } } }
      // her arms. Left: over the arm that bars her; forward as she comes out under it (at him); back, and into the visor; then at him again, past them, and it stays there
      const reachHim = [lerp(hisHead[0], 0.1, 0.5), 1.36 * sS + lift * 0.6, rz - 0.62 * sS];
      const reach = Math.max(ovr, window_(td, A.out + 0.05, A.haul[0] + 0.15, 0.25, 0.2), ramp(td, A.turn2[0] + 0.1, A.turn2[1] + 0.3));
      sh.armL = { c: [0.2 + 0.06 * n(5), 1.18, 0.34 + 0.04 * n(6)], heading: -18, pitch: 12, roll: 20, pole: [0.8, -0.6, -0.3], hang: 0 }; sh.handL = open(0.6 + 0.2 * n(9));
      sh.armR = { c: [-0.22 + 0.05 * n(7), 1.14 + 0.03 * n(8), 0.3], heading: 14, pitch: 18, roll: 24, pole: [-0.8, -0.6, -0.3], hang: 0 }; sh.handR = claw(0.3 + 0.2 * n(10));
      sh._ = { reach, reachHim, wind, hitG, lifted, kick, still, panic, feetUp, over, duck, lunge, hauled, turn2, n, ovr, surge, lng, recoil, drive, strive };
      // (round 2: she blinks ONCE as `no` is cut into, and by its sixth frame her eyes are as wide as they go, and stay so: the cut used to take them on their fourth frame)
      sh.eye = { ...EYE(), open: 1.12 + 0.2 * hitK + 0.12 * kick - 0.1 * still + 0.34 * panic, squint: 0.03, brightness: 1.15 + 0.22 * panic, flicker: 0.12 * (1 - still) + 0.1 * drive, still: still, lid: [0.02 - 0.02 * panic, -0.3 * (1 - still) - 0.1], extra: { eyeDistress: 0.85 * (1 - 0.5 * still) + 0.15 * panic, eyeShock: 0.6 * hitK + 0.85 * panic, eyeSmile: 0 }, blink: Math.max(blinkAt(td, A.sees + 0.3, 0.3), blinkAt(tau, A.knows - 0.12, 0.2)) }; })(Math.min(td, A.step + A.D.drop), Math.min(d, A.D.drop));
    out.sh = sh; out.gl = gl; out.gr = gr; out.runR = runR; out.d = d; out.free = free;
    return out; };

  // ---- after the step: she tears out, three strides, the dive, the lip -------------------------------------------------------------------------------------------
  // (round 2: where her feet come down when she falls out of the arms, [x, z]; her three strides from there: [from, to (deck seconds), x, z, +1 left | -1 right])
  const DV = { x: 0.11, plant: { L: [-0.11, 2.70], R: [0.12, 2.62] }, strides: [[A.D.run, A.D.run + 0.22, 0.0, 1.95, 1], [A.D.run + 0.22, A.D.run + 0.5, 0.19, 1.3, -1], [A.D.run + 0.5, A.D.run + 0.8, 0.05, 0.66, 1]], hipLie: 0.128, lieZ: 0.345, gap: 0.055 };
  // where her pelvis is in the arms at the instant they open (the shaft's metres, as the film plays it): she falls from there
  const H0 = (() => { const g = glRoot(A.step + A.D.drop); return [MX * (g.x + 0.25 * Math.sin(g.yaw)), 1.26 * sS, g.z + 0.25 * Math.cos(g.yaw)]; })();
  const freeHer = d => { const D = A.D, n = k => fbm1(d * 1.7, 120 + k), B = { visible: true };
    // her pelvis: let go, she drops on her feet and a hand; she drives up into the first stride; three; she leaves the deck; chest and belly come down; she slides to the lip
    // (round 2: SHE FALLS: 0.25 s from the arms to the grating (a third of a metre at the speed things fall), her feet reach it at D.land with her knees still
    //  giving, she is at the bottom of her crouch at D.deep and drives out of it at D.run. In round one she was let go at 1.42 and stood on the deck at 1.42.)
    const zKeys = [[D.drop, H0[2]], [D.land, 2.64], [D.deep, 2.6], [D.run, 2.42], [D.leap, 1.0, 'linear'], [D.chest, 0.6, 'linear'], [D.reach, DV.lieZ, 'out'], [D.reach + 2.5, DV.lieZ - 0.012]], yKeys = [[D.drop, H0[1]], [D.land, 0.8 * sS, 'in'], [D.deep, 0.62 * sS, 'out'], [D.run, 0.84 * sS], [D.leap - 0.12, 0.9 * sS], [D.leap, 0.84 * sS], [D.leap + 0.14, 0.6 * sS, 'linear'], [D.chest, DV.hipLie * sS + 0.03, 'linear'], [D.chest + 0.1, DV.hipLie * sS + 0.004, 'out']];
    const z = key(d, zKeys), y = key(d, yKeys), x = key(d, [[D.drop, H0[0]], [D.run, 0.03], [D.leap, DV.x * 0.8], [D.reach, DV.x]]), tip = key(d, [[D.drop, 0.1], [D.land, 0.5], [D.deep, 0.78], [D.run, 0.62], [D.run + 0.3, 0.4], [D.leap - 0.1, 0.42], [D.leap + 0.12, 1.0, 'in'], [D.chest, 1.5, 'out'], [D.chest + 0.12, PI / 2]]);
    const lying = sm((d - D.leap) / (D.chest - D.leap)), down = sm((d - D.chest + 0.04) / 0.12), q = quatOf(PI, tip, 0.05 * n(1) * (1 - lying)); B.q = q; B.hip = [0, 1.0, 0]; B.root = rootFor([x, y, z], q, B.hip, sS);
    B.hp = lerp(8, -4 - 9 * (1 - down), lying); B.sp = [lerp(6, -4 - 4 * (1 - down), lying), lerp(10, -8 - 6 * (1 - down), lying), lerp(8, -7 - 5 * (1 - down), lying)]; B.twist = lerp(0, -9, down); B.side = 0; B.clavR = [10 * lying, 16 * lying]; B.clavL = [4, 4 * lying];
    return { B, x, y, z, tip, lying, down, n }; };

  // ---- HER, twice, before she reaches the gangway: the stairs; the door (src/world/shaftway.js has the place and says where she is) -----------------------------
  const poseWay = tau => { const W = K.way, rig = her.rig, cu = K.cuts || {}; if (!W || !cu.her1) { rig.root.visible = false; return; }
    const name = tau >= cu.her1[0] - 1e-6 && tau < cu.her1[1] - 1e-6 ? 'her1' : tau >= cu.her2[0] - 1e-6 && tau < cu.her2[1] - 1e-6 ? 'her2' : null; if (!name) { rig.root.visible = false; return; }
    const x = tau - cu[name][0] + (cu[name][2] || 0), h = W.her(name, x), eye = { ...EYE(), open: 1.18, brightness: 1.2, squint: 0, still: 0.5, lid: [0, -0.25], extra: { eyeDistress: 0.7 } };
    if (name === 'her1') {      // down the stairs two treads to a step: her feet are the stairs' (each lands on a tread and stays on it), her arms drive
      const a = Math.sin(PI * h.phase), B = { visible: true, root: h.hip, yaw: PI, hip: [0, 0.8 + h.bob, 0.02], hp: h.lean, sp: [5, 8, 6], twist: 9 * a, clavL: [3, 0], clavR: [3, 0],
        legL: { w: h.feet.L.p, yaw: PI, pitch: h.feet.L.pitch }, legR: { w: h.feet.R.p, yaw: PI, pitch: h.feet.R.pitch },
        armL: { c: [0.2, 1.1 + 0.1 * a, 0.16 + 0.22 * a], heading: -8, pitch: 30 + 20 * a, roll: 60, pole: [0.7, -0.6, -0.6], hang: 0 }, armR: { c: [-0.2, 1.1 - 0.1 * a, 0.16 - 0.22 * a], heading: 8, pitch: 30 - 20 * a, roll: 60, pole: [-0.7, -0.6, -0.6], hang: 0 },
        handL: claw(0.35), handR: claw(0.35), look: [0, h.hip[1] + 0.7, h.hip[2] - 3], lookW: 0.9 };
      puppet(her, B, O); if (her._eyes) her._eyes(tau, { look: add3(B.look, O), gaze: add3(B.look, O), eye }); return; }
    // the door: at a run; both hands on its bar; through
    rig.root.visible = true; rig.root.position.set(h.hip[0] + O[0], O[1], h.hip[2] + O[2]); rig.root.quaternion.setFromAxisAngle(Y, PI); rig.root.updateMatrixWorld(true); const shove = window_(x, h.hit - 0.03, h.hit + 0.17, 0.05, 0.07); rig.sampleClip('run', RUN.at + x - h.hit + 0.12, { inPlace: true }); rig.nudge('Spine1', { pitch: 4 + 9 * shove }); rig.nudge('Spine', { pitch: 5 * shove });      // (round 2: her weight goes into the bar before the door gives)
    const look = [0, 1.45, h.hip[2] - 4]; rig.lookAt(rig.worldToChar(_v.set(look[0] + O[0], look[1] + O[1], look[2] + O[2])), { weight: 0.8, neckShare: 0.45 });
    const k = window_(x, h.hit - 0.13, h.hit + 0.2, 0.11, 0.09); if (k > 0.001) { const a = rig.snapshot(snapA.way || undefined); snapA.way = a;
      for (const [sd, lx] of [['L', -0.66], ['R', -0.3]]) { const t = _v.set(lx, 1.0, 0.09).applyAxisAngle(Y, W.leaf.rotation.y).add(W.leaf.position).toArray(); puppetArm(her, sd, { w: t, point: 'palm', pointPose: flat(0.2), heading: sd === 'L' ? -6 : 6, pitch: 72, roll: 0, pole: [sd === 'L' ? 0.8 : -0.8, -0.7, -0.2], hang: 0, clav: [8, 4] }, O, flat(0.2)); }
      const b = rig.snapshot(snapB.way || undefined); snapB.way = b; rig.mix(a, b, sm(k)); }
    if (her._eyes) her._eyes(tau, { look: add3(look, O), gaze: add3(look, O), eye }); };

  // ---- the four, posed ---------------------------------------------------------------------------------------------------------------------------------------
  let e5 = null;      // v11 end5 arch: the four builders of src/film/end5/ (bound at the foot of this function)
  const TT = { td: 0, th: 0 }, now = { body0: { q: new THREE.Quaternion(), p: V(), on: 0 }, hisL: V(), herR: V(), hisN: V(), herN: V(), herHead: V(), hisHead: V(), herChest: V(), gap: 0, gapN: 0 };
  /** Everything at scene time tau (seconds). Before ACT.her the first act poses him and the two (endscene.js); she is posed here whenever she is in the film. */
  const pose = (tau, only = null) => { const td = tau < A.step - 0.55 ? tau : A.step + K.clocks.d(tau), th = tau < A.step - 0.55 ? tau : A.step + K.clocks.s(tau), d = td - A.step; TT.td = td; TT.th = th;
    if (tau < A.her - 1e-9) { poseWay(tau); if (e5) e5.way(tau); return null; }      // v11 end5 arch
    // where she is (for everybody's eyes) before anybody is posed: her run's own place, or her pelvis' later
    { const hr = td < T ? runAt(td) : null, r = hr || herRoot(Math.min(td, A.step + 0.5)); herHead.p = d < A.D.drop ? [hr ? r.x : MX * r.x, (td < T ? 1.5 : 1.52) * sS + (td >= A.up[0] ? 0.27 * sS * sm((td - A.up[0]) / (A.up[1] - A.up[0])) : 0), r.z - (td < T ? 0.1 : 0.05)] : [DV.x, Math.max(0.3, key(d, [[A.D.drop, 1.5], [A.D.land, 1.0], [A.D.leap, 1.3], [A.D.chest, 0.34]])), key(d, [[A.D.drop, 2.45], [A.D.run, 2.2], [A.D.leap, 0.7], [A.D.reach, -0.12]])]; }
    const hd = poseHero(tau, th), heroHead = hero.rig.worldPos('Head', V()); handPointW(hero.rig, 'L', 'middleTip', now.hisL); handPointW(hero.rig, 'L', 'middleTip', now.hisN, NOM_HIS); heroHead.y += 0.07 * sH; const heroAt = [heroHead.x - O[0], heroHead.y - O[1], heroHead.z - O[2]];
    const Dk = poseDeck(tau, td, heroAt), { sh, gl, gr } = Dk;
    // ---- ovL and ovR: bodies ----
    puppet(gA, mir(gl), O); puppet(gB, mir(gr), O);
    // ---- she ----
    if (d < A.D.land && sh.root) { const _s = sh._, vis = sh.look === 'visor' ? shellAt(gB.rig, 'visor', V()).toArray().map((x, i) => x - O[i]) : null, B = { ...sh, look: vis ? mx3(vis) : sh.look };
      puppet(her, mir(B), O);
      if (Dk.runR && td < T + 0.1) { const rig = her.rig, a = rig.snapshot(snapA.her || undefined); snapA.her = a; const pr = rig.root.position.clone(), qr = rig.root.quaternion.clone(); poseRun(td, heroAt); const b = rig.snapshot(snapB.her || undefined); snapB.her = b; const w = sm((td - (T - 0.05)) / 0.15); rig.mix(b, a, w); rig.root.position.lerp(pr, w); rig.root.quaternion.slerp(qr, w); rig.root.updateMatrixWorld(true); }
      if (her._eyes && sh.eye) her._eyes(tau, { look: add3(vis || mx3(sh.look), O), gaze: add3(vis || mx3(sh.look), O), eye: sh.eye });
    } else if (d < A.D.drop && Dk.runR) { if (her._eyes) her._eyes(tau, { look: add3(heroAt, O), gaze: add3(heroAt, O), eye: { ...EYE(), open: 1.2, brightness: 1.2, squint: 0, still: 0.4, lid: [0, -0.25], extra: { eyeDistress: 0.7 } } }); }
    contacts(tau, td, th, Dk, heroAt);
    // v11 r3 end3, round 2 (the craft watcher's finding 2: "the moment she breaks free is a jump ... two sharp copies of her, one lying in the arms and one standing"):
    // from D.drop to D.land she is BOTH: the pose she had in the arms (stopped at the instant they opened) and the falling one, mixed; her pelvis is the falling one's.
    const relU = clamp((d - A.D.drop) / (A.D.land - A.D.drop)); let relA = null, relP = null, relQ = null;
    if (d >= A.D.drop && relU < 1 && sh.root) { relA = her.rig.snapshot(snapA.rel || undefined); snapA.rel = relA; relP = her.rig.root.position.clone(); relQ = her.rig.root.quaternion.clone(); }
    if (d >= A.D.drop) { const Fh = freeHer(d), B = Fh.B, D = A.D, pushK0 = herHandAt((tau - HX) * 24, NOM_HER).pushK, _c = (B.clavR = [B.clavR[0] + 9 * pushK0, B.clavR[1] - 2 * pushK0]), run = window_(d, D.run - 0.05, D.leap + 0.05, 0.1, 0.1), lying = Fh.lying, down = Fh.down, n = Fh.n;
      // her feet: a crouch as she lands; three strides; trailing in the air; toes on the grating
      const cq = Math.cos(PI), plant = (p, lift = 0) => ({ w: [p[0], lift, p[1]], yaw: PI });
      const sStr = DV.strides, footAt = sg => { let p = sg > 0 ? DV.plant.L : DV.plant.R, pt = 0, lift = 0; for (const [t0, t1, fx, fz, s2] of sStr) { if (s2 !== sg) continue; if (d >= t1) { p = [fx, fz]; continue; } if (d > t0) { const u = (d - t0) / (t1 - t0), e = ease.inOut(u); p = [lerp(p[0], fx, e), lerp(p[1], fz, e)]; lift = 0.16 * Math.sin(PI * u); pt = -30 * Math.sin(PI * u) * (1 - u); } break; } return { p, lift, pt }; };
      const fL = footAt(1), fR = footAt(-1), airL = sm((d - D.leap) / 0.1), airR = sm((d - D.leap + 0.16) / 0.12);
      const flatPt = Fh.tip / DEG; puppet(her, { ...B, legL: { w: [fL.p[0], fL.lift, fL.p[1]], yaw: PI, pitch: fL.pt + flatPt }, legR: { w: [fR.p[0], fR.lift, fR.p[1]], yaw: PI, pitch: fR.pt + flatPt }, look: lookAtHim(heroAt), lookW: 1, neckShare: 0.5, armL: { hang: 1 }, armR: { hang: 1 } }, O);
      const rig = her.rig, tC = p => rig.worldToChar(_v.set(p[0] + O[0], p[1] + O[1], p[2] + O[2])).toArray();
      // (legs again, in her own space once she has left the deck: they trail, then lie)
      const trail = (sg, k) => [sg * (0.1 + 0.05 * down), 0.02 + 0.1 * (1 - down) * (0.6 + 0.4 * n(k)), -0.06 - 0.1 * (1 - down)];
      const P2 = {}; for (const [sd, sg, f, air] of [['L', 1, fL, airL], ['R', -1, fR, airR]]) { const cw = tC([f.p[0], f.lift, f.p[1]]), ca = trail(sg, sd === 'L' ? 3 : 5), u = air; P2['leg' + sd] = { foot: [lerp(cw[0], ca[0], u), lerp(cw[1], ca[1], u), lerp(cw[2], ca[2], u)], yaw: 6 + 10 * down, pitch: lerp(f.pt + flatPt, -62, u), pole: [sg * (0.1 + 0.16 * down), 0, 1] }; }
      // her arms: pumping as she runs; both thrown forward as she leaves the deck; the left comes down on the nosing and holds; the right goes out over the drop, at him
      const pump = Math.sin((d - D.run) * 2 * PI / 0.52), thr = sm((d - D.leap + 0.1) / 0.26), ext = sm((d - D.chest + 0.14) / (D.reach - D.chest + 0.14)), HH = herHandAt((tau - HX) * 24, mixHand(HAND.relaxed, SPLAY, lerp(0.3, 0.9, ext))), kb = (tau - c('below')) * 24, sB = sm(kb / 11) * (0.94 + 0.06 * Math.sin(kb * 1.25)), _hb = sB > 0 ? (HH.hand = mixHand(HH.hand, STRETCH, sB), HH.pushK = Math.max(HH.pushK, sB), HH.drop *= 1 - sB, HH.hang *= 1 - 0.8 * sB) : 0,      /* round 3, the heart watcher: "after the miss she is a statue, and it is the last time her face is on the screen": in `below`, on the SCREEN's time (kb = frames into it), her hanging hand opens and goes down after him ONCE MORE, to the end of her arm (by its eleventh frame), and is not pulled back; her head follows him down; in the last twelve frames her wide eyes sink to lowered lids */
        tremble = (0.0013 * Math.sin(tau * 44) + 0.0009 * Math.sin(tau * 71 + 1)) * sm((d - D.reach) / 0.2) * (HH.trem !== undefined ? 0.4 + HH.trem : 0.4) * (1 - HH.hang);
      const hsh = hero.rig.worldPos('LeftArm', V()), target = [hsh.x - O[0], hsh.y - O[1], hsh.z - O[2]], sho = rig.worldPos('RightArm', V()), shl = [sho.x - O[0], sho.y - O[1], sho.z - O[2]], dirT = sub3(target, shl), dl = Math.hypot(dirT[0], dirT[1], dirT[2]) || 1, armLen = (DIM.upperArm + DIM.foreArm) * sS, handLen = handPointW(rig, 'R', 'middleTip', V(), NOM_HER).distanceTo(rig.worldPos('RightHand', V())), extX = Math.max(ext, ramp(tau, REACH_X.her[0], REACH_X.her[1])), wl = armLen * lerp(0.72, 0.994 + 0.0055 * HH.pushK, extX),      /* (round 3: at his SHOULDER, along the one line; to her arm's full length on the screen's time; her last push is the last hundredth of it) */ sway = HH.hang * 0.009 * Math.sin(tau * 5.2), wristT = [shl[0] + dirT[0] / dl * wl + 0.6 * sway, shl[1] + dirT[1] / dl * wl + tremble - HH.drop + 0.4 * sway, shl[2] + dirT[2] / dl * wl + sway];      // (her fingers never nearer his than DV.gap: she is that much too late)
      const fwdArm = sg => [sg * 0.17, 1.5, 0.5], runArm = sg => [sg * 0.2, 1.08 + 0.1 * sg * pump, 0.14 + 0.2 * sg * pump];
      // (round 2: as she throws her arms forward their turn goes over with them: the left hand jumped 6 cm in one twelfth of a frame)
      const e3 = sm(thr * 4), aR = thr > 0.001 ? { c: (() => { const a = runArm(-1), b = fwdArm(-1), w = tC(wristT), u = thr, e = sm(extX * 1.6); return [lerp(lerp(a[0], b[0], u), w[0], e), lerp(lerp(a[1], b[1], u), w[1], e), lerp(lerp(a[2], b[2], u), w[2], e)]; })(), heading: lerp(10, 6 - 4 * ext, e3), pitch: lerp(30, lerp(10, 2, ext), e3), roll: lerp(60, lerp(30, 16, ext), e3), pole: [lerp(-0.7, -0.5, e3), lerp(-0.6, -0.2, e3), lerp(-0.6, -1, e3)], twist: lerp(0.85, 0.7, e3) } : { c: runArm(-1), heading: 10, pitch: 30, roll: 60, pole: [-0.7, -0.6, -0.6] };
      const nose = [x_(0.3, DV.x - 0.2), 0.012, 0.03], aL = thr > 0.001 ? { c: (() => { const a = runArm(1), b = fwdArm(1), w = tC([DV.x - 0.24, 0.02, 0.055]), u = thr, e = sm((d - D.chest + 0.1) / 0.3); return [lerp(lerp(a[0], b[0], u), w[0], e), lerp(lerp(a[1], b[1], u), w[1], e), lerp(lerp(a[2], b[2], u), w[2], e)]; })(), point: 'palm', heading: lerp(-10, -8, e3), pitch: lerp(30, lerp(10, -4, down), e3), roll: lerp(60, lerp(30, 4, down), e3), pole: [lerp(0.7, 0.9, e3), lerp(-0.6, 0.3, e3), lerp(-0.6, -0.5, e3)], twist: 0.7 } : { c: runArm(1), point: 'palm', heading: -10, pitch: 30, roll: 60, pole: [0.7, -0.6, -0.6] };
      P2.armR = { target: aR.c, point: 'wrist', heading: aR.heading, pitch: aR.pitch, roll: aR.roll, pole: aR.pole, twist: aR.twist ?? 0.85, hang: 0 };
      // (her hand lies along the line to his: fingers at his fingers, the palm down and a little to him)
      if (extX > 0.001) { const qa = rig.handQuat('R', { heading: aR.heading, pitch: aR.pitch, roll: aR.roll }), qw = handQuatW('R', V().set(dirT[0] / dl, dirT[1] / dl - 0.3 * HH.hang, dirT[2] / dl).normalize(), V().set(0.25, 1, 0.1)), qc = new THREE.Quaternion().copy(rig.root.quaternion).invert().multiply(qw); P2.armR.quat = qa.slerp(qc, sm(extX * 1.5)); } P2.armL = { target: aL.c, point: aL.point || 'wrist', heading: aL.heading, pitch: aL.pitch, roll: aL.roll, pole: aL.pole, twist: 0.8, hang: 0 };
      // v11 owner18 end4: her left hand comes down FLAT on the nosing and stays on it (it was hooked over the lip: LIP_FLAT above); it comes from above (0.07 m over
      //  its place half way), open, and whatever of it would be under the steel on a frame lifts the whole hand by that much (below, after the pose)
      const hookK = sm((d - D.chest + 0.16) / 0.24) /* (look 1: it was still on its fingertips as her chest came down: the hand is down flat 0.1 s BEFORE her chest now: it takes her weight; it was (d - D.chest + 0.06) / 0.26) */; if (hookK > 0.001) { const L_ = LIP_FLAT, fd = V().set(L_.dir[0], L_.dir[1], L_.dir[2]).normalize(), wc = tC([DV.x + L_.x, L_.y + 0.28 * hookK * (1 - hookK) * (1 - hookK), L_.z]), qa = rig.handQuat('L', { heading: aL.heading, pitch: aL.pitch, roll: aL.roll }), qc = new THREE.Quaternion().copy(rig.root.quaternion).invert().multiply(handQuatW('L', fd, V().set(0, 1, 0)));
        P2.armL = { target: [lerp(aL.c[0], wc[0], hookK), lerp(aL.c[1], wc[1], hookK), lerp(aL.c[2], wc[2], hookK)], point: 'palm', quat: qa.slerp(qc, sm(hookK * 1.4)), pole: rig.worldDirToChar(_v.set(0.25, 0.5, 1)).toArray(), twist: 0.8, hang: 0 }; }
      P2.handR = HH.hand; P2.handL = mixHand(mixHand(HAND.relaxed, SPLAY, sm(thr * 2)), PRESS, sm(hookK * 1.25 - 0.25));
      rig.apply(P2); rig.lookAt(rig.worldToChar(_v.set(heroAt[0] + O[0], heroAt[1] + O[1], heroAt[2] + O[2])), { weight: 1, neckShare: 0.5, limitUp: 60, limitDown: 70 });
      const sinkB = sm(kb / 38), lidB = sm((kb - 30) / 13); if (sinkB > 0) { rig.nudge('Neck', { pitch: 3 * sinkB }); rig.nudge('Head', { pitch: 5 * sinkB + 3 * lidB, roll: -3 * sinkB }); }
      // v11 owner18 end4: NO PART OF HER ARMS GOES THROUGH THE DECK. Measured before (lab/v11/fix/end4/work/hand_base.txt), as her chest comes down: her right hand 25 cm
      //  UNDER the top of the deck and its forearm 8, her left hand 23 cm and its forearm 8, for five frames (the last of `dive`, the first of `reach`): the arms were led
      //  in a straight line from where she threw them to where they end, through the steel. Now, after the pose: how far the skin of a hand or a forearm is under the
      //  deck (underDeck: over the deck nothing is lower than LIP_FLAT.clear; beyond the edge the limit falls away, three in one), and the arm is solved again with its
      //  wrist that much higher, the hand keeping its own turn in the world (liftArm; twice, the second for what the first left).
      if (thr > 0.5 && !(globalThis.__end4 && globalThis.__end4.noLift)) { now.lift = { L: liftArm(rig, 'L', O), R: liftArm(rig, 'R', O) }; }
      // (no toe goes through the grating: a foot whose lowest point has come under the deck is lifted by that much)
      for (const [S, N] of [['L', 'Left'], ['R', 'Right']]) { const low = lowestOf(rig, new RegExp('^' + N + '(Foot|ToeBase|Toe_End)$')) - O[1]; if (low < -0.0005) { const an = rig.worldPos(N + 'Foot', V()); an.y -= low; rig.ikLeg(S, an, V().set(0, 0.25, -1)); } }
      // (round 3) HIS left arm, up the line to her shoulder: to within DV.gap of her fingertips (where they would be with the hand open), and no further than its own length
      { const wA = ramp(tau, REACH_X.his[0], REACH_X.his[1]) * (1 - ramp(tau, REACH_X.off[0], REACH_X.off[1])); if (wA > 0.001) { const hr = hero.rig, hs = hr.worldPos('LeftArm', V()), ss = rig.worldPos('RightArm', V()), u = ss.clone().sub(hs), D = u.length() || 1; u.multiplyScalar(1 / D);
          const herTip = handPointW(rig, 'R', 'middleTip', V(), NOM_HER).distanceTo(ss), hisHand = handPointW(hr, 'L', 'middleTip', V(), NOM_HIS).distanceTo(hr.worldPos('LeftHand', V())), hisArm = (DIM.upperArm + DIM.foreArm) * sH, wl2 = clamp(D - herTip - DV.gap - hisHand - 0.004 * pushK0, hisArm * 0.45, hisArm * 0.9985), wp = hs.clone().addScaledVector(u, wl2);
          const before = hr.snapshot(snapA.line || undefined); snapA.line = before; puppetArm(hero, 'L', { w: [wp.x - O[0], wp.y - O[1], wp.z - O[2]], point: 'wrist', quat: handQuatW('L', u, V().set(-0.55, 0.2, -0.8)), poleW: [0.7, -0.5, -0.5], twist: 0.8, hang: 0 }, O); const aft = hr.snapshot(snapB.line || undefined); snapB.line = aft; hr.mix(before, aft, sm(wA)); hr.root.updateMatrixWorld(true); } }
      if (her._eyes) her._eyes(tau, { look: add3(heroAt, O), gaze: add3(heroAt, O), eye: { ...EYE(), open: lerp(1.3, 0.92, lidB), brightness: lerp(1.25, 1.02, lidB), squint: 0, still: 0.3, flicker: 0.1 * (1 - lidB), lid: [0.4 * lidB, -0.2], extra: { eyeShock: 0.8 * (1 - 0.5 * sm((d - D.reach) / 1.5)) * (1 - lidB), eyeDistress: 0.5 + 0.5 * sm((d - D.reach) / 1.0) } } });
      if (relA) { const b2 = rig.snapshot(snapB.rel || undefined); snapB.rel = b2; const w = sm(relU * 1.15), p1 = rig.root.position.clone(), q1 = rig.root.quaternion.clone(); rig.mix(relA, b2, w); rig.root.position.copy(relP).lerp(p1, w); rig.root.quaternion.copy(relQ).slerp(q1, w); rig.root.updateMatrixWorld(true);
        // (her pelvis is where the fall says, whatever the mix of the two roots made of it)
        const hp = rig.worldPos('Hips', V()), want = V().set(Fh.x + O[0], lerp(H0[1], Fh.y, sm(relU * 1.6)) + O[1], Fh.z + O[2]); rig.root.position.add(want.sub(hp)); rig.root.updateMatrixWorld(true); }
    }
    her.rig.root.visible = sh.visible !== false;
    after(tau, td, Dk);
    for (const [a, B] of [[gA, gl], [gB, gr]]) if (a._eyes) a._eyes(tau, { look: add3(mx3(B.look), O), gaze: add3(mx3(B.look), O), eye: B.eye });
    if (e5) e5.pose({ tau, td, th, d, old: { hd, Dk } });      // v11 end5 arch: each builder poses again the figures it owns (after today's acting, before the lenses are told where the hands and heads are)
    // what the lenses want to know
    handPointW(hero.rig, 'L', 'middleTip', now.hisL); handPointW(her.rig, 'R', 'middleTip', now.herR); handPointW(hero.rig, 'L', 'middleTip', now.hisN, NOM_HIS); handPointW(her.rig, 'R', 'middleTip', now.herN, NOM_HER); now.gapN = now.hisN.distanceTo(now.herN); her.rig.worldPos('Head', now.herHead); hero.rig.worldPos('Head', now.hisHead); her.rig.worldPos('Spine2', now.herChest); now.gap = now.hisL.distanceTo(now.herR);
    return { td, th, d, hd, Dk }; };
  const x_ = (u, v) => v, lookAtHim = h => h;

  // ---- hands on bodies: after all four stand --------------------------------------------------------------------------------------------------------------------
  const contacts = (tau, td, th, Dk, heroAt) => { const d = td - A.step, rs = her.rig, rl = gA.rig, rr = gB.rig, Ow = V().set(O[0], O[1], O[2]), toL = v => [v.x - O[0], v.y - O[1], v.z - O[2]], sh = Dk.sh._ || null;
    if (d >= A.D.land) { return; }
    // v11 r3 end3, round 2 (the craft watcher's findings 6 and 13): a hand that is given a place takes the hanging arm's own numbers with it (it jumped 6 to 10 cm when it
    // was first asked: the arm it hung as and the arm it was led from were two arms); and the forearm that bars her is laid BEFORE she is there (it came up in one
    // twelfth of a frame, 42 cm, because nothing was laid until the fight began)
    const hangOf = a => ({ swing: (a && a.swing) ?? 0, out: (a && a.out) ?? 12, bend: (a && a.bend) ?? 18 }), gl_ = Dk.gl, gr_ = Dk.gr;
    const fr = 0.052 * sG;      // a guard's forearm: how thick (its axis this far off what it lies on)
    let _trunk = null; const trunk = () => _trunk || (_trunk = trunkPoints(rs));      // her shell as she is posed now (a few hundred points of it)
    // gl's arms are laid on her twice: once so that her own hands can find them, and again when her arms (and with them the plate of her chest) are where they will be
    const layArms = () => {
    // (1) gl's left forearm across her chest: from just before she is stopped until she is out under it
    { const w = window_(td, T - 0.22, A.out + 0.02, 0.16, 0.1); if (w > 0.001) { const pre = 1 - sm((td - (T - 0.12)) / 0.12),      /* round 2: it comes up in the four frames before she is there, in `catch`, where it is seen to */ n = boneDir(rs, 'Spine2', [0, 0, 1], V()), up = boneDir(rs, 'Spine2', [0, 1, 0], V()), fo = 0.3 * sm(sh ? sh.over : 0), cl = shellAt(rs, 'collar' + SD.L, V()).lerp(shellAt(rs, 'ribF' + SD.L, V()), fo), cr = shellAt(rs, 'collar' + SD.R, V()).lerp(shellAt(rs, 'ribF' + SD.R, V()), fo), lift = 0.02 * sS * (1 - fo);
        // (before she is there the arm is held where her chest will be: on the line she runs)
        const a0 = V().set(MX * -0.14 + O[0], 1.3 * sS + O[1], 3.5 - 0.2 + O[2]), b0 = V().set(MX * 0.14 + O[0], 1.29 * sS + O[1], 3.5 - 0.22 + O[2]);
        const Aa = cl.clone().addScaledVector(n, fr + 0.002).addScaledVector(up, lift).lerp(a0, pre), Bb = cr.clone().addScaledVector(n, fr + 0.002).addScaledVector(up, lift).lerp(b0, pre), back = n.clone().lerp(V().set(0, 0, -1), pre).normalize();
        // (round 2, after the final frames: the arm held in the air and the arm laid on her were SWITCHED at one instant, 8.6 cm of its hand in no time: they are mixed now)
        const kl = sm((0.72 - pre) / 0.44), bar = kl < 1 ? barArm(rl, SD.L, Aa.clone(), Bb.clone(), back, O, { kMin: -0.2, kMax: 0.22 }) : null, lay = kl > 0 ? layForearm(rl, SD.L, Aa, Bb, back, n, trunk(), fr + 0.0008, O, { kMin: -0.2, kMax: 0.22, maxShift: 0.12 }) : null, arm = !lay ? bar : !bar ? lay : mixArm(bar, lay, kl); puppetArm(gA, SD.L, { ...arm, hang: 1 - sm(w), ...hangOf(gl_.armL), clav: [10 * w, 6 * w] }, O, mixHand(HAND.relaxed, HAND.fist, 0.5 * w)); } }
    // (4) gl's arms round her from behind, under her arms: its elbows at her sides, its forearms across her ribs, one over the other; and she is lifted
    { const w = ramp(td, A.wrap - 0.2, A.wrap) * (1 - ramp(d, A.D.shove + 0.02, A.D.drop)); if (w > 0.001) { const n = boneDir(rs, 'Spine1', [0, 0, 1], V()), side = boneDir(rs, 'Spine1', [MX, 0, 0], V()), up = boneDir(rs, 'Spine1', [0, 1, 0], V()), slip = ramp(d, A.D.shove - 0.05, A.D.drop) * 0.3 * sS, k = sm(w);
        // (a line for each forearm: from her flank on its own side, clear of it by the forearm's thickness, to the front of her ribs on the other side)
        const line = (dy, sgn) => { const fl = shellAt(rs, 'rib' + (sgn > 0 ? SD.R : SD.L), V()).addScaledVector(side, -sgn * (fr + 0.004)).addScaledVector(n, 0.03 * sS).addScaledVector(up, dy + slip), fn = shellAt(rs, 'ribF', V()).addScaledVector(n, fr + 0.004).addScaledVector(side, sgn * 0.075 * sS).addScaledVector(up, dy + slip); return [fl, fn, n.clone().addScaledVector(side, -sgn).normalize()]; };
        const [a1, b1, o1] = line(0.03 * sS, 1), [a2, b2, o2] = line(-0.05 * sS, -1), ar = layForearm(rl, SD.R, a1, b1, n, o1, trunk(), fr + 0.0008, O, { kMin: -0.3, kMax: 0.3, maxShift: 0.12 }), al = layForearm(rl, SD.L, a2, b2, n, o2, trunk(), fr + 0.0008, O, { kMin: -0.3, kMax: 0.3, maxShift: 0.12 });
        puppetArm(gA, SD.R, { ...ar, hang: 1 - k, ...hangOf(gl_.armR), clav: [14 * k, 2 * k] }, O, mixHand(HAND.relaxed, HAND.fist, 0.45 * k)); puppetArm(gA, SD.L, { ...al, hang: 1 - k, ...hangOf(gl_.armL), clav: [14 * k, 2 * k] }, O, mixHand(HAND.relaxed, HAND.fist, 0.6 * k)); } }
    };
    layArms(); if (!sh) return;      // (before she is stopped there is nothing else to lay)
    // (3) her arms in the fight (her own space, as written; then the places they go for)
    { const P = {}, n = sh.n, tC = p => { const c = rs.worldToChar(_v.set(p[0] + O[0], p[1] + O[1], p[2] + O[2])).toArray(); return [MX * c[0], c[1], c[2]]; }, reach = sh.reach;
      // her left: on the arm that bars her (pushing it down); at him; back for the blow; in the visor; at him, and it stays
      const barW = window_(td, T + 0.1, A.duck + 0.1, 0.12, 0.15), onBar = rl.worldPos(SN.L + 'ForeArm', V()).lerp(rl.worldPos(SN.L + 'Hand', V()), 0.35).add(V().set(0, 0.06 * sG, 0)), lw = [0.2 + 0.05 * n(5), 1.16, 0.3];
      let wl = lw, hd = -18, pt = 12, rl2 = 20, pole = [0.8, -0.6, -0.3], hand = open(0.6); const mixc = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
      if (barW > 0) { const bw = barW * (1 - 0.92 * sh.ovr); wl = mixc(wl, tC(toL(onBar)), sm(bw)); pt = lerp(pt, -30, bw); rl2 = lerp(rl2, 0, bw); hand = mixHand(hand, claw(0.55), bw); }
      let qReach = null; if (reach > 0) { const shL = rs.worldPos(SN.L + 'Arm', V()), him = V().set(heroAt[0] + O[0], heroAt[1] + 0.12 + 0.12 * sh.lng + O[1], heroAt[2] + O[2]), grasp = 1 /* v11 owner12 end3: the owner: "she's like dancing with her hand": the reaching arm pumped in and out 2.3 times a second with the hand opening and shutting (0.5 + 0.5 * Math.sin(td * 14.5)): it is at full stretch now, the hand open, and stays */, alive = 1 - 0.75 * sh.still,
          // (SHE REACHES FOR HIM AND HAS NOTHING: the arm goes out to its end and is snatched a little back, 2.3 times a second, the hand wide open at the end of each
          //  reach and clawing shut as it comes back; when she is still it stays out, open, and does not move)
          dir = him.sub(shL).normalize().add(V().set(0.04 * n(12) * alive, 0.12 * n(13) * alive, 0)).normalize(), wW = shL.clone().addScaledVector(dir, (DIM.upperArm + DIM.foreArm) * sS * lerp(lerp(lerp(0.8, 0.995, sm(grasp)), 0.965, sh.still), 0.999, sm(Math.max(sh.lng, sh.drive * (0.6 + 0.4 * sm(grasp)))))), far = tC(toL(wW)); wl = mixc(wl, far, sm(reach)); pole = [0.6, -0.8, -0.2]; hand = mixHand(hand, mixHand(mixHand(claw(0.5), SPLAY, sm(grasp)), mixHand(SPLAY, HAND.relaxed, 0.4), sh.still), 0.95 * reach);
        qReach = new THREE.Quaternion().copy(rs.root.quaternion).invert().multiply(handQuatW(SD.L, dir, V().set(MX * -0.3, 1, 0))); }
      if (sh.wind > 0) { wl = mixc(wl, [0.42, 1.36, -0.16], sm(sh.wind)); hd = lerp(hd, 40, sh.wind); pt = lerp(pt, 50, sh.wind); rl2 = lerp(rl2, 70, sh.wind); hand = mixHand(hand, HAND.fist, sh.wind); /* v11 owner10 end3: she draws back a FIST (it was a flat hand) */ pole = [0.9, -0.2, -0.6]; }
      const strikeW = window_(td, A.strike - 0.09, A.strike + 0.16, 0.085, 0.14);
      P.armL = { target: wl, point: 'wrist', heading: hd, pitch: pt, roll: rl2, pole, twist: 0.8, hang: 0 }; P.handL = hand; if (reach > 0) { const cr = Math.max(0, reach - sh.ovr); P.clavL = { fwd: 12 * cr + 10 * sh.lng + 8 * sh.drive, up: 8 * cr + 3 * sh.lng }; }      // (over the arm that bars her she reaches with the arm alone: her shoulder stays under it)
      // her right: thrown forward as she is stopped; held by the two hands (it pulls against them); when it is free it shoves at what holds her
      const held = Math.max(ramp(td, A.grab - 0.1, A.grab + 0.1) * (1 - ramp(td, A.tear, A.tear + 0.15)), ramp(td, A.front[1] - 0.15, A.front[1] + 0.1)), rw = [-0.24 + 0.04 * n(7), 1.1 + 0.04 * n(8), 0.26];
      const faced = ramp(td, A.haul[0], A.haul[1]) * (1 - sh.turn2), pullW = lerp(0, 1, held), pulled = [lerp(-0.42, -0.16, faced), 1.2 - 0.06 * sh.over, lerp(0.04 - 0.1 * sh.lunge + 0.2 * sh.lifted, 0.4, faced)], onWaist = sh.lifted > 0 ? tC(toL(rl.worldPos(SN.R + 'ForeArm', V()).lerp(rl.worldPos(SN.R + 'Hand', V()), 0.4))) : rw;
      let wr = mixc(rw, pulled, sm(pullW)); wr = mixc(wr, [onWaist[0] - 0.02, onWaist[1] + 0.04, onWaist[2] + 0.05], sm(sh.lifted) * (1 - sh.feetUp * 0.5) * (1 - ramp(td, A.front[1] - 0.2, A.front[1])));
      P.armR = { target: wr, point: 'wrist', heading: lerp(14, 60, pullW) * (1 - sh.lifted), pitch: lerp(18, -10, pullW) - 30 * sh.lifted, roll: lerp(24, 60, pullW), pole: [-0.8, -0.5, -0.4], twist: 0.8, hang: 0 }; P.handR = mixHand(claw(0.35 + 0.2 * n(10)), open(0.7), 0.6 * held);
      const P2 = mirP(P); if (qReach && sh.wind < 0.5) P2['arm' + SD.L].quat = rs.handQuat(SD.L, P2['arm' + SD.L]).slerp(qReach, sm(reach));
      // (round 2: at the blow her arms go from the run's to the fight's in three frames: they are thrown, they do not change in one twelfth of a frame)
      if (td < T + 0.08) { const b4 = rs.snapshot(snapA.arms || undefined); snapA.arms = b4; rs.apply(P2); const af = rs.snapshot(snapB.arms || undefined); snapB.arms = af; rs.mix(b4, af, sm((td - (T - 0.05)) / 0.13)); } else
      rs.apply(P2);
      // the blow: the heel of her left hand in gr's glass (a point of its head, wherever the blow has thrown it)
      if (strikeW > 0.001) { const v = shellAt(rr, 'visor', V(), 0.004), nn = boneDir(rr, 'Head', [0, 0, 1], V()), up = boneDir(rr, 'Head', [0, 1, 0], V()), q = handQuatW(SD.L, nn.clone().negate(), up), before = rs.snapshot();      // v11 owner10 end3: the owner: "fix the way she's punching": it was the heel of an open hand laid up the glass; it is a FIST now, the forearm behind it, driven straight into the visor
        puppetArm(her, SD.L, { w: v.addScaledVector(nn, 0.045).sub(Ow).toArray(), point: 'palm', quat: q, poleW: mx3([0.5, -0.5, 0.4]), twist: 0.8, hang: 0, clav: [16, 6] }, O, HAND.fist); const hit = rs.snapshot(); rs.mix(before, hit, sm(strikeW)); } }
    _trunk = null; layArms();
    // (2) gr's two hands on her right upper arm: from the grab until her arm tears free; and again when it has come back to her
    { const w = Math.max(ramp(td, A.grab - 0.22, A.grab) * (1 - ramp(td, A.tear - 0.03, A.tear + 0.1)), ramp(td, A.front[1] - 0.22, A.front[1] + 0.06) * (1 - ramp(d, A.D.shove - 0.04, A.D.shove + 0.05))), one = ramp(td, A.haul[0] + 0.05, A.haul[0] + 0.22) * (1 - ramp(td, A.front[1] - 0.2, A.front[1])); if (w > 0.001) { const R = shellHer.arm[SD.R];
        const f1 = holdFrame(rs, SN.R + 'Arm', R, 0.36, 0.5), f2 = holdFrame(rs, SN.R + 'Arm', R, 0.74, -0.5), T1 = holdHand(rr, SD.L, R, sS, 0.36, 0.5, 'a'), T2 = holdHand(rr, SD.R, R, sS, 0.74, -0.5, 'b');
        const off = (f, k) => f.P.clone().addScaledVector(f.nr, 0.12 * (1 - k)).sub(Ow).toArray(), k1 = sm(w), k2 = sm(w) * (1 - one);
        puppetArm(gB, SD.L, { w: off(f1, k1), point: 'palm', pointPose: T1, quat: f1.q, poleW: mx3([0.4, -0.8, -0.4]), twist: 0.85, hang: 1 - k1, ...hangOf(gr_.armL) }, O, mixHand(gr_.handL || HAND.relaxed, T1, k1));
        puppetArm(gB, SD.R, { w: off(f2, k2), point: 'palm', pointPose: T2, quat: f2.q, poleW: mx3([0.5, -0.8, 0.2]), twist: 0.85, hang: 1 - k2, ...hangOf(gr_.armR) }, O, mixHand(gr_.handR || HAND.relaxed, T2, k2)); } }
    // ... struck, gr's right hand goes to its glass
    { const w = 0 * pulse(td, A.strike + 0.05, 0.16, 0.85);      // v11 owner12 end3: the owner: "the way he holds his head after she punches him": it does NOT clutch its glass any more
      if (w > 0.001) { const v = shellAt(rr, 'visor', V(), 0.03).sub(Ow).toArray(); puppetArm(gB, SD.R, { w: v, point: 'palm', quat: handQuatW(SD.R, boneDir(rr, 'Head', [MX * 0.3, 1, 0], V()), boneDir(rr, 'Head', [0, 0, 1], V())), poleW: mx3([0.8, -0.5, 0.2]), hang: 1 - sm(w), ...hangOf(gr_.armR) }, O, mixHand(gr_.handR || HAND.relaxed, open(0.5), sm(w))); } }
    // (5) she is out from under its arm: gl comes round after her with both hands, at her shoulders, and they close on nothing (round 2, the craft watcher's finding 7: it
    //     stood with both arms held out and down, a rest pose, while she was hauled away from it)
    { const w = gl_._chase || 0; if (w > 0.001) { const c0 = rs.worldPos('Spine2', V()), from = rl.worldPos('Spine2', V()), dir = c0.clone().sub(from); dir.y = 0; const dist = dir.length() || 1; dir.multiplyScalar(1 / dist); const side = V().crossVectors(Y, dir), far = Math.min(dist - 0.19 * sS, 0.6 * sG), grasp = 0.5 + 0.5 * Math.sin(td * 13);
        for (const [S2, sg] of [['L', 1], ['R', -1]]) { const p = from.clone().addScaledVector(dir, far * (0.84 + 0.16 * grasp)).addScaledVector(side, sg * 0.13 * sG).add(V().set(0, 0.05 - 0.06 * sg + 0.03 * Math.sin(td * 7 + sg), 0)), wr = MIR ? (S2 === 'L' ? 'R' : 'L') : S2;
          puppetArm(gA, S2, { w: p.sub(Ow).toArray(), point: 'wrist', quat: handQuatW(S2, dir, V().set(0, 1, 0)), twist: 0.8, hang: 1 - sm(w), ...hangOf(gl_['arm' + wr]), clav: [10 * w, 4 * w] }, O, mixHand(gl_['hand' + wr] || HAND.relaxed, mixHand(open(0.85), claw(0.62), sm(grasp)), sm(w))); } } }
    // (6) her two feet on the one that has her arm: they come up, they are set against its hips, and they go
    { const w = sh.feetUp * (1 - ramp(d, A.D.shove + 0.05, A.D.shove + 0.25)); if (w > 0.001) {      /* round 2: her legs come back from the kick in five frames (they did it in one: 0.65 m, 20 m/s at the fastest) */ const hipF = shellAt(rr, 'hipF', V()), nn = boneDir(rr, 'Hips', [0, 0, 1], V()), sd = boneDir(rr, 'Hips', [1, 0, 0], V());
        for (const [S2, sg] of [['L', -1], ['R', 1]]) { const sole = hipF.clone().addScaledVector(sd, sg * 0.085 * sG).addScaledVector(nn, 0.002).add(V().set(0, 0.02, 0)), an = sole.clone().addScaledVector(nn, DIM.ankleHeight * sS * 0.9).add(V().set(0, 0.05 * sS, 0));
          rs.ikLeg(S2, rs.worldPos((S2 === 'L' ? 'Left' : 'Right') + 'Foot', V()).lerp(an, sm(w)), V().set(0, 1, 0.3)); } } }
  };

  // ---- after she is free: the hands of the one that had her (round 2) -------------------------------------------------------------------------------------------
  /** As she falls out of its arms both its hands come down after her shoulders, a hand's length late, and have nothing. Then its one long step, and the arm on the
   *  lens's side goes down and out for the foot she drives off: it is there as the foot leaves, and the hand shuts on air. */
  const after = (tau, td, Dk) => { const d = td - A.step, D = A.D; if (d < D.drop - 0.06 || d > D.run + 0.8) return; const rs = her.rig, rl = gA.rig, Ow = V().set(O[0], O[1], O[2]), gl_ = Dk.gl, hangOf = a => ({ swing: (a && a.swing) ?? 0, out: (a && a.out) ?? 12, bend: (a && a.bend) ?? 18 });
    { const w = window_(d, D.drop - 0.04, D.run + 0.08, 0.1, 0.2); if (w > 0.001) { const c0 = rs.worldPos('Spine2', V()), from = rl.worldPos('Spine2', V()), dir = c0.clone().sub(from), dist = dir.length() || 1; dir.multiplyScalar(1 / dist); const side = V().crossVectors(Y, dir).normalize(), far = Math.max(0.26, Math.min(dist - 0.25 * sS, 0.6 * sG)), grasp = 0.5 + 0.5 * Math.sin(d * 21);
        for (const [S2, sg] of [['L', 1], ['R', -1]]) { const p = from.clone().addScaledVector(dir, far).addScaledVector(side, sg * 0.15 * sG), wr = MIR ? (S2 === 'L' ? 'R' : 'L') : S2;
          puppetArm(gA, S2, { w: p.sub(Ow).toArray(), point: 'wrist', quat: handQuatW(S2, dir, V().set(0, 1, 0.3)), twist: 0.8, hang: 1 - sm(w), ...hangOf(gl_['arm' + wr]), clav: [8 * w, 2 * w] }, O, mixHand(open(0.9), claw(0.7), sm(grasp))); } } }
    { const w = window_(d, D.run, D.run + 0.7, 0.2, 0.28); if (w > 0.001) { const S2 = SD.L, pl = DV.plant.R, go = sm((d - (D.run + 0.26)) / 0.24), shut = sm((d - (D.run + 0.25)) / 0.09), p = V().set(pl[0] + 0.03 + O[0], 0.12 + 0.07 * go + O[1], pl[1] - 0.02 - 0.2 * go + O[2]), sho = rl.worldPos((S2 === 'L' ? 'Left' : 'Right') + 'Arm', V()), dir = p.clone().sub(sho).normalize();
        puppetArm(gA, S2, { w: p.sub(Ow).toArray(), point: 'palm', quat: handQuatW(S2, dir, V().set(0, 1, 0.2)), twist: 0.8, hang: 1 - sm(w), ...hangOf(gl_.armL), clav: [14 * w, -4 * w] }, O, mixHand(mixHand(open(0.9), SPLAY, 0.4), mixHand(HAND.relaxed, HAND.fist, 0.85), shut)); } }
  };

  // ---- what the scene tells the sound and the lenses ---------------------------------------------------------------------------------------------------------
  const steps = { her: stepsHer, [MIR ? 'ovR' : 'ovL']: stepsGL, [MIR ? 'ovL' : 'ovR']: stepsGR };
  const api = { ACT: A, RUN, pose, poseHero, fallAt, FALL, runAt, herRoot, glRoot, grRoot, steps, now, TT, DV, vRun,
    footfalls: () => ({ her: footfalls(stepsHer, T, A.up[0]), [MIR ? 'ovR' : 'ovL']: footfalls(stepsGL, A.turn.L[0], tEnd), [MIR ? 'ovL' : 'ovR']: footfalls(stepsGR, A.turn.R[0], A.step + 0.6) }), MIR, gA, gB };
  // v11 end5 arch: the re-made scene's builders (they are given this acting as `old`)
  e5 = bindEnd5(actors, K, api); api.e5 = e5; if (e5) { const ff0 = api.footfalls; api.footfalls = () => e5.footfalls(ff0()); }
  return api;
}
