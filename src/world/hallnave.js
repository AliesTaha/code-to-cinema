// v11 owner26 hall4: hallnave.js: THE EXAMINATION HALL OF THE CITY THE OPENING SHOWS. The owner (30 Nov, twenty-sixth block): "the hallway here and the
//   roof are not becoming of a futuristic city ... Neither are these lamps ... The eye could be like the eye at the center of the galaxy."
//   What this module builds in place of the 1950s shed (coffered concrete lid, haunched beams, ducts, conduit, horns, pendants on cords):
//     - twelve PORTALS: each pair of columns is one blade pylon that tapers and turns, without a joint, into an elliptical rib over the nave
//       (26 m span, crown at 19.1 m). Seen from the doors the twelve stand one inside the other round the board: the room is a barrel that
//       looks at the Eye.
//     - a LIGHT LINE let into every rib's soffit and down the pylon's face to 8.4 m (the hall's light is architecture, not lamps), a cove line
//       along each springing, one under each aisle roof, two thin lines in the floor beside the
//       centre aisle: every straight line in the room runs to the board.
//     - the VAULT between the ribs: a dark satin shell carried on a diagrid of lamella ribs, washed by the coves (in the material, no lamps).
//     - a GLAZED SPINE along the crown, 3.2 m wide, rain on it, the night over it: the slit of the Halden mark, drawn through the whole hall
//       and ending over the Eye.
//     - the end wall over the board: fins that radiate from the Eye's centre and three arcs round it (the mark's iris), in relief, unlit:
//       they take the board's light, blue or red.
//     - the banners hang under a light slot let into the gallery's fascia (it follows params.bannerLamp, as the trough lamps did).
//   Nothing here is a real lamp: the film's light plan (the 24 spots that were the pendants, the wall points, the moon, the lobby) is untouched,
//   so every shot is lit as it was. The lines are unlit HDR strips; a shot can dim them: params.lines (all), and params.hidePendants[i] also
//   puts out the half rib and pylon reveal that stand where pendant i hung (line id = pendant number), so the film's existing rows still work.
//   Line ids (aSurf.w): 0..23 rib halves (k * 2 + (x > 0 ? 1 : 0)), 24 springing coves, 25 aisle and pier lines, 26 floor lines, 27 the floor's orbits.
//   Nothing is copied from a building or a film: the section is the Halden mark (ring, iris, slit) turned into a room.
import * as THREE from 'three';
import { HALL, DESK, deskX, deskZ, HERO_ROW } from './layout.js';      // v11 next hall4r5: (deskZ, HERO_ROW: where the galleries' watchers look)

const H = HALL, W = H.halfWidth, NH = H.naveHalf, CX = H.colX, CS = H.colSize / 2, ZF = H.zFront, ZB = H.zBack, CEIL = H.naveHeight, GY = H.galleryY, COLZ = H.colZ;
const RAIL_TOP = GY + H.galleryRail, TS = H.telescreen, FRAME_Z = ZB + 1.3, DAIS_Z = ZB + 5.2;
export const SG = { x: 12.42, z: FRAME_Z + 1.49, front: FRAME_Z + 2.2 /* v11 next hall4r11: the boxes stand 2.2 m into the room (were 1.6) */ };      // v11 next hall4r10: the service galleries beside the board: where their watcher stands, where their parapet's face is
export const WATCHERS = [];      // v11 next hall4r8: where the galleries' watchers stand (filled by buildNave; film.js stands the black unit there)
export const NAVE = { a: 13.0, y0: 13.8, b: 5.3, as: 13.02, y0s: 14.4, bs: 5.3, spine: 1.6, top: 20.6 };
const N = NAVE, RIBC = [0.08, 0.084, 0.092], SHELL = [0.035, 0.0375, 0.042] /* v11 owner26 director: the builder's own cure for the vault reading pale under the board's light (it was 0.06, 0.064, 0.072) */, DIA = [0.05, 0.052, 0.056] /* v11 next hall4r3: the lamellae stood pale under the board's flat light in x_held_rise (it was 0.1, 0.104, 0.112) */, WARM = [2.0, 1.25, 0.55];
const pin = t => [N.a * Math.cos(t), N.y0 + N.b * Math.sin(t)], nin = t => { const x = Math.cos(t) / N.a, y = Math.sin(t) / N.b, l = Math.hypot(x, y); return [x / l, y / l]; };
const psh = t => [N.as * Math.cos(t), N.y0s + N.bs * Math.sin(t)], nsh = t => { const x = Math.cos(t) / N.as, y = Math.sin(t) / N.bs, l = Math.hypot(x, y); return [x / l, y / l]; };
const ysh = x => N.y0s + N.bs * Math.sqrt(Math.max(0, 1 - (x / N.as) * (x / N.as)));
const TSP = Math.acos(N.spine / N.as), YG = ysh(N.spine) + 0.02;      // where the glass begins; the glass's height

