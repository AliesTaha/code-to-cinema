// comingshots.js (v11 r2 coming): the cameras of THE COMING (notes/v11_screenplay_rev3.md, scene 8b), in the form of src/film/shots.js entries, with their
//   lighting rows, what each lifts out of the hall, and which wear the fine helmet.
//   import { COMING_SHOTS, COMING_LIGHT, COMING_DRESS, COMING_FINE, comingLook } from './comingshots.js';
//   shots.js:     export const SHOTS = [ ..., ...COMING_SHOTS ];
//   lighting.js:  Object.assign(SHOTS, COMING_LIGHT);  and in light(): comingLook(L, shot, t)     (the board's lamps go red INSIDE the first shot)
//   film.js:      Object.assign(HALL_SHOT, COMING_DRESS);  for (const n of COMING_FINE) FINE_SHOTS.add(n);
// Seven shots, one for each window of story.js CM_CUT; a shot's times follow its window, so a window that is moved or trimmed takes its camera with it.
//   cm_board   the board goes red; under it, small, what carries its order out (the set-up of the old x_come1, which stands)
//   cm_face    the candidate's face in the red, from where it is looking
//   cm_floor   on the floor in front of it, ON its line and level: the mirror, the bar, the hall going down before it; the two behind it
//   cm_feet    its feet on the red wet floor, a long lens along the aisle
//   cm_head    before it at the height of its head: the bar, never turning; over its shoulder the one that looked up is taken
//   cm_row     the one beside the candidate, from the cross aisle; the two beyond it
//   cm_long    over the candidate's shoulder on a long lens: the two in one frame, the distance closing; between them, far up the aisle, the one that looked up is dragged away
// The owner's shot, walk_low, is the measure and is not repeated: that one goes INTO the hall behind white figures, cold; this comes OUT at the lens, black, in red.
import { X, CM, CM_CUT } from './story.js';
import { HALL, CAST, heroDesk, deskZ, HERO_ROW } from '../world/layout.js';
import { lerp, ramp, ease, clamp } from './util.js';
import { comingClock, comingPlan, ovRoot } from './comingplan.js';

const H = heroDesk(CAST[0]), HZ = deskZ(HERO_ROW), TELE = HALL.telescreen.center;
/** The height the overseer's head is carried at, about (m): what the camera beside it holds. */
export const OV_HEAD_Y = 1.70;
/** Test hook: ?k={"cm":{"floor":{"y":0.2}}} overrides numbers of one camera (the names used below). */
const ko = (name, d) => { try { const k = globalThis.film && globalThis.film.K && globalThis.film.K.cm; return { ...d, ...((k && k[name]) || {}) }; } catch (e) { return d; } };
const ov = t => { const K = comingClock(t); return K ? ovRoot(K) : { x: CM.x, z: CM.z0 }; };
/** The middle of a candidate's two eyes (shots.js face3: the head joint as film.js gives it, and the head's own turn read from the rig). */
function eyesOf(A, id) { const h = A.head(id); try { const a = globalThis.film.actors[id], q = a.rig.worldQuat('Head'), s = a.scale || 1, v = [0, 0.052 * s, 0.118 * s], qv = [q.x, q.y, q.z];
    const cr = (p, r) => [p[1] * r[2] - p[2] * r[1], p[2] * r[0] - p[0] * r[2], p[0] * r[1] - p[1] * r[0]], t2 = cr(qv, v).map(c => 2 * c), c2 = cr(qv, t2); return [h[0] + v[0] + q.w * t2[0] + c2[0], h[1] - 0.064 * s + v[1] + q.w * t2[1] + c2[1], h[2] + v[2] + q.w * t2[2] + c2[2]]; }
  catch (e) { return [h[0], h[1] - 0.014, h[2] - 0.118]; } }
const W = n => X[n], U = (x, t) => clamp((t - x.a) / (x.b - x.a));
/** v11 march: THE TEST VIEW. ?k={"cmTest":{"who":"overseer","view":"side","d":6}} replaces the camera of every shot of THE COMING by one that travels with a
 *  figure, level, the whole figure in the frame: view 'front' | 'side' | 'tq' (three-quarter) | 'back' | a number (degrees round it from its front, + = to its left);
 *  d = metres from it; y = the lens's height and what it looks at; focal; who = an id of film.actors. Motion is judged there before it is judged in the film's shots. */
