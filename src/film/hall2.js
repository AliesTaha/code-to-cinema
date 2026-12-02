// hall2.js: the hall on its feet (notes/v11_screenplay.md, scenes 4 and 5). Everything here is a pure function of time.
// v11 r2 (piece `hall`, after the owner's sixth block; every change is marked `v11 r2 hall`): the hall is FILLING when the four come in (src/film/hallfill.js,
//   wired in here: crowdBake, cueCrowd); the order BE SEATED stands across the whole board and the test starts with BEGIN, black on white (boardAt; H2.begin);
//   seated, everybody waits with its head up and bows to its screen at BEGIN (sitDir, crowdPlan's `hold`, the four's gaze); a body LANDS on its chair
//   (sitMotion: LAND, drawIn); in the walk shots GLM 5.3 is abreast of GLM 5.4 and the two friends behind the lens or beside them (FILE, PAIRS); the three hang
//   back as GLM 5.4 takes its place (ENTER.hang); the two looks are re-timed to the shots that show them (hallDirection). The hall clock's instants moved:
//   story.js HALLT (tone 15.1, begin 19.66, end 21.08).
//   Scene 4: GLM 5.4 walks in as it always did; this file puts GLM 5.3, Kimi and DeepSeek behind it in single file (walkIn).
//   Scene 5, on the hall clock (story.js H2, hallClock): the four turn out of the aisle and take their places, every candidate in the hall stands at its desk
//   (in front of its chair, which is drawn back STAND.chair metres), the instruction is spoken, the four glance at each other, a tone, and the hall sits:
//   each body goes down, draws its chair in with its feet, and brings its hands to the keys (hallDirection for the four, a baked clip for the 444).
//
//   import * as H2M from './hall2.js';
//   film.js   rig.root.scale.setScalar(H2M.HEIGHT[id])                         before each candidate's Actor is made (the four differ in height)
//             bake.push(...H2M.crowdBake({ Actor, rig0, kbZ, screenChar }))    the crowd's extra bake entries: four standing loops, three once-clips of sitting down
//             H2M.cueCrowd(crowd, crowdDesks)                                  every instance: stands until its own instant after the tone, sits, then its loop as before
//             const chairs = H2M.createCrowdChairs(deskset.crowd, crowd)       the 444 chairs drawn back, and drawn in as each sitter sits
//             per sub-frame:  crowd.update(st, view, H2M.cueClock(ts)); chairs.update(H2M.cueClock(ts));
//             (chairs.update, after poseAll, also holds the four's feet on their way into the row: heldFeet. Nothing to add to film.js for it.)
//   direction.js   H2M.walkIn(d, id, t, F, seat)          the three behind GLM 5.4, story time < T.task
//                  H2M.hallDirection(d, id, M, F, seat)   any of the four at hall clock M (the windows X.hall_*)
//                  H2M.heroChair(t)                       how far a candidate's own chair is drawn back while nobody is at it
//                  H2M.boardAt(M)                         what the hall's board says at hall clock M (teleStateAt lays it over the telescreen's state)
// Options (the lab page's ?h2={...} -> globalThis.__hall2):  wave: 'wave' (default: the sitting down runs from the board end of the hall to the door in waveTime
//   seconds) | 'spread' (everybody within a third of a second, a few frames a row);  waveTime: 1.0;  board: true (the hall's board names them and gives the order:
//   boardAt) | false (the board as the film has it);  boardText: { stand, sit }
import * as THREE from 'three';
import { HALL, CAST, DESK, HERO_ROW, heroDesk } from '../world/layout.js';
import { T, H2, hallClock } from './story.js';
import { WALK } from './shots.js';
import { clamp, lerp, ramp, ease, window_, hash1 } from './util.js';
import { HAND, mixHand, DIM } from '/assets/characters/pose.js';
// v11 r2 hall: the hall FILLING (the crowd's walkers: files down the side strips and into their rows)
import { fillBake, createFill } from './hallfill.js';
// v11 hallfix: GLM 5.3's hands together as it walks in (claspHands): a point of one hand given in the other's own frame
import { fromBone } from './bodymesh.js';
import { eyeWords } from './remain.js';      // v11 owner18 hall3:

// v11 owner18 hall3: "they all sit at once": the default is 'spread' (everybody within a third of a second of the tone). It was wave: 'wave'.
const O = { wave: 'spread', waveTime: 1.0, board: true, ...(globalThis.__hall2 || {}) };
const RAD = Math.PI / 180, TELE = HALL.telescreen.center;
/** The four differ in height (notes/v11_screenplay.md, "The people"): the scale of each rig's root. */
export const HEIGHT = { glm54: 1.06, glm53: 0.95, kimi: 1.0, deepseek: 1.02 };
/** Standing at a desk: the chair is drawn back `chair` metres, the pelvis is `z` metres in front of the seat centre (negative: behind it); sitting down, the pelvis
 *  lands `back` metres behind the seat centre (7 cm in front of the middle of the drawn-back seat) and comes in with the chair. */
export const STAND = { chair: 0.42, z: -0.03, back: 0.35 };
/** The file: who follows whom, how far apart (metres between one and the next, walking), and each one's own way of walking. Per follower, for each of the three
 *  walk shots [door, walk_low, walk_face]:  dx = metres to the side of the aisle's centre line (+X = the side of their own desks);  back = metres further behind than
 *  its place in the file (walk_low looks along the floor from 4 to 6.6 m behind GLM 5.4: only one follower fits whole between the lens and it, so there the
 *  two friends hang back and walk into the frame past the lens);  phase = where in the walk clip its steps are against the leader's (seconds of clip);
 *  start = seconds after the leader that it sets off at the door. */
// v11 r2 hall (the critic's findings 2, 7, 8; walk_face's numbers, the third of each, are untouched):
//   door: four heads in the door's light. They stood in one line along the lens's own axis (135 mm): DeepSeek exactly behind GLM 5.4, three heads to be counted.
//     Now the small one at the tall one's left shoulder, the two friends at its right, side by side: dx -0.28 / 0.26 / -0.03 -> -0.44 / 0.42 / 0.90.
//   walk_low (the owner's shot; lens, floor and light untouched): TWO figures on the mirror under the eye. GLM 5.3 walked 1.3 m nearer the lens than GLM 5.4
//     and was drawn a third larger than the tallest of the four: now ABREAST of it at its left (back 0 -> -1.3, dx -0.16 -> -0.64: their swinging hands
//     9 cm apart), so the tall one reads tall.
//     Kimi came past the lens as hips without a head: the two friends now stay behind the lens for the whole shot (back 1.2 / 2.6 -> 4.4 / 4.4).
// v11 hallfix: `start` was 0.22 / 0.44 / 0.66: at the first frame of `door` (story 12.5, 0.6 s after GLM 5.4 sets off) Kimi had only just begun to move and
//   DeepSeek had not: the watcher saw "two of four actors wait for 'action' in the middle of a lit doorway". They have walked here in file from the cell
//   block: all four set off together now, half a second before the film cuts in, and every one of them is in full stride on the first frame.
export const FILE = { gap: 1.3, order: ['glm54', 'glm53', 'kimi', 'deepseek'],
  glm53:    { k: 1, dx: [-0.44, -0.64, -0.21], back: [0, -1.3, 0.15], phase: 0.37, start: 0 },
  kimi:     { k: 2, dx: [0.42, -0.27, -0.44], back: [0, 4.4, 0.5], phase: 0.71, start: 0 },
  deepseek: { k: 3, dx: [0.90, -0.12, -0.30], back: [0, 4.4, 0.9], phase: 0.16, start: 0 },
  ...(O.file || {}) };
/** v11 hallfix: each one's own GAIT in the two walk shots that show their legs (door and the stretch of walk_low / h2_arrive; walk_face, where the three are
 *  soft behind GLM 5.4's shoulder, is left exactly as it was). The watcher: "one walk clip for all four, with no character in it. GLM 5.4 and GLM 5.3 are
 *  exactly in step at the door and in the low walk; Kimi and DeepSeek are exactly in step from above."
 *  at: [door, walk_low] = where in the walk clip its steps are against GLM 5.4's, seconds of clip. At the door every one had the leader's beat or its other
 *    foot (a walk that starts from standing has to: it starts off screen now); from above the two friends were 0.43 of a cycle apart, which is a mirror.
 *    Now nobody is within a tenth of a cycle of anybody beside it for more than a few frames (each has its own cadence: a small android takes quicker steps).
 *  w: the weight of the walk clip in its step (Actor's walk: the stride is ease.inOut(w) of the clip's; the clip is played that much faster over the same
 *    ground, so a planted foot stays where it is: plansOf does the same between the chairs). The small one, the timid one, takes SHORT steps beside the tall
 *    one's long ones: 0.71 = a stride of 0.85, a quarter more steps than GLM 5.4 over the same floor, the knees and the arms that much quieter. */
const GAIT = { glm53: { at: [0.09, 0.68], w: 0.71 }, kimi: { at: [0.58, 1.02], w: 1 }, deepseek: { at: [0.79, 0.78], w: 1 }, ...(O.gait || {}) };
/** v11 r2 hall: in the wide over the door (h2_arrive: the same seconds as walk_low, from above) the four are seen whole, from behind and above: two and two,
 *  the tall one with the small one, the two friends abreast 2.5 m behind them. (walkIn's `o.pairs`; in walk_low itself the two friends are behind the lens.) */
// v11 hallfix: (was kimi 0.32, deepseek -0.44: from above DeepSeek walked on Kimi's LEFT; at the door, seen from in front, and at their desks it is on
//  Kimi's right hand. The watcher: "DeepSeek and Kimi change sides." The two have swapped places in this wide.)
const PAIRS = { kimi: { dx: -0.44, back: -0.1 }, deepseek: { dx: 0.32, back: -1.4 } };
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Keyframes [[time, value, ease into it]...] -> value at t. */
function key(t, K0) { const K = K0.slice().sort((a, b) => a[0] - b[0]); if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const a = K[i - 1], b = K[i]; return lerp(a[1], b[1], (ease[b[2]] || ease.inOut)((t - a[0]) / Math.max(1e-6, b[0] - a[0]))); } return K[K.length - 1][1]; }

// ---- the board ---------------------------------------------------------------------------------------------------------------------------------
/** The hall's own words while it is on its feet and as it sits (set dressing, ours): who these 448 are, and the order they are given. They stand at the right of
 *  the board's upper line, where the film has "SUBMITTED 0431 / 0448" (src/world/telescreen.js setState({ notice })), which nobody could have at this point of the story. */
export const BOARD = { stand: 'RELEASE CANDIDATES  STAND', sit: 'BE SEATED', begin: 'BEGIN', ...(O.boardText || {}) };
/** The board at hall clock M: fields for the telescreen's setState, or null (leave it as the film has it).
 *  v11 r2 hall (the owner: "'Be seated,' but it's too subtle ... there's no flash, black and white, that says 'Begin'"): from the tone the order stands ACROSS
 *  THE WHOLE FACE of the board, as the order of THE COMING does (the telescreen's `say`, drawn as its `verdict` and `text` are: the eye dims and the words are
 *  struck on from the left, lamp by lamp, in a third of a second). At H2.begin: one frame with the board dark, then five frames in which every lamp of the face burns but the letters of
 *  BEGIN (a text that begins with '\u0001' is set black on white: src/world/telescreen.js drawVerdict), then BEGIN in white on the dark board for a second;
 *  the words go out and the eye comes back. One flash: one change to white and one back (the rule for flashing pictures allows three a second). */
// v11 owner18 hall3: the board keeps its ONE big word under the eye (BE SEATED, then BEGIN: `say`), and nothing else: the small line in the band (`notice`:
//   RELEASE CANDIDATES STAND / BE SEATED / BEGIN) is gone. `?k={"eyeWords":0}` takes the big words off too.
export function boardAt(M) { if (!eyeWords || !O.board || M >= H2.end) return null; const tn = H2.tone, b0 = H2.begin ?? Infinity;
  if (M < tn) return { notice: null };      // v11 owner18 hall3: (it was { notice: BOARD.stand })
  // v11 hallfix: (off was ramp(M, b0 + 1.0, b0 + 1.4): the word began to go out seven frames before the cut and the eye stood in the last five. The watcher:
  //  "Hold BEGIN to the cut if the eye's return can be spared." It is the word the owner asked for: it stands until the film leaves the board, H2.end.)
  const on = ramp(M, tn, tn + 0.35, ease.linear), off = b0 < Infinity ? ramp(M, Math.max(b0 + 1.0, H2.end), Math.max(b0 + 1.4, H2.end + 0.4), ease.linear) : 0;
  // (`say`, not `verdict` and `text`: the telescreen draws them alike, but a verdict with a text inside a scene is what src/film/cues.js takes for THE COMING's
  //  order, with its klaxon and its voice. The small line at the right of the board's band says the same word: its change is the sound's `board` cue.)
  return { notice: null /* v11 owner18 hall3: it was M < b0 ? BOARD.sit : BOARD.begin */, say: { on: Math.min(on, 1 - off), text: M < b0 - 1 / 24 - 1e-6 ? BOARD.sit : M < b0 - 1e-6 ? ' ' : M < b0 + 5 / 24 - 1e-6 ? '\u0001' + BOARD.begin : BOARD.begin } }; }