/** Adds the nave to the hall's buffers. B.nave (lit, vertex colours), B.line (unlit HDR strips, id in the seed), B.sky (the spine's glass), B.steel, B.lampGlow. */
export function buildNave(B, occ) {
  const g = B.nave, L = B.line, line = (id, color, fn) => L.with({ seed: id, color }, fn);
  // ---- the portals
  const oct = (x0, x1, hz, ch, y) => [[x0 + ch, y, -hz], [x1 - ch, y, -hz], [x1, y, -hz + ch], [x1, y, hz - ch], [x1 - ch, y, hz], [x0 + ch, y, hz], [x0, y, hz - ch], [x0, y, -hz + ch]];
  const RS = [[0, -0.11], [0, 0.11], [0.22, 0.24], [0.78, 0.24], [0.78, -0.24], [0.22, -0.24]], NR = 60;
  COLZ.forEach((cz, k) => {
    for (const sx of [-1, 1]) {
      const xa = sx > 0 ? NH : -NH - 2 * CS, xb = xa + 2 * CS, ta = sx > 0 ? NH : -NH - 0.8, tb = ta + 0.8, id = k * 2 + (sx > 0 ? 1 : 0), sh = p => [p[0], p[1], p[2] + cz];
      const foot = oct(xa, xb, CS, 0.2, 0).map(sh), head = oct(xa, xb, CS, 0.2, 10.8).map(sh), top = oct(ta, tb, 0.24, 0.05, N.y0).map(sh);
      g.with({ color: RIBC, max: 2.7 }, () => { g.loft(foot, head, { closed: true, center: [sx * CX, 5, cz] }); g.loft(head, top, { closed: true, center: [sx * CX, 12, cz] }); });
      g.with({ color: [0.03, 0.032, 0.036] }, () => g.box(xa - 0.02, 0, cz - CS - 0.02, xb + 0.02, 0.16, cz + CS + 0.02, 'y-'));      // a dark plinth
      for (const y of [2.7, 5.4, 8.1]) g.with({ color: [0.02, 0.021, 0.024] }, () => g.box(xa - 0.004, y - 0.012, cz - CS - 0.004, xb + 0.004, y + 0.012, cz + CS + 0.004, 'y-y+'));      // shadow gaps between the cladding's lifts
      const fx = sx * (NH - 0.006); line(id, WARM, () => L.quad([fx, 8.4, cz - 0.04], [fx, 8.4, cz + 0.04], [fx, N.y0, cz + 0.04], [fx, N.y0, cz - 0.04], [-sx, 0, 0]));
    }
    const sec = t => { const p = pin(t), n = nin(t); return RS.map(([r, w]) => [p[0] + n[0] * r, p[1] + n[1] * r, cz + w]); };
    for (let i = 0; i < NR; i++) { const t0 = Math.PI * i / NR, t1 = Math.PI * (i + 1) / NR, tm = (t0 + t1) / 2, pm = pin(tm), nm = nin(tm);
      g.with({ color: RIBC }, () => g.loft(sec(t0), sec(t1), { closed: true, center: [pm[0] + nm[0] * 0.45, pm[1] + nm[1] * 0.45, cz] }));
      const a = pin(t0), b = pin(t1), na = nin(t0), nb = nin(t1), e = 0.006, id = k * 2 + (tm < Math.PI / 2 ? 1 : 0);
      line(id, WARM, () => L.quad([a[0] - na[0] * e, a[1] - na[1] * e, cz - 0.04], [a[0] - na[0] * e, a[1] - na[1] * e, cz + 0.04], [b[0] - nb[0] * e, b[1] - nb[1] * e, cz + 0.04], [b[0] - nb[0] * e, b[1] - nb[1] * e, cz - 0.04], [-nm[0], -nm[1], 0])); }
  });
  // ---- the shell, its lamella diagrid, the spine
  const z0 = FRAME_Z, z1 = ZF, NS = 30, flank = s => (s > 0 ? [0, TSP] : [Math.PI - TSP, Math.PI]);
  for (const s of [-1, 1]) { const [ta, tb] = flank(s);
    g.with({ color: SHELL, style: 1, ao: () => 0.8 }, () => { for (let i = 0; i < NS; i++) { const t0 = ta + (tb - ta) * i / NS, t1 = ta + (tb - ta) * (i + 1) / NS, a = psh(t0), b = psh(t1), n = nsh((t0 + t1) / 2);
      for (let z = z0; z < z1 - 1e-3; z += 4.735) { const zb = Math.min(z1, z + 4.735); g.quad([a[0], a[1], z], [a[0], a[1], zb], [b[0], b[1], zb], [b[0], b[1], z], [-n[0], -n[1], 0]); } } });
    // diagrid: lamella ribs from portal to portal, crossing at mid bay
    const at = (u, z) => { const t = ta + (tb - ta) * u, p = psh(t), n = nsh(t); return { p: [p[0] - n[0] * 0.13, p[1] - n[1] * 0.13, z], n: [n[0], n[1], 0] }; };
    const member = (u0, zA, u1, zB) => { const K = 7; let prev = null;
      for (let i = 0; i <= K; i++) { const f = i / K, c = at(u0 + (u1 - u0) * f, zA + (zB - zA) * f), c2 = at(u0 + (u1 - u0) * Math.min(1, f + 0.02), zA + (zB - zA) * Math.min(1, f + 0.02)), c0 = at(u0 + (u1 - u0) * Math.max(0, f - 0.02), zA + (zB - zA) * Math.max(0, f - 0.02));
        const d = new THREE.Vector3(c2.p[0] - c0.p[0], c2.p[1] - c0.p[1], c2.p[2] - c0.p[2]).normalize(), n3 = new THREE.Vector3(...c.n), lat = new THREE.Vector3().crossVectors(d, n3).normalize();
        const q = (a, b) => [c.p[0] + lat.x * a + n3.x * b, c.p[1] + lat.y * a + n3.y * b, c.p[2] + lat.z * a + n3.z * b], ring = [q(-0.065, -0.14), q(0.065, -0.14), q(0.065, 0.14), q(-0.065, 0.14)];
        if (prev) g.loft(prev.ring, ring, { closed: true, center: [(prev.c[0] + c.p[0]) / 2, (prev.c[1] + c.p[1]) / 2, (prev.c[2] + c.p[2]) / 2] }); prev = { ring, c: c.p }; } };
    g.with({ color: DIA, style: 0.75 /* v11 next hall4r3: the lamellae three quarters matte: at 0.05 they still mirrored the board at a grazing angle */, ao: () => 0.9 }, () => { for (let k = 0; k < COLZ.length - 1; k++) { const zA = COLZ[k] - 0.24, zB = COLZ[k + 1] + 0.24, zm = (zA + zB) / 2;
      for (let i = 0; i < 3; i++) for (const [a, b] of [[zA, zm], [zm, zB]]) { member(i / 3, a, (i + 1) / 3, b); member((i + 1) / 3, a, i / 3, b); } } });
    // the spine's curb
    { const t = s > 0 ? TSP : Math.PI - TSP, p = psh(t), n = nsh(t), tx = -n[1], ty = n[0], q = (a, b, z) => [p[0] + tx * a + n[0] * b, p[1] + ty * a + n[1] * b, z];
      g.with({ color: RIBC }, () => g.loft([q(-0.13, -0.42, z0), q(0.13, -0.42, z0), q(0.13, 0.06, z0), q(-0.13, 0.06, z0)], [q(-0.13, -0.42, z1), q(0.13, -0.42, z1), q(0.13, 0.06, z1), q(-0.13, 0.06, z1)], { closed: true, center: [p[0] - n[0] * 0.2, p[1] - n[1] * 0.2, (z0 + z1) / 2] })); }
  }
  B.sky.with({ uvFn: p => [(p[0] + N.spine) / (2 * N.spine), (p[2] - z0) / (z1 - z0)] }, () => { for (let z = z0; z < z1 - 1e-3; z += 4.735) B.sky.quad([-N.spine, YG, z], [N.spine, YG, z], [N.spine, YG, Math.min(z1, z + 4.735)], [-N.spine, YG, Math.min(z1, z + 4.735)], [0, -1, 0]); });
  B.steel.with({ color: [0.03, 0.033, 0.038] }, () => { for (let z = z0 + 0.6; z < z1; z += 1.0) B.steel.box(-N.spine, YG - 0.1, z - 0.02, N.spine, YG - 0.01, z + 0.02, 'y+'); B.steel.box(-0.035, YG - 0.14, z0, 0.035, YG - 0.01, z1, 'y+'); });
  // ---- the two end walls above the old ceiling line; over the board: fins from the Eye's centre and three arcs round it
  for (const [z, fz] of [[z0, 1], [z1, -1]]) g.with({ color: SHELL, style: 1, ao: () => 0.85 }, () => { const M = 52; for (let i = 0; i < M; i++) { const xa = -N.as + 2 * N.as * i / M, xb = -N.as + 2 * N.as * (i + 1) / M;
    g.quad([xa, CEIL - 0.02, z], [xb, CEIL - 0.02, z], [xb, Math.max(CEIL, Math.min(ysh(xb), YG + 0.2)), z], [xa, Math.max(CEIL, Math.min(ysh(xa), YG + 0.2)), z], [0, 0, fz]); } });
  // v11 next hall4r12: (the radial fins and the three arcs over the board are OUT: seen from the hall they were thin edges; the canopy below takes their place)
  // v11 next hall4r10: THE WALL THE EYE LIVES IN. It was a flat card: the board in a cast frame, 1.2 m of plain wall each side, two tall banners on it. Now:
  //   a black back panel over the flanks and the band over the frame; on each flank four full-height blades turned towards the Eye, deeper towards the piers
  //   (0.34 to 0.6 m), so the board sits in a splayed throat; a deep hood round the frame (head and cheeks, 0.9 m), dark, that only the board lights; the
  //   radial fins over it start at the hood and stand 0.85 / 0.45 m proud. Nothing here emits: the one light on all of it is the board's own (a RectAreaLight
  //   a metre behind this face), which rakes every edge that stands into the room. The aisles' end walls over the galleries get the side walls' blades, and
  //   in each of those two nooks beside the board a watcher stands (WATCHERS: the service galleries).
  { const zf = z0, FX = TS.width / 2 + 0.76, FY0 = TS.center[1] - TS.height / 2 - 0.76, FY1 = TS.center[1] + TS.height / 2 + 0.76, BASE = 0.54;
    g.with({ color: [0.022, 0.023, 0.026], style: 1, ao: () => 0.5 }, () => { for (const sx of [-1, 1]) g.quad([Math.min(sx * FX, sx * (NH - 0.05)), BASE, zf + 0.012], [Math.max(sx * FX, sx * (NH - 0.05)), BASE, zf + 0.012], [Math.max(sx * FX, sx * (NH - 0.05)), CEIL, zf + 0.012], [Math.min(sx * FX, sx * (NH - 0.05)), CEIL, zf + 0.012], [0, 0, 1]);
      g.quad([-FX, FY1, zf + 0.012], [FX, FY1, zf + 0.012], [FX, CEIL, zf + 0.012], [-FX, CEIL, zf + 0.012], [0, 0, 1]); });
    // v11 next hall4r12: THE PORTAL. The four blades of each flank and the thin hood are out (r10, r11: at film size neither read in the blue). In their place
    //   FORMS THAT FACE THE HALL: (a) a splayed reveal round the board, cheeks and head: 0.95 m wide across, 1.4 m deep, a frame's bevel (low at the board, proud at its outer edge), pale, so
    //   its whole face looks at the hall AND at the board's light; (b) over it a CANOPY of three tiers, each 1.4 m high and leaning out over the hall (its
    //   face looks down at the board, which lights it), the width of the vault at its height (24, 20 and 11 m), cut into coffers by deep ribs; (c) on the
    //   aisles' end walls, each side, three pylons a metre wide from the floor to the aisle roof, turned to the board. Nothing emits; the board's wash only.
    { const RW = 0.95, RD = 1.4, PALE = [0.16, 0.168, 0.184], DARK = [0.05, 0.052, 0.058];
      g.with({ color: PALE, ao: () => 0.95, max: 1.6 }, () => { for (const sx of [-1, 1]) { const xa = sx * FX, sec = y => [[xa, y, zf], [xa + sx * RW, y, zf + RD], [xa + sx * (RW + 0.1), y, zf + RD - 0.04], [xa + sx * (RW + 0.12), y, zf]]; g.loft(sec(BASE + 0.3), sec(FY1 + RW), { closed: true, center: [xa + sx * 0.7, 8.5, zf + 0.4] }); }      // (a frame's bevel: low at the board, proud at its outer edge)
      });
      { const top = x => [[x, FY1, zf], [x, FY1 + RW, zf + RD], [x, FY1 + RW + 0.1, zf + RD - 0.04], [x, FY1 + RW + 0.12, zf]]; g.with({ color: [0.1, 0.105, 0.116] /* v11 next hall4r13: the head is PALE again (the new Eye lays no dark veil on it: look 2; it was near black against the old hologram's veil). A little under the cheeks' 0.16: at their level it was the brightest thing over the board in x_held_rise */ /* (at 0.06 the board's wash still made it half as pale as the cheeks, and the veil still stood on it) */, ao: () => 0.95, max: 1.6 }, () => g.loft(top(-FX - RW), top(FX + RW), { closed: true, center: [0, FY1 + 0.7, zf + 0.4] })); }      // (its own block: a colour set inside another block's colour did not take: the head stayed pale through two checks)      // (the head is DARK from end to end: over the board the Eye's own hologram lays a dark veil, and on a pale head, even on a head pale only at its ends, it stood as a black half-disc over the Eye in the far wides: finals, sheets/hd2_portal_final.jpg. The cheeks are pale.)      // (the finals: over the board's middle the Eye's own hologram lays a dark veil: on a pale head it stood as a black half-disc over the Eye in the far wides. The head's middle 16 m is dark; its ends and the cheeks are pale)
      // the canopy
      const tiers = [[FY1 + RW + 0.2, 1.4], [FY1 + RW + 1.65, 1.4], [FY1 + RW + 3.1, 1.3]];
      tiers.forEach(([y0, h], k) => { const y1 = y0 + h, hw = Math.max(1.2, N.as * Math.sqrt(Math.max(0, 1 - Math.pow((y1 - N.y0s) / N.bs, 2))) - 0.25), za = zf + 0.25 + 0.55 * k, zb2 = za + 0.6, n = Math.max(2, Math.round(2 * hw / 2.4));
        g.with({ color: k < 9 ? [0.1, 0.105, 0.116] /* v11 next hall4r13: the canopy pale again, all three tiers */ : k === 1 ? [0.022, 0.023, 0.026] /* (the follow-up: the faint dome left on the middle tier in x_held_rise and rs_eye: dark too) */ : [0.075, 0.079, 0.087] /* (the lowest tier near black: the veil reaches it) */ /* (look 1: at the bevel's 0.16 the canopy showed the dark veil of the Eye's own hologram as a black half-disc over the board: toned down) */, ao: () => 0.95, max: 1.4 }, () => g.loft([[-hw, y0, za], [-hw, y1, zb2], [-hw, y1, zf], [-hw, y0, zf]], [[hw, y0, za], [hw, y1, zb2], [hw, y1, zf], [hw, y0, zf]], { closed: true, center: [0, (y0 + y1) / 2, zf + 0.2] }));
        g.with({ color: DARK, max: 1.4 }, () => { for (let i = 0; i <= n; i++) { const x = -hw + 2 * hw * i / n; g.box(x - 0.07, y0 - 0.04, zf, x + 0.07, y1 + 0.02, zb2 + 0.28, 'z-'); } g.box(-hw, y0 - 0.09, zf, hw, y0, za + 0.3, 'z-'); }); });
    }
    // the service galleries: a box each side of the board at the galleries' level, standing 1.6 m into the room off the flank: slab, a solid parapet with the
    //   galleries' coping height and a steel rail, a dark bronze band under the coping. One watcher stands in each (WATCHERS, box: true), level with the Eye.
    for (const sx of [-1, 1]) { const xa = Math.min(sx * (FX + 0.09), sx * (NH - 0.02)), xb = Math.max(sx * (FX + 0.09), sx * (NH - 0.02)), zb = SG.front, RT = RAIL_TOP;
      g.with({ color: [0.15, 0.158, 0.172] /* v11 next hall4r11: paler (was the ribs' 0.08): the boxes must be seen in the blue */, ao: () => 0.85, max: 1.2 }, () => { g.box(xa, GY - 0.42, zf, xb, GY, zb); g.box(xa, GY, zb - 0.3, xb, RT, zb); const xi = sx * (FX + 0.09); g.box(Math.min(xi, xi + sx * 0.16), GY, zf, Math.max(xi, xi + sx * 0.16), RT, zb - 0.3); });
      g.with({ color: [0.105, 0.078, 0.05] }, () => g.box(xa - 0.004, RT - 0.26, zb, xb + 0.004, RT - 0.1, zb + 0.012, 'z-'));
      g.with({ color: [0.02, 0.021, 0.024] }, () => { g.box(xa - 0.004, GY - 0.03, zb, xb + 0.004, GY + 0.03, zb + 0.008, 'z-'); for (let j = 1; j < 3; j++) { const x = xa + (xb - xa) * j / 3; g.box(x - 0.006, GY + 0.03, zb, x + 0.006, RT - 0.26, zb + 0.008, 'z-'); } });
      B.steel.with({ color: [0.06, 0.065, 0.07] }, () => { const z = zb - 0.15, y = RT + 0.13; B.steel.tube([xa, y, z], [xb, y, z], 0.024, 10); for (const f of [0.12, 0.5, 0.88]) B.steel.tube([xa + (xb - xa) * f, RT, z], [xa + (xb - xa) * f, y - 0.02, z], 0.011, 6); }); }
    // v11 next hall4r12: the aisles' end walls: three PYLONS each side, a metre wide, turned 32 degrees to the board, in two lifts (under the gallery, over it)
    for (const sx of [-1, 1]) { const xa = sx * (NH + 1.5), xb = sx * (W - 0.4);
      g.with({ color: [0.022, 0.023, 0.026], style: 1, ao: () => 0.5 }, () => g.quad([Math.min(xa, xb), GY, ZB + 0.012], [Math.max(xa, xb), GY, ZB + 0.012], [Math.max(xa, xb), CEIL, ZB + 0.012], [Math.min(xa, xb), CEIL, ZB + 0.012], [0, 0, 1]));
      for (let i = 0; i < 3; i++) { const bx = xa + (xb - xa) * (i + 0.5) / 3, a = -sx * 32 * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), ring = (y, w, d) => [[-w, 0], [w, 0], [w * 0.8, d], [-w * 0.8, d]].map(([u, v]) => [bx + u * ca - v * sa, y, ZB + 0.3 + u * sa + v * ca]);
        g.with({ color: [0.16, 0.168, 0.184], ao: () => 0.9, max: 1.6 }, () => { g.loft(ring(0.84, 0.5, 0.42), ring(5.5, 0.44, 0.36), { closed: true, center: [bx, 3, ZB + 0.4] }); g.loft(ring(GY + 0.02, 0.5, 0.42), ring(CEIL - 0.4, 0.36, 0.3), { closed: true, center: [bx, 10.5, ZB + 0.4] }); }); } }
  }
  // ---- the springing: a cornice with its cove line, both sides, the hall's whole length
  for (const sx of [-1, 1]) { const xa = sx * (NH - 0.15), xb = sx * NH;
    g.with({ color: RIBC }, () => g.box(Math.min(xa, xb), 14.5, z0, Math.max(xa, xb), 14.78, z1 - 0.02));
    line(24, WARM, () => { for (let k = -1; k < COLZ.length; k++) { const za = k < 0 ? z1 - 0.3 : COLZ[k] - 0.3, zb = k === COLZ.length - 1 ? z0 + 0.1 : COLZ[k + 1] + 0.3; L.quad([xa - sx * 0.005, 14.615, za], [xa - sx * 0.005, 14.615, zb], [xa - sx * 0.005, 14.665, zb], [xa - sx * 0.005, 14.665, za], [-sx, 0, 0]); } });
    // the aisle roofs over the galleries: a dark soffit, a fin on every column line, one line that runs to the board
    const x0 = Math.min(sx * (NH + 1.2), sx * W), x1 = Math.max(sx * (NH + 1.2), sx * W);
    g.with({ color: SHELL, style: 1, ao: () => 0.7 }, () => { for (let z = ZB; z < ZF - 1e-3; z += 8) g.quad([x0, CEIL, z], [x1, CEIL, z], [x1, CEIL, Math.min(ZF, z + 8)], [x0, CEIL, Math.min(ZF, z + 8)], [0, -1, 0]); });
    g.with({ color: DIA }, () => COLZ.forEach(cz => g.box(x0, 14.25, cz - 0.17, x1, CEIL, cz + 0.17, 'y+')));
    line(25, WARM, () => { for (let k = 0; k < COLZ.length - 1; k++) L.quad([sx * 16.57, CEIL - 0.006, COLZ[k + 1] + 0.3], [sx * 16.63, CEIL - 0.006, COLZ[k + 1] + 0.3], [sx * 16.63, CEIL - 0.006, COLZ[k] - 0.3], [sx * 16.57, CEIL - 0.006, COLZ[k] - 0.3], [0, -1, 0]); });
    // the floor: one inlaid line each side of the centre aisle, from the doors to the dais
    line(26, [0.3, 0.2, 0.1], () => { for (let z = DAIS_Z + 1.4; z < ZF - 1.5; z += 8) L.quad([sx * 1.24, 0.006, z], [sx * 1.26, 0.006, z], [sx * 1.26, 0.006, Math.min(ZF - 1.5, z + 8)], [sx * 1.24, 0.006, Math.min(ZF - 1.5, z + 8)], [0, 1, 0]); });
    // the banners' light: a slot let into the fascia over them (follows params.bannerLamp); the tall pair beside the board hang under their own
    B.lampGlow.with({ color: [2.2, 1.4, 0.65] }, () => { const fx = sx * 13.045; B.lampGlow.quad([fx, RAIL_TOP - 0.185, ZB + 1.4], [fx, RAIL_TOP - 0.185, ZF - 0.6], [fx, RAIL_TOP - 0.155, ZF - 0.6], [fx, RAIL_TOP - 0.155, ZB + 1.4], [-sx, 0, 0]);
      /* v11 next hall4r10: (the tall pair beside the board and their slot are out: the flanks are blades now) */ });
    g.with({ color: [0.03, 0.032, 0.036] }, () => g.box(Math.min(sx * 13.03, sx * 13.06), RAIL_TOP - 0.21, ZB + 1.4, Math.max(sx * 13.03, sx * 13.06), RAIL_TOP - 0.185, ZF - 0.6));      // the slot's lower lip (the banners' rail)
  }
  // ---- the floor's drawing: orbits round the board's foot, inlaid from wall to wall (a pale metal that keeps a breath of light: id 27), one every 8 m, so the
  //      desks sit on rings that have the Eye for their centre
  line(27, [0.12, 0.085, 0.048], () => { for (let R = 13.3; R < 96; R += 8) { const n = Math.ceil(R * Math.PI / 0.6); let prev = null;
    for (let i = 0; i <= n; i++) { const ph = -Math.PI / 2 + Math.PI * i / n, x = R * Math.sin(ph), z = FRAME_Z + R * Math.cos(ph), ok = Math.abs(x) < W - 0.4 && z > DAIS_Z + 1.35 && z < ZF - 0.3, c = { x, z, sn: Math.sin(ph), cs: Math.cos(ph), ok };
      if (prev && prev.ok && ok) L.quad([prev.x - prev.sn * 0.035, 0.006, prev.z - prev.cs * 0.035], [prev.x + prev.sn * 0.035, 0.006, prev.z + prev.cs * 0.035], [c.x + c.sn * 0.035, 0.006, c.z + c.cs * 0.035], [c.x - c.sn * 0.035, 0.006, c.z - c.cs * 0.035], [0, 1, 0]); prev = c; } } });
  // v11 next hall4r3: THE WALLS UNDER THE GALLERIES (behind every medium shot they were the old building: grey cast blocks). Re-clad, dark, no light of their
  //   own: a black back panel, and standing off it a rank of tapered blades from a plinth rail to a head rail, eight to a bay, turned 14 degrees left and right
  //   by turns so that each takes the wall slot's amber and the hall's cold air differently; every third in dark bronze. The slot keeps its place in the middle
  //   gap of each bay (same lights, same hideBulkheads rows). Nothing here emits.
  for (const sx of [-1, 1]) for (let k = 0; k < COLZ.length - 1; k++) { const za = COLZ[k + 1] + CS, zb = COLZ[k] - CS, zc = (za + zb) / 2, xw = sx * (W - 0.02);
    g.with({ color: [0.022, 0.023, 0.026], style: 1, ao: () => 0.5 }, () => { for (const [p, q] of [[za, zc - 0.14], [zc + 0.14, zb]]) g.quad([sx * (W - 0.012), 0.3, p], [sx * (W - 0.012), 0.3, q], [sx * (W - 0.012), 5.5, q], [sx * (W - 0.012), 5.5, p], [-sx, 0, 0]); });
    g.with({ color: [0.03, 0.032, 0.036] }, () => { g.box(Math.min(sx * W, sx * (W - 0.44)), 0, za, Math.max(sx * W, sx * (W - 0.44)), 0.3, zb, 'y-'); g.box(Math.min(sx * W, sx * (W - 0.3)), 5.5, za, Math.max(sx * W, sx * (W - 0.3)), 5.72, zb); });
    for (let i = 0; i < 8; i++) { const z = zc + (i - 3.5) * 0.78, a = (i % 2 ? 1 : -1) * 14 * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), bronze = i % 3 === 1;
      const ring = (y, d, t) => [[0, -t], [d, -t], [d, t], [0, t]].map(([u, w]) => [xw - sx * (u * ca - w * sa), y, z + (u * sa + w * ca)]), A = ring(0.3, 0.37, 0.036), Bt = ring(5.5, 0.17, 0.026);
      g.with({ color: bronze ? [0.105, 0.078, 0.05] : [0.058, 0.061, 0.068], ao: () => 0.85, max: 1.4 }, () => g.loft(A, Bt, { closed: true, center: [xw - sx * 0.12, 2.9, z] })); } }
  // v11 next hall4r13: THE THREE WEAKEST ROOMS OF THE SURVEY (sheets/survey_*.jpg), built:
  //   (a) THE ENTRANCE WALL (rs_up, rs_him: a flat dark card with a door in it): the doors stand in a portal of their own, the board's in small: two bevelled
  //       cheeks and a head (0.7 m across, 0.9 deep), over it a canopy of two leaning coffered tiers; a cornice with a bronze line at 12.6 m across the wall.
  //       UNLIT and no paler than the wall's blades: he stands before it.
  //   (b) THE GALLERIES' BACK WALLS (x_held_round, x_held_ten, h2_up, x_held_dark: bare wall between slit windows): a pilaster on every column line from the
  //       gallery floor to the aisle roof, a bronze dado rail and a deep cornice between them. The windows are not touched (the moon's shafts come through them).
  //   (c) THE PIERS AT THE FLOOR (x_fight_thrown, x_fight_across, h2_place, g11_look: plain grey sticks): fluted: two dark channels down the nave face and
  //       one down each flank, to 8.4 m, between bronze bands at 0.9 and 8.4 m.
  { const DW = 2.0, DH = 5.0, CW = 0.7, CD = 0.9, zw = ZF, WALLC = [0.058, 0.061, 0.068], DK = [0.02, 0.021, 0.024], BRZ = [0.105, 0.078, 0.05];
    g.with({ color: WALLC, ao: () => 0.9, max: 1.6 }, () => { for (const sx of [-1, 1]) { const xa = sx * (DW + 0.35), sec = y => [[xa, y, zw], [xa + sx * CW, y, zw - CD], [xa + sx * (CW + 0.08), y, zw - CD + 0.04], [xa + sx * (CW + 0.1), y, zw]]; g.loft(sec(0), sec(DH + 0.45 + CW), { closed: true, center: [xa + sx * 0.5, 3, zw - 0.3] }); }
      const top = x => [[x, DH + 0.45, zw], [x, DH + 0.45 + CW, zw - CD], [x, DH + 0.53 + CW, zw - CD + 0.04], [x, DH + 0.55 + CW, zw]]; g.loft(top(-DW - 0.35 - CW), top(DW + 0.35 + CW), { closed: true, center: [0, DH + 0.9, zw - 0.3] }); });
    [[DH + 1.35, 1.5, 5.2], [DH + 2.95, 1.5, 4.2]].forEach(([y0, h, hw], k) => { const y1 = y0 + h, za = zw - 0.2 - 0.4 * k, zb = za - 0.5;
      g.with({ color: WALLC, ao: () => 0.9, max: 1.4 }, () => g.loft([[-hw, y0, za], [-hw, y1, zb], [-hw, y1, zw], [-hw, y0, zw]], [[hw, y0, za], [hw, y1, zb], [hw, y1, zw], [hw, y0, zw]], { closed: true, center: [0, (y0 + y1) / 2, zw - 0.15] }));
      g.with({ color: DK, max: 1.4 }, () => { for (let i = 0; i <= 4; i++) { const x = -hw + 2 * hw * i / 4; g.box(x - 0.06, y0 - 0.03, zb - 0.22, x + 0.06, y1 + 0.02, zw, 'z+'); } }); });
    g.with({ color: WALLC, max: 1.6 }, () => g.box(-NH + 0.3, 12.82, zw - 0.5, NH - 0.3, 13.2, zw, 'z+')); g.with({ color: BRZ }, () => g.box(-NH + 0.3, 13.2, zw - 0.52, NH - 0.3, 13.26, zw, 'z+'));
    // v11 next hall4r14: (b) the galleries' pilasters, rail and cornice and (c) the piers' flutes and bands are OUT AGAIN: with their own light (look 1) they
    //   still could not be told from live in x_held_round, x_held_ten, x_fight_thrown, x_fight_across, h2_place or g11_look: cost for nothing.
  }
  // v11 next hall4r10: THE SIDE WALLS AT CLOSE RANGE (the low shots: rs_low, h2_up, x_held_*). The galleries' fronts were the old building's precast band and the
  //   piers plain lofts. Now each bay's front is clad between its piers: a graphite panel in six leaves with shadow gaps, a bronze rail under it and one under
  //   the coping's lip (the banners' slot and rail stay where they are, above it); each pier has a bronze shoe on its plinth and, under its light line, the
  //   same line continued to the floor as an unlit bronze inlay. Nothing here emits.
  for (const sx of [-1, 1]) { const BRZ = [0.105, 0.078, 0.05], fx = sx * 13.072, o = (a, b) => [Math.min(a, b), Math.max(a, b)];
    for (let k = -1; k < COLZ.length; k++) { const za = k === COLZ.length - 1 ? ZB + 1.4 : COLZ[k + 1] + CS, zb = k < 0 ? ZF - 0.05 : COLZ[k] - CS; if (zb - za < 0.5) continue; const n = Math.max(1, Math.round((zb - za) / 1.13));
      g.with({ color: [0.046, 0.048, 0.054], style: 0.75, ao: () => 0.9 }, () => g.quad([fx, 5.56, za], [fx, 5.56, zb], [fx, 7.37, zb], [fx, 7.37, za], [-sx, 0, 0]));
      g.with({ color: [0.012, 0.012, 0.014] }, () => { for (let j = 1; j < n; j++) { const z = za + (zb - za) * j / n; g.box(...o(fx - sx * 0.003, fx).slice(0, 1), 5.56, z - 0.005, o(fx - sx * 0.003, fx)[1], 7.37, z + 0.005); } });
      g.with({ color: BRZ, max: 1.2 }, () => { for (const [ya, yb, d] of [[5.5, 5.56, 0.05], [7.33, 7.37, 0.03]]) { const [x0, x1] = o(sx * 13.1, fx - sx * d); g.box(x0, ya, za, x1, yb, zb); } }); }
    COLZ.forEach(cz => { const xa = sx > 0 ? NH : -NH - 2 * CS, xb = xa + 2 * CS, px = sx * (NH - 0.004);
      g.with({ color: BRZ }, () => { g.box(xa - 0.03, 0.16, cz - CS - 0.03, xb + 0.03, 0.215, cz + CS + 0.03, 'y-'); g.quad([px, 0.215, cz - 0.04], [px, 0.215, cz + 0.04], [px, 8.4, cz + 0.04], [px, 8.4, cz - 0.04], [-sx, 0, 0]); }); }); }
  // v11 next hall4r4: THE ENTRANCE WALL AND THE END WALLS UNDER THE GALLERIES, clad as the side walls are (hall4r3): a black back panel and a rank of tapered blades
  //   standing off it, turned 14 degrees by turns, every third in dark bronze; nothing emits. On the entrance wall they stand 12.3 m tall each side of the door's
  //   surround (the door, its surround, the clock over it and the wall above them are as they were). rank(p0, p1, y0, y1, into): from p0 to p1 along the wall.
  { const rank = (p0, p1, y0, y1, into, d0, d1) => { const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), tx = (p1[0] - p0[0]) / L, tz = (p1[1] - p0[1]) / L, n = Math.max(1, Math.floor((L - 0.3) / 0.78)), off = (L - (n - 1) * 0.78) / 2, e = 0.012;
      g.with({ color: [0.022, 0.023, 0.026], style: 1, ao: () => 0.5 }, () => g.quad([p0[0] + into[0] * e, y0, p0[1] + into[1] * e], [p1[0] + into[0] * e, y0, p1[1] + into[1] * e], [p1[0] + into[0] * e, y1, p1[1] + into[1] * e], [p0[0] + into[0] * e, y1, p0[1] + into[1] * e], [into[0], 0, into[1]]));
      const bx = (a, b, ya, yb, dep) => g.box(Math.min(a[0], b[0], a[0] + into[0] * dep, b[0] + into[0] * dep), ya, Math.min(a[1], b[1], a[1] + into[1] * dep, b[1] + into[1] * dep), Math.max(a[0], b[0], a[0] + into[0] * dep, b[0] + into[0] * dep), yb, Math.max(a[1], b[1], a[1] + into[1] * dep, b[1] + into[1] * dep));
      g.with({ color: [0.03, 0.032, 0.036] }, () => { bx(p0, p1, y0 - 0.3, y0, 0.44); bx(p0, p1, y1, y1 + 0.22, 0.3); });
      for (let i = 0; i < n; i++) { const s = off + i * 0.78, bxp = p0[0] + tx * s + into[0] * 0.02, bzp = p0[1] + tz * s + into[1] * 0.02, a = (i % 2 ? 1 : -1) * 14 * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
        const ring = (y, d, t) => [[0, -t], [d, -t], [d, t], [0, t]].map(([u, w]) => [bxp + into[0] * (u * ca - w * sa) + tx * (u * sa + w * ca), y, bzp + into[1] * (u * ca - w * sa) + tz * (u * sa + w * ca)]);
        g.with({ color: i % 3 === 1 ? [0.105, 0.078, 0.05] : [0.058, 0.061, 0.068], ao: () => 0.85, max: 1.6 }, () => g.loft(ring(y0, d0, 0.036), ring(y1, d1, 0.026), { closed: true, center: [bxp + into[0] * 0.12, (y0 + y1) / 2, bzp + into[1] * 0.12] })); } };
    for (const sx of [-1, 1]) { rank([sx * 3.1, ZF], [sx * (NH - 0.25), ZF], 0.3, 12.6, [0, -1], 0.46, 0.2);      // the entrance wall, each side of the door
      rank([sx * (NH + 1.3), ZF], [sx * (W - 0.5), ZF], 0.3, 5.5, [0, -1], 0.37, 0.17); rank([sx * (NH + 1.3), ZB], [sx * (W - 0.5), ZB], 0.84, 5.5, [0, 1], 0.37, 0.17); } }
  // v11 next hall4r5: WHO IS UP THERE. The galleries are the overseers' boxes: black units stand at the balustrade in the dark, two to most bays, each turned to
  //   the one desk (the candidates' row); from the floor a helmet and the red bar of its visor show over the coping, nothing more. They do not move; they are
  //   a presence. The bars are line id 28 (hall.params.watchers: 0 puts them out; they do not follow params.lines; they come on with the wave like every line).
  // v11 next hall4r8: THE WATCHERS ARE THE FILM'S BLACK UNIT NOW: film.js stands a small crowd of the android itself at these places (WATCHERS: x, y, z, yaw), in the
  //   overseer's shell, in a standing loop. My five ellipsoids are gone. What is left here is each one's visor bar (line id 28), at the height and size of the
  //   overseer's own bar (androidlook.js uEyeGeo, uEyeBar, at its scale 1.07), turned by the same uniform as before.
  { const tgt = [1.95, deskZ(HERO_ROW)]; WATCHERS.length = 0;
    for (const sx of [-1, 1]) for (let k = 0; k < COLZ.length - 1; k++) for (let j = 0; j < 2; j++) { if ((k * 7 + (sx > 0 ? 3 : 0) + j * 5) % 4 === 0) continue;
      const zc = (COLZ[k] + COLZ[k + 1]) / 2 + (j ? 1.9 : -1.9) + 0.3 * Math.sin(k * 2.1 + j), px = sx * 13.8, yaw = Math.atan2(tgt[0] - px, tgt[1] - zc);
      WATCHERS.push({ x: px, y: GY, z: zc, yaw, sq: sx > 0 ? -Math.PI / 2 : Math.PI / 2 /* v11 next hall4r10: (sq: the turn that faces its rail squarely) */ });
      } }      // v11 next hall4r9: (my strip at each visor is OUT: the bar is in the watchers' own shell now: androidlook.js, the crowd's bar eye)
  // v11 next hall4r9: three in one bay by the east rail (for h2_watch: one behind the other from a lens in that bay): two more beside the one that stood there
  for (const sx of [-1, 1]) WATCHERS.push({ x: sx * SG.x, y: GY, z: SG.z, yaw: Math.atan2(1.95 - sx * SG.x, deskZ(HERO_ROW) - SG.z), sq: 0, box: true });      // v11 next hall4r10: the two on the service galleries beside the board
  for (const zc of [-5.4, -7.2] /* v11 next hall4r13: nearer x_held_dark's lens (were -9.2, -11.7): 11.5 and 13 m from it, the nearest a figure at this rail can stand and be inside the frame's left edge clear of the pier at -4 */) { for (let i = WATCHERS.length - 1; i >= 0; i--) if (WATCHERS[i].x < 0 && Math.abs(WATCHERS[i].z - zc) < 1.3 && !WATCHERS[i].box) WATCHERS.splice(i, 1); WATCHERS.push({ x: -13.8, y: GY, z: zc, yaw: Math.atan2(1.95 + 13.8, deskZ(HERO_ROW) - zc), sq: Math.PI / 2, late: true }); }      // v11 next hall4r12: the two in x_held_dark's foreground (west rail): they come to the rail in THAT shot, not at REMAIN SEATED
  for (const zc of [-30.4, -32.0]) WATCHERS.push({ x: 13.8, y: GY, z: zc, yaw: Math.atan2(1.95 - 13.8, deskZ(HERO_ROW) - zc), sq: -Math.PI / 2 });
  // v11 next hall4r6: THE DOORS. The riveted steel leaves were the last of the old building. Two tall blades of the corridor's own door (jawcorr4: a flush plate of
  //   dark blue lacquer with a bright edge and one bar to pull it by), standing open into the hall where the leaves stood (same hinges, same angles, same
  //   shadow for the lobby's light). Nothing emits.
  [[-1, 92], [1, 84]].forEach(([sx, deg]) => { const m = new THREE.Matrix4().makeTranslation(sx * 2.0, 0, ZF - 0.55).multiply(new THREE.Matrix4().makeRotationY((sx < 0 ? deg : 180 - deg) * Math.PI / 180)), w = 1.98, h = 4.92, t = 0.035;
    const dk = { style: sx < 0 ? 4 : 5, drip: sx * 2.0, seed: ZF - 0.55 };      // v11 next hall4r7: (style 4 / 5 = the left / right blade: the shader swings it about its hinge (drip, seed) by uniform uDoor: 1 = open as built, 0 = shut)
    g.with({ m, color: [0.012, 0.02, 0.046], ao: () => 0.95, ...dk }, () => g.box(0.012, 0.03, -t, w, h, t));
    g.with({ m, color: [0.36, 0.37, 0.4], ...dk }, () => { g.box(w - 0.03, 0.03, -t - 0.004, w + 0.004, h, t + 0.004); g.box(0.012, 0.0, -t - 0.006, w, 0.16, t + 0.006); for (const s of [-1, 1]) g.tube([w - 0.28, 0.9, s * (t + 0.05)], [w - 0.28, 2.3, s * (t + 0.05)], 0.014, 8, 3); });
    B.shadow.with({ m }, () => B.shadow.box(0.012, 0.03, -t, w, h, t)); });
  // v11 next hall4r8: (THE ROWS' SILLS and their successors, the row markers at the aisle ends, are OUT: neither could be seen in the nave's wides (hall4r7, hall4r8 look 1). Nothing unseen stays in the film. Line id 29 and the texture uSill are unused.)
  // ---- what the moon must not see: the roof and the wall heads above the old lid, for the shadow pass only (the vault and the haze under it stay unlit by it)
  occ(-W - 1, N.top - 0.3, ZB - 1, W + 1, N.top, ZF + 1, 2); occ(-W - 1, CEIL + 1.4, ZB - 1, -W, N.top, ZF + 1, 2); occ(W, CEIL + 1.4, ZB - 1, W + 1, N.top, ZF + 1, 2);
  occ(-W - 1, CEIL + 1.4, ZB - 1, W + 1, N.top, ZB, 2); occ(-W - 1, CEIL + 1.4, ZF, W + 1, N.top, ZF + 1, 2);
}

