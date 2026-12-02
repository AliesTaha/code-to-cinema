// mirror.js (v11 r3 open2, system `apron`): THE APRON'S ONE PLANAR MIRROR. A copy of src/world/reflectfloor.js (the film's hall floor: everything below this
// header is its own text and its own method), with the apron's surface laid into it: SEE 'APRON' IN THE SHADERS (a painted map of the hero ground: paint, rubber,
// standing water; the Register road and its lines; rails and a drain set in the slab; rings where a drop lands) and createApronMirror at the end (a floor that is a
// rectangle in the group's own metres, so that its shader works in O2 metres). The film's file is not touched.
//
// reflectfloor.js: the hall floor. Dark polished concrete, slightly damp, that mirrors the lamps, the screens and the telescreen.
//
//   import { createReflectiveFloor } from '/src/world/reflectfloor.js';
//   const floor = createReflectiveFloor(engine, { width: 38, depth: 96, y: 0, center: [0, -40], textures: { map, normalMap, roughnessMap }, tileSize: 3,
//     wetness: 0.6, puddles: { amount: 0.3, scale: 3, seed: 3 }, aisles: [{ axis: 'z', at: 0, width: 2.8 }], haze: { density: 0.0055, color: [0.0035, 0.005, 0.008] } });
//   scene.add(floor.mesh);
//   engine.onSubframe = (ts, ctx) => { ...camera and lens...; floor.update(ts, ctx); };      // every sub-frame; pure in t
//
// How it works. Just before the floor is drawn in a sub-frame (mesh.onBeforeRender), the scene is rendered from the camera mirrored in the
// floor plane into a half-float target. It uses the engine camera's own projection matrix, lens shear and sub-pixel jitter included, so the
// mirror image has true depth of field (in focus at its virtual distance, not at the floor's), motion blur and antialiasing like everything
// else. Geometry under the floor is cut by an oblique near plane; the floor is hidden meanwhile; render target, shadowMap.autoUpdate, xr,
// autoClear and scene.matrixWorldAutoUpdate are put back afterwards. A second small pass copies the image into a mip chain, gives it the
// engine's ghost-closing blur for its own defocus, and stores "1 / view depth of the reflected point" in alpha.
// The floor is a MeshStandardMaterial (lights and shadows fall on it as usual) patched so that the environment map's specular part is
// replaced by a small Monte-Carlo estimate over that image: per sub-frame a few GGX microfacet normals (visible-normal sampling; an R2
// sequence offset per frame by the engine's dims 12-13 hash and per pixel by interleaved-gradient noise) are reflected about the
// normal-mapped surface, followed for the distance the mirror ray travelled, projected into the mirror image and read at the mip that
// matches the lobe's width on screen. So contact reflections stay sharp, far ones blur, lights streak towards the camera at grazing angles,
// and Schlick Fresnel per sample makes the mirror strong at grazing angles and weak straight down. Averaging over sub-frames removes the noise.
// The surface: a seeded low-frequency height field decides where water stands (mirror-smooth, dark), where the slab is only damp (dark,
// glossy) and where it is dry and dusty (matte, paler). Saw-cut joints, a slight tilt and tone per slab, slab waviness, hairline cracks and
// scuffed aisles break up the perfection; the maps add scratches and trowel marks.
//
// opts (metres; colours as hex, THREE.Color or a linear [r, g, b]):
//   width, depth        size along X and Z; center [x, z]; y = height of the floor plane. The mesh may be moved afterwards.
//   resolutionScale     mirror image size relative to the frame. 0.5 (default) is enough for anything but an in-focus mirror puddle in close-up (1).
//   textures            { map (sRGB), normalMap (OpenGL), roughnessMap (G is read, so an ARM map works) }, optional; they are cloned, tileSize =
//                       metres per tile. Without them a concrete set is generated on canvases (makeConcreteMaps, about a second at 2048).
//   baseColor           average dry colour of the slab (the map is normalised to its own mean, so this is the colour you get). 0x282b2e
//   roughness           average roughness of the dry polished slab, 0.15-0.4 (0.21); roughnessContrast exaggerates the map's scratches (2.2);
//                       puddleRoughness for standing water (0.03)
//   wetness             share of the floor that is at least damp: 0 = dry and dusty except in the puddles, 1 = damp everywhere (0.6)
//   puddles             { amount = share of the floor under standing water (0.3), scale = typical size in m (3), seed }
//   dust                0-1 amount of dust on dry, untrodden areas (0.35); dustColor (default: a paler, warmer baseColor)
//   reflectStrength     multiplier on the mirror term (1 = physical)
//   excludeLayer        objects on this layer (obj.layers.set(n)) are seen by the camera but left out of the mirror image; the layer is enabled
//                       on engine.camera by update(). Default 30, null = none.
//   taps                mirror samples per sub-frame (4); lodBias > 0 blurs more and converges faster, < 0 is sharper and noisier
//   aisles              [{ axis: 'z' | 'x', at, width }] lanes worn smooth and scuffed (floor-local metres, at most 8)
//   joints              { spacing [x, z] (4 m), width (0.006), offset [x, z] (0: a cut runs through the floor's centre both ways), strength };
//                       cracks 0-1; slabWave = metres of slow unevenness that makes far reflections wobble (0.004); slabTilt = radians of
//                       random tilt per slab (0.003); normalScale multiplies the normal map (1)
//   directSpecular      multiplier on the highlights three.js computes for its own lights (the streaks under the pendants come from these);
//                       directRoughnessMin (0.13) is the least roughness they see outside the puddles: lower = crisper streaks, but glints on
//                       fine scratches that flicker from frame to frame
//   areaSpecular        scales the highlight of THREE.RectAreaLights only (0): their surface (the telescreen) is already in the mirror image,
//                       so the analytic copy would double it. Their diffuse light on the floor is kept.
//   haze                { density (1/m), color (linear radiance) } extinction and glow along the reflected path, for a haze that is a post-process
//                       (engine.volumetric) and so cannot be in the mirror image: give it that module's density and ambient. scene.fog needs nothing.
//   overscan            { side 0.05, down 0.18 } extra field of view of the mirror image as fractions of the frame, so that streaks have
//                       something to read beyond the frame edge; interval n = render the mirror image only every n-th sub-frame (default 1)
//   beforeReflect(cam), afterReflect()   optional hooks around the mirror render (swap in cheap LODs, hide detail); renderOrder (-1000: the
//                       floor is drawn first, so the mirror pass does not interrupt the main pass)
// Returns { mesh, update(t, ctx), material, uniforms, params (live: every value above except textures, sizes, taps and the number of aisles),
//           camera (the mirror camera, name 'floorMirrorCamera'), target (mip-mapped mirror image), sceneTarget, stats { renders, skipped }, dispose() }.
// params.debug: 1 masks (r puddle, g damp, b dust), 2 raw mirror image, 3 share of the reflected path beyond the floor, 4 mip level, 5 roughness,
//   6 the noise fields, 7 (r cracks, g joints, b scuffs). mesh.reflectiveFloor is the returned object, for code that only holds the scene.
// Notes. Uses 4 texture units (3 maps + the mirror image) besides shadow maps and the environment. Other materials must use three's own
// cameraPosition / viewMatrix uniforms, not engine.camera, to look right in the mirror. Emitters are mirrored as they are drawn: a bulb drawn
// at radiance 70 mirrors at 70, while the highlight three computes for the lamp's SpotLight has the lamp's real intensity; both are kept.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { hash01 } from '../../engine/engine.js';

const R2 = [0.7548776662466927, 0.5698402909980532];      // low-discrepancy 2D sequence (Roberts): tap n = frac(n * R2)
const toColor = (c, v) => (Array.isArray(v) ? c.setRGB(v[0], v[1], v[2]) : c.set(v));      // hex / css / THREE.Color (sRGB hex is converted), or a linear [r, g, b]
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const probit = p => { p = Math.min(Math.max(p, 1e-4), 1 - 1e-4); const t = Math.sqrt(-2 * Math.log(p < 0.5 ? p : 1 - p));
  const x = t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t); return p < 0.5 ? -x : x; };

/* ------------------------------------------------------------------ procedural concrete (fallback when no texture set is given) */

