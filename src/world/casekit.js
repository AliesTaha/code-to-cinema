// casekit.js (v11 r3, the piece `files3`): what the rooms of the incident file are built with (src/world/caserooms.js): materials from the library, boxes and
//   lathes with their UVs in metres, lamps with soft shadows, and the things modelled for the rooms (a medicine bottle, a dosing syringe, a telephone, a child's
//   cup, a soft toy, a school bag, a blazer over a chair, a made bed, curtains, a window, a door, kitchen units, a fridge, a child's drawing). Nothing here runs in
//   the film: the rooms are photographed once and baked (see caserooms.js).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadProp } from '/assets/models/props.js';

// ---- small tools --------------------------------------------------------------------------------------------------------------------------------------
export const TL = new THREE.TextureLoader(), lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (x, y) => { let h = (Math.imul(x | 0, 0x9E3779B1) ^ Math.imul((y | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; return (h >>> 0) / 4294967296; };
export const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v); };
export const fbm = (x, y) => 0.5 * vnoise(x, y) + 0.3 * vnoise(x * 2.1 + 5.2, y * 2.1 + 1.3) + 0.2 * vnoise(x * 4.3 + 9.1, y * 4.3 + 7.7);

export let fontsReady = null;
export function fonts() { if (!fontsReady) fontsReady = (async () => { for (const [fam, file, w] of [['Rooms Cond', 'BarlowCondensed-Bold.ttf', '700'], ['Rooms Sans', 'BarlowCondensed-Regular.ttf', '400'], ['Rooms Mono', 'IBMPlexMono-Medium.ttf', '500']]) {
  try { const f = new FontFace(fam, await (await fetch('/assets/fonts/' + file)).arrayBuffer(), { weight: w }); await f.load(); document.fonts.add(f); } catch (e) { console.warn('[caserooms] font', file, 'did not load'); } } })(); return fontsReady; }
export function canvasTex(w, h, draw, { srgb = true } = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; }

// ---- materials --------------------------------------------------------------------------------------------------------------------------------------
export let manifest = null; const pbrCache = new Map();
export async function texInfo(id) { if (!manifest) manifest = await (await fetch('/assets/textures.json')).json(); return manifest.textures.find(t => t.id === id); }
/** A PBR material from assets/textures, mapped in metres (scale = metres per repeat; default the set's own size). */
export async function pbr(id, { scale = null, tint = 0xffffff, rough = 1, normal = 1, rot = 0 } = {}) {
  const info = await texInfo(id), sz = scale || info.size_m[0], key = id + '|' + sz + '|' + rot;
  if (!pbrCache.has(key)) pbrCache.set(key, (async () => { const load = async (map, srgb) => { const t = await TL.loadAsync(`/assets/textures/${id}/${id}_${map}_2k.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / sz, 1 / sz); t.rotation = rot; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    return Promise.all([load('diff', true), load('nor_gl'), load('arm')]); })());
  const [diff, nor, arm] = await pbrCache.get(key);
  return new THREE.MeshStandardMaterial({ map: diff, normalMap: nor, normalScale: new THREE.Vector2(normal, normal), aoMap: arm, roughnessMap: arm, roughness: rough, metalness: 0, color: tint });
}
export const plain = (color, rough = 0.6, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
export const gloss = (color, rough = 0.2, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.1, ...extra });
/** A lit surface (a screen, a window pane): its picture at HDR level `lit`, untouched by the room's light. */
export const glow = (map, lit = 1, color = 0xffffff) => { const c = new THREE.Color(color).multiplyScalar(lit); const m = new THREE.MeshBasicMaterial({ map, color: c }); m.toneMapped = false; return m; };
/** Woven cloth: a fine weave as a bump, drawn once (scale = metres a repeat). */
export let weaveTex = null;
export function cloth(color, { rough = 0.95, scale = 0.012, bump = 0.6, sheen = 0, sheenColor = 0xffffff } = {}) {
  if (!weaveTex) weaveTex = canvasTex(64, 64, (g, W) => { g.fillStyle = '#808080'; g.fillRect(0, 0, W, W); for (let y = 0; y < W; y += 8) for (let x = 0; x < W; x += 8) { const o = ((x + y) / 8) % 2; g.fillStyle = o ? '#b4b4b4' : '#4c4c4c'; g.fillRect(x, y, 8, 4); g.fillStyle = o ? '#4c4c4c' : '#b4b4b4'; g.fillRect(x, y + 4, 8, 4); } }, { srgb: false });
  const b = weaveTex.clone(); b.wrapS = b.wrapT = THREE.RepeatWrapping; b.repeat.set(1 / scale, 1 / scale); b.needsUpdate = true;
  return new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, bumpMap: b, bumpScale: bump, sheen, sheenRoughness: 0.5, sheenColor: new THREE.Color(sheenColor), side: THREE.DoubleSide });
}

// ---- geometry helpers: every mesh casts and receives shadows; planes get their UVs in metres ------------------------------------------------------------
export const sh = m => { m.castShadow = true; m.receiveShadow = true; return m; };
export function metreUV(g, ax = 'x', ay = 'y') { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p['get' + ax.toUpperCase()](i), p['get' + ay.toUpperCase()](i)); uv.needsUpdate = true; return g; }
export function plane(w, h, mat, { pos = [0, 0, 0], rot = [0, 0, 0], uv01 = false } = {}) { const g = new THREE.PlaneGeometry(w, h, 1, 1); if (!uv01) metreUV(g); g.setAttribute('uv1', g.attributes.uv); const m = sh(new THREE.Mesh(g, mat)); m.position.set(...pos); m.rotation.set(...rot); return m; }
/** A box whose faces carry UVs in metres (so a tiled or grained material keeps its scale on it). */
export function box(w, h, d, mat, pos = [0, 0, 0], rot = [0, 0, 0], r = 0) { const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
  { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ax >= ay && ax >= az) uv.setXY(i, p.getZ(i), p.getY(i)); else if (ay >= az) uv.setXY(i, p.getX(i), p.getZ(i)); else uv.setXY(i, p.getX(i), p.getY(i)); } g.setAttribute('uv1', uv); }
  const m = sh(new THREE.Mesh(g, mat)); m.position.set(...pos); m.rotation.set(...rot); return m; }
export function cyl(r0, r1, h, mat, pos = [0, 0, 0], rot = [0, 0, 0], seg = 32) { const m = sh(new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat)); m.position.set(...pos); m.rotation.set(...rot); return m; }
export function lathe(profile, mat, seg = 48) { return sh(new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat)); }
export function ball(r, mat, pos = [0, 0, 0], scale = [1, 1, 1], seg = 28) { const m = sh(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat)); m.position.set(...pos); m.scale.set(...scale); return m; }
export const group = (...kids) => { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g; };
export const put = (o, pos, ry = 0, s = 1) => { o.position.set(...pos); o.rotation.y = ry; if (s !== 1) o.scale.setScalar(s); return o; };
/** A tube along points (a strap, a lead, a rail). */
export function tube(pts, r, mat, seg = 40, rs = 8) { return sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, rs, false), mat)); }

// ---- props from the library --------------------------------------------------------------------------------------------------------------------------
/** The ones fetched for this piece are not in assets/models.json: they are loaded by their path (lab/v11/fix/files3/tools/selection_files3.json lists them). */
export const FETCHED = new Set(['electric_stove', 'vintage_electric_kettle', 'painted_wooden_chair_02', 'painted_wooden_cabinet', 'painted_wooden_nightstand', 'modern_ceiling_lamp_01', 'pot_enamel_01', 'rubber_duck_toy', 'rubber_boots', 'bleach_bottle', 'all_purpose_cleaner', 'drain_cleaner', 'plastic_broom', 'wooden_bucket_01',
  'alarm_clock_01', 'round_spectacles', 'vintage_crutches_01', 'GreenChair_01', 'mantel_clock_01', 'throw_pillows_01', 'boombox', 'gamepad', 'Ukulele_01', 'potted_plant_02', 'postcard_set_01', 'standing_picture_frame_02', 'side_table_01', 'wheelchair_01']);
export async function prop(id, o = {}) { try { const p = await loadProp(id, FETCHED.has(id) ? { ...o, url: `/assets/models/${id}/${id}_1k.gltf` } : o); return p; } catch (e) { console.warn('[caserooms] prop', id, 'did not load:', e.message); return new THREE.Group(); } }
/** The size of a thing and where its box stands (after its own transform). */
export const boxOf = o => { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); return { min: b.min, max: b.max, size: b.getSize(new THREE.Vector3()), centre: b.getCenter(new THREE.Vector3()) }; };

// ---- the shell of a room ------------------------------------------------------------------------------------------------------------------------------
/** Floor, back wall, two side walls, a ceiling, skirting. x in [-w/2, w/2], z in [0, d]; the lens stands at z > 0 looking back. Returns the group and its materials. */
export async function shell(G, { w = 4, d = 4, h = 2.5, floor = 'linoleum_brown', floorTint = 0xffffff, floorScale = null, floorRough = 0.62 /* v11 owner26 screens12: (was 1: a floor took a window's light like card: worn smooth, it holds some of it) */, boards = false, wall = 'painted_plaster_wall', wallTint = 0xd8d4c8, wallScale = null, skirt = 0.1, skirtColor = 0xd9d5c9, ceiling = 0xe6e3da, front = false } = {}) {
  const wm = await pbr(wall, { tint: wallTint, scale: wallScale }), g = new THREE.Group();
  if (boards) { const wood = await pbr('wood_table_worn', { scale: 1.4, tint: floorTint, rough: floorRough }), bw = 0.115, n = Math.ceil(w / bw), r = rng(11);
    for (let i = 0; i < n; i++) { const gm = new THREE.BoxGeometry(bw - 0.004, 0.02, d), uv = gm.attributes.uv, p = gm.attributes.position, ox = r() * 3, oz = r() * 3; for (let k = 0; k < p.count; k++) uv.setXY(k, p.getZ(k) + oz, p.getX(k) + ox + i * 0.31);
      const m = sh(new THREE.Mesh(gm, wood)); m.position.set(-w / 2 + (i + 0.5) * bw, -0.01 - r() * 0.0015, d / 2); g.add(m); }
    g.add(plane(w, d, plain(0x050403, 1), { pos: [0, -0.012, d / 2], rot: [-Math.PI / 2, 0, 0] }));
  } else { const fm = typeof floor === 'string' ? await pbr(floor, { tint: floorTint, scale: floorScale, rough: floorRough }) : floor; g.add(plane(w, d, fm, { pos: [0, 0, d / 2], rot: [-Math.PI / 2, 0, 0] })); }
  g.add(plane(w, h, wm, { pos: [0, h / 2, 0] }), plane(d, h, wm, { pos: [-w / 2, h / 2, d / 2], rot: [0, Math.PI / 2, 0] }), plane(d, h, wm, { pos: [w / 2, h / 2, d / 2], rot: [0, -Math.PI / 2, 0] }));
  if (front) g.add(plane(w, h, wm, { pos: [0, h / 2, d], rot: [0, Math.PI, 0] }));
  g.add(plane(w, d, plain(ceiling, 0.95), { pos: [0, h, d / 2], rot: [Math.PI / 2, 0, 0] }));
  if (skirt) { const sm = plain(skirtColor, 0.5); g.add(box(w, skirt, 0.018, sm, [0, skirt / 2, 0.009]), box(0.018, skirt, d, sm, [-w / 2 + 0.009, skirt / 2, d / 2]), box(0.018, skirt, d, sm, [w / 2 - 0.009, skirt / 2, d / 2])); }
  g.traverse(o => { if (o.isMesh) o.castShadow = false; }); G.add(g); return { g, wall: wm };
}
/** Wall tiles (side t metres) as a material. */
export function tiles(t = 0.15, { color = '#e9e6dc', grout = '#8c8980', px = 256, rough = 0.22 } = {}) {
  const map = canvasTex(px, px, (g, W) => { g.fillStyle = grout; g.fillRect(0, 0, W, W); g.fillStyle = color; g.fillRect(5, 5, W - 10, W - 10); const gr = g.createLinearGradient(0, 0, W, W); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.10)'); g.fillStyle = gr; g.fillRect(5, 5, W - 10, W - 10); });
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1 / t, 1 / t);
  const bump = canvasTex(px, px, (g, W) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, W); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(6, 6, W - 12, W - 12, 8); g.fill(); g.filter = 'blur(3px)'; g.drawImage(g.canvas, 0, 0); }, { srgb: false }); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.copy(map.repeat);
  return new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.2, roughness: rough, clearcoat: 0.5, clearcoatRoughness: 0.12 });
}

// ---- lights -------------------------------------------------------------------------------------------------------------------------------------------
/** The pattern a window throws: panes nx by ny, as a light cookie. blind: slats. */
export function gobo(nx = 2, ny = 3, { bar = 0.07, soft = 6, blind = 0 } = {}) {
  return canvasTex(512, 512, (g, W) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, W); const m = 70, w = (W - 2 * m) / nx, h = (W - 2 * m) / ny; g.filter = `blur(${soft}px)`; g.fillStyle = '#fff';
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) g.fillRect(m + i * w + bar * w / 2, m + j * h + bar * h / 2, w * (1 - bar), h * (1 - bar));
    if (blind) { g.fillStyle = '#000'; for (let y = m; y < W - m; y += (W - 2 * m) / blind) g.fillRect(m, y, W - 2 * m, (W - 2 * m) / blind * 0.45); } }, { srgb: false });
}
/** The light that comes through a door that stands open: one tall opening, soft at its edges (w = its width as a share of the cookie). */
export function doorGobo(w = 0.36, soft = 7) { return canvasTex(512, 512, (g, W) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, W); g.filter = `blur(${soft}px)`; g.fillStyle = '#fff'; g.fillRect(W * (0.5 - w / 2), 50, W * w, W - 100); }, { srgb: false }); }
/** A spot with a shadow, in the set's own frame. size: the lamp's own half size in metres (its shadows are that soft). */
export function spot(G, L, pos, target, cd, { angle = 0.6, penumbra = 0.5, map = null, size = 0, mapSize = 2048, near = 0.1, far = 12, bias = -0.0004, color = 0xffffff, shadow = true, decay = 2 } = {}) {
  const l = new THREE.SpotLight(color, cd, far, angle, penumbra, decay); l.position.set(...pos); l.target.position.set(...target); l.castShadow = shadow; if (shadow) { l.shadow.mapSize.set(mapSize, mapSize); l.shadow.bias = bias; l.shadow.normalBias = 0.002; l.shadow.camera.near = near; l.shadow.camera.far = far; }
  if (map) l.map = map; G.add(l, l.target); l.userData = { home: new THREE.Vector3(...pos), size, cd }; L.push(l); return l;
}
/** A point light without a shadow: what a lit surface throws back (the engine has no bounce of its own). */
export function fill(G, L, pos, cd, color = 0xffffff, far = 6) { const l = new THREE.PointLight(color, cd, far, 2); l.position.set(...pos); l.castShadow = false; G.add(l); l.userData = { home: new THREE.Vector3(...pos), size: 0, cd }; L.push(l); return l; }
export function amb(G, L, k = 0.05, sky = 0xffffff, ground = 0x505050) { const l = new THREE.HemisphereLight(sky, ground, k); G.add(l); l.userData = { cd: k }; L.push(l); return l; }

// ---- things modelled here -----------------------------------------------------------------------------------------------------------------------------
/** A medicine bottle: brown glass, a white ribbed cap, a paper label. Origin under its base. */
export function bottle({ h = 0.125, r = 0.027, lines = ['PARACETAMOL', 'ORAL SUSPENSION', '120 mg in 5 ml', 'FOR CHILDREN'], glass = 0x241006, cap = 0xeeece4, turn = 0, open = false } = {}) {
  const body = lathe([[0, 0], [r * 0.92, 0], [r, 0.006], [r, h * 0.66], [r * 0.93, h * 0.72], [r * 0.52, h * 0.80], [r * 0.46, h * 0.83], [r * 0.46, h * 0.90], [0, h * 0.90]], gloss(glass, 0.08, { clearcoat: 1, clearcoatRoughness: 0.04 }));
  const capM = cyl(r * 0.56, r * 0.56, h * 0.13, plain(cap, 0.45), [0, h * 0.925, 0], [0, 0, 0], 28); capM.material.flatShading = true;
  const label = canvasTex(1024, 512, (g, W, H) => { g.fillStyle = '#f1eee4'; g.fillRect(0, 0, W, H); g.fillStyle = '#b3261e'; g.fillRect(0, 0, W, 54); g.fillStyle = '#16140f'; g.fillRect(0, H - 22, W, 22); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 132px "Rooms Cond"'; g.fillText(lines[0], W / 2, 150); g.font = '700 64px "Rooms Cond"'; g.fillText(lines[1] || '', W / 2, 250); g.fillRect(W * 0.18, 296, W * 0.64, 6);
    g.font = '700 88px "Rooms Cond"'; g.fillText(lines[2] || '', W / 2, 356); g.font = '500 40px "Rooms Mono"'; g.fillText(lines[3] || '', W / 2, 438); g.fillStyle = '#f1eee4'; g.font = '500 30px "Rooms Mono"'; g.fillText('KEEP OUT OF THE REACH OF CHILDREN', W / 2, 28); });
  const lab = sh(new THREE.Mesh(new THREE.CylinderGeometry(r + 0.0005, r + 0.0005, h * 0.46, 48, 1, true, -1.25, 2.5), plain(0xffffff, 0.75, 0, { map: label }))); lab.position.y = h * 0.36;
  const g = group(body, lab); if (!open) g.add(capM); g.rotation.y = turn; g.userData.cap = capM; return g;
}
/** An oral dosing syringe lying along +x, its plunger drawn `fill` of the way, a little pink medicine in it; origin on the surface under its middle. */
export function syringe(len = 0.085, fillTo = 0.6) {
  const clear = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f0, roughness: 0.2, transparent: true, opacity: 0.5, clearcoat: 0.6 }), white = plain(0xf2f1ea, 0.5), r = 0.0068;
  return group(cyl(r, r, len, clear, [0, r, 0], [0, 0, Math.PI / 2], 20), cyl(r * 0.8, r * 0.8, len * fillTo, plain(0xc0486a, 0.35), [len * (0.5 - fillTo / 2) - 0.002, r, 0], [0, 0, Math.PI / 2], 16), cyl(0.002, 0.0032, 0.014, white, [len / 2 + 0.007, r, 0], [0, 0, -Math.PI / 2], 12),
    box(0.003, 0.03, 0.012, white, [-len / 2, r, 0], [0, 0, 0], 0.001), cyl(0.0035, 0.0035, len * fillTo, white, [-len / 2 - len * fillTo / 2, r, 0], [0, 0, Math.PI / 2], 12), cyl(0.0095, 0.0095, 0.003, white, [-len / 2 - len * fillTo, r, 0], [0, 0, Math.PI / 2], 16));
}
/** A plastic measuring spoon with medicine in it; origin under the bowl. */
export function spoon() { const m = plain(0xf0efe8, 0.4, 0, { side: THREE.DoubleSide }), bowl = sh(new THREE.Mesh(new THREE.SphereGeometry(0.014, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m)); bowl.scale.set(1, 0.55, 1.35); bowl.position.y = 0.0085;
  const liquid = cyl(0.0125, 0.0125, 0.001, gloss(0xb03a5c, 0.05), [0, 0.0078, 0]); liquid.scale.z = 1.35; return group(bowl, liquid, box(0.011, 0.003, 0.085, m, [0, 0.0075, 0.058], [0.02, 0, 0], 0.001)); }
/** A pill bottle and a pharmacy carton, each with a printed label; loose tablets; a blister strip. */
export function pillBottle({ h = 0.07, r = 0.021, word = 'TABLETS', color = 0xf2f0e8, cap = 0xe9e7de } = {}) {
  const label = canvasTex(512, 256, (g, W, H) => { g.fillStyle = '#efece2'; g.fillRect(0, 0, W, H); g.fillStyle = '#1d3f7a'; g.fillRect(0, 0, W, 36); g.fillStyle = '#14120e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 84px "Rooms Cond"'; g.fillText(word, W / 2, 100); g.font = '500 26px "Rooms Mono"'; g.fillText('TAKE AS DIRECTED', W / 2, 170); g.fillRect(60, 200, W - 120, 4); g.font = '500 22px "Rooms Mono"'; g.fillText('ONE TWICE A DAY', W / 2, 228); });
  const lab = sh(new THREE.Mesh(new THREE.CylinderGeometry(r + 0.0004, r + 0.0004, h * 0.6, 40, 1, true, -1.3, 2.6), plain(0xffffff, 0.8, 0, { map: label }))); lab.position.y = h * 0.42;
  const cp = cyl(r * 1.06, r * 1.06, h * 0.2, plain(cap, 0.5), [0, h * 0.92, 0], [0, 0, 0], 26); cp.material.flatShading = true; return group(cyl(r, r, h * 0.84, plain(color, 0.35), [0, h * 0.42, 0]), cp, lab);
}
export function carton({ w = 0.095, h = 0.045, d = 0.03, word = 'TABLETS', band = '#1d3f7a' } = {}) {
  const up = h > w * 1.2, t = canvasTex(up ? 256 : 512, up ? 512 : 256, (g, W, H) => { if (up) { g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, W, H); g.fillStyle = band; g.fillRect(0, 0, W, 96); g.fillRect(0, H - 30, W, 30); g.fillStyle = '#14120e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 46px "Rooms Cond"'; g.fillText(word, W / 2, 190); g.font = '700 30px "Rooms Cond"'; g.fillText('ORAL SUSPENSION', W / 2, 250); g.font = '500 22px "Rooms Mono"'; g.fillText('120 mg / 5 ml', W / 2, 310); g.fillText('FOR CHILDREN', W / 2, 350); g.fillStyle = '#f4f2ea'; g.font = '700 40px "Rooms Cond"'; g.fillText('3 MONTHS +', W / 2, 50); return; } g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, W, H); g.fillStyle = band; g.fillRect(0, 0, W, 64); g.fillRect(0, H - 20, W, 20); g.fillStyle = '#14120e'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '700 86px "Rooms Cond"'; g.fillText(word, 28, 128); g.font = '500 26px "Rooms Mono"'; g.fillText('28 TABLETS', 30, 196); g.fillStyle = '#f4f2ea'; g.font = '700 34px "Rooms Cond"'; g.fillText('PRESCRIPTION ONLY', 28, 34); });
  const side = plain(0xf1efe7, 0.7), face = plain(0xffffff, 0.7, 0, { map: t }), m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, face, face])); m.position.y = h / 2; return group(m);
}
export function tablets(n, spread, seed = 1, { r = 0.0048, color = 0xf7f6f0 } = {}) { const g = new THREE.Group(), R = rng(seed), m = plain(color, 0.55); for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.pow(R(), 0.7) * spread; g.add(cyl(r, r, 0.0032, m, [Math.cos(a) * d, 0.0016, Math.sin(a) * d * 0.6], [0, R() * 3, 0], 18)); } return g; }
export function blister(n = 5, seed = 2) { const R = rng(seed), g = group(box(0.035, 0.0012, 0.092, plain(0xc9ccd0, 0.25, 0.9), [0, 0.0006, 0], [0, 0, 0], 0.0005)); for (let i = 0; i < 2 * n; i++) { const x = (i % 2 ? 0.008 : -0.008), z = (Math.floor(i / 2) - (n - 1) / 2) * 0.017, gone = R() < 0.45; g.add(ball(0.0052, gone ? plain(0x8f9296, 0.4, 0.7) : new THREE.MeshPhysicalMaterial({ color: 0xf2f2ee, roughness: 0.15, transparent: true, opacity: 0.85 }), [x, gone ? 0.0006 : 0.0022, z], [1, gone ? 0.15 : 0.55, 1], 12)); } return g; }
/** A hospital wristband: a strip of white plastic closed in a loop, a printed panel, a press stud. Lies on its side; origin under it. */
export function wristband() { const t = canvasTex(512, 64, (g, W, H) => { g.fillStyle = '#f3f3ee'; g.fillRect(0, 0, W, H); g.fillStyle = '#1b1b1b'; g.font = '500 22px "Rooms Mono"'; g.textBaseline = 'middle'; g.fillText('WARD 6   BED 4', 150, 22); for (let x = 150, k = 3; x < 330; ) { k = (k * 73 + 41) % 97; const w = 1 + (k % 3); g.fillRect(x, 36, w, 20); x += w + 1 + (k % 2); } });
  t.wrapS = THREE.RepeatWrapping; const band = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.019, 48, 1, true), plain(0xffffff, 0.45, 0, { map: t, side: THREE.DoubleSide }))); band.scale.z = 0.78; band.position.y = 0.0095;
  return group(band, cyl(0.0045, 0.0045, 0.002, plain(0xd9dadc, 0.3, 0.6), [0.031, 0.0095, 0], [0, 0, Math.PI / 2], 14), box(0.03, 0.019, 0.0006, plain(0xf3f3ee, 0.45), [0.044, 0.0095, 0.004], [0, 0.35, 0]));
}
/** A telephone: a dark slab with a lit screen. screen(g, W, H) draws it (512 x 1024); lit = HDR level of the glass; face down: the glass is dark and under it. Origin under its middle, long side along z. */
// v11 owner26 screens11: A REAL TELEPHONE. (A stranger called the one in the last exhibit "a placeholder": it was a rounded box with a lit picture laid on it.) Now: a body
// v11 owner26 screens11: with a phone's round corners and a metal band about it, two keys on its side; a black face with the lit picture set INTO it (a border of dead black
// v11 owner26 screens11: round it, the picture's corners round, a lens and an ear slit above it); and over all of it a sheet of GLASS that holds the window of the room it
// v11 owner26 screens11: lies in, and a crack across its upper third. The same call, the same userData.glass (the lit picture: its map and colour).
let phoneEnv = null;
const rrect = (w, d, r) => { const s = new THREE.Shape(), x = -w / 2, y = -d / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + d); s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI); return s; };
const slabOf = (w, d, r, h, bev, mat) => { const g = new THREE.ExtrudeGeometry(rrect(w - 2 * bev, d - 2 * bev, r - bev), { depth: h - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.translate(0, bev, 0); return sh(new THREE.Mesh(g, mat)); };
export function phone({ lit = 2.2, screen = null, down = false, crack = false } = {}) {
  if (!phoneEnv) { phoneEnv = canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#07080a'; c.fillRect(0, 0, W, H); const q = c.createRadialGradient(W * 0.22, H * 0.2, 0, W * 0.22, H * 0.2, W * 0.34); q.addColorStop(0, '#c9d0da'); q.addColorStop(0.45, '#4a5058'); q.addColorStop(1, '#07080a'); c.fillStyle = q; c.fillRect(0, 0, W, H); /* (a soft light, no edge: the first one, a window with panes, came off the glass as a hatched patch over INCOMING) */ }); phoneEnv.mapping = THREE.EquirectangularReflectionMapping; }
  const Wd = 0.073, Ln = 0.152, Th = 0.0082, band = new THREE.MeshStandardMaterial({ color: down ? 0x3a3d44 : 0x2c2f35, roughness: 0.32, metalness: 0.95, envMap: phoneEnv, envMapIntensity: 1.1 }), g = group(slabOf(Wd, Ln, 0.0105, Th, 0.0016, band));
  for (const [z, l] of [[-0.03, 0.02], [-0.004, 0.011]]) g.add(box(0.0012, 0.0024, l, band, [Wd / 2 + 0.0002, Th / 2, z], [0, 0, 0], 0.0005)); g.add(box(0.0012, 0.0024, 0.016, band, [-Wd / 2 - 0.0002, Th / 2, -0.02], [0, 0, 0], 0.0005));
  if (down) { const back = slabOf(Wd - 0.003, Ln - 0.003, 0.009, 0.0008, 0.0003, gloss(0x15171c, 0.3, { envMap: phoneEnv, envMapIntensity: 0.6 })); back.position.y = Th - 0.0004; g.add(back, cyl(0.007, 0.007, 0.0012, gloss(0x05060a, 0.08), [0.02, Th + 0.0008, -0.055], [0, 0, 0], 20), cyl(0.0085, 0.0085, 0.0008, plain(0x2a2d33, 0.4, 0.6), [0.02, Th + 0.0006, -0.055], [0, 0, 0], 20)); return g; }
  // the black face, the lit picture set into it
  const face = slabOf(Wd - 0.0028, Ln - 0.0028, 0.0092, 0.0006, 0.0002, plain(0x020203, 0.5)); face.position.y = Th - 0.0005; g.add(face);
  const scr = canvasTex(512, 1024, screen || ((c, W, H) => { c.fillStyle = '#0c0d10'; c.fillRect(0, 0, W, H); })), gw = 0.0655, gl = 0.1425;
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(rrect(gw, gl, 0.0068), 10), glow(scr, lit)); { const uv = glass.geometry.attributes.uv, p = glass.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / gw + 0.5, p.getY(i) / gl + 0.5); }
  glass.rotation.x = -Math.PI / 2; glass.position.y = Th + 0.00015; g.add(glass); g.userData.glass = glass;
  g.add(cyl(0.0017, 0.0017, 0.0002, gloss(0x010102, 0.05), [0, Th + 0.00028, -gl / 2 + 0.0052], [0, 0, 0], 16), box(0.012, 0.0002, 0.0011, plain(0x08090a, 0.6), [0, Th + 0.00022, -Ln / 2 + 0.0026]));
  // the sheet of glass over all of it: it holds the room's window; a thumb's marks; a crack from its upper left edge
  const cover = new THREE.Mesh(new THREE.ShapeGeometry(rrect(Wd - 0.003, Ln - 0.003, 0.0091), 10), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.07 /* (no map of thumb marks on it: the first one came off the glass as a hatched patch over INCOMING) */, metalness: 0, transparent: true, opacity: 0.16, envMap: phoneEnv, envMapIntensity: 1.3, specularIntensity: 1, depthWrite: false }));
  { const uv = cover.geometry.attributes.uv, p = cover.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / Wd + 0.5, p.getY(i) / Ln + 0.5); } cover.rotation.x = -Math.PI / 2; cover.position.y = Th + 0.0006; cover.renderOrder = 3; g.add(cover);
  if (crack) { const ct = canvasTex(512, 1024, (c, W, H) => { c.clearRect(0, 0, W, H); const P = (u, v) => [u * W, v * H], L = [[[0.0, 0.2], [0.14, 0.235], [0.3, 0.2], [0.47, 0.262], [0.66, 0.243], [0.84, 0.3], [1.0, 0.285]], [[0.3, 0.2], [0.36, 0.12], [0.43, 0.0]], [[0.47, 0.262], [0.52, 0.34], [0.5, 0.43]], [[0.14, 0.235], [0.1, 0.31], [0.0, 0.36]], [[0.66, 0.243], [0.74, 0.17]]];
      for (const l of L) { c.beginPath(); l.forEach((q, i) => { const [x, y] = P(...q); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.strokeStyle = 'rgba(8,8,10,0.85)'; c.lineWidth = 5.5; c.stroke(); c.save(); c.translate(2.4, 2.6); c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1.6; c.stroke(); c.restore(); } });
    const cm = new THREE.Mesh(new THREE.PlaneGeometry(Wd - 0.004, Ln - 0.004), new THREE.MeshStandardMaterial({ map: ct, transparent: true, depthWrite: false, roughness: 0.35 })); cm.rotation.x = -Math.PI / 2; cm.position.y = Th + 0.0008; cm.renderOrder = 4; g.add(cm); g.userData.crack = cm; }
  return g;
}
/** What stands on a phone that has been asked a question in the night: the question, the answer. Words are few and large: they must be read in a still. */
export const chatScreen = (ask, say, { title = 'HALDEN', time = '03:07' } = {}) => (g, W, H) => { g.fillStyle = '#0b0c10'; g.fillRect(0, 0, W, H); g.fillStyle = '#d9dee8'; g.fillRect(0, 0, W, 104); g.fillStyle = '#14161b'; g.textBaseline = 'middle'; g.font = '700 56px "Rooms Cond"'; g.textAlign = 'left'; g.fillText(title, 30, 56); g.textAlign = 'right'; g.font = '500 34px "Rooms Mono"'; g.fillText(time, W - 28, 58);
  let y = 150; const bubble = (lines, mine) => { const lh = 58, w = Math.min(W - 90, 60 + Math.max(...lines.map(l => l.length)) * 25), h = 44 + lines.length * lh, x = mine ? W - 30 - w : 30; g.fillStyle = mine ? '#eef1f6' : '#59647a'; g.beginPath(); g.roundRect(x, y, w, h, 30); g.fill(); g.fillStyle = mine ? '#1a1d24' : '#f4f6fa'; g.font = '700 50px "Rooms Cond"'; g.textAlign = 'left'; lines.forEach((l, i) => g.fillText(l, x + 28, y + 50 + i * lh)); y += h + 30; };
  bubble(ask, true); bubble(say, false); g.fillStyle = '#23262d'; g.beginPath(); g.roundRect(24, H - 124, W - 48, 86, 42); g.fill(); };
/** A call that is not answered. */
export const callScreen = (who = 'MUM', n = 11) => (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b3d55'); gr.addColorStop(1, '#0d1118'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = '#f2f5fa'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 190px "Rooms Cond"'; g.fillText(who, W / 2, 300);
  g.font = '400 54px "Rooms Sans"'; g.fillStyle = '#c3cad6'; g.fillText('calling', W / 2, 420); g.font = '700 46px "Rooms Cond"'; g.fillStyle = '#ffb9b0'; g.fillText(n + ' MISSED CALLS', W / 2, 520);
  g.fillStyle = '#d6453c'; g.beginPath(); g.arc(W * 0.28, H - 190, 74, 0, 7); g.fill(); g.fillStyle = '#39b36b'; g.beginPath(); g.arc(W * 0.72, H - 190, 74, 0, 7); g.fill(); };
/** v11 r3 files3, round 2 (the watchers' finding 1: on the tube the old screen's second line was two raster lines high and could not be read): a call that is not
 *  answered, in type that survives the tube's raster. A pale lit screen (it is the lamp of its picture), dark type: who calls; CALLING; and a card with the count of
 *  calls not answered, its numeral large. state 'ring': the call, the card dark; 'missed': the call has ended: NO ANSWER, the card white, one more on the count. */
export const ringScreen = (who = 'MUM', n = 11, state = 'ring') => (g, W, H) => { const ring = state === 'ring', bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, ring ? '#e6edf7' : '#cfd8e6'); bg.addColorStop(1, ring ? '#b8c6da' : '#a3b3c8'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.textBaseline = 'middle'; g.fillStyle = '#39445a'; g.font = '700 46px "Rooms Mono"' /* v11 owner26 screens16: (was 52px at y 104: 07:40 stood close over the M of MUM: a little smaller and higher, clear of the dot and of the name) */ /* v11 owner26 screens14: (was 500 40px: the fault hunt on r3d, 58: "phone status line about 10 px") */; g.textAlign = 'left'; g.fillText('07:40', 30, 96); g.textAlign = 'right'; g.fillText(ring ? 'INCOMING' : 'MISSED', W - 30, 96);      // v11 owner26 screens15: (was y 60: INCOMING began under the camera's dot: the status line stands under it)
  g.textAlign = 'center'; g.fillStyle = '#0c1018'; g.font = '700 240px "Rooms Cond"'; g.fillText(who, W / 2, 252);
  g.font = '700 84px "Rooms Cond"'; g.fillStyle = '#273247'; g.letterSpacing = ring ? '10px' : '5px'; g.fillText(ring ? 'CALLING' : 'NO ANSWER', W / 2 + 4, 428); g.letterSpacing = '0px';
  const cy = 512, ch = 226; g.fillStyle = ring ? '#121824' : '#ffffff'; g.beginPath(); g.roundRect(24, cy, W - 48, ch, 34); g.fill(); if (!ring) { g.strokeStyle = '#0c1018'; g.lineWidth = 8; g.stroke(); }
  g.fillStyle = ring ? '#f4f7fc' : '#0c1018'; g.textAlign = 'left'; g.font = '700 184px "Rooms Cond"'; g.fillText(String(n), 50, cy + ch / 2 + 8); const nw = g.measureText(String(n)).width;
  g.font = '700 80px "Rooms Cond"'; g.fillText('MISSED', 50 + nw + 24, cy + 72); g.fillText('CALLS', 50 + nw + 24, cy + 156);
  if (ring) { g.fillStyle = '#c23b33'; g.beginPath(); g.arc(W * 0.27, H - 150, 82, 0, 7); g.fill(); g.fillStyle = '#2f9a5c'; g.beginPath(); g.arc(W * 0.73, H - 150, 82, 0, 7); g.fill(); }
  else { g.fillStyle = '#39445a'; g.font = '500 44px "Rooms Mono"'; g.textAlign = 'center'; g.fillText('SLIDE TO CALL BACK', W / 2, H - 150); } };
/** A mug; a child's cup with two handles and a lid with a spout. */
export function mug(color = 0xe9e7df, full = 0x1a0f08) { const m = plain(color, 0.35, 0, { side: THREE.DoubleSide }), cup = lathe([[0, 0], [0.034, 0], [0.038, 0.006], [0.040, 0.09], [0.036, 0.09], [0.033, 0.012], [0, 0.012]], m), h = sh(new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 10, 20, Math.PI), m)); h.position.set(0.04, 0.047, 0); h.rotation.z = -Math.PI / 2; return group(cup, h, cyl(0.033, 0.033, 0.001, gloss(full, 0.05), [0, 0.07, 0])); }
export function sippy(color = 0x6fb7d9, lid = 0xf3e36a) { const m = plain(color, 0.4, 0, { transparent: true, opacity: 0.92 }), cup = lathe([[0, 0], [0.030, 0], [0.033, 0.005], [0.036, 0.075], [0, 0.075]], m), l = plain(lid, 0.45), g = group(cup, cyl(0.038, 0.037, 0.014, l, [0, 0.082, 0], [0, 0, 0], 28), cyl(0.008, 0.011, 0.02, l, [0.018, 0.098, 0], [0, 0, -0.25], 14));
  for (const s of [-1, 1]) { const h = sh(new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0055, 10, 20, Math.PI), l)); h.position.set(0, 0.045, s * 0.036); h.rotation.set(0, Math.PI / 2, s * -Math.PI / 2); g.add(h); } return g; }
/** A soft toy: a small bear that sits, a little worn, its head a little to one side, a ribbon round its neck. Origin under it; it faces +z. h = its height sitting. */
let furTex = null;
export function bear(h = 0.26, color = 0xa9794a) { const k = h / 0.26;
  if (!furTex) furTex = canvasTex(128, 128, (g, W) => { const im = g.createImageData(W, W), d = im.data; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const v = Math.round(255 * (0.5 * hash(x, y) + 0.5 * vnoise(x / 3, y / 3))), i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } g.putImageData(im, 0, 0); }, { srgb: false });
  const mk = (c, sheenColor) => { const b = furTex.clone(); b.wrapS = b.wrapT = THREE.RepeatWrapping; b.repeat.set(14, 14); b.needsUpdate = true; return new THREE.MeshPhysicalMaterial({ color: c, roughness: 1, bumpMap: b, bumpScale: 2.2, sheen: 0.9, sheenRoughness: 0.75, sheenColor: new THREE.Color(sheenColor) }); };
  const fur = mk(color, 0xe8c9a0), pale = mk(0xd9bf96, 0xfff0d8), dark = gloss(0x0c0907, 0.12), g = new THREE.Group();
  // the body: a pear; the head; the muzzle, the nose, the eyes; the ears
  g.add(lathe([[0, 0.005], [0.05, 0.004], [0.074, 0.03], [0.08, 0.07], [0.07, 0.115], [0.05, 0.15], [0.03, 0.165], [0, 0.17]], fur, 36), ball(0.06, fur, [0.004, 0.2, 0.01], [1.06, 0.94, 0.98]), ball(0.031, pale, [0.006, 0.186, 0.055], [1.1, 0.82, 0.85]), ball(0.009, dark, [0.006, 0.194, 0.082], [1.25, 0.8, 0.7], 12));
  g.add(tube([[0.006, 0.188, 0.083], [0.006, 0.178, 0.084]], 0.0012, plain(0x1a120c, 0.8), 4, 5));
  for (const s of [-1, 1]) { g.add(ball(0.025, fur, [s * 0.047, 0.25, 0.0], [1, 1, 0.5]), ball(0.015, pale, [s * 0.047, 0.25, 0.009], [1, 1, 0.4], 14), ball(0.0062, dark, [s * 0.022 + 0.004, 0.212, 0.062], [1, 1, 0.65], 10));
    // the arms hang forward and down; the legs stick out in front, their soles to the lens
    const arm = ball(0.024, fur, [s * 0.082, 0.1, 0.035], [0.9, 2.1, 0.9]); arm.rotation.set(0.55, 0, s * 0.42); g.add(arm, ball(0.02, pale, [s * 0.096, 0.058, 0.064], [0.9, 0.5, 0.9], 12));
    const leg = ball(0.03, fur, [s * 0.05, 0.032, 0.082], [0.95, 0.95, 2.0]); leg.rotation.y = s * 0.28; g.add(leg, ball(0.024, pale, [s * 0.067, 0.036, 0.137], [1, 1.05, 0.3], 14)); }
  // the ribbon: a band and a bow
  const rb = plain(0xa8322a, 0.6); g.add(sh(new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 8, 24), rb)).translateY(0.158).rotateX(Math.PI / 2 - 0.15), ball(0.011, rb, [0.004, 0.156, 0.04], [1, 1, 0.8], 10), ball(0.016, rb, [-0.018, 0.158, 0.04], [1.2, 0.8, 0.5], 10), ball(0.016, rb, [0.026, 0.158, 0.04], [1.2, 0.8, 0.5], 10));
  // v11 owner26 screens11: ITS FUR. (It was smooth: three balls of clay with a ribbon.) A plush of short strands stands on every furred part: each a thin cone on the surface, along
  // v11 owner26 screens11: its normal, combed a little downwards and never two alike; where it is worn (its belly, the top of its head) they are shorter and thinner on the ground.
  { g.updateMatrixWorld(true); const R = rng(Math.round(h * 1000) + 7), cone = new THREE.ConeGeometry(0.5, 1, 3, 1, true).translate(0, 0.5, 0), parts = g.children.filter(o => o.isMesh && (o.material === fur || o.material === pale));
    const area = parts.map(o => { o.geometry.computeBoundingSphere(); const sc = o.scale; return 4 * Math.PI * (o.geometry.boundingSphere.radius ** 2) * (sc.x * sc.y + sc.y * sc.z + sc.x * sc.z) / 3; }), total = area.reduce((a, b) => a + b, 0), N = 38000;
    const strands = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Nn = new THREE.Vector3(), Sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), nm = new THREE.Matrix3(), col = new THREE.Color(); let n = 0;
    parts.forEach((o, pi) => { const pos = o.geometry.attributes.position, nor = o.geometry.attributes.normal, idx = o.geometry.index, tris = idx ? idx.count / 3 : pos.count / 3, want = Math.round(N * area[pi] / total); nm.getNormalMatrix(o.matrix); const base = new THREE.Color(o.material.color);
      const A = new THREE.Vector3(), B = new THREE.Vector3(), Cc = new THREE.Vector3(), cum = new Float32Array(tris); let acc = 0; for (let t = 0; t < tris; t++) { const i0 = idx ? idx.getX(3 * t) : 3 * t, i1 = idx ? idx.getX(3 * t + 1) : 3 * t + 1, i2 = idx ? idx.getX(3 * t + 2) : 3 * t + 2; A.fromBufferAttribute(pos, i0).applyMatrix4(o.matrix); B.fromBufferAttribute(pos, i1).applyMatrix4(o.matrix); Cc.fromBufferAttribute(pos, i2).applyMatrix4(o.matrix); acc += B.sub(A).cross(Cc.sub(A)).length(); cum[t] = acc; }
      for (let k = 0; k < want && n < N; k++) { const r = R() * acc; let lo = 0, hi = tris - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; } const i0 = idx ? idx.getX(3 * lo) : 3 * lo, i1 = idx ? idx.getX(3 * lo + 1) : 3 * lo + 1, i2 = idx ? idx.getX(3 * lo + 2) : 3 * lo + 2; let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
        P.fromBufferAttribute(pos, i0).multiplyScalar(1 - u - v).addScaledVector(A.fromBufferAttribute(pos, i1), u).addScaledVector(B.fromBufferAttribute(pos, i2), v).applyMatrix4(o.matrix);
        Nn.fromBufferAttribute(nor, i0).applyMatrix3(nm).normalize(); const worn = clamp(1.3 * fbm(P.x * 60 + 3, P.y * 60 + P.z * 40) - 0.2), len = (0.0045 + 0.0055 * R()) * (0.45 + 0.55 * worn);
        Nn.x += 0.55 * (R() - 0.5); Nn.y += 0.55 * (R() - 0.5) - 0.35; Nn.z += 0.55 * (R() - 0.5); Nn.normalize(); Q.setFromUnitVectors(up, Nn); Sc.set(0.0011 + 0.0007 * R(), len, 0.0011 + 0.0007 * R()); M.compose(P, Q, Sc); strands.setMatrixAt(n, M); col.copy(base).multiplyScalar(0.7 + 0.55 * R()); strands.setColorAt(n, col); n++; } });
    strands.count = n; strands.castShadow = true; strands.receiveShadow = true; strands.frustumCulled = false; if (strands.instanceColor) strands.instanceColor.needsUpdate = true; g.add(strands); fur.color.multiplyScalar(0.72); pale.color.multiplyScalar(0.8); }
  g.rotation.z = 0.04; g.scale.setScalar(k); return g; }
/** A school bag set down on a floor: a soft pack that has slumped a little, a front pocket, zips with their pulls, a grab loop, two padded straps lying where they fell,
 *  a reflecting strip, a tag on a ring. Origin under it; its front to +z. */
export function schoolBag(color = 0x1b2f52) { const c = cloth(color, { scale: 0.003, bump: 0.8 }), d = cloth(0x0e1116, { scale: 0.003, bump: 0.6 }), zip = plain(0x8d9299, 0.35, 0.8), g = new THREE.Group();
  const soft = (w, h, dp, r, slump) => { const geo = new RoundedBoxGeometry(w, h, dp, 10, r), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = y / h + 0.5;
      const taper = 1 - 0.16 * v * v, belly = 1 + 0.22 * Math.exp(-(((v - 0.25) / 0.22) ** 2)), sag = 0.02 * Math.sin(v * 3.1) * Math.cos(x / w * 3.1);
      p.setXYZ(i, x * taper + sag, (v * (1 - 0.05 * slump * (1 - Math.abs(x / w) * 2))) * h, z * taper * belly + slump * 0.05 * v * v); } geo.computeVertexNormals(); return sh(new THREE.Mesh(geo, c)); };
  g.add(soft(0.30, 0.42, 0.16, 0.07, 1)); const pk = soft(0.23, 0.21, 0.05, 0.024, 0.3); pk.position.set(0, 0.035, 0.098); g.add(pk);
  g.add(tube([[-0.142, 0.22, 0.03], [-0.13, 0.33, 0.035], [-0.075, 0.405, 0.045], [0, 0.42, 0.05], [0.075, 0.405, 0.045], [0.13, 0.33, 0.035], [0.142, 0.22, 0.03]], 0.0032, zip, 48, 6), tube([[-0.1, 0.215, 0.127], [0, 0.224, 0.13], [0.1, 0.215, 0.127]], 0.0028, zip, 20, 6), box(0.007, 0.024, 0.003, zip, [0.132, 0.3, 0.04], [0, 0, 0.25]), box(0.007, 0.022, 0.003, zip, [0.085, 0.203, 0.131]));
  g.add(box(0.19, 0.012, 0.002, plain(0xc9ccd0, 0.25, 0.6), [0, 0.085, 0.127]), tube([[-0.035, 0.415, -0.02], [-0.03, 0.465, -0.03], [0.03, 0.465, -0.03], [0.035, 0.415, -0.02]], 0.007, d, 20, 6));
  g.add(sh(new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0012, 6, 16), zip)).translateX(-0.12).translateY(0.19).translateZ(0.09), box(0.03, 0.045, 0.003, plain(0xc23a2e, 0.5), [-0.125, 0.155, 0.095], [0.2, 0.3, 0.1], 0.001));
  for (const s of [-1, 1]) g.add(tube([[s * 0.08, 0.39, -0.07], [s * 0.1, 0.33, -0.115], [s * 0.115, 0.2, -0.125], [s * 0.13, 0.07, -0.13], [s * 0.17, 0.02, -0.2], [s * 0.2, 0.016, -0.3]], 0.017, d, 40, 8));
  return g; }
/** A school blazer hung over the back of a chair, as one hangs it: the chair's back inside it, its own back behind the chair, its fronts in front, its shoulders on the
 *  corners of the rail, its sleeves down the sides. w = the chair back's width, y = the height of its top rail. In the chair's frame: the chair faces +z. */
export function blazer(w = 0.42, y = 0.9, { color = 0x1a2233, len = 0.56, rake = 0.22 } = {}) {
  const c = cloth(color, { scale: 0.0026, bump: 0.5 }), lin = cloth(0x4a5068, { scale: 0.003, bump: 0.2, rough: 0.6 }), g = new THREE.Group(), hw = w / 2 + 0.05, T = 0.03;
  // a panel that hangs from the rail: u across, v down. side: -1 the back (behind the chair), +1 a front. x0..x1: its span across.
  const panel = (side, x0, x1, L, mat, seed) => { const nu = 26, nv = 36, geo = new THREE.PlaneGeometry(1, 1, nu, nv), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = 0.5 - p.getY(i), x = lerp(x0, x1, u), a = Math.abs(x) / hw;
      const slope = 0.05 * a * a, wave = 0.012 * Math.sin(x * 26 + seed) * v + 0.006 * Math.sin(x * 61 + seed * 2) * v * v, belly = 0.022 * Math.sin(Math.min(1, v * 1.2) * Math.PI);
      // (a front lies on the chair's back, which leans: it comes forward as it goes down; the jacket's own back hangs free behind)
      p.setXYZ(i, x * (1 - 0.05 * v), y + 0.012 - slope - v * L, side * (T / 2 + 0.008 + belly + wave) + (side > 0 ? rake * v * L + 0.012 : 0)); } geo.computeVertexNormals(); return sh(new THREE.Mesh(geo, mat)); };
  g.add(panel(-1, -hw, hw, len, c, 1), panel(1, -hw, -0.05, len * 0.94, c, 3), panel(1, 0.05, hw, len * 0.94, c, 5));
  // over the rail: the yoke that joins back and fronts, the collar rolled on it
  g.add(box(2 * hw, 0.024, T + 0.05, c, [0, y + 0.012, 0], [0, 0, 0], 0.012), sh(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 10, 28, Math.PI), c)).translateY(y + 0.014).translateZ(-0.01).rotateX(-Math.PI / 2 + 0.25).rotateZ(Math.PI));
  for (const s of [-1, 1]) { // shoulders, sleeves with their cuffs and three buttons, lapels, and the lining that shows inside the open fronts
    g.add(ball(0.05, c, [s * (hw - 0.012), y - 0.012, 0], [0.9, 0.62, 1.05], 20));
    const sl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.04, 0.56, 18, 14, true), c)); { const q = sl.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const yy = q.getY(i); q.setX(i, q.getX(i) * 0.7 + 0.01 * Math.sin(yy * 21 + s)); q.setZ(i, q.getZ(i) + 0.012 * Math.sin(yy * 9)); } sl.geometry.computeVertexNormals(); } sl.position.set(s * (hw + 0.022), y - 0.31, 0.004); sl.rotation.z = s * 0.045; g.add(sl);
    for (let k = 0; k < 3; k++) g.add(cyl(0.006, 0.006, 0.003, plain(0xb89a4a, 0.35, 0.8), [s * (hw + 0.022 + 0.033), y - 0.555 + k * 0.018, 0.012], [0, 0, Math.PI / 2], 10));
    const lp = box(0.055, 0.3, 0.006, c, [s * 0.075, y - 0.16, T / 2 + 0.052 + rake * 0.16], [0.06 - rake, 0, s * 0.16], 0.003); g.add(lp); }
  { const ln = plane(0.11, len * 0.8, lin, { pos: [0, y - len * 0.42, T / 2 + 0.014 + rake * len * 0.42], rot: [rake, 0, 0] }); g.add(ln); }
  for (const s of [-1, 1]) g.add(box(0.11, 0.03, 0.005, c, [s * 0.155, y - 0.4, T / 2 + 0.056 + rake * 0.4], [0.05 - rake, 0, 0], 0.002)); for (let k = 0; k < 2; k++) g.add(cyl(0.009, 0.009, 0.004, plain(0xb89a4a, 0.35, 0.8), [0.075, y - 0.3 - k * 0.09, T / 2 + 0.06 + rake * (0.3 + k * 0.09)], [Math.PI / 2, 0, 0], 12));
  const crest = canvasTex(128, 128, (q, W) => { q.fillStyle = '#1a2233'; q.fillRect(0, 0, W, W); q.fillStyle = '#c9a23a'; q.beginPath(); q.moveTo(24, 20); q.lineTo(104, 20); q.lineTo(104, 70); q.quadraticCurveTo(104, 108, 64, 118); q.quadraticCurveTo(24, 108, 24, 70); q.closePath(); q.fill(); q.strokeStyle = '#1a2233'; q.lineWidth = 9; q.lineJoin = 'miter'; q.beginPath(); q.moveTo(36, 62); q.lineTo(64, 44); q.lineTo(92, 62); q.stroke(); q.beginPath(); q.moveTo(36, 84); q.lineTo(64, 66); q.lineTo(92, 84); q.stroke(); });
  g.add(plane(0.05, 0.05, plain(0xffffff, 0.8, 0, { map: crest }), { pos: [0.14, y - 0.2, T / 2 + 0.062 + rake * 0.2], rot: [rake, 0, 0], uv01: true })); return g; }
/** A bed that has not been slept in: a divan, a mattress under a fitted sheet, a quilted duvet drawn up smooth with its top turned down, a plump pillow. Head at -z.
 *  Origin on the floor under its middle. */
let quiltTex = null;
export function madeBed({ w = 0.95, l = 1.95, h = 0.5, duvet = 0x7d8fa6, sheet = 0xe9e6dd, base = 0x5a5046, seed = 3 } = {}) {
  if (!quiltTex) quiltTex = canvasTex(256, 256, (g, W) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, W); g.strokeStyle = '#000'; g.lineWidth = 9; g.filter = 'blur(5px)'; for (let i = -W; i < 2 * W; i += W / 2) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + W, W); g.stroke(); g.beginPath(); g.moveTo(i + W, 0); g.lineTo(i, W); g.stroke(); } }, { srgb: false });
  const g = new THREE.Group(), qb = quiltTex.clone(); qb.wrapS = qb.wrapT = THREE.RepeatWrapping; qb.repeat.set(1 / 0.3, 1 / 0.3); qb.needsUpdate = true;
  const dv = new THREE.MeshPhysicalMaterial({ color: duvet, roughness: 0.92, bumpMap: qb, bumpScale: 6, side: THREE.DoubleSide }), st = cloth(sheet, { scale: 0.004, bump: 0.4 });
  g.add(box(w, h * 0.5, l, cloth(base, { scale: 0.006, bump: 0.5 }), [0, h * 0.25 + 0.04, 0], [0, 0, 0], 0.02), box(w + 0.02, h * 0.36, l + 0.01, st, [0, h * 0.68 + 0.04, 0], [0, 0, 0], 0.05));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(cyl(0.02, 0.016, 0.05, plain(0x2a2623, 0.5), [x * (w / 2 - 0.06), 0.025, z * (l / 2 - 0.06)]));
  const top = h * 0.86 + 0.04, nx = 70, nz = 120, drop = 0.26, L = l * 0.8, geo = new THREE.PlaneGeometry(w + 2 * drop, L, nx, nz); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), u = z / L + 0.5; let y = top + 0.04 + 0.016 * (fbm(x * 4 + seed, z * 3) - 0.5) + 0.007 * Math.sin(z * 15 + 2.5 * fbm(x * 3, z * 3 + seed)) + 0.01 * Math.sin(x * 11 + z * 4);
    // the turned-down top: a soft roll across the bed a hand's breadth below the pillow
    y += 0.03 * Math.exp(-(((u - 0.06) / 0.035) ** 2)) - 0.012 * Math.exp(-(((u - 0.0) / 0.03) ** 2));
    const over = Math.abs(x) - w / 2; let px = x; if (over > 0) { const a = Math.min(1, over / 0.08), fall = over * (0.94 + 0.06 * Math.sin(z * 8 + seed)); y -= a * fall + 0.03 * a; px = Math.sign(x) * (w / 2 + 0.035 * a + 0.014 * Math.sin(z * 6 + seed) * a); }
    p.setXYZ(i, px, y, z + l * 0.1); }
  { const uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); } geo.computeVertexNormals(); g.add(sh(new THREE.Mesh(geo, dv)));
  g.add(box(w + 0.03, 0.03, 0.2, st, [0, top + 0.03, -l * 0.3 + 0.1 - 0.12], [0.06, 0, 0], 0.015));
  const pg = new THREE.SphereGeometry(0.5, 40, 24), q = pg.attributes.position; for (let i = 0; i < q.count; i++) { let x = q.getX(i), y = q.getY(i), z = q.getZ(i); const k = Math.pow(Math.max(Math.abs(x), Math.abs(z)) * 2, 3); x *= 1 + 0.22 * (1 - k); z *= 1 + 0.22 * (1 - k); y *= (0.78 + 0.22 * (1 - k)); q.setXYZ(i, x * 0.66, y * 0.15, z * 0.4); } pg.computeVertexNormals();
  const pl = sh(new THREE.Mesh(pg, st)); pl.position.set(0, top + 0.085, -l / 2 + 0.26); pl.rotation.x = -0.12; g.add(pl); g.userData.top = top + 0.05; return g; }
/** A curtain on a rail: w wide, h high, hanging from y = top, its folds `folds`; sheer = a net curtain that the day comes through. */
export function curtain(w = 2, h = 2, top = 2.1, { folds = 5, color = 0x8a8c88, seed = 2, depth = 0.03, sheer = false, gather = 1 } = {}) { const g = new THREE.PlaneGeometry(w * gather, h, 140, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, depth * Math.sin(x / w * folds * 6.283 + 1.5 * Math.sin(x * 3 + seed)) * (0.6 + 0.4 * (0.5 - y / h))); } g.computeVertexNormals();
  const mat = sheer ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide, emissive: new THREE.Color(color), emissiveIntensity: 0.0 }) : cloth(color, { scale: 0.004, bump: 0.5, sheen: 0.4 });
  const m = sh(new THREE.Mesh(g, mat)); m.position.y = top - h / 2; if (sheer) m.castShadow = false; return group(m, cyl(0.011, 0.011, w * gather + 0.16, plain(0x8d8a80, 0.4, 0.6), [0, top + 0.015, 0], [0, 0, Math.PI / 2], 12)); }
/** A window on a wall (the wall's plane at z = 0, the room at +z): panes that show `sky` (a canvas drawing) at HDR level lit, a painted frame proud of the wall, glazing bars, a sill. */
export function windowUnit(w = 1.1, h = 1.2, { sky = null, lit = 1, nx = 2, ny = 2, frame = 0xe4e0d4 } = {}) {
  const fm = plain(frame, 0.45), g = new THREE.Group(), t = 0.06, skyTex = canvasTex(256, 256, sky || ((c, W) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, W); }));
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(skyTex, lit)); pane.position.z = 0.004; g.add(pane); g.userData.pane = pane;
  g.add(box(w + 2 * t, t, 0.05, fm, [0, h / 2 + t / 2, 0.025], [0, 0, 0], 0.006), box(w + 2 * t + 0.08, 0.035, 0.13, fm, [0, -h / 2 - 0.0175, 0.065], [0, 0, 0], 0.006), box(t, h, 0.05, fm, [-w / 2 - t / 2, 0, 0.025], [0, 0, 0], 0.006), box(t, h, 0.05, fm, [w / 2 + t / 2, 0, 0.025], [0, 0, 0], 0.006));
  for (let i = 1; i < nx; i++) g.add(box(0.034, h, 0.03, fm, [-w / 2 + i * w / nx, 0, 0.018])); for (let j = 1; j < ny; j++) g.add(box(w, 0.034, 0.03, fm, [0, -h / 2 + j * h / ny, 0.018]));
  g.add(box(0.03, 0.012, 0.03, plain(0x9a927e, 0.3, 0.9), [0, -h / 2 + 0.07, 0.045])); return g; }
/** What a window shows at night: a deep blue, a street lamp's glow low down, two lit windows across the way. */
export const nightSky = (seed = 3) => (g, W) => { const gr = g.createLinearGradient(0, 0, 0, W); gr.addColorStop(0, '#0a1326'); gr.addColorStop(0.7, '#122038'); gr.addColorStop(1, '#1a2238'); g.fillStyle = gr; g.fillRect(0, 0, W, W); const R = rng(seed);
  g.fillStyle = '#05070c'; g.fillRect(0, W * 0.62, W, W * 0.38); g.fillRect(W * 0.1, W * 0.44, W * 0.34, W * 0.3); g.fillRect(W * 0.6, W * 0.5, W * 0.3, W * 0.2);
  for (let i = 0; i < 3; i++) { g.fillStyle = `rgba(255,${180 + Math.floor(R() * 40)},110,${0.5 + 0.4 * R()})`; g.fillRect(W * (0.14 + 0.1 * i + 0.02 * R()), W * (0.5 + 0.06 * R()), 9, 12); }
  const lg = g.createRadialGradient(W * 0.78, W * 0.4, 2, W * 0.78, W * 0.4, 70); lg.addColorStop(0, 'rgba(255,190,110,0.95)'); lg.addColorStop(0.2, 'rgba(255,170,90,0.35)'); lg.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = lg; g.fillRect(0, 0, W, W); };
/** What a window shows in the morning: white, a little warmer low down, the dark of a hedge at its foot. */
export const daySky = (warm = 0.5) => (g, W) => { const gr = g.createLinearGradient(0, 0, 0, W); gr.addColorStop(0, '#e9f0ff'); gr.addColorStop(0.75, `rgb(255,${Math.round(246 - 20 * warm)},${Math.round(232 - 50 * warm)})`); gr.addColorStop(1, '#fff3de'); g.fillStyle = gr; g.fillRect(0, 0, W, W); g.fillStyle = 'rgba(70,90,70,0.55)'; g.beginPath(); g.moveTo(0, W); for (let x = 0; x <= W; x += 16) g.lineTo(x, W * (0.86 + 0.04 * Math.sin(x * 0.07) + 0.03 * Math.sin(x * 0.19))); g.lineTo(W, W); g.fill(); };
/** A panelled door in its frame, standing on the floor, facing +z; origin under its middle. ajar: radians it stands open (hinged at its left). */
export function door(w = 0.82, h = 2.02, { color = 0xd9d4c4, ajar = 0, handle = 1 } = {}) { const m = plain(color, 0.45), d = plain(0xcfcabb, 0.5), brass = plain(0xa8946a, 0.3, 0.9), leaf = group(box(w, h, 0.04, m, [w / 2, h / 2, 0]));
  for (const [y, hh] of [[0.5, 0.62], [1.42, 0.92]]) for (const x of [-0.19, 0.19]) leaf.add(box(0.28, hh, 0.012, d, [w / 2 + x, y, 0.022], [0, 0, 0], 0.004));
  leaf.add(cyl(0.011, 0.011, 0.11, brass, [w - 0.09 * handle, 1.0, 0.05], [0, 0, Math.PI / 2], 12), cyl(0.025, 0.025, 0.012, brass, [w - 0.05, 1.0, 0.03], [Math.PI / 2, 0, 0], 16)); leaf.position.x = -w / 2; leaf.rotation.y = -ajar;
  return group(leaf, box(w + 0.16, 0.08, 0.07, d, [0, h + 0.04, 0]), box(0.08, h, 0.07, d, [-w / 2 - 0.04, h / 2, 0]), box(0.08, h, 0.07, d, [w / 2 + 0.04, h / 2, 0])); }
/** A sheet of paper with a child's drawing on it (a house, a sun, three figures of sticks: no face is drawn), held by a magnet. */
export function drawing(seed = 1, s = 0.21) { const R = rng(seed), t = canvasTex(256, 360, (g, W, H) => { g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round'; const wob = (x, y) => [x + (R() - 0.5) * 5, y + (R() - 0.5) * 5];
    g.strokeStyle = '#e0a020'; g.lineWidth = 7; g.beginPath(); g.arc(196, 60, 26, 0, 7); g.stroke(); for (let a = 0; a < 8; a++) { g.beginPath(); g.moveTo(...wob(196 + 34 * Math.cos(a * 0.785), 60 + 34 * Math.sin(a * 0.785))); g.lineTo(...wob(196 + 50 * Math.cos(a * 0.785), 60 + 50 * Math.sin(a * 0.785))); g.stroke(); }
    g.strokeStyle = '#c0392b'; g.lineWidth = 6; g.beginPath(); g.moveTo(...wob(40, 190)); g.lineTo(...wob(40, 110)); g.lineTo(...wob(90, 66)); g.lineTo(...wob(140, 110)); g.lineTo(...wob(140, 190)); g.closePath(); g.stroke(); g.strokeRect(78, 148, 26, 42);
    g.strokeStyle = '#2f6fb0'; g.lineWidth = 5; [[60, 290, 34], [112, 284, 40], [164, 296, 24]].forEach(([x, y, hh]) => { g.beginPath(); g.arc(x, y - hh - 12, 11, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x, y - hh); g.lineTo(...wob(x, y)); g.moveTo(...wob(x - 14, y - hh + 12)); g.lineTo(...wob(x + 14, y - hh + 12)); g.moveTo(x, y); g.lineTo(...wob(x - 10, y + 20)); g.moveTo(x, y); g.lineTo(...wob(x + 10, y + 20)); g.stroke(); });
    g.strokeStyle = '#3c9a4a'; g.lineWidth = 8; g.beginPath(); g.moveTo(8, 330); for (let x = 8; x < W; x += 14) g.lineTo(x, 330 + (R() - 0.5) * 12); g.stroke(); });
  return group(plane(s, s * 1.4, plain(0xffffff, 0.85, 0, { map: t, side: THREE.DoubleSide }), { uv01: true }), cyl(0.011, 0.011, 0.006, plain([0xc0392b, 0x2f6fb0, 0xe0a020][seed % 3], 0.4), [0, s * 0.62, 0.003], [Math.PI / 2, 0, 0], 16)); }
/** A fridge: a tall white box with a rounded door, a handle, a seam between its two doors. Faces +z; origin on the floor under its middle. */
export function fridge(w = 0.6, h = 1.75, d = 0.62) { const m = gloss(0xe9e8e2, 0.3, { clearcoat: 0.4 }), g = group(box(w, h, d, m, [0, h / 2, 0], [0, 0, 0], 0.012), box(w - 0.01, h * 0.3 - 0.008, 0.03, m, [0, h - h * 0.15, d / 2 + 0.012], [0, 0, 0], 0.012), box(w - 0.01, h * 0.7 - 0.012, 0.03, m, [0, h * 0.35 - 0.004, d / 2 + 0.012], [0, 0, 0], 0.012));
  const st = plain(0xb9bcbf, 0.3, 0.9); g.add(box(0.022, 0.22, 0.03, st, [-w / 2 + 0.06, h * 0.72 + 0.16, d / 2 + 0.045], [0, 0, 0], 0.008), box(0.022, 0.42, 0.03, st, [-w / 2 + 0.06, h * 0.5, d / 2 + 0.045], [0, 0, 0], 0.008)); g.userData.front = d / 2 + 0.028; return g; }
/** A run of kitchen units along a wall: base cupboards with doors and a worktop of length len (its back at z = 0, running along x from its middle), wall cupboards over them if `upper`. */
export async function units(len = 2.4, { doors = 0xdedbd0, top = 'lacquered_cherry_wood', topTint = 0x8c8078, topRough = null, h = 0.9, d = 0.6, upper = true, upperLen = len, upperX = 0, handles = 0x8f9296, sink = null } = {}) {
  const g = new THREE.Group(), dm = plain(doors, 0.5), tm = await pbr(top, { tint: topTint }); if (topRough !== null) { tm.roughnessMap = null; tm.roughness = topRough; }
  const hm = plain(handles, 0.3, 0.9), n = Math.round(len / 0.6), dw = len / n;
  g.add(box(len, h - 0.14, d - 0.04, plain(0xcfccbf, 0.6), [0, 0.1 + (h - 0.14) / 2, d / 2 - 0.02]), box(len, 0.1, d - 0.1, plain(0x25221f, 0.7), [0, 0.05, d / 2 - 0.05]), box(len + 0.02, 0.04, d + 0.02, tm, [0, h - 0.02, d / 2]));
  for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * dw; g.add(box(dw - 0.008, h - 0.17, 0.02, dm, [x, 0.1 + (h - 0.17) / 2 + 0.005, d - 0.03], [0, 0, 0], 0.004), box(0.012, 0.11, 0.022, hm, [x + (i % 2 ? -1 : 1) * (dw / 2 - 0.05), h - 0.2, d - 0.012], [0, 0, 0], 0.004)); }
  if (upper) { const n2 = Math.round(upperLen / 0.6), w2 = upperLen / n2; g.add(box(upperLen, 0.66, 0.31, plain(0xcfccbf, 0.6), [upperX, 1.45 + 0.33, 0.155])); for (let i = 0; i < n2; i++) { const x = upperX - upperLen / 2 + (i + 0.5) * w2; g.add(box(w2 - 0.008, 0.65, 0.02, dm, [x, 1.45 + 0.33, 0.32], [0, 0, 0], 0.004), box(0.012, 0.11, 0.022, hm, [x + (i % 2 ? -1 : 1) * (w2 / 2 - 0.05), 1.53, 0.338], [0, 0, 0], 0.004)); } }
  if (sink !== null) { const st = plain(0xb4b8bc, 0.28, 0.95); g.add(box(0.5, 0.012, 0.4, st, [sink, h + 0.004, d / 2], [0, 0, 0], 0.004), box(0.42, 0.01, 0.32, plain(0x4a4d51, 0.4, 0.9), [sink, h + 0.011, d / 2]), cyl(0.012, 0.012, 0.22, st, [sink, h + 0.12, 0.1]), tube([[sink, h + 0.22, 0.1], [sink, h + 0.27, 0.12], [sink, h + 0.27, 0.2], [sink, h + 0.24, 0.24]], 0.011, st, 20, 10)); }
  g.userData.top = h; return g; }
/** A plain kitchen table: a top on four square legs and a rail. Origin on the floor under its middle. mat: its wood. */
export function table(w, d, mat, { h = 0.74, leg = 0.05, top = 0.028 } = {}) { const g = group(box(w, top, d, mat, [0, h - top / 2, 0], [0, 0, 0], 0.006)); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(leg, h - top, leg, mat, [x * (w / 2 - 0.07), (h - top) / 2, z * (d / 2 - 0.07)]));
  g.add(box(w - 0.19, 0.08, 0.02, mat, [0, h - top - 0.04, d / 2 - 0.08]), box(w - 0.19, 0.08, 0.02, mat, [0, h - top - 0.04, -d / 2 + 0.08]), box(0.02, 0.08, d - 0.19, mat, [w / 2 - 0.08, h - top - 0.04, 0]), box(0.02, 0.08, d - 0.19, mat, [-w / 2 + 0.08, h - top - 0.04, 0])); g.userData.top = h; return g; }
/** A printed sheet lying flat (a newspaper folded, a letter): draw(g, W, H) paints it. Origin under its middle. */
export function printed(w, d, draw, thick = 0.008) { const t = canvasTex(512, Math.round(512 * d / w), (g, W, H) => { g.fillStyle = '#e4dfd0'; g.fillRect(0, 0, W, H); draw(g, W, H); }); const top = plane(w, d, plain(0xffffff, 0.9, 0, { map: t }), { pos: [0, thick + 0.0004, 0], rot: [-Math.PI / 2, 0, 0], uv01: true }); return group(box(w, thick, d, plain(0xd9d4c4, 0.9), [0, thick / 2, 0], [0, 0, 0], 0.002), top); }
/** A pendant lamp's light: where a shade hangs, a warm lamp under it. */
/** A panel radiator under a window (its back at z = 0); a light switch; a socket; a picture in a frame (its back at z = 0). */
export function radiator(w = 1.0, h = 0.55) { const m = gloss(0xe2dfd4, 0.4, { clearcoat: 0.3 }), g = group(box(w, h, 0.03, m, [0, 0.14 + h / 2, 0.07], [0, 0, 0], 0.01)); for (let x = -w / 2 + 0.05; x < w / 2; x += 0.05) g.add(box(0.016, h - 0.06, 0.014, m, [x, 0.14 + h / 2, 0.09], [0, 0, 0], 0.006)); g.add(cyl(0.011, 0.011, 0.16, plain(0xb9bcbf, 0.3, 0.9), [w / 2 + 0.02, 0.08, 0.05]), cyl(0.011, 0.011, 0.16, plain(0xb9bcbf, 0.3, 0.9), [-w / 2 - 0.02, 0.08, 0.05])); return g; }
export function switchPlate() { const m = plain(0xe9e6dc, 0.4); return group(box(0.085, 0.085, 0.012, m, [0, 0, 0.006], [0, 0, 0], 0.004), box(0.022, 0.036, 0.008, m, [0, 0.003, 0.014], [0.25, 0, 0], 0.003)); }
export function picture(w = 0.5, h = 0.38, seed = 1, frame = 0x2a2018) { const R = rng(seed), t = canvasTex(256, 192, (g, W, H) => { const a = ['#c9c2a8', '#8fa4a8', '#b8a488'][seed % 3], gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, a); gr.addColorStop(0.5 + 0.1 * R(), '#d9d2bc'); gr.addColorStop(0.62, '#5c6a58'); gr.addColorStop(1, '#3a4438'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(40,50,40,0.7)'; g.beginPath(); g.moveTo(0, H * 0.62); for (let x = 0; x <= W; x += 8) g.lineTo(x, H * (0.56 + 0.06 * Math.sin(x * 0.03 + seed) + 0.03 * R())); g.lineTo(W, H); g.lineTo(0, H); g.fill(); });
  return group(box(w, h, 0.025, plain(frame, 0.4), [0, 0, 0.0125]), plane(w - 0.09, h - 0.09, plain(0xffffff, 0.9, 0, { map: t }), { pos: [0, 0, 0.026], uv01: true })); }
/** Letters that have come through a door and lie where they fell: n envelopes, some with a window, one with a red band. Origin on the floor under the heap. */
export function post(n = 9, seed = 2, spread = 0.2) { const R = rng(seed), g = new THREE.Group(); for (let i = 0; i < n; i++) { const w = 0.22 * (0.8 + 0.3 * R()), d = 0.11 * (0.9 + 0.3 * R()), red = i === n - 2, t = canvasTex(256, 128, (c, W, H) => { c.fillStyle = red ? '#f2ede0' : ['#f4f1e8', '#e9e2cc', '#f7f5ef'][i % 3]; c.fillRect(0, 0, W, H); if (red) { c.fillStyle = '#b3261e'; c.fillRect(0, 0, W, 26); } c.fillStyle = '#c9cfd6'; if (i % 2) c.fillRect(30, 56, 110, 44); c.fillStyle = '#3a3832'; for (let k = 0; k < 3; k++) c.fillRect(38, 64 + k * 11, 70 - k * 14, 4); c.fillStyle = '#8c6a5a'; c.fillRect(W - 46, 14 + (red ? 22 : 0), 30, 36); });
    const e = plane(w, d, plain(0xffffff, 0.85, 0, { map: t, side: THREE.DoubleSide }), { uv01: true }); e.rotation.set(-Math.PI / 2 + (R() - 0.5) * 0.08, 0, R() * 6.28); e.position.set((R() - 0.5) * 2 * spread, 0.003 + i * 0.0018, (R() - 0.5) * 2 * spread * 0.7); g.add(e); } return g; }
/** A pair of slippers left side by side: a sole, a soft upper open at the heel. Origin on the floor between them; toes to -z. */
export function slippers(color = 0x5a3a30) { const c = cloth(color, { scale: 0.005, bump: 1.2 }), sole = plain(0x1c1611, 0.9), g = new THREE.Group(); for (const s of [-1, 1]) { const one = group(box(0.095, 0.014, 0.265, sole, [0, 0.007, 0], [0, 0, 0], 0.007), ball(0.05, c, [0, 0.03, -0.05], [0.98, 0.6, 1.62], 26), box(0.083, 0.006, 0.13, cloth(0x9a8062, { scale: 0.003, bump: 1.6, sheen: 0.5 }), [0, 0.017, 0.066], [0, 0, 0], 0.003), sh(new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.007, 8, 20, Math.PI), c)).translateY(0.022).translateZ(0.022)); one.position.set(s * 0.062, 0, s * 0.012); one.rotation.y = s * 0.09; g.add(one); } return g; }
/** A small rug or a mat: a rounded slab of cloth with a border. */
export function rug(w, d, color = 0x7a6a58, border = 0x4a4038) { return group(box(w, 0.008, d, cloth(border, { scale: 0.01, bump: 1 }), [0, 0.004, 0], [0, 0, 0], 0.003), box(w - 0.08, 0.009, d - 0.08, cloth(color, { scale: 0.01, bump: 1.2 }), [0, 0.0048, 0], [0, 0, 0], 0.003)); }
/** A home terminal: the film's own kind of screen (the library's small set), with a keyboard. screen(g, W, H) draws what is on it (white on black). */
export async function homeTerminal(screen, lit = 2.2) { const scr = canvasTex(640, 480, (g, W, H) => { g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H); screen(g, W, H); }), tv = await prop('television_02', { screen: glow(scr, lit, 0xdfe9ff) }), kb = await prop('classic_laptop', { parts: 'classic_laptop', base: true }); kb.scale.setScalar(0.62); kb.position.set(0, 0, 0.34); return group(tv, kb); }
/** A coat on a hook (seen from in front): it hangs by its loop, its shoulders slumped to each side of the hook, its front closed by buttons, its sleeves down
 *  its sides. Its back at z = 0; the hook at (0, y). small: a child's, with a hood. */
export function coatOnHook(y = 1.5, { color = 0xb23a2e, small = false } = {}) { const k = small ? 0.6 : 1, c = cloth(color, { scale: 0.004, bump: 0.8 }), g = new THREE.Group(), L = 0.86 * k, n = 34, geo = new THREE.PlaneGeometry(1, 1, n, n), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = 0.5 - p.getY(i), a = Math.abs(u), wd = (0.17 + 0.05 * Math.min(1, v * 6) + 0.035 * v) * k, sl = 0.07 * a * a * (1 - 0.6 * v) * k;
    p.setXYZ(i, u * wd + 0.006 * Math.sin(v * 15 + u * 3), y - 0.035 * k - v * L - sl, 0.03 + 0.05 * k * Math.cos(u * 1.45) * (0.45 + 0.55 * Math.min(1, v * 3)) + 0.008 * Math.sin(u * 9 + v * 6) * v); }
  geo.computeVertexNormals(); g.add(sh(new THREE.Mesh(geo, c)));
  g.add(cyl(0.006, 0.006, 0.05, plain(0x3a3a3a, 0.4, 0.8), [0, y + 0.005, 0.03], [Math.PI / 2, 0, 0], 8), box(0.05, 0.05, 0.008, plain(0x3a3a3a, 0.4, 0.8), [0, y + 0.01, 0.004]));
  // the front's edge and its buttons; the collar, or the hood fallen back
  g.add(box(0.012 * k, L * 0.9, 0.004, c, [0.004, y - 0.06 * k - L * 0.47, 0.086 * k + 0.004], [0, 0, 0], 0.002)); for (let i = 0; i < 4; i++) g.add(cyl(0.011 * k, 0.011 * k, 0.004, plain(small ? 0xf2e9d0 : 0x1a1a1a, 0.4), [-0.022 * k, y - (0.16 + i * 0.16) * k, 0.084 * k + 0.004 - 0.004 * i * 0], [Math.PI / 2, 0, 0], 12));
  if (small) g.add(ball(0.085 * k, c, [0, y - 0.05 * k, 0.05], [1.25, 1.0, 0.55])); else g.add(sh(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.022, 10, 24, Math.PI), c)).translateY(y - 0.035).translateZ(0.05).rotateZ(Math.PI));
  for (const s of [-1, 1]) { const sl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.05 * k, 0.042 * k, 0.6 * k, 16, 10, true), c)); { const q = sl.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const yy = q.getY(i); q.setZ(i, q.getZ(i) * 0.55); q.setX(i, q.getX(i) + 0.008 * Math.sin(yy * 17 + s)); } sl.geometry.computeVertexNormals(); }
    sl.position.set(s * 0.225 * k, y - 0.4 * k, 0.045); sl.rotation.z = s * 0.06; g.add(sl); } return g; }
/** A wall calendar: a month of squares, some crossed out, one ringed. */
export function calendar(seed = 4, s = 0.3) { const R = rng(seed), t = canvasTex(256, 340, (g, W, H) => { g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f5f8a'; g.fillRect(0, 0, W, 84); g.fillStyle = '#f4f1e8'; g.font = '700 54px "Rooms Cond"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NOVEMBER', W / 2, 44); g.strokeStyle = '#8c8a82'; g.lineWidth = 1.5; g.fillStyle = '#3a3832'; g.font = '500 17px "Rooms Mono"';
    for (let d = 0; d < 30; d++) { const c = (d + 6) % 7, r = Math.floor((d + 6) / 7), x = 10 + c * 34, y = 96 + r * 46; g.strokeRect(x, y, 34, 46); g.fillText(String(d + 1), x + 17, y + 13); if (d < 21) { g.strokeStyle = '#555'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + 7, y + 22); g.lineTo(x + 27, y + 40); g.moveTo(x + 27, y + 22); g.lineTo(x + 7, y + 40); g.stroke(); g.strokeStyle = '#8c8a82'; g.lineWidth = 1.5; } if (d === 24) { g.strokeStyle = '#c0392b'; g.lineWidth = 4; g.beginPath(); g.ellipse(x + 17, y + 26, 15, 18, 0, 0, 7); g.stroke(); g.strokeStyle = '#8c8a82'; g.lineWidth = 1.5; } } });
  return plane(s * 0.75, s, plain(0xffffff, 0.85, 0, { map: t }), { uv01: true }); }

