// v11 owner21 metro2: NO DONUT NOW (the owner, 30 Nov 18:15): the insert is two carriages of ordinary riders. The names of the files and of DONUT stay (the cut list and the switch read them).
// donutplan.js (v11 owner10 donut). THE INSERT'S CLOCKS AND ITS LENS: pure numbers (no three: node tools load this file).
//
// The insert is 156 frames of screen time, u = 0 .. 156 (page time DONUT.a + u / 24). Two clocks run in it:
//   u            the screen's own: the lens, the carriage's people, the fat one, the donut, the crumbs
//   worldFrame   the frame of the opening flight that the PLACE stands at (everything of src/open2/: the train on the rail, the files, the lamps, the light): it goes
//                from J1 to J2 (24 frames) in those 156: the world is slowed while the lens is in the carriage (a speed ramp: it leaves the flight at the flight's own
//                rate, 1, and comes back to it at 1), so that the train has run 14 m, not 84, when the lens comes out of it, and the flight is met again where it was.
// THE CAR is the head car of `swarm`'s second train (swarm/paths.js TRAIN2, car 0): CAR(u) = its middle on the rail at worldFrame(u), O2 metres; the carriage's own
// frame: x along the car (+x = its rear: the train runs towards -x), y up from the car's base line (the rail's top, O2 y = 10.2), z across (+z = north, the wall's side).
//   lensAt(u) -> the same record as flight.js flightAt gives (O2 metres), C1 with the flight at both ends: at u = 0 it is flightAt(J1 / 24) with its velocity and the
//   turning of its look; at u = 156 it is flightAt(J2 / 24) likewise.
import { DONUT } from './donutcut.js';
import * as FL from './flight.js';
import { TRAIN2 } from './swarm/paths.js';
// v11 introB: (with the switch on, the insert's two clocks and its lens are src/open2/introb/plan.js's: three marked lines below)
import { INTROB_ON } from './introb/cut.js';
import * as IBP from './introb/plan.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, DEG = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], len = a => Math.hypot(a[0], a[1], a[2]);
export const N = DONUT.frames, J1 = DONUT.J1, J2 = DONUT.J2;

