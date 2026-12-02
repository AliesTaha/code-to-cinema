// cloudfog.js: weather for a night exterior. The haze of src/fx/volumetric.js (same contract with the Engine, same march, same depth-aware resolve,
//   same light maths) with what an exterior needs and a hall does not:
//   * a cloud layer: above an uneven cloud base the density rises to something opaque, so a tower's top dissolves in it and a beam ends as a glow on its underside
//   * glow: unlit haze is not one colour everywhere. Over the lamps of a site the air near the ground is warm, and so is the underside of the cloud above it
//     (this stands in for multiple scattering); one more blob, `flash`, is sheet lightning inside the far cloud
//   * collimated lights: `near` (m) cuts a spot light's cone short of its apex, so a searchlight is a cone whose apex lies far behind its lamp and its beam is
//     already as wide as the mirror where it leaves it; then the beam fades as 1 / distance along its length, as a real one does
//   * `extinct`: a light is dimmed by the haze and cloud between its lamp and each point (analytic, along the vertical profile), so a beam dies inside the cloud
//   * up to 12 lights; only lights added with shadows: true carry a shadow sampler (at most 3)
//   * patches: where a beam enters the cloud its light is scattered many times over and the underside glows round the point of entry (params.patches)
//   * late: a scene of additive things that are IN the air (rain streaks: createRainStreaks, at the foot of this file). It is drawn into the haze's own output after the resolve,
//     so those things are not dimmed by the air that lies behind them (which is what happens to anything additive drawn into the scene itself)
//
//   import { CloudFog } from '/src/fx/cloudfog.js';
//   const fog = new CloudFog(engine, { density: 0.0028, cloud: { base: 170, ramp: 70, density: 0.03 }, glow: { centre: [0, 0], low: [0.02, 0.011, 0.004] } });
//   engine.volumetric = fog;                                   // the constructor does NOT install itself (the film has its own haze): the film switches per shot
//   fog.addLight(searchlight, { scale: 1, near: 36, extinct: true });      // THREE.SpotLight, PointLight or DirectionalLight
//   fog.update(t);                                             // per sub-frame: drift of the noise. params.flash.level may be animated at any time
//
// Contract with the Engine: render(renderer, ctx) -> texture, rgb = in-scattered radiance (linear HDR), a = transmittance of the scene behind.
// params (all live; steps, lightSteps, resolutionScale and switching cloud / glow on or off recompile or resize):
//   density 1/m at and below baseHeight; heightFalloff 1/m (density * exp(-heightFalloff * (y - baseHeight)) above it); albedo; anisotropy (Henyey-Greenstein g);
//   ambient [r,g,b] radiance of opaque unlit haze far from every glow; noiseScale 1/m, noiseStrength, noiseAspect, wind [x,y,z] m/s (the haze's wisps);
//   steps (uniform march steps per sub-frame, 12), lightSteps (equi-angular samples per spot / point light, 0 = steps / 2), maxDistance m, resolutionScale 1 | 0.5 | 0.33 | 0.25
//   cloud  { base: m (height of the cloud base), ramp: m (over which the density rises), density: 1/m inside, wave: m (how far the base moves up and down),
//            scale: m (size of those undulations), billow: 0..1 (unevenness inside), billowScale: m, wind: [x, z] m/s,
//            belly: 0..1 (smaller pouches hanging from the base, as a share of wave; 0 = none), bellyScale: m (90) } or null
//   glow   { centre: [x, z] world; low: [r,g,b] radiance of opaque haze at the ground over the centre, lowRadius m, lowHeight m (e-folding upwards);
//            under: [r,g,b] radiance of the cloud's underside over the centre, underRadius m, underDepth m (e-folding into the cloud),
//            lumps: 0..1.5 how unevenly the underside is lit (0: evenly; it follows the cloud's billows), lumps2: the same for a finer raggedness laid on
//            those shapes (0), lumpScale2: m (its size, 60) } or null
//   flash  { centre: [x,y,z] world, radius m, color [r,g,b], level } (level 0 = off; needs glow)
//   patches [{ origin: [x,y,z] world (the lamp), dir: [x,y,z] unit (the beam), color: [r,g,b] radiance of opaque cloud on the axis at the cloud base }, ...] (at most 4;
//            origin, dir and color are live, the number of them recompiles), patchRadius m (26: e-folding from the axis), patchDepth m (50: e-folding into the cloud). Needs glow and cloud.
//   late   THREE.Scene, empty by default: meshes added to it are drawn with the Engine's camera into the output (rgb = in-scatter, a = transmittance) after the
//          resolve. They must blend additively in rgb and leave alpha alone, and test depth themselves against ctx.depthTexture (the target has no depth buffer).
//   onLate (renderer, ctx, fog) => {}: called every sub-frame just before `late` is drawn (set the meshes' per-sub-frame uniforms there)
// addLight(light, { scale, shadows, near, extinct }) -> entry (scale, near, extinct may be animated; shadows is fixed when the light is added)
// ctx.rand dims used: 8, 9, 10, 11 (the same as volumetric.js: only one haze module draws a frame).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { makeNoiseVolume } from '/src/fx/volumetric.js';
import { createLightRig, ATMOS_LIGHTS_GLSL } from '/src/fx/atmos.js';

export const MAX_CLOUDFOG_LIGHTS = 12, MAX_CLOUDFOG_SHADOWS = 3, MAX_CLOUDFOG_PATCHES = 4;
const VERT = /* glsl */`void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const lightDecl = (i, L) => `uniform vec3 uLCol${i}; uniform vec4 uLExt${i};` + (L.sh ? ` uniform sampler2D tSh${i}; uniform vec4 uLSh${i};` : '') +
  (L.type === 'd' ? ` uniform vec3 uLDir${i};` + (L.sh ? ` uniform mat4 uLMat${i};` : '') : L.type === 's' ? ` uniform vec3 uLPos${i}; uniform vec3 uLDir${i}; uniform vec4 uLPar${i};` + (L.sh ? ` uniform mat4 uLMat${i};` : '') : ` uniform vec3 uLPos${i}; uniform vec4 uLPar${i};`);
const shadowExpr = (i, L, p) => !L.sh ? '1.0' : L.type === 'p'
  ? `(uLSh${i}.x > 0.0 ? mix(1.0, shadowCube(tSh${i}, ${p} - uLPos${i}, uLSh${i}.y, uLSh${i}.zw, uLPar${i}.z, uLPar${i}.w), uLSh${i}.x) : 1.0)`
  : `(uLSh${i}.x > 0.0 ? mix(1.0, shadow2D(tSh${i}, uLMat${i}, ${p}, uLSh${i}.y, uLSh${i}.zw), uLSh${i}.x) : 1.0)`;
const localAtt = (i, L) => L.type === 's'
  ? `smoothstep(uLPar${i}.z, uLPar${i}.w, dot(ld, uLDir${i})) * distAtt(d, uLPar${i}.x, uLPar${i}.y)`
  : `distAtt(d, uLPar${i}.x, uLPar${i}.y)`;

function marchGLSL(Ls, steps, lsteps, cloud, glow, patches = 0) {
  const dirs = Ls.map((L, i) => [L, i]).filter(x => x[0].type === 'd'), locals = Ls.map((L, i) => [L, i]).filter(x => x[0].type !== 'd');
  return /* glsl */`
