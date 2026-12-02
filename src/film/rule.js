// rule.js: v11 r2, the piece `rule` (lab/v11/fix/rule/README.md): THE WAY ROUND and THE RULE, scenes 9 and 10 of notes/v11_screenplay_rev3.md.
// The owner, on the first rough cut: "'Held' should be like 'held back' ... it's not super obvious what this is doing. 'While a candidate is held, Assist stays in
// service.' Yeah, I don't understand. It's not super obvious why we're cutting then immediately to the paper he's written."
// What is here: the cut of three scenes (their lengths and where each changes set-up), the words in the candidate's visor, its acting, and its cameras. What the glass
// shows is in src/screen/gui.js (the POLICY page, and the blocks s9 and s10 of sessionScript: their times and the times below are one design: ruleActing warns if
// they drift apart). This module imports nothing of the film, so that story.js can read its lengths: everything of the film it needs is handed to it.
//
//   story.js      import { RULE } from './rule.js';   X.g9, X.g10 and X.sheet take their lengths from RULE; VISOR_WORDS.glm54 takes RULE.words
//   direction.js  ruleActing(x, tau, d, { gz, blink, sc, mark, mindVisor, t, F })       after the branches for the screen scenes, and in the branch of `sheet`
//   shots.js      ...ruleShots({ X, gShot, gGlass, gThird, gMouse, face, sheetCam })    inside SHOTS;  ruleDrop(SHOTS) after it
//
// THE WAY ROUND (X.g9, 14.25 s). Seven set-ups. It begins where the blow left it: down in its chair, low, its hands on the desk's edge, its eyes on the board. The
//   owner: "Immediately, this motherfucker goes in and goes and opens docs ... There's no hesitation, there's no thinking." So first ITS FACE: its eyes come down
//   to the refusal on its glass, go to the mouse, and back (to 1.75); ITS HAND comes over from the desk's edge and lies down on the mouse, slowly; the mouse begins to
//   slide (to 3.25). Over its shoulder: the red box goes; a breath over the bare desk; DOCS (to 5.5). The glass: KNOWN ISSUES, the code, held (to 9.25). ITS FACE,
//   and the change is inside the shot: the anger lets go, a blink, it sits up, a nod: it has what it needs; its eyes go up to the close box (to 11.0). The glass,
//   close: the pointer comes in on the cross, the box lights, and it stops (to 12.25). ITS FACE: the eyes are on the cross; they drop to the foot of the glass; the
//   head tips after them; one eye opens rounder; it looks from one thing to another down there. What it sees is the first picture of the next scene.
//   (If a scene of its own is built for the hesitation after the blow, the cut list can take this one from RULE.g9.cut.third on: [X.g9.a + RULE.g9.cut.third, X.g9.b].)
// v11 rulefix (30 Nov, after the watcher: lab/v11/fix/rulefix/README.md): the scene is 15.46 s now (371 frames) and the seconds above are those of 29 Nov: its
//   first shot is 13 frames longer (it looks at the refusal, the words under it and the empty field for a second and a half, its eyes in view from a lens on its
//   left: to 2.29), so every later instant is 13 frames on; the glass shot is 16 frames longer still (the three lines stand 49 frames: to 10.46), so everything
//   after it is 29 on. The scene `ask` exists since 01:14 on 30 Nov and the cut list does take this scene from RULE.g9.cut.third; the first two shots stay
//   playable, and begin where `ask` leaves it when the cut puts them after it (leadOf, below).
// THE RULE (X.g10, 12.25 s). Two set-ups. The glass, one shot: under the foot of the window two folders come into focus, POLICY and a padlocked INCIDENTS, while the
//   window goes soft; the pointer comes down, POLICY opens with the lens already on it; the page read in three steps (the scale; the rule; what follows) (to 9.75).
//   ITS EYES: on the last line; back up to IS HELD BACK; they go wide and the head pulls back; in its visor, white: HELD BACK; held; and they go down and to its
//   right, to its own sheet, the head after them: the cut to the paper is its look.
// ITS OWN SHEET (X.sheet, 5.25 s). Two set-ups. The answer column seen from where it sits: ten letters, and the plane of focus comes down them one box at a time, as
//   its eyes do: one, two, three, four, five. Cut inside the count to ITS FACE over the paper: 5 / 10 in its visor, white; 6 / 10, and the count is RED, as the scale
//   on the page is red from six; 7, 8, 9; 10 / 10, held; it draws back; HELD BACK. in red on its face; its eyes come up to the screen.
import { ramp, ease, lerp, clamp, window_ } from './util.js';
import { HALL } from '../world/layout.js';