function addNoise(dst, N, cells, amp, rnd) {      // tileable value noise, `cells` lattice cells across the tile, quintic interpolation
  const tab = new Float32Array(cells * cells); for (let i = 0; i < tab.length; i++) tab[i] = rnd() * 2 - 1;
  const i0 = new Int32Array(N), i1 = new Int32Array(N), w = new Float32Array(N);
  for (let x = 0; x < N; x++) { const g = (x + 0.5) / N * cells, i = Math.floor(g), f = g - i; i0[x] = i % cells; i1[x] = (i + 1) % cells; w[x] = f * f * f * (f * (f * 6 - 15) + 10); }
  for (let y = 0, k = 0; y < N; y++) { const r0 = i0[y] * cells, r1 = i1[y] * cells, wy = w[y];
    for (let x = 0; x < N; x++, k++) { const a = tab[r0 + i0[x]], b = tab[r0 + i1[x]], c = tab[r1 + i0[x]], d = tab[r1 + i1[x]], wx = w[x];
      const top = a + (b - a) * wx; dst[k] += (top + (c + (d - c) * wx - top) * wy) * amp; } }
}

/** Power-trowelled, sealed concrete as three tileable canvases. Returns { map, normalMap, roughnessMap, normalScale, mapMean, roughMean }.
 *  size = texels per side, tileSize = metres per tile (sets the scale of the marks). roughnessMap: R = height, G = roughness, B = cracks and pores. */
// v11 uhd: the largest radius of the mirror image's fill blur is 40 pixels of a 1080 frame
// (the import stands here, by its first use, and not with the others at the top: every builder adds its imports there, and two insertions at one place do not merge)
import { UHD } from '../../engine/uhd.js';
export function makeConcreteMaps({ size = 2048, tileSize = 4, seed = 11, anisotropy = 16 } = {}) {
  const N = size, rnd = mulberry32(seed * 7919 + 13), px = N / tileSize, pxmm = tileSize * 1000 / N, NG = 4;      // NG: slopes are stored x4 for 8-bit precision
  const mk = (n = N) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  // marks drawn as strokes, nine copies each so they tile: R = trowel burnish bands, G = trowel ridges and scratches, B = hairline cracks and pores
  const cm = mk(), g = cm.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
  const tiled = (x0, y0, x1, y1, fn) => { for (let oy = -N; oy <= N; oy += N) for (let ox = -N; ox <= N; ox += N) if (x1 + ox > 0 && x0 + ox < N && y1 + oy > 0 && y0 + oy < N) { g.save(); g.translate(ox, oy); fn(); g.restore(); } };
  for (let i = 0; i < 70 * tileSize * tileSize / 4; i++) {      // overlapping arcs left by the trowel blades
    const cx = rnd() * N, cy = rnd() * N, R = (0.3 + rnd() * 0.45) * px, a0 = rnd() * 6.283, a1 = a0 + 0.5 + rnd() * 2.0, w = (0.012 + rnd() * 0.05) * px, al = 0.05 + rnd() * 0.2;
    tiled(cx - R - w, cy - R - w, cx + R + w, cy + R + w, () => {
      g.strokeStyle = `rgba(255,0,0,${al})`; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
      g.strokeStyle = `rgba(0,255,0,${al * 1.5})`; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, R + w * 0.5, a0, a1); g.stroke(); });
  }
  for (let i = 0; i < 26 * tileSize * tileSize / 4; i++) {      // scratches and drag marks
    const x = rnd() * N, y = rnd() * N, a = rnd() * 6.283, L = (0.05 + rnd() * rnd() * 0.9) * px, dx = Math.cos(a) * L, dy = Math.sin(a) * L;
    tiled(Math.min(x, x + dx) - 2, Math.min(y, y + dy) - 2, Math.max(x, x + dx) + 2, Math.max(y, y + dy) + 2, () => {
      g.strokeStyle = `rgba(0,255,0,${0.15 + rnd() * 0.5})`; g.lineWidth = 0.7 + rnd() * 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); });
  }
  const crack = (x, y, a, len, wd) => {      // a meandering random walk; now and then it forks
    const pts = [[x, y]]; let minx = x, maxx = x, miny = y, maxy = y, drift = (rnd() - 0.5) * 0.02;
    for (let s = 0; s < len; s += 5) { a += (rnd() - 0.5) * 0.5 + drift; x += Math.cos(a) * 5; y += Math.sin(a) * 5; pts.push([x, y]); minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y);
      if (wd > 0.9 && rnd() < 0.012) crack(x, y, a + (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 0.7), len * 0.25 * rnd(), wd * 0.7); }
    tiled(minx - 3, miny - 3, maxx + 3, maxy + 3, () => { g.strokeStyle = 'rgba(0,0,255,0.85)'; g.lineWidth = wd; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); });
  };
  for (let i = 0; i < Math.round(3 * tileSize * tileSize / 16) + 2; i++) crack(rnd() * N, rnd() * N, rnd() * 6.283, (0.6 + rnd() * 2.2) * px, 1.0 + rnd() * 0.5);
  g.fillStyle = 'rgba(0,0,255,0.8)';
  for (let i = 0; i < 420 * tileSize * tileSize; i++) { const x = rnd() * N, y = rnd() * N, r = 0.5 + rnd() * rnd() * 1.6; g.globalAlpha = 0.35 + rnd() * 0.65; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }      // pores
  g.globalAlpha = 1;
  const blurred = (src, r) => { const pad = Math.ceil(r * 3), c = mk(N + 2 * pad), b = c.getContext('2d', { willReadFrequently: true }); b.filter = `blur(${r}px)`; b.fillStyle = b.createPattern(src, 'repeat');
    b.translate(pad, pad); b.fillRect(-pad, -pad, N + 2 * pad, N + 2 * pad); return b.getImageData(pad, pad, N, N).data; };
  const sharp = g.getImageData(0, 0, N, N).data, soft = blurred(cm, Math.max(1.5, 0.004 * px));
  // continuous fields: height in millimetres, albedo and roughness as multipliers around 1, a warm/cool tint, a stain field
  const H = new Float32Array(N * N), A = new Float32Array(N * N).fill(1), Rg = new Float32Array(N * N).fill(1), T = new Float32Array(N * N), S = new Float32Array(N * N);
  const oct = (dst, list) => list.forEach(([cells, amp]) => { if (cells <= N / 2) addNoise(dst, N, cells, amp, rnd); });
  const c0 = Math.max(1, Math.round(tileSize / 1.4));      // largest features about 1.4 m
  oct(H, [[c0, 0.5], [c0 * 2, 0.26], [c0 * 4, 0.12], [c0 * 8, 0.06], [c0 * 32, 0.03], [c0 * 128, 0.022], [c0 * 340, 0.016]]);
  oct(A, [[c0, 0.09], [c0 * 2, 0.07], [c0 * 5, 0.06], [c0 * 11, 0.045], [c0 * 40, 0.035], [c0 * 170, 0.03]]);
  oct(Rg, [[c0, 0.12], [c0 * 3, 0.1], [c0 * 8, 0.08], [c0 * 30, 0.05], [c0 * 130, 0.04]]);
  oct(T, [[c0, 0.6], [c0 * 2, 0.3], [c0 * 5, 0.2]]); oct(S, [[c0, 0.55], [c0 * 2, 0.3], [c0 * 4, 0.15], [c0 * 9, 0.08]]);
  const lut = new Uint8Array(4096); for (let i = 0; i < 4096; i++) { const c = i / 4095; lut[i] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); }
  const cA = mk(), cN = mk(), cR = mk(), gA = cA.getContext('2d'), gN = cN.getContext('2d'), gR = cR.getContext('2d');
  const dA = gA.createImageData(N, N), dN = gN.createImageData(N, N), dR = gR.createImageData(N, N); let sumA = 0, sumR = 0;
  for (let k = 0, j = 0; k < N * N; k++, j += 4) {
    const burn = soft[j] / 255, ridge = sharp[j + 1] / 255, pit = sharp[j + 2] / 255, halo = Math.min(1, soft[j + 2] / 255 * 3);
    const stain = Math.min(1, Math.max(0, (S[k] - 0.12) / 0.1)), tide = Math.exp(-Math.pow((S[k] - 0.14) / 0.016, 2)), sp = rnd();
    H[k] += ridge * 0.03 - burn * 0.02 - pit * 0.45;
    let a = A[k] * (1 - 0.1 * burn) * (1 + 0.04 * ridge) * (1 - 0.6 * pit) * (1 - 0.22 * halo) * (1 - 0.07 * stain) * (1 - 0.1 * tide) * (sp > 0.985 ? 1.22 : sp < 0.02 ? 0.78 : 0.97 + 0.06 * rnd());
    const r = Math.min(2, Math.max(0.1, Rg[k] * (1 - 0.32 * burn) + 0.16 * ridge + 0.8 * pit + 0.25 * halo + 0.12 * tide)); a = Math.min(1.95, Math.max(0.05, a));
    const lin = 0.5 * a, t = T[k]; sumA += lin; sumR += r * 0.5;
    dA.data[j] = lut[Math.min(4095, lin * (1 + 0.05 * t) * 4095) | 0]; dA.data[j + 1] = lut[Math.min(4095, lin * 4095) | 0]; dA.data[j + 2] = lut[Math.min(4095, lin * (1 - 0.06 * t) * 4095) | 0]; dA.data[j + 3] = 255;
    dR.data[j + 1] = r * 127.5; dR.data[j + 2] = pit * 255; dR.data[j + 3] = 255;
  }
  for (let y = 0, k = 0, j = 0; y < N; y++) { const yu = ((y + N - 1) % N) * N, yd = ((y + 1) % N) * N, yy = y * N;
    for (let x = 0; x < N; x++, k++, j += 4) { const xl = (x + N - 1) % N, xr = (x + 1) % N;
      const nx = -(H[yy + xr] - H[yy + xl]) / (2 * pxmm) * NG, ny = -(H[yd + x] - H[yu + x]) / (2 * pxmm) * NG, il = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      dN.data[j] = nx * il * 127.5 + 127.5 + rnd() - 0.5; dN.data[j + 1] = ny * il * 127.5 + 127.5 + rnd() - 0.5; dN.data[j + 2] = il * 127.5 + 127.5; dN.data[j + 3] = 255;
      dR.data[j] = Math.min(255, Math.max(0, 127.5 + H[k] * 100)); } }
  gA.putImageData(dA, 0, 0); gN.putImageData(dN, 0, 0); gR.putImageData(dR, 0, 0);
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; };
  return { map: tex(cA, true), normalMap: tex(cN), roughnessMap: tex(cR), normalScale: 1 / NG, mapMean: sumA / (N * N), roughMean: sumR / (N * N) };
}

