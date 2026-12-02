// end5/pin.js (v11 owner10 endpin, 1 Dec 2026): THE PIN. Replaces hold.js's acting from H1 (scene frame 330) on: no blow, no three in a row.
//   The owner: "they stop her, and they push her on the ground, and then she tries to get up again ... but they don't let her get up. He tells her, Don't struggle,
//   and then he falls. Only as he falls, they no longer care". OWNS: HER from H1 to H2 (deck clock PLAN.H2.d = 1.06: scene frame 744, the first frame of `free`),
//   the two units from H1 to the end (after the release they stand and look at the edge). globalThis.__ENDPIN_OFF = 1: hold.js's old acting.
// "deck frames" f = 24 x the deck's time (until `step` they are the scene's own frames; in `step` scene frame n is deck frame n - 20.1; after it f = 24 x (STEP + d)).
//   380-394   THE TAKE-DOWN (set-up `strike`, a wide from up the gangway): ovR drops to her legs and takes them from under her, ovL drives her left shoulder down and
//             forward: her palms, then her chest on the deck (391.5). ovL crouches at her left shoulder, one hand between her shoulder blades, one on her left upper
//             arm; ovR crouches at her right leg, a hand on the thigh and one on the calf.
//   414-426   SHE TRIES TO GET UP (set-up `lift`, low on the deck beside her): palms under her, the back arches, her hips come off the deck, her free (left) foot scrabbles (no knee comes under her: see the README).
//   427-431   PRESSED FLAT, harder (ovL's weight comes down on its hand). 434-445 her head comes up, her right hand goes out along the deck towards him.
//   477-488   (set-up `held`, her face, low) once more, smaller; pressed. Her hand at its full stretch.
//   636-661   (set-up `eyeA`, her face) his words are on his visor: she goes still.
//   d 0       the plate tips. d 0.12 her head comes up. d 0.2 the two look at the edge. d 0.62-0.84 their hands come off. d 0.70-1.06 they straighten up. She has not moved.
// Places: deck metres (the lip is z 0, he is at z 0.085, she heads for -z, yaw PI, her left is -x: the side of ovL).
import * as THREE from 'three';
import { HAND, mixHand } from '/assets/characters/pose.js';
import { STEP } from '../endplan.js';
import { EYE, OVEYE } from '../endkit.js';

