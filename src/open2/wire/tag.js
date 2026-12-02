// wire/tag.js (v11 r3 open2, the `wire` system's own). THE FENCE'S OWN TAG: a zinc plate 46 x 20 mm, stamped HALDEN and the panel's number, wired to the hook
// below and to the right of the diamond (it is in the picture while the lens hangs before the wire, 106 to 110, just right of and under the middle: 140 to 190
// pixels of a 1920 frame, where the hang's frames are sharp: further out the lens's own creep smears a letter). A third reading
// of the name, by the hand that numbered the fence. It says nothing of the test (bible, Amendment B 15a): the institution's name and an inventory number.
// The letters are the Register's own stroke font (src/open2/register/glyphs.js), struck into a height map (one canvas, 1024 x 432) that the shader reads as relief.
import * as THREE from 'three';
import { strokesOf } from '../register/glyphs.js';
import { WIRE_COMMON, WIRE_WORLD, WIRE_LIGHT } from './glsl.js';
import { SHAKE_GLSL } from './weave.js';

export const TAG = { w: 0.046, h: 0.020, t: 0.0008, hole: [0, 0.0066, 0.0014], lines: [{ text: 'HALDEN', cap: 0.0062, y: -0.0012 }, { text: 'OUTER WIRE 0417', cap: 0.0024, y: -0.0072 }] };
function heightMap() { const c = document.createElement('canvas'); c.width = 1024; c.height = 432; const g = c.getContext('2d'), k = 1024 / TAG.w, X = x => (x + TAG.w / 2) * k, Y = y => (TAG.h / 2 - y) * k;
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 432); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; if ('filter' in g) g.filter = 'blur(1.6px)';
  for (const L of TAG.lines) { const S = strokesOf(L.text, L.cap), x0 = -S.width / 2; g.lineWidth = Math.max(2, L.cap * 0.13 * k); g.beginPath(); for (const s of S.segs) { g.moveTo(X(x0 + s[0]), Y(L.y + s[1])); g.lineTo(X(x0 + s[2]), Y(L.y + s[3])); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }

/** U: the system's uniforms; hook: [x, y, z] of the hook it hangs from. Returns { mesh, drops: [[x, y, z, r], ...] (where water hangs from its lower edge), hole: [x, y, z] } */
export function buildTag(U, hook) {
  const tex = heightMap(), g = new THREE.BoxGeometry(TAG.w, TAG.h, TAG.t), M = new THREE.Matrix4(), E = new THREE.Euler(0.11, -0.16, -0.055, 'YXZ');
  // it hangs by its hole from the hook: turned a little to the lamp, its foot out towards the lens, not quite level
  const local = new THREE.Vector3(-TAG.hole[0], -TAG.hole[1], 0), R = new THREE.Matrix4().makeRotationFromEuler(E), at = new THREE.Vector3(hook[0], hook[1] - 0.0105, hook[2] - 0.0062);
  M.copy(R).setPosition(at.clone().add(local.clone().applyMatrix4(R))); const uvs = g.attributes.position.clone();      // (the plate's own millimetres, before it is hung: the shader's map and outline)
  g.applyMatrix4(M); g.setAttribute('aL', uvs);
  const mat = new THREE.ShaderMaterial({ uniforms: { ...U, tMap: { value: tex } }, side: THREE.DoubleSide, vertexShader: /* glsl */`${WIRE_COMMON}${SHAKE_GLSL}
    attribute vec3 aL; varying vec3 vWorld, vN, vL;
    void main() { vec3 p = wShake(position); vL = aL; vec4 wp = modelMatrix * vec4(p, 1.0); vWorld = wp.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */`${WIRE_COMMON}${WIRE_WORLD}${WIRE_LIGHT}
    uniform sampler2D tMap; varying vec3 vWorld, vN, vL;
    void main() { vec2 q = vL.xy, hw = vec2(${(TAG.w / 2).toFixed(5)}, ${(TAG.h / 2).toFixed(5)}); float rc = 0.0026, sd = length(max(abs(q) - hw + rc, 0.0)) - rc, hole = length(q - vec2(${TAG.hole[0].toFixed(4)}, ${TAG.hole[1].toFixed(4)})) - ${TAG.hole[2].toFixed(4)};
      if (sd > 0.0 || hole < 0.0) discard;
      vec3 P = vWorld - uO2, V = normalize(cameraPosition - vWorld), N = normalize(vN); if (!gl_FrontFacing) N = -N; bool face = abs(vL.z) > ${(TAG.t * 0.49).toFixed(6)};
      // (+X is to the LEFT of a lens that looks along +Z: on the face that looks at the lens the plate's own x runs right to left, so the map is laid the other way round there)
      float su = vL.z < 0.0 ? -1.0 : 1.0; vec2 uv = vec2(0.5 + su * q.x / (2.0 * hw.x), 0.5 + q.y / (2.0 * hw.y)); float e = 1.0 / 1024.0, h0 = texture2D(tMap, uv).r, hx = texture2D(tMap, uv + vec2(e, 0.0)).r - texture2D(tMap, uv - vec2(e, 0.0)).r, hy = texture2D(tMap, uv + vec2(0.0, e * 2.37)).r - texture2D(tMap, uv - vec2(0.0, e * 2.37)).r;
      // the plate's own axes in the world (it was turned when it was hung): from the screen derivatives of its own millimetres
      vec3 dpx = dFdx(vWorld), dpy = dFdy(vWorld); vec2 dux = dFdx(q), duy = dFdy(q); float det = dux.x * duy.y - dux.y * duy.x; if (abs(det) < 1e-24) det = 1e-24; vec3 Tx = normalize((dpx * duy.y - dpy * dux.y) / det + vec3(1e-9, 0.0, 0.0)), Ty = normalize((dpy * dux.x - dpx * duy.x) / det + vec3(0.0, 1e-9, 0.0));
      float front = vL.z < 0.0 ? 1.0 : 0.0;      // (the face that looks at the lens: the plate's own -z; the letters are struck from this side)
      float rim = smoothstep(-0.0011, -0.0004, sd) + smoothstep(0.0011, 0.0004, hole), fine = wfbm3(vL * 900.0), mid = wfbm3(vL * 160.0 + 3.0), scr = wn3(vec3(vL.x * 4000.0, vL.y * 120.0 + 9.0 * wn2(vL.xy * 300.0), 1.0));
      if (face) N = normalize(N + (Tx * hx * su + Ty * hy) * 2.6 * front + (Tx * (fine - 0.5) + Ty * (scr - 0.5)) * 0.10 + (Tx * sign(q.x) + Ty * sign(q.y)) * rim * 0.25);
      float groove = h0 * front, bloom = smoothstep(0.55, 0.8, mid * 0.7 + fine * 0.3), rust = smoothstep(0.62, 0.9, rim * 0.5 + mid * 0.55 + groove * 0.25);
      vec3 f0 = mix(mix(vec3(0.045), vec3(0.56, 0.58, 0.61), 0.30 + 0.25 * scr), vec3(0.045), max(max(bloom * 0.7, rust), groove * 0.9)), diff = mix(mix(vec3(0.23, 0.24, 0.25), vec3(0.34, 0.35, 0.36), bloom), vec3(0.18, 0.08, 0.03), rust) * mix(0.62, 0.07, groove);
      float rough = mix(mix(0.30 + 0.2 * scr, 0.6, bloom), 0.8, max(rust, groove * 0.6)); vec3 dx = dFdx(N), dy = dFdy(N); float nv = min(0.25 * (dot(dx, dx) + dot(dy, dy)), 0.30);
      gl_FragColor = vec4(wireLight(P, N, V, diff, f0, rough, 0.9, 1.0 - 0.35 * groove, nv), 1.0); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'open2-wire-tag'; mesh.frustumCulled = false;
  const pt = (x, y, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(M), drops = [];
  for (const [x, r] of [[-0.021, 0.0011], [-0.013, 0.0017], [-0.004, 0.0009], [0.006, 0.0014], [0.015, 0.0021], [0.022, 0.0012]]) { const p = pt(x, -TAG.h / 2); drops.push([p.x, p.y - r * 0.8, p.z - 0.0002, r]); }
  const hp = pt(TAG.hole[0], TAG.hole[1]);
  return { mesh, drops, hole: [hp.x, hp.y, hp.z], texture: tex };
}
