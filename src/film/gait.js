// gait.js: walking, turning and stepping from footprints. A figure's legs are given as a list of footfalls (which foot leaves the floor when, where it comes
//   down, and when); everything else follows from that list as a pure function of time: where each foot is (planted: it does not move; swinging: along the walk
//   clip's own swing, measured on assets/characters/Xbot.glb), where the body is (the feet's midpoint, averaged over one step, so it travels evenly and sets off and
//   stops without a jerk), which way it faces (the mean of the feet's headings), how far through the walk clip its arms and trunk are, and how much of the clip
//   shows at all. Because a planted foot is held at one world point by inverse kinematics, nothing can slide: not in a turn, not when it sets off, not when it stops.
//
//   import { makeGait, makePath, solveLegs, FOOT } from '/src/film/gait.js';
//   const g = makeGait({ x, z, yaw }, { s: 1.06 });                      // standing at x, z (world metres), facing yaw (three.js: it faces (sin yaw, cos yaw)); s = the figure's scale
//   let t = g.walk(2.0, [['l', 1.4], ['a', -Math.PI / 2, 0.35], ['l', 0.2]], { step: 0.62, period: 0.52 });      // from where it stands: 1.4 m ahead, a quarter turn to its right, 0.2 m; returns when it is at rest again
//   t = g.pivot(t + 1, yaw1);  g.step(t + 2, 'L', { x, z, yaw });        // a turn on the spot (each foot steps round once); one footfall wherever it is wanted
//   g.walk(9, [['l', 30]], { stop: false });                             // keeps walking (no closing step)
//   const G = g.build();
//   G.root(t) -> { x, z, yaw }      G.foot('L' | 'R', t) -> { p: [x, z] floor point under the ankle, yaw, pitch (deg, toes down +), up (m the ankle is above its standing height),
//                                                              fwd (m the ankle is ahead of p along the foot), toe (deg the toes are bent back), sup (1 planted .. 0 swinging), u }
//   G.phase(t) -> seconds into the walk clip (for rig.sampleClip('walk', phase))      G.walkW(t) -> 0..1 how much of the clip's trunk and arms to mix in
//   G.steps -> [{ t, foot, x, z }] every touchdown, for sound      G.end -> { x, z, yaw } where it stands at last
//   solveLegs(rig, s, G.foot('L', t), G.foot('R', t), rootYaw) after the trunk has been posed: lowers the pelvis until both legs reach, then places both legs, feet and toes.
// Path segments: ['l', metres] straight on, ['a', radians (+ = to its left), radius] an arc.
import * as THREE from 'three';

const DEG = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
/** The foot of the X Bot (metres at scale 1): ankle above the sole, the ball (ToeBase joint) below and ahead of the ankle, the heel behind it; hip to ankle at full stretch. */
export const FOOT = { ankle: 0.0876, ballDown: 0.0873, ballFwd: 0.1071, heelBack: 0.0506, leg: 0.889 };
/** The walk clip: 0.9667 s for two steps of 0.758 m at 1.5685 m/s. Its right foot swings from 0.272 s to 0.755 s into the clip, its left from 0.755 s on. */
export const CLIP = { T: 0.9666666388511658, step: 0.758, v: 1.5685, swingR: 0.272, swingL: 0.755 };
// One swing of the clip's foot, from the instant its ball leaves the floor (u = 0) to the instant it stands flat again (u = 1), measured on the left foot (phases 0.755 to 1.285 s):
// how far along the way from lift-off to landing the ankle is, how high it is above its standing height (m), and the foot's pitch (degrees, toes down +).
const SW_U = [0, 0.0425, 0.085, 0.148, 0.21, 0.274, 0.337, 0.4, 0.462, 0.525, 0.588, 0.651, 0.714, 0.777, 0.84, 0.903, 0.965, 1.0];
const SW_H = [0, 0.0137, 0.0302, 0.0725, 0.1313, 0.2016, 0.2854, 0.3737, 0.4775, 0.5836, 0.6930, 0.7981, 0.8862, 0.9464, 0.9801, 0.9944, 0.9979, 1.0];
const SW_DY = [0.055, 0.072, 0.095, 0.141, 0.172, 0.178, 0.164, 0.136, 0.099, 0.063, 0.039, 0.034, 0.041, 0.044, 0.037, 0.020, 0.008, 0.004];
const SW_P = [36, 45, 55, 69, 73.6, 67, 55, 42.8, 28.6, 15.4, 2.5, -9.8, -20.5, -27.5, -27.3, -19.3, -9, -4];
function tab(T, u) { u = clamp(u); let i = 0; while (i < SW_U.length - 2 && SW_U[i + 1] < u) i++; const u0 = SW_U[i], u1 = SW_U[i + 1], h = u1 - u0, x = (u - u0) / h;      // cubic Hermite through the table
  const m0 = i > 0 ? (T[i + 1] - T[i - 1]) / (u1 - SW_U[i - 1]) : (T[1] - T[0]) / h, m1 = i < SW_U.length - 2 ? (T[i + 2] - T[i]) / (SW_U[i + 2] - u0) : (T[i + 1] - T[i]) / h, x2 = x * x, x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * T[i] + (x3 - 2 * x2 + x) * h * m0 + (-2 * x3 + 3 * x2) * T[i + 1] + (x3 - x2) * h * m1; }
