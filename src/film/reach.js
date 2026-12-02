// reach.js (v11 r3 reach): THE BLOW as a blow, and the one beside it who reaches to hold it. Laid over src/film/touch.js's scenes `blow` and `ask` (round two's
//   piece `blow`): that file builds each figure's direction as it did and hands it here before it returns it (marked lines there: `// v11 r3 reach:`).
// The owner, of the first version: "why the fuck is he doing his hand like that. the hit is not correct, and she doesnt even reach to hold him. its like he's
//   pacifying an npc". And before: "He should hit him ... on the head in a non-comical fashion, like something that actually hurts, and then he rubs his head or
//   something, and then he sits down." "Why is everyone else an NPC." And: "make me attached. make me emotional."
// What this file does, in the scene's own seconds (h = the hit, TOUCH.blow.hit; g = h + the wait: where those who react begin). Round 10 is the director's note of
//   30 Nov 03:45, from the eight critics (lab/v11/fix/reach/BRIEF.md): the wait, the half step back, the rub that rubs, the new end.
//   THE OVERSEER does not stop to do it. As its last foot swings in (h - 0.46) its right arm goes up and back, the shoulder with it, the fist shut beside its
//     head; the foot comes down (h - 0.08) and the arm comes over with the trunk behind it: the edge of the shut fist on the top of the helmet's left side
//     (h), and through. The arm is drawn back to its own chest and falls. It stands over what it has struck; its bar goes up to the one that holds it, and down
//     again; it takes half a step back; and while the hand is still at the head it turns its back and walks on.
//   GLM 5.4 gives ground before the thing that comes at it (half a step, h - 1.35 .. - 0.85), sees the arm go up (its shoulders come up, its head starts away: too
//     late), is struck, and goes over its desk towards the one beside it: a step to the side, the hand on the terminal, as round two built it. It hangs there,
//     its eyes shut. The hand goes to its head and rubs it, slowly, twice round. It lets itself down.
//   GLM 5.3, beside it: FOR TWELVE FRAMES after the blow nobody but the two moves (the cut is on the blow). Then it is out of its chair before it can think
//     (g + 0.13 .. 0.52): a step into the gap between the two desks, its body after it, and its left hand on its friend's upper arm, which closes
//     (g + 0.56 .. 0.74). Its chair has scraped back. The overseer's head comes up from the one it struck to the one that holds it (g + 1.02 .. 1.3): the red
//     bar. It freezes, its hand still shut on the arm; its eyes go to its friend once and back to the bar. Then the fingers open (g + 2.3), the hand comes away,
//     and it sinks back on to its chair, its eyes on its friend. GLM 5.4's eyes have come open: it looks at it, once.
//     THE SECOND TIME it waits for the black unit's back: the instant it has turned, it is off its chair again and its hand is on the forearm that props its
//     friend; it shuts. Its friend looks at the hand, and at it, and its head goes down to it once: it is all right. The hand STAYS on the arm while its friend
//     lets itself down (it rides on the arm, eased open, while the arm turns under it, and shuts again when the arm is at rest), while the steps go away and
//     the red dies; in the scene's last second the fingers open and the hand leaves the arm. It is back on its chair three quarters of a second into `ask`.
//   KIMI and DEEPSEEK hear it, each as the flinch reaches it (0.05 s a metre from the desk of the one that is struck): the shoulders jump, the hands come off
//     the keys and stop over them, the head jerks round to the end of the row and is pulled back to its glass, lower than before.
//   THE DESK answers the hand that comes down on the terminal: the lamp's arm shudders and its head swings for a second, the sheet slides, the pen rolls; the
//     plate with its name is knocked crooked for the rest of the film when src/props/deskset.js gives it as a group (reachProps).
//   THE ROWS round them duck, outward from that desk, and lower their heads until the order has left the board (the coming's own mechanism: comingplan.js bowOf
//     asks reachBow in a scene of CM.hold).
// Everything is a pure function of the scene's seconds. Whoever reads another figure's bones is posed after it (film.actors: the four in the order of the row, then the
//   overseers): GLM 5.3 reads GLM 5.4's arm, the overseer reads GLM 5.4's helmet. GLM 5.4 looks at where GLM 5.3 WILL be (herHead: numbers, no bones).
// Numbers may be tried from the page without editing: ?k={"rc":{...}} (film.K.rc) or globalThis.__rc.
// Units: metres, seconds, degrees. World: +X the row (GLM 5.3 is at +1.5 m), -X the aisle, -Z the board. A candidate's own space: +x its left, +z towards its desk.
import * as THREE from 'three';
import { ramp, ease, lerp, clamp, window_, hash1 } from './util.js';
import { HAND, mixHand } from '/assets/characters/pose.js';
import { HOLD_BOW } from './comingplan.js';
import { filmTime } from './story.js';
import { blowInFilm } from './remain.js';      // v11 owner17 reach:

/** What src/film/touch.js lends: its tables and helpers (reachBind, at the foot of that file). */
let T = null;
export function reachBind(kit) { T = kit; if (kit.RUB) rubLong(kit.RUB); }
/** THE RUB MUST RUB (round 10, the director's note: "the hand is held at the helmet"). touch.js's hand went 42 mm along the helmet and 10 mm across it; from the lens
 *  that is a hand held at a head. Its table (touch.js RUB) is laid over here with one fitted for a stroke of 60 mm by 24 mm: the palm and every finger 1 to 2 mm off
 *  the shell at five places along it, the stand-off a cubic in u, each finger's curl a line (lab/v11/fix/reach/tools/fit_rub3.js). Two slow rounds of it
 *  (reachBeats: rub, strokes), the head going with the hand and into it (reachHero). */
function rubLong(R) { const row = (x, spread) => [x, 0.5 * x + 4, 0.3 * x + 3, spread];
  Object.assign(R, { stroke: [0.05, 0.02], mid: 0.4, amp: 0.6, off: (u, v) => (11.608 + 3.088 * u + 0.917 * u * u - 1.901 * u * u * u + 1.69 * v - 0.125 * v * v + 0.3) / 1000,
    fingers: u => ({ Thumb: [-6, -40, 4, 6, 4], Index: row(23.67 + 23.76 * u, 4), Middle: row(24.74 + 22.36 * u, 0), Ring: row(21.92 + 21.79 * u, -4), Pinky: row(20.02 + 21.32 * u, -8) }) }); }
const rc = F => (F && F.K && F.K.rc) || globalThis.__rc || {};
const RAD = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/** A point on a curve from a to c that leans towards b (a quadratic Bezier). */
const bez = (a, b, c, u) => mix3(mix3(a, b, u), mix3(b, c, u), u);
/** `a` with what it has along n taken out, at length one (a direction laid into the plane square to n). */
const flat = (a, n) => nrm(sub(a, mul(n, dot(a, n))));

// ---- the beats -----------------------------------------------------------------------------------------------------------------------------------------------------
/** What comes after the hold is this much later than round two had it (35 frames). */
export const REACH_D = 35 / 24;
/** THE WAIT (the director's note of 03:45, from the cut critic: "cut ON the impact and hold the next shot 12 frames before anybody moves"): the cut is on the
 *  frame after the fist is on the helmet (117); for twelve frames nothing in the hall moves but what the blow itself moves (the one that is struck, the arm that
 *  struck it, the desk); then the one beside it is out of its chair, and the flinch goes out from desk to desk. Every beat of those who REACT is this much later. */
// (round 11, the two watchers of 30 Nov 08:25: "a flinch is involuntary: it belongs within two to four frames of the impact; the twelve frames are for what is CHOSEN,
//  which is her". So: what the blow does to those who hear it (the shoulders, the hands off the keys, the head of the one beside it snapped round, the rows going
//  down) starts with the blow and goes outward at B.wave seconds a metre; for the rest of the wait nobody ACTS; then GLM 5.3 goes. The wait is 17 frames now: the two
//  further along have a set-up of their own in it, x_blow_two, frames 125 .. 136, and the cut comes back to the row as she leaves her chair.)
export const REACH_W = 17 / 24;
/** The hit, in the scene's seconds: 12 ms before frame 116, so that the frame's shutter is open on the fist ON the helmet and on nothing else. */
export const REACH_HIT = 116 / 24 - 0.012;
/** The scenes' lengths in frames (touch.js TOUCH_LEN, story.js X.blow / X.ask). */
export const REACH_LEN = { blow: 313, ask: 198 + 8 + 19 };      // v11 owner10 reach: 356 (ONE touch: no second hand, no last shot of it)      // (round 13: `blow` was 420; round 11: 394, `ask` 206)
/** The beats of `blow`, laid over touch.js's (seconds from the scene's start; h = the hit).
 *  lead: the overseer's last foot is down this long before the hit. wind: its arm goes up and back ([from, cocked]). swing: the arm comes over (from; it lands at h).
 *  stay: seconds the fist is on the helmet. rec: the arm is drawn back and falls ([from, down]). bar: its head and bar come up to GLM 5.3 ([from, on it]); barOff: and go
 *  back down to the one it struck. back0: seconds after the hit at which it takes its half step back.
 *  flinch: GLM 5.4 sees it coming ([from, to]). wake: its eyes come open. look53: it looks at the one that held it ([from, to]). (Not `ok`: src/film/cues.js still
 *  lays the first version's two soft thuds by a beat of that name.)
 *  s53: GLM 5.3. start: the blow goes through it. rise: out of its chair ([from, out]). foot: its left foot steps into the gap ([up, down]); foot2: its right follows.
 *    hand: its left hand goes out ([from, on the arm]). grip: the hand closes ([from, shut]). chair: its chair scrapes back ([from, to]). seen: its eyes find the bar.
 *    dart: its eyes go to its friend and back ([to it, back]). open: the fingers open ([from, open]). off: the hand comes away ([from, home]). sink: it sinks back
 *    ([from, down]). chairIn: it draws its chair in ([from, to]).
 *    a: the second time, during the rub. out: off its chair, low ([from, out]). on: the hand lies on the forearm ([from, on it]). shut: it closes ([from, shut]).
 *    let: it opens ([from, open]). back: it goes back ([from, down]).
 *  k: Kimi, ds: DeepSeek. at: the blow goes through it. turn: its head jerks round ([from, back]). */
