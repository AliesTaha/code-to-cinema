// volumetric.js: haze you can see hanging in the air. Single-scattering participating medium with shadowed light shafts,
//   ray-marched in world space from the camera to the scene depth of every sub-frame, for the offline Engine.
//
//   import { VolumetricFog } from '/src/fx/volumetric.js';
//   const fog = new VolumetricFog(engine, { density: 0.018, anisotropy: 0.5 });   // installs itself as engine.volumetric
//   fog.addLight(moon,  { scale: 1 });                      // THREE.DirectionalLight, SpotLight or PointLight; up to 8, compiled into the shader
//   const e = fog.addLight(lamp, { scale: 1, shadows: true });   // returns the entry { light, scale, shadows, type }; e.scale / e.shadows may be animated
//   engine.onSubframe = (ts, ctx) => { ...; fog.update(ts); };   // optional: without update() the noise drifts with ctx.ts
//   fog.params.density = 0.03;  fog.removeLight(lamp);  fog.params.enabled = false;  fog.dispose();
//
// Contract with the engine: render(renderer, ctx) -> texture, rgb = in-scattered radiance (same linear HDR units as the scene),
//   a = transmittance of the scene behind. The engine composites scene * a + rgb for every sub-frame before averaging.
//
// params (change any of them at any time; steps, lightSteps, resolutionScale and reference recompile or resize when they change):
//   density         0.02   extinction coefficient at and below baseHeight, 1/m. 0.01 = thin haze, 0.02 = hazy hall (55 % survives 30 m), 0.04 = smoke
//   albedo          0.92   single-scattering albedo: number, [r,g,b] or THREE.Color in 0..1 (the tint of the haze). scattering = albedo * extinction
//   anisotropy      0.5    Henyey-Greenstein g, -0.95..0.95. 0 = isotropic, 0.4-0.6 = haze that glows when you look towards a light
//   heightFalloff   0.05   1/m. density(y) = density * exp(-heightFalloff * max(y - baseHeight, 0)); 0 = uniform.   baseHeight 0, m (world y)
//   ambient         [0.002, 0.003, 0.0045] radiance of fully opaque unlit haze (stands in for multiple scattering); shows as ambient * albedo * (1 - transmittance)
//   noiseScale      0.2    1/m, spatial frequency of the largest wisps (0.2 = wisps about 5 m across);  noiseStrength 0.7, 0..1.5 = how uneven (0 = off, cheaper);
//                          noiseAspect 1.7 = how much wider than tall the wisps are (1 = round, 1.7 = layered like still smoke)
//   wind            [0.14, 0.012, 0.05] m/s, the drift of the wisps; the finer octave drifts faster and sideways so the pattern also evolves
//   steps           8      uniform march steps per sub-frame (extinction, ambient and directional lights). 8 is converged at 16+ sub-frames, 12-16 for previews
//   lightSteps      0      equi-angular samples per spot/point light per sub-frame, 0 = ceil(steps / 2)
//   maxDistance     160    m, the march stops here (and at the scene depth)
//   resolutionScale 1      1, 0.5, 0.33 or 0.25: the march runs on every 1/scale-th pixel (a different one each sub-frame); a depth-aware resolve rebuilds
//                          full resolution and re-marches exactly any pixel that has no depth-compatible neighbour, so silhouettes stay clean at every
//                          scale. 0.5 costs about half and only softens fine shadow detail inside the shafts by a few pixels
//   depthTolerance  0.01   relative depth deviation (from the pixel's own surface plane) at which a neighbour's weight falls to 1/e
//   sourceRadius    0.1    m, lights are treated as this big when a ray passes through them (three clamps 1/d^2 at 0.1 m too)
//   threshold       1e-4   radiance; a spot/point light is skipped on rays where it could not add even this much
//   reference       false  true = brute force: every light evaluated at every uniform step (use ~160 steps) to validate the fast path
//   debug           0      1 in-scatter only, 2 transmittance, 3 red = exactly re-marched pixels / green = share of accepted neighbours
//
// How it stays smooth at 8 steps: one finished frame is the average of spp sub-frames. Per sub-frame every pixel offsets its samples by a
//   4x4 ordered-dither phase plus ctx.rand(8) (uniform march) / ctx.rand(9) (equi-angular); the resolve averages a 4x4 block of depth-compatible
//   neighbours (its window jittered by ctx.rand(10), ctx.rand(11)), which equals a march with 16x the steps, and the sub-frame average multiplies
//   that by spp again: 8 steps x 16 x 32 sub-frames = 4096 samples along every ray. Spot and point lights are importance-sampled along the part
//   of the ray inside their cone / range (equi-angular sampling cancels the 1/d^2 spike), so cones are clean right up to the bulb.
// Light maths follow three r170: spot cone = smoothstep(coneCos, penumbraCos, cos), distance = 1 / max(d^decay, 0.01) * window(distance),
//   colour = light.color * light.intensity (cd for spot and point lights, lux for directional). Shadows test each light's own shadow map
//   (RGBA-packed depth: PCFShadowMap, PCFSoftShadowMap or BasicShadowMap, not VSM) with light.shadow.matrix and light.shadow.bias, read after
//   the sub-frame's scene render; a light with castShadow off, or whose map does not exist yet, is simply unshadowed. A light's target must be
//   in the scene (as for three itself). Spot light cookies (light.map) are not projected into the haze.
// Validation: lab/volumetric (stills, reference comparison, cost) and lab/volumetric/dev/test_math.mjs. ctx.rand dims used: 8, 9, 10, 11.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const MAX_VOLUMETRIC_LIGHTS = 8;
const VERT = /* glsl */`void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Tileable 3D gradient-noise volume, two independent fbm channels (RG8). Deterministic for a given seed. */
export function makeNoiseVolume(N = 64, seed = 20491) {
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = new Uint8Array(N * N * N * 2), f = new Float32Array(N * N * N);
  for (let ch = 0; ch < 2; ch++) {
    f.fill(0);
    for (const [P, amp] of [[4, 1], [8, 0.5], [16, 0.25]]) {
      const g = new Float32Array(P * P * P * 3);
      for (let i = 0; i < P * P * P; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.2831853, r = Math.sqrt(1 - z * z); g[i * 3] = r * Math.cos(a); g[i * 3 + 1] = r * Math.sin(a); g[i * 3 + 2] = z; }
      const i0 = new Int32Array(N), i1 = new Int32Array(N), fr = new Float32Array(N), fd = new Float32Array(N);
      for (let i = 0; i < N; i++) { const x = (i + 0.5) * P / N, k = Math.floor(x), u = x - k; i0[i] = k % P; i1[i] = (k + 1) % P; fr[i] = u; fd[i] = u * u * u * (u * (u * 6 - 15) + 10); }
      let o = 0;
      for (let z = 0; z < N; z++) { const z0 = i0[z] * P * P, z1 = i1[z] * P * P, fz = fr[z], wz = fd[z];
        for (let y = 0; y < N; y++) { const y0 = i0[y] * P, y1 = i1[y] * P, fy = fr[y], wy = fd[y];
          for (let x = 0; x < N; x++) { const x0 = i0[x], x1 = i1[x], fx = fr[x], wx = fd[x];
            let q = (z0 + y0 + x0) * 3; const a = g[q] * fx + g[q + 1] * fy + g[q + 2] * fz;
            q = (z0 + y0 + x1) * 3; const b = g[q] * (fx - 1) + g[q + 1] * fy + g[q + 2] * fz;
            q = (z0 + y1 + x0) * 3; const c = g[q] * fx + g[q + 1] * (fy - 1) + g[q + 2] * fz;
            q = (z0 + y1 + x1) * 3; const d = g[q] * (fx - 1) + g[q + 1] * (fy - 1) + g[q + 2] * fz;
            q = (z1 + y0 + x0) * 3; const e = g[q] * fx + g[q + 1] * fy + g[q + 2] * (fz - 1);
            q = (z1 + y0 + x1) * 3; const h = g[q] * (fx - 1) + g[q + 1] * fy + g[q + 2] * (fz - 1);
            q = (z1 + y1 + x0) * 3; const k = g[q] * fx + g[q + 1] * (fy - 1) + g[q + 2] * (fz - 1);
            q = (z1 + y1 + x1) * 3; const l = g[q] * (fx - 1) + g[q + 1] * (fy - 1) + g[q + 2] * (fz - 1);
            const ab = a + (b - a) * wx, cd = c + (d - c) * wx, eh = e + (h - e) * wx, kl = k + (l - k) * wx;
            const lo = ab + (cd - ab) * wy, hi = eh + (kl - eh) * wy;
            f[o++] += amp * (lo + (hi - lo) * wz);
          } } }
    }
    let m = 0, v = 0; for (let i = 0; i < f.length; i++) m += f[i]; m /= f.length; for (let i = 0; i < f.length; i++) v += (f[i] - m) * (f[i] - m); const sd = Math.sqrt(v / f.length);
    for (let i = 0; i < f.length; i++) out[i * 2 + ch] = Math.max(0, Math.min(255, Math.round((0.5 + (f[i] - m) / sd * 0.17) * 255)));      // mean 0.5, sigma 0.17
  }
  const tex = new THREE.Data3DTexture(out, N, N, N); tex.format = THREE.RGFormat; tex.type = THREE.UnsignedByteType; tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true; return tex;
}

// ---- GLSL ---------------------------------------------------------------------------------------------------------------------
const lightDecl = (i, type) => `uniform vec3 uLCol${i}; uniform sampler2D tSh${i}; uniform vec4 uLSh${i};` +      // uLSh: shadow intensity (0 = no map), bias, texel x, texel y
  (type === 'd' ? ` uniform vec3 uLDir${i}; uniform mat4 uLMat${i};` : type === 's' ? ` uniform vec3 uLPos${i}; uniform vec3 uLDir${i}; uniform vec4 uLPar${i}; uniform mat4 uLMat${i};` : ` uniform vec3 uLPos${i}; uniform vec4 uLPar${i};`);
const shadowExpr = (i, type, p) => type === 'p'
  ? `(uLSh${i}.x > 0.0 ? mix(1.0, shadowCube(tSh${i}, ${p} - uLPos${i}, uLSh${i}.y, uLSh${i}.zw, uLPar${i}.z, uLPar${i}.w), uLSh${i}.x) : 1.0)`
  : `(uLSh${i}.x > 0.0 ? mix(1.0, shadow2D(tSh${i}, uLMat${i}, ${p}, uLSh${i}.y, uLSh${i}.zw), uLSh${i}.x) : 1.0)`;
// irradiance-like factor of a spot / point light at p (three's own formulas), without colour
const localAtt = (i, type) => type === 's'
  ? `smoothstep(uLPar${i}.z, uLPar${i}.w, dot(ld, uLDir${i})) * distAtt(d, uLPar${i}.x, uLPar${i}.y)`
  : `distAtt(d, uLPar${i}.x, uLPar${i}.y)`;

function marchGLSL(types, steps, lsteps, reference) {
  const dirs = types.map((t, i) => [t, i]).filter(x => x[0] === 'd'), locals = types.map((t, i) => [t, i]).filter(x => x[0] !== 'd');
  return /* glsl */`
