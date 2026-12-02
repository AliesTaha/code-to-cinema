// v11 holoburst2 (1 Dec 2026, 15:30): THE BURST IN LAYERS THAT EACH HAVE THEIR OWN TIME (the classes below are re-cut; every changed line is marked `holoburst2`):
//   THE IN-BREATH  7 and the veil: a small white heart tightens from h 216 and streaks run INTO the core (h 219.. : act.js shows the sparks from there)
//   THE RING       0: one thin ring of light, level with the core, 190 m/s; the veil lights every surface in a thin band as the front passes it; the rain (5) is thrown outwards behind it
//   EMBERS 1 (fewer, larger, slower, to 6.5 s), STARS 3 (260, to 6 s), DUST 4, THE RAIN 5 lit by the ring, THE HAND'S DUST 6 (as it was).
//   Round 4 (16:20): TAKEN OUT because no frame showed them: the ribbons (class 2), the arm's glints (8), the rain's throw, the multiply veil `dim` (in-breath darkening and debris damp).
//   The body's own letting go is act/figure2.js mBurst (the block marked holoburst2 there).
import * as THREE from 'three';
import { LATE } from '../../late.js';
import { createMannequin } from './figure2.js' /* director 1 Dec 14:40: the burst leaves from the filament figure (holofigC: figure2.js carries aP and aW); was './mannequin.js' */;
import { CHEST, ARM, ARM_LEN, MAN_SH, manWorld, lensAt, BEAT } from './score.js';
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* the figure's own points (O2 metres): the body (head, trunk, the hanging arm) and the pointing hand */
function formPoints(P, R) { const body = [], hand = []; const d = ARM.dir, bx = (() => { const v = [1 - d[0] * d[0], -d[0] * d[1], -d[0] * d[2]], l = Math.hypot(...v); return v.map(x => x / l); })(), bz = [d[1] * bx[2] - d[2] * bx[1], d[2] * bx[0] - d[0] * bx[2], d[0] * bx[1] - d[1] * bx[0]];
  try { const m = createMannequin(P, { count: 60000 }), g = m.mesh.geometry, aP = g.getAttribute('aP').array, aW = g.getAttribute('aW').array, n = g.instanceCount;
    for (let i = 0; i < n; i++) { const kind = aW[4 * i + 3], arm = aW[4 * i + 2], x = aP[3 * i], y = aP[3 * i + 1], z = aP[3 * i + 2]; if (kind > 1.5) continue;
      if (arm > 1.5) body.push(manWorld([-MAN_SH[0] + x, MAN_SH[1] - y, MAN_SH[2] + z]));      /* (the hanging arm: straight down from the other shoulder) */
      else if (arm > 0.5) { if (y > 29.5) hand.push([0, 1, 2].map(c => ARM.sh[c] + d[c] * y + bx[c] * x + bz[c] * z)); }
      else if (y > -44) body.push(manWorld([x, y, z])); }
    for (const k of ['mesh', 'lines', 'glow', 'rain']) { const o = m[k]; if (o && o.geometry) o.geometry.dispose(); if (o && o.material && o.material.dispose) o.material.dispose(); }
  } catch (e) { console.log('[holo] gold: the mannequin could not be read (' + (e && e.message) + '): the burst starts from a plain form'); }
  if (body.length < 500) { body.length = 0; for (let i = 0; i < 20000; i++) { const head = R() < 0.15, a = 6.2832 * R(), u = 2 * R() - 1, s = Math.sqrt(1 - u * u); body.push(manWorld(head ? [5.3 * s * Math.cos(a), 0.9 + 6.5 * u, 6 * s * Math.sin(a)] : [13 * s * Math.cos(a), -26 + 18 * u, 6 * s * Math.sin(a)])); } }
  if (hand.length < 50) { hand.length = 0; for (let i = 0; i < 2000; i++) { const a = 6.2832 * R(), s = 30 + 7 * R(), r = 1.9; hand.push([0, 1, 2].map(c => ARM.sh[c] + d[c] * s + (bx[c] * Math.cos(a) + bz[c] * Math.sin(a)) * r)); } }
  return { body, hand }; }