function meansOf(tex) {      // { lum: mean linear luminance (as an sRGB map), r, g: channel means }; null if the image cannot be read (yet)
  try { if (!tex.image || !(tex.image.width > 0)) return null; const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(tex.image, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data, lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, m = { lum: 0, r: 0, g: 0 };
    for (let i = 0; i < d.length; i += 4) { m.lum += (0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2])) / 1024; m.r += d[i] / 261120; m.g += d[i + 1] / 261120; } return m;
  } catch (e) { return null; }
}

/* ------------------------------------------------------------------ shaders */

const PARS = /* glsl */`
uniform sampler2D tFlRefl;      // rgb = mirrored scene (mip-mapped), a = 1 / view depth of the reflected point (0 = nothing there)
uniform mat4 uFlMat;            // world -> reflection image uv (divide xy by w; w = view depth in the mirror camera)
uniform vec3 uFlN, uFlT, uFlB;  // floor normal and the world directions of its local +X and +Z
uniform vec4 uFlRes;            // xy = reflection image size, z = highest mip to use, w = lobe-to-texel scale
uniform vec4 uFlCtl;            // x = mirror on, y = strength, z = direct specular scale, w = roughness floor for direct lights
uniform vec4 uFlSurf;           // x = dry roughness, y = puddle roughness, z = damp threshold (sigma units), w = dust
uniform vec4 uFlPud;            // x = water level, y = 1 / puddle size, z = shore softness, w = how much the micro relief breaks the shore
uniform vec4 uFlMaps;           // x = albedo gain, y = roughness gain, z = roughness map contrast, w = slab wave slope
uniform vec4 uFlJoint;          // xy = spacing, z = width, w = strength
uniform vec4 uFlSeed;           // xy = noise offset, zw = joint offset
uniform vec4 uFlMisc;           // x = F0, y = slab tilt, z = debug view, w = mean of the roughness map's R channel
uniform vec3 uFlDust; uniform float uFlCrack, uFlAreaSpec;
uniform vec4 uFlHaze;           // rgb = radiance of opaque haze, a = extinction (1/m) along the reflected path
uniform vec2 uFlJit;
#if FLOOR_AISLES > 0
uniform vec4 uFlAisle[FLOOR_AISLES];      // x = centre, y = half width, z = 0 lane along Z / 1 lane along X
#endif
varying vec3 vFlWorld; varying vec2 vFlLocal;
// ---- APRON ----
uniform sampler2D tApMask;      // the hero ground, painted: r = paint, g = rubber and oil, b = standing water (a soft field: its shore is where it crosses a half)
uniform vec4 uApRect;           // that map's rectangle: x0, z0, 1 / width, 1 / depth (floor metres = O2 metres)
uniform vec3 uApRoad[AP_ROAD];  // the Register road's centre line: x, z, metres along it
uniform vec4 uApRoadP;          // x = half width, y = on, z = the centre dashes' period, w = their length
uniform vec4 uApRoadB;          // the road's box: x from, to; z from, to
uniform vec4 uApRail[AP_RAILS]; // rails set in the slab: x0, z0, x1, z1
uniform vec4 uApDrain;          // the slot drain along the fence: z, half width, x0, x1
uniform vec4 uApRing[4];        // rings on standing water: x, z, age (s; under 0: none), strength
uniform vec4 uApTone;           // x = paint, y = asphalt, z = rubber, w = steel (albedos)
uniform vec4 uApLook;           // x = how much the painted water counts, y, z = unused, w = the time (s) for the last drops of the rain
vec3 apRoad(vec2 p) {           // x = distance from the centre line, y = metres along it, z = the side (+1 / -1)
  float best = 1e12, al = 0.0, sd = 1.0;
  for (int i = 0; i < AP_ROAD - 1; i++) { vec2 a = uApRoad[i].xy, b = uApRoad[i + 1].xy, ab = b - a, ap = p - a; float h = clamp(dot(ap, ab) / dot(ab, ab), 0.0, 1.0); vec2 d = ap - ab * h; float l = dot(d, d);
    if (l < best) { best = l; al = mix(uApRoad[i].z, uApRoad[i + 1].z, h); sd = ab.x * ap.y - ab.y * ap.x < 0.0 ? -1.0 : 1.0; } }
  return vec3(sqrt(best), al, sd); }
float apSeg(vec2 p, vec4 s) { vec2 a = s.xy, ab = s.zw - s.xy, ap = p - a; float h = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0); return length(ap - ab * h); }
float apLine(float d, float hw, float fp) { return (1.0 - smoothstep(hw - 0.5 * fp, hw + 0.5 * fp, d)) * min(1.0, 2.0 * hw / fp + 0.15); }      // a line of half width hw seen with a footprint of fp metres
#if NUM_RECT_AREA_LIGHTS > 0      // a rect area light is an emitter the mirror image already shows: keep its diffuse light, scale its analytic highlight
void fl_RectArea(const in RectAreaLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
  vec3 s0 = r.directSpecular; RE_Direct_RectArea_Physical(l, p, n, v, cn, m, r); r.directSpecular = mix(s0, r.directSpecular, uFlAreaSpec); }
#undef RE_Direct_RectArea
#define RE_Direct_RectArea fl_RectArea
#endif
vec2 fl_h22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
vec2 fl_vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fl_h22(i), fl_h22(i + vec2(1.0, 0.0)), f.x), mix(fl_h22(i + vec2(0.0, 1.0)), fl_h22(i + vec2(1.0, 1.0)), f.x), f.y); }
vec2 fl_fbm(vec2 p) { vec2 s = vec2(0.0); float a = 0.5; for (int i = 0; i < 4; i++) { s += a * fl_vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; } return s / 0.9375; }
float fl_ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 fl_vndf(vec3 Ve, float a, vec2 u) {      // a GGX microfacet normal visible from Ve (Heitz 2018); tangent space, z = surface normal
  vec3 Vh = normalize(vec3(a * Ve.xy, Ve.z)); float l2 = dot(Vh.xy, Vh.xy);
  vec3 T1 = l2 > 1e-8 ? vec3(-Vh.y, Vh.x, 0.0) * inversesqrt(l2) : vec3(1.0, 0.0, 0.0), T2 = cross(Vh, T1);
  float r = sqrt(u.x), ph = 6.2831853 * u.y, t1 = r * cos(ph), t2 = r * sin(ph), s = 0.5 * (1.0 + Vh.z);
  t2 = (1.0 - s) * sqrt(max(0.0, 1.0 - t1 * t1)) + s * t2;
  vec3 Nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * Vh;
  return normalize(vec3(a * Nh.xy, max(0.0, Nh.z)));
}
`;

