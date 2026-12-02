// lightfield.js: the glow of hundreds of small emitters (CRT screens, desk lamps) without hundreds of lights.
// The emitters are splatted once into a top-down HDR map of the hall with mips. Any surface or haze sample then reads the map
// blurred by its height above (or below) the emitter plane: far from the desks the map is read at a coarse mip, so the light
// spreads as it should. It stands in for the first bounce and for small-source direct light at the same time.
//
// Usage:
//   const field = new LightField({ xMin: -20, xMax: 20, zMin: -90, zMax: 10, height: 0.95 });
//   field.setEmitters([{ x, z, color: [r, g, b], power, radius }]);       // power in "candela-like" units; radius = footprint in metres
//   field.patch(material);                                                 // any MeshStandard / MeshPhysical material: adds the field to its diffuse light
//   field.patchTree(object3d);                                             // patch every such material under an object
//   // haze: GLSL from field.glsl() + uniforms field.uniforms give  vec3 haldenField(vec3 worldPos, vec3 worldNormal)  and  vec3 haldenFieldVolume(vec3 worldPos)
// Parameters: gain (overall strength), spread (how fast it blurs with distance from the plane; 1 = physical for a horizontal Lambert emitter).
import * as THREE from 'three';

export class LightField {
  constructor({ xMin = -20, xMax = 20, zMin = -90, zMax = 10, height = 0.95, texelSize = 0.08, gain = 1, spread = 1 } = {}) {
    this.bounds = { xMin, xMax, zMin, zMax }; this.w = Math.ceil((xMax - xMin) / texelSize); this.h = Math.ceil((zMax - zMin) / texelSize);
    this.texel = texelSize; this.data = new Float32Array(this.w * this.h * 4);
    this.texture = new THREE.DataTexture(new Uint16Array(this.w * this.h * 4), this.w, this.h, THREE.RGBAFormat, THREE.HalfFloatType);
    this.texture.minFilter = THREE.LinearMipmapLinearFilter; this.texture.magFilter = THREE.LinearFilter; this.texture.generateMipmaps = true;
    this.texture.wrapS = this.texture.wrapT = THREE.ClampToEdgeWrapping; this.texture.colorSpace = THREE.NoColorSpace;
    this.uniforms = { uField: { value: this.texture }, uFieldRect: { value: new THREE.Vector4(xMin, zMin, 1 / (xMax - xMin), 1 / (zMax - zMin)) },
      uFieldParams: { value: new THREE.Vector4(height, gain, spread, texelSize) } };
    this.emitters = [];
  }
  /** Replace all emitters and rebake. Each: { x, z, color [r,g,b] linear, power, radius (m, default 0.25) }. */
  setEmitters(list) { this.emitters = list; this.bake(); }
  bake() {
    const { w, h, data, texel } = this, { xMin, zMin } = this.bounds; data.fill(0);
    for (const e of this.emitters) {
      if (!(e.power > 0)) continue; const r = Math.max(e.radius ?? 0.25, texel * 0.75), cx = (e.x - xMin) / texel, cz = (e.z - zMin) / texel, R = Math.ceil(r * 2.5 / texel), s2 = (r / texel) * (r / texel);
      // gaussian footprint normalised so the map integrates to `power`: radiance-like density = power / (2 pi r^2) at the centre
      const k = e.power / (2 * Math.PI * r * r);
      for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(h - 1, Math.ceil(cz + R)); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(w - 1, Math.ceil(cx + R)); i++) {
        const g = Math.exp(-((i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2) / (2 * s2)) * k, o = (j * w + i) * 4; data[o] += e.color[0] * g; data[o + 1] += e.color[1] * g; data[o + 2] += e.color[2] * g; data[o + 3] = 1;
      }
    }
    const out = this.texture.image.data; for (let i = 0; i < data.length; i++) out[i] = THREE.DataUtils.toHalfFloat(Math.min(data[i], 60000)); this.texture.needsUpdate = true;
  }
  /** GLSL: the field as irradiance on a surface, and as radiance scattered by haze. Needs the uniforms in this.uniforms. */
  glsl() { return /* glsl */`
uniform sampler2D uField; uniform vec4 uFieldRect; uniform vec4 uFieldParams;
vec3 haldenFieldAt(vec3 p, out float dh) {
  vec2 uv = (p.xz - uFieldRect.xy) * uFieldRect.zw; dh = p.y - uFieldParams.x; float d = max(abs(dh), 0.12);
  float lod = log2(d * uFieldParams.z * 1.6 / uFieldParams.w);                       // blur radius grows with distance from the emitter plane
  vec2 e = smoothstep(vec2(-0.02), vec2(0.03), uv) * smoothstep(vec2(-0.02), vec2(0.03), 1.0 - uv);
  return textureLod(uField, uv, max(lod, 0.0)).rgb * e.x * e.y * uFieldParams.y;
}
vec3 haldenField(vec3 p, vec3 n) {                 // irradiance: light arrives from the emitter plane, i.e. from below when above it
  float dh; vec3 L = haldenFieldAt(p, dh); float s = dh > 0.0 ? -1.0 : 1.0; float w = clamp(0.5 + 0.5 * s * n.y, 0.0, 1.0);
  return L * 3.14159 * (0.18 + 0.82 * w * w) / (1.0 + 0.012 * dh * dh);
}
vec3 haldenFieldVolume(vec3 p) { float dh; vec3 L = haldenFieldAt(p, dh); return L / (1.0 + 0.02 * dh * dh); }`; }
  /** Add the field to a MeshStandardMaterial / MeshPhysicalMaterial's diffuse lighting. scale lets one material take more or less of it. */
  patch(material, scale = 1) {
    if (!material || !(material.isMeshStandardMaterial) || material.userData.haldenField) return material; material.userData.haldenField = true;
    const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey ? material.customProgramCacheKey.bind(material) : null, self = this;
    material.onBeforeCompile = function (shader, renderer) {
      if (prev) prev.call(this, shader, renderer); Object.assign(shader.uniforms, self.uniforms); shader.uniforms.uFieldScale = { value: scale };
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + self.glsl() + '\nuniform float uFieldScale;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 wp = (inverse(viewMatrix) * vec4(-vViewPosition, 1.0)).xyz; vec3 wn = inverseTransformDirection(normal, viewMatrix);
          reflectedLight.indirectDiffuse += haldenField(wp, wn) * uFieldScale * BRDF_Lambert(material.diffuseColor); }`);
    };
    material.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|haldenField'; material.needsUpdate = true; return material;
  }
  patchTree(root, scale = 1, filter = null) { root.traverse(o => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!filter || filter(o, m)) this.patch(m, scale); }); }
}