// (round 10, the director's note of 03:45. step: GLM 5.4 gives ground before the thing that comes at it, half a step ([from, down]). g = h + the wait: where those
//  who react begin. The end is re-made: the overseer turns away while the hand is still at the head (turn); only then does GLM 5.3 come off its chair again, and
//  its hand STAYS on the forearm while its friend lets itself down, while the black unit walks away and the red dies; it leaves the arm in the scene's last second
//  (a.let, a.back: counted back from the end). nod: GLM 5.4's "it is all right" to it. wave: seconds a metre the flinch takes from desk to desk.)
// (round 11, after the two watchers of 30 Nov 08:25. Frames of the scene are given as F(frame). What moved, and why:
//  start: GLM 5.3's head is snapped round and its shoulders are up 0.07 s after the blow (it was after the wait): only its CHOICE waits. k.at, ds.at: the same for the
//    two further along (wave seconds a metre from the desk that is struck: 3 m, 4.5 m); k.turn, ds.turn: they dare to look, in their own set-up, and are pulled back
//    before she moves. wave is 0.07 (it was 0.05, after the wait): the rows are seen to go down one behind the other in that set-up.
//  give: GLM 5.4 feels it come: its head and its raised hand give as the black unit arrives at its shoulder ([from, to]).
//  bar: the bar comes up to GLM 5.3 later and more slowly: it arrives ON her in her own close-up (the cut to it is on frame 164). dart: her eyes, and a little of her
//    head with them. sink: she SINKS back (it was a drop: 1.1 s on the steepest ease; now 1.6 s on a soft one, begun earlier, so that the set-up shows it).
//  a (the second time): peek: her eyes on the black unit's back ([from, until]); out: 36 frames, not 18, and (her()) the way sideways spread over 16 of them and the way
//    forward over 12; on: the hand goes out when the body is half way across and lies on the forearm two frames before the body has come to rest (led from the
//    start of the way, as a first try had it, it went straight through the lamp on the corner of her own desk: 12 mm in its arm, tools/m_which.js); let: the fingers leave the arm ONE AFTER ANOTHER, little finger
//    first ([from, all open]); lift: the hand comes up off the arm ([from, up]) and is drawn back, slowly, until the scene's last frame; back: she goes home in the
//    head of `ask`, which is not in the cut (reachAskBeats): no frame of the film has her on the way.
//  hand54: GLM 5.4's own right hand turns after the hand that has left its arm ([from, to]).)
// (round 13, THE OWNER'S NINTH BLOCK, 30 Nov 11:20, on the cut that had round 10 of this piece: "The punch itself is not good. When he does get punched, GLM 53 moves
//  to his side a bit too fast, and she repeats the movement twice ... Shouldn't do that ... Her eyes should be like heartbroken ... Her hands are also all disfigured
//  ... and she just kind of disappears into the abyss." It outranks the brief's "she lets go and sinks back" and the watchers. So:
//  ONE COMING, AND SHE STAYS. rise: out of its chair in 19 frames (it was 9). No letting go under the bar, no sinking back, no second coming: the beats open, off,
//    sink, chairIn are gone. Its hand is shut on its friend's upper arm from grip[1] until the black unit's back is turned; then the HAND goes down the arm to the
//    forearm that props it (a.on: [leaves the upper arm, lies on the forearm]) and the body settles a hand's breadth lower and nearer under it (a.out); a.shut, let,
//    lift, back as they were. seen: its eyes go up to the bar ONCE; dart: and are back on its friend (and stay: heartbroken, her()).
//  wind: the arm is drawn back three frames sooner and stands cocked five frames (it was two): the blow is announced. The cut after the blow is THREE FRAMES AFTER
//    the impact (reachshots.js): the fist on the helmet and the head that leaves it are in one picture.)
export function reachBeats() { const W = REACH_W, h = REACH_HIT, g = h + W, F = f => f / 24, up0 = F(202), rub0 = up0 + 0.75, rub1 = rub0 + 1.58, turn = rub0 + 0.85, sit = F(254.2), NEVER = 900,      // v11 owner13 reach: SHORTER (the owner, thirteenth block: "the scene's a bit long"): up0 202 (207.5), the rub 1.58 s (2.5), sit 254.2 (293.2)
       // v11 owner10 reach: sit 293.2 (it was 313.2)
  seated = sit + 2.05, end = REACH_LEN.blow / 24;
  return { hit: h, wait: W, wave: 0.07, see: 0, ask: [h - 2.4, h - 1.7], catchR: h + 0.4, strokes: 2,      // v11 owner12 reach: catchR h + 0.4 (0.3): he staggers before his hand finds the terminal
   
    // v11 owner13 reach: THE BLOW HAS A CAUSE (the owner: "He points to the screen, and then he gets punched ... because he doesn't obey the order from the get-go. Not just a
    //  random ass punch"). The black unit STOPS beside him 1.6 s before the blow (lead: it struck as it arrived, 0.08) and gives the order with its right arm:
    //  point: [the arm starts, it points UP at the board (GLM 5.4 REMAIN SEATED), it leaves the board, it points DOWN: sit]. He looks at the board, and back at it,
    //  and stays on his feet, his hand still up (ask, step, give: his own beats, earlier by as much). A beat. Then the same arm is drawn back (wind) and the blow as it was.
    lead: 1.6, point: [h - 1.5, h - 1.22, h - 0.98, h - 0.74], wind: [h - 0.5, h - 0.3], swing: h - 0.1, stay: 0.075, rec: [h + 0.2, h + 0.8], bar: [F(166), F(178)], barOff: [F(201), F(212)], back0: 3.61,      // v11 owner10 reach: wind (it was [h - 0.4, h - 0.27])
    step: [h - 2.0, h - 1.5], give: [h - 1.7, h - 1.1], flinch: [h - 0.25, h - 0.05], wake: F(183), look53: [F(200), F(213)], nod: NEVER,      // v11 owner10 reach: nod: none (there is no second hand to answer)
    still: [h + 0.9, up0], up: [up0, rub0], rub: [rub0, rub1], sit, seated, off: [sit + 1.05, sit + 2.35], pull: [seated - 0.1, seated + 0.5],
    turn, leave: sit + 0.05, red: [sit + 1.15, sit + 2.35], hand54: [NEVER, NEVER + 1],      // v11 owner10 reach: hand54: none
    // v11 owner10 reach: THE OWNER'S NINTH AND TENTH BLOCKS (30 Nov 11:20, 11:34): "moves to his side a bit too fast, and she repeats the movement twice ... Shouldn't
    //  do that"; "she should only touch his arm once, not twice ... When she moves back from touching his arm, it should be a completely normal moving back."
    //  ONE coming, in 26 frames (rise); ONE hand on his upper arm (hand, grip); it opens (open), comes away (off) and she goes back to her chair the way she came
    //  (a.back), plainly, her eyes on him all the way. Nothing of the second time is left: its beats stand at NEVER.
    s53: { start: h + 0.07, rise: [F(134), F(160)], foot: [F(137), F(150)], foot2: [F(149), F(159)], hand: [F(143), F(161)], grip: [F(161), F(167)], chair: [F(137), F(149)], seen: F(176.5), dart: [F(184), F(188)],
      open: [F(202), F(209)], off: [F(207), F(228)],      // v11 owner13 reach: she lets go 5 frames sooner and goes back in 36 frames (43)
     
      a: { peek: [NEVER, NEVER + 0.2], out: [NEVER + 1, NEVER + 2], on: [NEVER + 1, NEVER + 2], shut: [NEVER + 2, NEVER + 2.3], let: [NEVER + 3, NEVER + 3.5], lift: [NEVER + 3.4, NEVER + 4], back: [F(209), F(245)] } },
    k: { at: h + 0.13, turn: [F(128.5), F(135.5)] }, ds: { at: h + 0.21, turn: [F(130.5), F(135)] } }; }      // (the blow goes through them three and five frames after it lands)

/** The beats of `ask` that move (laid over touch.js's TOUCH.ask): GLM 5.3 looks at its friend a moment longer than the other two (linger: seconds its eyes stay
 *  on it after it has shaken its head; Kimi's shrug is over sooner), and what follows is a third of a second later. */
// (round 10: mouseHead, mouseDur, mouseLag: its eyes go to the mouse and its head FOLLOWS, over nine tenths of a second: it went 25 degrees in three frames (the
//  acting critic's `x_ask_face snaps`), the spring of a look given 0.45 s for a turn of that size)
// (round 11: `ask` has a HEAD of 19 frames now, and the cut list comes into it on frame 24 (it came in on frame 0): in that second GLM 5.3 goes back to its chair at the
//  pace that takes, and no frame of the film has it on the way (the watchers: "x_ask opens on a whip": it left the frame in three). Every beat of the scene is that
//  much later, touch.js's own included; the scene is 225 frames, 183 of them in the cut (188).)
export const REACH_ASK_HEAD = 19 / 24;
export function reachAskBeats() { const d = 0, s = REACH_ASK_HEAD, t = v => (Array.isArray(v) ? v.map(q => q + s) : v + s);
  return { turn: t([0.4, 1.3]), palms: t([1.0, 1.8]), again: t(1.9), no: t([2.55, 3.6]), peek: t([3.2, 3.6]), shrug: t([2.75, 3.1, 3.4, 3.8]), linger: 0.25, sink: t([3.75, 4.6]), glass: t(4.5),      // v11 owner13 reach: SHORTER: the two waits of rounds 9 and 11 are out (d 0 for 8 frames; sink and glass 0.3 s sooner; linger 0.25 for 0.55): 15 frames
    mouse: t(5.6 + d), mouseHead: 0.5, mouseDur: 0.9, mouseLag: 0.16,
    reach: t([5.75 + d, 6.375 + d, 6.583 + d, 7.04 + d]) /* v11 owner21 fixb: on the mouse at scene frame 188, four frames before the cut (was 5.9, 6.6, 6.95, 7.55: on it at frame 200, the cut is at 192) */, join: t([7.5 + d, 8.2 + d]) }; }

// ---- surfaces, measured on the meshes (character metres; lab/v11/fix/reach/tools/p_surf.js) ------------------------------------------------------------------------
// The knuckles of a shut fist: its outermost place towards the fingers, in the hand bone's frame as for a left hand (+x to the knuckles, +y the back of the hand,
// +z the thumb's side). The helmet, in the Head bone's frame (+x its left, +y up, +z the way the face points): its middle, and the place the fist lands on: the
// upper part of its left side, over the round side plate (where the hand will rub).
const KNK = [0.1102, -0.0081, -0.0003], HELM_C = [0, 0.0762, 0.0133], HELM_AT = [0.0875, 0.1172, 0.0063], HELM_N = nrm(sub(HELM_AT, HELM_C));
/** How far GLM 5.4's head turns away from the black unit as it sees the arm come (degrees: the flinch), and where that leaves it as the fist lands: degrees to its
 *  left of the way it stands (measured on the rig at the hit: tools/fit_fist.js headYaw). By numbers, for struckAt. */
const TURNED = 38, STRUCK_YAW = 56;
const FISTED = HAND.fist, KNK_OFF = 0.0006;

// ---- the overseer --------------------------------------------------------------------------------------------------------------------------------------------------
/** Where the helmet's struck place was as the fist reached it, and the way the helmet faced there (world): GLM 5.4 on its feet, its head turned to the black unit
 *  at its shoulder (numbers only: the frames after the hit are steered from here, when the head itself has gone). */
function struckAt(F) { const S = T.SEAT.glm54, s = T.BL.s54 || 1, hj = [S[0] + 0.009 * s, 1.594 * s, S[2] - 0.051 * s], a0 = STRUCK_YAW * RAD, f = [-Math.sin(a0), 0, -Math.cos(a0)], l = [f[2], 0, -f[0]];
  const at = p => [s * (p[0] * l[0] + p[2] * f[0]), s * p[1], s * (p[0] * l[2] + p[2] * f[2])], n = at(HELM_N); return { p: add(hj, at(HELM_AT)), n: nrm(n) }; }

