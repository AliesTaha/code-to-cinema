// blackwalk.js (v11 r3 walk2): ONE WALK FOR EVERY BLACK UNIT, IN EVERY SCENE IT WALKS IN.
//   The owner, three times in five hours: "why ... are the evil bots moving like they shit their pants? literally watch that."; "at minute one of the last scene ...
//   they walk normally, but at second 20 of the second scene, they're walking like they shit their pants still"; "the evil proctor still walks with poopoo in pants".
//   THE COMING has had the walk since the piece `march` (src/film/comingwalk.js: the rig's motion-captured clip, slowed, the pelvis at standing height, heel first, a
//   planted foot held where it lands). This file takes that walk to every other place a black unit walks, with what those places need and the coming did not:
//   feet planted ROUND A CORNER under a body somebody else moves, a START and a STOP with weight, a TURN ON THE SPOT, and a way in for scenes that only ever said
//   "the walk clip, this far in" (actor.js `d.walk`).
//
//   THE THREE WAYS IN (use the first that fits):
//   1. A scene that makes its own walk:      import { blackScript } from './blackwalk.js';
//        const sc = blackScript({ x, z, yaw }, { who: 'overseer' | 'proctor' | 'guard' });      // standing there (it faces (sin yaw, cos yaw))
//        let t = sc.walk(t0, [['l', 4.6], ['a', 1.3, 1.1]], { pace: 0.85, stop: true });         // gait.js segments; returns when its last foot is down
//        t = sc.shift(t + 0.8, { x, z, yaw });  t = sc.turn(t + 2, yaw1, { to: { x, z } });      // a step back; a turn on the spot, the feet stepping round
//        sc.walk(t + 0.1, [['l', 60]], { pace: 0.85 });                                          // and away (no stop: it walks on)
//        const B = sc.build();      B.direction(t, { look: [x, y, z], eye: {...}, lean, twist, touch, ... })  ->  a direction for actor.js (d.own)
//        B.root(t) -> { x, z, yaw }    B.steps -> every heel strike { t, foot, x, z }    B.plan (comingwalk.js's plan)    B.pose(actor, t, d)
//      sc.walk(t0, segs, { moving: true, phase }) as a script's FIRST move: it is already walking at t0, in the middle of its stride (it has come two strides).
//   2. A scene that moves a root itself and wants feet under it (somebody else's choreography: who stands where and when is theirs):
//        sc.follow(a, b, t => ({ x, z, yaw }), { ... })      // footfalls are laid under that trajectory: planted on straights and round corners, a first step, a last one
//      For the scenes of src/film/touch.js (`taken`, `held`, whatever is registered there) this is done by itself: touchDirection hands every direction of a black
//      unit to blackTouch(), which reads the unit's own trajectory out of the scene (it asks the scene where the unit is at every instant, once) and lays the walk under it.
//   3. Anything that poses a black unit with the walk clip at a phase (actor.js `d.walk`, a figure kit's clip): blackStride(actor, t, d) / blackInPlace(actor, root, phase, w, d):
//      the same walk as a cycle under a root, the clip's own stride (so a root that travels at the clip's pace keeps its feet where they land, on a straight line).
//      actor.js calls blackStride for every `d.walk` of an actor whose id begins with `overseer`.
//
//   WHAT THE WALK IS (the numbers: BLACK below; the table of measurements: lab/v11/fix/walk2/README.md): the pelvis at standing height, the stance knee near straight,
//   the swinging knee about 60 degrees; heel first (19 degrees toes up at the clip's own pace), the foot rolls flat, the heel rises, the toes push off; the feet's shells
//   never on or across the body's own line (ankles 123 mm apart at this size: each inner edge 9 mm clear) and turned out 5 degrees; the pelvis 20 mm from side to side
//   and no more; the arms close and nearly still; the head level on what it looks at. `overseer` (and `proctor`: the same unit) a hair slower and heavier, `guard` a
//   hair quicker: one walk.
// Everything is a pure function of time. What is kept between frames never changes once made (a plan: where every foot lands and when).
import * as THREE from 'three';
import { standingPose } from '/assets/characters/pose.js';
import { makePath, CLIP } from './gait.js';
import { makeWalk, poseWalk, STYLE, PH, clipData, pchip, bwHook, ENTRY } from './comingwalk.js';
export { ENTRY };      // v11 owner10 walk2: (the walk of the four, for a black unit: its stride, its beat, its pace)
import { fbm1 } from './util.js';

const DEG = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const SG = { L: 1, R: -1 }, OTHER = { L: 'R', R: 'L' };
/** A point `half` to the left (sg +1) or right (-1) of x, z for a body heading yaw. */
const beside = (x, z, yaw, sg, half) => [x + Math.cos(yaw) * sg * half, z - Math.sin(yaw) * sg * half];
/** A bump: 0 before a, 1 from a + up to b, 0 after b + down (smooth). */
const hump = (t, a, b, up, down) => sm((t - a) / up) * (1 - sm((t - b) / down));

/** THE WALK'S NUMBERS. scale: the black units' size (androidlook.js OVERSEER_LOOK). width: metres between the two ankles' centres as it walks, at scale 1 (comingwalk.js
 *  makeWalk's default: the foot's shell is 112 mm wide, its inner edge 49 mm inside the ankle). toeOut: degrees. stand: the same as it stands still.
 *  who: each figure's own pace (m/s) and stride (x the clip's own step of 0.758 m x scale): the overseer's are THE COMING's (story.js CM.rate, CM.stride).
 *  apart: the share of a stride two that walk together are apart in their walk (two that walk abreast are not copies): a scene gives it to the second one's phase
 *  itself (APART below: src/film/touch.js does, walking him out of the hall); where a scene has the two on one beat and says nothing, blackTouch does it for it. */
export const BLACK = { scale: 1.07, width: 0.115, toeOut: 5, stand: 0.15, apart: 0.24,
  who: { overseer: { style: 'overseer', pace: 0.85, stride: 0.9 }, proctor: { style: 'overseer', pace: 0.9, stride: 0.9 }, guard: { style: 'guard', pace: 1.0, stride: 0.93 } } };
/** BLACK.apart in seconds of the walk clip: what a scene adds to the phase of the second of two that walk together (src/film/touch.js: the two that walk him out). */
export const APART = BLACK.apart * PH.T;
/** A black unit by its actor's id. */
export const isBlack = id => typeof id === 'string' && /^overseer/.test(id);
const whoOf = id => (id === 'overseer' ? 'overseer' : 'guard');
/** The stride that goes with a pace (x the clip's own step): 0.9 at THE COMING's 0.85 m/s (a step of 0.73 m every 0.86 s); a quicker walk lengthens it a little and
 *  quickens the beat (0.97 at the clip's own pace, 1.68 m/s at this size: a quick march, 0.78 m twice a second). A body carried at standing height cannot take the
 *  clip's own long step without dropping 6 cm on to every heel (lab/v11/fix/walk2/tools/probe_stride.mjs). v: m/s on the ground; s: the figure's scale. */
/** ... and how high the pelvis is carried for a stride: at standing height up to 0.9; a longer stride sits a little (16 mm at the clip's own stride: 1091 mm at this
 *  size, which is where the clip itself, the gangway's walk, carries it), as a body does that steps out: its rise and fall stays what THE COMING's is, 46 mm. And
 *  at a working pace (a step in less than 0.7 s: Ts) it comes up again after each heel strike evenly, over half the step (comingwalk.js `rise`), not as fast as the
 *  knee can straighten. */
