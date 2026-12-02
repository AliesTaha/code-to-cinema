// veils.js (v11 r3 open2, `register`). THE VEILS: the water each ring's lip sheds: a curtain of threads that leaves the lip's nose 0.32 m before the ring's face,
// falls (it is where a falling drop is: sqrt(2 d / g) after it left: the pattern is a function of ts and is smeared by the sub-frames, never by a stretched card),
// breaks into drops and thins as it gathers speed. It is water in the air: it has no colour of its own: it is what it scatters (the moon where the tower's own
// shadow lets it through: the limb; the gallery's floods on the ring over them; the masts at the foot) and the little it mirrors of the night and of the wall of
// slits. NONE in front of ring 27 inside the dry span (map.js REGISTER.veil.dry: the carriage's hood takes that water: nothing falls between the lens and the names).
//   createVeils({ R, U, late }) -> { mesh, tris }      the mesh goes into rig.late (it is added to the picture after the haze: src/open2/late.js) or, without it, into the place itself
import * as THREE from 'three';
import { GLSL } from './steel.js';
import { LATE } from '../late.js';

/** How much water is at a place of a veil: q = (metres round the lip in the ring's own frame, metres under the lip's nose), px = the pixel's footprint (m). */
export const VEIL_GLSL = /* glsl */`
float veilDens(vec2 q, float ring, float px) { float d = q.y, tau = sqrt(2.0 * (max(d, 0.0) + 0.015) / 9.81), v = 9.81 * tau;
  float flow = smoothstep(-0.30, 0.30, fbm(vec2(q.x * 0.55 + ring * 13.1, uTime * 0.04 + ring * 1.7), px * 0.55)) * (0.35 + 0.65 * h11(ring * 5.3));
  float w = 0.045, ti = floor(q.x / w), tf = (fract(q.x / w) - 0.5) * w, h = h11(ti * 1.31 + ring * 71.0), strength = pow(h11(ti * 1.7 + ring * 3.3), 3.0) * 1.7 + 0.07;
  float wid = 0.0022 + 0.0035 * strength + 0.0035 * d, e = (tf - (h - 0.5) * w * 0.55) / sqrt(wid * wid + px * px * 0.3), cov = exp(-e * e) * wid / sqrt(wid * wid + px * px * 0.3);
  float ph = (uTime - tau) * (5.0 + 9.0 * h) + h * 37.0, drops = mix(1.0, 0.25 + 0.75 * smoothstep(0.25, 0.85, vnoise(vec2(ph, ti * 7.3 + ring))), smoothstep(0.08, 1.4, d));
  float thin = 1.0 / (0.30 + 0.24 * v), dens = cov * strength * drops; dens = mix(dens, 0.085, smoothstep(0.4 * w, 1.6 * w, px));
  return dens * flow * thin * smoothstep(0.0, 0.03, d) * (1.0 - smoothstep(5.2, 5.72, d)); }`;

