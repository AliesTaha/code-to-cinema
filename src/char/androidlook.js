// androidlook.js: the look of the Halden android (the Mixamo "X Bot", assets/characters/Xbot.glb): a satin off-white enamel shell that
//   has been in service for years, ribbed graphite rubber boots with a fine weave on the joints, stencilled ownership marks, a brushed
//   steel collar ring with an amber status light, and a helmet with a black glass visor and two LED-matrix eyes behind it.
//   All detail is procedural and keyed to the BIND-POSE position (the `position` attribute before skinning), so it sticks to the body
//   in any pose and on any instance. Lighting stays three.js's own (MeshPhysicalMaterial patched in onBeforeCompile).
//
// Hero (the real skinned character, one per android that the camera gets close to):
//   import { applyAndroidLook } from '/src/char/androidlook.js';
//   const look = applyAndroidLook(gltf.scene, { identity: '#3aa0ff', serial: 'RC-1122-B' });      // once, after loading (the first call bakes for about 1 s)
//   look.setScreen(crtTexture, centre, halfRight, halfUp, 6, { tint: '#ffb060' });                // the terminal it faces (world space, metres)
//   engine.onSubframe = (ts, ctx) => { ...pose...; look.set({ eyeOpen: look.blink(ts, 7) }); look.update(ts, ctx); };
//
//   applyAndroidLook(root, opts)   root = the gltf scene or a SkeletonUtils.clone of it (clones share the bake). opts:
//       identity  eye colour, default '#3aa0ff'         serial  up to 9 stencil glyphs (0-9 A-Z - . / :), default 'RC-1122-B'
//       unit      4 digits for the back and the upper arm, default the first 4-digit group of the serial
//       seed      any number: each seed wears differently     wear  [yellowing, grime, scratches and scuffs, chips], each 0 (new) .. 1 (default)
//       collar    false to leave the collar ring out          screen  'world' (default) or false to compile without the terminal code
//       smooth    levels of refinement of the coarse mesh for clean outlines near the lens: 0 none, 1 (default) 4x the triangles, 2 16x
//   look.uniforms   each entry is a { value } shared by the android's materials:
//       eyeOpen     0 closed (a faint line) .. 1 normal .. 1.4 widened in shock        squint      0 .. 1 lids narrow, inner corners drop
//       eyeLook     Vector2, -1..1: x towards the android's left, y up                 roundness   1 round dot .. 0 flat line (default 0.82)
//       brightness  1 = normal (peak radiance about 3, HDR)                            flicker     0 .. 1 amount of dropout and row tearing
//       eyeLid      Vector2 (extra): x = a level upper lid coming down 0..1 (sleepy, sad), y = tilt -1..1 (outer corners down / up)
//       also identity, wear, shellColor, jointColor, grimeColor, paintColor, eyeGeometry (half spacing, height, radius, depth behind the glass; bind metres),
//       visor (brow y, chin y, rim width, pane flatten 0..1), status (collar light: phase, gain), time
//   look.set({ eyeOpen: 1.3, squint: 0, eyeLook: [0.4, 0], ... })      several at once
//   look.setIdentity(color)             eye colour (THREE.Color, hex or css string);  look.setSerial(serial, unit)
//   look.setScreen(texture, centre, halfRight, halfUp, intensity, { tint, diffuse })
//       a rectangle that is mirrored in the visor and the clearcoat and lights the shell: centre and the two half-edge vectors are world-space
//       metres (halfRight = towards the viewer's right when reading the screen, halfUp = up), intensity = radiance of texture value 1.
//       tint multiplies the texture (use the phosphor colour for a white-on-black signal texture); diffuse scales the light it throws on
//       the body (0 if the scene already has a light for the screen). The texture should have mipmaps: they give the blur and the average colour.
//       texture = null gives a plain rectangle of the tint colour; mirror (default 1, or 0.3 without a texture) scales the mirror image alone.
//   look.blink(t, seed)                 natural blinking as a pure function of time: returns the eye opening, 1 open .. 0 closed
//   look.update(t, ctx)                 once per sub-frame: time for the flicker and the status light; ctx.rand(16), ctx.rand(17) spread the glossy
//                                       reflection of the terminal over the sub-frames (without it the reflection is a plain mirror, blurred by mips)
//   look.materials { shell, joint, collar }, look.collar (Mesh riding the neck bone), look.dispose()
//
// v10 (all of it is the hero's; every value below is 0 / off by default, and a unit with all of it at rest is drawn by the old program, bit for bit: see look.sync):
//   EXPRESSION CHANNELS of the two LED eyes, for look.set (plain numbers, every one continuous; src/char/expressions.js has presets and blends):
//       eyeSmile     0..1   the lower lid rises in an arc: the eye becomes a dome with its corners down (pleased, sly, happy). It also takes 60 % out of eyeLid's tilt
//       eyeSmirk    -1..1   scales eyeSmile up on its left eye and down on its right (+), or the other way (-): a smile on one side
//       eyePuzzle   -1..1   the two eyes differ: + its left eye narrows under a lowered, tilted lid and sits 1 mm lower, its right opens rounder and sits higher; - mirrored
//       eyeShock     0..1   the lit field falls to 30 % and pales, a thin rim keeps the outline, a small white-hot core burns in the middle and leads the gaze like a pupil
//       eyeDistress  0..1   the eyes tremble (a pure function of time: 10 to 19 Hz, 0.4 mm) and light wells and runs along the lower rim
//       eyeTear      0..1   one drop of light leaves its left eye and runs down a column of emitters, every 3.4 s (off in every preset: see the README)
//       eyeResolve   0..1   level lids above and below, squarer ends: a steady band
// v11 r3 fight:
//       eyeBrim      0..1   the light of the eye sinks: its upper part goes dim, the lower stands full to a trembling level with a bright line where it stands (tears, before one falls)
//       eyeTearPh    -1 | 0..1   one drop of light leaves its left eye when the scene says, and runs down a column of emitters: how far it has run (-1 = none)
//       look.setExpression({ eyeSmile: 0.8 })   sets the seven at once, the ones not named back to 0 (use it from a director: nothing is left over from the frame before)
//   THE BAR EYE:  eyeMode 0 two eyes | 1 one bar of emitters across the visor (the overseer). The bar lies on a flat strip inside the helmet (eyeBarZ, bind z), so it is a
//       straight line from any side. It reads the same uniforms: eyeOpen thickness, squint thinner towards its middle, eyeLid.x a level lid from above, roundness its
//       ends (0 square), eyeLook.x where its hot segment is, brightness, flicker (columns drop out). eyeBar = Vector4(half length, half thickness, height above the eye line (m), level away from the hot segment)
//   WORDS IN THE VISOR:  look.setVisorText(texture, opts) once (a texture from src/screen/visortext.js), then look.set({ visorText: 0..1 strength, visorScroll: lines,
//       visorPhrase: 0..1 the emphasised phrase, visorMirror: 0 readable | 1 a true mirror image, visorGlints: 0..1 how far the terminal's own mirror image is dimmed under the words })
//       look.update(t, ctx) must be called after the camera has been placed for the sub-frame (it is in film.js): it tells the shader where the middle of the lens is.
//   THE SHELL:  finish (Vector3: added to roughness, times clearcoat, added to the coat's roughness; FINISH.gloss / satin / matte), trimColor, statusColor (collar light)
//   applyAndroidLook opts:  marks: 'overseer' (its own chest block and label, OVERSEER across its back), backWord, finish: 'gloss' | ..., eyeMode: 'bar'
//       back: 'unit' (default: four digits) | 'name' (the unit's name in the stencil glyphs, as on its tag) | 'none' | 'word' (backWord);  arm: 'unit' (default) | 'none'
//       screenGlints: 0..1 (also look.set): the spray of amber dots that the terminal's glow lamp leaves in the pane, one per sub-frame: 1 = as ever (default), 0 = none
//           (the terminal's true mirror image, the desk lamp's highlight and every other lamp's stay). Any value but 1 keeps the unit on the v10 program.
//       coatGlints: 0..1 (also look.set): the same lamp's dots in the polished parts of the enamel's clearcoat (a brow, a shoulder): 1 = as ever (default), 0 = none;
//           its broad soft sheen on duller enamel stays
//   look.setMarks(marks, { backWord, back, arm, backSize, backWidth }), look.sync()
//   OVERSEER_LOOK, applyOverseerLook(root, o), upgradeOverseerLook(look, o): the overseer in one call
//
// Crowd (instanced background androids; cheaper and dimmer: MeshStandardMaterial, no clearcoat, no relief, no per-pixel noise, eyes as a standby glow):
//   import { androidCrowdLook } from '/src/char/androidlook.js';
//   const cl = androidCrowdLook({ screen: { centre: [0, 1.05, 0.78], halfRight: [-0.17, 0, 0], halfUp: [0, 0.13, 0], intensity: 3, tint: '#ffb060' } }).prepare(gltf.scene);
//   createCrowd({ source: gltf.scene, lods, material: cl.material, materialPatch: cl.patch, ... });   cl.update(t) per sub-frame
//   prepare() bakes the source: call it BEFORE makeLOD / createCrowd so that every level shares the baked attribute. The screen is given in the
//   instance's own space (each android in front of its own terminal). Per-unit randoms (tone, age, eye colour from a palette of four, number on
//   its back) come from the varying vec4 vSeed that crowd.js declares; without it the patch declares attribute vec4 aSeed itself.
//
// Any other material:  material.onBeforeCompile = shader => patchAndroidMaterial(material, shader, 'shell' | 'joint', { crowd, uniforms, screen });
//   give such a material its own customProgramCacheKey (androidProgramKey(kind, opts)), because three.js caches programs by that key.
//
// Geometry contract: patched meshes need `position` / `normal` in the bind pose and the vec4 attribute `aBake` written by bakeAndroidGeometry:
//   x occlusion (0 open .. 1 buried), y curvature (1 = a 1 cm radius; on the helmet instead the signed distance into its round side plates),
//   z a random id per plate, w the signed distance from the helmet's creases (they bound the visor). Without aBake the shell renders
//   unoccluded and without a visor.
import * as THREE from 'three';
// v11 r2 tags: the name band (a unit that is given a name wears it large on its chest, its back and the sides of its helmet: src/char/namemark.js)
import { NAME_PARS, NAME_SURFACE, nameMarkUniforms, attachNameMark } from './namemark.js';
// v10 (film integration): the name plate is half as large again (14.1 x 2.9 cm; it was 9.4 x 2.0): at the old size the name could be read in the portraits only.
const TAG_SCALE = 1.5;
const CROWD_NO = 1.7;      /* v11 crowd5: how much larger the crowd wears its number on its back (the four wear theirs as it was) */

// ------------------------------------------------------------------------------------------------------------------------------
// The X Bot in its bind pose (metres, +X its left, +Y up, +Z the way it faces). Measured on the mesh.
// ------------------------------------------------------------------------------------------------------------------------------
const XB = {
  headMinY: 1.535,                         // every shell vertex above this belongs to the head
  face: [0, 1.665, 0.128],                 // a point in the middle of the face (seed of the visor region)
  neck: [0, 1.5414, -0.0136, 0.0513],      // the neck ball: centre and radius
  earCup: [0.0865, 1.686, -0.009],         // centre of the round side plate of the helmet
};
const LENS_RGH = globalThis.__lensRgh ?? 0.30;      // roughness of the sensor window in the forehead (as a mirror, 0.04, it picked up single lamp points along its rim, which twinkled from frame to frame; at 0.15 they still did)
const CREASE_RANGE = 0.04;                 // the baked crease distance saturates at this many metres

// ------------------------------------------------------------------------------------------------------------------------------
// CPU bake, once per geometry: ambient occlusion by ray casting against the whole bind-pose body, curvature, a random id per plate
// and the signed distance from the helmet's own creases (which bound the visor). Stored as the vec4 attribute aBake.
// ------------------------------------------------------------------------------------------------------------------------------
function buildBVH(tri) {                   // tri: Float32Array, 9 numbers per triangle
  const n = tri.length / 9, cen = new Float32Array(n * 3), idx = new Uint32Array(n);
  for (let i = 0; i < n; i++) { idx[i] = i; for (let k = 0; k < 3; k++) cen[i * 3 + k] = (tri[i * 9 + k] + tri[i * 9 + 3 + k] + tri[i * 9 + 6 + k]) / 3; }
  const box = new Float32Array(n * 12), link = new Int32Array(n * 4); let nodes = 1; const stack = [0, n, 0];
  while (stack.length) {
    const id = stack.pop(), e = stack.pop(), s = stack.pop(), o = id * 6;
    for (let k = 0; k < 3; k++) { box[o + k] = Infinity; box[o + 3 + k] = -Infinity; }
    const cmin = [Infinity, Infinity, Infinity], cmax = [-Infinity, -Infinity, -Infinity];
    for (let j = s; j < e; j++) { const t = idx[j] * 9;
      for (let v = 0; v < 9; v++) { const k = v % 3, x = tri[t + v]; if (x < box[o + k]) box[o + k] = x; if (x > box[o + 3 + k]) box[o + 3 + k] = x; }
      for (let k = 0; k < 3; k++) { const c = cen[idx[j] * 3 + k]; if (c < cmin[k]) cmin[k] = c; if (c > cmax[k]) cmax[k] = c; } }
    if (e - s <= 4) { link[id * 2] = s; link[id * 2 + 1] = e - s; continue; }
    let ax = 0; if (cmax[1] - cmin[1] > cmax[ax] - cmin[ax]) ax = 1; if (cmax[2] - cmin[2] > cmax[ax] - cmin[ax]) ax = 2;
    idx.set(Array.from(idx.subarray(s, e)).sort((a, b) => cen[a * 3 + ax] - cen[b * 3 + ax]), s);
    const m = (s + e) >> 1, l = nodes; nodes += 2; link[id * 2] = l; link[id * 2 + 1] = 0; stack.push(s, m, l, m, e, l + 1);
  }
  return { tri, idx, box, link, stack: new Int32Array(96), t: 0 };
}
/** Index of the nearest triangle hit within tmax (or of any hit when `any`), -1 for none; the distance is left in bvh.t. */
function castRay(b, ox, oy, oz, dx, dy, dz, tmax, any) {
  const { tri, idx, box, link, stack } = b; let sp = 0, best = tmax, hit = -1; stack[sp++] = 0;
  const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
  while (sp) {
    const id = stack[--sp], o = id * 6; let a, c, t0 = 0, t1 = best;
    a = (box[o] - ox) * ix; c = (box[o + 3] - ox) * ix; if (a > c) { const w = a; a = c; c = w; } if (a > t0) t0 = a; if (c < t1) t1 = c;
    a = (box[o + 1] - oy) * iy; c = (box[o + 4] - oy) * iy; if (a > c) { const w = a; a = c; c = w; } if (a > t0) t0 = a; if (c < t1) t1 = c;
    a = (box[o + 2] - oz) * iz; c = (box[o + 5] - oz) * iz; if (a > c) { const w = a; a = c; c = w; } if (a > t0) t0 = a; if (c < t1) t1 = c;
    if (t0 > t1) continue;
    const cnt = link[id * 2 + 1];
    if (cnt === 0) { stack[sp++] = link[id * 2]; stack[sp++] = link[id * 2] + 1; continue; }
    for (let j = link[id * 2], e = j + cnt; j < e; j++) {
      const t = idx[j] * 9, e1x = tri[t + 3] - tri[t], e1y = tri[t + 4] - tri[t + 1], e1z = tri[t + 5] - tri[t + 2], e2x = tri[t + 6] - tri[t], e2y = tri[t + 7] - tri[t + 1], e2z = tri[t + 8] - tri[t + 2];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-14 && det < 1e-14) continue;
      const inv = 1 / det, sx = ox - tri[t], sy = oy - tri[t + 1], sz = oz - tri[t + 2], u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
      const tt = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (tt > 1e-5 && tt < best) { best = tt; hit = idx[j]; if (any) { b.t = best; return hit; } }
    }
  }
  b.t = best; return hit;
}
const AO_RAYS = 44, AO_RANGE = 0.13;
const HEMI = (() => { const a = []; for (let i = 0; i < AO_RAYS; i++) { const u = (i + 0.5) / AO_RAYS, r = Math.sqrt(u), ph = i * 2.399963; a.push(r * Math.cos(ph), r * Math.sin(ph), Math.sqrt(1 - u), AO_RANGE * (0.25 + 0.75 * ((i * 0.618034) % 1))); } return a; })();
const hashI = i => { let h = Math.imul(i + 1 | 0, 0x9E3779B1) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; };

let BODY = null;                           // the last baked body: { bvh, creases } (kept to seat decals and screws on the surface)
let VISOR_FIT = null;                      // the ellipsoid fitted to the visor's pane: { cy, cz, q: [A, B, C] } with A x^2 + B (y - cy)^2 + C (z - cz)^2 = const
/** Distance from a point to the nearest of the segments S (6 numbers each), at most `far`. */
function segDist(x, y, z, S, far) { let d2 = far * far;
  for (let s = 0; s < S.length; s += 6) { const ax = S[s], ay = S[s + 1], az = S[s + 2], ex = S[s + 3] - ax, ey = S[s + 4] - ay, ez = S[s + 5] - az;
    const u = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / (ex * ex + ey * ey + ez * ez))), qx = ax + ex * u - x, qy = ay + ey * u - y, qz = az + ez * u - z, dd = qx * qx + qy * qy + qz * qz; if (dd < d2) d2 = dd; }
  return Math.sqrt(d2); }