#define STEPS ${steps}
#define LSTEPS ${lsteps}
#define PI 3.141592653589793
uniform sampler2D tDepth; uniform highp sampler3D tNoise;
uniform ivec2 uFull; uniform ivec3 uGrid;                  // full-res size; K, offset x, offset y of the marched pixel inside each KxK block
uniform vec4 uProj; uniform vec2 uProjZ; uniform vec3 uCamPos; uniform mat3 uCamRot;      // P[0], P[5], P[8], P[9]; P[10], P[14]
uniform vec4 uRand;                                         // march offset, equi-angular offset, shadow texel jitter x, y
uniform float uDensity, uHeightFalloff, uBaseHeight, uG, uMaxDist, uNoiseStrength, uSourceRadius, uSkip;
uniform vec3 uAlbedo, uAmbient, uNoiseFreq, uNoiseOffA, uNoiseOffB;
${types.map((t, i) => lightDecl(i, t)).join('\n')}
const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
float gTau[STEPS]; float gSig[STEPS]; float gDt;           // optical depth at the start of each march segment, its extinction, its length

float viewDist(float d) { return uProjZ.y / (d * 2.0 - 1.0 + uProjZ.x); }      // depth buffer value -> distance along the view axis, m
float unpackDepth(vec4 v) { return dot(v, vec4(0.99609375, 0.0038909912109375, 0.0000151991844177, 0.0000000596046448)); }      // three's unpackRGBAToDepth
float hg(float c) { float g2 = uG * uG, d = max(1.0 + g2 - 2.0 * uG * c, 1e-4); return (1.0 - g2) / (4.0 * PI * d * sqrt(d)); }
float fogDensity(vec3 p) {                                  // extinction, 1/m
  float h = exp(-uHeightFalloff * max(p.y - uBaseHeight, 0.0));
  if (uNoiseStrength > 0.0) {
    vec3 q = p * uNoiseFreq;
    float n = textureLod(tNoise, q + uNoiseOffA, 0.0).r * 0.62 + textureLod(tNoise, q * 2.63 + uNoiseOffB, 0.0).g * 0.38;
    h *= max(1.0 + uNoiseStrength * (n - 0.5) * 5.0, 0.0);
  }
  return uDensity * h;
}
float tauAt(float t) { int k = clamp(int(t / gDt), 0, STEPS - 1); return gTau[k] + gSig[k] * (t - float(k) * gDt); }
float distAtt(float d, float cutoff, float decay) {         // three's getDistanceAttenuation
  float f = 1.0 / max(decay == 2.0 ? d * d : pow(d, decay), 0.01);
  if (cutoff > 0.0) { float r = d / cutoff; r *= r; r = clamp(1.0 - r * r, 0.0, 1.0); f *= r * r; }
  return f;
}
float shadow2D(sampler2D map, mat4 m, vec3 p, float bias, vec2 texel) {      // three's getShadow without filtering: 1 = lit
  vec4 sc = m * vec4(p, 1.0); sc.xyz /= sc.w;
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
  return step(sc.z + bias, unpackDepth(textureLod(map, sc.xy + uRand.zw * texel, 0.0)));
}
float shadowOrtho(sampler2D map, vec3 sc, float bias, vec2 texel) {
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
  return step(sc.z + bias, unpackDepth(textureLod(map, sc.xy + uRand.zw * texel, 0.0)));
}
vec2 cubeToUV(vec3 v, float texelSizeY) {                   // three's layout of the six cube faces in one 4x2 texture
  vec3 absV = abs(v); float scaleToCube = 1.0 / max(absV.x, max(absV.y, absV.z)); absV *= scaleToCube;
  v *= scaleToCube * (1.0 - 2.0 * texelSizeY);
  vec2 planar = v.xy; float almostOne = 1.0 - 1.5 * texelSizeY;
  if (absV.z >= almostOne) { if (v.z > 0.0) planar.x = 4.0 - v.x; }
  else if (absV.x >= almostOne) { float signX = sign(v.x); planar.x = v.z * signX + 2.0 * signX; }
  else if (absV.y >= almostOne) { float signY = sign(v.y); planar.x = v.x + 2.0 * signY + 2.0; planar.y = v.z * signY - 2.0; }
  return vec2(0.125, 0.25) * planar + vec2(0.375, 0.75);
}
float shadowCube(sampler2D map, vec3 lv, float bias, vec2 texel, float near, float far) {      // three's getPointShadow without filtering
  float d = length(lv); if (d > far || d < near) return 1.0;
  return step((d - near) / (far - near) + bias, unpackDepth(textureLod(map, cubeToUV(lv / d, texel.y), 0.0)));
}
// part of the ray ro + t rd, 0 <= t <= tMax, inside the solid cone (apex, unit axis, cos of the half angle <= 90 deg). x >= y: none
vec2 coneInterval(vec3 ro, vec3 rd, vec3 apex, vec3 axis, float cosA, float tMax) {
  vec3 v = ro - apex; float c2 = cosA * cosA, dv = dot(rd, axis), vv = dot(v, axis);
  float A = dv * dv - c2, B = 2.0 * (vv * dv - c2 * dot(v, rd)), C = vv * vv - c2 * dot(v, v);
  if (abs(A) < 1e-6) A = A < 0.0 ? -1e-6 : 1e-6;
  float disc = B * B - 4.0 * A * C;
  if (disc < 0.0) { if (A < 0.0) return vec2(1.0, 0.0); disc = 0.0; }
  float sq = sqrt(disc), t1 = (-B - sq) / (2.0 * A), t2 = (-B + sq) / (2.0 * A);
  if (A < 0.0) {                                            // direction outside the cone's angles: inside between the roots, if that is the forward nappe
    if (vv - 0.5 * B / A * dv < 0.0) return vec2(1.0, 0.0);
    return vec2(max(t2, 0.0), min(t1, tMax));               // A < 0 makes t2 the smaller root
  }
  return dv > 0.0 ? vec2(max(t2, 0.0), tMax) : vec2(0.0, min(t1, tMax));
}
vec2 sphereClip(vec2 iv, vec3 ro, vec3 rd, vec3 c, float r) {
  vec3 v = ro - c; float b = dot(v, rd), h = b * b - dot(v, v) + r * r;
  if (h <= 0.0) return vec2(1.0, 0.0);
  h = sqrt(h); return vec2(max(iv.x, -b - h), min(iv.y, -b + h));
}

