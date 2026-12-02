// glow.js (v11 r3 open2, `register`). WHAT THE MACRO LENS MAKES OF FAR LIGHTS (bible B.1.11, 1b): the older Registers' pins, and the two red bars of the overseers C
// and D, as DISCS: each the size and the shape of the lens's own circle of confusion for a thing at that distance, standing where the MIDDLE of the lens sees it.
//
// Why cards. The Engine makes depth of field from sub-frames, each through another point of the aperture, and clamps every sample at 96. A pin 520 m away is a
// thousandth of a pixel: whatever a sub-frame draws for it, spread over a disc 200 x 250 px (frame 0 at 3840: 62 mm, f/16, focused at 10 cm), is nothing. A real
// lens puts ALL of a far light's flux into its disc. So the disc itself is drawn, once a sub-frame, sharp, with the radiance the flux gives it: its place has the
// aperture's shear of this sub-frame taken out again (Engine._applyLens publishes it: ctx.lensOffset), so it stands still while everything else swims round it;
// its half axes are the aperture's (R / squeeze, R) seen at 1/focus - 1/distance. What stands before a light cuts into its disc, sub-frame by sub-frame, as it would.
//   createGlow({ R, U, rig, K, color, bars: [{ at: [x, y, z] (O2), yaw, color }] }) -> { mesh, n, tris, material, frame(f) }
// The cards are in `rig.late` (things of light in the air: added after the haze, dimmed by the haze before them, tested against the scene's depth): a material of
// their own that takes late.js's uniforms. They exist only while the lens blurs far things to more than a few pixels (the macro of frames 0 to about 31): beyond
// that the towers' own pins (pins.js createOlder: a field in their skin) are what a lens would show.
// A disc of an older Register stands for a cluster of its pins (a tower 40 % full has 440,000 of them on the side one sees: their discs would sum to a smooth
// pillar; the pillar is drawn as some hundreds of discs of unequal light so that it is READ as discs: the director's check counts them). Each rides its own ring,
// turning with it (the same speeds as the skin's field). Pure in time.
import * as THREE from 'three';
import { LATE } from '../late.js';

