// end5/reach.js (v11 end5): the builder `reach`. OWNS: HER from H2 (deck clock 2.42 after his step) to the end.
//   Law and choreography: lab/v11/end5/ARCH.md. Shared: ./kit.js, ./plan.js. Measure: node lab/v11/end5/tools/measure.mjs. The story of this file: lab/v11/end5/reach/README.md.
//   (Round 1 of this file, the dive without air: lab/v11/end5/reach/r1/reach_r1.js.)
//
// ROUND 2: THE DIVE HAS AIR UNDER IT. What she does (the deck's clock d, seconds after his step; deck metres: the lip is z 0, she heads for -z, her left is -x):
//   2.42   H2: her RIGHT foot comes down at (0.14, 1.78); pelvis at z 1.96, 3.0 m/s, the trunk 10.6 degrees forward (a stance of kit.makeRun, from `hold`)
//   A      2.42 .. T.off: THE TAKE-OFF is that stance: she does not rise out of it: she lets herself go forward and down over the foot (the trunk goes over, the
//          arms are thrown out ahead, the left leg stays behind her) and the right leg drives her off its ball
//   F      T.off .. T.td: IN THE AIR (kit.makeFlight): her centre of mass on a parabola, her turning from the one angular momentum she left with; body long, a little
//          hollow, both hands going for the steel ahead of her, the left lower
//   C      T.td: her LEFT palm meets the steel beside the lip; the right a little later; the arms give; chest, then hips come down; she slides on chest and hips,
//          fast at first and dying away (T.stop), and lies: pelvis at (0.11, 0.345), head and shoulders over the edge, both palms on the steel beside her
//   then   she finds him (head), and in the set-up `reach` (on the SCREEN's frames) the right hand leaves the steel: the shoulder girdle goes forward and down over the
//          lip, the elbow opens (never past 166 degrees), the wrist comes into the line, the fingers open last. The left palm never moves again.
//   hands  her hand acts on the screen's time (the stretch, uneven: index and middle lead; the last push; the grasp at nothing, finger by finger, the thumb last; the
//          hand that hangs); `below`: she stays down, the arm sinks towards the plumb, the hand goes soft, her head sinks.
// Everything before T.td is a function of d only (the flight is found once, when the first frame is posed); pose is a pure function of st (d, tau).
// bind(ctx) -> { pose(st), lens, T (the instants), flights, diag ... }.
import * as THREE from 'three';
import { HAND, mixHand } from '/assets/characters/pose.js';
import { FOOT } from '/src/film/gait.js';
import { herHandAt } from '../end3act.js';      // (a circle of imports: used only when a frame is posed)
import { handQuatW, handPointW } from '../end3kit.js';

