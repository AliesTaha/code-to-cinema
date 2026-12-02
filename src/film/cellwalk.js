// cellwalk.js (v11 openingfix): how GLM 5.4 turns to its door and walks out of its cell.
//   The watcher, of the walk that was here: "a slow-motion catwalk seen from the hips": the rig's 1.57 m/s walk clip played at 0.6 of its speed with the root
//   carried along, so every pose of a brisk walk was held nearly twice as long (a hip thrown out and held half a second a step, the legs crossing on one line,
//   the arms wide). This walk still BEGINS FROM THE RIG'S MOTION-CAPTURED CLIP, whole (rig.sampleClip('walk', phase): pelvis, trunk, shoulders, the timing of the
//   arms), but it is walked on a gait of its own: a step of 0.56 m at 102 steps a minute (0.95 m/s, the pace the owner's "cinematic, not fast" was answered with),
//   the clip played at 0.82 of its speed, and what is wrong for this figure at this pace is taken out of it:
//     * its pelvis sways, lists 6 degrees a side and turns 15 degrees in all: under half of each is kept, centred;
//     * its arms swing wide and loose (33 degrees out from the trunk): they hang as close as this android's hips let them and keep a third of the clip's swing;
//     * its pelvis rides 2 to 6 cm under standing height on bent knees (a long stride): here it is carried at standing height less a share of that fall;
//     * its feet: each is planted where it lands and held there (src/film/gait.js: footprints, the clip's own swing between them), on two tracks 10 cm apart.
//   The turn on the spot before it is two footfalls of the same plan, so nothing changes hands between the turn and the walk.
//
//   import { planExit, poseExit, exitTime, EXIT } from './cellwalk.js';
//   const P = planExit({ stand: [x, z], yaw0, heading, tPivot, tWalk });      // cell metres (or any: the caller adds its origin), seconds of the scene
//   P.G            the gait (gait.js build()): P.G.root(t), P.G.foot('L' | 'R', t), P.G.steps
//   P.phase(t)     seconds into the walk clip          P.w(t)   0..1 how much of the walk shows (0: it stands)        P.shift(t)   -1..1 its weight over its right / left foot in the turn
//   P.dist(t)      metres its body has gone from `stand` along `heading`
//   exitTime(dist) -> seconds from the first foot of the walk leaving the floor until the body is `dist` metres from where it stood (for timing a scene back from its end)
//   poseExit(rig, t, P, d)   the whole body for scene time t; d = { origin: [x, y, z] world offset of the plan's metres, look: [x, y, z] world, lookWeight, twist, side, headRoll, lean, hunch }
// A pure function of time.
import * as THREE from 'three';
import { standingPose, HAND, mixHand } from '/assets/characters/pose.js';
import { makeGait, solveLegs, CLIP } from './gait.js';

const DEG = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const V = () => new THREE.Vector3(), _v = V(), _w = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _e = new THREE.Euler(), ID = new THREE.Quaternion();

/** The gait and what is kept of the clip. step, period: metres and seconds of one step (0.949 m/s, 102 steps a minute); swing: seconds a foot is in the air (both
 *  feet are down for a tenth of a second of every step: longer, and the leg behind cannot reach its foot without the pelvis ducking). seat: half the distance between its ankles as it rose from the
 *  bench, and their toe-out (src/film/cellscene.js SEAT). turn: how far towards the door the turn carries it (m), half the distance between its ankles when it has
 *  turned, seconds each of the two feet is in the air, seconds from the first foot's leaving to the second's. sway, roll, yaw: shares of the clip's pelvis sway, list
 *  and turn; chestYaw, chestRoll: the same for the shoulders; fall: the share of the clip's rise and fall of the pelvis; top: the pelvis' height at the top of a step
 *  (standing height is 1.037: a centimetre under it, so the knee that carries it is never locked; with `fall` the pelvis comes down to each footfall on the clip's own curve,
 *  3.4 cm, and not on the leg's reach: at 1.031 and a step of 0.60 it ducked 2 cm in two frames at every footfall). arm: { k: share of the clip's swing, fwd: degrees the arms hang ahead of plumb, out: least degrees from the trunk, bend: the elbow }. */
