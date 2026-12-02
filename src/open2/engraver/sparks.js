// engraver/sparks.js (v11 r3 open2, system `engraver`). THE SPARKS AS LIGHT: everything of the engraver that is light in the air and not a surface. All of it is
// drawn in rig.late (src/open2/late.js: added to the picture after the haze, tested against the scene's depth), in PLATE COORDINATES.
//
//   * THE STREAKS. Every body of kin.js SPARKS is one instance; its path is computed in the vertex shader from the sub-frame's own instant. A sub-frame does not
//     draw a dot: it draws the stretch of the path the body covers in a WINDOW of the shutter round that instant, weighted by a tent, so that the sub-frames add up to
//     the exact streak with no beads in it. Why a window and not the dot: the engine clamps a sample at 96, and a body 0.2 mm across that crosses the frame in
//     1/48 s covers a pixel in one sub-frame of two hundred: as dots, a spark could not be brighter than a hundredth of white. The window is a third of the shutter:
//     a streak then carries 96 x 0.33 at its hottest, which is what a white-hot body does to a film. (DECISIONS.md, 1.)
//   * THEIR MIRROR IMAGES in the wet steel of the hero plate (the plane w = 0): the same instances drawn at -w, only where the scene's own surface IS that plane
//     (the fly, the head, a trench, a bead cut them), weighted by Fresnel and softened with their height over the steel.
//   * THE ARC: its column from the nozzle's mouth to the steel, and its glow.
//   * THE FLARE'S LIGHT ON THE STEEL, with THE FLY'S SHADOW in it (frames 14 to 20: the giant shadow; DECISIONS.md, 2).
import * as THREE from 'three';
import { LATE } from '../late.js';
import { SPARKS, G, HEAT_P } from './kin.js';

