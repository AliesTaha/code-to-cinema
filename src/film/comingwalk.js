// comingwalk.js (v11 march): how the black units walk. The owner, of the walk that was here: "why ... are the evil bots moving like they shit their pants?"
//   That walk was built from footprints 20 cm apart with a short step, a lowered pelvis and a seventh of the walk clip laid over it. This one BEGINS FROM THE RIG'S
//   MOTION-CAPTURED WALK CLIP AT FULL WEIGHT (rig.sampleClip('walk', phase): the clip the candidates walk in with), slowed, and takes out of it only what is wrong
//   for this character:
//     * the clip walks on bent knees (never straighter than 18 degrees) with its pelvis 2 to 6 cm under standing height: the pelvis is LIFTED to standing height at
//       mid-stance and the legs are solved again, so the stance leg is close to straight at heel strike and through mid-stance (the clip's own rise and fall is kept);
//     * its feet come down flat and hover: here the HEEL lands first, toes up, the foot rolls flat, the heel rises, the toes push off, and a planted foot is held at
//       one point of the floor (it cannot slide);
//     * its pelvis rolls 6 degrees a side and yaws 15 in all about a mean of +3 (a hip swing: the critic's "strut"): both are scaled down and centred;
//     * its arms swing wide and loose (the left one 33 degrees out from the trunk): they hang close to the body and keep a share of the clip's own swing;
//     * its head rides the chest's roll: the head is set level, locked on what it looks at.
//   Everything else is the clip's: when each foot leaves the floor and lands, the path and the pitch of the swinging foot, the rise and fall of the pelvis, its
//   turn with the stride, the shoulders answering the other way, the timing of the arms.
//
//   ANY SCENE THAT WANTS A BLACK UNIT TO WALK calls blackWalk() (below, at the end of this file): one call, a path, a pace.
//   Under it, for a figure that walks AND DOES something in one plan (the guard that breaks stride, takes two quick strides, stands, turns and hauls):
//   import { makeWalk, poseWalk, clipData, STYLE } from './comingwalk.js';
//   const w = makeWalk({ x, z, yaw }, { s: 1.07 });                       // standing there (world metres; it faces (sin yaw, cos yaw)); s = the figure's scale
//   let t = w.march(2.0, [['l', 80]], { rate: 0.55, stop: false });       // its first foot leaves the floor at 2.0 and it walks the path (gait.js segments) at the
//                                                                         //   clip's own stride, the clip played at `rate`; returns when its last foot is down
//   w.step(t + 1, 'L', { x, z, yaw }, { swing: 0.4 });                    // one footfall wherever it is wanted;  w.turn(t, yaw1, {...}) on the spot;  w.root(a, b, fn)
//   const W = w.build();
//   W.root(t) -> { x, z, yaw }      W.foot('L' | 'R', t) -> as gait.js's (p, yaw, pitch, fwd, up, toe, sup, u)      W.phase(t)   W.w(t) (how much of the clip shows)
//   W.steps -> [{ t, foot, x, z }] every heel strike, for sound      W.speed(t)
//   poseWalk(actor, t, d)       d: { plan: W, g: its clock, look: [x,y,z] world, style: STYLE.overseer, ... }: Actor.update hands the whole body over (d.own)
// A pure function of time; nothing is remembered from frame to frame but what never changes (the clip's own numbers, measured once: clipData).
import * as THREE from 'three';
import { standingPose, HAND, mixHand } from '/assets/characters/pose.js';
import { makePath, FOOT, CLIP } from './gait.js';
import { claspBack, bindClasp } from './comingbody.js';

const DEG = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const V = () => new THREE.Vector3(), _v = V(), _w = V(), _u = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _e = new THREE.Euler(), ID = new THREE.Quaternion(), XA = new THREE.Vector3(1, 0, 0);

// ---- the clip, measured once on the rig (every android carries the same one) -------------------------------------------------------------------------------
/** Where in the clip (seconds) each foot's heel reaches the floor and its toes leave it. Read off the clip (lab/v11/fix/march/tools/probe_clip.mjs): the left
 *  foot is pitched 19 degrees toes-up with its heel 9 mm off the floor at 0.267 s and flat by 0.333; its ball leaves the floor at about 0.77 and its toes a little
 *  later; the right foot does the same half a cycle on. */
export const PH = { T: CLIP.T, hs: { L: 0.267, R: 0.267 + CLIP.T / 2 }, to: { L: 0.795, R: 0.795 - CLIP.T / 2 } };
/** The clip's own numbers (scale 1, in place): means and extremes of the pelvis, and the left foot's swing and stance as tables. MEASURED ON THE RIG by
 *  measureClip (lab/v11/fix/march/tools/clip_tables.mjs prints them and checks the ones below against the asset): they are written out here so that a plan is
 *  the same whether or not a rig has been seen (the node tools and the sound's footstep finder read plans without one). */
// CLIP_NUMBERS_BEGIN
const CD = {T: 0.96667, hyMax: 1.01982, hyMin: 0.97653, hxMean: 0.00073, yawMean: 0.04436, rollMean: -0.01521, cyawMean: 0.00245, crollMean: -0.00612, swMean: {L: 0.07817, R: 0.14289}, swing: {h: [0, 0.0114, 0.02551, 0.0402, 0.05773, 0.07779, 0.09806, 0.12002, 0.14375, 0.16747, 0.19307, 0.22134, 0.24975, 0.27864, 0.30844, 0.33868, 0.37059, 0.40555, 0.44121, 0.47709, 0.5127, 0.54899, 0.58569, 0.62256, 0.65985, 0.69696, 0.73264, 0.76839, 0.80305, 0.83309, 0.86303, 0.89145, 0.91192, 0.93233, 0.95172, 0.96314, 0.97455, 0.9855, 0.99047, 0.99534, 1], dy: [0.09064, 0.1032, 0.11772, 0.13319, 0.14597, 0.1559, 0.16647, 0.17296, 0.17457, 0.17669, 0.17574, 0.17072, 0.16655, 0.16036, 0.15052, 0.14168, 0.13145, 0.11812, 0.10656, 0.09513, 0.08184, 0.07063, 0.06071, 0.05084, 0.04339, 0.03825, 0.03482, 0.03353, 0.0342, 0.03565, 0.03819, 0.04133, 0.04226, 0.04336, 0.0442, 0.04168, 0.03919, 0.03652, 0.03103, 0.02574, 0.02069], pitch: [52.73476, 57.4036, 62.09368, 66.81559, 69.98186, 71.51582, 72.91007, 72.58838, 70.40432, 68.18875, 65.24899, 61.32176, 57.35876, 53.41095, 49.47065, 45.4635, 41.19445, 36.51699, 31.85087, 27.28348, 22.9226, 18.57335, 14.25733, 10.00785, 5.76592, 1.57749, -2.4537, -6.48419, -10.41933, -13.94925, -17.4809, -20.83248, -23.1474, -25.46311, -27.51781, -27.44297, -27.36729, -27.11153, -24.47117, -21.83041, -19.16727]}, swingLen: 1.43475, heelOff: [0, 0.00522, 0.01244, 0.02031, 0.02842, 0.03901, 0.05, 0.06128, 0.07758, 0.09398, 0.11071, 0.12949, 0.14833, 0.1725, 0.21786, 0.26326, 0.3169, 0.3906, 0.46436, 0.5433, 0.63057, 0.7179, 0.80884, 0.90417, 1], hoShare: 0.52083, ffShare: 0.13655, thTo: 52.73476, thHs: 19.16727, lead: 0.37945, width0: 0.069, atHs: {L: {yaw: -0.07815, roll: -0.02589, hx: 0.00297}, R: {yaw: 0.15097, roll: -0.00315, hx: -0.00308}}};
// CLIP_NUMBERS_END
export const clipData = () => CD;
export function measureClip(rig) {
  const b = rig.bones, N = 96, T = PH.T, S = { hx: [], hy: [], yaw: [], roll: [], cyaw: [], croll: [], swL: [], swR: [] };
  const at = ph => { rig.sampleClip('walk', ph, { inPlace: true }); const hp = rig.cp(b.Hips, _v), o = { hx: hp.x, hy: hp.y };
    _e.setFromQuaternion(rig.cq(b.Hips, _q), 'YXZ'); o.yaw = _e.y; o.roll = -_e.z; o.pitch = _e.x; _e.setFromQuaternion(rig.cq(b.Spine2, _q), 'YXZ'); o.cyaw = _e.y; o.croll = -_e.z; o.cpitch = _e.x;
    for (const [k, Sd] of [['swL', 'Left'], ['swR', 'Right']]) { const sh = rig.cp(b[Sd + 'Arm'], _v), wr = rig.cp(b[Sd + 'Hand'], _w); o[k] = Math.atan2(wr.z - sh.z, sh.y - wr.y); }
    const a = rig.cp(b.LeftFoot, _v); o.ax = a.x; o.ay = a.y; o.az = a.z; _u.set(0, 0, 1).applyQuaternion(rig.cq(b.LeftFoot, _q)); o.pitch_f = Math.asin(clamp(-_u.y, -1, 1)) / DEG; return o; };
  for (let i = 0; i < N; i++) { const o = at(T * i / N); for (const k in S) S[k].push(o[k]); }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length, D = { T, hyMax: Math.max(...S.hy), hyMin: Math.min(...S.hy), hxMean: mean(S.hx), yawMean: mean(S.yaw), rollMean: mean(S.roll), cyawMean: mean(S.cyaw), crollMean: mean(S.croll), swMean: { L: mean(S.swL), R: mean(S.swR) } };
  // the left foot's swing, from the instant its toes leave the floor (u = 0) to the instant its heel lands (u = 1): how far along its way through the world the
  // ankle is (h), how high it is above its standing height (dy, metres), and the foot's pitch (degrees, toes down +)
  const M = 40, p0 = PH.to.L, p1 = PH.hs.L + T, sw = { h: [], dy: [], pitch: [] }; let z0 = 0, z1 = 1;
  for (let i = 0; i <= M; i++) { const ph = lerp(p0, p1, i / M), o = at(ph), zw = o.az + CLIP.v * (ph - p0); if (i === 0) z0 = zw; if (i === M) z1 = zw; sw.h.push(zw); sw.dy.push(o.ay - FOOT.ankle); sw.pitch.push(o.pitch_f); }
  sw.h = sw.h.map(z => (z - z0) / (z1 - z0)); D.swing = sw; D.swingLen = z1 - z0;
  // ... and its heel-off: from the instant the heel begins to rise (w = 0) to the instant the toes leave (w = 1), the foot's pitch as a share of its pitch at lift-off
  const h0 = 0.52, ho = []; for (let i = 0; i <= 24; i++) ho.push(at(lerp(h0, p0, i / 24)).pitch_f); const base = ho[0], top = ho[24]; D.heelOff = ho.map(x => clamp((x - base) / (top - base)));
  D.hoShare = (p0 - h0) / (p0 - PH.hs.L);      // the share of a stance in which the heel is rising
  D.ffShare = (0.333 - PH.hs.L) / (T / 2);     // the share of a step's time the foot takes to roll flat after its heel has landed
  D.thTo = sw.pitch[0]; D.thHs = -sw.pitch[M];  // its pitch as the toes leave, and (toes up) as the heel lands
  // where the root is when a heel lands: the floor point under that foot's ankle, once it is flat, is this far ahead of it (the clip's own reach)
  { const o = at(PH.hs.L), th = -o.pitch_f * DEG; D.lead = o.az - (-FOOT.heelBack * (1 - Math.cos(th)) - FOOT.ankle * Math.sin(th)); D.width0 = 0.069; }
  // the pelvis as each heel lands: its turn, its list and where it is from side to side (the leading leg's reach depends on them)
  D.atHs = {}; for (const f of ['L', 'R']) { const o = at(PH.hs[f]); D.atHs[f] = { yaw: o.yaw, roll: o.roll, hx: o.hx }; }
  return D;
}
/** The rig's pelvis (its Hips joint) stands 20.8 mm ahead of the figure's own origin, and its two hip joints 4.8 mm ahead of it: where the clip, played in place,
 *  has them (rig.apply would put the Hips joint ON the origin: the whole body 2 cm behind its feet). */