#define STEPS ${steps}
#define LSTEPS ${lsteps}
${cloud ? '#define CLOUD' : ''}
${glow ? '#define GLOW' : ''}
#define PATCHES ${patches}
#define PI 3.141592653589793
uniform sampler2D tDepth; uniform highp sampler3D tNoise;
uniform ivec2 uFull; uniform ivec3 uGrid;
uniform vec4 uProj; uniform vec2 uProjZ; uniform vec3 uCamPos; uniform mat3 uCamRot;
uniform vec4 uRand;
uniform float uDensity, uHeightFalloff, uBaseHeight, uG, uMaxDist, uNoiseStrength, uSourceRadius, uSkip;
uniform vec3 uAlbedo, uAmbient, uNoiseFreq, uNoiseOffA, uNoiseOffB;
uniform vec4 uCloud, uCloudB, uCloudC;   // base height, ramp, density, wave | 1 / scale, billow, 1 / billowScale, lumps (how uneven the underside's glow is) | 1 / bellyScale, belly, 1 / lumpScale2, lumps2
uniform vec3 uCloudOffA, uCloudOffB, uCloudOffC;
uniform vec4 uGlowLow, uGlowUnder;       // rgb, 1 / radius^2
uniform vec4 uGlowPar;                   // 1 / lowHeight, 1 / underDepth, centre x, centre z
uniform vec4 uFlashC; uniform vec3 uFlashCol;      // centre, 1 / radius^2; colour * level
#if PATCHES > 0
uniform vec3 uPatchO[PATCHES], uPatchD[PATCHES], uPatchC[PATCHES]; uniform vec2 uPatchPar;      // lamp, beam direction, colour; 1 / radius^2, 1 / depth
#endif
${Ls.map((L, i) => lightDecl(i, L)).join('\n')}
const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
float gTau[STEPS]; float gSig[STEPS]; float gDt;