const topFor = (st, k, Ts = 9) => { let o = k > 0.9 ? { ...st, hipsTop: st.hipsTop - (bwHook().sit ?? 0.15) * Math.min(0.15, k - 0.9) } : st; if (Ts < 0.7) o = { ...o, rise: 0.5 * Ts }; return o; };
export const strideFor = (v, s = BLACK.scale) => clamp(0.9 + 0.1 * (v / s - 0.8), 0.88, 0.98);
/** The clip's speed for a pace and a stride (1 = the clip's own beat, a step every 0.483 s). */
const rateFor = (v, k, s) => v * (PH.T / 2) / (CLIP.step * s * k);
/** How high the swinging foot is carried against the clip's own, and the share of a step both feet are down: a slow heavy step keeps low and long on the floor. */
const khFor = rate => lerp(0.8, 0.95, clamp((rate - 0.56) / 0.44)), dsFor = rate => lerp(0.12, 0.095, clamp((rate - 0.56) / 0.44));

// ---- a walk as a script ----------------------------------------------------------------------------------------------------------------------------------------
/** A black unit standing at start = { x, z, yaw }. o: who ('overseer' | 'proctor' | 'guard'), scale (1.07), style (its own, instead of who's), width, toeOut, stand,
 *  feet: { spread, footZ, toe } = it stands as actor.js's standing pose has it (half the distance between the ankles and how far they are ahead of the root, metres at
 *  scale 1; degrees each is turned out), so that a walk begun from a pose of the actor's own begins from exactly those feet. */
