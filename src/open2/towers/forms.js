// towers/forms.js (v11 towers). THE FAMILIES OF FORM. Every tower of the opening is built from a SPEC (plain numbers: towers.js holds them) by one of these:
//   registerTower   a Register: a stepped drum of rings of cells, with a spine of service shafts and their lifts, a collar of cooling fins at a setback, galleries,
//                   an engraver on its ring rail, a base with doors and vehicles of light, and one of four crowns (tiara, brim, needle, array)
//   slabTower       a city block of cells: a stepped slab with end shafts, a fin crown and a mast; `twin`: two of them tied by bridges
//   stackTower      a cooling stack: a slim drum with collars, a flared mouth, steam
//   bridge          a tube with a lit window strip under two arches, from one tower to another
//   heroSpine       what the HERO Register (src/open2/register.js: untouched) gains for the wide and the middle distance: a lift mast that hangs from its crown
//                   clear of the turning rings, at the limb the held sky sees, with a cabin that climbs
// Each pushes its fixed parts into a kit.js Geo and writes what MOVES into `life`:
//   life.movers  [{ build(g) (its parts, in its own frame), at(tau) -> { y } | { turn }, c: [x, z] (the axis of a turn) }]
//   life.steam   [[x, y, z, radius, windX, windZ, rise]]   (O2 metres: metro/wet.js makeSteam's own sources)
// lod: 0 = everything; 1 = no lacing, fewer facets; 2 = silhouettes (the far city).
import { radial, hash } from './kit.js';
import { RING } from './skin.js';
import * as THREE from 'three';

const TAU = 2 * Math.PI, COLD = [0.84, 0.92, 1.0], WARM = [1.0, 0.60, 0.24], RED = [1.0, 0.045, 0.03], ARC = [1.0, 0.74, 0.46];
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], SEG = [96, 64, 36], tri = x => { x = ((x % 2) + 2) % 2; const u = x < 1 ? x : 2 - x; return u * u * (3 - 2 * u); };
/** the radius of a stepped drum at height y. tiers: [[top, radius], ...] from the ground up */
export const radiusAt = (tiers, y) => { for (const [top, r] of tiers) if (y < top) return r; return tiers[tiers.length - 1][1]; };

// (the ring OVER a gallery is washed from below by the gallery's sodium floods, as the hero Register's cast band is: its e[2] is negative; the ring UNDER a gallery is
//  washed from above by the lamps under its soffit: 2 is added to its e[1]: skin.js. Somebody below a tower sees the second, somebody above it the first.)
function cellsRing(g, T, R, y0, y1, seg) { const N = Math.max(8, Math.round(TAU * R / 2.4 / 4) * 4), a0 = T.turn || 0, G = T.gallery || [], cuts = [...new Set([y0, ...G.flatMap(y => [y - RING, y, y + RING]).filter(y => y > y0 && y < y1), y1])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < cuts.length; i++) { const up = G.includes(cuts[i]), down = G.includes(cuts[i] + RING) && cuts[i + 1] === cuts[i] + RING; g.set(0, { seed: T.seed, a: TAU * R / N, b: N, e: [T.share, T.warm + (down ? 2 : 0), (up ? -1 : 1) * N / 4] }).ring(T.at, R, cuts[i], R, cuts[i + 1], { seg, a0, a1: a0 + TAU, u0: 0, u1: N }); } }

/** A lattice mast in the current frame: four chords from y0 to y1, half-width w0 to w1 round (cx, cz), a ring every `bay`, lacing if `lace`. */
function lattice(g, cx, cz, y0, y1, w0, w1, bay, chord, lace) { const hw = y => w0 + (w1 - w0) * (y - y0) / (y1 - y0), P = (y, k) => [cx + (k & 1 ? 1 : -1) * hw(y), y, cz + (k & 2 ? 1 : -1) * hw(y)], order = [0, 1, 3, 2];
  for (let k = 0; k < 4; k++) g.strut(P(y0, k), P(y1, k), chord);
  for (let y = y0; y < y1 - 1e-3; y += bay) { const y2 = Math.min(y + bay, y1); for (let e = 0; e < 4; e++) { const a = order[e], b = order[(e + 1) % 4]; g.strut(P(y2, a), P(y2, b), chord * 0.55); if (lace) g.strut(P(y, (Math.round(y / bay) + e) % 2 ? a : b), P(y2, (Math.round(y / bay) + e) % 2 ? b : a), chord * 0.4); } } }

