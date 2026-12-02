// oner.js (v11 r2, piece "oner"): THE FLIGHT. The film opens as ONE move of a lens that is a fly: over the barbed wire, across the yard, up the face of
// the tower, in through the air intake under the eye; along a service duct full of pipes and down through a hatch into the cell block; along the row of
// steel doors to the one marked GLM 5.4, in through its port; round the cell, and down onto the helmet of the candidate that sits there switched off.
// Three places of the world, so three legs, each a shot of its own; the two joins are where the lens is in the dark (between the blades of the intake,
// in the port of the door), matched in speed, in direction and in exposure (both sides are black).
//
//   ONER                the three legs' lengths in frames, the joins, the title's time, the lens (24 frames a second; seconds are frames / 24)
//   flyTower(t)         leg 1, the exterior: t = seconds into it, LOCAL metres of src/world/exterior.js (its exteriorCam hands this on)
//   flyBlock(t)         leg 2, the duct and the cell block: t = seconds into it, the CELL's own metres (src/world/corridor.js; add the cell's origin)
//   flyCell(t, L)       leg 3, inside the cell: t = seconds into the cell scene, the cell's own metres; L = { p, n, f }: where the fly lands (the top of
//                       the helmet as it is at that instant), the surface normal there, the way the candidate faces (src/film/cellscene.js finds them)
//   each -> { pos, look, roll (radians), focal, fstop, focusOn, near, far, sway: 0 }
//   flightPath(keys)    the spline all three are made of (time-keyed points, C1; a key may hold a look-at point as well)
// Everything is a pure function of time. No imports but the film's small helpers: tools may load this file by itself.
import { clamp, lerp, fbm1 } from './util.js';

const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, smr = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

/** The legs, in frames. ext / block / cellIn: how long each leg of the flight is (cellIn is the first shot of the cell scene: it ends on the fly on the helmet).
 *  fade: frames of black either side of a join (the lens is between the blades, or in the port, while they run). land: the frame of the cell scene on which
 *  the fly's feet touch the helmet. title: when the title stands in the sky, seconds into the film, and the point of the exterior it stands over (local metres: in the
 *  cloud over the eye's brow). lens: one focal length for the whole flight. */
// v11 openingfix: (title.at was [0, 150, -3.5]: the pair stands 8 m higher in the sky, its second line clear of the billboard's top beam and of the lamp's flare.)
// v11 openingfix: fade1: frames of fade at the FIRST join (the intake): none. The watcher: "half a second of black between two fades". The lens now goes between the blades
// in the exterior's last frames (their edges and the red lamps' spill in the frame until it is inside the housing), comes level behind them and sees, deep in the housing's
// throat, the red bulb of the duct (src/world/intake.js builds that throat); and the duct's leg begins with the same bulb in the same place of the frame: the lens flies at a light.
export const ONER = { ext: 288, block: 192, cellIn: 132, fade: 5, fade1: 0, land: 104, title: { a: 3.2, b: 7.0, at: [0, 158, -3.5] }, lens: 20, lightning: 2.3 };

/** A path through time-keyed points: keys = [[t, [x, y, z]], ...] -> t => [x, y, z]. Cubic Hermite, tangents from the neighbours' finite differences
 *  (non-uniform Catmull-Rom): the velocity is continuous, and a key with `stop` (third entry true) is passed at rest. */
export function flightPath(keys) {
  const n = keys.length, T = keys.map(k => k[0]), P = keys.map(k => k[1]), M = [];
  for (let i = 0; i < n; i++) { if (keys[i][2] === true) { M.push([0, 0, 0]); continue; } const a = Math.max(i - 1, 0), b = Math.min(i + 1, n - 1); M.push(b === a ? [0, 0, 0] : mul(sub(P[b], P[a]), 1 / (T[b] - T[a]))); }
  return t => { if (t <= T[0]) return add(P[0], mul(M[0], t - T[0])); if (t >= T[n - 1]) return add(P[n - 1], mul(M[n - 1], t - T[n - 1]));
    let i = 0; while (T[i + 1] < t) i++; const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    return [0, 1, 2].map(k => h00 * P[i][k] + h10 * h * M[i][k] + h01 * P[i + 1][k] + h11 * h * M[i + 1][k]); };
}
/** What a small flying thing does to its lens: it banks into its turns (from the path's own sideways acceleration), and it is never quite steady
 *  (a wander of the place and of the heading, slow and small: amp metres, yaw radians at 1). g = how hard it banks (radians per m/s2), cap = the most. */