export function blackScript(start, o = {}) {
  const who = BLACK.who[o.who] ? o.who : 'overseer', W0 = BLACK.who[who], s = o.scale ?? BLACK.scale, style = o.style || STYLE[W0.style], C = clipData();
  const w = makeWalk(start, { s, width: o.width, toeOut: o.toeOut, stand: o.stand }), toeW = (bwHook().toeOut ?? o.toeOut ?? BLACK.toeOut) * DEG, standW = (bwHook().stand ?? o.stand ?? BLACK.stand) * s;
  const widthW = (bwHook().width ?? o.width ?? BLACK.width) * s, starts = [], stops = []; let moved = false, kMax = 0, tsMin = 9;
  /** The body as the moves made so far have it, at any time (comingwalk.js's own rule for its segments). */
  const bodySoFar = () => { const S = w.segs.slice().sort((p, q) => p.a - q.a); return t => { let g = null; for (const q of S) { if (t >= q.a) g = q; else break; } if (!g) return S.length ? S[0].fn(S[0].a) : { ...start }; return g.fn(Math.min(t, g.b)); }; };
  /** Where a foot stands for a body at P = { x, z, yaw }: as it stands still (`as`: { spread, footZ, toe }, actor.js's standing pose) or `half` metres to its side. */
  const standAt = (P, f, as) => { if (!as) return { p: beside(P.x, P.z, P.yaw, SG[f], standW / 2), yaw: P.yaw };
    const sx = SG[f] * as.spread * s, fz = (as.footZ || 0) * s, c = Math.cos(P.yaw), n = Math.sin(P.yaw); return { p: [P.x + c * sx + n * fz, P.z - n * sx + c * fz], yaw: P.yaw + SG[f] * ((as.toe ?? 8) * DEG - toeW) }; };
  if (o.feet) for (const f of ['L', 'R']) { const q = standAt(start, f, o.feet), a = w.feet[f][0]; a.p = q.p; a.yaw = q.yaw + SG[f] * toeW; }
  const last = f => w.feet[f][w.feet[f].length - 1];
  /** The clip's phase at a heel strike of foot f at t: half a cycle on from the strike before (comingwalk.js's own rule, which it keeps to itself). */
  const strikePhase = (f, t) => { let ph = PH.hs[f]; const A = w.anchors; if (A.length) { const a = A[A.length - 1]; while (ph < a.ph + 1e-6) ph += PH.T; } A.push({ t, ph }); return ph; };
  const api = {
    who, s, style, raw: w, here: () => w.here(),
    /** Walk a path from where it stands (gait.js segments: ['l', metres] | ['a', radians (+ = to its left), radius]). o2: pace (m/s; default its own), stride (x the clip's
     *  step; default the one that goes with the pace), stop (true: it comes to rest at the end; default it walks on), close (false: it stops as its last stride left its
     *  feet, one before the other; default it draws them together), moving (as a script's first move: it is already walking at t0, `phase` 0..1 of a stride into its walk),
     *  first ('L' | 'R'), until (stop making footfalls at this time: another move takes over), ta, td (seconds it takes to come up to speed and to stop), hard, kh, ds.
     *  Returns when its last foot is down. */
    walk(t0, segs, o2 = {}) { const pace = o2.pace ?? W0.pace, k = o2.stride ?? (o2.pace === undefined ? W0.stride : strideFor(pace, s)), rate = o2.rate ?? rateFor(pace, k, s), v = CLIP.step * s * k * rate / (PH.T / 2);
      let path = segs, t = t0, from = 'rest';
      if (o2.moving && !moved) { const n = 2 + clamp(o2.phase ?? 0, 0, 0.999), back = n * 2 * CLIP.step * s * k, P = w.here(), bx = P.x - Math.sin(P.yaw) * back, bz = P.z - Math.cos(P.yaw) * back;
        // (the same march, begun two strides and `phase` of one further back and that much earlier: at t0 it is where the script stood it, in the middle of its walk)
        for (const f of ['L', 'R']) { const a = w.feet[f][0], q = standAt({ x: bx, z: bz, yaw: P.yaw }, f, null); a.p = q.p; a.yaw = P.yaw + SG[f] * toeW; }
        path = makePath(bx, bz, P.yaw, [['l', back], ...segs]); t = t0 - n * (PH.T / rate); from = 'moving'; w.root(t - 1, t, () => ({ x: bx, z: bz, yaw: P.yaw })); }
      else if (o2.moving) from = 'moving';
      const tEnd = w.march(t, path, { rate, stride: k, from, stop: !!o2.stop, close: o2.close, first: o2.first, until: o2.until, v0: o2.v0, ta: o2.ta, td: o2.td, hard: o2.hard, kh: o2.kh ?? khFor(rate), ds: o2.ds ?? dsFor(rate), track: o2.track, closeSwing: o2.closeSwing });
      // v11 r3 walk2 (round 2): (o2.as = { spread, footZ, toe }: it comes to rest in actor.js's standing pose's feet, so that a scene which stands the figure there
      //  itself afterwards finds each foot exactly where the walk set it down: the walk's own last two footfalls are laid on those places)
      if (o2.stop && o2.as && o2.close !== false) { const Pe = w.here(); for (const f of ['L', 'R']) { const q = standAt(Pe, f, o2.as), a = last(f); a.p = q.p; a.yaw = q.yaw + SG[f] * toeW; const st = w.steps.filter(e => e.foot === f).pop(); if (st) { st.x = q.p[0]; st.z = q.p[1]; } } }
      // v11 r3 walk2 (round 2): (a walk that another walk takes over at `until` shows its share of the clip until then, not for ever: the walk after it brings its own)
      if (o2.until !== undefined && w.spans.length) w.spans[w.spans.length - 1].b = o2.until;
      if (from === 'rest') starts.push({ t, v }); if (o2.stop) stops.push({ t: tEnd, v, stop: w.lastStop ?? tEnd }); moved = true; kMax = Math.max(kMax, k); tsMin = Math.min(tsMin, PH.T / 2 / rate); return tEnd; },
    /** A turn on the spot to face yaw1: the foot on the side of the turn steps round and is set down turned; the other follows; the body turns with them (half of
     *  the way by the time the first is down). o2: to: { x, z } (where the body stands afterwards: default where it is), parts (2: a turn of more than 135 degrees is
     *  made in two halves), swing (s a foot is in the air: 0.44; swing2: the second foot's), period (s from one lift to the next: 0.56), as: { spread, footZ, toe } (it
     *  ends in actor.js's standing pose's feet), first, ks1 (how hard the first foot pushes off, 0..1: a foot that leaves the floor from a stride, behind the body,
     *  rolls up on to its ball first as in the walk: 0.9; default 0.35: lifted from where it stands). Returns when its last foot is down. */
    turn(t0, yaw1, o2 = {}) { const P = w.here(), prev = bodySoFar(), d = wrap(yaw1 - P.yaw), to = { x: o2.to ? o2.to.x : P.x, z: o2.to ? o2.to.z : P.z }, parts = o2.parts ?? (Math.abs(d) > 135 * DEG ? 2 : 1), sw = o2.swing ?? 0.44, sw2 = o2.swing2 ?? sw, Ts = o2.period ?? 0.56;
      let t = t0, f = o2.first || (d > 0 ? 'L' : 'R'), tDown = t0; const K = [[t0 - 0.08, 0]];
      for (let i = 1; i <= parts; i++) { const u = i / parts, B = { x: lerp(P.x, to.x, u), z: lerp(P.z, to.z, u), yaw: P.yaw + d * u };
        for (let j = 0; j < 2; j++) { const q = standAt(B, f, i === parts ? o2.as : null), swj = j === 0 ? sw : sw2, first = i === 1 && j === 0; w.step(t, f, { x: q.p[0], z: q.p[1], yaw: q.yaw }, { swing: swj, ks: first ? o2.ks1 ?? 0.35 : 0.35, kh: o2.kh ?? 0.45, ff: 0.08, ho: first && o2.ks1 ? 0.42 : 0.16 }); tDown = t + swj;
          K.push([tDown - (j === 0 ? 0 : 0.06), (i - 1 + (j === 0 ? 0.5 : 1)) / parts]); t += Ts; f = OTHER[f]; } }
      // (the body may still be coming to rest from the walk that brought it here as the first foot leaves the floor: the turn is laid over whatever it is still doing)
      const fu = pchip(K), a = K[0][0], b = K[K.length - 1][0]; w.root(a, b, tt => { const u = fu(tt), r = prev(tt); return { x: r.x + (to.x - P.x) * u, z: r.z + (to.z - P.z) * u, yaw: r.yaw + d * u }; }); moved = true; return tDown; },
    /** Both feet to stand at to = { x, z, yaw }: a step back, a step aside, a step up to something (the one that is further off goes first; or `first`). The body goes
     *  with them. o2: swing (0.4), period (0.6), as: { spread, footZ, toe }. Returns when the second is down. */
    shift(t0, to, o2 = {}) { const P = w.here(), sw = o2.swing ?? 0.4, Ts = o2.period ?? 0.6, T = { x: to.x, z: to.z, yaw: to.yaw ?? P.yaw }, q = { L: standAt(T, 'L', o2.as), R: standAt(T, 'R', o2.as) };
      const far = f => Math.hypot(q[f].p[0] - last(f).p[0], q[f].p[1] - last(f).p[1]), f = o2.first || (far('L') > far('R') ? 'L' : 'R'), g = OTHER[f];
      w.step(t0, f, { x: q[f].p[0], z: q[f].p[1], yaw: q[f].yaw }, { swing: sw, ks: 0.3, kh: 0.4 }); w.step(t0 + Ts, g, { x: q[g].p[0], z: q[g].p[1], yaw: q[g].yaw }, { swing: sw, ks: 0.3, kh: 0.4 });
      const a = t0 - 0.06, b = t0 + Ts + sw - 0.04, fu = pchip([[a, 0], [t0 + sw, 0.55], [b, 1]]), dy = wrap(T.yaw - P.yaw), prev = bodySoFar(); w.root(a, b, tt => { const u = fu(tt), r = prev(tt); return { x: r.x + (T.x - P.x) * u, z: r.z + (T.z - P.z) * u, yaw: r.yaw + dy * u }; }); moved = true; return t0 + Ts + sw; },
    /** FEET UNDER A BODY THAT SOMEBODY ELSE MOVES. rootAt(t) -> { x, z, yaw } for t in [a, b]: the body's place and heading as the scene has them (who stands where and
     *  when is the scene's: nothing of it is changed). Footfalls are laid under it: each heel lands where the body WILL be (the clip's own reach ahead of it, on the
     *  body's own path, so a foot lands on the curve the body is about to walk), to its own side of the line; it stays there until its toes leave. From a body at
     *  rest the first foot leaves the floor as the body begins to go and takes a short first step; into a body at rest the last stride lands where it will stand and
     *  the other foot is drawn up beside it, both down by b. A body that is already moving at a (or still moving at b) is taken to have come (to go on) as it goes.
     *  o2: phaseAt: t -> seconds into the walk clip (the scene's own beat: each heel then lands when the clip's own does; without it the walk keeps its own beat),
 *  stride (x the clip's step: default the one that goes with its pace), pace (m/s: its cruising pace, if the trajectory's own is not to be measured), first,
     *  from: 'rest' | 'moving', stop: true | false (default: read off the trajectory's ends), begin, end: { spread, footZ, toe } (actor.js's standing feet before and after),
     *  kh, ds. Returns { tEnd, steps: how many, period, pace }. */
    follow(a, b, rootAt, o2 = {}) { const N = Math.max(12, Math.ceil((b - a) * 120)), dt = (b - a) / N, P = [], D = [0];
      for (let i = 0; i <= N; i++) { const r = rootAt(a + i * dt); P.push({ x: r.x, z: r.z, yaw: r.yaw }); if (i) D.push(D[i - 1] + Math.hypot(r.x - P[i - 1].x, r.z - P[i - 1].z)); }
      const total = D[N], m = Math.min(N, 8), v0 = (D[m] - D[0]) / (m * dt), v1 = (D[N] - D[N - m]) / (m * dt), sp = []; for (let i = 4; i <= N; i += 4) sp.push((D[i] - D[i - 4]) / (4 * dt)); sp.sort((p, q) => p - q);
      const vc = Math.max(0.3, o2.pace ?? sp[Math.min(sp.length - 1, Math.floor(sp.length * 0.8))] ?? 0.85), moving0 = o2.from ? o2.from === 'moving' : v0 > 0.45 * vc, moving1 = o2.stop !== undefined ? !o2.stop : v1 > 0.45 * vc;
      const k = o2.stride ?? strideFor(vc, s), L = CLIP.step * s * k, rate = rateFor(vc, k, s), Tn = L / vc, ds = o2.ds ?? dsFor(rate), kh = o2.kh ?? khFor(rate), lead = C.lead * s * k; const cornerCap = o2.cornerCap ?? bwHook().cornerCap ?? 1.02;
      const dirOf = (i, j) => { const dx = P[j].x - P[i].x, dz = P[j].z - P[i].z, l = Math.hypot(dx, dz); return l > 1e-6 ? [dx / l, dz / l] : [Math.sin(P[i].yaw), Math.cos(P[i].yaw)]; }, d0 = dirOf(0, m), d1 = dirOf(N - m, N);
      /** the body at any time (before a and after b: as it stands, or as it was going) */
      const at = t => { if (t <= a) return moving0 ? { x: P[0].x - d0[0] * v0 * (a - t), z: P[0].z - d0[1] * v0 * (a - t), yaw: P[0].yaw } : P[0]; if (t >= b) return moving1 ? { x: P[N].x + d1[0] * v1 * (t - b), z: P[N].z + d1[1] * v1 * (t - b), yaw: P[N].yaw } : P[N];
        const x = (t - a) / dt, i = Math.min(N - 1, Math.floor(x)), u = x - i; return { x: lerp(P[i].x, P[i + 1].x, u), z: lerp(P[i].z, P[i + 1].z, u), yaw: P[i].yaw + wrap(P[i + 1].yaw - P[i].yaw) * u }; };
      const dist = t => { if (t <= a) return moving0 ? -v0 * (a - t) : 0; if (t >= b) return moving1 ? total + v1 * (t - b) : total; const x = (t - a) / dt, i = Math.min(N - 1, Math.floor(x)); return lerp(D[i], D[i + 1], x - i); };
      const timeAt = d => { if (d <= 0) return moving0 ? a + d / v0 : a; if (d >= total) return moving1 ? b + (d - total) / v1 : b; let lo = 0, hi = N; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (D[mid] < d) lo = mid; else hi = mid; } return a + dt * (lo + (d - D[lo]) / Math.max(1e-9, D[hi] - D[lo])); };
      const speed = t => (dist(t + 0.04) - dist(t - 0.04)) / 0.08;
      // ---- when each heel lands. From rest: the first foot leaves the floor as the body begins to go. Into rest: the last foot is down just before b. Between: one beat. ----
      const eps = 0.04, tL0 = a + 0.1, S = []; let Ts = Tn, sw0 = Tn * (1 - ds) * 0.92, F0 = null;
      if (o2.phaseAt) {
        // ON THE SCENE'S OWN BEAT. The scene says how far into the walk clip the body is at every instant (actor.js d.walk.phase): each heel lands at the instant the
        // clip's own heel does (comingwalk.js PH.hs), so whatever the scene timed to a footfall still falls on one, and whatever takes the body over afterwards on the
        // same clip (another scene's own posing, a cut into the same walk elsewhere) finds the feet where the clip has them.
        const pa = o2.phaseAt(a), pb = o2.phaseAt(b), kap = total > 0.05 && pb > pa ? (pb - pa) / total : 1 / (CLIP.v * s), ph = t => (t < a ? pa + dist(t) * kap : t > b ? pb + (dist(t) - total) * kap : o2.phaseAt(t)), Tp = PH.T;
        const t0s = moving0 ? a - 2.6 * Tn : a, t1s = moving1 ? b + 2.6 * Tn : b, hs = 1 / 240, hits = []; let pp = ph(t0s);
        for (let t = t0s + hs; t <= t1s + 1e-9; t += hs) { const pc = ph(t); for (const g of ['L', 'R']) { const k0 = Math.floor((pp - PH.hs[g]) / Tp), k1 = Math.floor((pc - PH.hs[g]) / Tp); if (k1 > k0) { let lo = t - hs, hi = t; const goal = PH.hs[g] + k1 * Tp; for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (ph(mid) < goal) lo = mid; else hi = mid; } hits.push({ t: hi, f: g }); } } pp = pc; }
        hits.sort((p, q) => p.t - q.t); const gaps = []; for (let i = 1; i < hits.length; i++) gaps.push(hits[i].t - hits[i - 1].t); gaps.sort((p, q) => p - q); if (gaps.length) Ts = clamp(gaps[gaps.length >> 1], 0.36, 1.1);
        // (into rest: the scene's own beat is kept until 0.6 s before the body stands; what is left is two steps of equal length, the stride that lands where it will
        //  stand and the foot that is drawn up beside it: a body that a scene brakes hard, from a working pace to nothing in four tenths of a second, stops in two quick steps)
        let H = hits; if (!moving0) H = H.filter(q => q.t >= tL0 + 0.34 * Ts); if (!moving1) H = H.filter(q => q.t <= b - eps - 0.6);
        // (from rest, a beat whose first heel is most of a step away: the body would be a metre off before that foot is down, the other leg left behind at full stretch.
        //  It takes a short first step with the other foot, half way there, and is on the beat with its second.)
        if (!moving0 && H.length && H[0].t - tL0 > 0.95 * Ts) H = [{ t: tL0 + (H[0].t - tL0) / 2, f: OTHER[H[0].f] }, ...H];
        for (const q of H) S.push(q.t); F0 = H.length ? H[0].f : null; sw0 = S.length ? S[0] - tL0 : Ts * (1 - ds) * 0.92;
        // v11 r3 walk2 (round 2): (the stride that lands where it will stand lands when the body is a step's reach from there, no sooner. It landed half way in time
        //  between the last footfall of the beat and the end: at the pace the two guards come down the aisle that was with the body still half a metre off, the
        //  leg at full stretch before it and the pelvis 76 mm down on a knee bent 49 degrees: a lunge into a squat, measured on the page. It was
        //  S.push((S[S.length - 1] + b - eps) / 2).)
        if (!moving1) { if (!S.length) { sw0 = Math.min(Ts * 0.8, Math.max(0.25, (b - eps - tL0) * 0.48)); S.push(Math.min(b - eps - 0.3, tL0 + sw0)); } else { const l0 = S[S.length - 1], hi = b - eps - 0.28, lo = Math.min(hi, l0 + 0.6 * Ts); S.push(bwHook().lastHalf ? (l0 + b - eps) / 2 : clamp(timeAt(total - 0.9 * lead), lo, hi)); } S.push(b - eps); }
      }
      else if (!moving0 && !moving1) { const Tav = b - eps - tL0, K = Math.max(2, Math.round(Tav / Tn - 0.92 * (1 - ds) + 1.1)); Ts = Tav / (0.92 * (1 - ds) + K - 1.1); sw0 = Ts * (1 - ds) * 0.92; for (let i = 0; i < K - 1; i++) S.push(tL0 + sw0 + i * Ts); S.push(b - eps); }
      else if (moving0 && !moving1) { S.push(b - eps); S.unshift(b - eps - 0.9 * Ts); while (S[0] > a - 2.4 * Ts) S.unshift(S[0] - Ts); }
      else if (!moving0) { S.push(tL0 + sw0); while (S[S.length - 1] < b + 2.4 * Ts) S.push(S[S.length - 1] + Ts); }
      else { S.push(a - 2.4 * Ts + Ts * 2 * clamp(o2.phase ?? 0, 0, 0.999)); while (S[S.length - 1] < b + 2.4 * Ts) S.push(S[S.length - 1] + Ts); }
      // (from rest, on a beat that is not its own: the first foot leaves the floor no more than one step's time before its heel lands. A unit whose beat has its
      //  first heel late sets off late, after the body has begun to go, and does not hang a foot in the air for most of a second.)
      const tF = moving0 || !S.length ? tL0 : Math.max(tL0, S[0] - Ts); if (!moving0 && S.length) sw0 = S[0] - tF;
      // ---- where: ahead of the body by the clip's reach (less when it is slow); into rest, the last two where it will stand ----
      const K = S.length, bend = wrap(P[Math.min(N, Math.round(N * 0.35))].yaw - P[0].yaw); let f = F0 || o2.first || (Math.abs(bend) > 0.2 ? (bend > 0 ? 'L' : 'R') : (last('L').t0 <= last('R').t0 ? 'L' : 'R')), prev = null, dPrev = -1e9;
      const aa = moving0 ? S[0] - Ts - 0.02 : a, bb = moving1 ? S[K - 1] + 0.3 : b; w.root(aa, bb, at);
      if (!moving0) starts.push({ t: tF, v: vc });
      S.forEach((tDown, i) => { const closing = !moving1 && i >= K - 2, vr = clamp(speed(tDown) / vc, 0, 1.25), le = lead * Math.pow(vr, 0.75), dMin = dPrev + 0.02, spot = dd => { const Pq = at(timeAt(!moving1 ? Math.min(dd, total) : dd)); return { p: beside(Pq.x, Pq.z, Pq.yaw, SG[f], widthW / 2), yaw: Pq.yaw }; };
        let d = closing ? total : Math.max(dMin, dist(tDown) + le), q = closing ? standAt(P[N], f, o2.end) : spot(d);
        // ROUND A CORNER a heel lands no further from its own hip than it does on a straight line at the same pace. (The path's point `lead` ahead of a body that is
        // turning lies round the corner, away from the hip of the outer leg: that leg, at its full length, pulled the pelvis 3 cm further down in every bend than on
        // the straight: a lunge. A body that turns sharply shortens its step; the foot that is planted trails further behind it instead, up on its ball.)
        if (!closing && cornerCap > 0) { const Rb = at(tDown), hj = beside(Rb.x, Rb.z, Rb.yaw, SG[f], 0.0821 * s), far = qq => Math.hypot(qq.p[0] - hj[0], qq.p[1] - hj[1]), cap = cornerCap * Math.hypot(le, 0.0821 * s - widthW / 2);
          if (far(q) > cap) { let lo = Math.max(dMin, dist(tDown) + 0.35 * le), hi = d; if (lo < hi) { for (let j = 0; j < 14; j++) { const mid = (lo + hi) / 2; if (far(spot(mid)) > cap) hi = mid; else lo = mid; } d = lo; q = spot(d); } } }
        const first = i === 0 && !moving0, tLift = first ? tF : i === 0 ? tDown - Ts * (1 - ds) : prev + ds * (tDown - prev), stepT = first ? sw0 : i === 0 ? Ts : tDown - prev;
        const ks = clamp(closing ? 0.25 + 0.75 * vr : 0.45 + 0.55 * Math.max(vr, o2.hard ?? 0)) * (first ? 0.8 : 1);
        if (i === 0 && moving0) { const g = OTHER[f], Pg = at(timeAt(dist(tDown - Ts) + lead)), p0 = beside(Pg.x, Pg.z, Pg.yaw, SG[g], widthW / 2), Pf = at(timeAt(dist(tDown - 2 * Ts) + lead)), p1 = beside(Pf.x, Pf.z, Pf.yaw, SG[f], widthW / 2);
          // (already walking: the two feet stand where the two strides before this one left them)
          w.feet[g][w.feet[g].length - 1].p = p0; w.feet[g][w.feet[g].length - 1].yaw = Pg.yaw + SG[g] * toeW; w.feet[f][w.feet[f].length - 1].p = p1; w.feet[f][w.feet[f].length - 1].yaw = Pf.yaw + SG[f] * toeW; }
        // v11 r3 walk2 (round 2): (the foot that is drawn up beside the other at a stop may have a whole stride to come: it stood a step behind while the body
        //  went on to where it will stand. Then it leaves the floor as for a stride: the heel up early, on its ball, pushing off (`far`: the share of a stride it
        //  has to travel), and is set down gently. Lifted flat, as a foot that only closes a hand's breadth, it held the pelvis down at the end of a straight
        //  leg and let it go at once: 23 and 32 mm in 1/48 s as the two guards reached his chair, measured on the page.)
        const lastOne = closing && i === K - 1, far = lastOne && !bwHook().closeFlat ? clamp(Math.hypot(q.p[0] - last(f).p[0], q.p[1] - last(f).p[1]) / L) : 0, ksOff = Math.max(ks, 0.45 + 0.55 * far), hoT = far > 0.3 ? Math.max(stepT, Ts) : stepT;
        const pl = w.fall(f, tLift, tDown, q.p, q.yaw, { ks: ksOff, kh: kh * clamp(0.35 + 0.65 * (closing ? Math.max(vr, far) : 1)), ff: C.ffShare * stepT / (1 - ds), ho: C.hoShare * hoT * 1.05 }); if (far > 0) pl.ks = ks; strikePhase(f, tDown); prev = tDown; dPrev = d; f = OTHER[f]; });
      // (into rest the clip's share is gone by b exactly: from there on the body is whatever stands there next, the scene's own posing or this plan's standing pose)
      w.spans.push({ a: moving0 ? -1e9 : tF - 0.1, in: moving0 ? 0 : sw0, b: moving1 ? 1e9 : b - 0.9 * Ts, out: moving1 ? 0 : 0.9 * Ts, rate, k: o2.phaseAt ? vc * Ts / (CLIP.step * s) : k });      // v11 owner10 walk2: (k: the stride)
      const kUsed = o2.phaseAt ? vc * Ts / (CLIP.step * s) : k; kMax = Math.max(kMax, kUsed); tsMin = Math.min(tsMin, Ts);
      if (!moving1 && o2.settle) stops.push({ t: S[K - 1], v: vc, stop: b }); moved = true; return { tEnd: S[K - 1], steps: K, period: Ts, pace: vc, stride: kUsed }; },
    /** The plan, and a direction for actor.js. */
    build() { w.heelLate = o.heelLate ?? bwHook().heelLate ?? lerp(2.0, 1.3, clamp((kMax - 0.9) / 0.1)); const plan = w.build(), st = topFor(style, kMax, tsMin); plan.starts = starts.slice(); plan.stops = stops.slice(); plan.who = who; plan.styleOf = st; plan.entry = !!o.entry;      // v11 owner10 walk2: (o.entry: it WALKS as the four walk into the hall: comingwalk.js poseWalk)
     
      const direction = (t, d = {}) => { const R = plan.root(t), look = d.look || [R.x + 8 * Math.sin(R.yaw), 1.6 * s, R.z + 8 * Math.cos(R.yaw)];
        return { visible: true, own: poseBlack, plan, g: t, style: st, gaze: look, lookWeight: 1, walk: stepping(plan, t) ? { x: R.x, z: R.z, yaw: R.yaw } : undefined, ...d, look }; };
      return { plan, style: st, who, s, steps: plan.steps, root: plan.root, foot: plan.foot, speed: plan.speed, end: plan.end, direction, pose: (A, t, d = {}) => { const dd = direction(t, d); poseBlack(A, t, dd); return dd; } }; },
  };
  return api;
}
/** True while a foot of a plan is off the floor or about to be (the sound's footstep finder looks for d.walk). */
export const stepping = (W, g) => W.foot('L', g).sup < 1 || W.foot('R', g).sup < 1 || W.foot('L', g + 0.12).sup < 1 || W.foot('R', g + 0.12).sup < 1;

