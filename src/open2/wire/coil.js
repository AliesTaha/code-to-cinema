// wire/coil.js (v11 r3 open2, the `wire` system's own). THE RAZOR COIL: concertina along the top of both fences.
//
// A concertina is one spiral of blade tape whose every loop is clipped to the loop before it and to the loop after it at alternate points round its rim, so that
// pulled out along a fence it stands as a row of leaning rings that touch and part: x = pitch * a / 2 pi + A cos(2.5 a) is exactly that (the sign of the wave
// turns over with every loop: five points to a loop, alternately at the next loop and the last). The TAPE is a strip of zinc-coated steel lying in the plane of
// its loop, a blade pair every 34 mm: 22 mm long, 15 mm from tip to tip, two points each way (the pattern called BTO-22). It is built as a ribbon with that outline:
// six stations to a blade, so a point is a point in the picture. Where the lens never comes near, the same spiral without blades.
import * as THREE from 'three';
import { WIRE_COMMON, WIRE_WORLD, WIRE_LIGHT } from './glsl.js';

const BL = [[0, 2.6], [5.6, 2.6], [6.0, 7.5], [17.0, 4.3], [28.0, 7.5], [28.4, 2.6]];      // one blade pair: [mm along the tape, half-width mm]
/** the spiral's centre line at angle a (radians, from x = xa): [x, y, z], and its tangent and its outward (radial) direction */
export function coilAt(a, C) { const A = 0.42 * C.pitch, x = C.x0 + C.pitch * a / (2 * Math.PI) + A * Math.cos(2.5 * a + C.ph), sy = Math.sin(a), cz = Math.cos(a), w = 1 + 0.035 * Math.sin(a * 0.37 + C.ph * 3.0);
  const R = C.R * w; return { p: [x, C.y + R * sy, C.z + R * cz], t: [C.pitch / (2 * Math.PI) - 2.5 * A * Math.sin(2.5 * a + C.ph), R * cz, -R * sy], n: [0, sy, cz] }; }
