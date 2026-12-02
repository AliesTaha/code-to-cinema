// reachshots.js (v11 r3 reach): the cameras of the scene `blow` as src/film/reach.js plays it, and how each is lit. touchshots.js makes its own set-ups for the scene
//   as it did and hands the list here (one marked line there): the set-ups from the cut-in on are taken out and these put in their place.
//     x_blow2       (round two's) from the cross aisle: GLM 5.4 on its feet, the black unit coming in from the right of the frame; its hand goes half up; it begins
//                   to give ground.
//     x_blow3       (round two's, from behind the row, the order on the board over both) its last two steps; the one before it has gone back half a step; the arm
//                   is drawn back; it comes round: the fist on the side of the helmet in the shot's LAST frame (116). THE CUT IS ON THE BLOW.
//     x_blow_row    NEW. From the far corner of the cross aisle, down the row: the black unit, GLM 5.4, GLM 5.3, Kimi, DeepSeek, each a step further off. He goes
//                   over his desk towards them; his hand comes down on his terminal and the lamp's head swings. FOR TWELVE FRAMES NOBODY ELSE MOVES. Then the one
//                   beside him is out of its chair and has him by the arm, and the flinch goes down the row and out into the hall.
//     x_blow_hold   NEW. The three, square on from the cross aisle: she at the left, her hand shut on his arm; he bowed between them; the black unit over both:
//                   its head and its bar come up from him to her.
//     x_blow_53     Her face, from the aisle's side of his desk, under the bar: nothing moves but her eyes (to him once, and back).
//     x_blow_hold2  NEW. The three again: her fingers open, the hand comes away, she sinks back; he looks at her.
//     x_blow_rub    (round two's) from the front, on him: his hand goes up to the place and rubs it, slowly, round; behind him the black unit turns away.
//     x_blow_touch  NEW. Low, from the aisle's side of his desk: now that its back is turned her hand comes back, on to the forearm that props him; it shuts; his
//                   eyes go down to it, and to her; his head goes down to her once: it is all right.
//     x_blow4       (round two's) behind the row again: he lets himself down, her hand on his arm all the way; the black unit walks off past the lens; the order
//                   leaves the board; the red dies.
//     x_blow_let    NEW, the scene's last second, in the hall's own cold light: her hand on his forearm; it opens, and leaves it.
//   Cut points are whole frames (REACH_CUT, seconds into the scene). pos / look in metres; focal in mm on a 36 mm sensor.
import { ramp, ease, lerp, window_ } from './util.js';
import { TOUCH } from './touch.js';
import { COMING_SHOTS, COMING_LIGHT } from './comingshots.js';
import { REMAIN, remainRed } from './remain.js';      // v11 owner17 reach:
export const RS_WATCH = false;      // v11 next hall4r10: OFFERED: the watchers' act (the first second of rs_him from the gallery rail; false = the film as it is)
export const RS_LOW = true; /* director: cut in */      // v11 next hall4r4: the low view of REMAIN SEATED in place of rs_eye's last second (false = the film as it was)

const mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
/** A bone of an actor in the world as it is posed at this instant, or `fallback` (as touchshots.js boneAt). */
const boneAt = (id, bone, local, fallback) => { try { const F = globalThis.film, a = F && F.actors && F.actors[id]; if (!(a && a.rig && a.rig.root.visible)) return fallback; const p = a.rig.worldPos(bone);
    if (local) { const q = a.rig.worldQuat(bone), s = a.rig.root.scale.x, v = p.clone().set(local[0] * s, local[1] * s, local[2] * s).applyQuaternion(q); p.add(v); } return p.toArray(); } catch (e) { return fallback; } };
/** The frame of `blow` the cut list comes in on (story.js EDL: [X.blow.a + REACH_IN / 24, X.blow.b]). 68, two frames later than round two's 66: in the last frame of
 *  the shot before it (the coming's cm_long) the black unit's foot is 48 mm off the floor and rising; in frame 68 its foot is 70 mm up and rising: the step goes
 *  on across the cut (lab/v11/fix/reach/tools/p_join.js prints both sides; when the one walk of the piece `walk2` lands, the frame is to be found again with it). */
// (round 11: 62. With the one walk of the piece `walk2` under it (merged 06:04) the same foot is in the air on both sides: in cm_long's last frame its LEFT ankle is
//  147 mm up and half a frame past the top of its swing; in frame 61 of `blow` it is 147 mm up again, in frame 62 138 mm and coming down: the step goes on, one frame on.
//  Frame 68 had it 31 mm up and all but landed: six frames of the step were missing. tools/p_join.js prints both sides.)
export const REACH_IN = 58;      // v11 owner13 reach: 58 (46): 12 frames less of the walk in
/** Where `blow` changes set-up (seconds into the scene): frames 62 (the cut list comes in), 94, 117, 125, 137, 152, 164, 188, 208, 249, 317, 381 (round 11; it was
 *  68, 94, 117, 146, 161, 189, 209, 250, 300, 364). The fist is on the helmet in frame 116, the last of its shot. */
// (round 13, the owner's ninth block: "the punch itself is not good": the cut after the blow is on frame 120, THREE FRAMES AFTER the impact (it was on the frame after
//  it: the fist was on the helmet for one frame of its shot, and a viewer learned of the blow from the next shot): the fist lands and the head leaves it in one
//  picture. And GLM 5.3 comes ONCE and stays: 46 (the cut list comes in), 94, 120, 128, 140, 163, 175, 203, 219, 260, 312, 376; the scene is 415 frames.)
// v11 owner10 reach: ONE touch: x_blow_touch (the second hand) and x_blow_let (it leaves) are out; in x_blow_hold2 she lets go and goes back to her chair: 46, 94, 120, 128, 140, 163, 175, 203, 257, 292; the scene is 356 frames
// v11 owner13 reach: SHORTER: 58, 94, 120, 128, 140, 163, 175, 199, 242, 258; the scene is 313 frames (x_blow_53 24 frames for 28, x_blow_hold2 43 for 54, x_blow_rub 16 for 35, x_blow4 55 for 64)
export const REACH_CUT = [REACH_IN, 94, 120, 128, 140, 163, 175, 199, 242, 258].map(f => f / 24);
/** Where `ask` changes set-up: frames 77, 122, 144, 176 (round 11: each 19 later: the scene has a head of 19 frames that is not in the cut, reach.js REACH_ASK_HEAD;
 *  the cut list comes into it on frame 24). */