// ---- weight: what a body does that a plan of footfalls does not say --------------------------------------------------------------------------------------------
/** A body that takes a step stands on the other foot first: its pelvis goes over that foot as the first leaves the floor, and comes back as it lands. The walk clip
 *  does this by itself while it shows (comingwalk.js: a share of its sway); where it does not show (the first step, the last, a turn on the spot, a step back) it is
 *  done here. And a body that stops, settles: its knees give a centimetre as the last foot takes its share, its trunk goes on a degree and comes back. One that
 *  sets off leans into its first step. -> { hipsX (m, own space, + = to its left), sink (m), lean (deg, added) } at plan time g. */
export function weightOf(W, g) { const R = W.root(g), wc = W.w(g), c = Math.cos(R.yaw), n = Math.sin(R.yaw), s = W.s || 1; let hx = 0, sink = 0, lean = 0;
  if (wc < 0.98) for (const f of ['L', 'R']) { const P = W.feet[f], o = OTHER[f]; for (let i = 0; i + 1 < P.length; i++) { const lift = P[i].t1, down = P[i + 1].t0; if (g < lift - 0.3 || g > down + 0.3) continue;
      const q = W.foot(o, g).p, ox = (q[0] - R.x) * c - (q[1] - R.z) * n; hx += 0.4 * ox / s * hump(g, lift - 0.24, down - 0.04, 0.3, 0.3); } }
  for (const st of W.stops || []) { const x = g - st.t, k = clamp(st.v / 0.85, 0.6, 1.5); if (x > 0 && x < 2.2) { sink += 0.011 * k * (x / 0.13) * Math.exp(1 - x / 0.13); lean += k * (1.7 * (x / 0.16) * Math.exp(1 - x / 0.16) - 0.6 * (x / 0.5) * Math.exp(1 - x / 0.5)); } }
  for (const st of W.starts || []) lean += 1.6 * hump(g, st.t - 0.22, st.t + 0.5, 0.3, 0.7);
  // v11 r3 walk2 (round 2): (W.swayCap, m at scale 1: a plan of wide steps, a body stepping sideways half a metre at a time, gives the most its pelvis goes over
  //  the foot it stands on: the rule above is for feet a hand's breadth from the body's line)
  if (W.swayCap > 0) hx = clamp(hx, -W.swayCap, W.swayCap);
  return { hipsX: hx * (1 - wc), sink, lean }; }

