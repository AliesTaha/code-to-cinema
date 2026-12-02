// air/haze.js (v11 r3 open2, system `air`). THE HAZE WITH VOLUME. The march, the depth-aware resolve and the light maths are the film's own
// (src/fx/cloudfog.js, which this was made from: the same contract with the Engine: render(renderer, ctx) -> texture, rgb = in-scattered light, a = transmittance).
// What the opening needs and the film's exterior did not:
//   * LIGHTS FROM THE TABLE, not from THREE lights: a slot is a plain record that air.js fills every sub-frame (src/open2/lights.js), so the haze can hold lamps that
//     are no THREE light at all (all five apron masts, all four perimeter lamps, the cone of light out of a drilled hole) and is not bound by three's twelve;
//   * EVERY SCALE AT ONCE: each light has its own source radius (the cutting arc is a millimetre across, 2.6 cm from the lens; a searchlight's mirror is 0.6 m), and
//     the air has PUFFS: small dense places with their own fine wisps (the smoke of the cut round the arc, the steam at the drill, the wet air before the star's bore),
//     which only the lights' own equi-angular samples resolve: a ball of orange light in the smoke at 9 cm, in the same pass as a searchlight's beam at 100 m;
//   * A BALL OF LIGHT ROUND A LAMP THAT SHINES DOWN: `omni` = the share of a spot's light that its wet glass and housing scatter all round (the cone alone is a cone);
//   * THE REGISTER'S OWN SHADOW IN THE MOON'S HAZE: an analytic cylinder (a tower of 168 m in no shadow map), with a soft edge that widens with distance;
//   * GROUND MIST: a second, thin layer that hugs the ground and has its own wisps (the mist that comes up after rain: the dive goes through it);
//   * `level` (0 .. 1) scales all of it (the place thins the outside's haze to nothing before the cell's own takes over), and whatever is drawn after it.
// One Haze = one compiled set of slots. The opening has two (the Register's set to the saccade, the wire's and the yard's after it): air.js draws the one that is on.
// ctx.rand dims used: 8, 9, 10, 11 (as the film's hazes: one haze draws a frame).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const HAZE_PUFFS = 4;
const VERT = /* glsl */`void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function marchGLSL(slots, steps, lsteps, cloud) {
  const N = slots.length;
  return /* glsl */`
#define STEPS ${steps}
#define LSTEPS ${lsteps}
${cloud ? '#define CLOUD' : ''}
#define PI 3.141592653589793
uniform sampler2D tDepth; uniform highp sampler3D tNoise;
uniform ivec2 uFull; uniform ivec3 uGrid;
uniform vec4 uProj; uniform vec2 uProjZ; uniform vec3 uCamPos; uniform mat3 uCamRot;
uniform vec4 uRand;
uniform float uDensity, uHeightFalloff, uBaseHeight, uG, uMaxDist, uNoiseStrength, uSkip;
uniform vec2 uMist;                                // the ground mist: density at the ground (1/m), 1 / its height (1/m)
uniform vec3 uAlbedo, uAmbient, uNoiseFreq, uNoiseOffA, uNoiseOffB;
uniform vec4 uCloud, uCloudB; uniform vec3 uCloudOffA, uCloudOffB;      // THE HIGH MIST: its middle height, half its thickness, density, wave | 1 / scale, billow, 1 / billowScale, lumps
uniform vec4 uGlowA, uGlowB, uGlowUnder; uniform vec4 uGlowPar, uGlowPar2;      // two low glows (rgb, 1 / radius^2) and the cloud's underside | A: centre x, z, 1 / height, - | B: centre x, z, 1 / height, 1 / underDepth
uniform vec3 uMoonTo, uMoonCol; uniform vec4 uCyl; uniform float uCylTop;      // the moon (towards it; colour x level) and the Register: axis x, z, radius, on
uniform vec4 uPuff[${HAZE_PUFFS}], uPuffB[${HAZE_PUFFS}];                 // centre, 1 / radius^2 | density (1/m), wisp frequency (1/m), wisp strength, -
uniform vec3 uPuffOff;
uniform vec3 uLCol[${N}], uLPos[${N}], uLDir[${N}]; uniform vec4 uLPar[${N}], uLExt[${N}];      // range, omni, cos cone, cos penumbra | near, extinct, source radius, -
uniform sampler2D tSh; uniform mat4 uShMat; uniform vec4 uShPar; uniform int uShSlot;      // ONE of the lights may bring its THREE shadow map: its light in the air is then cut by what stands in it (shafts): on, bias, texel
const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
float gTau[STEPS]; float gSig[STEPS]; float gDt;