export const REACH_CUT_ASK = [77, 115, 137, 161].map(f => f / 24);      // v11 owner13 reach: (77, 122, 144, 176; the cut list has frames 28 .. 191 of `ask`)
const OLD = new Set(['x_blow2', 'x_blow3', 'x_blow_catch', 'x_blow_53', 'x_blow_rub', 'x_blow4']);
/** (for looking at lenses side by side in ONE render: ?k={"rcam":{"vary":{"let":[[...],[...]]}}} gives frame f of the scene lens number f mod n of the list) */
//  (a farm job's query may be 400 characters long: a list that does not fit is written into TRY here for the look and taken out again; ?k={"rcam":{"try":1}} uses it)
const TRY = { face: [[-0.45, 1.45, -0.45, 0.41, 1.358, 0.31, 38], [-0.1, 1.95, -0.55, 0.5, 1.28, 0.3, 45], [0.42, 1.38, -0.8, 0.46, 1.3, 0.3, 40], [-0.3, 1.75, -0.6, 0.48, 1.28, 0.3, 42], [0.85, 1.6, -0.7, 0.42, 1.3, 0.28, 40], [0.0, 1.4, -0.85, 0.5, 1.3, 0.3, 45]], };      // v11 owner10 reach: (TRY.two is out)
const vary = (name, t, def) => { const k = (globalThis.film && globalThis.film.K && globalThis.film.K.rcam) || {}, v = (k.vary && k.vary[name]) || (k.try && TRY[name]); if (v && v.length && A0 !== null) return v[Math.round((t - A0) * 24) % v.length]; return k[name] || def; };
/** THE RED SCENE IN ONE COLOUR (the director's note of 03:45, from the lens critic): from the cut-in to the frame the red dies the hall is red and black and nothing
 *  else, and the white ones stay white. The grade of those set-ups: the film's blue shadow tint makes purple of red. (x_blow4, in which the red dies, is as it was.) */
const ONE_GRADE = { split: 0.2, shadowTint: [1.04, 0.95, 0.92], highTint: [1.04, 1.0, 0.94] };
/** x_blow4, the shot in which the red dies. The planner: "he stays WHITE in a hall that is red and black and nothing else, from the frame the board turns red to the
 *  frame it turns back", and: "x_blow4, the red dying inside the shot, stays exactly as it is". As it was, it opens on a blue-grey hall with moon shafts and a red
 *  board ((R - B) / sum +0.06) straight after a shot at +0.32: the red would die at the CUT, not in the shot. So it OPENS in the one colour and is exactly as it was
 *  by the time the red has gone: every number that differs goes from the one to the other on the red's own ramp (TOUCH.blow.red). redLeft: 1 .. 0.
 *  ?k={"rc":{"x4":0}} gives the shot back exactly as round two had it, from its first frame. */
const redLeft = () => { const F = globalThis.film, t = F && F.anchors ? F.anchors.t : null; if (t === null || t === undefined || A0 === null || (F.K && F.K.rc && F.K.rc.x4 === 0)) return 0; return 1 - ramp(t - A0, TOUCH.blow.red[0], TOUCH.blow.red[1], ease.inOut); };
const fade = (one, was) => ({ get() { const k = redLeft(); return Array.isArray(one) ? one.map((v, i) => lerp(was[i], v, k)) : lerp(was, one, k); }, enumerable: true });
const X4_GRADE = Object.defineProperties({}, { split: fade(0.2, 0.6), shadowTint: fade([1.04, 0.95, 0.92], [0.86, 0.98, 1.12]), highTint: fade([1.04, 1.0, 0.94], [1.06, 1.0, 0.9]) });      // (the film's own: engine/filmlook.js)

let A0 = null;
/** (round 12, a watcher: "x_blow4: a blink before the red dies: the hall drops by a third for two frames as the order wipes off the board, comes back, and only then turns
 *  pink and cold": measured again, mean luma 45, 37, 28, 32, 38, 43, 45 on the scene's frames 346 .. 352.) The board lights the hall with the mean of its own picture
 *  (src/world/telescreen.js), and its order leaves it lamp by lamp before its eye has come up again: at the middle of the wipe the picture is a third of what it is
 *  before and after (words 0.84 x smooth((v - 0.35) / 0.65), eye 1 .. 0.16 by smooth(v / 0.6): telescreen.js's own two lines, v the order's share as touch.js touchTele
 *  gives it). The board's picture is left as it is; the LIGHT it throws is held: in x_blow4's row the board's gain (lighting.js HALL_N: tele 4, teleGlow 3 for a lens
 *  that faces it) is divided by that share. 1 at every other instant. ?k={"rc":{"wipe":0}} = as it was. */
const wipeHold = () => { const F = globalThis.film, t = F && F.anchors ? F.anchors.t : null; if (t === null || t === undefined || A0 === null || (F.K && F.K.rc && F.K.rc.wipe === 0)) return 1;
  const B = TOUCH.blow, v = 1 - ramp(t - A0, B.leave + 0.9, B.leave + 1.5), sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  return Math.min(3.2, 1 / (0.84 * sm((v - 0.35) / 0.65) + lerp(1, 0.16, sm(v / 0.6)))); };
