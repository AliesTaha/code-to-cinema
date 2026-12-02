// act.js (v11 r3 open2, system `fly`). WHAT THE FLY DOES ON THE REGISTER, as a pure function of the frame (a real number): frames 0 .. 18.5.
//   0 .. 12     head up on the wet steel, astride the stem of the G: it rubs its forelegs, twice (a rub is 5.5 frames; a breath between them)
//   12 .. 14    it holds them together; a feeler twitches
//   14          THE SPARK lands a centimetre to its right: its head snaps to it, the forelegs come down on the steel (14.0 .. 14.5), it sinks on its legs and leans away
//   15          IT JUMPS: the middle legs throw it off the wall (its feet let go at 15.2), the wings are open and beating within 3 ms (190 Hz): 6 mm off the wall while the shutter of frame 15 is open
//   15.5 .. 16  (the shutter is shut) it goes the rest of the way to where it hangs, 16 mm off the wall, and turns side-on to the lens
//   16 .. 16.5  IT HANGS BEFORE THE LENS AND RIDES WITH IT: sharp, its near side in the plane the lens is focused on, its wings two fans, the wall a streak behind it
//   16.5 .. 17  (the shutter is shut) it darts up and over the lens; from 17 the lens is the fly
//   18.5        gone
// EVERYTHING HERE IS IN PLATE COORDINATES (map.js: x = s along the text, y = v up, z = w out of the wall; metres from the foot of the G).
import * as THREE from 'three';
import { PLATE, SIZES, o2ToPlate, plateToO2 } from '../map.js';
import { seenAt0, BEATS, flightAt } from '../flight.js';
import { standLeg, groomLeg, flightLeg, blendLeg, wingFrame, LEG, HY } from './model.js';