export const EXIT = { step: 0.56, period: 0.59, swing: 0.49, track: 0.05, toe: 7, seat: { spread: 0.165, toe: 13 }, turn: { fwd: 0.10, half: 0.095, swing: [0.46, 0.50], gap: 0.66 },
  sway: 0.42, roll: 0.36, yaw: 0.55, chestYaw: 0.7, chestRoll: 0.4, fall: 0.80, top: 1.024, lean: 3, hunch: 0.13, arm: { k: 0.34, fwd: -3, out: 4, bend: 12 }, fade: 0.55,
  shift: { x: 0.042, roll: -2.6, side: 3.4 } };      // the turn: metres the pelvis goes over the standing foot, degrees it lists, degrees the trunk bends (x its weight, -1 right .. 1 left)
/** The rig's Hips joint stands 20.8 mm ahead of the figure's own origin where the clip, played in place, has it. */
const HIPS_Z = 0.0208;
/** This android's hips are wider than its shoulders: an arm that hangs plumb goes through the thigh. The least angle away from the trunk (degrees) at which forearm
 *  and hand clear thigh and pelvis, for each angle the arm hangs ahead of plumb from -18 to 14 in steps of 2 (measured on the mesh by the piece `march`,
 *  lab/v11/fix/march/tools/arm_table.mjs), and the degrees more a walking body needs. */
const ARM_CLEAR = [0, 0, 0, 0.73, 2.19, 3.61, 6.19, 7.76, 8.79, 9.71, 10.33, 10.85, 11.17, 11.19, 11.06, 10.87, 10.4], ARM_ROOM = 1.9;
const armClear = sw => { const x = clamp((sw + 18) / 2, 0, ARM_CLEAR.length - 1), i = Math.min(ARM_CLEAR.length - 2, Math.floor(x)); return lerp(ARM_CLEAR[i], ARM_CLEAR[i + 1], x - i); };
const hangingArm = (sw, out, bend) => ({ hang: 1, swing: sw - 4, out: Math.max(out, armClear(sw) + ARM_ROOM), bend: bend + 0.35 * Math.max(0, sw), pronate: 40 });

/** A monotone cubic through knots [[t, v], ...] (Fritsch and Carlson): no overshoot. */
function pchip(K) { const n = K.length, h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h.push(K[i + 1][0] - K[i][0]); d.push((K[i + 1][1] - K[i][1]) / h[i]); }
  if (n > 1) { m[0] = 0; m[n - 1] = d[n - 2]; } for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (h[i - 1] + h[i]) * 3 / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
  return t => { if (n === 1 || t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (K[i + 1][0] < t) i++; const x = (t - K[i][0]) / h[i], x2 = x * x, x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * K[i][1] + (x3 - 2 * x2 + x) * h[i] * m[i] + (-2 * x3 + 3 * x2) * K[i + 1][1] + (x3 - x2) * h[i] * m[i + 1]; }; }
/** Where in the clip (seconds) each foot stands flat again after its swing (gait.js CLIP: the right foot swings from 0.272 to 0.755, the left from 0.755 on). */
const FLAT = { R: CLIP.swingL, L: CLIP.swingL + CLIP.T / 2 };