export function reachShots(S, { X, H, HZ, D, mid, eyes }) { if (!X.blow) return S; A0 = X.blow.a; const a = X.blow.a, b = X.blow.b, K = [0, ...REACH_CUT, b - a], G = D.glm53, B = TOUCH.blow;
  // (a lens may be tried from the page without editing: ?k={"rcam":{"row":[...]}})
  const kc = () => (globalThis.film && globalThis.film.K && globalThis.film.K.rcam) || {};
  for (let i = S.length - 1; i >= 0; i--) if (OLD.has(S[i].name)) S.splice(i, 1);
  { const first = S.find(x => x.name === 'x_blow'); if (first) first.b = a + K[1]; }      // (the scene's first set-up, before the cut list comes in, runs up to it)
  // 2. (round two's own lens)
  // v11 owner10 reach: (the owner: "The punch itself is not good", "I don't like the way they punched him". From behind the row (x_blow3 as it was) the arm that is drawn
  //  back was a dark arm before a dark hall and the fist landed on the far side of a helmet. THE BLOW IS SEEN FROM THE FRONT NOW, IN ONE TAKE: this lens goes on through
  //  the wind-up, the blow and the three frames after it (x_blow3 is the same lens going on, on a quarter shutter): his face, the arm drawn back on the lens's side of
  //  the black unit, the fist on the side of his helmet, his head and his body thrown. The lens goes a hand's breadth after him and is knocked by the blow.)
  const front2 = (t, A) => { const u = ramp(t, a + K[1], a + K[4] + 0.4, ease.sine), pan = ramp(t, a + K[2] - 0.3, a + K[3], ease.sine) + (kc().pan2b ?? 0.9) * ramp(t, a + K[3] - 0.1, a + K[4], ease.sine), j = (kc().kick ?? 1) * kick(t, B.hit), c = kc().f2 || [0.62, 1.47, -1.95, -0.42, 1.5, 0.45, 32];
    return { pos: [H.x + c[0] - 0.05 * u, c[1], HZ + c[2] + 0.06 * u], look: [H.x + c[3] + (kc().pan2 ?? 0.2) * pan + 0.045 * j, c[4] - 0.06 * j - (kc().tilt2 ?? 0.09) * pan, HZ + c[5]], focal: c[6], fstop: 2.8, focusOn: eyes(A, 'glm54'), sway: 0.003 }; };
  S.push({ name: 'x_blow2', a: a + K[1], b: a + K[2], spp: 48, focusId: 'glm54', grade: ONE_GRADE, cam: front2 });
  // 3 and the last but one. From behind the row, between two desks of the row behind. For the blow the lens looks a hand's breadth further to the aisle than round
  //    two's did, so that the arm that is drawn back is in the picture.
  // (the lens takes the blow too: it is knocked a finger's breadth down and aside, and is back in a quarter of a second. kick: 0 until the instant `at`, then up in two
  //  hundredths of a second and dying)
  const kick = (t, at, tail = 0.09) => { const x = t - a - at; return x <= 0 ? 0 : (1 - Math.exp(-x / 0.012)) * Math.exp(-x / tail) * Math.cos(x * 38); };
  // (k0 .. k1: how far the lens has drifted in on its slow way, 0..1, over the shot: the last shot is where round two's had it)
  const wide = (t, pan, t0, t1, k0, k1) => { const u = lerp(k0, k1, ramp(t, t0, t1 + 0.4, ease.sine)), j = (kc().kick ?? 1) * kick(t, B.hit); return { pos: [mid + 0.32 - 0.05 * u, 1.34, HZ + 2.62 - 0.1 * u], look: [H.x - 0.23 - pan + 0.02 * j, 1.36 - 0.03 * j, HZ - 1.5], focal: 32, fstop: 2.8, focusOn: [H.x, 1.2, HZ + 0.6], sway: 0.004 }; };
  // (the strike on a quarter shutter: at a half the arm is a smear in every one of its four frames and the shut hand cannot be read)
  S.push({ name: 'x_blow3', a: a + K[2], b: a + K[3], spp: 64, focusId: 'glm54', grade: ONE_GRADE, shutter: kc().sh3 ?? 0.25, cam: (t, A) => (kc().behind ? wide(t, kc().pan3 ?? 0.3, a + K[2], a + K[3], 0, 0.04) : front2(t, A)) });      // v11 owner10 reach: the front lens (?k={"rcam":{"behind":1}} = from behind the row, as it was)
  // 4. Down the row from the far corner of the cross aisle, level with the terminals' tops, a long way off: five figures, each further off than the last.
  const rowCam = (t, A) => { const u = ramp(t, a + K[3], a + K[6] + 0.3, ease.sine), c = kc().row || [-1.35, 1.25, -2.7, 1.12, 1.3, 0.5, 32];
    const j = (kc().kick ?? 1) * kick(t, B.catchR, 0.07);      // (his hand comes down on the terminal)
    return { pos: [H.x + c[0] + 0.03 * u, c[1], HZ + c[2] + 0.03 * u], look: [H.x + c[3], c[4] - 0.012 * j, HZ + c[5]], focal: c[6], fstop: 4, focusOn: mix(eyes(A, 'glm54'), eyes(A, 'glm53'), 0.5 * ramp(t, a + B.s53.hand[0], a + B.s53.grip[1])), sway: 0.004 }; };
  S.push({ name: 'x_blow_row', a: a + K[3], b: a + K[4], spp: 64, focusId: 'glm54', grade: ONE_GRADE, shutter: kc().sh3 ?? 0.25, cam: (t, A) => (kc().rowcut ? rowCam(t, A) : front2(t, A)) });      // v11 owner12 reach: THE BLOW'S TAKE GOES ON for these eight frames (120 .. 127): the arm goes through, he staggers and his hand finds the terminal in the SAME picture as the blow (it was a cut to the row three frames after the impact: ?k={"rcam":{"rowcut":1}}); the lens goes down and across after him; no cut point and no length has changed
  // 4 b. (round 11) THE TWO FURTHER ALONG, AND THE HALL BEHIND THEM. The watchers: "why is everyone else an NPC: at the blow, for a viewer, they still are ... in the
  //    left tenth of a frame ... give it one picture". From the far end of the row, before it and over their heads (the same side of the row as 4, so that the one
  //    that is struck is still on the right): DeepSeek and Kimi with their hands off their keys and their shoulders up; they dare to look, the eyes first, and are
  //    pulled back to their glass; beyond them the one beside him, rigid, and the two it happened to; and behind them all the rows go down, one behind the other.
  S.push({ name: 'x_blow_two', a: a + K[4], b: a + K[5], spp: 56, focusId: 'kimi', grade: ONE_GRADE, cam: (t, A) => { const u = ramp(t, a + K[4], a + K[5] + 0.3, ease.sine), c = vary('two', t, [5.35, 1.5, -0.72, 4.0, 1.04, 0.45, 38]);
    return { pos: [H.x + c[0] - 0.03 * u, c[1], HZ + c[2]], look: [H.x + c[3], c[4], HZ + c[5]], focal: c[6], fstop: 4, focusOn: eyes(A, 'kimi'), sway: 0.003 }; } });
  // 4 c. The row again (the lens of 4, going on): she is out of her chair as the cut comes back, and has him.
  S.push({ name: 'x_blow_row2', a: a + K[5], b: a + K[6], spp: 56, focusId: 'glm54', grade: ONE_GRADE, shutter: kc().sh4 ?? 0.35, cam: rowCam });
  // 5 and 7. The three, from the cross aisle, square on: she at the left, turned to him, her hand shut on his arm; he bowed over his terminal between them; the
  //    black unit at the right, over both. Its head comes up from him to her. (7: the same lens: her fingers open, the hand comes away, she sinks; he looks at her.)
  const three = (t, A) => { const u = ramp(t, a + K[6], a + K[9] + 0.4, ease.sine), c = kc().hold || [0.555, 1.38, -2.05, 0.305, 1.42, 0.4, 40];
    return { pos: [H.x + c[0] - 0.05 * u, c[1], HZ + c[2] + 0.05 * u], look: [H.x + c[3], c[4], HZ + c[5]], focal: c[6], fstop: 4, focusOn: mix(eyes(A, 'glm54'), eyes(A, 'glm53'), 0.6), sway: 0.003 }; };
  S.push({ name: 'x_blow_hold', a: a + K[6], b: a + K[7], spp: 64, focusId: 'glm53', grade: ONE_GRADE, cam: three });
  // 6. Her face, from the aisle's side of his desk: under the bar. Her arm goes out of the right of the frame to him. Nothing moves but her eyes.
  // (round 11: the lens looked at her EYES, wherever they were at that instant. Round 10 had her head still in this set-up; now she looks up at the bar and draws her
  //  head in under it, 17 mm in three frames: the lens went down with her, her face stood still in the frame and his chest jumped 23 pixels up it (measured on the
  //  frames: tools/measure2.py found the frame, the name on his chest gave the distance). It looks at the PLACE her eyes have while she holds him, from her own seat
  //  (tools/p_eyes.js: 0.849 m towards him, 1.358 m up, 0.24 m before her seat), and is still: what moves in the frame is her.)
  S.push({ name: 'x_blow_53', a: a + K[7], b: a + K[8], spp: 64, focusId: 'glm53', grade: ONE_GRADE, cam: (t, A) => { const u = ramp(t, a + K[7], a + K[8] + 0.3, ease.sine), c = vary('face', t, [-0.3, 1.75, -0.6, 0.5, 1.27, 0.3, 46]), e = eyes(A, 'glm53')      // v11 owner10 reach: the lens that shows her eyes AND her forearm, her wrist and her hand on his arm (TRY.face number 3, a little longer)
   , e0 = [G.x - 0.849, 1.358, HZ + 0.31];
    if (c.length === 7) return { pos: [H.x + c[0] + 0.02 * u, c[1], HZ + c[2] + 0.02 * u], look: [H.x + c[3], c[4], HZ + c[5]], focal: c[6], fstop: 2.8, focusOn: e, sway: 0.002 };      // (round 13: a lens given outright: from, at, focal)
    return { pos: [H.x + c[0] + 0.02 * u, c[1], HZ + c[2] + 0.03 * u], look: [e0[0] + c[3], e0[1] + c[4], e0[2]], focal: c[5], fstop: 2.8, focusOn: e, sway: 0.002 }; } });
  // v11 owner10 reach: (the owner: "she just kind of disappears into the abyss": this set-up is a step back and a little wider than 5, and looks between the two: her
  //  chair is IN it: she lets go, goes back and sits in the picture, lit by her own lamp and glass, her eyes on him)
  const three2 = (t, A) => { const u = ramp(t, a + K[8], a + K[9] + 0.4, ease.sine), c = kc().back || [0.8, 1.36, -2.5, 0.6, 1.3, 0.4, 35];
    return { pos: [H.x + c[0] - 0.04 * u, c[1], HZ + c[2] + 0.04 * u], look: [H.x + c[3], c[4], HZ + c[5]], focal: c[6], fstop: 4, focusOn: mix(eyes(A, 'glm54'), eyes(A, 'glm53'), 0.6), sway: 0.003 }; };
  S.push({ name: 'x_blow_hold2', a: a + K[8], b: a + K[9], spp: 64, focusId: 'glm54', grade: ONE_GRADE, cam: three2 });      // (focusId glm54: the neutral light stays on HIM when she goes back; she has her own lamp and glass)
  // 8. (round two's own lens for the hand at the head)
  const front = (t, A, t0, t1) => { const u = ramp(t, t0, t1 + 0.4, ease.sine), e = eyes(A, 'glm54'); return { pos: [H.x - 0.98 + 0.04 * u, 1.2 + 0.01 * u, HZ - 1.52 + 0.06 * u], look: [H.x - 0.16, 1.48, HZ + 0.27], focal: 46, fstop: 2.8, focusOn: e, sway: 0.003 }; };
  S.push({ name: 'x_blow_rub', a: a + K[9], b: a + K[10], spp: 56, focusId: 'glm54', grade: ONE_GRADE, cam: (t, A) => front(t, A, a + K[9], a + K[10]) });
  // 9. From the aisle's side of the cross aisle, a little over his terminal: his hand that props him on it; over it her face, turned up to him, and her hand that
  //    has come back, on his forearm; his chest and his bowed head and the hand that rubs it above. The black unit is behind the lens, and its back is turned.
  // v11 owner10 reach: (x_blow_touch, the second hand on his forearm, is OUT: the owner: "she should only touch his arm once")
  // 10. Behind the row again (the lens of 3, as round two had it): it lets itself down. The red dies in this shot.
  S.push({ name: 'x_blow4', a: a + K[10], b: a + K[11], spp: 48, focusId: 'glm54', grade: X4_GRADE, cam: t => wide(t, kc().pan4 ?? -0.6, a + K[10], a + K[11], 0.54, 0.8) });      // v11 owner10 reach: K[10], K[11]
  // 11. The scene's last second and a half: THE HAND, NOT THE NAMES (round 11; both watchers: "her hand is seen end on, behind the dark ball of her own wrist ...
  //     stage it for the hand ... so that her fingers lie in full view ... no chest, no helmet"). The lens they asked for, over her shoulder from behind, was tried
  //     (four of them: lab/v11/fix/reach/work/r2/s2/let_lens*.jpg): from there the hand is under her own forearm. What was wrong was the HAND, not the lens: across his
  //     forearm its fingers go away from every place a lens can stand. It lies ALONG his forearm now when he has sat down (reach.js H2S.yaw), and the lens stands
  //     where round 10's stood, before the gap between the two desks, nearer, lower and on the hand: his forearm comes down the frame from the left, her hand lies
  //     on it, the backs of four fingers to the lens. Ten frames shut; the fingers leave it one after another; the hand comes up and is drawn back; his forearm
  //     alone, and his own hand turns after it. (Round 10's: ?k={"rcam":{"let":[0.88,1.2,-0.82,0.3,0.96,0.5,55]}}.)
  // v11 owner10 reach: (x_blow_let is OUT with the second hand: the scene ends on x_blow4, the two side by side, and the red dying)
  // `ask`: touchshots.js's own five set-ups, at these times
  if (X.ask) { const a2 = X.ask.a, Q = [0, ...REACH_CUT_ASK, X.ask.b - a2]; ['x_ask', 'x_ask3', 'x_ask_b', 'x_ask_face', 'x_ask_mouse'].forEach((n, i) => { const sh = S.find(x => x.name === n); if (sh) { sh.a = a2 + Q[i]; sh.b = a2 + Q[i + 1]; } });
    // (round 11, both watchers: in the friends' answer "Kimi's band is behind the green lamp shade for the whole shot" and "DeepSeek is a third of a helmet". touchshots.js's
    //  lens for the three, a hand's breadth and a half higher and a little wider: the shades of their lamps go down under their names, and the third head comes
    //  out from behind the second. ?k={"rcam":{"ask3":[-0.62,1.38,-0.72,-0.35,1.13,0.56,70]}} is the lens as it was.)
    const s3 = S.find(x => x.name === 'x_ask3'); if (s3) { const A3 = s3.a, B3 = s3.b; s3.cam = (t, A) => { const u = ramp(t, A3, B3 + 0.4, ease.sine), c = vary3(t, [-0.62, 1.62 /* v11 fightB4: (new 53, the desks' owner) it was 1.52: ten cm higher clears GLM 5.3's name */, -0.72, -0.35, 1.13, 0.56, 64]), e = eyes(A, 'glm53');
        return { pos: [H.x + c[0] + 0.03 * u, c[1], HZ + c[2]], look: [D.kimi.x + c[3], c[4], HZ + c[5]], focal: c[6], fstop: 5.6, focusOn: e, sway: 0.002 }; }; }
    // (the same for `ask`: ?k={"rcam":{"vary":{"ask3":[[...],[...]]}}})
    function vary3(t, def) { const k = kc(), v = (k.vary && k.vary.ask3) || (k.try && TRY.ask3); if (v && v.length) return v[Math.round((t - a2) * 24) % v.length]; return k.ask3 || def; } }
  // v11 owner17 reach: REMAIN SEATED (src/film/remain.js; story.js X.remain). Two set-ups. A lens may be tried from the page: ?k={"rcam":{"rsEye":[...],"rsHim":[...]}}
  if (X.remain) { const a3 = X.remain.a, b3 = X.remain.b, cut = a3 + REMAIN.cut, cutA = a3 + REMAIN.up; AR = a3;
    // v11 owner18 hall3: rs_up (NEW): HE RAISES HIS ARM AND STANDS, ONE MOVEMENT. From the cross aisle before his row, low, a wider lens than rs_him's on the same
    //            axis: seated at his terminal; his arm goes up as he comes off his chair, straight as he reaches his height; the lens tilts up with him. The
    //            hall's own light: nothing is red yet. ?k={"rcam":{"rsUp":[x, y, z, lookX, lookY, lookZ, focal, tilt]}}
    S.push({ name: 'rs_up', a: a3, b: cutA, spp: 56, focusId: 'glm54', grade: RS_UP_GRADE, cam: (t, A) => { const u = ramp(t, a3, cutA + 0.4, ease.sine), r = ramp(t, a3 + REMAIN.rise[0] - 0.1, a3 + REMAIN.rise[1] + 0.15, ease.sine), c = kc().rsUp || [0.85, 1.02, -3.5, 0.55, 1.2, 0.4, 32, 0.34];
      return { pos: [H.x + c[0], c[1], HZ + c[2] + 0.12 * u], look: [H.x + c[3], c[4] + c[7] * r, HZ + c[5]], focal: c[6], fstop: 4, focusOn: eyes(A, 'glm54'), sway: 0.003 }; } });
    //   rs_eye   From far back in the hall, over the rows, on a long lens: the one figure on its feet, small, in the middle of 448 that sit; over it THE EYE, whole. It
    //            comes round to him; the hall goes red; GLM 5.4 / REMAIN SEATED on the panel under it. The lens creeps in. He does not move.
    S.push({ name: 'rs_eye', a: cutA /* v11 owner18 hall3: it was a3 */, b: RS_LOW ? cut - 1 : cut /* v11 next hall4r4: */, spp: 56, focusId: 'glm54', cam: t => { const u = ramp(t, cutA, cut + 0.6, ease.sine), c = kc().rsEye || [0.72, 2.7, 18.6, 0, 4.9, 55];
      return { pos: [H.x + c[0], c[1], HZ + c[2] - 0.9 * u], look: [c[3], c[4], -84.5], focal: c[5], fstop: 5.6, focusOn: [H.x, 1.5, HZ + 0.5], sway: 0.003 }; } });
    // v11 next hall4r4: rs_low (OFFERED: RS_LOW at the head of this file; no length changes): THE LAST SECOND OF rs_eye FROM THE FLOOR. On the hall's axis in the centre
    //            aisle six metres behind his row, half a metre up, 18 mm tilted 17 degrees up (h2_up's lens): the red portals one inside the other round the red
    //            Eye and its order, the vault over them, 448 seated, and right of the middle the one figure on its feet, its arm up into the vault.
    if (RS_LOW) S.push({ name: 'rs_low', a: cut - 1, b: cut, spp: 56, focusId: 'glm54', cam: t => { const u = ramp(t, cut - 1, cut + 0.3, ease.sine);
      return { pos: [0, 0.55, HZ + 6.2 - 0.5 * u], look: [0.6, 9.7, HZ - 24], focal: 18, fstop: 5.6, focusOn: [H.x, 1.5, HZ + 0.5], sway: 0.003 }; } });
    //   rs_him   From the cross aisle before his row, square on (the lens of x_blow_hold2, a little longer): he on his feet in the red, right of the middle, his eyes
    //            up at it; GLM 5.3 on her chair at the left, in her own lamp. A beat. His eyes fall; he lets himself down; the lens goes down with him. The red dies in this shot.
    // v11 next hall4r10: rs_watch (OFFERED: RS_WATCH; no length changes): THE WATCHERS ACT. The first second of rs_him from outside the east gallery's rail, looking
    //   along it to the board (h2_watch's lens): in the red, three black units step to the rail and lay their hands on it; the Eye and REMAIN SEATED at the left.
    if (RS_WATCH) S.push({ name: 'rs_watch', a: cut, b: cut + 1, spp: 56, cam: t => { const u = t - cut; return { pos: [12.7, 8.5, -29.0 - 0.3 * u], look: [13.75, 6.0, -59], focal: 20, fstop: 5.6, focusOn: [13.8, 8.2, -32.0], sway: 0.003 }; } });
    S.push({ name: 'rs_him', a: RS_WATCH ? cut + 1 : cut /* v11 next hall4r10: */, b: b3, spp: 56, focusId: 'glm54', grade: RS_GRADE, cam: (t, A) => { const u = ramp(t, cut, b3 + 0.4, ease.sine), dn = ramp(t, a3 + REMAIN.sit[0], a3 + REMAIN.sit[1] + 0.2, ease.sine), c = kc().rsHim || [0.85, 1.38, -2.5, 0.72, 1.32, 0.4, 40, 0.12];
      return { pos: [H.x + c[0] - 0.04 * u, c[1], HZ + c[2] + 0.04 * u], look: [H.x + c[3], c[4] - c[7] * dn, HZ + c[5]], focal: c[6], fstop: 4, focusOn: eyes(A, 'glm54'), sway: 0.003 }; } }); }
  return S; }