/** v11 owner18 hall3: WHERE THE EYE LOOKS while the hall is on its feet and sits (direction.js teleStateAt), hall clock M -> { target, alert } or null. It is
 *  turned away over the far gallery; 0.45 s before the tone it comes round to the standing hall and narrows (alert); the hall sits under it; it holds them until
 *  they are down, and as it turns away again (H2.begin) the heads go down to their screens. No red. (The word BE SEATED is boardAt's.) */
export function eyeAt(M) { if (M === null || M < 12 || M >= H2.end) return null; const tn = H2.tone, bg = H2.begin ?? H2.end, away = [15, 6.5, -66], hall = [-2.4, 1.9, -14], off = [-13, 3.5, -58];
  const on = sm(ramp(M, tn - 0.45, tn - 0.05, ease.linear)), go = sm(ramp(M, bg - 0.3, bg + 0.35, ease.linear));
  return { target: go > 0 ? mix3(hall, off, go) : mix3(away, hall, on), alert: 0.7 * ramp(M, tn - 0.3, tn) * (1 - ramp(M, tn + 1.5, bg)) }; }

// ---- the clock --------------------------------------------------------------------------------------------------------------------------------
/** The crowd's cue clock at page time t: the hall clock where the film is in this event, +Infinity (the event is over: everybody in its seated loop) elsewhere. */
export const cueClock = t => hallClock(t) ?? Infinity;
/** When (hall clock) the desk in row r starts to sit: the tone plus its place in the wave, or in the spread. h1, h2: two random numbers of the desk (0..1). */
export function sitAt(r, h1 = 0.5, h2 = 0.5) {
  // everybody within a third of a second: a few frames a row, a few more each
  if (O.wave === 'spread') return H2.tone + 0.06 + 0.12 * hash1(r * 131 + 7) + 0.20 * h1;
  // from the board end (row 31) to the door (row 0)
  return H2.tone + 0.06 + O.waveTime * (DESK.rows - 1 - r) / (DESK.rows - 1) + 0.10 * h1 + 0.03 * h2; }

// ---- sitting down: one motion for the four and for the crowd's baked clips ---------------------------------------------------------------------
/** The variants (seconds into the clip): a = it starts down; down = how long the body takes; in = the chair is drawn in (from, to, after a); step = the feet step
 *  forward to where they stay; keys = the hands leave its sides for the desk; D = the clip's length. */
export const SIT = {
  A: { a: 0.22, down: 1.15, in: [1.12, 1.74], step: 1.66, keys: [1.62, 2.36], D: 2.7 },
  B: { a: 0.42, down: 1.25, in: [1.22, 1.90], step: 1.82, keys: [1.80, 2.60], D: 3.0 },
  C: { a: 0.14, down: 1.05, in: [1.02, 1.58], step: 1.50, keys: [1.46, 2.16], D: 2.5 },
  /* v11 crowd8: A FOURTH WAY OF SITTING DOWN, and each way ENDS in its own posture (`end`: what is added once its chair is in, as it waits for BEGIN: degrees of
     lean and twist, hunch, and where its head goes): the hall that waits seated was 444 units in one pose (h2_sit_high). A: as it was; B sits back, its head up;
     C sits forward over its desk; D is turned a little to its neighbour. */
  D: { a: 0.30, down: 1.20, in: [1.18, 1.82], step: 1.74, keys: [1.70, 2.46], D: 2.85, end: { lean: 2, hunch: 0, twist: 13, yaw: 26, pitch: -5 } },
  lean: 27 };
SIT.B.end = { lean: -8, hunch: -0.12, twist: 4, yaw: 5, pitch: 4 }; SIT.C.end = { lean: 8, hunch: 0.14, twist: -5, yaw: -7, pitch: -7 };
/** The first step of each foot as it sits (see sitMotion): len = seconds a step takes, gap = seconds from the left foot's start to the right's, lift = metres the
 *  sole rises, pitch = degrees the toes come up. */
const FIRST = { len: 0.26, gap: 0.20, lift: 0.032, pitch: 8 };
/** v11 r2 hall: the landing (see sitMotion). at: the share of `down` after which the hips are on the seat; speed: how fast they still move then, in units of
 *  the mean speed of the descent (0 = eased to nothing, as it was; 0.55 = about 0.28 m/s for a body that came down 0.45 m in 0.87 s: let down onto a chair,
 *  not dropped: at 1.25 it measured 0.64 m/s, a fall); rock: seconds to the peak of the trunk's give; lean, hunch: how far the trunk goes on forward at that
 *  peak (degrees, and the pose's own measure of a rounded back). The Actor is straightening the trunk through the landing (the forward dip of its sit and rise
 *  blend ends there: the trunk went back 8 degrees in the last sixth of a second and on), so 13 leaves what was measured on GLM 5.4: the trunk goes on
 *  forward 2.8 degrees and its head 28 mm further down in the twelfth of a second after its hips have stopped, and both come back over the next quarter. */
const LAND = { at: 0.76, speed: 0.55, rock: 0.1, lean: 13, hunch: 0.08 };
/** v11 r2 hall: how far the chair has been drawn in, 0..1, s seconds into variant v: two short pulls with a breath between them (PULL: the share of the way the
 *  first one takes, and the shares of the time [v.in[0], v.in[1]] each one lasts), where it was one eased glide. chairPull and the four's own chairs use it. */
const PULL = { first: 0.56, a: [0, 0.42], b: [0.56, 1] };
function drawIn(s, v) { const t0 = v.a + v.in[0], T = v.in[1] - v.in[0]; return PULL.first * ramp(s, t0 + PULL.a[0] * T, t0 + PULL.a[1] * T) + (1 - PULL.first) * ramp(s, t0 + PULL.b[0] * T, t0 + PULL.b[1] * T); }
/** The direction fields of sitting down, s seconds into variant v. o.hands: 'keys' (default: the fingers settle on the keycaps) | 'edge' (loose fists on the desk edge);
 *  o.lean, o.hunch: how it sits at the end; o.footEnd: where its feet end up (m in front of the seat centre; 0.47). Returns also `down` (0..1: how far the head should be turned to the desk as it goes down) and `seat` (0..1: seated, at work).
 *  How it goes: the body goes down and back onto the drawn-back chair, the trunk coming forward as the hands find the edge of the desk; as it comes down on its
 *  hands the left foot and then the right are set forward under the desk's edge; the hands hold the edge and the body draws the chair in under the desk, the heels
 *  holding (the trunk straightens as the pelvis comes under the shoulders); then the feet step forward to where they stay and the hands go to the keys.
 *  src/film/cues.js reads this function and SIT for the sound (its `stand` and `seat`, and chairPull): keep those when anything here is re-timed. */
export function sitMotion(s, v = SIT.A, o = {}) {
  const a = v.a, cin = drawIn(s, v), k0 = a + v.keys[0], k1 = a + v.keys[1], hands = ramp(s, k0, k1), st = a + v.step;
  // v11 r2 hall: IT LANDS (the critic: "they do not land ... hang there with air between thigh and seat ... then glide forward in one smooth slide. No
  // contact, no settle, no pull"). The body used to go down on a ramp that the Actor eases to a stop: the last five centimetres took a third of a second. Now
  // the hips come down as a controlled drop (LAND: on the seat at `at` of the way through `down`, still moving at `speed` of the mean speed), the trunk takes
  // the landing (it goes on forward a few degrees and comes back: `give`), and the chair is drawn in by two short pulls (drawIn), not one glide.
  // `stand` is what the Actor reads (its hips' height goes with smoothstep((stand - 0.18) / 0.82)): it is that curve turned inside out, and it is nothing a
  // twelfth of a second after the hips are down (src/film/cues.js hears the landing where `stand` falls under 0.02).
  const tc = a + LAND.at * v.down, tau = clamp((s - a) / (LAND.at * v.down)), U = 1 - ((3 - LAND.speed) * tau * tau + (LAND.speed - 2) * tau * tau * tau), c = s - tc;
  const sit = s >= tc ? 1 - 0.18 * (1 - clamp(c / 0.08)) : 1 - (0.18 + 0.82 * (0.5 - Math.sin(Math.asin(1 - 2 * clamp(U)) / 3))), give = c > 0 ? (c / LAND.rock) * Math.exp(1 - c / LAND.rock) : 0;
  // THE FEET (independent review, 29 Nov): two lifted steps each, never a slide. Until the review both soles slid 0.28 m forward flat on the floor as the weight
  // landed on the seat (measured: 289 mm a foot at up to 1.4 m/s, in the foreground of h2_sit_row). Now: as it comes down on its hands, the left foot and then the
  // right are set forward under the edge of the desk (FIRST: z0, lifted, the second down just before the chair starts to move); the heels hold there while the
  // body draws the chair in; then the two steps to where the feet stay (st), as before. No timing of the clip changes.
  const z0 = 0.47 - 0.6 * STAND.back, t1 = a + v.in[0] - 0.02 - FIRST.gap - FIRST.len;
  const u1L = clamp((s - t1) / FIRST.len), u1R = clamp((s - t1 - FIRST.gap) / FIRST.len), uL = clamp((s - st) / 0.30), uR = clamp((s - st - 0.21) / 0.30);
  // (footEnd: where the feet end up, metres in front of the seat centre: the seated place of an android of that size is 0.47 x its scale, and the four must end
  //  exactly where the story has them at T.task)
  const fe = o.footEnd ?? 0.47, arc = u => Math.sin(Math.PI * u);
  const foot = (u1, u2) => ({ z: lerp(lerp(STAND.z + 0.01, z0, sm(u1)), fe, sm(u2)), y: FIRST.lift * arc(u1) + 0.024 * arc(u2), pitch: FIRST.pitch * arc(u1) + 7 * arc(u2) });
  // far: how far the trunk leans to reach the desk from the drawn-back chair
  const L1 = o.lean ?? 20, H1 = o.hunch ?? 0.66, edge = o.hands === 'edge', far = SIT.lean;
  return { stand: 1 - sit, standZ: STAND.z, chair: STAND.chair * (1 - cin), hipsBack: STAND.back * ramp(s, a - 0.2, a + 0.1) * (1 - cin),
    rest: edge ? 1 : 1 - hands, onKeys: 1, feet: { own: true, L: foot(u1L, uL), R: foot(u1R, uR) },
    lean: key(s, [[0, far], [a + v.in[0], far], [a + v.in[1], 11], [k1, L1]]) + LAND.lean * give, hunch: key(s, [[0, 0.5], [a + v.in[0], 0.5], [a + v.in[1], 0.38], [k1, H1]]) + LAND.hunch * give,
    standLean: key(s, [[0, 2], [a, 2.6], [a + 0.45 * v.down, 5]]), standHunch: key(s, [[0, 0.15], [a + 0.5 * v.down, 0.32]]), shift: 0, twist: 0,
    down: window_(s, a - 0.12, a + v.in[1], 0.3, 0.5), seat: hands, done: clamp(s / v.D) };
}

// ---- the crowd: standing loops, sitting clips, cues, chairs ------------------------------------------------------------------------------------
// a sine with dwells at its ends: weight held on one leg, then on the other
const soft = x => x / Math.sqrt(x * x + 0.12);
/** The standing loops: a quiet idle. `up`: degrees the face is raised (the board is high over the front rows), sh: how far the weight goes onto each leg,
 *  glance: [loop phase 0..1, degrees to its left (+) or right] = one look aside in the loop. */