const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export function createGlow({ R, U, rig, K = {}, color = [0.84, 0.92, 1.0], bars = [] }) {
  const level = (K.glow ?? 1) * 0.85, nBase = K.glowN ?? 240, red = K.glowRed ?? 1, C = [], P = [], Q = [], col = [], pos = [], idx = []; let n = 0;
  const add = (c, p, q, rgb) => { for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { C.push(...c); P.push(...p); Q.push(...q); col.push(...rgb); pos.push(x, y, 0); } idx.push(4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 2, 4 * n + 1, 4 * n + 3); n++; };
  // ---- the older Registers: discs on their rings, more of them the fuller the tower, more towards its top (as the skin's field has it)
  const wk = []; let wsum = 0; for (let kf = 0; kf < R.rings; kf++) { wsum += 0.45 + 1.1 * kf / 27; wk.push(wsum); }
  R.older.forEach((O, j) => { const nj = Math.round(nBase * O.stars / 0.4);
    for (let i = 0; i < nj; i++) { const s = (j + 1) * 100003 + i * 7, h1 = hash(s), h2 = hash(s + 1) * wsum, h3 = hash(s + 2), h4 = hash(s + 3), h5 = hash(s + 4); let kf = 0; while (wk[kf] < h2) kf++;
      const k = 28 - kf, sp = (k % 2 > 0.5 ? 1 : -1) * (0.32 + 0.055 * ((k * 7) % 11)), b = (0.40 + 1.5 * h4 * h4) * (h5 > 0.93 ? 2.3 : 1) * 9.0 * level;
      add([O.at[0], O.at[1], R.R], [h1 * 2 * Math.PI, kf * 6 + 0.15 + 3.9 * h3, -sp / R.R, 0.03], [0.40, 60, 0.1, 0], [color[0] * b, color[1] * b, color[2] * b]); } });
  // ---- the overseers' bars that look at the lens of frame 0: one red disc each
  for (const B of bars) { const c = B.color || [1, 0.05, 0.03], b = 4.2 * red; add([B.at[0], B.at[2], 0.11], [B.yaw, B.at[1], 0, 0.0], [0.45, 0.35, 0.02, 1], [c[0] * b, c[1] * b, c[2] * b]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(P, 4));
  g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 4)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const u = { ...LATE.uniforms, uTime: U.uTime, uLens: { value: new THREE.Vector3(0, 0, 10) }, uAp: { value: new THREE.Vector2(0.001, 0.001) }, uSize: { value: new THREE.Vector2(1920, 1080) }, uOn: { value: 1 }, uBarOn: { value: 1 }, uDbg: { value: new THREE.Vector2(K.glowNoDepth ? 1 : 0, K.glowNoHaze ? 1 : 0) }, uAirClamp: { value: new THREE.Vector2(...(K.glowAir || [0.11, 0.22])) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
      uniform float uTime, uOn, uBarOn; uniform vec3 uLens; uniform vec2 uAp, uSize; attribute vec3 aC, aCol; attribute vec4 aP, aQ;
      varying vec2 vQ, vCtr; varying vec3 vCol, vW; varying float vAa, vMargin, vBar;
      void main() { float a = aP.x + aP.z * uTime, sn = sin(a), cs = cos(a); vec3 N = vec3(sn, 0.0, cs), pL = vec3(aC.x + aC.z * sn, aP.y, aC.y + aC.z * cs); vec4 w4 = modelMatrix * vec4(pL, 1.0); vec3 pW = w4.xyz;
        vec3 toE = cameraPosition - pW; float dist = length(toE), cv = dot(normalize(mat3(modelMatrix) * N), toE) / dist;
        vec4 mv = viewMatrix * w4; float d = -mv.z, k = uLens.z - 1.0 / max(d, 1e-3); vec4 clip = projectionMatrix * mv;
        // where the MIDDLE of the lens sees it: this sub-frame's aperture point moved it by P0 ox (1/F - 1/d) (Engine._applyLens: the camera steps aside, the projection is sheared)
        clip.xy -= vec2(projectionMatrix[0][0] * uLens.x, projectionMatrix[1][1] * uLens.y) * k * clip.w;
        vec2 coc = vec2(projectionMatrix[0][0] * uAp.x, projectionMatrix[1][1] * uAp.y) * abs(k), cpx = coc * 0.5 * uSize;      // the disc's half axes: of the frame (-1 .. 1), in pixels
        // only while the lens makes a disc of it (more than 0.3 % of the frame's height), only from its own side, never behind the lens
        float on = smoothstep(0.003, 0.009, cpx.y / uSize.y) * smoothstep(aP.w, aQ.x, cv) * step(0.05, d) * (aQ.w > 0.5 ? uBarOn : uOn);
        float mg = 1.0 + 2.0 / max(min(cpx.x, cpx.y), 1.0); vQ = position.xy * mg; vAa = 1.5 / max(min(cpx.x, cpx.y), 1.0); vMargin = max(aQ.y, aQ.z * d); vBar = aQ.w; vCol = aCol * on; vW = pW; vCtr = clip.xy / clip.w;
        clip.xy += position.xy * coc * mg * clip.w; gl_Position = on > 0.0 ? clip : vec4(0.0, 0.0, 2.0, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj, uDbg, uAirClamp; uniform vec4 uLateHaze; varying vec2 vQ, vCtr; varying vec3 vCol, vW; varying float vAa, vMargin, vBar;
      float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
      void main() { float r = length(vQ); if (r > 1.0 + vAa) discard;
        // what stands clearly before the light hides it (this sub-frame's own depth: over the sub-frames a near edge cuts softly into the disc)
        float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = lateLin(gl_FragCoord.z); if (zs < zf - vMargin && uDbg.x < 0.5) discard;
        // the disc: flat, a hair brighter at its rim (an over-corrected lens), and cut by the barrel towards the frame's corners (a cat's eye)
        float disc = (1.0 - smoothstep(1.0 - vAa, 1.0 + vAa, r)) * (0.88 + 0.16 * smoothstep(0.78, 0.97, r)), cat = 1.0 - smoothstep(1.22 - vAa, 1.22 + vAa, length(vQ + vCtr * vec2(0.42, 0.30)));
        vec3 rv = vW - cameraPosition; float dist = length(rv), dy = rv.y, a = abs(uLateHaze.y * dy) < 1e-4 ? 1.0 : (1.0 - exp(-uLateHaze.y * dy)) / (uLateHaze.y * dy);
        float air = exp(-max(uLateHaze.x * exp(-uLateHaze.y * (cameraPosition.y - uLateHaze.z)) * a * dist, 0.0));
        // (a far tower's discs keep between 11 and 22 % of their light whatever the haze: the blockout's haze would put them out altogether (it lets 0.01 % through
        //  520 m at the lens's height), a thin one would burn the pillar white: the pillar of discs is in the picture by the director's decision, not by the weather)
        if (vBar < 0.5) air = clamp(air, uAirClamp.x, uAirClamp.y); if (uDbg.y > 0.5) air = 1.0;
        vec3 c = vCol * disc * cat * air * uLateHaze.w; gl_FragColor = vec4(any(isnan(c)) || any(isinf(c)) ? vec3(0.0) : c, 0.0); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'open2-register-glow'; mesh.renderOrder = 4;
  // this sub-frame's lens: read when the card is drawn (the Engine sets the aperture point after everything has been posed)
  mesh.onBeforeRender = () => { const E = rig.engine; if (!E) return; const L = E.lens, off = (E.ctx && E.ctx.lensOffset) || [0, 0], Ra = (L.focal * 0.001) / (2 * L.fstop) * (L.bokehScale ?? 1);
    u.uLens.value.set(off[0], off[1], 1 / Math.max(L.focus, 0.05)); u.uAp.value.set(Ra / (L.squeeze || 1), Ra); u.uSize.value.set(E.width, E.height); m.uniformsNeedUpdate = true; };
  return { mesh, material: m, n, tris: n * 2, frame(f, barsOn) { u.uBarOn.value = barsOn ? 1 : 0; } };
}
