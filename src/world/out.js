// out.js: the way out (scene 16 of notes/v11_screenplay.md). The end of a service corridor of the same building as the cell block (board-marked concrete, ribs and beams
//   every 3.75 m, conduit, dead bulkhead lamps, two shut steel doors), 3.4 m wide and 5.4 m high, and in its end wall a tall doorway, 2.3 m by 4.2 m, whose steel shutter
//   has been run up into the head of the wall. Across the wall over it, in sprayed stencil: DEPLOYMENT. Outside it is day, the first daylight of the film: a white sky,
//   an apron of wet concrete (the rain has stopped), a fence, two light masts and a long shed far off in the glare. Every lamp in the corridor is out: all the light there
//   is the day coming in through the door, low and cold; it lies on the wet floor as far as the lens and stands in the air as a shaft. Metres, Y up. A pure function of time.
//
//   import { createOut, OUT } from '/src/world/out.js';
//   const out = await createOut(engine, { origin: [-300, 0, 300] });       // builds its own haze (out.fog) and wet mirror floor, and leaves engine.volumetric as it found it
//   scene.add(out.group);
//   engine.onFrame    = t => { ...; out.frame(t, { hide: [the androids' roots] }); };       // once per frame, last: the reflection capture (made once)
//   engine.onSubframe = (ts, ctx) => { ...pose the camera...; out.update(ts, ctx); };      // every sub-frame, AFTER the camera is posed (the floor mirrors what the lens sees)
//   engine.volumetric = out.fog;                                           // while a shot of this place plays
//   out.setActive(false);                                                  // when the film is somewhere else: hidden, lights at zero, the scene's own environment back
//
// Local frame (out.group.position = origin). The doorway is in the plane z = 0; the corridor runs towards +Z (a lens in it looks towards -Z, as in the hall); the floor is
//   y = 0 inside and outside; x = 0 is the middle line. Outside is z < 0: the fence at z = -52, the masts at z = -44 and -63, the shed at z = -110, the sky's plane at z = -170.
//
// createOut(engine, opts) -> {
//   group, origin, world(p) / local(p), plan (= OUT), anchors (WORLD: door [0,0,0], lintel (the stencil), far (the corridor's inner end)),
//   lights: { day (DirectionalLight, shadows: the sky through the door), bounce (PointLight: what the lit floor throws back up), amb (HemisphereLight) },
//   params,          live levels: day (lux), dayHaze, bounce (cd), ambient, sky (radiance of the sky), sign (radiance of the stencil's paint), env (environment intensity),
//                    daySize (m: half size of the patch of sky the light comes from, as seen from 70 m: soft shadow edges), fog { density, anisotropy, ambient, maxDistance, ... }
//   fog,             a VolumetricFog of this place's own (src/fx/volumetric.js);   floor: the wet mirror floor (src/world/reflectfloor.js)
//   update(t, ctx),  frame(t, { hide }),  setActive(on),  dispose()
// }
// opts: origin [-300, 0, 300], seed 5, draft false (2048 shadow map, cheaper haze and mirror), k {} (overrides of params).
// ctx.rand dims used: 36, 37 (where in the sky the light comes from); the floor uses 12-13 and the haze 8-11 as everywhere. The shaft (36-38) is never drawn at the same time.
import * as THREE from 'three';
import { VolumetricFog } from '/src/fx/volumetric.js';
import { createReflectiveFloor } from '/src/world/reflectfloor.js';
import { KIT, stencilCanvas } from './shaft.js';
// v11 owner21 storerich: the corridor, the STORAGE door and the room behind it, dressed (a module of its own)
import { dressOut } from './outrich.js';
// v11 jaw10 jawstore5: the city and the lanes beyond the DEPLOYMENT door (a module of its own)
import { createCity } from './outcity.js';

