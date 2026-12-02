// engraver/steam.js (v11 r3 open2, system `engraver`). WHAT THE HEAT MAKES OF THE WET: the smoke and steam off the cut while the arc burns (it is lit by the arc:
// a column of orange-white that leans out of the steel and thins to nothing a hand's width up), the steam off the trench of the 4 and off the nozzle when the arc
// is out (19 to 30: "a wisp of steam off it": it has no light but the nozzle's own heat and the sky's, so it is faint), and the dust of arm 2's cutter (44 to 52:
// lit by its fire, and then by the white light that comes through the new hole). Puffs in rig.late: each is born on its instant where its source then is, rises,
// drifts, swells and thins: a pure function of time, computed in the vertex shader from static buffers.
import * as THREE from 'three';
import { LATE } from '../late.js';
import { headAt, DRILL, rng, FPS } from './kin.js';
import { PLATE } from '../map.js';

const VERT = /* glsl */`
attribute vec3 iP, iU; attribute vec4 iA, iB;      // iA: birth (s), life (s), r0, growth (m/s);  iB: seed, source (0 the cut, 1 the 4's trench, 2 the nozzle, 3 the drill), density, curl
uniform float uT; uniform vec3 uArcPos, uArcI, uTipPos, uTipI, uHeatI, uAmb, uBeamI; uniform vec2 uLateRes;
varying vec2 vQ; varying vec3 vCol; varying float vSeed, vAge; varying vec3 vView;
void main() { float a = uT - iA.x; if (a <= 0.0 || a >= iA.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float u = a / iA.y, w1 = iB.x * 6.2832, c = iB.w;
  vec3 p = iP + iU * a + vec3(c * sin(a * 5.3 + w1) * a, 0.035 * a * a, c * cos(a * 4.1 + w1 * 1.7) * a);      // it rises (and faster as it warms the air about it), and wanders
  float rad = iA.z + iA.w * a, env = smoothstep(0.0, 0.12, u) * pow(1.0 - u, 1.4) * iB.z;
  // what lights it: the arc (a point: cd / d^2), the nozzle's own heat, the heat of the trench under it (for the 4's steam), the white beam (the drill's dust), the sky
  vec3 d1 = p - uArcPos, d2 = p - uTipPos; vec3 col = uArcI / (dot(d1, d1) + 0.00012) + uTipI / (dot(d2, d2) + 0.00006) + uAmb;
  if (iB.y > 0.5 && iB.y < 1.5) col += uHeatI * exp(-a * 9.0); if (iB.y > 2.5) col += uBeamI;
  vCol = col * env; vSeed = iB.x; vAge = a;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.xy += position.xy * rad; vQ = position.xy; vView = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const FRAG = /* glsl */`
uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj; uniform vec4 uLateHaze; varying vec2 vQ; varying vec3 vCol; varying float vSeed, vAge; varying vec3 vView;
float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), u.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), u.x), u.y); }
void main() { float d = length(vQ); if (d > 1.0) discard; float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = -vView.z;
  float vis = clamp((zs - zf) / max(0.15 * zf, 0.002), 0.0, 1.0); if (vis <= 0.0) discard;
  vec2 q = vQ * 1.7 + vec2(vSeed * 37.0, vSeed * 91.0 - vAge * 1.3); float n = 0.55 * vn(q) + 0.30 * vn(q * 2.3 + 3.1) + 0.15 * vn(q * 5.1 + 7.7);
  float k = pow(max(1.0 - d * d, 0.0), 2.2) * (0.45 + 0.75 * n);      // (a soft body, a little uneven: many of them laid over one another are a thread of steam, not a string of beads)
  gl_FragColor = vec4(vCol * k * vis * uLateHaze.w, 0.0); }`;

/** The puffs: { mesh, set(t (flight seconds), lights) }. */
export function makeSteam() {
  const rnd = rng(5309), P = [], put = (p, u, t0, life, r0, grow, src, dens, curl) => P.push({ p, u, t0, life, r0, grow, seed: rnd(), src, dens, curl });
  // the cut (a second before frame 0 to 13.6): thick by the arc, pushed out of the steel by the jet
  for (let t = -1.0; t < 13.6 / FPS; t += 1 / 80) { const tb = t + rnd() / 80, h = headAt(Math.max(tb * FPS, 0)); put([h.K[0] - 0.001 + 0.0012 * (rnd() - 0.5), h.K[1] + 0.001 * rnd(), 0.0015 + 0.002 * rnd()], [-0.05 - 0.07 * rnd(), 0.16 + 0.16 * rnd(), 0.035 + 0.06 * rnd()], tb, 0.45 + 0.6 * rnd(), 0.0022 + 0.0018 * rnd(), 0.016 + 0.014 * rnd(), 0, 0.22 + 0.22 * rnd(), 0.012 + 0.02 * rnd()); }
  // the trench of the 4 as the rain runs back into it (13 to 40): along its bar and its stem
  for (let t = 12.5 / FPS; t < 40 / FPS; t += 1 / 30) { const tb = t + rnd() / 30, onBar = rnd() < 0.6, s = onBar ? 0.0835 + 0.010 * rnd() : 0.0909, v = onBar ? 0.00733 : 0.022 * rnd(), cool = Math.exp(-(tb * FPS - 13) / 16);
    put([s, v, 0.0006], [0.01 * (rnd() - 0.5), 0.09 + 0.10 * rnd(), 0.012 + 0.02 * rnd()], tb, 0.5 + 0.7 * rnd(), 0.0022 + 0.0014 * rnd(), 0.012 + 0.010 * rnd(), 1, (0.16 + 0.22 * rnd()) * cool, 0.008 + 0.01 * rnd()); }
  // the nozzle, hot and wet, as it slides to the empty cell and waits there (14 to 36); it leans to the right as it rises: beside the column of verdict cells, not before it
  for (let t = 14 / FPS; t < 36 / FPS; t += 1 / 110) { const tb = t + rnd() / 110, h = headAt(tb * FPS), cool = Math.exp(-(tb * FPS - 14) / 18) * 0.55;
    put([h.M[0] + 0.004 + 0.004 * rnd(), h.M[1] + 0.003 + 0.002 * rnd(), h.M[2] + 0.004 * rnd()], [0.012 + 0.016 * rnd(), 0.07 + 0.05 * rnd(), 0.006 + 0.008 * rnd()], tb, 0.7 + 0.8 * rnd(), 0.0024 + 0.0012 * rnd(), 0.010 + 0.008 * rnd(), 2, (0.16 + 0.22 * rnd()) * cool, 0.004 + 0.008 * rnd()); }
  // the dust of arm 2's cutter (44 to 49): it hangs before the cell and drifts down the stream's way
  for (let t = DRILL.from / FPS; t < (DRILL.to + 1) / FPS; t += 1 / 150) { const tb = t + rnd() / 150, n = DRILL.F.n, tt = DRILL.F.t, q = 0.15 + 0.55 * rnd();
    put([DRILL.P[0] + n[0] * 0.02, DRILL.P[1], DRILL.P[2] + n[2] * 0.02], [tt[0] * q * 0.5 + n[0] * q * 0.6, -0.10 * rnd() + 0.05, tt[2] * q * 0.5 + n[2] * q * 0.6], tb, 0.5 + 0.9 * rnd(), 0.02 + 0.02 * rnd(), 0.10 + 0.12 * rnd(), 3, 0.5 + 0.5 * rnd(), 0.03 + 0.05 * rnd()); }
  const n = P.length, iP = new Float32Array(n * 3), iU = new Float32Array(n * 3), iA = new Float32Array(n * 4), iB = new Float32Array(n * 4);
  P.forEach((q, i) => { iP.set(q.p, i * 3); iU.set(q.u, i * 3); iA.set([q.t0, q.life, q.r0, q.grow], i * 4); iB.set([q.seed, q.src, q.dens, q.curl], i * 4); });
  const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(2, 2); g.setAttribute('position', base.attributes.position); g.setIndex(base.index);
  for (const [k, a, s] of [['iP', iP, 3], ['iU', iU, 3], ['iA', iA, 4], ['iB', iB, 4]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, s)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const V = () => ({ value: new THREE.Vector3() }), mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, fog: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { ...LATE.uniforms, uT: { value: 0 }, uArcPos: V(), uArcI: V(), uTipPos: V(), uTipI: V(), uHeatI: V(), uAmb: V(), uBeamI: V() }, vertexShader: VERT, fragmentShader: FRAG });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.name = 'open2-engraver-steam'; mesh.renderOrder = -3;
  return { mesh, count: n, uniforms: mat.uniforms };
}
void PLATE;
