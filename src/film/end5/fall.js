// end5/fall.js (v11 end5): the builder `fall`. OWNS: HE (hero), from ACT1.her to the end of the scene. Law and choreography: lab/v11/end5/ARCH.md. Hand-over: lab/v11/end5/fall/README.md.
// WHAT HE DOES NOW (round 2; every body motion is written from the FEET and the CENTRE OF MASS; nothing is a keyed pose):
//   standing   his feet are footfalls (kit.makePlants); his centre of mass is put over them by moving the pelvis (comStand: three passes) and it travels as a weight travels:
//              seeA   a real half step for her (the left foot, heel first, 0.33 m), his left hand goes out for her after the step has begun; the trunk goes past and is
//                     CHECKED; while his weight is over the left foot the right is set back 4 cm (its heel to the lip); the hand shuts and falls
//              seeB   he starts again, less (2 cm of weight, 3 degrees), and stands
//              sign   the weight first, then the left foot drawn back, its heel to the lip; the right arm rises (17 frames), the hand opens last, palm to her, is held
//                     0.9 s and is alive, softens, goes down (14 frames)
//   the plate  THE CAUSE IS THEIRS: he stands on a dump plate hinged at the lip (TRAP; made here, in the page's scene). Lamps blink, he looks down at it and back at
//              her; the plate tips up under his toes: his ankles give, the rest turns him about his heels (mkTilt); when his weight is past the hinge he goes over
//              about the lip, straight, chin level, eyes on her, arms low; at TH_R his heels leave it
//   the fall   from sR he is in the air (makeAir: the kit's makeFlight with air): the centre of mass on the path of a thrown body, turning backwards with the angular
//              momentum he left with; his knees give as the support goes (his toes clear the steel), then his legs come slowly to rest. His arms are STILL: a little
//              open from his sides; only the LEFT rises, once, up the line to her shoulder, to within GAP of where her fingers end
//   his clock  from `step` to `reach` it is THIS file's (mkClock): `step` at rate 1 throughout, then one rate in each set-up, each going on from the one before
// NOT IN THE KIT, ADDED HERE (ARCH.md: "if the kit lacks something, add it in YOUR file and say so"): makeAir = kit.makeFlight + (1) the AIR on the centre of mass
//   (quadratic drag, terminal speed VT = 36 m/s: exactly the law of today's fall, so that how deep he is under each memory, the mist and the white stay where the
//   light looks for them; it is 0.7 m/s2 at the end of the bold stretch) and (2) the AIR on his turning: from TA (after the bold stretch; he is at 10 m/s) the air
//   takes his angular momentum away, so that he comes to lie on his back (TH_END) and stays there. Until TA nothing but his own limbs can turn him (law 3).
// bind(ctx) -> { pose(st), flights, contacts: [], info() }.  pose is a pure function of st (tau, th): his body by `th` (his own clock) alone; `tau` only moves his fingers and his eyes.
import * as THREE from 'three';
import { HAND, mixHand, DIM } from '/assets/characters/pose.js';
import { FOOT } from '/src/film/gait.js';
import { END_CUT, STEP, REACH_BACK /* v11 endfix */ } from '../endplan.js';
import { hisHandAt } from '../end3act.js';

const DEG = Math.PI / 180, G = 9.81, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), XA = new THREE.Vector3(1, 0, 0), BACK = new THREE.Vector3(-1, 0, 0);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, sm5 = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const win = (t, a, b, fi, fo = fi) => sm((t - a) / fi) * (1 - sm((t - (b - fo)) / fo)), mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const qE = (pitch, yaw, roll = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * DEG, yaw * DEG, roll * DEG, 'YXZ'));
const SPLAY = { Thumb: [-4, -26, 0, 0, 0], Index: [-7, 3, 2, 9], Middle: [-9, 3, 2, 1], Ring: [-7, 4, 2, -8], Pinky: [-5, 6, 3, -17] }, NOM_HER = mixHand(HAND.relaxed, SPLAY, 0.9), NOM_HIS = mixHand(HAND.relaxed, HAND.flat, 0.72);
/** The numbers of his fall (globalThis.__END5_FALL overrides any of them: for the integrator and for looks). */
export const FALLP = { TH_R: 26,            // degrees he has gone over about the lip when his heels leave it (used when TRAP.SLIDE is 0)
  // THE DUMP PLATE (round 2: the cause of his fall is THEIRS): a steel plate that lies on the last 0.72 m of the deck, hinged at the lip; it is tipped up under him.
  TRAP: { on: 1, LEN: 0.72, HW: 0.46, T: 0.003, MAX: 32, DUR: 1.1,      // its length, half width, how far its top is over the deck (m); degrees it goes up to, in how many seconds
    A: 12,                                   // his ankles: degrees they give at most
    MU: [0.34, 0.16], SLIDE: 0,              // his soles on the steel: they hold up to atan(MU[0]) (19 degrees), then slide at MU[1]; metres of sole that pass the edge before his toes leave it
    HEEL: -0.004,                            // where the back of his heels is (deck z): on the hinge's line, a hair over the lip
    WARN: 1.05, GLANCE: [0.97, 0.20], LIGHT: 0.9, POINT: [0.22, 0.12, 30],        // the two lamps at the hinge blink from so long before it moves; his eyes go down to them and come back to her (seconds before it moves)
    DROP: [0.02, 0.2],                       // it falls back flat when it has thrown him: seconds after his heels leave it, and how long it takes (so it lies flat long before she comes)
    TUCK: [0.11, -0.27, 0.15, 0.232, 0.105] }, // as the support goes his knees give: his feet come up and back (m, his own frame) in so many seconds; it is what takes his toes clear of the steel. (round 3) AND THEY COME BACK: from [3] s in the air, over [4] s, his legs are long again (the critics: 'shanks upright, feet bolted to the plate'): in `back` he is one long body from heel to head
  AIR: 0.10,                                 // seconds of his fall that the set-up `step` still shows, AT THE SPEED THINGS FALL (the whole of `step` runs at rate 1 on his clock)
  SHARE: { eyeB: 0.42, free: 0, back: 0.50, eyeC: 0.08, dive: 0 },      /* (round 3: eyeB 0.17 > 0.42, back 0.68 > 0.50, eyeC 0.15 > 0.08: his legs cannot come long before his toes are under the nosing, 0.23 s in the air (js/lip.mjs): `back` begins with his feet already away from the lip and his legs nearly long) */      // how the rest of his fall, up to where `reach` takes him up, is shared between the set-ups: ONE rate in each, and each goes on from the one before
  S_GAP: 1.469,                              // his own clock (s after STEP) at which his arm, at its full length, is GAP short of her fingers (endplan.js CLOCKS: the hold of `hands`)
  GAP: 0.055, HER_FULL: 0.9915,              // m between the two hands' fingertips; how far of its length her arm goes (reach.js)
  VT: 36, TA: 0.80, TH_END: 100,              // the air: terminal speed (m/s); seconds in the air from which it takes his turning; degrees back he comes to lie
  RAISE: [0.04, 0.26], LOWER: [1.25, 2.2],   // his left arm: rises, and much later sinks back to his side (seconds in the air)
  SEE: [0.53], SIGN: [0.07, 0.37, 0.20],      // (round 3) how far his hand goes out to her in `seeA` (m, size 1); where the sign's wrist comes to from where it hangs (x towards his middle, up, forward)
  T1: 5.9, H: 1 / 240, ...(globalThis.__END5_FALL || {}) };
