// things.js (v11 r3 open2, system `apron`). What STANDS on the apron and at its edges: the five sodium masts (bodies and glass: the light is `air`'s), the
// Register's foot (plinth, the drain that takes the veils' water, steam off its gratings), the road's kerbs, the sidings' buffer stops, a wagon parked on a siding
// with a hooded engraver's arm on it, pallets of blank plates, cable drums, bollards along the sterile strip; and at the apron's edges the STORES (a long open shed
// of plate racks under white tubes, west of the Register road: the far third of frame 0) and the PLANT (tanks, a pump house, coolers that steam, by the wire to the
// east: what the saccade sweeps). Everything in O2 metres; nothing taller than 0.25 m within 3 m of the route.
import * as THREE from 'three';
import { APRON, REGISTER, WIRE } from '../map.js';
import { box, slab, bar, tube, pipe, cable, merge, metreUV, lattice, hsh, mulberry, tris } from './kit.js';
import { SIDINGS, GAUGE, roadLine } from './ground.js';

const TAU = Math.PI * 2;
/** the stores' shed and the plant: where they stand (for the hand-over and for whoever plants a thing) */
export const STORES = { x: [25.5, 38.5], z: [-116, -62], eave: 8.2, bays: 9 }, PLANT = { x: [-78, -46], z: [-13.5, -3.2] }, CRANE = { x: [20.5, 43.5], z: -74, y: 13.4 };
/** things left on the apron: [x, z, turn] */
// (bible B.1.11, item 8: `swarm` brings a straddle carrier across the apron under the dive, 88 to 100, at least 8 m from the route: to be in that frame it must
//  pass within 3 m of the wire at x 6 .. 11. So NOTHING OF THE APRON STANDS between the first siding's clearance line (x 7.5) and the road's kerb (x 11.2) north of
//  z = -10.5: the pallets and drums of the west side are a yard further south, clear of the kerb; no bollard east of x = 3.5. The hooded wagon (x 4.8 .. 7.0,
//  z -7.6 .. -2.9) and its buffer stop stay: ?k={"o2":{"apron":{"noWagon":1}}} takes them out if the carrier needs their place.)
export const PALLETS = [[8.3, -11.6, 0.05], [9.9, -11.4, -0.04], [8.3, -13.6, 0.0], [9.9, -13.7, 0.12], [-22.4, -8.2, 0.3], [-23.9, -7.1, 0.25], [-24.6, -9.3, 0.33], [9.1, -15.8, -0.1], [-27.0, -15.0, 0.1], [-25.2, -15.4, 0.05]];
export const DRUMS = [[8.3, -18.6, 0.2, 1.0], [9.9, -19.3, 0.9, 0.78], [-22.2, -4.3, -0.3, 0.9], [-26.6, -4.0, 0.5, 1.0]];
export const WAGON = { x: SIDINGS[0].x, z: [-7.6, -2.9] }, WAGON2 = { x: SIDINGS[1].x, z: [-12.8, -8.4] };