const HEEL_OFF = 36, STRIKE = -4, HO_T = 0.3, FLAT_T = 0.04;      // degrees of heel-off as the ball leaves; toes up as the heel lands; seconds over which the heel rises, and in which the foot flattens
const heelOff = tau => (tau >= HO_T ? 0 : 32 * Math.exp(-tau / 0.042) + 4 * (1 - tau / HO_T));      // tau = seconds before lift-off (as the clip's foot does it)
/** Where the ankle is, relative to the floor point under a flat foot's ankle, when the foot is pitched: about its ball (toes down, +) or about its heel (toes up, -). [forward, up], metres at scale 1. */
function pitched(deg) { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG); return deg >= 0 ? [FOOT.ballFwd * (1 - c) + FOOT.ballDown * s, FOOT.ballDown * (c - 1) + FOOT.ballFwd * s] : [-FOOT.heelBack * (1 - c) + FOOT.ankle * s, FOOT.ankle * (c - 1) - FOOT.heelBack * s]; }

/** segs -> { total, at(d) -> { x, z, yaw } }. From (x0, z0) facing yaw0. */
export function makePath(x0, z0, yaw0, segs) { const P = []; let x = x0, z = z0, yaw = yaw0, s = 0;
  for (const g of segs) { if (g[0] === 'l') { P.push({ s, x, z, yaw, k: 0 }); x += Math.sin(yaw) * g[1]; z += Math.cos(yaw) * g[1]; s += g[1]; }
    else { const y1 = yaw + g[1], sg = Math.sign(g[1]); P.push({ s, x, z, yaw, k: sg / g[2] }); x += sg * g[2] * (Math.cos(yaw) - Math.cos(y1)); z += sg * g[2] * (Math.sin(y1) - Math.sin(yaw)); yaw = y1; s += Math.abs(g[1]) * g[2]; } }
  return { total: s, end: { x, z, yaw }, at: d => { let g = P[0]; for (const q of P) if (d >= q.s) g = q; const u = Math.max(0, d - g.s); if (!g.k) return { x: g.x + Math.sin(g.yaw) * u, z: g.z + Math.cos(g.yaw) * u, yaw: g.yaw };
      const y1 = g.yaw + g.k * u, R = 1 / Math.abs(g.k), sg = Math.sign(g.k); return { x: g.x + sg * R * (Math.cos(g.yaw) - Math.cos(y1)), z: g.z + sg * R * (Math.sin(y1) - Math.sin(g.yaw)), yaw: y1 }; } }; }