export function registerTower(g, T, life, lod = 0) {
  const seg = SEG[lod], at = T.at, tiers = T.tiers, H = tiers[tiers.length - 1][0], R0 = tiers[0][1], Rt = tiers[tiers.length - 1][1], turn = T.turn || 0;
  // ---- the drum: tiers of rings of cells, a deck and a parapet at every setback, a soffit under every overhang
  let y0 = 0; tiers.forEach(([top, R], i) => { cellsRing(g, T, R, y0, top, seg); const nx = tiers[i + 1];
    if (nx) { const R2 = nx[1]; if (R2 < R) { g.deck(T.seed).disc(at, R2, R, top, { seg }); g.steel(1.2, 0, T.seed).ring(at, R - 0.12, top, R - 0.12, top + 1.15, { seg }); } else { g.steel(0.8, 0.1, T.seed).disc(at, R, R2, top, { seg, up: -1 }); } }
    else g.deck(T.seed).disc(at, 0, R, top, { seg });
    y0 = top; });
  // ---- the spine: service shafts up the drum, stepping in with it; lift rails on each; a light at every landing
  const nS = T.spines || 0, sAng = i => turn + (i + 0.5) * TAU / nS;
  for (let i = 0; i < nS; i++) { g.frame(radial(at, sAng(i))); let ya = 0; tiers.forEach(([top, R], j) => { const w = j ? 3.4 : 4.4, out = j ? 2.4 : 3.0, last = j === tiers.length - 1;
      g.steel(0.85, 0.05, T.seed + i).box(-w / 2, ya, R - 0.6, w / 2, top + (last ? 5 : 2.5), R + out, 63 & ~4);
      if (lod < 2) { g.steel(1.9, -0.15).box(-0.95, ya, R + out, -0.75, top, R + out + 0.16, 63 & ~12).box(0.75, ya, R + out, 0.95, top, R + out + 0.16, 63 & ~12);
        g.glass(mul(COLD, 2.2)); for (let y = Math.ceil(ya / RING) * RING + 3.0; y < top - 1; y += RING) for (const sx of [-1, 1]) g.box(sx * (w / 2 + 0.03) - 0.02, y, R + 0.9, sx * (w / 2 + 0.03) + 0.02, y + 0.3, R + 1.5, sx < 0 ? 1 : 2); }
      ya = top; }); g.frame(null);
    // a cabin on the lowest shaft of the first spines
    if (i < (lod === 0 ? 3 : lod === 1 ? 1 : 0)) { const a = sAng(i), R = R0, top = tiers[0][0], ph = hash(T.seed * 31 + i, 5), v = T.liftV ?? 9, span = top - 16;
      life.movers.push({ build(m) { m.frame(radial(at, a)); m.steel(0.7, 0.1).box(-1.25, 0, R + 3.2, 1.25, 3.3, R + 5.0); m.glass(mul(WARM, 13), { mullion: 0.62 }).box(-1.28, 1.15, R + 3.5, 1.28, 2.5, R + 5.03, 63 & ~12 & ~16); m.frame(null); }, at: tau => ({ y: 6 + span * tri(ph * 2 + tau * v / span) }),
        light: !T.base ? undefined : tau => [at[0] + Math.sin(a) * (R + 5.4), 6 + span * tri(ph * 2 + tau * v / span) + 1.8, at[1] + Math.cos(a) * (R + 5.4), 260] });      // v11 towers2: (its windows' pool on the shaft and the wall it passes)
    } }
  // ---- the collar of cooling fins under a setback, and what it breathes out
  if (T.fins !== undefined && tiers[T.fins]) { const [top, R] = tiers[T.fins], n = Math.round(TAU * R / (lod === 0 ? 1.5 : lod === 1 ? 2.4 : 5)), ya = top - 7.2, yb = top - 0.4, t = lod < 2 ? 0.09 : 0.25;
    g.steel(1.25, 0.05, T.seed).disc(at, R, R + 4.3, yb, { seg }).ring(at, R + 4.3, yb - 0.35, R + 4.3, yb, { seg }); g.glass(mul(WARM, T.finGlow ?? 0.9)).ring(at, R + 0.22, ya + 0.5, R + 0.22, yb - 0.5, { seg });      // (the heat behind the fins: a low warm glow in every gap)
    for (let i = 0; i < n; i++) { g.frame(radial(at, turn + i * TAU / n)); g.steel(1.7, -0.14, i).box(-t, ya, R + 0.2, t, yb, R + 4.2, 63 & ~12 & ~16); } g.frame(null);
    if (lod < 2) for (let i = 0; i < 2; i++) { const a = turn + 1.1 + i * 2.6; life.steam.push([at[0] + Math.sin(a) * (R + 3), top + 1, at[1] + Math.cos(a) * (R + 3), 4.2, 9, 4, 46]); } }
  // ---- galleries: a deck that goes all the way round, its fascia, its parapet, brackets under it
  for (const y of T.gallery || []) { const R = radiusAt(tiers, y - 0.5); g.deck(T.seed).disc(at, R, R + 3.2, y, { seg }); g.glass(mul(WARM, 0.42), { mullion: 1.6 }).disc(at, R + 0.4, R + 2.8, y - 0.3, { seg, up: -1 }); g.steel(0.9, 0.1).disc(at, R, R + 0.4, y - 0.3, { seg, up: -1 }).disc(at, R + 2.8, R + 3.2, y - 0.3, { seg, up: -1 }).ring(at, R + 3.2, y - 0.3, R + 3.2, y, { seg });      // (the soffit: a ring of low warm light panels) g.steel(1.4).ring(at, R + 3.12, y, R + 3.12, y + 1.1, { seg });
    if (lod === 0) for (let i = 0; i < 40; i++) { g.frame(radial(at, turn + i * TAU / 40)); g.steel(1.1).strut([0, y - 3.2, R], [0, y - 0.3, R + 3.0], 0.16); } g.frame(null); }
  // ---- the engraver: a rail round one ring, a carriage on it, its arm at a plate, its arc
  if (T.engraver !== undefined && lod < 2) { const y = T.engraver * RING, R = radiusAt(tiers, y + 1); g.steel(1.6, -0.1).ring(at, R + 0.55, y + 0.12, R + 0.55, y + 0.5, { seg }).disc(at, R, R + 0.55, y + 0.5, { seg });
    const a0 = turn + (T.engraverAt ?? 2.2), w = (T.engraverV ?? 1.1) / R;
    life.movers.push({ c: at, build(m) { m.steel(0.8, 0.1).box(-1.7, y + 0.5, R + 0.35, 1.7, y + 2.3, R + 1.7); m.steel(1.5).strut([0.9, y + 2.3, R + 1.1], [1.9, y + 4.1, R + 1.2], 0.22).strut([1.9, y + 4.1, R + 1.2], [1.3, y + 4.7, R + 0.3], 0.16);
        m.glass(mul(ARC, 90), { blink: -1 }).box(1.05, y + 4.45, R + 0.06, 1.55, y + 4.95, R + 0.5); m.glass(mul(COLD, 5)).box(-1.2, y + 1.5, R + 1.7, -0.6, y + 1.8, R + 1.73, 32); }, at: tau => ({ turn: a0 + w * tau }),
      light: tau => { const a = a0 + w * tau, lx = 1.3, lz = R + 1.3; return [at[0] + lx * Math.cos(a) + lz * Math.sin(a), y + 4.7, at[1] - lx * Math.sin(a) + lz * Math.cos(a), -700]; } }); }      // v11 towers2: (the arc on its plate: a stuttering pool)
  // ---- the base: a plinth, doors of cold light, vehicles of light on the ring road
  if (T.base && lod < 2) { g.steel(0.8, 0.25, T.seed).ring(at, R0 + 6, 0, R0 + 6, 4.6, { seg }); g.deck(T.seed).disc(at, R0, R0 + 6, 4.6, { seg });
    for (let i = 0; i < 12; i++) { g.frame(radial(at, turn + (i + 0.25) * TAU / 12)); g.glass(mul(COLD, 4.5), { mullion: 0.8, blink: i }).box(-1.6, 0.25, R0 + 6.0, 1.6, 3.5, R0 + 6.05, 32); g.steel(1.2).box(-2.0, 3.5, R0 + 6.0, 2.0, 3.9, R0 + 6.7).box(-2.0, 0, R0 + 6.0, -1.7, 3.5, R0 + 6.3).box(1.7, 0, R0 + 6.0, 2.0, 3.5, R0 + 6.3);
      if (i % 3 === 0) for (let s = 0; s < 6; s++) g.steel(1.0, 0.3).box(2.6, 0, R0 + 6.0, 5.4, 0.75 * (6 - s), R0 + 6.0 + 1.0 * (s + 1), 63 & ~4); } g.frame(null);
    life.movers.push({ c: at, build(m) { for (let i = 0; i < 5; i++) { m.frame(new THREE.Matrix4().makeRotationY(i * 1.21 + 0.4 * hash(i, T.seed))); const r = R0 + 13 + (i % 2) * 3.5; m.steel(0.6).box(-1.6, 0.4, r - 0.9, 1.6, 2.2, r + 0.9); m.glass(mul(COLD, 16)).box(1.6, 1.0, r - 0.7, 1.63, 1.4, r + 0.7, 2); m.glass(mul(RED, 6)).box(-1.63, 1.0, r - 0.7, -1.6, 1.3, r + 0.7, 1); } m.frame(null); }, at: tau => ({ turn: 0.5 + tau * 7 / (R0 + 14) }) }); }
  // v11 towers5: THE REGISTER'S OWN NUMBER, in the Register's letter on a lit board that leans out from a gallery (T.sign: { number, y, ang (rad, from `turn` = 0 at +Z), cap })
  if (T.sign && lod < 2) { const S = T.sign, R = radiusAt(tiers, S.y + 1) + 3.4, w = S.cap * 2.9, h = S.cap * 1.5; g.frame(radial(at, S.ang)); g.steel(1.2, 0.0).strut([-w * 0.3, S.y + h * 0.5, R - 3.4], [-w * 0.3, S.y + h * 0.5, R + 0.3], 0.3).strut([w * 0.3, S.y + h * 0.5, R - 3.4], [w * 0.3, S.y + h * 0.5, R + 0.3], 0.3);
    const lean = h * 0.32, nl = Math.hypot(h, lean); g.sign(S.number, S.cap, w, h, S.rad ?? 1.6).quad([[-w / 2, S.y, R], [w / 2, S.y, R], [w / 2, S.y + h, R + lean], [-w / 2, S.y + h, R + lean]], [0, -lean / nl, h / nl], [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]); g.frame(null); }
  // ---- the crown
  const C = T.crown || 'tiara';
  // v11 towers2: THE CROWN OF BLADES (II, under the moon: "give it a silhouette that reads"): twelve dark blades that lean out and taper, 24 m tall, each with a bright
  // edge of bare steel that takes the moon's rim; a tie ring half way up; a tall mast with two yards
  if (C === 'blades') { const cs = T.crownScale ?? 1;      /* v11 towers6: (the fault hunt's #35: the crown across the moon's limb: 1 = as it is; less = lower blades and mast) */
    g.steel(0.6, 0.1, T.seed).ring(at, Rt - 4, H, Rt - 4, H + 6, { seg }); g.deck().disc(at, 0, Rt - 4, H + 6, { seg });
    for (let i = 0; i < 12; i++) { g.frame(radial(at, turn + (i + 0.5) * TAU / 12)); g.steel(0.5, 0.12, i).plate([[Rt - 5.5, H], [Rt - 0.6, H], [Rt - 0.6 + 8.0 * cs, H + 24 * cs], [Rt - 0.6 + 6.6 * cs, H + 24.5 * cs]], -0.3, 0.3);
      g.steel(2.6, -0.22, i).strut([0, H + 0.2, Rt - 0.5], [0, H + 24.2 * cs, Rt - 0.5 + 8.0 * cs], 0.3); if (lod < 2 && i % 4 === 0) g.glass(mul(RED, 22), { blink: 0.1 + 0.23 * i }).box(-0.15, H + 24.5 * cs, Rt - 0.9 + 7.4 * cs, 0.15, H + 24.5 * cs + 0.3, Rt - 0.6 + 7.4 * cs);
      const a1 = TAU / 12, rr = Rt - 0.6 + 3.2 * cs, m = [Math.sin(a1) * rr, H + 11 * cs, Math.cos(a1) * rr]; g.steel(1.6, -0.1).strut([0, H + 11 * cs, rr], m, 0.3); }
    // v11 towers8: (four whip antennae between the blades, each with a small beacon of its own time)
    if (lod < 2) for (let i = 0; i < 4; i++) { g.frame(radial(at, turn + (i * 3 + 1) * TAU / 12)); const hgt = (30 + 9 * hash(i, T.seed * 10 + 7)) * cs; g.steel(1.6, -0.1).strut([0, H + 6, Rt - 6.5], [0, H + 6 + hgt, Rt - 6.2], 0.16).strut([-1.2, H + 6 + hgt * 0.6, Rt - 6.3], [1.2, H + 6 + hgt * 0.6, Rt - 6.3], 0.08); g.glass(mul(i % 2 ? RED : [1.0, 0.55, 0.1], 30), { blink: 0.17 + 0.23 * i }).box(-0.16, H + 6 + hgt, Rt - 6.36, 0.16, H + 6.35 + hgt, Rt - 6.04); }
    g.frame(new THREE.Matrix4().makeTranslation(at[0], 0, at[1])); g.steel(1.0, 0.0); lattice(g, 0, 0, H + 6, H + 6 + 50 * cs, 2.8, 0.5, 6.25 * cs, 0.42, lod === 0); g.steel(1.4).box(-5.5, H + 6 + 24 * cs, -0.3, 5.5, H + 7 + 24 * cs, 0.3).box(-0.3, H + 6 + 36 * cs, -3.6, 0.3, H + 7 + 36 * cs, 3.6); g.glass(mul(RED, 34), { blink: 0.6 }).box(-0.18, H + 6 + 50 * cs, -0.18, 0.18, H + 6.4 + 50 * cs, 0.18); g.frame(null); }
  else if (C === 'tiara') { g.steel(1.3, 0, T.seed).ring(at, Rt - 4, H, Rt - 4, H + 5, { seg }); g.deck().disc(at, 0, Rt - 4, H + 5, { seg });
    for (let i = 0; i < 12; i++) { g.frame(radial(at, turn + i * TAU / 12)); g.steel(1.5, -0.1, i).strut([0, H + 0.5, Rt - 3.5], [0, H + 7.5, Rt + 9.5], 0.55); if (lod < 2) { g.strut([0, H + 5, Rt - 4], [0, H + 7.5, Rt + 9.5], 0.18).box(-0.7, H + 6.9, Rt + 8.9, 0.7, H + 8.3, Rt + 10.3); if (i % 3 === 0) g.glass(mul(RED, 26), { blink: 0.1 + 0.31 * i }).box(-0.14, H + 8.3, Rt + 9.46, 0.14, H + 8.6, Rt + 9.74); } }
    g.frame(new THREE.Matrix4().makeTranslation(at[0], 0, at[1])); g.steel(1.4, -0.05); lattice(g, 0, 0, H + 5, H + 36, 2.2, 0.5, 5.2, 0.34, lod === 0); g.box(-3.2, H + 20, -0.2, 3.2, H + 22.6, 0.2).box(-0.2, H + 26, -2.4, 0.2, H + 28, 2.4); g.glass(mul(RED, 34), { blink: 0.6 }).box(-0.18, H + 36, -0.18, 0.18, H + 36.4, 0.18); g.frame(null); }
  else if (C === 'brim') { for (let i = 0; i < 36; i++) { g.frame(radial(at, turn + i * TAU / 36)); g.steel(1.9, -0.15, i).strut([0, H - 2.7, Rt + 0.2], [0, H + 2.3, Rt + 8.9], 0.3); } g.frame(null);      // v11 towers2: (ribs under the brim: it was a blank disc from below)
    g.steel(0.7, 0.1, T.seed).ring(at, Rt, H - 2.5, Rt + 9, H + 2.5, { seg }).ring(at, Rt + 9, H + 2.5, Rt + 9, H + 4.5, { seg }); g.deck().disc(at, 0, Rt + 9, H + 4.5, { seg });
    g.glass(mul(COLD, 4.5), { mullion: 1.2 }).ring(at, Rt + 0.35, H - 3.0, Rt + 0.35, H - 2.6, { seg }); g.steel(1.2, 0, T.seed).ring(at, 8, H + 4.5, 8, H + 15, { seg: 24 }); g.deck().disc(at, 0, 8, H + 15, { seg: 24 });
    // v11 towers8: (A LIT OBSERVATION RING UNDER THE BRIM: what the hold sees of III is its brim from below: a glazed gallery hangs there, 5 m out, its floor a ring of low warm light, cold light in its glass)
    g.steel(0.9, 0.05, T.seed).ring(at, Rt + 5.4, H - 6.6, Rt + 5.4, H - 6.2, { seg }).ring(at, Rt + 5.4, H - 3.4, Rt + 5.4, H - 2.9, { seg }); g.glass(mul(COLD, 5.5), { mullion: 1.1 }).ring(at, Rt + 5.35, H - 6.2, Rt + 5.35, H - 3.4, { seg });
    g.glass(mul(WARM, 1.6), { mullion: 2.0 }).disc(at, Rt + 0.4, Rt + 5.3, H - 6.62, { seg, up: -1 }); for (let i = 0; i < 12; i++) { g.frame(radial(at, turn + i * TAU / 12)); g.steel(1.4).strut([0, H - 2.9, Rt + 5.3], [0, H + 0.6, Rt + 5.9], 0.2); } g.frame(null);
    // v11 towers5: (a lantern of cold light round the core, a string of warm lights under the brim's edge, twin masts: from below the brim was one pale disc)
    g.glass(mul(COLD, 3.2), { mullion: 1.4 }).ring(at, 8.06, H + 7.5, 8.06, H + 12.5, { seg: 24 }); g.glass(mul(WARM, 5), { mullion: 2.2 }).ring(at, Rt + 8.7, H + 2.05, Rt + 8.7, H + 2.4, { seg });
    g.frame(new THREE.Matrix4().makeTranslation(at[0], 0, at[1])); g.steel(1.3, -0.05); lattice(g, -4.5, 0, H + 15, H + 46, 1.5, 0.35, 5.2, 0.3, lod === 0); lattice(g, 4.5, 0, H + 15, H + 38, 1.5, 0.35, 5.2, 0.3, lod === 0); g.box(-4.5, H + 30, -0.25, 4.5, H + 30.8, 0.25); g.glass(mul(RED, 30), { blink: 0.45 }).box(-4.68, H + 46, -0.18, -4.32, H + 46.4, 0.18); g.frame(null);
    g.frame(new THREE.Matrix4().makeTranslation(at[0], 0, at[1])); g.steel(1.5); for (let i = 0; i < 5; i++) { const a = i * 1.257, r = 5; g.strut([Math.sin(a) * r, H + 15, Math.cos(a) * r], [Math.sin(a) * r * 1.3, H + 24 + 5 * hash(i, T.seed), Math.cos(a) * r * 1.3], 0.2); } g.glass(mul(RED, 30), { blink: 0.3 }).box(-0.18, H + 15, -0.18, 0.18, H + 15.4, 0.18); g.frame(null); }
  else if (C === 'needle') { g.steel(1.2, 0, T.seed).ring(at, Rt, H, Rt * 0.62, H + 11, { seg }).ring(at, Rt * 0.62, H + 11, Rt * 0.62, H + 13, { seg }).ring(at, Rt * 0.62, H + 13, Rt * 0.26, H + 30, { seg }).ring(at, Rt * 0.26, H + 30, 0.4, H + 62, { seg: 16 });
    g.glass(mul(COLD, 5), { mullion: 1.0 }).ring(at, Rt * 0.62 + 0.03, H + 11.6, Rt * 0.62 + 0.03, H + 12.4, { seg }); g.frame(new THREE.Matrix4().makeTranslation(at[0], 0, at[1])); g.glass(mul(RED, 34), { blink: 0.8 }).box(-0.2, H + 62, -0.2, 0.2, H + 62.5, 0.2); g.frame(null); }
  else { g.deck().disc(at, 0, Rt, H, { seg }); for (let i = 0; i < 16; i++) { g.frame(radial(at, turn + i * TAU / 16)); g.steel(1.6, -0.12, i).box(-2.3, H, Rt - 1.1, 2.3, H + 9 + 3 * hash(i, T.seed), Rt - 0.75); }
    g.frame(radial(at, turn + 0.4)); g.steel(1.2).box(-1.2, H + 13, -Rt - 7, 1.2, H + 15.2, Rt + 7).box(-0.5, H, -Rt + 2, 0.5, H + 13, -Rt + 3).box(-0.5, H, Rt - 3, 0.5, H + 13, Rt - 2).box(-1.8, H + 10.5, Rt + 3, 1.8, H + 13, Rt + 6.5); g.glass(mul(WARM, 9), { mullion: 0.7 }).box(-1.83, H + 11.2, Rt + 3.4, 1.83, H + 12.2, Rt + 6.53, 63 & ~12 & ~16); g.frame(null); }
}