// rgb = in-scattered radiance, a = transmittance, for full-res pixel fp; dc picks the ordered-dither phase
vec4 marchPixel(ivec2 fp, ivec2 dc) {
  float depth = texelFetch(tDepth, fp, 0).x;
  vec2 ndc = (vec2(fp) + 0.5) / vec2(uFull) * 2.0 - 1.0;
  vec3 rv = uCamRot * vec3((ndc.x + uProj.z) / uProj.x, (ndc.y + uProj.w) / uProj.y, -1.0);
  float rl = length(rv); vec3 rd = rv / rl, ro = uCamPos;
  float tEnd = depth < 1.0 ? min(viewDist(depth) * rl, uMaxDist) : uMaxDist;
  float o1 = fract(BAYER[(dc.x & 3) + ((dc.y & 3) << 2)] / 16.0 + uRand.x);
  float o2 = fract(BAYER[((dc.y + 1) & 3) + (((dc.x + 2) & 3) << 2)] / 16.0 + uRand.y);
${dirs.map(([, i]) => `  float ph${i} = hg(dot(uLDir${i}, -rd)); vec3 sa${i} = (uLMat${i} * vec4(ro, 1.0)).xyz, sb${i} = (uLMat${i} * vec4(rd, 0.0)).xyz;      // orthographic: shadow coordinates are linear in t`).join('\n')}
  // uniform march: extinction, ambient glow and the directional lights. Each segment is integrated analytically (energy conserving).
  vec3 L = vec3(0.0); float tau = 0.0, T = 1.0; gDt = max(tEnd, 1e-4) / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    float t = (float(i) + o1) * gDt; vec3 p = ro + rd * t;
    float sig = fogDensity(p); gTau[i] = tau; gSig[i] = sig;
    vec3 S = uAmbient;
${dirs.map(([, i]) => `    S += uLCol${i} * (ph${i} * (uLSh${i}.x > 0.0 ? mix(1.0, shadowOrtho(tSh${i}, sa${i} + sb${i} * t, uLSh${i}.y, uLSh${i}.zw), uLSh${i}.x) : 1.0));`).join('\n')}
${reference ? locals.map(([t, i]) => `    { vec3 lv = p - uLPos${i}; float d = length(lv); vec3 ld = lv / max(d, 1e-5); float att = ${localAtt(i, t)};
      if (att > 0.0) S += uLCol${i} * (att * hg(dot(ld, -rd)) * ${shadowExpr(i, t, 'p')}); }`).join('\n') : ''}
    float segT = exp(-sig * gDt);
    L += S * (T * (1.0 - segT));                            // integral of T * sigma_s * S over the segment, divided by the albedo
    tau += sig * gDt; T *= segT;
  }
