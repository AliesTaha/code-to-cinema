// paths.js (v11 r3 open2, system `swarm`). WHERE EVERYTHING OF `swarm` IS AT EVERY FRAME: the flying lamps (where each is, where its beam points, how bright),
// the carriers, the sweepers, the crawlers on the wall's rails, the arm on the dock, the welds, the train. Pure functions of the frame of the flight (a real number);
// nothing is imported but the map, the flight and `metro`'s plan (src/open2/metro/plan.js: `metro`'s own file, copied as its DECISIONS.md says), so a node tool
// loads this file and projects every lamp on every frame (lab/v11/open2/swarm/tools/lamptable.mjs).
//
//   LAMPS            [{ name, kind, warm, half (outer half angle, rad), range (m), cd (candela of the beam), ball (share of it that glows round the head),
//                       size (1 = 0.86 m across the rotors), cone (false: a lamp that carries no beam), body (false: a lamp without a machine: a crawler's),
//                       pos(f) -> [x, y, z], aim(f) -> [x, y, z] (unit), level(f) -> 0 .. 1 }]      O2 metres
//   lampAt(i, f)     -> [x, y, z]      (the contract's)
//   CARRIERS, SWEEPERS, CRAWLERS, WELDS, ARM, TRAIN: see each
//
// THE HARD EDGES these paths are written to (the tool prints them, frame by frame):
//   nothing within 0.8 m of the lens at any frame, and nothing but the one scripted lamp (`wire`) within 2 m;
//   no lamp over or behind a head from 129 to 176, none near the two heads that turn while they are in the frame (136 to 146), and no pool or cone on them;
//   no lamp, cone or pool within 6 m of the line from the diamond to the gate from 100 to 111 (but `wire` on the map's own line from 109), none within 6 m of his
//   window from 196; a patrol along the wire never within 6 m of the diamond; nothing inside what `metro` builds.
// AMENDMENT B of the bible (03:30) withdrew the meadow and put THE REGISTER before the wire. What `swarm` owes the first 106 frames is the last section of this
// file: the lamp of the saccade (map.js CITY.lamps.saccade), the lamps that work on the Register, the one that crosses the far third of frame 0, the straddle
// carrier with its rack of lit eyes on the apron's road (map.js APRON.carrier). It is built only if the tree's map.js has a REGISTER.
import { CITY, YARD, WALL, WIRE, HERO } from '../map.js';
import * as MAP from '../map.js';      // (REGISTER, APRON, plateToO2, arcToO2: Amendment B's. They are read if the tree's map has them: this file loads with either map)
import { placeAt, flightAt } from '../flight.js';
import { BRIDGE, RAIL, DOCK, WALLFACE, WORK } from '../metro/plan.js';

export const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const lerp = (a, b, u) => a + (b - a) * u, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const TAU = Math.PI * 2, D2R = Math.PI / 180;

/** A path through points keyed on frames: [[frame, [x, y, z]], ...] -> frame -> [x, y, z]. A cubic through each pair of keys with Catmull-Rom slopes taken on the
 *  frames' own spacing (so it is AT each key ON its frame); beyond its two ends it runs on in a straight line at the end's own velocity. */
export function track(keys) {
  const n = keys.length, F = keys.map(k => k[0]), P = keys.map(k => k[1]), M = [];
  for (let i = 0; i < n; i++) { const a = Math.max(i - 1, 0), b = Math.min(i + 1, n - 1), h = F[b] - F[a]; M.push(P[b].map((v, c) => (v - P[a][c]) / h)); }
  return f => {
    if (f <= F[0]) return P[0].map((v, c) => v + M[0][c] * (f - F[0])); if (f >= F[n - 1]) return P[n - 1].map((v, c) => v + M[n - 1][c] * (f - F[n - 1]));
    let i = 0; while (F[i + 1] < f) i++; const h = F[i + 1] - F[i], u = (f - F[i]) / h, u2 = u * u, u3 = u2 * u;
    return P[i].map((v, c) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * M[i][c] + (-2 * u3 + 3 * u2) * P[i + 1][c] + (u3 - u2) * h * M[i + 1][c]); };
}
/** the small unrest of a thing that hovers on rotors: [x, y, z] metres, a few decimetres, slow (seed picks the phases) */
const bob = (f, seed, a = 0.16) => { const t = f / 24, h = k => hash(seed * 131 + k); return [a * Math.sin(TAU * t / (3.1 + 2 * h(1)) + TAU * h(2)), 0.6 * a * Math.sin(TAU * t / (2.3 + 1.5 * h(3)) + TAU * h(4)), a * Math.sin(TAU * t / (3.7 + 2 * h(5)) + TAU * h(6))]; };
/** a beam that searches: it leans a little this way and that, slowly */
const scan = (f, seed, ax = 0.14, az = 0.10) => { const t = f / 24, h = k => hash(seed * 197 + k); return [ax * Math.sin(TAU * t / (4.2 + 3 * h(1)) + TAU * h(2)), 0, az * Math.sin(TAU * t / (5.1 + 3 * h(3)) + TAU * h(4))]; };

// ---- THE FLYING LAMPS -------------------------------------------------------------------------------------------------------------------------------------------
export const LAMPS = [];
let SEED = 1;
/** a lamp that keeps one velocity: p0 at frame f0, v in metres a second */
const lin = (p0, v, f0 = 125, seed = SEED) => f => { const k = (f - f0) / 24, b = bob(f, seed); return [p0[0] + v[0] * k + b[0], p0[1] + v[1] * k + b[1], p0[2] + v[2] * k + b[2]]; };
/** a lamp on a keyed path, with a hovering thing's unrest */
const via = (keys, a = 0.08, seed = SEED) => { const p = track(keys); return f => { const q = p(f), b = bob(f, seed, a); return [q[0] + b[0], q[1] + b[1], q[2] + b[2]]; }; };
function lamp(name, o) { const s = SEED++; const L = { name, kind: 'yard', warm: 0, half: 21 * D2R, range: 12, cd: 2000, ball: 0.035, size: 1, cone: true, level: () => 1, seed: s, ...o };
  if (L.air === undefined) L.air = L.kind === 'script' ? 1 : 1.6;      // (a far cone is thin: the lamps that are only ever seen from afar are given more mist than the ones the lens passes)
  if (!o.aim) { const lean = o.lean || [0, 0, 0], sx = o.sx ?? 0.12, sz = o.sz ?? 0.09; L.aim = f => { const w = scan(f, s, sx, sz); return nrm([lean[0] + w[0], -1, lean[2] + w[2]]); }; }
  LAMPS.push(L); return L; }

// THE FOUR THAT ARE SCRIPTED ON WHOLE FRAMES from the wire on (map.js CITY.lamps says where each is while it is seen close; before and after is this file's)
const S = CITY.lamps;
// `wire`: a patrol on its round. It comes along the OUTSIDE of the wire, far to the right (out of the frame while the lens hangs before the wire, 106 to 110), hops
// over the outer fence 9 m to the right of the diamond and drops on to the strip: on the map's line from 112 to 124 it crosses before the lens just inside the wire
// and is 1.4 m from it at 118: the lens goes through its cone.
{ const a = S.wire, on = f => mix3(a.from, a.to, (f - a.frames[0]) / (a.frames[1] - a.frames[0]));
  const p = track([[40, [-59, 5.6, -3.6]], [80, [-29, 5.6, -3.4]], [96, [-16.6, 5.7, -3.2]], [100, [-13.5, 5.8, -2.2]], [102, [-12.0, 5.8, -0.9]], [104, [-10.5, 5.7, 0.5]], [106, [-9.0, 5.3, 1.7]], [108, [-7.5, 4.7, 2.9]], [110, [-6.0, 4.0, 3.9]], [112, on(112)], [118, on(118)], [124, on(124)], [130, [9.0, 5.4, 6.6]], [137, [13.5, 10.6, 6.2]], [150, [24, 11.5, 5.2]], [240, [80, 12, 4]]]);      // (it hops the outer fence 10 m to the right of the diamond, clear of the portal's leg; later it climbs over the straddle carrier that stands in the gate)
  // (ROUND 2, the critic's 10: on the map's line the lamp crosses the sight line from the lens to THE EYE at 117.3 to 118.2 whatever it does. What is this file's: the
  //  beam is narrower (22 degrees, was 26) and from 113.5 it trails a little to the RIGHT of the lamp (it led to the left): the column of lit mist reaches the eye's
  //  place in the frame half a frame later and thinner; the eye stands at its edge in frame 117 and is veiled for the first fifth of frame 118's shutter only.)
  lamp('wire', { kind: 'script', hero: true, half: 22 * D2R, range: 8, cd: 1900, pos: p,
    aim: f => { const u = sm((f - 110.3) / 3.2), w = sm((f - 113.5) / 2.5), v = sm((f - 119) / 8), fwd = 0.75 * sm((f - 117.3) / 1.6) * (1 - sm((f - 120.5) / 3));      // (fwd: as it passes over the lens its head looks on ahead for two frames: the lens leaves its light over 118 and 119, not in one frame)
      return nrm([lerp(lerp(lerp(-0.34, 0.20, u), -0.12, w), 0.15, v), -1, lerp(lerp(-0.10, 0.18, u), 0.3, v) + fwd]); } }); }
