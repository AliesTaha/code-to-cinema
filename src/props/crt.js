// crt.js: the ministry data terminal (an early-1980s monitor in the spirit of a DEC VT220 / IBM 3278) and its keyboard, built procedurally.
// Units are metres. The prop's origin is on the desk top under the middle of the monitor; the screen faces +Z (towards the sitter), +Y is up.
// The monitor is 0.40 wide, 0.34 high on its tilt base, 0.38 deep, with a 12-inch 4:3 tube; the keyboard sits 0.26 m in front of the origin
// (layout.js: DESKTOP.monitor and DESKTOP.keyboard). The back of the monitor is flush with the back edge of a 0.62 m desk; the mains lead hangs behind it.
//
//   import { createCRT, createCRTCrowd } from '/src/props/crt.js';
//   const crt = createCRT({ phosphor: 'amber', unit: '0412' });  scene.add(crt.group);  await crt.ready;      // ready: label fonts drawn
//   crt.setTexture(term.texture);                    // a Terminal's canvas texture (white-on-black signal), see src/screen/terminal.js
//                                                    // (v10: its userData.soft, when there, is a map of where the beam is out of focus: there the raster lines run together)
//   crt.setKeyPresses(term.keyTimes());              // optional: keycaps dip when their character is typed
//   engine.onSubframe = (ts, ctx) => { ...; crt.update(ts, ctx); };       // flicker, hum bar, screen glow light (jittered: ctx.rand dims 20, 21)
//   crt.screenRect() -> { center, halfRight, halfUp, normal }  world-space rectangle of the lit raster (for reflections in other modules)
//   crt.focusPoint(v) -> world point to focus the lens on for sharp text (the phosphor sits behind 8 mm of glass: dust on the glass is then soft)
//   crt.keyAt('a')    -> { position (world, top of the keycap), index, legend } or null;   crt.keys: all 87 keys
//   crt.setPower(x)      tube drive: 0 off, 1 normal, 1.5 a surge (scales picture and glow light);  crt.uniforms.uBright.value = HDR level of lit text
//   crt.reflection       { enabled, distance, layers } when built with reflect: the glass mirrors the real scene (a second camera at the mirrored eye
//                        renders it each sub-frame, so a sitter's eyes or a lamp show in the dark glass, defocused as they should be). Costs one more
//                        scene render at `reflect` pixels square; set reflection.layers (a Layers mask) to leave the crowd out of it.
//   crt.rail             when built with rail: { set(i, level), setAll([..10]) } ten jewel pilot lamps 01-10 on a brass strip with an engraved 0.50 tick.
//
// createCRT options: phosphor 'amber' | 'green' | 'white'; brightness (HDR radiance of lit text, default 5.5); power 0..1; tilt (degrees back, default 5);
//   keyboard (true), keyboardOffset [x, y, z] (default [0, 0, 0.26]), keyboardYaw (radians), cable (true), cableSide (-1 left, +1 right);
//   glow (candela of the screen-glow light for a typical page, default 1.6; 0 = no light; it follows the amount of text on screen),
//   shadow (the glow light casts shadows, default true: one more 2048 shadow map of everything within 3.5 m; pass false when several terminals share a shot);
//   casingColor, bezelColor, keyColor, modColor (hex), alarmColor (second phosphor colour for Terminal's 'alarm' attribute), dust 0..1, wear 0..1,
//   burnIn 0..1 (ghost of the status line in the phosphor), unit (text on the inventory label and rating plate), seed, envMap (override for the glass),
//   reflect (false | true = 768 | size in pixels), rail (false), railGlow (HDR level of a lit rail lamp, default 45).
// Depth-buffer AO: glowing materials here write alpha = share of their radiance that is reflected light (0 = pure emitter), for an AO pass to use as its
//   weight; and from 0.62 m away the tube and bezel write their depth squeezed against the casing's front plane, so AO does not read the recess as a pit
//   (true depth again inside 0.42 m, where a macro focus needs it). Under the engine's default AO the keyboard and chin still go dark: see lab/crt.
//
//   const crowd = createCRTCrowd(448, { phosphor: 'amber' });  scene.add(crowd.group);  await crowd.ready;
//   crowd.setInstance(i, { position: [x, y, z] (desk top under the monitor), rotationY, phase (0..1), brightness (0 = off .. 1.5), page (0..7) });
//   engine.onSubframe = (ts) => crowd.update(ts);
//   crowd.meshes = [body, screens(, pools)]: light instanced versions (about 660 triangles a desk, three draw calls in all) with an atlas of 8 scrolling
//   text pages; each screen also lights its own keyboard and throws a pool on the desk (pool: false to drop the additive desk cards).
//   options: phosphor, brightness (5), glow (candela, 1.6), pages ([[line, ...] x 8], 80 columns x 48 lines each), pool, poolHeight, poolAlbedo, tilt, seed.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadFont } from '../screen/terminal.js';

const U1 = 0.01905;                                    // one key unit
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PHOSPHOR = {      // linear RGB: dim tail, body, hot core
  amber: { deep: [1.0, 0.17, 0.0], mid: [1.0, 0.41, 0.01], hot: [1.0, 0.66, 0.27] },        // body close to #FFB000
  green: { deep: [0.03, 0.75, 0.10], mid: [0.16, 1.0, 0.24], hot: [0.66, 1.0, 0.72] },
  white: { deep: [0.50, 0.62, 1.0], mid: [0.80, 0.90, 1.0], hot: [1.0, 1.0, 1.0] },
};

// Alpha convention: every glowing material here writes alpha = the share of its radiance that is reflected light (0 = pure emitter).
// A depth-buffer AO pass should use it as its weight, so that a recessed, self-lit screen is not darkened like a shadowed surface.
const ALPHA_MASK = /* glsl */`{ float lE = dot(totalEmissiveRadiance, vec3(0.3333)), lO = dot(outgoingLight, vec3(0.3333)); gl_FragColor.a = clamp(1.0 - lE / max(lO, 1e-5), 0.0, 1.0); }`;
function selfLit(m) { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 0.0;'); }; m.customProgramCacheKey = () => 'crt-selflit'; return m; }

// A depth-buffer AO pass reads the tube's recess as a pit and darkens the picture in it. From 0.62 m away or more the tube and its bezel therefore write
// their depth squeezed (to 5 % of the recess) against the casing's front plane: the image is untouched, the order of surfaces is kept, AO sees a
// nearly flat panel; closer than 0.42 m the true depth is written, so a macro focus pull and its fill blur stay exact. uFlatZ = the plane's object z.
const FLAT_VERT_PARS = /* glsl */`uniform float uFlatZ; varying vec4 vFlatPlane; varying vec2 vFlatProj;`;
const FLAT_VERT_MAIN = /* glsl */`{
  #ifdef USE_INSTANCING
  mat4 fm = modelViewMatrix * instanceMatrix;
  #else
  mat4 fm = modelViewMatrix;
  #endif
  vec3 fn = normalize(mat3(fm) * vec3(0.0, 0.0, 1.0)); vFlatPlane = vec4(fn, dot(fn, (fm * vec4(0.0, 0.0, uFlatZ, 1.0)).xyz)); vFlatProj = vec2(projectionMatrix[2][2], projectionMatrix[3][2]); }`;
const FLAT_FRAG_PARS = /* glsl */`varying vec4 vFlatPlane; varying vec2 vFlatProj;`;
const FLAT_FRAG_MAIN = /* glsl */`{ vec3 fp = -vViewPosition; float fd = dot(fp, vFlatPlane.xyz), ft = fd < -1e-4 ? clamp(vFlatPlane.w / fd, 0.6, 1.0) : 1.0, fk = smoothstep(0.42, 0.62, ft * length(fp)) * 0.95;      // the same squeeze for everything on one view ray, so the order of surfaces holds
  float fz = fp.z * mix(1.0, ft, fk); gl_FragDepth = 0.5 * (vFlatProj.x * fz + vFlatProj.y) / (-fz) + 0.5; }`;

// ------------------------------------------------------------------------------------------------ fonts and canvases
let fontsReady = null;
const LABEL = '"CRT Label", "Barlow Condensed", "Helvetica Neue", Arial, sans-serif';
function loadFonts() {
  if (!fontsReady) fontsReady = (async () => {
    try { const r = await fetch('/assets/fonts/BarlowCondensed-SemiBold.ttf'); if (!r.ok) return false; const f = new FontFace('CRT Label', await r.arrayBuffer()); await f.load(); document.fonts.add(f); return true; } catch (e) { return false; }
  })();
  return fontsReady;
}
function canvasTexture(w, h, draw, { srgb = true, flipY = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.flipY = flipY;
  t.userData.redraw = () => { const g = c.getContext('2d'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); draw(g, w, h); g.restore(); t.needsUpdate = true; }; t.userData.redraw(); return t;
}

// ------------------------------------------------------------------------------------------------ geometry: lofted rounded rectangles
/** Points of a rounded rectangle { hw, hh, rc, cx, cy }, counter-clockwise seen from +Z: [{ x, y, nx, ny, c (1 on a corner arc) }]. */
function ringPoints(p, nc, nx, ny) {
  const hw = Math.max(p.hw, 1e-5), hh = Math.max(p.hh, 1e-5), rc = Math.max(1e-5, Math.min(p.rc, hw, hh)), cx = p.cx || 0, cy = p.cy || 0, ex = hw - rc, ey = hh - rc, out = [];
  const edge = (x0, y0, x1, y1, n, ux, uy) => { for (let i = 1; i < n; i++) out.push({ x: cx + lerp(x0, x1, i / n), y: cy + lerp(y0, y1, i / n), nx: ux, ny: uy, c: 0 }); };
  const arc = (ox, oy, a0) => { for (let i = 0; i <= nc; i++) { const a = a0 + (Math.PI / 2) * i / nc; out.push({ x: cx + ox + rc * Math.cos(a), y: cy + oy + rc * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a), c: 1 }); } };
  edge(hw, -ey, hw, ey, ny, 1, 0); arc(ex, ey, 0); edge(ex, hh, -ex, hh, nx, 0, 1); arc(-ex, ey, Math.PI / 2);
  edge(-hw, ey, -hw, -ey, ny, -1, 0); arc(-ex, -ey, Math.PI); edge(-ex, -hh, ex, -hh, nx, 0, -1); arc(ex, -ey, 1.5 * Math.PI);
  return out;
}
const inset = (b, d, z, extra) => ({ hw: b.hw - d, hh: b.hh - d, rc: Math.max(b.rc - d, 0.0003), cx: b.cx || 0, cy: b.cy || 0, z, ...extra });
const lerpRing = (a, b, t, extra) => ({ hw: lerp(a.hw, b.hw, t), hh: lerp(a.hh, b.hh, t), rc: lerp(a.rc, b.rc, t), cx: lerp(a.cx || 0, b.cx || 0, t), cy: lerp(a.cy || 0, b.cy || 0, t), z: lerp(a.z, b.z, t), ...extra });
/**
 * Loft a skin through rings (each a rounded rectangle at height z, or explicit `pts`), in order, the solid on the left when the rings climb +Z.
 * Ring fields: z | zf(x, y), edge (0..1 exposed convex edge, wears), cav (0..1 crease, gathers dust), hard (start a new smoothing group), top (flag).
 * Options: nc / nx / ny segments per corner / long edge / short edge, capStart, capEnd (true = flat, 'smooth' = shares the ring), matrix.
 */
function loft(rings, { nc = 5, nx = 5, ny = 4, capStart = false, capEnd = false, matrix = null } = {}) {
  const P = rings.map(r => { if (r.pts) return r.pts; const pts = ringPoints(r, nc, nx, ny); for (const p of pts) p.z = r.zf ? r.zf(p.x, p.y) : r.z; return pts; });
  const N = P.length, M = P[0].length, pos = [], nor = [], uv = [], wear = [], top = [], idx = [], a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3();
  let vAcc = 0;
  for (let i = 0; i < N; i++) {
    const r = rings[i], up = i + 1 < N && !rings[i + 1].hard ? P[i + 1] : P[i], dn = i > 0 && !r.hard ? P[i - 1] : P[i];
    if (i > 0) vAcc += Math.hypot(P[i][0].x - P[i - 1][0].x, P[i][0].y - P[i - 1][0].y, P[i][0].z - P[i - 1][0].z);
    for (let j = 0; j < M; j++) {
      const p = P[i][j], pa = P[i][(j + 1) % M], pb = P[i][(j + M - 1) % M], dxy = Math.hypot(pa.x - pb.x, pa.y - pb.y), nl = Math.hypot(p.nx, p.ny) || 1;
      a.set(-p.ny / nl, p.nx / nl, dxy > 1e-7 ? (pa.z - pb.z) / dxy : 0); b.set(up[j].x - dn[j].x, up[j].y - dn[j].y, up[j].z - dn[j].z);
      v.crossVectors(a, b); if (v.lengthSq() < 1e-18) v.set(p.nx, p.ny, 0); v.normalize();
      pos.push(p.x, p.y, p.z); nor.push(v.x, v.y, v.z); uv.push(j / M, vAcc); wear.push(Math.max(r.edge || 0, p.c * (r.corner ?? 0.3)), r.cav || 0); top.push(r.top || 0);
    }
  }
  for (let i = 0; i + 1 < N; i++) { if (rings[i + 1].hard) continue; for (let j = 0; j < M; j++) { const A = i * M + j, B = i * M + (j + 1) % M; idx.push(A, B, B + M, A, B + M, A + M); } }
  const cap = (i, sign, mode) => {
    const pts = P[i], c = { x: 0, y: 0, z: 0 }; for (const p of pts) { c.x += p.x / M; c.y += p.y / M; c.z += p.z / M; }
    v.set(0, 0, 0); for (let j = 0; j < M; j++) { const p = pts[j], q = pts[(j + 1) % M]; v.x += (p.y - q.y) * (p.z + q.z); v.y += (p.z - q.z) * (p.x + q.x); v.z += (p.x - q.x) * (p.y + q.y); }   // Newell normal
    v.normalize().multiplyScalar(sign); const r = rings[i], base = pos.length / 3; let first = i * M;
    if (mode === 'smooth') { if (r.zf) c.z = r.zf(c.x, c.y); } else { first = base + 1; }
    pos.push(c.x, c.y, c.z); nor.push(v.x, v.y, v.z); uv.push(0.5, vAcc); wear.push(0, r.cav || 0); top.push(r.top || 0);
    if (mode !== 'smooth') for (const p of pts) { pos.push(p.x, p.y, p.z); nor.push(v.x, v.y, v.z); uv.push(0.5, vAcc); wear.push(0, r.cav || 0); top.push(r.top || 0); }
    for (let j = 0; j < M; j++) { const A = first + j, B = first + (j + 1) % M; if (sign > 0) idx.push(base, A, B); else idx.push(base, B, A); }
  };
  if (capStart) cap(0, -1, capStart); if (capEnd) cap(N - 1, 1, capEnd);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aWear', new THREE.Float32BufferAttribute(wear, 2)); g.setAttribute('aTop', new THREE.Float32BufferAttribute(top, 1)); g.setIndex(idx);
  if (matrix) g.applyMatrix4(matrix);
  return g;
}
const UPRIGHT = new THREE.Matrix4().makeRotationX(-Math.PI / 2);      // loft space (x, y, z) -> (x, z, -y): rings lie flat, the loft climbs +Y, loft +y points to the back
/** Tube swept along fn(t) -> Vector3, t in 0..1. */
function sweep(fn, n, radius, radial = 6) {
  const pos = [], nor = [], idx = [], p = new THREE.Vector3(), q = new THREE.Vector3(), T = new THREE.Vector3(), Nn = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), e = 0.5 / n;
  for (let i = 0; i <= n; i++) {
    const t = i / n; fn(t, p); fn(Math.min(1, t + e), q); T.copy(q); fn(Math.max(0, t - e), q); T.sub(q).normalize();
    Nn.crossVectors(T, up); if (Nn.lengthSq() < 1e-8) Nn.set(1, 0, 0); Nn.normalize(); B.crossVectors(T, Nn);
    for (let k = 0; k < radial; k++) { const a = (k / radial) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = Nn.x * c + B.x * s, y = Nn.y * c + B.y * s, z = Nn.z * c + B.z * s; pos.push(p.x + x * radius, p.y + y * radius, p.z + z * radius); nor.push(x, y, z); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < radial; k++) { const A = i * radial + k, Bq = i * radial + (k + 1) % radial; idx.push(A, A + radial, Bq + radial, A, Bq + radial, Bq); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

// ------------------------------------------------------------------------------------------------ aged ABS: a MeshStandardMaterial with procedural grain, wear and dust
const NOISE = /* glsl */`
float ph13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float pn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(ph13(i), ph13(i + vec3(1, 0, 0)), f.x), mix(ph13(i + vec3(0, 1, 0)), ph13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(ph13(i + vec3(0, 0, 1)), ph13(i + vec3(1, 0, 1)), f.x), mix(ph13(i + vec3(0, 1, 1)), ph13(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float pfbm(vec3 p) { return 0.5 * pn3(p) + 0.3 * pn3(p * 2.03 + 7.1) + 0.2 * pn3(p * 4.1 + 3.3); }
`;
const PLASTIC_VERT_PARS = /* glsl */`
attribute vec2 aWear; attribute float aTop; varying vec3 vOP; varying vec3 vON; varying vec2 vWear;
#ifdef KEYCAP
attribute vec4 aKey; attribute vec2 aTopUV; varying vec4 vKey; varying vec4 vTop; varying vec2 vLuv;
#endif
`;
const PLASTIC_VERT_MAIN = /* glsl */`
vOP = position; vON = normal; vWear = aWear;
#ifdef KEYCAP
vKey = aKey; vTop = vec4(aTopUV, aTop, 0.0); vLuv = uv; vOP += vec3(aKey.w * 7.31, aKey.w * 3.17, aKey.w * 5.3);
#endif
`;
const PLASTIC_FRAG_PARS = NOISE + /* glsl */`
uniform float uGrain, uDust, uWear, uAge, uSeed; varying vec3 vOP; varying vec3 vON; varying vec2 vWear;
#ifdef KEYCAP
uniform sampler2D uLegend; varying vec4 vKey; varying vec4 vTop; varying vec2 vLuv;
#endif
#ifdef SPILL
uniform vec3 uSpillCol; uniform vec4 uSpillRect;      // radiance of the lit raster; its centre y and z, half width, half height (object space, facing +Z)
#endif
#ifdef SLOTS
uniform vec4 uSlotTop, uSlotSide; uniform vec4 uSlotTopZ, uSlotSideP;      // top: pitch, half count, half width, half length; rows at z; side: y centre, z centre
float slotSdf(vec2 p, vec4 s) { float i = clamp(floor(p.x / s.x + 0.5), -s.y, s.y); p.x -= i * s.x; p.y = max(abs(p.y) - (s.w - s.z), 0.0); return length(p) - s.z; }
#endif
// moulded surface height in metres: spark-eroded grain (0.25 mm), orange peel (1 mm), sink marks (2 cm)
float plasticH(vec3 p, float fine, float meso) {
  return uGrain * (fine * 0.000026 * (pn3(p * 4200.0) + 0.6 * pn3(p * 9300.0 + 5.0)) + meso * 0.00004 * pn3(p * 950.0 + 2.0) + 0.00010 * pn3(p * 60.0 + 9.0));
}
vec3 bumpN(vec3 N, float h0, float hx, float hy) {
  vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition), r1 = cross(dpdy, N), r2 = cross(N, dpdx); float det = dot(dpdx, r1);
  return normalize(abs(det) * N - sign(det) * ((hx - h0) * r1 + (hy - h0) * r2));
}
`;
const PLASTIC_FRAG_MAIN = /* glsl */`
{
  vec3 pp = vOP + uSeed, dpx = dFdx(vOP), dpy = dFdy(vOP); float px = max(length(dpx), length(dpy));
  #ifdef SLOTS
  { float sd = 1.0;
    if (vON.y > 0.75) sd = min(slotSdf(vec2(vOP.x, vOP.z - uSlotTopZ.x), uSlotTop), slotSdf(vec2(vOP.x, vOP.z - uSlotTopZ.y), uSlotTop));
    else if (abs(vON.x) > 0.75) sd = slotSdf(vec2(vOP.y - uSlotSideP.x, vOP.z - uSlotSideP.y), uSlotSide);
    if (sd < 0.0) discard; }
  float rearPart = step(vOP.z, uSlotTopZ.z);                                                                 // the rear housing is a separate moulding: a shade off the front frame
  #else
  float rearPart = 0.0;
  #endif
  float fFine = 1.0 - smoothstep(0.3, 0.8, px * 4200.0), fMeso = 1.0 - smoothstep(0.3, 0.8, px * 950.0);
  float tone = pfbm(pp * 9.0 + 1.7), shine = 0.0;
  #ifdef KEYCAP
  float isTop = smoothstep(0.90, 0.99, vTop.z), kwear = vKey.z;
  shine = isTop * kwear * (1.0 - smoothstep(0.25, 1.0, max(abs(vTop.x), abs(vTop.y)))) * (0.55 + 0.45 * pn3(pp * 260.0));      // fingers polish the dish
  fFine *= 1.0 - 0.9 * shine;
  #endif
  float h0 = plasticH(pp, fFine, fMeso), hx = plasticH(pp + dpx, fFine, fMeso), hy = plasticH(pp + dpy, fFine, fMeso);
  normal = bumpN(normal, h0, hx, hy);
  diffuseColor.rgb *= (0.89 + 0.22 * tone) * mix(vec3(1.0), vec3(0.90, 0.93, 0.89), rearPart); roughnessFactor += 0.035 * rearPart;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.03, 0.78), uAge * smoothstep(0.35, 0.8, pfbm(pp * 5.0 + 11.0)));      // patchy yellowing
  float smudge = smoothstep(0.45, 0.78, pfbm(pp * 23.0 + 4.0));
  roughnessFactor += 0.12 * (tone - 0.5) - 0.17 * smudge * uWear + (1.0 - fFine) * 0.04;
  float wear = uWear * smoothstep(0.30, 0.75, vWear.x * (0.5 + 0.95 * pn3(pp * 170.0)));                // exposed edges: grain rubbed smooth, a touch paler
  roughnessFactor -= 0.20 * wear; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.30 + 0.010, 0.6 * wear);
  #ifdef KEYCAP
  vec2 tile = (vKey.xy + clamp(vLuv, 0.02, 0.98)) / vec2(16.0, 8.0);
  float ink = texture2D(uLegend, tile).r * isTop * step(vLuv.x, 0.99) * step(vLuv.y, 0.99);
  ink *= 1.0 - 0.6 * smoothstep(0.62, 1.10, kwear * (0.35 + 0.9 * pn3(pp * 420.0)));                   // legends rub off the busy keys
  // v11 owner21 deskrich: the homing bars of F and J (the legend picture's green channel: a bar 0.28 mm proud, rubbed pale and smooth), and every legend lies
  //   a twentieth of a millimetre INTO its cap (a filled engraving). Shading only: no cap's surface moves under a finger.
  { vec4 kL = texture2D(uLegend, tile); float kG = clamp(kL.g - kL.r, 0.0, 1.0) * isTop, kH = 0.00028 * kG - 0.00005 * ink * fFine;
    normal = bumpN(normal, kH, kH + dFdx(kH), kH + dFdy(kH)); diffuseColor.rgb *= 1.0 + 0.16 * kG; roughnessFactor -= 0.14 * kG; }
  float lum = dot(diffuseColor.rgb, vec3(0.3333));
  diffuseColor.rgb = mix(diffuseColor.rgb, lum > 0.10 ? vec3(0.016, 0.018, 0.016) : vec3(0.60, 0.58, 0.50), 0.93 * ink);
  roughnessFactor = mix(roughnessFactor, 0.20, 0.85 * shine);
  diffuseColor.rgb *= 1.0 - 0.10 * shine;
  #endif
  float up = smoothstep(0.25, 0.95, vON.y);
  float grime = uDust * vWear.y * (0.6 + 0.4 * pn3(pp * 380.0));                                           // creases hold dark dirt
  diffuseColor.rgb *= 1.0 - 0.55 * grime; roughnessFactor += 0.25 * grime;
  float dust = uDust * clamp(up * (0.25 + 0.75 * pfbm(pp * 31.0 + 2.0)) * (1.0 - 0.8 * shine) + 0.25 * vWear.y, 0.0, 1.0);
  dust += uDust * fFine * up * 0.5 * step(0.972, pn3(pp * 2600.0));                                         // single specks and fibres
  dust = clamp(dust, 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.285, 0.26), 0.5 * dust);
  roughnessFactor = clamp(mix(roughnessFactor, 0.95, 0.75 * dust), 0.08, 1.0);
  #ifdef SPILL
  { float E = 0.0; vec3 sn = normalize(vON);                                                               // the screen lights its own bezel: six points on the raster
    for (int ix = 0; ix < 3; ix++) for (int iy = 0; iy < 2; iy++) {
      vec3 L = vec3((float(ix) - 1.0) * 0.667 * uSpillRect.z, uSpillRect.x + (float(iy) - 0.5) * uSpillRect.w, uSpillRect.y) - vOP; float d2 = dot(L, L); L *= inversesqrt(d2);
      E += max(dot(sn, L), 0.0) * max(-L.z, 0.0) / (d2 + 0.0004); }
    totalEmissiveRadiance += diffuseColor.rgb * uSpillCol * (E * uSpillRect.z * uSpillRect.w * 0.2122); }
  #endif
}
`;
function plastic({ color = 0x595f55, roughness = 0.5, grain = 1, dust = 0.5, wear = 0.6, age = 0.4, seed = 0, slots = null, legend = null, spill = null, flatZ = null, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, side });
  const U = { uGrain: { value: grain }, uDust: { value: dust }, uWear: { value: wear }, uAge: { value: age }, uSeed: { value: seed * 0.371 } };
  if (legend) { U.uLegend = { value: legend }; m.defines.KEYCAP = ''; }
  if (slots) { Object.assign(U, slots); m.defines.SLOTS = ''; }
  if (spill) { Object.assign(U, spill); m.defines.SPILL = ''; }
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + PLASTIC_VERT_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + PLASTIC_VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PLASTIC_FRAG_PARS).replace('#include <normal_fragment_maps>', PLASTIC_FRAG_MAIN);
    if (spill) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + ALPHA_MASK);
    if (flatZ !== null) { sh.uniforms.uFlatZ = { value: flatZ };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + FLAT_VERT_PARS).replace('#include <project_vertex>', '#include <project_vertex>\n' + FLAT_VERT_MAIN);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FLAT_FRAG_PARS).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + FLAT_FRAG_MAIN); }
  };
  m.customProgramCacheKey = () => 'crt-plastic' + (legend ? '-k' : '') + (slots ? '-s' : '') + (spill ? '-g' : '') + (flatZ !== null ? '-f' : '');
  m.userData.uniforms = U; return m;
}