const NSEG = 8;      // stretches of a streak in one sub-frame (a path bends under gravity inside its window)
const COMMON = /* glsl */`
uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj; uniform vec4 uLateHaze;
float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
vec3 heatColor(float k) { float q = clamp(k, 0.0, 1.0), hot = clamp(k - 1.0, 0.0, 0.3) / 0.3;
  vec3 c = vec3(1.0, 0.50 + 0.24 * q * q, 0.15 + 0.31 * q * q * q); c = mix(c, vec3(1.0, 0.88, 0.72), hot * 0.6);      // white-orange (lights.js's arc) at its hottest, orange for most of its cooling (hue 25 to 30 degrees); its hue never goes under 22 degrees: it DIMS, it does not redden
  return c * min(k * sqrt(max(k, 0.0)), 1.3); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(fract(sin(i * 127.1) * 43758.5453), fract(sin((i + 1.0) * 127.1) * 43758.5453), f); }
`;
const STREAK_VERT = /* glsl */`
attribute vec3 iO, iV; attribute vec4 iT; attribute vec2 iH;
uniform float uTc, uWh, uGrav, uMinPx, uHeatP; uniform vec2 uLateRes;
varying float vC, vCap, vT, vHeat, vDim, vSeed; varying vec3 vView;
#ifdef MIRROR
varying vec3 vN, vP0, vSx, vSy; varying vec4 vProj;
#endif
void main() {
  float ta = max(uTc - uWh, iT.x), tb = min(uTc + uWh, iT.x + iT.y);
  #ifdef MIRROR
  if (iH.y > 5.5) tb = ta - 1.0;      // (the drill's sparks are three metres off, on another plate: they have no image in the hero plate)
  #endif
  if (tb <= ta) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float t = mix(ta, tb, position.x), a = t - iT.x;
  vec3 p = iO + iV * a; p.y -= 0.5 * uGrav * a * a; vec3 vel = iV; vel.y -= uGrav * a;
  float rad = iT.z, dimr = 1.0;
  #ifdef MIRROR
  float hgt = max(p.z, 0.0); p.z = -p.z; vel.z = -vel.z; rad += 0.085 * hgt; dimr = iT.z / rad;      // the image of a body is as far behind the steel as the body is before it; the wet steel is not a perfect mirror: the image softens with the height
  #endif
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vec3 tv = mat3(modelViewMatrix) * vel, ray = normalize(mv.xyz);
  vec3 tp = tv - ray * dot(tv, ray); float tl = length(tp); tp = tl > 1e-7 ? tp / tl : vec3(0.0, 1.0, 0.0);      // the way it moves across the picture
  vec3 side = normalize(cross(tp, ray));
  float depth = max(-mv.z, 1e-4), rpx = rad * projectionMatrix[1][1] * uLateRes.y * 0.5 / depth, k = max(1.0, uMinPx / max(rpx, 1e-6)); rad *= k;      // never narrower than uMinPx pixels: widened to that and dimmed by the same ratio
  mv.xyz += side * (position.y * rad) + tp * (position.z * rad);
  vC = position.y; vCap = position.z; vT = t; vDim = dimr / k; vSeed = fract(iT.x * 437.585 + iO.x * 913.7 + iV.y * 3.17); vView = mv.xyz;
  vHeat = iT.w * pow(max(1.0 - a / iH.x, 0.0), uHeatP);
  #ifdef MIRROR
  vN = mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0); vP0 = modelViewMatrix[3].xyz; vSx = mat3(modelViewMatrix) * vec3(1.0, 0.0, 0.0); vSy = mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0);
  vProj = vec4(projectionMatrix[0][0], projectionMatrix[1][1], projectionMatrix[2][0], projectionMatrix[2][1]);
  #endif
  gl_Position = projectionMatrix * mv;
}`;
const STREAK_FRAG = /* glsl */`
${COMMON}
uniform float uTc, uWh, uPeak, uGain; varying float vC, vCap, vT, vHeat, vDim, vSeed; varying vec3 vView;
#ifdef MIRROR
varying vec3 vN, vP0, vSx, vSy; varying vec4 vProj; uniform vec4 uPlate;
#endif
void main() {
  float d2 = vC * vC + vCap * vCap; if (d2 > 1.0) discard;
  float w = max(1.0 - abs(vT - uTc) / uWh, 0.0), prof = pow(1.0 - d2, 1.3);
  float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = -vView.z;
  #ifdef MIRROR
  // the scene's surface at this pixel must be the steel of the hero plate itself (the plane w = 0): find where the eye's ray meets that plane and compare
  vec2 ndc = gl_FragCoord.xy / uLateRes * 2.0 - 1.0; vec3 dir = vec3((ndc.x + vProj.z) / vProj.x, (ndc.y + vProj.w) / vProj.y, -1.0);
  float dn = dot(vN, dir); if (abs(dn) < 1e-5) discard; float tpl = dot(vN, vP0) / dn; if (tpl <= 0.0) discard;
  float nd = abs(zs - tpl) * abs(dn) / length(dir); if (nd > 0.00045) discard;      // (within 0.45 mm of the plane, measured square to it: a trench, a bead, a leg are not the mirror)
  vec3 hit = dir * tpl - vP0; float hs = dot(hit, vSx), hv = dot(hit, vSy); if (hs < uPlate.x || hs > uPlate.y || hv < uPlate.z || hv > uPlate.w) discard;
  float cosv = abs(dn) / length(dir), fres = 0.22 + 0.55 * pow(1.0 - cosv, 4.0);      // wet gunmetal with rain standing on it: a fifth at a square look, three quarters at a grazing one
  w *= fres;
  #else
  if (zf > zs + 0.00015 + 0.0015 * zf) discard;
  #endif
  float fl = 0.70 + 0.60 * n1(vT * 620.0 + vSeed * 97.0);      // it burns unevenly: a streak is beaded along its length (620 Hz)
  vec3 c = heatColor(vHeat * (0.60 + 0.40 * prof)) * (uPeak * uGain * w * prof * vDim * fl) * uLateHaze.w;      // (its edge is cooler than its heart)
  gl_FragColor = vec4(c, 0.0);
}`;
const lateBlend = { depthTest: false, depthWrite: false, transparent: true, fog: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

/** The streaks and their mirror images: { streaks, mirror, set(tc, wh) }. */
export function makeStreaks(plateExtent) {
  const nsec = NSEG + 3, pos = new Float32Array(nsec * 2 * 3), idx = [];
  for (let j = 0; j < nsec; j++) { const cap = j === 0 ? -1 : j === nsec - 1 ? 1 : 0, u = Math.min(1, Math.max(0, (j - 1) / NSEG)); for (let s = 0; s < 2; s++) { const i = (j * 2 + s) * 3; pos[i] = u; pos[i + 1] = s ? 1 : -1; pos[i + 2] = cap; } }
  for (let j = 0; j < nsec - 1; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const n = SPARKS.length, iO = new Float32Array(n * 3), iV = new Float32Array(n * 3), iT = new Float32Array(n * 4), iH = new Float32Array(n * 2);
  SPARKS.forEach((s, i) => { iO.set(s.o, i * 3); iV.set(s.v, i * 3); iT.set([s.t0, s.life, s.r, s.h0], i * 4); iH.set([s.hl, s.kind], i * 2); });
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  geo.setAttribute('iO', new THREE.InstancedBufferAttribute(iO, 3)); geo.setAttribute('iV', new THREE.InstancedBufferAttribute(iV, 3)); geo.setAttribute('iT', new THREE.InstancedBufferAttribute(iT, 4)); geo.setAttribute('iH', new THREE.InstancedBufferAttribute(iH, 2));
  geo.instanceCount = n; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const U = () => ({ ...LATE.uniforms, uTc: { value: 0 }, uWh: { value: 0.01 }, uGrav: { value: G }, uMinPx: { value: 0.65 }, uHeatP: { value: HEAT_P }, uPeak: { value: 96 }, uGain: { value: 1 },
    uPlate: { value: new THREE.Vector4(plateExtent.s[0], plateExtent.s[1], plateExtent.v[0], plateExtent.v[1]) } });
  const mat = new THREE.ShaderMaterial({ ...lateBlend, uniforms: U(), vertexShader: STREAK_VERT, fragmentShader: STREAK_FRAG });
  const matM = new THREE.ShaderMaterial({ ...lateBlend, uniforms: U(), vertexShader: STREAK_VERT, fragmentShader: STREAK_FRAG, defines: { MIRROR: 1 } });
  const streaks = new THREE.Mesh(geo, mat), mirror = new THREE.Mesh(geo, matM); streaks.frustumCulled = mirror.frustumCulled = false; streaks.name = 'open2-engraver-streaks'; mirror.name = 'open2-engraver-streaks-mirror'; mirror.renderOrder = -1;
  return { streaks, mirror, triangles: n * (nsec - 1) * 2,
    set(tc, wh, gain = 1) { for (const m of [mat, matM]) { m.uniforms.uTc.value = tc; m.uniforms.uWh.value = wh; m.uniforms.uGain.value = gain; } } };
}

// ---- a body of light between two points (the arc's column), and a glow round a point: camera-facing, in rig.late ------------------------------------------------------
const SEG_VERT = /* glsl */`
uniform vec3 uA, uB; uniform float uRad; varying vec2 vQ; varying float vLen; varying vec3 vView;
#ifdef MIRROR
varying vec3 vN, vP0; varying vec4 vProj;
#endif
void main() { vec3 a = (modelViewMatrix * vec4(uA, 1.0)).xyz, b = (modelViewMatrix * vec4(uB, 1.0)).xyz, m = mix(a, b, position.x * 0.5 + 0.5), ray = normalize(m);
  #ifdef MIRROR
  vN = mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0); vP0 = modelViewMatrix[3].xyz; vProj = vec4(projectionMatrix[0][0], projectionMatrix[1][1], projectionMatrix[2][0], projectionMatrix[2][1]);
  #endif
  vec3 ab = b - a; vec3 tp = ab - ray * dot(ab, ray); float tl = length(tp); tp = tl > 1e-7 ? tp / tl : vec3(0.0, 1.0, 0.0); vec3 side = normalize(cross(tp, ray));
  vec3 p = m + side * (position.y * uRad) + tp * (position.z * uRad); vQ = vec2(position.x, position.y); vLen = position.z; vView = p; gl_Position = projectionMatrix * vec4(p, 1.0); }`;
const SEG_FRAG = /* glsl */`
${COMMON}
uniform vec3 uColor; uniform float uSoft; uniform vec2 uAlong; varying vec2 vQ; varying float vLen; varying vec3 vView;
#ifdef MIRROR
varying vec3 vN, vP0; varying vec4 vProj;
#endif
void main() { float d2 = vQ.y * vQ.y + vLen * vLen; if (d2 > 1.0) discard; float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = -vView.z, k = 1.0;
  #ifdef MIRROR
  vec2 ndc = gl_FragCoord.xy / uLateRes * 2.0 - 1.0; vec3 dir = vec3((ndc.x + vProj.z) / vProj.x, (ndc.y + vProj.w) / vProj.y, -1.0); float dn = dot(vN, dir); if (abs(dn) < 1e-5) discard; float tpl = dot(vN, vP0) / dn; if (tpl <= 0.0) discard;
  if (abs(zs - tpl) * abs(dn) / length(dir) > 0.00045) discard; float cosv = abs(dn) / length(dir); k = 0.22 + 0.55 * pow(1.0 - cosv, 4.0);
  #else
  if (zf > zs + uSoft) discard;
  #endif
  float core = pow(1.0 - d2, 2.2), along = mix(uAlong.x, uAlong.y, vQ.x * 0.5 + 0.5); gl_FragColor = vec4(uColor * core * along * k * uLateHaze.w, 0.0); }`;
export function makeSegment(soft = 0.0006, mirror = false) { const pos = new Float32Array([-1, -1, -1, -1, 1, -1, -1, -1, 0, -1, 1, 0, 1, -1, 0, 1, 1, 0, 1, -1, 1, 1, 1, 1]), idx = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6];
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const mat = new THREE.ShaderMaterial({ ...lateBlend, uniforms: { ...LATE.uniforms, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uRad: { value: 0.001 }, uColor: { value: new THREE.Vector3() }, uSoft: { value: soft }, uAlong: { value: new THREE.Vector2(1, 1) } }, vertexShader: SEG_VERT, fragmentShader: SEG_FRAG, defines: mirror ? { MIRROR: 1 } : {} });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; return m; }

const GLOW_VERT = /* glsl */`
uniform vec3 uAt; uniform float uRad; varying vec2 vQ; varying vec3 vView;
void main() { vec3 c = (modelViewMatrix * vec4(uAt, 1.0)).xyz; vec3 p = c + vec3(position.xy * uRad, 0.0); vQ = position.xy; vView = p; gl_Position = projectionMatrix * vec4(p, 1.0); }`;
const GLOW_FRAG = /* glsl */`
${COMMON}
uniform vec3 uColor; uniform float uSoft, uCore, uHalo, uFall; varying vec2 vQ; varying vec3 vView;
void main() { float d = length(vQ); if (d > 1.0) discard; float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = -vView.z;
  float vis = clamp((zs - zf) / uSoft + 0.5, 0.0, 1.0); if (vis <= 0.0) discard;
  float e = 1.0 - smoothstep(0.7, 1.0, d), core = exp(-d * d / (uCore * uCore)), halo = uHalo / pow(1.0 + d * d / (uFall * uFall), 1.5);
  gl_FragColor = vec4(uColor * (core + halo) * e * vis * uLateHaze.w, 0.0); }`;
/** a glow round a point: `core` and `fall` as fractions of its radius; `halo` the halo's level against the core's */
export function makeGlow({ core = 0.08, halo = 0.05, fall = 0.18, soft = 0.004 } = {}) { const geo = new THREE.PlaneGeometry(2, 2); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const mat = new THREE.ShaderMaterial({ ...lateBlend, uniforms: { ...LATE.uniforms, uAt: { value: new THREE.Vector3() }, uRad: { value: 0.02 }, uColor: { value: new THREE.Vector3() }, uSoft: { value: soft }, uCore: { value: core }, uHalo: { value: halo }, uFall: { value: fall } }, vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; return m; }

// ---- THE FLARE'S LIGHT ON THE STEEL, AND THE FLY'S SHADOW IN IT -----------------------------------------------------------------------------------------------------------
// A sheet on the hero plate's own plane. Each of its pixels that IS the steel (the scene's depth says so: the fly, the head, a bead are not lit by it) takes the
// flare's light as a point light would give it, less the shadow of THE FLY: a body of three ellipsoids, six legs and two wings that beat at 190 Hz (posed from the
// sub-frame's instant, so the sub-frames make the wings' shadow the fan it is), where the `fly` system says the fly is (rig.fly.seenAt). The shadow is analytic
// (the nearest the ray from the steel to the light comes to each part): no map, no texel: a leg 0.2 mm thick holds.
const POOL_VERT = /* glsl */`varying vec3 vP; varying vec3 vView; void main() { vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vView = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const POOL_FRAG = /* glsl */`
${COMMON}
uniform vec3 uL, uColor, uFlyP, uFx, uFy, uFz, uAim; uniform float uCd, uAlbedo, uLen, uWing, uFlight, uShadow, uR0, uMinD2; varying vec3 vP; varying vec3 vView;
float ell(vec3 o, vec3 d, vec3 c, vec3 r, float soft) { vec3 oo = (o - c) / r, dd = d / r; float t = clamp(-dot(oo, dd) / dot(dd, dd), 0.0, 1.0); return 1.0 - smoothstep(1.0 - soft, 1.0 + soft, length(oo + dd * t)); }
float seg(vec3 o, vec3 d, vec3 a, vec3 b, float r) {      // how near the ray o + d t (t in 0..1) comes to the stick a..b
  vec3 u = d, v = b - a, w = o - a; float A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), den = A * C - B * B;
  float s = den > 1e-12 ? clamp((B * E - C * D) / den, 0.0, 1.0) : 0.0, t = clamp((B * s + E) / C, 0.0, 1.0); s = clamp((B * t - D) / A, 0.0, 1.0);
  return 1.0 - smoothstep(r * 0.55, r * 1.7, length(w + u * s - v * t)); }
float wing(vec3 o, vec3 d, vec3 root, vec3 ax, vec3 nor, float len, float wid) {      // a flat oval from its root along ax
  float dn = dot(d, nor); if (abs(dn) < 1e-6) return 0.0; float t = dot(root - o, nor) / dn; if (t <= 0.0 || t >= 1.0) return 0.0;
  vec3 q = o + d * t - root; float x = dot(q, ax) / len - 0.5, y = dot(q, cross(nor, ax)) / wid; return 1.0 - smoothstep(0.85, 1.0, sqrt(x * x * 4.0 + y * y)); }
void main() {
  float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = -vView.z; float cosv = abs(normalize(vView).z);
  if (abs(zs - zf) * max(cosv, 0.05) > 0.0032) discard;      // the steel and the floor of a trench, nothing else
  vec3 toL = uL - vP; float d = length(toL), E = uMinD2 > 0.0 ? uCd * max(toL.z, 0.0) / (d * max(d * d, uMinD2)) : uCd * max(toL.z, 0.0) / pow(d * d + uR0 * uR0, 1.5);      // (uMinD2: the rule three.js has for a lamp, max(d * d, 0.01): the sheet of the flare then has the level a lamp of the air system would have)      // lux: a point of uCd candela (a body of light uR0 across: a point light a millimetre off the steel would burn a hole in the frame)
  if (dot(uAim, uAim) > 0.5) E *= sqrt(max(dot(-toL / d, uAim), 0.0));      // (a light that shines one way: the nozzle's mouth)
  float sh = 1.0;
  if (uShadow > 0.001) {
    // the ray in the fly's own frame (x its side, y its back, z its head), in units of its length
    vec3 o = vP - uFlyP, o2 = vec3(dot(o, uFx), dot(o, uFy), dot(o, uFz)) / uLen, d2 = vec3(dot(toL, uFx), dot(toL, uFy), dot(toL, uFz)) / uLen;
    float occ = 0.0;
    occ = max(occ, ell(o2, d2, vec3(0.0, 0.0, -0.13), vec3(0.20, 0.18, 0.35), 0.10));      // abdomen
    occ = max(occ, ell(o2, d2, vec3(0.0, 0.02, 0.21), vec3(0.185, 0.18, 0.20), 0.10));     // thorax
    occ = max(occ, ell(o2, d2, vec3(0.0, 0.0, 0.42), vec3(0.15, 0.125, 0.11), 0.12));      // head
    // legs: standing (three a side, their feet on the steel either side of the trench) or drawn up and trailing in flight
    for (int i = 0; i < 6; i++) { float sx = i < 3 ? -1.0 : 1.0; int k = i < 3 ? i : i - 3; float fz = k == 0 ? 0.34 : k == 1 ? 0.18 : 0.02;
      vec3 hip = vec3(sx * 0.12, -0.10, fz);
      vec3 kneeS = vec3(sx * (0.34 + 0.04 * float(k)), 0.02, fz + (k == 0 ? 0.20 : k == 1 ? 0.02 : -0.22)), footS = vec3(sx * (0.50 + 0.05 * float(k)), -0.285, fz + (k == 0 ? 0.36 : k == 1 ? 0.0 : -0.50));
      vec3 kneeF = vec3(sx * 0.24, -0.16, fz + (k == 0 ? 0.16 : -0.10 - 0.08 * float(k))), footF = vec3(sx * 0.20, -0.36, fz + (k == 0 ? 0.20 : -0.30 - 0.14 * float(k)));
      vec3 knee = mix(kneeS, kneeF, uFlight), foot = mix(footS, footF, uFlight);
      occ = max(occ, seg(o2, d2, hip, knee, 0.022)); occ = max(occ, seg(o2, d2, knee, foot, 0.016)); }
    sh *= 1.0 - occ;
    // wings: folded back over the abdomen at rest; in flight they beat (a stroke of 130 degrees): each a veined film that takes four tenths of the light
    for (int i = 0; i < 2; i++) { float sx = i == 0 ? -1.0 : 1.0; vec3 root = vec3(sx * 0.12, 0.16, 0.20);
      float sw = mix(0.30, 1.35 + 1.13 * uWing, uFlight);      // the angle of the wing's long axis from the body's axis, backwards
      vec3 ax = normalize(vec3(sx * sin(sw), 0.18 * uFlight * uWing, -cos(sw))), nor = normalize(vec3(-sx * 0.25 * uFlight, 1.0, 0.25 * uFlight * uWing));
      nor = normalize(nor - ax * dot(nor, ax)); sh *= 1.0 - 0.42 * wing(o2, d2, root, ax, nor, 0.80, 0.17); }
  }
  sh = mix(1.0, sh, uShadow);
  gl_FragColor = vec4(uColor * (uAlbedo / 3.14159 * E * sh) * uLateHaze.w, 0.0);
}`;
export function makePool(extent, flyLen) { const g = new THREE.PlaneGeometry(extent.s[1] - extent.s[0], extent.v[1] - extent.v[0]); g.translate((extent.s[0] + extent.s[1]) / 2, (extent.v[0] + extent.v[1]) / 2, 0.00002); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const V = () => ({ value: new THREE.Vector3() });
  const mat = new THREE.ShaderMaterial({ ...lateBlend, uniforms: { ...LATE.uniforms, uL: V(), uColor: V(), uFlyP: V(), uFx: V(), uFy: V(), uFz: V(), uAim: V(), uCd: { value: 0 }, uAlbedo: { value: 0.22 }, uMinD2: { value: 0 }, uLen: { value: flyLen }, uWing: { value: 0 }, uFlight: { value: 0 }, uShadow: { value: 1 }, uR0: { value: 0.02 } }, vertexShader: POOL_VERT, fragmentShader: POOL_FRAG });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = 'open2-engraver-flare-pool'; m.renderOrder = -2; return m; }
