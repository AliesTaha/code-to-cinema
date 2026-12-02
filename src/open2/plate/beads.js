// plate/beads.js (v11 r3 open2, system `plate`). THE RAIN ON THE STEEL: beads that cling to the wet plate, each a small lens: the world mirrored in its skin and,
// inside it, the world upside down (the steel under a bead is a mirror, so a bead on it is a ball lens laid on a mirror); the hot trench seen THROUGH a bead that
// lies on or by it; each near light gathered to a crescent on its far side.
//   * 560 beads of 0.2 to 1.5 mm over the plate (thick where the lens is close), and 2,200 small ones (0.07 to 0.28 mm) where frame 0 looks: the mist as real drops
//   * the 3 mm bead in frame 0's lower left corner
//   * THE BEAD THAT RUNS: down the stem of the G from frame 2, round its foot, over the lower lip at 9, and off
//   * eight drops that are still creeping down the wall (a millimetre or two in the first second: the rain has only just stopped)
//   makeBeads({ rows, segs, env, envI, hw, extent, atlasB, K }) -> { group, pose(f, lightsAt(f), plateRot, headS), list: [[s, v, r], ...], uniforms, triangles, drawCalls }
// Where they may stand: on plain steel only (not in a trench, a cell, a rule, a dot; nothing over 0.25 mm where the fly's feet stand; not on the tag); never more
// than 1.4 mm proud (the contract allows 4).
import * as THREE from 'three';
import { PLATE, o2ToPlate } from '../map.js';

const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
/** a bead: a cap of a sphere with its foot on z = 0, the foot's radius 1 (contact angle `deg`) */
function capGeometry(seg, rings, deg = 78) { const th = deg * Math.PI / 180, g = new THREE.SphereGeometry(1 / Math.sin(th), seg, rings, 0, 2 * Math.PI, 0, th); g.rotateX(Math.PI / 2); g.translate(0, 0, -Math.cos(th) / Math.sin(th)); return g; }

