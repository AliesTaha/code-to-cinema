// wet.js (v11 r3 open2, system `metro`). WHAT THE RAIN LEFT ON THE CITY AND WHAT THE PLANT BREATHES OUT, as things of light in the air (rig.late):
//   STEAM over the cooling drums (ranks.js STEAM): slow soft bodies that rise, spread and lean with the night's wind; each is where it is because of the frame;
//   DRIPS from the edges of the bridge, the viaduct, the eye's hood and the catwalks: a drop lets go, falls 9.8 m/s^2, and is a short bright line while it falls
//   (the engine's shutter draws it out further: it is posed from the sub-frame's own instant). None falls within 2.4 m of the route.
// Both are quads turned to the lens every sub-frame; a pure function of time. (The falling drops of the apron and the wire are `air`'s: src/open2/drips.js.)
import * as THREE from 'three';
import { lateMaterial, LATE } from '../late.js';
import { O2_ORIGIN } from '../map.js';
import { COL } from './lamps.js';
import { hash } from './kit.js';

const NOISE = 'float wh(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); } float wn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(wh(i), wh(i + vec3(1, 0, 0)), f.x), mix(wh(i + vec3(0, 1, 0)), wh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(wh(i + vec3(0, 0, 1)), wh(i + vec3(1, 0, 1)), f.x), mix(wh(i + vec3(0, 1, 1)), wh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }';
function quads(n, material, name) { const pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = new Uint32Array(n * 6); for (let i = 0; i < n; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.name = name; return { mesh: m, pos, uv, P: g.attributes.position, U: g.attributes.uv }; }
const put = (Q, i, c, r, u, lv) => { const o = i * 12, P = Q.pos; P[o] = c[0] - r[0] - u[0]; P[o + 1] = c[1] - r[1] - u[1]; P[o + 2] = c[2] - r[2] - u[2]; P[o + 3] = c[0] + r[0] - u[0]; P[o + 4] = c[1] + r[1] - u[1]; P[o + 5] = c[2] + r[2] - u[2];
  P[o + 6] = c[0] + r[0] + u[0]; P[o + 7] = c[1] + r[1] + u[1]; P[o + 8] = c[2] + r[2] + u[2]; P[o + 9] = c[0] - r[0] + u[0]; P[o + 10] = c[1] - r[1] + u[1]; P[o + 11] = c[2] - r[2] + u[2];
  const U = Q.uv, k = i * 8; U[k] = lv + 0.02; U[k + 1] = 0.02; U[k + 2] = lv + 0.98; U[k + 3] = 0.02; U[k + 4] = lv + 0.98; U[k + 5] = 0.98; U[k + 6] = lv + 0.02; U[k + 7] = 0.98; };

// ---- ROUND 3 (the critic's finding 6: "the steam is a pale upright smear: it wants a billow and an edge that catches the lamp beside it") ----
// A plume is still a handful of soft bodies that rise and spread. The first re-make of this round cut each body's own edge with noise and made that edge hard: at 1080 a
// plume was a stack of translucent coins (seen: work3/look/steam_c.jpg). What it is now:
//   (1) EVERY BODY IS SOFT TO ITS RIM ((1 - r^2)^2): bodies that overlap add up to one column with no outline of their own.
//   (2) ONE FIELD OF NOISE CARVES THE WHOLE PLUME: it is read on the plume's own slice of the air (the upright plane through its source that faces the lens), so every body
//       of a plume reads the same value at the same pixel: the billows are the plume's, not a body's. It rises with the steam (0.9 m/s). Where the field is thin the steam
//       ends, sooner at a body's rim than at its middle: a billow has an edge.
//   (3) THE LAMP BESIDE IT: every plume knows the lamp of `metro` that lights it most (found once, when the city is built). The field's slope says which way a piece of a
//       billow faces: the side towards the lamp takes it, in the lamp's own colour, the far side stays the night's; and the thin edge of a billow that faces the lamp
//       lets it through brightest.
// The material is this file's own (the plume has two colours: its own cold body and the lamp's; late.js's lateMaterial has one): it keeps late.js's contract by hand
// (LATE.uniforms; additive; no depth written; tested and faded against the scene's depth; dimmed by the haze before it; scaled by the haze's level).
const STEAM_VERT = /* glsl */`attribute vec4 aLamp; attribute vec3 aLCol, aSrc; varying vec2 vUv; varying vec3 vWorld, vLCol, vSrc; varying vec4 vLamp;
void main() { vUv = uv; vLamp = aLamp; vLCol = aLCol; vSrc = aSrc; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const STEAM_FRAG = /* glsl */`uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj; uniform vec4 uLateHaze; uniform vec3 uLateColor; uniform float uLateSoft, uT; varying vec2 vUv; varying vec3 vWorld, vLCol, vSrc; varying vec4 vLamp;
float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
${NOISE}
float wf(vec3 p) { return wn(p * 0.5) * 0.55 + wn(p * 1.3 + 5.0) * 0.45; }
void main() { float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = lateLin(gl_FragCoord.z); if (zf > zs + 0.02) discard;
  float lv = floor(vUv.x) / 15.0; vec2 q = vec2(fract(vUv.x), vUv.y) * 2.0 - 1.0; float r2 = dot(q, q); if (lv <= 0.0 || r2 >= 1.0) discard;
  float w = (1.0 - r2) * (1.0 - r2);
  // the plume's own slice of the air, and the point of it this pixel shows; the field rises with the steam
  vec3 fs = cameraPosition - vSrc, rt = normalize(vec3(fs.z, 0.0, -fs.x)); float s = dot(vWorld - vSrc, rt);
  vec3 p = vec3(vSrc.x + rt.x * s, vWorld.y - uT * 0.9, vSrc.z + rt.z * s);
  const float E0 = 0.24; float n0 = wf(p), nx = wf(p + rt * E0), ny = wf(p + vec3(0.0, E0, 0.0)), n3 = wn(p * 3.4 + 11.0), nn = n0 * 0.78 + n3 * 0.22;
  float B = smoothstep(0.42 - 0.2 * w, 0.57 - 0.2 * w, nn); if (B * w <= 0.0) discard;
  // which way this piece of a billow faces: down the field's slope in the slice, and towards the lens
  vec3 f = normalize(cameraPosition - vWorld), N = normalize(-rt * ((nx - n0) / E0) * 0.9 - vec3(0.0, 1.0, 0.0) * ((ny - n0) / E0) * 0.9 + f * 0.8);
  vec3 Ld = vLamp.xyz - vWorld; float l2 = dot(Ld, Ld); vec3 Lh = Ld * inversesqrt(max(l2, 1e-4)); float E = vLamp.w / (l2 + 4.0), nl = dot(N, Lh);
  float lit = 0.22 + 0.78 * smoothstep(-0.35, 0.85, nl), edge = 4.0 * B * (1.0 - B) * max(nl, 0.0);
  vec3 c = uLateColor * (lv * w * B * (0.5 + 0.5 * nn) * (0.8 + 0.3 * N.y)) + vLCol * (lv * E * w * B * (lit + 1.6 * edge));
  float k = clamp((zs - zf) / max(uLateSoft, 1e-3) + 0.15, 0.0, 1.0);
  vec3 rv = vWorld - cameraPosition; float dist = length(rv), hy = rv.y, a = abs(uLateHaze.y * hy) < 1e-4 ? 1.0 : (1.0 - exp(-uLateHaze.y * hy)) / (uLateHaze.y * hy);
  k *= exp(-max(uLateHaze.x * exp(-uLateHaze.y * (cameraPosition.y - uLateHaze.z)) * a * dist, 0.0));
  gl_FragColor = vec4(c * k * uLateHaze.w, 0.0); }`;
/** sources: [[x, y, z, r, wind x, wind z, rise], ...] (the rims). lamps: metro/lamps.js Lamps (each plume takes its light from the one that lights it most), scatter: how much
 *  of a lamp's light a billow sends on. -> { mesh, update(camPos, t seconds), lit: [which lamp each plume found] } */
export function makeSteam(sources, { puffs = 11, color = [0.62, 0.78, 1.0], level = 0.9, name = 'open2-metro-steam', soft = 3.5, lamps = null, scatter = 0.2 } = {}) {
  const n = sources.length * puffs, mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { ...LATE.uniforms, uLateColor: { value: new THREE.Color(color[0] * level, color[1] * level, color[2] * level) }, uLateSoft: { value: soft }, uT: { value: 0 } }, vertexShader: STEAM_VERT, fragmentShader: STEAM_FRAG });
  const Q = quads(n, mat, name), aL = new Float32Array(n * 16), aC = new Float32Array(n * 12), aS = new Float32Array(n * 12), lit = [];
  // the lamp that lights each plume most: at a point three metres up the plume; a lamp that shines down lights only what is under it
  sources.forEach((S, s) => { let best = null, bv = 0; const px = S[0] + (S[4] ?? 5.5) * 0.05, py = S[1] + 3.0, pz = S[2] + (S[5] ?? 2.6) * 0.05;
    if (lamps) for (const l of lamps.list) { if (l.noGlow || l.kind === 'bay' || l.kind === 'strip' || l.col === 'red') continue; const dx = l.p[0] - px, dy = l.p[1] - py, dz = l.p[2] - pz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 256) continue;
      const ca = -(dx * l.dir[0] + dy * l.dir[1] + dz * l.dir[2]) / Math.sqrt(d2 || 1), v = l.cd * (l.cone >= 3.1 ? 1 : Math.max(0.12, Math.min(1, (ca - Math.cos(l.cone)) / 0.3))) / (d2 + 4); if (v > bv) { bv = v; best = l; } }
    lit.push(best ? { kind: best.kind, p: best.p, cd: best.cd } : null); const c = best ? (COL[best.col] || COL.cold) : [0, 0, 0];
    for (let k = 0; k < puffs; k++) for (let v = 0; v < 4; v++) { const i = (s * puffs + k) * 4 + v; if (best) { aL[i * 4] = best.p[0] + O2_ORIGIN[0]; aL[i * 4 + 1] = best.p[1] + O2_ORIGIN[1]; aL[i * 4 + 2] = best.p[2] + O2_ORIGIN[2]; aL[i * 4 + 3] = best.cd * scatter; } aC[i * 3] = c[0]; aC[i * 3 + 1] = c[1]; aC[i * 3 + 2] = c[2]; aS[i * 3] = S[0] + O2_ORIGIN[0]; aS[i * 3 + 1] = S[1] + O2_ORIGIN[1]; aS[i * 3 + 2] = S[2] + O2_ORIGIN[2]; } });
  Q.mesh.geometry.setAttribute('aLamp', new THREE.BufferAttribute(aL, 4)); Q.mesh.geometry.setAttribute('aLCol', new THREE.BufferAttribute(aC, 3)); Q.mesh.geometry.setAttribute('aSrc', new THREE.BufferAttribute(aS, 3));
  const f = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3();
  return { mesh: Q.mesh, count: n, lit, update(cam, t) { mat.uniforms.uT.value = t; let i = 0; for (let s = 0; s < sources.length; s++) { const S = sources[s]; for (let k = 0; k < puffs; k++, i++) { const a = (t * 0.075 + k / puffs + hash(s, 41)) % 1, h1 = hash(s * 31 + k, 7), h2 = hash(s * 17 + k, 9);
        // (S[4], S[5]: which way the night's air carries it (m at the end of its life; the cooling drums': 5.5, 2.6); S[6]: how far it rises (15))
        const wx = S[4] ?? 5.5, wz = S[5] ?? 2.6, up = S[6] ?? 15, c = [S[0] + wx * a * a + 0.9 * Math.sin(t * 0.31 + k * 2.1 + s) * a + (h1 - 0.5) * S[3] * 0.8, S[1] + a * (up + 0.4 * up * h2), S[2] + wz * a * a + 0.7 * Math.cos(t * 0.27 + k * 1.3) * a * Math.sign(wz || 1) * (wz < 0 ? 0.4 : 1) + (h2 - 0.5) * S[3] * 0.8], R = S[3] * (0.9 + 3.3 * a);
        f.set(cam[0] - c[0], cam[1] - c[1], cam[2] - c[2]).normalize(); r.set(f.z, 0, -f.x).normalize().multiplyScalar(R); u.crossVectors(f, r).normalize().multiplyScalar(R * 1.25);
        put(Q, i, c, [r.x, r.y, r.z], [u.x, u.y, u.z], Math.round(15 * Math.pow(1 - a, 1.4) * Math.min(1, a * 9))); } } Q.P.needsUpdate = Q.U.needsUpdate = true; } };
}

/** edges: [{ a [x, y, z], b [x, y, z], n (how many drips), level (0..1), keep (|x| below which none falls: the route) }]. -> { mesh, update(camPos, t seconds) } */
export function makeDrips(edges, { color = [1.0, 0.95, 0.85], level = 2.4 } = {}) {
  const D = []; let q = 0; for (const E of edges) for (let k = 0; k < E.n; k++) { q++; const t = hash(q, 3), x = E.a[0] + (E.b[0] - E.a[0]) * t, y = E.a[1] + (E.b[1] - E.a[1]) * t, z = E.a[2] + (E.b[2] - E.a[2]) * t; if (Math.abs(x) < (E.keep ?? 2.4)) continue;
      D.push({ x: x + (hash(q, 4) - 0.5) * 0.04, y, z: z + (hash(q, 5) - 0.5) * 0.04, P: 0.7 + 2.6 * hash(q, 6), ph: hash(q, 8), T: Math.sqrt(2 * (y - (E.floor ?? 0)) / 9.81), lv: Math.max(1, Math.round(15 * (E.level ?? 1) * (0.4 + 0.6 * hash(q, 9)))) }); }
  const Q = quads(D.length, lateMaterial({ color: color.map(c => c * level), soft: 0.05, body: 'float lateShape() { float lv = floor(vUv.x) / 15.0; vec2 q = vec2(fract(vUv.x), vUv.y) * 2.0 - 1.0; return lv * (1.0 - smoothstep(0.2, 1.0, abs(q.x))) * (1.0 - smoothstep(0.55, 1.0, abs(q.y))); }' }), 'open2-metro-drips');
  const r = new THREE.Vector3();
  return { mesh: Q.mesh, count: D.length, update(cam, t) { for (let i = 0; i < D.length; i++) { const d = D[i], tau = ((t / d.P + d.ph) % 1) * d.P; if (tau > d.T) { put(Q, i, [d.x, -50, d.z], [0, 0, 0], [0, 0, 0], 0); continue; }
        const v = 9.81 * tau, y = d.y - 0.5 * 9.81 * tau * tau, len = Math.max(0.018, v * 0.008); r.set(cam[2] - d.z, 0, -(cam[0] - d.x)).normalize().multiplyScalar(0.007); put(Q, i, [d.x, y, d.z], [r.x, 0, r.z], [0, len, 0], d.lv); } Q.P.needsUpdate = Q.U.needsUpdate = true; } };
}
