// light.js (v11 holo; THE LIGHT BUILDER'S FILE, ROUND 2: the director's 03:50 method and the critics' findings). WHAT MAKES THE COLOSSUS A THING OF LIGHT.
// Contract: lab/v11/holo/ARCH.md; what was built, measured and left: lab/v11/holo/light/README.md. createLight(P) -> { group, late, update(S), frame(S), stats }.
//
// FOUR THINGS (each can be left out: `holo.lightNo=air,rain,beams,fan`; levels holo.air holo.aura holo.skin holo.coreT holo.pool holo.mul holo.wet holo.rain holo.beams holo.fan):
//   air    (late)   ONE pass over the frame. Its rgb is added after the haze; its ALPHA MULTIPLIES THE HAZE'S TRANSMITTANCE (the scene under it):
//                   AIRLIGHT (the body's light scattered in the canyon's air: closed form, cut at the scene's depth, so whatever stands in front is a silhouette
//                   against lit air), THE AURA (the silhouette's soft falloff into the air), THE BODY (a darker core, a rim that falls off and is never a line; in gold
//                   slow caustics, a hot rim, the front of heat), THE WASH on towers / street / train (it multiplies the surface as well as adding) and the mirror.
//   rain   (late)   90,000 fine streaks lit only inside the glow, in the body's hue.
//   beams  (late)   the emitter's raster under the chin;   fan (late)   the wedge of lit haze from the emitter to the bust's foot.
// THE HUES (LIGHT_HUES below; `figure` may import them and LIGHT_BODY_GLSL so the surface and the air are one light): Halden's cold blue, violet in the low values,
//   a cold white only in the rim; gold = emitted, molten: deep amber -> gold -> pale gold, never a specular.
// THE GAIN CURVE is this file's (U.uHoloGain). READS FROM `act` (all optional): S.act.{beat, morph, rel, board, gild, charge, energy, burst, lightK}.
// NOTHING HERE IS A DISC OR A LAMP OVER OR BEHIND THE HEAD: the airlight's sources are the chest and the bust's foot (17 m and 26 m soft); the aura hugs the
//   silhouette and is 78 % weaker above the chin; beams and fan end under the chin.
// Cost: update() sets uniforms only. One full-frame pass per sub-frame (1 depth tap; 13 taps of the matte where the pyramid is in view; 4 mirror taps on flat wet faces).
import * as THREE from 'three';
import { LATE } from '../late.js';
import * as BOARDS_HS from './mast/boards.js';      // v11 owner10 holosky: (PULSE, holocity2's shared clock of the front; a stand-in if it is not exported yet)
const PULSE_HS = () => BOARDS_HS.PULSE || { h0: 112, speed: 38, width: 55, climb: 0.5 };

