// apron.js (v11 r3 open2, Amendment B of the bible: it REPLACES `land`). THE SYSTEM `apron`: THE GROUND OUTSIDE THE WIRE. Nothing grows on it.
// Contract: lab/v11/open2/BIBLE.md, B.1.6. Hand-over: lab/v11/open2/apron/README.md (what is in it, what it costs, what is not done).
//
//   export async function createApron(rig) -> { group, update(ts, ctx, cam), frame(t, cam), stats(), mirror, portal, things }
//   export const groundY(x, z)      the ground's height, O2 metres: 0 everywhere (standing water lies IN the slab's own shader; a kerb is a thing, not ground)
//
// What it is made of (src/open2/apron/*):
//   mirror.js   THE ONE PLANAR MIRROR of the apron (a copy of the film's src/world/reflectfloor.js with the apron's surface in its shader): wet concrete slabs with
//               tarred joints, standing water, the Register road in asphalt with its lines, rails and a slot drain set flush in the slab, paint, rubber, rings where
//               drops land. It renders the scene mirrored in y = 0 while the apron is in the frame and the flight is before frame MIRROR_OFF (100: `city`'s yard
//               mirror takes over there; never two at once).
//   ground.js   where the puddles, the rails, the drain, the paint are, and the painted map of the hero ground
//   board.js    THE PORTAL and THE BOARD: HALDEN / RELEASE REVIEW in twin white-phosphor tubes behind wet glass
//   things.js   masts, the Register's foot, kerbs, buffers, bollards, a hooded wagon on a siding, pallets of blank plates, cable drums; the STORES and the PLANT at the edges
//   kit.js      bars, tubes, lattices, metre UVs
// HARD EDGES KEPT: nothing taller than 0.25 m within 3 m of the route from 78 to 106 (the portal's left leg is 4.3 m from it); NOTHING OF THE PORTAL LEFT OF x = -3.1;
// everything of the portal outside the fence's plane (z <= -0.76); the ground exactly 0 within 0.3 m of both fence lines; this system makes NO light.
import * as THREE from 'three';
import { APRON, WIRE, MOON } from './map.js';
import { createApronMirror } from './apron/mirror.js';
import { HERO_RECT, RAILS, DRAIN, roadLine, paintGround, ringsAt } from './apron/ground.js';
import { buildPortal } from './apron/board.js';
import { buildThings } from './apron/things.js';
import { buildSteam } from './apron/steam.js';
import { metreUV, tris } from './apron/kit.js';
import { UHD } from '../engine/uhd.js';

/** The ground's height at (x, z), O2 metres. */
export const groundY = (x, z) => 0;
/** the frames the apron's mirror is on (bible B.1.6: `city`'s yard mirror takes over at 100) */
export const MIRROR_ON = [0, 100];
/** what this system needs of the flight to cull itself: it is in the picture from 0 to 112 and behind the wire to 129; after that it is only in `rig.env` */
export const APRON_FRAMES = [0, 132];
/** the systems the apron's mirror does not draw again: the macro's (the hero plate, the engraver's head, the fly: 9 m up a wall, never in a puddle's picture) */
export const MIRROR_SKIP = ['plate', 'engraver', 'fly'];

const loader = new THREE.TextureLoader();
function loadSet(id, size, aniso = 8, kinds = ['diff', 'nor_gl', 'arm']) {      // a Poly Haven set of assets/textures: base colour (sRGB), OpenGL normal, ARM (AO, roughness, metal). size = metres per tile
  const flat = { diff: [120, 118, 114, 255], nor_gl: [128, 128, 255, 255], arm: [255, 200, 0, 255] };
  const one = (kind, srgb) => (kinds.includes(kind) ? loader.loadAsync(`/assets/textures/${id}/${id}_${kind}_2k.jpg`).catch(() => { console.warn(`apron: texture ${id}_${kind} missing`); return null; }) : Promise.resolve(null))
    .then(t => { if (!t) { t = new THREE.DataTexture(new Uint8Array(flat[kind]), 1, 1); t.needsUpdate = true; } t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.repeat.set(1 / size, 1 / size); return t; });
  return Promise.all([one('diff', true), one('nor_gl', false), one('arm', false)]).then(([map, normalMap, arm]) => ({ map, normalMap, arm, size }));
}
/** If `air` has made no environment yet (the blockout's is null): a night sky of the apron's own, so that wet steel and glass have something to hold. */
function nightEnv(renderer) { const W = 64, H = 32, d = new Uint16Array(W * H * 4), m = MOON.to, hf = v => THREE.DataUtils.toHalfFloat(Math.min(v, 60000));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const th = (y + 0.5) / H * Math.PI, ph = (x + 0.5) / W * 2 * Math.PI, dy = Math.cos(th), dx = -Math.sin(th) * Math.cos(ph), dz = Math.sin(th) * Math.sin(ph), i = (y * W + x) * 4;
      const low = Math.exp(-Math.max(dy, 0) * 4.5), mo = Math.pow(Math.max(0, dx * m[0] + dy * m[1] + dz * m[2]), 60), g = dy < 0 ? 0.25 : 1;
      d[i] = hf(g * (0.05 + 0.20 * low) + 2.4 * mo); d[i + 1] = hf(g * (0.075 + 0.30 * low) + 3.1 * mo); d[i + 2] = hf(g * (0.14 + 0.52 * low) + 4.0 * mo); d[i + 3] = hf(1); }
  const tex = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.HalfFloatType); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.LinearSRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(tex).texture; tex.dispose(); pm.dispose(); return env; }

