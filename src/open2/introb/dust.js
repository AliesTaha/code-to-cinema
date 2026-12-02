// dust.js (v11 introB metro, ROUND FIVE). THE GOLD THAT IS STILL FALLING after the burst: what the lens flies through from the gold arm to his window (the director:
// frames 939 .. 995 were near-black: "gold dust still falling in the air you fly through"). Motes of gold in the air between the hologram's place and the Halden wall:
// each a point of light that falls slowly, drifts and glints; the nearest go by the lens as streaks (the film's own shutter draws them out). A pure function of the
// insert's frame u. Nothing behind the wall's face (z 75.2), nothing after the join (the level is 0 from N - 2).
//   const d = createDust(rig, { K });  group.add(d.points);  d.update(level 0..1, seconds, heightPx)
import * as THREE from 'three';
export function createDust(rig, { K = {} } = {}) {
  const n = K.dustN ?? 170000, B = { x: [-78, 22], y: [36, 96], z: [-22, 75.2] }, pos = new Float32Array(n * 3), seed = new Float32Array(n);
  let s = 1234567; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < n; i++) { pos[i * 3] = B.x[0] + (B.x[1] - B.x[0]) * rnd(); pos[i * 3 + 1] = rnd(); pos[i * 3 + 2] = B.z[0] + (B.z[1] - B.z[0]) * rnd(); seed[i] = rnd(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const U = { uT: { value: 0 }, uLevel: { value: 0 }, uPx: { value: 720 }, uY: { value: new THREE.Vector2(B.y[0], B.y[1] - B.y[0]) }, uGain: { value: K.dustGain ?? 2.6 } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: /* glsl */`attribute float seed; uniform float uT, uPx; uniform vec2 uY; varying float vA; varying float vS;
      void main() { vec3 p = position; float fall = 0.9 + 1.6 * seed, ph = seed * 61.7;
        p.y = uY.x + uY.y * fract(position.y - uT * fall / uY.y); p.x += 0.6 * sin(uT * 0.7 + ph); p.z += 0.6 * cos(uT * 0.53 + ph * 1.7);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float d = max(0.25, -mv.z);
        float size = (0.035 + 0.05 * fract(seed * 7.13)) * projectionMatrix[1][1] * uPx * 0.5 / d; gl_PointSize = clamp(size, 1.0, 40.0);
        /* (a mote smaller than a pixel keeps its light: it is dimmed by the area it lost; far ones go out) */
        vA = min(1.0, size * size) * smoothstep(150.0, 40.0, d) * smoothstep(0.25, 1.2, d) * (0.45 + 0.55 * pow(0.5 + 0.5 * sin(uT * (3.0 + 5.0 * fract(seed * 3.7)) + ph), 3.0)); vS = seed; }`,
    fragmentShader: /* glsl */`uniform float uLevel, uGain; varying float vA; varying float vS;
      void main() { vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0, a = exp(-r * 5.0) * (1.0 - smoothstep(0.7, 1.0, r));
        vec3 col = mix(vec3(9.0, 5.2, 1.5), vec3(11.0, 8.6, 4.2), fract(vS * 5.3)); gl_FragColor = vec4(col * a * vA * uLevel * uGain, 1.0); }` });
  const points = new THREE.Points(g, m); points.name = 'introb-gold-dust'; points.frustumCulled = false; points.renderOrder = 8; points.visible = false;
  return { points, update(level, t, px) { points.visible = level > 0.001; U.uLevel.value = level; U.uT.value = t; if (px) U.uPx.value = px; } };
}