// After three has sampled its maps: decide what the surface is at this point (dry / dusty / damp / under water / joint) and set colour, roughness and normal.
const SURFACE = /* glsl */`
vec2 flq = vFlLocal, flfw = max(fwidth(flq), vec2(1e-5));
vec2 flp = flq * uFlPud.y + uFlSeed.xy; flp += 0.45 * (fl_vn(flp * 0.55 + 4.1) - 0.5);
float flh = fl_fbm(flp).x;                                                                                     // slow relief of the slab, 0..1
vec2 flg = (vec2(fl_fbm(flp + vec2(0.06, 0.0)).x, fl_fbm(flp + vec2(0.0, 0.06)).x) - flh) / 0.06;              // its gradient
vec2 fln = fl_fbm(flp * 2.3 + 51.7);                                                                           // x = damp patches, y = dust patches
float flfp = max(flfw.x, flfw.y);                                                                              // pixel footprint in metres
vec2 flfine = (fl_vn(mat2(0.8, 0.6, -0.6, 0.8) * flq * 6.1 + 11.0) - 0.5) * (1.0 - smoothstep(0.12, 0.6, flfp)) * 0.55      // small-scale break-up of every boundary
  + (fl_vn(mat2(0.6, -0.8, 0.8, 0.6) * flq * 15.7 + 3.0) - 0.5) * (1.0 - smoothstep(0.05, 0.25, flfp)) * 0.3 + (fl_vn(mat2(0.96, 0.28, -0.28, 0.96) * flq * 43.0 + 7.0) - 0.5) * (1.0 - smoothstep(0.015, 0.09, flfp)) * 0.15;
float flmh = 0.5;
#ifdef USE_ROUGHNESSMAP
  flmh = 0.5 + texelRoughness.r - uFlMisc.w;
#endif
float fld = uFlPud.x - flh + (0.5 - flmh) * uFlPud.w + flfine.x * 0.005;                                       // > 0: under standing water
float flpud = smoothstep(0.0, uFlPud.z, fld);
// ---- APRON: what is painted, laid and standing on the hero ground ----
vec2 apuv = (flq - uApRect.xy) * uApRect.zw; float apin = step(0.0, apuv.x) * step(apuv.x, 1.0) * step(0.0, apuv.y) * step(apuv.y, 1.0);
vec4 apm = texture2D(tApMask, clamp(apuv, 0.001, 0.999)) * apin;
float apwear = fl_vn(flq * 9.0 + 3.3).x * 0.55 + fl_vn(flq * 31.0 + 8.1).y * 0.3 * (1.0 - smoothstep(0.02, 0.12, flfp)) + flfine.y * 0.6 + (flmh - 0.5) * 1.6;      // what wears paint and breaks a shore
float appud = smoothstep(0.47, 0.53, apm.b + (apwear - 0.45) * 0.10) * uApLook.x;
vec3 aprd = (uApRoadP.y > 0.5 && flq.x > uApRoadB.x && flq.x < uApRoadB.y && flq.y > uApRoadB.z && flq.y < uApRoadB.w) ? apRoad(flq) : vec3(1e6, 0.0, 1.0);      // (the road's own box: most of the apron never asks)
float aproad = 1.0 - smoothstep(-0.5 * flfp - 0.01, 0.5 * flfp + 0.01, aprd.x - uApRoadP.x);
// the road is crowned: its water stands in the gutters along its two edges, and its middle is only damp
flpud = mix(flpud, flpud * smoothstep(uApRoadP.x - 1.5, uApRoadP.x - 0.2, aprd.x) , aproad);
flpud = max(flpud, appud);
// rails and the slot drain: steel set flush in the slab, a dark wet groove beside each rail
float apsteel = 0.0, apgroove = 0.0;
for (int i = 0; i < AP_RAILS; i++) { float d = apSeg(flq, uApRail[i]); apsteel = max(apsteel, apLine(d, 0.036, flfp)); apgroove = max(apgroove, apLine(abs(d - 0.062), 0.022, flfp)); }
{ float dz = abs(flq.y - uApDrain.x), inx = step(uApDrain.z, flq.x) * step(flq.x, uApDrain.w), bars = smoothstep(0.25, 0.4, abs(fract(flq.x / 0.045) - 0.5)) * (1.0 - smoothstep(0.012, 0.05, flfp));
  float dr = apLine(dz, uApDrain.y, flfp) * inx, frame = apLine(abs(dz - uApDrain.y), 0.02, flfp) * inx;
  apsteel = max(apsteel, max(frame, dr * mix(0.55, bars, 1.0 - smoothstep(0.012, 0.05, flfp)))); apgroove = max(apgroove, dr * (1.0 - bars) * (1.0 - smoothstep(0.012, 0.05, flfp))); }
apgroove *= 1.0 - apsteel; flpud = max(flpud * (1.0 - apsteel), apgroove * 0.85);
float appaint = apm.r * smoothstep(0.22, 0.5, apwear + 0.25 * apm.r) * (1.0 - apsteel);
// the road's own lines: an edge line each side, dashes down the middle
{ float e = apLine(abs(aprd.x - (uApRoadP.x - 0.32)), 0.06, flfp), c = apLine(aprd.x, 0.055, flfp) * step(fract(aprd.y / uApRoadP.z), uApRoadP.w / uApRoadP.z);
  appaint = max(appaint, max(e, c) * aproad * smoothstep(0.3, 0.55, apwear + 0.2)); }
float aprub = apm.g;
float flds = (0.488 - flh) * 5.3 + (fln.x - 0.48) * 4.8 + flfine.y * 1.7 + (0.5 - flmh) * 3.5;                     // unit variance (measured): lows are wetter
float fldamp = max(max(flpud, 0.9 * smoothstep(-0.05, 0.0, fld)), smoothstep(-0.28, 0.28, flds - uFlSurf.z));
// hairline cracks: stretches of one contour of the slab relief, on the high ground away from the water
float flcw = max(0.0012, 0.6 * flfp) * length(flg) * uFlPud.y;
float flcrack = (1.0 - smoothstep(0.5 * flcw, flcw, abs(flh - 0.63))) * min(1.0, 0.0024 / flfp) * smoothstep(0.5, 0.62, fln.x + 0.3 * flfine.x) * uFlCrack;
// saw-cut joints: a grid of slabs, each with its own tone, gloss and a slight tilt, so reflections break a little at every joint
vec2 flj = (flq + uFlSeed.zw) / uFlJoint.xy, flcell = floor(flj), fljf = fract(flj) - 0.5;
vec2 fljd = (0.5 - abs(fljf)) * uFlJoint.xy, fljw = vec2(uFlJoint.z * 0.5);
vec2 fljl = (1.0 - smoothstep(fljw - 0.5 * flfw, fljw + 0.5 * flfw, fljd)) * min(vec2(1.0), 2.0 * fljw / flfw);
float fljoint = max(max(fljl.x, fljl.y) * uFlJoint.w * (1.0 - aproad), flcrack) * (1.0 - apsteel), flOcc = 1.0 - 0.93 * max(fljoint, apgroove * 0.6) * (1.0 - 0.92 * flpud);                     // a cut (or a crack) is a cavity: it sees little light
vec2 fljb = (1.0 - smoothstep(fljw, fljw * 1.9 + 0.5 * flfw, fljd)) * min(vec2(1.0), 2.0 * fljw / flfw) * uFlJoint.w * sign(fljf) * (1.0 - aproad);      // eased lips of the cut
vec2 flslab = fl_h22(flcell + 3.7), fltilt = (fl_h22(flcell + 9.1) - 0.5) * uFlMisc.y;
// lanes worn by feet: polished, with dull scuff streaks along the lane
float fllane = 0.0, flsc = 0.0;
#if FLOOR_AISLES > 0
  for (int i = 0; i < FLOOR_AISLES; i++) { vec2 lq = uFlAisle[i].z > 0.5 ? flq.yx : flq; float d = (lq.x - uFlAisle[i].x) / uFlAisle[i].y, l = exp(-d * d * d * d);
    vec2 sq = lq + 0.25 * (fl_vn(lq * 0.9 + 2.2) - 0.5);                                                         // scuffs wander a little
    float s = fl_vn(vec2(sq.x * 23.0, sq.y * 2.3) + 5.3).x * 0.6 + fl_vn(vec2(sq.x * 67.0, sq.y * 6.1) + 9.1).y * 0.4 * (1.0 - smoothstep(0.004, 0.02, flfp));
    fllane = max(fllane, l); flsc = max(flsc, l * smoothstep(0.6, 0.84, s) * smoothstep(0.3, 0.75, fl_vn(lq * 1.3 + 7.7).y)); }
#endif
float fldust = (1.0 - fldamp) * (1.0 - fldamp) * smoothstep(0.38, 0.72, fln.y + flfine.x * 0.2) * (1.0 - 0.85 * fllane) * uFlSurf.w;
vec3 flalb = diffuseColor.rgb * uFlMaps.x * (0.80 + 0.40 * flslab.x) * (0.8 + 0.4 * fln.y);      // (APRON: slabs cast on different days: a wider spread of tone from one to the next)
flalb = mix(flalb, uFlDust, fldust * 0.6) * (1.0 + 0.2 * flsc * (1.0 - fldamp));
// APRON: asphalt on the road (darker, its stones' own speckle), rubber and oil, paint (it stays pale when it is wet), steel
flalb = mix(flalb, vec3(uApTone.y) * (0.75 + 0.5 * fln.y) * (0.8 + 0.4 * fl_vn(flq * 55.0).x * (1.0 - smoothstep(0.01, 0.06, flfp))), aproad);
flalb *= 1.0 - 0.72 * aprub * (0.6 + 0.4 * smoothstep(0.2, 0.6, apwear));
flalb *= mix(1.0, 0.6, fldamp) * mix(1.0, 0.7, flpud);
flalb = mix(flalb, vec3(uApTone.x, uApTone.x * 0.98, uApTone.x * 0.93) * mix(1.0, 0.78, fldamp) * (0.75 + 0.5 * apwear), appaint * (1.0 - 0.75 * flpud));
flalb = mix(flalb, vec3(uApTone.w * 0.9, uApTone.w * 0.95, uApTone.w), apsteel);
diffuseColor.rgb = flalb;
float flr = uFlSurf.x * max(0.35, 1.0 + (uFlMaps.y * roughnessFactor - 1.0) * uFlMaps.z) * (0.85 + 0.3 * flslab.y) * (0.82 + 0.36 * fln.x);
flr = mix(flr, flr * 0.72, fllane) + 0.22 * flsc;
flr = mix(flr, 0.85, fldust * 0.8);
flr = mix(flr, flr * 0.45 + 0.02, fldamp);                    // a film of water fills the micro relief
flr = mix(flr, flr * 1.5 + 0.10, aproad * (1.0 - flpud));      // APRON: asphalt is a rougher mirror than a trowelled slab; paint is smoother; rubber kills the gloss; a rail's head is polished
flr = mix(flr, 0.5, 0.75 * aprub * (1.0 - flpud));
flr = mix(flr, 0.16, appaint * 0.6 * (1.0 - flpud));
flr = mix(flr, 0.12, apsteel);
flr = mix(flr, uFlSurf.y, flpud);
flr = max(flr, 0.18 * max(abs(fljb.x), abs(fljb.y)));         // no pin-sharp glints from the lips of the cuts
float flRough = clamp(flr, 0.0, 1.0); roughnessFactor = flRough;
vec3 flNw = inverseTransformDirection(normal, viewMatrix);
flNw = mix(flNw, uFlN, max(flpud, max(0.5 * fldust, 0.6 * fldamp)));      // water lies flat, a damp film fills the scratches, dust softens the relief
vec2 flslope = (flg * uFlMaps.w + fltilt) * (1.0 - flpud) + fljb * 0.12 - flg * (flpud * (1.0 - flpud) * 0.06);      // slab wave + tilt, joint lips, meniscus at the shore
// APRON: rings where a drop has landed on standing water (a short train of ripples that widens and dies)
vec2 apring = vec2(0.0);
for (int i = 0; i < 4; i++) { float age = uApRing[i].z; if (age >= 0.0) { vec2 d = flq - uApRing[i].xy; float r = length(d) + 1e-4, R = 0.02 + 0.42 * age, sg = 0.05 + 0.10 * age, e = exp(-(r - R) * (r - R) / (sg * sg));
    apring += d / r * (cos((r - R) * 150.0) * e * uApRing[i].w * exp(-age * 1.1) / (1.0 + 2.0 * r)) * (1.0 - smoothstep(0.004, 0.03, flfp)); } }
// the last of the rain: now and then a drop on any standing water (cells of 1.3 m, each with its own place and its own period: a function of the time alone)
if (flfp < 0.03 && flpud > 0.01) { vec2 c0 = floor(flq / 1.3 - 0.5);
  for (int j = 0; j < 4; j++) { vec2 cc = c0 + vec2(mod(float(j), 2.0), floor(float(j) * 0.5)), hh = fl_h22(cc + 17.3), d = flq - (cc + 0.2 + 0.6 * hh) * 1.3; float per = 1.9 + 2.8 * fract(hh.x * 7.31), age = mod(uApLook.w + hh.y * per, per);
    float r = length(d) + 1e-4, R = 0.015 + 0.40 * age, sg = 0.04 + 0.09 * age, e = exp(-(r - R) * (r - R) / (sg * sg));
    apring += d / r * (cos((r - R) * 160.0) * e * 0.38 * exp(-age * 1.5) * step(age, 1.7) / (1.0 + 2.0 * r)) * (1.0 - smoothstep(0.004, 0.03, flfp)); } }
flslope += apring * flpud;
flNw = normalize(flNw - uFlT * flslope.x - uFlB * flslope.y);
metalnessFactor = mix(metalnessFactor, 1.0, apsteel);
normal = normalize((viewMatrix * vec4(flNw, 0.0)).xyz);
`;

