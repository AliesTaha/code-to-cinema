// board.js (v11 r3 open2, system `apron`). THE PORTAL and THE BOARD: a sign gantry just outside the outer fence, to the right of the place the lens goes through the
// wire, and under its girder a case of dark enamel behind wet glass in which HALDEN / RELEASE REVIEW is bent in WHITE-PHOSPHOR TUBES: twin glass tubes along every
// stroke of the Register's own letters (src/open2/register/glyphs.js: the same skeleton the engraver cuts 22 mm high is 1.25 m high here). The saccade lands on it
// (frame 78: a third of the frame's width); it is read to 86 and has left the top right by 90; the portal's left leg then passes on the right (86 to 98).
// Where: src/open2/map.js APRON.portal. NOTHING of it stands left of x = -2.6 (the eye is seen there) nor inside the fence's plane (z > -0.8).
import * as THREE from 'three';
import { APRON } from '../map.js';
import { GLYPHS, METRICS } from '../register/glyphs.js';
import { box, slab, bar, tube, pipe, cable, merge, metreUV, lattice, hsh, tris } from './kit.js';

const PT = APRON.portal, BD = PT.board, C = BD.centre, LEGX = PT.legs.map(l => l[0]), TY = PT.truss.y, TZ = PT.truss.z;
/** the left end of the girder: a stub past the left leg that carries the drip spout of drips.js (x = -3.25): never beyond x = -3.1 */
export const STUB_X = -3.12;
/** where the two lines stand on the board: baselines (y), capitals, the width both are set to */
export const LINES = [{ text: BD.lines[0].text, cap: BD.lines[0].cap, base: C[1] - BD.h / 2 + 1.27, tube: 0.052 }, { text: BD.lines[1].text, cap: BD.lines[1].cap, base: C[1] - BD.h / 2 + 0.38, tube: 0.026 }], SET_W = 7.45, SQUEEZE = 0.85;

/** every stroke of a line as polylines in the board's own plane: u (metres, to the reader's right from the board's middle), v (metres, up, O2 y) */
function strokes(L) { const uy = L.cap / METRICS.h, ux = uy * SQUEEZE, n = [...L.text].length, wch = METRICS.w * ux, adv = (SET_W - wch) / (n - 1), out = []; let i = 0;
  for (const ch of L.text) { const u0 = -SET_W / 2 + i * adv; for (const st of GLYPHS[ch] || []) out.push(st.map(p => [u0 + p[0] * ux, L.base + p[1] * uy])); i++; } return out; }
/** a polyline moved sideways by `off` (mitred corners) */
function offset(pts, off) { const n = pts.length, closed = n > 2 && Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 1e-6, out = [];
  const dir = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
  for (let i = 0; i < n; i++) { let d0 = i > 0 ? dir(pts[i - 1], pts[i]) : closed ? dir(pts[n - 2], pts[n - 1]) : null, d1 = i < n - 1 ? dir(pts[i], pts[i + 1]) : closed ? dir(pts[0], pts[1]) : null; if (!d0) d0 = d1; if (!d1) d1 = d0;
    const n0 = [-d0[1], d0[0]], n1 = [-d1[1], d1[0]]; let mx = n0[0] + n1[0], my = n0[1] + n1[1]; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml; const c = Math.max(0.42, mx * n0[0] + my * n0[1]);
    out.push([pts[i][0] + mx * off / c, pts[i][1] + my * off / c]); } return out; }