const PI = Math.PI, DEG = PI / 180, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), XA = new THREE.Vector3(1, 0, 0), YA = new THREE.Vector3(0, 1, 0);
// hands (as end3act.js has them: they are private there)
const SPLAY = { Thumb: [-4, -26, 0, 0, 0], Index: [-7, 3, 2, 9], Middle: [-9, 3, 2, 1], Ring: [-7, 4, 2, -8], Pinky: [-5, 6, 3, -17] };
const PRESS = { Thumb: [-6, -22, 0, 6, 4], Index: [11, 9, 5, 10], Middle: [12, 9, 5, 2], Ring: [13, 9, 5, -7], Pinky: [12, 8, 5, -16] }, NOM_HER = mixHand(HAND.relaxed, SPLAY, 0.9), NOM_HIS = mixHand(HAND.relaxed, HAND.flat, 0.72);
const GRASP = { Thumb: [24, 26, 24, 38, 36], Index: [68, 84, 50, 2], Middle: [72, 90, 56, 0], Ring: [76, 90, 56, -1], Pinky: [78, 86, 52, -3] }, HANGS = mixHand(HAND.relaxed, HAND.flat, 0.22), LIMP = mixHand(HAND.relaxed, HAND.flat, 0.45);
// round 2 (the critics: "four stiff parallel rods"): the hand at full stretch is UNEVEN: index and middle lead, the ring and the little finger cannot follow and stay a little bent
const REACHING = { Thumb: [-6, -29, 0, -3, -5], Index: [-16, -4, -8, 12], Middle: [-18, -4, -8, 2], Ring: [-4, 9, 6, -9], Pinky: [1, 15, 10, -19] }, FING = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
const LIP = { x: -0.4, y: 0.004, z: 0.142 };      // end4's LIP_FLAT: the middle of her left palm against PLAN.reach.x, over the deck, in from the edge
/** A cubic through (t0: p0, v0) and (t1: p1, v1). -> [p, v] */
const herm = (t, t0, t1, p0, v0, p1, v1) => { const T = t1 - t0, u = Math.min(1, Math.max(0, (t - t0) / T)), u2 = u * u, u3 = u2 * u;
  return [(2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * T * v0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * T * v1, ((6 * u2 - 6 * u) * p0 + (3 * u2 - 4 * u + 1) * T * v0 + (-6 * u2 + 6 * u) * p1 + (3 * u2 - 2 * u) * T * v1) / T]; };
/** From (p0, v0) to p1 at a steady deceleration: it arrives with no speed after 2 (p1 - p0) / v0 and stays. */
const brake = (t, t0, p0, v0, p1) => { const T = 2 * (p1 - p0) / v0, x = Math.min(T, Math.max(0, t - t0)); return p0 + v0 * x - v0 / (2 * T) * x * x; }, brakeT = (p0, v0, p1) => 2 * (p1 - p0) / v0;

export function bind(ctx) { const { actors, O, PLAN, kit } = ctx, her = actors.her, hero = actors.hero, rig = her.rig, b = rig.bones, s = ctx.s.her, { sm, sm5, lerp, clamp } = kit;
  const H2 = PLAN.H2, D0 = 2.42 /* v11 owner10 endrelease: the dive's take-off stance stays at deck clock 2.42 (it was H2.d: PLAN.H2.d is the RELEASE now, 1.06; PLAN.H2.her is still that stance) */, RX = PLAN.reach.x, LIEZ = PLAN.reach.lieZ, GAP = PLAN.reach.gap, HX = ctx.c('hands'), BX = ctx.c('below'), RC = ctx.c('reach');
  // ---- the instants and the numbers (deck seconds; metres; degrees) -------------------------------------------------------------------------------------------
  const RUN = { v: H2.her.v, Ts: 0.4 - 0.02 * H2.her.v, lean: 4 + 2.2 * H2.her.v }; RUN.tc = 0.62 * RUN.Ts; RUN.tf = RUN.Ts - RUN.tc; RUN.depth = 9.81 * RUN.tf * RUN.tc / (2 * PI); RUN.y0 = 0.94 * 1.0399 * s; RUN.vy0 = -RUN.depth * PI / RUN.tc;
  // the take-off (the end of the stance A): how long the foot is on the deck; the pelvis' height and sinking; the body's pitch and how fast it goes over (deg/s); her speed then
  /* round 3 (the motion critic: her centre of mass went down at 16 to 17 m/s2 with a foot on the deck): the stance is 0.05 s longer and the pelvis leaves H2 sinking at vy0 and never faster than a body falls (7.6 m/s2 at most, then the leg takes some); the leg is longer at toe-off for it */
  const TO = { dt: 0.235, y: 0.68, vy: -1.3, vy0: -0.45, phi: 56, w: 255, v1: 3.0, ...(globalThis.__REACH_TO || {}) };
  const LIE = { y: 0.104, phi: 88.3 }, HIP = { dt: 0.17, dy: 0.012, vy: -0.5 }, SL = { n: 2.6 };      // how she lies; when her hips are down after the palm; the slide: z = lie + D (1 - u)^n (fast, then dying away)
  const T = { h2: D0, off: D0 + TO.dt, td: NaN, hips: NaN, stop: NaN, lOn: NaN }, footR = [H2.her.at[0], H2.her.at[1]], accA = (TO.v1 - RUN.v) / TO.dt;
  let FL = null, TD = null, K0 = null, ROT = null;      // the flight; her state as the palm lands; her right ankle in her own axes as the foot leaves
  const pathA = d => { const x = Math.max(0, d - D0); return { x: lerp(H2.her.hips[0], RX, sm(x / TO.dt)), y: herm(d, D0, T.off, RUN.y0, TO.vy0 ?? RUN.vy0, TO.y, TO.vy)[0], z: H2.her.hips[1] - (RUN.v * x + accA * x * x / 2), phi: herm(d, D0, T.off, RUN.lean, 20, TO.phi, TO.w)[0] }; };
  const slide = u => 1 - Math.pow(1 - clamp(u), SL.n);
  const pathC = d => { const t = d - T.td; return { x: lerp(TD.p[0], RX, sm(t / 0.2)), z: lerp(TD.p[2], LIEZ, slide(t / TD.Ts)),
    y: d < T.hips ? herm(d, T.td, T.hips, TD.p[1], TD.v[1], LIE.y + HIP.dy, HIP.vy)[0] : brake(d, T.hips, LIE.y + HIP.dy, HIP.vy, LIE.y), phi: herm(d, T.td, T.td + 0.22, TD.phi, TD.w, LIE.phi, 0)[0] }; };
  /** Her pelvis and her body's pitch at deck time d (in the air: the pitch only). */
  const path = d => { build(); return d < T.off ? pathA(d) : d < T.td ? { x: NaN, y: NaN, z: NaN, phi: TO.phi + FL.theta(d - T.off) / DEG } : pathC(d); };
  // ---- her shell against the deck (which vertices hang on which bones: found once) ----------------------------------------------------------------------------
  const REG = { trunk: /^(Hips|Spine|Spine1|Spine2|Neck|Head|HeadTop_End|LeftShoulder|RightShoulder)$/, legL: /^Left(UpLeg|Leg|Foot|ToeBase|Toe_End)$/, legR: /^Right(UpLeg|Leg|Foot|ToeBase|Toe_End)$/, shinL: /^Left(Leg|Foot|ToeBase|Toe_End)$/, shinR: /^Right(Leg|Foot|ToeBase|Toe_End)$/, armL: /^Left(ForeArm|Hand.*)$/, armR: /^Right(Arm|ForeArm|Hand.*)$/, handR: /^Right(ForeArm|Hand.*)$/, chest: /^(Spine1|Spine2|LeftShoulder|RightShoulder)$/, pelvis: /^(Hips|Spine)$/, head: /^(Neck|Head|HeadTop_End)$/ }, shell = [];
  rig.root.traverse(o => { if (!o.isSkinnedMesh) return; const g = o.geometry, n = g.attributes.position.count, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones, idx = {}; for (const k in REG) idx[k] = [];
    for (let i = 0; i < n; i++) { let bi = 0, bw = -1; for (let j = 0; j < 4; j++) { const w = sw.getComponent(i, j); if (w > bw) { bw = w; bi = si.getComponent(i, j); } } const bn = bones[bi].name.replace(/^mixamorig:?/, ''); for (const k in REG) if (REG[k].test(bn)) idx[k].push(i); }
    shell.push({ o, idx }); });
  const _v = V();
  /** How far (m) the lowest skin of a region is UNDER `clear` over the deck's top (only what is over the deck: beyond the edge the limit falls away, three in one). */
  const under = (key, clear) => { rig.root.updateMatrixWorld(true); let worst = -Infinity; for (const m of shell) { m.o.skeleton.update(); for (const i of m.idx[key]) { m.o.getVertexPosition(i, _v); _v.applyMatrix4(m.o.matrixWorld); const need = clear - 3 * Math.max(0, O[2] - _v.z) - (_v.y - O[1]); if (need > worst) worst = need; } } return worst; };
  const worst = key => { rig.root.updateMatrixWorld(true); let w = -Infinity, at = null; for (const m of shell) { m.o.skeleton.update(); for (const i of m.idx[key]) { m.o.getVertexPosition(i, _v); _v.applyMatrix4(m.o.matrixWorld); const need = 0 - 3 * Math.max(0, O[2] - _v.z) - (_v.y - O[1]); if (need > w) { w = need; at = [_v.x - O[0], _v.y - O[1], _v.z - O[2]]; } } } return { need: w, at }; };
  // ---- pieces of a pose -------------------------------------------------------------------------------------------------------------------------------------
  const W = (x, y, z) => V().set(x + O[0], y + O[1], z + O[2]), rootQ = phi => Q().setFromAxisAngle(YA, PI).multiply(Q().setFromAxisAngle(XA, phi * DEG)), SD = { L: 'Left', R: 'Right' }, mix3 = (a, c, u) => a.map((x, i) => lerp(x, c[i], u));
  const bump = u => (u <= 0 || u >= 1 ? 0 : Math.sin(PI * u) ** 2);
  const PL = kit.makePlants({ R: [{ t0: D0, t1: T.off, x: footR[0], z: footR[1], yaw: PI, on: 0.04, onDeg: 10, off: TO.dt * 0.6, offDeg: 58 }] }, { s });
  /** The trunk's own bend (root-free): a runner's; hollow as she throws herself out (chest and head up); the blow of the landing; flatter when she lies. */
  const spine = (d, roll = 0, pushK = 0, sag = 0, flat = 0) => { const arch = sm((d - D0 - 0.05) / 0.17), cr = TD ? bump((d - T.td) / 0.2) : 0, h = arch * (1 - 0.5 * flat);      // (sag: not used: flatter than this her hips leave the steel)
    rig.nudge('Hips', { pitch: -1 * arch });
    rig.nudge('Spine', { pitch: lerp(3, -4, h) + 3 * cr, yaw: 4 * roll, roll: 2 * roll }); rig.nudge('Spine1', { pitch: lerp(4, -6, h) + 4 * cr, yaw: 7 * roll + 1.5 * pushK, roll: 3 * roll }); rig.nudge('Spine2', { pitch: lerp(3, -5, h) + 3 * cr, yaw: 8 * roll + 2 * pushK, roll: 3 * roll + 1.5 * pushK }); };
  /** A foot that STANDS (kit.makePlants' one point); the root is placed. */
  const legPlant = (sd, d, phi) => { const S = SD[sd], sg = sd === 'L' ? 1 : -1, f = PL.at(sd, d), sn = Math.sin(f.yaw), cs = Math.cos(f.yaw), ankle = W(f.p[0] + sn * f.fwd, FOOT.ankle * s + f.up, f.p[1] + cs * f.fwd), pole = V().set(-sg * 0.1, 0.05, -1);
    const put = () => { rig.ikLeg(sd, ankle, pole); rig.setCQ(b[S + 'Foot'], Q().setFromAxisAngle(XA, (f.pitch - phi) * DEG)); b[S + 'ToeBase'].quaternion.setFromAxisAngle(XA, -Math.max(0, f.pitch) * DEG); rig.root.updateMatrixWorld(true); };
    put(); if (f.pitch > 10) for (let i = 0; i < 2; i++) { const up = under('leg' + sd, -0.003 * s); if (up <= 0.0003) break; ankle.y += up; put(); }      // (a foot on its ball: the skin under the ball turns down with the heel's rise: the foot rolls up on it)
    return { f, ankle }; };
  /** The shank's own angle in HER axes (0: straight down her body; + behind her). */
  const shankC = S => { const kn = rig.cp(b[S + 'Leg'], V()), an = rig.cp(b[S + 'Foot'], V()); return Math.atan2(-(an.z - kn.z), -(an.y - kn.y)) / DEG; };
  /** A leg that TRAILS: its ankle in HER OWN axes from the hip joint: k = [sideways, along the body towards the feet, behind her back, the foot's point (deg, + toes pointed), the toes' bend]. Root-free. */
  const legTrail = (sd, k, o = {}) => { const S = SD[sd], sg = sd === 'L' ? 1 : -1, hip = rig.cp(b[S + 'UpLeg'], V()), c = V().set(hip.x + sg * k[0], hip.y - k[1], hip.z - k[2]), pole = V().set(-sg * 0.1, 0, 1).applyQuaternion(rig.root.quaternion);
    const put = () => { rig.ikLeg(sd, rig.charToWorld(c.clone()), pole); rig.setCQ(b[S + 'Foot'], Q().setFromAxisAngle(XA, (shankC(S) + k[3]) * DEG)); b[S + 'ToeBase'].quaternion.setFromAxisAngle(XA, -(k[4] || 0) * DEG); rig.root.updateMatrixWorld(true); };
    put(); if (o.deck) for (let i = 0; i < 6; i++) { const up = under('shin' + sd, 0.001);      /* (shank and foot: the thigh lies as the pelvis has it) */ if (up <= 0.0003) break; c.add(V().set(0, up * 1.03 / s, 0).applyQuaternion(rig.root.quaternion.clone().invert())); put(); }
    if (o.deck) for (let i = 0; i < 5; i++) { const up = under('leg' + sd, 0.001); if (up <= 0.0005 || c.y <= hip.y - 0.893) break; c.y = Math.max(hip.y - 0.893, c.y - up * 3 / s); put(); } };      // (a knee that would sag into the steel: the leg straightens: it lies on its knee)
  /** An arm by where its wrist is in the CHEST's own axes, from the shoulder joint: [outwards, up (towards the head), forward] metres at a size of 1. */
  const chestPt = (sd, a) => { const F = kit.chestFrame(rig), sg = sd === 'L' ? 1 : -1; return rig.worldPos(SD[sd] + 'Arm', V()).addScaledVector(F.side, sg * a[0] * s).addScaledVector(F.up, a[1] * s).addScaledVector(F.fwd, a[2] * s); };
  const chestDir = (sd, a) => { const F = kit.chestFrame(rig), sg = sd === 'L' ? 1 : -1; return V().addScaledVector(F.side, sg * a[0]).addScaledVector(F.up, a[1]).addScaledVector(F.fwd, a[2]).normalize(); };
  // a hand flat on the steel: where its wrist is when the middle of its palm is at p (world), its fingers along `fd`
  const palmOf = { L: rig.handPoint('L', 'palm', V()).multiplyScalar(s), R: rig.handPoint('R', 'palm', V()).multiplyScalar(s) };
  const flat = (sd, p, fd) => { const q = handQuatW(sd, V().set(fd[0], 0, fd[1]).normalize(), V().set(0, 1, 0)).clone(); return { q, w: p.clone().sub(palmOf[sd].clone().applyQuaternion(q)) }; };
  /** A wrist is not bent further than `max` degrees from the forearm's line (a flat hand under a steep forearm: the heel of the hand comes up). */
  const wrist = (sd, max = 74) => { const hb = b[SD[sd] + 'Hand'], rest = rig.rest.get(hb).q, ang = 2 * Math.acos(clamp(Math.abs(hb.quaternion.dot(rest)), 0, 1)) / DEG; if (ang > max) hb.quaternion.copy(rest.clone().slerp(hb.quaternion.clone(), max / ang)); return ang; };
  const palmNow = sd => rig.worldPos(SD[sd] + 'Hand', V()).add(palmOf[sd].clone().applyQuaternion(rig.worldQuat(SD[sd] + 'Hand', Q())));
  const ARM = { fwd: [0.03, -0.20, 0.27], back: [0.07, -0.30, -0.17], landL: [0.22, -0.16, 0.42], landR: [0.22, -0.12, 0.43], up: [0.04, 0.10, 0.07] };      // a runner's hand in front of the chest; behind the hip; where the hands go for the steel (the chest is 60 to 70 degrees over by then); the way round (out and up, not through her own chest)
  const FDL = [[-0.35, -0.94], [-0.8, -0.6]], FDR = [[0.12, -1], [0.3, -0.95]], PALM = { L: [RX + LIP.x, LIP.z], R: [RX + 0.36, 0.045] }, GOT = { L: [0.02, 0.27], R: [0.13, 0.27], ...(globalThis.__REACH_GOT || {}) };      // the way the fingers of each flat hand point (as it lands; when she lies); where the palms end; how long after H2 the hands are where they land (s)
  const LEGF = { L: [0.05, 0.795, 0.28, 44, 0], R: [0.05, 0.795, 0.3, 42, 0] };      // the legs in the air: behind her, the knees a little bent, the feet pointed
  const LEGS = globalThis.__REACH_LEGS || [0.03, 0.6, 0.02, 20, 0];
  const armsAt = d => { const x = d - D0, goL = sm5((x - GOT.L[0]) / GOT.L[1]), goR = sm5((x - GOT.R[0]) / GOT.R[1]); return { goL, goR, aL: mix3(ARM.fwd, ARM.landL, goL).map((q, i) => q + ARM.up[i] * 4 * goL * (1 - goL)), aR: mix3(ARM.back, ARM.landR, goR).map((q, i) => q + ARM.up[i] * 4.6 * goR * (1 - goR)) }; };
  /** Legs and arms from H2 to the landing, root-free (the chest's and her own axes only): what the flight is made of. In A the right leg is put on its foot afterwards. */
  const limbsAF = d => { const x = d - D0, tA = d - T.off;
    legTrail('L', mix3(mix3([0.0, 0.5, 0.4, 28, 0], LEGS, sm(x / TO.dt)), LEGF.L, sm((tA - 0.0) / 0.2)));      // (the left leg swings through as in a stride, and in the air both legs go back and up TOGETHER: what one takes about her long axis the other gives)
    if (tA >= 0 && K0) legTrail('R', mix3(K0.R, LEGF.R, sm(tA / 0.17)).map((q, i) => i === 2 ? q + 0.022 * sm(tA / 0.04) * (1 - sm(tA / 0.2)) : q));      // (the foot goes UP first: off the steel within a hundredth of a second)
    const { goL, goR, aL, aR } = armsAt(d);
    rig.setHand('L', mixHand(mixHand(HAND.relaxed, SPLAY, sm(goL * 2)), PRESS, sm(goL * 2.2 - 1.6))); rig.setHand('R', mixHand(HAND.relaxed, SPLAY, lerp(0.25, 0.85, sm(goR * 2))));
    kit.reachArm(rig, 'L', chestPt('L', aL), { pole: chestDir('L', mix3([0.6, -0.6, -0.5], [0.75, 0.15, -0.6], goL)), maxExt: 0.97 }); kit.reachArm(rig, 'R', chestPt('R', aR), { pole: chestDir('R', mix3([0.6, -0.6, -0.5], [0.75, 0.15, -0.6], goR)), maxExt: 0.97 });
    rig.root.updateMatrixWorld(true); return { goL, goR }; };
  /** After the root is where it is: what looks at the world. The hands turn flat to the steel as they come to it. */
  const flatHands = d => { const x = d - D0; for (const sd of ['L', 'R']) { const go = sm5((x - GOT[sd][0]) / GOT[sd][1]), wq = sm(go * 1.5 - 0.3), fd = sd === 'L' ? FDL[0] : FDR[0]; if (wq <= 0) continue;
    const hb = b[SD[sd] + 'Hand'], qa = rig.cq(hb, Q()), qc = Q().copy(rig.root.quaternion).invert().multiply(flat(sd, V(), fd).q); rig.setCQ(hb, qa.slerp(qc, wq)); wrist(sd); } rig.root.updateMatrixWorld(true); };
  const fin = (v, x, y, z) => (Number.isFinite(v.x + v.y + v.z) ? v : v.set(x + O[0], y + O[1], z + O[2]));
  const head = (kb = -1) => { const hisHead = fin(hero.rig.worldPos('Head', V()), 0, 0.5, -0.6), sinkB = sm(kb / 40), lidB = sm((kb - 30) / 13);
    { const qc = rig.worldQuat('Spine2', Q()), g = hisHead.clone().sub(rig.worldPos('Head', V())).normalize().applyQuaternion(qc.clone().invert()), th = clamp(Math.atan2(g.y, g.z) / DEG, -40, 60), ps = clamp(Math.asin(clamp(g.x, -1, 1)) / DEG, -38, 38) * (1 - 0.5 * sm((th - 30) / 30));
      const q = Q().setFromAxisAngle(XA, -th * DEG).multiply(Q().setFromAxisAngle(YA, ps * DEG)), qn = Q().slerp(q, 0.5); b.Neck.quaternion.copy(qn); b.Head.quaternion.copy(qn.clone().invert().multiply(q)); }
    if (kb > 0) { const sinkH = sm(kb / 12), SK = globalThis.__REACH_SINK || [22, 36, -9], qn = b.Neck.quaternion.clone(), qh = b.Head.quaternion.clone();      /* round 3 (heart: "propped ... like someone leaning over a balcony"): her head is DOWN by the twelfth frame of `below` (it sank a little over forty), towards the arm that hangs; as far as the lip's face lets it */
      for (let k = 1; k > 0.05; k -= 0.2) { b.Neck.quaternion.copy(qn); b.Head.quaternion.copy(qh); rig.nudge('Neck', { pitch: SK[0] * sinkH * k }); rig.nudge('Head', { pitch: SK[1] * sinkH * k + 3 * lidB, roll: SK[2] * sinkH * k }); rig.root.updateMatrixWorld(true); if (under('head', 0.004) <= 0) break; } }      // round 2: in `below` her head SINKS (the one slow thing in that picture)
    rig.root.updateMatrixWorld(true); };
  const setRoot = (P, rot = null) => { rig.root.position.set(O[0], O[1], O[2]); rig.root.quaternion.copy(rootQ(P.phi)); if (rot) { const rv = V().fromArray(rot), an = rv.length(); if (an > 1e-9) rig.root.quaternion.premultiply(Q().setFromAxisAngle(rv.multiplyScalar(1 / an), an)); } }, putHips = P => { rig.root.updateMatrixWorld(true); const h = rig.worldPos('Hips', V()); rig.root.position.add(W(P.x, P.y, P.z).sub(h)); rig.root.updateMatrixWorld(true); };
  // ---- A: the stance she throws herself from ---------------------------------------------------------------------------------------------------------------------
  const poseA = d => { const P = pathA(d); rig.reset(); setRoot(P); spine(d); putHips(P); limbsAF(d); return legPlant('R', d, P.phi); };
  const shape = t => { rig.reset(); spine(T.off + t); limbsAF(T.off + t); };
  // ---- the flight, found once ---------------------------------------------------------------------------------------------------------------------------------------
  function build() { if (FL) return; const h = 1 / 480, keepP = rig.root.position.clone(), keepQ = rig.root.quaternion.clone(), snap = rig.snapshot(), cA = k => { poseA(T.off - k * h); return kit.comRig(rig, V()); };
    const c2 = cA(2), c1 = cA(1), r = poseA(T.off), c0 = kit.comRig(rig, V()), v0 = c0.clone().multiplyScalar(3).addScaledVector(c1, -4).add(c2).multiplyScalar(1 / (2 * h));
    { const S = 'Right', hip = rig.cp(b[S + 'UpLeg'], V()), c = rig.worldToChar(r.ankle.clone()); K0 = { R: [-(c.x - hip.x), hip.y - c.y, hip.z - c.z, r.f.pitch - TO.phi - shankC(S), Math.max(0, r.f.pitch)] }; }
    const q0 = rootQ(TO.phi); FL = kit.makeFlight({ rig, shape, q0, com0: c0.toArray(), v0: v0.toArray(), axis: [-1, 0, 0], w0: TO.w * DEG, t1: 0.5 });
    // what her limbs take about the other two axes (the legs and arms do not move alike), her whole body gives back too: a few degrees of roll and yaw, found once
    { const hh = 1 / 240, N = Math.ceil(0.5 / hh), PT = [], CC = [], Lv = V(), M = new THREE.Matrix3(); ROT = { h: hh, x: new Float64Array(N + 1), y: new Float64Array(N + 1), z: new Float64Array(N + 1) };
      for (let i = 0; i <= N; i++) { FL.place(i * hh); const pts = kit.bodyPoints(rig, new Float64Array(kit.SEGMENTS.length * 8)); PT.push(pts); CC.push(kit.comOf(pts, V())); }
      const Lat = i => kit.angMom(PT[Math.max(0, i - 1)], PT[Math.min(N, i + 1)], (Math.min(N, i + 1) - Math.max(0, i - 1)) * hh, Lv).clone(); let w0 = V();
      const Wat = i => { const p = PT[i], c = CC[i]; let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0; for (let j = 0; j < p.length; j += 4) { const m = p[j + 3], x = p[j] - c.x, y = p[j + 1] - c.y, z = p[j + 2] - c.z; xx += m * (y * y + z * z); yy += m * (x * x + z * z); zz += m * (x * x + y * y); xy -= m * x * y; xz -= m * x * z; yz -= m * y * z; }
        const L = Lat(i); return V().set(0, -L.y, -L.z).applyMatrix3(M.set(xx, xy, xz, xy, yy, yz, xz, yz, zz).invert()); };      // (the turning that gives back what the limbs took about the two other axes: the whole tensor, so that nothing is taken from the pitch)
      for (let i = 1; i <= N; i++) { const w = Wat(i); ROT.x[i] = ROT.x[i - 1] + hh * (w0.x + w.x) / 2; ROT.y[i] = ROT.y[i - 1] + hh * (w0.y + w.y) / 2; ROT.z[i] = ROT.z[i - 1] + hh * (w0.z + w.z) / 2; w0 = w; } }
    // the landing: the instant the left hand's skin meets the steel
    const low = t => { air(t); flatHands(T.off + t); return under('armL', 0.0015); }; let a = 0.05, e = 0.45; for (let t = 0.06; t < 0.45; t += 1 / 120) { if (low(t) >= 0) { e = t; break; } a = t; } for (let i = 0; i < 14; i++) { const m = (a + e) / 2; if (low(m) >= 0) e = m; else a = m; }
    const tf = e, at = t => { air(t); flatHands(T.off + t); return rig.worldPos('Hips', V()); }, pm = at(tf - h), p = at(tf), pl = palmNow('L'), pr = palmNow('R'), vel = p.clone().sub(pm).multiplyScalar(1 / h);
    TD = { tf, q: (air(tf), rig.root.quaternion.clone()), rot: (k => [ROT.x[k], ROT.y[k], ROT.z[k]].map(x => x * ROTK))(Math.round(tf / ROT.h)), p: [p.x - O[0], p.y - O[1], p.z - O[2]], v: vel.toArray(), phi: TO.phi + FL.theta(tf) / DEG, w: FL.omega(tf) / DEG, palmL: [pl.x - O[0], pl.y - O[1], pl.z - O[2]], palmR: [pr.x - O[0], pr.y - O[1], pr.z - O[2]], com: FL.com(tf).toArray(), v0: v0.toArray() };
    TD.Ts = Math.max(0.05, SL.n * (TD.p[2] - LIEZ) / Math.max(0.5, -TD.v[2])); T.td = T.off + tf; T.hips = T.td + HIP.dt; T.stop = T.td + TD.Ts; T.lOn = T.td; T.ext = [T.stop + 0.13, T.stop + 0.31]; T.roll = [T.stop + 0.04, T.stop + 0.24]; T.fing = [T.stop + 0.24, T.stop + 0.34];      // (T.ext, T.roll, T.fing: about when the arm goes out on the deck's clock, for the sound: the acting itself is on the frames of `reach`)
    // (T.lOn: index.js reads it for a footfall: it is the palm's landing now)
    flights[0].from = T.off; flights[0].to = T.td;
    rig.mix(snap, snap, 0); rig.root.position.copy(keepP); rig.root.quaternion.copy(keepQ); rig.root.updateMatrixWorld(true); }
  /** Her whole body in the air at flight time t. */
  const ROTK = globalThis.__REACH_ROTK ?? 0;
  const air = t => { FL.place(t); if (!ROT || !ROTK) return; const x = clamp(t / ROT.h, 0, ROT.y.length - 1.001), i = Math.floor(x), f = x - i, rv = V().set(lerp(ROT.x[i], ROT.x[i + 1], f), lerp(ROT.y[i], ROT.y[i + 1], f), lerp(ROT.z[i], ROT.z[i + 1], f)).multiplyScalar(ROTK), an = rv.length();
    const q = an > 1e-9 ? Q().setFromAxisAngle(rv.multiplyScalar(1 / an), an) : Q(), c = kit.comRig(rig, V()); rig.root.quaternion.premultiply(q); rig.root.position.sub(c).applyQuaternion(q).add(c); rig.root.updateMatrixWorld(true); };
  const flights = [{ who: 'her', from: D0 + TO.dt, to: D0 + TO.dt + 0.2, clock: 'd' }];
  // ---- C: on the steel ------------------------------------------------------------------------------------------------------------------------------------------------
  /** ROUND 3 (motion and heart: "two time rates in one picture"): the reach is on the DECK's clock, as he is on his: `reach` shows it slowed (CLOCKS.reach), so she is slowed with
   *  everything else in that picture. k = 0 at the cut into `reach`, NR (its frames) at the cut into `hands`, in equal parts of the deck's time between (whatever rate the integrator
   *  gives the set-up, the arm is on its way through all of it and is long at its last frame); before the cut: frames of the deck's own time; after: the screen's frames. */
  let KR = null; const kRof = (d, tau) => { if (!(d >= T.stop)) return -99; if (!KR) { let a = NaN, e = NaN; try { a = ctx.clocks.d(RC + 1e-6); e = ctx.clocks.d(HX - 1e-6); } catch (x) {} KR = { a, e, n: (HX - RC) * 24, ok: e > a + 1e-4 }; }
    if (!KR.ok) return (tau - RC) * 24; return d <= KR.a ? (d - KR.a) * 24 : tau >= HX ? KR.n + (tau - HX) * 24 : KR.n * (d - KR.a) / (KR.e - KR.a); };
  function poseC(d, tau) { const P = pathC(d), t = d - T.td, kR = kRof(d, tau), kHX = (tau - HX) * 24, kb = (tau - BX) * 24, kE = (tau - ctx.c('eyeD')) * 24, sag = sm(kE / 30);
    const roll = sm((kR + 4) / 22), HH = herHandAt(kHX, NOM_HER), pushK = HH.pushK, sinkB = sm(kb / 40), hang = HH.hang, drop = HH.drop, u = slide(t / TD.Ts);
    const un = 1 - sm(t / 0.12); setRoot(P, un > 0 ? TD.rot.map(x => x * un) : null); spine(d, roll, pushK, sag, sm((kR + 3) / 10)); putHips(P);      // (her chest comes down on the steel as the shoulder goes out, not before: till then she is up on her hands, looking for him)      // (the little roll she landed with goes as the steel takes her)
    // nothing of her trunk goes into the steel: what would is carried by that much (she lies ON it)
    for (let i = 0; i < 2; i++) { const up = under('trunk', 0.0012); if (up <= 0.0001) break; rig.root.position.y += up; rig.root.updateMatrixWorld(true); }
    // legs: they trail, come down behind her, and lie (the shins are thrown up a hand's breadth as her hips come down; the toes drag)
    const lie = sm(t / 0.24), kick = bump((d - T.hips + 0.06) / 0.2), tr = (k, j) => mix3(k, [0.012 + 0.012 * j, 0.893, -0.045, 52, 0], lie).map((q, i) => i === 2 ? q + (0.07 + 0.03 * j) * kick : i === 1 ? q - 0.035 * kick : q);
    legTrail('R', tr(LEGF.R, 0), { deck: true }); legTrail('L', tr(LEGF.L, 1), { deck: true });
    head(kb);
    // ---- the LEFT arm: its palm is on the steel from T.td: it skids a hand's breadth with her and stays for good; the elbow gives back beside her ribs ----------------
    { const uu = slide(t / (0.7 * TD.Ts)), p = W(lerp(TD.palmL[0], PALM.L[0], uu), lerp(TD.palmL[1], LIP.y, sm(t / 0.05)), lerp(TD.palmL[2], PALM.L[1], uu)), FLt = flat('L', p, mix3(FDL[0], FDL[1], sm(t / TD.Ts))), tgt = FLt.w;
      const pole = chestDir('L', mix3([0.6, -0.6, -0.5], [0.75, 0.15, -0.6], armsAt(d).goL)).lerp(V().set(-0.3, 0.6, 0.7).lerp(V().set(0.0, 0.1, 1.0), sm(t / TD.Ts)), sm(t / 0.1)).normalize(), put = () => { kit.reachArm(rig, 'L', tgt, { pole, maxExt: 0.985 }); rig.setCQ(b.LeftHand, Q().copy(rig.root.quaternion).invert().multiply(FLt.q)); wrist('L'); rig.root.updateMatrixWorld(true); };
      rig.setHand('L', mixHand(mixHand(HAND.relaxed, SPLAY, 1), PRESS, sm(0.6 + t / 0.1))); put();
      for (let i = 0; i < 2; i++) { const up = under('armL', 0.0015); if (up <= 0.0002) break; tgt.y += up; put(); } }
    // ---- the RIGHT arm: comes down beside the lip a little after the left and takes her too; in `reach` it leaves the steel and goes out and down after his hand --------
    { const wr = sm5(t / 0.075), uu = slide((t - 0.05) / (0.75 * TD.Ts)), g = sm5((d - T.stop + 0.04) / 0.14), z1 = Math.max(PALM.R[1], TD.palmR[2] - 0.06),      /* it skids a little with her; and as she stops it claws forward over the steel to the lip's edge (what she does before the arm goes out; it stays on the steel: it carries her) */
        pB = W(lerp(TD.palmR[0], PALM.R[0], g), LIP.y, lerp(lerp(TD.palmR[2], z1, uu), PALM.R[1], g)), FR = flat('R', pB, mix3(FDR[0], FDR[1], sm(t / TD.Ts)));
      const AT = armsAt(d), tgt0 = chestPt('R', AT.aR).lerp(FR.w, wr), pole0 = chestDir('R', mix3([0.6, -0.6, -0.5], [0.75, 0.15, -0.6], AT.goR)).lerp(V().set(0.55, 0.55, 0.6), sm(t / 0.1)).normalize(), over = sm((kR + 3) / 31), E = sm((kR + 1) / 30), gapNow = GAP + 0.14 * Math.pow(1 - clamp(kR / 34), 2) /* round 3 (heart: "the gap fixed at 5.5 cm for 17 frames"): the gap is never constant in `reach`: it closes through the whole set-up and is at its least six frames into `hands` */, fing = sm((kR - 16) / 14), sh = rig.worldPos('RightArm', V());
      // fingers: flat on the steel; opening as the arm goes out; then the hand's own acting in `hands` (uneven, finger by finger), and soft in `below`
      const base = mixHand(mixHand(mixHand(HAND.relaxed, SPLAY, 0.85), PRESS, sm(wr * 2 - 0.6) * (1 - over)), NOM_HER, fing); let hand = kHX > 0 ? fingers(kHX, NOM_HER, HH.trem ?? 0) : base; if (sinkB > 0) hand = mixHand(hand, LIMP, sm(kb / 30) * 0.8); rig.setHand('R', hand);
      let tgt = tgt0.clone(), pole = pole0.clone(), maxExt = 0.985, aim = null;
      const line = sh => { tgt = tgt0.clone(); pole = pole0.clone(); // the line from her shoulder to his hand (to where its fingertips would be with the hand open); never steeper than an arm can hang clear of the deck's face
        const his = fin(handPointW(hero.rig, 'L', 'middleTip', V(), NOM_HIS), 0.2, -0.45, -0.75), dir = his.clone().sub(sh), dist = dir.length() || 1; dir.multiplyScalar(1 / dist); if (-dir.z < 0.34) { dir.z = -0.34 * Math.hypot(dir.x, dir.y) / Math.sqrt(1 - 0.34 * 0.34); dir.normalize(); }
        if (sinkB > 0) dir.lerp(V().set(0, -1, -0.4).normalize(), 0.9 * sinkB).normalize();      // round 2, `below`: the arm is not held out any more: it sinks towards the plumb (and never comes back)
        const len = kit.armLen(rig), handLen = handPointW(rig, 'R', 'middleTip', V(), NOM_HER).distanceTo(rig.worldPos('RightHand', V())), full = (0.989 + 0.004 * pushK) * (1 - 0.03 * sinkB);
        const want = len * lerp(0.6, full, E), most = dist - gapNow - handLen, L = Math.max(len * 0.5, Math.min(want, most));      // (her fingers never nearer his than the gap: she is that much too late)
        const trem = (0.0013 * Math.sin(tau * 44) + 0.0009 * Math.sin(tau * 71 + 1)) * E * (HH.trem !== undefined ? 0.4 + HH.trem : 0.4) * (1 - hang), sway = (hang + 0.6 * sinkB) * 0.009 * Math.sin(tau * 5.2) * (1 - 0.5 * sinkB);
        const w = sh.clone().addScaledVector(dir, L); w.x += 0.6 * sway; w.y += trem - drop * (1 - 0.5 * sinkB) + 0.4 * sway; w.z += sway;
        tgt.lerp(w, over); tgt.y += 0.06 * s * 4 * over * (1 - over); { const v = tgt.clone().sub(sh), m = lerp(tgt0.distanceTo(sh), w.distanceTo(sh), over), l = v.length(); if (l < m && l > 1e-6) tgt.copy(sh).addScaledVector(v, m / l); } /* round 3: the hand's distance from the shoulder grows all the way (it swung round the shoulder with the elbow shut at 64 degrees and opened only then: two movements) */ /* (on its way out the hand does not pass through her own shoulder: the elbow is not folded shut) */ pole = pole.lerp(V().set(0.9, 0.05, -0.3), over).normalize(); maxExt = lerp(0.985, 0.9905 + 0.004 * pushK, over); aim = { dir: V().set(dir.x, dir.y - 0.3 * hang, dir.z).normalize(), w: sm5((kR - 3) / 18) }; };
      if (over > 0) { line(sh); kit.reachArm(rig, 'R', tgt, { pole, maxExt, clavMax: 26 }); line(rig.worldPos('RightArm', V())); }
      const put = () => { const r = kit.reachArm(rig, 'R', tgt, { pole, maxExt, clavMax: 26, clav: over <= 0 }), qFlat = Q().copy(rig.root.quaternion).invert().multiply(FR.q), _q0 = (rig.setCQ(b.RightHand, qFlat), wrist('R'));
        if (aim && aim.w > 0.001) { const qb = b.RightHand.quaternion.clone(); kit.aimHand(rig, 'R', aim.dir, V().set(0.25, 1, 0.1), { max: 60 }); b.RightHand.quaternion.copy(qb.slerp(b.RightHand.quaternion, aim.w)); } rig.root.updateMatrixWorld(true); return r; };
      const r = put(); for (let i = 0; i < 2; i++) { const up = under('handR', 0.0015); if (up <= 0.0002) break; tgt.y += up; put(); }
      now.E = E; now.over = over; now.elbow = r.elbow; now.short = r.short; now.kR = kR; }
    rig.root.updateMatrixWorld(true); }
  /** HER right hand k frames into `hands` (round 2): the stretch is uneven and strains (a slow drift under the tremor); the grasp at nothing closes finger by finger
   *  over ten frames, the thumb last; then it hangs (end3act.js herHandAt has the wrist's part: push, drop, hang: kept). */
  const fingers = (k, base, amp) => { const hand = {}, late = { Thumb: [0.45, 4.6, 0.5], Index: [0, 0, 0], Middle: [0.08, 0.9, 0.12], Ring: [0.38, 2.0, 0.3], Pinky: [0.5, 3.0, 0.42] }, F4 = (a, c, u) => a.map((x, i) => lerp(x, c[i], u));
    FING.forEach((f, i) => { const o = late[f], s1 = sm((k - 11 * o[0]) / 7), s2 = sm((k - 41 - o[1]) / 6), s3 = sm((k - 61 - 14 * o[2]) / 17);
      const row = F4(F4(F4(base[f], REACHING[f], s1), GRASP[f], s2), HANGS[f], s3), t = amp * (1.9 * Math.sin(k * 1.45 + i * 2.1) + 0.8 * Math.sin(k * 2.3 + i * 1.3)) + 1.3 * s3 * Math.sin(k * 0.36 + i * 0.9) + 1.5 * s1 * (1 - s2) * Math.sin(k * 0.21 + i * 1.9);
      if (f === 'Thumb') row[1] += 0.8 * t; else { row[0] += t; row[1] += 0.35 * t; } hand[f] = row; }); return hand; };

  // ==== v11 owner10 endrelease: THE RELEASE (event 6 of lab/v11/end5/BRIEF7.md) =====================================================================================
  // From the deck's clock REL.d0 (1.06 = the first frame of `free`: endpin's hand-over, lab/v11/fix/endpin/NOTE_FOR_ENDRELEASE.md) she is this file's. She lies PRONE, hips (0, 2.30),
  // head to him, the right arm long on the deck, the left palm under her shoulder; nobody touches her. t = d - REL.d0, in `free` (poseG):
  //   0.00-0.26  the right hand comes back under her shoulder; the head is up            0.10-0.44  BOTH PALMS PUSH: chest and hips come off the steel, the left leg long behind on its toes
  //   0.12-0.44  THE RIGHT KNEE COMES UNDER HER (the foot is set on its ball at z 2.60)     0.44-0.76  SHE DRIVES off that foot, forward and up in one motion; the palms leave the steel (0.44-0.56)
  //   0.78 left foot down (z 1.99) . 1.02 right foot down (z 1.48): each step longer and quicker, the trunk coming up from 80 to 38 degrees: her pelvis' speed is ONE smooth rise 0 > 3 m/s
  // After the cut to him (`back`, `eyeC`) the set-up `dive` takes her up RUNNING (poseR: kit.makeRun at PLAN.H2's 3.0 m/s, written to END on the H2 footfall, so the dive that follows is
  // untouched): left foot down, flight, right foot down = the take-off. THE DECK IS ONLY 2.3 m LONG FROM WHERE SHE LAY: the picture of `dive` begins 1.25 m further back than `free` left her
  // (an overlap of the action across the cut to him). globalThis.__REL = {...} overrides the numbers.
  const REL = { d0: 1.06, z0: 2.30, v: 3.0, t0: 0.25, T: 1.0, pR: [0.14, 2.60], pL: [0.0, 1.99], pR2: [0.15, 1.48], pL2: [0.03, 0.85], tR: [0.12, 0.44, 0.76, 1.02, 1.24], tL: [0.50, 0.78, 1.00, 1.26], in: 0.75, ...(globalThis.__REL || {}) };
  const crv = K => t => { const n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (t > K[i + 1][0]) i++;
    const m = j => (j <= 0 || j >= n - 1 ? 0 : (K[j + 1][1] - K[j - 1][1]) / (K[j + 1][0] - K[j - 1][0])); return herm(t, K[i][0], K[i + 1][0], K[i][1], m(i), K[i + 1][1], m(i + 1))[0]; };
  const GK = { y: crv([[0, 0.125], [0.10, 0.125], [0.28, 0.30], [0.44, 0.43], [0.62, 0.60], [0.80, 0.71], [1.0, 0.77], [1.3, 0.80]]), phi: crv([[0, 88.3], [0.10, 88], [0.28, 80], [0.44, 71], [0.62, 60], [0.80, 49], [1.0, 39], [1.3, 31]]),
    pR: crv([[0.44, 40], [0.58, 22], [0.76, 62]]), pL: crv([[0.78, 18], [0.87, 10], [1.0, 58]]), pR2: crv([[1.02, 18], [1.11, 10], [1.24, 55]]) };
  const gI = u => (u <= 0 ? 0 : u < 1 ? u * u * u - u * u * u * u / 2 : 0.5 + (u - 1)), gP = t => ({ x: 0.1 * sm((t - 0.2) / 0.5) /* (to her right at once: her left arm, swinging back, clears the hanging hand of the one that stands at her left) */, y: GK.y(t), z: REL.z0 - REL.v * REL.T * gI((t - REL.t0) / REL.T), phi: GK.phi(t) });
  const LEGLEN = 0.845 / 0.95 * s, relD = (p, o) => [p.x - O[0], p.y - O[1], p.z - O[2]];
  const spineG = t => { const e = sm(t / 0.15) * (1 - sm((t - 0.46) / 0.3)), r = sm((t - 0.5) / 0.3), w = t > 0.6 ? Math.cos(PI * (t - 0.78) / 0.245) * sm((t - 0.6) / 0.15) : 0;
    rig.nudge('Spine', { pitch: -4 * e + 3 * r, yaw: 2 * w }); rig.nudge('Spine1', { pitch: -6 * e + 4 * r, yaw: 4 * w }); rig.nudge('Spine2', { pitch: -5 * e + 3 * r, yaw: 4 * w }); };
  const rootG = t => { const P = gP(t); rig.reset(); setRoot(P); spineG(t); putHips(P); if (t < 0.36) for (let i = 0; i < 2; i++) { const up = under('trunk', 0.0012); if (up <= 0.0001) break; rig.root.position.y += up; rig.root.updateMatrixWorld(true); } return P; };
  const hipJ = sd => relD(rig.worldPos(SD[sd] + 'UpLeg', V()));
  /** A leg long behind her on the deck (lying; then on its toes as her hips rise: the toes are dragged a few centimetres). The rig's root is placed for t. */
  const plank = (sd, t) => { const hj = hipJ(sd), w = 1 /* (endpin's pose: her toes are dug in as she lies: ankle 0.12, toes 0.026) */, ya = 0.118 * s / 0.95, r = 0.983 * LEGLEN; return { a: [sd === 'L' ? -0.11 : 0.11, ya, hj[2] + Math.sqrt(Math.max(0.01, r * r - (hj[1] - ya) * (hj[1] - ya)))], pitch: lerp(140, 102, w), toe: 55 * w, pole: [0, -1, -0.15], deck: true }; };
  /** A foot on its BALL at (px, pz): the ball does not move while the heel rises or sinks. */
  const onBall = (px, pz, pitch, sd) => { const [fwd, up] = kit.pitched(pitch); return { a: [px, FOOT.ankle * s + up * s, pz - fwd * s], pitch, toe: Math.min(55, Math.max(0, pitch)), pole: [sd === 'L' ? -0.1 : 0.1, 0.05, -1] }; };
  const swingG = (A, B, u, lift, kick) => { const h = sm(u), bell = Math.sin(PI * u) ** 2; return { a: [lerp(A.a[0], B.a[0], h), lerp(A.a[1], B.a[1], h) + lift * bell, lerp(A.a[2], B.a[2], h)], pitch: lerp(A.pitch, B.pitch, sm(u)) + kick * Math.sin(PI * Math.min(1, u * 1.6)) ** 2 * (1 - u), toe: 0, pole: A.pole.map((x, i) => lerp(x, B.pole[i], sm(u / 0.5))), deck: true }; };
  const legW = (sd, f, phi) => { const S = SD[sd], ank = W(f.a[0], f.a[1], f.a[2]), pole = V().fromArray(f.pole).normalize(), put = () => { rig.ikLeg(sd, ank, pole); rig.setCQ(b[S + 'Foot'], Q().setFromAxisAngle(XA, (f.pitch - phi) * DEG)); b[S + 'ToeBase'].quaternion.setFromAxisAngle(XA, -(f.toe || 0) * DEG); rig.root.updateMatrixWorld(true); };
    put(); if (f.deck) for (let i = 0; i < 3; i++) { const up = under('shin' + sd, 0.001); if (up <= 0.0003) break; ank.y += up; put(); } };
  const footG = (sd, t) => { const tt = sd === 'R' ? REL.tR : REL.tL;      // (hip joints at other instants are read by placing the root there: do this BEFORE the root is placed for t)
    if (sd === 'R') { if (t < tt[0]) { rootG(t); return plank('R', t); } const B = onBall(REL.pR[0], REL.pR[1], GK.pR(Math.max(tt[1], Math.min(tt[2], t))), 'R'); B.pole = [lerp(0.5, 0.1, sm((t - 0.5) / 0.25)), lerp(-0.15, 0.05, sm((t - 0.5) / 0.25)), -1];
      if (t < tt[1]) { rootG(tt[0]); const A = plank('R', tt[0]); return swingG(A, B, (t - tt[0]) / (tt[1] - tt[0]), 0.07, 0); } if (t < tt[2]) return B;
      const C = onBall(REL.pR2[0], REL.pR2[1], GK.pR2(Math.max(tt[3], Math.min(tt[4], t))), 'R'); if (t < tt[3]) return swingG(B, C, (t - tt[2]) / (tt[3] - tt[2]), 0.2, 55); return C; }
    if (t < tt[0]) { rootG(t); return plank('L', t); } const B = onBall(REL.pL[0], REL.pL[1], GK.pL(Math.max(tt[1], Math.min(tt[2], t))), 'L');
    if (t < tt[1]) { rootG(tt[0]); const A = plank('L', tt[0]); return swingG(A, B, (t - tt[0]) / (tt[1] - tt[0]), 0.13, 38); } if (t < tt[2]) return B;
    const C = onBall(REL.pL2[0], REL.pL2[1], 18, 'L'); return swingG(B, C, Math.min(1, (t - tt[2]) / (tt[3] - tt[2])), 0.2, 55); };
  const RUNARM = { fwd: [0.03, -0.17, 0.30], back: [0.07, -0.36, -0.08] };
  function poseG(t) { const fR = footG('R', t), fL = footG('L', t), P = rootG(t); legW('R', fR, P.phi); legW('L', fL, P.phi);
    const wR = 0.5 + 0.5 * Math.cos(PI * (t - 0.78) / 0.245);      // the arms as she runs: the RIGHT arm is forward as the left foot comes down (0.78), back as the right does (1.02)
    for (const sd of ['L', 'R']) { const hb = b[SD[sd] + 'Hand'], free = sm((t - (sd === 'L' ? 0.44 : 0.46)) / 0.12), wf = sd === 'R' ? wR : 1 - wR, tuck = sm((t - 0.44) / 0.3);
      const pal = sd === 'L' ? [-0.37, LIP.y, 1.78] : (() => { const u = sm5((t - 0.03) / 0.23); return [lerp(0.20, 0.27, u), LIP.y + 0.045 * Math.sin(PI * u) ** 2, lerp(1.37, 1.84, u)]; })();
      const FLt = flat(sd, W(pal[0], pal[1], pal[2]), sd === 'L' ? [-0.3, -0.95] : [0.14, -1]), air = chestPt(sd, mix3(mix3(RUNARM.back, RUNARM.fwd, 0.5), mix3(RUNARM.back, RUNARM.fwd, wf), tuck)), tgt = FLt.w.clone().lerp(air, free);
      if (free > 0 && free < 1) tgt.y += 0.05 * 4 * free * (1 - free);
      const pole = chestDir(sd, mix3([0.75, 0.15, -0.6], [0.6, -0.6, -0.5], free));
      rig.setHand(sd, mixHand(mixHand(mixHand(HAND.relaxed, SPLAY, 0.9), PRESS, sm(t / 0.12) * (1 - free)), HAND.relaxed, free));
      const put = () => { kit.reachArm(rig, sd, tgt, { pole, maxExt: 0.985 }); if (free < 1) { const qa = rig.cq(hb, Q()), qc = Q().copy(rig.root.quaternion).invert().multiply(FLt.q); rig.setCQ(hb, qa.slerp(qc, 1 - free)); wrist(sd); } rig.root.updateMatrixWorld(true); };
      put(); if (free < 0.5) for (let i = 0; i < 2; i++) { const up = under(sd === 'L' ? 'armL' : 'handR', 0.0015); if (up <= 0.0002) break; tgt.y += up; put(); } }
    head(); rig.root.updateMatrixWorld(true); }
  // ---- the run INTO the take-off (`dive` before H2): kit.makeRun at H2's speed, its last footfall IS H2's (the right foot at PLAN.H2.her.at at D0); at D0 the pose is poseA's ------------
  const OVR = (H2.her.hips[1] - footR[1]) / (0.62 * RUN.Ts * RUN.v), RIN = kit.makeRun({ from: [footR[0] - 0.045 * s, footR[1]], dir: PI, v: RUN.v, s, t1: D0, last: 'R', n: 4, over: OVR });
  { const L = RIN.stances.L, R = RIN.stances.R, l = L[L.length - 1]; l.x = -0.075; R[R.length - 2].x = -0.015; L.push({ ...l, t0: l.t0 + 2 * RIN.Ts, t1: l.t1 + 2 * RIN.Ts, z: l.z - 2 * RIN.Ts * RUN.v }); R[R.length - 1] = { ...R[R.length - 1], x: footR[0], z: footR[1], t1: T.off, off: TO.dt * 0.6, offDeg: 58 }; }
  const PLR = kit.makePlants(RIN.stances, { s }), TLo = D0 - RIN.Ts + RIN.tc; let KL = null;      // (TLo: her left foot leaves the deck; KL: its ankle in her own axes then)
  const rootR = d => { const r = RIN.root(d), P = { x: H2.her.hips[0] - 0.15 * sm((D0 - d - 0.08) / 0.25) /* (she comes through between the two that stand, on the middle line, and bears to her right for the take-off) */, y: r.y, z: H2.her.hips[1] + RUN.v * (D0 - d), phi: RUN.lean + 2.5 * sm((D0 - d) / 0.3) }; rig.reset(); setRoot(P); spine(D0); putHips(P); return P; };
  const plantR = (sd, d, P) => { const S = SD[sd], f = PLR.at(sd, d), ankle = W(f.p[0], FOOT.ankle * s + f.up, f.p[1] - f.fwd), pole = V().set(sd === 'L' ? -0.1 : 0.1, 0.05, -1); rig.ikLeg(sd, ankle, pole); rig.setCQ(b[S + 'Foot'], Q().setFromAxisAngle(XA, (f.pitch - P.phi) * DEG)); const put = () => { rig.ikLeg(sd, ankle, pole); rig.setCQ(b[S + 'Foot'], Q().setFromAxisAngle(XA, (f.pitch - P.phi) * DEG)); b[S + 'ToeBase'].quaternion.setFromAxisAngle(XA, -Math.max(0, f.sup ? f.pitch : 0) * DEG); rig.root.updateMatrixWorld(true); }; put(); if (f.sup && f.pitch > 10) for (let i = 0; i < 2; i++) { const up = under('leg' + sd, -0.003 * s); if (up <= 0.0003) break; ankle.y += up; put(); } return ankle; };
  function poseR(d) { d = Math.max(D0 - REL.in, d);
    if (!KL) { const P0 = rootR(TLo), an = plantR('L', TLo, P0), hip = rig.cp(b.LeftUpLeg, V()), c = rig.worldToChar(an.clone()), f = PLR.at('L', TLo); KL = [c.x - hip.x, hip.y - c.y, hip.z - c.z, f.pitch - P0.phi - shankC('Left'), 0]; }
    const P = rootR(d); plantR('R', d, P);
    if (d <= TLo) plantR('L', d, P); else legTrail('L', mix3(KL, [0.0, 0.5, 0.4, 28, 0], sm((d - TLo) / (D0 - TLo))));
    const w = 0.5 + 0.5 * Math.cos(PI * (D0 - d) / RIN.Ts);      // 1 at H2: the left arm forward, the right back (poseA's)
    rig.setHand('L', HAND.relaxed); rig.setHand('R', mixHand(HAND.relaxed, SPLAY, 0.25));
    const big = sm((D0 - d) / 0.2), AF = mix3(ARM.fwd, RUNARM.fwd, big), AB = mix3(ARM.back, RUNARM.back, big);      // (a harder arm drive than poseA begins with: it is poseA's at H2)
    kit.reachArm(rig, 'L', chestPt('L', mix3(AB, AF, w)), { pole: chestDir('L', [0.6, -0.6, -0.5]), maxExt: 0.97 }); kit.reachArm(rig, 'R', chestPt('R', mix3(AF, AB, w)), { pole: chestDir('R', [0.6, -0.6, -0.5]), maxExt: 0.97 });
    rig.root.updateMatrixWorld(true); head(); rig.root.updateMatrixWorld(true); }
  /** Her footfalls from the release on (scene seconds), for the sound: the right foot set under her, three steps in `free`; the two of `dive`. */
  const falls = () => { const a = ctx.c('free'), dv = ctx.c('dive'), d0 = D0 - (ctx.c('reach') - dv) + 21 / 24; return [{ t: a + REL.tR[1], foot: 'R', x: REL.pR[0], z: REL.pR[1] }, { t: a + REL.tL[1], foot: 'L', x: REL.pL[0], z: REL.pL[1] }, { t: a + REL.tR[3], foot: 'R', x: REL.pR2[0], z: REL.pR2[1] },
    ...RIN.falls.filter(f => f.t >= d0 - 0.02 && f.t < D0 - 0.02).map(f => ({ t: dv + f.t - d0, foot: f.foot, x: f.x, z: f.z })), { t: dv + D0 - d0, foot: 'R', x: footR[0], z: footR[1] }]; };
  // ==== (end of the release) ===========================================================================================================================================

  const now = {};
  function pose(st) { const d = st.d; if (!(d >= REL.d0)) return; build(); rig.reset(); rig.root.visible = true;      // v11 owner10 endrelease: from the release (it was d >= D0)
    if (st.tau < ctx.c('back') - 1e-9) poseG(d - REL.d0); else if (d < D0) poseR(d); /* v11 owner10 endrelease */ else if (d < T.off) { poseA(d); flatHands(d); head(); } else if (d < T.td) { air(d - T.off); flatHands(d); head(); } else poseC(d, st.tau);
    rig.root.updateMatrixWorld(true); }
  /** `dive` (round 2: "move the lens off the axis of her hips: three-quarter front, higher"): from over the lip's corner, at chest height, looking back up the deck at
   *  her: her head and her hands come at the lens, the air under her is seen against the deck, and she ends lying under it. */
  const lens = (name, tau, cam, H) => { if (name === 'reach' && !globalThis.__REACH_NOLENS) return { ...cam, look: [cam.look[0], cam.look[1] - 0.05, cam.look[2] - 0.3], focal: cam.focal * 0.88 };      /* round 3 (comic: "his head outside the frame's right edge"): the set-up's own lens, a little wider, looking 0.3 m further out over the drop: his head is at 0.65 to 0.77 of the half frame, the two hands in its middle (js/frame.mjs). NOT rendered. */
    if (name === 'free' && !globalThis.__REL_NOLENS) { const t = (tau - ctx.c('free')), L = globalThis.__REL_LENS || [-0.85, 0.32, 0.12, -0.05, 0.3, 1.9, 20], P = gP(Math.max(0, t)), k = sm((t - 0.2) / 0.6);      // v11 owner10 endrelease: low on the deck at the lip, from her front left quarter (HE is behind the lens: his clock stands in this set-up and from behind her he hung in the air in the middle of the picture: look 2): her face as she pushes up, the one that stood at her left beside her, the other behind; she comes at the lens and it goes up with her
      return { ...cam, pos: H.Wd([L[0], L[1], L[2]]), look: H.Wd([lerp(L[3], P.x, k), lerp(L[4], P.y - 0.1, k), lerp(L[5], P.z - 0.1, k)]), focal: L[6], fstop: 4, focusOn: rig.worldPos('Spine2', V()).toArray(), sway: 0.006, near: 0.04 }; }
    if (name !== 'dive') return null; const u = clamp((tau - ctx.c('dive')) / (RC - ctx.c('dive'))), e = 0.5 - 0.5 * Math.cos(PI * u);
    return { ...cam, pos: H.Wd([lerp(0.94, 1.0, e), lerp(0.62, 0.72, e), lerp(-0.42, -0.85, e)]), look: H.Wd([0.1, lerp(0.8, 0.1, e), lerp(1.25, 0.25, e)]), focal: 24 }; };      // (look 3: the lens ended 1.1 m from her and her forearm filled it: it draws back and up as she comes: 1.6 m at the end. NOT rendered since.)
  build();      // (endscene.js reads T.td and T.ext for the sound when the scene is bound)
  return { REL, falls, gP, poseG, poseR, /* v11 owner10 endrelease */ pose, lens, T, now, path, under, worst, flights, build, numbers: { RUN, TO, LIE, HIP, SL, get TD() { return TD; }, get K0() { return K0; } }, get FL() { return FL; } }; }
