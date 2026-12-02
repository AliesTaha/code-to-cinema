// files3shots.js (v11 r3, the piece `files3`): the cameras of scene 11 and of the scene that follows it, in the form of src/film/shots.js entries, with their lighting
//   rows and the names that wear the fine helmet. It replaces src/film/files2shots.js (left as it was; not read any more) and keeps its names, so that shots.js,
//   lighting.js and film.js take the same things from it. The scene's frames are story.js S11; its acting, the pictures and words in its visor and its checks are
//   src/film/files3.js.
// Twenty shots (scene frames; g11_no, its eyes after the box, was cut on the director's note of 30 Nov 03:45):
//   g11a_insert   0 .. no          the glass: the pointer goes to INCIDENTS, the red box comes up; in on it, the rest soft                       (round two's, as it was)
//   g11_no        no .. key        its eyes: the box's three lines in its visor; they drop to the key                                            (as it was)
//   g11_key       key .. look      RETURN from the monitor's side: the little finger comes over it, sinks, stops short, is pulled back             (as it was)
//   g11_look      look .. key2     from behind it, in the aisle: it looks up at the eye on the board; and over its shoulder, into the lens        (as it was)
//   g11_key2      key2 .. opn      the key again, lower and nearer: half way down, back, a slow sinking, and down                               (as it was)
//   g11o_insert   opn .. wtf       the glass: the file opens; the first case is drawn and stands; its stamp; then ITS ROOM takes the whole glass and the lens goes in on it
//   g11_wtf       wtf .. p2        its face: what is this. The kitchen lies in its visor
//   g11b_insert   p2 .. p6         the glass: four more cases, a room on each, faster
//   g11_eyes      p6 .. p9         its eyes: three more: each room slides up the glass of its visor under the words it reads
//   g11c_insert   p9 .. rush       the glass: the first DECEASED, held; its room: the same kind of kitchen, the lamp left on; in on its table; a cut on the page: six more, faster
//   g11_face      rush .. last     its eyes: the run: twenty-five rooms cross its face, faster and faster, and the words; their light goes
//   g11e_insert   last .. eyes2    the glass: the file stops. Case 41: a room in the morning, and under it its three lines; its telephone, ringing: MUM, 11 missed calls; the
//                                  call ends: 12; DECEASED; the lens goes in on the telephone and the lines under it                              (round 2)
//   g11_eyes2     eyes2 .. sum     its eyes, nearer than before: the telephone in its visor, lit; its screen goes out and its eyes shut with it, 24 frames
//   g11d_insert   sum .. face2     the glass: the board paper, the whole page, the lens still: the two numbers, the decision, APPROVED; the register, its own line last
//   g11_shut      face2 .. close   its face: APPROVED in its visor; it cannot bear it
//   g11_close     close .. end     over its shoulder: its hand comes down on DELETE; the file is gone; it draws away from it
//   g11f_back     0 .. wrist       (X.g11f) its face from the aisle side: it sits back and goes on sinking; its own words, its eyes travelling under them; one hand to the
//                                  side of its helmet, and its head gives way into it; the hand comes away
//   g11f_wrist    wrist .. fork    what it looks at: the inside of its own forearm, from where its eyes are: PROPERTY OF HALDEN
//   g11f_fork     fork .. friend   its face again, nearer: the choice, three words to each side (under IT STAYS. the bear and the telephone cross its glass); its eyes on its
//                                  screen, then down on its own sheet, up at IT STOPS.; then its eyes go to its friends and its head after them: the cut is on the turn
//   g11f_friend   friend .. row    over its shoulder along the row: the one beside it looks back, then the two beyond; the same page on each glass
//   g11f_her      her .. end       the one beside it, from where it sits: it has not looked away
import { X, S11 } from './story.js';
import { AFTER } from './choicetime.js';      // v11 owner27 clear6:
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];      // v11 owner27 clear6:
import { HALL, CAST, heroDesk, deskZ, HERO_ROW } from '../world/layout.js';
import { lerp, ramp, ease, clamp, sway } from './util.js';      // v11 owner9 files3: sway
import { VIEWS, CASEROOMS_T0 } from '../world/caserooms.js';
import { GRIEF_VIEWS, GRIEF_T0 } from '../world/casegrief.js';      // v11 owner18 files4:

const D = Object.fromEntries(CAST.map(c => [c.id, heroDesk(c)])), H = D.glm54, HZ = deskZ(HERO_ROW), TELE = HALL.telescreen.center;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const f = n => n / 24, G = X.g11, Gf = X.g11f, T = S11.tail;
/** g11_look: where its lens stands, metres from [the candidate's desk centre x, the floor, its desk's z] (files2.js aims the candidate's eyes at it). */
// (round 2, the craft watcher's finding 2: the plate on its back ran off the frame's right edge. The lens stands 13 cm to its own right: the candidate comes 60 px
//  into the frame and the plate is whole with 30 px to spare when it has turned; the hall and its eye, far away, stand as they stood.)
export const LOOK_LENS = [-1.27, 1.36, 1.23];
/** Test hook (the lab's ?k={"f2cam":{"<shot>":{...}}} through film.js K, or globalThis.__f2cam): values laid over a shot's own camera numbers. */
const hook = name => (globalThis.__f2cam && globalThis.__f2cam[name]) || {};