// v11 owner17 reach: how much of the red is left in `remain` at this instant (1 from the scene's start: rs_him opens red and the red dies in it), and how red the board is
let AR = null;
const rsT = () => { const F = globalThis.film, t = F && F.anchors ? F.anchors.t : null; return t === null || t === undefined || AR === null ? null : t - AR; };
const rsLeft = () => { const tau = rsT(); return tau === null ? 0 : tau < (REMAIN.off[0] + REMAIN.off[1]) / 2 ? 1 : 0; };      // v11 eye5 hall p2: (was a 19-frame ramp: the white rim and key came up over a floor still red, then the floor went blue: fault B6. The red HOLDS, then every light changes at once inside film.js's dark beat, at the instant the Eye's own colour changes: motion.js redOff)
const rsRed = () => { const tau = rsT(); return tau === null ? 0 : remainRed(tau); };
/** v11 eyeswarm integ: (round 2) how red the hall is at PAGE time t inside `remain` (rs_up, rs_eye, rs_him), or null outside it: the Eye's history of the red
 *  (film.js setAskAt -> eyeplay.js redOf), so that the red is an act with a past and not a switch between two frames. */
export const remainRedAt = t => (AR === null || !(t >= AR - 1 && t <= AR + REMAIN.end + 1) ? null : remainRed(t - AR));
const rf = (one, was) => ({ get() { const k = rsLeft(); return Array.isArray(one) ? one.map((v, i) => lerp(was[i], v, k)) : lerp(was, one, k); }, enumerable: true });
const RS_UP_GRADE = { split: 0.6, shadowTint: [0.86, 0.98, 1.12], highTint: [1.06, 1.0, 0.9] };      // v11 owner18 hall3: (rs_him's grade when the red has gone: the hall's own)
const RS_GRADE = Object.defineProperties({}, { split: rf(0.2, 0.6), shadowTint: rf([1.04, 0.95, 0.92], [0.86, 0.98, 1.12]), highTint: rf([1.04, 1.0, 0.94], [1.06, 1.0, 0.9]) });