function fly(path, lookAt, t, { amp = 0, wob = 0, g = 0.012, cap = 0.5, seed = 0, rate = 1 } = {}) {
  const h = 1 / 96, p0 = path(t - h), p1 = path(t), p2 = path(t + h), v = mul(sub(p2, p0), 1 / (2 * h)), acc = mul(add(sub(p2, mul(p1, 2)), p0), 1 / (h * h));
  const look = lookAt(t), f = nrm(sub(look, p1)), right = nrm(cross(f, [0, 1, 0])), lat = dot(acc, right);
  // (the bank is smoothed over a third of a second, so that a kink of the spline is not a kick of the horizon)
  let roll = 0; { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const tt = t + k / 24, a0 = path(tt - h), a1 = path(tt), a2 = path(tt + h), ac = mul(add(sub(a2, mul(a1, 2)), a0), 1 / (h * h)), lk = lookAt(tt), ff = nrm(sub(lk, a1)), rr = nrm(cross(ff, [0, 1, 0])), wk = 5 - Math.abs(k); s += wk * dot(ac, rr); w += wk; } roll = clamp(-g * s / w, -cap, cap); }
  const n = (k, f0) => fbm1(t * f0 * rate, 71 + seed * 13 + k, 3), pos = add(p1, [amp * n(0, 0.55), amp * 0.7 * n(1, 0.47), amp * n(2, 0.51)]);
  const d = len(sub(look, p1)), lk = add(look, add(mul(right, wob * d * n(3, 0.62)), [0, wob * d * 0.7 * n(4, 0.53), 0]));
  return { pos, look: lk, roll: roll + 0.6 * wob * n(5, 0.4), v, speed: len(v), lat };
}
/** A look-at track from keys [[t, [x, y, z]], ...] (the same spline). */
const lookPath = keys => flightPath(keys);

// ---- leg 1: the exterior (local metres of exterior.js: the tower's face is z = 0 and looks towards +Z, the fence is z = 176, the eye's panel is centred on
//      [0, 88, -3.55], the intake hangs on the sill under it at [0, 70, 0.9 .. 2.0]) ------------------------------------------------------------------------------
// Behind the wire, almost at rest, the wet mesh sharp; up over the barbed strands (the sheet lightning is at 2.3 s: the tower stands black against it); it puts its
// nose down and goes: low over the road between two lamps, across the apron (the mast's pool of rain on its right), the eye growing, and has found it; up over the
// parapet's floods, up the ribs of the bay, the eye passing over the top of the frame; and into the dark between two blades of the intake under it.
export const INTAKE = { x: 0, y: 70.0, w: 5.2, h: 1.72, z0: 0.9, z1: 2.02, blades: 7, pitch: 0.215, tilt: 38, chord: 0.36 };      // (src/world/intake.js builds it from these)
const EXT_KEYS = [[0.0, [-105.5, 1.55, 178.4]], [1.0, [-105.42, 2.2, 178.0]], [1.95, [-105.0, 3.62, 176.55]], [2.75, [-103.4, 3.4, 171.4]], [3.6, [-96.5, 2.7, 157.0]], [4.5, [-79.0, 2.9, 129.0]], [5.4, [-58.0, 3.2, 97.0]],
  [6.3, [-38.0, 3.8, 66.0]], [7.15, [-17.0, 7.5, 42.0]], [7.95, [-5.5, 19.5, 25.5]], [8.8, [-1.4, 38.0, 14.5]], [9.7, [-0.25, 55.0, 9.0]], [10.55, [0.0, 65.5, 5.4]], [11.3, [0.0, 68.42, 3.45]], [11.68, [0.0, 69.487, 2.12]], [11.84, [0.0, 69.80, 1.70]], [12.0, [0.0, 69.96, 1.27]], [12.5, [0.0, 70.0, -0.1]]];
