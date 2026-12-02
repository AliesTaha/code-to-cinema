// engraver/head.js (v11 r3 open2, system `engraver`). ARM 1'S CUTTING HEAD at macro quality, and ARM 2'S SPINDLE.
// THE HEAD'S OWN FRAME (kin.js HEAD_BASIS): the origin is the middle of the nozzle's mouth; +z is the way the torch points (into the steel, leaning 40 degrees);
// the torch's body runs back along -z; +y is the nearest to "up"; +x is the flank that faces the lens of frame 0 and the open air (the lens of 19 to 30 sees +x
// and the top). Metres. Nothing of the head stands over the torch's own top: the lines over the hero line stay clear (the bible's hard edge: v < 0.02).
//   it is seen: at frame 0, 18 cm off and out of focus (a blur disc of 3 % of the width): its outline, the arc before it, the wet on it;
//               at 19 to 30, in focus, 0.35 to 0.6 m off, 10 % of the frame's width (about 190 px at 1080, 380 at 2160): a millimetre is 5 to 11 pixels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TORCH, HEAD_BASIS, hash } from './kin.js';

/** a solid of revolution about the head's z: prof = [[t (m back from the mouth), r], ...] */
/** (write a profile from inside its bore, to its front, along its outside to its back: three's lathe faces outward when the points climb, so they are turned round here) */
export function lathe(prof, seg = 48) { const pts = prof.map(([t, r]) => new THREE.Vector2(Math.max(r, 1e-6), -t)).reverse(), g = new THREE.LatheGeometry(pts, seg); g.rotateX(Math.PI / 2); return g; }
const cyl = (r0, r1, len, seg = 20, open = false) => new THREE.CylinderGeometry(r1, r0, len, seg, 1, open);
/** a cylinder from a to b */
export function rod(a, b, r0, r1 = r0, seg = 14) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), g = cyl(r0, r1, l, seg); g.translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(A.x, A.y, A.z); return g; }
export function tube(pts, r, seg = 40, rad = 10) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5); return new THREE.TubeGeometry(c, seg, r, rad, false); }
const hexNut = (r, h) => { const g = new THREE.CylinderGeometry(r, r, h, 6); return g; };
const strip = g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); return n; };
export const merge = list => mergeGeometries(list.map(strip), false);
/** an extruded or bent solid carries its uv in metres: brought to `per` tiles a metre, so that a grain made for a tile is the grain's own size on it */
export const uvScale = (g, per) => { const uv = g.attributes.uv; if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * per, uv.getY(i) * per); return g; };
export const count = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
/** everything of one material in one rigid body is ONE mesh (the budget counts draw calls): gather with add(geo, mat), then flush() -> triangles */
export function collector(group, name) { const map = new Map(); return { add(geo, mat) { if (!map.has(mat)) map.set(mat, []); map.get(mat).push(geo); },
  flush() { let tris = 0; for (const [mat, list] of map) { const g = merge(list), m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.name = name; group.add(m); tris += count(g); } map.clear(); return tris; } }; }

