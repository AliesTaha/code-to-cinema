// pools.js (v11 r3 open2, system `metro`, ROUND 2; re-made in ROUND 3). WHAT THE CITY'S LAMPS THROW ON THE YARD (the first critic's finding 3: "a string of sodium
// lamps 10 m over a wet yard full of white helmets, and not one warm pool"; "the eye throws nothing on the yard").
// `metro` may make no light (the bible, Amendment A): its lamps "are shining surfaces with their own additive glow cards in rig.late". This is that, done so that the
// light lies on WHATEVER IS THERE: over each lamp's pool stands a drum of air, drawn into rig.late; at every pixel its fragment reads the scene's depth, finds the POINT
// OF THE SCENE that the pixel shows (the concrete, a helmet, a shoulder, a mast's foot), and adds what the lamp sends to that point (its candelas, its cone, the square
// of the distance, the way the surface faces). It is additive and knows no colour of what it lights (one reflectance for all: POOL.rho). If `city` lights its yard and
// its files from rig.metro.lampsAt() itself, this goes out: ?k={"o2":{"metro":{"noPools":1}}}.
// THE EYE's wash: the same, from its lit face (eight points on it), over the files before the bridge; it follows the eye's own level of the frame: it dips when it blinks.
//
// ROUND 3 (the second critic's finding 1: "THE LIGHT ON THE YARD ENDS IN A RULED LINE ON EVERY PIER"). Round 2's drum ended 1.98 m over the ground, was drawn by its
// front faces, and lit only points under 2.23 m; and the bake faded the same lamps out below 2.4 m. The lens flies at 2.2 m: a ray that looked above eye level never
// entered a drum, so on everything upright the light stopped at the frame's horizon. What is different now:
//   * NOTHING IS CUT AT A HEIGHT. The light is whole up to POOL.y0 (2.4 m) and fades to nothing at POOL.top (7 m): a mast's foot, a tower's leg, a carrier, a tall unit
//     are lit from the ground up and lose the light slowly, well under the steel that the bake lights.
//   * THE LENS MAY BE INSIDE A DRUM: the drums are closed and drawn by their BACK faces (no depth test; the fragment tests the scene's own point): every pixel whose
//     ray crosses a drum is lit once, from outside and from inside alike. (Round 2 kept the drums' top 0.20 m under the lens; that margin is gone with its reason.)
//   * A SURFACE IS LIT BY THE WAY IT FACES: the point's normal is taken from the depth buffer (where the depth is smooth: at a silhouette it is not asked), so a
//     helmet's crown and a shoulder take the lamp whole, a flank that faces it a part, a back turned to it only POOL.fill (what the lit yard throws back). The ground,
//     which looks up, is lit exactly as it was.
//   * `metro`'s OWN PIERS ARE LEFT ALONE HERE (plan.js PIERS: their footprints): they take the same lamps by the same function from the bake (lamps.js poolShape),
//     with their own concrete under the light: a pier's foot and its shaft are one surface under one light.
// The material is this file's own (late.js's lateMaterial discards a fragment that lies behind the scene, which a drum's back face always does): it keeps late.js's
// contract by hand: the same uniforms (LATE.uniforms: the scene's depth, the frame's size, the projection, the haze), additive, no depth written, dimmed by the haze
// between the lens and the point that is lit, scaled by the haze's level (uLateHaze.w). If late.js changes what those uniforms mean, this must follow.
import * as THREE from 'three';
import { LATE } from '../late.js';
import { O2_ORIGIN } from '../map.js';
import { COL, POOL, poolOf } from './lamps.js';
import { PIERS } from './plan.js';

