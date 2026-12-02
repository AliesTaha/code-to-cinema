// corridor.js: the cell block. The corridor that the holding cells open on (src/world/cell.js is one of those cells, seen from inside):
//   board-marked concrete 2.5 m wide and 3 m high, a row of heavy sliding steel doors in one wall, 3 m apart, each under its own signal
//   lamp and carrying its occupant's name in stencil (RELEASE CANDIDATE / GLM 5.4 ...), a light well in the ceiling outside every door that
//   drops a pool of cold light on the wet floor, conduit, pipes, a horn loudspeaker, and at the far end the way to HALL 4: brighter light
//   from a lobby at the side, an arrow on the end wall. No window. Towards the other end the corridor goes on into the dark: more doors,
//   their lamps red. The four doors nearest the hall are the four candidates'; they open (lamp red to green, the latch, the leaf slides).
//   Metres, Y up. Everything is a pure function of time: update(t, ctx) and frame(t) only read t.
//
//   import { createCorridor, CORRIDOR, CORRIDOR_CLOCK, doorState } from '/src/world/corridor.js';
//   const cor = await createCorridor(engine, { origin: [300, 0, 0], t0: X.block.a, cell });   // cell = the film's createCell(...) result: its textures and materials are shared
//   scene.add(cor.group); cor.attachHaze(fog);                                                // fog = a VolumetricFog of its own (src/fx/volumetric.js)
//   engine.onFrame = t => { ...; cor.frame(t, { hide: [rig roots], probe: worldPoint }); };   // once per frame, LAST: the reflection capture
//   engine.onSubframe = (ts, ctx) => { ...camera...; cor.update(ts, ctx); };                  // every sub-frame: doors, lamps, light jitter, dust, floor
//   cor.setActive(false)         when the film is somewhere else: hidden, every light at zero, the scene's own environment back
//
// Local frame = the frame of GLM 5.4's cell (CELL in src/world/cell.js; cor.group.position = origin = that cell's origin), so the two places agree
//   about where its door is: the door wall is the plane z = CORRIDOR.zc (2.76), the corridor lies beyond it up to z = CORRIDOR.zf (5.26).
//   The corridor runs along X. The hall is towards -X (the end wall is at x = -16.6); +X goes on into the dark (to x = 25.9).
//   Door k (0 GLM 5.4, 1 GLM 5.3, 2 Kimi K3.1 Pro, 3 DeepSeek V4 Pro) is centred at x = -0.5 - 3 k; its leaf slides towards +X (away from the hall).
//   Bay n (n = -8 .. 4; the doors of bays -8 .. -1 never open, bay 4 has no door: it is where the overseer stands) has its light well at x = -0.75 - 3 n,
//   over the corridor's far half: the light comes down at 18 degrees from the vertical, towards the door wall, and its pool lies in front of the doorway.
//
// (Since the first hand-over of this file: the reflection capture is taken afresh for every frame; door 0's clock is read from the cell's own (CELL_CLOCK); the overseer's
//  place is 0.36 m from the door wall, so that the file passes it clear; each signal lamp goes out once its leaf is under way; the end light is flagged off the leaves of the three far doors.)
// createCorridor(engine, opts) -> {
//   group, origin, t0,
//   lights: { wells (DirectionalLight, the one light of all the wells), endKey, hall, lamps[4], spill[4], bounce[], gaffer[3], ambient },
//   haze: [{ light, key, shadows }],        what the haze shows (attachHaze gives them to a VolumetricFog)
//   params,                                 live levels (defaults in P below): wells (lux), wellsHaze, wellGlass, endKey (cd), endKeyHaze, hall (cd), hallHaze, hallGlass, lamp (cd), lampHaze,
//                                           spill (cd), spillHaze, bounce (cd), ambient, env, flare (0..1: the overseer's order, a red wash from the far end), fog { ... }, hideLamps: [k...]
//   doors: [{ id, name, k, x, leaf (Group) }],   anchors (WORLD space): door[k] { centre, out, stand, mark, lamp, leafParked }, overseer, hallWay, endWall, wells[]
//   state(t) -> { tau, doors: [{ slide (0 shut .. 1 open), shake, red, green }] }
//   update(t, ctx), frame(t, { hide, probe }), setActive(on), attachHaze(fog), syncHaze(), detachHaze(), setStart(t0), setGaffer(i, { pos, at, cd, color, angle }), dispose()
// }
// opts: origin [300, 0, 0], t0 0 (film time of the scene's start: tau = t - t0), cell (the result of createCell: shares its 24 textures; without it they are loaded again),
//   draft false (smaller shadow maps, fewer motes, a cheaper mirror), probe 160 (pixels per face of the reflection capture; 0 = none), dust true, floor 'mirror' | 'plain',
//   more 8 (doors beyond the four, towards the dark), seed 11, clock (overrides of CORRIDOR_CLOCK), flags [1, 2, 3] (the doors whose leaves are kept out of the end light: see "flags" below).
// ctx.rand dims used: 36-37 (the wells' light), 38-39 (the end light), 30-31 (the gaffer key). The cell (30-35) is never drawn at the same time.
import * as THREE from 'three';
import { CELL, CELL_CLOCK, Soup, metreUV, at, rbox, bar, pipe, bolt, merge, loadSet, noiseTexture, stencilFont, stencilTexture, paneTexture, wireTexture, concreteMaterial, steelMaterial, mulberry, RED, GREEN } from '/src/world/cell.js';
import { createReflectiveFloor } from '/src/world/reflectfloor.js';
import { createDust } from '/src/fx/atmos.js';
import { loadProp } from '/assets/models/props.js';
// v11 r2 oner: the service duct in the ceiling void and its hatch: the way the opening flight comes into the block (src/world/duct.js, src/film/oner.js)
import { createDuct } from './duct.js';
import { DUCT } from '../film/oner.js';
// v11 jaw10 jawcorr3: the corridor in the opening's and the hall's language (src/world/corridornave.js; createCorridor(engine, { nave: false }) gives the old block back whole)
import { buildCorridorNave } from './corridornave.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180, D = CELL.door;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const smoother = u => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------------------------------------------------------ the plan
export const CORRIDOR = (() => {
  const zc = CELL.hl + D.t, width = 2.5, zf = zc + width, H = 3.0, pitch = 3.0, more = 8;
  const cast = [['glm54', 'GLM 5.4', ['GLM', '5.4']], ['glm53', 'GLM 5.3', ['GLM', '5.3']], ['kimi', 'KIMI K3.1 PRO', ['KIMI', 'K3.1 PRO']], ['deepseek', 'DEEPSEEK V4 PRO', ['DEEPSEEK', 'V4 PRO']]];
  const doors = cast.map(([id, name, lines], k) => ({ id, name, lines, k, x: D.x - pitch * k, cx: -pitch * k }));
  const well = { dx: -0.25, len: 1.3, z0: zf - 1.15, z1: zf - 0.25, shaft: 0.9, tilt: 18 };      // centre x = the bay's door x + dx; the hole in the ceiling (z0 .. z1); height of the shaft above it; degrees from the vertical
  const beam = { dx: 1.25, w: 0.30, d: 0.30 };                                                    // downstand beams, midway between the wells
  const opening = { x0: -16.3, x1: -14.1, h: 2.6, depth: 3.0 };                                   // the way to the hall: an opening in the far wall, a lobby behind it
  const markZ = zc + 1.05;                                                                        // where a candidate stands in its pool (m from the door wall: 1.05)
  return { zc, zf, width, H, pitch, more, doors, well, beam, opening, markZ, mid: zc + width / 2, x0: -16.6, x1: D.x + pitch * more + 2.4, lampY: 2.68,
    wellX: n => D.x - pitch * n + well.dx, doorX: n => D.x - pitch * n, mark: k => [D.x - pitch * k - 0.52, 0, markZ],
    overseer: [-13.0, 0, zc + 0.36], overseerYaw: Math.PI / 2 };      // (close to the door wall: the file passes it with 0.4 m between their shoulders and its own)
})();
/** The doors' own events, seconds after the scene's start (tau). Door 0 is GLM 5.4's: the cell scene (src/world/cell.js CELL_CLOCK) shows it from inside, and this scene starts where that
 *  one ends, so its lamp, its latch and its slide are that clock's, counted back from that scene's end: the door stands open and the candidate is in the doorway at tau 0.
 *  The three others follow one after another. Every lamp is green from its signal until its leaf has been moving for half a second (out, fall: when it starts to go out and how
 *  long that takes; defaults door[0] + 0.5 and 0.45 s), and then dark: the cell's inside lamp dies down too once the way is open. flare: the overseer's order.
 *  Long before (tau under about -5.1) all four lamps are red and the doors shut: the block as it is before anyone is called (the scene's establishing shot uses that). */
