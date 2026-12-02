// mat.js (v11 r3 open2, system `metro`). ONE MATERIAL FOR THE WHOLE CITY THAT DOES NOT MOVE: wet concrete, wet painted steel, galvanised steel, dark glass,
// lit facades, gratings and mesh, white enamel, lamp glass: a vertex says which (metro/kit.js KIND). It does not use three's light loop (the bible, section 6):
// it takes the light table (src/open2/lights.js: rig.lightsAt(frame)) as uniforms, every sub-frame:
//   the moon (one parallel light) and the night's ambient; the yard's four masts, the four perimeter lamps and the two searchlights as spots; the gate as a point;
//   and what does not change is BAKED per vertex (aLit: the city's own lamps, the bounce of the masts' pools off the wet yard, the wall's glow: metro/lamps.js).
// The city's own lamps nearest the lens are given once more as points for their GLINTS on wet steel (specular only).
// It has just stopped raining: every surface is wet (runs down vertical faces, films on top faces, damp soffits), stained and, where it is steel, rusting.
// Gratings and mesh are cut by their own bars at every distance (the sub-frames' sub-pixel offsets make a far mesh a veil; a lamp behind it stays a clean disc
// when it is out of focus). An emitter writes alpha below 1 (the engine's contact shadows leave it alone).
import * as THREE from 'three';
import { O2_ORIGIN } from '../map.js';

export const NS = 10, NP = 9;
const VERT = /* glsl */`
attribute vec4 aCol, aAux, aEm, aLit, aW;
uniform float uThin; uniform vec2 uOwnJit;
varying vec3 vWorld, vLocal, vN, vEm, vLit; varying vec2 vUv; varying vec4 vCol, vAux; varying float vEye;
void main() { vec3 p = position; float k = 1.0;
  // ROUND 2: a lamp's glass is never under uThin of the frame across (three pixels): it grows across its own axis (aW.xyz: the vertex's offset from that axis), and dims
  // by the same share, so that it sends the lens the same light. (A glass about a pixel thin that crosses the pixel rows of a moving frame is a ladder of dark lines:
  // each row is lit by a handful of the frame's sub-frames, and how many is a matter of chance.)
  if (aW.w != 0.0 && uThin > 0.0) { vec4 vc = modelViewMatrix * vec4(position, 1.0); float s = abs(aW.w) * projectionMatrix[1][1] / max(-vc.z, 0.05); k = clamp(uThin / s, 1.0, 60.0); p += aW.xyz * (k - 1.0); }
  vLocal = p; vec4 w = modelMatrix * vec4(p, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vCol = aCol; vAux = aAux;
  vEm = aEm.rgb * aEm.a * 128.0 * (aW.w < 0.0 ? 1.0 / (k * k) : 1.0 / k); vLit = aLit.rgb * 64.0; vEye = aLit.a * 64.0; gl_Position = projectionMatrix * viewMatrix * w;
  // (a lamp's glass takes its sub-pixel offset of this sub-frame from ownJitter() below, not from the engine: see there)
  if (aW.w != 0.0) gl_Position.xy += uOwnJit * gl_Position.w; }`;