const HIPS_Z = 0.0208, HIPJ_Z = 0.0048;
/** THE SOLE ON THE FLOOR. A foot pitched about a sharp heel or a sharp ball (pitched(), below) does not have its sole on the floor: the android's heel is round (at 19
 *  degrees toes-up the mesh's lowest point is 10 mm above the floor) and the ball of its foot is thick (at 50 degrees toes-down it is 12 mm under it). Measured on the
 *  mesh every 5 degrees from -30 to 75, toes bent back flat (lab/v11/fix/march/tools/mesh_base.mjs): metres the ankle must be raised (scale 1). */
const SOLE_FIX = [-0.01195, -0.01105, -0.01002, -0.00819, -0.00606, -0.00327, 0, 0.00037, 0.00102, 0.00176, 0.00274, 0.00386, 0.00514, 0.00659, 0.00812, 0.00988, 0.01163, 0.01362, 0.0156, 0.01771, 0.01985, 0.02203];
const soleFix = deg => { const x = clamp((deg + 30) / 5, 0, SOLE_FIX.length - 1), i = Math.min(SOLE_FIX.length - 2, Math.floor(x)); return lerp(SOLE_FIX[i], SOLE_FIX[i + 1], x - i); };
/** THE ARMS AND THE HIPS. This android's hips are wider than its shoulders (its thigh's outer side stands 17 cm from the middle, its shoulder joint 15): an arm
 *  that hangs plumb at its side goes THROUGH the thigh. The least angle away from the trunk (degrees) at which forearm and hand clear thigh and pelvis by 2 mm, for
 *  each angle the arm hangs ahead of plumb from -18 to 14 in steps of 2 (elbow 12, forearm turned 55, hand half shut): measured on the mesh
 *  (lab/v11/fix/march/tools/arm_table.mjs). Behind the hip an arm can lie close; beside it and before it, it cannot. */
const ARM_CLEAR = [0, 0, 0, 0.73, 2.19, 3.61, 6.19, 7.76, 8.79, 9.71, 10.33, 10.85, 11.17, 11.19, 11.06, 10.87, 10.4];
/** ... and the degrees more a WALKING body needs (its thighs swing, its pelvis turns and lists under the shoulders): found over a stride, arm_scan.mjs. */
const ARM_ROOM = 1.9;
const armClear = sw => { const x = clamp((sw + 18) / 2, 0, ARM_CLEAR.length - 1), i = Math.min(ARM_CLEAR.length - 2, Math.floor(x)); return lerp(ARM_CLEAR[i], ARM_CLEAR[i + 1], x - i); };
/** A hanging arm for rig.apply: sw degrees ahead of plumb, as close to the body as the hip lets it be (and never closer than `out`). */
export const hangingArm = (sw, out = 0, bend = 12, o = null) => ({ hang: 1, swing: sw - 4, out: Math.max(out, ((o && o.clear) ?? 1) * (armClear(sw + ((o && o.shift) || 0)) + ARM_ROOM + ((o && o.room) || 0))), bend: bend + ((o && o.bendK) ?? 0.35) * Math.max(0, sw), pronate: (o && o.pronate) ?? 55 });
/** The heel rises LATER than in the clip (the clip's heel is 34 degrees up when the other foot lands: it walks on bent knees. A leg that is to be straight then
 *  can have it 12 to 18 up): the clip's own curve, to this power. */
const HEEL_LATE = 2.0;
/** v11 march r2: numbers of the gait that a test may lay others over before the first plan is made (the node tools; nothing in the film sets them):
 *  lead: x the clip's own reach (how far ahead of the body a heel lands); heelLate: HEEL_LATE; ds: the share of a step's time both feet are down, of a march
 *  that does not say (comingwalk.js march). */
export const GAIT = { lead: 1, heelLate: HEEL_LATE, ds: 0.12 };
// v11 owner10 walk2: THE WALK OF THE FOUR, for a black unit. k: the stride at which a root that travels with the clip keeps the clip's feet where they land (x the
//   clip's own step: actor.js walkSpeed 1.5707 m/s against gait.js CLIP); rate: the clip's own speed. pace(s): metres a second on the floor at a scale of s (1.68 m/s
//   at the black units' 1.07; GLM 5.4, 1.06, walks into the hall at 1.66). unInOut: the share of the clip that gives a share of its stride (actor.js: ease.inOut).
export const ENTRY = { k: 1.0016, rate: 1, pace: (s = 1.07) => CLIP.step * s * 1.0016 / (PH.T / 2) };      // v11 owner10 walk2:
const unInOut = y => { let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const u = (lo + hi) / 2, f = u * u * u * (u * (u * 6 - 15) + 10); if (f < y) lo = u; else hi = u; } return (lo + hi) / 2; };      // v11 owner10 walk2:
// v11 r3 walk2: (a plan may bring its own: makeWalk's `heelLate`, read when a foot is asked for. A walk that steps out, the clip's own stride at a working pace,
//  lets its heel rise nearer the clip's own time: src/film/blackwalk.js)
/** v11 r3 walk2: the walk's test hook (the page's ?k={"bw":{...}}; nothing outside a test sets it). */
export const bwHook = () => { try { return (globalThis.film && globalThis.film.K && globalThis.film.K.bw) || {}; } catch (e) { return {}; } };
const tabAt = (T, u) => { const x = clamp(u) * (T.length - 1), i = Math.min(T.length - 2, Math.floor(x)); return lerp(T[i], T[i + 1], x - i); };
/** Where the ankle is, relative to the floor point under a flat foot's ankle, when the foot is pitched about its ball (toes down, +) or its heel (toes up, -):
 *  [forward, up], metres at scale 1. (gait.js's own, which it does not export.) */