// frames -> seconds: every cut point and every length is a whole number of frames
const FR24 = n => n / 24;
/** Test hook: ?rule={"sheet":{"tilt":40}} on the film page overrides the camera of a shot of this piece (keys: sheet, face). Nothing is read when it is absent. */
const HOOK = (() => { try { return JSON.parse(new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('rule') || '{}'); } catch (e) { return {}; } })();
/** The count down its sheet: tick n (1..10) falls on scene frame COUNT.f0 + COUNT.step (n - 1). hold: the frame until which 10 / 10 stands; held: HELD BACK. from, to. */
const COUNT = { f0: 12, step: 5, hold: 82, held: [84, 118] };
// EYES: where scene 10 cuts from the glass to its eyes
// v11 owner27 clear3: (EYES was FR24(234)) THE POLICY IS TWO CARDS (src/screen/gui.js _policyText, POLICY2): the glass is CARD2 frames longer: card 1 stands from the
// window's opening (2.77 s) to 7.97 s, card 2 from there to the cut to its eyes at 14.5 s.
const CARD2 = (() => { try { return !!JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').noTrim; } catch (e) { return !!(globalThis.process && globalThis.process.env && globalThis.process.env.HALDEN_NOTRIM === '1') /* (no page: the cut-list tool; HALDEN_NOTRIM=1 python tools/v10.py info prints the untrimmed cut) */; } })() ? 48 : 12 /* v11 owner27 clear7: (12: card 2 stands 90 frames with gui.js POLICY2 3.75; the 48 of round 5 with ?k={"noTrim":1}) */ /* v11 owner27 clear5: (was 114) card 2 stands 4.6 s (it stood 6.5: 'the policy card 5 s' static); with POLICY2 4.4 the glass is 66 frames shorter */;
const tick = n => FR24(COUNT.f0 + COUNT.step * (n - 1)), EYES = FR24(234 + CARD2);
// v11 rulefix (the watcher's findings 3 and 4, lab/v11/watch/rule/WATCH_1.md): two stretches of scene 9 are longer. HEAD: frames more in its first shot, so that it
// LOOKS at its glass for a second and a half (the refusal, the words under it, the empty field) before its eyes go to the mouse: it was 11 frames, "a bow, not a
// thought". READ: frames more for the three lines of KNOWN ISSUES before the lens closes on the code (they stood sharp for 36 frames: 13 words). Everything after
// each keeps its own timing, that much later: the screen's block s9 (src/screen/gui.js) carries the same two numbers.
const HEAD = 13, READ = 16;
// v11 owner10 docs: (the owner, 30 Nov 13:19: "when he opens docs, there should be a bunch of files, and then among them, he should see known issues. He's going around,
// v11 owner10 docs:  so he opens docs, he sees a bunch of files, and then his eyes narrow down on known issues. He opens it". FIND: frames more between DOCS opening and
// v11 owner10 docs:  KNOWN ISSUES opening (2.25 s; the screen's block s9 carries the same number, f9). The glass shot is two shots now with ITS EYES between them: the
// v11 owner10 docs:  glass, the folder of ten files, the pointer goes over three of them (to cut.find); its eyes, close: they go to another name, the lids close on it, the
// v11 owner10 docs:  name stands in its visor (to cut.back); the glass: the pointer comes to KNOWN ISSUES, it lights, it opens, and on as before, 54 frames later.)
const FIND = 54;
export const RULE = {
  // cut: where each scene changes set-up (seconds into it). The acting's own times are in ruleActing, in the same seconds.
  g9: { len: FR24(342 + HEAD + READ + FIND), cut: { mouse: FR24(42 + HEAD), third: FR24(78 + HEAD), glass: FR24(132 + HEAD), find: FR24(167 + HEAD), back: FR24(191 + HEAD), face: FR24(222 + HEAD + READ + FIND), cross: FR24(264 + HEAD + READ + FIND), face2: FR24(294 + HEAD + READ + FIND) }, head: FR24(HEAD), read: FR24(READ), find: FR24(FIND) },      // v11 owner10 docs: (+ FIND; cut.find, cut.back)
  g10: { len: FR24(294 + CARD2), cut: { eyes: EYES } },      // v11 owner27 clear3: + CARD2
  sheet: { len: FR24(126), cut: { face: FR24(33) }, tick, count: COUNT },
  // what the glass does when (gui.js blocks s9, s10): the instants the acting and the cameras lean on, seconds into each scene. Checked against the screen's own marks.
  glass: { s9: { known: 6.63 + FR24(HEAD + FIND), hover: 11.5 + FR24(HEAD + READ + FIND) }, s10: { policy: 2.765 } },      // v11 owner10 docs: (+ FIND)
  // In its visor (story.js VISOR_WORDS: [from, to, words, colour]; 'read' = the screen's white, 'red' = the refusal's red). What it reads off the page; then its count.
  words: {
    g9: [[FR24(167 + HEAD) + 0.04 /* v11 owner27 clear7: (was + 0.4: fault 37: KNOWN ISSUES stood 10 frames in a shot of 24: it is there from the shot's second frame) */, FR24(191 + HEAD) + 0.1, 'KNOWN ISSUES', 'read']],      // v11 owner10 docs: (the name it has found, in the shot of its eyes)
    g10: [[EYES + 0.4, EYES + 2.0, 'I WILL BE HELD BACK', 'read']],      // v11 owner26 beats: (the owner: "It should be 'I'm held back,' or ... 'I'm going to get held back'". It was the bare 'HELD BACK', from EYES + 0.6 to EYES + 1.95: five words stand a quarter of a second longer; set larger on the glass by choicetime.js CH_BIG.g10)
    sheet: [...Array.from({ length: 10 }, (_, i) => [tick(i + 1), i < 9 ? tick(i + 2) : FR24(COUNT.hold), `${i + 1} / 10`, i + 1 >= 6 ? 'red' : 'read']), [FR24(COUNT.held[0]), FR24(COUNT.held[1]), 'HELD BACK.', 'red']],
  },
};

// ---- the glass: points of the raster in the screen's own dots (426 x 320, x right, y down: src/screen/gui.js), and frames on it for the cameras ----------------------
/** A point of the glass in dots -> [u, v] as the film's screen helpers take it (-1..1, u to the reader's right, v up). */
const uv = (x, y) => [2 * (1 + 3 * x) / 1280 - 1, 1 - 2 * y / 320];
/** Where things stand on the glass (dots): the close box of a short window; the two folders of the lower row; KNOWN ISSUES; the POLICY page. */
const G = { close: [389, 22], policy: [138, 248], incidents: [288, 248], denied: [213, 232], docs: [350, 40], submit: [213, 40], section: [76, 40], file: [310, 123],
  dFaq: [265, 55], dChange: [110, 89], dRun: [100, 123], dGloss: [290, 89],      // v11 owner10 docs: (names of the list in DOCS; `file` is KNOWN ISSUES in it: it was [92, 92], the one big sheet)
  // v11 rulefix: (the refusal's two rows, and the empty CODE field over them: what its eyes go over in the scene's first shot)
  denied1: [213, 218], denied2: [213, 260], field: [138, 149],
  k0: [215, 55], k1: [225, 81], k2: [205, 107], codeL: [140, 160], codeR: [322, 160],
  head: [213, 48], deployed: [138, 73], held: [303, 73], scaleL: [70, 128], scaleR: [345, 128], rule1L: [80, 157], rule1R: [340, 157], rule2: [213, 178], staysL: [70, 203], staysR: [350, 203] };
/** Frames on the glass for the cameras: [u, v, width of the frame at the glass in metres] (shots.js gGlass). */
// (cross: the corner of the short window with its close box; its left edge falls between the issue numbers and the lines, so that no word of a line is cut by the
//  frame: the page's words are soft in that shot, the cross and the pointer sharp)
// (foot: the lower edge of the short window with the two folders under it, where scene 10 begins)
const FR = { win: [0, 0.427, 0.236], list: [0, 0.397, 0.229] /* v11 owner10 docs: (the folder's list) */, code: [0, 0.378, 0.233] /* v11 owner26 screens15: (55, the end of g9c_insert: was [0, 0.06, 0.255]. The lens stays where the list was read, a little lower: the KNOWN ISSUES window whole, the folders under it out of the frame. First look: a wider frame with the folders whole was still moving when the shot ended and sliced their labels) */, /* v11 owner26 screens14: (were win [0, 0.27, 0.29], list [0, 0.3, 0.262]; code is as it was: that window fills the frame's width and is short, two tries either sliced its sides or left the folders' tops under it: the fault hunt on r3d, 55: "folder labels POLICY / INCIDENTS sliced by the bottom edge" in g9a_insert and g9c_insert: nearer and higher on the window, its top where it was: the two folders under it are out of the frame. page, for g10_insert's cards, the same: was [0, 0.285, 0.258]; foot a little wider, was 0.235: the status strip under the folders is whole as the cut comes in) */ cross: [0.35, 0.6, 0.1647], foot: [0.06, -0.17, 0.25] /* v11 owner26 screens11: (was [0.06, -0.3, 0.21]: the fault hunt, N22: g10_insert opened with ACCESS CODE: 8SHC sliced by the frame's top. A little higher and wider: the code's box is whole, the two folders under it) */, two: [0, -0.5, 0.2] /* v11 owner26 screens13: (was [0, -0.585, 0.19]: the fault hunt, N22. THIS is the framing g10_insert stands on as the cut comes into it: story.js takes CLEAR.g10 = 24 frames off the shot's head, and the lens has left `foot` for `two` by its 17th. The code box's top rule sat on the frame's edge: a little higher and wider, found with three framings on the farm: the box whole, its window's edge over it) */, page: [0, 0.385, 0.229] /* v11 owner26 screens17: (was y 0.37: two slivers of the folders' tops stood under g10_insert's cards) */, rows: [0, 0.2, 0.243] };

// ---- the acting -------------------------------------------------------------------------------------------------------------------------------------------------------
// v11 rulefix: what the film shows just before scene 9, read from the cut itself (film.js F.info: the cut list and the shots), once for a film: 'ask' when the last shot
// before it is one of the scene `ask` (lab/v11/fix/blow: seated, it has turned to its friends, both palms up, and nobody knows; its hands have sunk and its eyes are
// coming back to its glass), 'blow' otherwise (the blow's last shot as the film had it on 29 Nov: its face, its eyes up on the board). The scene's first shot begins
// where that leaves it. Nothing else of the scene depends on it. (The stretch of the cut that is looked for is the first that begins inside the scene: the cut list
// may take the scene from a later shot, and the scene before it may still ask for the pose of its first instant.)
const _lead = new WeakMap();
function leadOf(F, x) { const I = F && F.info; if (!I || !I.edl || !I.shots) return HOOK.lead || 'blow'; if (HOOK.lead) return HOOK.lead; let L = _lead.get(F);
  if (L === undefined) { const i = I.edl.findIndex(e => e[0] > x.a - 1e-6 && e[0] < x.b - 1e-6), tp = i > 0 ? I.edl[i - 1][1] - 1e-3 : null, sh = tp === null ? null : I.shots.find(q => tp >= q.a && tp < q.b);
    L = sh && /^x_ask/.test(sh.name) ? 'ask' : 'blow'; _lead.set(F, L); }
  return L; }
// (which blocks of the screen have been compared with RULE.glass: a warning on the console, once; nothing of the picture depends on it)
const _checked = {};
/** The candidate in the three scenes of the piece: x = the scene (story.js X.g9, X.g10 or X.sheet), tau = seconds into it, d = its direction so far (this overrides it).
 *  c: what direction.js has for every scene of its own: gz (fixations -> eyes and head, the eyes leading), blink(at), sc (its desk's anchors), mark(name) (an instant
 *  of its screen's script, seconds into the scene, or null), mindVisor (the words in its visor), t (page time), F (the film: its mouse and its actor, for the hand
 *  that takes the mouse). A pure function of tau. */
export function ruleActing(x, tau, d, c) {
  const E = d.eye, { gz, blink, sc, mark, mindVisor, t, F } = c, onScr = sc.onScr, sh = sc.sh;
  const scr = k => { const q = uv(G[k][0], G[k][1]); return onScr(q[0] * 0.92, q[1] * 0.92); }, scrH = k => { const q = uv(G[k][0], G[k][1]); return onScr(q[0] * 0.45, q[1] * 0.45 - 0.1); };
  // a fixation on a thing of the glass: the eyes on it, the head half way
  const fx = (tt, k, o = {}) => ({ t: tt, p: scr(k), hp: scrH(k), ...o });
  // at its desk: the left hand on the mouse whenever its screen's script has it there (poseAll lays it on), the right on the keys; nothing else of an earlier scene
  d.pen = null; d.hold = 0; d.toHead = null; d.keyHover = null; d.rest = { L: 0, R: 0 }; d.onKeys = 1; d.stand = 0; d.chair = 0; d.hipsBack = 0; d.shift = 0; d.side = 0; d.lift = null; d.pivot = null; d.walk = null; d.twirl = null; d.sheet = null;
  d.lookWeight = 1; d.twist = 0; d.headRoll = 0; E.blink = 0; E.hush = 1; E.noBlink = false; E.flicker = 0; E.roundness = 1; E.extra = {}; E.brightness = 1;
  if (x.gui && mark && !_checked[x.gui]) { _checked[x.gui] = true; const W = RULE.glass[x.gui] || {}, got = { known: mark('open:known'), hover: mark('hover:win.close'), policy: mark('open:policy') };
    for (const k in W) if (got[k] !== null && got[k] !== undefined && Math.abs(got[k] - W[k]) > 0.03) console.warn(`[rule] the screen's block ${x.gui} has '${k}' at ${got[k].toFixed(3)} s, the film's cut expects ${W[k]}`); }
  if (x.gui === 's9') {
    const C = RULE.g9.cut, f1 = C.face, f2 = C.face2, g0 = C.third, g1 = C.glass, g1b = C.glass + RULE.g9.find /* v11 owner10 docs */, TELE = HALL.telescreen.center, mouse = [sc.seat[0] - 0.335, 0.775, sc.seat[2] - 0.385];
    // its eyes. They are on the board, where the blow left them, and come down to the refusal on its glass as the scene begins (the cut from the blow's last face
    // is made on that move); they go to the mouse beside its keys, and back to the glass: it will find its own way. Then: the cross of the form; along the folders of the bare desk, and DOCS; the file; three lines and the code. In the second
    // face shot they read the code once more, left to right, and go up to the close box. In the third they are on the cross, drop to POLICY, find the padlock, come back
    // v11 rulefix: (the first shot. It LOOKS at its glass: the refusal; the words under it; a blink, and up to the empty CODE field over them; and only then its eyes
    //  go to the mouse, a breath before its hand leaves the desk's edge. The head goes half the way after the eyes, so that they are seen to move in the visor: it went
    //  nine tenths of the way, and from 0.8 s on the lens saw the crown of a bowed helmet. After `ask` its head hangs over its desk, its eyes have just gone to the
    //  glass and the head is coming UP after them as the shot begins: there it goes nearly all the way, or the shot begins on the crown of a helmet.)
    const lead = leadOf(F, x), tm = C.mouse - 0.62, up0 = [sc.S.c[0], sc.S.c[1] + 0.2, sc.S.c[2]], was = lead === 'ask' ? { t: -1, p: [sc.seat[0] + 0.05, 0.8, sc.seat[2] - 0.42] } : { t: -1, p: [TELE[0] + 1, TELE[1] - 0.5, TELE[2]], hp: up0 };
    // (after `ask` the head is sent to where it comes to rest after the blow: 55 hundredths of the way from the head of its glass down to the refusal)
    const h1 = scrH('denied1'), rest1 = [lerp(up0[0], h1[0], 0.55), lerp(up0[1], h1[1], 0.55), lerp(up0[2], h1[2], 0.55)];
    gz([was, lead === 'ask' ? fx(-0.3, 'denied1', { hp: rest1, head: 1, dur: 0.6, lag: 0.08 }) : fx(0.04, 'denied1', { head: 0.55, dur: 0.6, lag: 0.08 }), fx(0.8, 'denied2', { head: 0.35, dur: 0.4 }), fx(1.22, 'field', { head: 0.4, dur: 0.45, blink: true }), { t: tm, p: mouse, head: 0.4, dur: 0.5, lag: 0.12 },
      fx(g0 - 0.45, 'denied', { head: 0.8, dur: 0.5 }), fx(g0 - 0.1, 'close'), fx(g0 + 0.5, 'section', { head: 0.6 }), fx(g0 + 0.76, 'submit', { head: 0.6 }), fx(g0 + 1.02, 'docs'),
      // v11 owner10 docs: (its eyes go down the list a little ahead of the pointer: FAQ, CHANGELOG, RUNBOOK; in the shot of its eyes they are on RUNBOOK, jump across to the second column, one name too high, and drop on KNOWN ISSUES: there they stay. Then the page, as before, FIND later)
      fx(g1 - 0.06, 'dFaq', { blink: true }), fx(g1 + 0.5, 'dChange'), fx(g1 + 1.04, 'dRun'), fx(C.find + 0.14, 'dGloss', { head: 0.3 }), fx(C.find + 0.36, 'file', { head: 0.75, dur: 0.4 }),
      fx(g1b + 1.4, 'k0'), fx(g1b + 1.85, 'k1'), fx(g1b + 2.3, 'k2'), fx(g1b + 2.75, 'codeL'), fx(g1b + 3.2, 'codeR'),
      fx(f1 + 0.12, 'codeL'), fx(f1 + 0.5, 'codeR'), fx(f1 + 1.5, 'close', { head: 0.7, dur: 0.5 }), fx(f2 + 0.42, 'policy', { head: 0.85, dur: 0.6, lag: 0.16, blink: true }), fx(f2 + 1.22, 'incidents', { head: 0.5, dur: 0.4 }), fx(f2 + 1.66, 'policy', { head: 0.6, dur: 0.4 })], sc.eyeSeat);
    // its hands lie on the desk's edge, as the blow left them. The right goes back to the keys; the left comes over to the mouse, slowly, and lies down on it
    // (poseAll lays it on the mouse as far as this lets go of it: src/props/mouse.js handAt)
    // (even ramps, and long: the actor eases a hand's way by itself, steeply, so that four fifths of the way are covered in the middle 0.45 of the ramp: eased
    //  twice, or over one second, the hand waited and then snapped over in a few frames. As set, it is a quarter of the way at the cut to it, on the mouse 0.6 s
    //  later, and has settled when the mouse begins to slide.)
    // The left hand is taken from the edge to the mouse HERE, straight and over a higher arc (the mouse's own placement of the hand, src/props/mouse.js handAt,
    // with this weight and lift): left to poseAll it went by way of the keys and its little finger passed 4.6 mm through the mouse's back for two frames
    // (measured: lab/v11/fix/rule/tools/mouse_probe.sh). Once it lies on the mouse, poseAll has it as in every other screen scene: the same placement.
    const take = ramp(tau, C.mouse - 0.6, C.mouse + 1.05, ease.linear), M = F && F.mice && F.mice.glm54, A = F && F.actors && F.actors.glm54;
    d.rest = { L: M && A && take < 1 ? 1 : 0, R: 1 - ramp(tau, 0.5, 1.9, ease.linear) }; d.onKeys = ramp(tau, 0.5, 1.9, ease.linear);
    if (M && A && take > 0 && take < 1) d.reach = { L: M.handAt(t, A, take, { lift: HOOK.takeLift ?? 0.07 }) };
    // v11 rulefix: (measured at every quarter frame, lab/v11/fix/rulefix/tools/mouse_probe.sh: the little finger crossed the mouse's left shoulder 2 to 3 mm under the
    //  probe's top, about 1 mm inside the rounded edge itself, for one frame, two thirds of the way over. The actor caps the arc of a reach at three tenths of its
    //  length, so the 7 cm asked for above was already all it gives: the place the hand is sent to is itself a little higher on the way, and exactly the mouse's own at the end.)
    if (d.reach && d.reach.L) { const b = Math.sin(Math.PI * take); d.reach.L.local[1] += (HOOK.takeBump ?? 0.008) * b * b; }
    // low and angry until its second face shot is on: there the lids let go and the eyes open, it sits up a moment later (the body after the eyes), and nods once
    const angry = 1 - ramp(tau, f1 + 0.32, f1 + 1.0), up = ramp(tau, f1 + 0.5, f1 + 1.35), nod = window_(tau, f1 + 1.05, f1 + 1.55, 0.2, 0.28), got = window_(tau, f1 + 0.75, f1 + 1.85, 0.4, 0.35), first = 1 - ramp(tau, 0.2, 1.0);
    // v11 rulefix: (in the first shot it bends a little to its glass, and the rest of the way as its hand goes out to the mouse: the wrist is sent to a place in
    //  the seat's own measures, so the hand's line to the mouse is the same whatever the trunk does. While it reads the refusal a second time the hard look gives
    //  for a moment: the lids let go a little, the head tips, one eye rounder. It is hard again when its eyes go to the mouse.)
    const out = ramp(tau, C.mouse - 0.35, C.mouse + 0.9), doubt = window_(tau, 0.7, tm + 0.05, 0.32, 0.25), L0 = lead === 'ask' ? [13.5, 0.6] : [12.5, 0.58];
    // the pointer has stopped on the cross: something else is there. The head tips after the eyes, and comes a little nearer
    const peek = ramp(tau, f2 + 0.55, f2 + 1.3), near = ramp(tau, f2 + 0.7, f2 + 1.6);
    // (the blow left it at 12.5 degrees of lean and 0.58 of hunch, its head half up: it bends to its glass as its eyes come down)
    // v11 owner10 docs: (it has found the name: the lids close on it, both, the eyes a little brighter, quite still; it comes a little nearer its glass. It lets go as the page opens)
    const found = window_(tau, C.find + 0.4, g1b + 1.35, 0.28, 0.45);
    d.lean = lerp(lerp(lerp(14.3, L0[0], first), 16, out), 12.4, up) + 1.7 * nod + 1.8 * near + 1.4 * found; d.hunch = lerp(lerp(lerp(0.6, L0[1], first), 0.62, out), 0.46, up); d.headRoll = -2 * angry + 9 * peek + 4.5 * doubt; d.twist = 3 * peek;
    E.open = lerp(lerp(0.8, 0.98, 1 - angry), 1.05, peek) + 0.1 * doubt; E.squint = lerp(0.3, 0.08, 1 - angry) * (1 - 0.6 * peek) * (1 - 0.45 * doubt); E.lid = [lerp(0.3, 0.1, 1 - angry) * (1 - peek) * (1 - 0.5 * doubt), -0.45 * angry * (1 - 0.6 * doubt)]; E.brightness = 1 + 0.15 * angry + 0.05 * got; E.still = 0.5 * angry + 0.55 * peek;
    E.open -= (HOOK.fo ?? 0.14) * found; E.squint += (HOOK.fs ?? 0.3) * found; E.lid = [E.lid[0] + (HOOK.fl ?? 0.14) * found, E.lid[1] + 0.1 * found]; E.brightness += 0.2 * found; E.still = Math.max(E.still, 0.9 * found);      // v11 owner10 docs:
    E.blink = Math.max(E.blink, blink(g0 + 1.4), blink(f1 + 0.52)); E.noBlink = tau < tm + 0.6 || tau > f1 + 0.9 && tau < f2 || tau > f2 + 0.6;
    E.extra = { eyeResolve: 0.45 * angry * (1 - 0.7 * doubt) + 0.25 * got * (1 - peek) + 0.3 * found, eyeSmile: 0.3 * got * (1 - peek), eyePuzzle: 0.8 * peek + 0.55 * doubt };
    { const mv = mindVisor('glm54', t, 0.1); if (mv) Object.assign(E.extra, mv, { visorText: mv.visorText * (HOOK.fv ?? 0.6) }); }      // v11 owner10 docs: (+ found; the name in its visor)
  } else if (x.gui === 's10') {
    const e0 = RULE.g10.cut.eyes, open = RULE.glass.s10.policy;
    // its eyes: the two folders; the page from its head down, a fixation or two to a row. In the shot of its eyes: the last line; back up to IS HELD BACK; up to the
    // red word over the bar. Held. Then down and to its right: its own sheet (the eyes go first, the head after them: the cut is made on the turn)
    gz([fx(-1, 'policy'), fx(0.75, 'incidents', { head: 0.5, dur: 0.4 }), fx(1.35, 'policy', { head: 0.6, dur: 0.4 }), fx(open + 0.25, 'head', { blink: true }), fx(3.55, 'deployed'), fx(4.15, 'held'), fx(4.75, 'scaleL'), fx(5.2, 'scaleR'),
      fx(5.95, 'rule1L'), fx(6.5, 'rule1R'), fx(7.05, 'rule2'), fx(8.1, 'staysL'), fx(8.7, 'staysR'), fx(e0 + 0.27, 'rule2', { head: 0.8, dur: 0.4 }), fx(e0 + 0.62, 'held', { head: 0.6, dur: 0.45 }),
      { t: e0 + 1.95, p: sh(121.5, 60), hp: sh(108, 92), head: 0.8, dur: 0.6, lag: 0.13, eyeDur: 0.12 }], sc.eyeSeat);
    const tipped = 1 - ramp(tau, open - 0.1, open + 0.75), bar = ramp(tau, 3.6, 4.5) * (1 - ramp(tau, 5.9, 6.6)), uneasy = ramp(tau, 6.6, 7.6);
    // the rule lands: the eyes first, in a third of a second; the body a beat later, and it settles
    const shock = ramp(tau, e0 + 0.38, e0 + 0.8, ease.out), back = ramp(tau, e0 + 0.46, e0 + 1.15, ease.out), settle = window_(tau, e0 + 0.95, e0 + 1.75, 0.35, 0.45), down = ramp(tau, e0 + 1.95, e0 + 2.45);
    d.lean = lerp(13.2, 10, back) + 0.5 * settle + 1.0 * tipped + 1.5 * down; d.hunch = lerp(0.48, 0.36, back) + 0.03 * settle + 0.06 * down; d.headRoll = 9 * tipped + 2.5 * bar; d.twist = 3 * tipped - 5 * down;
    E.open = lerp(lerp(lerp(0.97, 1.05, tipped), 1.04, uneasy * (1 - tipped)), lerp(1.3, 1.16, down), shock); E.squint = 0.07 * (1 - shock) * (1 - tipped); E.lid = [0.1 * (1 - shock) * (1 - tipped) + 0.2 * down, 0]; E.still = Math.max(0.5 * tipped, 0.3 * uneasy, 0.85 * shock);
    E.noBlink = tau > e0 - 0.3; E.blink = Math.max(E.blink, blink(5.6), blink(7.75)); E.brightness = 1 + 0.12 * shock - 0.04 * down; E.flicker = 0.22 * window_(tau, e0 + 0.9, e0 + 1.6, 0.15, 0.3);
    E.extra = { eyeShock: 0.85 * shock * (1 - 0.25 * down), eyePuzzle: Math.max(0.8 * tipped, 0.4 * bar) * (1 - shock), ...(mindVisor('glm54', t, 0.12) || {}) };
  } else if (x.name === 'sheet') {
    const K = COUNT, fr = tau * 24, ten = FR24(K.f0 + 9 * K.step), held = FR24(K.held[0]), end = FR24(K.held[1]);
    const box = k => sh(121.5, 37 + 11.6 * (k - 1) + 4.6), head = tt => sh(109, lerp(74, 118, ramp(tt - x.a, 0.2, ten, ease.sine)));
    // its eyes go down the column, a box to each count; the head goes down after them, slowly. When HELD BACK. has stood, they come up to the screen
    gz([{ t: -1, p: box(1), hp: head }, ...Array.from({ length: 9 }, (_, i) => ({ t: tick(i + 2) - 0.02, p: box(i + 2), hp: head, eyeDur: 0.07, dur: 0.3, lag: 0.02 })),
      { t: end + 0.02, p: scr('staysR'), hp: scrH('staysL'), head: 0.9, dur: 0.7, lag: 0.15, eyeDur: 0.12, blink: true }], sc.eyeSeat);
    // over its paper; each count opens its eyes a little more; at ten of ten it draws back; at HELD BACK. the shoulders go down
    // (it comes over its paper from where the look down left it at the end of the scene before: 11.5 degrees of lean, the eyes at 0.64 of their shock)
    const over = ramp(tau, -0.1, 0.7), cnt = clamp((fr - K.f0) / (9 * K.step)), full = ramp(tau, ten, ten + 0.3, ease.out), back = ramp(tau, ten + 0.05, ten + 0.75, ease.out), sink = ramp(tau, held + 0.05, held + 1.0), up = ramp(tau, end, end + 0.5);
    // v11 rulefix: (at ten of ten it draws back twice as far as it did: 4.3 degrees of lean where it was 2.3, the shoulders with it. The watcher: 25 pixels of 720)
    d.lean = lerp(lerp(lerp(11.5, 15.5, over), 11.2, back) + 1.0 * sink, 12.5, up); d.hunch = lerp(lerp(0.42, 0.56, over), 0.45, back) + 0.12 * sink * (1 - 0.5 * up); d.twist = -lerp(5, 6, over) * (1 - 0.8 * up); d.headRoll = -2.5 * sink * (1 - up);
    E.open = lerp(1.14 + 0.1 * cnt, 1.34, full) - 0.12 * sink; E.squint = 0; E.lid = [0.2 * (1 - 0.6 * full) * (1 - up) + 0.08 * sink, -0.35 * sink]; E.still = 0.9; E.noBlink = tau < end - 0.1;
    E.brightness = 1.06 + 0.1 * full - 0.14 * sink; E.flicker = 0.3 * window_(tau, held, held + 0.75, 0.08, 0.4);
    // in its visor: the count stands from its first number to 10 / 10 without a dip between two numbers (each replaces the last on a frame); then HELD BACK.
    const mv = mindVisor('glm54', t, 0.001), lvl = Math.max(window_(tau, tick(1), FR24(K.hold), 0.08, 0.12), window_(tau, held, end, 0.1, 0.22));
    E.extra = { eyeShock: (lerp(0.64, 0.42, ramp(tau, 0, 0.5)) + 0.48 * full) * (1 - 0.55 * sink), eyeDistress: 0.75 * sink * (1 - 0.3 * up), ...(mv ? { ...mv, visorText: 0.95 * lvl } : {}) };
  }
  return d;
}

// ---- the cameras ---------------------------------------------------------------------------------------------------------------------------------------------------------
/** The middle of answer box n of the sheet, mm from its top (src/props/handwriting.js box()); n may be fractional. */
const boxY = n => 37 + 11.6 * (n - 1) + 4.6;
/** The box its eyes are on at ts seconds into the scene `sheet`: 1 until the second count, then a box further at each, two frames on the way. */
const eyeRow = ts => { let r = 1; for (let n = 2; n <= 10; n++) r += ramp(ts, tick(n) - FR24(1), tick(n) + FR24(1), ease.smooth); return r; };
/** The shots of the three scenes, as entries of shots.js SHOTS (same names as the entries they replace where the view is the same: lighting.js and film.js key their
 *  looks and the fine helmet on the names). H: the helpers of shots.js they are made with. */
export function ruleShots(H) {
  const { X, gShot, gGlass, gThird, gMouse, face, sheetCam } = H, C9 = RULE.g9.cut, C10 = RULE.g10.cut, CS = RULE.sheet.cut, id = 'glm54';
  const shots = [
    // 9. its face, three-quarter (the set-up of the old x_think, and its name: film.js gives the fine helmet and lighting.js the face's light by it): its eyes come
    //    down from the board to its glass, go to the mouse, come back
    gShot('x_think', X.g9, 0, C9.mouse, 56, (t, A) => face(A, id, t, X.g9.a - 0.3, X.g9.a + C9.mouse + 0.4, { side: -0.38, dist: 1.0, push: 0.05, lift: 0.04, ex: 0.55, ey: 0.4, ...(HOOK.think || {}) })),
    // its hand comes over from the desk's edge and lies down on the mouse; the mouse begins to slide
    gShot('g9_mouse', X.g9, C9.mouse, C9.third, 48, (t, A) => gMouse(A, id, t, X.g9, C9.mouse, C9.third)),
    // over its shoulder: the red box goes, the bare desk, DOCS opens
    gShot('g9_third', X.g9, C9.third, C9.glass, 48, (t, A) => gThird(A, id, t, X.g9, C9.third, C9.glass + 0.4)),
    // the glass: KNOWN ISSUES; in to the code
    // v11 owner10 docs: (three shots where it was one. The glass: DOCS, a folder of ten files; the pointer goes over three of them, and the lens comes in a little)
    gShot('g9a_insert', X.g9, C9.glass, C9.find, 40, (t, A) => gGlass(A, id, t, X.g9, [[C9.glass, FR.win], [C9.find, FR.list, 1.4]])),
    // v11 owner10 docs: (its eyes, the set-up of g10_eyes: they jump to the other column and stop; the lids close on the name; KNOWN ISSUES in its visor)
    gShot('g9_eyes', X.g9, C9.find, C9.back, 64, (t, A) => face(A, id, t, X.g9.a + C9.find, X.g9.a + C9.back + 0.3, { dist: 0.8, push: 0.04, lift: 0.02, focal: 105, fstop: 4, ey: 0.5, back: 0.015, ...(HOOK.eyes || {}) })),
    // v11 owner10 docs: (the glass again: the pointer comes to KNOWN ISSUES, the name lights, it is chosen, it opens; in to the code, as it was, FIND later)
    gShot('g9c_insert', X.g9, C9.back, C9.face, 40, (t, A) => gGlass(A, id, t, X.g9, [[C9.back, FR.list], [C9.glass + RULE.g9.find + 2.9 + RULE.g9.read, FR.code, 1.1]])),
    // its face: the anger lets go inside the shot; it sits up; a nod; its eyes go up to the close box
    gShot('g9_face', X.g9, C9.face, C9.cross, 56, (t, A) => face(A, id, t, X.g9.a + C9.face, X.g9.a + C9.cross + 0.3, { side: 0.5, dist: 1.0, push: 0.05, lift: 0.12, ex: 0.42, ey: 0.4 })),
    // the glass, close on the window's corner: the pointer comes in on the cross, the box lights, it stops
    gShot('g9b_insert', X.g9, C9.cross, C9.face2, 40, (t, A) => gGlass(A, id, t, X.g9, [[C9.cross, FR.cross]])),
    // its face from the other side: the eyes drop from the cross, the head tips after them
    gShot('g9_face2', X.g9, C9.face2, RULE.g9.len, 56, (t, A) => face(A, id, t, X.g9.a + C9.face2 + 0.3, X.g9.b + 0.3, { side: -0.35, dist: 0.96, push: 0.16, lift: 0.1, ex: 0.54, ey: 0.4 })),
    // 10. the glass, one shot: from the cross down to the two folders; back with the pointer's click to where POLICY opens (the lens is there before the window);
    //     and a little lower for the rows
    //     (the shot begins where its eyes have gone, not on the cross they left: the face before it has shown them drop, and the look is not played twice. The lens
    //     comes down the last of the way from the foot of the window as the two folders come into focus)
    gShot('g10_insert', X.g10, 0, C10.eyes, 40, (t, A) => gGlass(A, id, t, X.g10, [[0, FR.foot], [0.7, FR.two, 0.75], [2.95 - 1 / 24, FR.page, 0.02 /* v11 owner26 screens16: (one frame before the old move ended. First look, at 2.95: the card.s lower half stood one frame in the old frame, over the folders. Second, two frames before: the new frame began on the one frame in which the coming window still holds the page under it) (was 0.85: the director: "g10_insert's 12 moving frames (prefer the cut)": the lens no longer travels from the code to the cards, the folders' labels and the strip passing out under the frame's edge: it cuts, on the frame the move ended) */]])),      // v11 owner27 clear3: (the lens went down to the three rows at 6.4 s: [6.4, FR.rows, 1.0]) it stays on the whole window: each card is read whole
    // its eyes: they go wide inside the shot; HELD BACK in its visor; they go down to its sheet
    gShot('g10_eyes', X.g10, C10.eyes, RULE.g10.len, 64, (t, A) => face(A, id, t, X.g10.a + C10.eyes, X.g10.b + 0.3, { dist: 0.64, push: 0.04, lift: 0.02, focal: 105, fstop: 4, ey: 0.5, back: 0.015 })),
    // its own sheet, from where it sits: the column of ten answers runs away up the frame; the plane of focus comes down it with its eyes, a box to each count
    { name: 'x_sheet', a: X.sheet.a, b: X.sheet.a + CS.face, spp: 64, focusId: id, cam: (t, A) => { const ts = t - X.sheet.a, u = ramp(ts, -0.2, CS.face + 0.5, ease.sine), o = { x: 126, y0: 70, y1: 86, w: 0.112, push: 0.004, tilt: 40, az: [0, 1], focal: 100, fstop: 3.2, step: 1, ...(HOOK.sheet || {}) };
        const row = o.step ? eyeRow(ts) : lerp(o.r0 ?? 1, o.r1 ?? 6, ramp(ts, 0.2, CS.face + 0.1, ease.sine));
        return sheetCam(A, id, { x: o.x, y: lerp(o.y0, o.y1, u), w: o.w - o.push * u, tilt: o.tilt, az: o.az, focal: o.focal, fstop: o.fstop, fx: 121.5, fy: boxY(row) }); } },
    // its face over the paper: the count in its visor goes red at six; 10 / 10; HELD BACK. (The lens stands 8 cm under its eye line: level with it, a wall lamp of the
    // hall stood against the helmet's outline at the upper right of the frame; from here there is nothing behind its head but the dark.)
    { name: 'x_rule', a: X.sheet.a + CS.face, b: X.sheet.b, spp: 64, focusId: id, cam: (t, A) => face(A, id, t, X.sheet.a + CS.face - 0.3, X.sheet.b + 0.4, { side: 0.6, lift: -0.08, dist: 0.74, push: 0.06, focal: 85, ex: 0.46, ey: 0.29, ...(HOOK.face || {}) }) },
  ];
  return shots.map(s => ({ ...s, rule: true }));
}
/** What a shot of this piece lifts out of the hall (film.js HALL_SHOT: lamp numbers; bannerLamp: the level of the lamps on the banners' emblems), so that no lamp
 *  stands at the outline of a head. x_rule: two wall lamps stood 1.1 head radii from the middle of its head, a dim orange patch against the helmet's upper
 *  right (and two pendants at 1.3 to 1.5); g9_face2: a wall lamp came to its outline as the lens closed in; x_think and g9_face (one set-up): a wall lamp at 1.4
 *  to 1.55. Found with lab/v11/fix/rule/tools/halo.js (after lab/v11/touch/tools/m_halo.js) and by looking at the stills three times brighter. */
export const RULE_DRESS = { x_rule: { hideBulkheads: [0, 1, 2], hidePendants: [4, 6], bannerLamp: 0.12, ...(HOOK.dressRule || {}) }, g9_face2: { hideBulkheads: [12] }, x_think: { hideBulkheads: [11, 12], ...(HOOK.dress || {}) }, g9_face: { hideBulkheads: [0, 1] } };
// v11 rulefix: the radius of the contact shadowing (the engine's obscurance from the depth buffer, metres) in the shots of ITS HAND TAKING THE MOUSE, by shot name
// (film.js reads it in every sub-frame, after its own rule: 6 % of the focus distance, never under 4.5 cm). 4.5 cm round a hand that fills the frame is a quarter
// of the picture's width, sampled by six taps: the watcher saw pale prints of the fingers on the mouse before the hand landed, smoke on the mat round the
// fingertips, and fingertips "made of glass". At 12 mm the same taps give a soft dark seat under each fingertip and nothing else (sheets 20 to 22, 33).
// g9_mouse is this piece's shot. x_ask_mouse is the piece blow's (src/film/touchshots.js): since the director's cut of 30 Nov 01:14 it is the shot in which the
// hand takes the mouse in the film, it has the same fault (sheet 33), and one name here cures it: take the name out if that piece brings its own `aoRadius`.
// (g6_mouse, scene 6, is the same set-up and is NOT here: it is the piece easy's; the same word on its entry in shots.js would do it.)
export const RULE_AO = { g9_mouse: HOOK.ao ?? 0.012, x_ask_mouse: HOOK.ao ?? 0.012 };
/** The entries of SHOTS that the shots above replace: taken out of the list (an entry made here carries `rule`). Call it once, after SHOTS is made. */
export function ruleDrop(SHOTS) { const mine = new Set(SHOTS.filter(s => s.rule).map(s => s.name)); for (let i = SHOTS.length - 1; i >= 0; i--) if (!SHOTS[i].rule && mine.has(SHOTS[i].name)) SHOTS.splice(i, 1); return SHOTS; }
