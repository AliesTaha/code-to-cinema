// steam.js (v11 r3 open2, system `apron`). STEAM OFF THE GRATINGS: the Register's drain, two manholes on the apron, the plant's coolers. It has just stopped raining
// on warm iron: thin plumes that rise, lean, widen and are gone in four metres. They are things of light IN THE AIR: cards in `rig.late` (src/open2/late.js: added
// after the haze, dimmed by the haze before them, faded where they meet a surface), every puff posed from the sub-frame's time and turned to the lens.
// Nothing of it comes within 4 m of the route below 4 m of height, and none stands before the board or the eye as the dive sees them.
import * as THREE from 'three';
import { lateMaterial } from '../late.js';
import { hsh } from './kit.js';

/** the plumes: where each leaves its grating (O2 metres), how high it lives, how wide it gets, its light (a radiance colour: what lights it there), its lean (m at the top) */
export const PLUMES = [
  { at: [3.0, 0.02, -4.6], h: 3.6, w: 1.5, col: [0.414, 0.540, 0.720], lean: [1.0, -0.3] },          // a manhole left of the long puddle, in the moon (3.9 m from the route; it leans away from it)
  { at: [-7.4, 0.02, -3.6], h: 3.2, w: 1.4, col: [0.864, 0.954, 1.044], lean: [-0.8, -0.2] },      // before the portal's left foot, under the board's light (5.8 m from the route; its top is 3 m under the board's lower edge)
  { at: [-24.6, 0.02, -1.25], h: 3.0, w: 1.2, col: [1.080, 0.684, 0.306], lean: [0.6, 0.1] },      // the slot drain under the east mast: sodium
  { at: [-9.6, 0.02, -25.6], h: 4.2, w: 1.8, col: [0.432, 0.558, 0.720], lean: [1.0, 0.5] },        // the Register's drain: three
  { at: [-20.3, 0.02, -17.3], h: 4.4, w: 1.9, col: [0.612, 0.612, 0.612], lean: [0.9, 0.6] },
  { at: [-34.5, 0.02, -14.0], h: 4.0, w: 1.8, col: [0.936, 0.612, 0.288], lean: [0.8, 0.5] },
  { at: [-62.0, 4.7, -5.4], h: 7.5, w: 3.2, col: [1.224, 0.774, 0.324], lean: [2.4, 0.6] },         // the plant's two coolers
  { at: [-67.5, 4.7, -5.4], h: 7.0, w: 3.0, col: [1.080, 0.684, 0.288], lean: [2.2, 0.5] }];
const PUFFS = 14;

export function buildSteam(late) {
  const n = PLUMES.length * PUFFS, geo = new THREE.PlaneGeometry(1, 1), col = new Float32Array(n * 3);
  PLUMES.forEach((p, k) => { for (let i = 0; i < PUFFS; i++) col.set(p.col, (k * PUFFS + i) * 3); });
  geo.setAttribute('apColor', new THREE.InstancedBufferAttribute(col, 3));
  const uT = { value: 0 };
  // (late.js gives vUv, vWorld, vLocal; the puff's own light and its age come by the instance's colour and by the card's size: the shape needs neither)
  const mat = lateMaterial({ color: [1, 1, 1], soft: 0.9, uniforms: { uApT: uT }, body: `uniform float uApT;
    float aph(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    float apn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(aph(i), aph(i + vec3(1, 0, 0)), f.x), mix(aph(i + vec3(0, 1, 0)), aph(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(aph(i + vec3(0, 0, 1)), aph(i + vec3(1, 0, 1)), f.x), mix(aph(i + vec3(0, 1, 1)), aph(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    float lateShape() { vec2 q = vUv - 0.5; float r = length(q) * 2.0; vec3 w = vWorld * 1.7 + vec3(0.0, -uApT * 1.3, uApT * 0.25); float n = 0.6 * apn(w) + 0.3 * apn(w * 2.3 + 7.1) + 0.1 * apn(w * 5.1 + 3.3);
      return (1.0 - smoothstep(0.15, 1.0, r)) * smoothstep(0.34, 0.8, n + 0.22 * (1.0 - r)); }` });
  // the instance's colour multiplies the card's light: late.js's shader has no such input, so it is laid in here
  mat.vertexShader = mat.vertexShader.replace('varying vec2 vUv;', 'attribute vec3 apColor; varying vec3 vApCol; varying vec2 vUv;').replace('vUv = uv;', 'vUv = uv; vApCol = apColor;');
  mat.fragmentShader = mat.fragmentShader.replace('varying vec2 vUv;', 'varying vec3 vApCol; varying vec2 vUv;').replace('gl_FragColor = vec4(uLateColor * k * uLateHaze.w, 0.0);', 'gl_FragColor = vec4(uLateColor * vApCol * k * uLateHaze.w, 0.0);');
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.name = 'open2-apron-steam'; mesh.frustumCulled = false; mesh.renderOrder = 2; if (late) late.add(mesh);
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), P = new THREE.Vector3(), S = new THREE.Vector3(), cAttr = geo.attributes.apColor;
  return { mesh, triangles: n * 2,
    /** every sub-frame: `t` seconds of the flight, `cam` the lens in O2 metres */
    update(t, camPos) { uT.value = t; let j = 0;
      for (let k = 0; k < PLUMES.length; k++) { const p = PLUMES[k], rate = 0.22 + 0.06 * hsh(k * 5 + 1);
        for (let i = 0; i < PUFFS; i++, j++) { const ph = (t * rate + i / PUFFS + hsh(k * 31 + i)) % 1, a = ph, e = a * a * (3 - 2 * a), wob = Math.sin(t * 0.9 + i * 2.1 + k) * 0.18 * a;
          P.set(p.at[0] + p.lean[0] * e * e + wob, p.at[1] + p.h * a + 0.15, p.at[2] + p.lean[1] * e * e + wob * 0.6);
          Z.set(camPos[0] - P.x, 0, camPos[2] - P.z); if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1); Z.normalize(); X.crossVectors(Y, Z);
          const s = p.w * (0.45 + 1.35 * a), fade = Math.min(1, a / 0.1) * (1 - a) * (1 - a) * 0.62;
          M.makeBasis(X, Y, Z); M.scale(S.set(s, s * 1.5, 1)); M.setPosition(P); mesh.setMatrixAt(j, M);
          cAttr.setXYZ(j, p.col[0] * fade, p.col[1] * fade, p.col[2] * fade); } }
      mesh.instanceMatrix.needsUpdate = true; cAttr.needsUpdate = true; } };
}