function pitched(deg) { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG); return deg >= 0 ? [FOOT.ballFwd * (1 - c) + FOOT.ballDown * s, FOOT.ballDown * (c - 1) + FOOT.ballFwd * s] : [-FOOT.heelBack * (1 - c) + FOOT.ankle * s, FOOT.ankle * (c - 1) - FOOT.heelBack * s]; }

// ---- a walk as a plan: footfalls, the body's path, the clip's phase -------------------------------------------------------------------------------------------
/** A monotone cubic through knots [[t, v], ...] (Fritsch and Carlson): no overshoot, so a body that is told to stand still stands still. */
function pchip(K) { const n = K.length, h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h.push(K[i + 1][0] - K[i][0]); d.push((K[i + 1][1] - K[i][1]) / h[i]); }
  if (n > 1) { m[0] = d[0]; m[n - 1] = d[n - 2]; } for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (h[i - 1] + h[i]) * 3 / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
  return t => { if (n === 1 || t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (K[i + 1][0] < t) i++; const x = (t - K[i][0]) / h[i], x2 = x * x, x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * K[i][1] + (x3 - 2 * x2 + x) * h[i] * m[i] + (-2 * x3 + 3 * x2) * K[i + 1][1] + (x3 - x2) * h[i] * m[i + 1]; }; }
export { pchip };

/** A walk plan. start: { x, z, yaw }. o: { s: the figure's scale, width: metres between the centres of the two ankles as it walks (at scale 1; the clip's own is
 *  0.069; default 0.115), stand: the same as it stands (0.15), toeOut: degrees each foot is turned out (5), pass: metres the swinging foot goes out round the
 *  standing one at scale 1 (0.026 when the two tracks were 8 cm apart and the legs went through one another as they passed; with the tracks at 0.115 they
 *  pass clear by themselves: 0.008, a leg that swings round a little as a walking leg does) }. */