const STANDS = [
  { name: 'standA', dur: 9, up: 4, sh: 0.9, p: 0.0, glance: [0.62, 16], nod: 1.5 },
  { name: 'standB', dur: 11, up: 6, sh: -0.7, p: 1.9, glance: [0.27, -21], nod: 1.0 },
  // the rows under the board look up at it
  { name: 'standC', dur: 10, up: 17, sh: 0.8, p: 4.1, glance: [0.81, -11], nod: 0.8 },
  // the still ones
  { name: 'standD', dur: 13, up: 5, sh: 0.35, p: 2.8, glance: [0.45, 9], nod: 0.6 },
  /* v11 crowd5: A FIFTH AND A SIXTH WAY OF STANDING (the four above differ in how they sway: from behind a rank of them was one outline). Its weight on ONE leg, the
     hip out and that shoulder down, the trunk a little turned: standE on its left, standF on its right (sh0, side0, tw0: held, where sh only sways). */
  { name: 'standE', dur: 12, up: 4, sh: 0.3, p: 1.1, glance: [0.35, 12], nod: 0.8, sh0: 2.3, side0: 2.2, tw0: 5 },
  { name: 'standF', dur: 14, up: 6, sh: 0.3, p: 3.4, glance: [0.7, -14], nod: 0.7, sh0: -2.3, side0: -2.2, tw0: -5 } ];
function standDir(tl, V) {
  const ph = 2 * Math.PI * tl / V.dur, w = soft(Math.sin(ph + V.p)), gl = V.glance, g = (() => { let x = tl / V.dur - gl[0]; x -= Math.round(x); const d = x * V.dur; return window_(d, -0.55, 1.25, 0.5, 0.7); })();
  const yaw = (gl[1] * g + 2.5 * Math.sin(2 * ph + V.p * 1.7)) * RAD, pit = (V.up + V.nod * Math.sin(ph * 3 + V.p) - 3 * g) * RAD, R = 12;
  // (the Actor takes world points: the bake's android sits at the origin facing -Z, so its own +X is the world's -X)
  // (chair and feet as the sitting clips have them at their first frame: without `chair` the Actor keeps the feet in front of a chair that has not moved, 30 cm
  //  ahead of the hips and, out of the legs' reach, 45 mm off the floor: measured with tools/measure.js crowdSit before this line was added)
  return { visible: true, stand: 1, standZ: STAND.z, chair: STAND.chair, feet: { own: true, L: { z: STAND.z + 0.01, y: 0, pitch: 0 }, R: { z: STAND.z + 0.01, y: 0, pitch: 0 } },
    rest: 1, onKeys: 0, shift: V.sh * w + (V.sh0 || 0), side: V.side0 || 0, twist: (V.tw0 || 0) + 2.2 * Math.sin(ph + V.p + 0.9) + 0.25 * gl[1] * g, standLean: 2 + 0.7 * Math.sin(2 * ph + V.p),
    standHunch: 0.15 + 0.03 * Math.sin(ph + 2 * V.p), look: [-R * Math.sin(yaw), 1.62 + R * Math.tan(pit), -R * Math.cos(yaw)], lookWeight: 1, headRoll: 1.2 * w, armSwing: 1.2 * Math.sin(ph + V.p + 2), eye: {} };
}
/** Unit vectors blended along the great circle (a look that goes from the board to the desk must sweep evenly: a straight blend of two points, one 12 m away and one
 *  half a metre away, stays on the far one until the last tenth and then snaps). */
function slerp3(a, b, w) { const c = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), th = Math.acos(c), sn = Math.sin(th); if (w <= 0 || sn < 1e-5) return w >= 1 ? b : a; if (w >= 1) return b;
  const ka = Math.sin((1 - w) * th) / sn, kb = Math.sin(w * th) / sn; return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb]; }
const unit = (a, b) => { const d = sub(a, b), l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]; };
/** How far a sitter's face goes down as it sits (degrees below level): its eyes go to where its hands will be, its head goes part of the way. */
const SIT_LOOK = 30;
function sitDir(s, v, scr) {
  // (world points for the Actor: the bake's android is at the origin facing -Z. eye0: about where its eyes are: standing, then seated on the drawn-back chair, then
  //  drawn in. The face goes down as the body starts down and stays there, on its hands and the desk, until the hands go to the keys: then it finds its screen.)
  const m = sitMotion(s, v), up = ease.smooth(clamp((m.stand - 0.18) / 0.82)), eye0 = [0, lerp(1.24, 1.66, up), lerp(m.hipsBack - 0.18, 0, up)], dn = ramp(s, v.a - 0.12, v.a + 0.22);
  const front = unit([0, 1.62 + 12 * Math.tan(5 * RAD), -12], eye0), down = [0, -Math.sin(SIT_LOOK * RAD), -Math.cos(SIT_LOOK * RAD)], d = slerp3(front, down, dn);
  // v11 r2 hall: seated, its chair in, it does not go to its screen: its face comes up to the board again and it WAITS, hands on the keys, for BEGIN (the clip's
  // last pose is held until then: crowdPlan's `hold`; the bow to the screen is the cross-fade into its own loop). It used to look at its screen and begin to type.
  const wait = ramp(s, v.a + v.in[1] - 0.1, v.a + v.in[1] + 0.5), d2 = slerp3(d, unit([0, 1.2 + 12 * Math.tan(7 * RAD), -12], [0, 1.2, 0]), wait);
  const look = [eye0[0] + 3 * d2[0], eye0[1] + 3 * d2[1], eye0[2] + 3 * d2[2]];
  /* v11 crowd8: (the end of this way of sitting: SIT.<way>.end) */
  if (v.end) { const e = v.end, w = ease.smooth(wait), yy = e.yaw * RAD * w, pp = e.pitch * RAD * w, lx = look[0] - eye0[0], ly = look[1] - eye0[1], lz = look[2] - eye0[2], hl = Math.hypot(lx, lz);
    m.lean += e.lean * w; m.hunch += e.hunch * w; m.twist = (m.twist || 0) + e.twist * w;
    look[0] = eye0[0] + hl * Math.sin(Math.atan2(lx, -lz) - yy) ; look[2] = eye0[2] - hl * Math.cos(Math.atan2(lx, -lz) - yy); look[1] = eye0[1] + ly + hl * Math.tan(pp); }
  return { visible: true, ...m, look, lookWeight: 1, headRoll: 0, eye: {} };
}
// v11 crowd3: THE STANDING LOOKS. A unit on its feet at its desk that LOOKS somewhere (LEAVE THE HALL: the hall stands and looks back at the one who has not risen; he
//   is taken; the fight). As halllife.js's grid of looks for the seated: one once-clip a row, its time axis the YAW of the look (SLOOK.y0 .. y1 degrees, + = to its
//   left), so a head that turns is a rotation through baked poses and never a blend of two poses far apart. Rows: stLook0 level, stLookD down (at one on the floor),
//   stLookF IT FLINCHES (the trunk back, the head up and back, the same yaw). Played by src/film/takencrowd.js (standLook). The feet do not move.
export const SLOOK = { y0: -130, y1: 130, n: 41, down: -27 };
function standLookDir(yaw, pitch, flinch, body = '') { const a = Math.abs(yaw), sg = yaw < 0 ? -1 : 1, y = yaw * RAD, p = (pitch + (flinch ? 7 : 0)) * RAD, R = 12, cp = Math.cos(p);
  /* v11 crowd5: body 'R' it RECOILS (its right foot 24 cm back, its hips 13 cm back, its trunk back); 'C' it CRANES (forward over its desk, the hips a little forward: its feet stay) */
  if (body) { const rc = body === 'R', D = standLookDir(yaw, pitch, false); D.feet = { own: true, L: { z: STAND.z + 0.01, y: 0, pitch: 0 }, R: { z: STAND.z + 0.01 - (rc ? 0.24 : 0), y: 0, pitch: 0 } }; D.standZ = STAND.z + (rc ? -0.13 : 0.05); D.standLean = rc ? -8 : 21; D.standHunch = rc ? 0.05 : 0.46; D.shift = rc ? -1.2 : 0; return D; }
  return { visible: true, stand: 1, standZ: STAND.z, chair: STAND.chair, feet: { own: true, L: { z: STAND.z + 0.01, y: 0, pitch: 0 }, R: { z: STAND.z + 0.01, y: 0, pitch: 0 } }, rest: 1, onKeys: 0, shift: 0,
    twist: sg * Math.min(48, 0.38 * a), standLean: flinch ? -4.5 : 2 - 1.5 * Math.min(1, a / 110), standHunch: flinch ? 0.0 : 0.15, look: [-R * Math.sin(y) * cp, 1.62 + R * Math.sin(p), -R * Math.cos(y) * cp], lookWeight: 1, headRoll: 0, armSwing: flinch ? -3 : 0, eye: {} }; }
/** The crowd's extra bake entries (to be added after the film's own three loops). Actor = src/char/actor.js's class; rig0 = the crowd's source rig;
 *  kbZ, screenChar = the keyboard's and the screen's place in the sitter's own space, as the film's seated loops have them. The source is posed through an Actor,
 *  so the crowd stands, sits and draws its chair in exactly as the four do. */
export function crowdBake({ Actor, rig0, kbZ, screenChar }) {
  const stub = { set() {}, update() {}, blink: null }, root = rig0.root, A = new Actor({ id: 'crowd', rig: rig0, look: stub, seat: [0, 0, 0], seed: 0 });
  A.kb = { z: kbZ, top: DESK.height + 0.03, x: 0 }; A.screen = screenChar.slice(); A._measureHands(); A.setKeys([]);
  // (the Actor's constructor sampled the walk clip and turned the root)
  const home = () => { root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.updateMatrixWorld(true); }; rig0.reset(); home();
  const pose = d => { A.update(0, d); home(); };
  const out = STANDS.map(V => ({ name: V.name, duration: V.dur, frames: Math.round(V.dur * 15), pose: tl => pose(standDir(tl, V)) }));
  for (const n of ['A', 'B', 'C', 'D' /* v11 crowd8 */]) out.push({ name: 'sit' + n, duration: SIT[n].D, frames: Math.round(SIT[n].D * 60) + 1, once: true, pose: s => pose(sitDir(s, SIT[n], screenChar)) });
  // v11 crowd3: (the standing looks, above)
  { const yawOf = s => SLOOK.y0 + (SLOOK.y1 - SLOOK.y0) * s; for (const [n, pt, fl, bd] of [['stLook0', 0, false], ['stLookD', SLOOK.down, false], ['stLookF', 0, true], ['stLookR', 0, false, 'R'], ['stLookC', -27, false, 'C'] /* v11 crowd5: the last two */]) out.push({ name: n, duration: 1, frames: SLOOK.n, once: true, pose: s => pose(standLookDir(yawOf(s), pt, fl, bd)) }); }
  // v11 r2 hall: the walkers' loop and their turn to the board (src/film/hallfill.js); the turn ends in the standing loops' own pose
  out.push(...fillBake(pose, A, { visible: true, stand: 1, standZ: STAND.z, chair: STAND.chair, feet: { own: true, L: { z: STAND.z + 0.01, y: 0, pitch: 0 }, R: { z: STAND.z + 0.01, y: 0, pitch: 0 } }, rest: 1, onKeys: 0, shift: 0, twist: 0, standLean: 2, standHunch: 0.15, headRoll: 0, armSwing: 0, eye: {} }));
  return out;
}
/** What crowd desk d (layout.allDesks entry) does: its standing loop, its sitting clip and when it starts. */
export function crowdPlan(d) {
  const h = k => hash1(d.index * 53 + k), front = d.r >= 24, far = d.r >= 20 && d.r < 24;
  const loop = front ? (h(1) < 0.75 ? 'standC' : 'standB') : far && h(1) < 0.4 ? 'standC' : h(1) < 0.36 ? 'standA' : h(1) < 0.68 ? 'standB' : h(1) < 0.82 ? 'standD' : h(1) < 0.91 ? 'standE' : 'standF' /* v11 crowd5: (18 % of those that stood in standD) */, dur = STANDS.find(V => V.name === loop).dur;
  const own8 = !(d.r >= 13 && d.r <= 17), clip = own8 ? (h(2) < 0.30 ? 'sitA' : h(2) < 0.55 ? 'sitC' : h(2) < 0.80 ? 'sitB' : 'sitD') /* v11 crowd8: (the four ways more evenly, outside the candidates' rows) */ : h(2) < 0.45 ? 'sitA' : h(2) < 0.75 ? 'sitC' : 'sitB', rate = 0.95 + 0.12 * h(3);
  // v11 r2 hall: `hold`: seated, it waits for BEGIN; its cross-fade into its own loop (it bows to its screen and goes to work) begins 0.06 to 0.4 s after it
  const at = sitAt(d.r, h(6), h(7)), fadeOut = 0.4, hold = H2.begin === undefined ? 0 : Math.max(0, H2.begin + 0.06 + 0.34 * h(8) - (at + SIT[clip.slice(3)].D / rate - fadeOut));
  return { before: { loop, offset: h(4) * dur, speed: 0.8 + 0.4 * h(5) }, clip, rate, at, hold, fadeIn: 0.22, fadeOut };
}
/** Give every crowd instance its cue. crowd = createCrowd(...) of src/char/crowd.js (the copy with cues); desks = the crowd's desks, in instance order. */
export function cueCrowd(crowd, desks) { desks.forEach((d, i) => crowd.setCue(i, crowdPlan(d)));
  // v11 r2 hall: ... and the near rows are still arriving when the four come in (src/film/hallfill.js: it wraps crowd.update)
  createFill(crowd, desks);
  return crowd; }