/** A walk that steps out carries its pelvis a little under standing height (topFor); where the walk does not show (it stands, before and after) the pelvis is at the
 *  height it stands at (`top`, m at scale 1: 1.035, or what the scene's own standing pose has): the style for plan time g. */
const styleAt = (st, W, g, top = 1.035) => { const wq = W.w(g); return wq > 0.999 || Math.abs(top - st.hipsTop) < 1e-5 ? st : { ...st, hipsTop: lerp(top, st.hipsTop, sm(wq)) }; };
/** d.own of a black unit that walks a plan of this file's: comingwalk.js's pose with the weight laid over it, then actor.js's own `touch` (a hand with something to
 *  do in the world) and `headPush`. d: what comingwalk.js poseWalk reads (plan, g, look, lookWeight, style, lean, hunch, twist, side, crouch, fingers, ...). */
export function poseBlack(A, t, d) { const st0 = d.style || STYLE.overseer, st = styleAt(st0, d.plan, d.g), wt = weightOf(d.plan, d.g);
  poseWalk(A, t, { ...d, style: st, lean: (d.lean ?? st.lean) + wt.lean, hipsX: (d.hipsX || 0) + wt.hipsX, sink: (d.sink || 0) + wt.sink * (A.s || 1), crouch: Math.max(0, d.crouch || 0) });
  A.reach = { L: 0, R: 0 }; if (d.touch) A._touch(d); if (d.headPush && A._headPush) A._headPush(d.headPush); }

