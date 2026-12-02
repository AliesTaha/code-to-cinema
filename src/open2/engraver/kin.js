// engraver/kin.js (v11 r3 open2, system `engraver`). THE KINEMATICS of the machine that writes the Register, as pure functions of the frame: nothing here
// imports three, so tools load it in node (lab/v11/open2/engraver/tools/*). Everything is in PLATE COORDINATES (map.js: s along the text, v up, w out of the
// wall, metres from the foot of the G of GLM 5.4) unless a name says otherwise.
//
//   bend(arc, v, off)        a place given along the drum (arc metres from the hero azimuth, off metres outside the steel) -> plate coordinates
//   headAt(f)                arm 1's cutting head: { K (where its arc meets the steel), M (the nozzle's mouth), axis (the way the torch points), on, lift, tipHeat }
//   drillAt(f)               arm 2's spindle: { tip, axis, feed, spin, on, through }
//   armAt(which, f)          { S, E, W }: shoulder, elbow, wrist of an arm
//   SPARKS                   every spark of the ten seconds, each a ballistic body: { o, v, t0, life, r, h0 } (a bounce or a burst ends one body and begins others)
//   sparksAt(f)              the sparks alive at frame f: [{ p, vel, age, k, r }]   (the contract's export: `air`'s puffs, `fly`'s flinch)
//   flareAt(f)               THE LIGHT OF THE FLY'S GIANT SHADOW (the arc's last two globules and the flare the second bursts into): { p, cd, color, on, stage }
//   flyAt1(f)                the fly's middle as the `fly` builder's own module has it (a table of its path, 15 .. 18.5: fly/act.js placeAt, 30 Nov 07:42)
//   arcLightAt(f)            where the cutting arc's light really stands (the middle of the arc column), for `air`'s table
import { PLATE, REGISTER, o2ToPlate } from '../map.js';
import { regAt, seenAt0 } from '../flight.js';

export const R = REGISTER.R, G = 9.81, FPS = 24;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** a seeded generator (mulberry32): the sparks are the same sparks in every session, on every card */
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const noise1 = (x, seed = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i * 7919 + seed * 104729), hash((i + 1) * 7919 + seed * 104729), u); };

/** A place on the drum (arc metres from the hero azimuth along its skin, v up from the hero line, off metres outside the steel) in plate coordinates: the
 *  plate frame is FLAT (the tangent plane at H), the rail and the carriage follow the drum. */
export const bend = (arc, v, off = 0) => { const a = arc / R; return [(R + off) * Math.sin(a), v, (R + off) * Math.cos(a) - R]; };
/** the drum's own axes at `arc`: t (the way the text runs), n (out of the steel), in plate coordinates */
export const frameAt = arc => { const a = arc / R, c = Math.cos(a), s = Math.sin(a); return { t: [c, 0, -s], n: [s, 0, c] }; };

// ---- ARM 1: THE CUTTING HEAD ---------------------------------------------------------------------------------------------------------------------------------
// The torch does not stand square on the steel: it GOUGES. It leans 40 degrees, its tip towards the lens of frame 0 and a little up, its body away to the right and
// down to the arm that carries it: so the melt is blown back along the trench it has just cut (towards the fly: that is why sparks land by it), the lines over the
// hero line stay clear (nothing of the head stands over v = 0.02), and when it waits at the empty verdict cell (from 21) its tip points INTO the cell from the right:
// the cell is seen whole, with a machine's nib poised at it.
export const AXIS = nrm([-0.60, 0.22, -0.77]);                    // the way the torch points (into the steel)
export const BAR_V = 2 * PLATE.cap / 6;                            // the bar of the 4 (the font's grid: 6 high): the stroke it is finishing from 0 to 13
export const TORCH = { len: 0.116, wrist: [0.0, -0.050, -0.118] };   // the torch from its mouth to its rear cap (m); the wrist's pivot in the head's own frame (x right, y up-ish, z = AXIS)
/** the head's own frame: x, y, z (z = AXIS; y the nearest to "up" that is square to it) */
export const HEAD_BASIS = (() => { const z = AXIS, up = [0, 1, 0], y = nrm(sub(up, mul(z, dot(up, z)))), x = cross(y, z); return { x, y, z }; })();
export const headLocal = (M, q) => add(M, add(mul(HEAD_BASIS.x, q[0]), add(mul(HEAD_BASIS.y, q[1]), mul(HEAD_BASIS.z, q[2]))));
export function headAt(f) {
  const s = PLATE.headAt(f), u = smooth((f - 13) / 8), v = lerp(BAR_V, PLATE.cellV, u);
  let lift = f > 13 && f < 21 ? 0.012 * Math.sin(Math.PI * (f - 13) / 8) : 0;
  if (f >= 21) lift += 0.0011 * Math.exp(-(f - 21) / 1.3) * Math.sin(2 * Math.PI * (f - 21) / 2.4);      // it arrives and settles: a machine's ring-down, not a slide into a stop
  // while it cuts the torch trembles a hair (a 37 Hz chatter of 0.04 mm): it is a tool in steel
  const ch = f < 13.2 ? 0.00004 * Math.sin(2 * Math.PI * 37 * f / FPS) : 0;
  const K = [s, v + ch, 0], d0 = PLATE.arcStandoff / -AXIS[2], M = add(add(K, mul(AXIS, -d0)), [0, 0, lift]);
  const on = PLATE.arcOn(f);
  // the nozzle's own glow: white-orange while it cuts, dimming to nothing in two and a half seconds after the arc goes out (it never reddens: lights.js heat's law)
  const tipHeat = f <= 13 ? 1 : Math.max(0, 1 - (f - 13) / 60) ** 1.6;      // (0.8 at 21, 0.6 at 30, 0.13 at 56: while GLM 5.4 is read the nib is still hot: it is the light the empty cell is seen by)
  return { K, M, axis: AXIS, on, lift, tipHeat, s, v };
}
/** where the arc's light stands: the middle of the arc column between the nozzle's mouth and the steel (for `air`'s table: lights.js has it 3.7 mm higher, at the
 *  line's mid-height; the bar of the 4 is at v = 7.3 mm) */