function testView(t) { const k = globalThis.film && globalThis.film.K && globalThis.film.K.cmTest; if (!k) return null; const a = globalThis.film.actors[k.who || 'overseer']; if (!a) return null;
  const r = a.rig.root, yaw = r.rotation.y, deg = typeof k.view === 'number' ? k.view : { front: 0, tq: 40, side: 90, back: 180 }[k.view || 'side'] ?? 90, th = yaw + deg * Math.PI / 180, d = k.d ?? 6, y = k.y ?? 1.0;
  // (the figure's own place, not its pelvis: the frame travels evenly and the body is seen to rise, sink and sway in it)
  const px = k.fix ? k.fix[0] : r.position.x, pz = k.fix ? k.fix[1] : r.position.z;
  return { pos: [px + d * Math.sin(th), k.cy ?? y, pz + d * Math.cos(th)], look: [px + (k.lx || 0), y, pz + (k.lz || 0)], focal: k.focal ?? 35, fstop: 11, focusOn: [r.position.x, 1.0, r.position.z], sway: 0 }; }
const tv = cam => (t, A) => testView(t) || cam(t, A);
// (the test view wants two full strides, and a shot never plays past its own end: `cmtest=<seconds>` in the page's address lengthens every window of THE COMING
//  to that many seconds, up to 9.9: their page times are ten apart. Only the test tools set it: lab/v11/fix/march/tools/tv.sh)
{ let n = 0; try { const m = /[?&]cmtest=([\d.]+)/.exec(globalThis.location ? globalThis.location.search : ''); n = m ? Math.min(9.9, +m[1]) : 0; } catch (e) { n = 0; } if (n > 0) for (const k of CM_CUT) X[k].b = X[k].a + n; }

/** cm_head's lens (the shot's entry below; takenFill asks where it stands). */
function headCam(t) { const x = W('cmHead'), c = ko('head', { x: 0.4, y: 1.9, gap0: 2.8, gap1: 2.6, off: 9, ly: 1.12, focal: 70, fstop: 5.6 }), o = ov(t), u = U(x, t), gap = lerp(c.gap0, c.gap1, u);
  const th = Math.atan2(CM.x - c.x, gap) + c.off * Math.PI / 180, z = o.z + gap;
  return { pos: [c.x, c.y, z], look: [c.x + 10 * Math.sin(th), c.ly, z - 10 * Math.cos(th)], focal: c.focal, fstop: c.fstop, focusOn: [CM.x, OV_HEAD_Y, o.z + 0.1], sway: 0.003 }; }