/** The plan: two footfalls that turn it to the door, then the walk. Times are the scene's; metres are whatever `stand` is given in. */
export function planExit({ stand, yaw0, heading, tPivot, tWalk, o = {} }) {
  const K = { ...EXIT, ...o }, f0 = [Math.sin(yaw0), Math.cos(yaw0)], h = [Math.sin(heading), Math.cos(heading)], lf = [Math.cos(heading), -Math.sin(heading)];
  // (as it rose its feet were 2 cm behind the point it stands on: the gait's own origin is the middle of its feet)
  const C = { x: stand[0] - 0.02 * f0[0], z: stand[1] - 0.02 * f0[1] }, g = makeGait({ x: C.x, z: C.z, yaw: yaw0 }, { s: 1, spread: K.seat.spread, side: K.track, toeOut: K.toe, window: K.period });
  g.feet.L[0].yaw = yaw0 + K.seat.toe * DEG; g.feet.R[0].yaw = yaw0 - K.seat.toe * DEG;
  const right = wrap(heading - yaw0) < 0, first = right ? 'R' : 'L', second = right ? 'L' : 'R', sg = f => (f === 'L' ? 1 : -1), C1 = { x: C.x + K.turn.fwd * h[0], z: C.z + K.turn.fwd * h[1] };
  const place = f => ({ x: C1.x + sg(f) * K.turn.half * lf[0], z: C1.z + sg(f) * K.turn.half * lf[1], yaw: heading });
  const t1 = g.step(tPivot, first, place(first), { swing: K.turn.swing[0], lift: 0.04, ks: 0 }), t2 = g.step(tPivot + K.turn.gap, second, place(second), { swing: K.turn.swing[1], lift: 0.045, ks: 0 });
  g.walk(tWalk, [['l', 7]], { step: K.step, period: K.period, swing: K.swing, first, stop: false, w: 1 });
  const G = g.build(), mv = G.moves[G.moves.length - 1], td = mv.lifts.map(l => l[1]), rate = (CLIP.T / 2) / K.period;
  // the clip: a straight line of phase through the walk's footfalls (each foot stands flat where the clip's does), and the same slope before the first
  const phase = t => { if (t <= td[0]) return FLAT[first] + rate * (t - td[0]); let k = 0; while (k < td.length - 1 && td[k + 1] <= t) k++;
    return FLAT[first] + (CLIP.T / 2) * (k + (t - td[k]) / (k < td.length - 1 ? td[k + 1] - td[k] : K.period)); };
  const w = t => sm((t - (tWalk - 0.08)) / K.fade);
  // WHERE THE BODY IS. In the turn: the middle of its feet (gait.js: averaged over a step). In the walk that would lurch: with both feet down for a quarter of every
  // step the middle of the feet stands still and then runs (0.43 to 1.46 m/s, measured). So from the walk's first step the body travels on a curve of its own: at
  // each footfall it is midway between its feet (a quarter of a step on as the first, half step lands; a whole step on at every one after), a monotone cubic through
  // those instants: it gathers way over its first two steps and then goes at one even speed.
  const knots = [[tWalk - 0.16, 0], [td[0], 0.27 * K.step]]; for (let k = 1; k < td.length; k++) knots.push([td[k], k * K.step]);
  const along = pchip(knots), vEnd = K.step / K.period, tLast = td[td.length - 1], go = t => (t <= tLast ? along(t) : (td.length - 1) * K.step + vEnd * (t - tLast));
  const root = t => { if (t <= tWalk - 0.5) return G.root(t); const s0 = go(t), b = { x: C1.x + s0 * h[0], z: C1.z + s0 * h[1], yaw: heading }; if (t >= tWalk - 0.3) return b;
    const a = G.root(t), u = sm((t - (tWalk - 0.5)) / 0.2); return { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), yaw: a.yaw + wrap(b.yaw - a.yaw) * u }; };
  // its weight in the turn: over the foot that stays down while the other steps round (it goes there before that foot lifts, and comes back as it lands)
  const turns = [[tPivot, t1, first], [tPivot + K.turn.gap, t2, second]];
  const shift = t => { let s = 0; for (const [a, b, f] of turns) s += -sg(f) * sm((t - (a - 0.26)) / 0.3) * (1 - sm((t - (b - 0.16)) / 0.34)); return s; };
  const dist = t => { const R = root(t); return (R.x - C.x) * h[0] + (R.z - C.z) * h[1] - 0.02 * (f0[0] * h[0] + f0[1] * h[1]); };
  return { G, K, phase, w, shift, dist, root, speed: t => (dist(t + 0.02) - dist(t - 0.02)) / 0.04, turns, first, tPivot, tWalk, tTurned: t2, C, C1, heading, yaw0, rate, steps: G.steps };
}
/** Seconds from the walk's first foot leaving the floor until the body is `dist` metres from where it stood (the turn is long over by then). */
export function exitTime(dist, o = {}) { const P = planExit({ stand: [0, 0], yaw0: Math.PI / 2, heading: 0, tPivot: -4, tWalk: 0, o }); let a = 0.5, b = 12;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (P.dist(m) < dist) a = m; else b = m; } return (a + b) / 2; }