// ---- the walk under a root that somebody else carries (actor.js d.walk) -----------------------------------------------------------------------------------------
/** A plan seen from another place: every point of it carried by the one turn and shift that takes the plan's own body at clock g on to `R` = { x, z, yaw }. In the
 *  hall that is no change at all; in the corridor to STORAGE, where src/film/outscene.js plays the hall's last seconds again turned half round, it is that turn. */
function carried(W, g, R) { const R0 = W.root(g), dy = wrap(R.yaw - R0.yaw); if (Math.abs(dy) < 1e-7 && Math.abs(R.x - R0.x) < 1e-7 && Math.abs(R.z - R0.z) < 1e-7) return W;
  const c = Math.cos(dy), n = Math.sin(dy), pt = (x, z) => { const ax = x - R0.x, az = z - R0.z; return [R.x + ax * c + az * n, R.z - ax * n + az * c]; };
  const ft = q => ({ ...q, p: pt(q.p[0], q.p[1]), yaw: q.yaw + dy }), strike = k => (k ? { ...k, b: { ...k.b, p: pt(k.b.p[0], k.b.p[1]), yaw: k.b.yaw + dy } } : k);
  return { ...W, root: t => { const r = W.root(t), p = pt(r.x, r.z); return { x: p[0], z: p[1], yaw: r.yaw + dy }; }, foot: (f, t) => ft(W.foot(f, t)), around: t => { const k = W.around(t); return { prev: strike(k.prev), next: strike(k.next) }; },
    feet: { L: W.feet.L.map(q => ({ ...q, p: pt(q.p[0], q.p[1]) })), R: W.feet.R.map(q => ({ ...q, p: pt(q.p[0], q.p[1]) })) } }; }
/** THE WALK AS A CYCLE: a body that marches on a straight line for ever at the clip's own stride (a root that travels the clip's own distance for each second of clip
 *  keeps its feet where they land). One for each size and style. gOf(phase): the plan's clock for a clip phase (seconds into the walk clip, as actor.js d.walk.phase). */
const MILL = new Map();
function mill(s, who, kNat = 1.0016) { const key = `${s.toFixed(4)}/${who}/${kNat.toFixed(4)}`; let M = MILL.get(key); if (M) return M;
  const rate = 0.8, sc = blackScript({ x: 0, z: 0, yaw: 0 }, { who, scale: s }); sc.walk(0, [['l', 400]], { rate, stride: kNat, pace: CLIP.step * s * kNat * rate / (PH.T / 2), moving: true }); const B = sc.build(), W = B.plan;
  const g0 = 12, ph0 = W.phase(g0), T = PH.T; M = { W, style: B.style, gOf: ph => g0 + ((((ph - ph0) % T) + T) % T) / rate }; MILL.set(key, M); return M; }
/** The same plan with its feet drawn towards where a standing body's are, by 1 - w (a scene that fades the walk in and out with a weight, as actor.js does, gets
 *  its fade: the feet come to the standing places as the walk goes out). */
function faded(W, w, R, s) { if (w >= 0.999) return W; const e = sm(w), st = f => beside(R.x, R.z, R.yaw, SG[f], 0.095 * s);
  return { ...W, foot: (f, t) => { const q = W.foot(f, t), p = st(f); return { ...q, p: [lerp(p[0], q.p[0], e), lerp(p[1], q.p[1], e)], yaw: R.yaw + wrap(q.yaw - R.yaw) * e + SG[f] * 8 * DEG * (1 - e), pitch: q.pitch * e, fwd: q.fwd * e, up: q.up * e, toe: q.toe * e, sup: q.sup }; } }; }