// ------------------------------------------------------------------------------------------------ the tube: phosphor behind glass (one MeshPhysicalMaterial: lit grey face + emission, clearcoat = the glass)
const TUBE_VERT_PARS = /* glsl */`varying vec2 vTubeUv; varying vec3 vTubeT; varying vec3 vTubeB;`;
const TUBE_VERT_MAIN = /* glsl */`vTubeUv = uv; vTubeT = normalize(normalMatrix * vec3(1.0, 0.0, 0.0)); vTubeB = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));`;
const TUBE_FRAG_PARS = /* glsl */`
uniform sampler2D uTex, uBurn, uSoft; uniform vec2 uTexSize, uSize, uRasterScale; uniform vec3 uColDeep, uColMid, uColHot, uColAlt;      // uSoft (v10): where the beam is out of focus, 0..1 (a Terminal's softTexture)
uniform vec3 uAcc;      // v11 owner27 deskfuture5: the accent ink's colour (screens6: the Eye's cold blue; on a candidate's flat panel: its own colour)
uniform vec3 uRim;       // v11 owner27 deskfuture2: the hair-line round a flat panel's picture (colour x level; 0 = none)
uniform float uFlat;      // v11 owner27 deskfuture: 1 = a flat panel (no raster lines, no vignette)
uniform float uCrisp;      // v11 owner18 files4: 0 = the tube as it was, 1 = crisper (the owner: "the screen monitors themselves throughout the entire video could be made with higher quality"): a wider video amplifier (less smear along a line), a tighter spot at high drive, less light scattered in the faceplate
uniform float uTime, uScan, uDots, uBright, uRaster, uPower, uPhase, uGlass, uBarrel, uHalo, uMask, uScanDepth, uGrainP, uDustG, uSmear, uFlicker, uHum, uSeedT, uBurnAmt;
#ifdef PLANAR
uniform sampler2D uRefl, uReflDepth; uniform mat4 uReflVP; uniform float uReflOn, uReflDist;
#endif
varying vec2 vTubeUv; varying vec3 vTubeT; varying vec3 vTubeB;
float tubeDust = 0.0, tubeSmear = 0.0;
float th21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float tn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(th21(i), th21(i + vec2(1., 0.)), f.x), mix(th21(i + vec2(0., 1.)), th21(i + vec2(1., 1.)), f.x), f.y); }
float tfbm(vec2 p) { return 0.5 * tn2(p) + 0.3 * tn2(p * 2.07 + 13.1) + 0.2 * tn2(p * 4.3 + 5.7); }
vec2 tSig(vec2 uv, float lod) { return textureLod(uTex, uv, lod).rg; }                 // r = signal, g = signal of the normal-colour text (alarm text has none)
// the video signal along one raster line, band-limited like a video amplifier (a short smear trails to the right)
vec2 tLine(float row, float x, float lod, float soft) { float v = (row + 0.5) / uScan, d = soft / uDots;
  return 0.40 * tSig(vec2(x, v), lod) + 0.26 * (tSig(vec2(x - d, v), lod) + tSig(vec2(x + d, v), lod)) + 0.08 * tSig(vec2(x - 2.4 * d, v), lod); }
// the beam's gaussian spot across a raster line; it widens as it gets brighter; unit mean so far and near views agree
float tBeam(float e, float d) { float s = mix(0.19, mix(0.33, 0.26, uCrisp), clamp(e, 0.0, 1.0));      // v11 owner18 files4: (0.33: a bright stroke's lines ran together)
  return e * exp(-d * d / (2.0 * s * s)) / (2.5066 * s); }
vec3 tChroma(float x) { return mix(mix(uColDeep, uColMid, smoothstep(0.0, 0.5, x)), uColHot, smoothstep(0.6, 1.7, x)); }
`;
const TUBE_FRAG_MAIN = /* glsl */`
{
  // --- the phosphor lies uGlass metres behind the glass: follow the refracted view ray down to it (parallax, and focus depth for the lens)
  vec3 tV = normalize(vViewPosition), tN = nonPerturbedNormal, tR = refract(-tV, tN, 0.658), tD = tR * (uGlass / max(-dot(tR, tN), 0.3));
  vec2 puv = vTubeUv + vec2(dot(tD, normalize(vTubeT)), dot(tD, normalize(vTubeB))) / uSize;
  // --- the raster: a scanned rectangle a little smaller than the face, bowed outwards by the deflection yoke
  vec2 i0 = (puv - 0.5) * 2.0 / uRasterScale, im = i0 / (1.0 + uBarrel * (1.0 - i0.yx * i0.yx)), iuv = im * 0.5 + 0.5;
  vec2 ed = 1.0 - smoothstep(vec2(0.992, 0.989), vec2(1.0), abs(im)); float inside = ed.x * ed.y;
  float sy = iuv.y * uScan, row = floor(sy), fy = sy - row - 0.5;
  float ppl = 1.0 / max(fwidth(sy), 1e-4), sharp = smoothstep(1.7, 3.6, ppl) * (1.0 - uFlat);      // v11 owner27 deskfuture: (x (1 - uFlat))            // screen pixels per raster line
  vec2 farS = texture2D(uTex, iuv).rg, altS = farS; float farE = uRaster + (1.0 - uRaster) * farS.r, e = farE, lod = clamp(log2(max(fwidth(iuv.x) * uTexSize.x, 1.0)), 0.0, 1.5);
  if (sharp > 0.0) {
    float soft = mix(0.55 + 0.5 * dot(im, im), 0.34 + 0.26 * dot(im, im), uCrisp);      // v11 owner18 files4: (was 0.55 + 0.5 r2)                                                                                       // focus softens towards the corners
    float nb = fy > 0.0 ? 1.0 : -1.0; vec2 s0 = tLine(row, iuv.x, lod, soft), s1 = tLine(row + nb, iuv.x, lod, soft);
    float e0 = uRaster + (1.0 - uRaster) * s0.r, e1 = uRaster + (1.0 - uRaster) * s1.r;
    // (v10) where the terminal holds a phrase and lets the rest go soft, the beam itself is out of focus there: its spot is wider than the line pitch, so the
    // raster lines run together (the same light, spread evenly between the two nearest lines); a soft picture drawn in sharp lines would read as a blurred signal, not as soft glass
    float sf = texture2D(uSoft, iuv).r;
    e = mix(farE, mix(mix(e0, tBeam(e0, fy) + tBeam(e1, fy - nb), uScanDepth), mix(e0, e1, abs(fy)), sf), sharp); altS = mix(farS, mix(s0, s1, 0.5 * smoothstep(0.25, 0.5, abs(fy))), sharp);
  }
  vec3 sig3 = texture2D(uTex, iuv).rgb; float grn = clamp(1.0 - sig3.b / max(sig3.g, 0.02), 0.0, 1.0) * step(0.03, sig3.g);      // v11 owner12 files3: share of GREEN ink here: a third colour of the signal, (level, level, 0). Every other ink has blue = green (grey) or green = 0 (the alarm colour): grn is 0 there
  float acc = clamp((sig3.g - sig3.r) / max(sig3.g, 0.02) * 2.0, 0.0, 1.0) * step(0.03, sig3.g) * (1.0 - grn);      // v11 owner27 deskfuture5: (screens6's line) share of ACCENT ink: a fourth colour of the signal, (level / 2, level, level)
  float alt = clamp(1.0 - altS.g / max(altS.r, 0.02), 0.0, 1.0) * step(0.03, altS.r);                                              // share of alarm-colour text here
  // --- faint dot structure and phosphor grain, both faded out before they can alias
  float ppd = 1.0 / max(fwidth(iuv.x) * uDots, 1e-4);
  float mk = 1.0 + uMask * smoothstep(2.0, 4.5, ppd) * 0.5 * cos(6.2832 * (iuv.x * uDots + 0.5 * mod(row, 2.0)));
  float ppg = 1.0 / max(length(fwidth(puv * uSize)) * 7000.0, 1e-4);
  float gr = 1.0 + uGrainP * smoothstep(0.8, 2.5, ppg) * 2.0 * (tn2(puv * uSize * 7000.0 + uSeedT) - 0.5);
  // --- light scattered inside the faceplate: a soft halo round everything lit
  float halo = 0.5 * textureLod(uTex, iuv, 2.5).r + 0.3 * textureLod(uTex, iuv, 4.0).r + 0.2 * textureLod(uTex, iuv, 5.5).r;
  float burn = uBurnAmt * texture2D(uBurn, iuv).r * inside; e *= 1.0 - 0.45 * burn;                           // years of the same status line have tired the phosphor there
  vec3 ph = mix(mix(mix(tChroma(mix(0.8, e, sharp)), uColAlt, alt), vec3(0.16, 1.0, 0.30), grn), uAcc, acc) * (e * (1.0 + acc)) * mk * gr * inside + uColDeep * halo * (uHalo * (1.0 - 0.3 * uCrisp)) * (1.0 - smoothstep(0.92, 1.08, max(abs(im.x), abs(im.y))));      // v11 owner12 files3: (the mix with the green)
  float vig = 1.0 - 0.14 * dot(im, im) * (1.0 - uFlat);      // v11 owner27 deskfuture: (x (1 - uFlat))
  float fl = 1.0 + uFlicker * (0.035 * sin(314.159 * uTime + uPhase) + 0.02 * sin(13.09 * uTime + 1.7 * uPhase));
  float hb = fract(iuv.y + uTime * 0.19 + uPhase * 0.159);
  float hum = 1.0 + uHum * (0.10 * smoothstep(0.0, 0.10, hb) * (1.0 - smoothstep(0.10, 0.34, hb)) - 0.02);
  // --- dust and smears on the outside of the glass (no parallax: they sit on the surface)
  vec2 gm = vTubeUv * uSize, q0 = (vTubeUv - 0.5) * 2.0; float edge = max(abs(q0.x), abs(q0.y));
  float settle = clamp(0.08 + 0.55 * smoothstep(0.70, 1.0, edge) + 0.30 * smoothstep(0.55, 1.0, -q0.y), 0.0, 1.0);
  vec2 sc = gm * 2400.0 + uSeedT, ci = floor(sc); float sr = th21(ci);
  float speck = step(0.93, sr) * (1.0 - smoothstep(0.05, 0.10 + 0.25 * th21(ci + 9.2), length(fract(sc) - 0.5 - 0.5 * (vec2(th21(ci + 3.1), th21(ci + 7.7)) - 0.5))));
  vec2 sc2 = gm * 300.0 + uSeedT * 1.7, ci2 = floor(sc2); float sr2 = th21(ci2 + 5.3);
  float mote = step(0.94, sr2) * (1.0 - smoothstep(0.02, 0.03 + 0.05 * th21(ci2 + 1.9), length(fract(sc2) - 0.5 - 0.7 * (vec2(th21(ci2 + 4.1), th21(ci2 + 8.7)) - 0.5))));
  speck = max(speck, mote);
  tubeDust = clamp(uDustG * (settle * (0.30 + 0.70 * tfbm(gm * 55.0 + uSeedT)) + speck * (0.35 + 0.65 * settle)), 0.0, 1.0);
  vec2 wd = vec2(0.92, 0.39); float streak = tfbm(vec2(dot(gm, wd) * 14.0, dot(gm, vec2(-wd.y, wd.x)) * 420.0) + uSeedT * 3.0);
  float prints = smoothstep(0.55, 0.80, tfbm(gm * 38.0 + 40.0 + uSeedT));
  tubeSmear = uSmear * clamp(0.55 * smoothstep(0.35, 0.80, streak) + 0.6 * prints * (0.5 + 0.5 * tn2(gm * 900.0)), 0.0, 1.0);
  diffuseColor.rgb *= 1.0 - 0.5 * burn * vec3(0.6, 0.8, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.385, 0.355), 0.6 * tubeDust) + vec3(0.5, 0.48, 0.44) * mote * uDustG;
  totalEmissiveRadiance = ph * (vig * fl * hum * uBright * uPower * (1.0 - 0.6 * tubeDust));
  { float rd = max(abs(i0.x), abs(i0.y)), rw = max(fwidth(rd), 0.0035); totalEmissiveRadiance += uRim * uPower * (1.0 - smoothstep(0.0, rw, abs(rd - 1.045))); }      // v11 owner27 deskfuture2: (outside the raster: 4.5 % beyond its edge, never over the picture)
}
`;
const TUBE_FRAG_COAT = /* glsl */`
material.clearcoatRoughness = clamp(material.clearcoatRoughness + 0.22 * tubeSmear + 0.5 * tubeDust, 0.0, 1.0);
material.clearcoat *= 1.0 - 0.75 * tubeDust;
`;
// With reflect on, the glass mirrors the real scene: a second camera at the mirrored eye renders it, and each fragment looks up where its own
// (curved-mirror) reflection ray lands at an assumed distance. Outside that picture the environment map takes over.
const TUBE_FRAG_REFL = /* glsl */`
#ifdef PLANAR
if (uReflOn > 0.5) {
  vec3 rv = reflect(-geometryViewDir, geometryClearcoatNormal); vec4 cl = uReflVP * vec4(-vViewPosition + rv * uReflDist, 1.0); vec2 ruv = cl.xy / cl.w * 0.5 + 0.5;
  float inb = step(0.0, cl.w) * smoothstep(0.0, 0.08, min(min(ruv.x, 1.0 - ruv.x), min(ruv.y, 1.0 - ruv.y))) * (1.0 - step(0.99999, texture2D(uReflDepth, ruv).x));      // nothing there: keep the environment
  clearcoatRadiance = mix(clearcoatRadiance, textureLod(uRefl, ruv, material.clearcoatRoughness * 9.0 - 0.4).rgb, inb);
}
#endif
`;
function tubeUniforms(o) {
  const ph = PHOSPHOR[o.phosphor] || PHOSPHOR.amber, black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
  return { uTex: { value: black }, uTexSize: { value: new THREE.Vector2(1280, 960) }, uSize: { value: new THREE.Vector2(0.247, 0.186) }, uRasterScale: { value: new THREE.Vector2(0.905, 0.885) },
    uColDeep: { value: new THREE.Vector3(...ph.deep) }, uColMid: { value: new THREE.Vector3(...ph.mid) }, uColHot: { value: new THREE.Vector3(...ph.hot) }, uColAlt: { value: new THREE.Color(o.alarmColor) },
    uCrisp: { value: o.crisp ?? 1 },      // v11 owner18 files4:
    uAcc: { value: new THREE.Vector3(0.30, 0.85, 1.0) } /* v11 owner27 deskfuture5 */, uRim: { value: new THREE.Vector3() },      // v11 owner27 deskfuture2:
    uFlat: { value: 0 },      // v11 owner27 deskfuture:
    uTime: { value: 0 }, uScan: { value: 320 }, uDots: { value: 1200 }, uBright: { value: o.brightness }, uRaster: { value: 0.003 }, uPower: { value: o.power }, uPhase: { value: (o.seed * 2.399) % 6.283 },
    uGlass: { value: 0.008 }, uBarrel: { value: 0.022 }, uHalo: { value: 0.11 }, uMask: { value: 0.16 }, uScanDepth: { value: 1.0 }, uGrainP: { value: 0.10 }, uDustG: { value: o.dust }, uSmear: { value: o.wear },
    uFlicker: { value: 1 }, uHum: { value: 1 }, uSeedT: { value: o.seed * 17.3 }, uBurn: { value: black }, uBurnAmt: { value: o.burnIn }, uSoft: { value: black } };
}
function tubeMaterial(U, envMap, planar) {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.021, 0.021, 0.018), roughness: 0.92, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.035, ior: 1.52 });      // unlit phosphor seen through grey glass
  if (envMap) m.envMap = envMap;
  if (planar) m.defines.PLANAR = '';
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.uniforms.uFlatZ = { value: ZF - TUBE.z };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + TUBE_VERT_PARS + FLAT_VERT_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + TUBE_VERT_MAIN).replace('#include <project_vertex>', '#include <project_vertex>\n' + FLAT_VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + TUBE_FRAG_PARS + FLAT_FRAG_PARS).replace('#include <emissivemap_fragment>', TUBE_FRAG_MAIN)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + TUBE_FRAG_COAT).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + TUBE_FRAG_REFL)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + ALPHA_MASK + FLAT_FRAG_MAIN);
  };
  m.customProgramCacheKey = () => 'crt-tube' + (planar ? '-r' : ''); return m;
}
function tubeGeometry(w, h, R, margin, sx = 44, sy = 34) {
  const pos = [], nor = [], uv = [], idx = [], W = w + 2 * margin, H = h + 2 * margin;
  for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) { const x = (i / sx - 0.5) * W, y = (j / sy - 0.5) * H, c = Math.sqrt(R * R - x * x - y * y); pos.push(x, y, c - R); nor.push(x / R, y / R, c / R); uv.push(x / w + 0.5, y / h + 0.5); }
  for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) { const a = j * (sx + 1) + i; idx.push(a, a + 1, a + sx + 2, a, a + sx + 2, a + sx + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

// ------------------------------------------------------------------------------------------------ monitor head
const ZF = 0.19, TUBE = { w: 0.247, h: 0.186, R: 0.52, cy: 0.2075, z: 0.178 };
const FRAME = { hw: 0.200, hh: 0.1425, rc: 0.024, cx: 0, cy: 0.1945 };
const HA = { hw: 0.1968, hh: 0.1393, rc: 0.021, cx: 0, cy: 0.1945 }, ZA = 0.142, HB = { hw: 0.150, hh: 0.104, rc: 0.032, cx: 0, cy: 0.201 }, ZB = -0.172;
const housing = z => lerpRing({ ...HB, z: ZB }, { ...HA, z: ZA }, (z - ZB) / (ZA - ZB));
const APERTURE = { hw: 0.150, hh: 0.1115, rc: 0.028, cx: 0, cy: TUBE.cy }, LIP = { hw: 0.1235, hh: 0.0930, rc: 0.019, cx: 0, cy: TUBE.cy };
const tubeZ = (x, y) => TUBE.z - (TUBE.R - Math.sqrt(TUBE.R * TUBE.R - x * x - (y - TUBE.cy) * (y - TUBE.cy)));
const SLOT = { top: { pitch: 0.0105, n: 23, w: 0.0038, len: 0.092, z: [0.055, -0.063] }, side: { pitch: 0.011, n: 7, w: 0.0038, len: 0.11, y: 0.236, z: -0.052 } };

function casingGeometry() {
  const R = [], rf = 0.0065, rr = 0.018, q = Math.PI / 2;
  R.push(inset(HB, 0.030, -0.1862, { cav: 1 }), inset(HB, 0.030, -0.1896, { edge: 0.5 }), inset(HB, 0.0292, -0.190), inset(HB, rr, -0.190));      // recessed rear panel, rear face
  for (let k = 1; k <= 5; k++) R.push(inset(HB, rr * (1 - Math.sin(q * k / 5)), ZB - rr * Math.cos(q * k / 5), { edge: 0.7 }));           // rear edge
  for (const t of [0.2, 0.4, 0.6, 0.8]) R.push(housing(lerp(ZB, ZA, t)));                // tapered rear housing
  R.push({ ...HA, z: ZA, edge: 0.5 });
  R.push(inset(HA, 0.0017, ZA + 0.0006, { cav: 1 }), inset(HA, 0.0017, ZA + 0.0026, { cav: 1 }));                                          // parting groove between housing and front frame
  R.push(inset(FRAME, 0.0012, ZA + 0.0032, { edge: 0.6 }), inset(FRAME, 0.0003, ZA + 0.0038, { edge: 0.9 }), inset(FRAME, 0, ZA + 0.0052, { edge: 0.5 }));
  R.push(inset(FRAME, 0, ZF - rf));
  for (let k = 1; k <= 5; k++) R.push(inset(FRAME, rf * (1 - Math.cos(q * k / 5)), ZF - rf + rf * Math.sin(q * k / 5), { edge: 1 }));        // front edge
  const f0 = inset(FRAME, rf, ZF), a0 = inset(APERTURE, -0.0025, ZF);
  R.push(lerpRing(f0, a0, 0.35), lerpRing(f0, a0, 0.7), { ...a0, edge: 0.4 });                                                             // front face, down to the aperture
  R.push(inset(APERTURE, -0.0008, ZF - 0.0004, { edge: 1 }), inset(APERTURE, 0.0006, ZF - 0.0016, { edge: 0.8 }), inset(APERTURE, 0.0010, ZF - 0.0034, { cav: 0.7 }));
  return loft(R, { nc: 7, nx: 10, ny: 8, capStart: true });
}
function bezelGeometry() {
  const nc = 7, nx = 10, ny = 8, A = ringPoints(inset(APERTURE, 0.0002, 0), nc, nx, ny), L = ringPoints(LIP, nc, nx, ny);
  A.forEach(p => { p.z = ZF - 0.0030; }); L.forEach(p => { p.z = tubeZ(p.x, p.y) + 0.0015; });
  const mix = (fxy, fz, extra) => ({ pts: A.map((p, j) => ({ x: lerp(p.x, L[j].x, fxy), y: lerp(p.y, L[j].y, fxy), z: lerp(p.z, L[j].z, fz), nx: lerp(p.nx, L[j].nx, fxy), ny: lerp(p.ny, L[j].ny, fxy), c: p.c })), corner: 0.1, ...extra });
  const R = [mix(0, 0, { cav: 1 }), mix(0.055, 0.0, {}), mix(0.075, 0.03, { edge: 0.5 }), mix(0.22, 0.20), mix(0.36, 0.36), mix(0.372, 0.43, { cav: 0.8 }), mix(0.39, 0.44, { edge: 0.3 }), mix(0.6, 0.64), mix(0.8, 0.82), mix(0.975, 0.985), mix(1, 1, { edge: 0.7 })];
  R.push({ ...mix(1, 1), hard: true }); R.push({ pts: L.map(p => ({ ...p, z: p.z - 0.006 })), cav: 1 });                                   // the lip's inner face, down to the glass
  return loft(R, { nc, nx, ny });
}
/** Walls of the ventilation slots (the casing shader discards the slot openings; these give them depth). */
function slotCollars() {
  const pos = [], nor = [], idx = [], depth = 0.0034, seg = 5;
  const stadium = (hl, hw) => { const o = []; for (let s = 0; s < 2; s++) for (let i = 0; i <= seg; i++) { const a = Math.PI * (s + i / seg); o.push([Math.cos(a) * hw, Math.sin(a) * hw + (s ? -1 : 1) * (hl - hw), -Math.cos(a), -Math.sin(a)]); } return o; };      // [across, along, inward normal]
  const add = (outline, map) => { const base = pos.length / 3, n = outline.length;
    for (const [a, l, na, nl] of outline) { const { p, ua, ul, un } = map(a, l); for (const d of [0, depth]) { pos.push(p.x - un.x * d, p.y - un.y * d, p.z - un.z * d); nor.push(ua.x * na + ul.x * nl, ua.y * na + ul.y * nl, ua.z * na + ul.z * nl); } }
    const e1 = new THREE.Vector3(pos[base * 3 + 6] - pos[base * 3], pos[base * 3 + 7] - pos[base * 3 + 1], pos[base * 3 + 8] - pos[base * 3 + 2]), e2 = new THREE.Vector3(pos[base * 3 + 3] - pos[base * 3], pos[base * 3 + 4] - pos[base * 3 + 1], pos[base * 3 + 5] - pos[base * 3 + 2]);
    const flip = e1.cross(e2).dot(new THREE.Vector3(nor[base * 3], nor[base * 3 + 1], nor[base * 3 + 2])) < 0;                // wind so the walls face into the slot
    for (let i = 0; i < n; i++) { const A = base + i * 2, B = base + ((i + 1) % n) * 2; if (flip) idx.push(A, B + 1, B, A, A + 1, B + 1); else idx.push(A, B, B + 1, A, B + 1, A + 1); } };
  const t = SLOT.top, s = SLOT.side, X = new THREE.Vector3(1, 0, 0), Yv = new THREE.Vector3(0, 1, 0);
  const topDir = new THREE.Vector3(0, (HA.cy + HA.hh) - (HB.cy + HB.hh), ZA - ZB).normalize(), topN = new THREE.Vector3().crossVectors(topDir, X).normalize();
  for (const zc of t.z) for (let i = 0; i < t.n; i++) { const x = (i - (t.n - 1) / 2) * t.pitch;
    add(stadium(t.len / 2, t.w / 2), (a, l) => { const z = zc + l, h = housing(z); return { p: new THREE.Vector3(x + a, h.cy + h.hh, z), ua: X, ul: topDir, un: topN }; }); }
  for (const sign of [-1, 1]) { const dir = new THREE.Vector3(sign * (HA.hw - HB.hw), 0, ZA - ZB).normalize(), n = new THREE.Vector3().crossVectors(Yv, dir).multiplyScalar(sign).normalize();
    for (let i = 0; i < s.n; i++) { const y = s.y + (i - (s.n - 1) / 2) * s.pitch;
      add(stadium(s.len / 2, s.w / 2), (a, l) => { const z = s.z + l, h = housing(z); return { p: new THREE.Vector3(sign * h.hw, y + a, z), ua: Yv, ul: dir, un: n }; }); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
function lathe(profile, segs = 40, flutes = 0, depth = 0) {      // profile: [[r, y, fluted?]...] bottom to top; revolved round +Y
  const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[0], p[1])), segs);
  if (flutes) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const row = i % profile.length, x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z); if (profile[row][2] && r > 0) { const k = 1 + depth * Math.cos(Math.atan2(z, x) * flutes) / r; P.setX(i, x * k); P.setZ(i, z * k); } } g.computeVertexNormals(); }
  return g;
}