${reference ? '' : locals.map(([t, i]) => `  {                                                         // light ${i}: equi-angular samples along the lit part of the ray
    vec2 iv = ${t === 's' ? `coneInterval(ro, rd, uLPos${i}, uLDir${i}, uLPar${i}.z, tEnd)` : 'vec2(0.0, tEnd)'};
    if (uLPar${i}.x > 0.0) iv = sphereClip(iv, ro, rd, uLPos${i}, uLPar${i}.x);
    if (iv.y > iv.x + 1e-4) {
      float delta = dot(uLPos${i} - ro, rd), D = max(length(ro + rd * delta - uLPos${i}), uSourceRadius);
      float thA = atan(iv.x - delta, D), thB = atan(iv.y - delta, D), acc = 0.0;
      // upper bound of this light's in-scatter on this ray (inverse-square falloff): below the threshold it is skipped
      if (max(uLCol${i}.r, max(uLCol${i}.g, uLCol${i}.b)) * (thB - thA) > uSkip * D || uLPar${i}.y != 2.0)
      for (int j = 0; j < LSTEPS; j++) {
        float s = D * tan(mix(thA, thB, (float(j) + o2) / float(LSTEPS))), t = delta + s;
        vec3 p = ro + rd * t, lv = p - uLPos${i}; float d = length(lv); vec3 ld = lv / max(d, 1e-5);
        float att = ${localAtt(i, t)};
        if (att > 0.0) acc += att * (D * D + s * s) * fogDensity(p) * exp(-tauAt(t)) * hg(dot(ld, -rd)) * ${shadowExpr(i, t, 'p')};
      }
      L += uLCol${i} * (acc * (thB - thA) / (D * float(LSTEPS)));
    }
  }`).join('\n')}
  return vec4(L * uAlbedo, T);
}`;
}

const MARCH_MAIN = /* glsl */`
void main() {
  ivec2 lp = ivec2(gl_FragCoord.xy);
  gl_FragColor = marchPixel(min(lp * uGrid.x + uGrid.yz, uFull - 1), lp);
}`;

const RESOLVE_MAIN = /* glsl */`
uniform sampler2D tMarch; uniform ivec2 uLow; uniform vec2 uTapJit; uniform float uDepthTol; uniform int uDebug;
#ifndef EXACT_FALLBACK
uniform sampler2D tDepth; uniform ivec2 uFull; uniform ivec3 uGrid; uniform vec2 uProjZ;
float viewDist(float d) { return uProjZ.y / (d * 2.0 - 1.0 + uProjZ.x); }
#endif
void main() {
  ivec2 P = ivec2(gl_FragCoord.xy);
  float dP = texelFetch(tDepth, P, 0).x;
  // A planar surface is exactly linear in depth-buffer units across the screen, so neighbours are judged against this pixel's own plane.
  float dl = texelFetch(tDepth, max(P - ivec2(1, 0), ivec2(0)), 0).x, dr = texelFetch(tDepth, min(P + ivec2(1, 0), uFull - 1), 0).x;
  float db = texelFetch(tDepth, max(P - ivec2(0, 1), ivec2(0)), 0).x, dt = texelFetch(tDepth, min(P + ivec2(0, 1), uFull - 1), 0).x;
  float gx = abs(dr - dP) < abs(dP - dl) ? dr - dP : dP - dl, gy = abs(dt - dP) < abs(dP - db) ? dt - dP : dP - db;
  float kRel = 2.0 * viewDist(dP) / abs(uProjZ.y) / uDepthTol;      // depth-buffer difference -> relative view-depth difference / tolerance
  vec2 c = (vec2(P - uGrid.yz)) / float(uGrid.x) + uTapJit - 0.5;
  ivec2 b = ivec2(floor(c)) - 1;
  vec4 acc = vec4(0.0); float wsum = 0.0;
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    ivec2 q = clamp(b + ivec2(i, j), ivec2(0), uLow - 1), fq = min(q * uGrid.x + uGrid.yz, uFull - 1);
    vec2 o = vec2(fq - P);
    float e = (texelFetch(tDepth, fq, 0).x - (dP + gx * o.x + gy * o.y)) * kRel;
    float w = exp(-min(e * e, 30.0));
    acc += w * texelFetch(tMarch, q, 0); wsum += w;
  }
  vec4 r; bool exact = false;