/** The clip's own numbers, measured once on the rig (every android carries the same clip): means of the pelvis' sway, turn and list, of the shoulders' turn and
 *  list, of each arm's swing; the highest the pelvis rides. */
let CD = null;
function clipData(rig) { if (CD) return CD; const b = rig.bones, N = 64, S = { hx: [], hy: [], yaw: [], roll: [], cyaw: [], croll: [], swL: [], swR: [] };
  for (let i = 0; i < N; i++) { rig.sampleClip('walk', CLIP.T * i / N, { inPlace: true }); const hp = rig.cp(b.Hips, _v); S.hx.push(hp.x); S.hy.push(hp.y);
    _e.setFromQuaternion(rig.cq(b.Hips, _q), 'YXZ'); S.yaw.push(_e.y); S.roll.push(-_e.z); _e.setFromQuaternion(rig.cq(b.Spine2, _q), 'YXZ'); S.cyaw.push(_e.y); S.croll.push(-_e.z);
    for (const [k, Sd] of [['swL', 'Left'], ['swR', 'Right']]) { const sh = rig.cp(b[Sd + 'Arm'], V()), wr = rig.cp(b[Sd + 'Hand'], _w); S[k].push(Math.atan2(wr.z - sh.z, sh.y - wr.y)); } }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  CD = { hxMean: mean(S.hx), hyMax: Math.max(...S.hy), hyMin: Math.min(...S.hy), yawMean: mean(S.yaw), rollMean: mean(S.roll), cyawMean: mean(S.cyaw), crollMean: mean(S.croll), swMean: { L: mean(S.swL), R: mean(S.swR) },
    yawAmp: (Math.max(...S.yaw) - Math.min(...S.yaw)) / DEG, rollAmp: (Math.max(...S.roll) - Math.min(...S.roll)) / DEG, swayAmp: Math.max(...S.hx) - Math.min(...S.hx), swAmp: { L: (Math.max(...S.swL) - Math.min(...S.swL)) / DEG, R: (Math.max(...S.swR) - Math.min(...S.swR)) / DEG } };
  return CD; }
export const clipNumbers = rig => clipData(rig);