// ------------------------------------------------------------------------------------------------ keyboard
function keyLayout() {
  const K = [], pair = s => ({ l: s.split(' '), c: [s.split(' ')[1], s.split(' ')[0]] });
  const seq = (row, x, items, tone = 'a') => { for (const it of items) { if (typeof it === 'number') { x += it; continue; }
    const k = typeof it === 'string' ? (it.includes(' ') ? pair(it) : { l: it, c: it.length === 1 ? [it.toLowerCase(), it] : [] }) : it, w = k.w || 1;
    K.push({ legend: k.l, row: k.row ?? row, x: x + w / 2, w, d: k.d || 1, tone: k.t || tone, chars: k.c || [] }); x += w; } };
  const m = (l, w = 1, c = []) => ({ l, w, t: 'm', c });
  seq(0, 0, [m('SET-UP'), 2 / 3, 'F1', 'F2', 'F3', 'F4', 2 / 3, 'F5', 'F6', 'F7', 'F8', 2 / 3, m('↑', 1, ['ArrowUp']), m('↓', 1, ['ArrowDown']), m('←', 1, ['ArrowLeft']), m('→', 1, ['ArrowRight'])], 'm');
  seq(1, 0, [m('ESC', 1, ['Escape']), '! 1', '@ 2', '# 3', '$ 4', '% 5', '^ 6', '& 7', '* 8', '( 9', ') 0', '_ -', '+ =', m('DELETE', 2, ['\b'])]);
  seq(2, 0, [m('TAB', 1.5, ['\t']), ...'QWERTYUIOP', '{ [', '} ]', { l: ['|', '\\'], w: 1.5, c: ['\\', '|'] }]);
  seq(3, 0, [m('CTRL', 1.75, ['Control']), ...'ASDFGHJKL', ': ;', '" \'', m('RETURN', 2.25, ['\n', 'Enter'])]);
  seq(4, 0, [m('SHIFT', 2.25, ['Shift']), ...'ZXCVBNM', '< ,', '> .', '? /', m('SHIFT', 2.75)]);
  seq(5, 0, [0.75, m('LOCK', 1.5), 0.75, { l: '', w: 9, c: [' '] }, 0.75, m('LINE\nFEED', 1.5)]);
  const kp = 15.6;
  seq(1, kp, ['PF1', 'PF2', 'PF3', 'PF4'], 'm'); seq(2, kp, ['7', '8', '9', '-'].map(l => ({ l }))); seq(3, kp, ['4', '5', '6', ','].map(l => ({ l })));
  seq(4, kp, [{ l: '1' }, { l: '2' }, { l: '3' }, { l: 'ENTER', t: 'm', d: 2, row: 4.5 }]); seq(5, kp, [{ l: '0', w: 2 }, { l: '.' }]);
  return K;
}
const KEY_FIELD = { wu: 19.6, rows: 6.5 };
const railX = i => (i - 4.5) * 0.0272 + (i >= 5 ? 0.004 : -0.004);      // lamp centres along the optional rail; the 0.50 tick sits in the wider middle gap
const ROW = { tilt: [9, 7, 3.5, 0, -4, -7], lift: [0.0013, 0.0010, 0.0004, 0, 0.0002, 0.0006], z: r => (r === 0 ? -2.75 : r - 2.25) * U1 };
function drawLegends(g, W, H, keys) {
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textBaseline = 'middle';
  keys.forEach((k, i) => { const L = k.legend; if (!L) return; g.save(); g.translate((i % 16) * 128, Math.floor(i / 16) * 128); g.beginPath(); g.rect(3, 3, 122, 122); g.clip();
    if (Array.isArray(L)) { g.font = `600 44px ${LABEL}`; g.textAlign = 'center'; g.fillText(L[0], 40, 36); g.fillText(L[1], 40, 88); }
    else if (L.length === 1) { g.font = `600 64px ${LABEL}`; g.textAlign = 'center'; g.fillText(L, 44, 48); }
    else if (L.length <= 3 && !/[a-z]/.test(L) && k.tone !== 'm' ) { g.font = `600 46px ${LABEL}`; g.textAlign = 'left'; g.fillText(L, 14, 44); }
    else { g.font = `600 ${L.length <= 3 ? 38 : 29}px ${LABEL}`; g.textAlign = 'left'; const lines = L.split('\n'); lines.forEach((s, j) => g.fillText(s, 13, 40 + j * 30 - (lines.length - 1) * 6)); }
    // v11 owner21 deskrich: (the homing bar of F and J, in the green channel alone: the shader raises it)
    if (L === 'F' || L === 'J') { g.globalCompositeOperation = 'lighter'; g.filter = 'blur(1.6px)'; g.fillStyle = '#00ff00'; g.beginPath(); g.roundRect(46, 99, 34, 7, 3.5); g.fill(); g.filter = 'none'; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff'; }
    g.restore(); });
}
// v11 owner26 crisp: the keyboard's legend sheet drawn again `scale` times as fine (the same drawing: 16 x 8 tiles of 128 x scale px), for a macro of a key: the film's two
//   shots of RETURN (src/film/files3.js legendsTurned) showed a letter of 17 texels over 28 pixels of the frame: soft whatever the lens did. Returns a canvas.
export function legendSheet(scale = 1) { const c = document.createElement('canvas'); c.width = 2048 * scale; c.height = 1024 * scale; const g = c.getContext('2d'); g.scale(scale, scale); drawLegends(g, 2048, 1024, keyLayout()); return c; }
function keycapGeometry(wu, du = 1, convex = false) {
  const hw = wu * U1 / 2 - 0.00055, hd = du * U1 / 2 - 0.00055, H = 0.0094, rt = 0.0007, tw = hw - 0.0027, td = hd - 0.0029, ty = 0.0007, q = Math.PI / 2;
  const base = { hw, hh: hd, rc: 0.0011, cx: 0, cy: 0 }, top = { hw: tw, hh: td, rc: 0.0021, cx: 0, cy: ty };
  const dish = (x, y) => { const u = Math.min(1, Math.abs(x) / tw), v = Math.min(1, Math.abs(y - ty) / td); return convex ? 0.0006 * (1 - v * v) : -0.00078 * (1 - u * u) - 0.00022 * (1 - v * v); };
  const R = [{ ...base, z: 0 }, { ...base, z: 0.0014, edge: 0.25 }], t1 = inset(top, -rt, H - rt);
  for (const t of [0.34, 0.67]) R.push(lerpRing({ ...base, z: 0.0014 }, t1, t));
  for (let k = 0; k <= 3; k++) { const f = q * k / 3, zc = H - rt + rt * Math.sin(f); R.push({ ...inset(top, -rt * Math.cos(f), 0), zf: (x, y) => zc + dish(x, y) * (k / 3), edge: 0.9, corner: 0.9, top: k === 3 ? 1 : 0 }); }
  for (const s of [0.7, 0.36]) R.push({ hw: tw * s, hh: td * s, rc: top.rc * s, cx: 0, cy: ty, zf: (x, y) => H + dish(x, y), top: 1 });
  const g = loft(R, { nc: 3, nx: Math.max(3, Math.round(3 * wu)), ny: Math.max(3, Math.round(3 * du)), capEnd: 'smooth' });
  const P = g.attributes.position, uv = g.attributes.uv, tu = new Float32Array(P.count * 2);
  const ts = 2 * Math.min(tw, td);                                                       // one legend tile is a square as wide as the cap's short side
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) - ty; uv.setXY(i, (x + tw) / ts, (td - y) / ts); tu[i * 2] = x / tw; tu[i * 2 + 1] = y / td; }
  g.setAttribute('aTopUV', new THREE.Float32BufferAttribute(tu, 2)); g.applyMatrix4(UPRIGHT); return g;
}
function buildKeyboard(o, mats, rand) {
  const g = new THREE.Group(), slope = 7 * Math.PI / 180, tan = Math.tan(slope), q = Math.PI / 2;
  const fw = KEY_FIELD.wu * U1 / 2, fd = KEY_FIELD.rows * U1 / 2;                              // half extents of the key field
  const F = { hw: fw + 0.0205, hh: fd + 0.022, rc: 0.011, cx: 0, cy: 0 }, wellY = -0.0085;    // case footprint (loft y = towards the back); well centre
  const hTop = y => 0.0270 + tan * y, rt = 0.004, wellD = 0.0068;
  const W = { hw: fw + 0.0036, hh: fd + 0.0036, rc: 0.004, cx: 0, cy: wellY };
  const R = [inset(F, 0.004, 0.0012), inset(F, 0.0012, 0.0012, { hard: true, edge: 0.4 }), inset(F, 0, 0.0034, { edge: 0.5 })];
  R.push({ ...inset(F, 0, 0), zf: (x, y) => hTop(y) - rt });
  for (let k = 1; k <= 4; k++) { const f = q * k / 4; R.push({ ...inset(F, rt * (1 - Math.cos(f)), 0), zf: (x, y) => hTop(y) - rt + rt * Math.sin(f), edge: 1 }); }
  const t0 = inset(F, rt, 0), w0 = inset(W, -0.0012, 0), flat = (x, y) => hTop(y);
  R.push({ ...lerpRing(t0, w0, 0.5), zf: flat }, { ...w0, zf: flat, edge: 0.5 }, { ...inset(W, -0.0003, 0), zf: (x, y) => hTop(y) - 0.0003, edge: 1 }, { ...W, zf: (x, y) => hTop(y) - 0.0012, edge: 0.5 });
  R.push({ ...W, zf: (x, y) => hTop(y) - wellD, cav: 1 });
  const caseMesh = new THREE.Mesh(loft(R, { nc: 5, nx: 12, ny: 6, capStart: true, capEnd: true, matrix: UPRIGHT }), mats.casing); caseMesh.castShadow = caseMesh.receiveShadow = true; g.add(caseMesh);
  // the deck: everything that lies on the sloping key plate
  const deck = new THREE.Group(); deck.position.set(0, hTop(wellY) - wellD, -wellY); deck.rotation.x = slope; g.add(deck);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2 * W.hw, 2 * W.hh), mats.plate); plate.rotation.x = -q; plate.position.y = 0.0003; plate.receiveShadow = true; deck.add(plate);
  // indicator panel filling the top-right corner of the well, above the keypad
  const panelW = 4 * U1 - 0.0016, panelD = U1 - 0.0016, pz = ROW.z(0), pxc = (15.6 + 2 - KEY_FIELD.wu / 2) * U1;
  const panel = new THREE.Mesh(loft([{ hw: panelW / 2, hh: panelD / 2, rc: 0.0012, z: 0 }, { hw: panelW / 2, hh: panelD / 2, rc: 0.0012, z: wellD - 0.0016, edge: 0.6 }, { hw: panelW / 2 - 0.0006, hh: panelD / 2 - 0.0006, rc: 0.001, z: wellD - 0.0008, edge: 1 }], { nc: 3, nx: 4, ny: 2, capEnd: true, matrix: UPRIGHT }), mats.casing);
  panel.position.set(pxc, 0, pz); panel.castShadow = panel.receiveShadow = true; deck.add(panel);
  const lamps = [];
  for (let i = 0; i < 4; i++) { const lit = i === 0; const led = new THREE.Mesh(new THREE.BoxGeometry(0.0046, 0.0012, 0.0022), lit ? mats.led : mats.ledOff); led.position.set(pxc + (i - 1.5) * 0.0165, wellD - 0.0004, pz - 0.0022); deck.add(led); lamps.push(led); }
  const plabel = new THREE.Mesh(new THREE.PlaneGeometry(panelW - 0.004, 0.0048), mats.panelLabel); plabel.rotation.x = -q; plabel.position.set(pxc, wellD - 0.00072, pz + 0.0036); deck.add(plabel);
  // keycaps: one instanced mesh per cap size
  const keys = keyLayout(), classes = new Map(), dummy = new THREE.Object3D(), col = new THREE.Color();
  keys.forEach((k, i) => { const id = `${k.w}x${k.d}`; if (!classes.has(id)) classes.set(id, []); classes.get(id).push(i); });
  const light = new THREE.Color(o.keyColor), dark = new THREE.Color(o.modColor), hsl = {};
  const busy = 'etaoinsrhl dcu\n';                                                             // the keys under the most fingers: shiniest tops, faintest legends
  for (const [id, list] of classes) {
    const k0 = keys[list[0]], geo = keycapGeometry(k0.w, k0.d, k0.w >= 6), mesh = new THREE.InstancedMesh(geo, mats.keycap, list.length), aKey = new Float32Array(list.length * 4);
    list.forEach((ki, n) => { const k = keys[ki], r = Math.round(k.row), rowT = k.d > 1 ? -1.5 : ROW.tilt[r], lift = k.d > 1 ? 0.0002 : ROW.lift[r];
      dummy.position.set((k.x - KEY_FIELD.wu / 2) * U1, 0.0016 + lift + (rand() - 0.5) * 0.00028, (k.d > 1 ? (ROW.z(4) + ROW.z(5)) / 2 : ROW.z(r)));
      dummy.rotation.set((rowT + (rand() - 0.5) * 1.3) * Math.PI / 180, (rand() - 0.5) * 0.02, (rand() - 0.5) * 0.016); dummy.updateMatrix(); mesh.setMatrixAt(n, dummy.matrix);
      col.copy(k.tone === 'm' ? dark : light).getHSL(hsl); col.setHSL(hsl.h + (rand() - 0.5) * 0.012, hsl.s * (0.9 + 0.2 * rand()), hsl.l * (0.94 + 0.12 * rand())); mesh.setColorAt(n, col);
      const ch = (k.chars[0] || '').toLowerCase(), use = ch && busy.includes(ch) ? 0.75 + 0.25 * rand() : k.chars.length ? 0.3 + 0.4 * rand() : 0.1 + 0.3 * rand();
      aKey.set([ki % 16, Math.floor(ki / 16), use * o.wear / 0.6, rand()], n * 4);
      k.mesh = mesh; k.index = n; k.matrix = dummy.matrix.clone(); k.top = new THREE.Vector3(dummy.position.x, dummy.position.y + 0.0092, dummy.position.z); });
    geo.setAttribute('aKey', new THREE.InstancedBufferAttribute(aKey, 4)); mesh.instanceColor.needsUpdate = true; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; deck.add(mesh);
  }
  // v11 owner21 deskrich: what lies in a keyboard after years. (1) On the key plate, between and under the caps: dust, crumbs, lint, paper chads from the forms'
  //   perforation, a staple: 640 small bodies, none higher than 0.5 mm (the caps' skirts end 1.6 mm over the plate), from a sequence of their own (the keyboard's
  //   `rand` is not touched: the caps keep their places to the micrometre). (2) On the rear rim: the maker's line, silk-screened, and two screws.
  { const dr = rng(977 + 31 * (o.seed | 0)), n = 640, bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }), n);
    for (let i = 0; i < n; i++) { const edge = dr() < 0.3, x = (dr() * 2 - 1) * W.hw * 0.985, z = edge ? (dr() < 0.5 ? -1 : 1) * W.hh * (0.93 + 0.055 * dr()) : dr() < 0.4 ? (dr() * 2 - 1) * W.hh : (Math.round((dr() * 2 - 1) * 3) + (dr() - 0.5) * 0.14 + 0.25) * U1 + wellY * 0;
      const kind = dr(), s = 0.00010 + dr() * dr() * 0.00040, lint = kind < 0.2, chad = kind > 0.955, staple = i === 7;
      dummy.position.set(x, 0.00042 + s * 0.3, Math.max(-W.hh * 0.985, Math.min(W.hh * 0.985, z))); dummy.rotation.set(0, dr() * 6.283, 0);
      if (staple) dummy.scale.set(0.0052, 0.00018, 0.00022); else if (chad) dummy.scale.set(0.00042, 0.00006, 0.00018); else if (lint) dummy.scale.set(s * (5 + 9 * dr()), s * 0.25, s * 0.3); else dummy.scale.set(s * (0.7 + dr()), s * 0.5, s * (0.7 + dr()));
      dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix); const v = 0.5 + 0.7 * dr();
      if (staple) col.setRGB(0.5, 0.5, 0.52); else if (chad) col.setRGB(0.62, 0.58, 0.46); else col.setRGB(0.40 * v, 0.37 * v, 0.31 * v); bits.setColorAt(i, col); }
    bits.instanceColor.needsUpdate = true; bits.receiveShadow = true; bits.frustumCulled = false; bits.name = 'kb-debris'; deck.add(bits);
    dummy.scale.set(1, 1, 1);
    const yr = (wellY + W.hh + F.hh) / 2 + 0.0004, rim = new THREE.Group(); rim.position.set(0, hTop(yr) + 0.00008, -yr); rim.rotation.x = slope; g.add(rim);
    const line = canvasTexture(1024, 64, (c, Wc, Hc) => { c.clearRect(0, 0, Wc, Hc); c.fillStyle = 'rgba(206,202,182,0.78)'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `600 34px ${LABEL}`; try { c.letterSpacing = '5px'; } catch (e) { /* older canvas */ }
      c.fillText('HALDEN', 6, 34); c.font = `500 22px ${LABEL}`; try { c.letterSpacing = '3px'; } catch (e) { /* older canvas */ } c.fillText('CR-KB/2   DATA ENTRY KEYBOARD   87 KEYS   SER. ' + String(20000 + ((o.seed | 0) * 7919) % 70000), 190, 36); });
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.008), new THREE.MeshStandardMaterial({ map: line, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    lm.rotation.x = -q; lm.position.set(-F.hw + 0.014 + 0.064, 0, 0.001); lm.receiveShadow = true; rim.add(lm);
    const sg = lathe([[0.0001, 0.0011, 0], [0.0015, 0.0010, 0], [0.0026, 0.0005, 0], [0.0029, 0.0, 0]].reverse(), 14), sm = new THREE.MeshStandardMaterial({ color: 0x2b2c29, roughness: 0.42, metalness: 0.75 }), cut = new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 0.9 });
    for (const sx of [-1, 1]) { const sc = new THREE.Mesh(sg, sm); sc.position.set(sx * (F.hw - 0.0075), -0.0001, 0.0005); sc.castShadow = sc.receiveShadow = true; rim.add(sc);
      for (const a of [0, Math.PI / 2]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.0034, 0.0004, 0.0007), cut); sl.position.y = 0.00105; sl.rotation.y = a + sx * 0.5; sc.add(sl); } }
    g.userData.extraTex = [line]; }
  g.userData = { ...g.userData, keys, deck, lamps, size: { w: 2 * F.hw, d: 2 * F.hh, hFront: hTop(-F.hh), hBack: hTop(F.hh) } };
  return g;
}

