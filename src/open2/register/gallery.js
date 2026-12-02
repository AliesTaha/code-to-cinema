// gallery.js (v11 r3 open2, `register`). THE GALLERY of ring 27: a broad grated working deck that goes all the way round, 0.55 to 4.30 m off the wall at y 7.55
// (the engraver's rail and its carriages run in the gap behind it: nothing of the gallery stands nearer the wall than 0.50 m between y 6.04 and 8.3); a rail of
// 1.05 m either side; cantilever brackets every 2.4 m; the sodium floods on its outer kerb, hooded, aimed up and in at the cast band (their LIGHT is in every
// shader of the tower: steel.js floods(); the table's three are `air`'s THREE lights); cable trays; and THE CROWN over the top ring: twelve booms, a roost for the
// flying lamps.
//   createGallery({ R, U }) -> { group, tris, calls, floodAt(i) }
// HARD EDGES (bible B.1.6): nothing of it nearer the lens's path than 0.45 m (the path crosses the outer rail 0.7 m over it, at frame 44); no lamp over or behind a
// head: a flood's glass is 1.6 m under the overseers' heads and looks at the wall: from outside the gallery only its hood's back is seen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { steelMaterial } from './steel.js';
import { arcToO2 } from '../map.js';

const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
export function createGallery({ R, U }) { const group = new THREE.Group(); group.name = 'open2-register-gallery'; let tris = 0, calls = 0; const G = R.gallery, thH = Math.atan2(R.n[0], R.n[2]);
  const count = g => (g.index ? g.index.count : g.attributes.position.count) / 3, add = (g, m, name) => { const o = new THREE.Mesh(g, m); o.name = 'open2-register-' + name; o.frustumCulled = false; group.add(o); tris += count(g); calls++; return o; };
  const steel = steelMaterial(U, { albedo: [0.030, 0.032, 0.036], f0: [0.34, 0.36, 0.40], rough: 0.42, coat: 0.85, side: THREE.DoubleSide }), dark = steelMaterial(U, { albedo: [0.02, 0.021, 0.024], f0: [0.22, 0.23, 0.26], rough: 0.5, coat: 0.7, side: THREE.DoubleSide });
  const rIn = R.R + G.w[0], rOut = R.R + G.w[1], SEG = 360;
  // the deck: a grating (its bars and its holes are in the material: uv = metres round, metres across)
  { const g = new THREE.RingGeometry(rIn, rOut, SEG, 1); g.rotateX(-Math.PI / 2); g.translate(0, G.y, 0); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); uv.setXY(i, Math.atan2(x, z) * R.R, Math.hypot(x, z)); }
    add(g, steelMaterial(U, { albedo: [0.028, 0.030, 0.034], f0: [0.30, 0.32, 0.36], rough: 0.5, coat: 0.8, grate: true, side: THREE.DoubleSide }), 'deck'); }
  // kerbs, the rails' tubes, the corbel under the engraver's rail
  { const parts = []; const tube = (r, y, rad = 0.021) => { const t = new THREE.TorusGeometry(r, rad, 10, 720); t.rotateX(Math.PI / 2); t.translate(0, y, 0); return t; };
    for (const r of [rIn + 0.03, rOut - 0.03]) { parts.push(tube(r, G.y + G.rail, 0.024), tube(r, G.y + G.rail * 0.52, 0.016), tube(r, G.y + 0.16, 0.012)); }
    for (const [r, h] of [[rIn, 0.10], [rOut, 0.14]]) { const k = new THREE.CylinderGeometry(r, r, h, SEG, 1, true); k.translate(0, G.y + h / 2 - 0.02, 0); parts.push(k); }
    { const u = new THREE.CylinderGeometry(rOut, rOut, 0.16, SEG, 1, true); u.translate(0, G.y - 0.10, 0); parts.push(u); const v = new THREE.CylinderGeometry(rIn, rIn, 0.16, SEG, 1, true); v.translate(0, G.y - 0.10, 0); parts.push(v); }
    { const c = new THREE.RingGeometry(R.R - 0.004, R.R + 0.60, SEG, 1); c.rotateX(-Math.PI / 2); c.translate(0, 6.035, 0); parts.push(c); }
    add(mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g)), steel, 'rails'); }
  // what repeats every bay: a post either side, a bracket under the deck, a flood on the outer kerb
  const dA = G.floods.every / R.R, nBay = Math.round(2 * Math.PI / dA), M = new THREE.Matrix4(), rotY = a => new THREE.Matrix4().makeRotationY(a);
  { const parts = []; for (const r of [rIn + 0.03, rOut - 0.03]) for (const off of [0.25, 0.75]) { const p = new THREE.CylinderGeometry(0.019, 0.019, G.rail, 6); p.translate(0, G.y + G.rail / 2, r); p.rotateY(off * dA); parts.push(p); }
    // the bracket: a post at the gap's edge, a beam under the deck, a strut from the corbel out and up
    parts.push(box(0.07, 1.42, 0.07, 0, G.y - 0.77, rIn - 0.02), box(0.08, 0.14, G.w[1] - G.w[0], 0, G.y - 0.11, (rIn + rOut) / 2));
    { const L = Math.hypot(3.6, 1.32), s = box(0.06, 0.06, L, 0, 0, 0); s.rotateX(-Math.atan2(1.32, 3.6)); s.translate(0, G.y - 0.84, rIn + 1.8); parts.push(s); }
    const g = mergeGeometries(parts.map(q => q.index ? q.toNonIndexed() : q)), im = new THREE.InstancedMesh(g, steel, nBay); for (let i = 0; i < nBay; i++) im.setMatrixAt(i, rotY(thH + (G.floods.w * 0 + 0.3 - 1.2 + i * G.floods.every) / R.R)); im.frustumCulled = false; im.name = 'open2-register-bays'; group.add(im); tris += count(g) * nBay; calls++; }
  // the floods: a housing on the outer kerb, tilted up and in; its glass (radiance: the table's glow, 120) looks at the band; a hood over it and round its outer side
  { const tilt = Math.atan2(11.1 - G.floods.y, G.floods.w), body = [], glassG = new THREE.PlaneGeometry(0.30, 0.13);
    const b = box(0.36, 0.17, 0.20, 0, 0, 0.10), hood = box(0.40, 0.012, 0.30, 0, 0.092, -0.06), cheekL = box(0.012, 0.17, 0.26, -0.194, 0, -0.04), cheekR = box(0.012, 0.17, 0.26, 0.194, 0, -0.04), yoke = box(0.30, 0.05, 0.05, 0, -0.13, 0.10), foot = box(0.07, 0.10, 0.07, 0, -0.20, 0.10);
    for (const q of [b, hood, cheekL, cheekR, yoke]) { q.rotateX(tilt); body.push(q); } body.push(foot);
    glassG.rotateY(Math.PI); glassG.translate(0, 0, -0.002); glassG.rotateX(tilt);      // it looks back at the wall (-Z in its own frame), and up
    const bg = mergeGeometries(body.map(q => q.index ? q.toNonIndexed() : q)), ib = new THREE.InstancedMesh(bg, dark, nBay), ig = new THREE.InstancedMesh(glassG, steelMaterial(U, { albedo: [0, 0, 0], f0: [0.04, 0.04, 0.04], rough: 0.1, coat: 1, emit: [120 * 1.0, 120 * 0.60, 120 * 0.24], flood: 0 }), nBay);
    for (let i = 0; i < nBay; i++) { const a = thH + (0.3 + i * G.floods.every) / R.R; M.makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, G.floods.y + 0.03, R.R + G.floods.w)); ib.setMatrixAt(i, M); ig.setMatrixAt(i, M); }
    ib.frustumCulled = ig.frustumCulled = false; ib.name = 'open2-register-flood-bodies'; ig.name = 'open2-register-flood-glass'; group.add(ib, ig); tris += (count(bg) + 2) * nBay; calls += 2; }
  // ---- THE CROWN: over the top ring, twelve booms; one of them ends over the place of the hanging rain (nothing on it within 2 m of the drip line below y = 160)
  { const C = R.crown, E = arcToO2(0.3, 0, 11.0), thE = Math.atan2(E[0] - R.centre[0], E[2] - R.centre[1]), parts = [];
    for (let j = 0; j < C.booms; j++) { const a = thE + j * 2 * Math.PI / C.booms, one = [box(0.34, 0.50, C.boomLen, 0, C.y[0] + 1.65, R.R + C.boomLen / 2 - 0.4), box(0.20, 0.20, C.boomLen * 0.7, 0, C.y[0] + 2.6, R.R + C.boomLen * 0.35 - 0.4), box(0.9, 0.12, 0.9, 0, C.y[0] + 1.34, R.R + C.boomLen - 0.9)];
      { const L = Math.hypot(C.boomLen * 0.72, 2.4), s = box(0.10, 0.10, L, 0, 0, 0); s.rotateX(Math.atan2(2.4, C.boomLen * 0.72)); s.translate(0, C.y[0] + 2.75, R.R + C.boomLen * 0.36 - 0.2); one.push(s); }
      for (const q of one) { q.rotateY(a); parts.push(q); } }
    { const drum = new THREE.CylinderGeometry(R.R - 2.5, R.R - 0.4, 3.2, 96, 1, true); drum.translate(0, C.y[0] + 1.6, 0); parts.push(drum); const cap = new THREE.CircleGeometry(R.R + R.lip.out, 96); cap.rotateX(-Math.PI / 2); cap.translate(0, R.h + 0.001, 0); parts.push(cap); const top = new THREE.CircleGeometry(R.R - 2.5, 96); top.rotateX(-Math.PI / 2); top.translate(0, C.y[0] + 3.2, 0); parts.push(top); }
    add(mergeGeometries(parts.map(q => q.index ? q.toNonIndexed() : q)), steelMaterial(U, { rough: 0.45, coat: 0.7, flood: 0, side: THREE.DoubleSide }), 'crown'); }
  return { group, tris: Math.round(tris), calls, nBay, floodAt: i => arcToO2(0.3 + i * G.floods.every, G.floods.y, G.floods.w) };
}
