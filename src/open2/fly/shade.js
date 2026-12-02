// shade.js (v11 r3 open2, system `fly`). How the fly is LIT and what it is made of. Two materials: the body (cuticle with its dust and its metal, the compound
// eyes facet by facet, bristles lit as hairs, the soft and the pale parts) and the wings (a membrane a few hundred nanometres thick: veins, a film of colour by
// interference, and LIGHT THAT COMES THROUGH IT).
// It does not use three's light loop (bible, section 6): the lights are uniforms, given in the FLY'S OWN FRAME (units of its body) and turned into view space in
// the shader by the model-view matrix of the very sub-frame (the engine moves the lens across the aperture after the film has posed it: at the macro that is 2 mm).
//   makeFlyMaterials({ wingTex }) -> { body, wing, depth, distance, U }        setLights(U, rig)  (see fly.js lightsFor)
import * as THREE from 'three';
import { NB, wingLead, wingTrail, WING_Z, WING_EDGE } from './model.js';

export const NPL = 5;
const LIGHTS = /* glsl */`
#define NPL ${NPL}
uniform vec3 uPLp[NPL];      // point lights: where (the fly's own units)
uniform vec3 uPLc[NPL];      // colour x candela
uniform vec4 uPLk[NPL];      // x: range (m, 0 = none)  y: 1 = the body throws no shadow from it (a fill)
uniform vec3 uDLd, uDLc;     // one parallel light: the way TO it, colour x lux
uniform vec3 uSky, uGnd, uUp;      // the hemisphere (three's units: colour x intensity) and its up
uniform vec4 uPlane;         // what it stands on or is near: n.xyz, d (units): the height of a point is dot(n, p) + d
uniform vec3 uEnvA, uEnvB, uEnvC;      // what its shine holds: towards that surface, at the horizon, out in the open
uniform float uL, uExp;      // metres a unit; an overall level
uniform sampler2D tSh0, tSh1;      // ITS OWN SHADOWS: the distance from a light to the nearest of its body, seen from that light (animal.js castOwn)
uniform mat4 uShM0, uShM1, uShV0, uShV1;      // the fly's units -> that light's clip space; -> that light's view (metres)
uniform vec4 uShP0, uShP1;      // x: the distance the map counts from, y: the span it holds (metres), z: 1 = on, w: the bias (metres)
uniform vec4 uShSlot;        // for each of the first four point lights: 0 = no map (the four balls), 1 = map 0, 2 = map 1
uniform mat4 modelViewMatrix;
const float PI = 3.14159265;
const vec4 OCC[4] = vec4[4](vec4(0.0, 0.02, 0.385, 0.125), vec4(0.0, 0.03, 0.10, 0.165), vec4(0.0, 0.0, -0.18, 0.150), vec4(0.0, -0.012, -0.37, 0.120));
float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1, 0, 0)), f.x), mix(h13(i + vec3(0, 1, 0)), h13(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h13(i + vec3(0, 0, 1)), h13(i + vec3(1, 0, 1)), f.x), mix(h13(i + vec3(0, 1, 1)), h13(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return 0.5 * vnoise(p) + 0.3 * vnoise(p * 2.07 + 11.3) + 0.2 * vnoise(p * 4.31 + 27.1); }
// how much of a light reaches a point past the fly's own body (four balls; soft): po, lo in the fly's units
float occ(vec3 po, vec3 lo) { vec3 d = lo - po; float len = length(d); d /= max(len, 1e-6); float o = 1.0;
  for (int i = 0; i < 4; i++) { vec3 c = OCC[i].xyz - po; float r = OCC[i].w, t = clamp(dot(c, d), 0.0, len), dist = length(c - d * t), self = smoothstep(r * 0.95, r * 1.35, length(c));
    o *= mix(1.0, smoothstep(r * 0.70, r * 1.12, dist), self * step(1e-4, t)); }
  return o; }
float shMap(sampler2D t, mat4 M, mat4 Vw, vec4 P, vec3 po) { vec4 c = M * vec4(po, 1.0); if (c.w <= 0.0) return 1.0; vec2 uv = c.xy / c.w * 0.5 + 0.5; if (uv.x < 0.002 || uv.x > 0.998 || uv.y < 0.002 || uv.y > 0.998) return 1.0;
  float d = (length((Vw * vec4(po, 1.0)).xyz) - P.x) / P.y, b = P.w / P.y, o = 0.0; vec2 tx = 1.0 / vec2(textureSize(t, 0));
  for (int i = 0; i < 5; i++) { vec2 q = i == 0 ? vec2(0.0) : vec2(i == 1 || i == 2 ? 1.0 : -1.0, i == 1 || i == 3 ? 1.0 : -1.0) * 0.8; o += smoothstep(-b, b * 0.5, texture2D(t, uv + q * tx).r - d + b * 1.5); } return o * 0.2; }
// what reaches a point from point light i: by its own shadow map if that light has one, else past the four balls
float shade(int i, vec3 po) { float sl = i < 4 ? uShSlot[i] : 0.0; if (sl > 1.5 && uShP1.z > 0.5) return shMap(tSh1, uShM1, uShV1, uShP1, po); if (sl > 0.5 && uShP0.z > 0.5) return shMap(tSh0, uShM0, uShV0, uShP0, po); return occ(po, uPLp[i]); }
float D_GGX(float a2, float NoH) { float d = NoH * NoH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
float V_Smith(float a2, float NoV, float NoL) { float gv = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2), gl = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2); return 0.5 / max(gv + gl, 1e-5); }
vec3 envCol(vec3 R, float rough, vec3 upV) { float h = dot(R, upV), w = 0.10 + rough * 0.9; return mix(uEnvA, mix(uEnvB, uEnvC, smoothstep(0.0, 0.9, h)), smoothstep(-w, w, h)); }
// a bump from a height (metres) by screen differences
vec3 perturb(vec3 P, vec3 N, float h, float k) { vec3 sx = dFdx(P), sy = dFdy(P), R1 = cross(sy, N), R2 = cross(N, sx); float det = dot(sx, R1); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); return normalize(abs(det) * N - k * g); }
// interference in a film d nanometres thick, index 1.56: what it sends back, per colour (each averaged over its band)
vec3 thinFilm(float cosI, float d) { float n = 1.56, ct = sqrt(max(1.0 - (1.0 - cosI * cosI) / (n * n), 0.0)), F = 0.0479 + 0.9521 * pow(1.0 - cosI, 5.0), ph = 4.0 * PI * n * d * ct; vec3 o = vec3(0.0);
  for (int k = 0; k < 3; k++) { float s = float(k - 1) * 22.0; vec3 dl = ph / (vec3(612.0, 545.0, 462.0) + s); o += 2.0 * F * (1.0 - cos(dl)) / (1.0 + F * F - 2.0 * F * cos(dl)); }
  return o / 3.0; }
`;