const L = SIZES.fly, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, PI = Math.PI;
const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const noise = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i * 7919 + s * 104729), hash((i + 1) * 7919 + s * 104729), u) * 2 - 1; };
export const WING_HZ = 190, T_JUMP = BEATS.takeoff, T_SPARK = BEATS.spark, GONE = BEATS.become + 1.5;
// ITS NEAR EYE IS ON THE POINT THE LENS IS FOCUSED ON. flight.js focuses frame 0 on FLYEYE = PLATE.fly + (0, 5.2, 1) mm: a point in the MIDDLE plane of a fly that
// stands on PLATE.fly. The lens looks along the text at its left side: the eye it sees is half a head (2.3 mm) nearer than that plane, and at f/16 and 98 mm what is
// sharp is about 1.5 mm deep: standing on PLATE.fly its facets were a smooth bead at 3840 (seen: lab/v11/open2/fly/stills/focus_test_eye_uhd_compare.jpg). So it
// stands 2.3 mm further along the text (a sixth of its length; PLATE.fly is under its left side) and flight.js stays as it is. DECISIONS.md, 11.
export const ON_FOCUS = 0.0023;
const REST = { p: [PLATE.fly[0] + ON_FOCUS, PLATE.fly[1], PLATE.fly[2]] };
// its frame on the wall: +X (its left) = -s, +Y (its back) = +w, +Z (its head) = +v
const basisQ = (F, U) => { const z = new THREE.Vector3(F[0], F[1], F[2]).normalize(), y = new THREE.Vector3(U[0], U[1], U[2]); y.addScaledVector(z, -y.dot(z)).normalize(); const x = new THREE.Vector3().crossVectors(y, z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
const Q_WALL = basisQ([0, 1, 0.085], [0.035, 0, 1]), Q_DART = basisQ([-0.62, 0.74, 0.26], [0.55, 0.62, -0.42]), Q_AWAY = basisQ([-0.62, 0.50, 0.60], [0.2, 0.86, -0.46]);
// a curve through keys in time that cannot overshoot (Fritsch-Carlson), at rest at its first key: X frames, Y values -> f -> value
function mono(X, Y) { const n = X.length, d = [], m = new Array(n); for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i])); m[0] = 0; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (() => { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); })();
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], q = a * a + b * b; if (q > 9) { const t = 3 / Math.sqrt(q); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  return x => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1] + m[n - 1] * (x - X[n - 1]); let i = 0; while (X[i + 1] < x) i++; const h = X[i + 1] - X[i], u = (x - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * Y[i + 1] + (u3 - u2) * h * m[i + 1]; }; }
// THE LENS at frame f in plate coordinates, as the engine aims it (src/film/util.js aim): where it is (P) and its axes (Q: three's camera, -Z forward, +Y up)
const _lm = new THREE.Matrix4(), _lt = new THREE.Vector3(), _lu = new THREE.Vector3(0, 1, 0), _lz = new THREE.Vector3(0, 0, 1), _lr = new THREE.Quaternion();
function lensAt(f, P, Q) { const c = flightAt(f / 24), a = o2ToPlate(c.pos), l = o2ToPlate(c.look); P.set(a[0], a[1], a[2]); _lt.set(l[0], l[1], l[2]); _lm.lookAt(P, _lt, _lu); Q.setFromRotationMatrix(_lm); if (c.roll) Q.multiply(_lr.setFromAxisAngle(_lz, c.roll)); return c; }
/** THE LEAP, made for THE LENS AS IT IS (flight.js REG): from 15 the lens backs out from the wall and turns into it, 17 degrees a frame, about a point near where the
 *  fly stood; it stays FOCUSED on that place (104 to 106 mm away, f/14.5: what is sharp is 3 mm deep) and every light of the plate is ON the plate. Tried and SEEN:
 *  a fly that comes at the lens is out of focus by its own width at 80 mm (128 lens points: every bright bristle a disc of 128 dots), a black shape against the
 *  light at 40 mm; and a fly that keeps its place in the air while the lens swings round it is smeared sideways (legs like ladders: every joint of a foot a rung). So:
 *    15.0 .. 15.5   it springs off the steel, out from the wall and up: 6 mm while the shutter of frame 15 is open (its feet let go at 15.2, its wings are a
 *                   cloud), and the rest of the way to where it hangs, 2 cm to the right in the frame, while the shutter is shut, turning side-on to the lens;
 *    16.0 .. 16.5   IT HANGS IN THE AIR AND RIDES WITH THE LENS: for the whole open shutter of frame 16 it keeps its place, its bearing and its size IN THE
 *                   LENS'S OWN PICTURE: SIDE-ON to the lens as it stood (all of it within 2 mm of the plane the lens is focused on), its head towards the star,
 *                   turned 15 degrees to the lens, nose up 9, right of the middle of the frame and a little above it: the one thing in the frame that is sharp
 *                   while the wall streaks behind it; its wings two fans, seen broad (face-on to the lens they were two edges: SEEN); lit as it stood (the star
 *                   before it, what is left of the cut behind it and through its wings);
 *    16.5 .. 17     (the shutter is shut) it darts up and at the lens: out of the top of the frame from 16.85 and over the lens (never nearer its centre than 92 mm: tools/leap.mjs).
 *  It is 67 mm from the architect's first path seenAt0 at 16.0 and 89 mm at 16.5 (the contract says 10: on that path it leaves the top of the frame at 15.85 and frame 16
 *  has no fly in it). Nothing else reads the path after 15. DECISIONS.md, 1. */