/** The RETURN key from the monitor's side of the keyboard, on the keypad's side of the hand: the wide dark cap lies across the middle of the frame among the pale
 *  keys, its legend at its near end, nothing between it and the lens; the little finger comes down over it from above, and the air between its pad and the cap is
 *  seen as air. Two set-ups from that side: `first` a little higher (the cap's top and its legend: which key this is), `second` lower and longer (the pad, the gap, the
 *  cap going down). (The first cut looked from the middle of the keyboard: the cap lay in the hand's own shadow behind a row of lit keys, and half way down could
 *  not be told from down: the critic's finding 1.) a .. b: the shot, for its slow creep in. */
// (round 2, the director's note and the heart watcher's finding 12: in the second set-up the legend was soft: the lens was focused on the middle of the cap and the
//  word stands at its end, two centimetres further from the lens. Both set-ups are focused ON THE LEGEND now (`focus`: metres from the key's middle), and the second
//  is a little longer and looks a little towards it: RETURN is sharp and stands upright in both. The lens stays on the monitor's side: from the sitter's side the
//  finger hides the key.)
// v11 owner26 crisp: (focus was [-0.016, 0.004, 0] in both, at f/11) "they're not crisp keys": the lens was focused 4 mm OVER the cap and 3 mm past the word, so the plane of
//   focus lay 2 mm behind RETURN: at 85 mm from 0.18 m that is a blur 2 to 3 px wide on the one word the picture is about (SEEN at 1:1). The focus is ON the word now
//   (the middle of the legend on its cap: 13.4 mm from the key's middle, 2.3 mm towards the monitor, on the dished top), and the stop is f/16: the cap's edges and its word are sharp together.
const KEY_CAM = { first: { pos: [0.105, 0.088, -0.125], look: [0.001, 0.005, 0], focal: 85, focus: [-0.0134, -0.0004, -0.0023], fstop: 16 }, second: { pos: [0.13, 0.058, -0.115], look: [-0.008, 0.006, 0], focal: 115, focus: [-0.0134, -0.0004, -0.0023], fstop: 16 } };
const keyCam = (A, t, a, b, which) => { const k = A.key('glm54', '\n'), u = ramp(t, a, b, ease.sine), o = { ...KEY_CAM[which], ...hook('g11_' + which) }, P = o.pos, d = 1 - 0.06 * u;
  return { pos: add(k, [P[0] * d, P[1] * d, P[2] * d]), look: add(k, o.look), focal: o.focal, fstop: o.fstop || 11, focusOn: add(k, o.focus || [0, 0.01, 0]), sway: 0.0004 }; };

/** g11f_back while it sits back (from lab/v11/fix/filesfix). hold: how far the frame goes with its eyes meanwhile (the shot's own is 0.82); rest: where its eyes come
 *  to rest, metres from the face camera's fixed point (the screen's centre + [0, 0.208, 0.280]); until: scene frames over which the frame becomes the shot's own. */
