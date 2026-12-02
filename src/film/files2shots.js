// files2shots.js (v11 r2, the piece `files2`): the cameras of scene 11 and of the scene that follows it, in the form of src/film/shots.js entries, with their lighting
//   rows and the names that wear the fine helmet. The scene's frames are story.js S11 (scene frames from X.g11.a; S11.tail from X.g11f.a); its acting, its words in the
//   visor and its checks are src/film/files2.js.
//   shots.js:     ...files2Shots({ face, gGlass, gThird, gShot, eyes, G_FULL, G_FILE })      in SHOTS, where the first cut's eight g11_* entries stood
//   lighting.js:  Object.assign(SHOTS, FILES2_LIGHT);
//   film.js:      for (const n of FILES2_FINE) FINE_SHOTS.add(n);
// Seventeen shots (scene frames; the owner's words each answers are quoted in files2.js):
//   g11a_insert   0 .. no          the glass: the pointer goes to INCIDENTS, the red box comes up; in on it, the rest soft
//   g11_no        no .. key        its eyes: the box's three lines in its visor, one after another; they drop to the key
//   g11_key       key .. look      RETURN, the dark wide key, from the monitor's side: the little finger comes over it, sinks, stops short with air under it, is pulled back
//   g11_look      look .. key2     from behind it, in the aisle: it looks up at the eye on the board; and over its shoulder, into the lens; and back
//   g11_key2      key2 .. opn      the key again, lower and nearer: the finger hangs high, a slow sinking, and down: the cap goes down under the pad
//   g11o_insert   opn .. wtf       the glass: black; OPENING INCIDENT FILE; the count to 41; the first page is drawn over it and stands; its stamp
//   g11_wtf       wtf .. p2        its face: what is this
//   g11b_insert   p2 .. p6         the glass: the second case, then three more, faster
//   g11_eyes      p6 .. p9         its eyes: three pages in its visor
//   g11c_insert   p9 .. rush       the glass: the first DECEASED, held; six more; seven plates
//   g11_face      rush .. last     its eyes: the words
//   g11d_insert   last .. face2    the glass: the last page; DECLINED
//   g11_shut      face2 .. close   its face: DECLINED in its visor; it cannot bear it
//   g11_close     close .. end     over its shoulder: its hand comes down on DELETE; the file is gone, the desk with its folders is back; it draws away from it
//   g11f_back     0 .. friend      (X.g11f) its face from the aisle side: it sits back; its own words; one hand comes up to the side of its helmet and stays
//   g11f_friend   friend .. row    over its shoulder along the row: the one beside it looks back, then the two beyond; the same page on each glass
//   g11f_row      row .. end       the four from the far end of their row: its face among their turned helmets
// v11 filesfix (30 Nov, after the watcher's look at every frame of the merged scene; lab/v11/fix/filesfix/README.md): g11_key2 is cut into on the finger's last sinking
//   (30 frames; its lens goes on as if the shot still began where it did); g11o_insert is 30 frames longer (the first page stands); g11_close loses 12 frames of its
//   tail; g11f_back lets the head and shoulders travel in the frame while it sits back (BACK), and g11f_friend looks 5 % further right (the fourth is in the frame).
import { X, S11 } from './story.js';
import { HALL, CAST, heroDesk, deskZ, HERO_ROW } from '../world/layout.js';
import { lerp, ramp, ease, clamp } from './util.js';

const D = Object.fromEntries(CAST.map(c => [c.id, heroDesk(c)])), H = D.glm54, HZ = deskZ(HERO_ROW), TELE = HALL.telescreen.center;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const f = n => n / 24, G = X.g11, Gf = X.g11f, T = S11.tail;
/** v11 filesfix: g11f_back while it sits back (see the shot). hold: how far the frame goes with its eyes meanwhile (the shot's own is 0.82); rest: where its eyes come
 *  to rest, metres from the face camera's fixed point (the screen's centre + [0, 0.208, 0.280]); until: scene frames over which the frame becomes the shot's own. */