/** A tube from the drum of A to the drum of B at height y (specs with at and tiers, or { at, r }). */
export function bridge(g, A, B, y, lod = 0, seed = 0, life = null, traffic = 0) { const ra = A.r ?? radiusAt(A.tiers, y), rb = B.r ?? radiusAt(B.tiers, y), dx = B.at[0] - A.at[0], dz = B.at[1] - A.at[1], D = Math.hypot(dx, dz), L = D - ra - rb + 1.2, ux = dx / D, uz = dz / D;
  g.frame(new THREE.Matrix4().makeBasis(new THREE.Vector3(uz, 0, -ux), new THREE.Vector3(0, 1, 0), new THREE.Vector3(ux, 0, uz)).setPosition(A.at[0] + ux * (ra - 0.6), 0, A.at[1] + uz * (ra - 0.6)));
  g.steel(0.95, 0.05, seed).box(-2.3, y, 0, 2.3, y + 4.4, L); g.glass(mul(COLD, 3.2), { mullion: 2.4, blink: seed + 1 }).box(-2.33, y + 1.7, 3, 2.33, y + 2.9, L - 3, 3);
  const n = lod === 0 ? 16 : 8, rise = L * 0.11, top = z => y + 4.4 + rise * 4 * (z / L) * (1 - z / L); g.steel(1.5, -0.1, seed);
  for (const sx of [-2.3, 2.3]) for (let i = 0; i < n; i++) { const z0 = L * i / n, z1 = L * (i + 1) / n; g.strut([sx, top(z0), z0], [sx, top(z1), z1], 0.5); if (i && lod < 2) g.strut([sx, y + 4.4, z0], [sx, top(z0), z0], 0.14); if (lod === 0 && i) g.strut([sx, y, z0], [sx, y - rise * 1.4 * (z0 / L) * (1 - z0 / L) * 4, z0], 0.1); }
  if (lod < 2) for (let i = 1; i < n; i++) { const z0 = L * i / n; g.strut([-2.3, top(z0), z0], [2.3, top(z0), z0], 0.18); }
  g.frame(null);
  // v11 towers5: LIT TRAFFIC on the bridge's roof, between the arches: small cars of warm and cold light that cross and come back
  if (life && traffic) { const sx = A.at[0] + ux * (ra - 0.6), sz = A.at[1] + uz * (ra - 0.6), yaw = Math.atan2(ux, uz); for (let i = 0; i < traffic; i++) { const warm = i % 2 === 0, ph = hash(i * 13 + 1, seed * 7 + 3), lane = i % 2 ? 0.9 : -0.9, v = 5 + 3 * hash(i, 91);
      life.movers.push({ yaw, build(m) { m.steel(0.6, 0.1).box(-0.95, 0, -2.3, 0.95, 1.9, 2.3); m.glass(mul(warm ? WARM : COLD, 30), { mullion: 0.6 }).box(-0.98, 0.6, -2.0, 0.98, 1.6, 2.0, 3); m.glass(mul(COLD, 60)).box(-0.7, 0.5, 2.3, 0.7, 1.0, 2.32, 32); m.glass(mul(RED, 20)).box(-0.7, 0.5, -2.32, 0.7, 0.9, -2.3, 16); },      /* v11 towers8: (larger and brighter: the director did not find them in the mp4's frames) */
        at: tau => { const u = (((ph + tau * v / L) % 2) + 2) % 2, s2 = u < 1 ? u : 2 - u, z = 2 + (L - 4) * s2, lx = lane * (u < 1 ? 1 : -1); return { pos: [sx + ux * z + uz * lx, y + 4.4, sz + uz * z - ux * lx] }; },
        glow: { r: 5.0, color: mul(warm ? WARM : COLD, 0.8), dy: 0.9 } }); } } }