#ifdef EXACT_FALLBACK
  if (wsum < 0.6) { r = marchPixel(P, P); exact = true; } else
#endif
  r = acc / wsum;
  if (uDebug == 1) r.a = 0.0; else if (uDebug == 2) r = vec4(vec3(r.a), 0.0); else if (uDebug == 3) r = vec4(exact ? 1.0 : 0.0, wsum / 16.0, 0.0, 0.0);
  gl_FragColor = r;
}`;

const _v = new THREE.Vector3(), _t = new THREE.Vector3();
const typeOf = l => (l.isDirectionalLight ? 'd' : l.isSpotLight ? 's' : l.isPointLight ? 'p' : null);
const setRGB = (v, c) => (typeof c === 'number' ? v.set(c, c, c) : c.isColor ? v.set(c.r, c.g, c.b) : v.set(c[0], c[1], c[2]));      // number, [r,g,b] or THREE.Color

export class VolumetricFog {
  constructor(engine, opts = {}) {
    this.engine = engine;
    this.params = { enabled: true, density: 0.02, albedo: 0.92, anisotropy: 0.5, heightFalloff: 0.05, baseHeight: 0, ambient: [0.002, 0.003, 0.0045],
      noiseScale: 0.2, noiseAspect: 1.7, noiseStrength: 0.7, wind: [0.14, 0.012, 0.05], steps: 8, lightSteps: 0, maxDistance: 160, resolutionScale: 1,
      depthTolerance: 0.01, sourceRadius: 0.1, threshold: 1e-4, reference: false, debug: 0, ...opts };
    this.lights = []; this.time = 0; this._timeSet = false; this._key = '';
    this.noise = makeNoiseVolume(64, opts.seed ?? 20491);
    this._white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this._white.needsUpdate = true;
    const U = v => ({ value: v });
    this.uniforms = { tDepth: U(null), tNoise: U(this.noise), tMarch: U(null), uFull: U(new THREE.Vector2()), uLow: U(new THREE.Vector2()), uGrid: U(new THREE.Vector3(1, 0, 0)),
      uProj: U(new THREE.Vector4()), uProjZ: U(new THREE.Vector2()), uCamPos: U(new THREE.Vector3()), uCamRot: U(new THREE.Matrix3()), uRand: U(new THREE.Vector4()), uTapJit: U(new THREE.Vector2()),
      uDensity: U(0), uHeightFalloff: U(0), uBaseHeight: U(0), uG: U(0), uMaxDist: U(100), uNoiseStrength: U(0), uNoiseFreq: U(new THREE.Vector3()), uSourceRadius: U(0.1), uSkip: U(0), uDepthTol: U(0.01), uDebug: U(0),
      uAlbedo: U(new THREE.Vector3(1, 1, 1)), uAmbient: U(new THREE.Vector3()), uNoiseOffA: U(new THREE.Vector3()), uNoiseOffB: U(new THREE.Vector3()) };
    for (let i = 0; i < MAX_VOLUMETRIC_LIGHTS; i++) Object.assign(this.uniforms, { ['uLCol' + i]: U(new THREE.Vector3()), ['uLPos' + i]: U(new THREE.Vector3()), ['uLDir' + i]: U(new THREE.Vector3(0, -1, 0)),
      ['uLPar' + i]: U(new THREE.Vector4()), ['uLMat' + i]: U(new THREE.Matrix4()), ['tSh' + i]: U(this._white), ['uLSh' + i]: U(new THREE.Vector4()) });
    this.marchQuad = new FullScreenQuad(null); this.resolveQuad = new FullScreenQuad(null); this.rtMarch = null; this.rtOut = null;
    engine.volumetric = this;
  }

  /** Register a light whose beam should be visible in the haze. scale multiplies its in-scatter only (1 = physical). Returns the entry. */
  addLight(light, { scale = 1, shadows = true } = {}) {
    const type = typeOf(light);
    if (!type) { console.warn('VolumetricFog.addLight: unsupported light', light); return null; }
    if (this.lights.length >= MAX_VOLUMETRIC_LIGHTS) { console.warn(`VolumetricFog: only ${MAX_VOLUMETRIC_LIGHTS} lights are compiled in; ignoring`, light.name); return null; }
    const e = { light, scale, shadows, type }; this.lights.push(e); return e;
  }
  removeLight(light) { this.lights = this.lights.filter(e => e.light !== light); }

  /** Set the time (seconds) that drives the drift of the noise. A pure function of t. */
  update(t) { this.time = t; this._timeSet = true; }

  _build(K) {
    const p = this.params, types = this.lights.map(e => e.type), steps = Math.max(1, Math.round(p.steps)), lsteps = Math.max(1, Math.round(p.lightSteps || Math.ceil(steps / 2)));
    const key = [types.join(''), steps, lsteps, !!p.reference, K > 1].join('|');
    if (key === this._key) return; this._key = key;
    const march = marchGLSL(types, steps, lsteps, !!p.reference);
    const mk = frag => new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.marchQuad.material?.dispose(); this.resolveQuad.material?.dispose();
    this.marchQuad.material = mk(march + MARCH_MAIN);
    this.resolveQuad.material = mk(K > 1 ? '#define EXACT_FALLBACK\n' + march + RESOLVE_MAIN : RESOLVE_MAIN);
  }

  _size(w, h, K) {
    const lw = Math.ceil(w / K), lh = Math.ceil(h / K);
    const mk = (x, y, filter) => new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: filter, magFilter: filter, depthBuffer: false, stencilBuffer: false });
    if (!this.rtOut || this.rtOut.width !== w || this.rtOut.height !== h) { this.rtOut?.dispose(); this.rtOut = mk(w, h, THREE.LinearFilter); }
    if (!this.rtMarch || this.rtMarch.width !== lw || this.rtMarch.height !== lh) { this.rtMarch?.dispose(); this.rtMarch = mk(lw, lh, THREE.NearestFilter); }
    this.uniforms.uFull.value.set(w, h); this.uniforms.uLow.value.set(lw, lh);
  }

  /** Called by the engine after each sub-frame's scene render. */
  render(renderer, ctx) {
    const p = this.params; if (!p.enabled) return null;
    const u = this.uniforms, cam = ctx.engine.camera, depth = ctx.depthTexture, w = depth.image.width, h = depth.image.height;
    const K = Math.min(4, Math.max(1, Math.round(1 / p.resolutionScale)));
    this._build(K); this._size(w, h, K);
    // camera of this sub-frame (already sheared and jittered by the engine)
    const P = cam.projectionMatrix.elements;
    u.uProj.value.set(P[0], P[5], P[8], P[9]); u.uProjZ.value.set(P[10], P[14]);
    u.uCamPos.value.setFromMatrixPosition(cam.matrixWorld); u.uCamRot.value.setFromMatrix4(cam.matrixWorld);
    u.tDepth.value = depth; u.tMarch.value = this.rtMarch.texture;
    // jitter: dims 8-11 belong to this module
    const a = (ctx.sample + ctx.frame * 7) % (K * K);      // which pixel of each KxK block is marched: every alignment gets the same number of sub-frames
    u.uGrid.value.set(K, a % K, Math.floor(a / K));
    u.uRand.value.set(ctx.rand(8), ctx.rand(9), ctx.rand(10) - 0.5, ctx.rand(11) - 0.5);
    u.uTapJit.value.set(ctx.rand(10), ctx.rand(11));
    // medium
    const t = this._timeSet ? this.time : ctx.ts, al = p.albedo, fr = x => x - Math.floor(x), nf = p.noiseScale / 4, nfy = nf * p.noiseAspect, W = p.wind;
    u.uDensity.value = p.density; u.uHeightFalloff.value = p.heightFalloff; u.uBaseHeight.value = p.baseHeight; u.uG.value = Math.max(-0.95, Math.min(0.95, p.anisotropy));
    u.uMaxDist.value = p.maxDistance; u.uNoiseStrength.value = p.noiseStrength; u.uNoiseFreq.value.set(nf, nfy, nf); u.uSourceRadius.value = p.sourceRadius; u.uDepthTol.value = p.depthTolerance; u.uDebug.value = p.debug | 0;
    setRGB(u.uAlbedo.value, al); setRGB(u.uAmbient.value, p.ambient);
    const g = Math.abs(u.uG.value), phMax = (1 + g) / (4 * Math.PI * (1 - g) * (1 - g)), sMax = p.density * (1 + 2.5 * p.noiseStrength) * Math.max(u.uAlbedo.value.x, u.uAlbedo.value.y, u.uAlbedo.value.z);
    u.uSkip.value = p.threshold / Math.max(phMax * sMax, 1e-9);
    u.uNoiseOffA.value.set(fr(-W[0] * t * nf), fr(-W[1] * t * nfy), fr(-W[2] * t * nf));
    const nf2 = nf * 2.63;      // the finer octave drifts faster and slightly sideways, so the pattern evolves instead of sliding rigidly
    u.uNoiseOffB.value.set(fr(0.37 - (W[0] * 1.7 + 0.03) * t * nf2), fr(0.71 - (W[1] * 1.7 + 0.012) * t * nfy * 2.63), fr(0.13 - (W[2] * 1.7 - 0.02) * t * nf2));
    // lights, read after the scene render so jittered positions and fresh shadow matrices are picked up
    const packed = renderer.shadowMap.enabled && renderer.shadowMap.type !== THREE.VSMShadowMap;
    this.lights.forEach((e, i) => {
      const l = e.light, sh = l.shadow, k = l.visible ? l.intensity * e.scale : 0;
      u['uLCol' + i].value.set(l.color.r * k, l.color.g * k, l.color.b * k);
      _v.setFromMatrixPosition(l.matrixWorld); u['uLPos' + i].value.copy(_v);
      if (e.type !== 'p') u['uLDir' + i].value.copy(_t.setFromMatrixPosition(l.target.matrixWorld).sub(_v).normalize());
      const map = packed && e.shadows && l.castShadow && sh && sh.map ? sh.map : null;      // no map on the very first sub-frame of a light: unshadowed
      u['tSh' + i].value = map ? map.texture : this._white;
      u['uLSh' + i].value.set(map ? (sh.intensity ?? 1) : 0, sh ? sh.bias : 0, map ? 1 / map.width : 1, map ? 1 / map.height : 1);
      if (e.type === 's') u['uLPar' + i].value.set(l.distance, l.decay, Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)));
      else if (e.type === 'p') u['uLPar' + i].value.set(l.distance, l.decay, sh ? sh.camera.near : 0.5, sh ? sh.camera.far : 500);
      if (e.type !== 'p' && sh) u['uLMat' + i].value.copy(sh.matrix);
    });
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(this.rtMarch); this.marchQuad.render(renderer);
    renderer.setRenderTarget(this.rtOut); this.resolveQuad.render(renderer);
    renderer.setRenderTarget(prev); renderer.autoClear = ac;
    return this.rtOut.texture;
  }

  dispose() { this.rtMarch?.dispose(); this.rtOut?.dispose(); this.noise.dispose(); this._white.dispose(); this.marchQuad.material?.dispose(); this.resolveQuad.material?.dispose(); if (this.engine.volumetric === this) this.engine.volumetric = null; }
}
