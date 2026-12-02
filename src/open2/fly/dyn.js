// dyn.js (v11 r3 open2, system `fly`). THE FLY'S HAND ON THE LENS while the lens is the fly, and the cell scene's first shot.
//
//   dynamics(frame) -> { dpos [x, y, z] (O2 metres), dlook [x, y, z], droll (radians; + = it banks to the left) }      given to flight.js setDynamics by fly.js
//       The route (flight.js, the architect's) has the fly's large moves: it darts, hangs, banks. This adds what a route of keys cannot have: the small life of a thing
//       that holds itself in the air with its wings. It is ZERO in frames 0 .. 70, 98 .. 114, 227 .. 240 (the contract), never more than 4.5 cm, 0.085 rad, and the
//       look-at point is never moved at all (a look that jitters is what sickens).
//         78 .. 96    the dive: the two banked corrections the route already rolls into (left at 84, right at 90) also SLIP it sideways, 4 cm each: a weave, not a tilt
//         115 .. 121  over the strip: one shake of the wet off itself as it comes through the wire
//         123 .. 129  it hangs over the inner fence: a hover is never still: 1.2 cm of bob, a drift
//         139 .. 145  over the two heads that turn: the same, smaller
//         147 .. 174  the dart along the file: three side-steps of 3.5 cm, each leaned into (a fly flies straight and corrects in jerks)
//         178 .. 210  the climb: a slow sway of 3 cm
//         212 .. 224  the top of the climb: it hangs, bobs, and stills itself before it goes down the moon's line
//   flyCell(t, L) -> the camera record of the cell scene's first shot (cell_fly): t = seconds into the cell scene, L = the landing place (src/film/cellscene.js), the
//       CELL'S metres. It is the architect's first path (flight.js flyCellWindow: the same curve through the same points, the same lens, the same end over the brow at
//       4.25 s) with a fly's clock: it DARTS round to his right, HANGS a third of a second where he, his window and HIS NAME are one picture (2.38 .. 2.74 s: the name
//       it stood on is the name on his wall), and darts on before his face. For 0 .. 0.7 s it is flyCellWindow to the last digit: the join does not change.
import { clamp, lerp, fbm1 } from '../../film/util.js';
import { regAt, GATE, D_IN, JOIN, HANG, V_JOIN } from '../flight.js';
import { o2ToCell, HERO } from '../map.js';
import { CELL_FLY, flightPath } from '../../film/oner.js';

const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, PI = Math.PI;
const win = (a, b, f, e = 1.5) => sm(a, a + e, f) * (1 - sm(b - e, b, f));      // 1 between a and b, eased in and out over e frames
/** a side-step: out by 1 from a to a + n, back from c to c + n; and how fast it is moving (per frame), for the lean */
const step = (a, c, f, n = 2.5) => sm(a, a + n, f) - sm(c, c + n, f), dstep = (a, c, f, n) => (step(a, c, f + 0.5, n) - step(a, c, f - 0.5, n));
const DEG = PI / 180;
export function dynamics(f, opt = null) {
  // (NOT in the contract, off unless asked for: while GLM 5.4 is read, 19 .. 31, the lens backs off as a crane would; a fly that hangs before a wall floats: 0.7 mm
  //  of it, slow enough that a stroke of the name moves 2 pixels of a 1920 frame while the shutter is open: fly.js K.retreat, DECISIONS.md 10)
  if (opt && opt.retreat && f > 19 && f < 31) { const k = win(19, 31, f, 2.5) * opt.retreat, y = regAt(f).yaw * DEG, c = Math.cos(y), s = Math.sin(y), sd = 0.0007 * Math.sin(2 * PI * (f - 19) / 6.5), up = 0.0006 * Math.sin(2 * PI * (f - 20.2) / 5.2); return { dpos: [-c * sd * k, up * k, -s * sd * k], droll: 0.006 * k * Math.sin(2 * PI * (f - 19.5) / 6.5) }; }
  if (f <= 70 || (f >= 98 && f <= 114) || f >= 227) return null;
  let side = 0, up = 0, fwd = 0, roll = 0, yaw = 0;      // side: + = to the lens's right (metres)
  if (f < 98) {      // ---- the dive (the Register's part): yaw from the route itself
    yaw = regAt(f).yaw * DEG; const k = win(78, 97, f, 2.5);
    side += k * 0.040 * (-Math.exp(-((f - 84.5) ** 2) / 8) + Math.exp(-((f - 90.5) ** 2) / 8));      // it slips left as it banks left (84), right as it banks right (90)
    up += k * 0.012 * Math.sin(2 * PI * (f - 78) / 5.5) * Math.exp(-(f - 78) / 9);                      // the saccade's end rings out
  } else {
    { const k = win(114.5, 121.5, f, 1.2); roll += k * 0.055 * Math.sin(2 * PI * (f - 114.5) / 2.6); side += k * 0.010 * Math.sin(2 * PI * (f - 115.2) / 2.6); }      // a shake as it comes through the wire's wet
    { const k = win(122.5, 130, f, 2); up += k * 0.012 * Math.sin(2 * PI * (f - 123) / 4.6); side += k * 0.010 * Math.sin(2 * PI * (f - 122) / 7.5); roll += k * 0.018 * Math.sin(2 * PI * (f - 123.5) / 7.5); }      // the hang over the inner fence
    { const k = win(138, 146, f, 2); up += k * 0.008 * Math.sin(2 * PI * (f - 139) / 4.2); side += k * 0.006 * Math.sin(2 * PI * (f - 138.5) / 6.5); }                                                               // the hang over the two heads
    for (const [a, c, s] of [[148.5, 153, -1], [157, 162, 1], [166, 170.5, -1]]) { side += s * 0.035 * step(a, c, f, 2.2); roll += -s * 0.22 * dstep(a, c, f, 2.2); }                                                  // the dart along the file: three side-steps, each leaned into
    { const k = win(178, 211, f, 4); side += k * 0.030 * Math.sin(2 * PI * (f - 178) / 15); roll += -k * 0.030 * Math.cos(2 * PI * (f - 178) / 15); }                                                                // the climb: a slow sway
    { const k = win(211, 225.5, f, 2.5); up += k * 0.012 * Math.sin(2 * PI * (f - 213) / 4.4) * Math.exp(-(f - 213) / 10); side += k * 0.008 * Math.sin(2 * PI * (f - 212) / 6.8); }                                  // the top of the climb
  }
  roll = clamp(roll, -0.085, 0.085); const c = Math.cos(yaw), s = Math.sin(yaw);
  return { dpos: [-c * side - s * fwd, up, -s * side + c * fwd], droll: roll };
}