float viewDist(float d) { return uProjZ.y / (d * 2.0 - 1.0 + uProjZ.x); }
float hg(float c) { float g2 = uG * uG, d = max(1.0 + g2 - 2.0 * uG * c, 1e-4); return (1.0 - g2) / (4.0 * PI * d * sqrt(d)); }
float cloudBase(vec3 p) {
#ifdef CLOUD
  return uCloud.x + uCloud.w * (textureLod(tNoise, vec3(p.x, 0.37, p.z) * uCloudB.x + uCloudOffA, 0.0).r - 0.5) * 4.0;
#else
  return 1e9;
#endif
}
float puffs(vec3 p) {
  float h = 0.0;
  for (int i = 0; i < ${HAZE_PUFFS}; i++) { if (uPuffB[i].x <= 0.0) continue; vec3 q = p - uPuff[i].xyz; float g = exp(-dot(q, q) * uPuff[i].w); if (g < 0.003) continue;
    float n = textureLod(tNoise, p * uPuffB[i].y + uPuffOff, 0.0).r * 0.6 + textureLod(tNoise, p * uPuffB[i].y * 2.7 - uPuffOff.zxy, 0.0).g * 0.4;
    h += uPuffB[i].x * g * max(1.0 + uPuffB[i].z * (n - 0.5) * 5.0, 0.0); }
  return h;
}
float fogDensity(vec3 p) {                                  // extinction, 1/m
  float y = max(p.y - uBaseHeight, 0.0), h = uDensity * exp(-uHeightFalloff * y), m = uMist.x * exp(-uMist.y * y);
  if (uNoiseStrength > 0.0) {
    vec3 q = p * uNoiseFreq;
    float n = textureLod(tNoise, q + uNoiseOffA, 0.0).r * 0.62 + textureLod(tNoise, q * 2.63 + uNoiseOffB, 0.0).g * 0.38;
    h *= max(1.0 + uNoiseStrength * (n - 0.5) * 5.0, 0.0);
    if (m > 1e-6) { float n2 = textureLod(tNoise, q * 5.1 - uNoiseOffB.yzx, 0.0).r * 0.6 + textureLod(tNoise, q * 13.0 + uNoiseOffA.zxy, 0.0).g * 0.4; m *= max(1.0 + 1.6 * (n2 - 0.5) * 5.0, 0.0); }
  }
  h += m;
#ifdef CLOUD
  float c = (p.y - cloudBase(p)) / uCloud.y; c = exp(-c * c);      // THE HIGH MIST: a layer that hangs at the tower's top (not an overcast: the sky, the cloud and the moon are behind it)
  if (c > 0.004) { float b = textureLod(tNoise, p * uCloudB.z + uCloudOffB, 0.0).g; h += uCloud.z * c * max(1.0 + uCloudB.y * (b - 0.5) * 4.0, 0.05); }
#endif
  return h + puffs(p);
}
vec3 ambientAt(vec3 p) {                                    // radiance of opaque unlit haze here
  vec3 a = uAmbient; float y = max(p.y - uBaseHeight, 0.0);
  vec2 d = p.xz - uGlowPar.xy; a += uGlowA.rgb * (exp(-dot(d, d) * uGlowA.w) * exp(-y * uGlowPar.z));
  d = p.xz - uGlowPar2.xy; a += uGlowB.rgb * (exp(-dot(d, d) * uGlowB.w) * exp(-y * uGlowPar2.z));
#ifdef CLOUD
  float cb = cloudBase(p), lump = 1.0;
  if (uCloudB.w > 0.0) lump = clamp(1.0 + uCloudB.w * (textureLod(tNoise, p * uCloudB.z + uCloudOffB, 0.0).g - 0.5) * 6.0, 0.12, 2.6);
  a += uGlowUnder.rgb * (exp(-dot(d, d) * uGlowUnder.w) * exp(-max(p.y - cb, 0.0) * uGlowPar2.w) * smoothstep(-2.5 * uCloud.y, 0.0, p.y - cb) * lump);      // the high mist is lit from below by the place
#endif
  return a;
}
// the moon on a point of the air: 0 inside the Register's shadow (a standing cylinder), with an edge that is softer the further the point is from the tower
float moonVis(vec3 p) {
  if (uCyl.w < 0.5) return 1.0;
  vec2 o = p.xz - uCyl.xy, m = uMoonTo.xz; float a = dot(m, m), b = dot(o, m), c = dot(o, o) - uCyl.z * uCyl.z;
  if (b > 0.0 && c > 0.0) return 1.0;                                     // the tower is behind this point as the moon sees it
  float dp = sqrt(max(dot(o, o) - b * b / a, 0.0)), tt = max(-b / a, 0.0), w = 0.35 + 0.006 * tt * sqrt(a);
  float side = smoothstep(uCyl.z - w, uCyl.z + w, dp);                    // 1: the line to the moon passes beside the tower
  float tin = (-b - sqrt(max(b * b - a * c, 0.0))) / a, top = smoothstep(uCylTop - w, uCylTop + w, p.y + uMoonTo.y * max(tin, 0.0));      // 1: it passes over it
  return 1.0 - (1.0 - side) * (1.0 - top);
}
float unpackDepth(vec4 v) { return dot(v, vec4(0.99609375, 0.0038909912109375, 0.0000151991844177, 0.0000000596046448)); }
float shadowAt(vec3 p) { vec4 sc = uShMat * vec4(p, 1.0); if (sc.w <= 0.0) return 1.0; sc.xyz /= sc.w; if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
  return step(sc.z + uShPar.y, unpackDepth(textureLod(tSh, sc.xy + uRand.zw * uShPar.zw, 0.0))); }