/** A city block of cells: a stepped slab (S: { at: [x, z], w (along x), d (along z), h, seed, share, warm, yaw }), end shafts, a fin crown, a mast. */
export function slabTower(g, S, life, lod = 2) { const M = new THREE.Matrix4().makeRotationY(S.yaw || 0).setPosition(S.at[0], 0, S.at[1]), q = v => Math.max(RING, Math.round(v / RING) * RING), h = q(S.h);
  const steps = [[q(h * 0.56), S.w, S.d], [q(h * 0.84), S.w * 0.80, S.d * 0.84], [h, S.w * 0.60, S.d * 0.68]]; let y0 = 0; const P = (x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(M); return [v.x, v.z]; };
  steps.forEach(([top, w, d], i) => { if (top <= y0) return; const c = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
    for (let e = 0; e < 4; e++) { const a = c[e], b = c[(e + 1) % 4], len = e % 2 ? d : w, N = Math.max(2, Math.round(len / 2.4)); g.set(0, { seed: S.seed + e * 0.37, a: len / N, b: N, e: [S.share, S.warm, Math.max(6, Math.round(N / 2))] }).wall(P(a[0], a[1]), P(b[0], b[1]), y0, top, { u0: N, u1: 0 }); }      // (u grows to the RIGHT of somebody outside: the numbers read)
    g.frame(M); g.deck(S.seed).box(-w / 2, top - 0.1, -d / 2, w / 2, top, d / 2, 8); g.steel(1.2).box(-w / 2, top, -d / 2, w / 2, top + 1.1, -d / 2 + 0.15, 48).box(-w / 2, top, d / 2 - 0.15, w / 2, top + 1.1, d / 2, 48);
    // end shafts, proud of the slab; a rail and landing lights on each
    for (const sx of [-1, 1]) { g.steel(0.85, 0.05, S.seed + sx).box(sx * w / 2 - 1.2, y0, -3.2, sx * w / 2 + 2.6, top + 3, 3.2, 63 & ~4); if (lod < 2) { g.glass(mul(COLD, 2.2)); for (let y = y0 + 3; y < top; y += RING) g.box(sx * (w / 2 + 2.62) - 0.02, y, -0.5, sx * (w / 2 + 2.62) + 0.02, y + 0.3, 0.5, sx < 0 ? 1 : 2); } }
    g.frame(null); y0 = top; });
  const [, wt, dt] = steps[2]; g.frame(M); const nf = Math.max(4, Math.round(wt / (lod < 2 ? 1.6 : 4)));
  for (let i = 0; i < nf; i++) { const x = -wt / 2 + (i + 0.5) * wt / nf; g.steel(1.7, -0.14, i).box(x - 0.12, h, -dt / 2 + 0.6, x + 0.12, h + 5.5, dt / 2 - 0.6, 63 & ~4); }
  g.steel(1.4, -0.05); lattice(g, wt * 0.22, 0, h + 5.5, h + 24 + 14 * hash(S.seed * 97, 3), 1.6, 0.4, 5, 0.3, lod === 0); g.glass(mul(RED, 30), { blink: hash(S.seed * 13, 7) + 0.05 }).box(wt * 0.22 - 0.2, h + 24, -0.2, wt * 0.22 + 0.2, h + 24.4, 0.2); g.frame(null);
  return { h, top: steps[2] }; }