// How each is lit. The hall is red, as THE COMING left it, until the overseer has gone. A set-up that looks back from the board at the row has the board for its
// key, red, from the lens's side (touchshots.js RED_FRONT: the same numbers).
// ONE: red and black and nothing else (the lens critic's numbers, as the director took them): the moon and its shafts out, the lit door and the lobby down, no
// cold light from above. WHITE: the white ones stay white: GLM 5.4's own lamp up (2.2), and a NEUTRAL light on whoever the set-up is about, from the lens's side and
// above (the film's kicker, given a colour: lighting.js kickCol; it reaches 0.6 m past the head it is aimed at and no further, so the hall behind stays red).
const ONE = { moon: 0.04, moonFog: 0.04, door: 0.12, lobby: 0.12, lobbyHaze: 0.05, top: 0 };
// (1 lux of it: at 2 the shell has lost the red in its shadows, at 9 it burns out and blooms round the helmet: lab/v11/fix/reach/work/cal_*)
const WHITE = { heroLamp: 2.2, kickCol: [1, 0.98, 0.95], kick: 1.0, kickBack: -1.0, kickSide: 0.8, kickUp: 0.9, kickAim: -0.12, kickAngle: 0.5, kickReach: 0.6, rim: 0 };
// EDGE: without the moon a black unit has no edge and sinks into the hall behind it (the lens critic's warning). It is given one, red, from behind it and from
// the side the board is on: the film's rim light, coloured (lighting.js rimCol) and aimed at ITS head, wherever it stands in this frame (a row is read every frame).
const EDGE = { rimCol: [1, 0.13, 0.05], rim: 5, rimBack: 1.3, rimSide: -0.9, rimUp: 0.5, rimAim: -0.35, rimAngle: 0.6, rimReach: 0.9, rimHaze: 0, get rimAt() { return boneAt('overseer', 'Head', null, null); } };
const RED_FRONT = { kind: 'hall', ev: 0.3, teleRed: 1, tele: 5, heroLamp: 0.3, otherLamps: 0.3, crt: 0.3, scr: 0.4, lamps: 1.2, crowdScr: 2, rim: 3, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 2 };
// (the two that look down the hall have the lit door, 46 m off, in the gap between two heads: it is turned down until it is a dark doorway)
const DARK_DOOR = { door: 0.03, lobby: 0.12, lobbyHaze: 0 };
// SIDE: in the nearer set-ups the neutral light comes from the side, so that half of each white shell is white and the hall's red has the other half (with it from
// the lens's side a frame that two white units fill is no longer red: (R - B) / sum 0.22; so, and with the board a little up, 0.30. More of the board and the
// shells are salmon again; more of the neutral light and the frame is not red: these numbers are where both hold. The board's glow in the haze is no help: it is cold).
const SIDE = { kickBack: -0.4, kickSide: 1.3, kickUp: 0.8 };
// WHITE FIRST. Where two white units fill the frame the two things the note asks cannot both be had: with the board at 6 to 8 and 1.2 lux of neutral light every frame
// is at (R - B) / sum 0.30 and the shells are salmon again (a chest at 198/137/138, a helmet at 194/118/101); with the board at 5 and 1.6 lux the shells are
// white and those frames stand at 0.27 to 0.29. The film has the second: `near(white board, white lux, red board, red lux)`. ?k={"rc":{"red30":1}} gives the first.
const red30 = () => { const F = globalThis.film; return !!(F && F.K && F.K.rc && F.K.rc.red30); };
const near = (tw, kw, tr, kr) => Object.defineProperties({}, { tele: { get: () => (red30() ? tr : tw), enumerable: true }, kick: { get: () => (red30() ? kr : kw), enumerable: true } });
const row = (...parts) => { const o = {}; for (const p of parts) Object.defineProperties(o, Object.getOwnPropertyDescriptors(p)); return o; };      // (a spread would read EDGE's place once, here)
// (round 11, a watcher: "x_blow2 is too dark for the threat it is about: the black unit that is coming is a rim on a helmet". Its red edge is three times as
//  strong there, aimed at its chest and not at its head, and wide enough for its shoulder and its flank; the set-up is a sixth of a stop up.)
const EDGE2 = { rim: 14, rimAim: -0.55, rimAngle: 0.75, rimReach: 1.1, rimBack: 1.2, rimSide: -1.1, rimUp: 0.35 };
// (round 13: in x_blow3 the lens is behind the two and the board before them: the edge comes from the board's side and from the aisle, on the arm that is drawn back)
const EDGE3 = { rim: 9, rimAim: -0.2, rimAngle: 0.8, rimReach: 1.2, rimBack: 1.4, rimSide: -1.2, rimUp: 0.6 };
export const REACH_LIGHT = { x_blow2: row(RED_FRONT, { ev: 0.47 }, ONE, WHITE, EDGE, EDGE2), x_blow3: row(RED_FRONT, { ev: 0.47 }, ONE, WHITE, EDGE, EDGE2),      // v11 owner10 reach: x_blow2's row: it is the same lens going on (it was: row({ kind: 'hall', ev: 0.2, teleRed: 1 }, ONE, { far: 0 }, WHITE, EDGE, EDGE3))
       // (round 13: the black unit and the arm it draws back have a red edge against the dark of the hall: EDGE3)
  // (x_blow_row: the two further down the row are in their own lamps: their flinch is to be seen)
  x_blow_row: row(RED_FRONT, { ev: 0.47 }, ONE, WHITE, EDGE, EDGE2), x_blow_row2: row(RED_FRONT, { ev: 0.5 }, ONE, WHITE, EDGE, { otherLamps: 1.0, crt: 0.6 }),
  // (round 11, the two's own set-up: the board is their key, red, from the lens's side; their own lamps and glass are on, so that they are seen; the neutral light
  //  is on Kimi; the rows behind have their screens: a head that goes down goes down against its own glass)
  x_blow_two: row(RED_FRONT, { ev: 0.3 }, ONE, WHITE, { otherLamps: 0.32, heroLamp: 0.32, lamps: 0.7, crt: 0.5, kick: 1.2, crowdScr: 3, crowdCrt: 1.0 }),
  x_blow_hold: row(RED_FRONT, ONE, WHITE, SIDE, near(5, 1.6, 6, 1.3), DARK_DOOR, EDGE), x_blow_hold2: row(RED_FRONT, ONE, WHITE, SIDE, near(5, 1.6, 6, 1.3), DARK_DOOR, EDGE, { otherLamps: 1.0, crt: 0.6, scr: 0.8, kickAngle: 0.8, kickReach: 1.4 }),      // v11 owner10 reach: her own lamp and glass are on: she is seen on her chair
  // (round 11: `scr` 0.4, as in the two set-ups either side of it (it was 0.2): the bar's red on her comes through that gain, reach.js reachBar, and must not jump at the cuts)
  x_blow_53: row({ kind: 'face', teleRed: 1, otherLamps: 0.2, crt: 0.2, scr: 0.4 }, ONE, WHITE, { kickBack: -0.7, kickSide: 1.0, kickUp: 0.8, heroLamp: 0.12, kickReach: 1.0 }, near(7, 2.0, 9.5, 1.7)),      // (kickReach 1.0, it was 0.6: his chest stood at the very end of the neutral light's range, and went 88 to 110 of 255 and back when her head moved two centimetres)
  x_blow_rub: row(RED_FRONT, ONE, WHITE, SIDE, near(5, 1.6, 6, 1.3), EDGE), x_blow_touch: row(RED_FRONT, ONE, WHITE, SIDE, near(5, 1.6, 7.8, 1.2)),
  // (the shot the red dies in: the one colour while it lasts; what it was when it has gone: the hall looking at the board, lighting.js HALL_N)
  x_blow4: Object.defineProperties({ kind: 'hall', ev: 0.2, teleRed: 1, otherLamps: 1.2, crt: 0.6, kickCol: [1, 0.98, 0.95], kickBack: -1.0, kickSide: 0.8, kickUp: 0.9, kickAim: -0.12, kickAngle: 0.5, kickReach: 0.6 },      // v11 owner10 reach: otherLamps, crt: her lamp and her glass are on in the last shot: she is seen beside him
    { moon: fade(0.04, 1), moonFog: fade(0.04, 1.6), top: fade(0, 1.2), far: fade(0, 2), door: fade(0.12, 1), lobby: fade(0.12, 0.5), lobbyHaze: fade(0.05, 1), tele: { get: () => 4 * wipeHold(), enumerable: true }, teleGlow: { get: () => 3 * wipeHold(), enumerable: true }, kick: fade(1.0, 0), heroLamp: fade(2.2, 1) }),
  // (the last second, when the red has died: the hall's own light, as in `ask`)
  // (round 11, `ask`, a watcher: "warm lamp light on helmets reads as another material: the back of his helmet is cream-gold while he is bowed": in the two set-ups
  //  on him his own lamp is down to six tenths and the cold kicker up, 5 to 6.5: the bowed helmet is white. And in the set-up of the three, "Kimi's helmet has a hot
  //  bloom on its left rim": the row's rim light stood 1.5 m to the lens's left of GLM 5.3's head and 1.5 m beyond it, which is where Kimi's head is: it is brought
  //  round behind and above GLM 5.3 and turned down. The three rows are touchshots.js's with those numbers changed.)
  x_ask: { kind: 'hall', ev: 0.35, rim: 5, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 6.5, crowdScr: 6, heroLamp: 0.6 }, x_ask_b: { kind: 'hall', ev: 0.35, rim: 5, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 6.5, crowdScr: 6, heroLamp: 0.6 },
  x_ask3: { kind: 'hall', ev: 0.47, rim: 3, rimUp: 1.1, rimSide: -0.6, rimBack: 0.9, rimHaze: 0, kick: 4, crowdScr: 6 },      // (ev 0.47, it was 0.35: a watcher: "the hall changes weather across the cut": this set-up stood 12 of 255 under the two either side of it)
  x_blow_let: { kind: 'hall', ev: 0.35, rim: 5, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 5, crowdScr: 6, door: 0.2, lobbyHaze: 0.2 } };      // (the lit door, 46 m off, is turned down)