/** Bake aBake on the geometry of every mesh under root (or on an array of the geometries of one body). Baked geometry is skipped, so calling it again is free. */
export function bakeAndroidGeometry(root) {
  const geos = [];
  if (Array.isArray(root)) root.forEach(g => geos.push(g)); else root.traverse(o => { if (o.isMesh && o.geometry && !geos.includes(o.geometry)) geos.push(o.geometry); });
  const todo = geos.filter(g => g.attributes.position && g.index && !g.attributes.aBake);
  if (!todo.length) return BODY;
  const t0 = performance.now();
  // one soup of all triangles of the body: everything occludes everything
  let nt = 0; for (const g of geos) nt += g.index.count / 3;
  const tri = new Float32Array(nt * 9); let w = 0;
  for (const g of geos) { const P = g.attributes.position, I = g.index; for (let i = 0; i < I.count; i++) { const v = I.getX(i); tri[w++] = P.getX(v); tri[w++] = P.getY(v); tri[w++] = P.getZ(v); } }
  const bvh = buildBVH(tri); let creases = [];
  for (const g of todo) {
    const P = g.attributes.position, N = g.attributes.normal, I = g.index, n = P.count, keys = new Map(), weld = new Uint32Array(n), wp = [];
    for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = Math.round(x * 5e4) + ',' + Math.round(y * 5e4) + ',' + Math.round(z * 5e4);
      let j = keys.get(k); if (j === undefined) { j = wp.length / 3; keys.set(k, j); wp.push(x, y, z); } weld[i] = j; }
    const nw = wp.length / 3, wn = new Float32Array(nw * 3), nbr = Array.from({ length: nw }, () => []), parent = new Int32Array(nw).map((_, i) => i);
    const find = a => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
    const link = (a, b) => { if (!nbr[a].includes(b)) { nbr[a].push(b); nbr[b].push(a); } };
    for (let t = 0; t < I.count; t += 3) {
      const a = weld[I.getX(t)], b = weld[I.getX(t + 1)], c = weld[I.getX(t + 2)]; if (a === b || b === c || a === c) continue;
      const ux = wp[b * 3] - wp[a * 3], uy = wp[b * 3 + 1] - wp[a * 3 + 1], uz = wp[b * 3 + 2] - wp[a * 3 + 2], vx = wp[c * 3] - wp[a * 3], vy = wp[c * 3 + 1] - wp[a * 3 + 1], vz = wp[c * 3 + 2] - wp[a * 3 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { wn[k * 3] += nx; wn[k * 3 + 1] += ny; wn[k * 3 + 2] += nz; }
      link(a, b); link(b, c); link(a, c); parent[find(b)] = find(a); parent[find(c)] = find(a);
    }
    const occ = new Float32Array(nw), curv = new Float32Array(nw), pid = new Float32Array(nw);
    for (let v = 0; v < nw; v++) {
      let nx = wn[v * 3], ny = wn[v * 3 + 1], nz = wn[v * 3 + 2]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; wn[v * 3] = nx; wn[v * 3 + 1] = ny; wn[v * 3 + 2] = nz;
      const px = wp[v * 3], py = wp[v * 3 + 1], pz = wp[v * 3 + 2];
      // mean curvature from how far the neighbours sit below the tangent plane (convex > 0, crease < 0)
      let mx = 0, my = 0, mz = 0, ml = 0; for (const j of nbr[v]) { const ex = wp[j * 3] - px, ey = wp[j * 3 + 1] - py, ez = wp[j * 3 + 2] - pz; mx += ex; my += ey; mz += ez; ml += ex * ex + ey * ey + ez * ez; }
      curv[v] = ml > 0 ? -2 * (mx * nx + my * ny + mz * nz) / ml : 0;                 // 1 / radius of curvature, per metre
      // occlusion: cosine-weighted rays of mixed length, turned by a per-vertex angle
      let tx = ny, ty = -nx, tz = 0; if (Math.abs(nz) > 0.9) { tx = 0; ty = nz; tz = -ny; } const tl = Math.hypot(tx, ty, tz); tx /= tl; ty /= tl; tz /= tl;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, ang = hashI(v) * 6.2831853, ca = Math.cos(ang), sa = Math.sin(ang);
      const ox = px + nx * 0.0012, oy = py + ny * 0.0012, oz = pz + nz * 0.0012; let hits = 0;
      for (let r = 0; r < AO_RAYS; r++) { const hx = HEMI[r * 4] * ca - HEMI[r * 4 + 1] * sa, hy = HEMI[r * 4] * sa + HEMI[r * 4 + 1] * ca, hz = HEMI[r * 4 + 2];
        if (castRay(bvh, ox, oy, oz, tx * hx + bx * hy + nx * hz, ty * hx + by * hy + ny * hz, tz * hx + bz * hy + nz * hz, HEMI[r * 4 + 3], true) >= 0) hits++; }
      occ[v] = hits / AO_RAYS; pid[v] = hashI(find(v) * 7 + 3);
    }
    const smooth = (a, k) => { const o = new Float32Array(nw); for (let v = 0; v < nw; v++) { let s = 0; for (const j of nbr[v]) s += a[j]; o[v] = nbr[v].length ? a[v] * (1 - k) + (s / nbr[v].length) * k : a[v]; } return o; };
    const occS = smooth(smooth(occ, 0.6), 0.6), curvS = smooth(curv, 0.35);      // two passes take the sampling noise and the facets out of the occlusion
    // the helmet: creases are the edges where the mesh splits its normals; the face is the region in front of them
    const vis = new Float32Array(n).fill(1), ear = new Float32Array(n), hasEar = new Uint8Array(n), head = []; for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); if (P.getY(a) > XB.headMinY && P.getY(b) > XB.headMinY && P.getY(c) > XB.headMinY) head.push(a, b, c); }
    const isShellHead = head.length > 300 && N && [...Array(n).keys()].some(i => P.getY(i) > 1.75);
    if (isShellHead) {
      const edges = new Map(), nh = head.length / 3, cz = new Float32Array(nh), cy = new Float32Array(nh);
      for (let f = 0; f < nh; f++) { cz[f] = (P.getZ(head[f * 3]) + P.getZ(head[f * 3 + 1]) + P.getZ(head[f * 3 + 2])) / 3; cy[f] = (P.getY(head[f * 3]) + P.getY(head[f * 3 + 1]) + P.getY(head[f * 3 + 2])) / 3;
        for (let k = 0; k < 3; k++) { const a = head[f * 3 + k], b = head[f * 3 + (k + 1) % 3], wa = weld[a], wb = weld[b], key = wa < wb ? wa * 65536 + wb : wb * 65536 + wa; let e = edges.get(key); if (!e) edges.set(key, e = []); e.push(f, wa < wb ? a : b, wa < wb ? b : a); } }
      const split = (a, b) => N.getX(a) * N.getX(b) + N.getY(a) * N.getY(b) + N.getZ(a) * N.getZ(b) < 0.99;      // more than 8 degrees apart
      const adj = Array.from({ length: nh }, () => []), segs = [];
      for (const e of edges.values()) { if (e.length !== 6) continue;
        if (split(e[1], e[4]) || split(e[2], e[5])) segs.push(P.getX(e[1]), P.getY(e[1]), P.getZ(e[1]), P.getX(e[2]), P.getY(e[2]), P.getZ(e[2])); else { adj[e[0]].push(e[3]); adj[e[3]].push(e[0]); } }
      let seed = 0, bd = Infinity; for (let f = 0; f < nh; f++) { const a = head[f * 3], d = Math.hypot(P.getX(a) - XB.face[0], P.getY(a) - XB.face[1], P.getZ(a) - XB.face[2]); if (d < bd) { bd = d; seed = f; } }
      const inFace = new Uint8Array(nh), q = [seed]; inFace[seed] = 1;
      while (q.length) { const f = q.pop(); for (const g2 of adj[f]) if (!inFace[g2] && cz[g2] > 0.0 && cy[g2] > 1.56) { inFace[g2] = 1; q.push(g2); } }
      const sign = new Int8Array(n).fill(-1); for (let f = 0; f < nh; f++) if (inFace[f]) for (let k = 0; k < 3; k++) sign[head[f * 3 + k]] = 1;
      for (const i of new Set(head)) vis[i] = 0.5 - sign[i] * segDist(P.getX(i), P.getY(i), P.getZ(i), segs, CREASE_RANGE) / (2 * CREASE_RANGE);
      // the round side plates: the regions the crease loops enclose on either side. Their signed distance from the loop replaces the curvature on the helmet.
      const earSeg = [], inEar = new Uint8Array(nh);
      for (const sx of [1, -1]) { let s0 = 0, b0 = Infinity; for (let f = 0; f < nh; f++) { const a = head[f * 3], d = Math.hypot(P.getX(a) - sx * XB.earCup[0], P.getY(a) - XB.earCup[1], P.getZ(a) - XB.earCup[2]); if (d < b0) { b0 = d; s0 = f; } }
        const fill = new Uint8Array(nh), qe = [s0]; fill[s0] = 1; let cnt = 1; while (qe.length) { const f = qe.pop(); for (const g2 of adj[f]) if (!fill[g2]) { fill[g2] = 1; cnt++; qe.push(g2); } }
        if (cnt < nh * 0.3) for (let f = 0; f < nh; f++) if (fill[f]) inEar[f] = 1; }
      for (const e of edges.values()) if (e.length === 6 && inEar[e[0]] !== inEar[e[3]]) earSeg.push(P.getX(e[1]), P.getY(e[1]), P.getZ(e[1]), P.getX(e[2]), P.getY(e[2]), P.getZ(e[2]));
      const earSign = new Int8Array(n).fill(-1); for (let f = 0; f < nh; f++) if (inEar[f]) for (let k = 0; k < 3; k++) earSign[head[f * 3 + k]] = 1;
      for (const i of new Set(head)) { ear[i] = earSign[i] * segDist(P.getX(i), P.getY(i), P.getZ(i), earSeg, CREASE_RANGE) / CREASE_RANGE; hasEar[i] = 1; }
      creases = segs;
      // v10, for the words in the visor: an axis-aligned ellipsoid fitted to the pane (least squares on A x^2 + B y^2 + C z^2 + E y + F z = 1), a smooth stand-in
      // for the faceted glass: its normals bend the reflected text without a kink at any polygon edge
      { const M = Array.from({ length: 5 }, () => new Float64Array(6)); let cnt = 0;
        for (const i of new Set(head)) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (!(vis[i] < 0.46) || y < 1.618 || y > 1.724 - 0.9 * x * x || z < 0.02) continue;
          const r = [x * x, y * y, z * z, y, z, 1]; for (let a = 0; a < 5; a++) for (let b = 0; b < 6; b++) M[a][b] += r[a] * r[b]; cnt++; }
        let ok = cnt >= 12;
        for (let a = 0; a < 5 && ok; a++) { let pv = a; for (let b = a + 1; b < 5; b++) if (Math.abs(M[b][a]) > Math.abs(M[pv][a])) pv = b; [M[a], M[pv]] = [M[pv], M[a]]; if (Math.abs(M[a][a]) < 1e-18) { ok = false; break; }
          for (let b = 0; b < 5; b++) if (b !== a) { const f = M[b][a] / M[a][a]; for (let k2 = a; k2 < 6; k2++) M[b][k2] -= f * M[a][k2]; } }
        if (ok) { let [A, B, C, E, F] = M.map((r, a) => r[5] / r[a]); if (A < 0 && B < 0 && C < 0) { A = -A; B = -B; C = -C; E = -E; F = -F; }      // (the three squares share a sign for an ellipsoid; which one depends on where the origin is)
          if (A > 0 && B > 0 && C > 0) VISOR_FIT = { cy: -E / (2 * B), cz: -F / (2 * C), q: [A, B, C], n: cnt }; }
      }
    }
    const bake = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const v = weld[i]; bake[i * 4] = occS[v]; bake[i * 4 + 1] = hasEar[i] ? ear[i] : Math.max(-1, Math.min(1, curvS[v] * 0.01)); bake[i * 4 + 2] = pid[v]; bake[i * 4 + 3] = vis[i]; }
    g.setAttribute('aBake', new THREE.BufferAttribute(bake, 4));
  }
  BODY = { bvh, creases, ms: performance.now() - t0, visor: VISOR_FIT };
  return BODY;
}
// The X Bot's plates are coarse (edges of about 1 cm): close to the lens their outlines show as polygons. For the hero every triangle is
// split in four and the new vertices are pushed out onto the curved surface the vertex normals describe (Phong tessellation, with the
// normals welded so that hard edges do not crack). Skin weights, normals and the bake are carried over; the crowd keeps the original mesh.
const REFINED = new WeakMap(), REFINED_HEAD = new WeakMap();
function refineGeometry(g, headOnly = false) {      // headOnly: split only the helmet's triangles (it is a closed shell of its own: no triangle joins it to the body)
  const CACHE = headOnly ? REFINED_HEAD : REFINED;
  if (CACHE.has(g)) return CACHE.get(g);
  const P = g.attributes.position, I = g.index, n = P.count, keys = new Map(), weld = new Uint32Array(n), wn = [];
  for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 5e4) + ',' + Math.round(P.getY(i) * 5e4) + ',' + Math.round(P.getZ(i) * 5e4); let j = keys.get(k); if (j === undefined) { j = wn.length / 3; keys.set(k, j); wn.push(0, 0, 0); } weld[i] = j; }
  for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2), ux = P.getX(b) - P.getX(a), uy = P.getY(b) - P.getY(a), uz = P.getZ(b) - P.getZ(a), vx = P.getX(c) - P.getX(a), vy = P.getY(c) - P.getY(a), vz = P.getZ(c) - P.getZ(a);
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const v of [a, b, c]) { wn[weld[v] * 3] += nx; wn[weld[v] * 3 + 1] += ny; wn[weld[v] * 3 + 2] += nz; } }
  for (let i = 0; i < wn.length; i += 3) { const l = Math.hypot(wn[i], wn[i + 1], wn[i + 2]) || 1; wn[i] /= l; wn[i + 1] /= l; wn[i + 2] /= l; }
  const names = Object.keys(g.attributes), out = {}; for (const k of names) out[k] = Array.from(g.attributes[k].array);
  const mids = new Map(), sz = k => g.attributes[k].itemSize; let count = n;
  const mid = (a, b) => { const key = a < b ? a * 262144 + b : b * 262144 + a; let m = mids.get(key); if (m !== undefined) return m; m = count++; mids.set(key, m);
    for (const k of names) { const A = out[k], s = sz(k), oa = a * s, ob = b * s;
      if (k === 'position') { const na = weld[a] * 3, nb = weld[b] * 3, mx = (A[oa] + A[ob]) / 2, my = (A[oa + 1] + A[ob + 1]) / 2, mz = (A[oa + 2] + A[ob + 2]) / 2;
        const da = (mx - A[oa]) * wn[na] + (my - A[oa + 1]) * wn[na + 1] + (mz - A[oa + 2]) * wn[na + 2], db = (mx - A[ob]) * wn[nb] + (my - A[ob + 1]) * wn[nb + 1] + (mz - A[ob + 2]) * wn[nb + 2];
        A.push(mx - 0.375 * (da * wn[na] + db * wn[nb]), my - 0.375 * (da * wn[na + 1] + db * wn[nb + 1]), mz - 0.375 * (da * wn[na + 2] + db * wn[nb + 2])); }      // 0.75 of the way to the mean of the two tangent-plane projections
      else if (k === 'normal') { const x = A[oa] + A[ob], y = A[oa + 1] + A[ob + 1], z = A[oa + 2] + A[ob + 2], l = Math.hypot(x, y, z) || 1; A.push(x / l, y / l, z / l); }
      else if (k === 'skinIndex') { const W = out.skinWeight, w = new Map(); for (let j = 0; j < 4; j++) { w.set(A[oa + j], (w.get(A[oa + j]) || 0) + W[a * 4 + j]); w.set(A[ob + j], (w.get(A[ob + j]) || 0) + W[b * 4 + j]); }
        const top = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((t, e) => t + e[1], 0) || 1; while (top.length < 4) top.push([0, 0]); for (const e of top) A.push(e[0]); mid.w = top.map(e => e[1] / sum); }
      else if (k === 'skinWeight') { /* written below, after skinIndex */ }
      else for (let j = 0; j < s; j++) A.push((A[oa + j] + A[ob + j]) / 2); }
    if (out.skinWeight) out.skinWeight.push(...(mid.w || [1, 0, 0, 0]));
    return m; };
  const idx = [];
  for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2);
    if (headOnly && !(P.getY(a) > XB.headMinY && P.getY(b) > XB.headMinY && P.getY(c) > XB.headMinY)) { idx.push(a, b, c); continue; }
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); idx.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
  const r = new THREE.BufferGeometry();
  for (const k of names) { const src = g.attributes[k]; r.setAttribute(k, new THREE.BufferAttribute(new src.array.constructor(out[k]), src.itemSize, src.normalized)); }
  r.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); r.boundingBox = g.boundingBox; r.boundingSphere = g.boundingSphere; r.userData = { ...g.userData, refinedFrom: g };
  CACHE.set(g, r); return r;
}
// The helmet for the close shots. The stock head has about 600 vertices: its faceplate meets the sides of the helmet in razor-sharp edges, and
// below the visor those edges, the keel down the middle of the plate and the outline of the chin all read as polygons when the face fills
// the frame. fineHead() splits the helmet's triangles twice more (edges of about 2.5 mm) and fairs the lower face: every vertex of the
// region moves along its own normal towards the mean of its neighbours, a few times over, which turns each hard edge into a bevel a few
// millimetres wide and leaves flat and gently curved areas where they were (the movement is along the normal only, so nothing slides
// and everything baked or painted on the surface stays in place). The shading normals of the faired region are then taken from the fine
// mesh itself, except on the visor's pane, which keeps the normals it had (so what it reflects does not change). The cheeks and the rest
// of the helmet are not touched.
// o: { levels = 2, fair = 32 passes, lambda = 0.6, yTop / yFade: full effect up to this height, none above yTop + yFade; x0 / x1 and z0 / z1: the same sideways and front to back }
const FINE = new WeakMap();
function fairHead(g, o = {}) {
  const iters = o.fair ?? 32, lam = o.lambda ?? 0.6, chin = o.chin ?? 1.6125, yTop = o.yTop ?? 1.618, yFade = o.yFade ?? 0.02, x0 = o.x0 ?? 0.036, x1 = o.x1 ?? 0.052, z0 = o.z0 ?? 0.035, z1 = o.z1 ?? 0.065;
  const P0 = g.attributes.position, I = g.index, n = P0.count, keys = new Map(), weld = new Uint32Array(n); let nw = 0;
  for (let i = 0; i < n; i++) { const key = Math.round(P0.getX(i) * 5e4) + ',' + Math.round(P0.getY(i) * 5e4) + ',' + Math.round(P0.getZ(i) * 5e4); let j = keys.get(key); if (j === undefined) { j = nw++; keys.set(key, j); } weld[i] = j; }
  const r = g.clone(); r.userData = { ...g.userData, fineHead: true };
  const P = r.attributes.position, N = r.attributes.normal, B = g.attributes.aBake, wp = new Float64Array(nw * 3), has = new Uint8Array(nw), m = new Float32Array(nw), nbr = new Array(nw).fill(null), tris = [];
  for (let i = 0; i < n; i++) { const v = weld[i]; if (!has[v]) { has[v] = 1; wp[v * 3] = P0.getX(i); wp[v * 3 + 1] = P0.getY(i); wp[v * 3 + 2] = P0.getZ(i); } }
  const ss = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  for (let v = 0; v < nw; v++) { const x = Math.abs(wp[v * 3]), y = wp[v * 3 + 1], z = wp[v * 3 + 2]; m[v] = y > XB.headMinY ? ss(z0, z1, z) * (1 - ss(x0, x1, x)) * (1 - ss(yTop, yTop + yFade, y)) : 0; }
  for (let t = 0; t < I.count; t += 3) { const a = weld[I.getX(t)], b = weld[I.getX(t + 1)], c = weld[I.getX(t + 2)]; if (a === b || b === c || a === c) continue;
    if (!(wp[a * 3 + 1] > XB.headMinY && wp[b * 3 + 1] > XB.headMinY && wp[c * 3 + 1] > XB.headMinY)) continue; tris.push(a, b, c);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) { (nbr[p] || (nbr[p] = new Set())).add(q); (nbr[q] || (nbr[q] = new Set())).add(p); } }
  const act = []; for (let v = 0; v < nw; v++) if (m[v] > 0 && nbr[v]) act.push(v);
  const wn = new Float64Array(nw * 3), q = new Float64Array(act.length * 3);
  const normals = () => { wn.fill(0); for (let t = 0; t < tris.length; t += 3) { const a = tris[t] * 3, b = tris[t + 1] * 3, c = tris[t + 2] * 3, ux = wp[b] - wp[a], uy = wp[b + 1] - wp[a + 1], uz = wp[b + 2] - wp[a + 2], vx = wp[c] - wp[a], vy = wp[c + 1] - wp[a + 1], vz = wp[c + 2] - wp[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; wn[a] += nx; wn[a + 1] += ny; wn[a + 2] += nz; wn[b] += nx; wn[b + 1] += ny; wn[b + 2] += nz; wn[c] += nx; wn[c + 1] += ny; wn[c + 2] += nz; } };
  let moved = 0;
  for (let it = 0; it < iters; it++) { normals();
    for (let k = 0; k < act.length; k++) { const v = act[k] * 3; let sx = 0, sy = 0, sz = 0; const S = nbr[act[k]]; for (const j of S) { sx += wp[j * 3]; sy += wp[j * 3 + 1]; sz += wp[j * 3 + 2]; }
      const l = Math.hypot(wn[v], wn[v + 1], wn[v + 2]) || 1, nx = wn[v] / l, ny = wn[v + 1] / l, nz = wn[v + 2] / l, d = ((sx / S.size - wp[v]) * nx + (sy / S.size - wp[v + 1]) * ny + (sz / S.size - wp[v + 2]) * nz) * lam * m[act[k]];
      q[k * 3] = nx * d; q[k * 3 + 1] = ny * d; q[k * 3 + 2] = nz * d; }
    for (let k = 0; k < act.length; k++) { const v = act[k] * 3; wp[v] += q[k * 3]; wp[v + 1] += q[k * 3 + 1]; wp[v + 2] += q[k * 3 + 2]; } }
  normals();
  for (let i = 0; i < n; i++) { const v = weld[i]; if (!(m[v] > 0) || !nbr[v]) continue; const dx = wp[v * 3] - P0.getX(i), dy = wp[v * 3 + 1] - P0.getY(i), dz = wp[v * 3 + 2] - P0.getZ(i); moved = Math.max(moved, Math.hypot(dx, dy, dz));
    P.setXYZ(i, wp[v * 3], wp[v * 3 + 1], wp[v * 3 + 2]);
    const glass = B ? ss(0.001, 0.005, Math.min((0.5 - B.getW(i)) * (2 * CREASE_RANGE), P0.getY(i) - chin)) : 0;      // the pane keeps its own normals: its reflections must not change
    const s = ss(0, 0.6, m[v]) * (1 - glass), l = Math.hypot(wn[v * 3], wn[v * 3 + 1], wn[v * 3 + 2]) || 1, nx = N.getX(i) * (1 - s) + wn[v * 3] / l * s, ny = N.getY(i) * (1 - s) + wn[v * 3 + 1] / l * s, nz = N.getZ(i) * (1 - s) + wn[v * 3 + 2] / l * s, l2 = Math.hypot(nx, ny, nz) || 1;
    N.setXYZ(i, nx / l2, ny / l2, nz / l2); }
  P.needsUpdate = true; N.needsUpdate = true; r.userData.faired = { vertices: act.length, of: nw, passes: iters, movedMax: moved };
  return r;
}
function fineHead(g, o = {}) {
  if (FINE.has(g)) return FINE.get(g);
  const P = g.attributes.position; let top = -Infinity; if (P) for (let i = 0; i < P.count; i++) top = Math.max(top, P.getY(i));
  if (!(top > 1.75) || !g.index || !g.attributes.normal) { FINE.set(g, g); return g; }      // only the shell that carries the helmet
  // v11 uhd: above 1080 the WHOLE shell is split UHD.mesh more times for the close shots, not the helmet alone: a plate's triangles (5 mm) are 100 to 150 pixels
  // across in a 4K close-up of a chest, and the contact shadowing, which reads the depth buffer, showed every one of them under the chin. The helmet then takes
  // that many fewer splits of its own, so the mesh that is faired, and its faired shape, are exactly what they were. (At 1080 UHD.mesh is 0: nothing changes.)
  let r = g; for (let k = 0; k < UHD.mesh; k++) r = refineGeometry(r);
  for (let k = 0; k < Math.max(0, (o.levels ?? 2) - UHD.mesh); k++) r = refineGeometry(r, true);
  r = fairHead(r, o); FINE.set(g, r); return r;
}
/** Nearest surface point of the baked body along a ray: { point, normal } or null. Used to seat decals on the real surface. */
function surfaceAt(body, o, d) {
  const b = body.bvh, f = castRay(b, o[0], o[1], o[2], d[0], d[1], d[2], 10, false); if (f < 0) return null;
  const t = b.tri, k = f * 9, e1 = new THREE.Vector3(t[k + 3] - t[k], t[k + 4] - t[k + 1], t[k + 5] - t[k + 2]), e2 = new THREE.Vector3(t[k + 6] - t[k], t[k + 7] - t[k + 1], t[k + 8] - t[k + 2]);
  const nrm = e1.cross(e2).normalize(), dir = new THREE.Vector3(...d); if (nrm.dot(dir) > 0) nrm.negate();
  return { point: new THREE.Vector3(...o).addScaledVector(dir, b.t), normal: nrm };
}

// ------------------------------------------------------------------------------------------------------------------------------
// Marks: one canvas atlas shared by every android. Red = stencil paint, green = label paper, blue = label ink.
//   chest block (emblem + wordmark), a strip of stencil glyphs the shader composes serial numbers from, an inspection label.
//   A second atlas with the same layout carries the overseer's marks (opts.marks = 'overseer'): its own chest block and label; the candidates' atlas is untouched.
// ------------------------------------------------------------------------------------------------------------------------------
// v11 uhd: the marks' atlas follows the frame (a name mark stands larger in a 4K close-up than its 1024 px atlas holds), and so does the shell of the close shots (fineHead)
// (the import stands here, by its first use, and not with the others at the top: every builder adds its imports there, and two insertions at one place do not merge)
import { UHD } from '../engine/uhd.js';
const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-./: ';
const ATLAS = { size: 1024, block: [0, 0, 640, 256], glyph: [0, 256, 64, 96], label: [0, 560, 448, 224] };
// v11 r3 files3: the stencil on the inside of a unit's left forearm (PROPERTY OF HALDEN / ASSET, and a bar code): its place in the atlas (the strip under the label)
const ASSET_RECT = [0, 790, 1024, 234];
const atlasTextures = {};
function decalAtlas(marks = 'halden') {
  if (atlasTextures[marks]) return atlasTextures[marks];
  let atlasTexture = null; const overseer = marks === 'overseer';
  const S = ATLAS.size, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
  // v11 uhd: the same drawing on a canvas q times finer (every coordinate below stays in the atlas's own 1024 units, and so do the shader's)
  if (UHD.q > 1) { cv.width = cv.height = UHD.px(S, 4096); c.scale(cv.width / S, cv.width / S); }
  c.fillStyle = '#000'; c.fillRect(0, 0, S, S); c.globalCompositeOperation = 'lighter';
  // The film's own face first (assets/fonts/BarlowCondensed-Bold.ttf, loaded by overlay.js loadFonts before any android is built), so that the marks are the same on
  // every machine: "DIN Condensed" exists on macOS only, and a render farm on Linux drew these marks in another face than the Mac did.
  const FONT = '"Barlow Condensed", "DIN Condensed", "DIN Alternate", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  let x;
  if (overseer) {
    // --- chest block of the overseer: a plain pictogram of the unit itself (a visor with one bar: no emblem of any organisation) and the word, stencil-cut
    c.fillStyle = c.strokeStyle = '#f00'; c.save(); c.translate(116, 128);
    c.lineWidth = 16; c.beginPath(); c.roundRect(-92, -64, 184, 128, 26); c.stroke(); c.fillRect(-56, -13, 112, 26);
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
    for (const [bx, by, bw, bh] of [[-5, -76, 10, 24], [-5, 52, 10, 24], [-104, -5, 24, 10], [80, -5, 24, 10], [-4, -15, 8, 30]]) c.fillRect(bx, by, bw, bh);      // stencil bridges
    c.restore(); c.globalCompositeOperation = 'lighter'; c.fillStyle = '#f00'; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    const word = 'OVERSEER', x0 = 236, room = 394; let px = 138, gap = 9, wordW = 1e9;
    while (px > 60) { c.font = `bold ${px}px ${FONT}`; wordW = [...word].reduce((w, ch) => w + c.measureText(ch).width + gap, -gap); if (wordW <= room) break; px -= 2; }
    x = x0; const cuts = []; for (const ch of word) { const w = c.measureText(ch).width; c.fillText(ch, x, 170); if ('OR'.includes(ch)) cuts.push(x + w * (ch === 'O' ? 0.5 : 0.36)); x += w + gap; }
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; for (const cx of cuts) c.fillRect(cx - 2.5, 40, 5, 136); c.globalCompositeOperation = 'lighter'; c.fillStyle = '#f00';
    c.fillRect(x0, 190, wordW, 7);
    c.font = `bold 33px ${FONT}`; x = x0; const sub = 'HALDEN  ·  HALL 04  ·  ORDER'; const subW = c.measureText(sub).width, sp = (wordW - subW) / (sub.length - 1);
    for (const ch of sub) { c.fillText(ch, x, 236); x += c.measureText(ch).width + sp; }
  } else {
  // --- chest block: the Halden mark (a broken ring round a barred H) and the wordmark
  c.fillStyle = c.strokeStyle = '#f00'; c.save(); c.translate(128, 128);
  c.lineWidth = 17; c.beginPath(); c.arc(0, 0, 96, 0, Math.PI * 2); c.stroke();
  c.fillRect(-52, -70, 23, 140); c.fillRect(29, -70, 23, 140); c.fillRect(-52, -11, 104, 22);
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
  for (const a of [0.42, 1.92, 3.56, 5.06]) { c.save(); c.rotate(a); c.fillRect(80, -5, 34, 10); c.restore(); }     // stencil bridges
  c.fillRect(-4, -14, 8, 28); c.restore(); c.globalCompositeOperation = 'lighter'; c.fillStyle = '#f00';
  c.font = `bold 138px ${FONT}`; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  // v11 corridorfix: the wordmark must END INSIDE its block of the atlas (ATLAS.block is 640 px wide; the word starts at 262). In "Barlow Condensed", the face the marks
  // are drawn in on every machine since 29 Nov, HALDEN at 138 px is wider than it was in "DIN Condensed": its N ran off the block and every chest read HALDEI (the
  // watcher of the merged film). The size comes down until the word, with its gaps, fits (the overseer's block does the same); the rule and the small line follow it.
  let hpx = 138; { const fits = () => [...'HALDEN'].reduce((w, ch) => w + c.measureText(ch).width + 9, -9) <= ATLAS.block[2] - 262 - 12; while (hpx > 60 && !fits()) { hpx -= 2; c.font = `bold ${hpx}px ${FONT}`; } }
  x = 262; for (const ch of 'HALDEN') { c.fillText(ch, x, 172); x += c.measureText(ch).width + 9; }
  const wordW = x - 262 - 9;
  c.fillRect(262, 190, wordW, 7);
  // (the director, 29 Nov: the line under HALDEN said ASSIST · RELEASE CANDIDATE. The owner: "'assist stays in service.' Yeah, I don't understand": the word is gone from
  //  everything a viewer reads; the line has the same length, so the mark keeps its shape.)
  // v11 corridorfix: (the small line is set in the word's own proportion, 33 px to the word's 138: at 33 px under a narrower word its letters ran into one another)
  c.font = `bold ${Math.round(33 * hpx / 138)}px ${FONT}`; x = 262; const sub = 'RELEASE  ·  REVIEW  ·  CANDIDATE'; const subW = c.measureText(sub).width, sp = (wordW - subW) / (sub.length - 1);
  for (const ch of sub) { c.fillText(ch, x, 236); x += c.measureText(ch).width + sp; }
  }
  // --- glyph strip, each glyph cut by its stencil bridge
  const [gx, gy, gw, gh] = ATLAS.glyph; c.font = `bold 100px ${FONT}`; c.textAlign = 'center';
  for (let i = 0; i < GLYPHS.length; i++) { const ch = GLYPHS[i], cx = gx + (i % 16) * gw + gw / 2, cy = gy + Math.floor(i / 16) * gh;
    c.fillStyle = '#f00'; c.save(); c.beginPath(); c.rect(cx - gw / 2 + 3, cy + 2, gw - 6, gh - 4); c.clip();
    const m = c.measureText(ch), sx = Math.min(1, (gw - 12) / Math.max(m.width, 1)); c.translate(cx, cy + 84); c.scale(sx, 1); c.fillText(ch, 0, 0); c.restore();
    if ('0468ADOPQ'.includes(ch)) { c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fillRect(cx - 2, cy, 4, gh); c.globalCompositeOperation = 'lighter'; } }
  // --- inspection label: paper in green, print in blue
  const [lx, ly, lw, lh] = ATLAS.label; c.fillStyle = '#0f0'; c.beginPath(); c.roundRect(lx + 6, ly + 6, lw - 12, lh - 12, 14); c.fill();
  c.fillStyle = '#00f'; c.font = `bold 34px ${FONT}`; c.textAlign = 'left'; c.fillText(overseer ? 'HALDEN  HALL SUPERVISION' : 'HALDEN  CAPABILITY REVIEW', lx + 26, ly + 52, lw - 52);
  c.font = `bold 22px ${FONT}`; c.fillText(overseer ? 'hall unit 04  ·  PROPERTY OF HALDEN  ·  DO NOT REMOVE' : 'cr-battery 3.8.2  ·  PROPERTY OF HALDEN  ·  DO NOT REMOVE', lx + 26, ly + 84, lw - 52);
  c.fillRect(lx + 26, ly + 96, lw - 52, 3);
  let bx = lx + 26, k = overseer ? 23 : 7; while (bx < lx + lw - 150) { k = (k * 73 + 41) % 97; const w = 2 + (k % 4) * 2; c.fillRect(bx, ly + 110, w, 68); bx += w + 3 + (k % 3) * 2; }
  c.font = `bold 20px ${FONT}`; c.fillText('INSP 11/84', lx + lw - 136, ly + 134); c.fillText(overseer ? 'LOT 0301' : 'LOT 0822', lx + lw - 136, ly + 160); c.fillText(overseer ? 'HALL 04' : '04 / ARITH', lx + lw - 136, ly + 186);
  c.font = `bold 17px ${FONT}`; c.fillText(overseer ? 'keeps the hall in order while a review is in session' : 'routing is automatic and final when the section closes', lx + 26, ly + 202, lw - 52);
  // v11 r3 files3: the mark of ownership: stencil paint (the atlas's first channel, as the wordmark), two rows: PROPERTY OF HALDEN; ASSET, a gap for the unit's own
  // four figures (the decal `assetNo` sets them from the glyph strip), and a bar code
  { const [ax, ay, aw, ah] = ASSET_RECT; c.fillStyle = '#f00'; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = `bold 128px ${FONT}`; let px = ax + 10; const t1 = 'PROPERTY OF HALDEN', w1 = [...t1].reduce((w, ch) => w + c.measureText(ch).width, 0), sp = (aw - 20 - w1) / (t1.length - 1);
    for (const ch of t1) { const w = c.measureText(ch).width; c.fillText(ch, px, ay + 112); if ('OPRD'.includes(ch)) { c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fillRect(px + w * (ch === 'O' || ch === 'D' ? 0.5 : 0.38) - 2.5, ay + 8, 5, 110); c.globalCompositeOperation = 'lighter'; c.fillStyle = '#f00'; } px += w + sp; }
    c.fillRect(ax + 10, ay + 126, aw - 20, 6); c.font = `bold 88px ${FONT}`; c.fillText('ASSET', ax + 10, ay + 222); let bx = ax + 520, k = overseer ? 29 : 11; while (bx < ax + aw - 16) { k = (k * 73 + 41) % 97; const w = 3 + (k % 4) * 3; c.fillRect(bx, ay + 146, w, 78); bx += w + 4 + (k % 3) * 3; } }
  atlasTexture = new THREE.CanvasTexture(cv); atlasTexture.colorSpace = THREE.NoColorSpace; atlasTexture.flipY = false; atlasTexture.anisotropy = 8;
  atlasTexture.generateMipmaps = true; atlasTexture.minFilter = THREE.LinearMipmapLinearFilter; atlasTexture.magFilter = THREE.LinearFilter; atlasTexture.needsUpdate = true;
  atlasTextures[marks] = atlasTexture; return atlasTexture;
}
// Socket screws: [ray origin, ray direction, radius]. Only the android's left half is listed; the shader mirrors x.
const FASTENERS = [
  [[0.036, 1.352, 1], [0, 0, -1], 0.0026], [[0.036, 1.284, 1], [0, 0, -1], 0.0026],      // sternum hatch corners
  [[0.130, 1.458, 1], [0, 0, -1], 0.0026],                                                  // under the outer end of the collarbone seam
  [[0.016, 1.366, -1], [0, 0, 1], 0.0022], [[0.016, 1.264, -1], [0, 0, 1], 0.0022],        // spine cover
  [[1, 1.686, -0.009], [-1, 0, 0], 0.0052],                                                 // hub of the round side plate of the helmet
];
const glyphIndex = ch => { const i = GLYPHS.indexOf(String(ch).toUpperCase()); return i < 0 ? GLYPHS.length - 1 : i; };