if (globalThis.__END5_FALL_TRAP) Object.assign(FALLP.TRAP, globalThis.__END5_FALL_TRAP);      // (looks and tests: some of the plate's numbers only)

/** kit.makeFlight with air. o: rig, shape(t) (joints only), q0, com0, v0, axis, w0, t1, h, vT, kL(t) (the share of his angular momentum the air has left him).
 *  -> place(t), com(t), theta(t), omega(t), I(t), L, vel(t), setAir(kL) (integrates the turning again). */
function makeAir(kit, o) { const { rig, shape } = o, h = o.h, n = Math.ceil(o.t1 / h) + 2, axis = V().fromArray(o.axis).normalize(), q0 = o.q0.clone(), I = new Float64Array(n), HR = new Float64Array(n), W = new Float64Array(n), TH = new Float64Array(n), C = new Float64Array(n * 3), VV = new Float64Array(n * 3);
  const keepP = rig.root.position.clone(), keepQ = rig.root.quaternion.clone(), pts = new Float64Array(kit.SEGMENTS.length * 8), c = V(), PT = [], _L = V();
  for (let i = 0; i < n; i++) { shape(i * h); rig.root.quaternion.copy(q0); rig.root.updateMatrixWorld(true); kit.bodyPoints(rig, pts); kit.comOf(pts, c); I[i] = kit.inertiaAbout(pts, c, axis); PT.push(pts.slice()); }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); HR[i] = kit.angMom(PT[a], PT[b], (b - a) * h, _L).dot(axis); }
  const L = I[0] * o.w0 + HR[0], setAir = kL => { for (let i = 0; i < n; i++) W[i] = (L * (kL ? kL(i * h) : 1) - HR[i]) / I[i]; TH[0] = 0; for (let i = 1; i < n; i++) TH[i] = TH[i - 1] + h * (W[i - 1] + W[i]) / 2; };
  setAir(o.kL);
  // the centre of mass: gravity and the air (a = -g - g |v| v / vT^2), stepped at h / 4
  { let p = o.com0.slice(), v = o.v0.slice(); const k = o.vT ? G / (o.vT * o.vT) : 0, dt = h / 4, acc = u => { const sp = Math.hypot(u[0], u[1], u[2]); return [-k * sp * u[0], -G - k * sp * u[1], -k * sp * u[2]]; };
    for (let i = 0; i < n; i++) { C.set(p, i * 3); VV.set(v, i * 3); for (let j = 0; j < 4; j++) { const a1 = acc(v), vm = [v[0] + a1[0] * dt / 2, v[1] + a1[1] * dt / 2, v[2] + a1[2] * dt / 2], a2 = acc(vm); p = [p[0] + vm[0] * dt, p[1] + vm[1] * dt, p[2] + vm[2] * dt]; v = [v[0] + a2[0] * dt, v[1] + a2[1] * dt, v[2] + a2[2] * dt]; } } }
  rig.root.position.copy(keepP); rig.root.quaternion.copy(keepQ);
  const ix = t => { const x = clamp(t / h, 0, n - 1.001), i = Math.floor(x); return [i, x - i]; }, rd = (A, t) => { const [i, f] = ix(t); return lerp(A[i], A[i + 1], f); }, _q = Q(), _c = V();
  // (between two samples the centre of mass is on the parabola of that sample: no corners in its acceleration)
  const com = (t, out = V()) => { const [i, f] = ix(t), f2 = f * f, f3 = f2 * f, a = 2 * f3 - 3 * f2 + 1, bq = f3 - 2 * f2 + f, cq = -2 * f3 + 3 * f2, d = f3 - f2, H = j => a * C[i * 3 + j] + bq * h * VV[i * 3 + j] + cq * C[i * 3 + 3 + j] + d * h * VV[i * 3 + 3 + j]; return out.set(H(0), H(1), H(2)); };
  const place = t => { shape(t); rig.root.quaternion.copy(_q.setFromAxisAngle(axis, rd(TH, t))).multiply(q0); rig.root.updateMatrixWorld(true); kit.putCom(rig, com(t, _c)); return rig; };
  return { place, com, theta: t => rd(TH, t), omega: t => rd(W, t), I: t => rd(I, t), L, setAir, vel: t => { const [i] = ix(t); return [VV[i * 3], VV[i * 3 + 1], VV[i * 3 + 2]]; } }; }