export const COMING_SHOTS = [
  // From behind the standing candidate's shoulder, a long lens down the aisle: the eye on the board, cold; its lamps go red; the order; and under it, small, a bar
  // comes on in the dark and begins to come. (The frame of the old x_come1, untouched.)
  { name: 'cm_board', a: W('cmBoard').a, b: W('cmBoard').b, spp: 56, cam: tv(t => { const x = W('cmBoard'), u = ramp(t, x.a, x.b + 0.5, ease.sine), o = ov(t);
      return { pos: [1.32 - 0.05 * u, 1.7, HZ + 4.4 - 0.4 * u], look: [0.62, 4.7, TELE[2]], focal: 70, fstop: 2.8, focusOn: [CM.x, 1.2, o.z], sway: 0.004 }; }) },
  // Its face as it watches, from where it is looking: the board's red is its key. Its eyes a little under the middle of the frame, the helmet whole.
  { name: 'cm_face', a: W('cmFace').a, b: W('cmFace').b, spp: 64, focusId: 'glm54', cam: tv((t, A) => { const x = W('cmFace'), c = ko('face', { d: 1.28, push: 0.1, dx: -0.45, up: 0.03 }), e = eyesOf(A, 'glm54'), u = ramp(t, x.a, x.b + 0.3, ease.sine), d = c.d - c.push * u, h = d * 36 / 100 * 9 / 16;
      return { pos: [e[0] + c.dx, e[1] - 0.02, e[2] - d], look: [e[0], e[1] + c.up * h, e[2]], focal: 100, fstop: 2.8, focusOn: [e[0], e[1], e[2] + 0.012], sway: 0.001 }; }) },
  // On the floor in front of it, on its own line, level, giving ground more slowly than it comes: it grows from a third of the frame's height to more than half,
  // with its mirror image whole under it, the red order doubled in the wet floor. Either side the rows, heads going down as it reaches them.
  // v11 march r2: (as it came near, its bar rose to the top edge of the frame and out of it for the last five frames: the lens tips up with it over the last
  //  second and a half: `lift`, added to the pitch)
  { name: 'cm_floor', a: W('cmFloor').a, b: W('cmFloor').b, spp: 56, cam: tv(t => { const x = W('cmFloor'), c = ko('floor', { y: 0.16, gap0: 5.6, gap1: 3.5, pitch: 0.074, lift: 0.062, x: CM.x, lx: CM.x, focal: 24, fstop: 5.6 }), o = ov(t), u = U(x, t), gap = lerp(c.gap0, c.gap1, u);
      return { pos: [c.x, c.y, o.z + gap], look: [c.lx, c.y + (c.pitch + c.lift * ramp(u, 0.6, 1, ease.sine)) * gap, o.z], focal: c.focal, fstop: c.fstop, focusOn: [CM.x, 0.9, o.z], sway: 0.006 }; }) },
  // Its feet on the red wet floor: each one is set down and stays.
  // v11 march: (the lens stood 0.23 m to one side of its line, x 0.78. From 11 cm off the floor that turned feet which were 5 degrees out and 8 cm apart into a
  //  dancer's first position on a tightrope: every degree a foot is off the lens's own line reads as fifteen or more. It stands ON the line now, and the feet point straight ahead)
  // v11 march r2: (ON the line and 11 cm off the floor it was still, for the watcher, "a pale wedge pointing down and outwards", "a hoof", one foot set before the
  //  other and covering it, and nothing that answered a foot's weight: from there a heel, a roll and a toe cannot be told apart, and the only light is behind the
  //  feet. The lens is OFF the line now, on the candidate's side of the aisle, 32 cm up, looking down across the floor, and it STANDS STILL (hold 1: where it is at the
  //  middle of the shot): the feet come through its frame from the far corner, a heel is set down in the middle of it, toes up, rolls flat and STAYS, sharp on its
  //  own mirror image, while the other heel lifts and goes past. hold 0 is the lens that gives ground before the feet, as it did; lz: metres ahead of where the
  //  figure is at mid-shot that it looks. ?k={"cm":{"feet":{"x":0.55,"y":0.11,"gap0":3.3,"gap1":2.75,"ly":0.17,"lz":0,"hold":0,"focal":100,"fstop":4}}} is the lens it had)
  { name: 'cm_feet', a: W('cmFeet').a, b: W('cmFeet').b, spp: 56, cam: tv(t => { const x = W('cmFeet'), c = ko('feet', { x: CM.x + 0.85, y: 0.32, gap0: 1.95, gap1: 1.95, ly: 0.05, lz: 0.2, hold: 1, focal: 45, fstop: 4 }), o = ov(t), u = U(x, t), om = ov((x.a + x.b) / 2), zo = lerp(o.z, om.z, c.hold);
      return { pos: [c.x, c.y, zo + lerp(c.gap0, c.gap1, c.hold ? 0.5 : u)], look: [CM.x, c.ly, zo + c.lz], focal: c.focal, fstop: c.fstop, focusOn: [CM.x, 0.08, o.z + 0.15], sway: 0.003 }; }) },
  // Before it, a little over the height of its head (so that the desks behind it are seen from above), going back with it: its head and shoulders at the left of the frame, the bar level and never turning; over its shoulder,
  // sharp enough to be read, the desk of the candidate that looked up: it looks after it; the two that follow come to it; a hand on its arm, a hand on its neck.
  // The lens holds its height: the helmet takes each step and the hall behind it glides.
  // v11 r3 walk2 (round 2): (sppAt: the half second in which the one that looked up is torn out of its chair behind the leader's shoulder, page frames 58603 to 58614:
  //  the bright ring of its collar crosses the frame so fast that 64 instants of one shutter drew it as a comb of lines 5 px apart in the 4K frame (the watcher's
  //  "a comb of separate copies on whatever moves fast"). Those twelve frames are made of 384 instants (src/film/film.js sppFor); the other ninety are as they were)
  // v11 owner13 march: (the frames of the tearing out keep their samples wherever the window begins: pass clock 2.19 .. 2.69; they were 43 and 55 frames into a window that began at 0.4)
  { name: 'cm_head', a: W('cmHead').a, b: W('cmHead').b, spp: 64, sppAt: [[W('cmHead').a + 43 / 24 + 0.4 - W('cmHead').cm[1], W('cmHead').a + 55 / 24 + 0.4 - W('cmHead').cm[1], 384]], cam: tv(t => headCam(t)) },
  // The one next to the candidate, from the cross aisle, wide enough for the two beyond it: it is looking up at its friend on its feet; then down the aisle.
  { name: 'cm_row', a: W('cmRow').a, b: W('cmRow').b, spp: 64, focusId: 'glm53', cam: tv((t, A) => { const x = W('cmRow'), c = ko('row', { x: -1.05, y: 1.36, z: -1.75, lx: 2.25, ly: 1.2, lz: 0.45, focal: 50, fstop: 5.6 }), u = ramp(t, x.a, x.b + 0.4, ease.sine);
      return { pos: [H.x + c.x + 0.06 * u, c.y, HZ + c.z], look: [H.x + c.lx, c.ly, HZ + c.lz], focal: c.focal, fstop: c.fstop, focusOn: eyesOf(A, 'glm53'), sway: 0.003 }; }) },
  // Over the candidate's shoulder, a long lens, stopped down: the two in one frame and the distance closing. Between its helmet and what comes, far up the aisle,
  // two black backs take a white figure away, its heels on the floor.
  { name: 'cm_long', a: W('cmLong').a, b: W('cmLong').b, spp: 64, cam: tv(t => { const x = W('cmLong'), c = ko('long', { x: 1.8, y: 1.78, z: 4.2, bearing: -3.2, ly: 1.42, push: 0.25, focal: 135, fstop: 8 }), o = ov(t), u = ramp(t, x.a, x.b + 0.5, ease.sine), z = HZ + c.z - c.push * u;
      // v11 r3 walk2 (round 2): (the lens goes in 0.25 m on a 135 mm lens, and the back it looks past grew out of the frame: of the name on it, GLM 5.4, only "GLM 5." was
      //  left by the cut. It turns with its push now, `pan` degrees towards that back over the shot, and the name stays whole. It was c.bearing alone.)
      const bear = c.bearing + (c.pan ?? 0.6) * u;
      return { pos: [c.x, c.y, z], look: [c.x + 10 * Math.tan(bear * Math.PI / 180), c.ly, z - 10], focal: c.focal, fstop: c.fstop, focusOn: [CM.x, 1.6, o.z], sway: 0.003 }; }) },
];