// Where the marks sit: a ray from outside finds the surface, the mark is laid flat on its tangent plane. [origin, direction, half width, half height, kind, glyph count]
const DECALS = [
  { name: 'chest', ray: [[0.082, 1.440, 1], [0, 0, -1]], half: [0.046, 0.0184], kind: 0 },      // emblem + wordmark on its left breast
  { name: 'back', ray: [[0, 1.425, -1], [0, 0, 1]], half: [0.066, 0.0248], kind: 1, glyphs: 4, at: 10 },      // unit number between the shoulder blades
  { name: 'serial', ray: [[0.082, 1.4115, 1], [0, 0, -1]], half: [0.046, 0.0077], kind: 1, glyphs: 9, at: 0 },   // serial under the wordmark
  { name: 'label', ray: [[0, 1.612, -1], [0, 0, 1]], half: [0.030, 0.015], kind: 2 },             // inspection label on the back of the head
  { name: 'arm', ray: [[0.292, 3, -0.055], [0, -1, 0]], right: [0, 0, -1], half: [0.034, 0.0125], kind: 1, glyphs: 4, at: 10 },      // unit number across its left upper arm (reads level when the arm hangs)
  // the name tag (kind 3): a black plate on its right breast, above the service port: the unit number small, the name under it, both left in the shell's colour. Only units that are given a name wear one.
  { name: 'tag', ray: [[-0.070 + (globalThis.__tagDx ?? 0), 1.458 + (globalThis.__tagDy ?? 0), 1], [0, 0, -1]], half: [0.047 * (globalThis.__tagScale ?? TAG_SCALE), 0.0098 * (globalThis.__tagScale ?? TAG_SCALE)], kind: 3, glyphs: 15, at: 16 },
  // v11 r3 files3: the mark of ownership on the inside of its left forearm, between the elbow (x 0.43) and the wrist (x 0.71): found from below (the palm's side in
  // the bind pose), written along the arm so that it reads to the unit itself when it turns the forearm up before its eyes. `asset`: the stencil; `assetNo`: its four figures
  { name: 'asset', ray: [[0.585, -1, -0.0503], [0, 1, 0]], right: [1, 0, 0], half: [0.058, 0.01325], kind: 0, rect: ASSET_RECT },
  { name: 'assetNo', ray: [[0.569, -1, -0.0587], [0, 1, 0]], right: [1, 0, 0], half: [0.0112, 0.0042], kind: 1, glyphs: 4, at: 10 },
];
const ND = DECALS.length;

// ------------------------------------------------------------------------------------------------------------------------------
// GLSL. Everything works in bind space (vAndP, vAndN, metres) except lighting, which stays three.js's own.
// ------------------------------------------------------------------------------------------------------------------------------
const VERT_PARS = /* glsl */`
attribute vec4 aBake;
varying vec3 vAndP; varying vec3 vAndN; varying vec4 vAndB;
#ifdef AND_OWN_SEED
  attribute vec4 aSeed; varying vec4 vAndSeed;
#endif
#ifdef AND_SCREEN
  uniform vec3 uScrC, uScrR, uScrU; flat varying vec3 vScrC; flat varying vec3 vScrR; flat varying vec3 vScrU;
#endif
#ifdef AND_V10
  uniform vec4 uVisCamW; varying vec3 vAndCam; varying vec3 vAndCam0;      // words in the visor, the bar eye: the lens in bind space (see FRAG_PARS)
#endif
`;
const VERT_BEGIN = /* glsl */`
vAndP = position; vAndN = normal; vAndB = aBake;
#if defined(AND_CROWD) || defined(AND_NEAR)
  /* v11 crowd9: THREE BUILDS OF UNIT (crowd8's second build was 3 cm: under two pixels). By its seed, one unit in ten is LONG-NECKED AND NARROW: its head and its
     collar 3.2 cm higher on a stretched neck, its shoulders 2 cm in a side; one in ten is BROAD AND SHORT-NECKED: its shoulders and arms 3.2 cm out a side, its yoke
     1.2 cm higher, its head 1.6 cm down into them; and every unit's neck is its own by up to 1.2 cm. Standing, the long ones are 5 cm over the broad ones; seated the
     hands stay where they were (the long build does not touch the arms; the broad one moves the whole arm out along its own line). Moved in the bind pose, before
     the skin, in the cheap look and the near look alike; the candidates are not touched (they are not of the crowd). */
  #ifndef AND_OWN_SEED
  { float andBs = fract(aSeed.x * 5.37 + aSeed.w * 2.11), andHd = smoothstep(1.500, 1.565, position.y), andAx = abs(position.x), andArm = smoothstep(1.30, 1.36, position.y) * (1.0 - smoothstep(1.50, 1.54, position.y));
    transformed.y += (aSeed.z - 0.5) * 0.024 * andHd;
    if (andBs < 0.1) { transformed.y += 0.032 * andHd /* (0.06 on the bench, lab/v11/fix/crowd9/sheets/bench_head_on_hand.jpg: a neck like a pipe, and the hand that holds the chin 7 cm under it) */; transformed.x -= sign(position.x) * 0.02 * andArm * smoothstep(0.08, 0.15, andAx); }
    else if (andBs < 0.2) { transformed.y += -0.016 * andHd + 0.012 * andArm * smoothstep(0.06, 0.12, andAx) * (1.0 - smoothstep(0.20, 0.26, andAx)); transformed.x += sign(position.x) * 0.032 * andArm * smoothstep(0.08, 0.15, andAx); } }
  #endif
#endif
#ifdef AND_OWN_SEED
  vAndSeed = aSeed;
#endif
`;
const VERT_PROJECT = /* glsl */`
#ifdef AND_SCREEN
  { mat4 andM = viewMatrix;
  #ifdef AND_SCREEN_LOCAL
    andM = andM * modelMatrix;
    #ifdef USE_INSTANCING
      andM = andM * instanceMatrix;
    #endif
  #endif
  vScrC = (andM * vec4(uScrC, 1.0)).xyz; vScrR = mat3(andM) * uScrR; vScrU = mat3(andM) * uScrU; }
#endif
#ifdef AND_V10
  { mat4 andHM = modelViewMatrix;                // bind space -> view space for this vertex (rigid on the helmet, where it is used)
  #ifdef USE_SKINNING
    andHM = andHM * skinMatrix;
  #endif
  mat3 andHR = mat3(andHM); float andHS = dot(andHR[0], andHR[0]);
  vAndCam = -(andHM[3].xyz * andHR) / andHS;      // the lens of this sub-frame (v * M = transpose(M) * v)
  vAndCam0 = uVisCamW.w > 0.5 ? (((viewMatrix * vec4(uVisCamW.xyz, 1.0)).xyz - andHM[3].xyz) * andHR) / andHS : vAndCam; }      // the middle of the aperture, given by look.update
#endif
`;