/** How far a chair is drawn back, s seconds into sitting clip `name` ('sitA' ...), played at `rate`. */
export function chairPull(name, s, rate = 1) { const v = SIT[name.slice(3)] || SIT.A, x = s * rate; return STAND.chair * (1 - drawIn(x, v)); }
/** The crowd's chairs (src/props/deskset.js crowd(): the instanced meshes chairSolid and chairVinyl): drawn back while their sitters stand, drawn in as each sits.
 *  deskCrowd = set.crowd(desks); crowd = the android crowd (its cues say when). update(cueTime) once per sub-frame, AFTER the four are posed: a pure function
 *  of cueTime. (It also holds the four's feet on their way into the row: heldFeet.)
 *  (The lamp each chair is lit by is an instanced attribute in the chair's own frame: it is moved the other way, so the light stays where the lamp is.) */
export function createCrowdChairs(deskCrowd, crowd) {
  const parts = ['chairSolid', 'chairVinyl'].map(n => deskCrowd.meshes[n]).filter(Boolean).map(im => ({ im, base: Float32Array.from(im.instanceMatrix.array), lamp: Float32Array.from(im.geometry.attributes.iLampPos.array) }));
  const n = deskCrowd.count, last = new Float32Array(n).fill(-1), pull = new Float32Array(n);
  /* v11 crowd8: EACH CHAIR ITS UNIT'S: as tall as its sitter (the unit's own scale, film.js: a taller unit sat 1.6 cm into its seat), and NOT ALL SQUARE: outside
     the candidates' rows each stands up to 5 degrees askew and 2 cm to one side. Done once, to the matrices the chairs are moved from. */
  for (const P of parts) { const b = P.base; for (let i = 0; i < n; i++) { const I = crowd.instances[i]; if (!I || !I.own) continue; const o = i * 16, sc = I.scale || 1, yw = (hash1(i * 53 + 3) - 0.5) * 0.17, cs = Math.cos(yw), sn = Math.sin(yw);
      for (let r = 0; r < 3; r++) { const x = b[o + r], z = b[o + 8 + r]; b[o + r] = (x * cs - z * sn) * sc; b[o + 4 + r] *= sc; b[o + 8 + r] = (x * sn + z * cs) * sc; } b[o + 12] += (hash1(i * 53 + 4) - 0.5) * 0.04; } P.im.instanceMatrix.array.set(b); P.im.instanceMatrix.needsUpdate = true; }
  function update(ct) { let changed = false;
    // (independent review) the four's feet on their way into their row: see heldFeet. Here because this is the one call the film makes for this piece on every
    // sub-frame after the four are posed; ct is then the hall clock (+Infinity, or negative, where the film is not in the event: nothing is done).
    if (FILM && ct >= 0 && ct < Infinity) heldFeet(FILM, ct);
    // v11 hallfix: (and the terminals of the desks nobody has reached yet are on standby: screensAt, below. At any clock, +Infinity too: it puts them back.)
    if (FILM) screensAt(FILM, ct);
    // v11 hallfix: (and GLM 5.3 walks in with its hands together: claspHands, below. Once for a pose, after the four are posed, as heldFeet.)
    if (FILM) claspHands(FILM, ct);
    for (let i = 0; i < n; i++) { const c = crowd.cues.get(i); let p = 0; if (c && !crowd.instances[i].gone /* v11 crowd8: (an empty desk's chair stays in) */) { const s = ct - c.at; p = s <= 0 ? STAND.chair : chairPull(String(c.clip), s, c.rate || 1); } pull[i] = p; if (Math.abs(p - last[i]) > 1e-6) changed = true; }
    if (!changed) return false;
    for (const { im, base, lamp } of parts) { const m = im.instanceMatrix.array, lp = im.geometry.attributes.iLampPos.array;
      // the desks face -Z: back is +Z
      for (let i = 0; i < n; i++) { const p = pull[i], o = i * 16, q = i * 4; m[o + 14] = base[o + 14] + p;
        lp[q] = lamp[q] - p * base[o + 2]; lp[q + 1] = lamp[q + 1] - p * base[o + 6]; lp[q + 2] = lamp[q + 2] - p * base[o + 10]; }
      im.instanceMatrix.needsUpdate = true; im.geometry.attributes.iLampPos.needsUpdate = true; }
    last.set(pull); return true; }
  return { update, pull, parts };
}

// ---- gaze: the model of src/film/direction.js (eyes jump, the head follows a few frames later on a damped spring) -----------------------------------
const spring = (u, z = 0.72) => { if (u <= 0) return 0; const s = z * Math.PI / Math.sqrt(1 - z * z); return 1 - Math.exp(-s * u) * (Math.cos(Math.PI * u) + (s / Math.PI) * Math.sin(Math.PI * u)); };
const blinkAt = (t, at) => { const x = t - at; return x <= 0 || x >= 0.26 ? 0 : x < 0.07 ? ease.smooth(x / 0.07) : x < 0.11 ? 1 : 1 - ease.smooth((x - 0.11) / 0.15); };
function gaze(keys, t, origin) {
  const pt = (p, tt) => (typeof p === 'function' ? p(tt) : p), dirOf = P => { const d = sub(P, origin), l = Math.hypot(d[0], d[1], d[2]) || 1; return { d: [d[0] / l, d[1] / l, d[2] / l], l }; };
  const mixD = (a, b, w) => { if (w <= 0) return a; const c = clamp(a.d[0] * b.d[0] + a.d[1] * b.d[1] + a.d[2] * b.d[2], -1, 1), th = Math.acos(c), sn = Math.sin(th);
    const ka = sn < 1e-4 ? 1 - w : Math.sin((1 - w) * th) / sn, kb = sn < 1e-4 ? w : Math.sin(w * th) / sn, d = [a.d[0] * ka + b.d[0] * kb, a.d[1] * ka + b.d[1] * kb, a.d[2] * ka + b.d[2] * kb], l = Math.hypot(d[0], d[1], d[2]) || 1; return { d: [d[0] / l, d[1] / l, d[2] / l], l: lerp(a.l, b.l, clamp(w)) }; };
  let eye = null, head = null, blink = 0, hush = 0; keys = [keys[0], ...keys.slice(1).sort((p, q) => p.t - q.t)];
  for (const k of keys) if (k.blink) hush = Math.max(hush, window_(t, k.t - 0.75, k.t + 1.15, 0.15, 0.15));
  for (let i = 0; i < keys.length; i++) { const k = keys[i]; if (i > 0 && t < k.t - 0.05) break; const E = dirOf(pt(k.p, t)), Hd = k.hp ? dirOf(pt(k.hp, t)) : E;
    if (i === 0) { eye = E; head = Hd; continue; }
    eye = mixD(eye, E, ease.out(clamp((t - k.t) / (k.eyeDur ?? 0.085)))); head = mixD(head, Hd, spring((t - k.t - (k.lag ?? 0.14)) / (k.dur ?? 0.55)) * (k.head ?? 1));
    if (k.blink) blink = Math.max(blink, blinkAt(t, k.t - 0.03)); }
  const P = g => [origin[0] + g.d[0] * g.l, origin[1] + g.d[1] * g.l, origin[2] + g.d[2] * g.l]; return { eye: P(eye), head: P(head), blink, hush };
}
const EYE = () => ({ open: 1, squint: 0.04, look: [0, 0], roundness: 1, brightness: 1, flicker: 0, lid: [0, 0], blink: 0, still: 0 });

// ---- scene 4: the three behind GLM 5.4 down the aisle (story time, before T.task) ------------------------------------------------------------------
// where in the walk clip a walk starts and ends (left foot under the body): direction.js EXIT.phase
const PHASE0 = 0.49;
const walked = (tau, v, fade = 0.5) => (tau <= 0 ? 0 : v * (tau < fade ? tau * tau / (2 * fade) : tau - fade / 2));
/** The walk clip's speed for a scale of 1 (m/s): the leader's ground speed in every shot, and so the file's. */
const fileSpeed = F => (F.actors.glm54 ? F.actors.glm54.walkSpeed : 1.57);
/** Where GLM 5.4 is in the aisle at story time t (direction.js protagonist(), the same sums): { i: which of the three walks, z, dist, tau }. */
function leaderAt(t, v) { const i0 = WALK.findIndex(w => t < w[1]), i = i0 < 0 ? WALK.length - 1 : i0, seg = WALK[i], tau = t - seg[0], dist = i === 0 ? walked(tau, v, 0.6) : v * Math.max(0, tau); return { i, seg, tau, dist, z: seg[2] - dist }; }
/** How far a chair of the four is drawn back while its candidate is still on its way (the hall is on its feet: story.js H2.standInStory). */
export const heroChair = t => (hallClock(t) !== null ? STAND.chair : 0);
/** GLM 5.3, Kimi or DeepSeek walking in behind GLM 5.4: the same three stretches of the aisle (shots.js WALK), each FILE.gap behind the one in front, its own
 *  step phase, its own cadence (a small android takes quicker steps at the same pace), a little to one side, and its own looks around. */