export const arcLightAt = f => { const h = headAt(f); return { p: [h.K[0] + 0.003, h.K[1] - 0.001, PLATE.arcStandoff * 0.55 + h.lift], on: h.on }; };

// ---- ARM 2: THE SPINDLE that makes the verdict cells (a dimple, or a hole through to the lit core) -------------------------------------------------------------------
const DR = REGISTER.engraver.drill;
export const DRILL = { arc: DR.at[0], v: DR.at[1], from: DR.from, open: DR.open, to: DR.to, skin: 0.0046,      // (the steel there, on the blockout's prism of flat plates, is 4.6 mm outside the drum's circle)
  P: bend(DR.at[0], DR.at[1], 0.0046), F: frameAt(DR.at[0]) };
export function drillAt(f) {
  // it comes up to its cell (31 to 41), stands off 30 mm with its cutter spinning up, feeds in (43.4 to 44), cuts (44 to 47: 4.5 mm of plate), breaks through at 47,
  // dwells, and draws back (48 to 51) so that the new star stands clear
  const rise = smooth((f - 30) / 11), feedIn = smooth((f - 43.2) / 0.8), cut = clamp((f - 44) / 3), back = smooth((f - 48.2) / 3.2), away = smooth((f - 52) / 9);
  const standoff = lerp(0.030, 0.0, feedIn) - 0.0055 * cut * (1 - back) + 0.085 * back + 0.05 * away;
  const park = [0.06 * (1 - rise) - 0.10 * away, -0.34 * (1 - rise) - 0.22 * away, 0.05 * (1 - rise)];      // (arc, v, off) from the cell: where the spindle is before it comes up, and after
  const tip = bend(DRILL.arc + park[0], DRILL.v + park[1], DRILL.skin + standoff + park[2]), fr = frameAt(DRILL.arc);
  const on = f >= DRILL.from && f <= DRILL.to ? 1 : 0, through = f >= DRILL.open ? 1 : 0;
  return { tip, axis: mul(fr.n, -1), t: fr.t, feed: standoff, spin: 2 * Math.PI * 310 * f / FPS, on, through, shake: on ? 0.0004 * Math.sin(2 * Math.PI * 41 * f / FPS) : 0 };
}

// ---- the arms: a shoulder on the carriage, an elbow, a wrist: two links, the elbow out to the right and inside w = 0.30 -------------------------------------------
const E_ = REGISTER.engraver;
export const ARM = [
  { S: bend(E_.shoulder1[0], E_.shoulder1[1], E_.shoulder1[2]), L1: 0.60, L2: 0.56, pole: [1, -0.25, -0.12] },
  { S: bend(E_.shoulder2[0], E_.shoulder2[1], E_.shoulder2[2]), L1: 0.82, L2: 0.78, pole: [-1, -0.2, -0.05] } ];
export const DRILL_WRIST = 0.20;                                      // the spindle's pivot stands this far behind its cutter's tip, on its axis
export function armAt(which, f) {
  const A = ARM[which]; let W;
  if (which === 0) W = headLocal(headAt(f).M, TORCH.wrist); else { const d = drillAt(f); W = add(add(d.tip, mul(d.axis, -DRILL_WRIST)), [0, -0.055 + d.shake, 0]); }
  const d = sub(W, A.S), dist = Math.min(len(d), A.L1 + A.L2 - 0.004), dh = nrm(d), a = (A.L1 * A.L1 - A.L2 * A.L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, A.L1 * A.L1 - a * a));
  const b = nrm(sub(A.pole, mul(dh, dot(A.pole, dh)))), E = add(add(A.S, mul(dh, a)), mul(b, h));
  return { S: A.S, E, W, bendDir: b };
}

// ---- THE LENS AND THE FLY in plate coordinates (for the sparks' hard edges) ------------------------------------------------------------------------------------------
export const lensAt = f => o2ToPlate(regAt(f).pos);
export const flyAt0 = f => o2ToPlate(seenAt0(f));
// THE FLY AS THE `fly` BUILDER HAS IT (lab/v11/fix/open2_fly/tree/src/open2/fly/act.js placeAt, 30 Nov 07:42; fly/DECISIONS.md 1): it is NOT on seenAt0 after 15.3
// (67 mm from it at 16, 89 mm at 16.5): it springs 6 mm off the steel (15 .. 15.5), HANGS before the lens 14 to 16 mm off the steel while frame 16 is exposed
// (16 .. 16.5), and darts up over the lens (16.5 .. 18.5; its group is put out at 18.5). Its middle every eighth of a frame from 15 to 18.5, plate metres.
// kin.js imports nothing of another system, so the path is a TABLE here: it is what the sparks keep clear of and what THE FLARE is solved against (FLARE, below).
// The shadow itself is drawn from the live rig.fly.seenAt (engraver.js). tools/realfly.mjs prints how far this table is from the fly's own module: if the fly's
// path is changed, run tools/solveflare.mjs, paste its three numbers into FLARE and this table from realfly.mjs.
const FLY1 = [[0.0038, 0.0110, 0.0040], [0.0041, 0.0112, 0.0044], [0.0050, 0.0118, 0.0054], [0.0062, 0.0125, 0.0067], [0.0076, 0.0131, 0.0080], [0.0096, 0.0134, 0.0096], [0.0124, 0.0137, 0.0116], [0.0156, 0.0140, 0.0137],
  [0.0185, 0.0143, 0.0157], [0.0169, 0.0142, 0.0150], [0.0150, 0.0142, 0.0145], [0.0129, 0.0142, 0.0143], [0.0108, 0.0142, 0.0144], [0.0098, 0.0164, 0.0155], [0.0074, 0.0235, 0.0172], [0.0025, 0.0365, 0.0192],
  [-0.0025, 0.0480, 0.0220], [-0.0065, 0.0554, 0.0270], [-0.0104, 0.0616, 0.0348], [-0.0141, 0.0674, 0.0444], [-0.0178, 0.0736, 0.0548], [-0.0216, 0.0805, 0.0669], [-0.0255, 0.0876, 0.0815], [-0.0291, 0.0945, 0.0977],
  [-0.0319, 0.1009, 0.1144], [-0.0340, 0.1065, 0.1318], [-0.0359, 0.1118, 0.1504], [-0.0375, 0.1169, 0.1700], [-0.0390, 0.1217, 0.1902]];