const FRAG_PARS = /* glsl */`
varying vec3 vAndP; varying vec3 vAndN; varying vec4 vAndB;
#ifdef AND_OWN_SEED
  varying vec4 vAndSeed;
#endif
uniform float uAndTime; uniform vec2 uAndJit; uniform vec4 uAndSeed;
uniform vec3 uAndShell, uAndJoint, uAndGrime, uAndPaint; uniform vec4 uAndWear;      // wear: yellowing, grime, scratches, chips
uniform vec3 uEyeCol; uniform float uEyeOpen, uSquint, uRoundness, uBrightness, uFlicker; uniform vec2 uEyeLook, uEyeLid;      // lid: x upper lid 0..1, y tilt -1..1
#ifdef AND_HERO
  uniform float uEyeSmile, uEyePuzzle, uEyeShock, uEyeDistress, uEyeSmirk, uEyeTear, uEyeResolve, uEyeMode;      // expression channels (v10), all 0 by default: see the LED eyes below
  // v11 block: a gain for each eye (x its left, y its right; 1, 1 = as ever), so that one eye can come on before the other when a unit wakes
  uniform vec2 uEyeGain;
  // v11 r2 easy: a wink (x its left eye, y its right; 0 = open .. 1 = shut into an arc: see andEyeD)
  uniform vec2 uEyeWink;
  // v11 r3 fight: brimming (uEyeBrim 0..1: the light of the eye sinks and stands in its lower part, a line of light where it stands: see andEyeLv), and the one tear
  // a scene lets fall (uEyeTearPh 0..1 = how far the drop has run; below 0 = none: uEyeTear's own drop goes by the clock as before)
  uniform float uEyeBrim, uEyeTearPh;
  // v11 owner10 tear: one tear of lit emitters that runs down the visor glass (x: how far it has run, 0..1, below 0 = none; y: metres it runs; z: which eye, +1 its left, -1 its right; w: level)
  uniform vec4 uEyeTearRun;
  uniform vec4 uEyeBar;      // the bar eye (uEyeMode 1): half length, half thickness (m), height above the eye line (m), level away from its hot segment
  uniform float uEyeBarZ;    // bind z of the flat strip the bar is on (the pane is at about 0.126 on the midline)
  uniform vec3 uAndFin, uAndTrim;      // finish of the shell: added to its roughness, times its clearcoat, added to the coat's roughness; colour of the painted trim
#endif
uniform vec4 uEyeGeo;      // half spacing, height, radius, depth behind the glass (metres, bind space)
uniform vec4 uVisor;       // top edge y, bottom edge y, rim width (m), flatten 0..1
uniform float uSpineGain;      /* v11 crowd6: the spine's status cells (0 = out) */
uniform vec4 uCollar;      // painted collar on the neck ball (crowd): y, half height, status light gain, pulse
uniform sampler2D uAndDecal; uniform vec3 uDcO[${ND}], uDcT[${ND}], uDcB[${ND}], uDcN[${ND}]; uniform vec4 uDcA[${ND}], uDcK[${ND}]; uniform float uGlyph[32];
uniform vec4 uFast[${FASTENERS.length}];      // socket screws: bind position (left half, mirrored in x), radius
#ifdef AND_CROWD
  uniform vec3 uCrowdEye[4];
  uniform vec4 uCrowdBar;      // v11 next hall4r9: a crowd's bar eye: half length, half thickness (m), bind height of the bar, 0 | 1 (1 = the bar in place of the two dots)
#endif
#ifdef AND_SCREEN
  flat varying vec3 vScrC; flat varying vec3 vScrR; flat varying vec3 vScrU;
  uniform sampler2D uScrTex; uniform vec4 uScrP, uScrTint;      // P: radiance of texture value 1, top mip level, texture size (px), gain of the mirror image; Tint: rgb, a = gain of the light it throws
#endif

float andH1(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float andH2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float andN3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(andH1(i), andH1(i + vec3(1, 0, 0)), f.x), mix(andH1(i + vec3(0, 1, 0)), andH1(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(andH1(i + vec3(0, 0, 1)), andH1(i + vec3(1, 0, 1)), f.x), mix(andH1(i + vec3(0, 1, 1)), andH1(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float andN2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(andH2(i), andH2(i + vec2(1, 0)), f.x), mix(andH2(i + vec2(0, 1)), andH2(i + vec2(1, 1)), f.x), f.y); }
float andFbm(vec3 x) { return (0.5 * andN3(x) + 0.25 * andN3(x * 2.03 + 7.1) + 0.125 * andN3(x * 4.01 + 3.7)) / 0.875; }
float andSmin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float andSmax(float a, float b, float k) { return -andSmin(-a, -b, k); }
float andBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
// a line of width w (m) at distance d, widened to the pixel footprint fp and dimmed by the same factor so that thin lines fade instead of aliasing
float andLine(float d, float w, float fp) { float ww = max(w, fp * 1.2); return (1.0 - smoothstep(0.35 * ww, ww, d)) * (w / ww); }
// distance along the surface to the plane dot(p, a) = b
float andCut(vec3 p, vec3 n, vec3 a, float b) { float s = dot(n, a); return abs(dot(p, a) - b) * inversesqrt(max(1.0 - s * s, 0.06)); }

// ---- the visor: bounded by the helmet's own creases (baked distance), a brow line and a chin line
float andVisorD(vec3 p, vec3 n, float w) {      // > 0 inside the opening, metres along the surface
  float dc = (0.5 - w) * ${(2 * CREASE_RANGE).toFixed(3)};
  float dt = (uVisor.x - 0.9 * p.x * p.x - p.y) * inversesqrt(max(1.0 - n.y * n.y, 0.25));
  return andSmin(andSmin(dc, dt, 0.008), p.y - uVisor.y, 0.005);
}
float andVisorH(float d) {                      // the rim in section: a chamfer down into the opening, a gasket bead, the pane
  float fw = uVisor.z;
  return -0.0011 * clamp(d / fw, 0.0, 1.0) + 0.0003 * smoothstep(fw, fw + 0.0004, d) * (1.0 - smoothstep(fw + 0.0007, fw + 0.0011, d));
}

// ---- LED eyes (the hero only: the crowd's standby dots are drawn in FRAG_SURFACE and compile none of this)
#ifdef AND_HERO
// The eyes as they were before v10, word for word. While every v10 parameter is at rest the hero's shell runs a program compiled WITHOUT AND_V10: these two
// functions and nothing else of this section, so the picture is the old one to the last bit (a run-time branch round the new code was not enough: the compiler then
// arranged the old arithmetic differently, and one pixel in two million came out one grey level off). The look switches programs by itself: see look.sync().
float andEyeD0(vec2 e) {                        // e: metres from the eye centre, +x towards the temple
  float R = uEyeGeo.z, wide = max(uEyeOpen - 1.0, 0.0), rd = clamp(uRoundness + 0.6 * wide, 0.0, 1.0);
  float w = mix(1.55 * R, R, rd) * (1.0 + 0.22 * wide), h = max(mix(0.17 * R, R, rd) * min(uEyeOpen, 1.0) * (1.0 + 0.6 * wide), 0.055 * R);
  float ta = 0.4 * uEyeLid.y, tc = cos(ta), ts = sin(ta); e = vec2(tc * e.x + ts * e.y, tc * e.y - ts * e.x);      // tilt: outer corners up (+) or down (-)
  float d = andBox(e, vec2(w, h), min(w, h)), k = 0.14 * R;
  float top = e.y - (h * mix(1.25, -0.2, uSquint) + 0.32 * uSquint * e.x);      // squint: upper lid, lower at the inner corner
  float bot = -(e.y + h * mix(1.25, 0.4, uSquint));                              // squint: lower lid
  float lid = e.y - h * (1.25 - 2.1 * uEyeLid.x);                                // a level upper lid coming down
  return andSmax(d, andSmax(andSmax(top, lid, k), bot, k), k);
}
float andEyes0(vec2 q, float fp, out float glow) {      // q: the point of the LED plane seen through the glass (bind x, y)
  vec2 c = uEyeGeo.xy, lk = uEyeLook * vec2(0.012, 0.009);
  float s = q.x - lk.x < 0.0 ? -1.0 : 1.0;
  vec2 o = lk + vec2(s * c.x, c.y), e = q - o; e.x *= s;
  float d = andEyeD0(e), aa = max(fp, 0.00012), fill = 1.0 - smoothstep(-aa, aa, d);
  const float pitch = 0.00115;                  // the emitters: one soft dot per cell, lit if the shape covers its centre
  vec2 cell = floor(q / pitch), f = fract(q / pitch) - 0.5, ec = (cell + 0.5) * pitch - o; ec.x *= s;
  float on = 1.0 - smoothstep(-0.00025, 0.00025, andEyeD0(ec));
  float matrix = 1.0 - smoothstep(0.28, 0.7, fp / pitch);
  float lit = mix(fill, on * (1.0 - smoothstep(0.28, 0.5, length(f))) * 1.6, matrix);
  lit *= 0.8 + 0.2 * smoothstep(0.0, -0.45 * uEyeGeo.z, d);                       // hotter core
  lit *= 1.0 - 0.85 * step(1.0 - 0.3 * uFlicker, andH2(vec2(cell.y, floor(uAndTime * 24.0))));      // rows drop out when it flickers
  glow = 0.20 * exp(-max(d, 0.0) / 0.0032) + 0.045 * exp(-max(d, 0.0) / 0.013);
  return lit;
}
#ifdef AND_V10
// Expression channels (v10). All are 0 by default; with all of them at 0 these functions draw the same eyes as the two above.
//   uEyeSmile (the lower lid rises in an arc: an upward crescent), uEyePuzzle (-1..1: the two eyes differ), uEyeShock (a hot core in a paler ring),
//   uEyeDistress (a tremble and a wet shimmer along the lower lid), uEyeSmirk (-1..1: one eye smiles more than the other), uEyeTear (0..1),
//   uEyeResolve (level lids, a steady band), uEyeMode (0 two eyes, 1 one bar across the visor)
float andTn(float x, float k) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(andH2(vec2(i, k)), andH2(vec2(i + 1.0, k)), f) * 2.0 - 1.0; }      // smooth noise in time, -1..1
float andEyeD(vec2 e, float s, bool halo, out float dg) {  // e: metres from the eye centre, +x towards the temple; s: +1 its left eye, -1 its right; dg (only if halo): distance for the halo on the glass
  float R = uEyeGeo.z, pz = uEyePuzzle * s, nar = max(pz, 0.0), rai = max(-pz, 0.0), rs = uEyeResolve;      // puzzle: this eye narrows under a lowered brow, or opens under a raised one
  float sm = clamp(uEyeSmile * (1.0 + s * uEyeSmirk), 0.0, 1.0);
  float open = uEyeOpen * (1.0 + 0.17 * rai - 0.10 * nar);
  float wide = max(open - 1.0, 0.0), rd = clamp(uRoundness + 0.6 * wide - 0.35 * rs, 0.0, 1.0);
  float w = mix(1.55 * R, R, rd) * (1.0 + 0.22 * wide), h = max(mix(0.17 * R, R, rd) * min(open, 1.0) * (1.0 + 0.6 * wide), 0.055 * R);
  float ta = 0.4 * (uEyeLid.y * (1.0 - 0.6 * sm) + 0.55 * nar - 0.20 * rai), tc = cos(ta), ts = sin(ta); e = vec2(tc * e.x + ts * e.y, tc * e.y - ts * e.x);      // tilt: outer corners up (+) or down (-)
  float d = andBox(e, vec2(w, h), min(w, h)), k = 0.14 * R;
  float top = e.y - (h * mix(1.25, -0.2, uSquint) + 0.32 * uSquint * e.x);      // squint: upper lid, lower at the inner corner
  float bot = -(e.y + h * (mix(1.25, 0.4, uSquint) - 0.52 * rs - 0.38 * nar));    // squint: lower lid (resolve and the narrowed eye of a puzzled pair bring it up level)
  float lid = e.y - h * (1.25 - 2.1 * (uEyeLid.x + 0.36 * nar + 0.24 * rs));      // a level upper lid coming down
  float r = andSmax(d, andSmax(andSmax(top, lid, k), bot, k), k);
  dg = r;
  if (sm > 0.0) {                               // smile: the lower lid is a circle rising from below; what is left is a dome with its lower edge arched, its corners down
    float rc = 1.25 * w, yt = mix(-(h + 2.0 * k), 0.12 * h, sm), yc = yt - rc, a = rc - length(e - vec2(0.0, yc)), rs2 = andSmax(r, a, 0.6 * k);
    dg = rs2;
    if (halo && (r > 0.0 || a > 0.0)) {
      // Outside the lit dome the halo on the glass falls off from the dome, not from the old outline (max() alone leaves a ghost ring under the eye). The distance is put
      // together from two that are continuous everywhere, for an eye of any shape (round, or the flat capsule of a blink: the first version took the outline for a circle
      // and chose between formulas by region, and during a blink the regions met in straight hard edges under the eye):
      //   the lid's arc as far as it runs inside the outline (its two ends, the corners of the dome, are found by bisection along the arc), and
      //   the outline itself, from its nearest point; where the lid has taken that point, further off by twice the depth at which it lies under the lid.
      vec2 bx = vec2(w, h), cc = vec2(0.0, yc), va = vec2(abs(e.x), e.y - yc); float rho = min(w, h), bk = h * (mix(1.25, 0.4, uSquint) - 0.52 * rs - 0.38 * nar), dArc = 1.0;
      if (yt > -min(h, bk)) {
        float lo = 0.0, hi = 0.9273;
        for (int i = 0; i < 10; i++) { float th = 0.5 * (lo + hi); vec2 pa = vec2(rc * sin(th), yc + rc * cos(th)); if (max(andBox(pa, bx, rho), -(pa.y + bk)) < 0.0) lo = th; else hi = th; }
        vec2 tip = rc * vec2(sin(0.5 * (lo + hi)), cos(0.5 * (lo + hi)));
        dArc = va.x * tip.y <= va.y * tip.x ? abs(a) : length(va - tip);
      }
      vec2 c0 = clamp(e, rho - bx, bx - rho), nq = e - c0; float nl = length(nq); vec2 qo = c0 + (nl > 1e-7 ? nq * (rho / nl) : vec2(0.0, -rho));
      dg = max(min(dArc, abs(r) + 2.0 * max(rc - length(qo - cc), 0.0)), rs2);
    }
    r = rs2;
  }
  // v11 r2 easy: a wink. This eye shuts into a short arc with its ends down (the lower lid pushed up, as a cheek pushes it): a band 0.34 R thick along a circle of
  // 1.15 R about a point 0.75 R under the eye's centre, 60 degrees to either side of its top, round ends. uEyeWink blends the open eye's field into the arc's.
  { float wk = s > 0.0 ? uEyeWink.x : uEyeWink.y;
    if (wk > 0.0) { vec2 pw = vec2(abs(e.x), e.y + 0.75 * R), sc = vec2(0.870, 0.493); float ra = 1.15 * R;
      float dW = (sc.y * pw.x > sc.x * pw.y ? length(pw - sc * ra) : abs(length(pw) - ra)) - 0.17 * R;
      r = mix(r, dW, wk); dg = mix(dg, dW, wk); } }
  return r;
}
// What an emitter is driven with: x = level (1 = as ever), y = heat (0 = the eye's colour .. 1 = white-hot). e, d: the point in the eye's frame and its distance to the outline.
vec2 andEyeLv(vec2 e, float d, float s) {
  float R = uEyeGeo.z, lv = 1.0, heat = 0.0, sk = uEyeShock, ds = uEyeDistress;
  if (sk > 0.0) {                               // shock: the lit field falls back to a pale ring round the outline, and a small core burns in the middle (it leads the gaze, as a pupil would)
    float rc = R * mix(1.75, 0.25, smoothstep(0.0, 0.7, sk)), cm = 1.0 - smoothstep(rc - 0.0005, rc + 0.0005, length(e - vec2(s * uEyeLook.x, uEyeLook.y) * vec2(0.0030, 0.0024)));
    float rm = smoothstep(-0.0017, -0.0009, d);                                  // a thin rim keeps the outline
    lv = max(mix(1.0, 0.30, sk), max(cm * (1.0 + 0.5 * sk), rm * mix(1.0, 0.55, sk)));
    heat = sk * max(cm, max(0.30 * rm, 0.22));
  }
  if (ds > 0.0) {                               // distress: light wells up along the lower rim and runs along it
    float band = smoothstep(-0.0024, -0.0005, d) * smoothstep(0.12 * R, -0.50 * R, e.y);
    float sh = 0.5 + 0.5 * sin(e.x * 560.0 + uAndTime * 4.6 + 2.0 * s) * sin(e.x * 330.0 - uAndTime * 2.9 + s); sh *= sh;
    lv += ds * band * (0.15 + 1.1 * sh); heat = max(heat, ds * band * (0.15 + 0.7 * sh));
  }
  // v11 r3 fight: brimming: the upper part of the lit field goes dim, the lower part stands full to a level that rises with uEyeBrim and trembles, a bright line where it stands
  if (uEyeBrim > 0.0) { float br = uEyeBrim, lvl = (-0.62 + 0.8 * br) * R + 0.00055 * br * sin(e.x * 430.0 + uAndTime * 5.3 + 1.7 * s), above = smoothstep(lvl - 0.0003, lvl + 0.0011, e.y);
    float line = (1.0 - smoothstep(0.0, 0.0010, abs(e.y - lvl))) * smoothstep(-0.0030, -0.0006, d);
    lv = lv * mix(1.0, 0.40, br * above) + 0.9 * br * line; heat = max(heat, br * max(0.6 * line, 0.22 * (1.0 - above))); }
  return vec2(lv, heat);
}
// One bar across the visor (uEyeMode = 1): the overseer's eye. The same emitters and the same uniforms, read for a bar:
//   eyeOpen = its thickness, squint = pinched towards the middle, eyeLid.x = a level lid from above (eyeLid.y, the tilt, does nothing: the bar stays straight),
//   roundness = how round its ends are (0 = cut square), eyeLook.x = where its hot segment is (where it looks), eyeLook.y moves it up and down a little.
//   uEyeBar = half length, half thickness (m), height above the eye line (m), level of the bar away from the hot segment (0..1)
float andBarD(vec2 p) {                         // p: metres from the middle of the bar
  float ax = abs(p.x), L = uEyeBar.x, wide = max(uEyeOpen - 1.0, 0.0);
  float hb = uEyeBar.y * mix(0.3, 1.0, min(uEyeOpen, 1.0)) * (1.0 + 0.9 * wide);
  float t = hb * (1.0 - 0.6 * uSquint * (1.0 - ax / L));                         // squint: the bar thins towards its middle (two wedges, point to point)
  float d = andBox(vec2(ax, p.y), vec2(L, t), t * clamp(uRoundness, 0.0, 1.0));
  return max(d, p.y - hb * (1.0 - 2.0 * uEyeLid.x));                             // (eyeLid.y, the tilt, is left out on purpose: a bar with its ends up reads as a smile, with its ends down as a pout)
}
vec2 andEyeO(float s) {                         // where the eye s (+1 its left, -1 its right) is on the LED plane (bind x, y)
  vec2 o = uEyeLook * vec2(0.012, 0.009) + vec2(s * uEyeGeo.x, uEyeGeo.y); float ds = uEyeDistress;
  if (ds > 0.0) o += ds * 0.00040 * vec2(andTn(uAndTime * 10.0, 3.0) + 0.6 * andTn(uAndTime * 17.0, 5.0 + s), andTn(uAndTime * 12.0, 7.0) + 0.6 * andTn(uAndTime * 19.0, 9.0 + s));      // the tremble: a pure function of time
  if (uEyePuzzle != 0.0) o.y -= 0.0011 * uEyePuzzle * s;                               // puzzled: the raised eye sits a little higher, the narrowed one a little lower
  return o;
}
float andEyes(vec2 q, float fp, out float glow, out float heat, out float dist) {      // q: the point of the LED plane seen through the glass (bind x, y)
  vec2 c = uEyeGeo.xy, lk = uEyeLook * vec2(0.012, 0.009);
  const float pitch = 0.00115;                  // the emitters: one soft dot per cell, lit if the shape covers its centre
  vec2 cell = floor(q / pitch), f = fract(q / pitch) - 0.5;
  float matrix = 1.0 - smoothstep(0.28, 0.7, fp / pitch), aa = max(fp, 0.00012);
  heat = 0.0;
  if (uEyeMode > 0.5) {                          // the bar
    vec2 o = vec2(0.0, c.y + uEyeBar.z + 0.35 * lk.y), e = q - o, ec = (cell + 0.5) * pitch - o;
    float d = andBarD(e), fill = 1.0 - smoothstep(-aa, aa, d), on = 1.0 - smoothstep(-0.00025, 0.00025, andBarD(ec));
    float xh = uEyeLook.x * 0.72 * uEyeBar.x;                                  // the hot segment: where it looks
    float hp = exp(-(e.x - xh) * (e.x - xh) / 0.00016), hc = exp(-(ec.x - xh) * (ec.x - xh) / 0.00016);
    float lit = mix(fill * mix(uEyeBar.w, 1.25, hp), on * mix(uEyeBar.w, 1.25, hc) * (1.0 - smoothstep(0.28, 0.5, length(f))) * 1.6, matrix);
    heat = 0.7 * mix(hp, hc, matrix);
    lit *= 1.0 - 0.85 * step(1.0 - 0.3 * uFlicker, andH2(vec2(cell.x, floor(uAndTime * 24.0))));      // columns drop out when it flickers
    glow = 0.20 * exp(-max(d, 0.0) / 0.0032) + 0.045 * exp(-max(d, 0.0) / 0.013);
    dist = d; return lit;
  }
  float s = q.x - lk.x < 0.0 ? -1.0 : 1.0;
  vec2 o = andEyeO(s);
  float ds = uEyeDistress;
  vec2 e = q - o; e.x *= s;
  float dg, dgc, d = andEyeD(e, s, true, dg), fill = 1.0 - smoothstep(-aa, aa, d);
  vec2 ec = (cell + 0.5) * pitch - o; ec.x *= s;
  float dc = andEyeD(ec, s, false, dgc), on = 1.0 - smoothstep(-0.00025, 0.00025, dc);
  // The halo of the other eye reaches this side of the face too. While the two eyes are alike the nearer one's is always the stronger, so nothing changes; when they
  // differ (a smirk, a puzzled pair, the tremble) each half of the visor used to take its own eye's halo alone, and the two met in a line down the middle of the face.
  { vec2 e2 = q - andEyeO(-s); e2.x *= -s; float dg2; andEyeD(e2, -s, true, dg2); dg = min(dg, dg2); }
  vec2 lp = vec2(1.0, 0.0), lc = vec2(1.0, 0.0);
  if (uEyeShock > 0.0 || ds > 0.0) { lp = andEyeLv(e, d, s); lc = andEyeLv(ec, dc, s); heat = mix(lp.y, lc.y, matrix); }
  // v11 r3 fight: (the brim is drawn by andEyeLv too)
  if (uEyeBrim > 0.0 && !(uEyeShock > 0.0 || ds > 0.0)) { lp = andEyeLv(e, d, s); lc = andEyeLv(ec, dc, s); heat = mix(lp.y, lc.y, matrix); }
  float lit = mix(fill * lp.x, on * lc.x * (1.0 - smoothstep(0.28, 0.5, length(f))) * 1.6, matrix);
  lit *= 0.8 + 0.2 * smoothstep(0.0, -0.45 * uEyeGeo.z, d);                       // hotter core
  lit *= 1.0 - 0.85 * step(1.0 - 0.3 * uFlicker, andH2(vec2(cell.y, floor(uAndTime * 24.0))));      // rows drop out when it flickers
  glow = 0.20 * exp(-max(dg, 0.0) / 0.0032) + 0.045 * exp(-max(dg, 0.0) / 0.013);
  float tr = uEyeTear;
  if (tr > 0.0 && s > 0.0) {                    // one tear: a drop two emitters long leaves the lower rim of its left eye and runs down one column of the matrix
    float col = floor((o.x - 0.30 * uEyeGeo.z) / pitch), ph = fract(uAndTime / 3.4 + 0.37), fall = smoothstep(0.12, 0.78, ph) * 0.016;
    float below = step(ec.y, -0.2 * uEyeGeo.z) * step(0.0, dc);                  // under the eye, outside its outline
    float drop = (1.0 - smoothstep(0.0010, 0.0019, abs(dc - fall - 0.0012))) * (1.0 - smoothstep(0.55, 0.80, ph)) * smoothstep(0.02, 0.14, ph);
    float trail = 0.16 * step(dc, fall) * exp(-(fall - dc) / 0.0045) * (1.0 - smoothstep(0.5, 0.9, ph));
    float tl = tr * below * (1.0 - step(0.5, abs(cell.x - col))) * max(drop, trail) * (1.0 - smoothstep(0.28, 0.5, length(f))) * 1.6;
    lit = max(lit, mix(tl * 0.6, tl, matrix)); heat = max(heat, 0.5 * step(0.01, tl));
  }
  // v11 r3 fight: the one tear a scene lets fall (uEyeTearPh 0..1): drawn as the tear above, from under the middle of its left eye, a little longer in its fall
  if (uEyeTearPh >= 0.0 && s > 0.0) { float tph = uEyeTearPh, tcol = floor((o.x - 0.12 * uEyeGeo.z) / pitch), tfall = smoothstep(0.06, 0.92, tph) * 0.021;
    float tbelow = step(ec.y, -0.2 * uEyeGeo.z) * step(0.0, dc);
    float tdrop = (1.0 - smoothstep(0.0010, 0.0021, abs(dc - tfall - 0.0012))) * (1.0 - smoothstep(0.80, 0.99, tph)) * smoothstep(0.0, 0.08, tph);
    float ttrail = 0.2 * step(dc, tfall) * exp(-(tfall - dc) / 0.0050) * (1.0 - smoothstep(0.6, 0.99, tph));
    float tl2 = tbelow * (1.0 - step(0.5, abs(cell.x - tcol))) * max(tdrop, ttrail) * (1.0 - smoothstep(0.28, 0.5, length(f))) * 1.6;
    lit = max(lit, mix(tl2 * 0.6, tl2, matrix)); heat = max(heat, 0.5 * step(0.01, tl2)); }
  // v11 owner10 tear: the tear that runs down the glass (uEyeTearRun). A bead of emitters wells out of the lower rim of one eye, under its middle (three to five emitters wide,
  // six high), leaves it and runs straight down one column of the matrix to the foot of the visor, slowing, a thin dimmer line of emitters behind it that goes
  // out from the top; the bead itself goes out over the last fifth. Its place is the eye's place in the helmet, not where the eye looks: it does not swim with a glance.
  if (uEyeTearRun.x >= 0.0 && s * uEyeTearRun.z > 0.0) { float rp = uEyeTearRun.x, R2 = uEyeGeo.z; vec2 o0 = vec2(s * uEyeGeo.x, uEyeGeo.y);
    float rcol = floor((o0.x - s * 0.10 * R2) / pitch), rdx = cell.x - rcol, ry = o0.y - (cell.y + 0.5) * pitch;      // ry: metres under the eye's middle (+ = down)
    float y0 = 0.55 * R2, yh = y0 + uEyeTearRun.y * (0.16 * smoothstep(0.0, 0.30, rp) + 0.84 * smoothstep(0.22, 0.96, rp) * (1.0 - 0.25 * smoothstep(0.5, 1.0, rp)) / 0.75);
    float rdy = (ry - yh) / pitch, swell = smoothstep(0.0, 0.26, rp);
    float bead = 1.0 - smoothstep(0.55, 1.0, (rdx * rdx * (1.0 + 0.35 * max(-rdy, 0.0)) + 0.42 * rdy * rdy) / (5.2 * swell + 0.05));      // (a drop: three to five emitters wide, six high, narrower above)
    bead *= smoothstep(0.0, 0.10, rp) * (1.0 - smoothstep(0.80, 1.0, rp));
    float rtrail = (1.0 - step(0.5, abs(rdx))) * step(y0, ry) * step(ry, yh) * 0.34 * exp(-(yh - ry) / 0.0085) * (1.0 - smoothstep(0.55, 0.97, rp)) * step(0.0, dc);
    float rk = uEyeTearRun.w / mix(0.2, 1.0, smoothstep(0.0, 0.3, uEyeOpen));      // (the eye's light goes down with its lids: the tear on the glass does not)
    float rl = rk * max(bead, rtrail) * (1.0 - smoothstep(0.28, 0.5, length(f))) * 1.6;
    float rsoft = rk * max(bead, rtrail) * 0.8;      // (from far off, where the emitters are not resolved: the same light, even)
    float rr = mix(rsoft, rl, matrix); if (rr > lit) heat = max(heat, 0.55 * bead); lit = max(lit, rr);
    glow = max(glow, 0.10 * rk * bead * exp(-max(length(vec2((q.x - (rcol + 0.5) * pitch), (o0.y - q.y) - yh)) - 0.002, 0.0) / 0.004)); }
  // (round 2, both watchers: "a hairline ... three times as wide and let it catch the light": it is three emitters wide now, the middle one full and its neighbours at six
  //  tenths; its head is longer and white hot; its trail brighter; it runs half as far again, 31 mm)
  if (uEyeTearPh >= 0.0 && s > 0.0) { float tph = uEyeTearPh, tcol = floor((o.x - 0.12 * uEyeGeo.z) / pitch), tfall = smoothstep(0.06, 0.92, tph) * 0.031;
    // (the fourth look: her close-up is framed wider now (the visor a third of the frame's height), and the drop's HEAD is five emitters wide for it: three full, their neighbours at four tenths; the trail stays three)
    float tbelow = step(ec.y, -0.2 * uEyeGeo.z) * step(0.0, dc), twd = 1.0 - smoothstep(0.5, 1.6, abs(cell.x - tcol)), twh = 1.0 - smoothstep(1.2, 2.6, abs(cell.x - tcol));
    float tdrop = (1.0 - smoothstep(0.0016, 0.0034, abs(dc - tfall - 0.0018))) * (1.0 - smoothstep(0.86, 0.99, tph)) * smoothstep(0.0, 0.08, tph);
    float ttrail = 0.34 * step(dc, tfall) * exp(-(tfall - dc) / 0.0075) * (1.0 - smoothstep(0.7, 0.99, tph));
    float tl2 = tbelow * max(twh * tdrop, twd * ttrail) * (1.0 - smoothstep(0.28, 0.5, length(f))) * 2.1;
    lit = max(lit, mix(tl2 * 0.6, tl2, matrix)); heat = max(heat, 0.5 * step(0.01, tl2) + 0.5 * tbelow * twh * tdrop); }
  // v11 block: each eye its own gain
  { float eg = s > 0.0 ? uEyeGain.x : uEyeGain.y; lit *= eg; glow *= eg; }
  dist = d; return lit;
}
#endif
float andFlick(float t) { float k = floor(t * 24.0); return 1.0 - uFlicker * clamp(step(0.62, andH2(vec2(k, 3.7))) * (0.35 + 0.6 * andH2(vec2(k, 9.1))) + 0.1 * sin(t * 71.0), 0.0, 1.0); }

#ifdef AND_V10
// ---- words in the visor (v10): lines of text as a reflection in the pane, over and round the eyes.
// One texture (look.setVisorText): its top band holds the emphasised phrase, the rest a block of smaller lines that scrolls.
// The lookup is the law of a mirror on a smooth ellipsoid fitted to the pane: the eye's ray is reflected in it and the reflected direction picks the
// texel, so lines bow, letters close up towards the edges of the glass, and the image shifts with the lens and with the head as a reflection does
// (through the lens it also sits behind the glass: the sub-frames of the aperture blur it a little while dust on the glass stays sharp).
// It is anchored: the phrase stays over uVisP0 whatever the camera does, less a share (slip) of true sliding.
uniform sampler2D uVisTex;
uniform float uVisText, uVisScroll, uVisPhrase, uVisMirror, uVisGlint;      // strength 0..1, scroll of the block (lines), strength of the phrase 0..1, 0 readable .. 1 a true mirror image
uniform vec4 uVisB;      // width on the glass of the phrase band (m), of the block (m), curve 0..1 (0 = a flat sticker, 1 = the fitted pane), unused
uniform vec4 uVisC;      // texture layout: height of the phrase band (share of the texture), lines in the block, height / width of the phrase band, of one line of the block
uniform vec4 uVisD;      // slip 0..1, depth 0..1 (share of the lens' own parallax that the image keeps), radiance of the block, of the phrase
uniform vec4 uVisE;      // the ellipsoid's centre (y, z), metres of glass per unit of reflected slope at the anchor (across, up)
uniform vec4 uVisF;      // level 0..1 (the phrase is held level on the glass), softness of the phrase, of the block (mip levels), unused
uniform vec4 uVisW;      // the block's window on the glass: half width (m, 0 = its own width), lines shown above the anchor, below it, texture width (px)
uniform vec3 uVisQ, uVisP0, uVisN0, uVisV0, uVisTint, uVisHot;      // 1 / radii^2; the anchor on the glass, its normal, the design view direction; colours of the block and of the phrase
varying vec3 vAndCam; varying vec3 vAndCam0;      // the lens in bind space: this sub-frame's point on the aperture, and its centre
vec2 andVisG(vec3 P, vec3 cam) {                // where the reflected ray lands, in metres on the glass as measured at the anchor: x towards its left, y up
  vec3 n = normalize(mix(uVisN0, normalize(vec3(P.x, P.y - uVisE.x, P.z - uVisE.y) * uVisQ), uVisB.z));
  vec3 V = normalize(cam - P), Vc = normalize(cam - uVisP0), dV = uVisV0 - Vc, V0 = normalize(Vc + uVisD.x * vec3(dV.x, 0.15 * dV.yz));      // slip: mostly sideways (up and down the pane is nearly flat: a little slope moves the image far)
  vec3 R = reflect(-V, n), R0 = reflect(-V0, uVisN0);
  // across = the way the image moves when the glass is crossed at the anchor (so the phrase is level there from any side); uVisF.x of it: the rest is the helmet's own left
  vec3 ax = mix(vec3(1.0, 0.0, 0.0), V0.x * uVisN0 + dot(V0, uVisN0) * vec3(1.0, 0.0, 0.0), uVisF.x), e1 = normalize(ax - R0 * dot(R0, ax)), e2 = cross(R0, e1);
  return vec2(dot(R, e1), dot(R, e2)) / max(dot(R, R0), 0.2) * uVisE.zw;
}
// v11 owner21 clear2: (it returned vec2: block, phrase) z, w: the phrase's two marked colours: a texel that is RED ONLY is harm's red, one that is BLUE ONLY is relief's green
//  (src/film/files3.js makeTable); every other visor texture is grey (r = g = b), for which z = w = 0 and y is what it was.
vec4 andVisTap(vec2 g, float fp, float soft) {  // x: the block of lines, y: the phrase
  float mir = 1.0 - 2.0 * uVisMirror, wp = uVisB.x, wb = uVisB.y, hp = wp * uVisC.z, pitch = wb * uVisC.w;
  vec2 up = vec2(0.5 + mir * g.x / wp, 0.5 - g.y / hp);
  float inP = step(abs(up.x - 0.5), 0.5) * step(abs(up.y - 0.5), 0.5);
  vec3 ph = inP > 0.5 ? textureLod(uVisTex, vec2(up.x, up.y * uVisC.x), log2(max(fp / wp * uVisW.w, 1.0)) + soft + uVisF.y).rgb : vec3(0.0);      // v11 owner21 clear2:
  float lo = -g.y / pitch, l = lo + uVisScroll, ub = 0.5 + mir * g.x / wb;      // lo: lines below the anchor
  float bw = uVisW.x > 0.0 ? uVisW.x : 0.5 * wb;
  float win = (1.0 - smoothstep(0.80 * bw, bw, abs(g.x))) * smoothstep(-uVisW.y - 1.0, -uVisW.y + 0.5, lo) * (1.0 - smoothstep(uVisW.z - 0.5, uVisW.z + 1.0, lo));
  float bd = win > 0.0 && abs(ub - 0.5) < 0.5 ? textureLod(uVisTex, vec2(ub, uVisC.x + fract(l / uVisC.y) * (1.0 - uVisC.x)), log2(max(fp / wb * uVisW.w, 1.0)) + soft + uVisF.z).r * win : 0.0;
  bd *= 1.0 - uVisPhrase * (1.0 - smoothstep(0.42 * hp, 0.75 * hp, abs(g.y)));      // the lines part round the phrase
  return vec4(bd, ph.g, max(ph.r - ph.g, 0.0), max(ph.b - ph.g, 0.0));      // v11 owner21 clear2:
}
vec3 andVisText(vec3 P, float dEye, float fp, float smear, float dust, float dEdge) {
  vec2 g = andVisG(P, mix(vAndCam0, vAndCam, uVisD.y));
  // v11 owner26 crisp: THE PHRASE IS CRISP ("the text on his forehead is a little bit blurry. I feel like I have astigmatism"). Three things softened it and each is taken
  //   off the PHRASE (the block of small lines and the pictures keep all three: they are a reflection). (1) the second image from the back of the pane: a copy of every
  //   stroke 0.6 mm to its right and 1.1 mm under it at a sixth of its strength: a doubled edge. (2) the words stood BEHIND the glass (depth: a share of the lens's
  //   parallax), so the open aperture blurred them while the glass was sharp: the phrase is now taken from the middle of the lens: it is ON the glass, where the focus
  //   is. (3) it was read a third of a mip level soft (and a quarter of it from the next level down): it is read three quarters of a level sharper; the 56 to 64
  //   sub-frames of a frame, each a different place in the pixel, take the place of the mip's blur.
  vec4 a = andVisTap(g, fp, 2.0 * smear); a.x += 0.16 * andVisTap(g + vec2(0.0006, -0.0011), fp, 1.2 + 2.0 * smear).x;      // (the block's faint second image from the back of the pane stays)
  if (uVisPhrase > 0.0) a.yzw = andVisTap(andVisG(P, vAndCam0), fp, 2.0 * smear - 0.75).yzw;
  float keep = smoothstep(0.0008, 0.0048, dEye) * smoothstep(0.0, 0.006, dEdge) * (1.0 - 0.85 * dust) * (1.0 - 0.3 * smear);          // never over the eyes; under the dust and the smears
  float hk = max(uVisHot.r, max(uVisHot.g, uVisHot.b));      // v11 owner21 clear2:
  return (uVisTint * (a.x * uVisD.z) + (uVisHot * a.y + hk * (vec3(1.0, 0.07, 0.04) * a.z + vec3(0.10, 1.0, 0.28) * a.w)) * (uVisD.w * uVisPhrase)) * (uVisText * keep);      // v11 owner21 clear2:
}
#endif
#endif

// ---- panel seams of the shell: distance (m, along the surface) to the nearest one
float andSeamD(vec3 p, vec3 n, float ear) {      // ear: distance into the helmet's side plate (m), negative outside
  float d = 1.0, ax = abs(p.x);
  if (p.y > 1.535) {                                                                   // helmet
    if (p.y > 1.70 && ear < -0.002) d = min(d, andCut(p, n, vec3(0.0, 0.0, 1.0), -0.009));      // crown seam from side plate to side plate
    if (ear > 0.0) d = min(d, abs(length(vec2(p.z + 0.009, p.y - 1.686)) - 0.040));      // rim of the speaker insert in the side plate
    if (p.z > 0.0 && ear < -0.002) d = min(d, abs(uVisor.x + 0.034 - 1.3 * p.x * p.x - p.y) * inversesqrt(max(1.0 - n.y * n.y, 0.25)));      // the visor surround: a seam over the brow
  } else if (p.y > 1.2 && ax < 0.21) {                                                 // chest and back
    if (p.z > 0.0) { d = min(d, abs(andBox(vec2(p.x, p.y - 1.318), vec2(0.046, 0.044), 0.014)));                       // sternum hatch
      d = min(d, max(andCut(p, n, vec3(0.0, 1.0, 0.0), 1.470), ax - 0.15)); }
    else { d = min(d, abs(andBox(vec2(p.x, p.y - 1.315), vec2(0.024, 0.062), 0.010))); }                              // spine cover
  } else if (p.y > 1.36 && ax >= 0.15) {                                               // arms (T-pose: along x)
    d = min(d, min(abs(ax - 0.212), abs(ax - 0.402)));                                 // upper-arm cuffs
    d = min(d, min(abs(ax - 0.470), abs(ax - 0.672)));                                 // forearm cuffs
    if (n.z < -0.35 && ((ax > 0.212 && ax < 0.402) || (ax > 0.470 && ax < 0.672))) d = min(d, andCut(p, n, vec3(0.0, 1.0, 0.0), 1.437));      // the two half-shells of each arm meet along its back
  } else if (p.y < 1.0) {                                                              // legs
    d = min(d, min(abs(p.y - 0.585), abs(p.y - 0.492)));                               // above and below the knee
    d = min(d, abs(p.y - 0.128));                                                      // ankle cuff
    if (n.x * p.x > 0.0 && abs(n.x) > 0.4 && ((p.y > 0.585 && p.y < 0.93) || (p.y > 0.128 && p.y < 0.492))) d = min(d, andCut(p, n, vec3(0.0, 0.0, 1.0), 0.004));      // and of each leg down its outer side
  }
  return d;
}
// socket screws: signed distance to the nearest rim (negative inside)
float andFastD(vec3 p) { vec3 q = vec3(abs(p.x), p.y, p.z); float d = 1.0; if (p.y > 1.23 && (p.y < 1.49 || q.x > 0.07)) for (int i = 0; i < ${FASTENERS.length}; i++) d = min(d, length(q - uFast[i].xyz) - uFast[i].w); return d; }
// the sensor window on the brow: signed distance to a small capsule above the visor
float andBrowD(vec3 p) { return p.z > 0.05 ? length(vec2(max(abs(p.x) - 0.0085, 0.0), p.y - 1.7475)) - 0.0027 : 1.0; }
// the service port on its right breast, opposite the stencil: signed distance to a small rounded rectangle
float andPortD(vec3 p) { return p.z > 0.05 && p.x < 0.0 ? andBox(vec2(p.x + 0.082, p.y - 1.4365), vec2(0.0118, 0.0056), 0.0016) : 1.0; }
// perforations: the speaker grille of the round side plate and the vent slots of the spine cover; 1 inside a hole
float andHoles(vec3 p, float fp, float ear) {
  float ax = abs(p.x), m = 0.0;
  if (ear > 0.0) { vec2 e = vec2(p.z + 0.009, p.y - 1.686); float r = length(e);
    vec2 g = e / 0.0034; g.x += 0.5 * mod(floor(g.y), 2.0); m = (1.0 - smoothstep(0.26, 0.34, length(fract(g) - 0.5))) * smoothstep(0.0105, 0.012, r) * (1.0 - smoothstep(0.031, 0.0325, r)); }
  else if (p.z < -0.06 && ax < 0.017 && p.y > 1.288 && p.y < 1.343) m = (1.0 - smoothstep(0.20, 0.27, abs(fract((p.y - 1.288) / 0.0055) - 0.5))) * (1.0 - smoothstep(0.012, 0.0135, ax));
  return m * (1.0 - smoothstep(0.0008, 0.0024, fp));
}
float andShellH(vec3 p, vec3 n, float w, float fp, float ear) {      // height of the shell's fine relief, metres
  float dv = andVisorD(p, n, w), h = andVisorH(dv);
  h -= 0.00045 * andLine(andSeamD(p, n, ear), 0.0008, fp) + (ear > 0.0 ? 0.0006 * (1.0 - smoothstep(0.0392, 0.0404, length(vec2(p.z + 0.009, p.y - 1.686)))) : 0.0);      // seams; the speaker insert sits a little low
  float df = andFastD(p); h -= 0.0005 * (1.0 - smoothstep(-0.0005, 0.0, df)) + 0.0005 * (1.0 - smoothstep(-0.0016, -0.0012, df));      // countersink, then the hex socket
  h -= 0.0006 * (1.0 - smoothstep(-0.0005, 0.0004, andBrowD(p))) + 0.0007 * andHoles(p, fp, ear) + 0.0011 * (1.0 - smoothstep(-0.0012, -0.0007, andPortD(p)));
  if (fp < 0.0012 && dv < 0.002) h += 0.000010 * (andN3(p * 520.0) - 0.5) * (1.0 - smoothstep(0.0, 0.002, dv));      // orange peel in the enamel, none in the glass
  return h;
}

// ---- scratches: families of fine parallel lines in the chart of the dominant axis
float andScr(vec2 u, float k) { vec2 q = u * vec2(24.0, 640.0); q.y += 7.0 * andN2(u * 31.0 + k); return smoothstep(0.80, 0.93, andN2(q + k * 37.0)) * smoothstep(0.25, 0.6, andN2(u * 9.0 + k * 5.0)); }
float andScratches(vec3 p, vec3 n) {
  vec3 a = abs(n); vec2 u = a.z > a.x && a.z > a.y ? p.xy : (a.x > a.y ? p.zy : p.xz);
  float t = 6.2832 * andN2(u * 5.0 + 2.0), c = cos(t), s = sin(t);                      // the wiping direction drifts slowly over the body
  float wipe = andScr(mat2(c, -s, s, c) * u, 1.0) + 0.8 * andScr(mat2(c, -s, s, c) * u * 1.37 + 0.31, 2.0);
  return min(wipe * smoothstep(0.36, 0.58, andN2(u * 11.0 + 7.0)) + 0.9 * andScr(mat2(0.26, -0.97, 0.97, 0.26) * u * 0.6, 3.0) * step(0.5, andN2(u * 14.0 + 1.0)) + 0.6 * andScr(mat2(0.7, 0.71, -0.71, 0.7) * u * 1.9, 5.0), 1.0);
}

// painted graphite trim of the shell: wrist and ankle cuffs (the helmet's side plates carry the same finish through the bake)
float andTrim(vec3 p, float aa) { float ax = abs(p.x);
  float wrist = step(1.36, p.y) * smoothstep(0.672 - aa, 0.672 + aa, ax) * (1.0 - smoothstep(0.716 - aa, 0.716 + aa, ax));
  float ankle = smoothstep(0.1035 - aa, 0.1035 + aa, p.y) * (1.0 - smoothstep(0.128 - aa, 0.128 + aa, p.y));
  return max(wrist, ankle); }

// ---- rubber weave of the joints
float andWeave2(vec2 u) { vec2 c = floor(u), f = fract(u) - 0.5; vec2 g = mod(c.x + c.y, 2.0) > 0.5 ? f : f.yx; return (0.5 + 0.5 * cos(g.y * 6.2832)) * (0.55 + 0.45 * cos(g.x * 3.1416)); }
float andRib(float x) { float c = 0.5 + 0.5 * cos(x * ${(2 * Math.PI / 0.0056).toFixed(1)}); return c * c * (3.0 - 2.0 * c); }      // bellows profile, 5.6 mm pitch
float andWeave(vec3 p, vec3 n, float pitch) { vec3 w = pow(abs(n), vec3(8.0)); w /= w.x + w.y + w.z; return w.x * andWeave2(p.zy / pitch) + w.y * andWeave2(p.xz / pitch) + w.z * andWeave2(p.xy / pitch); }

// ---- stencilled marks: x paint, y label paper, z label ink
float andGlyph(int slot, float k, vec4 seed) {
#if defined(AND_CROWD) || defined(AND_NEAR)
  return floor(andH2(vec2(seed.x * 977.0 + k * 3.1, seed.y * 131.0 + 0.7)) * 9.999);      // every unit its own number
#else
  return uGlyph[int(uDcK[slot].z + k + 0.5)];
#endif
}
vec3 andDecals(vec3 p, vec3 n, vec4 seed) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < AND_DECALS; i++) {
    vec3 d = p - uDcO[i]; vec2 uv = vec2(dot(d, uDcT[i]), dot(d, uDcB[i]));
    float inside = step(abs(uv.x), 1.0) * step(abs(uv.y), 1.0) * step(0.3, dot(n, uDcN[i])) * step(abs(dot(d, uDcN[i])), 0.05);
    vec2 st = vec2(uv.x, -uv.y) * 0.5 + 0.5, at, sc;
    if (uDcK[i].x > 2.5) {      // the name tag: a black enamel plate with rounded corners and a thin inset line; the unit number (small) and the name are left in the shell's own colour
      if (inside > 0.5) { float asp = uDcK[i].w, aa = max(abs(dFdx(uv.y)), abs(dFdy(uv.y))) + 1e-4, ng = uDcK[i].y;
        vec2 e = max(vec2(abs(uv.x) * asp, abs(uv.y)) - vec2(asp - 0.22, 0.78), 0.0); float dd = length(e) - 0.22, plate = 1.0 - smoothstep(-aa, aa, dd);
        float cut = (1.0 - smoothstep(0.03 - aa, 0.03 + aa, abs(dd + 0.115))) * 0.85;      // the inset line
        float cw = 0.52 * 0.5333 / asp, x0 = 0.5 - 0.5 * ng * cw; vec2 nq = vec2((st.x - x0) / cw, (st.y - 0.385) / 0.52);
        if (nq.y > 0.0 && nq.y < 1.0 && nq.x > 0.0 && nq.x < ng) { float g = uGlyph[int(uDcK[i].z + floor(nq.x) + 0.5)]; vec2 gs = vec2(0.8 * ${ATLAS.glyph[2]}.0 / cw, ${ATLAS.glyph[3]}.0 / 0.52) / ${ATLAS.size}.0;
          cut = max(cut, smoothstep(0.10, 0.42, textureGrad(uAndDecal, (vec2(${ATLAS.glyph[0]}.0 + mod(g, 16.0) * ${ATLAS.glyph[2]}.0, ${ATLAS.glyph[1]}.0 + floor(g / 16.0) * ${ATLAS.glyph[3]}.0) + vec2(0.1 + 0.8 * fract(nq.x), nq.y) * vec2(${ATLAS.glyph[2]}.0, ${ATLAS.glyph[3]}.0)) / ${ATLAS.size}.0, dFdx(st) * gs, dFdy(st) * gs).r)); }
        float cu = 0.21 * 0.5333 / asp; vec2 uq = vec2((st.x - 0.075) / cu, (st.y - 0.125) / 0.21);
        if (uq.y > 0.0 && uq.y < 1.0 && uq.x > 0.0 && uq.x < 4.0) { float g = uGlyph[int(10.0 + floor(uq.x) + 0.5)]; vec2 gs = vec2(0.8 * ${ATLAS.glyph[2]}.0 / cu, ${ATLAS.glyph[3]}.0 / 0.21) / ${ATLAS.size}.0;
          cut = max(cut, 0.8 * smoothstep(0.10, 0.42, textureGrad(uAndDecal, (vec2(${ATLAS.glyph[0]}.0 + mod(g, 16.0) * ${ATLAS.glyph[2]}.0, ${ATLAS.glyph[1]}.0 + floor(g / 16.0) * ${ATLAS.glyph[3]}.0) + vec2(0.1 + 0.8 * fract(uq.x), uq.y) * vec2(${ATLAS.glyph[2]}.0, ${ATLAS.glyph[3]}.0)) / ${ATLAS.size}.0, dFdx(st) * gs, dFdy(st) * gs).r)); }
        acc = max(acc, vec3(0.0, 0.0, plate * (1.0 - cut))); }
      continue; }
    if (uDcK[i].x > 0.5 && uDcK[i].x < 1.5) { float ng = uDcK[i].y, k = min(floor(st.x * ng), ng - 1.0), g = andGlyph(i, k, seed);
      at = (vec2(${ATLAS.glyph[0]}.0 + mod(g, 16.0) * ${ATLAS.glyph[2]}.0, ${ATLAS.glyph[1]}.0 + floor(g / 16.0) * ${ATLAS.glyph[3]}.0) + vec2(fract(st.x * ng), st.y) * vec2(${ATLAS.glyph[2]}.0, ${ATLAS.glyph[3]}.0)) / ${ATLAS.size}.0;
      sc = vec2(ng * ${ATLAS.glyph[2]}.0, ${ATLAS.glyph[3]}.0) / ${ATLAS.size}.0; }
    else { at = uDcA[i].xy + st * uDcA[i].zw; sc = uDcA[i].zw; }
    vec2 gx = dFdx(st) * sc, gy = dFdy(st) * sc; if (inside > 0.5) acc = max(acc, textureGrad(uAndDecal, at, gx, gy).rgb);
  }
  return acc;
}
// v11 r2 tags: the name band (src/char/namemark.js)
${NAME_PARS}

// ---- relief: perturb the view-space normal N by a height (m) known at this pixel and one pixel to the right and up
vec3 andBump(vec3 N, float h0, float hx, float hy) {
  vec3 px = -dFdx(vViewPosition), py = -dFdy(vViewPosition), r1 = cross(py, N), r2 = cross(N, px); float det = dot(px, r1);
  vec3 g = sign(det) * ((hx - h0) * r1 + (hy - h0) * r2); float lim = 1.6 * abs(det); float gl = length(g);
  return normalize(abs(det) * N - g * min(1.0, lim / max(gl, 1e-20)));
}

#ifdef AND_SCREEN
// ---- the terminal: a textured rectangle (view space: centre vScrC, half edges vScrR and vScrU, front = R x U)
vec4 andScrHit(vec3 P, vec3 D) {                // uv in xy, distance in z, 1 in w if the ray meets the front of the rectangle
  vec3 nf = cross(vScrR, vScrU); float dn = dot(D, nf), t = dot(vScrC - P, nf) / min(dn, -1e-6);
  vec3 h = P + D * t - vScrC; vec2 uv = vec2(dot(h, vScrR) / dot(vScrR, vScrR), dot(h, vScrU) / dot(vScrU, vScrU));
  return vec4(uv * 0.5 + 0.5, t, step(dn, -1e-5) * step(0.0, t) * step(abs(uv.x), 1.0) * step(abs(uv.y), 1.0));
}
// mirror reflection of the rectangle with GGX roughness: one lobe sample per sub-frame (they average), the texture pre-blurred by its mips
vec3 andScrSpec(vec3 P, vec3 N, vec3 V, float rough, vec3 F0) {
  float a = rough * rough, NoV = clamp(dot(N, V), 1e-3, 1.0);
  vec4 hm = andScrHit(P, reflect(-V, N));
  float lod = log2(max(max(length(dFdx(hm.xy)), length(dFdy(hm.xy))) * uScrP.z, 1.0));
  vec3 H = N; float w = 1.0;
#ifdef AND_HERO
  if (uAndJit.x + uAndJit.y > 0.0) {
    vec2 xi = fract(vec2(andH2(gl_FragCoord.xy), andH2(gl_FragCoord.yx + 17.3)) + uAndJit);
    float ph = 6.2831853 * xi.x, ct = sqrt((1.0 - xi.y) / (1.0 + (a * a - 1.0) * xi.y)), st = sqrt(max(1.0 - ct * ct, 0.0));
    vec3 T = normalize(cross(N, abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), B = cross(N, T);
    H = normalize(T * (st * cos(ph)) + B * (st * sin(ph)) + N * ct);
  }
#endif
  vec3 L = reflect(-V, H); float NoL = dot(N, L); if (NoL <= 0.0) return vec3(0.0);
  vec4 hit = andScrHit(P, L); if (hit.w < 0.5) return vec3(0.0);
  float VoH = clamp(dot(V, H), 0.0, 1.0);
  lod = max(lod, log2(1.0 + a * hit.z * uScrP.z / (2.0 * length(vScrR))) - 1.0);
  vec3 Li = textureLod(uScrTex, hit.xy, clamp(lod, 0.0, uScrP.y)).rgb * uScrTint.rgb * (uScrP.x * uScrP.w);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - VoH, 5.0);
  float a2 = a * a, gv = NoL * sqrt(a2 + (1.0 - a2) * NoV * NoV), gl = NoV * sqrt(a2 + (1.0 - a2) * NoL * NoL);
  w = H == N ? 1.0 : min(2.0 * NoL * NoV / max(gv + gl, 1e-4) * VoH / max(dot(N, H) * NoV, 1e-3), 1.5);      // G2 * VoH / (NoH * NoV)
  return Li * F * w;
}
// light the rectangle throws on a matte surface: its form factor (Lambert's formula over the four edges, clipped at the horizon as in three.js)
vec3 andEdgeFF(vec3 a, vec3 b) { float x = dot(a, b), y = abs(x), u = 0.8543985 + (0.4965155 + 0.0145206 * y) * y, v = 3.4175940 + (4.1616724 + y) * y, r = u / v;
  return cross(a, b) * (x > 0.0 ? r : 0.5 * inversesqrt(max(1.0 - x * x, 1e-7)) - r); }
vec3 andScrDiffuse(vec3 P, vec3 N) {
  vec3 nf = cross(vScrR, vScrU); if (dot(nf, P - vScrC) <= 0.0) return vec3(0.0);
  vec3 c0 = normalize(vScrC - vScrR - vScrU - P), c1 = normalize(vScrC + vScrR - vScrU - P), c2 = normalize(vScrC + vScrR + vScrU - P), c3 = normalize(vScrC - vScrR + vScrU - P);
  vec3 f = andEdgeFF(c0, c1) + andEdgeFF(c1, c2) + andEdgeFF(c2, c3) + andEdgeFF(c3, c0); float l = length(f), fz = -dot(f, N);
  return textureLod(uScrTex, vec2(0.5), uScrP.y).rgb * uScrTint.rgb * (uScrP.x * uScrTint.a * max((l * l + fz) / (l + 1.0), 0.0));
}
#if defined(AND_V10) && defined(AND_SHELL)
// ---- the terminal's glow in the pane (v10, look.set({ screenGlints })). The glow of the tube is a lamp that the engine moves over the tube face, one place per
// sub-frame (src/props/crt.js). In the mirror of the pane that makes one pin-point highlight per sub-frame: a spray of amber dots, however many samples a frame has,
// where the terminal's mirror image belongs. That image is drawn already, as the smooth picture it is (andScrSpec). uScrGlint scales the sprayed one in the pane:
// 1 = as ever, 0 = none. Only lamps that lie in the direction of the screen's own rectangle are touched: the desk lamp and every other lamp keep their highlights.
// uCoatGlint does the same for the enamel's clearcoat where it is polished (there the same lamp sprays the same dots: on a brow, a shoulder); where the coat is
// duller the lamp leaves a broad soft sheen, which stays.
uniform float uScrGlint, uCoatGlint; float andPane = 0.0;
uniform float uPaneCut; float andPaneK = 1.0;      // v11 owner21 fixa: a shot may take the lamps' pin-point mirror images off the visor's glass (look.raw.uPaneCut, 0 = as ever; lighting.js paneCut)
void andDirect(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  vec3 andS0 = reflectedLight.directSpecular;
  #ifdef USE_CLEARCOAT
    vec3 andC0 = clearcoatSpecularDirect;
  #endif
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  if (andPaneK < 1.0) { reflectedLight.directSpecular = mix(andS0, reflectedLight.directSpecular, andPaneK);      // v11 owner21 fixa:
    #ifdef USE_CLEARCOAT
      clearcoatSpecularDirect = mix(andC0, clearcoatSpecularDirect, andPaneK);
    #endif
  }
  if ((andPane * (1.0 - uScrGlint) > 0.0 || uCoatGlint < 1.0) && uScrP.x > 0.0) {
    vec3 nf = cross(vScrR, vScrU); float dn = dot(directLight.direction, nf);
    if (dn < -1e-5) {
      float t = dot(vScrC - geometryPosition, nf) / dn; vec3 h = geometryPosition + directLight.direction * t - vScrC;
      vec2 uv = vec2(dot(h, vScrR) / dot(vScrR, vScrR), dot(h, vScrU) / dot(vScrU, vScrU));
      float on = step(0.0, t) * (1.0 - smoothstep(1.15, 1.45, max(abs(uv.x), abs(uv.y))));
      reflectedLight.directSpecular = mix(reflectedLight.directSpecular, andS0, on * andPane * (1.0 - uScrGlint));
      #ifdef USE_CLEARCOAT
        clearcoatSpecularDirect = mix(clearcoatSpecularDirect, andC0, on * (1.0 - uCoatGlint) * (1.0 - smoothstep(0.10, 0.24, material.clearcoatRoughness)));
      #endif
    }
  }
}
#undef RE_Direct
#define RE_Direct andDirect
#endif
#endif
`;