float colHaze(float y) { float h = y - uBaseHeight; if (h <= 0.0) return h; return uHeightFalloff > 1e-6 ? (1.0 - exp(-uHeightFalloff * h)) / uHeightFalloff : h; }
float tauProfile(vec3 a, vec3 b) {
  float len = distance(a, b), dy = b.y - a.y, hz;
  if (abs(dy) < 0.5) { float ym = 0.5 * (a.y + b.y); hz = exp(-uHeightFalloff * max(ym - uBaseHeight, 0.0)) * len; }
  else { float k = len / abs(dy); hz = abs(colHaze(b.y) - colHaze(a.y)) * k; }
  return uDensity * hz;      // (the high mist is not counted: no beam of the opening goes up into it)
}
float tauAt(float t) { int k = clamp(int(t / gDt), 0, STEPS - 1); return gTau[k] + gSig[k] * (t - float(k) * gDt); }
float distAtt(float d, float cutoff) { float f = 1.0 / max(d * d, 1e-7); if (cutoff > 0.0) { float r = d / cutoff; r *= r; r = clamp(1.0 - r * r, 0.0, 1.0); f *= r * r; } return f; }
vec2 coneInterval(vec3 ro, vec3 rd, vec3 apex, vec3 axis, float cosA, float tMax) {
  vec3 v = ro - apex; float c2 = cosA * cosA, dv = dot(rd, axis), vv = dot(v, axis);
  float A = dv * dv - c2, B = 2.0 * (vv * dv - c2 * dot(v, rd)), C = vv * vv - c2 * dot(v, v);
  if (abs(A) < 1e-6) A = A < 0.0 ? -1e-6 : 1e-6;
  float disc = B * B - 4.0 * A * C;
  if (disc < 0.0) { if (A < 0.0) return vec2(1.0, 0.0); disc = 0.0; }
  float sq = sqrt(disc), t1 = (-B - sq) / (2.0 * A), t2 = (-B + sq) / (2.0 * A);
  if (A < 0.0) { if (vv - 0.5 * B / A * dv < 0.0) return vec2(1.0, 0.0); return vec2(max(t2, 0.0), min(t1, tMax)); }
  return dv > 0.0 ? vec2(max(t2, 0.0), tMax) : vec2(0.0, min(t1, tMax));
}
vec2 nearClip(vec2 iv, vec3 ro, vec3 rd, vec3 apex, vec3 axis, float near) {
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
  float phM = hg(dot(uMoonTo, rd));
  vec3 L = vec3(0.0); float tau = 0.0, T = 1.0; gDt = max(tEnd, 1e-4) / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    float t = (float(i) + o1) * gDt; vec3 p = ro + rd * t;
    float sig = fogDensity(p); gTau[i] = tau; gSig[i] = sig;
    vec3 S = ambientAt(p) + uMoonCol * (phM * moonVis(p));
    float segT = exp(-sig * gDt);
    L += S * (T * (1.0 - segT));
    tau += sig * gDt; T *= segT;
  }
  for (int i = 0; i < ${N}; i++) {
    if (max(uLCol[i].r, max(uLCol[i].g, uLCol[i].b)) <= 0.0) continue;
    bool spot = uLPar[i].z > -1.5; float omni = uLPar[i].y;
    vec2 iv = vec2(0.0, tEnd);
    if (spot && omni <= 0.0) iv = nearClip(coneInterval(ro, rd, uLPos[i], uLDir[i], uLPar[i].z, tEnd), ro, rd, uLPos[i], uLDir[i], uLExt[i].x);
    if (uLPar[i].x > 0.0) iv = sphereClip(iv, ro, rd, uLPos[i], uLPar[i].x);
    if (iv.y > iv.x + 1e-5) {
      float delta = dot(uLPos[i] - ro, rd), D = max(length(ro + rd * delta - uLPos[i]), uLExt[i].z);
      float thA = atan(iv.x - delta, D), thB = atan(iv.y - delta, D), acc = 0.0;
      if (max(uLCol[i].r, max(uLCol[i].g, uLCol[i].b)) * (thB - thA) > uSkip * D)
      for (int j = 0; j < LSTEPS; j++) {
        float s = D * tan(mix(thA, thB, (float(j) + o2) / float(LSTEPS))), t = delta + s;
        vec3 p = ro + rd * t, lv = p - uLPos[i]; float d = length(lv); vec3 ld = lv / max(d, 1e-6);
        float att = distAtt(d, uLPar[i].x);
        if (spot) { float ax = dot(ld, uLDir[i]); att *= max(smoothstep(uLPar[i].z, uLPar[i].w, ax) * step(uLExt[i].x, ax * d), omni); }
        if (att > 0.0 && i == uShSlot && uShPar.x > 0.5) att *= shadowAt(p);
        if (att > 0.0) { if (uLExt[i].y > 0.5) att *= exp(-tauProfile(uLPos[i] + ld * uLExt[i].x, p));
          acc += att * (D * D + s * s) * fogDensity(p) * exp(-tauAt(t)) * hg(dot(ld, -rd)); }
      }
      L += uLCol[i] * (acc * (thB - thA) / (D * float(LSTEPS)));
    }
  }
  return vec4(L * uAlbedo, T);
}`;
}
const MARCH_MAIN = /* glsl */`
void main() { ivec2 lp = ivec2(gl_FragCoord.xy); gl_FragColor = marchPixel(min(lp * uGrid.x + uGrid.yz, uFull - 1), lp); }`;
const RESOLVE_MAIN = /* glsl */`
uniform sampler2D tMarch; uniform ivec2 uLow; uniform vec2 uTapJit; uniform float uDepthTol;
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
#ifdef EXACT_FALLBACK
  if (wsum < 0.6) gl_FragColor = marchPixel(P, P); else