// After the environment lookup: replace its specular part by the planar reflection.
const REFLECT = /* glsl */`
vec3 flSpec = vec3(0.0), flDbg = uFlMisc.z > 6.5 ? vec3(flcrack, fljoint, flsc) : uFlMisc.z > 5.5 ? vec3(flh, fln) : vec3(flpud, fldamp, fldust);
#ifdef RE_IndirectSpecular
if (uFlCtl.x > 0.5) {
  radiance = vec3(0.0);
  vec3 flV = normalize(cameraPosition - vFlWorld); float fldv = distance(cameraPosition, vFlWorld);
  vec4 flA = uFlMat * vec4(vFlWorld, 1.0);
  float fliw = textureLod(tFlRefl, flA.xy / flA.w, 0.0).a;
  float flf = clamp(1.0 - flA.w * fliw, 0.0, 0.9995);          // share of the reflected path that lies beyond the floor: 0 at contact, 1 far away
  float fla = max(flRough * flRough, 2e-4), fla2 = fla * fla, flk = fldv * flf, flo = 1.0 - flf;
  vec3 flT1 = normalize(uFlT - flNw * dot(uFlT, flNw)), flT2 = cross(flNw, flT1);
  vec3 flVe = normalize(vec3(dot(flV, flT1), dot(flV, flT2), max(dot(flV, flNw), 0.015))); flV = flT1 * flVe.x + flT2 * flVe.y + flNw * flVe.z;
  // width of the lobe across the plane of incidence, in reflection texels -> mip level (the long axis is covered by the taps)
  vec4 flc0 = flA * flo + (uFlMat * vec4(reflect(-flV, flNw), 0.0)) * flk;
  vec3 flS = cross(flNw, flV); float flSl = dot(flS, flS); flS = flSl > 1e-8 ? flS * inversesqrt(flSl) : flT1;
  vec4 flcs = flA * flo + (uFlMat * vec4(reflect(-flV, normalize(flNw + flS * fla)), 0.0)) * flk;
  float flrpx = length((flcs.xy / flcs.w - flc0.xy / flc0.w) * uFlRes.xy);
  flrpx *= pow(clamp(sqrt(1.0 - flVe.z * flVe.z) / flVe.z, 1.0, 30.0), 0.25);      // a long thin lobe is covered by few taps: read a slightly coarser mip there
  float fllod = min(log2(max(flrpx * uFlRes.w, 1.0)), uFlRes.z);
  vec2 flu0 = uFlJit + vec2(fl_ign(gl_FragCoord.xy), fl_ign(gl_FragCoord.yx + vec2(47.0, 113.0)));
  float flF0 = mix(mix(uFlMisc.x, 0.02, flpud), 0.56, apsteel), flW = 0.0;
  for (int i = 0; i < FLOOR_TAPS; i++) {
    vec2 u = fract(flu0 + float(i) * vec2(0.7548776662, 0.5698402910));
    vec3 h = fl_vndf(flVe, fla, u), H = flT1 * h.x + flT2 * h.y + flNw * h.z;
    float vh = clamp(dot(flV, H), 0.0, 1.0); vec3 L = 2.0 * vh * H - flV;
    L -= uFlN * (2.0 * min(dot(L, uFlN), 0.0)); L = normalize(L + uFlN * 0.003);        // rays that dip under the floor bounce back up
    float nl = max(dot(flNw, L), 0.0), g1 = 2.0 * nl / (nl + sqrt(fla2 + (1.0 - fla2) * nl * nl) + 1e-6);
    float fr = flF0 + (1.0 - flF0) * pow(1.0 - vh, 5.0);
    vec4 c = flA * flo + (uFlMat * vec4(L, 0.0)) * flk;
    flSpec += textureLod(tFlRefl, c.xy / max(c.w, 1e-5), fllod).rgb * (fr * g1 * step(1e-5, c.w)); flW += fr * g1;
  }
  float flT = exp(-uFlHaze.a * min(flk / flo, 1000.0));          // haze between the floor and what it mirrors (a post-process haze cannot know that path)
  flSpec = (flSpec * flT + uFlHaze.rgb * (flW * (1.0 - flT))) * (uFlCtl.y / float(FLOOR_TAPS));
  if (uFlMisc.z > 1.5 && uFlMisc.z < 5.5) flDbg = uFlMisc.z < 2.5 ? textureLod(tFlRefl, flA.xy / flA.w, 0.0).rgb : uFlMisc.z < 3.5 ? vec3(flf) : uFlMisc.z < 4.5 ? vec3(fllod / uFlRes.z) : vec3(flRough);
}
#endif
`;