const PI = Math.PI, DEG = PI / 180, V = () => new THREE.Vector3(), YA = new THREE.Vector3(0, 1, 0), FPS = 24;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const Dd = d => (STEP + d) * FPS;
/** A monotone curve through keys [[deck frame, value], ...] (Fritsch-Carlson; as hold.js's). */
function curve(keys) { const n = keys.length, X = keys.map(k => k[0]), Yv = keys.map(k => k[1]), h = [], dl = [], m = new Array(n).fill(0);
  if (n === 1) return () => Yv[0];
  for (let i = 0; i < n - 1; i++) { h.push(X[i + 1] - X[i]); if (h[i] <= 0) throw new Error('pin.js curve: keys out of order at ' + X[i + 1]); dl.push((Yv[i + 1] - Yv[i]) / h[i]); }
  for (let i = 1; i < n - 1; i++) if (dl[i - 1] * dl[i] > 0) { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / dl[i - 1] + w2 / dl[i]); }
  return x => { if (x <= X[0]) return Yv[0]; if (x >= X[n - 1]) return Yv[n - 1]; let i = 0; while (x > X[i + 1]) i++; const t = (x - X[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * Yv[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * Yv[i + 1] + (t3 - t2) * h[i] * m[i + 1]; }; }
/** Keys [[f, { name: number | [x, y, z], ... }], ...] -> { name: f => number | [x, y, z] } (a name left out of a key is not keyed there). */
function channels(K) { const names = new Set(); for (const [, o] of K) for (const k in o) names.add(k); const C = {};
  for (const nm of names) { const rows = K.filter(k => k[1][nm] !== undefined); if (Array.isArray(rows[0][1][nm])) { const cs = [0, 1, 2].map(i => curve(rows.map(r => [r[0], r[1][nm][i]]))); C[nm] = f => cs.map(c => c(f)); } else C[nm] = curve(rows.map(r => [r[0], r[1][nm]])); }
  return C; }
const KNEEL_AL = globalThis.__PIN_KAL || [-0.12, 0.36, 2.90];
const OFFD = 0.32;      // v11 endfix: seconds a unit's hands take to come off her (was 0.2)
const T = { tip: Dd(0), up: Dd(0.12), look: Dd(0.2), offL: Dd(0.30), offR: Dd(0.36), riseL: Dd(0.40), riseR: Dd(0.46), rel: Dd(1.06) };      // v11 endfix (fault 4: 'the units stand up in three frames'): hands off from d 0.30 / 0.36 (were 0.62 / 0.66), the rise from 0.40 / 0.46 (were 0.70 / 0.74): 15 frames, keyed below

// ---- HER ---------------------------------------------------------------------------------------------------------------------------------------------------------
// hx, hz, hy: the pelvis (m); hp: the pelvis pitched forward (deg; 88 = flat on her front); sp: the spine's own bend (deg; minus = the back arches);
// pw: 0 standing .. 1 prone (knees and elbows, feet and palms); aL, aR: ankles; wL, wR: wrists; lk: how far her head is up (0 = on the deck's line .. 1 = at him)
const HER = channels([
  // (round 2) 330-344 is the last frame of `catch` as run.js leaves it in the film (scene 317): the film cuts from 317 to 346
  [330, { hx: 0, hz: 2.85, hy: 0.864, hp: 8, sp: 14, tw: 0, pw: 0, kl: 0, aL: [-0.11, 0.083, 2.50], aR: [0.12, 0.083, 3.05], wL: [-0.217, 1.046, 2.747], wR: [0.195, 1.044, 2.669], lk: 1 }],
  [344, { hx: 0, hz: 2.85, hy: 0.864, hp: 8, sp: 14, tw: 0, pw: 0, kl: 0, aL: [-0.11, 0.083, 2.50], aR: [0.12, 0.083, 3.05], wL: [-0.217, 1.046, 2.747], wR: [0.195, 1.044, 2.669] }],
  [349.5, { hz: 2.80, hy: 0.85, hp: 14, sp: 12, tw: 30, wR: [0.10, 1.20, 2.30], wL: [-0.26, 0.98, 2.80], aR: [0.12, 0.083, 3.05] }],      // she twists: the right arm tears forward out of ovR's hands, at HIM
  [353.5, { hz: 2.72, hy: 0.85, hp: 18, tw: 22, wR: [0.16, 1.22, 2.12], aR: [0.12, 0.17, 2.80] }],
  [357.5, { hz: 2.56, hy: 0.82, hp: 24, sp: 18, tw: 8, aR: [0.13, 0.083, 2.25], wR: [0.2, 1.12, 1.95], wL: [-0.30, 0.90, 2.62], aL: [-0.11, 0.083, 2.50] }],      // a driving step, ovL dragged
  [361.5, { hz: 2.48, hy: 0.72, hp: 32, sp: 22, tw: 0, pw: 0.1, kl: 0.3, aL: [-0.11, 0.15, 2.66], wR: [0.2, 0.98, 1.82], wL: [-0.30, 0.62, 2.36] }],      // ovR has her rear leg: it goes from under her
  [366.5, { hz: 2.43, hy: 0.42, hp: 54, sp: 32, pw: 0.3, kl: 1, aL: KNEEL_AL, wR: [0.2, 0.62, 1.60], wL: [-0.22, 0.05, 1.98] }],      // one knee and one hand
  // v11 endfix (fault 3: the one-frame jump at the cut 371 > 382): she does not rest on the knee: from the instant it lands ovL drives her on down (hips and chest lower, the reaching arm sags) and the close shot ENDS on that; 372-381 (not shown) hold it, so the wide begins with the rest of the same fall. It was [373, { hz: 2.39, hy: 0.43, hp: 52, sp: 30, wR: [0.2, 0.70, 1.52] }], [380, { hz: 2.37, hy: 0.42, hp: 54, sp: 32, tw: 0, pw: 0.35, ... wR: [0.2, 0.62, 1.55] ... }]
  [371.5, { hz: 2.39, hy: 0.355, hp: 66, sp: 26, pw: 0.42, wR: [0.22, 0.36, 1.60] }],      // v11 endfix
  [380, { hz: 2.37, hy: 0.35, hp: 67, sp: 26, tw: 0, pw: 0.42, aL: KNEEL_AL, aR: [0.13, 0.083, 2.25], wR: [0.22, 0.34, 1.60], wL: [-0.22, 0.05, 1.98], lk: 1 }],      // v11 endfix
  [383, { aR: [0.13, 0.10, 2.30] }], [384.5, { aR: [0.12, 0.40, 2.50], aL: [-0.12, 0.36, 3.0] }], [386, { hz: 2.36, hy: 0.30, hp: 72, sp: 14, pw: 0.75, aL: [-0.12, 0.34, 3.10], aR: [0.12, 0.42, 2.95], wR: [0.25, 0.22, 1.72], wL: [-0.27, 0.05, 1.90] }], [389, { aR: [0.12, 0.30, 3.17], aL: [-0.12, 0.24, 3.19] }],      // driven flat
  [391.5, { hz: 2.34, hy: 0.155, hp: 86, sp: 2, pw: 1, aL: [-0.12, 0.135, 3.232], aR: [0.12, 0.145, 3.235], wL: [-0.28, 0.05, 1.89], wR: [0.26, 0.05, 1.74], lk: 0.1 }],
  [394, { hz: 2.30, hy: 0.125, hp: 88, sp: 0, aL: [-0.12, 0.12, 3.195], aR: [0.12, 0.12, 3.195], wL: [-0.28, 0.045, 1.88], wR: [0.26, 0.045, 1.72] }],
  [397, { hy: 0.135, sp: -3 }], [401, { hy: 0.125, sp: 0, lk: 0.2 }], [408, { lk: 0.8 }],
  [410, { hx: 0, hz: 2.30, hy: 0.125, hp: 88, sp: 0, pw: 1, aL: [-0.12, 0.12, 3.195], aR: [0.12, 0.12, 3.195], wL: [-0.28, 0.045, 1.88], wR: [0.26, 0.045, 1.72], lk: 0.9 }],
  [415, { wR: [0.25, 0.045, 1.84], wL: [-0.27, 0.045, 1.87], hy: 0.125, hp: 88, sp: -2, aL: [-0.12, 0.12, 3.195] }],
  // (round 2) A KNEE COMES UNDER HER: the hips go up first (a thigh is 0.42 m: the knee can only pass under a hip that is higher than that), then the left knee is drawn through and takes her weight
  [419, { hy: 0.22, hp: 80, sp: -10, aL: [-0.13, 0.12, 3.17] }],
  [422, { hy: 0.38, hp: 86, sp: -10, aL: [-0.13, 0.13, 3.12] }],
  [424.5, { hy: 0.49, hp: 88, sp: -8, aL: [-0.14, 0.18, 2.75] }],
  [427, { hy: 0.48, hp: 88, sp: -9, aL: [-0.14, 0.11, 2.50], lk: 1 }],
  [429, { hy: 0.39, hp: 88, sp: -12, aL: [-0.14, 0.10, 2.47], wR: [0.25, 0.045, 1.84], wL: [-0.27, 0.045, 1.87] }],
  [431, { hy: 0.34, hp: 93, sp: -4, aL: [-0.14, 0.10, 2.455] }],      // PRESSED DOWN: the knee is caught under her
  [433, { hy: 0.26, hp: 98, sp: 2, aL: [-0.14, 0.10, 2.41], wR: [0.31, 0.045, 1.76], wL: [-0.36, 0.045, 1.84], lk: 0.25 }],
  [437, { hy: 0.26, hp: 98, sp: 0, wR: [0.31, 0.045, 1.74], wL: [-0.36, 0.045, 1.83], lk: 0.5 }],
  [445, { hy: 0.26, hp: 98, sp: -3, aL: [-0.14, 0.10, 2.41], wR: [0.22, 0.04, 1.44], lk: 1 }],
  // (not seen, under his face: 446-473) the leg goes out from under her and she lies flat
  [452, { hy: 0.34, hp: 84, aL: [-0.14, 0.10, 2.455] }], [456, { hy: 0.49, hp: 88, aL: [-0.14, 0.18, 2.75] }], [460, { hy: 0.38, hp: 86, aL: [-0.13, 0.13, 3.12] }], [466, { hy: 0.125, hp: 88, sp: -4, aL: [-0.12, 0.12, 3.195] }],
  [474, { hy: 0.125, hp: 88, sp: -4, wR: [0.22, 0.04, 1.42], wL: [-0.36, 0.045, 1.83], aL: [-0.12, 0.12, 3.195] }],
  [477, { hy: 0.125, hp: 88, sp: -4 }], [483, { hy: 0.15, hp: 85, sp: -13, wL: [-0.33, 0.045, 1.85] }], [487, { hy: 0.123, hp: 88.4, sp: 0, wL: [-0.37, 0.045, 1.82], lk: 0.55 }],
  [494, { hy: 0.125, hp: 88, sp: -3, wR: [0.21, 0.04, 1.37], lk: 1 }],
  [636, { hy: 0.125, hp: 88, sp: -3, wR: [0.21, 0.04, 1.37], lk: 1 }], [646, { sp: -3, lk: 1 }], [656, { sp: -0.5, lk: 0.72 }],
  [T.tip, { sp: -0.5, lk: 0.72, wR: [0.21, 0.04, 1.37] }], [T.up + 4, { sp: -7, lk: 1, wR: [0.2, 0.04, 1.345] }], [T.rel, { sp: -6, lk: 1 }],
]);
// ---- THE TWO: the pelvis [x, z], heading, how far it is let down (m), the trunk's lean (deg, its own forward), and the feet -------------------------------------------
const OVL = channels([
  [330, { x: -0.63, z: 2.944, yaw: PI - 0.52, drop: 0.02, lean: 5, tw: 0 }], [345, { x: -0.63, z: 2.944, yaw: PI - 0.52, drop: 0.02, lean: 5 }],
  [350, { x: -0.61, z: 2.89, drop: 0.04, lean: 2 }], [358, { x: -0.59, z: 2.62, yaw: 2.55, drop: 0.06, lean: 8 }], [363, { x: -0.57, z: 2.52, yaw: 2.4, drop: 0.14, lean: 26 }],
  [367, { x: -0.56, z: 2.46, yaw: 2.3, drop: 0.26, lean: 38 }], [371.5, { x: -0.555, z: 2.43, yaw: 2.26, drop: 0.35, lean: 47 }], [380, { x: -0.55, z: 2.42, yaw: 2.25, drop: 0.36, lean: 48 }],      // v11 endfix (fault 3): its weight comes down on her as the knee lands (was [368, drop 0.26, lean 38], [380, drop 0.28, lean 40])
 
  [386, { x: -0.55, z: 2.30, yaw: 2.1, drop: 0.42, lean: 52 }], [392, { x: -0.55, z: 2.12, yaw: 1.92, drop: 0.52, lean: 58 }],
  [396, { x: -0.55, z: 2.06, yaw: 1.9, drop: 0.57, lean: 61 }], [416, { drop: 0.57, lean: 61 }], [423, { drop: 0.50, lean: 54 }], [428, { drop: 0.47, lean: 50 }], [432.5, { drop: 0.60, lean: 68 }], [438, { drop: 0.56, lean: 63 }],
  [466, { drop: 0.57, lean: 62 }], [477, { drop: 0.57, lean: 62 }], [483, { drop: 0.545, lean: 59 }], [487, { drop: 0.585, lean: 65 }], [493, { drop: 0.57, lean: 62 }],
  [T.riseL, { x: -0.55, z: 2.06, yaw: 1.9, drop: 0.57, lean: 62, tw: 0 }], [Dd(0.52), { drop: 0.51, lean: 60 }], [Dd(0.65), { drop: 0.40, lean: 54 }], [Dd(0.78), { drop: 0.27, lean: 42, yaw: 1.96 }], [Dd(0.90), { drop: 0.14, lean: 25, tw: 3 }], [Dd(0.99), { drop: 0.05, lean: 9 }] /* v11 endfix (fault 4): the rise has weight: the hips first, the trunk after them, the turn to the pit last */, [T.rel - 1, { x: -0.55, z: 2.00, yaw: 2.5, drop: 0.02, lean: 3, tw: 14 }], [T.rel, { x: -0.55, z: 2.00, yaw: 2.5, drop: 0.02, lean: 3, tw: 14 }]]);
const OVR = channels([
  [330, { x: 0.643, z: 2.903, yaw: PI + 0.52, drop: 0.02, lean: 5, tw: 0 }], [345, { x: 0.643, z: 2.903, yaw: PI + 0.52, drop: 0.02, lean: 5 }],
  [350, { x: 0.60, z: 2.80, drop: 0.05, lean: 16 }], [354, { x: 0.60, z: 2.80, yaw: 3.75, drop: 0.06, lean: 14 }],      // pulled after the arm that tears out of its hands
  [358.5, { x: 0.54, z: 2.88, yaw: 4.0, drop: 0.36, lean: 46 }], [363, { x: 0.50, z: 2.95, yaw: 4.4, drop: 0.56, lean: 62 }], [392, { x: 0.50, z: 2.95, yaw: 4.4, drop: 0.60, lean: 64 }],
  [418, { drop: 0.60, lean: 64 }], [425, { drop: 0.52, lean: 56 }], [433, { drop: 0.61, lean: 66 }], [438, { drop: 0.60, lean: 64 }],
  [T.riseR, { x: 0.50, z: 2.95, yaw: 4.4, drop: 0.60, lean: 64, tw: 0 }], [Dd(0.58), { drop: 0.54, lean: 62 }], [Dd(0.70), { drop: 0.44, lean: 56 }], [Dd(0.82), { drop: 0.30, lean: 44, yaw: 4.33 }], [Dd(0.93), { drop: 0.16, lean: 27, tw: -3 }], [Dd(1.01), { drop: 0.06, lean: 10 }] /* v11 endfix (fault 4) */, [T.rel - 0.5, { x: 0.55, z: 2.95, yaw: 3.8, drop: 0.02, lean: 3, tw: -12 }], [T.rel, { x: 0.55, z: 2.95, yaw: 3.8, drop: 0.02, lean: 3, tw: -12 }]]);
const feet = (init, steps) => { const a = [{ ...init, t0: -1e9, t1: 1e9 }]; for (const [fu, fd, to] of steps) { const last = a[a.length - 1]; last.t1 = fu / FPS; a.push({ x: last.x, z: last.z, yaw: last.yaw, ...to, t0: fd / FPS, t1: 1e9 }); } return a; };
const OVL_FEET = { L: feet({ x: -0.772, z: 2.749, yaw: PI - 0.6 }, [[352, 356, { x: -0.72, z: 2.36, yaw: 2.5, lift: 0.04 }], [384.5, 388, { x: -0.68, z: 1.78, yaw: 2.2, lift: 0.05 }]]),
  R: feet({ x: -0.562, z: 3.193, yaw: PI - 0.6 }, [[356.5, 360.5, { x: -0.66, z: 2.86, yaw: 2.2, lift: 0.04 }], [388.5, 392.5, { x: -0.68, z: 2.34, yaw: 1.75, lift: 0.04 }]]) };
const OVR_FEET = { R: feet({ x: 0.69, z: 2.80, yaw: PI + 0.6 }, [[354.5, 358, { x: 0.62, z: 2.68, yaw: 4.1, lift: 0.05 }]]),
  L: feet({ x: 0.57, z: 2.982, yaw: PI + 0.6 }, [[358.5, 362, { x: 0.64, z: 3.24, yaw: 4.6, lift: 0.04 }]]) };
const FLAT = mixHand(HAND.relaxed, HAND.flat, 0.8), EASY = mixHand(HAND.relaxed, HAND.flat, 0.25), PRESS = mixHand(HAND.relaxed, HAND.flat, 0.6), CLAW = mixHand(HAND.flat, HAND.fist, 0.3);
const mixH = (a, b, u) => (u <= 0 ? a : u >= 1 ? b : mixHand(a, b, u));

export function bind(ctx) {
  const { actors, O, PLAN, kit } = ctx, { her, ovL, ovR, hero } = actors, hr = her.rig, lr = ovL.rig, rr = ovR.rig, sS = hr.root.scale.x, sG = lr.root.scale.x, H1T = PLAN.H1.t, H2D = PLAN.H2.d;
  const Wv = p => V().set(p[0] + O[0], p[1] + O[1], p[2] + O[2]), deck = v => [v.x - O[0], v.y - O[1], v.z - O[2]];
  const lFeet = kit.makePlants(OVL_FEET, { s: sG }), rFeet = kit.makePlants(OVR_FEET, { s: sG });
  hr.reset(); const flatQ = { Left: hr.cq(hr.bones.LeftFoot).clone(), Right: hr.cq(hr.bones.RightFoot).clone() };
  /** A unit's body (as hold.js's): B { p: [x, z], yaw, drop, lean, tw, fl, fr } */
  const body = (rig, B) => { const s = rig.root.scale.x, b = rig.bones, r0 = rig.rest.get(b.Hips).p; rig.reset();
    rig.root.position.set(B.p[0] + O[0], O[1], B.p[1] + O[2]); rig.root.quaternion.setFromAxisAngle(YA, B.yaw); rig.root.updateMatrixWorld(true);
    b.Hips.position.set(r0.x, r0.y - (B.drop || 0) / (s * rig.unit), r0.z); rig.nudge('Hips', { pitch: 0.4 * B.lean });
    const sp = 0.6 * B.lean / 3, ty = (B.tw || 0) / 3; for (const n of ['Spine', 'Spine1', 'Spine2']) rig.nudge(n, { pitch: sp, yaw: ty });
    rig.root.updateMatrixWorld(true); kit.placeLegs(rig, s, O, B.fl, B.fr, B.yaw, {}); return rig; };
  /** An arm that hangs (as hold.js's `arm`): -> the wrist (world) */
  const hang = (rig, side, a) => { const sg = side === 'L' ? 1 : -1, S = side === 'L' ? 'Left' : 'Right', Fm = kit.chestFrame(rig), cf = Math.cos(a.fwd * DEG), sf = Math.sin(a.fwd * DEG), co = Math.cos(a.out * DEG), so = Math.sin(a.out * DEG);
    const down = Fm.up.clone().negate().lerp(V().set(0, -1, 0), 0.7).normalize(), fw = Fm.fwd.clone().addScaledVector(down, -Fm.fwd.dot(down)).normalize(), sd = V().crossVectors(fw, down);
    const u = V().addScaledVector(sd, sg * so).addScaledVector(down, cf * co).addScaledVector(fw, sf * co).normalize(), g = V().addScaledVector(down, -0.2).addScaledVector(fw, 1); g.addScaledVector(u, -g.dot(u)).normalize();
    const bd = a.bend * DEG, fd = V().addScaledVector(u, Math.cos(bd)).addScaledVector(g, Math.sin(bd)), sh = rig.worldPos(S + 'Arm', V()), sc = rig.root.scale.x * rig.unit, la = rig.bones[S + 'ForeArm'].position.length() * sc, lb = rig.bones[S + 'Hand'].position.length() * sc;
    return sh.clone().addScaledVector(u, la).addScaledVector(fd, lb); };
  const lookAt = (rig, p, o = {}) => rig.lookAt(rig.worldToChar(Wv(p)), { weight: 1, neckShare: 0.42, limitYaw: 78, limitUp: 42, limitDown: 60, ...o });
  const heroHead = () => { const h = hero.rig.worldPos('Head', V()); return [h.x - O[0], h.y - O[1] + 0.06, h.z - O[2]]; };
  const on = (bone, next, u, off) => { const a = hr.worldPos(bone, V()), b = hr.worldPos(next, V()); return a.lerp(b, u).add(V().set(off[0], off[1], off[2])); };
  const mixV = (a, b, u) => a.clone().lerp(b, u);
  /** a hand flat on something: the palm down, the fingers along `dir` (world), by weight w */
  const flatHand = (rig, side, dir, w) => { if (w <= 0.001) return; const S = side === 'L' ? 'Left' : 'Right', h = rig.bones[S + 'Hand'], q0 = h.quaternion.clone(); kit.aimHand(rig, side, dir.clone().normalize(), V().set(0, 1, 0)); if (w < 0.999) { const q1 = h.quaternion.clone(); h.quaternion.copy(q0).slerp(q1, w); } rig.root.updateMatrixWorld(true); };
  const diag = {};

  const poseHer = (t, f, him) => { const pw = sm(HER.pw(f)), b = hr.bones, qv = 0.5 * Math.sin(t * 9.3) * Math.sin(t * 5.1) * (sm((f - 412) / 4) * (1 - sm((f - 433) / 2)) + sm((f - 346) / 3) * (1 - sm((f - 390) / 2))) + 0.25 * Math.sin(t * 2.3);      // (the quiver of a body that pushes against what holds it; and breath)
    hr.reset(); hr.root.visible = true; hr.root.position.set(HER.hx(f) + O[0], O[1], HER.hz(f) + O[2]); hr.root.quaternion.setFromAxisAngle(YA, PI); hr.root.updateMatrixWorld(true);
    b.Hips.position.set(0, HER.hy(f) / (sS * hr.unit), 0); hr.nudge('Hips', { pitch: HER.hp(f) }); const sp = (HER.sp(f) + qv) / 3, tw = HER.tw(f) / 3; for (const n of ['Spine', 'Spine1', 'Spine2']) hr.nudge(n, { pitch: sp, yaw: tw }); hr.root.updateMatrixWorld(true);
    // legs: ankles where the keys say; the knee points forward when she stands, at the deck when she lies
    const pole = V().set(0, lerp(0.1, -1, pw), lerp(-1, -0.55, pw)).normalize();
    for (const [side, S, a] of [['L', 'Left', HER.aL(f)], ['R', 'Right', HER.aR(f)]]) { hr.ikLeg(side, Wv(a), pole); const fb = b[S + 'Foot'], qn = fb.quaternion.clone(); hr.setCQ(fb, flatQ[S]); fb.quaternion.slerp(qn, side === 'L' ? Math.max(pw, clamp(HER.kl(f))) : pw); }
    hr.root.updateMatrixWorld(true);
    // her head: at him (as far as a neck goes when she lies on her front)
    const lk = HER.lk(f), hd = hr.worldPos('Head', V()), low = [0.05, 0.02, deck(hd)[2] - 1.2], at = [lerp(low[0], him[0], lk), lerp(low[1], Math.min(him[1], 1.7), lk), lerp(low[2], him[2], lk)];
    lookAt(hr, at, { limitUp: 42, limitDown: 50, neckShare: 0.5 });
    { const w = Math.max(sm((pw - 0.3) / 0.5), sm((HER.hp(f) + HER.sp(f) - 45) / 30)) /* round 2: on one knee, her trunk down, the neck goes back too: her face stays up, at him */; if (w > 0) { const qn = b.Neck.quaternion.clone(), qh = b.Head.quaternion.clone(); b.Neck.quaternion.copy(hr.rest.get(b.Neck).q); b.Head.quaternion.copy(hr.rest.get(b.Head).q); hr.nudge('Neck', { pitch: -(8 + 22 * lk) }); hr.nudge('Head', { pitch: -(6 + 32 * lk), yaw: 3 * Math.sin(t * 0.9) });      // (on her front a neck can only go BACK: the helmet comes up off the deck, towards him)
        const qn1 = b.Neck.quaternion.clone(), qh1 = b.Head.quaternion.clone(); b.Neck.quaternion.copy(qn).slerp(qn1, w); b.Head.quaternion.copy(qh).slerp(qh1, w); hr.root.updateMatrixWorld(true); } }
    // arms: wrists where the keys say; elbows out and up when she lies
    const Fm = kit.chestFrame(hr);
    for (const [side, sg, w] of [['L', 1, HER.wL(f)], ['R', -1, HER.wR(f)]]) { const p0 = V().addScaledVector(Fm.side, 0.6 * sg).addScaledVector(Fm.up, -0.6).addScaledVector(Fm.fwd, -0.5).normalize(), p1 = V().set(-0.75 * sg, 0.65, 0.1);
      kit.reachArm(hr, side, Wv(w), { pole: p0.lerp(p1, pw).normalize() }); flatHand(hr, side, V().set(-0.25 * sg, 0, -1), Math.max(sm((pw - 0.5) / 0.5), side === 'L' ? sm((f - 362) / 4) : 0)); }
    const reachW = sm((f - 436) / 10);
    hr.setHand('L', mixH(EASY, PRESS, pw)); hr.setHand('R', mixH(mixH(EASY, PRESS, pw), CLAW, 0.6 * reachW * (1 - 0.6 * sm((f - 646) / 10) * (1 - sm((f - T.up) / 3))))); hr.root.updateMatrixWorld(true);
    return { pw, at }; };

  const poseAll = (st, doHer) => { const t = st.td, f = t * FPS, d = t - STEP, tau = st.tau, him = heroHead(); let pw, herAt;
    if (doHer) { const r = poseHer(t, f, him); pw = r.pw; herAt = r.at; } else pw = 1;
    const herHead = (() => { const h = hr.worldPos('Head', V()); return [h.x - O[0], h.y - O[1] + 0.03, h.z - O[2]]; })(), edge = [0, 0.35, -0.1];
    const seen = sm((f - T.look) / 4), fall = d > 0 ? [0, lerp(0.9, -0.6, sm(d / 1.0)), -0.15] : edge;
    if (doHer) { const dread = sm((f - T.tip) / 3), still = sm((f - 646) / 10) * (1 - dread), eff = sm((f - 414) / 4) * (1 - sm((f - 432) / 3)) + 0.6 * sm((f - 477) / 3) * (1 - sm((f - 488) / 3));
      ctx.eyes(her, tau, herAt, { ...EYE(), open: 1.1 + 0.12 * dread - 0.08 * eff - 0.05 * still, brightness: 1.15 + 0.08 * dread, squint: 0.03 + 0.2 * eff, still: 0.4 + 0.4 * still, lid: [0.05 * eff, -0.22 + 0.25 * eff - 0.1 * still], extra: { eyeDistress: 0.7 + 0.3 * dread - 0.3 * still, eyeResolve: 0.3 * eff } }); }
    // ---- ovL: at her left shoulder ----
    { const offW = sm((f - T.offL) / (OFFD * FPS)) /* v11 endfix */, B = { p: [OVL.x(f), OVL.z(f)], yaw: OVL.yaw(f), drop: OVL.drop(f), lean: OVL.lean(f) + 0.4 * Math.sin(t * 1.3), tw: OVL.tw(f), fl: lFeet.at('L', t), fr: lFeet.at('R', t) }; body(lr, B);
      lookAt(lr, [lerp(herHead[0], fall[0], seen), lerp(herHead[1] - 0.05, fall[1], seen), lerp(herHead[2] + 0.1, fall[2], seen)]);
      const blade = mixV(on('LeftArm', 'LeftArm', 0, [0.02, 0.03, 0.09]), on('Spine2', 'Neck', 0.25, [0, 0.12 * sS, 0]), pw), armU = mixV(on('LeftArm', 'LeftForeArm', 0.5, [-0.065, 0, 0]), on('LeftArm', 'LeftForeArm', 0.45, [-0.02, 0.085, 0]), pw);
      const fR = hang(lr, 'R', { fwd: 4, out: 7, bend: 16 }), fL = hang(lr, 'L', { fwd: 2, out: 8, bend: 14 });
      kit.reachArm(lr, 'R', mixV(blade, fR, offW), {}); kit.reachArm(lr, 'L', mixV(armU, fL, offW), {});
      const fac = V().set(Math.sin(B.yaw), 0, Math.cos(B.yaw)); flatHand(lr, 'R', fac.clone().add(V().set(0, 0, -0.3)), pw * (1 - offW)); flatHand(lr, 'L', fac.clone().add(V().set(0, 0, -0.5)), pw * (1 - offW));
      lr.setHand('R', mixH(PRESS, EASY, offW)); lr.setHand('L', mixH(PRESS, EASY, offW)); lr.root.updateMatrixWorld(true);
      ctx.eyes(ovL, tau, seen > 0.5 ? fall : herHead, { ...OVEYE(), open: 0.82 + 0.2 * seen }); }
    // ---- ovR: at her legs ----
    { const offW = sm((f - T.offR) / (OFFD * FPS)) /* v11 endfix */, slip = sm((f - 346.5) / 4), lg = sm((f - 354) / 5), lg2 = sm((f - 383) / 6), B = { p: [OVR.x(f), OVR.z(f)], yaw: OVR.yaw(f), drop: OVR.drop(f), lean: OVR.lean(f) + 0.4 * Math.sin(t * 1.3 + 2), tw: OVR.tw(f), fl: rFeet.at('L', t), fr: rFeet.at('R', t) }; body(rr, B);
      const seenR = sm((f - T.look - 2) / 4), legs = [0.12, 0.2, 2.8];
      lookAt(rr, [lerp(lerp(herHead[0], legs[0], lg), fall[0], seenR), lerp(lerp(herHead[1], legs[1], lg), fall[1], seenR), lerp(lerp(herHead[2], legs[2], lg), fall[2], seenR)]);
      /* (round 2) its hands: on her right arm (they slip down it as she twists: she nearly has it free), then on her REAR (left) leg, which it takes from under her; then on her right leg as she is driven flat */
      const arm1 = mixV(on('RightArm', 'RightForeArm', 0.5, [0.065, 0, 0]), on('RightForeArm', 'RightHand', 0.55, [0.05, 0, 0.02]), slip), arm2 = mixV(on('RightArm', 'RightArm', 0, [-0.02, 0.03, 0.09]), on('RightArm', 'RightForeArm', 0.75, [0.06, 0, 0.03]), slip);
      const thigh = mixV(mixV(arm1, on('LeftLeg', 'LeftFoot', 0.25, [0.06, 0.06, 0.02]), lg), on('RightUpLeg', 'RightLeg', 0.62, [0.02, 0.11, 0]), lg2), calf = mixV(mixV(arm2, on('LeftLeg', 'LeftFoot', 0.7, [0.05, 0.07, 0.02]), lg), on('RightLeg', 'RightFoot', 0.45, [0.02, 0.09, 0]), lg2);
      const fR = hang(rr, 'R', { fwd: 2, out: 8, bend: 14 }), fL = hang(rr, 'L', { fwd: 4, out: 7, bend: 16 });
      kit.reachArm(rr, 'R', mixV(thigh, fR, offW), {}); kit.reachArm(rr, 'L', mixV(calf, fL, offW), {});
      const fac = V().set(Math.sin(B.yaw), 0, Math.cos(B.yaw)); flatHand(rr, 'R', fac, lg2 * pw * (1 - offW)); flatHand(rr, 'L', fac, lg2 * pw * (1 - offW));
      rr.setHand('R', mixH(PRESS, EASY, offW)); rr.setHand('L', mixH(PRESS, EASY, offW)); rr.root.updateMatrixWorld(true);
      ctx.eyes(ovR, tau, seenR > 0.5 ? fall : lg > 0.5 ? legs : herHead, { ...OVEYE(), open: 0.82 + 0.2 * seenR }); }
    return { f, d }; };

  const pose = st => { if (st.tau < H1T - 1e-9) return; const d = st.td - STEP;
    if (d < H2D - 1e-9) { diag.last = poseAll(st, true); return; }
    diag.last = poseAll(st, false); };      // (after H2 she is `reach`'s; the two read her bones as the builder before this one in the list left them: index.js poses `hold` before `reach`, so their free hands do not depend on her after the release: offW is 1)

  // ---- the lenses ---------------------------------------------------------------------------------------------------------------------------------------------------
  const lens = (name, tau, cam, H) => { const f = tau * FPS, LV = globalThis.__PIN_LENS || {};
    // (round 2) `seeA` + `twist` = THE STRUGGLE, ONE picture (no cut at 354): from before her right, three quarters, chest height sinking with her: her face, the arm that reaches for him at the lens' side
    if (name === 'seeA' || name === 'twist') { const u = sm((f - 356) / 14), L = LV.fight || [0.92, 1.12, 0.75, 0.0, 1.0, 2.55, 27]; return { pos: H.Wd([L[0], lerp(L[1], L[1] - 0.42, u), L[2]]), look: H.Wd([L[3], lerp(L[4], L[4] - 0.45, u), lerp(L[5], L[5] - 0.25, u)]), focal: L[6], fstop: 3.5, focusOn: H.Wd([0, lerp(1.2, 0.7, u), lerp(2.6, 2.2, u)]), sway: 0.006 }; }
    if (name === 'wink') { const e = H.S2('eyes', tau, 'wink', 0.3), u = clamp((f - 582) / 22); return { pos: H.Wd([0.06, e[1] - 0.01, e[2] + lerp(1.0, 0.94, u)]), look: H.Wd([e[0] * 0.8 - 0.01, e[1] + 0.012, e[2]]), focal: 85, fstop: 2.8, focusOn: H.Wd(e), sway: 0.0008 }; }      // (round 2: endscene's own lens for `wink`, looking 5.7 cm higher: his visor and its words stand lower in the frame)
    // `strike` = THE TAKE-DOWN: a wide from up the gangway, above head height: the two over her, and HE at the edge beyond them
    if (name === 'strike') { const u = sm((f - 382) / 27), L = LV.strike || [0.22, 2.35, 5.7, 0.0, 0.62, 1.7, 30]; return { pos: H.Wd([L[0], lerp(L[1], L[1] - 0.12, u), lerp(L[2], L[2] - 0.2, u)]), look: H.Wd([L[3], lerp(L[4] + 0.25, L[4], u), L[5]]), focal: L[6], fstop: 4, focusOn: H.Wd([0, 0.5, 2.4]), sway: 0.004 }; }
    // `lift` = SHE TRIES TO GET UP: low on the deck at her right, close: her helmet and her hand before the lens, ovL's arm on her back, HE beyond
    if (name === 'lift') { const u = sm((f - 410) / 36), L = LV.lift || [0.98, 0.22, 2.35, -0.45, 0.55, 1.0, 18] /* after the look: it stood so near that her shoulder filled the frame and HE was cut at the waist */; return { pos: H.Wd([L[0], L[1], lerp(L[2], L[2] - 0.05, u)]), look: H.Wd([L[3], L[4], L[5]]), focal: L[6], fstop: 4, focusOn: H.Wd([0, 0.25, 1.7]), sway: 0.003 }; }
    // `held` = HER FACE on the deck, from before her left, low: her hand stretched towards the lens' side
    if (name === 'held') { const u = sm((f - 474) / 22), L = LV.held || [-0.38, 0.13, 0.92, 0.03, 0.23, 1.62, 50]; return { pos: H.Wd([L[0], L[1], lerp(L[2], L[2] - 0.03, u)]), look: H.Wd([L[3], L[4], L[5]]), focal: L[6], fstop: 2.8, focusOn: H.Wd([0, 0.25, 1.62]), sway: 0.002 }; }
    // `no` = HIS FACE STILL (the lens of `wink` goes on without a cut): the two words stand in his visor
    if (name === 'no') { const e = H.S2('eyes', tau, 'no', 0.3), u = clamp((f - 604) / 32); return { pos: H.Wd([0.06, e[1] - 0.01, e[2] + lerp(0.94, 0.9, u)]), look: H.Wd([e[0] * 0.8 - 0.01, e[1] + 0.012, e[2]]), focal: 85, fstop: 2.8, focusOn: H.Wd(e), sway: 0.0008 }; }
    // `eyeA` = HER FACE again, from before her right, closer: she goes still
    if (name === 'eyeA') { const u = sm((f - 636) / 26), L = LV.eyeA || [0.40, 0.11, 0.80, 0.04, 0.21, 1.6, 62]; return { pos: H.Wd([L[0], L[1], lerp(L[2], L[2] + 0.03, u)]), look: H.Wd([L[3], L[4], L[5]]), focal: L[6], fstop: 2.8, focusOn: H.Wd([0, 0.25, 1.62]), sway: 0.0015 }; }
    // `step`: the insert over the lip (endscene.js: frames 670-685) stays; the wide after it is from higher, out over the drop: she flat on the deck, the two over her, HE on the plate
    if (name === 'step') { const k = Math.round((tau - ctx.c('step')) * FPS); if (k < 24) return null; const u = sm((k - 24) / 30), L = LV.step || [3.0, 2.45, -1.9, 0.0, 0.55, 1.35, 27]; return { pos: H.Wd([L[0], L[1], L[2]]), look: H.Wd([L[3], lerp(L[4], L[4] - 0.1, u), L[5]]), focal: L[6], fstop: 4, focusOn: H.Wd([0, 0.6, 1.2]), sway: 0.002 }; }
    return null; };

  const steps = F => { const out = []; for (const k of ['L', 'R']) for (const s of F[k].slice(1)) out.push({ t: s.t0, foot: k, x: s.x, z: s.z }); return out.sort((p, q) => p.t - q.t); };
  const footfalls = ff => { const before = list => (list || []).filter(x => x.t < H1T), t2 = STEP + H2D; return { her: [...before(ff.her), ...(ff.her || []).filter(x => x.t >= t2 - 0.01)], ovL: [...before(ff.ovL), ...steps(OVL_FEET)], ovR: [...before(ff.ovR), ...steps(OVR_FEET)] }; };
  return { pose, lens, contacts: [], flights: [], footfalls, diag, T, HER, OVL, OVR, PINNED: true, cues: { twist: 347, step: 357.5, knee: 366, palms: 391.0, chest: 391.5, up: [415, 429], pressed: 432.5, again: [477, 487], handsOff: [T.offL, T.offR + OFFD * FPS] /* v11 endfix */, stood: T.rel } };
}