// `files[0]` (ROUND 2: the critic's finding 1). In round 1 it came down the aisle x = -5.75 towards the lens from 124 on: seen from the lens that aisle lies behind
// the black row at x = -1.7, and its cone stood over a black unit's head while the two heads turned. NOW IT IS NOT IN THE FRAME AT ALL (glass, cone or pool) FROM 129
// UNTIL THE TWO HEADS HAVE LEFT IT (146): it works far out on the right, over the aisle at x = -28.25, and from 140 it comes in along z = 32 (the map's own idea: a
// lamp that crosses the files on the first lane), fast: its cone enters at the right edge at 150, its pool runs over the helmets of two white files and in under the
// lens, and the lens goes under it at 154; it crosses the hero file behind the lens. Where it crosses the two black rows no unit stands within 3 m (they march: the
// row at x = -1.7 has units at z 23.3 and 34.8 then, the row at x = 2.5 at 24.2 and 35.7): the tool holds its beam and its pool against every head of the three rows.
lamp('files0', { kind: 'script', hero: true, half: 22 * D2R, inner: 0.2, range: 9.5, cd: 2600, sx: 0.03, sz: 0.03, lean: [0.04, 0, -0.06],
  pos: via([[0, [-28.25, 6.6, 34.5]], [118, [-28.25, 6.5, 33.6]], [132, [-27.4, 6.5, 33.0]], [140, [-22.0, 6.5, 32.3]], [146, [-15.0, 6.5, 31.8]], [154, [-1.5, 6.5, 31.2]], [158, [5.2, 6.5, 30.6]], [166, [14, 6.8, 27.5]], [200, [36, 9, 18]]], 0.05) });
// `files[1]`: its twin from the left. It hangs between the sky-bridge and the dock, comes forward under the bridge as the lens darts along the file, and crosses the
// hero file at z = 44 at 161 to 163, five metres before the lens, with the searchlight's beam: its pool on the helmets beside the lens. (ROUND 2: it waits 4 m further
// to the left, so that its cone does not line up over the left black row's second unit while the heads turn, and it crosses 0.6 m further south: the left row's unit
// that marches under the bridge then is 3 m from its pool's middle.)
lamp('files1', { kind: 'script', hero: true, half: 18 * D2R, inner: 0.22, range: 11.5, cd: 2600, sx: 0.03, sz: 0.03, lean: [-0.05, 0, -0.04],
  pos: via([[60, [15.8, 8.8, 52]], [111, [15.6, 8.6, 51.5]], [146, [15.5, 8.6, 50.8]], [151, [12.6, 8.5, 49.6]], [155, [7.4, 8.5, 46.4]], [158, [5.0, 8.5, 44.7]], [160, [3.2, 8.5, 44.1]], [161, [2.2, 8.5, 43.9]], [163, [0.6, 8.5, 43.5]], [166, [-2.0, 8.5, 43.0]], [176, [-10, 8.6, 41]], [240, [-34, 9, 36]]], 0.05) });
// `pacer`: it works its way DOWN the wall to the right of the gate; as the lens pulls up it rises before it, and from 188 to 202 it climbs BEFORE the lens, up and to
// its right, 2.8 m from the face, its beam on the wet concrete; at 202 it peels away to the right and takes its light with it.
// While it paces it is STILL AGAINST THE LENS (a thing at a fixed place in the world before a lens that climbs at 38 m/s and tips is a smear): its place is fixed
// in the lens's own frame, at what the map's (dx, dy, z) is in that frame at 195 (1.8 m to the right, 1.16 m up, 2.88 m ahead), a hand lower so that its rotors are not cut by the frame's top. The lens's frame is taken smoothed over
// five frames, so that it follows the route and not the fly's own tremor (flight.js setDynamics).
// ROUND 2 (the critic's 6: "glued to the frame, cut by its edge, and leaves in a frame and a half"): it BREATHES against the lens (a few centimetres of lag and lead
// and of drift, slowly: never 2 cm while one shutter is open, so it stays sharp), it yaws and rolls a little, its lamp head sweeps the wall; it sits a hand lower (the
// fly's own tremor moved the frame's top edge into its rotors); and it PEELS from 198 over five frames: it banks right, falls behind and is out by the right edge at 203.
{ const a = S.pacer, K0 = [1.66, 0.74, 2.88], PEEL = 198, OUT = 204;
  const frame = f => { let p = [0, 0, 0], l = [0, 0, 0]; for (let k = -2; k <= 2; k++) { const c = flightAt((f + k) / 24); for (let i = 0; i < 3; i++) { p[i] += c.pos[i] / 5; l[i] += c.look[i] / 5; } }
    const fw = nrm([l[0] - p[0], l[1] - p[1], l[2] - p[2]]), rt = nrm([-fw[2], 0, fw[0]]), up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]]; return { p: placeAt(f).p, fw, rt, up }; };      // (rt = fw x up0: -X is the right of the frame)
  const K = f => { const s = clamp((f - PEEL) / (OUT - PEEL)), q = s * s, w = sm((f - 186) / 3); return [K0[0] + w * 0.05 * Math.sin(TAU * (f - 188) / 13) + 1.7 * q, K0[1] + w * 0.045 * Math.sin(TAU * (f - 188) / 9 + 1.3) - 0.55 * q, K0[2] + w * 0.06 * Math.sin(TAU * (f - 188) / 16 + 0.6) - 0.6 * q]; };
  const ride = f => { const c = frame(f), k = K(f); return [0, 1, 2].map(i => c.p[i] + c.rt[i] * k[0] + c.up[i] * k[1] + c.fw[i] * k[2]); };
  const pre = track([[60, [-11.5, 36, 73.0]], [96, [-10.4, 30, 73.1]], [130, [-8.0, 19.5, 73.2]], [150, [-6.0, 12.6, 73.2]], [170, [-3.6, 8.8, a.z]], [177, [-2.9, 9.6, a.z]], [181, [-2.5, 10.9, 72.9]], [184, [-2.2, 12.9, 72.4]], [187, ride(187)], [188, ride(188)], [189, ride(189)]]);
  const r3 = ride(OUT), post = track([[OUT - 1, ride(OUT - 1)], [OUT, r3], [OUT + 3, [r3[0] - 3.3, r3[1] + 1.7, r3[2] - 0.6]], [OUT + 7, [r3[0] - 6.0, r3[1] + 2.6, r3[2] - 1.4]], [OUT + 15, [r3[0] - 9.5, r3[1] + 2.0, r3[2] - 3.0]], [240, a.away]]);
  lamp('pacer', { kind: 'script', hero: true, half: 27 * D2R, inner: 0.2, range: 7, cd: 1100, pos: f => (f < 188 ? pre(f) : f <= OUT ? ride(f) : post(f)),
    att: f => ({ yaw: -0.5 * sm((f - PEEL) / 6) + 0.09 * Math.sin(TAU * (f - 188) / 17), pitch: -0.10 * sm((f - 178) / 8) * (1 - sm((f - 197) / 5)) + 0.03 * Math.sin(TAU * (f - 188) / 12 + 2), roll: -0.5 * sm((f - PEEL) / 4) * (1 - sm((f - 209) / 10)) + 0.04 * Math.sin(TAU * (f - 188) / 11) }),      // it faces the wall, nose a little up as it climbs; it banks away as it peels
    // (its beam looks up the wall and a little to the right, along the lens's own line through it: its pool lies on the wet concrete BEHIND it as the lens sees it, and
    //  sweeps to and fro: the machine is a shape against its own light for half of every sweep)
    aim: f => { const u = sm((f - PEEL) / 4.5), r = sm((f - 176) / 10); return nrm([lerp(lerp(-0.30, -0.46, r) + 0.20 * Math.sin(TAU * (f - 188) / 15), -1.4, u), lerp(lerp(-0.25, 0.62 + 0.06 * Math.sin(TAU * (f - 188) / 11), r), -0.2, u), lerp(lerp(1, 0.62, r), 0.25, u)]); }, level: f => 1 - 0.9 * sm((f - 199.5) / 5) }); }