/** THE CUTTING HEAD: a THREE.Group in the head's own frame. M: the materials (machine.js materials()). */
export function buildHead(M) {
  const g = new THREE.Group(); g.name = 'open2-engraver-head'; let tris = 0;
  // (the parts that stand by the hot nozzle take its glow, and the glow of the steel it lights: their own copies of the materials, lit from machine.js by the nib's heat)
  // (that light comes from in front of the head, where the steel is lit: a face takes it by how far it looks that way: `glowDir`, the torch's own axis in view space, set every sub-frame)
  const glowDir = { value: new THREE.Vector3(0, 0, -1) };
  const glow = [], lit = (mat, k) => { const m = mat.clone(); m.emissive = new THREE.Color(0, 0, 0); m.onBeforeCompile = sh => { sh.uniforms.uGlowDir = glowDir; sh.fragmentShader = 'uniform vec3 uGlowDir;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= 0.10 + 0.90 * pow(max(dot(normalize(normal), uGlowDir), 0.0), 1.5);'); }; m.customProgramCacheKey = () => 'open2-engraver-glow'; glow.push({ m, k }); return m; };
  const Mcup = lit(M.blackSteel, 2.2), Mring = lit(M.knurl, 0.9), Mcer = lit(M.ceramic, 1.4), Mbody = lit(M.turned, 0.25);
  const col = collector(g, 'open2-engraver-head-part'), add = (geo, mat) => col.add(geo, mat);
  // 1. the nozzle: copper, a 1.8 mm orifice, heat-tinted to straw and bronze behind its hot end
  const tip = add(lathe([[0.0034, 0.0006], [0.0003, 0.0009], [0.0, 0.00105], [0.0, 0.0021], [0.0004, 0.00245], [0.0105, 0.0046], [0.0112, 0.0050], [0.0128, 0.0050]], 56), M.copper, 'tip');
  // 2. the shield cup round it (blackened steel): a castellated lip (eight teeth), the gap between cup and copper
  { const cup = lathe([[0.0128, 0.0052], [0.0088, 0.0052], [0.0088, 0.0062], [0.0096, 0.0068], [0.0212, 0.0068], [0.0220, 0.0063]], 56), teeth = [];
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 6.2832, b = new THREE.BoxGeometry(0.0019, 0.0011, 0.0020); b.translate(0, 0.0057, -0.0079); b.rotateZ(a); teeth.push(b); }
    add(merge([cup, ...teeth]), Mcup, 'cup'); }
  // 3. the retaining ring: knurled, chamfered
  add(lathe([[0.0220, 0.0063], [0.0222, 0.0080], [0.0228, 0.0086], [0.0294, 0.0086], [0.0300, 0.0080], [0.0302, 0.0074]], 64), Mring, 'ring');
  // 4. the insulator: glazed ceramic, a groove round it, soot from the arc on its forward half
  add(lathe([[0.0302, 0.0074], [0.0306, 0.0076], [0.0349, 0.0076], [0.0352, 0.0070], [0.0361, 0.0070], [0.0364, 0.0076], [0.0408, 0.0076], [0.0411, 0.0072]], 56), Mcer, 'ceramic');
  // 5. the body: a lock ring, a turned tube, graduations cut round it, the rear cap
  add(lathe([[0.0411, 0.0072], [0.0412, 0.0089], [0.0418, 0.0092], [0.0442, 0.0092], [0.0448, 0.0083], [0.0585, 0.0083], [0.0588, 0.0080], [0.0596, 0.0080], [0.0599, 0.0083], [0.0760, 0.0083], [0.0763, 0.0080], [0.0771, 0.0080], [0.0774, 0.0083],
    [0.1060, 0.0083], [0.1068, 0.0086], [0.1090, 0.0086], [0.1100, 0.0080], [0.1130, 0.0066], [0.1150, 0.0045], [0.1158, 0.0001]], 56), Mbody, 'body');
  // 5b. its rating sleeve: a band of bright steel round the body with the machine's name cut in it (3 mm capitals: read at 4K while it waits)
  { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#6f747b'; x.fillRect(0, 0, 1024, 256); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${i % 2 ? 30 : 150},${i % 2 ? 32 : 156},${i % 2 ? 36 : 164},0.10)`; x.fillRect(0, (i * 37) % 256, 1024, 1); }
    x.fillStyle = '#101214'; x.textBaseline = 'middle'; x.font = '700 58px Helvetica, Arial, sans-serif'; for (let k = 0; k < 2; k++) { x.fillText('HALDEN  ENG 27\u00b73', 24 + k * 512, 78); x.font = '600 40px Helvetica, Arial, sans-serif'; x.fillText('ARM 1  DESIGNATION', 24 + k * 512, 150); x.fillText('CL 40 A   IP 67', 24 + k * 512, 208); x.font = '700 58px Helvetica, Arial, sans-serif'; }
    for (let i = 0; i < 64; i++) x.fillRect(i * 16, 236, i % 4 ? 2 : 4, i % 4 ? 12 : 20);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.wrapS = THREE.RepeatWrapping;
    const sl = new THREE.CylinderGeometry(0.00845, 0.00845, 0.0220, 56, 1, true); sl.rotateX(Math.PI / 2); sl.rotateZ(1.9); sl.translate(0, 0, -0.0915);
    const m = new THREE.Mesh(sl, new THREE.MeshPhysicalMaterial({ map: t, metalness: 1, roughness: 0.33, envMap: M.turned.envMap, clearcoat: 0.7, clearcoatRoughness: 0.05 })); m.name = 'open2-engraver-head-sleeve'; m.castShadow = true; g.add(m); tris += 112; g.userData.sleeveTex = ['head-sleeve', 1024, 256]; }
  // 6. the clamp that holds the torch in the head's block: a split band, two lugs, two socket screws
  { const band = lathe([[0.0612, 0.0086], [0.0615, 0.0098], [0.0745, 0.0098], [0.0748, 0.0086]], 48), parts = [band];
    for (const z of [-0.0648, -0.0712]) { const lug = new THREE.BoxGeometry(0.0072, 0.0100, 0.0052); lug.translate(0, -0.0132, z); parts.push(lug); }
    add(merge(parts), M.blackSteel, 'clamp');
    const screws = []; for (const z of [-0.0648, -0.0712]) { const s = cyl(0.0019, 0.0019, 0.0092, 12); s.rotateZ(Math.PI / 2); s.translate(0, -0.0140, z); screws.push(s); const h = hexNut(0.0026, 0.0018); h.rotateZ(Math.PI / 2); h.translate(0.0046, -0.0140, z); screws.push(h); }
    add(merge(screws), M.bolt, 'clamp-screws'); }
  // 7. the fittings on the rear cap (brass), and the three lines that leave them: coolant out and back (braided), the pilot lead in a spring guard
  { const fit = [], hoses = [], lead = [];
    const P = [[0.0036, 0.0030], [-0.0036, 0.0030], [0.0, -0.0040]];
    P.forEach(([x, y], i) => { const n = hexNut(0.0030, 0.0042); n.rotateX(Math.PI / 2); n.translate(x, y, -0.1168); fit.push(n); const f = cyl(0.0021, 0.0021, 0.005, 10); f.rotateX(Math.PI / 2); f.translate(x, y, -0.1205); fit.push(f);
      const path = [[x, y, -0.121], [x * 1.4, y - 0.004, -0.136], [x * 2.6 + (i === 2 ? 0.004 : 0), -0.022 + y, -0.150], [x * 2.2, -0.052, -0.156], [x * 1.6, -0.080, -0.150], [x * 1.2, -0.104, -0.138]];
      (i === 2 ? lead : hoses).push(tube(path, i === 2 ? 0.0019 : 0.0024, 48, 10)); });
    add(merge(fit), M.brass, 'fittings'); add(merge(hoses), M.braid, 'hoses'); add(merge(lead), M.blackSteel, 'lead'); }
  // 8. the head's block (cast, painted, chipped): the torch lies in a saddle on its top; a bolted cover on the flank that faces the lens; fins under it
  { const sh = new THREE.Shape(), w = 0.0170, y0 = -0.0640, y1 = -0.0105, r = 0.0040; sh.moveTo(-w + r, y0); sh.lineTo(w - r, y0); sh.quadraticCurveTo(w, y0, w, y0 + r); sh.lineTo(w, y1 - r); sh.quadraticCurveTo(w, y1, w - r, y1); sh.lineTo(-w + r, y1); sh.quadraticCurveTo(-w, y1, -w, y1 - r); sh.lineTo(-w, y0 + r); sh.quadraticCurveTo(-w, y0, -w + r, y0);
    const body = uvScale(new THREE.ExtrudeGeometry(sh, { depth: 0.0600, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 3, curveSegments: 8 }), 50); body.translate(0, 0, -0.1130);
    const fins = []; for (let i = 0; i < 6; i++) { const f = new THREE.BoxGeometry(0.0300, 0.0050, 0.0018); f.translate(0, -0.0662, -0.058 - i * 0.0098); fins.push(f); }
    add(merge([body, ...fins]), M.cast, 'block');
    const cover = new THREE.BoxGeometry(0.0016, 0.0360, 0.0440); cover.translate(0.0186, -0.0372, -0.0830); add(cover, M.turned, 'cover');
    const bolts = []; for (const [y, z] of [[-0.0220, -0.0640], [-0.0220, -0.1020], [-0.0524, -0.0640], [-0.0524, -0.1020]]) { const b = hexNut(0.0021, 0.0016); b.rotateZ(Math.PI / 2); b.translate(0.0200, y, z); bolts.push(b); const w2 = cyl(0.0029, 0.0029, 0.0004, 14); w2.rotateZ(Math.PI / 2); w2.translate(0.0192, y, z); bolts.push(w2); }
    add(merge(bolts), M.bolt, 'cover-bolts'); }
  // 9. the eye that watches the cut: a small lens in a barrel on the flank that faces the lens, a hood over its glass
  { const barrel = lathe([[0.0, 0.0044], [0.0004, 0.0054], [0.0050, 0.0054], [0.0054, 0.0050], [0.0220, 0.0050], [0.0224, 0.0058], [0.0260, 0.0058]], 36); barrel.translate(0.0128, -0.0215, -0.0270);
    const hood = new THREE.CylinderGeometry(0.0058, 0.0058, 0.0050, 28, 1, true, -1.2, 2.4); hood.rotateX(Math.PI / 2); hood.translate(0.0128, -0.0215, -0.0250);
    add(merge([barrel, hood]), M.blackSteel, 'eye-barrel');
    const glass = new THREE.SphereGeometry(0.0062, 28, 10, 0, 6.2832, 0, 0.72); glass.rotateX(Math.PI / 2); glass.translate(0.0128, -0.0215, -0.0318); add(glass, M.glass, 'eye-glass');
    const br = new THREE.BoxGeometry(0.0050, 0.0080, 0.0150); br.translate(0.0128, -0.0160, -0.0440); add(br, M.cast, 'eye-bracket'); }
  // 10. the wrist: a ball in a collar, where the forearm takes the head
  { const ball = new THREE.SphereGeometry(0.0190, 28, 18); ball.translate(...TORCH.wrist); const col = lathe([[0, 0.0215], [0.0030, 0.0235], [0.0100, 0.0235], [0.0130, 0.0215]], 36); col.rotateX(Math.PI / 2); col.translate(TORCH.wrist[0], TORCH.wrist[1] - 0.004, TORCH.wrist[2]);
    add(ball, M.turned, 'wrist-ball'); add(col, M.blackSteel, 'wrist-collar'); }
  // 11. the water on it: beads on the body's upper side and on the block (none on the hot end: it boils off), drops hanging under the block
  const beads = []; { const rnd = i => hash(i * 7 + 31);
    for (let i = 0; i < 130; i++) { const onBody = i < 78, t = onBody ? 0.046 + 0.062 * rnd(i) : 0.056 + 0.052 * rnd(i), a = onBody ? (rnd(i + 500) - 0.5) * 2.6 + 0.35 : 0, r = 0.00022 + 0.00075 * rnd(i + 900) ** 2.2;
      if (onBody) beads.push({ p: [Math.sin(a) * (0.0083 + r * 0.55), Math.cos(a) * (0.0083 + r * 0.55), -t], n: [Math.sin(a), Math.cos(a), 0], r });
      else { const side = rnd(i + 1300) < 0.6; beads.push(side ? { p: [0.0182 + r * 0.5, -0.014 - 0.046 * rnd(i + 1700), -t], n: [1, 0, 0], r } : { p: [(rnd(i + 2100) - 0.5) * 0.028, -0.0105 + r * 0.5, -t], n: [0, 1, 0], r }); } } }
  tris += col.flush();
  const bg = new THREE.SphereGeometry(1, 12, 8), beadMesh = new THREE.InstancedMesh(bg, M.water, beads.length + 5), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), zAx = new THREE.Vector3(0, 0, 1);
  beads.forEach((b, i) => { q.setFromUnitVectors(zAx, new THREE.Vector3(...b.n)); s3.set(b.r, b.r, b.r * 0.62); p3.set(...b.p); beadMesh.setMatrixAt(i, m4.compose(p3, q, s3)); });
  // (five drops hang under the block's fins: long, heavy; one of them lets go: machine.js poses it)
  const hang = [[-0.006, -0.0690, -0.0640], [0.007, -0.0690, -0.0820], [-0.002, -0.0690, -0.0990], [0.010, -0.0690, -0.1060], [-0.011, -0.0690, -0.0760]];
  hang.forEach((p, i) => { q.identity(); s3.set(0.0009, 0.0016, 0.0009); p3.set(p[0], p[1] - 0.0012, p[2]); beadMesh.setMatrixAt(beads.length + i, m4.compose(p3, q, s3)); });
  beadMesh.name = 'open2-engraver-head-beads'; beadMesh.frustumCulled = false; g.add(beadMesh); tris += (beads.length + 5) * count(bg);
  g.userData = { ...g.userData, tris, tip, beadMesh, hang, beadCount: beads.length, glow, glowDir };
  return g;
}

