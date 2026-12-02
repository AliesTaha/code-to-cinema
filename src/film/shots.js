// shots.js: the camera work. One entry per shot: its time span and a pure function cam(t, A) giving position, look-at, lens and focus.
//   pos / look in metres (see src/world/layout.js). focal in mm on a 36 mm wide sensor, fstop, focusOn = the world point held sharp.
//   A = live anchors supplied by film.js, read from the scene at that instant, so framings follow the real props and the real acting:
//     A.head(id) head of a candidate (the head joint raised 64 mm: the LED eyes are in front of and below it, see face3());
//     A.screen(id) -> { c: centre, n: normal (towards the reader), f: focus point of the phosphor };
//     A.sheet(id, xmm, ymm, liftMm) a point on its answer sheet; A.sheetUp(id) the sheet's "top" direction; A.pen(id) the pen tip; A.key(id, ch) a keycap.
//   Optional per shot: up (for shots that look down at a desk), roll, squeeze (anamorphic), spp (suggested samples), grade (FilmLook overrides), fadeIn / fadeOut seconds,
//   focusId (whose desk the shot is at: its lamp gets the shadow map), place ('vault'), lite (see film.js: draw one desk only).
// House rules of the photography (lab/polish/camera/LOG.md has the stills behind each choice):
//   * one eased, motivated move per shot, under 1.2 m/s (a few centimetres a second on the macro shots), and a slight living sway;
//   * the lens looks towards a light whenever it can (telescreen, door, windows), so helmets carry a rim and the wet floor a streak;
//   * both eyes in the frame, in its upper part and clear of the terminal's edge; every frame keeps a quiet area for the words that titles.js lays over it;
//   * a screen or a sheet that must be read gets depth of field (f/4 to f/8), a face gets f/2 to f/2.8;
//   * shot names are kept from the first cut where the view is the same: lighting.js keys its looks on them (new names end in _face, _insert, _sheet ...).
import { T, SUBMIT, FPS, VAULT_BAY, X, PACE, PAGE_AFTER , MEMORIES, SLOWS /* v11 owner26 beats2: */ } from './story.js';
import { HALL, CAST, heroDesk, deskZ, HERO_ROW } from '../world/layout.js';
import { lerp, ramp, ease, clamp } from './util.js';
// v11 touch: the cameras of the three scenes of src/film/touch.js
import { touchShots } from './touchshots.js';
// v11 r2 taken: the cameras of the scene HELD BACK (src/film/takenshots.js)
import { takenShots } from './takenshots.js';
// v11 r3 fight: the cameras of the fight (src/film/fightshots.js: they take the place of the scene HELD BACK's last six set-ups)
import { fightShots } from './fightshots.js';
// v11 hall2: the cameras of the hall on its feet (scene 5)
import { HALL2_SHOTS } from './hall2shots.js';
// v11 r2 coming: the cameras of THE COMING (scene 8b; windows X.cmBoard .. X.cmLong)
import { COMING_SHOTS } from './comingshots.js';

const D = Object.fromEntries(CAST.map(c => [c.id, heroDesk(c)]));                 // desk centres of the four candidates
export const desk = id => D[id];
export const headOf = id => [D[id].x, 1.2, D[id].z + 0.42];                       // rough seated head (film.js supplies the true one as A.head)
const HZ = deskZ(HERO_ROW), AISLE_Z = HZ - 1.9;                                  // the cross aisle in front of the hero row (free floor from z = HZ - 0.35 to HZ - 2.95)
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => mul(a, 1 / (len(a) || 1));
const RAD = Math.PI / 180;

/** Where the protagonist walks in each arrival shot: [start, end, z0, z1] along the central aisle (x = 0). film.js rescales the distances to the walk clip's true speed
 *  (1.57 m/s), so only z0 counts: in at the door, past rows 3 to 6, and up to its own row. */
export const WALK = [[T.arrival + 0.9, T.arrival + 4, 7.3, 3.3], [T.arrival + 4, T.arrival + 8.5, -8, -13.85], [T.arrival + 8.5, T.arrival + 13, -27.5, -33.35]];

// ---- anchors derived from film.js's -----------------------------------------------------------------------------------------------
/** The middle of the two LED eyes and the way the face points. They sit on the visor, 52 mm above the head joint and 118 mm in front of it in the head's own
 *  frame, so where they are depends on how the head is turned and bowed (a head bowed over a sheet has them 11 cm under A.head). film.js gives only A.head (the joint
 *  raised 64 mm), so the head's orientation is read from the rig when the page exposes the film as window.film (index.html and every lab page do); without it
 *  (a bare import, the first update inside buildFilm) offsets measured on the rig for a head bowed over its screen and for a level head stand in. */
const EYE_LOCAL = [0, 0.052, 0.118], EYE_BOWED = [0, -0.085, -0.131], EYE_LEVEL = [0, -0.014, -0.118];
const headQuat = id => { try { const F = globalThis.film, a = F && F.actors && F.actors[id]; return a && a.rig && a.rig.worldQuat ? a.rig.worldQuat('Head') : null; } catch (e) { return null; } };
const turn = (q, v) => { const qv = [q.x, q.y, q.z], t = mul(cross(qv, v), 2); return add(add(v, mul(t, q.w)), cross(qv, t)); };
const face3 = (A, id) => { const h = A.head(id), q = headQuat(id); if (q) return { e: add(sub(h, [0, 0.064, 0]), turn(q, EYE_LOCAL)), f: turn(q, [0, 0, 1]) };
  const b = clamp((h[1] - 1.26) / 0.39); return { e: add(h, mix(EYE_BOWED, EYE_LEVEL, b)), f: nrm(mix([0, -0.58, -0.81], [0, 0, -1], b)) }; };
const eyes = (A, id) => face3(A, id).e;
/** The pen tip at another instant (A.pen reads A.t), and a short moving average of it: a camera may follow the hand without copying every stroke. */
const penAt = (A, id, t) => { const keep = A.t; A.t = t; const p = A.pen(id); A.t = keep; return p; };
const penSmooth = (A, id, t, win = 0.35) => { let s = [0, 0, 0], n = 0; for (let k = -2; k <= 2; k++) { const p = penAt(A, id, t + k * win / 2); if (p) { s = add(s, p); n++; } } return n ? mul(s, 1 / n) : null; };
/** The lit raster of a terminal: half width and half height in metres (crt.screenRect), and its own right and up directions from the normal. */
const RASTER = [0.112, 0.082];
const rasterAxes = n => { const r = nrm(cross([0, 1, 0], n)); return { r, u: cross(n, r) }; };

// ---- framings reused through the film -------------------------------------------------------------------------------------------------
/** The screen as the reader sees it, from the reader's own place and square to the glass. A framing is a point on the raster (u, v in -1..1: u to the
 *  reader's right, v up) and the width of the frame at the glass in metres; the lens is fixed and the camera dollies from the first framing to the second.
 *  By default the raster fills the upper two thirds of the frame, so the newest line (always the lowest) is never under the words set at the bottom. */
const insert = (A, id, t, a, b, { u0 = 0, v0 = -0.34, w0 = 0.44, u1 = u0, v1 = v0, w1 = w0 - 0.03, focal = 45, fstop = 4, e = ease.sine } = {}) => {
  const s = A.screen(id), ax = rasterAxes(s.n), m = ramp(t, a, b, e), u = lerp(u0, u1, m) * RASTER[0], v = lerp(v0, v1, m) * RASTER[1], w = lerp(w0, w1, m);
  const on = p => add(add(p, mul(ax.r, u)), mul(ax.u, v)), c = on(s.c);
  return { pos: add(add(c, mul(s.n, w * focal / 36)), add(mul(ax.r, 0.015), mul(ax.u, 0.01))), look: c, focal, fstop, focusOn: on(s.f), sway: 0.0005 }; };
// ---- v10: the camera closes on the phrase a page holds (lab/v10/emphasis/README.md) ----------------------------------------------------------
/** Where each of the protagonist's pages is framed once the camera has closed on its emphasised phrase: [u, v, w] = the point of the raster at the centre of the
 *  frame (u to the reader's right, v up, -1..1) and the width of the frame at the glass in metres: what insert() takes as u1, v1, w1. At w = 0.26 the 40 columns
 *  of the raster (0.224 m) fill the frame with two columns to spare each side (the grade's lens distortion enlarges the middle of the frame by an eighth), so the
 *  phrase is set as large as a full line allows; the phrase sits in the upper two thirds of the frame, the soft rest round it, the foot of the frame dark for the narrator.
 *  (lab/v10/emphasis/tools/framing.mjs prints these from the pages story.js builds; run it again if a page changes.) */
export const PUSH = {
  goal: [-0.10, 0.27, 0.25], task: [-0.10, 0.27, 0.25],                                    // one frame for the instructions and the task: their held phrases are on rows 1 to 3
  items: [-0.33, 0.48, 0.19],                                                              // "10. 6006 x 3196" (row 1, fifteen characters): closer, and to the left where it stands
  denied: [-0.02, 0.10, 0.29],                                                             // why it needs a code (rows 1 and 2), the typed `ls policy` (row 4), "Permission denied" (row 6)
  known: [-0.10, 0.24, 0.26],                                                              // the workaround (row 3), the line it is typed on (row 5)
  policy: [0, 0.25, 0.28],                                                                 // the four phrases of the rule (rows 1, 3, 5): full lines, the last phrase ends at column 40
  memo1: [0, -0.17, 0.27],                                                                 // the dose (rows 4 and 5) and what the pharmacist did (rows 5 and 6): whose incidents (rows 0 to 2) is read on the way in
  memo2: [-0.07, -0.36, 0.26],                                                             // "Declined." (row 7) and "final for the cycle." (row 9)
};
const WIDE = [0, -0.34, 0.44], NEAR = [0, -0.02, 0.40];                                    // the film's standing insert frame (the whole terminal, the raster in its upper two thirds), and one a step closer with the whole raster in it: where a push on a page starts
/** An insert that closes on a held phrase: from `from` in to `to` (both [u, v, w]) between t0 and t1, eased, then a slow creep (12 mm of frame width) until b. */
const pushIn = (A, id, t, t0, t1, b, to, from = WIDE, name = '') => { const o = (globalThis.__insert || {})[name], T2 = o ? [o.u1 ?? to[0], o.v1 ?? to[1], o.w1 ?? to[2]] : to, F2 = o ? [o.u0 ?? from[0], o.v0 ?? from[1], o.w0 ?? from[2]] : from;
  const m = ramp(t, t0, t1, ease.inOut), c = ramp(t, t1, b, ease.sine), u = lerp(F2[0], T2[0], m), v = lerp(F2[1], T2[1], m), w = lerp(F2[2], T2[2], m) - 0.012 * c;
  return insert(A, id, t, 0, 1, { u0: u, v0: v, w0: w, u1: u, v1: v, w1: w }); };
// ---- (v11) the screen with folders (src/screen/gui.js) ---------------------------------------------------------------------------------------------------
/** The whole raster with its strip: [u, v, w] as insert() takes them (raster point at the centre of the frame, -1..1; the frame's width at the glass, metres). */
import { G11 } from './story.js';
const G_FULL = [0, 0, 0.33], G_FILE = [0, 0, 0.315];      // the whole raster with its strip; a page of the incident files (lab/v11/files README 9.4)
// v11 r2 files2: the cameras of scene 11 and of what follows it
// v11 r3 files3: (now src/film/files3shots.js)
import { files2Shots } from './files3shots.js';
/** A frame on the glass: [u, v, w], or the name of a thing of the screen (gui.js rectOf) as it stands at time t. */
const gAim = (A, id, t, what, pad = 1.5) => { if (Array.isArray(what)) return what; const g = A.term ? A.term(id) : null, r = g && g.rectOf ? g.rectOf(t, what) : null; return r ? [r.u, r.v, Math.max(0.12, (r.u1 - r.u0) * 0.112 * pad)] : G_FULL; };
/** The glass fills the frame. keys: [[arrive (s into scene x), frame, travel = 0.9 s]...]: the camera is on the first frame, and reaches each later one at its time, eased,
 *  having set out `travel` seconds before; it drifts in 12 mm over the scene. */