const HANG = { a: T_JUMP + 1, b: T_JUMP + 1.52, at: [0.0100, 0.0030, -0.1086], q: basisQ([-0.95, 0.15, 0.25], [0.12, 0.98, 0.00]) };      // (in the lens's frame: metres right, up, -ahead; its head F and its back U)
const FOCAL_HANG = flightAt((T_JUMP + 1.25) / 24).focal;
const _hp = new THREE.Vector3(), _hq = new THREE.Quaternion();
// (THE LENS ZOOMS OUT by 6 % while the shutter of frame 16 is open: 58.8 to 55.4 mm. A thing that keeps its place before the lens slides towards the middle of the frame
//  by 6 % of how far off the middle it is: 30 px of a 1920 frame at its tail (measured: tools/rigid.mjs; SEEN: a fly with a second outline). So it comes AT the lens by
//  the same 6 % meanwhile (6.4 mm: 0.3 m/s): its picture keeps its size and its place, and the plane of focus goes through it from its near eye to its far flank.)
function hangAt(f, P = new THREE.Vector3(), Q = new THREE.Quaternion()) { const c = lensAt(f, _hp, _hq); P.set(HANG.at[0], HANG.at[1], HANG.at[2] * c.focal / FOCAL_HANG).applyQuaternion(_hq).add(_hp); Q.copy(_hq).multiply(HANG.q); return { p: P, q: Q }; }
const byLens = (f, c) => { lensAt(f, _hp, _hq); const v = new THREE.Vector3(c[0], c[1], c[2]).applyQuaternion(_hq).add(_hp); return [v.x, v.y, v.z]; };
const H0 = hangAt(HANG.a), H1 = hangAt(HANG.b), arr = v => [v.x, v.y, v.z];
const LEAP = (() => { const h0 = arr(H0.p), h1 = arr(H1.p), mid = [0, 1, 2].map(c => REST.p[c] + 0.26 * (h0[c] - REST.p[c]) + [0, 0.0012, 0.0010][c]);      // (while the shutter of frame 15 is open it goes 6 mm, as a fly does in its first 20 ms; the rest of the way while it is shut. At 15 mm in that half frame its bristles were rows of dots at 3840: 128 instants, 6 px apart: SEEN)
  const A = [[15, REST.p], [15.5, mid], [HANG.a, h0]], B = [[HANG.b, h1], [HANG.b + 0.14, [h1[0] - 0.0010, h1[1] + 0.0035, h1[2] + 0.0015]], [17, byLens(17, [0.008, 0.036, -0.092])], [17.5, byLens(17.5, [0.010, 0.060, -0.070])], [18, byLens(18, [0.012, 0.085, -0.040])], [19, byLens(19, [0.020, 0.120, 0.050])]];
  const FA = [0, 1, 2].map(c => mono(A.map(k => k[0]), A.map(k => k[1][c]))), FB = [0, 1, 2].map(c => mono(B.map(k => k[0]), B.map(k => k[1][c]))), _v = new THREE.Vector3(), _u = new THREE.Quaternion();
  return f => (f <= HANG.a ? FA.map(g => g(f)) : f <= HANG.b ? arr(hangAt(f, _v, _u).p) : FB.map(g => g(f))); })();
export function placeAt(f) { return f <= T_JUMP ? REST.p.slice() : LEAP(f); }
/** the same in O2 metres: the contract's seenAt */
export const seenAt = f => plateToO2(placeAt(f));
const _q = new THREE.Quaternion(), _hv = new THREE.Vector3();
export function quatAt(f, out = _q) { if (f <= T_JUMP) return out.copy(Q_WALL); if (f <= HANG.a) return out.copy(Q_WALL).slerp(H0.q, Math.pow(sm(T_JUMP, HANG.a - 0.08, f), 1.7));
  if (f <= HANG.b) { hangAt(f, _hv, out); return out; } if (f <= HANG.b + 0.3) return out.copy(H1.q).slerp(Q_DART, sm(HANG.b, HANG.b + 0.3, f)); return out.copy(Q_DART).slerp(Q_AWAY, sm(HANG.b + 0.3, T_JUMP + 2.6, f)); }

