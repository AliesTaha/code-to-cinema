// wire.js (v11 r3 open2). THE SYSTEM `wire`: everything people put at the edge. Contract: lab/v11/open2/BIBLE.md (B.1.6 and 9.2); hand-over: lab/v11/open2/wire/README.md.
//
//   export async function createWire(rig) -> { group, update(ts, ctx, cam), frame(t, cam), stats() }
//
// What is in it (each in its own file under src/open2/wire/):
//   glsl.js    ONE light and ONE small world for the whole system: nothing here uses three's light loop; every material takes the table (rig.lightsAt) through one
//              set of uniforms, and every wet thing mirrors one analytic world (the sky, the wall of slits, the lamps, THE REGISTER and its pins behind the lens);
//   weave.js   THE CHAIN LINK: real woven pickets round THE DIAMOND (three finenesses), and THE VEIL: the same fabric drawn in a card's shader everywhere else;
//   beads.js   THE RAIN ON IT: a drop under every hook and beads along every wire as ray-cast lenses, each holding the world upside down and the tower of pins;
//              the drops that let go;
//   coil.js    THE RAZOR COIL: concertina of blade tape, every blade a shape;
//   frame.js   posts, outriggers, rails, wires, stays, the sill, the vehicle gate, the perimeter lamps' bodies, cables.
// Frames: 72 to 129 (bible B.1.6); outside them the system draws nothing.
// Random dims: 130 to 139.
import * as THREE from 'three';
import { WIRE } from './map.js';
import { makeWireUniforms, setWireUniforms } from './wire/glsl.js';
import { makeLattice, buildWoven, wovenMaterial, veilMaterial } from './wire/weave.js';
import { buildCoil, buildCoilGlow, coilGlowMaterial } from './wire/coil.js';
import { parts, steelMaterial, buildFence, buildLamps } from './wire/frame.js';
import { beadList, beadMaterial } from './wire/beads.js';
import { turnLine, hash2i } from './wire/weave.js';
import { buildTag } from './wire/tag.js';