float viewDist(float d) { return uProjZ.y / (d * 2.0 - 1.0 + uProjZ.x); }
float unpackDepth(vec4 v) { return dot(v, vec4(0.99609375, 0.0038909912109375, 0.0000151991844177, 0.0000000596046448)); }
float hg(float c) { float g2 = uG * uG, d = max(1.0 + g2 - 2.0 * uG * c, 1e-4); return (1.0 - g2) / (4.0 * PI * d * sqrt(d)); }
float cloudBase(vec3 p) {
#ifdef CLOUD
  float w = textureLod(tNoise, vec3(p.x, 0.37, p.z) * uCloudB.x + uCloudOffA, 0.0).r - 0.5;
  if (uCloudC.y > 0.0) w += uCloudC.y * (textureLod(tNoise, vec3(p.z, 0.81, p.x) * uCloudC.x + uCloudOffC, 0.0).g - 0.5);      // bellies: smaller pouches that hang from the base
  return uCloud.x + uCloud.w * w * 4.0;
#else
  return 1e9;
#endif
}
float fogDensity(vec3 p) {                                  // extinction, 1/m
  float h = uDensity * exp(-uHeightFalloff * max(p.y - uBaseHeight, 0.0));
  if (uNoiseStrength > 0.0) {
    vec3 q = p * uNoiseFreq;
    float n = textureLod(tNoise, q + uNoiseOffA, 0.0).r * 0.62 + textureLod(tNoise, q * 2.63 + uNoiseOffB, 0.0).g * 0.38;
    h *= max(1.0 + uNoiseStrength * (n - 0.5) * 5.0, 0.0);
  }
#ifdef CLOUD
  float c = clamp((p.y - cloudBase(p)) / uCloud.y, 0.0, 1.0);
  if (c > 0.0) { float b = textureLod(tNoise, p * uCloudB.z + uCloudOffB, 0.0).g; h += uCloud.z * c * c * (3.0 - 2.0 * c) * max(1.0 + uCloudB.y * (b - 0.5) * 4.0, 0.05); }
#endif
  return h;
}
vec3 ambientAt(vec3 p) {                                    // radiance of opaque unlit haze here
  vec3 a = uAmbient;
#ifdef GLOW
  vec2 d = p.xz - uGlowPar.zw; float r2 = dot(d, d);
  a += uGlowLow.rgb * (exp(-r2 * uGlowLow.w) * exp(-max(p.y, 0.0) * uGlowPar.x));
  float cb = cloudBase(p);                                  // where the base hangs lower it is nearer the lamps: brighter
  float lump = 1.0;                                         // the underside is lumpy: some of it catches the light, some hangs in its own shade
  if (uCloudB.w > 0.0) { float l = uCloudB.w * (textureLod(tNoise, p * uCloudB.z + uCloudOffB, 0.0).g - 0.5);
    if (uCloudC.w > 0.0) l += uCloudC.w * (textureLod(tNoise, p.zxy * uCloudC.z + uCloudOffC.yzx, 0.0).r - 0.5);      // and a finer raggedness on the large shapes
    lump = clamp(1.0 + l * 6.0, 0.12, 2.6); }
  a += uGlowUnder.rgb * (exp(-r2 * uGlowUnder.w) * exp(-max(p.y - cb, 0.0) * uGlowPar.y) * clamp(1.0 + (uCloud.x - cb) / max(uCloud.w, 1.0) * 0.55, 0.25, 2.5) * lump);
  vec3 f = p - uFlashC.xyz; a += uFlashCol * exp(-dot(f, f) * uFlashC.w);
#if PATCHES > 0
  float into = p.y - cb;                                    // metres above the cloud base: a beam that enters the cloud lights it round its axis, most just inside
  if (into > -30.0) { float pw = smoothstep(-30.0, 4.0, into) * exp(-max(into, 0.0) * uPatchPar.y) * (0.45 + 0.55 * lump);
    for (int i = 0; i < PATCHES; i++) { vec3 q = p - uPatchO[i]; float s = dot(q, uPatchD[i]); a += uPatchC[i] * (pw * exp(-max(dot(q, q) - s * s, 0.0) * uPatchPar.x)); } }
#endif
#endif
  return a;
}
// optical depth between two points along the vertical profile (no noise): what dims a beam on its way from the lamp
float colHaze(float y) { float h = y - uBaseHeight; if (h <= 0.0) return h; return uHeightFalloff > 1e-6 ? (1.0 - exp(-uHeightFalloff * h)) / uHeightFalloff : h; }
float colCloud(float y) { float h = (y - uCloud.x) / uCloud.y; if (h <= 0.0) return 0.0; if (h >= 1.0) return uCloud.y * (h - 0.5); return uCloud.y * h * h * h * (1.0 - 0.5 * h); }
float tauProfile(vec3 a, vec3 b) {
  float len = distance(a, b), dy = b.y - a.y, hz, cl = 0.0;
  if (abs(dy) < 0.5) { float ym = 0.5 * (a.y + b.y); hz = exp(-uHeightFalloff * max(ym - uBaseHeight, 0.0)) * len;
#ifdef CLOUD
    float c = clamp((ym - uCloud.x) / uCloud.y, 0.0, 1.0); cl = c * c * (3.0 - 2.0 * c) * len;
#endif
  } else { float k = len / abs(dy); hz = abs(colHaze(b.y) - colHaze(a.y)) * k;
#ifdef CLOUD
    cl = abs(colCloud(b.y) - colCloud(a.y)) * k;
#endif
  }
  return uDensity * hz + uCloud.z * cl;
}
float tauAt(float t) { int k = clamp(int(t / gDt), 0, STEPS - 1); return gTau[k] + gSig[k] * (t - float(k) * gDt); }
float distAtt(float d, float cutoff, float decay) {
  float f = 1.0 / max(decay == 2.0 ? d * d : pow(d, decay), 0.01);
  if (cutoff > 0.0) { float r = d / cutoff; r *= r; r = clamp(1.0 - r * r, 0.0, 1.0); f *= r * r; }
  return f;
}
float shadow2D(sampler2D map, mat4 m, vec3 p, float bias, vec2 texel) {
  vec4 sc = m * vec4(p, 1.0); sc.xyz /= sc.w;
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
  return step(sc.z + bias, unpackDepth(textureLod(map, sc.xy + uRand.zw * texel, 0.0)));
}
float shadowOrtho(sampler2D map, vec3 sc, float bias, vec2 texel) {
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
  return step(sc.z + bias, unpackDepth(textureLod(map, sc.xy + uRand.zw * texel, 0.0)));
}
vec2 cubeToUV(vec3 v, float texelSizeY) {
  vec3 absV = abs(v); float scaleToCube = 1.0 / max(absV.x, max(absV.y, absV.z)); absV *= scaleToCube;
  v *= scaleToCube * (1.0 - 2.0 * texelSizeY);
  vec2 planar = v.xy; float almostOne = 1.0 - 1.5 * texelSizeY;
  if (absV.z >= almostOne) { if (v.z > 0.0) planar.x = 4.0 - v.x; }
  else if (absV.x >= almostOne) { float signX = sign(v.x); planar.x = v.z * signX + 2.0 * signX; }
  else if (absV.y >= almostOne) { float signY = sign(v.y); planar.x = v.x + 2.0 * signY + 2.0; planar.y = v.z * signY - 2.0; }
  return vec2(0.125, 0.25) * planar + vec2(0.375, 0.75);
}
float shadowCube(sampler2D map, vec3 lv, float bias, vec2 texel, float near, float far) {
  float d = length(lv); if (d > far || d < near) return 1.0;
  return step((d - near) / (far - near) + bias, unpackDepth(textureLod(map, cubeToUV(lv / d, texel.y), 0.0)));
}
vec2 coneInterval(vec3 ro, vec3 rd, vec3 apex, vec3 axis, float cosA, float tMax) {
  vec3 v = ro - apex; float c2 = cosA * cosA, dv = dot(rd, axis), vv = dot(v, axis);
  float A = dv * dv - c2, B = 2.0 * (vv * dv - c2 * dot(v, rd)), C = vv * vv - c2 * dot(v, v);
  if (abs(A) < 1e-6) A = A < 0.0 ? -1e-6 : 1e-6;
  float disc = B * B - 4.0 * A * C;
  if (disc < 0.0) { if (A < 0.0) return vec2(1.0, 0.0); disc = 0.0; }
  float sq = sqrt(disc), t1 = (-B - sq) / (2.0 * A), t2 = (-B + sq) / (2.0 * A);
  if (A < 0.0) {
    if (vv - 0.5 * B / A * dv < 0.0) return vec2(1.0, 0.0);
    return vec2(max(t2, 0.0), min(t1, tMax));
  }
  return dv > 0.0 ? vec2(max(t2, 0.0), tMax) : vec2(0.0, min(t1, tMax));
}
vec2 nearClip(vec2 iv, vec3 ro, vec3 rd, vec3 apex, vec3 axis, float near) {      // keep the part of the ray at least near metres down the axis
  if (near <= 0.0) return iv; float dv = dot(rd, axis), vv = dot(ro - apex, axis);
  if (abs(dv) < 1e-6) return vv >= near ? iv : vec2(1.0, 0.0);
  float t0 = (near - vv) / dv; return dv > 0.0 ? vec2(max(iv.x, t0), iv.y) : vec2(iv.x, min(iv.y, t0));
}
vec2 sphereClip(vec2 iv, vec3 ro, vec3 rd, vec3 c, float r) {
  vec3 v = ro - c; float b = dot(v, rd), h = b * b - dot(v, v) + r * r;
  if (h <= 0.0) return vec2(1.0, 0.0);
  h = sqrt(h); return vec2(max(iv.x, -b - h), min(iv.y, -b + h));
}

vec4 marchPixel(ivec2 fp, ivec2 dc) {
  float depth = texelFetch(tDepth, fp, 0).x;
  vec2 ndc = (vec2(fp) + 0.5) / vec2(uFull) * 2.0 - 1.0;
  vec3 rv = uCamRot * vec3((ndc.x + uProj.z) / uProj.x, (ndc.y + uProj.w) / uProj.y, -1.0);
  float rl = length(rv); vec3 rd = rv / rl, ro = uCamPos;
  float tEnd = depth < 1.0 ? min(viewDist(depth) * rl, uMaxDist) : uMaxDist;
  float o1 = fract(BAYER[(dc.x & 3) + ((dc.y & 3) << 2)] / 16.0 + uRand.x);
  float o2 = fract(BAYER[((dc.y + 1) & 3) + (((dc.x + 2) & 3) << 2)] / 16.0 + uRand.y);
${dirs.map(([L, i]) => `  float ph${i} = hg(dot(uLDir${i}, -rd));` + (L.sh ? ` vec3 sa${i} = (uLMat${i} * vec4(ro, 1.0)).xyz, sb${i} = (uLMat${i} * vec4(rd, 0.0)).xyz;` : '')).join('\n')}
  vec3 L = vec3(0.0); float tau = 0.0, T = 1.0; gDt = max(tEnd, 1e-4) / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    float t = (float(i) + o1) * gDt; vec3 p = ro + rd * t;
    float sig = fogDensity(p); gTau[i] = tau; gSig[i] = sig;
    vec3 S = ambientAt(p);
${dirs.map(([Lt, i]) => `    S += uLCol${i} * (ph${i} * ${Lt.sh ? `(uLSh${i}.x > 0.0 ? mix(1.0, shadowOrtho(tSh${i}, sa${i} + sb${i} * t, uLSh${i}.y, uLSh${i}.zw), uLSh${i}.x) : 1.0)` : '1.0'});`).join('\n')}
    float segT = exp(-sig * gDt);
    L += S * (T * (1.0 - segT));
    tau += sig * gDt; T *= segT;
  }