/** C = { x0, x1, y, z, R, pitch, ph }; blades: true = the tape with its blades (a station every few mm), false = a plain narrow ribbon, `seg` pieces a loop. Returns { geo, tips: Float32Array of [x, y, z] (the blades' lowest points: where a drop hangs) } */
export function buildCoil(C, blades, seg = 16) {
  const loops = (C.x1 - C.x0) / C.pitch, aMax = loops * 2 * Math.PI, pos = [], nor = [], ak = [], idx = [], tips = [];
  const put = (a, hw, sAlong, tw) => { const o = coilAt(a, C), t = o.t, tl = Math.hypot(t[0], t[1], t[2]), T = [t[0] / tl, t[1] / tl, t[2] / tl], n = o.n, b = [T[1] * n[2] - T[2] * n[1], T[2] * n[0] - T[0] * n[2], T[0] * n[1] - T[1] * n[0]];
    for (const s of [-1, 1]) { const nx = b[0] + n[0] * s * 0.36 + T[0] * tw, ny = b[1] + n[1] * s * 0.36 + T[1] * tw, nz = b[2] + n[2] * s * 0.36 + T[2] * tw, nl = Math.hypot(nx, ny, nz);
      pos.push(o.p[0] + n[0] * hw * s + b[0] * tw * hw * 0.6, o.p[1] + n[1] * hw * s + b[1] * tw * hw * 0.6, o.p[2] + n[2] * hw * s + b[2] * tw * hw * 0.6); nor.push(nx / nl, ny / nl, nz / nl); ak.push(4, s * (hw > 0.004 ? 1 : 0.35), sAlong); }
    return o; };
  let v = 0;
  if (blades) { const circ = 2 * Math.PI * C.R, per = 0.034, da = per / circ * 2 * Math.PI, nb = Math.ceil(aMax / da);
    for (let k = 0; k < nb; k++) for (let j = 0; j < BL.length; j++) { const a = (k + BL[j][0] / 34) * da, o = put(a, BL[j][1] * 0.001, k * per + BL[j][0] * 0.001, j === 2 ? (k & 1 ? 0.30 : -0.30) : j === 4 ? (k & 1 ? -0.30 : 0.30) : 0); if ((j === 2 || j === 4) && o.n[1] < -0.55 && ((k * 7 + j) % 3 === 0)) tips.push(o.p[0] + o.n[0] * 0.0075, o.p[1] + o.n[1] * 0.0075, o.p[2] + o.n[2] * 0.0075);
      if (k + j > 0) { const q = v - 2; idx.push(q, q + 1, v, q + 1, v + 1, v); } v += 2; } }
  else { const n = Math.ceil(loops * seg); for (let i = 0; i <= n; i++) { put(aMax * i / n, 0.0042, i * 0.05, 0); if (i > 0) { const q = v - 2; idx.push(q, q + 1, v, q + 1, v + 1, v); } v += 2; } for (let i = 0; i < ak.length; i += 3) ak[i] = 4.3; }
  // the core wire the tape is crimped round (2.5 mm): a three-sided tube along the same line, so that a loop seen edge-on is still a wire with blades on it
  if (blades) { const circ = 2 * Math.PI * C.R, da = 0.017 / circ * 2 * Math.PI, n = Math.ceil(aMax / da), rw = 0.00125, base = v;
    for (let i = 0; i <= n; i++) { const o = coilAt(i * da, C), t = o.t, tl = Math.hypot(t[0], t[1], t[2]), T = [t[0] / tl, t[1] / tl, t[2] / tl], nn = o.n, b = [T[1] * nn[2] - T[2] * nn[1], T[2] * nn[0] - T[0] * nn[2], T[0] * nn[1] - T[1] * nn[0]];
      for (let k = 0; k < 3; k++) { const a = k * 2.0944, ca = Math.cos(a), sa = Math.sin(a), nx = ca * nn[0] + sa * b[0], ny = ca * nn[1] + sa * b[1], nz = ca * nn[2] + sa * b[2]; pos.push(o.p[0] + nx * rw, o.p[1] + ny * rw, o.p[2] + nz * rw); nor.push(nx, ny, nz); ak.push(4, 0, i * 0.017); v++; }
      if (i > 0) for (let k = 0; k < 3; k++) { const a0 = base + (i - 1) * 3 + k, a1 = base + (i - 1) * 3 + (k + 1) % 3, b0 = a0 + 3, b1 = a1 + 3; idx.push(a0, a1, b0, a1, b1, b0); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('aK', new THREE.Float32BufferAttribute(ak, 3)); geo.setIndex(idx); geo.computeBoundingSphere();
  return { geo, tips: new Float32Array(tips) };
}

/** THE COIL OUT OF FOCUS. The film's lens is made of sub-frames, each a sharp picture from one point of the aperture: a thing a pixel wide that shines, far out of
 *  focus, comes out as sand (128 dots strewn over its blur disc). So when the coil's blur disc is over 4 pixels its blades hand over (by 9 pixels wholly) to THIS:
 *  the same spiral as a ribbon that faces the eye, half a blur disc wide, soft across, ADDED to the picture, carrying exactly the light the tape would send (the
 *  tape's lit colour x its true width / the ribbon's width). Every sub-frame then draws the band already soft, and their sum is smooth. In focus it has no width. */
export function buildCoilGlow(C, seg = 22) {
  const loops = (C.x1 - C.x0) / C.pitch, aMax = loops * 2 * Math.PI, n = Math.ceil(loops * seg), pos = [], nor = [], tan = [], ak = [], idx = [];
  for (let i = 0; i <= n; i++) { const o = coilAt(aMax * i / n, C), t = o.t, tl = Math.hypot(t[0], t[1], t[2]), T = [t[0] / tl, t[1] / tl, t[2] / tl], nn = o.n, b = [T[1] * nn[2] - T[2] * nn[1], T[2] * nn[0] - T[0] * nn[2], T[0] * nn[1] - T[1] * nn[0]];
    for (const s of [-1, 1]) { pos.push(o.p[0], o.p[1], o.p[2]); nor.push(b[0], b[1], b[2]); tan.push(T[0], T[1], T[2]); ak.push(s, i, 0); } if (i > 0) { const q = i * 2 - 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('aT', new THREE.Float32BufferAttribute(tan, 3)); geo.setAttribute('aK', new THREE.Float32BufferAttribute(ak, 3)); geo.setIndex(idx); return geo;
}
export function coilGlowMaterial(U) {
  return new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`${WIRE_COMMON}${WIRE_WORLD}${WIRE_LIGHT}
    attribute vec3 aT, aK; varying vec3 vCol; varying float vV;
    // (the band's light is worked out at its vertices, two to a step of the spiral, not at every pixel of a ribbon that overlaps itself a dozen times)
    void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float depth = max(-mv.z, 1e-3), coc = uLens.x * abs(1.0 / depth - uLens.y), w = smoothstep(4.0, 9.0, coc), hw = w > 0.0 ? max(0.8 * coc * depth / uProj, 0.004) : 0.0;
      vec3 tv = normalize(mat3(modelViewMatrix) * aT), sv = cross(tv, normalize(mv.xyz)); float sl = length(sv); sv = sl > 1e-4 ? sv / sl : vec3(0.0, 1.0, 0.0); mv.xyz += sv * hw * aK.x; vV = aK.x; vCol = vec3(0.0);
      // (where the spiral runs straight at the eye its ribbon folds round on itself into a cap: a pearl at the top and the foot of every loop. A wire seen end-on sends no light: sl)
      // (out of focus the tape is no surface but a bright fibre: its blades stand at every angle, so some facet of it always sends a lamp's light to the eye: a wire's
      //  sheen round its own line, broad, with the sky in its wet zinc: the veil's way of lighting a wire it cannot resolve)
      if (w > 0.0) { vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz, P = wp - uO2, V = normalize(cameraPosition - wp), ax = normalize(mat3(modelMatrix) * aT), c = mix(uGroundE, uSkyE, 0.6) * 0.10;
        { vec3 L = uMoonTo, H = normalize(L + V); float aL = dot(ax, L), aH = dot(ax, H); c += uMoonE * wMoonShadow(P) * sqrt(max(1.0 - aL * aL, 0.0)) * (0.012 + 0.30 * exp(-aH * aH / 0.10)); }
        for (int i = 0; i < NS; i++) { if (i >= uNSpot) break; vec3 Lv = uSpotPos[i].xyz - P; float d2 = dot(Lv, Lv); if (d2 > uSpotPos[i].w * uSpotPos[i].w) continue; float dl = sqrt(d2); vec3 L = Lv / dl; float sp = smoothstep(uSpotDir[i].w, uSpotCol[i].w, dot(-L, uSpotDir[i].xyz)); if (sp <= 0.0) continue;
          float q4 = dl / uSpotPos[i].w, rw = clamp(1.0 - q4 * q4 * q4 * q4, 0.0, 1.0), aL = dot(ax, L), aH = dot(ax, normalize(L + V)); c += uSpotCol[i].rgb * (sp * rw * rw / max(d2, 0.01)) * sqrt(max(1.0 - aL * aL, 0.0)) * (0.012 + 0.30 * exp(-aH * aH / 0.10)); }
        vCol = c * (w * 0.0085 / max(2.0 * hw, 1e-5) * smoothstep(0.05, 0.7, sl)); }
      gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec3 vCol; varying float vV;
    void main() { float prof = 1.0 - vV * vV; prof = prof * prof * 1.875; vec3 c = vCol * prof; if (c.r + c.g + c.b <= 0.0) discard; gl_FragColor = vec4(c, 0.0); }` });
}