/** A cooling stack: a slim drum with collars, a flared mouth; it steams. S: { at, r, h, seed } */
export function stackTower(g, S, life, lod = 2) { const seg = lod < 2 ? 40 : 20, h = S.h, r = S.r; g.steel(0.9, 0.2, S.seed).ring(S.at, r * 1.25, 0, r, 30, { seg }).ring(S.at, r, 30, r, h - 14, { seg }).ring(S.at, r, h - 14, r * 1.5, h, { seg });
  g.deck().disc(S.at, 0, r * 1.5, h - 1.5, { seg }); for (let y = 42; y < h - 20; y += 36) g.steel(1.5, -0.1).ring(S.at, r + 0.9, y, r + 0.9, y + 2.2, { seg }).disc(S.at, r, r + 0.9, y + 2.2, { seg }).disc(S.at, r, r + 0.9, y, { seg, up: -1 });
  g.glass(mul(RED, 30), { blink: hash(S.seed, 11) + 0.05 }).ring(S.at, r * 1.5 + 0.05, h - 0.6, r * 1.5 + 0.05, h - 0.3, { seg: 8, a0: 0, a1: 0.25 });
  life.steam.push([S.at[0], h, S.at[1], r * 1.3, 14, 6, 60]); }

/** v11 towers2: THE HERO REGISTER'S LIFT SPINE (R = map.js REGISTER; ang = where it stands, radians, 0 = +Z towards +X). Round 1's was a lattice in the sky beside the
 *  limb ("it reads as a crane and fights the sky"). This one stands ON the face (12 degrees round from the hero azimuth: in the hold it lies wholly inside the limb,
 *  from the left of the middle up to the top; it is out of the frame of every flight frame before the hold): two slender rails 0.95 m off the lips (the rings turn
 *  behind them, the veils fall 0.32 m off) and A LANDING EVERY TWO RINGS: a tray with a soffit of warm light, so that from below it is a ladder of lit bars that
 *  climbs to the crown and closes with the perspective. Its cabin rides between the rails. `pitch`, `from`: metres. */