const FRAG = /* glsl */`
precision highp float;
uniform sampler2D tDiffA, tNorA, tArmA, tDiffB, tNorB, tArmB, tSign;
uniform vec3 uMoonDir, uMoonCol, uSky, uGround, uWallGlow, uYardGlow;
uniform vec4 uSpotPos[${NS}], uSpotDir[${NS}], uSpotCol[${NS}], uPtPos[${NP}]; uniform vec3 uPtCol[${NP}];
uniform float uSample, uFrame, uTex, uWallZ, uWallTop; uniform vec3 uO2, uEyeCol;
varying vec3 vWorld, vLocal, vN, vEm, vLit; varying vec2 vUv; varying vec4 vCol, vAux; varying float vEye;
#define PI 3.14159265
float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 perturb(vec3 N, vec3 mapN, vec3 P, vec2 uv) { vec3 q0 = dFdx(P), q1 = dFdy(P); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 q1p = cross(q1, N), q0p = cross(N, q0);
  vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float det = max(dot(T, T), dot(B, B)); float sc = det == 0.0 ? 0.0 : inversesqrt(det);
  return normalize(T * (mapN.x * sc) + B * (mapN.y * sc) + N * mapN.z); }
// GGX: what a light of irradiance 1 along L gives back along V (the cosine is in it)
float ggx(vec3 N, vec3 V, vec3 L, float a, float f0) { vec3 H = normalize(V + L); float nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 1e-3), nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0);
  float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0, D = a2 / (PI * d * d), k = a * 0.5, G = 1.0 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k) * 4.0 + 1e-4), F = f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
  return D * G * F * nl; }
// what a wet surface mirrors: the night sky, the wall's ten thousand panes (a cold glow to the north, up to its parapet), the yard under its floods
vec3 envAt(vec3 R, vec3 Pl, float rough) { float up = R.y, soft = 0.12 + rough;
  vec3 sky = uSky / PI * (0.45 + 0.55 * smoothstep(-0.2, 0.7, up));
  float top = (uWallTop - Pl.y) / max(uWallZ - Pl.z, 1.0), el = up / max(R.z, 1e-3);      // the wall, as high as it stands over this place
  float wall = smoothstep(0.0, soft, R.z) * smoothstep(-soft, soft * 0.5, up) * (1.0 - smoothstep(top - soft * 2.0, top + soft * 2.0, el) * step(0.0, R.z));
  vec3 c = mix(sky, uWallGlow, wall);
  return mix(c, uYardGlow, smoothstep(soft * 0.5, -soft, up)); }
void main() {
  int kind = int(vCol.a * 15.0 + 0.5); vec3 tint = vCol.rgb * 2.0; float rScale = vAux.x * 2.0, metal = vAux.y, rust = vAux.z, seen = vAux.w;
  vec3 Ng = normalize(vN), V = normalize(cameraPosition - vWorld); float dist = length(cameraPosition - vWorld);
  vec2 fwv = fwidth(vUv); float fw = max(fwv.x, fwv.y);
  // ---- gratings and mesh: THEIR OWN BARS at every distance. (They were a random veil where a bar is smaller than a pixel: but a lamp behind such a veil was there
  //      in one sample of the lens and gone in the next, and its disc out of focus came out as a rosette of dots (the new frame 0). A lamp behind real wire is
  //      seen through a hole or it is not, in every sample alike: a clean disc. The sub-frames' own sub-pixel offsets are what makes a far mesh a veil.) ----
  if (kind == 5 || kind == 7) { vec2 p = kind == 5 ? vUv / vec2(0.034, 0.10) : vec2(vUv.x + vUv.y, vUv.x - vUv.y) / 0.052; vec2 g = abs(fract(p) - 0.5); float bw = kind == 5 ? 0.16 : 0.13;
    if (max(step(0.5 - bw, g.x), step(0.5 - bw * (kind == 5 ? 0.35 : 1.0), g.y)) < 0.5) discard; }
  // ---- stencilled paint: only where the atlas has a letter, and where the years have left it ----
  vec2 uvm = vUv; if (kind == 10) { float sa = texture2D(tSign, vUv).r, chip = vnoise(vLocal * 37.0) * 0.6 + vnoise(vLocal * 9.0) * 0.4; if (sa * (0.86 + 0.5 * chip) < 0.5) discard; uvm = vLocal.xy + vLocal.zy; }
  // ---- the surface ----
  bool conc = kind == 0 || kind == 4; vec2 uvt = uvm * (kind == 4 ? 0.25 : 0.5);
  // (ROUND 2: every tile is laid twice, at two scales and places, and a slow noise chooses between them: no pier shows the same stain every two metres)
  vec2 uv2 = uvt.yx * 0.71 + vec2(0.37, 0.61); float tm = smoothstep(0.38, 0.62, vnoise(vLocal * 0.37 + 11.0));
  vec3 dA = mix(texture2D(tDiffA, uvt).rgb, texture2D(tDiffA, uv2).rgb, tm), dB = mix(texture2D(tDiffB, uvt).rgb, texture2D(tDiffB, uv2).rgb, tm), aA = mix(texture2D(tArmA, uvt).rgb, texture2D(tArmA, uv2).rgb, tm), aB = mix(texture2D(tArmB, uvt).rgb, texture2D(tArmB, uv2).rgb, tm);
  vec3 nA = texture2D(tNorA, uvt).xyz * 2.0 - 1.0, nB = texture2D(tNorB, uvt).xyz * 2.0 - 1.0; { vec3 n2 = texture2D(tNorA, uv2).xyz * 2.0 - 1.0, n3 = texture2D(tNorB, uv2).xyz * 2.0 - 1.0; nA = mix(nA, vec3(n2.y, n2.x, n2.z), tm); nB = mix(nB, vec3(n3.y, n3.x, n3.z), tm); }
  vec3 alb = conc ? dA * 1.05 : dB * 1.4, arm = conc ? aA : aB, nm = conc ? nA : nB;      // (the two sets' means are 0.20 and 0.16: concrete 0.21 and paint 0.22 before the rain)
  alb = mix(vec3(0.5), alb, uTex); arm = mix(vec3(1.0, 0.6, 0.0), arm, uTex); nm = mix(vec3(0.0, 0.0, 1.0), nm, uTex);
  float rough = clamp(arm.g * rScale, 0.04, 1.0), ao = arm.r;
  if (kind == 2) { alb = vec3(0.56, 0.58, 0.60) * (0.8 + 0.4 * dB.g * 2.0); rough = clamp(0.38 * rScale * 2.0 * (0.7 + 0.6 * aB.g), 0.08, 1.0); nm = mix(vec3(0.0, 0.0, 1.0), nm, 0.35); }
  else if (kind == 3) { alb = vec3(0.03); rough = 0.05; nm = vec3(0.0, 0.0, 1.0); ao = 1.0; }
  else if (kind == 6) { alb = vec3(0.80, 0.82, 0.84) * (0.9 + 0.1 * aB.g); rough = 0.34; nm = mix(vec3(0.0, 0.0, 1.0), nm, 0.15); ao = 1.0; }
  else if (kind == 8) { alb = vec3(0.02); rough = 0.2; nm = vec3(0.0, 0.0, 1.0); }
  else if (kind == 9) { alb = vec3(0.035); rough = 0.75; }
  else if (kind == 10) { alb = vec3(0.60, 0.59, 0.54) * (0.8 + 0.4 * aB.g); rough = 0.6; nm = mix(vec3(0.0, 0.0, 1.0), nm, 0.3); }
  alb *= tint * (0.86 + 0.28 * vnoise(vLocal * 0.19 + 4.0));
  // (ROUND 2) concrete as it was cast: a pour line every 1.2 m of height, form-tie holes every 0.6 m along them (what a pier is at eight metres); gone where a pixel is wider than a hole
  if (kind == 0 && abs(Ng.y) < 0.5) { float vis = 1.0 - smoothstep(0.012, 0.035, fw); if (vis > 0.0) { vec2 q = vec2(vUv.x / 0.6, (vLocal.y + 0.35) / 1.2), c = fract(q) - 0.5; float hole = 1.0 - smoothstep(0.016, 0.024, length(c * vec2(0.6, 1.2))), line = 1.0 - smoothstep(0.004, 0.012, abs(c.y) * 1.2 - 0.59);
      float streak = hole > 0.0 ? 0.0 : smoothstep(0.03, 0.0, abs(c.x) * 0.6) * smoothstep(0.0, -0.45, c.y) * step(c.y, 0.0) * step(0.55, h21(floor(q) + 3.0));      // a weep under some of the holes
      alb *= 1.0 - vis * (0.72 * hole + 0.3 * line + 0.22 * streak); rough = mix(rough, 0.9, vis * hole); } }
  // rain and time: runs down what stands, films on what lies, damp under what covers; stains; rust on steel
  float run = vnoise(vec3(vLocal.x * 2.3, vLocal.y * 0.21, vLocal.z * 2.3) + 7.0), fine = vnoise(vec3(vLocal.x * 9.0, vLocal.y * 1.1, vLocal.z * 9.0) + 2.0), blot = vnoise(vLocal * 0.41 + 3.1);
  float upF = Ng.y, wet = upF > 0.5 ? smoothstep(0.30, 0.62, blot * 0.7 + fine * 0.3) : upF < -0.5 ? 0.35 * smoothstep(0.45, 0.8, blot) : smoothstep(0.38, 0.72, run * 0.75 + fine * 0.25);
  if (kind <= 2 || kind == 4 || kind == 10) { float st = smoothstep(0.50, 0.85, run * 0.6 + blot * 0.4); alb *= mix(1.0, 0.55, st * rust);
    if (kind == 1 || kind == 5 || kind == 7) { float rm = smoothstep(1.02 - rust * 0.62, 1.22 - rust * 0.62, blot * 0.55 + run * 0.3 + fine * 0.35); alb = mix(alb, vec3(0.20, 0.082, 0.034) * (0.6 + 0.9 * fine), rm); rough = mix(rough, 0.85, rm * 0.7); metal *= 1.0 - rm; }
    alb *= mix(0.84, 0.55, wet); rough = mix(rough * 0.8, conc && upF < 0.5 ? 0.24 : 0.07, wet * 0.86); nm = mix(nm, vec3(0.0, 0.0, 1.0), wet * 0.6); }      // (everything is damp; where water runs or stands it is dark and it shines)
  // (ROUND 2, the critic's finding 8: a soffit seen from four metres: lime that has wept along the casting joints, which lie the way the lens flies, and damp that has spread from the gutters)
  if (kind == 0 && upF < -0.5) { float j = smoothstep(0.86, 0.97, vnoise(vec3(vLocal.x * 1.9 + 3.0, 0.5, vLocal.z * 0.07))) * (0.45 + 0.55 * vnoise(vec3(vLocal.x * 11.0, 0.0, vLocal.z * 0.5)));
    alb = mix(alb, vec3(0.30, 0.31, 0.30), j * 0.6); alb *= 1.0 - 0.34 * smoothstep(0.5, 0.78, vnoise(vec3(vLocal.x * 0.8, 1.0, vLocal.z * 0.8) + 9.0)); }
  vec3 N = fw > 0.0 ? perturb(Ng, nm, vWorld, uvm) : Ng;
  // (ROUND 3, the critic: "the piers are still plain slabs": upright concrete was cast against BOARDS: a board every 14 cm, each a shade of its own in every lift, a fin of
  //  grout where two met: the face tilts a little either side of each joint. The boards stand upright whatever way the face's own u runs. Gone where a pixel is wider than a joint.)
  if (kind == 0 && abs(Ng.y) < 0.5) { float visB = 1.0 - smoothstep(0.015, 0.05, fw); if (visB > 0.0) { vec2 tb = normalize(vec2(Ng.z, -Ng.x)); float bx = dot(vLocal.xz, tb) / 0.14, bi = floor(bx), bf = fract(bx), e = min(bf, 1.0 - bf);
      float joint = 1.0 - smoothstep(0.0, 0.06, e), tone = h21(vec2(bi, floor((vLocal.y + 0.35) / 1.2)) + 7.0);
      alb *= 1.0 - visB * (0.14 * joint + 0.16 * (tone - 0.5)); N = normalize(N + vec3(tb.x, 0.0, tb.y) * (visB * (1.0 - smoothstep(0.0, 0.16, e)) * (bf < 0.5 ? -0.22 : 0.22))); } }
  // ---- facades: rows of lit slits and strips, as many as a block has floors; what is too small to see as a pane is its average ----
  vec3 em = vEm;
  if (kind == 4) { vec2 cs = vec2(2.6, 3.4), c = floor(vUv / cs), f = fract(vUv / cs); float hs = h21(c * 1.37 + 11.0), ht = h21(c * 0.71 + 5.0), row = h21(vec2(c.y, 7.0 + floor(c.x / 5.0))), on = step(0.80, hs * 0.75 + row * 0.25), warm = step(0.90, ht);
    float wn = step(0.26, f.x) * step(f.x, 0.74) * step(0.56, f.y) * step(f.y, 0.67), aa = smoothstep(0.35, 1.0, fw / cs.x);
    vec3 wc = mix(vec3(0.84, 0.92, 1.0) * 3.2, vec3(1.0, 0.60, 0.24) * 4.5, warm) * (0.35 + 0.9 * h21(c + 3.0));
    em += wc * on * mix(wn, 0.48 * 0.11, aa) * step(Ng.y * Ng.y, 0.25);
    float seam = max(step(0.985, f.x), step(0.975, f.y)); alb *= 1.0 - 0.45 * seam * (1.0 - aa); if (wn > 0.5 && aa < 0.5) { alb = vec3(0.02); rough = 0.08; N = Ng; } }
  // ---- light ----
  float f0 = mix(0.04, 0.6, metal); vec3 specC = mix(vec3(1.0), alb, metal), diffC = alb * (1.0 - metal); float a = max(rough * rough, 0.006);
  // (ROUND 2: a rail or a cable thinner than a pixel turns its whole round to the lens inside one pixel: its glint then is that of a rough thing, steady, not a spark that
  //  comes and goes from frame to frame: the critic's finding 5)
  { vec3 dnx = dFdx(Ng), dny = dFdy(Ng); float gv = dot(dnx, dnx) + dot(dny, dny); a = sqrt(min(a * a + min(0.5 * gv, 0.20), 1.0)); rough = max(rough, sqrt(a)); }
  vec3 E = mix(uGround, uSky, 0.5 + 0.5 * N.y) * mix(0.35, 1.0, seen) * ao + vLit + uEyeCol * vEye, S = vec3(0.0);
  { vec3 L = -uMoonDir; float nl = max(dot(N, L), 0.0); E += uMoonCol * nl * seen; S += uMoonCol * ggx(N, V, L, max(a, conc ? 0.16 : 0.05), f0) * seen; }
  for (int i = 0; i < ${NS}; i++) { vec3 d = uSpotPos[i].xyz - vWorld; float r2 = dot(d, d), rg = uSpotPos[i].w; if (r2 > rg * rg) continue; float r = sqrt(r2); vec3 L = d / r;
    float cone = smoothstep(uSpotDir[i].w, uSpotCol[i].w, dot(-L, uSpotDir[i].xyz)); if (cone <= 0.0) continue; float fall = 1.0 - smoothstep(rg * 0.75, rg, r);
    vec3 c = uSpotCol[i].rgb * cone * fall / max(r2, 0.25) * mix(0.25, 1.0, seen); E += c * max(dot(N, L), 0.0); S += c * ggx(N, V, L, max(a, 0.03), f0); }
  for (int i = 0; i < ${NP}; i++) { float rg = uPtPos[i].w; if (rg <= 0.0) continue; vec3 d = uPtPos[i].xyz - vWorld; float r2 = dot(d, d); if (r2 > rg * rg) continue; float r = sqrt(r2); vec3 L = d / r;
    vec3 c = uPtCol[i] * (1.0 - smoothstep(rg * 0.6, rg, r)) / max(r2, 0.09); if (i == 0) E += c * max(dot(N, L), 0.0); S += c * ggx(N, V, L, max(a, 0.045), f0); }
  // the mirror of the wet: the sky, the wall, the yard
  vec3 R = reflect(-V, N); float nv = max(dot(N, V), 0.0), Fr = f0 + (max(1.0 - rough, f0) - f0) * pow(1.0 - nv, 5.0);
  vec3 refl = envAt(R, vLocal, rough) * Fr * mix(0.3, 1.0, seen) * mix(1.0, ao, 0.5);
  vec3 lit = diffC * E / PI + specC * (S + refl);
  float eL = max(em.r, max(em.g, em.b)), lL = max(lit.r, max(lit.g, lit.b));
  gl_FragColor = vec4(lit + em, eL > 0.0 ? lL / (lL + eL) : 1.0);
}`;

