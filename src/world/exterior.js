// exterior.js: the Halden building from outside, at night, in the rain. One shot of 8.5 s: a crane rise from behind the perimeter fence.
//   A concrete slab of a tower, 169 m wide and taller than the cloud base: two banks of small deep-set windows (most a dull amber, some dark, a few
//   failing), and between them, in a recess, the eye that watches the hall inside (a second instance of src/world/telescreen.js at three times the
//   size, so it is the same eye, the same lamps, the same amber board under it). A podium with a cold-lit portal, twelve loading bays and a row of
//   floods that wash the foot of the face; two wings with roof plant; three searchlights on the wings that sweep, two of them crossing in the wet air;
//   a wet apron of concrete slabs that mirrors it all (src/world/reflectfloor.js); a perimeter in front: chain-link woven wire by wire under barbed
//   wire, gooseneck sodium lamps, a power line, a lagged pipe run on trestles, low sheds, a guard post; rain over the whole frame, drawn after the haze
//   (createRainStreaks of src/fx/cloudfog.js: a box round the lens, a wider one further in, a pool round every far lamp), splashes on the lit ground
//   (src/fx/atmos.js); low cloud that swallows the top of the tower (src/fx/cloudfog.js), lit from below; sheet lightning once, behind the building.
//
//   import { createExterior, exteriorCam, EXTERIOR } from '/src/world/exterior.js';
//   const ext = await createExterior(engine, { start: 4 });       // start = film time (s) at which the shot begins; cam / update / grade take film time
//   scene.add(ext.group); ext.group.visible = false;               // show it only while the shot plays: all its lights live inside the group
//   // while the shot plays:   engine.volumetric = ext.fog;   const c = ext.cam(ts);   aim the camera at c.pos / c.look, lens from c, camera.near = c.near;
//   //                          ext.update(ts, ctx) every sub-frame AFTER the camera is posed;   Object.assign(engine.look.params, ext.grade(t)) once per frame
//
// createExterior(engine, opts) -> { group, place, fog, lights, cam(t), update(t, ctx), grade(t), panel, eye, rain, floor, sky, beams, lamps, K, start, duration, info }
//   place     [x, y, z] of the exterior's origin in the world (default [0, 0, -1600]: 1.5 km from the hall, whose far wall is at z = -88; the vault is at z = +300).
//             Local frame: the tower's face is the plane z = 0 and looks towards +Z, the ground is y = 0, the fence is z = 176; the lens stands at about
//             (-105, 1.55 .. 7.6, 178 .. 176). Metres, Y up.
//   cam(t)    { pos, look, focal (mm on a 36 mm sensor), fstop, focusOn, near, far, sway } in WORLD coordinates at film time t. exteriorCam(t - start) is the
//             same in local coordinates (for src/film/shots.js, where film.js adds `place` the way it does for the vault).
//   update    searchlights, the eye's gaze and one slow blink, window flicker, lightning, rain, haze, the mirror floor, engine.ao.radius. A pure function of t.
//   fog       the CloudFog of this place (haze + cloud layer). Set engine.volumetric = ext.fog while the shot plays, and the film's own haze back afterwards.
//   grade(t)  FilmLook values for this shot, to lay over the film's GRADE: { exposure (EV relative to LIGHT.exposure), streak, bloomMix, halation }.
//   panel     { centre: [x, y, z] world, width, height, normal } of the eye's panel (66 x 27 m), so that titles.js can keep the title off it.
//   lights    { searchlights[3], lamps[14], masts[3], floods[6], bulkheads[], portal, moon, flash, hemi, eyeFill }      (all children of group)
//   lightning seconds after `start` at which the sheet lightning strikes (2.3), or null: for the sound (src/film/cues.js looks for it here and in info).
//   K         the tuned levels (see the table in createExterior); opts.k overrides any of them.
// opts: place, start (0), seed, rainCount (150000 streaks in the box round the lens; the box further in has 2.6 times as many, the pools round the far lamps 7 times in all), draft (cheaper haze,
//       mirror and shadow map), eye: false (leave the telescreen out), floor: false (plain ground instead of the mirror), rain: false, props: false (leave
//       the CC0 kit fence, the power line and the roadside props out), lightning: seconds after start (2.3; null = none), k: { ...levels }.
// What it needs from the film while it plays: nothing of the hall, and nothing of the hall may be drawn. Hide the hall's group (its moon is a
//   DirectionalLight and its ambient a HemisphereLight: both are global and would light this place; hidden with their group they are gone), the film's own
//   telescreen, desks, terminals, crowd, dust, mirror floor and the vault, exactly as for the vault shot. The exterior's materials carry their own
//   environment map, so scene.environment (the hall's capture) does not reach them.
// Light and shadow. A cold key ("moon", a spot without falloff so that it holds the building and never reaches the perimeter) and the lightning
//   (a DirectionalLight) cast shadows; nothing here moves, so both maps are drawn once and kept (shadow.autoUpdate = false). No other light casts one.
// ctx.rand: none used here (the modules it drives use their own dims: haze 8-11, floor 12-13).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CloudFog, createRainStreaks } from '../fx/cloudfog.js';
// v11 r2 oner: the shot is the first leg of the opening flight now (src/film/oner.js: over the wire, across the yard, up the face, into the intake under the eye)
import { ONER, flyTower } from '../film/oner.js';
import { createIntake } from './intake.js';

const ASSETS = '/assets/';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, smooth = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const smoother = u => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
function hash(a, b = 0) { let h = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; }
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ------------------------------------------------------------------------------------------------------------------ the plan (local metres)
const HW = 84.5, DEPTH = 64, TOP = 300, POD = 20;                       // tower: half width, depth, height (never seen: it ends in the cloud), podium height
const BANK = { x0: 41.5, x1: 77.5, pitch: 3.0, storey: 3.6, y0: 24.6, rows: 21, win: [1.25, 1.7], reveal: 0.9 };      // a bank of windows on the face (mirrored in x)
const RECESS = { hw: 36.5, z: -4.5 };                                   // the bay between the banks, set back
const PANEL_S = 3, PANEL = { centre: [0, 88, RECESS.z + 0.95], width: 22 * PANEL_S, height: 9 * PANEL_S };      // the telescreen, three times the hall's
const FENCE_Z = 176, ROAD = { z0: 158, z1: 173 };                       // the perimeter fence and the road inside it
const CLOUD_BASE = 112;
export const EXTERIOR = { place: [0, 0, -1600], duration: 8.5, fps: 24, spp: 64, panel: PANEL, title: { a: 4.2, b: 7.9, y: 0.138 }, lightning: 2.3 };
// v11 r2 oner: its length and the title's time are the flight's
EXTERIOR.duration = ONER.ext / 24; EXTERIOR.title = { ...EXTERIOR.title, a: ONER.title.a, b: ONER.title.b };

/** The camera, in local metres and local time (0 at the first frame of the shot). A crane rise from behind the fence: it starts almost at rest with the lens
 *  1.55 m up behind the wire, passes the barbed wire at about 2.5 s, is 1.19 m/s at its fastest (4.2 s) and has all but stopped 7.6 m up at the cut; a slight
 *  push and track go with it and the lens holds the eye. Focus is on the wet fence at first and is pulled to the tower between 0.7 and 2.7 s. */
export function exteriorCam(t) {
  // v11 r2 oner: the flight (the crane rise below is what the shot was until then: `?k={"extCrane":1}` on the exterior's own lab page, or globalThis.__extCrane, brings it back)
  if (!globalThis.__extCrane) return flyTower(t);
  const D = EXTERIOR.duration, u = clamp(t / D), s = 0.9 * (0.5 - 0.5 * Math.cos(Math.PI * u)) + 0.1 * u;
  const pos = [-105.5 + 1.2 * s, 1.55 + 6.05 * s, 178.4 - 2.6 * s], look = [-14, lerp(62, 65.5, s), 0];
  const r = smoother((t - 0.7) / 2.0), dist = 1 / lerp(1 / 2.75, 1 / 215, r), dir = nrm(sub(look, pos));
  return { pos, look, focal: 20, fstop: lerp(2.0, 2.8, r), focusOn: add(pos, mul(dir, dist)), near: 0.3, far: 800, sway: 0.05 };
}

// ------------------------------------------------------------------------------------------------------------------ textures
const TL = new THREE.TextureLoader();
// v11 uhd: the far lamps are points measured in pixels
// (the import stands here, by its first use, and not with the others at the top: every builder adds its imports there, and two insertions at one place do not merge)
import { UHD } from '../engine/uhd.js';
function loadSet(id, aniso) {
  const flat = { diff: [120, 118, 114, 255], nor_gl: [128, 128, 255, 255], arm: [255, 190, 0, 255] };
  const one = (kind, srgb) => TL.loadAsync(`${ASSETS}textures/${id}/${id}_${kind}_2k.jpg`).catch(() => { console.warn(`exterior: texture ${id}_${kind} missing, using a flat stand-in`); const t = new THREE.DataTexture(new Uint8Array(flat[kind]), 1, 1); t.needsUpdate = true; return t; })
    .then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; });
  return Promise.all([one('diff', true), one('nor_gl', false), one('arm', false)]).then(([map, normalMap, arm]) => ({ map, normalMap, arm }));
}
function noiseTexture(size = 256, seed = 4711) {      // four tileable value-noise fields: R large, G mid, B fine, A very large
  const rnd = mulberry(seed), data = new Uint8Array(size * size * 4), acc = new Float32Array(size * size);
  [[[4, 1], [8, 0.5], [16, 0.25]], [[8, 1], [16, 0.6], [32, 0.4], [64, 0.25]], [[32, 0.5], [64, 1], [128, 0.6]], [[2, 1], [4, 0.6], [8, 0.3]]].forEach((octs, ch) => {
    acc.fill(0);
    for (const [f, amp] of octs) { const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = rnd();
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * f, v = y / size * f, x0 = Math.floor(u), y0 = Math.floor(v), x1 = (x0 + 1) % f, y1 = (y0 + 1) % f; let fx = u - x0, fy = v - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        acc[y * size + x] += amp * lerp(lerp(g[y0 * f + x0], g[y0 * f + x1], fx), lerp(g[y1 * f + x0], g[y1 * f + x1], fx), fy); } }
    let lo = Infinity, hi = -Infinity; for (const a of acc) { lo = Math.min(lo, a); hi = Math.max(hi, a); }
    for (let i = 0; i < acc.length; i++) data[i * 4 + ch] = Math.round(255 * (acc[i] - lo) / (hi - lo));
  });
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
}
/** A small night sky for reflections: dark overcast, a warm band at the horizon, the site's own glow below it. Equirectangular, linear HDR. */
function envTexture(renderer) {
  const W = 128, H = 64, d = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const el = (0.5 - (y + 0.5) / H) * Math.PI, az = (x + 0.5) / W * Math.PI * 2, i = (y * W + x) * 4;
    const hz = Math.exp(-Math.pow(Math.max(el, 0) / 0.22, 1.2)), warm = 0.5 + 0.5 * Math.cos(az - 1.2), up = Math.max(Math.sin(el), 0);
    let r = 0.010 + 0.05 * hz * (0.4 + 0.6 * warm), g = 0.012 + 0.032 * hz * (0.4 + 0.6 * warm), b = 0.017 + 0.018 * hz;
    r += 0.012 * up; g += 0.010 * up; b += 0.008 * up;                                      // the cloud above the site, lit from below
    if (el < 0) { const k = Math.exp(el * 3); r = 0.02 * k; g = 0.013 * k; b = 0.008 * k; }      // wet ground: nearly black
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 1; }
  const tex = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.LinearSRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(tex).texture; tex.dispose(); pm.dispose(); return env;
}