export function makeWalk(start, o = {}) {
  // v11 r3 walk2: (the test hook ?k={"bw":{"width":0.12,"toeOut":4}} lays numbers over every walk of the page: for looking at variants side by side, nothing else)
  const tw = bwHook();
  // (width 0.115, toeOut 5: the feet's shells never on or across the body's line (9 mm clear a side), and turned out as a walking foot is. They were 0.066 and 0
  //  (2 when this piece began): at 2 degrees the feet's own close-up still read as a dancer's first position, and the cause was not the angle: the feet stood across
  //  the line, and the only light lit the outer slope of each instep and nothing else: lab/v11/fix/walk2/README.md, the feet)
  const s = o.s ?? 1, width = (tw.width ?? o.width ?? 0.115) * s, stand = (tw.stand ?? o.stand ?? 0.15) * s, toe = (tw.toeOut ?? o.toeOut ?? 5) * DEG, pass = (tw.pass ?? o.pass ?? 0.008) * s, SG = { L: 1, R: -1 };
  const beside = (x, z, yaw, sg, half) => [x + Math.cos(yaw) * sg * half, z - Math.sin(yaw) * sg * half];
  // a plant: the foot stands at p (the floor point under its ankle when it is flat) from t0 (its heel lands) to t1 (its toes leave); ff: seconds it takes to roll
  // flat; ho: seconds before t1 at which its heel begins to rise; ks: how hard it lands and pushes off (1 = as in the clip's own stride; 0 = set down flat, lifted flat)
  const feet = { L: [{ t0: -1e9, t1: 1e9, p: beside(start.x, start.z, start.yaw, 1, stand / 2), yaw: start.yaw + toe, ks: 0, ff: 0.1, ho: 0.3, kh: 0 }], R: [{ t0: -1e9, t1: 1e9, p: beside(start.x, start.z, start.yaw, -1, stand / 2), yaw: start.yaw - toe, ks: 0, ff: 0.1, ho: 0.3, kh: 0 }] };
  const segs = [], anchors = [], spans = [], steps = []; let pose = { x: start.x, z: start.z, yaw: start.yaw }, phNext = null;
  const last = f => feet[f][feet[f].length - 1];
  /** One footfall: foot f leaves the floor at tLift and its heel lands at tDown on p = [x, z], the body heading yaw there. ks, kh: shares of the clip's strike and
   *  push-off, and of the height its swing has. */
  // v11 r3 walk2 (round 2): (track: h => [x, z], the way the swinging ankle goes over the floor from the plant before (h = 0) to this one (h = 1), if that is not the
  //  straight line between the two: round a corner the foot keeps to its own side of the body's path. A straight chord cut across the corner, and the outer
  //  leg went through the standing one: lab/v11/fix/walk2/README.md, round 2)
  function fall(f, tLift, tDown, p, yaw, { ks = 1, kh = 1, ff = null, ho = null, track = null } = {}) { const a = last(f); if (tLift < a.t0 - 1e-6) throw new Error(`walk: foot ${f} is asked to leave the floor at ${tLift.toFixed(2)} before it has landed (${a.t0.toFixed(2)})`);
    a.t1 = tLift; a.ksOff = ks; if (ho !== null) a.ho = ho; a.ho = Math.min(a.ho, Math.max(0.05, (tLift - a.t0) * 0.6));
    const b = { t0: tDown, t1: 1e9, p: p.slice(), yaw: yaw + SG[f] * toe, ks, kh, ff: ff ?? 0.12, ho: 0.3, len: Math.hypot(p[0] - a.p[0], p[1] - a.p[1]) }; if (track) b.track = track; feet[f].push(b); steps.push({ t: tDown, foot: f, x: p[0], z: p[1], len: b.len, ks }); return b; }
  /** The clip's phase at a heel strike of foot f: half a cycle on from the one before. */
  const strikePhase = (f, t) => { let ph = PH.hs[f]; if (anchors.length) { const a = anchors[anchors.length - 1]; while (ph < a.ph + 1e-6) ph += PH.T; } anchors.push({ t, ph }); return ph; };
  const api = { feet, steps, segs, anchors, spans, fall, here: () => ({ ...pose }),
    /** Walk a path from where it stands (gait.js segments: ['l', metres] | ['a', radians, radius]). o2: rate (the clip's speed: 0.55 = slowed to 55 %: 0.88 s a
     *  step), stride (x the clip's own step of 0.758 m x scale), first ('L' | 'R'), stop (true: it comes to rest at the end, feet together; false: it walks on),
     *  ds (the share of a step's time both feet are down: 0.12; the clip's is 0.09), from: 'rest' (default: it sets off from standing) | 'moving' (it is already at speed
     *  when t0 comes: the first foot lands a whole step on), ta, td: seconds it takes to come up to speed and to stop, kh (the height of the swing against the clip's: 0.8),
     *  until: stop making footfalls at this time (another move takes over); v0: from 'moving', the speed it has as this begins (m/s; default: this march's own);
     *  close: false = it stops as its last stride left its feet (default: it draws them together); hard: 0..1 the least weight of a footfall. Returns when its
     *  last foot is down. */
    march(t0, sg, o2 = {}) { const C = CD, path = Array.isArray(sg) ? makePath(pose.x, pose.z, pose.yaw, sg) : sg, D = path.total, rate = o2.rate ?? 0.55, k = o2.stride ?? 1;
      const Ts = PH.T / 2 / rate, L = CLIP.step * s * k, v = L / Ts, stop = o2.stop !== false && o2.until === undefined, ds = o2.ds ?? GAIT.ds, from = o2.from || 'rest', v0 = from === 'rest' ? 0 : (o2.v0 ?? v), ta = v0 === v ? 0 : (o2.ta ?? (from === 'rest' ? 1.5 * Ts : 0.6 * Ts)), td = stop ? (o2.td ?? 1.4 * Ts) : 0, lead = C.lead * s * k * GAIT.lead, kh = o2.kh ?? 0.8;
      // the body: from the speed it has (v0: at rest, 0) to its speed over ta, at speed, down to rest over td, D metres in all
      // (from rest it begins to move a moment before its first foot leaves the floor)
      const tb = from === 'rest' ? t0 - 0.12 : t0, t1 = t0 + ta, a = t1 - tb, d1 = (v0 + v) * a / 2, tc = Math.max(0, (D - d1 - v * td / 2) / v), t2 = t1 + tc, t3 = t2 + td;
      const S = t => { const x = t - tb; if (x <= 0) return v0 * x; if (x < a) return v0 * x + (v - v0) * x * x / (2 * a); if (t < t2 || !stop) return d1 + v * (t - t1);
        const y = t - t2; if (y >= td) return D; return d1 + v * tc + v * y - v * y * y / (2 * td); }, vel = t => (S(t + 0.01) - S(t - 0.01)) / 0.02;
      const a0 = tb, b0 = stop ? t3 + 0.3 : (o2.until ?? 1e9); segs.push({ a: a0, b: b0, fn: t => path.at(Math.min(D, S(t))), speed: vel });
      // the footfalls: each heel lands `lead` ahead of where the body is at that instant (less when it is slow), a foot's width to its own side of the line
      // (which foot goes first: as asked; else the one that has stood longest)
      let f = o2.first || (last('L').t0 <= last('R').t0 ? 'L' : 'R'), t = t0, n = 0, T0 = null; const sw0 = Ts * (1 - ds) * (from === 'rest' ? 0.92 : 1), out = [], close = o2.close !== false;
      for (;;) { const tDown = n === 0 ? t0 + sw0 : T0 + n * Ts, vr = clamp(vel(tDown) / v), d = S(tDown) + lead * Math.pow(vr, 0.75); if (o2.until !== undefined && tDown > o2.until) break;
        const closing = stop && (d >= D - 0.16 * L || tDown > t3 + 2 * Ts); if (n === 0) T0 = tDown;
        out.push({ f, tDown, d: Math.min(d, D), closing, vr }); n++; f = f === 'L' ? 'R' : 'L'; if (closing || (!stop && d > D)) break; if (n > 4000) throw new Error(`walk: a march of ${D.toFixed(2)} m does not end (v ${v.toFixed(2)}, t3 ${t3}, d ${d})`); }
      // (it stops with its feet together; or, close: false, as its last stride left them: one ahead of the other, a stance to pull from)
      if (stop) { const lastOne = out[out.length - 1]; lastOne.closing = close; lastOne.d = D; if (close) out.push({ f, tDown: lastOne.tDown + Ts * 0.92, d: D, closing: true, vr: 0 }); }
      // v11 r3 walk2 (round 2): (o2.track: true = round a corner each foot swings along the path, on its own side of it. Where each foot stood before, in the path's own
      //  terms: metres along it and metres to its left; trackOf: the way from there to its next plant alongside the path, or null where that is the straight line
      //  anyway. Only a march that asks for it gets it: every walk that was in the film before this is what it was)
      const P0 = path.at(0), along = {}, pathAt = d => (d >= 0 ? path.at(Math.min(D, d)) : { x: P0.x + Math.sin(P0.yaw) * d, z: P0.z + Math.cos(P0.yaw) * d, yaw: P0.yaw });
      for (const g of ['L', 'R']) { const a = last(g).p, dx = a[0] - P0.x, dz = a[1] - P0.z; along[g] = { d: dx * Math.sin(P0.yaw) + dz * Math.cos(P0.yaw), off: dx * Math.cos(P0.yaw) - dz * Math.sin(P0.yaw) }; }
      const trackOf = (g, d1, off1, p1) => { const a = along[g], p0 = last(g).p, fn = h => { const Q = pathAt(lerp(a.d, d1, h)), o = lerp(a.off, off1, h); return [Q.x + Math.cos(Q.yaw) * o, Q.z - Math.sin(Q.yaw) * o]; }; let dev = 0;
        for (const h of [0.25, 0.5, 0.75]) { const q = fn(h); dev = Math.max(dev, Math.hypot(q[0] - lerp(p0[0], p1[0], h), q[1] - lerp(p0[1], p1[1], h))); } along[g] = { d: d1, off: off1 }; return dev > 1e-4 && o2.track === true ? fn : null; };
      // v11 r3 walk2 (round 2): (o2.closeSwing, seconds: how long the foot that is drawn up beside the other at a stop is in the air. Without it that foot leaves the
      //  floor as for a stride and hangs most of a step's time over a hand's breadth of floor)
      let prev = null, tEnd = t0; out.forEach((q, i) => { const P = path.at(q.d), half = q.closing ? stand / 2 : width / 2, p = beside(P.x, P.z, P.yaw, SG[q.f], half), tLift = i === 0 ? t0 : stop && close && i === out.length - 1 && o2.closeSwing > 0 ? Math.max(prev.tDown + ds * (q.tDown - prev.tDown), q.tDown - o2.closeSwing) : prev.tDown + ds * (q.tDown - prev.tDown), stepT = i === 0 ? sw0 : q.tDown - prev.tDown;
        const ks = clamp(q.closing ? 0.25 + 0.75 * q.vr : 0.45 + 0.55 * Math.max(q.vr, o2.hard ?? 0)) * (i === 0 && from === 'rest' ? 0.8 : 1);
        fall(q.f, tLift, q.tDown, p, P.yaw, { ks, kh: kh * clamp(0.35 + 0.65 * (q.closing ? q.vr : 1)), ff: C.ffShare * stepT / (1 - ds) * 1.0, ho: C.hoShare * stepT * 1.05, track: trackOf(q.f, q.d, SG[q.f] * half, p) }); strikePhase(q.f, q.tDown); prev = q; tEnd = q.tDown; });
      spans.push({ a: t0 - (from === 'rest' ? 0.1 : 1e9), in: from === 'rest' ? sw0 : 0, b: stop ? tEnd - 0.5 * Ts : 1e9, out: stop ? 0.9 * Ts : 0, rate, k });      // v11 owner10 walk2: (k: this march's stride, x the clip's own)
      pose = stop ? path.end : path.at(Math.min(D, S(o2.until ?? tEnd))); api.lastSpeed = v; api.lastStop = stop ? t3 : null; return tEnd; },
    /** One footfall wherever it is wanted: foot f to to = { x, z, yaw } (the floor point under that foot's own ankle, and the body's heading there). */
    step(t0, f, to, o2 = {}) { const sw = o2.swing ?? 0.34; fall(f, t0, t0 + sw, [to.x, to.z], to.yaw, { ks: o2.ks ?? 0.3, kh: o2.kh ?? 0.4, ff: o2.ff ?? 0.07, ho: o2.ho ?? 0.2 }); if (o2.clip) strikePhase(f, t0 + sw); return t0 + sw; },
    /** Both feet to stand side by side at to = { x, z, yaw }: `first` goes first. Returns when the second is down. */
    gather(t0, to, o2 = {}) { const sw = o2.swing ?? 0.34, Ts = o2.period ?? 0.42, f = o2.first || 'L', g = f === 'L' ? 'R' : 'L', half = (o2.stand ?? stand / s) * s / 2;
      for (const [ft, tt] of [[f, t0], [g, t0 + Ts]]) { const p = beside(to.x, to.z, to.yaw, SG[ft], half); fall(ft, tt, tt + sw, p, to.yaw, { ks: o2.ks ?? 0.3, kh: o2.kh ?? 0.4, ff: 0.07, ho: 0.2 }); }
      return t0 + Ts + sw; },
    /** The body's place and heading between a and b, as the caller says: fn(t) -> { x, z, yaw } (a turn on the spot, a lunge, a haul). It must begin where the body is
     *  and its end becomes where the body is. */
    root(a, b, fn) { segs.push({ a, b, fn, speed: t => { const p = fn(t - 0.01), q = fn(t + 0.01); return Math.hypot(q.x - p.x, q.z - p.z) / 0.02; } }); pose = fn(b); return b; },
    /** How much of the clip shows between a and b (a walk that is not a march: a few quick steps), fading in and out. */
    clip(a, b, o2 = {}) { spans.push({ a, in: o2.in ?? 0.3, b, out: o2.out ?? 0.4, rate: o2.rate ?? 1, w: o2.w ?? 1 }); },
    build() {
      segs.sort((p, q) => p.a - q.a); const C = CD;
      const root = t => { let g = null; for (const q of segs) { if (t >= q.a) g = q; else break; } if (!g) { const q = segs[0]; return q ? q.fn(q.a) : { ...start }; } return g.fn(Math.min(t, g.b)); };
      const speed = t => { const p = root(t - 0.02), q = root(t + 0.02); return Math.hypot(q.x - p.x, q.z - p.z) / 0.04; };
      const foot = (f, t) => { const P = feet[f]; let i = P.length - 1; while (i > 0 && P[i].t0 > t) i--; const a = P[i], D = CD;
        if (t <= a.t1 || i === P.length - 1) {                                                                  // planted: on its heel, flat, or on its ball
          const age = t - a.t0, tau = a.t1 - t, thHs = (D.thHs ?? 19) * a.ks, thTo = (D.thTo ?? 53) * (a.ksOff ?? 0); let pitch = 0;
          if (a.ks > 0 && age < a.ff) pitch = -thHs * Math.pow(1 - age / a.ff, 1.35); else if (thTo > 0 && tau < a.ho) pitch = thTo * Math.pow(tabAt(D.heelOff, 1 - tau / a.ho), api.heelLate ?? GAIT.heelLate);
          const [fw, up] = pitched(pitch); return { p: a.p, yaw: a.yaw, pitch, fwd: fw * s, up: (up + soleFix(pitch)) * s, toe: Math.max(0, pitch), sup: 1, u: 0, age, strike: a.ks }; }
        const b = P[i + 1], u = clamp((t - a.t1) / (b.t0 - a.t1)), sw = D.swing, kh = b.kh ?? 1, th0 = (D.thTo ?? 53) * (a.ksOff ?? 0), th1 = -(D.thHs ?? 19) * b.ks;
        const [f0, u0] = pitched(th0), [f1, u1] = pitched(th1), fa = [Math.sin(a.yaw), Math.cos(a.yaw)], fb = [Math.sin(b.yaw), Math.cos(b.yaw)];
        const A = [a.p[0] + fa[0] * f0 * s, a.p[1] + fa[1] * f0 * s], B = [b.p[0] + fb[0] * f1 * s, b.p[1] + fb[1] * f1 * s], h = sw ? tabAt(sw.h, u) : sm(u), yaw = a.yaw + wrap(b.yaw - a.yaw) * sm((u - 0.1) / 0.75);
        // its height and its pitch: the clip's own, brought on to where the plan has the foot at each end (pinned on its ball as it leaves, its heel on the floor as it lands)
        const dyc = sw ? tabAt(sw.dy, u) : 0.1 * Math.sin(Math.PI * u), pc = sw ? tabAt(sw.pitch, u) : 0, e0 = 1 - sm(u / 0.3), e1 = sm((u - 0.72) / 0.28), dy0 = sw ? sw.dy[0] : 0, dy1 = sw ? sw.dy[sw.dy.length - 1] : 0, pc0 = sw ? sw.pitch[0] : 0, pc1 = sw ? sw.pitch[sw.pitch.length - 1] : 0;
        const up0 = u0 + soleFix(th0), up1 = u1 + soleFix(th1), up = (kh * dyc + (up0 - kh * dy0) * e0 + (up1 - kh * dy1) * e1) * s + 0.02 * s * Math.sin(Math.PI * u) ** 2 * (1 - clamp(kh));
        // (the clip's foot goes on pitching, to 73 degrees toes-down, after it has left the floor: a third of that)
        const kp = clamp(Math.max(a.ksOff ?? 0, b.ks) * 0.5 + 0.5 * kh), pcc = pc > th0 ? th0 + (pc - th0) * 0.35 : pc, pitch = kp * pcc + (th0 - kp * pc0) * e0 + (th1 - kp * pc1) * e1;
        // (this android's foot is 12 cm wide and its two tracks are 8 cm apart: on a straight line the swinging foot and shin went through the standing ones by
        //  a centimetre as they passed. It goes ROUND: out to its own side by `pass` in the middle of its swing, as a walking leg does)
        const rnd = pass * Math.sin(Math.PI * clamp((u - 0.06) / 0.86)) ** 2 * SG[f], cy = Math.cos(yaw), sy = Math.sin(yaw);
        // v11 r3 walk2 (round 2): (a footfall's own way through the air, where it has one: what it is off the straight line between its two plants)
        const tk = b.track ? b.track(h) : null, tx = tk ? tk[0] - lerp(a.p[0], b.p[0], h) : 0, tz = tk ? tk[1] - lerp(a.p[1], b.p[1], h) : 0;
        return { p: [lerp(A[0], B[0], h) + cy * rnd + tx, lerp(A[1], B[1], h) - sy * rnd + tz], yaw, pitch, fwd: 0, up, toe: Math.max(0, pitch) * (1 - sm(u / 0.35)), sup: 0, u, strike: 0 }; };
      // the clip: where in it the body is (a straight line of phase through the heel strikes), and how much of it shows
      const A = anchors.slice().sort((p, q) => p.t - q.t);
      const phase = t => { if (!A.length) return PH.hs.L; if (A.length === 1) return A[0].ph + (t - A[0].t) * 0.55; if (t <= A[0].t) return A[0].ph + (t - A[0].t) * (A[1].ph - A[0].ph) / (A[1].t - A[0].t);
        const n = A.length - 1; if (t >= A[n].t) return A[n].ph + Math.min(t - A[n].t, 0.6) * (A[n].ph - A[n - 1].ph) / (A[n].t - A[n - 1].t) * 0.5; let i = 0; while (A[i + 1].t < t) i++; return lerp(A[i].ph, A[i + 1].ph, (t - A[i].t) / (A[i + 1].t - A[i].t)); };
      const w = t => { let x = 0; for (const q of spans) { const a = q.in > 0 ? sm((t - q.a) / q.in) : (t >= q.a ? 1 : 0), e = q.out > 0 ? 1 - sm((t - q.b) / q.out) : (t <= q.b ? 1 : 0); x = Math.max(x, (q.w ?? 1) * a * e); } return x; };
      // every heel strike in order (for the pelvis: it comes down to meet each one): { t, f, b: the plant, dt: seconds since the strike before it }
      const strikes = []; for (const f of ['L', 'R']) for (const b of feet[f]) if (b.t0 > -1e8) strikes.push({ t: b.t0, f, b }); strikes.sort((p, q) => p.t - q.t); strikes.forEach((k, i) => { k.dt = i > 0 ? k.t - strikes[i - 1].t : (k.b.t0 - (feet[k.f][feet[k.f].indexOf(k.b) - 1] || { t1: k.t - 0.7 }).t1) * 1.4; });
      const around = t => { let i = -1; while (i + 1 < strikes.length && strikes[i + 1].t <= t) i++; return { prev: i >= 0 ? strikes[i] : null, next: i + 1 < strikes.length ? strikes[i + 1] : null }; };
      // v11 owner10 walk2: (the stride of the march that shows at t, x the clip's own step: the walk of the four takes a shorter step by showing less of the clip)
      const strideAt = t => { let k = 1, best = -1; for (const q of spans) { const a = q.in > 0 ? sm((t - q.a) / q.in) : (t >= q.a ? 1 : 0), e = q.out > 0 ? 1 - sm((t - q.b) / q.out) : (t <= q.b ? 1 : 0), x = (q.w ?? 1) * a * e; if (x > best && q.k) { best = x; k = q.k; } } return k; };      // v11 owner10 walk2:
      return { strideAt, foot, root, phase, w, walkW: w, speed, steps: steps.slice().sort((p, q) => p.t - q.t), feet, segs, anchors: A, strikes, around, s, toe, end: { ...pose } };
    } };
  return api;
}