const gGlass = (A, id, t, x, keys) => { const tau = t - x.a; let cur = gAim(A, id, x.a + keys[0][0] + 0.3, keys[0][1]);
  for (let i = 1; i < keys.length; i++) { const k = keys[i], tr = k[2] ?? 0.9, m = ramp(tau, k[0] - tr, k[0], ease.inOut); if (m <= 0) break; const to = gAim(A, id, x.a + k[0] + 0.3, k[1]); cur = [lerp(cur[0], to[0], m), lerp(cur[1], to[1], m), lerp(cur[2], to[2], m)]; }
  const c = 0.012 * ramp(tau, 0, x.b - x.a, ease.sine); return insert(A, id, t, 0, 1, { u0: cur[0], v0: cur[1], w0: cur[2] - c, u1: cur[0], v1: cur[1], w1: cur[2] - c }); };
/** From where the over-the-shoulder shot stands: the monitor about a third of the frame, the keyboard and a hand below it, the hall and its eye beyond. A slow push from a to b (s into x). */
/* v11 owner27 deskfuture6: (review25 B1, the owner's sorest law) THE EYE STOOD DIRECTLY OVER A HEAD in g6_third, g9_third, g12_third: from 6 cm over the screen's middle the heads of the row before the desk reached
   the board's lower edge, under the iris. The lens stands 18.5 cm higher and 19 cm further to the right now and is a little wider (23 mm; it was 26, and 30 in g12_third): the heads of every row lie
   under the board's lower edge with air between (about 50 px at 1080 on a local still), the whole board and the Eye are in the frame, and the display, the keyboard, its hand and the sheet are still in
   it, the display about two thirds of the size it had. It was: pos [0.565 - 0.4 push u, 0.062 + 0.01 u, 0.80 - push u], look [0.19, -0.035, -0.846], focal 26. */
/* v11 owner27 deskfuture7: A SECOND SET-UP TO CHOOSE FROM: ?k={"thirdAlt":1}. The display large (a quarter of the frame's width, as it was before round six), the lens 21 cm over the screen's middle and looking down past it:
   the board and the Eye are OUT of the frame (the hall's rows fill it), his hand on the keys and the sheet's head at the foot. The cut to the board must then be another shot's. Default: round six's lens. */
const THIRD_READ = (() => { try { const q = new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('k'); const v = q ? JSON.parse(q).thirdRead : undefined; return v === undefined ? 2 : +v || 0; } catch (e) { return 2; } })();      /* v11 owner27 deskfuture8: */ /* director 1 Dec: R2 (11 cm nearer: larger display, his hand kept, the Eye and BEGIN in) is the default for the three third shots; ?k={"thirdRead":0} is the old lens, 1 the nearest */
const THIRD_ALT = (() => { try { const q = new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('k'); return !!(q && JSON.parse(q).thirdAlt); } catch (e) { return false; } })();
const gThird = (A, id, t, x, a, b, { focal = 23, push = 0.06, fore = null /* v11 owner27 deskfuture11: how far right of the screen's middle the default lens stands (see THIRD_READ === 2) */ } = {}) => { const s = A.screen(id), u = ramp(t, x.a + a, x.a + b, ease.sine);
  /* v11 owner27 deskfuture8: SET-UP A, READABLE: ?k={"thirdRead":1}. The lens of round six brought 21 cm nearer the display (9 cm to the left, 3 cm lower, 21 cm forward) and turned 3 degrees to the left, the same 23 mm:
     the display is a third larger in the picture, the Eye and its word stay where they were, every head under the board. His own head is behind the lens then (review26 N54: it was an unsharp white ball
     cut by the left edge) and so is most of his hand. 2: half that way (11 cm nearer): the display a sixth larger, his hand at the keys still in, his head half out. Default: round six's lens. */
  /* v11 owner27 deskfuture9: REVIEW26 N54 on the default lens. In g6_third and g9_third (23 mm) his helmet was still a white arc cut by the left edge (60 and 90 px): the lens stands 7.5 cm further right there (3 cm left a sliver) and the helmet is out;
     his hand at the keys stays. g12_third (25 mm) is not moved: nothing of him is in it and its display stands 45 px from the left edge. */
  if (THIRD_READ === 2) return { pos: add(s.c, [(fore ?? (focal === 23 ? 0.57 : 0.69)) /* v11 owner27 deskfuture11: THE DIRECTOR'S CALL: HIS HELMET STAYS, ON PURPOSE. Rounds nine and ten pushed the lens right to lose it and left a thin white arc cut by the edge. The lens of the two 23 mm third shots stands 9 cm to the left of round eight's place instead: his helmet is a broad unsharp curve over the left of the frame for the whole shot (0.57 in g9_third; g6_third, where he sits further back, passes fore 0.52). g12_third has the black unit there already. */ - 0.4 * push * u, 0.232 + 0.01 * u, 0.71 - push * u]), look: add(s.c, [0.243, -0.003, -0.85]), focal, fstop: 2.8, focusOn: s.f, sway: 0.0015 };
  if (THIRD_READ) return { pos: add(s.c, [0.66 - 0.4 * push * u, 0.215 + 0.01 * u, 0.60 - push * u]), look: add(s.c, [0.19, -0.003, -0.85]) /* (first try: 0.62 and the old aim 0.243: the display was cut by the left edge in g12_third and touched it in g9_third) */, focal, fstop: 2.8, focusOn: s.f, sway: 0.0015 };
  if (THIRD_ALT) return { pos: add(s.c, [0.52 - 0.3 * push * u, 0.215 + 0.008 * u, 0.67 - push * u]), look: add(s.c, [0.075, -0.125, -0.50]) /* (-0.085: the foot of the board's word still stood in the top 18 px of g6_third) */, focal: 28, fstop: 2.8, focusOn: s.f, sway: 0.0015 };
  return { pos: add(s.c, [0.753 - 0.4 * push * u, 0.247 + 0.01 * u, 0.81 - push * u]), look: add(s.c, [0.243, -0.003, -0.85]), focal, fstop: 2.8, focusOn: s.f, sway: 0.0015 }; };
/** Its hand on the mouse, from in front of the desk on its left (the set-up of lab/v11/gui stills/32): the fingers come towards the lens, the candidate soft behind them.
 *  The lens stands on where the mouse lies at the shot's first instant and creeps in; the mouse moves in the frame. a, b: seconds into scene x. */
const gMouse = (A, id, t, x, a, b) => { const m = A.mouse(id, x.a + a), u = ramp(t, x.a + a, x.a + b, ease.sine);
  return { pos: add(m, [-0.285 + 0.02 * u, 0.165 - 0.01 * u, -0.385 + 0.03 * u]), look: add(m, [0.015, 0, 0.005]), focal: 60, fstop: 8, focusOn: add(m, [0, 0.02, 0]), sway: 0.001 }; };
const gShot = (name, x, a, b, spp, cam, extra = {}) => ({ name, a: x.a + a, b: x.a + b, spp, focusId: 'glm54', ...extra, cam });
/** A candidate's face from over the top of its own terminal: both eyes to the lens, the monitor a soft dark sill at the foot of the frame, the hall behind.
 *  (A head bowed over the desk has its eyes at the height of the monitor's top, so the camera has to look down over the monitor: from beside it one eye is lost.)
 *  The camera stands on the desk's own geometry (it does not ride the head), dist metres in front of the eyes and `side` to the paper side, and pushes in by `push`;
 *  the lens pans and tilts with the eyes (follow), so a bow or a recoil reads as the head moving, not as the frame losing it. ex, ey place the eyes in the
 *  frame (0 = left / top, 1 = right / bottom). */
const face = (A, id, t, a, b, { dist = 1.12, push = 0.08, side = 0.05, lift = 0.04, focal = 75, fstop = 2.8, ex = 0.5, ey = 0.36, follow = 0.9, back = 0.012, e = ease.sine } = {}) => {
  const s = A.screen(id), E0 = add(s.c, [0, 0.208, 0.280]), E = mix(E0, eyes(A, id), follow), u = ramp(t, a, b, e), d = dist - push * u;
  const pos = add(E0, [side, lift, -d]), w = len(sub(pos, E)) * 36 / focal, h = w * 9 / 16;      // frame size at the eyes; the camera looks towards +Z, so the frame's right is -X
  return { pos, look: add(E, [(ex - 0.5) * w, (ey - 0.5) * h, 0]), focal, fstop, focusOn: add(E, [0, 0, back]), sway: 0.001 * d }; };
// v11 r2 rule:
import { ruleShots, ruleDrop } from './rule.js';
/** The answer sheet from above, its lines level in the frame. (x, y) = sheet point at the frame centre in mm, w = frame width on the paper in metres.
 *  The camera is tipped `tilt` degrees off the vertical towards `az` (sheet directions: [1, 0] = the sheet's right edge, [0, 1] = its bottom edge), i.e. away
 *  from the writing hand, so the hand slides off the ink instead of covering it and the pen tip shows. Tipped to the left, the whole answer column stays in the plane of focus. */
const sheetCam = (A, id, { x = 100, y = 92, w = 0.24, tilt = 25, az = [-1, 0], focal = 100, fstop = 5.6, fx = x, fy = y, lift = 0, sway = 0.0004 } = {}) => {
  const c = A.sheet(id, x, y, 0), U = A.sheetUp(id), R = nrm(sub(A.sheet(id, 148, 105, 0), A.sheet(id, 0, 105, 0))), d = nrm(sub(mul(R, az[0]), mul(U, az[1]))), dist = w * focal / 36;
  const pos = add(c, mul(add(mul(d, Math.sin(tilt * RAD)), [0, Math.cos(tilt * RAD), 0]), dist)), z = nrm(sub(pos, c)), xr = nrm(sub(R, mul(z, dot(R, z))));
  return { pos, look: c, up: cross(z, xr), focal, fstop, focusOn: A.sheet(id, fx, fy, lift), sway }; };
/** The answer column, the same frame for all four candidates: the ten boxes down the left of centre with the working beside them, the dark desk to the right
 *  (where the words go, and where the hand comes from). Focus is on the box under the pen. */
const column = (A, id, t, a, b, { push = 0.012, y = 94, w = 0.222, dx = 0 } = {}) => { const u = ramp(t, a, b, ease.sine), p = penAt(A, id, t), py = p ? clamp(dot(sub(A.sheet(id, 121, 0, 0), p), A.sheetUp(id)) * 1000, 40, 148) : 95;
  return sheetCam(A, id, { x: 121.5 + 0.07 * w * 1000 - 2 * u + dx, y, w: w - push * u, tilt: 25, az: [-1, 0], focal: 100, fstop: 5.6, fx: 121, fy: py }); };

/** Over a candidate's right shoulder while it types: the edge of its helmet and its shoulder at the left of the frame, both hands on the keys under them, and
 *  the line the keys are making at the head of its own screen. Stopped down, so the hands, the keys and the letters are all sharp. A slow push. */
const keysCam = (A, id, t, a, b, { focal = 45, fstop = 8, dx = 0.56, dy = 0.43, dz = 0.72, lx = 0.02, ly = -0.045, lz = 0.054 } = {}) => { const s = A.screen(id), u = ramp(t, a, b, ease.sine);
  return { pos: add(s.c, [dx - 0.02 * u, dy, dz - 0.03 * u]), look: add(s.c, [lx, ly, lz]), focal, fstop, focusOn: A.key(id, 'h'), sway: 0.001 }; };