/** The wall light under the galleries (in place of the caged bulkhead lamp, same place, same frame: on the wall at the origin, +Z into the room): a flush slot. */
export function sconceGeos(Geo) {
  const body = new Geo(true), glass = new Geo(true);
  body.with({ color: [0.035, 0.037, 0.042] }, () => { body.box(-0.07, -0.44, 0, 0.07, 0.44, 0.018, 'z-'); body.box(-0.07, -0.44, 0.018, -0.03, 0.44, 0.03, 'z-'); body.box(0.03, -0.44, 0.018, 0.07, 0.44, 0.03, 'z-'); });
  glass.with({ max: 0.2, colorFn: p => { const k = 1 - 0.55 * Math.abs(p[1]) / 0.4; return [5.0 * k, 2.6 * k, 0.75 * k]; } }, () => glass.quad([-0.03, -0.4, 0.019], [0.03, -0.4, 0.019], [0.03, 0.4, 0.019], [-0.03, 0.4, 0.019], [0, 0, 1]));
  return { body: body.toGeometry(), glass: glass.toGeometry() };
}

/** The nave's two materials. U: the hall's shared uniforms (noise, bounce, sky, wallFill, lineLv[32], lineCol). env: the hall's environment map. */
export function naveMaterials(U, env) {
  const nave = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55, envMap: env, envMapIntensity: 0.55 });
  nave.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uNoise: U.noise, uBounce: U.bounce, uSky: U.sky, uWallFill: U.wallFill, uLineCol: U.lineCol, uStar: U.star, uLineRed: U.lineRed, uWaveZ: U.waveZ, uWaveDir: U.waveDir, uWatch: U.watch, uDoor: U.door, uEyeWash: U.eyeWash, uRelief: U.relief });      // v11 next hall4r6: (uWatch: THE WATCHERS ARE NOT STATUES: x, z of whom they watch, and the time)      // v11 next hall4r3: (uWaveZ: the light running down the nave)      // v11 next hall4r2: (uStar, uLineRed)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSurf; uniform vec3 uWatch; uniform float uDoor; varying vec3 vNvP; varying vec3 vNvN; varying float vNvAo; varying float vNvSt;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n if (aSurf.y > 3.5) { float da = (aSurf.y < 4.5 ? -1.6057 : 1.4661) * (1.0 - uDoor), dc = cos(da), ds = sin(da); vec2 dq = transformed.xz - aSurf.zw; transformed.xz = aSurf.zw + vec2(dq.x * dc + dq.y * ds, -dq.x * ds + dq.y * dc); } else if (aSurf.y > 2.5) { vec2 pv = aSurf.zw, d0 = vec2(1.95 - pv.x, ${deskZ(HERO_ROW).toFixed(2)} - pv.y), d1 = uWatch.xy - pv; float wa = clamp(atan(d1.x, d1.y) - atan(d0.x, d0.y), -1.4, 1.4) + 0.03 * sin(uWatch.z * 0.37 + pv.y * 1.7) + 0.012 * sin(uWatch.z * 1.3 + pv.x); float wc = cos(wa), ws = sin(wa); vec2 wq = transformed.xz - pv; transformed.xz = pv + vec2(wq.x * wc + wq.y * ws, -wq.x * ws + wq.y * wc); }`)      // v11 next hall4r6: each watcher turns, whole, after the one it watches (the candidate's head, wherever it is taken), and is never quite still
      .replace('#include <project_vertex>', '#include <project_vertex>\n vNvP = (modelMatrix * vec4(transformed, 1.0)).xyz; vNvN = normalize(mat3(modelMatrix) * objectNormal); vNvAo = aSurf.x; vNvSt = aSurf.y > 2.5 ? 0.0 : aSurf.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; uniform vec3 uBounce; uniform vec3 uSky; uniform vec3 uWallFill; uniform vec3 uLineCol; uniform vec3 uEyeWash; uniform vec3 uRelief; uniform float uWaveZ; uniform float uWaveDir; float nvWave(float z) { if (uWaveDir < 0.0) return 1.0 - smoothstep(uWaveZ - 1.0, uWaveZ + 5.0, z); return smoothstep(uWaveZ - 5.0, uWaveZ + 1.0, z) * (1.0 + step(-900.0, uWaveZ) * 2.5 * exp(-pow((z - uWaveZ) / 7.0, 2.0))); } uniform float uStar; uniform vec4 uLineRed; varying vec3 vNvP; varying vec3 vNvN; varying float vNvAo; varying float vNvSt;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 nvA = texture2D(uNoise, vNvP.zy * 0.23 + vNvP.x * 0.17), nvB = texture2D(uNoise, vec2(vNvP.z * 0.021 + vNvP.x * 0.4, vNvP.y * 1.9 + vNvP.x * 0.9));
        diffuseColor.rgb *= 0.88 + 0.2 * nvA.g + 0.08 * (nvB.b - 0.5);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(mix(roughnessFactor, 0.74, vNvSt) + (nvB.g - 0.5) * 0.22 + (nvA.r - 0.5) * 0.1, 0.16, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 0.1, vNvSt);')      // the shell (aSurf.y = 1) is matte: it takes the Eye's light as a glow, not as a white glare at grazing angles
      // v11 next hall4r2: the shell gives the board's light back as a glow only: seen low from the doors' end it mirrored the 22 x 9 m board at a grazing angle and
      // stood as a white lid over x_held_rise whatever its colour (the highlight of a dielectric does not know the albedo): its Fresnel rise is taken out
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90 = mix(material.specularF90, 0.06, vNvSt); material.specularColor *= mix(1.0, 0.5, vNvSt);')
      // v11 next hall4r2: THE VAULT IS THE GALAXY THE EYE IS THE CENTRE OF: points of light let into the shell (lenses of 6 to 16 cm, steady: nothing twinkles),
      // thin at the doors, thick over the board, in two arms that wind round the vault as they run to it. A point smaller than a pixel keeps its energy
      // (it is drawn a pixel wide and that much dimmer), so nothing sparkles from frame to frame. They take the Eye's colour when it turns (uLineRed).
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vNvSt > 0.5 && vNvP.y > 14.9 && abs(vNvP.x) < 13.0 && abs(vNvN.z) < 0.5 && uStar > 0.0) {
          float gA = atan(vNvP.x / 13.02, max(vNvP.y - 14.4, 1e-3) / 5.3), gT = clamp((${ZF.toFixed(1)} - vNvP.z) / ${(ZF - FRAME_Z).toFixed(1)}, 0.0, 1.0);
          vec2 gP = vec2(vNvP.z, gA * 9.4) / 0.42, gI = floor(gP), gF = fract(gP) - 0.5;
          vec4 gH = texture2D(uNoise, (gI + 0.5) / 256.0 + 0.137);
          float gArm = 0.5 + 0.5 * cos(2.0 * gA - gT * gT * 11.0 - 0.6), gDen = mix(0.04, 0.62, gArm * gArm * gArm) * mix(0.3, 1.0, gT * gT);
          if (fract(gH.r * 7.31 + gH.a * 3.17) < gDen) {
            float gR = mix(0.028, 0.08, gH.g * gH.g), gPx = length(fwidth(vNvP)) * 0.75, gRe = max(gR, gPx), gD = length(gF - (gH.gb - 0.5) * 0.6) * 0.42;
            float gC = (1.0 - smoothstep(gRe - gPx * 0.5, gRe + gPx * 0.5, gD)) * (gR * gR) / (gRe * gRe);
            vec3 gCol = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.74, 0.42), step(0.8, gH.b));
            gCol = mix(gCol, vec3(1.0, 0.16, 0.08), uLineRed.w);
            totalEmissiveRadiance += gCol * (uStar * gC * (0.5 + 5.0 * gH.a * gH.a * gH.a));
          }
        }`)
      .replace('#include <aomap_fragment>', `
        // the coves: what the light lines throw on the vault beside them (no lamp: it is here), the night that falls through the spine, the hall's own glow from below
        float nvUp = smoothstep(13.7, 14.9, vNvP.y) * step(abs(vNvP.x), 13.4), nvZr = abs(mod(vNvP.z, 8.0) - 4.0);
        float nvRib = exp(-max(nvZr - 0.25, 0.0) / 0.9), nvSpr = exp(-max(13.0 - abs(vNvP.x), 0.0) / 1.5), nvSp = exp(-max(abs(vNvP.x) - 1.6, 0.0) / 2.4);
        vec3 nvWash = nvUp * (uLineCol * ((2.0 * nvRib + 1.5 * nvSpr) * nvWave(vNvP.z)) + uSky * (0.5 * nvSp));
        // v11 next hall4r10: THE EYE LIGHTS THE WALL IT LIVES IN. The board is an area light a metre behind this wall's face: what stands beside it gets next to nothing
        //   from it by the light's own geometry (look 1 and 2: the blades were black). So, as with the coves: the board's colour on whatever faces the board's
        //   middle, within a few metres of its edge, on the end wall only. It turns with the Eye (red at REMAIN SEATED). No lamp.
        { vec2 nvBq = vec2(clamp(vNvP.x, -11.0, 11.0), clamp(vNvP.y, 4.0, 13.0)); float nvEw = 1.0 - smoothstep(${(FRAME_Z + 0.6).toFixed(2)}, ${(FRAME_Z + 3.4).toFixed(2)}, vNvP.z);
          // v11 next hall4r11: (the board is wide: what stands over it sees its left half with one face and its right half with the other. Two points of it, not
          //   one: the radial fins, edge on to its middle, were unlit. Reach 4.5 m, was 2.6.)
          vec3 nvN1 = normalize(vNvN), nvEa = normalize(vec3(-6.5 - vNvP.x, 8.5 - vNvP.y, ${(FRAME_Z + 4.0).toFixed(2)} - vNvP.z)), nvEb = normalize(vec3(6.5 - vNvP.x, 8.5 - vNvP.y, ${(FRAME_Z + 4.0).toFixed(2)} - vNvP.z));
          nvWash += uEyeWash * (nvEw * 0.5 * (max(dot(nvN1, nvEa), 0.0) + max(dot(nvN1, nvEb), 0.0)) * exp(-length(vNvP.xy - nvBq) / 6.0 /* v11 next hall4r12: (was 4.5) */)); }
        // v11 next hall4r14: LIGHT FOR THE RELIEF OF hall4r13 (it was unlit and could not be seen). No lamp: as the coves, a wash in this material, in the
        //   light lines' own colour (uLineCol: it goes out and turns red with them), hidden at source, grazing: (x) from slots at the piers' feet up the flutes,
        //   gone by 7 m; (y) from a cove at the galleries' floor up the back walls' pilasters; (z) a line in the reveal of the doors' portal, on the faces
        //   that look across the doorway. uRelief = the three levels (hall.params.relief; a row may put one out where it would stand behind a head).
        { float rvAx = abs(vNvP.x);      // (look 1: the piers' and the galleries' washes did not make their relief read: out with the relief; the doors' stays)
          float rvDoor = step(${(ZF - 1.05).toFixed(2)}, vNvP.z) * step(rvAx, 3.2) * step(vNvP.y, 6.3) * max(dot(normalize(vNvN), vec3(-sign(vNvP.x), 0.0, 0.0)), 0.0) + step(${(ZF - 1.05).toFixed(2)}, vNvP.z) * step(rvAx, 3.2) * step(5.3, vNvP.y) * step(vNvP.y, 6.3) * max(-vNvN.y, 0.0);
          nvWash += uLineCol * (uRelief.z * rvDoor); }
        float nvDown = pow(0.5 - 0.5 * vNvN.y, 1.3), nvVert = 1.0 - abs(vNvN.y);
        reflectedLight.indirectDiffuse += (nvWash + uBounce * (nvDown * (0.5 + 0.9 * smoothstep(9.0, 15.0, vNvP.y))) + uWallFill * (0.6 * nvVert)) * BRDF_Lambert(diffuseColor.rgb + vec3(0.02));
        reflectedLight.indirectDiffuse *= vNvAo; reflectedLight.indirectSpecular *= vNvAo;
        #include <aomap_fragment>`); };
  nave.customProgramCacheKey = () => 'halden-nave7';
  const line = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  line.onBeforeCompile = sh => { sh.uniforms.uLineLv = U.lineLv; sh.uniforms.uLineRed = U.lineRed; sh.uniforms.uLineRedV = U.lineRed; sh.uniforms.uWaveZ = U.waveZ; sh.uniforms.uWaveDir = U.waveDir; sh.uniforms.uWatch = U.watch; sh.uniforms.uSill = U.sill;      // v11 next hall4r2: the lines take the Eye's colour when it turns red
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSurf; uniform float uLineLv[32]; uniform sampler2D uSill; uniform vec3 uWatch; uniform vec4 uLineRedV; uniform float uWaveZ; uniform float uWaveDir; float nvWave(float z) { if (uWaveDir < 0.0) return 1.0 - smoothstep(uWaveZ - 1.0, uWaveZ + 5.0, z); return smoothstep(uWaveZ - 5.0, uWaveZ + 1.0, z) * (1.0 + step(-900.0, uWaveZ) * 2.5 * exp(-pow((z - uWaveZ) / 7.0, 2.0))); } varying float vLnLv;').replace('#include <begin_vertex>', `#include <begin_vertex>\n if (aSurf.w > 27.5 && aSurf.w < 28.5) { vec2 pv = aSurf.yz, d0 = vec2(1.95 - pv.x, ${deskZ(HERO_ROW).toFixed(2)} - pv.y), d1 = uWatch.xy - pv; float wa = clamp(atan(d1.x, d1.y) - atan(d0.x, d0.y), -1.4, 1.4) + 0.03 * sin(uWatch.z * 0.37 + pv.y * 1.7) + 0.012 * sin(uWatch.z * 1.3 + pv.x); float wc = cos(wa), ws = sin(wa); vec2 wq = transformed.xz - pv; transformed.xz = pv + vec2(wq.x * wc + wq.y * ws, -wq.x * ws + wq.y * wc); }`).replace('#include <project_vertex>', '#include <project_vertex>\n vLnLv = uLineLv[int(aSurf.w + 0.5)] * nvWave((modelMatrix * vec4(transformed, 1.0)).z) * (aSurf.w > 27.5 ? 1.0 + 1.2 * uLineRedV.w : 1.0); /* v11 next hall4r6: the bars of the watchers burn up together when the board turns red */ { float lnFar = smoothstep(9.0, 40.0, distance(cameraPosition, (modelMatrix * vec4(transformed, 1.0)).xyz)); if (aSurf.w > 26.5 && aSurf.w < 27.5) vLnLv *= mix(1.0, 8.0, lnFar); else if (aSurf.w > 25.5 && aSurf.w < 26.5) vLnLv *= mix(1.0, 2.2, lnFar); if (aSurf.w > 28.5 && aSurf.w < 29.5) vLnLv *= texelFetch(uSill, ivec2(int(aSurf.z + 0.5), int(aSurf.y + 0.5)), 0).r * mix(0.35, 1.0, lnFar); }'      // v11 next hall4r2: THE FLOOR'S ORBITS READ FROM AFAR: within 9 m of the lens the inlays are the quiet metal they were (under the action they must not glow); beyond 40 m they carry 8 times the light (the aisle lines 2.2), so a wide sees rings round the board's foot under 448 desks
      );
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLnLv; uniform vec4 uLineRed;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) * uLineRed.rgb, uLineRed.w) * vLnLv;'); };
  line.customProgramCacheKey = () => 'halden-nave-line9';
  return { nave, line };
}