export const OUT = { hw: 1.7, h: 5.4, len: 30, bay: 3.75, door: { hw: 1.15, h: 4.2 }, wall: 0.45, sun: { elevation: 12.5, azimuth: 3.5 } };
const { metreUV, box, bar, merge, instanced, TS, loadSet, valueNoise, canvasTex, stencilFont, h1 } = KIT;
const DEG = Math.PI / 180, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4();
const lerp = (a, b, t) => a + (b - a) * t;

/** The sky as the door shows it: white, a little less bright and bluer towards the top, a paler band at the horizon. One small canvas, drawn once. */
function skyTexture(seed = 3) { const w = 256, h = 256, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), n = valueNoise(seed, 32), im = g.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = 1 - y / (h - 1), c = 0.5 * n(x / 37, y / 21) + 0.5 * n(x / 11 + 9, y / 7 + 3), hz = Math.exp(-v * 9), k = lerp(0.74, 1.0, hz) * (0.94 + 0.12 * c) * lerp(1, 0.82, v), i = (y * w + x) * 4;
      d[i] = 255 * Math.min(1, k * lerp(0.93, 1.0, hz)); d[i + 1] = 255 * Math.min(1, k * lerp(0.965, 1.0, hz)); d[i + 2] = 255 * Math.min(1, k); d[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; return t; }