/** Shots in which the candidates wear the fine helmet (film.js FINE_SHOTS). */
export const COMING_FINE = ['cm_face', 'cm_row', 'cm_head', 'cm_long'];
/** What each shot lifts out of the hall so that no lamp sits over, behind or beside a head (rows for film.js HALL_SHOT). */
export const COMING_DRESS = {
  // wall lamp 11 stood at the left edge of its helmet as a round orange blur, 12 further out in the same frame (found by projecting the hall's 24 pendants and 22
  // wall lamps into every shot against every head: lab/v11/fix/coming/tools/halo.sh; no other shot of the seven has a lamp within 2.4 head radii of a head)
  cm_face: { hideBulkheads: [11, 12] },
};
/** Lighting rows for src/film/lighting.js SHOTS (multipliers on its LIGHT, as its own rows are). teleRed 0..1: the board's lamps and their light on the hall go red;
 *  comingLook() below takes it from 0 to 1 inside cm_board. */
export const COMING_LIGHT = {
  cm_board: { kind: 'hall', ev: -0.25, teleRed: 1, teleGlow: 0.4 },
  cm_face: { kind: 'face', teleRed: 1, tele: 4, heroLamp: 0.3, rim: 3, kick: 2 },
  cm_floor: { kind: 'hall', ev: -0.3, teleRed: 1, tele: 1.5, teleGlow: 1.2, pend: 0.15, lamps: 0.9, crowdCrt: 0.5, crowdScr: 1.2, top: 0, far: 1.6 },
  cm_feet: { kind: 'hall', ev: 0.0, teleRed: 1, pend: 0.2, top: 0 },
  cm_row: { kind: 'face', teleRed: 1, tele: 7, heroLamp: 0.12, otherLamps: 0.2, crt: 0.2, scr: 0.2, kick: 0 },
  cm_head: { kind: 'hall', ev: 0.0, teleRed: 1, tele: 2.2, teleGlow: 1.5, pend: 0.3, top: 0 },
  cm_long: { kind: 'hall', ev: -0.2, teleRed: 1, tele: 2.2, teleGlow: 1.5, pend: 0.3, top: 0 },
};
/** The look at page time t, over the rows: the board is cold when cm_board begins and its lamps go red in the shot (story.js CM.red). L: lighting.js's row for this instant. */
export function comingLook(L, shot, t) {
  // v11 r3 walk2: THE FEET'S CLOSE-UP. The board, the only light, is behind what comes: of each foot it lit the outer slope of the instep and nothing else, a wedge that
  // points outwards (a foot whose own bone is 2 degrees out read as one turned out by 30 to 40: the director's "a dancer's first position"), and the toe cap, which
  // points at the lens, was black on a dark floor. A low cold lamp from the lens's side (lighting.js `rim`, placed at the feet and going with them) draws the toe caps
  // and no more: two shoes that point where they go, steel against the red. (?k={"cm":{"feetKey":{"lux":0}}} is the shot as it was lit.)
  if (shot && shot.name === 'cm_feet') { const K2 = comingClock(t), c = ko('feetKey', { lux: 1.4, back: -2.2, side: 0, up: 0.2, reach: 1.5, angle: 0.5 });
    if (K2 && c.lux > 0) { const o = ovRoot(K2); L.rim = c.lux; L.rimAt = [CM.x, 0.08, o.z]; L.rimBack = c.back; L.rimSide = c.side; L.rimUp = c.up; L.rimAim = 0; L.rimAngle = c.angle; L.rimReach = c.reach; L.rimHaze = 0; } return L; }
  const n = shot && shot.name; if (n !== 'cm_board' && n !== 'cm_long' && n !== 'cm_head') return L; const K = comingClock(t); if (!K) return L;
  if (n === 'cm_board') { if (K.part === 'a') L.teleRed = ramp(K.C, CM.red[0], CM.red[1], ease.linear); return L; }
  // the one that is taken: every lamp of the hall is behind it from these two lenses. A cold lamp from the lens's side and the moon's (lighting.js `rim`, used as a
  // key and placed where the body is at this instant) draws it out of the dark: white among the red
  // v11 march r2: (in cm_head that lamp stood half a metre before the overseer's chest and shone back through it at the one that is thrown: the watcher saw the
  //  overseer flash from black to grey for half a second, exactly while the candidate is taken. A scene lamp has no way to light one body and not the bodies beside
  //  it. In cm_head the taken one is lit by a light that is its OWN: takenFill, below. `headKey.old` > 0 brings the old lamp back, for the comparison only)
  const v = comingPlan().taken(K.P), G = CM.guards, c = ko(n === 'cm_long' ? 'longKey' : 'headKey', n === 'cm_long' ? { lux: 3.6, back: -4.5, side: -2.2, up: 2.6, reach: 3.5, angle: 0.5 } : { old: 0, back: -2.5, side: -1.5, up: 1.6, reach: 2.5, angle: 0.6 });
  const lux = n === 'cm_long' ? c.lux : (c.old || 0) * ramp(K.P, G.neck - 0.3, G.neck + 0.04);
  if (lux > 0) { L.rim = lux; L.rimAt = [v.x, lerp(1.1, 0.4, v.f), v.z]; L.rimBack = c.back; L.rimSide = c.side; L.rimUp = c.up; L.rimAim = 0; L.rimAngle = c.angle; L.rimReach = c.reach; L.rimHaze = 0; }
  return L;
}
/** v11 march r2: THE TAKEN ONE'S OWN LIGHT in cm_head. Every android of the film carries one light that falls on its own shell and on nothing else: the rectangle
 *  of its terminal (src/char/androidlook.js look.setScreen). From the instant it is torn out of its chair, and out of its desk lamp's pool, that rectangle is a
 *  cold panel on the lens's side of it, a little above the line to the lens, and goes with it: white among the red, and no black unit is touched by it.
 *  name: the window (story.js X); t: page time. Returns null (its terminal lights it, as always) or { centre, right, up (world metres; the panel faces right x up),
 *  gain (the panel's radiance), tint, mirror (its image in the visor and the coat) }.   ?k={"cm":{"headKey":{"lux":0}}} is the shot without it. */
