// flight.js (v11 r3 open2, THE ARCHITECT'S: the route and its clock are fixed here; the `fly` system adds its dynamics through setDynamics, never here).
// THE FLIGHT: ten seconds, 240 frames, one move of one lens. AMENDMENT B of the bible: it BEGINS ON THE REGISTER (frames 0 to 106: the fly on one freshly cut name, the
// retreat, the cast words, the hanging rain, one saccade, the dive to the wire) and goes on, UNCHANGED BY A MILLIMETRE FROM FRAME 106, through the wire, across the
// yard, up the wall and in by his window; then, without a cut, the first shot of the cell scene (cell_fly), which is the same move going on inside the room.
//
//   TWO PARTS, ONE MOVE.  f >= 106: "THE KEPT FLIGHT": the code below marked KEPT is the flight as it was before Amendment B, to the bit (its keys before 106 are
//                         still in it, because its curve, its clock and its roll at 106 .. 111 are made from them; they are no longer flown).
//                         f <  106: "THE REGISTER": keys in time (REG), solved BACKWARDS from the kept flight's state at 106: the same place, the same velocity
//                         (1.31 m/s along +Z), the same look, roll, lens, focus and near plane, so that 105 -> 106 is an ordinary pair of neighbouring frames.
//
//   BEATS            the beats, in FRAMES of the flight (frame f is at f / 24 s; page time = X.open2.a + f / 24)
//   SEGMENTS         the five shots the flight is rendered as (one unbroken move: a shot here is only a stretch with its own number of samples)
//   flightAt(tau)    tau = seconds into the flight (0 .. 10; it is defined a little beyond both ends) -> the lens, in O2 METRES (src/open2/map.js):
//                    { pos, look, roll (radians), focal (mm on 36 mm), fstop, focus (m, along the axis), focusOn [x, y, z], near, far, speed (m/s), v [x, y, z], s (m along the route) }
//   camAt(tau)       the same in WORLD metres, as a shot's camera record for src/film/film.js ({ pos, look, roll, focal, fstop, focusOn, near, far, sway: 0, squeeze })
//   flyCellWindow(t, L)   the cell scene's first shot: t = seconds into the cell scene, L = { p, n, f, track } (the landing place on the helmet: src/film/cellscene.js), the CELL'S
//                    metres; the same record as src/film/oner.js flyCell gave (which it replaces): it begins where flightAt(10) ends, at the same velocity.
//   placeAt(f)       the lens's place at frame f, its metres along the route, its speed;  routeAt(s): the point s metres along the route;  KEYS: the keys of both parts
//   clearance(p)     how far a point (O2 metres) is from the route's centre line, and at which frame the lens is nearest to it
//   REG, regAt(f)    the Register part's keys, and its lens with the angles (yaw to the RIGHT of +Z, pitch, degrees) for the tools
// Everything is a pure function of time. Imports: the map and the film's small helpers only (tools load this file in node).
import { clamp, lerp, fbm1 } from '../film/util.js';
import { WIRE, HERO, YARD, WALL, REGISTER, PLATE, APRON, plateToO2, toWorld, cellToO2, o2ToCell } from './map.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, smr = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const FPS = 24, FRAMES = 240;

/** The beats, in frames of the flight. Every one is a whole frame. (0 .. 105: THE REGISTER, Amendment B; from `wire` on: the kept flight, as it was.) */
export const BEATS = {
  macro: 0,          // FRAME 0: the fly on the wet steel, head up, astride the first stroke of GLM 5.4, which still glows; the cutting head and its sparks beyond; a star beside it; the city as discs of light past the drum's limb. It holds to 15: the fly rubs its forelegs, a bead runs down a trench, the cutter creeps
  cutdone: 13,       // the cutter finishes the 4 and lifts: its arc goes out (it slides to the empty verdict cell: there at 21, and waits)
  spark: 14,         // a spark lands 1 cm from the fly
  takeoff: 15,       // it jumps: straight at the lens and over it (16, 17: wing-blur and its pale underside fill the frame; its shadow sweeps along the names)
  become: 17,        // from here the lens IS the fly: it backs away from the wall, facing it
  name: 20,          // GLM 5.4 reads (19 to 31): the star to its left, its verdict cell EMPTY to its right, the cutting head waiting at it
  friends: 26,       // the three lines above: GLM 5.3, KIMI K3.1 PRO, DEEPSEEK V4 PRO, their cells blank; over them older lines, each HELD and a dimple
  words: 38,         // HALDEN / RELEASE REVIEW, cast in steel on the ring's rim, lit warm from below: both lines whole in the frame and square-on from 36 to 56 (seen from the gallery's rail, looking 19 to 6 degrees up)
  pass: 46,          // THE ONE IT LETS PASS: it is abreast of the overseer A at 41.5, 0.45 m from its head, hops back, and HANGS from 46 to 52 with the black shell at the right of the frame, 1.1 to 1.45 m off, the Register bent round its rim; the red bar slides once (44 to 50) and it does not move
  drill: 46,         // three metres to the left the second arm drills a cell through (sparks 44 to 48): at 47 a new star opens
  pitchup: 56,       // it darts back and up and looks up: ring over ring, turning; the veils of water; beyond the right limb THE MOON and the older Registers
  rain: 60,          // THE HANGING RAIN: eight frames, 60 to 67 (the lens's state is one from 60.0 to 68.0): it falls at the speed of the water: the beads hang still round the lens, the tower in each, upside down
  saccade: 68,       // one saccade, 68 to 78: 155 degrees to the LEFT, banked 35
  lamp: 73,          // a flying lamp that travels with the turn is sharp for this one frame, 1.9 m off
  board: 78,         // the saccade lands on the portal's board: HALDEN / RELEASE REVIEW in white phosphor, the eye over it. THE DIVE: 78 to 106
  blink: 84,         // the eye blinks once (80 to 88)
  skim: 100,         // 1.5 m over the apron's long puddle; the board has left the top of the frame
  wire: 106,         // the wire sharp and beaded, 0.40 to 0.30 m from the lens, for the five frames 106 .. 110
  through: 112,      // the lens is IN the plane of the outer fence, in the middle of one diamond (frame 112 exactly); the drops shake loose
  coil: 122,         // over the razor coil of the inner fence, 0.4 m under the lens
  reveal: 125,       // ROBOTLAND: the lens hangs over the inner fence from 123 to 129: the yard, its files, the towers, the wall
  stoop: 129,        // it stoops to the file
  heads: 139,        // over the file, between a white helmet (ahead on its left, 1 m) and a black unit (ahead on its right, 2 m): it hangs from 139 to 145, and BOTH HEADS TURN TO IT
  file: 145,         // it darts along the single file, 0.9 m to its right and 0.45 m over the helmets, at 24 to 31 m/s
  beam: 160,         // a searchlight's beam crosses the file ahead and the lens goes through it (160 to 163)
  pull: 176,         // it pulls up: the wall fills the frame
  face: 190,         // it is climbing the face, 4.5 m from it, at 38 m/s: windows stream down the frame
  level: 212,        // it passes the height of his window, slowing
  apex: 221,         // the top of its climb: 3.5 m over his window and 3.3 m out from the wall, all but at rest, looking down the moon's own line at it
  glide: 222,        // it comes down that line
  bars: 231,         // it hangs before his window from 231 to 236, 0.5 m from the bars: the bars sharp (231, 232), then, behind them, him (234 .. 236)
  enter: 236,        // it goes for the light that is out
  join: 240 };       // the lens is 10 mm inside the wall's outer face: frame 0 of the cell scene. Nothing of the outside is in the frame any more