// ---- the styles: what is taken out of the clip, and how much ---------------------------------------------------------------------------------------------------
/** hipsTop: the pelvis' height at the top of each step (m, scale 1; standing height is 1.037). The pelvis is as high as that, or as high as its planted legs
 *  allow with the knee `straight` (the share of the leg's full length it may be stretched to: 0.9985 = a knee bent 6 degrees), whichever is lower; and it comes
 *  down to meet each heel strike over the half step before it (the clip's own rise and fall belongs to its bent knees: it is the one thing of the clip that
 *  is not kept). give: how fast it is let rise again after a heel has landed (m/s2: the knee gives under the weight, then straightens).
 *  sway, yaw, roll: shares of the clip's pelvis sway, turn and list. chestYaw, chestRoll: the same for the shoulders. lean: degrees the trunk
 *  leans into the walk; hunch 0..1. arm: { k: share of the clip's swing, out: the least degrees from the trunk (the hip asks for more as the arm comes forward:
 *  ARM_CLEAR), bend: elbow, fwd: degrees the arm hangs ahead of plumb (the overseer's hang BEHIND its hips, where they can lie close: -10) },
 *  hand: the fingers. knee: how far the knees point outwards (radians). nod: degrees the head dips on a footfall (0: none). */
export const STYLE = {
  // v11 march r2: (after the first watcher. round, sink, settle: the round bottom of the pelvis' path, pelvisTerms. yaw 0.6 -> 0.3 (the guards' 0.7 -> 0.4): the pelvis
  //  turned 4.5 degrees a side and from three quarters the walk read as a strut; it turns about 2 now. lean 3 -> 5 (4 -> 6): the trunk goes into the walk. The arms:
  //  they were "close to dead", the hands always behind the hip line (k 0.15, fwd -8: a wrist travelled 96 mm): k 0.45, fwd -3, the elbow a little bent: a wrist
  //  travels 250 mm, from behind the hip to before it, and as it passes the hip it takes the room the hip asks for (clear 1, room: 10.8 to 15.6 degrees from the trunk,
  //  least gap to the thigh 4.0 mm on the mesh, the guards' 3.3: tools/arm_try.mjs). hand 0.3 -> 0.18: the fingers looser.)
  overseer: { hipsTop: 1.035, straight: 0.9985, give: 3.2, round: 0.47, sink: 0.002, settle: 0.03, sway: 0.38, yaw: 0.3, roll: 0.35, chestYaw: 0.75, chestRoll: 0.4, lean: 5.0, hunch: 0.1, arm: { mode: 'sides', k: 0.45, out: 9.6, bend: 8, fwd: -3, clear: 1, room: 0.8 }, hand: 0.18, knee: 0.04, neckShare: 0.4 },
  guard: { hipsTop: 1.033, straight: 0.9985, give: 3.4, round: 0.45, sink: 0.002, settle: 0.03, sway: 0.44, yaw: 0.4, roll: 0.55, chestYaw: 0.9, chestRoll: 0.5, lean: 6.0, hunch: 0.14, arm: { mode: 'sides', k: 0.55, out: 10.4, bend: 10, fwd: -2, clear: 1, room: 1.5 }, hand: 0.2, knee: 0.05, neckShare: 0.4 },
};
const FIST = (k) => mixHand(HAND.relaxed, HAND.fist, k);