// ALONG THE WIRE (each on its own side of the diamond, never within 6 m of it)
lamp('w0', { kind: 'wire', pos: lin([-11, 5.6, 4.3], [-8, 0, 0], 0), lean: [-0.1, 0, -0.42], half: 22 * D2R, range: 8.5, cd: 1600 });      // a fast one along the strip, going right
lamp('w1', { kind: 'wire', pos: lin([-19, 5.0, -3.2], [-1.0, 0, 0], 0), lean: [0, 0, 0.45], half: 22 * D2R, range: 8, cd: 1400 });           // outside the wire: its beam on the mesh and the ground at its foot
lamp('w2', { kind: 'wire', pos: lin([20, 5.6, 4.2], [1.5, 0, 0], 0), lean: [0, 0, -0.40], half: 22 * D2R, range: 8.5, cd: 1600 });
lamp('w3', { kind: 'wire', pos: lin([9.0, 5.2, -3.4], [0.8, 0, 0], 0), lean: [0, 0, 0.45], half: 22 * D2R, range: 8, cd: 1300 });
lamp('w4', { kind: 'wire', pos: lin([-46, 5.8, 4.4], [1.2, 0, 0], 0), lean: [0, 0, -0.40], half: 22 * D2R, range: 8.5, cd: 1600 });
lamp('w5', { kind: 'wire', pos: lin([38, 6.4, 4.7], [1.2, 0, 0], 0), lean: [0.1, 0, -0.35], half: 22 * D2R, range: 9.5, cd: 1700 });

// OVER THE YARD (low: under the bridge's soffit and the rail's; each over an aisle, a lane or a job; all between x = -40 and 40, where `metro` builds nothing below
// y = 9 but its piers). Where a lamp may be while the two heads turn (136 to 146) is narrow: see the tool.
// ROUND 2 (the critic's 2 d: "the reveal is all but a still picture of this system: cones do not sweep, nothing crosses"): one lamp RUNS across the files at 10 to
// 12 m/s, 27 m before the lens of the reveal, its pool racing over the helmets of file after file (`run`: it hangs right of the route, under `metro`'s rack on the
// hook, until 104 and then goes OUT to the right along z = 36: while the yard is first seen whole it crosses a tenth of the frame, and it has left the frame by its
// right edge at 137. It goes outward, and on that near line, because the black head that turns sweeps the frame's right half from 136 to 146: a cone anywhere in that
// half then stands by it); five more SEARCH: their heads swing a pool three or four metres to and fro in under two seconds (`search`).
const search = (seed, ax, az, per) => f => { const t = f / 24; return [ax * Math.sin(TAU * t / per + TAU * hash(seed * 31 + 1)), 0, az * Math.sin(TAU * t / (per * 1.31) + TAU * hash(seed * 31 + 2))]; };
const aimWith = (lean, sw) => f => { const w = sw(f); return nrm([lean[0] + w[0], -1, lean[2] + w[2]]); };
lamp('y6', { pos: lin([-11.2, 6.5, 25], [0, 0, 1.2]), aim: aimWith([0, 0, 0.10], search(6, 0.30, 0.10, 1.4)), cd: 2000 });      // over the aisle between the files at x = -8 and -12.5: the first cone inside the wire
lamp('y7', { pos: lin([13.0, 6.8, 26], [0, 0, 3.0]), aim: aimWith([0, 0, 0.10], search(7, 0.26, 0.12, 1.6)), cd: 2000 });       // up the aisle between the files at x = 10 and 14.5 (the carriers' queue to the dock): helmets on both sides
lamp('y2', { warm: 1, pos: lin([-35, 9.0, 36], [0.8, 0, 0]), aim: aimWith([0.08, 0, 0], search(2, 0.30, 0.16, 1.7)), range: 13, cd: 2600 });
// (`stC`'s escort: it hangs over the stacker that comes down the aisle at x = 17.5 and lights the rack on its mast)
lamp('yL30', { kind: 'escort', pos: f => { const b = bob(f, 31, 0.06); return [17.5 + b[0], 7.6 + b[1], 40 - 1.8 * (f - 125) / 24 - 2.2 + b[2]]; }, half: 20 * D2R, range: 8.5, cd: 1500, sx: 0.04, sz: 0.03 });
lamp('run', { kind: 'yard', half: 20 * D2R, range: 9.5, cd: 2400, sx: 0.03, sz: 0.03, lean: [-0.10, 0, 0],
  pos: via([[0, [-9.6, 7.4, 36]], [104, [-9.6, 7.4, 36]], [111, [-10.3, 7.4, 36]], [118, [-12.0, 7.4, 36]], [131, [-17.4, 7.4, 36]], [139, [-21.4, 7.4, 36]], [150, [-27.0, 7.4, 36]], [165, [-33.5, 7.4, 36]], [180, [-37.5, 7.5, 36]], [240, [-39.4, 7.6, 36]]], 0.04) });
lamp('yLfar', { warm: 1, pos: lin([27, 9.5, 41], [2, 0, 0]), aim: aimWith([0.06, 0, 0], search(5, 0.26, 0.14, 1.9)), range: 13, cd: 2600 });
lamp('fL1', { pos: lin([34, 8.5, 53], [-1.0, 0, 0]), lean: [-0.06, 0, 0], cd: 2300 });
lamp('fL2', { pos: lin([36, 8.6, 67], [-0.3, 0, 0.0]), lean: [0, 0, 0.1], cd: 2200 });                         // between the rail and the wall
lamp('fR3', { warm: 1, pos: lin([-17, 8.6, 67.5], [0.4, 0, 0]), lean: [0, 0, 0.1], cd: 2300 });
lamp('fR4', { pos: lin([-36, 9.5, 34], [0.6, 0, 0.2]), aim: aimWith([0, 0, 0], search(9, 0.28, 0.2, 1.5)), cd: 2500, range: 13 });
lamp('fL3', { pos: lin([36.5, 9.0, 30], [-0.6, 0, 0.3]), cd: 2500, range: 13 });
// HIGH AND FAST over the yard, then up the wall (they carry no beam: a landing light, strobes, a red lamp at the tail)
lamp('hiA', { kind: 'high', cone: false, size: 1.5, pos: via([[0, [-24, 25, -30]], [120, [-24, 25, 30]], [170, [-24, 27, 55]], [200, [-24, 38, 67]], [240, [-24, 62, 72]]], 0.2), aim: () => nrm([0, -0.5, 0.9]) });
lamp('hiB', { kind: 'high', cone: false, size: 1.5, pos: via([[0, [27, 96, 72]], [60, [27, 60, 71]], [100, [27, 34, 62]], [130, [27, 26, 42]], [240, [27, 26, -24]]], 0.2), aim: () => nrm([0, -0.5, -0.9]) });

// ON THE WALL'S FACE (2.6 m out, clear of `metro`'s catwalks; they shine on the wet concrete and the slits; none within 9 m of his column)
const wallLamp = (name, x, y, vy, o = {}) => lamp(name, { kind: 'wall', half: 30 * D2R, inner: 0.25, range: 6.5, cd: 800, ball: 0.05, pos: lin([x, y, WALL.z - 2.6], [o.vx || 0, vy, 0]),
  aim: f => { const w = scan(f, x * 3 + y, 0.25, 0.0); return nrm([w[0] + (o.lx || 0), -0.30 + 0.2 * Math.sin(f / 31 + x), 1]); }, ...o });
wallLamp('wl0', 14, 14, 2.2);
wallLamp('wl1', -20, 21, -1.2);
wallLamp('wl2', -47, 46, 1.5, { warm: 1 });
wallLamp('wl3', 39, 31, -1.5, { warm: 1 });
wallLamp('wl4', -61, 31, 2.0);
wallLamp('wl5', 24, 54, 2.5);
wallLamp('wl6', -14, 66, -3.0);
wallLamp('wl7', 58, 62, -2.0);
wallLamp('wl8', -33, 84, 3.0);
wallLamp('wl9', 15, 96, -2.5, { warm: 1 });
wallLamp('wl10', -76, 52, 2.0);
wallLamp('wl11', 82, 30, 1.8);