// (v11 openingfix: the last five keys. It was [11.3, 68.77, 3.05], [11.75, 69.87, 1.62], [12.5, 70.34, 1.02]: between the blades by 11.6 s, all but at rest in the black for the
//  shot's last ten frames. Now: at the blades' lips at 11.7 s, climbing between two of them as they climb, out of them at 11.84, level in the housing at 12.0 and still going
//  at 2.75 m/s, which is the speed the duct's leg begins with.)
const EXT_LOOK = [[0.0, [-14, 62, 0]], [2.0, [-12, 62, 0]], [3.3, [-8, 63, 0]], [5.0, [-3, 69.5, -2]], [6.6, [0, 76, -3.5]], [8.2, [0, 82, -3.5]], [9.4, [0, 80, -3.5]], [10.3, [0, 74.5, -2]], [11.0, [0, 71.7, -0.5]], [11.5, [0, 71.0, -0.9]], [11.84, [0, 70.25, -1.6]], [12.0, [0, 69.76, -4.33]], [12.5, [0, 69.7, -6]]];
const extPath = flightPath(EXT_KEYS), extLook = lookPath(EXT_LOOK);
export function flyTower(t) {
  const c = fly(extPath, extLook, t, { amp: (0.05 + 0.3 * sm((t - 2) / 2) * (1 - sm((t - 9.6) / 1.6))) * (1 - 0.8 * sm((t - 11.1) / 0.45)), wob: 0.004 + 0.008 * sm((t - 2.2) / 1.5) * (1 - sm((t - 10) / 1.4)), g: 0.012, cap: 0.2 * (1 - 0.7 * sm((t - 9.2) / 1.6)), seed: 1 });
  // focus: on the wet wire at first, pulled to the tower as the lens rises (in dioptres); at the end on the blades it goes between
  const r = smr((t - 0.7) / 1.7), far = len(sub([0, 80, -3.5], c.pos)), dI = len(sub([INTAKE.x, INTAKE.y, INTAKE.z1], c.pos)), k = sm((t - 9.9) / 1.2);
  // (v11 openingfix: behind the blades the focus goes out to 2.2 m, where the duct's leg has it as it begins)
  const dist = lerp(1 / lerp(1 / 2.75, 1 / lerp(Math.max(far, 6), Math.max(dI, 0.35), k), r), 2.2, sm((t - 11.78) / 0.2)), dir = nrm(sub(c.look, c.pos));
  return { pos: c.pos, look: c.look, roll: c.roll, focal: ONER.lens, fstop: lerp(2.0, 2.8, r), focusOn: add(c.pos, mul(dir, dist)), near: lerp(0.3, 0.03, sm((t - 9.8) / 1.2)), far: 800, sway: 0, speed: c.speed };
}

// ---- leg 2: the duct and the cell block (the cell's own metres: the corridor runs along x, the door wall is z = 2.76, the far wall z = 5.26, door k at x = -0.5 - 3 k;
//      the hall is towards -x; the duct lies in the ceiling void over the door-wall side, from x = 13 to its hatch at x = 6.95 .. 7.85) --------------------------------------
// v11 openingfix: lamp: where along the duct its red bulb hangs. It was at 10.6, two metres before the lens as the leg began: overhead in ten frames, and behind the lens
// (the duct all but black) for the second and a half after. At 8.95 it is ahead for a second and a half, and its red reaches the hatch.
export const DUCT = { x0: 6.55, x1: 13.4, z0: 2.98, z1: 3.94, y0: 3.03, y1: 3.92, hatch: [6.95, 7.85, 3.08, 3.84], lamp: 8.95 };      // (src/world/duct.js builds it from these; hatch = x0, x1, z0, z1 of the hole in the ceiling)
const BLK_KEYS = [[0.0, [12.6, 3.5, 3.46]], [0.8, [10.4, 3.47, 3.45]], [1.6, [8.75, 3.44, 3.46]], [2.05, [7.95, 3.38, 3.46]], [2.5, [7.5, 3.08, 3.47]], [2.95, [7.16, 2.7, 3.56]], [3.5, [6.25, 2.26, 3.95]], [4.4, [4.5, 1.88, 4.3]], [5.3, [2.7, 1.72, 4.36]],
  [6.1, [1.2, 1.65, 4.2]], [6.8, [0.1, 1.6, 3.86]], [7.35, [-0.42, 1.565, 3.36]], [7.75, [-0.5, 1.5567, 2.96]], [8.0, [-0.5, 1.5567, 2.77]], [8.4, [-0.5, 1.5567, 2.46]]];