const RESOLVE = /* glsl */`
// Copies the mirrored scene into the mip-mapped target with 1 / view depth (recovered from the oblique depth buffer) in alpha. The mirrored image
// has its own defocus (its virtual depth, not the floor's), so it gets the same ghost-closing blur the engine gives every sub-frame:
// radius = circle of confusion / sqrt(spp), gathered only from pixels whose own circle reaches this one.
uniform sampler2D tColor, tDepth; uniform vec4 uM, uFill; uniform float uInvH; uniform vec2 uTexel, uAniso; varying vec2 vUv;
float invW(vec2 uv) { float d = texture2D(tDepth, uv).x; return d >= 0.99999 ? 0.0 : max((dot(uM.xy, uv * 2.0 - 1.0) + uM.z - d * uM.w) * uInvH, 0.0); }
vec3 col(vec2 uv) { vec3 c = texture2D(tColor, uv).rgb; float m = max(c.r, max(c.g, c.b)); return (!(m < 1e8) || !(m >= 0.0)) ? vec3(0.0) : max(c, 0.0); }
float fillR(vec2 uv) { return min(uFill.x * abs(invW(uv) - uFill.y), uFill.w); }      // uFill: x = texels per unit |1/z - 1/focus|, y = 1/focus, z = rotation, w = largest radius
void main() {
  float iw = invW(vUv); vec3 c = col(vUv);
  if (uFill.x > 0.0) {
    float rs = min(uFill.x * abs(iw - uFill.y), uFill.w);
    for (int i = 0; i < 4; i++) { float a = uFill.z + 1.5708 * float(i) + 0.7; rs = max(rs, fillR(vUv + vec2(cos(a), sin(a)) * uFill.w * 0.6 * uAniso * uTexel)); }
    if (rs > 0.6) { float ws = 1.0;
      for (int i = 0; i < 8; i++) { float fi = float(i), rr = sqrt((fi + 0.5) / 8.0) * rs, a = fi * 2.3999632 + uFill.z; vec2 uv = vUv + vec2(cos(a), sin(a)) * rr * uAniso * uTexel;
        float w = smoothstep(rr - 1.0, rr + 0.5, fillR(uv)); c += col(uv) * w; ws += w; }
      c /= ws; }
  }
  gl_FragColor = vec4(c, iw);
}`;

/* ------------------------------------------------------------------ the floor */

