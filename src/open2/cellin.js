// cellin.js (v11 owner18 open3). THE WAY IN: the opening flight goes on in by his window, over him, down the cell, and comes to rest in the corner by the door where
// the wide set-up of the cell scene stands (src/film/cellscene.js `cell_wide`). No fly, no landing, no cut: "It's just like a drone moving through." (the owner, 30 Nov)
//
//   flyIn(t, o) -> the camera record in the CELL'S metres: t = seconds after the join (the flight's last instant), o = { dur (seconds until it is at rest),
//                  endPos, endLook (the wide set-up's own place and aim at rest), endFocal, endFstop }
// What is fixed: it begins as the cell's first shot always began (src/open2/fly/dyn.js flyCell: the same three points round the join, the same speed V_JOIN along
// D_IN, the lens of the flight's last frame: 20 mm, f/2.8, its eye on his helmet), so the join with the flight is not changed; and it ends AT REST on o.endPos,
// looking at o.endLook through the wide's own lens. HE IS IN THE FRAME ALL THE WAY: the lens looks at his helmet as it passes him on the door's side of the cell
// (1.6 m from him: it turns with him, it does not whip), and its aim eases over to the wide's as it backs into the corner.
import { clamp, lerp } from '../film/util.js';
import { GATE, D_IN, JOIN, HANG, V_JOIN } from './flight.js';
import { o2ToCell, HERO } from './map.js';
import { INTROB_ON } from './introb/cut.js';      // v11 holoflight3
import { rideX, RIDE_END, rideWin, onArm, ARM } from './holo/act/score.js';      // v11 holoflight3: the beam ride's last place (intro B's last frame: 1 m inside his window, on the beam's line)

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const smr = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, s1 = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// (the two small tools of flight.js and fly/dyn.js, which keep them to themselves: a route through points, centripetal Catmull-Rom with a table of length; a curve through keys that cannot overshoot)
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
// (the points round the join are fly/dyn.js flyCell's own, to the digit: B231, HC, JC, I1, I2)
const GC = o2ToCell(GATE), JC = o2ToCell(JOIN), HC = o2ToCell(HANG), B231 = add(GC, mul(D_IN, -0.60)), I1 = [-0.60, 2.55, -2.15], I2 = [-0.35, 2.15, -1.20], HELMC = o2ToCell(HERO.helmet);
/** The way on from I2: out over the middle of the cell on the door's side of him, and back into the corner (cell metres). */
export const IN_WAY = [[0.50, 2.06, -0.25], [0.74, 2.03, 1.10]];
// v11 holoflight3 (the owner, 1 Dec 20:35: "this seamless transition of us going into the room at that same angle"): WITH INTRO B THE WAY IN BEGINS ON THE BEAM. The insert's last frame leaves the lens 1 m inside his
//   window on the beam's line, going down it at BEAM.v; the way in starts THERE, goes on 0.9 m along the same line, looking along it, and only then eases onto the old way (IN_WAY) and to his helmet. Off (no intro B): as it was.
// v11 holoentry (the owner, 1 Dec: "You went through the fence ... This one is just bullshit"): THE HAND-OVER IS OUTSIDE HIS WINDOW, AND THE CELL'S OWN BARS ARE WHAT THE LENS PASSES. The insert's last twelve frames
//   (ride frames 96 .. 108) slow on the beam's own line from 8 m/s to ENTRY.v and end ENTRY.w metres BEFORE the window (entryW: introb/plan.js tail() flies it); the way in begins there, on the same line at the same
//   speed, goes through the opening between the two round bars and the two middle flats (0.10 x 0.17 m: ENTRY.G), on along the beam into the room, and in ONE slowing curve round to the wide's corner.
export const ENTRY = { x0: 96, x1: 108, w: 0.80, v: 4.56, G: [-0.50, 2.872, -2.77], vIn: 3.3, look: [0.0, 1.0, 10] };      // v11 holoentry
export const entryW = x => { const X0 = ENTRY.x0, H = ENTRY.x1 - X0, w0 = rideWin(X0), m0 = (rideWin(X0 + 0.5) - rideWin(X0 - 0.5)) * H, m1 = -ENTRY.v / 24 * H, u = clamp((x - X0) / H), u2 = u * u, u3 = u2 * u;      // v11 holoentry
  return x <= X0 ? rideWin(x) : (2 * u3 - 3 * u2 + 1) * w0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * ENTRY.w + (u3 - u2) * m1 - (x > ENTRY.x1 ? (x - ENTRY.x1) * ENTRY.v / 24 : 0); };      // v11 holoentry
