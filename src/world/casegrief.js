// casegrief.js (v11 owner18 files4): THE PICTURES OF THE INCIDENT FILE THAT SHOW WHO WAS HURT.
//
// The owner (eighteenth block, 30 Nov): "the pain and suffering is not clear ... it should be some fucking grave, like a smaller grave of little Timmy or something,
//   next to a bigger grave ... It should be clear that there's human suffering. Maybe a robot family is dead ... Right now, these images seem like stock images.
//   No, sick robot, little robot dead."
// The rooms of src/world/caserooms.js showed what was left behind (a bottle, a pair of spectacles): nobody was in them. These three places have the people in them,
// and each says what happened at a glance, at the 240 raster lines the tube gives a picture:
//   graves   a small grave beside a larger one, at dusk: the small stone has a soft toy against it; a parent on his knees beside it, a hand on the stone
//   ward     a sick little unit in a bed: a drip, a trace on a monitor, a cloth on its brow; its mother on her knees at the bed, its hand in both of hers
//   floor    a small unit dead on a kitchen floor, the bottle beside its hand; its mother bent over it, its father standing, a smaller one holding a soft toy
// The units are the film's own android (assets/characters/pose.js, src/char/androidlook.js), cloned and dressed as src/film/family.js dresses its three; the sets
// are built with the kit of the incident file's rooms (src/world/casekit.js). Nothing here comes from an image model or from outside this film.
//
// The film does not cut to these places. They are rendered ONCE, as stills (page times GRIEF_T0 + k, one second for each view, with ?k={"grief4":1}: without that
// flag nothing of this module is built), and lab/v11/fix/files4/tools/bake.py turns the stills into grey pictures in src/screen/files3pics/ (names gf_*).
//
//   const G4 = await createCaseGrief(engine, { rig0, pose, lookMod, origin: [600, 0, 340] });  scene.add(G4.group);
//   G4.setActive(on)   G4.setView('gf_' + id)   G4.pose(ts)   G4.update(ts, ctx)   G4.cam(name, t)   G4.grade(name)
// Units: metres, Y up. A set's own frame: x to the right, z towards the lens, the floor at y = 0. Sets stand 30 m apart along x.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';      // v11 owner26 screens11:
import { VolumetricFog } from '../fx/volumetric.js';      // v11 owner26 screens11:
import { shell, madeBed, spot, fill, amb, gobo, doorGobo, put, box, cyl, ball, plain, cloth, rug, bear, bottle, spoon, canvasTex, glow, tube, fonts, fridge, drawing, pbr, rng, fbm, hash, lerp, units, tiles, windowUnit, daySky, switchPlate, curtain, table, plane, mug, sippy, calendar, prop } from './casekit.js';

export const GRIEF_T0 = 3385;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const AMBER = '#e0a070';

/** The views: id, set, cam (set frame), ev (EV over the film's). */
export const GRIEF_VIEWS = [
  { id: 'gv_wide', set: 'graves', cam: { pos: [0.3, 1.0, 4.3], look: [0.2, 0.52, 0.2], focal: 35, fstop: 5.6, focusOn: [0.4, 0.5, 0.2] }, ev: 2.4 },
  { id: 'gv_small', set: 'graves', cam: { pos: [1.0, 0.95, 3.5], look: [0.68, 0.55, 0.2], focal: 35, fstop: 5.6, focusOn: [0.45, 0.4, 0.1] }, ev: 2.4 },
  { id: 'gv_side', set: 'graves', cam: { pos: [-1.75, 0.78, 3.0], look: [0.62, 0.47, 0.25], focal: 38, fstop: 4, focusOn: [0.5, 0.45, 0.15] }, ev: 2.4 },      // v11 owner26 screens11: (was pos [-2.3, 0.75, 2.7], look [0.25, 0.5, 0.25], f/5.6: read at speed the eye went to HOLM, the nearest and largest thing on the glass. The lens has come round and looks past it: the old stone is a dark shape at the frame's left edge, TIM's stone and the parent have the middle and the light)
  { id: 'gv_bear', set: 'graves', cam: { pos: [-1.2, 0.5, 2.3], look: [0.55, 0.36, 0.15], focal: 40, fstop: 4, focusOn: [0.5, 0.3, 0.15] }, ev: 2.4 },
  { id: 'wd_wide', set: 'ward', cam: { pos: [0.5, 1.5, 4.0], look: [-0.1, 0.8, 1.2], focal: 30, fstop: 4, focusOn: [-0.2, 0.7, 1.3] }, ev: 1.6 },
  { id: 'wd_close', set: 'ward', cam: { pos: [-0.2, 1.3, 3.3], look: [-0.38, 0.74, 1.3], focal: 38, fstop: 4, focusOn: [-0.45, 0.65, 1.36] }, ev: 1.6 },
  { id: 'fl_wide', set: 'floor', cam: { pos: [0.4, 1.4, 4.7], look: [0.22, 0.8, 1.1], focal: 28, fstop: 4, focusOn: [0, 0.3, 1.4] }, ev: 2.2 },
  { id: 'fl_close', set: 'floor', cam: { pos: [-1.05, 0.85, 3.25], look: [-0.15, 0.22, 1.4], focal: 42, fstop: 4, focusOn: [-0.3, 0.2, 1.45] }, ev: 2.2 },
  { id: 'fl_high', set: 'floor', cam: { pos: [0.15, 2.3, 3.0], look: [0.05, 0.1, 1.3], focal: 28, fstop: 5.6, focusOn: [0, 0.1, 1.5] }, ev: 2.2 },
  { id: 'gv_hand', set: 'graves', cam: { pos: [-0.12, 0.74, 1.3], look: [0.5, 0.43, 0.03], focal: 45, fstop: 2.8, focusOn: [0.47, 0.6, 0.06] }, ev: 2.4 },      // v11 owner26 screens13: the exhibit's second, closer picture: the hand on the small stone, TIM / AGED 6 under it (it is the LAST view: the nine before it keep their page times; this one is 3394.5)
];