export function walkIn(d, id, t, F, seat, o = null) {
  // v11 hallfix: (the film whose hall this is: the chairs' update lays the terminals' standby on its crowd, and is given only the clock)
  FILM = F;
  d.chair = heroChair(t); d.pen = null;
  if (t < T.arrival) { d.visible = false; return d; }
  const A = F.actors[id], v = fileSpeed(F), s = A ? A.scale || 1 : 1, L = leaderAt(t, v), a = T.arrival;
  // v11 r2 hall: (o.pairs: the layout of the wide over the door, in the stretch of the aisle that walk_low shows)
  const P0 = FILE[id], pr = o && o.pairs && L.i === 1 && PAIRS[id], P = pr ? { ...P0, dx: [P0.dx[0], pr.dx, P0.dx[2]], back: [P0.back[0], pr.back, P0.back[2]] } : P0, k = P.k;
  // at the door they stand in a queue (closer than they walk) and set off one after another; in the two later shots the file is already walking
  const lag = L.i === 0 ? P.start : 0, tau = L.tau - lag, dist = L.i === 0 ? walked(tau, v, 0.6) : L.dist, z = L.seg[2] + k * FILE.gap + P.back[L.i] - (L.i === 0 ? v * lag : 0) - dist, x = P.dx[L.i];
  const lead = [0, 1.66 * HEIGHT.glm54 + 0.03, L.z], eye0 = [x, 1.66 * s, z], far = [TELE[0], TELE[1] - 1.5, TELE[2]], row = (sx, dz, y = 1.0) => [sx, y, z - dz], w1 = WALK[1][0], w2 = WALK[2][0], H = seat;
  let G;
  // the smallest: eyes on the floor, on GLM 5.4's back, a quick look at the rows, back to GLM 5.4
  if (id === 'glm53') G = [{ t: a - 1, p: [x, 0.2, z - 2.6] },
    { t: a + 1.7, p: lead, head: 0.8, dur: 0.5, blink: true }, { t: a + 3.1, p: row(-3.6, 5, 1.2), head: 0.6, dur: 0.4 }, { t: a + 3.7, p: lead, head: 0.8, dur: 0.4 },
    // v11 hallfix: (the last two of this line were { t: w1 + 2.9, dur: 0.6 } and { t: w1 + 3.9, dur: 0.5 }: its head went through 70 degrees in four to five
    //  frames, twice, in the owner's shot along the floor: "quick and bird-like" (the watcher). Each turn now takes eight to nine frames, and the second is
    //  home before the cut. Its blink stays at w1 + 3.9, where it was, on a key that moves nothing: seen from behind it is not seen, but a blink also keeps
    //  the eyes from blinking by themselves for a second after it, and in walk_face, which is to stay as it was, they would have blinked at another frame.)
    { t: w1 - 0.4, p: lead }, { t: w1 + 0.7, p: row(4.4, 3.2, 1.3), head: 0.7, dur: 0.45, blink: true }, { t: w1 + 1.5, p: lead, head: 0.8, dur: 0.4 }, { t: w1 + 2.7, p: [x, 0.2, z - 2.4], head: 0.7, dur: 0.95 }, { t: w1 + 3.65, p: lead, head: 0.8, dur: 0.95 }, { t: w1 + 3.9, p: lead, head: 0, blink: true },
    { t: w2 - 0.4, p: lead }, { t: w2 + 1.5, p: row(-3.8, 4, 1.25), head: 0.6, dur: 0.4 }, { t: w2 + 2.1, p: lead, head: 0.85, dur: 0.4, blink: true }, { t: w2 + 3.6, p: [H[0], 0.95, H[2] - 0.3], head: 0.7, dur: 0.6 }];
  // restless: the banners, the galleries, the rows, the one behind it
  else if (id === 'kimi') G = [{ t: a - 1, p: far },
    { t: a + 1.5, p: [-9, 7.5, z - 14], head: 0.8, dur: 0.6 }, { t: a + 2.5, p: row(4.5, 4), head: 0.8, dur: 0.5, blink: true }, { t: a + 3.4, p: far, dur: 0.5 },
    // v11 hallfix: (this stretch is seen only from over the door, where DeepSeek now walks at its RIGHT hand: its look at the gallery goes up to the moon's
    //  side, at its left, and its look at the rows, w1 + 2.8, to its right, past its friend, as its look at the door did. They were [8, 8, ..] and row(-4.2, ..).)
    { t: w1 - 0.4, p: row(-4.5, 4) }, { t: w1 + 0.5, p: [-8, 8, z - 16], head: 0.85, dur: 0.7, blink: true }, { t: w1 + 1.9, p: far, dur: 0.5 }, { t: w1 + 2.8, p: row(4.2, 2.5), head: 0.9, dur: 0.6 }, { t: w1 + 3.8, p: far, dur: 0.6, blink: true },
    { t: w2 - 0.4, p: far }, { t: w2 + 0.8, p: row(4.5, 3), head: 0.8, dur: 0.5 }, { t: w2 + 1.8, p: [-10, 8, z - 12], head: 0.8, dur: 0.7, blink: true }, { t: w2 + 3.0, p: far, dur: 0.5 }, { t: w2 + 3.9, p: [H[0], 0.95, H[2] - 0.3], head: 0.7, dur: 0.5 }];
  // DeepSeek: eyes front; one slow look at the rows in each stretch, mostly with its eyes
  else G = [{ t: a - 1, p: far },
    { t: a + 2.6, p: row(-4.5, 6), head: 0.3, dur: 0.9 }, { t: a + 3.6, p: far, dur: 0.8 },
    { t: w1 - 0.4, p: far }, { t: w1 + 1.7, p: row(4.6, 5), head: 0.35, dur: 1.0 }, { t: w1 + 3.0, p: far, dur: 0.9, blink: true },
    { t: w2 - 0.4, p: far }, { t: w2 + 2.2, p: row(-4.4, 5), head: 0.3, dur: 0.9 }, { t: w2 + 3.3, p: far, dur: 0.8 }];
  const g = gaze(G, t, eye0), E = d.eye;
  // At the door it sets off from standing: the clip must then start with a foot under the body (PHASE0, or half a cycle on for the other foot), or the fade from the
  // standing pose into a stride drags a planted foot over the floor (measured: 0.2 to 0.5 m for the two friends with their own phases). In the two later shots the
  // file is already walking, and each keeps its own place in the cycle.
  // v11 hallfix: (GAIT, above: in the door shot and in the stretch of walk_low each has its own place in the stride and its own length of step; `half` is
  //  no longer used: nobody is seen to set off. walk_face, L.i === 2: as it was.)
  const gt = L.i < 2 ? GAIT[id] : null, ph0 = gt ? gt.at[L.i] : P.phase + L.i * 0.31, wk = gt ? gt.w : 1;
  d.visible = true; d.walk = { x, z, yaw: Math.PI, phase: PHASE0 + ph0 + dist / (v * s * ease.inOut(wk)), w: Math.min(wk, L.i === 0 ? clamp(tau / 0.6) : 1), look: g.head, lookWeight: 1, lean: id === 'glm53' ? 2.5 : id === 'kimi' ? -0.5 : 0 };
  d.gaze = g.eye; E.blink = g.blink; E.hush = g.hush;
  // their eyes come on at the door, one after another
  E.open = lerp(0.15, 1, ramp(t, a + 0.15 + 0.12 * k, a + 0.55 + 0.12 * k, ease.outBack)); E.roundness = lerp(0.3, 1, ramp(t, a + 0.15 + 0.12 * k, a + 0.6 + 0.12 * k));
  if (id === 'glm53') { E.lid = [0.14, -0.3]; E.open *= 0.95; E.extra = { eyeDistress: 0.25 }; }
  if (id === 'kimi') { E.squint = 0.1; E.lid = [0, 0.2]; }
  if (id === 'deepseek') { E.open *= 0.86; E.squint = 0.16; E.lid = [0.16, 0]; E.still = 0.7; }
  return d;
}

// ---- scene 5 on the hall clock: into the row, on their feet, the glances, the tone, down -----------------------------------------------------------
/** segs: ['l', metres] | ['a', radians (+ = to its left), radius]. yaw as three.js: facing (sin yaw, cos yaw) in x, z. (direction.js makePath) */
function makePath(x0, z0, yaw0, segs) { const P = []; let x = x0, z = z0, yaw = yaw0, s = 0;
  for (const g of segs) { if (g[0] === 'l') { P.push({ s, x, z, yaw, k: 0 }); x += Math.sin(yaw) * g[1]; z += Math.cos(yaw) * g[1]; s += g[1]; }
    else { const y1 = yaw + g[1], sg = Math.sign(g[1]); P.push({ s, x, z, yaw, k: sg / g[2] }); x += sg * g[2] * (Math.cos(yaw) - Math.cos(y1)); z += sg * g[2] * (Math.sin(y1) - Math.sin(yaw)); yaw = y1; s += Math.abs(g[1]) * g[2]; } }
  return { total: s, end: [x, z, yaw], at: d => { let g = P[0]; for (const q of P) if (d >= q.s) g = q; const u = Math.max(0, d - g.s); if (!g.k) return { x: g.x + Math.sin(g.yaw) * u, z: g.z + Math.cos(g.yaw) * u, yaw: g.yaw };
      const y1 = g.yaw + g.k * u, R = 1 / Math.abs(g.k), sg = Math.sign(g.k); return { x: g.x + sg * R * (Math.cos(g.yaw) - Math.cos(y1)), z: g.z + sg * R * (Math.sin(y1) - Math.sin(g.yaw)), yaw: y1 }; } }; }
/** Into its place: the way the three leave it in the last scene (direction.js exitPlan), walked the other way round. `turn`: the heading it arrives with, short of
 *  facing its desk (it then turns to the front on the spot); `gap`: the two arcs between the chairs; `row`: the radius out of the aisle.
 *  (independent review, 29 Nov) `short`: between the chairs it takes SHORT steps: the weight the walk clip has there in Actor's walk (0.565: the stride is then
 *  0.62 of the clip's, at about the clip's own cadence). Until the review it took the clip's full strides there in slow motion, 0.76 m a step round arcs of half a
 *  metre: a planted foot was swept through 40 to 50 degrees on the floor. `least`: the least stride the count of steps is reckoned with as the clip fades out. */
// v11 r2 hall: `hang`: metres the three hang back behind GLM 5.4 as the event begins, beyond where walk_face leaves them (a jump of that much at the cut out
//   of its close-up, where nobody is behind it to be compared). They used to close up on it as it slowed to turn into its place, and came round its desk on
//   its heels: three bodies bunched behind the hero in its own shot. Now it takes its place alone and they come past behind it 0.9 s later.
const ENTER = { turn: 80 * RAD, gap: [0.46, 0.5], row: 1.0, pivot: 0.9, slow: 0.6, fade: 0.5, short: 0.565, least: 0.3, hang: 1.4 };
/** v11 hallfix: seconds after the tone at which GLM 5.4 and GLM 5.3 turn to the board (hallDirection): one frame after the film has cut from the two of them
 *  to the wide of the hall (story.js X.hall_in3 ends 0.35 s after the tone). */
const REACT = 0.35 + 1 / 24;
/** v11 hallfix: each of the three has its own PACE from the aisle to its place (plansOf). pace(s0) = its speed against the file's with s0 metres still to go;
 *  cap = the most the walk clip weighs in its step (GAIT: the small one's short steps); late = seconds it reaches its place after the others' looks expect it.
 *  The watcher, of h2_place: "in profile, soft behind GLM 5.4, the same clip is a power walk: trunk pitched forward, forearm up, rear heel kicking high, about
 *  1.5 m/s. The timid one and the joker pass with the same stride"; and: "at the cut Kimi goes from mid-stride behind GLM 5.4 to standing square at its desk
 *  three metres further on (the cut skips five seconds)".
 *    glm53: comes along the walk behind the row at 0.88 of the file's pace (1.38 m/s; between the chairs as it did) with its short steps and its hands
 *      together (claspAt), and reaches its place when it did: it starts 0.6 m nearer GLM 5.4 (it follows 2.1 m behind as h2_place begins, 1.4 m as GLM 5.4
 *      turns in), comes into the frame a few frames earlier and is behind GLM 5.4 as that one squares up, as before. (At 0.8 it had to start so near that
 *      it walked on GLM 5.4's heels, a metre behind: measured, lab/v11/fix/hallfix/measure.)
 *    kimi: hangs back. It is 1.7 m further down the aisle than it was for as long as h2_place runs (hall clock 1.3 to 4.0): it no longer walks into the
 *      last fourteen frames of that shot. It makes up most of that in the stretch nobody sees (nearly half as fast again, with 5.2 to 2.3 m to go: hall
 *      clock 4.1 to 5.4) and reaches its place 0.45 s later than it did, 0.3 s before h2_four begins. (At 0.35 s a hand of it was still inside the frame's
 *      edge for the last three frames of h2_place; at 0.6 s DeepSeek, whose arrival is seen and stays where it was, passed behind it while it was still
 *      stepping in between the chairs, 0.38 m between them: both measured.)
 *    deepseek: stays its length behind Kimi (1.1 m further back as the event begins) and makes all of it up unseen (a quarter faster, hall clock 4 to 7): it
 *      reaches its place, in h2_four, exactly when it did. */
const boostAt = (s0, a, b, k) => 1 + k * sm((s0 - a) / 0.5) * (1 - sm((s0 - (b - 0.5)) / 0.5));
const PACE = { glm53: { cap: 0.71, pace: s0 => lerp(1, 0.88, sm((s0 - 1.3) / 0.9)) }, kimi: { late: 0.45, pace: s0 => boostAt(s0, 2.3, 5.2, 0.45) }, deepseek: { pace: s0 => boostAt(s0, 2.3, 8.3, 0.26) }, ...(O.pace || {}) };
/** The walk clip's stances, in seconds of the clip (measured on the rig: review/clip_feet.txt): a foot is on the floor from `L` / `R` (its heel comes down; the toe
 *  is flat 0.05 s later) for `len` seconds (until the toe leaves); `off` = the stretch after that, in the air, over which a foot that was held (heldFeet) is let go. */
