// shaft.js: the cold-storage shaft. The "cliff" of this world: the vault of src/world/vault.js stood on end. A concrete well 18 m by 26 m
//   with no floor that can be seen: steel racks on its two long walls, tier under tier, one dormant unit standing in every bay under its
//   small amber tag lamp, going down into mist further than the light reaches (forty tiers before the mist takes them). A steel gangway
//   comes out of a door in the end wall and stops in the air in the middle of the well: wet bar grating, a hand rail that stops where the
//   gangway stops, a chain that used to close the end hanging unhooked from its last post, amber foot lamps on the rail posts. One cold
//   lamp box hangs high over the left side of the well: the only light from above. Metres, Y up. Everything is a pure function of time.
//
//   import { createShaft, SHAFT } from '/src/world/shaft.js';
//   const shaft = await createShaft(engine, { origin: [-300, 0, 0] });      // builds its own haze (shaft.fog) and leaves engine.volumetric as it found it
//   scene.add(shaft.group); await shaft.addUnits(rig0);                     // rig0 = the loaded X Bot rig (assets/characters/pose.js loadAndroid): the dormant crowd
//   engine.onFrame    = t => { ...; shaft.frame(t, { hide: [the androids' roots] }); };      // once per frame, last: the reflection capture (made once)
//   engine.onSubframe = (ts, ctx) => { ...pose the camera...; shaft.update(ts, ctx); };      // every sub-frame, AFTER the camera is posed (the crowd sorts itself by the lens)
//   engine.volumetric = shaft.fog;                                          // while a shot of this place plays
//   shaft.setActive(false);                                                 // when the film is somewhere else: hidden, lights at zero, the scene's own environment back
//
// Local frame (shaft.group.position = origin). The gangway's deck is y = 0 and runs along -Z: the door is at z = +12, the deck ends at z = 0, in the air.
//   x = -9 and x = +9  the long walls with the racks (a tier every 2.6 m: decks at y = -1.3 + 2.6 k, k = -46 .. +5; 21 bays of 1.15 m to a tier and a side)
//   z = -14            the far end wall (bare concrete, pipes, a caged ladder, level numbers); z = +12 the door wall
//   y = +17.6          the soffit; the lamp box hangs at SHAFT.key = (-4.6, 17.0, -1.5), well to the left of the gangway: never over anybody's head
//   the mist: thin at the gangway (extinction 0.006 / m), 0.075 / m at y = -104 and below
//
// createShaft(engine, opts) -> {
//   group, origin, world(p) / local(p) (local <-> world points), anchors (WORLD: end [0,0,0], door, key, probe), plan (= SHAFT),
//   lights: { key (SpotLight, shadows), door (SpotLight, shadows), foot[6] (PointLights), fill (HemisphereLight) },
//   params,          live levels: key (cd), keyHaze, door (cd), doorHaze, foot (cd), footHaze, fill, slot (radiance of the lamp box), tag (gain of the tag lamps),
//                    tagLight (radiance of the patch of light each tag throws on its own unit), unitShell (the stored units' enamel, linear rgb), env (environment intensity), keySize [x, z] (m, half size of the lamp
//                    box as a light source: every sub-frame it shines from another point of itself), fog { density, heightFalloff, base (local y), ambient, ... }
//   fog,             a VolumetricFog of this place's own (src/fx/volumetric.js)
//   units,           the dormant crowd (src/char/crowd.js) once addUnits() has run; unitSlots -> [{ position (world), rotationY, tier, side, bay }]
//   addUnits(rig0, { lookMod, pose }),  update(t, ctx),  frame(t, { hide }),  setActive(on),  dispose()
// }
// opts: origin [-300, 0, 0], seed 11, draft false (2048 shadow map, cheaper haze), down 46 / up 5 (tiers below / above the gangway), k {} (overrides of params).
// ctx.rand dims used: 36, 37 (the lamp box), 38 (the door light); the crowd uses 18 as in the vault.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VolumetricFog } from '/src/fx/volumetric.js';

export const SHAFT = { hw: 9, zFar: -14, zDoor: 12, ceil: 17.6, bottom: -152, tier: 2.6, tier0: -1.3, pitch: 1.15, bays: 21, farBays: 13, rack: 0.95, gang: { hw: 1.0, len: 12 },
  key: [-4.6, 17.0, -1.5], door: { hw: 0.62, h: 2.3 }, mist: -104 };
const TAU = Math.PI * 2, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4(), IDQ = new THREE.Quaternion();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const h1 = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- geometry helpers: everything gets box-projected UVs in metres, so one texture scale serves every part ----------------------------------------
function metreUV(geo, m = null) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m);
  const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)), x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (ay > 0.72) { uv[i * 2] = x; uv[i * 2 + 1] = z; } else if (ax >= az) { uv[i * 2] = z; uv[i * 2 + 1] = y; } else { uv[i * 2] = x; uv[i * 2 + 1] = y; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g;
}
const box = (w, h, d, x, y, z, r = 0) => metreUV(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), M4().makeTranslation(x, y, z));
function bar(a, b, r, seg = 10) { const A = V3(...a), B = V3(...b), d = B.clone().sub(A);
  return metreUV(new THREE.CylinderGeometry(r, r, d.length(), seg, 1), M4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1))); }
const merge = list => mergeGeometries(list.flat().filter(Boolean), false);
function instanced(geo, mat, mats, { cast = true, receive = true } = {}) { const m = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); return m; }
const TS = (x, y, z, sx = 1, sy = 1, sz = 1) => M4().compose(V3(x, y, z), IDQ, V3(sx, sy, sz));