// ============================================================================================================================================================
// v11 owner26 screens11: THE GRAVES, MADE AGAIN. A supervisor listed this picture among the film's primitive frames ("rounded slabs on a blank plane, one grey, no
// v11 owner26 screens11: ground") and a stranger called it "grey clay-like". What the owner asked for stays as it was (a small new grave beside a larger one, the soft
// v11 owner26 screens11: toy, a parent of the robot family on his knees, his hand on the stone; nobody is dressed). What it is MADE of is new: scanned ground and grass
// v11 owner26 screens11: (assets/textures brown_mud_leaves_01, mud_forest, rocky_gravel, mossy_rock; assets/models grass_medium_01, dandelion_01, rock_07: the opening's
// v11 owner26 screens11: own library), a gravel path that holds water, stones cut from an outline that is worn and chipped (five shapes, old ones leaning and sunk),
// v11 owner26 screens11: letters that are CUT (a dark wall and a lit lip), a fresh heap of earth with clods, a low sun behind and to the right (long shadows towards
// v11 owner26 screens11: the lens), a soft sky from the front, a wall, bare trees and a sky behind, and the engine's own haze (src/fx/volumetric.js) lying low.
const GLTF = new GLTFLoader(), scans = new Map();
/** A scanned plant or stone of assets/models that is not in the props' manifest: its pieces by name ({ geometry, material }), each in its own frame (origin under it). */
async function scan(id, res = '4k') {
  if (!scans.has(id)) scans.set(id, GLTF.loadAsync(`/assets/models/${id}/${id}_${res}.gltf`).then(g => { const out = {}; g.scene.traverse(o => { if (!o.isMesh) return; const m = o.material; if (m.transparent || m.alphaTest > 0) { m.transparent = false; m.alphaTest = 0.4; m.depthWrite = true; } m.side = THREE.DoubleSide; if (m.map) m.map.anisotropy = 8;
    out[o.name.replace(id + '_', '').replace('_LOD0', '')] = { geometry: o.geometry, material: m }; }); return out; }));
  return scans.get(id);
}
const M4 = (x, y, z, ry, s, sy = s, tilt = 0, ta = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt * Math.cos(ta), ry, tilt * Math.sin(ta), 'YXZ')), new THREE.Vector3(s, sy, s));
function scatter(G, piece, mats, tint = null) { if (!piece || !mats.length) return null; const mat = tint ? piece.material.clone() : piece.material; if (tint) mat.color = new THREE.Color(tint); const m = new THREE.InstancedMesh(piece.geometry, mat, mats.length); mats.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m); return m; }
/** What wet things hold of the sky at dusk: dark overhead, a pale band at the horizon, nothing below it. */
let skyTex = null;
function skyEnv() { if (!skyTex) { skyTex = canvasTex(256, 128, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#161c28'); g.addColorStop(0.36, '#4b566a'); g.addColorStop(0.49, '#d9cbb4'); g.addColorStop(0.51, '#1a1c1e'); g.addColorStop(1, '#08090a'); c.fillStyle = g; c.fillRect(0, 0, W, H); }); skyTex.mapping = THREE.EquirectangularReflectionMapping; } return skyTex; }

/** The outline of a headstone, w wide and h high, its foot on y = 0: 'arch', 'gothic' (a point), 'shoulder' (a round head between two shoulders), 'flat' (its corners
 *  cut) or 'cross'. Points every 14 mm; then WORN: every point but the foot's is taken in a little, unevenly, and in a few places a piece has broken away. */
function outline(kind, w, h, seed, wear) {
  const R = rng(seed), K = [], hw = w / 2, arc = (cx, cy, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; K.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  if (kind === 'cross') { const q = 0.19 * w, a0 = 0.56 * h, a1 = 0.78 * h; K.push([q, 0], [q, a0], [hw, a0], [hw, a1], [q, a1], [q, h], [-q, h], [-q, a1], [-hw, a1], [-hw, a0], [-q, a0], [-q, 0]); }
  else { K.push([hw, 0]);
    if (kind === 'gothic') { const hs = h - 0.8 * w, top = t => hs + (h - hs) * Math.pow(Math.sin(t * Math.PI / 2), 0.7); for (let i = 0; i <= 14; i++) K.push([hw * (1 - i / 14), top(i / 14)]); for (let i = 13; i >= 0; i--) K.push([-hw * (1 - i / 14), top(i / 14)]); }
    else if (kind === 'shoulder') { const r = 0.34 * w, hs = h - r - 0.15 * r; K.push([hw, hs], [r + 0.03 * w, hs]); arc(0, h - r, r, -0.15, Math.PI + 0.15, 22); K.push([-r - 0.03 * w, hs], [-hw, hs]); }
    else if (kind === 'flat') { const c = 0.1 * w; K.push([hw, h - c], [hw - c, h], [-hw + c, h], [-hw, h - c]); }
    else arc(0, h - hw, hw, 0, Math.PI, 26);
    K.push([-hw, 0]); }
  const P = []; for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.014)); for (let k = 0; k < n; k++) P.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); } P.push(K[K.length - 1]);
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = S[S.length - 1];
  const chips = []; for (let k = 0, n = Math.round(wear * (2 + 4 * R())); k < n; k++) chips.push([len * (0.12 + 0.76 * R()), 0.018 + 0.04 * R(), wear * (0.006 + 0.016 * R())]);
  return P.map((p, i) => { if (p[1] < 0.03 || i === 0 || i === P.length - 1) return p; const a = P[i - 1], b = P[i + 1]; let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; if (nx * p[0] + ny * (p[1] - h / 2) < 0) { nx = -nx; ny = -ny; }
    let e = wear * 0.005 * fbm(S[i] * 38 + seed, seed * 1.7) + wear * 0.004 * fbm(S[i] * 9, seed + 4.2); for (const [sc, cw, cd] of chips) e += cd * Math.pow(clamp(1 - Math.abs(S[i] - sc) / cw), 0.6);
    return [p[0] - nx * e, p[1] - ny * e]; });
}
/** Letters that are CUT into a stone: the cut's dark wall, and under and to the right of it the lip that takes the light. deep 0..1. */
function cut(c, draw, deep, lip = 1) { c.save(); c.translate(3, 4); c.fillStyle = c.strokeStyle = `rgba(236,234,224,${0.42 * deep * lip})`; draw(); c.restore(); c.fillStyle = c.strokeStyle = `rgba(9,10,12,${0.3 + 0.62 * deep})`; draw(); }
/** A headstone: a slab cut to its outline (kind) with its arrises taken off, on a plinth; two cut lines on its face (the upper large) under a small glyph of a visor
 *  whose eyes are out. old: 0 (set this year: sharp) .. 1 (a century of weather: its letters half gone). Its foot is at y = 0, its face to +z. */