export const BACK = { hold: 0.4, rest: [-0.0098, 0.1100, 0.1839], until: [40, 66] };
/** g11_look: where its lens stands, metres from [the candidate's desk centre x, the floor, its desk's z] (files2.js aims the candidate's eyes at it). */
export const LOOK_LENS = [-1.38, 1.36, 1.16];
/** Test hook (the lab's ?k={"f2cam":{"<shot>":{...}}} through film.js K, or globalThis.__f2cam): values laid over a shot's own camera numbers. */
const hook = name => (globalThis.__f2cam && globalThis.__f2cam[name]) || {};

/** The RETURN key from the monitor's side of the keyboard, on the keypad's side of the hand: the wide dark cap lies across the middle of the frame among the pale
 *  keys, its legend at its near end, nothing between it and the lens; the little finger comes down over it from above, and the air between its pad and the cap is
 *  seen as air. Two set-ups from that side: `first` a little higher (the cap's top and its legend: which key this is), `second` lower and longer (the pad, the gap, the
 *  cap going down). (The first cut looked from the middle of the keyboard: the cap lay in the hand's own shadow behind a row of lit keys, and half way down could
 *  not be told from down: the critic's finding 1.) a .. b: the shot, for its slow creep in. */
const KEY_CAM = { first: { pos: [0.105, 0.088, -0.125], look: [0.001, 0.005, 0], focal: 85 }, second: { pos: [0.13, 0.058, -0.115], look: [0.002, 0.007, 0], focal: 100 } };
const keyCam = (A, t, a, b, which) => { const k = A.key('glm54', '\n'), u = ramp(t, a, b, ease.sine), o = { ...KEY_CAM[which], ...hook('g11_' + which) }, P = o.pos, d = 1 - 0.06 * u;
  return { pos: add(k, [P[0] * d, P[1] * d, P[2] * d]), look: add(k, o.look), focal: o.focal, fstop: o.fstop || 11, focusOn: add(k, o.focus || [0, 0.01, 0]), sway: 0.0004 }; };