const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _v = new THREE.Vector3(), _s = new THREE.Vector3(L, L, L), _p = new THREE.Vector3(), _qq = new THREE.Quaternion(), _e = new THREE.Euler(), _qa = new THREE.Quaternion();
// where its six toes stand on the steel (plate coordinates, metres): L1, R1, L2, R2, L3, R3. Every one on STEEL, a millimetre or more from a trench's lip: the G's
// stem (s 0 .. 3 mm) runs under its left side, its left feet stand beyond it; the G's spur (v 9.5 .. 12.5 mm, s 5.2 .. 13.4) and its bars lie to its right: the right
// middle foot stands over the spur in the G's mouth, the right hind foot inside the G's lower bay (lab/v11/open2/fly/tools/glyph2.mjs measures every toe).
export const TOES = [[-0.0010, 0.0179, 0], [0.0072, 0.0175, 0], [-0.0030, 0.0132, 0], [0.0109, 0.0148, 0], [-0.0015, 0.0048, 0], [0.0086, 0.0052, 0]];
/** the rub's phase (radians) and its strength at frame f */
function rub(f) { const a = f < 5.5 ? f / 5.5 : f < 6.5 ? 1 : f < 12 ? 1 + (f - 6.5) / 5.5 : 2, e = x => x - Math.sin(2 * PI * x) / (2 * PI) * 0.35; return { ph: 2 * PI * e(a) + 0.35, amp: 1 - 0.75 * sm(11.2, 12.4, f) + 0.05 * noise(f * 1.7, 3) }; }

/** THE POSE at frame f. ctx (the sub-frame: its samples and its clock) spreads the copies of the beating wing over the slot of time this sub-frame stands for.
 *  -> { p: [s, v, w] metres, q: THREE.Quaternion, S: the pose for model.js, flying, visible } */
export function actAt(f, { spp = 1, fps = 24, shutter = 0.5, copies = 8 } = {}) {
  const visible = f < GONE, startle = sm(T_SPARK, T_SPARK + 0.42, f), crouch = sm(T_SPARK + 0.35, T_JUMP, f) * (1 - sm(T_JUMP, T_JUMP + 0.12, f)), air = sm(T_JUMP + 0.14, T_JUMP + 0.30, f);
  // the body: a breath of sway while it cleans; at the spark it leans away (to its left: -s) and sinks; then the path
  const p = placeAt(f), q = quatAt(f, new THREE.Quaternion());
  if (f <= T_JUMP) { const r = rub(f); p[0] += 0.00010 * Math.sin(r.ph) * r.amp - 0.00045 * crouch; p[1] += 0.00008 * Math.cos(r.ph * 0.5) - 0.00020 * crouch; p[2] += 0.00006 * Math.sin(r.ph * 0.5 + 1) - 0.00055 * crouch;
    _e.set(0.010 * Math.sin(r.ph * 0.5) + 0.05 * crouch, 0.012 * Math.sin(r.ph) * r.amp, -0.07 * crouch, 'XYZ'); q.multiply(_qa.setFromEuler(_e)); }
  _m.compose(_p.set(p[0], p[1], p[2]), q, _s); _inv.copy(_m).invert();
  const S = { legs: [], wings: [] }, r = rub(f), kick = sm(T_JUMP, T_JUMP + 0.10, f) * (1 - 0.76 * sm(T_JUMP + 0.20, T_JUMP + 0.95, f)) * (1 - sm(T_JUMP + 1.52, T_JUMP + 1.7, f));      // (thrown back by the jump; drawn half up while the shutter is shut, 15.5 .. 16, and STILL while it hangs: legs that swung through the open shutter of frame 16 were five-runged ladders, every joint of a foot smeared sideways; drawn up as it darts)
  for (let k = 0; k < 6; k++) { const i = k >> 1, t = TOES[k]; _v.set(t[0], t[1], t[2]).applyMatrix4(_inv); const planted = standLeg(k, [_v.x, _v.y, _v.z], { kneeUp: 1 - 0.25 * crouch });
    let g = planted; if (i === 0) g = blendLeg(groomLeg(k, r.ph, r.amp), planted, startle);
    S.legs.push(blendLeg(g, flightLeg(k, kick * (0.55 + 0.9 * hash(k * 13 + 5))), air)); }      // (no two legs hang alike)
  // the head: it follows its own feet while it cleans; at the spark it snaps to its right and down (the spark is on the steel, 1 cm to its right)
  const nod = 0.05 * Math.sin(r.ph) * r.amp * (1 - startle); S.head = [-0.36 * startle * (1 - air) + 0.03 * noise(f * 0.9, 5), 0.06 + nod - 0.10 * startle * (1 - air), 0.16 * startle * (1 - air)];
  S.abd = 0.02 * Math.sin(f * 0.9) - 0.10 * crouch + 0.12 * air; S.prob = 0.18 + 0.10 * (1 - startle) * (0.5 + 0.5 * Math.sin(r.ph * 0.5));
  S.ant = [0.10 * Math.max(0, noise(f * 1.3, 9)) + 0.25 * sm(12.6, 13.0, f) * (1 - sm(13.2, 13.8, f)) + 0.2 * startle, 0.10 * Math.max(0, noise(f * 1.3, 11)) + 0.2 * startle];
  // THE WINGS. At rest: folded, a low roof; a flick of them now and then. From the jump: the beat, 190 Hz, from the sub-frame's own instant
  const tj = (f - T_JUMP) / fps, open = clamp(tj / 0.0032);
  if (tj <= 0) { const lift = 0, fl = 0;      // (still: the beads of rain lie on them until it goes)
    for (const sx of [1, -1]) S.wings.push({ sx, q: wingFrame(new THREE.Quaternion(), { fold: 1, roof: 0.34 - fl + 0.35 * lift, sweep: 0.42 + 0.10 * lift + (sx > 0 ? fl : 0) }), twist: 0, w: 1 }); S.halt = [0, 0]; }
  else { const n = Math.max(2, Math.min(copies, Math.round(2048 / Math.max(spp, 1)))), slot = shutter / (fps * Math.max(spp, 1));      // (16 copies at 128 samples: 2,048 instants of the beat in a frame)
    for (let j = 0; j < n; j++) { const t = tj + ((j + 0.5) / n - 0.5) * slot, th = 2 * PI * WING_HZ * Math.max(t, 0), sth = Math.sin(th);
      for (const sx of [1, -1]) { const amp = 1.22 + 0.06 * sx * Math.sin(t * 60), stroke = 0.16 - amp * Math.cos(th), dev = 0.14 * Math.sin(2 * th), aoa = 0.74, pitch = PI / 2 - (PI / 2 - aoa) * Math.tanh(3.2 * Math.sin(th + 0.30)) / Math.tanh(3.2);
        S.wings.push({ sx, q: wingFrame(new THREE.Quaternion(), { fold: 1 - sm(0, 1, open), stroke, dev, pitch, roof: 0.34, sweep: 0.42 }), twist: -0.45 * Math.cos(th + 0.3) * open, w: 1 / n, ph: th }); } void sth; }
    const hb = 0.6 * Math.sin(2 * PI * WING_HZ * tj + PI); S.halt = [hb, -hb]; }
  return { p, q, S, visible, flying: tj > 0, air };
}

