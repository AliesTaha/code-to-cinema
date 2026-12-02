// engraver/machine.js (v11 r3 open2, system `engraver`). THE MACHINE: its materials, the rail on ring 27's lower lip, the carriage in the gap behind the gallery,
// the two arms that come UP from it to their work. Plate coordinates; what runs along the drum is built along it (kin.js bend: the carriage is 5 m long and the
// steel falls 0.1 m away from the plate's flat frame over that length).
//   seen: 31 to 56, from 0.6 to 8.5 m: the upper half metre of the carriage over the gallery's deck, behind its inner rail; the arms whole; at 46 to 52 a metre of
//   the picture is 240 pixels of a 1080 frame.
import * as THREE from 'three';
import { R, bend, ARM, hash } from './kin.js';
import { lathe, rod, tube, merge, count, collector, uvScale } from './head.js';
import { REGISTER } from '../map.js';
import * as TX from './tex.js';

/** The materials (every one takes `env`: rig.env, or tex.js fallbackEnv while `air` gives none). Wetness 1: a film of water (a clear coat) on what is not hot. */
export function materials(env) {
  const T = { turned: TX.turned(512), knurl: TX.knurl(256), cast: TX.cast(512), braid: TX.braid(256), plate: TX.wetPlate(512) }, texList = [['turned-n', 512, 512], ['turned-r', 512, 512], ['knurl-n', 256, 256], ['knurl-r', 256, 256], ['cast-n', 512, 512], ['cast-r', 512, 512], ['braid-n', 256, 256], ['braid-r', 256, 256], ['wetplate-n', 512, 512], ['wetplate-r', 512, 512]];
  const rep = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
  const P = o => new THREE.MeshPhysicalMaterial({ envMap: env, envMapIntensity: 1, ...o }), S = o => new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1, ...o });
  // the nozzle's own maps along its profile: sooted copper at its hot end, bronze and straw behind it; and where it glows
  const grad = (fn, srgb) => { const n = 64, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const c = fn(i / (n - 1)); d[i * 4] = c[0] * 255; d[i * 4 + 1] = c[1] * 255; d[i * 4 + 2] = c[2] * 255; d[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(d, 1, n, THREE.RGBAFormat); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const tipCol = grad(v => { const k = sm(0.30, 0.80, v); return [0.62 - 0.44 * k, 0.40 - 0.31 * k, 0.24 - 0.19 * k]; }, true), tipGlow = grad(v => { const k = sm(0.29, 0.44, v) ** 1.5; return [k, k, k]; }, false);      // (three's lathe counts v by the profile's points: the cone is 0.29 to 0.43, its hot face and bore beyond)
  const M = {
    copper: P({ color: 0xffffff, map: tipCol, metalness: 1, roughness: 0.34, normalMap: rep(T.turned.normal, 1, 2), normalScale: new THREE.Vector2(0.35, 0.35), emissive: new THREE.Color(0, 0, 0), emissiveMap: tipGlow }),
    blackSteel: S({ color: 0x0b0c0e, metalness: 0.9, roughness: 0.40, normalMap: rep(T.turned.normal, 1, 3), normalScale: new THREE.Vector2(0.4, 0.4), side: THREE.DoubleSide }),
    knurl: S({ color: 0x1a1b1e, metalness: 0.95, roughness: 0.42, normalMap: rep(T.knurl.normal, 3, 1), roughnessMap: rep(T.knurl.rough, 3, 1) }),
    ceramic: P({ color: 0x8f887a, metalness: 0, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.07, normalMap: rep(T.cast.normal, 2, 1), normalScale: new THREE.Vector2(0.15, 0.15) }),
    turned: P({ color: 0x34373c, metalness: 1, roughness: 0.6, normalMap: rep(T.turned.normal, 1, 4), normalScale: new THREE.Vector2(0.5, 0.5), roughnessMap: rep(T.turned.rough, 1, 4), clearcoat: 0.7, clearcoatRoughness: 0.05 }),
    cast: P({ color: 0x1a1d22, metalness: 0.6, roughness: 0.9, normalMap: rep(T.cast.normal, 2, 2), normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: rep(T.cast.rough, 2, 2), clearcoat: 0.6, clearcoatRoughness: 0.08 }),
    paint: P({ color: 0x1c2026, metalness: 0.5, roughness: 0.9, normalMap: rep(T.plate.normal, 3, 3), normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: rep(T.plate.rough, 3, 3), clearcoat: 0.6, clearcoatRoughness: 0.07 }),
    bolt: S({ color: 0x5c6066, metalness: 1, roughness: 0.32 }),
    brass: S({ color: 0x8a6a30, metalness: 1, roughness: 0.36 }),
    braid: S({ color: 0x6d7076, metalness: 1, roughness: 0.5, normalMap: rep(T.braid.normal, 2, 24), normalScale: new THREE.Vector2(1, 1), roughnessMap: rep(T.braid.rough, 2, 24) }),
    rubber: S({ color: 0x0a0a0b, metalness: 0, roughness: 0.55 }),
    chrome: S({ color: 0x9aa0a8, metalness: 1, roughness: 0.12 }),
    glass: P({ color: 0x030507, metalness: 0, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }),
    water: P({ color: 0x0c1016, metalness: 0, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.0, envMapIntensity: 2.0 }) };
  return { M, T, texList };
}

/** a box given along the drum (arc a0..a1, v0..v1, off o0..o1), bent to it */
export function cbox(a0, a1, v0, v1, o0, o1) { const na = Math.max(1, Math.ceil((a1 - a0) / 0.25)), g = new THREE.BoxGeometry(a1 - a0, v1 - v0, o1 - o0, na, 1, 1); g.translate((a0 + a1) / 2, (v0 + v1) / 2, (o0 + o1) / 2); return bendGeo(g); }
/** any geometry built in (arc, v, off) is bent to the drum; its uv becomes (arc, v) in metres */
export function bendGeo(g) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = p.getX(i), v = p.getY(i), q = bend(a, v, p.getZ(i)); if (uv) uv.setXY(i, a, v); p.setXYZ(i, q[0], q[1], q[2]); } g.computeVertexNormals(); return g; }
const cylZ = (r, len, seg = 28) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateX(Math.PI / 2); return g; };
const boltRing = (n, rad, r, h, z, phase = 0) => { const out = []; for (let i = 0; i < n; i++) { const a = phase + i / n * 6.2832, b = new THREE.CylinderGeometry(r, r, h, 6); b.rotateX(Math.PI / 2); b.translate(Math.cos(a) * rad, Math.sin(a) * rad, z); out.push(b); } return out; };