export async function createOut(engine, opts = {}) {
  const o = { origin: [-300, 0, 300], seed: 5, draft: false, k: {}, ...opts }, t00 = performance.now(), { scene } = engine, S = OUT, D = S.door;
  const group = new THREE.Group(); group.name = 'out'; group.position.set(...o.origin);
  const world = p => [p[0] + o.origin[0], p[1] + o.origin[1], p[2] + o.origin[2]], local = p => [p[0] - o.origin[0], p[1] - o.origin[1], p[2] - o.origin[2]];
  const P = { day: 60, dayHaze: 1.0, bounce: 26, ambient: 0.035, sky: 46, sign: 0.5, env: 1.0, daySize: [2.6, 1.6],
    fog: { density: 0.0085, heightFalloff: 0, base: 0, albedo: [0.88, 0.94, 1.0], anisotropy: 0.6, ambient: [0.006, 0.008, 0.011], noiseScale: 0.35, noiseStrength: 0.5, noiseAspect: 1.6, wind: [0.02, 0.01, 0.09], steps: o.draft ? 8 : 12, maxDistance: 64, resolutionScale: o.draft ? 0.5 : 1 }, ...o.k };
  if (o.k && o.k.fog) P.fog = { ...P.fog, ...o.k.fog };
  const [wallSet, ribSet, floorSet, steelSet, ironSet, font] = await Promise.all([loadSet('concrete_wall_008', 2.71), loadSet('concrete_layers_02', 2), loadSet('concrete_floor_worn_001', 3), loadSet('blue_metal_plate', 2.5), loadSet('corrugated_iron', 1.12), stencilFont()]);

  // ---- materials: the cell block's own (src/world/cell.js): the same texture sets at the same scales ---------------------------------------------------
  const M = {
    wall: new THREE.MeshStandardMaterial({ map: wallSet.map, normalMap: wallSet.normalMap, roughnessMap: wallSet.arm, aoMap: wallSet.arm, roughness: 1, metalness: 0, color: new THREE.Color(0.50, 0.52, 0.55) }),
    rib: new THREE.MeshStandardMaterial({ map: ribSet.map, normalMap: ribSet.normalMap, roughnessMap: ribSet.arm, aoMap: ribSet.arm, roughness: 1, metalness: 0, color: new THREE.Color(0.46, 0.48, 0.51) }),
    steel: new THREE.MeshStandardMaterial({ map: steelSet.map, normalMap: steelSet.normalMap, roughnessMap: steelSet.arm, metalnessMap: steelSet.arm, roughness: 0.7, metalness: 1, color: new THREE.Color(0.30, 0.33, 0.37) }),
    iron: new THREE.MeshStandardMaterial({ map: ironSet.map, normalMap: ironSet.normalMap, roughnessMap: ironSet.arm, metalnessMap: ironSet.arm, roughness: 0.8, metalness: 1, color: new THREE.Color(0.42, 0.44, 0.47) }),
    dark: new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.78, metalness: 0.35 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.25, metalness: 0 }),
    far: new THREE.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.9, metalness: 0 }),
  };
  M.wall.normalScale.set(1.3, 1.3);
  const add = (geo, mat, { cast = true, receive = true, name = '' } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.name = name; group.add(m); return m; };

  // ---- the corridor: two walls, the soffit and its beams, ribs on the walls, the end wall round its doorway ---------------------------------------------------
  const W = S.wall, L = S.len, zc = L / 2, conc = [], ribs = [];
  for (const s of [-1, 1]) conc.push(box(W, S.h + 0.4, L + 1, s * (S.hw + W / 2), (S.h + 0.4) / 2, zc + 0.5 - W));
  conc.push(box(2 * S.hw + 2 * W, W, L + 1, 0, S.h + W / 2, zc + 0.5 - W), box(2 * S.hw + 2 * W, S.h + 0.4, W, 0, (S.h + 0.4) / 2, L + W / 2));                      // the soffit, the wall at the inner end (never seen)
  conc.push(box(S.hw - D.hw + W, S.h + 0.4, W, -(S.hw + D.hw + W) / 2, (S.h + 0.4) / 2, -W / 2), box(S.hw - D.hw + W, S.h + 0.4, W, (S.hw + D.hw + W) / 2, (S.h + 0.4) / 2, -W / 2), box(2 * D.hw, S.h + 0.4 - D.h, W, 0, (S.h + 0.4 + D.h) / 2, -W / 2));      // the end wall: two piers and the lintel
  // outside, the wall goes on to both sides and up: the face of the building (it shadows the corridor's flanks and is what the apron mirrors beside the door)
  conc.push(box(40, 26, W, -(D.hw + W + 20 + S.hw - D.hw), 13, -W / 2), box(40, 26, W, D.hw + W + 20 + S.hw - D.hw, 13, -W / 2), box(2 * S.hw + 2 * W, 26 - S.h - 0.4, W, 0, (26 + S.h + 0.4) / 2, -W / 2));
  for (let z = 1.4; z < L; z += S.bay) { ribs.push(box(2 * S.hw, 0.46, 0.38, 0, S.h - 0.23, z)); for (const s of [-1, 1]) ribs.push(box(0.2, S.h - 0.46, 0.42, s * (S.hw - 0.1), (S.h - 0.46) / 2, z)); }
  add(merge(conc), M.wall, { name: 'walls' }); add(merge(ribs), M.rib, { name: 'ribs' });

  // ---- the doorway: guides in the jambs, the bottom rail of the raised shutter in the head, a steel sill; two shut doors in the walls; conduit; dead lamps -------
  const st = [], dk = [], gl = [];
  for (const s of [-1, 1]) st.push(box(0.11, D.h, 0.16, s * (D.hw - 0.055), D.h / 2, -W / 2, 0.01), box(0.05, D.h, 0.3, s * (D.hw + 0.0), D.h / 2, -W / 2 + 0.0, 0.006));
  st.push(box(2 * D.hw - 0.24, 0.01, W - 0.06, 0, 0.005, -W / 2));
  add(merge(st), M.steel, { name: 'door-steel' });
  add(box(2 * D.hw - 0.2, 0.42, 0.06, 0, D.h - 0.21, -W / 2 - 0.04), M.iron, { name: 'shutter' }); dk.push(box(2 * D.hw - 0.2, 0.07, 0.11, 0, D.h - 0.44, -W / 2 - 0.04, 0.01));
  for (const [s, z] of [[1, 9.6], [-1, 17.1]]) { dk.push(box(0.05, 2.3, 1.3, s * (S.hw - 0.02), 1.15, z, 0.006), box(0.09, 2.42, 0.1, s * (S.hw - 0.03), 1.21, z - 0.7, 0.006), box(0.09, 2.42, 0.1, s * (S.hw - 0.03), 1.21, z + 0.7, 0.006), box(0.09, 0.1, 1.5, s * (S.hw - 0.03), 2.42, z, 0.006), box(0.035, 0.035, 0.26, s * (S.hw - 0.07), 1.05, z + 0.38, 0.008)); }
  for (const [y, r, x] of [[4.32, 0.028, -1], [4.20, 0.016, -1], [4.11, 0.016, -1], [3.2, 0.021, 1]]) { dk.push(bar([x * (S.hw - 0.06 - r), y, 0.3], [x * (S.hw - 0.06 - r), y, L - 0.2], r, 8)); for (let z = 1.4 + S.bay / 2; z < L; z += S.bay) dk.push(box(0.03, 0.05 + 2 * r, 0.03, x * (S.hw - 0.02), y, z)); }
  for (let i = 0, z = 1.4 + S.bay / 2; z < L; z += S.bay, i++) for (const s of [-1, 1]) { if ((i + (s > 0 ? 1 : 0)) % 2) continue; dk.push(box(0.11, 0.2, 0.3, s * (S.hw - 0.055), 2.72, z, 0.03)); gl.push(box(0.07, 0.13, 0.22, s * (S.hw - 0.125), 2.72, z, 0.03)); }      // bulkhead lamps: all out
  add(merge(dk), M.dark, { name: 'fittings' }); add(merge(gl), M.glass, { name: 'lamp-glass', cast: false });
  // the stencil over the door: sprayed paint on the lintel. It is given a little light of its own (params.sign): the lintel faces away from the day and would be black.
  const signM = new THREE.MeshBasicMaterial({ map: canvasTex(stencilCanvas(font, 2048, 384, [{ text: 'DEPLOYMENT', x: 1024, y: 200, size: 300, track: 0.58 }], { seed: o.seed + 4, wear: 0.75, ink: '#ffffff' })), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  { const m = add(new THREE.PlaneGeometry(2.9, 0.544), signM, { cast: false, receive: false, name: 'stencil' }); m.position.set(0, (D.h + S.h) / 2 + 0.02, 0.004); }

  // v11 r2 taken: the corridor's other end. A cross wall 21 m in from the daylight door, and in it a low doorway (2.1 m by 2.5 m) into the dark, STORAGE over it in the same
  // stencil. Its steel shutter comes down (params.shutter: 0 = run up into the wall .. 1 = down). No lamp burns there: what light there is, is the day from the far door.
  const DK = { z: 21, hw: 1.05, h: 2.5 }, zw = DK.z + W / 2, pier = S.hw - DK.hw;
  add(merge([box(pier, S.h, W, -(DK.hw + pier / 2), S.h / 2, zw), box(pier, S.h, W, DK.hw + pier / 2, S.h / 2, zw), box(2 * DK.hw, S.h - DK.h, W, 0, (S.h + DK.h) / 2, zw)]), M.wall, { name: 'dark-wall' });
  add(merge([box(0.11, DK.h, 0.16, -(DK.hw - 0.055), DK.h / 2, zw, 0.01), box(0.11, DK.h, 0.16, DK.hw - 0.055, DK.h / 2, zw, 0.01), box(2 * DK.hw, 0.1, 0.2, 0, DK.h + 0.05, zw, 0.01), box(2 * DK.hw - 0.24, 0.01, W - 0.06, 0, 0.005, zw)]), M.steel, { name: 'dark-frame' });
  const shutter = add(box(2 * DK.hw - 0.2, DK.h, 0.06, 0, 0, 0), M.iron, { name: 'dark-shutter' }); shutter.position.set(0, DK.h * 1.5 + 0.02, zw);
  const sign2M = new THREE.MeshBasicMaterial({ map: canvasTex(stencilCanvas(font, 2048, 384, [{ text: 'STORAGE', x: 1024, y: 200, size: 300, track: 0.58 }], { seed: o.seed + 9, wear: 0.8, ink: '#ffffff' })), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  { const m = add(new THREE.PlaneGeometry(2.2, 0.413), sign2M, { cast: false, receive: false, name: 'stencil-dark' }); m.rotation.y = Math.PI; m.position.set(0, DK.h + 0.62, DK.z - 0.004); }
  // (beyond the doorway nothing is lit and nothing gives light back: four black faces close the space behind it, 5 m deep; only what the day reaches through the door, on
  //  the floor and on whoever goes in, is seen)
  { const blackM = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide }), z0 = DK.z + W, d = 5, hwI = S.hw - 0.02, hI = S.h - 0.02;
    add(merge([box(2 * hwI, hI, 0.02, 0, hI / 2, z0 + d), box(0.02, hI, d, -hwI, hI / 2, z0 + d / 2), box(0.02, hI, d, hwI, hI / 2, z0 + d / 2), box(2 * hwI, 0.02, d, 0, hI, z0 + d / 2)]), blackM, { cast: false, receive: false, name: 'dark-void' }); }
  P.shutter = 0; P.sign2 = 0.16;

  // ---- outside: the sky, and a few things far off that the glare all but takes ------------------------------------------------------------------------------------
  const skyM = new THREE.MeshBasicMaterial({ map: skyTexture(o.seed), fog: false }); const sky = add(new THREE.PlaneGeometry(520, 150), skyM, { cast: false, receive: false, name: 'sky' }); sky.position.set(0, 70, -170);
  const dir0 = (() => { const el = S.sun.elevation * DEG, az = S.sun.azimuth * DEG; return [Math.sin(az) * Math.cos(el), -Math.sin(el), Math.cos(az) * Math.cos(el)]; })();      // v11 jaw10 jawstore6: (the way the day's light travels: as `dir` below)
  const far = [];
  for (let x = -60; x <= 60; x += 3) far.push(box(0.07, 3.1, 0.07, x, 1.55, -52)); far.push(box(120, 0.05, 0.05, 0, 3.05, -52), box(120, 0.04, 0.04, 0, 1.6, -52));
  for (const [x, z, hgt] of [[-9.5, -44, 19], [13.5, -63, 21]]) far.push(box(0.32, hgt, 0.32, x, hgt / 2, z), box(3.2, 0.3, 0.5, x, hgt - 0.2, z), box(0.5, 0.5, 0.7, x - 1.3, hgt - 0.6, z), box(0.5, 0.5, 0.7, x + 1.3, hgt - 0.6, z));
  far.push(box(90, 9, 20, -18, 4.5, -110), box(26, 14, 16, 34, 7, -118), box(1.2, 30, 1.2, 46, 15, -122));
  add(merge(far), M.far, { name: 'far', cast: false });
  // v11 jaw10 jawstore5: (globalThis.__noOutCity = true: the day as it was)
  const city = globalThis.__noOutCity ? null : await createCity({ group, seed: o.seed, engine, sky, sun: [dir0[0], dir0[1], dir0[2]], font, stencilCanvas /* v11 jaw10 jawstore7: (the building's stencil, for the gate's sign) */ });      // v11 jaw10 jawstore6: (await; the engine, the sky's plane and the sun's way are handed to it)

  // ---- the floor: one wet slab inside and out (src/world/reflectfloor.js): it mirrors the door, the sky and whoever walks on it ---------------------------------------
  const floor = createReflectiveFloor(engine, { width: 150, depth: 210, y: 0, center: [0, -70], textures: { map: floorSet.map, normalMap: floorSet.normalMap, roughnessMap: floorSet.arm }, tileSize: 3,
    baseColor: [0.085, 0.09, 0.098], roughness: 0.2, wetness: 0.97, dust: 0.05, puddles: { amount: 0.46, scale: 1.7, seed: o.seed + 4 }, joints: { spacing: [S.bay, S.bay], width: 0.008, offset: [S.bay / 2, 0.15], strength: 1 }, cracks: 0.5,
    slabWave: 0.004, slabTilt: 0.003, resolutionScale: o.draft ? 0.4 : 0.6, taps: o.draft ? 2 : 4, directSpecular: 0.35, directRoughnessMin: 0.18, overscan: { side: 0.05, down: 0.3 }, haze: { density: P.fog.density, color: P.fog.ambient } });
  group.add(floor.mesh);
  // (a plain dark slab that stands in for the mirror floor while the reflection capture is made: the mirror floor renders with the film's lens and cannot be in it)
  const plain = add(new THREE.PlaneGeometry(150, 210), new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.35, metalness: 0 }), { cast: false, name: 'floor-for-capture' }); plain.rotation.x = -Math.PI / 2; plain.position.set(0, 0.001, -70); plain.visible = false;

  // ---- light: the day through the door, what the lit floor throws back, a breath of ambient ---------------------------------------------------------------------------
  const el = S.sun.elevation * DEG, az = S.sun.azimuth * DEG, dir = V3(Math.sin(az) * Math.cos(el), -Math.sin(el), Math.cos(az) * Math.cos(el)), aimAt = V3(0, 1.2, 9), rightV = V3().crossVectors(dir, V3(0, 1, 0)).normalize(), upV = V3().crossVectors(rightV, dir).normalize();
  const day = new THREE.DirectionalLight(new THREE.Color(0.80, 0.90, 1.0), P.day); day.position.copy(aimAt).addScaledVector(dir, -70); day.target.position.copy(aimAt); day.castShadow = true;
  day.shadow.mapSize.set(o.draft ? 2048 : 4096, o.draft ? 2048 : 4096); Object.assign(day.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 20, far: 130 }); day.shadow.camera.updateProjectionMatrix(); day.shadow.bias = -0.0005; day.shadow.normalBias = 0.03; group.add(day, day.target);
  const bounce = new THREE.PointLight(new THREE.Color(0.72, 0.84, 1.0), P.bounce, 16, 2); bounce.position.set(0.2, 0.25, 4.6); bounce.castShadow = false; group.add(bounce);
  const amb = new THREE.HemisphereLight(0xbfd4ee, 0x2a3036, P.ambient); group.add(amb);
  const dayHome = day.position.clone();
  const keep = engine.volumetric, fog = new VolumetricFog(engine, { steps: P.fog.steps, resolutionScale: P.fog.resolutionScale }); engine.volumetric = keep;      // (the haze installs itself when it is made: what was there is put back)
  const haze = { day: fog.addLight(day, { scale: P.dayHaze, shadows: true }) };
  // v11 owner21 storerich: scuffs, stencils, services, the shutter and its mechanism, the store behind the door and its one cold tube (globalThis.__noStoreRich = true: the place as it was)
  const rich = globalThis.__noStoreRich ? null : await dressOut(engine, { group, S, DK, W, M, P, font, seed: o.seed, draft: o.draft, fog, bounce });

  // ---- the reflection capture (static: made once, the first time frame() is called): what the enamel, the visors and the steel reflect ----------------------------
  const { renderer } = engine, pm = new THREE.PMREMGenerator(renderer), cubeRT = new THREE.WebGLCubeRenderTarget(o.draft ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cubeCam = new THREE.CubeCamera(0.1, 400, cubeRT);
  const probeAt = [0, 1.5, 8]; let envRT = null, active = true, savedEnv, savedEnvI = 1;
  // (the capture is made at the levels the place was built with, whatever shot happens to be rendered first: a frame must not depend on what was rendered before it)
  const P0 = JSON.parse(JSON.stringify(P));
  const api = {
    group, origin: o.origin.slice(), plan: S, world, local, params: P, fog, floor, materials: M, lights: { day, bounce, amb }, haze,
    anchors: { door: world([0, 0, 0]), lintel: world([0, (D.h + S.h) / 2, 0]), far: world([0, 0, L]) },
    // v11 r2 taken: the dark doorway at the other end (its plane z, half width, height: this place's own metres)
    dark: DK,
    /** Every sub-frame, after the camera is posed. */
    update(t, ctx) {
      const on = active ? 1 : 0; day.intensity = P.day * on; bounce.intensity = P.bounce * on; amb.intensity = P.ambient * on; haze.day.scale = P.dayHaze;
      skyM.color.setRGB(P.sky * 0.93, P.sky * 0.965, P.sky); if (city) city.update(P, t, ctx, on);      // v11 jaw10 jawstore5: (the city's levels follow the sky's)
      signM.color.setRGB(P.sign * 0.84, P.sign * 0.92, P.sign);
      // v11 r2 taken: the dark door's stencil and its shutter
      sign2M.color.setRGB(P.sign2 * 0.84, P.sign2 * 0.92, P.sign2); shutter.position.y = DK.h * (1.5 - Math.min(1, Math.max(0, P.shutter))) + 0.02 * (1 - P.shutter);
      // v11 owner21 storerich: its shutter, its tube's flicker, what hangs and stirs, the motes and the mist
      if (rich) rich.update(t, ctx, on);
      // the sky is a wide source: every sub-frame its light comes from another point of a patch of it (soft shadow edges, a soft-edged shaft)
      if (ctx && ctx.rand && ctx.spp > 1) day.position.copy(dayHome).addScaledVector(rightV, (ctx.rand(36) - 0.5) * 2 * P.daySize[0]).addScaledVector(upV, (ctx.rand(37) - 0.5) * 2 * P.daySize[1]); else day.position.copy(dayHome);
      const F = P.fog; Object.assign(fog.params, { density: F.density, heightFalloff: F.heightFalloff, baseHeight: o.origin[1] + F.base, albedo: F.albedo, anisotropy: F.anisotropy, ambient: F.ambient, noiseScale: F.noiseScale, noiseStrength: F.noiseStrength, noiseAspect: F.noiseAspect, wind: F.wind, maxDistance: F.maxDistance });
      fog.update(t); floor.params.haze = { density: F.density, color: F.ambient }; if (active && ctx) floor.update(t, ctx);
    },
    /** Once per frame, after everything is set for time t. The first call captures what the glossy things reflect (hide: the androids in the corridor). */
    frame(t, { hide = [] } = {}) {
      if (!active) return;
      if (!envRT) { const nowP = JSON.parse(JSON.stringify(P)); Object.assign(P, JSON.parse(JSON.stringify(P0))); api.update(0, null); const was = hide.map(h => h.visible), env = scene.environment, vol = engine.volumetric; hide.forEach(h => { h.visible = false; }); floor.mesh.visible = false; plain.visible = true; scene.environment = null;
        cubeCam.position.set(...world(probeAt)); cubeCam.update(renderer, scene); hide.forEach((h, i) => { h.visible = was[i]; }); floor.mesh.visible = true; plain.visible = false; engine.volumetric = vol; envRT = pm.fromCubemap(cubeRT.texture); renderer.setRenderTarget(null); scene.environment = env; Object.assign(P, nowP); api.update(t, null); }
      if (savedEnv === undefined) { savedEnv = scene.environment; savedEnvI = scene.environmentIntensity; } scene.environment = envRT.texture; scene.environmentIntensity = P.env;
    },
    /** The place on or off as a whole (off: hidden, every light at zero, the scene's own environment back). */
    setActive(on) { on = !!on; if (on === active) return api; active = on; group.visible = on; if (city && city.line) city.line.crowd.object.visible = on;      // v11 jaw10 jawstore7
      if (floor.params) floor.params.enabled = on;
      if (!on) { day.intensity = bounce.intensity = amb.intensity = 0; if (savedEnv !== undefined) { scene.environment = savedEnv; scene.environmentIntensity = savedEnvI; savedEnv = undefined; } } return api; },
    dispose() { if (envRT) envRT.dispose(); cubeRT.dispose(); pm.dispose(); fog.dispose(); if (floor.dispose) floor.dispose(); },
  };
  api.update(0, null);
  console.log(`[out] built in ${Math.round(performance.now() - t00)} ms`);
  return api;
}