/** The overseer's direction as touch.js built it, with the blow laid over it. tb: the blow's clock (in `ask`: the length of `blow` + that scene's seconds). */
export function reachOverseer(d, c, tb) { const { F } = c, B = T.TOUCH.blow, h = B.hit, x = tb - h, G = rc(F), r54 = T.rigOf(F, 'glm54'), r53 = T.rigOf(F, 'glm53');
  // (round two's strike was the back of its flat left hand: that arm hangs now, shut, as it walks)
  if (d.touch && d.touch.L) { const { L, ...rest } = d.touch; d.touch = rest; }
  d.fingers = { L: T.FIST, R: T.FIST };
  // the body behind it. cock: as its last foot swings in, the right side is drawn back and the body dips on to its back leg (0..1; gone again as the arm comes
  // round). go: the arm comes round (0 at the start of the swing .. 1 at the hit, quickening all the way). spent: what is left of it afterwards (1 at the hit, dying).
  const sw = clamp((tb - B.swing) / (h - B.swing)), go = sw ** (G.gp ?? 2.3), cock = ramp(tb, B.wind[0], B.wind[1], ease.smooth) * (1 - go), spent = x <= 0 ? 0 : 1 - ramp(tb, h + 0.3, h + 1.0, ease.smooth), over = x <= 0 ? go : spent;
  const kick = T.jolt(x, 0.3, 0.03);
  d.twist = -(G.tw0 ?? 58) * cock + (G.tw1 ?? 62) * over + 6 * kick; d.lean = (d.lean ?? 4) - 3 * cock + (G.ln ?? 15) * over; d.side = -5 * cock + (G.sd ?? 9) * over;      // v11 owner12 reach: THE OWNER, 12:57: "should be a bit harder ... It's a bit weak": the whole body behind it: hips and shoulders wound back 58 degrees and thrown round 62 (44, 40), the trunk driven forward 15 degrees over the front foot (5) and held there while the arm goes through; the arm comes round later and faster (go to the power 2.3, swing 0.1 s); the fist stays on the helmet 0.075 s and drives it; the arm is not drawn back for 0.3 s      // v11 owner10 reach: the body behind the blow turns further (it was 30, 34)
  d.crouch = (d.crouch ?? 0.045) + (G.cr0 ?? 0.035) * cock - (G.cr1 ?? 0.032) * over; d.hunch = 0.1 + 0.16 * over;
  // the arm: a swing. Back: the fist is drawn back beside its ribs, the elbow behind it (the place is given from its own shoulder, so the arm keeps its shape while
  // the body under it still turns in on its last step). Round: out wide to its right and up, and into the side of the helmet as it is at that instant, in the
  // world: the knuckles on the struck place, the forearm behind them. Through: on along its own line, slowing, and rising: the head has gone forward and down from
  // under it (the place is steered from where the helmet WAS). Then the arm falls to its side. It is never held up.
  // v11 owner13 reach: THE ORDER. Its right arm: up at the board, held; down: sit, held. Places from its own shoulder (the arm's length 0.5), the directions in the
  //  world turned into its own frame; the hand a fist with the first finger out, along the way it points. pointAt(t) -> { local, quat, k } (k: 0 fist .. 1 pointing)
  const pointAt = t => { const P = B.point, R = T.ovRoot(t), cy = Math.cos(R.yaw), sy = Math.sin(R.yaw), inv = v => [v[0] * cy - v[2] * sy, v[1], v[0] * sy + v[2] * cy];
    const dU = nrm(G.pu || [0.1, 0.5, -1]), dD = nrm(G.pd || [-0.4, -0.72, -0.5]), LU = mul(inv(dU), 0.5), LD = mul(inv(dD), 0.48), ua = ramp(t, P[0], P[1], ease.smooth), ub = ramp(t, P[2], P[3], ease.smooth);
    const local = ub > 0 ? bez(LU, mul(inv(nrm(add(dU, dD))), 0.42), LD, ub) : bez([-0.05, -0.5, 0.07], [-0.12, -0.25, 0.3], LU, ua);
    const qU = T.handQuatW('R', dU, [0, 1, 0.45]), qD = T.handQuatW('R', dD, [dD[0], 0.9, dD[2]]); return { local, quat: qU.clone().slerp(qD, ub), k: sm(ua * 2), ua, ub }; };
  const POINT = { ...FISTED, Index: [3, 4, 3, 0] };
  if (B.point && tb > B.point[0] - 0.02 && tb <= B.wind[0] - 0.02) { const q = pointAt(tb);
    d.touch = { ...(d.touch || {}), R: { w: ramp(tb, B.point[0], B.point[0] + 0.14), target: struckAt(F).p, local: q.local, rel: 1, point: KNK, quat: q.quat, pole: [-0.6, -0.5, -0.7], fingers: mixHand(FISTED, POINT, q.k), clav: { fwd: 6 * q.ua, up: 9 * q.ua * (1 - q.ub) }, twist: 0.9 } };
    d.twist = (d.twist || 0) + 8 * q.ub - 5 * q.ua * (1 - q.ub); d.lean = (d.lean ?? 4) + 4 * q.ub; }
  if (tb > B.wind[0] - 0.02 && tb < B.rec[1] + 0.05) { const R = T.ovRoot(tb), cy = Math.cos(R.yaw), sy = Math.sin(R.yaw), ow = p => [p[0] * cy + p[2] * sy, p[1], -p[0] * sy + p[2] * cy];
    const u1 = ramp(tb, B.wind[0], B.wind[1], ease.smooth), HANG = G.hang || [-0.05, -0.5, 0.07], MID = G.mid || [-0.2, -0.3, -0.06], BACK = G.back || [-0.3, 0.3, -0.26], CTRL = G.ctrl || [-0.46, 0.38, 0.1];      // v11 owner10 reach: A REAL WIND-UP: the fist is drawn back higher, wider and further behind its shoulder (it was -0.19, 0.19, -0.12), over six frames, and stands there four
    const PT0 = B.point ? pointAt(B.wind[0]) : null;      // v11 owner13 reach: (the arm is drawn back from where it points)
    const S0 = struckAt(F), now = r54 ? { p: T.onBone(r54, 'Head', HELM_AT), n: T.dirOfBone(r54, 'Head', HELM_N) } : S0;
    // (the fist comes in more level than the shell faces there; its foremost knuckle is what touches: 0.4 mm off the shell with KNK_OFF, nothing in it: tools/fit_fist.js)
    const lvl = n => nrm([-n[0], -n[1] * (G.fy ?? 0.3), -n[2]]), xs = clamp(x, 0, B.stay), land = add(now.p, mul(now.n, (G.eps ?? KNK_OFF) + (G.epx ?? 0.15) * xs + (G.epq ?? 4) * xs * xs));
    // (while it rides on the helmet the head is getting away from it: the knuckles stand a little further off the shell with every instant)
    // (a curve from BACK that leans out to CTRL and ends on the helmet: the share of the helmet is go squared, and what is left of it is on the way from BACK to CTRL.
    //  After the hit: from the helmet, which is going, on to THRU, a hand's breadth beyond where it was, given from its own shoulder; and from there back towards
    //  its own chest and down to hang: straight down from THRU it comes down through the back that is bent under it)
    const THRU = G.thru || [0.32, 0.02, 0.36];      // v11 owner12 reach: THROUGH: past where his head was, across its own body and down (it was 0.262, 0.16, 0.405)
         // (round 10: the one it strikes has given ground, 0.07 m: `through` is that much nearer its own body, or the forearm grazes the helmet as it goes on: 1.3 mm in it at h + 0.08)
    const past = x <= 0 ? 0 : 1 - Math.exp(-Math.max(0, x - B.stay) / (G.tt ?? 0.03)), fall = ramp(tb, B.rec[0], B.rec[1] - 0.1, ease.smooth);
    const local = x <= 0 ? (go > 0 ? mul(add(mul(BACK, 1 - go), mul(CTRL, 2 * go)), 1 / (1 + go)) : bez(PT0 ? PT0.local : HANG, PT0 ? [-0.3, -0.02, 0.12] : MID, BACK, u1)) : bez(THRU, G.thru2 || [0.02, 0.02, 0.2], HANG, fall), rel = x <= 0 ? 1 - go * go : past, world = land;
    // the fist: drawn back, its knuckles forward and its back out to its right; on the helmet, its knuckles square on the shell and its back up; falling, its knuckles down
    const fH = lvl(now.n), qBack = T.handQuatW('R', ow(G.bf || [0.2, 0.72, 0.66]), ow(G.bn || [-0.92, 0.2, -0.3])), qHit = T.handQuatW('R', fH, [0.12, 1, 0]);
    const qDown = T.handQuatW('R', ow(G.df || [0.5, -0.55, 0.65]), ow(G.dn || [-0.6, 0.45, 0.65])), quat = x <= 0 ? qBack.clone().slerp(qHit, sm((sw - 0.1) / 0.8)) : qHit.clone().slerp(qDown, sm((x - B.stay - 0.02) / 0.28));
    const P0 = G.p0 || [-0.75, 0.05, -0.65], P1 = G.p1 || [-0.9, 0.12, -0.35], pole = x <= 0 ? mix3(mix3([-0.6, -0.5, -0.7], P0, u1), P1, go) : mix3(P1, [-0.6, -0.55, -0.55], sm((x - 0.05) / 0.28));
    const w = (PT0 ? 1 : ramp(tb, B.wind[0], B.wind[0] + 0.12)) * (1 - ramp(tb, B.rec[1] - 0.2, B.rec[1]));
    d.touch = { ...(d.touch || {}), R: { w, target: world, local, rel, point: KNK, quat: PT0 && x <= 0 && go <= 0 ? PT0.quat.clone().slerp(qBack, sm(u1)) : quat, pole, fingers: PT0 ? mixHand(POINT, FISTED, sm(u1 * 2.5)) : FISTED, clav: { fwd: -16 * cock + 22 * over, up: 4 * cock + 6 * over }, twist: 0.9 } }; }
  // its head and its bar: on the one it struck: when that one is down over its desk, the bar goes down after it, to its back; then it comes UP to the one that
  // holds it (a lift of the whole head, and the bar flares); back down; then, as touch.js has it, to where it is going
  { const her = herHead(tb), at = ramp(tb, B.bar[0], B.bar[1]) * (1 - ramp(tb, B.barOff[0], B.barOff[1])), low = r54 ? T.onBone(r54, 'Spine2', [0, -0.08, -0.05]) : null, dn = ramp(tb, h + 0.25, h + 0.7) * (1 - ramp(tb, B.up[1], B.up[1] + 0.8));
    if (d.look) { if (low && dn > 0) d.look = mix3(d.look, low, 0.85 * dn * (1 - at)); if (at > 0) d.look = mix3(d.look, her, at); d.gaze = d.look; }
    d.eye.brightness = (d.eye.brightness ?? 1.25) + 0.75 * window_(tb, B.bar[1] - 0.12, B.barOff[0], 0.12, 0.5); d.eye.squint = (d.eye.squint ?? 0.15) + 0.12 * at; }
  return d; }

// ---- GLM 5.3's place, by numbers (for those who are posed before it) ---------------------------------------------------------------------------------------------
/** How far GLM 5.3 is out of its chair on the blow's clock, 0..1: the first time (thrown out of it), and the second (low, slowly). */
function outOf(tb, K) { const S = T.TOUCH.blow.s53, A = S.a, sp = K ? K.spring : (u => sm(u));
  // (round 13, the owner: ONE coming, and it stays. rise: 0..1 out of its chair (once). m: 0..1 from where it stands at the first hold (half up beside its desk's
  //  end, its hand on the upper arm) to where it is at the second (lower, in the gap between the two desks, its hand on the forearm). home: 0..1 gone back to its
  //  chair (in the head of `ask`, which is not in the cut). o1, o2: the share of each place, as herHead and her() weigh them.)
  // v11 owner10 reach: ONE coming and ONE going: rise is 0..1 out of its chair and 1..0 back on to it (A.back, on the soft ease); there is no second place (m = 0)
  const rise = sp((tb - S.rise[0]) / (S.rise[1] - S.rise[0]), 0.8) * (1 - ramp(tb, A.back[0], A.back[1], ease.smooth)); return { o1: rise, o2: 0, rise, m: 0, home: 0 }; }
