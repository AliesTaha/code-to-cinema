// city/light.js (v11 r3 open2, system `city`). THE LIGHT TABLE AS UNIFORMS: the heavy surfaces of robotland (the wall's skin, its windows, the plinth, the towers,
// the files' beads) do not use three's light loop (bible, section 6): they take src/open2/lights.js lightsAt(frame) as uniforms and shade with the chunk below.
// The numbers are three's own (candela, lux, a hemisphere's irradiance; Lambert = albedo x E / pi; a spot's cone as three's SpotLight has it), so that a surface of
// this module and a three.js material beside it are lit alike.
//
//   const L = cityLights();            L.uniforms  -> spread into a ShaderMaterial's uniforms (ONE object: every material of the system shares the values)
//   L.set(table, frame)                every sub-frame, from rig.lightsAt(frame)
//   LIGHT_GLSL                         uniforms + vec3 cityLit(vec3 P (O2 m), vec3 N, vec3 V, vec3 albedo, float rough, float f0, float occ, out vec3 spec)
//                                      + vec3 citySky(vec3 dir): the night's own radiance for a mirror ray (analytic: `air`'s env is not needed)
//                                      + float cityRegisterShadow(vec3 P): the Register's shadow in the moon (an analytic cylinder: bible B.1.5)
import * as THREE from 'three';
import { REGISTER, MOON, YARD, WALL } from '../map.js';

const V3 = a => new THREE.Vector3(a[0], a[1], a[2]);

export function cityLights() {
  const U = {
    uCityMoonL: { value: V3(MOON.to) }, uCityMoonE: { value: new THREE.Vector3() }, uCitySkyE: { value: new THREE.Vector3() }, uCityGndE: { value: new THREE.Vector3() },
    uCityMastP: { value: YARD.masts.map(m => new THREE.Vector3(m[0], m[1], m[2])) }, uCityMastE: { value: new THREE.Vector3() }, uCityMastC: { value: new THREE.Vector3(Math.cos(1.05), Math.cos(1.05 * 0.4), 60) },
    uCityGateP: { value: new THREE.Vector4(WALL.gate.x, 3.2, WALL.z - 1.5, 30) }, uCityGateE: { value: new THREE.Vector3() },
    uCitySrcP: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uCitySrcD: { value: [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -1, 0)] }, uCitySrcE: { value: new THREE.Vector3() }, uCitySrcC: { value: new THREE.Vector3(Math.cos(0.035), Math.cos(0.035 * 0.4), 320) },
    uCityReg: { value: new THREE.Vector4(REGISTER.centre[0], REGISTER.centre[1], REGISTER.R, REGISTER.h + 3.5) },
    uCityFill: { value: 1 },       // (how much of the moon's light is on: the place takes it down as the cell's own shaft comes up; the wall's skin keeps it: see wall.js)
    uCityLevel: { value: 1 },      // a test switch: 0 = no light at all but what a surface gives out
  };
  const _d = new THREE.Vector3();
  return { uniforms: U,
    set(T, frame) {
      U.uCityMoonL.value.set(-T.moon.dir[0], -T.moon.dir[1], -T.moon.dir[2]).normalize(); U.uCityMoonE.value.set(T.moon.color[0], T.moon.color[1], T.moon.color[2]).multiplyScalar(T.moon.lux);
      const A = T.ambient; U.uCitySkyE.value.set(A.sky[0], A.sky[1], A.sky[2]).multiplyScalar(A.level); U.uCityGndE.value.set(A.ground[0], A.ground[1], A.ground[2]).multiplyScalar(A.level);
      const M = T.masts; M.forEach((m, i) => { if (i < 4) U.uCityMastP.value[i].set(m.pos[0], m.pos[1], m.pos[2]); });
      if (M[0]) { U.uCityMastE.value.set(M[0].color[0], M[0].color[1], M[0].color[2]).multiplyScalar(M[0].cd); U.uCityMastC.value.set(Math.cos(M[0].cone), Math.cos(M[0].cone * 0.4), M[0].range); }
      const G = T.gate; U.uCityGateP.value.set(G.pos[0], G.pos[1], G.pos[2], G.range); U.uCityGateE.value.set(G.color[0], G.color[1], G.color[2]).multiplyScalar(G.cd);
      T.search.forEach((S, i) => { if (i > 1) return; U.uCitySrcP.value[i].set(S.pos[0], S.pos[1], S.pos[2]); _d.set(S.to[0] - S.pos[0], S.to[1] - S.pos[1], S.to[2] - S.pos[2]).normalize(); U.uCitySrcD.value[i].copy(_d); });
      { const S = T.search[0]; U.uCitySrcE.value.set(S.color[0], S.color[1], S.color[2]).multiplyScalar(S.cd); U.uCitySrcC.value.set(Math.cos(S.cone), Math.cos(S.cone * 0.4), S.range); }
    } };
}