export function bind(ctx) { const { actors, O, kit, PLAN, old } = ctx, hero = actors.hero, her = actors.her, rig = hero.rig, b = rig.bones, sH = ctx.s.hero, c = ctx.c, A = old.ACT, P = FALLP, TR = P.TRAP, W = p => new THREE.Vector3(p[0] + O[0], p[1] + O[1], p[2] + O[2]), toDeck = v => [v.x - O[0], v.y - O[1], v.z - O[2]];
  const HZ = PLAN.fall.heroZ, FX = 0.1 * sH, sa = c('seeA'), sb = c('seeB'), sg = c('sign'), HX = c('hands'), BASE = (() => { old.pose(A.her + 1e-4); return kit.comRig(rig, V()).z - O[2]; })() /* where his weight is as the first act leaves him: nothing glides at the hand-over */, TOE = 8, ZH = TR.HEEL + DIM.heelBehindAnkle * sH;
  const armLen = kit.armLen(rig), hisHand = rig.handPoint('L', 'middleTip', V(), NOM_HIS).length() * sH, herReach = kit.armLen(her.rig) * P.HER_FULL + her.rig.handPoint('R', 'middleTip', V(), NOM_HER).length() * her.rig.root.scale.x;
  const S = { sT: 0.2, ready: false, busy: false };      // everything that is built (build() below): the tilt, the flight, the instants
  // ---- his feet: footfalls first -----------------------------------------------------------------------------------------------------------------------------
  // (round 2) BOTH HEELS COME TO THE LIP before the plate moves: the right foot is set back 4 cm as his checked step for her rocks him forward on to the left
  //   (`seeA`: his weight is over the left foot for those five frames), the left is drawn back to it in `sign`. From then on neither foot is lifted again.
  const PL = kit.makePlants({ R: [{ t0: -1e9, t1: sa + 0.58, x: -FX, z: HZ, yaw: -TOE * DEG, off: 0.07, offDeg: 7 },
      { t0: sa + 0.78, t1: 1e9, x: -FX, z: ZH, yaw: -TOE * DEG, on: 0.06, onDeg: 5, lift: 0.03, kick: 1 }],
    L: [{ t0: -1e9, t1: sa + 0.10, x: FX, z: HZ + 0.03, yaw: TOE * DEG, off: 0.07, offDeg: 7, },
      { t0: sa + 0.36, t1: sg + 0.38, x: FX, z: HZ + 0.36, yaw: TOE * DEG, on: 0.06, onDeg: -12, off: 0.1, offDeg: 6, lift: 0.075, kick: 6 },      // the half step for her: heel first
      { t0: sg + 0.74, t1: 1e9, x: FX, z: ZH + 0.005, yaw: TOE * DEG, on: 0.07, onDeg: 6, lift: 0.06, kick: 2 }] }, { s: sH });      // drawn back: toe first; its heel on the lip
  // ---- standing: what his weight and his trunk do at scene time th (s: his own clock, seconds after STEP) (pure) -------------------------------------------------
  const beat = (th, s) => { const F = kit.act((th - (sa + 0.02)) / 0.8, { ant: 0.07, antT: 0.12, over: 0.14, settle: 0.55 }), Bk = kit.act((th - (sg + 0.05)) / 0.55, { ant: 0.04, antT: 0.15, over: 0.05, settle: 0.7 }), fwd = F - Bk;
    const stance = sm((th - (sa + 0.33)) / 0.2) * (1 - sm((th - (sg + 0.36)) / 0.3)), lurch = win(th, sa + 0.1, sa + 0.75, 0.26, 0.4), chk = win(th, sa + 0.44, sa + 1.3, 0.14, 0.6), start2 = win(th, sb + 0.03, sb + 0.5, 0.12, 0.25), soft = sm((th - (sg + 0.02)) / 0.6);
    const swingA = win(th, sa + 0.04, sa + 0.4, 0.1, 0.12), swingB = win(th, sg + 0.12, sg + 0.86, 0.26, 0.26), reset = win(th, sa + 0.40, sa + 0.96, 0.16, 0.22), still = sm((s - S.sT + 1.6) / 0.8), br = Math.sin(th * 1.46 + 3) * (1 - 0.6 * still),
      alarm = TR.on ? win(s - S.sT, -0.98, -0.1, 0.3, 0.36) : 0, square = TR.on ? sm((s - S.sT + 0.42) / 0.36) : 0;      // (round 3, three critics: 'nobody moves 662-692') the lamps: he looks down at the plate under him: his head, his trunk a little after it, his knees give, his weight comes forward off his heels, his hands open; then he comes upright and squares himself to her before it moves
    // THE SIGN (round 2): the arm rises over 17 frames (the shoulder and the elbow first), the hand comes up and opens LAST; it is held 0.9 s and is alive (a breath of
    //   drift, the fingers settling, a little sinking); the fingers soften first, then the arm goes down over 14 frames
    const dn = sm5((th - (sg + 1.90)) / 0.58), hU = sm5((th - (sg + 0.30)) / 0.70) * (1 - dn), hH = sm((th - (sg + 0.62)) / 0.50) * (1 - sm((th - (sg + 1.78)) / 0.40)), dr = win(th, sg + 0.95, sg + 1.95, 0.3, 0.3);
    return { fwd, stance, soft, still, s, alarm, square,
      cz: BASE + 0.165 * fwd + 0.02 * start2 + 0.15 * reset + 0.022 * alarm, cx: -0.04 * swingA - 0.088 * swingB + 0.075 * reset + 0.012 * alarm,
      hy: 1.037 - 0.016 * stance - 0.022 * win(th, sa + 0.3, sa + 0.75, 0.1, 0.3) - 0.012 * swingB - 0.01 * reset - 0.014 * alarm,
      lean: 1.5 + 0.15 * br + 2.5 * stance + 7 * lurch - 3.5 * chk + 3 * start2 - 2 * soft + 2.5 * reset + 4.5 * alarm - 1.0 * square, hunch: 0.14 + 0.2 * lurch + 0.06 * start2 + 0.16 * alarm - 0.06 * square, twist: 0.4 * Math.sin(th * 0.71 + 1) * (1 - still),
      reach1: sm5((th - (sa + 0.16)) / 0.50) * (1 - 0.9 * sm((th - (sa + 0.74)) / 1.1)) * (1 - sm((th - (sa + 1.7)) / 0.5)),      // (round 3: 'a snap', 'a waiter's palm') his left arm goes out to her FROM THE SHOULDER, long, at the height of his chest, over 12 frames (334-346); it is checked with him and sinks slowly; it is down only in the unseen `twist`
      r1o: sm5((th - (sa + 0.34)) / 0.30) * (1 - sm((th - (sa + 0.70)) / 0.6)),      // its fingers open as it arrives, and shut first
      hU, hH, hD: [0.016 * Math.sin((th - sg) * 2.1) * dr + 0.0025 * Math.sin((th - sg) * 9.1) * dr, 0.01 * Math.sin((th - sg) * 1.3 + 1) * dr - 0.014 * sm((th - (sg + 1.5)) / 0.4) * (1 - dn)], hO: 0.9 + 0.05 * dr * Math.sin((th - sg) * 1.7 + 2) }; };      /* (round 3: 'a claw': the hand is OPEN) */
  const hang = (B, fist, sg) => ({ hang: 1, swing: 2 + 5 * B.stance * (sg > 0 ? 1 : 0.4) + 3 * B.alarm, out: 12 - 2 * fist + 5 * B.alarm + 1.5 * B.square, bend: 18 + 22 * fist + 6 * B.stance, pronate: 22 });
  const upper = (B, fist = 0) => { const r1 = B.reach1, hU = B.hU, hH = B.hH, lean = B.lean, hunch = B.hunch, lead = sm(hU * 1.7), hz = (B.cz - BASE) / sH;      // (the hands' places go with his body: hz = how far his weight is ahead of where he stands)
    return { spine: { pitch: [lean * 0.2 + 2 * hunch, lean * 0.3 + 8 * hunch, lean * 0.2 + 8 * hunch], yaw: B.twist, side: 0 }, clavL: { fwd: 8 * hunch, up: 0 }, clavR: { fwd: 8 * hunch + 4 * lead, up: 3 * lead },
      armL: hang(B, fist, 1),
      armR: hU > 0.001 ? { ...hang(B, fist, -1), target: [-0.28 + P.SIGN[0] * hU, 0.96 + P.SIGN[1] * hU + B.hD[0], hz + 0.1 + P.SIGN[2] * hU + B.hD[1]], point: 'wrist', heading: 8, pitch: -14 * hU * (1 - hH) + 40 * hH, roll: 8 + 12 * hH, pole: [-0.45, -0.7, -0.6], hang: 1 - sm(hU * 3) } : hang(B, fist, -1),
      handL: mixHand(mixHand(HAND.relaxed, HAND.fist, 0.55 * fist), mixHand(HAND.relaxed, HAND.flat, 0.4), B.r1o), handR: mixHand(mixHand(HAND.relaxed, HAND.fist, 0.55 * fist), mixHand(mixHand(HAND.relaxed, HAND.flat, B.hO), SPLAY, 0.2), sm(hH)) }; };
  const root0 = () => { rig.root.position.copy(W([0, 0, HZ])); rig.root.quaternion.identity(); rig.root.updateMatrixWorld(true); };
  /** The two gestures' hands (after the arms are placed; he stands: his root is not turned): the sign's palm is turned to HER, fingers up and a little forward, soft;
   *  the hand he puts out for her in `seeA` goes fingers first, its palm inwards and down (a hand that would take a hand, not a tray). */
  const hands = B => { const mixQ = (bone, w, f) => { const q0 = bone.quaternion.clone(); f(); bone.quaternion.copy(q0.slerp(bone.quaternion, clamp(w))); };
    if (B.hH > 0.001) mixQ(b.RightHand, sm(B.hH), () => kit.aimHand(rig, 'R', V().set(0.06, 0.9, 0.42).normalize(), V().set(-0.12, 0.4, -0.9).normalize()));
    // (round 3: `seeA`) his left arm goes out to her from where it hangs, on an arc that keeps it long, FROM THE SHOULDER (kit.reachArm: the collar bone goes with it, the
    //   elbow never locks); the hand goes fingers first, its back up and a little outwards (a hand that would take hers; not a tray, not a halt)
    if (B.reach1 > 0.001) { const r1 = B.reach1, hz = (B.cz - BASE) / sH, bow = Math.sin(Math.PI * Math.min(1, r1)), ch = [b.LeftShoulder, b.LeftArm, b.LeftForeArm, b.LeftHand], q0 = ch.map(x => x.quaternion.clone()); rig.root.updateMatrixWorld(true);
      kit.reachArm(rig, 'L', V().set(0.257 - 0.05 * r1, 0.906 + 0.39 * r1 - 0.07 * bow, hz + P.SEE[0] * r1 + 0.11 * bow).applyMatrix4(rig.root.matrixWorld), { maxExt: 0.975 }); kit.aimHand(rig, 'L', V().set(-0.1, -0.06, 1).normalize(), V().set(0.95, 0.3, 0).normalize());      /* (look 4: with its back up it read, from this lens, as a palm held up again: the thumb is on top now, the palm to his middle: a hand going out for a hand) */
      const w = sm(r1 * 6); ch.forEach((x, i) => x.quaternion.copy(q0[i].slerp(x.quaternion, w))); } };
  /** He stands at th: the trunk, then the pelvis is moved until the centre of mass is where his weight is (three passes), the legs to their footfalls each time. */
  const comStand = (th, s, fist = 0) => { const B = beat(th, s), Pu = upper(B, fist), fl = PL.at('L', th), fr = PL.at('R', th); fr.up += 0.004 * sm(fr.pitch / 8);      // (on its ball the sole's skin is 4 mm under the ball's own point)
    let hx = B.cx / sH, hz = (B.cz - HZ) / sH; rig.reset(); root0();
    for (let i = 0; i < 3; i++) { rig.apply({ hips: { pos: [hx, B.hy, hz], pitch: B.lean * 0.3 - 0.6, yaw: 0, roll: 0 }, ...Pu }); kit.placeLegs(rig, sH, O, fl, fr, 0); const cm = kit.comRig(rig, V()); hx += 1.15 * (B.cx + O[0] - cm.x) / sH; hz += 1.15 * (B.cz + O[2] - cm.z) / sH; }
    rig.apply({ hips: { pos: [hx, B.hy, hz], pitch: B.lean * 0.3 - 0.6, yaw: 0, roll: 0 }, ...Pu }); kit.placeLegs(rig, sH, O, fl, fr, 0); rig.root.updateMatrixWorld(true); hands(B); return B; };
  // ---- the plate, the tip and the fall ------------------------------------------------------------------------------------------------------------------------
  // THE CAUSE IS THEIRS (round 2; BRIEF.md, a stranger's finding 1: "he does not walk off"). He stands with his heels on the lip, on a plate that is hinged there.
  //   Two lamps at the hinge blink; he looks down at it, and back at her. The plate comes up under his toes (plateAt). What he does is physics (mkTilt):
  //     his ankles give (at most A degrees: his knees and hips give a little with them), and what they do not give the plate turns him by, about his heels;
  //     when his weight is past the hinge he GOES OVER ABOUT THE LIP (the pendulum of kit.makeTip, with the speed the plate gave him): straight, chin level, eyes on her;
  //     at TH_R his heels leave the lip: the flight (makeAir).
  //   He chooses only how: he does not step, does not bend to save himself, his arms stay low.
  const PIV = W([0, TR.T, 0]), LAMP = [0.2, 0.05, 0.8];
  const LOOKO = { weight: 1, neckShare: 0.42, limitDown: 62, limitUp: 45 }, lookAt_ = s => mix3(S.look0, S.lip, sm((s - (S.sR + 0.22)) / 0.3));      // where he looks at s of his clock (deck metres): at her, where she is held; as she comes, at the place her face comes over the lip
  const QTR = { L: qE(18, TOE), R: qE(24, -TOE) }, QPT = { L: qE(TR.POINT[2], TOE), R: qE(TR.POINT[2] + 4, -TOE) }, QID = new THREE.Quaternion();
  const plateUp = k => TR.MAX * DEG * sm5(k / TR.DUR), plateAt = k => plateUp(k) * (1 - sm((k - S.tR - TR.DROP[0]) / TR.DROP[1]));
  /** The tilt: -> at(k) = { th (his body about the hinge), w, phi (the plate), psi (his soles) } (radians; k = seconds after the plate begins to move), tR (his heels leave). */
  const mkTilt = (r, thc) => { const h = 1 / 480, al = G * r / (r * r + 0.09 * 4 * r * r), Am = TR.A * DEG, T = [[0, 0, 0]], thC = t => { const p = plateUp(t); return p - Am * (1 - Math.exp(-p / Am)); }, SL = TR.SLIDE * sH, grip = Math.atan(TR.MU[0]); let th = 0, w = 0, sg = 0, vs = 0, tR = null, free = false;
    // (while the plate has his soles: his ankles give a(phi) = A (1 - exp(-phi / A)) and the rest turns him; he is FREE of it from the instant his own weight turns him
    //  faster than the plate does. And his soles are hard shell on steel: past the angle at which they hold (MU[0]) they SLIDE, heels first, off the hinge's edge
    //  (g (sin psi - MU[1] cos psi) along the soles); when his toes have passed the edge nothing holds him: tR.)
    for (let i = 1; i < 480 * 5 && tR === null; i++) { const t = i * h; let n;
      if (!free) { n = thC(t); const wc = (thC(t + h) - thC(t - h)) / (2 * h), ac = (thC(t + h) - 2 * n + thC(t - h)) / (h * h); if (n > thc && al * Math.sin(n - thc) >= ac) free = true; w = wc; }
      else { w += al * Math.sin(th - thc) * h; n = th + w * h; }
      const psi = Math.max(n, plateUp(t)); if (SL > 0 && (psi > grip || vs > 0)) vs = Math.max(0, vs + G * (Math.sin(psi) - TR.MU[1] * Math.cos(psi)) * h); const s2 = sg + vs * h;
      if (SL > 0 ? s2 >= SL : n >= P.TH_R * DEG) tR = SL > 0 ? t - h + h * (SL - sg) / (s2 - sg) : t - h + h * (P.TH_R * DEG - th) / (n - th); th = n; sg = s2; T.push([th, w, sg]); }
    const at = k => { const x = clamp(k / h, 0, T.length - 1.001), i = Math.floor(x), f = x - i, t = lerp(T[i][0], T[i + 1][0], f), p = plateUp(k), d = p - t; return { th: t, w: lerp(T[i][1], T[i + 1][1], f), sig: lerp(T[i][2], T[i + 1][2], f), phi: p, psi: t + (d > 0.03 ? d : d < -0.03 ? 0 : (d + 0.03) * (d + 0.03) / 0.12) }; };
    return { at, tR: tR ?? (T.length - 1) * h }; };
  const REST = { L: [0.075, 0.19, 0.1], R: [-0.09, 0.25, 0.19], t: [0.45, 2.3] };
  const legSet = (sd, f, q, toe) => { const S_ = sd === 'L' ? 'Left' : 'Right', sgn = sd === 'L' ? 1 : -1; rig.apply({ ['leg' + sd]: { foot: [f[0], f[1] - DIM.ankleHeight, f[2]], yaw: TOE, pitch: 0, pole: [sgn * 0.08, 0.1, 1] } }); rig.setCQ(b[S_ + 'Foot'], q); b[S_ + 'ToeBase'].quaternion.copy(toe); };
  // HIS LEGS IN THE AIR. What is near the lip has no speed of its own when he lets go, and nothing he does with his limbs in the air can take his feet away from it
  //   (what a leg takes, the rest of him gives back). So he lets go with his heels ON the edge and for a quarter of a second he is one stiff body: his heels go
  //   straight down past the steel. LATER, far under the deck (REST.t, seconds in the air), both legs come slowly to how a body that weighs nothing holds them:
  //   the thighs a little forward, the knees soft, the feet near each other; not a pair.
  const legAir = (sd, t) => { const D = S, r = sm5((t - REST.t[0]) / (REST.t[1] - REST.t[0])), tk = sm(t / TR.TUCK[2]) * (sd === 'L' ? 1 : 1.08) * (1 - sm5((t - TR.TUCK[3]) / TR.TUCK[4])), c = D.c1[sd]; legSet(sd, mix3([c[0], c[1] + TR.TUCK[0] * tk, c[2] + TR.TUCK[1] * tk], REST[sd], r), D.q1[sd].clone().slerp(QPT[sd], sm((t - TR.POINT[0]) / TR.POINT[1])).slerp(QTR[sd], r), QID); };      // (round 3) as his legs come long again his feet POINT (a foot that carries nothing hangs from its ankle): his toes do not reach back for the steel
  /** His joints at s (s >= sT): from how he stood at sT. Nothing here looks at the world: it is the shape of a body (the tilt and the flight turn it and put it on its path). */
  const joints = s => { const D = S, k = s - D.sT, t = s - D.sR, open = sm(k / 0.55), give = sm(t / 0.6), flex = win(k, 0, D.tR + 0.12, 0.2, 0.3), dft = t > 0 ? sm(t / 0.9) : 0;      /* (round 3: he answers the plate from its first frame; in the air his arms drift a little: dft) */ rig.applySnapshot(D.snap);
    rig.apply({ spine: { pitch: [lerp(D.sp[0], -1.5, give) + 1.5 * flex, lerp(D.sp[1], -3.5, give) + 2.5 * flex, lerp(D.sp[2], -2.5, give) + 1.5 * flex], yaw: 0, side: 0 }, clavL: { fwd: lerp(D.clav, -2, open), up: 2 * open }, clavR: { fwd: lerp(D.clav, -2, open), up: 2 * open },
      armL: { hang: 1, swing: lerp(2, -3, open), out: lerp(13, 20, open), bend: lerp(15, 12, open), pronate: 22 }, armR: { hang: 1, swing: lerp(2, -5, open) - 4 * dft, out: lerp(13, 17, open) + 6 * dft, bend: lerp(15, 16, open) + 5 * dft, pronate: 22 }, handL: mixHand(HAND.relaxed, HAND.flat, 0.3), handR: mixHand(HAND.relaxed, HAND.flat, 0.22) });
    if (D.c1 && t >= 0) { legAir('L', t); legAir('R', t); }
    // his head: his eyes on her (in the air it is part of his shape); far down his chin comes to his chest (as today: the lamp's picture leaves his glass)
    if (D.aim && t >= 0) { rig.lookAt(V().fromArray(D.aim(t).look), LOOKO); if (t > 0.95) { const bow = 30 * sm((t - 0.95) / 0.9); rig.nudge('Neck', { pitch: bow * 0.5 }); rig.nudge('Head', { pitch: bow * 0.5 }); } }
    // his left arm: up the line to her, once; and much later back to his side
    if (D.aim && t > P.RAISE[0]) { const u = sm((t - P.RAISE[0]) / (P.RAISE[1] - P.RAISE[0])) * (1 - sm5((t - P.LOWER[0]) / (P.LOWER[1] - P.LOWER[0]))); if (u > 1e-4) { const a = D.aim(t), ch = [b.LeftShoulder, b.LeftArm, b.LeftForeArm, b.LeftHand], q0 = ch.map(x => x.quaternion.clone()); rig.root.updateMatrixWorld(true); const M = rig.root.matrixWorld;
        kit.reachArm(rig, 'L', V().fromArray(a.w).applyMatrix4(M), {}); kit.aimHand(rig, 'L', V().fromArray(a.dir).transformDirection(M), V().fromArray(a.back).transformDirection(M)); ch.forEach((x, i) => x.quaternion.copy(q0[i].slerp(x.quaternion, u))); } } };
  /** The tilt: his joints, the whole body turned about the hinge by what the tilt says, his knees giving a little, his feet where the plate has them (or, when he has
   *  outrun the plate, in the line of his body: on their heels on the edge). */
  const tipPose = s => { const D = S, k = Math.max(0, s - D.sT), T = D.tilt.at(k), gv = 0.022 * win(k, 0.04, 0.8 * D.tR, 0.26, 0.3); joints(s);
    const q = Q().setFromAxisAngle(BACK, T.th), qf = Q().setFromAxisAngle(BACK, T.psi), u = V().set(0, Math.sin(T.psi), Math.cos(T.psi)); rig.root.quaternion.copy(q); rig.root.position.copy(W([0, 0, HZ])).sub(PIV).applyQuaternion(q).add(PIV).addScaledVector(V().set(0, 1, 0).applyQuaternion(q), -gv * sH).addScaledVector(u, -T.sig); rig.root.updateMatrixWorld(true);
    const qi = q.clone().invert(); for (const sd of ['L', 'R']) { const ac = rig.worldToChar(D.a0[sd].clone().sub(PIV).applyQuaternion(qf).add(PIV).addScaledVector(u, -T.sig)); legSet(sd, [ac.x, ac.y, ac.z], qi.clone().multiply(qf).multiply(D.fq0[sd]), QID); }
    rig.root.updateMatrixWorld(true); return T.th; };
  const fallPose = s => { if (s < S.sR) tipPose(s); else S.fl.place(s - S.sR); rig.root.updateMatrixWorld(true); };
  /** Everything of the fall, built for a given instant sT at which the plate begins to move, and for where her shoulder is (aimW, world). */
  const build = (sT, aimW) => { const D = S; D.sT = sT; D.aim = null; D.c1 = null; D.sR = 1e9;
    const B = comStand(STEP + sT, sT); D.snap = rig.snapshot(); const lean = B.lean, hunch = B.hunch; D.sp = [lean * 0.2 + 2 * hunch, lean * 0.3 + 8 * hunch, lean * 0.2 + 8 * hunch]; D.clav = 8 * hunch;
    rig.root.updateMatrixWorld(true); D.a0 = { L: rig.worldPos('LeftFoot', V()), R: rig.worldPos('RightFoot', V()) }; D.fq0 = { L: rig.cq(b.LeftFoot, Q()), R: rig.cq(b.RightFoot, Q()) };
    const cm = kit.comRig(rig, V()).sub(PIV); D.r = Math.hypot(cm.y, cm.z); D.thc = Math.atan2(cm.z, cm.y); D.tilt = mkTilt(D.r, D.thc); D.tR = D.tilt.tR; D.sR = sT + D.tR; D.thR = D.tilt.at(D.tR).th / DEG;
    // release: how his legs are (they stay so for a quarter of a second), where his centre of mass is and how it goes (from the tilt itself: nothing jumps), and the flight
    const e = 1 / 480; tipPose(D.sR - e); const c0 = kit.comRig(rig, V()); tipPose(D.sR); const c1 = kit.comRig(rig, V()), q0 = rig.root.quaternion.clone(), w0 = D.tilt.at(D.tR).w;
    D.c1 = { L: rig.cp(b.LeftFoot, V()).toArray(), R: rig.cp(b.RightFoot, V()).toArray() }; D.q1 = { L: rig.cq(b.LeftFoot, Q()), R: rig.cq(b.RightFoot, Q()) };
    const kL = tb => t => 1 - sm5((t - P.TA) / (tb - P.TA)), mk = () => makeAir(kit, { rig, shape: t => joints(D.sR + t), q0, com0: c1.toArray(), v0: c1.clone().sub(c0).divideScalar(e).toArray(), axis: [-1, 0, 0], w0, t1: P.T1, h: P.H, vT: P.VT, kL: kL(D.tb || P.TA + 1) });
    const settle = fl => { let lo = P.TA + 0.15, hi = P.TA + 6; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; fl.setAir(kL(m)); if (D.thR + fl.theta(P.T1) / DEG > P.TH_END) hi = m; else lo = m; } D.tb = (lo + hi) / 2; fl.setAir(kL(D.tb)); };
    D.fl = mk(); settle(D.fl);
    // his left arm's line to her (her shoulder, where her fingers end at her arm's full length, GAP, his hand): found from where the flight has his shoulder; twice, because the arm itself turns him a little
    for (let pass = 0; pass < 3; pass++) { const n = Math.ceil(P.T1 * 30) + 2, tab = [];
      for (let i = 0; i < n; i++) { const t = i / 30; D.fl.place(t); b.LeftShoulder.quaternion.copy(rig.rest.get(b.LeftShoulder).q); rig.root.updateMatrixWorld(true); const hs = rig.worldPos('LeftArm', V()), to = aimW.clone().sub(hs), dist = to.length(); to.multiplyScalar(1 / dist); to.x += 0.2 * (1 - sm((t - 0.3) / 0.2)); to.normalize();      /* (round 3: as it comes up his forearm passed 18 mm inside his own hip (measure.mjs SELF): it comes up a little outside the line and is on it from 0.5 s in the air: before the hands) */
        const wl = armLen * 1.2 /* (further than it goes: kit.reachArm gives it its length, the shoulder with it. His arm does NOT follow her hand: it is out, along the line, and he falls; the one who follows is she) */, w = hs.clone().addScaledVector(to, wl), inv = new THREE.Matrix4().copy(rig.root.matrixWorld).invert();
        tab.push({ w: w.applyMatrix4(inv).toArray(), dir: to.clone().transformDirection(inv).toArray(), back: V().set(-0.55, 0.2, -0.8).transformDirection(inv).toArray(), look: W(lookAt_(D.sR + t)).applyMatrix4(inv).toArray() }); }
      D.aim = t => { const x = clamp(t * 30, 0, n - 1.001), i = Math.floor(x), f = x - i, a = tab[i], c2 = tab[i + 1]; return { w: mix3(a.w, c2.w, f), dir: mix3(a.dir, c2.dir, f), back: mix3(a.back, c2.back, f), look: mix3(a.look, c2.look, f) }; };
      if (pass < 2) { D.fl = mk(); settle(D.fl); } }
    // when is his open hand's fingertip GAP short of where her fingers end (m, signed: less than GAP = he is still too high)
    const gapS = t => { D.fl.place(t); const hs = rig.worldPos('LeftArm', V()), tip = rig.handPoint('L', 'middleTip', V(), NOM_HIS).multiplyScalar(sH).applyQuaternion(rig.worldQuat('LeftHand', Q())).add(rig.worldPos('LeftHand', V())); return hs.distanceTo(aimW) - herReach - tip.distanceTo(hs); };
    { let lo = 0.12, hi = 1.3; D.gapLo = gapS(lo); for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (gapS(m) > P.GAP) hi = m; else lo = m; } D.tGap = hi; D.gapAt = gapS; }
    // where his pelvis is at every instant of his clock (the light asks how deep he is)
    { const s0 = Math.min(0, sT) - 0.1, n = Math.ceil((P.T1 + D.sR - 0.05 - s0) * 30), H = new Float64Array(n * 3); for (let i = 0; i < n; i++) { const s = s0 + i / 30; if (s < sT) comStand(STEP + s, s); else fallPose(s); H.set(toDeck(rig.worldPos('Hips', V())), i * 3); }
      D.hip = s => { const x = clamp((s - s0) * 30, 0, n - 1.001), i = Math.floor(x), f = x - i; return [lerp(H[i * 3], H[i * 3 + 3], f), lerp(H[i * 3 + 1], H[i * 3 + 4], f), lerp(H[i * 3 + 2], H[i * 3 + 5], f)]; }; }
    return D; };
  // ---- HIS OWN CLOCK FROM `step` TO `reach` (round 2, the motion critic: "no clock ramp inside a picture that also holds bodies in real time"; "hold one rate through the
  //      shot"; "let the fall advance from cut to cut"). The whole of `step` runs at rate 1 and ends AIR seconds after his heels leave the lip; what is left of his fall
  //      up to where `reach` takes him up (endplan.js CLOCKS.reach s0) is shared between eyeB, back and eyeC at ONE rate each, each going on from the one before; while
  //      he is not seen (free, dive) his clock stands. From `reach` on it is the film's clock (endplan.js). The integrator may write these into CLOCKS (info().clocks).
  let CK = null;
  const mkClock = () => { const names = ['step', 'eyeB', 'free', 'back', 'eyeC', 'dive'], t0 = c('step'), t1 = c('reach'), s1 = (ctx.clocks ? ctx.clocks.s(t1 + 1e-5) : 1.438 - REACH_BACK) + REACH_BACK /* v11 endfix: `reach` begins earlier on his clock; the set-ups before it end where they did */, air = Math.min(P.AIR, Math.max(0.02, (s1 - S.sR) * 0.3)), sEnd = S.sR + air, rest = Math.max(0, s1 - sEnd), seg = []; let s = sEnd - (c('eyeB') - t0);
    names.forEach((nm, i) => { const a = c(nm), bq = i + 1 < names.length ? c(names[i + 1]) : t1, rate = i === 0 ? 1 : rest * (P.SHARE[nm] || 0) / (bq - a); seg.push({ nm, a, b: bq, s0: s, rate }); s += rate * (bq - a); });
    CK = { t0, t1, seg, at: tau => { for (const g of seg) if (tau < g.b) return g.s0 + (tau - g.a) * g.rate; return s1; } }; };
  /** Build, then move the instant the plate begins to move so that his hand is GAP from hers at S_GAP of his clock (everything after sT is the same motion, later or sooner). */
  const buildAll = (aimW, look0) => { S.look0 = look0; { const a = toDeck(aimW); S.lip = [a[0] - 0.14, a[1] + 0.03, a[2] - 0.11]; } build(0.2, aimW); const sT = clamp(P.S_GAP - S.tGap - S.tR, -0.9, 0.9); build(sT, aimW); S.aimW = aimW.clone(); FL[0].from = S.sR; mkClock(); };
  // where her right shoulder is when she lies at the lip with her arm out: first from today's acting (now: nobody else is built yet), then, at the first frame that is
  // posed, from the scene as it then is (the builder `reach` has her there): see pose()
  const FL = [{ who: 'hero', from: 0.85, to: 99, clock: 's' }], aimTau = HX + 2 / 24, readAim = () => { old.pose(aimTau); return { a: her.rig.worldPos('RightArm', V()) }; };
  // where her head is while he stands (for his eyes): a table of the scene as it is built, six a second, to the end of `step` (read once, at the first frame that is posed: see pose())
  const HT = { t0: A.her, n: Math.ceil((c('eyeB') + 0.1 - A.her) * 6) + 1, p: null }, headAt = tau => { const x = clamp((tau - HT.t0) * 6, 0, HT.n - 1.001), i = Math.floor(x), f = x - i; return [0, 1, 2].map(j => lerp(HT.p[i * 3 + j], HT.p[i * 3 + 3 + j], f)); };
  const readHead = () => { const p = new Float64Array(HT.n * 3); for (let i = 0; i < HT.n; i++) { old.pose(HT.t0 + i / 6); const h = toDeck(her.rig.worldPos('Head', V())); p.set([h[0], h[1] + 0.07 * her.rig.root.scale.x, h[2]], i * 3); } HT.p = p; };
  { const D = old.pose(STEP + 0.2), look0 = D && D.hd && D.hd.look ? D.hd.look.slice() : [0.08, 1.7, 2.53], r = readAim(); buildAll(P.aim ? W(P.aim) : r.a, look0); }
  // the light and the mist ask today's acting how deep he is: it is asked for THIS fall now (end3act.js api.fallAt; today's own acting does not use the api's copy)
  old.fallAt = s => { if (s <= Math.min(0, S.sT)) return { hip: [0, 1.037 * sH, HZ], th: 0, t: 0, v: 0, air: 0 }; const t = Math.max(0, s - S.sR), v = S.fl.vel(t); return { hip: S.hip(s), th: s < S.sT ? 0 : s < S.sR ? S.tilt.at(s - S.sT).th : S.thR * DEG + S.fl.theta(t), t, v: t > 0 ? -v[1] : 0, air: sm(t / 0.25) }; };
  // ---- the plate itself (a thing of the place that MOVES: made here, once, when the page's scene is there; in node there is no scene and nothing is made) ---------------
  let trap = null, trapTry = 0;
  const mkTrap = () => { if (!TR.on || trap || trapTry > 2) return; trapTry++; let r = rig.root; while (r.parent) r = r.parent; const nose = r.getObjectByName ? r.getObjectByName('nosing') : null; if (!nose || r === rig.root) return;
    const steel = new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.72, metalness: 0.35 }), ram = new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.25, metalness: 0.95 }), lampM = new THREE.MeshStandardMaterial({ color: 0x160404, roughness: 0.4, emissive: 0xff2a10, emissiveIntensity: 0 });
    const mesh = (geo, mat, p, par) => { const m = new THREE.Mesh(geo, mat); m.position.set(p[0], p[1], p[2]); m.castShadow = true; m.receiveShadow = true; par.add(m); return m; };
    const g = new THREE.Group(); g.name = 'end5-dump-plate'; g.position.copy(PIV); r.add(g);
    mesh(new THREE.BoxGeometry(2 * TR.HW, 0.006, TR.LEN), steel, [0, -0.003, TR.LEN / 2], g);
    for (const z of [0.05, TR.LEN - 0.05]) mesh(new THREE.BoxGeometry(2 * TR.HW, 0.0016, 0.1), nose.material, [0, 0.0006, z], g).castShadow = false;      // the place's own amber and black, at the hinge and at the edge that rises
    for (const x of [-0.3, 0.3]) mesh(new THREE.BoxGeometry(0.04, 0.028, TR.LEN - 0.08), steel, [x, -0.02, TR.LEN / 2], g);
    const fix = new THREE.Group(); fix.name = 'end5-dump-fixed'; r.add(fix); const rams = [-0.3, 0.3].map(x => ({ x, m: mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 10), ram, [0, 0, 0], fix), c: mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.16, 10), steel, [0, 0, 0], fix) }));
    const lights = []; for (const sg of [-1, 1]) { mesh(new THREE.BoxGeometry(0.1, 0.05, 0.16), lampM, W([sg * (TR.HW + 0.08), 0.025, 0.1]).toArray(), fix).castShadow = false;      // (round 3: 'the lamps are a few red pixels': each is a bar 16 cm long now and throws a small red light 0.75 m far: on the plate and his feet (look 4: at 7 and 1.25 m it flooded him red to the waist))
      if (TR.LIGHT > 0) { const l = new THREE.PointLight(0xff2a10, 0, 0.75, 2); l.position.copy(W([sg * (TR.HW + 0.02), 0.09, 0.12])); l.castShadow = false; fix.add(l); lights.push(l); } }
    trap = { g, rams, lampM, lights }; };
  const _ra = V(), _rb = V(), YA = new THREE.Vector3(0, 1, 0);
  const updTrap = (s, d) => { if (!trap) mkTrap(); if (!trap) return; const k = s - S.sT, phi = plateAt(k); trap.g.rotation.x = -phi;
    for (const R of trap.rams) { _ra.copy(W([R.x, -0.2, 0.56])); _rb.set(R.x, -0.03, 0.5).applyAxisAngle(XA, -phi).add(PIV); const len = _ra.distanceTo(_rb); R.m.position.copy(_ra).add(_rb).multiplyScalar(0.5); R.m.scale.set(1, len, 1); R.m.quaternion.setFromUnitVectors(YA, _rb.clone().sub(_ra).normalize()); R.c.position.copy(_ra); R.c.quaternion.copy(R.m.quaternion); }
    const warn = k > -TR.WARN && k < 0 ? (Math.sin((k + TR.WARN) * 2 * Math.PI / 0.3 - Math.PI / 2) > -0.2 ? 1 : 0.08) : k >= 0 ? sm(phi / 0.05) : 0; trap.lampM.emissiveIntensity = 4.5 * warn; for (const l of trap.lights) l.intensity = TR.LIGHT * warn * (k < S.tR + 0.3 ? 1 : 0); };

  const _snap = { a: null, b: null };
  function pose(st) { const { tau } = st, hd = st.old && st.old.hd, own = !!CK && tau >= CK.t0 && tau < CK.t1, pre = !!CK && tau < CK.t0, s = own ? CK.at(tau) : pre ? CK.seg[0].s0 - (CK.t0 - tau) : st.th - STEP, th = own || (pre && tau >= c('wink')) ? STEP + s : st.th;      // (round 3) BEFORE `step` his clock is the one `step` begins with (it stood 0.8 s ahead: his glance at the lamps began in `eyeA`, frames 651-661, and began again at 671)
    // (once: her shoulder as the built scene has it; if it is not where today's acting had it, the fall is built again for it; then this instant is posed afresh, for everybody)
    if (!S.ready && !P.aim) { S.ready = true; try { readHead(); S.look0 = headAt(c('eyeB')); } catch (e) { HT.p = null; S.err = String(e && e.stack || e).slice(0, 400); } for (let i = 0; i < 2; i++) { let r = null; try { r = readAim(); } catch (e) { r = null; S.err = String(e && e.stack || e).slice(0, 400); } if (r && (i === 0 || r.a.distanceTo(S.aimW) > 0.002)) buildAll(r.a, S.look0); else break; } old.pose(tau); return; }
    old.now.body0.on = 0;      // the lenses that fall with him go by his body as it is (not by what today's acting kept beside it)
    if (own && old.TT) old.TT.th = th;      // (the measure tool reads his clock here: from `step` to `reach` it is this file's)
    const blend = tau < A.her + 0.3 ? { s: (_snap.a = rig.snapshot(_snap.a || undefined)), p: rig.root.position.clone(), q: rig.root.quaternion.clone() } : null, fist = hd ? clamp(hd.fist || 0) * (1 - sm((s - S.sT + 1.6) / 0.4)) : 0;
    rig.root.visible = true; let B = null; if (s < S.sT) B = comStand(th, s, fist); else fallPose(s);
    // his head: his eyes on her, then the rest of him. Standing: her head as the built scene has it (and today's slow shake, the wink's tilt); when the lamps blink his
    // eyes go down to the plate, once, and come back to her. Falling: the place her face comes over the lip
    const t = s - S.sR, hl = hd && hd.look ? hd.look : S.look0, gl = TR.on ? win(s - S.sT, -TR.GLANCE[0], -TR.GLANCE[1], 0.3, 0.3) : 0, glE = TR.on ? win(s - S.sT + 0.09, -TR.GLANCE[0], -TR.GLANCE[1], 0.2, 0.22) : 0; let look = tau >= c('eyeB') ? lookAt_(s) : HT.p ? mix3(hl, headAt(tau - 0.05), sm((tau - A.her) / 0.5)) : hl; const lookE = glE > 0 ? mix3(look, LAMP, 0.9 * glE) : look; if (gl > 0) look = mix3(look, LAMP, 0.8 * gl);      /* (round 3) his eyes go first (3 frames), his head after them, further than before (0.55 > 0.8): it is seen in the wide */
    if (t < 0) rig.lookAt(rig.worldToChar(W(look)), LOOKO);
    if (hd && hd.head && s < S.sT + 0.3) { const h = hd.head, n = clamp(h.neck ?? 0.4), w = 1 - sm((s - S.sT) / 0.3); rig.nudge('Neck', { pitch: (h.pitch || 0) * n * w, yaw: (h.yaw || 0) * n * w, roll: (h.roll || 0) * n * w }); rig.nudge('Head', { pitch: (h.pitch || 0) * (1 - n) * w, yaw: (h.yaw || 0) * (1 - n) * w, roll: (h.roll || 0) * (1 - n) * w }); }
    // his left hand's fingers act on the screen's time in `hands` (today's own: end3act.js hisHandAt); they are no part of his weight
    if (s >= S.sT) { const up = sm((t - P.RAISE[0]) / (P.RAISE[1] - P.RAISE[0])) * (1 - sm5((t - P.LOWER[0]) / (P.LOWER[1] - P.LOWER[0]))); rig.setHand('L', hisHandAt((tau - HX) * 24, mixHand(HAND.relaxed, HAND.flat, lerp(0.3, 0.62, up)))); }
    if (blend) { const w = sm((tau - A.her) / 0.3), m = (_snap.b = rig.snapshot(_snap.b || undefined)), p = rig.root.position.clone(), q = rig.root.quaternion.clone(); rig.mix(blend.s, m, w); rig.root.position.copy(blend.p).lerp(p, w); rig.root.quaternion.copy(blend.q).slerp(q, w); }
    rig.root.updateMatrixWorld(true); updTrap(s, st.d);
    if (hero._eyes && hd) hero._eyes(tau, { ...hd, look: [look[0] + O[0], look[1] + O[1], look[2] + O[2]], gaze: glE > 0.01 ? [lookE[0] + O[0], lookE[1] + O[1], lookE[2] + O[2]] : hd.gaze ? [hd.gaze[0] + O[0], hd.gaze[1] + O[1], hd.gaze[2] + O[2]] : [look[0] + O[0], look[1] + O[1], look[2] + O[2]] }); }
  /** `back` (round 2, three critics: "an upright man going down in a lift"): the lens no longer looks along his own axis. It stands still beside the lip, a little
   *  over the deck, three quarters in front of him: his body is a long line going back and down across the frame, his face up at where she will come; he gains speed
   *  and leaves the picture by its foot; the tipped plate is in the corner of the frame. */
  const lens = (name, tau, cam, H) => { if (globalThis.__END5_FALL_NOLENS) return null;
    // (`sign`, round 2: his hand is lower and nearer his body now, at the height of his chest: the lens is a little wider and looks a little lower, so that the hand is IN the picture)
    if (name === 'sign') return { ...cam, pos: [cam.pos[0], cam.pos[1] - 0.01, cam.pos[2]], look: [cam.look[0], cam.look[1] - 0.03, cam.look[2]], focal: cam.focal * 0.8 };      // (round 3: his head was cut by the frame's top 525-534 and the hand lay in the corner: the hand is at his shoulder's height now, the lens looks 9 cm higher than round 2 and is a little wider)
    if (name !== 'back') return null; const L = P.BACK_LENS || { pos: [1.5, 0.3, -0.25], look: [0, 0.57, -0.62], focal: 22 }, hd = rig.worldPos('Head', V());
    return { ...cam, pos: H.Wd(L.pos), look: H.Wd(L.look), focal: L.focal, fstop: 2.8, focusOn: [hd.x, hd.y, hd.z], sway: 0.002 }; };
  /** The instants of this fall (his own clock, seconds after STEP) and its numbers: for the integrator, the sound and the README. */
  const info = () => ({ sT: S.sT, tR: S.tR, sR: S.sR, tGap: S.tGap, gapLo: S.gapLo, sGap: S.sR + S.tGap, wR: S.tilt.at(S.tR).w, r: S.r, thc: S.thc / DEG, L: S.fl.L, tb: S.tb, thR: S.thR, thEnd: S.thR + S.fl.theta(P.T1) / DEG, aim: toDeck(S.aimW), clocks: CK.seg.map(g => ({ ...g })),
    tauOf: s => { const g = CK.seg[0]; return g.a + (s - g.s0) / g.rate; },      // the scene time (seconds) at which his clock stands at s, inside `step`
    feet: { halfStep: [sa + 0.10, sa + 0.36], resetR: [sa + 0.58, sa + 0.78], drawBack: [sg + 0.38, sg + 0.74] }, theta: s => (s < S.sT ? 0 : s < S.sR ? S.tilt.at(s - S.sT).th / DEG : S.thR + S.fl.theta(s - S.sR) / DEG), plate: s => plateAt(s - S.sT) / DEG, gapAt: s => S.gapAt(s - S.sR) });
  return { pose, lens, contacts: [], flights: FL, info, P, dbg: () => ({ ready: S.ready, err: S.err || null, aim: toDeck(S.aimW), trap: !!trap }), poseS: s => (s < S.sT ? comStand(STEP + s, s) : fallPose(s)), clock: tau => (CK && tau >= CK.t0 && tau < CK.t1 ? CK.at(tau) : null) }; }