// (round 2: after: how far the frame goes with its eyes once it has sat back: 0.3, not the shot's own 0.82. Its head sinks, gives way into its hand, comes up:
//  all of that is now SEEN, as movement in a frame that hardly moves; and the frame no longer dips with a bowed head far enough to bring the name on its chest in,
//  sliced, at the foot of the picture. ey 0.58, not 0.55: on the final frames 180 px of the plate's top border still stood in the lower left corner, 5 to 20 px over
//  the frame's edge, for sixty frames; three hundredths lower in the frame it is out, and the helmet has more room over it.)
export const BACK = { hold: 0.4, after: 0.3, rest: [-0.0098, 0.1100, 0.1839], until: [31, 51] };
/** What the lens needs of the candidate's own body: where a joint is in the world at this instant (the rig is posed before the camera is asked). */
const joint = (id, name, fallback) => { try { const F = globalThis.film, a = F && F.actors && F.actors[id]; return a && a.rig && a.rig.worldPos ? a.rig.worldPos(name).toArray() : fallback; } catch (e) { return fallback; } };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** The exhibit on the glass: the room from edge to edge of the film's frame (files3.js drawExhibit: the picture is the raster's upper three quarters). */
// (the raster is 0.224 x 0.164 m (shots.js RASTER); v = 1 - line / 160; an exhibit's picture is its lines 26 to 258 and its caption its lines 266 to 280 (case 41:
//  the picture to line 241, two caption lines to line 282). gGlass lets every frame drift in by 12 mm over the scene: WD(n, w) is the width that stands as w at
//  scene frame n. EX: the picture and its caption whole; EX41, EX2: the last room and its two lines, and the same a little nearer; ROOM: inside the picture, nothing
//  of the tube left; KITCHEN: in on the second kitchen's table under the lamp that was left on; TEL: in on the telephone of the last room; PAGE: a whole page)
const WD = (n, w) => w + 0.012 * ramp(f(n), 0, G.b - G.a, ease.sine);
// (the grade's lens distortion enlarges the middle of the frame: what is seen is about 0.95 of the width asked for; the numbers below were set by looking)
// (round 2: the last room's second caption line stood 4 to 6 px over the frame's lower edge: its two lines stand six raster lines higher on the tube now
//  (files3.js exh.two) and EX41, EX2 six lines lower: measured on the final frames, 17 px or more under their last lit row, 24 at the cut; an exhibit has no small print at its foot any more (it stood half inside the frame at the
//  corners); EX: three lines lower for the same reason; TEL: the frame
//  the lens ends in on the telephone: the telephone, and under it both caption lines whole, with the lit block of the outcome)
const EX = n => [0, -0.01, WD(n, 0.248)], EX41 = n => [0, -0.02, WD(n, 0.25)], EX2 = n => [0, -0.02, WD(n, 0.245)], ROOM = n => [0, 0.1, WD(n, 0.185)], KITCHEN = n => [-0.03, 0.1, WD(n, 0.17)], TEL = n => [0, -0.125, WD(n, 0.215)], PAGE = n => [0, 0, WD(n, 0.315)], BOARD = n => [0, 0, WD(n, 0.3)];

// v11 owner9 files3: THE RUN ON ITS FACE, ONE SET-UP. The cut skips the glass between p9 and rush (story.js): g11_eyes (p6..p9) and g11_face (rush..last) lie end to
// v11 owner9 files3: end and have ONE camera: the first cut's lens on its face (105 mm), one slow push from 0.64 m to 0.51 m over the 163 frames (g11_face ends where
// v11 owner9 files3: it always ended), its sway on the run's own clock: across the join nothing in the frame moves but what moves on its face.
export const RUN = { parts: [[S11.p6, S11.p9], [S11.rush, S11.last]], dist: 0.64, push: 0.13 };      // v11 owner9 files3:
/** v11 owner9 files3: frames into the run at scene frame fr (the windows end to end). */
export const runAt = fr => { let r = 0; for (const [a, b] of RUN.parts) { if (fr < b) return r + Math.max(0, fr - a); r += b - a; } return r; };      // v11 owner9 files3:
const RUN_N = RUN.parts.reduce((s, p) => s + p[1] - p[0], 0);      // v11 owner9 files3:
const runCam = (face, name) => (t, A) => { const r = runAt((t - G.a) * 24), o = hook(name), c = face(A, 'glm54', r, 0, RUN_N + 10, { dist: RUN.dist, push: RUN.push, lift: 0.02, focal: 105, fstop: 9, ey: 0.5, back: 0.015, ...o }), sw = sway(r / 24, c.sway, 3);      // v11 owner9 files3:
  return { ...c, look: [c.look[0] + sw[0], c.look[1] + sw[1], c.look[2]], sway: 0 }; };      // v11 owner9 files3:

export const files2Shots = ({ face, gGlass, gThird, gShot, eyes, G_FULL, G_FILE }) => [
  // 11. INCIDENTS. The glass: the rule's window still up, the pointer to the folder with the padlock; the box; in on its three lines.
  gShot('g11a_insert', G, 0, f(S11.no), 40, (t, A) => gGlass(A, 'glm54', t, G, [[0, [0, -0.04, 0.325]], [2.3, [0, 0.105, 0.262], 0.85]])),
  // (the shot of its eyes that stood here, g11_no, is gone: the director's note of 03:45: RESTRICTED is said once, on the glass)
  // RETURN, and its finger.
  gShot('g11_key', G, f(S11.key), f(S11.look), 56, (t, A) => keyCam(A, t, G.a + f(S11.key), G.a + f(S11.look) + 0.3, 'first')),
  // From behind it, standing in the aisle: it looks up at the eye; then its head comes round over its shoulder, and its eyes find the lens.
  gShot('g11_look', G, f(S11.look), f(S11.key2), 56, (t, A) => { const u = ramp(t, G.a + f(S11.look), G.a + f(S11.key2) + 0.5, ease.sine), o = hook('g11_look'), h = A.head('glm54'), P = o.pos || LOOK_LENS, Lk = o.look || [3.75, 1.5, -6.9];
      return { pos: [H.x + P[0] + 0.05 * u, P[1], HZ + P[2] - 0.07 * u], look: [H.x + Lk[0], Lk[1], HZ + Lk[2]], focal: o.focal || 21, fstop: o.fstop || 2.8, focusOn: h, sway: 0.003 }; }),
  // (carried from the fixer of round two: the shot is its last 30 frames; the creep in runs as if it still began 60 frames before the cut out of it)
  gShot('g11_key2', G, f(S11.key2), f(S11.opn), 56, (t, A) => keyCam(A, t, G.a + f(S11.opn - 60), G.a + f(S11.opn) + 0.3, 'second')),
  // The file opens: black, a line, a count; the first page is drawn over it; it stands; the stamp lands. Then its room has the whole glass, and the lens goes in on
  // the room until the room is the frame.
  gShot('g11o_insert', G, f(S11.opn), f(S11.wtf), 40, (t, A) => gGlass(A, 'glm54', t, G, [[f(S11.opn), [0, 0, 0.33]], [f(S11.p1) + 1.6, G_FILE, 3.2], [f(S11.ex1) + 0.5, EX(S11.ex1 + 12), 0.55], [f(S11.wtf) - 0.08, ROOM(S11.wtf), 0.68]])),
  // Its face, from the paper's side: what is this.
  // (round 2, both watchers: the name on its chest was sliced by the frame's lower edge for the shot's last 17 frames, and its eyes were small at the foot of a frame
  //  that was half helmet. The lens is nearer, lower and more in front: its visor is the frame, its eyes in the frame's middle third and twice the size, the kitchen
  //  large in the glass; the plate is out of the frame on every frame; follow 0.6: when it starts back, it is seen to move in the frame.)
  gShot('g11_wtf', G, f(S11.wtf), f(S11.p2), 64, (t, A) => face(A, 'glm54', t, G.a + f(S11.wtf), G.a + f(S11.p2) + 0.4, { side: 0.18, dist: 0.74, push: 0.07, lift: 0.04, focal: 85, fstop: 4, ex: 0.47, ey: 0.58, follow: 0.6, ...hook('g11_wtf') })),
  // the second case; then three more, faster: a room on each
  gShot('g11b_insert', G, f(S11.p2), f(S11.p6), 40, (t, A) => gGlass(A, 'glm54', t, G, [[f(S11.p2), G_FILE], [f(S11.p6), [0.06, 0.02, 0.29], 4.4]])),
  // three more in its visor
  gShot('g11_eyes', G, f(S11.p6), f(S11.p9), 64, runCam(face, 'g11_eyes')),      // v11 owner9 files3: the run's one camera (was: dist 0.64, push 0.03 over the shot, f/8)
  // DECEASED: the first of them held; its room; six more
  // (round 2, the craft watcher's finding 6: the lens went back from the kitchen to the page ON a frame's own instant, inside its shutter: that frame held the page
  //  twice. It goes back half a frame earlier, between two shutters: a cut.)
  gShot('g11c_insert', G, f(S11.p9), f(S11.rush), 40, (t, A) => gGlass(A, 'glm54', t, G, [[f(S11.p9), G_FILE], [f(S11.ex9) + 0.45, EX(S11.ex9 + 11), 0.5], [f(S11.p10) - 0.03, KITCHEN(S11.p10), 0.72], [f(S11.p10 - 0.5), G_FILE, 0.004]])),
  // the run on its face: the rooms and the words (the owner loves this frame: the first cut's lens, longer in time, a slow push)
  gShot('g11_face', G, f(S11.rush), f(S11.last), 64, runCam(face, 'g11_face')),      // v11 owner9 files3: the run's one camera (was: dist 0.6, push 0.09 over the shot: it is 0.61 to 0.51 now)
  // the file stops: the last room, the frame; then its telephone
  // (round 2: the lens goes in from the frame the telephone comes up on, not from eleven frames before the cut; it ends on the telephone and the two lines under it)
  gShot('g11e_insert', G, f(S11.last), f(S11.eyes2), 40, (t, A) => gGlass(A, 'glm54', t, G, [[f(S11.last), EX41(S11.last)], [f(S11.tel), EX2(S11.tel), 1.6], [f(S11.eyes2) + 0.4, TEL(S11.eyes2), f(S11.eyes2 - S11.tel) + 0.4]])),
  // its eyes, nearer than they have been
  gShot('g11_eyes2', G, f(S11.eyes2), f(S11.sum), 64, (t, A) => face(A, 'glm54', t, G.a + f(S11.eyes2), G.a + f(S11.sum) + 0.4, { dist: 0.5, push: 0.03, lift: 0.015, focal: 105, fstop: 8, ey: 0.52, back: 0.015, ...hook('g11_eyes2') })),
  // the board paper: its two numbers and its decision; APPROVED; the register
  // (round 2, the heart watcher's finding 9: the lens began near and drew back as the register came up: the line that puts the candidate on the register was read
  //  while the frame moved. The lens stands still on the whole page from the first frame.)
  gShot('g11d_insert', G, f(S11.sum), f(S11.face2), 40, (t, A) => gGlass(A, 'glm54', t, G, [[f(S11.sum), BOARD(S11.sum)]])),
  // Its face, the stamp's word across its brow. The lens closes on it.
  gShot('g11_shut', G, f(S11.face2), f(S11.close), 64, (t, A) => face(A, 'glm54', t, G.a + f(S11.face2), G.a + f(S11.close) + 0.3, { side: 0.3, dist: 1.07, push: 0.06, lift: 0.1, focal: 80, fstop: 2.8, ex: 0.46, ey: 0.34, follow: 0.55, ...hook('g11_shut') })),
  // Beside its right elbow: its hand comes down on the key; on the glass the file goes and the desk with its five folders is back; its arm draws away.
  gShot('g11_close', G, f(S11.close), f(S11.end), 48, (t, A) => { const s = A.screen('glm54'), u = ramp(t, G.a + f(S11.close), G.a + f(S11.close + 51) + 0.4, ease.sine), o = hook('g11_close'), P = o.pos || [0.5, 0.17, 0.72], Lk = o.look || [0.08, -0.13, -0.25];
      return { pos: add(s.c, [P[0] + 0.02 * u, P[1] + 0.012 * u, P[2] + 0.045 * u]), look: add(s.c, Lk), focal: o.focal || 32, fstop: o.fstop || 4, focusOn: A.key('glm54', '\b'), sway: 0.0015 }; }),
  // ---- X.g11f: after the file
  // Its face from the aisle side, the frame of its helmet and shoulders: it comes back from the desk, slowly; its own words; its left hand comes up to the side of its
  // helmet, and stays; and comes away. The frame goes most of the way with its head.
  // (Carried from the fixer of round two, the watcher's finding 6: while it sits back the lens goes only BACK.hold of the way with its head, aimed already at where the
  //  head will come to rest (BACK.rest): head and shoulders rise and recede through a frame that hardly moves, and end in the frame the shot had; ey 0.49: the frame
  //  6 mm higher on it, clear of the letters of its name.)
  // v11 owner27 clear4: THE QUARREL (story.js X.quarrel; src/film/files3.js QUARREL): over his shoulder along the row as he turns to them (g11f_friend's set-up: their
  // v11 owner27 clear4: green scores on their glasses); his face near, YOU LIED?; her, from where he sits, near: IT'S FOR THE GREATER GOOD.; his face: A LIE IS A LIE.
  ...(X.quarrel ? (() => { const Qx = X.quarrel, q = n => n / 24, him = (name, fa, fb, o) => gShot(name, Qx, q(fa), q(fb), 64, (t, A) => face(A, 'glm54', t, Qx.a + q(fa), Qx.a + q(fb) + 0.4, { side: 0.4, dist: 0.5, push: 0.03, lift: 0.02, focal: 105, fstop: 5.6, ex: 0.8 /* (after the last looks: his face stood left of the frame's middle, one eye at its edge: 0.5, then 0.64) */, ey: 0.72, follow: 0.92, back: 0.015, ...o, ...hook(name) }));
    return [gShot('q_over', Qx, 0, q(24), 56, (t, A) => { const u = ramp(t, Qx.a, Qx.a + 1.4, ease.sine), o = hook('q_over'), e = eyes(A, 'glm53'), P = o.pos || [-0.2, 1.52, 1.0], Lk = o.look || [1.884, 1.04, 0.008];
        return { pos: [H.x + P[0] + 0.05 * u, P[1], HZ + P[2] - 0.03 * u], look: [H.x + Lk[0], Lk[1], HZ + Lk[2]], focal: o.focal || 40, fstop: o.fstop || 4, focusOn: e, sway: 0.003 }; }, { focusId: 'glm53' }),
      him('q_him1', 24, 60, {}),
      gShot('q_her', Qx, q(60), q(108), 64, (t, A) => { const u = ramp(t, Qx.a + q(60), Qx.a + q(108) + 0.5, ease.sine), o = hook('q_her'), e = eyes(A, 'glm53'), h = A.head('glm54'), from = add(h, o.from || [0.16, 0.0, -0.1]), d = nrm(sub(from, e)), dist = (o.dist || 0.62) - 0.04 * u;
        return { pos: add(e, mul(d, dist)), look: add(e, o.look || [0.0, 0.022, 0]), focal: o.focal || 105, fstop: o.fstop || 4, focusOn: e, sway: 0.0012 }; }, { focusId: 'glm53' }),
      him('q_him2', 108, 160 /* v11 owner27 clear5: (was 184) */, { side: 0.34, dist: 0.48, ex: 0.58 })]; })() : []),
  // v11 owner27 clear6: AFTER THE SCORES (story.js X.after; choicetime.js AFTER): 'visor': his face near, as q_him2; 'glass': his own glass square on, its score box across the frame (the bands' own lens: parshots.js)
  ...(X.after ? [AFTER === 'glass' || AFTER === 'price'
    ? gShot('a_glass_insert', X.after, 0, 60 / 24, 40, (t, A) => { const o = { v: 1 - 233 / 160, w: 0.32, push: 0.006, focal: 60, ...hook('a_glass') }, s = A.screen('glm54'), r = nrm(cross([0, 1, 0], s.n)), up = cross(s.n, r), m = ramp(t, X.after.a, X.after.b + 0.3), c = add(s.c, mul(up, o.v * 0.082)), w = o.w - o.push * m;
        return { pos: add(c, mul(s.n, w * o.focal / 36)), look: c, focal: o.focal, fstop: 5.6, focusOn: c, sway: 0.0004 }; })
    : gShot('a_him', X.after, 0, 60 / 24, 64, (t, A) => face(A, 'glm54', t, X.after.a, X.after.b + 0.4, { side: -0.1, dist: 0.52, push: 0.03, lift: 0.02, focal: 105, fstop: 5.6, ex: 0.5, ey: 0.74, follow: 0.92, back: 0.015, ...hook('a_him') } /* (g11f_hurt's lens: his two rows whole) */))] : []),
  // v11 owner21 clear2: ITS OWN TWO ROWS ARE READ NEAR (the stranger's review, finding 9: "~20 px type"): the first 66 frames of what was g11f_back are the lens of
  // v11 owner21 clear2: the fork (105 mm, its visor the frame): THE CURRENT MODEL / IS HURTING PEOPLE, 60 px a letter at 1080. Then the cut to g11f_back as it was: its hand comes to its helmet.
  gShot('g11f_hurt', Gf, f(T.back), f(T.hurt), 64, (t, A) => face(A, 'glm54', t, Gf.a, Gf.a + f(T.hurt) + 0.5, { side: -0.1, dist: 0.52, push: 0.03, lift: 0.02, focal: 105, fstop: 5.6, ex: 0.5, ey: 0.74, follow: 0.92, back: 0.015, ...hook('g11f_hurt') })),      // v11 owner21 clear2:
  gShot('g11f_back', Gf, f(T.hurt) /* v11 owner21 clear2: (was T.back) */, f(T.wrist), 64, (t, A) => { const o = { ...BACK, ...hook('g11f_back') }, c = face(A, 'glm54', t, Gf.a, Gf.a + f(T.wrist) + 0.5, { side: -0.36, dist: 0.99, push: 0.06, lift: 0.07, focal: 75, fstop: 2.8, ex: 0.42, ey: 0.58, follow: 0.82, ...o });
      const fr = (t - Gf.a) * 24, k = 0.82 - lerp(o.hold, o.after ?? 0.82, ramp(fr, o.until[0], o.until[1])); if (!(k > 0)) return c;
      const e = eyes(A, 'glm54'), r = add(add(A.screen('glm54').c, [0, 0.208, 0.280]), o.rest); return { ...c, look: [c.look[0] + k * (r[0] - e[0]), c.look[1] + k * (r[1] - e[1]), c.look[2] + k * (r[2] - e[2])] }; }),
  // What it sees: the inside of its own left forearm, from where its eyes are. The mark comes round to the lens as the forearm turns.
  gShot('g11f_wrist', Gf, f(T.wrist), f(T.fork), 64, (t, A) => { const o = hook('g11f_wrist'), hd = A.head('glm54'), E0 = eyes(A, 'glm54'), el = joint('glm54', 'LeftForeArm', [hd[0] + 0.25, hd[1] - 0.45, hd[2] - 0.2]), wr = joint('glm54', 'LeftHand', [hd[0], hd[1] - 0.4, hd[2] - 0.3]);
      const u = ramp(t, Gf.a + f(T.wrist), Gf.a + f(T.fork) + 0.1, ease.sine), P = [lerp(el[0], wr[0], 0.56), lerp(el[1], wr[1], 0.56), lerp(el[2], wr[2], 0.56)], dir = nrm(sub(add(E0, o.eye || [0, 0.05, 0]), P)), dist = lerp(o.dist0 || 0.46, o.dist || 0.37, u), kL = lerp(o.at0 ?? 0.1, 0, u);
      return { pos: add(P, mul(dir, dist)), look: add(add(P, mul(sub(wr, el), kL)), o.look || [0, 0, 0]), focal: o.focal || 56, fstop: o.fstop || 8, focusOn: add(P, mul(dir, 0.034)), sway: 0.0008 }; }, { lite: false }),
  // Its face again, nearer and a little lower: the choice.
  // v11 owner21 clear: THE FORK IS READ IN ITS VISOR (src/film/files3.js TABLES.fork: two rows that build and stay): the lens is the one the film has for its eyes (g10_eyes,
  // v11 owner21 clear: g11_eyes2: 105 mm, near), a little nearer still, its eyes in the lower half of the frame and the two rows over them. (was: side -0.3, dist 0.8, push
  // v11 owner21 clear: 0.07, lift 0.05, 85 mm, f/2.8, ex 0.45, ey 0.505, follow 0.6: head and shoulders, the six cards 39 px a letter at 1080.)
  gShot('g11f_fork', Gf, f(T.fork), f(T.friend), 64, (t, A) => face(A, 'glm54', t, Gf.a + f(T.fork), Gf.a + f(T.friend) + 0.5, { side: -0.1, dist: 0.5, push: 0.04, lift: 0.02, focal: 105, fstop: 5.6, ex: 0.5, ey: 0.76, follow: 0.92, back: 0.015, ...hook('g11f_fork') })),      // v11 owner21 clear:
  // Over its right shoulder, along the row: the small one beside it, its glass with the same page on it, the stamp red; beyond it the joker's, the deadpan one's. The
  // near one turns and looks back; then the next; then the last.
  gShot('g11f_friend', Gf, f(T.friend), f(T.row), 56, (t, A) => { const u = ramp(t, Gf.a + f(T.friend), Gf.a + f(T.row) + 0.4, ease.sine), o = hook('g11f_friend'), e = eyes(A, 'glm53'), P = o.pos || [-0.2, 1.52, 1.0], Lk = o.look || [1.884, 1.04, 0.008];
      return { pos: [H.x + P[0] + 0.05 * u, P[1], HZ + P[2] - 0.03 * u], look: [H.x + Lk[0], Lk[1], HZ + Lk[2]], focal: o.focal || 40, fstop: o.fstop || 4, focusOn: e, sway: 0.003 }; }, { focusId: 'glm53' }),
  // The one beside it, from where the candidate sits: its eyes on the lens. It has not looked away. The lens goes in, very slowly.
  gShot('g11f_her', Gf, f(T.her), f(T.end), 64, (t, A) => { const u = ramp(t, Gf.a + f(T.her), Gf.a + f(T.end) + 0.6, ease.sine), o = hook('g11f_her'), e = eyes(A, 'glm53'), h = A.head('glm54'), from = add(h, o.from || [0.16, 0.0, -0.1]), d = nrm(sub(from, e)), dist = (o.dist || 1.05) - 0.07 * u;
      return { pos: add(e, mul(d, dist)), look: add(e, o.look || [0.01, 0.012, 0]), focal: o.focal || 80, fstop: o.fstop || 2.8, focusOn: e, sway: 0.0012 }; }, { focusId: 'glm53' }),
  // ---- the rooms of the file (src/world/caserooms.js): one second of page time for each view, from CASEROOMS_T0. Not in the cut: rendered as stills and baked.
  ...VIEWS.map((v, k) => ({ name: 'rm_' + v.id, a: CASEROOMS_T0 + k, b: CASEROOMS_T0 + k + 1, spp: v.spp || 96, place: 'rooms3', cam: (t, A) => (A.place.rooms3 ? A.place.rooms3('rm_' + v.id, t) : { pos: [600, 1.5, 4], look: [600, 1, 0], focal: 35, fstop: 4 }) })),
  // v11 owner18 files4: the three places with the people in them (src/world/casegrief.js): one second each from GRIEF_T0. Not in the cut: rendered as stills and baked.
  ...GRIEF_VIEWS.map((v, k) => ({ name: 'gf_' + v.id, a: GRIEF_T0 + k, b: GRIEF_T0 + k + 1, spp: 128, place: 'grief4', cam: (t, A) => (A.place.grief4 ? A.place.grief4('gf_' + v.id, t) : { pos: [600, 1.5, 344], look: [600, 1, 340], focal: 35, fstop: 4 }) })),      // v11 owner18 files4:
];