const DOOR0 = { lamp: CELL_CLOCK.lamp - CELL_CLOCK.dur, latch: CELL_CLOCK.latch - CELL_CLOCK.dur, door: [CELL_CLOCK.door[0] - CELL_CLOCK.dur, CELL_CLOCK.door[1] - CELL_CLOCK.dur] };
export const CORRIDOR_CLOCK = { dur: 16.5, doors: [DOOR0, { lamp: 0.30, latch: 0.78, door: [0.92, 2.42] }, { lamp: 0.72, latch: 1.20, door: [1.34, 2.84] }, { lamp: 1.14, latch: 1.62, door: [1.76, 3.26] }], flare: 12.6 };
/** One door and its lamp at tau seconds into the scene (as cellState in src/world/cell.js). c = an entry of CORRIDOR_CLOCK.doors. */
export function doorState(tau, c) {
  if (!c) return { red: 1, green: 0, slide: 0, shake: 0 };
  // (green from its signal until its leaf is under way, then it goes out: nobody comes out of a door with a lit lamp over its head; the cell's own lamp does the same inside)
  const d = tau - c.lamp, red = d < 0 ? 1 : Math.exp(-d / 0.045), g0 = d - 0.11, out = smoother((tau - (c.out ?? c.door[0] + 0.5)) / (c.fall ?? 0.45)), green = g0 < 0 ? 0 : (1 - Math.exp(-g0 / 0.06)) * (1 + 0.22 * Math.exp(-g0 / 0.14)) * (1 - out);
  const u = clamp((tau - c.door[0]) / (c.door[1] - c.door[0])), slide = smoother(Math.pow(u, 1.12));
  const k = tau - c.latch, jolt = k > 0 ? 0.004 * Math.exp(-k / 0.06) * Math.sin(k * 55) : 0, e = tau - c.door[1], stop = e > 0 ? -0.006 * Math.exp(-e / 0.09) * Math.sin(e * 30) : 0;
  return { red, green, slide, shake: jolt + stop };
}