export function buildThings({ mats, glow, K = {} }) {
  const group = new THREE.Group(); group.name = 'open2-apron-things'; let ntris = 0; const far = new THREE.Group(); far.name = 'open2-apron-far'; group.add(far);
  const add = (g, m, name, to = group) => { const o = new THREE.Mesh(g, m); o.name = 'open2-apron-' + name; to.add(o); ntris += tris(g); return o; };
  const rnd = mulberry(4417), covers = [], sodAll = [], whtAll = [], lowAll = [];
  const sod = glow.sodium, wht = glow.white;
  const glowMat = (c, r) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * r, c[1] * r, c[2] * r), fog: false });
  const lampSod = glowMat(sod, glow.mast), lampWht = glowMat(wht, glow.work), lampDim = glowMat(sod, glow.mast * 0.35), lampLow = glowMat(wht, glow.low);

  // ================================================================================================= THE MASTS
  { const st = [], galv = [], lamps = [], conc = [];
    APRON.masts.forEach((m, k) => { const [x, h, z] = m;
      conc.push(slab(x - 0.7, 0, z - 0.7, x + 0.7, 0.38, z + 0.7)); st.push(tube([x, 0.38, z], [x, 0.42, z], 0.36, 12)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; galv.push(tube([x + 0.3 * Math.cos(a), 0.4, z + 0.3 * Math.sin(a)], [x + 0.3 * Math.cos(a), 0.5, z + 0.3 * Math.sin(a)], 0.018, 6)); }
      st.push(tube([x, 0.42, z], [x, h - 0.5, z], 0.215, 10, 0.105)); st.push(tube([x, h - 0.5, z], [x, h + 1.5, z], 0.03, 6, 0.008));      // (the column; a rod)
      // a door in its foot, a ladder with hoops from 2.8 m, two rest platforms
      st.push(slab(x - 0.1, 0.7, z - 0.225, x + 0.1, 1.25, z - 0.2));
      for (const s of [-0.19, 0.19]) galv.push(tube([x + s, 2.6, z + 0.28], [x + s, h - 0.3, z + 0.2], 0.016, 5)); for (let y = 2.8; y < h - 0.4; y += 0.32) galv.push(tube([x - 0.19, y, z + 0.28 - (y - 2.6) / (h - 2.9) * 0.08], [x + 0.19, y, z + 0.28 - (y - 2.6) / (h - 2.9) * 0.08], 0.011, 4));
      for (let y = 3.6; y < h - 1.0; y += 1.1) { const pts = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; pts.push([x - 0.34 * Math.cos(a), y, z + 0.27 + 0.42 * Math.sin(a)]); } galv.push(pipe(pts, 0.009, 4)); }
      // the head: a ring on six arms, six floods on it that look out and down; hoods over their glass
      const ry = h - 0.25, rr = 0.95; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + k * 0.4, c = Math.cos(a), s = Math.sin(a), b = (i + 1) / 6 * TAU + k * 0.4; st.push(bar([x, ry, z], [x + rr * c, ry, z + rr * s], 0.05, 0.07)); st.push(bar([x + rr * c, ry, z + rr * s], [x + rr * Math.cos(b), ry, z + rr * Math.sin(b)], 0.045, 0.045));
        const tilt = 0.74, housing = new THREE.BoxGeometry(0.58, 0.44, 0.24), glass = new THREE.PlaneGeometry(0.5, 0.36), hood = new THREE.BoxGeometry(0.62, 0.02, 0.26), M = new THREE.Matrix4();
        // local: +Z out of the glass. Tilt it down, turn it outward, stand it on the ring
        const R = new THREE.Matrix4().makeRotationY(Math.atan2(c, s)).multiply(new THREE.Matrix4().makeRotationX(tilt)); M.makeTranslation(x + (rr + 0.2) * c, ry - 0.08, z + (rr + 0.2) * s).multiply(R);
        housing.translate(0, 0, -0.125); glass.translate(0, 0, 0.002); hood.translate(0, 0.235, 0.12); housing.applyMatrix4(M); glass.applyMatrix4(M); hood.applyMatrix4(M); st.push(housing, hood); lamps.push(glass); }
      galv.push(cable([x + 0.1, h - 0.4, z], [x + 0.12, 1.3, z - 0.2], 0.05, 0.012, 8, 4)); });
    add(metreUV(merge(st)), mats.paint, 'masts').castShadow = false; add(metreUV(merge(galv)), mats.galv, 'masts-galv'); sodAll.push(...lamps); add(metreUV(merge(conc)), mats.concrete, 'masts-plinths'); }

  // ================================================================================================= THE REGISTER'S FOOT
  { const R = REGISTER.R, cx = REGISTER.centre[0], cz = REGISTER.centre[1], prof = [[R - 0.25, 0.62], [R + 0.55, 0.62], [R + 0.62, 0.55], [R + 0.62, 0.34], [R + 1.5, 0.34], [R + 1.6, 0.28], [R + 1.95, 0.0]].map(p => new THREE.Vector2(p[0], p[1]));
    const g = new THREE.LatheGeometry(prof, 192); g.translate(cx, 0, cz); g.computeVertexNormals(); const pm = add(metreUV(g), mats.concreteDS, 'foot-plinth'); pm.receiveShadow = true;
    // the drain: a ring of grating 0.5 m wide just outside the plinth's skirt (flush: a card with the fence's own offset), and a channel block every 15 degrees
    const gr = new THREE.RingGeometry(R + 2.25, R + 2.8, 256, 1); gr.rotateX(-Math.PI / 2); gr.translate(cx, 0.004, cz); const uv = gr.attributes.uv, p = gr.attributes.position; for (let i = 0; i < p.count; i++) { const dx = p.getX(i) - cx, dz = p.getZ(i) - cz, a = Math.atan2(dz, dx), r = Math.hypot(dx, dz); uv.setXY(i, a * (R + 2.5) / 0.5, (r - R - 2.25) / 0.55); }
    add(gr, mats.grating, 'foot-drain'); const blocks = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; blocks.push(new THREE.BoxGeometry(0.5, 0.2, 0.9).rotateY(-a).translate(cx + (R + 1.2) * Math.cos(a), 0.44, cz + (R + 1.2) * Math.sin(a))); }
    add(metreUV(merge(blocks)), mats.paint, 'foot-blocks'); }

  // ================================================================================================= KERBS, BUFFERS, BOLLARDS
  { const conc = [], st = [], galv = [], studs = [], low = [], line = roadLine(40), hw = APRON.road.w / 2;
    // the road's kerbs: low precast lengths either side (not across the gate, not across the strip)
    for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1]; if (Math.max(a[1], b[1]) > -0.4) continue; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = dz / l, nz = -dx / l;
      for (const s of [-1, 1]) { const o = s * (hw + 0.12); conc.push(bar([a[0] + nx * o, 0.07, a[1] + nz * o], [b[0] + nx * o, 0.07, b[1] + nz * o], 0.22, 0.14)); }
      // cat's-eyes down the middle and reflector posts on the west side
      if (i % 2 === 0) { studs.push(box(0.1, 0.018, 0.1, a[0], 0.009, a[1])); const o = -(hw + 0.8); galv.push(tube([a[0] + nx * o, 0, a[1] + nz * o], [a[0] + nx * o, 0.9, a[1] + nz * o], 0.035, 6)); studs.push(box(0.05, 0.12, 0.05, a[0] + nx * o, 0.8, a[1] + nz * o)); } }
    // buffer stops at the ends of the two sidings: a timber beam on two raked frames of rail
    for (const s of SIDINGS) { if (K.noWagon && s === SIDINGS[0]) continue; const z = s.z1 + 0.5; st.push(slab(s.x - 1.05, 0.72, z - 0.12, s.x + 1.05, 1.0, z + 0.12)); for (const sx of [-1, 1]) { const x = s.x + sx * GAUGE / 2; st.push(bar([x, 0, z - 1.5], [x, 0.86, z], 0.07, 0.12)); st.push(bar([x, 0, z + 0.2], [x, 0.86, z], 0.07, 0.12)); st.push(bar([x, 0.02, z - 1.5], [x, 0.02, z + 0.2], 0.07, 0.04)); } low.push(box(0.2, 0.2, 0.02, s.x, 0.86, z - 0.135)); st.push(box(0.26, 0.26, 0.03, s.x, 0.86, z - 0.12)); }
    // bollards along the sterile strip's outer line (0.9 m: more than 3 m from the route, or not there at all)
    for (let x = -28; x <= 3.6; x += 3.5) { if (x > -5.2 && x < 3.4) continue; conc.push(tube([x, 0, -2.95], [x, 0.62, -2.95], 0.085, 10)); conc.push(tube([x, 0.7, -2.95], [x, 0.9, -2.95], 0.095, 10, 0.07)); low.push(tube([x, 0.62, -2.95], [x, 0.7, -2.95], 0.07, 10)); }
    // manhole covers where the steam comes up, flush
    for (const [mx, mz] of [[3.0, -4.6], [-7.4, -3.6]]) { const c = new THREE.CircleGeometry(0.42, 24); c.rotateX(-Math.PI / 2); c.translate(mx, 0.004, mz); const uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 1.6); covers.push(c); }
    add(metreUV(merge(conc)), mats.concrete, 'kerbs'); add(metreUV(merge(st)), mats.rust, 'buffers'); add(metreUV(merge(galv)), mats.galv, 'posts'); add(merge(studs), mats.retro, 'studs'); lowAll.push(...low);
    { const L = covers.map(g => g.toNonIndexed()), n = L.reduce((a, g) => a + g.attributes.position.count, 0), G = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0; for (const g of L) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
      G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); add(G, mats.grating, 'manholes'); } }

  // ================================================================================================= THE PARKED WAGONS
  const wagon = (W, hood) => { const st = [], dk = [], tarp = [], x = W.x, z0 = W.z[0], z1 = W.z[1], L = z1 - z0, zc = (z0 + z1) / 2;
    // two axles, four wheels on the rails, axle boxes, a frame of channel, a deck of plate, buffers and a hook at each end, a brake wheel
    for (const z of [z0 + 0.75, z1 - 0.75]) { st.push(tube([x - 0.95, 0.46, z], [x + 0.95, 0.46, z], 0.06, 8)); for (const s of [-1, 1]) { st.push(tube([x + s * (GAUGE / 2 - 0.02), 0.46, z], [x + s * (GAUGE / 2 + 0.11), 0.46, z], 0.46, 28, 0.455, true)); st.push(tube([x + s * (GAUGE / 2 - 0.06), 0.46, z], [x + s * (GAUGE / 2 - 0.02), 0.46, z], 0.49, 28));
        dk.push(tube([x + s * (GAUGE / 2 + 0.03), 0.46, z], [x + s * (GAUGE / 2 + 0.06), 0.46, z], 0.40, 28)); st.push(tube([x + s * (GAUGE / 2 + 0.105), 0.46, z], [x + s * (GAUGE / 2 + 0.115), 0.46, z], 0.46, 28, 0.40)); st.push(tube([x + s * (GAUGE / 2 + 0.06), 0.46, z], [x + s * (GAUGE / 2 + 0.2), 0.46, z], 0.11, 12, 0.085));
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; dk.push(tube([x + s * (GAUGE / 2 + 0.058), 0.46 + 0.25 * Math.cos(a), z + 0.25 * Math.sin(a)], [x + s * (GAUGE / 2 + 0.066), 0.46 + 0.25 * Math.cos(a), z + 0.25 * Math.sin(a)], 0.05, 8)); }
        dk.push(box(0.14, 0.26, 0.26, x + s * 0.99, 0.5, z)); st.push(bar([x + s * 0.99, 0.63, z - 0.34], [x + s * 0.99, 0.63, z + 0.34], 0.07, 0.035)); for (const e of [-0.34, 0.34]) st.push(bar([x + s * 0.99, 0.63, z + e], [x + s * 0.95, 0.88, z + e], 0.03, 0.03)); } }
    for (const s of [-1, 1]) { st.push(slab(x + s * 0.86 - 0.05, 0.86, z0, x + s * 0.86 + 0.05, 1.08, z1)); for (const z of [z0, z1]) { const e = z === z0 ? -1 : 1; st.push(tube([x + s * 0.62, 0.97, z], [x + s * 0.62, 0.97, z + e * 0.3], 0.05, 8)); st.push(tube([x + s * 0.62, 0.97, z + e * 0.3], [x + s * 0.62, 0.97, z + e * 0.34], 0.17, 12)); } }
    for (let z = z0 + 0.3; z < z1; z += 0.62) st.push(slab(x - 0.9, 0.9, z - 0.04, x + 0.9, 1.04, z + 0.04));
    dk.push(slab(x - 1.08, 1.08, z0, x + 1.08, 1.13, z1)); st.push(tube([x + 1.1, 1.13, z0 + 0.4], [x + 1.1, 1.75, z0 + 0.4], 0.018, 6)); st.push(new THREE.TorusGeometry(0.17, 0.014, 5, 14).rotateY(Math.PI / 2).translate(x + 1.1, 1.75, z0 + 0.4));
    if (hood) {      // the load: an engraver's arm under a wet tarpaulin (a lumped sheet that sags between what it covers), lashed down
      const nx = 14, nz = 26, g = new THREE.PlaneGeometry(1.86, L - 0.5, nx, nz); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.93, v = p.getZ(i) / ((L - 0.5) / 2), edge = Math.max(Math.abs(u), Math.abs(v)), body = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.6) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 4.0)), 0.5);
        const lumps = 0.62 + 0.3 * Math.exp(-Math.pow((v + 0.45) / 0.3, 2)) + 0.42 * Math.exp(-Math.pow((v - 0.3) / 0.22, 2)) * Math.exp(-u * u * 2.5) + 0.05 * Math.sin(u * 9 + v * 4) * Math.sin(v * 11), fold = 0.03 * Math.sin(u * 23 + Math.sin(v * 6) * 2) * (0.3 + edge);
        p.setY(i, 1.13 + Math.max(0.0, body * lumps * 1.25 + fold * body) + (edge > 0.97 ? -0.16 * (1 + 0.5 * Math.sin(i * 1.7)) : 0)); p.setX(i, x + p.getX(i) * (edge > 0.97 ? 1.06 : 1)); p.setZ(i, zc + p.getZ(i)); }
      g.computeVertexNormals(); tarp.push(g); for (const zz of [-0.32, 0.02, 0.33]) { const pts = []; for (let i = 0; i <= 12; i++) { const u = -1 + 2 * i / 12, v = zz, body = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.6), lumps = 0.62 + 0.3 * Math.exp(-Math.pow((v + 0.45) / 0.3, 2)) + 0.42 * Math.exp(-Math.pow((v - 0.3) / 0.22, 2)) * Math.exp(-u * u * 2.5); pts.push([x + u * 0.96, 1.15 + body * lumps * 1.25, zc + v * (L - 0.5) / 2]); } dk.push(pipe(pts, 0.012, 4)); }
    } else {      // the other wagon carries cable drums chocked on their sides
      for (const z of [zc - 0.9, zc + 0.9]) drum(st, dk, x, 1.13 + 0.75, z, 0.75, 0.9, Math.PI / 2); }
    return { st, dk, tarp }; };
  // a cable drum: two flanges, a barrel, turns of black cable; lying on its flanges' rims (axis along x after `turn`)
  function drum(st, dk, x, y, z, r, w, turn) { const M = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(turn)), put = g => g.applyMatrix4(M);
    for (const s of [-1, 1]) { st.push(put(tube([s * w / 2, 0, 0], [s * (w / 2 + 0.05), 0, 0], r, 28))); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; st.push(put(bar([s * (w / 2 + 0.06), 0.1 * Math.cos(a), 0.1 * Math.sin(a)], [s * (w / 2 + 0.06), 0.92 * r * Math.cos(a), 0.92 * r * Math.sin(a)], 0.02, 0.07))); } }
    dk.push(put(tube([-w / 2, 0, 0], [w / 2, 0, 0], r * 0.74, 24))); for (let i = 0; i < 12; i++) { const u = -w / 2 + (i + 0.5) * w / 12; dk.push(put(new THREE.TorusGeometry(r * 0.75, 0.028, 5, 24).rotateY(Math.PI / 2).translate(u, 0, 0))); } }
  { const a = K.noWagon ? { st: [], dk: [], tarp: [] } : wagon(WAGON, true), b = wagon(WAGON2, false), st = [...a.st, ...b.st], dk = [...a.dk, ...b.dk];
    for (const d of DRUMS) drum(st, dk, d[0], d[3], d[1], d[3], 1.05 * d[3], d[2]);
    // pallets of blank plates: bearers, a stack of gunmetal sheets 1.2 x 1.4 m, steel bands, some hooded in wet film
    const plates = [], bands = [], film = [];
    PALLETS.forEach((q, i) => { const n = 6 + Math.floor(rnd() * 16), h = n * 0.022, M = new THREE.Matrix4().makeTranslation(q[0], 0, q[1]).multiply(new THREE.Matrix4().makeRotationY(q[2])), put = g => g.applyMatrix4(M);
      for (const u of [-0.5, 0, 0.5]) st.push(put(box(0.1, 0.12, 1.4, u, 0.06, 0)));
      for (let j = 0; j < n; j++) plates.push(put(box(1.2, 0.018, 1.4, (hsh(i * 31 + j) - 0.5) * 0.02, 0.12 + (j + 0.5) * 0.022, (hsh(i * 37 + j) - 0.5) * 0.02)));
      for (const w of [-0.42, 0.42]) { bands.push(put(box(1.215, 0.004, 0.03, 0, 0.12 + h + 0.004, w))); bands.push(put(box(0.004, h, 0.03, 0.607, 0.12 + h / 2, w))); bands.push(put(box(0.004, h, 0.03, -0.607, 0.12 + h / 2, w))); }
      if (i % 3 === 1) film.push(put(box(1.26, h + 0.05, 1.46, 0, 0.13 + h / 2, 0))); });
    for (const s of SIDINGS) for (const sx of [-1, 1]) for (let z = Math.max(s.z0, -30) + 1.2; z < s.z1 - 1; z += 3.2) { lowAll.push(tube([s.x + sx * 1.55, 0.035, z], [s.x + sx * 1.55, 0.06, z], 0.035, 8)); st.push(tube([s.x + sx * 1.55, 0, z], [s.x + sx * 1.55, 0.035, z], 0.06, 8, 0.045)); }
    for (const [lx, lz] of [...(K.noWagon ? [] : [[WAGON.x - 1.02, WAGON.z[0] + 0.1]]), [WAGON2.x + 1.02, WAGON2.z[1] - 0.1]]) { lowAll.push(tube([lx, 1.26, lz], [lx, 1.35, lz], 0.032, 8)); dk.push(tube([lx, 1.13, lz], [lx, 1.26, lz], 0.045, 8)); dk.push(tube([lx, 1.35, lz], [lx, 1.39, lz], 0.05, 8, 0.02));
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; dk.push(tube([lx + 0.045 * Math.cos(a), 1.26, lz + 0.045 * Math.sin(a)], [lx + 0.045 * Math.cos(a), 1.36, lz + 0.045 * Math.sin(a)], 0.004, 4)); } }
    add(metreUV(merge(st)), mats.rust, 'wagons-steel').castShadow = true; add(metreUV(merge(dk)), mats.dark, 'wagons-dark'); add(metreUV(merge([...a.tarp, ...b.tarp])), mats.tarp, 'wagon-tarp');
    add(metreUV(merge(plates)), mats.plate, 'pallet-plates'); add(merge(bands), mats.galv, 'pallet-bands'); if (film.length) add(merge(film), mats.film, 'pallet-film'); }

  // ================================================================================================= THE STORES (west of the road: the far third of frame 0)
  { const S = STORES, st = [], roof = [], racks = [], tubesW = [], n = S.bays, bay = (S.z[1] - S.z[0]) / n, xw = S.x[1], xe = S.x[0], ridge = S.eave + 1.6;
    for (let i = 0; i <= n; i++) { const z = S.z[0] + i * bay; st.push(lattice([xe, 0, z], [xe, S.eave, z], [1, 0, 0], [0, 0, 1], 0.4, 0.3, 1.2, 0.07, 0.035)); st.push(lattice([xw, 0, z], [xw, ridge, z], [1, 0, 0], [0, 0, 1], 0.4, 0.3, 1.2, 0.07, 0.035));
      st.push(lattice([xe - 2.2, S.eave - 0.2, z], [xw, ridge - 0.2, z], [0, 1, 0], [0, 0, 1], 0.7, 0.3, 1.3, 0.07, 0.035)); }
    // the roof: one pitch, a deep eave over the road side, a back wall of sheet
    { const g = new THREE.BufferGeometry(), a = [xe - 2.4, S.eave + 0.2, S.z[0] - 0.5], b = [xe - 2.4, S.eave + 0.2, S.z[1] + 0.5], c = [xw + 0.4, ridge + 0.25, S.z[1] + 0.5], d = [xw + 0.4, ridge + 0.25, S.z[0] - 0.5]; g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); roof.push(g);
      roof.push(slab(xw + 0.3, 0.4, S.z[0], xw + 0.36, ridge, S.z[1])); }
    // racks of plates on three levels in every bay, and under the eave a white tube over each bay (the store's light: discs in frame 0)
    for (let i = 0; i < n; i++) { const z = S.z[0] + (i + 0.5) * bay; for (let lv = 0; lv < 3; lv++) { const y = 0.3 + lv * 2.4; racks.push(slab(xe + 1.2, y, z - bay * 0.42, xw - 0.6, y + 0.08, z + bay * 0.42));
        for (let k = 0; k < 4; k++) { const hgt = 0.35 + 1.4 * hsh(i * 131 + lv * 17 + k), xx = xe + 2.2 + k * 2.6; racks.push(slab(xx - 0.6, y + 0.08, z - 0.7, xx + 0.6, y + 0.08 + hgt, z + 0.7)); } }
      for (const xx of [xe + 1.6, xw - 0.9]) for (const zz of [z - bay * 0.42, z + bay * 0.42]) st.push(bar([xx, 0, zz], [xx, 7.4, zz], 0.08, 0.08));
      tubesW.push(slab(xe - 2.1, S.eave - 0.75, z - 2.0, xe - 1.5, S.eave - 0.35, z + 2.0)); if (i % 2 === 0) tubesW.push(slab(xe + 5.0, S.eave + 0.1, z - 1.3, xe + 5.3, S.eave + 0.22, z + 1.3)); }
    // THE STACKING CRANE over the stores' loading side: two laced legs each side, twin girders 13.4 m up, a trolley and its hook; its four sodium floods look down and
    // back at the apron (towards the Register: from the lens of frame 0 they are discs over the horizon, right of the limb), a white lamp on each leg
    { const C = CRANE, ls = [], lw = [], dk = [];
      for (const z of [C.z - 2.2, C.z + 2.2]) for (const x of C.x) { st.push(lattice([x, 0.3, z + (z < C.z ? -1.6 : 1.6)], [x, C.y, z], [1, 0, 0], [0, 0, 1], 0.5, 0.5, 1.5, 0.09, 0.045)); dk.push(slab(x - 0.5, 0, z + (z < C.z ? -2.2 : 1.0), x + 0.5, 0.3, z + (z < C.z ? -1.0 : 2.2))); }
      for (const x of C.x) { st.push(bar([x, C.y, C.z - 2.2], [x, C.y, C.z + 2.2], 0.3, 0.4)); lw.push(box(0.5, 0.36, 0.5, x - 0.2, 6.2, C.z)); }
      for (const z of [C.z - 1.1, C.z + 1.1]) st.push(lattice([C.x[0] - 1.5, C.y + 0.7, z], [C.x[1] + 1.5, C.y + 0.7, z], [0, 1, 0], [0, 0, 1], 1.2, 0.5, 1.6, 0.1, 0.05));
      dk.push(slab(C.x[0] + 6.5, C.y + 0.1, C.z - 1.5, C.x[0] + 9.2, C.y + 1.9, C.z + 1.5)); dk.push(tube([C.x[0] + 7.8, C.y - 5.0, C.z], [C.x[0] + 7.8, C.y + 0.1, C.z], 0.03, 5)); dk.push(box(0.5, 0.7, 0.3, C.x[0] + 7.8, C.y - 5.3, C.z));
      for (let i = 0; i < 4; i++) { const x = C.x[0] + 1.5 + i * (C.x[1] - C.x[0] - 3) / 3, hsg = new THREE.BoxGeometry(1.36, 1.04, 0.3), gl = new THREE.PlaneGeometry(1.24, 0.92), M = new THREE.Matrix4().makeTranslation(x, C.y - 0.2, C.z + 1.5).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(-0.66, 0.75))).multiply(new THREE.Matrix4().makeRotationX(0.62));
        hsg.translate(0, 0, -0.155); gl.translate(0, 0, 0.002); hsg.applyMatrix4(M); gl.applyMatrix4(M); dk.push(hsg); ls.push(gl); }
      sodAll.push(...ls); whtAll.push(...lw); add(metreUV(merge(dk)), mats.dark, 'crane-dark', far); }
    add(metreUV(merge(st)), mats.paint, 'stores-frame', far); add(metreUV(merge(roof)), mats.sheet, 'stores-roof', far); add(metreUV(merge(racks)), mats.plate, 'stores-racks', far); whtAll.push(...tubesW); }

  // ================================================================================================= THE PLANT (east, by the wire: what the saccade sweeps)
  { const P = PLANT, st = [], dk = [], galv = [], lw = [], ls = [];
    // four tanks on saddles with a catwalk over them, a pump house, two coolers with fan stacks, a pipe rack along the wire
    for (let i = 0; i < 4; i++) { const x = P.x[0] + 4 + i * 6.2, z = -9.2, r = 2.3, h = 6.4 + (i % 2) * 0.8; dk.push(tube([x, 0.5, z], [x, h, z], r, 28)); dk.push(new THREE.SphereGeometry(r, 28, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.35, 1).translate(x, h, z)); st.push(slab(x - r - 0.1, 0, z - r - 0.1, x + r + 0.1, 0.5, z + r + 0.1));
      galv.push(pipe([[x + r + 0.05, 0.6, z + 0.5], [x + r + 0.05, h + 1.0, z + 0.5]], 0.03, 5)); for (let y = 1; y < h; y += 0.3) galv.push(tube([x + r + 0.05, y, z + 0.5], [x + r + 0.05, y, z + 0.9], 0.012, 4));
      galv.push(slab(x - 3.1, h + 0.9, z - 0.45, x + 3.1, h + 0.95, z + 0.45)); galv.push(pipe([[x - 3.1, h + 1.95, z - 0.45], [x + 3.1, h + 1.95, z - 0.45]], 0.02, 5)); ls.push(box(0.3, 0.2, 0.3, x, h + 2.3, z - 0.45)); }
    st.push(slab(P.x[1] - 9, 0, -12.5, P.x[1] - 2, 4.2, -6.5)); st.push(slab(P.x[1] - 9.3, 4.2, -12.8, P.x[1] - 1.7, 4.45, -6.2)); lw.push(box(1.2, 0.12, 0.2, P.x[1] - 5.5, 3.6, -6.44)); lw.push(box(0.9, 2.0, 0.05, P.x[1] - 7.4, 1.6, -6.46));
    for (let i = 0; i < 2; i++) { const x = P.x[1] - 16 - i * 5.5, z = -5.4; st.push(slab(x - 2, 0.6, z - 1.6, x + 2, 3.4, z + 1.6)); dk.push(tube([x, 3.4, z], [x, 4.6, z], 1.25, 20, 1.45, true)); for (let k = 0; k < 4; k++) galv.push(tube([x + (k < 2 ? -1.8 : 1.8), 0, z + (k % 2 ? -1.4 : 1.4)], [x + (k < 2 ? -1.8 : 1.8), 0.6, z + (k % 2 ? -1.4 : 1.4)], 0.08, 6)); ls.push(box(0.25, 0.18, 0.25, x + 2.05, 3.0, z)); }
    for (let x = P.x[0]; x < P.x[1]; x += 6) { st.push(bar([x, 0, -3.4], [x, 3.6, -3.4], 0.14, 0.14)); st.push(bar([x - 0.9, 3.6, -3.4], [x + 0.9, 3.6, -3.4], 0.1, 0.1)); }
    for (const [dx, r] of [[-0.6, 0.16], [-0.15, 0.11], [0.35, 0.2], [0.75, 0.07]]) dk.push(tube([P.x[0] - 2, 3.75 + r, -3.4 + dx * 0.6], [P.x[1] + 16, 3.75 + r, -3.4 + dx * 0.6], r, 10));
    add(metreUV(merge(st)), mats.paint, 'plant-steel', far); add(metreUV(merge(dk)), mats.dark, 'plant-tanks', far); add(metreUV(merge(galv)), mats.galv, 'plant-galv', far); whtAll.push(...lw); add(merge(ls), lampDim, 'plant-sodium', far); }
  add(merge(sodAll), lampSod, 'glass-sodium'); add(merge(whtAll), lampWht, 'glass-white'); add(merge(lowAll), lampLow, 'glass-low');
  void WIRE; void cable;
  return { group, far, triangles: () => Math.round(ntris), lamps: { lampSod, lampWht, lampDim } };
}