export function buildPortal({ mats, glow, env }) {
  const group = new THREE.Group(); group.name = 'open2-apron-portal'; let ntris = 0; const texList = [];
  const add = (g, m, name) => { const o = new THREE.Mesh(g, m); o.name = 'open2-apron-' + name; group.add(o); ntris += tris(g); return o; };
  const zF = C[2];                                    // the plane of the tubes (the board's face, map.js: it looks towards -Z)
  const W2 = (u, v, dz = 0) => [C[0] - u, v, zF + dz];      // board plane -> O2 (the reader looks +Z: their right is -X)

  // ================================================================================================= THE STRUCTURE
  const st = [], galv = [], dark = [], legLamps = [];
  const x0 = LEGX[0], x1 = LEGX[1], zc = (TZ[0] + TZ[1]) / 2, dz = TZ[1] - TZ[0];
  // two legs: lattice trestles 0.36 across (x) and 1.2 deep (z), four chords, laced; a cap frame under the girder
  for (const x of LEGX) { st.push(lattice([x, 0.32, zc], [x, TY[0], zc], [1, 0, 0], [0, 0, 1], PT.leg - 0.07, dz - 0.07, 0.62, 0.075, 0.042));
    st.push(slab(x - 0.24, TY[0] - 0.06, TZ[0] - 0.06, x + 0.24, TY[0], TZ[1] + 0.06));
    // the foot: a base plate, eight anchor bolts, a concrete plinth (0.24 m: the lowest thing the dive passes)
    st.push(slab(x - 0.32, 0.24, TZ[0] - 0.14, x + 0.32, 0.275, TZ[1] + 0.14)); st.push(slab(x - 0.2, 0.275, TZ[0] - 0.02, x + 0.2, 0.33, TZ[1] + 0.02));
    for (const sx of [-0.26, 0.26]) for (const sz of [-0.62, -0.22, 0.22, 0.62]) { galv.push(tube([x + sx, 0.26, zc + sz], [x + sx, 0.36, zc + sz], 0.016, 6)); galv.push(tube([x + sx, 0.275, zc + sz], [x + sx, 0.30, zc + sz], 0.03, 6)); }
    // a collar of plate to 1.3 m (it keeps the carriers off the lacing), a cable riser up the fence side, a junction box
    st.push(slab(x - 0.215, 0.33, TZ[0] - 0.035, x + 0.215, 1.30, TZ[0] - 0.02)); st.push(slab(x - 0.215, 0.33, TZ[1] + 0.02, x + 0.215, 1.30, TZ[1] + 0.035));
    st.push(slab(x - 0.215, 0.33, TZ[0] - 0.035, x - 0.2, 1.30, TZ[1] + 0.035)); st.push(slab(x + 0.2, 0.33, TZ[0] - 0.035, x + 0.215, 1.30, TZ[1] + 0.035));
    for (const y of [0.5, 1.12]) for (const sx of [-0.15, 0, 0.15]) galv.push(tube([x + sx, y, TZ[0] - 0.035], [x + sx, y, TZ[0] - 0.047], 0.014, 6));      // (the collar's bolts)
    galv.push(slab(x + 0.06, 1.3, TZ[1] + 0.02, x + 0.16, TY[0], TZ[1] + 0.045)); for (let y = 1.6; y < TY[0]; y += 0.9) galv.push(slab(x + 0.04, y, TZ[1] + 0.015, x + 0.18, y + 0.03, TZ[1] + 0.05));
    dark.push(slab(x - 0.17, 1.42, TZ[1] + 0.035, x + 0.02, 1.86, TZ[1] + 0.15)); dark.push(slab(x - 0.11, 1.5, TZ[0] - 0.1, x + 0.11, 1.7, TZ[0] - 0.035)); dark.push(slab(x - 0.13, 1.7, TZ[0] - 0.17, x + 0.13, 1.72, TZ[0] - 0.035)); legLamps.push(slab(x - 0.075, 1.56, TZ[0] - 0.115, x + 0.075, 1.63, TZ[0] - 0.1)); for (const sx of [-0.04, 0, 0.04]) dark.push(slab(x + sx - 0.004, 1.54, TZ[0] - 0.125, x + sx + 0.004, 1.65, TZ[0] - 0.117)); galv.push(pipe([[x - 0.07, 1.42, TZ[1] + 0.09], [x - 0.07, 0.5, TZ[1] + 0.09], [x - 0.07, 0.34, TZ[1] + 0.2]], 0.018, 6)); }
  // (the plinths are concrete: their own material)
  const plinth = merge(LEGX.map(x => slab(x - 0.45, 0, TZ[0] - 0.3, x + 0.45, 0.24, TZ[1] + 0.18)));
  // the girder: a box truss from just beyond the right leg to the stub's end, chords, posts, diagonals; its bottom chords carry the board
  const gx0 = x0 - 0.42, gx1 = STUB_X, gy = (TY[0] + TY[1]) / 2, gh = TY[1] - TY[0];
  st.push(lattice([gx0, gy, zc], [gx1, gy, zc], [0, 1, 0], [0, 0, 1], gh - 0.09, dz - 0.09, 1.02, 0.095, 0.05));
  for (let x = gx0; x <= gx1 + 1e-6; x += (gx1 - gx0) / 12) for (const z of [TZ[0] + 0.045, TZ[1] - 0.045]) { st.push(bar([x, TY[0] + 0.05, z], [x, TY[1] - 0.05, z], 0.05, 0.05)); for (const y of [TY[0] + 0.1, TY[1] - 0.1]) st.push(box(0.26, 0.2, 0.014, Math.max(gx0 + 0.13, Math.min(gx1 - 0.13, x)), y, z + (z < zc ? -0.05 : 0.05))); }
  // the walkway on top: grating planks, a handrail on the side of the wire, a toe board; a ladder down the right leg's far side
  for (let x = gx0 + 0.25; x < gx1 - 0.2; x += 0.5) galv.push(slab(x, TY[1], zc - 0.36, x + 0.46, TY[1] + 0.03, zc + 0.36));
  { const hz = TZ[1] - 0.02, ry = TY[1] + 1.05; galv.push(pipe([[gx0, ry, hz], [gx1, ry, hz]], 0.021, 6)); galv.push(pipe([[gx0, ry - 0.5, hz], [gx1, ry - 0.5, hz]], 0.016, 6)); for (let x = gx0; x <= gx1 + 1e-6; x += (gx1 - gx0) / 9) galv.push(tube([x, TY[1], hz], [x, ry, hz], 0.021, 6));
    galv.push(slab(gx0, TY[1], hz - 0.01, gx1, TY[1] + 0.12, hz + 0.005));
    const lx = x0 - 0.4; for (const s of [-0.2, 0.2]) galv.push(tube([lx, 0.5, zc + s], [lx, TY[1] + 1.05, zc + s], 0.018, 6)); for (let y = 0.7; y < TY[1] + 0.9; y += 0.3) galv.push(tube([lx, y, zc - 0.2], [lx, y, zc + 0.2], 0.012, 5));
    for (let y = 2.6; y < TY[1] + 1.0; y += 0.75) { const pts = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; pts.push([lx - 0.36 * Math.sin(a), y, zc - 0.34 * Math.cos(a) * 1.0]); } galv.push(pipe(pts, 0.01, 4)); } }
  // the stub at the left end: a horn cluster under it and the spout the truss's gutter drains by (drips.js: the drop that falls from x = -3.25)
  dark.push(slab(gx1 - 0.5, TY[0] - 0.42, zc - 0.22, gx1 - 0.14, TY[0] - 0.05, zc + 0.22)); for (const s of [-0.12, 0.12]) { const h = new THREE.ConeGeometry(0.16, 0.34, 12, 1, true); h.rotateX(Math.PI / 2); h.translate(gx1 - 0.32 + s * 0.2, TY[0] - 0.26 + s, zc - 0.36); dark.push(h); }
  galv.push(pipe([[gx0 + 0.3, TY[0] - 0.02, TZ[0] + 0.02], [gx1 - 0.1, TY[0] - 0.05, TZ[0] + 0.02], [-3.25, TY[0] - 0.16, TZ[0] + 0.5]], 0.03, 6));
  // hangers: four flats from the bottom chords to the case's top, each with a turnbuckle
  const top = C[1] + BD.h / 2 + 0.1; for (const s of [-0.42, -0.14, 0.14, 0.42]) { const x = C[0] + s * BD.w; for (const z of [zF - 0.02, zF + 0.2]) { galv.push(tube([x, top, z], [x, TY[0] + 0.05, z], 0.014, 6)); galv.push(tube([x, top + 0.09, z], [x, top + 0.2, z], 0.028, 6)); } }
  // cables: the loom from the case's back to the right leg and down its riser; a slack feeder along the girder; a drip loop
  galv.push(cable([C[0] - BD.w / 2 + 0.3, C[1] + 0.9, zF + 0.3], [x0 + 0.11, TY[0] - 0.2, TZ[1] + 0.04], 0.35, 0.022, 10, 5)); galv.push(cable([C[0] + 1.2, C[1] + 1.3, zF + 0.3], [x1 + 0.11, TY[0] - 0.3, TZ[1] + 0.04], 0.5, 0.016, 12, 5));
  for (let i = 0; i < 5; i++) { const xa = gx0 + 0.6 + i * 2.3; galv.push(cable([xa, TY[0] + 0.1, TZ[1] - 0.06], [xa + 2.3, TY[0] + 0.1, TZ[1] - 0.06], 0.07 + 0.05 * hsh(40 + i), 0.013, 6, 4)); }
  add(metreUV(merge(st)), mats.paint, 'portal-steel').castShadow = true; add(metreUV(merge(galv)), mats.galv, 'portal-galv'); add(metreUV(merge(dark)), mats.dark, 'portal-dark'); add(metreUV(plinth), mats.concrete, 'portal-plinth');
  add(merge(legLamps), new THREE.MeshBasicMaterial({ color: new THREE.Color(glow.color[0] * glow.low, glow.color[1] * glow.low, glow.color[2] * glow.low), fog: false }), 'portal-leg-lamps');

  // ================================================================================================= THE CASE
  const cw = BD.w, chh = BD.h, cx = C[0], cy = C[1], rim = 0.13, zG = zF - 0.07, zB = zF + 0.06, zK = zF + 0.30, cs = [], bolts = [], frame = [];
  // rim (a channel all round, proud of the glass), back box, ribs, a hood with a drip edge, vents on the short sides
  frame.push(slab(cx - cw / 2 - 0.02, cy + chh / 2 - rim, zG - 0.05, cx + cw / 2 + 0.02, cy + chh / 2 + 0.02, zK)); frame.push(slab(cx - cw / 2 - 0.02, cy - chh / 2 - 0.02, zG - 0.05, cx + cw / 2 + 0.02, cy - chh / 2 + rim, zK));
  frame.push(slab(cx - cw / 2 - 0.02, cy - chh / 2, zG - 0.05, cx - cw / 2 + rim, cy + chh / 2, zK)); frame.push(slab(cx + cw / 2 - rim, cy - chh / 2, zG - 0.05, cx + cw / 2 + 0.02, cy + chh / 2, zK));
  // a glazing bead inside the rim, two mullions that part the glass in three, and a sill that sheds the glass's water
  // (the mullions stand where BOTH lines have a gap between letters: 1.12 m either side of the middle, between A | L and D | E of HALDEN, A | S and R | E of the line
  //  under it: the gap is 0.185 m wide, the mullion 0.05, so that from the dive's 31 degrees off the board's axis no stroke is behind one)
  for (const s of [-1, 1]) { frame.push(slab(cx + s * 1.12 - 0.025, cy - chh / 2 + rim, zG - 0.03, cx + s * 1.12 + 0.025, cy + chh / 2 - rim, zG - 0.005)); }
  frame.push(slab(cx - cw / 2 - 0.06, cy - chh / 2 - 0.05, zG - 0.12, cx + cw / 2 + 0.06, cy - chh / 2 - 0.02, zK));
  cs.push(slab(cx - cw / 2, cy - chh / 2, zK - 0.02, cx + cw / 2, cy + chh / 2, zK)); for (let i = 1; i < 9; i++) { const x = cx - cw / 2 + i * cw / 9; cs.push(slab(x - 0.03, cy - chh / 2, zK, x + 0.03, cy + chh / 2, zK + 0.06)); }
  for (let i = 0; i < 4; i++) { const x = cx - cw / 2 + (i + 0.5) * cw / 4; cs.push(slab(x - 0.42, cy - 0.5, zK, x + 0.42, cy + 0.35, zK + 0.2)); }      // ballast boxes on the back
  { const hood = new THREE.BufferGeometry(), a = [cx - cw / 2 - 0.1, cy + chh / 2 + 0.16, zK + 0.05], b = [cx + cw / 2 + 0.1, cy + chh / 2 + 0.16, zK + 0.05], c = [cx + cw / 2 + 0.1, cy + chh / 2 - 0.02, zG - 0.42], d = [cx - cw / 2 - 0.1, cy + chh / 2 - 0.02, zG - 0.42], t = 0.018;
    hood.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d, ...a.map((v, i) => v - (i === 1 ? t : 0)), ...c.map((v, i) => v - (i === 1 ? t : 0)), ...b.map((v, i) => v - (i === 1 ? t : 0)), ...a.map((v, i) => v - (i === 1 ? t : 0)), ...d.map((v, i) => v - (i === 1 ? t : 0)), ...c.map((v, i) => v - (i === 1 ? t : 0))], 3)); hood.computeVertexNormals(); cs.push(hood);
    cs.push(slab(cx - cw / 2 - 0.1, cy + chh / 2 - 0.08, zG - 0.43, cx + cw / 2 + 0.1, cy + chh / 2 - 0.02, zG - 0.41)); }
  for (let i = 0; i <= 30; i++) for (const y of [cy + chh / 2 - rim / 2, cy - chh / 2 + rim / 2]) { const x = cx - cw / 2 + 0.06 + i * (cw - 0.12) / 30; bolts.push(tube([x, y, zG - 0.05], [x, y, zG - 0.068], 0.017, 6)); }
  for (let i = 1; i < 9; i++) for (const x of [cx - cw / 2 + rim / 2 - 0.01, cx + cw / 2 - rim / 2 + 0.01]) { const y = cy - chh / 2 + i * chh / 9; bolts.push(tube([x, y, zG - 0.05], [x, y, zG - 0.068], 0.017, 6)); }
  add(metreUV(merge(cs)), mats.paint, 'board-case'); add(metreUV(merge([...frame, ...bolts])), mats.galv, 'board-frame');

  // ================================================================================================= THE TUBES
  const tubes = [], ferr = [], posts = [], spill = [], flick = []; let nt = 0;
  for (const L of LINES) { const r = L.tube / 2, off = L.tube * 0.86;
    for (const s of strokes(L)) for (const side of [-1, 1]) { const o = offset(s, side * off), n = o.length, P = o.map(p => W2(p[0], p[1], 0));
      // each end is drawn back a tube's width (the electrodes turn into the enamel there)
      const pull = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, k = Math.min(d, 0.3 * l) / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
      P[0] = pull(P[0], P[1], L.tube * 0.9); P[n - 1] = pull(P[n - 1], P[n - 2], L.tube * 0.9);
      const g = pipe(P, r, 8), lvl = 0.86 + 0.2 * hsh(nt * 7 + 3) - (hsh(nt * 13 + 5) < 0.07 ? 0.3 : 0), warm = (hsh(nt * 17 + 1) - 0.5) * 0.07, col = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < col.length; i += 3) { col[i] = lvl * (1 + warm); col[i + 1] = lvl; col[i + 2] = lvl * (1 - warm); } g.setAttribute('tint', new THREE.Float32BufferAttribute(col, 3));
      (nt === 9 ? flick : tubes).push(g); nt++;
      for (const [e, f] of [[P[0], P[1]], [P[n - 1], P[n - 2]]]) { const d = pull(e, f, -L.tube * 0.55); ferr.push(tube(d, e, r * 1.22, 8)); posts.push(tube(d, [d[0], d[1], zB], r * 0.8, 6)); }
      for (let i = 0; i + 1 < n; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (l > 0.3 && side > 0) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zF]; posts.push(tube(m, [m[0], m[1], zB], r * 0.45, 5)); } } } }
  const keepColor = g => g;      // (merge() drops attributes that are not position / normal / uv: the tubes are merged here with their colours)
  const mergeC = list => { const L = list.map(g => (g.index ? g.toNonIndexed() : g)), n = L.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0; for (const g of L) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); col.set(g.attributes.tint.array, o); o += g.attributes.position.count * 3; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('tint', new THREE.Float32BufferAttribute(col, 3)); return G; }; void keepColor;
  const white = glow.color, R = glow.tube;
  const tubeCol = new THREE.Color(white[0] * R, white[1] * R, white[2] * R), mkTube = () => new THREE.ShaderMaterial({ uniforms: { uCol: { value: tubeCol.clone() } }, fog: false,
    vertexShader: 'attribute vec3 tint; varying vec3 vC, vN, vV; void main() { vC = tint; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uCol; varying vec3 vC, vN, vV; void main() { float ndv = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uCol * vC * (0.58 + 0.42 * ndv), 1.0); }' });
  const tubeMat = mkTube(), flickMat = mkTube();
  add(mergeC(tubes), tubeMat, 'board-tubes'); if (flick.length) add(mergeC(flick), flickMat, 'board-tube-flicker'); add(merge(ferr), mats.black, 'board-ferrules'); add(merge(posts), mats.glassPost, 'board-posts');

  // ================================================================================================= THE ENAMEL BEHIND THEM AND THE WET GLASS BEFORE THEM
  // one small map of the letters' light: r = close round the tubes, g = wide (what falls on the enamel and what the wet glass smears)
  const GW = 2048, GH = Math.round(GW * (chh - 2 * rim) / (cw - 2 * rim)), cnv = document.createElement('canvas'); cnv.width = GW; cnv.height = GH; const k = GW / (cw - 2 * rim), g2 = cnv.getContext('2d');
  { const lay = (blur, colr, wk) => { const c = document.createElement('canvas'); c.width = GW; c.height = GH; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, GW, GH); g.filter = `blur(${blur}px)`; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const L of LINES) { g.lineWidth = L.tube * wk * k; for (const s of strokes(L)) { g.beginPath(); s.forEach((p, i) => { const x = (p[0] + (cw - 2 * rim) / 2) * k, y = (cy + chh / 2 - rim - p[1]) * k; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); } }
      g.filter = 'none'; g.globalCompositeOperation = 'multiply'; g.fillStyle = colr; g.fillRect(0, 0, GW, GH); return c; };
    g2.fillStyle = '#000'; g2.fillRect(0, 0, GW, GH); g2.globalCompositeOperation = 'lighter'; g2.drawImage(lay(5, '#ff0000', 2.6), 0, 0); g2.drawImage(lay(34, '#00ff00', 3.4), 0, 0); g2.drawImage(lay(90, '#0000ff', 5.0), 0, 0); }
  const glowTex = new THREE.CanvasTexture(cnv); glowTex.colorSpace = THREE.NoColorSpace; glowTex.anisotropy = 8; texList.push(['board-glow', GW, GH]);
  const pw = cw - 2 * rim, ph = chh - 2 * rim;
  // the enamel: nearly black, glossy; the tubes' light lies on it (their spill), and it is streaked where water has got in
  const enamel = new THREE.ShaderMaterial({ uniforms: { tGlow: { value: glowTex }, uCol: { value: new THREE.Color(white[0], white[1], white[2]) }, uLvl: { value: glow.tube * 0.16 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tGlow; uniform vec3 uCol; uniform float uLvl; varying vec2 vUv;
      float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec3 g = texture2D(tGlow, vUv).rgb; float run = 0.75 + 0.5 * vn(vec2(vUv.x * 260.0, vUv.y * 5.0)), grime = 0.8 + 0.4 * vn(vUv * vec2(40.0, 13.0));
        float l = (0.55 * g.r + 0.9 * g.g + 0.45 * g.b) * run * grime; gl_FragColor = vec4(uCol * (0.012 + uLvl * l), 0.25); }` });
  { const g = new THREE.PlaneGeometry(pw, ph); g.rotateY(Math.PI); g.translate(cx, cy, zB); add(g, enamel, 'board-enamel'); }
  // the glass: it adds what it catches: the letters' light smeared down its wet (runs, beads), and the sky's sheen at a grazing angle
  const glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { tGlow: { value: glowTex }, uCol: { value: new THREE.Color(white[0], white[1], white[2]) }, uLvl: { value: glow.tube * 0.05 }, uSky: { value: new THREE.Color(0.10, 0.15, 0.28) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform sampler2D tGlow; uniform vec3 uCol, uSky; uniform float uLvl; varying vec2 vUv; varying vec3 vN, vV;
      float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 m = vUv * vec2(${pw.toFixed(3)}, ${ph.toFixed(3)}); float fp = max(fwidth(m.x), fwidth(m.y));
        // runs: columns of water a centimetre wide that wander; beads: a lattice of drops, most of them missing
        float col = floor(m.x / 0.022), ph_ = h(vec2(col, 3.0)), runs = smoothstep(0.62, 0.95, vn(vec2(col * 0.37, m.y * 1.7 + ph_ * 40.0))) * step(0.45, ph_) * (1.0 - smoothstep(0.004, 0.03, fp));
        vec2 c = floor(m / 0.012), f = fract(m / 0.012) - 0.5; float bead = (1.0 - smoothstep(0.12, 0.3, length(f + (vec2(h(c), h(c + 7.0)) - 0.5) * 0.5))) * step(0.72, h(c + 3.0)) * (1.0 - smoothstep(0.002, 0.012, fp));
        // the smear: the glass shows the wide glow where it is wet, pulled a little downward
        vec3 g0 = texture2D(tGlow, vUv).rgb, g1 = texture2D(tGlow, vUv + vec2(0.0, 0.035)).rgb; float wet = 0.35 + 0.9 * runs + 1.6 * bead;
        float l = (0.30 * g0.g + 0.22 * g1.g + 0.28 * g0.b) * wet + 1.1 * g0.r * runs + 3.0 * (0.7 * g0.r + 0.5 * g0.g) * bead;
        float fr = pow(1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), 4.0);
        gl_FragColor = vec4(uCol * uLvl * l + uSky * (0.04 + 0.9 * fr) * (0.8 + 0.4 * wet), 0.0); }` });
  { const g = new THREE.PlaneGeometry(pw, ph); g.rotateY(Math.PI); g.translate(cx, cy, zG); const o = add(g, glass, 'board-glass'); o.renderOrder = 5; }
  // ================================================================================================= THE DROPS THAT HANG (a drop that hangs is its surface's owner's)
  // along the case's sill and the hood's drip edge (they hold the letters' light), under the girder's bottom chords and the walkway's kerb, on the legs' collars
  { const lit = [], plain = [], drop = (x, y, z, r, to) => { const g = new THREE.SphereGeometry(r, 7, 6); g.scale(1, 1.55, 1); g.translate(x, y - r * 1.3, z); to.push(g); };
    for (let i = 0; i < 74; i++) { const x = cx - cw / 2 + 0.05 + (i + hsh(300 + i) * 0.8) * (cw - 0.1) / 74; if (hsh(310 + i) < 0.78) drop(x, cy - chh / 2 - 0.05, zG - 0.11 + 0.04 * hsh(320 + i), 0.0045 + 0.0045 * hsh(330 + i), lit); }
    for (let i = 0; i < 60; i++) { const x = cx - cw / 2 + (i + hsh(340 + i) * 0.8) * cw / 60; if (hsh(350 + i) < 0.7) drop(x, cy + chh / 2 - 0.08, zG - 0.42, 0.004 + 0.005 * hsh(360 + i), lit); }
    for (let i = 0; i < 90; i++) { const x = gx0 + (i + hsh(370 + i)) * (gx1 - gx0) / 90, z = hsh(380 + i) < 0.5 ? TZ[0] + 0.045 : TZ[1] - 0.045; if (hsh(390 + i) < 0.75) drop(x, TY[0] + 0.005, z + (hsh(400 + i) - 0.5) * 0.06, 0.004 + 0.005 * hsh(410 + i), plain); }
    for (const x of LEGX) for (let i = 0; i < 14; i++) drop(x + (hsh(420 + i + x) - 0.5) * 0.4, 0.335, (hsh(430 + i) < 0.5 ? TZ[0] - 0.036 : TZ[1] + 0.036), 0.0035 + 0.004 * hsh(440 + i), plain);
    const mk = (em) => { const m = new THREE.MeshStandardMaterial({ color: 0xcfd9e3, metalness: 1.0, roughness: 0.04, emissive: new THREE.Color(white[0] * em, white[1] * em, white[2] * em) }); m.envMap = env; m.envMapIntensity = 2.0; return m; };
    add(merge(lit), mk(1.6), 'portal-drops-lit'); add(merge(plain), mk(0.0), 'portal-drops'); }
  void spill;
  return { group, materials: { tubeMat, flickMat, enamel, glass }, triangles: () => Math.round(ntris), textures: texList,
    /** one tube of the E of HALDEN is failing: it stutters (a function of time alone) */
    update(ts) { const u = ts * 24, s = Math.sin(u * 1.7) + Math.sin(u * 0.73 + 1.3) + Math.sin(u * 3.1 + 0.4), on = s > -1.35 ? 1 : 0.18; flickMat.uniforms.uCol.value.copy(tubeCol).multiplyScalar(on * (0.9 + 0.1 * Math.sin(u * 9.0))); } };
}