export const lampAt = (i, f) => LAMPS[i].pos(f);
/** the lamp's heading and bank, from its own path: { yaw (about +Y, 0 = it faces +Z), pitch, roll } */
export function lampAttitude(L, f) { if (L.att) return L.att(f); const a = L.pos(f - 1.5), b = L.pos(f + 1.5), c = L.pos(f), vx = (b[0] - a[0]) * 8, vz = (b[2] - a[2]) * 8, vy = (b[1] - a[1]) * 8, sp = Math.hypot(vx, vz);
  const ax = (a[0] - 2 * c[0] + b[0]) * 256, az = (a[2] - 2 * c[2] + b[2]) * 256;      // (m/s and m/s2: the path's own)
  const yaw = sp > 0.5 ? Math.atan2(vx, vz) : L.kind === 'wall' || L.name === 'pacer' ? 0 : (hash(L.seed * 7) - 0.5) * 6.283, fw = [Math.sin(yaw), Math.cos(yaw)], lat = ax * fw[1] - az * fw[0], lon = ax * fw[0] + az * fw[1];
  return { yaw, pitch: clamp(0.012 * sp + 0.02 * lon, -0.4, 0.4) * (sp > 0.5 ? 1 : 0), roll: clamp(-0.035 * lat, -0.5, 0.5), speed: Math.hypot(sp, vy) }; }

// ---- ROBOTS AT WORK ---------------------------------------------------------------------------------------------------------------------------------------------
// ROUND 2. `city` DOES NOT CUT THE CROSS LANES (lab/v11/open2/city/DECISIONS.md, 2: "the files march through them": a gap that stands still in a file that marches
// is figures that jump it). So NOTHING OF THIS SYSTEM CROSSES A FILE'S LINE ON THE GROUND ANY MORE: what drives, drives ALONG AN AISLE between two files (x = 3.25 +
// 4.5 k; the aisles `city` keeps free of sentries for this system: its plan.js FILES.swarmAisles: -23.75, -19.25, -5.75, 7.75, 12.25, 16.75, 21.25), and where a row
// of `city`'s black units marches in an aisle (1.45 m from its file, on the side away from the hero file) the machine keeps to the aisle's other half. The two aisles
// next the lens's own (-5.75 and 7.75) have no such row.
// CARRIERS: low machines that carry a rack of six stored units: three stand in a queue up the aisle to the dock (the arm takes the first one's rack), five drive on
// the sky-bridge's roadway (`metro`'s BRIDGE.road: two lanes at y 12.4).
//   { name, pos(f) -> [x, y, z], yaw(f) (about +Y: its own +X is the way it drives), speed, rack(f) -> true while it carries one }
export const CARRIERS = [];
const carrier = (name, z, x125, v, y = 0, o = {}) => CARRIERS.push({ name, y, pos: f => [x125 + v * (f - 125) / 24, y, z + (o.dz || 0)], yaw: () => (v >= 0 ? 0 : Math.PI), speed: Math.abs(v), rack: () => true, ...o });
export const QX = 13.0;      // the queue's line in the aisle between the files at x = 10 and 14.5 (the black row of the file at 10 marches at 11.45)
const queue = (name, z125, v, o = {}) => CARRIERS.push({ name, y: 0, pos: f => [QX, 0, z125 + v * (f - 125) / 24], yaw: () => -Math.PI / 2, speed: Math.abs(v), rack: () => true, ...o });
const [LZ0, LZ1, LZ2] = CITY.lanes;
queue('cL58a', LZ2 - 0.6, 0, { rack: f => f < ARM.pick });      // it stands at the dock's foot, under the arm: the arm takes its rack
queue('cL58b', 53.6, 0);                                          // the next one waits behind it
queue('cL58c', 48.3, 0.5);                                        // and one more comes up under the bridge
{ const R = BRIDGE.road; carrier('cB0', R.lanes[1], -30, 2.0, R.y); carrier('cB1', R.lanes[0], 3, -2.0, R.y); carrier('cB2', R.lanes[0], 44, -2.0, R.y); carrier('cB3', R.lanes[1], -58, 2.0, R.y); carrier('cB4', R.lanes[1], 31, 2.0, R.y); }

// STACKERS (new in round 2): a machine on four wheels with a mast, which carries a rack of six CROSSWISE before it, lifted clear of the helmets, along an aisle.
// THE TWO THE LENS PASSES (the critic's 2 a: "no robot ever comes near the lens"): `stA` comes down the aisle 5.85 m to the right of the lens's line towards it, its
// rack's front row of three looking at the lens: it is 20 m ahead and small while the two heads turn, and from 148 it grows to a third of the frame's height and leaves
// by the right edge at 156; `stB` goes the lens's own way up the aisle 7.65 m to its left and is overtaken at 162. Neither carries a beam (a cone in the right half of
// the frame while the heads turn is the critic's finding 1).
//   { name, x, pos(f) -> [x, 0, z], dir (+1: it drives towards +Z), speed, lift(f) -> how high the rack's foot is carried (m), near }
export const STACKERS = [];
const stacker = (name, x, z125, v, lift, o = {}) => STACKERS.push({ name, x, pos: f => [x, 0, z125 + v * (f - 125) / 24], dir: v >= 0 ? 1 : -1, speed: Math.abs(v), lift, ...o });
stacker('stA', -5.75, 41.7, -2.0, f => 1.9 + 0.12 * Math.sin(f / 21), { near: true });
stacker('stB', 7.75, 45.5, 2.0, f => 1.9 - 0.5 * sm((f - 150) / 26), { near: true });
stacker('stC', 17.5, 40, -1.8, f => 3.1 - 2.7 * sm((f - 112) / 40));      // it sets its rack down as it comes
stacker('stD', 22.0, 20, 1.8, () => 0.35);
stacker('stE', -20.0, 47, -2.0, f => 0.35 + 2.6 * sm((f - 114) / 38));     // it lifts its rack as it comes
stacker('stF', -24.2, 33, -2.0, () => 2.4);

// BLACK UNITS ON THEIR ROUNDS (src/open2/swarm/units.js: the film's own unit through the crowd): two abreast DOWN AN AISLE, against the files' march, at the files'
// own pace: their red bars face the fence and the lens. (Round 1 had them across the files on the cross lanes: through marching figures, as `city` builds the yard.)
// None within 3.5 m of the hero file; none in the frame while the two heads turn (a red bar by a head that turns: the tool).
//   { name, pos(f) -> [x, 0, z], yaw (about +Y; 0 = it faces +Z), stand(f) -> 1 while it stands .. 0 when it walks }
export const PATROLS = [], PV = 1.5685 * 1.06 * 0.75;      // (the X Bot's walk at three quarters of its pace, on a unit 6 % taller: 1.247 m/s)
const patrol = (name, x, z125) => PATROLS.push({ name, dir: 0, yaw: Math.PI, pos: f => [x, 0, z125 - PV * (f - 125) / 24], stand: () => 0 });
patrol('pA1', 17.1, 30); patrol('pA2', 17.9, 30.3);          // down the aisle at 17.5, before the stacker `stC`
patrol('pB1', -23.8, 24); patrol('pB2', -24.6, 24.2);        // down the aisle at -24.2, before `stF`
patrol('pC1', -19.6, 38); patrol('pC2', -20.4, 38.3);        // down the aisle at -20, before `stE`

// THE LOW DOOR, AND THE ONE THAT IS DRAGGED TO IT (bible, Amendment B, 15 c: "in the city the fly crosses ONE white unit being dragged to a low shuttered door: the
// first hint of the two doors of the end"). A low blockhouse stands in the aisle between the files at x = -3.5 and -8, 5.85 m to the right of the route; its door
// faces the fence and the lens that comes over the wire. Two black units haul one white unit up the aisle and in at the files' own pace.
// ROUND 2 (the critic's 5: "there, and too small to be read as what it is: 22 m off, 3 % of the frame's height"): THE HOUSE STANDS 11 M NEARER THE FENCE (its door at
// z = 20, was 31.25) AND THE THREE ARE CAUGHT OUTSIDE IT, IN THE OPEN: when the yard is first seen whole (118 to 131, from 4.2 m up) they are on its sill plate, half a
// metre before the door, black against the light that comes out of it low along the floor: the doorway is a sixth of the frame's height. The lens stoops past it on
// the right (129 to 135: it grows to a fifth of the height at the frame's right edge) and it is out of the frame before the heads turn (136). The shutter hangs a
// third of a metre down from the first frame (a shuttered door), comes down to head height as they go in under it (131 to 139), and shuts behind the white one's feet
// when nobody looks (146 to 154). Nothing lit stands within 6 m of the line from the diamond to the gate from 100 to 112: its light comes on at 113.
// They are 6.3 m from the hero file.   DOOR { x, z (the door's face), shut(f) -> 0 (up) .. 1 (down), light(f) -> 0 .. 1 }   HAUL { pos(f) (the white one), yaw, clip }
export const DOOR = { x: -5.75, z: 20.0, cross: 131, v: PV, shut: f => 0.15 + 0.27 * sm((f - 131) / 8) + 0.58 * sm((f - 146) / 8), light: f => sm((f - 113) / 6) * (1 - sm((f - 146) / 8)) };
const haulZ = f => Math.min(DOOR.z - DOOR.v * (DOOR.cross - f) / 24, DOOR.z + 1.45), haulStand = f => sm((f - (DOOR.cross + 24 * 1.45 / DOOR.v - 4)) / 5);
export const HAUL = { pos: f => [DOOR.x, 0, haulZ(f) - 0.22], yaw: 0, clip: 0.75 };
for (const [name, dx, loop] of [['hL', 0.5, 'haulR'], ['hR', -0.5, 'haulL']]) PATROLS.push({ name, dir: 0, yaw: 0, loop, clip: HAUL.clip, haul: true, pos: f => [DOOR.x + dx, 0, haulZ(f)], stand: haulStand, hidden: f => DOOR.shut(f) > 0.97 });