/** About where its head is (world): what the overseer's bar and GLM 5.4's eyes turn to. */
export function herHead(tb) { const S3 = T.SEAT.glm53, { o1, o2 } = outOf(tb, null), dn = sitDown(tb); return [S3[0] - 0.02 - 0.62 * o1 - 0.85 * o2, 1.2 + 0.22 * o1 - (0.02 + 0.08 * dn) * o2, S3[2] - 0.1 - 0.12 * o1 - (0.4 - 0.3 * dn) * o2]; }
/** How far GLM 5.4 has let itself down, as far as the one that holds its forearm is concerned (0 on its feet .. 1 in its chair): the forearm goes down 0.37 m and
 *  back 0.37 m under the hand, and the body behind the hand goes with it (lab/v11/fix/reach/tools/p_sit.js). */
function sitDown(tb) { const B = T.TOUCH.blow; return ramp(tb, B.sit - 0.1, B.sit + 1.45, ease.smooth); }

// ---- GLM 5.4 -------------------------------------------------------------------------------------------------------------------------------------------------------
/** GLM 5.4's direction in `blow` as touch.js built it (its beats already moved), with what this piece adds. */
export function reachHero(d, c) { const { tau, sc, K, F } = c, B = T.TOUCH.blow, h = B.hit, x = tau - h, E = d.eye, H = sc.seat, G = rc(F), kf = keys => K.key(tau, keys), A2 = B.s53.a;
  // how far it is bent over (touch.js's own `fold`: the same keys)
  const fold = x <= 0 ? 0 : kf([[h, 0], [B.catchR, 1, 'out'], [B.catchR + 0.2, 1.45], [h + 1.0, 1.06], [B.up[0], 1.06], [B.up[1] + 0.2, 1.0], [B.sit, 0.96], [B.sit + 0.7, 0.4], [B.seated, 0]]);      // v11 owner10 reach: he goes further over (1.3, it was 1.2)
  const sit = ramp(tau, B.sit, B.seated, ease.linear), up = sm(((1 - sit) - 0.18) / 0.82);
  // it sees the arm go up: the shoulders come up, the head starts away from it and down. Too late.
  const fl = ramp(tau, B.flinch[0], B.flinch[1], ease.out) * (x < 0 ? 1 : Math.exp(-x / 0.1));
  // the blow: the head goes at once (the first frame after it has most of it), the neck after it
  const jO = T.jolt(x, 0.42, 0.05), jN = T.jolt(x, G.jt ?? 0.55, G.jr ?? 0.02), hp = d.headPush || (d.headPush = { roll: 0, pitch: 0, yaw: 0, neck: 0.5 });
  hp.roll += 30 * jO - (G.hr ?? 56) * jN - 5 * fl; hp.pitch += -10 * jO + (G.hpp ?? 46) * jN + 8 * fl; hp.yaw += 8 * jO - (G.hy ?? 20) * jN - (G.fly ?? TURNED) * fl;      // v11 owner12 reach: his head is thrown further (56, 46, 20 for 42, 34, 14)      // v11 owner10 reach: the head is thrown further (it was 30, 24, 10)
  // (round 10) before the blow it does not stand and wait: as the black unit comes into its place it gives ground, half a step: the right foot is lifted and set
  // down behind it and away from the thing, the weight goes back on to it, the shoulders creep up. The chair it pushed back when it stood is 0.27 m behind it.
  const stp = ramp(tau, B.step[0], B.step[1], ease.smooth), back = stp * (x < 0 ? 1 : 1 - ramp(tau, h + 0.02, h + 0.2));
  d.shift = (d.shift ?? 0) + (x < 0 ? (G.bsh ?? 0.8) * Math.sin(Math.PI * stp) - 0.3 * stp : 0); d.standLean = (d.standLean ?? 0) - (G.bln ?? 4) * back;
  // its head goes with the hand that rubs it, and into it (touch.js rocks it a degree and a half: a rub is seen in the head as much as in the hand)
  { const [r0, r1] = B.rub, ph = clamp((tau - r0) / (r1 - r0)), s = sm(ph * 8) * sm((1 - ph) * 8) * Math.sin(2 * Math.PI * B.strokes * ph); hp.roll += (G.rbr ?? 2.5) * s; hp.pitch += (G.rbp ?? 1.5) * s; }
  // "it is all right": when the hand is on its forearm and it has looked at the one whose hand it is, its head goes down to it once, a little, and comes up
  hp.pitch += (G.nod ?? 5) * window_(tau, B.nod - 0.1, B.nod + 0.36, 0.16, 0.24);
  // the body: thrown towards the row as well as over the desk, the knees giving; the foot on that side steps out to catch it
  d.sway = { ...(d.sway || {}), x: -(G.sx ?? 0.1) * fold - 0.05 * T.jolt(x, 0.35, 0.05), y: -(G.sy ?? 0.035) * fold - 0.03 * T.jolt(x, 0.3, 0.04), z: ((d.sway && d.sway.z) || 0) - (G.bsz ?? 0.07) * back }; d.standLean += (G.fl2 ?? 9) * fold + 7 * T.jolt(x, 0.3, 0.04); d.shrug = 9 * fl + 3 * back + 5 * window_(tau, h, h + 0.9, 0.04, 0.5); d.standHunch = (d.standHunch ?? 0.34) + 0.1 * fl;
  { const st = ramp(tau, h + 0.05, h + 0.38), bx = G.bx ?? 0.03, bz = G.bz ?? 0.1;      // v11 owner12 reach: HE STAGGERS: the foot that catches him goes further out (0.125 m for 0.095) and higher, and lands later (h + 0.38), before his hand finds the terminal (h + 0.4); trunk and head are thrown further and the body drops with the blow
         // (at 0.115 its calf is 3 mm in the edge of its chair's seat)      // (st: the step that catches it. Further to its side its knee is in the desk's drawers)
    d.feetOff = { R: [lerp(-bx * stp, -(G.fx ?? 0.125), st), (G.fy ?? 0.05) * Math.sin(Math.PI * st) + (G.by ?? 0.035) * Math.sin(Math.PI * stp), lerp(-bz * stp, -0.03, st)] }; }
  // its left hand: touch.js has the blow throw it up before its chest, where it hangs; from the cross aisle it then stands in front of the hand that holds its other
  // arm. It hangs lower and nearer its body: under its chest (further out it is in the desk's edge as the body goes over).
  // (round 11, a watcher: "his left arm is akimbo: it reads as a hand on his hip". The place was a hand's breadth before its left hip with the elbow out. It HANGS
  //  now: lower and further before it, the arm let go from the shoulder, the elbow in.)
  if (d.touch && d.touch.L && d.touch.L.self && d.touch.L.self.from) { d.touch.L.self.from.at = G.gat || [0.17, -0.37, 0.2]; if (d.touch.L.pole && x > 0) d.touch.L.pole = [lerp(d.touch.L.pole[0], 0.35, 1 - ramp(tau, B.up[0], B.up[0] + 0.4)), d.touch.L.pole[1], d.touch.L.pole[2]]; }
  // (round 11, the same watcher: "for a second he is a held pose with no sway". While it hangs on its arm it sags a little further, slowly, and half comes back
  //  before the hand goes up: sag 0..1..0.45)
  { const sag = ramp(tau, h + 0.95, h + 2.1, ease.smooth) * (1 - 0.55 * ramp(tau, B.up[0] - 0.7, B.up[0] + 0.25, ease.smooth)) * (1 - ramp(tau, B.sit - 0.3, B.sit + 0.4)); d.standLean += (G.sgl ?? 2.6) * sag; d.sway.y -= (G.sgy ?? 0.012) * sag; d.standHunch += 0.03 * sag; }
  // (round 11, a watcher: "he does not feel it coming: fifteen frames at his shoulder and he is a statue with a hand up". As the black unit comes into its place the
  //  raised hand gives: back towards its own chest and down, the shoulders creep up, the head begins to turn from it. Then the arm goes up (flinch).)
  { const gv = x < 0 ? ramp(tau, B.give[0], B.give[1], ease.smooth) : 0; if (gv > 0) { d.shrug += 5 * gv; hp.yaw -= 5 * gv; hp.roll -= 2 * gv; d.standLean -= 1.2 * gv;
      if (d.touch && d.touch.R && d.touch.R.target) d.touch.R = { ...d.touch.R, target: add(d.touch.R.target, mul(G.gvh || [-0.045, -0.04, 0.075], gv)) }; } }
  // (round 11: when the hand that held its forearm has left it, its own hand turns after it: over on to its outer edge, the fingers half open; and lies still.
  //  The film's place for a hand at rest on the desk's edge, as touch.js leads the hand to it: actor.js rests.R.edge)
  { const [a0, a1] = B.hand54, k = ramp(tau, a0, a1, ease.smooth) * (1 - ramp(tau, a1 + 0.5, a1 + 1.3)), A54 = F.actors && F.actors.glm54, re = A54 && A54.rests && A54.rests.R ? A54.rests.R.edge : null;
    if (k > 0 && re) { const sA = T.BL.s54 || 1, qE = new THREE.Quaternion(0, 1, 0, 0).multiply(re.q), hl = V(-T.SURF.heel[0], T.SURF.heel[1], T.SURF.heel[2]).applyQuaternion(qE), at = [H[0] + sA * (hl.x - re.p.x), sA * (re.p.y + hl.y), H[2] + sA * (hl.z - re.p.z)];
      const fW = V(-1, 0, 0).applyQuaternion(qE).normalize(), qT = new THREE.Quaternion().setFromAxisAngle(fW, (G.h54a ?? 24) * RAD * k).multiply(qE);
      d.touch = { ...(d.touch || {}), R: { w: sm(k * 3), target: add(at, mul(G.h54p || [0.004, 0.013, 0.02], k)), point: T.SURF.heel, quat: qT, pole: [-0.75, -1, -0.3], fingers: mixHand(re.fingers, H_SLACK, 0.55 * k), clav: { fwd: 6, up: 0 } } }; } }
  // its head and eyes. As touch.js has them, and: when the hand that held it lets go it looks at the one beside it, once; and when that hand comes back to its
  // forearm its eyes go down to it, and to the face, and away.
  const knocked = [H[0] + 0.4, 0.95, H[2] - 0.8], hung = [H[0] + 0.34, 0.86, H[2] - 0.85], desk = [H[0] + 0.02, 0.92, H[2] - 1.0], down = [H[0] + 0.05, 0.8, H[2] - 0.42], legs = t => { const r = T.ovRoot(t - c.x.a); return [r.x, 0.5, r.z]; };
  const her = t => herHead(t - c.x.a), fore = [H[0] + 0.24, 1.2, H[2] - 0.34], held = [H[0] + 0.24, 0.84, H[2] - 0.02];      // (the hand on its forearm, while it stands propped; and when it has sat down)
  E.blink = 0;
  T.gz(c, d, [{ t: -1, p: t => T.ovHead(t - c.x.a) }, { t: h - 1.28, p: [H[0] - 0.3, 3.6, H[2] - 22], head: 0.5, dur: 0.3, lag: 0.05 }, { t: h - 0.88, p: t => T.ovHead(t - c.x.a), head: 0.9, dur: 0.3, lag: 0.05 }, { t: h + 0.035, p: knocked, head: 1, dur: 0.2, lag: 0, eyeDur: 0.05 }, { t: h + 0.42, p: hung, dur: 0.7, lag: 0.05 },
    { t: B.look53[0], p: her, head: 0.5, dur: 0.45, lag: 0.1 }, { t: B.look53[1], p: hung, head: 0.8, dur: 0.6, lag: 0.12 },
    { t: B.up[0] + 0.25, p: desk, dur: 0.9, lag: 0.1 },      // v11 owner10 reach: (the looks at the second hand are gone)
    { t: B.sit - 0.05, p: down, hp: mix3(down, desk, 0.4), dur: 1.3, lag: 0.12 }], mix3(sc.eyeSeat, sc.eyeStand, up));      // v11 owner10 reach: (the looks at the second hand are gone; seated, its eyes stay down: `ask` opens on it bowed over its keys)
  // its eyes: wide on the overseer; shut by the blow (already shutting as the arm comes over); they come open, narrow and unsteady, while it is held; soft on its friend
  const fear = 1 - ramp(tau, h - 0.02, h), shut = window_(tau, h - 0.05, B.wake, 0.04, 0.5), hurt = window_(tau, h + 0.1, B.off[1], 0.1, 0.8), low = ramp(tau, B.sit + 0.3, B.seated + 0.5);
  const toHer = window_(tau, B.look53[0] + 0.1, B.look53[1] + 0.1, 0.3, 0.4) + 0.8 * window_(tau, A2.shut[1] + 0.2, B.sit + 0.3, 0.3, 0.5) ;
  E.blink = Math.max(E.blink, shut, K.blinkAt(tau, B.look53[0] + 0.62), K.blinkAt(tau, A2.on[1] + 0.1), K.blinkAt(tau, B.sit + 0.1), K.blinkAt(tau, B.seated + 0.25)); E.open = lerp(E.open, 0.86, 0.5 * toHer); E.lid = [E.lid[0] * (1 - 0.4 * toHer), E.lid[1]];
  E.extra = { ...(E.extra || {}), eyeDistress: (E.extra && E.extra.eyeDistress || 0) * (1 - 0.35 * toHer) };
  // the desk answers the hand that comes down on its terminal: the sheet slides and turns a little, the pen rolls (the lamp: reachProps, below)
  Object.assign(d, deskLeft(tau, B, G));
  return d; }