/** The material. tex: { diffA, norA, armA, diffB, norB, armB } (THREE.Texture; any may be null: a flat grey stands in). */
export function metroMaterial(tex = {}) {
  const V4 = n => Array.from({ length: n }, () => new THREE.Vector4()), V3 = n => Array.from({ length: n }, () => new THREE.Vector3());
  const white = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); white.needsUpdate = true; const flat = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); flat.needsUpdate = true;
  const arm = new THREE.DataTexture(new Uint8Array([255, 150, 0, 255]), 1, 1); arm.needsUpdate = true;
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, fog: false, side: THREE.FrontSide,
    uniforms: { tDiffA: { value: tex.diffA || white }, tNorA: { value: tex.norA || flat }, tArmA: { value: tex.armA || arm }, tDiffB: { value: tex.diffB || white }, tNorB: { value: tex.norB || flat }, tArmB: { value: tex.armB || arm }, tSign: { value: white },
      uTex: { value: tex.diffA && tex.diffB ? 1 : 0 }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) }, uMoonCol: { value: new THREE.Vector3() }, uSky: { value: new THREE.Vector3() }, uGround: { value: new THREE.Vector3() },
      uWallGlow: { value: new THREE.Vector3(0.50, 0.55, 0.60) }, uYardGlow: { value: new THREE.Vector3(0.9, 0.52, 0.2) }, uWallZ: { value: 76 }, uWallTop: { value: 161 },
      uSpotPos: { value: V4(NS) }, uSpotDir: { value: V4(NS) }, uSpotCol: { value: V4(NS) }, uPtPos: { value: V4(NP) }, uPtCol: { value: V3(NP) }, uSample: { value: 0 }, uFrame: { value: 0 }, uO2: { value: new THREE.Vector3(...O2_ORIGIN) }, uThin: { value: 3 / 1080 }, uOwnJit: { value: new THREE.Vector2(0, 0) }, uEyeCol: { value: new THREE.Vector3(0.8, 0.9, 1.0) } } });
}