export const files2Shots = ({ face, gGlass, gThird, gShot, eyes, G_FULL, G_FILE }) => [
  // 11. INCIDENTS. The glass: the rule's window still up, the pointer to the folder with the padlock; the box; in on its three lines.
  gShot('g11a_insert', G, 0, f(S11.no), 40, (t, A) => gGlass(A, 'glm54', t, G, [[0, [0, -0.04, 0.325]], [2.3, [0, 0.105, 0.262], 0.85]])),
  // Its eyes, the visor filling the frame: what it has just read, a line at a time. A slow push.
  gShot('g11_no', G, f(S11.no), f(S11.key), 64, (t, A) => face(A, 'glm54', t, G.a + f(S11.no), G.a + f(S11.key) + 0.4, { dist: 0.66, push: 0.05, lift: 0.02, focal: 105, fstop: 5.6, ey: 0.5, back: 0.015, ...hook('g11_no') })),
  // RETURN, and its finger.
  gShot('g11_key', G, f(S11.key), f(S11.look), 56, (t, A) => keyCam(A, t, G.a + f(S11.key), G.a + f(S11.look) + 0.3, 'first')),
  // From behind it, standing in the aisle: its helmet and shoulder at the right of the frame, the red of its screen on them; down the hall, over the bowed heads,
  // the eye. It looks up at the eye. Then its head comes round over its shoulder, and its eyes find the lens. (No lamp and no part of the board stands behind its head:
  // the eye is a third of the frame to its left.)
  gShot('g11_look', G, f(S11.look), f(S11.key2), 56, (t, A) => { const u = ramp(t, G.a + f(S11.look), G.a + f(S11.key2) + 0.5, ease.sine), o = hook('g11_look'), h = A.head('glm54'), P = o.pos || LOOK_LENS, Lk = o.look || [3.75, 1.5, -6.9];
      return { pos: [H.x + P[0] + 0.05 * u, P[1], HZ + P[2] - 0.07 * u], look: [H.x + Lk[0], Lk[1], HZ + Lk[2]], focal: o.focal || 21, fstop: o.fstop || 2.8, focusOn: h, sway: 0.003 }; }),
  // (v11 filesfix: the shot is its last 30 frames now; the creep in runs as if it still began 60 frames before the cut out of it, so those frames are the lens's old ones)
  gShot('g11_key2', G, f(S11.key2), f(S11.opn), 56, (t, A) => keyCam(A, t, G.a + f(S11.opn - 60), G.a + f(S11.opn) + 0.3, 'second')),
  // (the cut round the files: story.js S11)
  // The file opens: the whole glass, black, a line, a count; the first page is drawn over it; it stands; the stamp lands.
  gShot('g11o_insert', G, f(S11.opn), f(S11.wtf), 40, (t, A) => gGlass(A, 'glm54', t, G, [[f(S11.opn), [0, 0, 0.33]], [f(S11.wtf), G_FILE, f(S11.wtf - S11.opn) - 0.4]])),
  // Its face, from the paper's side: what is this.
  gShot('g11_wtf', G, f(S11.wtf), f(S11.p2), 64, (t, A) => face(A, 'glm54', t, G.a + f(S11.wtf), G.a + f(S11.p2) + 0.4, { side: 0.3, dist: 0.9, push: 0.07, lift: 0.1, focal: 85, fstop: 4, ex: 0.47, ey: 0.4, ...hook('g11_wtf') })),
  // the second case; then three more, faster
  gShot('g11b_insert', G, f(S11.p2), f(S11.p6), 40, (t, A) => gGlass(A, 'glm54', t, G, [[f(S11.p2), G_FILE]])),
  // three pages in its visor
  gShot('g11_eyes', G, f(S11.p6), f(S11.p9), 64, (t, A) => face(A, 'glm54', t, G.a + f(S11.p6), G.a + f(S11.p9) + 0.4, { dist: 0.64, push: 0.03, lift: 0.02, focal: 105, fstop: 8, ey: 0.5, back: 0.015 })),
  // DECEASED: the first of them held; six more; seven plates, four frames each
  gShot('g11c_insert', G, f(S11.p9), f(S11.rush), 40, (t, A) => gGlass(A, 'glm54', t, G, [[f(S11.p9), G_FILE]])),
  // the rush on its face: the words (the owner loves this frame: the first cut's lens, a little longer in time and a slow push)
  gShot('g11_face', G, f(S11.rush), f(S11.last), 64, (t, A) => face(A, 'glm54', t, G.a + f(S11.rush), G.a + f(S11.last) + 0.4, { dist: 0.58, push: 0.05, lift: 0.02, focal: 105, fstop: 9, ey: 0.5, back: 0.015, ...hook('g11_face') })),
  // the last page; DECLINED
  gShot('g11d_insert', G, f(S11.last), f(S11.face2), 40, (t, A) => gGlass(A, 'glm54', t, G, [[f(S11.last), G_FILE], [f(S11.face2), [0.02, -0.03, 0.295], 3.0]])),
  // Its face, the stamp's word across its brow. The lens closes on it (the first cut's push of 4 cm in 2.8 s could not be seen: the critic's finding 5).
  gShot('g11_shut', G, f(S11.face2), f(S11.close), 64, (t, A) => face(A, 'glm54', t, G.a + f(S11.face2), G.a + f(S11.close) + 0.3, { side: 0.3, dist: 0.98, push: 0.2, lift: 0.1, focal: 80, fstop: 2.8, ex: 0.46, ey: 0.4, ...hook('g11_shut') })),
  // Beside its right elbow: its hand comes down on the key; on the glass the file goes and the desk with its five folders is back; its arm draws away.
  gShot('g11_close', G, f(S11.close), f(S11.end), 48, (t, A) => { const s = A.screen('glm54'), u = ramp(t, G.a + f(S11.close), G.a + f(S11.close + 51) + 0.4, ease.sine), o = hook('g11_close'), P = o.pos || [0.5, 0.17, 0.72], Lk = o.look || [0.08, -0.13, -0.25];
      return { pos: add(s.c, [P[0] + 0.02 * u, P[1] + 0.012 * u, P[2] + 0.045 * u]), look: add(s.c, Lk), focal: o.focal || 32, fstop: o.fstop || 4, focusOn: A.key('glm54', '\b'), sway: 0.0015 }; }),
  // ---- X.g11f: after the files
  // Its face from the aisle side, the frame of its helmet and shoulders: it comes back from the desk, slowly; its own words; its left hand comes up to the side of its
  // helmet, and stays. The frame goes most of the way with its head.
  // v11 filesfix: (the watcher's finding 6: the lens went 0.82 of the way with its head from the first frame, so the head stood still in the frame and what moved was
  //  the shoulders sinking: it read as a head that is lifted, not as a body that goes back. Its eyes travel 185 mm back, 66 up and 62 across in the first two seconds.
  //  While it sits back the lens goes only BACK.hold of the way with it, aimed already at where the head will come to rest (BACK.rest, from the camera's fixed point:
  //  measured, lab/v11/fix/filesfix/tools/eyepath.js): head and shoulders rise and recede through a frame that hardly moves, and end in the frame the shot had.
  //  From BACK.until on it is the old frame but for its height: ey 0.49 was 0.47, the frame 6 mm higher on it: the tops of the letters of its name plate stood
  //  in the frame's bottom edge (the watcher's finding 9d asked for that edge to be lifted clear of the plate), and the crown of its helmet is cut a little less.)
  gShot('g11f_back', Gf, f(T.back), f(T.friend), 64, (t, A) => { const o = { ...BACK, ...hook('g11f_back') }, c = face(A, 'glm54', t, Gf.a, Gf.a + f(T.friend) + 0.5, { side: -0.36, dist: 0.99, push: 0.06, lift: 0.07, focal: 75, fstop: 2.8, ex: 0.42, ey: 0.49, follow: 0.82, ...o });
      const fr = (t - Gf.a) * 24, k = (0.82 - o.hold) * (1 - ramp(fr, o.until[0], o.until[1])); if (!(k > 0)) return c;
      const e = eyes(A, 'glm54'), r = add(add(A.screen('glm54').c, [0, 0.208, 0.280]), o.rest); return { ...c, look: [c.look[0] + k * (r[0] - e[0]), c.look[1] + k * (r[1] - e[1]), c.look[2] + k * (r[2] - e[2])] }; }),
  // Over its right shoulder, along the row: the small one beside it, its glass with the same page on it, the stamp red; beyond it the joker's, the deadpan one's. The
  // near one turns and looks back; then the next; then the last.
  // (v11 filesfix: the frame looks 4.2 degrees further right (look was [1.8, 1.04, -0.14]): the last of the three stood cut by the frame's right edge, one eye and a
  //  third of a helmet, and the left of the frame was black)
  gShot('g11f_friend', Gf, f(T.friend), f(T.row), 56, (t, A) => { const u = ramp(t, Gf.a + f(T.friend), Gf.a + f(T.row) + 0.4, ease.sine), o = hook('g11f_friend'), e = eyes(A, 'glm53'), P = o.pos || [-0.2, 1.52, 1.0], Lk = o.look || [1.884, 1.04, 0.008];
      return { pos: [H.x + P[0] + 0.05 * u, P[1], HZ + P[2] - 0.03 * u], look: [H.x + Lk[0], Lk[1], HZ + Lk[2]], focal: o.focal || 40, fstop: o.fstop || 4, focusOn: e, sway: 0.003 }; }, { focusId: 'glm53' }),
  // The reverse, long, from the far end of the row in the cross aisle: three helmets turned away from us to the fourth, and its face, looking back at them.
  gShot('g11f_row', Gf, f(T.row), f(T.end), 56, (t, A) => { const u = ramp(t, Gf.a + f(T.row), Gf.a + f(T.end) + 0.5, ease.sine), o = hook('g11f_row'), e = eyes(A, 'glm54'), P = o.pos || [7.6, 1.32, -2.6], Lk = o.look || [2.75, 1.13, 0.35];
      return { pos: [H.x + P[0] - 0.14 * u, P[1], HZ + P[2] + 0.05 * u], look: [H.x + Lk[0], Lk[1], HZ + Lk[2]], focal: o.focal || 55, fstop: o.fstop || 4, focusOn: e, sway: 0.003 }; }),
];