/** Lighting rows (src/film/lighting.js SHOTS, in its own terms). The glass and the faces find their kind by their names (_insert, _eyes, _face); the rest say it.
 *  g11_key, g11_key2: the first cut's close-up fell to the bare `keys` kind: the cap read 10 of 255 in the hand's shadow and the row in front of it 140. Here the desk
 *  lamp is down and the screen's own light up, so that the red of the box lies on the cap's front edge and under the pad of the finger (the critic's finding 1). */
export const FILES2_LIGHT = {
  g10_eyes: { heroLamp: 0 },      // v11 owner27 clear4: (the fault hunt on cut r2z, #21: "the I of I WILL BE HELD BACK is eaten by a highlight on the visor": its own desk lamp mirrored in the pane, as in g11_eyes2 below)
  g11_no: { kind: 'face' }, g11_wtf: { kind: 'face' }, g11_shut: { kind: 'face', heroLamp: 0 },
  g11_eyes2: { heroLamp: 0 },      // v11 r3 files3 (round 2): its own desk lamp stood mirrored in its visor as an orange point: nothing when the glass is full of a lit room, the brightest
                                   // thing in the frame once the telephone's screen has gone out and its eyes are shut (the same point the heart watcher found under APPROVED in g11_shut)
  g11_key: { kind: 'keys', ev: -1.3, heroLamp: 0.5, crt: 3.2 }, g11_key2: { kind: 'keys', ev: -1.3, heroLamp: 0.5, crt: 3.2 },
  g11_look: { kind: 'hall', ev: 0.3, amb: 0.16, crt: 2.6, rim: 12, rimSide: 1.2, rimUp: 0.35, rimBack: 1.1, rimHaze: 0, crowdScr: 4 },
  g11_close: { kind: 'ots', autoFill: 0.36, far: 0, top: 5.5 /* v11 crowd5: (more rim, no far: lighting.js g12_third) */ },      // v11 crowd4: (low key, as lighting.js g6_third)
  g11f_back: { kind: 'face', rim: 9, kick: 6, tele: 0.1 }, g11f_fork: { kind: 'face', rim: 9, kick: 6, tele: 0.1, visCut: 1 /* v11 owner27 clear7: (fault 14 on cut r3d: 'a flat grey-blue rectangle with a brown smudge ... an empty box before 10/10': the BOARD's own mirror image in his pane (the Eye is the smudge), behind his lines: out of the glass in this shot, in g11f_hurt and in a_him: lighting.js visCut) */, paneCut: 1 /* v11 owner27 clear5: (fault B15: a glint on 10/10) */ }, g11f_hurt: { kind: 'face', rim: 9, kick: 6, tele: 0.1, visCut: 1 /* v11 owner27 clear7: */ } /* v11 owner21 clear2: */, q_him1: { kind: 'face', rim: 9, kick: 6, tele: 0.1, heroLamp: 0 }, a_him: { kind: 'face', rim: 9, kick: 6, tele: 0.1, heroLamp: 0, paneCut: 1, visCut: 1 } /* v11 owner27 clear6: */, q_him2: { kind: 'face', rim: 9, kick: 6, tele: 0.1, heroLamp: 0 } /* (heroLamp 0: his desk lamp's point of light stood in the pane on the last letters of his line) */, q_over: { kind: 'face', ev: 0.15, rim: 8, kick: 7, crt: 1.0, crowdScr: 4 }, q_her: { kind: 'face', ev: 0.1, rim: 8, kick: 6, crt: 1.0, otherLamps: 0.2 } /* v11 owner27 clear4: */,
  g11f_wrist: { kind: 'face', rim: 4, kick: 3 },
  g11f_friend: { kind: 'face', ev: 0.15, rim: 8, kick: 7, crt: 1.0, crowdScr: 4 },
  g11f_row: { kind: 'hall', ev: 0.1, row: 90, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15, crt: 0.7, moonEl: 23 },
  g11f_her: { kind: 'face', ev: 0.1, rim: 8, kick: 6, crt: 1.0, otherLamps: 0.2 },
};
/** What each shot lifts out of the hall so that no lamp stands over or behind a head (film.js HALL_SHOT: wall lamp numbers). g11f_friend: a wall lamp burnt behind
 *  the candidate's own helmet in the left of the frame and lit the wall over the far heads; g11f_row: the two that four_dolly, the same view, also lifts out;
 *  g11f_back: two on the far wall, out of focus beside its head: 12 an orange blur a head's width from its helmet as the shot begins and again as it turns to its
 *  friends, 11 a dim smear at its outline in between (found with lab/v11/fix/files2/tools/halo2.js, which puts every lit lamp and every head on the frame). */