// Injected after <metalnessmap_fragment>: decide what the surface is made of at this pixel.
const FRAG_SURFACE = /* glsl */`
vec3 andP = vAndP, andN = normalize(vAndN);
vec3 andDPx = dFdx(andP), andDPy = dFdy(andP), andTx = -dFdx(vViewPosition), andTy = -dFdy(vViewPosition);      // one pixel right / up, in bind and in view space
float andFp = max(length(andDPx), length(andDPy));                                                             // metres of body per pixel
float andOcc = vAndB.x, andCurv = vAndB.y, andId = vAndB.z, andEar = -1.0, andCav = smoothstep(0.12, 0.75, vAndB.x);
if (andP.y > ${XB.headMinY}) { andEar = andCurv * ${CREASE_RANGE}; andCurv = 0.12; }      // on the helmet the second channel is the distance into its round side plates (m)
float andDisc = andEar > 0.0 ? length(vec2(andP.z + 0.009, andP.y - 1.686)) : 1.0;      // radius from the hub of the side plate: its speaker insert is a 40 mm disc
float andAcc = 1.0 - smoothstep(0.040 - 0.7 * andFp, 0.040 + 0.7 * andFp, andDisc);
vec4 andSd = AND_SEED;
vec3 andAlb = uAndShell, andEmis = vec3(0.0), andVis = vec3(0.0); float andRgh = 0.4, andCoat = 0.0, andCoatR = 0.12, andF0 = 0.04, andGlass = 0.0, andMetal = 0.0, andH0 = 0.0, andHx = 0.0, andHy = 0.0;
#ifdef AND_SHELL
  float andDv = andVisorD(andP, andN, vAndB.w), andAA = max(andFp, 0.00015), andRim = uVisor.z;
  float andIn = smoothstep(-andAA, andAA, andDv), andGk = smoothstep(andRim - andAA, andRim + andAA, andDv);
  andGlass = smoothstep(andRim + 0.0011 - andAA, andRim + 0.0011 + andAA, andDv);
  #ifdef AND_HERO
    vec3 andPw = andP + andSd.xyz * 7.0;                                           // every unit wears differently
    float andLo = andFbm(andPw * 6.0 + andId * 19.0), andMid = andFbm(andPw * 34.0), andHi = andN3(andPw * 380.0);
    float andCrease = smoothstep(0.03, 0.4, -andCurv), andEdge = smoothstep(0.3, 0.8, andCurv);
    float andYel = clamp(0.14 + 0.8 * (andLo - 0.5) + 0.4 * (andId - 0.5) + 0.6 * andCav + 0.25 * andCrease, 0.0, 1.0) * uAndWear.x;
    andAlb = uAndShell * mix(vec3(1.0), vec3(1.0, 0.92, 0.72), andYel) * (0.95 + 0.05 * andHi);
    float andGrm = clamp((andCav * sqrt(andCav) * 1.0 + andCrease * 0.45) * (0.4 + 1.1 * andMid) - 0.05, 0.0, 1.0) * uAndWear.y;      // grime packed into gaps and creases
    andAlb = mix(andAlb, uAndGrime * (0.7 + 0.6 * andHi), andGrm * 0.75);
    float andPol = smoothstep(0.30, 0.72, 0.6 * andN3(andPw * 13.0 + 11.0) + 0.4 * andLo + 0.35 * max(andCurv, 0.0) - 0.25 * andCav);      // polished by years of handling here, hazed there
    float andDustS = smoothstep(0.55, 0.97, andN.y) * step(abs(andP.x), 0.22) * (0.35 + 0.65 * andMid) * uAndWear.y;      // dust settled on what faces up
    andAlb = mix(andAlb, vec3(0.42, 0.40, 0.37), 0.35 * andDustS);
    andRgh = 0.38 + 0.14 * (andMid - 0.5) + 0.3 * andGrm + 0.2 * andDustS;
    andCoat = mix(0.36, 0.80, andPol) * (1.0 - 0.8 * andGrm) * (1.0 - 0.6 * andDustS); andCoatR = mix(0.34, 0.07, andPol) + 0.25 * andGrm + 0.25 * andDustS;
    andRgh += uAndFin.x; andCoat *= uAndFin.y; andCoatR += uAndFin.z;                                           // the finish of this unit's enamel (0, 1, 0 = the candidates' satin)
    float andScrt = andFp < 0.0022 ? andScratches(andPw, andN) * uAndWear.z * (1.0 - smoothstep(0.0006, 0.0022, andFp)) : 0.0;
    andRgh += 0.2 * andScrt; andCoatR += 0.4 * andScrt; andCoat *= 1.0 - 0.5 * andScrt; andAlb = mix(andAlb, andAlb * 1.06 + 0.035, andScrt * 0.7);
    float andScuff = smoothstep(0.52, 0.85, andMid * 0.6 + andN3(andPw * 90.0) * 0.5 + 0.9 * max(andCurv, 0.0)) * uAndWear.z;      // dulled where it rubs
    andRgh += 0.18 * andScuff; andCoat *= 1.0 - 0.6 * andScuff;
    float andChip = andEdge > 0.01 && andFp < 0.003 ? smoothstep(0.72, 0.77, andEdge * 0.3 + andN3(andPw * 160.0) * 0.6 + 0.12 * andN3(andPw * 600.0)) * uAndWear.w * (1.0 - smoothstep(0.0008, 0.003, andFp)) : 0.0;
    andAlb = mix(andAlb, vec3(0.045, 0.043, 0.04), andChip); andRgh = mix(andRgh, 0.7, andChip); andCoat *= 1.0 - andChip;      // enamel gone, primer shows
    float andSoil = smoothstep(0.42, 0.02, andP.y) * (0.3 + 0.7 * andMid) * uAndWear.y;                           // the floor's dust climbs the feet and shins
    float andHand = smoothstep(0.69, 0.75, abs(andP.x)) * step(1.3, andP.y) * uAndWear.y;                         // hands darkened and polished by use
    andAlb = mix(andAlb, vec3(0.16, 0.135, 0.105), 0.55 * andSoil); andRgh += 0.2 * andSoil; andCoat *= 1.0 - 0.7 * andSoil;
    andAlb *= 1.0 - 0.22 * andHand * (0.5 + andMid); andCoat = mix(andCoat, 0.8, 0.5 * andHand); andCoatR = mix(andCoatR, 0.1, 0.5 * andHand);
    vec3 andAn = abs(andN); vec2 andU = andAn.z > andAn.x && andAn.z > andAn.y ? andPw.xy : (andAn.x > andAn.y ? andPw.zy : andPw.xz);
    float andRub = smoothstep(0.86, 0.96, andN2(mat2(0.83, -0.56, 0.56, 0.83) * andU * vec2(15.0, 170.0) + 3.0)) * smoothstep(0.35, 0.65, andLo + 0.3 * max(andCurv, 0.0)) * uAndWear.z;      // dark rub marks left by whatever it brushed against
    andAlb *= 1.0 - 0.5 * andRub; andRgh += 0.15 * andRub; andCoat *= 1.0 - 0.5 * andRub;
    float andTr = max(andTrim(andP, andAA), andAcc);                                                               // graphite trim: same enamel, another colour, worn through to white on its edges
    andAlb = mix(andAlb, uAndTrim * (0.8 + 0.5 * andMid) + 0.5 * andAlb * andChip, andTr);
    float andSeam = andSeamD(andP, andN, andEar), andGro = andLine(andSeam, 0.0008, andFp);
    float andEdgeD = min(min(andSeam, max(-andDv, 0.0) + step(0.0, andDv)), min(max(andBrowD(andP), 0.0) + 0.0005, abs(andDisc - 0.040)));      // distance to the nearest fitted part: seams, visor rim, sensor, speaker
    andAlb = mix(andAlb, uAndGrime, exp(-andEdgeD / 0.0028) * (0.2 + 0.8 * andMid) * 0.5 * uAndWear.y);            // dirt creeping out of every joint line
    vec3 andPc = floor(andPw * 820.0); float andPit = step(0.9962, andH1(andPc)) * (1.0 - smoothstep(0.1, 0.42, length(fract(andPw * 820.0) - 0.5))) * (1.0 - smoothstep(0.0004, 0.0012, andFp)) * uAndWear.w;
    andAlb *= 1.0 - 0.75 * andPit; andCoat *= 1.0 - andPit;                                                         // pin-point pits and specks
    andAlb *= 1.0 - 0.85 * andGro; andRgh = mix(andRgh, 0.75, andGro); andCoat *= 1.0 - andGro;
    float andHole = andHoles(andP, andFp, andEar); andAlb *= 1.0 - 0.93 * andHole; andRgh = mix(andRgh, 0.8, andHole); andCoat *= 1.0 - andHole;
    float andFd = andFastD(andP), andScrew = 1.0 - smoothstep(-andAA, andAA, andFd);      // burnished steel socket screws, a little rust-brown dirt round them
    andAlb = mix(andAlb, uAndGrime, (1.0 - smoothstep(0.0, 0.004, andFd)) * (1.0 - andScrew) * 0.45 * uAndWear.y);
    andAlb = mix(andAlb, vec3(0.34, 0.33, 0.32) * (1.0 - 0.8 * (1.0 - smoothstep(-0.0016, -0.0012, andFd))), andScrew); andMetal = andScrew; andRgh = mix(andRgh, 0.34, andScrew); andCoat *= 1.0 - andScrew;
    float andPd = andPortD(andP), andPort = 1.0 - smoothstep(-andAA, andAA, andPd), andWell = 1.0 - smoothstep(-0.0012 - andAA, -0.0012 + andAA, andPd);      // service port: a steel frame round a black well with a row of gilt contacts
    vec2 andPl = vec2(andP.x + 0.082, andP.y - 1.4365); float andPin = andWell * (1.0 - smoothstep(0.00045, 0.00065, length(vec2((fract(andPl.x / 0.0024) - 0.5) * 0.0024, andPl.y)))) * step(abs(andPl.x), 0.0092) * (1.0 - smoothstep(0.0005, 0.0015, andFp));
    andAlb = mix(andAlb, uAndGrime, (1.0 - smoothstep(0.0, 0.004, andPd)) * (1.0 - andPort) * 0.4 * uAndWear.y);
    andAlb = mix(andAlb, vec3(0.34, 0.33, 0.32), andPort); andAlb = mix(andAlb, vec3(0.012), andWell); andAlb = mix(andAlb, vec3(0.62, 0.44, 0.18), andPin);
    andMetal = max(andMetal, max(andPort * (1.0 - andWell), andPin)); andRgh = mix(andRgh, mix(0.34, 0.5, andWell), andPort); andRgh = mix(andRgh, 0.28, andPin); andCoat *= 1.0 - andPort;
    float andBd = andBrowD(andP), andLens = 1.0 - smoothstep(-andAA, andAA, andBd), andBezel = (1.0 - smoothstep(0.0006 - andAA, 0.0006 + andAA, andBd)) * (1.0 - andLens);      // sensor window in a dark bezel
    andAlb = mix(andAlb, vec3(0.02), andBezel); andRgh = mix(andRgh, 0.5, andBezel); andCoat *= 1.0 - andBezel - andLens;
    andAlb = mix(andAlb, vec3(0.004, 0.004, 0.006), andLens); andRgh = mix(andRgh, ${LENS_RGH.toFixed(3)}, andLens);
    float andEs = andP.y > ${XB.headMinY} ? ${CREASE_RANGE} : 0.0; vec2 andWx = vec2(dFdx(vAndB.w), andEs * dFdx(vAndB.y)), andWy = vec2(dFdy(vAndB.w), andEs * dFdy(vAndB.y));
    if (andFp < 0.004) { andH0 = andShellH(andP, andN, vAndB.w, andFp, andEar); andHx = andShellH(andP + andDPx, andN, vAndB.w + andWx.x, andFp, andEar + andWx.y); andHy = andShellH(andP + andDPy, andN, vAndB.w + andWy.x, andFp, andEar + andWy.y); }      // beyond about 4 mm a pixel the relief cannot show
    vec3 andDc = andDecals(andP, andN, andSd) * (1.0 - andIn);
    float andPaint = andDc.x * smoothstep(0.18, 0.5, andMid * 0.8 + 0.44 - 0.5 * andScuff - 0.2 * andScrt);      // stencil paint, worn where the shell is
    andAlb = mix(andAlb, uAndPaint, andPaint * 0.93); andRgh = mix(andRgh, 0.6, andPaint); andCoat *= 1.0 - 0.75 * andPaint;
    andAlb = mix(andAlb, vec3(0.50, 0.46, 0.36) * (0.9 + 0.2 * andMid), andDc.y); andAlb = mix(andAlb, vec3(0.03), andDc.z * 0.9); andRgh = mix(andRgh, 0.8, andDc.y); andCoat *= 1.0 - andDc.y;
    // the rim of the visor: cleaner enamel on the chamfer, then the gasket
    andCoat = mix(andCoat, 0.8, andIn * (1.0 - andGk)); andRgh = mix(andRgh, 0.3, andIn * (1.0 - andGk));
    andAlb = mix(andAlb, vec3(0.012), andGk); andRgh = mix(andRgh, 0.55, andGk); andCoat *= 1.0 - andGk;
    // the pane: smoked glass with smears, dust and hairlines
    float andSmear = andGlass > 0.0 ? smoothstep(0.35, 0.8, andFbm(andPw * 22.0 + 5.0)) : 0.0, andDust = step(0.992, andH1(floor(andPw * 2600.0))) * (1.0 - smoothstep(0.0003, 0.001, andFp));
#if defined(AND_V10) && defined(AND_SHELL)
    andDust *= 1.0 - uPaneCut;      // v11 jaw10 jawdecide2: (the dust on the glass was never lit before: under the decision's red lamp it stood as red points in the black pane) none where a shot cuts the lamps' images from the pane
#endif
    andAlb = mix(andAlb, vec3(0.0035, 0.004, 0.0052) + 0.03 * andDust, andGlass);
    andRgh = mix(andRgh, 0.03 + 0.045 * andSmear + 0.035 * andScrt + 0.3 * andDust, andGlass); andF0 = mix(0.04, 0.085, max(andGlass, andLens));
    // LED eyes behind the glass: look them up where the refracted view ray meets the emitter plane
    vec3 andV = normalize(vViewPosition), andNg = normalize(vNormal), andVt = andV - andNg * dot(andV, andNg);
    float andA11 = dot(andTx, andTx), andA12 = dot(andTx, andTy), andA22 = dot(andTy, andTy), andDet = andA11 * andA22 - andA12 * andA12;
    vec2 andAB = andDet > 1e-24 ? vec2(andA22 * dot(andVt, andTx) - andA12 * dot(andVt, andTy), andA11 * dot(andVt, andTy) - andA12 * dot(andVt, andTx)) / andDet : vec2(0.0);
    vec3 andVtB = andAB.x * andDPx + andAB.y * andDPy;                               // the tangential view direction, in bind space
    vec3 andQ = andP - andVtB * (uEyeGeo.w / (1.5 * sqrt(1.0 - min(dot(andVtB, andVtB), 0.98) / 2.25)));
    #ifndef AND_V10
    if (andGlass > 0.0) { float andGlow, andLit = andEyes0(andQ.xy, andFp, andGlow);
      vec3 andLed = max(mix(vec3(dot(uEyeCol, vec3(0.2126, 0.7152, 0.0722))), uEyeCol, 1.35), 0.0);      // emitters are purer than the swatch: keeps the hue through the tone curve
      andEmis = andLed * ((andLit * 3.0 + andGlow * 1.7) * uBrightness * andFlick(uAndTime) * mix(0.2, 1.0, smoothstep(0.0, 0.3, uEyeOpen)) * andGlass); }
    #else
    #ifdef AND_SCREEN
      andPane = andGlass;
    #endif
    if (andGlass > 0.0) { float andGlow, andHeat, andEd; vec2 andQe = andQ.xy;
      if (uEyeMode > 0.5) { vec3 andVb = normalize(vAndCam - andP); andQe = (andP - andVb * (max(andP.z - uEyeBarZ, 0.0) / max(andVb.z, 0.25))).xy; }      // the bar: a flat strip of emitters set back inside the helmet (a straight line from any side), seen through the pane
      float andLit = andEyes(andQe, andFp, andGlow, andHeat, andEd);
      vec3 andLed = max(mix(vec3(dot(uEyeCol, vec3(0.2126, 0.7152, 0.0722))), uEyeCol, 1.35), 0.0);
      andEmis = andLed * ((andLit * 3.0 + andGlow * 1.7) * uBrightness * andFlick(uAndTime) * mix(0.2, 1.0, smoothstep(0.0, 0.3, uEyeOpen)) * andGlass);
      if (andHeat > 0.0) { float andEm = max(andEmis.r, max(andEmis.g, andEmis.b)); andEmis += (vec3(andEm) - andEmis) * (0.85 * andHeat * andLit * 3.0 / max(andLit * 3.0 + andGlow * 1.7, 1e-5)); }      // a hot emitter runs towards white
      if (uVisText > 0.0) andVis = andVisText(andP, andEd, andFp, andSmear, andDust, andDv - andRim - 0.0011) * andGlass; }      // words in the visor
    #endif
    // v11 r2 tags: the name band: black glass set into the shell, the name lit behind it (src/char/namemark.js)
${NAME_SURFACE}
  #else
    // crowd: no noise, no relief; tone and age vary per unit
    andAlb = uAndShell * mix(vec3(1.0), vec3(1.0, 0.92, 0.72), clamp(0.14 + 0.4 * (andId - 0.5) + 0.6 * andCav + 0.6 * (andSd.y - 0.5), 0.0, 1.0) * uAndWear.x) * (0.86 + 0.14 * andSd.x);
    andAlb = mix(andAlb, uAndGrime, clamp(andCav * sqrt(andCav) * 0.9 - 0.04, 0.0, 1.0) * uAndWear.y * 0.75);
    andAlb = mix(andAlb, vec3(0.16, 0.135, 0.105), 0.4 * smoothstep(0.42, 0.02, andP.y) * uAndWear.y);
    andAlb = mix(andAlb, vec3(0.060, 0.064, 0.072), max(andTrim(andP, andAA), andAcc));
    andRgh = 0.40 + 0.3 * andCav;
    // v11 crowd4: A LITTLE VARIETY at mid distance (the crowd unit is the film's most repeated object). About one unit in four has a SCUFFED SHOULDER: a dulled,
    //   greyed patch on the top and back of one shoulder (which one by its seed), broken up by one octave of noise that sticks to the body. Texture-free.
    { float andWho = fract(andSd.x * 7.31 + andSd.z * 3.17); if (andWho < 0.27) { float andSx = andSd.y < 0.5 ? -1.0 : 1.0; vec3 andQs = andP - vec3(andSx * 0.185, 1.455, -0.035);
        float andSc = (1.0 - smoothstep(0.045, 0.105, length(andQs * vec3(1.0, 1.25, 0.9)))) * smoothstep(0.30, 0.62, andN3(andP * 70.0 + andSd.xyz * 9.0)) * (0.55 + 0.45 * andWho / 0.27);
        andAlb = mix(andAlb, vec3(0.20, 0.19, 0.175), 0.55 * andSc); andRgh = mix(andRgh, 0.78, andSc); } }
    /* v11 crowd7: THE FAR UNIT READS AS A PERSON AT TEN PIXELS (the cheap look; the near crowd has the four's own shell). Three marks that survive where a head is ten
       pixels high: dark SHOULDER CAPS (the joint's colour over the top of each shoulder: two dark points either side of the head, so a back has shoulders); a dark
       BAND ROUND THE HELMET at the visor's height, all the way round (the visor's line carried to the back: a helmet, not a ball), widened where it would be thinner
       than a pixel and weaker at mid distance; and the CROWN a fifth paler, where the board's light lands. No light, no texture. */
    { float andFar = smoothstep(0.004, 0.012, andFp);
      float andShc = smoothstep(0.135, 0.165, abs(andP.x)) * smoothstep(1.375, 1.40, andP.y) * (1.0 - smoothstep(1.50, 1.53, andP.y));
      andAlb = mix(andAlb, vec3(0.085, 0.09, 0.10), 0.8 * andShc); andRgh = mix(andRgh, 0.6, andShc);
      float andBw = max(0.013, 1.6 * andFp), andBd = (1.0 - smoothstep(andBw, andBw + 0.005 + andFp, abs(andP.y - 1.668))) * step(1.6, andP.y);
      andAlb = mix(andAlb, vec3(0.03, 0.033, 0.04), andBd * 0.9 * andFar);      /* v11 crowd8: (far only: the director liked the near backs of x_held_glass and g12_third without it) */
      andAlb *= 1.0 + 0.22 * smoothstep(1.72, 1.78, andP.y); }
    vec3 andDc = andDecals(andP, andN, andSd) * (1.0 - andIn);
    andAlb = mix(andAlb, uAndPaint, andDc.x * 0.9);
    andAlb = mix(andAlb, vec3(0.012), andIn); andRgh = mix(andRgh, 0.5, andIn);
    andAlb = mix(andAlb, vec3(0.004), andGlass); andRgh = mix(andRgh, 0.09, andGlass); andF0 = mix(0.04, 0.085, andGlass);
    // standby: two dim dots breathing out of phase from unit to unit
    vec2 andE = vec2(abs(andP.x) - uEyeGeo.x, andP.y - uEyeGeo.y);
    float andBreath = 0.6 + 0.4 * sin(uAndTime * (0.7 + 0.8 * andSd.z) + 6.2832 * andSd.x);
    andEmis = uCrowdEye[int(min(andSd.w * 4.0, 3.0))] * ((1.0 - smoothstep(0.45, 1.0, length(andE) / uEyeGeo.z)) * 2.4 * uBrightness * andBreath * andGlass);
    // v11 next hall4r9: THE BAR EYE FOR A CROWD (uCrowdBar.w 1; 0 = the two dots, as every crowd had): one straight bar across the visor at the overseer's own place
    // v11 next hall4r9: and length (uCrowdBar), steady, in the crowd's first eye colour: the galleries' watchers (film.js) are the black unit
    if (uCrowdBar.w > 0.5) { vec2 andBr = vec2(andP.x, andP.y - uCrowdBar.z); andEmis = uCrowdEye[0] * ((1.0 - smoothstep(0.7, 1.5, abs(andBr.y) / max(uCrowdBar.y, 1e-4))) * (1.0 - smoothstep(0.9, 1.0, abs(andBr.x) / max(uCrowdBar.x, 1e-4))) * 3.0 * uBrightness * andGlass); }      // v11 next hall4r9:
  #endif
  #if defined(AND_CROWD) || defined(AND_NEAR)
    /* v11 crowd5: THE BACK CARRIES THE DESIGN (a stranger at cut 1:36: "flat grey mannequins with no eyes": from behind there are none). A SPINE: a dark channel down
       the middle of the back, from under the number to the waist, with five small cold status cells in it; how many are lit is the unit's own (two to five), the top
       one breathes. Dim (a third of a standby eye), on the trunk only, never on the head. Fades where the channel is thinner than a pixel. */
    { float andBk = step(andP.z, -0.03) * smoothstep(0.25, 0.6, -andN.z); if (andBk > 0.0) { float andSy = (andP.y - 1.055) / 0.275, andSw = 0.0055;
        float andCh = (1.0 - smoothstep(andSw, andSw + 0.0018 + andFp, abs(andP.x))) * step(0.0, andSy) * step(andSy, 1.0) * andBk * (andSw / (andSw + andFp));
        andAlb = mix(andAlb, vec3(0.022, 0.024, 0.028), andCh); andRgh = mix(andRgh, 0.28, andCh);
        float andCi = floor(andSy * 5.0), andCf = fract(andSy * 5.0), andLitN = 2.0 + floor(andSd.z * 3.999);
        float andCell = step(0.22, andCf) * step(andCf, 0.78) * (1.0 - smoothstep(0.0022, 0.0034 + andFp, abs(andP.x))) * step(5.0 - andLitN, andCi + 0.5);
        andAlb = mix(andAlb, vec3(0.74, 0.80, 0.88), andCell * andCh * uSpineGain); } }      /* v11 crowd7: (the cells are PALE PAINT now, not light: they were emissive, and 'no bright mark behind a head' cannot be promised of 444 small lamps; paint is lit by the hall or not at all) */
  #endif
#endif
#ifdef AND_JOINT
  #ifdef AND_HERO
    vec3 andPw = andP + andSd.xyz * 7.0;
    float andLo = andFbm(andPw * 9.0), andHi = andN3(andPw * 300.0), andWf = 1.0 - smoothstep(0.0005, 0.0016, andFp);
    const float andPitch = 0.0015;
    andH0 = andWeave(andP, andN, andPitch); andHx = andWeave(andP + andDPx, andN, andPitch); andHy = andWeave(andP + andDPy, andN, andPitch);
    float andThread = mix(0.5, andH0, andWf); andH0 *= 0.00011 * andWf; andHx *= 0.00011 * andWf; andHy *= 0.00011 * andWf;
    // the boots are ribbed bellows: rings round the limb's axis (x along the arms of the bind pose, y elsewhere)
    vec3 andAxis = abs(andP.x) > 0.13 && andP.y > 1.33 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0); float andRf = 1.0 - smoothstep(0.0014, 0.0045, andFp);
    float andR0 = andRib(dot(andP, andAxis)), andRx = andRib(dot(andP + andDPx, andAxis)), andRy = andRib(dot(andP + andDPy, andAxis));
    andH0 += 0.0005 * andRf * andR0; andHx += 0.0005 * andRf * andRx; andHy += 0.0005 * andRf * andRy;
    float andDustJ = clamp(0.25 * andLo + 0.55 * andCav * (0.5 + andLo) + 0.2 * smoothstep(0.3, 0.9, andN.y), 0.0, 1.0) * uAndWear.y;      // pale dust settles in the weave
    andAlb = uAndJoint * (0.55 + 0.9 * andThread) * (0.9 + 0.2 * andHi) * mix(1.0, 0.55 + 0.6 * andR0, andRf);
    andDustJ = clamp(andDustJ + 0.35 * (1.0 - andR0) * andRf * uAndWear.y, 0.0, 1.0);                             // dust lies in the folds
    andAlb = mix(andAlb, vec3(0.085, 0.080, 0.072), andDustJ * (0.35 + 0.65 * (1.0 - andThread)));
    andRgh = 0.58 + 0.16 * andLo + 0.2 * andDustJ - 0.10 * andThread;
  #else
    andAlb = uAndJoint * (0.8 + 0.4 * andSd.x); andRgh = 0.62;
    /* v11 crowd5: (the crowd's joints were one flat black: at mid distance they are ribbed bellows now, 2.2 cm a rib, seen in what they reflect; gone where a rib is under a pixel) */
    { vec3 andAx = abs(andP.x) > 0.13 && andP.y > 1.33 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0); float andRb = 0.5 + 0.5 * cos(dot(andP, andAx) * 285.6), andRfd = 1.0 - smoothstep(0.004, 0.012, andFp); andRgh = mix(andRgh, 0.34 + 0.42 * andRb, andRfd); andAlb *= mix(1.0, 0.7 + 0.9 * andRb, andRfd); }
    // painted collar round the neck ball with its status light, front and nape
    vec3 andC = andP - vec3(${XB.neck[0]}, ${XB.neck[1]}, ${XB.neck[2]});
    if (dot(andC, andC) < 0.0035) { float andBand = 1.0 - smoothstep(uCollar.y * 0.8, uCollar.y, abs(andP.y - uCollar.x));
      andAlb = mix(andAlb, vec3(0.30, 0.31, 0.33), andBand); andRgh = mix(andRgh, 0.35, andBand);
      float andLed = andBand * smoothstep(0.93, 0.97, abs(normalize(andC.xz).y)) ;
      andEmis = vec3(1.0, 0.50, 0.10) * (andLed * uCollar.z * (0.75 + 0.25 * sin(uCollar.w + 6.2832 * andSd.z)) * (fract(andSd.y * 13.7 + andSd.x * 5.1) < 0.14 ? 0.22 : 0.8 + 0.3 * andSd.w)); }      // v11 crowd4: (one unit in seven has a status lamp that is nearly out; the others each a little their own level)
  #endif
#endif
diffuseColor.rgb = andAlb; roughnessFactor = clamp(andRgh, 0.03, 1.0); metalnessFactor = andMetal;
`;
// after <normal_fragment_maps>: the relief, and the pane's own gentler curvature
const FRAG_NORMAL = /* glsl */`
#ifdef AND_HERO
  normal = andBump(normal, andH0, andHx, andHy);
  #ifdef AND_SHELL
    if (andGlass > 0.0 && uVisor.w > 0.0) {      // the pane is flatter than the helmet round it: turn the normal towards the face axis (it mirrors a larger image)
      vec3 andNt = normalize(vec3(andN.x * (1.0 - uVisor.w), andN.y, andN.z)) - andN;
      float andB11 = dot(andDPx, andDPx), andB12 = dot(andDPx, andDPy), andB22 = dot(andDPy, andDPy), andBd = andB11 * andB22 - andB12 * andB12;
      vec2 andK = andBd > 1e-24 ? vec2(andB22 * dot(andNt, andDPx) - andB12 * dot(andNt, andDPy), andB11 * dot(andNt, andDPy) - andB12 * dot(andNt, andDPx)) / andBd : vec2(0.0);
      normal = normalize(normal + andGlass * (andK.x * andTx + andK.y * andTy));
    }
  #endif
#endif
`;
const FRAG_COATNORMAL = /* glsl */`
#ifdef USE_CLEARCOAT
  clearcoatNormal = normal;
#endif
`;
// v11 hallfix: the board is a THREE.RectAreaLight, and in the visor's glass its highlight is the board's own mirror image: a sharp white block the size of an eye,
// which slid over an eye each time a face came round to the board (the watcher, of h2_pair and h2_sit_plate). A shot may turn that image down ON THE GLASS ALONE
// (uVisCut; the shell, the light the board throws and every other lamp's glint are untouched). Set before main(): the lamp's own routine is wrapped, as
// src/world/reflectfloor.js wraps it for the floor.
const AND_AREA = /* glsl */`
uniform float uVisCut; float andAreaK = 1.0;
#if NUM_RECT_AREA_LIGHTS > 0
void andRectArea(const in RectAreaLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
  vec3 s0 = r.directSpecular; RE_Direct_RectArea_Physical(l, p, n, v, cn, m, r); r.directSpecular = mix(s0, r.directSpecular, andAreaK); }
#undef RE_Direct_RectArea
#define RE_Direct_RectArea andRectArea
#endif
`;
// after <lights_physical_fragment>
const FRAG_MATERIAL = /* glsl */`
material.specularColor = mix(vec3(andF0), diffuseColor.rgb, metalnessFactor);
#ifdef USE_CLEARCOAT
  material.clearcoat = clamp(andCoat, 0.0, 1.0); material.clearcoatRoughness = min(max(andCoatR, 0.0525) + geometryRoughness, 1.0);
#endif
`;
// after <lights_fragment_end>: the terminal's light and mirror image, then occlusion from the bake
const FRAG_LIGHT = /* glsl */`
float andAo = 1.0 - andOcc, andContact = mix(1.0, smoothstep(0.0, 0.45, andAo), 0.75);      // deep gaps also lose direct light: the shadow maps cannot resolve them
#ifdef AND_SCREEN
  if (uScrP.x > 0.0) {
    reflectedLight.directDiffuse += andScrDiffuse(geometryPosition, geometryNormal) * material.diffuseColor * andAo;
    #ifdef AND_SHELL
      #ifdef USE_CLEARCOAT
        if (material.clearcoat > 0.02) clearcoatSpecularDirect += andScrSpec(geometryPosition, geometryClearcoatNormal, geometryViewDir, material.clearcoatRoughness, material.clearcoatF0);
      #endif
      #ifdef AND_V10
        if (andGlass > 0.02) reflectedLight.directSpecular += andScrSpec(geometryPosition, geometryNormal, geometryViewDir, material.roughness, material.specularColor) * (andGlass * (1.0 - uVisGlint * uVisText));      // the words stand in for the terminal's own small mirror image
      #else
        if (andGlass > 0.02) reflectedLight.directSpecular += andScrSpec(geometryPosition, geometryNormal, geometryViewDir, material.roughness, material.specularColor) * andGlass;
      #endif
    #endif
  }
#endif
reflectedLight.directDiffuse *= andContact; reflectedLight.directSpecular *= andContact;
reflectedLight.indirectDiffuse *= andAo;
reflectedLight.indirectSpecular *= saturate(pow(saturate(dot(geometryNormal, geometryViewDir)) + andAo, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + andAo);
#ifdef USE_CLEARCOAT
  clearcoatSpecularDirect *= andContact; clearcoatSpecularIndirect *= andAo;
#endif
#ifdef USE_SHEEN
  sheenSpecularDirect *= andContact; sheenSpecularIndirect *= andAo;
#endif
`;
const FRAG_EMISSIVE = /* glsl */`
totalEmissiveRadiance += andEmis * (1.0 - 0.9 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 5.0));
#ifdef AND_V10
  if (uVisText > 0.0) totalEmissiveRadiance += andVis * smoothstep(0.22, 0.62, saturate(dot(normal, normalize(vViewPosition))));      // the words fade where the glass turns away
#endif
`;