/** A path of [arc, line, arc] (radius r) from st = { x, z, yaw } that ends exactly at to = { x, z, yaw }: for walking up to a place and standing there turned as wanted. */
export function pathTo(st, to, r = 0.9) {
  const end = (a, L) => makePath(st.x, st.z, st.yaw, [['a', a, r], ['l', L], ['a', wrap(to.yaw - st.yaw - a), r]]).end;
  let a = wrap(Math.atan2(to.x - st.x, to.z - st.z) - st.yaw) * 0.8, L = Math.max(0.05, Math.hypot(to.x - st.x, to.z - st.z) - r);
  for (let i = 0; i < 14; i++) { const e = end(a, L), ex = to.x - e.x, ez = to.z - e.z; if (Math.hypot(ex, ez) < 1e-5) break; const h = 1e-4, ea = end(a + h, L), el = end(a, L + h);
    const J = [[(ea.x - e.x) / h, (el.x - e.x) / h], [(ea.z - e.z) / h, (el.z - e.z) / h]], det = J[0][0] * J[1][1] - J[0][1] * J[1][0]; if (Math.abs(det) < 1e-9) break;
    a += clamp((ex * J[1][1] - ez * J[0][1]) / det, -0.4, 0.4); L = Math.max(0.01, L + clamp((J[0][0] * ez - J[1][0] * ex) / det, -0.5, 0.5)); }
  return [['a', a, r], ['l', L], ['a', wrap(to.yaw - st.yaw - a), r]];
}