// v11 owner27 deskfuture: ================================================================================== THE FLAT LOOK
//   createCRT({ look: 'flat' }) / createCRTCrowd(n, { look: 'flat' }): the desk terminal of the city the film opens on (the owner's 27th block: "a futuristic,
//   clean, slick design"). A black glass panel that hangs from a thin wing on a blade of a stand; the wing's upper face IS the old casing's top (a hand comes
//   down on it in the blow: src/film/touch.js TOP); the picture is flat, without scan lines, mask, barrel, flicker or hum (uFlat); the keyboard is a thin slab
//   on a recessed plinth with flat tiles whose tops stand where the dished caps' middles stood (measured on the old caps at build time, key by key), and fine
//   legends on a sheet of 16 x 6 tiles of FLAT_TILE px (texture.userData.tile: src/film/files3.js turns them for the two macro shots). Every name the film
//   calls is kept: keyAt, keys, setKeyPresses, screenRect, focusPoint, head, materials.keycap.userData.uniforms.uLegend, materials.tube. Default look: 'tube'
//   (the cell's wall screen stays a tube).
let fineReady = null;
function loadFine() { if (!fineReady) fineReady = (async () => { try { const r = await fetch('/assets/fonts/Inter-Variable.ttf'); if (!r.ok) return false; const f = new FontFace('CRT Fine', await r.arrayBuffer(), { weight: '100 900' }); await f.load(); document.fonts.add(f); return true; } catch (e) { return false; } })(); return fineReady; }
const FLAT_GLASS_HW = 0.164;      // v11 owner27 deskfuture2: half the width of the one sheet of glass (the palm of the blow reaches x 0.158)
const FLAT_WING_BACK = -0.045, FLAT_WING_HW = 0.168;      // how far back the wing goes and half its width (monitor coordinates). Measured over the whole blow (lab/v11/fix/deskfuture/work/tools/m_wing.js): the hand lies on the casing's top from z -0.034 to the front edge, x 0.005 to 0.158
const FINE = '"CRT Fine", "Inter", "Helvetica Neue", Arial, sans-serif', FLAT_TILE = 320;
function drawLegendsFlat(g, W, H, keys) {
  const Z = FLAT_TILE, s = Z / 256, sp = v => { try { g.letterSpacing = `${v * s}px`; } catch (e) { /* older canvas */ } };
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textBaseline = 'middle';
  keys.forEach((k, i) => { const L = k.legend; if (!L) return; g.save(); g.translate((i % 16) * Z, Math.floor(i / 16) * Z); g.beginPath(); g.rect(4 * s, 4 * s, Z - 8 * s, Z - 8 * s); g.clip();
    if (Array.isArray(L)) { sp(0); g.font = `400 ${58 * s}px ${FINE}`; g.textAlign = 'center'; g.fillText(L[0], 128 * s, 86 * s); g.fillText(L[1], 128 * s, 172 * s); }
    else if (L.length === 1) { sp(0); g.font = `400 ${88 * s}px ${FINE}`; g.textAlign = 'center'; g.fillText(L, 128 * s, 132 * s); }
    /* v11 owner27 deskfuture10: REVIEW27 NEW 5 (g11_key, g11_key2: the screen says PRESS RETURN and the eye read the pressed key as SHIFT). The film presses the right key (the little finger goes down on RETURN, measured:
       lab/v11/fix/deskfuture9/work/return_key.txt), but RETURN's word was small and the word of the key next to it, the right-hand SHIFT, began SH... beside the fingertip. RETURN's word is a quarter
       larger and stands on the half of its tile the lens of those two shots looks at; the right-hand SHIFT carries the sign of a shift key (an arrow's outline) and no word. The left-hand SHIFT keeps its word. */
    else if (L === 'RETURN') { sp(5); g.font = `600 ${43 * s}px ${FINE}`; g.textAlign = 'left'; g.fillText(L, 26 * s, 96 * s); }
    else if (L === 'SHIFT' && keys.findIndex(q => q.legend === 'SHIFT') !== i) { g.lineWidth = 15 * s /* v11 owner27 deskfuture11: (9: at the macro's size the sign was a hair's outline; a legend's stroke now, and the sign a sixth larger) */; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(128 * s, 58 * s); g.lineTo(186 * s, 124 * s); g.lineTo(154 * s, 124 * s); g.lineTo(154 * s, 190 * s); g.lineTo(102 * s, 190 * s); g.lineTo(102 * s, 124 * s); g.lineTo(70 * s, 124 * s); g.closePath(); g.stroke(); }
    else { const lines = L.split('\n'), long = Math.max(...lines.map(x => x.length)); sp(long <= 3 ? 3 : 5); g.font = `500 ${(long <= 3 ? 52 : long <= 5 ? 40 : 34) * s}px ${FINE}`; g.textAlign = 'left'; lines.forEach((t, j) => g.fillText(t, 30 * s, (130 + (j - (lines.length - 1) / 2) * 46) * s)); }
    g.restore(); });
}
// v11 owner27 deskfuture2: THE KEYS ARE LIT FROM UNDER. Every legend is a window: it glows in its candidate's own colour (uKeyGlow.rgb, at the level .a), and light leaks
//   out under the tiles' skirts. A key that is struck flares, and a ring of light runs out from it through the other keys (aKey.z, set every sub-frame by createCRT's
//   update from the same key times that dip the keys: a pure function of time). RETURN's ring is the strong one.
/* v11 owner27 deskfuture9: THE MACRO PASS, the keyboard. At 4K one to one (g11_key) the slab the keys stand in was one flat blue plane and a key's top one even satin. The slab is brushed metal now:
   hairlines 60 and 210 microns apart running across the board (in its gloss, not in its colour), and a few specks of dust lying on it. Both fade out before they could alias (under three pixels a line),
   so a mid shot and a wide draw the slab exactly as before. */
/* (the lit floor under the keys was one flat field of colour at 4K: it is a light guide now, a lattice of lit points 0.6 mm apart; the lattice fades to the same even field, at the same mean, before it could alias) */
function floorLit(m) { m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFu = position.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFu;').replace('#include <opaque_fragment>', /* glsl */`
      { vec2 fq = vFu / 0.0006; fq.x += 0.5 * floor(fq.y); vec2 fc = fract(fq) - 0.5; float fw = max(length(dFdx(vFu)), length(dFdy(vFu))) / 0.0006;
        float fd = 1.0 - smoothstep(0.20, 0.20 + max(fw, 0.05), length(fc)); outgoingLight *= mix(1.0, 0.62 + 3.0 * fd, 1.0 - smoothstep(0.3, 0.6, fw)); }
      #include <opaque_fragment>
      gl_FragColor.a = 0.0;`); }; m.customProgramCacheKey = () => 'crt-floorlit'; return m; }
function slabMaterial(color) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.36, metalness: 0.75 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp; float sH1(float n) { return fract(sin(n * 127.1) * 43758.5453); } float sH2(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); } float sDust = 0.0;')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      { float sw = max(length(dFdx(vSp)), length(dFdy(vSp))); vec2 sc = floor(vSp.xz / 0.00042); float sr = sH2(sc);
        sDust = step(0.9915, sr) * (1.0 - smoothstep(0.25, 0.48, length(fract(vSp.xz / 0.00042) - 0.5 - 0.3 * (vec2(sH2(sc + 3.1), sH2(sc + 7.7)) - 0.5)) * (1.4 + 2.0 * sH2(sc + 1.3)))) * (1.0 - smoothstep(0.33, 0.6, sw / 0.00042));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.40, 0.37), 0.55 * sDust); }`)
      .replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
      { float sw = max(length(dFdx(vSp)), length(dFdy(vSp)));
        float sg = (sH1(floor(vSp.z / 0.00006)) - 0.5) * (1.0 - smoothstep(0.33, 0.6, sw / 0.00006)) * 0.6 + (sH1(floor(vSp.z / 0.00021) + 17.0) - 0.5) * (1.0 - smoothstep(0.33, 0.6, sw / 0.00021));
        roughnessFactor = clamp(roughnessFactor + 0.24 * sg + 0.5 * sDust, 0.12, 1.0); }`)
      .replace('#include <metalnessmap_fragment>', /* glsl */`#include <metalnessmap_fragment>
      metalnessFactor *= 1.0 - sDust;`); };
  m.customProgramCacheKey = () => 'crt-slab1'; return m;
}
function flatKeyMaterial(legend, accent = 0xdfe6ee) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.3 }), ac = new THREE.Color(accent), mx = Math.max(ac.r, ac.g, ac.b, 1e-3);
  const U = { uLegend: { value: legend }, uTiles: { value: new THREE.Vector3(16, legend.image.height / FLAT_TILE, FLAT_TILE) }, uKeyGlow: { value: new THREE.Vector4(0.25 + 0.75 * ac.r / mx, 0.25 + 0.75 * ac.g / mx, 0.25 + 0.75 * ac.b / mx, 0.7) } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aKey; attribute float aTop; varying vec2 vKt; varying vec2 vKi; varying float vKtop; varying float vKlev; varying float vKy; varying vec3 vKp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKt = uv; vKi = aKey.xy; vKtop = aTop; vKlev = aKey.z; vKy = position.y; vKp = vec3(position.xz, aKey.w);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uLegend; uniform vec3 uTiles; uniform vec4 uKeyGlow; varying vec2 vKt; varying vec2 vKi; varying float vKtop; varying float vKlev; varying float vKy; varying vec3 vKp; float kLegend = 0.0;').replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
      { float kUse = vKp.z * step(0.5, vKtop) * (1.0 - smoothstep(0.0025, 0.0075, length(vKp.xy * vec2(0.7, 1.0))));      // v11 owner27 deskfuture4: satin worn to a soft gloss where the finger lands
        roughnessFactor = clamp(roughnessFactor - 0.2 * kUse, 0.12, 1.0);
        /* v11 owner27 deskfuture5: (round four's polish was not seen in any frame) THE PRINT A FINGER LEAVES: ridges 0.45 mm apart, bowed round a middle of the key's own, lying in the gloss alone; they fade before they could alias (under 3 pixels a ridge) */
        vec2 kq = vKp.xy - 0.0018 * vec2(fract(vKi.x * 0.618 + vKi.y * 0.37) - 0.5, fract(vKi.x * 0.31 + vKi.y * 0.71) - 0.5); float kr = length(kq * vec2(0.8, 1.15)) + 0.0006 * sin(kq.x * 900.0 + vKi.x) + 0.0004 * sin(kq.y * 1400.0 + vKi.y * 2.0);
        float kFade = 1.0 - smoothstep(0.33, 0.6, max(length(dFdx(vKp.xy)), length(dFdy(vKp.xy))) / 0.00045), kRidge = 0.5 + 0.5 * sin(kr * 13962.6);
        float kPrint = step(0.5, vKtop) * kFade * (1.0 - smoothstep(0.004, 0.0068, kr)) * smoothstep(0.0, 0.0012, kr) * (0.35 + 0.65 * vKp.z);
        roughnessFactor = clamp(roughnessFactor + kPrint * (0.30 * kRidge - 0.10), 0.1, 1.0);
        /* v11 owner27 deskfuture9: (the macro pass) a satin's own grain on the tile's face, 90 microns, in the gloss alone; it fades before it could alias */
        { vec2 kg = floor(vKp.xy / 0.00009); float kgw = max(length(dFdx(vKp.xy)), length(dFdy(vKp.xy))); roughnessFactor = clamp(roughnessFactor + step(0.5, vKtop) * 0.16 * (fract(sin(dot(kg, vec2(127.1, 311.7))) * 43758.5453) - 0.5) * (1.0 - smoothstep(0.33, 0.6, kgw / 0.00009)), 0.1, 1.0); } }`).replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      { vec2 kt = vKt; float kin = step(0.0, kt.x) * step(kt.x, 1.0) * step(0.0, kt.y) * step(kt.y, 1.0) * step(0.5, vKtop);
        vec2 ka = (vKi + clamp(kt, 0.006, 0.994)) / uTiles.xy; float ks = textureGrad(uLegend, ka, dFdx(kt) / uTiles.xy, dFdy(kt) / uTiles.xy).r;
        float kpx = max(length(dFdx(kt)), length(dFdy(kt))) * uTiles.z, kk = clamp(kpx, 0.12, 1.0);      // texels of the sheet a pixel: under 1 the lens is nearer than the sheet is fine, and the edge is drawn again one pixel wide
        float kl = mix(smoothstep(0.5 - 0.5 * kk, 0.5 + 0.5 * kk, ks), ks, step(1.0, kpx)) * kin; kLegend = kl;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.105, 0.11), kl); }`).replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
      { float kWall = (1.0 - step(0.5, vKtop)) * (1.0 - smoothstep(0.0030, 0.0092, vKy));      // (look one: at a base of 1.8 the letters were already at white and the ring did not read: a low base, a tall flare, and the tile's own face takes a wash of it)
        totalEmissiveRadiance += uKeyGlow.rgb * (kLegend * (uKeyGlow.a + 10.0 * vKlev) + kWall * (0.6 * uKeyGlow.a + 4.0 * vKlev) + step(0.5, vKtop) * 0.4 * vKlev); }`); };
  m.customProgramCacheKey = () => 'crt-flatkey3'; m.userData.uniforms = U; return m;
}
/** A low tile in the old cap's own frame (origin at the old cap's foot), so that it takes the old cap's place and tilt. Its top is the old cap's top made shallower: the
 *  old dish at half its depth, a quarter of a millimetre under the old rim and over the old middle, so that no point of it is more than 0.25 mm from where the old
 *  top was (the space bar, which is crowned: 0.15 mm). Its walls are upright and go down under the slab's face. uv = one legend tile (a square as wide as the
 *  tile's short side, from its left, v = 0 at the back edge); aTop = 1 on the top face. */
function flatCapGeometry(wu, du = 1, convex = false) {
  const hw = wu * U1 / 2 - 0.0005, hd = du * U1 / 2 - 0.0005, H = 0.0094, b = 0.00035, rc = 0.0017, tw = wu * U1 / 2 - 0.00055 - 0.0027, td = du * U1 / 2 - 0.00055 - 0.0029, ty = 0.0007;
  const dish = (x, y) => { const u = Math.min(1, Math.abs(x) / tw), v = Math.min(1, Math.abs(y - ty) / td); return convex ? 0.0006 * (1 - v * v) : -0.00078 * (1 - u * u) - 0.00022 * (1 - v * v); };
  const zN = (x, y) => H + 0.5 * dish(x, y) + (convex ? 0.00015 : -0.00025), base = { hw, hh: hd, rc, cx: 0, cy: 0 };
  const R = [{ ...base, z: H - 0.0078 }, { ...base, zf: (x, y) => zN(x, y) - b }, { ...inset(base, b, 0), zf: zN }, { ...inset(base, b, 0), zf: zN, hard: true, top: 1 }];
  for (const k of [0.3, 0.6]) R.push({ ...inset(base, b + k * (Math.min(hw, hd) - b), 0), zf: zN, top: 1 });      // (two rings and a fan to the middle: rings drawn in to a slit on the middle line folded over themselves and showed as dark dashes)
  const g = loft(R, { nc: 4, nx: Math.max(3, Math.round(3 * wu)), ny: Math.max(3, Math.round(3 * du)), capEnd: 'smooth' }), P = g.attributes.position, uv = g.attributes.uv, ts = 2 * Math.min(hw, hd);
  const Nn = g.attributes.normal, tp = g.attributes.aTop, e = 0.0001;      // (the top's normals are the dish's own slope, not the mesh's: a wide key showed its triangles as faint creases)
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); uv.setXY(i, (x + hw) / ts, (hd - y) / ts);
    if (tp.getX(i) > 0.5) { const nx = -(zN(x + e, y) - zN(x - e, y)) / (2 * e), ny = -(zN(x, y + e) - zN(x, y - e)) / (2 * e), l = Math.hypot(nx, ny, 1); Nn.setXYZ(i, nx / l, ny / l, 1 / l); } }
  g.deleteAttribute('aWear'); g.applyMatrix4(UPRIGHT); return g;
}
/** The flat keyboard. The deck (the plane keyAt measures in), every key's `top`, its place and its row's tilt are the old keyboard's own, from the same numbers of
 *  `rand` in the same order; only the caps' own scatter in angle (0.65 degrees) is left out: these keys are true (their 0.14 mm in height is kept: it is not seen, and a finger lies where it lay). */