// (v11 openingfix: the keys at 1.45, 2.14 and 2.7 were at 1.3, 2.0 and 2.6: the lens looks down into the hatch three to four frames later, when the lit corridor is in the hole)
const BLK_LOOK = [[0.0, [7.0, 3.3, 3.46]], [1.45, [6.2, 3.05, 3.5]], [2.14, [5.2, 1.4, 3.7]], [2.7, [3.0, 0.9, 3.9]], [3.1, [-2.0, 1.4, 4.0]], [3.5, [-7.0, 1.4, 3.9]], [4.6, [-9.0, 1.45, 3.75]], [5.5, [-6.0, 1.5, 3.2]], [6.2, [-1.6, 1.45, 2.76]], [6.9, [-0.62, 1.42, 2.76]], [7.5, [-0.5, 1.54, 2.76]], [8.4, [-0.5, 1.5567, 1.0]]];
const blkPath = flightPath(BLK_KEYS), blkLook = lookPath(BLK_LOOK);
export function flyBlock(t) {
  const c = fly(blkPath, blkLook, t, { amp: 0.012 + 0.03 * sm((t - 2.9) / 1) * (1 - sm((t - 6.4) / 1)), wob: 0.006 * (1 - sm((t - 6.6) / 1)), g: 0.05, cap: 0.1 + 0.16 * sm((t - 3.2) / 0.8), seed: 2 });
  const port = [-0.5, 1.56, 2.772], dP = len(sub(port, c.pos)), k = sm((t - 5.4) / 1.4), far = lerp(lerp(2.2, 7, sm((t - 2.4) / 1.2)), Math.max(dP, 0.12), k), dir = nrm(sub(c.look, c.pos));
  return { pos: c.pos, look: c.look, roll: c.roll, focal: ONER.lens, fstop: 2.8, focusOn: add(c.pos, mul(dir, far)), near: 0.012, far: 120, sway: 0, speed: c.speed };
}