export function createApronMirror(engine, opts = {}) {
  const renderer = engine.renderer, maxAniso = renderer.capabilities.getMaxAnisotropy();
  const p = { width: 20, depth: 60, y: 0, center: [0, 0], resolutionScale: 0.5, tileSize: opts.textures ? 3 : 4, baseColor: 0x282b2e, roughness: 0.21, roughnessContrast: 2.2, puddleRoughness: 0.03, wetness: 0.6,
    dust: 0.35, dustColor: null, cracks: 1, reflectStrength: 1, excludeLayer: 30, taps: 4, lodBias: 0, f0: 0.04, slabWave: 0.004, slabTilt: 0.003, normalScale: 1, directSpecular: 1, directRoughnessMin: 0.13, areaSpecular: 0,
    haze: null, interval: 1, renderOrder: -1000, enabled: true, debug: 0, clipBias: 0.002, proceduralSize: 2048, seed: 11, beforeReflect: null, afterReflect: null, ...opts,
    puddles: { amount: 0.3, scale: 3, seed: 3, edge: 0.012, relief: 0.05, ...opts.puddles }, joints: { spacing: [4, 4], width: 0.006, offset: [0, 0], strength: 1, ...opts.joints },
    overscan: { side: 0.05, down: 0.18, ...opts.overscan }, aisles: opts.aisles || [] };
  const TAPS = Math.max(1, p.taps | 0), NA = Math.min(p.aisles.length, 8), AP = { road: opts.road || [], rails: opts.rails || [] }, NROAD = Math.max(2, AP.road.length), NRAIL = Math.max(1, AP.rails.length);

  // --- maps: the caller's set (cloned, so its own repeat / wrap settings stay untouched; the image is shared) or procedural concrete
  let tx = p.textures, gen = null;
  if (!tx || !tx.map) { gen = makeConcreteMaps({ size: p.proceduralSize, tileSize: p.tileSize, seed: p.seed, anisotropy: maxAniso }); tx = gen; }
  else { const own = { ...tx }; for (const k of ['map', 'normalMap', 'roughnessMap']) if (tx[k]) { const t = own[k] = tx[k].clone(); t.repeat.set(1, 1); t.offset.set(0, 0); t.rotation = 0; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.needsUpdate = true; } tx = own; }
  // the maps are normalised to their own means, so baseColor and roughness are the averages you get. Images that are still loading are measured later (in update).
  let mapMean = gen ? gen.mapMean : (tx.mapMean || 0), roughMean = gen ? gen.roughMean : (tx.roughMean || 0), reliefMean = gen ? 0.5 : -1;
  const measure = () => { if (!mapMean && tx.map) mapMean = meansOf(tx.map)?.lum || 0; if ((!roughMean || reliefMean < 0) && tx.roughnessMap) { const m = meansOf(tx.roughnessMap); if (m) { roughMean = roughMean || m.g; reliefMean = m.r; } } };      // R of an ARM map (AO) doubles as micro relief
  measure();

  // --- reflection targets: scene from the mirror camera (colour + depth), then colour + 1/depth with mips
  const rtOpts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, magFilter: THREE.LinearFilter, stencilBuffer: false };
  const rtRefl = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, minFilter: THREE.LinearFilter, depthBuffer: true });
  rtRefl.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); rtRefl.depthTexture.format = THREE.DepthFormat;
  const rtMip = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false });
  const resolve = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tColor: { value: rtRefl.texture }, tDepth: { value: rtRefl.depthTexture }, uM: { value: new THREE.Vector4() }, uInvH: { value: 1 },
    uFill: { value: new THREE.Vector4() }, uTexel: { value: new THREE.Vector2() }, uAniso: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: RESOLVE, depthTest: false, depthWrite: false }));

  // --- material
  const V4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) }), V3 = () => ({ value: new THREE.Vector3() });
  const U = { tFlRefl: { value: rtMip.texture }, uFlMat: { value: new THREE.Matrix4() }, uFlN: V3(), uFlT: V3(), uFlB: V3(), uFlRes: V4(4, 4, 0, 1), uFlCtl: V4(0, 1, 1, 0.13),
    uFlSurf: V4(), uFlPud: V4(), uFlMaps: V4(1, 1, 0, 0), uFlJoint: V4(4, 4, 0.006, 1), uFlSeed: V4(), uFlMisc: V4(0.04, 0.003, 0, 0), uFlDust: { value: new THREE.Color() }, uFlCrack: { value: 1 }, uFlAreaSpec: { value: 0 }, uFlHaze: V4(), uFlJit: { value: new THREE.Vector2() },
    uFlAisle: { value: Array.from({ length: Math.max(NA, 1) }, () => new THREE.Vector4(0, 1, 0, 0)) },
    // APRON
    tApMask: { value: opts.mask || null }, uApRect: V4(0, 0, 1, 1), uApRoad: { value: Array.from({ length: NROAD }, (_, i) => new THREE.Vector3(...(AP.road[i] || [1e5, 1e5 + i, i]))) }, uApRoadP: V4(3.5, AP.road.length > 1 ? 1 : 0, 9, 3), uApRoadB: V4(-1e6, 1e6, -1e6, 1e6),
    uApRail: { value: Array.from({ length: NRAIL }, (_, i) => new THREE.Vector4(...(AP.rails[i] || [1e5, 1e5, 1e5, 1e5 + 1]))) }, uApDrain: V4(1e5, 0.15, 0, 0), uApRing: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -1, 0)) },
    uApTone: V4(0.5, 0.03, 0.4, 0.3), uApLook: V4(1, 0, 0, 0) };
  if (opts.maskRect) { const r = opts.maskRect; U.uApRect.value.set(r[0], r[1], 1 / (r[2] - r[0]), 1 / (r[3] - r[1])); }
  if (opts.drain) U.uApDrain.value.set(...opts.drain); if (opts.roadP) U.uApRoadP.value.set(...opts.roadP);
  if (AP.road.length > 1) { const m = (opts.roadP ? opts.roadP[0] : 3.5) + 2.5, xs = AP.road.map(q => q[0]), zs = AP.road.map(q => q[1]); U.uApRoadB.value.set(Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...zs) - m, Math.max(...zs) + m); } if (opts.tone) U.uApTone.value.set(...opts.tone);
  const material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, map: tx.map || null, normalMap: tx.normalMap || null, roughnessMap: tx.roughnessMap || null });
  material.defines = { ...material.defines, FLOOR_TAPS: TAPS, FLOOR_AISLES: NA, AP_ROAD: NROAD, AP_RAILS: NRAIL };
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFlWorld; varying vec2 vFlLocal;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFlWorld = (modelMatrix * vec4(transformed, 1.0)).xyz; vFlLocal = transformed.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + PARS)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SURFACE)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.roughness = max(material.roughness, mix(uFlCtl.w, 0.065, flpud));')      // flat water cannot glint: there the lamp highlight may be as small as the bulb
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + REFLECT)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular += flSpec * flOcc; reflectedLight.directSpecular *= uFlCtl.z * flOcc; reflectedLight.directDiffuse *= 0.25 + 0.75 * flOcc; reflectedLight.indirectDiffuse *= 0.25 + 0.75 * flOcc;')
      .replace('#include <opaque_fragment>', 'if (uFlMisc.z > 0.5) outgoingLight = flDbg;\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => `apronmirror|${TAPS}|${NA}|${NROAD}|${NRAIL}`;

  // --- mesh: a quad in the local XZ plane, +Y up, uv in tiles
  const RC = opts.rect || [-p.width / 2, -p.depth / 2, p.width / 2, p.depth / 2], geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([RC[0], 0, RC[1], RC[2], 0, RC[1], RC[2], 0, RC[3], RC[0], 0, RC[3]], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([RC[0], RC[1], RC[2], RC[1], RC[2], RC[3], RC[0], RC[3]].map(v => v / p.tileSize), 2));
  geo.setIndex([0, 2, 1, 0, 3, 2]); geo.computeBoundingBox(); geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, material); mesh.name = 'open2-apron-mirror'; mesh.position.set(opts.rect ? 0 : p.center[0], p.y, opts.rect ? 0 : p.center[1]); mesh.receiveShadow = true; mesh.renderOrder = p.renderOrder;

  // --- the mirror pass
  const vcam = new THREE.PerspectiveCamera(); vcam.matrixAutoUpdate = false; vcam.matrixWorldAutoUpdate = false; vcam.name = 'floorMirrorCamera';
  const R = new THREE.Matrix4(), FLIP = new THREE.Matrix4().makeScale(-1, 1, 1), BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const n = new THREE.Vector3(), p0 = new THREE.Vector3(), camPos = new THREE.Vector3(), plane = new THREE.Plane(), C = new THREE.Vector4(), q = new THREE.Vector4();
  const frustum = new THREE.Frustum(), psm = new THREE.Matrix4(), box = new THREE.Box3(), stats = { renders: 0, skipped: 0 };
  const tmpColor = new THREE.Color(); let busy = false, lastKey = '', sample = 0, spp = 1;

  function renderMirror(r, scene, camera) {
    mesh.matrixWorld.extractBasis(U.uFlT.value, n, U.uFlB.value); U.uFlT.value.normalize(); U.uFlB.value.normalize(); n.normalize(); U.uFlN.value.copy(n);
    p0.setFromMatrixPosition(mesh.matrixWorld); camPos.setFromMatrixPosition(camera.matrixWorld);
    const d0 = n.dot(p0), H = n.dot(camPos) - d0; if (!(H > 0.01)) return false;                                   // camera at or under the floor
    box.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld); frustum.setFromProjectionMatrix(psm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (!frustum.intersectsBox(box)) return false;
    const prevRT = r.getRenderTarget(), W = prevRT ? prevRT.width : r.domElement.width, Hh = prevRT ? prevRT.height : r.domElement.height;
    const os = p.overscan, rw = Math.max(8, Math.round(W * p.resolutionScale * (1 + 2 * os.side))), rh = Math.max(8, Math.round(Hh * p.resolutionScale * (1 + 2 * os.side + os.down)));
    if (rtRefl.width !== rw || rtRefl.height !== rh) { rtRefl.setSize(rw, rh); rtMip.setSize(rw, rh); }
    // mirror camera = camera reflected in the plane, then flipped in x so that it is a proper (right-handed) camera and triangle winding survives
    R.set(1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, 2 * d0 * n.x, -2 * n.x * n.y, 1 - 2 * n.y * n.y, -2 * n.y * n.z, 2 * d0 * n.y, -2 * n.x * n.z, -2 * n.y * n.z, 1 - 2 * n.z * n.z, 2 * d0 * n.z, 0, 0, 0, 1);
    vcam.matrixWorld.multiplyMatrices(R, camera.matrixWorld).multiply(FLIP); vcam.matrixWorldInverse.multiplyMatrices(FLIP, camera.matrixWorldInverse).multiply(R);
    vcam.near = camera.near; vcam.far = camera.far; vcam.layers.mask = camera.layers.mask; if (p.excludeLayer != null) vcam.layers.disable(p.excludeLayer);
    const P = vcam.projectionMatrix.copy(camera.projectionMatrix), e = P.elements; e[8] = -e[8];                   // the real lens shear and jitter, mirrored in x
    plane.setFromNormalAndCoplanarPoint(n, p0.addScaledVector(n, -p.clipBias)).applyMatrix4(vcam.matrixWorldInverse); C.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    // overscan: widen the frustum a little on every side and more towards higher reflected rays (where the streaks come from)
    const ul = Math.hypot(C.x, C.y) || 1, ux = C.x / ul, uy = C.y / ul, s2 = 2 * os.side, dn = 2 * os.down;
    const eL = s2 + dn * Math.max(0, -ux), eR = s2 + dn * Math.max(0, ux), eB = s2 + dn * Math.max(0, -uy), eT = s2 + dn * Math.max(0, uy), sx = (2 + eL + eR) / 2, sy = (2 + eB + eT) / 2;
    e[0] /= sx; e[8] = (e[8] + (eR - eL) / 2) / sx; e[5] /= sy; e[9] = (e[9] + (eT - eB) / 2) / sy;
    U.uFlMat.value.multiplyMatrices(BIAS, P).multiply(vcam.matrixWorldInverse);
    // oblique near plane (Lengyel): everything under the floor is clipped, and depth becomes d = (height above floor / view depth) / cq
    q.set((Math.sign(C.x) + e[8]) / e[0], (Math.sign(C.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); const cq = C.dot(q); if (!(cq > 1e-7)) return false;
    const sc = 2 / cq; e[2] = C.x * sc; e[6] = C.y * sc; e[10] = C.z * sc + 1; e[14] = C.w * sc; vcam.projectionMatrixInverse.copy(P).invert();
    const ru = resolve.material.uniforms; ru.uM.value.set(C.x / e[0], C.y / e[5], C.x * e[8] / e[0] + C.y * e[9] / e[5] - C.z, cq); ru.uInvH.value = 1 / -C.w;
    // lens data for the ghost-closing blur of the mirrored image (the formula of the engine's accumulate pass, in reflection texels)
    const L = engine.lens, P0 = camera.projectionMatrix.elements[0], tpp = rw / (W * sx);                           // reflection texels per frame pixel
    ru.uFill.value.set(spp > 1 ? engine.fillBlur * Math.sqrt(Math.max(1, p.interval | 0) / spp) * (W / 2) * P0 * (L.focal * 0.001) / (2 * L.fstop) * L.bokehScale * tpp : 0, 1 / Math.max(L.focus, 0.05), U.uFlJit.value.x * 6.2831853, 40 * tpp * UHD.look(Hh));
    ru.uTexel.value.set(1 / rw, 1 / rh); ru.uAniso.value.set(1 / (L.squeeze || 1), 1);
    U.uFlRes.value.set(rw, rh, Math.max(0, Math.floor(Math.log2(Math.max(rw, rh))) - 2), Math.pow(2, p.lodBias) * Math.min(2, Math.max(0.75, Math.sqrt(128 / (TAPS * spp)))));      // fewer samples per frame -> coarser mips, same noise
    // render, touching as little renderer state as possible and putting all of it back
    const prevFace = r.getActiveCubeFace(), prevMip = r.getActiveMipmapLevel(), prevXr = r.xr.enabled, prevShadow = r.shadowMap.autoUpdate, prevAuto = r.autoClear, prevSceneAuto = scene.matrixWorldAutoUpdate;
    mesh.visible = false; r.xr.enabled = false; r.shadowMap.autoUpdate = false; r.autoClear = true; scene.matrixWorldAutoUpdate = false;
    try {
      if (p.beforeReflect) p.beforeReflect(vcam);
      r.setRenderTarget(rtRefl); r.state.buffers.depth.setMask(true); r.render(scene, vcam);
      r.setRenderTarget(rtMip); resolve.render(r);                                                                 // mips are generated when this render ends
    } finally {
      if (p.afterReflect) p.afterReflect();
      mesh.visible = true; r.xr.enabled = prevXr; r.shadowMap.autoUpdate = prevShadow; r.autoClear = prevAuto; scene.matrixWorldAutoUpdate = prevSceneAuto;
      r.setRenderTarget(prevRT, prevFace, prevMip);
    }
    stats.renders++; return true;
  }

  mesh.onBeforeRender = (r, scene, camera) => {
    if (busy) return;                                                         // a nested render of some other camera: leave the uniforms alone
    let on = p.enabled && camera === engine.camera;
    if (on) {
      const key = engine.ctx.frame + ':' + engine.ctx.t;
      if (sample % Math.max(1, p.interval | 0) === 0 || key !== lastKey || U.uFlCtl.value.x < 0.5) { busy = true; try { on = renderMirror(r, scene, camera); } finally { busy = false; } lastKey = key; } else stats.skipped++;
    }
    U.uFlCtl.value.x = on ? 1 : 0;
  };

  function update(t, ctx) {
    sample = ctx ? ctx.sample : 0; spp = ctx ? ctx.spp : 1; const f = ctx ? ctx.frame : 0, k = sample * TAPS;
    U.uFlJit.value.set((0.5 + k * R2[0] + hash01(f, 12)) % 1, (0.5 + k * R2[1] + hash01(f, 13)) % 1);
    if (p.excludeLayer != null) engine.camera.layers.enable(p.excludeLayer);
    const pd = p.puddles, j = p.joints, sr = mulberry32(pd.seed * 2654435761 >>> 0);
    U.uFlCtl.value.set(U.uFlCtl.value.x, p.reflectStrength, p.directSpecular, p.directRoughnessMin);
    U.uFlSurf.value.set(p.roughness, p.puddleRoughness, probit(1 - p.wetness), p.dust);
    U.uFlPud.value.set(pd.amount > 0 ? 0.488 + 0.143 * probit(pd.amount) : -1, 1 / pd.scale, pd.edge, pd.relief);      // the height field is close to normal(0.488, 0.143) (measured)
    if (!mapMean || !roughMean || reliefMean < 0) measure();
    U.uFlMaps.value.set(1 / (mapMean || 0.2), 1 / (roughMean || (tx.roughnessMap ? 0.5 : 1)), p.roughnessContrast, p.slabWave / pd.scale); toColor(material.color, p.baseColor); material.normalScale.setScalar((tx.normalScale || 1) * p.normalScale);
    U.uFlJoint.value.set(j.spacing[0], j.spacing[1], j.width, j.strength); U.uFlSeed.value.set(sr() * 200, sr() * 200, j.offset[0], j.offset[1]);
    U.uFlMisc.value.set(p.f0, p.slabTilt, p.debug, reliefMean < 0 ? 0.5 : reliefMean); U.uFlCrack.value = p.cracks; U.uFlAreaSpec.value = p.enabled ? p.areaSpecular : 1;
    const hz = p.haze, hc = hz && hz.density > 0 ? toColor(tmpColor, hz.color ?? 0) : null; U.uFlHaze.value.set(hc ? hc.r : 0, hc ? hc.g : 0, hc ? hc.b : 0, hc ? hz.density : 0);
    if (p.dustColor != null) toColor(U.uFlDust.value, p.dustColor); else { const c = toColor(U.uFlDust.value, p.baseColor), l = (c.r + c.g + c.b) / 3; c.setRGB(l * 1.45, l * 1.38, l * 1.28); }      // default dust: paler, slightly warm
    for (let i = 0; i < NA; i++) { const a = p.aisles[i]; U.uFlAisle.value[i].set(a.at, (a.width || 1.5) / 2, a.axis === 'x' ? 1 : 0, 0); }
  }
  update(0, null);

  const api = { mesh, update, material, uniforms: U, params: p, camera: vcam, target: rtMip, sceneTarget: rtRefl, stats,
    dispose() { rtRefl.dispose(); rtMip.dispose(); rtRefl.depthTexture.dispose(); resolve.dispose(); material.dispose(); geo.dispose(); for (const k of ['map', 'normalMap', 'roughnessMap']) if (tx[k]) tx[k].dispose(); } };
  Object.defineProperty(mesh, 'reflectiveFloor', { value: api });      // for code that holds only the scene: scene.getObjectByName('reflectiveFloor').reflectiveFloor
  return api;
}