/** One arm: two links. Each link's own frame: the origin at its lower joint, +y to its upper joint, +z the normal of the arm's plane, +x in the plane.
 *  k: its scale against arm 1 (arm 2 is the heavier). Returns { upper, fore (THREE.Groups), tris } */
export function buildArm(M, A, k = 1) {
  const L1 = A.L1, L2 = A.L2; let tris = 0; const cols = new Map(), grp = name => { const g = new THREE.Group(); g.name = 'open2-engraver-' + name; cols.set(g, collector(g, 'open2-engraver-' + name + '-part')); return g; };
  // (three materials a link: what is cast or painted, what is bright steel, what is black: at 0.4 m and more the rest is not seen)
  const ONE = new Map([[M.paint, M.cast], [M.turned, M.bolt], [M.chrome, M.bolt], [M.rubber, M.blackSteel], [M.braid, M.bolt]]), put = (g, geo, mat) => cols.get(g).add(geo, ONE.get(mat) || mat);
  // ---- the upper arm: a box beam with ribs, its ram, the elbow's drum and its drive ----
  const upper = grp('upper');
  { const sh = new THREE.Shape(), w = 0.034 * k, h = 0.025 * k, r = 0.006 * k; sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.quadraticCurveTo(w, -h, w, -h + r); sh.lineTo(w, h - r); sh.quadraticCurveTo(w, h, w - r, h); sh.lineTo(-w + r, h); sh.quadraticCurveTo(-w, h, -w, h - r); sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w, -h, -w + r, -h);
    const beam = uvScale(new THREE.ExtrudeGeometry(sh, { depth: L1 - 0.11 * k, bevelEnabled: true, bevelThickness: 0.003 * k, bevelSize: 0.003 * k, bevelSegments: 2, curveSegments: 6 }), 14); beam.rotateX(-Math.PI / 2); beam.translate(0, 0.055 * k, 0);
    const ribs = []; for (let i = 0; i < 5; i++) { const y = 0.10 * k + (L1 - 0.22 * k) * i / 4; for (const z of [-1, 1]) { const b = new THREE.BoxGeometry(0.060 * k, 0.010 * k, 0.004 * k); b.translate(0, y, z * 0.027 * k); ribs.push(b); } }
    const lugS = cylZ(0.058 * k, 0.062 * k, 32), lugE = cylZ(0.050 * k, 0.090 * k, 32); lugE.translate(0, L1, 0);
    put(upper, merge([beam, ...ribs, lugS, lugE]), M.cast);
    const cap = cylZ(0.040 * k, 0.012 * k, 28); cap.translate(0, L1, -0.050 * k); const motor = cylZ(0.030 * k, 0.080 * k, 24); motor.translate(0, L1, 0.082 * k); const capS = cylZ(0.046 * k, 0.010 * k, 28); capS.translate(0, 0, 0.035 * k);      // (+z is out of the steel: the elbow's drive stands on the open side, inside w = 0.30)
    put(upper, merge([cap, motor, capS]), M.turned);
    put(upper, merge([...boltRing(10, 0.038 * k, 0.0042 * k, 0.006 * k, 0.047 * k).map(b => { b.translate(0, L1, 0); return b; }), ...boltRing(6, 0.021 * k, 0.0036 * k, 0.005 * k, 0.124 * k).map(b => { b.translate(0, L1, 0); return b; }), ...boltRing(8, 0.036 * k, 0.0042 * k, 0.006 * k, 0.042 * k)]), M.bolt);
    // the ram: a cylinder and its bright rod beside the beam
    const x = 0.056 * k; put(upper, merge([rod([x, 0.06 * k, 0], [x, 0.36 * L1 + 0.1, 0], 0.017 * k, 0.017 * k, 18), rod([x - 0.01, 0.03 * k, 0], [x + 0.01, 0.03 * k, 0], 0.010 * k), rod([x - 0.016 * k, L1 - 0.07 * k, 0], [x + 0.012 * k, L1 - 0.07 * k, 0], 0.010 * k)]), M.paint);
    put(upper, rod([x, 0.36 * L1 + 0.1, 0], [x - 0.004 * k, L1 - 0.07 * k, 0], 0.0075 * k, 0.0075 * k, 14), M.chrome);
    // lines clipped along its other flank
    const lines = [], clips = []; for (let j = 0; j < 3; j++) { const xx = -0.040 * k - j * 0.0085 * k, pts = []; for (let i = 0; i <= 8; i++) { const y = 0.02 + (L1 - 0.04) * i / 8; pts.push([xx - 0.003 * Math.sin(i * 1.7 + j), y, 0.004 * Math.sin(i * 2.3 + j * 2)]); } lines.push(tube(pts, (0.0034 - j * 0.0005) * k, 36, 8)); }
    for (let i = 0; i < 5; i++) { const b = new THREE.BoxGeometry(0.034 * k, 0.012 * k, 0.014 * k); b.translate(-0.049 * k, 0.07 + (L1 - 0.14) * i / 4, 0); clips.push(b); }
    put(upper, merge(lines), M.rubber); put(upper, merge(clips), M.blackSteel); }
  // ---- the forearm: a tapered tube in a fork, its fine screw, a junction box, the lines to the head, a boot at the wrist ----
  const fore = grp('fore');
  { const tubeG = lathe([[0, 0.027 * k], [0.02 * k, 0.027 * k], [0.03 * k, 0.024 * k], [L2 - 0.07 * k, 0.018 * k], [L2 - 0.06 * k, 0.023 * k], [L2 - 0.035 * k, 0.023 * k], [L2 - 0.03 * k, 0.018 * k]], 28); tubeG.rotateX(Math.PI / 2); tubeG.translate(0, 0.05 * k, 0);      // (lathe's axis is -z: turned to +y)
    const cheeks = []; for (const z of [-1, 1]) { const b = new THREE.BoxGeometry(0.070 * k, 0.130 * k, 0.012 * k); b.translate(0, 0.030 * k, z * 0.051 * k); cheeks.push(b); }
    put(fore, merge([tubeG, ...cheeks]), M.cast);
    const boot = []; for (let i = 0; i < 7; i++) { const y = L2 - 0.030 * k + i * 0.0042 * k, t = new THREE.TorusGeometry((0.0185 - i * 0.0006) * k, 0.0027 * k, 8, 24); t.rotateX(Math.PI / 2); t.translate(0, y, 0); boot.push(t); }
    put(fore, merge(boot), M.rubber);
    const x = 0.034 * k; put(fore, merge([rod([x, 0.08 * k, 0], [x * 0.9, 0.30 * L2 + 0.08, 0], 0.011 * k, 0.011 * k, 16)]), M.paint); put(fore, rod([x * 0.9, 0.30 * L2 + 0.08, 0], [0.024 * k, L2 - 0.08 * k, 0], 0.0048 * k, 0.0048 * k, 12), M.chrome);
    const jb = new THREE.BoxGeometry(0.030 * k, 0.074 * k, 0.040 * k); jb.translate(-0.038 * k, 0.24 * L2 + 0.1, 0); put(fore, jb, M.paint);
    const lid = new THREE.BoxGeometry(0.003 * k, 0.066 * k, 0.034 * k); lid.translate(-0.054 * k, 0.24 * L2 + 0.1, 0); put(fore, lid, M.turned);
    const lines = [], clips = []; for (let j = 0; j < 3; j++) { const pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8, y = 0.06 + (L2 - 0.10) * u; pts.push([(-0.030 - 0.003 * Math.sin(i * 1.9 + j)) * k + (u > 0.85 ? (u - 0.85) * 0.12 : 0), y, ((j - 1) * 0.0075 + 0.003 * Math.sin(i * 2.1 + j * 1.3)) * k]); } lines.push(tube(pts, [0.0024, 0.0024, 0.0019][j] * (k > 1 ? 1.6 : 1), 36, 8)); }
    for (let i = 0; i < 4; i++) { const b = new THREE.BoxGeometry(0.012 * k, 0.010 * k, 0.034 * k); b.translate(-0.029 * k, 0.12 + (L2 - 0.24) * i / 3, 0); clips.push(b); }
    put(fore, merge(lines.slice(0, 2)), M.braid); put(fore, lines[2], M.rubber); put(fore, merge(clips), M.blackSteel);
    const pin = cylZ(0.016 * k, 0.118 * k, 20); put(fore, merge([pin, ...boltRing(6, 0.026 * k, 0.0038 * k, 0.005 * k, 0.059 * k)]), M.bolt); }
  for (const c of cols.values()) tris += c.flush();
  return { upper, fore, tris };
}
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();
/** pose an arm's two links from its three joints (kin.js armAt) */
export function poseArm(arm, J) { const S = J.S, E = J.E, W = J.W;
  _y.set(E[0] - S[0], E[1] - S[1], E[2] - S[2]).normalize(); _x.set(W[0] - E[0], W[1] - E[1], W[2] - E[2]).normalize(); _z.crossVectors(_y, _x).normalize(); if (_z.z < 0) _z.negate(); _x.crossVectors(_y, _z).normalize();      // (+z of both links: the arm's plane's normal, OUT of the steel)
  arm.upper.position.set(S[0], S[1], S[2]); arm.upper.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  _y.set(W[0] - E[0], W[1] - E[1], W[2] - E[2]).normalize(); _x.crossVectors(_y, _z).normalize();
  arm.fore.position.set(E[0], E[1], E[2]); arm.fore.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }

/** THE RAIL AND THE CARRIAGE: a THREE.Group (plate coordinates). `far`: a cheap carriage for the five others of the ring. */
export function buildCarriage(M, { far = false } = {}) {
  const g = new THREE.Group(); g.name = 'open2-engraver-carriage' + (far ? '-far' : ''); let tris = 0; const col = collector(g, g.name + '-part'), ONE = new Map([[M.bolt, M.turned], [M.chrome, M.turned]]), put = (geo, mat) => col.add(geo, ONE.get(mat) || mat);
  const E = REGISTER.engraver, C = E.carriage, y = v => v - REGISTER.lineY, a0 = C.s[0], a1 = C.s[1], o0 = C.w[0], o1 = C.w[1], top = y(7.92), cap = y(C.y[1]);
  const hull = [cbox(a0, a1, y(C.y[0]), top, o0 + 0.02, o1), cbox(a0 - 0.06, a1 + 0.06, y(C.y[0]) + 0.1, y(C.y[0]) + 0.5, o0, o1 + 0.02)];
  // the long hood between the two turrets, its louvres; the cable trough along the outer edge; the end buffers
  hull.push(cbox(-2.95, 0.30, top, top + 0.17, o0 + 0.06, o1 - 0.07)); hull.push(cbox(a0 + 0.05, a1 - 0.05, top, top + 0.075, o1 - 0.07, o1));
  hull.push(cbox(a0 - 0.10, a0, top - 0.5, top - 0.2, o0 + 0.1, o1 - 0.1)); hull.push(cbox(a1, a1 + 0.10, top - 0.5, top - 0.2, o0 + 0.1, o1 - 0.1));
  if (!far) for (let i = 0; i < 22; i++) hull.push(cbox(-2.85 + i * 0.14, -2.85 + i * 0.14 + 0.085, top + 0.17, top + 0.182, o0 + 0.10, o1 - 0.11));
  // the two turrets: a yoke of two cheeks and the shoulder's drum between them, its bolted cap to the open air
  const drums = [], bolts = [];
  for (const [i, sh] of [E.shoulder1, E.shoulder2].entries()) { const k = i ? 1.3 : 1, a = sh[0], v = sh[1], o = sh[2];
    for (const s of [-1, 1]) hull.push(cbox(a + s * 0.105 * k - 0.02 * k, a + s * 0.105 * k + 0.02 * k, top - 0.02, v + 0.11 * k, o - 0.13, o + 0.13));
    const d = new THREE.CylinderGeometry(0.085 * k, 0.085 * k, 0.30, 36); d.rotateX(Math.PI / 2); d.translate(a, v, o); drums.push(bendGeo(d));
    for (let j = 0; j < 12; j++) { const an = j / 12 * 6.2832, b = new THREE.CylinderGeometry(0.0065 * k, 0.0065 * k, 0.012, 6); b.rotateX(Math.PI / 2); b.translate(a + Math.cos(an) * 0.066 * k, v + Math.sin(an) * 0.066 * k, o + 0.155); bolts.push(bendGeo(b)); } }
  put(merge(hull), M.paint); put(merge(drums), M.turned); if (!far) put(merge(bolts), M.bolt);
  if (!far) {
    // two gas bottles lying on the hood's flank, their bands; a stack that breathes steam; the drag chain's links; grab rails
    const bottles = [], bands = []; for (const [b0, b1] of [[-2.55, -1.45], [-1.20, -0.10]]) { const c = new THREE.CylinderGeometry(0.062, 0.062, b1 - b0, 24, 6); c.rotateZ(Math.PI / 2); c.translate((b0 + b1) / 2, top + 0.235, o0 + 0.20); bottles.push(bendGeo(c));
      for (const u of [0.2, 0.8]) { const t = new THREE.CylinderGeometry(0.066, 0.066, 0.03, 24); t.rotateZ(Math.PI / 2); t.translate(b0 + (b1 - b0) * u, top + 0.235, o0 + 0.20); bands.push(bendGeo(t)); } }
    put(merge(bottles), M.turned); put(merge(bands), M.blackSteel);
    const stack = new THREE.CylinderGeometry(0.03, 0.035, 0.34, 16); stack.translate(-3.62, top + 0.17, o0 + 0.16); put(bendGeo(stack), M.blackSteel);
    const links = []; for (let i = 0; i < 64; i++) links.push(cbox(a0 + 0.08 + i * 0.076, a0 + 0.08 + i * 0.076 + 0.058, top + 0.075, top + 0.118, o1 - 0.064, o1 - 0.006)); put(merge(links), M.blackSteel);
    const rails = []; for (const [r0, r1] of [[-3.5, -3.05], [0.95, 1.15]]) { const pts = [[r0, top, o1 - 0.03], [r0, top + 0.20, o1 - 0.03], [r1, top + 0.20, o1 - 0.03], [r1, top, o1 - 0.03]].map(p => bend(p[0], p[1], p[2])); rails.push(tube(pts, 0.011, 24, 8)); } put(merge(rails), M.chrome);
  }
  // THE RAIL on the ring's lower lip (two heads on a bed): under the gallery's deck: it is all but hidden
  if (!far) { const lo = y(E.rail.y[0]), hi = y(E.rail.y[1]); put(merge([cbox(-14, 12, lo, lo + 0.30, E.rail.w[0], E.rail.w[1]), cbox(-14, 12, lo + 0.30, hi, E.rail.w[0] + 0.03, E.rail.w[0] + 0.10), cbox(-14, 12, lo + 0.30, hi, E.rail.w[1] - 0.10, E.rail.w[1] - 0.03)]), M.blackSteel); }
  tris += col.flush(); if (far) g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  g.userData = { tris };
  return g;
}
/** the carriage's skin: paint, seams, bolts, a stencil; laid by (arc, v) in metres on the hull */
export function carriageSkin(M) { const C = REGISTER.engraver.carriage, a0 = C.s[0] - 0.2, a1 = C.s[1] + 0.2, v0 = C.y[0] - REGISTER.lineY - 0.1, v1 = C.y[1] - REGISTER.lineY + 0.3, px = 300;
  const tex = TX.panelColor(a1 - a0, v1 - v0, px, (g, p, W, H) => { g.fillStyle = '#2a2f37'; g.fillRect(0, 0, W, H); const X = a => (a - a0) * p, Y = v => (v1 - v) * p;
    for (let i = 0; i < 2600; i++) { const x = hash(i * 3 + 1) * W, yy = hash(i * 3 + 2) * H, r = 1 + 5 * hash(i * 3 + 3) ** 3; g.fillStyle = hash(i + 77) < 0.5 ? 'rgba(10,12,15,0.25)' : 'rgba(70,76,86,0.18)'; g.fillRect(x, yy, r * 3, r); }
    g.strokeStyle = '#0b0d10'; g.lineWidth = 2.2; for (let a = -3.8; a <= 1.21; a += 0.625) { g.beginPath(); g.moveTo(X(a), 0); g.lineTo(X(a), H); g.stroke(); }
    for (const v of [-1.10, -1.38, -1.9]) { g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(W, Y(v)); g.stroke(); }
    g.fillStyle = '#0d0f12'; for (let a = -3.8; a <= 1.21; a += 0.625) for (let v = -2.4; v < -0.75; v += 0.105) for (const dx of [-0.03, 0.03]) { g.beginPath(); g.arc(X(a + dx), Y(v), 2.6, 0, 6.3); g.fill(); }
    g.fillStyle = 'rgba(196,202,210,0.82)'; g.font = `700 ${Math.round(0.085 * p)}px Helvetica, Arial, sans-serif`; g.textBaseline = 'middle'; g.fillText('ENGRAVER 27 · 3', X(-2.55), Y(-1.245)); g.font = `600 ${Math.round(0.042 * p)}px Helvetica, Arial, sans-serif`; g.fillText('HALDEN  REGISTER OF CANDIDATES  RING 27', X(-2.55), Y(-1.325));
    g.fillText('ARM 2  VERDICT', X(-3.62), Y(-1.245)); g.fillText('ARM 1  DESIGNATION', X(0.02), Y(-1.245));
    // runs of rust-water down from the seams
    for (let i = 0; i < 90; i++) { const x = hash(i * 5 + 11) * W, y0 = Y(-1.10) + hash(i * 5 + 12) * 40, l = 60 + 380 * hash(i * 5 + 13) ** 2; const gr = g.createLinearGradient(0, y0, 0, y0 + l); gr.addColorStop(0, 'rgba(8,9,11,0.5)'); gr.addColorStop(1, 'rgba(8,9,11,0)'); g.fillStyle = gr; g.fillRect(x, y0, 2 + 5 * hash(i * 5 + 14), l); } });
  tex.repeat.set(1 / (a1 - a0), 1 / (v1 - v0)); tex.offset.set(-a0 / (a1 - a0), -v0 / (v1 - v0)); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const m = M.paint.clone(); m.map = tex; m.color = new THREE.Color(0xffffff); m.normalMap = M.paint.normalMap; m.roughnessMap = M.paint.roughnessMap; return { mat: m, tex: ['carriage-skin', Math.round((a1 - a0) * px), Math.round((v1 - v0) * px)] }; }
export { R, ARM };