// ---- textures ---------------------------------------------------------------------------------------------------------------------------------------
const loader = new THREE.TextureLoader();
function loadSet(id, size, aniso = 8) {      // a Poly Haven set of assets/textures: base colour (sRGB), OpenGL normal, ARM (AO, roughness, metal). size = metres per tile
  const flat = { diff: [120, 118, 114, 255], nor_gl: [128, 128, 255, 255], arm: [255, 200, 0, 255] };
  const one = (kind, srgb) => loader.loadAsync(`/assets/textures/${id}/${id}_${kind}_2k.jpg`).catch(() => { console.warn(`shaft: texture ${id}_${kind} missing`); const t = new THREE.DataTexture(new Uint8Array(flat[kind]), 1, 1); t.needsUpdate = true; return t; })
    .then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.repeat.set(1 / size, 1 / size); return t; });
  return Promise.all([one('diff', true), one('nor_gl', false), one('arm', false)]).then(([map, normalMap, arm]) => ({ map, normalMap, arm }));
}
function valueNoise(seed, n = 64) { const r = mulberry(seed), g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => { x = ((x % n) + n) % n; y = ((y % n) + n) % n; const x0 = Math.floor(x), y0 = Math.floor(y), x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; let fx = x - x0, fy = y - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(g[y0 * n + x0], g[y0 * n + x1], fx), lerp(g[y1 * n + x0], g[y1 * n + x1], fx), fy); }; }
let fontReady = null;
const stencilFont = () => fontReady || (fontReady = (async () => { try { const f = new FontFace('ShaftStencil', 'url(/assets/fonts/BarlowCondensed-Bold.ttf)'); await f.load(); document.fonts.add(f); return 'ShaftStencil'; } catch (e) { return 'Arial Narrow'; } })());
// v11 uhd: the stencilled lettering (the shaft's and the way out's) follows the frame
// (the import stands here, by its first use, and not with the others at the top: every builder adds its imports there, and two insertions at one place do not merge)
import { UHD } from '../engine/uhd.js';
/** Sprayed stencil lettering on a transparent canvas (the method of src/world/cell.js): bridges through every glyph, the paint thin where the wall was rough.
 *  cells: [{ text, x, y, size (px), track }] centred on (x, y). */
export function stencilCanvas(font, w, h, cells, { ink = '#cfc8ae', seed = 3, wear = 1 } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  // v11 uhd: the same stencil on a canvas q times finer: everything below is drawn in the w x h units it was written in
  if (UHD.q > 1) { cv.width = UHD.px(w, 4096); cv.height = Math.round(h * cv.width / w); g.scale(cv.width / w, cv.height / h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; }
  for (const c of cells) { g.font = `700 ${c.size}px ${font}`; const chars = [...c.text], adv = c.size * (c.track ?? 0.56); let cx = c.x - adv * (chars.length - 1) / 2;
    for (const ch of chars) { if (ch !== ' ') { g.fillText(ch, cx, c.y); const bw = Math.max(2, c.size * 0.045); g.clearRect(cx - bw / 2, c.y - c.size * 0.62, bw, c.size * 1.24); } cx += adv; } }
  // v11 uhd: (on the finer canvas the wear is laid per finer pixel, at the same places of the lettering; the lines after this block are the 1080 path, untouched)
  if (cv.width !== w) { const W2 = cv.width, H2 = cv.height, kx = w / W2, ky = h / H2, im2 = g.getImageData(0, 0, W2, H2), d2 = im2.data, m1 = valueNoise(seed), m2 = valueNoise(seed + 1), m3 = valueNoise(seed + 2), s2 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
    for (let Y = 0; Y < H2; Y++) for (let X = 0; X < W2; X++) { const i = (Y * W2 + X) * 4; if (!d2[i + 3]) continue; const x = X * kx, y = Y * ky;
      const n = m1(x / 31, y / 6.5) * 0.5 + m2(x / 3.3, y / 3.3) * 0.3 + m3(x / 90, y / 70) * 0.2; d2[i + 3] = Math.round(d2[i + 3] * lerp(1, 0.2 + 0.8 * s2(0.34, 0.56, n), wear)); }
    g.putImageData(im2, 0, 0); return cv; }
  const im = g.getImageData(0, 0, w, h), d = im.data, n1 = valueNoise(seed), n2 = valueNoise(seed + 1), n3 = valueNoise(seed + 2), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (!d[i + 3]) continue;
    const n = n1(x / 31, y / 6.5) * 0.5 + n2(x / 3.3, y / 3.3) * 0.3 + n3(x / 90, y / 70) * 0.2; d[i + 3] = Math.round(d[i + 3] * lerp(1, 0.2 + 0.8 * ss(0.34, 0.56, n), wear)); }
  g.putImageData(im, 0, 0); return cv;
}
const canvasTex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function hazardTexture(seed = 5) {      // worn amber and black chevrons for the nosing at the gangway's end (1 m of nosing = the canvas width)
  const w = 512, h = 64, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), n1 = valueNoise(seed), n2 = valueNoise(seed + 3);
  g.fillStyle = '#17150f'; g.fillRect(0, 0, w, h); g.fillStyle = '#b98a1c'; for (let x = -h; x < w + h; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 32 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill(); }
  const im = g.getImageData(0, 0, w, h), d = im.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, n = 0.6 * n1(x / 23, y / 9) + 0.4 * n2(x / 4, y / 4), k = n > 0.62 ? 0.25 : 0.72 + 0.4 * (n - 0.5);
    d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
  g.putImageData(im, 0, 0); const t = canvasTex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 7); return t;
}

/** The small geometry kit of this file, for the other place of the ending (src/world/out.js): boxes and bars with UVs in metres, merged meshes, instancing, texture sets, noise. */
export const KIT = { metreUV, box, bar, merge, instanced, TS, loadSet, valueNoise, canvasTex, stencilFont, h1, mulberry };