export async function createApron(rig) {
  const group = new THREE.Group(); group.name = 'open2-apron'; const engine = rig.engine, renderer = engine.renderer, K = (rig.K && rig.K.o2 && rig.K.o2.apron) || {}, t0 = performance.now(), texList = [];
  // (the light table is `air`'s and may change its shape: what the apron reads of it has a fallback, so that the module builds whatever it becomes)
  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy()), TL = (rig.lightsAt && rig.lightsAt(0)) || {};
  const T0 = { board: { color: [0.84, 0.92, 1.0], glow: APRON.portal.board.radiance, ...(TL.board || {}) }, apronMasts: [{ color: [1.0, 0.60, 0.24], glow: 120, ...((TL.apronMasts && TL.apronMasts[0]) || {}) }], ambient: { sky: [0.050, 0.075, 0.130], level: 12, ...(TL.ambient || {}) } };
  const [slabSet, steelSet, gravelSet] = await Promise.all([loadSet('concrete_floor_worn_001', 3, aniso), loadSet('metal_plate_02', 2, aniso), loadSet('rocky_gravel', 1.81, aniso, ['diff', 'nor_gl'])]);
  texList.push(['concrete_floor_worn_001 x3', 2048, 2048], ['metal_plate_02 x3', 2048, 2048], ['rocky_gravel x2', 2048, 2048]);
  const env = rig.env || nightEnv(renderer), envK = K.env ?? 1;
  const std = (o) => { const m = new THREE.MeshStandardMaterial(o); m.envMap = env; m.envMapIntensity = envK * (o.envK ?? 1); return m; };
  const setMat = (set, o = {}) => std({ map: set.map, normalMap: set.normalMap, roughnessMap: set.arm, aoMap: null, metalness: 0, roughness: 1, ...o });
  const mats = {
    paint: setMat(steelSet, { color: 0x8f98a2, roughness: 0.62, metalness: 1.0, metalnessMap: steelSet.arm }),      // worn gunmetal with scraped paint on the gantry, the masts, the case: wet (the Register's own family)
    rust: setMat(steelSet, { color: 0xa0704e, roughness: 0.8, metalness: 0.6, metalnessMap: steelSet.arm }),
    concrete: setMat(slabSet, { color: new THREE.Color(1.5, 1.52, 1.58), roughness: 0.7 }), concreteDS: setMat(slabSet, { color: new THREE.Color(1.3, 1.32, 1.38), roughness: 0.65, side: THREE.DoubleSide }),      // (the set's own albedo is 0.094: this is wet concrete at 0.14)
    galv: std({ color: 0x6f777f, metalness: 1.0, roughness: 0.4 }), dark: std({ color: 0x0c0e11, metalness: 0.4, roughness: 0.28 }), black: std({ color: 0x040405, metalness: 0.2, roughness: 0.45 }),
    plate: std({ color: 0x2a3036, metalness: 1.0, roughness: 0.3 }), sheet: std({ color: 0x23272b, metalness: 0.85, roughness: 0.5, side: THREE.DoubleSide }),
    tarp: std({ color: 0x1b221f, metalness: 0.0, roughness: 0.3, side: THREE.DoubleSide }), film: std({ color: 0xa7b1ba, metalness: 0, roughness: 0.1, transparent: true, opacity: 0.32, depthWrite: false }),
    retro: std({ color: 0xd9dcd6, metalness: 0, roughness: 0.25 }), glassPost: std({ color: 0x55606a, metalness: 0.1, roughness: 0.12 }), grating: null };
  { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#5a6066'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#020203'; for (let x = 4; x < 64; x += 16) g.fillRect(x, 5, 9, 54);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; mats.grating = std({ map: t, metalness: 0.9, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); texList.push(['grating', 64, 64]); }
  const glow = { color: T0.board.color, tube: (T0.board.glow || APRON.portal.board.radiance) * (K.tube ?? 1.7), sodium: T0.apronMasts[0].color, mast: Math.min(96, T0.apronMasts[0].glow), white: T0.board.color, work: 80, low: K.low ?? 12 };

  // ================================================================================================= THE GROUND: ONE MIRROR
  const painted = paintGround(K.mask || UHD.px(4096, 6144)); texList.push(['ground paint/rubber/water', painted.size[0], painted.size[1]]);
  const amb = T0.ambient, hz = K.haze ?? 0.0035, hidden = [];
  const mirror = createApronMirror(engine, { rect: [-460, -820, 680, 0], textures: { map: slabSet.map, normalMap: slabSet.normalMap, roughnessMap: slabSet.arm }, tileSize: 3,
    baseColor: K.base || [0.150, 0.154, 0.162], roughness: 0.25, roughnessContrast: 2.0, puddleRoughness: 0.028, wetness: K.wet ?? 0.88, puddles: { amount: K.pud ?? 0.24, scale: 5.5, seed: 7, edge: 0.012, relief: 0.05 }, dust: 0.12, cracks: 0.9,
    joints: { spacing: [6, 6], width: 0.03, offset: [0, 0], strength: 0.96 }, slabWave: 0.006, slabTilt: 0.0045, f0: 0.04, directSpecular: 1, directRoughnessMin: 0.13,
    resolutionScale: rig.draft ? 0.35 : (K.res ?? 0.5), taps: rig.draft ? 2 : 4, overscan: { side: 0.05, down: 0.32 }, haze: { density: hz, color: [amb.sky[0] * amb.level * 0.05, amb.sky[1] * amb.level * 0.05, amb.sky[2] * amb.level * 0.05] },
    interval: K.interval ?? 1,
    beforeReflect: () => { for (const n of MIRROR_SKIP) { const g = rig[n] && rig[n].group; if (g) { hidden.push([g, g.visible]); g.visible = false; } } }, afterReflect: () => { for (const [g, v] of hidden) g.visible = v; hidden.length = 0; },
    mask: painted.texture, maskRect: HERO_RECT, road: roadLine(16), rails: RAILS, drain: DRAIN, roadP: [APRON.road.w / 2, 1, 9, 3], tone: [0.33, 0.03, 0.4, 0.3] });
  mirror.material.envMap = env; mirror.material.envMapIntensity = envK; mirror.mesh.frustumCulled = true; group.add(mirror.mesh);
  // ---- the strip between the two fences: raked gravel, wet; and the road's slab across it at the vehicle gate ----
  { const x0 = -230, x1 = 230, g = new THREE.PlaneGeometry(x1 - x0, 8, 1, 1); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, 4); metreUV(g);
    const m = std({ map: gravelSet.map, normalMap: gravelSet.normalMap, color: 0x6a7078, roughness: 0.5, metalness: 0 });
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vApXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvApXZ = position.xz;');
      // the rake: furrows along the wire every 85 mm, a little wavy; their bottoms hold water (dark, glossy), their crests are paler
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vApXZ;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float fp = max(fwidth(vApXZ.x), fwidth(vApXZ.y)), w = vApXZ.y + 0.02 * sin(vApXZ.x * 0.9) + 0.008 * sin(vApXZ.x * 3.7 + 1.0), ph = w * 39.27, k = 1.0 - smoothstep(0.035, 0.13, fp), c = cos(ph), s = sin(ph);
            // (the scanned chippings are brown: here they are basalt, nearly without colour, and wet)
            float lum = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)); diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.18) * vec3(0.50, 0.53, 0.58);
            normal = normalize(normal + (viewMatrix * vec4(0.0, 0.0, -0.7 * s * k, 0.0)).xyz); float furrow = smoothstep(0.35, 0.95, 0.5 - 0.5 * c) * k; diffuseColor.rgb *= mix(1.0, 0.4, furrow); roughnessFactor = mix(roughnessFactor, 0.07, furrow * 0.85); }`); };
    m.customProgramCacheKey = () => 'apron-strip'; const o = new THREE.Mesh(g, m); o.name = 'open2-apron-strip'; o.receiveShadow = true; group.add(o);
    { const pg = new THREE.PlaneGeometry(x1 - x0, 0.9); pg.rotateX(-Math.PI / 2); pg.translate((x0 + x1) / 2, 0, 4.0); metreUV(pg);
      const pm = std({ map: slabSet.map, normalMap: slabSet.normalMap, roughnessMap: slabSet.arm, color: 0x4a4d52, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
      pm.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vApXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvApXZ = position.xz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vApXZ;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float fp = max(fwidth(vApXZ.x), 1e-4), j = abs(fract(vApXZ.x / 0.9) - 0.5) * 0.9, cut = (1.0 - smoothstep(0.006, 0.006 + fp, j)) * min(1.0, 0.012 / fp), e = 1.0 - smoothstep(0.40, 0.45, abs(vApXZ.y - 4.0)); diffuseColor.rgb *= (1.0 - 0.85 * cut) * (0.75 + 0.25 * e); roughnessFactor *= 0.7 + 0.5 * fract(sin(floor(vApXZ.x / 0.9) * 91.7) * 43758.5); }`); };
      pm.customProgramCacheKey = () => 'apron-strip-path'; const po = new THREE.Mesh(pg, pm); po.name = 'open2-apron-strip-path'; po.receiveShadow = true; group.add(po); }
    const r = new THREE.PlaneGeometry(WIRE.gate[1] - WIRE.gate[0] + 1.6, 8.0); r.rotateX(-Math.PI / 2); r.translate((WIRE.gate[0] + WIRE.gate[1]) / 2 + 0.1, 0.0, 4.0); metreUV(r);
    const rm = new THREE.Mesh(r, std({ map: slabSet.map, normalMap: slabSet.normalMap, roughnessMap: slabSet.arm, color: 0x3c3e42, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })); rm.name = 'open2-apron-gate-slab'; rm.receiveShadow = true; group.add(rm); }

  // ================================================================================================= WHAT STANDS ON IT
  const portal = buildPortal({ mats, glow, env }); group.add(portal.group); texList.push(...portal.textures);
  const things = buildThings({ mats, glow, K }); group.add(things.group);
  // steam off the gratings: cards of light in the air (rig.late: the haze draws them)
  const steam = rig.late && !K.noSteam ? buildSteam(rig.late) : null;
  { const CAST = /portal-steel|portal-plinth|board-case|board-frame|wagons-steel|wagons-dark|wagon-tarp|pallet-plates|masts$|masts-plinths|buffers|foot-plinth|plant-tanks|plant-steel|stores-roof/;
    group.traverse(o => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) { o.receiveShadow = true; if (CAST.test(o.name)) o.castShadow = true; } }); }
  let ntris = 4 + 4 + portal.triangles() + things.triangles() + (steam ? steam.triangles : 0); void tris;
  console.log(`[open2] apron: built in ${Math.round(performance.now() - t0)} ms, ${Math.round(ntris)} triangles`);

  const rings = mirror.uniforms.uApRing.value;
  return { group, mirror, portal, things, steam, mats,
    update(ts, ctx, cam) { const f = rig.frameOf(ts);
      // the system is in the picture from 0 to 112 and behind the wire to 129: after that it draws nothing (rig.env holds it)
      group.visible = f > APRON_FRAMES[0] - 2 && f < APRON_FRAMES[1]; if (steam) steam.mesh.visible = group.visible;
      if (!group.visible) return;
      // ONE MIRROR AT A TIME: the apron's until MIRROR_ON[1] (the yard's takes over there: the same plane, the change is under the lens's nose at the fence's foot)
      mirror.params.enabled = f < MIRROR_ON[1] - 1e-6 && !K.noMirror; mirror.update(ts, ctx);
      mirror.uniforms.uApLook.value.w = f / 24;
      const R = ringsAt(f); for (let i = 0; i < 4; i++) { const r = R[i]; if (r) rings[i].set(r[0], r[1], r[2], r[3]); else rings[i].set(0, 0, -1, 0); }
      portal.update(ts); if (steam) steam.update(f / 24, cam.pos); },
    frame(t, cam) {},
    stats: () => ({ triangles: Math.round(ntris), drawCalls: (() => { let n = 0; group.traverse(o => { if (o.isMesh) n++; }); return n; })(), textures: texList, lights: 0, shadowMaps: 0, mirror: { renders: mirror.stats.renders, skipped: mirror.stats.skipped } }) };
}