const BODY_VERT = /* glsl */`
uniform mat4 uBones[${NB}];
attribute vec4 aP; attribute vec4 aBM;
varying vec3 vVP, vVN, vObj, vObjN, vObjV, vFly; varying vec4 vP, vBM;
uniform float uShed;
void main() { mat4 B = uBones[int(aBM.x + 0.5)]; vec3 pp = position; if (aBM.y > 7.5) pp = mix(pp, aP.xyz, uShed); vec4 p = B * vec4(pp, 1.0); vec3 n = mat3(B) * normal; vec4 mv = modelViewMatrix * p;
  vVP = mv.xyz; vVN = mat3(modelViewMatrix) * n; vObj = position; vObjN = normal; vFly = p.xyz; vP = aP; vBM = aBM;
  vObjV = transpose(mat3(B)) * (transpose(mat3(modelViewMatrix)) * (-mv.xyz));      // the way to the lens, in the piece's own frame (for what changes with the angle it is seen at)
  gl_Position = projectionMatrix * mv; }
`;
const BODY_FRAG = /* glsl */`
${LIGHTS}
uniform float uFacet, uFacetBump, uSeg[4], uDust, uHair;
varying vec3 vVP, vVN, vObj, vObjN, vObjV, vFly; varying vec4 vP, vBM;
struct Surf { vec3 alb; vec3 f0; float rough; vec3 sss; float fuzz; float ao; };
vec3 brdf(vec3 N, vec3 V, vec3 L, Surf s) { float NoL = dot(N, L), a = s.rough * s.rough, a2 = a * a; vec3 o = vec3(0.0);
  if (NoL > 0.0) { vec3 H = normalize(V + L); float NoH = clamp(dot(N, H), 0.0, 1.0), VoH = clamp(dot(V, H), 0.0, 1.0), NoV = clamp(dot(N, V), 1e-3, 1.0); vec3 F = s.f0 + (1.0 - s.f0) * pow(1.0 - VoH, 5.0);
    o += (s.alb * (1.0 - max(F.r, max(F.g, F.b))) / PI + F * min(D_GGX(a2, NoH) * V_Smith(a2, NoV, NoL), 60.0)) * NoL;
    o += s.fuzz * (0.25 + s.alb) * pow(1.0 - NoV, 3.0) * NoL * 0.07; }
  o += s.sss * (clamp(-NoL, 0.0, 1.0) * 0.55 + pow(clamp(NoL * 0.5 + 0.5, 0.0, 1.0), 2.0) * 0.30) / PI;
  return o; }
vec3 lit(vec3 N, vec3 V, Surf s) { vec3 col = vec3(0.0), upV = normalize(mat3(modelViewMatrix) * uUp);
  for (int i = 0; i < NPL; i++) { if (uPLc[i].r + uPLc[i].g + uPLc[i].b < 1e-7) continue; vec3 Lv = (modelViewMatrix * vec4(uPLp[i], 1.0)).xyz - vVP; float d2 = dot(Lv, Lv), d = sqrt(d2), rg = uPLk[i].x, win = rg > 0.0 ? pow(clamp(1.0 - pow(d / rg, 4.0), 0.0, 1.0), 2.0) : 1.0;
    vec3 Li = uPLc[i] * win / max(d2, 1e-8); Li *= mix(shade(i, vFly), 1.0, uPLk[i].y); col += brdf(N, V, Lv / d, s) * Li; }
  if (uDLc.r + uDLc.g + uDLc.b > 1e-7) { vec3 L = normalize(mat3(modelViewMatrix) * uDLd); col += brdf(N, V, L, s) * uDLc * occ(vFly, vFly + uDLd * 4.0); }
  float h = (dot(uPlane.xyz, vFly) + uPlane.w), near = smoothstep(0.0, 0.45, h), up = dot(N, upV), NoV = clamp(dot(N, V), 1e-3, 1.0);
  col += s.alb * mix(uGnd, uSky * mix(0.55, 1.0, near), 0.5 + 0.5 * up) / PI * s.ao;
  vec3 F = s.f0 + (max(vec3(1.0 - s.rough), s.f0) - s.f0) * pow(1.0 - NoV, 5.0); col += envCol(reflect(-V, N), s.rough, upV) * F * mix(0.5, 1.0, s.ao);
  return col; }
void main() {
  int mat = int(vBM.y + 0.5), kind = int(vP.z + 0.5); vec3 V = normalize(-vVP), col;
  if (mat == 5) {      // ---- a bristle: lit as a hair along its tangent; thin and brown where the light comes through it ----
    vec3 T = normalize(vVN); float t = vP.x, TV = dot(T, V), sTV = sqrt(max(1.0 - TV * TV, 0.0)); vec3 alb = mix(vec3(0.0055, 0.0045, 0.0038), vec3(0.022, 0.013, 0.007), t * t), acc = vec3(0.0), Vp = normalize(V - T * TV);
    for (int i = 0; i < NPL; i++) { if (uPLc[i].r + uPLc[i].g + uPLc[i].b < 1e-7) continue; vec3 Lv = (modelViewMatrix * vec4(uPLp[i], 1.0)).xyz - vVP; float d2 = dot(Lv, Lv), d = sqrt(d2), rg = uPLk[i].x, win = rg > 0.0 ? pow(clamp(1.0 - pow(d / rg, 4.0), 0.0, 1.0), 2.0) : 1.0;
      vec3 L = Lv / d, Li = uPLc[i] * win / max(d2, 1e-8) * mix(shade(i, vFly), 1.0, uPLk[i].y); float TL = dot(T, L), sTL = sqrt(max(1.0 - TL * TL, 0.0)), cph = dot(normalize(L - T * TL + 1e-5), Vp), same = sqrt(clamp(0.5 + 0.5 * cph, 0.0, 1.0)), cone = max(sTL * sTV - TL * TV, 0.0);
      acc += Li * (alb * sTL * (0.35 + 0.65 * same) / PI + vec3(0.92, 0.88, 0.82) * (0.030 * pow(cone, 60.0) + 0.003 * pow(cone, 10.0)) * sTL * (0.10 + 0.90 * same) + vec3(1.0, 0.46, 0.14) * (0.004 + 0.05 * t * t) * pow(clamp(-cph, 0.0, 1.0), 2.0) * sTL * 0.20) * uHair; }
    if (uDLc.r + uDLc.g + uDLc.b > 1e-7) { vec3 L = normalize(mat3(modelViewMatrix) * uDLd); float TL = dot(T, L), sTL = sqrt(max(1.0 - TL * TL, 0.0)), cph = dot(normalize(L - T * TL + 1e-5), Vp), same = sqrt(clamp(0.5 + 0.5 * cph, 0.0, 1.0)), cone = max(sTL * sTV - TL * TV, 0.0);
      acc += uDLc * occ(vFly, vFly + uDLd * 4.0) * (alb * sTL * (0.35 + 0.65 * same) / PI + vec3(0.92, 0.88, 0.82) * 0.030 * pow(cone, 60.0) * sTL * (0.10 + 0.90 * same)) * uHair; }
    acc += alb * mix(uGnd, uSky, 0.5) / PI + envCol(reflect(-V, Vp), 0.4, normalize(mat3(modelViewMatrix) * uPlane.xyz)) * 0.012;
    gl_FragColor = vec4(acc * uExp, 1.0); return; }
  if (mat == 8) {      // ---- a bead of rain: a small lens: the lamp's glint on the side it comes from, the light it gathers as a bright crescent on the far side, the night in between ----
    vec3 Nb = normalize(vVN), upV = normalize(mat3(modelViewMatrix) * uPlane.xyz), acc = vec3(0.0); float NoVb = clamp(dot(Nb, V), 0.0, 1.0), Fb = 0.02 + 0.98 * pow(1.0 - NoVb, 5.0);
    for (int i = 0; i < NPL; i++) { if (uPLc[i].r + uPLc[i].g + uPLc[i].b < 1e-7) continue; vec3 Lv = (modelViewMatrix * vec4(uPLp[i], 1.0)).xyz - vVP; float d2 = dot(Lv, Lv), d = sqrt(d2), rg = uPLk[i].x, win = rg > 0.0 ? pow(clamp(1.0 - pow(d / rg, 4.0), 0.0, 1.0), 2.0) : 1.0;
      vec3 L = Lv / d, Li = uPLc[i] * win / max(d2, 1e-8) * mix(shade(i, vFly), 1.0, uPLk[i].y), H = normalize(V + L); float NoL = dot(Nb, L), NoH = clamp(dot(Nb, H), 0.0, 1.0);
      acc += Li * (max(NoL, 0.0) * 0.03 * min(D_GGX(0.004, NoH) * 0.25, 400.0) + 0.25 * pow(clamp(-NoL, 0.0, 1.0), 5.0) * (0.25 + 0.75 * NoVb) / PI); }      // (the glint is kept a pixel wide: a smaller one would be hit by one sub-frame in five hundred, and flicker)
    acc += envCol(reflect(-V, Nb), 0.02, upV) * Fb + envCol(-reflect(-V, Nb), 0.3, upV) * 0.55 * (1.0 - Fb) * NoVb + vec3(0.004, 0.005, 0.007);
    gl_FragColor = vec4(acc * uExp, 1.0); return; }
  vec3 N = normalize(vVN), Ns = N; Surf s; s.sss = vec3(0.0); s.fuzz = 0.0; s.ao = vBM.w; vec3 on = normalize(vObjN), ov = normalize(vObjV);
  float sp = vnoise(vObj * 330.0), sp2 = vnoise(vObj * 85.0 + 5.0), NoV0 = clamp(dot(N, V), 0.0, 1.0);
  if (mat == 0) {      // ---- thorax: blue-black, dusted grey on its back, with four bare stripes; the dust is light against the lie of the coat ----
    float dors = smoothstep(-0.10, 0.30, on.y), ax = abs(vObj.x), u = vP.x;
    float st = kind == 1 ? 0.0 : clamp(smoothstep(0.017, 0.006, abs(ax - 0.031)) * smoothstep(0.34, 0.52, u) + smoothstep(0.030, 0.012, abs(ax - 0.090)) * smoothstep(0.10, 0.30, u) * (1.0 - 0.6 * smoothstep(0.50, 0.54, u) * smoothstep(0.58, 0.54, u)), 0.0, 1.0);
    float lie = 0.50 + 0.50 * dot(ov, normalize(vec3(0.0, 0.25, 1.0)));
    float under = smoothstep(0.15, -0.55, on.y); float dust = mix(mix(0.22, 0.42, under) * (0.5 + 0.5 * sp2), (1.0 - 0.92 * st) * (0.50 + 0.50 * sp2), dors) * mix(0.45, 1.10, mix(lie, 0.8, under)) * (0.70 + 0.60 * sp) * uDust;
    s.alb = mix(vec3(0.0055, 0.0075, 0.0115), vec3(0.100, 0.106, 0.114), clamp(dust, 0.0, 1.0) * 0.80); s.f0 = mix(vec3(0.045, 0.060, 0.095), vec3(0.035), clamp(dust, 0.0, 1.0)); s.rough = mix(0.30, 0.70, clamp(dust, 0.0, 1.0)); s.fuzz = dust * 0.6;
    N = perturb(vVP, N, (sp * 0.6 + sp2 * 0.4) * 2.0e-6, 1.0);
  } else if (mat == 1) {      // ---- abdomen: blue metal that turns violet at its edges, under silver dust in patches that change with the angle; each plate's hind edge bare ----
    float u = vP.x, aa = abs(vP.y) * PI, sg = u < uSeg[0] ? u / uSeg[0] : u < uSeg[1] ? (u - uSeg[0]) / (uSeg[1] - uSeg[0]) : u < uSeg[2] ? (u - uSeg[1]) / (uSeg[2] - uSeg[1]) : u < uSeg[3] ? (u - uSeg[2]) / (uSeg[3] - uSeg[2]) : (u - uSeg[3]) / (1.0 - uSeg[3]);
    float belly = smoothstep(2.18, 2.50, aa), edge = smoothstep(0.80, 0.96, sg), mid = smoothstep(0.050, 0.014, abs(vObj.x)) * (1.0 - belly);
    vec3 p = vObj * vec3(10.0, 10.0, 6.5); float n1 = fbm(p), n2 = fbm(p.zxy + 3.7), tt = n1 * (0.5 + 0.5 * ov.x * sign(vObj.x)) + n2 * (0.5 - 0.5 * ov.z) + 0.25 * n1 * n2;
    float dust = smoothstep(0.50, 0.70, tt) * (1.0 - edge) * (1.0 - 0.85 * mid) * (1.0 - belly) * (0.70 + 0.60 * sp) * uDust;
    vec3 f0 = mix(vec3(0.24, 0.085, 0.40), mix(vec3(0.040, 0.17, 0.44), vec3(0.028, 0.29, 0.34), n2), pow(NoV0, 0.8)) * (1.0 - 0.55 * edge);
    s.alb = mix(vec3(0.003, 0.005, 0.012), vec3(0.062, 0.066, 0.074), clamp(dust, 0.0, 1.0) * 0.70); s.f0 = mix(f0, vec3(0.04), clamp(dust, 0.0, 1.0) * 0.85); s.rough = mix(0.21, 0.70, clamp(dust, 0.0, 1.0)); s.fuzz = dust * 0.7;
    s.alb = mix(s.alb, vec3(0.088, 0.077, 0.063) * (0.8 + 0.4 * sp2), belly); s.f0 = mix(s.f0, vec3(0.035), belly); s.rough = mix(s.rough, 0.62, belly); s.sss = vec3(0.06, 0.035, 0.018) * belly;
    N = perturb(vVP, N, (sp * 0.5 + sp2 * 0.5) * 2.5e-6, 1.0);
  } else if (mat == 2) {      // ---- the head between and behind the eyes: silver-gold dust on the face and cheeks, a bare dark band up the brow ----
    float front = smoothstep(-0.25, 0.45, on.z), brow = smoothstep(0.030, 0.016, abs(vObj.x)) * smoothstep(0.04, 0.07, vObj.y) * front, dust = (0.25 + 0.75 * front) * (1.0 - brow) * (0.65 + 0.35 * sp2) * (0.8 + 0.4 * sp) * uDust;
    if (kind == 2 || kind == 4 || kind == 5) dust *= 0.25;
    s.alb = mix(vec3(0.008, 0.007, 0.006), mix(vec3(0.095, 0.095, 0.095), vec3(0.135, 0.118, 0.088), front), clamp(dust, 0.0, 1.0) * 0.85); s.alb = mix(s.alb, vec3(0.022, 0.008, 0.005), brow * 0.8);
    s.f0 = vec3(0.045); s.rough = mix(0.34, 0.75, clamp(dust, 0.0, 1.0)); s.fuzz = dust;
    N = perturb(vVP, N, sp * 2.0e-6, 1.0);
  } else if (mat == 3) {      // ---- A COMPOUND EYE: a lattice of six-sided lenses on its sphere; each lens is a small dome with its own glint; where the lens looks straight down a facet, the dark of the eye looks back ----
    vec3 d = normalize(vP.xyz); float th = acos(clamp(d.x, -1.0, 1.0)); vec2 q = th * normalize(d.yz + vec2(1e-5)) * uFacet;
    const vec2 hs = vec2(1.0, 1.7320508); vec4 hC = floor(vec4(q, q - vec2(0.5, 1.0)) / hs.xyxy) + 0.5, hh = vec4(q - hC.xy * hs, q - (hC.zw + 0.5) * hs); bool hA = dot(hh.xy, hh.xy) < dot(hh.zw, hh.zw); vec2 loc = hA ? hh.xy : hh.zw, hid = hA ? hC.xy : hC.zw + 0.5; float tone = 0.80 + 0.40 * h13(vec3(hid * 1.37, vP.w * 7.0 + 3.0));
    float e = max(dot(abs(loc), vec2(0.5, 0.8660254)), abs(loc.x)), rim = smoothstep(0.30, 0.485, e);
    vec2 qx = dFdx(q), qy = dFdy(q); float det = qx.x * qy.y - qx.y * qy.x, px = length(qx) + length(qy), fine = clamp(1.6 - px * 1.1, 0.0, 1.0);      // (fine: 1 while a facet is more than a pixel or two; the lattice fades where it would only shimmer)
    vec3 Px = dFdx(vVP), Py = dFdy(vVP), T1 = (Px * qy.y - Py * qx.y) / (abs(det) < 1e-12 ? 1e-12 : det), T2 = (Py * qx.x - Px * qy.x) / (abs(det) < 1e-12 ? 1e-12 : det);
    N = normalize(N + uFacetBump * fine * (loc.x * normalize(T1) + loc.y * normalize(T2)));
    float pp = smoothstep(0.78, 0.99, NoV0), band = 0.5 + 0.5 * sin(th * 5.0 + 0.6 * vnoise(d * 3.0));
    s.alb = mix(vec3(0.030, 0.0068, 0.0044), vec3(0.054, 0.0135, 0.0070), band) * mix(1.0, tone, fine) * (1.0 - 0.90 * rim * fine) * (1.0 - 0.96 * pp) * (0.85 + 0.3 * sp2);
    s.f0 = (vec3(0.024) + vec3(0.02, 0.07, 0.05) * pow(1.0 - NoV0, 2.0)) * (1.0 - 0.85 * rim * fine) * (1.0 - 0.75 * pp); s.rough = 0.16; s.sss = s.alb * 0.30; s.ao *= 1.0 - 0.35 * rim * fine;
  } else if (mat == 4) {      // ---- legs (and the three small eyes on its crown) ----
    if (kind == 3 && vP.w < 0.5 && vBM.x < 1.5) { s.alb = vec3(0.20, 0.085, 0.020); s.f0 = vec3(0.06); s.rough = 0.12; s.sss = vec3(0.2, 0.08, 0.02); }
    else { float rid = vnoise(vec3(vP.y * 60.0, vP.x * 6.0, vBM.x)), jt = (kind == 1 ? smoothstep(0.90, 0.985, vP.x) : kind == 2 ? smoothstep(0.10, 0.015, vP.x) : 0.0); s.alb = mix(vec3(0.0080, 0.0070, 0.0065), vec3(0.050, 0.030, 0.016), jt) * (0.8 + 0.4 * sp2); s.f0 = vec3(0.042); s.rough = 0.36 + 0.16 * rid; N = perturb(vVP, N, rid * 1.5e-6, 1.0); }
  } else if (mat == 6) {      // ---- soft parts: the feelers' long joint (dusted), the lips of the mouth (ridged), the palps (orange) ----
    if (kind == 1) { s.alb = vec3(0.030, 0.025, 0.021) * (0.7 + 0.6 * sp); s.f0 = vec3(0.04); s.rough = 0.80; s.fuzz = 1.0; }
    else if (kind == 2) { float rg = 0.5 + 0.5 * sin(vP.y * PI * 34.0); s.alb = vec3(0.040, 0.020, 0.013) * (0.75 + 0.25 * rg); s.f0 = vec3(0.04); s.rough = 0.42; s.sss = vec3(0.05, 0.018, 0.010); N = perturb(vVP, N, rg * 3.0e-6, 1.0); }
    else { s.alb = vec3(0.105, 0.044, 0.012) * (0.8 + 0.4 * sp2); s.f0 = vec3(0.04); s.rough = 0.5; s.sss = vec3(0.05, 0.02, 0.006); }
  } else {      // ---- pale parts: the scales behind the wings, the balancers, the pads of the feet: cream, and the light comes through them ----
    if (dot(N, V) < 0.0) N = -N; float rg = kind == 3 ? 0.5 + 0.5 * sin(vP.x * 60.0) : 1.0;
    s.alb = (kind == 4 ? vec3(0.050, 0.044, 0.034) : kind == 3 ? vec3(0.034, 0.032, 0.028) : vec3(0.060, 0.056, 0.047)) * (0.85 + 0.15 * rg); s.f0 = vec3(0.04); s.rough = 0.45; s.sss = kind == 3 ? vec3(0.010, 0.009, 0.007) : vec3(0.020, 0.017, 0.012); }
  col = lit(N, V, s);
  if (mat == 3) { Surf c; c.alb = vec3(0.0); c.f0 = vec3(0.030); c.rough = 0.10; c.sss = vec3(0.0); c.fuzz = 0.0; c.ao = s.ao; col += lit(Ns, V, c) * 0.30; }      // (the eye's own curve under its facets: a broad soft shine)
  gl_FragColor = vec4(col * uExp, 1.0);
}
`;
const CAST_VERT = /* glsl */`
uniform mat4 uBones[${NB}]; uniform float uShed; attribute vec4 aP; attribute vec4 aBM; varying float vD;
void main() { vec3 pp = position; if (aBM.y > 7.5) pp = mix(pp, aP.xyz, uShed); vec4 mv = modelViewMatrix * (uBones[int(aBM.x + 0.5)] * vec4(pp, 1.0)); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }
`;
const CAST_FRAG = /* glsl */`uniform vec2 uSpan; varying float vD; void main() { gl_FragColor = vec4((vD - uSpan.x) / uSpan.y, 0.0, 0.0, 1.0); }`;
const WING_VERT = /* glsl */`
attribute vec4 aW;      // per copy: twist (radians at the tip), side (+1 left, -1 right), its share of the picture, its phase
varying vec3 vVP, vVN, vFly; varying vec2 vUv; varying vec4 vW;
void main() { vec3 p = position; float tw = aW.x * uv.x, c = cos(tw), s = sin(tw); p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c); vec3 n = normal; n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c);
  vec4 o = instanceMatrix * vec4(p, 1.0), mv = modelViewMatrix * o; vVP = mv.xyz; vVN = mat3(modelViewMatrix) * (mat3(instanceMatrix) * n) * aW.y; vFly = o.xyz; vUv = uv; vW = aW; gl_Position = projectionMatrix * mv; }
`;
const WING_FRAG = /* glsl */`
${LIGHTS}
uniform sampler2D tWing; uniform float uSheen, uThru, uWingA, uSat, uFly;
varying vec3 vVP, vVN, vFly; varying vec2 vUv; varying vec4 vW;
void main() {
  vec4 tx = texture2D(tWing, vUv); float vein = tx.r, thick = tx.g, halo = tx.b, inw = smoothstep(0.02, 0.11, tx.g); if (max(vein, inw) < 0.01) discard; vec3 V = normalize(-vVP), N = normalize(vVN); float side = dot(N, V) < 0.0 ? -1.0 : 1.0; N *= side;
  float wr = vnoise(vec3(vUv * vec2(260.0, 130.0), 3.0)), hgt = (vein * 1.0 + halo * 0.6 + 0.10 * wr) * 9.0e-6 * side; N = perturb(vVP, N, hgt, 1.0);
  float NoV = clamp(dot(N, V), 0.03, 1.0), dnm = mix(170.0, 640.0, clamp(thick + 0.06 * (wr - 0.5), 0.0, 1.0)); vec3 film = thinFilm(NoV, dnm); film = mix(vec3(dot(film, vec3(0.3333))), film, uSat); vec3 upV = normalize(mat3(modelViewMatrix) * uUp);
  float gA = mix(0.0009, 0.05, uFly), gC = mix(8.0, 1.2, uFly);      // (in flight its shine is broad: a small bright glint on a wing that moves at 30 m/s would be a row of dots, one for each instant drawn)
  // (in flight the light that comes THROUGH it is half as much again as at rest, no more: at six times it the two fans of the beat were cream petals that hid the wall (seen); now they are veils)
  vec3 T0 = vec3(0.92, 0.88, 0.80) * (1.0 - 0.30 * halo), veinC = vec3(0.050, 0.032, 0.020), col = vec3(0.0);
  for (int i = 0; i < NPL; i++) { if (uPLc[i].r + uPLc[i].g + uPLc[i].b < 1e-7) continue; vec3 Lv = (modelViewMatrix * vec4(uPLp[i], 1.0)).xyz - vVP; float d2 = dot(Lv, Lv), d = sqrt(d2), rg = uPLk[i].x, win = rg > 0.0 ? pow(clamp(1.0 - pow(d / rg, 4.0), 0.0, 1.0), 2.0) : 1.0;
    vec3 L = Lv / d, Li = uPLc[i] * win / max(d2, 1e-8) * mix(shade(i, vFly), 1.0, uPLk[i].y); float NoL = dot(N, L);
    if (NoL > 0.0) { vec3 H = normalize(V + L); float NoH = clamp(dot(N, H), 0.0, 1.0), VoH = clamp(dot(V, H), 0.0, 1.0); vec3 fh = thinFilm(VoH, dnm); fh = mix(vec3(dot(fh, vec3(0.3333))), fh, uSat);
      col += Li * NoL * (fh * (min(D_GGX(gA, NoH) * V_Smith(gA, NoV, NoL), gC) + uSheen * (1.0 + 4.0 * uFly) * (0.30 + 0.70 * pow(NoH, 3.0)) / PI) * (1.0 - vein) + veinC * vein / PI + vec3(0.04) * vein * pow(NoH, 30.0) * (1.0 - uFly)); }
    else { float fwd = pow(clamp(dot(-L, V), 0.0, 1.0), 4.0); col += Li * (-NoL * 0.6 + 0.4) * T0 * (1.0 - film * 2.0) * (1.0 - 0.94 * vein) * uThru * (1.0 + 0.5 * uFly) * 0.011 * (1.0 + 3.0 * fwd) / PI; } }
  if (uDLc.r + uDLc.g + uDLc.b > 1e-7) { vec3 L = normalize(mat3(modelViewMatrix) * uDLd); float NoL = dot(N, L); vec3 Li = uDLc * occ(vFly, vFly + uDLd * 4.0);
    if (NoL > 0.0) { vec3 H = normalize(V + L); float NoH = clamp(dot(N, H), 0.0, 1.0); col += Li * NoL * (thinFilm(clamp(dot(V, H), 0.0, 1.0), dnm) * (min(D_GGX(gA, NoH) * V_Smith(gA, NoV, NoL), gC) + uSheen * (1.0 + 4.0 * uFly) * (0.30 + 0.70 * pow(NoH, 3.0)) / PI) * (1.0 - vein) + veinC * vein / PI); }
    else col += Li * (-NoL * 0.6 + 0.4) * T0 * (1.0 - film * 2.0) * (1.0 - 0.94 * vein) * uThru * (1.0 + 0.5 * uFly) * 0.011 * (1.0 + 3.0 * pow(clamp(dot(-L, V), 0.0, 1.0), 4.0)) / PI; }
  col += envCol(reflect(-V, N), 0.08, upV) * film * 1.3 * (1.0 - vein) + veinC * vein * mix(uGnd, uSky, 0.5 + 0.5 * dot(N, upV)) / PI;
  float a = mix(clamp(uWingA + 0.8 * (film.r + film.g + film.b) / 3.0 + 0.10 * halo, 0.0, 1.0) * inw, 0.95, vein) * vW.z;
  gl_FragColor = vec4(mix(col * inw, col, vein) * uExp * vW.z, a);
}
`;

