// face_proto.js: PROTOTYPE of the android's face drawn in the shader, to prove the bind-pose coordinates of notes/rig_report.md.
// It patches a MeshStandardMaterial / MeshPhysicalMaterial used on the Xbot SURFACE mesh (Beta_Surface): a glossy black visor on
// the face plate and two LED eyes. Everything is computed from the BIND-POSE vertex position (the `position` attribute, metres,
// before skinning), so the face stays glued to the head whatever the pose. The film's real shader can copy the coordinates.
//
//   import { applyFaceVisor } from '/assets/characters/face_proto.js';
//   applyFaceVisor(rig.surface.material, { eyeColor: 0xffb060, eyeIntensity: 6 });
//
// Bind-pose facts used here (x = android's left, y = up, z = forward):
//   head shell: x -0.088..0.088, y 1.5395..1.806, z -0.1206..0.1279; only vertices of the head lie in |x| < 0.095 && y > 1.535
//   face plate front: z = 0.128 at y 1.655..1.685 on the midline, falling to 0.121 at x = +-0.03 and 0.098 at x = +-0.06
//   lower border of the face plate = the mesh's own V-shaped crease: y = 1.615 for |x| <= 0.023, rising to 1.663 at |x| = 0.070
//   eye bones project onto the face at (+-0.0307, 1.6606, 0.1205)
import * as THREE from 'three';

export const FACE = {
  headMinY: 1.535, headHalfWidth: 0.095,
  visorTop: 1.728, visorSideX: 0.079, visorMinZ: 0.030,          // upper edge, side edge, how far round the head it wraps
  creaseInnerX: 0.023, creaseInnerY: 1.615, creaseOuterX: 0.070, creaseOuterY: 1.663,
  eye: [0.0307, 1.6606], eyeRadius: 0.0072,
};

export function applyFaceVisor(material, { eyeColor = 0xffb060, eyeIntensity = 6, visorColor = 0x020304, visorRoughness = 0.07, edge = 0.0025, eyeOpen = 1 } = {}) {
  const u = { uEyeColor: { value: new THREE.Color(eyeColor) }, uEyeIntensity: { value: eyeIntensity }, uVisorColor: { value: new THREE.Color(visorColor) }, uVisorRough: { value: visorRoughness }, uEdge: { value: edge }, uEyeOpen: { value: eyeOpen } };
  material.userData.face = u;                                   // animate e.g. material.userData.face.uEyeIntensity.value
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vBind; uniform vec3 uEyeColor, uVisorColor; uniform float uEyeIntensity, uVisorRough, uEdge, uEyeOpen;
      // x: visor mask 0..1, y: LED eye mask 0..1 (soft core + glow), from bind-pose position
      vec2 haldenFace(vec3 p) {
        if (abs(p.x) > ${FACE.headHalfWidth.toFixed(3)} || p.y < ${FACE.headMinY.toFixed(3)}) return vec2(0.);
        float ax = abs(p.x);
        float crease = mix(${FACE.creaseInnerY.toFixed(3)}, ${FACE.creaseOuterY.toFixed(3)}, clamp((ax - ${FACE.creaseInnerX.toFixed(3)}) / ${(FACE.creaseOuterX - FACE.creaseInnerX).toFixed(3)}, 0., 1.));
        float m = smoothstep(crease, crease + uEdge, p.y) * (1. - smoothstep(${FACE.visorTop.toFixed(3)} - uEdge, ${FACE.visorTop.toFixed(3)}, p.y + ax * ax * 3.2))
                * (1. - smoothstep(${FACE.visorSideX.toFixed(3)} - uEdge, ${FACE.visorSideX.toFixed(3)}, ax)) * smoothstep(${FACE.visorMinZ.toFixed(3)}, ${FACE.visorMinZ.toFixed(3)} + uEdge, p.z);
        vec2 d = vec2(ax - ${FACE.eye[0].toFixed(4)}, (p.y - ${FACE.eye[1].toFixed(4)}) / max(uEyeOpen, 0.02));
        float r = length(d) / ${FACE.eyeRadius.toFixed(4)};
        float eye = (1. - smoothstep(0.75, 1.0, r)) + 0.22 * exp(-r * r * 0.55);
        return vec2(m, eye * m);
      }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec2 hFace = haldenFace(vBind); diffuseColor.rgb = mix(diffuseColor.rgb, uVisorColor, hFace.x);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, uVisorRough, hFace.x);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, hFace.x);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uEyeColor * uEyeIntensity * hFace.y;');
  };
  material.customProgramCacheKey = () => 'haldenFace1';
  material.needsUpdate = true; return material;
}
