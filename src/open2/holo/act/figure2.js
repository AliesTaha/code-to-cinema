// act/figure2.js (v11 holofigB, 1 Dec 2026). THE RIVAL FIGURE: A BODY OF LIGHT WITH ANATOMY OF ITS OWN. Chosen by `?k={"holo":{"fig":2}}` (act.js); the default is act/mannequin.js.
// (the owner, 1 Dec: "should be more than a stickman figure. more complex and mysterious"; "We want a much higher-quality hologram".)
// NOT SURFACE DOTS: about 3 900 fine FILAMENTS OF LIGHT (ribbons a few centimetres wide, 210 000 pieces) that leave ONE CORE in the chest and flow along a human form:
//   THE TRUNK    spokes from the core out to the ribcage, then along its surface, up over the trapezius into the neck or down past the waist to the hips; bundled, in two
//                families of opposite twist, so they cross like woven thread; a quarter of them run deeper inside (the volume is seen through the gaps: the night shows)
//   THE ARMS     from the core through the shoulder and down the arm in twisted bundles (muscle fibre), closing to a point at the hand's end
//   THE HEAD     up the neck and over the skull as two cages of meridians, an outer and an inner that turn slowly against each other; at the crown they open a little and fade
//   THE HEART    a few rings round the core
// ALIVE: beads of brighter light ride every filament outwards (the ribbon swells where a bead is); THE VOICE TRAVELS: the loudness of the last second is laid along each
// filament from the core to its end (uMHist), so each syllable leaves the chest and arrives in the hands and the head; the head inclines with it; the whole form breathes
// and sways; fine dust is shed from the surface and falls. No face, no hair, nothing behind the head. (v11 holobody: it has HANDS now, a palm and five fingers each, and muscle: see armXS, hand, pec.)
// SAME INTERFACE, PLACE, SCALE, POSE AND TIMING AS act/mannequin.js: voiceAt, createMannequin(P, { count, level }) -> { mesh, lines, glow, U, count, lattice, update(h, B, still), setWind }.
// (`lines` here is the points' mesh: the core, the dust, the nodes.) The arm's axis, the burst and the arm's letting go are the mannequin's own formulas.
import * as THREE from 'three';
import { LATE } from '../../late.js';
import { VOICE_ENV } from '../voice_env.js';
import { MAN_O, MAN_SH, ARM_LEN, ARM, RUN, runS, manWorld } from './score.js';
import { createSkullEye } from './skulleye.js';      // v11 holofigE: the Eye in the skull
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const cl = x => Math.min(1, Math.max(0, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
/** the voice's loudness 0 .. 1 at the clip's still s (a real number) */
export const voiceAt = s => { const x = Math.max(0, Math.min(VOICE_ENV.length - 1.001, s * 2)), i = Math.floor(x), f = x - i; return (VOICE_ENV[i] * (1 - f) + VOICE_ENV[i + 1] * f) / 99; };
// THE FORM (the mannequin's metres: x to the viewer's right, y up, z to the eye point; the origin is the head's middle). The trunk: [y, half width, half depth]; an arm: [metres from the shoulder, radius]
const TORA = [[-6.5, 3.5, 3.9], [-8.6, 3.9, 4.0], [-10.2, 6.4, 4.2], [-12.0, 10.4, 4.6], [-13.4, 12.9, 5.0], [-15.2, 14.3, 5.5], [-18, 15.0, 6.9], [-23, 14.0, 7.4], [-27, 12.4, 7.0], [-31, 10.6, 6.3], [-36, 9.3, 5.6], [-41, 8.6, 5.0], [-45, 6.4, 4.2], [-50, 4.2, 3.0]].reverse();      /* v11 holobody: the back's V: the ribcage narrows to a waist (was 14.2 at -23, 12.0 at -30, 10.6 at -36, 8.8 at -41) */      /* v11 holofigC: a shorter, thicker neck; below the waist the trunk gathers into a column that pours down */
const HANDK = 1.2, WRIST = 37 - 10.7 * 1.2, WRC = -0.48;      /* v11 holobody: the wrist (metres from the shoulder) and its middle's offset across the hand */
const ARMP = [[-0.9, 2.3], [0, 2.9], [3, 3.0], [7, 2.75], [10.5, 2.5], [13, 2.2], [14.2, 2.05], [15.7, 2.25], [17.3, 2.45], [20, 2.05], [22.4, 1.6], [WRIST, 1.4], [27.4, 2.6], [30.2, 2.7], [33.5, 1.1], [ARM_LEN, 0.3]];      /* v11 holobody: the arm's BONE line: an elbow at 14.2, a wrist at 24.2, then the hand's envelope; the muscles are laid on it by armXS below (was a tube closing to a point) */
const HEADP = [[-10.6, 3.9], [-7.6, 3.9], [-6.0, 4.7], [-3.0, 5.8], [0.8, 6.25]];      /* v11 holofigC: a skull's proportions: a jaw and chin nearly as wide as the cheek, a short neck (it was pinched at the jaw) */
const prof = (T, x) => { if (x <= T[0][0]) return T[0]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const u = (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0]), e = u * u * (3 - 2 * u); return T[i].map((v, k) => T[i - 1][k] + (v - T[i - 1][k]) * e); } return T[T.length - 1]; };
const CORE = [0, -21, 0.6];
/** v11 holofigC: THE FORM'S TABLES, for whoever must land on its lines (act/lift.js). TORA ascends in y. The head above y 0.8 is the round top: r = 6.25 cos(th), y = 0.8 + 6.6 sin(th); below it HEADP x (0.8 + 0.2 smoothstep(-10.6, -8.1, y)); the head's x is then x 0.86 */
export const FORM = { TORA, ARMP, HEADP, CORE, headTop: { y0: 0.8, ry: 6.6, r: 6.25, neckRamp: [0.8, 0.2], xScale: 0.86 }, armFrom: -0.9, bundles: { trunk: 38, arm: 9, head: 27, headInner: 17 }, twist: { trunk: 0.75, arm: 1.5, head: 0.7, headInner: 1.2 }, hand: { wrist: WRIST, knuckle: 37 - 5.7 * HANDK, scale: HANDK, indexTip: [0, ARM_LEN, 0] } /* v11 holobody: (arm frame: the pointing index ends ON the arm's axis at its old tip) */ };
/** v11 holobody2: THE FIGURE'S TURN about its own vertical (radians; + = its chest to the viewer's right). Shared with act/lift.js (the stream lands on the turned figure). `holo.f2Yaw` (degrees) sets it. */
export const FIG_YAW = { value: 18 * Math.PI / 180 };      /* (12 and 18 were rendered side by side: 18 is the one that is seen) */
export function createMannequin(P, { count = 300000, level = 1 } = {}) { const { K } = P, R = rng(52117), NSEG = Math.floor(count * 0.95), NPT = Math.floor(count * 0.34);      /* v11 holofigC: (was 0.70 and 0.20) */
  const gauss = () => Math.sqrt(-2 * Math.log(1 - R() * 0.9999)) * Math.cos(6.2832 * R()), unit = () => { const d = [gauss(), gauss(), gauss()], l = Math.hypot(...d) || 1; return d.map(v => v / l); };
  const aA = new Float32Array(NSEG * 3), aB = new Float32Array(NSEG * 3), aN = new Float32Array(NSEG * 3), aF = new Float32Array(NSEG * 4), aS = new Float32Array(NSEG * 4), aL = new Float32Array(NSEG * 4), aW = new Float32Array(NSEG * 4); let n = 0, fils = 0;
  const surf = [];      /* places on the surface, for the dust and the nodes: [x, y, z, frame, nx, ny, nz, u, spin] */
  /* one filament: pts = [x, y, z, frame (0 body, 1 the pointing arm, 2 the other arm, 3 the head, turning), nx, ny, nz]; fam 0 trunk, 1 / 2 arms, 3 head, 4 heart */
  const emit = (pts, fam, inner, spin = 0, cls = 0, u0 = 0) => { const s1 = R(), s2 = R(), c = R(), N = pts.length - 1; let w = c < 0.10 ? 0.105 : c < 0.40 ? 0.058 : 0.034, lv = c < 0.10 ? 1.0 : c < 0.40 ? 0.50 : 0.27; if (inner) { lv *= 0.55; w *= 0.85; } fils++;
    if (cls === 1) { w = 0.013 + 0.012 * c; lv = 0.17 + 0.12 * c; } if (cls === 2) { w *= 0.68; lv *= 0.9; } if (cls === 3) { w = 0.03 + 0.05 * c; lv = 0.30 + 0.55 * c; } if (cls === 4) { w = 0.045 + 0.06 * c; lv = 0.6 + 0.6 * c; } /* v11 holobody: 4 a hand */      /* 1 the outer skin (the finest), 2 the head (finer), 3 the deep mass */
    for (let i = 0; i < N && n < NSEG; i++) { const a = pts[i], b = pts[i + 1]; aA.set([a[0], a[1], a[2]], 3 * n); aB.set([b[0], b[1], b[2]], 3 * n); aN.set(inner ? [0, 0, 0] : [a[4], a[5], a[6]], 3 * n); aF.set([a[3], u0 + (1 - u0) * i / N, b[3], u0 + (1 - u0) * (i + 1) / N], 4 * n); aW.set([0, 0, a[3] === 1 || a[3] === 2 ? a[3] : 0, 0], 4 * n); aS.set([s1, s2, R(), spin], 4 * n); aL.set([w, lv, c, fam], 4 * n); n++;
      if (!inner && (a[4] || a[6]) && R() < 0.18) surf.push([a[0], a[1], a[2], a[3], a[4], a[5], a[6], u0 + (1 - u0) * i / N, spin]); } };
  const bez = (p0, p1, p2, m, out) => { for (let i = 0; i < m; i++) { const u = i / m, v = 1 - u; out.push([v * v * p0[0] + 2 * u * v * p1[0] + u * u * p2[0], v * v * p0[1] + 2 * u * v * p1[1] + u * u * p2[1], v * v * p0[2] + 2 * u * v * p1[2] + u * u * p2[2], 0, 0, 0, 0]); } };
  const core0 = () => { const d = unit(), k = 0.5 * R(); return [CORE[0] + d[0] * k, CORE[1] + d[1] * k, CORE[2] + d[2] * k]; };
  const bundles = (m, tw) => Array.from({ length: m }, (_, i) => ({ a: 6.2832 * (i + 0.8 * R()) / m, tw: (i % 2 ? -1 : 1) * (tw * (0.6 + 0.6 * R())), sp: 0.035 + 0.05 * R() }));
  const BT = bundles(38, 0.75), BA1 = bundles(9, 1.5), BA2 = bundles(9, 1.5), BH = bundles(27, 0.7), BHI = bundles(17, 1.2);
  const tsurf = (a, y, k) => { const w = prof(TORA, y), nn = [Math.cos(a) / w[1], 0, Math.sin(a) / w[2]], l = Math.hypot(...nn); return [w[1] * Math.cos(a) * k, y, w[2] * Math.sin(a) * k - 1, 0, nn[0] / l, 0, nn[2] / l]; };
  function trunk(skin) { if (skin) { const a0 = 6.2832 * R(), tw = (R() < 0.5 ? -1 : 1) * (0.2 + 0.5 * R()), k = 1.035 + 0.035 * R(), y0 = -7 - 14 * R() * R(), pts = []; for (let i = 0; i <= 52; i++) { const y = y0 + (-50 - y0) * i / 52; pts.push(tsurf(a0 + tw * (y + 21) / 24, y, k)); } emit(pts, 0, false, 0, 1, 0.25 + 0.3 * (y0 + 21 < 0 ? 0 : (y0 + 21) / 14)); return; }
    const b = BT[Math.floor(R() * BT.length)], inner = R() < 0.24, k = inner ? 0.45 + 0.4 * R() : 1 + 0.012 * gauss(), up = R() < 0.42, ys = -17 - 8.5 * R(), yE = up ? -7 - 1.5 * R() : -50, j = b.sp * gauss() * (inner ? 2.5 : 1);
    const ang = y => b.a + b.tw * (y + 21) / 24 + j, S = tsurf(ang(ys), ys, k), pts = []; bez(core0(), [S[0] * 0.55, (CORE[1] + ys) / 2 + (up ? 1.5 : -1.5), S[2] * 0.55 + 0.3], S, 13, pts);
    const M = up ? 34 : 44; for (let i = 0; i <= M; i++) { const y = ys + (yE - ys) * i / M; pts.push(tsurf(ang(y), y, k)); } emit(pts, 0, inner); }
  /* v11 holobody: THE HANDS' FRAMES in an arm's own section [x, z]: W across the hand towards the thumb, D to the back of the hand. The pointing hand (1): its back is UP when the arm is on its line to the window (score.js ARM.local); the other (2) hangs, palm to the thigh, thumb forward */
  const nrm3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, crs3 = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], dt3 = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const HF = (() => { const ax = nrm3(ARM.local), bx = nrm3([1 - ax[0] * ax[0], -ax[1] * ax[0], -ax[2] * ax[0]]), bz = crs3(bx, ax), up = nrm3([-ax[0] * ax[1], 1 - ax[1] * ax[1], -ax[2] * ax[1]]), th = crs3(up, ax), ro = K.f2HandRoll ?? 0, c = Math.cos(ro), s = Math.sin(ro), W0 = [dt3(th, bx), dt3(th, bz)], D0 = [dt3(up, bx), dt3(up, bz)];
    return [null, { W: [W0[0] * c + D0[0] * s, W0[1] * c + D0[1] * s], D: [D0[0] * c - W0[0] * s, D0[1] * c - W0[1] * s] }, { W: [0, -1], D: [1, 0] }]; })();
  /* v11 holobody: AN ARM'S SECTION at s metres from the shoulder, angle a round it -> [x, z]: the bone line (ARMP) with the muscles on it: the deltoid's cap outside, the biceps in front, the triceps behind, the two forearm masses; from 21.5 it flattens into the wrist, across the hand */
  const armXS = (which, s, a, k) => { const F = HF[which], o = which === 1 ? -1 : 1, ao = o > 0 ? 0 : Math.PI, g = (c, w) => Math.exp(-(((s - c) / w) ** 2)), lobe = (a0, sig) => { const d = Math.atan2(Math.sin(a - a0), Math.cos(a - a0)); return Math.exp(-((d / sig) ** 2)); };
    const r = (prof(ARMP, s)[1] + 1.25 * lobe(ao, 1.15) * g(3.0, 4.4) + 0.95 * lobe(-1.5708, 0.75) * g(9.6, 3.2) + 0.80 * lobe(1.5708, 0.85) * g(7.8, 3.4) + 0.60 * lobe(ao - o * 0.8, 0.8) * g(17.0, 2.7) + 0.45 * lobe(ao + Math.PI, 0.9) * g(17.8, 2.9)) * k, ca = Math.cos(a), sa = Math.sin(a), e = sm((s - (WRIST - 4.6)) / 4.4);
    const ww = WRC * e + 1.86 * k * (ca * F.W[0] + sa * F.W[1]), dd = 1.14 * k * (ca * F.D[0] + sa * F.D[1]); return [r * ca * (1 - e) + e * (ww * F.W[0] + dd * F.D[0]), r * sa * (1 - e) + e * (ww * F.W[1] + dd * F.D[1])]; };
  function arm(which, skin) { const sx = which === 1 ? 1 : -1, sh = [MAN_SH[0] * sx, MAN_SH[1], MAN_SH[2]], B = which === 1 ? BA1 : BA2, b = B[Math.floor(R() * B.length)], inner = !skin && R() < 0.22, k = skin ? 1.05 + 0.05 * R() : inner ? 0.25 + 0.5 * R() : 1 + 0.02 * gauss(), j = skin ? 6.2832 * R() : b.sp * 1.6 * gauss() * (inner ? 3 : 1), pts = [];
    if (!skin) bez(core0(), [sh[0] * (0.42 + 0.08 * gauss()), -16.5 + 1.6 * gauss(), 1.6 * gauss()], [sh[0] * 0.93 + 0.7 * gauss(), sh[1] - 1.6 + 0.7 * gauss(), sh[2] + 0.8 * gauss()], 12, pts);
    const M = 45; for (let i = 0; i <= M; i++) { const s = -0.9 + (WRIST + 0.9) * Math.pow(i / M, 0.94), a = b.a + (skin ? 0.3 : 1) * b.tw * s / ARM_LEN + j, q = armXS(which, s, a, k); pts.push([q[0], s, q[1], which, Math.cos(a), 0, Math.sin(a)]); }      /* v11 holobody: (to the wrist, on the muscled section; the hand takes over) */
    emit(pts, which, inner, 0, skin ? 1 : 0, skin ? 0.3 : 0); }
  /* v11 holobody: THE DELTOID: fibres from the shoulder's top, spread over its cap, gathered to their insertion on the arm's outer side */
  function delt(which) { const o = which === 1 ? -1 : 1, ao = o > 0 ? 0 : Math.PI, sp = 1.45 * (2 * R() - 1), k = 1.02 + 0.03 * R(), pts = []; for (let i = 0; i <= 18; i++) { const u = i / 18, s = -2.4 + 12.6 * u, a = ao + sp * (1 - 0.92 * sm((u - 0.35) / 0.65)), q = armXS(which, s, a, k * (0.55 + 0.45 * sm((s + 2.4) / 2.2))); pts.push([q[0], s, q[1], which, Math.cos(a), 0, Math.sin(a)]); } emit(pts, which, false, 0, 0, 0.3); }
  /* v11 holobody: A HAND: every filament leaves the wrist, runs the palm as a tendon to one knuckle and on round that finger to its tip. Hand space: [s along the arm, w across (to the thumb), d to the back of the hand].
     which 1 POINTS: the index straight, its tip on the arm's axis at ARM_LEN; three fingers curled into the palm; the thumb alongside. which 2 hangs, fingers a little curled. */
  const FING = pt => [{ b: [31.3, 0, 0], L: [2.6, 1.7, 1.4], A: pt ? [0, 0, 0] : [0.28, 0.42, 0.28], r: 0.54, wf: 0.50 }, { b: [31.6, -1.2, 0], L: [2.8, 1.9, 1.4], A: pt ? [1.35, 1.7, 1.0] : [0.40, 0.58, 0.36], r: 0.54, wf: 0.15 },
    { b: [31.3, -2.38, -0.06], L: [2.6, 1.75, 1.35], A: pt ? [1.4, 1.7, 1.0] : [0.50, 0.68, 0.42], r: 0.51, wf: -0.2 }, { b: [30.7, -3.42, -0.18], L: [2.1, 1.35, 1.2], A: pt ? [1.45, 1.7, 1.0] : [0.60, 0.78, 0.45], r: 0.45, wf: -0.55 },
    { b: [28.0, 1.15, -0.45], d0: pt ? [0.80, 0.58, -0.15] : [0.78, 0.5, -0.38], th: 1, L: [2.3, 1.8, 1.5], A: pt ? [0.30, 0.38, 0.10] : [0.12, 0.28, 0.25], r: 0.64, wf: 0.8 }];
  const HSPEC = [null, FING(true), FING(false)], HPICK = [0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 4];
  function hand(which) { const F = HF[which], f = HSPEC[which][HPICK[Math.floor(R() * HPICK.length)]], inner = R() < 0.06, k = inner ? 0.35 + 0.45 * R() : 1 + 0.02 * gauss(), psi0 = 6.2832 * R(), tw = (R() < 0.5 ? -1 : 1) * 0.6 * R(), pts = [];
    const D0 = nrm3(f.d0 || [1, 0, 0]), C = f.th ? (() => { const v = [0, -1, -0.25], q = dt3(v, D0); return nrm3([v[0] - D0[0] * q, v[1] - D0[1] * q, v[2] - D0[2] * q]); })() : [0, 0, -1], S = crs3(D0, C), tot = f.L[0] + f.L[1] + f.L[2], NP = 6, NF = 13;
    const put = (p0, o) => { const p = [ARM_LEN - (ARM_LEN - p0[0]) * HANDK, p0[1] * HANDK, p0[2] * HANDK]; pts.push([p[1] * F.W[0] + p[2] * F.D[0], p[0], p[1] * F.W[1] + p[2] * F.D[1], which, o[1] * F.W[0] + o[2] * F.D[0], 0, o[1] * F.W[1] + o[2] * F.D[1]]); };
    const o0 = [0, 1, 2].map(c => Math.cos(psi0) * S[c] + Math.sin(psi0) * C[c]), Pw = [25.9, -0.4 + 1.2 * f.wf + 0.4 * k * o0[1], 0.92 * k * o0[2]], Pk = [0, 1, 2].map(c => f.b[c] + f.r * k * o0[c]);
    for (let i = 0; i < NP; i++) { const u = i / NP, e = u * u * (3 - 2 * u); put([Pw[0] + (Pk[0] - Pw[0]) * u, Pw[1] + (Pk[1] - Pw[1]) * e, Pw[2] + (Pk[2] - Pw[2]) * e], o0); }
    const ang = t => f.A[0] * sm((t + 0.2) / 0.8) + f.A[1] * sm((t - f.L[0] + 0.45) / 0.9) + f.A[2] * sm((t - f.L[0] - f.L[1] + 0.4) / 0.8); let c = f.b.slice(), tp = 0;
    for (let i = 0; i <= NF; i++) { const t = tot * i / NF; if (i) { const th = ang((t + tp) / 2), ct = Math.cos(th), st = Math.sin(th); for (let q = 0; q < 3; q++) c[q] += (ct * D0[q] + st * C[q]) * (t - tp); tp = t; }
      const th = ang(t), psi = psi0 + tw * t / tot, cap = t > tot - 0.5 ? Math.sqrt(Math.max(0.03, 1 - ((t - tot + 0.5) / 0.5) ** 2)) : 1, r = f.r * k * (1 - 0.2 * t / tot) * cap * (1 + 0.12 * Math.exp(-(((t - f.L[0]) / 0.35) ** 2)) + 0.10 * Math.exp(-(((t - f.L[0] - f.L[1]) / 0.3) ** 2)));
      const o = [0, 1, 2].map(q => Math.cos(psi) * S[q] + Math.sin(psi) * (-Math.sin(th) * D0[q] + Math.cos(th) * C[q])); put([c[0] + r * o[0], c[1] + r * o[1], c[2] + r * o[2]], o); }
    emit(pts, which, inner, 0, 4, 0.70); }
  /* v11 holobody: THE CHEST AND THE TRUNK'S MUSCLE, each a flow of filaments in the muscle's own direction (they lie on the trunk's front, a little proud of the weave) */
  const fpt = (x, y, lift) => { const w = prof(TORA, y), cx = Math.max(-0.98, Math.min(0.98, x / w[1])), nz = Math.sqrt(1 - cx * cx); return [x, y, w[2] * nz - 1 + lift, 0, cx * 0.6, 0, Math.max(0.3, nz)]; };
  /* the pectoral: a fan from the arm's root to the breastbone (and a quarter of it to the collarbone); its lowest fibres sag into the chest's lower edge */
  const clavY = u => -15.5 + 1.9 * u + 0.35 * Math.sin(6.2832 * u);
  function pec() { const sg = R() < 0.5 ? -1 : 1, cv = R() < 0.22, low = cv ? 0 : 1 - Math.pow(R(), 1.6), I = [sg * (14.4 + 0.5 * gauss()), -17.4 + 0.5 * gauss()], cu = 0.05 + 0.6 * R(), E = cv ? [sg * (1.0 + 13.4 * cu), clavY(cu) - 0.5 - 0.6 * R()] : [sg * (0.75 + 0.35 * R()), -15.9 - 6.7 * low], Cc = [sg * 8.5, (I[1] + E[1]) / 2 - 7 * low * low], pts = [];
    for (let i = 0; i <= 16; i++) { const u = i / 16, v = 1 - u, x = v * v * I[0] + 2 * u * v * (cv ? (I[0] + E[0]) / 2 : Cc[0]) + u * u * E[0], y = v * v * I[1] + 2 * u * v * Cc[1] + u * u * E[1]; pts.push(fpt(x, y, 0.15 + 1.1 * (cv ? 0.6 : 1) * Math.pow(Math.max(0, Math.sin(3.1416 * u)), 0.6))); } emit(pts, 0, false, 0, 0, 0.3); }
  /* the belly: two columns of four short pads; the gaps between the pads are its lines */
  function belly() { const sg = R() < 0.5 ? -1 : 1, row = Math.floor(R() * 4), yt = [-24.8, -28.6, -32.4, -36.3][row], yb = [-28.0, -31.8, -35.7, -40.6][row], xc = sg * (2.5 - 0.15 * row), x0 = xc + (1.75 - 0.12 * row) * (2 * R() - 1), pts = [];
    for (let i = 0; i <= 9; i++) { const u = i / 9, b = Math.pow(Math.max(0, Math.sin(3.1416 * u)), 0.5); pts.push(fpt(xc + (x0 - xc) * (0.55 + 0.45 * b), yt + (yb - yt) * u, 0.15 + 0.75 * b)); } emit(pts, 0, false, 0, 0, 0.35); }
  /* the ribs' muscle on each flank: five bundles from the side, forward and down to the belly's edge */
  function rib() { const sg = R() < 0.5 ? -1 : 1, y0 = -22.6 - 2.5 * Math.floor(R() * 5) + 0.25 * gauss(), k = 1.02 + 0.02 * R(), pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14, al = -0.55 + 1.5 * u; pts.push(tsurf(sg > 0 ? al : Math.PI - al, y0 - 3.4 * u * u, k)); } emit(pts, 0, false, 0, 0, 0.3); }
  /* the trapezius: straight fibres from the neck down the slope to each shoulder */
  function trap() { const sg = R() < 0.5 ? -1 : 1, al = -1.25 + 2.0 * R(), k = 1.015 + 0.02 * R(), pts = []; for (let i = 0; i <= 14; i++) pts.push(tsurf(sg > 0 ? al : Math.PI - al, -7.2 - 8.0 * i / 14, k)); emit(pts, 0, false, 0, 0, 0.3); }
  /* the collarbone: one tight bundle from the breastbone's notch out to the shoulder's point, a shallow S */
  function clav() { const sg = R() < 0.5 ? -1 : 1, oa = 6.2832 * R(), or = 0.32 * Math.sqrt(R()), pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push(fpt(sg * (1.0 + 13.4 * u), clavY(u) + or * Math.cos(oa), 0.55 + 0.35 * Math.sin(3.1416 * u) + or * Math.sin(oa))); } emit(pts, 0, false, 0, 0, 0.3); }
  function head(skin) { const inner = !skin && R() < 0.40, B = inner ? BHI : BH, b = B[Math.floor(R() * B.length)], k = skin ? 1.04 + 0.04 * R() : inner ? 0.42 + 0.46 * R() : 1 + 0.012 * gauss(), j = skin ? 6.2832 * R() : b.sp * 2.6 * gauss() * (inner ? 2.2 : 1), pts = [], c0 = core0(), spin = inner ? -1.7 : 1, nx = 1.5 * gauss(), nz = 1.2 * gauss();
    if (!skin) for (let i = 0; i < 6; i++) { const u = i / 6; pts.push([c0[0] * (1 - u) + nx * u, c0[1] + (-10.6 - c0[1]) * u, c0[2] + (-1.0 + nz - c0[2]) * u + 1.5 * Math.sin(3.1416 * u) * (nz > 0 ? 1 : -1), 0, 0, 0, 0]); }
    const ang = y => b.a + b.tw * (y + 2) / 9 + j;
    for (let i = 0; i < 22; i++) { const y = -10.6 + 11.4 * i / 22, r = prof(HEADP, y)[1] * k * (inner ? 1 : 0.8 + 0.2 * sm((y + 10.6) / 2.5)), a = ang(y); pts.push([r * Math.cos(a), y, r * Math.sin(a), 3, Math.cos(a), 0, Math.sin(a)]); }
    for (let i = 0; i < 16; i++) { const th = 1.475 * i / 15, y = 0.8 + 6.6 * Math.sin(th) * (inner ? k + 0.1 : 1), r = 6.25 * Math.cos(th) * k, a = ang(y); pts.push([r * Math.cos(a), y, r * Math.sin(a), 3, Math.cos(a) * Math.cos(th), Math.sin(th), Math.sin(a) * Math.cos(th)]); }
    if (K.f2Crown) { const y0 = 7.37, hc = 0.8 + 2.2 * R(), rc = 0.9 + 2.0 * R(), a0 = ang(y0), sg = Math.sign(b.tw); for (let i = 1; i <= 10; i++) { const v = i / 10, a = a0 + sg * 1.5 * v, r = (0.56 + rc * Math.pow(v, 0.8)) * k; pts.push([r * Math.cos(a), y0 + hc * v, r * Math.sin(a), 3, Math.cos(a), 0.4, Math.sin(a)]); } }
    emit(pts, 3, inner, skin ? 1 : spin, skin ? 1 : 2, skin ? 0.35 : 0); }
  function ring() { const d = unit(), e1 = unit(), e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]], l2 = Math.hypot(...e2) || 1, r = 1.4 + 6.2 * Math.sqrt(R()), pts = [];
    for (let i = 0; i <= 40; i++) { const a = 6.2832 * i / 40, c = Math.cos(a) * r, s = Math.sin(a) * r * 0.8 / l2; pts.push([CORE[0] + (e1[0] * c + e2[0] * s) * 1.15, CORE[1] + (e1[1] * c + e2[1] * s), CORE[2] + (e1[2] * c + e2[2] * s) * 0.62, 4, 0, 0, 0]); } emit(pts, 4, true, -2.4, 3); }
  /* v11 holofigD (the small change): THE SPINE: a braid of three strands down the back, inside, seen through the weave */
  const spz = y => -prof(TORA, y)[2] * 0.62 - 1;
  function spine() { const j = Math.floor(R() * 3), oa = 6.2832 * R(), or = 0.26 * Math.sqrt(R()), pts = []; for (let i = 0; i <= 52; i++) { const y = -7.5 - 38.5 * i / 52, a = 6.2832 * j / 3 + y * 1.05; pts.push([0.85 * Math.cos(a) + or * Math.cos(oa), y, spz(y) + 0.85 * Math.sin(a) + or * Math.sin(oa), 0, 0, 0, 0]); } emit(pts, 0, true, 0, 3, 0.06); }
  { const lim = f => Math.floor(NSEG * f); let gd = 0; while (n < lim(0.17) && gd++ < 1e5) trunk(); while (n < lim(0.20) && gd++ < 1e5) pec(); while (n < lim(0.215) && gd++ < 1e5) belly(); while (n < lim(0.23) && gd++ < 1e5) rib(); while (n < lim(0.246) && gd++ < 1e5) trap(); while (n < lim(0.25) && gd++ < 1e5) clav();      /* v11 holobody: (the trunk's 0.25 now holds its muscle; the arms' 0.26 their deltoids and hands) */
    while (n < lim(0.355) && gd++ < 1e5) arm(1); while (n < lim(0.37) && gd++ < 1e5) delt(1); while (n < lim(0.405) && gd++ < 1e5) hand(1); while (n < lim(0.475) && gd++ < 1e5) arm(2); while (n < lim(0.488) && gd++ < 1e5) delt(2); while (n < lim(0.51) && gd++ < 1e5) hand(2);      /* v11 holobody */
    while (n < lim(0.70) && gd++ < 1e5) head();
    /* v11 holofigC: THE OUTER SKIN (the finest filaments, a sheath just off the weave), THE DEEP MASS round the core (it turns the other way), THE SPARKS that jump between neighbouring filaments */
    while (n < lim(0.78) && gd++ < 1e5) trunk(true); while (n < lim(0.82) && gd++ < 1e5) arm(1, true); while (n < lim(0.855) && gd++ < 1e5) arm(2, true); while (n < lim(0.915) && gd++ < 1e5) head(true); while (n < lim(0.968) && gd++ < 1e5) ring(); while (n < lim(0.985) && gd++ < 1e5) spine();
    const cells = new Map(), key = q => q[3] + '|' + Math.floor(q[0] / 2.4) + '|' + Math.floor(q[1] / 2.4) + '|' + Math.floor(q[2] / 2.4); for (let i = 0; i < surf.length; i++) { const k = key(surf[i]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
    const seg1 = (a, b, fr, u, s1, s2, sp) => { if (n >= NSEG) return; aA.set(a, 3 * n); aB.set(b, 3 * n); aN.set([0, 0, 0], 3 * n); aF.set([fr, u, fr, u], 4 * n); aS.set([s1, s2, R(), sp], 4 * n); aL.set([0.032, 1, 0.05, 5], 4 * n); aW.set([0, 0, 0, 2], 4 * n); n++; };
    for (gd = 0; n < NSEG - 1 && gd < 4e5 && surf.length; gd++) { const a = surf[Math.floor(R() * surf.length)], L = cells.get(key(a)), b = surf[L[Math.floor(R() * L.length)]], d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (d < 0.6 || d > 2.8 || a[8] !== b[8]) continue;
      const mid = [0, 1, 2].map(c => (a[c] + b[c]) / 2 + 0.22 * d * gauss() + a[4 + c] * 0.25), s1 = R(), s2 = R(); seg1([a[0], a[1], a[2]], mid, a[3], a[7], s1, s2, a[8]); seg1(mid, [b[0], b[1], b[2]], a[3], a[7], s1, s2, a[8]); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  /* (aP, aW: the same places under the names act/gold.js reads from a figure: [x, y, z] and [-, -, arm, kind]) */
  for (const [nm, arr, k] of [['aA', aA, 3], ['aB', aB, 3], ['aN', aN, 3], ['aF', aF, 4], ['aS', aS, 4], ['aL', aL, 4], ['aP', aA, 3], ['aW', aW, 4]]) g.setAttribute(nm, new THREE.InstancedBufferAttribute(arr, k)); g.instanceCount = n;
  // THE POINTS: the core (kind 1), the dust that is shed and falls (kind 0), a few bright nodes on the filaments (kind 2). aK = [kind, frame, u, spin]
  const pP = new Float32Array(NPT * 3), pN = new Float32Array(NPT * 3), pS = new Float32Array(NPT * 4), pK = new Float32Array(NPT * 4); let m = 0;
  const NCORE = Math.floor(NPT * 0.12), NFOUNT = Math.floor(NPT * 0.13); for (; m < NCORE; m++) { const k = Math.abs(gauss()) * 1.7, d = unit(); pP.set([CORE[0] + d[0] * k * 1.25, CORE[1] + d[1] * k * 1.4, CORE[2] + d[2] * k], 3 * m); pN.set(d, 3 * m); pS.set([R(), R(), R(), R()], 4 * m); pK.set([1, 0, k, 0], 4 * m); }
  for (; m < NCORE + NFOUNT; m++) { const y = -33 - 11 * R(), w = prof(TORA, y), a = 6.2832 * R(), k = Math.sqrt(R()); pP.set([w[1] * k * Math.cos(a), y, w[2] * k * Math.sin(a) - 1], 3 * m); pN.set([Math.cos(a), 0, Math.sin(a)], 3 * m); pS.set([R(), R(), R(), R()], 4 * m); pK.set([3, 0, 0.9, 0], 4 * m); }
  const high = surf.filter(q => (q[3] === 3 && q[1] > 2.5) || (q[3] === 0 && q[1] > -17) || ((q[3] === 1 || q[3] === 2) && q[1] < 7));      /* (the head, the shoulders, the arms' tops: where the embers rise) */
  for (; m < NPT && surf.length; m++) { const em = R() < 0.24 && high.length > 10, s = em ? high[Math.floor(R() * high.length)] : surf[Math.floor(R() * surf.length)], node = !em && R() < 0.12; pP.set([s[0], s[1], s[2]], 3 * m); pN.set([s[4], s[5], s[6]], 3 * m); pS.set([R(), R(), R(), R()], 4 * m); pK.set([em ? 4 : node ? 2 : 0, s[3], s[7], s[8]], 4 * m); }
  const pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); pg.setIndex([0, 1, 2, 2, 1, 3]);
  for (const [nm, arr, k] of [['aP', pP, 3], ['aN', pN, 3], ['aS', pS, 4], ['aK', pK, 4]]) pg.setAttribute(nm, new THREE.InstancedBufferAttribute(arr, k)); pg.instanceCount = m;
  const HR = P.HOLO.R, HN = P.HOLO.N, AX0 = [-0.06, -0.9966, 0.055];
  const U = { uLateRes: LATE.uniforms.uLateRes, uHoloGain: P.U.uHoloGain, uMO: { value: new THREE.Vector3(...MAN_O) }, uMR: { value: new THREE.Vector3(...HR) }, uMN: { value: new THREE.Vector3(...HN) },
    uMT: { value: 0 }, uMOn: { value: 0 }, uMHead: { value: new THREE.Vector3() }, uMJaw: { value: 0 }, uMVoice: { value: 0 }, uMBreath: { value: 0 }, uMArmAx: { value: new THREE.Vector3(...AX0) }, uMBurst: { value: -1 }, uMArmGo: { value: new THREE.Vector2(2.1, 2.05) },
    uMLevel: { value: level }, uMWind: { value: new THREE.Vector3(-3, 0, 2) }, uMSize: { value: K.manSize ?? 1 }, uMHist: { value: new Array(16).fill(0) }, uMBead: { value: K.f2Bead ?? 1 }, uMGather: { value: 1 }, uMYaw: FIG_YAW, uMArmK: { value: 0 } /* v11 holobody2: the turn; 0 .. 1 the pointing arm is out */, uMEye: { value: 0 } /* v11 holofigE: 0 .. 1: how much of the Eye in the skull is there */ };      /* v11 holofigC: uMGather 0 .. 1: the filaments are drawn from the core outward (u along the filament <= uMGather x 1.2), a bright head at the front */
  const f1 = v => v.toFixed(3), POSE = /* glsl */`
      uniform vec3 uMO, uMR, uMN, uMHead, uMWind, uMArmAx; uniform vec2 uMArmGo; uniform float uMT, uMOn, uMVoice, uMBreath, uMBurst, uMLevel, uMSize, uMBead, uMGather, uMEye, uMYaw, uMArmK; uniform float uMHist[16];
      const vec3 SHO = vec3(${MAN_SH.map(f1).join(', ')}), CORE = vec3(${CORE.map(f1).join(', ')}), NECK = vec3(0.0, -8.5, -1.0), AX2 = vec3(0.05, -0.9985, 0.03), GALC = vec3(0.0, 0.3, 0.0) /* v11 holofigE: the galaxy's middle, in the skull */;
      vec3 rotZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
      vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
      vec3 rotX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
      vec3 mArm(vec3 q, float which, inout vec3 nr) { vec3 a = which < 1.5 ? uMArmAx : AX2, sh = which < 1.5 ? SHO : SHO * vec3(-1.0, 1.0, 1.0), bx = normalize(vec3(1.0, 0.0, 0.0) - a * a.x), bz = cross(bx, a);
        nr = bx * nr.x + bz * nr.z; return sh + a * q.y + bx * q.x + bz * q.z + vec3(0.0, 0.32 * uMBreath, 0.0); }
      vec3 mBody(vec3 p, inout vec3 nr) { float w = smoothstep(-11.5, -5.2, p.y); if (w > 0.0) { vec3 q = p - NECK; q = rotY(q, uMHead.x * w); q = rotX(q, uMHead.y * w); q = rotZ(q, uMHead.z * w); p = q + NECK; nr = rotX(rotY(nr, uMHead.x * w), uMHead.y * w); }
        float sh = smoothstep(-40.0, -13.0, p.y) * (1.0 - w); p.y += 0.32 * uMBreath * sh; p.z += 0.30 * uMBreath * sh * step(-1.0, p.z); p.x *= 1.0 + 0.008 * uMBreath * sh; return p; }
      vec3 mWorld(vec3 p) { p = rotY(p, uMYaw); /* v11 holobody2: the whole figure turns about its vertical */ return uMO + uMR * p.x + vec3(0.0, p.y, 0.0) + uMN * p.z; }
      /* the voice of the last second, laid along a filament: u 0 (the core, now) .. 1 (its end, a second ago) */
      float mHist(float u) { float x = clamp(u, 0.0, 1.0) * 15.0; int i = int(floor(x)); return mix(uMHist[i], uMHist[min(i + 1, 15)], x - float(i)); }
      /* a place of the form in its pose. fr: 0 body, 1 the pointing arm, 2 the other arm, 3 the head (a turning cage). armS: 0 .. 1 along the pointing arm, else -1 */
      vec3 mPose(vec3 p, float fr, float spin, inout vec3 nr, out float armS) { armS = -1.0;
        if (fr > 3.5) { p = CORE + rotY(p - CORE, spin); return mBody(p, nr); }
        if (fr > 2.5) { p = rotY(p, spin); nr = rotY(nr, spin); p.x *= 0.86; p.z += mix(-1.0, 0.0, smoothstep(-10.0, -3.0, p.y)); return mBody(p, nr); }
        if (fr > 0.5) { if (fr < 1.5) { armS = clamp(p.y / ${f1(ARM_LEN)}, 0.0, 1.0); /* v11 holobody2: THE POINTING ARM DOES NOT TURN WITH THE BODY once it is out: it keeps its world line to the window and its fingertip's place (the turn is undone for it); its upper arm (to 17 m) bends to the turned shoulder */
          float s0 = p.y; vec3 pn = mArm(p, fr, nr), po = rotY(pn, -uMYaw) + (SHO - rotY(SHO, -uMYaw)) * (1.0 - smoothstep(0.0, 17.0, s0)); nr = mix(nr, rotY(nr, -uMYaw), uMArmK); return mix(pn, po, uMArmK); }
          return mArm(p, fr, nr); }
        return mBody(p, nr); }
      /* THE BURST (the mannequin's own): the body from the chest outwards; the pointing arm stands and opens round the lens as it flies along it, the hand last */
      void mBurst(inout vec3 p, inout float light, vec3 nr, float armS, vec4 sd) { float a = uMBurst; vec3 fromC = p - CORE; float dc = length(fromC);
        /* holoburst2 (director, 1 Dec 16:14: only this body branch): THE BODY DISSOLVES INTO THE RING'S WAKE. It was: every piece thrown in a straight spray at 16 .. 95 m/s, lit for up to 0.75 s: a tan fog of dashes.
           NOW: THE HEAD (y > -10) is not thrown: it stands as light and fades 0.5 .. 1.5 s. One filament in nine (by its own seed sd.x, so the whole filament goes together) leaves as ONE LONG ARC: carried outward
           level with the ring, faster the further it started from the core, rising a little, dead in 0.42 s. The other pieces go out where they stand in about three frames, from the core outwards. */
        /* v11 holoflight2 (the owner, 1 Dec 18:30: "Only his hand should stay, not his arm. Even his arm should disappear, disintegrate with his body, along with his face ... Only his hand is special because it
           has the light"): THE HEAD AND THE ARM GO LIKE THE TRUNK (it was: the head stood as light and faded 0.5 .. 1.5 s; the pointing arm stood and opened round the lens as it flew along it). Everything but the
           pointing HAND (armS from the wrist, HAND0) leaves in the ripple, from the core outwards, within about ten frames: one filament in nine as a long arc, the rest out where they stand.
           THE HAND stays, brighter, and from 0.92 s (h 244) runs INTO THE RAY: its pieces close on the arm's line and go down it towards his window, the wrist first, the fingertip last; gone by 1.37 s (h 255). */
        const float HAND0 = ${f1(WRIST / ARM_LEN)};
        if (armS < HAND0) { float age = a - (0.01 + 0.22 * clamp(dc / 42.0, 0.0, 1.0)); if (age > 0.0) { if (sd.x > 0.89) { vec3 dir = normalize(vec3(fromC.x, 0.12 * fromC.y, fromC.z) + vec3(0.0, 0.0, 1e-3)); float v = mix(55.0, 120.0, sd.y) * (0.45 + 0.55 * clamp(dc / 30.0, 0.0, 1.0)), kd = 1.2;
                p += dir * v * (1.0 - exp(-kd * age)) / kd + vec3(0.0, 6.0 * age, 0.0); light *= (1.0 + 2.0 * exp(-age / 0.06)) * exp(-age / 0.20) * (1.0 - smoothstep(0.25, 0.42, age)); }
              else light *= (1.0 + 1.5 * exp(-age / 0.03)) * exp(-age / 0.045); } }
        else { float hs = (armS - HAND0) / (1.0 - HAND0), age = a - (2.25 + 0.17 * hs + 0.05 * sd.x) /* v11 holoflight4: the hand goes into the ray from h 276 (2.25 s), as the lens leaves the hold (was 0.917 s, h 244) */; light *= 1.0 + 0.9 * smoothstep(0.08, 0.35, a);
          /* v11 holoflight4: THE FLICKER in the pause (h 246 .. 250: frames 246, 248 and 250 nearly out), then it steadies brighter */
          if (a > 1.0 && a < 1.19) light *= mod(floor((a - 1.0) * 24.0 + 1e-3), 2.0) < 0.5 ? 0.12 : 1.0; light *= 1.0 + 0.45 * smoothstep(1.19, 1.32, a);
          if (age > 0.0) { vec3 ax = uMArmAx, rad = p - (SHO + ax * dot(p - SHO, ax)); p -= rad * smoothstep(0.0, 0.16, age); p += ax * (10.0 * age + 150.0 * age * age);
            light *= (1.0 + 1.2 * exp(-age / 0.05)) * (1.0 - smoothstep(0.10, 0.24, age)); } } }
      float mGather(inout vec3 p, float s) { float on = clamp(uMOn * 1.7 - 0.7 * s, 0.0, 1.0), eo = on * on * (3.0 - 2.0 * on); p = mix(vec3(p.x * 1.06, p.y * 1.03, -3.0), p, eo); return eo * (1.0 + 1.6 * (1.0 - eo)); }`;
  const blend = { side: THREE.DoubleSide, depthTest: true, depthWrite: false, transparent: true, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
  // THE FILAMENTS: each piece is a ribbon between two places of the form, turned to the lens, never thinner than 1.4 pixels (its light is lowered instead)
  const mat = new THREE.ShaderMaterial({ uniforms: U, ...blend,
    vertexShader: /* glsl */`
      attribute vec3 aA, aB, aN; attribute vec4 aF, aS, aL; uniform vec2 uLateRes; uniform float uHoloGain; varying vec3 vCol; varying float vQ; ${POSE}
      vec3 sway(float u, float amp) { float t = uMT; return amp * vec3(sin(t * 1.1 + 6.283 * aS.x + u * 9.0), sin(t * 0.9 + 6.283 * aS.y + u * 7.0), sin(t * 1.3 + 12.566 * aS.x + u * 11.0)); }
      void main() { vCol = vec3(0.0); vQ = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (uMOn <= 0.0) return;
        float t = uMT, fam = aL.w, inner = dot(aN, aN) < 0.1 ? 1.0 : 0.0, spin = t * 0.17 * aS.w, sA, sB, uA = aF.y, uB = aF.w, um = position.x < 0.5 ? uA : uB; vec3 nA = aN, nB = aN;
        vec3 pA = mPose(aA, aF.x, spin, nA, sA), pB = mPose(aB, aF.z, spin, nB, sB); float amp = 0.10 + 0.22 * inner; pA += sway(uA, amp * smoothstep(0.0, 0.15, uA)); pB += sway(uB, amp * smoothstep(0.0, 0.15, uB));
        float light = aL.y, foot = fam > 0.5 && fam < 2.5 ? 1.0 /* v11 holobody: an arm is whole to its fingertips (the hanging hand is at y -39 .. -52: the fade took it) */ : smoothstep(-46.0, -37.0, 0.5 * (pA.y + pB.y) + 3.0 * (aS.z - 0.5)); if (foot <= 0.0) return; light *= foot;
        /* BEADS ride it outwards; THE VOICE travels along it */
        float bead = pow(max(0.0, sin(um * (30.0 + 40.0 * aS.y) - t * (3.0 + 4.0 * aS.x) + 44.0 * aS.x)), 14.0) * uMBead, sp = mHist(um), wave = sp * sp * (3.0 - 2.0 * sp);
        light *= (0.40 + 2.6 * bead) * (fam > 2.5 && fam < 3.5 ? 0.80 + 1.2 * wave : 0.36 + 1.9 * wave) /* v11 holofigD: the head never goes dim while it talks */ * (0.85 + 0.3 * sin(t * 0.7 + 6.283 * aS.y));      /* v11 holofigC: (the voice's wave is steeper: it is seen to travel) */
        if (fam > 2.5 && fam < 3.5) light *= (1.0 - 0.8 * smoothstep(0.90, 1.0, um)) * (0.85 + 0.8 * sp * smoothstep(0.3, 0.6, um)); if (fam > 3.5 && fam < 4.5) light *= 0.45 + 0.9 * uMVoice; if (fam > 0.5 && fam < 2.5) light *= mix(0.14, 1.0, smoothstep(0.05, 0.25, um)); /* v11 holofigD (was 0.30) */      /* (the arms' roots inside the chest are quiet: they drew a white yoke from shoulder to shoulder) */
        if (fam > 4.5) light = foot * 7.0 * pow(max(0.0, sin(t * (1.1 + 2.6 * aS.x) + 6.283 * aS.y)), 48.0) * (0.5 + 1.2 * wave);      /* A SPARK between two filaments: a blink */
        light *= 1.0 + 0.45 * exp(-um * 9.0);      /* (the core's end of every filament is the brightest) */
        { float gf = uMGather * 1.2, gx = (gf - um) / 0.07; light *= smoothstep(gf, gf - 0.10, um) * (1.0 + 3.5 * (1.0 - uMGather) * exp(-gx * gx)); }      /* v11 holofigC: IT IS DRAWN ALONG ITS LINES, from the core outward (it came up whole, out of the board's plane) */
        if (uMBurst > 0.0) { float l2 = 1.0; mBurst(pA, light, nA, sA, aS); mBurst(pB, l2, nB, sA, aS); }
        if (light <= 0.002) return;
        vec3 Aw = mWorld(pA), Bw = mWorld(pB), toL = cameraPosition - 0.5 * (Aw + Bw); float dL = length(toL);
        /* the far side is dimmer and what faces the lens is thinner: the form is a volume, bright at its limb */
        if (inner < 0.5) { vec3 nY = rotY(nA, uMYaw) /* v11 holobody2 */, Nw = normalize(uMR * nY.x + vec3(0.0, nY.y, 0.0) + uMN * nY.z); float fc = dot(Nw, toL / dL); light *= fc < 0.0 ? mix(0.62, 0.30, smoothstep(0.0, 0.6, -fc)) : mix(1.0, 0.52, smoothstep(0.05, 0.85, fc)); }
        light *= smoothstep(0.5, 2.4, dL);      /* (as the points figure in live: the lens flies 3 to 6 m over the arm) */
        if (aF.x > 2.5 && aF.x < 3.5) { /* v11 holofigE: A WINDOW IN THE SKULL: as the Eye comes, the filaments that lie on the lens's line to it are quiet (front and back), so it is seen through them; the limb stays bright */ vec3 hn = vec3(0.0); float hs; vec3 Hc = mWorld(mPose(GALC, 3.0, 0.0, hn, hs)), hd = normalize(Hc - cameraPosition); float dp = length(cross(0.5 * (Aw + Bw) - cameraPosition, hd)); light *= mix(mix(1.0, ${f1(K.f2Win ?? 0.22)}, max(uMEye, ${(K.f2Gal ?? 0) > 0 ? '1.0' : '0.0'} * smoothstep(0.80, 1.0, uMGather))) /* v11 holofigE: the window opens for the galaxy too (holo.f2Gal) */, 1.0, max(smoothstep(1.9, 4.9, dp), smoothstep(0.0, 0.12, uMBurst))); }
        vec4 vA = modelViewMatrix * vec4(Aw, 1.0), vB = modelViewMatrix * vec4(Bw, 1.0); if (-vA.z < 0.5 || -vB.z < 0.5) return; vec4 cA = projectionMatrix * vA, cB = projectionMatrix * vB;
        vec2 res = vec2(uLateRes.x > 8.0 ? uLateRes.x : 1280.0, uLateRes.y > 8.0 ? uLateRes.y : 720.0), d = (cB.xy / cB.w - cA.xy / cA.w) * 0.5 * res; float dl = length(d); d = dl > 1e-4 ? d / dl : vec2(1.0, 0.0);
        vec4 c = position.x < 0.5 ? cA : cB; float px = 0.5 * res.y * projectionMatrix[1][1] / c.w, rpx = aL.x * uMSize * (1.0 + 1.5 * bead + 0.8 * wave) * px, r = clamp(rpx, 0.7, 0.016 * res.y), gain = min(1.0, rpx / r);
        vec2 off = vec2(-d.y, d.x) * position.y * r + d * (position.x < 0.5 ? -1.0 : 1.0) * min(r, dl) * 0.35;
        gl_Position = vec4(c.xy + off * 2.0 / res * c.w, c.zw); vQ = position.y;
        /* v11 holofigC: DEEP GOLD; white-gold only at the core's end, in the beads and in the voice's wave */
        vec3 col = mix(mix(vec3(1.0, 0.31, 0.022), vec3(1.0, 0.47, 0.085), aL.z < 0.4 ? 1.0 - aL.z : aS.y * 0.6), vec3(1.0, 0.86, 0.58), clamp(0.5 * bead + 0.5 * wave * wave + 0.4 * exp(-um * 10.0) + (fam > 4.5 ? 0.8 : 0.0), 0.0, 1.0));
        { vec3 rp = position.x < 0.5 ? aA : aB; float frv = position.x < 0.5 ? aF.x : aF.z, ext = frv > 2.5 && frv < 3.5 ? smoothstep(2.0, 7.4, rp.y) : frv > 0.5 && frv < 2.5 ? smoothstep(14.0, 35.0, rp.y) : frv < 0.5 ? 0.45 * smoothstep(-39.0, -48.0, rp.y) /* v11 holofigE: the trunk's base stays amber and gold (was -31 .. -45, full): cool only at the hand, the crown and the column's last metres */ : 0.0;
          col = mix(col, mix(vec3(0.05, 0.72, 0.60), vec3(0.42, 0.20, 1.0), smoothstep(0.5, 1.0, ext + 0.3 * (aS.x - 0.5))) * 1.5, 0.62 * smoothstep(0.0, 0.6, ext) * (1.0 - 0.8 * wave)); } /* v11 holofigD */
        if (uMBurst > 0.0) col = mix(col, vec3(1.0, 0.78, 0.40), smoothstep(0.0, 0.35, uMBurst));      /* v11 holoflight3: IN THE BURST STATE WHAT IS LEFT (the hand) IS GOLD-WHITE LIKE THE RAY, not violet and green */
        vCol = col * 0.42 * uHoloGain * light * gain * uMLevel; }`,
    fragmentShader: /* glsl */`varying vec3 vCol; varying float vQ;
      void main() { float g = exp(-3.0 * vQ * vQ) * 1.35; if (g * max(max(vCol.r, vCol.g), vCol.b) < 0.002) discard;
        gl_FragColor = vec4(vCol * g, 0.0);
        #include <colorspace_fragment>
        gl_FragColor.a = clamp(${f1(K.f2Over ?? 0)} * max(max(gl_FragColor.r, gl_FragColor.g), gl_FragColor.b), 0.0, 0.92);      /* v11 holofigE: COLOUR SURVIVES OVERLAP: each ribbon also covers a little of what is behind it in proportion to its own light, so a stack of them converges to their own hue (gold, amber) and cannot sum to white (TRIED AT 0.7 AND SWITCHED OFF: the whole figure went matte brown felt, look1; 0 = the plain sum, as live; holo.f2Over=0.7 shows it) */
      }` });

  // v11 holofigD: THE BODY. A soft luminous volume UNDER the filaments (the owner's verdict of 15:55: "pale and thin: white-gold wire"; it must be a body of light, the filaments its structure).
  // 2 600 large soft sprites inside the trunk, the head and the arms, blended OVER what is behind them (not added): half of the city behind the chest is hidden, and their colour cannot sum to white:
  // deep amber and rose in the trunk, warmer and paler round the core, teal and violet towards the hands, the crown and the falling column. `holo.f2Body` scales it (0 = none).
  const BK = K.f2Body ?? 1, NBD = BK > 0 ? 2600 : 0, bP = new Float32Array(NBD * 3), bS = new Float32Array(NBD * 4), bK = new Float32Array(NBD * 4); let nbd = 0;
  { const putB = (q, fr, rad, u) => { bP.set(q, 3 * nbd); bS.set([R(), R(), R(), R()], 4 * nbd); bK.set([fr, rad, u, 0], 4 * nbd); nbd++; };
    while (nbd < NBD * 0.50) { const y = -9 - 38 * R(), w = prof(TORA, y), a = 6.2832 * R(), k = 0.70 * Math.sqrt(R()); putB([w[1] * k * Math.cos(a), y, w[2] * k * Math.sin(a) - 1], 0, Math.min(2.2 + 1.2 * R(), 0.5 * w[1] + 0.8), Math.min(1, 0.1 + Math.abs(y + 21) / 30)); }
    while (nbd < NBD * 0.68) { const d = unit(), k = 0.66 * Math.cbrt(R()); putB([6.0 * d[0] * k, 0.6 + 6.4 * d[1] * k, 6.0 * d[2] * k], 3, 1.6 + 0.7 * R(), 0.6); }
    while (nbd < NBD) { const which = nbd < NBD * 0.84 ? 1 : 2, sA = -0.5 + (WRIST + 0.5) * R() /* v11 holobody: (to the wrist: no soft mass over the fingers) */, r = prof(ARMP, sA)[1], a = 6.2832 * R(), k = 0.45 * Math.sqrt(R()); putB([r * k * Math.cos(a), sA, r * k * Math.sin(a)], which, Math.max(0.45, r * 0.72), 0.25 + 0.75 * sA / ARM_LEN); } }
  const bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); bg.setIndex([0, 1, 2, 2, 1, 3]);
  for (const [nm, arr, k] of [['aP', bP, 3], ['aS', bS, 4], ['aK', bK, 4]]) bg.setAttribute(nm, new THREE.InstancedBufferAttribute(arr, k)); bg.instanceCount = nbd;
  const bmat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, depthTest: true, depthWrite: false, transparent: true, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
      attribute vec3 aP; attribute vec4 aS, aK; uniform vec2 uLateRes; uniform float uHoloGain; varying vec4 vCol; varying vec2 vQ; ${POSE}
      void main() { vCol = vec4(0.0); vQ = position.xy; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (uMOn <= 0.0) return;
        float t = uMT, fr = aK.x, armS, al = ${(0.055 * BK).toFixed(4)}, l = 1.0; vec3 nr = vec3(0.0), p = mPose(aP, fr, 0.0, nr, armS);
        p += 0.22 * vec3(sin(t * 0.7 + 6.283 * aS.x), sin(t * 0.6 + 6.283 * aS.y), sin(t * 0.8 + 6.283 * aS.z));
        al *= smoothstep(-47.0, -36.0, p.y); { float gf = uMGather * 1.2; al *= smoothstep(gf, gf - 0.15, aK.z); }
        if (uMBurst > 0.0) { mBurst(p, l, nr, armS, aS); al *= armS < 0.0 ? exp(-uMBurst / 0.10) : clamp(l, 0.0, 1.0); }
        if (al <= 0.0005) return;
        float ext = fr > 2.5 ? smoothstep(2.0, 7.0, aP.y) : fr > 0.5 ? smoothstep(14.0, 35.0, aP.y) : 0.35 * smoothstep(-40.0, -48.0, aP.y) /* v11 holofigE (was -31 .. -45, full: candy bands at the base) */, heat = fr < 0.5 ? exp(-length(aP - CORE) / 6.5) : 0.0, sp = mHist(aK.z);
        vec3 col = mix(vec3(1.0, 0.20, 0.07), vec3(1.0, 0.40, 0.06), 0.25 + 0.6 * aS.x); col = mix(col, fr < 0.5 ? vec3(1.0, 0.30, 0.05) : vec3(1.0, 0.16, 0.20), 0.35 * aS.y * aS.y) /* v11 holofigE: no rose in the trunk: amber */; col = mix(col, vec3(1.0, 0.66, 0.30), max(heat, 0.55 * sp * sp));
        if (fr > 2.5) { /* v11 holofigE: THE NIGHT INSIDE THE SKULL: the head's volume is a deep indigo, not amber: the ground the galaxy is seen on */ col = mix(vec3(0.030, 0.022, 0.085), col * 0.45, smoothstep(3.6, 5.6, length(aP - GALC))); al *= 1.9; }
        col = mix(col, mix(vec3(0.05, 0.62, 0.55), vec3(0.36, 0.18, 0.95), smoothstep(0.5, 1.0, ext + 0.3 * (aS.z - 0.5))), 0.8 * smoothstep(0.0, 0.6, ext));
        vec3 Pw = mWorld(p); vec4 vc = modelViewMatrix * vec4(Pw, 1.0); if (-vc.z < 1.0) return; al *= smoothstep(4.0, 14.0, -vc.z);
        float H = uLateRes.y > 8.0 ? uLateRes.y : 720.0, px = 0.5 * H * projectionMatrix[1][1] / -vc.z, r = min(aK.y * px, 0.3 * H);
        gl_Position = projectionMatrix * vec4(vc.xyz + vec3(position.xy, 0.0) * (r / px), 1.0);
        vCol = vec4(col * 0.95 * (0.85 + 0.45 * sp) * uHoloGain * uMLevel, al); }`,
    fragmentShader: /* glsl */`varying vec4 vCol; varying vec2 vQ;
      void main() { float d = length(vQ), a = vCol.a * exp(-2.6 * d * d) * (1.0 - smoothstep(0.8, 1.0, d)); if (a < 0.0008) discard;
        gl_FragColor = vec4(vCol.rgb * a, a);
        #include <colorspace_fragment>
      }` });
  const body = new THREE.Mesh(bg, bmat); body.frustumCulled = false; body.renderOrder = 3.8; body.name = 'holo-act-figure2-body';
  // v11 holofigE: A SMALL GALAXY INSIDE THE SKULL (the owner: "A small galaxy inside the skull"). A tilted spiral disc of fine points, 4.4 m in radius, in the head's own frame at its middle
  // (it is INSIDE: it turns and nods with the head, and the skull's filaments pass in front of it and behind it with true parallax): a white-blue core, two main arms and a fainter third going
  // blue to violet, a few rose knots, a soft haze along the arms. It turns slowly (the inside faster). It BRIGHTENS WITH THE VOICE (uMVoice, and the last second's loudness runs out along
  // the arms). It comes on as the figure finishes gathering and leaves with the head in the burst. `holo.f2Gal` scales its light (0 = none).
  const GK = K.f2Gal ?? 0 /* OFF: the owner chose the Eye instead (act/skulleye.js); holo.f2Gal=1 shows it */, NGAL = GK > 0 ? 12000 : 0, qP = new Float32Array(NGAL * 3), qS = new Float32Array(NGAL * 4), qK = new Float32Array(NGAL * 4); let ng = 0;
  { const GR = 4.8 /* (look 1: 4.4) */, put = (r, th, hh, kind, sz, c) => { qP.set([r, th, hh], 3 * ng); qS.set([R(), R(), R(), R()], 4 * ng); qK.set([kind, sz, c, r / GR], 4 * ng); ng++; };
    const armAt = () => { const c = R(), j = c < 0.42 ? 0 : c < 0.84 ? 1 : 2, u = Math.pow(R(), 0.8), r = 0.45 + (GR - 0.45) * u, th = 6.2832 * j / 3 * (j === 2 ? 1.25 : 1.5) + 2.05 * Math.log(r / 0.45); return [r, th, j]; };
    for (let i = 0; i < 3 && ng < NGAL; i++) put(0, 0, 0, 2, [1.9, 0.95, 0.45][i], 0);      /* the core's glow: three soft discs */
    while (ng < NGAL * 0.06) { const [r, th] = armAt(); put(r + 0.25 * gauss(), th + 0.10 * gauss(), 0.12 * gauss(), 1, 0.55 + 0.55 * R(), R()); }      /* the haze along the arms */
    while (ng < NGAL * 0.24) { const r = Math.abs(gauss()) * 0.55; put(r, 6.2832 * R(), 0.30 * gauss() * Math.exp(-r), 0, 0.045 + 0.06 * R() * R(), R()); }      /* the bulge */
    while (ng < NGAL * 0.90) { const [r, th] = armAt(), w = 0.10 + 0.085 * r; put(Math.max(0.05, r + w * gauss()), th + 0.5 * w * gauss() / Math.max(r, 0.6), 0.10 * gauss(), 0, 0.035 + 0.075 * R() * R() * R(), R()); }      /* the arms */
    while (ng < NGAL) { const r = GR * Math.sqrt(R()); put(r, 6.2832 * R(), 0.16 * gauss(), 0, 0.03 + 0.03 * R(), R()); } }      /* the disc between them */
  const qg = new THREE.InstancedBufferGeometry(); qg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); qg.setIndex([0, 1, 2, 2, 1, 3]);
  for (const [nm, arr, k] of [['aG', qP, 3], ['aS', qS, 4], ['aK', qK, 4]]) qg.setAttribute(nm, new THREE.InstancedBufferAttribute(arr, k)); qg.instanceCount = ng;
  const qmat = new THREE.ShaderMaterial({ uniforms: U, ...blend,
    vertexShader: /* glsl */`
      attribute vec3 aG; attribute vec4 aS, aK; uniform vec2 uLateRes; uniform float uHoloGain; varying vec3 vCol; varying vec2 vQ; ${POSE}
      const vec3 GN = vec3(0.2591, -0.4318, 0.8640), G1 = vec3(0.9578, 0.0, -0.2873), G2 = vec3(0.1240, 0.9019, 0.4136);      /* the disc's normal (towards the lens, a little down and to the right) and its two axes */
      void main() { vCol = vec3(0.0); vQ = position.xy; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (uMOn <= 0.0) return;
        float t = uMT, kind = aK.x, rr = aK.w, r = aG.x, th = aG.y - t * (0.07 + 0.42 / (1.0 + r)), armS, light, sz = aK.y;
        vec3 q = GALC + G1 * (r * cos(th)) + G2 * (r * sin(th)) + GN * aG.z, nr = normalize(q - GALC + vec3(0.0, 0.0, 0.001)), p = mPose(q, 3.0, 0.0, nr, armS);
        float hv = mHist(0.10 + 0.55 * rr), voice = 0.50 + 1.25 * uMVoice + 1.0 * hv * hv;      /* IT ANSWERS THE VOICE: the whole of it at once, and a wave out along the arms */
        vec3 col = mix(mix(vec3(0.78, 0.90, 1.0), vec3(0.26, 0.50, 1.0), smoothstep(0.03, 0.34, rr)), vec3(0.55, 0.18, 1.0), smoothstep(0.34, 0.95, rr + 0.25 * (aK.z - 0.5)));
        if (kind < 0.5) { light = 1.45 * (0.9 + 1.6 * exp(-rr * 5.0)) * (0.55 + 0.9 * pow(max(0.0, sin(t * (1.5 + 4.0 * aS.z) + 6.283 * aS.w)), 3.0)) * (1.0 - 0.6 * smoothstep(0.8, 1.05, rr)); if (aK.z > 0.94 && rr > 0.25) { col = vec3(1.0, 0.40, 0.74); light *= 1.7; sz *= 1.5; } if (aK.z < 0.10) { col = vec3(0.86, 0.93, 1.0); light *= 1.5; } }
        else if (kind < 1.5) { light = 0.034 * (1.0 - 0.5 * rr); /* (look 1: 0.050: the haze hid the points) */ col *= vec3(0.85, 0.9, 1.0); }
        else { light = sz > 1.5 ? 0.10 : sz > 0.7 ? 0.30 : 1.0; col = mix(vec3(0.42, 0.62, 1.0), vec3(0.86, 0.94, 1.0), sz > 1.5 ? 0.0 : sz > 0.7 ? 0.5 : 1.0); sz *= 1.0 + 0.25 * uMVoice; }
        light *= voice * smoothstep(0.80, 1.0, uMGather) * ${f1(GK)};
        if (uMBurst > 0.0) mBurst(p, light, nr, -1.0, aS);
        if (light <= 0.002) return;
        vec3 Pw = mWorld(p); float dL = length(cameraPosition - Pw); light *= smoothstep(0.5, 2.4, dL);
        vec4 vc = modelViewMatrix * vec4(Pw, 1.0); if (-vc.z < 0.5) return; float H = uLateRes.y > 8.0 ? uLateRes.y : 720.0, px = 0.5 * H * projectionMatrix[1][1] / -vc.z, rpx = sz * uMSize * px, rp = kind > 0.5 ? max(rpx, 1.0) : clamp(rpx, 0.75, 0.006 * H), gain = kind > 0.5 ? 1.0 : min(1.0, rpx * rpx / (rp * rp));
        gl_Position = projectionMatrix * vec4(vc.xyz + vec3(position.xy, 0.0) * (rp / px), 1.0);
        vCol = col * uHoloGain * light * gain * uMLevel; }`,
    fragmentShader: /* glsl */`varying vec3 vCol; varying vec2 vQ;
      void main() { float d = length(vQ), disc = exp(-3.2 * d * d) * (1.0 - smoothstep(0.85, 1.0, d)) * 1.5; if (disc * max(max(vCol.r, vCol.g), vCol.b) < 0.0015) discard;
        gl_FragColor = vec4(vCol * disc, 0.0);
        #include <colorspace_fragment>
      }` });
  const gal = new THREE.Mesh(qg, qmat); gal.frustumCulled = false; gal.renderOrder = 4.1; gal.name = 'holo-act-figure2-galaxy';
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'holo-act-figure2'; if (nbd) mesh.add(body); if (ng) mesh.add(gal); /* v11 holofigE */
  const skull = (K.f2Eye ?? 0) > 0 ? createSkullEye(K, voiceAt) : null; if (skull) mesh.add(skull.group);      // v11 holofigE: THE EYE IN THE SKULL (act/skulleye.js)
  const pmat = new THREE.ShaderMaterial({ uniforms: U, ...blend,
    vertexShader: /* glsl */`
      attribute vec3 aP, aN; attribute vec4 aS, aK; uniform vec2 uLateRes; uniform float uHoloGain; varying vec3 vCol; varying vec2 vQ; ${POSE}
      void main() { vCol = vec3(0.0); vQ = position.xy; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (uMOn <= 0.0) return;
        float t = uMT, kind = aK.x, armS, light = 1.0, sz = 0.06; vec3 nr = aN, p = aP, col = vec3(1.0, 0.62, 0.18);
        if (kind > 0.5 && kind < 1.5) { /* THE CORE: it beats with the voice */ p = CORE + (aP - CORE) * (1.0 + 0.5 * uMVoice + 0.06 * sin(t * 2.2)) + vec3(0.0, 0.32 * uMBreath, 0.0); armS = -1.0;
          light = (0.22 + 0.9 * uMVoice) * (0.5 + 0.9 * exp(-aK.z * 0.8)); sz = mix(0.05, 0.13, aS.y); col = mix(vec3(1.0, 0.74, 0.32), vec3(1.0, 0.95, 0.82), 0.4 + 0.6 * uMVoice); }
        else { p = mPose(aP, aK.y, t * 0.17 * aK.w, nr, armS);
          if (kind < 0.5) { /* DUST: shed from the surface, it drifts out and falls */ float per = 2.4 + 3.2 * aS.x, u = fract(t / per + aS.y);
            p += nr * (0.3 + 1.7 * u) * (0.4 + aS.w) + vec3(0.8 * sin(t * 1.3 + 9.0 * aS.x) * u, -(1.0 * u + 8.0 * u * u) * (0.5 + 0.9 * aS.w), 0.8 * cos(t * 1.1 + 7.0 * aS.z) * u);
            light = smoothstep(0.0, 0.05, u) * (1.0 - u) * (1.0 - u) * 1.9 * (0.6 + 1.2 * pow(max(0.0, sin(t * (3.0 + 8.0 * aS.z) + 6.283 * aS.w)), 6.0)); sz = mix(0.045, 0.10, aS.z); col = mix(vec3(1.0, 0.36, 0.04), vec3(1.0, 0.60, 0.18), aS.w); }
          else if (kind > 3.5) { /* AN EMBER: it leaves the head or a shoulder, rises, and is drawn in again */ float per = 2.6 + 3.4 * aS.x, u = fract(t / per + aS.y), e = sin(3.14159 * smoothstep(0.0, 0.8, u));
            if (aK.y > 2.5) { /* v11 holofigD: from the crown they RISE and go out above it, cooling to teal and violet: an open crown over the head, nothing round or behind it */ p += nr * (0.3 + 0.9 * aS.w) * u + vec3(1.8 * sin(t * 0.9 + 9.0 * aS.x) * u, (2.5 + 8.5 * aS.w) * u, 1.8 * cos(t * 0.8 + 7.0 * aS.y) * u); e = smoothstep(0.0, 0.12, u) * pow(1.0 - u, 1.5); }
            else p += nr * e * (0.5 + 1.5 * aS.w) + vec3(0.8 * sin(t * 1.3 + 9.0 * aS.x), 1.2 + 4.0 * aS.w * aS.w, 0.8 * cos(t * 1.1 + 7.0 * aS.y)) * e * e; light = (0.20 + 0.8 * e) * (0.55 + 1.5 * pow(max(0.0, sin(t * (3.0 + 8.0 * aS.z) + 6.283 * aS.w)), 6.0)); sz = mix(0.05, 0.13, aS.z * aS.z); col = aK.y > 2.5 ? mix(vec3(1.0, 0.55, 0.12), mix(vec3(0.05, 0.72, 0.60), vec3(0.42, 0.20, 1.0), u), smoothstep(0.12, 0.6, u)) : mix(vec3(1.0, 0.55, 0.12), vec3(1.0, 0.30, 0.03), e * e); }
          else if (kind > 2.5) { /* THE FOUNTAIN: the column of light under the waist pours down in sparks */ float per = 1.1 + 1.3 * aS.x, u = fract(t / per + aS.y); p = aP + vec3(0.0, 0.32 * uMBreath, 0.0); p.xz *= 1.0 - 0.45 * u; p.y -= 2.0 * u + 9.0 * u * u * (0.6 + 0.8 * aS.w);
            light = smoothstep(0.0, 0.1, u) * (1.0 - u) * 1.6 * (0.6 + 1.2 * pow(max(0.0, sin(t * (4.0 + 9.0 * aS.z) + 6.283 * aS.w)), 4.0)); sz = mix(0.05, 0.12, aS.z); col = mix(vec3(1.0, 0.50, 0.09), vec3(1.0, 0.82, 0.5), aS.w * aS.w * (1.0 - u)); col = mix(col, mix(vec3(0.05, 0.72, 0.60), vec3(0.42, 0.20, 1.0), u), 0.40 * smoothstep(0.55, 0.95, u)); /* v11 holofigD */ /* v11 holofigE: (was 0.85 from 0.2: the column fell in teal and violet bands; it falls gold and cools only as it goes out) */ }
          else { /* A NODE: a small star on a filament; it answers the voice as it passes */ light = (0.35 + 1.8 * mHist(aK.z)) * (0.5 + 1.3 * pow(max(0.0, sin(t * (2.0 + 5.0 * aS.z) + 6.283 * aS.w)), 4.0)); sz = mix(0.10, 0.22, aS.y * aS.y); col = vec3(1.0, 0.88, 0.62); } }
        float foot = kind > 2.5 && kind < 3.5 ? smoothstep(-53.0, -45.0, p.y) : smoothstep(-46.0, -37.0, p.y + 3.0 * (aS.x - 0.5)); if (foot <= 0.0) return; { float gf = uMGather * 1.2; light *= foot * smoothstep(gf, gf - 0.10, kind > 0.5 && kind < 1.5 ? 0.0 : aK.z); }
        if (uMBurst > 0.0) mBurst(p, light, nr, armS, aS);
        if (light <= 0.002) return;
        vec3 Pw = mWorld(p); float dL = length(cameraPosition - Pw); light *= smoothstep(0.5, 2.4, dL);      /* (as the points figure in live: the lens flies 3 to 6 m over the arm) */
        vec4 vc = modelViewMatrix * vec4(Pw, 1.0); if (-vc.z < 0.5) return; float H = uLateRes.y > 8.0 ? uLateRes.y : 720.0, px = 0.5 * H * projectionMatrix[1][1] / -vc.z, rpx = sz * uMSize * px, r = clamp(rpx, 0.75, 0.009 * H), gain = min(1.0, rpx * rpx / (r * r));
        gl_Position = projectionMatrix * vec4(vc.xyz + vec3(position.xy, 0.0) * (r / px), 1.0);
        vCol = col * 0.78 * uHoloGain * light * gain * uMLevel; }`,
    fragmentShader: /* glsl */`varying vec3 vCol; varying vec2 vQ;
      void main() { float d = length(vQ), disc = exp(-3.2 * d * d) * (1.0 - smoothstep(0.85, 1.0, d)) * 1.5; if (disc * max(max(vCol.r, vCol.g), vCol.b) < 0.002) discard;
        gl_FragColor = vec4(vCol * disc, 0.0);
        #include <colorspace_fragment>
      }` });
  const lines = new THREE.Mesh(pg, pmat); lines.frustumCulled = false; lines.renderOrder = 4; lines.name = 'holo-act-figure2-points';
  // ITS GOLD LIGHT ON WHAT IS NEAR IT (the mannequin's own late pass, unchanged)
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const GU = { tLateDepth: LATE.uniforms.tLateDepth, uLateRes: LATE.uniforms.uLateRes, uLateProj: LATE.uniforms.uLateProj, uGC: { value: new THREE.Vector3(...manWorld([0, -20, 2])) }, uGA: { value: new THREE.Vector3(...manWorld([MAN_SH[0] + ARM.local[0] * 20, MAN_SH[1] + ARM.local[1] * 20, MAN_SH[2] + ARM.local[2] * 20])) },
    uGL: { value: new THREE.Vector2(0, 0) }, uGInv: { value: new THREE.Matrix4() }, uGP: { value: new THREE.Vector2(1, 1) } };
  const glow = new THREE.Mesh(gg, new THREE.ShaderMaterial({ uniforms: GU, depthTest: false, depthWrite: false, transparent: true, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`varying vec2 vN; void main() { vN = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */`uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj, uGL, uGP; uniform vec3 uGC, uGA; uniform mat4 uGInv; varying vec2 vN;
      void main() { float d = texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x, L = uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); if (!(L > 0.0) || L > 900.0) discard;
        vec3 w = (uGInv * vec4(vN.x * L * uGP.x, vN.y * L * uGP.y, -L, 1.0)).xyz, a = w - uGC, b = w - uGA; float k = uGL.x * 900.0 / (900.0 + dot(a, a)) * exp(-length(a) / 170.0) + uGL.y * 400.0 / (400.0 + dot(b, b)) * exp(-length(b) / 120.0);
        gl_FragColor = vec4(vec3(1.0, 0.60, 0.20) * k, 0.0); }` })); glow.frustumCulled = false; glow.name = 'holo-act-figure2-glow';
  glow.onBeforeRender = (r, s, cam) => { GU.uGInv.value.copy(cam.matrixWorld); GU.uGP.value.set(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5]); };
  // v11 holofigC: THE RAIN IN ITS LIGHT (the points figure's own, holo7, unchanged): 9 000 falling streaks round it, lit gold by their nearness to the chest and to the arm (with the glow: `holo.manGlow=0` takes both out)
  const NRN = 9000, rg = new THREE.InstancedBufferGeometry(), ra = new Float32Array(NRN * 4); rg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); rg.setIndex([0, 1, 2, 2, 1, 3]);
  for (let i = 0; i < NRN; i++) { ra[4 * i] = (R() - 0.5) * 120; ra[4 * i + 1] = R(); ra[4 * i + 2] = -22 + R() * 96; ra[4 * i + 3] = R(); } rg.setAttribute('aR', new THREE.InstancedBufferAttribute(ra, 4)); rg.instanceCount = NRN;
  const RU = { uLateRes: LATE.uniforms.uLateRes, uMO: U.uMO, uMR: U.uMR, uMN: U.uMN, uMT: U.uMT, uMArmAx: U.uMArmAx, uRL: { value: new THREE.Vector2(0, 0) } };
  const rain = new THREE.Mesh(rg, new THREE.ShaderMaterial({ uniforms: RU, ...blend,
    vertexShader: /* glsl */`attribute vec4 aR; uniform vec2 uLateRes, uRL; uniform vec3 uMO, uMR, uMN, uMArmAx; uniform float uMT; varying vec3 vCol; varying vec2 vQ;
      void main() { vQ = position.xy; float sp = 26.0 + 14.0 * aR.w, y = 22.0 - mod(uMT * sp + aR.y * 90.0, 90.0); vec3 p = vec3(aR.x, y + position.y * 2.6, aR.z), a = p - vec3(0.0, -20.0, 2.0), b = p - (vec3(${MAN_SH.map(f1).join(', ')}) + uMArmAx * 20.0);
        float k = uRL.x * 500.0 / (500.0 + dot(a, a)) + uRL.y * 220.0 / (220.0 + dot(b, b)); vec3 Pw = uMO + uMR * p.x + vec3(0.0, p.y, 0.0) + uMN * p.z; vec4 vc = modelViewMatrix * vec4(Pw, 1.0); if (-vc.z < 1.0 || k < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); return; }
        float px = 0.5 * (uLateRes.y > 8.0 ? uLateRes.y : 720.0) * projectionMatrix[1][1] / -vc.z, w = 0.035, r = max(w * px, 0.6); vc.x += position.x * r / px; vCol = vec3(1.0, 0.66, 0.24) * k * min(1.0, w * px / r) * 2.2; gl_Position = projectionMatrix * vc; }`,
    fragmentShader: /* glsl */`varying vec3 vCol; varying vec2 vQ; void main() { gl_FragColor = vec4(vCol * (1.0 - abs(vQ.x)) * sin(3.1416 * vQ.y), 0.0);
        #include <colorspace_fragment>
      }` })); rain.frustumCulled = false; rain.renderOrder = 4; rain.name = 'holo-act-figure2-rain';
  const GL = K.manGlow ?? 3, hist = U.uMHist.value;
  return { mesh, lines, glow, rain, U, count: n + m, lattice: fils, skull /* v11 holofigE */,
    /** B: the beats (score.js BEAT); h: the hologram's frame; still: the clip's still on show */
    update(h, B, still, lens /* v11 holofigE: the lens's place (act.js), for the Eye's look */) { const on = cl((h - B.manIn) / (B.manOn - B.manIn)), vis = on > 0 && h < B.end + 2; mesh.visible = lines.visible = vis; glow.visible = rain.visible = vis && GL > 0; if (!vis) return; const t = h / 24;
      const sc = 526 + 1.1 * h, sp = h < B.letGo ? 1 : 0; void still;      /* v11 holofigC: (as the points figure since holo7: the loader's still is stale on the first frame of a farm job) */
      const v3 = s => (voiceAt(s - 1.5) + voiceAt(s) + voiceAt(s + 1.5)) / 3;
      const e2 = (voiceAt(sc - 2) + voiceAt(sc - 1) + voiceAt(sc) + voiceAt(sc + 1) + voiceAt(sc + 2)) / 5 * sp, e8 = (voiceAt(sc - 8) + voiceAt(sc - 4) + voiceAt(sc) + voiceAt(sc + 4) + voiceAt(sc + 8)) / 5 * sp;
      for (let i = 0; i < 16; i++) hist[i] = v3(sc - i * 1.75) * sp;      /* (a syllable takes a second from the core to a filament's end) */
      U.uMT.value = t; U.uMOn.value = on; U.uMGather.value = on; U.uMVoice.value = e2; U.uMBreath.value = Math.sin(t * 1.75);
      /* (the Eye is placed after the head's pose is set, below) */
      /* the head: it turns slowly from side to side and to what it says, and INCLINES with the speech */
      U.uMHead.value.set(0.13 * Math.sin(t * 0.83 + 0.4) + 0.06 * Math.sin(t * 2.1 + 1.3) + 0.05 * (e8 - 0.35), 0.035 * Math.sin(t * 1.37) + 0.17 * (e2 - 0.3) * (0.6 + 0.4 * Math.sin(t * 0.6)) + 0.10 * e8, 0.05 * Math.sin(t * 0.61 + 2.0));
      /* THE ARM: from its side up to the line from its shoulder to his window (score.js ARM.local): the mannequin's own lines */
      { const k = sm((h - B.armOut) / (B.armOutEnd - B.armOut)), T = ARM.local; U.uMArmK.value = k; if (typeof K.f2Yaw === 'number') FIG_YAW.value = K.f2Yaw * Math.PI / 180; if (K.f2YawAB) FIG_YAW.value = K.f2YawAB[Math.round(h) % 2] * Math.PI / 180; /* v11 holobody2: (f2YawAB [even, odd]: two turns in one job, for choosing) */ const x = AX0[0] + (T[0] - AX0[0]) * k, y = AX0[1] + (T[1] - AX0[1]) * k, z = AX0[2] + (T[2] - AX0[2]) * k + 0.25 * Math.sin(Math.PI * k); const l = Math.hypot(x, y, z); U.uMArmAx.value.set(x / l, y / l, z / l); }
      U.uMEye.value = skull ? skull.update(h, B, U, lens, e2) : 0;      // v11 holofigE
      const a = (h - B.letGo) / 24; U.uMBurst.value = a;
      { const h0 = B.end - ((ARM.toWin - RUN.exit) - 6) / RUN.v; /* v11 holofigC: (6 m BEHIND the lens, as the points figure since holo7: the arm is whole under the lens; it was 9 m before it) */ U.uMArmGo.value.set((h0 - B.letGo) / 24, ARM_LEN / RUN.v / 24); void runS; }
      const body = on * (a <= 0 ? 1 : Math.exp(-a / 0.5)), armL = on * sm((h - B.armOut) / (B.armOutEnd - B.armOut)) * (1 - sm((h - (B.end - 30)) / 24)); GU.uGL.value.set(GL * body * (0.8 + 0.5 * e2), GL * 0.55 * armL); RU.uRL.value.set(GL / 3 * body * (0.8 + 0.5 * e2), GL / 3 * 0.8 * armL); },
    setWind(x, y, z) { U.uMWind.value.set(x, y, z); } }; }
