// act/mannequin.js (v11 holo5, 1 Dec 2026; REWRITTEN IN v11 holo6, 12:25). THE HOLOGRAM: A BEING OF GOLD POINTS, AND IT TALKS.
// (the owner, 1 Dec 11:40: "the round form of a person, pixelated, who is talking"; 12:10: "should be more than a stickman figure. more complex and mysterious".)
// NOTHING HERE READS THE CLIP'S MATTE OR ITS PICTURE. A generic human form with true proportions (a skull over a narrower jaw, a neck, the trapezius sloping into round
// shoulders, a chest that narrows to the waist, arms that taper past an elbow and a wrist to a soft flat hand), built as A VOLUME WITH STRUCTURE INSIDE IT:
//   THE SKIN      a thin shell of motes, bright at its edge and thin where it faces the lens, so that what is inside is seen through it
//   INSIDE        a soft slow volume; THE CORE in the chest, which pulses with the voice; CURRENTS of motes that run from the core down both arms, up the neck into the
//                 head, down the spine and round the heart; a faint LATTICE of lines between motes that forms and dissolves
//   THE HEAD      no face: a denser inner mass where a face would be, and light that gathers where eyes and a mouth would be while it speaks (soft clouds, never features)
//   THE EDGE      motes shed upward like embers and are drawn back in; a few bright stars among the dust
// ALIVE: the head turns and nods (JS, from the voice), the jaw's motes open, the shoulders breathe. THE ARM on the picture's left is raised and POINTS EXACTLY AT HIS
// WINDOW (score.js ARM). THE BURST (after BEAT.letGo): the body leaves from the chest outwards; THE ARM stands, and lets go only as the lens flies along it (score.js RUN),
// opening round the lens, the hand last. `glow`: its gold light on whatever is near it (a late pass that reads the scene's depth). No outline, nothing behind the head.
import * as THREE from 'three';
import { LATE } from '../../late.js';
import { VOICE_ENV } from '../voice_env.js';
import { MAN_O, MAN_SH, ARM_LEN, ARM, RUN, runS, manWorld } from './score.js';
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const cl = x => Math.min(1, Math.max(0, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
/** the voice's loudness 0 .. 1 at the clip's still s (a real number) */
// v11 holo7 (13:31): THE HEAD SMEARED FOR ONE FRAME NOW AND THEN (87060, 87095; round 6: 87048, 87068, 87092): the table is 48 values a second and jumps from 1 to 87 between two of them, so the nod and the jaw
// leapt inside one frame's shutter. The motion now reads box averages of the table: 0.10 s for the jaw, 0.23 s for the light and the core, 0.52 s for the nod.
const boxed = w => VOICE_ENV.map((_, i) => { let a = 0, n = 0; for (let j = Math.max(0, i - w); j <= Math.min(VOICE_ENV.length - 1, i + w); j++) { a += VOICE_ENV[j]; n++; } return a / n; }), ENV_J = boxed(2), ENV_V = boxed(5), ENV_N = boxed(12);
const envAt = (T, s) => { const x = Math.max(0, Math.min(T.length - 1.001, s * 2)), i = Math.floor(x), f = x - i; return (T[i] * (1 - f) + T[i + 1] * f) / 99; };
export const voiceAt = s => { const x = Math.max(0, Math.min(VOICE_ENV.length - 1.001, s * 2)), i = Math.floor(x), f = x - i; return (VOICE_ENV[i] * (1 - f) + VOICE_ENV[i + 1] * f) / 99; };
// THE FORM. The trunk: [y, half width, half depth] from the neck's top to the hips; an arm: [metres from the shoulder, radius]
// v11 holo7: (the trapezius runs out INTO the deltoid, one surface: the arms' tops are under it; the chest has depth front to back: a ribcage and a back)
const TOR = [[-5.2, 2.9, 3.0], [-9, 3.2, 3.2], [-11.2, 6.0, 3.9], [-12.2, 11.5, 4.6], [-13.0, 16.4, 5.2], [-14.2, 19.0, 5.8], [-16, 18.4, 6.8], [-18.5, 16.0, 8.2], [-21, 14.6, 9.0], [-25, 13.6, 9.2], [-31, 11.8, 7.8], [-38, 10.2, 6.6], [-47, 11.6, 7.0]];
const TORA = TOR.slice().reverse();      // (ascending in y, for prof)
const ARMP = [[-1.6, 0.3], [-0.8, 2.3], [0.5, 3.2], [5, 3.2], [10, 2.9], [15.5, 2.4], [17, 2.5], [21, 2.6], [27, 2.1], [30.5, 1.65], [32.5, 2.0], [35, 1.6], [ARM_LEN, 0.3]];
const prof = (T, x) => { if (x <= T[0][0]) return T[0]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const u = (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0]), e = u; return T[i].map((v, k) => T[i - 1][k] + (v - T[i - 1][k]) * e); } return T[T.length - 1]; };
const SKULL = { c: [0, 0.9, 0], r: [5.3, 6.5, 6.3] }, JAW = { c: [0, -3.1, 0.9], r: [4.2, 5.0, 4.9] }, CORE = [0, -21, 0.6];
const inE = (p, q, k = 1) => ((p[0] - q.c[0]) / q.r[0]) ** 2 + ((p[1] - q.c[1]) / q.r[1]) ** 2 + ((p[2] - q.c[2]) / q.r[2]) ** 2 < k;
const inTor = (p, k = 1) => { if (p[1] > TOR[0][0] || p[1] < TOR[TOR.length - 1][0]) return false; const w = prof(TORA, p[1]); return (p[0] / w[1]) ** 2 + ((p[2] + 1) / w[2]) ** 2 < k; };
export function createMannequin(P, { count = 300000, level = 1 } = {}) { const { K } = P, R = rng(77031), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), sd = new Float32Array(count * 4), wt = new Float32Array(count * 4), ex = new Float32Array(count * 4); let n = 0;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - R() * 0.9999)) * Math.cos(6.2832 * R()), unit = () => { const d = [gauss(), gauss(), gauss()], l = Math.hypot(...d) || 1; return d.map(v => v / l); };
  const put = (p, nn, head, jaw, arm, kind, e = [0, 0, 0, 0]) => { if (n >= count) return; pos.set(p, 3 * n); nrm.set(nn, 3 * n); for (let k = 0; k < 4; k++) sd[4 * n + k] = R(); wt.set([head, jaw, arm, kind], 4 * n); ex.set(e, 4 * n); n++; };
  const headW = p => (p[1] > -5.2 ? 1 : sm((p[1] + 11.5) / 6.3) * 0.8), jawW = p => (p[1] > -5.6 ? sm((-1.6 - p[1]) / 1.1) * sm((p[2] + 0.5) / 2.5) * sm((4.4 - Math.abs(p[0])) / 1.8) : 0);
  const anchors = [];
  // THE SKIN (kind 0) and THE SOFT INNER VOLUME (kind 1)
  const skin = (inner) => { const x = R();
    if (x < 0.13) { const q = R() < 0.6 ? SKULL : JAW, o = q === SKULL ? JAW : SKULL, d = unit(), k = inner ? 0.25 + 0.6 * R() : 1 + 0.03 * gauss(), p = [q.c[0] + d[0] * q.r[0] * k, q.c[1] + d[1] * q.r[1] * k, q.c[2] + d[2] * q.r[2] * k];
      if (!inner && (inE(p, o, 0.88) || inTor(p, 0.8))) return; const nn = [d[0] / q.r[0], d[1] / q.r[1], d[2] / q.r[2]], l = Math.hypot(...nn); put(p, nn.map(v => v / l), 1, jawW(p), 0, inner ? 1 : 0); if (!inner && R() < 0.05) anchors.push(n - 1); }
    else if (x < 0.60) { const y = TOR[0][0] + (TOR[TOR.length - 1][0] - TOR[0][0]) * R(), w = prof(TORA, y); if (R() > (w[1] + w[2]) / 22) return; const a = inner ? Math.floor(R() * 5) * 1.2566 + y * 0.13 + gauss() * 0.22 : 6.2832 * R(), k = inner ? 0.18 + 0.50 * Math.sqrt(R()) : 1 + 0.025 * gauss();      /* v11 holo7: (the inner volume is five strands that wind round the spine, inside a round column, so that it can turn against the skin) */
      const p = inner ? [w[2] * Math.cos(a) * k, y, w[2] * Math.sin(a) * k - 1] : [w[1] * Math.cos(a) * k, y, w[2] * Math.sin(a) * k - 1]; if (!inner && inE(p, JAW, 0.85)) return; const nn = [Math.cos(a) / w[1], 0, Math.sin(a) / w[2]], l = Math.hypot(...nn); put(p, nn.map(v => v / l), headW(p) * (p[1] > -11.5 ? 1 : 0), 0, 0, inner ? 1 : 0); if (!inner && R() < 0.05) anchors.push(n - 1); }
    else { const which = R() < 0.55 ? 1 : 2, s = ARMP[0][0] + (ARM_LEN - ARMP[0][0]) * R(), r = prof(ARMP, s)[1]; if (R() > r / 3.3) return; const a = 6.2832 * R(), k = inner ? 0.15 + 0.6 * Math.sqrt(R()) : 1 + 0.03 * gauss(), flat = s > 30 ? 1 - 0.45 * sm((s - 30) / 2.5) : 1;
      put([r * Math.cos(a) * k, s, r * Math.sin(a) * k * flat], [Math.cos(a), 0, Math.sin(a)], 0, 0, which, inner ? 1 : 0, [0, 0, 0, s / ARM_LEN]); } };
  const N_SKIN = Math.floor(count * 0.60), N_IN = Math.floor(count * 0.13), N_FLOW = Math.floor(count * 0.19), N_CORE = Math.floor(count * 0.04);
  for (let gd = 0; n < N_SKIN && gd < count * 30; gd++) skin(false); for (let gd = 0; n < N_SKIN + N_IN && gd < count * 30; gd++) skin(true);
  // THE CURRENTS (kind 2): ex = [path, phase, radius, speed]. Paths: 0 the pointing arm, 1 the other arm, 2 up into the head, 3 down the spine, 4 round the heart
  for (let i = 0; i < N_FLOW; i++) { const x = R(), path = x < 0.30 ? 0 : x < 0.52 ? 1 : x < 0.70 ? 2 : x < 0.84 ? 3 : 4; put(CORE, [0, 0, 1], path === 2 ? 0.6 : 0, 0, 0, 2, [path, R(), Math.abs(gauss()) * (path === 4 ? 1.6 : 0.8), (0.035 + 0.05 * R()) * (R() < 0.5 ? 1 : 1.6)]); }
  // THE CORE (kind 3)
  for (let i = 0; i < N_CORE; i++) { const k = Math.abs(gauss()) * 1.9, d = unit(); put([CORE[0] + d[0] * k * 1.3, CORE[1] + d[1] * k * 1.5, CORE[2] + d[2] * k], d, 0, 0, 0, 3, [0, R(), k, 0]); }
  // THE HEAD'S DEPTH (kind 4): ex.w 0 the inner mass, 1 where eyes would be, 2 where a mouth would be (soft clouds)
  while (n < count) { const x = R(); if (x < 0.62) put([gauss() * 2.1, -0.6 + gauss() * 2.7, 2.3 + gauss() * 1.6], [0, 0, 1], 1, 0, 0, 4, [0, R(), 0, 0]);
    else put([gauss() * 2.0, -0.9 + gauss() * 1.7, 4.2 + gauss() * 0.8], [0, 0, 1], 1, 0, 0, 4, [0, R(), 0, 1]); }      /* v11 holo7: (NO FACE: the two lights where eyes would be and the one at the mouth are gone; ONE soft gathering of light in the middle of the head, which comes up with speech) */
  for (const [nm, arr, k] of [['aP', pos, 3], ['aN', nrm, 3], ['aS', sd, 4], ['aW', wt, 4], ['aX', ex, 4]]) g.setAttribute(nm, new THREE.InstancedBufferAttribute(arr, k)); g.instanceCount = n;
  const HR = P.HOLO.R, HN = P.HOLO.N, AX0 = [-0.13, -0.9913, 0.02];      /* v11 holo7: (the arms hang a little away from the trunk) */
  const U = { uLateRes: LATE.uniforms.uLateRes, uHoloGain: P.U.uHoloGain, uMO: { value: new THREE.Vector3(...MAN_O) }, uMR: { value: new THREE.Vector3(...HR) }, uMN: { value: new THREE.Vector3(...HN) },
    uMT: { value: 0 }, uMOn: { value: 0 }, uMHead: { value: new THREE.Vector3() }, uMJaw: { value: 0 }, uMVoice: { value: 0 }, uMBreath: { value: 0 }, uMArmAx: { value: new THREE.Vector3(...AX0) }, uMBurst: { value: -1 }, uMBend: { value: 1 }, uMV: { value: [0, 0, 0, 0, 0, 0, 0, 0] }, uMArmGo: { value: new THREE.Vector2(2.1, 2.05) },
    uMLevel: { value: level }, uMWind: { value: new THREE.Vector3(-3, 0, 2) }, uMSize: { value: K.manSize ?? 1 } };
  const f1 = v => v.toFixed(3), POSE = /* glsl */`
      uniform vec3 uMO, uMR, uMN, uMHead, uMWind, uMArmAx; uniform float uMV[8]; uniform float uMBend, uMT, uMOn, uMJaw, uMVoice, uMBreath, uMBurst, uMLevel, uMSize;
      const vec3 SHO = vec3(${MAN_SH.map(f1).join(', ')}), CORE = vec3(${CORE.map(f1).join(', ')}), NECK = vec3(0.0, -8.5, -1.0), AX2 = vec3(0.13, -0.9913, 0.02);
      vec3 rotZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
      vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
      vec3 rotX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
      /* an arm's own place (x, metres from the shoulder, z) in the form's metres: arm 1 points (uMArmAx), arm 2 hangs */
      vec3 mArm(vec3 q, float which, inout vec3 nr) { vec3 a = which < 1.5 ? uMArmAx : AX2, sh = which < 1.5 ? SHO : SHO * vec3(-1.0, 1.0, 1.0), bx = normalize(vec3(1.0, 0.0, 0.0) - a * a.x), bz = cross(bx, a);
        float bd = (which < 1.5 ? uMBend : 1.0) * max(0.0, q.y - 15.0) * 0.17;      /* v11 holo7: (a little bent at the elbow while it hangs; straight when it points) */
        nr = bx * nr.x + bz * nr.z; return sh + a * (q.y - 0.02 * bd * bd) + bx * q.x + bz * (q.z - bd) + vec3(0.0, 0.32 * uMBreath, 0.0); }
      /* the body's own life: the jaw, the head, the breath (w: head, jaw) */
      vec3 mBody(vec3 p, vec2 w) { p.y -= w.y * uMJaw * 1.5; if (w.x > 0.0) { vec3 q = p - NECK; q = rotY(q, uMHead.x * w.x); q = rotX(q, uMHead.y * w.x); q = rotZ(q, uMHead.z * w.x); p = q + NECK; }
        float sh = smoothstep(-40.0, -13.0, p.y) * (1.0 - w.x); p.y += 0.32 * uMBreath * sh; p.z += 0.30 * uMBreath * sh * step(-1.0, p.z); p.x *= 1.0 + 0.006 * uMBreath * sh; return p; }
      vec3 mWorld(vec3 p) { return uMO + uMR * p.x + vec3(0.0, p.y, 0.0) + uMN * p.z; }`;
  const blend = { side: THREE.DoubleSide, depthTest: true, depthWrite: false, transparent: true, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
  const mat = new THREE.ShaderMaterial({ uniforms: U, ...blend,
    vertexShader: /* glsl */`
      attribute vec3 aP, aN; attribute vec4 aS, aW, aX; uniform vec2 uLateRes, uMArmGo; uniform float uHoloGain; varying vec3 vCol; varying vec2 vQ; varying float vA; ${POSE}
      vec3 mPath(float id, float u, out float armS) { armS = -1.0;
        if (id < 1.5) { vec3 a = id < 0.5 ? uMArmAx : AX2, sh = id < 0.5 ? SHO : SHO * vec3(-1.0, 1.0, 1.0); if (u < 0.22) { float e = u / 0.22; return mix(mix(CORE, vec3(sh.x * 0.5, -15.0, 0.0), e), mix(vec3(sh.x * 0.5, -15.0, 0.0), sh, e), e); } armS = (u - 0.22) / 0.78; vec3 dn = vec3(0.0); return mArm(vec3(0.0, armS * ${f1(ARM_LEN - 2.5)}, 0.0), id < 0.5 ? 1.0 : 2.0, dn); }
        if (id < 2.5) { vec3 a = vec3(0.0, -9.0, -0.6), b = vec3(0.0, 0.5, 1.2), c = vec3(0.0, 5.2, -0.5); return u < 0.4 ? mix(CORE, a, u / 0.4) : u < 0.8 ? mix(a, b, (u - 0.4) / 0.4) : mix(b, c, (u - 0.8) / 0.2); }
        if (id < 3.5) return mix(CORE, vec3(0.0, -45.0, -1.0), u);
        float an = 6.2832 * u; return CORE + vec3(cos(an) * 8.5, sin(an) * 6.0 + 1.0, sin(an + 1.0) * 3.2); }
      void main() { vCol = vec3(0.0); vA = 0.0; vQ = position.xy; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (uMOn <= 0.0) return;
        vec3 p = aP, nr = aN; float kind = aW.w, arm = aW.z, light = 1.0, t = uMT, armS = arm > 0.5 ? aX.w : -1.0, inner = kind > 0.5 ? 1.0 : 0.0, voice = uMVoice;
        if (kind > 1.5 && kind < 2.5) { /* A CURRENT: it runs along its path, a little off it, in pulses */
          float u = fract(aX.y + t * aX.w), ps; p = mPath(aX.x, u, ps); float an = 6.2832 * (aS.x + u * 2.5 + t * 0.07); p += vec3(sin(an), cos(an * 0.7 + 2.0 * aS.y), sin(an * 1.3 + 1.0)) * aX.z * (aX.x < 1.5 && ps >= 0.0 ? mix(2.2, 0.9, ps) : aX.x < 3.5 ? 2.4 : 1.0);      /* v11 holo7 (13:08): (wider: a wound strand of motes, not a drawn line: the currents read as a stick figure inside the body) */
          if (aX.x < 0.5 && ps >= 0.0) { arm = 1.0; armS = ps * ${f1((ARM_LEN - 2.5) / ARM_LEN)}; } else if (aX.x > 1.5 && aX.x < 2.5) p = mBody(p, vec2(smoothstep(0.4, 0.8, u), 0.0));
          /* v11 holo7: THE CORE'S PULSE RUNS OUT ALONG THE FILAMENTS WITH EACH WORD: at u along its path a current is lit by the voice of u x 0.55 s ago (uMV) */
          float vi = clamp(u, 0.0, 0.999) * 7.0; int i0 = int(floor(vi)); float vv = mix(uMV[i0], uMV[i0 + 1], fract(vi));
          light *= (0.45 + 1.2 * pow(max(0.0, sin(6.2832 * (u * 2.0 - t * 0.33 + aX.y))), 6.0) + 3.4 * vv * vv) * smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.9, u) * (aX.x > 1.5 && aX.x < 2.5 ? 0.38 * (1.0 - smoothstep(0.36, 0.58, u)) : aX.x > 2.5 && aX.x < 3.5 ? 0.5 : 0.7);      /* (the current up into the head is the faintest: no bright stripe down a face) */
        } else if (arm > 0.5) { p = mArm(p, arm, nr); }
        else { if (kind > 0.5 && kind < 1.5) { vec3 q = p - vec3(0.0, 0.0, -1.0); q = rotY(q, t * (aW.x > 0.5 ? -0.30 : 0.24)); p = q + vec3(0.0, 0.0, -1.0); } /* v11 holo7: (the inner layers turn slowly against the skin) */ p = mBody(p, aW.xy); }
        if (kind > 2.5 && kind < 3.5) { /* THE CORE: it beats with the voice */ p = CORE + (p - CORE) * (1.0 + 0.45 * voice + 0.06 * sin(t * 2.2)) + vec3(0.0, 0.32 * uMBreath, 0.0); light *= (0.55 + 2.3 * voice) * (0.6 + 0.8 * exp(-aX.z * 0.8)); }
        if (kind > 3.5) { /* THE HEAD'S DEPTH: light gathers where eyes and a mouth would be while it speaks */ light *= aX.w < 0.5 ? 0.42 : 0.06 + 0.95 * smoothstep(0.05, 0.7, voice); }
        float foot = smoothstep(-46.0, -37.0, p.y + 3.0 * (aS.x - 0.5)); if (foot <= 0.0) return; light *= foot;
        /* never a statue: each mote drifts and twinkles; THE EDGE SHEDS EMBERS upward, and draws them back */
        p += (0.16 + 0.45 * inner) * vec3(sin(t * (0.9 + 1.7 * aS.x) + 6.283 * aS.y), sin(t * (1.1 + 1.5 * aS.z) + 6.283 * aS.w), sin(t * (0.8 + 1.9 * aS.w) + 6.283 * aS.x));
        float ember = 0.0; if (aS.z > 0.925 && kind < 0.5) { float per = 2.6 + 3.4 * aS.x, u = fract(t / per + aS.y), e = sin(3.14159 * smoothstep(0.0, 0.75, u)); ember = e;
          p += nr * e * (1.0 + 2.5 * aS.w) + vec3(1.2 * sin(t * 1.3 + 9.0 * aS.x), 3.0 + 9.0 * aS.w, 1.2 * cos(t * 1.1 + 7.0 * aS.y)) * e * e; light *= 1.0 + 1.6 * e; }
        float tw = 0.55 + 1.6 * pow(max(0.0, sin(t * (3.0 + 8.0 * aS.z) + 6.283 * aS.w)), 6.0);
        /* IT GATHERS (uMOn 0 .. 1): each mote comes out of the board's plane to its place, in its own instant */
        float on = clamp(uMOn * 1.7 - 0.7 * aS.y, 0.0, 1.0), eo = on * on * (3.0 - 2.0 * on); p = mix(vec3(p.x * 1.06, p.y * 1.03, -3.0), p, eo); light *= eo * (1.0 + 1.6 * (1.0 - eo));
        /* THE BURST: the body from the chest outwards; THE POINTING ARM stands and opens round the lens as it flies along it, the hand last */
        if (uMBurst > 0.0) { float a = uMBurst; vec3 fromC = p - CORE; float dc = length(fromC);
          if (arm < 0.5 || arm > 1.5) { float age = a - (0.01 + 0.22 * clamp(dc / 42.0, 0.0, 1.0) + 0.03 * aS.x); if (age > 0.0) { vec3 dir = normalize(fromC / max(dc, 0.5) + 0.7 * nr + 0.5 * (aS.xyz - 0.5) + vec3(0.0, 0.0, 0.25)); float v = mix(16.0, 95.0, aS.w * aS.w), kd = 1.7;
              p += dir * v * (1.0 - exp(-kd * age)) / kd + uMWind * age * 1.5 + vec3(0.0, -2.6 * age * age, 0.0); light *= (1.0 + 3.0 * exp(-age / 0.07)) * exp(-age / mix(0.28, 0.75, aS.z)) * (1.0 - smoothstep(1.2, 1.9, age)); } }
          else { float age = a - (uMArmGo.x + uMArmGo.y * armS + 0.02 * aS.x); light *= 1.0 + 0.5 * smoothstep(0.08, 0.35, a);
            if (age > 0.0) { vec3 ax = uMArmAx, rad = p - (SHO + ax * dot(p - SHO, ax)); float rl = length(rad); vec3 dir = normalize(rad / max(rl, 0.2) + 0.35 * (aS.xyz - 0.5) + ax * 0.25); float v = mix(3.0, 12.0, aS.w), kd = 1.6;
              p += dir * v * (1.0 - exp(-kd * age)) / kd + vec3(0.0, -1.5 * age * age, 0.0); light *= (1.0 + 1.5 * exp(-age / 0.06)) * exp(-age / mix(0.25, 0.6, aS.z)) * (1.0 - smoothstep(0.9, 1.5, age)); } } }
        if (light <= 0.002) return;
        vec3 Pw = mWorld(p), Nw = normalize(uMR * nr.x + vec3(0.0, nr.y, 0.0) + uMN * nr.z), toL = cameraPosition - Pw; float dL = length(toL);
        /* THE SKIN IS A SHELL OF LIGHT: bright where it is seen edge-on, thin where it faces the lens (the inside is seen through it), dim on the far side */
        float fc = dot(Nw, toL / dL); if (kind < 0.5) light *= (fc < 0.0 ? mix(0.50, 0.10, smoothstep(0.0, 0.6, -fc)) : mix(0.92, 0.48, smoothstep(0.05, 0.85, fc))) * (1.0 + 0.6 * ember); else if (kind < 1.5) light *= 0.55;
        light *= tw * smoothstep(0.5, 2.4, dL);      /* v11 holo7: (was 2 .. 10 m: the lens now flies beside the arm and must see its surface close) */      /* (nothing of it lights up in the lens's face: the lens flies through the arm) */
        /* from dust to a few stars */
        float sz = (aS.x < 0.62 ? mix(0.045, 0.085, aS.y) : aS.x < 0.94 ? mix(0.085, 0.15, aS.y) : aS.x < 0.994 ? mix(0.15, 0.28, aS.y) : mix(0.40, 0.62, aS.y)) * uMSize * (kind > 1.5 && kind < 2.5 ? 1.25 : 1.0);
        vec3 col = aS.x > 0.994 ? vec3(1.0, 0.90, 0.70) * 2.2 : aS.x > 0.94 ? vec3(1.0, 0.84, 0.52) * 1.2 : mix(vec3(1.0, 0.46, 0.07), vec3(1.0, 0.70, 0.24), aS.w);
        if (kind > 1.5 && kind < 2.5) col = mix(vec3(1.0, 0.58, 0.16), vec3(1.0, 0.90, 0.66), aS.y * aS.y); if (kind > 2.5) col = mix(vec3(1.0, 0.72, 0.30), vec3(1.0, 0.95, 0.82), kind < 3.5 ? 0.5 + 0.5 * voice : 0.35); col = mix(col, vec3(1.0, 0.36, 0.05), 0.6 * ember * ember);
        vec4 vc = modelViewMatrix * vec4(Pw, 1.0); if (-vc.z < 0.5) return; float px = 0.5 * (uLateRes.y > 8.0 ? uLateRes.y : 720.0) * projectionMatrix[1][1] / -vc.z, rpx = sz * px, cap = 0.009 * (uLateRes.y > 8.0 ? uLateRes.y : 720.0), r = clamp(rpx, 0.75, cap), gain = min(1.0, rpx * rpx / (r * r));      /* (a mote is never wider than 1.8 % of the frame's height) */
        gl_Position = projectionMatrix * vec4(vc.xyz + vec3(position.xy, 0.0) * (r / px), 1.0);
        vCol = col * 0.78 * uHoloGain * light * gain * uMLevel; vA = 0.0;
        #ifdef OCC
        /* v11 holo7 (13:08): THE BODY UNDER THE LIGHT: the same skin drawn first, dark and soft, so that the horizon's line, the stars and the boards do not show through the being (they read as seams across the trunk) */
        if (kind > 0.5 || aS.w > 0.45) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } float ro = max(0.55 * px, 1.5); gl_Position = projectionMatrix * vec4(vc.xyz + vec3(position.xy, 0.0) * (ro / px), 1.0); vCol = vec3(0.0); vA = 0.12 * eo * (uMBurst <= 0.0 ? 1.0 : max(0.0, 1.0 - uMBurst * 6.0)) * smoothstep(0.5, 2.4, dL);
        #endif
        }`,
    fragmentShader: /* glsl */`varying vec3 vCol; varying vec2 vQ; varying float vA;
      void main() { float d = length(vQ), disc = exp(-3.2 * d * d) * (1.0 - smoothstep(0.85, 1.0, d)) * 1.5; if (disc * max(max(vCol.r, vCol.g), vCol.b) < 0.002 && vA <= 0.0) discard;
        gl_FragColor = vec4(vCol * disc, vA * min(disc, 1.0));
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'holo-act-mannequin';
  const occM = mat.clone(); occM.uniforms = U; occM.defines = { OCC: 1 }; const occ = new THREE.Mesh(g, occM); occ.frustumCulled = false; occ.renderOrder = 3.5; occ.name = 'holo-act-mannequin-body'; mesh.add(occ);      // v11 holo7 (13:08)
  // THE LATTICE: faint lines between motes of the skin (head and trunk) that form and dissolve
  const NL = Math.min(K.manLines ?? 4200, 6000), lp = [], lw = [], ls = []; for (let i = 0, gd = 0; i < NL && gd < NL * 60 && anchors.length > 8; gd++) { const a = anchors[Math.floor(R() * anchors.length)], b = anchors[Math.floor(R() * anchors.length)], d = Math.hypot(pos[3 * a] - pos[3 * b], pos[3 * a + 1] - pos[3 * b + 1], pos[3 * a + 2] - pos[3 * b + 2]);
    if (a === b || d < 2.5 || d > 11) continue; const s1 = R(), s2 = R(); for (const j of [a, b]) { lp.push(pos[3 * j], pos[3 * j + 1], pos[3 * j + 2]); lw.push(wt[4 * j], wt[4 * j + 1]); ls.push(s1, s2); } i++; }
  const lgm = new THREE.BufferGeometry(); lgm.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lgm.setAttribute('aLW', new THREE.Float32BufferAttribute(lw, 2)); lgm.setAttribute('aLS', new THREE.Float32BufferAttribute(ls, 2));
  const lines = new THREE.LineSegments(lgm, new THREE.ShaderMaterial({ uniforms: U, ...blend,
    vertexShader: /* glsl */`attribute vec2 aLW, aLS; uniform float uHoloGain; varying vec3 vCol; ${POSE}
      void main() { vec3 p = mBody(position, aLW); float k = pow(max(0.0, sin(uMT * (0.35 + 0.9 * aLS.x) + 6.283 * aLS.y)), 5.0) * smoothstep(0.75, 1.0, uMOn) * (uMBurst > 0.0 ? max(0.0, 1.0 - uMBurst * 8.0) : 1.0) * smoothstep(-46.0, -37.0, p.y);
        vCol = vec3(1.0, 0.72, 0.30) * 0.42 /* v11 holo7: (was 0.085: not to be found at 720) */ * (0.7 + 0.8 * uMVoice) * k * uHoloGain * uMLevel; gl_Position = projectionMatrix * modelViewMatrix * vec4(mWorld(p), 1.0); }`,
    fragmentShader: /* glsl */`varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, 0.0);
        #include <colorspace_fragment>
      }` })); lines.frustumCulled = false; lines.renderOrder = 4; lines.name = 'holo-act-mannequin-lattice';
  // ITS GOLD LIGHT ON WHAT IS NEAR IT (late, after the haze): added to every surface by its distance from the chest and from the arm's middle (the scene's depth gives the place)
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const GU = { tLateDepth: LATE.uniforms.tLateDepth, uLateRes: LATE.uniforms.uLateRes, uLateProj: LATE.uniforms.uLateProj, uGC: { value: new THREE.Vector3(...manWorld([0, -20, 2])) }, uGA: { value: new THREE.Vector3(...manWorld([MAN_SH[0] + ARM.local[0] * 20, MAN_SH[1] + ARM.local[1] * 20, MAN_SH[2] + ARM.local[2] * 20])) },
    uGL: { value: new THREE.Vector2(0, 0) }, uGInv: { value: new THREE.Matrix4() }, uGP: { value: new THREE.Vector2(1, 1) } };
  const glow = new THREE.Mesh(gg, new THREE.ShaderMaterial({ uniforms: GU, depthTest: false, depthWrite: false, transparent: true, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`varying vec2 vN; void main() { vN = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */`uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj, uGL, uGP; uniform vec3 uGC, uGA; uniform mat4 uGInv; varying vec2 vN;
      void main() { float d = texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x, L = uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); if (!(L > 0.0) || L > 900.0) discard;
        vec3 w = (uGInv * vec4(vN.x * L * uGP.x, vN.y * L * uGP.y, -L, 1.0)).xyz, a = w - uGC, b = w - uGA; float k = uGL.x * 900.0 / (900.0 + dot(a, a)) * exp(-length(a) / 170.0) + uGL.y * 400.0 / (400.0 + dot(b, b)) * exp(-length(b) / 120.0);
        gl_FragColor = vec4(vec3(1.0, 0.60, 0.20) * k, 0.0); }` })); glow.frustumCulled = false; glow.name = 'holo-act-mannequin-glow';
  glow.onBeforeRender = (r, s, cam) => { GU.uGInv.value.copy(cam.matrixWorld); GU.uGP.value.set(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5]); };
  // v11 holo7: THE RAIN IN ITS LIGHT: 9 000 falling streaks round it, lit gold by their nearness to the chest and to the arm (with the glow: `holo.manGlow=0` takes both out)
  const NRN = 9000, rg = new THREE.InstancedBufferGeometry(), ra = new Float32Array(NRN * 4); rg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); rg.setIndex([0, 1, 2, 2, 1, 3]);
  for (let i = 0; i < NRN; i++) { ra[4 * i] = (R() - 0.5) * 120; ra[4 * i + 1] = R(); ra[4 * i + 2] = -22 + R() * 96; ra[4 * i + 3] = R(); } rg.setAttribute('aR', new THREE.InstancedBufferAttribute(ra, 4)); rg.instanceCount = NRN;
  const RU = { uLateRes: LATE.uniforms.uLateRes, uMO: U.uMO, uMR: U.uMR, uMN: U.uMN, uMT: U.uMT, uMArmAx: U.uMArmAx, uRL: { value: new THREE.Vector2(0, 0) } };
  const rain = new THREE.Mesh(rg, new THREE.ShaderMaterial({ uniforms: RU, ...blend,
    vertexShader: /* glsl */`attribute vec4 aR; uniform vec2 uLateRes, uRL; uniform vec3 uMO, uMR, uMN, uMArmAx; uniform float uMT; varying vec3 vCol; varying vec2 vQ;
      void main() { vQ = position.xy; float sp = 26.0 + 14.0 * aR.w, y = 22.0 - mod(uMT * sp + aR.y * 90.0, 90.0); vec3 p = vec3(aR.x, y + position.y * 2.6, aR.z), a = p - vec3(0.0, -20.0, 2.0), b = p - (vec3(${MAN_SH.map(f1).join(', ')}) + uMArmAx * 20.0);
        float k = uRL.x * 500.0 / (500.0 + dot(a, a)) + uRL.y * 220.0 / (220.0 + dot(b, b)); vec3 Pw = uMO + uMR * p.x + vec3(0.0, p.y, 0.0) + uMN * p.z; vec4 vc = modelViewMatrix * vec4(Pw, 1.0); if (-vc.z < 1.0 || k < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); return; }
        float px = 0.5 * (uLateRes.y > 8.0 ? uLateRes.y : 720.0) * projectionMatrix[1][1] / -vc.z, w = 0.035, r = max(w * px, 0.6); vc.x += position.x * r / px; vCol = vec3(1.0, 0.66, 0.24) * k * min(1.0, w * px / r) * 2.2; gl_Position = projectionMatrix * vc; }`,
    fragmentShader: /* glsl */`varying vec3 vCol; varying vec2 vQ; void main() { gl_FragColor = vec4(vCol * (1.0 - abs(vQ.x)) * sin(3.1416 * vQ.y), 0.0);
        #include <colorspace_fragment>
      }` })); rain.frustumCulled = false; rain.renderOrder = 4; rain.name = 'holo-act-mannequin-rain';
  const GL = K.manGlow ?? 3;
  return { mesh, lines, glow, rain, U, count: n, lattice: lp.length / 6,
    /** B: the beats (score.js BEAT); h: the hologram's frame; still: the clip's still on show */
    update(h, B, still) { const on = cl((h - B.manIn) / (B.manOn - B.manIn)), vis = on > 0 && h < B.end + 2; mesh.visible = lines.visible = vis; occ.visible = vis && K.manBody !== 0; glow.visible = rain.visible = vis && GL > 0; if (!vis) return; const t = h / 24;
      const sc = 526 + 1.1 * h, sp = h < B.letGo ? 1 : 0; void still;      /* v11 holo7 (13:43): (the voice is read at the clip's still OF h, always. It fell back to the loader's `still` when that was 3 or more off, which it is on the FIRST FRAME OF EVERY FARM JOB (the loader is stale there): the head and jaw leapt inside that frame's shutter and smeared: 87025, 87036, 87060, 87071, 87095) */
      const e = envAt(ENV_J, sc) * sp, e2 = envAt(ENV_V, sc) * sp, e8 = envAt(ENV_N, sc) * sp;
      U.uMT.value = t; U.uMOn.value = on; U.uMJaw.value = 0.25 * e2 + 0.75 * e; U.uMVoice.value = e2; U.uMBreath.value = Math.sin(t * 1.75);
      /* the head: it turns slowly from side to side and to what it says, nods on the loud syllables, tilts a little */
      U.uMHead.value.set(0.13 * Math.sin(t * 0.83 + 0.4) + 0.06 * Math.sin(t * 2.1 + 1.3) + 0.05 * (e8 - 0.35), 0.035 * Math.sin(t * 1.37) + 0.17 * (e8 - 0.3) * (0.6 + 0.4 * Math.sin(t * 0.6)), 0.05 * Math.sin(t * 0.61 + 2.0));
      /* THE ARM: from its side up to the line from its shoulder to his window (score.js ARM.local) */
      { const k = sm((h - B.armOut) / (B.armOutEnd - B.armOut)), T = ARM.local, x = AX0[0] + (T[0] - AX0[0]) * k, y = AX0[1] + (T[1] - AX0[1]) * k, z = AX0[2] + (T[2] - AX0[2]) * k + 0.25 * Math.sin(Math.PI * k), l = Math.hypot(x, y, z); U.uMArmAx.value.set(x / l, y / l, z / l); U.uMBend.value = 1 - k; }
      { const V = U.uMV.value; for (let i = 0; i < 8; i++) V[i] = envAt(ENV_V, sc - i * 1.9) * sp; }      /* v11 holo7: the voice of the last 0.55 s, for the pulse along the currents */
      const a = (h - B.letGo) / 24; U.uMBurst.value = a;
      /* the arm's motes let go 9 m before the lens reaches them on its run (score.js runS): seconds after the burst for the shoulder, and for the whole length */
      { const h0 = B.end - ((ARM.toWin - RUN.exit) - 6) / RUN.v; /* v11 holo7: (6 m BEHIND the lens: the arm is whole under the lens all the way; it was 9 m before it) */ U.uMArmGo.value.set((h0 - B.letGo) / 24, ARM_LEN / RUN.v / 24); void runS; }
      const body = on * (a <= 0 ? 1 : Math.exp(-a / 0.5)), armL = on * sm((h - B.armOut) / (B.armOutEnd - B.armOut)) * (1 - sm((h - (B.end - 30)) / 24)); GU.uGL.value.set(GL * body * (0.8 + 0.5 * e2), GL * 0.55 * armL); RU.uRL.value.set(GL / 3 * body * (0.8 + 0.5 * e2), GL / 3 * 0.8 * armL); },
    setWind(x, y, z) { U.uMWind.value.set(x, y, z); } }; }