export const WIRE_RUN = [-263.1, 201.9];      // how far both fences run (the wall is 432 m long and has two wings; the apron ends at x = -160 and 200)
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export async function createWire(rig) {
  let nBeads = 0; const group = new THREE.Group(); group.name = 'open2-wire'; const K = (rig.K && rig.K.o2 && rig.K.o2.wire) || {}, U = makeWireUniforms(), t0 = performance.now(); let tris = 0; const texs = [];
  const add = (m, name) => { if (!m) return null; if (name) m.name = name; m.frustumCulled = false; group.add(m); const g = m.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); return m; };
  const D = WIRE.diamond, O = WIRE.outer, I = WIRE.inner, [X0, X1] = WIRE_RUN;
  // ---- the fabric: the outer fence's lattice is hung on THE DIAMOND; the inner fence's on a diamond of its own ----
  const latO = makeLattice([D[0], D[1], O.z], O.mesh), latI = makeLattice([0.31, 1.47, I.z], O.mesh), h = latO.h;
  // where the outer fence is woven wire by wire: 2.1 m either side of the diamond, from the sill to 3.6 m (the lens is 0.9 m off when a wire is 3.6 pixels: by
  // then the whole frame is inside it); over the last 0.4 m the tubes thin to nothing and the veil's wires grow
  const ZM = 60, ZN0 = -44, ZN1 = 56, zone = { x0: D[0] - ZM * h, x1: D[0] + ZM * h, y1: D[1] + (ZN1 + 0.5) * h, band: 0.40 };
  const inside = (x, y) => sm(Math.min(x - zone.x0, zone.x1 - x, zone.y1 - y) / zone.band);
  if (!K.noWoven) { const fine = [], med = [], coarse = [], winAt = (m, n) => inside(D[0] + (m + 0.5) * h, D[1] + n * h);
    for (let m = -ZM; m < ZM; m++) for (let n = ZN0; n <= ZN1; n++) { const am = Math.max(Math.abs(m), Math.abs(m + 1)), an = Math.abs(n); (am <= 16 && an <= 11 ? fine : am <= 34 && an <= 26 ? med : coarse).push([m, n]); }
    const mat = wovenMaterial(U);
    // (a tube finer than the pixels it covers is paid for four times over: every triangle under a pixel still costs a 2 x 2 block of the shader. So the same turns
    //  exist coarser too, and the lens's distance from the diamond picks: the 10-sided patch inside 1.35 m, the 6-sided inside 2.3 m, 4 sides beyond.)
    const W = (units, sides, na, sc, name, near, far) => { const m = add(new THREE.Mesh(buildWoven(latO, units, sides, na, sc, winAt), mat), name); m.userData.range = [near, far]; return m; };
    W(fine, 10, 8, null, 'open2-wire-woven-fine', 0, 1.35); W(fine, 6, 4, null, 'open2-wire-woven-fine-as-mid', 1.35, 2.3); W(med, 6, 4, null, 'open2-wire-woven-mid', 0, 2.3); W(fine.concat(med), 4, 2, null, 'open2-wire-woven-mid-as-far', 2.3, 1e9); W(coarse, 4, 2, inside, 'open2-wire-woven-far', 0, 1e9); }
  if (!K.noVeil) { const card = (F, lat, zn) => { const y0 = 0.046, g = new THREE.PlaneGeometry(X1 - X0, F.h - y0, 1, 1); g.translate((X0 + X1) / 2, (F.h + y0) / 2, F.z); const m = new THREE.Mesh(g, veilMaterial(U, lat, zn)); m.renderOrder = 4; return m; };
    add(card(O, latO, K.noWoven ? null : zone), 'open2-wire-veil-outer'); add(card(I, latI, null), 'open2-wire-veil-inner'); }
  // ---- posts, outriggers, rails, the sill, the gate ----
  const steel = steelMaterial(U), tape = steelMaterial(U, { side: THREE.DoubleSide });
  const fO = buildFence(O, { zPost: O.z + 0.052, x0: X0, x1: X1, near: [-27, 21], gate: WIRE.gate, tension: [0.075, 0.78, 2.47, 4.16], stays: [[-8.1, -1], [6.9, 1], [-23.1, -1], [21.9, 1]] });
  const fI = buildFence(I, { zPost: I.z + 0.052, x0: X0, x1: X1, near: [-21, 18], gate: WIRE.gate, tension: [0.075, 1.5, 2.96], stays: [[-8.1, -1], [6.9, 1]] });
  // (posts, rails and lamp columns throw a shadow into whatever map `air` draws over them; the fabric, the veil, the coils and the beads do not)
  for (const m of [add(fO.parts.mesh(steel), 'open2-wire-steel-outer'), add(fI.parts.mesh(steel), 'open2-wire-steel-inner'), add(buildLamps(WIRE.lamps).mesh(steel), 'open2-wire-lamps')]) m.castShadow = true;
  // ---- THE RAZOR COIL on both fences: blades where the lens comes near (the inner one passes 0.4 m under it at frame 122), the plain spiral beyond ----
  const coils = [], coilLod = [], glowMat = coilGlowMaterial(U);
  if (!K.noCoil) for (const [F, na, nb, ph] of [[O, -15, 11, 0.7], [I, -9, 9, 2.1]]) { const C = { y: F.coil.y, z: F.z, R: F.coil.d / 2 / 1.035 - 0.0075, pitch: 0.21, ph };
    const nearC = buildCoil({ ...C, x0: na, x1: nb }, true), bl = add(new THREE.Mesh(nearC.geo, tape), 'open2-wire-coil-near'); coils.push({ F, C, tips: nearC.tips });
    coilLod.push({ z: F.z, x0: na, x1: nb, blades: bl, plain: add(new THREE.Mesh(buildCoil({ ...C, x0: na, x1: nb }, false, 14).geo, tape), 'open2-wire-coil-near-plain') });
    { const gm = add(new THREE.Mesh(buildCoilGlow({ ...C, x0: na, x1: nb }), glowMat), 'open2-wire-coil-soft'); gm.renderOrder = 5; }
    // (the far spiral begins where the near one ends: the same curve, x0 is the near coil's own origin so that the loops run on)
    const nL = Math.floor((na - X0) / C.pitch), nR = Math.floor((X1 - nb) / C.pitch);
    add(new THREE.Mesh(buildCoil({ ...C, x0: na - nL * C.pitch, x1: na, ph: ph - nL * 2.5 * 2 * Math.PI }, false, 14).geo, tape), 'open2-wire-coil-far'); add(new THREE.Mesh(buildCoil({ ...C, x0: nb, x1: nb + nR * C.pitch, ph: ph + ((nb - na) / C.pitch) * 2.5 * 2 * Math.PI }, false, 14).geo, tape), 'open2-wire-coil-far'); }
  // ---- the sensor cable tied along the outer fabric (a black line that wanders, under the hang's frame: it is in the approach, 96 to 103), and its box ----
  const extra = parts(), cableY = x => 0.98 + 0.065 * Math.sin(x * 2.9 + 0.4) + 0.012 * Math.sin(x * 11.0), cableDrops = [];
  { const pts = []; for (let x = -15; x <= 10.01; x += 0.06) pts.push([x, cableY(x), O.z - 0.0085]); extra.tube(pts, 0.0042, 6, 5, 0.3);
    for (let x = -14.8; x < 10; x += 0.37) { extra.box(0.0045, 0.016, 0.016, x, cableY(x), O.z - 0.0045, 5, x); extra.box(0.003, 0.004, 0.022, x + 0.003, cableY(x) + 0.008, O.z - 0.016, 5, x + 1, [0.5, 0, 0]); }
    for (let x = -4.2; x < 3.2; x += 0.012 + 0.03 * hash2i(Math.round(x * 3000), 9, 51)) cableDrops.push([x, cableY(x) - 0.0042, O.z - 0.0085, 0.0009 + 0.0014 * Math.pow(hash2i(Math.round(x * 3000), 9, 52), 2)]);
    extra.box(0.13, 0.17, 0.075, -2.1, 1.02, O.z + 0.052 + 0.085, 1, 4.4); extra.box(0.15, 0.012, 0.09, -2.1, 1.111, O.z + 0.052 + 0.085, 1, 4.6); extra.rod([-2.1, 0.06, O.z + 0.14], [-2.1, 0.94, O.z + 0.14], 0.009, 6, 5, 4.8); extra.rod([-2.1, 1.0, O.z + 0.05], [-2.1, 1.0, O.z - 0.008], 0.005, 5, 5, 4.9); }
  // ---- THE TAG: the fence's own number, stamped, wired to a hook low on the right of the hang's frame ----
  const TAGN = [-2, -1]; let tag = null;
  if (!K.noTag && !K.noWoven) { const hk = latO.node(TAGN[0], TAGN[1], 1); tag = buildTag(U, hk); add(tag.mesh, 'open2-wire-tag'); texs.push(['wire-tag', 1024, 432]);
    extra.tube([[tag.hole[0], tag.hole[1], tag.hole[2] - 0.0012], [hk[0] + 0.0016, hk[1] - 0.003, hk[2] - 0.0048], [hk[0], hk[1] + 0.0028, hk[2] - 0.001], [hk[0] - 0.0016, hk[1] - 0.003, hk[2] + 0.0046], [tag.hole[0], tag.hole[1] - 0.0004, tag.hole[2] + 0.0016], [tag.hole[0] + 0.0006, tag.hole[1] - 0.0012, tag.hole[2] - 0.0002]], 0.00042, 5, 0, 0.8);
    extra.rod([hk[0] + 0.0016, hk[1] - 0.003, hk[2] - 0.0048], [hk[0] + 0.006, hk[1] + 0.001, hk[2] - 0.0062], 0.0004, 4, 0, 0.9); extra.rod([hk[0] + 0.0016, hk[1] - 0.0034, hk[2] - 0.0048], [hk[0] + 0.0056, hk[1] + 0.0022, hk[2] - 0.0054], 0.0004, 4, 0, 0.95); }
  add(extra.mesh(steelMaterial(U, { shake: true })), 'open2-wire-cable');
  // ---- THE RAIN ON IT ----
  const lodMeshes = group.children.filter(c => /woven/.test(c.name));
  if (!K.noBeads) { const B = beadList(), SCRIPT = [[-5, 2, 106.6], [6, 3, 108.2], [-8, -1, 107.5], [3, 0, 109.6], [1, 4, 110.3], [-2, -3, 105.3], [9, -2, 104.2], [-11, 2, 103.4]], scr = new Map(SCRIPT.map(s => [s[0] + ',' + s[1], s[2]]));
    if (!K.noWoven) for (let m = -ZM; m <= ZM; m++) for (let n = ZN0; n <= ZN1; n++) { const x = D[0] + m * h, y = D[1] + n * h, w = inside(x, y); if (w <= 0.02) continue;
      if ((m + n) & 1) {      // a hook: the drop that hangs under it, in the top corner of the opening below
        const hN = hash2i(m, n, 11), key = m + ',' + n; if ((hN < 0.84 || scr.has(key)) && !(tag && m === TAGN[0] && n === TAGN[1])) { const N = latO.node(m, n, w), r = (0.0013 + 0.0024 * Math.pow(hash2i(m, n, 12), 1.25)) * (scr.has(key) ? 1.2 : 1) * (0.4 + 0.6 * w), off = 0.0036 + 0.55 * r;
          let per = 0, ph = 0; if (scr.has(key)) { per = 600; ph = ((per - 16 - scr.get(key)) % per + per) % per; } else if (hash2i(m, n, 13) < 0.10 && Math.hypot(m, n) > 14) { per = 60 + Math.floor(150 * hash2i(m, n, 14)); ph = Math.floor(per * hash2i(m, n, 15)); }
          B.add([N[0], N[1] - off, N[2]], [0, 1, 0], r, r * (1.12 + 0.22 * hash2i(m, n, 16)), 1, hN, per, ph, off); } }
      if (m < ZM) {      // the runs of this turn: beads threaded on the wire (a little under its axis: water hangs), and a small one clinging here and there
        const T = turnLine(latO, m, n, 2, inside(x + h / 2, y)), P = T.pts; for (const [a, b, s] of [[0, 1, 21], [3, 4, 22]]) { const hh = hash2i(m, n, s); if (hh > 0.62) continue;
          const u = 0.12 + 0.76 * hash2i(m, n, s + 4), p = [0, 1, 2].map(i => P[a].p[i] + (P[b].p[i] - P[a].p[i]) * u), t = P[a].t, small = hash2i(m, n, s + 8) < 0.45, r = (small ? 0.00105 + 0.0006 * hash2i(m, n, s + 9) : 0.0019 + 0.0012 * Math.pow(hash2i(m, n, s + 9), 2)) * (0.4 + 0.6 * w);
          if (small) B.add([p[0], p[1] - 0.0015 - 0.5 * r, p[2]], [0, 1, 0], r, r * 1.15, 2, hh);
          else B.add([p[0], p[1] - 0.22 * (r - 0.0015), p[2]], t, r, r * (1.45 + 0.6 * hash2i(m, n, s + 10)), 0, hh);
          // the fine ones: water standing in beads on the wire's skin, most of them under it
          if (Math.abs(m) < 30 && Math.abs(n) < 22) for (let j = 0; j < 4; j++) { const uu = hash2i(m * 5 + j, n, s + 30), q = [0, 1, 2].map(i => P[a].p[i] + (P[b].p[i] - P[a].p[i]) * uu), an = (hash2i(m * 5 + j, n, s + 31) - 0.5) * 2.6, rr = 0.00035 + 0.00045 * hash2i(m * 5 + j, n, s + 32);
            B.add([q[0] + Math.sin(an) * 0.0015 * t[1], q[1] - Math.cos(an) * 0.0015 - 0.3 * rr, q[2] - Math.sin(an) * 0.0012 * (j & 1 ? 1 : -1)], [0, 1, 0], rr, rr * 0.9, 2, uu); } } } }
    // three beads that run: each slides down its run to a hook whose drop then lets go (the scripted ones): water gathering, in the hang's frame
    if (!K.noWoven) for (const [m, n, f0, dur] of [[3, 0, 105.2, 4.0], [-5, 2, 103.3, 3.0], [6, 3, 104.6, 3.3]]) { const P = turnLine(latO, m, n, 2, 1).pts, a = P[0], b = P[1], len = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]);
      B.add([a.p[0], a.p[1] - 0.0002, a.p[2]], a.t, 0.0021, 0.0033, 3, 0.37, f0, dur, len * 0.97); }
    for (const d of cableDrops) B.add([d[0], d[1] - d[3] * 0.85, d[2]], [0, 1, 0], d[3], d[3] * 1.2, 2, d[3] * 731.0 % 1); if (tag) for (const d of tag.drops) B.add([d[0], d[1], d[2]], [0, 1, 0], d[3], d[3] * 1.3, 2, d[3] * 517.0 % 1);
    // the coils' blades: a drop on the point of every third blade that looks down; the rails' under sides; the lamp cable
    for (const c of coils) for (let i = 0; i < c.tips.length; i += 3) { const hh = hash2i(i, 5, 31), r = 0.0011 + 0.0012 * hh, drip = hash2i(i, 5, 32) < 0.06; B.add([c.tips[i], c.tips[i + 1] - r * 0.9, c.tips[i + 2]], [0, 1, 0], r, r * 1.25, 2, hh, drip ? 70 + Math.floor(120 * hash2i(i, 5, 33)) : 0, Math.floor(190 * hash2i(i, 5, 34))); }
    for (const [F, zr, xa, xb] of [[O, O.z + 0.052, -9, 7], [I, I.z + 0.052, -6, 6]]) for (let x = xa; x < xb; x += 0.018 + 0.05 * hash2i(Math.round(x * 1000), 3, 41)) { const hh = hash2i(Math.round(x * 977), 7, 42), r = 0.0013 + 0.0019 * hh * hh, drip = hash2i(Math.round(x * 977), 7, 43) < 0.05;
      B.add([x, F.h - 0.045 - 0.024 - r * 0.85, zr + 0.006 * (hh - 0.5)], [0, 1, 0], r, r * 1.2, 2, hh, drip ? 80 + Math.floor(140 * hash2i(Math.round(x * 977), 7, 44)) : 0, Math.floor(220 * hh)); }
    const bm = add(B.mesh(beadMaterial(U, { lod: false, ghost: 0.34 })), 'open2-wire-beads'); tris += B.n() * 2 - 2; nBeads = B.n(); }
  const built = Math.round(performance.now() - t0);
  const set = (f, ctx, cam) => { group.visible = f > 70.5 && f < 130.5; if (!group.visible) return; setWireUniforms(U, rig.lightsAt(f), f);
    // the woven wire is there when the lens is within 3.6 m of the diamond and whole from 2.4 m (a wire is then a pixel and more of a 1920 frame); beyond, the veil alone
    { const p = cam ? cam.pos : [D[0], D[1], -1], lod = K.lod !== undefined ? +K.lod : sm((3.6 - Math.hypot(p[0] - D[0], p[1] - D[1], p[2] - D[2])) / 1.2); U.uLod.value = lod; const dD = Math.hypot(p[0] - D[0], p[1] - D[1], p[2] - D[2]); U.uThin.value = dD > 1.7 ? 1 : 0; for (const m of lodMeshes) m.visible = lod > 0 && dD >= m.userData.range[0] && dD < m.userData.range[1];
      // the coils' blades are there when the lens is within 9 m of that fence's line; beyond, the plain spiral (a blade is then under two pixels)
      for (const c of coilLod) { const near = Math.abs(p[2] - c.z) < 9 && p[0] > c.x0 - 14 && p[0] < c.x1 + 14; c.blades.visible = near; c.plain.visible = !near; } }
    if (ctx) { U.uSubA.value = ctx.rand(130); U.uSubB.value = ctx.rand(131); U.uPx.value = (ctx.height || 1080) / 1080; }
    if (cam && cam.focal) U.uProj.value = cam.focal / 18 * 960 * U.uPx.value;
    if (cam && cam.focal) U.uLens.value.set(cam.focal * 0.001 / (2 * cam.fstop) * (cam.focal / 18) * 960 * U.uPx.value, 1 / Math.max(cam.focus, 0.05));
    // the tremor of the mesh as the fly goes through THE DIAMOND (the lens is in its plane at frame 112): it begins as the fly darts in, so that the one frame that still sees the wire (111) has it
    const amp = f < 110.9 ? 0 : 0.0021 * sm((f - 110.9) / 0.8) * Math.exp(-Math.max(f - 112, 0) / 5.0); U.uShake.value.set(D[0], D[1], amp, 2 * Math.PI * 34 * f / 24); };
  set(100, null, null);
  return { group, lattice: latO, zone, coils, uniforms: U,
    update(ts, ctx, cam) { set(rig.frameOf(ts), ctx, cam); },
    frame(t, cam) {},
    stats: () => ({ triangles: Math.round(tris), drawCalls: group.children.length, textures: texs, lights: 0, shadowMaps: 0, beads: nBeads, buildMs: built }) };
}