// SWEEPERS on the wet concrete, each in an aisle between two files, slow.  { name, pos(f), dir (+1: towards +Z) }
export const SWEEPERS = [];
const sweeper = (name, x, z125, v) => SWEEPERS.push({ name, pos: f => [x, 0, z125 + v * (f - 125) / 24], dir: v >= 0 ? 1 : -1, speed: Math.abs(v) });
sweeper('sw0', -5.75, 26.5, 0.9); sweeper('sw1', 7.75, 24, 0.8); sweeper('sw2', -20.0, 56, -0.8); sweeper('sw3', 22.0, 36, 0.9); sweeper('sw4', -24.2, 41, -0.9); sweeper('sw5', -5.75, 66.5, -0.7);

// CRAWLERS on the wall's vertical service rails (`metro`'s WALLFACE: pairs of rack rails at x = -7.5 - 12 k and 10.5 + 12 k, their outer face at z = 75.52; catwalks
// cross them at y = 16.45, 29.05, 41.65, 58.45: a crawler keeps to one stretch between two catwalks).  { name, x, pos(f), dir (+1: it climbs), lamp }
// (ROUND 2: `metro` built no gondola of its own: "your crawlers are the wall's lit gondolas". Each now carries a bar of light on its body and a stronger work light.)
export const CRAWLERS = [], RAIL_Z = WALLFACE.railZ;
const crawler = (name, x, y125, vy, o = {}) => { const dir = vy >= 0 ? 1 : -1, pos = f => [x, y125 + vy * (f - 125) / 24, RAIL_Z - 0.42]; CRAWLERS.push({ name, x, pos, dir, speed: Math.abs(vy), ...o });
  lamp('c_' + name, { kind: 'crawler', body: false, warm: o.warm || 0, half: 34 * D2R, inner: 0.2, range: 5.5, cd: 260, ball: 0.12, size: 0.5,
    pos: f => { const p = pos(f); return [p[0] + dir * 0.55, p[1] + dir * 0.25, p[2] - 0.35]; }, aim: () => nrm([dir * 0.75, -dir * 0.55, 1]) }); };
crawler('k0', -31.5, 37.5, 0.5); crawler('k1', 22.5, 35, -0.6); crawler('k2', -43.5, 23, 0.8, { warm: 1 }); crawler('k3', 46.5, 50, 1.0); crawler('k4', -55.5, 12, 0.5); crawler('k5', 10.5, 13, -0.4);
crawler('k7', 58.5, 24, 0.8, { warm: 1 }); crawler('k8', -67.5, 36, -0.7); crawler('k9', 70.5, 50, -1.0); crawler('k10', -79.5, 50, 1.0); crawler('k11', -19.5, 38, -0.5); crawler('k12', 82.5, 14, -0.3); crawler('k13', -91.5, 22, 0.6);
// THE GONDOLA (round 2, the critic's 2 c: "one crawler with a lit body and a job"): a working platform on the rail pair at x = -7.5, the first rail right of his
// column: a lit cab, two work lights on the wet concrete, an arm that grinds a bracket of the riser beside it: its sparks fall down the face. It is in the frame,
// right of the middle, from the moment the lens tips up at the wall (171) until it leaves by the upper right at 188, 27 m off down to 12. (The critic asked for it
// "5 m above the lens's line at 186 to 196": a lens that climbs 4.6 m from the face and looks 35 degrees up along it sees 4.6 m of wall either side of its own line,
// and no rail is nearer than 7.5 m: what stands on a rail is in that frame for one frame at most. So it is met on the way up to the wall, not on the climb.)
export const GONDOLA = { x: -7.5, pos: f => [-7.5, 22.6 - 0.35 * (f - 125) / 24, RAIL_Z - 0.55], tool: f => { const p = GONDOLA.pos(f); return [p[0] + 1.60, p[1] + 0.30, p[2] + 0.62]; } };
// (its left work light looks away to the right until 113: nothing lit within 6 m of the line from the diamond to the gate from 100 to 112: then it swings to the tool)
lamp('g_L', { kind: 'crawler', body: false, half: 34 * D2R, inner: 0.25, range: 6.5, cd: 60, ball: 0.10, size: 0.5, pos: f => { const p = GONDOLA.pos(f); return [p[0] + 0.55, p[1] + 0.95, p[2] - 0.40]; }, aim: f => nrm([lerp(-1.0, 0.55, sm((f - 113) / 12)), -0.45, 1]) });
lamp('g_R', { kind: 'crawler', body: false, half: 40 * D2R, inner: 0.25, range: 6.5, cd: 50, ball: 0.10, size: 0.5, pos: f => { const p = GONDOLA.pos(f); return [p[0] - 0.85, p[1] + 0.95, p[2] - 0.40]; }, aim: () => nrm([-0.50, -0.20, 1]) });

// THE ARM on `metro`'s dock (WORK.arm: the dock's clear east third, level with the train's floor): it takes a rack of units off a carrier that stands at the dock's
// foot, draws it clear of the dock's edge, TURNS it a quarter round as it lifts it up the dock's side (the rack stood along the aisle on its carrier; it goes on to
// the dock across it), and sets it on the dock. (ROUND 2: it lifts 3.2 m while the yard is first seen whole, 118 to 131: it crept 1.9.)
//   base: where its column stands; shoulder: the pivot on top of it; grip(f): where the rack's top is held; pick: the frame it lifts
export const ARM = { base: WORK.arm, shoulder: [WORK.arm[0], WORK.arm[1] + 3.2, WORK.arm[2]], l1: 5.4, l2: 5.4, pick: 100,
  grip: track([[0, [QX, 3.02, 57.4]], [100, [QX, 3.02, 57.4]], [106, [QX, 3.5, 57.3]], [118, [QX, 5.0, 56.8]], [131, [QX, 8.2, 56.5]], [150, [QX, 10.4, 56.5]], [172, [QX - 0.1, 12.6, 56.5]], [195, [QX - 0.4, 13.25, 56.9]], [225, [12.0, 13.2, 58.3]], [240, [11.7, 12.8, 58.6]]]),
  yaw: f => 0.5 * Math.PI * sm((f - 104) / 44) + 0.08 * Math.sin((f - 100) / 46) * sm((f - 100) / 30) };      // the rack turns a quarter as it rises, and sways a little as it hangs
lamp('arm', { kind: 'task', pos: f => { const b = bob(f, 77, 0.07); return [10.9 + b[0], 17.5 + b[1], 55.0 + b[2]]; }, lean: [0.17, 0, 0.17], half: 12 * D2R, range: 15, cd: 6000, sx: 0.015, sz: 0.015 });      // it hangs over the arm (behind THE EYE, as the yard sees it) and lights its work: the rack as it rises by the dock's side (its light ends 3 m over the yard: round 2)

// THE WELDS: an arc (a hard blue-white light that stutters) and the sparks that fall from it, at `metro`'s places of work and under its bridge.
//   { name, at [x, y, z] or f -> [x, y, z], crew: where the two small arms that hold the arc are fixed, on(f) -> 0..1 (the arc's level at this instant),
//     throws(f) -> true while sparks leave it (if not given: while the arc burns), from, n: sparks, floor / floorAt(x, u): where they land (y), life: [least, more] seconds,
//     side: -1 if they are thrown towards -X }
const arc = (f, seed, from) => { if (f < from) return 0; const t = (f - from) / 24, k = Math.floor(t * 31), burst = Math.sin(TAU * t / (1.9 + hash(seed)) + seed) > -0.55 ? 1 : 0;      // it burns for a second and a half, stops, burns again
  return burst * (0.45 + 0.55 * hash(k * 13 + seed * 7)) * (hash(k * 5 + seed * 3) > 0.14 ? 1 : 0.1) * sm(t / 0.08); };