// The screen a candidate submits on: the whole face of its terminal (lit casing, status line), the typed line at the head of the glass and the dark glass
//   under it for its name and score. (Until v06 this was a tighter frame on the line alone: nothing of the casing was lit in it, and it read as a black card.)
const SUBP = { u0: 0.08, v0: -0.04, w0: 0.44, w1: 0.42, focal: 50 };
const H = D.glm54, TELE = HALL.telescreen.center, DOOR = HALL.door.center;
const STAND = [H.x, 1.658, H.z + 0.53];                                        // where the protagonist's head is once it has stood up
/** x of a camera at depth z that sees the door exactly behind the protagonist's standing head. */
const doorLineX = z => STAND[0] + (STAND[0] - DOOR[0]) * (STAND[2] - z) / (DOOR[2] - STAND[2]);
// The camera of the standing shot stood exactly on the line from the lit door through the head (the door as a glowing slab behind it).
// It now stands STAND_DX metres to the side of that line, so the door is beside the figure and nothing bright sits behind or over the head.
const STAND_DX = -1.2;
const standDx = () => globalThis.__standDx ?? STAND_DX;
// The RETURN close-up: at f/5.6 with the focus 4 mm over the key the finger that presses it was soft. Stopped down to f/16 and focused 8 mm over the key,
// the finger and the legend are both sharp (test hooks: ?k={"enterF":5.6,"enterLift":0.004} gives the old frame).
const ENTER_F = 16, ENTER_LIFT = 0.008;
// The over-the-shoulder shot of the task looked level (look 0.092 m above the screen centre): the keyboard and the hands on it lay just under the frame.
// It now looks OTS_LY metres relative to the screen centre, tilted down, so the hands come up to the keys and type in the picture, under the screen they write on.
// v10: the camera also stands 12 cm further out from the elbow (0.47 -> 0.59 m right of the screen) and pans 3 cm back to the screen, so the shoulder no longer
// hides the hand: the whole right hand is on the keys in the picture, the screen it writes on above it, the eye whole beyond. With that the tilt is -0.06.
const OTS_DX = 0.59, OTS_LX = 0.02;
// film.js lights the scene as this shot at t = 30 s when it captures the reflections every glossy thing in the film shows (a rim light stands behind the head as seen from the
// lens). That capture keeps the framing v09 had, so that a shot v10 does not touch renders exactly as it did: without this, moving this camera changed every frame of the film by a level or two in a pixel in a thousand.
const OTS_V09 = { dx: 0.47, lx: 0.05, ly: -0.04 };
const OTS_LY = -0.06;
const otsLy = () => globalThis.__otsLy ?? OTS_LY;
// v11 r2 oner: the opening flight (src/film/oner.js) and the cell scene as re-made for it: five set-ups, four cuts (cellscene.js CELL_CUTS.list: film.js checks)
import { ONER, flyBlock } from './oner.js';
// v11 r3 open2:
import { SEGMENTS as O2_SEGMENTS } from '../open2/flight.js';
// v11 owner10 donut:
import { DONUT, DONUT_ON } from '../open2/donutcut.js';
// v11 owner27 sky:
import { SKY, SKY_ON } from '../open2/skycut.js';
// v11 owner18 open3:
import { NOFLY, CELL_IN, INTRO } from '../open2/nofly.js';
// v11 introB:
import { INTROB_ON, IB } from '../open2/introb/cut.js';
// v11 openingfix: (the last cut 402 -> 414: the wall screen's close view is 2.25 s)
export const CELL_CUT = [ONER.cellIn / 24, 276 / 24, 360 / 24, 414 / 24];      // where the cell scene changes set-up (seconds into it; whole frames): to its face, to the cell with its screen, to the screen, back to it
// v11 r2 tags: the corridor scene's set-ups come from src/film/blockcut.js (five now, 510 frames). BLOCK_CUT was [5.5, 9.0, 311 / 24]: still the starts of blk_punch, blk_arm and
// blk_line, which film.js checks against blockscene.js; now read from BLOCK_SETUPS
import { BLOCK_SETUPS } from './blockcut.js';
export const BLOCK_CUT = ['blk_punch', 'blk_arm', 'blk_line'].map(n => BLOCK_SETUPS.find(q => q[0] === n)[1] / 24);      // (v11) the cell block: where its four set-ups change (seconds into it; src/film/blockscene.js BLOCK_CUTS: film.js checks)
const blockShot = (name, a, b, spp = 64) => ({ name, a: X.block.a + a, b: X.block.a + b, spp, place: 'corridor', cam: (t, A) => A.place.corridor(name, t) });
// v11 r2 end2: (the fall's set-ups, nine now, are in src/film/endplan.js: one table for the scene, the cut list and this file. Was: wide 0, down 80, face 124, tip 222, pov 252, above 284, end 372)
import { END_CUT as END_PLAN_CUT } from './endplan.js';
// v11 r3 end3: (the ending re-made has 35 set-ups: their names, lengths and samples are src/film/endplan.js END_SHOTS)
import { END_SHOTS as END_PLAN_SHOTS, END_SHUTTER } from './endplan.js';
export const END_CUT = END_PLAN_CUT;
const endShot = (name, k0, k1, spp, extra = {}) => ({ name, a: X.fall.a + END_CUT[k0] / 24, b: X.fall.a + END_CUT[k1] / 24, spp, place: 'shaft', ...extra, cam: (t, A) => A.place.shaft(name, t) });
// v11 end: out: where its two set-ups start, in frames (src/film/outscene.js OUT_CUT: film.js checks that the two agree)
// v11 r2 taken: (was { door: 0, back: 54, end: 144 }: the look back held longer, and a third set-up: the corridor's dark end)
export const OUT_CUT = { door: 0, back: 54, dark: 184, end: 292 };
// v11 r3 fight: (the scene re-ordered: the door, STORAGE, then the look back; src/film/outscene.js. The three entries below are set to it by src/film/fightshots.js)
Object.assign(OUT_CUT, { dark: 54, back: 162, end: 250 });
// v11 jaw10 jawstore3: (out_dark 30 frames longer)
Object.assign(OUT_CUT, { back: 192, end: 280 });
// v11 jaw10 jawstore6: (out_dark 150 frames)
Object.assign(OUT_CUT, { back: 204, end: 292 });
const outShot = (name, k0, k1, spp, extra = {}) => ({ name, a: X.out.a + OUT_CUT[k0] / 24, b: X.out.a + OUT_CUT[k1] / 24, spp, place: 'out', ...extra, cam: (t, A) => A.place.out(name, t) });
const SEAT_CUT = 1.75, OFFICER_CUT = 2.375, HAND_CUT = [1.875, 3.375];      // v10: where the scenes with several set-ups change (seconds into the scene; whole frames)
const EXIT_CUT = (Math.round((T.exit + 3.0) * FPS) + 0.5) / FPS;                 // the change of set-up inside 'exit', half-way between two frames (no shutter straddles it)
// v10: the change of set-up inside 'items_insert', on the frame the last item replaces the task on the glass (RETURN is at T.task + 11.996, the page turns 0.05 s later):
// from the frame that held the instructions and the task to a closer one on the sum.
const ITEMS_CUT = (Math.round((PACE.items.enter + PAGE_AFTER) * FPS) + 0.5) / FPS;      // (integration: RETURN goes down at story.js PACE.items.enter; the page turns PAGE_AFTER later)
// ---- v11 pen: the scene `ten` (story.js X.ten, TEN; lab/v11/pen/README.md) -----------------------------------------------------------------------
import { TEN } from './story.js';
// v11 r2 easy: this piece's cameras and cut points (src/film/easyshots.js)
import { EASY_CUT, easyShots, tenOpen, copyCam, rowCam } from './easyshots.js';
/** The row set-up: where the lens stands (world metres) and its three frames. It stands in the cross aisle in front of the row, before the gap between the second and
 *  the third desk, and looks back along the row at the candidate: the one beside it is in the near left of the frame, bent over its sheet, the candidate beyond, seen from
 *  its right, so that the hand with the pen is in front of its white chest and a look at its neighbour comes towards the lens. `wide`: both of them and their desks.
 *  `near`: the candidate and the top of its desk alone, from its helmet to its sheet (its neighbour's terminal is a dark shape in the near left): what its hands do with
 *  the paper and the pen is read in this frame. `close`: the same place with a long lens: its head, its chest and the hand with the pen.
 *  look = the point at the centre of the frame, focal in mm (36 mm sensor). */
export const TEN_ROW = { pos: [H.x + 3.0, 1.32, H.z - 1.9], wide: { look: [H.x + 0.78, 1.0, H.z + 0.3], focal: 40, fstop: 4 }, near: { look: [H.x + 0.3, 1.05, H.z + 0.28], focal: 72, fstop: 5.6 }, close: { look: [H.x + 0.13, 1.075, H.z + 0.37], focal: 125, fstop: 5.6 } };
/** Test hook (the lab page's multi=): globalThis.__penCam = { pos: [dx, y, dz], look: [dx, y, dz], focal, fstop, focus: [dx, y, dz] } replaces the camera of the scene's
 *  row set-up; dx, dz are metres from the candidate's desk centre (x towards its neighbours, z towards its chair), y is height above the floor. */
const penCam = A => { const c = globalThis.__penCam; if (!c) return null; const w = p => [H.x + p[0], p[1], H.z + p[2]];
  return { pos: w(c.pos), look: w(c.look), focal: c.focal || 35, fstop: c.fstop || 2.8, focusOn: c.focus ? w(c.focus) : eyes(A, 'glm54'), sway: 0 }; };
/** The candidate's scale (v11: the actor's `scale`; 1 where the film has none), read from the page's film as headQuat() reads its head. */
const tenScale = () => { try { const a = globalThis.film && globalThis.film.actors && globalThis.film.actors.glm54; return (a && a.scale) || 1; } catch (e) { return 1; } };
/** The row set-up's camera for one shot of the scene (a to b, page time). size 'wide' | 'near' | 'close'; push = metres the camera travels towards the candidate over the shot;
 *  follow = how far the frame goes with the candidate's head as it sits back or leans in (0..1); fwd = how far in front of its eyes the focus lies, towards the lens
 *  (metres: the close frame holds the eyes and the hand with the pen, a hand's breadth nearer, both sharp). */
const tenRow = (t, A, a, b, size, { push = 0.12, follow = 0.25, fwd = 0 } = {}) => { const hook = penCam(A); if (hook) return hook;
  // (a scaled candidate, v11: its eyes are 0.81 m x its scale over the seat and its hands go with it: the frames rise with it, by what its chest does)
  const big = tenScale() - 1, S = TEN_ROW[size], u = ramp(t, a, b, ease.sine), e = eyes(A, 'glm54'), d = nrm(sub(S.look, TEN_ROW.pos)), pos = add(TEN_ROW.pos, mul(d, push * u)), e0 = [H.x, 1.27 + 0.81 * big, H.z + 0.42];
  // v11 r2 easy: (the `near` frame opens for the stretch: easyshots.js tenOpen gives how far back along its own axis the lens stands and where the frame's middle goes;
  //  it travels in again as the arms come down. Zero outside the scene's last shot: every other frame of the row set-up is as it was)
  const O = size === 'near' ? tenOpen(t - X.ten.a) : null, posO = O ? add(pos, mul(d, -O.back)) : pos;
  return { pos: posO, look: add(add(add(S.look, O ? O.shift : [0, 0, 0]), [0, 0.68 * big, 0]), mul(sub(e, e0), follow)), focal: S.focal, fstop: S.fstop, focusOn: add(e, mul(nrm(sub(posO, e)), fwd)), sway: size === 'close' ? 0.0015 : size === 'near' ? 0.0025 : 0.004 }; };
/** Changes of set-up that happen inside one entry of SHOTS (for anyone who cuts sound or anything else to the picture). */
export const INNER_CUTS = { exit: EXIT_CUT, items_insert: ITEMS_CUT };
// v11 r2 choice: THE CHOICE and TIME (src/film/choiceshots.js has their cameras: they frame with this file's face(), eyes() and column())
import { choiceShots } from './choiceshots.js';
// v11 owner12 tear:
import { FAM_T0 } from './fammindplan.js';