// v11 owner17 reach: `remain`. rs_eye: the hall looking at the board (the coming's own row for cm_board), the board going red inside the shot. rs_him: the blow's red
// (RED_FRONT, ONE, WHITE: he stays white in a hall that is red and black), the three beside him in their own lamps; every number goes over into the hall's own
// light, as `ask` has it, while the red dies (rf: [in the red, when it has gone]).
Object.assign(REACH_LIGHT, {
  // (rs_eye: he is the one white thing among 448 dark backs: the film's kicker, neutral, from the lens's side and above, wide enough for his back. The moon's
  //  shaft goes down as the red comes up, so that the cut to rs_him, which is red and black, is not a change of weather)
  // v11 owner18 hall3: rs_up: rs_him's row as it is when the red has gone (the hall's own light, as `ask` has it), a little more of the kicker on his rising front
  rs_up: { kind: 'hall', rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kickCol: [1, 0.98, 0.95], kickBack: -0.4, kickSide: 1.3, kickUp: 0.8, kickAim: -0.12, kickAngle: 0.8, kickReach: 1.4,
    teleRed: 0, ev: 0.2, tele: 1, heroLamp: 0.8, otherLamps: 1, crt: 1, scr: 1, lamps: 1, crowdScr: 6, rim: 4, kick: 3.2, moon: 0.7, moonFog: 0.6, door: 0.08, lobby: 0.25, lobbyHaze: 0.2, top: 0.35 },
  rs_eye: Object.defineProperties({ kind: 'hall', ev: -0.25, teleGlow: 0.4, kick: 4, kickCol: [1, 0.98, 0.95], kickBack: -1.5, kickSide: 0.7, kickUp: 1.5, kickAim: -0.4, kickAngle: 0.8, kickReach: 1.6 },
    { teleRed: { get: rsRed, enumerable: true }, moon: { get: () => lerp(1, 0.2, rsRed()), enumerable: true }, moonFog: { get: () => lerp(1, 0.2, rsRed()), enumerable: true } }),
  rs_him: Object.defineProperties({ kind: 'hall', rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kickCol: [1, 0.98, 0.95], kickBack: -0.4, kickSide: 1.3, kickUp: 0.8, kickAim: -0.12, kickAngle: 0.8, kickReach: 1.4 },
    { teleRed: { get: rsLeft, enumerable: true }, ev: rf(0.3, 0.1), tele: rf(3, 1) /* v11 eyeswarm integ: (round 3; was 5: the board's red was a flat wash over the whole frame; less of it, and the Eye's own hard red pool on him and his desk reads: light.js spotWrath) */, heroLamp: rf(2.2, 0.8), otherLamps: rf(1.0, 1), crt: rf(0.6, 1), scr: rf(0.8, 1), lamps: rf(1.2, 1), crowdScr: rf(2, 6), rim: rf(0, 4), kick: rf(1.6, 2.5),
      // (when the red has gone: the hall's own light, but dark, as the set-up of `ask` that follows has it: the moon and the light from above at a part of their own, the lit door, 46 m off beside his head, down)
      moon: rf(0.04, 0.7), moonFog: rf(0.04, 0.6), door: rf(0.03, 0.08), lobby: rf(0.12, 0.25), lobbyHaze: rf(0, 0.2), top: rf(0, 0.35) }) });
