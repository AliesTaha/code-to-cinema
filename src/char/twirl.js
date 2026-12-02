// twirl.js: the pen twirled round the thumb (the "thumb-around"), as a pure function of how many turns it has made.
//   The pen is held across the thumb by the tips of the index finger (on the cap's side) and the middle finger (on the nib's side). The index finger lifts off, the middle
//   finger pulls in like a trigger and sets the pen turning; both curl out of its way; the pen goes once round the thumb, tangent to it, its middle staying on the thumb; the
//   index finger is back in its place in time to stop it and the middle finger closes on it again. The finger keys and the thumb's measured shape are in twirlkeys.js,
//   made and checked against the skinned mesh by lab/v11/pen/tools/make_twirl.mjs (least air between pen and hand over a whole turn: TWIRL.check, metres).
//
//   import { twirlFingers, twirlPen, twirlTurns, TWIRL } from './twirl.js';
//   rig.setHand('R', twirlFingers(turns, w));                    // the finger table (pose.js): w 0 = the film's writing grip (HAND.pen) .. 1 = the twirl
//   const p = twirlPen(turns, w);                                // the pen in the RIGHT hand bone's own frame: p.tip (metres), p.quat (+Y along the barrel, nib to cap; +X the clip)
//   turns = twirlTurns(seconds, { turns: 2 });                   // a clock for it: so many turns, a third of a second each, then caught
//
// turns: any number. Whole numbers are the grip (pen caught, at rest); the fraction is where in the turn the pen is. It may run on (2.37 = the third turn under way) or back.
// w: 0..1, the change of grip between writing and twirling: the pen slides through the fingers from 30 mm above the nib to its middle and swings across the thumb while the
//   fingers go from one hold to the other, giving way in between (LOOSE, LOOSE2 below; measured on the mesh by lab/v11/pen/tools/check_twirl.mjs).
// Units: metres and degrees, as pose.js. The right hand only (the tables are measured on it); twirlPen(.., 'L') and mirrored tables would do the left.
import * as THREE from 'three';
import { HAND } from '/assets/characters/pose.js';
import { TWIRL_KEYS as K } from './twirlkeys.js';

const FING = ['Index', 'Middle', 'Ring', 'Pinky'], ALL = ['Thumb', ...FING], V = a => new THREE.Vector3(a[0], a[1], a[2]), Y = new THREE.Vector3(0, 1, 0);
const A = { C: V(K.axle.C), u: V(K.axle.u), n0: V(K.axle.n0), t0: V(K.axle.t0), sup: K.axle.sup, c0: K.axle.c0, flip: K.axle.flip, rad: K.axle.penRadius + K.axle.gap };
const W = { grip: V(K.write.grip), dir: V(K.write.dir), c: K.write.c, quat: new THREE.Quaternion().setFromUnitVectors(Y, V(K.write.dir)) };
const clamp01 = x => Math.min(1, Math.max(0, x)), lerp = (a, b, u) => a + (b - a) * u;
/** How the fingers give way while the pen changes grip, so that it can slide and swing without sinking into one: degrees added to each finger's table, LOOSE x sin(pi w)
 *  and LOOSE2 x sin(2 pi w). Fitted on the film's rig by lab/v11/pen/tools/fit_regrip.mjs (the first builder's hand-set bump left the pen 4.3 mm inside the middle finger
 *  at w = 0.8); measured by tools/check_twirl.mjs: over the whole change the pen is nowhere deeper in the hand than in the film's own writing grip (0.33 mm, at w = 0). */
const LOOSE = { Thumb: [-1.8, 5.9, -0.1, -0.4, 0], Index: [-2.2, -1.2, 0.5, 0.5], Middle: [-3.6, 9.4, 6.5, 0.2], Ring: [0, 0, 0, 0], Pinky: [0, 0, 0, 0] };
const LOOSE2 = { Thumb: [-3, 1.3, 0, -1.6, -0.4], Index: [-1.3, -2.5, -0.5, 1.2], Middle: [9.4, -5, -6.1, -0.1], Ring: [0, 0, 0, 0], Pinky: [0, 0, 0, 0] };

// axis, centre: the thumb's last phalanx (the axle) and the point of it the pen goes round, in the right hand bone's frame
export const TWIRL = { grip: K.grip, period: 1 / 3, penAt: K.axle.c0, axis: K.axle.u, centre: K.axle.C, check: K.check, loose: [LOOSE, LOOSE2] };