// ---- the cell's first shot ------------------------------------------------------------------------------------------------------------------------------------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const smr = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, s1 = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// (the two small tools of flight.js, which keeps them to itself: a route through points, centripetal Catmull-Rom with a table of length; a curve through keys that cannot overshoot)
function makeRoute(P) { const n = P.length, seg = [], S = [0];
  const cr = (p0, p1, p2, p3, u) => { const d = (a, b) => Math.max(Math.sqrt(len(sub(b, a))), 1e-4), t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), t = t1 + (t2 - t1) * u;
    const A1 = add(mul(p0, (t1 - t) / (t1 - t0)), mul(p1, (t - t0) / (t1 - t0))), A2 = add(mul(p1, (t2 - t) / (t2 - t1)), mul(p2, (t - t1) / (t2 - t1))), A3 = add(mul(p2, (t3 - t) / (t3 - t2)), mul(p3, (t - t2) / (t3 - t2)));
    const B1 = add(mul(A1, (t2 - t) / (t2 - t0)), mul(A2, (t - t0) / (t2 - t0))), B2 = add(mul(A2, (t3 - t) / (t3 - t1)), mul(A3, (t - t1) / (t3 - t1))); return add(mul(B1, (t2 - t) / (t2 - t1)), mul(B2, (t - t1) / (t2 - t1))); };
  const ext = (a, b) => add(a, sub(a, b)), N = 48;
  for (let i = 0; i < n - 1; i++) { const p0 = i > 0 ? P[i - 1] : ext(P[0], P[1]), p3 = i + 2 < n ? P[i + 2] : ext(P[n - 1], P[n - 2]), pts = []; for (let k = 0; k <= N; k++) pts.push(cr(p0, P[i], P[i + 1], p3, k / N));
    const L = [0]; for (let k = 1; k <= N; k++) L.push(L[k - 1] + len(sub(pts[k], pts[k - 1]))); seg.push({ pts, L }); S.push(S[i] + L[N]); }
  const at = s => { s = clamp(s, 0, S[n - 1]); let i = 0; while (i < n - 2 && S[i + 1] < s) i++; const g = seg[i], x = s - S[i]; let k = 0; while (k < N - 1 && g.L[k + 1] < x) k++; const u = (x - g.L[k]) / Math.max(g.L[k + 1] - g.L[k], 1e-9); return mix(g.pts[k], g.pts[k + 1], clamp(u)); };
  return { S, at, length: S[n - 1] }; }