const snaps = new WeakMap();
/** The whole body at scene time t (the rig's root is placed here too). Returns { R: where the body is (the plan's metres), w, fl, fr, legs }. */
export function poseExit(rig, t, P, d = {}) {
  const K = P.K, G = P.G, O = d.origin || [0, 0, 0], R = P.root(t), w = P.w(t), b = rig.bones, root = rig.root, C = clipData(rig);
  const world = f => ({ ...f, p: [f.p[0] + O[0], f.p[1] + O[2]] }), fl = world(G.foot('L', t)), fr = world(G.foot('R', t));
  root.position.set(R.x + O[0], O[1], R.z + O[2]); root.rotation.set(0, R.yaw, 0); root.updateMatrixWorld(true);
  const lookC = rig.worldToChar(_v.set(...(d.look || [0, 1.6, 3]))).toArray(), sh = (P.shift(t) + (d.shift0 || 0)) * (1 - w);
  // standing (the turn, the look back): the film's standing pose, its weight going over the foot that stays down, its shoulders answering
  const Sp = standingPose({ look: lookC, lookWeight: 0, lean: (d.lean ?? 2) + (d.leanAdd || 0), hunch: d.hunch ?? 0.15, twist: d.twist || 0, side: (d.side || 0) + EXIT.shift.side * sh, headRoll: d.headRoll || 0, hipsX: EXIT.shift.x * sh, hipsZ: 0.02,
    hipsY: 1.037 - 0.006 * Math.abs(sh) - (d.sink || 0), fingersL: d.hand || null, fingersR: d.hand || null });
  delete Sp.legL; delete Sp.legR; delete Sp.look; Sp.hips.roll = EXIT.shift.roll * sh; Sp.armL = { hang: 1, swing: 0, out: d.hangOut ?? 14, pronate: d.hangPronate ?? 22 }; Sp.armR = { hang: 1, swing: 0, out: d.hangOut ?? 14, pronate: d.hangPronate ?? 22 };
  rig.apply(Sp);
  if (w > 0.002) {      // walking: the clip, whole; then what this figure does not do at this pace is taken out of it
    let S = snaps.get(rig); if (!S) snaps.set(rig, (S = { a: null, b: null })); S.a = rig.snapshot(S.a || undefined);
    rig.sampleClip('walk', P.phase(t), { inPlace: true });
    const hp = rig.cp(b.Hips, _v), hx = hp.x, hy = hp.y; _e.setFromQuaternion(rig.cq(b.Hips, _q), 'YXZ'); const hyaw = _e.y, hroll = -_e.z, hpitch = _e.x;
    _e.setFromQuaternion(rig.cq(b.Spine2, _q), 'YXZ'); const cyaw = _e.y, croll = -_e.z, cpitch = _e.x, swing = {};
    for (const [k, Sd] of [['L', 'Left'], ['R', 'Right']]) { const s0 = rig.cp(b[Sd + 'Arm'], V()), wr = rig.cp(b[Sd + 'Hand'], _w); swing[k] = (Math.atan2(wr.z - s0.z, s0.y - wr.y) - C.swMean[k]) / DEG; }
    const lean = K.lean, hunch = K.hunch;
    rig.apply({ hips: { pos: [K.sway * (hx - C.hxMean), K.top - K.fall * (C.hyMax - hy), HIPS_Z], yaw: K.yaw * (hyaw - C.yawMean) / DEG, pitch: hpitch / DEG * 0.5 + lean * 0.3 - 4 * hunch, roll: K.roll * (hroll - C.rollMean) / DEG } });
    { const tq = _q.setFromEuler(_e.set(cpitch * 0.5 + (lean + 14 * hunch) * DEG, K.chestYaw * (cyaw - C.cyawMean) + (d.twist || 0) * DEG, -(K.chestRoll * (croll - C.crollMean) + (d.side || 0) * DEG), 'YXZ'));
      const rel = _q2.copy(rig.cq(b.Hips, _q3)).invert().multiply(tq), third = _q3.copy(ID).slerp(rel, 1 / 3); b.Spine.quaternion.copy(third); b.Spine1.quaternion.copy(third); b.Spine2.quaternion.copy(third); }
    const fing = mixHand(HAND.relaxed, HAND.rest, 0.4), arm = k => hangingArm(K.arm.k * swing[k] + K.arm.fwd, K.arm.out, K.arm.bend);
    rig.apply({ clavL: { fwd: 8 * hunch, up: 0 }, clavR: { fwd: 8 * hunch, up: 0 }, handL: fing, handR: fing, armL: arm('L'), armR: arm('R') });
    if (w < 0.999) { S.b = rig.snapshot(S.b || undefined); rig.mix(S.a, S.b, w); } }
  // the legs: each ankle where the plan has it (the pelvis comes down only if a leg would be overstretched)
  const legs = solveLegs(rig, 1, fl, fr, R.yaw, { stretch: 0.9985 });
  rig.lookAt(_v.set(...lookC), { weight: d.lookWeight ?? 1, neckShare: 0.4, neckPitch: 8 * (d.hunch ?? 0.15) * (1 - w), limitYaw: d.limitYaw ?? 80, roll: d.headRoll || 0 });
  return { R, w, fl, fr, legs, shift: sh };
}