export function heroSpine(g, R, ang, life, lod = 0, { from = 24, pitch = 12, cabin = tau => 34 + 4 * tau, tally = true } = {}) { const c = R.centre, r = R.R, z0 = r + 0.95, top = R.crown.y[1] + 2.5; g.frame(radial(c, ang));
  for (const x of [-1.85, 1.55]) g.steel(1.5, -0.1, 5).box(x, from, z0, x + 0.3, top, z0 + 0.55, 63 & ~12);
  // (look 2 of round 2: trays 5 m wide with striped soffits were pallets of yellow light on the slab. A landing is a slim tray now, and its light ONE fine warm line)
  for (let y = from, k = 0; y < top - 2; y += pitch, k++) { g.steel(1.1, 0.05, k).box(-1.9, y - 0.3, z0, 1.9, y, z0 + 1.35, 63 & ~4).box(-1.9, y, z0 + 1.25, 1.9, y + 1.0, z0 + 1.35);
    g.glass(mul(WARM, 3.2)).box(-1.6, y - 0.32, z0 + 0.95, 1.6, y - 0.3, z0 + 1.13, 4);
    if (life.glows) life.glows.push({ at: [c[0] + Math.sin(ang) * (z0 + 1.04), y - 0.9, c[1] + Math.cos(ang) * (z0 + 1.04)], r: 3.0, color: mul(WARM, 0.32) });
    // v11 towers4: THE LEVEL'S SIGN under the landing, leaning out to whoever is below: its number in the Register's own letter, lit ("one plate lit by a landing")
    if (k === 0 && tally) { const cap = 0.40, w = 16.5 * cap * 0.62, h = 3.6 * cap, zb = z0 + 1.34, zt = z0 + 1.66, yb = y - 0.45 - h, yt = y - 0.45, nl = Math.hypot(zt - zb, yt - yb);      // v11 towers6: (THE TALLY under the first landing, lit, through the whole hold: the fault hunt's N75)
      g.tally(cap, 1.5).quad([[-w / 2, yb, zb], [w / 2, yb, zb], [w / 2, yt, zt], [-w / 2, yt, zt]], [0, -(zt - zb) / nl, (yt - yb) / nl], [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]); }
    else { const lv = Math.floor(y / RING) + 1, w = 2.2, h = 1.1, zb = z0 + 1.34, zt = z0 + 1.58, yb = y - 1.55, yt = y - 0.45, ny = -(zb - zt), nz = -(yb - yt), nl = Math.hypot(ny, nz);
      g.sign(lv, 0.72, w, h, 1.3).quad([[-w / 2, yb, zb], [w / 2, yb, zb], [w / 2, yt, zt], [-w / 2, yt, zt]], [0, -Math.abs(ny) / nl - 0.0, Math.abs(nz) / nl], [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]); } }      // v11 towers3: (the landing's light in the wet air under it)
  g.steel(1.0, 0.05).box(-2.0, top, r - 2.5, 2.0, top + 3.2, z0 + 1.5); g.frame(null);
  const yOf = tau => Math.min(top - 6, Math.max(from + 1, cabin(tau))), sx = Math.sin(ang), cz = Math.cos(ang);
  life.movers.push({ hero: true, build(m) { m.frame(radial(c, ang)); m.steel(0.7, 0.1).box(-1.3, 0, z0 + 0.1, 1.3, 3.1, z0 + 1.3); m.glass(mul(WARM, 12), { mullion: 0.6 }).box(-1.33, 1.1, z0 + 0.25, 1.33, 2.45, z0 + 1.33, 63 & ~12 & ~16); m.glass(mul(WARM, 4)).box(-0.9, -0.02, z0 + 0.55, 0.9, 0, z0 + 0.85, 4); m.frame(null); },
    at: tau => ({ y: yOf(tau) }), light: tau => [c[0] + sx * (z0 + 1.0), yOf(tau) + 1.6, c[1] + cz * (z0 + 1.0), 320], glow: { r: 3.4, color: mul(WARM, 0.4), dy: 1.6, lit: true } }); }

/** v11 towers2: THE TRANSFER LINE: ONE cable that hangs in a deep catenary from P0 to P1 ([x, y, z], O2 metres) and PODS OF LIGHT that ride it: each a lantern (all its
 *  walls shine: warm and cold in turn) under a short hanger. Round 1's was two taut cables with rungs: "another straight line among the orbital ring's lines". */