/** actor.js's own standing pose for a figure that stands somewhere (its `d.place`), without its legs and its head: what a walk that begins from one of the actor's
 *  poses, or ends in one, fades from and to (so nothing jumps where the scene's own posing takes the body over). */
// v11 r3 fight: (o.exact: the pose is a scene's own figure kit's, to the degree: no life laid over it, its pelvis where the kit has it, o.hipsX / o.hipsZ, and its arms as given, o.armL / o.armR)
const standAs = (A, t, o = {}) => rig => { const sd = A.seed || 1, life = o.exact ? { lean: 0, twist: 0 } : { lean: fbm1(t * 0.23, sd * 7 + 1) * 0.7 + 0.3 * Math.sin(t * 1.46 + sd), twist: fbm1(t * 0.17, sd * 7 + 2) * 1.2 };
  const P = standingPose({ lookWeight: 0, lean: (o.lean ?? 3) + life.lean * 0.4, hunch: o.hunch ?? 0.25, twist: (o.twist || 0) + life.twist * 0.6, side: o.side || 0, hipsY: o.hipsY ?? 1.037, ...(o.exact ? { hipsX: o.hipsX || 0, hipsZ: o.hipsZ || 0 } : {}), ...(o.armL ? { armL: o.armL } : {}), ...(o.armR ? { armR: o.armR } : {}) }); delete P.legL; delete P.legR; delete P.look; rig.apply(P); };
/** What a scene's own standing pose is made of, read off a direction that stands the figure somewhere (actor.js `d.place`): the pose a walk beside it begins from or ends in. */
// v11 r3 walk2 (round 2): (a stand whose `place.pose` gives nothing but its arms, as the black units' own stand does, src/film/taken.js standArms, is a standing pose
//  like any other: the seam carries those arms)
const armsOnly = P => !P || Object.keys(P).every(k => /^(arm|hand)[LR]$/.test(k));
const seamOf = q => (q && q.place && !q.own && armsOnly(q.place.pose) ? { lean: q.lean ?? 3, hunch: q.hunch ?? 0.25, twist: q.twist || 0, side: q.side || 0, hipsY: (q.place.feet && q.place.feet.hipsY) ?? 1.037, arms: q.place.pose || null } : { lean: 2, hunch: 0.15, twist: 0, side: 0, hipsY: 1.037 });

/** THE WALK IN PLACE OF THE CLIP. A black unit whose root stands at R = { x, z, yaw } (world), `phase` seconds into the walk clip, the walk showing by w (0 = it
 *  stands .. 1): poses the whole body (it places the root). d: look ([x, y, z] world), lookWeight, lean (degrees MORE than the walk's own), twist, side, limitYaw,
 *  headRoll, fingers, crouch, style, who. For anything that would otherwise write rig.sampleClip('walk', phase) into a black unit. */
export function blackInPlace(A, R, phase, w = 1, d = {}) { const s = A.s || 1, who = d.who || whoOf(A.id), M = mill(s, who, (A.walkSpeed || 1.5707) * PH.T / (2 * CLIP.step)), g = M.gOf(phase), st = d.style || M.style;
  const W = faded(carried(M.W, g, R), w, R, s), look = d.look || [R.x + 8 * Math.sin(R.yaw), 1.6 * s, R.z + 8 * Math.cos(R.yaw)];
  poseWalk(A, 0, { plan: W, g, style: st, look, lookWeight: d.lookWeight ?? 1, lean: st.lean + (d.lean || 0), hunch: d.hunch, twist: d.twist || 0, side: d.side || 0, limitYaw: d.limitYaw, headRoll: d.headRoll || 0, fingers: d.fingers, crouch: Math.max(0, d.crouch || 0), clip: clamp(w) }); }

/** actor.js calls this for a black unit whose direction carries `d.walk` = { x, z, yaw, phase, w, look, lookWeight, lean, twist, side, limitYaw, headRoll } (its own
 *  walk's terms): the body is posed as THE walk under that root. With `d.walk.plan` (a plan of this file's, on the clock `d.walk.g`: blackTouch below lays one under
 *  every walk of a touch.js scene) its feet are that plan's, planted on any path, with a first step and a last; without, the walk is a cycle at the clip's phase. */
export function blackStride(A, t, d) { const wk = d.walk, R = { x: wk.x || 0, z: wk.z, yaw: wk.yaw ?? Math.PI }, s = A.s || 1;
  // v11 owner10 walk2: (wk.entry and no plan: the scene gives a root, a place in the walk clip and a weight, exactly as hall2.js walkIn gives them for the four: the
  //  body is posed by the function that poses the four, actor.js _walkClip, and by nothing else)
  if (wk.entry && !wk.plan) { A._walkClip(t, d); return; }      // v11 owner10 walk2:
  // v11 r3 fight: (d.walk.stand = { exact, lean, hunch, twist, side, hipsY, armL, armR }: the pose this walk stands in at THIS instant, said by the scene itself: a scene whose own
  //  figure kit takes the body over where the walk ends, or hands it over where the walk begins, in a pose that is not upright and at rest: src/film/fight.js asWalk)
  //  { exact, lean, hunch, twist, side, hipsY, hipsX, hipsZ, armL, armR }
  // v11 r3 walk2 (round 2): (wk.seam = { lean, hunch, twist, side, hipsY, arms }: what the body above its legs is doing at this instant, said by the scene itself: a
  //  unit that bends, straightens and leans while its feet step, src/film/touch.js taker)
  if (wk.plan) { const W = carried(wk.plan, wk.g, R), sm0 = wk.plan.seam, seam = wk.stand || wk.seam || (sm0 ? (wk.g < (sm0.a + sm0.b) / 2 ? sm0.A : sm0.B) : seamOf(null)), st = styleAt(wk.plan.styleOf || STYLE[BLACK.who[whoOf(A.id)].style], W, wk.g, seam.hipsY), wt = weightOf(W, wk.g);
    const look = wk.look || [R.x + 8 * Math.sin(R.yaw), 1.6 * s, R.z + 8 * Math.cos(R.yaw)];
    poseWalk(A, t, { plan: W, g: wk.g, style: st, look, lookWeight: wk.lookWeight ?? 1, lean: st.lean + ((wk.lean ?? 2) - 2) + wt.lean, twist: wk.twist || 0, side: wk.side || 0, limitYaw: wk.limitYaw, headRoll: wk.headRoll || 0, fingers: d.fingers,
      // v11 r3 walk2 (round 2): (seam.own: it stands in the walk's own standing pose before and after, at the height seam.hipsY: a scene that walks the unit on a
      //  plan of its own and takes it over on a cut. wk.hunch, wk.crouch (m), wk.armSwing: as poseWalk's)
      entry: wk.entry /* v11 owner10 walk2: */, hipsX: wt.hipsX, sink: wt.sink * s, standAs: seam.own ? undefined : standAs(A, t, wk.seam ? { ...seam, hipsX: wt.hipsX } : seam), hunch: wk.hunch, crouch: Math.max(0, wk.crouch || 0), armSwing: wk.armSwing }); return; }
  blackInPlace(A, R, wk.phase, wk.w ?? 1, { look: wk.look, lookWeight: wk.lookWeight, lean: (wk.lean ?? 2) - 2, twist: wk.twist, side: wk.side, limitYaw: wk.limitYaw, headRoll: wk.headRoll, fingers: d.fingers, crouch: wk.crouch /* v11 fightB1: a walk by phase may be carried low and hunched as a walk by plan may (touch.js HAULB1) */ }); }