function stone(w, h, d, lines, mat, { kind = 'arch', seed = 1, old = 0, plinth = true, paint = false } = {}) {
  const g = new THREE.Group(), R = rng(seed + 11), bt = 0.007, sh = new THREE.Shape(outline(kind, w, h, seed, 0.25 + old).map(p => new THREE.Vector2(p[0], p[1])));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: bt, bevelOffset: -bt, bevelSegments: 2, curveSegments: 1, steps: 1 }); geo.translate(0, 0, -(d - 2 * bt) / 2);
  { const uv = geo.attributes.uv, ox = R() * 3, oy = R() * 3; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + ox, uv.getY(i) + oy); geo.setAttribute('uv1', uv); }
  const slab = new THREE.Mesh(geo, mat); slab.castShadow = slab.receiveShadow = true; g.add(slab);
  if (plinth) { const pl = box(w + 0.14, 0.09, d + 0.14, mat, [0, 0.045, 0], [0, 0, 0], 0.014); g.add(pl); }
  if (lines && (lines[0] || lines[1])) { const deep = 1 - 0.55 * old, lip = 1 - 0.75 * old;      // (an old cut has lost its sharp lip: it is a stain more than a letter)
    const t = canvasTex(512, Math.round(512 * h / w), (c, W, H) => { c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 12; const gy = H * 0.26;
      if (kind !== 'cross') cut(c, () => { c.beginPath(); c.roundRect(W * 0.3, gy - 46, W * 0.4, 92, 34); c.stroke(); c.fillRect(W * 0.36, gy - 5, W * 0.1, 10); c.fillRect(W * 0.54, gy - 5, W * 0.1, 10); }, deep, lip);
      cut(c, () => { c.font = `700 ${paint ? 176 : 150}px "Rooms Cond", "Barlow Condensed", sans-serif`; c.fillText(lines[0], W / 2, H * (paint ? 0.56 : 0.58)); }, deep, lip); cut(c, () => { c.font = `700 ${paint ? 100 : 64}px "Rooms Cond", "Barlow Condensed", sans-serif`; c.fillText(lines[1] || '', W / 2, H * 0.58 + (paint ? 104 : 86)); }, deep, lip);
      if (paint) { c.fillStyle = 'rgba(6,7,8,0.96)'; c.font = '700 176px "Rooms Cond", "Barlow Condensed", sans-serif'; c.fillText(lines[0], W / 2, H * 0.56); c.font = '700 100px "Rooms Cond", "Barlow Condensed", sans-serif'; c.fillText(lines[1] || '', W / 2, H * 0.58 + 104); }
      if (old > 0) { c.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 260 * old; k++) { const x = R() * W, y = R() * H, r = 5 + 34 * R() * R(), q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,0,0,${0.5 + 0.5 * R()})`); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); } c.globalCompositeOperation = 'source-over'; } });
    const fm = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), f = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.98, h * 0.98), fm); f.position.set(0, h * 0.5, d / 2 + 0.0012); f.receiveShadow = true; g.add(f); }
  return g;
}
/** A bare tree against the sky, drawn once: a trunk that forks and forks. */
function treeTex(seed) { return canvasTex(1024, 1024, (c, W, H) => { c.clearRect(0, 0, W, H); const R = rng(seed); c.strokeStyle = '#fff'; c.lineCap = 'round';
  const grow = (x, y, a, l, wd, n) => { const x2 = x + l * Math.sin(a), y2 = y - l * Math.cos(a); c.lineWidth = wd; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 0.5 * l * Math.sin(a) + (R() - 0.5) * l * 0.2, y - 0.5 * l * Math.cos(a), x2, y2); c.stroke(); if (n <= 0 || wd < 0.7) return;
    const k = n > 6 ? 2 : 2 + (R() < 0.4 ? 1 : 0); for (let i = 0; i < k; i++) grow(x2, y2, a + (i - (k - 1) / 2) * (0.5 + 0.35 * R()) + (R() - 0.5) * 0.35, l * (0.66 + 0.2 * R()), wd * (0.62 + 0.1 * R()), n - 1); };
  grow(W / 2, H, (R() - 0.5) * 0.12, H * 0.22, 15, 10); }); }

/** v11 owner26 screens11: a FLOOR THAT HAS BEEN WALKED ON AND WASHED, laid a hair over a room's own: tiles (tile > 0: two tones, a dark joint) or one sheet, scuffed and
 *  stained, and smooth enough to hold the window in it (the rooms' own floors took the light like card). */
function washedFloor(w, d, { tile = 0, a = '#b9b3a6', b = '#8f897c', rough = 0.32, seed = 3 } = {}) { const R = rng(seed), px = 1024;
  const t = canvasTex(px, px, (c, W) => { c.fillStyle = a; c.fillRect(0, 0, W, W); if (tile > 0) { const n = Math.round(w / tile), q = W / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if ((i + j) % 2) { c.fillStyle = b; c.fillRect(i * q, j * q, q, q); } c.fillStyle = `rgba(0,0,0,${0.05 * R()})`; c.fillRect(i * q, j * q, q, q); } c.strokeStyle = 'rgba(20,20,18,0.55)'; c.lineWidth = 2; for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * q, 0); c.lineTo(i * q, W); c.moveTo(0, i * q); c.lineTo(W, i * q); c.stroke(); } }
    for (let k = 0; k < 420; k++) { const x = R() * W, y = R() * W, r = 6 + 70 * R() * R(), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${R() < 0.75 ? '30,28,24' : '235,232,222'},${0.03 + 0.09 * R()})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    c.strokeStyle = 'rgba(25,24,22,0.1)'; for (let k = 0; k < 22; k++) { const x = R() * W, y = R() * W, l = 14 + 40 * R(), an = R() * 6.283; c.lineWidth = 1 + 2 * R(); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 0.5 * l * Math.cos(an) + 10 * (R() - 0.5), y + 0.5 * l * Math.sin(an) + 10 * (R() - 0.5), x + l * Math.cos(an), y + l * Math.sin(an)); c.stroke(); } });
  const rt = canvasTex(256, 256, (c, W) => { const im = c.createImageData(W, W), dd = im.data; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, v = 255 * clamp(rough + 0.5 * (fbm(x / 22, y / 22) - 0.5) + 0.25 * (fbm(x / 5, y / 5) - 0.5)); dd[i] = dd[i + 1] = dd[i + 2] = v; dd[i + 3] = 255; } c.putImageData(im, 0, 0); }, { srgb: false }); rt.wrapS = rt.wrapT = THREE.RepeatWrapping; rt.repeat.set(2, 2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 1, roughnessMap: rt, metalness: 0 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.003; m.receiveShadow = true; return m; }
/** A pillow: plump in the middle, thin at its seams, a hollow where a head lies (hx: along its width, -1..1). */
function pillow(w, h, d, mat, hx = 0) { const g = new THREE.BoxGeometry(w, h, d, 28, 6, 36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2), z = p.getZ(i) / (d / 2), e = Math.max(Math.abs(x), Math.abs(z)), plump = Math.pow(clamp(1 - e * e * e * e), 0.45), pinch = 1 - 0.07 * Math.pow(Math.abs(x * z), 3);
    const dent = y > 0 ? 0.3 * Math.exp(-(((x - hx) / 0.45) ** 2 + (z / 0.4) ** 2)) : 0, wr = 0.03 * Math.sin(x * 9 + 3 * z) * (1 - plump) + 0.02 * Math.sin(z * 13 - x * 4) * e * e;
    p.setXYZ(i, p.getX(i) * pinch, (h / 2) * y * (0.08 + 0.92 * plump) * (1 - dent) + (h / 2) * wr, p.getZ(i) * pinch); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }

const SETS = {};

// ---- GRAVES, at dusk -------------------------------------------------------------------------------------------------------------------------------------
SETS.graves = async (G, L, C) => {
  const env = skyEnv(), R = rng(4117);
  const [turf, mud, gravel, mossy, GM, DN, RK] = await Promise.all([pbr('brown_mud_leaves_01', { scale: 1.3, tint: 0x666c5c, normal: 1.6 }), pbr('mud_forest', { scale: 0.8, tint: 0xb0a59a, rough: 0.82, normal: 1.8 }), pbr('rocky_gravel', { scale: 0.9, tint: 0x8d8f92, rough: 0.6, normal: 1.6 }), pbr('mossy_rock', { scale: 1.15, tint: 0x9a9d94, normal: 1.7 }),
    scan('grass_medium_01').catch(e => (console.warn('[casegrief] grass', e.message), {})), scan('dandelion_01', '2k').catch(() => ({})), scan('rock_07').catch(() => ({}))]);
  gravel.envMap = env; gravel.envMapIntensity = 0.5; const mossDark = mossy.clone(); mossDark.color = new THREE.Color(0x6f736c);
  // the new stone: honed grey granite, speckled, a little of the sky in it
  const gran = canvasTex(512, 512, (c, W) => { const im = c.createImageData(W, W), d = im.data; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, h1 = hash(x, y), v = 160 + 60 * (fbm(x / 50, y / 50) - 0.5) + (h1 < 0.22 ? -110 * hash(y + 3, x) : h1 > 0.86 ? 60 : 0); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } c.putImageData(im, 0, 0); }); gran.wrapS = gran.wrapT = THREE.RepeatWrapping; gran.repeat.set(1 / 0.32, 1 / 0.32);
  const granite = new THREE.MeshStandardMaterial({ map: gran, color: 0xc9cbce /* v11 owner26 screens12: (was 0x8b8d90) */, roughness: 0.5, envMap: env, envMapIntensity: 0.25 });
  // ---- the ground: it rolls a little away from the two graves; a gravel path crosses in front of them and holds water
  const pathZ = x => 1.72 + 0.16 * Math.sin(x * 0.45 + 1), pathK = (x, z) => 1 - clamp((Math.abs(z - pathZ(x)) - 0.4 - 0.2 * (fbm(x * 1.3, z * 1.3) - 0.5)) / 0.2), calm = (x, z) => clamp((Math.hypot(x - 0.5, z - 0.5) - 1.5) / 2.2);
  const band = (x, z) => clamp((Math.abs(z - pathZ(x)) - 0.7) / 1.2) /* (the path lies level: its water is a level sheet) */, hgt = (x, z) => 0.26 * calm(x, z) * band(x, z) * (fbm(x * 0.22 + 3.1, z * 0.22 + 7.7) - 0.5) + 0.02 * (fbm(x * 2.3, z * 2.3) - 0.5) * (0.25 + calm(x, z)) * band(x, z) - 0.075 * pathK(x, z);
  { const g = new THREE.PlaneGeometry(2, 2, 280, 280); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv, f = u => 5 * u + 32 * u * u * u; for (let i = 0; i < p.count; i++) { const x = f(p.getX(i)) + 0.3, z = f(p.getZ(i)) + 0.8; p.setXYZ(i, x, hgt(x, z), z); uv.setXY(i, x, z); } g.computeVertexNormals(); g.setAttribute('uv1', g.attributes.uv); const m = new THREE.Mesh(g, turf); m.receiveShadow = true; m.castShadow = true; G.add(m); }
  { const g = new THREE.PlaneGeometry(2, 1.9, 900, 56); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv, fx = u => 7 * u + 15 * u * u * u /* (fine where the lenses look: its water's edge must be a shore, not a polygon) */; for (let i = 0; i < p.count; i++) { const x = fx(p.getX(i)) + 0.3, z = p.getZ(i) + pathZ(x); p.setXYZ(i, x, -0.05 + 0.06 * (fbm(x * 2.2 + 9, z * 2.2) - 0.5) + 0.006 * (fbm(x * 14, z * 14) - 0.5), z); uv.setXY(i, x, z); } g.computeVertexNormals(); g.setAttribute('uv1', g.attributes.uv); const m = new THREE.Mesh(g, gravel); m.receiveShadow = true; G.add(m);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(44, 2.6), new THREE.MeshStandardMaterial({ color: 0x4a5059, roughness: 0.06, metalness: 1, envMap: env, envMapIntensity: C.K.gvWater ?? 0.55 })); w.rotation.x = -Math.PI / 2; w.position.set(0, -0.058, 1.72); w.receiveShadow = true; G.add(w); }
  // ---- the two: the larger on the left, an OLD one, somebody else's, of long ago (screens6: a stranger read ANNA / MOTHER as "the mother died too"); the small NEW one beside it is the only death here
  const big = stone(0.62, 1.05, 0.16, ['HOLM', '1931 – 2019'], mossDark, { kind: 'arch', seed: 5, old: 0.8 }), small = stone(0.42, 0.64, 0.13, ['TIM', 'AGED 6'], granite, { kind: 'arch', seed: 8, old: 0, paint: true /* v11 owner26 screens12: (TIM / AGED 6 was at the edge of reading on the tube: the cut is filled with black enamel, as a new stone's is, the second line half as large again, the stone paler) */ });
  put(big, [-0.6, -0.03, -0.05], 0.05); big.rotation.z = 0.035; big.rotation.x = -0.03; put(small, [0.45, 0, 0.02], -0.03); G.add(big, small);
  const foot = [[-0.6, -0.05, 0.5, 0.25], [0.45, 0.02, 0.36, 0.2]];      // (where a stone stands: no grass grows through it)
  // the fresh heap over the small grave: wet earth, clods, a few of them rolled off it
  { const g = new THREE.SphereGeometry(1, 72, 30, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 0.27, y0 = p.getY(i), z = p.getZ(i) * 0.54, y = 0.115 * Math.pow(y0, 0.8) + 0.03 * y0 * (fbm(x * 16 + 2, z * 16) - 0.5) * 2 - 0.004; p.setXYZ(i, x * (1 + 0.12 * (fbm(z * 5, x * 5 + 3) - 0.5)), y, z); uv.setXY(i, x, z); } g.computeVertexNormals(); g.setAttribute('uv1', g.attributes.uv);
    const m = new THREE.Mesh(g, mud); m.position.set(0.45, 0, 0.68); m.castShadow = m.receiveShadow = true; G.add(m);
    const ico = new THREE.IcosahedronGeometry(1, 1), mats = []; for (let k = 0; k < 110; k++) { const a = R() * 6.283, rr = Math.sqrt(R()) * 1.12, x = 0.45 + 0.27 * rr * Math.cos(a), z = 0.68 + 0.54 * rr * Math.sin(a), s = 0.007 + 0.02 * R() * R(), y = rr < 1 ? 0.115 * Math.pow(Math.sqrt(1 - rr * rr), 0.8) : 0; mats.push(M4(x, y + s * 0.4, z, R() * 6, s, s * (0.6 + 0.4 * R()), 0.6, R() * 6)); }
    scatter(G, { geometry: ico, material: mud }, mats); }
  // the soft toy, sat against the small stone; cut flowers in their paper, laid on the heap
  { const b = bear(0.25, 0xdcb488 /* v11 owner26 screens11: (a pale one: in the grey picture the brown one was lost against the earth) */); put(b, [0.72, 0.0, 0.27], -0.2); b.rotation.x = -0.1; G.add(b); fill(G, L, [0.55, 0.3, 1.0], 0.012, 0xdfe6ff, 1.6); }
  { const stem = plain(0x2f3d2a, 0.8), petal = plain(0xf0ece0, 0.75), eye = plain(0x8a7a3a, 0.8), paper = plain(0x7d6f5a, 0.9, 0, { side: THREE.DoubleSide }), F = new THREE.Group();
    for (let i = 0; i < 7; i++) { const a = -0.42 + 0.14 * i + 0.05 * (R() - 0.5), l = 0.25 + 0.05 * R(), hx = l * Math.sin(a), hz = -l * Math.cos(a), hy = 0.02 + 0.018 * (i % 3); F.add(tube([[0, 0.012, 0.05], [hx * 0.5, 0.02, hz * 0.5], [hx, hy, hz]], 0.0028, stem, 10, 5));
      const hd = new THREE.Group(); hd.add(ball(0.009, eye, [0, 0, 0], [1, 0.6, 1], 10)); for (let k = 0; k < 11; k++) { const q = k / 11 * 6.283; hd.add(ball(0.011, petal, [0.017 * Math.cos(q), -0.001, 0.017 * Math.sin(q)], [1, 0.16, 0.42], 8).rotateY(-q)); } hd.position.set(hx, hy + 0.004, hz); hd.rotation.set(-0.9 + 0.5 * R(), 0, a * 0.8); F.add(hd); }
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.012, 0.2, 14, 1, true, 0, 4.6), paper); cone.rotation.x = -Math.PI / 2 + 0.12; cone.position.set(0, 0.028, -0.07); cone.castShadow = cone.receiveShadow = true; F.add(cone);
    F.position.set(0.3, 0.085, 0.62); F.rotation.set(0.1, 0.5, -0.18); G.add(F); }
  // ---- the others, row behind row: older, mossed, of five shapes, leaning as the ground has moved under them
  { const KINDS = ['arch', 'gothic', 'shoulder', 'flat', 'cross', 'arch', 'shoulder'];
    for (let r = 0; r < 4; r++) for (let i = -7; i <= 7; i++) { const q = hash(i + 40, r + 3), kind = KINDS[Math.floor(hash(i + 9, r + 77) * KINDS.length)], w = (kind === 'cross' ? 0.56 : 0.46) + 0.2 * q, h = (kind === 'cross' ? 1.05 : 0.72) + 0.42 * hash(i + 1, r + 5);
      const x = i * 1.3 + (r % 2) * 0.62 + 0.35 + 0.3 * (hash(i, r + 21) - 0.5), z = -2.2 - r * 1.9 + 0.3 * (hash(i + 13, r) - 0.5); if (Math.abs(x + 0.6) < 0.8 && r === 0 && z > -2.0) continue;
      const s = stone(w, h, 0.15, null, hash(i, r + 61) < 0.45 ? mossDark : mossy, { kind, seed: 100 + r * 31 + i, old: 0.6 + 0.4 * q, plinth: hash(i + 5, r + 2) < 0.6 }); put(s, [x, hgt(x, z) - 0.02 - 0.07 * hash(i + 3, r + 9), z], 0.16 * (hash(i + 7, r) - 0.5)); s.rotation.z = 0.14 * (hash(i, r + 33) - 0.5); s.rotation.x = 0.12 * (hash(i + 17, r + 2) - 0.5); G.add(s); foot.push([x, z, w / 2 + 0.1, 0.16]); } }
  // ---- grass: scanned tufts, thick near the graves and thinner away from them, longer where no blade reaches (at the feet of the stones); dandelions; a few stones by the path
  { const near = ['mid_a', 'mid_b', 'mid_c', 'large_a', 'large_b', 'large_c', 'small_a', 'small_b'], far = ['mid_b', 'mid_c', 'small_a', 'tall_a', 'tall_c'], tall = ['tall_a', 'tall_b', 'tall_c', 'mid_a'], lists = {}, add = (n, m) => (lists[n] || (lists[n] = [])).push(m);
    const free = (x, z, pad = 0) => pathK(x, z) < 0.3 && !foot.some(f => Math.abs(x - f[0]) < f[2] + pad && Math.abs(z - f[1]) < f[3] + pad) && ((x - 0.45) / 0.33) ** 2 + ((z - 0.68) / 0.62) ** 2 > 1 && Math.hypot(x - 1.02, z - 0.36) > 0.36 && Math.hypot(x - 0.72, z - 0.26) > 0.14;
    for (let k = 0; k < 4600; k++) { const a = R() * 6.283, r = 0.25 + 4.4 * Math.sqrt(R()), x = 0.4 + r * Math.cos(a), z = 0.5 + r * Math.sin(a); if (!free(x, z) || z > 3.9) continue; const s = 0.8 + 0.55 * R(); add(near[Math.floor(R() * near.length)], M4(x, hgt(x, z) - 0.006, z, R() * 6.283, s, s * (0.5 + 0.45 * R()), 0.12 * R(), R() * 6)); }
    for (let k = 0; k < 5200; k++) { const a = R() * 6.283, r = 4.2 + 9 * R(), x = 0.4 + r * Math.cos(a), z = -0.5 + r * Math.sin(a); if (!free(x, z) || z > 3.9) continue; const s = 1.3 + 0.9 * R(); add(far[Math.floor(R() * far.length)], M4(x, hgt(x, z) - 0.008, z, R() * 6.283, s, s * (0.5 + 0.5 * R()), 0.1 * R(), R() * 6)); }
    for (const f of foot) for (let k = 0; k < 9; k++) { const sd = R() < 0.5 ? -1 : 1, x = f[0] + (R() < 0.6 ? sd * (f[2] + 0.02 + 0.05 * R()) : (R() - 0.5) * 2 * f[2]), z = f[1] + (R() < 0.5 ? -1 : 1) * (f[3] * 0.6 + 0.05 * R()); if (!free(x, z, -0.2) || (f === foot[1] && z > f[1])) continue; const s = 0.7 + 0.5 * R(); add(tall[Math.floor(R() * tall.length)], M4(x, hgt(x, z) - 0.004, z, R() * 6.283, s, s * (0.7 + 0.5 * R()), 0.15 * R(), R() * 6)); }
    for (const n in lists) scatter(G, GM[n], lists[n], 0x777777 /* v11 owner26 screens12: (the grass's own colour, lit by the low sun, was a field of sparks on the tube and on the form's small photograph: three quarters down, the stones and the parent stand off it) */);
    const dl = {}; for (const [x, z, n] of [[-1.05, 0.5, 'c'], [-0.2, 1.25, 'd'], [-1.5, 1.4, 'c'], [1.7, 1.2, 'd'], [-0.28, 0.2, 'e'], [2.3, -0.4, 'c'], [-2.2, 0.2, 'a']]) (dl[n] || (dl[n] = [])).push(M4(x, hgt(x, z), z, R() * 6.283, 1 + 0.3 * R())); for (const n in dl) scatter(G, DN[n], dl[n]);
    if (RK.rock_07) { const ms = []; for (let k = 0; k < 16; k++) { const x = -5 + 10 * R(), z = pathZ(x) + (R() < 0.5 ? -1 : 1) * (0.42 + 0.14 * R()); ms.push(M4(x, hgt(x, z) - 0.02, z, R() * 6.283, 0.35 + 0.9 * R() * R())); } scatter(G, RK.rock_07, ms); } }
  // ---- behind: the yard's wall, bare trees, the last of the sky
  G.add(box(80, 1.2, 0.5, mossDark, [0, 0.45, -10.6]));
  { const dark = t => new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, color: 0x030405, side: THREE.DoubleSide }), T = [treeTex(3), treeTex(8), treeTex(12)]; let k = 0; for (const [x, z, s] of [[-21, -15.5, 8], [-15, -13.4, 6.5], [-9.5, -16, 9], [-4.5, -13.2, 6], [1, -15.5, 8.5], [5.5, -13.2, 6.5], [10.5, -16, 9], [16, -13.6, 7], [21, -15, 8.5], [27, -13.5, 6.5], [33, -16, 9]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), dark(T[k++ % 3])); m.position.set(x, s / 2 - 0.2, z); if (k % 2) m.scale.x = -1; G.add(m); } }
  { const sk = canvasTex(64, 512, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#05070c'); g.addColorStop(0.5, '#1a202b'); g.addColorStop(0.78, '#4d525c'); g.addColorStop(0.9, '#a89c88'); g.addColorStop(0.955, '#f2e2c6'); g.addColorStop(1, '#f2e2c6'); c.fillStyle = g; c.fillRect(0, 0, W, H); }), m = new THREE.Mesh(new THREE.PlaneGeometry(260, 60), glow(sk, C.K.gvSky ?? 0.075)); m.position.set(20, 29, -48); G.add(m); }
  // ---- light: the sun is down behind the wall on the right: what is left of it comes low across the stones and throws every shadow towards the lens; the sky, soft, from the front
  const sun = spot(G, L, [7.6, 2.0, -3.4], [0.2, 0.3, 0.4], C.K.gvSun ?? 300, { angle: 0.52, penumbra: 0.7, size: 0.06, color: 0xffc890, far: 34, mapSize: 4096 });
  spot(G, L, [-5.5, 3.4, 6.2], [0.3, 0.45, 0.2], C.K.gvSkyKey ?? 105, { angle: 0.55, penumbra: 0.85, size: 0.4, color: 0xc4d2ff, far: 24 });
  fill(G, L, [0.4, 1.2, 2.6], 0.05, 0xb8c8ff, 6); fill(G, L, [0.42, 0.42, 1.0], 0.03, 0xe6ecff, 1.8) /* v11 owner26 screens12: (a little on the small stone's face) */; amb(G, L, 0.035, 0x9fb4ff, 0x20221c);
  let fog = null; if (C.engine && C.K.gvFog !== 0) try { fog = new VolumetricFog(C.engine, { density: C.K.gvFog ?? 0.016, anisotropy: 0.5, heightFalloff: 0.45, baseHeight: 0, ambient: [0.0035, 0.004, 0.005], noiseScale: 0.45, noiseStrength: 0.5, wind: [0.02, 0, 0.012], steps: 24, maxDistance: 46, resolutionScale: 1 }); fog.addLight(sun, { scale: C.K.gvFogSun ?? 0.45 }); } catch (e) { console.warn('[casegrief] haze:', e.message); fog = null; }
  // the parent: on his knees at the small grave, his right hand on its stone, his head down
  const dad = await C.make(G, 1.06, 83, '0288'); dad.rig.root.position.set(1.0, 0, 0.46); dad.rig.root.rotation.y = -Math.PI / 2 + 0.55; G.updateMatrixWorld(true);
  const top = new THREE.Vector3(0.47, 0.655, 0.03);
  return { fog, pose() { const P = C.pose.standingPose({ hipsY: 0.5, lean: 26, hunch: 0.8, twist: 10, side: 2, look: C.inChar(dad, C.W(G, 0.42, 0.05, 0.5)), headRoll: 4,
        armR: { target: C.inChar(dad, C.W(G, top.x, top.y, top.z)), point: 'middleTip', pointPose: C.pose.HAND.rest, heading: -20, pitch: 30, roll: 8, pole: [-0.6, -1, -0.3], twist: 0.85, hang: 0 }, fingersR: C.pose.HAND.rest, fingersL: C.pose.HAND.relaxed });
      P.legL = { foot: [0.11, 0.05, -0.44], yaw: 0, pitch: -75, pole: [0.02, -1, 0.5] }; P.legR = { foot: [-0.11, 0.05, -0.44], yaw: 0, pitch: -75, pole: [-0.02, -1, 0.5] };
      dad.rig.apply(P); dad.rig.root.updateMatrixWorld(true); C.eyes(dad, { open: 0.62, look: [0.1, -0.75], lid: [0.3, -0.45], brightness: 0.95 }, { eyeDistress: 0.8, eyeBrim: 0.5 }); },
    units: [dad] };
};

/** A sheet over a lying unit, as src/film/family.js lays its blanket: the posed body is measured, the cloth's height over a grid is the body's top or the bed,
 *  and it is let fall between. x0..x1 along the body, zc its middle line, hw its half width, floorY what it lies on. */
async function drape(G, origin, rig, { x0, x1, zc, hw, floorY, color }) {
  const { partPoints } = await import('../film/bodymesh.js'); const vis = []; for (let o = G; o; o = o.parent) { vis.push([o, o.visible]); o.visible = true; } G.updateMatrixWorld(true); const pts = partPoints(rig, /./, 1); for (const [o, v] of vis) o.visible = v;
  const nx = 92, nz = 84, dx = (x1 - x0) / nx, dzz = 2 * hw / nz, th = 0.007, H = new Float32Array((nx + 1) * (nz + 1)).fill(floorY), B = new Float32Array(H.length).fill(floorY), id = (i, k) => k * (nx + 1) + i;
  for (let n = 0; n < pts.length; n += 3) { const x = pts[n] - origin[0], y = pts[n + 1] - origin[1], z = pts[n + 2] - origin[2], fi = (x - x0) / dx, fk = (z - (zc - hw)) / dzz;
    for (let k = Math.max(0, Math.floor(fk) - 1); k <= Math.min(nz, Math.ceil(fk) + 1); k++) for (let i = Math.max(0, Math.floor(fi) - 1); i <= Math.min(nx, Math.ceil(fi) + 1); i++) if (y + th > B[id(i, k)]) B[id(i, k)] = y + th; }
  H.set(B); const T2 = new Float32Array(H.length);
  for (let pass = 0; pass < 20; pass++) { for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) { const a = H[id(Math.max(0, i - 1), k)], b = H[id(Math.min(nx, i + 1), k)], c = H[id(i, Math.max(0, k - 1))], d = H[id(i, Math.min(nz, k + 1))]; T2[id(i, k)] = Math.max(B[id(i, k)], 0.25 * (a + b + c + d)); } H.set(T2); }
  for (let pass = 0; pass < 3; pass++) { for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) { const a = H[id(Math.max(0, i - 1), k)], b = H[id(Math.min(nx, i + 1), k)], c = H[id(i, Math.max(0, k - 1))], d = H[id(i, Math.min(nz, k + 1))]; T2[id(i, k)] = 0.5 * H[id(i, k)] + 0.125 * (a + b + c + d); } H.set(T2); }
  { let lift = 0; for (let n = 0; n < H.length; n++) lift = Math.max(lift, B[n] - H[n]); for (let n = 0; n < H.length; n++) H[n] = Math.max(floorY, H[n] + Math.min(lift, 0.012) * clamp((H[n] - floorY) / 0.02)); }
  const geo = new THREE.PlaneGeometry(x1 - x0, 2 * hw, nx, nz); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position;
  for (let n = 0; n < p.count; n++) { const x = p.getX(n) + (x0 + x1) / 2, z = p.getZ(n) + zc, i = Math.round((x - x0) / dx), k = Math.round((z - (zc - hw)) / dzz), h = H[id(Math.min(nx, Math.max(0, i)), Math.min(nz, Math.max(0, k)))];
    const lie = clamp((h - floorY) / 0.02), wr = 0.0075 * Math.sin(x * 31 + z * 17 + 2.4 * Math.sin(z * 8 + x * 3)) + 0.004 * Math.sin(z * 47 - x * 15) + 0.012 * (fbm(x * 11 + 2, z * 16) - 0.5) /* v11 owner26 screens11: (were 0.0035 and 0.0025: linen that has been lain under: folds that take the window's light) */, hem = 0.012 * Math.exp(-(((x - x0 - 0.02) / 0.018) ** 2));
    p.setXYZ(n, x, h + wr * (1 - 0.6 * lie) + hem, z); }
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, cloth(color, { scale: 0.005, bump: 1 })); m.material.side = THREE.DoubleSide; m.castShadow = true; m.receiveShadow = true; G.add(m); return m;
}
/** A small unit lying on its back along -x (its head to the left), its feet at (fx, fz), its back on a surface at height y0. */
function layDown(u, fx, y0, fz) { u.rig.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0))); u.rig.root.position.set(fx, y0 + 0.105 * u.scale, fz); }
const KNEEL = P => { P.legL = { foot: [0.1, 0.05, -0.44], yaw: 0, pitch: -75, pole: [0.02, -1, 0.5] }; P.legR = { foot: [-0.1, 0.05, -0.44], yaw: 0, pitch: -75, pole: [-0.02, -1, 0.5] }; return P; };

// ---- THE WARD: a sick little one in a bed ---------------------------------------------------------------------------------------------------------------
SETS.ward = async (G, L, C) => {
  await shell(G, { w: 4.2, d: 4.2, h: 2.5, floor: 'linoleum_brown', floorTint: 0xaeb4b0, wallTint: 0xb4bfc2, skirtColor: 0x8a9498, ceiling: 0xa8adb0 });
  const bed = madeBed({ w: 0.74, l: 1.5, h: 0.46, duvet: 0x8fa3b4, sheet: 0xe6e6e0, base: 0x7c8288, seed: 9 }); put(bed, [-0.08, 0, 1.48], Math.PI / 2); G.add(bed); const bedTop = bed.userData.top ?? 0.5;
  { const d = bed.children.find(o => o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry'); if (d) d.visible = false; const pl = bed.children[bed.children.length - 1]; if (pl && pl.isMesh) pl.visible = false;      // (and its pillow: the small head would lie inside it. A low one under the head instead)
    { const pl2 = pillow(0.4, 0.11, 0.56, cloth(0xe9e9e3, { scale: 0.004, bump: 0.5 }), 0.25); pl2.position.set(0.47 - 1.66 * 0.6 - 0.04, bedTop + 0.05, 1.36); pl2.rotation.y = 0.06; G.add(pl2); } /* v11 owner26 screens11: (was a flat box: a pillow, plump, with the head's hollow in it) */ }      // (its duvet: this bed has the sheet that is laid over the small one below)
  // a rail at the bed's head and foot: a hospital's bed
  { const st = plain(0xc9ced2, 0.35, 0.7); for (const x of [-0.86, 0.7]) { G.add(tube([[x, 0.05, 1.14], [x, bedTop + 0.36, 1.14], [x, bedTop + 0.4, 1.2], [x, bedTop + 0.4, 1.76], [x, bedTop + 0.36, 1.82], [x, 0.05, 1.82]], 0.014, st, 60, 10)); for (let k = 1; k < 4; k++) G.add(cyl(0.007, 0.007, 0.36, st, [x, bedTop + 0.2, 1.2 + 0.14 * k])); } }
  // the drip: a stand behind the bed's head, a bag, its line down to the small arm
  const st = plain(0xb9bec4, 0.3, 0.8), dx = -1.12, dz = 0.92; G.add(cyl(0.011, 0.011, 1.75, st, [dx, 0.875, dz]), cyl(0.16, 0.18, 0.03, st, [dx, 0.015, dz]), tube([[dx, 1.75, dz], [dx + 0.07, 1.78, dz], [dx + 0.1, 1.72, dz]], 0.006, st, 16, 8));
  G.add(box(0.1, 0.17, 0.03, new THREE.MeshPhysicalMaterial({ color: 0xe9eef2, roughness: 0.25, transparent: true, opacity: 0.8 }), [dx + 0.1, 1.61, dz], [0, 0, 0], 0.012));
  // the monitor on its trolley, right of the bed: one slow trace
  { const tr = canvasTex(512, 384, (c, W, H) => { c.fillStyle = '#04070a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#7fe3a0'; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); c.moveTo(20, H * 0.5);
      for (const x0 of [90, 300]) { c.lineTo(x0, H * 0.5); c.lineTo(x0 + 16, H * 0.42); c.lineTo(x0 + 30, H * 0.5); c.lineTo(x0 + 44, H * 0.74); c.lineTo(x0 + 58, H * 0.14); c.lineTo(x0 + 74, H * 0.58); c.lineTo(x0 + 92, H * 0.5); } c.lineTo(W - 20, H * 0.5); c.stroke();
      c.fillStyle = '#7fe3a0'; c.font = '700 60px "Rooms Cond", sans-serif'; c.fillText('41', 30, H - 30); });
    const body = plain(0xd4d6d2, 0.5); G.add(box(0.36, 0.3, 0.26, body, [1.12, 1.1, 0.95], [0, -0.45, 0], 0.02), cyl(0.014, 0.014, 0.95, st, [1.12, 0.475, 0.95]), cyl(0.17, 0.19, 0.03, st, [1.12, 0.015, 0.95]));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.225), glow(tr, 1.4)); scr.position.set(1.12 - 0.132 * Math.sin(0.45), 1.1, 0.95 + 0.132 * Math.cos(0.45)); scr.rotation.y = -0.45; G.add(scr); }
  { const d = drawing(3, 0.24); put(d, [0.55, 1.5, 0.012]); G.add(d); }
  G.add(put(rug(1.7, 1.0, 0x6b747c, 0x4b5258), [-0.05, 0.004, 2.4]));
  // v11 owner26 screens12: THE WARD IS A WARD (it was a bed in a plain box): a painted dado and its rail round the room, the service strip over the bed's head with its sockets,
  // v11 owner26 screens12: a window in the back wall at the far left (the day outside), a curtain on its track at the right, a locker by the bed with a cup and a card on it.
  { const dado = plain(0x8c999c, 0.6), strip = plain(0xd4d7d6, 0.45); for (const [w, pos, ry] of [[4.2, [0, 0.5, 0.004], 0], [4.2, [-2.096, 0.5, 2.1], Math.PI / 2], [4.2, [2.096, 0.5, 2.1], -Math.PI / 2]]) { const m = plane(w, 1.0, dado, { pos, rot: [0, ry, 0] }); m.castShadow = false; G.add(m); const r = box(w, 0.045, 0.022, strip, [pos[0] + (ry ? Math.sign(-pos[0]) * 0.008 : 0), 1.02, pos[2] + (ry ? 0 : 0.008)], [0, ry, 0], 0.006); G.add(r); }
    G.add(box(1.7, 0.17, 0.05, strip, [-0.2, 1.42, 0.03], [0, 0, 0], 0.012)); for (const x of [-0.85, -0.6, 0.2, 0.45]) { const sw = switchPlate(); put(sw, [x, 1.42, 0.056]); G.add(sw); }
    const win = windowUnit(0.85, 1.05, { sky: daySky(0.55), lit: 3.2, nx: 2, ny: 2 }); put(win, [-1.62, 1.62, 0.006]); G.add(win);
    const cu = curtain(1.5, 2.0, 2.25, { folds: 6, color: 0xb9c6ca, seed: 4 }); put(cu, [2.0, 0, 1.25], -Math.PI / 2); G.add(cu); G.add(tube([[2.02, 2.27, 0.1], [2.02, 2.27, 2.6]], 0.008, strip, 8, 6));
    G.add(box(0.42, 0.72, 0.4, plain(0xcfd2cf, 0.5), [-1.5, 0.36, 0.42], [0, 0, 0], 0.012), box(0.44, 0.02, 0.42, plain(0x9aa0a2, 0.4), [-1.5, 0.73, 0.42], [0, 0, 0], 0.006)); { const sp = sippy(); put(sp, [-1.42, 0.74, 0.5], 0.6); G.add(sp); const cd = drawing(2, 0.13); put(cd, [-1.6, 0.81, 0.36], 0.35); cd.rotation.x = -0.18; G.add(cd); } }
  // v11 owner26 screens11: the ward's floor is washed lino that holds the window; a blanket, folded, over the bed's foot; a curtain on its rail at the bed's head
  { const f = washedFloor(4.2, 4.2, { a: '#aeb4b0', b: '#aeb4b0', rough: 0.3, seed: 5 }); f.position.z = 2.1; G.add(f);
    const bl = cloth(0x7f8c98, { scale: 0.014, bump: 2.2 }); for (let k = 0; k < 3; k++) { const m = pillow(0.25 - 0.015 * k, 0.03, 0.74 - 0.02 * k, bl, 9); m.position.set(0.6 - 0.008 * k, bedTop + 0.03 + 0.026 * k, 1.48 + 0.01 * k); m.rotation.y = 0.03 * (k - 1); G.add(m); } }
  // the light: a day window behind the lens and to its left
  spot(G, L, [-3.0, 2.3, 4.4], [-0.1, 0.65, 1.3], 80, { angle: 0.55, penumbra: 0.4, map: gobo(2, 3, { soft: 6 }), size: 0.08, color: 0xdfe8ff, far: 11 });
  fill(G, L, [0.4, 1.7, 3.0], 0.12, 0xe8eeff, 6); fill(G, L, [1.4, 0.5, 2.4], 0.04, 0xffd8b0, 4); amb(G, L, 0.035, 0xdde6ff, 0x30302c);
  let fog = null; if (C.engine && C.K.wdFog !== 0) try { fog = new VolumetricFog(C.engine, { density: C.K.wdFog ?? 0.035, anisotropy: 0.55, heightFalloff: 0, baseHeight: 0, ambient: [0.002, 0.0022, 0.0026], noiseScale: 0.9, noiseStrength: 0.3, wind: [0.01, 0.004, 0.012], steps: 16, maxDistance: 9, resolutionScale: 1 }); fog.addLight(G.children.filter(o => o.isSpotLight).pop(), { scale: C.K.wdFogSun ?? 0.8 }); } catch (e) { fog = null; }      // v11 owner26 screens11: (the window's light has air to stand in)
  // the small one, lying; its mother on her knees behind the bed
  const child = await C.make(G, 0.6, 71, '0091'), mum = await C.make(G, 0.95, 73, '0413'); layDown(child, 0.47, bedTop - 0.02, 1.36); mum.rig.root.position.set(-0.22, 0, 0.98); G.updateMatrixWorld(true);
  const poseAll = () => {
    child.rig.apply(C.pose.standingPose({ lean: 0, hunch: 0.05, look: [-1.4, 1.6, 3], headRoll: 4, footSpread: 0.07, toeOut: 14, armL: { hang: 1, swing: 3, out: 12, bend: 14 }, armR: { hang: 1, swing: 2, out: 14, bend: 10 }, fingersL: C.pose.HAND.rest, fingersR: C.pose.HAND.rest })); child.rig.root.updateMatrixWorld(true);
    C.eyes(child, { open: 0.34, brightness: 0.6, flicker: 0.2, lid: [0.4, 0], look: [0.3, 0.1] });
    const hl = child.rig.worldPos('LeftHand', new THREE.Vector3()), hr = child.rig.worldPos('RightHand', new THREE.Vector3()), far = hl.z < hr.z ? hl : hr, face = child.rig.worldPos('Head', new THREE.Vector3());
    const P = KNEEL(C.pose.standingPose({ hipsY: 0.5, lean: 24, hunch: 0.66, twist: -3, side: -2, look: C.inChar(mum, face.clone().add(new THREE.Vector3(0, 0.02, 0.3))), headRoll: -6,
      armL: { target: C.inChar(mum, far.clone().add(new THREE.Vector3(0.03, 0.035, 0.0))), point: 'middleTip', pointPose: C.pose.HAND.rest, heading: 14, pitch: 30, roll: 6, pole: [0.5, -1, -0.3], twist: 0.85, hang: 0 },
      armR: { target: C.inChar(mum, far.clone().add(new THREE.Vector3(-0.03, 0.03, 0.02))), point: 'middleTip', pointPose: C.pose.HAND.rest, heading: -14, pitch: 30, roll: 6, pole: [-0.5, -1, -0.3], twist: 0.85, hang: 0 }, fingersL: C.pose.HAND.rest, fingersR: C.pose.HAND.rest }));
    mum.rig.apply(P); mum.rig.root.updateMatrixWorld(true); C.eyes(mum, { open: 0.84, look: [-0.2, -0.6], lid: [0.22, -0.5], brightness: 1.05 }, { eyeDistress: 0.85, eyeBrim: 0.6 }); };
  poseAll();
  // the sheet over it, from its feet to its chest; a folded cloth on its brow; the drip's line to its near arm; the soft toy beside it
  await drape(G, C.setOrigin(G), child.rig, { x0: 0.47 - 0.7, x1: 0.47 + 0.13, zc: 1.36, hw: 0.33, floorY: bedTop + 0.014, color: 0xdfe3e6 });
  { const o = C.setOrigin(G), loc = v => [v.x - o[0], v.y - o[1], v.z - o[2]], hd = loc(child.rig.worldPos('Head', new THREE.Vector3())), hl = child.rig.worldPos('LeftForeArm', new THREE.Vector3()), hr = child.rig.worldPos('RightForeArm', new THREE.Vector3()), near = loc(hl.z > hr.z ? hl : hr);
    G.add(box(0.05, 0.014, 0.1, cloth(0xf0f0ea, { scale: 0.003, bump: 0.6 }), [hd[0] - 0.105, hd[1] + 0.07, hd[2]], [0, 0, 0.1], 0.006));
    G.add(tube([[dx + 0.1, 1.52, dz], [dx + 0.16, 1.1, dz + 0.2], [near[0] - 0.12, bedTop + 0.2, near[2] + 0.1], [near[0], near[1] + 0.03, near[2]]], 0.0035, new THREE.MeshPhysicalMaterial({ color: 0xe6edf0, roughness: 0.3, transparent: true, opacity: 0.85 }), 60, 6));
    const b = bear(0.2); put(b, [0.12, bedTop + 0.02, 1.66], -0.4); b.rotation.x = -1.2; G.add(b); }
  return { fog, pose: poseAll, units: [child, mum] };
};

// ---- THE FLOOR: a small one dead on a kitchen floor, its family over it -----------------------------------------------------------------------------------
SETS.floor = async (G, L, C) => {
  await shell(G, { w: 4.4, d: 4.4, h: 2.5, floor: 'linoleum_brown', floorTint: 0xb9b2a4, wallTint: 0xa9ada2, skirtColor: 0x7a7e76, ceiling: 0x9a9c96 });
  { const f = fridge(); put(f, [-1.55, 0, 0.36]); G.add(f); const d = drawing(5, 0.2); put(d, [-1.5, 1.2, 0.68]); G.add(d); }
  // v11 owner26 screens12: THE KITCHEN IS A KITCHEN (it was a fridge and a box): fitted units with their doors and handles and a wall cupboard, tiles behind them, a window with the
  // v11 owner26 screens12: evening in it, a calendar, a switch; a table by the right wall with a small one's cup on it.
  { const u = await units(1.5, { doors: 0xdcd8ca, topTint: 0x7d7268, topRough: 0.5, upperLen: 0.9, upperX: 0.3 }); put(u, [1.2, 0, 0]); G.add(u);
    const tl = plane(1.5, 0.55, tiles(0.1, { color: '#e6e3d8', grout: '#8f8c82' }), { pos: [1.2, 1.175, 0.004] }); tl.castShadow = false; G.add(tl);
    const win = windowUnit(0.85, 0.8, { sky: daySky(0.2), lit: 0.35, nx: 2, ny: 2 }); put(win, [-0.42, 1.72, 0.006]); G.add(win);
    const cal = calendar(7); put(cal, [0.2, 1.5, 0.006]); G.add(cal); const sw = switchPlate(); put(sw, [2.196, 1.25, 1.6], -Math.PI / 2); G.add(sw);
    const wood = await pbr('wood_table_worn', { tint: 0xb8a68a, scale: 0.9 }), tb = table(0.8, 0.6, wood); put(tb, [1.75, 0, 2.75], Math.PI / 2); G.add(tb); { const sp = sippy(); put(sp, [1.7, 0.74, 2.6], 1.2); G.add(sp); const mg = mug(0xe4e0d4, 0x2a1a10); put(mg, [1.85, 0.74, 2.95], 2.0); G.add(mg); } /* (first look: the table stood at the near left, in the door's light, with a chair: their shadows lay across the small one and half the floor was black. It stands by the right wall, out of the light; no chair) */ }
  { const f = washedFloor(4.4, 4.4, { tile: 0.275, a: '#bdb6a6', b: '#6f6a60', rough: 0.3, seed: 11 }); f.position.z = 2.2; G.add(f); }      // v11 owner26 screens11: (a kitchen's floor: two tones of tile, washed, scuffed: it holds the door's light)
  // the bottle by its hand, on its side, open; the spoon
  { const b = bottle({ open: true }); b.rotation.z = Math.PI / 2; b.position.set(-0.02, 0.028, 1.86); b.rotation.y = 0.5; G.add(b); const s = spoon(); put(s, [0.2, 0.002, 1.95], 1.1); G.add(s);
  }
  // the light: through the open door behind the lens, a wedge across the floor and the three
  spot(G, L, [-2.6, 2.0, 4.6], [0.0, 0.15, 1.4], 90, { angle: 0.5, penumbra: 0.35, map: doorGobo(0.5, 7), size: 0.06, color: 0xffe2c0, far: 11 });
  fill(G, L, [0.3, 1.6, 3.0], 0.09, 0xb8c8ff, 6); fill(G, L, [1.6, 0.4, 2.6], 0.04, 0xffc490, 4); amb(G, L, 0.022, 0x9fb4ff, 0x1c1c1a);
  let fog = null; if (C.engine && C.K.flFog !== 0) try { fog = new VolumetricFog(C.engine, { density: C.K.flFog ?? 0.03, anisotropy: 0.55, heightFalloff: 0, baseHeight: 0, ambient: [0.0015, 0.0017, 0.002], noiseScale: 0.9, noiseStrength: 0.3, wind: [0.01, 0.004, 0.012], steps: 16, maxDistance: 9, resolutionScale: 1 }); fog.addLight(G.children.filter(o => o.isSpotLight).pop(), { scale: C.K.flFogSun ?? 0.8 }); } catch (e) { fog = null; }      // v11 owner26 screens11:
  const child = await C.make(G, 0.6, 71, '0091'), mum = await C.make(G, 0.95, 73, '0413'), dad = await C.make(G, 1.09, 79, '0288'), sib = await C.make(G, 0.74, 89, '0092');
  layDown(child, 0.55, 0, 1.5); mum.rig.root.position.set(-0.22, 0, 1.06); dad.rig.root.position.set(0.72, 0, 0.78); dad.rig.root.rotation.y = -0.45; sib.rig.root.position.set(1.12, 0, 1.0); sib.rig.root.rotation.y = -0.55; G.updateMatrixWorld(true);
  const tb = bear(0.2); G.add(tb);
  const poseAll = () => { const V = () => new THREE.Vector3(), H = C.pose.HAND;
    // the small one: flat on its back, one arm thrown out towards the bottle; its eyes are out
    child.rig.apply(C.pose.standingPose({ lean: 0, hunch: 0, look: [0.6, 1.6, 3], headRoll: 9, footSpread: 0.09, toeOut: 24, armL: { hang: 1, swing: 2, out: 38, bend: 18 }, armR: { hang: 1, swing: 0, out: 8, bend: 4 }, fingersL: H.relaxed, fingersR: H.relaxed })); child.rig.root.updateMatrixWorld(true);
    C.eyes(child, { open: 0.03, brightness: 0, flicker: 0, lid: [0.9, 0] });
    const chest = child.rig.worldPos('Spine2', V()), head = child.rig.worldPos('Head', V()), up = 0.6 * 0.115;
    // its mother: on her knees, bent right down over it, a hand on its chest and a hand under its head
    { const P = KNEEL(C.pose.standingPose({ hipsY: 0.33, lean: 58, hunch: 0.9, twist: -5, side: -3, look: C.inChar(mum, chest.clone().add(V().set(-0.1, 0, 0.25))), headRoll: -8,
        armL: { target: C.inChar(mum, chest.clone().add(V().set(0.02, up + 0.012, -0.02))), point: 'middleTip', pointPose: H.rest, heading: 14, pitch: 30, roll: 6, pole: [0.5, -1, -0.3], twist: 0.85, hang: 0 },
        armR: { target: C.inChar(mum, head.clone().add(V().set(-0.05, 0.6 * 0.13, -0.05))), point: 'middleTip', pointPose: H.rest, heading: -26, pitch: 34, roll: 10, pole: [-0.6, -1, -0.3], twist: 0.85, hang: 0 }, fingersL: H.rest, fingersR: H.relaxed }));
      mum.rig.apply(P); mum.rig.root.updateMatrixWorld(true); C.eyes(mum, { open: 0.9, look: [-0.1, -0.75], lid: [0.18, -0.55], brightness: 1.05 }, { eyeDistress: 1, eyeBrim: 0.7 }); }
    // the smaller one: stood behind, the soft toy hanging from one hand, looking down at it
    sib.rig.apply(C.pose.standingPose({ lean: 3, hunch: 0.35, look: C.inChar(sib, chest.clone()), headRoll: 5, armR: { hang: 1, swing: 3, out: 6, bend: 8 }, fingersR: H.fist, fingersL: H.relaxed })); sib.rig.root.updateMatrixWorld(true);
    C.eyes(sib, { open: 1, look: [0, -0.6], lid: [0.05, -0.2], brightness: 1 }, { eyeDistress: 0.5, eyeBrim: 0.3 });
    { const o = C.setOrigin(G), h = sib.rig.worldPos('RightHand', V()); tb.position.set(h.x - o[0] - 0.02, h.y - o[1] - 0.2, h.z - o[2] + 0.03); tb.rotation.set(0.1, 0.6, 0.35); }
    // its father: standing over them, bowed, a hand on the smaller one's shoulder
    { const shd = sib.rig.worldPos('RightArm', V()).add(V().set(0, 0.05, 0));
      dad.rig.apply(C.pose.standingPose({ lean: 9, hunch: 0.7, twist: -4, look: C.inChar(dad, chest.clone()), headRoll: -4,
        armL: { target: C.inChar(dad, shd), point: 'middleTip', pointPose: H.rest, heading: -6, pitch: 30, roll: 6, pole: [0.6, -1, -0.3], twist: 0.85, hang: 0 }, fingersL: H.rest, fingersR: H.relaxed })); dad.rig.root.updateMatrixWorld(true);
      C.eyes(dad, { open: 0.7, look: [-0.2, -0.75], lid: [0.3, -0.45], brightness: 0.95 }, { eyeDistress: 0.7, eyeBrim: 0.4 }); } };
  poseAll();
  return { fog, pose: poseAll, units: [child, mum, dad, sib] };
};

export async function createCaseGrief(engine, { rig0, pose, lookMod, origin = [600, 0, 340], K = {} } = {}) {
  await fonts(); const group_ = new THREE.Group(); group_.name = 'casegrief'; group_.position.set(...origin); const sets = {}, names = [...new Set(GRIEF_VIEWS.map(v => v.set))], _v = new THREE.Vector3(), EX0 = lookMod.EXPRESSION_ZERO || {};
  const C = { pose, engine, K /* v11 owner26 screens11: (the engine, for a set's haze; K: the page's ?k, for levels found by looking) */,
    make: async (G, scale, seed, unit) => { const rig = await pose.cloneAndroid(rig0); rig.root.scale.setScalar(scale); const look = lookMod.applyAndroidLook(rig.root, { identity: AMBER, serial: 'RC-1122-B', unit, name: '', seed, wear: [0.8, 0.45, 0.7, 0.3] }); G.add(rig.root); return { rig, look, scale }; },
    setOrigin: G => [origin[0] + G.position.x, origin[1], origin[2]],
    W: (G, x, y, z) => new THREE.Vector3(x + origin[0] + G.position.x, y + origin[1], z + origin[2]),
    inChar: (u, w) => { u.rig.root.updateMatrixWorld(true); return u.rig.worldToChar(_v.copy(w)).toArray(); },
    eyes: (u, e, extra) => { u.look.set({ eyeOpen: e.open, squint: e.squint ?? 0.04, eyeLook: e.look || [0, 0], roundness: 1, brightness: e.brightness ?? 1, flicker: e.flicker ?? 0, eyeLid: e.lid || [0, 0] }); u.look.set({ ...EX0, ...(extra || {}) }); } };
  for (let i = 0; i < names.length; i++) { const G = new THREE.Group(); G.name = 'grief:' + names[i]; G.position.set(i * 30, 0, 0); const L = []; group_.add(G); group_.updateMatrixWorld(true);
    try { const r = (await SETS[names[i]](G, L, C)) || {}; sets[names[i]] = { G, L, ...r }; } catch (e) { console.error('[casegrief] set', names[i], 'FAILED:', e.message, e.stack); sets[names[i]] = { G, L }; }
    G.visible = false; }
  group_.updateMatrixWorld(true);
  const viewOf = name => GRIEF_VIEWS.find(v => 'gf_' + v.id === name) || GRIEF_VIEWS[0], Wc = (S, p) => [p[0] + origin[0] + S.G.position.x, p[1] + origin[1], p[2] + origin[2]];
  let active = false, cur = null;
  return { group: group_, sets, origin,
    setActive(on) { active = on; group_.visible = on; if (!on) { for (const k in sets) sets[k].G.visible = false; cur = null; } },
    setView(name) { const v = viewOf(name); if (cur === v.id) return; cur = v.id; for (const k in sets) sets[k].G.visible = active && k === v.set; },
    pose(ts) { for (const k in sets) if (sets[k].G.visible && sets[k].pose) sets[k].pose(ts); },
    cam(name, t) { const v = viewOf(name), S = sets[v.set], c = v.cam; return { pos: Wc(S, c.pos), look: Wc(S, c.look), focal: c.focal || 35, fstop: c.fstop || 4, focusOn: Wc(S, c.focusOn || c.look), sway: 0 }; },
    grade(name) { const v = viewOf(name); return { exposure: v.ev || 0, saturation: 0.95, vignette: 0.3 }; },
    fogFor(name) { const S = sets[viewOf(name).set]; return (S && S.fog) || null; },      // v11 owner26 screens11: (a set's own haze, as the rooms have theirs)
    update(ts, ctx) { if (!cur) return; const S = sets[viewOf('gf_' + cur).set]; if (!S) return; let k = 0;
      for (const l of S.L) { const u = l.userData || {}; if (u.size > 0 && l.position && ctx && ctx.rand) { const a = ctx.rand(44 + (k % 2) * 2) * 6.2832, r = Math.sqrt(ctx.rand(45 + (k % 2) * 2)) * u.size; l.position.set(u.home.x + r * Math.cos(a), u.home.y + r * Math.sin(a) * 0.7, u.home.z + r * Math.sin(a) * 0.7); k++; } }
      for (const u of S.units || []) u.look.update(ts, ctx); if (S.fog) S.fog.update(ts); /* v11 owner26 screens11: */ } };
}