export function makeGait(start, o = {}) {
  const s = o.s ?? 1, spread = (o.spread ?? 0.092) * s, side = (o.side ?? 0.066) * s, toe = (o.toeOut ?? 7) * DEG, SG = { L: 1, R: -1 };
  const beside = (x, z, yaw, sg, half) => [x + Math.cos(yaw) * sg * half, z - Math.sin(yaw) * sg * half];      // a point `half` to its left (sg +1) or right (-1) of x, z
  const feet = { L: [{ t0: -1e9, t1: 1e9, p: beside(start.x, start.z, start.yaw, 1, spread), yaw: start.yaw + toe, ks: 0, lift: 0 }], R: [{ t0: -1e9, t1: 1e9, p: beside(start.x, start.z, start.yaw, -1, spread), yaw: start.yaw - toe, ks: 0, lift: 0 }] };
  const moves = [], steps = []; let busy = -1e9;
  const last = f => feet[f][feet[f].length - 1];
  const here = () => { const l = last('L'), r = last('R'), yl = l.yaw - toe, yaw = yl + wrap(r.yaw + toe - yl) / 2; return { x: (l.p[0] + r.p[0]) / 2, z: (l.p[1] + r.p[1]) / 2, yaw }; };
  /** One footfall: foot f leaves the floor at tLift and stands at p (x, z), heading yaw (the body's heading there; the toe-out is added), from tDown. lift: least clearance in mid swing (m). */
  function fall(f, tLift, tDown, p, yaw, { lift = 0.03, ks = null } = {}) { const a = last(f); if (tLift < a.t0 - 1e-6) throw new Error(`gait: foot ${f} is asked to leave the floor at ${tLift.toFixed(2)} before it has landed (${a.t0.toFixed(2)})`);
    a.t1 = tLift; const dx = p[0] - a.p[0], dz = p[1] - a.p[1], along = dx * Math.sin(yaw) + dz * Math.cos(yaw), len = Math.hypot(dx, dz);
    const b = { t0: tDown, t1: 1e9, p: p.slice(), yaw: yaw + SG[f] * toe, len, ks: ks ?? clamp(along / (CLIP.step * 2 * s) * 1.0, 0, 1.1), lift: lift * s }; feet[f].push(b); steps.push({ t: tDown, foot: f, x: p[0], z: p[1], len }); busy = Math.max(busy, tDown); return b; }
  const api = {
    feet, moves, steps, here, fall,
    /** Walk along a path from where it stands. o: step (m, the length of one step at scale 1: 0.62), period (s between footfalls: 0.52), swing (s a foot is in the air: 0.44), first ('R' | 'L': default the
     *  foot on the inside of the first bend, else the right), stop (true: a closing step brings the feet together at the end; false: it walks on), w (how much of the walk clip shows: 0..1, default by step length).
     *  Returns the time at which the last foot is down. */
    walk(t0, segs, o2 = {}) { const st = here(), path = Array.isArray(segs) ? makePath(st.x, st.z, st.yaw, segs) : segs, D = path.total, L0 = (o2.step ?? 0.62) * s, Ts = o2.period ?? 0.52, Tsw = o2.swing ?? Math.min(0.44, Ts - 0.06), stop = o2.stop !== false;
      const bend = Array.isArray(segs) ? segs.find(g => g[0] === 'a') : null; let f = o2.first || (bend ? (bend[1] > 0 ? 'L' : 'R') : 'R');
      // where the footfalls land along the path: half a step first, whole steps after, and (if it stops) the last two side by side at the end
      const n = Math.max(1, Math.round((D - 0.5 * L0) / L0) + 1), L = stop ? D / (n - 0.5) : L0, S = []; for (let k = 0; k < n; k++) S.push(stop ? Math.min(D, L * (k + 0.5)) : L * (k + 0.5)); if (stop) { S[n - 1] = D; S.push(D); } else while (S[S.length - 1] + L < D) S.push(S[S.length - 1] + L);
      const mv = { a: t0, first: f, Ts, Tsw, n: S.length, lifts: [], ks: clamp(L / (CLIP.step * s)), w: o2.w ?? null, stop }; let t = t0;
      S.forEach((d, k) => { const q = path.at(d), closing = stop && k >= S.length - 2, half = closing ? spread : side, p = beside(q.x, q.z, q.yaw, SG[f], half), sw = k === 0 ? Tsw * 1.06 : Tsw;
        fall(f, t, t + sw, p, q.yaw, { lift: 0.03 }); mv.lifts.push([t, t + sw, f]); t += k === 0 ? Ts * 1.04 : Ts; f = f === 'L' ? 'R' : 'L'; });
      mv.b = mv.lifts[mv.lifts.length - 1][1]; if (mv.w === null) mv.w = S.length >= 3 ? clamp(0.35 + 0.75 * mv.ks) : 0.25 * mv.ks; moves.push(mv); return mv.b; },
    /** Turn on the spot to face yaw1: the foot on the side of the turn steps round, then the other (a turn of more than 100 degrees is made in two halves). Returns when it is done. */
    pivot(t0, yaw1, o2 = {}) { const st = here(), d = wrap(yaw1 - st.yaw), parts = Math.abs(d) > 100 * DEG ? 2 : 1, Tsw = o2.swing ?? 0.34, Ts = o2.period ?? 0.40; let t = t0, f = o2.first || (d > 0 ? 'L' : 'R');
      for (let k = 1; k <= parts; k++) { const yaw = st.yaw + d * k / parts; for (let j = 0; j < 2; j++) { fall(f, t, t + Tsw, beside(o2.x ?? st.x, o2.z ?? st.z, yaw, SG[f], spread), yaw, { lift: o2.lift ?? 0.035, ks: 0 }); t += j === 0 ? Ts : Tsw; f = f === 'L' ? 'R' : 'L'; } t += Ts - Tsw; }
      return t - (Ts - Tsw); },
    /** One footfall: foot f to to = { x, z, yaw } (the place of that foot's own ankle, and the body's heading there), in the air for swing s. */
    step(t0, f, to, o2 = {}) { const sw = o2.swing ?? 0.32; fall(f, t0, t0 + sw, [to.x, to.z], to.yaw, { lift: o2.lift ?? 0.03, ks: o2.ks ?? null }); return t0 + sw; },
    /** Both feet to stand side by side at to = { x, z, yaw }: the one that is further off first. */
    gather(t0, to, o2 = {}) { const sw = o2.swing ?? 0.34, Ts = o2.period ?? 0.42, pl = beside(to.x, to.z, to.yaw, 1, spread), pr = beside(to.x, to.z, to.yaw, -1, spread), dl = Math.hypot(pl[0] - last('L').p[0], pl[1] - last('L').p[1]), dr = Math.hypot(pr[0] - last('R').p[0], pr[1] - last('R').p[1]);
      const f = o2.first || (dl > dr ? 'L' : 'R'), g = f === 'L' ? 'R' : 'L'; fall(f, t0, t0 + sw, f === 'L' ? pl : pr, to.yaw, { lift: o2.lift ?? 0.035, ks: o2.ks ?? null }); fall(g, t0 + Ts, t0 + Ts + sw, g === 'L' ? pl : pr, to.yaw, { lift: o2.lift ?? 0.035, ks: o2.ks ?? null }); return t0 + Ts + sw; },
    build() {
      const foot = (f, t) => { const P = feet[f]; let i = P.length - 1; while (i > 0 && P[i].t0 > t) i--; const a = P[i];
        if (t <= a.t1 || i === P.length - 1) {                                                           // planted
          const b = P[i + 1], age = t - a.t0, tau = a.t1 - t; let pitch = 0;
          if (a.ks > 0 && age < FLAT_T) pitch = STRIKE * a.ks * (1 - age / FLAT_T); else if (b && b.ks > 0 && tau < HO_T) pitch = heelOff(tau) * b.ks;
          const [fw, up] = pitched(pitch); return { p: a.p, yaw: a.yaw, pitch, fwd: fw * s, up: up * s, toe: Math.max(0, pitch), sup: 1, u: 0 }; }
        const b = P[i + 1], u = clamp((t - a.t1) / (b.t0 - a.t1)), ks = b.ks, h = tab(SW_H, u), e = sm(u);
        const [f0, u0] = pitched(HEEL_OFF * ks), [f1, u1] = pitched(STRIKE * ks), fa = [Math.sin(a.yaw), Math.cos(a.yaw)], fb = [Math.sin(b.yaw), Math.cos(b.yaw)];
        const A = [a.p[0] + fa[0] * f0 * s, a.p[1] + fa[1] * f0 * s], B = [b.p[0] + fb[0] * f1 * s, b.p[1] + fb[1] * f1 * s], yaw = a.yaw + wrap(b.yaw - a.yaw) * sm((u - 0.1) / 0.75);
        const up = (tab(SW_DY, u) * ks + (u0 - SW_DY[0] * ks) * (1 - sm(u / 0.25)) + (u1 - SW_DY[SW_DY.length - 1] * ks) * sm((u - 0.8) / 0.2)) * s + b.lift * Math.sin(Math.PI * u) ** 2 * (1 - clamp(ks));
        const pitch = tab(SW_P, u) * ks; return { p: [lerp(A[0], B[0], h), lerp(A[1], B[1], h)], yaw, pitch, fwd: 0, up, toe: Math.max(0, pitch) * (1 - sm(u / 0.2)), sup: 0, u, flat: [lerp(a.p[0], b.p[0], e), lerp(a.p[1], b.p[1], e)] }; };
      // the body: the midpoint of the feet and the mean of their headings, averaged over one step
      const W = o.window ?? 0.56, N = 9, wts = []; let ws = 0; for (let k = 0; k < N; k++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (k + 0.5) / N); wts.push(w); ws += w; }
      const root = t => { let x = 0, z = 0, sy = 0, cy = 0; for (let k = 0; k < N; k++) { const tt = t + ((k + 0.5) / N - 0.5) * W, l = foot('L', tt), r = foot('R', tt), w = wts[k] / ws, pl = l.flat || l.p, pr = r.flat || r.p;
          x += w * (pl[0] + pr[0]) / 2; z += w * (pl[1] + pr[1]) / 2; const yl = l.yaw - toe, ym = yl + wrap(r.yaw + toe - yl) / 2; sy += w * Math.sin(ym); cy += w * Math.cos(ym); } return { x, z, yaw: Math.atan2(sy, cy) }; };
      // the walk clip: where in it the trunk and arms are, and how much of it shows
      const phase = t => { let ph = CLIP.swingR; for (const m of moves) { if (t < m.a) break; const base = m.first === 'R' ? CLIP.swingR : CLIP.swingL; let k = 0; while (k < m.lifts.length - 1 && m.lifts[k + 1][0] <= t) k++; const [a, b] = m.lifts[k]; ph = base + (CLIP.T / 2) * (k + clamp((t - a) / (b - a))); } return ph; };
      const walkW = t => { let w = 0; for (const m of moves) { if (!(m.w > 0)) continue; const fi = 0.38, fo = m.stop ? 0.42 : 0, a = sm((t - m.a + 0.04) / fi), e = m.stop ? 1 - sm((t - (m.b - 0.22)) / fo) : 1; w = Math.max(w, m.w * a * e); } return w; };
      /** How far and how fast the body is travelling (m/s along its heading), by a finite difference: for the eyes of a camera or a check. */
      const speed = t => { const a = root(t - 0.02), b = root(t + 0.02); return Math.hypot(b.x - a.x, b.z - a.z) / 0.04; };
      return { foot, root, phase, walkW, speed, steps: steps.slice().sort((p, q) => p.t - q.t), end: here(), feet, moves, s, toe };
    },
  };
  return api;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _h = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), X = new THREE.Vector3(1, 0, 0);
