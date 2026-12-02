// city/beads.js (v11 r3 open2, system `city`). RAIN BEADED ON EVERY HELMET: it has just stopped raining and every unit in the yard is wet.
//   A patch for the film's android materials (src/char/androidlook.js: the crowd's and the hero's alike; both carry the bind-pose position vAndP and normal vAndN):
//   on what looks at the sky in the bind pose (the crown of the helmet, the shoulders, the tops of chest, arms and feet) stand beads of water, 2 to 5 mm, in a
//   jittered grid that is keyed to the body (they stay where they are as it walks): each is a bump in the shading normal (taken through the surface's own screen
//   derivatives, so it is right in any pose), a mirror-smooth spot in the enamel's roughness and in its coat. They fade out where a bead is under a pixel and a half.
//     createCrowd({ ..., materialPatch: (m, sh, kind) => { look.patch(m, sh, kind); if (!kind || kind === 'color') beadPatch(sh); } })
//     withBeads(material)      for a material that already has the android's onBeforeCompile (a hero's shell)
const PARS = /* glsl */`
uniform float uCityBeads;
vec3 cityBeadBump(vec3 sp, vec3 sn, vec2 dH) { vec3 sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, sn), r2 = cross(sn, sx); float det = dot(sx, r1); return normalize(abs(det) * sn - sign(det) * (dH.x * r1 + dH.y * r2)); }
`;
const MAIN = /* glsl */`
float cityBeadM = 0.0;
{ float cbFp = length(fwidth(vAndP)), cbK = uCityBeads * (1.0 - smoothstep(0.0008, 0.0030, cbFp)) * smoothstep(0.10, 0.55, normalize(vAndN).y);
  vec3 cbG = vAndP * 165.0, cbI = floor(cbG), cbQ = fract(cbG) - 0.5; float cbH = fract(sin(dot(cbI, vec3(12.9898, 78.233, 37.719))) * 43758.5453), cbOn = step(cbH, 0.40);
  vec3 cbO = (vec3(fract(cbH * 7.13), fract(cbH * 13.7), fract(cbH * 29.3)) - 0.5) * 0.24; float cbR = 0.14 + 0.22 * fract(cbH * 3.31), cbD = length(cbQ - cbO);
  float cbHt = sqrt(max(cbR * cbR - cbD * cbD, 0.0)) / 165.0 * cbOn * cbK;
  cityBeadM = cbOn * cbK * (1.0 - smoothstep(cbR - 0.06, cbR, cbD));
  normal = cityBeadBump(-vViewPosition, normal, vec2(dFdx(cbHt), dFdy(cbHt)) * 1.4);
  roughnessFactor = mix(roughnessFactor, 0.04, cityBeadM); diffuseColor.rgb *= 1.0 - 0.22 * cityBeadM; }
`;
const COAT = /* glsl */`
#ifdef USE_CLEARCOAT
  clearcoatNormal = normalize(mix(clearcoatNormal, normal, cityBeadM));
#endif
`;
export const BEADS = { uniform: { value: 1 } };
/** Inside a material's onBeforeCompile, after the android's own patch. */
export function beadPatch(shader) {
  let fs = shader.fragmentShader; if (!fs.includes('vAndP') || fs.includes('uCityBeads')) return;
  shader.uniforms.uCityBeads = BEADS.uniform;
  fs = fs.replace('void main() {', PARS + '\nvoid main() {').replace('#include <clearcoat_normal_fragment_begin>', MAIN + '\n#include <clearcoat_normal_fragment_begin>');
  if (fs.includes('#include <clearcoat_normal_fragment_maps>')) fs = fs.replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n' + COAT);
  shader.fragmentShader = fs;
}
/** A material that already carries the android's patch (a hero's shell or joints): the beads after it. */
export function withBeads(mat) {
  if (!mat || mat.userData.cityBeads || !mat.onBeforeCompile) return mat; const ob = mat.onBeforeCompile, ck = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => { ob.call(mat, sh, r); beadPatch(sh); }; mat.customProgramCacheKey = () => (ck ? ck.call(mat) : '') + ':beads'; mat.userData.cityBeads = true; mat.needsUpdate = true; return mat;
}