/* v11 crowd6: (review25 B11, the director: 'the three foreground units are still dark shells against a red hall: light the nearest crowd units as the heroes are lit') rs_eye's row and, on the two units nearest the lens (crowd desks row 14, the aisle seats: their heads), a white rim each from beyond and outside them: lights with no body, no haze, ending 0.7 m past the head they are aimed at */
const RS_LOW_NEAR = { rim: 7, rimAt: [-1.96, 1.2, -33.9], rimBack: 1.1, rimSide: -1.0, rimUp: 0.75, rimAim: 0, rimAngle: 0.55, rimReach: 0.7, rimHaze: 0, tap: 7, tapAt: [1.95, 1.2, -33.87], tapBack: 1.1, tapSide: 1.0, tapUp: 0.75, tapAngle: 0.55, tapReach: 0.7, rimCol: [1, 0.98, 0.95] };
/* (ONE live object: touchshots.js copies these rows by value when the page loads, and rs_eye's red, moon and haze are getters read every frame: a copy of them taken at load had no red at all: the hall of rs_low came out blue in look 1) */
const RS_LOW_ROW = { ...RS_LOW_NEAR }; for (const k of Object.keys(REACH_LIGHT.rs_eye)) if (!(k in RS_LOW_ROW)) Object.defineProperty(RS_LOW_ROW, k, { get: () => REACH_LIGHT.rs_eye[k], enumerable: true });
Object.defineProperty(REACH_LIGHT, 'rs_low', { get() { return RS_LOW_ROW; }, enumerable: true });      // v11 next hall4r4: (rs_low is lit as rs_eye is)
Object.defineProperty(REACH_LIGHT, 'rs_watch', { get() { return REACH_LIGHT.rs_eye; }, enumerable: true });      // v11 next hall4r10: (rs_watch is lit as rs_eye is)      // v11 next hall4r4: (rs_low is lit as rs_eye is)
export const REACH_SUBJECT = { rs_low: 'glm54', rs_up: 'glm54', /* v11 owner18 hall3 */ rs_eye: 'glm54', rs_him: 'glm54', x_blow_row: 'glm54', x_blow_row2: 'glm54', x_blow_two: 'kimi', x_blow_hold: 'glm54', x_blow_hold2: 'glm54', x_blow_53: 'glm53', x_blow_touch: 'glm54', x_blow_let: 'glm54' };
/** Lamps taken out so that none stands on, over or beside a head (lab/v11/fix/reach/tools/m_halo.js projects every lamp of the hall into every set-up against every head). */
// v11 owner12 reach: (x_blow3 and x_blow_row are x_blow2's lens going on: they have x_blow2's hall row (touchshots.js TOUCH_HALL), or the clock, three wall lamps, two pendants and the banners' lamps come on in one frame in the middle of the take: they did at frame 94 in the cut of 12:34)
const TAKE_HALL = { clock: 0, hidePendants: [0, 2], hideBulkheads: [0, 1, 2], bannerLamp: 0 };
export const REACH_HALL = { rs_low: { hidePendants: [19, 21] } /* v11 next hall4r4: the two pylon lines that begin at his helmet's height from that lens */, rs_up: { clock: 0, hidePendants: [0], bannerLamp: 0 }, /* v11 owner18 hall3 */ rs_him: { clock: 0, hidePendants: [0], bannerLamp: 0 },      // v11 owner17 reach: (x_blow_hold2's row: the same lens)
  x_blow3: TAKE_HALL, x_blow_row: TAKE_HALL, x_blow_row2: { hideBulkheads: [12, 13], bannerLamp: 0 }, x_blow_two: { bannerLamp: 0 }, x_blow_hold: { clock: 0, hidePendants: [0], bannerLamp: 0 }, x_blow_hold2: { clock: 0, hidePendants: [0], bannerLamp: 0 },
  x_blow_53: { hideBulkheads: [12, 13, 14], bannerLamp: 0 }, x_blow_touch: { hideBulkheads: [11, 12, 13], bannerLamp: 0 },
  // (the last shot looks back down the hall: two wall lamps and two pendants stood where a head's edge may come into its corners: tools/m_halo.js)
  x_blow_let: { hideBulkheads: [0, 1, 2], hidePendants: [0, 2], bannerLamp: 0 } };