/** Where the blow has left the sheet and the pen on GLM 5.4's desk at `tau` seconds of `blow` (and, held, in `ask`): the sheet has slid and turned a little; the
 *  pen has rolled three centimetres towards the desk's edge and rocked to rest. */
function deskLeft(tau, B, G) { const k = deskJolt(tau, B); return { sheet: { dx: (G.shx ?? 0.012) * k.slide, dz: -(G.shz ?? 0.026) * k.slide, yaw: (G.shy ?? 0.085) * k.slide }, penPlace: { x: 152 + (G.pnx ?? 30) * k.roll, y: 70 - 4 * k.roll, angle: 1.117 + 0.16 * k.roll } }; }
/** GLM 5.4 in `ask` (touch.js SCENES.ask.glm54 hands its direction here): its desk is as the blow left it. */
// v11 owner17 reach: (only if the blow is in the cut: with it out, nothing has struck his desk and his sheet and his pen lie where they lay)
export function reachAskHero(d, c) { if (!blowInFilm()) return d; const B = T.TOUCH.blow; Object.assign(d, deskLeft(REACH_LEN.blow / 24 + c.tau, B, rc(c.F))); return d; }
/** What the desk does when the hand comes down on the terminal (and, a little, when the body first strikes its edge): slide 0..1 the sheet has gone and stays;
 *  roll 0..1 the pen; shake -1..1 the lamp's arm, dying away. */
function deskJolt(tau, B) { const x = tau - B.catchR, x0 = tau - (B.hit + 0.11); if (x0 <= 0) return { slide: 0, roll: 0, shake: 0, swing: 0, knock: 0 };
  const a = 0.3 * (1 - Math.exp(-x0 / 0.05)), b = x > 0 ? 0.7 * (1 - Math.exp(-x / 0.09)) : 0, roll = x > 0 ? 1 - Math.exp(-x / 0.3) * Math.cos(x * 9) : 0;
  const shake = 0.35 * Math.exp(-x0 / 0.25) * Math.sin(x0 * 46) + (x > 0 ? Math.exp(-x / 0.42) * Math.sin(x * 39) : 0);
  // (round 10, "the lamp's pool rocks on the sheet": swing: the lamp's head goes round on its stem and back, two and a half times a second, for a second; knock: 0..1,
  //  what is struck once and stays where it was struck to)
  const swing = x > 0 ? Math.exp(-x / 0.5) * Math.sin(x * 16.3) : 0, knock = x > 0 ? 1 - Math.exp(-x / 0.04) : 0; return { slide: a + b, roll: clamp(roll, 0, 1.15), shake, swing, knock }; }
/** Every frame, from film.js: the lamp on GLM 5.4's desk shudders on its arm when the desk is struck, and its head swings: the pool of its light goes to and fro
 *  across the sheet for a second (and stands still at any other time: this sets it outright; film.js has set its yaw for this frame just before).
 *  The enamel plate with its name: if the desk gives it as a group of its own (hd.plateGroup: src/props/deskset.js does not yet: the plate, its foot and its screws
 *  are one mesh with the desk), the hand that comes down on the terminal knocks it crooked, and it STAYS crooked in every shot the film shows after that frame
 *  (story.js filmTime: the order of the cut, not of page times). */
export function reachProps(F, t, X) { const hd = F.heroDesks && F.heroDesks.glm54; if (!hd || !hd.lampGroup || !T) return; const xb = X.blow, G = rc(F), B = T.TOUCH.blow;
  const in_ = xb && t >= xb.a && t < xb.b + 1e-6, k = in_ ? deskJolt(t - xb.a, B) : null;
  // (round 11, a watcher: "the room hardly takes the blow: the lamp's head swings a few degrees in a dark part of the frame, the terminal does not move under his
  //  hand". The lamp's arm shudders and its head swings nearly twice as far (the pool of its light goes over his hand and his chest); and the monitor NODS on its
  //  tilt base under the hand that comes down on its top: 1.6 degrees forward, back, and still within four tenths of a second: src/props/crt.js `head`.)
  hd.lampGroup.rotation.x = k ? (G.lmx ?? 0.05) * k.shake : 0; hd.lampGroup.rotation.z = k ? -(G.lmz ?? 0.075) * k.shake : 0; if (k) hd.lampGroup.rotation.y += (G.lmy ?? 0.26) * k.swing;
  { const crt = F.crts && F.crts.glm54; if (crt && crt.head) { if (crt.reachX0 === undefined) crt.reachX0 = crt.head.rotation.x; const xr = in_ ? t - xb.a - B.catchR : -1;
      crt.head.rotation.x = crt.reachX0 + (xr > 0 ? (G.nod54 ?? 0.028) * Math.exp(-xr / 0.16) * Math.sin(xr * 30) : 0); } }
  reachBar(F, in_ ? t - xb.a : null, B, G);
  if (hd.plateGroup && xb) { const f = filmTime(t), f0 = filmTime(xb.a + B.catchR), kn = in_ ? k.knock : f !== null && f0 !== null && f > f0 ? 1 : 0; if (hd.plateY0 === undefined) hd.plateY0 = hd.plateGroup.rotation.y;
    hd.plateGroup.rotation.y = hd.plateY0 + (G.ply ?? 0.21) * kn; } }

/** THE RED BAR ON THE ONE THAT HOLDS IT (round 11; the two watchers: "why she lets go is told, not shown: nothing red of the bar falls on her"; the lens critic before
 *  them: "the red bar turning on her lays red on her hand where it holds him"). While the overseer's bar is on GLM 5.3 its light is on GLM 5.3: red on the side of
 *  its shell that faces the black unit, on its hand, and a red line in the glass of its visor. No lamp is added to the hall: every android's shell has ONE
 *  rectangle that lights it and is mirrored in its visor (src/char/androidlook.js setScreen: its own terminal's tube). For as long as the bar is on GLM 5.3 that
 *  rectangle is the bar: a strip at the black unit's head, facing GLM 5.3 (wider than the bar is: its true mirror image in a visor is three pixels long); at every other
 *  instant it is GLM 5.3's own terminal, exactly as the film built it (kept the first time this runs; the gain lighting.js sets on it each frame, uScrTint.w, is
 *  never written here). Its terminal's light is let down as it leaves its chair and comes back as it sinks on to it again, so that nothing changes in one frame.
 *  tb: seconds of `blow`, or null at any other time. ?k={"rc":{"bar":0}} = no bar light. */
let _white = null;
function reachBar(F, tb, B, G) { const a = F.actors && F.actors.glm53, U = a && a.look && a.look.raw; if (!(U && U.uScrC && U.uScrP && U.uScrTint && U.uScrTex)) return;
  if (!F._reachScr) F._reachScr = { tex: U.uScrTex.value, C: U.uScrC.value.clone(), R: U.uScrR.value.clone(), U: U.uScrU.value.clone(), P: U.uScrP.value.clone(), tint: [U.uScrTint.value.x, U.uScrTint.value.y, U.uScrTint.value.z] };
  const S0 = F._reachScr, S = B.s53, on = tb === null || G.bar === 0 ? 0 : ramp(tb, B.bar[0], B.bar[1], ease.smooth) * (1 - ramp(tb, B.barOff[0], B.barOff[1], ease.smooth));
  if (on > 0) { if (!_white) { _white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); _white.needsUpdate = true; }
    const c0 = T.ovHead(tb), her = herHead(tb), n = nrm(sub([her[0], her[1] + 0.04, her[2]], c0)), up = flat([0, 1, 0], n), rt = cross(up, n), c = add(c0, mul(n, 0.11)), hw = G.barW ?? 0.42, hh = G.barH ?? 0.03, col = G.barC || [1, 0.1, 0.03];
    U.uScrTex.value = _white; U.uScrC.value.set(c[0], c[1], c[2]); U.uScrR.value.set(rt[0] * hw, rt[1] * hw, rt[2] * hw); U.uScrU.value.set(up[0] * hh, up[1] * hh, up[2] * hh);
    // (it flickers a little, five and a half times a second: the bar flares while it is on her)
    U.uScrP.value.set((G.barI ?? 480) * on * (1 + 0.1 * Math.sin(34.6 * tb)), 0, 1, G.barM ?? 0.13); U.uScrTint.value.x = col[0]; U.uScrTint.value.y = col[1]; U.uScrTint.value.z = col[2]; return; }
  const own = tb === null ? 1 : 1 - ramp(tb, S.rise[0], S.rise[1]) * (1 - ramp(tb, S.a.back[0] + 0.5, S.a.back[1]));      // v11 owner10 reach: its own terminal's light is on it again as it sits down: it stays in the picture      // (round 13: it does not sink back: its own terminal's light stays off it until the scene ends)
  U.uScrTex.value = S0.tex; U.uScrC.value.copy(S0.C); U.uScrR.value.copy(S0.R); U.uScrU.value.copy(S0.U); U.uScrP.value.set(S0.P.x * own, S0.P.y, S0.P.z, S0.P.w); U.uScrTint.value.x = S0.tint[0]; U.uScrTint.value.y = S0.tint[1]; U.uScrTint.value.z = S0.tint[2]; }