// ------------------------------------------------------------------------------------------------------------------ concrete
// Wet cast concrete for masses seen from 20 to 300 m. Texture coordinates come from the position in the exterior's own frame (metre-true on every
// face of every box); on top of the texture set, what reads from far away: tone per pour, dark runs of rain water down the face, damp fields, darker
// and glossier where it is wet; and the warm spill of every lit window on its own reveals (windows are looked up in a small atlas, see addBank).
const MAX_BANKS = 8;
const WIN_FLICK = /* glsl */`
float extFlick(float s, float t) {      // s = 0: steady; below a half: a failing tube (it drops out for 4 to 10 frames at a time: one frame would read as a sparkle of the encoder); above: a lamp that swells and sinks
  if (s < 0.004) return 1.0;
  float k = floor(t * 6.0 * (0.4 + s)), h = fract(sin(k * 12.9898 + s * 78.233) * 43758.5453), slow = 0.5 + 0.5 * sin(t * (1.0 + 5.0 * s) + s * 40.0);
  return s < 0.5 ? (h < 0.24 ? 0.1 : 1.0) * (0.8 + 0.2 * slow) : mix(0.3, 1.0, slow * slow);
}`;
function concreteMaterial(set, S, { tile = 3, tone = [1, 1, 1], rough = 1, wet = 0.7, streaks = 1, spill = 1, params = {} } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: set.arm, aoMap: set.arm, aoMapIntensity: 0.6, metalness: 0, roughness: rough, envMap: S.env, envMapIntensity: S.envGain, ...params });
  const uTone = { value: new THREE.Vector4(tone[0], tone[1], tone[2], wet) };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, S.uniforms, { uXTone: uTone, uXPar: { value: new THREE.Vector4(1 / tile, streaks, spill, 0) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vXp; varying vec3 vXn; uniform mat4 uXInv; uniform vec4 uXPar;').replace('#include <uv_vertex>', `#include <uv_vertex>
      { vec4 lp = vec4(position, 1.0); vec3 ln = normal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp; ln = mat3(instanceMatrix) * ln;
        #endif
        vXp = (uXInv * (modelMatrix * lp)).xyz; vXn = normalize(mat3(uXInv) * (mat3(modelMatrix) * ln)); vec3 an = abs(vXn);
        vec2 wuv = (an.y > an.x && an.y > an.z ? vXp.xz : (an.x > an.z ? vXp.zy : vXp.xy)) * uXPar.x;
        #ifdef USE_MAP
          vMapUv = wuv;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = wuv;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = wuv;
        #endif
        #ifdef USE_AOMAP
          vAoMapUv = wuv;
        #endif
      }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vXp; varying vec3 vXn; uniform vec4 uXTone, uXPar; uniform sampler2D tXNoise, tXWin; uniform float uXTime, uXSpill;
      uniform vec4 uXBkA[${MAX_BANKS}], uXBkB[${MAX_BANKS}], uXBkC[${MAX_BANKS}]; float xWet;
      ${WIN_FLICK}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 gn = normalize(vXn); float up = gn.y; vec2 f = vec2(abs(gn.x) > abs(gn.z) ? vXp.z : vXp.x, vXp.y);
        float n1 = texture2D(tXNoise, f * vec2(0.0037, 0.0019)).a, n2 = texture2D(tXNoise, f * vec2(0.031, 0.0023) + 0.37).g, n3 = texture2D(tXNoise, f * vec2(0.19, 0.0071) + 0.11).b, n4 = texture2D(tXNoise, f * 0.013 + 0.61).r;
        float run = smoothstep(0.42, 0.78, 0.55 * n2 + 0.45 * n3) * uXPar.y, damp = smoothstep(0.3, 0.72, n1);
        vec2 pc = floor(f / vec2(6.0, 3.6)); float pt = fract(sin(dot(pc, vec2(12.9898, 78.233))) * 43758.5453);
        float tone = (0.80 + 0.38 * pt) * (0.66 + 0.62 * n4) * (1.0 - 0.5 * run) * (1.0 - 0.3 * damp);
        xWet = uXTone.w * clamp(0.35 + 0.5 * run + 0.4 * damp + 0.6 * max(up, 0.0), 0.0, 1.0) * (up < -0.5 ? 0.15 : 1.0);
        diffuseColor.rgb *= uXTone.rgb * tone * mix(1.0, 0.58, xWet); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, roughnessFactor * 0.4 + 0.06, xWet);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uXPar.z > 0.0) { vec3 gn = normalize(vXn), sp = vec3(0.0);
        for (int b = 0; b < ${MAX_BANKS}; b++) { vec4 A = uXBkA[b], B = uXBkB[b], C = uXBkC[b]; if (B.x < 0.5) break;
          bool ax = C.x < 0.5; float out_ = ((ax ? vXp.z : vXp.x) - C.y) * C.z; if (out_ < -0.06 || out_ > 1.5) continue;
          vec2 q = (vec2(ax ? vXp.x : vXp.z, vXp.y) - A.xy) / A.zw, cell = floor(q + 0.5); if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= B.x || cell.y >= B.y) continue;
          vec2 d = (q - cell) * A.zw, e = max(abs(d) - B.zw, 0.0); vec4 w = texelFetch(tXWin, ivec2(int(cell.x), int(C.w + cell.y)), 0);
          float face = abs(ax ? gn.z : gn.x), fall = exp(-length(e) * 2.6) * exp(-max(out_, 0.0) * 1.3) * mix(1.0, 0.16, face);
          sp += w.rgb * (6.0 * extFlick(w.a, uXTime) * fall); }
        totalEmissiveRadiance += diffuseColor.rgb * sp * (uXPar.z * uXSpill); }`);
  };
  m.customProgramCacheKey = () => 'halden-ext-concrete'; m.userData.uTone = uTone; return m;
}
/** Any stock material of a prop or a built part: world-space wet sheen is not attempted, it only gets this place's reflections instead of the hall's. */
const ownEnv = (m, S, k = 1) => { m.envMap = S.env; m.envMapIntensity = S.envGain * k; return m; };

// ------------------------------------------------------------------------------------------------------------------ geometry helpers
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _P = new THREE.Vector3(), _S = new THREE.Vector3();
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
/** Instanced boxes from a list of [x0, x1, y0, y1, z0, z1] (extents) or { c: [x,y,z], s: [w,h,d], ry } (centre, size, yaw). */
function boxes(list, mat, { cast = true, recv = true, geo = UNIT_BOX } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((b, i) => { if (Array.isArray(b)) { _P.set((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2); _S.set(Math.abs(b[1] - b[0]), Math.abs(b[3] - b[2]), Math.abs(b[5] - b[4])); _Q.identity(); }
    else { _P.fromArray(b.c); _S.fromArray(b.s); _Q.setFromEuler(_E.set(b.rx || 0, b.ry || 0, b.rz || 0, 'YXZ')); }
    im.setMatrixAt(i, _M.compose(_P, _Q, _S)); });
  im.castShadow = cast; im.receiveShadow = recv; im.frustumCulled = false; im.instanceMatrix.needsUpdate = true; return im;
}

/** A tube round a polyline [[x,y,z], ...]: `sides` flat sides, smooth normals, parallel-transported frames. */
function polyTube(pts, r, sides = 6) {
  const n = pts.length, pos = new Float32Array(n * sides * 3), nor = new Float32Array(n * sides * 3), uv = new Float32Array(n * sides * 2), idx = [];
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    a.fromArray(pts[Math.max(i - 1, 0)]); b.fromArray(pts[Math.min(i + 1, n - 1)]); T.subVectors(b, a).normalize();
    if (i === 0) { N.set(0, 1, 0); if (Math.abs(T.y) > 0.9) N.set(1, 0, 0); }
    N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-10) { N.set(1, 0, 0); N.addScaledVector(T, -N.dot(T)); } N.normalize(); B.crossVectors(T, N);
    for (let s = 0; s < sides; s++) { const ang = (s + 0.5) / sides * Math.PI * 2, c = Math.cos(ang), sn = Math.sin(ang), k = (i * sides + s) * 3, nx = N.x * c + B.x * sn, ny = N.y * c + B.y * sn, nz = N.z * c + B.z * sn;
      nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz; pos[k] = pts[i][0] + r * nx; pos[k + 1] = pts[i][1] + r * ny; pos[k + 2] = pts[i][2] + r * nz; }
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) { const a0 = i * sides + s, a1 = i * sides + (s + 1) % sides, b0 = a0 + sides, b1 = a1 + sides; idx.push(a0, a1, b0, a1, b1, b0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** Round the corners of a polyline with arcs of radius r (k points each). */
function fillet(pts, r, k = 5) {
  const out = [pts[0]], V = p => new THREE.Vector3(...p);
  for (let i = 1; i < pts.length - 1; i++) { const p = V(pts[i]), a = V(pts[i - 1]).sub(p), b = V(pts[i + 1]).sub(p), la = a.length(), lb = b.length(), rr = Math.min(r, la * 0.45, lb * 0.45); a.normalize(); b.normalize();
    const p0 = p.clone().addScaledVector(a, rr), p1 = p.clone().addScaledVector(b, rr);
    for (let j = 0; j <= k; j++) { const u = j / k, q = p0.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(p, 2 * u * (1 - u)).addScaledVector(p1, u * u); out.push([q.x, q.y, q.z]); } }
  out.push(pts[pts.length - 1]); return out;
}
/** Chain-link fabric, wire by wire: every wire a zig-zag one diamond wide, hooked into its neighbours where they turn. Origin at the lower left, in the XY plane. */
function chainLink(width, height, cell = 0.0354, r = 0.0017) {
  const nw = Math.floor(width / cell), nk = Math.floor(height / cell), tubes = [];
  for (let j = 0; j < nw; j++) { const pts = []; for (let k = 0; k <= nk; k++) pts.push([j * cell + ((k + j) % 2 ? cell : 0), k * cell, (j % 2 ? 1 : -1) * r]); tubes.push(polyTube(pts, r * 1.3, 4)); }
  return mergeGeometries(tubes);
}

// ------------------------------------------------------------------------------------------------------------------ windows
const WIN_VERT = /* glsl */`
attribute vec3 aCol; attribute vec4 aRnd; varying vec2 vUv; varying vec3 vCol; varying vec4 vRnd;
void main() { vUv = uv; vCol = aCol; vRnd = aRnd; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
// One window: a steel frame with a mullion and a transom, a blind drawn some way down, the room behind brighter towards its ceiling lamp; dark ones show the sky's grey in the glass.
const WIN_FRAG = /* glsl */`
uniform float uXTime, uXWinGain; varying vec2 vUv; varying vec3 vCol; varying vec4 vRnd;
${WIN_FLICK}
void main() {
  vec2 p = vUv; float fw = max(fwidth(p.x), fwidth(p.y));
  float frame = smoothstep(0.045 + fw, 0.045, min(min(p.x, 1.0 - p.x), min(p.y, 1.0 - p.y)));
  float bars = max(smoothstep(0.022 + fw, 0.022, abs(p.x - 0.5)), smoothstep(0.02 + fw, 0.02, abs(p.y - 0.64)));
  float cover = clamp(max(frame, bars) * min(1.0, 0.03 / fw), 0.0, 1.0);
  float blind = smoothstep(1.0 - vRnd.x - 0.01, 1.0 - vRnd.x + 0.01, p.y);
  float room = mix(0.55 + 0.75 * smoothstep(0.0, 1.0, p.y) * (0.7 + 0.6 * vRnd.z), 0.62 + 0.1 * sin(p.y * 90.0), blind);      // slats of the blind
  room *= 0.8 + 0.4 * smoothstep(0.9, 0.2, abs(p.x - (0.3 + 0.4 * vRnd.w)));
  vec3 c = vCol * uXWinGain * room * extFlick(vRnd.y, uXTime) * (1.0 - 0.9 * cover) + vec3(0.0016, 0.002, 0.0028) * (0.5 + p.y);
  gl_FragColor = vec4(c, 0.0);      // alpha 0: an emitter, not a surface for the ambient-occlusion pass
}`;

export async function createExterior(engine, opts = {}) {
  const o = { place: EXTERIOR.place, start: 0, seed: 7, rainCount: 150000, draft: false, eye: true, floor: true, rain: true, props: true, lightning: EXTERIOR.lightning, ...opts };
  const renderer = engine.renderer, aniso = renderer.capabilities.getMaxAnisotropy(), t0 = performance.now(), log = (...a) => console.log(`[exterior ${((performance.now() - t0) / 1000).toFixed(1)}s]`, ...a);
  const group = new THREE.Group(); group.name = 'exterior'; group.position.fromArray(o.place); group.updateMatrixWorld(true);
  const W = p => [p[0] + o.place[0], p[1] + o.place[1], p[2] + o.place[2]];      // local -> world
  // every level that was tuned by eye, in one place (the lab page passes ?k={...} to try others)
  const K = { ev: 0.0, fog: 0.0024, fogFall: 0.0045, ambient: [0.012, 0.016, 0.024], glowLow: [0.020, 0.011, 0.0045], glowLowR: 190, glowLowH: 26, glowUnder: [0.048, 0.050, 0.056], glowUnderR: 560, cloudRamp: 44, lumps: 1.3, billowScale: 160, lumps2: 1.2, lumpScale2: 50, belly: 0.35, bellyScale: 80,
    cloudBase: CLOUD_BASE, cloud: 0.032, moon: 2.4, moonPos: [-470, 250, 130], hemi: 0.6, flood: 2200, lamp: 1500, mast: 7000, portal: 7500, bulk: 110, win: 1, spill: 1, eyeGain: 1.5, eyeGlow: 1.8, eyeFill: 16000, beam: 1, beamCd: 2.5e5, beamFog: 7, beamNear: 18, beamAngle: 0.05, beamPatch: 0.2, beamMirror: 1, patchR: 26, patchDepth: 50, floorSky: [0.040, 0.043, 0.050], streak: 0.06,
    rain: 0.7, rainMid: 1.2, rainFar: 0.8, poolDensity: 2.5, poolStretch: 1.5, splash: 1.4, splashMid: 3, rainKey: 0.4e5, rainAmb: [2.25, 3.0, 4.05], flash: 1, flashFog: 0.025, env: 1, ...(o.k || {}) };
  const [setTower, setNear, setAsphalt, setIron, setRust] = await Promise.all([loadSet('concrete_wall_008', aniso), loadSet('concrete_layers_02', aniso), loadSet('asphalt_02', aniso), loadSet('corrugated_iron', aniso), loadSet('rusty_metal_04', aniso)]);
  log('textures');

  // ---- shared state of the materials
  const banks = [], winRows = [];      // window banks: geometry of each (for the spill) and its rows in the atlas
  const S = { env: envTexture(renderer), envGain: K.env, uniforms: { uXInv: { value: new THREE.Matrix4().copy(group.matrixWorld).invert() }, tXNoise: { value: noiseTexture() }, tXWin: { value: null }, uXTime: { value: 0 }, uXSpill: { value: K.spill }, uXWinGain: { value: K.win },
    uXBkA: { value: Array.from({ length: MAX_BANKS }, () => new THREE.Vector4()) }, uXBkB: { value: Array.from({ length: MAX_BANKS }, () => new THREE.Vector4()) }, uXBkC: { value: Array.from({ length: MAX_BANKS }, () => new THREE.Vector4()) } } };
  const M = {
    tower: concreteMaterial(setTower, S, { tile: 5.4, tone: [0.70, 0.72, 0.77], wet: 0.75 }),
    podium: concreteMaterial(setNear, S, { tile: 4, tone: [0.68, 0.69, 0.73], wet: 0.8, spill: 0 }),
    near: concreteMaterial(setNear, S, { tile: 2, tone: [0.62, 0.62, 0.64], wet: 0.85, streaks: 0.5, spill: 0 }),
    steel: ownEnv(new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.42, metalness: 0.85 }), S, 1.5),
    galv: ownEnv(new THREE.MeshStandardMaterial({ color: 0x8f959b, roughness: 0.36, metalness: 0.95 }), S, 2),
    wire: ownEnv(new THREE.MeshStandardMaterial({ color: 0x33363a, roughness: 0.62, metalness: 0.55 }), S, 1),      // old galvanised wire: it must stay darker than the lit haze behind it, or the strands that catch a lamp vanish
  };

  // ================================================================================================================== the tower
  const tower = new THREE.Group(); tower.name = 'tower'; group.add(tower);
  const T = [], P = [], winList = [];      // boxes of the tower, of the podium; windows
  /** A bank of windows on a face. axis 'x': the face is a plane z = plane looking along sign * Z, the bank runs along x from a0; axis 'z': a plane x = plane.
   *  Builds the piers between the columns, the recessed spandrels between the rows, a ledge every sixth storey, and lists the windows. lit = share that is lit. */
  function addBank({ axis, plane, sign, a0, cols, y0 = BANK.y0, rows = BANK.rows, pitch = BANK.pitch, storey = BANK.storey, win = BANK.win, reveal = BANK.reveal, base = POD, top = TOP, lit = 0.6, seed = 1, dir = 1 }) {
    const a1 = a0 + dir * cols * pitch, lo = Math.min(a0, a1), hi = Math.max(a0, a1), g = plane - sign * reveal, pw = pitch - win[0];
    const ext = (aLo, aHi, yLo, yHi, d0, d1) => (axis === 'x' ? [aLo, aHi, yLo, yHi, plane + sign * d0, plane + sign * d1] : [plane + sign * d0, plane + sign * d1, yLo, yHi, aLo, aHi]);
    for (let i = 0; i <= cols; i++) { const a = lo + i * pitch; T.push(ext(a - pw / 2, a + pw / 2, base, top, -reveal - 0.3, 0)); }                                   // piers
    for (let k = 0; k <= rows; k++) { const yLo = k === 0 ? base : y0 + (k - 1) * storey + win[1] / 2, yHi = k === rows ? top : y0 + k * storey - win[1] / 2;
      T.push(ext(lo, hi, yLo, yHi, -reveal - 0.3, -0.14));                                                                                                      // spandrel, set back 14 cm
      if (k % 6 === 0 && k > 0 && k < rows) T.push(ext(lo - pw / 2, hi + pw / 2, yHi - 0.45, yHi, -0.2, 0.42)); }                                               // ledge
    const bi = banks.length, row0 = winRows.length, R = mulberry(seed * 977 + 13 + (o.seed - 7) * 7919), floorLit = [], colDark = [];      // opts.seed: another night, other windows lit
    for (let k = 0; k < rows; k++) floorLit.push(R() < 0.12 ? 0.12 : R() < 0.2 ? 1.5 : 1); for (let i = 0; i < cols; i++) colDark.push(R() < 0.1);
    for (let k = 0; k < rows; k++) { const row = [];
      for (let i = 0; i < cols; i++) { const a = lo + (i + 0.5) * pitch, y = y0 + k * storey, on = !colDark[i] && R() < lit * floorLit[k], cold = R() < 0.04, lv = on ? 0.22 + 2.0 * Math.pow(R(), 2.6) : 0, warm = R();
        const col = !on ? [0, 0, 0] : cold ? [0.50 * lv, 0.66 * lv, 0.80 * lv] : [1.0 * lv, (0.40 + 0.16 * warm) * lv, (0.085 + 0.12 * warm * warm) * lv], fl = on && R() < 0.035 ? (R() < 0.6 ? 0.05 + 0.4 * R() : 0.55 + 0.4 * R()) : 0;
        row.push([...col, fl]); winList.push({ axis, sign, p: axis === 'x' ? [a, y, g + sign * 0.03] : [g + sign * 0.03, y, a], w: win[0], h: win[1], col, rnd: [on ? Math.pow(R(), 2) * 0.8 : R(), fl, R(), R()] }); }
      winRows.push(row); }
    banks.push({ axis, g, sign, a: lo + pitch / 2, y0, pitch, storey, cols, rows, win, row0 }); return bi;
  }
  // the face: corner piers, two banks, the giant piers of the bay, the bay itself
  for (const s of [-1, 1]) {
    T.push([s * BANK.x1, s * (HW + 1.0), 0, TOP, -9, 1.3]);                                         // corner pier, proud of both faces
    T.push([s * RECESS.hw, s * BANK.x0, 0, TOP, RECESS.z - 1, 2.6]);                                // giant pier beside the bay
    addBank({ axis: 'x', plane: 0, sign: 1, a0: s * BANK.x0, dir: s, cols: 12, lit: 0.55, seed: s > 0 ? 11 : 5 });
    addBank({ axis: 'z', plane: s * HW, sign: s, a0: -5, dir: -1, cols: 18, lit: 0.36, seed: s > 0 ? 23 : 17 });      // the flanks
    T.push([s * BANK.x0, s * BANK.x1, 0, TOP, -DEPTH, -BANK.reveal - 0.28], [s * (HW - BANK.reveal - 0.28), s * (HW - 20), 0, TOP, -DEPTH, -5]);      // the mass behind the windows (hollow in the middle, never seen)
  }
  T.push([-RECESS.hw, RECESS.hw, 0, TOP, -DEPTH, RECESS.z], [-HW, HW, 0, TOP, -DEPTH - 1, -DEPTH + 1]);      // back wall of the bay, rear face
  { const pitch = 2 * RECESS.hw / 20, y0 = PANEL.centre[1] - PANEL.height / 2 - 3.4, y1 = PANEL.centre[1] + PANEL.height / 2 + 2.6;      // ribs up the bay, broken where the eye hangs
    for (let i = 1; i < 20; i++) { const x = -RECESS.hw + i * pitch; T.push([x - 0.5, x + 0.5, POD, y0 - 2.2, RECESS.z, RECESS.z + 1.1], [x - 0.5, x + 0.5, y1 + 3.2, TOP, RECESS.z, RECESS.z + 1.1]); }
    T.push([-RECESS.hw, RECESS.hw, y1, y1 + 3.2, RECESS.z, 1.4], [-RECESS.hw, RECESS.hw, y0 - 2.2, y0, RECESS.z, 0.9]);      // the brow over the eye, the sill under it
    T.push([-RECESS.hw, RECESS.hw, y0 + 0.9, y0 + 1.0, 0.75, 0.85]);      // rail of the service gallery (a line a metre over the sill: the only thing here a person could hold)
  }
  // podium: a core, and in front of it a 9 m skin cut by the portal and twelve loading bays; buttresses between the bays; a frieze of small windows; a parapet; steps
  const PZ = 17, PORTAL = { hw: 9, h: 12.5 }, BAYS = [];
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) BAYS.push({ x: s * (28.75 + k * 13.5), w: 7.6, h: 6.2 });
  P.push([-112, 112, 0, POD, -DEPTH - 6, PZ - 9]); skin(P, -112, 112, 0, POD, PZ - 9, PZ, [{ x: 0, w: 2 * PORTAL.hw, h: PORTAL.h }, ...BAYS]);
  P.push([-112.4, 112.4, POD, POD + 1.3, PZ - 0.7, PZ + 0.4]);
  for (let i = 0; i < 9; i++) P.push([-PORTAL.hw - 5 - i * 0.6, PORTAL.hw + 5 + i * 0.6, 0, 1.6 - i * 0.18, PZ, PZ + 2.2 + i * 0.75]);
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const x = s * (22 + k * 13.5); P.push([x - 1.1, x + 1.1, 0, POD, PZ, PZ + 1.4]); }
  for (const s of [-1, 1]) addBank({ axis: 'x', plane: PZ + 0.5, sign: 1, a0: s * 12.5, dir: s, cols: 40, rows: 1, pitch: 2.4, storey: 3, y0: 15.6, win: [0.9, 1.3], reveal: 0.5, base: 13.7, top: 17.5, lit: 0.5, seed: 41 + s });
  // wings, service blocks and stacks
  const WINGS = [{ x0: -172, x1: -112, y: 42, z0: -62, z1: -10 }, { x0: 112, x1: 176, y: 36, z0: -60, z1: -12 }];
  for (const w of WINGS) { P.push([w.x0, w.x1, 0, w.y, w.z0, w.z1 - 1.2], [w.x0 - 0.5, w.x1 + 0.5, w.y, w.y + 1.4, w.z0 - 0.5, w.z1 + 0.5]);
    const cols = Math.floor((w.x1 - w.x0 - 6) / 3.4), rows = Math.floor((w.y - 9) / 3.6);
    addBank({ axis: 'x', plane: w.z1, sign: 1, a0: w.x0 + 3, cols, rows, pitch: 3.4, y0: 6.5, base: 0, top: w.y, lit: 0.22, seed: Math.round(w.x0 + 400) });
    for (let i = 0; i <= cols; i += 4) { const x = w.x0 + 3 + i * 3.4; T.push([x - 0.55, x + 0.55, 0, w.y + 0.6, w.z1 - 0.3, w.z1 + 0.75]); }      // pilasters every fourth bay: something for the raking light to catch
    T.push([w.x0 - 0.3, w.x1 + 0.3, w.y - 0.9, w.y + 0.2, w.z1 - 0.3, w.z1 + 1.0]); }
  P.push([-330, -196, 0, 15, -70, -26], [-330.4, -195.6, 15, 15.9, -70.4, -25.6], [196, 300, 0, 19, -80, -30]);
  P.push([-178, -166.5, 0, 49, -30, -4.5], [-178.4, -166.1, 49, 50.2, -30.4, -4.1], [-125.5, -116, 0, 46, -28, -5.5], [-125.9, -115.6, 46, 47.1, -28.4, -5.1], [-160, -131, 43.4, 49, -55, -22], [118, 127, 0, 40, -30, -7], [117.6, 127.4, 40, 41, -30.4, -6.6]);      // stair towers proud of the wings, a plant floor set back
  tower.add(boxes(T, M.tower), boxes(P, M.podium));
  { const stackG = new THREE.CylinderGeometry(3.3, 5.2, 1, 28, 1, true), list = [[-262, 148, -84], [-292, 118, -46]];
    const st = new THREE.InstancedMesh(stackG, M.podium, list.length); list.forEach((a, i) => st.setMatrixAt(i, _M.compose(_P.set(a[0], a[1] / 2, a[2]), _Q.identity(), _S.set(1, a[1], 1)))); st.frustumCulled = false; tower.add(st); }

  // the windows: one instanced quad each, and the atlas the concrete reads for their spill
  { const n = winList.length, geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), col = new Float32Array(n * 3), rn = new Float32Array(n * 4);
    const mat = new THREE.ShaderMaterial({ uniforms: { uXTime: S.uniforms.uXTime, uXWinGain: S.uniforms.uXWinGain }, vertexShader: WIN_VERT, fragmentShader: WIN_FRAG });
    const im = new THREE.InstancedMesh(geo, mat, n); im.name = 'windows';
    winList.forEach((w, i) => { _Q.setFromEuler(_E.set(0, w.axis === 'x' ? (w.sign > 0 ? 0 : Math.PI) : (w.sign > 0 ? Math.PI / 2 : -Math.PI / 2), 0)); im.setMatrixAt(i, _M.compose(_P.fromArray(w.p), _Q, _S.set(w.w, w.h, 1))); col.set(w.col, i * 3); rn.set(w.rnd, i * 4); });
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rn, 4)); im.frustumCulled = false; tower.add(im);
    const aw = Math.max(...winRows.map(r => r.length)), ah = winRows.length, d = new Float32Array(aw * ah * 4); winRows.forEach((r, y) => r.forEach((c, x) => d.set(c, (y * aw + x) * 4)));
    const atlas = new THREE.DataTexture(d, aw, ah, THREE.RGBAFormat, THREE.FloatType); atlas.minFilter = atlas.magFilter = THREE.NearestFilter; atlas.needsUpdate = true; S.uniforms.tXWin.value = atlas;
    if (banks.length > MAX_BANKS) console.warn('exterior: more window banks than the concrete shader reads', banks.length);
    banks.slice(0, MAX_BANKS).forEach((b, i) => { S.uniforms.uXBkA.value[i].set(b.a, b.y0, b.pitch, b.storey); S.uniforms.uXBkB.value[i].set(b.cols, b.rows, b.win[0] / 2, b.win[1] / 2); S.uniforms.uXBkC.value[i].set(b.axis === 'x' ? 0 : 1, b.g, b.sign, b.row0); });
    log(`tower: ${T.length + P.length} boxes, ${n} windows in ${banks.length} banks`); }

  // v11 r2 oner: the air intake under the eye (src/world/intake.js): where the flight goes in
  const intake = createIntake({ env: S.env, envGain: S.envGain }); group.add(intake.group);
  // ================================================================================================================== lights
  const lights = { searchlights: [], lamps: [], masts: [], floods: [], bulkheads: [], portal: null, moon: null, flash: null, hemi: null, eyeFill: null };
  const SODIUM = [1.0, 0.50, 0.16], WARM = [1.0, 0.66, 0.36], COLD = [0.60, 0.77, 1.0];
  const spot = (name, col, cd, pos, to, angle, pen, dist = 0, decay = 2, parent = group) => { const s = new THREE.SpotLight(new THREE.Color(col[0], col[1], col[2]), cd, dist, angle, pen, decay); s.name = name; s.position.fromArray(pos); s.target.position.fromArray(to); s.castShadow = false; if (parent) parent.add(s, s.target); return s; };
  const point = (name, col, cd, pos, dist) => { const p = new THREE.PointLight(new THREE.Color(col[0], col[1], col[2]), cd, dist, 2); p.name = name; p.position.fromArray(pos); p.castShadow = false; group.add(p); return p; };
  const glowMat = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k) });
  const hemi = lights.hemi = new THREE.HemisphereLight(new THREE.Color(0.50, 0.66, 1.0), new THREE.Color(0.9, 0.6, 0.35), K.hemi); group.add(hemi);
  // a cold soft key from the upper left, as from a thinner patch of cloud: it parts the face from the flank and lets the piers shade the bay. A spot without
  // falloff (candela reads as lux), so that its cone holds the building and never reaches the perimeter in front, which stays in silhouette
  { const m = lights.moon = spot('ext-moon', [0.52, 0.68, 1.0], K.moon, K.moonPos, [-10, 92, -20], 0.40, 0.6, 0, 0);
    m.castShadow = true; m.shadow.mapSize.set(o.draft ? 2048 : 4096, o.draft ? 2048 : 4096); m.shadow.bias = -0.0005; m.shadow.normalBias = 0.35; m.shadow.camera.near = 140; m.shadow.camera.far = 900; m.shadow.autoUpdate = false; m.shadow.needsUpdate = true; }
  // sheet lightning: a brief cold light from far behind the building
  { const f = lights.flash = new THREE.DirectionalLight(new THREE.Color(0.66, 0.78, 1.0), 0); f.name = 'ext-flash'; f.position.set(180, 250, -470); f.target.position.set(-50, 20, 80); f.castShadow = true; f.shadow.mapSize.set(2048, 2048); f.shadow.bias = -0.0006; f.shadow.normalBias = 0.5; const c = f.shadow.camera; c.left = -330; c.right = 330; c.top = 330; c.bottom = -330; c.near = 60; c.far = 1100; c.updateProjectionMatrix();
    f.shadow.autoUpdate = false; f.shadow.needsUpdate = true; group.add(f, f.target); }
  // the portal: a glazed screen lit cold from the lobby behind it, and the light it throws down the steps
  { const cv = document.createElement('canvas'); cv.width = 720; cv.height = 500; const c = cv.getContext('2d'), R = mulberry(77); c.fillStyle = '#000'; c.fillRect(0, 0, 720, 500);
    for (let i = 0; i < 9; i++) { const x = 8 + i * 79, g = c.createLinearGradient(0, 60, 0, 500); const b = 0.55 + 0.45 * R(); g.addColorStop(0, `rgba(${150 * b},${190 * b},${240 * b},1)`); g.addColorStop(0.55, `rgba(${190 * b},${225 * b},255,1)`); g.addColorStop(1, `rgba(${90 * b},${120 * b},${160 * b},1)`);
      c.fillStyle = g; c.fillRect(x, 150, 72, 342); c.fillStyle = `rgba(${120 * b},${160 * b},${215 * b},1)`; c.fillRect(x, 20, 72, 118); c.fillStyle = '#000'; c.fillRect(x + 34, 150, 4, 342); c.fillRect(x, 300, 72, 5); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2 * PORTAL.hw, PORTAL.h), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.5, 1.5, 1.5) })); scr.position.set(0, PORTAL.h / 2, PZ - 8.9); group.add(scr);
    lights.portal = spot('ext-portal', COLD, K.portal, [0, 10.5, PZ - 7.5], [0, 0, PZ + 42], 1.02, 0.9, 240);
    point('ext-portal-in', COLD, 900, [0, 8, PZ - 4.5], 30); }
  // loading bays: a shutter at the back of each, a bulkhead lamp under most lintels
  { const sh = [], lampG = new THREE.CapsuleGeometry(0.11, 0.26, 4, 10), heads = [];
    const gaps = [];
    BAYS.forEach((b, i) => { const open = hash(i, 23) < 0.34 ? 0.35 + 1.5 * hash(i, 29) : 0, on = hash(i, 91) > 0.36;
      sh.push([b.x - b.w / 2, b.x + b.w / 2, open, b.h, PZ - 9.2, PZ - 8.6]); if (open) gaps.push([b.x, open / 2, PZ - 9.4, b.w, open]);
      if (on) { heads.push([b.x + (hash(i, 5) - 0.5) * 1.5, b.h + 0.75, PZ + 0.35]); lights.bulkheads.push(point('ext-bulk-' + i, SODIUM, K.bulk * (0.45 + 1.0 * hash(i, 17)), [b.x, b.h + 0.6, PZ + 1.3], 30)); } });
    const gm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glowMat([1.0, 0.6, 0.26], 2.6), gaps.length); gaps.forEach((g, i) => gm.setMatrixAt(i, _M.compose(_P.set(g[0], g[1], g[2]), _Q.identity(), _S.set(g[3], g[4], 1)))); gm.frustumCulled = false; tower.add(gm);
    M.iron = concreteMaterial(setIron, S, { tile: 1.12, tone: [0.36, 0.40, 0.42], wet: 0.5, streaks: 0.7, spill: 0, params: { metalness: 0.5 } });
    tower.add(boxes(sh, M.iron));
    const hm = new THREE.InstancedMesh(lampG, glowMat(SODIUM, 26), heads.length); heads.forEach((h, i) => hm.setMatrixAt(i, _M.compose(_P.fromArray(h), _Q.setFromEuler(_E.set(0, 0, Math.PI / 2)), _S.set(1, 1, 1)))); hm.frustumCulled = false; tower.add(hm); }
  // floods on the parapet that wash the foot of the face
  { const heads = []; for (let i = 0; i < 6; i++) { const x = -70 + i * 28; lights.floods.push(spot('ext-flood-' + i, WARM, K.flood, [x, POD + 1.9, PZ - 3], [x * 0.95, 78, -1], 1.0, 1, 150)); }
    for (let i = 0; i < 17; i++) heads.push({ c: [-104 + i * 13, POD + 1.75, PZ - 2.2], s: [0.7, 0.45, 0.5], rx: -0.9 });
    tower.add(boxes(heads, M.steel));
    const gl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 10, 8), glowMat(WARM, 10), heads.length); heads.forEach((h, i) => gl.setMatrixAt(i, _M.makeTranslation(h.c[0], h.c[1] + 0.22, h.c[2] - 0.22))); gl.frustumCulled = false; tower.add(gl); }

  { // what stands on the roofs: plant rooms, tanks, rails, aerials with a lamp at the tip. A skyline is never a ruled line.
    const R = mulberry(211), cl = [], tanks = [], masts = [], tips = [];
    const roof = (x0, x1, z0, z1, y, n) => { for (let i = 0; i < n; i++) { const w = 2.5 + 7 * R(), d = 2.5 + 5 * R(), h = 1.6 + 3.8 * R() * R(), x = lerp(x0 + w / 2 + 1, x1 - w / 2 - 1, R()), z = lerp(z0 + d / 2 + 1, z1 - d / 2 - 1, R());
        if (R() < 0.25) tanks.push([x, y + h * 0.6, z, 1.2 + 1.2 * R(), h * 1.2]); else { cl.push([x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2]); if (R() < 0.5) cl.push([x - w / 2 + 0.4, x - w / 2 + 1.3, y + h, y + h + 0.8 + R(), z - 0.5, z + 0.5]); } }
      for (let x = x0; x <= x1 + 0.01; x += 2.4) cl.push([x - 0.03, x + 0.03, y, y + 1.1, z1 - 0.08, z1 - 0.02]); cl.push([x0, x1, y + 1.04, y + 1.1, z1 - 0.08, z1 - 0.02], [x0, x1, y + 0.55, y + 0.6, z1 - 0.07, z1 - 0.03]);      // rail along the front edge
      const m = 1 + Math.floor(R() * 2); for (let i = 0; i < m; i++) { const x = lerp(x0 + 4, x1 - 4, R()), z = lerp(z0 + 4, z1 - 4, R()), h = 9 + 16 * R(); masts.push(polyTube([[x, y, z], [x, y + h, z]], 0.07, 5), polyTube([[x - 1.2, y + h * 0.7, z], [x + 1.2, y + h * 0.7, z]], 0.03, 4), polyTube([[x, y + h * 0.55, z - 0.9], [x, y + h * 0.55, z + 0.9]], 0.03, 4)); tips.push([x, y + h + 0.15, z]); } };
    for (const w of WINGS) roof(w.x0 + 1, w.x1 - 1, w.z0 + 2, w.z1 - 0.6, w.y + 1.4, 9);
    roof(-329, -197, -68, -27, 15.9, 12); roof(197, 299, -78, -31, 19, 9); roof(-111, -86.5, 1, PZ - 4, POD, 4); roof(86.5, 111, 1, PZ - 4, POD, 4);
    tower.add(boxes(cl, M.podium));
    const tg = new THREE.CylinderGeometry(1, 1, 1, 16), tm = new THREE.InstancedMesh(tg, M.iron, tanks.length); tanks.forEach((a, i) => tm.setMatrixAt(i, _M.compose(_P.set(a[0], a[1], a[2]), _Q.identity(), _S.set(a[3], a[4], a[3])))); tm.frustumCulled = false; tower.add(tm);
    const mm = new THREE.Mesh(mergeGeometries(masts), M.steel); mm.frustumCulled = false; tower.add(mm);
    const tp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), glowMat([1.0, 0.6, 0.25], 16), tips.length); tips.forEach((a, i) => tp.setMatrixAt(i, _M.makeTranslation(a[0], a[1], a[2]))); tp.frustumCulled = false; tower.add(tp); }

  // ================================================================================================================== the eye
  let eye = null, eyeGlow = null, saccade = () => [0, 0];
  if (o.eye) try { const { createTelescreen } = await import('/src/world/telescreen.js');
    saccade = (await import('/src/world/telescreen.js')).saccade; eye = createTelescreen(engine, { position: [0, 0, 0], glow: 0, lightGain: 0, hall: { halfWidth: 40, floorY: -20, ceilY: 20 } }); await eye.ready;
    eye.group.remove(eye.light); eye.group.position.fromArray(PANEL.centre); eye.group.scale.setScalar(PANEL_S); group.add(eye.group);
    for (const k in eye.materials) { const m = eye.materials[k]; if (m && m.isMeshStandardMaterial) ownEnv(m, S); }
    lights.eyeFill = point('ext-eye-fill', COLD, K.eyeFill, [0, PANEL.centre[1] - 2, PANEL.centre[2] + 7], 80);
    // what the panel throws into the wet air: a wide cold cone whose apex lies behind the panel (it is as wide as the panel where it leaves it). Haze only: not in the scene.
    eyeGlow = spot('ext-eye-glow', COLD, 1, W([0, PANEL.centre[1], PANEL.centre[2] - 40]), W([-10, PANEL.centre[1] - 16, PANEL.centre[2] + 100]), 0.70, 1, 0, 2, null);
    log('eye');
  } catch (e) { console.warn('exterior: telescreen not usable, the panel stays dark:', e.message); eye = null; }

  // ================================================================================================================== ground
  let floor = null; const mirrorOnly = new THREE.Group(); mirrorOnly.name = 'ext-mirror-only'; mirrorOnly.visible = false; group.add(mirrorOnly);
  if (o.floor) try { const { createReflectiveFloor } = await import('/src/world/reflectfloor.js');
    floor = createReflectiveFloor(engine, { width: 1500, depth: 1500, y: 0, center: [0, 0], textures: { map: setAsphalt.map, normalMap: setAsphalt.normalMap, roughnessMap: setAsphalt.arm }, tileSize: 3,
      baseColor: [0.030, 0.031, 0.034], roughness: 0.24, wetness: 0.96, puddles: { amount: 0.4, scale: 7.5, seed: 9 }, dust: 0, cracks: 0.7, joints: { spacing: [7.5, 7.5], width: 0.02, strength: 0.8 }, slabWave: 0.006, slabTilt: 0.004,
      aisles: [{ axis: 'x', at: (ROAD.z0 + ROAD.z1) / 2 - 40, width: 9 }], resolutionScale: o.draft ? 0.35 : 0.5, taps: o.draft ? 2 : 4, interval: o.draft ? 2 : 1, overscan: { side: 0.05, down: 0.4 },
      beforeReflect: () => { mirrorOnly.visible = true; }, afterReflect: () => { mirrorOnly.visible = false; } });
    ownEnv(floor.material, S); floor.mesh.position.set(-40, 0, 40); group.add(floor.mesh); log('floor');      // (its own sky for the little the slab takes from the environment: not the hall's capture)
  } catch (e) { console.warn('exterior: mirror floor not usable, plain wet ground instead:', e.message); floor = null; }
  if (!floor) { const g = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), ownEnv(new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.2, metalness: 0 }), S, 2)); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; group.add(g); }

  // ================================================================================================================== lamp posts and masts
  // A gooseneck post: tapered column, a swan neck, an enamel dish (dark outside, white and lit inside), a sodium bulb. Built with the arm along +X.
  const LAMPS = [], MASTS = [[-84, 91], [-30, 64], [-136, 50]];
  for (const x of [-171, -140, -109, -78, -47, -16]) LAMPS.push({ p: [x, 0, 161], ry: -Math.PI / 2, h: 1, real: true });                 // the perimeter road
  for (const z of [132, 101, 70, 40]) for (const s of [-1, 1]) LAMPS.push({ p: [s * 9, 0, z], ry: s > 0 ? Math.PI : 0, h: 0.86, real: true });      // the avenue to the portal
  { const H0 = 8.3, col = new THREE.CylinderGeometry(0.062, 0.105, H0, 10, 1); col.translate(0, H0 / 2, 0);
    const sleeve = new THREE.CylinderGeometry(0.135, 0.15, 1.0, 10); sleeve.translate(0, 0.5, 0); const plate = new THREE.CylinderGeometry(0.24, 0.26, 0.05, 12); plate.translate(0, 0.025, 0);
    const neck = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, H0 - 0.1, 0], [0, H0 + 0.55, 0], [0.22, H0 + 1.02, 0], [0.75, H0 + 1.2, 0], [1.28, H0 + 1.02, 0], [1.5, H0 + 0.62, 0]].map(p => new THREE.Vector3(...p))), 32, 0.034, 8);
    const prof = [[0.045, 0.0], [0.07, -0.07], [0.11, -0.12], [0.26, -0.2], [0.37, -0.285], [0.385, -0.3]].map(p => new THREE.Vector2(p[0], p[1])), dish = new THREE.LatheGeometry(prof, 28); dish.translate(1.5, H0 + 0.62, 0);
    const bulb = new THREE.SphereGeometry(0.075, 14, 10); bulb.scale(1, 1.35, 1); bulb.translate(1.5, H0 + 0.62 - 0.2, 0);
    const mats = LAMPS.map(l => new THREE.Matrix4().compose(new THREE.Vector3(...l.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, l.ry, 0)), new THREE.Vector3(1, l.h, 1)));
    const inst = (g, m) => { const im = new THREE.InstancedMesh(g, m, mats.length); mats.forEach((x, i) => im.setMatrixAt(i, x)); im.frustumCulled = false; im.castShadow = false; group.add(im); return im; };
    const enamel = ownEnv(new THREE.MeshStandardMaterial({ color: 0x0c1410, roughness: 0.3, metalness: 0.1, side: THREE.FrontSide }), S, 2);
    inst(mergeGeometries([col, sleeve, plate, neck]), M.steel); inst(dish, enamel); inst(dish, new THREE.MeshBasicMaterial({ color: new THREE.Color(7.0, 3.6, 1.25), side: THREE.BackSide })); inst(bulb, glowMat(SODIUM, 120));
    for (const l of LAMPS) { const c = Math.cos(l.ry), s = Math.sin(l.ry), hx = l.p[0] + 1.5 * c, hz = l.p[2] - 1.5 * s, hy = (H0 + 0.4) * l.h;
      l.head = [hx, hy, hz]; l.light = spot('ext-lamp', SODIUM, K.lamp * (0.85 + 0.3 * hash(Math.round(l.p[0] * 3 + l.p[2]), 3)), l.head, [hx + 0.4 * c, 0, hz - 0.4 * s], 1.16, 0.85, 70); lights.lamps.push(l.light); } }
  { const HM = 21, pole = new THREE.CylinderGeometry(0.15, 0.3, HM, 12); pole.translate(0, HM / 2, 0); const ring = new THREE.TorusGeometry(0.95, 0.05, 6, 20); ring.rotateX(Math.PI / 2); ring.translate(0, HM - 0.1, 0);
    const heads = [], glows = []; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4, h = new THREE.BoxGeometry(0.55, 0.3, 0.42); h.rotateX(0.5); h.rotateY(-a + Math.PI / 2); h.translate(0.95 * Math.cos(a), HM - 0.25, 0.95 * Math.sin(a)); heads.push(h);
      const g = new THREE.PlaneGeometry(0.46, 0.34); g.rotateX(Math.PI / 2 - 0.5 + Math.PI); g.rotateY(-a + Math.PI / 2); g.translate(0.95 * Math.cos(a), HM - 0.42, 0.95 * Math.sin(a)); glows.push(g); }
    const body = mergeGeometries([pole, ring, ...heads]), glow = mergeGeometries(glows), mats = MASTS.map(m => new THREE.Matrix4().makeTranslation(m[0], 0, m[1]));
    const a = new THREE.InstancedMesh(body, M.steel, mats.length), b = new THREE.InstancedMesh(glow, new THREE.MeshBasicMaterial({ color: new THREE.Color(60, 31, 10), side: THREE.DoubleSide }), mats.length);
    mats.forEach((x, i) => { a.setMatrixAt(i, x); b.setMatrixAt(i, x); }); a.frustumCulled = b.frustumCulled = false; group.add(a, b);
    for (const m of MASTS) lights.masts.push(spot('ext-mast', SODIUM, K.mast, [m[0], HM - 0.5, m[1]], [m[0], 0, m[1]], 1.22, 0.8, 110)); }

  // ================================================================================================================== searchlights
  // Each is a cone whose apex lies K.beamNear m behind the lamp, so the beam is already 1.8 m wide where it leaves the lamp, and seen from the side its brightness
  // falls as 1 / distance (see cloudfog.js). lamp: local position. x / z: its lean from the vertical towards +X / +Z in degrees, as [centre, amplitude, period s,
  // time (s into the shot) at which it passes the centre]: a slow sine whose near-straight stretch spans the shot, so no beam turns back while the shot plays and
  // each travels 13 to 19 degrees in it (2 to 2.5 degrees a second). The two on the left wing lean towards each other and cross about 80 m up, under the cloud
  // and left of the tower (frame x 0.12 to 0.15, y 0.31 to 0.35 from 3.3 s to the cut: lab/v10/exterior/tools/beams.mjs prints the table).
  const BEAMS = [
    { lamp: [-146, 50.4, -30], x: [22, 14.5, 36, 4.25], z: [20, 4, 23, 2.0] },        // on the plant floor of the left wing, leaning right and sweeping on to the right (never past 32 degrees: beyond that it would run into the tower's corner inside the cloud)
    { lamp: [-114.5, 45.0, -16], x: [-30, 19, 44, 3.4], z: [15, -5, 29, 6.0] },     // beside its stair tower, leaning left and coming upright: the two cross
    { lamp: [150, 38.5, -40], x: [-5, 11, 40, 4.0], z: [17, 4, 19, 1.0] },           // on the right wing, towards the lens
  ];
  const BEAM_NEAR = K.beamNear, BEAM_ANGLE = K.beamAngle, BEAM_COL = [0.70, 0.83, 1.0], DEG = Math.PI / 180;
  { const rl = BEAM_NEAR * Math.tan(BEAM_ANGLE), hous = new THREE.CylinderGeometry(rl * 1.06, rl * 0.86, 1.5, 20, 1, true), lens = new THREE.CircleGeometry(rl, 24), base = new THREE.CylinderGeometry(0.5, 0.7, 1.6, 12);
    for (const b of BEAMS) { b.light = spot('ext-beam', BEAM_COL, K.beamCd * K.beam, b.lamp, add(b.lamp, [0, 1, 0]), BEAM_ANGLE, 0.8, 0, 2); lights.searchlights.push(b.light);
      b.housing = new THREE.Mesh(hous, ownEnv(new THREE.MeshStandardMaterial({ color: 0x1a1d20, roughness: 0.45, metalness: 0.8, side: THREE.DoubleSide }), S)); b.lens = new THREE.Mesh(lens, new THREE.MeshBasicMaterial({ color: new THREE.Color(30, 36, 46) }));
      const st = new THREE.Mesh(base, M.steel); st.position.set(b.lamp[0], b.lamp[1] - 1.5, b.lamp[2]); group.add(b.housing, b.lens, st);
      // what the wet ground mirrors of it: the haze is laid over the picture after the mirror pass, so in that pass alone the beam is a plain additive cone
      const LB = 80, cg = new THREE.CylinderGeometry((BEAM_NEAR + LB) * Math.tan(BEAM_ANGLE) * 0.7, rl * 0.7, LB, 12, 1, true); cg.translate(0, LB / 2, 0);
      const cc = []; for (let i = 0; i < cg.attributes.position.count; i++) { const k = (cg.attributes.position.getY(i) > LB / 2 ? 0.012 : 0.11) * K.beamMirror; cc.push(BEAM_COL[0] * k, BEAM_COL[1] * k, BEAM_COL[2] * k); } cg.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
      b.proxy = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); b.proxy.frustumCulled = false; mirrorOnly.add(b.proxy); } }
  const beamDir = (b, t) => { const lx = DEG * (b.x[0] + b.x[1] * Math.sin(2 * Math.PI * (t - b.x[3]) / b.x[2])), lz = DEG * (b.z[0] + b.z[1] * Math.sin(2 * Math.PI * (t - b.z[3]) / b.z[2])); return nrm([Math.tan(lx), 1, Math.tan(lz)]); };

  // ================================================================================================================== the perimeter
  const perim = new THREE.Group(); perim.name = 'perimeter'; group.add(perim);
  const HERO = { x0: -114.8, n: 6, w: 3.0, h: 2.42 };                              // six panels of real wire where the lens stands; the rest of the fence is the CC0 kit
  { // kerbs of the road, the footing of the fence
    const kb = []; for (let x = -330; x < 150; x += 3.02) { kb.push([x, x + 3.0, 0, 0.15, ROAD.z1, ROAD.z1 + 0.3], [x, x + 3.0, 0, 0.15, ROAD.z0 - 0.3, ROAD.z0], [x, x + 3.0, 0, 0.2, FENCE_Z - 0.14, FENCE_Z + 0.14]); }
    perim.add(boxes(kb, M.near, { cast: false }));
    // hero fence: chain-link woven wire by wire, posts, a top rail, three strands of barbed wire on outward arms
    const mesh = chainLink(HERO.w - 0.07, HERO.h - 0.1), posts = [], rails = [], barbs = [], strands = [];
    const meshI = new THREE.InstancedMesh(mesh, M.wire, HERO.n); for (let i = 0; i < HERO.n; i++) meshI.setMatrixAt(i, _M.makeTranslation(HERO.x0 + i * HERO.w + 0.048, 0.234, FENCE_Z)); meshI.frustumCulled = false; meshI.castShadow = false; perim.add(meshI);      // the fabric hangs from the top rail, 2 cm clear of each post
    const x1 = HERO.x0 + HERO.n * HERO.w, R = mulberry(31);
    for (let i = 0; i <= HERO.n; i++) { const x = HERO.x0 + i * HERO.w; posts.push(polyTube([[x, 0.15, FENCE_Z], [x, 2.62, FENCE_Z]], 0.03, 10), polyTube([[x, 2.58, FENCE_Z], [x, 3.06, FENCE_Z + 0.44]], 0.017, 6)); }
    rails.push(polyTube([[HERO.x0, 2.56, FENCE_Z], [x1, 2.56, FENCE_Z]], 0.021, 8), polyTube([[HERO.x0, 0.23, FENCE_Z + 0.004], [x1, 0.23, FENCE_Z + 0.004]], 0.0025, 4));
    for (const f of [0.3, 0.62, 0.95]) { const y = 2.58 + 0.48 * f, z = FENCE_Z + 0.44 * f, pts = []; for (let k = 0; k <= HERO.n * 6; k++) { const u = k / 6, sag = 0.022 * Math.sin(Math.PI * (u % 1)); pts.push([HERO.x0 + u * HERO.w, y - sag, z]); }
      strands.push(polyTube(pts, 0.0022, 4));
      for (let x = HERO.x0 + 0.06; x < x1; x += 0.105) { const u = ((x - HERO.x0) / HERO.w) % 1, sag = 0.022 * Math.sin(Math.PI * u), a = R() * 3.14; barbs.push({ c: [x, y - sag, z], s: [0.0032, 0.03, 0.0032], rz: 0.6, rx: a }, { c: [x + 0.006, y - sag, z], s: [0.0032, 0.03, 0.0032], rz: -0.6, rx: a + 1.2 }); } }
    const steelwork = new THREE.Mesh(mergeGeometries([...posts, ...rails, ...strands]), M.wire); steelwork.castShadow = true; perim.add(steelwork, boxes(barbs, M.wire, { cast: false }));
    // rain water hanging on the wire: beads at the knuckles. A bead is a lens: most show the dark yard, some hold a lamp or the eye's glow (out of focus they become the first bokeh of the film)
    const nd = 900 * HERO.n, drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), nd), cell = 0.0354, dc = new THREE.Color();
    for (let i = 0; i < nd; i++) { const k = 1 + Math.floor(R() * 64), m0 = Math.floor(R() * 82), j = m0 + ((m0 + k) % 2), r = 0.0018 + 0.0026 * R() * R(), x = HERO.x0 + Math.floor(R() * HERO.n) * HERO.w + 0.048 + j * cell;      // at a knuckle: lattice points whose column + row is even
      drops.setMatrixAt(i, _M.compose(_P.set(x, 0.234 + k * cell - r * 0.9, FENCE_Z + (R() - 0.5) * 0.003), _Q.identity(), _S.set(r, r * 1.25, r)));
      const hot = R() < 0.09, lv = hot ? 0.9 + 5 * R() * R() : 0.03 + 0.12 * R(), warm = R() < (x < -106.5 ? 0.75 : 0.25); dc.setRGB(warm ? lv : 0.62 * lv, warm ? 0.55 * lv : 0.8 * lv, warm ? 0.2 * lv : lv); drops.setColorAt(i, dc); }
    drops.frustumCulled = false; drops.castShadow = false; perim.add(drops); }

  // the rest of the fence, the power line, the things by the road: CC0 props
  let poleInfo = null;
  if (o.props) try { const { loadProp, instancedProp, useAlphaHash } = await import('/assets/models/props.js');
    const own = g => { g.traverse(x => { if (x.isMesh) { x.material = [].concat(x.material).map(m => ownEnv(m.clone(), S))[0]; x.frustumCulled = false; } }); return g; };
    const mats = (list) => list.map(a => new THREE.Matrix4().compose(new THREE.Vector3(a[0], a[1], a[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a[3] || 0, 0)), new THREE.Vector3().setScalar(a[4] || 1)));
    { const W2 = 1.914, list = [], plist = []; for (let x = -262; x < 96; x += W2) { if (x + W2 > HERO.x0 - 0.05 && x < HERO.x0 + HERO.n * HERO.w + 0.05) continue; list.push([x + W2 / 2, 0.18, FENCE_Z, 0]); plist.push([x, 0.18, FENCE_Z, 0]); }
      const f = own(await instancedProp('modular_chainlink_fence', mats(list), { parts: 'modular_chainlink_fence_double', base: true })); useAlphaHash(f); perim.add(f);
      const p = own(await instancedProp('modular_chainlink_fence', mats(plist), { parts: 'modular_chainlink_fence_post', base: true })); perim.add(p); log('fence kit'); }
    { // power line: the kit's assembled pole at 1.5 times its size, turned so its crossarms lie across the line
      const SC = 1.5, proto = await loadProp('modular_electricity_poles', { parts: /^preset_03_/, base: true }); proto.updateMatrixWorld(true);
      const arm = proto.getObjectByName('preset_03_connection_large_offset_01') || proto, lo = proto.getObjectByName('preset_03_connection_small_01_02') || proto, b1 = new THREE.Box3().setFromObject(arm, true), b2 = new THREE.Box3().setFromObject(lo, true);
      poleInfo = { top: [b1.min.x, b1.max.x, b1.max.y, (b1.min.z + b1.max.z) / 2], low: [b2.min.x, b2.max.x, b2.max.y, (b2.min.z + b2.max.z) / 2] };
      const PX = [-252, -210, -168, -126, -84, -42, 0, 42, 84], PZL = ROAD.z0 - 1.6, list = PX.map((x, i) => [x, 0, PZL, Math.PI / 2 + (hash(i, 7) - 0.5) * 0.06, SC]);
      perim.add(own(await instancedProp('modular_electricity_poles', mats(list), { parts: /^preset_03_/, base: true })));
      // a point (px along the arm, height) of the kit's pole -> local metres: the arm's own +X is turned to -Z
      const at = (i, px, py, pz) => [PX[i] + pz * SC, py * SC, PZL - px * SC], wires = [], T0 = poleInfo.top, L0 = poleInfo.low;
      const taps = [[T0[0] + 0.1, T0[2] - 0.02, T0[3]], [(T0[0] + T0[1]) / 2, T0[2] - 0.02, T0[3]], [T0[1] - 0.1, T0[2] - 0.02, T0[3]], [L0[0] + 0.08, L0[2] - 0.02, L0[3]], [L0[1] - 0.08, L0[2] - 0.02, L0[3]]];
      for (let i = 0; i + 1 < PX.length; i++) taps.forEach((tp, w) => { const a = at(i, ...tp), b = at(i + 1, ...tp), sag = 0.7 + 0.5 * hash(i * 7 + w, 3), pts = []; for (let k = 0; k <= 22; k++) { const u = k / 22; pts.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)]); } wires.push(polyTube(pts, 0.011, 5)); });
      // a service drop from the pole the lens can see down to the lamp beside it
      { const a = at(4, ...taps[4]), b = [LAMPS[3].p[0], 8.2, LAMPS[3].p[2]], pts = []; for (let k = 0; k <= 14; k++) { const u = k / 14; pts.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u) - 0.5 * 4 * u * (1 - u), lerp(a[2], b[2], u)]); } wires.push(polyTube(pts, 0.008, 5)); }
      const wm = new THREE.Mesh(mergeGeometries(wires), ownEnv(new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.35, metalness: 0.3 }), S, 2)); wm.frustumCulled = false; perim.add(wm); log('power line'); }
    { // by the road: two barriers outside the fence, a cabinet and drums at the foot of the nearest lamp
      const put = async (id, x, y, z, ry = 0, sc = 1, opt = {}) => { const g = own(await loadProp(id, opt)); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(sc); perim.add(g); return g; };
      await put('concrete_road_barrier', -100.9, 0, 174.45, 0.06); await put('concrete_road_barrier', -99.3, 0, 174.6, 0.1); await put('concrete_road_barrier_02', -112.6, 0, 174.5, -0.05);
      await put('utility_box_01', -110.3, 0, 160.0, 0.2); await put('barrel_03', -112.9, 0, 159.4, 1.1); await put('barrel_03', -79.6, 0, 159.8, 0.3); }
    log('props');
  } catch (e) { console.warn('exterior: props not usable, the far fence and the power line are left out:', e.message, e.stack); }

  // a pipe run on trestles across the left of the yard: in from the left, an expansion loop, then away towards the podium. Lagged, banded, flanged.
  { const Y = 5.0, ZP = 100, XT = -88, path = [[-300, Y, ZP], [-126, Y, ZP], [-126, Y + 2.7, ZP], [-116, Y + 2.7, ZP], [-116, Y, ZP], [XT, Y, ZP], [XT, Y, 24], [XT, 3.0, 17.5]];
    const off = p => [p[0] + (p[2] < ZP - 1 ? 0.95 : 0), p[1] - 0.16, p[2] + (p[2] < ZP - 1 ? 0 : -0.95)];
    const big = polyTube(fillet(path, 1.1, 6), 0.36, 16), small = polyTube(fillet(path.map(off), 0.9, 6), 0.22, 12), bands = [], fl = [], tr = [];
    const flange = new THREE.CylinderGeometry(0.48, 0.48, 0.09, 16), band = new THREE.CylinderGeometry(0.375, 0.375, 0.06, 16);
    for (let x = -296; x < XT - 2; x += 1.5) { if (x > -128.5 && x < -113.5) continue; (Math.round((x + 296) / 1.5) % 5 === 0 ? fl : bands).push({ c: [x, Y, ZP], s: [1, 1, 1], rz: Math.PI / 2 }); }
    for (let z = ZP - 3; z > 26; z -= 1.5) (Math.round((ZP - 3 - z) / 1.5) % 5 === 0 ? fl : bands).push({ c: [XT, Y, z], s: [1, 1, 1], rx: Math.PI / 2 });
    // a bent every 7.5 m: two legs, a cap beam, cross bracing, footings
    const bent = (x, z, alongX) => { const q = (a0, a1, y0, y1, b0, b1) => (alongX ? [x + a0, x + a1, y0, y1, z + b0, z + b1] : [x + b0, x + b1, y0, y1, z + a0, z + a1]), s = alongX ? 1 : -1;
      tr.push(q(-0.08, 0.08, 0, Y - 0.36, -0.75 * s - 0.08, -0.75 * s + 0.08), q(-0.08, 0.08, 0, Y - 0.36, 1.55 * s - 0.08, 1.55 * s + 0.08), q(-0.1, 0.1, Y - 0.58, Y - 0.36, Math.min(-1.0 * s, 1.8 * s), Math.max(-1.0 * s, 1.8 * s)), q(-0.3, 0.3, 0, 0.3, Math.min(-1.15 * s, 1.95 * s), Math.max(-1.15 * s, 1.95 * s)));
      const L = Math.hypot(2.3, Y - 1.2), ang = Math.atan2(Y - 1.2, 2.3); for (const sg of [-1, 1]) tr.push(alongX ? { c: [x, (Y - 0.6 + 0.6) / 2, z + 0.4], s: [0.05, 0.05, L], rx: sg * ang } : { c: [x + 0.4 * -1 + 0.8, (Y - 0.6 + 0.6) / 2, z], s: [L, 0.05, 0.05], rz: sg * ang }); };
    for (let x = -294; x < XT - 1; x += 7.5) bent(x, ZP, true); for (let z = ZP - 7.5; z > 24; z -= 7.5) bent(XT, z, false);
    M.clad = concreteMaterial(setIron, S, { tile: 1.12, tone: [0.42, 0.45, 0.48], wet: 0.6, streaks: 0.3, spill: 0, params: { metalness: 0.75, normalScale: new THREE.Vector2(0.35, 0.35) } });
    M.rust = concreteMaterial(setRust, S, { tile: 2, tone: [0.6, 0.6, 0.6], wet: 0.5, streaks: 0.4, spill: 0, params: { metalness: 0.3 } });
    const a = new THREE.Mesh(big, M.clad), b = new THREE.Mesh(small, M.rust); a.frustumCulled = b.frustumCulled = false; perim.add(a, b, boxes(fl, M.rust, { geo: flange }), boxes(bands, M.steel, { geo: band }), boxes(tr, M.steel)); }

  // low sheds in front of the pipe run: corrugated iron on concrete footings. One with a pitched roof and a stove pipe, one lean-to, a stack of pallets, gas bottles.
  { const B = [], Rf = [], D = [], F = [], heads = [], pipes = [];
    const shed = (x, z, w, d, hw, rise, ry, gable) => { const c = Math.cos(ry), sn = Math.sin(ry), at = (lx, ly, lz) => [x + lx * c + lz * sn, ly, z - lx * sn + lz * c];
      F.push({ c: [x, 0.17, z], s: [w + 0.4, 0.34, d + 0.4], ry });
      if (gable) { const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, hw); sh.lineTo(0, hw + rise); sh.lineTo(-w / 2, hw); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); g.translate(0, 0.34, -d / 2);
        const m = new THREE.Mesh(g, M.iron); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; perim.add(m);
        const sl = Math.hypot(w / 2, rise) + 0.55, pitch = Math.atan2(rise, w / 2); for (const sg of [-1, 1]) Rf.push({ c: at(sg * (w / 4 + 0.2), 0.34 + hw + rise / 2 - 0.06, 0), s: [sl, 0.07, d + 0.9], ry, rz: -sg * pitch }); Rf.push({ c: at(0, 0.34 + hw + rise + 0.03, 0), s: [0.3, 0.07, d + 0.95], ry });
      } else { B.push({ c: [x, 0.34 + hw / 2, z], s: [w, hw, d], ry }); Rf.push({ c: at(0, 0.34 + hw + rise / 2 + 0.05, 0.15), s: [w + 0.8, 0.07, Math.hypot(d, rise) + 0.9], ry, rx: Math.atan2(rise, d) }); B.push({ c: at(0, 0.34 + hw + rise * 0.25, -d / 2 + 0.06), s: [w, rise * 0.5, 0.1], ry }); }
      D.push({ c: at(w * 0.2, 0.34 + 1.05, d / 2 + 0.04), s: [1.1, 2.1, 0.07], ry }, { c: at(-w * 0.22, 0.34 + 1.7, d / 2 + 0.03), s: [1.3, 0.8, 0.05], ry });
      return at; };
    const atA = shed(-100, 109.5, 11, 6.5, 3.1, 1.5, 0.12, true), atB = shed(-115.5, 107, 7, 4.6, 2.7, 0.8, -0.22, false); shed(-139, 110, 13, 7, 3.4, 1.7, 0.05, true);
    pipes.push(polyTube([atA(2.6, 4.4, -1.2), atA(2.6, 6.4, -1.2)], 0.09, 8), polyTube([atA(2.6, 6.38, -1.2), atA(2.6, 6.62, -1.2)], 0.17, 8), polyTube([atB(-2.2, 3.3, 0.6), atB(-2.2, 4.5, 0.6)], 0.07, 8));
    for (const [lx, lz, n] of [[7.2, 1.2, 6], [8.4, 0.3, 3]]) for (let k = 0; k < n; k++) { const p = atA(lx, 0.09 + k * 0.15, lz); D.push({ c: p, s: [1.2, 0.03, 1.0], ry: 0.12 + (hash(k, 3) - 0.5) * 0.1 }, { c: [p[0], p[1] + 0.06, p[2]], s: [1.1, 0.09, 0.12], ry: 0.12 }); }      // pallets
    for (let k = 0; k < 4; k++) pipes.push(polyTube([atB(4.2 + 0.3 * k, 0, 1.6 + 0.12 * (k % 2)), atB(4.2 + 0.3 * k, 1.45, 1.6 + 0.12 * (k % 2))], 0.115, 10), polyTube([atB(4.2 + 0.3 * k, 1.45, 1.6 + 0.12 * (k % 2)), atB(4.2 + 0.3 * k, 1.62, 1.6 + 0.12 * (k % 2))], 0.05, 8));      // gas bottles
    perim.add(boxes(F, M.near), boxes(B, M.iron), boxes(Rf, M.rust), boxes(D, M.steel)); const pm = new THREE.Mesh(mergeGeometries(pipes), M.steel); pm.frustumCulled = false; pm.castShadow = true; perim.add(pm);
    // one lamp on the far gable of the big shed: it pools on the ground behind and leaves the sheds dark against it
    { const hp = atA(-5.62, 3.25, 0.4); heads.push(hp); lights.bulkheads.push(point('ext-shed', SODIUM, K.bulk * 1.4, atA(-6.3, 3.1, 0.4), 26)); }
    const hm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 10, 8), glowMat(SODIUM, 22), heads.length); heads.forEach((h, i) => hm.setMatrixAt(i, _M.makeTranslation(h[0], h[1], h[2]))); hm.frustumCulled = false; perim.add(hm); }
  // a guard post by the road: cast concrete, a roof slab with a deep overhang, one lit window on each side the road can be watched from
  { const G = [-48, 0, 136], ry = -0.55, c = Math.cos(ry), s = Math.sin(ry), at = (lx, ly, lz) => [G[0] + lx * c + lz * s, ly, G[2] - lx * s + lz * c], hut = new THREE.Group();
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, '#ffe2a8'); gr.addColorStop(0.5, '#e9a04e'); gr.addColorStop(1, '#3a2110'); g.fillStyle = gr; g.fillRect(0, 0, 512, 192);
    g.fillStyle = 'rgba(20,12,6,0.9)'; g.fillRect(300, 86, 120, 106); g.fillRect(70, 120, 60, 72); g.fillStyle = 'rgba(30,18,8,0.55)'; for (let y = 6; y < 70; y += 9) g.fillRect(0, y, 512, 4);      // a cabinet, a chair back, a blind half drawn
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const wm = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(2.4, 2.4, 2.4) });
    const body = new THREE.Mesh(new RoundedBoxGeometry(4.4, 2.7, 3.2, 2, 0.05), M.near); body.position.set(0, 1.35, 0); const roof = new THREE.Mesh(new RoundedBoxGeometry(5.9, 0.24, 4.7, 2, 0.04), M.near); roof.position.set(0, 2.82, 0.2);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.3, 3.7), M.near); plinth.position.y = 0.1; hut.add(body, roof, plinth);
    const win = (w, x, z, yaw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.95), wm); m.position.set(x, 1.72, z); m.rotation.y = yaw; hut.add(m);
      const bars = []; for (let k = 0; k <= Math.round(w / 0.8); k++) bars.push({ c: [-w / 2 + k * w / Math.round(w / 0.8), 0, 0.02], s: [0.05, 1.0, 0.05] }); bars.push({ c: [0, -0.5, 0.05], s: [w + 0.16, 0.07, 0.16] }, { c: [0, 0.5, 0.03], s: [w + 0.1, 0.06, 0.08] });
      const b = boxes(bars, M.steel, { cast: false }); b.position.copy(m.position); b.rotation.y = yaw; hut.add(b); };
    win(2.6, -0.3, 1.61, 0); win(1.8, -2.21, 0.1, -Math.PI / 2);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.05, 0.06), M.steel); door.position.set(1.55, 1.2, 1.62); hut.add(door);
    hut.position.set(G[0], 0, G[2]); hut.rotation.y = ry; hut.traverse(x => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } }); perim.add(hut);
    lights.bulkheads.push(point('ext-guard', [1.0, 0.62, 0.3], 70, at(-0.3, 1.6, 2.5), 14)); }

  // the far side of the site: low blocks and a scatter of lamps along the horizon, for something to lie behind the haze
  { const far = [], pts = [], cols = [], R = mulberry(57);
    for (let i = 0; i < 46; i++) { const a = -2.5 + 5.0 * R(), dd = 330 + 300 * R(), x = -20 + Math.sin(a) * dd, z = 60 - Math.cos(a) * dd, wv = 20 + 60 * R(), hv = 6 + 26 * R() * R(); if (Math.abs(x) < 200 && z > -110) continue; far.push([x - wv / 2, x + wv / 2, 0, hv, z - 12, z + 12]);
      for (let k = 0; k < 7; k++) { pts.push(x + (R() - 0.5) * wv, 2 + R() * hv, z + 12.4); const amb = R() < 0.8, lv = 1.2 + 5 * R(); cols.push(...(amb ? [lv, 0.5 * lv, 0.15 * lv] : [0.6 * lv, 0.75 * lv, lv])); } }
    for (let i = 0; i < 160; i++) { const a = -2.6 + 5.2 * R(), dd = 260 + 420 * R(); pts.push(-20 + Math.sin(a) * dd, 6 + 5 * R(), 60 - Math.cos(a) * dd); const lv = 2 + 9 * R(); cols.push(lv, 0.5 * lv, 0.15 * lv); }
    perim.add(boxes(far, M.podium, { cast: false }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const pm = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2 * UHD.look(), sizeAttenuation: false, vertexColors: true })); pm.frustumCulled = false; pm.name = 'far-lamps'; perim.add(pm); }

  // ================================================================================================================== sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(720, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true,
    uniforms: { tXNoise: S.uniforms.tXNoise, uFlash: { value: new THREE.Vector3(0, 0, 0) }, uFlashDir: { value: new THREE.Vector3(0.36, 0.26, -0.89).normalize() }, uTime: S.uniforms.uXTime },
    vertexShader: /* glsl */`varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`uniform sampler2D tXNoise; uniform vec3 uFlash; uniform vec3 uFlashDir; uniform float uTime; varying vec3 vD;
      void main() { vec3 d = normalize(vD); float el = max(d.y, 0.0), az = atan(d.x, -d.z);
        vec2 q = d.xz / (el + 0.12); float n = texture2D(tXNoise, q * 0.045 + vec2(uTime * 0.0006, 0.0)).r * 0.6 + texture2D(tXNoise, q * 0.13 + 0.3).g * 0.4;      // the far cloud deck, seen from below
        float hz = exp(-el * 10.0), town = smoothstep(0.25, 0.85, 0.5 + 0.5 * sin(az * 1.3 + 0.8));
        vec3 c = mix(vec3(0.016, 0.022, 0.032), mix(vec3(0.030, 0.038, 0.052), vec3(0.060, 0.040, 0.024), town), hz) * (0.65 + 0.7 * n);      // steel grey above, a band of far lamp glow under the cloud
        float fa = max(dot(d, uFlashDir), 0.0); c += uFlash * (pow(fa, 4.0) * (0.2 + 1.6 * n * n) * exp(-el * 1.6));      // sheet lightning inside the far cloud
        if (d.y < 0.0) c *= exp(d.y * 30.0);
        gl_FragColor = vec4(c, 0.0); }` }));
  sky.frustumCulled = false; sky.renderOrder = -900; sky.name = 'sky'; group.add(sky);

  // ================================================================================================================== air
  const fog = new CloudFog(engine, { density: K.fog, anisotropy: 0.62, heightFalloff: K.fogFall, baseHeight: o.place[1], ambient: K.ambient, noiseScale: 0.022, noiseStrength: 0.5, wind: [1.6, 0, 0.6], steps: o.draft ? 10 : 14, maxDistance: 760, resolutionScale: 0.5,
    cloud: { base: o.place[1] + K.cloudBase, ramp: K.cloudRamp, density: K.cloud, wave: 18, scale: 300, billow: 0.7, billowScale: K.billowScale, wind: [4, 1.5], belly: K.belly, bellyScale: K.bellyScale },
    patches: BEAMS.map(b => ({ origin: W(b.lamp), dir: [0, 1, 0], color: [0, 0, 0] })), patchRadius: K.patchR, patchDepth: K.patchDepth,      // where each beam enters the cloud (dir and colour: update())
    glow: { centre: [o.place[0] - 30, o.place[2] + 70], low: K.glowLow, lowRadius: K.glowLowR, lowHeight: K.glowLowH, under: K.glowUnder, underRadius: K.glowUnderR, underDepth: 55, lumps: K.lumps, lumps2: K.lumps2, lumpScale2: K.lumpScale2 },
    flash: { centre: W([110, 170, -330]), radius: 240, color: [0.55, 0.68, 1.0], level: 0 } });
  if (floor) floor.params.haze = { density: K.fog, color: K.floorSky };      // what the wet ground mirrors where nothing stands: the lit cloud above the site
  const fogBeams = BEAMS.map(b => fog.addLight(b.light, { scale: K.beamFog, near: BEAM_NEAR, extinct: true }));
  const fogEye = eyeGlow ? fog.addLight(eyeGlow, { scale: 1, near: 41 }) : null, fogFlash = fog.addLight(lights.flash, { scale: K.flashFog, shadows: true });
  for (const i of [2, 3, 1]) fog.addLight(LAMPS[i].light, { scale: 1 });                // the three lamps the lens can see
  for (const l of lights.masts) fog.addLight(l, { scale: 0.6 });
  fog.addLight(lights.portal, { scale: 1 });

  // ================================================================================================================== rain
  // Streaks (createRainStreaks of src/fx/cloudfog.js) are drawn after the haze, into its output (fog.late): a drop is dimmed by the air in front of IT, not by the air in front of
  // the tower behind it. Three kinds of volume: a box round the lens (long streaks, lit by the lamps it passes, by a cold key from the eye's side and by the grey of
  // the night), a wider box further in (short dashes in the cones of the road lamps), and a pool of rain round every far lamp (dense, dim and fine: the grain of its
  // cone, whose glow the haze carries). Splashes are createRain's of src/fx/atmos.js: they lie on the ground and take the ground's haze rightly; its streaks are not used.
  // K.rainAmb is what every drop of the two boxes catches of the lit cloud and the yard, whichever way the lens looks. It is in the units of the lights' sum
  // (the cold key alone gives about 26 looking straight at it, 2 at 40 degrees off): at the builder's 0.004 it did nothing, and the rain was a bright disc
  // round the key, which stands behind the tower's face, so it still read as rain on the tower. At 3 the streaks are readable over the sky to the frame's edge.
  let rain = null, rainMid = null, rainKey = null; const streaks = [], pools = [], splashes = [], flashSpec = o.lightning == null ? null : { times: [o.lightning], intensity: 1, seed: 5 };
  if (o.rain) try { const { createRain } = await import('/src/fx/atmos.js');
    const R0 = { speed: 9.5, wind: [1.6, 0, 0.7], gust: 0.5, groundY: o.place[1] };
    rain = createRainStreaks({ ...R0, count: o.rainCount, volume: [30, 26, 30], ahead: 16.5, lift: 5, intensity: K.rain, ambient: K.rainAmb, seed: 11 });
    // rain shows when it is lit from behind: besides the lamps it falls through, a cold key from the eye's side of the frame (it lights the rain only: not in the scene), aimed at the lens
    rainKey = spot('ext-rain-key', COLD, K.rainKey, W([-30, 70, 10]), W([-105, 4, 176]), 0.5, 1, 0, 2, null);
    rain.addLight(LAMPS[2].light, { gain: 0.7 }).addLight(LAMPS[3].light, { gain: 1 }).addLight(LAMPS[1].light, { gain: 1 }).addLight(rainKey).addLight(lights.masts[0]).addLight(lights.flash, { gain: 0.05 });
    rainMid = createRainStreaks({ ...R0, count: Math.round(o.rainCount * 2.6), volume: [76, 34, 76], ahead: 44, lift: 8, intensity: K.rainMid, diameter: 0.003, flicker: 0.1, ambient: mul(K.rainAmb, 0.5), seed: 23 });
    rainMid.addLight(LAMPS[3].light).addLight(LAMPS[2].light, { gain: 0.6 }).addLight(LAMPS[1].light).addLight(rainKey, { gain: 0.5 }).addLight(lights.flash, { gain: 0.03 });
    const pool = (light, centre, volume, count, gain, seed) => { const r = createRainStreaks({ ...R0, count, volume, centre: W(centre), intensity: K.rainFar * gain / K.poolDensity, diameter: 0.004, flicker: 0, edge: 0.2, edgeY: 0, stretch: K.poolStretch, cut: 2e-5, seed }); r.addLight(light); pools.push(r); };
    MASTS.forEach((m, i) => pool(lights.masts[i], [m[0], 10.7, m[1]], [34, 21.4, 34], Math.round(o.rainCount * 0.5 * K.poolDensity), 1, 101 + i));
    for (const i of [4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) { const h = LAMPS[i].head; pool(LAMPS[i].light, [h[0], (h[1] + 0.6) / 2, h[2]], [14, h[1] + 0.6, 14], Math.round(o.rainCount * 0.1 * K.poolDensity), 1, 120 + i); }
    pool(lights.portal, [0, 6.5, PZ + 16], [36, 13, 44], Math.round(o.rainCount * 0.3 * K.poolDensity), 0.5, 140);
    streaks.push(rain, rainMid, ...pools); for (const r of streaks) fog.late.add(r.mesh);
    fog.onLate = (renderer, ctx) => { for (const r of streaks) r.frame(ctx, fog); };
    const sp = (opt, lightsOf) => { const r = createRain({ ...R0, ...opt, ambient: [0, 0, 0] }); r.mesh.remove(r.streaks); lightsOf(r); splashes.push(r); group.add(r.mesh); };
    sp({ count: 40000, splashes: 40000, volume: [30, 22, 30], ahead: 16.5, intensity: K.splash, seed: 11 }, r => { for (const i of [2, 3, 1]) r.addLight(LAMPS[i].light, { gain: 1.3 }); r.addLight(rainKey).addLight(lights.masts[0]).addLight(lights.flash, { gain: 0.05 }); });
    sp({ count: 90000, splashes: 90000, volume: [72, 30, 72], ahead: 40, intensity: K.splashMid, ringSize: 0.09, ringGain: 1.6, crownGain: 0.6, seed: 23 }, r => { for (const i of [3, 2, 4, 1, 6, 7]) r.addLight(LAMPS[i].light, { gain: i === 2 ? 0.45 : 1 }); r.addLight(lights.masts[0]).addLight(lights.masts[1]); });
    log(`rain: ${streaks.reduce((n, r) => n + r.opts.count, 0)} streaks in ${streaks.length} volumes`);
  } catch (e) { console.warn('exterior: rain not usable:', e.message); rain = null; }

  // ================================================================================================================== time
  const _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 1);
  let levelLum = 0.7, eyeCtx = null;
  const { lightningLevel } = await import('/src/fx/atmos.js').catch(() => ({ lightningLevel: () => 0 }));
  const api = { group, place: o.place, fog, lights, eye, floor, rain, rains: streaks, splashes, sky, materials: M, shared: S, K, start: o.start, duration: EXTERIOR.duration, beams: BEAMS, lamps: LAMPS, haze: { beams: fogBeams, eye: fogEye, flash: fogFlash },
    panel: { centre: W(PANEL.centre), width: PANEL.width, height: PANEL.height, normal: [0, 0, 1] },
    lightning: o.lightning, info: { duration: EXTERIOR.duration, fps: EXTERIOR.fps, spp: EXTERIOR.spp, title: EXTERIOR.title, lightning: o.lightning },      // lightning: seconds after start (src/film/cues.js reads it for the far thunder)
    cam(t) { const c = exteriorCam(t - api.start); return { ...c, pos: W(c.pos), look: W(c.look), focusOn: W(c.focusOn) }; },
    grade() { return { exposure: K.ev, streak: K.streak, bloomMix: 0.07, halation: 0.22 }; },
    update(t, ctx) { const tl = t - api.start; S.uniforms.uXTime.value = tl; group.updateMatrixWorld(); S.uniforms.uXInv.value.copy(group.matrixWorld).invert();
      sky.position.copy(group.worldToLocal(_P.copy(engine.camera.position))); sky.position.y = 0;      // (camera.position, not its matrixWorld: that is still the last sub-frame's here)
      // searchlights
      BEAMS.forEach((b, i) => { const d = beamDir(b, tl), pt = fog.params.patches[i]; pt.dir = d; pt.color = mul(BEAM_COL, K.beamPatch * K.beam); b.light.position.set(b.lamp[0] - d[0] * BEAM_NEAR, b.lamp[1] - d[1] * BEAM_NEAR, b.lamp[2] - d[2] * BEAM_NEAR); b.light.target.position.set(b.lamp[0] + d[0] * 60, b.lamp[1] + d[1] * 60, b.lamp[2] + d[2] * 60);
        b.light.updateMatrixWorld(); b.light.target.updateMatrixWorld(); _d.set(d[0], d[1], d[2]); b.housing.position.set(b.lamp[0] - d[0] * 0.5, b.lamp[1] - d[1] * 0.5, b.lamp[2] - d[2] * 0.5); b.housing.quaternion.setFromUnitVectors(_up, _d);
        b.lens.position.set(b.lamp[0], b.lamp[1], b.lamp[2]); b.lens.quaternion.setFromUnitVectors(_z, _d); b.proxy.position.set(b.lamp[0], b.lamp[1], b.lamp[2]); b.proxy.quaternion.copy(b.housing.quaternion); });
      // v11 r2 oner: the parapet's floods are taken down as the lens comes up the face (close to, their warm light on the ribs and under the sill read as timber)
      { const k = 1 - 0.82 * smooth((tl - 6.4) / 2.2); for (const l of lights.floods) l.intensity = K.flood * k; }
      // lightning
      const fl = flashSpec ? lightningLevel(tl, flashSpec) * K.flash : 0;
      lights.flash.intensity = 3.0 * fl; sky.material.uniforms.uFlash.value.set(0.55, 0.68, 1.0).multiplyScalar(0.9 * fl); fog.params.flash.level = 3.2 * fl; hemi.intensity = K.hemi * (1 + 0.6 * fl);
      // the eye
      if (eye) { const cw = _P.copy(engine.camera.position), found = eye.lookAt([cw.x, cw.y, cw.z], 0.42);      // it scans the yard; at 4.9 s it finds the lens and holds it
        const g = saccade(tl, [{ t: -9, x: 0.42, y: -0.18 }, { t: 1.5, x: -0.12, y: -0.5 }, { t: 3.3, x: 0.2, y: -0.62 }, { t: 4.9, x: found[0], y: found[1] }]); eye.setGaze(g[0], g[1]);
        const bx = tl - 6.9, blink = bx > 0 && bx < 0.62 ? (bx < 0.16 ? smooth(bx / 0.16) : bx < 0.24 ? 1 : 1 - smooth((bx - 0.24) / 0.38)) : 0;
        // (the board's clock and slogan follow ctx.t: the shot's own clock, wherever the film places the shot)
        eye.setState({ brightness: K.eyeGain, autoBlink: false, blink }); eyeCtx = ctx ? Object.assign(Object.create(ctx), { t: ctx.t - api.start }) : null; eye.update(tl, eyeCtx);
        // what the picture emits now (the telescreen measures it once per frame, at sub-frame 0): its light on the bay and in the air dims when it blinks.
        // This statement once stood behind a remark at the end of the line above and never ran: keep remarks on their own lines here.
        const a = eye.average; levelLum = 0.2126 * a.r + 0.7152 * a.g + 0.0722 * a.b;
        if (lights.eyeFill) lights.eyeFill.intensity = K.eyeFill * levelLum / 0.3; if (eyeGlow) { eyeGlow.intensity = 4200 * K.eyeGlow * levelLum / 0.3; eyeGlow.updateMatrixWorld(); eyeGlow.target.updateMatrixWorld(); } }
      if (rain) { rainKey.target.position.copy(engine.camera.position); rainKey.updateMatrixWorld(); rainKey.target.updateMatrixWorld(); for (const r of streaks) r.update(tl); for (const r of splashes) r.update(tl, ctx); }
      fog.update(tl); if (floor) floor.update(tl, ctx); engine.ao.radius = 2.2; },
  };
  log('built');
  return api;
}
/** A wall slab between z0 (back) and z1 (front) with openings [{ x, w, h }] cut from its foot. */
function skin(list, x0, x1, y0, y1, z0, z1, openings) {
  let x = x0; for (const op of openings.slice().sort((a, b) => a.x - b.x)) { const xl = op.x - op.w / 2, xr = op.x + op.w / 2; if (xl > x) list.push([x, xl, y0, y1, z0, z1]); list.push([xl, xr, y0 + op.h, y1, z0, z1]); x = xr; }
  if (x < x1) list.push([x, x1, y0, y1, z0, z1]);
}