export const flyAt1 = f => { if (f <= 15) return FLY1[0].slice(); const N = FLY1.length - 1;
  if (f >= 18.5) { const a = FLY1[N], b = FLY1[N - 2], k = (f - 18.5) / 0.25; return [a[0] + (a[0] - b[0]) * k, a[1] + (a[1] - b[1]) * k, a[2] + (a[2] - b[2]) * k]; }      // (gone at 18.5: straight on at its speed of 18.25 .. 18.5, as engraver.js has the shadow's fly)
  const x = (f - 15) * 8, i = Math.min(N - 1, Math.floor(x)), u = x - i, a = FLY1[i], b = FLY1[i + 1]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
/** where the fly hangs while frame 16 is exposed: the `fly` builder asks that no spark goes through a ball of 20 mm round it from 15.5 to 16.6 */
export const HANG = { at: [0.0145, 0.014, 0.015], r: 0.020, from: 15.5, to: 16.6 };

// ---- THE SPARKS ------------------------------------------------------------------------------------------------------------------------------------------------------
// Every spark is a ballistic body: p(a) = o + v a - (0, G a a / 2, 0) for its age a in [0, life], hot at birth and dimming to nothing (heat h0 (1 - a / life)^1.6;
// its colour is lights.js's arc, going to orange and never to red). What happens to one (it strikes the wet steel and skips off it; it bursts into forks, as
// carbon steel does; it pops on the water film) ends that body and begins others: so every body's path is one smooth arc, and the picture of a frame is the
// integral of those arcs over the open shutter.
export const HEAT_P = 2.2;      // (it is white-hot for the first fifth of its life, orange for the rest)
const bal = (o, v, a) => [o[0] + v[0] * a, o[1] + v[1] * a - 0.5 * G * a * a, o[2] + v[2] * a];
const FLY = PLATE.fly;
/** the hard edges, tested along a body's whole path: no spark within 20 mm of the lens before 15.5 (the bible: 15 mm before 15); none in the cone between the lens
 *  and the fly; none within 13 mm of the fly while it stands (but THE spark of 14); none through the torch */
function allowed(sp, { nearFly = 0.0135, lens = 0.020 } = {}) {
  const n = Math.max(6, Math.ceil(sp.life / 0.0015));
  for (let i = 0; i <= n; i++) { const a = sp.life * i / n, f = (sp.t0 + a) * FPS, p = bal(sp.o, sp.v, a);
    if (f > 62) break;
    if (f < 19) { const L = lensAt(Math.max(f, 0)); if (len(sub(p, L)) < (f < 15.5 ? lens : 0.03)) return false;
      const F = f <= 15 ? FLY : flyAt0(f); if (len(sub(p, F)) < nearFly) return false;
      if (f < 15.2) { const d = sub(F, L), u = clamp(dot(sub(p, L), d) / dot(d, d)), q = add(L, mul(d, u)); if (len(sub(p, q)) < 0.0035 + 0.0085 * u) return false; } }
    if (f < 34) { const h = headAt(Math.max(f, 0)), q = sub(p, h.M), t = -dot(q, AXIS); if (t > 0.004 && t < TORCH.len + 0.01 && len(add(q, mul(AXIS, t))) < 0.0105) return false; } }
  return true;
}
function buildSparks() {
  const out = [], rnd = rng(27005413), gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += rnd(); return (s - 2) * 1.732; };
  const push = (o, v, t0, life, r, h0, kind = 0) => { const sp = { o, v, t0, life, hl: life, r, h0, kind }; out.push(sp); return sp; };
  /** children of a body that ends at age a: a burst of forks (carbon steel), each short and bright */
  const burst = (sp, a, n, spread, lifeK = 1) => { const p = bal(sp.o, sp.v, a), v = [sp.v[0], sp.v[1] - G * a, sp.v[2]], h = sp.h0 * (1 - a / sp.hl) ** HEAT_P; sp.life = a;
    for (let i = 0; i < n; i++) { const d = nrm([gauss(), gauss(), gauss()]), sp2 = len(v) * 0.55, k = spread * (0.5 + rnd());
      const c = { o: p, v: [v[0] * 0.55 + d[0] * k * sp2, v[1] * 0.55 + d[1] * k * sp2, v[2] * 0.55 + d[2] * k * sp2], t0: sp.t0 + a, life: (0.014 + 0.045 * rnd()) * lifeK, r: sp.r * (0.5 + 0.3 * rnd()), h0: Math.min(1.25, h * 1.5 + 0.25), kind: 2 };
      if (c.v[2] < 0 && p[2] < 0.004) c.v[2] = -c.v[2]; if (allowed(c)) out.push(c); } };
  /** a body strikes the steel (the plane w = 0 of the hero plate) at age a: it ends; what skips off begins */
  const strike = (sp, a, kick = 0) => { const p = bal(sp.o, sp.v, a), v = [sp.v[0], sp.v[1] - G * a, sp.v[2]], h = sp.h0 * (1 - a / sp.hl) ** HEAT_P, left = sp.hl - a; sp.life = a; p[2] = Math.max(p[2], 0.00025);
    if (left < 0.012) return;
    const c = { o: p, v: [v[0] * (0.62 + 0.2 * rnd()) + 0.12 * gauss(), v[1] * 0.7 + 0.18 * gauss(), Math.abs(v[2]) * (0.35 + 0.4 * rnd()) + 0.10 + kick + 0.35 * rnd()], t0: sp.t0 + a, life: left * (0.7 + 0.5 * rnd()), r: sp.r * 0.9, h0: h * 0.9, kind: 1 };
    if (allowed(c)) { out.push(c); if (rnd() < 0.30) burst(c, c.life * (0.35 + 0.4 * rnd()), 2 + Math.floor(rnd() * 3), 0.9); }
    // what it leaves on the steel: an ember that sits and goes out in a tenth of a second or two (the water takes it)
    if (rnd() < 0.7) out.push({ o: [p[0] + 0.0004 * gauss(), p[1] + 0.0004 * gauss(), 0.00012], v: [0, 0, 0], t0: sp.t0 + a, life: 0.06 + 0.18 * rnd(), r: sp.r * (0.9 + 0.5 * rnd()), h0: h * 0.55, kind: 7 });
    // the strike itself: a flash that stands still for a hundredth of a second, and a fleck or two along the steel
    out.push({ o: [p[0], p[1], 0.0004], v: [0, 0, 0.004], t0: sp.t0 + a - 0.001, life: 0.007, r: sp.r * 2.2, h0: Math.min(1.2, h * 1.3), kind: 3 });
    for (let i = 0, n = Math.floor(rnd() * 2.6); i < n; i++) { const an = 6.2832 * rnd(), q = 0.25 + 0.6 * rnd(), fl = { o: p, v: [v[0] * 0.3 + q * Math.cos(an), v[1] * 0.3 + q * Math.sin(an), 0.05 + 0.3 * rnd()], t0: sp.t0 + a, life: 0.02 + 0.04 * rnd(), r: sp.r * 0.5, h0: h * 0.8, kind: 2 }; if (allowed(fl)) out.push(fl); } };

  // 1. THE FOUNTAIN of the cutting arc: it runs before frame 0 (the fountain of frame 0 was born in the half second before it) and to 14.5; it sputters, and it
  //    blows out as the cut ends (12.3 to 14.2: more, larger, slower). FOUR KINDS OF BODY: dust (gone in a blink, by the arc), needles (fast, fine: long faint
  //    lines), sparks, and globules (slow, heavy, bright: they burst into forks). THREE WAYS OUT: the jet's own way (back along the trench and out), anywhere out of
  //    the steel, and along the steel (these strike it a few centimetres on and skip off).
  const C0 = nrm([-0.76, 0.26, 0.60]), T0 = -0.46, T1 = 14.5 / FPS, RATE = 1150, N = Math.round(RATE * (T1 - T0));
  const cx = nrm(cross(C0, [0, 1, 0])), cy = cross(cx, C0);
  const cone = (axis, ax, ay, sig) => { const th = Math.abs(gauss()) * sig + 0.02, ph = 6.2832 * rnd(), st = Math.sin(th); return add(mul(axis, Math.cos(th)), add(mul(ax, st * Math.cos(ph)), mul(ay, st * Math.sin(ph)))); };
  for (let i = 0; i < N; i++) { const tb = T0 + (T1 - T0) * (i + rnd()) / N, fb = tb * FPS, blow = clamp(1 - Math.abs(fb - 13.3) / 1.1), level = PLATE.arcOn(fb) * (0.55 + 0.9 * noise1(tb * 23, 3)) + 1.3 * blow;
    if (rnd() > level * 0.72) continue;
    const h = headAt(Math.max(fb, 0)), cls = rnd(), what = cls < 0.30 ? 0 : cls < 0.50 ? 1 : cls < 0.91 - 0.2 * blow ? 2 : 3;      // dust, needle, spark, globule
    for (let tries = 0; tries < 7; tries++) {
      const way = what === 1 ? rnd() * 0.78 : rnd(), speed = what === 0 ? 0.4 + 2.2 * rnd() : what === 1 ? 3.5 + 5.0 * rnd() : what === 2 ? clamp(Math.exp(0.55 + 0.5 * gauss()), 0.5, 4.5) : 0.5 + 1.1 * rnd();
      const r = what === 0 ? 0.00003 + 0.00003 * rnd() : what === 1 ? 0.00004 + 0.00004 * rnd() : what === 2 ? 0.00007 + 0.00010 * rnd() : 0.00022 + 0.00022 * rnd();
      const life = (what === 0 ? 0.008 + 0.03 * rnd() : what === 1 ? 0.03 + 0.07 * rnd() : what === 2 ? 0.06 + 0.22 * rnd() * rnd() : 0.22 + 0.20 * rnd()) * (1 + 0.5 * blow), h0 = what === 3 ? 1.0 + 0.25 * rnd() : 0.72 + 0.42 * rnd();
      let o, v;
      if (way < 0.58) { const d = cone(C0, cx, cy, 0.42); if (d[2] < 0.04) d[2] = 0.04 + 0.1 * rnd(); v = mul(nrm(d), speed); o = [h.K[0] - 0.0012 + 0.0008 * gauss(), h.K[1] + 0.0006 * gauss(), 0.0006 + 0.0012 * rnd()]; }
      else if (way < 0.78) { const u = rnd(), ph = 6.2832 * rnd(), rr = Math.sqrt(u), d = nrm([rr * Math.cos(ph) - 0.35, rr * Math.sin(ph), Math.sqrt(1 - u) + 0.08]); v = mul(d, speed); o = [h.K[0] - 0.001 + 0.0008 * gauss(), h.K[1] + 0.0006 * gauss(), 0.0006 + 0.0012 * rnd()]; }
      else { const ph = 0.55 * gauss(), w0 = 0.0015 + 0.0042 * rnd(), vw = -(0.05 + 0.55 * rnd()), sp2 = clamp(speed * 0.8, 0.5, 4); v = [-sp2 * Math.cos(ph), sp2 * Math.sin(ph) + 0.25, vw]; o = [h.K[0] - 0.002, h.K[1] + 0.001 * gauss(), w0]; }
      // a body that goes along the steel strikes it where its path meets w = 0 (inside the hero plate)
      let hit = -1; if (v[2] < 0) { const a = (o[2] - 0.0003) / -v[2]; if (a < life) { const p = bal(o, v, a); if (Math.abs(p[0]) < 0.58 && p[1] > -0.19 && p[1] < 1.19) hit = a; } }
      const probe = { o, v, t0: tb, life: hit > 0 ? hit : life, hl: life, r, h0, kind: 0 };
      if (!allowed(probe)) continue;
      out.push(probe); if (hit > 0) strike(probe, hit); else if (what === 3 && rnd() < 0.65) burst(probe, life * (0.40 + 0.45 * rnd()), 3 + Math.floor(rnd() * 4), 0.8); else if (what === 2 && rnd() < 0.10) burst(probe, life * (0.5 + 0.4 * rnd()), 2 + Math.floor(rnd() * 2), 0.7);
      break; } }

  // 1b. THE ONES THAT CROSS THE FOCUS PLANE (the bible: "three or four cross the focus plane at frames 0 to 13"). A streak is SHARP only while its body is in the
  //     6 mm of depth the macro holds; a body that leaves the arc comes AT the lens and is through that depth in a tenth of the exposure. The sharp streaks are the
  //     ones that travel IN the plane: bodies that have struck the steel beside the fly's own depth (13.5 mm and more from the fly: over its head, or under it) and
  //     skip off it across the frame, to the right and falling; some burst into forks there. Each is solved: it leaves the arc so as to strike its place on its instant.
  { const upv = [0, 1, 0], T = REGISTER.t, Nn = REGISTER.n;
    const planeAt = f => { const c = regAt(Math.max(f, 0)), L = lensAt(Math.max(f, 0)), d = nrm([c.dir[0] * T[0] + c.dir[2] * T[2], c.dir[1], c.dir[0] * Nn[0] + c.dir[2] * Nn[2]]), rgt = nrm(cross(d, upv)); return { L, d, rgt, k: dot(d, L) + c.focus }; };
    const crosser = (tk, top, o) => { const fk = tk * FPS, P = planeAt(fk + 0.4); for (let tries = 0; tries < 8; tries++) {
        const vB = o && tries === 0 ? o.vB : top ? FLY[1] + 0.0140 + 0.0035 * rnd() : FLY[1] - 0.0140 - 0.0014 * rnd(), sB = (P.k - 0) / P.d[0] + (o && tries === 0 ? 0 : 0.0016 * gauss()), B = [sB, vB, 0.0003];
        const ur = o && tries === 0 ? o.ur : 0.40 + 0.60 * rnd(), uv = o && tries === 0 ? o.uv : top ? -0.04 + 0.30 * rnd() : 0.04 - 0.28 * rnd(), ud = 0.03 * gauss();      // (it leaves AWAY from the fly: the ones over its head go level or up and arc down later, the ones under it go level or down)
        const cv = add(add(mul(P.rgt, ur), mul(upv, uv)), mul(P.d, ud)); if (cv[2] < 0.05) continue;
        const child = { o: B, v: cv, t0: tk, life: o && tries === 0 ? o.life : 0.030 + 0.045 * rnd(), r: 0.00014 + 0.00010 * rnd(), h0: 1.05 + 0.2 * rnd(), kind: 1 }; child.hl = child.life * 2.2;
        const sp = 1.3 + 1.4 * rnd(), hK = headAt(Math.max(fk - 2, 0)), po = [hK.K[0] - 0.002, hK.K[1], 0.0040 + 0.003 * rnd()], tau = len(sub(B, po)) / sp, pv = [(B[0] - po[0]) / tau, (B[1] - po[1] + 0.5 * G * tau * tau) / tau, (B[2] - po[2]) / tau];
        const parent = { o: po, v: pv, t0: tk - tau, life: tau, hl: tau * 1.8, r: child.r * 0.9, h0: 0.75, kind: 0 };
        if (PLATE.arcOn(parent.t0 * FPS) < 0.5 || !allowed(parent) || !allowed(child)) continue;
        child.cross = 1; out.push(parent, child, { o: [B[0], B[1], 0.0004], v: [0, 0, 0.004], t0: tk - 0.001, life: 0.007, hl: 0.007, r: child.r * 2.4, h0: 1.2, kind: 3 });
        if (rnd() < (o ? o.fork : 0.75)) { const a = child.life * (o ? 0.999 : 0.6 + 0.39 * rnd()), p = bal(child.o, child.v, a), vv = [child.v[0], child.v[1] - G * a, child.v[2]]; child.life = a;
          for (let j = 0, nf = 3 + Math.floor(rnd() * 3); j < nf; j++) { const an = 6.2832 * (j + rnd()) / nf, q = 0.22 + 0.5 * rnd(), fv = add(mul(vv, 0.45), add(mul(P.rgt, q * Math.cos(an)), mul(upv, q * Math.sin(an)))), c2 = { o: p, v: fv, t0: tk + a, life: 0.007 + 0.014 * rnd(), r: child.r * 0.7, h0: 1.25, kind: 2 }; c2.hl = c2.life * 1.2; if (allowed(c2)) out.push(c2); } }
        return true; } return false; };
    // frame 0's own (the poster): one off the steel over the fly's head just before the shutter opens, one from under it as it opens; then one every half frame or so
    crosser(-0.004, true, { vB: FLY[1] + 0.0150, ur: 0.66, uv: 0.12, life: 0.030, fork: 1 }); crosser(0.0015, false, { vB: FLY[1] - 0.0146, ur: 0.58, uv: -0.06, life: 0.060, fork: 0 });
    for (let k = 1; k < 29; k++) crosser(k * 0.0200 + 0.010 * (rnd() - 0.5), k % 2 === 0);
    // and for frame 0: a globule that falls through the plane in the right third and bursts there; a needle that crosses it on a slant
    { const P = planeAt(0), Q = add(add(P.L, mul(P.d, regAt(0).focus)), add(mul(P.rgt, 0.0185), mul(upv, 0.0085))), gv = add(add(mul(P.rgt, 0.10), mul(upv, -0.50)), mul(P.d, 0.02)), tq = 0.008;
      const gl = { o: Q, v: gv, t0: tq - 0.030, life: 0.046, r: 0.00030, h0: 1.2, kind: 0 }; gl.o = [Q[0] - gv[0] * 0.030, Q[1] - gv[1] * 0.030 + 0.5 * G * 0.030 * 0.030 - G * 0.030 * 0.030, Q[2] - gv[2] * 0.030]; gl.v = [gv[0], gv[1] + G * 0.030, gv[2]]; gl.hl = 0.09;
      out.push(gl); for (let j = 0; j < 4; j++) { const an = 0.6 + 1.5 * j + 0.4 * rnd(), q = 0.30 + 0.35 * rnd(), p = bal(gl.o, gl.v, gl.life), vv = [gl.v[0], gl.v[1] - G * gl.life, gl.v[2]], c2 = { o: p, v: add(mul(vv, 0.45), add(mul(P.rgt, q * Math.cos(an)), mul(upv, q * Math.sin(an)))), t0: gl.t0 + gl.life, life: 0.010 + 0.016 * rnd(), r: 0.00017, h0: 1.25, kind: 2 }; c2.hl = c2.life * 1.2; out.push(c2); }
      const Q2 = add(add(P.L, mul(P.d, regAt(0).focus)), add(mul(P.rgt, 0.0100), mul(upv, -0.0080))), nv = [-2.3, -0.35, 1.25], nd = { o: [Q2[0] - nv[0] * 0.02, Q2[1] - nv[1] * 0.02, Q2[2] - nv[2] * 0.02], v: nv, t0: 0.009 - 0.02, life: 0.06, r: 0.00007, h0: 1.1, kind: 0 }; nd.hl = 0.06; if (allowed(nd)) out.push(nd); } }

  // 2. THE SPARK OF FRAME 14 (map.js PLATE.sparkAt): it leaves the arc at 11, lobs over the letters and lands 1 cm from the fly ON frame 14
  { const tb = 11 / FPS, tl = PLATE.sparkAt.frame / FPS, tau = tl - tb, h = headAt(11), o = [h.K[0] - 0.002, h.K[1], 0.0062], B = PLATE.sparkAt.at;
    const v = [(B[0] - o[0]) / tau, (B[1] - o[1] + 0.5 * G * tau * tau) / tau, (0.0004 - o[2]) / tau]; push(o, v, tb, tau, 0.00034, 1.25, 4);
    // it POPS on the film of water: a flash, a ring of flecks along the steel, and its heart is flung out past the fly and the lens (THE FLARE, below)
    out.push({ o: [B[0], B[1], 0.0005], v: [0, 0, 0.01], t0: tl - 0.001, life: 0.012, r: 0.0011, h0: 1.3, kind: 3 });
    for (let i = 0; i < 9; i++) { const an = 6.2832 * (i + rnd()) / 9, q = 0.5 + 0.9 * rnd(), c = { o: [B[0], B[1], 0.0005], v: [q * Math.cos(an), q * Math.sin(an) + 0.2, 0.06 + 0.5 * rnd()], t0: tl, life: 0.03 + 0.06 * rnd(), r: 0.00008 + 0.00006 * rnd(), h0: 1.1, kind: 2 };
      if (allowed(c, { nearFly: 0.0098 })) out.push(c); }      // (the pop is 10.7 mm from the fly's middle: the flecks that would run under the fly are not thrown)
    out.push({ o: [B[0], B[1], 0.0006], v: [0.42, 0.55, 0.70], t0: tl, life: 0.07, hl: 0.09, r: 0.00022, h0: 1.1, kind: 1 }); }

  // 2b. THE TWO GLOBULES AND THE FLARE (the lights of the fly's shadows: FLARE, below), drawn as sparks like the rest. The first globule, and the small forks it
  //     goes out in at 16.56 (the same draws from the main stream of random numbers as before, so that the drill's sparks are what they were)
  { out.push({ o: FLARE.gO, v: FLARE.gV, t0: FLARE.tG, life: FLARE.tB - FLARE.tG, hl: 0.5, r: 0.00042, h0: 1.25, kind: 5 });
    for (let i = 0; i < 7; i++) { const d = nrm([gauss(), gauss(), gauss() + 0.6]), q = 0.6 + 1.6 * rnd(), c = { o: FLARE.pB, v: [d[0] * q * 0.6 + FLARE.gV[0] * 0.5, d[1] * q * 0.6, d[2] * q * 0.6], t0: FLARE.tB, life: (0.04 + 0.08 * rnd()) * 0.45, r: 0.00014 + 0.0001 * rnd(), h0: 1.1, kind: 2 }; c.hl = c.life; if (allowed(c)) out.push(c); } }
  //     the second globule skims up the wet steel over the names, lands, and bursts on it: its flash, the small forks, and THE FLARE (its own random numbers)
  { const r2 = rng(16586), g2 = () => { let q = 0; for (let i = 0; i < 4; i++) q += r2(); return (q - 2) * 1.732; };
    out.push({ o: FLARE.g2O, v: FLARE.g2V, t0: FLARE.t2G, life: FLARE.tS - FLARE.t2G, hl: 0.5, r: 0.00036, h0: 1.2, kind: 5 }, { o: FLARE.P0, v: FLARE.fV2, t0: FLARE.tS, life: FLARE.life, hl: FLARE.life * 1.6, r: 0.00034, h0: 1.3, kind: 5 });
    out.push({ o: [FLARE.P0[0], FLARE.P0[1], 0.0005], v: [0, 0, 0.01], t0: FLARE.tS - 0.001, life: 0.010, r: 0.0010, h0: 1.3, kind: 3 });
    for (let i = 0; i < 6; i++) { const d = nrm([g2(), g2(), Math.abs(g2()) + 0.5]), q = 0.7 + 1.5 * r2(), c = { o: FLARE.P0, v: [d[0] * q - 0.3, d[1] * q + 0.4, d[2] * q + 0.3], t0: FLARE.tS, life: 0.02 + 0.03 * r2(), r: 0.00013 + 0.0001 * r2(), h0: 1.2, kind: 2 }; c.hl = c.life; out.push(c); } }

  // 3. THE DRILL'S BURST (44 to 48): arm 2's cutter is a spindle: its sparks leave as a grinder's do, one stream off the cutter's rim (down and to the right, along
  //    the steel and out), and a ring of them as it breaks through at 47
  { const D = DRILL, t0 = D.from / FPS, t1 = D.to / FPS, n = 620, dir = nrm(add(add(mul(D.F.t, 0.72), [0, -0.50, 0]), mul(D.F.n, 0.42))), ax = nrm(cross(dir, [0, 1, 0])), ay = cross(ax, dir);
    for (let i = 0; i < n; i++) { const tb = t0 + (t1 - t0) * (i + rnd()) / n, fb = tb * FPS, ring = fb > 46.9 && fb < 47.7 && rnd() < 0.55; if (!ring && rnd() > 0.5 + 0.5 * clamp((fb - 44) / 1.2)) continue;
      let v; const speed = (ring ? 2.2 : 3.4) + 4.6 * rnd() * rnd();
      if (ring) { const an = 6.2832 * rnd(), q = 0.55 + 0.4 * rnd(); v = add(add(mul(D.F.t, speed * q * Math.cos(an)), [0, speed * q * Math.sin(an), 0]), mul(D.F.n, speed * (0.25 + 0.5 * rnd()))); }
      else { const th = Math.abs(gauss()) * 0.16 + 0.02, ph = 6.2832 * rnd(), st = Math.sin(th); v = mul(nrm(add(mul(dir, Math.cos(th)), add(mul(ax, st * Math.cos(ph)), mul(ay, st * Math.sin(ph))))), speed); }
      const life = 0.14 + 0.42 * rnd(), r = 0.0011 + 0.0016 * rnd() * rnd(), sp = { o: add(D.P, mul(D.F.n, 0.004 + 0.004 * rnd())), v, t0: tb, life, r, h0: ring ? 1.25 : 0.85 + 0.35 * rnd(), kind: 6 };
      // it strikes the carriage's hood (its top: v = -0.80, inside 0.5 m of the steel) or the gallery's deck (v = -1.45, beyond 0.55 m): it skips once
      for (const [vy, lo, hi] of [[-0.80, 0.0, 0.52], [-1.45, 0.55, 4.3]]) { const A = 0.5 * G, B2 = -sp.v[1], C2 = vy - sp.o[1], disc = B2 * B2 - 4 * A * C2; if (disc <= 0) continue; const a = (-B2 + Math.sqrt(disc)) / (2 * A); if (a <= 0 || a >= sp.life) continue;
        const p = bal(sp.o, sp.v, a), off = Math.hypot(p[0], p[2] + R) - R; if (off < lo || off > hi) continue; const left = sp.life - a, vv = [sp.v[0], sp.v[1] - G * a, sp.v[2]], hh = sp.h0 * (1 - a / sp.life) ** HEAT_P; sp.hl = sp.life; sp.life = a;
        if (left > 0.03) out.push({ o: [p[0], vy + 0.002, p[2]], v: [vv[0] * 0.55 + 0.3 * gauss(), -vv[1] * (0.25 + 0.2 * rnd()), vv[2] * 0.55 + 0.3 * gauss()], t0: sp.t0 + a, life: left * 0.8, r: sp.r * 0.8, h0: hh * 0.9, kind: 6 }); break; }
      out.push(sp); if (!ring && rnd() < 0.10) burst(sp, sp.life * (0.5 + 0.4 * rnd()), 3, 0.5, 2.2); } }
  for (const sp of out) if (!(sp.hl > 0)) sp.hl = sp.life;
  // THE REAL FLY'S CLEARANCE (flyAt1, HANG): a body that would come within 13.5 mm of the fly's middle on its own path from 15 to 18.5, or into the ball it hangs
  // in from 15.5 to 16.6, goes out before it gets there (it is a spark: it burns out). Nothing is drawn from the random numbers: every other body is what it was.
  for (const sp of out) { if (sp.kind === 5 || (sp.t0 + sp.life) * FPS < 15 || sp.t0 * FPS > 18.5) continue; const n = Math.max(6, Math.ceil(sp.life / 0.0012));
    for (let i = 0; i <= n; i++) { const a = sp.life * i / n, f = (sp.t0 + a) * FPS; if (f < 15 || f > 18.5) continue; const p = bal(sp.o, sp.v, a);
      if (len(sub(p, flyAt1(f))) < 0.0135 || (f >= HANG.from && f <= HANG.to && len(sub(p, HANG.at)) < HANG.r)) { sp.life = Math.max(0.0004, a - 0.0015); break; } } }
  return out;
}
// THE TWO GLOBULES AND THE FLARE: THE LIGHTS OF THE FLY'S SHADOWS (DECISIONS.md, 2). As the cut ends the arc blows out two heavy globules.
//   THE FIRST (13.3) drifts back along the hero line at 0.6 m/s, 1 to 4 cm off the steel, towards the fly and the lens, burning: a candela by 16. It is IN
//   THE PICTURE (right of the middle from 14, at the right edge by 16). When the fly jumps (15) it stands 5 cm to the fly's right: the fly's shadow lies beside
//   it on the star's side, 1.2 to 1.4 times its size. While the fly HANGS before the lens (16 .. 16.5) the globule passes UNDER it and before it, 24 to 36 mm
//   from its middle ("lit orange from below by the last of the arc": B.1.2): its shadow, 1.5 to 1.75 times the fly, stands on the steel over the G of GLM 5.4,
//   up and to the left of the fly's own picture, and moves 7 mm while the frame is exposed. It is spent at 16.56 (the shutter is shut).
//   THE SECOND (13.55) skims up the wet steel 1 to 3 mm off it over GLM 5.3's line, lands over that name's G at 16.56 and BURSTS on the steel, as carbon
//   steel does: its hottest fork is flung up and out at 2.8 m/s: THE FLARE (4 cd). It climbs ahead of the fly on the fly's own way up over the lens:
//   THE GIANT SHADOW of the fly, wings beating, 2.1 to 2.6 times the fly (a third of that frame across), stands over the G of GLM 5.4 while frame 17 is
//   exposed (it moves 15 mm in the first quarter of the exposure and 5 mm in the rest); as the fly comes up to the flare (17.75 to 18.3) its shadow swallows
//   the wall (4 times, 6 times, 17 times, everything) and is gone: from 18.3 the fly is past the flare and the name stands in the flare's light alone,
//   which goes down from 18 and is out at 21.
// THE LEVELS (cdG 1.2, cd 4): as a lamp of `air`'s (three.js's distance rule: within 10 cm a candela is 100 lux) the steel by the hanging fly has half the
// light the cutting arc gave it (240 lux), and the steel of frame 17 as much as the arc gave and no more: `air` took a flash out of frame 15 once already. At
// 2 and 8 cd the shadows read harder and frames 16 and 17 were a white flash between darker ones (seen: work/q9_a.jpg).
// Solved backwards from where the shadows must fall, AGAINST THE `fly` BUILDER'S OWN PATH (flyAt1): tools/solveflare.mjs gives Q16, P0, fV2 and tS;
// tools/realfly.mjs and kincheck.mjs print the tables. (Until 07:45 on 30 Nov all of it was solved against flight.js seenAt0, which the fly leaves at 15.3.)
export const FLARE = (() => { const tG = 13.3 / FPS, tB = 16.56 / FPS, Q16 = [0.0198, 0.0000, 0.0398], h = headAt(13.3), gO = [h.K[0] - 0.002, h.K[1], 0.001], tau = 16.25 / FPS - tG;
  const gV = [(Q16[0] - gO[0]) / tau, (Q16[1] - gO[1] + 0.5 * G * tau * tau) / tau, (Q16[2] - gO[2]) / tau], pB = bal(gO, gV, tB - tG);
  const t2G = 13.55 / FPS, tS = 16.56 / FPS, P0 = [-0.0032, 0.0585, 0.0005], h2 = headAt(13.55), g2O = [h2.K[0] - 0.002, h2.K[1], 0.0030], tau2 = tS - t2G;
  const g2V = [(P0[0] - g2O[0]) / tau2, (P0[1] - g2O[1] + 0.5 * G * tau2 * tau2) / tau2, (P0[2] - g2O[2]) / tau2];
  return { tG, tB, Q16, pB, gO, gV, cdG: 1.2, t2G, tS, P0, g2O, g2V, fV2: [-0.813, 1.501, 2.264], life: (21.0 - 16.56) / FPS, cd: 4.0, color: [1.0, 0.80, 0.55] }; })();