/** a cubic through keys in time whose slopes cannot overshoot (Fritsch-Carlson), or a key's own slope where it gives one: X, Y, M (per unit of X; undefined = found) -> x -> [y, dy/dx] */
export function hermite(X, Y, M) { const n = X.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (() => { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); })();
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], q = a * a + b * b; if (q > 9) { const t = 3 / Math.sqrt(q); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  for (let i = 0; i < n; i++) if (M && M[i] !== undefined) m[i] = M[i];
  return x => { if (x <= X[0]) return [Y[0] + m[0] * (x - X[0]), m[0]]; if (x >= X[n - 1]) return [Y[n - 1] + m[n - 1] * (x - X[n - 1]), m[n - 1]];
    let i = 0; while (X[i + 1] < x) i++; const h = X[i + 1] - X[i], u = (x - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return [(2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * Y[i + 1] + (u3 - u2) * h * m[i + 1],
      ((6 * u2 - 6 * u) * Y[i] + (3 * u2 - 4 * u + 1) * h * m[i] + (-6 * u2 + 6 * u) * Y[i + 1] + (3 * u2 - 2 * u) * h * m[i + 1]) / h]; }; }
const track1 = (keys, m0, m1) => hermite(keys.map(k => k[0]), keys.map(k => k[1]), keys.map((k, i) => (i === 0 ? m0 : i === keys.length - 1 ? m1 : undefined)));
/** a path through points keyed in time: keys [[u, [x, y, z]]], v0 / v1: the velocity (per frame) at the two ends, if given -> u -> { p, v } */
const track3 = (keys, v0, v1) => { const F = [0, 1, 2].map(c => hermite(keys.map(k => k[0]), keys.map(k => k[1][c]), keys.map((k, i) => (i === 0 && v0 ? v0[c] : i === keys.length - 1 && v1 ? v1[c] : undefined)))); return u => { const r = F.map(f => f(u)); return { p: r.map(q => q[0]), v: r.map(q => q[1]) }; }; };

// ---- THE BEATS, in frames of the insert --------------------------------------------------------------------------------------------------------------------
// v11 owner11 donut: (no look back: in, the aisle, the rider about to eat (52 .. 68), through the hole (75), out (80), up to the flight)
// v11 owner21 metro2: (the owner, 18:15: "the bros did not approve of the donut ... we're going to go through one carriage and then the next carriage, and then we're going to go
// out the window ... just passengers ... nothing out of the ordinary. We're just exploring the world." In by the broken light (20); down the head car's aisle, over the shoulder
// of one who reads its phone at a strap (35 .. 41); the door at its end and the gangway (62 .. 66); the second car: over the shoulder of one who types (69 .. 75); out by an open
// light of the SECOND car (88); up the face to the flight. No donut, no gag.)
export const BEAT = { leave: 0, window: 20, aisle: 30, reader: 38, door: 63, typist: 72, out: 88, join: N };
/** the second car's own frame begins this far along the first's (swarm/paths.js: a train's pitch) */
export const PITCH = TRAIN2.pitch;
/** debugging only (?k={"donut":{"cam":[px,py,pz, lx,ly,lz, focal]}}, the carriage's frame): a lens that stands still; null in the film */
export const DBG = { cam: null, cams: null };      // cams: { "<floor(u / 4)>": [px,py,pz, lx,ly,lz, focal] }: a lens for those four frames only

// ---- the world's clock -------------------------------------------------------------------------------------------------------------------------------------
// v11 owner21 metro2: (to 20 as it was; in the two cars the place runs at a seventh of its rate: the yard goes by in the lights; it is back at 1 at the join)
const WF = track1([[0, J1], [8, J1 + 6.3], [20, J1 + 8.8], [54, J1 + 13.6], [88, J1 + 18.6], [N, J2]], 1, 1);
/** the frame of the flight the place stands at, u frames into the insert; and its rate (world frames a screen frame) */
export const worldFrame = u => (INTROB_ON ? IBP.worldFrame(u) /* v11 introB */ : u <= 0 ? J1 + u : u >= N ? J2 + (u - N) : WF(u)[0]);
export const worldRate = u => (INTROB_ON ? IBP.worldRate(u) /* v11 introB */ : u <= 0 || u >= N ? 1 : WF(u)[1]);
/** page time -> the frame of the flight the place stands at (T0 = story.js X.open2.a): the insert's own window is mapped through worldFrame, every other time is the flight's own */
export const frameOfPage = (t, T0) => (t >= DONUT.a - 0.5 && t < DONUT.b + 0.5 ? worldFrame((t - DONUT.a) * 24) : (t - T0) * 24);
export const uOfPage = t => (t - DONUT.a) * 24;

// ---- the car ------------------------------------------------------------------------------------------------------------------------------------------------
export const CARN = 0, TRAIN = TRAIN2;
/** the car's own frame at flight frame f: its origin in O2 metres (the middle of the car on its base line) */
export const carAtFrame = f => [TRAIN.carX(CARN, f), TRAIN.y, TRAIN.z];
export const carAt = u => carAtFrame(worldFrame(u));
/** the car's velocity, metres a screen frame */
const carVel = u => { const h = 0.25, a = carAt(u - h), b = carAt(u + h); return mul(sub(b, a), 1 / (2 * h)); };
export const toO2 = (u, p) => add(carAt(u), p), toCar = (u, p) => sub(p, carAt(u));

// ---- the carriage's own places that the lens is flown to (the carriage's frame; donut.js builds exactly these) --------------------------------------------------
export const PLACE = {
  winIn: [-2.9, 1.70, -1.27],          // the middle of the broken light it comes in by (the south side, the second window from the front)
  // v11 owner21 metro2: (all in the FIRST car's frame; the second car's own x is this less PITCH)
  winOut: [TRAIN2.pitch - 1.45, 1.70, 1.27],      // the middle of the open light it leaves by: the north side of the SECOND car, its third window
  outDir: [0.60, 0.04, 0.80],                     // the way it goes out
  reader: [-0.20, 0, -0.27],                      // the one who reads its phone at a strap in the first car (the floor point under it), facing the car's rear: the lens goes over its right shoulder
  readerPhone: [0.09, 1.70, -0.12],               // about where its phone is (donut.js gives the hand the same place)
  typist: [TRAIN2.pitch - 4.60, 0, 0.84],         // the one who types, on the cross seat by the second car's door, facing the car's rear: the lens goes over its left shoulder
  typistScreen: [TRAIN2.pitch - 4.60 + 0.41, 1.05, 0.84],
  door: [5.72, TRAIN2.pitch - 5.72],              // the two inner end walls the open doorway is in (the gangway between them)
};

// ---- the lens's path ------------------------------------------------------------------------------------------------------------------------------------------
let PLAN = null;
function plan() { if (PLAN) return PLAN;
  const st = f => { const c = FL.flightAt(f / 24), h = 0.25, a = FL.flightAt((f - h) / 24), b = FL.flightAt((f + h) / 24), d = sub(c.look, c.pos), l = len(d), ang = q => { const e = sub(q.look, q.pos), m = len(e); return [Math.atan2(e[0], e[2]) / DEG, Math.asin(e[1] / m) / DEG]; }, A = ang(a), B = ang(b);
    return { c, v: mul(sub(b.pos, a.pos), 1 / (2 * h)), ang: ang(c), dang: [(B[0] - A[0]) / (2 * h), (B[1] - A[1]) / (2 * h)], droll: (b.roll - a.roll) / (2 * h) / DEG }; };
  const S1 = st(J1), S2 = st(J2);
  // v11 owner21 metro2: the two cars (the first's frame), u = 20 .. 88: in by the broken light; a left turn; down the aisle past the two who talk; over the right shoulder of
  // the one who reads its phone at a strap (35 .. 41, slower); down to the height of the seated heads; the open door and the gangway (62 .. 66); up over the left shoulder of
  // the one who types on the cross seat (69 .. 75, slower); down the second car; out by its open light (88). Then straight up the face to the flight.
  const vIn = [0.10, 0.012, 0.22], WO = PLACE.winOut, OD = PLACE.outDir, onAxis = s => [WO[0] + OD[0] * s, WO[1] + OD[1] * s, WO[2] + OD[2] * s], vOut = [OD[0] * 0.46, OD[1] * 0.46 + 0.01, OD[2] * 0.46];
  const LOC = track3([[20, PLACE.winIn], [25, [-2.45, 1.78, -0.45]], [30, [-1.78, 1.86, 0.06]], [35, [-1.05, 2.00, 0.16]], [41, [-0.22, 1.98, 0.26]], [45, [0.62, 1.80, 0.12]], [49, [1.62, 1.60, 0.16]], [53, [2.70, 1.50, 0.12]],
    [57, [3.80, 1.50, -0.14]], [60, [4.62, 1.51, -0.18]], [63, [5.45, 1.52, 0.0]], [66, [6.25, 1.58, 0.06]], [69, [6.92, 1.80, 0.30]], [72, [7.36, 1.90, 0.32]], [75, [7.80, 1.86, 0.34]], [78, [8.32, 1.70, 0.28]], [81, [8.98, 1.60, 0.20]],
    [84, [9.70, 1.62, 0.40]], [86, [10.22, 1.66, 0.78]], [88, WO]], vIn, vOut);
  const T_OUT = 88, pIn = add(carAt(20), PLACE.winIn), vInW = add(carVel(20), vIn), l80 = LOC(T_OUT), pOut = add(carAt(T_OUT), l80.p), vOutW = add(carVel(T_OUT), vOut);
  // up from the yard, over the parapet (its top is y 10.75 at z 60 .. 60.26; INTAKE 01 is stencilled on its face under the lens) and in
  const A = track3([[0, S1.c.pos], [6, [pIn[0] + 0.72, 4.75, 55.7]], [12, [pIn[0] + 0.42, 8.95, 58.35]], [16, [pIn[0] + 0.16, 11.12, 59.6]], [20, pIn]], S1.v, vInW);
  // out of the second car's window, and up the face to the flight
  const F = track3([[T_OUT, pOut], [N, S2.c.pos]], vOutW, S2.v);
  const pos = u => (u <= 20 ? A(u) : u < T_OUT ? (() => { const l = LOC(u); return { p: add(carAt(u), l.p), v: add(carVel(u), l.v) }; })() : F(u));
  // where it looks: keys of two angles (yaw: 0 = +z, + = towards +x; pitch), found from a target in the carriage's frame (c), in O2 metres (w), or given
  const RP = PLACE.readerPhone, TS = PLACE.typistScreen;
  const LK = [[8, { c: [-2.9, 1.82, -1.3] }], [13, { c: PLACE.winIn }], [17, { c: [-2.8, 1.72, -0.9] }], [20, { c: [-2.3, 1.80, 0.7] }], [25, { c: [-1.2, 1.66, 0.62] }], [30, { c: [0.0, 1.52, 0.02] }], [35, { c: RP }], [38, { c: RP }], [41, { c: [RP[0] + 0.9, RP[1] - 0.22, RP[2] + 0.26] }],
    [45, { c: [2.6, 1.28, 0.30] }], [49, { c: [4.0, 1.30, -0.10] }], [53, { c: [5.4, 1.38, 0.05] }], [57, { c: [7.0, 1.44, 0.0] }], [61, { c: [8.3, 1.42, 0.04] }], [64, { c: [8.6, 1.36, 0.16] }], [67, { c: [TS[0], TS[1] + 0.16, TS[2] - 0.12] }], [70, { c: TS }], [73, { c: TS }], [76, { c: [9.3, 1.22, 0.85] }],
    [79, { c: [9.5, 1.38, 0.95] }], [82, { c: [10.4, 1.55, 1.05] }], [84, { c: [10.6, 1.62, 1.10] }], [86, { c: onAxis(0.5) }], [88, { c: onAxis(1.6) }], [90, { c: onAxis(3.0) }], [98, { yaw: S2.ang[0] - 4, pitch: S2.ang[1] - 5 }]];
  const AK = [[0, S1.ang]]; for (const [u, k] of LK) { let a; if (k.yaw !== undefined) a = [k.yaw, k.pitch]; else { const p = pos(u).p, q = k.w || add(carAt(u), k.c), d = sub(q, p), l = len(d); a = [Math.atan2(d[0], d[2]) / DEG, Math.asin(d[1] / l) / DEG]; }
    const last = AK[AK.length - 1][1]; while (a[0] - last[0] > 180) a[0] -= 360; while (a[0] - last[0] < -180) a[0] += 360; AK.push([u, a]); }
  { const a = S2.ang.slice(), last = AK[AK.length - 1][1]; while (a[0] - last[0] > 180) a[0] -= 360; while (a[0] - last[0] < -180) a[0] += 360; AK.push([N, a]); }
  const YAW = hermite(AK.map(k => k[0]), AK.map(k => k[1][0]), AK.map((k, i) => (i === 0 ? S1.dang[0] : i === AK.length - 1 ? S2.dang[0] : undefined)));
  const PIT = hermite(AK.map(k => k[0]), AK.map(k => k[1][1]), AK.map((k, i) => (i === 0 ? S1.dang[1] : i === AK.length - 1 ? S2.dang[1] : undefined)));
  // (+ = it banks to its LEFT, as the flight's)
  // v11 owner21 metro2: (roll, lens, stop, near plane and focus for the two cars)
  const ROLL = track1([[0, S1.c.roll / DEG], [10, -3], [20, 7], [25, 17], [31, 4], [36, -3], [42, 3], [48, -3], [55, 2], [63, 0], [68, 6], [72, 2], [78, -5], [84, 8], [88, 12], [93, -9], [99, -2], [N, S2.c.roll / DEG]], S1.droll, S2.droll);
  const FOCAL = track1([[0, S1.c.focal], [60, 20], [N, S2.c.focal]], 0, 0);
  const FSTOP = track1([[0, S1.c.fstop], [20, 2.8], [30, 4], [36, 5.6], [42, 5.6], [48, 4], [64, 4], [70, 5.6], [75, 5.6], [80, 4], [88, 4], [96, 2.8], [N, S2.c.fstop]], 0, 0);
  const NEAR = track1([[0, S1.c.near], [12, S1.c.near], [18, 0.03], [86, 0.03], [95, S2.c.near], [N, S2.c.near]], 0, 0);
  // what is held sharp: metres along the axis (a number), or the distance to a place of the carriage
  const FK = [[0, S1.c.focus], [8, { c: PLACE.winIn }], [16, { c: PLACE.winIn }], [20, 1.3], [26, 1.4], [31, { c: RP }], [35, { c: RP }], [40, { c: RP }], [45, 1.5], [52, 1.9], [60, 2.0], [65, { c: TS }], [69, { c: TS }], [74, { c: TS }], [78, 1.4], [84, 1.3], [88, 1.6],
    [96, 7], [N, S2.c.focus]].map(([u, k]) => [u, typeof k === 'number' ? k : Math.max(0.05, len(sub(add(carAt(u), k.c), pos(u).p)))]);
  const FOCUS = track1(FK, 0, 0);
  return (PLAN = { pos, YAW, PIT, ROLL, FOCAL, FSTOP, NEAR, FOCUS, S1, S2 }); }

/** The lens u frames into the insert (a real number), O2 metres: the record flight.js flightAt gives. */
export function lensAt(u) {
  // v11 owner21 metro2: (the debugging lens)
  if (DBG.cam || (DBG.cams && DBG.cams[Math.floor(u / 4)])) { const c = DBG.cam || DBG.cams[Math.floor(u / 4)], o = carAt(u), p = add(o, [c[0], c[1], c[2]]), q = add(o, [c[3], c[4], c[5]]), d = sub(q, p), l = len(d), dir = mul(d, 1 / l); return { pos: p, look: q, roll: 0, focal: c[6] || 20, fstop: c[7] || 8, focus: l, focusOn: q, near: 0.02, far: FL.FAR, speed: 0, v: [0, 0, 0], s: 0, frame: worldFrame(u), u, dir, yaw: 0, pitch: 0 }; }
  if (INTROB_ON) return IBP.lensAt(u);      // v11 introB
  if (u <= 0) return FL.flightAt((J1 + u) / 24); if (u >= N) return FL.flightAt((J2 + u - N) / 24);
  const P = plan(), q = P.pos(u), y = P.YAW(u)[0] * DEG, p = P.PIT(u)[0] * DEG, dir = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], focus = Math.max(0.03, P.FOCUS(u)[0]);
  const v = mul(q.v, 24);
  return { pos: q.p, look: add(q.p, mul(dir, Math.max(focus, 0.2))), roll: P.ROLL(u)[0] * DEG, focal: P.FOCAL(u)[0], fstop: P.FSTOP(u)[0], focus, focusOn: add(q.p, mul(dir, focus)), near: Math.max(0.003, P.NEAR(u)[0]), far: FL.FAR, speed: len(v), v, s: 0, frame: worldFrame(u), u, dir, yaw: P.YAW(u)[0], pitch: P.PIT(u)[0] };
}
/** The same for src/film/film.js (world metres), at page time t. */
export function camAtPage(t, toWorld) { const c = lensAt(uOfPage(t)); return { pos: toWorld(c.pos), look: toWorld(c.look), roll: c.roll, focal: c.focal, fstop: c.fstop, focusOn: toWorld(c.focusOn), near: c.near, far: c.far, sway: 0, squeeze: 1.25, speed: c.speed }; }
