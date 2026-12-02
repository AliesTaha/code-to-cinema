// vault.js: cold storage. A narrow dark store far from the hall: two rows of steel bays, one dormant android standing in each,
//   strip lamps along the ceiling that barely reach the floor, a small amber tag lamp on every bay, cold mist.
//   stagger (metres): the lamps hang alternately left and right of the middle line by this much (0 = down the middle).
//   hangers: the front rail of each row hangs from the ceiling on rods instead of standing on posts, so the stored units are seen whole from the aisle.
//   deadTags: bays (slot numbers) whose amber tag lamp is out altogether (black: a lamp that is dead by chance still shows as a faint ember in this exposure).
//   "Candidate weights move to cold storage (kept 90 days)" is where the film ends.
// Usage: const vault = createVault({ origin: [0, 0, 300], bays: 18 }); scene.add(vault.group);
//        vault.slots -> [{ position: [x, 0, z], rotationY }] where the dormant androids stand (world space); vault.lights -> cold SpotLights for the haze
//        vault.update(t, ctx) each sub-frame (lamp flicker; pure function of t).
// Local frame: the aisle runs along -Z from the origin; the camera stands at about z = +3 looking down it. Metres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const h1 = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
function noiseTex(size, seed, lo, hi) {      // tiling value-noise roughness / bump map
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let v = 0, a = 0.5, f = 4; for (let o = 0; o < 5; o++) { const X = x / size * f, Y = y / size * f, xi = Math.floor(X), yi = Math.floor(Y), fx = X - xi, fy = Y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const r = (i, j) => h1(((xi + i) % f) * 73 + ((yi + j) % f) * 9173 + o * 311 + seed * 17); v += a * ((r(0, 0) * (1 - sx) + r(1, 0) * sx) * (1 - sy) + (r(0, 1) * (1 - sx) + r(1, 1) * sx) * sy); a *= 0.5; f *= 2; }
    const k = Math.round(255 * (lo + (hi - lo) * v)), i = (y * size + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export function createVault({ origin = [0, 0, 300], bays = 18, pitch = 1.15, aisle = 1.55, seed = 3, stagger = 0, hangers = false, deadTags = [] } = {}) {
  const group = new THREE.Group(); group.position.set(...origin); const L = bays * pitch + 4, H = 3.3;
  const rough = noiseTex(256, seed, 0.25, 0.75), rough2 = noiseTex(256, seed + 5, 0.35, 0.9);
  // floor: dark sealed concrete with a wet-looking film, so the strip lamps streak in it
  rough.repeat.set(6, L / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * aisle + 3.4, L + 10), new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.34, roughnessMap: rough, metalness: 0, envMapIntensity: 0.3 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -L / 2 + 4); floor.receiveShadow = true; group.add(floor);
  // walls and ceiling: unlit concrete that only shows where a lamp grazes it
  rough2.repeat.set(L / 3, 1.2);
  const wallM = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.9, roughnessMap: rough2, bumpMap: rough2, bumpScale: 0.6 });
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(L + 10, H), wallM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * (aisle + 1.55), H / 2, -L / 2 + 4); w.receiveShadow = true; group.add(w); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * aisle + 3.4, L + 10), wallM); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -L / 2 + 4); group.add(ceil);
  const end = new THREE.Mesh(new THREE.PlaneGeometry(2 * aisle + 3.4, H), wallM); end.position.set(0, H / 2, -L + 1.5); group.add(end);
  // steel bays: posts, a top rail, a back panel and a foot plate per bay, on both sides
  const steel = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.48, metalness: 0.85, envMapIntensity: 0.5 }), panelM = new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.7, metalness: 0.4 });
  const postG = new RoundedBoxGeometry(0.06, 2.35, 0.06, 2, 0.008), railG = new RoundedBoxGeometry(0.045, 0.045, pitch, 2, 0.006), panelG = new THREE.BoxGeometry(0.02, 2.1, pitch - 0.08), footG = new RoundedBoxGeometry(0.72, 0.035, pitch - 0.1, 2, 0.008);
  const n = bays * 2, posts = new THREE.InstancedMesh(postG, steel, n * 2 + 4), rails = new THREE.InstancedMesh(railG, steel, n * 2), panels = new THREE.InstancedMesh(panelG, panelM, n), feet = new THREE.InstancedMesh(footG, steel, n);
  const tagG = new THREE.BoxGeometry(0.012, 0.012, 0.03), tags = new THREE.InstancedMesh(tagG, new THREE.MeshBasicMaterial({ color: 0xffffff }), n); tags.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  const m = new THREE.Matrix4(), slots = []; let ip = 0, ir = 0, k = 0; const col = new THREE.Color();
  // the front post of a bay: a post from the floor, or (hangers) a rod from the ceiling down to the front rail, so that nothing stands in front of the stored units
  const hangS = new THREE.Vector3(0.6, (H - 2.33) / 2.35, 0.6), hangQ = new THREE.Quaternion(), front = (x, z) => hangers ? new THREE.Matrix4().compose(new THREE.Vector3(x, (H + 2.33) / 2, z), hangQ, hangS) : new THREE.Matrix4().makeTranslation(x, 1.175, z);
  for (const s of [-1, 1]) for (let b = 0; b < bays; b++) { const z = -1.2 - b * pitch, x = s * (aisle + 0.42);
    for (const dz of [-pitch / 2]) { posts.setMatrixAt(ip++, front(s * (aisle + 0.06), z + dz)); posts.setMatrixAt(ip++, m.makeTranslation(s * (aisle + 0.8), 1.175, z + dz)); }
    rails.setMatrixAt(ir++, m.makeTranslation(s * (aisle + 0.06), 2.33, z)); rails.setMatrixAt(ir++, m.makeTranslation(s * (aisle + 0.8), 2.33, z));
    panels.setMatrixAt(k, m.makeTranslation(s * (aisle + 0.84), 1.1, z)); feet.setMatrixAt(k, m.makeTranslation(x, 0.018, z));
    tags.setMatrixAt(k, m.makeTranslation(s * (aisle + 0.035), 2.2, z - pitch / 2 + 0.06)); const off = deadTags.includes(k), dead = off || h1(k * 7 + seed) < 0.12, lv = off ? 0 : dead ? 0.05 : 2.2 + 2.6 * h1(k * 13 + seed); col.setRGB(1.0 * lv, 0.46 * lv, 0.14 * lv); tags.setColorAt(k, col);
    slots.push({ position: [origin[0] + x, origin[1] + 0.036, origin[2] + z], rotationY: s < 0 ? Math.PI / 2 : -Math.PI / 2, side: s, bay: b }); k++; }
  for (const s of [-1, 1]) { posts.setMatrixAt(ip++, front(s * (aisle + 0.06), -1.2 - bays * pitch + pitch / 2)); posts.setMatrixAt(ip++, m.makeTranslation(s * (aisle + 0.8), 1.175, -1.2 - bays * pitch + pitch / 2)); }
  posts.count = ip; for (const o of [posts, rails, panels, feet]) { o.castShadow = o.receiveShadow = true; group.add(o); } group.add(tags);
  // strip lamps down the middle: a visible cold tube and a real light under each
  const lights = [], tubes = [], tubeG = new THREE.CylinderGeometry(0.018, 0.018, 1.2, 12), housingG = new RoundedBoxGeometry(0.16, 0.05, 1.32, 2, 0.01), nl = Math.max(2, Math.round(bays * pitch / 5.2));
  for (let i = 0; i < nl; i++) { const z = -2.2 - i * 5.2, x = (i % 2 ? 1 : -1) * stagger; const tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 12, 16) }), tube = new THREE.Mesh(tubeG, tm); tube.rotation.x = Math.PI / 2; tube.position.set(x, H - 0.09, z); group.add(tube);
    const hs = new THREE.Mesh(housingG, steel); hs.position.set(x, H - 0.04, z); group.add(hs);
    const sp = new THREE.SpotLight(0xbfdcff, 150, 9, 1.05, 0.9, 2); sp.position.set(x, H - 0.12, z); sp.target.position.set(x, 0, z); sp.castShadow = false; group.add(sp, sp.target); lights.push(sp); tubes.push({ tm, sp, seed: i * 31 + seed, base: 150 }); }
  // (steadyUntil: no tube dips before that time, so a dip cannot land inside the shot's fade-in)
  const flick = (t, s, steady) => { const a = Math.sin(t * 2.1 + s) * Math.sin(t * 0.37 + s * 1.7), b = !steady && h1(Math.floor(t * 14) * 31 + s) < 0.035 ? 0.35 : 1; return (0.86 + 0.14 * a) * b; };
  const api = { group, slots, lights, origin, steadyUntil: -1e9, update(t) { for (const u of tubes) { const f = flick(t, u.seed, t < api.steadyUntil) * (u.seed % 62 === 31 + seed ? 0.5 : 1); u.sp.intensity = u.base * f; u.tm.color.setRGB(9 * f, 12 * f, 16 * f); } } };
  return api;
}