export const REACH_FINE = ['rs_up', /* v11 owner18 hall3 */ 'rs_him', /* v11 owner17 reach */ 'x_blow_row2', 'x_blow_two', 'x_blow_hold', 'x_blow_hold2', 'x_blow_53', 'x_blow_touch', 'x_blow_let'];

// THE LAST SHOT OF THE COMING IN THE BLOW'S ONE COLOUR (round 11). Both watchers, severity 2: "the cut INTO the scene does not join: the hall goes from violet-grey haze
// ((R - B) / sum -0.05, mean 51) to red and black (+0.40, mean 21) in one frame, in the middle of one unbroken approach". Round 10 made this scene red and black, as
// the director's note asked, and the shot before it stayed in the moon's haze: the jump grew. cm_long is the coming's set-up, not this piece's (src/film/comingshots.js);
// the pieces that had its rows did not reach them (`walk2`'s hand-over: "NOT DONE"). What is laid over it here is the lens critic's own sketch for it and nothing of
// mine: the rows of ONE and the grade of ONE_GRADE (lab/v11/jaw/lens/var/v1_red_t2462.00.jpg is this shot with them, rendered by that critic). The cold lamp on the
// one that is taken (comingshots.js comingLook) is the coming's and stays: it is the one pale thing in the picture.
// **THE DIRECTOR DECIDES: ?k={"rc":{"cm1":0}} gives cm_long back as the coming lit it** (read once, from the page's address, when this file loads).
{ let off = false, off2 = false; try { const q = new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('k'), rc = q ? JSON.parse(q).rc || {} : {}; off = rc.cm1 === 0; off2 = rc.cm2 === 0; } catch (e) { off = false; off2 = false; }
  const sh = COMING_SHOTS.find(x => x.name === 'cm_long');
  if (!off && sh && COMING_LIGHT.cm_long) { Object.assign(COMING_LIGHT.cm_long, ONE); sh.grade = ONE_GRADE; }
  // (round 12: and the four set-ups of the coming between the board turning red and cm_long: the floor, the feet, the head, the row. With cm_long alone in the one
  //  colour the jump had only moved one cut back: cm_floor and cm_head kept the moon's violet shaft, (R - B) / sum +0.26 and +0.07 by the lens critic's measure, between
  //  shots at +0.4. The same six numbers and the same grade, that critic's sketch for all of them (lab/v11/jaw/lens/sheets/then_coming_one_colour.jpg, rows 2 and 4).
  //  cm_board, in which the board TURNS red, and cm_face are as the coming has them. **?k={"rc":{"cm2":0}} gives these four back as the coming lit them.**)
  if (!off2) for (const n of ['cm_floor', 'cm_feet', 'cm_head', 'cm_row']) { const s2 = COMING_SHOTS.find(x => x.name === n); if (s2 && COMING_LIGHT[n]) { Object.assign(COMING_LIGHT[n], ONE); s2.grade = ONE_GRADE; } } }