/** ARM 2'S SPINDLE (it makes the verdict cells: a dimple, or a hole through to the lit core): its own frame: the origin is the cutter's tip, +z the way it cuts
 *  (into the steel), the body back along -z. Seen from 4 to 5 m: a centimetre is 2.5 to 5 pixels. */
export function buildSpindle(M) {
  const g = new THREE.Group(); g.name = 'open2-engraver-spindle'; let tris = 0; const col = collector(g, 'open2-engraver-spindle-part'), add = (geo, mat) => col.add(geo, mat);
  const cutter = new THREE.Group(); g.add(cutter);
  { const bit = lathe([[0.0, 0.0010], [0.0020, 0.0045], [0.0260, 0.0045], [0.0270, 0.0038], [0.0500, 0.0038]], 20), fl = []; for (let i = 0; i < 4; i++) { const b = new THREE.BoxGeometry(0.0012, 0.0094, 0.0240); b.rotateZ(i * Math.PI / 4); b.translate(0, 0, -0.0140); fl.push(b); }
    const m = new THREE.Mesh(merge([bit, ...fl]), M.bolt); m.castShadow = true; cutter.add(m); tris += count(m.geometry); }
  add(lathe([[0.0500, 0.0120], [0.0520, 0.0165], [0.0700, 0.0165], [0.0720, 0.0140], [0.0800, 0.0140]], 28), M.turned, 'chuck');
  add(lathe([[0.0800, 0.0260], [0.0820, 0.0300], [0.1000, 0.0300], [0.1020, 0.0340], [0.2500, 0.0340], [0.2540, 0.0300], [0.2700, 0.0300], [0.2760, 0.0200], [0.2800, 0.0001]], 36), M.turned, 'motor');
  { const fins = []; for (let i = 0; i < 9; i++) fins.push(lathe([[0.112 + i * 0.014, 0.0340], [0.1125 + i * 0.014, 0.0385], [0.1175 + i * 0.014, 0.0385], [0.118 + i * 0.014, 0.0340]], 36)); add(merge(fins), M.blackSteel, 'fins'); }
  { const sh = new THREE.BoxGeometry(0.070, 0.090, 0.120); sh.translate(0, -0.060, -0.200); const guard = new THREE.CylinderGeometry(0.040, 0.040, 0.050, 28, 1, true, 0.5, 5.3); guard.rotateX(Math.PI / 2); guard.translate(0, 0, -0.055);
    add(merge([sh]), M.cast, 'saddle'); add(guard, M.blackSteel, 'guard'); }
  { const h = [tube([[0.02, 0.02, -0.282], [0.03, 0.0, -0.33], [0.03, -0.08, -0.34], [0.02, -0.16, -0.30]], 0.0075, 30, 10), tube([[-0.02, 0.02, -0.282], [-0.035, 0.0, -0.32], [-0.03, -0.09, -0.33], [-0.02, -0.16, -0.29]], 0.006, 30, 10)]; add(merge(h), M.blackSteel, 'lines'); }
  tris += col.flush();
  g.userData = { tris, cutter };
  return g;
}