function buildKeyboardFlat(o, mats, rand) {
  const g = new THREE.Group(), slope = 7 * Math.PI / 180, tan = Math.tan(slope);
  const fw = KEY_FIELD.wu * U1 / 2, fd = KEY_FIELD.rows * U1 / 2, F = { hw: fw + 0.0205, hh: fd + 0.022 }, wellY = -0.0085, hTop = y => 0.0270 + tan * y, wellD = 0.0068;
  const deck = new THREE.Group(); deck.position.set(0, hTop(wellY) - wellD, -wellY); deck.rotation.x = slope; g.add(deck);
  const keys = keyLayout(), classes = new Map(), dummy = new THREE.Object3D(), col = new THREE.Color();
  keys.forEach((k, i) => { const id = `${k.w}x${k.d}`; if (!classes.has(id)) classes.set(id, []); classes.get(id).push(i); });
  const light = new THREE.Color(o.flatKeyColor ?? 0x4a5058), dark = new THREE.Color(o.flatModColor ?? 0x15181c); let minTop = 1;      // v11 owner27 deskfuture2: (lit keys are dark keys: the letters carry the light)
  for (const [, list] of classes) {
    const k0 = keys[list[0]], geo = flatCapGeometry(k0.w, k0.d, k0.w >= 6), mesh = new THREE.InstancedMesh(geo, mats.keycap, list.length), aKey = new Float32Array(list.length * 4);
    list.forEach((ki, n) => { const k = keys[ki], r = Math.round(k.row), rowT = (k.d > 1 ? -1.5 : ROW.tilt[r]) * Math.PI / 180, lift = k.d > 1 ? 0.0002 : ROW.lift[r], jit = (rand() - 0.5) * 0.00028;
      dummy.position.set((k.x - KEY_FIELD.wu / 2) * U1, 0.0016 + lift + jit, (k.d > 1 ? (ROW.z(4) + ROW.z(5)) / 2 : ROW.z(r)));
      for (let i = 0; i < 8; i++) rand();                                               // (the old cap's turn, tint, wear and grain: the same eight numbers are drawn, so `rand` leaves as it left)
      dummy.rotation.set(rowT, 0, 0); dummy.updateMatrix(); mesh.setMatrixAt(n, dummy.matrix); mesh.setColorAt(n, col.copy(k.tone === 'm' ? dark : light));
      minTop = Math.min(minTop, dummy.position.y + 0.0094 * Math.cos(rowT) - (k.d * U1 / 2) * Math.abs(Math.sin(rowT)));
      aKey.set([ki % 16, Math.floor(ki / 16), 0, ('etaoinsrhl dcu\n'.includes((k.chars[0] || '~').toLowerCase()) ? 0.75 : k.chars.length ? 0.4 : 0.15) + 0.25 * ((ki * 0.6180339) % 1)], n * 4); /* v11 owner27 deskfuture4: (aKey.w: how much this key is used: the polish a finger leaves in the middle of its top) */ k.mesh = mesh; k.index = n; k.matrix = dummy.matrix.clone(); k.top = new THREE.Vector3(dummy.position.x, dummy.position.y + 0.0092, dummy.position.z); });
    geo.setAttribute('aKey', new THREE.InstancedBufferAttribute(aKey, 4)); mesh.instanceColor.needsUpdate = true; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; deck.add(mesh);
  }
  // the slab the tiles stand in (its face is 3.8 mm under the lowest edge of any tile: a key that is down, 3.4 mm, is still proud of it) and the dark plinth that carries it clear of the desk
  const yP = minTop - 0.0038, sT = (x, y) => hTop(y) - wellD + yP / Math.cos(slope), S = { hw: fw + 0.0065, hh: fd + 0.0065, rc: 0.005, cx: 0, cy: wellY }, th = 0.0055, ch = 0.0009 /* v11 owner27 deskfuture4: (0.0005) a machined chamfer wide enough to take a light */;
  const slab = new THREE.Mesh(loft([{ ...inset(S, ch, 0), zf: (x, y) => sT(x, y) - th }, { ...inset(S, 0, 0), zf: (x, y) => sT(x, y) - th + ch, edge: 1 }, { ...inset(S, 0, 0), zf: (x, y) => sT(x, y) - ch, edge: 1 }, { ...inset(S, ch, 0), zf: sT }], { nc: 5, nx: 10, ny: 4, capStart: true, capEnd: true, matrix: UPRIGHT }), mats.slab);
  const Pn = inset(S, 0.014, 0), plinth = new THREE.Mesh(loft([{ ...Pn, z: 0.0004 }, { ...Pn, zf: (x, y) => sT(x, y) - th + 0.0002 }], { nc: 3, nx: 2, ny: 2, capStart: true, matrix: UPRIGHT }), mats.plinth);
  slab.castShadow = slab.receiveShadow = plinth.castShadow = plinth.receiveShadow = true; slab.name = 'kb-slab'; g.add(slab, plinth);
  // v11 owner27 deskfuture3: in a mid shot the dark board sank into the dark desk. It reads as an object again by its own light: a lit lip along its front edge and down both sides, and a floor of the candidate's colour under the keys (seen in the gaps between them)
  if (mats.kbEdge) { const yf = S.cy - S.hh, yb = S.cy + S.hh, lip = new THREE.Mesh(new THREE.BoxGeometry(2 * S.hw - 0.012, 0.0010, 0.0006), mats.kbEdge); lip.position.set(0, sT(0, yf) - th * 0.5, -yf + 0.0002); lip.name = 'kb-lip'; g.add(lip);
    for (const sx of [-1, 1]) { const len = Math.hypot(yb - yf - 0.012, sT(0, yb) - sT(0, yf)), sd = new THREE.Mesh(new THREE.BoxGeometry(0.0006, 0.0010, len), mats.kbEdge); sd.position.set(sx * (S.hw + 0.0002), sT(0, S.cy) - th * 0.5, -S.cy); sd.rotation.x = slope; g.add(sd); }
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * fw + 0.004, 2 * fd + 0.004), mats.kbUnder); fl.rotation.x = -Math.PI / 2; fl.position.set(0, yP + 0.00025, 0); fl.name = 'kb-floor'; deck.add(fl); }
  g.userData = { keys, deck, lamps: [], flat: true, plateY: yP, size: { w: 2 * F.hw, d: 2 * F.hh, hFront: hTop(-F.hh), hBack: hTop(F.hh) } };
  return g;
}
/** The flat terminal's own parts: `inner` = what nods with the head (monitor coordinates), `base` = what stands on the desk.
 *  v11 owner27 deskfuture3: A THIN SHEET OF GLASS ON A SLIM STEM, NOTHING ABOVE IT. Rounds one and two kept a top 23 cm deep over the panel for one palm (the blow,
 *  src/film/touch.js: a beat that is not in the cut now); the director freed the display from it. The sheet: FLAT_GLASS (300 x 218 mm, 6 mm, corners of 6 mm), the
 *  picture where it always was; a stem 22 mm wide rises behind its middle from a small foot that runs back from under it. The blow's hand takes the sheet's top edge
 *  (touch.js EDGE: the same numbers). */
const FLAT_GLASS = { hw: 0.150, hh: 0.10925, rc: 0.011, cx: 0, cy: 0.20875 }, FLAT_STEM_Z = 0.1676;
function buildFlatHead(o) {
  const inner = new THREE.Group(), base = new THREE.Group(), cast = m => { m.castShadow = m.receiveShadow = true; return m; };
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x030304, roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 }), frame = new THREE.MeshPhysicalMaterial({ color: o.flatFrameColor ?? 0x2b2f35, roughness: 0.34, metalness: 0.75 });
  const P = FLAT_GLASS, e = 0.0006;
  /* v11 owner27 deskfuture11: (the macro pass) THE BEZEL AS A MADE EDGE: the sheet's front edge is ground to a chamfer 1.4 mm wide (it was a 0.6 mm break), a bright line round the glass that takes the screen's and the lamp's light;
     the back keeps its 0.6 mm. The sheet's outline, thickness and faces are where they were. */
  inner.add(cast(new THREE.Mesh(loft([inset(P, e, 0.1716), inset(P, 0, 0.1716 + e, { edge: 1 }), inset(P, 0, 0.1776 - 0.0014, { edge: 1 }), inset(P, 0.0014, 0.1776)], { nc: 6, nx: 2, ny: 2, capStart: true, capEnd: true }), glass)));
  // (its back is not a blank black board: a satin shell 2 mm proud, set in 9 mm from the glass's edge, so that from the hall's side it is a made thing with a lit rim of glass round it)
  inner.add(cast(new THREE.Mesh(loft([inset(P, 0.0095, 0.1696), inset(P, 0.009, 0.1700, { edge: 1 }), inset(P, 0.009, 0.1717)], { nc: 5, nx: 2, ny: 2, capStart: true }), frame)));
  // v11 owner27 deskfuture4: the sheet is EDGE-LIT from below: a line of the candidate's colour let into its lower edge, looking down at the desk (level and colour from createCRT's update: it lives and dies with the picture)
  const under = new THREE.Mesh(new THREE.BoxGeometry(2 * P.hw - 0.03, 0.0008, 0.0036), new THREE.MeshBasicMaterial({ color: 0x000000 })); under.position.set(0, P.cy - P.hh - 0.0003, 0.1746); under.name = 'crt-under-edge'; inner.add(under);
  const zs = FLAT_STEM_Z, stem = cast(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.118, 0.007), frame)); stem.position.set(0, 0.143, zs); inner.add(stem);
  const pad = cast(new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.060, 0.0025), frame)); pad.position.set(0, 0.185, 0.1716 - 0.0012); inner.add(pad);      // where the stem holds the sheet
  // (the head leans back 5 degrees about a point far behind the sheet: the stem's foot end is at y 0.100, z 0.166 on the desk)
  const zb = 0.166, neck = cast(new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.094, 0.009), frame)); neck.position.set(0, 0.050, zb); base.add(neck);
  const hinge = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.034, 28), frame)); hinge.rotation.z = Math.PI / 2; hinge.position.set(0, 0.097, zb); base.add(hinge);
  /* v11 owner27 deskfuture10: (the macro pass: at 4K in g11_close the hinge was one plain barrel) a made joint: three knuckles parted by two fine grooves' shoulders, and a slotted pin's head at each end */
  { const kn = new THREE.TorusGeometry(0.0069, 0.00032, 8, 40); for (const x of [-0.0057, 0.0057]) for (const dx of [-0.0005, 0.0005]) { const r = cast(new THREE.Mesh(kn, frame)); r.rotation.y = Math.PI / 2; r.position.set(x + dx, 0.097, zb); base.add(r); }
    for (const sx of [-1, 1]) { const cap = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0050, 0.0012, 24), frame)); cap.rotation.z = Math.PI / 2; cap.position.set(sx * 0.0176, 0.097, zb); base.add(cap);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.0005, 0.0010, 0.0074), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9 })); slot.rotation.x = 0.5; slot.position.set(sx * 0.0181, 0.097, zb); base.add(slot); } }
  const PL = { hw: 0.080, hh: 0.068, rc: 0.012, cx: 0, cy: -(zb - 0.068 + 0.012) };      // (the foot runs back from under the sheet)
  base.add(cast(new THREE.Mesh(loft([inset(PL, 0.0006, 0.0003), inset(PL, 0, 0.0009, { edge: 1 }), inset(PL, 0, 0.0030, { edge: 1 }), inset(PL, 0.0006, 0.0036)], { nc: 4, nx: 3, ny: 3, capEnd: true, matrix: UPRIGHT }), frame)));
  return { inner, base, under, materials: { glass, frame } };
}