const ADD = { transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const LATE_GLSL = /* glsl */`uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj; uniform vec4 uLateHaze;
float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }`;
/* what every shader of this file shares: the levels, the clip's clock, the write-on of the ignition, gold, the knee that keeps a highlight from blowing */
const MINE = /* glsl */`uniform float uLt, uMorph, uGold, uLvl, uKnee, uBoard, uFree, uSculpt, uSeed; uniform vec2 uEn; uniform vec3 uHead;
float lWrite(float v) { return smoothstep(0.0, 0.06, uHoloIgn * 1.06 - v) * (1.0 - uHoloOut); }
float lIn(vec2 uv) { vec2 a = step(vec2(0.0), uv) * step(uv, vec2(1.0)); return a.x * a.y; }
/* v11 holo integ: (THE FIGURE IS A SCULPT OF LIGHT NOW, not the clip: whatever light it throws, writes or hangs in the rain has ITS hues, ice with violet in the
   low values, by the clip's own luminance so that it still breathes with the speech; uSculpt = how far the picture has become the figure. It was the photograph's colours.) */
const vec3 L_ICE = vec3(0.30, 0.58, 1.00), L_VIO = vec3(0.36, 0.15, 0.95), L_HOT = vec3(0.74, 0.88, 1.00), L_AU = vec3(1.00, 0.60, 0.16), L_AUH = vec3(1.00, 0.86, 0.52), L_AUD = vec3(0.55, 0.17, 0.02);
/* the body's light at a brightness l (0 .. 1): violet in the low values, the cold blue, a cold white only at the top; in gold: deep amber, gold, pale gold */
vec3 lHue(float l) { vec3 b = mix(L_VIO * 0.55, L_ICE, smoothstep(0.02, 0.50, l)); b = mix(b, L_HOT, smoothstep(0.75, 1.0, l) * 0.6) * (0.10 + 1.15 * l);
  vec3 g = mix(L_AUD, L_AU, smoothstep(0.02, 0.45, l)); g = mix(g, L_AUH, smoothstep(0.6, 1.0, l)) * (0.06 + 1.5 * l); return mix(b, g, uGold); }
vec3 lGold(vec3 c) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return mix(c, lHue(l), max(uSculpt, uGold)); }
vec3 lKnee(vec3 c) { float l = max(c.r, max(c.g, c.b)); return c / (1.0 + 0.7 * max(l - uKnee, 0.0) / uKnee); }
float lHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float lHash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float lNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lHash2(i), lHash2(i + vec2(1.0, 0.0)), f.x), mix(lHash2(i + vec2(0.0, 1.0)), lHash2(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 lN() { return cross(uHoloR, vec3(0.0, 1.0, 0.0)); }
/* a place in O2 metres -> (u, v, metres before the picture's plane): the inverse of holoPoint */
vec3 lUvd(vec3 p) { float n = dot(p - uHoloC, lN()), s = uHoloDist / max(uHoloDist - n, 1.0); vec3 q = uHoloE + (p - uHoloE) * s - uHoloC; return vec3(dot(q, uHoloR) / uHoloSize.x + 0.5, q.y / uHoloSize.y + 0.5, n); }`;

/** FOR `figure` (optional): the hues and the body's law, so that the surface and the air are one light. lightBody(lum, ndv, gild, q, t): lum = the clip's graded luminance
 *  0 .. 1 (or the hull's own shading where the projection has faded), ndv = N.V, q = a point of the form in its own space (for the caustics), t seconds. Radiance before uHoloGain. */
export const LIGHT_HUES = { ice: [0.30, 0.58, 1.00], violet: [0.36, 0.15, 0.95], hot: [0.74, 0.88, 1.00], gold: [1.00, 0.60, 0.16], goldHot: [1.00, 0.86, 0.52], goldDeep: [0.55, 0.17, 0.02] };
export const LIGHT_BODY_GLSL = /* glsl */`
vec3 lightBody(float lum, float ndv, float gild, vec3 q, float t) { float core = mix(1.0, 0.55, pow(clamp(ndv, 0.0, 1.0), 1.4)), rim = 0.55 * pow(1.0 - ndv, 2.0) + 0.45 * pow(1.0 - ndv, 4.5);
  vec3 b = mix(vec3(0.36, 0.15, 0.95) * 0.55, vec3(0.30, 0.58, 1.00), smoothstep(0.02, 0.50, lum)) * (0.06 + 1.10 * lum) * core + vec3(0.74, 0.88, 1.00) * rim * 0.55;
  if (gild <= 0.0) return b;
  vec3 s = sin(q.yzx * 5.0 + t * vec3(0.23, 0.31, 0.17)) * sin(q.zxy * 3.1 - t * 0.19); float caus = pow(clamp(1.0 - abs(s.x + s.y - s.z) * 1.6, 0.0, 1.0), 5.0);
  vec3 g = mix(vec3(0.55, 0.17, 0.02), vec3(1.00, 0.60, 0.16), smoothstep(0.02, 0.45, lum)) * (0.10 + 1.35 * lum) * mix(1.0, 0.75, pow(ndv, 1.4)) + vec3(1.00, 0.86, 0.52) * (caus * 0.35 + rim * 0.8);
  return mix(b, g, gild); }`;
export async function createLight(P) {
  const { HOLO, plan, U, GLSL, K } = P, group = new THREE.Group(), late = new THREE.Group(); group.name = 'holo-light-core'; late.name = 'holo-light';
  const no = String(K.lightNo || '').split(','), lv = (n, d) => (typeof K[n] === 'number' ? K[n] : d), GAIN0 = lv('gain', 5.3);
  const M = { uLt: { value: 0 }, uMorph: { value: 1 }, uGold: { value: 0 }, uLvl: { value: 1 }, uKnee: { value: GAIN0 * 0.85 }, uHead: { value: new THREE.Vector3(...HOLO.MAST.head) }, uBoard: { value: 0 }, uFree: { value: 1 }, uSculpt: { value: 0 }, uSeed: { value: 0 }, uEn: { value: new THREE.Vector2() } };
  const mat = (o, add = true) => new THREE.ShaderMaterial({ ...(add ? ADD : { transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }), uniforms: { ...U, ...LATE.uniforms, ...M, ...(o.uniforms || {}) },
    vertexShader: `${GLSL}\n${LATE_GLSL}\n${MINE}\n${o.vert}`, fragmentShader: `#define HOLO_FRAGMENT\n${GLSL}\n${LATE_GLSL}\n${MINE}\n${o.frag}` });
  const add = (to, n, mesh, order) => { mesh.name = 'holo-light-' + n; mesh.frustumCulled = false; mesh.renderOrder = order; to.add(mesh); return mesh; }, parts = {};
  /* the haze between the lens and a late thing (late.js's own formula), on world positions */
  const HAZE = /* glsl */`float lAir(vec3 w) { vec3 rv = w - cameraPosition; float dist = length(rv), dy = rv.y, a = abs(uLateHaze.y * dy) < 1e-4 ? 1.0 : (1.0 - exp(-uLateHaze.y * dy)) / (uLateHaze.y * dy);
    return exp(-max(uLateHaze.x * exp(-uLateHaze.y * (cameraPosition.y - uLateHaze.z)) * a * dist, 0.0)) * uLateHaze.w; }`;
  const SHEET = /* glsl */`varying vec2 vUv; varying vec3 vW; varying float vZ; uniform float uProud;
    void main() { vUv = uv; vec2 md = holoMD(uv); float d = md.y * smoothstep(0.02, 0.5, md.x) * uMorph + uProud; vec4 w = modelMatrix * vec4(holoPoint(uv, d), 1.0); vW = w.xyz; vec4 c = projectionMatrix * viewMatrix * w; vZ = c.w; gl_Position = c; }`;

  // ---- beams: the emitter's raster ------------------------------------------------------------------------------------------------------------------------------
  const inst = (n, order, o) => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.getAttribute('position')); const a = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) { let h = Math.imul((i + 1) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; a[i] = (h >>> 0) / 4294967296; }
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return add(late, o.name, new THREE.Mesh(g, mat(o)), order); };
  const NB = Math.round(lv('beamN', 420)), CHIN = HOLO.FACE[1] - HOLO.HEAD[1] * 1.45;
  if (!no.includes('beams')) parts.beams = inst(NB, 1, { name: 'beams', uniforms: { uBeams: { value: lv('beams', 1) }, uChin: { value: CHIN } },
    vert: /* glsl */`attribute vec4 aSeed; varying vec3 vCol; varying vec2 vQ; varying float vZ; varying vec3 vW; uniform float uBeams, uChin;
    void main() { vec2 uvT = vec2(mix(0.20, 0.90, aSeed.x), fract(aSeed.y + uLt * (0.04 + 0.10 * aSeed.z)) * uChin); vec2 md = holoMD(uvT);
      vec3 A = uHead + uHoloR * ((aSeed.x - 0.5) * 13.0 + (aSeed.w - 0.5) * 2.0) + vec3(0.0, 0.4, 0.0), B = holoPoint(uvT, md.y * uMorph);
      float t = position.y * 0.5 + 0.5; vec4 a = modelViewMatrix * vec4(A, 1.0), b = modelViewMatrix * vec4(B, 1.0), pv = mix(a, b, t);
      float fpx = projectionMatrix[1][1] * uLateRes.y * 0.5, w = mix(0.16, 0.95, t), wd = max(w, 0.9 * max(-pv.z, 0.1) / fpx);
      pv.xyz += normalize(cross(b.xyz - a.xyz, pv.xyz)) * position.x * wd; vQ = vec2(position.x, t); vZ = -pv.z; vW = (inverse(viewMatrix) * pv).xyz;
      float lit = md.x * lWrite(uvT.y) * (0.55 + 0.45 * sin(uLt * (9.0 + 8.0 * aSeed.w) + aSeed.z * 40.0));
      vCol = lGold(textureLod(tHoloC, uvT, 3.0).rgb + vec3(0.02, 0.03, 0.05)) * uHoloGain * lit * (w / wd) * uBeams * uLvl * uFree * (1.0 - uHoloLock) * 0.085;
      gl_Position = lit < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * pv; }`,
    frag: /* glsl */`varying vec3 vCol; varying vec2 vQ; varying float vZ; varying vec3 vW; ${HAZE}
    void main() { float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x); if (vZ > zs + 0.02) discard;
      float k = exp(-3.2 * vQ.x * vQ.x) * pow(vQ.y, 0.9) * (1.0 - smoothstep(0.93, 1.0, vQ.y) * 0.6) * clamp((zs - vZ) / 1.0 + 0.15, 0.0, 1.0); gl_FragColor = vec4(vCol * k * lAir(vW), 0.0); }` });

  // ---- fan: the wedge of lit haze from the emitter to the picture's foot ----------------------------------------------------------------------------------------
  if (!no.includes('fan')) { const head = HOLO.MAST.head, pos = [], uv = [], sh = [], DS = [-4, 0, 4, 8];
    DS.forEach((d, i) => { pos.push(...head, ...plan.holoPoint(0.16, 0.10, d), ...plan.holoPoint(0.94, 0.10, d)); uv.push(0.5, 0, 0, 1, 1, 1); sh.push(i, i, i); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSheet', new THREE.Float32BufferAttribute(sh, 1));
    parts.fan = add(late, 'fan', new THREE.Mesh(g, mat({ uniforms: { uFan: { value: lv('fan', 1) } },
      vert: /* glsl */`attribute float aSheet; varying vec2 vUv; varying float vS, vZ; varying vec3 vW; void main() { vUv = uv; vS = aSheet; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 c = projectionMatrix * viewMatrix * w; vZ = c.w; gl_Position = c; }`,
      frag: /* glsl */`varying vec2 vUv; varying float vS, vZ; varying vec3 vW; uniform float uFan; ${HAZE}
      void main() { float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x); if (vZ > zs + 0.02) discard;
        float y = vUv.y, x = clamp((vUv.x - 0.5) / max(y, 1e-3) + 0.5, 0.0, 1.0), u = mix(0.16, 0.94, x);
        float str = 0.35 + 0.65 * lNoise(vec2(x * 46.0 + vS * 9.1, uLt * 0.7 + vS)) * (0.6 + 0.4 * lNoise(vec2(x * 170.0 - vS * 3.0, uLt * 1.9)));
        float foot = holoMD(vec2(u, 0.10)).x;
        float k = y * smoothstep(0.0, 0.25, y) * (1.0 - 0.45 * smoothstep(0.8, 1.0, y)) * str * (0.25 + 0.75 * foot) * smoothstep(0.0, 0.08, x) * smoothstep(1.0, 0.92, x);
        vec3 c = lGold(texture2D(tHoloC, vec2(u, 0.10), 5.0).rgb * 0.7 + uHoloMean * 0.3 + vec3(0.01, 0.02, 0.04));
        gl_FragColor = vec4(c * uHoloGain * k * 0.14 * uFan * uLvl * uFree * smoothstep(0.0, 0.25, uHoloIgn) * (1.0 - uHoloOut) * (1.0 - uHoloLock) * clamp((zs - vZ) / 3.0 + 0.15, 0.0, 1.0) * lAir(vW), 0.0); }` })), 0); }

  // ---- rain: FINE STREAKS LIT INSIDE THE GLOW (round 2: they were specks on the chest) -----------------------------------------------------------------------------
  // 90,000 drops in the pyramid. A drop is a streak (its fall over a film shutter, never under `rainLen` metres: on the bench the world stands in slow motion and a true
  // streak would be a dot), under a pixel wide, lit by THE GLOW: the body's matte where the drop hangs (and a little round it), within metres of the skin; in the body's hue.
  const NR = Math.round(lv('rainN', 150000));      /* v11 holo light r3: (THE RAIN FALLS THROUGH THE WHOLE AIR, before, inside and behind the figure, over 150 x 90 x 105 m (it was a slab 29 m deep lit only inside the outline: hard white scratches on the chest, the craft critic); it is lit by the BODY'S LIGHT IN THREE DIMENSIONS (a soft falloff with the distance from the chest and the head) and only a little by the outline; before the face it is all but out, before the body a third) */
  if (!no.includes('rain')) parts.rain = inst(NR, 4, { name: 'rain', uniforms: { uRain: { value: lv('rain', 1) }, uShut: { value: 0 }, uLen: { value: lv('rainLen', 1.5) }, uFar: { value: lv('rainFar', 1) }, uBox: { value: new THREE.Vector4(150, 90, -45, 60) }, uAx: { value: (HOLO.FACE[0] - 0.5) * HOLO.W }, uChinR: { value: CHIN } },
    vert: /* glsl */`attribute vec4 aSeed; varying vec3 vCol; varying vec2 vQ; varying float vZ; uniform float uRain, uShut, uAx, uChinR, uLen, uFar; uniform vec4 uBox; ${HAZE}
    void main() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); vQ = vec2(0.0); vZ = 0.0;
      float fall = 6.0 + 4.0 * aSeed.w;
      vec3 q = vec3((aSeed.x - 0.5) * uBox.x + uAx, (fract(aSeed.y - uHoloTime * fall / uBox.y) - 0.5) * uBox.y, mix(uBox.z, uBox.w, aSeed.z));
      vec3 p = uHoloC + uHoloR * q.x + vec3(0.0, q.y, 0.0) + lN() * q.z, uvd = lUvd(p); vec2 uv = uvd.xy; float inP = lIn(uv);
      vec2 md = inP > 0.5 ? holoMD(uv) : vec2(0.0), e = vec2(0.022 * uHoloSize.y / uHoloSize.x, 0.022);
      float halo = inP > 0.5 ? 0.5 * (holoMD(uv + e * vec2(0.7, 0.7)).x + holoMD(uv - e * vec2(0.7, -0.7)).x) : 0.0, dd = q.z - md.y * uMorph;
      vec3 pc = holoPoint(vec2(uHoloFace.x, uHoloFace.y - 0.30), 0.0), ph = holoPoint(uHoloFace.xy, 2.0); float r1 = dot(p - pc, p - pc), r2 = dot(p - ph, p - ph);
      float far = (0.34 / (1.0 + r1 * r1 / 90000.0) + 0.12 / (1.0 + r2 * r2 / 12000.0)) * uFar, near = md.x * (exp(-abs(dd - 1.5) / 3.0) + 0.25 * step(dd, 0.0) * exp(dd / 4.0)) + 0.30 * halo * exp(-abs(dd - 3.0) / 6.0);
      vec2 fh = (uv - uHoloFace.xy) / (uHoloFace.zw * vec2(2.1, 1.7)); float faceK = (1.0 - smoothstep(0.55, 1.0, dot(fh, fh))) * smoothstep(-2.0, 0.5, q.z) * (1.0 - smoothstep(22.0, 34.0, q.z)), before = md.x * step(0.0, dd);
      float glow = (far + near * 0.40) * (1.0 - 0.94 * faceK) * (1.0 - 0.62 * before) * lWrite(clamp(uv.y, 0.0, 1.0)); if (glow < 0.012) return;
      float tw = 0.75 + 0.5 * sin(uLt * (2.0 + 4.0 * aSeed.w) + aSeed.x * 60.0);
      vec4 w = modelMatrix * vec4(p, 1.0), pv = viewMatrix * w; float z = -pv.z; if (z < 1.5) return;
      float len = max(fall * uShut, uLen * (0.55 + 0.9 * aSeed.w));
      vec4 ca = projectionMatrix * pv, cb = projectionMatrix * viewMatrix * (w - vec4(0.0, len, 0.0, 0.0)); if (cb.w < 0.5) return;
      vec2 hr = uLateRes * 0.5, a = ca.xy / ca.w * hr, b = cb.xy / cb.w * hr, dv = b - a; float L = length(dv); vec2 dir = L > 1e-3 ? dv / L : vec2(0.0, -1.0), nr = vec2(-dir.y, dir.x);
      float fpx = projectionMatrix[1][1] * hr.y, rt = (0.012 + 0.022 * aSeed.w * aSeed.w) * fpx / z, rd = max(rt, 0.55), t = position.y * 0.5 + 0.5;
      vec2 px = mix(a, b, t) + nr * position.x * rd * 2.0 + dir * position.y * rd * 2.0;
      vQ = position.xy; vZ = mix(ca.w, cb.w, t);
      vCol = lHue(0.55 + 0.45 * aSeed.z) * uHoloGain * glow * tw * (rt / rd) * min(1.0, 3.0 * rt / rd + 0.35) * uRain * uLvl * uFree * (1.0 - uHoloLock) * 0.40 * lAir(w.xyz);
      gl_Position = vec4(px / hr * ca.w, mix(ca.z / ca.w, cb.z / cb.w, t) * ca.w, ca.w); }`,
    frag: /* glsl */`varying vec3 vCol; varying vec2 vQ; varying float vZ;
    void main() { float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x); if (vZ > zs + 0.02) discard; float e = 1.0 - vQ.y * vQ.y; gl_FragColor = vec4(vCol * exp(-4.2 * vQ.x * vQ.x) * e * (0.35 + 0.65 * (0.5 - 0.5 * vQ.y)), 1.0); }` });

  // ---- dusk (v11 holo light r3): THE NIGHT GOES DARK AGAIN, AND HE IS DENSE (the director's contrast law; both critics: "one flat blue fog", "the skyline reads through his face") ----
  //   ONE pass that MULTIPLIES what is under it (the haze's in-scatter AND its transmittance: rgb = dst x src, alpha = dst x src alpha), drawn after the place's own late things
  //   (order 0.5: its lamps' cones and glow cards go down with the night) and before everything of light here. Three things in it:
  //   (1) THE WORLD'S LEVEL (uDusk.x: 1 = untouched; `holo.dusk`, 0.40 while the figure stands, 0.76 while it is a flat board, 1 in the burst and back to 1 over the bank):
  //       everything that is not the figure's own surface (and not the flat board) is taken down, so the figure is the brightest thing by a wide margin and the wash (which
  //       multiplies surfaces up again, by up to 3.4) is what shows the towers, the boom and the street: they are seen where HIS light falls.
  //   (2) THE BODY'S DENSITY: the figure is drawn as a dither (some sub-frames show what is behind it). Where the lens's ray passes through the body (its chord, from six jittered
  //       taps of the matte and relief through the slab), what is behind is dimmed by exp(-chord x `holo.dens`): thick at the head and chest (8 m: a seventh is left), clear only
  //       at thin edges. The skyline and the stars no longer read through the face.
  //   (3) THE SHADE ROUND THE BODY (`holo.shade`): a wide soft falloff of the matte (to 20 m): the air right round him is darker than the open sky, never brighter: the four-point
  //       stars a head's width over the head go out, and nothing bright stands over or behind the head. It is the silhouette blurred, not a disc.
  //   In gold the multiply is warm (uDusk.w): the blue of the canyon's haze goes, so that gold light on it is gold and not mauve.
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const uInvD = { value: new THREE.Matrix4() }, uDusk = { value: new THREE.Vector4(1, lv('dens', 0.24), lv('shade', 0.88), 0) }, DUSK0 = lv('dusk', 0.95), DUSKB = lv('duskBoard', 0.58), DUSKS = lv('duskSky', 1.2) /* v11 owner10 holosky: (dusk was 0.45, duskBoard 0.76: the world is DIMMED A BIT (0.58) until the pulse's front reaches it, then FULL (0.95; the sky x 1.2, last)) */, uPulse = { value: new THREE.Vector4(1e6, 165, 0.5, 1) }, uDuskLv = { value: new THREE.Vector4(1, 1, 1, 1) }, uMoonHS = { value: new THREE.Vector4(0, 1, 0, 0) }, MOONK = lv('duskMoon', 0.8), DUSKG = lv('duskBoardWorld', 0.9) /* (things before the front: holocity2's city holds itself at waveDim 0.28, so this pass lets go of things (0.9) and dims the SKY (duskBoard 0.58)) */, uEdgeHS = { value: 0 }, EDGE = lv('skyEdge', 2.0);
  if (!no.includes('dusk')) { parts.dusk = add(late, 'dusk', new THREE.Mesh(tri, mat({ uniforms: { uInv: uInvD, uDusk, uPulse, uDuskLv, uMoonHS, uEdgeHS, uChin: { value: CHIN } },
      vert: /* glsl */`varying vec3 vDir; void main() { vec2 p = position.xy; vDir = transpose(mat3(viewMatrix)) * vec3((p.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (p.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0); gl_Position = vec4(p, 0.0, 1.0); }`,
      frag: /* glsl */`varying vec3 vDir; uniform mat4 uInv; uniform vec4 uDusk, uPulse, uDuskLv, uMoonHS; uniform float uChin, uEdgeHS;
      void main() { float zl = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x); bool sky = zl > 1500.0;
        vec3 dO = mat3(uInv) * vDir; float dl = length(dO); vec3 v = dO / dl, c0 = (uInv * vec4(cameraPosition, 1.0)).xyz, p = c0 + dO * zl, N = lN();
        vec3 own = lUvd(p); float inO = sky ? 0.0 : lIn(own.xy), mOwn = inO > 0.5 ? holoMD(own.xy).x : 0.0;
        /* the figure's own surface, and the flat board while it stands: untouched */
        if (uFree > 0.002 && mOwn > 0.3 && own.z > uHoloRelief.x - 24.0 && own.z < uHoloRelief.y + 8.0) discard;
        if (uBoard > 0.01 && inO > 0.5 && own.z > -12.0 && own.z < uHoloRelief.y + 4.0) discard;
        float T = min(zl * dl, 1400.0), n0 = dot(c0 - uHoloC, N), dnv = dot(v, N), rnd = lHash2(gl_FragCoord.xy + uSeed * vec2(13.0, 29.0)), chord = 0.0, shade = 0.0;
        if (uFree > 0.002 && abs(dnv) > 1e-3) { float span = 2.0 * uHoloRelief.y + 3.0;
          for (int i = 0; i < 6; i++) { float nn = uHoloRelief.y - span * (float(i) + rnd) / 6.0, t = (nn - n0) / dnv;
            if (t > 0.0 && t < T) { vec3 q = lUvd(c0 + v * t); if (lIn(q.xy) > 0.5) { vec2 md = holoMD(q.xy); float nb = (q.y > uChin ? 2.0 : -3.0) - md.y - 1.0; chord += md.x * step(nn, md.y) * step(nb, nn); } } }
          chord *= span / 6.0 / max(abs(dnv), 0.3);
          float tm = (2.0 - n0) / dnv;
          if (tm > 0.0 && tm < T) { vec2 um = lUvd(c0 + v * tm).xy, asp = vec2(uHoloSize.y / uHoloSize.x, 1.0);
            if (um.x > -0.5 && um.x < 1.5 && um.y > -0.5 && um.y < 1.6) { float a = 0.0, r0 = rnd * 6.2832;
              for (int i = 0; i < 6; i++) { float an = r0 + float(i) * 2.399, rr = 0.03 + 0.40 * sqrt((float(i) + fract(rnd * 7.31)) / 6.0); vec2 u2 = um + vec2(cos(an), sin(an)) * rr * asp; a += holoMD(u2).x * lIn(u2) * (1.0 - rr / 0.46); }
              shade = clamp(a / 1.5, 0.0, 1.0);
              /* (look 1 and the stills after it: the two four-point stars still stood over the head, the brightest things near it: THE SKY over the head, to two and a half heads up, goes down to a twentieth: a soft-edged column of darker night, sky pixels only) */
              if (sky) { vec2 hc = (um - uHoloFace.xy - vec2(0.0, uHoloFace.w * 1.9)) / (uHoloFace.zw * vec2(3.4, 3.3)); shade = max(shade * mix(1.0, 0.45, uPulse.w) /* v11 owner10 holosky: (after the pulse the wide shade round the body lies on the SKY at 0.45 of itself: the planet beside him is not put out; the column over the head stays) */, 1.08 * (1.0 - smoothstep(0.35, 1.0, dot(hc, hc)))); } } } }
        /* v11 owner10 holosky: THE WORLD'S LEVEL FOLLOWS THE PULSE: uDuskLv.x (dimmed) until holocity2's front (uPulse: reach, soft edge, climb) reaches the pixel's own place, then uDuskLv.y (full);
           the sky (uDuskLv.zw) answers last, by its own clock (uPulse.w). The warm multiply of the gold stays near the figure (to 80 m, gone by 420 m) and is a sixth on the sky: the night keeps its indigo */
        float pk = sky ? smoothstep(0.0, 260.0, uPulse.x - (600.0 + 900.0 * clamp(v.y, 0.0, 1.0))) /* (the front climbs the sky from the skyline: there when it is 600 m out, overhead at 1500 m) */ : smoothstep(0.0, uPulse.y, uPulse.x - length(p.xz - (uHoloC.xz + N.xz * 4.0)) - uPulse.z * max(p.y, 0.0));
        float LV = sky ? mix(uDuskLv.z, uDuskLv.w, pk) : mix(uDuskLv.x, uDuskLv.y, pk), wm = uDusk.w * (sky ? 0.15 : mix(1.0, 0.2, smoothstep(80.0, 420.0, length(p - uHoloC))));
        if (sky && uMoonHS.w > 0.0) LV *= 1.0 + uMoonHS.w * pk * (1.0 - smoothstep(0.40, 0.51, acos(clamp(dot(v, uMoonHS.xyz), -1.0, 1.0))));      /* v11 owner10 holosky: (the vast moon's own disc, sky pixels only, soft inside its limb: its night side and its cities up to the opening's weight) */
        float D = LV * exp(-chord * uDusk.y * uFree) * (1.0 - min(uDusk.z * shade, 0.95) * uFree * (1.0 - uEn.y));
        /* THE FRONT'S EDGE ON THE SKY: where the front stands on the sky's dome the night is multiplied up (x 3 at the crest, warm), with a short tail behind it: stars, galaxy and air flare as it passes */
        vec3 eg = vec3(1.0); if (sky && uEdgeHS > 0.0) { float ex = uPulse.x - (600.0 + 900.0 * clamp(v.y, 0.0, 1.0)); eg += uEdgeHS * (exp(-ex * ex / 6400.0) + 0.35 * step(0.0, ex) * exp(-ex / 220.0)) * vec3(1.0, 0.82, 0.55); }
        gl_FragColor = vec4(D * eg * mix(vec3(1.0), vec3(1.0, 0.78, 0.46), wm), D * mix(1.0, 0.85, wm)); }` }, false)), 0.5);
    const dm = parts.dusk.material; dm.blending = THREE.CustomBlending; dm.blendEquation = THREE.AddEquation; dm.blendSrc = THREE.ZeroFactor; dm.blendDst = THREE.SrcColorFactor; dm.blendSrcAlpha = THREE.ZeroFactor; dm.blendDstAlpha = THREE.SrcAlphaFactor; dm.depthTest = false;
    parts.dusk.onBeforeRender = function () { uInvD.value.copy(this.matrixWorld).invert(); };
    /* v11 owner10 holosky: THE FRONT'S BRIGHT EDGE CROSSES THE SKY (added light, sky pixels only): a gold arc climbing from the skyline with a short tail behind it; `holo.skyEdge` (0 = none) */
    /* (16:12: at `skyEdge` 0.12 this ADDED arc could not be seen in any frame (the sky's own numbers are far larger): it is OFF unless holo.skyEdgeAdd is set, and the edge is now a MULTIPLY in the dusk pass above) */
    if (K.skyEdgeAdd) parts.duskEdge = add(late, 'duskEdge', new THREE.Mesh(tri, mat({ uniforms: { uInv: uInvD, uPulse, uEdgeHS },
      vert: /* glsl */`varying vec3 vDir; void main() { vec2 p = position.xy; vDir = transpose(mat3(viewMatrix)) * vec3((p.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (p.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0); gl_Position = vec4(p, 0.0, 1.0); }`,
      frag: /* glsl */`varying vec3 vDir; uniform mat4 uInv; uniform vec4 uPulse; uniform float uEdgeHS;
      void main() { float zl = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x); if (zl <= 1500.0 || uEdgeHS <= 0.0) discard; vec3 v = normalize(mat3(uInv) * vDir);
        float x = uPulse.x - (600.0 + 900.0 * clamp(v.y, 0.0, 1.0)), band = exp(-x * x / 4900.0) + 0.4 * step(0.0, x) * exp(-x / 240.0);
        gl_FragColor = vec4(vec3(1.0, 0.70, 0.28) * uEdgeHS * band, 1.0); }` })), 0.6); if (parts.duskEdge) parts.duskEdge.material.depthTest = false; }

  // ---- air: ONE PASS OVER THE FRAME (round 2). rgb is ADDED after the haze; ALPHA MULTIPLIES THE HAZE'S TRANSMITTANCE, i.e. the scene under it (1 = untouched):
  //      that is how the body gets a darker core and how a light here can MULTIPLY a surface (its own windows, panels and dirt) instead of laying a flat colour on it.
  //   (1) AIRLIGHT: the body's light scattered in the canyon's haze, the closed-form integral of a soft source along every pixel's ray, cut at the scene's depth (so a
  //       tower or the viaduct in front of it is a silhouette against lit air): the chest, the foot of the bust over the mast, the board while it is flat, the gold in
  //       the air after the burst, THE BURST itself (the whole canyon and the sky for a breath).
  //   (2) THE AURA: the silhouette's own soft falloff into the air (two planes of the pyramid, 12 jittered taps of the matte): the rim is never a line.
  //   (3) THE BODY (the figure's own depth): a darker core where it faces the lens, a rim that falls off, in gold slow caustics and a hot rim, the front of heat.
  //   (4) THE WASH on towers, steel, street, train: the body's sources, the gold; the colossus mirrored in what is wet.
  if (!no.includes('pool') && !no.includes('air')) { const g = tri;
    const uInv = { value: new THREE.Matrix4() }, F = HOLO.FACE;
    parts.pool = add(late, 'air', new THREE.Mesh(g, mat({ uniforms: { uInv, uIn: { value: lv('inner', 0.20) /* v11 holo light r3: THE STRUCTURE INSIDE THE LIGHT */ }, uPool: { value: lv('pool', 0.62) /* v11 holo light r3: (it was 0.4: 'he lights nothing') */ }, uWet: { value: lv('wet', 1) }, uSkin: { value: lv('skin', 0) /* round 2: figure.js carries the body's law itself now (core, rim, caustics, heat): 1 = add mine on the depth buffer (for an opaque figure without it) */ }, uAura: { value: lv('aura', lv('mist', 1)) }, uAir: { value: lv('air', 0.7) /* v11 holo light r3: (1 lifted the whole frame to one blue again on test 1) */ }, uCoreT: { value: lv('coreT', 0.58) }, uMul: { value: lv('mul', 1) }, uChin: { value: CHIN },
      uAirK: { value: new THREE.Vector4(lv('airR', 14), lv('airR2', 24), 1 / lv('airH', 170), 0) }, uSrc: { value: [new THREE.Vector3(F[0], F[1], 4), new THREE.Vector3(F[0], F[1] - 0.30, 0), new THREE.Vector3(F[0], 0.20, 5)] }, uArea: { value: new THREE.Vector3(120, 520, 360) } },
      vert: /* glsl */`varying vec3 vDir; varying float vFpx; varying vec3 vP0, vP1, vP2, vPF, vC0, vC1, vC2, vBody, vBodyV, vBrd; uniform vec3 uSrc[3], uArea; uniform mat4 uInv;
      vec3 srcC(vec3 s, float a) { return lGold(textureLod(tHoloC, s.xy, 5.0).rgb * 0.75 + uHoloMean * 0.25) * a * lWrite(s.y) * holoMD(s.xy).x; }
      void main() { vec2 p = position.xy; vFpx = projectionMatrix[1][1]; vDir = transpose(mat3(viewMatrix)) * vec3((p.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (p.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0);
        vP0 = holoPoint(uSrc[0].xy, uSrc[0].z * uMorph); vP1 = holoPoint(uSrc[1].xy, uSrc[1].z * uMorph); vP2 = holoPoint(uSrc[2].xy, uSrc[2].z * uMorph); vPF = holoPoint(vec2(uSrc[1].x, 0.10), 1.0);
        vC0 = srcC(uSrc[0], uArea.x); vC1 = srcC(uSrc[1], uArea.y); vC2 = srcC(uSrc[2], uArea.z);
        /* the body's light as the air gets it: its hue, breathing with the clip's own brightness; there while the chest is there */
        float lm = dot(textureLod(tHoloC, uSrc[1].xy, 6.0).rgb * 0.6 + uHoloMean * 0.4, vec3(0.2126, 0.7152, 0.0722));
        float there = (0.55 + 1.6 * lm) * lWrite(uSrc[1].y) * max(holoMD(uSrc[1].xy).x, holoMD(uSrc[0].xy).x) * (1.0 + 1.4 * uGold); vBody = lHue(0.55) * there; vBodyV = mix(lHue(0.16), lHue(0.05) * 4.0, 0.5) * 3.0 * there;      /* (the second hue: violet far from it; in gold: deep amber) */
        vBrd = lGold(uHoloMean) * uBoard * (1.0 - uHoloOut); gl_Position = vec4(p, 0.0, 1.0); }`,
      frag: /* glsl */`varying vec3 vDir; varying float vFpx; varying vec3 vP0, vP1, vP2, vPF, vC0, vC1, vC2, vBody, vBodyV, vBrd; uniform mat4 uInv; uniform float uPool, uWet, uSkin, uAura, uAir, uCoreT, uMul, uChin, uIn; uniform vec4 uAirK; ${HAZE}
      vec3 src(vec3 P, vec3 C, vec3 p, vec3 n) { vec3 l = P - p; float r2 = dot(l, l); l *= inversesqrt(r2); return C * max(dot(n, l) * 0.8 + 0.2, 0.0) * (1.0 / (r2 + 2600.0) + 0.22 / (r2 + 26000.0)); }      /* v11 holo light r3: (+ a far term: towers 150 to 300 m away take an edge of his light) */      /* (2600: mast's steel and the small figures on the boom, 20 m from the chest, went flat grey under 900) */
      /* the light of a soft source S (core radius r0) scattered along the ray c + v t, 0 .. T: the integral of 1 / (h2 + (t - t0)2), thinning with height */
      float airI(vec3 c, vec3 v, float T, vec3 S, float r0) { vec3 d = S - c; float t0 = dot(d, v), h = sqrt(max(dot(d, d) - t0 * t0, 0.0) + r0 * r0), y = c.y + v.y * clamp(t0, 0.0, T);
        return (atan((T - t0) / h) + atan(t0 / h)) / h * exp(-max(y, 0.0) * uAirK.z); }
      void main() { float zl = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x); bool sky = zl > 1500.0;
        vec3 w = cameraPosition + vDir * zl, dx = dFdx(w), dy = dFdy(w), nw = cross(dx, dy); float flt = step(length(dx) + length(dy), 0.04 * zl + 0.5);
        nw = flt > 0.5 && dot(nw, nw) > 1e-12 ? normalize(nw) : -normalize(vDir); if (dot(nw, vDir) > 0.0) nw = -nw;
        vec3 dO = mat3(uInv) * vDir; float dl = length(dO); vec3 v = dO / dl, c0 = (uInv * vec4(cameraPosition, 1.0)).xyz, p = c0 + dO * zl, n = normalize(mat3(uInv) * nw), N = lN();
        float T = min(zl * dl, 1400.0), on = uLvl * (1.0 - uHoloLock), rnd = lHash2(gl_FragCoord.xy + uSeed * vec2(17.0, 31.0));
        vec3 add = vec3(0.0); float tmul = 1.0;
        // (1) AIRLIGHT
        if (uAir > 0.0) { vec3 gold = vec3(1.0, 0.60, 0.17);
          /* v11 holo light r3: (THE AIR'S LIGHT IS LOCAL NOW: the 62 m term and the foot's 34 m lifted the whole frame to one blue (the critics); the glow hugs the chest and the bust's foot and the night beyond it is dark) */
          vec3 a = uFree * (vBody * (airI(c0, v, T, vP1 - N * 9.0, uAirK.x) * 1.5 + airI(c0, v, T, vP1 - N * 9.0 - vec3(0.0, 6.0, 0.0), 9.0) * 0.5) + vBodyV * (airI(c0, v, T, vPF - N * 8.0, uAirK.y) * 0.75 + airI(c0, v, T, vP1 - N * 12.0, 62.0) * 0.16));
          a += gold * (uEn.x * airI(c0, v, T, vP1, 34.0) * 2.6 + uEn.y * (airI(c0, v, T, vP1, 48.0) * 5.5 + 0.015));      /* (the shell, the wave over the lens and the core are act's veil: this is the burst's light in the canyon's air) */
          a += vBrd * airI(c0, v, T, uHoloC + N * 4.0, 30.0) * 9.0;
          add += a * uAir * uHoloGain * (0.97 + 0.06 * rnd); }
        // (2) THE AURA
        float n0s = dot(c0 - uHoloC, N), dnvs = dot(v, N), aB = lAir(cameraPosition + vDir * clamp((2.0 - n0s) / (abs(dnvs) > 1e-3 ? dnvs : 1e-3) / dl, 1.0, 1400.0));
        vec3 own = lUvd(p); float mOwn = sky ? 0.0 : holoMD(own.xy).x * lIn(own.xy);
        bool body = mOwn > 0.3 && own.z > uHoloRelief.x - 24.0 /* v11 holo integ r2: (it was - 1.0: the hull is a closed body 15 to 20 m deep, drawn on both faces: its back and its far shoulder lay outside the old range and took the WASH from sources inside themselves: the pale shapes over the chest and shoulders that figure reported) */ && own.z < uHoloRelief.y + 8.0;
        if (uAura > 0.0 && uFree > 0.002) { float n0 = dot(c0 - uHoloC, N), dnv = dot(v, N), r0 = rnd * 6.2832; vec2 asp = vec2(uHoloSize.y / uHoloSize.x, 1.0); vec3 au = vec3(0.0);
          for (int k = 0; k < 2; k++) { float np = k == 0 ? 2.0 : 6.5, tm = abs(dnv) > 1e-3 ? (np - n0) / dnv : -1.0;
            if (tm > 0.0 && tm < T) { vec2 um = lUvd(c0 + v * tm).xy;
              if (um.x > -0.2 && um.x < 1.2 && um.y > -0.2 && um.y < 1.2) { float a = 0.0, sc = k == 0 ? 1.0 : 2.3;
                for (int i = 0; i < 6; i++) { float an = r0 + float(i) * 2.399 + float(k) * 1.3, rr = (0.008 + 0.014 * (float(i) + rnd)) * sc; vec2 u2 = um + vec2(cos(an), sin(an)) * rr * asp; a += holoMD(u2).x * lIn(u2) / (1.0 + 0.45 * float(i)); }
                float inside = holoMD(um).x * lIn(um), wisp = 0.7 + 0.3 * lNoise(um * vec2(22.0, 8.0) + vec2(0.0, -uLt * 0.2));
                au += (k == 0 ? lHue(0.62) * 1.25 : lHue(0.28) * 1.9) * a * (k == 0 ? 0.30 : 0.17) * (1.0 - 0.96 * inside) /* v11 holo integ r2: (it was 0.55: the aura's two planes stand 2 and 6.5 m before the picture, so from the side its glow INSIDE the outline lay shifted over the chest and shoulders as pale lapels: the aura is the air round the body, not on it) */ * wisp * mix(1.0, 0.22, smoothstep(uChin - 0.06, uChin + 0.03, um.y));      /* (no cap of glow round the head: it read as a helmet in look 2) */ } } }
          add += au * uAura * uHoloGain * uFree * (1.0 - uHoloOut) * aB * 0.18; }      /* v11 holo light r3: (look 1: at 0.6 the aura was a drawn border round the body and, its planes standing 2 and 6.5 m before the picture, an S-shaped band beside the raised arm 10 m out) */
        /* (5) v11 holo light r3: THE STRUCTURE INSIDE THE LIGHT (the director: 'built of structure: motes, layers, scan planes'; the awe critic: 'no structure inside the light').
           NINE STRATA: cross-sections of the body at planes 2.2 m apart in depth, drifting slowly towards the viewer. Each is found where the lens's ray meets its plane, so the
           strata slide over one another as the lens moves (true parallax INSIDE the figure, whatever the surface is). A stratum is brightest where it meets the skin (a ring that
           follows the form: brow, cheekbone, shoulder), carries MOTES (points of light held on it, a constellation of him, each at least a pixel wide) and a fine SCAN (lines
           0.5 m apart that rise; under 2.5 pixels they are gone: no stripes in the wide). On the face it is a third. In gold the same strata are molten. */
        if (uIn > 0.0 && uFree > 0.002 && abs(dnvs) > 1e-3) { float Tc = body ? T + 40.0 : T, pit = 2.2, ph = fract(uLt * 0.09), fpx = vFpx * uLateRes.y * 0.5; vec3 st = vec3(0.0);
          for (int j = 0; j < 9; j++) { float fj = float(j) + 1.0 - ph, nn = uHoloRelief.y + 0.4 - fj * pit, t = (nn - n0s) / dnvs; if (t <= 0.0 || t >= Tc) continue;
            vec3 q = lUvd(c0 + v * t); if (lIn(q.xy) < 0.5) continue; vec2 md = holoMD(q.xy); float nb = (q.y > uChin ? 2.0 : -3.0) - md.y - 1.0, ins = md.x * step(nn, md.y) * step(nb, nn); if (ins < 0.02) continue;
            float sd = md.y - nn, ring = exp(-sd / 0.5), face = smoothstep(uChin - 0.02, uChin + 0.02, q.y), pm = max(t / dl / fpx, 1e-3);
            vec2 g = (q.xy - 0.5) * uHoloSize / 0.62 + float(j) * vec2(17.3, 9.1), gi = floor(g), gf = fract(g) - 0.5; float h1 = lHash2(gi), h2 = lHash2(gi + 41.7), rad = max(0.085, 0.9 * pm);
            vec2 dm = (gf - (vec2(h1, h2) - 0.5) * 0.6) * 0.62; float mote = exp(-dot(dm, dm) / (rad * rad)) * min(1.0, 0.0072 / (rad * rad)) * step(0.62, h2) * (0.55 + 0.45 * sin(uLt * (1.5 + 5.0 * h1) + h2 * 40.0));
            float scan = 1.0 + 0.14 * smoothstep(1.2, 3.0, 0.5 / pm) * cos(6.2832 * ((q.y - 0.5) * uHoloSize.y / 0.5 - uLt * 0.5));
            float wj = smoothstep(0.0, 1.0, fj) * smoothstep(9.0, 8.0, fj);
            st += (lHue(0.30 + 0.55 * ring) * (0.025 + 0.26 * ring * (1.0 - 0.6 * uGold)) * scan + lHue(0.95) * mote * (0.9 + 3.2 * exp(-sd / 1.2))) * ins * wj * mix(1.0, 0.12, face); }
          add += st * uIn * (1.0 + 0.8 * uGold) * uHoloGain * uFree * (1.0 - uHoloOut) * aB; }
        if (sky) { gl_FragColor = vec4(add * on, 1.0); return; }
        // (the flat board itself, while it stands: it is a screen, it gets the air before it and nothing else)
        if (uBoard > 0.01 && lIn(own.xy) > 0.5 && own.z > -12.0 && own.z < uHoloRelief.y + 4.0) { gl_FragColor = vec4(add * on, 1.0); return; }
        // (3) THE BODY: this point IS the colossus (inside the silhouette as the eye point sees it, within the relief), whatever the figure's shape is
        if (body) { float ndv = clamp(abs(dot(n, v)), 0.0, 1.0) * flt + (1.0 - flt) * 0.35, face = smoothstep(uChin - 0.02, uChin + 0.02, own.y), edge = smoothstep(0.3, 0.9, mOwn);
          float rim = 0.55 * pow(1.0 - ndv, 2.0) + 0.45 * pow(1.0 - ndv, 4.5);
          tmul = mix(1.0, mix(uCoreT, 0.5 + 0.5 * uCoreT, face), pow(ndv, 1.4) * edge);
          vec3 sk = lHue(0.95) * rim * mix(0.85, 0.40, face) + lHue(0.4) * 0.035;
          if (uGold > 0.0) { vec2 q = own.xy * vec2(uHoloSize.x / uHoloSize.y, 1.0) * 4.2 + own.z * 0.07; float t = uLt;
            vec2 wq = q + 0.45 * vec2(lNoise(q * 1.3 + vec2(t * 0.11, 0.0)), lNoise(q * 1.3 + vec2(7.0, -t * 0.09)));
            float ca = lNoise(wq * 2.1 + vec2(0.0, t * 0.13)), cb = lNoise(wq * 3.7 - vec2(t * 0.10, 3.0)), caus = pow(clamp(1.0 - abs(ca - cb) * 2.6, 0.0, 1.0), 3.0) * (0.55 + 0.45 * lNoise(wq * 0.9 + vec2(t * 0.07, 2.0)));
            sk += (vec3(1.0, 0.84, 0.48) * caus * (0.22 + 0.36 * ndv) * mix(1.0, 0.25, face) + vec3(1.0, 0.74, 0.30) * pow(1.0 - ndv, 1.6) * 0.40) * uGold;
            /* THE FRONT OF HEAT: a narrow band that crosses the form with the change (the far shoulder first, the pointing hand last) */
            float fr = uGold * 1.6 - 0.6 * clamp((0.78 - own.x) / 0.72, 0.0, 1.0), band = exp(-pow((fr - 0.5) / 0.065, 2.0)) * step(0.002, uGold) * step(uGold, 0.998);
            sk += vec3(1.0, 0.90, 0.66) * band * mix(0.9, 0.45, face); }
          gl_FragColor = vec4((lKnee(sk * uHoloGain) * uSkin * uFree * (1.0 - uHoloOut) * lAir(w) + add) * on, mix(1.0, tmul, uSkin * uFree * (1.0 - uHoloLock))); return; }
        // (4) THE WASH: the body throws its light forwards and to its sides, less behind its plane
        float fwd = mix(0.35, 1.0, smoothstep(-30.0, 6.0, own.z));
        vec3 col = (src(vP0, vC0, p, n) + src(vP1, vC1, p, n) + src(vP2, vC2, p, n)) * fwd * uPool * 9.0;
        float mg = dot(col, vec3(0.3, 0.5, 0.2)) * 3.0;      /* (so the near wash is more of a multiply and less of a colour laid on) */
        // (the gold in the air is a light too, when the body that threw it is dust: uEn.x; uEn.y = THE BURST: every tower, the street and the train for a breath)
        { vec3 l = vP1 - p; float r2 = dot(l, l); l *= inversesqrt(r2); float nl = max(dot(n, l) * 0.6 + 0.4, 0.0), e = uEn.x * 240.0 / (r2 + 900.0) + uEn.y * 2600.0 / (r2 + 9000.0);
          col += vec3(1.0, 0.60, 0.17) * nl * e * uPool * 2.0; mg += nl * (uEn.x * 1.3 * 14400.0 / (r2 + 14400.0) + uEn.y * 3.0 * 160000.0 / (r2 + 160000.0)); }
        // (while it is a flat board it is a screen of 112 x 63 m: it lights what stands before it with its picture's mean)
        if (uBoard > 0.001) { vec3 l = uHoloC - p; float r2 = dot(l, l); l *= inversesqrt(r2); float k = 3500.0 * max(dot(n, l) * 0.8 + 0.2, 0.0) * abs(dot(l, N)) / (r2 + 1500.0) * step(0.0, own.z); col += vBrd * k * uPool * 2.2; mg += dot(vBrd, vec3(0.3, 0.5, 0.2)) * k * 1.6; }      /* v11 holo light r3: (look 2: the flat board lit nothing: x 3) */
        // the mirror: the reflected ray is met with the picture's plane (2 m before it); a wet face draws it out along the picture's height
        vec3 r = reflect(v, n); float dn = dot(r, N), np = own.z - 2.0;
        if (uWet > 0.0 && flt > 0.5 && abs(dn) > 0.02 && -np / dn > 0.0) { vec3 q = p + r * (-np / dn) - uHoloC; vec2 uv = vec2(dot(q, uHoloR) / uHoloSize.x + 0.5, q.y / uHoloSize.y + 0.5);
          if (uv.x > -0.1 && uv.x < 1.1 && uv.y > -0.3 && uv.y < 1.3) {
            float fres = 0.03 + 0.97 * pow(1.0 - max(dot(-v, n), 0.0), 5.0), pch = lNoise(p.xz * 0.21) * 0.6 + lNoise(p.xz * 1.7 + p.y * 0.9) * 0.4, wet = mix(0.35, 1.0, smoothstep(0.3, 0.7, pch)) * mix(0.55, 1.0, step(0.8, n.y));
            float rough = (0.012 + 0.03 * pch) * (1.0 + 0.004 * zl); vec3 acc = vec3(0.0);
            for (int i = 0; i < 4; i++) { vec2 u2 = uv + vec2((lHash2(gl_FragCoord.xy + float(i) + uSeed) - 0.5) * rough * 0.35, (float(i) - 1.5 + lHash2(gl_FragCoord.yx * 1.3 + float(i) + uSeed) - 0.5) * rough * 2.6);
              acc += texture2D(tHoloC, u2, 3.0).rgb * max(holoMD(u2).x, uBoard) * lIn(u2) * lWrite(u2.y); }
            col += lGold(acc * 0.25) * fres * wet * uWet * 3.4; } }
        gl_FragColor = vec4((lKnee(col * uHoloGain) * lAir(w) + add) * on, 1.0 + min(mg * uMul * uHoloGain * 0.16, 2.4) * on); }` })), 5);      /* v11 holo light r3: (it was x 0.11, at most + 1.5: under the dusk a surface he lights comes back to its own brightness and over it) */
    const pm = parts.pool.material; pm.blendSrcAlpha = THREE.ZeroFactor; pm.blendDstAlpha = THREE.SrcAlphaFactor;
    parts.pool.onBeforeRender = function () { uInv.value.copy(this.matrixWorld).invert(); }; }

  let pw = null, pt = null, rate = lv('rainRate', 1), seed = 0; const sm01 = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, ST = { free: 0, gold: 0, lvl: 1 };
  /* v11 holo light r3: THE CLOUD DECK TAKES HIS LIGHT (lab/v11/holo/mast/NOTE_FROM_SKY.md: rig.skyUnder). Only if nobody else drives it. The light's place is 120 m BEHIND the
     figure and 140 m to the picture's left of it, not over it: from the lens the lit cloud is a broad gradient in the upper left of the frame (the way the hand will point) and the
     sky behind and over the head stays the darkest part: never a ceiling of light behind the head. `holo.deck` = its lux (0 = none). */
  { const rig = P.rig, DECK = lv('deck', 110), C = HOLO.C, R = HOLO.R, Nn = HOLO.N, pos = [C[0] - Nn[0] * 120 - R[0] * 140, C[1], C[2] - Nn[2] * 120 - R[2] * 140];
    if (rig && !rig.skyUnder && DECK > 0) { rig.skyUnder = () => ({ pos, color: [0.30 + 0.70 * ST.gold, 0.58 + 0.10 * ST.gold, 1.0 - 0.80 * ST.gold], lux: DECK * ST.free * ST.lvl * (1 + 0.6 * ST.gold) }); parts.deck = { material: { uniforms: {} } }; } }
  const u = n => (parts[n] ? parts[n].material.uniforms : null);
  return { group, late,
    update(S) { const a = S.act || {}, h = S.h, lit = plan.BEAT.lit, scored = typeof a.beat === 'string';
      seed = (seed + 1) % 1024; M.uSeed.value = seed;
      M.uLt.value = h !== undefined && h !== null ? h / 24 : (S.t || 0) % 1000; M.uLvl.value = a.lightK ?? 1; M.uGold.value = lv('gold', a.gild ?? a.gold ?? 0);
      // (with act's score the shared chunk already carries the lift, the letting go and the gold in holoMD / holoColour: the relief is not scaled twice)
      M.uSculpt.value = scored ? (a.morph ?? 1) : 1; M.uEn.value.set(lv('energy', scored ? (a.energy ?? 0) * 0.5 : 0), lv('burst', scored ? (a.burst ?? 0) : 0));
      M.uMorph.value = scored ? 1 : lv('morph', a.relief ?? a.morph ?? 1); M.uBoard.value = lv('board', scored ? a.board ?? 0 : 0); M.uFree.value = scored ? (a.morph ?? 1) * (1 - (a.rel ?? 0)) : 1;
      // THE GAIN CURVE: the clip's white at the film's white. With act's score the body rises by a fifth as the room's light runs into it (S.act.charge)
      /* v11 holo light r3: (HE IS THE BRIGHTEST THING BY A WIDE MARGIN: the body rises by `holo.lift` (0.55; it was 0.2) while it stands free and by `holo.liftGold` (0.9) as it turns to gold: gold is far brighter than the blue) */
      { const fr = M.uFree.value, gl = sm01(M.uGold.value), en = Math.min(1, (scored ? (a.energy ?? 0) : 0) * 2), bu = Math.min(1, M.uEn.value.y), on = Math.max(fr, 0.0, en), lvl = 1 + (DUSK0 - 1) * on + (DUSKB - 1) * (1 - on) * M.uBoard.value * (1 - en);
        /* v11 owner10 holosky: (the levels before and after the front, and the front itself: PULSE read every frame; the sky rises over h0 + 16 .. h0 + 38) */
        { const PU = PULSE_HS(), hN = typeof h === 'number', up = x => x + (1 - x) * bu, pre = 1 + (DUSKB - 1) * Math.max(on, M.uBoard.value * (1 - en));
          uPulse.value.set(hN ? (h - PU.h0) * PU.speed : 1e6, Math.max(3 * (PU.width || 55), 150), PU.climb ?? 0.5, hN ? sm01((h - PU.h0 - 16) / 22) : 1); uEdgeHS.value = hN ? EDGE * (1 - bu) : 0; uDuskLv.value.set(up(1 + (DUSKG - 1) * Math.max(on, M.uBoard.value * (1 - en))), up(1 + (DUSK0 - 1) * on), up(pre), up(1 + (DUSKS - 1) * on));
          { const rg = P.rig, sl = hN && rg && rg.skyLight ? rg.skyLight(S.t || 0) : null, m = sl && sl.moon && sl.moon.to, tl = (rg && rg.skyTilt ? rg.skyTilt(S.t || 0) : 0) * Math.PI / 180; if (m) { const l = Math.hypot(m[0], m[2]) || 1, e = Math.asin(Math.max(-1, Math.min(1, m[1]))) - tl; uMoonHS.value.set(m[0] / l * Math.cos(e), Math.sin(e), m[2] / l * Math.cos(e), MOONK * on); } else uMoonHS.value.w = 0; } }
        uDusk.value.x = lvl + (1 - lvl) * bu; uDusk.value.w = Math.max(gl * fr, en) * (1 - bu); ST.free = fr; ST.gold = gl; ST.lvl = a.lightK ?? 1; }
      U.uHoloGain.value = GAIN0 * (scored ? 1 + lv('lift', 0.55) * (a.charge ?? 0) + lv('liftGold', 0.9) * sm01(a.gild ?? 0) * (1 - (a.rel ?? 0)) : 1 + (h !== undefined && h !== null && h >= lit - 4 ? 0.35 * Math.min(1, (h - lit + 4) / 4) * Math.exp(-Math.max(0, h - lit) / 7) : 0));
      if (parts.rain) u('rain').uShut.value = rate / 48; },
    frame(S) { if (S.world !== undefined && pw !== null && S.t > pt && S.t - pt < 0.2 && typeof K.rainRate !== 'number') rate = Math.min(1.5, Math.max(0, (S.world - pw) / ((S.t - pt) * 24))); pw = S.world; pt = S.t; },
    stats: () => ({ round: 3, parts: Object.keys(parts), beams: NB, drops: NR, rainRate: +rate.toFixed(3), fullFramePasses: parts.pool ? 1 : 0 }) }; }