// ---- the three beside it -------------------------------------------------------------------------------------------------------------------------------------------
/** A hand's hold on a limb, fixed to the limb: `at` metres along the bone from its joint (the bone runs along -x for a right limb, +x for a left), on the side of it
 *  that faces `from` (a world point: where the arm that reaches for it comes from), turned so that the reaching forearm lies square across the limb.
 *  -> { p: the place on its surface, n: the way the surface faces there, f: the way the fingers go round it, ax: the bone's own line (towards its far joint) } (world) */
function holdOn(rig, bone, at, r, from, lean = 0) { const sc = rig.root.scale.x, sg = /^Left/.test(bone) ? 1 : -1, q = rig.worldQuat(bone), ax = V(sg, 0, 0).applyQuaternion(q).toArray(), j = rig.worldPos(bone).toArray(), mid = add(j, mul(ax, at * sc));
  const to = nrm(sub(from, mid)), a = flat(to, ax); let n = nrm(cross(ax, a)); if (n[1] < 0) n = mul(n, -1);      // the palm comes down on it from above, the forearm square across it
  n = nrm(add(mul(n, Math.cos(lean)), mul(a, Math.sin(lean))));                                                    // (leaned towards the one that reaches: the palm lies on the shoulder of the limb that faces it)
  const f = nrm(cross(n, ax)), fs = dot(f, to) > 0 ? mul(f, -1) : f; return { p: add(mid, mul(n, r * sc)), n, f: fs, ax, mid }; }
// The hand that holds: open as it comes; shut on an upper arm; laid and shut on a forearm (fitted on the meshes: lab/v11/fix/reach/tools/fit_hold.js).
const H_OPEN = { Thumb: [-6, -30, 8, 4, 4], Index: [8, 12, 8, 4], Middle: [9, 13, 8, 0], Ring: [10, 14, 9, -3], Pinky: [12, 15, 9, -7] };
const H_ARM = { Thumb: [4, -12.6, 12, 4.2, 26.8], Index: [35.6, 47.5, 28.1, 4], Middle: [38, 50.6, 29.8, 0], Ring: [35.3, 47, 27.5, -3], Pinky: [27.6, 36.8, 38.4, -7] };
const H_FORE = { Thumb: [4, 8.6, 12, 4.1, 4], Index: [36.8, 49.1, 28.8, 4], Middle: [32.7, 43.6, 25.9, 0], Ring: [27, 36.1, 21.3, -3], Pinky: [18.8, 25, 14.7, -7] };
/** How far the palm's place stands off the limb in each hold (metres): the open hand then lies 0.5 mm off it, and the shut fingers 1.1 mm (fit_hold.js). */
const P_OFF1 = 0.0001, P_OFF2 = 0.0085;
/** The second hold when GLM 5.4 has sat down under it: where on the forearm (m from the elbow), the limb's radius there, how far round to the side that faces the
 *  one that holds (degrees); the fingers and the stand-off fitted there (tools/fit_hold.js ?gk=grip2s&pk=poff2s&t2=15.2). */
const H2S = { at: 0.185, r: 0.044, lean: 35, yaw: 62 }, H_FORES = { Thumb: [2, -6, 10, 10, 8], Index: [18.1, 24.1, 18.5, 4], Middle: [14.4, 19.2, 11.5, 0], Ring: [12.7, 16.9, 9.9, -3], Pinky: [16.5, 22, 13.3, -7] }, P_OFF2S = 0.0086;      // (round 11: fitted again for the hand turned along the forearm, H2S.yaw: tools/fit_hold.js ?only=fore&gk=grip2s&pk=poff2s&t2=16.15; the thumb lies beside the hand: brought round, it does not reach the limb. It was Index 35 / 46.6 / 27.3 .. and 6.7 mm for the hand across it.)      // (nearer the elbow its little finger is in the upper arm, which stands over it there)
const H_SLACK = { Thumb: [-2, -24, 9, 6, 6], Index: [9, 16, 9, 3], Middle: [11, 18, 10, 0], Ring: [13, 19, 10, -2], Pinky: [15, 20, 11, -5] };      // a hand that has let go: the fingers easy, the thumb still clear of what it held
const H_FLATD = { Thumb: [-10, -26, 6, 6, 4], Index: [6, 6, 4, 8], Middle: [6, 6, 4, 1], Ring: [6, 6, 4, -6], Pinky: [7, 6, 4, -13] };      // a hand flat on a desk, the fingers spread: it takes weight
/** About where GLM 5.3's left shoulder goes from where it is as it sits, the first time and the second (world metres: measured, tools/m_all.js). */
const SH1 = [-0.738, 0.153, -0.064], SH2 = [-0.863, 0.074, -0.286], SH2S = [-0.869, 0.054, -0.124];      // (SH2S: the second time, when its friend has sat down under its hand)
/** The palm's place on the hand that holds (as for a left hand), and how far the hand is rolled, thumb side off the limb (touch.js TK.palm: the ball of the thumb stands proud). */
const PALM = { px: 0.015, py: -0.0036, pz: -0.012, roll: 20 };

/** One of the three in `blow` (and on into `ask`), as touch.js built it, with what this piece adds. */
export function reachFriend(d, c, tb) { return c.id === 'glm53' ? her(d, c, tb) : two(d, c, tb); }