/** The drawing of a wing: r = its veins, g = how thick the film is (the colours of the film follow it), b = the soft dark along the veins. x along the span. */
export function wingTexture(size = 2048) {
  const W = size, H = size >> 1, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, A = mk(), g = A.getContext('2d');
  const X = x => x * W, Y = z => (1 - (z - WING_Z[0]) / (WING_Z[1] - WING_Z[0])) * H, wd = w => w * W * 1.25;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  // a vein through points, its width going from w0 to w1 (drawn piece by piece so that it tapers)
  const vein = (pts, w0, w1 = w0) => { const N = 48 * (pts.length - 1), at = t => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], u2 = u * u, u3 = u2 * u;
      return [0, 1].map(k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3)); };
    for (let i = 0; i < N; i++) { const a = at(i / N), b = at((i + 1) / N); g.lineWidth = wd(w0 + (w1 - w0) * (i / N)); g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); g.stroke(); } };
  const edge = (f, x0, x1, off) => { const p = []; for (let i = 0; i <= 40; i++) { const x = x0 + (x1 - x0) * i / 40; p.push([x, f(x) + off]); } return p; };
  vein(edge(wingLead, 0.0, 0.992, -0.0045), 0.0092, 0.0046);                                                                                  // the costa, along the leading edge
  vein(edge(wingTrail, 0.02, 0.995, 0.0015), 0.0030, 0.0022);                                                                                 // the hind margin
  vein([[0.02, 0.010], [0.15, 0.058], [0.30, 0.094], [0.42, 0.120]], 0.0075, 0.0045);                                                         // Sc
  vein([[0.03, 0.006], [0.18, 0.046], [0.36, 0.084], [0.52, 0.114], [0.61, 0.130]], 0.0085, 0.0052);                                          // R1
  vein([[0.03, 0.002], [0.14, 0.026], [0.25, 0.044]], 0.0085, 0.0070);                                                                        // the radial stem
  vein([[0.25, 0.044], [0.45, 0.080], [0.68, 0.106], [0.865, 0.107]], 0.0062, 0.0042);                                                        // R2+3
  vein([[0.25, 0.044], [0.45, 0.049], [0.70, 0.047], [0.90, 0.031], [0.985, 0.012]], 0.0068, 0.0042);                                         // R4+5
  vein([[0.03, -0.004], [0.20, -0.012], [0.45, -0.022], [0.66, -0.040], [0.795, -0.062]], 0.0064, 0.0050);                                    // M ...
  vein([[0.795, -0.062], [0.835, -0.022], [0.915, 0.000], [0.985, 0.006]], 0.0050, 0.0036);                                                   // ... and its sharp bend forward to the tip
  vein([[0.47, 0.050], [0.474, 0.014], [0.476, -0.022]], 0.0046);                                                                             // r-m
  vein([[0.03, -0.010], [0.18, -0.050], [0.38, -0.104], [0.56, -0.148], [0.705, -0.196]], 0.0066, 0.0042);                                    // CuA1
  vein([[0.720, -0.049], [0.712, -0.092], [0.672, -0.132], [0.640, -0.172]], 0.0046);                                                         // dm-cu, the wavy cross vein
  vein([[0.220, -0.013], [0.218, -0.036], [0.214, -0.060]], 0.0044);                                                                          // bm-cu
  vein([[0.03, -0.014], [0.14, -0.074], [0.26, -0.128], [0.335, -0.160]], 0.0052, 0.0016);                                                    // the anal vein (it does not reach the edge)
  vein([[0.03, -0.016], [0.09, -0.078], [0.15, -0.104]], 0.0036, 0.0012);
  vein([[0.072, 0.028], [0.069, 0.050]], 0.0050);                                                                                             // the humeral cross vein
  // the costa's spines (short, leaning to the tip, two rows) and the fine fringe of the hind edge: they stand OUTSIDE the outline (the mesh reaches there)
  { let sd = 9; const Rn = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    for (let x = 0.045; x < 0.86; x += 0.0052 + 0.002 * Rn()) { const z0 = wingLead(x) - 0.003, l = (0.0075 + 0.005 * Rn()) * (1 - 0.5 * x), a = 0.75 + 0.3 * Rn(); g.lineWidth = wd(0.0016); g.beginPath(); g.moveTo(X(x), Y(z0)); g.lineTo(X(x + l * Math.sin(a)), Y(z0 + l * Math.cos(a))); g.stroke(); }
    for (let x = 0.10; x < 0.985; x += 0.0030 + 0.001 * Rn()) { const z0 = wingTrail(x) + 0.001, l = 0.0040 + 0.0025 * Rn(); g.lineWidth = wd(0.0008); g.beginPath(); g.moveTo(X(x), Y(z0)); g.lineTo(X(x + l * 0.35), Y(z0 - l)); g.stroke(); } }
  const blur = (px) => { const c = mk(), q = c.getContext('2d'); q.filter = `blur(${px}px)`; q.drawImage(A, 0, 0); return q.getImageData(0, 0, W, H).data; };
  const sharp = g.getImageData(0, 0, W, H).data, soft = blur(W / 300), broad = blur(W / 40), out = mk(), o = out.getContext('2d'), img = o.createImageData(W, H), D = img.data;
  const hsh = (x, y) => { let h = (Math.imul(x | 0, 0x9E3779B1) ^ Math.imul((y | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return (hsh(i, j) * (1 - sx) + hsh(i + 1, j) * sx) * (1 - sy) + (hsh(i, j + 1) * (1 - sx) + hsh(i + 1, j + 1) * sx) * sy; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = 4 * (y * W + x), u = x / W, z = WING_Z[0] + (1 - y / H) * (WING_Z[1] - WING_Z[0]), zl = wingLead(u), zt = wingTrail(u), across = (z - zt) / Math.max(zl - zt, 1e-4);
    // the film is thickest at the root and along the veins and thins towards the tip and the hind edge: its colours run in bands that follow the cells
    const th = 0.16 + 0.34 * (1 - u) * (1 - u) + 0.30 * Math.min(1, broad[k] / 90) + 0.22 * Math.max(0, across) * (1 - 0.5 * u) + 0.10 * (vn(u * 9, across * 5) - 0.5) + 0.05 * (vn(u * 37, across * 19) - 0.5);
    const ins = Math.max(0, Math.min(1, Math.min(zl - z, z - zt) * H / (WING_Z[1] - WING_Z[0]) / 1.5 + 0.5)) * (u <= 1.0 ? 1 : 0);      // (inside the outline: 1; g carries it: 0 outside)
    D[k] = sharp[k]; D[k + 1] = Math.max(0, Math.min(255, th * 255)) * ins; D[k + 2] = Math.min(255, soft[k] * 1.6) * ins; D[k + 3] = 255; }
  o.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 16; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
}

const v3 = () => new THREE.Vector3();
export function makeFlyMaterials({ wingTex, bones, seg }) {
  const U = { uPLp: { value: Array.from({ length: NPL }, v3) }, uPLc: { value: Array.from({ length: NPL }, v3) }, uPLk: { value: Array.from({ length: NPL }, () => new THREE.Vector4()) }, uDLd: { value: new THREE.Vector3(0, 1, 0) }, uDLc: { value: v3() },
    tSh0: { value: null }, tSh1: { value: null }, uShM0: { value: new THREE.Matrix4() }, uShM1: { value: new THREE.Matrix4() }, uShV0: { value: new THREE.Matrix4() }, uShV1: { value: new THREE.Matrix4() }, uShP0: { value: new THREE.Vector4(0, 1, 0, 0) }, uShP1: { value: new THREE.Vector4(0, 1, 0, 0) }, uShSlot: { value: new THREE.Vector4(0, 0, 0, 0) },
    uSky: { value: v3() }, uGnd: { value: v3() }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uPlane: { value: new THREE.Vector4(0, 1, 0, 1e3) }, uEnvA: { value: v3() }, uEnvB: { value: v3() }, uEnvC: { value: v3() }, uL: { value: 0.014 }, uExp: { value: 1 } };
  const body = new THREE.ShaderMaterial({ uniforms: { ...U, uBones: { value: bones }, uFacet: { value: 18 }, uFacetBump: { value: 0.28 }, uShed: { value: 0 }, uSeg: { value: seg }, uDust: { value: 1 }, uHair: { value: 1 } }, vertexShader: BODY_VERT, fragmentShader: BODY_FRAG, side: THREE.DoubleSide, fog: false });
  body.extensions = { derivatives: true }; body.name = 'open2-fly-body';
  const wing = new THREE.ShaderMaterial({ uniforms: { ...U, tWing: { value: wingTex }, uSheen: { value: 0.35 }, uThru: { value: 1.0 }, uWingA: { value: 0.07 }, uSat: { value: 0.70 }, uFly: { value: 0 } }, vertexShader: WING_VERT, fragmentShader: WING_FRAG, side: THREE.DoubleSide, fog: false, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  wing.name = 'open2-fly-wing';
  // what it throws into a shadow map (a spot's or the moon's: depth; a point light's: distance): the same bones
  const skin = m => { m.onBeforeCompile = sh => { sh.uniforms.uBones = { value: bones }; sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform mat4 uBones[${NB}]; attribute vec4 aBM;`).replace('#include <begin_vertex>', 'vec3 transformed = (uBones[int(aBM.x + 0.5)] * vec4(position, 1.0)).xyz;'); }; return m; };      // (the beads of rain are in the shadow maps even after they are shed: 23 specks)
  const depth = skin(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })), distance = skin(new THREE.MeshDistanceMaterial());
  const cast = new THREE.ShaderMaterial({ uniforms: { uBones: { value: bones }, uShed: body.uniforms.uShed, uSpan: { value: new THREE.Vector2(0, 1) } }, vertexShader: CAST_VERT, fragmentShader: CAST_FRAG, side: THREE.DoubleSide, fog: false }); cast.name = 'open2-fly-cast';
  return { body, wing, depth, distance, cast, U };
}
void wingLead; void wingTrail; void WING_EDGE;