export const LIGHT_GLSL = /* glsl */`
uniform vec3 uCityMoonL, uCityMoonE, uCitySkyE, uCityGndE, uCityMastP[4], uCityMastE, uCityMastC, uCityGateE, uCitySrcP[2], uCitySrcD[2], uCitySrcE, uCitySrcC;
uniform vec4 uCityGateP, uCityReg; uniform float uCityFill, uCityLevel;
const float CITY_PI = 3.14159265;
float cityAtt(float d, float cutoff) { float f = 1.0 / max(d * d, 0.01); float q = d / cutoff; q *= q; q *= q; float s = clamp(1.0 - q, 0.0, 1.0); return f * s * s; }
// the night's own radiance along a ray (the blockout's sky and what the real one is made round: the last blue low in the west; never black)
vec3 citySky(vec3 d) { float low = exp(-max(d.y, 0.0) * 5.5), west = 0.5 + 0.5 * (0.75 * d.x + 0.66 * d.z); vec3 c = 8.0 * vec3(0.006 + 0.020 * low * west, 0.009 + 0.034 * low * west, 0.018 + 0.070 * low * (0.3 + 0.7 * west));
  return d.y < 0.0 ? mix(c, vec3(0.012, 0.014, 0.018), clamp(-d.y * 6.0, 0.0, 1.0)) : c; }
// THE REGISTER'S SHADOW in the moon: a cylinder of radius R on the axis (x, z), h tall. 0 = in its shadow, 1 = in the moon; soft over 1.2 m.
float cityRegisterShadow(vec3 P) { vec2 o = P.xz - uCityReg.xy, d = normalize(uCityMoonL.xz); float t = -dot(o, d); if (t < 0.0) return 1.0;      // (the tower is behind the point, away from the moon)
  float miss = length(o + d * t) - uCityReg.z; float yAt = P.y + (t - sqrt(max(uCityReg.z * uCityReg.z - (miss + uCityReg.z) * (miss + uCityReg.z), 0.0))) * uCityMoonL.y / max(length(uCityMoonL.xz), 1e-3);
  return max(smoothstep(-0.6, 0.6, miss), smoothstep(-1.5, 1.5, yAt - uCityReg.w)); }
float cityGGX(vec3 N, vec3 V, vec3 L, float rough, float f0) { vec3 H = normalize(V + L); float nh = max(dot(N, H), 0.0), nv = max(dot(N, V), 1e-3), nl = max(dot(N, L), 0.0), a = max(rough * rough, 0.0025), a2 = a * a;
  float dd = nh * nh * (a2 - 1.0) + 1.0, D = a2 / (CITY_PI * dd * dd), k = a * 0.5, G = 1.0 / ((nv * (1.0 - k) + k) * (nl * (1.0 - k) + k)), F = f0 + (1.0 - f0) * pow(1.0 - max(dot(V, H), 0.0), 5.0); return min(D * G * F * 0.25, 40.0) * nl; }
// Everything the table throws on a point: returns the diffuse radiance; spec gets the highlights (they are not shadowed by the engine's contact shadows either way).
//   P: O2 metres. N, V: unit. occ: 0..1 what the surface's own relief hides of the sky. moonShade: 0..1 (a shadow the caller knows of; the Register's is taken here).
vec3 cityLit(vec3 P, vec3 N, vec3 V, vec3 albedo, float rough, float f0, float occ, float moonShade, out vec3 spec) {
  vec3 E = mix(uCityGndE, uCitySkyE, 0.5 + 0.5 * N.y) * occ; spec = vec3(0.0);
  float ms = moonShade * cityRegisterShadow(P) * uCityFill; vec3 em = uCityMoonE * ms; E += em * max(dot(N, uCityMoonL), 0.0); spec += em * cityGGX(N, V, uCityMoonL, rough, f0);
  for (int i = 0; i < 4; i++) { vec3 d = uCityMastP[i] - P; float l = length(d); if (l > uCityMastC.z) continue; d /= l; vec3 e = uCityMastE * (cityAtt(l, uCityMastC.z) * smoothstep(uCityMastC.x, uCityMastC.y, d.y));
    E += e * max(dot(N, d), 0.0); spec += e * cityGGX(N, V, d, rough, f0); }
  { vec3 d = uCityGateP.xyz - P; float l = length(d); if (l < uCityGateP.w) { d /= l; vec3 e = uCityGateE * cityAtt(l, uCityGateP.w); E += e * max(dot(N, d), 0.0); spec += e * cityGGX(N, V, d, rough, f0); } }
  for (int i = 0; i < 2; i++) { vec3 d = uCitySrcP[i] - P; float l = length(d); if (l > uCitySrcC.z) continue; d /= l; float c = dot(-d, uCitySrcD[i]); if (c < uCitySrcC.x) continue;
    vec3 e = uCitySrcE * (cityAtt(l, uCitySrcC.z) * smoothstep(uCitySrcC.x, uCitySrcC.y, c)); E += e * max(dot(N, d), 0.0); spec += e * cityGGX(N, V, d, rough, f0); }
  spec *= uCityLevel; return albedo * E * (uCityLevel / CITY_PI); }
`;