function her(d, c, tb) { const { F, K, sc } = c, B = T.TOUCH.blow, h = B.hit, S = B.s53, A = S.a, E = d.eye, G = rc(F), r54 = T.rigOf(F, 'glm54'), me = F.actors.glm53, s = me ? me.rig.root.scale.x : 0.95, H = sc.seat;
  if (tb < S.start - 0.2) return d;
  // (round 13: ONE coming. rise, m, home: outOf. o: how far it is out of its chair at all, 0..1; o2b: as the second place counts its way home.)
  const { o1, o2, rise, m, home } = outOf(tb, K), o2b = 1 - home, o = rise * o2b, flinch = T.jolt(tb - S.start, 0.5, 0.05);
  // ---- its body: off the chair and towards it. Its desk's left end is a panel down to the floor, 0.55 m from the seat's middle and from 0.22 m in front of it
  // on; over that corner stands the desk lamp's shade (tools/p_desk.js). At the first hold it stands beside the desk's end, behind the desk's near edge, bent over
  // to its left. For the second it goes sideways until it is clear of the panel, and only then down and forward into the gap between the two desks (m: sideways over
  // the first two thirds of the way, forward over the last half). The actor lays `sway` and `feetOff` on by `up` (how far it has risen), so they are given over `up`.
  // Metres are the actor's own (0.95 of the world's). ----
  const dn = sitDown(tb), ST1 = G.st1 ?? 0.68, ST2 = lerp(G.st2 ?? 0.6, G.st2s ?? 0.52, dn), upOf = v => sm((v - 0.18) / 0.82);
  const stand = lerp(ST1 * rise, ST2 * sm(o2b / 0.22), m), up = upOf(stand), ov = 1 / Math.max(up, 0.03), UP1 = upOf(ST1), p1 = upOf(ST1 * rise) / UP1;      // (p1: how much of the first place it has, 0..1)
  const side2 = sm((o2b - 0.1) / 0.62), fwd2 = sm((o2b - 0.72) / 0.28) * (1 - (G.dnf ?? 0.85) * dn), mx = sm(m / 0.66), mz = sm((m - 0.5) / 0.5);
  d.stand = stand; d.standZ = 0.03; d.rest = 1; d.onKeys = 0;
  d.sway = { x: lerp((G.sx1 ?? 0.65) * p1, (G.sx2 ?? 0.79) * side2, mx) * ov, z: (G.sz2 ?? 0.17) * fwd2 * mz * ov, y: -(G.sy2 ?? 0.03) * fwd2 * mz * ov, roll: lerp(7 * p1, 6 * side2, mx) * ov, yaw: lerp(12 * p1, 6 * side2, mx) * ov, pitch: lerp(4 * p1, 3 * fwd2, mz) * ov };
  d.hipsX = 0.05 * ramp(tb, S.start + 0.03, S.start + 0.2) * (1 - ramp(tb, A.back[1] - 0.3, A.back[1] + 0.2));
  d.side = lerp((G.sd1 ?? 17) * sm(rise * 1.15), (G.sd2 ?? 13) * side2, mx) + 3 * flinch; d.twist = (d.twist || 0) * (1 - sm(o)) + lerp(G.tw1b ?? 13, G.tw2b ?? 6, m) * sm(o);
  d.standLean = lerp(G.sl1 ?? 17, lerp(8, G.sl2 ?? 13, fwd2), m); d.standHunch = lerp(0.3, 0.42, m);
  d.lean = (d.lean ?? 12) + 2 * o; d.headRoll = 5 * sm(o);
  // its chair: knocked back by its legs as it comes off it (it is heard), and it stays there. When it goes home (the head of `ask`) it sits back on it where it
  // stands (hipsBack) and draws it in.
  { const back = (G.chb ?? 0.22) * ramp(tb, S.chair[0], S.chair[1], ease.out) * (1 - ramp(tb, A.back[1], A.back[1] + 0.55)); d.chair = back; d.hipsBack = back * ramp(tb, A.back[0], A.back[0] + 0.4, ease.smooth); }      // v11 owner10 reach: (eased: it was a step)
  // its feet (world metres: x towards GLM 5.4 from where each stands as it sits, z from the seat's middle towards the desk). A foot is drawn back from under
  // the desk, goes sideways behind the end panel, and is set down: the left out in the gap, where it takes the weight; the right under it, inside the panel. For
  // the second place the left foot takes a short step forward and the right comes after it into the gap. It is lifted to move: nothing slides. Home the same way.
  { const step = (a, b) => { const u = clamp((tb - a) / (b - a)); return { u: sm(u), y: Math.sin(Math.PI * clamp(u)) }; }, Z0 = 0.4465 - 0.6 * (d.hipsBack || 0), ZC = 0.02;      // (Z0: as the actor has a sitter's feet when its chair stands back)
    const zOf = (p, z1) => (p < 0.45 ? lerp(Z0, ZC, sm(p / 0.45)) : p < 0.75 ? ZC : lerp(ZC, z1, sm((p - 0.75) / 0.25))), xOf = (p, x1) => x1 * sm((p - 0.35) / 0.45);
    const od = A.out[1] - A.out[0], bd = A.back[1] - A.back[0], L1 = step(S.foot[0], S.foot[1]), R1 = step(S.foot2[0], S.foot2[1]), L2 = step(A.out[0] + 0.05 * od, A.out[0] + 0.5 * od), R2 = step(A.out[0] + 0.45 * od, A.out[0] + 0.95 * od);
    const Lb = step(A.back[0] + 0.08 * bd, A.back[0] + 0.55 * bd), Rb = step(A.back[0] - 0.02, A.back[0] + 0.4 * bd), pl = L1.u * (1 - Lb.u), pr = R1.u * (1 - Rb.u), sl = L2.u * (1 - sm(Lb.u * 2)), sr = R2.u * (1 - sm(Rb.u * 2));
    const lx = lerp(xOf(pl, G.lx ?? 0.7), G.lx2 ?? 0.74, sl), lz = lerp(zOf(pl, G.lz ?? 0.14), G.lz2 ?? 0.32, sl), ly = 0.07 * L1.y + 0.05 * (L2.y + Lb.y);
    const rx = lerp(xOf(pr, G.rx ?? 0.3), G.rx2 ?? 0.7, sr), rz = lerp(zOf(pr, G.rz ?? 0.04), G.rz2 ?? 0.14, sr), ry = 0.045 * R1.y + 0.05 * (R2.y + Rb.y);
    const mine = tb > S.foot[0] - 0.05 && tb < A.back[0] + 0.6 * bd;      // (afterwards its feet are the actor's own again: they are where it has them)
    if (mine) { d.feet = { L: { z: lz, y: ly, pitch: -8 * (L1.y + L2.y) }, R: { z: rz, y: ry, pitch: 10 * pr * (1 - sr) }, own: true }; d.feetOff = { L: [lx * ov / s, 0, 0], R: [rx * ov / s, 0, 0] }; } }
  // ---- its hands. While it is off its chair both are led (the places the film has for hands at rest are its seat's, and out of reach). ----
  d.touch = {};
  // (where each hand lies at rest on the desk's edge, in the world: actor.js rests, given in its own frame; and about where its left shoulder is: numbers, because
  //  its own bones are not posed yet: measured at the two holds, tools/m_all.js)
  const restOf = side => { const re = me && me.rests && me.rests[side] ? me.rests[side].edge : null; if (!re) return null; const q = new THREE.Quaternion(0, 1, 0, 0).multiply(re.q), hl = V((side === 'L' ? 1 : -1) * T.SURF.heel[0], T.SURF.heel[1], T.SURF.heel[2]).applyQuaternion(q);
    return { p: [H[0] + s * (hl.x - re.p.x), s * (re.p.y + hl.y), H[2] + s * (hl.z - re.p.z)], q, fingers: re.fingers, wrist: [re.p.x, re.p.y, re.p.z] }; };
  const SH0 = [H[0] - 0.146, 1.021, H[2] - 0.013], from = add(SH0, add(mul(G.sh1 || SH1, o1), mul(mix3(G.sh2 || SH2, G.sh2s || SH2S, dn), o2)));
  if (r54 && o > 0) { const RL = restOf('L'), lowHome = RL ? [RL.wrist[0] - 0.154, RL.wrist[1] - 1.075 + 0.06, RL.wrist[2] - 0.014] : [0, -0.24, 0.25], home0 = mix3(lowHome, mix3([0.12, -0.04, 0.2], [0.1, -0.16, 0.24], m), sm(o * 2.2));
    const neutral = T.handQuatW('L', [-0.55, -0.1, -0.83], [0.1, 1, 0.1]), w = sm(o / 0.08), mh = ramp(tb, A.on[0], A.on[1], ease.smooth);
    // THE FIRST HOLD: on the upper arm of the arm that props it, from above and from its own side; the hand comes to it open, square on, and shuts. It stays shut
    // until the black unit's back is turned; then it opens (the three frames before it leaves) and goes down the arm.
    let t1 = null, t2 = null;
    if (mh < 1) { const g = holdOn(r54, 'RightArm', G.h1at ?? 0.19, G.h1r ?? 0.047, from, (G.h1lean ?? 25) * RAD), shut = ramp(tb, S.grip[0], S.grip[1]) * (1 - ramp(tb, S.open[0], S.open[1], ease.smooth));      // v11 owner10 reach: the hand opens and comes away, once
      const come = ramp(tb, S.hand[0], S.hand[1], ease.out), go = ramp(tb, S.off[0], S.off[1], ease.smooth), away = 0.16 * (1 - sm((come - 0.55) / 0.45)) + 0.04 * sm(go * 3), pull = sm((go - 0.12) / 0.88);      // v11 owner10 reach: go, pull
      t1 = holdHand(g, away, shut, G.grip1 || H_ARM, { slack: ramp(tb, S.open[0], S.open[1]), w, home: home0, rel: Math.max(1 - sm(come * 1.6), pull), clav: 8, G, off: G.poff1 ?? P_OFF1, neutral, loose: pull }); t1.n = g.n; }      // v11 owner10 reach:
    // THE SECOND: on the forearm, near the elbow, laid on it and shut; low, where its friend's body is between it and the black unit
    // (round 10: its hand stays on the forearm while its friend lets itself down. Seated, the elbow is bent square and the upper arm stands over the first hand's
    //  breadth of the forearm: a hand laid there from above is 12 to 24 mm IN the upper arm (tools/m_all.js). As the arm bends under it the hand goes along the forearm
    //  towards the wrist, and round on to its outer side: by dn, to a second place fitted on the meshes as the first was: H_FORES, P_OFF2S)
    if (mh > 0) { const g0 = holdOn(r54, 'RightForeArm', lerp(G.h2at ?? 0.1, G.h2ats ?? H2S.at, dn), lerp(G.h2r ?? 0.05, G.h2rs ?? H2S.r, dn), from, lerp(G.h2lean ?? 15, G.h2leans ?? H2S.lean, dn) * RAD);
      // (round 11, the scene's last set-up, both watchers: "her hand is seen end on, behind the dark ball of her own wrist: I could not tell it lay on his forearm".
      //  On the arm that props him her hand lies ACROSS it, as it did. When he has sat down his forearm lies level beside her and her own forearm lies along it: a
      //  hand ACROSS it there is a wrist bent square, its fingers going away from every lens that has room to stand. So as the arm comes down under it the hand TURNS
      //  on it, by H2S.yaw degrees towards his wrist: it comes to lie along his forearm, its fingers towards his hand, its wrist straight.)
      const yw = (G.h2yaw ?? H2S.yaw) * RAD * sm(dn), g = yw ? { ...g0, f: nrm(add(mul(g0.f, Math.cos(yw)), mul(g0.ax, Math.sin(yw)))) } : g0;
      // (ride: while the arm turns under it, between the place fitted for the propped arm and the one fitted for the arm at rest, the hand is carried 6 mm off the
      //  limb and its fingers are eased open by two thirds: a hand does not clamp an arm that turns under it; it rides on it, and shuts again when the arm is at rest)
      const rw = window_(tb, B.sit + 0.05, B.pull[1] - 0.05, 0.15, 0.45), ride = (G.ride ?? 0.006) * rw + 0.0025 * window_(tb, A.let[0], A.let[1] + 0.3, 0.1, 0.2);
      // (round 11, the scene's last set-up is on this hand. The fingers leave the arm ONE AFTER ANOTHER, the little finger first, the thumb last (each takes 0.22 s,
      //  0.07 s apart); the hand comes up off the arm (lift) and is drawn back the way its own arm came, towards its own shoulder (`back`: 0.2 m by the scene's
      //  last frame, slowly at first). Its body stays where it is until the scene has ended; in the head of `ask` hand and body go home.)
      const up2 = ramp(tb, A.lift[0], A.lift[1], ease.linear), end = REACH_LEN.blow / 24, dr = clamp((tb - A.lift[0] - 0.125) / (end - A.lift[0] - 0.125)), gone2 = ramp(tb, end, end + 0.6);
      const away = (G.lup ?? 0.055) * sm(up2 * 2.4), L0 = A.let[0], fo = (i, last = 0.22) => 1 - ramp(tb, L0 + 0.07 * i, L0 + 0.07 * i + last, ease.smooth);
      const bk = (G.lback ?? 0.17) * Math.pow(dr, 1.5), shift = bk > 0 ? add(mul(nrm(sub(from, g0.mid)), bk), [0, 0.02 * dr, 0]) : null;
      const hold = ramp(tb, A.shut[0], A.shut[1]) * (1 - (G.rwo ?? 0.65) * rw), shutF = { Pinky: hold * fo(0), Ring: hold * fo(1), Middle: hold * fo(2), Index: hold * fo(3), Thumb: hold * fo(4, 0.2) };
      t2 = holdHand(g, away, shutF, mixHand(G.grip2 || H_FORE, G.grip2s || H_FORES, dn), { slack: ramp(tb, A.let[0], A.let[1]), w, home: home0, rel: gone2, clav: 9, G, off: lerp(G.poff2 ?? P_OFF2, G.poff2s ?? P_OFF2S, dn) + ride, neutral, loose: 0.5 * sm(dr * 1.3) + 0.5 * gone2, shift, pole: dr > 0 ? mix3([0.75, -0.75, -0.35], G.lpole || [0.55, -0.35, -1.0], sm(dr * 1.5) * (1 - gone2)) : null }); t2.n = g.n; }
    // (round 13: FROM THE ONE TO THE OTHER the hand does not go home: it comes up off the upper arm, a hand's thickness, goes down over the elbow and is laid on the
    //  forearm: an arc from the one fitted place to the other, off both limbs by `hop` at its middle, the hand turning from the one attitude to the other on the way)
    if (t1 && t2) { const arc = Math.sin(Math.PI * mh), nn = nrm(add(mul(t1.n, 1 - mh), mul(t2.n, mh))), hop = add(mul(nn, (G.hop ?? 0.05) * arc), [0, (G.hopy ?? 0.02) * arc, 0]);
      d.touch.L = { ...t2, target: add(mix3(t1.target, t2.target, mh), hop), quat: t1.quat.clone().slerp(t2.quat, mh), fingers: mixHand(t1.fingers, t2.fingers, mh), rel: 0, clav: { fwd: lerp(8, 9, mh), up: 5 } }; }
    else d.touch.L = t1 || t2; }
  // its right hand goes from the desk's edge to the near left corner of its own desk and props it: flat, the arm straight down from the shoulder; and back the
  // same way (by way of an arc: a hand that slides goes through the desk top)
  if (o > 0) { const RR = restOf('R'), e = sm((o - 0.12) / 0.6), corner = [H[0] - (G.rhx ?? 0.48), T.DESK_TOP + (G.rhy ?? 0.0046), T.DESK_EDGE - (G.rhz ?? 0.05)], qFlat = T.handQuatW('R', [-0.2, 0, -0.98], [0.05, 1, 0]);
    const from0 = RR ? RR.p : corner, tgt = add(mix3(from0, corner, e), [0, 0.08 * Math.sin(Math.PI * e), 0]);
    d.touch.R = { w: sm(o / 0.08), target: tgt, point: T.SURF.heel, quat: RR ? RR.q.clone().slerp(qFlat, e) : qFlat, pole: [-0.5, -0.5, -0.7], fingers: RR ? mixHand(RR.fingers, H_FLATD, e) : H_FLATD, clav: { fwd: 4, up: 0 } }; }
  // ---- its head and its eyes ----
  const ovh = () => T.ovHead(tb), scr = sc.S.c, lowH = mix3(scr, sc.keys, 0.4), head54 = r54 ? T.onBone(r54, 'Head', [0, 0.05, 0.04]) : [T.SEAT.glm54[0], 1.4, T.SEAT.glm54[2] - 0.3], arm54 = r54 ? T.onBone(r54, 'RightArm', [-0.16, 0.03, 0]) : head54, fore54 = r54 ? T.onBone(r54, 'RightForeArm', [-0.1, 0.03, 0]) : head54;
  const gone = B.turn + 0.9, origin = [H[0] - 0.4 * o, 1.25 + 0.2 * o, H[2] - 0.14];
  E.blink = 0;
  { const g = K.gaze([{ t: -9, p: ovh, hp: () => mix3(scr, ovh(), 0.75) }, { t: h - 1.35, p: ovh, hp: lowH, head: 0.55, dur: 0.6, lag: 0.1 }, { t: S.start, p: head54, head: 0.92, dur: 0.2, lag: 0.02 },
      { t: S.hand[1] - 0.22, p: arm54, head: 0.6, dur: 0.22, lag: 0.04 }, { t: S.grip[1] + 0.02, p: head54, head: 0.9, dur: 0.3, lag: 0.05 },
      // (round 13, the owner: "her eyes should be like heartbroken". The bar finds it: its eyes go up to it ONCE, the head a little way with them, and come back to
      //  its friend, slowly, and STAY on it: it does not let go and it does not look at the black thing again until its back is turned)
      { t: S.seen, p: ovh, head: 0.4, dur: 0.2, lag: 0.03, eyeDur: 0.07 }, { t: S.dart[0], p: head54, head: 0.92, dur: 0.5, lag: 0.08, eyeDur: 0.12 },
      // v11 owner10 reach: its eyes go down to its own hand as it opens, and are back on its friend, and STAY on it while it goes back and when it sits
      { t: S.open[0] - 0.1, p: arm54, head: 0.5, dur: 0.3, lag: 0.05 }, { t: S.off[0] + 0.2, p: head54, head: 0.9, dur: 0.5, lag: 0.08 }], tb, origin); d.look = g.head; d.gaze = g.eye; E.blink = Math.max(E.blink, g.blink); }
  // wide at the blow. From the instant its hand is on its friend: HEARTBROKEN, and held to the scene's end: the eyes smaller, the outer ends of the lids down, the
  // light trembling and standing along the lower rim (eyeDistress), brimming a little (eyeBrim). Under the bar they go wide once, and come back.
  const heart = ramp(tb, S.grip[0] - 0.1, S.grip[1] + 0.35, ease.smooth), under = window_(tb, S.seen, S.dart[0], 0.12, 0.3), turned = ramp(tb, gone, gone + 0.8), shock = window_(tb, S.start, S.hand[1], 0.05, 0.35), hb = heart * (1 - 0.6 * under);
  E.open = 1.14 + 0.16 * shock + 0.12 * under - (G.hbo ?? 0.2) * hb - 0.04 * turned; E.squint = 0; E.lid = [(G.hbl0 ?? 0.16) * hb, -(G.hbl1 ?? 0.8) * hb];      // v11 owner10 reach: the outer ends of the lids further down (0.1, 0.5)
  E.still = Math.max(0.85, under); E.noBlink = tb < S.dart[0] || (tb > A.on[0] && tb < A.shut[1] + 0.4);
  E.blink = Math.max(E.blink, window_(tb, S.start + 0.01, S.start + 0.16, 0.03, 0.08), K.blinkAt(tb, S.dart[1] + 0.35), K.blinkAt(tb, S.off[0] + 0.3), K.blinkAt(tb, A.back[1] + 0.3), K.blinkAt(tb, B.sit + 1.2), K.blinkAt(tb, A.shut[1] + 0.6), K.blinkAt(tb, B.seated - 0.4), K.blinkAt(tb, A.let[1] + 0.1));
  E.brightness = 1 + 0.1 * shock + 0.1 * under; E.flicker = 0.14 * under; E.hush = 1;
  E.extra = { eyeShock: 0.4 + 0.35 * shock + 0.3 * under - 0.4 * hb, eyeDistress: 0.3 + (G.hbd ?? 0.7) * hb, eyeBrim: (G.hbb ?? 0.7) * hb };      // v11 owner10 reach: (0.6, 0.45)
  // (under the bar it draws its head in between its shoulders a little: it is afraid, and it does not let go)
  d.shrug = 12 * flinch + (G.ush ?? 8) * under; d.lift = null; d.standHunch += 0.04 * under; d.sway.y -= (G.usy ?? 0.008) * under * (1 - m) * ov;
  return d; }