/** The same material for the signs' mesh: it shares every uniform, and stands a hair before what it is painted on (a polygon offset holds at any depth precision). */
export function signMaterial(mat, atlas) { mat.uniforms.tSign.value = atlas; return new THREE.ShaderMaterial({ vertexShader: mat.vertexShader, fragmentShader: mat.fragmentShader, fog: false, side: THREE.FrontSide, uniforms: mat.uniforms, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); }

// ---- ROUND 2, THE LADDERS (the critic's finding 2), the part of the cause that can be reached from here ----
// The engine gives every sub-frame an instant inside the shutter (ctx.rand(0)) and a sub-pixel offset (tent(ctx.rand(1)), tent(ctx.rand(2)): ctx.jitter), each a
// stratified set of its own, PAIRED BY CHANCE (N rooks). A bright glass with a hard edge that crosses the pixel rows during the exposure is on each row for a
// handful of sub-frames in a row, and how many of those few have their offset up and how many down is chance: rows with more beside rows with less: the ladder.
// A lamp's glass (the vertices kit.js thin() has marked: aW.w != 0) therefore takes its offset from the INSTANT: the k-th instant of the shutter gets the k-th
// point of a golden sequence (the same triangle distribution, so the same edge at rest); any run of neighbouring instants then has its offsets spread evenly, and
// every row of the streak gets its share. The glass moves against its housing by the difference of two sub-pixel offsets in a sub-frame (never 2 px, 0.6 px RMS):
// its edge is a pixel softer than its housing's. What this does not reach: the lens's point of the sub-frame (a lamp out of focus) and every other system's lamps:
// those are the engine's (lab/v11/open2/metro/DECISIONS.md, ROUND 2, 2). Off: ?k={"o2":{"metro":{"noOwnJit":1}}}.
const tent = u => (u < 0.5 ? Math.sqrt(2 * u) - 1 : 1 - Math.sqrt(2 - 2 * u));
/** Call it from a mesh's onBeforeRender (the engine has set ctx.jitter for this sub-frame by then). ctx = engine.ctx; w, h = the frame in pixels. */
export function ownJitter(mat, ctx, w, h) {
  const v = mat.uniforms.uOwnJit.value, on = ctx && ctx.spp > 1 && ctx.jitter && w > 0 && h > 0 && typeof ctx.rand === 'function', key = on ? ctx.frame * 4096 + ctx.sample : -1;
  if (mat._ownKey === key) return; mat._ownKey = key;
  if (!on) { if (v.x || v.y) { v.set(0, 0); mat.uniformsNeedUpdate = true; } return; }
  const n = ctx.spp, k = Math.min(n - 1, Math.max(0, Math.floor(ctx.rand(0) * n))), mx = tent((0.5 + k * 0.41421356237309503) % 1), my = tent((0.5 + k * 0.6180339887498949) % 1);
  v.set(2 * (mx - ctx.jitter[0]) / w, 2 * (my - ctx.jitter[1]) / h); mat.uniformsNeedUpdate = true;
}

/** The light table of one instant into the material's uniforms. T = rig.lightsAt(frame); own = [{ pos [x, y, z] (O2), col [r, g, b] x candela, range }] (the city's own lamps nearest the lens). */
export function setLights(mat, T, frame, sample, own = [], X = null) {
  const u = mat.uniforms, O = O2_ORIGIN, sky = T.ambient.sky, gr = T.ambient.ground, lv = T.ambient.level;
  // (X: { height: the frame's height in pixels, thin: the least size of a lamp's glass in pixels (3.2; 0: as built), eye: [r, g, b] what THE EYE's face sends now, as a share of its full light })
  if (X) { if (X.height) u.uThin.value = (X.thin ?? 3.2) / X.height; if (X.eye) u.uEyeCol.value.set(X.eye[0], X.eye[1], X.eye[2]); }
  u.uMoonDir.value.set(T.moon.dir[0], T.moon.dir[1], T.moon.dir[2]).normalize(); u.uMoonCol.value.set(T.moon.color[0], T.moon.color[1], T.moon.color[2]).multiplyScalar(T.moon.lux);
  u.uSky.value.set(sky[0], sky[1], sky[2]).multiplyScalar(lv); u.uGround.value.set(gr[0], gr[1], gr[2]).multiplyScalar(lv); u.uSample.value = sample; u.uFrame.value = frame;
  const spots = [...T.masts, ...T.lamps, ...T.search]; for (let i = 0; i < NS; i++) { const L = spots[i], P = u.uSpotPos.value[i], D = u.uSpotDir.value[i], C = u.uSpotCol.value[i];
    if (!L) { P.set(0, 0, 0, 0); continue; } const dx = L.to[0] - L.pos[0], dy = L.to[1] - L.pos[1], dz = L.to[2] - L.pos[2], l = Math.hypot(dx, dy, dz) || 1;
    P.set(L.pos[0] + O[0], L.pos[1] + O[1], L.pos[2] + O[2], L.range); D.set(dx / l, dy / l, dz / l, Math.cos(L.cone)); C.set(L.color[0] * L.cd, L.color[1] * L.cd, L.color[2] * L.cd, Math.cos(L.cone * 0.6)); }
  const G = T.gate; u.uPtPos.value[0].set(G.pos[0] + O[0], G.pos[1] + O[1], G.pos[2] + O[2], G.range); u.uPtCol.value[0].set(G.color[0] * G.cd, G.color[1] * G.cd, G.color[2] * G.cd);
  for (let i = 1; i < NP; i++) { const L = own[i - 1]; if (!L) { u.uPtPos.value[i].set(0, 0, 0, 0); continue; } u.uPtPos.value[i].set(L.pos[0] + O[0], L.pos[1] + O[1], L.pos[2] + O[2], L.range); u.uPtCol.value[i].set(L.col[0], L.col[1], L.col[2]); }
}

/** The two texture sets from the library (CC0, Poly Haven: assets/TEXTURES.md): board-formed concrete and painted steel going to rust. */
export async function loadTextures(renderer) {
  const L = new THREE.TextureLoader(), an = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const one = async (set, map, srgb) => { try { const t = await L.loadAsync(`/assets/textures/${set}/${set}_${map}_2k.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; } catch (e) { console.warn('[open2] metro: texture missing', set, map); return null; } };
  const [diffA, norA, armA, diffB, norB, armB] = await Promise.all([one('concrete_layers_02', 'diff', true), one('concrete_layers_02', 'nor_gl'), one('concrete_layers_02', 'arm'), one('rusty_metal_sheet', 'diff', true), one('rusty_metal_sheet', 'nor_gl'), one('rusty_metal_sheet', 'arm')]);
  return { diffA, norA, armA, diffB, norB, armB };
}