export function flareAt(f) { const t = f / FPS, off = { on: 0, cd: 0, p: FLARE.pB, color: FLARE.color };
  if (t < FLARE.tG || t > FLARE.tS + FLARE.life) return off;
  const fl = 0.9 + 0.2 * noise1(t * 140, 9);
  if (t < FLARE.tB) { const a = t - FLARE.tG, env = smooth(a / 0.03) * (0.07 + 0.93 * smooth((a - 0.05) / 0.08)) * (1 - smooth((t - FLARE.tB + 0.003) / 0.003)) * fl; return { on: env, cd: FLARE.cdG * env, p: bal(FLARE.gO, FLARE.gV, a), color: FLARE.color, stage: 0 }; }      // THE FIRST GLOBULE (it is dim while it is by the steel: 0.1 cd at 14.5, 0.3 at the fly's jump; it catches as it flies: 1.05 cd at 16; it is spent at 16.56)
  const a = t - FLARE.tS, u = a / FLARE.life, env = (1 - Math.exp(-((a / 0.028) ** 2))) * (u < 0.324 ? 1 : (1 - (u - 0.324) / 0.676) ** 1.6) * fl;      // THE FLARE: it catches as it leaves the steel (a light 4 cm off a wall must be small or it burns a hole in the frame), burns, and goes down from 18 (the fly is past it: its work is done) to nothing at 21 (it dims: it does not redden)
  return { on: env, cd: FLARE.cd * env, p: bal(FLARE.P0, FLARE.fV2, a), color: FLARE.color, stage: 1 }; }

export const SPARKS = buildSparks();
/** The sparks alive at frame f (a real number): [{ p [s, v, w], vel, age (s), k (0 .. 1.3: how hot), r (m), kind }]. kind: 0 fountain, 1 skipped off the steel,
 *  2 a fork, 3 a strike's flash, 4 THE spark of 14, 5 the globule and its flare, 6 the drill's, 7 an ember left on the steel. */
export function sparksAt(f) { const t = f / FPS, out = [];
  for (const sp of SPARKS) { const a = t - sp.t0; if (a < 0 || a > sp.life) continue; out.push({ p: bal(sp.o, sp.v, a), vel: [sp.v[0], sp.v[1] - G * a, sp.v[2]], age: a, k: sp.h0 * (1 - a / sp.hl) ** HEAT_P, r: sp.r, kind: sp.kind }); }
  return out; }