// ---- the scenes of src/film/touch.js: a walk under every black unit's own trajectory ------------------------------------------------------------------------------
const TOUCHED = new Map();
/** touch.js touchDirection hands over each direction it makes: d (what the scene said), c (its context: { id, x, t, tau, F, K, sc }), fn (the scene's own function for
 *  this actor). For a black unit that the scene walks (`d.walk`), the scene is asked, once, where it has that unit at every instant; for every stretch in which it
 *  walks a plan is laid under exactly that trajectory (blackScript().follow), and the direction gets it (`d.walk.plan`, `d.walk.g`). Who is where, when, is untouched. */
// v11 r3 walk2 (round 2): (a walk that brings its own plan, `d.walk.plan` on the clock `d.walk.g`, is the scene's own walk made with blackScript: nothing is laid under it)
export function blackTouch(d, c, fn, byId = null) { if (!d || !d.walk || d.own || d.walk.noPlan || d.walk.plan || d.walk.entry /* v11 owner10 walk2: the walk of the four needs no plan */ || !isBlack(c.id) || bwHook().noPlan) return d;      // v11 fightjoin: d.walk.noPlan = this instant is walked as the cycle (a scene that takes the unit over with a figure kit a moment later: src/film/fight.js)
  const key = c.x.name + '/' + c.id; let E = TOUCHED.get(key); if (!E || E.fn !== fn || E.a !== c.x.a || E.b !== c.x.b) { E = { fn, a: c.x.a, b: c.x.b, runs: readRuns(c, fn, byId) }; TOUCHED.set(key, E); }
  for (const r of E.runs) if (c.tau >= r.a - 1e-9 && c.tau <= r.b + 1e-9) { d.walk.plan = r.W; d.walk.g = c.tau; break; }
  return d; }
/** The plans a scene's black unit walks (for tools: the footfalls, for the sound). */
export const touchedRuns = (name, id) => { const E = TOUCHED.get(name + '/' + id); return E ? E.runs : []; };
function readRuns(c, fn, byId) { const len = c.x.b - c.x.a, h = 1 / 48, n = Math.floor(len / h), runs = [], s = (c.F.actors[c.id] && c.F.actors[c.id].s) || BLACK.scale;
  const ask = tau => { try { return fn({ ...c, t: c.x.a + tau, tau }) || {}; } catch (e) { return { error: e }; } }, walks = tau => { const q = ask(tau); return !!(q.walk && !q.walk.plan && !q.walk.entry /* v11 owner10 walk2: */ && !q.own && q.visible !== false); };
  /** the instant between lo (state u) and hi (state !u) at which the scene changes the unit's state */
  const edge = (lo, hi, u) => { for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (walks(m) === u) lo = m; else hi = m; } return u ? lo : hi; };
  let i0 = -1; const flags = []; for (let i = 0; i <= n; i++) flags.push(walks(Math.min(len - 1e-6, i * h)));
  for (let i = 0; i <= n + 1; i++) { const on = i <= n && flags[i]; if (on && i0 < 0) i0 = i; if (!on && i0 >= 0) { const i1 = i - 1; if (i1 - i0 >= 5) { const a = i0 === 0 ? 0 : edge((i0 - 1) * h, i0 * h, false), b = i1 >= n ? len - 1e-6 : edge(i1 * h, Math.min(len - 1e-6, (i1 + 1) * h), true);
        try { runs.push(layRun(c, fn, ask, a, b, s, i0 === 0, i1 >= n, byId)); } catch (e) { if (typeof console !== 'undefined') console.warn(`blackwalk: no plan for ${c.id} in ${c.x.name} from ${a.toFixed(2)} to ${b.toFixed(2)} s (${e.message}): it walks the cycle there`); } } i0 = -1; } }
  return runs; }
/** Two that walk together are not copies. Where a scene walks the second guard on the first one's beat (the same instant in the clip, or half a cycle from it: the two
 *  then set every foot down together), the second is `BLACK.apart` of a stride on: -> seconds of clip to add to the second's phase (0: the scene has them apart, as
 *  src/film/touch.js has the two that walk him out, and src/film/taken.js the two that come down the aisle). */
const PEER = { overseer3: 'overseer2' };
function apartOf(c, ask, a, b, byId) { const peer = PEER[c.id], pf = peer && byId && byId[peer]; if (!pf || bwHook().inStep) return 0;
  const tq = Math.min(b, a + Math.min(1.2, (b - a) / 2)), q1 = ask(tq); let q2 = null; try { q2 = pf({ ...c, id: peer, t: c.x.a + tq, tau: tq }); } catch (e) { return 0; }
  if (!q1.walk || !q2 || !q2.walk || !Number.isFinite(q1.walk.phase) || !Number.isFinite(q2.walk.phase)) return 0;
  const f = ((((q1.walk.phase - q2.walk.phase) / PH.T) % 1) + 1) % 1; return Math.min(f, Math.abs(f - 0.5), 1 - f) < 0.1 ? (bwHook().apart ?? BLACK.apart) * PH.T : 0; }
function layRun(c, fn, ask, a, b, s, atStart, atEnd, byId) { const rootOf = q => ({ x: q.walk.x || 0, z: q.walk.z, yaw: q.walk.yaw ?? Math.PI }), R0 = rootOf(ask(a)), feetOf = q => (q && q.place && !q.own ? { spread: (q.place.feet && q.place.feet.footSpread) ?? 0.09, footZ: (q.place.feet && q.place.feet.footZ) ?? -0.02, toe: (q.place.feet && q.place.feet.toeOut) ?? 8 } : { spread: 0.095, footZ: 0.01, toe: 8 });
  const before = atStart ? null : ask(a - 1e-3), after = atEnd ? null : ask(b + 1e-3), sc = blackScript(R0, { who: whoOf(c.id) === 'guard' ? 'guard' : 'proctor', scale: s, feet: feetOf(before) });
  // v11 r3 walk2 (round 2): (a walk that follows a walk on the scene's own plan begins from the feet that plan left: exactly, whatever its stance)
  { const pp = before && before.walk && before.walk.plan; if (pp) for (const f of ['L', 'R']) { const q = pp.foot(f, before.walk.g), a0 = sc.raw.feet[f][0]; a0.p = q.p.slice(); a0.yaw = q.yaw; } }
  let lastR = R0, lastP = 0; const apart = apartOf(c, ask, a, b, byId), rootAt = tau => { const q = ask(clamp(tau, a, b)); if (q.walk) lastR = rootOf(q); return lastR; }, phaseAt = tau => { const q = ask(clamp(tau, a, b)); if (q.walk && Number.isFinite(q.walk.phase)) lastP = q.walk.phase; return lastP + apart; };
  // (whether it stands or is already going at either end is read off the trajectory itself: a scene may hand a unit over in mid stride)
  const info = sc.follow(a, b, rootAt, { end: feetOf(after), phaseAt: bwHook().ownBeat ? undefined : phaseAt }), B = sc.build();
  // (the poses the scene stands it in before and after: the walk begins from the one and ends in the other)
  B.plan.seam = { a, b, A: seamOf(before), B: seamOf(after) };
  return { a, b, W: B.plan, B, info, apart }; }