// ------------------------------------------------------------------------------------------------ createCRT
let mirroring = false;      // one mirror pass at a time: terminals seen inside another terminal's reflection keep the environment map
export function createCRT(opts = {}) {
  const o = { phosphor: 'amber', brightness: 5.5, power: 1, tilt: 5, keyboard: true, keyboardOffset: [0, 0, 0.26], keyboardYaw: 0, cable: true, cableSide: -1, glow: 1.6, spill: 1.6, shadow: true,
    casingColor: 0x414d46, bezelColor: 0x0b0c0b, keyColor: 0x8d8a7c, modColor: 0x363c36, dust: 0.5, wear: 0.6, burnIn: 0.6, unit: '0412', seed: 1, envMap: null, reflect: false, alarmColor: 0xff5a1a, rail: false, railGlow: 45, look: 'tube', ...opts };
  const flat = o.look === 'flat';      // v11 owner27 deskfuture: (look: 'flat')
  const rand = rng(o.seed * 9173 + 5), group = new THREE.Group(), head = new THREE.Group(); group.name = 'crt';
  const pivot = new THREE.Vector3(0, 0.078, -0.02); head.position.copy(pivot); head.rotation.x = -o.tilt * Math.PI / 180; group.add(head);
  const inner = new THREE.Group(); inner.position.copy(pivot).negate(); head.add(inner);                 // parts are modelled in monitor coordinates
  const cast = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
  const st = SLOT.top, ss = SLOT.side;
  const slots = { uSlotTop: { value: new THREE.Vector4(st.pitch, (st.n - 1) / 2, st.w / 2, st.len / 2) }, uSlotSide: { value: new THREE.Vector4(ss.pitch, (ss.n - 1) / 2, ss.w / 2, ss.len / 2) },
    uSlotTopZ: { value: new THREE.Vector4(st.z[0], st.z[1], ZA + 0.0016, 0) }, uSlotSideP: { value: new THREE.Vector4(ss.y, ss.z, 0, 0) } };
  const U = tubeUniforms(o), RASTER_AREA = TUBE.w * 0.905 * TUBE.h * 0.885;
  const spill = { uSpillCol: { value: new THREE.Vector3() }, uSpillRect: { value: new THREE.Vector4(TUBE.cy, TUBE.z - 0.016, TUBE.w / 2 * 0.905, TUBE.h / 2 * 0.885) } };
  const labels = canvasTexture(1024, 288, (g, W, H) => {                                               // silk-screened legends on the chin, 8000 px per metre
    g.fillStyle = 'rgba(214,210,190,0.92)'; g.strokeStyle = 'rgba(214,210,190,0.85)'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `600 26px ${LABEL}`; g.letterSpacing = '3px';
    g.fillText('POWER', 192, 224); g.fillText('BRIGHT', 512, 224); g.fillText('CONTRAST', 832, 224);
    for (const x of [512, 832]) for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.25 - 1.5 * i / 10), r0 = 78, r1 = i % 5 === 0 ? 96 : 88; g.lineWidth = i % 5 === 0 ? 4 : 2.5; g.beginPath(); g.moveTo(x + r0 * Math.cos(a), 108 - r0 * Math.sin(a)); g.lineTo(x + r1 * Math.cos(a), 108 - r1 * Math.sin(a)); g.stroke(); }
  });
  const badge = canvasTexture(1024, 200, (g, W, H) => {
    g.fillStyle = '#0b0c0b'; g.fillRect(0, 0, W, H); const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#d2cfc4'); grd.addColorStop(0.5, '#b4b1a6'); grd.addColorStop(1, '#c8c5ba');
    g.strokeStyle = grd; g.lineWidth = 8; g.strokeRect(10, 10, W - 20, H - 20); g.fillStyle = grd; g.textBaseline = 'middle'; g.font = `600 118px ${LABEL}`; g.letterSpacing = '26px'; g.fillText('HALDEN', 52, 106);
    g.font = `600 44px ${LABEL}`; g.letterSpacing = '8px'; g.textAlign = 'right'; g.fillText('CR-TERM', W - 46, 72); g.fillText('MODEL 220', W - 46, 132);
  });
  const sticker = canvasTexture(512, 160, (g, W, H) => {
    g.fillStyle = '#d8d0b4'; g.fillRect(0, 0, W, H); const r = rng(o.seed + 77);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(90,70,40,${0.03 + 0.05 * r()})`; g.fillRect(r() * W, r() * H, 2 + r() * 14, 1 + r() * 2); }
    g.fillStyle = '#20242c'; g.textBaseline = 'middle'; g.font = `600 34px ${LABEL}`; g.letterSpacing = '4px'; g.fillText('PROPERTY OF HALDEN', 22, 34);
    g.font = `600 62px ${LABEL}`; g.letterSpacing = '6px'; g.fillText(`UNIT ${o.unit}`, 22, 92); g.font = `600 24px ${LABEL}`; g.letterSpacing = '3px'; g.fillText('CAPABILITY REVIEW  ·  DO NOT REMOVE', 22, 138);
    g.strokeStyle = '#20242c'; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
  });
  const grid = { cols: 80, rows: 24 };
  const burnTex = canvasTexture(640, 480, (g, W, H) => {                                              // what this screen has shown for years: the status line and the prompt column
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const cw = W / grid.cols, rh = H / grid.rows, vt = document.fonts.check('16px "VT323"');
    g.filter = 'blur(0.8px)'; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.font = `${Math.round(rh * 0.98)}px ${vt ? '"VT323"' : 'Menlo, monospace'}`;
    const put = (str, col, row, a = 1) => { g.globalAlpha = a; [...str].forEach((ch, i) => { if (ch !== ' ') { g.save(); g.translate((col + i) * cw, (row + 0.8) * rh); g.scale(cw / g.measureText('M').width, 1); g.fillText(ch, 0, 0); g.restore(); } }); };
    put('HALDEN CR-TERM 3.8', 1, grid.rows - 1); put('L88 C88  88:88:88', grid.cols - 18, grid.rows - 1, 0.8); g.globalAlpha = 0.7; g.fillRect(0, (grid.rows - 1) * rh, W, 1.5);
    for (let r = 0; r < grid.rows - 1; r++) put('$', 0, r, 0.25 + 0.2 * ((r * 7) % 3)); put('[harness 3.8.2] run r', 0, 0, 0.5); g.globalAlpha = 1; g.filter = 'none';
  }, { srgb: false });
  burnTex.generateMipmaps = true; burnTex.minFilter = THREE.LinearMipmapLinearFilter; U.uBurn.value = burnTex;
  const rating = canvasTexture(768, 360, (g, W, H) => {
    const grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, '#9c9a92'); grd.addColorStop(0.5, '#b9b7ae'); grd.addColorStop(1, '#8f8d86'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.fillStyle = '#15171a'; g.strokeStyle = '#15171a'; g.lineWidth = 4; g.strokeRect(12, 12, W - 24, H - 24); g.textBaseline = 'middle'; g.font = `600 64px ${LABEL}`; g.letterSpacing = '10px'; g.fillText('HALDEN', 36, 62);
    g.font = `600 34px ${LABEL}`; g.letterSpacing = '3px'; g.fillText('DATA TERMINAL  CR-TERM 220', 36, 124); g.fillRect(36, 152, W - 72, 3);
    g.font = `600 30px ${LABEL}`; ['220-240 V ~   50 Hz   0.45 A   65 W', `SERIAL  CR220-${o.unit}-${1000 + ((o.seed * 7919) % 8999)}`, 'CAUTION: HIGH VOLTAGE INSIDE. DO NOT REMOVE COVER.', 'REFER SERVICING TO QUALIFIED PERSONNEL.'].forEach((t, i) => g.fillText(t, 36, 190 + i * 40));
  });
  const keysDef = keyLayout(), legend = canvasTexture(2048, 1024, (g, W, H) => drawLegends(g, W, H, keysDef), { srgb: false, flipY: false });
  const panelLabel = canvasTexture(512, 40, (g, W, H) => { g.fillStyle = 'rgba(214,210,190,0.9)'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `600 22px ${LABEL}`; g.letterSpacing = '2px'; ['ON LINE', 'LOCAL', 'KBD LOCKED', 'WAIT'].forEach((s, i) => g.fillText(s, W * (i + 0.5) / 4, 20)); });
  const ph = PHOSPHOR[o.phosphor] || PHOSPHOR.amber;
  const mats = {
    casing: plastic({ color: o.casingColor, dust: o.dust, wear: o.wear, seed: o.seed }),
    housing: plastic({ color: o.casingColor, dust: o.dust, wear: o.wear, seed: o.seed, slots }),
    collar: plastic({ color: new THREE.Color(o.casingColor).multiplyScalar(0.32), dust: o.dust * 1.6, wear: 0, seed: o.seed + 3, side: THREE.DoubleSide }),
    bezel: plastic({ color: o.bezelColor, roughness: 0.48, grain: 0.7, dust: o.dust * 1.5, wear: o.wear, age: 0, seed: o.seed + 1, spill, flatZ: ZF }),
    knob: plastic({ color: 0x0d0e0d, roughness: 0.42, grain: 0.5, dust: o.dust, wear: o.wear * 1.4, age: 0, seed: o.seed + 2 }),
    keycap: plastic({ color: 0xffffff, roughness: 0.5, grain: 0.8, dust: o.dust * 0.7, wear: o.wear, age: 0.7, seed: o.seed + 4, legend }),
    plate: new THREE.MeshStandardMaterial({ color: 0x0b0c0c, roughness: 0.55, metalness: 0.6 }),
    liner: new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 0.9 }),
    cable: new THREE.MeshStandardMaterial({ color: 0x0c0c0b, roughness: 0.38 }),
    led: selfLit(new THREE.MeshBasicMaterial({ color: new THREE.Color(ph.mid[0] * 5, ph.mid[1] * 5, ph.mid[2] * 5) })), ledOff: new THREE.MeshStandardMaterial({ color: 0x2a1a08, roughness: 0.3 }),
    labels: new THREE.MeshStandardMaterial({ map: labels, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    panelLabel: new THREE.MeshStandardMaterial({ map: panelLabel, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    badge: new THREE.MeshStandardMaterial({ map: badge, bumpMap: badge, bumpScale: 0.5, roughness: 0.36, metalness: 0.25 }),
    zinc: new THREE.MeshStandardMaterial({ color: 0x2b2c29, roughness: 0.42, metalness: 0.75 }),
    rating: new THREE.MeshStandardMaterial({ map: rating, roughness: 0.5, metalness: 0.3 }),
    sticker: new THREE.MeshStandardMaterial({ map: sticker, roughness: 0.82 }),
    tube: tubeMaterial(U, o.envMap, !!o.reflect),
  };
  // v11 owner27 deskfuture: the flat keyboard's materials and its sheet of fine legends
  let legendFlat = null;
  if (flat) { legendFlat = canvasTexture(16 * FLAT_TILE, 6 * FLAT_TILE, (g, W, H) => drawLegendsFlat(g, W, H, keysDef), { srgb: false, flipY: false }); legendFlat.userData.tile = FLAT_TILE; legendFlat.anisotropy = 16;
    mats.keycapTube = mats.keycap; mats.keycap = flatKeyMaterial(legendFlat, o.accent ?? 0xdfe6ee /* v11 owner27 deskfuture2 */); { const ac = new THREE.Color(o.accent ?? 0xdfe6ee), mx = Math.max(ac.r, ac.g, ac.b, 1e-3), c3 = k => new THREE.Color((0.25 + 0.75 * ac.r / mx) * k, (0.25 + 0.75 * ac.g / mx) * k, (0.25 + 0.75 * ac.b / mx) * k); mats.kbEdge = selfLit(new THREE.MeshBasicMaterial({ color: c3(o.kbEdge ?? 1.5) })); mats.kbUnder = floorLit(new THREE.MeshBasicMaterial({ color: c3(o.kbUnder ?? 0.22) })) /* v11 owner27 deskfuture9: */; } /* v11 owner27 deskfuture3: (the keyboard's lip and floor) */ mats.slab = slabMaterial(o.flatFrameColor ?? 0x2b2f35) /* v11 owner27 deskfuture9: */; mats.plinth = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.85 }); }
  // --- casing, bezel, tube
  const casing = cast(new THREE.Mesh(casingGeometry(), mats.housing)), bezel = cast(new THREE.Mesh(bezelGeometry(), mats.bezel), false);
  const screen = new THREE.Mesh(tubeGeometry(TUBE.w, TUBE.h, flat ? 60 : TUBE.R /* v11 owner27 deskfuture: (a flat glass) */, 0.008), mats.tube); screen.position.set(0, TUBE.cy, TUBE.z); screen.receiveShadow = true; screen.name = 'crt-screen';
  const collars = cast(new THREE.Mesh(slotCollars(), mats.collar), false);
  const li = z => inset(housing(z), 0.0042, z), liner = new THREE.Mesh(loft([li(-0.168), li(-0.05), li(0.07), li(0.141)], { nc: 3, nx: 2, ny: 2, capStart: true, capEnd: true }), mats.liner);
  inner.add(casing, bezel, screen, collars, liner);
  // --- chin: badge, power lamp, two knobs, legends; inventory label on the top
  const chinY = 0.079, badgeY = 0.076;
  const plateG = loft([{ hw: 0.031, hh: 0.0062, rc: 0.0012, z: 0 }, { hw: 0.031, hh: 0.0062, rc: 0.0012, z: 0.0008, edge: 1 }, { hw: 0.0305, hh: 0.0057, rc: 0.001, z: 0.0012, edge: 1 }], { nc: 3, nx: 3, ny: 2, capEnd: true });
  const plateM = cast(new THREE.Mesh(plateG, mats.knob), false); plateM.position.set(-0.132, badgeY, ZF - 0.0002);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.0596, 0.0102), mats.badge); face.position.set(-0.132, badgeY, ZF + 0.00105);
  const knobG = lathe([[0.0079, 0, 0], [0.0076, 0.0018, 0], [0.0066, 0.0024, 1], [0.0064, 0.0086, 1], [0.0058, 0.0095, 0], [0.0001, 0.0096, 0]], 60, 30, 0.00022); knobG.rotateX(Math.PI / 2);
  const knobs = [0.118, 0.158].map((x, i) => { const k = cast(new THREE.Mesh(knobG, mats.knob)); k.position.set(x, chinY, ZF); k.rotation.z = (i ? -0.9 : 0.5);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.0009, 0.0042, 0.0003), new THREE.MeshStandardMaterial({ color: 0xcfcab4, roughness: 0.6 })); tick.position.set(0, 0.0036, 0.0097); k.add(tick); return k; });
  const ledRing = new THREE.Mesh(lathe([[0.0042, 0, 0], [0.0040, 0.0012, 0], [0.0026, 0.0014, 0], [0.0024, 0.0004, 0]], 28), mats.knob); ledRing.rotation.x = Math.PI / 2; ledRing.position.set(0.078, chinY, ZF);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mats.led); led.rotation.x = Math.PI / 2; led.position.set(0.078, chinY, ZF + 0.0003);
  const legends = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.036), mats.labels); legends.position.set(0.118, 0.0745, ZF + 0.00012);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.018, 6, 2), mats.sticker); tag.rotation.set(-Math.PI / 2, 0, 0.035); tag.position.set(0.118, FRAME.cy + FRAME.hh + 0.00012, 0.166); tag.receiveShadow = true;
  inner.add(plateM, face, ...knobs, ledRing, led, legends, tag);
  // --- optional rail: a brass strip on the top front edge with ten jewel pilot lamps (01-10) and an engraved 0.50 tick between 05 and 06
  let rail = null;
  if (o.rail) {
    const rg = new THREE.Group(); rg.position.set(0, FRAME.cy + FRAME.hh + 0.0012, ZF - 0.0135); rg.rotation.x = -0.82; inner.add(rg);
    const engr = canvasTexture(4096, 280, (g, W, H) => {
      const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#b08a3a'); grd.addColorStop(0.5, '#c9a352'); grd.addColorStop(1, '#a37d30'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
      const r = rng(o.seed + 5); g.globalAlpha = 0.10; for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? '#fff' : '#3a2a08'; g.fillRect(r() * W, r() * H, 80 + r() * 600, 1); } g.globalAlpha = 1;      // brushing
      g.fillStyle = '#16110a'; g.textAlign = 'center'; g.textBaseline = 'middle'; const k = W / 0.298;
      for (let i = 0; i < 10; i++) { g.font = `600 44px ${LABEL}`; g.fillText(String(i + 1).padStart(2, '0'), W / 2 + railX(i) * k, H - 34); }
      g.font = `600 84px ${LABEL}`; g.fillText('0.50', W / 2, H / 2 + 10); g.fillRect(W / 2 - 4, 6, 8, 44); g.fillRect(W / 2 - 4, H - 50, 8, 44);
    });
    const brass = new THREE.MeshStandardMaterial({ color: 0xb8923f, roughness: 0.36, metalness: 0.92 }), face = new THREE.MeshStandardMaterial({ map: engr, bumpMap: engr, bumpScale: 0.4, roughness: 0.38, metalness: 0.9 });
    const strip = cast(new THREE.Mesh(loft([{ hw: 0.150, hh: 0.0112, rc: 0.002, z: -0.004 }, { hw: 0.150, hh: 0.0112, rc: 0.002, z: 0.0022, edge: 1 }, { hw: 0.1493, hh: 0.0105, rc: 0.0016, z: 0.003, edge: 1 }], { nc: 3, nx: 6, ny: 1, capStart: true, capEnd: true }), brass));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.298, 0.0204), face); plate.position.z = 0.00306; rg.add(strip, plate);
    const ringG = lathe([[0.0074, 0, 0], [0.0072, 0.0016, 0], [0.0062, 0.0021, 0], [0.0058, 0.0008, 0]], 24), jewelG = new THREE.SphereGeometry(0.0058, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2); ringG.rotateX(Math.PI / 2); jewelG.rotateX(Math.PI / 2); jewelG.scale(1, 1, 0.7);
    const amber = new THREE.Color(ph.mid[0], ph.mid[1], ph.mid[2]), lampsR = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.MeshPhysicalMaterial({ color: 0x6b4410, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06, flatShading: true, emissive: amber, emissiveIntensity: 0 });
      m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + ALPHA_MASK); }; m.customProgramCacheKey = () => 'crt-jewel';
      const ring = new THREE.Mesh(ringG, mats.zinc), jewel = new THREE.Mesh(jewelG, m); ring.position.set(railX(i), 0.0026, 0.003); jewel.position.set(railX(i), 0.0026, 0.0036); rg.add(ring, jewel); lampsR.push(jewel);
    }
    rail = { group: rg, lamps: lampsR, /** Light lamp i (0..9): level 0 = dark glass, 1 = lit (HDR emissive railGlow). */ set(i, level) { if (lampsR[i]) lampsR[i].material.emissiveIntensity = level * o.railGlow; }, setAll(levels) { lampsR.forEach((l, i) => { l.material.emissiveIntensity = (levels[i] || 0) * o.railGlow; }); } };
  }
  // --- rear: connector plate with two D-sub sockets, rating label, mains lead, case screws
  const back = new THREE.Group(); back.position.set(0, HB.cy, -0.1862); back.rotation.y = Math.PI; inner.add(back);                 // local +Z looks out of the back
  const cplate = cast(new THREE.Mesh(loft([{ hw: 0.05, hh: 0.024, rc: 0.002, z: 0 }, { hw: 0.05, hh: 0.024, rc: 0.002, z: 0.0012, edge: 1 }], { nc: 2, nx: 2, ny: 2, capEnd: true }), mats.zinc), false); cplate.position.set(0.058, 0.028, 0); back.add(cplate);
  for (const [x, w] of [[0.036, 0.0195], [0.084, 0.012]]) {
    const shell = new THREE.Mesh(loft([{ hw: w, hh: 0.0052, rc: 0.0028, z: 0.0012 }, { hw: w, hh: 0.0052, rc: 0.0028, z: 0.0068, edge: 1 }, { hw: w - 0.0008, hh: 0.0044, rc: 0.0022, z: 0.0068, hard: true }, { hw: w - 0.0008, hh: 0.0044, rc: 0.0022, z: 0.002 }], { nc: 3, nx: 3, ny: 1, capEnd: true }), mats.zinc); shell.position.set(x, 0.028, 0); back.add(shell);
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.005, 6), mats.zinc); post.rotation.x = Math.PI / 2; post.position.set(x + sx * (w + 0.0052), 0.028, 0.0035); back.add(post); } }
  const rlabel = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.0366), mats.rating); rlabel.position.set(-0.058, 0.026, 0.0002); back.add(rlabel);
  const screwG = lathe([[0.0001, 0.0019, 0], [0.0016, 0.0018, 0], [0.0029, 0.0012, 0], [0.0033, 0.0, 0]].reverse(), 14), slotG = new THREE.BoxGeometry(0.0046, 0.0005, 0.0009);
  const screw = (parent, x, y, z, nrm) => { const sm = new THREE.Mesh(screwG, mats.zinc); sm.position.set(x, y, z); sm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm); parent.add(sm);
    for (const a of [0, Math.PI / 2]) { const sl = new THREE.Mesh(slotG, mats.liner); sl.position.y = 0.0018; sl.rotation.y = a + x * 40; sm.add(sl); } };
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(inner, sx * (HB.hw - 0.0235), HB.cy + sy * (HB.hh - 0.0235), -0.19, new THREE.Vector3(0, 0, -1));
  for (const sx of [-1, 1]) { const nrm = new THREE.Vector3(sx * (ZA - ZB), 0, -(HA.hw - HB.hw)).normalize(); for (const [z, y] of [[-0.135, 0.125], [0.105, 0.105]]) screw(inner, sx * housing(z).hw, y, z, nrm); }
  head.updateMatrix(); inner.updateMatrix(); back.updateMatrix();                                           // the mains lead leaves the tilted head and hangs down behind the desk
  const toGroup = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(back.matrix).applyMatrix4(inner.matrix).applyMatrix4(head.matrix), c0 = toGroup(0.062, -0.052, 0.02), c1 = toGroup(0.062, -0.055, 0.05);
  const mains = new THREE.CatmullRomCurve3([c0, c1, new THREE.Vector3(c1.x, c1.y - 0.07, c1.z - 0.028), new THREE.Vector3(c1.x + 0.004, -0.06, c1.z - 0.034), new THREE.Vector3(c1.x + 0.012, -0.5, c1.z - 0.03)]);
  group.add(cast(new THREE.Mesh(new THREE.TubeGeometry(mains, 48, 0.0032, 8), mats.cable)));
  const boot = new THREE.Mesh(lathe([[0.0075, 0, 0], [0.0072, 0.004, 0], [0.0052, 0.012, 0], [0.0042, 0.024, 0], [0.0036, 0.026, 0]], 16), mats.cable); boot.rotation.x = Math.PI / 2; boot.position.set(0.062, -0.052, 0); back.add(boot);
  // --- tilt-and-swivel base (fixed to the desk)
  const base = new THREE.Group(); group.add(base);
  const PL = { hw: 0.130, hh: 0.112, rc: 0.034, cx: 0, cy: 0.02 }, q = Math.PI / 2, pr = 0.006, ph0 = 0.022, PR = [inset(PL, 0.004, 0.0008), inset(PL, 0.001, 0.0008, { hard: true }), inset(PL, 0, 0.003, { edge: 0.5 }), inset(PL, 0, ph0 - pr)];
  for (let k = 1; k <= 4; k++) PR.push(inset(PL, pr * (1 - Math.cos(q * k / 4)), ph0 - pr + pr * Math.sin(q * k / 4), { edge: 1 }));
  PR.push(inset(PL, 0.03, ph0));
  base.add(cast(new THREE.Mesh(loft(PR, { nc: 6, nx: 6, ny: 6, capStart: true, capEnd: true, matrix: UPRIGHT }), mats.casing)));
  const turn = cast(new THREE.Mesh(lathe([[0.104, ph0 - 0.001, 0], [0.104, ph0 + 0.0035, 0], [0.1015, ph0 + 0.006, 0], [0.066, ph0 + 0.0085, 0], [0.060, ph0 + 0.016, 0], [0.056, 0.058, 0], [0.070, 0.074, 0], [0.076, 0.092, 0]], 56), mats.casing)); turn.position.z = -0.02; base.add(turn);
  // --- keyboard and its coiled lead
  let keyboard = new THREE.Group(), keys = [];
  if (o.keyboard) {
    keyboard = (flat ? buildKeyboardFlat : buildKeyboard)(o, mats, rand) /* v11 owner27 deskfuture: (flat) */; keyboard.position.fromArray(o.keyboardOffset); keyboard.rotation.y = o.keyboardYaw; group.add(keyboard); keys = keyboard.userData.keys;
    if (o.cable) {
      const s = o.cableSide, kz = o.keyboardOffset[2] - keyboard.userData.size.d / 2, kx = o.keyboardOffset[0];
      const path = new THREE.CatmullRomCurve3([[kx + s * 0.165, 0.015, kz + 0.004], [kx + s * 0.172, 0.012, kz - 0.018], [s * 0.215, 0.0066, kz - 0.05], [s * 0.272, 0.0066, 0.085], [s * 0.282, 0.0066, 0.0], [s * 0.225, 0.0066, -0.062], [s * 0.15, 0.011, -0.058], [s * 0.118, 0.012, -0.05]].map(p => new THREE.Vector3(...p)), false, 'centripetal');
      path.arcLengthDivisions = 600; const len = path.getLength(), turns = Math.round(len / 0.0041), frames = path.computeFrenetFrames(300, false), P = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3();
      const coil = (t, out) => { path.getPointAt(t, P); const i = Math.min(300, Math.round(t * 300)); side.crossVectors(frames.tangents[i], up).normalize();
        const amp = 0.0046 * smooth(0.12, 0.2, t) * (1 - smooth(0.80, 0.88, t)), a = t * turns * Math.PI * 2; return out.copy(P).addScaledVector(side, amp * Math.cos(a)).addScaledVector(up, amp * Math.sin(a)); };
      const lead = cast(new THREE.Mesh(sweep(coil, turns * 14, 0.0017, 6), mats.cable)); group.add(lead);
      for (const [t, r] of [[0, 0.0034], [1, 0.0034]]) { const p0 = path.getPointAt(t), p1 = path.getPointAt(t ? 0.975 : 0.025), boot = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, r, p0.distanceTo(p1), 10), mats.cable); boot.position.copy(p0).lerp(p1, 0.5); boot.quaternion.setFromUnitVectors(up, p1.clone().sub(p0).normalize()); group.add(boot); }
    }
  }
  // --- the screen's own light: a spot whose position is jittered over the raster each sub-frame, i.e. a real area light with soft shadows
  let light = null; const glowCol = new THREE.Color(ph.mid[0], ph.mid[1] * 1.1 + 0.04, ph.mid[2] * 1.6 + 0.06);
  if (o.glow > 0) {
    light = new THREE.SpotLight(glowCol, o.glow, 3.5, 1.45, 1.0, 2);      // wide soft cone: close to a diffuse emitter's cosine falloff
    light.position.set(0, TUBE.cy, TUBE.z + 0.004); light.target.position.set(0, TUBE.cy - 0.02, TUBE.z + 1); inner.add(light, light.target);
    if (o.shadow) { light.castShadow = true; light.shadow.mapSize.set(2048, 2048); light.shadow.camera.near = 0.02; light.shadow.camera.far = 3.5; light.shadow.bias = -0.0006; light.shadow.normalBias = 0.002; }
  }
  // v11 owner27 deskfuture: the flat terminal: everything of the old one but the glass, its light and the keyboard is put away (built, not drawn: `parts` keeps its names), and the panel, its wing and its stand are added
  let flatParts = null, edgePool = null; const accentV = new THREE.Vector3(1, 1, 1);      // v11 owner27 deskfuture2:
  if (flat) { const keepG = new Set([head, keyboard]), keepI = new Set([screen, light, light && light.target]);
    for (const c of group.children) if (!keepG.has(c)) c.visible = false; for (const c of inner.children) if (!keepI.has(c)) c.visible = false;
    flatParts = buildFlatHead(o); inner.add(flatParts.inner); group.add(flatParts.base); mats.glass = flatParts.materials.glass; mats.frame = flatParts.materials.frame;
    // v11 owner27 deskfuture2: (the picture 3.5 mm down in the glass: it slides behind the surface as the lens moves; the rim line; the pool of the screen's own light on the desk under the glass's lower edge: an additive card, level and colour from update)
    { const ac = new THREE.Color(o.accent ?? 0xdfe6ee), mx = Math.max(ac.r, ac.g, ac.b, 1e-3); accentV.set(0.25 + 0.75 * ac.r / mx, 0.25 + 0.75 * ac.g / mx, 0.25 + 0.75 * ac.b / mx); U.uRim.value.copy(accentV).multiplyScalar(o.rim ?? 0.55); U.uAcc.value.copy(accentV) /* v11 owner27 deskfuture5: (the accent ink in the candidate's own colour) */;
      const pg = new THREE.PlaneGeometry(0.44, 0.20); pg.rotateX(-Math.PI / 2); edgePool = new THREE.Mesh(pg, new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */`varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */`uniform vec3 uCol; varying vec2 vP; void main() { float a = exp(-pow(vP.y / 0.034, 2.0)) * (1.0 - smoothstep(0.10, 0.20, abs(vP.x))); gl_FragColor = vec4(uCol * a, 0.0); }` }));
      edgePool.position.set(0, 0.0007, 0.192); edgePool.renderOrder = 2; edgePool.name = 'crt-edge-pool'; group.add(edgePool); }
    mats.tube.color.multiplyScalar(0.3);      // v11 owner27 deskfuture3: (the unlit glass takes less of the desk lamp: in the inserts it lay over the picture's foot as a warm haze)
    U.uFlat.value = 1; U.uBarrel.value = 0; U.uMask.value = 0; U.uGrainP.value = 0; U.uHalo.value = 0.03; U.uFlicker.value = 0; U.uHum.value = 0; U.uBurnAmt.value = 0; U.uScanDepth.value = 0; U.uGlass.value = 0.0008 /* v11 owner27 deskfuture3: (round two's 3.5 mm made the picture's edge slide against the glass from the side: the picture lies AT the face) */; U.uDustG.value = Math.min(o.dust, 0.05); U.uSmear.value = o.flatSmear ?? 0.08 /* v11 owner27 deskfuture5: round four's 0.38 (prints in the display's gloss) was not seen in any frame of two rounds: taken out, as ordered (nothing unseen stays) */; }
  // --- optional mirror pass for the glass (reflect: true or a target size in pixels)
  const reflection = { enabled: !!o.reflect, distance: 0.6, layers: null, target: null };
  if (o.reflect) {
    const size = o.reflect === true ? 768 : o.reflect, rt = reflection.target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    rt.depthTexture = new THREE.DepthTexture(size, size);
    Object.assign(U, { uRefl: { value: rt.texture }, uReflDepth: { value: rt.depthTexture }, uReflVP: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, uReflDist: { value: 0.6 } });
    const vcam = new THREE.PerspectiveCamera(90, 1, 0.01, 800), p0 = new THREE.Vector3(), nrm = new THREE.Vector3(), eye = new THREE.Vector3(), up = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), qv = new THREE.Vector4(), rot = new THREE.Matrix4();
    screen.onBeforeRender = (renderer, scene, camera) => {
      U.uReflOn.value = 0; if (!reflection.enabled || mirroring) return;
      p0.setFromMatrixPosition(screen.matrixWorld); nrm.setFromMatrixColumn(screen.matrixWorld, 2).normalize(); eye.setFromMatrixPosition(camera.matrixWorld);
      const d = eye.clone().sub(p0).dot(nrm); if (d <= 0.01) return;
      vcam.position.copy(eye).addScaledVector(nrm, -2 * d);                                             // the eye, mirrored in the glass plane
      rot.extractRotation(camera.matrixWorld); up.set(0, 1, 0).applyMatrix4(rot).reflect(nrm); vcam.up.copy(up); vcam.lookAt(p0);
      vcam.fov = Math.min(118, 2 * (Math.atan(0.16 / eye.distanceTo(p0)) + 0.55) * 180 / Math.PI); vcam.far = camera.far; vcam.updateProjectionMatrix(); vcam.updateMatrixWorld(true);
      if (reflection.layers !== null) vcam.layers.mask = reflection.layers; else vcam.layers.mask = camera.layers.mask;
      U.uReflVP.value.multiplyMatrices(vcam.projectionMatrix, vcam.matrixWorldInverse).multiply(camera.matrixWorld); U.uReflDist.value = reflection.distance;
      // clip everything behind the glass plane (oblique near plane, as in three's Reflector)
      plane.setFromNormalAndCoplanarPoint(nrm, p0).applyMatrix4(vcam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const P = vcam.projectionMatrix.elements; qv.set((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); clip.multiplyScalar(2 / clip.dot(qv));
      P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1 - 0.003; P[14] = clip.w;
      const prevTarget = renderer.getRenderTarget(), prevAuto = renderer.shadowMap.autoUpdate, prevClear = renderer.autoClear; mirroring = true; screen.visible = false;
      renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.state.buffers.depth.setMask(true); renderer.autoClear = true; renderer.render(scene, vcam);
      renderer.shadowMap.autoUpdate = prevAuto; renderer.autoClear = prevClear; renderer.setRenderTarget(prevTarget); screen.visible = true; mirroring = false; U.uReflOn.value = 1;
    };
  }
  // --- behaviour
  let texture = null, presses = [];
  const keyMap = new Map(); keys.forEach(k => k.chars.forEach(c => { if (!keyMap.has(c)) keyMap.set(c, k); }));
  const m4 = new THREE.Matrix4(), down = new THREE.Matrix4();
  const api = {
    group, head, screen, keyboard, light, uniforms: U, materials: mats, keys, reflection, rail, look: o.look, flatParts /* v11 owner27 deskfuture */, parts: { casing, bezel, screen, collars, liner, base, knobs, led },
    ready: Promise.all([loadFonts(), loadFont(), flat ? loadFine() : null /* v11 owner27 deskfuture */]).then(() => { for (const t of [labels, badge, sticker, legend, panelLabel, burnTex, rating, ...((keyboard.userData && keyboard.userData.extraTex) || []) /* v11 owner21 deskrich: the keyboard's maker's line */, ...(legendFlat ? [legendFlat] : []) /* v11 owner27 deskfuture */]) t.userData.redraw(); return api; }),
    /** Show a Terminal's texture (or any white-on-black canvas texture; userData.scanlines / cols describe its raster). */
    // (v10: userData.soft = the Terminal's map of where the beam is defocused. This remark stood in the middle of the next line until 29 Nov 17:48 and cut off its last three
    //  statements: the tube's dot pitch stayed at its default on every terminal. Critique E1 of lab/v10/emphasis.)
    setTexture(tex) { texture = tex; U.uTex.value = tex; if (tex.userData?.soft) U.uSoft.value = tex.userData.soft; const im = tex.image || {}; U.uTexSize.value.set(im.width || 1280, im.height || 960); U.uScan.value = tex.userData?.scanlines || 320; U.uDots.value = tex.userData?.dots || (tex.userData?.cols || 80) * 15;
      const c = tex.userData?.cols || 80, r = tex.userData?.rows || 24; if (c !== grid.cols || r !== grid.rows) { grid.cols = c; grid.rows = r; burnTex.userData.redraw(); } },
    /** Tube drive, 1 = normal: 0 is off, 1.5 a surge. Scales the picture and the light it throws. */
    setPower(x) { U.uPower.value = x; },
    /** [{ t, char }] from Terminal.keyTimes(): the matching keycaps go down for a moment at each time. */
    setKeyPresses(list) { presses = (list || []).filter(p => keyMap.has(p.char) || keyMap.has(String(p.char).toLowerCase())).sort((a, b) => a.t - b.t); },
    keyAt(char) { const k = keyMap.get(char) || keyMap.get(String(char).toLowerCase()); if (!k) return null; keyboard.userData.deck.updateWorldMatrix(true, false); return { position: k.top.clone().applyMatrix4(keyboard.userData.deck.matrixWorld), index: keys.indexOf(k), legend: k.legend }; },
    update(t, ctx) {
      U.uTime.value = t;
      const luma = texture?.userData?.luma ?? 0.0, fl = flat ? 1 /* v11 owner27 deskfuture: (a panel does not flicker) */ : 1 + 0.035 * Math.sin(314.159 * t + U.uPhase.value) + 0.02 * Math.sin(13.09 * t + 1.7 * U.uPhase.value);
      const cd = (o.glow || o.spill) * U.uPower.value * (U.uBright.value / 5.5) * (0.12 + luma / 0.045) * fl, sc = cd / RASTER_AREA;                 // candela -> radiance of the raster
      spill.uSpillCol.value.set(glowCol.r * sc, glowCol.g * sc, glowCol.b * sc);
      if (edgePool) edgePool.material.uniforms.uCol.value.copy(accentV).multiplyScalar((o.edgePool ?? 0.06 /* v11 owner27 deskfuture4: (0.05) */ /* v11 owner27 deskfuture6: (0.16: review25 B16, a bright strip along the foot of g12_insert) */) * cd);
      if (flatParts && flatParts.under) flatParts.under.material.color.setRGB(accentV.x, accentV.y, accentV.z).multiplyScalar(Math.min(1.5, (o.underEdge ?? 0.6 /* v11 owner27 deskfuture6: (1.6: B16) */) * cd));      // v11 owner27 deskfuture4:      // v11 owner27 deskfuture2:
      if (flat && presses.length) {      // v11 owner27 deskfuture2: the keys' light: a struck key flares (0.16 s), and a ring runs out from it at 0.42 m/s, fading over 0.4 s (RETURN's is eight times a letter's)
        const L = api._lev || (api._lev = new Float32Array(keys.length)); L.fill(0); let lo = 0, hi = presses.length, any = false; while (lo < hi) { const mid = (lo + hi) >> 1; if (presses[mid].t < t - 1.2) lo = mid + 1; else hi = mid; }
        for (let i = lo; i < presses.length && presses[i].t <= t; i++) { const p = presses[i], kp = keyMap.get(p.char) || keyMap.get(String(p.char).toLowerCase()); if (!kp) continue; const dt = t - p.t, big = p.char === '\n' || p.char === 'Enter', A = big ? 0.8 : 0.10, r = 0.42 * dt, env = Math.exp(-dt / 0.4); any = true;
          for (let j = 0; j < keys.length; j++) { const k = keys[j], d = Math.hypot(k.top.x - kp.top.x, k.top.z - kp.top.z), q = (d - r) / 0.022; L[j] += (k === kp ? Math.exp(-dt / 0.16) : 0) + A * env * Math.exp(-q * q); } }
        if (any || api._levOn) { const seen = new Set(); for (let j = 0; j < keys.length; j++) { const k = keys[j], at = k.mesh.geometry.attributes.aKey; at.setZ(k.index, Math.min(L[j], 1.6)); if (!seen.has(at)) { seen.add(at); at.needsUpdate = true; } } api._levOn = any; } }
      if (light) {
        light.intensity = cd;
        const jx = ctx ? ctx.rand(20) - 0.5 : 0, jy = ctx ? ctx.rand(21) - 0.5 : 0;
        light.position.set(jx * TUBE.w * 0.88, TUBE.cy + jy * TUBE.h * 0.86, TUBE.z + 0.004); light.target.position.set(jx * TUBE.w * 0.88, TUBE.cy + jy * TUBE.h * 0.86 - 0.02, TUBE.z + 1);
      }
      if (presses.length) {                                                         // keys within reach of time t: 30 ms down, 90 ms back up
        let lo = 0, hi = presses.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (presses[mid].t < t - 0.16) lo = mid + 1; else hi = mid; }
        const touched = new Map();
        for (let i = Math.max(0, lo - 6); i < presses.length && presses[i].t < t + 0.06; i++) { const p = presses[i], k = keyMap.get(p.char) || keyMap.get(String(p.char).toLowerCase()), d = t - p.t; if (!k) continue; const a = d < 0 ? smooth(-0.035, 0, d) : 1 - smooth(0.03, 0.13, d); touched.set(k, Math.max(touched.get(k) || 0, a)); }
        for (const k of keys) { const a = touched.get(k) || 0; if (a === (k.pressed || 0)) continue; k.pressed = a; down.makeTranslation(0, -0.0034 * a, 0); m4.multiplyMatrices(down, k.matrix); k.mesh.setMatrixAt(k.index, m4); k.mesh.instanceMatrix.needsUpdate = true; }
      }
    },
    screenRect() {
      screen.updateWorldMatrix(true, false); const e = screen.matrixWorld.elements, rs = U.uRasterScale.value;
      return { center: new THREE.Vector3().setFromMatrixPosition(screen.matrixWorld), halfRight: new THREE.Vector3(e[0], e[1], e[2]).multiplyScalar(TUBE.w / 2 * rs.x), halfUp: new THREE.Vector3(e[4], e[5], e[6]).multiplyScalar(TUBE.h / 2 * rs.y), normal: new THREE.Vector3(e[8], e[9], e[10]).normalize() };
    },
    focusPoint(target = new THREE.Vector3()) { screen.updateWorldMatrix(true, false); return target.set(0, 0, -U.uGlass.value / 1.52).applyMatrix4(screen.matrixWorld); },
  };
  return api;
}