/** WHAT ITS BODY KEEPS OFF THE STEEL: for `plate` (bible B.1.6: "it gives shadowAt(frame) if the arc's shadow map does not hold a leg of 0.2 mm") and for the giant
 *  shadow of the jump. Balls and rods in PLATE COORDINATES (metres): { balls: [[s, v, w, r], ...] (head, thorax, two of the abdomen), wings: [[s, v, w, r, opacity], ..] (the two discs of the beat), on } */
export function shadowAt(f) { const A = actAt(f, { copies: 2 }), out = { on: f < GONE, balls: [], wings: [] }; _m.compose(_p.set(A.p[0], A.p[1], A.p[2]), A.q, _s);
  for (const b of [[0, 0.02, 0.385, 0.125], [0, 0.03, 0.10, 0.165], [0, 0, -0.18, 0.150], [0, -0.012, -0.37, 0.120]]) { _v.set(b[0], b[1], b[2]).applyMatrix4(_m); out.balls.push([_v.x, _v.y, _v.z, b[3] * L]); }
  if (A.flying) for (const sx of [1, -1]) { _v.set(sx * 0.45, 0.15, 0.20).applyMatrix4(_m); out.wings.push([_v.x, _v.y, _v.z, 0.75 * L, 0.35]); }
  return out; }
void HY; void _qq;