export function createGold(P, GLSL, { count = 300000, level = 1, shell = { v: 176, k: 1.15 } } = {}) { const R = rng(54017), g = new THREE.InstancedBufferGeometry(), K = P.K || {};
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  const { body, hand } = formPoints(P, R), p0 = new Float32Array(count * 3), s = new Float32Array(count * 4), t = new Float32Array(count * 4), kd = new Float32Array(count);
  /* holoburst2: 60 000 sparks are used (the ribbons are out; round 5: the embers and the dust WERE the tan cloud: 4 000 embers and 6 000 dust now): 120 stars, then ring 25 %, embers 7 %, dust 10 %, rain 30 %, the hand's dust 18 %, in-breath 10 % */
  const NSTAR = 120, USED = Math.min(count, 130000);      /* (ripple: 85 000 rays for the curtain; the other classes keep their numbers) */
  for (let i = 0; i < USED; i++) { const x = R(), k = i < NSTAR ? 3 : x < 0.655 ? 0 : x < 0.687 ? 1 : x < 0.733 ? 4 : x < 0.871 ? 5 : x < 0.954 ? 6 : 7; kd[i] = k;
    const q = k === 5 ? [CHEST[0] + (R() - 0.5) * 190, CHEST[1] - 70 + R() * 115, CHEST[2] + (R() - 0.5) * 190] : k === 6 ? hand[Math.floor(R() * hand.length)] : body[Math.floor(R() * body.length)];
    p0.set(q, 3 * i); for (let c = 0; c < 4; c++) { s[4 * i + c] = R(); t[4 * i + c] = R(); } }
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(p0, 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(t, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(kd, 1)); g.instanceCount = USED;
  const U = { ...LATE.uniforms, ...P.U, uActWind: { value: new THREE.Vector3(0, 0, 0) }, uGoldLevel: { value: level }, uShell: { value: new THREE.Vector2(shell.v, shell.k) }, uGildT: { value: new THREE.Vector2(0, 1) },
    uBC: { value: new THREE.Vector3(...CHEST) }, uGoldRun: { value: K.goldRun ?? 1 } /* holoburst2: `holo.goldRun` (1): the level of the embers, stars, dust and the hand's dust from h 254 on (it comes in over h 254 .. 260): the flight's builder calms them with it */, uRingL: { value: (() => { const p = lensAt(BEAT.letGo).pos, x = p[0] - CHEST[0], z = p[2] - CHEST[2], l = Math.hypot(x, z) || 1; return new THREE.Vector2(x / l, z / l); })() } /* holoburst2: the level way from the core to the lens at the burst: the ring is tipped 17 degrees towards it, so it is seen as an ellipse, not edge-on */, uArmD: { value: new THREE.Vector3(...ARM.dir) }, uHandT: { value: new THREE.Vector2(258 / 24, 70 / 24) }, uBK: { value: new THREE.Vector4(K.burstFront ?? 1, K.burstStars ?? 1, K.burstRain ?? 1, K.burstDust ?? 1) } };
  void ARM_LEN;
  const mat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`${GLSL}
      attribute vec3 aP; attribute vec4 aS, aT; attribute float aK; uniform vec2 uLateRes, uShell, uHandT, uRingL; uniform vec3 uActWind, uBC, uArmD; uniform vec4 uBK; uniform float uGoldLevel, uGoldRun; varying vec3 vCol, vQ; varying float vR;
      /* lat, kc: the path bends sideways by kc x (the way it has come)^2: a family of sparks on one bend is a curved streamer */
      vec3 sparkAt(vec3 p0, vec3 v0, float k, float vt, float wk, float a, float fl, vec4 ph, vec3 lat, float kc) { float e = (1.0 - exp(-k * a)) / k, gg = a - e, sl = length(v0) * e;
        vec3 p = p0 + v0 * e + lat * kc * sl * sl + (uActWind * wk + vec3(0.0, -vt, 0.0)) * gg; float w1 = 1.3 + 2.2 * ph.y, w2 = 0.9 + 1.7 * ph.z, am = fl * min(a, 1.2);
        return p + am * vec3(sin(w1 * a + 6.283 * ph.x), 0.35 * sin(w2 * a + 6.283 * ph.w), cos(w2 * a + 6.283 * ph.y)); }
      vec3 onSphere(float h1, float h2) { float z = 2.0 * h1 - 1.0, r = sqrt(max(0.0, 1.0 - z * z)), f = 6.2832 * h2; return vec3(r * cos(f), r * sin(f), z); }
      void main() { vCol = vec3(0.0); vQ = vec3(0.0); vR = 1.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        float T = uActT - uActG.x; bool inb = aK > 6.5 && aK < 7.5; if (T <= 0.0 && !inb) return;      /* holoburst2: (the in-breath's streaks live before the burst) */
        float RV = 190.0, RK = 0.6, Rr = RV * (1.0 - exp(-RK * max(T, 0.0))) / RK;      /* holoburst2: THE RING's radius */
        vec3 up = vec3(0.0, 1.0, 0.0), fromC = aP - uBC, jit = aT.xyz - 0.5, p0 = aP, v0 = vec3(0.0), lat = vec3(0.0), col = vec3(1.0, 0.55, 0.12); float dc = length(fromC); vec3 outw = fromC / max(dc, 0.5);
        float delay = 0.01 + 0.20 * clamp(dc / 42.0, 0.0, 1.0) + 0.02 * aS.x;      /* (the flood reaches a point of the body: the mannequin lets its own mote go at the same instant) */
        float a = 0.0, L = 1.0, k = 1.0, vt = 0.0, wk = 0.0, fl = 0.0, tau = 0.03, rho = 0.03, kc = 0.0, big = 1.0, tw = 1.0, lvl = 1.0, n0 = 3.0, n1 = 16.0, cap = 0.007, Rf = uShell.x * (1.0 - exp(-uShell.y * T)) / uShell.y;
        vec3 pH, pT;
        if (aK < 0.5) { /* holoburst2 ripple (the owner, 1 Dec 17:40: "a translucent wave or ripple ... kind of like an aurora"): THE RING IS A CURTAIN OF LIGHT. Each spark is one short VERTICAL RAY standing on the
             expanding circle (the same centre and radius law: Rj = the law at a - lag): a leading sheet and three lower, fainter ones 0.09 s apart; its height grows with the radius (3 m at birth to about 40 m), folds
             and gaps run along the circle and drift, the rays shimmer; warm white-gold at the foot, green-teal in the middle, violet at the top, fading upward; see-through (additive, low level) */
          float jr = floor(aS.x * 4.0), lagJ = 0.09 * jr, aj = T - 0.02 - lagJ; if (aj < 0.0) return; float Rj = RV * (1.0 - exp(-RK * aj)) / RK, th = 6.2832 * aS.y;
          float fold = 0.5 + 0.5 * sin(5.0 * th + 1.7 * sin(2.0 * th + 0.9 * T + 2.0 * jr) + 3.1 * jr), fine = 0.5 + 0.5 * sin(23.0 * th - 2.3 * T + 5.0 * jr), on = smoothstep(0.22, 0.70, fold) * (0.45 + 0.55 * fine);
          float Hc = (jr < 0.5 ? min(4.0 + 0.55 * Rj, 72.0) /* holoburst2 ripple 3: THE LEADING SHEET IS TALL (was 3 + 0.24 R, 42 at most) */ : min(3.0 + 0.24 * Rj, 42.0) * (jr < 1.5 ? 0.60 : jr < 2.5 ? 0.42 : 0.30)) * (0.45 + 0.85 * fold), u0 = pow(aT.x, 1.6), u1 = min(u0 + 0.14, 1.0);
          float Rw = Rj * (1.0 + 0.02 * sin(3.0 * th + 1.3 * jr)) + (aS.w - 0.5) * (0.5 + 0.015 * Rj), yf = uBC.y - 0.18 * Rj * (cos(th) * uRingL.x + sin(th) * uRingL.y);
          vec3 foot = vec3(uBC.x + Rw * cos(th), yf, uBC.z + Rw * sin(th)); pH = foot + up * (Hc * u0); pT = foot + up * (Hc * u1); float um = 0.5 * (u0 + u1);
          col = mix(vec3(1.0, 0.70, 0.27) * 3.6, vec3(0.20, 0.95, 0.70) * 2.3, smoothstep(0.14, 0.40, um)); col = mix(col, vec3(0.60, 0.30, 1.0) * 3.4, smoothstep(0.42, 0.78, um)); /* holoburst2 ripple 3: a white-GOLD foot (it was cream), teal, and a violet top that can be seen */
          lvl = 1.9 /* (look 2: was 0.55, and it fell off by (R / 130)^2: too faint to read as travelling) */ * (0.12 + 0.88 * on) * (0.10 + 0.90 * pow(1.0 - um, 0.55)) /* ripple 3: (was (1 - um)^0.9: the top was lost) */ * (jr < 0.5 ? 1.0 : smoothstep(6.0, 34.0, Rj) * (jr < 1.5 ? 1.0 : smoothstep(0.25, 0.42, T))) /* ripple 3: a trailing sheet comes up only as it opens, and the two last ones not in the first 6 frames: no target of ovals at the chest */ * (jr < 0.5 ? 1.0 : jr < 1.5 ? 0.55 : jr < 2.5 ? 0.38 : 0.26) / (1.0 + (Rj / 210.0) * (Rj / 210.0)) * (1.0 - smoothstep(1.1, 1.7, aj)) * smoothstep(0.0, 0.05, aj) * uBK.x;
          tw = 0.55 + 0.9 * pow(max(0.0, sin(T * (7.0 + 9.0 * aT.z) + 6.283 * aS.z)), 2.0); rho = mix(0.09, 0.20, aS.z); n0 = 3.0; n1 = 12.0; a = 0.1; L = 1.0;
        } else if (aK < 1.5) { /* THE EMBERS: heavy, they arc and fall */
          a = T - delay; if (a < 0.0) return; L = mix(2.8, 6.5, aS.y); v0 = normalize(outw + up * 0.75 + jit * 0.9) * mix(6.0, 38.0, aT.x * aT.x); k = mix(0.9, 1.6, aS.w); vt = mix(2.0, 6.0, aS.w); /* holoburst2: (was L 1.3 .. 2.9, 9 .. 54 m/s, falling 7 .. 16: they fall slowly and keep falling through the flight) */ wk = 0.6; fl = 0.35 * smoothstep(0.6, 2.0, a);
          tau = mix(mix(0.09, 0.20, aS.x), 0.36, step(0.90, aT.y)) * smoothstep(0.0, 0.25, a); rho = 0.09 + 0.20 * pow(aS.w, 4.0); big = 1.0 + 2.0 * pow(aS.w, 4.0); /* holoburst2: (fewer and larger: was 0.045 + 0.17 w^6) */
          col = mix(vec3(1.0, 0.46, 0.05) * 3.2, vec3(1.0, 0.66, 0.20) * 5.0, 1.0 - smoothstep(0.0, 0.5, a)); col = mix(col, vec3(1.0, 0.24, 0.02) * 2.0, smoothstep(0.55, 1.0, a / L)); lvl = smoothstep(0.35, 1.3, T); /* holoburst2: (they come up after the ring has gone: they were the cloud) */
        } else if (aK < 3.5) { /* THE STARS: few, bright, far */
          a = T - 0.03 - 0.05 * aS.x; if (a < 0.0) return; L = mix(3.5, 6.0, aT.y); v0 = normalize(onSphere(aS.y, aS.w) + up * 0.28) * mix(50.0, 125.0, aT.x); k = 0.45; vt = 4.0; wk = 0.3; tau = 0.010; /* holoburst2: (L was 2.6 .. 4.4; tau was 0.045: at 100 m/s with rho 0.4 they were white splinters, and pale shards when near the lens) */ rho = mix(0.16, 0.28, aS.z); cap = 0.006; n0 = 14.0; n1 = 40.0;
          col = vec3(1.0, 0.84, 0.56) * 7.0; tw = 0.55 + 0.9 * pow(max(0.0, sin(a * (6.0 + 9.0 * aT.z) + 6.283 * aS.z)), 2.0); lvl = uBK.y;
        } else if (aK < 4.5) { /* THE DUST: it hangs where the figure stood and falls */
          a = T - delay; if (a < 0.0) return; float fine = step(0.80, aS.y); L = mix(mix(0.8, 2.4, aS.y), mix(3.2, 5.5, aS.x), fine);
          v0 = outw * mix(2.0, 14.0, aT.x) + jit * 9.0 + normalize(onSphere(aS.z, aS.w) + outw * 0.6) * mix(3.0, 42.0, aT.y * aT.y); k = mix(1.5, 2.4, aS.z); vt = mix(0.8, 3.0, aS.w); wk = 0.5 + 0.9 * aT.x; fl = mix(0.7, 2.2, aT.x);
          tau = mix(0.02, 0.05, aS.x) * smoothstep(0.0, 0.25, a); rho = mix(0.018, 0.036, aS.z);
          col = mix(vec3(1.0, 0.44, 0.045) * 3.0, vec3(1.0, 0.56, 0.12) * 3.6, 1.0 - smoothstep(0.0, 0.2, a)); tw = 0.12 + 2.6 * pow(max(0.0, sin(a * (5.0 + 13.0 * aT.z) + 6.283 * aS.z)), 8.0); lvl = mix(0.7, 0.5, fine) * 0.6 * smoothstep(0.2, 1.0, T) * uBK.w; /* holoburst2 */
        } else if (aK < 5.5) { /* THE RAIN: holoburst2: a drop is lit as the ring's front passes it, with a short breath behind it */
          if (T > 2.0) return; a = T; L = 2.0; float span = 115.0, y0 = uBC.y - 70.0; p0 = vec3(aP.x, y0 + mod(aP.y - y0 - 27.0 * uActT, span), aP.z) + uActWind * 0.5 * T; vec3 rr = p0 - uBC; float dd = length(rr), tp = T - dd / 170.0, wv = (dd - Rr) / (6.0 + 0.06 * Rr);
          lvl = (2.6 * exp(-wv * wv) / (1.0 + (Rr / 90.0) * (Rr / 90.0)) + 0.9 * step(0.0, tp) * exp(-tp / 0.35) * 6400.0 / (6400.0 + dd * dd) + 0.7 * min(1.0, T * 12.0) * exp(-T / 0.30) * 3600.0 / (3600.0 + dd * dd)) * uBK.z; if (lvl < 0.01) return;
          rho = mix(0.022, 0.040, aS.z); col = vec3(1.0, 0.70, 0.30) * 4.0; pH = p0; pT = p0 + vec3(0.0, 27.0 * mix(0.03, 0.05, aS.x), 0.0) - uActWind * 0.02; n0 = 2.0; n1 = 9.0;
        } else if (aK > 6.5 && aK < 7.5) { /* holoburst2: THE IN-BREATH: streaks of the figure's light run INTO the core in the quarter second before the burst */
          float tin = (T + 0.25) / 0.25; if (tin <= 0.0 || T > 0.02) return; float st = 0.55 * aS.x, u = clamp((tin - st) / (1.0 - st), 0.0, 1.0); if (u <= 0.0) return;
          pH = mix(aP, uBC, 0.92 * pow(u, 1.8)); pT = mix(aP, uBC, 0.92 * pow(max(u - 0.2, 0.0), 1.8)); col = vec3(1.0, 0.80, 0.50) * 3.2; lvl = 0.55 * smoothstep(0.0, 0.2, u) * (1.0 - smoothstep(0.0, 0.02, T)); rho = 0.045; a = 0.1; L = 1.0;
        } else { /* THE HAND'S DUST: shed forward along the pointing line; the lens flies through it */
          a = uActT - (uHandT.x + uHandT.y * aS.x); if (a < 0.0) return; L = mix(1.4, 3.2, aS.y); vec3 rad = normalize(cross(uArmD, jit + vec3(1e-3, 0.0, 0.0)));
          v0 = uArmD * mix(1.0, 10.0, aT.x * aT.x) + rad * mix(0.3, 3.2, aT.y) + jit * 2.0; k = 0.8; vt = 0.5; wk = 0.15; fl = mix(0.4, 1.3, aT.z); tau = 0.03 * smoothstep(0.0, 0.3, a); rho = mix(0.020, 0.048, aS.z); n0 = 0.8; n1 = 4.5;
          col = mix(vec3(1.0, 0.48, 0.07) * 3.0, vec3(1.0, 0.70, 0.26) * 4.5, aT.w); tw = 0.35 + 1.9 * pow(max(0.0, sin(a * (4.0 + 9.0 * aT.z) + 6.283 * aS.z)), 4.0); lvl = 0.9 * smoothstep(0.0, 0.25, a) * uBK.w;
        }
        if (a > L) return; lvl *= 1.0 - smoothstep(0.62, 1.0, a / L);
        /* while the whole burst is still within a few metres its light would add up to a cream ball: each spark comes up as the burst opens */
        if (aK < 4.5) lvl *= ((aK > 2.5 && aK < 3.5) || aK < 0.5) ? 1.0 : mix(0.16, aK < 1.5 && aK > 0.5 ? 0.85 : 0.50, smoothstep(0.03, 0.55, T));
        if ((aK > 0.5 && aK < 4.5) || (aK > 5.5 && aK < 6.5)) { vec4 ph = vec4(aS.x, aT.x, aS.z, aT.z); pH = sparkAt(p0, v0, k, vt, wk, a, fl, ph, lat, kc); pT = sparkAt(p0, v0, k, vt, wk, max(a - tau, 0.0), fl, ph, lat, kc); }
        vec4 hc = projectionMatrix * modelViewMatrix * vec4(pH, 1.0), tc = projectionMatrix * modelViewMatrix * vec4(pT, 1.0); if (hc.w < 0.6) return; if (tc.w < 0.6) tc = hc;
        vec2 hs = hc.xy / hc.w * 0.5 * uLateRes, ts = tc.xy / tc.w * 0.5 * uLateRes, dl = hs - ts; float len = length(dl); vec2 dr = len > 1e-3 ? dl / len : vec2(1.0, 0.0), prp = vec2(-dr.y, dr.x);
        /* its size on the frame: never under 0.6 of a pixel (its light is then scaled to what it truly covers), never over cap of the frame's height; it goes out near the lens */
        float rpx = rho * 0.5 * uLateRes.y * projectionMatrix[1][1] / hc.w, r = clamp(rpx, 0.60, cap * uLateRes.y), gain = min(1.0, rpx * rpx / (r * r)) * min(1.0, pow(3.0 / r, 1.3)) * smoothstep(n0, n1, hc.w);
        len = min(len, 0.10 * uLateRes.y); float ex = r * 2.4; vec2 qd = position.xy, sp = mix(hs - dr * len, hs, qd.x) + dr * (qd.x * 2.0 - 1.0) * ex + prp * qd.y * ex; vec4 base = mix(tc, hc, qd.x);
        gl_Position = vec4(sp / (0.5 * uLateRes) * base.w, base.z, base.w); vQ = vec3(mix(-ex, len + ex, qd.x), qd.y * ex, len); vR = r;
        float fade = smoothstep(0.0, 0.03, a) * smoothstep(0.0, 1.5, pH.y);
        vCol = col * tw * fade * gain * big * lvl * uGoldLevel * mix(1.0, uGoldRun, smoothstep(254.0 / 24.0, 260.0 / 24.0, uActT)); }`,
    fragmentShader: /* glsl */`uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj; uniform vec4 uLateHaze; varying vec3 vCol, vQ; varying float vR;
      float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
      void main() { float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = lateLin(gl_FragCoord.z); if (zf > zs + 0.02) discard;
        /* a round soft head with a hot middle; the tail thins to a fifth of the head and dims */
        float x = clamp(vQ.x, 0.0, vQ.z), t = vQ.z > 0.5 ? clamp(vQ.x / vQ.z, 0.0, 1.0) : 1.0, d = length(vec2(vQ.x - x, vQ.y)) / (vR * mix(0.20, 1.0, pow(t, 3.0)));
        float head = length(vec2(vQ.x - vQ.z, vQ.y)) / vR, core = exp(-2.6 * d * d) * mix(0.03, 1.0, pow(t, 2.2)) + 0.9 * exp(-5.0 * head * head) + 0.16 * exp(-1.1 * head * head); if (core < 0.003) discard;
        gl_FragColor = vec4(vCol * core * uLateHaze.w, 0.0); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.name = 'holo-act-gold';
  /* THE VEIL: the heart and its flood, one thin shell, the gold light on the city. One triangle over the frame. uVeil: [the front's radius (m), the city's light 0 .. 1, heart, seconds since the burst] */
  const UV = { ...LATE.uniforms, tHoloD: P.U.tHoloD, uHoloC: P.U.uHoloC, uHoloE: P.U.uHoloE, uHoloR: P.U.uHoloR, uHoloSize: P.U.uHoloSize, uVeilC: { value: new THREE.Vector3() }, uVeil: { value: new THREE.Vector4(0, 0, 0, 0) }, uVeilLevel: { value: level }, uVeilUv: { value: new THREE.Vector2(0.595, 0.42) },
    uVeilK: { value: new THREE.Vector4(K.burstCity ?? 1, K.burstShell ?? 1, K.burstFlood ?? 1, K.burstHeart ?? 1) }, uActT: P.U.uActT, uActG: P.U.uActG };      /* holoburst2: (the veil reads the act's own clock) */
  const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const vmat = new THREE.ShaderMaterial({ uniforms: UV, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`uniform vec3 uVeilC; varying vec2 vNdc; varying vec3 vCv, vM0, vM1, vM2, vRo; varying vec2 vP;
      void main() { vNdc = position.xy; vCv = (modelViewMatrix * vec4(uVeilC, 1.0)).xyz; /* (O2 metres -> the view: the late group carries the place's origin) */ vP = vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
        mat3 M = mat3(modelViewMatrix); vM0 = M[0]; vM1 = M[1]; vM2 = M[2]; vec3 tr = modelViewMatrix[3].xyz; vRo = -vec3(dot(M[0], tr), dot(M[1], tr), dot(M[2], tr)); /* (the lens in O2 metres) */ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */`uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj; uniform vec3 uVeilC; uniform vec4 uLateHaze, uVeil, uVeilK; uniform float uVeilLevel, uActT; uniform vec2 uActG; varying vec2 vNdc; varying vec3 vCv, vM0, vM1, vM2, vRo; varying vec2 vP;
      float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
      float vHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(vHash(i), vHash(i + vec2(1.0, 0.0)), f.x), mix(vHash(i + vec2(0.0, 1.0)), vHash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float vN3(vec3 n, float s) { return (vNoise(n.xy * s + n.z * 1.7 + 3.0) + vNoise(n.yz * s + n.x * 1.3 + 11.0) + vNoise(n.zx * s + n.y * 1.9 + 23.0)) / 3.0; }
      vec3 vTurn(vec3 n, float an) { float c = cos(an), s = sin(an); n.xz = mat2(c, -s, s, c) * n.xz; n.xy = mat2(c, s * 0.6, -s * 0.6, c) * n.xy; return normalize(n); }
      /* a turbulent skin of curling filaments on a shell, by the direction from the heart (O2), warped and turned: THIN veins, nothing between them */
      float skin(vec3 n, float seed, float an) { n = vTurn(n, an); vec3 w = n + 0.42 * vec3(vN3(n + seed, 3.0), vN3(n.yzx + seed * 1.7, 3.0), vN3(n.zxy + seed * 2.3, 3.0)) - 0.21;
        float a = vN3(w + seed * 0.37, 6.5), b = vN3(w * 1.9 + seed, 15.0), r1 = pow(1.0 - abs(2.0 * a - 1.0), 10.0), r2 = pow(1.0 - abs(2.0 * b - 1.0), 7.0); return 3.2 * r1 + 1.0 * r2 * (0.15 + r1); }
      float shellAt(vec3 d, vec3 dm, float R, float ts, float seed, float an) { float dc = length(vCv), b = dot(d, vCv), disc = b * b - (dc * dc - R * R); if (R < 0.5 || disc <= 0.0) return 0.0;
        float sq = sqrt(disc), lw = min(R / max(sq, 1e-3), 1.7) * smoothstep(0.0, 0.35 * R, sq), v = 0.0, t0 = b - sq, t1 = b + sq;
        if (t0 > 0.0 && t0 < ts) v += lw * skin((vRo + dm * t0 - uVeilC) / R, seed, an);
        if (t1 > 0.0 && t1 < ts) v += 0.55 * lw * skin((vRo + dm * t1 - uVeilC) / R, seed, an);
        return v; }
      void main() { vec3 d = normalize(vec3(vNdc.x / vP.x, vNdc.y / vP.y, -1.0)), dm = normalize(vec3(dot(vM0, d), dot(vM1, d), dot(vM2, d))); float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), ts = zs / max(-d.z, 1e-3);
        float R = uVeil.x, a = uVeil.w, dc = length(vCv), b = dot(d, vCv); vec3 col = vec3(0.0), wS = vRo + dm * ts, nS = cross(dFdx(wS), dFdy(wS));
        /* holoburst2: (the two veined shells and the light that stayed on every surface inside the front are gone: they made one cloud.) THE RING ON THE CITY: every surface is lit in a THIN BAND where the
           front (190 m/s) stands, by how it faces the core, with a short breath behind it: the towers flash one after another */
        float tb = uActT - uActG.x; 
        if (tb > 0.0 && zs < 1500.0) { vec3 toC = uVeilC - wS; float dd = length(toC), nl = length(nS), ndl = nl > 1e-9 ? abs(dot(nS / nl, toC / dd)) : 0.5, Rr = 190.0 * (1.0 - exp(-0.6 * a)) / 0.6, wB = 7.0 + 0.06 * Rr /* ripple 3: (was 9 + 0.09 R: the wall must be dark again at once behind the wave) */, x = (dd - Rr) / wB;
          /* holoburst2 ripple: THE CURTAIN'S FOOT ON THE CITY: soft and wide (it was a hard thin band), and two fainter feet behind it (the trailing ripples, 0.09 s apart). Nothing stays behind them. */
          float R1 = 190.0 * (1.0 - exp(-0.6 * max(a - 0.09, 0.0))) / 0.6, R2 = 190.0 * (1.0 - exp(-0.6 * max(a - 0.18, 0.0))) / 0.6, x1 = (dd - R1) / wB, x2 = (dd - R2) / wB;
          float band = (1.5 * exp(-x * x) * smoothstep(2.0, 26.0, Rr) + 0.55 * exp(-x1 * x1) * smoothstep(8.0, 40.0, R1) + 0.30 * exp(-x2 * x2) * smoothstep(8.0, 40.0, R2)) /* ripple 3: (the feet come up as they open: the bright flat oval on the ground under the chest is out) */ / (1.0 + (Rr / 170.0) * (Rr / 170.0));
          col += vec3(1.0, 0.66, 0.30) * (0.25 + 0.75 * ndl) * band * uVeilK.x; }
        /* THE HEART and THE FLOOD (as they were), and holoburst2: THE IN-BREATH's heart: a small white point that tightens in the quarter second before the burst */
        if (b > 0.0) { float ct = b / dc, an2 = 2.0 * (1.0 - ct), s1 = (1.0 + 2.5 * min(a, 0.4)) / dc, s2 = (2.0 + 34.0 * min(a, 0.5)) / dc, occ = ts < dc * 0.92 ? 0.22 : 1.0, wi = tb < 0.0 ? smoothstep(-0.25, 0.0, tb) : 0.0, s0 = mix(2.6, 0.8, wi) / dc;
          col += (vec3(1.0, 0.86, 0.60) * 4.0 * exp(-an2 / (s1 * s1)) * uVeil.z * uVeilK.w + vec3(1.0, 0.52, 0.11) * 0.50 * exp(-an2 / (s2 * s2)) * min(1.0, a * 30.0) * exp(-a / 0.15) * uVeilK.z * step(0.0, tb)
            + vec3(1.0, 0.90, 0.70) * 3.0 * wi * wi * exp(-an2 / (s0 * s0)) * uVeilK.w) * occ; }
        if (max(col.r, col.g) < 0.002) discard; gl_FragColor = vec4(col * uLateHaze.w * uVeilLevel, 0.0); }` });
  const veil = new THREE.Mesh(vg, vmat); veil.frustumCulled = false; veil.name = 'holo-act-veil'; veil.renderOrder = 5;
  return { mesh, veil, U, UV, count: USED }; }