// THE CRADLE UNDER THE BRIDGE (round 2, the critic's 2 b: "put the bridge's weld over the lane beside the route AHEAD of the lens so that the lens flies at the falling
// sparks from 158 to 166"). It hangs on two ropes from the bridge's south edge over the white file at x = -3.5, 4.7 m to the right of the lens's line and 4.7 m over
// it: two small arms on it cut a hanger of a pipe that comes down from the soffit. Its sparks are thrown AWAY from the route (towards -X): they fall 6.9 m past the
// helmets of that file (some bounce on a helmet) and into the open aisle beyond it. They leave it while the yard is first seen whole (113 to 128: the arc is half
// lit then: it stands 4 m from the line from the diamond to the gate, and is dark until 113), NOT while the two heads turn, and again from 144: when the lens comes
// (158 to 165) the curtain of sparks hangs from the cradle down to the helmets, 4.7 to 6 m off; the arc itself strikes again at 150.
// (As built: while the yard is first seen whole the arc TACKS, 113 to 128, and throws nothing: a spark thrown then would still be falling behind the right black
// row's second unit while the heads turn. The saw starts at 139: until the lens leaves the hang (147) its sparks are within 0.6 m of it, 11 degrees over that unit.)
export const CRADLE = [-4.6, 6.9, BRIDGE.z[0] + 0.3];
const WR = WORK.weld[0], WL = WORK.weld[1];
export const WELDS = [
  { name: 'bridge', at: CRADLE, cradle: true, crew: [[CRADLE[0] - 0.55, CRADLE[1] - 0.62, CRADLE[2] + 0.42], [CRADLE[0] + 0.55, CRADLE[1] - 0.62, CRADLE[2] + 0.42]], from: -400, n: 230, seed: 3, life: [1.0, 1.0], side: -1,
    throws: f => f >= 139, on: f => (f >= 113 && f < 128.5 ? 0.55 * arc(f, 3, 113) : f >= 150 ? arc(f, 3, 150) : 0), cd: 420, floorAt: (x, u) => (Math.abs(x + 3.5) < 0.24 && u < 0.55 ? 1.76 : 0.02) },
  // on the catwalk of floor 5 where it meets a vertical rail: sparks down the wall's face, right of the route
  { name: 'wallR', at: WR, crew: [[WR[0] - 0.7, WR[1] - 0.28, WR[2] + 0.3], [WR[0] + 0.7, WR[1] - 0.28, WR[2] + 0.3]], from: -400, n: 120, floor: 16.5, seed: 8, on: f => arc(f, 8, -400), cd: 800 },
  // on the catwalk of floor 2, left: it is over the white head that turns as the lens sees it, so it rests from 133 to 147
  { name: 'wallL', at: WL, crew: [[WL[0] - 0.7, WL[1] - 0.28, WL[2] + 0.3], [WL[0] + 0.7, WL[1] - 0.28, WL[2] + 0.3]], from: -400, n: 100, floor: 7.8, seed: 5, on: f => (f > 133 && f < 147.5 ? 0 : arc(f, 5, -400)), cd: 800 },
  // the gondola's grinder: its sparks fall down the wall's face to the plinth's top; it rests while the two heads turn (it stands at the frame's top then)
  { name: 'gondola', at: f => GONDOLA.tool(f), crew: [], from: -400, n: 110, floor: WALL.plinth + 0.05, seed: 11, life: [0.9, 1.1], on: f => (f > 134 && f < 147.5 ? 0 : arc(f, 11, -400)), cd: 700 } ];
export const weldAt = (W, f) => (typeof W.at === 'function' ? W.at(f) : W.at);
/** spark k of weld W at frame f: null, or { p: [x, y, z], heat: 1 (white hot) .. 0 (gone) }. It is thrown from the arc while the arc burns, falls, and bounces once. */
export function sparkAt(W, k, f) {
  const h = j => hash(W.seed * 7919 + k * 37 + j), T = 0.9 + 1.5 * h(1), t0 = h(2) * T, tt = f / 24 - W.from / 24 - t0; if (tt < 0) return null;
  const n = Math.floor(tt / T), t = tt - n * T, born = W.from + (t0 + n * T) * 24, hn = j => hash(W.seed * 104729 + k * 613 + n * 7 + j);
  if (!(W.throws ? W.throws(born) : W.on(born) >= 0.3)) return null;      // (it was thrown while the tool was still: there is no such spark)
  const LF = W.life || [0.7, 1.1], life = LF[0] + LF[1] * hn(1); if (t > life) return null;
  const at = weldAt(W, born), a = TAU * hn(2), s = 0.6 + 3.2 * hn(3) * hn(3), v = [s * Math.cos(a), 1.2 * hn(4) - 0.2, -Math.abs(s * Math.sin(a)) * 0.8], g = 9.81, drag = 0.55;      // (thrown sideways and out from the work: -Z)
  if (W.side) v[0] = W.side * Math.abs(v[0]) * (hn(6) < 0.85 ? 1 : -0.3);
  const e = (1 - Math.exp(-drag * t)) / drag; let x = at[0] + v[0] * e, z = at[2] + v[2] * e, y = at[1] + v[1] * t - 0.5 * g * t * t * (1 - 0.12 * t);
  const floor = W.floorAt ? W.floorAt(x, hn(7)) : W.floor;
  if (y < floor) { const tf = (v[1] + Math.sqrt(v[1] * v[1] + 2 * g * (at[1] - floor))) / g, tb = t - tf, vb = 0.28 * (g * tf - v[1]) * (0.5 + hn(5)); y = floor + Math.max(vb * tb - 0.5 * g * tb * tb, 0.004); }
  return { p: [x, y, z], heat: Math.pow(1 - t / life, 0.8), v: [v[0] * Math.exp(-drag * t), v[1] - g * t, v[2] * Math.exp(-drag * t)] }; }

// THE TRAINS on `metro`'s rail (map.js CITY.rail.train: its floor, its height, its line, 14 m/s towards -X; `metro` keeps the box z 60.5 .. 63.5, y 10.2 .. 13.95 free
// for it). TRAIN: ten cars of 12.2 m, its head at x = -40 at frame 0; over the yard its last cars (three flat wagons of racks) and one red tail lamp are leaving to
// the right. TRAIN2 (round 2): the next one, eight cars: its head lamps come in at the left of the frame while the yard is first seen whole (x = 31 at 118) and it
// runs along the viaduct over the gate while the lens tips up at the wall (its head over the route at 172): its lit slits are a streak across the frame's upper half
// from 164 to 180, when the system was two smudges on a wall.
const TR = CITY.rail.train;
const train = (x0, cars, kind) => ({ cars, pitch: 12.2, len: 11.6, y: TR.y, h: TR.h, z: TR.z, w: 2.6, head: f => x0 - TR.speed * f / 24, carX: (i, f) => x0 - TR.speed * f / 24 + 6.1 + 12.2 * i, kind });
export const TRAIN = train(-40, 10, i => (i === 0 ? 'head' : i >= 7 ? 'flat' : 'car'));      // the last three are flat wagons with racks of units under a bar of light
export const TRAIN2 = train(100.3, 8, i => (i === 0 ? 'head' : 'car'));
export const TRAINS = [TRAIN, TRAIN2];

export const D2 = { HERO, YARD, WIRE, WALL, RAIL, DOCK };

// ---- AMENDMENT B: BEFORE THE WIRE (only with a map that has THE REGISTER; bible B.1.3 and B.1.6, the architect's, 04:15) --------------------------------------------
const REG = MAP.REGISTER || null, APR = MAP.APRON || null;
/** the lens's own frame at frame f (flight.js, as it is, roll and all): { p, rt, up, fw } */
export function lensFrame(f) { const c = flightAt(f / 24), fw = nrm([c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]]), r0 = nrm([-fw[2], 0, fw[0]]), u0 = [r0[1] * fw[2] - r0[2] * fw[1], r0[2] * fw[0] - r0[0] * fw[2], r0[0] * fw[1] - r0[1] * fw[0]];
  const cr = Math.cos(c.roll || 0), sr = Math.sin(c.roll || 0); return { p: c.pos, fw, rt: [0, 1, 2].map(i => r0[i] * cr + u0[i] * sr), up: [0, 1, 2].map(i => -r0[i] * sr + u0[i] * cr) }; }