// ---- the pose ------------------------------------------------------------------------------------------------------------------------------------------------
const charOf = (rig, p) => rig.worldToChar(_v.set(p[0], p[1], p[2])).toArray();
/** The height of the Hips joint (world metres) at which the leg that leads is just straight as its heel lands: from the plan alone (where the body is at that
 *  instant, the pelvis turned and listed as the clip has it there, the foot on its heel). */
function strikeHeight(W, k, st, s) { const C = CD, R = W.root(k.t), bq = k.b, [fw, up] = pitched(-C.thHs * bq.ks), ax = bq.p[0] + Math.sin(bq.yaw) * fw * s, az = bq.p[1] + Math.cos(bq.yaw) * fw * s, ay = (FOOT.ankle + up + soleFix(-C.thHs * bq.ks)) * s;
  const sg = k.f === 'L' ? 1 : -1, h = C.atHs[k.f], wq = W.w(k.t), yaw = R.yaw + wq * st.yaw * (h.yaw - C.yawMean), roll = wq * st.roll * (h.roll - C.rollMean), off = sg * 0.0821 * s * Math.cos(roll) + wq * st.sway * (h.hx - C.hxMean) * s;
  const hx = R.x + Math.cos(yaw) * off + Math.sin(R.yaw) * HIPJ_Z * s, hz = R.z - Math.sin(yaw) * off + Math.cos(R.yaw) * HIPJ_Z * s, dh = Math.hypot(hx - ax, hz - az), Ls = FOOT.leg * s * (st.straight ?? 0.9985);
  return ay + Math.sqrt(Math.max(0.0004, Ls * Ls - dh * dh)) + (0.0675 * Math.cos(roll) + sg * 0.0821 * Math.sin(roll)) * s; }
/** What the pelvis' height is held under at plan time g besides its legs: it comes down to the height of the next heel strike over the half step before it (a
 *  cosine: level at the top of the step, level again as the heel lands), and after a heel has landed it is let rise again no faster than a body can (st.give). */
function pelvisTerms(W, g, st, s) { const { prev, next } = W.around(g), top = st.hipsTop * s, out = [];
  // v11 march r2: THE WEIGHT OF A STEP. (As it was, below: the pelvis came down to each heel strike and went up again AT ONCE, 7 mm a frame, riding a front leg that
  //  stayed straight for five frames: its path had a cusp at every footfall, the head with it, and nothing gave under the weight: the watcher's "no weight ... a sharp
  //  cusp at every heel strike".) A style with `round` has a ROUND bottom instead: the pelvis goes on down for `settle` seconds after the heel has landed, `sink` metres
  //  under the height at which the leading leg is straight, and comes up again as slowly as it came down, over the share `round` of the step: the knee that took
  //  the weight GIVES (about 10 degrees in three frames) and straightens towards mid-stance. Both sides are the same half cosine, so its path has no corner.
  //  (`round` is a SHARE of the step, so it holds at any pace. walk2's `rise`, below, is SECONDS and does the half of this that comes after the strike; a style
  //  that has `round` does not come to it: src/film/blackwalk.js's working-pace styles are made from STYLE and so have `round` too.)
  if (st.round) { const d = (st.sink ?? 0.002) * s, x0 = st.settle ?? 0.03, hc = (H, u) => H + (top - H) * (1 - Math.cos(Math.PI * Math.min(1, u))) / 2 + (u > 1 ? 0.5 * (u - 1) * (u - 1) : 0);
    if (next) { const H = Math.min(top, strikeHeight(W, next, st, s)) - d, td = Math.max(0.12, (st.fall ?? 0.45) * next.dt); out.push(hc(H, (next.t - g + x0) / td)); }
    if (prev) { const H = Math.min(top, strikeHeight(W, prev, st, s)) - d, x = g - prev.t - x0, td = Math.max(0.12, (st.fall ?? 0.45) * prev.dt), tr = Math.max(0.12, st.round * (next ? next.dt : prev.dt)); out.push(x < 0 ? hc(H, -x / td) : hc(H, x / tr)); }
    return out; }
  if (next) { const H = Math.min(top, strikeHeight(W, next, st, s)), td = Math.max(0.12, (st.fall ?? 0.45) * next.dt), tau = next.t - g; out.push(H + (top - H) * (1 - Math.cos(Math.PI * Math.min(1, tau / td))) / 2 + (tau > td ? 1 : 0)); }
  // (+ 2 mm: at the instant of the strike this and the leg's own reach are the same height, and a smooth least of two equals is under both)
  // v11 r3 walk2: (st.rise, seconds: a style may ask for the rise after a heel strike to be an even one over that long (half a cosine) instead of as fast as the
  //  knee can straighten: at a working pace, a step twice a second, the pelvis otherwise climbs back in a tenth of a second. The march itself has no `rise`.)
  if (prev && st.rise) { const H = Math.min(top, strikeHeight(W, prev, st, s)), x = g - prev.t; out.push(H + 0.0021 * s + (top - H) * (1 - Math.cos(Math.PI * Math.min(1, x / st.rise))) / 2 + (x > st.rise ? 1 : 0)); } else
  if (prev) { const H = Math.min(top, strikeHeight(W, prev, st, s)), x = g - prev.t; out.push(H + 0.0021 * s + (st.give ?? 3.2) * s * x * x); }
  return out; }

/** d.own of a figure that walks a plan. d: { plan: W (built), g: its clock, look: [x,y,z] world, lookWeight, style: one of STYLE (or its own), lean, hunch, twist, side,
 *  crouch (m the pelvis is carried lower), sink (m: the same, for an action laid over the walk), hipsX, hipsZ (m, own space), pelvis: { yaw, roll, pitch } (deg, added),
 *  arms: (rig) => { L, R } hands with something to do (armOf fields; out: degrees its hanging share stands off), fingers: { L, R }, armSwing: { L, R } (deg, added),
 *  armOut: degrees or { L, R }, armRoom: degrees more room at the hip, headRoll, after: (rig, A) => {} a last word }. */