/** The five stretches the flight is rendered as: [name, first frame, last frame + 1, samples a frame]. Each is a shot of src/film/shots.js; the lens does not know.
 *  (Amendment B: the first two are the Register's: the macro, the take-off and the names at 128 samples; the rest of it at 96. From 104 on: as they were.) */
export const SEGMENTS = [['o2_macro', 0, 34, 128], ['o2_register', 34, 104, 96], ['o2_wire', 104, 129, 128], ['o2_yard', 129, 190, 96], ['o2_face', 190, 240, 96]];
/** Where the kept flight takes over: from this frame on nothing of the lens has changed since before Amendment B. */
export const KEPT_FROM = 106;

// ---- the places the route is tied to ------------------------------------------------------------------------------------------------------------------------
// KEPT: (the lantern, the fly on it and the sign's board as the map had them before Amendment B: the kept flight's curve before 106 is made from them, to the bit)
const LN = { axis: [1.550, 1.030, -21.519] }, FLY0 = [1.550 + Math.sin(0.21) * 0.045, 1.030 - 0.005, -21.519 - Math.cos(0.21) * 0.045];
/** The way in: from the hang before his window, through the middle of the light that is out, towards his helmet. D_IN = its direction (the same in O2 and in the cell). */
export const GATE = cellToO2([-0.510, 3.042, -2.775]);                       // the middle of the opening between the bars (the bars' plane)
export const D_IN = nrm([-0.179, -0.654, 0.735]);
export const JOIN = add(GATE, mul(D_IN, (HERO.centre[2] + 0.010 - GATE[2]) / D_IN[2]));      // on that line, 10 mm inside the outer face
export const HANG = add(GATE, mul(D_IN, -0.50));                             // where it hangs: 0.5 m short of the bars, on the same line
export const V_JOIN = 3.0;                                                    // m/s at the join, along D_IN
const IN1 = cellToO2([-0.60, 2.55, -2.15]), IN2 = cellToO2([-0.35, 2.15, -1.20]);      // the first two waypoints inside the cell (shared with flyCellWindow, so that the join is smooth)

const onLine = s => add(GATE, mul(D_IN, -s)), Z = WALL.z;      // the point s metres short of the bars on the way in; the wall's face
/** KEPT. The kept flight's keys: [frame, [x, y, z]] in O2 metres (those before 106 are no longer flown: see the head of this file). */
const KEYS_KEPT = [
  [0, add(FLY0, [0.002, -0.0013, -0.105])],                   // 105 mm from the fly
  [28, add(FLY0, [0.006, -0.001, -0.099])],                   // a creep of 6 mm towards it in 28 frames
  [36, add(FLY0, [0.075, -0.012, -0.215])],                   // drawing back and to the left as it takes off
  [46, [1.835, 1.010, -22.060]],                               // THE LANTERN WHOLE: 0.6 m from it
  [50, [1.850, 1.012, -22.045]],
  [56, [1.915, 1.030, -21.560]],                               // past the lantern on its left, 0.36 m from its axis
  [62, [1.640, 0.900, -20.300]],
  [66, [1.050, 0.700, -17.900]],                               // through the grass
  [70, [0.560, 0.520, -15.600]],                               // over the puddle (its near edge is z = -16.25)
  [74, [0.330, 0.460, -13.300]],
  [78, [0.000, 0.800, -11.500]],                               // up out of the grass
  [84, [-0.420, 1.380, -9.750]],
  [88, [-0.560, 1.530, -9.130]],                               // the sign: hang
  [92, [-0.580, 1.560, -8.960]],
  [96, [-0.540, 1.585, -8.800]],
  [100, [-0.470, 1.615, -6.900]],                              // the dart: the sign's board passes 0.3 m to the right
  [104, [-0.560, 1.622, -2.300]],
  [106, [-0.600, 1.620, -0.400]],                              // the wire: hang, 0.40 m from it
  [110, [-0.600, 1.620, -0.300]],
  [112, [WIRE.diamond[0], WIRE.diamond[1], WIRE.diamond[2]]],  // THROUGH THE DIAMOND
  [114, [-0.590, 1.700, 1.300]],
  [118, [-0.420, 2.800, 5.000]],
  [122, [-0.240, 3.980, 8.000]],                               // over the inner fence's coil (its top is y = 3.60)
  [125, [-0.160, 4.210, 8.900]],                               // ROBOTLAND: hang
  [129, [-0.080, 4.190, 9.450]],
  [133, [0.040, 3.550, 12.400]],                               // the stoop
  [139, [0.100, 2.300, 19.000]],                               // over the file: it hangs a beat between two heads that turn to it
  [142, [0.100, 2.220, 19.800]],
  [145, [0.100, 2.200, 20.600]],
  [151, [0.100, 2.200, 26.500]],                               // the dart along the file
  [159, [0.090, 2.200, 36.300]],
  [168, [0.060, 2.250, 47.800]],
  [176, [0.030, 2.900, Z - 18.400]],                           // the pull-up
  [182, [0.000, 6.500, Z - 11.000]],
  [188, [0.050, 14.000, Z - 6.200]],
  [194, [0.120, 23.500, Z - 4.600]],                           // the face, 4.6 m from it
  [200, [0.200, 33.000, Z - 4.400]],
  [206, [0.300, 41.500, Z - 4.200]],
  [212, [0.420, 48.000, Z - 3.900]],                           // level with his window
  [217, [0.600, 51.300, Z - 3.550]],
  [221, add(onLine(4.6), [-0.03, 0.45, 0.06])],                // the apex, a little over the way in
  [224, add(onLine(3.8), [0, 0.10, 0])],
  [227, onLine(1.9)],                                           // down the moon's line
  [229, onLine(0.95)],
  [231, onLine(0.60)],                                          // before his window: hang
  [236, HANG],
  [240, JOIN],
  [247.2, IN1], [256.8, IN2]];                                  // (beyond the join: the first of the cell, so that the curve and the speed arrive right)