export { POOL };
const VERT = /* glsl */`varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const fl = v => (Number.isInteger(v) ? v.toFixed(1) : String(v));
// the fragment: `body` gives float poolLight(vec3 P (world), vec3 N (unit, towards the lens), float trust (0: N is not to be believed .. 1), float y (over the ground))
const FRAG = body => /* glsl */`
uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj; uniform vec4 uLateHaze; uniform vec3 uLateColor, uPoolY, uO2; varying vec2 vUv; varying vec3 vWorld;
float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
// how a surface takes a light that comes along Lh: its own cosine where its normal is known, and POOL.fill of an upward face's in any case
float poolFace(vec3 N, vec3 Lh, float trust) { float up = max(Lh.y, 0.0), nl = max(dot(N, Lh), 0.0); return mix(up, mix(nl, up, ${fl(POOL.fill)}), trust); }
${body}
void main() {
  float dS = texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x, zs = lateLin(dS), zf = lateLin(gl_FragCoord.z);
  vec3 P = cameraPosition + (vWorld - cameraPosition) * (zs / max(zf, 1e-4));      // the point of the scene this pixel shows
  // its normal, from the depth buffer; where the depth jumps or runs away (a silhouette, a thing a pixel thin, the far ground at a grazing angle) it is not believed,
  // and the point is lit as a face that looks up (which the far ground is)
  vec3 ddx = dFdx(P), ddy = dFdy(P); float e = max(abs(dFdx(zs)), abs(dFdy(zs))) / max(zs, 1e-3), trust = 1.0 - smoothstep(0.003, 0.008, e);
  vec3 N = cross(ddx, ddy); float nn = dot(N, N); N = nn > 1e-20 ? N * inversesqrt(nn) : vec3(0.0, 1.0, 0.0); if (dot(N, cameraPosition - P) < 0.0) N = -N;
  float y = P.y - uPoolY.x; if (dS >= 0.9999999 || y > uPoolY.z || y < -0.6) discard;
  float k = poolLight(P, N, trust, y) * (1.0 - smoothstep(uPoolY.y, uPoolY.z, y)); if (!(k > 0.0)) discard;
  // the haze between the lens and the point that is lit (late.js's own arithmetic)
  vec3 rv = P - cameraPosition; float dist = length(rv), hy = rv.y, a = abs(uLateHaze.y * hy) < 1e-4 ? 1.0 : (1.0 - exp(-uLateHaze.y * hy)) / (uLateHaze.y * hy);
  k *= exp(-max(uLateHaze.x * exp(-uLateHaze.y * (cameraPosition.y - uLateHaze.z)) * a * dist, 0.0));
  gl_FragColor = vec4(uLateColor * k * uLateHaze.w, 0.0); }`;
// plan.js PIERS, for the shader: is the point q (O2 metres) inside a pier's grown footprint and over the ground?
const PIER = (() => { const b = PIERS.bridge, r = PIERS.rail, g = PIERS.pad, P = PIERS.pitch;
  return `bool inPier(vec3 q) { if (q.y < ${fl(PIERS.ground)}) return false; float px = abs(mod(q.x - ${fl(PIERS.x0)} + ${fl(P / 2)}, ${fl(P)}) - ${fl(P / 2)});
    return (px < ${fl(b.hx + g)} && abs(q.z - ${fl(b.zc)}) < ${fl(b.hz + g)} && abs(q.x) < ${fl(b.xMax)}) || (px < ${fl(r.hx + g)} && abs(q.z - ${fl(r.zc)}) < ${fl(r.hz + g)}); }`; })();

function poolMaterial(color, body, uniforms) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { ...LATE.uniforms, uLateColor: { value: new THREE.Color(color[0], color[1], color[2]) }, uPoolY: { value: new THREE.Vector3(O2_ORIGIN[1], POOL.y0, POOL.top) }, uO2: { value: new THREE.Vector3(...O2_ORIGIN) }, ...uniforms },
    vertexShader: VERT, fragmentShader: FRAG(body) });
}
// (uPoolY: the ground's world y; where the light begins to fade and where it ends, in metres over the ground)

function drums(list) {      // list: [{ c [x, z], r }] -> one mesh: CLOSED drums (a side, a lid, a floor), their faces outward; uv.x = which
  const n = 20, pos = [], uv = [], idx = [], y0 = -0.4, y1 = POOL.top + 0.05;
  list.forEach((d, i) => { const b = pos.length / 3; for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI, x = d.c[0] + Math.cos(a) * d.r * 1.02, z = d.c[1] + Math.sin(a) * d.r * 1.02; pos.push(x, y1, z, x, y0, z); uv.push(i, 0, i, 0); }
    pos.push(d.c[0], y1, d.c[1], d.c[0], y0, d.c[1]); uv.push(i, 0, i, 0); const ct = b + n * 2, cb = ct + 1;
    for (let k = 0; k < n; k++) { const p = b + k * 2, q = b + ((k + 1) % n) * 2; idx.push(ct, q, p); idx.push(cb, p + 1, q + 1); idx.push(p, q, q + 1, p, q + 1, p + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

/** lamps: metro/lamps.js Lamps (those with pool > 0 throw one). eye: { p, n, w, h } (O2) or null. -> { meshes, update(eyeLevel), count, lamps } */
export function makePools(lamps, eye = null, K = {}) {
  const gain = K.poolGain ?? POOL.gain, meshes = [], O = O2_ORIGIN;
  let nLamps = 0;
  for (const name of ['sodium', 'cold']) { const L = lamps.list.filter(l => l.pool > 0 && (l.col === name || (name === 'cold' && l.col === 'white'))).slice(0, POOL.max); if (!L.length) continue;
    const P = [], D = [], R2 = [], list = L.map(l => { const q = poolOf(l);
      P.push(new THREE.Vector4(l.p[0] + O[0], l.p[1] + O[1], l.p[2] + O[2], l.cd * l.pool * gain * POOL.rho / Math.PI)); D.push(new THREE.Vector4(l.dir[0], l.dir[1], l.dir[2], q.cosC)); R2.push(new THREE.Vector4(q.c[0] + O[0], q.c[1] + O[2], q.r, 0)); return q; });
    while (P.length < POOL.max) { P.push(new THREE.Vector4(0, -1e4, 0, 0)); D.push(new THREE.Vector4(0, -1, 0, 0)); R2.push(new THREE.Vector4(0, 0, 1, 0)); }
    // (THE SAME ARITHMETIC AS lamps.js poolShape, which the bake uses for the piers: change both or neither)
    const mat = poolMaterial(COL[name], `uniform vec4 uPool[${POOL.max}], uPoolD[${POOL.max}], uPoolR[${POOL.max}]; ${PIER}
      float poolLight(vec3 P, vec3 N, float trust, float y) { int i = int(vUv.x + 0.5); vec4 L = uPool[i], Dv = uPoolD[i], R = uPoolR[i];
        float rim = 1.0 - smoothstep(0.72, 1.0, length(P.xz - R.xy) / R.z); if (rim <= 0.0 || inPier(P - uO2)) return 0.0;
        vec3 d = L.xyz - P; float r2 = dot(d, d), il = inversesqrt(r2); vec3 Lh = d * il; float ca = -dot(Lh, Dv.xyz), cone = smoothstep(Dv.w, mix(Dv.w, 1.0, 0.45), ca);
        return L.w * cone * rim * poolFace(N, Lh, trust) / max(r2, 6.0); }`, { uPool: { value: P }, uPoolD: { value: D }, uPoolR: { value: R2 } });
    const m = new THREE.Mesh(drums(list), mat); m.frustumCulled = false; m.name = 'open2-metro-pools-' + name; meshes.push(m); nLamps += L.length; }
  let eyeMat = null;
  if (eye && !K.noEyeWash) { const n = eye.n, R = new THREE.Vector3(n[2], 0, -n[0]).normalize(), U = new THREE.Vector3().crossVectors(new THREE.Vector3(...n), R), pts = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const u = ((i + 0.5) / 4 - 0.5) * eye.w, v = ((j + 0.5) / 2 - 0.5) * eye.h; pts.push(new THREE.Vector3(eye.p[0] + R.x * u + U.x * v + O[0], eye.p[1] + R.y * u + U.y * v + O[1], eye.p[2] + R.z * u + U.z * v + O[2])); }
    // one slab of air over the files before the bridge, as far as the eye's light is anything; its light fades to nothing over the slab's last six metres on three sides
    // (on the fourth, at the eye's own foot, it is nothing by itself: the face looks away)
    const x0 = eye.p[0] - 34, x1 = eye.p[0] + 34, z0 = eye.p[2] - 40, z1 = eye.p[2] - 0.4, y0 = -0.4, y1 = POOL.top + 0.05;
    eyeMat = poolMaterial(COL.white, `uniform vec3 uEyeP[8], uEyeN; uniform float uEyeK; uniform vec4 uEyeBox;
      float poolLight(vec3 P, vec3 N, float trust, float y) { float e = 0.0; for (int i = 0; i < 8; i++) { vec3 d = uEyeP[i] - P; float r2 = max(dot(d, d), 16.0), il = inversesqrt(r2); vec3 Lh = d * il; e += max(-dot(Lh, uEyeN), 0.0) * poolFace(N, Lh, trust) / r2; }
        float edge = smoothstep(0.0, 6.0, min(min(P.x - uEyeBox.x, uEyeBox.y - P.x), P.z - uEyeBox.z)); return uEyeK * e * edge; }`,
      { uEyeP: { value: pts }, uEyeN: { value: new THREE.Vector3(...n) }, uEyeK: { value: 0 }, uEyeBox: { value: new THREE.Vector4(x0 + O[0], x1 + O[0], z0 + O[2], 0) } });
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const m = new THREE.Mesh(g, eyeMat); m.frustumCulled = false; m.name = 'open2-metro-pools-eye'; meshes.push(m); }
  const eyeK = eye ? POOL.eyeRad * (K.eyeGain ?? POOL.eyeGain) * (eye.w * eye.h / 8) * POOL.rho / Math.PI : 0;
  return { meshes, count: meshes.length, lamps: nLamps, update(eyeLevel = 1) { if (eyeMat) eyeMat.uniforms.uEyeK.value = eyeK * eyeLevel; } };
}