/** Place both legs. The trunk must be posed and rig.root placed (position, yaw, scale s). fl, fr: G.foot('L' | 'R', t). The pelvis is lowered until both hips are within reach of their ankles.
 *  Returns { drop (m the pelvis was lowered), reachL, reachR (m by which an ankle could still not be reached: 0) }. */
export function solveLegs(rig, s, fl, fr, rootYaw, o = {}) {
  const b = rig.bones, maxLen = FOOT.leg * s * (o.stretch ?? 0.992), T = {}, out = { drop: 0 };
  for (const [S, f] of [['Left', fl], ['Right', fr]]) { const sn = Math.sin(f.yaw), cs = Math.cos(f.yaw); T[S] = { f, ankle: new THREE.Vector3(f.p[0] + sn * f.fwd, FOOT.ankle * s + f.up, f.p[1] + cs * f.fwd) }; }
  // the pelvis: as high as the trunk's pose has it, unless a leg would be overstretched
  let drop = 0; for (const S of ['Left', 'Right']) { const H = rig.worldPos(S + 'UpLeg', _h), A = T[S].ankle, dh = Math.hypot(H.x - A.x, H.z - A.z), dv = H.y - A.y; if (dh < maxLen) drop = Math.max(drop, dv - Math.sqrt(maxLen * maxLen - dh * dh)); else drop = Math.max(drop, dv - 0.25 * s); }
  if (drop > 1e-5) { const hp = rig.cp(b.Hips, _p); hp.y -= drop / s; b.Hips.position.copy(hp).sub(rig.armature.position).applyQuaternion(_q.copy(rig.armature.quaternion).invert()).divideScalar(rig.unit); out.drop = drop; }
  for (const S of ['Left', 'Right']) { const side = S[0], sg = side === 'L' ? 1 : -1, { f, ankle } = T[S], rel = wrap(f.yaw - rootYaw);
    // the knee points where the foot points, a little outwards, and forward of the hip
    const ky = rootYaw + rel * 0.75 + sg * 0.10, pole = _b.set(Math.sin(ky), o.poleY ?? 0.05, Math.cos(ky));      // v11 owner18 end4: o.poleY (default 0.05, as it was): how far UP the knee is aimed. A leg that lies out ahead of the hip (a body dragged on its heels) runs nearly along a level pole: the knee's side was then decided by the two small sideways terms, and the thigh was turned 45 to 59 degrees about its own length (the pinched, flickering thigh of `out_dark`)
    out['reach' + side] = rig.ikLeg(side, _a.copy(ankle), pole) * s;
    rig.setCQ(b[S + 'Foot'], _q.setFromEuler(_e.set(f.pitch * DEG, rel, 0, 'YXZ'))); b[S + 'ToeBase'].quaternion.setFromAxisAngle(X, -f.toe * DEG); }
  return out;
}