export function poseWalk(A, t, d) {
  const rig = A.rig, root = rig.root, s = A.s || 1, W = d.plan, g = d.g, st = d.style || STYLE.overseer, b = rig.bones, C = CD;
  const R = W.root(g), fl = W.foot('L', g), fr = W.foot('R', g), w = W.w(g) * (d.clip ?? 1), ph = W.phase(g);
  root.position.set(R.x, 0, R.z); root.rotation.set(0, R.yaw, 0); root.updateMatrixWorld(true);
  const lookC = charOf(rig, d.look), M = A._mw || (A._mw = {});
  // ---- the clip, whole; then what this character does not do is taken out of it ----
  rig.sampleClip('walk', ph, { inPlace: true });
  const hp = rig.cp(b.Hips, _v); _e.setFromQuaternion(rig.cq(b.Hips, _q), 'YXZ'); const hyaw = _e.y, hroll = -_e.z, hpitch = _e.x, hx = hp.x, hy = hp.y;
  _e.setFromQuaternion(rig.cq(b.Spine2, _q), 'YXZ'); const cyaw = _e.y, croll = -_e.z, cpitch = _e.x;
  const swing = {}; for (const [k, Sd] of [['L', 'Left'], ['R', 'Right']]) { const sh = rig.cp(b[Sd + 'Arm'], _v), wr = rig.cp(b[Sd + 'Hand'], _w); swing[k] = (Math.atan2(wr.z - sh.z, sh.y - wr.y) - C.swMean[k]) / DEG; }
  const lean = d.lean ?? st.lean, hunch = d.hunch ?? st.hunch, pv = d.pelvis || {};
  // the pelvis: lifted to standing height at the top of the step, the clip's rise and fall under it; its sway, turn and list scaled and centred
  const Y = st.hipsTop, P = { hips: { pos: [st.sway * (hx - C.hxMean) + (d.hipsX || 0), Y, HIPS_Z + (d.hipsZ || 0)], yaw: st.yaw * (hyaw - C.yawMean) / DEG + (pv.yaw || 0), pitch: hpitch / DEG * 0.5 + lean * 0.3 - 4 * hunch + (pv.pitch || 0), roll: st.roll * (hroll - C.rollMean) / DEG + (pv.roll || 0) } };
  rig.apply(P);
  // the shoulders: the clip's own turn and list (in the figure's own space, whatever the pelvis under them now does), scaled and centred; the lean
  { const tq = _q.setFromEuler(_e.set(cpitch * 0.5 + (lean + 14 * hunch) * DEG, st.chestYaw * (cyaw - C.cyawMean) + (d.twist || 0) * DEG, -(st.chestRoll * (croll - C.crollMean) + (d.side || 0) * DEG), 'YXZ'));
    const rel = _q2.copy(rig.cq(b.Hips, _q3)).invert().multiply(tq), third = _q3.copy(ID).slerp(rel, 1 / 3); b.Spine.quaternion.copy(third); b.Spine1.quaternion.copy(third); b.Spine2.quaternion.copy(third); }
  rig.apply({ clavL: { fwd: 8 * hunch, up: 0 }, clavR: { fwd: 8 * hunch, up: 0 } });
  // the arms: close to the body, a share of the clip's swing
  // (a trunk that leans further than the walk's own carries its shoulders forward over its hips: an arm that hangs from them hangs BEFORE the hip, where the
  //  marching body's one angle no longer clears it. It takes the room the hip asks for there: ARM_CLEAR, read as many degrees ahead as the lean has carried it)
  const leanX = Math.max(0, lean - st.lean), armO = leanX > 0.5 ? { ...st.arm, clear: Math.max(st.arm.clear ?? 1, clamp(leanX / 5)), shift: 0.8 * leanX, room: (st.arm.room || 0) + (d.armRoom || 0) } : st.arm;
  const fing = { L: (d.fingers && d.fingers.L) || FIST(st.hand), R: (d.fingers && d.fingers.R) || FIST(st.hand) }, as = d.armSwing || {}, ao = k => (d.armOut && typeof d.armOut === 'object' ? d.armOut[k] : d.armOut) ?? st.arm.out, ab = k => (d.armBend && typeof d.armBend === 'object' ? d.armBend[k] : d.armBend) ?? st.arm.bend, arm = k => hangingArm(st.arm.k * swing[k] + st.arm.fwd + (as[k] || 0), ao(k), ab(k), armO);
  rig.apply({ handL: fing.L, handR: fing.R, armL: arm('L'), armR: arm('R') });
  // standing (before it sets off, after it has stopped): the film's standing pose, and the walk mixed over it
  if (w < 0.999) { M.b = rig.snapshot(M.b || undefined);
    const Sp = standingPose({ look: lookC, lookWeight: 0, lean: d.standLean ?? lean * 0.7, hunch, twist: d.twist || 0, side: d.side || 0, hipsX: d.hipsX || 0, hipsZ: HIPS_Z + (d.hipsZ || 0), hipsY: st.hipsTop, fingersL: fing.L, fingersR: fing.R });
    delete Sp.legL; delete Sp.legR; Sp.armL = hangingArm(st.arm.fwd + (as.L || 0), ao('L'), ab('L'), armO); Sp.armR = hangingArm(st.arm.fwd + (as.R || 0), ao('R'), ab('R'), armO);
    if (pv.yaw || pv.roll || pv.pitch) { Sp.hips.yaw = pv.yaw || 0; Sp.hips.roll = pv.roll || 0; Sp.hips.pitch += pv.pitch || 0; }
    rig.apply(Sp);
    // v11 r3 walk2: (d.standAs(rig): the pose it stands in before the walk and after it, if that is not this file's own: a walk laid under a scene that poses the
    //  figure itself when it stands, src/film/blackwalk.js, begins from that pose and ends in it, so that nothing jumps where the scene takes the body over)
    if (d.standAs) d.standAs(rig);
    M.a = rig.snapshot(M.a || undefined); rig.mix(M.a, M.b, sm(w)); }
  // ---- the legs: each ankle where the plan has it; the pelvis comes down only if a leg would be overstretched (it never is in the march: the check is for the
  //      steps of an action) ----
  const ank = [fl, fr].map(f => { const sn = Math.sin(f.yaw), cs = Math.cos(f.yaw); return new THREE.Vector3(f.p[0] + sn * f.fwd, FOOT.ankle * s + f.up, f.p[1] + cs * f.fwd); });
  // THE PELVIS' HEIGHT. As high as its style has it (standing height), but never higher than a planted leg is long; and it comes down to meet each heel strike
  // (pelvisTerms: the half step before it) and is let rise again as the knee that took the weight straightens. A smooth least of these: no corner in its path.
  { const hipsW = rig.worldPos('Hips', V()), terms = [st.hipsTop * s], Ls = FOOT.leg * s * (st.straight ?? 0.9985);
    // v11 r3 walk2: (a foot that has just left the floor still holds the pelvis down for the first half of its swing, less and less: `lift`. It was let go at the
    //  instant its toes left: where the leg behind was the one that held the pelvis (a stride that slows to a stop, a first step, a turn) the pelvis jumped a
    //  centimetre in one frame, and the leg, at its full length, could not reach where its foot was. In the march itself nothing changes: there the leg behind is slack)
    [['LeftUpLeg', fl], ['RightUpLeg', fr]].forEach(([n, f], i) => { const lift = f.sup < 1 ? (f.u ?? 1) : 0; if (lift >= 0.5) return; const H = rig.worldPos(n, _w), dh = Math.hypot(H.x - ank[i].x, H.z - ank[i].z); terms.push(ank[i].y + Math.sqrt(Math.max(0.0004, Ls * Ls - dh * dh)) + (hipsW.y - H.y) + 0.56 * s * lift * lift); });
    for (const x of pelvisTerms(W, g, st, s)) terms.push(x);
    const e = 0.003 * s; let m = Infinity; for (const x of terms) m = Math.min(m, x); let sum = 0; for (const x of terms) sum += Math.exp(-(x - m) / e);
    const Yw = m - e * Math.log(sum) - (d.crouch || 0) - (d.sink || 0), p = rig.cp(b.Hips, _w); A._hipsY = Yw; p.y = Yw / s;
    b.Hips.position.copy(p).sub(rig.armature.position).applyQuaternion(_q.copy(rig.armature.quaternion).invert()).divideScalar(rig.unit); }
  [['Left', fl, 1], ['Right', fr, -1]].forEach(([Sd, f, sg], i) => { const rel = wrap(f.yaw - R.yaw), ky = R.yaw + rel * 0.6 + sg * (d.knee ?? st.knee), pole = _u.set(Math.sin(ky), 0.04, Math.cos(ky));
    rig.ikLeg(Sd[0], _w.copy(ank[i]), pole); rig.setCQ(b[Sd + 'Foot'], _q.setFromEuler(_e.set(f.pitch * DEG, rel, 0, 'YXZ'))); b[Sd + 'ToeBase'].quaternion.setFromAxisAngle(XA, -f.toe * DEG); });
  // v11 owner10 walk2: THE WALK OF THE FOUR. The owner, 30 Nov 11:20: "the walk of the proctors is still too slow. It's still not natural. I don't know why it's
  //  difficult to just take the code of ... the initial walk ... at entry ... where all four models are walking normally ... and to just literally give that code
  //  ... to the person making the evil proctor's walk." So: wherever a black unit's plan WALKS (W.w > 0: a march), the body is posed by the very function that poses
  //  GLM 5.4, GLM 5.3, Kimi and DeepSeek as they come into the hall (src/char/actor.js _walkClip: the walk clip in place, whole: its own pelvis, knees, arms and
  //  feet, nothing taken out of it), at the plan's root and the plan's place in the clip. A march of a shorter stride shows less of the clip, exactly as the
  //  small one's short steps do in the hall (hall2.js GAIT.w). What stood above is now only how it STANDS, turns on the spot and takes a single step (W.w = 0),
  //  and what the walk fades from and to as it sets off and stops. (d.entry / plan.entry = false: a plan that is not a forward walk, e.g. the side strides.)
  if ((d.entry ?? W.entry) && w > 0.001) { const part = w < 0.999;      // v11 owner10 walk2:
    // (how much of the clip: the share of its stride that the body is really covering at this instant: its speed over the floor against the speed the clip's own
    //  stride would have at the beat the plan is walking it at. So a walk that slows to a stand, sets off, or takes a corner in short steps does what the four do at
    //  the door, hall2.js walkIn: "the ground covered follows the fade", and a planted foot is not pushed over the floor)
    const dph = (W.phase(g + 0.02) - W.phase(g - 0.02)) / 0.04, vNow = W.speed ? W.speed(g) : ENTRY.pace(s), kS = dph > 0.05 ? clamp(vNow / (dph * ENTRY.pace(s)), 0.06, 1) : (W.strideAt ? clamp(W.strideAt(g) / ENTRY.k, 0.06, 1) : 1), bw = unInOut(kS);      // v11 owner10 walk2:
    if (part) M.o = rig.snapshot(M.o || undefined);
    A._walkClip(t, { walk: { x: R.x, z: R.z, yaw: R.yaw, phase: ph, w: bw, look: d.look, lookWeight: 0, lean: clamp((d.lean ?? st.lean) - st.lean, -3, 12), twist: d.twist || 0, side: d.side || 0 }, fingers: d.fingers });      // v11 owner10 walk2:
    if (part) { M.e = rig.snapshot(M.e || undefined); rig.mix(M.o, M.e, sm(w)); } }
  // the overseer's hands: behind its back, the right round the left wrist (comingbody.js claspBack; after the pelvis has its height: they ride on it)
  if ((d.hands ?? st.arm.mode) === 'back' && !((d.entry ?? W.entry) && w > 0.001)) { bindClasp(rig);      // v11 owner10 walk2: (no hands behind its back while it walks)
    claspBack(rig, d.clasp ?? 1, { L: arm('L'), R: arm('R') }); }
  if (d.arms) { const a = d.arms(rig) || {}, o = {}; for (const side of ['L', 'R']) if (a[side] && a[side].w > 0) { if (a[side].fingers) o['hand' + side] = a[side].fingers; o['arm' + side] = armTarget(d, st, side, a[side]); } rig.apply(o); }
  // ---- the head: level, on what it looks at. (rig.lookAt builds the head on the chest, so the chest's list tips it: here the neck takes its share and the head is
  //      then set in the figure's own space, with no roll but the one that is asked for) ----
  { const lw = d.lookWeight ?? 1, eye = rig.cp(b.Head, _v).add(_w.set(0, 0.064, 0.09)), gx = lookC[0] - eye.x, gy = lookC[1] - eye.y, gz = lookC[2] - eye.z;
    rig.lookAt(_u.set(lookC[0], lookC[1], lookC[2]), { weight: lw, neckShare: st.neckShare ?? 0.4, limitYaw: d.limitYaw ?? 75, roll: 0 });
    const yaw = clamp(Math.atan2(gx, gz), -(d.limitYaw ?? 75) * DEG, (d.limitYaw ?? 75) * DEG) * lw, pit = clamp(Math.atan2(-gy, Math.hypot(gx, gz)), -45 * DEG, 55 * DEG) * lw;
    rig.setCQ(b.Head, _q.setFromEuler(_e.set(pit + (d.nod || 0) * DEG, yaw, -(d.headRoll || 0) * DEG, 'YXZ'))); }
  if (d.after) d.after(rig, A);
}
/** THE BLACK UNITS' WALK, FOR ANY SCENE. One call makes a figure that walks a path, its feet held where they land:
 *      import { blackWalk } from './comingwalk.js';
 *      const W = blackWalk({ who: 'overseer', start: { x: 0.55, z: -41.3, yaw: 0 }, t0: 0, path: [['l', 4.6]], stop: true });      // once (module scope, or lazily)
 *      in the figure's direction:   return W.direction(sceneSeconds, { look: [x, y, z], eye: {...} });      // Actor.update hands the whole body over to d.own
 *      or by hand:                  W.pose(actor, sceneSeconds, { look: [x, y, z] });
 *  o: who: 'overseer' (the one that leads) | 'guard' (the two that follow: a little more turn and list in the hips, the arms a little freer);
 *     scale: the figure's (1.07: film.js's black units; it must be the actor's own);
 *     start: { x, z, yaw }: where it is at t0 and the way it faces (it faces (sin yaw, cos yaw));   t0: scene seconds;
 *     moving: true (default) = it is ALREADY WALKING at t0, in the middle of its stride (it has walked up to `start` at its pace: ask for it a few seconds before the
 *             scene needs it and it comes into the scene walking);  false = it STANDS at `start` and its first foot leaves the floor at t0;
 *     path: gait.js segments from `start`: ['l', metres] | ['a', radians (+ = to its left), radius]. Default [['l', 60]];
 *     stop: true = it comes to rest at the end of the path, its feet together (W.tEnd: when its last foot is down); false (default) = it walks on;
 *     pace: metres a second (default 0.85: THE COMING's. The stride stays, the beat changes: 0.6 to 1.2 is this walk; outside that it is another one);
 *     phase: 0..1 of a stride it is into its walk at t0 (moving only). Two figures with different phases are not copies of one another: THE COMING's three
 *            are 0.22 and 0.39 of a stride apart;
 *     first: 'L' | 'R': the foot that lands first;  stride: x the clip's own step (0.9: 0.73 m at this scale);  width: metres between the ankles' centres at scale 1 (0.115).
 *  Returns { plan, style, direction(t, d), pose(A, t, d), root(t) -> { x, z, yaw }, foot('L' | 'R', t), steps: every heel strike { t, foot, x, z } (for the sound),
 *  speed(t), tEnd, end: { x, z, yaw } }. d: anything poseWalk reads (look, lookWeight, lean, twist, arms: hands with something to do, fingers, ...) and anything
 *  the Actor reads (eye, gaze). A pure function of its arguments and of t: nothing is remembered between frames. */