export function ropeway(g, life, P0, P1, { sag = 20, pods = 7, v = 6, lod = 0, seed = 0 } = {}) { const d = [P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]], Lh = Math.hypot(d[0], d[2]), L = Math.hypot(Lh, d[1]), ux = d[0] / Lh, uz = d[2] / Lh, n = lod === 0 ? 40 : 20;
  // (a catenary through the two ends with `sag` at its middle: cosh, not a parabola: steeper at the ends)
  const A = (() => { let a = 0.05, b = 60; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (m * (Math.cosh(0.5 / m) - 1) * Lh > sag) a = m; else b = m; } return (a + b) / 2; })(), hang = s => A * (Math.cosh((s - 0.5) / A) - Math.cosh(0.5 / A)) * Lh;
  const at = s => [P0[0] + d[0] * s, P0[1] + d[1] * s + hang(s), P0[2] + d[2] * s], yaw = Math.atan2(ux, uz); g.steel(1.9, -0.2, seed);
  for (let i = 0; i < n; i++) g.strut(at(i / n), at((i + 1) / n), 0.13);
  for (const P of [P0, P1]) { g.frame(new THREE.Matrix4().makeRotationY(yaw).setPosition(P[0], P[1], P[2])); g.steel(1.2, 0, seed).strut([-1.6, -7, 0], [0, 0.3, 0], 0.3).strut([1.6, -7, 0], [0, 0.3, 0], 0.3).strut([-1.0, -3, 0], [1.0, -3, 0], 0.2); } g.frame(null);
  for (let i = 0; i < pods; i++) { const warm = i % 3 !== 1; life.movers.push({ yaw, build(m) { m.steel(1.5).strut([0, 0, 0], [0, -1.2, 0], 0.1); m.steel(0.7, 0.1).box(-0.8, -1.45, -1.2, 0.8, -1.2, 1.2); m.glass(mul(warm ? WARM : COLD, warm ? 18 : 12), { mullion: 0.5 }).box(-0.72, -3.4, -1.12, 0.72, -1.45, 1.12, 63 & ~12); m.glass(mul(warm ? WARM : COLD, warm ? 14 : 10)).box(-0.72, -3.42, -1.12, 0.72, -3.4, 1.12, 4); /* v11 towers3: (a glass floor: from below a lantern is a lit pane, not a dark box) */ },
    at: tau => { const s = 0.04 + 0.92 * ((((i + 0.3 * hash(i, seed)) / pods + tau * v / L) % 1 + 1) % 1); return { pos: at(s) }; },
    glow: { r: 4.2, color: mul(warm ? WARM : COLD, 0.55), dy: -2.4 } }); } }      // v11 towers3: (its light in the wet air round it: a card in rig.late, towers.js)

/** v11 towers8: THE MAINTENANCE MACHINE, AT WORK AND WHOLE IN THE HOLD'S FRAME (round 7's hung from the first landing at y 24 and was cut by the frame's bottom). It rides a trussed rail
 *  at the lift spine's SECOND landing (y 36.3) from `from` round to `to`, 1.6 m off the lips, and is 1.6 times round 7's size: a CARRIAGE (cab window, bogies, amber beacon) that
 *  CREEPS along the rail (0.5 m/s on the film's clock), two ARMS of two members with drum joints: arm A carries THE SEARCHLIGHT on a yoke (a mover that turns to its spot), arm B a work
 *  head a hand from the plates, where SPARKS fly (the engraver's kind: small bodies thrown from the head that fall and die: the open shutter draws them out).
 *  THE SEARCHLIGHT'S SPOT: opts.hold = [azimuth (rad), y] of cast words to hold on (towers.js finds HALDEN / RELEASE REVIEW on ring 25 or 26 at the hold's middle): the spot comes to them
 *  by film second 2.85, holds until 3.55, and leaves; without it: round 7's sweep. life.spot = { head(tau), target(tau), light(tau) }. Returns arm B's lamp as a function of tau. */