export async function createShaft(engine, opts = {}) {
  const o = { origin: [-300, 0, 0], seed: 11, draft: false, down: 46, up: 5, k: {}, ...opts }, t00 = performance.now(), { scene, renderer } = engine, S = SHAFT, G = S.gang;
  const group = new THREE.Group(); group.name = 'shaft'; group.position.set(...o.origin);
  const world = p => [p[0] + o.origin[0], p[1] + o.origin[1], p[2] + o.origin[2]], local = p => [p[0] - o.origin[0], p[1] - o.origin[1], p[2] - o.origin[2]];
  const P = { key: 5200, keyHaze: 1.0, door: 260, doorHaze: 0.5, foot: 5, footHaze: 0.6, fill: 0.05, fillGround: [0.008, 0.006, 0.004], slot: 1, tag: 1, tagLight: 70, unitShell: [0.30, 0.32, 0.36], env: 1.0, keySize: [0.45, 1.6],
    fog: { density: 0.075, heightFalloff: 0.0243, base: S.mist, albedo: [0.80, 0.88, 1.0], anisotropy: 0.45, ambient: [0.05, 0.075, 0.11], noiseScale: 0.07, noiseStrength: 0.55, noiseAspect: 1.4, wind: [0.03, 0.16, 0.05], steps: o.draft ? 8 : 12, maxDistance: 190, resolutionScale: o.draft ? 0.5 : 1 }, ...o.k };
  if (o.k && o.k.fog) P.fog = { ...P.fog, ...o.k.fog };
  const [cw, cf, plate, font] = await Promise.all([loadSet('concrete_layers_02', 2), loadSet('concrete', 4), loadSet('metal_plate_02', 2), stencilFont()]);

  // ---- materials (the vault's own values: src/world/vault.js) ---------------------------------------------------------------------------------
  const M = {
    wall: new THREE.MeshStandardMaterial({ map: cw.map, normalMap: cw.normalMap, roughnessMap: cw.arm, aoMap: cw.arm, roughness: 1, metalness: 0, color: new THREE.Color(0.42, 0.45, 0.50) }),
    rib: new THREE.MeshStandardMaterial({ map: cf.map, normalMap: cf.normalMap, roughnessMap: cf.arm, aoMap: cf.arm, roughness: 1, metalness: 0, color: new THREE.Color(0.46, 0.49, 0.54) }),
    steel: new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.48, metalness: 0.85 }),
    plate: new THREE.MeshStandardMaterial({ map: plate.map, normalMap: plate.normalMap, roughnessMap: plate.arm, metalnessMap: plate.arm, roughness: 0.62, metalness: 1, color: new THREE.Color(0.75, 0.80, 0.88) }),
    wet: new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.2, metalness: 0.92 }),      // the grating and the rails: steel under a film of water
    panel: new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.7, metalness: 0.4 }),
    paint: new THREE.MeshStandardMaterial({ map: hazardTexture(o.seed), roughness: 0.5, metalness: 0.2 }),
    tag: new THREE.MeshBasicMaterial({ color: 0xffffff }), slot: new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 12, 16) }), dead: new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.4, metalness: 0 }),
    lens: new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.0, 0.8) }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 6.2, 7.4) }),
  };
  M.plate.normalScale.set(0.8, 0.8);
  const add = (geo, mat, { cast = true, receive = true, name = '' } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.name = name; group.add(m); return m; };

  // ---- the well: four walls, piers, the soffit; no floor ------------------------------------------------------------------------------------------
  const Y0 = S.bottom, Y1 = S.ceil, Hh = Y1 - Y0, yc = (Y0 + Y1) / 2, zc = (S.zFar + S.zDoor) / 2, Lz = S.zDoor - S.zFar, D = S.door;
  const conc = [], ribbed = [];
  for (const s of [-1, 1]) conc.push(box(0.3, Hh, Lz + 0.6, s * (S.hw + 0.15), yc, zc));                                                // the long walls
  ribbed.push(box(2 * S.hw + 0.6, Hh, 0.3, 0, yc, S.zFar - 0.15));                                                                      // the far wall
  ribbed.push(box(2 * S.hw + 0.6, -Y0 - 0.3, 0.3, 0, (Y0 - 0.3) / 2, S.zDoor + 0.15), box(S.hw - D.hw + 0.3, Y1 + 0.3, 0.3, -(S.hw + D.hw + 0.3) / 2, (Y1 - 0.3) / 2, S.zDoor + 0.15),
    box(S.hw - D.hw + 0.3, Y1 + 0.3, 0.3, (S.hw + D.hw + 0.3) / 2, (Y1 - 0.3) / 2, S.zDoor + 0.15), box(2 * D.hw, Y1 - D.h, 0.3, 0, (Y1 + D.h) / 2, S.zDoor + 0.15));      // the door wall round its opening
  for (const sx of [-1, 1]) for (const z of [S.zFar + 0.3, S.zDoor - 0.3]) conc.push(box(0.6, Hh, 0.6, sx * (S.hw - 0.3), yc, z));    // corner piers
  for (let y = S.tier0 - 0.6; y > Y0; y -= S.tier * 4) { conc.push(box(2 * S.hw - 1.2, 0.5, 0.34, 0, y, S.zFar + 0.17)); conc.push(box(2 * S.hw - 1.2, 0.5, 0.3, 0, y, S.zDoor - 0.15)); }      // ring beams every fourth tier
  conc.push(box(2 * S.hw, 0.3, Lz, 0, Y1 + 0.15, zc)); for (let z = S.zFar + 2.2; z < S.zDoor; z += 4.33) conc.push(box(2 * S.hw, 0.7, 0.45, 0, Y1 - 0.35, z));      // the soffit and its beams
  // the corridor behind the door: a lit box, seen through the doorway
  const cz0 = S.zDoor + 0.3, cz1 = cz0 + 3.2, chw = 1.15, ch = 2.62;
  conc.push(box(0.2, ch, cz1 - cz0, -chw - 0.1, ch / 2, (cz0 + cz1) / 2), box(0.2, ch, cz1 - cz0, chw + 0.1, ch / 2, (cz0 + cz1) / 2), box(2 * chw + 0.4, 0.2, cz1 - cz0, 0, ch + 0.1, (cz0 + cz1) / 2), box(2 * chw + 0.4, ch, 0.2, 0, ch / 2, cz1 + 0.1), box(2 * chw + 0.4, 0.3, cz1 - cz0 + 0.3, 0, -0.15, (cz0 + cz1) / 2 - 0.15));
  add(merge(conc), M.wall, { name: 'walls' }); add(merge(ribbed), M.rib, { name: 'end-walls' });
  add(box(1.5, 0.03, 0.22, 0, ch - 0.02, cz0 + 1.3), M.glow, { cast: false, receive: false, name: 'corridor-lamp' });

  // ---- the racks: decks and their edge beams (merged), posts, foot plates and tag lamps (instanced) ----------------------------------------------
  const tiers = []; for (let k = -o.down; k <= o.up; k++) tiers.push(k);
  const deckY = k => S.tier0 + S.tier * k, bayZ = b => S.zFar + (Lz - S.bays * S.pitch) / 2 + (b + 0.5) * S.pitch, rackL = S.bays * S.pitch + 0.5;
  const decks = [], postM = [], footM = [], tagM = [], tagC = [], slots = [], col = new THREE.Color();
  for (const k of tiers) for (const s of [-1, 1]) { const y = deckY(k);
    decks.push(box(S.rack, 0.05, rackL, s * (S.hw - S.rack / 2), y - 0.025, zc), box(0.07, 0.17, rackL, s * (S.hw - S.rack + 0.035), y - 0.085, zc), box(0.05, 0.05, rackL, s * (S.hw - 0.05), y + 0.05, zc));
    for (let j = 0; j <= S.bays; j += 3) postM.push(TS(s * (S.hw - S.rack + 0.06), y + (S.tier - 0.17) / 2, bayZ(j) - S.pitch / 2, 0.05, S.tier - 0.17, 0.05));
    for (let b = 0; b < S.bays; b++) { const id = slots.length, z = bayZ(b); footM.push(TS(s * (S.hw - 0.48), y + 0.0175, z, 0.72, 0.035, S.pitch - 0.12));
      tagM.push(TS(s * (S.hw - S.rack - 0.004), y + S.tier - 0.1, z - 0.4, 0.012, 0.016, 0.036));
      const dead = h1(id * 7 + o.seed) < 0.12, lv = dead ? 0.05 : 2.2 + 2.6 * h1(id * 13 + o.seed); tagC.push(lv, 0.46 * lv, 0.14 * lv);
      slots.push({ position: world([s * (S.hw - 0.48), y + 0.036, z]), rotationY: s < 0 ? Math.PI / 2 : -Math.PI / 2, tier: k, side: s, bay: b }); } }
  for (const s of [-1, 1]) decks.push(box(0.07, 0.17, rackL, s * (S.hw - S.rack + 0.035), deckY(o.up + 1) - 0.085, zc));      // the beam that carries the top tier's tags
  // the far wall carries the same racks between the two side rows (S.farBays bays to a tier): the well is lined on three sides; only the door wall is bare
  const farL = S.farBays * S.pitch, bayX = b => -farL / 2 + (b + 0.5) * S.pitch, zR = S.zFar + S.rack;
  for (const k of tiers) { const y = deckY(k);
    decks.push(box(farL + 0.3, 0.05, S.rack, 0, y - 0.025, S.zFar + S.rack / 2), box(farL + 0.3, 0.17, 0.07, 0, y - 0.085, zR - 0.035), box(farL + 0.3, 0.05, 0.05, 0, y + 0.05, S.zFar + 0.05));
    for (let j = 0; j <= S.farBays; j += 3) postM.push(TS(bayX(j) - S.pitch / 2, y + (S.tier - 0.17) / 2, zR - 0.06, 0.05, S.tier - 0.17, 0.05));
    for (let b = 0; b < S.farBays; b++) { const id = slots.length, x = bayX(b); footM.push(TS(x, y + 0.0175, S.zFar + 0.48, S.pitch - 0.12, 0.035, 0.72));
      tagM.push(TS(x - 0.4, y + S.tier - 0.1, zR + 0.004, 0.036, 0.016, 0.012));
      const dead = h1(id * 7 + o.seed) < 0.12, lv = dead ? 0.05 : 2.2 + 2.6 * h1(id * 13 + o.seed); tagC.push(lv, 0.46 * lv, 0.14 * lv);
      slots.push({ position: world([x, y + 0.036, S.zFar + 0.48]), rotationY: 0, tier: k, side: 0, bay: b }); } }
  decks.push(box(farL + 0.3, 0.17, 0.07, 0, deckY(o.up + 1) - 0.085, zR - 0.035));
  add(merge(decks), M.plate, { name: 'rack-decks' });
  const unit = new THREE.BoxGeometry(1, 1, 1); group.add(instanced(unit, M.steel, postM), instanced(unit, M.steel, footM, { cast: false }));
  const tags = instanced(new THREE.BoxGeometry(1, 1, 1), M.tag, tagM, { cast: false, receive: false }); tags.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(tagC), 3); tags.name = 'tags'; group.add(tags);

  // ---- the far wall: pipes, a caged ladder, the level numbers --------------------------------------------------------------------------------------
  const pipes = [], zf = S.zFar, zd = S.zDoor;
  for (const [x, r, z] of [[-7.2, 0.11, zd - 0.2], [-6.85, 0.065, zd - 0.14], [-3.4, 0.12, zd - 0.2], [3.3, 0.08, zd - 0.15], [3.55, 0.08, zd - 0.15], [6.9, 0.05, zd - 0.1]]) pipes.push(bar([x, Y0, z], [x, Y1, z], r, 12));
  const lx = -5.3, lz = zd - 0.2; pipes.push(box(0.05, Hh - 4, 0.05, lx - 0.25, yc - 2, lz), box(0.05, Hh - 4, 0.05, lx + 0.25, yc - 2, lz));
  for (const a of [-0.9, 0, 0.9]) pipes.push(box(0.035, Hh - 4, 0.006, lx + 0.4 * Math.sin(a), yc - 2, lz - 0.4 * Math.cos(a) + 0.02));
  add(merge(pipes), M.steel, { name: 'pipes' });
  const rungM = [], hoopM = [], clampM = [], qz = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), Math.PI / 2), qx = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), -Math.PI / 2);
  for (let y = Y0 + 1; y < Y1 - 4; y += 0.3) rungM.push(M4().compose(V3(lx, y, lz), qz, V3(1, 1, 1)));
  for (let y = Y0 + 1; y < Y1 - 4; y += 0.9) hoopM.push(M4().compose(V3(lx, y, lz), qx, V3(1, 1, 1)));
  for (let y = Y0 + 1.3; y < Y1; y += S.tier) for (const [x, z] of [[-7.1, zd - 0.1], [-3.4, zd - 0.1], [3.42, zd - 0.07]]) clampM.push(TS(x, y, z, 0.42, 0.05, 0.16));
  group.add(instanced(new THREE.CylinderGeometry(0.011, 0.011, 0.5, 6), M.steel, rungM, { cast: false }), instanced(new THREE.TorusGeometry(0.4, 0.012, 5, 14, Math.PI), M.steel, hoopM, { cast: false }), instanced(unit, M.steel, clampM, { cast: false }));
  // level numbers: one atlas, one mesh. The gangway is level 00; the tiers under it count down the wall.
  { const cols = 8, rows = Math.ceil(tiers.length / cols), cw2 = 256, chh = 128, cells = tiers.map((k, i) => ({ text: k <= 0 ? String(-k).padStart(2, '0') : '+' + k, x: (i % cols + 0.5) * cw2, y: (Math.floor(i / cols) + 0.5) * chh, size: 104, track: 0.5 }));
    const tex = canvasTex(stencilCanvas(font, cols * cw2, rows * chh, cells, { seed: o.seed, wear: 0.9 })), pos = [], uv = [], nor = [];
    const quad = (cx, cy, z, w, h, nz, i) => { const u0 = (i % cols) / cols, u1 = u0 + 1 / cols, v1 = 1 - Math.floor(i / cols) / rows, v0 = v1 - 1 / rows, sx = nz > 0 ? 1 : -1;
      const c = [[cx - sx * w / 2, cy - h / 2, u0, v0], [cx + sx * w / 2, cy - h / 2, u1, v0], [cx + sx * w / 2, cy + h / 2, u1, v1], [cx - sx * w / 2, cy + h / 2, u0, v1]];
      for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(c[j][0], c[j][1], z); uv.push(c[j][2], c[j][3]); nor.push(0, 0, nz); } };
    tiers.forEach((k, i) => { const y = deckY(k) + 1.3; quad(5.0, y, zd - 0.004, 1.5, 0.75, -1, i); quad(-7.9, y, zd - 0.004, 1.5, 0.75, -1, i); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    add(g, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.85, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false, name: 'levels' }); }

  // ---- the door wall: frame, the leaf slid aside, the stencil over the door ------------------------------------------------------------------------
  const frame = [box(0.1, D.h + 0.1, 0.4, -D.hw - 0.05, (D.h + 0.1) / 2, zd + 0.1, 0.008), box(0.1, D.h + 0.1, 0.4, D.hw + 0.05, (D.h + 0.1) / 2, zd + 0.1, 0.008), box(2 * D.hw + 0.2, 0.1, 0.4, 0, D.h + 0.05, zd + 0.1, 0.008),
    box(3.1, 0.08, 0.09, 0.95, D.h + 0.2, zd - 0.06, 0.006), box(1.34, D.h + 0.04, 0.07, 1.42, (D.h + 0.04) / 2 + 0.03, zd - 0.06, 0.012)];
  for (const y of [0.5, 1.2, 1.9]) frame.push(box(1.2, 0.05, 0.02, 1.42, y, zd - 0.105));
  add(merge(frame), M.plate, { name: 'door' });
  { const cv = stencilCanvas(font, 2048, 512, [{ text: 'COLD STORAGE', x: 1024, y: 190, size: 300, track: 0.5 }, { text: 'HELD UNITS   RETENTION 90 DAYS', x: 1024, y: 420, size: 96, track: 0.56 }], { seed: o.seed + 4, wear: 0.8 });
    const m = add(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshStandardMaterial({ map: canvasTex(cv), transparent: true, roughness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false, name: 'stencil' });
    m.position.set(0, 3.25, zd - 0.004); m.rotation.y = Math.PI; }

  // ---- the gangway ---------------------------------------------------------------------------------------------------------------------------------
  const st = [], wetG = [], RX = G.hw + 0.03;
  for (const s of [-1, 1]) { st.push(box(0.08, 0.24, G.len, s * (G.hw + 0.04), -0.12, G.len / 2, 0.006), box(0.14, 0.012, G.len, s * (G.hw + 0.04), -0.246, G.len / 2), box(0.006, 0.1, G.len - 0.1, s * (G.hw - 0.003), 0.05, G.len / 2 + 0.05)); }
  for (let z = 0.75; z < G.len; z += 1.5) { st.push(box(2 * G.hw, 0.11, 0.06, 0, -0.085, z)); if (z + 1.5 < G.len) for (const s of [-1, 1]) st.push(bar([s * G.hw, -0.2, z], [-s * G.hw, -0.2, z + 1.5], 0.008, 6)); }
  for (const s of [-1, 1]) for (const z of [1.2, 7.2]) { st.push(bar([s * (G.hw + 0.12), -0.12, z], [s * (G.hw + 0.12), Y1, z], 0.013, 8), bar([s * (G.hw + 0.12), 2.3, z], [s * (G.hw + 0.12), 2.56, z], 0.027, 8), box(0.1, 0.1, 0.02, s * (G.hw + 0.1), -0.12, z)); }      // the rods it hangs from
  add(merge(st), M.plate, { name: 'gangway-steel' });
  const nose = add(box(2 * G.hw + 0.16, 0.06, 0.14, 0, -0.03, 0.07, 0.004), M.paint, { name: 'nosing' });
  // bar grating: bearing bars across, 6 mm at 20 mm, 25 mm deep; rods along, every 100 mm; a solid frame every 1.5 m
  const barM = [], rodM = []; for (let z = 0.15; z < G.len - 0.01; z += 0.02) barM.push(TS(0, -0.0125, z, 2 * G.hw - 0.012, 0.025, 0.006));
  for (let x = -G.hw + 0.05; x < G.hw; x += 0.1) rodM.push(TS(x, -0.004, G.len / 2 + 0.07, 0.006, 0.006, G.len - 0.16));
  for (let z = 1.5; z < G.len; z += 1.5) rodM.push(TS(0, -0.0125, z, 2 * G.hw - 0.012, 0.025, 0.03));
  group.add(instanced(unit, M.wet, barM), instanced(unit, M.wet, rodM));
  // the hand rail: posts, a top rail and a knee rail that end with the deck; the chain that closed the end hangs from the left post
  const posts = []; for (let i = 0; i <= 10; i++) posts.push(0.06 + i * (G.len - 0.5 - 0.06) / 10);
  for (const s of [-1, 1]) { for (const z of posts) wetG.push(bar([s * RX, 0, z], [s * RX, 1.08, z], 0.021), box(0.1, 0.008, 0.1, s * RX, 0.004, z));
    wetG.push(bar([s * RX, 1.08, posts[0] - 0.02], [s * RX, 1.08, posts[10] + 0.02], 0.021), bar([s * RX, 0.56, posts[0]], [s * RX, 0.56, posts[10]], 0.015), metreUV(new THREE.SphereGeometry(0.0215, 10, 8), M4().makeTranslation(s * RX, 1.08, posts[0] - 0.02)));
    wetG.push(metreUV(new THREE.TorusGeometry(0.016, 0.004, 6, 12), M4().compose(V3(s * (RX - 0.03), 0.98, posts[0]), new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), Math.PI / 2), V3(1, 1, 1)))); }
  add(merge(wetG), M.wet, { name: 'rail' });
  const linkG = new THREE.TorusGeometry(0.0125, 0.0032, 6, 12), links = 38, chain = new THREE.InstancedMesh(linkG, M.wet, links); chain.castShadow = true; chain.name = 'chain'; group.add(chain);
  const _lq = new THREE.Quaternion(), _lq2 = new THREE.Quaternion(), _le = new THREE.Euler();
  const hangChain = t => { const sw = 0.012 * Math.sin(t * 1.7) + 0.006 * Math.sin(t * 2.9 + 1); for (let i = 0; i < links; i++) { const d = 0.021 * (i + 0.5), a = sw * (d / 0.8);
      _lq.setFromEuler(_le.set(a, i % 2 ? Math.PI / 2 : 0, 0)); chain.setMatrixAt(i, M4().compose(V3(-(RX - 0.03), 0.965 - d * Math.cos(a), posts[0] + d * Math.sin(a) * 1.0), _lq, V3(1, 1, 1))); } chain.instanceMatrix.needsUpdate = true; };
  hangChain(0);
  // foot lamps on six posts: an amber lens low on the inside of the post, a small real light under it
  const foot = [], housings = [], lenses = [];
  for (const s of [-1, 1]) for (const i of [2, 5, 8]) { const z = posts[i]; housings.push(box(0.06, 0.075, 0.1, s * (RX - 0.045), 0.3, z, 0.008)); lenses.push(box(0.008, 0.035, 0.07, s * (RX - 0.078), 0.292, z));
    const l = new THREE.PointLight(0xffa24a, P.foot, 3.8, 2); l.position.set(s * (RX - 0.12), 0.27, z); l.castShadow = false; group.add(l); foot.push(l); }
  add(merge(housings), M.steel, { name: 'foot-housings' }); add(merge(lenses), M.lens, { cast: false, receive: false, name: 'foot-lenses' });

  // ---- the lamp box over the left of the well, and a dead one over the right -----------------------------------------------------------------------
  const K = S.key, boxes = [box(1.35, 0.26, 4.1, K[0], K[1] + 0.15, K[2], 0.02), box(1.35, 0.26, 4.1, 4.6, K[1] + 0.15, 4.5, 0.02)];
  for (const [x, z] of [[K[0], K[2]], [4.6, 4.5]]) for (const dx of [-0.55, 0.55]) for (const dz of [-1.8, 1.8]) boxes.push(bar([x + dx, K[1] + 0.2, z + dz], [x + dx, Y1, z + dz], 0.01, 6));
  add(merge(boxes), M.steel, { name: 'lamp-boxes' });
  const slotMesh = add(box(1.1, 0.02, 3.8, K[0], K[1] + 0.012, K[2]), M.slot, { cast: false, receive: false, name: 'lamp' }); add(box(1.1, 0.02, 3.8, 4.6, K[1] + 0.012, 4.5), M.dead, { cast: false, name: 'lamp-dead' });

  // ---- lights -----------------------------------------------------------------------------------------------------------------------------------------
  const key = new THREE.SpotLight(0xbfdcff, P.key, 0, 0.62, 0.9, 2); key.position.set(K[0], K[1] - 0.05, K[2]); key.target.position.set(0.6, 0, 0.3); key.castShadow = true;      // its core falls on the end of the gangway; the walls get its edge
  key.shadow.mapSize.set(o.draft ? 2048 : 4096, o.draft ? 2048 : 4096); key.shadow.camera.near = 8; key.shadow.camera.far = 190; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; group.add(key, key.target);
  const door = new THREE.SpotLight(0xdde8ff, P.door, 0, 0.21, 0.7, 2); door.position.set(0, 2.2, zd + 1.9); door.target.position.set(0, 0.9, 3); door.castShadow = true;
  door.shadow.mapSize.set(o.draft ? 1024 : 2048, o.draft ? 1024 : 2048); door.shadow.camera.near = 0.5; door.shadow.camera.far = 24; door.shadow.bias = -0.0008; door.shadow.normalBias = 0.02; group.add(door, door.target);
  const fill = new THREE.HemisphereLight(0x9fb8d8, 0x16120e, P.fill); group.add(fill);
  const keyHome = key.position.clone(), doorHome = door.position.clone();
  // v11 r3 end3: (where the door's lamp is aimed and where the six foot lamps hang, as built: two set-ups of the ending move them, see update)
  const doorAim = door.target.position.toArray(), footHome = foot.map(l => l.position.toArray());
  const keep = engine.volumetric, fog = new VolumetricFog(engine, { steps: P.fog.steps, resolutionScale: P.fog.resolutionScale }); engine.volumetric = keep;      // (the haze installs itself when it is made: what was there is put back)
  const haze = { key: fog.addLight(key, { scale: P.keyHaze, shadows: true }), door: fog.addLight(door, { scale: P.doorHaze, shadows: true }), foot: [1, 4].map(i => fog.addLight(foot[i], { scale: P.footHaze, shadows: false })) };

  // ---- the reflection capture (static: made once, the first time frame() is called) ----------------------------------------------------------------
  const pm = new THREE.PMREMGenerator(renderer), cubeRT = new THREE.WebGLCubeRenderTarget(o.draft ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cubeCam = new THREE.CubeCamera(0.1, 220, cubeRT);
  const probeAt = [0, 1.55, 1.2]; let envRT = null, savedEnv, savedEnvI = 1, active = true, units = null, unitsLook = null;
  // (the capture is made at the levels the place was built with, whatever shot happens to be rendered first: a frame must not depend on what was rendered before it)
  const P0 = JSON.parse(JSON.stringify(P));
  const _lodCam = new THREE.PerspectiveCamera(90, 1, 0.1, 300);

  const api = {
    group, origin: o.origin.slice(), plan: S, world, local, params: P, fog, materials: M, lights: { key, door, foot, fill }, haze, unitSlots: slots, units: null, tags, chain, nose,
    anchors: { end: world([0, 0, 0]), door: world([0, 0, zd]), key: world(K), probe: world(probeAt) },
    /** The dormant units: one in every bay, in the vault's own dormant pose and look (film.js makes the vault's crowd the same way). rig0 = the loaded X Bot rig. */
    async addUnits(rig0, { lookMod = null, pose = null, crowdMod = null, lodMod = null } = {}) {
      lookMod = lookMod || await import('/src/char/androidlook.js'); pose = pose || await import('/assets/characters/pose.js'); crowdMod = crowdMod || await import('/src/char/crowd.js'); lodMod = lodMod || await import('/src/char/lod.js');
      // v11 jaw jawwell: the stored are people, each in a cradle, and the well has a black (src/world/shaftunits.js makes the crowd and dresses the place; api.dress is its
      // handle). ?k={"well":0} gives the well as it was: everything below this line.
      { const W = await import('./shaftunits.js'); if (W.WELL.on) { units = await W.dressWell(api, rig0, { lookMod, pose, crowdMod, lodMod, KIT, scene, engine, setLook: l => { unitsLook = l; } }); units.object.visible = active; api.units = units; return units; } }
      const cl = lookMod.androidCrowdLook({ brightness: 0, screen: { centre: [0, 2.44, 0.47], halfRight: [0.05, 0, 0], halfUp: [0, -0.011, 0.017], intensity: P.tagLight, tint: '#ffa050', diffuse: 1 } }); if (cl.prepare) cl.prepare(rig0.root);
      if (cl.uniforms.uAndShell) cl.uniforms.uAndShell.value.setRGB(...P.unitShell);      // years in the cold: the stored units are grey beside a live one
      const bake = [{ name: 'dormant', duration: 2, frames: 2, pose: () => rig0.apply(pose.standingPose({ look: [0, 0.9, 1.2], lean: 5, hunch: 0.45 })) }];
      const lods = [{ source: await lodMod.makeLOD(rig0.root, 0.25), below: 0.6 }, { source: await lodMod.makeLOD(rig0.root, 0.06), below: 0.14 }, { source: await lodMod.makeLOD(rig0.root, 0.02), below: 0.04 }];
      units = await crowdMod.createCrowd({ source: rig0.root, bake, instances: slots.map((sl, i) => ({ position: sl.position, rotationY: sl.rotationY, scale: 1, loop: 0, offset: 0, speed: 0, seed: 1900 + i * 7 })), lods, material: cl.material, materialPatch: cl.patch, castShadow: false });
      units.look = unitsLook = cl; rig0.reset(); units.object.name = 'shaft-units'; units.object.visible = active; scene.add(units.object); api.units = units; return units; },
    /** Every sub-frame, after the camera is posed. */
    update(t, ctx) {
      const on = active ? 1 : 0; key.intensity = P.key * on; door.intensity = P.door * on; fill.intensity = P.fill * on; fill.groundColor.setRGB(...P.fillGround); for (const l of foot) l.intensity = P.foot * on;
      M.slot.color.setRGB(9 * P.slot, 12 * P.slot, 16 * P.slot); M.tag.color.setScalar(P.tag); haze.key.scale = P.keyHaze; haze.door.scale = P.doorHaze; for (const e of haze.foot) e.scale = P.footHaze;
      // sources with a size: every sub-frame they shine from another point of themselves (soft shadow edges, a soft-edged shaft in the haze)
      if (ctx && ctx.rand && ctx.spp > 1) { key.position.set(keyHome.x + (ctx.rand(36) - 0.5) * 2 * P.keySize[0], keyHome.y, keyHome.z + (ctx.rand(37) - 0.5) * 2 * P.keySize[1]); door.position.set(doorHome.x + (ctx.rand(38) - 0.5) * 0.8, doorHome.y, doorHome.z); }
      else { key.position.copy(keyHome); door.position.copy(doorHome); }
      // v11 r3 end3: each foot lamp's own level over `foot` (footEach, 0..1 in the order they are made: the piece endingfix's); and for the two set-ups of the way she comes by
      // (src/world/shaftway.js) the door's lamp and a foot lamp are moved there: doorAt / doorTo (where it hangs, what it is aimed at), doorAngle (its cone, rad),
      // doorSize (m: how far it shines from other points of itself), footAt { i: [x, y, z] }. Without them everything is where it was built.
      if (P.footEach) foot.forEach((l, i) => { l.intensity *= P.footEach[i] ?? 1; });
      { const at = P.doorAt || null, sz = P.doorSize ?? 0.4, to = P.doorTo || doorAim; if (at) door.position.set(at[0] + (ctx && ctx.rand && ctx.spp > 1 ? (ctx.rand(38) - 0.5) * 2 * sz : 0), at[1], at[2]); door.target.position.set(to[0], to[1], to[2]); door.target.updateMatrixWorld(); door.angle = P.doorAngle ?? 0.21;
        foot.forEach((l, i) => { const q = P.footAt && P.footAt[i] ? P.footAt[i] : footHome[i]; l.position.set(q[0], q[1], q[2]); }); }
      // v11 r3 end3: (and the strip lamp of the passage behind the gangway's door has a level, `glow`, 1 as built: a lens that looks down the gangway at the door can take it down)
      M.glow.color.setRGB(5.2 * (P.glow ?? 1), 6.2 * (P.glow ?? 1), 7.4 * (P.glow ?? 1));
      // v11 r3 end3: (the way she comes by, and the dust in the lamp's light, are this place's: src/world/shaftway.js, given to it by src/film/film.js as shaft.way)
      if (api.way && api.way.update) api.way.update(t, ctx);
      hangChain(t);
      const F = P.fog; Object.assign(fog.params, { density: F.density, heightFalloff: F.heightFalloff, baseHeight: o.origin[1] + F.base, albedo: F.albedo, anisotropy: F.anisotropy, ambient: F.ambient, noiseScale: F.noiseScale, noiseStrength: F.noiseStrength, noiseAspect: F.noiseAspect, wind: F.wind, maxDistance: F.maxDistance });
      // v11 jaw jawwell: (the haze's ambient glow is cut below the lamp's reach; the dressing's own clock: the leads, the vapour, the band of the waking: before the crowd sorts itself)
      if (api.dress) { fog.params.ambient = api.dress.mist(F.ambient, t, ctx); api.dress.update(t, ctx); }
      fog.update(t);
      if (units) { if (unitsLook.update) unitsLook.update(t); if (unitsLook.uniforms.uScrP) unitsLook.uniforms.uScrP.value.x = P.tagLight; if (unitsLook.uniforms.uAndShell) unitsLook.uniforms.uAndShell.value.setRGB(...P.unitShell);
        const cam = ctx && ctx.engine ? ctx.engine.camera : null; if (cam) units.update(t, { camera: cam, fov: engine.fovFor(engine.lens.focal), rand: ctx.rand ? ctx.rand(18) : 0.5 }); }
    },
    /** Once per frame, after everything is set for time t. The first call captures what the wet steel, the visors and the enamel reflect (hide: the androids on the gangway). */
    frame(t, { hide = [] } = {}) {
      if (!active) return;
      if (!envRT) { const nowP = JSON.parse(JSON.stringify(P)); Object.assign(P, JSON.parse(JSON.stringify(P0))); api.update(0, null); const was = hide.map(h => h.visible), bg = scene.background, env = scene.environment, vol = engine.volumetric; hide.forEach(h => { h.visible = false; }); scene.environment = null;
        cubeCam.position.set(...world(probeAt)); if (units) { _lodCam.position.copy(cubeCam.position); _lodCam.updateMatrixWorld(true); units.update(0, { camera: _lodCam, fov: 90, cull: false }); }
        cubeCam.update(renderer, scene); hide.forEach((h, i) => { h.visible = was[i]; }); scene.background = bg; engine.volumetric = vol; envRT = pm.fromCubemap(cubeRT.texture); renderer.setRenderTarget(null); scene.environment = env; Object.assign(P, nowP); api.update(t, null); }
      if (savedEnv === undefined) { savedEnv = scene.environment; savedEnvI = scene.environmentIntensity; } scene.environment = envRT.texture; scene.environmentIntensity = P.env;
    },
    /** The place on or off as a whole (off: hidden, every light at zero, the scene's own environment back). */
    setActive(on) { on = !!on; if (on === active) return api; active = on; group.visible = on; if (units) units.object.visible = on;
      if (!on) { key.intensity = door.intensity = fill.intensity = 0; for (const l of foot) l.intensity = 0; if (savedEnv !== undefined) { scene.environment = savedEnv; scene.environmentIntensity = savedEnvI; savedEnv = undefined; } } return api; },
    dispose() { if (envRT) envRT.dispose(); cubeRT.dispose(); pm.dispose(); fog.dispose(); if (units) units.dispose(); },
  };
  api.update(0, null);
  console.log(`[shaft] built in ${Math.round(performance.now() - t00)} ms: ${tiers.length} tiers, ${slots.length} bays`);
  return api;
}