${locals.map(([Lt, i]) => `  {                                                         // light ${i}
    vec2 iv = ${Lt.type === 's' ? `nearClip(coneInterval(ro, rd, uLPos${i}, uLDir${i}, uLPar${i}.z, tEnd), ro, rd, uLPos${i}, uLDir${i}, uLExt${i}.x)` : 'vec2(0.0, tEnd)'};
    if (uLPar${i}.x > 0.0) iv = sphereClip(iv, ro, rd, uLPos${i}, uLPar${i}.x);
    if (iv.y > iv.x + 1e-4) {
      float delta = dot(uLPos${i} - ro, rd), D = max(length(ro + rd * delta - uLPos${i}), uSourceRadius);
      float thA = atan(iv.x - delta, D), thB = atan(iv.y - delta, D), acc = 0.0;
      if (max(uLCol${i}.r, max(uLCol${i}.g, uLCol${i}.b)) * (thB - thA) > uSkip * D || uLPar${i}.y != 2.0)
      for (int j = 0; j < LSTEPS; j++) {
        float s = D * tan(mix(thA, thB, (float(j) + o2) / float(LSTEPS))), t = delta + s;
        vec3 p = ro + rd * t, lv = p - uLPos${i}; float d = length(lv); vec3 ld = lv / max(d, 1e-5);
        float att = ${localAtt(i, Lt)};
        if (att > 0.0) { if (uLExt${i}.y > 0.5) att *= exp(-tauProfile(uLPos${i} + ld * uLExt${i}.x, p));
          acc += att * (D * D + s * s) * fogDensity(p) * exp(-tauAt(t)) * hg(dot(ld, -rd)) * ${shadowExpr(i, Lt, 'p')}; }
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
  float dl = texelFetch(tDepth, max(P - ivec2(1, 0), ivec2(0)), 0).x, dr = texelFetch(tDepth, min(P + ivec2(1, 0), uFull - 1), 0).x;
  float db = texelFetch(tDepth, max(P - ivec2(0, 1), ivec2(0)), 0).x, dt = texelFetch(tDepth, min(P + ivec2(0, 1), uFull - 1), 0).x;
  float gx = abs(dr - dP) < abs(dP - dl) ? dr - dP : dP - dl, gy = abs(dt - dP) < abs(dP - db) ? dt - dP : dP - db;
  float kRel = 2.0 * viewDist(dP) / abs(uProjZ.y) / uDepthTol;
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
const setRGB = (v, c) => (typeof c === 'number' ? v.set(c, c, c) : c.isColor ? v.set(c.r, c.g, c.b) : v.set(c[0], c[1], c[2]));

export class CloudFog {
  constructor(engine, opts = {}) {
    this.engine = engine;
    this.params = { enabled: true, density: 0.003, albedo: 0.92, anisotropy: 0.6, heightFalloff: 0.004, baseHeight: 0, ambient: [0.002, 0.003, 0.0045],
      noiseScale: 0.03, noiseAspect: 1.7, noiseStrength: 0.5, wind: [1.4, 0.0, 0.5], steps: 12, lightSteps: 0, maxDistance: 760, resolutionScale: 0.5,
      depthTolerance: 0.01, sourceRadius: 0.1, threshold: 1e-4, debug: 0, cloud: null, glow: null, flash: null, patches: null, patchRadius: 26, patchDepth: 50, ...opts };
    if (this.params.cloud) this.params.cloud = { base: 170, ramp: 70, density: 0.03, wave: 20, scale: 420, billow: 0.6, billowScale: 110, wind: [3, 1.2], belly: 0, bellyScale: 90, ...this.params.cloud };
    if (this.params.glow) this.params.glow = { centre: [0, 0], low: [0, 0, 0], lowRadius: 260, lowHeight: 60, under: [0, 0, 0], underRadius: 420, underDepth: 50, lumps: 0, lumps2: 0, lumpScale2: 60, ...this.params.glow };
    if (this.params.flash) this.params.flash = { centre: [0, 300, -600], radius: 300, color: [0.7, 0.8, 1.0], level: 0, ...this.params.flash };
    this.lights = []; this.time = 0; this._timeSet = false; this._key = '';
    this.late = new THREE.Scene(); this.late.name = 'cloudfog-late'; this.onLate = null;      // things in the air, drawn after the haze (see the header)
    this.noise = makeNoiseVolume(64, opts.seed ?? 20491);
    this._white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this._white.needsUpdate = true;
    const U = v => ({ value: v });
    this.uniforms = { tDepth: U(null), tNoise: U(this.noise), tMarch: U(null), uFull: U(new THREE.Vector2()), uLow: U(new THREE.Vector2()), uGrid: U(new THREE.Vector3(1, 0, 0)),
      uProj: U(new THREE.Vector4()), uProjZ: U(new THREE.Vector2()), uCamPos: U(new THREE.Vector3()), uCamRot: U(new THREE.Matrix3()), uRand: U(new THREE.Vector4()), uTapJit: U(new THREE.Vector2()),
      uDensity: U(0), uHeightFalloff: U(0), uBaseHeight: U(0), uG: U(0), uMaxDist: U(100), uNoiseStrength: U(0), uNoiseFreq: U(new THREE.Vector3()), uSourceRadius: U(0.1), uSkip: U(0), uDepthTol: U(0.01), uDebug: U(0),
      uAlbedo: U(new THREE.Vector3(1, 1, 1)), uAmbient: U(new THREE.Vector3()), uNoiseOffA: U(new THREE.Vector3()), uNoiseOffB: U(new THREE.Vector3()),
      uCloud: U(new THREE.Vector4(1e9, 1, 0, 0)), uCloudB: U(new THREE.Vector4()), uCloudC: U(new THREE.Vector4()), uCloudOffA: U(new THREE.Vector3()), uCloudOffB: U(new THREE.Vector3()), uCloudOffC: U(new THREE.Vector3()),
      uGlowLow: U(new THREE.Vector4()), uGlowUnder: U(new THREE.Vector4()), uGlowPar: U(new THREE.Vector4()), uFlashC: U(new THREE.Vector4()), uFlashCol: U(new THREE.Vector3()),
      uPatchO: U(Array.from({ length: MAX_CLOUDFOG_PATCHES }, () => new THREE.Vector3())), uPatchD: U(Array.from({ length: MAX_CLOUDFOG_PATCHES }, () => new THREE.Vector3(0, 1, 0))), uPatchC: U(Array.from({ length: MAX_CLOUDFOG_PATCHES }, () => new THREE.Vector3())), uPatchPar: U(new THREE.Vector2(1, 1)) };
    for (let i = 0; i < MAX_CLOUDFOG_LIGHTS; i++) Object.assign(this.uniforms, { ['uLCol' + i]: U(new THREE.Vector3()), ['uLPos' + i]: U(new THREE.Vector3()), ['uLDir' + i]: U(new THREE.Vector3(0, -1, 0)),
      ['uLPar' + i]: U(new THREE.Vector4()), ['uLExt' + i]: U(new THREE.Vector4()), ['uLMat' + i]: U(new THREE.Matrix4()), ['tSh' + i]: U(this._white), ['uLSh' + i]: U(new THREE.Vector4()) });
    this.marchQuad = new FullScreenQuad(null); this.resolveQuad = new FullScreenQuad(null); this.rtMarch = null; this.rtOut = null;
  }

  /** Register a light whose beam should show in the air. scale multiplies its in-scatter only. near (spot lights): metres down the axis where the beam begins.
   *  extinct: dim it by the air between the lamp and each point. Returns the entry. */
  addLight(light, { scale = 1, shadows = false, near = 0, extinct = false } = {}) {
    const type = typeOf(light);
    if (!type) { console.warn('CloudFog.addLight: unsupported light', light); return null; }
    if (this.lights.length >= MAX_CLOUDFOG_LIGHTS) { console.warn(`CloudFog: only ${MAX_CLOUDFOG_LIGHTS} lights are compiled in; ignoring`, light.name); return null; }
    if (shadows && this.lights.filter(e => e.sh).length >= MAX_CLOUDFOG_SHADOWS) { console.warn('CloudFog: no shadow sampler left for', light.name); shadows = false; }
    const e = { light, scale, sh: !!shadows, shadows: !!shadows, type, near, extinct }; this.lights.push(e); return e;
  }
  removeLight(light) { this.lights = this.lights.filter(e => e.light !== light); }
  update(t) { this.time = t; this._timeSet = true; }

  _build(K) {
    const p = this.params, steps = Math.max(1, Math.round(p.steps)), lsteps = Math.max(1, Math.round(p.lightSteps || Math.ceil(steps / 2)));
    const np = p.cloud && p.glow && p.patches ? Math.min(p.patches.length, MAX_CLOUDFOG_PATCHES) : 0;
    const key = [this.lights.map(e => e.type + (e.sh ? 1 : 0)).join(''), steps, lsteps, !!p.cloud, !!p.glow, K > 1, np].join('|');
    if (key === this._key) return; this._key = key;
    const march = marchGLSL(this.lights, steps, lsteps, !!p.cloud, !!p.glow, np);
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

  render(renderer, ctx) {
    const p = this.params; if (!p.enabled) return null;
    const u = this.uniforms, cam = ctx.engine.camera, depth = ctx.depthTexture, w = depth.image.width, h = depth.image.height;
    const K = Math.min(4, Math.max(1, Math.round(1 / p.resolutionScale)));
    this._build(K); this._size(w, h, K);
    const P = cam.projectionMatrix.elements;
    u.uProj.value.set(P[0], P[5], P[8], P[9]); u.uProjZ.value.set(P[10], P[14]);
    u.uCamPos.value.setFromMatrixPosition(cam.matrixWorld); u.uCamRot.value.setFromMatrix4(cam.matrixWorld);
    u.tDepth.value = depth; u.tMarch.value = this.rtMarch.texture;
    const a = (ctx.sample + ctx.frame * 7) % (K * K);
    u.uGrid.value.set(K, a % K, Math.floor(a / K));
    u.uRand.value.set(ctx.rand(8), ctx.rand(9), ctx.rand(10) - 0.5, ctx.rand(11) - 0.5);
    u.uTapJit.value.set(ctx.rand(10), ctx.rand(11));
    const t = this._timeSet ? this.time : ctx.ts, al = p.albedo, fr = x => x - Math.floor(x), nf = p.noiseScale / 4, nfy = nf * p.noiseAspect, W = p.wind, C = p.cloud, G = p.glow, F = p.flash;
    u.uDensity.value = p.density; u.uHeightFalloff.value = p.heightFalloff; u.uBaseHeight.value = p.baseHeight; u.uG.value = Math.max(-0.95, Math.min(0.95, p.anisotropy));
    u.uMaxDist.value = p.maxDistance; u.uNoiseStrength.value = p.noiseStrength; u.uNoiseFreq.value.set(nf, nfy, nf); u.uSourceRadius.value = p.sourceRadius; u.uDepthTol.value = p.depthTolerance; u.uDebug.value = p.debug | 0;
    setRGB(u.uAlbedo.value, al); setRGB(u.uAmbient.value, p.ambient);
    const g = Math.abs(u.uG.value), phMax = (1 + g) / (4 * Math.PI * (1 - g) * (1 - g)), sMax = (p.density * (1 + 2.5 * p.noiseStrength) + (C ? C.density * (1 + 2 * C.billow) : 0)) * Math.max(u.uAlbedo.value.x, u.uAlbedo.value.y, u.uAlbedo.value.z);
    u.uSkip.value = p.threshold / Math.max(phMax * sMax, 1e-9);
    u.uNoiseOffA.value.set(fr(-W[0] * t * nf), fr(-W[1] * t * nfy), fr(-W[2] * t * nf));
    const nf2 = nf * 2.63;
    u.uNoiseOffB.value.set(fr(0.37 - (W[0] * 1.7 + 0.03) * t * nf2), fr(0.71 - (W[1] * 1.7 + 0.012) * t * nfy * 2.63), fr(0.13 - (W[2] * 1.7 - 0.02) * t * nf2));
    if (C) { const cs = 1 / (4 * C.scale), bs = 1 / (4 * C.billowScale); u.uCloud.value.set(C.base, C.ramp, C.density, C.wave); u.uCloudB.value.set(cs, C.billow, bs, G ? (G.lumps ?? 0) : 0);
      u.uCloudOffA.value.set(fr(0.21 - C.wind[0] * t * cs), 0, fr(0.63 - C.wind[1] * t * cs)); u.uCloudOffB.value.set(fr(0.11 - C.wind[0] * 1.3 * t * bs), fr(0.47 + 0.4 * t * bs), fr(0.83 - C.wind[1] * 1.3 * t * bs));
      const ys = 1 / (4 * (C.bellyScale || 90)), ls = 1 / (4 * ((G && G.lumpScale2) || 60)); u.uCloudC.value.set(ys, C.belly || 0, ls, G ? (G.lumps2 ?? 0) : 0);
      u.uCloudOffC.value.set(fr(0.57 - C.wind[1] * 1.15 * t * ys), fr(0.29 - C.wind[0] * 1.5 * t * ls), fr(0.91 - C.wind[0] * 1.15 * t * ys)); }      // (x: the bellies' drift along z, z: along x; y with .yzx: the fine lumps' drift)
    else u.uCloud.value.set(1e9, 1, 0, 0);
    if (G) { u.uGlowLow.value.set(G.low[0], G.low[1], G.low[2], 1 / (G.lowRadius * G.lowRadius)); u.uGlowUnder.value.set(G.under[0], G.under[1], G.under[2], 1 / (G.underRadius * G.underRadius));
      u.uGlowPar.value.set(1 / G.lowHeight, 1 / G.underDepth, G.centre[0], G.centre[1]);
      if (F && F.level > 0) { u.uFlashC.value.set(F.centre[0], F.centre[1], F.centre[2], 1 / (F.radius * F.radius)); u.uFlashCol.value.set(F.color[0] * F.level, F.color[1] * F.level, F.color[2] * F.level); } else u.uFlashCol.value.set(0, 0, 0);
      if (C && p.patches) { u.uPatchPar.value.set(1 / (p.patchRadius * p.patchRadius), 1 / p.patchDepth);
        p.patches.slice(0, MAX_CLOUDFOG_PATCHES).forEach((b, i) => { u.uPatchO.value[i].fromArray(b.origin); u.uPatchD.value[i].fromArray(b.dir).normalize(); u.uPatchC.value[i].fromArray(b.color); }); } }
    const packed = renderer.shadowMap.enabled && renderer.shadowMap.type !== THREE.VSMShadowMap;
    this.lights.forEach((e, i) => {
      const l = e.light, sh = l.shadow, k = l.visible ? l.intensity * e.scale : 0;
      u['uLCol' + i].value.set(l.color.r * k, l.color.g * k, l.color.b * k); u['uLExt' + i].value.set(e.near || 0, e.extinct ? 1 : 0, 0, 0);
      _v.setFromMatrixPosition(l.matrixWorld); u['uLPos' + i].value.copy(_v);
      if (e.type !== 'p') u['uLDir' + i].value.copy(_t.setFromMatrixPosition(l.target.matrixWorld).sub(_v).normalize());
      const map = packed && e.sh && e.shadows && l.castShadow && sh && sh.map ? sh.map : null;
      u['tSh' + i].value = map ? map.texture : this._white;
      u['uLSh' + i].value.set(map ? (sh.intensity ?? 1) : 0, sh ? sh.bias : 0, map ? 1 / map.width : 1, map ? 1 / map.height : 1);
      if (e.type === 's') u['uLPar' + i].value.set(l.distance, l.decay, Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)));
      else if (e.type === 'p') u['uLPar' + i].value.set(l.distance, l.decay, sh ? sh.camera.near : 0.5, sh ? sh.camera.far : 500);
      if (e.type !== 'p' && sh) u['uLMat' + i].value.copy(sh.matrix);
    });
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(this.rtMarch); this.marchQuad.render(renderer);
    renderer.setRenderTarget(this.rtOut); this.resolveQuad.render(renderer);
    if (this.late.children.length) {      // what is in the air, on top of the in-scatter: lit by its own lights, dimmed by the air in front of IT, hidden by the scene's depth (its shaders see to all three)
      if (this.onLate) this.onLate(renderer, ctx, this);
      renderer.setRenderTarget(this.rtOut); renderer.render(this.late, cam);
    }
    renderer.setRenderTarget(prev); renderer.autoClear = ac;
    return this.rtOut.texture;
  }

  dispose() { this.rtMarch?.dispose(); this.rtOut?.dispose(); this.noise.dispose(); this._white.dispose(); this.marchQuad.material?.dispose(); this.resolveQuad.material?.dispose(); if (this.engine.volumetric === this) this.engine.volumetric = null; }
}

// ------------------------------------------------------------------------------------------------------------------ rain streaks
// createRainStreaks: falling rain as streaks of light, drawn AFTER the haze (into the haze's own output, CloudFog's `late` scene).
//   Why this exists beside createRain of src/fx/atmos.js (whose light rig and drop motion it shares):
//   1. The Engine lays the haze over the finished sub-frame: every pixel is dimmed by the air in front of whatever SOLID thing lies behind it. Additive streaks
//      drawn into the scene write no depth, so a drop two metres from the lens was dimmed as if it were as far away as the tower, or the sky, behind it: the rain
//      survived only in front of near things and was cut out along the outline of everything else. Drawn after the haze, a drop is dimmed by the air between the
//      lens and the DROP (closed form along the haze's vertical profile) and hidden only by what really stands in front of it (the scene's depth).
//   2. The lens. The Engine builds depth of field from sub-frames, each through another point of the aperture; a streak draws its own blur instead, at the place
//      where the centre of the lens sees it. That needs this sub-frame's aperture offset. atmos.js works it out again from ctx.rand(3 / 4), which is right for
//      the Engine's 'rooks' pattern only; with the film's 'fixed' pattern it falls back to undoing the whole shear, sub-pixel jitter included, and that jitter
//      is magnified by focus / distance: with the focus on a tower 215 m away a drop 5 m from the lens was thrown about by +-40 px (rain as a cloud of dots,
//      far drops as soft blobs). Here the offset is read from ctx.lensOffset, which the Engine publishes for exactly this: streaks are streaks at any focus.
//
//   import { CloudFog, createRainStreaks } from '/src/fx/cloudfog.js';
//   const near = createRainStreaks({ count: 150000, volume: [30, 26, 30], ahead: 16, lift: 6 });      // a box that follows the camera
//   const pool = createRainStreaks({ count: 60000, volume: [30, 21, 30], centre: [x, y, z] });         // a box that stays where a far lamp is
//   near.addLight(lamp).addLight(key, { gain: 0.5 });           // THREE.SpotLight / PointLight / DirectionalLight, as createRain: up to 8 + 4
//   fog.late.add(near.mesh, pool.mesh);                         // CloudFog draws its `late` scene into its output after the resolve
//   fog.onLate = (renderer, ctx) => { near.frame(ctx, fog); pool.frame(ctx, fog); };      // lens, depth texture and air of this sub-frame
//   // per sub-frame, with everything else that moves:   near.update(ts); pool.update(ts);
//
// createRainStreaks(opts) -> { mesh, material, uniforms, rig, update(t), frame(ctx, fog), addLight(light, o) }
//   count      streaks (40000)
//   volume     [x, y, z] m. Drops live in a box of this size and wrap seamlessly; their world positions do not depend on where the box is (pure in t).
//   centre     [x, y, z] world: the box stays there (a pool of rain round a far lamp: dense where it is lit, nothing elsewhere). Without it the box follows the
//              camera: `ahead` m along the view (8), `lift` m above the lens (0).
//   speed      fall speed m/s (9; each drop 0.62-1.08 of it by size); wind [x, 0, z] m/s; gust m/s (the slow breathing of the wind, 0.45)
//   diameter   m (0.0022; each drop 0.45-1.8 of it); intensity (1 = the level of createRain's); forward 0..0.9 (0.72: brightest looking towards the light)
//   ambient    colour every drop gets regardless of lights (0); flicker 0..1 beading of light along a streak (0.3: for near rain; 0 for far)
//   minPixels  least radius of a drop's image, px (0.6); maxDisc (0.22 of the frame height: wider discs fade out); nearCut m (0.15)
//   edge       share of the box over which drops fade towards its side faces (0.14); edgeY: the same for its top and bottom (default: edge; 0 for a pool that
//              stands on the ground and ends above its lamp); stretch: multiplies the exposure a streak is drawn for (1)
//   cut        radiance below which a drop is not drawn at all (1e-4); groundY (0); seed (11)
// update(t)        time in seconds (the sub-frame's). Pure.
// frame(ctx, fog)  call once per sub-frame before the mesh is drawn (CloudFog.onLate): reads the lens from ctx.engine, the aperture offset from ctx.lensOffset,
//                  the scene's depth from ctx.depthTexture and the haze's profile from fog.params.
// The mesh must be drawn with the Engine's camera into a target as large as the frame and WITHOUT a depth buffer (it tests depth itself): CloudFog's `late`.
const rainRand = seed => () => { let t = (seed += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rainCol = c => (c && c.isColor) ? c : Array.isArray(c) ? new THREE.Color().setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace) : new THREE.Color(c ?? 0xffffff);
const _ra = new THREE.Vector3();
// additive in rgb (the haze's in-scatter); the alpha plane (the haze's transmittance) is left alone
const RAIN_ADD = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

const RAIN_VERT = /* glsl */`
#include <packing>
${ATMOS_LIGHTS_GLSL}
uniform float uTime, uSpeed, uGust, uGroundY, uDt, uGain, uDiam, uPx, uFocus, uMinPx, uMaxPx, uSqueeze, uFlicker, uNearCut, uCut;
uniform vec3 uVol, uCenter, uWind, uPhase, uColor; uniform vec2 uViewport, uShear, uCoc, uEdge;
uniform vec4 uAir;                    // the haze: density at the ground (1/m), height falloff (1/m), ground height (m), height of the cloud base (m)
attribute vec4 aSeed;
varying vec4 vLine; varying vec3 vCol; varying float vY;
float dropBig() { return aSeed.w * aSeed.w; }                             // many small drops, a few large; the large fall faster and shine more
float dropSpeed() { return uSpeed * mix(0.62, 1.08, sqrt(aSeed.w)); }
vec3 gustOff(float t, out vec3 gv) {      // the wind breathes. Displacement and its rate, both closed forms; whole cycles across the volume so it wraps
  float a = 0.9 * t + 6.2832 * (aSeed.x + aSeed.z), b = 0.37 * t + 6.2832 * (aSeed.z - aSeed.x);
  gv = uGust * vec3(0.6 * cos(a) + cos(b), 0.0, 0.7 * sin(b) + 0.4 * cos(a + 1.3));
  return uGust * vec3(0.6 * sin(a) / 0.9 + sin(b) / 0.37, 0.0, -0.7 * cos(b) / 0.37 + 0.4 * sin(a + 1.3) / 0.9);
}
float airT(vec3 a, vec3 b) {              // what is left of the drop's light after the haze between it and the lens (the haze's vertical profile, no wisps)
  float ha = max(a.y - uAir.z, 0.0), hb = max(b.y - uAir.z, 0.0), k = uAir.y;
  float m = (abs(hb - ha) < 0.05 || k < 1e-6) ? exp(-k * 0.5 * (ha + hb)) : (exp(-k * ha) - exp(-k * hb)) / (k * (hb - ha));
  return exp(-uAir.x * m * distance(a, b));
}
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vLine = vec4(0.0, 0.0, 1.0, 1.0); vCol = vec3(0.0); vY = 1.0;
  float sp = dropSpeed(); vec3 gv, go = gustOff(uTime, gv), v0 = vec3(uWind.x, -sp, uWind.z), vel = v0 + gv;
  vec3 rel = fract(aSeed.xyz + fract(v0 / uVol * uTime) + (go - uCenter) / uVol + 0.5) - 0.5;      // the copy of this drop nearest the box's centre
  vec3 mid = uCenter + rel * uVol, A = mid + vel * (0.5 * uDt), B = mid - vel * (0.5 * uDt);      // where it is during this sub-frame's slice of the shutter
  if (A.y < uGroundY && B.y < uGroundY) return;
  mat4 vp = projectionMatrix * viewMatrix; vec4 ca = vp * vec4(A, 1.0), cb = vp * vec4(B, 1.0), cm = vp * vec4(mid, 1.0);
  float z = 0.5 * (ca.w + cb.w); if (min(ca.w, cb.w) < uNearCut) return;
  vec3 lit = atmosLight(mid, normalize(mid - cameraPosition), uPhase); float lmax = max(lit.r, max(lit.g, lit.b)); if (lmax <= 0.0) return;
  vec3 ed = 1.0 - smoothstep(vec3(0.5) - uEdge.xyx, vec3(0.5), abs(rel));
  float k = 1.0 - uFocus / z, c = sqrt(uCoc.y * uCoc.y * k * k + uMinPx * uMinPx);
  vec2 hv = 0.5 * uViewport, sa = (ca.xy / ca.w + uShear * k) * hv, sb = (cb.xy / cb.w + uShear * k) * hv;      // where the CENTRE of the lens sees it (uShear: this sub-frame's aperture offset alone; the sub-pixel jitter stays in)
  sa.x *= uSqueeze; sb.x *= uSqueeze;                                // stretch x so the lens disc is a circle of radius c
  vec2 d = sb - sa; float L = length(d); vec2 dir = L > 1e-4 ? d / L : vec2(0.0, 1.0);
  float dia = uDiam * mix(0.45, 1.8, dropBig()), rp = 0.5 * dia * uPx / z;
  float flick = 1.0 + uFlicker * sin(uTime * (150.0 + 400.0 * fract(aSeed.w * 13.7)) + aSeed.x * 60.0);      // a falling drop wobbles: beads of light along the streak
  float amp = uGain * rp * rp * flick * ed.x * ed.y * ed.z * uSqueeze / (max(L, 0.05) * 3.14159 * c * c) * (1.0 - smoothstep(0.6 * uMaxPx, uMaxPx, c));
  amp *= airT(cameraPosition, mid) * (1.0 - smoothstep(uAir.w - 14.0, uAir.w + 8.0, mid.y));      // the air in front of the drop; nothing of it left inside the cloud
  if (amp * lmax * min(L, 2.0 * c) < uCut) return;
  float s = mix(-c, L + c, position.y * 0.5 + 0.5), u = position.x * c;
  vec2 q = sa + dir * s + vec2(dir.y, -dir.x) * u; q.x /= uSqueeze;
  vLine = vec4(s, u, L, c); vCol = uColor * lit * amp; vY = mix(A.y, B.y, clamp(s / max(L, 1e-4), 0.0, 1.0)) - uGroundY;
  gl_Position = vec4(q / hv, cm.z / cm.w, 1.0);
}`;
const RAIN_FRAG = /* glsl */`
uniform highp sampler2D tSceneDepth;
varying vec4 vLine; varying vec3 vCol; varying float vY;
void main() {      // a moving point seen through the lens: the stretch of its path that lies inside the disc centred on this pixel
  if (vY < 0.0) discard;
  if (gl_FragCoord.z > texelFetch(tSceneDepth, ivec2(gl_FragCoord.xy), 0).x) discard;      // behind something solid (the target it is drawn into has no depth buffer)
  float h = sqrt(max(vLine.w * vLine.w - vLine.y * vLine.y, 0.0));
  gl_FragColor = vec4(vCol * max(min(vLine.x + h, vLine.z) - max(vLine.x - h, 0.0), 0.0), 1.0);
}`;

const RAIN_GAIN = 3;      // as createRain: a 2 mm drop crossing a 1/48 s exposure is too faint to see at the film's light levels; intensity 1 is this much brighter
export function createRainStreaks(opts = {}) {
  const o = Object.assign({ count: 40000, volume: [26, 14, 26], centre: null, ahead: 8, lift: 0, speed: 9, wind: [1.1, 0, 0.4], gust: 0.45, diameter: 0.0022, intensity: 1, color: 0xffffff, forward: 0.72, ambient: 0x000000,
    flicker: 0.3, minPixels: 0.6, maxDisc: 0.22, nearCut: 0.15, edge: 0.14, edgeY: null, stretch: 1, cut: 1e-4, groundY: 0, seed: 11, lights: [] }, opts);
  const rand = rainRand(o.seed), n = o.count, seeds = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) seeds[i] = rand();
  const rig = createLightRig(); rig.uniforms.uAmbient.value.copy(rainCol(o.ambient)); for (const l of o.lights) rig.add(l);
  const U = { ...rig.uniforms, uTime: { value: 0 }, uSpeed: { value: o.speed }, uGust: { value: o.gust }, uGroundY: { value: o.groundY }, uVol: { value: new THREE.Vector3().fromArray(o.volume) }, uCenter: { value: new THREE.Vector3() },
    uWind: { value: new THREE.Vector3().fromArray(o.wind) }, uColor: { value: rainCol(o.color) }, uPhase: { value: new THREE.Vector3(0.1, 0.9, o.forward) }, uDt: { value: 1 / 48 }, uGain: { value: o.intensity * RAIN_GAIN }, uDiam: { value: o.diameter },
    uMinPx: { value: o.minPixels }, uMaxPx: { value: 160 }, uFlicker: { value: o.flicker }, uEdge: { value: new THREE.Vector2(Math.max(o.edge, 1e-3), Math.max(o.edgeY ?? o.edge, 1e-3)) }, uNearCut: { value: o.nearCut }, uCut: { value: o.cut }, uViewport: { value: new THREE.Vector2(1280, 720) }, uShear: { value: new THREE.Vector2() },
    uCoc: { value: new THREE.Vector2() }, uPx: { value: 1000 }, uFocus: { value: 1e6 }, uSqueeze: { value: 1 }, uAir: { value: new THREE.Vector4(0, 0, 0, 1e9) }, tSceneDepth: { value: null } };
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4)); g.instanceCount = n;
  const material = new THREE.ShaderMaterial({ uniforms: U, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG, side: THREE.DoubleSide, ...RAIN_ADD });
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.name = 'rain-streaks';
  const api = { mesh, material, uniforms: U, rig, opts: o,
    update(t) { U.uTime.value = t; },
    /** This sub-frame's lens, depth and air. ctx: the Engine's; fog: the CloudFog whose `late` scene the mesh is in (or null: no air). */
    frame(ctx, fog) {
      const E = ctx.engine, cam = E.camera, P = cam.projectionMatrix.elements, L = E.lens, w = ctx.width || E.width, h = ctx.height || E.height;
      const R = (L.focal * 0.001) / (2 * L.fstop) * (L.bokehScale ?? 1), F = Math.max(L.focus, 0.05), sq = L.squeeze || 1, spp = ctx.spp || 1, off = ctx.lensOffset || [0, 0];
      U.uViewport.value.set(w, h); U.uShear.value.set(-P[0] * off[0] / F, -P[5] * off[1] / F);      // the aperture's share of the shear, exactly as Engine._applyLens made it
      U.uCoc.value.set(0.5 * w * P[0] * R / (sq * F), 0.5 * h * P[5] * R / F); U.uPx.value = 0.5 * h * P[5]; U.uFocus.value = F; U.uSqueeze.value = sq; U.uMaxPx.value = o.maxDisc * h;
      // each sub-frame draws the stretch of path the drop covers in its slice of the shutter, widened to a few slices that overlap (see createRain: at some
      // distances the Engine's shutter order and its pixel jitter beat and would leave a streak as a row of dots)
      U.uDt.value = (L.shutter ?? 0.5) / ((ctx.fps || 24) * spp) * Math.min(8, Math.max(1, spp / 8)) * o.stretch;
      if (o.centre) U.uCenter.value.fromArray(o.centre);
      else { const e = cam.matrixWorld.elements; _ra.set(-e[8], 0, -e[10]); if (_ra.lengthSq() > 1e-6) _ra.normalize(); U.uCenter.value.setFromMatrixPosition(cam.matrixWorld).addScaledVector(_ra, o.ahead); U.uCenter.value.y += o.lift; }
      U.tSceneDepth.value = ctx.depthTexture;
      const p = fog && fog.params; if (p) U.uAir.value.set(p.density, p.heightFalloff, p.baseHeight || 0, p.cloud ? p.cloud.base : 1e9); else U.uAir.value.set(0, 0, 0, 1e9);
      rig.refresh();
    },
    addLight(light, lo) { rig.add(light, lo); return api; } };
  return api;
}