// ---- a route through points: centripetal Catmull-Rom, with a table of length -----------------------------------------------------------------------------
function makeRoute(P) {
  const n = P.length, seg = [], S = [0];
  const cr = (p0, p1, p2, p3, u) => {      // centripetal: knots by the square root of the chords
    const d = (a, b) => Math.max(Math.sqrt(len(sub(b, a))), 1e-4), t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), t = t1 + (t2 - t1) * u;
    const A1 = add(mul(p0, (t1 - t) / (t1 - t0)), mul(p1, (t - t0) / (t1 - t0))), A2 = add(mul(p1, (t2 - t) / (t2 - t1)), mul(p2, (t - t1) / (t2 - t1))), A3 = add(mul(p2, (t3 - t) / (t3 - t2)), mul(p3, (t - t2) / (t3 - t2)));
    const B1 = add(mul(A1, (t2 - t) / (t2 - t0)), mul(A2, (t - t0) / (t2 - t0))), B2 = add(mul(A2, (t3 - t) / (t3 - t1)), mul(A3, (t - t1) / (t3 - t1)));
    return add(mul(B1, (t2 - t) / (t2 - t1)), mul(B2, (t - t1) / (t2 - t1))); };
  const ext = (a, b) => add(a, sub(a, b)), N = 48;
  for (let i = 0; i < n - 1; i++) { const p0 = i > 0 ? P[i - 1] : ext(P[0], P[1]), p3 = i + 2 < n ? P[i + 2] : ext(P[n - 1], P[n - 2]), pts = [];
    for (let k = 0; k <= N; k++) pts.push(cr(p0, P[i], P[i + 1], p3, k / N));
    const L = [0]; for (let k = 1; k <= N; k++) L.push(L[k - 1] + len(sub(pts[k], pts[k - 1]))); seg.push({ pts, L }); S.push(S[i] + L[N]); }
  const at = s => { s = clamp(s, 0, S[n - 1]); let i = 0; while (i < n - 2 && S[i + 1] < s) i++; const g = seg[i], x = s - S[i]; let k = 0; while (k < N - 1 && g.L[k + 1] < x) k++;
    const u = (x - g.L[k]) / Math.max(g.L[k + 1] - g.L[k], 1e-9); return mix(g.pts[k], g.pts[k + 1], clamp(u)); };
  return { S, at, length: S[n - 1] };
}
/** Monotone cubic through (x_i, y_i) (Fritsch-Carlson); m0 / m1: the slope at the two ends, if given. Returns x -> [y, dy/dx]. */
function monotone(X, Y, m0, m1) {
  const n = X.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = m0 ?? d[0]; m[n - 1] = m1 ?? d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (() => { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); })();
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], q = a * a + b * b; if (q > 9) { const t = 3 / Math.sqrt(q); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  return x => { if (x <= X[0]) return [Y[0] + m[0] * (x - X[0]), m[0]]; if (x >= X[n - 1]) return [Y[n - 1] + m[n - 1] * (x - X[n - 1]), m[n - 1]];
    let i = 0; while (X[i + 1] < x) i++; const h = X[i + 1] - X[i], u = (x - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return [(2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * Y[i + 1] + (u3 - u2) * h * m[i + 1],
      ((6 * u2 - 6 * u) * Y[i] + (3 * u2 - 4 * u + 1) * h * m[i] + (-6 * u2 + 6 * u) * Y[i + 1] + (3 * u2 - 2 * u) * h * m[i + 1]) / h]; };
}
/** A track through time-keyed values (numbers or vectors), smooth and without overshoot: keys = [[frame, value], ...] -> frame -> value. */
function trackOf(keys) { const X = keys.map(k => k[0]), vec = Array.isArray(keys[0][1]), dim = vec ? keys[0][1].length : 1, F = [];
  for (let c = 0; c < dim; c++) F.push(monotone(X, keys.map(k => (vec ? k[1][c] : k[1]))));
  return f => (vec ? F.map(g => g(f)[0]) : F[0](f)[0]); }

const ROUTE_KEPT = makeRoute(KEYS_KEPT.map(k => k[1]));
const iJoin = KEYS_KEPT.findIndex(k => k[0] === BEATS.join);
// metres along the route against frames; at the join the speed is V_JOIN (so that the cell's leg takes over at the same speed)
const clock = (() => { const X = KEYS_KEPT.map(k => k[0]), Y = ROUTE_KEPT.S.slice(); const m = monotone(X.slice(0, iJoin + 1), Y.slice(0, iJoin + 1), 0, V_JOIN / FPS), m2 = monotone(X.slice(iJoin), Y.slice(iJoin), V_JOIN / FPS, undefined);
  return f => (f <= BEATS.join ? m(f) : m2(f)); })();
/** KEPT. The kept flight's place at frame f (a real number), its metres along its route, its speed (m/s). */
function placeKept(f) { const [s, ds] = clock(f), p = ROUTE_KEPT.at(s); return { p, s, speed: ds * FPS }; }

// ---- where it looks (O2 metres) ----------------------------------------------------------------------------------------------------------------------------
const SG = [-1.272, 1.55, -7.264], DI = WIRE.diamond, HW = HERO.centre, HELM = HERO.helmet;
// KEPT: (the first path of the fly round the lantern: the kept flight's look and focus before 62 followed it)
const SEEN = trackOf([[0, FLY0], [30, FLY0], [34, add(FLY0, [0.022, 0.014, -0.030])], [38, add(LN.axis, [0.160, 0.060, -0.100])], [44, add(LN.axis, [0.240, 0.070, 0.040])], [50, add(LN.axis, [0.200, 0.050, 0.300])],
  [54, add(LN.axis, [0.140, 0.000, 0.850])], [58, add(LN.axis, [0.050, -0.090, 1.900])], [62, add(placeKept(62).p, [0, -0.045, 0.060])], [64, add(placeKept(64).p, [0, -0.090, 0.020])]]);
// (up the face it looks at the wall above it, at a pitch that comes down as it slows: the point of the wall's plane it looks at)
const wallAt = (f, pitch) => { const p = placeKept(f).p; return [0.03, p[1] + (WALL.z - p[2]) * Math.tan(pitch * Math.PI / 180), WALL.z]; };
const LOOK = trackOf([
  [0, add(FLY0, [-0.1137, 0.0511, 0.895])], [28, add(FLY0, [-0.110, 0.049, 0.90])],                  // the fly left of the middle and under it; the wall beyond
  [36, add(LN.axis, [0.100, 0.030, 0.0])], [46, add(LN.axis, [0.130, 0.020, 0.0])], [50, add(LN.axis, [0.150, 0.020, 0.10])],      // the lantern whole, right of the middle; the fly beside it
  [56, add(LN.axis, [0.100, -0.050, 2.2])], [62, [1.20, 0.72, -16.5]], [66, [0.55, 0.25, -14.2]],           // after the fly; then down at the water
  [70, [0.30, 0.10, -12.9]], [74, [-0.30, 0.75, -9.5]], [78, [-0.90, 1.35, -7.6]],                     // the far end of the puddle; up to the sign
  [84, SG], [96, add(SG, [0.02, 0.0, 0.0])],                                                            // THE SIGN
  [101, [-0.90, 1.62, -2.0]], [104, DI], [110, DI], [112, add(DI, [0, 0.10, 3.0])],                     // the wire: the diamond
  [116, [-0.30, 4.6, 14.0]], [122, [0.2, 6.0, 40.0]], [125, [0.5, 9.5, Z]], [129, [0.6, 9.0, Z]],            // over the inner fence: the yard and the wall
  [135, [0.30, 1.9, 23.5]], [139, [-0.20, 1.72, 23.4]], [145, [-0.05, 1.80, 25.5]],                         // down at the file: the two heads that turn
  [151, [0.85, 2.6, Z]], [161, [0.70, 6.0, Z]], [170, [0.3, 14.0, Z]],                                       // along the file, to the gate; then up the wall
  [176, wallAt(176, 44)], [182, wallAt(182, 40)], [188, wallAt(188, 37)], [194, wallAt(194, 35)], [200, wallAt(200, 33)], [206, wallAt(206, 30)],      // up the face
  [209, wallAt(209, 18)], [212, wallAt(212, 5)], [215, wallAt(215, -10)], [218, wallAt(218, -24)], [221, GATE],      // it tips over as it slows, and finds his window
  [231, GATE], [233, mix(GATE, HELM, 0.25)], [236, HELM], [260, HELM]]);
// ---- the lens (focal length, stop, focus distance) and the clip planes, keyed on frames ------------------------------------------------------------------
const FOCAL = trackOf([[0, 30], [30, 30], [46, 19], [62, 20], [260, 20]]);
const FSTOP = trackOf([[0, 11], [30, 11], [46, 4], [62, 2.8], [260, 2.8]]);
// what is held sharp: the fly; the lantern; the way ahead; the sign; the wire; the yard; the wall where it looks; the bars; him
const dist = (f, P) => Math.max(0.05, len(sub(P, placeKept(f).p)));
const FOCUS = f => {
  if (f <= 36) return dist(f, SEEN(f));
  if (f <= 50) return lerp(dist(f, SEEN(f)), dist(f, LN.axis), sm((f - 36) / 8));
  if (f <= 62) return lerp(dist(f, LN.axis), 3.5, sm((f - 50) / 8));
  if (f <= 78) return lerp(3.5, 5.0, sm((f - 62) / 8));
  if (f <= 98) return lerp(5.0, dist(f, SG), sm((f - 78) / 6));
  if (f <= 111) return lerp(dist(f, SG), Math.max(0.05, -placeKept(f).p[2]), sm((f - 98) / 6));      // the wire's plane
  if (f <= 125) return lerp(Math.max(0.05, -placeKept(f).p[2]), 45, sm((f - 111) / 3));
  if (f <= 176) return lerp(lerp(45, 3.6, sm((f - 129) / 8)), 30, sm((f - 144) / 8));      // the yard; the two heads; the gate
  if (f <= 221) return lerp(30, dist(f, LOOK(f)), sm((f - 176) / 10));
  if (f <= 236) return lerp(dist(f, GATE), dist(f, HELM), smr((f - 232.5) / 2.5));
  return dist(f, HELM); };
/** The near plane (m): as large as each instant allows (depth precision is near * 2^24 / distance^2: lab/v11/open2/BIBLE.md, "The depth range"). */
const NEAR = trackOf([[0, 0.020], [50, 0.020], [58, 0.012], [78, 0.012], [86, 0.05], [96, 0.05], [103, 0.012], [106, 0.004], [114, 0.004], [118, 0.05], [129, 0.10], [206, 0.10], [221, 0.05], [229, 0.012], [260, 0.012]]);
export const FAR = 3000;

// ---- the fly's hand on the lens: THE `fly` SYSTEM'S. Nothing here by default --------------------------------------------------------
let DYN = null;
/** fly.js gives its dynamics once: dyn(f) -> { dpos [x, y, z] (m), dlook [x, y, z] (m at the look-at point), droll (radians) }. The contract (BIBLE.md): |dpos| <= 0.10 m,
 *  and ZERO at the frames 0 .. 70, 98 .. 114, 227 .. 240 (the macro, the names, the cast words, the hanging rain, the saccade's first frames; the wire; the window);
 *  it never changes focus, focal length or the clip planes. */
export function setDynamics(fn) { DYN = fn; }

/** KEPT. The kept flight's lens at frame f (it is flown from KEPT_FROM on; `s` is put on the whole flight's own scale by flightAt). */
function flightKept(f) {
  const P = placeKept(f), h = 0.25, a = placeKept(f - h).p, b = placeKept(f + h).p, v = mul(sub(b, a), FPS / (2 * h));
  let pos = P.p, look = LOOK(f);
  // it banks into its turns: the roll follows the sideways pull of the route, averaged over a third of a second (never a kick)
  let lat = 0, w = 0; for (let k = -4; k <= 4; k++) { const g = f + k, p0 = placeKept(g - 1).p, p1 = placeKept(g).p, p2 = placeKept(g + 1).p, acc = mul(add(sub(p2, mul(p1, 2)), p0), FPS * FPS), fw = nrm(sub(LOOK(g), p1)), rt = nrm(cross(fw, [0, 1, 0])), wk = 5 - Math.abs(k); lat += wk * dot(acc, rt); w += wk; }
  let roll = clamp(-0.010 * lat / w, -0.30, 0.30) * sm((f - 30) / 12) * (1 - sm((f - 222) / 8));
  if (DYN) { const d = DYN(f) || {}; if (d.dpos) pos = add(pos, d.dpos); if (d.dlook) look = add(look, d.dlook); roll += d.droll || 0; }
  const focus = FOCUS(f), dir = nrm(sub(look, pos));
  return { pos, look, roll, focal: FOCAL(f), fstop: FSTOP(f), focus, focusOn: add(pos, mul(dir, focus)), near: NEAR(f), far: FAR, speed: P.speed, v, s: P.s, frame: f };
}
// ==== THE REGISTER: frames 0 .. 106 (Amendment B) =============================================================================================================
// Keys IN TIME: the lens is AT each place ON its frame; between keys a cubic with slopes that cannot overshoot (zero where a coordinate turns), but where a key gives
// its own velocity `v` (m/s). Where it looks is keyed as two angles (yaw to the RIGHT of +Z, pitch; degrees), found from a target point where a key names one: a
// saccade of 150 degrees is a matter of angles, not of a point that swings past the lens. PK(s, v, w): a point in PLATE COORDINATES (map.js: s along the text, v up,
// w out from the wall, metres from the foot of the G of GLM 5.4).
const PK = (s_, v_, w_) => plateToO2([s_, v_, w_]), DEG = Math.PI / 180;
/** the kept flight's state at the frame it takes over: everything below is solved back from it */
const K106 = (() => { const c = flightKept(KEPT_FROM), e = 1e-3, a = placeKept(KEPT_FROM).p, b = placeKept(KEPT_FROM + e).p, r1 = flightKept(KEPT_FROM + 0.5).roll;
  return { pos: c.pos, vel: mul(sub(b, a), FPS / e), roll: c.roll, drollDf: (r1 - c.roll) / 0.5, focal: c.focal, fstop: c.fstop, focus: c.focus, near: c.near, sKept: c.s }; })();
const E_RAIN = PK(0.30, 2.00, 11.0), V_RAIN = [0, -REGISTER.dripSpeed, 0];      // where the hanging rain begins (frame 60), and the water's velocity
const SQ = REGISTER.az / DEG - 180;      // the yaw of a lens that is square-on to the hero plate (130 degrees: it looks south-east)
/** REG: { f, p [x, y, z] O2, v? [m/s], at? [x, y, z] (it looks at this point) | yaw?, pitch? (degrees), roll (degrees: + = it banks to the LEFT) } */
export const REG = [
  { f: 0, p: PK(-0.0985, 0.0120, 0.0260), at: PK(0.0043, 0.0120, 0.0136), roll: 0 },      // FRAME 0: 2.6 cm off the wall, 10 cm from the fly, looking along the wall 6.9 degrees into it: the fly on the left third, the drum's limb at 0.63 of the width
  { f: 13, p: PK(-0.0940, 0.0120, 0.0257), yaw: null, roll: 0 },                             // a creep of 5 mm (yaw: null = it keeps the angles of the key before)
  { f: 15, p: PK(-0.0937, 0.0121, 0.0258), yaw: null, roll: 0 },                             // the fly jumps
  { f: 17, p: PK(-0.0860, 0.0150, 0.0640), at: PK(0.0120, 0.0120, 0.0), roll: -4 },          // the lens is the fly: it kicks out from the wall and swings to face it
  { f: 19, p: PK(-0.0450, 0.0200, 0.2200), at: PK(0.0450, 0.0160, 0.0), roll: 0 },           // the star, GLM 5.4
  { f: 24, p: PK(0.0300, 0.0400, 0.3600), at: PK(0.1050, 0.0350, 0.0), roll: 0 },            // the star, GLM 5.4, the empty cell and the head waiting at it
  { f: 30, p: PK(0.0900, 0.0750, 0.5800), at: PK(0.1150, 0.0700, 0.0), roll: 0 },            // the three friends over it, four lines HELD over them
  { f: 33, p: PK(0.1600, 0.1500, 1.4500), at: PK(0.2200, 0.5500, 0.0), roll: 0 },            // the dart out, over the gallery's deck
  { f: 36, p: PK(0.2400, 0.2400, 3.1000), yaw: SQ, pitch: 19, roll: 0 },
  { f: 38, p: PK(0.2800, 0.2700, 3.7000), yaw: SQ, pitch: 13.5, roll: 0 },                   // HALDEN / RELEASE REVIEW square-on, seen from the gallery's rail, 5.8 m of wall across the frame. IT HANGS (38 to 42)
  { f: 42, p: PK(0.3000, 0.2900, 3.8800), yaw: SQ, pitch: 12.5, roll: 0 },                   // abreast of the overseer A (41.5), who stands 0.45 m to its right
  { f: 44, p: PK(0.3000, 0.3100, 4.2500), yaw: SQ, pitch: 10, roll: 0 },                     // a hop back (44 to 46),
  { f: 46, p: PK(0.3000, 0.3300, 4.9500), yaw: SQ, pitch: 7, roll: 0 },                      // and it hangs again (46 to 52): A's shell at the right of the frame, 1.1 to 1.45 m off; the drill, three metres to the left
  { f: 48, p: PK(0.3000, 0.3400, 5.1200), yaw: SQ, pitch: 6.8, roll: 0 },
  { f: 52, p: PK(0.3000, 0.3600, 5.3000), yaw: SQ, pitch: 6.5, roll: 0 },
  { f: 54, p: PK(0.3000, 0.5600, 6.4000), yaw: SQ + 1, pitch: 7.5, roll: 0 },                // it goes back and up,
  { f: 56, p: PK(0.3000, 1.3000, 8.5000), yaw: SQ + 5, pitch: 14, roll: 0 },                 // and begins to look up, and to its right: the hero's right limb, the moon, the older Registers
  { f: 58, p: PK(0.3000, 2.1800, 10.200), yaw: SQ + 19, pitch: 31, roll: -2 },               // the top of its rise: 11.2 m
  { f: 60, p: E_RAIN, v: V_RAIN, yaw: SQ + 30, pitch: 43, roll: 0 },                         // THE HANGING RAIN: 11 m from the wall, falling at 9.0 m/s, at rest in the plan, AND NOT TURNING: the beads hang still in the frame
  { f: 68, p: add(E_RAIN, mul(V_RAIN, 8 / FPS)), v: V_RAIN, yaw: SQ + 30, pitch: 43, roll: 0 },
  { f: 71, p: null, yaw: null, roll: 22 }, { f: 73, p: null, yaw: null, roll: 35 }, { f: 76, p: null, yaw: null, roll: 16 },      // (p: null, yaw: null = keys of the roll alone) THE SACCADE: to the LEFT; it banks into it
  { f: 78, p: [-2.50, 7.25, -18.60], yaw: 6.5, pitch: -6, roll: 4 },                           // the portal's board on the right, the eye over the fence on the left. THE DIVE
  { f: 81, p: null, yaw: null, roll: 6 },
  { f: 84, p: [-1.67, 6.30, -15.00], yaw: 5, pitch: -9, roll: 3 },                           // a fly's weave: left,
  { f: 87, p: null, yaw: null, roll: -7 },
  { f: 90, p: [-2.00, 4.40, -10.00], yaw: 2.5, pitch: -9, roll: -2 },                        // then right
  { f: 93, p: null, yaw: null, roll: 4 },
  { f: 96, p: [-1.00, 2.30, -5.40], yaw: 0.8, pitch: -5, roll: 1 },
  { f: 100, p: [-0.72, 1.50, -2.75], yaw: 0, pitch: -1.5, roll: 0 },                         // 1.5 m over the long puddle
  { f: 103, p: [-0.62, 1.56, -1.25], yaw: 0, pitch: 0, roll: 0.6 },
  { f: 106, p: K106.pos, v: K106.vel, yaw: 0, pitch: 0, roll: K106.roll / DEG } ];           // THE KEPT FLIGHT'S OWN STATE
/** a cubic through keys in time with slopes that cannot overshoot (Fritsch-Carlson), or a key's own slope where it gives one: X frames, Y values, M slopes per frame (undefined = found) */
function hermite(X, Y, M) { const n = X.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = 0; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (() => { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); })();
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], q = a * a + b * b; if (q > 9) { const t = 3 / Math.sqrt(q); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  for (let i = 0; i < n; i++) if (M && M[i] !== undefined) m[i] = M[i];
  return x => { if (x <= X[0]) return [Y[0], 0]; if (x >= X[n - 1]) return [Y[n - 1] + m[n - 1] * (x - X[n - 1]), m[n - 1]];
    let i = 0; while (X[i + 1] < x) i++; const h = X[i + 1] - X[i], u = (x - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return [(2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * Y[i + 1] + (u3 - u2) * h * m[i + 1],
      ((6 * u2 - 6 * u) * Y[i] + (3 * u2 - 4 * u + 1) * h * m[i] + (-6 * u2 + 6 * u) * Y[i + 1] + (3 * u2 - 2 * u) * h * m[i + 1]) / h]; }; }
const RP = REG.filter(k => k.p), R_POS = [0, 1, 2].map(c => hermite(RP.map(k => k.f), RP.map(k => k.p[c]), RP.map(k => (k.v ? k.v[c] / FPS : undefined))));
const regPos = f => R_POS.map(g => g(f)[0]), regVel = f => R_POS.map(g => g(f)[1] * FPS);
const anglesTo = (p, q) => { const d = nrm(sub(q, p)); return [Math.atan2(-d[0], d[2]) / DEG, Math.asin(d[1]) / DEG]; };
const RA = (() => { const out = []; let last = null; for (const k of REG) { if (!k.p && k.yaw === null) continue; let a; if (k.at) a = anglesTo(k.p, k.at); else if (k.yaw === null) a = [last[0], last[1]]; else a = [k.yaw, k.pitch];
    if (last) { while (a[0] - last[0] > 180) a[0] -= 360; while (a[0] - last[0] < -180) a[0] += 360; } out.push({ f: k.f, a }); last = a; } return out; })();
// v11 owner27 sky: THE ONE BLOCK (the sky builder; the owner's twenty-seventh block: "We should be looking at the fucking universe ... Stay on it for like a second
//   before we turn back and leave it"). NOTHING OF THE PATH IS CHANGED: the lens is at the same place at every frame. What is changed is WHERE IT LOOKS between the
//   frames 55.5 and 71.5, and what it is focused on there: as it darts up from the cast words it turns SKY_LOOK.dyaw degrees further to its right and SKY_LOOK.dpitch
//   further up than it did (from the hero tower's limb to the open sky beyond it: the moon over the older Registers), holds that through the hanging rain (60 to 68:
//   still one state, the beads still stand in the frame) with the focus out at SKY_LOOK.focus metres (the sky sharp, the nearest beads soft), and the saccade takes it
//   back from there (71.5 on: as it was, to the bit; `regcheck kept` and JOIN_STATE are unchanged). The extra SECOND is not here: it is the cut's (src/open2/skycut.js:
//   the frames 56 to 72 are played over 40 film frames, the place's clock slowed with the lens). ?k={"noSky":1} / HALDEN_NO_SKY=1: skyW is 0 and this block is nothing.
//   (the two lines it replaces: `const R_YAW = hermite(...), R_PITCH = hermite(...)`: they are R_YAW0 and R_PITCH0 now; and `BEADS = 1.1` in regFocus)
import { SKY_LOOK, skyW } from './skycut.js';
const R_YAW0 = hermite(RA.map(k => k.f), RA.map(k => k.a[0]), RA.map((k, i) => (i === RA.length - 1 ? 0 : undefined))), R_PITCH0 = hermite(RA.map(k => k.f), RA.map(k => k.a[1]), RA.map((k, i) => (i === RA.length - 1 ? 0 : undefined)));
const R_YAW = f => { const a = R_YAW0(f), w = skyW(f); return w > 0 ? [a[0] + SKY_LOOK.dyaw * w, a[1]] : a; }, R_PITCH = f => { const a = R_PITCH0(f), w = skyW(f); return w > 0 ? [a[0] + SKY_LOOK.dpitch * w, a[1]] : a; };
const skyBeads = f => { const w = skyW(f); return w > 0 ? lerp(1.1, SKY_LOOK.focus, w) : 1.1; };
// v11 owner27 sky: (the end of the block)
const R_ROLL = hermite(REG.map(k => k.f), REG.map(k => k.roll), REG.map((k, i) => (i === REG.length - 1 ? K106.drollDf / DEG : undefined)));
const regDir = f => { const y = R_YAW(f)[0] * DEG, p = R_PITCH(f)[0] * DEG; return [-Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)]; };
// the lens: 62 mm at f/16 for the macro (the fly a fifth of the frame's width, sharp over 6 mm; a far light a disc 5 % of the width across); it opens as it backs
// away (the names at 40 to 34 mm, the cast words at 25 to 23 mm, f/5.6: deep); f/8 for the hanging rain (beads at 0.4 m and the tower both sharp); 20 mm f/2.8 from 80
const R_FOCAL = trackOf([[0, 62], [15, 62], [19, 40], [24, 37], [30, 34], [36, 25], [38, 23], [46, 22], [56, 22], [60, 21], [68, 21], [78, 20], [106, 20]]);      // (21 mm and not a hair's zoom from 60 to 68: the beads of the hanging rain must stand still in the frame)
const R_FSTOP = trackOf([[0, 16], [15, 16], [19, 8], [24, 5.6], [56, 5.6], [60, 8], [68, 8], [80, 2.8], [106, 2.8]]);
// the near plane: 12 mm at the macro (the wall is 26 mm off: nothing of anybody's nearer the lens's centre than 20 mm, 14 mm while the fly goes over, 15 to 18);
// then as large as each instant allows: 0.25 m before the cast words (the overseer's head passes at 0.5 m), 0.15 m in the rain and the dive; down to the wire's 4 mm at 106
const R_NEAR = trackOf([[0, 0.012], [13, 0.012], [15, 0.006], [18, 0.006], [20, 0.02], [24, 0.05], [30, 0.10], [38, 0.25], [56, 0.25], [59, 0.15], [100, 0.15], [103, 0.03], [105, 0.008], [106, 0.004]]);
const FLYEYE = PK(PLATE.fly[0], PLATE.fly[1] + 0.0052, PLATE.fly[2] + 0.001);      // its eyes: what frame 0 is focused on
/** how far along a ray the Register's wall is (the drum: a cylinder about its axis), or null */
const toDrum = (p, d) => { const C = REGISTER.centre, ox = p[0] - C[0], oz = p[2] - C[1], a = d[0] * d[0] + d[2] * d[2], b = 2 * (ox * d[0] + oz * d[2]), c = ox * ox + oz * oz - REGISTER.R * REGISTER.R, q = b * b - 4 * a * c; if (a < 1e-9 || q < 0) return null; const t = (-b - Math.sqrt(q)) / (2 * a); return t > 0 ? t : null; };
const regFocus = f => { const p = regPos(f), d = regDir(f), wall = Math.max(0.05, toDrum(p, d) ?? 30), fly = len(sub(FLYEYE, p)), BEADS = skyBeads(f) /* v11 owner27 sky: (was 1.1) */, FARF = 40, wire = Math.max(0.05, -p[2]);
  if (f <= 15) return fly; if (f <= 19) return lerp(fly, wall, sm((f - 15) / 4)); if (f <= 56) return wall; if (f <= 60) return lerp(wall, BEADS, sm((f - 56) / 4)); if (f <= 68) return BEADS;
  if (f <= 78) return lerp(BEADS, FARF, smr((f - 68) / 9)); if (f <= 97) return FARF; return lerp(FARF, wire, sm((f - 97) / 7)); };      // (from 104 it is the wire's plane, as the kept flight's is)
// metres along the whole flight's route: the Register's part by adding up, the kept part behind it
const S_REG = (() => { const N = KEPT_FROM * 8, S = [0]; let q = regPos(0); for (let i = 1; i <= N; i++) { const p = regPos(i / 8); S.push(S[i - 1] + len(sub(p, q))); q = p; } return S; })();
const sReg = f => { const x = clamp(f, 0, KEPT_FROM) * 8, i = Math.min(Math.floor(x), S_REG.length - 2); return lerp(S_REG[i], S_REG[i + 1], x - i); }, S_106 = S_REG[S_REG.length - 1];
/** The Register part's lens at frame f (0 .. 106), with its angles: for flightAt and for the tools. */
export function regAt(f) { f = Math.max(f, 0); const pos = regPos(f), v = f > 0 ? regVel(f) : [0, 0, 0], dir = regDir(f), focus = regFocus(f);
  return { pos, dir, yaw: R_YAW(f)[0], pitch: R_PITCH(f)[0], roll: R_ROLL(f)[0] * DEG, focal: R_FOCAL(f), fstop: R_FSTOP(f), focus, near: R_NEAR(f), v, speed: len(v), s: sReg(f) }; }
/** The keys of the whole flight, for the tables: [frame, [x, y, z]] (the Register's, then the kept flight's from 106). */
export const KEYS = [...RP.filter(k => k.f < KEPT_FROM).map(k => [k.f, k.p]), ...KEYS_KEPT.filter(k => k[0] >= KEPT_FROM)];
/** The lens's place at frame f (a real number), its metres along the route, its speed (m/s). */
export function placeAt(f) { if (f < KEPT_FROM) { const r = regAt(f); return { p: r.pos, s: r.s, speed: r.speed }; } const k = placeKept(f); return { p: k.p, s: S_106 + k.s - K106.sKept, speed: k.speed }; }
/** The point s metres along the route (the whole flight's). */
export function routeAt(s) { let a = 0, b = FRAMES + 20; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (placeAt(m).s < s) a = m; else b = m; } return placeAt((a + b) / 2).p; }
export const ROUTE = { at: routeAt, length: placeAt(FRAMES).s };
/** The fly while it is seen and not yet the lens (frames 0 .. 18): a FIRST PATH for the blockout: on the wall to 15, then straight at the lens and over it (it is 3 cm
 *  over the lens at 17 and behind it at 18). THE `fly` SYSTEM REPLACES THIS WITH ITS OWN (fly.js seenAt), on PLATE.fly until 15 and gone from the frame by 18.5. */
const SEEN_R = trackOf([[0, PK(...PLATE.fly)], [15, PK(...PLATE.fly)], [16, PK(-0.045, 0.024, 0.036)], [17, PK(-0.088, 0.046, 0.078)], [18, PK(-0.130, 0.075, 0.170)], [19, PK(-0.20, 0.12, 0.30)]]);
export const seenAt0 = f => SEEN_R(f);

/** The lens at tau seconds into the flight, in O2 metres. */
export function flightAt(tau) {
  const f = tau * FPS;
  if (f >= KEPT_FROM) { const c = flightKept(f); c.s = S_106 + c.s - K106.sKept; return c; }
  const r = regAt(f); let pos = r.pos, roll = r.roll, look = add(pos, mul(r.dir, Math.max(r.focus, 0.2)));
  if (DYN) { const d = DYN(f) || {}; if (d.dpos) pos = add(pos, d.dpos); if (d.dlook) look = add(look, d.dlook); roll += d.droll || 0; }
  const dir = nrm(sub(look, pos));
  return { pos, look, roll, focal: r.focal, fstop: r.fstop, focus: r.focus, focusOn: add(pos, mul(dir, r.focus)), near: r.near, far: FAR, speed: r.speed, v: r.v, s: r.s, frame: f };
}
/** The same for src/film/film.js: world metres. */
export function camAt(tau) { const c = flightAt(tau); return { pos: toWorld(c.pos), look: toWorld(c.look), roll: c.roll, focal: c.focal, fstop: c.fstop, focusOn: toWorld(c.focusOn), near: c.near, far: c.far, sway: 0, squeeze: 1.25, speed: c.speed }; }

/** How far a point (O2 metres) is from the route's centre line: { d (m), frame (the lens is nearest to it then), s }. For whoever plants things beside the route. */
export function clearance(p) { let best = { d: Infinity, frame: 0, s: 0 }; for (let f = 0; f <= FRAMES; f += 0.25) { const q = placeAt(f), d = len(sub(p, q.p)); if (d < best.d) best = { d, frame: f, s: q.s }; } return best; }

/** THE JOIN, for whoever re-makes the cell's first shot: the lens at the flight's last instant (frame 240 = second 0 of the cell scene), in the CELL'S metres:
 *  pos, vel (m/s), look (a unit vector), focal, fstop, focus (m). A path p(t) of that shot must have p(0) = pos and p'(0) = vel, look along `look`, and use this lens. */
export const JOIN_STATE = (() => { const c = flightAt(FRAMES / FPS), d = nrm(sub(c.look, c.pos)); return { pos: o2ToCell(c.pos), vel: c.v, look: d, focal: c.focal, fstop: c.fstop, focus: c.focus, near: c.near }; })();

// ---- THE CELL'S FIRST SHOT (cell_fly), in the cell's own metres: in by the light that is out, once round the cell, and down on to its helmet -------------------
// A FIRST PATH: the `fly` system owns this shot and re-makes it. What is fixed: it begins at JOIN with the velocity V_JOIN * D_IN and the lens of the flight's last
// frame (20 mm, f/2.8, focus on the helmet), and it ends as src/film/oner.js flyCell ended (the lens at rest over the brow at CELL_FLY.hold, 4.25 s), because
// the cell scene's clock (the fly leaves the lens at 3.55 s, lands at 4.333 s, the eyes strike at 6.0 s) is not changed.
import { CELL_FLY, flightPath } from '../film/oner.js';
const JC = o2ToCell(JOIN), HC = o2ToCell(HANG), I1 = o2ToCell(IN1), I2 = o2ToCell(IN2), HELMC = o2ToCell(HELM);
export function flyCellWindow(t, L) {
  const p = L.p, f = L.f, up = [0, 1, 0], side = nrm(cross(f, up)), end = add(p, add(add(mul(side, -0.092), mul(f, 0.034)), [0, 0.04, 0])), tr = tt => (L.track ? L.track(tt) : p);
  // the route: the shared waypoints round the join (so the curve arrives as the flight left it); down the shaft; out before him; round to his right (the door's side),
  // from where he is seen in the shaft with his window and his name behind him; back before his face; and on to his crown from his left. HE IS IN THE FRAME ALL THE WAY.
  const R = makeRoute([o2ToCell(KEYS_KEPT[iJoin - 2][1]), HC, JC, I1, I2, [0.35, 1.85, -0.55], [0.55, 1.62, 0.25], [0.05, 1.50, 0.75], [-0.50, 1.50, 0.05], [-0.72, 1.44, -0.62], add(end, [0.03, 0.035, -0.12]), end]);
  const X = [-8 / 24, -4 / 24, 0, 0.30, 0.70, 1.25, 1.90, 2.55, 3.15, 3.60, 3.95, CELL_FLY.hold + 0.1], ck = monotone(X.slice(2), R.S.slice(2), V_JOIN, 0), tt = Math.min(t, CELL_FLY.hold + 0.1);
  const at = x => R.at(x <= 0 ? R.S[2] + V_JOIN * x : ck(x)[0]), p1 = at(tt), h = 1 / 96, v = mul(sub(at(tt + h), at(tt - h)), 1 / (2 * h));
  const looks = flightPath([[-0.4, HELMC], [0.0, HELMC], [1.9, HELMC], [2.55, [-0.30, 1.62, -1.55]], [3.0, HELMC], [3.4, add(p, [0, -0.04, 0])], [CELL_FLY.hold + 0.1, add(p, [0, -0.004, 0])]]);      // (at 2.55 s: him, his window and his name in one frame)
  let look = looks(tt);
  let lat = 0, w = 0; for (let k = -4; k <= 4; k++) { const g = tt + k / 24, a0 = at(g - 1 / 24), a1 = at(g), a2 = at(g + 1 / 24), acc = mul(add(sub(a2, mul(a1, 2)), a0), 576), fw = nrm(sub(looks(Math.min(g, CELL_FLY.hold + 0.1)), a1)), rt = nrm(cross(fw, up)), wk = 5 - Math.abs(k); lat += wk * dot(acc, rt); w += wk; }
  const br = sm((t - CELL_FLY.hold) / 0.4), roll = clamp(-0.05 * lat / w, -0.30, 0.30) * sm(t / 0.5) * (1 - 0.6 * br);
  const pos = add(p1, mul([fbm1(t * 0.5, 41, 2), fbm1(t * 0.45, 43, 2), fbm1(t * 0.4, 47, 2)], 0.0012 * br));
  { let s = [0, 0, 0]; for (let k = 0; k < 5; k++) s = add(s, tr(t - 0.08 - 0.05 * k)); const fol = sub(mul(s, 0.2), p); look = add(look, mul(fol, 0.7 * br)); }
  const k = sm((t - 2.9) / 0.9), dS = len(sub(HELMC, pos)), dist2 = lerp(Math.max(dS, 0.3), Math.max(len(sub(p, pos)), 0.06), k), dir = nrm(sub(look, pos));
  return { pos, look, roll, focal: lerp(20, 27, smr((t - 2.9) / 1.2)), fstop: lerp(2.8, 4, k), focusOn: add(pos, mul(dir, dist2)), near: 0.012, far: 60, sway: 0, speed: len(v) };
}