/** The hand that holds, as a touch for actor.js: g = holdOn(...); away: metres the palm is off the limb along the way its surface faces; shut 0..1; s: the holder's size.
 *  home: where the hand comes from and goes back to, from its own shoulder (own space); rel: 0 = on the limb .. 1 = at home; neutral, loose: the attitude it
 *  takes as it comes away (a quaternion, and how far, 0..1). */
function holdHand(g, away, shut, grip, { w, home, rel, clav, G, off, slack = 0, neutral = null, loose = 0, shift = null, pole = null }) { const P = PALM, roll = (G.proll ?? P.roll) * RAD, th = cross(g.f, g.n), nb = nrm(add(mul(g.n, Math.cos(roll)), mul(th, -Math.sin(roll))));
  const q = T.handQuatW('L', g.f, nb); if (neutral && loose > 0) q.slerp(neutral, 0.8 * loose);
  return { w, target: add(add(g.p, mul(g.n, away + off)), shift || [0, 0, 0]), local: home, rel, point: [T.SURF.palm[0] + (G.ppx ?? P.px), T.SURF.palm[1] - (G.ppy ?? P.py), T.SURF.palm[2] + (G.ppz ?? P.pz)], quat: q, pole: pole || [0.75, -0.75, -0.35],
    fingers: fingersOf(mixHand(H_OPEN, H_SLACK, slack), grip, shut), clav: { fwd: clav, up: 5 }, twist: 0.9 }; }
/** A hand between `open` and `grip`: `shut` 0..1 for the whole hand, or { Thumb, Index, Middle, Ring, Pinky } for each finger by itself (a hand that lets go finger by finger). */
function fingersOf(open, grip, shut) { if (typeof shut === 'number') return mixHand(open, grip, shut); const out = {}; for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) out[f] = mixHand(open, grip, shut[f] ?? 0)[f]; return out; }

/** Kimi and DeepSeek: the blow goes through them. */
function two(d, c, tb) { const { F, K, sc, id } = c, B = T.TOUCH.blow, h = B.hit, kimi = id === 'kimi', Q = kimi ? B.k : B.ds, E = d.eye, r54 = T.rigOf(F, 'glm54'), S54 = T.SEAT.glm54;
  if (tb < Q.at - 0.5) { d.rest = 0; d.onKeys = 1; return d; }
  // (round 11: the jolt is larger and it is the body's own: three and five frames after the blow the shoulders are up round the head, the head is ducked between
  //  them, the hands are a hand's breadth off the keys and stay there; `fl` dies, `hung` holds)
  const fl = T.jolt(tb - Q.at, 0.5, 0.035), hung = ramp(tb, Q.at, Q.at + 0.1, ease.out) * (1 - ramp(tb, B.turn + 1.2, B.turn + 2.2)), head54 = r54 ? T.onBone(r54, 'Head', [0, 0.05, 0.04]) : [S54[0], 1.4, S54[2] - 0.3];
  const scr = sc.S.c, low = mix3(scr, sc.keys, 0.6), lowH = mix3(scr, sc.keys, 0.4), deep = mix3(scr, sc.keys, 0.85);
  // the hands: on the keys until then; they come off them and stop over them
  d.rest = ramp(tb, B.turn + 1.3, B.turn + 2.3); d.onKeys = 1 - ramp(tb, Q.at - 0.02, Q.at + 0.05); d.lift = { L: ((kimi ? 0.05 : 0.04) * hung + 0.035 * fl) * (1 - d.rest), R: ((kimi ? 0.058 : 0.045) * hung + 0.04 * fl) * (1 - d.rest) };
  // the head: jerked round to the end of the row, the eyes before it; and pulled back to its glass, and lower
  const g = K.gaze([{ t: -9, p: low, hp: lowH }, { t: Q.turn[0], p: head54, hp: head54, head: kimi ? 0.8 : 0.62, dur: 0.15, lag: 0.02, eyeDur: 0.05 }, { t: Q.turn[1], p: low, hp: deep, head: 1, dur: kimi ? 0.28 : 0.24, lag: 0.03, eyeDur: 0.06 },
    ...(kimi ? [{ t: B.s53.seen + 0.25, p: () => herHead(tb), head: 0.08, eyeDur: 0.07 }, { t: B.s53.seen + 0.75, p: low, head: 0, eyeDur: 0.07 }, { t: B.turn + 1.6, p: head54, hp: lowH, head: 0.3, dur: 0.4 }, { t: B.turn + 3.1, p: low, hp: lowH, dur: 0.5, blink: true }] : [])], tb, sc.eyeSeat);
  d.look = g.head; d.gaze = g.eye;
  const looked = window_(tb, Q.turn[0], Q.turn[1] + 0.1, 0.08, 0.2), cowed = ramp(tb, Q.turn[1], Q.turn[1] + 0.5) * (1 - ramp(tb, B.turn + 1.5, B.turn + 3));
  d.lean = (d.lean ?? 18) - 6 * fl - 3 * looked + 5 * cowed; d.hunch = (d.hunch ?? 0.64) + 0.08 * fl + 0.1 * cowed; d.twist = (kimi ? -14 : -10) * looked; d.shrug = (kimi ? 24 : 19) * fl + 7 * hung * (1 - cowed) + 5 * cowed;      // (round 11: the heads come further round than they did (0.62 and 0.36 of the way; twist 9 and 5): the set-up is theirs)
  d.headPush = { pitch: (kimi ? 11 : 9) * fl, neck: 0.55 };
  E.open = lerp(0.84, kimi ? 1.3 : 1.22, looked) - 0.08 * cowed; E.brightness = 1 + 0.25 * looked; E.squint = (kimi ? 0.08 : 0.12) * (1 - looked); E.lid = [0.12 * (1 - looked) + 0.1 * cowed, -0.25 * looked]; E.still = 0.8; E.noBlink = looked > 0.3;
  E.blink = Math.max(g.blink, window_(tb, Q.at - 0.01, Q.at + 0.1, 0.02, 0.06), K.blinkAt(tb, Q.turn[1] + 0.2)); E.extra = { eyeShock: (kimi ? 0.75 : 0.45) * looked, eyeDistress: 0.3 * cowed };
  return d; }

// ---- the rows round them -------------------------------------------------------------------------------------------------------------------------------------------
/** How far the sitter of a desk has lowered its head because of the blow, 0..1 (comingplan.js bowOf takes the greater of this and its own, in the scenes `blow` and
 *  `ask`). The rows the overseer walks past on its way in go down before it, as in the coming; at the blow every row within earshot goes down, the nearest first,
 *  no two at the same instant, and stays down until it has gone. d: { x, z, index } (layout.allDesks); name: the scene; tau: its seconds. */
export function reachBow(d, name, tau) { if (!T) return 0; const B = T.TOUCH.blow, tb = name === 'ask' ? REACH_LEN.blow / 24 + tau : tau, S = T.SEAT.glm54, r = T.ovRoot(Math.min(tb, B.turn)), hh = hash1(d.index * 41 + 9);
  const ahead = d.z + 0.55 - r.z + 1.0 * (hh - 0.5), near = 1 - sm((ahead - 2.6) / 3.4), dist = Math.hypot(d.x - S[0], d.z + 0.55 - S[2]);
  // (round 10: after the wait; B.wave seconds a metre, so that it is SEEN to go out from his desk; each ducks further than it stays)
  // (round 11: from the blow itself, not after the wait: a flinch is nobody's choice. 0.07 s a metre, so that from the far end of the row the heads behind are
  //  seen to go down one behind the other: x_blow_two)
  const xw = tb - B.hit - 0.02 - B.wave * dist - 0.05 * hash1(d.index * 67 + 3), hit = dist < 16 && xw > 0 ? sm(xw / 0.13) * (1 - 0.22 * sm((xw - 0.2) / 0.6)) : 0;
  return Math.max(near, hit) * (1 - ramp(tb, B.leave + 1.0 + 2 * hh, B.leave + 2.6 + 2 * hh)); }      // (they come up when the order has left the board)
HOLD_BOW.fn = reachBow;