const BEAD_PARS = /* glsl */`
uniform vec3 uL0P, uL0C, uL1P, uL1C, uSteel; uniform float uInside, uFrame, uHeadS; uniform mat3 normalMatrix, uPlateRot; uniform mat4 modelViewMatrix; uniform vec3 uHeatP[4], uHeatC[4];
uniform sampler2D tAtlasB; uniform vec4 uRectB;
varying vec3 vBeadN; varying vec3 vBeadP; varying vec3 vBeadC; varying float vBeadR; varying vec3 vBeadW;
// a light gathered by the drop on the steel under it: a hot crescent on the side away from the light (q: the place in the drop's foot, its radius 1)
vec3 beadCaustic(vec3 LP, vec3 LC, vec2 q) { vec3 d = vBeadC - LP; float d2 = max(dot(d, d), 1e-8); vec2 dir = normalize(d.xy + 1e-9); float along = dot(q, dir), across = dot(q, vec2(-dir.y, dir.x));
  float g = smoothstep(0.15, 0.72, along) * (1.0 - smoothstep(0.80, 1.0, length(q))) * exp(-across * across / 0.16); return LC / d2 * g * clamp(abs(d.z) / sqrt(d2) + 0.25, 0.0, 1.0); }
// lights.js heat(age) and the cutter's pace, as plate/steel.js has them
vec3 beadHeat(float age) { if (age < 0.0) return vec3(0.0);
  vec3 k0 = vec3(70.0, 57.4, 38.5), k1 = vec3(30.0, 18.6, 9.0), k2 = vec3(12.0, 6.0, 2.16), k3 = vec3(5.0, 2.1, 0.6), k4 = vec3(2.2, 0.88, 0.22);
  if (age < 0.5) return mix(k0, k1, smoothstep(0.0, 0.5, age)); if (age < 2.0) return mix(k1, k2, smoothstep(0.5, 2.0, age)); if (age < 5.0) return mix(k2, k3, smoothstep(2.0, 5.0, age)); if (age < 8.0) return mix(k3, k4, smoothstep(5.0, 8.0, age));
  return mix(k4, vec3(0.0), smoothstep(8.0, 12.0, age)); }
float beadCut(float s) { float a = 13.0 - 158.4 * (0.095 - s) / 0.095, b = 13.0 * (s - 0.085) / 0.009; return mix(a, b, smoothstep(0.080, 0.085, s)); }
`;
function beadMaterial(env, envI, U) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 0.035, ior: 1.333, envMap: env || null, envMapIntensity: envI, specularIntensity: 1 });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uRunM; uniform float uRunR; varying vec3 vBeadN; varying vec3 vBeadP; varying vec3 vBeadC; varying float vBeadR; varying vec3 vBeadW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBeadN = normal; vBeadP = position;
        #ifdef USE_INSTANCING
        vBeadC = instanceMatrix[3].xyz; vBeadR = length(instanceMatrix[0].xyz); vBeadW = (instanceMatrix * vec4(position, 1.0)).xyz;
        #else
        vBeadC = uRunM[3].xyz; vBeadR = uRunR; vBeadW = (uRunM * vec4(position, 1.0)).xyz;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + BEAD_PARS)
      // WHAT COMES BACK OUT OF THE DROP. The lens's ray is bent in, crosses the drop, is bent out (the world it then sees is turned over), and the mirror under the
      // drop turns it back to this side of the wall. Dimmed by the steel. Where the ray bent in meets a hot trench of the hero line, the drop holds that glow.
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 Vv = normalize(vViewPosition), Nv = normal; float nv = clamp(dot(Nv, Vv), 0.0, 1.0);
          vec3 wallV = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
          vec3 T1 = refract(-Vv, Nv, 0.75), Ne = normalize(Nv - 2.0 * dot(Nv, T1) * T1), T2 = refract(T1, -Ne, 1.333); if (dot(T2, T2) < 0.5) T2 = reflect(T1, -Ne);
          vec3 Dv = T2 - 2.0 * min(dot(T2, wallV), 0.0) * wallV;
          #ifdef ENVMAP_TYPE_CUBE_UV
          vec3 inside = textureCubeUV(envMap, inverseTransformDirection(normalize(Dv), viewMatrix), 0.045).rgb * envMapIntensity;
          #else
          vec3 inside = vec3(0.02, 0.03, 0.05);
          #endif
          float fr = 0.02 + 0.98 * pow(1.0 - nv, 5.0), body = (1.0 - fr) * smoothstep(0.02, 0.35, nv);
          vec2 q = vBeadP.xy;
          vec3 caus = beadCaustic(uL0P, uL0C, q) + beadCaustic(uL1P, uL1C, q);
          // the hero line's glow (plate.js gives the lights the steel is lit by): a glint on the drop's skin, a crescent inside it
          vec3 glint = vec3(0.0); vec3 Rv = reflect(-Vv, Nv); float sz = smoothstep(0.00008, 0.0007, vBeadR);      // (a small drop's glint is a small glint: the mist must not bury the name it lies round)
          for (int hi = 0; hi < 4; hi++) { vec3 dP = uHeatP[hi] - vBeadC; float d2 = dot(dP, dP); if (d2 > 0.09) continue; vec3 E = uHeatC[hi] / (0.06 * sqrt(d2) + 0.4 * d2 + 1.5e-4) * (1.0 - smoothstep(0.03, 0.09, d2));
            vec3 Lv = normalize((modelViewMatrix * vec4(uHeatP[hi], 1.0)).xyz + vViewPosition); glint += E * (0.04 + 0.96 * pow(1.0 - max(dot(Nv, Lv), 0.0), 5.0)) * pow(max(dot(Rv, Lv), 0.0), 900.0) * 14.0 * mix(0.10, 1.0, sz);
            vec2 dir = normalize(-dP.xy + 1e-9); float along = dot(q, dir), across = dot(q, vec2(-dir.y, dir.x)); caus += E * 14.0 * mix(0.25, 1.0, sz) * smoothstep(0.15, 0.72, along) * (1.0 - smoothstep(0.80, 1.0, length(q))) * exp(-across * across / 0.16); }
          // the hot trench through the drop: where the ray that was bent in comes down on the plate
          vec3 Tp = transpose(uPlateRot) * inverseTransformDirection(T1, viewMatrix), hot = vec3(0.0);
          if (Tp.z < -0.02) { vec2 hq = vBeadW.xy + Tp.xy * ((-0.0009 - vBeadW.z) / Tp.z);
            if (hq.y > -0.004 && hq.y < 0.026 && hq.x > -0.004 && hq.x < 0.100) { vec2 ub = (hq - uRectB.xy) / (uRectB.zw - uRectB.xy); float dT = textureLod(tAtlasB, ub, 0.0).r * 0.008, inT = (1.0 - smoothstep(0.00135, 0.00160, dT)) * (1.0 - smoothstep(uHeadS - 0.00025, uHeadS + 0.0003, hq.x));
              hot = beadHeat((uFrame - beadCut(hq.x)) / 24.0) * inT * (1.0 - 0.45 * smoothstep(0.0004, 0.0014, dT)); hot *= min(1.0, max(6.0, hot.r) / max(hot.r * 1.0, 1e-4)); } }
          totalEmissiveRadiance += uInside * body * (uSteel * (inside + 0.024 * caus) + 0.85 * hot) + glint; }`);
  };
  m.customProgramCacheKey = () => 'open2-plate-bead-8';
  return m;
}

export function makeBeads({ rows, segs, env, envI, hw, extent, atlasB, K }) {
  const group = new THREE.Group(); group.name = 'open2-plate-beads';
  // ---- where a bead may not stand: 0.5 mm cells, each with its distance class to the nearest stroke's centre line (a trench's lip is 1.5 mm from it, its burr to 2.1) ----
  const CW = 0.0005, GX = Math.ceil(2 * hw / CW), GY = Math.ceil((extent.v[1] - extent.v[0]) / CW), occ = new Uint8Array(GX * GY), pad = 0.0034;      // occ: 2 = within 2.2 mm of a stroke, 1 = within 3.4 mm
  for (const q of segs) { const x0 = Math.floor((Math.min(q[0], q[2]) - pad + hw) / CW), x1 = Math.floor((Math.max(q[0], q[2]) + pad + hw) / CW), y0 = Math.floor((Math.min(q[1], q[3]) - pad - extent.v[0]) / CW), y1 = Math.floor((Math.max(q[1], q[3]) + pad - extent.v[0]) / CW), vx = q[2] - q[0], vy = q[3] - q[1], l2 = vx * vx + vy * vy || 1e-12;
    for (let y = Math.max(0, y0); y <= Math.min(GY - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(GX - 1, x1); x++) { const px = (x + 0.5) * CW - hw, py = (y + 0.5) * CW + extent.v[0], t = Math.min(1, Math.max(0, ((px - q[0]) * vx + (py - q[1]) * vy) / l2)), d = Math.hypot(px - q[0] - t * vx, py - q[1] - t * vy), k = y * GX + x;
        if (d < 0.0022 + (q[4] ? -0.0012 : 0)) occ[k] = 2; else if (d < 0.0034 + (q[4] ? -0.0020 : 0) && occ[k] < 1) occ[k] = 1; } }
  const occAt = (s, v) => { const x = Math.floor((s + hw) / CW), y = Math.floor((v - extent.v[0]) / CW); return x < 0 || y < 0 || x >= GX || y >= GY ? 2 : occ[y * GX + x]; };
  const free = (s, v, r) => { if (Math.abs(s) > hw - 0.034 - r || v < extent.v[0] + 0.034 + r || v > extent.v[1] - 0.034 - r) return false;
    const lim = r > 0.0005 ? 1 : 2; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (occAt(s + dx * r, v + dy * r) >= lim) return false;
    const ci = Math.floor((s + 0.55 + 0.0138) / PLATE.col), ri = Math.floor((v + 0.005) / PLATE.line), lx = s - (ci - 2) * PLATE.col, ly = v - ri * PLATE.line;
    if (Math.hypot(lx - 0.2535, ly - 0.011) < 0.0078 + r) return false;                                     // a verdict cell
    if (Math.abs(ly - 0.011) < 0.0016 + r) return false;                                                    // the leader's line
    if (lx < -0.0078 + r) return false;                                                                      // the double rule
    if (s > -0.0056 - r && s < 0.0022 + r && v > -0.0028 - r && v < 0.0018 + r) return false;               // the tag
    if (r > 0.00025 && s > -0.0080 - r && s < 0.0110 + r && v > -0.0040 - r && v < 0.0225 + r) return false; // where the fly stands: nothing a foot could not stand on
    return true; };
  // ---- the beads: [s, v, r] ----
  // (map.js PLATE.bead, (-0.040, 0.003), is outside frame 0: that frame's left edge meets the wall at s = -0.034 and its lower edge is at v = +1.7 mm there. The 3 mm bead stands
  //  where the frame's lower left corner is: DECISIONS.md D6)
  const BIG = [-0.0300, 0.0045, 0.0015];
  const list = [BIG,
    // a few in the slab that is sharp at frame 0 (over the G's head, clear of the fly's feet)
    [0.0056, 0.0262, 0.00052], [-0.0022, 0.0249, 0.00036], [0.0014, 0.0274, 0.00028], [-0.0048, 0.0268, 0.00044], [0.0033, 0.0241, 0.00022], [0.0082, 0.0252, 0.00033]];
  const tooNear = (s, v, r, L, k = 1.25) => { for (const b of L) if (Math.abs(b[0] - s) < (b[2] + r) * k && Math.hypot(b[0] - s, b[1] - v) < (b[2] + r) * k) return true; return false; };
  const want = K.beads ?? 560; let tries = 0;
  while (list.length < want && tries < want * 60) { tries++; const near = hash(tries * 5 + 1) < 0.62, u = hash(tries * 5 + 2), w = hash(tries * 5 + 3), r = 0.00022 + 0.0013 * Math.pow(hash(tries * 5 + 4), 2.6);
    const s = near ? -0.085 + 0.40 * u : -hw + 2 * hw * u, v = near ? -0.085 + 0.29 * w : extent.v[0] + (extent.v[1] - extent.v[0]) * w;
    if (!free(s, v, r) || tooNear(s, v, r, list)) continue; list.push([s, v, r]); }
  // THE MIST AS REAL DROPS where frame 0 looks (s -0.034 .. 0.13, v -0.004 .. 0.031: the hero line, the star's end of the line before it, the line above's feet)
  const fine = [], wantF = K.mist ?? 2600; tries = 0; const listF = list.filter(b => b[0] > -0.05 && b[0] < 0.155 && b[1] > -0.014 && b[1] < 0.044), cellsF = new Map(), keyF = (s, v) => Math.floor(s / 0.0006) * 4096 + Math.floor(v / 0.0006);
  const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  while (fine.length < wantF && tries < wantF * 60) { tries++; const s = -0.046 + 0.196 * hash(tries * 7 + 11), v = -0.010 + 0.050 * hash(tries * 7 + 12), r = 0.00007 + 0.00021 * Math.pow(hash(tries * 7 + 13), 2.2);
    // (thick where frame 0 looks; thinning out over a centimetre at the field's edges, so that the field has no edge when the lens draws back)
    if (hash(tries * 7 + 14) > sst(-0.046, -0.035, s) * (1 - sst(0.105, 0.150, s)) * sst(-0.010, -0.001, v) * (1 - sst(0.027, 0.040, v))) continue;
    if (!free(s, v, r) || tooNear(s, v, r, listF, 1.1)) continue; let ok = true; const kx = Math.floor(s / 0.0006), ky = Math.floor(v / 0.0006);
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1 && ok; dx++) { const L = cellsF.get((kx + dx) * 4096 + ky + dy); if (L && tooNear(s, v, r, L, 1.15)) ok = false; }
    if (!ok) continue; const b = [s, v, r]; fine.push(b); const k = keyF(s, v); if (!cellsF.has(k)) cellsF.set(k, []); cellsF.get(k).push(b); }
  // ---- the meshes ----
  const U = { uL0P: { value: new THREE.Vector3() }, uL0C: { value: new THREE.Vector3() }, uL1P: { value: new THREE.Vector3() }, uL1C: { value: new THREE.Vector3() }, uSteel: { value: new THREE.Vector3(0.50, 0.53, 0.58) }, uInside: { value: K.inside ?? 0.9 },
    uRunM: { value: new THREE.Matrix4() }, uRunR: { value: 0.0013 }, uHeatP: { value: null }, uHeatC: { value: null }, uPlateRot: { value: new THREE.Matrix3() }, uFrame: { value: 0 }, uHeadS: { value: 1 }, tAtlasB: { value: atlasB.texture }, uRectB: { value: new THREE.Vector4(...atlasB.rect) } };
  const mat = beadMaterial(env, envI, U), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion();
  let tris = 0, calls = 0;
  const put = (im, k, b) => { const sag = 1 + 0.22 * Math.min(1, b[2] / 0.0015), hk = 0.92 - 0.12 * Math.min(1, b[2] / 0.0015); P.set(b[0], b[1] - 0.12 * b[2] * (sag - 1), 0); S.set(b[2], b[2] * sag, b[2] * hk); im.setMatrixAt(k, M.compose(P, Q, S)); };
  for (const [L, seg, rings, shadow, name] of [[list.filter(b => b[2] >= 0.0006), 40, 16, true, 'big'], [list.filter(b => b[2] < 0.0006), 20, 8, true, 'small'], [fine, 14, 5, false, 'mist']]) { if (!L.length) continue; const g = capGeometry(seg, rings), im = new THREE.InstancedMesh(g, mat, L.length);
    L.forEach((b, k) => put(im, k, b)); im.frustumCulled = false; im.castShadow = shadow; im.name = 'open2-plate-beads-' + name; group.add(im); tris += L.length * g.index.count / 3; calls++; }
  // ---- EIGHT THAT STILL CREEP down the wall: [s, v at frame 0, r, mm a second, a phase]: each goes by fits and starts, a little faster as it gathers what lies in its way ----
  const CREEP = [[0.0032, 0.0267, 0.00036, 1.9, 0.1], [-0.0060, 0.0262, 0.00042, 1.2, 0.6], [-0.0165, 0.0262, 0.00050, 2.6, 0.3], [0.0440, 0.0208, 0.00062, 3.4, 0.8], [0.0478, 0.0085, 0.00048, 1.6, 0.45], [-0.0292, 0.0200, 0.00055, 2.2, 0.2], [0.0700, 0.0292, 0.00058, 2.9, 0.7], [0.0218, 0.0288, 0.00040, 1.4, 0.9]];
  const creepG = capGeometry(28, 12), creep = new THREE.InstancedMesh(creepG, mat, CREEP.length); creep.frustumCulled = false; creep.castShadow = true; creep.name = 'open2-plate-beads-creep'; group.add(creep); tris += CREEP.length * creepG.index.count / 3; calls++;
  // ---- THE BEAD THAT RUNS: down the G's stem (it fills the trench and stands 0.8 mm proud of it), round the G's foot, over the lower lip at frame 9, and off ----
  const runner = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); runner.name = 'open2-plate-runner'; runner.castShadow = true; group.add(runner); tris += 48 * 32 * 2; calls++;
  const PATH = [[0.0015, 0.0183], [0.0015, 0.0043], [0.0041, 0.0003], [0.0054, -0.0017]], LEN = PATH.slice(1).map((p, k) => Math.hypot(p[0] - PATH[k][0], p[1] - PATH[k][1])), TOT = LEN.reduce((a, b) => a + b, 0);
  const along = d => { for (let k = 0; k < LEN.length; k++) { if (d <= LEN[k] || k === LEN.length - 1) { const u = Math.min(1, d / LEN[k]); return [PATH[k][0] + (PATH[k + 1][0] - PATH[k][0]) * u, PATH[k][1] + (PATH[k + 1][1] - PATH[k][1]) * u]; } d -= LEN[k]; } };
  const pose = (f, T, plateRot, headS) => { const tau = Math.max(f, 0) / 24;
    CREEP.forEach((c, k) => { const u = tau * c[3] * 0.001, st = u + 0.00022 * Math.sin(6.2832 * (tau * 1.7 + c[4])) * Math.min(1, tau * 4), wob = 0.00012 * Math.sin(6.2832 * (tau * 0.9 + c[4] * 3.1)); P.set(c[0] + wob, c[1] - st, 0); const str = 1.25 + 0.12 * Math.sin(6.2832 * (tau * 1.7 + c[4]) + 1.3); S.set(c[2], c[2] * str, c[2] * 0.84); creep.setMatrixAt(k, M.compose(P, Q, S)); }); creep.instanceMatrix.needsUpdate = true;
    runner.visible = f < 12.5; if (runner.visible) { const u = Math.min(1, Math.max(0, (f - 2) / 7)), p = along(TOT * u * u), fall = Math.max(0, f - 9) / 24, out = Math.min(1, Math.max(0, (f - 8.2) / 0.8));
      runner.position.set(p[0], p[1] - 4.9 * fall * fall, -0.00045 + 0.0016 * out); const st = 1.0 + 0.5 * Math.min(1, u * 3) * (1 - out) + 0.25 * Math.min(1, fall * 12); runner.scale.set(0.00128, 0.00128 * st, 0.00125); runner.updateMatrix(); U.uRunM.value.copy(runner.matrix); U.uRunR.value = 0.00128; }
    U.uFrame.value = f; if (headS !== undefined) U.uHeadS.value = headS; if (plateRot) U.uPlateRot.value.copy(plateRot);
    // the two lights that stand close over the wall, in plate coordinates: the arc and the star (candela x colour)
    if (T && T.arc && T.star) { const a = o2ToPlate(T.arc.pos), b = o2ToPlate(T.star.pos); U.uL0P.value.set(a[0], a[1], a[2]); U.uL0C.value.set(T.arc.color[0] * T.arc.cd, T.arc.color[1] * T.arc.cd, T.arc.color[2] * T.arc.cd); U.uL1P.value.set(b[0], b[1], b[2]); U.uL1C.value.set(T.star.color[0] * T.star.cd, T.star.color[1] * T.star.cd, T.star.color[2] * T.star.cd); } };
  return { group, pose, list, mist: fine.length, creep: CREEP, uniforms: U, triangles: Math.round(tris), drawCalls: calls };
}