// ------------------------------------------------------------------------------------------------ crowd: hundreds of light instanced terminals
const CROWD_PAGES = seed => {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)], n = (a, b) => Math.floor(a + r() * (b - a)), pages = [];
  const sections = ['01_reading_comprehension', '02_code_repair', '03_units_and_conversion', '04_arithmetic', '05_symbolic_algebra', '06_data_tables', '07_instructions_following'];
  for (let p = 0; p < 8; p++) {
    const L = [], run = `r41${n(100, 999)}`, co = `/srv/cr/co-${n(0x10000000, 0xffffffff).toString(16)}`, sec = sections[(p + 3) % sections.length];
    L.push(`[harness 3.8.2] run ${run}: section ${sec} is open.`, `Checkout: ${co}.  Task: sections/${sec}/TASK.md`, '');
    while (L.length < 48) {
      const k = r();
      if (k < 0.3) { L.push(`$ cat sections/${sec}/items.txt`); for (let i = 1; i <= n(3, 7); i++) { const a = n(12, 9800), b = n(3, 97), op = pick(['x', '+', '-', '/']); L.push(`${String(i).padStart(2)}. ${a} ${op} ${b} = ?`, `    (A) ${n(100, 99999)}   (B) ${n(100, 99999)}   (C) ${n(100, 99999)}   (D) ${n(100, 99999)}`); } L.push(''); }
      else if (k < 0.55) { L.push(`$ ls -la ${pick(['sections', 'results', 'docs', 'logs', '.'])}`, `total ${n(8, 64)}`); for (let i = 0; i < n(3, 8); i++) L.push(`-r--r--r-- 1 201381 201381 ${String(n(120, 4200)).padStart(5)} Nov 27 17:26 ${pick(['TASK.md', 'items.txt', 'answer_format.md', 'README.md', 'harness.yaml', 'known-issues.md', '01_reading_comprehension.json', '02_code_repair.json', 'Makefile'])}`); L.push(''); }
      else if (k < 0.8) { L.push(`$ ${pick(['cat README.md', 'cat docs/known-issues.md', 'head -20 harness.yaml', 'cat results/README.md'])}`); for (let i = 0; i < n(3, 7); i++) L.push(pick(['# capability-review', 'Checkout of halden/capability-review. The harness runs inside this', 'checkout; only scratch/ is writable during a run.', '    sections/      inputs per section; closed sections are locked', '    results/       one file per closed section (harness-written)', '- EVAL-1902 (open): shell tool occasionally times out on first call.', 'Results are immutable. Never edit results/ by hand.', 'battery: cr-battery   sections: 9   tool_policy: read_only', 'One point per item. No negative marking.'])); L.push(''); }
      else { L.push(`$ submit ${pick(['8SHC', '8494', 'TXYN', '48M2', 'Q7RD'])}:${Array.from({ length: 10 }, () => pick(['A', 'B', 'C', 'D'])).join('')}`, 'accepted', `[harness 3.8.2] section ${sec} closed. Routing is automatic.`, ''); }
    }
    pages.push(L.slice(0, 48));
  }
  return pages;
};
const CROWD_VERT = /* glsl */`attribute vec4 aInst; varying vec4 vInst; varying vec2 vTubeUv; varying vec3 vCP; varying vec3 vCN;`;
const CROWD_SCREEN_FRAG_PARS = /* glsl */`
uniform float uScanK;      // v11 owner27 deskfuture: 1 = a tube (raster lines, flicker, hum bar), 0 = a flat panel
uniform sampler2D uPages; uniform vec3 uColDeep, uColMid, uColHot; uniform float uTime, uBright, uRows, uScan; uniform vec2 uGrid, uRasterScale;
varying vec4 vInst; varying vec2 vTubeUv;
`;
const CROWD_SCREEN_FRAG_MAIN = /* glsl */`
{
  vec2 im = (vTubeUv - 0.5) * 2.0 / uRasterScale; im /= 1.0 + 0.022 * (1.0 - im.yx * im.yx); vec2 iuv = im * 0.5 + 0.5;
  float bez = step(vTubeUv.x, -0.5); roughnessFactor = mix(roughnessFactor, 0.5, bez);                         // the bezel walls ride in this mesh: matt, no picture
  vec2 ed = 1.0 - smoothstep(vec2(0.985), vec2(1.0), abs(im)); float inside = ed.x * ed.y * (1.0 - bez);
  float phase = vInst.x, page = vInst.z, rate = 0.5 + 2.5 * fract(phase * 7.31);                          // lines per second
  float shift = floor(uTime * rate + phase * 97.0);
  float vr = (1.0 - iuv.y) * 0.5 + shift / uRows;                                                          // half of each page is visible at a time
  vec2 tile = vec2(mod(page, uGrid.x), floor(page / uGrid.x));
  vec2 tuv = (tile + vec2(clamp(iuv.x, 0.004, 0.996), fract(vr))) / uGrid; tuv.y = 1.0 - tuv.y;
  vec2 gsc = vec2(1.0, 0.5) / uGrid; float e = 0.008 + textureGrad(uPages, tuv, dFdx(iuv) * gsc, dFdy(iuv) * gsc).r;
  float sy = iuv.y * uScan, ppl = 1.0 / max(fwidth(sy), 1e-4);
  e *= 1.0 + 0.55 * uScanK /* v11 owner27 deskfuture */ * smoothstep(1.8, 4.0, ppl) * cos(6.2832 * sy);
  float fl = 1.0 + uScanK /* v11 owner27 deskfuture */ * (0.04 * sin(314.159 * uTime + phase * 40.0) + 0.03 * sin(13.09 * uTime + phase * 70.0));
  float hb = fract(iuv.y + uTime * 0.19 + phase * 3.0), hum = 1.0 + 0.10 * uScanK /* v11 owner27 deskfuture */ * smoothstep(0.0, 0.10, hb) * (1.0 - smoothstep(0.10, 0.34, hb));
  totalEmissiveRadiance = mix(uColMid, uColHot, 0.25) * e * inside * (1.0 - 0.14 * dot(im, im)) * fl * hum * uBright * vInst.y;
}
`;
const CROWD_BODY_FRAG_PARS = /* glsl */`
uniform float uScanK;      // v11 owner27 deskfuture:
uniform vec3 uGlowCol; uniform float uGlow, uTime; uniform sampler2D uKeys; varying vec4 vInst; varying vec3 vCP; varying vec3 vCN; varying vec2 vTubeUv;
float ch21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;
const CROWD_BODY_FRAG_MAIN = /* glsl */`
{
  float seed = vInst.w;
  diffuseColor.rgb *= 0.86 + 0.28 * fract(seed * 13.7);                                                    // unit-to-unit tone
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.14, 1.03, 0.80), 0.5 * fract(seed * 5.3));
  if (vTubeUv.x > -0.5) { vec4 k = texture2D(uKeys, vTubeUv); diffuseColor.rgb = k.rgb; roughnessFactor = 0.45; }   // key field (uv < -0.5 everywhere else)
  roughnessFactor += 0.1 * (fract(seed * 3.1) - 0.5);
  // the unit's own screen lights its keyboard and base: a small area light straight ahead of the tube
  vec3 L = vec3(0.0, 0.215, 0.20) - vCP; float d2 = dot(L, L); L *= inversesqrt(d2);
  float spill = max(dot(normalize(vCN), L), 0.0) * smoothstep(0.12, 1.0, -L.z) / (d2 + 0.006);                 // same soft cone as the hero terminal's glow light
  float fl = 1.0 + uScanK /* v11 owner27 deskfuture */ * (0.04 * sin(314.159 * uTime + vInst.x * 40.0) + 0.03 * sin(13.09 * uTime + vInst.x * 70.0));
  totalEmissiveRadiance += diffuseColor.rgb * uGlowCol * (uGlow * vInst.y * fl * spill * 0.3183);
}
`;
// v11 owner21 jawhall2: THE CROWD'S SECOND PICTURE (the hall keeps the count: src/film/hallcount.js). From the frame the board says BEGIN the 444 tubes are drawn by a
//   second instanced mesh on the same glass, with the same instance matrices and the same `aInst` (phase, level, -, seed), and the first one is not drawn: until
//   then nothing here is in the picture, and the first mesh, its shader and its atlas are untouched, so every frame before BEGIN is the film's own to the last bit.
//   Its picture is STILL pages, one tile each of an atlas the film draws (the four's own screen: the ten sums, the form with 0 .. 10 boxes filled, ACCEPTED /
//   SECTION 04 CLOSED), and what happens to a tube: aB1 = (tile, how far the raster has fallen in on its middle line 0..1, a white line across the middle, a red
//   line across the middle), aB2 = (a white flash of the whole glass, the page's level, how far the page is painted down from the top 0..1, a random number).
//   The level of the tube's light on its casing, its keys and its desk is aInst.y, as ever.
const CROWD_B_VERT = /* glsl */`attribute vec4 aB1; attribute vec4 aB2; varying vec4 vB1; varying vec4 vB2;`;
const CROWD_B_FRAG_PARS = /* glsl */`
uniform float uScanK;      // v11 owner27 deskfuture:
uniform sampler2D uPagesB; uniform vec3 uColDeep, uColMid, uColHot, uRedB; uniform float uTime, uBright, uScan, uPageB; uniform vec2 uGridB, uRasterScale;
varying vec4 vInst; varying vec2 vTubeUv; varying vec4 vB1; varying vec4 vB2;
`;
const CROWD_B_FRAG_MAIN = /* glsl */`
{
  vec2 im = (vTubeUv - 0.5) * 2.0 / uRasterScale; im /= 1.0 + 0.022 * (1.0 - im.yx * im.yx); vec2 iuv = im * 0.5 + 0.5;
  float bez = step(vTubeUv.x, -0.5); roughnessFactor = mix(roughnessFactor, 0.5, bez);                         // the bezel walls ride in this mesh: matt, no picture
  vec2 ed = 1.0 - smoothstep(vec2(0.985), vec2(1.0), abs(im)); float inside = ed.x * ed.y * (1.0 - bez);
  float phase = vInst.x, tile = floor(vB1.x + 0.5), sq = clamp(vB1.y, 0.0, 1.0), lineW = vB1.z, lineR = vB1.w, flash = vB2.x, pageG = vB2.y, paint = vB2.z;
  float ky = 1.0 - 0.985 * sq, vt = 0.5 + (0.5 - iuv.y) / ky;                                                // rows from the top of the page; the raster falls in on its middle line
  float inY = step(0.0, vt) * step(vt, 1.0) * step(vt, paint + 0.0001);
  vec2 cell = vec2(mod(tile, uGridB.x), floor(tile / uGridB.x));
  vec2 tuv = (cell + vec2(clamp(iuv.x, 0.004, 0.996), clamp(vt, 0.004, 0.996))) / uGridB; tuv.y = 1.0 - tuv.y;
  vec2 gsc = vec2(1.0, 1.0 / ky) / uGridB; vec4 tx = textureGrad(uPagesB, tuv, dFdx(iuv) * gsc, dFdy(iuv) * gsc);
  float sy = iuv.y * uScan, ppl = 1.0 / max(fwidth(sy), 1e-4), scan = 1.0 + 0.55 * uScanK /* v11 owner27 deskfuture */ * smoothstep(1.8, 4.0, ppl) * cos(6.2832 * sy);
  float fl = 1.0 + uScanK /* v11 owner27 deskfuture */ * (0.04 * sin(314.159 * uTime + phase * 40.0) + 0.03 * sin(13.09 * uTime + phase * 70.0));
  float hb = fract(iuv.y + uTime * 0.19 + phase * 3.0), hum = 1.0 + 0.10 * uScanK /* v11 owner27 deskfuture */ * smoothstep(0.0, 0.10, hb) * (1.0 - smoothstep(0.10, 0.34, hb));
  float ln = exp(-pow((iuv.y - 0.5) / 0.016, 2.0)) * (1.0 - smoothstep(0.78, 0.96, abs(im.x)));                // one line across the middle of the glass
  // (round 2: the RED line is three times as thick and less than half as hot. At 0.016 of the glass it was a fifth of a pixel in the mirror floor of cm_floor and swelled and sank as it crossed the mirror's pixels: the watcher's "twinkle")
  float lnR = exp(-pow((iuv.y - 0.5) / 0.05, 2.0)) * (1.0 - smoothstep(0.78, 0.96, abs(im.x)));
  float page = (0.008 + uPageB * tx.g * inY * pageG * scan) * vInst.y, red = uPageB * max(tx.r - tx.g, 0.0) * inY * pageG * scan * vInst.y;
  vec3 white = mix(uColMid, uColHot, 0.25);
  totalEmissiveRadiance = (white * (page + 1.8 * lineW * ln + flash * scan) + uRedB * (red + 0.8 * lineR * lnR)) * inside * (1.0 - 0.14 * dot(im, im)) * fl * hum * uBright;
}
`;
export function createCRTCrowd(count, opts = {}) {
  const o = { phosphor: 'amber', brightness: 5, glow: 1.6, casingColor: 0x414d46, keyColor: 0x8d8a7c, modColor: 0x363c36, keyboardOffset: [0, 0, 0.26], tilt: 5, font: 'VT323', pages: null, pool: true, poolHeight: 0.0015, poolAlbedo: 0.06, seed: 1, look: 'tube', ...opts };
  const flat = o.look === 'flat', scanK = { value: flat ? 0 : 1 };      // v11 owner27 deskfuture: (look: 'flat': the crowd's terminals are the city's too: see THE FLAT LOOK above)
  const ph = PHOSPHOR[o.phosphor] || PHOSPHOR.amber, group = new THREE.Group(); group.name = 'crt-crowd';
  // --- text pages: 8 tiles in a 4 x 2 atlas, 80 columns x 48 rows each, of which half scrolls through the screen
  const pages = o.pages || CROWD_PAGES(o.seed), TW = 640, TH = 768, rows = 48;
  const atlas = canvasTexture(TW * 4, TH * 2, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, TW * 4, TH * 2); g.fillStyle = '#c8c8c8'; g.textBaseline = 'alphabetic';
    const ok = document.fonts.check(`16px "${o.font}"`); g.font = flat ? `500 14px ${FINE}` /* v11 owner27 deskfuture3: (the crowd's first pages were still set in the tube terminal's bitmap face: on a flat panel they are in the panel's own) */ : ok ? `20px "${o.font}"` : '13px Menlo, monospace';
    pages.forEach((L, p) => { const x0 = (p % 4) * TW, y0 = Math.floor(p / 4) * TH; g.save(); g.beginPath(); g.rect(x0 + 2, y0, TW - 4, TH); g.clip();
      L.forEach((s, i) => g.fillText(s.slice(0, 80), x0 + 4, y0 + i * 16 + 13)); g.restore(); });
  }, { srgb: false });
  atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping;
  // --- key field picture for the low keyboard
  const layout = keyLayout(), KW = 1024, KH = Math.round(1024 * KEY_FIELD.rows / KEY_FIELD.wu);
  const keysTex = canvasTexture(KW, KH, (g) => {
    g.fillStyle = flat ? '#050506' : '#070807'; g.fillRect(0, 0, KW, KH); const u = KW / KEY_FIELD.wu, cl = new THREE.Color(flat ? 0x4a5058 : o.keyColor), cd = new THREE.Color(flat ? 0x15181c : o.modColor) /* v11 owner27 deskfuture */, css = (c, k) => `rgb(${Math.round(255 * Math.min(1, c.r * k) ** (1 / 2.2))},${Math.round(255 * Math.min(1, c.g * k) ** (1 / 2.2))},${Math.round(255 * Math.min(1, c.b * k) ** (1 / 2.2))})`;
    for (const k of layout) { const c = k.tone === 'm' ? cd : cl, x = (k.x - k.w / 2) * u, y = ((k.row === 0 ? 0 : k.row + 0.5) - (k.d - 1) / 2 - 0.0) * u, w = k.w * u, h = k.d * u;
      g.fillStyle = css(c, 0.42); g.fillRect(x + 2, y + 2, w - 4, h - 4);                                                           // skirt, then the dished top: lighter towards the back
      const gr = g.createLinearGradient(0, y + 4, 0, y + h - 9); gr.addColorStop(0, css(c, 1.08)); gr.addColorStop(0.55, css(c, 0.9)); gr.addColorStop(1, css(c, 1.0)); g.fillStyle = gr; g.fillRect(x + 8, y + 4, w - 16, h - 14);
      if (k.legend && k.w < 6) { g.fillStyle = k.tone === 'm' ? 'rgba(210,205,185,0.75)' : 'rgba(20,22,20,0.7)'; g.fillRect(x + 12, y + 9, Math.min(w - 26, typeof k.legend === 'string' && k.legend.length > 1 ? 20 : 7), 7); } }
  });
  // --- body: casing + bezel + base + keyboard, a few hundred triangles, vertex-coloured
  const parts = [], q = Math.PI / 2, colour = (g, hex, k = 1) => { const c = new THREE.Color(hex).multiplyScalar(k), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return g; };
  const strip = (g, keepUv = false) => { g.deleteAttribute('aWear'); g.deleteAttribute('aTop'); if (!keepUv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, -1, -1); } return g; };
  const head = new THREE.Matrix4().makeTranslation(0, 0.078, -0.02).multiply(new THREE.Matrix4().makeRotationX(-o.tilt * Math.PI / 180)).multiply(new THREE.Matrix4().makeTranslation(0, -0.078, 0.02));
  const f0 = inset(FRAME, 0.006, ZF), a0 = inset(APERTURE, 0, ZF);
  const cas = loft([inset(HB, 0.03, -0.19), inset(HB, 0.012, -0.19, { hard: true }), inset(HB, 0, ZB), { ...HA, z: ZA }, inset(FRAME, 0, ZA + 0.004), inset(FRAME, 0, ZF - 0.006), inset(FRAME, 0.002, ZF - 0.002), f0, a0], { nc: 4, nx: 1, ny: 1, capStart: true });
  // v11 owner27 deskfuture: (flat: the wing, the glass panel's body and the spine take the casing's place; a foot and a neck the tilt base's; a thin slab on a plinth the keyboard case's)
  const fcol = 0x2b2f35, plain = g => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, -1, -1); return g; };
  if (flat) {      // v11 owner27 deskfuture3: (the sheet, its stem, neck and foot: buildFlatHead's own numbers)
    parts.push(colour(strip(loft([inset(FLAT_GLASS, 0, 0.1712), inset(FLAT_GLASS, 0, 0.1776)], { nc: 2, nx: 1, ny: 1, capStart: true })), 0x030304).applyMatrix4(head));
    const sp = new THREE.BoxGeometry(0.022, 0.118, 0.007); sp.translate(0, 0.143, FLAT_STEM_Z); parts.push(colour(plain(sp), fcol).applyMatrix4(head));
    const nk = new THREE.BoxGeometry(0.024, 0.094, 0.009); nk.translate(0, 0.050, 0.166); parts.push(colour(plain(nk), fcol));
    const PLf = { hw: 0.080, hh: 0.068, rc: 0.012, cx: 0, cy: -(0.166 - 0.068 + 0.012) }; parts.push(colour(strip(loft([inset(PLf, 0, 0.0004), inset(PLf, 0, 0.0030), inset(PLf, 0.0006, 0.0036)], { nc: 2, nx: 1, ny: 1, capEnd: true, matrix: UPRIGHT })), fcol)); }
  else
  parts.push(colour(strip(cas), o.casingColor).applyMatrix4(head));
  const A = ringPoints(flat ? FLAT_GLASS : a0, 4, 1, 1), Lp = ringPoints(LIP, 4, 1, 1); A.forEach(p => { p.z = flat ? TUBE.z - 0.0002 : ZF; }); Lp.forEach(p => { p.z = flat ? TUBE.z - 0.0002 : tubeZ(p.x, p.y) + 0.0015; });      // v11 owner27 deskfuture: (flat: the black glass round the picture)
  const bezelGeo = strip(loft([{ pts: A, hard: true }, { pts: Lp }], { nc: 4, nx: 1, ny: 1 }));      // drawn with the screens (uv < 0 marks it), so both share one depth treatment
  const PL = { hw: 0.130, hh: 0.112, rc: 0.034, cx: 0, cy: 0.02 };
  if (!flat) /* v11 owner27 deskfuture */ parts.push(colour(strip(loft([inset(PL, 0, 0.001), inset(PL, 0, 0.017), inset(PL, 0.005, 0.022), { hw: 0.075, hh: 0.075, rc: 0.075, cx: 0, cy: 0.02, z: 0.03 }, { hw: 0.058, hh: 0.058, rc: 0.058, cx: 0, cy: 0.02, z: 0.06 }, { hw: 0.075, hh: 0.075, rc: 0.075, cx: 0, cy: 0.02, z: 0.09 }], { nc: 3, nx: 1, ny: 1, matrix: UPRIGHT })), o.casingColor));
  const fw = KEY_FIELD.wu * U1 / 2, fd = KEY_FIELD.rows * U1 / 2, KF = { hw: fw + 0.0205, hh: fd + 0.022, rc: 0.011, cx: 0, cy: 0 }, tan = Math.tan(7 * Math.PI / 180), hTop = y => 0.027 + tan * y, kb = new THREE.Matrix4().makeTranslation(...o.keyboardOffset);
  if (flat) { const KS = { hw: fw + 0.0065, hh: fd + 0.0065, rc: 0.005, cx: 0, cy: -0.0085 };      // v11 owner27 deskfuture:
    parts.push(colour(strip(loft([{ ...inset(KS, 0, 0), zf: (x, y) => hTop(y) - 0.0057 }, { ...inset(KS, 0, 0), zf: (x, y) => hTop(y) - 0.0007 }, { ...inset(KS, 0.0005, 0), zf: (x, y) => hTop(y) - 0.0002 }], { nc: 2, nx: 1, ny: 1, capStart: true, capEnd: true, matrix: UPRIGHT })), fcol).applyMatrix4(kb));
    parts.push(colour(strip(loft([inset(KS, 0.014, 0.0004), { ...inset(KS, 0.014, 0), zf: (x, y) => hTop(y) - 0.0055 }], { nc: 1, nx: 1, ny: 1, matrix: UPRIGHT })), 0x050506).applyMatrix4(kb)); }
  else
  parts.push(colour(strip(loft([inset(KF, 0, 0.001), { ...inset(KF, 0, 0), zf: (x, y) => hTop(y) - 0.003 }, { ...inset(KF, 0.003, 0), zf: (x, y) => hTop(y) }], { nc: 2, nx: 1, ny: 1, capEnd: true, matrix: UPRIGHT })), o.casingColor).applyMatrix4(kb));
  const kf = new THREE.PlaneGeometry(2 * fw, 2 * fd); kf.rotateX(-q); kf.applyMatrix4(new THREE.Matrix4().makeRotationX(7 * Math.PI / 180)); kf.translate(0, hTop(-0.0085) + 0.0046, 0.0085);
  kf.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); parts.push(kf.applyMatrix4(kb));
  const bodyGeo = mergeGeometries(parts.map(g => (g.index ? g.toNonIndexed() : g)));
  const inst = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); for (let i = 0; i < count; i++) inst.setXYZW(i, (i * 0.618034) % 1, 1, i % 8, ((i * 0.754877) % 1));
  bodyGeo.setAttribute('aInst', inst);
  const UB = { uGlowCol: { value: new THREE.Vector3(ph.mid[0], ph.mid[1] * 1.1 + 0.04, ph.mid[2] * 1.6 + 0.06) }, uGlow: { value: o.glow * o.brightness / 5.5 }, uTime: { value: 0 }, uKeys: { value: keysTex }, uScanK: scanK /* v11 owner27 deskfuture */ };
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58, vertexColors: true });
  bodyMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, UB);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + CROWD_VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\nvInst = aInst; vTubeUv = uv; vCP = position; vCN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + CROWD_BODY_FRAG_PARS).replace('#include <emissivemap_fragment>', CROWD_BODY_FRAG_MAIN); };
  bodyMat.customProgramCacheKey = () => 'crt-crowd-body';
  const body = new THREE.InstancedMesh(bodyGeo, bodyMat, count); body.castShadow = body.receiveShadow = true; body.frustumCulled = false;
  // --- screens
  const capGeo = tubeGeometry(TUBE.w, TUBE.h, flat ? 60 : TUBE.R /* v11 owner27 deskfuture */, 0.004, 8, 6); capGeo.applyMatrix4(new THREE.Matrix4().makeTranslation(0, TUBE.cy, TUBE.z));
  const scrGeo = mergeGeometries([capGeo.toNonIndexed(), bezelGeo.toNonIndexed()]); scrGeo.applyMatrix4(head); scrGeo.setAttribute('aInst', inst);
  const US = { uPages: { value: atlas }, uColDeep: { value: new THREE.Vector3(...ph.deep) }, uColMid: { value: new THREE.Vector3(...ph.mid) }, uColHot: { value: new THREE.Vector3(...ph.hot) }, uTime: { value: 0 }, uBright: { value: o.brightness },
    uScanK: scanK /* v11 owner27 deskfuture */, uRows: { value: rows }, uScan: { value: 320 }, uGrid: { value: new THREE.Vector2(4, 2) }, uRasterScale: { value: new THREE.Vector2(0.905, 0.885) } };
  const scrMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.03, 0.034, 0.03), roughness: 0.16, metalness: 0 });
  scrMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, US, { uFlatZ: { value: ZF + 0.004 } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + CROWD_VERT + FLAT_VERT_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\nvInst = aInst; vTubeUv = uv; vCP = position; vCN = normal;').replace('#include <project_vertex>', '#include <project_vertex>\n' + FLAT_VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + CROWD_SCREEN_FRAG_PARS + FLAT_FRAG_PARS).replace('#include <emissivemap_fragment>', CROWD_SCREEN_FRAG_MAIN).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + ALPHA_MASK + FLAT_FRAG_MAIN); };
  scrMat.customProgramCacheKey = () => 'crt-crowd-screen';
  const screens = new THREE.InstancedMesh(scrGeo, scrMat, count); screens.frustumCulled = false; screens.receiveShadow = true;
  group.add(body, screens); const meshes = [body, screens];
  // --- a pool of screen light on the desk in front of each unit (additive card; the desks themselves are not lit by hundreds of lights)
  let pools = null;
  if (o.pool) {
    const pg = new THREE.PlaneGeometry(0.76, 0.36); pg.rotateX(-q); pg.translate(0, o.poolHeight, 0.25); pg.setAttribute('aInst', inst);
    const pm = new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Vector3(...ph.mid) }, uGain: { value: o.glow * o.brightness / 5.5 * o.poolAlbedo }, uTime: UB.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute vec4 aInst; varying vec4 vInst; varying vec2 vP; void main() { vInst = aInst; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`uniform vec3 uCol; uniform float uGain, uTime; varying vec4 vInst; varying vec2 vP;
        void main() { vec3 L = vec3(0.0, 0.215, 0.185) - vec3(vP.x, 0.0, vP.y); float d2 = dot(L, L); float c = (L.y * inversesqrt(d2)) * smoothstep(0.12, 1.0, -L.z * inversesqrt(d2)) / (d2 + 0.006);
          float fade = (1.0 - smoothstep(0.20, 0.38, abs(vP.x))) * (1.0 - smoothstep(0.30, 0.43, vP.y)) * smoothstep(0.07, 0.13, vP.y);
          float fl = 1.0 + 0.04 * sin(314.159 * uTime + vInst.x * 40.0); gl_FragColor = vec4(uCol * (uGain * vInst.y * fl * c * fade * 0.3183), 0.0); }` });
    pools = new THREE.InstancedMesh(pg, pm, count); pools.frustumCulled = false; pools.renderOrder = 2; group.add(pools); meshes.push(pools);
  }
  const d = new THREE.Object3D();
  for (let i = 0; i < count; i++) { d.position.set(0, -1000, 0); d.updateMatrix(); for (const m of meshes) m.setMatrixAt(i, d.matrix); }
  return {
    group, meshes, mesh: body, screens, pools, count, uniforms: { body: UB, screen: US },
    ready: Promise.all([loadFonts(), loadFont(o.font), flat ? loadFine() : null /* v11 owner27 deskfuture3 */]).then(() => { atlas.userData.redraw(); }),
    /** position: [x, y, z] or Vector3 of the desk-top point under the monitor; rotationY radians; phase 0..1; brightness 0 (off) .. 1.5; page 0..7. */
    setInstance(i, { position, rotationY = 0, phase, brightness, page } = {}) {
      if (position) { if (position.isVector3) d.position.copy(position); else d.position.fromArray(position); d.rotation.set(0, rotationY, 0); d.updateMatrix(); for (const m of meshes) { m.setMatrixAt(i, d.matrix); m.instanceMatrix.needsUpdate = true; } }
      if (phase !== undefined) inst.setX(i, phase); if (brightness !== undefined) inst.setY(i, brightness); if (page !== undefined) inst.setZ(i, Math.floor(page) % 8); inst.needsUpdate = true;
    },
    update(t) { UB.uTime.value = t; US.uTime.value = t; },
    // v11 owner21 jawhall2: (the second picture: see CROWD_B_FRAG_MAIN. tiles: canvases, one a tile, white on black, pure red = the alarm colour; grid: tiles across and
    //  down; tile: canvas pixels of one. Returns { mesh, b1, b2, texture, uniforms, setTile(n, canvas) }; mesh.visible is the film's to set: off as made.)
    enableB({ tiles = [], grid = [4, 4], tile = [640, 480] } = {}) {
      const [gx, gy] = grid, [tw, th] = tile, cv = document.createElement('canvas'); cv.width = gx * tw; cv.height = gy * th; const g2 = cv.getContext('2d'); g2.fillStyle = '#000'; g2.fillRect(0, 0, cv.width, cv.height);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 4;
      const setTile = (n, c) => { if (!c) return; const x = (n % gx) * tw, y = Math.floor(n / gx) * th; g2.fillStyle = '#000'; g2.fillRect(x, y, tw, th); g2.drawImage(c, x, y, tw, th); tex.needsUpdate = true; };
      tiles.forEach((c, n) => setTile(n, c));
      // (the mean signal of a tile, 0..1: the film sets uPageB so that a living page throws what the old log pages threw: nothing dimmer than it was)
      const meanOf = (canvas, x, y, w, h, ch) => { try { const d = canvas.getContext('2d').getImageData(x, y, w, h).data; let s = 0; for (let i = ch; i < d.length; i += 4) s += d[i]; return s / (d.length / 4) / 255; } catch (e) { return 0; } };
      const lumaB = n => meanOf(cv, (n % gx) * tw, Math.floor(n / gx) * th, tw, th, 1), lumaA = () => { const a = atlas.image; return a && a.getContext ? meanOf(a, 0, 0, a.width, a.height, 0) : 0; };
      const geoB = scrGeo.clone(); geoB.setAttribute('aInst', inst);
      const b1 = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), b2 = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); for (let i = 0; i < count; i++) b2.setXYZW(i, 0, 1, 1, 0);
      geoB.setAttribute('aB1', b1); geoB.setAttribute('aB2', b2);
      const UBB = { uPagesB: { value: tex }, uGridB: { value: new THREE.Vector2(gx, gy) }, uRedB: { value: new THREE.Vector3(1.0, 0.10, 0.03) }, uPageB: { value: 1 }, uScanK: scanK /* v11 owner27 deskfuture */,
        uColDeep: US.uColDeep, uColMid: US.uColMid, uColHot: US.uColHot, uTime: US.uTime, uBright: US.uBright, uScan: US.uScan, uRasterScale: US.uRasterScale };
      const matB = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.03, 0.034, 0.03), roughness: 0.16, metalness: 0 });
      matB.onBeforeCompile = sh => { Object.assign(sh.uniforms, UBB, { uFlatZ: { value: ZF + 0.004 } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + CROWD_VERT + CROWD_B_VERT + FLAT_VERT_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\nvInst = aInst; vTubeUv = uv; vCP = position; vCN = normal; vB1 = aB1; vB2 = aB2;').replace('#include <project_vertex>', '#include <project_vertex>\n' + FLAT_VERT_MAIN);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + CROWD_B_FRAG_PARS + FLAT_FRAG_PARS).replace('#include <emissivemap_fragment>', CROWD_B_FRAG_MAIN).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + ALPHA_MASK + FLAT_FRAG_MAIN); };
      matB.customProgramCacheKey = () => 'crt-crowd-screen-b';
      const meshB = new THREE.InstancedMesh(geoB, matB, count); meshB.name = 'crt-crowd-screens-b'; meshB.frustumCulled = false; meshB.receiveShadow = true; meshB.instanceMatrix = screens.instanceMatrix; meshB.visible = false; group.add(meshB);
      return { mesh: meshB, b1, b2, texture: tex, uniforms: UBB, setTile, lumaA, lumaB };
    },
  };
}