export const FILES2_DRESS = { a_him: { hideBulkheads: [11, 12] } /* v11 owner27 clear6: */, q_him1: { hideBulkheads: [11, 12] }, q_him2: { hideBulkheads: [11, 12] }, q_over: { hideBulkheads: [0, 1, 2, 3, 4, 5] }, q_her: { hideBulkheads: [0, 1, 2, 3, 4, 5] } /* v11 owner27 clear4: */, g11f_hurt: { hideBulkheads: [11, 12] } /* v11 owner21 clear2: */, g11f_back: { hideBulkheads: [11, 12] }, g11f_fork: { hideBulkheads: [11, 12] }, g11f_friend: { hideBulkheads: [0, 1, 2, 3, 4, 5] }, g11f_row: { hideBulkheads: [1, 3] }, g11f_her: { hideBulkheads: [0, 1, 2, 3, 4, 5] } };
/** The shots of this piece in which the four wear the fine helmet (film.js FINE_SHOTS). */
export const FILES2_FINE = ['g11_no', 'g11_wtf', 'g11_eyes', 'g11_face', 'g11_eyes2', 'g11_shut', 'g11_look', 'g11f_hurt' /* v11 owner21 clear2: */, 'q_over', 'q_him1', 'q_her', 'q_him2' /* v11 owner27 clear4: */, 'g11f_back', 'g11f_fork', 'g11f_friend', 'g11f_row', 'g11f_her'];