export function takenFill(name, t) {
  if (name !== 'cmHead') return null; const K = comingClock(t); if (!K || K.part !== 'p') return null;
  const G = CM.guards, c = ko('headKey', { lux: 7, dist: 1.7, lift: 0.5, half: 0.6, mirror: 0.05, tint: [0.66, 0.8, 1.0] }), w = ramp(K.P, G.pull[0], G.pull[0] + 0.16); if (!(w > 0) || !(c.lux > 0)) return null;
  const v = comingPlan().taken(K.P), B = [v.x, lerp(1.1, 0.4, v.f), v.z], cam = headCam(t).pos, d = [cam[0] - B[0], cam[1] - B[1], cam[2] - B[2]], dl = Math.hypot(d[0], d[1], d[2]) || 1;
  const C = [B[0] + d[0] / dl * c.dist, B[1] + d[1] / dl * c.dist + c.lift, B[2] + d[2] / dl * c.dist], n = [B[0] - C[0], B[1] - C[1], B[2] - C[2]], nl = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= nl; n[1] /= nl; n[2] /= nl;
  const up = [-n[0] * n[1], 1 - n[1] * n[1], -n[2] * n[1]], ul = Math.hypot(up[0], up[1], up[2]) || 1, u = up.map(q => q / ul * c.half), r = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]];
  return { centre: C, right: r, up: u, gain: c.lux * w, tint: c.tint, mirror: c.mirror };
}