export function createVeils({ R, U, late, only = null, level = 1 }) {
  const SEG = 320, RV = R.R + R.veil.off, pos = [], uv = [], rg = [], idx = []; let n = 0; const H = R.ringH - 0.27;
  // (the curtain has depth: three sheets of threads, 4 cm apart, each with its own drip points: a thread before a thread, and the limb seen along all three)
  for (let k = 1; k <= R.rings; k++) { if (only && !only.includes(k)) continue; const yt = R.ringY(k)[1] - 0.215;
    for (let sh = 0; sh < 3; sh++) { const rv = RV + (sh - 1) * 0.04, du = sh * 53.7;
      for (let i = 0; i <= SEG; i++) { const a = i / SEG * 2 * Math.PI, sx = Math.sin(a), cz = Math.cos(a); pos.push(rv * sx, yt, rv * cz, rv * sx, yt - H, rv * cz); uv.push(a * RV + du, 0, a * RV + du, H); rg.push(k, k); }
      for (let i = 0; i < SEG; i++) { const a = n + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } n += (SEG + 1) * 2; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aRing', new THREE.Float32BufferAttribute(rg, 1)); g.setIndex(idx);
  const thH = Math.atan2(R.n[0], R.n[2]), inLate = !!late;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: !inLate, depthWrite: false, transparent: true, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { ...U, ...LATE.uniforms, uDry: { value: new THREE.Vector4(R.veil.dry[0], R.veil.dry[1], inLate ? 1 : 0, level) } },
    vertexShader: /* glsl */`uniform vec3 uO2; uniform float uRot[32]; attribute float aRing; varying vec2 vUV; varying vec3 vP, vN, vW; varying float vRing;
      void main() { vUV = uv; vRing = aRing; float a = uRot[int(aRing + 0.5)], c = cos(a), s = sin(a); vec3 q = vec3(position.x * c + position.z * s, position.y, -position.x * s + position.z * c);
        vec4 w = modelMatrix * vec4(q, 1.0); vW = w.xyz; vP = w.xyz - uO2; vN = normalize(mat3(modelMatrix) * vec3(q.x, 0.0, q.z)); gl_Position = projectionMatrix * (modelViewMatrix * vec4(q, 1.0)); }`,
    fragmentShader: /* glsl */`
      ${GLSL}
      ${VEIL_GLSL}
      uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj; uniform vec4 uLateHaze, uDry; varying vec2 vUV; varying vec3 vP, vN, vW; varying float vRing;
      float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
      void main() { float soft = 1.0;
        if (uDry.z > 0.5) { float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = lateLin(gl_FragCoord.z); if (zf > zs + 0.02) discard; soft = clamp((zs - zf) / 0.12, 0.0, 1.0); }
        float ring = floor(vRing + 0.5);
        float px = max(max(length(vec2(dFdx(vUV.x), dFdy(vUV.x))), length(vec2(dFdx(vUV.y), dFdy(vUV.y)))), 1e-4);
        // none in the dry span of ring 27 (arcs from the hero azimuth), and it comes back gently either side of it
        float dry = 1.0; if (ring > 26.5 && ring < 27.5) { vec2 q = vP.xz - uDrum.xy; float arc = (atan(q.x, q.y) - uDrum.z) * uDrum.w; arc -= 6.2831853 * uDrum.w * floor(arc / (6.2831853 * uDrum.w) + 0.5); dry = 1.0 - smoothstep(uDry.x - 2.2, uDry.x - 0.2, arc) * (1.0 - smoothstep(uDry.y + 0.2, uDry.y + 2.2, arc)); if (dry <= 0.0) discard; }
        float dens = veilDens(vUV, ring, px) * dry * 0.42;      // (three sheets)
        if (dens < 1e-4) discard;
        // what the water sends to the lens: the lamps it scatters (most of it onward: forward), and the little it mirrors
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW); float cv = abs(dot(N, V)), fr = 0.05 + 0.95 * pow(1.0 - cv, 5.0);
        vec3 c = (envAt(vP, reflect(-V, N), 0.25) * 0.5 + (uSkyA / PI) * 0.6) * fr * 2.2;
        float mfwd = max(dot(uMoonTo, -V), 0.0); c += uMoonE * moonTower(vP) * (0.05 + 0.9 * pow(mfwd, 5.0) + 0.12 * pow(1.0 - cv, 2.0));
        { vec2 q = vP.xz - uDrum.xy; float th = atan(q.x, q.y), arc = (th - uDrum.z) * uDrum.w; arc -= 6.2831853 * uDrum.w * floor(arc / (6.2831853 * uDrum.w) + 0.5); float k0 = floor((arc - uFlood.w) / 2.4 + 0.5), rp = length(q) - uDrum.w;
          if (vP.y > 9.0 && vP.y < 18.5) for (int i = -1; i <= 1; i++) { float a = uDrum.z + (uFlood.w + (k0 + float(i)) * 2.4) / uDrum.w; vec2 ee = vec2(sin(a), cos(a)); vec3 lp = vec3(uDrum.x + (uDrum.w + uFlood.x) * ee.x, uFlood.y, uDrum.y + (uDrum.w + uFlood.x) * ee.y), ax = normalize(vec3(-uFlood.x * ee.x, uFlood.z - uFlood.y, -uFlood.x * ee.y));
            vec3 Lv = lp - vP; float d2 = dot(Lv, Lv), dl = sqrt(d2); vec3 L = Lv / dl; float cone = smoothstep(cos(0.42), cos(0.42 * 0.75), dot(-L, ax)), rng = clamp(1.0 - pow(dl / 14.0, 4.0), 0.0, 1.0), tq = clamp((uFlood.x - rp) / uFlood.x, 0.0, 1.0), doors = smoothstep(-0.012, 0.012, vP.y - (uFlood.y + (10.2 - uFlood.y) * tq)) * (1.0 - smoothstep(0.0, 0.40, vP.y - (uFlood.y + (12.05 - uFlood.y) * tq)));      // (the barn doors: steel.js floodDoors)
            c += uFloodE * cone * rng * rng / max(d2, 0.01) * doors * (0.10 + 0.5 * pow(max(dot(L, -V), 0.0), 4.0)); }
          if (vP.y < 17.0) for (int i = 0; i < 5; i++) { vec3 Lv = uMast[i].xyz - vP; float d2 = dot(Lv, Lv); if (d2 > 2025.0) continue; float dl = sqrt(d2); vec3 L = Lv / dl; c += uMastE * uMast[i].w * smoothstep(0.50, 0.90, L.y) * pow(clamp(1.0 - pow(dl / 45.0, 4.0), 0.0, 1.0), 2.0) / d2 * (0.10 + 0.5 * pow(max(dot(L, -V), 0.0), 4.0)); } }
        float k = dens * soft * uDry.w / max(cv, 0.07);      // (a curtain seen along itself is that much deeper: the limb)
        if (uDry.z > 0.5) { vec3 rv = vW - cameraPosition; float dist = length(rv), dy = rv.y, a = abs(uLateHaze.y * dy) < 1e-4 ? 1.0 : (1.0 - exp(-uLateHaze.y * dy)) / (uLateHaze.y * dy); k *= exp(-max(uLateHaze.x * exp(-uLateHaze.y * (cameraPosition.y - uLateHaze.z)) * a * dist, 0.0)) * uLateHaze.w; }
        gl_FragColor = vec4(safe(c * k), 0.0); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'open2-register-veils'; mesh.renderOrder = 5;
  return { mesh, material: m, tris: idx.length / 3 };
}
