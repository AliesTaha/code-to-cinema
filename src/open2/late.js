// late.js (v11 r3 open2, THE ARCHITECT'S: a small shared helper, nobody edits it). THINGS OF LIGHT THAT ARE IN THE AIR: a lamp's cone, the pool it throws, a
// glow card round a screen, a spark. They are not surfaces: they are ADDED to the picture after the haze, by the haze itself (`air`'s fog draws `rig.late`
// into its own output every sub-frame; the blockout's does). Whoever puts a mesh into `rig.late` (a THREE.Group in O2 metres) gives it a material made here:
//
//   lateMaterial({ color: [r, g, b] (radiance at its brightest), body: GLSL for `float lateShape()` (0 .. 1: how much light here; vUv, vWorld, vLocal are given),
//                  soft: metres over which it fades where it meets a surface (0.5), haze: true (it is dimmed by the haze between the lens and it), uniforms: {...} })
//
// It blends additively, leaves the haze's transmittance alone, writes no depth, and tests itself against the scene's depth (the haze's target has none).
// LATE.uniforms are set by whoever draws the group (lateBegin): the scene's depth, the frame's size, the projection, the haze.
import * as THREE from 'three';

export const LATE = { uniforms: { tLateDepth: { value: null }, uLateRes: { value: new THREE.Vector2(1, 1) }, uLateProj: { value: new THREE.Vector2(-1, -0.1) }, uLateHaze: { value: new THREE.Vector4(0, 0.03, 0, 1) } } };
/** Called by the haze before it draws the group: depth = ctx.depthTexture; haze = [density (1/m) x level, height falloff (1/m), the world y of O2's ground, level 0..1]. */
export function lateBegin(camera, ctx, w, h, haze) { const u = LATE.uniforms, P = camera.projectionMatrix.elements; u.tLateDepth.value = ctx.depthTexture; u.uLateRes.value.set(w, h); u.uLateProj.value.set(P[10], P[14]); u.uLateHaze.value.set(haze[0], haze[1], haze[2], haze[3]); }
const VERT = /* glsl */`
varying vec2 vUv; varying vec3 vWorld; varying vec3 vLocal;
void main() {
  vUv = uv; vLocal = position;
  #ifdef USE_INSTANCING
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  #else
  vec4 w = modelMatrix * vec4(position, 1.0);
  #endif
  vWorld = w.xyz;
  // (the place on the screen comes from the model-view matrix, which three makes in doubles: a world position in 32-bit floats is 0.03 mm coarse 300 m from the
  //  origin, two pixels of a 3840 frame at the macro of frame 0: bible B.1.4. vWorld is for the shading alone.)
  #ifdef USE_INSTANCING
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  #else
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #endif
}`;
export function lateMaterial({ color = [1, 1, 1], body = 'float lateShape() { return 1.0; }', soft = 0.5, haze = true, uniforms = {}, side = THREE.DoubleSide } = {}) {
  return new THREE.ShaderMaterial({ side, depthTest: false, depthWrite: false, transparent: true, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { ...LATE.uniforms, uLateColor: { value: new THREE.Color(color[0], color[1], color[2]) }, uLateSoft: { value: soft }, ...uniforms }, vertexShader: VERT,
    fragmentShader: /* glsl */`uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj; uniform vec4 uLateHaze; uniform vec3 uLateColor; uniform float uLateSoft; varying vec2 vUv; varying vec3 vWorld; varying vec3 vLocal;
      float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
      ${body}
      void main() { float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = lateLin(gl_FragCoord.z); if (zf > zs + 0.02) discard;
        float k = lateShape() * clamp((zs - zf) / max(uLateSoft, 1e-3) + 0.15, 0.0, 1.0);
        ${haze ? 'vec3 rv = vWorld - cameraPosition; float dist = length(rv), dy = rv.y, a = abs(uLateHaze.y * dy) < 1e-4 ? 1.0 : (1.0 - exp(-uLateHaze.y * dy)) / (uLateHaze.y * dy); k *= exp(-max(uLateHaze.x * exp(-uLateHaze.y * (cameraPosition.y - uLateHaze.z)) * a * dist, 0.0));' : ''}
        gl_FragColor = vec4(uLateColor * k * uLateHaze.w, 0.0); }` });
}
/** A lamp's cone of light: a mesh for `rig.late`, its apex at the origin, pointing along -Y, 1 long and 1 in radius at its mouth (scale it: x, z = radius, y = length). */
export function lateCone(color, level = 1) { const g = new THREE.ConeGeometry(1, 1, 28, 1, true); g.translate(0, -0.5, 0);
  return new THREE.Mesh(g, lateMaterial({ color: [color[0] * level, color[1] * level, color[2] * level], soft: 0.8,
    body: 'float lateShape() { float t = clamp(-vLocal.y, 0.0, 1.0); float v = abs(dot(normalize(cameraPosition - vWorld), normalize(cross(dFdx(vWorld), dFdy(vWorld))))); return (1.0 - t) * (1.0 - t) * (0.25 + 0.75 * v) * 0.5; }' })); }
/** The pool a lamp throws on the ground: a disc for `rig.late`, 1 in radius, lying in XZ. */
export function latePool(color, level = 1) { const g = new THREE.CircleGeometry(1, 28); g.rotateX(-Math.PI / 2);
  return new THREE.Mesh(g, lateMaterial({ color: [color[0] * level, color[1] * level, color[2] * level], soft: 0.05, body: 'float lateShape() { float r = length(vLocal.xz); return exp(-3.0 * r * r) * (1.0 - smoothstep(0.85, 1.0, r)); }' })); }