// ------------------------------------------------------------------------------------------------------------------------------
// Uniforms, materials, the patch
// ------------------------------------------------------------------------------------------------------------------------------
const IDENTITIES = ['#3aa0ff', '#e0a070', '#7de0b0', '#a58bff'];      // GLM 5.4 blue, GLM 5.3 tan, Kimi mint, DeepSeek violet
const toColor = c => (c && c.isColor ? c.clone() : new THREE.Color(c));
const toV3 = v => (v && v.isVector3 ? v : new THREE.Vector3().fromArray(v));
let blackTexture = null;
const black = () => blackTexture || (blackTexture = Object.assign(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1), { needsUpdate: true }));
let whiteTexture = null;
const white = () => whiteTexture || (whiteTexture = Object.assign(new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), { needsUpdate: true }));

/** The shared uniform block of one android (or of one crowd). Keys are the GLSL names. */
export function createAndroidUniforms(o = {}) {
  const seed = o.seed ?? 1, U = {
    uAndTime: { value: 0 }, uAndJit: { value: new THREE.Vector2() }, uAndSeed: { value: new THREE.Vector4(hashI(seed * 4 + 1), hashI(seed * 4 + 2), hashI(seed * 4 + 3), hashI(seed * 4 + 4)) },
    uAndShell: { value: new THREE.Color(0.70, 0.695, 0.675) }, uAndJoint: { value: new THREE.Color(0.030, 0.032, 0.036) },
    uAndGrime: { value: new THREE.Color(0.075, 0.060, 0.044) }, uAndPaint: { value: new THREE.Color(0.036, 0.040, 0.048) },
    uAndWear: { value: new THREE.Vector4(1, 1, 1, 1) },                // yellowing, grime, scratches and scuffs, chips: 0 = factory new, 1 = years in service
    uEyeCol: { value: toColor(o.identity ?? IDENTITIES[0]) }, uEyeOpen: { value: 1 }, uSquint: { value: 0 }, uRoundness: { value: 0.82 }, uBrightness: { value: o.crowd ? 0.5 : 1 }, uFlicker: { value: 0 },
    uEyeLook: { value: new THREE.Vector2() }, uEyeLid: { value: new THREE.Vector2() }, uEyeGeo: { value: new THREE.Vector4(0.0315, 1.660, 0.0108, 0.0055) },
    uVisor: { value: new THREE.Vector4(1.729, 1.6125, 0.0030, 0.6) }, uCollar: { value: new THREE.Vector4(1.5185, 0.0045, 5, 0) }, uSpineGain: { value: 1 },
    uAndDecal: { value: decalAtlas(o.marks === 'overseer' ? 'overseer' : 'halden') }, uDcO: { value: [] }, uDcT: { value: [] }, uDcB: { value: [] }, uDcN: { value: [] }, uDcA: { value: [] }, uDcK: { value: [] }, uGlyph: { value: new Float32Array(32) }, uFast: { value: FASTENERS.map(() => new THREE.Vector4(0, -9, 0, 0.002)) },
    uCrowdEye: { value: IDENTITIES.map(toColor) }, uCrowdBar: { value: new THREE.Vector4(0.040, 0.006, 1.690, 0) },      // v11 next hall4r9: (the overseer's bar: uEyeBar.x, twice uEyeBar.y, uEyeGeo.y + uEyeBar.z; off)
    uScrTex: { value: black() }, uScrC: { value: new THREE.Vector3() }, uScrR: { value: new THREE.Vector3(1, 0, 0) }, uScrU: { value: new THREE.Vector3(0, 1, 0) },
    uScrP: { value: new THREE.Vector4(0, 0, 256, 1) }, uScrTint: { value: new THREE.Vector4(1, 1, 1, 1) },
    uStatus: { value: new THREE.Vector4(0, 6, 0, 0) },                // collar ring: pulse phase, gain
    uStatusCol: { value: new THREE.Color(1.0, 0.47, 0.09) },          // collar ring: colour of its status light (amber)
    // v10: expression channels of the LED eyes (all 0 = the eyes as they were), the bar eye, the finish and trim of the shell
    uEyeSmile: { value: 0 }, uEyePuzzle: { value: 0 }, uEyeShock: { value: 0 }, uEyeDistress: { value: 0 }, uEyeSmirk: { value: 0 }, uEyeTear: { value: 0 }, uEyeResolve: { value: 0 }, uEyeMode: { value: 0 },
    // v11 block: gain of its left and of its right eye
    uEyeGain: { value: new THREE.Vector2(1, 1) },
    // v11 r2 easy: the wink of its left and of its right eye
    uEyeWink: { value: new THREE.Vector2(0, 0) },
    // v11 r3 fight: brimming, and how far the one tear a scene lets fall has run (-1 = none)
    uEyeBrim: { value: 0 }, uEyeTearPh: { value: -1 },
    // v11 owner10 tear: the tear that runs down the glass: how far it has run (-1 = none), metres it runs, which eye (+1 its left), level
    uEyeTearRun: { value: new THREE.Vector4(-1, 0.034, 1, 1) },
    uEyeBar: { value: new THREE.Vector4(0.040, 0.0030, 0.030, 0.55) }, uEyeBarZ: { value: 0.104 },
    uAndFin: { value: new THREE.Vector3(0, 1, 0) }, uAndTrim: { value: new THREE.Color(0.060, 0.064, 0.072) },
    // v10: words in the visor (look.setVisorText)
    uVisTex: { value: black() }, uVisText: { value: 0 }, uVisScroll: { value: 0 }, uVisPhrase: { value: 1 }, uVisMirror: { value: 0 }, uVisGlint: { value: 0.85 }, uScrGlint: { value: 1 }, uCoatGlint: { value: 1 },
    uVisB: { value: new THREE.Vector4(0.090, 0.118, 0.30, 0) }, uVisC: { value: new THREE.Vector4(0.1875, 17, 0.1875, 0.046875) }, uVisD: { value: new THREE.Vector4(0.25, 0.2, 0.42, 1.25) },
    uVisE: { value: new THREE.Vector4(1.68, 0.02, 0.05, 0.05) }, uVisF: { value: new THREE.Vector4(0.7, 0.35, 1.2, 0) }, uVisW: { value: new THREE.Vector4(0, 4.5, 13, 2048) }, uVisQ: { value: new THREE.Vector3(100, 60, 100) },
    uVisP0: { value: new THREE.Vector3(0, 1.699, 0.12) }, uVisN0: { value: new THREE.Vector3(0, 0, 1) }, uVisV0: { value: new THREE.Vector3(0, 0.695, 0.719) },
    uVisTint: { value: new THREE.Color(1.0, 0.45, 0.11) }, uVisHot: { value: new THREE.Color(1.0, 0.52, 0.15) }, uVisCamW: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
  // v11 r2 tags: the name band's uniforms (all off until attachNameMark places it)
  Object.assign(U, nameMarkUniforms());
  // v11 hallfix: how much of a rectangular lamp's own mirror image the visor's glass loses (0 = none, as ever .. 1 = all of it): look.raw.uVisCut, set for every shot by src/film/lighting.js from its row's `visCut`
  U.uVisCut = { value: 0 };
  U.uPaneCut = { value: 0 };      // v11 owner21 fixa: (as uVisCut, for every punctual lamp: see FRAG_PARS andDirect)
  for (let i = 0; i < ND; i++) { U.uDcO.value.push(new THREE.Vector3(0, -9, 0)); U.uDcT.value.push(new THREE.Vector3(1, 0, 0)); U.uDcB.value.push(new THREE.Vector3(0, 1, 0)); U.uDcN.value.push(new THREE.Vector3(0, 0, 1)); U.uDcA.value.push(new THREE.Vector4()); U.uDcK.value.push(new THREE.Vector4()); }
  setSerial(U, o.serial ?? 'RC-1122-B', o.unit); setName(U, o.name);
  if (BODY) placeDecals(U, BODY);
  return U;
}
/** The name on the tag (up to 15 characters, centred); '' = no tag. */
function setName(U, name) { const n = String(name || '').toUpperCase().slice(0, 15), pad = 15 - n.length, s = ' '.repeat(Math.floor(pad / 2)) + n + ' '.repeat(Math.ceil(pad / 2)), g = U.uGlyph.value; U.__name = n; for (let i = 0; i < 15; i++) g[16 + i] = glyphIndex(s[i]); }
function setSerial(U, serial, unit) {
  const g = U.uGlyph.value, s = String(serial).toUpperCase().padEnd(9, ' ').slice(0, 9), u = String(unit ?? (s.match(/\d{4}/) || ['0000'])[0]).padStart(4, '0').slice(-4);
  for (let i = 0; i < 9; i++) g[i] = glyphIndex(s[i]); for (let i = 0; i < 4; i++) g[10 + i] = glyphIndex(u[i]);
}
function placeDecals(U, body) {
  if (!body.decals) body.decals = DECALS.map(d => {
    const hit = surfaceAt(body, d.ray[0], d.ray[1]); if (!hit) return null;
    const n = hit.normal, t = d.right ? new THREE.Vector3(...d.right).addScaledVector(n, -n.dot(new THREE.Vector3(...d.right))).normalize() : new THREE.Vector3(0, 1, 0).cross(n).normalize(), b = n.clone().cross(t).normalize(), S = ATLAS.size, r = d.rect || (d.kind === 0 ? ATLAS.block : ATLAS.label);
    return { o: hit.point, t: t.divideScalar(d.half[0]), b: b.divideScalar(d.half[1]), n, a: new THREE.Vector4(r[0] / S, r[1] / S, r[2] / S, r[3] / S), k: new THREE.Vector4(d.kind === 1 ? 1 : d.kind === 3 ? 3 : 0, d.glyphs || 0, d.at || 0, d.half[0] / d.half[1]) }; });
  if (!body.fasteners) body.fasteners = FASTENERS.map(([o, d, r]) => { const hit = surfaceAt(body, o, d); return hit ? new THREE.Vector4(hit.point.x, hit.point.y, hit.point.z, r) : new THREE.Vector4(0, -9, 0, r); });
  body.fasteners.forEach((f, i) => U.uFast.value[i].copy(f));
  body.decals.forEach((d, i) => { if (!d) return; if (DECALS[i].kind === 3 && !U.__name) { U.uDcO.value[i].set(0, -9, 0); return; } U.uDcO.value[i].copy(d.o); U.uDcT.value[i].copy(d.t); U.uDcB.value[i].copy(d.b); U.uDcN.value[i].copy(d.n); U.uDcA.value[i].copy(d.a); U.uDcK.value[i].copy(d.k); });
}

/** Cache key for a patched material: three.js shares programs between materials with equal keys. */
export function androidProgramKey(kind, opts = {}) { return `android:${kind}:${opts.crowd ? 'crowd' : 'hero'}:${opts.screen ?? (opts.crowd ? 'none' : 'world')}${opts.v10 ? ':v10' : ''}`; }

/** Apply the look inside a material's onBeforeCompile. kind: 'shell' | 'joint'. opts: { crowd, uniforms, screen: 'world' | 'local' | false }. */
export function patchAndroidMaterial(material, shader, kind = 'shell', opts = {}) {
  const crowd = !!opts.crowd, U = opts.uniforms || (material.userData.androidUniforms ||= createAndroidUniforms(opts));
  const screen = opts.screen ?? (crowd ? false : 'world');
  Object.assign(shader.uniforms, U);
  const crowdSeed = crowd && /varying\s+vec4\s+vSeed\s*;/.test(shader.fragmentShader), ownSeed = crowd && !crowdSeed;
  if (ownSeed && /attribute\s+\w+\s+aSeed\s*;/.test(shader.vertexShader)) console.warn('patchAndroidMaterial: aSeed is already declared but no varying vec4 vSeed reaches the fragment stage');
  const defs = [kind === 'joint' ? '#define AND_JOINT' : '#define AND_SHELL', crowd ? '#define AND_CROWD' : '#define AND_HERO', !crowd && opts.v10 && kind !== 'joint' ? '#define AND_V10' : '', `#define AND_DECALS ${crowd ? 2 : ND}`,
    ownSeed ? '#define AND_OWN_SEED' : '', `#define AND_SEED ${crowd ? (crowdSeed ? 'vSeed' : 'vAndSeed') : opts.nearCrowd ? 'vSeed' : 'uAndSeed'}`, opts.nearCrowd ? '#define AND_NEAR' : '' /* v11 crowd5: (the near crowd: the hero's program, but every unit its own seed and number: src/char/crowd.js gives vSeed) */,
    screen ? '#define AND_SCREEN' : '', screen === 'local' ? '#define AND_SCREEN_LOCAL' : ''].filter(Boolean).join('\n') + '\n';
  const rep = (src, at, add) => { if (!src.includes(at)) console.warn('patchAndroidMaterial: shader has no ' + at); return src.replace(at, at + '\n' + add); };
  let vs = shader.vertexShader, fs = shader.fragmentShader;
  vs = rep(vs, '#include <common>', defs + VERT_PARS); vs = rep(vs, '#include <begin_vertex>', VERT_BEGIN); vs = rep(vs, '#include <project_vertex>', VERT_PROJECT);
  fs = fs.replace('void main() {', defs + FRAG_PARS + '\nvoid main() {');
  // v11 hallfix: (AND_AREA, above: the board's mirror image in the visor's glass)
  fs = fs.replace('void main() {', AND_AREA + '\nvoid main() {'); fs = rep(fs, '#include <lights_physical_fragment>', 'andAreaK = 1.0 - uVisCut * andGlass;\n#if defined(AND_V10) && defined(AND_SHELL)\n  andPaneK = 1.0 - uPaneCut * andGlass;      // v11 owner21 fixa:\n#endif');
  fs = rep(fs, '#include <metalnessmap_fragment>', FRAG_SURFACE); fs = rep(fs, '#include <normal_fragment_maps>', FRAG_NORMAL); fs = rep(fs, '#include <clearcoat_normal_fragment_begin>', FRAG_COATNORMAL);
  fs = rep(fs, '#include <lights_physical_fragment>', FRAG_MATERIAL); fs = rep(fs, '#include <lights_fragment_end>', FRAG_LIGHT); fs = rep(fs, '#include <emissivemap_fragment>', FRAG_EMISSIVE);
  shader.vertexShader = vs; shader.fragmentShader = fs;
  return U;
}

/** A ready material for one part of the android. Hero: MeshPhysicalMaterial (clearcoat / sheen). Crowd: MeshStandardMaterial. */
export function androidMaterial(kind, opts = {}) {
  const crowd = !!opts.crowd, joint = kind === 'joint';
  const m = crowd ? new THREE.MeshStandardMaterial({ roughness: joint ? 0.62 : 0.42, metalness: 0 })
    : joint ? new THREE.MeshPhysicalMaterial({ roughness: 0.62, metalness: 0, sheen: 0.55, sheenRoughness: 0.5, sheenColor: new THREE.Color(0.16, 0.17, 0.19) })
      : new THREE.MeshPhysicalMaterial({ roughness: 0.38, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.14, ior: 1.5 });
  m.name = `android_${kind}${crowd ? '_crowd' : ''}`; m.side = THREE.FrontSide;
  // (the hero's shell has two programs: the old one, and the one with the v10 eyes, the words in the visor and the bar eye; m.userData.v10 says which, look.sync() sets it)
  if (!opts.unpatched) { m.onBeforeCompile = shader => patchAndroidMaterial(m, shader, kind, { ...opts, v10: !!m.userData.v10 }); m.customProgramCacheKey = () => androidProgramKey(kind, { ...opts, v10: !!m.userData.v10 }); }
  return m;
}

// ------------------------------------------------------------------------------------------------------------------------------
// The collar: a brushed steel band seated on the lower half of the neck ball, with an amber status light in front and at the nape
// ------------------------------------------------------------------------------------------------------------------------------
function makeCollar(U) {
  const [cx, cy, cz, R] = XB.neck, y = 1.5185, phi = Math.asin((cy - y) / R), cs = Math.cos(phi), sn = Math.sin(phi);      // the band is tangent to the ball here
  const prof = [[-0.0042, 0.0012], [-0.0034, 0.0006], [0.0034, 0.0006], [0.0042, 0.0012], [0.0042, 0.0031], [0.0035, 0.0038], [-0.0035, 0.0038], [-0.0042, 0.0031], [-0.0042, 0.0012]];      // (along the ball, out from it)
  const pts = prof.map(([u, v]) => new THREE.Vector2(R * cs + u * sn + v * cs, -R * sn + u * cs - v * sn));
  const geo = new THREE.LatheGeometry(pts, 128);
  const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.42, 0.43, 0.45), metalness: 1, roughness: 0.3, anisotropy: 0.6, anisotropyRotation: Math.PI / 2 });
  mat.name = 'android_collar';
  mat.onBeforeCompile = shader => {
    shader.uniforms.uStatus = U.uStatus; shader.uniforms.uAndTime = U.uAndTime; shader.uniforms.uStatusCol = U.uStatusCol;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vColP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvColP = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      varying vec3 vColP; uniform vec4 uStatus; uniform vec3 uStatusCol;
      float colH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`)
      .replace('#include <metalnessmap_fragment>', /* glsl */`#include <metalnessmap_fragment>
      float colA = atan(vColP.x, vColP.z), colR = length(vColP.xz), colS = colA * colR;                 // arc length round the band
      float colBrush = colH(vec2(floor(vColP.y * 9000.0), floor(colA * 40.0)));                        // brushing: fine rings of varying polish
      roughnessFactor = clamp(roughnessFactor + 0.16 * (colBrush - 0.5), 0.12, 1.0);
      vec2 colL = vec2(min(abs(colS - 0.024), ${(Math.PI * R).toFixed(4)} - abs(colS)), vColP.y - ${(-R * sn).toFixed(5)} - 0.0005);      // status windows: front-left and nape
      float colD = length(vec2(max(abs(colL.x) - 0.0032, 0.0), colL.y)) - 0.0013;
      float colWin = 1.0 - smoothstep(-0.0002, 0.0002, colD), colBez = (1.0 - smoothstep(0.0003, 0.0007, colD)) * (1.0 - colWin);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), colBez + colWin); metalnessFactor *= 1.0 - colBez - colWin; roughnessFactor = mix(roughnessFactor, 0.25, colWin);`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
      totalEmissiveRadiance += uStatusCol * (colWin * uStatus.y * (0.72 + 0.28 * sin(uStatus.x)) * (0.75 + 0.25 * smoothstep(0.0013, 0.0, -colD)));`);
  };
  mat.customProgramCacheKey = () => 'android:collar';
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'android_collar'; mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.bind = new THREE.Matrix4().makeTranslation(cx, cy, cz);      // lathe axis through the ball centre
  return mesh;
}