export let STRADDLE = null;      // (the first of STRADDLES: the one of frame 0)
export const STRADDLES = [];
/** the frames in which the two halves of this system exist at all (B.1.7: what is not in the frame costs nothing): the city's side is first in the picture when the
 *  saccade swings on to it (the city is first seen at 76); what stands outside the wire is behind the lens from the diamond on.
 *  ROUND 2: THE CITY'S SIDE ENDS AT 206. The lamp that paces the lens leaves the frame at 203; from there to the end the lens looks at the wall round his window and
 *  then into the room, and nothing of this system is in its frame (measured: every lamp, crawler, weld, train and stacker projected on frames 196 to 239). Until
 *  round 2 it was posed and drawn to the end, and from 196 a second time in the cell's own passes: 1.1 M triangles and 87 draw calls a sub-frame at 220. */
export const SPAN = { city: REG ? [66, 206] : [-1e9, 206], register: [-1e9, 114] };
for (const L of LAMPS) L.on = SPAN.city;
if (REG && MAP.arcToO2 && MAP.plateToO2) {
  const A2 = MAP.arcToO2, P2 = MAP.plateToO2;
  // THE LAMP OF THE SACCADE (map.js CITY.lamps.saccade, the architect's keys as they are: round the Register's north side, then a straight line at 23 m/s from 71 to
  // 75, through (-4.56, 7.94, -19.63) at 73: measured with lab/v11/open2/swarm/tools/sacc.mjs it stands at (962, 543) of a 1920 frame at 73.0 and (963, 543) at 73.5,
  // 1.91 m from the lens: STILL AGAINST THE LENS while frame 73's shutter is open, in a frame that is otherwise streaks. Then on ahead of the dive, low, to the left,
  // its pool on the wet apron). What is this file's: its BODY turns with the lens while it is to be sharp (lock(f): how much of the lens's turning it takes: a body
  // that kept its own heading would be seen to spin 12 degrees in that half frame), its beam, its level.
  if (S.saccade) { const K = S.saccade, mid = K.sharp + 0.25, p = track(K.keys);
    // its beam: down and a little ahead while it is the picture (73); then it searches the apron AHEAD OF THE LENS: its pool comes into the bottom of the dive's frame
    // at 78, runs up the long puddle to the fence's foot (86 to 92), and from 96 it swings away to the left along the fence, 6 m and more clear of the line from the
    // diamond to the gate by 100 (A.1).  T(f): where the pool's middle is on the apron
    const T = track([[78, [-2.2, 0, -7.0]], [82, [-0.8, 0, -5.5]], [86, [1.0, 0, -2.6]], [90, [3.0, 0, -1.4]], [94, [3.4, 0, -1.2]], [96, [2.9, 0, -1.1]], [98, [6.4, 0, -1.6]], [100, [11.6, 0, -2.4]], [106, [19.5, 0, -3.2]]]);
    lamp('saccade', { kind: 'script', hero: true, on: [44, 114], half: 24 * D2R, inner: 0.3, range: 15, cd: 2300, pos: p, pool: T, lockAt: mid, lock: f => sm((f - (mid - 1.4)) / 0.9) * (1 - sm((f - (mid + 0.5)) / 0.9)),
      aim: f => { const q = p(f), u = sm((f - 74.5) / 3.5), g = T(Math.max(f, 78)), a = nrm([g[0] - q[0], -q[1], g[2] - q[2]]), b = nrm([0.10, -1, 0.20]); return nrm(mix3(b, a, u)); } }); }
  // THE LAMPS THAT WORK THE HERO'S FACE (four, between y 30 and 120, never within 15 m of H): each `off` metres out from the drum, going round it and up or down, its
  // beam on the names. They are in the picture when the lens goes back and looks up the tower (56 to 68: the hanging rain) and as streaks in the saccade.
  const reg = (name, a0, va, y0, vy, off, o = {}) => { const at = f => A2(a0 + va * f / 24, y0 + vy * f / 24, off);
    lamp(name, { kind: 'register', on: SPAN.register, half: 26 * D2R, inner: 0.22, range: off + 7, cd: 1500, ball: 0.045, pos: f => { const q = at(f), b = bob(f, a0 * 3 + y0); return [q[0] + b[0], q[1] + b[1], q[2] + b[2]]; },
      aim: f => { const q = at(f), w = scan(f, a0 + y0, 0.22, 0.0), r = nrm([REG.centre[0] - q[0], 0, REG.centre[1] - q[2]]); return nrm([r[0] - r[2] * w[0], -0.32 + 0.12 * Math.sin(f / 23 + a0), r[2] + r[0] * w[0]]); }, ...o }); };
  reg('rg0', 9.5, 0.9, 33, 1.2, 5); reg('rg1', 17, -1.1, 52, -1.0, 6); reg('rg2', 4.5, 0.6, 71, 1.6, 6); reg('rg3', 13, -0.8, 99, -1.4, 7);
  // ROUND 2 (the critic's 8: "the hanging rain shows one small lamp and its cone on a tower of 168 m"): TWO MORE work the wall over the place of the hanging rain, their
  // beams RAKING DOWN the rings (ring 25 and ring 26 turn against each other under the light). They come down the wall from 45 m and are at 24 to 25 m by frame 56:
  // 16 m and more from H (B.1.3: never within 15 m), and their light ends above the cast band while the words are read (36 to 56: it lies between y 17 and 28 then).
  // From the lens of the hanging rain they stand at the frame's top, left of the tower's limb and 25 degrees and more from the moon (`air` asks for 6).
  const rake = (name, a0, y0, off, lean, o = {}) => { const at = f => A2(a0 + (o.va || 0) * f / 24, y0 + Math.max(0, 56 - f) * 0.35, off);
    lamp(name, { kind: 'register', on: SPAN.register, half: 24 * D2R, inner: 0.25, range: 16, cd: 3000, ball: 0.04, pos: f => { const q = at(f), b = bob(f, a0 * 5 + y0, 0.07); return [q[0] + b[0], q[1] + b[1], q[2] + b[2]]; },
      aim: f => { const q = at(f), r = nrm([REG.centre[0] - q[0], 0, REG.centre[1] - q[2]]), tt = [-r[2], 0, r[0]], w = lean + 0.10 * Math.sin(TAU * f / 31 + a0); return nrm([r[0] * 0.42 + tt[0] * w, -1, r[2] * 0.42 + tt[2] * w]); }, ...o }); };
  rake('rk0', 4.6, 24.5, 4.6, 0.10); rake('rk1', 1.0, 24.2, 6.2, -0.16);
  // three that circle the crown (y 150 to 175, 38 to 44 m from the axis), their cones down the wall
  for (let i = 0; i < 3; i++) { const a0 = -30 + i * 63, at = f => A2(a0 + 5.5 * f / 24, 163 + 2.5 * Math.sin(f / 37 + i), 8.5); lamp('crown' + i, { kind: 'register', on: SPAN.register, half: 20 * D2R, range: 34, cd: 5200, size: 1.3, pos: at,
      aim: f => { const q = at(f), r = nrm([REG.centre[0] - q[0], 0, REG.centre[1] - q[2]]); return nrm([r[0] * 0.2, -1, r[2] * 0.2]); } }); }
  // THREE OVER THE APRON SOUTH-WEST OF H: the discs of light that drift in the far third of frame 0, past the drum's limb (the lens of frame 0 looks along the wall,
  // 6.9 degrees into it; the limb stands 4.5 degrees right of the frame's middle and the frame ends at 16.2). Each: how far from H, how many degrees right of the
  // frame's middle and above the lens's level it stands at frame 0, and its drift (m/s: to the right, up, away).
  const L0 = flightAt(0).pos, far = (name, D, a, e, v, o = {}) => { const A = (a - 6.9) * D2R, p0 = [D * Math.cos(A), D * Math.tan(e * D2R), D * Math.sin(A)], dir = [[-Math.sin(A), 0, Math.cos(A)], [0, 1, 0], [Math.cos(A), 0, Math.sin(A)]];
    const at = f => { const t = f / 24, b = bob(f, D * 7, 0.05), q = P2([0, 1, 2].map(i => p0[i] + (v[0] * dir[0][i] + v[1] * dir[1][i] + v[2] * dir[2][i]) * t)); return [q[0] + b[0], q[1] + b[1], q[2] + b[2]]; };
    // (its beam lies on the apron on the lens's side of it, 37 degrees under the level: so its GLASS faces the lens of frame 0, and a lamp that faces a lens is a disc of
    //  light in it; one that shines straight down shows that lens its dark flank. Its reach is 20 m: nothing of its light comes to the wall or to the plate.)
    lamp(name, { kind: 'register', on: SPAN.register, half: 23 * D2R, range: 20, cd: 2300, size: 1.4, pos: at, aim: f => { const q = at(f), l = nrm([L0[0] - q[0], 0, L0[2] - q[2]]), w = scan(f, D, 0.06, 0.0); return nrm([l[0] - l[2] * w[0], -0.75, l[2] + l[0] * w[0]]); }, ...o }); };
  far('far0', 39, 6.6, 2.6, [1.5, 0.25, 0.4], { on: [-1e9, 40] }); far('far1', 23.5, 12.6, 4.4, [-1.3, 0.5, 1.2], { on: [-1e9, 40] }); far('far2', 52, 9.4, 5.6, [0.9, -0.9, -0.5], { on: [-1e9, 40] });
  // TWO ALONG THE FENCE EAST OF x = -20 (w1 outside the wire, w4 on the strip: above) are of the wire's own patrols.
  // THE STRADDLE CARRIERS (the director's decisions on B.1, bible B.1.11, 05:05: they outrank the map's APRON.carrier, which stands 30 m off on the Register road).
  //   { name, pos(f) -> [x, 0, z], yaw(f) (about +Y: its own +X is the way it drives), tall (its frame's height, x), rackY (the racks' feet), racks: [[x, z, turn], ...]
  //     in its own frame, eye: [how much larger than life, level], on: [first, last frame] }
  // 1. THE ONE THAT PASSES NEAR IN FRAME 0 (B.1.11, 1 a: "12 to 16 m beyond the limb, in frames 0 to 15: eyes that are real emitters, large discs at this lens").
  //    It goes round the Register's foot towards the hero azimuth, its inner side 0.6 m outside the gallery's kerb (the gallery reaches 4.30 m from the wall; the
  //    carrier's middle runs 6.85 m from it), three racks slung along its inner side: the row that faces the wall is 5.6 m from it and 16 to 22 m from the lens of frame
  //    0, from the limb to the frame's right edge. It is a TALL one (11.5 m): its eyes ride at 8.5 m, so that the lens, which looks along the gallery from 1.45 m over its
  //    deck, sees them over the kerb and its floods and not through them (lower, the line of sight leaves the gallery's deck at the floods' own height).
  // ROUND 2 (the critic's 4 and 8: "its part of frame 0 is a grainy strip ... no pair of eyes can be told ... the eye row hardly drifts"): IT GOES BY: 5.5 m/s (it
  //    crept at 2.4): a pair of eyes that comes out from behind the limb at frame 0 is two thirds of the way to the frame's edge at 15. A SECOND ONE follows it 6.6 m
  //    behind. ONE unit in each rack has its eyes lit (the middle one of the row that looks at the wall): pairs 2 m apart, each a doubled disc, white, amber, pale
  //    green in turn (swarm.js draws them, for the macro's frames, as soft discs in rig.late: a small clamped emitter was a lattice of the lens's 128 points). Both
  //    stop existing at 24, behind the lens (at that speed the first would be 8 m from the route by 40).
  if (APR) { const offC = 6.85, V0 = 5.5, a0 = 33.0 * D2R, da = V0 / (REG.R + offC) / 24, road = k => f => A2(REG.R * (a0 + k - da * f), 0, offC), at = road(0);
    const yawOf = road => f => { const a = road(f - 0.5), b = road(f + 0.5), dx = b[0] - a[0], dz = b[2] - a[2]; return Math.hypot(dx, dz) > 1e-5 ? -Math.atan2(dz, dx) : 0; };
    const yaw = yawOf(at), side = (() => { const p = at(0), th = yaw(0), lz = [Math.sin(th), Math.cos(th)], inw = [REG.centre[0] - p[0], REG.centre[1] - p[2]]; return lz[0] * inw[0] + lz[1] * inw[1] > 0 ? 1 : -1; })();      // which of its sides is the wall's
    // (It carries NO work lights on its top beam and no lamp under it: at 11 m its beam is at the height of the overseers' heads on the gallery as this lens sees them,
    //  and a light there would stand behind a head. Its lights are its eyes, its two head lamps down at the bogies, and the amber beacon on its mast, 2.4 m over them.)
    for (const [name, k, pal] of [['near', 0, [0, 1, 2]], ['near2', 6.6 / (REG.R + offC), [2, 0, 1]]]) { const rd = road(k);
      STRADDLES.push({ name, pos: rd, yaw: yawOf(rd), tall: 1.25, rackY: 6.85, eyeY: 6.85 + 0.09 + 1.581, racks: [-2.0, 0, 2.0].map(x => [x, 0.9 * side, 0]), eye: [8, 2.6], lights: [0, 0], on: [-1e9, 24], discs: { unit: side > 0 ? 2 : 3, pal } }); }
    // 2. THE ONE IN THE DIVE (B.1.11, 8: "one straddle carrier crossing the apron under the dive, frames 88 to 100, its rack of lit eyes turned up to the lens as it
    //    passes, at least 8 m from the route"). What the lens sees then is narrow: at 88 it is 5 m up and 11.7 m from the fence, and nothing that is 8 m from the route
    //    is in its frame nearer than the fence's own line; from 92 nothing outside the fence is. So this one stands JUST INSIDE the outer fence, on the strip, left of the
    //    route, its near end 8.1 m from the line the lens flies: it is in the dive's picture, over the fence, from 76 to 95, and it is doing something: it sets
    //    its two racks down (their eyes come from 6.6 m to 2.1 m between 80 and 100), each rack turned 39 degrees so that the row of eyes on its near side looks at
    //    the lens that comes. No pool of light under it (nothing lit within 6 m of the line from the diamond to the gate: A.1).
    { const x0 = 10.7, lower = f => 4.94 - 4.5 * sm((f - 80) / 20); STRADDLES.push({ name: 'dive', pos: () => [x0, 0, 4.0], yaw: () => 0, tall: 1, rackY: lower, eyeY: f => lower(f) + 0.09 + 1.581, racks: [[-2.0, 0, 39 * D2R], [0.15, 0, 39 * D2R]], eye: [2.6, 2.2], lights: [0.07, 80], on: [70, 114] }); }
    STRADDLE = STRADDLES[0]; }
  // THE BOARD AND THE EYE (B.1.3 and B.1.6: no flying lamp before the portal's board from 78 to 92, none before the eye from 76 to 106, as the lens sees them).
  // ROUND 2 (the critic's 7): in round 1 a lamp that stood BEHIND the board at any instant of the dive was dark until it was clear of it and then came up over six
  // frames: nine lamps were seen to switch on (93 to 99). The board is opaque, and a thing of light in rig.late is tested against the scene's depth pixel by pixel: a
  // lamp behind the board is hidden by it. They are lit from the first frame now and the board hides them. (`throughQuad` stays: the tool uses it for what stands
  // BEFORE the board and the eye.)
}
/** a lamp as balls: itself (0.6 m) and four along its beam down to the ground or the end of its reach: [[centre, radius], ...] */
export function ballsOf(L, f) { const p = L.pos(f), o = [[p, 0.6]]; if (L.cone === false || L.body === false) return o; const a = L.aim(f); let t = L.range; if (a[1] < -0.05) t = Math.min(t, p[1] / -a[1]);
  for (const u of [0.25, 0.5, 0.75, 1]) o.push([[p[0] + a[0] * t * u, p[1] + a[1] * t * u, p[2] + a[2] * t * u], t * u * Math.tan(L.half) * 0.7]); return o; }
/** does the lens at c see the ball (q, rr) before or behind an upright quad in a plane of constant z (centre, w, h)? `both`: behind it counts too. (The line from
 *  the lens through the ball's middle is carried on to the quad's plane; the angle between it and the nearest point of the quad is held against the ball's own angle.) */
export function throughQuad(c, q, rr, centre, w, h, both) { const d = [q[0] - c[0], q[1] - c[1], q[2] - c[2]]; if (Math.abs(d[2]) < 1e-6) return false; const u = (centre[2] - c[2]) / d[2]; if (u <= 0 || (!both && u < 1)) return false;
  const x = clamp(c[0] + d[0] * u, centre[0] - w / 2, centre[0] + w / 2), y = clamp(c[1] + d[1] * u, centre[1] - h / 2, centre[1] + h / 2), e = [x - c[0], y - c[1], centre[2] - c[2]];
  const ld = Math.hypot(d[0], d[1], d[2]), le = Math.hypot(e[0], e[1], e[2]); return Math.acos(Math.min(1, (d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / (ld * le))) <= Math.asin(Math.min(1, rr / ld)); }