export function heroGantry(g, R, from, to, life, lod = 0, opts = {}) { const c = R.centre, r = R.R, Y = opts.y ?? 36.3, S = opts.scale ?? 1.6, N = 6, P = i => { const a = from + (to + 0.06 * Math.sign(to - from) - from) * i / N; return [c[0] + Math.sin(a) * (r + 1.6), Y, c[1] + Math.cos(a) * (r + 1.6)]; };
  g.frame(null); g.steel(1.45, -0.08, 9); for (let i = 0; i < N; i++) { const a = P(i), b = P(i + 1); g.strut(a, b, 0.34).strut([a[0], a[1] + 1.2, a[2]], [b[0], b[1] + 1.2, b[2]], 0.2).strut(a, [b[0], b[1] + 1.2, b[2]], 0.1).strut([a[0], a[1] + 1.2, a[2]], b, 0.1); }
  g.glass(mul(RED, 26), { blink: 0.71 }).box(P(N)[0] - 0.16, Y + 1.25, P(N)[2] - 0.16, P(N)[0] + 0.16, Y + 1.6, P(N)[2] + 0.16);
  const z0 = r + 0.95, creep = tau => to - 0.012 + 0.5 * Math.max(0, Math.min(2.2, tau - 2.2)) / (r + 1.6), W = (a, x, y, z) => { const sx = Math.sin(a), cz = Math.cos(a); return [c[0] + sx * z + cz * x, y, c[1] + cz * z - sx * x]; };
  // (the machine's own numbers: metres from the carriage's middle under the rail, times S)
  const cy = Y - 0.25, L = (x, y, z) => [x * S, cy + y * S, z0 + 0.7 + z * S], sA = L(-0.5, -1.0, 0.1), eA = L(-1.15, -2.9, 1.25), hA = L(-0.7, -4.9, 1.45),      /* (look 1 of round 8: with 2.2 the arm and the lamp stood out past the limb into the sky) */ sB = L(0.5, -1.0, 0.1), eB = L(1.25, -2.3, 1.2), hB = L(0.85, -3.5, -0.75 / S + 0.0);
  life.movers.push({ c, build(m) { const hub = (p, t) => m.steel(1.9, -0.18).strut([p[0] - t * 0.7, p[1], p[2]], [p[0] + t * 0.7, p[1], p[2]], t), arm = (pts, t) => { for (let i = 0; i + 1 < pts.length; i++) { m.steel(1.25, -0.05, 9 + i).strut(pts[i], pts[i + 1], t * (1 - 0.18 * i)); hub(pts[i], t * 1.5 * (1 - 0.15 * i)); } hub(pts[pts.length - 1], t * 0.9); };
      m.steel(0.8, 0.08, 9).box(-1.1 * S, cy - 0.95 * S, z0 + 0.7 - 0.45 * S, 1.1 * S, cy, z0 + 0.7 + 0.45 * S).box(-0.8 * S, cy - 1.2 * S, z0 + 0.7 - 0.35 * S, 0.8 * S, cy - 0.95 * S, z0 + 0.7 + 0.35 * S);
      m.steel(1.6, -0.1); for (const x of [-0.85, 0.85]) m.box((x - 0.2) * S, cy, z0 + 0.7 - 0.25 * S, (x + 0.2) * S, cy + 0.45 * S, z0 + 0.7 + 0.25 * S);
      m.glass(mul(WARM, 8), { mullion: 0.45 * S }).box(-0.7 * S, cy - 0.65 * S, z0 + 0.7 + 0.45 * S, 0.7 * S, cy - 0.25 * S, z0 + 0.7 + 0.45 * S + 0.02, 32); m.glass(mul([1.0, 0.55, 0.1], 26), { blink: 0.33 }).box(-1.08 * S, cy, z0 + 0.7 + 0.3 * S, -0.9 * S, cy + 0.25 * S, z0 + 0.7 + 0.44 * S);
      arm([sA, eA, hA], 0.26 * S); m.steel(1.4).strut([hA[0] - 0.42 * S, hA[1], hA[2]], [hA[0] - 0.42 * S, hA[1] - 0.5 * S, hA[2]], 0.08 * S).strut([hA[0] + 0.42 * S, hA[1], hA[2]], [hA[0] + 0.42 * S, hA[1] - 0.5 * S, hA[2]], 0.08 * S);
      arm([sB, eB, hB], 0.22 * S); m.steel(0.6).box(hB[0] - 0.14 * S, hB[1] - 0.3 * S, hB[2] - 0.35 * S, hB[0] + 0.14 * S, hB[1] + 0.05 * S, hB[2]); m.glass(mul(COLD, 30)).box(hB[0] - 0.1 * S, hB[1] - 0.33 * S, hB[2] - 0.3 * S, hB[0] + 0.1 * S, hB[1] - 0.3 * S, hB[2] - 0.1 * S, 4); },
    at: tau => ({ turn: creep(tau) }) });
  // the searchlight: a drum on arm A's yoke that turns to its spot
  const head = tau => W(creep(tau), hA[0], hA[1] - 0.5 * S, hA[2]), ping = u => { u = Math.min(1, Math.max(0, u)); const v = u < 0.5 ? u * 2 : 2 - u * 2; return v * v * (3 - 2 * v); }, sm = u => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); }, H = opts.hold;
  const target = tau => { let a, y; if (H) { const k = sm((tau - 2.35) / 0.3) * (1 - sm((tau - 3.66) / 0.3));      /* v11 towers9: (on the words from film second 2.65 to 3.66: the 24 steady frames are 2.67 to 3.63) */ a = H[0] + (1 - k) * 0.13 * (tau < 3 ? -1 : 1); y = H[1] - (1 - k) * 2.5; } else { const s2 = ping((tau - 2.45) / 1.5); a = to - 9 * Math.PI / 180 + 14 * Math.PI / 180 * s2; y = 14.8 + 5.0 * s2; } return [c[0] + Math.sin(a) * (r + 0.05), y, c[1] + Math.cos(a) * (r + 0.05), a]; };
  life.movers.push({ build(m) { const q = 0.26 * S; m.steel(0.7, 0.05).box(-q, -q, -0.4 * S, q, q, 0.3 * S); m.steel(1.8, -0.15).box(-q - 0.04, -q - 0.04, 0.3 * S, q + 0.04, q + 0.04, 0.38 * S, 63 & ~32); m.glass(mul(COLD, 24)).box(-q + 0.08, -q + 0.08, 0.38 * S, q - 0.08, q - 0.08, 0.385 * S, 32); }, at: tau => ({ pos: head(tau), look: target(tau) }), glow: { r: 1.8, color: mul(COLD, 0.5), dy: 0 } });
  life.spot = { head, target, light: tau => { const t = target(tau); return [t[0] + Math.sin(t[3]) * 1.25, t[1] + 0.5, t[2] + Math.cos(t[3]) * 1.25, 150]; } };
  // sparks at arm B's head: ten small bodies thrown from it, each on its own short life (0.55 s), falling
  // v11 towers9: (ONE MESH: ten small cubes whose vertices the mover moves itself every sub-frame; they were ten meshes)
  if (!opts.noSparks) { const NS = 10, sp = Array.from({ length: NS }, (_, i) => ({ ph: hash(i, 71), vx: (hash(i, 72) - 0.5) * 3.2, vy: 0.6 + 2.2 * hash(i, 73), vz: 0.8 + 2.4 * hash(i, 74), life0: 0.4 + 0.3 * hash(i, 75) })); let base = null;
    life.movers.push({ build(m) { for (let i = 0; i < NS; i++) m.glass(mul(ARC, 60), { blink: -1 }).box(-0.035, -0.035, -0.035, 0.035, 0.035, 0.035); },
      tick(o, tau) { const P = o.geometry.attributes.position, A = P.array, per = A.length / NS; if (!base) base = Float32Array.from(A); for (let i = 0; i < NS; i++) { const q = sp[i], t = (((tau + q.ph * 0.7) % q.life0) + q.life0) % q.life0, burst = Math.floor((tau + q.ph * 0.7) / q.life0), on = hash(burst * 7 + i, 76) > 0.35;
          const c0 = on ? W(creep(tau), hB[0] + q.vx * t, hB[1] - 0.3 * S + q.vy * t - 4.9 * t * t, hB[2] - 0.2 * S + q.vz * t) : [0, -999, 0]; for (let v = i * per; v < (i + 1) * per; v += 3) { A[v] = base[v] + c0[0]; A[v + 1] = base[v + 1] + c0[1]; A[v + 2] = base[v + 2] + c0[2]; } } P.needsUpdate = true; },
      at: () => ({}) }); }
  return tau => W(creep(tau), hB[0], hB[1] - 0.4 * S, hB[2] - 0.2 * S).concat([45]); }

/** v11 towers7: A BOARD THAT FACES ONE LENS SQUARELY (an offer: the hold's lens): its middle P, the lens's right and up (unit vectors), its normal (towards the lens), the capitals' height.
 *  Kind 6 (towers/skin.js): three lines in the Register's letter: the place's name and the tally. */
export function facingBoard(g, P, rt, up, nrm, cap = 0.26, rad = 1.5) { const w = 22.8 * cap * 0.62, h = 6.2 * cap, q = (sx, sy) => [P[0] + rt[0] * sx * w / 2 + up[0] * sy * h / 2, P[1] + rt[1] * sx * w / 2 + up[1] * sy * h / 2, P[2] + rt[2] * sx * w / 2 + up[2] * sy * h / 2];
  g.frame(null); g.set(6, { a: 0, b: cap, e: [w / 2, h / 2, rad] }).quad([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], nrm, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]);
  g.steel(1.2).strut(q(-1, 1), [q(-1, 1)[0], q(-1, 1)[1] + 1.2, q(-1, 1)[2]], 0.08).strut(q(1, 1), [q(1, 1)[0], q(1, 1)[1] + 1.2, q(1, 1)[2]], 0.08); }