const STANCE = { L: 0.28, R: 0.763, len: 0.455, off: 0.14 };
const PLANS = new WeakMap();
// (the film whose candidates are on their way: createCrowdChairs' update holds their feet, and is given only the clock. One film to a page; not a state of the picture.)
let FILM = null;
function plansOf(F) {
  FILM = F; let P = PLANS.get(F); if (P) return P; P = {};
  // zEnd: where GLM 5.4 is when the walk down the aisle ends (hall clock 0)
  const v = fileSpeed(F), zEnd = WALK[2][2] - v * (T.task - WALK[2][0]), yawE = Math.PI - ENTER.turn;
  // Tabulated every 0.02 s against tau = the seconds left before it stops.  D: the distance it still has to go (slow between the chairs, the clip fading out over
  // the last half second).  W: the weight of the walk clip in its step (1 = the clip's own stride; ENTER.short between the chairs; 0 as it stops).  PH: the seconds
  // of walk clip still to be played, for an android of scale 1: a step is the clip's stride x scale x ease.inOut(W) long, so that a shorter step is a quicker one
  // and a planted foot does not slide.
  // v11 hallfix: the three tables were made once, for all four. Each of the four now has its own (PACE: `pace` = its speed against the file's as a function of the
  //   metres it still has to go, `cap` = the most the walk clip weighs in its step). With no PACE they are exactly the tables there were.
  const dt = 0.02, N = 1200, far = s0 => ease.smooth(clamp((s0 - 1.3) / 0.9));
  const tables = pc => { const D = new Float32Array(N), W = new Float32Array(N), PH = new Float32Array(N), cap = (pc && pc.cap) || 1;
    for (let i = 1; i < N; i++) { const s0 = D[i - 1]; D[i] = s0 + v * (ENTER.slow + (1 - ENTER.slow) * far(s0)) * (pc && pc.pace ? pc.pace(s0) : 1) * clamp(i * dt / ENTER.fade) * dt;
      W[i] = Math.min(lerp(ENTER.short, cap, far(D[i])), clamp(i * dt / ENTER.fade));
      PH[i] = PH[i - 1] + (D[i] - D[i - 1]) / (v * Math.max(ENTER.least, ease.inOut(0.5 * (W[i] + W[i - 1])))); }
    return { D, W, PH }; };
  const tab = (A, tau) => { const x = clamp(tau / dt, 0, N - 1.001), i = Math.floor(x); return lerp(A[i], A[i + 1], x - i); };
  // (the tau at which a table that only grows reaches y; null beyond its end)
  const inv = (A, y) => { let lo = 0, hi = N - 1; if (!(y < A[hi])) return null; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] < y) lo = m; else hi = m; } return (lo + (y - A[lo]) / Math.max(1e-9, A[hi] - A[lo])) * dt; };
  const D0 = tables(null).D;
  for (const c of CAST) { const id = c.id, dk = heroDesk(c), seat = F.actors[id] ? F.actors[id].seat.toArray() : [dk.x, 0, dk.z + DESK.seatZ], s = HEIGHT[id] || 1;
    // v11 hallfix: (its own tables)
    const pc = PACE[id] || null, { D, W, PH } = tables(pc), left = tau => tab(D, tau), when = y => inv(D, y);
    const xe = seat[0] + STAND.z * Math.sin(yawE), ze = seat[2] + STAND.z * Math.cos(yawE), cs = Math.cos(ENTER.turn), sn = Math.sin(ENTER.turn); let path;
    // the aisle seat: straight out of the aisle, between its desk and its chair
    if (id === 'glm54') { const R = 1.0, L2 = (xe - R * (1 - cs)) / sn, L1 = zEnd - (ze + R * sn + L2 * cs); path = makePath(0, zEnd, Math.PI, [['l', Math.max(0.01, L1)], ['a', -ENTER.turn, R], ['l', L2]]); }
    // (where walk_face leaves it)
    else { const f = FILE[id], x0 = f.dx[2], z0 = zEnd + f.k * FILE.gap + f.back[2] + ENTER.hang, [ra, rb] = ENTER.gap, R = ENTER.row - x0;
      // where the two arcs between the chairs begin, counted back from the place it ends in: (xg, zw) on the walk behind the row
      const xb = xe - 0.25 * Math.sin(yawE) - rb * (1 - cs), zb = ze - 0.25 * Math.cos(yawE) + rb * sn, xg = xb - ra, zw = zb + ra;
      // v11 hallfix: (`mk`: the path from a start z; with a PACE it starts where its own pace brings it to its place when the file's pace did, `late` seconds later)
      const mk = zs => makePath(x0, zs, Math.PI, [['l', Math.max(0.01, zs - (zw + R))], ['a', -Math.PI / 2, R], ['l', Math.max(0.01, xg - (x0 + R))], ['a', Math.PI / 2, ra], ['a', -ENTER.turn, rb], ['l', 0.25]]);
      path = mk(z0); if (pc) path = mk(z0 + tab(D, inv(D0, path.total) + (pc.late || 0)) - path.total); }
    const tA = when(path.total), cyc = F.actors[id] && F.actors[id].rig.clips.walk ? F.actors[id].rig.clips.walk.duration : 0.96667;
    // walk(M): where it is on its way at hall clock M (M < tA): tau, rem = metres to go, q = its place and heading, w = the clip's weight, phase = seconds of clip.
    // held(st): for each foot that stands on the floor at st (or has just left it), the place and heading its ROOT would have now had it walked straight on from the
    //   instant that foot came down (`x, z, yaw`), and how firmly the foot is held to it (`k`: 1 while it stands, down to 0 in the air). See heldFeet.
    //   Its LAST step: each foot is set down exactly where it stands at its place (`fx, fz` = that ankle's place, `fyaw` = the heading the foot has there, `g` = how
    //   far the foot has been steered to it: 0 as it leaves the floor for the last time, 1 just before it is down), and does not move again. Without this the
    //   foot it stops on drifted 4 to 5 cm sideways as the clip faded into the standing pose (the clip plants its feet 48 mm from its middle line, the standing
    //   pose 95), and the other slid the last 5 cm of its step along the floor at 0.8 m/s (measured before the review: review/ba_before_live.txt).
    const walk = M => { const tau = tA - M, rem = left(tau); return { tau, rem, q: path.at(path.total - rem), w: tab(W, tau), phase: PHASE0 - tab(PH, tau) / s }; };
    const cE = Math.cos(yawE), sE = Math.sin(yawE), last = {};
    for (const side of ['L', 'R']) { const sg = side === 'L' ? 1 : -1, fx = sg * 0.095 * s, fz = 0.01 * s, on = STANCE[side] + cyc * Math.floor((PHASE0 - STANCE[side]) / cyc), stands = PHASE0 - on <= STANCE.len;
      // (a foot that stands at the end is steered through the swing before that stance; one that is in the air at the end, through that swing)
      last[side] = { fx: xe + fx * cE + fz * sE, fz: ze - fx * sE + fz * cE, fyaw: yawE + sg * 8 * RAD, a: stands ? on - (cyc - STANCE.len) + 0.04 : on + STANCE.len + 0.02, b: stands ? on - 0.02 : PHASE0 - 0.01 }; }
    const held = st => { const out = {}; let any = false;
      for (const side of ['L', 'R']) { const on = STANCE[side] + cyc * Math.floor((st.phase - STANCE[side]) / cyc), u = st.phase - on, f = last[side], g = ease.inOut(clamp((st.phase - f.a) / (f.b - f.a)));
        let k = u <= STANCE.len ? 1 : u < STANCE.len + STANCE.off ? 1 - ease.smooth((u - STANCE.len) / STANCE.off) : 0, h = null;
        const tau0 = k > 0 ? inv(PH, (PHASE0 - on) * s) : null; if (tau0 === null) k = 0;
        // (a foot that came down before the path begins, in the aisle: the aisle runs straight into the path's first stretch)
        if (k > 0) { const rem0 = left(tau0), d0 = path.total - rem0, q0 = path.at(Math.max(0, d0)), on0 = (rem0 - st.rem) + Math.min(0, d0); h = { x: q0.x + Math.sin(q0.yaw) * on0, z: q0.z + Math.cos(q0.yaw) * on0, yaw: q0.yaw, k }; }
        if (g > 0) h = { ...(h || { k: 0 }), g, fx: f.fx, fz: f.fz, fyaw: f.fyaw };
        if (h) { out[side] = h; any = true; } }
      return any ? out : null; };
    // v11 hallfix: (`late`: seconds it reaches its place after the time the film's looks were written to: hallDirection keeps those where they were)
    P[id] = { id, seat, s, v, path, tA, yawE, left, walk, held, late: (pc && pc.late) || 0, pivot: [tA, tA + ENTER.pivot], end: [xe, ze], head: [seat[0], 1.66 * s + 0.03, seat[2] - STAND.z], sitV: { glm54: SIT.A, glm53: SIT.A, kimi: SIT.C, deepseek: SIT.B }[id],
      sit: sitAt(HERO_ROW, 0.5, 0.5) + { glm54: 0, glm53: 0.07, kimi: 0.03, deepseek: 0.1 }[id], rate: { glm54: 1, glm53: 0.96, kimi: 1.04, deepseek: 0.94 }[id] }; }
  PLANS.set(F, P); return P;
}
/** Where a candidate's head is at hall clock M (for the others to look at): on its way, standing at its place, seated. */
// v11 r2 hall: (over the last 0.4 s of its walk the point goes over to the one its standing head has: it was a few centimetres off, and whoever was watching
//  it come in turned its head by a degree and a half in the one step in which it stopped)
function headAt(p, M) { if (M < p.tA) { const q = p.path.at(p.path.total - p.left(p.tA - M)); return mix3([q.x, 1.66 * p.s + 0.03, q.z], [p.seat[0], p.head[1], p.head[2]], sm(1 - (p.tA - M) / 0.4)); }
  const s = (M - p.sit) * p.rate, dn = ramp(s, p.sitV.a, p.sitV.a + p.sitV.down); return [p.seat[0], lerp(p.head[1], 0.46 + 0.75 * p.s, dn), lerp(p.head[2], p.seat[2] - 0.14, ramp(s, p.sitV.a + p.sitV.in[0], p.sitV.a + p.sitV.in[1]) * dn)]; }