// ---- leg 3: inside the cell (the cell's own metres: x from -1.35 (the bench wall) to 1.35, z from -2.4 (the window wall) to 2.4 (the door wall); the candidate sits
//      at [-1.1, 0, -0.72] facing +x; the port is at [-0.5, 1.56, 2.77]) ---------------------------------------------------------------------------------------------------
// In through the port; down the length of the cell on its free side, the shaft of light and the figure under it ahead and to the left; round by the window wall
// through the edge of the light; back at the figure from its left, and down on its helmet. The lens stops a hand's breadth short and the fly goes on into the
// frame (it was the lens until now) and lands: flyAt() in src/film/cellscene.js has its own path from `leave` on.
export const CELL_FLY = { leave: 3.55, hold: 4.25 };      // the fly comes out from under the lens; the lens is at rest over the helmet
export function flyCell(t, L) {
  const p = L.p, n = L.n, f = L.f, up = [0, 1, 0], side = nrm(cross(f, up));      // f: the way it faces (+x); side: to its right (+z: the door end)
  // where the lens ends: over its brow on its LEFT (the window side), looking back along the crown towards the door end, the red lamp far behind
  const end = add(p, add(add(mul(side, -0.092), mul(f, 0.034)), [0, 0.04, 0])), tr = tt => (L.track ? L.track(tt) : p);      // (L.track(t): where the fly is on the crown, once it is)
  const keys = [[-0.45, [-0.5, 1.56, 2.75]], [0.0, [-0.5, 1.56, 2.36]], [0.75, [-0.16, 1.66, 1.4]], [1.6, [0.42, 1.74, 0.15]], [2.35, [0.5, 1.68, -1.0]], [2.95, [0.12, 1.6, -1.62]], [3.5, [-0.42, 1.52, -1.45]], [3.95, add(end, [0.03, 0.035, -0.12])], [CELL_FLY.hold + 0.1, end, true]];
  const looks = [[-0.45, [-0.52, 1.5, 0.5]], [0.0, [-0.6, 1.42, -0.6]], [0.9, [-0.8, 1.3, -0.9]], [1.8, [-0.82, 1.22, -0.76]], [2.6, [-0.8, 1.22, -0.74]], [3.3, add(p, [0, -0.04, 0])], [CELL_FLY.hold + 0.1, add(p, [0, -0.004, 0])]];
  const c = fly(flightPath(keys), lookPath(looks), Math.min(t, CELL_FLY.hold + 0.1), { amp: 0.02 * (1 - sm((t - 2.9) / 0.9)), wob: 0.005 * (1 - sm((t - 3) / 0.8)), g: 0.06, cap: 0.36, seed: 3 });
  // once it is over the helmet the lens only breathes
  const br = sm((t - CELL_FLY.hold) / 0.4), pos = add(c.pos, mul([fbm1(t * 0.5, 41, 2), fbm1(t * 0.45, 43, 2), fbm1(t * 0.4, 47, 2)], 0.0012 * br));
  // (it goes with the fly as it walks: the look-at point is where the fly was a sixth of a second ago, most of the way)
  { let s = [0, 0, 0]; for (let k = 0; k < 5; k++) s = add(s, tr(t - 0.08 - 0.05 * k)); const fol = sub(mul(s, 0.2), p); c.look = add(c.look, mul(fol, 0.7 * br)); }
  const dS = len(sub(add(p, [0, -0.25, 0]), pos)), k = sm((t - 2.9) / 0.9), dist = lerp(Math.max(dS, 0.5), Math.max(len(sub(p, pos)), 0.06), k), dir = nrm(sub(c.look, pos));
  return { pos, look: c.look, roll: c.roll * (1 - 0.6 * br), focal: lerp(ONER.lens, 27, smr((t - 2.9) / 1.2)), fstop: lerp(2.8, 4, k), focusOn: add(pos, mul(dir, dist)), near: 0.012, far: 60, sway: 0, speed: c.speed };
}

// ---- the title: it stands in the sky over the tower while the lens flies at it ---------------------------------------------------------------------------------
/** Where a point of the exterior (local metres) is in the frame of leg 1 at t: { x, y } as fractions of the frame (0, 0 = top left), z = metres before the lens. */
export function towerPoint(t, P, aspect = 16 / 9) { const c = flyTower(t), f = nrm(sub(c.look, c.pos)), r = nrm(cross(f, [0, 1, 0])), u = cross(r, f), cr = Math.cos(c.roll || 0), sr = Math.sin(c.roll || 0);
  const r2 = add(mul(r, cr), mul(u, sr)), u2 = add(mul(r, -sr), mul(u, cr)), d = sub(P, c.pos), z = dot(d, f), tanH = 18 / c.focal, tanV = tanH / aspect;
  return { x: 0.5 + 0.5 * dot(d, r2) / (z * tanH), y: 0.5 - 0.5 * dot(d, u2) / (z * tanV), z }; }
/** The title at t seconds into the film: null outside its time; else { alpha, x, y (the middle of its capitals, fractions of the frame), drift 0..1 }. It is laid over the
 *  picture, upright and of one size, but it keeps its place over the tower: the point ONER.title.at, followed (a third of a second's average: the lens wavers, the title does not). */
export function titleAt(t, aspect = 16 / 9) { const T = ONER.title; if (t < T.a || t > T.b) return null; let x = 0, y = 0, n = 0;
  for (let k = -3; k <= 3; k++) { const w = 4 - Math.abs(k), p = towerPoint(t + k * 0.055, T.at, aspect); x += w * p.x; y += w * p.y; n += w; }
  return { alpha: sm((t - T.a) / 1.1) * (1 - sm((t - (T.b - 0.8)) / 0.8)), x: x / n, y: Math.max(0.085, y / n), drift: clamp((t - T.a) / (T.b - T.a)) }; }