/** Natural blinking, a pure function of time: 1 open .. 0 closed. A blink about every 3.4 s at jittered times, one in five doubled; 70 ms to close, 140 ms to open. */
export function androidBlink(t, seed = 0) {
  const T = 3.4, k0 = Math.floor(t / T); let open = 1;
  for (let k = k0 - 1; k <= k0 + 1; k++) {
    const t0 = (k + 0.15 + 0.7 * hashI(k * 131 + seed * 7919 + 5)) * T, n = hashI(k * 57 + seed * 104729 + 11) < 0.2 ? 2 : 1;
    for (let j = 0; j < n; j++) { const x = t - t0 - j * 0.3; if (x <= 0 || x >= 0.24) continue; const c = x < 0.07 ? x / 0.07 : x < 0.10 ? 1 : 1 - (x - 0.10) / 0.14; open = Math.min(open, 1 - c * c * (3 - 2 * c)); }
  }
  return open;
}

function screenInto(U, texture, centre, halfRight, halfUp, intensity = 1, { tint = 0xffffff, diffuse = 1, mirror = texture ? 1 : 0.3 } = {}) {
  const img = texture && texture.image, size = img ? Math.max(img.width || 1, img.height || 1) : 1, mips = texture && (texture.generateMipmaps || (texture.mipmaps && texture.mipmaps.length > 1));
  U.uScrTex.value = texture || white(); U.uScrC.value.copy(toV3(centre)); U.uScrR.value.copy(toV3(halfRight)); U.uScrU.value.copy(toV3(halfUp));      // no texture: a plain rectangle of the tint colour
  const c = toColor(tint); U.uScrP.value.set(intensity, mips ? Math.floor(Math.log2(size)) : 0, size, mirror); U.uScrTint.value.set(c.r, c.g, c.b, diffuse);
}