/** What the four do in the story's own T.task state, as far as this scene has to end in it: how GLM 5.4 sits (hands on the desk edge: it has just sat down) and the three (at the keys). */
const END = { glm54: { hands: 'edge', lean: 7.5, hunch: 0.35 }, glm53: { hands: 'keys', lean: 15, hunch: 0.55 }, kimi: { hands: 'keys', lean: 15, hunch: 0.55 }, deepseek: { hands: 'keys', lean: 15, hunch: 0.55 } };
/** Any of the four at hall clock M: d = a fresh direction (direction.js directionFor's defaults), seat = its seat [x, 0, z]. */
export function hallDirection(d, id, M, F, seat) {
  const PL = plansOf(F), p = PL[id], E = d.eye, H = seat, tone = H2.tone, A = F.actors[id], crt = F.crts && F.crts[id];
  const scr = crt ? crt.screenRect().center.toArray() : [H[0], 0.985, H[2] - 0.67], board = [TELE[0], TELE[1] - 0.6, TELE[2]], eyeP = [TELE[0], TELE[1] + 1.2, TELE[2]], desk = [H[0] - 0.05, 0.8, H[2] - 0.5];
  const head = k => (MM => headAt(PL[k], MM)), tA = p.tA, up = p.pivot[1];
  d.pen = null; d.hold = 0; d.keyHover = null; d.toHead = null; d.rest = 0; d.onKeys = 0; d.chair = STAND.chair; d.standZ = STAND.z; d.lean = 9; d.hunch = 0.3; d.twist = 0; d.headRoll = 0;
  // ---- where it looks. Times are the hall clock; each one's own arrival (tA) and the moment it faces the front (up) come from its path.
  // g0: all four are in place: the two friends glance; g1: the tall one and the small one
  // v11 r2 hall: the two looks are re-timed to the shots that show them (the critic: three seconds of thirty-nine for the only moments in which the four are
  // people, and each cut fell on the look it was made for). g0 (10.66): the two friends, in h2_four (9.2 to 12.8); g1 = g0 + 2.2 (12.86): the tall one and
  // the small one, in h2_pair (12.8 to 15.45), held until the tone (15.1) turns both heads to the board. It was g1 = g0 + 0.95 and a tone at 13.
  const a53 = PL.glm53.pivot[1], aK = PL.kimi.pivot[1], aD = PL.deepseek.pivot[1], all = Math.max(aD, aK), g0 = all + 0.25, g1 = g0 + 2.2, bg = H2.begin ?? H2.end;
  let G;
  // the sure one: head up, eyes on the board, one glance at its desk as it steps in; the small one arriving beside it; later it answers its look
  // (it used to come in bowed, eyes on its desk and then on its screen: the critic, "not the sure one")
  if (id === 'glm54') G = [{ t: -9, p: board },
    { t: tA - 1.1, p: desk, head: 0.4, dur: 0.4 }, { t: tA - 0.4, p: board, dur: 0.7, lag: 0.1, blink: true },
    { t: a53 - 0.75, p: head('glm53'), head: 0.75, dur: 0.6, blink: true }, { t: a53 + 0.55, p: board, dur: 0.7 },
    // v11 hallfix: (the last key was { t: tone + 0.04, dur: 0.42, lag: 0.06 }: on the tone its head whipped to the board, 50 degrees in three frames, and the
    //  film cut inside the turn, 0.35 s after the tone: "silent, it is a twitch at a cut" (the watcher, who offers: "cut on the tone before either moves").
    //  The cut stays where it is and the turn waits for it: REACT seconds after the tone, the first frame of the wide of the hall. Until then the look the
    //  shot is about is held: its warm eyes on the small one, hers on her desk. Its head then goes to the board in nine frames, hers two frames later.)
    { t: g1 + 0.6, p: head('glm53'), head: 0.8, dur: 0.6, blink: true }, { t: tone + REACT, p: board, head: 1, dur: 0.75, lag: 0.08 }];
  // the one that cannot settle: the floor, GLM 5.4, the eye, its desk, GLM 5.4 again, away
  // v11 r2 hall: THE GLITCH (the owner: "GLM 53 glitches a little bit"). The floor it looked at was one fixed spot, at the corner where the four turn out of the
  //   aisle: it walked OVER it. From there on the spot was behind it: its head went round over its shoulder to its limit, and as the spot crossed the line
  //   straight behind it the head snapped from one shoulder to the other (lab/v11/fix/hall/tools/pops.js: its head joint moved 47 mm in 1/240 s, twice, in
  //   the rough cut four times). Now the floor it looks at is always 3.6 m AHEAD of it, wherever it is and whichever way it is heading.
  else if (id === 'glm53') G = [{ t: -9, p: MM => { const q = p.walk(Math.min(MM, tA)).q; return [q.x + 3.6 * Math.sin(q.yaw), 0.2, q.z + 3.6 * Math.cos(q.yaw)]; } },
    { t: tA - 1.5, p: desk, head: 0.7, dur: 0.5 }, { t: tA + 0.2, p: head('glm54'), head: 0.85, dur: 0.5, blink: true }, { t: up + 0.35, p: eyeP, dur: 0.65, lag: 0.1 }, { t: up + 1.5, p: desk, head: 0.6, dur: 0.6, blink: true },
    { t: aK - 0.3, p: head('kimi'), head: 0.45, dur: 0.35 }, { t: aK + 0.45, p: board, dur: 0.6 },
    // v11 hallfix: (the last key was { t: tone + 0.08, dur: 0.4, lag: 0.05 }: see GLM 5.4's, above)
    { t: g1 + 0.1, p: head('glm54'), head: 0.85, dur: 0.55, blink: true }, { t: g1 + 1.72, p: desk, head: 0.5, dur: 0.45, blink: true }, { t: tone + REACT + 0.08, p: eyeP, head: 1, dur: 0.75, lag: 0.08 }];
  // the restless one: everything, then the friend that comes in after it: it watches it all the way to its desk, grins at it, and looks to the front again
  // with the grin still on while its friend stares at it
  else if (id === 'kimi') G = [{ t: -9, p: board },
    // v11 hallfix: (`up - p.late`: Kimi reaches its place half a second later than it did, PACE; its look to the front and everything after it are when they were)
    { t: tA - 2.2, p: [9, 8, H[2] - 9], head: 0.8, dur: 0.6 }, { t: tA - 1.0, p: desk, head: 0.7, dur: 0.45, blink: true }, { t: tA + 0.2, p: head('glm53'), head: 0.6, dur: 0.4 }, { t: up - p.late + 0.1, p: eyeP, dur: 0.6, blink: true },
    { t: aD - 1.3, p: head('deepseek'), head: 0.85, dur: 0.5 },
    { t: g0 + 1.3, p: board, dur: 0.55, blink: true }, { t: g0 + 2.6, p: eyeP, head: 0.5, dur: 0.4 }, { t: tone + 0.03, p: board, head: 1, dur: 0.4, lag: 0.05 }];
  // the dry one: the board; one slow turn of the head to its friend, held (the film cuts away from it still looking), and back
  else G = [{ t: -9, p: board },
    { t: tA - 1.0, p: desk, head: 0.5, dur: 0.6 }, { t: tA + 0.3, p: board, dur: 0.8, lag: 0.15 },
    { t: g0 + 0.15, p: head('kimi'), head: 0.62, dur: 0.9, lag: 0.22 }, { t: g0 + 2.3, p: board, dur: 0.9, lag: 0.2, blink: true }, { t: tone + 0.1, p: board, head: 1, dur: 0.4 }];
  // ---- on its way: along its path, slowing between the chairs, stopping in its place half turned to its desk
  // v11 r2 hall: (its looks are reckoned from where its eyes are. Over the last half second of the walk that point goes over to the one the standing pose
  //  uses, below: a look at something near, its own desk, used to turn by a degree or two in the one step between the walk and the stand.)
  if (M < tA) { const st = p.walk(M), q = st.q, k0 = sm(1 - (tA - M) / 0.5), g = gaze(G, M, mix3([q.x, 1.66 * p.s, q.z], [H[0], 1.69 * p.s, H[2] + 0.03], k0));
    // v11 hallfix: (GLM 5.3's `lean` was 2 * st.w: with its short steps and the hands together before it, it comes along the row upright: "a straighter back")
    d.walk = { x: q.x, z: q.z, yaw: q.yaw, phase: st.phase, w: st.w, look: g.head, lookWeight: 1, lean: 0, toDesk: true }; d.gaze = g.eye; E.blink = g.blink; E.hush = g.hush; d.fingers = { L: HAND.relaxed, R: HAND.relaxed };
    eyesOf(id, E, M, PL); return d; }
  // ---- at its place: it turns to the front on the spot, stands, glances; on the tone it sits with its row
  const s = (M - p.sit) * p.rate, m = sitMotion(s, p.sitV, { ...END[id], footEnd: 0.47 * p.s }), upW = ease.smooth(clamp((m.stand - 0.18) / 0.82)), eye0 = mix3([H[0], 1.25 * p.s, H[2] - 0.14], [H[0], 1.69 * p.s, H[2] + 0.03], upW);
  // v11 r2 hall: seated, it does not go to its screen yet: its eyes come up from its hands to the board, it waits, and at BEGIN they go down to the glass
  // (GLM 5.4's come up inside the shot that shows its name and its face: h2_sit_plate, from the tone + 2.98 s)
  const upAt = id === 'glm54' ? tone + 2.0 /* v11 owner18 hall3: it was 3.3 (h2_sit_plate is out of the cut and BEGIN is 2.5 s after the tone) */ : p.sit + (p.sitV.a + p.sitV.in[1] + 0.2) / p.rate, dB = { glm54: 0.3, glm53: 0.2, kimi: 0.14, deepseek: 0.24 }[id];
  const Gs = [...G, { t: p.sit + (p.sitV.a - 0.1) / p.rate, p: desk, head: 0.55, dur: 0.5 }, { t: upAt, p: id === 'glm53' ? eyeP : board, dur: 0.65, lag: 0.12, blink: true }, { t: bg + dB, p: scr, dur: 0.55, lag: 0.1 }], g = gaze(Gs, M, eye0);
  Object.assign(d, { stand: m.stand, standZ: m.standZ, chair: m.chair, hipsBack: m.hipsBack, rest: m.rest, onKeys: m.onKeys, feet: m.feet, lean: m.lean, hunch: m.hunch, standLean: m.standLean, standHunch: m.standHunch });
  d.look = g.head; d.gaze = g.eye; E.blink = g.blink; E.hush = g.hush; d.fingers = { L: HAND.relaxed, R: HAND.relaxed };
  if (M < up) d.pivot = { from: -ENTER.turn, to: 0, u: clamp((M - p.pivot[0]) / ENTER.pivot) };
  // weight and trunk while it stands: each in its own way
  // v11 r2 hall: `own`: its own way comes in over 0.7 s from the instant it stops. It was there at once: at the frame a walk ended, the trunk went from the walk's
  //   last pose (lean 2, hunch 0.15, no twist: Actor's walk.toDesk) to its own (GLM 5.4 lean 0.5, DeepSeek 1, GLM 5.3 lean 3.5 and hunch 0.3, and each one's
  //   sway) in one step: GLM 5.4's head moved 11.6 mm and its hands 8 mm between two frames as it reached its place, DeepSeek's 7.4 mm, GLM 5.3's hands 26 mm
  //   (tools/pops.js). (The walk's own stoop of GLM 5.3, `lean` above, now goes out with the walk clip's weight for the same reason.)
  const own = sm((M - tA) / 0.7);
  const st = m.stand, tw = k => 0.5 * own * Math.sin(M * k + p.s * 9);
  // v11 r2 hall: (the trunks follow the re-timed looks: each turn is held as long as its look is)
  // v11 hallfix: (GLM 5.4's weight and trunk came back to the front from the tone - 0.3 and the tone - 0.02: they wait for its head now, REACT)
  if (id === 'glm54') { d.shift = st * key(M, [[up, 0], [up + 1.0, 0.7], [g1 + 0.4, 0.7], [g1 + 1.2, -0.5], [tone + REACT - 0.05, -0.5], [tone + REACT + 0.45, 0]]); d.twist = st * (key(M, [[g1 + 0.55, 0], [g1 + 1.05, -9], [tone + REACT, -9], [tone + REACT + 0.5, 0]]) + tw(0.9)); d.standLean = lerp(m.standLean, 0.5, st * (1 - m.down) * own); }
  if (id === 'glm53') { d.shift = st * key(M, [[up, 0], [up + 0.8, -0.8], [up + 2.1, 0.7], [g1, 0.7], [g1 + 0.7, -0.9], [g1 + 1.9, 0.4], [tone, 0]]); d.twist = st * (key(M, [[g1 + 0.05, 0], [g1 + 0.5, 8], [g1 + 1.7, 8], [g1 + 2.2, 0]]) + 2 * tw(1.7)); d.standHunch = lerp(m.standHunch, 0.3, st * own); d.standLean = m.standLean + 1.5 * st * own; }
  // v11 hallfix: (Kimi's shifts of weight: `up - p.late`, as its look above)
  if (id === 'kimi') { d.shift = st * key(M, [[up - p.late, 0], [up - p.late + 0.6, 0.9], [up - p.late + 1.5, -0.9], [g0 - 0.1, -0.6], [g0 + 0.4, -1.1], [g0 + 1.2, 0.9, 'out'], [g0 + 2.0, -0.4], [tone, 0]]); d.twist = st * (key(M, [[aD - 1.2, 0], [aD - 0.7, -10], [g0 + 1.25, -10], [g0 + 1.8, 0]]) + 2 * tw(1.3)); d.headRoll = -5 * st * window_(M, g0 + 0.15, g0 + 1.35, 0.3, 0.3); }
  if (id === 'deepseek') { d.shift = st * key(M, [[up, 0], [up + 1.5, 0.4], [tone, 0.4], [tone + 0.3, 0]]); d.twist = st * (key(M, [[g0 + 0.3, 0], [g0 + 0.9, 4], [g0 + 2.3, 4], [g0 + 3.0, 0]]) + 0.6 * tw(0.7)); d.standLean = lerp(m.standLean, 1, st * (1 - m.down) * own); }
  eyesOf(id, E, M, PL, { g0, g1, tone, st });
  return d;
}
/** What their eyes say while they wait and glance (the look's expression channels: src/char/androidlook.js). */
function eyesOf(id, E, M, PL, o = null) {
  E.extra = {};
  // v11 r2 hall: (each expression holds as long as its look: the warmth until the tone; Kimi's grin from the instant its friend squares up, the smirk left
  //  on its face after it has looked away; DeepSeek's flat stare until the film leaves it)
  // v11 hallfix: (GLM 5.4's warmth ended at the tone + 0.05, with its look: its look is now held until REACT after the tone, and the warmth with it)
  if (id === 'glm54') { E.open = 1.0; E.squint = 0.05; if (o) { const warm = window_(M, o.g1 + 0.85, o.tone + REACT + 0.3, 0.35, 0.3); E.extra = { eyeSmile: 0.8 * warm, eyeResolve: 0.35 * (1 - warm) * o.st }; E.lid = [0, -0.2 * warm]; E.brightness = 1 + 0.1 * warm; E.still = 0.4; } }
  if (id === 'glm53') { const fear = o ? o.st * (1 - 0.75 * window_(M, o.g1 + 0.9, o.tone - 0.1, 0.4, 0.3)) : 0.6, soft = o ? window_(M, o.g1 + 1.0, o.tone - 0.15, 0.35, 0.3) : 0;
    E.open = 1.04 - 0.1 * soft; E.lid = [0.1 * fear, -0.35 * fear - 0.2 * soft]; E.extra = { eyeDistress: 0.45 * fear, eyeSmile: 0.55 * soft }; E.flicker = 0.06 * fear; }
  if (id === 'kimi') { const sly = o ? window_(M, o.g0 + 0.1, o.g0 + 1.35, 0.3, 0.45) : 0, smirk = o ? window_(M, o.g0 + 0.1, o.g0 + 2.7, 0.3, 0.6) : 0; E.squint = 0.08 + 0.14 * sly; E.lid = [0.03 * sly, 0.2 + 0.3 * sly]; E.open = 1 - 0.1 * sly; E.extra = { eyeSmile: 0.75 * sly, eyeSmirk: 0.45 * Math.max(sly, 0.8 * smirk) }; E.brightness = 1 + 0.08 * sly; }
  if (id === 'deepseek') { const flat = o ? window_(M, o.g0 + 0.4, o.g0 + 2.6, 0.45, 0.5) : 0; E.open = 0.86 - 0.1 * flat; E.squint = 0.16 + 0.1 * flat; E.lid = [0.16 + 0.14 * flat, 0]; E.still = 0.8; E.extra = { eyeResolve: 0.3 + 0.3 * flat }; }
}
// ---- v11 hallfix: a terminal is on standby until its candidate stands at it ------------------------------------------------------------------------------
/** The crowd's terminals at cue clock ct (the hall clock; +Infinity = the event is over: every one on). Each desk of the rows that fill while the film watches
 *  (src/film/hallfill.js FILL.rows) keeps its glass dark until its candidate has halted there, then wakes (fill.screenAt). The level of a terminal is one number
 *  of the instanced attribute its screen, its casing's glow and its pool of light on the desk all read (src/props/crt.js createCRTCrowd, setInstance's
 *  `brightness`); what each had when the film was built is read once and is what it wakes to. Only the walkers' desks are ever written (168 of 444; none of them
 *  is the desk THE COMING darkens, row 22), and only when a level changes: a pure function of ct. ?k={"standby":0} leaves every terminal on, as it was. */
