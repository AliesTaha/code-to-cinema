// city/surface.js (v11 r3 open2, system `city`). ONE MATERIAL FOR EVERYTHING OF ROBOTLAND THAT IS NOT THE WALL'S SKIN OR A FIGURE: the plinth and its portals,
// the towers' steel, the masts, the casings and the lattices of the windows, the parapet. It is lit by the light table (city/light.js), mapped in O2 metres from
// three sides (a thing that stands in the world takes its texture from the world: nothing is unwrapped, nothing stretches), wet, and mirrors the night's own sky.
//
//   citySurface(L, { set: { map, normalMap, arm } (cell.js loadSet), tile (m), tint [r,g,b] (the albedo the set's mean is brought to), rough (x the map's), wet 0..1
//                    (rain runs: darker, glossier streaks down its faces), metal 0..1, f0, emissive [r,g,b] (radiance), streak (m: how long the runs are), rust 0..1 })
//   Instanced meshes work (USE_INSTANCING). A vertex colour, if the geometry has one (`color`), multiplies the albedo; `aGlow` (float, 0..1) switches the emissive on
//   per vertex (a lamp's glass in a housing: one mesh).
import * as THREE from 'three';
import { O2_ORIGIN } from '../map.js';
import { LIGHT_GLSL } from './light.js';