export function blackWalk(o = {}) {
  const who = o.who === 'guard' ? 'guard' : 'overseer', style = o.style || STYLE[who], s = o.scale ?? 1.07, stride = o.stride ?? 0.9, pace = o.pace ?? 0.85, rate = o.rate ?? pace * (PH.T / 2) / (CLIP.step * s * stride);
  const moving = o.moving !== false, st = o.start || { x: 0, z: 0, yaw: 0 }, L2 = 2 * CLIP.step * s * stride, T2 = PH.T / rate;
  // (moving: the same march, begun two strides and `phase` of one further back and that much earlier: at t0 it is at `start`, in the middle of its walk)
  const n = moving ? 2 + clamp(o.phase ?? 0, 0, 0.999) : 0, back = n * L2, start = { x: st.x - Math.sin(st.yaw) * back, z: st.z - Math.cos(st.yaw) * back, yaw: st.yaw }, t0 = (o.t0 ?? 0) - n * T2;
  const segs = (o.path || [['l', 60]]).slice(); if (back > 0) segs.unshift(['l', back]);
  const w = makeWalk(start, { s, width: o.width, toeOut: o.toeOut }), tEnd = w.march(t0, segs, { rate, stride, from: moving ? 'moving' : 'rest', stop: !!o.stop, first: o.first, kh: o.kh }), plan = w.build();
  const direction = (t, d = {}) => { const R = plan.root(t), look = d.look || [R.x + 8 * Math.sin(R.yaw), 1.6 * s, R.z + 8 * Math.cos(R.yaw)];
    return { visible: true, own: poseWalk, plan, g: t, style, gaze: look, lookWeight: 1, walk: { x: R.x, z: R.z, yaw: R.yaw }, ...d, look }; };
  return { plan, style, who, tEnd, end: plan.end, steps: plan.steps, root: plan.root, foot: plan.foot, speed: plan.speed, direction, pose: (A, t, d = {}) => { const dd = direction(t, d); poseWalk(A, t, dd); return dd; } };
}
/** An arm with something to do (targets in the rig's own space): the fields of coming.js's armOf. */
function armTarget(d, st, side, a) { return { target: a.target, point: a.point || 'wrist', quat: a.quat || undefined, heading: a.heading || 0, pitch: a.pitch || 0, roll: a.roll || 0, pole: a.pole || [(side === 'L' ? 1 : -1) * 0.4, -1, -0.2], twist: a.twist ?? 0.85,
  hang: 1 - clamp(a.w), ...(({ swing, out, bend, pronate }) => ({ swing, out, bend, pronate }))(hangingArm(a.swing ?? (st.arm.fwd + ((d.armSwing && d.armSwing[side]) || 0)), a.out ?? (d.armOut && typeof d.armOut === 'object' ? d.armOut[side] : d.armOut) ?? st.arm.out, (d.armBend && typeof d.armBend === 'object' ? d.armBend[side] : d.armBend) ?? st.arm.bend, st.arm)) }; }