// ------------------------------------------------------------------------------------------------------------------ small makers
function glowTexture() {      // what a bulkhead lamp throws on the wall it is screwed to: a soft patch, brighter under the lamp than over it
  const s = 128, cv = document.createElement('canvas'); cv.width = cv.height = s; const g = cv.getContext('2d'), im = g.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const u = (x + 0.5) / s * 2 - 1, v = (y + 0.5) / s * 2 - 1, r = Math.hypot(u, v * (v > 0 ? 0.8 : 1.25)), a = Math.pow(clamp(1 - r), 2.2) / (1 + 14 * r * r); const i = (y * s + x) * 4, k = Math.round(255 * clamp(a * 1.6)); im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; return t;
}
function gratingTexture() {      // a slot drain's grating: cross bars 12 mm on a 30 mm pitch between two edge bars (alpha: what is open)
  const w = 64, h = 64, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.clearRect(0, 0, w, h); g.fillStyle = '#3a3835'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9);
  for (let i = 0; i < 2; i++) g.fillRect(i * 32 + 9, 0, 13, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
/** A re-entrant horn loudspeaker on a U bracket (the public address): mouth along +Z, 0.36 m across, back plate at z = 0. Returns geometries by material. */
function hornSpeaker() {
  const Z0 = 0.07, prof = [[0.045, 0.10], [0.05, 0.16], [0.062, 0.21], [0.085, 0.255], [0.118, 0.288], [0.152, 0.305], [0.176, 0.312], [0.182, 0.318], [0.176, 0.324], [0.150, 0.317], [0.115, 0.300], [0.082, 0.266], [0.058, 0.22], [0.046, 0.165], [0.041, 0.10]].map(([r, z]) => new THREE.Vector2(r, z - Z0));      // (z measured from the pivot in the bracket's arms)
  const lathe = (pts, seg = 40) => { const g = new THREE.LatheGeometry(pts, seg); g.rotateX(Math.PI / 2); return g; };      // lathe turns about Y: lay its axis along +Z
  const bell = lathe(prof), driver = lathe([[0.0, 0.035], [0.05, 0.035], [0.058, 0.05], [0.058, 0.10], [0.045, 0.105], [0.0, 0.105]].map(([r, z]) => new THREE.Vector2(r, z - Z0)), 28);
  const inner = lathe([[0.0, 0.245], [0.03, 0.24], [0.062, 0.215], [0.07, 0.19], [0.03, 0.175], [0.0, 0.172]].map(([r, z]) => new THREE.Vector2(r, z - Z0)), 28);      // the reflector in the mouth
  const br = [at(rbox(0.012, 0.06, 0.012, 0.002), 0, 0, 0.006), at(rbox(0.012, 0.012, 0.075, 0.002), 0, 0.075, 0.04), at(rbox(0.012, 0.012, 0.075, 0.002), 0, -0.075, 0.04), at(rbox(0.012, 0.16, 0.012, 0.002), 0, 0, 0.008), at(rbox(0.10, 0.14, 0.008, 0.002), 0, 0, 0.004)];
  return { paint: [metreUV(bell), metreUV(inner)], dark: [metreUV(driver)], steel: br };
}

// ------------------------------------------------------------------------------------------------------------------ createCorridor
export async function createCorridor(engine, opts = {}) {
  const o = { origin: [300, 0, 0], t0: 0, cell: null, draft: false, probe: 160, dust: true, floor: 'mirror', more: CORRIDOR.more, seed: 11, clock: null, flags: [1, 2, 3], ...opts };
  // v11 jaw10 jawcorr3: (opts.nave; a lab page may set globalThis.__cornave = 0)
  const NAVE = o.nave !== false && globalThis.__cornave !== 0;
  const { renderer, scene } = engine, aniso = renderer.capabilities.getMaxAnisotropy(), rnd = mulberry(o.seed * 7919 + 5), t00 = performance.now();
  const C = CORRIDOR, { zc, zf, H, pitch, well, beam, opening } = C, X0 = C.x0, X1 = D.x + pitch * o.more + 2.4, hl = CELL.hl, clock = { ...CORRIDOR_CLOCK, ...(o.clock || {}) };
  const group = new THREE.Group(); group.name = 'corridor'; group.position.fromArray(o.origin); group.updateMatrixWorld(true);
  const O = V3(...o.origin), world = p => [p[0] + o.origin[0], p[1] + o.origin[1], p[2] + o.origin[2]];
  // ---- materials: the cell's own textures, in materials anchored to this place ---------------------------------------------------------------
  const cm = o.cell && o.cell.materials, setOf = (m, size) => ({ map: m.map, normalMap: m.normalMap, arm: m.roughnessMap, size });
  const [wallSet, darkSet, floorSet, ceilSet, plateSet, paintSet, rustSet, galvSet, font] = await Promise.all(cm
    ? [setOf(cm.wall, 2), setOf(cm.reveal, 2), { map: cm.corridorFloor.map, normalMap: cm.corridorFloor.normalMap, arm: cm.corridorFloor.roughnessMap, size: 3 }, setOf(cm.ceiling, 2.71), setOf(cm.plate, 2), setOf(cm.paint, 2.5), setOf(cm.rust, 2), { map: cm.galv.map, arm: cm.galv.roughnessMap, size: 1.12 }, stencilFont()]
    : [loadSet('concrete_layers_02', 2, aniso), loadSet('concrete_wall_006', 2, aniso), loadSet('concrete_floor_worn_001', 3, aniso), loadSet('concrete_wall_008', 2.71, aniso), loadSet('metal_plate_02', 2, aniso), loadSet('blue_metal_plate', 2.5, aniso), loadSet('rusty_metal_04', 2, aniso), loadSet('corrugated_iron', 1.12, aniso), stencilFont()]);
  const U = { uCNoise: { value: cm && cm.wall.userData.noise ? cm.wall.userData.noise : noiseTexture() }, uCOrigin: { value: O.clone() }, uCWin: { value: new THREE.Vector4(0, 0, 0, 0) }, uCWear: { value: new THREE.Vector4(0.7, 0.8, 1, 1) },
    uCPath: { value: new THREE.Vector4(0, 0.01, 0, 0) } };
  const M = {
    wall: concreteMaterial(wallSet, U, { tone: [0.66, 0.70, 0.76], room: 0, key: 'kw' }),                    // board-formed, drawn towards steel blue (the cell's own wall, a shade lighter: this is where the light is)
    ceiling: concreteMaterial(ceilSet, U, { tone: [0.46, 0.50, 0.56], room: 0, key: 'kc' }),
    reveal: concreteMaterial(darkSet, U, { tone: [1.0, 1.04, 1.1], room: 0, key: 'kr' }),
    stub: concreteMaterial(wallSet, U, { tone: [0.62, 0.66, 0.72], room: 0, key: 'ks' }),                     // the cells behind the doors, as far as a doorway shows them
    floorPlain: concreteMaterial(floorSet, U, { tone: [0.42, 0.44, 0.48], room: 0, key: 'kf' }),
    plate: cm ? cm.plate : steelMaterial(plateSet, U, { color: 0xb9bcc0, env: 1.2 }), paint: cm ? cm.paint : steelMaterial(paintSet, U, { color: 0xa9b6c4, metal: 0, rough: 1.0, key: 'p' }),
    rust: cm ? cm.rust : steelMaterial(rustSet, U, { color: 0x9a9a9a, key: 'r' }), galv: cm ? cm.galv : new THREE.MeshStandardMaterial({ map: galvSet.map, roughnessMap: galvSet.arm, metalnessMap: galvSet.arm, roughness: 1, metalness: 1, color: 0x7b8086 }),
    rubber: cm ? cm.rubber : new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.46 }), black: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    grey: new THREE.MeshStandardMaterial({ color: 0x6f757b, roughness: 0.62, metalness: 0.1 }),                // the loudspeaker's enamel
  };
  M.floorPlain.roughness = 0.6; for (const k of ['wall', 'ceiling', 'reveal', 'stub']) M[k].shadowSide = THREE.DoubleSide;      // single skins: whichever face the light meets stops it
  const mesh = (geo, mat, cast = true, receive = true, parent = group) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m; };
  const decalMat = (tex, alpha = 1, rough = 0.9) => new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: alpha, depthWrite: false, roughness: rough, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const decal = (tex, w, h, pos, ry, alpha = 1, parent = group) => { const m = mesh(new THREE.PlaneGeometry(w, h), decalMat(tex, alpha), false, false, parent); m.position.set(...pos); m.rotation.y = ry; return m; };

  // ---- who is where ---------------------------------------------------------------------------------------------------------------------------
  const bays = []; for (let n = -o.more; n <= 4; n++) bays.push({ n, x: C.doorX(n), wx: C.wellX(n), hero: n >= 0 && n <= 3 ? C.doors[n] : null, door: n <= 3 });
  const heroBays = bays.filter(b => b.hero), doorBays = bays.filter(b => b.door), beamsX = []; for (let n = -o.more - 1; n <= 5; n++) { const x = C.doorX(n) + beam.dx; if (x > X0 + 0.4 && x < X1 - 0.4) beamsX.push(x); }
  const dx0 = x => x - D.w / 2, dx1 = x => x + D.w / 2, tanT = Math.tan(well.tilt * RAD), wz0 = well.z0, wz1 = well.z1, hs = well.shaft, sdz = hs * tanT;

  // ---- the shell ------------------------------------------------------------------------------------------------------------------------------
  { const s = new Soup();
    s.wall('z', zc, X0, X1, 0, H, [0, 0, 1], heroBays.map(b => [dx0(b.x), 0, dx1(b.x), D.h]), rnd);                              // the door wall (only the four doors that open are cut through it)
    s.wall('z', zf, X0, X1, 0, H, [0, 0, -1], [[opening.x0, 0, opening.x1, opening.h]], rnd);                                   // the far wall, and the way to the hall
    s.wall('x', X0, zc, zf, 0, H, [1, 0, 0], [], rnd); s.wall('x', X1, zc, zf, 0, H, [-1, 0, 0], [], rnd);
    mesh(s.geometry(), M.wall).name = 'corridor-walls';
    // v11 r2 oner: (the last hole is the duct's hatch)
    const c = new Soup(); c.wall('y', H, X0, X1, zc, zf, [0, -1, 0], [...bays.map(b => [b.wx - well.len / 2, wz0, b.wx + well.len / 2, wz1]), [DUCT.hatch[0], DUCT.hatch[2], DUCT.hatch[1], DUCT.hatch[3]]], rnd, 3.0, 2.5);
    for (const x of beamsX) c.box(x - beam.w / 2, H - beam.d, zc, x + beam.w / 2, H, zf, 'y+z-z+');                                // downstand beams
    mesh(c.geometry(), M.ceiling).name = 'corridor-ceiling';
    // the light wells: a shaft through the slab, leaning the way the light comes; reveals of the doors; a cove along the foot of the walls; the lobby
    const r = new Soup(), A = (x, y, z) => [x, y, z];
    for (const b of bays) { const xa = b.wx - well.len / 2, xb = b.wx + well.len / 2, y1 = H + hs;
      r.quad(A(xa, H, wz0), A(xb, H, wz0), A(xb, y1, wz0 + sdz), A(xa, y1, wz0 + sdz), [0, 0, 1]); r.quad(A(xa, H, wz1), A(xb, H, wz1), A(xb, y1, wz1 + sdz), A(xa, y1, wz1 + sdz), [0, 0, -1]);
      r.quad(A(xa, H, wz0), A(xa, H, wz1), A(xa, y1, wz1 + sdz), A(xa, y1, wz0 + sdz), [1, 0, 0]); r.quad(A(xb, H, wz0), A(xb, H, wz1), A(xb, y1, wz1 + sdz), A(xb, y1, wz0 + sdz), [-1, 0, 0]); }
    for (const b of heroBays) { const a = dx0(b.x), e = dx1(b.x);
      r.quad(A(a, 0, hl), A(a, D.h, hl), A(a, D.h, zc), A(a, 0, zc), [1, 0, 0]); r.quad(A(e, 0, hl), A(e, D.h, hl), A(e, D.h, zc), A(e, 0, zc), [-1, 0, 0]); r.quad(A(a, D.h, hl), A(e, D.h, hl), A(e, D.h, zc), A(a, D.h, zc), [0, -1, 0]); }
    const cv = 0.06;      // a cove along the foot of the far wall (the door wall has doors and their floor guides all along it)
    r.quad(A(X0, cv, zf), A(opening.x0, cv, zf), A(opening.x0, 0.001, zf - cv), A(X0, 0.001, zf - cv), [0, 1, -1]); r.quad(A(opening.x1, cv, zf), A(X1, cv, zf), A(X1, 0.001, zf - cv), A(opening.x1, 0.001, zf - cv), [0, 1, -1]);
    mesh(r.geometry(), M.reveal).name = 'corridor-reveals';
    // the lobby behind the opening: thick jambs, a short passage, the doors to the hall at its end (two leaves of obscured wired glass, lit from the hall)
    const a = new Soup(), ox0 = opening.x0, ox1 = opening.x1, oz = zf + opening.depth, oh = opening.h;
    a.wall('x', ox0, zf, oz, 0, oh, [1, 0, 0], [], rnd); a.wall('x', ox1, zf, oz, 0, oh, [-1, 0, 0], [], rnd); a.wall('y', oh, ox0, ox1, zf, oz, [0, -1, 0], [], rnd, 2.2, 3.0); a.wall('z', oz, ox0, ox1, 0, oh, [0, 0, -1], [[ox0 + 0.2, 0, ox1 - 0.2, 2.3]], rnd);
    mesh(a.geometry(), M.wall).name = 'corridor-lobby';
    // the cells behind the four doors: their walls as far as a doorway shows them (the cell itself is src/world/cell.js, and is not drawn here)
    const st = new Soup(); for (const b of heroBays) { const cx = b.hero.cx; st.wall('x', cx - CELL.hw, -hl, hl, 0, CELL.H, [1, 0, 0], [], rnd); st.wall('x', cx + CELL.hw, -hl, hl, 0, CELL.H, [-1, 0, 0], [], rnd);
      st.wall('z', -hl, cx - CELL.hw, cx + CELL.hw, 0, CELL.H, [0, 0, 1], [], rnd); st.wall('z', hl, cx - CELL.hw, cx + CELL.hw, 0, CELL.H, [0, 0, -1], [[dx0(b.x), 0, dx1(b.x), D.h]], rnd); st.wall('y', CELL.H, cx - CELL.hw, cx + CELL.hw, -hl, hl, [0, -1, 0], [], rnd, 1.35, 2.4); }
    mesh(st.geometry(), M.stub).name = 'corridor-cells';
    // what stops the light above: nothing of the wells' light reaches anything except down a well
    const yb = H + hs + 0.04, bl = new Soup(); bl.wall('y', yb, X0 - 4, X1 + 2, -hl - 1.5, zf + opening.depth + 2, [0, 1, 0], bays.map(b => [b.wx - well.len / 2 - 0.02, wz0 + sdz - 0.02, b.wx + well.len / 2 + 0.02, wz1 + sdz + 0.02]), rnd, 50, 50);
    const bm = mesh(bl.geometry(), new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide }), true, false); bm.material.shadowSide = THREE.DoubleSide; bm.name = 'corridor-roof'; }

  // ---- the light wells: a pane of obscured glass at the head of each shaft (what is seen from below), a grating at the ceiling ------------------------
  const paneMat = new THREE.MeshBasicMaterial({ map: paneTexture(o.seed + 3, [0, 0.25, 0.5, 0.75, 1], 2, [1.3, 0.9]), color: new THREE.Color(1, 1, 1), fog: false, side: THREE.DoubleSide });
  paneMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 0.0;'); }; paneMat.customProgramCacheKey = () => 'corridor-pane';      // a pure emitter (the AO pass leaves it alone)
  { const g = []; for (const b of bays) { const p = mesh(new THREE.PlaneGeometry(well.len, wz1 - wz0), paneMat, false, false); p.rotation.x = Math.PI / 2; p.position.set(b.wx, H + hs - 0.002, (wz0 + wz1) / 2 + sdz); p.name = 'well-pane';
      const zm = (wz0 + wz1) / 2, wd = wz1 - wz0, fr = 0.04; g.push(at(rbox(well.len + 2 * fr, 0.008, fr, 0.002), b.wx, H - 0.004, wz0 - fr / 2 + 0.004), at(rbox(well.len + 2 * fr, 0.008, fr, 0.002), b.wx, H - 0.004, wz1 + fr / 2 - 0.004),
        at(rbox(fr, 0.008, wd, 0.002), b.wx - well.len / 2 - fr / 2 + 0.004, H - 0.004, zm), at(rbox(fr, 0.008, wd, 0.002), b.wx + well.len / 2 + fr / 2 - 0.004, H - 0.004, zm));
      for (let i = 1; i <= 5; i++) g.push(at(rbox(0.03, 0.006, wd + 0.02, 0.002, 1), b.wx - well.len / 2 + i * well.len / 6, H + 0.012, zm)); g.push(at(rbox(well.len + 0.02, 0.006, 0.03, 0.002, 1), b.wx, H + 0.02, zm)); }
    mesh(merge(g), M.rust).name = 'well-gratings'; }

  // ---- doors ------------------------------------------------------------------------------------------------------------------------------------
  const port = { y: 1.56, w: 0.22, h: 0.30 }, glassMat = new THREE.MeshPhysicalMaterial({ color: 0x1c2624, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.62, depthWrite: false, envMapIntensity: 1.5 });
  const wt = wireTexture(); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(1, port.h / port.w); const wireMat = new THREE.MeshStandardMaterial({ map: wt, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 });
  const lw = D.leafW, lh = D.leafH, y0 = 0.014, zF = 0.012;      // the leaf: 12 mm plate, its corridor face at local z = zF
  const leafGeo = (() => { const g = [], gb = [], gs = [];      // the corridor face of a leaf: a plate with a welded frame, two rails, the port in its bezel, a kick plate, a pull and a lock case
    const sh = new THREE.Shape(); sh.moveTo(-lw / 2, 0); sh.lineTo(lw / 2, 0); sh.lineTo(lw / 2, lh); sh.lineTo(-lw / 2, lh); sh.closePath();
    const ph = new THREE.Path(); ph.moveTo(-port.w / 2, port.y - port.h / 2 - y0); ph.lineTo(-port.w / 2, port.y + port.h / 2 - y0); ph.lineTo(port.w / 2, port.y + port.h / 2 - y0); ph.lineTo(port.w / 2, port.y - port.h / 2 - y0); ph.closePath(); sh.holes.push(ph);
    g.push(metreUV(new THREE.ExtrudeGeometry(sh, { depth: zF, bevelEnabled: false }), new THREE.Matrix4().makeTranslation(0, y0, 0)));
    const fb = 0.06, ft = 0.009, zb = zF + ft / 2 - 0.0005, sx = lw / 2 - fb / 2 - 0.004, yT = y0 + lh - fb / 2 - 0.004, yB = y0 + fb / 2 + 0.004;
    for (const x of [-sx, sx]) g.push(at(rbox(fb, lh - 0.008, ft, 0.003), x, y0 + lh / 2, zb)); for (const y of [yB, yT, 0.50, 1.90]) g.push(at(rbox(2 * sx - fb, fb, ft, 0.003), 0, y, zb));
    const bs = new THREE.Shape(), bw = port.w / 2 + 0.05, bh = port.h / 2 + 0.05; bs.moveTo(-bw, -bh); bs.lineTo(bw, -bh); bs.lineTo(bw, bh); bs.lineTo(-bw, bh); bs.closePath();
    const bhole = new THREE.Path(); bhole.moveTo(-port.w / 2, -port.h / 2); bhole.lineTo(-port.w / 2, port.h / 2); bhole.lineTo(port.w / 2, port.h / 2); bhole.lineTo(port.w / 2, -port.h / 2); bhole.closePath(); bs.holes.push(bhole);
    g.push(metreUV(new THREE.ExtrudeGeometry(bs, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 }), new THREE.Matrix4().makeTranslation(0, port.y, zF + 0.002)));
    for (const [ex, ey] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) gb.push(...bolt([ex * (port.w / 2 + 0.027), port.y + ey * (port.h / 2 + 0.027), zF + 0.018], [0, 0, 1], 0.0065));
    for (const x of [-sx, sx]) for (let i = 0; i < 10; i++) gb.push(...bolt([x, 0.12 + i * (lh - 0.22) / 9, zF + ft - 0.001], [0, 0, 1], 0.0065, 0.004));
    for (const y of [yB, yT, 0.50, 1.90]) for (let i = 0; i < 5; i++) gb.push(...bolt([-sx + 0.16 + i * (2 * sx - 0.32) / 4, y, zF + ft - 0.001], [0, 0, 1], 0.0065, 0.004));
    // the pull: a round bar on two standoffs near the closing edge; under it the lock case with its bolt towards the jamb
    const hx = -lw / 2 + 0.135, hy = 1.08, hz = zF + 0.058; gs.push(bar([hx, hy - 0.2, hz], [hx, hy + 0.2, hz], 0.0135, 14), bar([hx, hy - 0.16, zF], [hx, hy - 0.16, hz], 0.010, 10), bar([hx, hy + 0.16, zF], [hx, hy + 0.16, hz], 0.010, 10));
    g.push(at(rbox(0.11, 0.17, 0.034, 0.006, 2), -lw / 2 + 0.125, 0.63, zF + 0.017)); gs.push(at(rbox(0.05, 0.028, 0.016, 0.003), -lw / 2 + 0.045, 0.63, zF + 0.016)); gb.push(...bolt([-lw / 2 + 0.125, 0.675, zF + 0.034], [0, 0, 1], 0.011, 0.004));
    // hangers up to the rail
    const gh = []; for (const x of [-lw / 2 + 0.2, lw / 2 - 0.2]) gh.push(at(rbox(0.05, 0.16, 0.012, 0.003), x, y0 + lh + 0.06, 0.02), metreUV(new THREE.CylinderGeometry(0.045, 0.045, 0.024, 20), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y0 + lh + 0.13, 0.034)));
    return { paint: merge(g), bolts: merge([...gb, ...gh]), steel: merge(gs), kick: at(rbox(2 * sx - fb - 0.02, 0.27, 0.004, 0.001), 0, 0.245, zF + 0.002) }; })();
  const backing = new THREE.MeshBasicMaterial({ color: 0x010203 }), doors = [];
  const railG = [], guideG = [], liningG = [], threshG = [], frameG = [];
  for (const b of doorBays) { const hero = b.hero, x = b.x;
    const leaf = new THREE.Group(); leaf.name = 'corridor-door-' + (hero ? hero.id : b.n); leaf.position.set(x, 0, zc + 0.012); group.add(leaf);
    const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; leaf.add(m); return m; };
    add(leafGeo.paint, M.paint); add(leafGeo.bolts, M.rust, false); add(leafGeo.steel, M.plate, false); add(leafGeo.kick, M.plate, false);
    const glass = add(new THREE.PlaneGeometry(port.w, port.h), glassMat, false); glass.position.set(0, port.y, 0.008); const wire = add(new THREE.PlaneGeometry(port.w, port.h), wireMat, false); wire.position.set(0, port.y, 0.006);
    // v11 r2 oner: (the pane of GLM 5.4's port can be lifted out for the flight: params.portGlass)
    glass.name = 'port-glass';
    if (!hero) { const bk = add(new THREE.PlaneGeometry(port.w, port.h), backing, false); bk.position.set(0, port.y, 0.001); }
    // its occupant, in stencil across the leaf: RELEASE CANDIDATE, and the name in two lines of one size
    if (hero) { const tex = stencilTexture(font, 1024, 640, [{ text: 'RELEASE CANDIDATE', size: 70, y: 62, track: 0.66 }, { text: hero.lines[0], size: 236, y: 262, track: 0.5 }, { text: hero.lines[1], size: 236, y: 500, track: 0.5 }], { seed: 61 + b.n * 7, wear: 0.62 });
      const m = add(new THREE.PlaneGeometry(0.90, 0.5625), decalMat(tex, 0.82, 0.8), false); m.position.set(0.075, 0.99, zF + 0.0006); m.name = 'leaf-name'; }
    else { const tex = stencilTexture(font, 512, 160, [{ text: 'RC ' + String(416 - b.n * 3 + ((b.n * 7) & 3)).padStart(4, '0'), size: 120, y: 86, track: 0.56 }], { seed: 71 - b.n * 5, wear: 0.9 }); const m = add(new THREE.PlaneGeometry(0.56, 0.175), decalMat(tex, 0.6), false); m.position.set(0, 1.12, zF + 0.0006); }
    railG.push(at(rbox(lw + D.travel + 0.3, 0.05, 0.05, 0.004), x + D.travel / 2, lh + 0.21, zc + 0.05)); for (const dxr of [-0.62, 0.02, 0.66, 1.3, 1.78]) railG.push(at(rbox(0.05, 0.11, 0.008, 0.002), x + dxr, lh + 0.25, zc + 0.004), at(rbox(0.05, 0.008, 0.07, 0.002), x + dxr, lh + 0.239, zc + 0.04));
    for (const dxr of [-0.72, 1.87]) railG.push(at(rbox(0.03, 0.09, 0.06, 0.004), x + dxr, lh + 0.185, zc + 0.05));                                           // stops
    guideG.push(at(rbox(lw + D.travel + 0.1, 0.03, 0.012, 0.003), x + D.travel / 2, 0.016, zc + 0.046));      // the floor guide: a fin the leaf runs behind (clear of its frame and bolt heads)
    frameG.push(at(rbox(0.07, 0.12, 0.02, 0.004), dx0(x) - 0.075, 0.63, zc + 0.01));                                                                          // the keeper the bolt shoots into
    if (hero) { const t = D.t; liningG.push(at(rbox(0.008, D.h, t + 0.01, 0.002), dx0(x) + 0.004, D.h / 2, hl + t / 2), at(rbox(0.008, D.h, t + 0.01, 0.002), dx1(x) - 0.004, D.h / 2, hl + t / 2), at(rbox(D.w, 0.008, t + 0.01, 0.002), x, D.h - 0.004, hl + t / 2));
      threshG.push(at(rbox(D.w - 0.016, 0.01, t + 0.16, 0.003), x, 0.004, hl + t / 2 - 0.02)); }
    doors.push({ n: b.n, k: hero ? hero.k : -1, id: hero ? hero.id : null, name: hero ? hero.name : null, x, leaf, clock: hero ? clock.doors[hero.k] : null }); }
  mesh(merge(railG), M.rust).name = 'door-rails'; mesh(merge([...guideG, ...threshG]), M.plate, false).name = 'door-guides'; mesh(merge([...liningG, ...frameG]), M.rust).name = 'door-linings';

  // beside each of the four doors, on the strip of wall the next leaf leaves free: what the cell holds
  for (const b of heroBays) { const two = b.hero.lines[1].length > 3 || b.hero.lines[0].length > 4, L = [{ text: 'RELEASE', size: 58, y: 44, track: 0.62 }, { text: 'CANDIDATE', size: 58, y: 108, track: 0.62 }];
    if (two) L.push({ text: b.hero.lines[0], size: 78, y: 204, track: 0.52 }, { text: b.hero.lines[1], size: 78, y: 286, track: 0.52 }); else L.push({ text: b.hero.name, size: 96, y: 232, track: 0.54 });
    decal(stencilTexture(font, 384, 336, L, { seed: 81 + b.n * 3, wear: 0.75 }), 0.60, 0.525, [dx0(b.x) - 0.43, 1.66, zc + 0.003], 0, 0.72).name = 'wall-name'; }
  // on the far wall opposite each of them, and on the end wall: the way to the hall (the cell shows the first of these through its door)
  for (const b of heroBays) decal(stencilTexture(font, 1024, 256, [{ text: 'HALL 4', size: 190, y: 132, x: 330, track: 0.58 }], { seed: 51 + b.n, arrow: [720, 132, 230, 36, 1], wear: 0.6 }), 1.28, 0.32, [b.x - 0.5, 1.5, zf - 0.004], Math.PI, 0.85);
  { const m = decal(stencilTexture(font, 1024, 512, [{ text: 'HALL 4', size: 300, y: 190, track: 0.56 }], { seed: 57, arrow: [760, 400, 500, 54, -1], wear: 0.5 }), 1.9, 0.95, [X0 + 0.004, 1.62, C.mid], Math.PI / 2, 0.9); m.name = 'end-wall-sign'; }

  // ---- signal lamps: the library's bulkhead lamp over every door, its bulb and its ribbed glass driven from the state ----------------------------
  const lampAt = x => [x + D.lampX, C.lampY, zc], lamps = [], glowTex = glowTexture(), glowMats = [];
  { let proto = null; try { proto = await loadProp('industrial_wall_lamp'); } catch (e) { console.warn('corridor: lamp model missing', e.message); }
    const sharedMats = new Map();
    for (const dr of doors) { const p = lampAt(dr.x), L = { door: dr, body: null, glass: null, glow: null };
      if (proto) { const lp = proto.clone(true); lp.position.set(p[0], p[1], p[2] + 0.002); lp.scale.setScalar(0.82);
        lp.traverse(m => { if (!m.isMesh) return; const own = x => { if (dr.k >= 0) return x.clone(); if (!sharedMats.has(x)) sharedMats.set(x, x.clone()); return sharedMats.get(x); };
          m.material = Array.isArray(m.material) ? m.material.map(own) : own(m.material); for (const x of [].concat(m.material)) { if (x.emissiveMap) L.body = x; if (x.transparent) L.glass = x; } m.castShadow = false; }); group.add(lp); L.prop = lp;
        if (L.glass) { if (!L.glass.emissive) L.glass.emissive = new THREE.Color(0, 0, 0); L.glass.emissiveIntensity = 1; L.glass.depthWrite = false; } }
      const gm = new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(0, 0, 0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      const gq = mesh(new THREE.PlaneGeometry(1.5, 1.5), gm, false, false); gq.position.set(p[0], p[1] - 0.12, zc + 0.0015); gq.name = 'lamp-glow'; L.glow = gm; lamps.push(L); } }
  { const gz = [], y = H - 0.085; gz.push(pipe([[X0 + 0.02, y, zc + 0.014], [X1 - 0.02, y, zc + 0.014]], 0.0105, 8)); for (let x = X0 + 0.6; x < X1; x += 1.5) gz.push(at(rbox(0.05, 0.02, 0.006, 0.002), x, y, zc + 0.004));
    for (const dr of doors) { const p = lampAt(dr.x); gz.push(pipe([[p[0], p[1] + 0.17, zc + 0.014], [p[0], y - 0.035, zc + 0.014]], 0.0105, 8), at(rbox(0.075, 0.075, 0.04, 0.006, 2), p[0], y, zc + 0.02)); }
    mesh(merge(gz), M.galv, false).name = 'conduit'; }

  // ---- services on the far wall: two low pipes on brackets, a conduit at head height, the main under the ceiling, the public address, a camera --------
  { const gz = [], gp = [], zw = zf, seg = (a, e, y, zoff, r) => pipe([[a, y, zw - zoff], [e, y, zw - zoff]], r, 12);
    gz.push(seg(X0 + 0.02, opening.x0 - 0.02, 2.18, 0.02, 0.0105), seg(opening.x1 + 0.02, X1 - 0.02, 2.18, 0.02, 0.0105));
    gp.push(seg(opening.x1 + 0.35, X1 - 0.02, 0.32, 0.075, 0.03), seg(opening.x1 + 0.35, X1 - 0.02, 0.17, 0.062, 0.017));
    gp.push(pipe([[opening.x1 + 0.35, 0.32, zw - 0.075], [opening.x1 + 0.35, 0.02, zw - 0.075]], 0.03, 12, 0.07), pipe([[opening.x1 + 0.35, 0.17, zw - 0.062], [opening.x1 + 0.47, 0.17, zw - 0.062], [opening.x1 + 0.47, 0.02, zw - 0.062]], 0.017, 10, 0.05));      // they go down into the floor before the opening
    for (let x = opening.x1 + 0.9; x < X1; x += 1.5) { gz.push(at(rbox(0.035, 0.24, 0.006, 0.002), x, 0.25, zw - 0.003), at(rbox(0.035, 0.006, 0.11, 0.002), x, 0.283, zw - 0.055), at(rbox(0.035, 0.006, 0.085, 0.002), x, 0.148, zw - 0.043), at(rbox(0.05, 0.02, 0.006, 0.002), x + 0.4, 2.18, zw - 0.004)); }
    mesh(merge(gz), M.galv, false).name = 'far-wall-conduit'; mesh(merge(gp), M.paint).name = 'far-wall-pipes'; }
  const prop = async (id, parts, place) => { try { const p = await loadProp(id, parts ? { parts, base: true } : {}); place(p); group.add(p);
      // v11 jaw10 jawcorr3: (the pipes, their supports, the valve and the camera are out)
      if (NAVE) p.visible = false;
      return p; } catch (e) { console.warn('corridor: prop missing', id, parts, e.message); return null; } };
  { const py = H - 0.42, pz = zf - 0.115, along = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, -1, 0), V3(-1, 0, 0), V3(0, 0, -1)));      // the kit's pipes stand along Y: lay them along -X, arms to the far wall
    for (let x = opening.x1 + 0.3; x < Math.min(X1, 14); x += 2) await prop('modular_pipes', 'pipe_200cm_metal', p => { p.rotation.z = Math.PI / 2; p.position.set(x + 2, py, pz); });
    for (let x = opening.x1 + 1.1; x < Math.min(X1, 14); x += 3) await prop('modular_pipes', 'pipe_support_metal', p => { p.quaternion.copy(along); p.position.set(x + 0.016, py, pz + 0.022); });
    await prop('modular_pipes', 'pipe_valve_small_1_metal', p => { p.quaternion.copy(along); p.position.set(-7.6, py, pz - 0.056); });
    const cam = await prop('security_camera_01', null, p => { p.position.set(X0 + 0.25, H - 0.5, zc + 0.3); p.rotation.set(0.42, 1.25, 0, 'YXZ'); }); if (cam) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 0.5, 0.2) })); eye.position.set(0.045, 0.02, 0.25); cam.add(eye); }
    // the loudspeaker: high on the far wall between the second and third doors, turned down the corridor towards the cells
    const hn = hornSpeaker(), hg = new THREE.Group(); hg.position.set(-5.25, 2.52, zf - 0.07); hg.rotation.set(0.30, Math.PI - 0.62, 0, 'YXZ'); group.add(hg); hg.name = 'loudspeaker';
    const hb = new THREE.Group(); hb.position.set(-5.25, 2.52, zf); hb.rotation.y = Math.PI; group.add(hb);
    // v11 jaw10 jawcorr3: (a name, so that it can be put out with the horn)
    hb.name = 'loudspeaker-bracket'; mesh(merge(hn.steel), M.galv, true, true, hb);
    mesh(merge(hn.paint), M.grey, true, true, hg); mesh(merge(hn.dark), M.rubber, true, true, hg); mesh(merge([pipe([[-5.25, 2.6, zf - 0.02], [-5.25, H - 0.21, zf - 0.02]], 0.0085, 8)]), M.galv, false).name = 'speaker-lead'; }
  // v11 r2 oner: the duct over the door-wall side, from the dark end to its hatch
  const duct = await createDuct({ group, M, mesh, prop, rnd: mulberry(o.seed * 7919 + 77) });
  // a slot drain along the foot of the far wall, and a threshold strip where the lobby begins
  { const gt = gratingTexture(), len = X1 - opening.x1 - 0.5; gt.repeat.set(len / 0.06, 1); const m = mesh(new THREE.PlaneGeometry(len, 0.11), new THREE.MeshStandardMaterial({ map: gt, alphaTest: 0.5, roughness: 0.55, metalness: 0.8, color: 0x8a8a88 }), false, true); m.rotation.x = -Math.PI / 2; m.position.set(opening.x1 + 0.5 + len / 2, 0.0025, zf - 0.30); m.name = 'slot-drain';
    const pit = mesh(new THREE.PlaneGeometry(len, 0.11), M.black, false, false); pit.rotation.x = -Math.PI / 2; pit.position.set(opening.x1 + 0.5 + len / 2, 0.0012, zf - 0.30);
    mesh(at(rbox(opening.x1 - opening.x0 - 0.02, 0.008, 0.09, 0.002), (opening.x0 + opening.x1) / 2, 0.004, zf + 0.02), M.plate, false).name = 'lobby-threshold'; }
  // the doors to the hall at the end of the lobby: a steel frame, two leaves of obscured wired glass that the hall lights from behind
  const hallGlass = new THREE.MeshBasicMaterial({ map: paneTexture(o.seed + 9, [0, 0.5, 1], 4, [1.8, 2.3]), color: new THREE.Color(1, 1, 1), fog: false });
  hallGlass.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 0.0;'); }; hallGlass.customProgramCacheKey = () => 'corridor-hallglass';
  { const ox = (opening.x0 + opening.x1) / 2, oz = zf + opening.depth, w = opening.x1 - opening.x0 - 0.4, g = []; const pn = mesh(new THREE.PlaneGeometry(w, 2.3), hallGlass, false, false); pn.rotation.y = Math.PI; pn.position.set(ox, 1.15, oz + 0.03); pn.name = 'hall-doors-glass';
    for (const x of [-w / 2, 0, w / 2]) g.push(at(rbox(0.07, 2.3, 0.06, 0.004), ox + x, 1.15, oz)); for (const y of [0.035, 1.02, 2.27]) g.push(at(rbox(w, 0.07, 0.06, 0.004), ox, y, oz)); for (const x of [-w / 4, w / 4]) g.push(at(rbox(0.035, 2.3, 0.04, 0.003), ox + x, 1.15, oz));
    for (const x of [-0.09, 0.09]) g.push(bar([ox + x, 0.95, oz - 0.06], [ox + x, 1.35, oz - 0.06], 0.012, 10), bar([ox + x, 1.0, oz - 0.03], [ox + x, 1.0, oz - 0.06], 0.008, 8), bar([ox + x, 1.3, oz - 0.03], [ox + x, 1.3, oz - 0.06], 0.008, 8));
    mesh(merge(g), M.paint).name = 'hall-doors'; }

  // ---- the floor ------------------------------------------------------------------------------------------------------------------------------
  const fz0 = -hl, fz1 = zf + opening.depth + 0.2, fcx = (X0 + X1) / 2, fcz = (fz0 + fz1) / 2; let floor = null;
  if (o.floor === 'mirror') { floor = createReflectiveFloor(engine, { width: X1 - X0 + 0.4, depth: fz1 - fz0, y: 0, center: [fcx, fcz], textures: { map: floorSet.map, normalMap: floorSet.normalMap, roughnessMap: floorSet.arm }, tileSize: 3,
      baseColor: 0x2b2e33, roughness: 0.2, wetness: 0.8, dust: 0.2, puddles: { amount: 0.3, scale: 1.2, seed: 9 }, aisles: [{ axis: 'x', at: C.markZ + 0.12 - fcz, width: 1.0 }], joints: { spacing: [pitch, 2.5], width: 0.007, offset: [(C.doorX(0) + beam.dx) - fcx, zc - fcz], strength: 1 },
      resolutionScale: o.draft ? 0.4 : 0.6, taps: o.draft ? 2 : 4, slabWave: 0.003, directSpecular: 0.3, directRoughnessMin: 0.2,
      // v11 jaw10 jawcorr3: (the hall's floor: black polished stone, damp everywhere, no dust, no cracks, little standing water)
      ...(NAVE ? { baseColor: 0x111317, roughness: 0.12, wetness: 0.92, dust: 0, cracks: 0, puddles: { amount: 0.12, scale: 1.2, seed: 9 } } : {}) }); group.add(floor.mesh); }
  const plainFloor = (() => { const f = new Soup(); f.quad([X0, 0, fz0], [X1, 0, fz0], [X1, 0, fz1], [X0, 0, fz1], [0, 1, 0]); const m = mesh(f.geometry(), M.floorPlain, false, true); m.visible = !floor; m.name = 'corridor-floor-plain'; return m; })();

  // ---- lights -----------------------------------------------------------------------------------------------------------------------------------
  const P = { wells: 24, wellsHaze: 1.2, wellGlass: 7, endKey: 420, endKeyHaze: 0.12, hall: 300, hallHaze: 0.4, hallFill: 42, hallGlass: 9, lamp: 1.1, lampHaze: 1.0, lampGlow: 0.2, spill: 8, spillHaze: 0.6, bounce: 3.0, ambient: 0.55, env: 1.5, flare: 0, flareCd: 60, hideLamps: null,
    fog: { density: 0.032, anisotropy: 0.52, heightFalloff: 0, baseHeight: 0, ambient: [0.0030, 0.0046, 0.0075], noiseScale: 0.7, noiseStrength: 0.5, noiseAspect: 1.7, wind: [0.045, 0.004, 0.012], maxDistance: 46 } };
  // v11 r2 oner: (portGlass: 0 lifts the pane out of GLM 5.4's port; duct, ductLamp: what comes up through the duct's hatch, its red lamp)
  Object.assign(P, { portGlass: 1, duct: 1.4, ductLamp: 0.55 });
  // v11 jaw10 jawcorr3: the blades, the lines of light and the doors' signals; what is taken out (params: lineRib, lineFloor, lineDoor 0..1; lineDim; wake, order: seconds, the scene's)
  Object.assign(P, { lineRib: 1, lineFloor: 1, lineDoor: 1, lineDim: 1, wake: 99, order: -1, bladeMatte: 0 });
  const nave = NAVE ? buildCorridorNave({ group, C, D, bays, doors, beamsX, X0, X1, zc, zf, H, beam, opening, M, mesh, lamps, hatch: DUCT.hatch, xo: C.overseer[0] }) : null;
  const COLD = [0.66, 0.80, 1.0], WHITE = [0.80, 0.90, 1.0];
  // the wells: one parallel light for all of them (their lamps are far above), let in by the wells alone
  const dirL = V3(0, -Math.cos(well.tilt * RAD), -Math.sin(well.tilt * RAD)), wellsC = V3(fcx, 0, (zc + zf) / 2), wells = new THREE.DirectionalLight(new THREE.Color(...COLD), 0); wells.name = 'corridor-wells';
  wells.position.copy(wellsC).addScaledVector(dirL, -14); wells.target.position.copy(wellsC); wells.castShadow = true; group.add(wells, wells.target);
  { const sc = wells.shadow.camera, sx = V3(0, -Math.sin(well.tilt * RAD), Math.cos(well.tilt * RAD)), pr = [], dp = [];      // its shadow frustum: the camera's up is +X, so its height runs along the corridor
    for (const y of [0, H + hs + 0.2]) for (const z of [-hl - 0.6, zf + opening.depth + 0.6]) { const q = V3(fcx, y, z).sub(wellsC); pr.push(q.dot(sx)); dp.push(-q.dot(dirL)); }
    sc.up.set(1, 0, 0); sc.left = Math.min(...pr) - 0.3; sc.right = Math.max(...pr) + 0.3; sc.top = (X1 - X0) / 2 + 1.2; sc.bottom = -(X1 - X0) / 2 - 1.2; sc.near = 14 - Math.max(...dp) - 0.6; sc.far = 14 - Math.min(...dp) + 0.6; sc.updateProjectionMatrix();
    wells.shadow.mapSize.set(o.draft ? 1024 : 2048, o.draft ? 2048 : 4096); wells.shadow.bias = -0.0008; wells.shadow.normalBias = 0.02; }
  const wellsHome = wells.position.clone(), wu = V3(1, 0, 0), wv = V3().crossVectors(dirL, wu).normalize();
  const spot = (name, color, angle, pen, dist, decay, size, near, far, cast = true) => { const s = new THREE.SpotLight(new THREE.Color(...color), 0, dist, angle, pen, decay); s.name = name; s.castShadow = cast; if (cast) { s.shadow.mapSize.set(size, size); s.shadow.camera.near = near; s.shadow.camera.far = far; s.shadow.bias = -0.0006; s.shadow.normalBias = 0.012; } group.add(s, s.target); return s; };
  // the lit end of the corridor, as a light: what the bright lobby and the wall it shines on send back down the corridor (a front light for those who face it, long shadows behind them)
  const endKey = spot('corridor-endkey', WHITE, 0.30, 0.7, 0, 2, o.draft ? 1024 : 2048, 1.0, 40), endHome = V3(X0 + 0.9, 1.95, C.mid + 0.25), endSize = [0.5, 0.9]; endKey.position.copy(endHome); endKey.target.position.set(-2, 1.05, C.mid - 0.1);
  // v11 block: flags for that light. It is one small lamp (endSize: 0.5 m high, 0.9 m across the corridor) standing in for a whole bright wall, and a painted steel leaf, seen along
  // the corridor from its dark end, mirrored it as a white patch at head height: behind the head of whoever stood between the lens and the far doors. An unseen board stands out
  // from the door wall beside each door named in opts.flags (all but the nearest: at these grazing angles the patch is metres long), one at the closing
  // edge of the shut leaf and one at the jamb the open leaf is parked behind; it keeps every point of that lamp off the leaf, shut, sliding or open. GLM 5.4's door keeps the raking
  // light, which is what shows its steel (there it is a sheen, a hundredth as bright). No camera draws the boards (they write neither colour nor depth); the wells' light meets them edge-on; no other light here casts a shadow.
  const flags = [];
  { const flagM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), far = endHome.z + endSize[1] / 2 - zc, proud = 0.04, span = lw + 0.06, top = lh + 0.15;
    for (const b of heroBays) if ((o.flags || []).includes(b.hero.k)) for (const xf of [b.x - lw / 2 - 0.03, b.x + D.w / 2 + 0.03]) {
      const p = proud + (far - proud) * span / (xf + span - endHome.x) + 0.02, m = mesh(new THREE.PlaneGeometry(p, top), flagM, true, false);
      m.rotation.y = Math.PI / 2; m.position.set(xf, top / 2, zc + p / 2); m.name = 'endkey-flag'; flags.push(m); } }
  // the lobby: its light comes through the opening and across the corridor, onto the door wall opposite
  const hall = spot('corridor-hall', WHITE, 0.42, 0.75, 16, 2, 0, 0, 0, false); hall.position.set((opening.x0 + opening.x1) / 2, 2.05, zf + opening.depth - 0.15); hall.target.position.set((opening.x0 + opening.x1) / 2 + 0.25, 0.75, zc + 0.3);
  const hallFill = new THREE.PointLight(new THREE.Color(...WHITE), 0, 3.6, 1.2); hallFill.position.set((opening.x0 + opening.x1) / 2, 1.9, zf + 1.6); hallFill.name = 'corridor-hallfill'; group.add(hallFill);
  // the four signal lamps as lights, and what each cell sends out through its doorway once the door is open
  const lampL = heroBays.map(b => { const p = lampAt(b.x), l = new THREE.PointLight(new THREE.Color(...RED), 0, 5.5, 2); l.position.set(p[0], p[1] - 0.05, zc + 0.26); l.name = 'corridor-lamp-' + b.hero.id; group.add(l); return l; });
  const spill = heroBays.map(b => { const s = spot('corridor-spill-' + b.hero.id, [0.60, 0.77, 1.0], 0.17, 0.8, 9, 1.4, 0, 0, 0, false); s.position.set(b.hero.cx - 0.25, 1.75, -0.9); s.target.position.set(b.x, 0.95, zc + 0.35); return s; });
  // each pool gives a little back to the walls (range-limited)
  const bounce = bays.filter(b => b.n >= -3).map(b => { const p = new THREE.PointLight(new THREE.Color(0.58, 0.74, 1.0), 0, 4.2, 2); p.position.set(b.wx, -0.55, zc + 0.83);      // (from under the floor: it lights what a bright floor would, walls and undersides, and never the floor itself, where it would show as a glint)
    p.name = 'corridor-bounce'; group.add(p); return p; });
  // the overseer's order: a red wash from where it stands (the scene drives params.flare)
  // v11 block review: the wash leaves its bar and goes down the corridor, and nowhere else. It was a point light a hand's breadth in front of the visor, which lit the overseer
  // itself hundreds of times harder than anything it was meant for: in the one shot that shows it at that instant (blk_line) the black overseer stood there as a red one.
  // A lamp that shines forward only, as a lit bar does: everything before it gets what it got (the candidates, the walls, floor and ceiling of the corridor, fading to nothing
  // at right angles to it), its own body and the end wall behind it nothing. It stands 0.75 m before the overseer, beyond the reach of the arm that goes out at them (at
  // 0.25 m the pointing hand and forearm were in the light, and red).
  const flare = spot('corridor-flare', [1.0, 0.06, 0.03], 1.5, 1.0, 14, 1.6, 0, 0, 0, false); flare.position.set(C.overseer[0] + 0.75, 1.82, C.overseer[2] + 0.1); flare.target.position.set(C.overseer[0] + 6.75, 1.42, C.markZ + 0.12);
  // three lamps for the camera crew: at zero until a shot asks for them (setGaffer); the first may cast shadows
  const gaffer = [0, 1, 2].map(i => { const s = spot('corridor-gaffer-' + i, WHITE, 0.5, 0.8, 12, 2, 1024, 0.3, 14, i === 0 && !o.noGafferShadow); s.userData.home = new THREE.Vector3(); return s; });
  const ambient = new THREE.HemisphereLight(new THREE.Color(0.50, 0.66, 1.0), new THREE.Color(0.22, 0.28, 0.40), 0); ambient.name = 'corridor-ambient'; ambient.position.set(0, 1e7, 0); group.add(ambient);
  const lights = { wells, endKey, hall, hallFill, lamps: lampL, spill, bounce, flare, gaffer, ambient };
  const haze = [{ light: wells, key: 'wellsHaze', shadows: true }, { light: endKey, key: 'endKeyHaze', shadows: true }, { light: hall, key: 'hallHaze', shadows: false },
    ...spill.map(s => ({ light: s, key: 'spillHaze', shadows: false, spill: true })), { light: lampL[0], key: 'lampHaze', shadows: false }];

  // ---- dust in the light ------------------------------------------------------------------------------------------------------------------------
  let dust = null;
  if (o.dust) { try { dust = createDust({ bounds: new THREE.Box3(V3(-15.5, 0.05, zc + 0.03), V3(4.5, H - 0.05, zf - 0.03)), count: o.draft ? 16000 : 60000, intensity: 2.2, flowScale: 2.2 });
      dust.addLight(wells, { shadow: true }); dust.addLight(endKey, { shadow: true, gain: 0.5 }); group.add(dust.points); } catch (e) { console.warn('corridor: dust not available', e.message); dust = null; } }

  // ---- the reflection capture ---------------------------------------------------------------------------------------------------------------------
  const pm = o.probe ? new THREE.PMREMGenerator(renderer) : null, cubeRT = o.probe ? new THREE.WebGLCubeRenderTarget(o.probe, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
  const cubeCam = o.probe ? new THREE.CubeCamera(0.08, 60, cubeRT) : null; let envRT = null, savedEnv = undefined, savedEnvI = 1, active = true;
  const _p = V3(), _c = new THREE.Color();
  const heroDoors = doors.filter(d => d.k >= 0).sort((p, q) => p.k - q.k), stateAt = t => { const tau = t - api.t0; return { tau, doors: heroDoors.map(d => doorState(tau, d.clock)) }; };      // (the four that open, in cast order)

  const api = {
    group, origin: o.origin.slice(), t0: o.t0, lights, haze, params: P, floor, dust, materials: M, doors, lamps, clock,
    anchors: { door: heroBays.map(b => ({ id: b.hero.id, name: b.hero.name, k: b.hero.k, centre: world([b.x, 1.05, zc]), out: world([b.x, 0, zc + 0.9]), inside: world([b.x, 0, hl - 0.5]), stand: world([b.hero.cx + CELL.stand[0], 0, CELL.stand[2]]), mark: world(C.mark(b.hero.k)),
        lamp: world(lampAt(b.x)), leafParked: world([b.x + D.travel, 1.0, zc + 0.03]), well: world([b.wx, H, (wz0 + wz1) / 2]) })),
      overseer: world(C.overseer), overseerYaw: C.overseerYaw, hallWay: world([(opening.x0 + opening.x1) / 2, 0, zf + 0.6]), endWall: world([X0, 1.6, C.mid]), wells: bays.map(b => world([b.wx, 0, zc + 0.83])), beam: dirL.toArray(),
      mid: C.mid + o.origin[2], markZ: C.markZ + o.origin[2], zc: zc + o.origin[2], zf: zf + o.origin[2], speaker: world([-5.25, 2.52, zf - 0.2]) },
    state: stateAt,
    setStart(t0) { api.t0 = t0; return api; },
    /** One of the three crew lamps: pos / at world points, cd, color [r, g, b], angle (rad), soft (m: the size of the source, for the first lamp's shadows). cd 0 or no argument = off. */
    setGaffer(i, g) { const s = gaffer[i]; if (!s) return api; if (!g || !(g.cd > 0)) { s.userData.cd = 0; return api; } s.userData.cd = g.cd; s.userData.soft = g.soft ?? 0.12; s.userData.home.set(g.pos[0] - o.origin[0], g.pos[1] - o.origin[1], g.pos[2] - o.origin[2]); s.position.copy(s.userData.home);
      s.target.position.set(g.at[0] - o.origin[0], g.at[1] - o.origin[1], g.at[2] - o.origin[2]); if (g.color) s.color.setRGB(...g.color); s.angle = g.angle ?? 0.5; s.penumbra = g.penumbra ?? 0.8; s.distance = g.range ?? 12; return api; },
    /** Every sub-frame. */
    update(t, ctx) {
      const S = stateAt(t), on = active ? 1 : 0, hide = P.hideLamps || [];
      // v11 jaw10 jawcorr3: (after the order the four doors' signals are red again, each when the red reaches it; the lines' clocks)
      if (nave) { nave.order(S, P); nave.update(P, S, on); }
      for (const d of doors) { const s = d.k >= 0 ? S.doors[d.k] : null; d.leaf.position.x = d.x + (s ? s.slide * D.travel + s.shake : 0); }
      for (const L of lamps) { const d = L.door, s = d.k >= 0 ? S.doors[d.k] : { red: 1, green: 0 }, r = s.red, g = s.green, lc = [RED[0] * r + GREEN[0] * g, RED[1] * r + GREEN[1] * g, RED[2] * r + GREEN[2] * g], off = d.k >= 0 && hide.includes(d.k) ? 0 : 1, lv = P.lamp * off * (d.k >= 0 ? 1 : 0.8);
        if (L.body) { L.body.emissive.setRGB(lc[0], lc[1], lc[2]); L.body.emissiveIntensity = 46 * lv / 3.2; } if (L.glass) L.glass.emissive.setRGB(lc[0] * 1.6 * off, lc[1] * 1.6 * off, lc[2] * 1.6 * off);
        if (L.glow) L.glow.color.setRGB(lc[0] * P.lampGlow * lv / 2.6, lc[1] * P.lampGlow * lv / 2.6, lc[2] * P.lampGlow * lv / 2.6);
        if (d.k >= 0) { const l = lampL[d.k]; l.color.setRGB(lc[0], lc[1], lc[2]); l.intensity = lv * on; spill[d.k].intensity = P.spill * smoother(s.slide) * on; } }
      wells.intensity = P.wells * on; endKey.intensity = P.endKey * on; hall.intensity = P.hall * on; hallFill.intensity = P.hallFill * on; ambient.intensity = P.ambient * on; flare.intensity = P.flareCd * P.flare * on;
      for (const p of bounce) p.intensity = P.bounce * P.wells / 24 * on; for (const s of gaffer) s.intensity = (s.userData.cd || 0) * on;
      paneMat.color.setRGB(COLD[0] * P.wellGlass, COLD[1] * P.wellGlass, COLD[2] * P.wellGlass); hallGlass.color.setRGB(WHITE[0] * P.hallGlass, WHITE[1] * P.hallGlass, WHITE[2] * P.hallGlass);
      // sources with a size: every sub-frame they shine from another point of themselves, which is what makes the edges of their shadows soft
      if (ctx && ctx.rand && ctx.spp > 1) { const a = ctx.rand(36) * TAU, rr = Math.sqrt(ctx.rand(37)) * 0.52; wells.position.copy(wellsHome).addScaledVector(wu, Math.cos(a) * rr).addScaledVector(wv, Math.sin(a) * rr);      // 0.52 m at 14 m: a source 4.2 degrees across
        endKey.position.set(endHome.x, endHome.y + (ctx.rand(38) - 0.5) * endSize[0], endHome.z + (ctx.rand(39) - 0.5) * endSize[1]);
        const g0 = gaffer[0]; if (g0.userData.cd) { const b = ctx.rand(30) * TAU, rb = Math.sqrt(ctx.rand(31)) * (g0.userData.soft || 0.12); g0.position.set(g0.userData.home.x + Math.cos(b) * rb, g0.userData.home.y + Math.sin(b) * rb, g0.userData.home.z); } }
      else { wells.position.copy(wellsHome); endKey.position.copy(endHome); if (gaffer[0].userData.cd) gaffer[0].position.copy(gaffer[0].userData.home); }
      // v11 corridorfix: (params.wellSoft: the wells' source that many times as wide, for a shot that asks for softer edges to their shafts and pools; unset or 1: as it was)
      if (P.wellSoft && P.wellSoft !== 1) wells.position.sub(wellsHome).multiplyScalar(P.wellSoft).add(wellsHome);
      // v11 r2 oner: the duct's lamp and the light that comes up through its hatch; the pane of the first port
      duct.update(P, on); { const g = doors.find(d => d.k === 0).leaf.getObjectByName('port-glass'); if (g) g.visible = P.portGlass !== 0; }
      if (dust) dust.update(t, ctx); if (floor) floor.update(t, ctx); api.syncHaze();
    },
    /** Once per frame, after everything else has been set for time t: the reflection capture (what the shells, the visors and the floor's dry parts mirror).
     *  hide: objects left out of it (the androids). probe: world point to capture from (the subject's head). */
    frame(t, { hide = [], probe = null } = {}) {
      if (!active || !pm) return;
      api.update(t, null); const c = probe || world([-5, 1.5, C.mid]); _p.set(clamp(c[0] - o.origin[0], X0 + 0.5, X1 - 0.5), clamp(c[1] - o.origin[1], 0.6, H - 0.7), clamp(c[2] - o.origin[2], zc + 0.35, zf - 0.35)).add(O);
      // the capture is taken afresh for every frame, from the exact place (as the cell's now is: a frame's reflections are a function of its own time alone, whatever was rendered before it)
      { const was = hide.map(h => h.visible), fv = floor ? floor.mesh.visible : false, dv = dust ? dust.points.visible : false, bg = scene.background, env = scene.environment, vol = engine.volumetric;
        hide.forEach(h => { h.visible = false; }); if (dust) dust.points.visible = false; if (floor) { floor.mesh.visible = false; plainFloor.visible = true; } scene.environment = null; cubeCam.position.copy(_p); cubeCam.update(renderer, scene);
        hide.forEach((h, i) => { h.visible = was[i]; }); if (dust) dust.points.visible = dv; if (floor) { floor.mesh.visible = fv; plainFloor.visible = false; } scene.background = bg; engine.volumetric = vol;
        const rt = pm.fromCubemap(cubeRT.texture); if (envRT) envRT.dispose(); envRT = rt; renderer.setRenderTarget(null); scene.environment = env; }
      if (envRT) { if (savedEnv === undefined) { savedEnv = scene.environment; savedEnvI = scene.environmentIntensity; } scene.environment = envRT.texture; scene.environmentIntensity = P.env; }
    },
    /** The corridor on or off as a whole (off: hidden, every light at zero, the scene's own environment back). */
    setActive(on) { if (on === active) return api; active = !!on; group.visible = active; if (!active) { for (const l of [wells, endKey, hall, hallFill, ambient, flare, ...lampL, ...spill, ...bounce, ...gaffer]) l.intensity = 0;
        // v11 r2 oner:
        duct.update(P, 0);
        if (savedEnv !== undefined) { scene.environment = savedEnv; scene.environmentIntensity = savedEnvI; savedEnv = undefined; } } return api; },
    /** Give the corridor's lights to a VolumetricFog of its own, and its air to the fog's params. */
    attachHaze(fog) { if (!fog) return null; for (const h of haze) h.entry = fog.addLight(h.light, { scale: 1, shadows: h.shadows }); api._fog = fog; api.syncHaze(); return fog; },
    syncHaze() { const fog = api._fog; if (!fog) return; Object.assign(fog.params, P.fog); for (const h of haze) if (h.entry) h.entry.scale = P[h.key]; if (floor) floor.params.haze = { density: P.fog.density, color: P.fog.ambient }; },
    detachHaze() { const fog = api._fog; if (!fog) return; for (const h of haze) if (h.entry) { fog.removeLight(h.light); h.entry = null; } api._fog = null; },
    dispose() { if (envRT) envRT.dispose(); if (cubeRT) cubeRT.dispose(); if (pm) pm.dispose(); if (floor) floor.dispose(); },
  };
  api.update(o.t0, null);
  console.log(`[corridor] built in ${Math.round(performance.now() - t00)} ms: ${doors.length} doors, ${bays.length} wells`);
  return api;
}