#endif
  gl_FragColor = acc / wsum;
}`;

const setRGB = (v, c, k = 1) => (typeof c === 'number' ? v.set(c * k, c * k, c * k) : v.set(c[0] * k, c[1] * k, c[2] * k));
/** One light of the haze: a record that the owner fills every sub-frame. */
export const hazeLight = (o = {}) => ({ on: 0, pos: [0, 0, 0], dir: [0, -1, 0], color: [1, 1, 1], level: 0, range: 0, cone: -1, penumbra: 0.3, near: 0, extinct: 0, radius: 0.1, omni: 0, ...o });

export class Haze {
  /** params: one object that several Hazes may share (the levels of the air). slots: how many lights this one holds. noise: the film's noise volume (src/fx/volumetric.js). */
  constructor(engine, params, slots, noise) {
    this.engine = engine; this.params = params; this.lights = Array.from({ length: slots }, () => hazeLight()); this.noise = noise; this._key = '';
    const U = v => ({ value: v }), V3 = () => new THREE.Vector3(), V4 = () => new THREE.Vector4(), arr = (n, f) => Array.from({ length: n }, f);
    this.uniforms = { tDepth: U(null), tNoise: U(noise), tMarch: U(null), uFull: U(new THREE.Vector2()), uLow: U(new THREE.Vector2()), uGrid: U(new THREE.Vector3(1, 0, 0)),
      uProj: U(V4()), uProjZ: U(new THREE.Vector2()), uCamPos: U(V3()), uCamRot: U(new THREE.Matrix3()), uRand: U(V4()), uTapJit: U(new THREE.Vector2()),
      uDensity: U(0), uHeightFalloff: U(0), uBaseHeight: U(0), uG: U(0), uMaxDist: U(100), uNoiseStrength: U(0), uNoiseFreq: U(V3()), uSkip: U(0), uDepthTol: U(0.01), uMist: U(new THREE.Vector2()),
      uAlbedo: U(new THREE.Vector3(1, 1, 1)), uAmbient: U(V3()), uNoiseOffA: U(V3()), uNoiseOffB: U(V3()),
      uCloud: U(new THREE.Vector4(1e9, 1, 0, 0)), uCloudB: U(V4()), uCloudOffA: U(V3()), uCloudOffB: U(V3()),
      uGlowA: U(V4()), uGlowB: U(V4()), uGlowUnder: U(V4()), uGlowPar: U(V4()), uGlowPar2: U(V4()),
      uMoonTo: U(new THREE.Vector3(0, 1, 0)), uMoonCol: U(V3()), uCyl: U(V4()), uCylTop: U(0),
      uPuff: U(arr(HAZE_PUFFS, V4)), uPuffB: U(arr(HAZE_PUFFS, V4)), uPuffOff: U(V3()), tSh: U(null), uShMat: U(new THREE.Matrix4()), uShPar: U(V4()), uShSlot: U(-1),
      uLCol: U(arr(slots, V3)), uLPos: U(arr(slots, V3)), uLDir: U(arr(slots, () => new THREE.Vector3(0, -1, 0))), uLPar: U(arr(slots, V4)), uLExt: U(arr(slots, V4)) };
    this.marchQuad = new FullScreenQuad(null); this.resolveQuad = new FullScreenQuad(null); this.rtMarch = null; this.rtOut = null;
    this.shadow = null;      // { slot, light }: the light of that slot is cut by this THREE light's shadow map (set by the owner, any sub-frame)
    this._white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this._white.needsUpdate = true; this.uniforms.tSh.value = this._white;
  }
  _build(K) {
    const p = this.params, steps = Math.max(1, Math.round(p.steps)), lsteps = Math.max(1, Math.round(p.lightSteps || Math.ceil(steps / 2)));
    const key = [this.lights.length, steps, lsteps, !!p.cloud, K > 1].join('|'); if (key === this._key) return; this._key = key;
    const march = marchGLSL(this.lights, steps, lsteps, !!p.cloud);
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
  /** Draws the haze of this sub-frame into its own target and leaves that target bound: the owner draws what is IN the air on top (additive) and returns .texture. */
  render(renderer, ctx, t) {
    const p = this.params, lv = Math.max(p.level ?? 1, 0), u = this.uniforms, cam = ctx.engine.camera, depth = ctx.depthTexture, w = depth.image.width, h = depth.image.height;
    const K = Math.min(4, Math.max(1, Math.round(1 / p.resolutionScale)));
    this._build(K); this._size(w, h, K);
    const P = cam.projectionMatrix.elements;
    u.uProj.value.set(P[0], P[5], P[8], P[9]); u.uProjZ.value.set(P[10], P[14]);
    u.uCamPos.value.setFromMatrixPosition(cam.matrixWorld); u.uCamRot.value.setFromMatrix4(cam.matrixWorld);
    u.tDepth.value = depth; u.tMarch.value = this.rtMarch.texture;
    const a = (ctx.sample + ctx.frame * 7) % (K * K);
    u.uGrid.value.set(K, a % K, Math.floor(a / K));
    u.uRand.value.set(ctx.rand(8), ctx.rand(9), ctx.rand(10) - 0.5, ctx.rand(11) - 0.5); u.uTapJit.value.set(ctx.rand(10), ctx.rand(11));
    const fr = x => x - Math.floor(x), nf = p.noiseScale / 4, nfy = nf * p.noiseAspect, W = p.wind, C = p.cloud, G = p.glow;
    u.uDensity.value = p.density * lv; u.uHeightFalloff.value = p.heightFalloff; u.uBaseHeight.value = p.baseHeight; u.uG.value = Math.max(-0.95, Math.min(0.95, p.anisotropy));
    u.uMist.value.set((p.mist ? p.mist.density : 0) * lv, p.mist ? 1 / p.mist.height : 1);
    u.uMaxDist.value = p.maxDistance; u.uNoiseStrength.value = p.noiseStrength; u.uNoiseFreq.value.set(nf, nfy, nf); u.uDepthTol.value = p.depthTolerance;
    setRGB(u.uAlbedo.value, p.albedo); setRGB(u.uAmbient.value, p.ambient);
    const g = Math.abs(u.uG.value), phMax = (1 + g) / (4 * Math.PI * (1 - g) * (1 - g)), sMax = (p.density * (1 + 2.5 * p.noiseStrength) + (C ? C.density : 0)) * Math.max(u.uAlbedo.value.x, u.uAlbedo.value.y, u.uAlbedo.value.z);
    u.uSkip.value = p.threshold / Math.max(phMax * sMax, 1e-9);
    u.uNoiseOffA.value.set(fr(-W[0] * t * nf), fr(-W[1] * t * nfy), fr(-W[2] * t * nf));
    const nf2 = nf * 2.63; u.uNoiseOffB.value.set(fr(0.37 - (W[0] * 1.7 + 0.03) * t * nf2), fr(0.71 - (W[1] * 1.7 + 0.012) * t * nfy * 2.63), fr(0.13 - (W[2] * 1.7 - 0.02) * t * nf2));
    if (C) { const cs = 1 / (4 * C.scale), bs = 1 / (4 * C.billowScale); u.uCloud.value.set(C.base, C.ramp, C.density * lv, C.wave); u.uCloudB.value.set(cs, C.billow, bs, C.lumps ?? 0);
      u.uCloudOffA.value.set(fr(0.21 - C.wind[0] * t * cs), 0, fr(0.63 - C.wind[1] * t * cs)); u.uCloudOffB.value.set(fr(0.11 - C.wind[0] * 1.3 * t * bs), fr(0.47 + 0.4 * t * bs), fr(0.83 - C.wind[1] * 1.3 * t * bs)); }
    else u.uCloud.value.set(1e9, 1, 0, 0);
    { const A = G.a, B = G.b, Un = G.under; u.uGlowA.value.set(A.color[0], A.color[1], A.color[2], 1 / (A.radius * A.radius)); u.uGlowPar.value.set(A.centre[0], A.centre[1], 1 / A.height, 0);
      u.uGlowB.value.set(B.color[0], B.color[1], B.color[2], 1 / (B.radius * B.radius)); u.uGlowPar2.value.set(B.centre[0], B.centre[1], 1 / B.height, 1 / Un.depth);
      u.uGlowUnder.value.set(Un.color[0], Un.color[1], Un.color[2], 1 / (Un.radius * Un.radius)); }
    { const M = p.moon; u.uMoonTo.value.set(-M.dir[0], -M.dir[1], -M.dir[2]).normalize(); setRGB(u.uMoonCol.value, M.color, M.level); const S = p.shadow; u.uCyl.value.set(S.centre[0], S.centre[1], S.radius, S.on ? 1 : 0); u.uCylTop.value = S.top; }
    for (let i = 0; i < HAZE_PUFFS; i++) { const q = p.puffs[i]; if (q && q.density > 0) { u.uPuff.value[i].set(q.pos[0], q.pos[1], q.pos[2], 1 / (q.radius * q.radius)); u.uPuffB.value[i].set(q.density * lv, q.wisp ?? 8, q.wispStrength ?? 0.5, 0); } else u.uPuffB.value[i].set(0, 0, 0, 0); }
    u.uPuffOff.value.set(fr(0.13 + 0.9 * t), fr(0.57 - 2.3 * t), fr(0.31 + 0.6 * t));
    this.lights.forEach((l, i) => { const k = l.on ? l.level * (l.scale ?? 1) : 0; u.uLCol.value[i].set(l.color[0] * k, l.color[1] * k, l.color[2] * k); u.uLPos.value[i].set(l.pos[0], l.pos[1], l.pos[2]);
      const d = l.dir, dl = Math.hypot(d[0], d[1], d[2]) || 1; u.uLDir.value[i].set(d[0] / dl, d[1] / dl, d[2] / dl);
      u.uLPar.value[i].set(l.range, l.omni, l.cone < 0 ? -2 : Math.cos(l.cone), l.cone < 0 ? -2 : Math.cos(l.cone * (1 - l.penumbra))); u.uLExt.value[i].set(l.near, l.extinct ? 1 : 0, l.radius, 0); });
    { const S = this.shadow, l = S && S.light, sh = l && l.shadow, map = l && l.visible && l.castShadow && sh && sh.map ? sh.map : null;
      u.tSh.value = map ? map.texture : this._white; u.uShSlot.value = map ? S.slot : -1; u.uShPar.value.set(map ? 1 : 0, sh ? sh.bias : 0, map ? 1 / map.width : 1, map ? 1 / map.height : 1); if (map) u.uShMat.value.copy(sh.matrix); }
    const ac = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(this.rtMarch); this.marchQuad.render(renderer);
    renderer.setRenderTarget(this.rtOut); this.resolveQuad.render(renderer);
    renderer.autoClear = ac;
    return this.rtOut;
  }
  dispose() { this.rtMarch?.dispose(); this.rtOut?.dispose(); this.marchQuad.material?.dispose(); this.resolveQuad.material?.dispose(); }
}