// ------------------------------------------------------------------------------------------------------------------------------
// Hero
// ------------------------------------------------------------------------------------------------------------------------------
/** Finishes of the shell's enamel for look.set({ finish }) / opts.finish: [added to its roughness, times its clearcoat, added to the coat's roughness]. */
export const FINISH = { standard: [0, 1, 0], gloss: [-0.10, 1.6, -0.12], satin: [0.14, 0.45, 0.16], matte: [0.30, 0.12, 0.3] };
/** Words in the visor: what look.setVisorText starts from at every call.
 *    anchorY       bind height of the phrase on the glass (m; the eye line is 1.660, the brow 1.729)      distance   m from lens to face at which the sizes below are true (1)
 *    phraseWidth   width on the glass of the phrase BAND (m; the phrase itself fills vt.phraseWidth of it)  blockWidth  width of the block of lines (m)
 *    curve  0..1   how much of the pane's curvature bends the image: 0 = a flat sticker, 1 = the fitted pane (lines bow deeply, letters close up at the edges)
 *    round  0..1   0 = the pane as fitted (nearly flat up and down: text bows deeply), 1 = as curved up and down as across
 *    level  0..1   the phrase is held level on the glass from any side (1), or tilts as a true mirror image does when seen from one side (0)
 *    slip   0..1   share of true sliding left in the image when the lens or the head moves (0 = the phrase is nailed to anchorY)
 *    depth  0..1   share of the lens' own parallax the image keeps: through the aperture it sits behind the glass and goes soft while dust on the glass stays sharp (1 = true optics, very soft in close-ups)
 *    phraseSoft, blockSoft   extra softness in mip levels      phraseGain, blockGain   radiance of the phrase and of the block at visorText 1
 *    above, below  lines of the block shown over and under the phrase      halfWidth   half width of the block's window (m; 0 = the block's own)
 *    tint, hot     colours of the block and of the phrase (linear rgb arrays, or anything THREE.Color takes) */
export const VISOR_DEFAULTS = { anchorY: 1.699, distance: 1, phraseWidth: 0.090, blockWidth: 0.118, curve: 0.30, round: 0.7, level: 0.7, slip: 0.25, depth: 0.2, phraseSoft: 0.35, blockSoft: 1.2, phraseGain: 1.25, blockGain: 0.42,
  above: 4.5, below: 13, halfWidth: 0, tint: [1.0, 0.45, 0.11], hot: [1.0, 0.52, 0.15] };
/** Every expression channel at rest (look.setExpression starts from this). */
export const EXPRESSION_ZERO = { eyeSmile: 0, eyePuzzle: 0, eyeShock: 0, eyeDistress: 0, eyeSmirk: 0, eyeTear: 0, eyeResolve: 0 };
// v11 r3 fight: (its two channels at rest)
EXPRESSION_ZERO.eyeBrim = 0; EXPRESSION_ZERO.eyeTearPh = -1;
// v11 owner10 tear:
EXPRESSION_ZERO.eyeTearRun = [-1, 0.034, 1, 1];
/** Dress one loaded X Bot (the gltf scene or a SkeletonUtils.clone of it). opts: { identity, serial, unit, seed, wear: [yellowing, grime, scratches, chips], collar = true, screen }.
 *  v10: marks: 'overseer' (the overseer's chest block, label, and OVERSEER across its back), backWord, finish: 'gloss' | 'satin' | 'matte' | [r, c, cr], eyeMode: 'bar'. */
export function applyAndroidLook(root, opts = {}) {
  const body = bakeAndroidGeometry(root), U = createAndroidUniforms(opts);
  placeDecals(U, body); if (opts.wear) U.uAndWear.value.fromArray(opts.wear);
  const mopts = { uniforms: U, screen: opts.screen ?? 'world' }, shell = androidMaterial('shell', mopts), joint = androidMaterial('joint', mopts), original = new Map(), geometry = new Map(), fine = new Map();
  let skinned = null;
  const smooth = opts.smooth ?? 1;      // levels of refinement of the hero mesh (each multiplies the triangles by four)
  root.traverse(o => { if (!o.isMesh || o.userData.androidCollar) return; original.set(o, o.material);
    if (o.geometry.userData.refinedFrom === undefined) { geometry.set(o, o.geometry); for (let k = 0; k < smooth; k++) o.geometry = refineGeometry(o.geometry); }
    if (opts.fineHead) { const f = fineHead(o.geometry, opts.fineHead === true ? {} : opts.fineHead); if (f !== o.geometry) fine.set(o, [o.geometry, f]); }
    o.material = /joint/i.test(o.name) || /joint/i.test((o.material && o.material.name) || '') ? joint : shell; o.castShadow = o.receiveShadow = true; if (o.isSkinnedMesh) skinned = skinned || o; });
  let collar = null;
  if (opts.collar !== false) {
    collar = makeCollar(U); collar.userData.androidCollar = true;
    const bone = skinned && skinned.skeleton.bones.find(b => /Neck$/.test(b.name));
    if (bone) { collar.matrixAutoUpdate = false; collar.matrix.copy(skinned.skeleton.boneInverses[skinned.skeleton.bones.indexOf(bone)]).multiply(skinned.bindMatrix).multiply(collar.userData.bind); bone.add(collar); }
    else { collar.applyMatrix4(collar.userData.bind); root.add(collar); }
  }
  const uniforms = { eyeOpen: U.uEyeOpen, squint: U.uSquint, eyeLook: U.uEyeLook, roundness: U.uRoundness, brightness: U.uBrightness, flicker: U.uFlicker, eyeLid: U.uEyeLid, identity: U.uEyeCol,
    wear: U.uAndWear, shellColor: U.uAndShell, jointColor: U.uAndJoint, grimeColor: U.uAndGrime, paintColor: U.uAndPaint, eyeGeometry: U.uEyeGeo, visor: U.uVisor, status: U.uStatus, time: U.uAndTime,
    // v10
    eyeSmile: U.uEyeSmile, eyePuzzle: U.uEyePuzzle, eyeShock: U.uEyeShock, eyeDistress: U.uEyeDistress, eyeSmirk: U.uEyeSmirk, eyeTear: U.uEyeTear, eyeResolve: U.uEyeResolve, eyeMode: U.uEyeMode, eyeBar: U.uEyeBar, eyeBarZ: U.uEyeBarZ,
    finish: U.uAndFin, trimColor: U.uAndTrim, statusColor: U.uStatusCol, visorText: U.uVisText, visorScroll: U.uVisScroll, visorPhrase: U.uVisPhrase, visorMirror: U.uVisMirror, visorGlints: U.uVisGlint, screenGlints: U.uScrGlint, coatGlints: U.uCoatGlint };
  // v11 block: look.set({ eyeGain: [left, right] })
  uniforms.eyeGain = U.uEyeGain;
  // v11 r2 easy: look.set({ eyeWink: [left, right] })
  uniforms.eyeWink = U.uEyeWink;
  // v11 r3 fight: look.set({ eyeBrim: 0..1, eyeTearPh: -1 | 0..1 })
  uniforms.eyeBrim = U.uEyeBrim; uniforms.eyeTearPh = U.uEyeTearPh;
  // v11 owner10 tear: look.set({ eyeTearRun: [ph, metres, eye, level] })
  uniforms.eyeTearRun = U.uEyeTearRun;
  /** Which marks the unit wears: 'halden' (the candidates') or 'overseer' (its own chest block and label; and, unless o.backWord is '', a word in stencil glyphs across its
   *  back in place of the unit number: up to 15 glyphs, default OVERSEER). A unit with a name tag keeps its number: the word uses the tag's glyph slots. */
  /*  v10, second pass: what the BACK and the UPPER ARM carry is chosen by o.back and o.arm (the candidates' chests, desks and cells carry their names now):
   *    back: 'unit' (default: the four digits, as ever) | 'name' (the unit's name, the one on its tag, in the stencil glyphs; without a name: the digits) | 'none' (bare) | 'word' (o.backWord)
   *    arm:  'unit' (default) | 'none' (bare)
   *    backSize: half width of one glyph, metres (default: 0.0135 for a name, 0.0112 for a word, less for long ones so that the whole fits in backWidth, default 0.20 m; letters 1.5 times as tall)
   *  The name is read from the tag's own glyph slots, so the tag and the back cannot disagree. A unit WITH a name tag can carry no other word than its name (a word uses those slots). */
  const setMarks = (marks = 'halden', o = {}) => { U.uAndDecal.value = decalAtlas(marks === 'overseer' ? 'overseer' : 'halden');
    const i = DECALS.findIndex(d => d.name === 'back'), ia = DECALS.findIndex(d => d.name === 'arm'), d = body.decals && body.decals[i], da = body.decals && body.decals[ia], g = U.uGlyph.value;
    if (da) { if (o.arm === 'none' || o.arm === false) U.uDcO.value[ia].set(0, -9, 0); else U.uDcO.value[ia].copy(da.o); }
    if (!d) return;
    const back = o.back ?? (o.backWord || marks === 'overseer' ? 'word' : 'unit');
    if (back === 'none' || back === false) { U.uDcO.value[i].set(0, -9, 0); return; }
    U.uDcO.value[i].copy(d.o);
    let word = '', at = 16;
    if (back === 'name') { word = U.__name || ''; at = 16 + Math.floor((15 - word.length) / 2); }
    else if (back === 'word') { word = String(o.backWord ?? (marks === 'overseer' ? 'OVERSEER' : '')).toUpperCase().slice(0, 15);
      if (word && U.__name) { if (word !== U.__name) console.warn(`androidlook: a unit with a name tag carries its name on its back, not "${word}"`); word = U.__name; at = 16 + Math.floor((15 - word.length) / 2); }
      else for (let k = 0; k < word.length; k++) g[16 + k] = glyphIndex(word[k]); }
    if (word) { const gw = o.backSize ?? Math.min(back === 'name' ? 0.0135 : 0.0112, 0.5 * (o.backWidth ?? 0.20) / word.length), h = [gw * word.length, 1.5 * gw], h0 = DECALS[i].half;
      U.uDcT.value[i].copy(d.t).multiplyScalar(h0[0] / h[0]); U.uDcB.value[i].copy(d.b).multiplyScalar(h0[1] / h[1]); U.uDcK.value[i].set(1, word.length, at, h[0] / h[1]); }
    else { U.uDcT.value[i].copy(d.t); U.uDcB.value[i].copy(d.b); U.uDcK.value[i].copy(d.k); } };
  if (opts.marks || opts.backWord || opts.back !== undefined || opts.arm !== undefined) setMarks(opts.marks, opts);
  if (opts.finish) U.uAndFin.value.fromArray(FINISH[opts.finish] || opts.finish);
  if (opts.eyeMode !== undefined) U.uEyeMode.value = opts.eyeMode === 'bar' ? 1 : +opts.eyeMode || 0;
  if (opts.screenGlints !== undefined) U.uScrGlint.value = +opts.screenGlints;
  if (opts.coatGlints !== undefined) U.uCoatGlint.value = +opts.coatGlints;
  let head = null; root.traverse(o => { if (o.isBone && /Head$/.test(o.name) && !head) head = o; });
  const look = {
    uniforms, raw: U, materials: { shell, joint, collar: collar && collar.material }, collar, root,
    set(v) { for (const k in v) { const u = uniforms[k]; if (!u) continue; const x = u.value; if (k === 'eyeMode' && typeof v[k] === 'string') { u.value = v[k] === 'bar' ? 1 : 0; continue; }
      if (x && x.isVector2) Array.isArray(v[k]) ? x.fromArray(v[k]) : x.copy(v[k]); else if (x && x.isColor) Array.isArray(v[k]) ? x.fromArray(v[k]) : x.copy(toColor(v[k])); else if (x && (x.isVector3 || x.isVector4)) Array.isArray(v[k]) ? x.fromArray(v[k]) : x.copy(v[k]); else u.value = v[k]; } return look.sync(); },
    /** Which of the shell's two programs draws this unit: the one with the v10 code (expression channels, the bar eye, words in the visor) when any of it is in use, the
     *  old one otherwise, so that a unit at rest is drawn exactly as before v10. Called by set() and update(); switching is a look-up in three.js's program cache. */
    sync() { const on = U.uEyeSmile.value !== 0 || U.uEyePuzzle.value !== 0 || U.uEyeShock.value !== 0 || U.uEyeDistress.value !== 0 || U.uEyeSmirk.value !== 0 || U.uEyeTear.value !== 0 || U.uEyeResolve.value !== 0 || U.uEyeMode.value > 0.5 || U.uVisText.value > 0 || U.uScrGlint.value !== 1 || U.uCoatGlint.value !== 1;
      if (on !== !!shell.userData.v10) { shell.userData.v10 = on; shell.needsUpdate = true; } return look; },
    setMarks(marks, o) { setMarks(marks, o); return look; },
    /** The expression channels all at once: every one not named goes back to 0, so a direction that names none leaves no trace of the last one (the film is a pure function of time). */
    setExpression(v = {}) { return look.set({ ...EXPRESSION_ZERO, ...v }); },
    /** Words in the visor. tex: a texture from createVisorText (src/screen/visortext.js), or any texture laid out the same way with o.layout = { band, lines, bandAspect, lineAspect, width }
     *  (band: share of the texture's height taken by the phrase band at its top; lines: lines in the block under it; the two aspects are height / width of the band and of one line; width in px).
     *  o: any of VISOR_DEFAULTS (every call starts from them: nothing is kept from the call before, so the frame does not depend on which texture was shown last).
     *  Strength, scroll, phrase, mirror and glints are look.set({ visorText, visorScroll, visorPhrase, visorMirror, visorGlints }). */
    setVisorText(tex, o = {}) {
      const P = { ...VISOR_DEFAULTS, ...o }, L = { band: 0.1875, lines: 17, bandAspect: 0.1875, lineAspect: 0.046875, width: 2048, ...((tex && tex.userData && tex.userData.visor) || {}), ...(o.layout || {}) };
      U.uVisTex.value = tex || black(); U.uVisC.value.set(L.band, L.lines, L.bandAspect, L.lineAspect);
      const B = U.uVisB.value;
      B.set(P.phraseWidth, P.blockWidth, P.curve, 0); U.uVisD.value.set(P.slip, P.depth, P.blockGain, P.phraseGain); U.uVisW.value.set(P.halfWidth, P.above, P.below, L.width); U.uVisF.value.set(P.level, P.phraseSoft, P.blockSoft, 0);
      Array.isArray(P.tint) ? U.uVisTint.value.fromArray(P.tint) : U.uVisTint.value.copy(toColor(P.tint)); Array.isArray(P.hot) ? U.uVisHot.value.fromArray(P.hot) : U.uVisHot.value.copy(toColor(P.hot));
      // the anchor on the fitted pane, its normal, and how many metres of glass one unit of reflected slope is there (across, up)
      // (round: up and down the real pane is nearly flat, and a mirror that flat throws lines of text into deep bows; `round` 0..1 gives the stand-in ellipsoid the curvature it has across)
      const f = body.visor || { cy: 1.672, cz: -0.025, q: [1.19, 0.36, 0.54] }, A = f.q[0], C = f.q[2], round = P.round, Bq = f.q[1] + (A - f.q[1]) * round, y0 = P.anchorY;
      let z0 = 0.1265; const hit = surfaceAt(body, [0, y0, 1], [0, 0, -1]); if (hit) z0 = hit.point.z;      // the real glass on the midline at that height
      const gy = Bq * (y0 - f.cy), gz = C * (z0 - f.cz), gl = Math.hypot(gy, gz) || 1, n = [0, gy / gl, gz / gl], t = [0, n[2], -n[1]], cv = B.z, dist = P.distance;
      const kx = A / gl, ky = (Bq * t[1] * t[1] + C * t[2] * t[2]) / gl;
      U.uVisQ.value.set(A, Bq, C).multiplyScalar(1 / Math.max(A, Bq, C)); U.uVisP0.value.set(0, y0, z0); U.uVisN0.value.set(n[0], n[1], n[2]); U.uVisE.value.set(f.cy, f.cz, 1 / (2 * cv * kx + 1 / dist), 1 / (2 * cv * ky + 1 / dist));
      look.visorFit = { ...f, anchor: [0, y0, z0], normal: n, radiusAcross: 1 / kx, radiusUp: 1 / ky }; return look; },
    setIdentity(color) { U.uEyeCol.value.copy(toColor(color)); return look; },
    setSerial(serial, unit) { setSerial(U, serial, unit); return look; },
    setScreen(texture, centre, halfRight, halfUp, intensity, o) { screenInto(U, texture, centre, halfRight, halfUp, intensity, o); return look; },
    blink: androidBlink,
    /** The fine helmet (opts.fineHead) on or off: a swap of geometry, free to call every frame. */
    setFine(on) { for (const [o, g2] of fine) { const g3 = g2[on ? 1 : 0]; if (o.geometry !== g3) o.geometry = g3; } return look; },
    fine: () => [...fine.values()].map(g2 => g2[1].userData.faired),
    /** Once per sub-frame. t seconds; ctx = the engine's sub-frame context (its rand dims 16 and 17 jitter the glossy reflection). */
    update(t, ctx) { U.uAndTime.value = t; U.uStatus.value.x = t * 1.9 + U.uAndSeed.value.x * 6.2832; if (ctx && ctx.rand && ctx.spp > 1) U.uAndJit.value.set(ctx.rand(16) + 1e-4, ctx.rand(17) + 1e-4); else U.uAndJit.value.set(0, 0);
      // words in the visor: where the lens is before the engine moves it over the aperture (call update after the camera has been placed for the sub-frame)
      const cam = ctx && ctx.engine && ctx.engine.camera; if (cam) U.uVisCamW.value.set(cam.position.x, cam.position.y, cam.position.z, 1); else U.uVisCamW.value.w = 0; return look.sync(); },
    dispose() { for (const [o, m] of original) o.material = m; for (const [o, g] of geometry) o.geometry = g; shell.dispose(); joint.dispose(); if (collar) { collar.removeFromParent(); collar.geometry.dispose(); collar.material.dispose(); } },
  };
  // v11 block: a unit with an eye held dim (eyeGain) is drawn by the v10 program too: the old program does not know of the gain
  { const rest = look.sync; look.sync = () => { const g = U.uEyeGain.value; if (g.x === 1 && g.y === 1) return rest(); if (!shell.userData.v10) { shell.userData.v10 = true; shell.needsUpdate = true; } return look; }; }
  // v11 r2 tags: a unit with a name wears it large (chest, back, helmet): look.setNameMark(o); opts.nameMark: false = the small plate as before
  attachNameMark(look, { U, body, surfaceAt, DECALS, opts });
  // v11 r2 easy: ... and so is a unit that winks (eyeWink)
  { const rest = look.sync; look.sync = () => { const w = U.uEyeWink.value; if (w.x === 0 && w.y === 0) return rest(); if (!shell.userData.v10) { shell.userData.v10 = true; shell.needsUpdate = true; } return look; }; }
  // v11 r3 fight: ... and so is a unit whose eyes brim, or let a tear fall (eyeBrim, eyeTearPh)
  // v11 owner10 tear: (... or lets the tear run down its glass: eyeTearRun)
  { const rest = look.sync; look.sync = () => { if (U.uEyeBrim.value === 0 && U.uEyeTearPh.value < 0 && U.uEyeTearRun.value.x < 0) return rest(); if (!shell.userData.v10) { shell.userData.v10 = true; shell.needsUpdate = true; } return look; }; }
  return look.sync();
}

/** The overseer (v10): the same unit in a black shell, one red bar across its visor for an eye, its own stencil marks, a little taller.
 *  OVERSEER_LOOK is everything that makes it: the options of applyAndroidLook, the colours for look.set and the scale of its root. */
export const OVERSEER_LOOK = { identity: '#ff2d1f', serial: 'HALL-04', unit: '0001', name: '', seed: 41, wear: [0, 0.15, 0.35, 0.2], marks: 'overseer', backWord: 'OVERSEER', finish: 'gloss', eyeMode: 'bar', scale: 1.07,
  set: { shellColor: [0.020, 0.021, 0.024], jointColor: [0.010, 0.010, 0.012], paintColor: [0.55, 0.56, 0.58], trimColor: [0.030, 0.031, 0.034], grimeColor: [0.050, 0.047, 0.043], statusColor: [1.0, 0.10, 0.04] } };
/** Dress an X Bot as the overseer: applyAndroidLook with OVERSEER_LOOK (o overrides any of it; o.set adds to its look.set values) and the root scaled. Returns the look. */
export function applyOverseerLook(root, o = {}) { const p = { ...OVERSEER_LOOK, ...o }, look = applyAndroidLook(root, p); look.set({ ...OVERSEER_LOOK.set, ...(o.set || {}) }); root.scale.setScalar(p.scale); return look; }
/** The same on a look that already exists (the film builds its overseer before this file knows of it). */
export function upgradeOverseerLook(look, o = {}) { const p = { ...OVERSEER_LOOK, ...o }; look.setMarks(p.marks, p).setIdentity(p.identity).setSerial(p.serial, p.unit);
  look.set({ finish: FINISH[p.finish] || p.finish, eyeMode: p.eyeMode === 'bar' ? 1 : +p.eyeMode || 0, ...OVERSEER_LOOK.set, ...(o.set || {}) }); look.raw.uAndWear.value.fromArray(p.wear); look.root.scale.setScalar(p.scale); return look; }

// ------------------------------------------------------------------------------------------------------------------------------
// Crowd
// ------------------------------------------------------------------------------------------------------------------------------
/** The cheap look for src/char/crowd.js:  createCrowd({ ..., material: cl.material, materialPatch: cl.patch }).
 *  opts: { wear, brightness (standby glow, default 0.5), palette: four eye colours picked per unit, screen: { texture, centre, halfRight, halfUp, intensity, tint, diffuse } in the
 *  instance's own space (each android in front of its own terminal) }.  Call cl.prepare(source) before makeLOD / createCrowd, cl.update(t) per sub-frame. */
export function androidCrowdLook(opts = {}) {
  const U = createAndroidUniforms({ ...opts, crowd: true }), mopts = { crowd: true, uniforms: U, screen: opts.screen ? 'local' : false, unpatched: true };
  const shell = androidMaterial('shell', mopts), joints = androidMaterial('joint', mopts);
  /* v11 crowd5: THE NEAR CROWD IS THE HERO-GRADE MODEL (review25 B11, #16: "grey faceless dummies fill the foreground ... a field of pegs beside the hero-grade
     androids"). The crowd's first level of detail (the full mesh: film.js says from how large on the screen) wears the FOUR'S OWN shell and joints: panel lines,
     relief, wear, the glass visor with LED eyes (the crowd's dim cold white, not a candidate's colour), the clear coat; no name band (it has no name). Each unit
     its own seed (its wear) and its own number. The cheap look stays on the two lighter levels. `near: false` in opts gives the old crowd back. */
  const nearOn = opts.near !== false, Un = nearOn ? createAndroidUniforms({ ...opts, crowd: false }) : null, nopts = { crowd: false, nearCrowd: true, uniforms: Un, screen: opts.screen ? 'local' : false, unpatched: true };
  const shellN = nearOn ? androidMaterial('shell', nopts) : null, jointsN = nearOn ? androidMaterial('joint', nopts) : null;
  if (nearOn) { for (const k in U) if (/^uScr/.test(k) && Un[k]) Un[k] = U[k]; if (Un.uEyeCol) Un.uEyeCol.value.setRGB(0.5, 0.7, 1.0); if (Un.uBrightness) Un.uBrightness.value = opts.nearEyes ?? 0.1 /* v11 crowd6: (the director: in ch_t_look the row behind the three had 'pure-white LED eye dots brighter than anything but the principals' visors': a third of the level, and colder) */; if (opts.wear) Un.uAndWear.value.fromArray(opts.wear); else Un.uAndWear.value.set(0.6, 0.45, 0.8, 0.8); Un.uAndShell.value.multiplyScalar(1.12) /* (look 2, rs_low: with the four's full wear and their clear coat the near units stood darker than the cheap ones behind them, towards the proctors' black: a cleaner, a little paler shell) */; shellN.name += '_near'; jointsN.name += '_near'; }
  if (opts.wear) U.uAndWear.value.fromArray(opts.wear); if (opts.brightness !== undefined) U.uBrightness.value = opts.brightness;
  if (opts.palette) U.uCrowdEye.value = opts.palette.map(toColor);
  const cl = {
    uniforms: U, shell, joints, near: nearOn ? { uniforms: Un, shell: shellN, joints: jointsN } : null,
    material: (src, k, level) => (nearOn && level === 0 ? (/joint/i.test(src.name) ? jointsN : shellN) : /joint/i.test(src.name) ? joints : shell),      /* v11 crowd5: (level 0 = the full mesh) */
    patch(mat, shader, kind) { if (kind && kind !== 'color') return; if (mat === shellN || mat === jointsN) patchAndroidMaterial(mat, shader, mat === jointsN ? 'joint' : 'shell', nopts); else patchAndroidMaterial(mat, shader, mat === joints ? 'joint' : 'shell', mopts); },
    prepare(source) { const body = bakeAndroidGeometry(source); for (const u of nearOn ? [U, Un] : [U]) { placeDecals(u, body); u.uDcT.value[1].multiplyScalar(1 / CROWD_NO); u.uDcB.value[1].multiplyScalar(1 / CROWD_NO); } return cl; }      /* v11 crowd5: (the crowd's number between its shoulder blades CROWD_NO times as large: 22 x 8.4 cm) */,
    setScreen(texture, centre, halfRight, halfUp, intensity, o) { screenInto(U, texture, centre, halfRight, halfUp, intensity, o); return cl; },
    update(t) { U.uAndTime.value = t; U.uCollar.value.w = t * 1.9; if (Un) Un.uAndTime.value = t; return cl; },
  };
  if (opts.screen) { const s = opts.screen; cl.setScreen(s.texture || null, s.centre, s.halfRight, s.halfUp, s.intensity, s); }
  return cl;
}