/** The finger table (pose.js HAND form) `turns` into the twirl; w blends it from `from` (the writing grip by default). */
export function twirlFingers(turns = 0, w = 1, from = HAND.pen) {
  const f = turns - Math.floor(turns), x = f * K.n, i = Math.min(K.n - 1, Math.floor(x)), u = x - i, t = { Thumb: K.grip.Thumb.slice() };
  for (const n of FING) { const a = K.grid[n][i], b = K.grid[n][i + 1]; t[n] = a.map((v, j) => v + (b[j] - v) * u); }
  w = clamp01(w); if (w >= 1) return t; const o = {}, bump = Math.sin(Math.PI * w), bump2 = Math.sin(2 * Math.PI * w);
  for (const n of ALL) o[n] = from[n].map((v, j) => v + (t[n][j] - v) * w + LOOSE[n][j] * bump + LOOSE2[n][j] * bump2);
  return o;
}
const _n = new THREE.Vector3(), _t = new THREE.Vector3(), _m = new THREE.Matrix4(), _z = new THREE.Vector3(), _q = new THREE.Quaternion(), _qi = new THREE.Quaternion();
/** The pen in the hand bone's own frame, `turns` into the twirl: { tip: Vector3 (the nib, metres), quat: Quaternion (+Y nib -> cap, +X the clip), dir: Vector3 }.
 *  w blends it from where the film's writing grip holds it. side 'L' mirrors the result for a left hand. handQuat (optional): the hand bone's orientation in the android's
 *  own space: with it the writing end of the blend has exactly the roll about its barrel that pose.js penMatrixWorld gives the pen, so nothing turns over as w leaves 0. */
export function twirlPen(turns = 0, w = 1, side = 'R', out = {}, handQuat = null) {
  const th = 2 * Math.PI * (turns - Math.floor(turns)), N = A.sup.length, x = th / (2 * Math.PI) * N, i = Math.floor(x) % N, fr = x - Math.floor(x), R = A.sup[i] * (1 - fr) + A.sup[(i + 1) % N] * fr + A.rad;
  _n.copy(A.n0).multiplyScalar(Math.cos(th)).addScaledVector(A.t0, Math.sin(th)); _t.copy(A.t0).multiplyScalar(Math.cos(th)).addScaledVector(A.n0, -Math.sin(th)).multiplyScalar(A.flip);
  const X = (out.at || (out.at = new THREE.Vector3())).copy(A.C).addScaledVector(_n, R), q = out.quat || (out.quat = new THREE.Quaternion()), dir = out.dir || (out.dir = new THREE.Vector3()), tip = out.tip || (out.tip = new THREE.Vector3());
  // the clip looks along the thumb, away from the palm: no finger comes to that side of the pen
  q.setFromRotationMatrix(_m.makeBasis(A.u, _t, _z.crossVectors(A.u, _t)));
  let c = A.c0; w = clamp01(w);
  if (w < 1) { if (handQuat) { _z.copy(W.dir).applyQuaternion(handQuat); _q.setFromUnitVectors(Y, _z).premultiply(_qi.copy(handQuat).invert()); } else _q.copy(W.quat);
    X.lerpVectors(W.grip, X, w); q.copy(_q.slerp(q, w)); c = lerp(W.c, A.c0, w); }
  dir.set(0, 1, 0).applyQuaternion(q); tip.copy(X).addScaledVector(dir, -c);
  if (side === 'L') { tip.x = -tip.x; dir.x = -dir.x; X.x = -X.x; q.set(q.x, -q.y, -q.z, q.w); }
  out.grip = c; return out;
}
/** A clock for the twirl: turns as a function of the seconds since it began. Each turn takes `period` (a third of a second, as a practised hand does it): a tenth of a
 *  second in which the index finger lets go and the middle finger gets the pen moving, then round at an even 1400 degrees a second, and a dead stop against the index
 *  finger; `dwell` seconds of grip between turns; after the last catch the pen runs a hair past and comes back (`give` turns, dying away in a few hundredths of a second).
 *  Returns turns (0 before, `turns` after). Its duration: twirlTurns.duration({ turns, period, dwell }). */
export function twirlTurns(sec, { turns = 2, period = TWIRL.period, dwell = 0.07, give = 0.006 } = {}) {
  if (sec <= 0) return 0; const step = period + dwell, k = Math.min(turns - 1, Math.floor(sec / step)), u = (sec - k * step) / period;
  if (u >= 1) { const last = k === turns - 1, s = sec - k * step - period; return k + 1 + (last ? give * Math.exp(-s / 0.035) * Math.sin(Math.PI * Math.min(1, s / 0.11)) : 0); }
  return k + oneTurn(u);
}
twirlTurns.duration = ({ turns = 2, period = TWIRL.period, dwell = 0.07 } = {}) => turns * period + (turns - 1) * dwell;
/** One turn, 0..1 over 0..1: a cubic start (the first three tenths), an even speed, and a stop in the last twentieth. */
function oneTurn(u) { const a = 0.3, b = 0.95, fb = 0.988, k = fb / (a * a * a + 3 * a * a * (b - a)); if (u < a) return k * u * u * u; if (u < b) return k * (a * a * a + 3 * a * a * (u - a)); const s = (u - b) / (1 - b), v = 3 * k * a * a * (1 - b); return fb + (1 - fb) * (1 - Math.pow(1 - s, v / (1 - fb))); }