const BEAM = INTROB_ON ? (() => { const d = ARM.dir, J = o2ToCell(onArm(ARM.toWin - ENTRY.w)), G = ENTRY.G; return { J, d, v: ENTRY.v, back: add(J, mul(d, -0.6)), G, on: add(G, mul(nrm([0.42, -0.42, 0.80]), 0.90)) }; })() : null;      // v11 holoentry (was: the ride's last place 1 m inside the room)
const CACHE = new Map();
function plan(o) { const key = [o.dur, ...o.endPos].join(','); let P = CACHE.get(key); if (P) return P;
  if (BEAM) { const R = makeRoute([BEAM.back, BEAM.J, BEAM.G, BEAM.on, ...IN_WAY, o.endPos]), S = R.S, d = o.dur, v0 = ENTRY.vIn, T1 = (S[3] - S[1]) / ((BEAM.v + v0) / 2), ck = monotone([0, T1], [S[1], S[3]], BEAM.v, v0), T = d - T1, D = S[6] - S[3], a = 12 * (D / T - v0 / 3);      // v11 holoentry: (one slowing: 4.6 m/s at the hand-over, 3.3 past the bars, then the old law of speed to rest)
    const far = x => { const u = clamp((x - T1) / T); return S[3] + T * (v0 * (1 - (1 - u) ** 3) / 3 + a * (u * u / 2 - 2 * u * u * u / 3 + u ** 4 / 4)); };
    P = { R, at: x => R.at(x <= 0 ? S[1] + BEAM.v * x : x <= T1 ? ck(x)[0] : far(Math.min(x, d))) }; CACHE.set(key, P); return P; }
  const R = makeRoute([B231, HC, JC, I1, I2, ...IN_WAY, o.endPos]), S = R.S, d = o.dur;
  // the clock: the join's side as it was (0.30 s at I1, 0.70 s at I2: flyCell's own knots). From I2 on ONE law of speed, v(u) = (1 - u)^2 (v0 + a u), u = the share
  // of the time that is left: it leaves I2 at the speed v0 it has there, goes a little faster past him, and gives its speed up with no jolt: at `dur` both its
  // speed and its braking are nothing (round 1 was keys: it stopped from 2.3 m/s in seven frames, and its speed dipped on the way). a is what makes the length come out.
  const T1 = 0.70, v0 = (S[4] - S[3]) / 0.40, ck = monotone([0, 0.30, T1], [S[2], S[3], S[4]], V_JOIN, v0), T = d - T1, D = S[7] - S[4], a = 12 * (D / T - v0 / 3);
  const far = x => { const u = clamp((x - T1) / T); return S[4] + T * (v0 * (1 - (1 - u) ** 3) / 3 + a * (u * u / 2 - 2 * u * u * u / 3 + u ** 4 / 4)); };
  P = { R, at: x => R.at(x <= 0 ? S[2] + V_JOIN * x : x <= T1 ? ck(x)[0] : far(Math.min(x, d))) }; CACHE.set(key, P); return P; }
export function flyIn(t, o) {
  const d = o.dur, at = plan(o).at, tt = Math.min(t, d), up = [0, 1, 0], pos = at(tt), h = 1 / 96, v = mul(sub(at(tt + h), at(tt - h)), 1 / (2 * h));
  // its aim: his helmet until it is past the bars and over him; then, as it goes down the cell, over to the wide's own aim (a smootherstep: no start, no stop)
  const lookAt0 = x => mix(HELMC, o.endLook, smr((x - 0.55) / (d - 0.12 - 0.55))), lookAt = BEAM ? x => { /* v11 holoentry: ONE TURN, NO WHIP: the aim is his helmet (then the wide's own aim) as before, but taken in from the beam's direction over ENTRY.look[1] s and SMOOTHED over ENTRY.look[2] frames each way (a bell): following his helmet frame by frame as the lens passes 1.6 m from him was 9 to 11 degrees a frame */
      const raw = y => { y = clamp(y, 0, d); const p = at(y), h = nrm(sub(lookAt0(y), p)), k = smr((y - ENTRY.look[0]) / ENTRY.look[1]); return nrm(mix(BEAM.d, h, k)); }, K = ENTRY.look[2]; let a = [0, 0, 0];
      for (let j = -2 * K; j <= 2 * K; j += 2) { const w = Math.exp(-0.5 * (j / K) ** 2); a = add(a, mul(raw(x + j / 24), w)); } const xx = clamp(x, 0, d); return add(at(xx), mul(nrm(mix(BEAM.d, nrm(a), smr(xx / 0.45))), 2.0)); } : lookAt0, look = lookAt(tt);
  // it banks into its turns (as flyCell did), and is level again before it stops
  let lat = 0, w = 0; for (let k = -4; k <= 4; k++) { const g = Math.min(tt + k / 24, d), a0 = at(g - 1 / 24), a1 = at(g), a2 = at(g + 1 / 24), acc = mul(add(sub(a2, mul(a1, 2)), a0), 576), fw = nrm(sub(lookAt(g), a1)), rt = nrm(cross(fw, up)), wk = 5 - Math.abs(k); lat += wk * dot(acc, rt); w += wk; }
  const roll = clamp(-0.05 * lat / w, -0.30, 0.30) * s1(t / 0.5) * (1 - s1((t - (d - 0.9)) / 0.7));
  const k = smr((t - 0.45) / (d - 0.45)), dir = nrm(sub(look, pos)), dS = Math.max(len(sub(HELMC, pos)), 0.3);
  // (near, far: the flight's own clip planes at the join; the film's own, 0.05 and 800, once it is well inside)
  return { pos, look, roll, focal: lerp(20, o.endFocal, k), fstop: lerp(2.8, o.endFstop, k), focusOn: add(pos, mul(dir, dS)), near: lerp(0.012, 0.05, s1((t - 0.5) / 0.6)), far: lerp(60, 800, s1((t - 0.5) / 0.9)), sway: 0, speed: len(v), w: k };
}