function monotone(X, Y, m0, m1) { const n = X.length, d = [], m = new Array(n); for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i])); m[0] = m0 ?? d[0]; m[n - 1] = m1 ?? d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (() => { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); })();
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], q = a * a + b * b; if (q > 9) { const t = 3 / Math.sqrt(q); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  return x => { if (x <= X[0]) return [Y[0] + m[0] * (x - X[0]), m[0]]; if (x >= X[n - 1]) return [Y[n - 1] + m[n - 1] * (x - X[n - 1]), m[n - 1]]; let i = 0; while (X[i + 1] < x) i++; const h = X[i + 1] - X[i], u = (x - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return [(2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * Y[i + 1] + (u3 - u2) * h * m[i + 1], ((6 * u2 - 6 * u) * Y[i] + (3 * u2 - 4 * u + 1) * h * m[i] + (-6 * u2 + 6 * u) * Y[i + 1] + (3 * u2 - 2 * u) * h * m[i + 1]) / h]; }; }
const GC = o2ToCell(GATE), JC = o2ToCell(JOIN), HC = o2ToCell(HANG), B231 = add(GC, mul(D_IN, -0.60)), I1 = [-0.60, 2.55, -2.15], I2 = [-0.35, 2.15, -1.20], HELMC = o2ToCell(HERO.helmet);
/** where the hang is on the clock (seconds of the cell scene): it arrives at the place of the name at NAME[0] and leaves it at NAME[1] */
export const CELL_NAME = [2.38, 2.74];
export function flyCell(t, L) {
  const p = L.p, f = L.f, up = [0, 1, 0], side = nrm(cross(f, up)), end = add(p, add(add(mul(side, -0.092), mul(f, 0.034)), [0, 0.04, 0])), tr = tt => (L.track ? L.track(tt) : p);
  // the route: the architect's (flight.js flyCellWindow): down the shaft; out before him; round to his right, from where he is seen in the shaft with his window and his name
  // behind him; back before his face; and on to his crown from his left. HE IS IN THE FRAME ALL THE WAY.
  const R = makeRoute([B231, HC, JC, I1, I2, [0.35, 1.85, -0.55], [0.55, 1.62, 0.25], [0.05, 1.50, 0.75], [-0.50, 1.50, 0.05], [-0.72, 1.44, -0.62], add(end, [0.03, 0.035, -0.12]), end]);
  // the clock: the architect's knots to 1.25 s (the join's side is not touched); then it darts to the place of the name (there at 2.38, 0.25 s sooner), creeps 9 cm in
  // 0.36 s while the name is read, and darts on (before his face at 3.15 s as it was); the end as it was
  const S = R.S, X = [0, 0.30, 0.70, 1.25, 1.84, CELL_NAME[0], CELL_NAME[1], 3.15, 3.60, 3.95, CELL_FLY.hold + 0.1], Y = [S[2], S[3], S[4], S[5], S[6], S[7] - 0.045, S[7] + 0.045, S[8], S[9], S[10], S[11]];
  const ck = monotone(X, Y, V_JOIN, 0), tt = Math.min(t, CELL_FLY.hold + 0.1), at = x => R.at(x <= 0 ? S[2] + V_JOIN * x : ck(x)[0]), p1 = at(tt), h = 1 / 96, v = mul(sub(at(tt + h), at(tt - h)), 1 / (2 * h));
  const looks = flightPath([[-0.4, HELMC], [0.0, HELMC], [1.9, HELMC], [2.55, [-0.30, 1.62, -1.55]], [CELL_NAME[1] + 0.02, [-0.32, 1.60, -1.50]], [3.08, HELMC], [3.4, add(p, [0, -0.04, 0])], [CELL_FLY.hold + 0.1, add(p, [0, -0.004, 0])]]);      // (to 1.9 s: the architect's own; at the hang: him, his window and his name in one frame)
  let look = looks(tt);
  let lat = 0, w = 0; for (let k = -4; k <= 4; k++) { const g = tt + k / 24, a0 = at(g - 1 / 24), a1 = at(g), a2 = at(g + 1 / 24), acc = mul(add(sub(a2, mul(a1, 2)), a0), 576), fw = nrm(sub(looks(Math.min(g, CELL_FLY.hold + 0.1)), a1)), rt = nrm(cross(fw, up)), wk = 5 - Math.abs(k); lat += wk * dot(acc, rt); w += wk; }
  const br = s1((t - CELL_FLY.hold) / 0.4), roll = clamp(-0.05 * lat / w, -0.30, 0.30) * s1(t / 0.5) * (1 - 0.6 * br);
  // it hangs: a hover is never still (5 mm of bob while the name is read); once it is over the helmet the lens only breathes
  const hv = sm(CELL_NAME[0] - 0.12, CELL_NAME[0] + 0.06, t) * (1 - sm(CELL_NAME[1] - 0.06, CELL_NAME[1] + 0.10, t));
  let pos = add(p1, mul([fbm1(t * 0.5, 41, 2), fbm1(t * 0.45, 43, 2), fbm1(t * 0.4, 47, 2)], 0.0012 * br)); pos = add(pos, [0.003 * hv * Math.sin(2 * PI * t * 3.1), 0.005 * hv * Math.sin(2 * PI * t * 5.2), 0]);
  { let s = [0, 0, 0]; for (let k = 0; k < 5; k++) s = add(s, tr(t - 0.08 - 0.05 * k)); const fol = sub(mul(s, 0.2), p); look = add(look, mul(fol, 0.7 * br)); }
  const k = s1((t - 2.9) / 0.9), dS = len(sub(HELMC, pos)), dist2 = lerp(Math.max(dS, 0.3), Math.max(len(sub(p, pos)), 0.06), k), dir = nrm(sub(look, pos));
  return { pos, look, roll, focal: lerp(20, 27, smr((t - 2.9) / 1.2)), fstop: lerp(2.8, 4, k), focusOn: add(pos, mul(dir, dist2)), near: 0.012, far: 60, sway: 0, speed: len(v) };
}