export const O2U = { value: new THREE.Vector3(O2_ORIGIN[0], O2_ORIGIN[1], O2_ORIGIN[2]) };
export const HASH_GLSL = /* glsl */`
float h11(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453123); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
const VERT = /* glsl */`
varying vec3 vP, vN; varying vec3 vCol; varying float vGlow;
uniform vec3 uO2;
#ifdef CITY_GLOW
attribute float aGlow;
#endif
void main() {
  vec4 p = vec4(position, 1.0); vec3 n = normal;
  #ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  vec4 w = modelMatrix * p; vP = w.xyz - uO2; vN = normalize(mat3(modelMatrix) * n);
  #ifdef USE_COLOR
  vCol = color;
  #else
  vCol = vec3(1.0);
  #endif
  #ifdef CITY_GLOW
  vGlow = aGlow;
  #else
  vGlow = 0.0;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * p;
}`;
const FRAG = /* glsl */`
varying vec3 vP, vN; varying vec3 vCol; varying float vGlow;
uniform vec3 uO2, uTint, uEmis; uniform vec4 uSurf;      // rough gain, wet, metal, f0
uniform vec4 uSurf2;                                      // tile (1/m), streak (1/m), rust, mean of the map
uniform float uSat;                                       // how much of the scanned set's own hue is kept (the night wants the grey of it)
uniform sampler2D tMap, tNor, tArm, tNoise;
${LIGHT_GLSL}
${HASH_GLSL}
void main() {
  vec3 Ng = normalize(vN); if (!gl_FrontFacing) Ng = -Ng; vec3 V = normalize(cameraPosition - uO2 - vP);
  vec3 bw = pow(abs(Ng), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
  vec2 ux = vP.zy * uSurf2.x, uy = vP.xz * uSurf2.x, uz = vP.xy * uSurf2.x;
  vec3 alb = texture2D(tMap, ux).rgb * bw.x + texture2D(tMap, uy).rgb * bw.y + texture2D(tMap, uz).rgb * bw.z;
  vec3 arm = texture2D(tArm, ux).rgb * bw.x + texture2D(tArm, uy).rgb * bw.y + texture2D(tArm, uz).rgb * bw.z;
  vec3 nx = texture2D(tNor, ux).xyz * 2.0 - 1.0, ny = texture2D(tNor, uy).xyz * 2.0 - 1.0, nz = texture2D(tNor, uz).xyz * 2.0 - 1.0;
  vec3 N = normalize(Ng + (vec3(0.0, nx.y, nx.x) * bw.x + vec3(ny.x, 0.0, ny.y) * bw.y + vec3(nz.x, nz.y, 0.0) * bw.z) * 0.8);
  // the rain's runs: down every upright face, where the noise lets them (a wet thing is darker and glossier where the water goes)
  float up = 1.0 - abs(Ng.y); vec2 sq = (abs(Ng.x) > abs(Ng.z) ? vP.zy : vP.xy);
  float run = texture2D(tNoise, vec2(sq.x * 0.9, sq.y * uSurf2.y)).g, run2 = texture2D(tNoise, vec2(sq.x * 3.1 + 0.37, sq.y * uSurf2.y * 2.3)).b;
  float wetm = uSurf.y * mix(0.75, smoothstep(0.38, 0.62, run) * 0.75 + 0.25 * smoothstep(0.5, 0.75, run2), up);
  vec3 albedo = uTint * (mix(vec3(dot(alb, vec3(0.3333))), alb, uSat) / max(uSurf2.w, 0.02)) * vCol; albedo = mix(albedo, albedo * vec3(0.52, 0.53, 0.56), wetm);
  // rust that weeps down from every edge that looks at the sky (cheap: by height bands of the noise)
  float rst = uSurf2.z * smoothstep(0.55, 0.8, texture2D(tNoise, vec2(sq.x * 0.6 + 0.2, sq.y * 0.13)).r) * up; albedo = mix(albedo, vec3(0.20, 0.085, 0.035) * (0.5 + alb.r), rst * 0.8);
  float rough = clamp(arm.g * uSurf.x * mix(1.0, 0.32, wetm) + 0.25 * rst, 0.045, 1.0), metal = uSurf.z * (1.0 - rst), f0 = mix(uSurf.w, 0.6, metal);
  vec3 spec; vec3 dif = cityLit(vP, N, V, albedo * (1.0 - metal), rough, f0, mix(0.55, 1.0, arm.r), 1.0, spec);
  vec3 R = reflect(-V, N); float fr = f0 + (1.0 - f0) * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 env = citySky(R) * fr * (1.0 - rough) * (1.0 - rough) * mix(vec3(1.0), albedo * 4.0, metal) * uCityLevel;
  vec3 col = dif + spec * mix(vec3(1.0), albedo * 4.0, metal) + env;
  float g = clamp(vGlow, 0.0, 1.0); col = mix(col, uEmis, g);
  gl_FragColor = vec4(col, 1.0 - g);
}`;

/** @returns THREE.ShaderMaterial */
export function citySurface(L, o = {}) {
  const set = o.set, tile = o.tile || (set && set.size) || 2, tint = o.tint || [0.2, 0.2, 0.2];
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: o.side ?? THREE.FrontSide, fog: false, vertexColors: !!o.vertexColors,
    defines: { ...(o.glow ? { CITY_GLOW: 1 } : {}) },
    uniforms: { ...L.uniforms, uO2: O2U, uTint: { value: new THREE.Vector3(tint[0], tint[1], tint[2]) }, uEmis: { value: new THREE.Vector3(...(o.emissive || [0, 0, 0])) },
      uSurf: { value: new THREE.Vector4(o.rough ?? 1, o.wet ?? 0.8, o.metal ?? 0, o.f0 ?? 0.04) }, uSurf2: { value: new THREE.Vector4(1 / tile, 1 / (o.streak ?? 9), o.rust ?? 0, o.mean ?? 0.35) },
      uSat: { value: o.sat ?? 0.25 }, tMap: { value: set.map }, tNor: { value: set.normalMap }, tArm: { value: set.arm }, tNoise: { value: o.noise } } });
  if (o.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -8; }
  return m;
}
/** A pure emitter (a lamp's glass, a lit slot): radiance [r, g, b]; alpha 0 so that the engine's contact shadows leave it alone. */
export function cityGlow(rad, o = {}) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(rad[0], rad[1], rad[2]), fog: false, side: o.side ?? THREE.FrontSide });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 0.0;'); }; m.customProgramCacheKey = () => 'city-glow';
  if (o.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -8; } return m; }