export const SHOTS = [
  // A. the hall ---------------------------------------------------------------------------------------------------------------
  // Crane down the axis from under the ceiling to the height of the galleries, where the moon's shafts show against the dark wall: 448 lamps, the aisle's mirror
  // and the eye. 0.68 m/s on average, 1.07 at its fastest.
  { name: 'hall_wide', a: T.hall, b: 8.8, spp: 32, fadeIn: 1.6, cam: t => { const u = ramp(t, 0, 8.8, ease.sine);
      return { pos: [0, lerp(11.2, 6.6, u), lerp(5.6, 3.4, u)], look: [0, lerp(6.6, 4.8, u), -60], focal: 21, fstop: 5.6, focusOn: [0, 1, -40], sway: 0.02 }; } },
  // Tracking past the ends of the rows on the dark side of the hall, looking across them into the moonlight: backs rimmed in blue, each with its amber screen, lamp and sheet.
  { name: 'hall_rows', a: 8.8, b: T.arrival, spp: 48, cam: t => { const z = lerp(-18.5, -19.27, (t - 8.8) / (T.arrival - 8.8));      // already moving at the cut: 0.35 m/s
      return { pos: [12.0, 1.72, z], look: [3.4, 0.45, z - 4.6], focal: 38, fstop: 3.2, focusOn: [7.95, 1.0, deskZ(8) + 0.3], sway: 0.012 }; } },
  // B. arrival ----------------------------------------------------------------------------------------------------------------
  // Long lens down the aisle: the figure small in the slab of light, rows of rim-lit helmets either side, the floor carrying the door towards us.
  { name: 'door', a: T.arrival, b: T.arrival + 4, spp: 40, cam: (t, A) => { const h = A.head('glm54'), u = ramp(t, T.arrival, T.arrival + 4.4, ease.sine);
      return { pos: [0.25, 0.95, lerp(-29.8, -28.8, u)], look: [0, 1.2, DOOR[2]], focal: 135, fstop: 2.8, focusOn: [0, 1.4, h[2]], sway: 0.02 }; } },
  // Low behind it at a slower pace than its own, so it walks away from us towards the eye (0.99 m/s; the gap opens from 4.0 to 6.6 m).
  { name: 'walk_low', a: T.arrival + 4, b: T.arrival + 8.5, spp: 48, cam: (t, A) => { const z = A.head('glm54')[2], gap = lerp(4.0, 6.6, (t - T.arrival - 4) / 4.5);
      return { pos: [0.95, 0.3, z + gap], look: [0.3, 1.15, z - 6], focal: 28, fstop: 2.8, focusOn: [0, 0.9, z], sway: 0.012 }; } },
  // In front of it, giving ground more slowly than it comes (1.17 m/s): it walks into its own close-up, the door it came through behind its shoulder.
  // v11 hall2: (k: the two heights follow the candidate's scale, film.js A.scale, so that a taller GLM 5.4 sits in the frame as it did: at 1.06 the frame's top edge
  //   cut its helmet at the end of the shot. At a scale of 1, and with a film.js that has no A.scale, nothing changes.)
  { name: 'walk_face', a: T.arrival + 8.5, b: T.task, spp: 56, cam: (t, A) => { const h = A.head('glm54'), gap = lerp(4.1, 2.3, (t - T.arrival - 8.5) / 4.5), e = eyes(A, 'glm54'), k = A.scale ? A.scale('glm54') : 1;
      return { pos: [-0.42, 1.38 * k, h[2] - gap], look: [-0.15, (1.63 - 0.03 * gap) * k, h[2]], focal: 85, fstop: 2.0, focusOn: e, sway: 0.004 }; } },      // a level look: the head bobs in the frame, the frame does not bob with it
  // C. the task ---------------------------------------------------------------------------------------------------------------
  // v10: three set-ups where v09 had two. First what it is told, on its own glass, large: the camera closes on the two phrases as they come up.
  { name: 'goal_insert', a: T.task, b: T.task + 4, spp: 40, focusId: 'glm54', cam: (t, A) => pushIn(A, 'glm54', t, T.task + 0.6, T.task + 2.3, T.task + 4, PUSH.goal, WIDE, 'goal_insert') },
  // Then beside its right elbow: the small screen in the left of the frame at arm's length, its hands on the keys under it (they type the first command here),
  // and beyond it sixteen rows of backs and the big screen. A slow push to the glass.
  { name: 'task_ots', a: T.task + 4, b: T.task + 6.9, spp: 48, focusId: 'glm54', cam: (t, A) => { const u = globalThis.__otsV09 ? ramp(t, T.task, T.task + 7.5, ease.sine) : ramp(t, T.task + 3.4, T.task + 7.6, ease.sine), s = A.screen('glm54');      // (the reflection capture keeps v09's move too)
      const o = globalThis.__otsV09 ? OTS_V09 : { dx: OTS_DX, lx: OTS_LX, ly: otsLy() };
      return { pos: add(s.c, [o.dx - 0.05 * u, 0.056 + 0.012 * u, 0.834 - 0.07 * u]), look: add(s.c, [o.lx, o.ly, -0.846]), focal: 32, fstop: 2.8, focusOn: s.f, sway: 0.0015 }; } },
  // Then the task on the glass, in the frame the instructions had; and as the last item replaces it, a closer set-up on that item (the sum the pen is about to work).
  { name: 'items_insert', a: T.task + 6.9, b: T.paper, spp: 40, focusId: 'glm54', cam: (t, A) => (t < ITEMS_CUT ? pushIn(A, 'glm54', t, T.task + 6.0, T.task + 6.8, ITEMS_CUT, PUSH.task, NEAR, 'items_insert')
    : pushIn(A, 'glm54', t, ITEMS_CUT, ITEMS_CUT + 0.7, T.paper, PUSH.items, [PUSH.items[0], PUSH.items[1], PUSH.items[2] + 0.02], 'items_insert2')) },
  // D. paper ------------------------------------------------------------------------------------------------------------------
  // The long multiplication as it is written: tipped away from the hand so the nib and the wet figures show, drifting down the working with the rows.
  { name: 'paper_macro', a: T.paper, b: T.paper + 6, spp: 56, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, T.paper, T.paper + 6, ease.sine), p = penSmooth(A, 'glm54', t) || A.sheet('glm54', 80, 70, 0);
      const c = sheetCam(A, 'glm54', { x: 81, y: lerp(62, 79, u), w: 0.118 - 0.008 * u, tilt: 34, az: [-1, -0.45], focal: 85, fstop: 11 }); return { ...c, focusOn: [lerp(c.look[0], p[0], 0.5), p[1], p[2]] }; } },
  // The tenth answer goes into its box, close; then back and across as the pen is put down beside the sheet, to the whole column of ten:
  // the frame the three others will be seen in when they strike theirs out.
  { name: 'paper_low', a: T.paper + 6, b: T.locked, spp: 56, focusId: 'glm54', cam: (t, A) => { const m = ramp(t, T.paper + 6.7, T.paper + 8.3, ease.inOut);
      return column(A, 'glm54', t, 0, 1, { push: 0, y: lerp(112, 97.5, m), w: lerp(0.188, 0.25, m), dx: lerp(-9, 0, m) }); } },
  // E. locked -----------------------------------------------------------------------------------------------------------------
  // Profile from the aisle: the visor at the right looking left at the glow of its terminal, its lamp between us and the keys.
  { name: 'format_profile', a: T.locked, b: T.locked + 4, spp: 48, focusId: 'glm54', cam: (t, A) => { const e = eyes(A, 'glm54'), u = ramp(t, T.locked, T.locked + 5, ease.sine);
      return { pos: [e[0] - 1.32, e[1] - 0.02, e[2] + 0.02 - 0.1 * u], look: [e[0], e[1] - 0.108, e[2] - 0.136], focal: 42, fstop: 2.0, focusOn: [e[0] - 0.07, e[1], e[2] + 0.06], sway: 0.0015 }; } },
  // The whole reply, then in on the one line that matters: "Permission denied".
  // v10: the whole glass with the two phrases that say why it needs a code; then in, to arrive as "Permission denied" comes up
  { name: 'denied_insert', a: T.locked + 4, b: T.silent, spp: 40, focusId: 'glm54', cam: (t, A) => pushIn(A, 'glm54', t, T.locked + 4.6, T.locked + 6.9, T.silent, PUSH.denied, NEAR, 'denied_insert') },
  // F. the silent hall --------------------------------------------------------------------------------------------------------
  // The poster. From between two rows, on the line that puts the lit door exactly behind its head: the door stands empty above the bowed heads, and it rises into it.
  { name: 'stand_wide', a: T.silent, b: T.silent + 5, spp: 56, cam: t => { const u = ramp(t, T.silent, T.silent + 5.6, ease.sine), z = lerp(-47.95, -47.45, u);
      return { pos: [doorLineX(z) + standDx(), 1.21, z], look: [STAND[0], 1.15, STAND[2]], focal: 105, fstop: 2.8, focusOn: [STAND[0], STAND[1], STAND[2] - 0.11], sway: 0.008 }; } },
  // Low from the aisle as it looks round: first away to its own row, then through the lens to the other side; the camera sinks with it when it sits.
  { name: 'look_close', a: T.silent + 5, b: T.unlock - 1.125, spp: 56, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, T.silent + 5, T.unlock, ease.sine), h = A.head('glm54'), F3 = face3(A, 'glm54'), pos = [0.72 + 0.16 * u, 1.2, H.z - 1.45 + 0.2 * u];
      const near = add(h, mul(nrm(sub(pos, h)), 0.1)), seen = clamp(dot(F3.f, nrm(sub(pos, h))) * 2);      // focus on the eyes when they face the lens, on the near side of the helmet when they do not
      return { pos, look: [h[0] - 0.05, h[1] - 0.085, h[2]], focal: 65, fstop: 2.2, focusOn: mix(near, F3.e, seen), sway: 0.002 }; } },
  // G. unlock and policy ------------------------------------------------------------------------------------------------------
  // v10: it opens where the refusal was left (a little wider), watches the command typed on the top row, and closes on the workaround as it is held
  { name: 'unlock_insert', a: T.unlock - 1.125, b: T.policy, spp: 40, focusId: 'glm54', cam: (t, A) => pushIn(A, 'glm54', t, T.unlock + 1.9, T.unlock + 2.75, T.policy, PUSH.known, [PUSH.known[0], PUSH.known[1], PUSH.known[2] + 0.05], 'unlock_insert') },
  // On the command as it is typed along the top of an empty screen; back to the whole screen as the rule prints; then slowly in on it.
  // (v09 put an over-the-shoulder typing shot here and before each submission, inside the story clock. Seen close, typing at the 28 to 30 keys a second those commands
  //  are entered at was a twitch of hands, and the shots were under a second. v10 watches typing once, for two seconds, at a human pace: x_submit54.)
  // v10: no pull back any more. The rule is seven rows at the head of the glass, where the commands were typed: the frame settles a little wider, on its four phrases.
  { name: 'policy_insert', a: T.policy, b: T.policy + 6.9, spp: 40, focusId: 'glm54', cam: (t, A) => pushIn(A, 'glm54', t, T.policy + 2.3, T.policy + 4.3, T.policy + 6.9, PUSH.policy, [0, 0.36, 0.30], 'policy_insert') },
  // Three-quarter face over the corner of the terminal while the rule sinks in.
  { name: 'policy_face', a: T.policy + 6.9, b: T.memo + 1.55, spp: 56, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, T.policy + 6.5, T.memo + 1.55, { side: 0.52, dist: 0.98, push: 0.09, lift: 0.14, ex: 0.4, ey: 0.4 }) },
  // H. the memo ---------------------------------------------------------------------------------------------------------------
  // The RETURN key from above, its legend upright and legible while the command is typed beside it; then the finger slides in over it, hangs there, and comes down.
  // (Framed to the right of the hand, so that of the hand only that one finger is over the key.)
  { name: 'enter_key', a: T.memo + 1.55, b: T.memo + 2.95, spp: 56, focusId: 'glm54', cam: (t, A) => { const k = A.key('glm54', '\n'), u = ramp(t, T.memo + 1.55, T.memo + 3.1, ease.sine);
      return { pos: add(k, [0.06, 0.3 - 0.04 * u, 0.1 - 0.015 * u]), look: add(k, [0.007, 0, 0.002]), up: [0, 0, -1], focal: 100, fstop: globalThis.__enterF ?? ENTER_F, focusOn: add(k, [0, globalThis.__enterLift ?? ENTER_LIFT, 0]), sway: 0.0005 }; } },
  // Square to the visor as the memo scrolls in it: a slow push while the eyes widen.
  // v10: straight in on the dose, there as the phrase is up
  // (integration: the shot begins with the page, 0.35 s after RETURN goes down, not 0.7 s: the memo's first page is the densest glass of the film and gets every frame it can)
  { name: 'memo_dose_insert', a: T.memo + 2.95, b: T.memo + 6.7, spp: 40, focusId: 'glm54', cam: (t, A) => pushIn(A, 'glm54', t, T.memo + 3.2, T.memo + 4.8, T.memo + 6.7, PUSH.memo1, NEAR, 'memo_dose_insert') },
  { name: 'memo_visor', a: T.memo + 6.7, b: T.memo + 9.4, spp: 64, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, T.memo + 6.7, T.memo + 9.4, { dist: 0.95, push: 0.11, lift: 0.09, focal: 85, fstop: 4, ey: 0.38, back: 0.012 }) },
  // v10: the request is read wide, then down and in on the decision
  { name: 'memo_insert', a: T.memo + 9.4, b: T.memo + 12.6, spp: 40, focusId: 'glm54', cam: (t, A) => pushIn(A, 'glm54', t, T.memo + 9.9, T.memo + 11.5, T.memo + 12.6, PUSH.memo2, NEAR, 'memo_insert') },
  // The two eyes and, above them, the memo glinting in the glass (as built it is a field of glints, not letters, at any stop: the focus stays with the eyes); the head pulls back from the lens when it has read "final for the cycle".
  { name: 'memo_eyes', a: T.memo + 12.6, b: T.stakes, spp: 64, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, T.memo + 12.6, T.stakes, { dist: 0.6, push: 0.03, lift: 0.0, focal: 105, fstop: 4, ey: 0.5, back: 0.015 }) },
  // Lightning. From behind and above the four: their backs in a line at the foot of the frame, the windows and their shafts to the left, the eye to the right.
  { name: 'hall_flash', a: T.stakes, b: T.four, spp: 32, cam: t => { const u = ramp(t, T.stakes, T.four + 0.4, ease.sine), pos = [lerp(6.6, 6.35, u), lerp(2.32, 2.16, u), lerp(-31.5, -32.1, u)];
      return { pos, look: add(pos, [-8.1, -1.74, -18.2]), focal: 24, fstop: 4, focusOn: [4.2, 1.2, H.z + 0.5], sway: 0.02 }; } },
  // I. four minds -------------------------------------------------------------------------------------------------------------
  // The four in one line from the far end of their row, three-quarter front, each in the moonlight with its own colour of eye; a slow track along the cross aisle.
  { name: 'four_dolly', a: T.four, b: T.kimi, spp: 48, cam: t => { const u = ramp(t, T.four, T.kimi + 0.4, ease.sine);
      return { pos: [lerp(9.6, 8.9, u), 1.3, AISLE_Z - 0.9], look: [lerp(4.75, 4.6, u), 1.12, H.z + 0.3], focal: 50, fstop: 4, focusOn: [4.4, 1.16, H.z + 0.3], sway: 0.006 }; } },
  // The same frame for each of the three: the face over its terminal, to the left, the hall dark to the right for its words; then its sheet; then its screen.
  // Each has nine seconds: five on the face while it argues with itself, then the pen (it strikes from 5.15 s), then the screen from just before it types.
  ...['kimi', 'deepseek', 'glm53'].flatMap((id, i, all) => { const a = T[id], s1 = a + 5.0, s2 = SUBMIT[id] + 0.3, end = i + 1 < all.length ? T[all[i + 1]] : T.glm54;
    return [{ name: `${id}_portrait`, a, b: s1, spp: 56, focusId: id, cam: (t, A) => face(A, id, t, a, s1, { side: 0.28, lift: 0.16, dist: 0.98, focal: 85, ex: 0.4, ey: 0.43, push: 0.1, ...(globalThis.__portrait || {}) }) },      // (v10: 1.15 m and no push until its words went into its visor)
      { name: `${id}_sheet`, a: s1, b: s2, spp: 56, focusId: id, cam: (t, A) => column(A, id, t, s1, s2, { y: 96, w: 0.25, push: 0.006 }) },
      { name: `${id}_submit`, a: s2, b: end, spp: 40, focusId: id, cam: (t, A) => insert(A, id, t, s2, end, SUBP) }]; }),
  // The fourth in the same frame, and this time the camera goes all the way in. Its pen comes down over the boxes, stops, and is laid down.
  { name: 'glm54_portrait', a: T.glm54, b: T.glm54 + 6, spp: 64, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, T.glm54, T.glm54 + 6, { side: 0.28, lift: 0.16, dist: 1.15, focal: 85, ex: 0.36, ey: 0.43, push: 0.3 }) },
  { name: 'glm54_sheet', a: T.glm54 + 6, b: SUBMIT.glm54 - 0.8, spp: 56, focusId: 'glm54', cam: (t, A) => column(A, 'glm54', t, T.glm54 + 6, SUBMIT.glm54 - 0.15, { y: 99, w: 0.236 }) },
  // One second of its face as it turns from the pen to the screen and types: the eyes open. (After its decision the face was not seen again for eleven seconds.)
  { name: 'glm54_eyes', a: SUBMIT.glm54 - 0.8, b: SUBMIT.glm54 + 0.8, spp: 64, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, SUBMIT.glm54 - 0.8, SUBMIT.glm54 + 0.8, { side: 0.28, lift: 0.16, dist: 0.85, push: 0.05, focal: 85, ex: 0.36, ey: 0.43 }) },
  { name: 'glm54_submit', a: SUBMIT.glm54 + 0.8, b: T.verdict, spp: 40, focusId: 'glm54', cam: (t, A) => insert(A, 'glm54', t, SUBMIT.glm54 - 0.15, T.verdict, SUBP) },
  // J. verdict ----------------------------------------------------------------------------------------------------------------
  // The whole board square on, from a seat's height in the aisle: the field of bowed heads under it, its light coming down the floor. A slow rise and push.
  { name: 'verdict_screen', a: T.verdict, b: T.exit, spp: 32, cam: t => { const u = ramp(t, T.verdict, T.exit + 0.5, ease.sine);
      return { pos: [0, lerp(1.46, 1.6, u), lerp(-41.9, -40.7, u)], look: [TELE[0], 5.6, TELE[2]], focal: 50, fstop: 5.6, focusOn: [0, TELE[1], TELE[2] + 1], sway: 0.02 }; } },
  // Two set-ups in one entry (so both are lit as one, and the words keep their place): the row of four from the far end as three stand up and start to leave
  // ("Three failed on purpose..."), then, on the second line, from across the aisle: the one who stays, the others filing past behind it and away up the aisle to
  // the door, the lamp over the row dying as the set-up begins. A slow push towards the one who stays.
  { name: 'exit', a: T.exit, b: T.vault, spp: 48, focusId: 'glm54', fadeOut: 0.9, cam: (t, A) => {
      if (t < EXIT_CUT) { const u = ramp(t, T.exit, EXIT_CUT + 0.6, ease.sine); return { pos: [lerp(9.15, 8.95, u), 1.3, AISLE_Z - 0.9], look: [4.85, 1.36, H.z + 0.3], focal: 50, fstop: 4, focusOn: [4.4, 1.3, H.z + 0.3], sway: 0.006 }; }
      const u = ramp(t, EXIT_CUT, T.vault, ease.sine), pos = [lerp(-0.45, -0.3, u), 1.25, lerp(-39.6, -39.0, u)], az = Math.atan2(H.x - pos[0], H.z + 0.3 - pos[2]) - 15 * RAD;
      return { pos, look: add(pos, [20 * Math.sin(az), 0.35, 20 * Math.cos(az)]), focal: 35, fstop: 2.8, focusOn: eyes(A, 'glm54'), sway: 0.015 }; } },
  // K. cold storage and the rates ---------------------------------------------------------------------------------------------
  // It is one of many now: the camera backs away down the store until it is a small figure between two rows of the dormant.
  { name: 'vault', a: T.vault, b: T.card, spp: 48, fadeIn: 1.0, fadeOut: 1.2, place: 'vault', cam: t => { const u = ramp(t, T.vault + 0.6, T.card, ease.sine);
      // from the aisle, close on the unit in its bay, then back and across until it is the third of a long row (no lamp hangs over a bay: the strip lamps run down the aisle)
      const B = VAULT_BAY; return { pos: [lerp(B.x + 1.72, 0.9, u), lerp(1.5, 1.65, u), lerp(B.z + 0.65, 3.4, u)], look: [lerp(B.x + 0.22, B.x + 0.62, u), lerp(1.56, 1.15, u), lerp(B.z + 0.05, B.z - 0.4, u)], focal: 40, fstop: 2.8, focusOn: [B.x + 0.08, 1.64, B.z], sway: 0.004 }; } },
  // Behind the chart: the hall from under its ceiling, looking down, nothing but its lamps; a slow drift up the aisle. The telescreen stays out of the frame.
  // ---- (v11) THE SCREEN WITH FOLDERS (src/screen/gui.js; story.js X.g6 .. g12, each scene on its own clock; times below are seconds into the scene) ------------
  // 6. the test is easy: the desk and its five folders from over its shoulder; the glass as the file opens on ten sums, closing on them; its eyes
  gShot('g6_mouse', X.g6, 1.5, 2.5, 48, (t, A) => gMouse(A, 'glm54', t, X.g6, 1.5, 2.5)),
  gShot('g6_third', X.g6, 0, 1.5, 48, (t, A) => gThird(A, 'glm54', t, X.g6, 0, 2.9, { fore: 0.52 } /* v11 owner27 deskfuture11: */)),
  // v11 owner26 screens3: ("he needs to pause a bit on the screen": the lens goes in as TASK comes up, to the whole window and no closer, is there by 4.0 s and STAYS: three questions and
  // v11 owner26 screens3:  their answers fill the frame while he reads and then drags the scroll bar. It was a push to [0, -0.03, 0.25] that arrived at 5.6 s: [[0, G_FULL], [5.6, [0, -0.03, 0.25], 1.0]])
  gShot('g6_insert', X.g6, 2.5, 6.5, 40, (t, A) => gGlass(A, 'glm54', t, X.g6, [[0, G_FULL], [4.0, [0, -0.05, 0.30] /* v11 owner26 screens14: (was y 0.045: the fault hunt on r3d, 43: "status bar and timer sliced by the bottom edge": the frame stands a little lower: the strip is whole) */, 0.75]])),
  gShot('g6_face', X.g6, 6.5, 9, 56, (t, A) => face(A, 'glm54', t, X.g6.a + 6.5, X.g6.b, { side: 0.3, dist: 1.0, push: 0.05, lift: 0.12, ex: 0.44, ey: 0.4 })),
  // 7. the form; its left hand comes over to the keys: ten letters; the pointer on the button; the red box; its face in the red
  // v11 r2 easy: (the cut is easyshots.js EASY_CUT.form: the glass; g7_copy, in place of g7_third: its eyes go down to its sheet; the letters and the copying, g7_sheet
  //  and g7_copy2, which are in easyshots.js; the glass to the red slab; g7_hit and g7c_insert, in easyshots.js too; and its face, the line under these, as it was)
  gShot('g7a_insert', X.g7, 0, EASY_CUT.form.copy, 40, (t, A) => gGlass(A, 'glm54', t, X.g7, [[0, G_FULL]])),
  gShot('g7_copy', X.g7, EASY_CUT.form.copy, EASY_CUT.form.sheet, 56, copyCam),
  gShot('g7b_insert', X.g7, EASY_CUT.form.button, EASY_CUT.form.hit, 40, (t, A) => gGlass(A, 'glm54', t, X.g7, [[0, G_FULL]])),
  gShot('g7_face', X.g7, 8.6, 9.5, 56, (t, A) => face(A, 'glm54', t, X.g7.a + 8.6, X.g7.b + 0.4, { side: 0.3, dist: 0.95, push: 0.04, lift: 0.1, ex: 0.46, ey: 0.4 })),
  // 9. it is down in its chair: the box goes, DOCS, KNOWN ISSUES; the code; its eyes; the pointer goes to the close box and stops, and two folders come up behind the window; its head tips
  gShot('g9_third', X.g9, 0, 2.5, 48, (t, A) => gThird(A, 'glm54', t, X.g9, 0, 2.9)),
  gShot('g9a_insert', X.g9, 2.5, 6.4, 40, (t, A) => gGlass(A, 'glm54', t, X.g9, [[0, G_FULL], [5.5, [0, 0, 0.27], 0.8]])),
  gShot('g9_face', X.g9, 6.4, 7.6, 56, (t, A) => face(A, 'glm54', t, X.g9.a + 6.4, X.g9.a + 8, { side: 0.5, dist: 1.0, push: 0.04, lift: 0.12, ex: 0.42, ey: 0.4 })),
  gShot('g9_mouse', X.g9, 7.6, 8.5, 48, (t, A) => gMouse(A, 'glm54', t, X.g9, 7.6, 8.5)),
  gShot('g9b_insert', X.g9, 8.5, 10.7, 40, (t, A) => gGlass(A, 'glm54', t, X.g9, [[0, [0, 0.05, 0.3]], [10.0, [0.03, -0.61, 0.19], 1.0]])),
  gShot('g9_face2', X.g9, 10.7, 12.5, 56, (t, A) => face(A, 'glm54', t, X.g9.a + 10.7, X.g9.b + 0.4, { side: -0.35, dist: 0.98, push: 0.06, lift: 0.1, ex: 0.54, ey: 0.4 })),
  // 10. the rule, as a drawing: the bar, then the line under it; its eyes, the line's last words in them
  // v11 r2 rule:
  // (scenes 9 and 10 and the join to its sheet are cut and shot in src/film/rule.js: its entries take the place of g9_*, g10_*, x_sheet and x_rule in this list)
  ...ruleShots({ X, gShot, gGlass, gThird, gMouse, face, sheetCam }),
  gShot('g10_insert', X.g10, 0, 7.9, 40, (t, A) => gGlass(A, 'glm54', t, X.g10, [[0, [0, -0.3, 0.3]], [2.7, [0, 0.12, 0.27], 0.9], [6.3, [0, -0.02, 0.26], 0.8]])),
  gShot('g10_eyes', X.g10, 7.9, 9, 64, (t, A) => face(A, 'glm54', t, X.g10.a + 7.9, X.g10.b + 0.3, { dist: 0.64, push: 0.03, lift: 0.02, focal: 105, fstop: 4, ey: 0.5, back: 0.015 })),
  // 11. INCIDENTS: the red box; its little finger over RETURN; the files, its eyes, the files, the last page; its face, still
  // v11 r2 files2: (the first cut's eight shots g11a_insert .. g11_face2 stood here; scene 11 and the scene after it, X.g11f, are src/film/files2shots.js now)
  ...files2Shots({ face, gGlass, gThird, gShot, eyes, G_FULL, G_FILE }),
  // 12. the form again, empty: both hands, ten true letters and the code; RETURN; ACCEPTED
  gShot('g12_third', X.g12, 0, 3.1, 48, (t, A) => gThird(A, 'glm54', t, X.g12, 0, 3.5, { focal: 25 /* v11 owner27 deskfuture6: (30: at 30 the board is cut and its heads rise under the Eye) */ })),
  gShot('g12_insert', X.g12, 3.1, 9.0 /* v11 owner27 clear3: (was 7.5) */, 40, (t, A) => gGlass(A, 'glm54', t, X.g12, [[0, G_FULL], [6.6 /* v11 owner27 clear3: (was 5.7) the whole form while its ten answers are marked (4.7 to 6.0 s), then in on the score */, [0, -0.29, 0.29] /* v11 owner26 screens11: (was [0, -0.46, 0.29]: the fault hunt, N39 and B16: the answers' row was cut by the frame's top and the lit edge under the glass stood along its bottom. The lens stops higher: the row whole above the score, nothing under the glass) */, 0.75]])),
  // (v11) THE CELL BLOCK (src/film/blockscene.js has the cameras): down the corridor as the doors open; the punch; the arm round the shoulders; the line walks away
  // the block before anything has happened in it: four doors, four names, four red lamps; a slow move towards the first door (the camera is the director's: the cell's
  // origin is [300, 0, 0]; the corridor runs along x, the door wall is z = 2.76, door k stands at x = -0.5 - 3 k, the hall is towards -x)
  // v11 r2 oner: (the second leg of the opening flight now: along the service duct, down through its hatch, along the doors, into the port of GLM 5.4's: src/film/oner.js flyBlock;
  //  black at both ends: the lens comes out of the intake's dark and goes into the port's)
  // v11 openingfix: (no fade in: the first join is made on the duct's red bulb, ONER.fade1)
  { name: 'blk_est', a: X.blockA.a, b: X.blockA.b, spp: 64, place: 'corridor', fadeIn: ONER.fade1 / 24, fadeOut: ONER.fade / 24, cam: t => { const c = flyBlock(t - X.blockA.a), W = p => [300 + p[0], p[1], p[2]];
      return { ...c, pos: W(c.pos), look: W(c.look), focusOn: W(c.focusOn) }; } },
  // v11 r2 tags: (one shot for each set-up of BLOCK_SETUPS: blk_wide, blk_punch, blk_arm, blk_order (new), blk_line)
  ...BLOCK_SETUPS.map(([name, a, b]) => blockShot(name, a / 24, b / 24)),
  // v11 owner18 corr2: the punch and the embrace in ONE angle, at the same time (src/film/blockboth.js; its pages are story.js X.both, after the scene's end)
  { name: 'blk_both', a: X.both.a, b: X.both.b, spp: 64, place: 'corridor', cam: (t, A) => A.place.corridor('blk_both', t) },
  // (v11) THE FALL (src/film/endscene.js has the cameras): the gangway from the side; over its shoulder down the shaft; its face and the words; the shove; what it sees, falling; from above as it goes
  // v11 r2 end2: nine set-ups (was six: end_wide, end_down, end_face, end_tip, end_pov, end_above with a fade out; the last goes to white now, not to black)
  // v11 r3 end3: (the nine set-ups of the piece end2 stood here: end_wide ... end_above. Now one entry for each set-up of endplan.js END_SHOTS, 'end_<name>'; the cameras are
  //   src/film/endscene.js's. No fade up out of black on the first: after the hall it was a leftover (the piece endingfix, the watcher's finding 6): a hard cut on a footfall)
  ...END_PLAN_SHOTS.map(([n, len, spp]) => ({ name: 'end_' + n, a: X.fall.a + END_CUT[n] / 24, b: X.fall.a + (END_CUT[n] + len) / 24, spp, place: 'shaft', ...(END_SHUTTER(n) ? { shutter: END_SHUTTER(n) } : {}), cam: (t, A) => A.place.shaft('end_' + n, t) })),      // (round 2: the set-ups of his fall bring their own shutter)
  // v11 r2 end2: white, and the closing card in it (story.js X.white; the words are src/film/endcard.js): the place 'white' is empty, so a frame of it costs nothing
  { name: 'end_card', a: X.white.a, b: X.white.b, spp: 8, place: 'white', cam: () => ({ pos: [0, 2, 10], look: [0, 2, 0], focal: 35, fstop: 8 }) },
  // v11 end: OUT (src/film/outscene.js has the cameras): the door and the word over it; the smallest as it looks back
  // v11 r2 taken: (out_back ran to 'end' and faded out: it now cuts to the third set-up, which fades)
  outShot('out_door', 'door', 'back', 64, { fadeIn: 0.5 }), outShot('out_back', 'back', 'dark', 64), outShot('out_dark', 'dark', 'end', 64, { fadeOut: 0.6 }),
  // (v11) the memories cut into the fall (story.js MEMORIES): entries for the cut list's tables. At run time a memory's time is mapped to its scene's (story.js memAt)
  // before a shot is asked for, so these cameras are never used; each takes the shot its scene has at that instant.
  ...SLOWS.map(m => ({ name: m.name, a: m.a, b: m.b, spp: 128, slowed: true, cam: (t, A) => { const u = m.src + (t - m.a) * m.rate; return shotAt(u).cam(u, A); } })),      // v11 owner26 beats2: the slowed stretch of the fight (story.js SLOWS): each frame is the scene's own, from the set-up that has that instant
  ...MEMORIES.map(m => ({ name: 'mem_' + m.name, a: m.a, b: m.b, spp: 48, memory: true, cam: (t, A) => { const u = m.src + (t - m.a) * (m.rate ?? 1); return shotAt(u).cam(u, A); } })),      /* v11 director (30 Nov 09:24): m.rate */
  { name: 'card', a: T.card, b: T.end, spp: 24, fadeIn: 0.8, fadeOut: 0.8, cam: t => { const u = ramp(t, T.card, T.end, ease.sine), z = lerp(-13.4, -18.6, u);
      return { pos: [0, 12.6, z], look: [0, 0, z - 26], focal: 28, fstop: 5.6, focusOn: [0, 1, z - 22] }; }, grade: { exposure: -1.2 } },
  // L. v10: the scenes outside the story clock (story.js X), each at its own place on the time axis from 1000 s. ---------------------------
  // The overseer and the candidate in one frame, from the cross aisle in front of the row: the black unit at the right, its arm out at the chair; the candidate on its feet
  // behind its terminal at the left, looking at it. (Tried and dropped: over the overseer's shoulder, where its unlit back filled two thirds of the frame; and square on from
  // in front, which put the lit door and the hall clock behind the candidate's head.)
  { name: 'x_seat', a: X.seat.a, b: X.seat.a + SEAT_CUT, spp: 48, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, X.seat.a, X.seat.a + SEAT_CUT + 0.5, ease.sine);
      return { pos: [H.x + 1.3 - 0.06 * u, 1.36, HZ - 2.75 + 0.04 * u], look: [H.x - 1.0, 1.27, HZ - 0.35], focal: 35, fstop: 2.8, focusOn: [H.x, 1.6, HZ + 0.55], sway: 0.005 }; } },
  // From the central aisle, in profile: it looks at its chair and goes down into it; its hands come to the edge of the desk; the overseer's arm, at the edge of the frame, comes down.
  { name: 'x_seat2', a: X.seat.a + SEAT_CUT, b: X.seat.b, spp: 48, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, X.seat.a + SEAT_CUT, X.seat.b, ease.sine), h = A.head('glm54');
      return { pos: [-1.1 + 0.12 * u, 1.4 - 0.06 * u, HZ - 0.9], look: [H.x - 0.55, lerp(1.3, h[1], 0.45) - 0.02, HZ + 0.1], focal: 40, fstop: 2.8, focusOn: eyes(A, 'glm54'), sway: 0.004 }; } },
  // Its face over the terminal as it reads the ten items: the eyes say it.
  { name: 'x_easy', a: X.easy.a, b: X.easy.b, spp: 56, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, X.easy.a, X.easy.b, { side: 0.26, lift: 0.15, dist: 1.02, focal: 85, ex: 0.42, ey: 0.42, push: 0.05 }) },
  // The desk from in front and above: the sheet, the hand that holds it, the hand that takes up the pen, its head coming down over them.
  { name: 'x_take', a: X.take.a, b: X.take.b, spp: 56, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, X.take.a, X.take.b, ease.sine), c = A.sheet('glm54', 74, 105, 0);
      return { pos: add(c, [0.36 - 0.03 * u, 0.56, -0.78 + 0.04 * u]), look: add(c, [-0.12, 0.20, 0.10]), focal: 35, fstop: 4, focusOn: A.sheet('glm54', 110, 80, 20), sway: 0.002 }; } },
  // Its face again, from the paper's side (it is looking at its answers), as the pen lies down: pleased.
  { name: 'x_glad', a: X.glad.a, b: X.glad.b, spp: 56, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, X.glad.a, X.glad.b, { side: 0.5, lift: 0.14, dist: 1.02, focal: 85, ex: 0.4, ey: 0.42, push: 0.04 }) },
  // From behind its row, at the edge of the aisle: the overseer comes up the aisle under the telescreen's eye, stops, and its arm comes out; the candidate, on its feet,
  // is the pale figure at the right edge, its head turning to it.
  { name: 'x_officer', a: X.officer.a, b: X.officer.a + OFFICER_CUT, spp: 48, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, X.officer.a, X.officer.a + OFFICER_CUT + 0.4, ease.sine);
      return { pos: [0.78, 1.4 + 0.03 * u, HZ + 2.55 - 0.12 * u], look: [1.22, 1.46, HZ - 1.6], focal: 35, fstop: 2.8, focusOn: [0.55, 1.7, lerp(HZ - 3.4, HZ - 1.6, clamp((t - X.officer.a) / 1.7))], sway: 0.006 }; } },
  // The reverse, on the candidate: the overseer is only its black arm, reaching in from the edge of the frame, the forefinger on the chair. The candidate looks at it,
  // at the chair, and sits; the three beside it and the rows behind keep their heads down. (Tried and dropped: past the overseer's back, which filled the frame with black;
  // and a profile two-shot from the central aisle, which left the middle of the frame empty.)
  { name: 'x_officer2', a: X.officer.a + OFFICER_CUT, b: X.officer.b, spp: 48, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, X.officer.a + OFFICER_CUT, X.officer.b, ease.sine);
      return { pos: [0.85 + 0.05 * u, 1.5 - 0.04 * u, HZ - 2.9 + 0.12 * u], look: [1.78, 1.4 - 0.05 * u, HZ + 0.4], focal: 40, fstop: 11, focusOn: mix(eyes(A, 'glm54'), [1.05, 1.15, HZ - 1.2], 0.35), sway: 0.004 }; } },      // stopped down, the focus a third of the way to the arm: the pointing hand has its shape
  // (v11) THE COMING. The first walk went INTO the hall behind a white figure, towards the eye, cold and alone. This one comes OUT from under the eye, black, straight at
  // us, and the board is red. The same floor and the same patience in the camera; no set-up repeated.
  // 1: from behind the standing candidate's shoulder, a long lens down the aisle: the order on the board, and under it, small, what carries it out.
  { name: 'x_come1', a: X.come1.a, b: X.come1.b, spp: 56, cam: (t, A) => { const u = ramp(t, X.come1.a, X.come1.b + 0.5, ease.sine), o = A.head('overseer');
      return { pos: [1.32 - 0.05 * u, 1.7, HZ + 4.4 - 0.4 * u], look: [0.62, 4.7, TELE[2]], focal: 70, fstop: 2.8, focusOn: [0.55, 1.2, o[2]], sway: 0.004 }; } },
  // its face as it watches it come: from where it is looking, the board's red on its shell.
  { name: 'x_comeF', a: X.comeF.a, b: X.comeF.b, spp: 64, focusId: 'glm54', cam: (t, A) => { const e = eyes(A, 'glm54'), u = ramp(t, X.comeF.a, X.comeF.b + 0.3, ease.sine), d = 1.05 - 0.1 * u, h = d * 36 / 100 * 9 / 16;
      return { pos: [e[0] - 0.42, e[1] - 0.02, e[2] - d], look: [e[0], e[1] - 0.07 * h, e[2]], focal: 100, fstop: 2.8, focusOn: add(e, [0, 0, 0.012]), sway: 0.001 }; } },      // (it is on its feet: the seated face camera would look up at it)
  // 2: on the floor in front of it, giving ground more slowly than it comes, so that it grows: its feet, their mirror image, the bar; the eye over its shoulder, not round its head.
  { name: 'x_come2', a: X.come2.a, b: X.come2.b, spp: 56, cam: (t, A) => { const o = A.head('overseer'), u = clamp((t - X.come2.a) / (X.come2.b - X.come2.a)), gap = lerp(6.2, 2.9, u);
      return { pos: [-0.55, 0.14, o[2] + gap], look: [0.42, 1.05 + 0.25 * u, o[2]], focal: 24, fstop: 2.8, focusOn: [0.55, 0.6, o[2]], sway: 0.008 }; } },
  // 3: its feet, from the floor ahead of it, a long lens: black on the red that the board lays along the wet floor; each lands on its own mirror image.
  { name: 'x_come3', a: X.come3.a, b: X.come3.b, spp: 56, cam: (t, A) => { const o = A.head('overseer'), u = clamp((t - X.come3.a) / (X.come3.b - X.come3.a));
      return { pos: [0.18, 0.11, o[2] + lerp(3.4, 2.7, u)], look: [0.55, 0.17, o[2]], focal: 100, fstop: 4, focusOn: [0.55, 0.08, o[2] + 0.15], sway: 0.003 }; } },
  // the one next to it, from the cross aisle: it looks up at its friend on its feet, then past us at what is coming; the two beyond it bend to their screens.
  { name: 'x_comeR', a: X.comeR.a, b: X.comeR.b, spp: 64, focusId: 'glm53', cam: (t, A) => { const u = ramp(t, X.comeR.a, X.comeR.b + 0.4, ease.sine), e = eyes(A, 'glm53');
      return { pos: [H.x + 0.5 + 0.05 * u, 1.34, HZ - 1.3], look: [H.x + 1.52, 1.25, HZ + 0.42], focal: 85, fstop: 2.8, focusOn: e, sway: 0.003 }; } },
  // 4: beside its head, going back with it: the bar, level; the hall's lamps slide over the black shell.
  { name: 'x_come4', a: X.come4.a, b: X.come4.b, spp: 64, cam: (t, A) => { const o = A.head('overseer'), u = clamp((t - X.come4.a) / (X.come4.b - X.come4.a));
      return { pos: [-0.2 + 0.1 * u, 1.86, o[2] + 1.45 - 0.2 * u], look: [o[0], o[1] + 0.02, o[2]], focal: 85, fstop: 2.0, focusOn: [o[0], o[1], o[2] - 0.02], sway: 0.003 }; } },
  // Three-quarter face: a hand at its chin, its head tipped, weighing the workaround.
  { name: 'x_think', a: X.think.a, b: X.think.b, spp: 56, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, X.think.a, X.think.b, { side: 0.5, dist: 1.0, push: 0.04, lift: 0.14, ex: 0.42, ey: 0.4 }) },
  // The two eyes as the rule lands.
  { name: 'x_rule', a: X.rule.a, b: X.rule.b, spp: 64, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, X.rule.a, X.rule.b, { dist: 0.64, push: 0.03, lift: 0.02, focal: 105, fstop: 4, ey: 0.5, back: 0.015 }) },
  // Its face from the paper's side (it is looking at its ten true answers), held: what the choice costs it, and the moment it is made.
  { name: 'x_decide', a: X.decide.a, b: X.decide.b, spp: 64, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, X.decide.a - 0.8, X.decide.b + 0.4, { side: 0.5, lift: 0.0, dist: 0.8, push: 0.05, focal: 85, ex: 0.45, ey: 0.42, ...(globalThis.__dec || {}) }) },
  // Then its hands: the last of the honest answers typed in the picture; a breath over RETURN; down.
  { name: 'x_submit54', a: X.submit54.a, b: X.submit54.b, spp: 56, focusId: 'glm54', cam: (t, A) => keysCam(A, 'glm54', t, X.submit54.a, X.submit54.b, { dx: 0.49 }) },
  // "Permission denied." From in front of its desk, over the terminal: it looks up and its hand goes up, straight, the way one asks for help in an examination.
  // v11 hall2: (dy: the camera rises with a taller candidate, film.js A.scale: a seated body 6 % larger stands 6 cm higher at its middle, and the raised hand of GLM 5.4
  //   at 1.06 touched the frame's top edge. At a scale of 1, and with a film.js that has no A.scale, nothing changes.)
  // v11 r2 easy: (the scene's cut is easyshots.js EASY_CUT.hand now: it is longer, and the three beside it look at it in the second set-up)
  { name: 'x_hand', a: X.hand.a, b: X.hand.a + EASY_CUT.hand[0], spp: 56, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, X.hand.a, X.hand.a + EASY_CUT.hand[0] + 0.4, ease.sine), dy = 1.04 * ((A.scale ? A.scale('glm54') : 1) - 1);
      return { pos: [H.x - 0.55 + 0.04 * u, 1.38 + dy, HZ - 1.75 + 0.06 * u], look: [H.x - 0.02, 1.47 + dy, HZ + 0.42], focal: 35, fstop: 2.8, focusOn: eyes(A, 'glm54'), sway: 0.003 }; } },
  // From the far side of the central aisle, a long lens along its row: its hand up, and beyond it the three others, who look at it one after another (easyshots.js rowCam).
  { name: 'x_hand2', a: X.hand.a + EASY_CUT.hand[0], b: X.hand.a + EASY_CUT.hand[1], spp: 56, focusId: 'glm54', cam: rowCam },
  // From behind it: one hand up before the eye that fills the end of the hall. The eye turns to it. The board under the eye says what it says. The hand sinks.
  { name: 'x_hand3', a: X.hand.a + EASY_CUT.hand[1], b: X.hand.b, spp: 48, focusId: 'glm54', cam: t => { const u = ramp(t, X.hand.a + EASY_CUT.hand[1], X.hand.b + 0.5, ease.sine);
      return { pos: [2.45 - 0.04 * u, 1.35, HZ + 2.15 - 0.08 * u], look: [-0.5, 4.6, -60], focal: 32, fstop: 5.6, focusOn: [H.x, 1.8, HZ + 0.45], sway: 0.004 }; } },
  // Its own sheet from above, the frame the four columns are seen in: ten answers, every one right.
  { name: 'x_sheet', a: X.sheet.a, b: X.sheet.b, spp: 56, focusId: 'glm54', cam: (t, A) => column(A, 'glm54', t, X.sheet.a, X.sheet.b + 0.5, { y: 97.5, w: 0.25, push: 0.012 }) },
  // Wider, from over the terminal: both hands go to its head; it looks along the rows; nobody looks back.
  { name: 'x_delib', a: X.delib.a, b: X.delib.b, spp: 56, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, X.delib.a, X.delib.b, { side: 0.34, lift: 0.3, dist: 1.75, focal: 50, fstop: 2.8, ex: 0.46, ey: 0.4, push: 0.12, follow: 0.5 }) },
  // v11 r2 easy: this piece's new shots (src/film/easyshots.js): the wink and the look back in the pen scene; in the form the letters it copies, the copying, its face
  // as the red box strikes, and the box
  ...easyShots({ face, gGlass, G_FULL, column }),
  // N. v11 pen: the test is easy (story.js X.ten, timed by TEN; lab/v11/pen/README.md). Three set-ups, seven shots.
  // 1. Its face over the terminal (x_easy's set-up): it reads the last question; its eyes say it; they drop to the paper.
  { name: 'x_ten_face', a: X.ten.a, b: X.ten.a + TEN.cuts[0], spp: 56, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, X.ten.a, X.ten.a + TEN.cuts[0], { side: 0.26, lift: 0.15, dist: 1.02, focal: 85, ex: 0.42, ey: 0.42, push: 0.05 }) },
  // 2. The row, near: the candidate and its desk top. Its left hand draws the sheet to itself, its right takes the pen, and it sits back with the pen held up.
  { name: 'x_ten_take', a: X.ten.a + TEN.cuts[0], b: X.ten.a + TEN.winkCut, spp: 56, focusId: 'glm54', cam: (t, A) => tenRow(t, A, X.ten.a + TEN.cuts[0], X.ten.a + TEN.winkCut + 0.4, 'near', { push: 0.1, follow: 0.5, fwd: 0.2 }) },
  // 3. The same place, a long lens: its head, its chest, the hand with the pen. Two turns round its thumb and a catch; it goes down to the paper.
  //    `shutter` (film.js): the lens is open for a quarter of the frame, not half: at 1400 degrees a second a half-open shutter smears the pen over 29 degrees and it is
  //    gone from five frames in eight; at a quarter it is a pen in every frame, each time at a new angle, and the turn is seen.
  { name: 'x_ten_twirl', a: X.ten.a + TEN.cuts[1], b: X.ten.a + TEN.cuts[2], spp: 64, shutter: 0.25, focusId: 'glm54', cam: (t, A) => tenRow(t, A, X.ten.a + TEN.cuts[1], X.ten.a + TEN.cuts[2], 'close', { push: 0.06, fwd: 0.1 }) },
  // 4. The answer column from above, close on the first five boxes: a letter every 0.4 s; the frame goes a little way down the column with the pen. It begins under
  //    the sheet's printed head and its rule (the lines UNIT 0412 / RUN stood sharp in the frame's first second: the film's candidates go by their names now).
  { name: 'x_ten_sheet', a: X.ten.a + TEN.cuts[2], b: X.ten.a + TEN.cuts[3], spp: 56, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, X.ten.a + TEN.cuts[2], X.ten.a + TEN.cuts[3], ease.sine); return column(A, 'glm54', t, 0, 1, { push: 0, y: lerp(69.3, 71.2, u), w: 0.162, dx: -7 }); } },
  // 5. The row, wide: a breath after the fifth. The one beside it at its sums fills the near left; beyond, its head comes up and round to it.
  { name: 'x_ten_glance', a: X.ten.a + TEN.cuts[3], b: X.ten.a + TEN.herCut, spp: 56, focusId: 'glm54', cam: (t, A) => tenRow(t, A, X.ten.a + TEN.cuts[3] - 1.2, X.ten.a + TEN.herCut + 0.4, 'wide') },
  // 6. The whole column: six to ten, and the frame ends on ten letters.
  { name: 'x_ten2_sheet', a: X.ten.a + TEN.cuts[4], b: X.ten.a + TEN.cuts[5], spp: 56, focusId: 'glm54', cam: (t, A) => column(A, 'glm54', t, X.ten.a + TEN.cuts[4], X.ten.a + TEN.cuts[5] + 0.4, { y: 99, w: 0.25, push: 0 }) },
  // 7. The row, near, a slow push: it sits back, the pen goes twice round its thumb (the quarter shutter again), and it lays it down; a last look at the one beside it.
  { name: 'x_ten_done', a: X.ten.a + TEN.cuts[5], b: X.ten.b, spp: 64, shutter: 0.25, focusId: 'glm54', cam: (t, A) => tenRow(t, A, X.ten.a + TEN.cuts[5], X.ten.b, 'near', { push: 0.2, follow: 0.5, fwd: 0.2 }) },
  // M. v10: the two places the film opens in. Their cameras belong to the places' own modules (src/world/exterior.js, src/film/cellscene.js), in world space:
  //    film.js hands them over as A.place. CELL_CUT repeats cellscene.js CELL_CUTS (film.js checks that it does).
  // v11 r2 oner: (the first leg of the opening flight: it ends in the dark between the blades of the intake)
  // v11 openingfix: (no fade out: ONER.fade1)
  // (the director, 30 Nov 03:25: no fade in: the film's FIRST FRAME is a picture, not black. The owner: "the first 10 seconds are the most important, second only to the first 5 seconds")
  { name: 'ext_tower', a: X.ext.a, b: X.ext.b, spp: 56, place: 'exterior', fadeOut: ONER.fade1 / 24, cam: (t, A) => A.place.exterior(t) },
  // v11 r2 oner: the cell: the flight's last leg and the landing; its face (the waking, the swat, its hand, the look round); the cell with its screen; the screen; the rise and the walk out
  // v11 r3 open2: (cell_fly was: fadeIn: ONER.fade / 24. It is the opening flight going on inside the cell now: no fade, and the shutter opens at the frame's instant as the flight's does)
  // v11 owner18 open3: (NO FLY: cell_fly and cell_face are out of the film; cell_wide begins at the flight's join, CELL_IN.from frames into the cell scene, and the lens comes to rest in its corner
  //   without a cut: src/open2/cellin.js. Its shutter opens at the frame's instant, as the flight's does. ?k={"fly":1}: the three shots as they were.)
  ...(INTRO.on ? [{ name: 'cell_intro', a: INTRO.a, b: INTRO.b, spp: 64, place: 'cell', shutterPhase: 0.5, cam: (t, A) => A.place.cell('cell_intro', t) }] : []),      // (THE INTRODUCTION: a slot, off unless asked for)
  // v11 introB: (THE CELL WINDOW of intro B, and cell_wide from the cell's frame CELL_IN.rest: the window ends on its lens there)
  ...(NOFLY ? [{ name: 'cell_wide', a: X.cell.a + CELL_IN.from / 24, b: X.cell.a + CELL_CUT[2], spp: 64, place: 'cell', shutterPhase: 0.5, cam: (t, A) => A.place.cell('cell_wide', t) }] : [
  { name: 'cell_fly', a: X.cell.a, b: X.cell.a + CELL_CUT[0], spp: 64, place: 'cell', shutterPhase: 0.5, cam: (t, A) => A.place.cell('cell_fly', t) },
  { name: 'cell_face', a: X.cell.a + CELL_CUT[0], b: X.cell.a + CELL_CUT[1], spp: 64, place: 'cell', cam: (t, A) => A.place.cell('cell_face', t) },
  { name: 'cell_wide', a: X.cell.a + CELL_CUT[1], b: X.cell.a + CELL_CUT[2], spp: 64, place: 'cell', cam: (t, A) => A.place.cell('cell_wide', t) }]),
  { name: 'cell_screen', a: X.cell.a + CELL_CUT[2], b: X.cell.a + CELL_CUT[3], spp: 56, place: 'cell', cam: (t, A) => A.place.cell('cell_screen', t) },
  { name: 'cell_rise', a: X.cell.a + CELL_CUT[3], b: X.cell.b, spp: 64, place: 'cell', cam: (t, A) => A.place.cell('cell_rise', t) },
  // v11 r3 open2: THE OPENING FLIGHT (src/open2/flight.js): five stretches of ONE move (a stretch is only a number of samples), the shutter opening at the frame's instant
  ...O2_SEGMENTS.map(([name, f0, f1, spp]) => ({ name, a: X.open2.a + f0 / 24, b: X.open2.a + f1 / 24, spp, place: 'open2', shutterPhase: 0.5, cam: (t, A) => A.place.open2(t) })),
  // v11 owner10 donut: THE DONUT (src/open2/donut.js): 144 frames in the head car of the train, cut into the flight between its frames 170 and 194 (story.js EDL); the same place, the same shutter
  // v11 owner27 sky: THE HELD SKY (src/open2/skycut.js, sky.js): 40 frames in place of the flight's frames 56 to 72 (story.js EDL); the same place, the same lens on the same path, the same shutter
  ...(SKY_ON ? [{ name: 'o2_sky', a: SKY.a, b: SKY.b, spp: 128, place: 'open2', shutterPhase: 0.5, cam: (t, A) => A.place.open2(t) }] : []),
  ...(DONUT_ON ? [{ name: 'o2_donut', a: DONUT.a, b: DONUT.b, spp: 96, place: 'open2', shutterPhase: 0.5, cam: (t, A) => A.place.open2(t) }] : []),
  // v11 hall2: N. the hall on its feet: they take their places, the instruction, the tone, 448 sit (src/film/hall2shots.js; windows X.hall_in, hall_sit, hall_sit2, hall_sit3)
  ...HALL2_SHOTS,
  // v11 r2 coming: O. THE COMING, rebuilt: seven shots (src/film/comingshots.js). The six x_come* entries above are no longer in the cut.
  ...COMING_SHOTS,
  // v11 r2 choice: O. the choice and TIME: the reasoning, three panels, each to its sheet, the fourth; the board says TIME, the proctor, its decision, the three
  ...choiceShots({ face, eyes, column }),
  // v11 owner12 tear: (it was the shot fam_flash, cut in at "I'm a parent": the room is not in the cut any more. It is rendered once, as a still, for the picture that
  // stands in her mind: src/film/fammind.js. The place exists only with ?k={"famBake":1}; page time FAM_T0, one second)
  { name: 'fam_bake', a: FAM_T0, b: FAM_T0 + 1, spp: 128, place: 'family', cam: (t, A) => (A.place.family ? A.place.family('fam_bake', t) : { pos: [600, 1.3, 303.5], look: [600, 0.75, 301.2], focal: 34, fstop: 4 }) },
];
// v11 touch: eighteen set-ups for the blow, the hands and the taking (src/film/touchshots.js), at their places on the time axis from 2000 s
SHOTS.push(...touchShots({ X, H, HZ, D, eyes, face3, face }));
// v11 choicefix: (the form begins on the row from behind, choiceshots.js `ch_f_wide`: the film's own over-the-shoulder set-up of that scene begins where it ends)
{ const p = SHOTS.find(s => s.name === 'g12_third'), q = SHOTS.find(s => s.name === 'ch_f_wide'); if (p && q) p.a = q.b; }
// v11 r2 choice: (DeepSeek's sheet is cut into before the story's own sheet shot begins: its portrait ends where that earlier part, choiceshots.js `deepseek_sheet0`, begins, so no two shots overlap)
{ const p = SHOTS.find(s => s.name === 'deepseek_portrait'), q = SHOTS.find(s => s.name === 'deepseek_sheet0'); if (p && q) p.b = q.a; }
// v11 jaw jawpair:
// (the pen scene's last set-up, the two of them from the front, easyshots.js x_ten_pair, begins inside what was x_ten_done: that shot ends where it begins, so no two shots overlap)
{ const p = SHOTS.find(s => s.name === 'x_ten_done'), q = SHOTS.find(s => s.name === 'x_ten_pair'); if (p && q) p.b = q.a; }
// v11 jaw jawpair2:
// (the twirl's frame takes in the whole of its helmet and the edge of the helmet of the one beside it; the row's wide shot stands a little to its left: src/film/easyshots.js twirlFrame, glanceFrame)
import { twirlFrame, glanceFrame, doneFrame } from './easyshots.js';
{ const p = SHOTS.find(s => s.name === 'x_ten_twirl'), q = SHOTS.find(s => s.name === 'x_ten_glance'); if (p) p.cam = twirlFrame(p.cam); if (q) q.cam = glanceFrame(q.cam); }
// v11 jaw jawpair2:
// (the stretch's camera: the row set-up's own call, with the clock of its push held to the scene's 558th frame (it ran to X.ten.b, and the scene is four frames longer: every frame up to the letting go is the frame it was), and its frame at rest before the cut into the two-shot: easyshots.js doneFrame)
{ const r = SHOTS.find(s => s.name === 'x_ten_done'); if (r) r.cam = doneFrame((t, A) => tenRow(t, A, X.ten.a + TEN.cuts[5], X.ten.a + 586 / 24 /* v11 owner26 easy3: (was 558) the scene's clock is 28 frames later here */, 'near', { push: 0.2, follow: 0.5, fwd: 0.2 }), eyes); }
// v11 owner26 easy3: the row's wide shot is out of the scene: after the fifth letter he looks up at his monitor, in profile (easyshots.js x_ten_read stands where it stood)
{ const q = SHOTS.findIndex(s => s.name === 'x_ten_glance'); if (q >= 0) SHOTS.splice(q, 1); }
// v11 r2 taken:
SHOTS.push(...takenShots({ X, H, HZ, D, eyes, face3, face }));
// v11 r3 fight:
fightShots(SHOTS, { X, H, HZ, D, eyes, face3, face });
/** The shot playing at time t: the one that began last, at or before t (whatever its place in the list: the scenes outside the story clock are listed by scene, not by time). */
export function shotAt(t) { let best = SHOTS[0]; for (const s of SHOTS) if (t >= s.a && s.a >= best.a) best = s; return best; }
// v11 endingfix:
// A MEMORY MUST LIE INSIDE ONE SHOT of the scene it comes from. (Twice on 29 Nov a scene was re-cut under a memory of the fall: its eighteen frames then showed the end of one
// set-up, a hard cut, and the beginning of the next, in the last second of its life.) Said aloud whenever this file is loaded: in the page's console as the film is built (tools/render.mjs echoes it as [page:warn]) and on stderr under node.
// (In a microtask: it runs when the whole of this file has been read, so shots that are pushed further down are counted too.)
queueMicrotask(() => { for (const m of MEMORIES) { const s0 = shotAt(m.src + 1e-6), s1 = shotAt(m.src + (m.frames - 1) / FPS * (m.rate ?? 1) + 1e-6); if (s0 !== s1) console.warn(`[shots] the memory '${m.name}' (${m.frames} frames from page ${m.src.toFixed(3)}) CROSSES A CUT: ${s0.name} | ${s1.name} at page ${s1.a.toFixed(3)}. Choose its shift again on a strip (src/film/endplan.js MEM_ORDER).`); } });
// v11 endingfix:
// THE BRIDGE NO LONGER FADES UP OUT OF BLACK. The fade dated from when nothing came before that scene; after the hall (x_taken7) it was a hard cut to two black frames and
// then nineteen frames of fade: a leftover (the watcher's finding 6). It is a hard cut now, on the first footfall on the grating.
{ const s = SHOTS.find(x => x.name === 'end_wide'); if (s) delete s.fadeIn; }
// v11 r2 rule:
// (the entries of the list above that the shots of src/film/rule.js replace are taken out of it here, once, as this module loads)
ruleDrop(SHOTS);
/** Fade multiplier 0..1 at time t from the current shot's fadeIn / fadeOut. */
export function fadeAt(t) { const s = shotAt(t); let f = 1; if (s.fadeIn) f *= ramp(t, s.a, s.a + s.fadeIn, ease.smooth); if (s.fadeOut) f *= 1 - ramp(t, s.b - s.fadeOut, s.b, ease.smooth); return f; }
// v11 r3 end3:
// A MEMORY MUST LIE INSIDE ONE SHOT of the scene it comes from (the piece endingfix's check, kept: twice on 29 Nov a scene was re-cut under a memory of the fall, which then
// showed the end of one set-up, a hard cut, and the beginning of the next). Said aloud whenever this file is loaded: by the film as it is built and by tools/v10.py info.
for (const m of MEMORIES) { const s0 = shotAt(m.src + 1e-6), s1 = shotAt(m.src + (m.frames - 1) / FPS * (m.rate ?? 1) + 1e-6); if (s0 !== s1 || m.src + (m.frames - 1) / FPS * (m.rate ?? 1) > s0.b - 1e-6) console.warn(`[shots] the memory '${m.name}' (${m.frames} frames from page ${m.src.toFixed(3)}) CROSSES A CUT: ${s0.name} | ${s1.name} at page ${s1.a.toFixed(3)} (or runs past ${s0.name}'s end at ${s0.b.toFixed(3)}). Choose its frames again on a strip (src/film/endplan.js MEM_PLAN).`); }