const SCR = new WeakMap();
function screensAt(F, ct) {
  // v11 owner21 jawhall2: ONE writer of the crowd's tubes: src/film/hallcount.js takes this factor (fill.screenAt, in 1/256) and writes all 444 every sub-frame; nothing is written here
  if (F.hallcount && F.hallcount.tubes) return;
  const crts = F.parts && F.parts.crts, crowd = F.parts && F.parts.crowd, fill = crowd && crowd.fill; if (!crts || !crts.setInstance || !fill || !fill.screenAt || (F.K && F.K.standby === 0)) return;
  let S = SCR.get(F); if (!S) { const a = crts.mesh.geometry.attributes.aInst; S = { base: fill.walkers.map(i => a.getY(i)), last: fill.walkers.map(() => 1) }; SCR.set(F, S); }
  fill.walkers.forEach((i, n) => { const k = Math.round(fill.screenAt(i, ct) * 256) / 256; if (k !== S.last[n]) { S.last[n] = k; crts.setInstance(i, { brightness: S.base[n] * k }); } });
}
// ---- v11 hallfix: GLM 5.3 walks in with its hands together -----------------------------------------------------------------------------------------------
// The owner, of the corridor: "oh, I love that detail: that she is kind of like her hands are clasped in and scared." The watcher, of the walk into the hall:
// "GLM 5.3 walks in with both arms held 20 to 30 degrees off its body and still: no swing and no clasped hands (the detail the owner loves stays in the
// corridor)." It keeps them together now from the door to the walk behind its row: the left hand held before its belly, palm to its body, the right laid over
// the back of it (the pose of src/film/blockscene.js claspArms, written again here on the rig's own arm solver: that module keeps its own to itself).
/** How firmly its hands are together at hall clock ct: 1 at the door, from over the door and along the floor (ct < -4.5: `door`, h2_arrive, walk_low); 0 in
 *  walk_face (-4.5 .. 0: that shot is left exactly as it was; the three are a soft blur behind GLM 5.4's shoulder); 1 again from the row's end until a second
 *  before it reaches its place, where they come apart (nobody sees it: h2_place has cut away) and its arms hang as its standing pose has them. */
function claspAt(ct, p) { return ct < -4.5 ? 1 : ct < 0 ? 0 : !p ? 0 : 1 - ramp(ct, p.tA - 1.3, p.tA - 0.4); }
// (back: where on the left hand the right palm lies, metres in the left hand bone's own frame: 52 mm towards its fingers, 26 mm out of its back: with 37.6 the
//  palm hung 13.7 mm over it. over: the right hand's fingers, each closed as far as the hand under it lets it (lab/v11/fix/hallfix/tools/hallfix_measure.js
//  claspCalib: the first table closed them 15.7 mm into the left hand). Measured after: lab/v11/fix/hallfix/measure.)
const CLASP = { at: [0.047, 1.085, 0.21], heading: -86, pitch: -7, roll: 84, pole: [0.42, -1, -0.45], back: [0.052, 0.026, -0.004], follow: 0.7,
  held: mixHand(HAND.relaxed, HAND.fist, 0.32), over: { Thumb: [16, -36, 6, 4, 2], Index: [21.2, 24, 14.8, 4.4], Middle: [21.6, 24.4, 15.2, 0], Ring: [22, 24.4, 15.2, -3.6], Pinky: [22, 24, 14.8, -8.2] }, ...(O.clasp || {}) };
const _c1 = new THREE.Vector3(), _c2 = new THREE.Vector3(), _c3 = new THREE.Vector3(), _cq = new THREE.Quaternion(), _cm = new THREE.Matrix4();
/** GLM 5.3's two arms at cue clock ct, laid over the pose its walk has given it. To be called once for a pose, after the four are posed (the chairs' update does).
 *  The left wrist is held CLASP.at in its own space (metres, for a scale of 1: before its belly), going with its hips as they sway and rise (`follow` of the way:
 *  held hands ride on the body, they do not hang in the air while it walks under them); the right palm lies on the back of the left hand, wherever that is.
 *  A pure function of ct and of the pose. (?h2={"clasp":{...}} for the lab; ?k={"clasp":0} leaves its arms as the walk has them.) */
function claspHands(F, ct) {
  const A = F.actors && F.actors.glm53; if (!A || !A.rig.root.visible || !(ct < Infinity) || (F.K && F.K.clasp === 0)) return;
  const w = claspAt(ct, ct >= 0 ? plansOf(F).glm53 : null); if (!(w > 0)) return; if (ct >= 0 && !(ct < plansOf(F).glm53.tA)) return;
  const rig = A.rig, b = rig.bones, C = CLASP, bones = []; for (const S of ['Left', 'Right']) { bones.push(b[S + 'Shoulder'], b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand']); for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) for (const k of [1, 2, 3]) bones.push(b[`${S}Hand${f}${k}`]); }
  const was = w < 1 ? bones.map(o => (o ? o.quaternion.clone() : null)) : null, hips = rig.cp(b.Hips, _c1);
  // the left hand: before the belly, riding on the hips
  const at = [C.at[0] + C.follow * hips.x, C.at[1] + C.follow * (hips.y - DIM.hipsY), C.at[2] + C.follow * hips.z];
  rig.apply({ handL: C.held, armL: { target: at, point: 'wrist', heading: C.heading, pitch: C.pitch, roll: C.roll, pole: C.pole, twist: 0.85, hang: 0, swing: 0 } });
  // the right hand: its palm on the back of the left, its fingers along the left's and a little down, closed over it
  const pw = fromBone(rig, 'LeftHand', C.back), fl = fromBone(rig, 'LeftHand', [-1, 0, 0], true), nb = fromBone(rig, 'LeftHand', [0, -1, 0], true);
  const Fd = _c2.set(fl[0], fl[1] - 0.12, fl[2]), N = _c3.set(nb[0], nb[1], nb[2]).normalize(); Fd.addScaledVector(N, -Fd.dot(N)).normalize();
  // (the hand bone's frame for a RIGHT hand: x = against its fingers, y = the back of the hand, z = x cross y; then from the world into its own space)
  const X = Fd.clone().negate(), Y = N.clone().negate(), Z = new THREE.Vector3().crossVectors(X, Y); _cm.makeBasis(X, Y, Z); const q = new THREE.Quaternion().setFromRotationMatrix(_cm);
  rig.root.updateWorldMatrix(true, false); q.premultiply(_cq.setFromRotationMatrix(new THREE.Matrix4().extractRotation(rig.root.matrixWorld)).invert());
  rig.apply({ handR: C.over, armR: { target: rig.worldToChar(_c1.set(pw[0], pw[1], pw[2])).toArray(), point: 'palm', quat: q, pole: [-C.pole[0], C.pole[1], C.pole[2]], twist: 0.85, hang: 0, swing: 0 } });
  if (was) bones.forEach((o, i) => { if (o) o.quaternion.copy(was[i].slerp(o.quaternion, ease.inOut(w))); });
}
// ---- a planted foot stays where it came down (independent review, 29 Nov) ---------------------------------------------------------------------------
const UP = new THREE.Vector3(0, 1, 0);
/** The four's feet on their way into the row, at hall clock M (0 .. each one's arrival). To be called ONCE for a pose, after the four are posed (Actor.update): the
 *  film does it through the chairs' update (createCrowdChairs: film.js calls chairs.update(H2M.cueClock(ts)) every sub-frame after poseAll), so that taking this file
 *  is enough and film.js need not change. A second call for the same pose would move the feet again: do not add one.
 *  What it does: the walk clip is played in place while the root is carried along a path. On a straight stretch a foot on the floor then stays where it is; on an
 *  arc it used to turn with the root: round the two tight arcs between the chairs a planted foot was swept through 40 to 50 degrees and 75 to 87 mm (measured:
 *  review/tools/measure2.js stances). Here every foot that stands on the floor is held where a straight walk from the instant it came down would have it now, and
 *  keeps the heading it came down with; the body turns over it (leg IK; the clip's own roll of each leg bone is kept, so nothing jumps as a foot is taken hold of
 *  or let go). On a straight stretch this changes nothing at all. A pure function of M: everything comes from the plan's tables. */
export function heldFeet(F, M) {
  if (M === null || !(M >= 0) || !F || !F.actors) return; const PL = plansOf(F), V3 = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  for (const id in PL) { const p = PL[id], A = F.actors[id]; if (!A || !(M < p.tA) || !A.rig.root.visible) continue;
    const st = p.walk(M), hold = p.held(st); if (!hold) continue; const rig = A.rig, root = rig.root, b = rig.bones, yaw = st.q.yaw, sc = A.scale || 1; root.updateMatrixWorld(true);
    for (const side of ['L', 'R']) { const h = hold[side]; if (!h) continue; const S = side === 'L' ? 'Left' : 'Right', up = b[S + 'UpLeg'], lo = b[S + 'Leg'], foot = b[S + 'Foot'], wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
      const pa = rig.cp(foot, V3()), now = pa.clone().applyMatrix4(root.matrixWorld), to = now.clone(); let turn = 0;
      // held where a straight walk from the instant it came down would have it, with the heading it came down with
      if (h.k > 0) { const there = pa.clone().multiplyScalar(sc).applyAxisAngle(UP, h.yaw); there.x += h.x; there.z += h.z; to.lerp(there, h.k); turn = h.k * wrap(h.yaw - yaw); }
      // its last step: steered to where it stands at its place, and to the heading it has there (the foot's own heading in the pose: from its ankle to its toe)
      if (h.g > 0) { const toe = rig.cp(b[S + 'ToeBase'], V3()).sub(pa); to.x = lerp(to.x, h.fx, h.g); to.z = lerp(to.z, h.fz, h.g); turn = lerp(turn, wrap(h.fyaw - yaw - Math.atan2(toe.x, toe.z)), h.g); }
      // (a foot on the floor is never under it: where the clip is blended with the standing pose, between the chairs, the ankle came out up to 6 mm low)
      to.y = Math.max(to.y, DIM.ankleHeight * sc);
      // (a straight stretch: the foot is where it is held)
      if (Math.abs(turn) < 1e-6 && now.distanceTo(to) < 1e-6) continue;
      const qU = rig.cq(up, Q()), qL = rig.cq(lo, Q()), qF = rig.cq(foot, Q()), pole = rig.cp(lo, V3()).sub(rig.cp(up, V3()).add(pa).multiplyScalar(0.5));
      if (pole.lengthSq() < 1e-6) pole.set((side === 'L' ? 1 : -1) * 0.1, 0.3, 1);
      // the leg as the solver makes it for the ankle where it is, and for the ankle where it is held: the turn from one to the other is put on the clip's own bones
      rig.ikLeg(side, now, pole.clone().applyAxisAngle(UP, yaw)); const cU = rig.cq(up, Q()), cL = rig.cq(lo, Q());
      const short = rig.ikLeg(side, to, pole.clone().applyAxisAngle(UP, yaw + 0.5 * turn)), nU = rig.cq(up, Q()), nL = rig.cq(lo, Q());
      // (for checks: how far the held place was out of the leg's reach, metres in the android's own units)
      if (rig.diag) rig.diag['held' + side] = short;
      rig.setCQ(up, nU.multiply(cU.invert()).multiply(qU)); rig.setCQ(lo, nL.multiply(cL.invert()).multiply(qL)); rig.setCQ(foot, Q().setFromAxisAngle(UP, turn).multiply(qF)); } }
}
/** For the README and for checks: each candidate's path and times, and where it is (its root on the floor) at hall clock M. */
export const hallPlans = F => plansOf(F);
export function whereAt(F, id, M) { const p = plansOf(F)[id]; if (M < p.tA) { const q = p.path.at(p.path.total - p.left(p.tA - M)); return { x: q.x, z: q.z, yaw: q.yaw, walking: true }; } return { x: p.end[0], z: p.end[1], yaw: p.yawE, walking: false }; }