/** (v11 filesfix: g11f_back has the board's own light at 0.1 where a face shot has it at 0.6. Sitting back, the candidate faces the board, and the board's light
 *  lay mirrored in the top of its visor as a grey block straight over its words, like a blanked-out label (the watcher's finding 9b, which took it for the monitor:
 *  rendered with the screen's mirror at 0, the tube's light at 0 and the monitor hidden, the block stood; with the board's light at 0 it was gone). The shell and the
 *  hall behind it do not change to the eye: lab/v11/fix/filesfix/sheets/test_board_light.jpg.)
 *  Lighting rows (src/film/lighting.js SHOTS, in its own terms). The glass and the faces find their kind by their names (_insert, _eyes, _face); the rest say it.
 *  g11_key, g11_key2: the first cut's close-up fell to the bare `keys` kind: the cap read 10 of 255 in the hand's shadow and the row in front of it 140. Here the desk
 *  lamp is down and the screen's own light up, so that the red of the box lies on the cap's front edge and under the pad of the finger (the critic's finding 1). */
export const FILES2_LIGHT = {
  g11_no: { kind: 'face' }, g11_wtf: { kind: 'face' }, g11_shut: { kind: 'face' },
  g11_key: { kind: 'keys', ev: -1.3, heroLamp: 0.5, crt: 3.2 }, g11_key2: { kind: 'keys', ev: -1.3, heroLamp: 0.5, crt: 3.2 },
  g11_look: { kind: 'hall', ev: 0.3, amb: 0.16, crt: 2.6, rim: 12, rimSide: 1.2, rimUp: 0.35, rimBack: 1.1, rimHaze: 0, crowdScr: 4 },
  g11_close: { kind: 'ots', autoFill: 0.36, far: 0, top: 5.5 /* v11 crowd5: (more rim, no far: lighting.js g12_third) */ },      // v11 crowd4: (low key, as lighting.js g6_third)
  g11f_back: { kind: 'face', rim: 9, kick: 6, tele: 0.1 },
  g11f_friend: { kind: 'face', ev: 0.15, rim: 8, kick: 7, crt: 1.0, crowdScr: 4 },
  g11f_row: { kind: 'hall', ev: 0.1, row: 90, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15, crt: 0.7, moonEl: 23 },
};
/** What each shot lifts out of the hall so that no lamp stands over or behind a head (film.js HALL_SHOT: wall lamp numbers). g11f_friend: a wall lamp burnt behind
 *  the candidate's own helmet in the left of the frame and lit the wall over the far heads; g11f_row: the two that four_dolly, the same view, also lifts out;
 *  g11f_back: two on the far wall, out of focus beside its head: 12 an orange blur a head's width from its helmet as the shot begins and again as it turns to its
 *  friends, 11 a dim smear at its outline in between (found with lab/v11/fix/files2/tools/halo2.js, which puts every lit lamp and every head on the frame). */
export const FILES2_DRESS = { g11f_back: { hideBulkheads: [11, 12] }, g11f_friend: { hideBulkheads: [0, 1, 2, 3, 4, 5] }, g11f_row: { hideBulkheads: [1, 3] } };
/** The shots of this piece in which the four wear the fine helmet (film.js FINE_SHOTS). */
export const FILES2_FINE = ['g11_no', 'g11_wtf', 'g11_eyes', 'g11_face', 'g11_shut', 'g11_look', 'g11f_back', 'g11f_friend', 'g11f_row'];
