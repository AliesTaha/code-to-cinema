// act/lift.js (v11 owner10 holotrans, 1 Dec 2026; NEW). THE TRANSITION: THE PICTURE COMES APART FROM THE SPEAKER OUTWARD AND WHAT LEAVES IT BECOMES THE FIGURE.
// (the owner, 1 Dec: "The hologram and the way that it fades off from my image should be made quite a bit better"; "The blue is only there for a split second
//  before we have pixelated the whole thing into this form of a human".)
// It takes the place of act/motes.js's createMotes (same call, same returned fields: act.js is not touched; motes.js re-exports this one).
// One instanced quad for every cell of the screen (400 x 225 cells of 0.28 m), and two more for every cell (they draw only on the speaker, as points inside the cell).
// Until its instant (GLSL actDepC: a wave from the face outwards) a cell is the board's. Then:
//   A CELL OF THE SPEAKER  1. lifts off the plane on its own ray with the relief, a square of its OWN colour (skin, the shirt), and breaks into three points of light;
//                          2. THE GHOST: the points turn cold blue-white by their own luminance and hold the speaker's own shape in depth (a blink);
//                          3. THE STREAM: each point is drawn on a curved path (round the body's axis and out towards the lens) to a place on the figure of filaments
//                             (act/figure2.js's own form: its trunk's 38 twisted bundles, its arms, its head's meridians: the same formulas, so the points arrive ON
//                             lines), the chest's first, the head's and the hands' last; once there it runs ALONG its line away from the core and goes out in the line's light;
//                          4. GOLD FROM THE CORE OUTWARD: a point turns gold when a front that leaves the core (h GOLD0, 0.16 frames a metre), or when it has flown most of its way reaches its place on the figure.
//   A CELL OF THE ROOM     lifts off towards the lens in its own colour, drifts up and a little outward, turns to an ember and goes out (5 to 10 frames). Two in five go out at once.
// Closed-form in the vertex shader (no CPU loop); the sub-frames blur it truly. Premultiplied: a cell is opaque while it is a cell and pure light once it is a point.
import * as THREE from 'three';
import { LATE } from '../../late.js';
import { MAN_O, MAN_SH } from './score.js';
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
import { FORM, FIG_YAW } from './figure2.js';      // v11 owner10 holotrans2: THE FIGURE'S OWN FORM (it was a copy of its tables, stale after holofigC's second round)
const { TORA, ARMP, HEADP } = FORM, HT = FORM.headTop, NB = FORM.bundles, TWI = FORM.twist, Y0 = TORA[0][0], Y1 = TORA[TORA.length - 1][0], AEND = ARMP[ARMP.length - 1][0];
const f = v => v.toFixed(3), chain = (T, k, x) => { let s = `float w = ${f(T[0][k])};`; for (let i = 1; i < T.length; i++) s += ` w = mix(w, ${f(T[i][k])}, smoothstep(${f(T[i - 1][0])}, ${f(T[i][0])}, ${x}));`; return s + ' return w;'; };
/** the timing (h, the hologram's frames): the stream begins at STREAM0 (the chest) .. STREAM0 + STREAM_D (the furthest), takes STREAM_T frames; the gold front leaves the core at GOLD0 */
export const LIFT = { STREAM0: 110, STREAM_D: 4, STREAM_T: 9, GOLD0: 110, GOLD_V: 0.16, SLIDE: 26 };      /* v11 holobody3: NO BLUE STAGE: a point leaves for the figure as soon as it is off the board and is gold within two frames (round 2 had STREAM0 126, STREAM_D 3, STREAM_T 4.5, GOLD0 128.5: `holo.noBlue=0` puts them back) */
export function createLift(P, GLSL, { cells = 400, level = 1 } = {}) { const { HOLO, K } = P, NOB = (K.noBlue ?? 1) ? 1 : 0, LT = NOB ? LIFT : { ...LIFT, STREAM0: 126, STREAM_D: 3, STREAM_T: 4.5, GOLD0: 128.5 } /* v11 holobody3 */, nx = cells, ny = Math.round(cells * HOLO.H / HOLO.W), n1 = nx * ny, COPIES = 4 /* v11 owner10 holotrans2: (3) */, count = n1 * COPIES, R = rng(90211), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  const uv = new Float32Array(count * 2), s = new Float32Array(count * 4), jt = new Float32Array(count * 3);
  for (let c = 0, i = 0; c < COPIES; c++) for (let j = 0; j < ny; j++) for (let x = 0; x < nx; x++, i++) { uv[2 * i] = (x + 0.5) / nx; uv[2 * i + 1] = (j + 0.5) / ny; for (let k = 0; k < 4; k++) s[4 * i + k] = R();
    jt[3 * i] = c ? R() - 0.5 : 0; jt[3 * i + 1] = c ? R() - 0.5 : 0; jt[3 * i + 2] = c; }
  g.setAttribute('aUv', new THREE.InstancedBufferAttribute(uv, 2)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.setAttribute('aJ', new THREE.InstancedBufferAttribute(jt, 3)); g.instanceCount = count;
  const U = { ...P.U, uLateRes: LATE.uniforms.uLateRes, uMoteOut: { value: 0 }, uMoteLevel: { value: level * (K.liftLevel ?? 1) }, uLO: { value: new THREE.Vector3(...MAN_O) }, uLN: { value: new THREE.Vector3(...HOLO.N) },
    uLYaw: FIG_YAW /* v11 holobody2: the gold figure's turn about its own vertical: the stream lands on the turned figure */, uLT: { value: new THREE.Vector4(LT.STREAM0 / 24, LT.STREAM_D / 24, LT.STREAM_T / 24, LT.GOLD0 / 24) } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, depthTest: true, depthWrite: false, transparent: true, fog: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`${GLSL}
      attribute vec2 aUv; attribute vec4 aS; attribute vec3 aJ; uniform vec2 uLateRes; uniform float uMoteOut, uMoteLevel; uniform vec3 uLO, uLN; uniform vec4 uLT; uniform float uLYaw; varying vec4 vCol; varying vec3 vQ;
      const vec3 L_CORE = vec3(${FORM.CORE.map(f).join(', ')}), L_SH = vec3(${MAN_SH.map(v => f(Math.abs(v) * Math.sign(v || 1))).join(', ')});
      float lTorW(float y) { ${chain(TORA, 1, 'y')} } float lTorD(float y) { ${chain(TORA, 2, 'y')} } float lArmR(float s) { ${chain(ARMP, 1, 's')} }
      float lHeadR(float y) { if (y > ${f(HT.y0)}) { float q = (y - ${f(HT.y0)}) / ${f(HT.ry)}; return ${f(HT.r)} * sqrt(max(0.0, 1.0 - q * q)); } ${chain(HEADP, 1, 'y').replace(' return w;', '')} return w * (${f(HT.neckRamp[0])} + ${f(HT.neckRamp[1])} * smoothstep(-10.6, -8.1, y)); }
      vec3 lWorld(vec3 p) { float yc = cos(uLYaw), ys = sin(uLYaw); p = vec3(yc * p.x + ys * p.z, p.y, -ys * p.x + yc * p.z); /* v11 holobody2 */ return uLO + uHoloR * p.x + vec3(0.0, p.y, 0.0) + uLN * p.z; }
      void main() { vCol = vec4(0.0); vQ = vec3(position.xy, 0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        float T = uActT, age = T - actDepC(aUv); if (age < 0.0) return;
        vec2 md = holoMDraw(aUv); bool spk = md.x > 0.5; if (aJ.z > 0.5 && !spk) return;
        vec3 raw = textureLod(tHoloC, aUv, 2.0).rgb * 1.06, nrm = uLN, up = vec3(0.0, 1.0, 0.0), col = raw, Pw; float L = dot(raw, vec3(0.2126, 0.7152, 0.0722)), cell = uHoloSize.x / uActM.w, fl = exp(-age * age / 0.0030);
        float k, light, opq, size, tw = 0.55 + 1.3 * pow(max(0.0, sin(T * (18.0 + 30.0 * aS.z) + 6.283 * aS.w)), 4.0);
        if (spk) { /* THE SPEAKER'S OWN */
          float rise = actRiseOf(age), k0 = smoothstep(0.03, 0.13, age); if (aJ.z > 0.5 && k0 <= 0.0) return;
          vec2 uvj = aUv + aJ.xy / actCells(), d = (uvj - uHoloFace.xy) * uHoloSize;
          vec3 G = holoPoint(uvj, md.y * rise + 0.45 * rise + 1.2 * k0 + (aS.x - 0.5) * 1.8 * k0 * step(0.5, aJ.z));      /* the ghost's place: on its own ray, out with the relief */
          /* when it goes: the chest first */
          float dcp = clamp(length(d - vec2(0.0, -21.0)) / 32.0, 0.0, 1.0), t0 = ${NOB ? 'max(uLT.x + uLT.y * dcp, T - age + 0.06)' : 'uLT.x + uLT.y * dcp'} /* v11 holobody3: (never before the cell has left the board) */ + 0.045 * aS.y, dur = uLT.z * (0.8 + 0.4 * aS.w), sT = (T - t0) / dur, sc = clamp(sT, 0.0, 1.0), e = mix(sc * sc * (3.0 - 2.0 * sc), 1.0 - (1.0 - sc) * (1.0 - sc), 0.6), arc = sin(3.14159 * sc);
          float after = max(0.0, T - t0 - dur), slide = ${f(LIFT.SLIDE)} * (after + dur * max(0.0, sc - 0.75));
          /* where on the figure: its own bundles */
          float live = 1.0, isHead = 0.0, bi = floor(aS.z * ${f(NB.trunk)}), fam = mod(bi, 2.0) * 2.0 - 1.0; vec3 tl;
          if (d.y < -13.0 && (abs(d.x) > 11.5 || aS.w < 0.16)) { float sg = d.x > 0.0 ? 1.0 : -1.0, sA = clamp((-13.0 - d.y) * 1.15, ${f(FORM.armFrom)}, ${f(AEND - 1)}) + slide; float r = lArmR(min(sA, ${f(AEND)})), a = 6.2832 * mod(bi, ${f(NB.arm)}) / ${f(NB.arm)} + ${f(TWI.arm)} * fam * sA / ${f(AEND)} + 0.2 * (aS.x - 0.5);
            tl = vec3(sg * abs(L_SH.x) + r * cos(a), L_SH.y - sA, L_SH.z + r * sin(a)); if (sA > ${f(AEND + 0.5)}) live = 0.0; }
          else if (d.y > -9.5) { float yT = ${f(HT.y0 + HT.ry - 0.02)}, y = clamp(d.y, -10.4, 7.0) + 0.5 * slide, r = lHeadR(min(y, yT)), a = 6.2832 * mod(bi, ${f(NB.head)}) / ${f(NB.head)} + ${f(TWI.head)} * fam * (y + 2.0) / 9.0 + 0.10 * (aS.x - 0.5); tl = vec3(${f(HT.xScale)} * r * cos(a), min(y, yT), r * sin(a)); isHead = 1.0; }
          else { float y0 = clamp(d.y, ${f(Y0 + 1)}, -9.5), y = clamp(y0 + (y0 > -21.0 ? 1.0 : -1.0) * slide, ${f(Y0)}, ${f(Y1)}), a = 6.2832 * (bi + 0.4) / ${f(NB.trunk)} + ${f(TWI.trunk * 0.9)} * fam * (y + 21.0) / 24.0 + 0.05 * (aS.x - 0.5); tl = vec3(lTorW(y) * cos(a), y, lTorD(y) * sin(a) - 1.0); }
          vec3 Tw = lWorld(tl), cw = lWorld(L_CORE), ax = Tw - cw, tng = normalize(cross(up, ax) + nrm * 1e-3);
          float arcK = 1.0 - 0.7 * isHead;      /* v11 owner10 holotrans2: (the head's points keep close: they stood as a loose blue cloud beside it) */
          Pw = mix(G, Tw, e) + (tng * arc * fam * (2.5 + 5.5 * aS.x) + nrm * arc * (1.0 + 4.5 * aS.y) + up * arc * (aS.w - 0.35) * 4.0) * arcK;
          k = k0; opq = aJ.z > 0.5 ? 0.0 : 1.0 - smoothstep(0.04, 0.15, age); size = cell * mix(1.0, mix(0.40, 0.68, aS.y), k0) * (1.0 - 0.35 * e);
          float gone = 1.0 - smoothstep(0.02, 0.16, after); light = mix(1.0, 1.7 * tw * (1.0 + 1.0 * arc), k0) * gone * live; if (aJ.z > 0.5) light *= k0;
          /* its own colour, then cold blue-white by its own luminance, then gold from the core outward */
          vec3 cold = mix(vec3(0.26, 0.55, 1.0), vec3(0.82, 0.93, 1.0), smoothstep(0.25, 0.85, L)) * (0.22 + 1.35 * L);
          col = mix(raw, cold, smoothstep(0.09, 0.22, age)); ${NOB ? 'col = mix(raw, mix(vec3(1.0, 0.46, 0.08), vec3(1.0, 0.72, 0.32), 0.25 + 0.6 * aS.x) * (0.28 + 0.6 * L), smoothstep(0.02, 0.10, age)); light *= mix(0.55, 1.0, smoothstep(0.0, 0.5, sc));' : ''} /* v11 holobody3: the picture's colour goes straight to gold: never blue, never white */
          float tg = uLT.w + ${f(LIFT.GOLD_V / 24)} * length(tl - L_CORE), gk = max(smoothstep(tg, tg + 0.07, T), smoothstep(mix(0.45, 0.15, isHead), mix(0.90, 0.55, isHead), sc)), gx = (T - tg - 0.03) / 0.04;
          col = mix(col, mix(vec3(1.0, 0.52, 0.10), vec3(1.0, 0.84, 0.50), 0.25 + 0.6 * aS.x) * (0.55 + 0.9 * L), gk) + vec3(1.0, 0.80, 0.48) * 0.7 * exp(-gx * gx) * k0;
        } else { /* THE ROOM'S: up and out, an ember */
          float dur = 0.26 + 0.30 * aS.y, sT = age / dur; if (sT >= 1.0) return; float keep = step(aS.x, 0.45), e = 1.0 - (1.0 - sT) * (1.0 - sT);
          vec2 dd = (aUv - uHoloFace.xy) * uHoloSize, away = dd / (length(dd) + 1.0);
          Pw = holoPlane(aUv) + nrm * (1.0 + 9.0 * aS.z) * e + up * ((4.0 + 17.0 * aS.w) * sT * sT + away.y * 2.0 * e) + uHoloR * (away.x * 3.0 * e * aS.x + sin(T * 5.0 + 20.0 * aS.w) * 1.2 * sT);
          k = smoothstep(0.0, 0.2, sT); opq = 1.0 - smoothstep(0.0, 0.15, sT); size = cell * mix(1.0, mix(0.34, 0.60, aS.z), k);
          col = mix(raw, vec3(1.0, 0.50, 0.14) * (0.60 + 1.2 * L), smoothstep(0.25, 0.65, sT)); light = mix(1.0, (0.6 + 1.9 * tw) * keep, k) * (1.0 - smoothstep(0.60, 1.0, sT));      /* v11 owner10 holotrans2: stronger embers */
        }
        col = col * (1.0 + ${NOB ? '0.4' : '1.2'} * fl) + ${NOB ? 'vec3(1.0, 0.62, 0.22)' : 'vec3(0.30, 0.58, 1.0)'} /* v11 holobody3 */ * 0.12 * fl;
        /* the quad: in the screen's plane while it is a cell, turned to the lens when it is a point; never under 0.7 of a pixel (its light is then scaled to what it covers) */
        vec4 vc = modelViewMatrix * vec4(Pw, 1.0); if (-vc.z < 0.3) return; float px = 0.5 * (uLateRes.y > 8.0 ? uLateRes.y : 720.0) * projectionMatrix[1][1] / -vc.z, half0 = 0.5 * size, rpx = half0 * px, r = max(rpx, 0.7), gain = mix(1.0, min(1.0, rpx * rpx / (r * r)), k);
        float halfW = mix(half0 * 1.02, r / px, k); vec3 ex = mat3(modelViewMatrix) * uHoloR, ey = mat3(modelViewMatrix) * up;
        vec3 off = mix(ex * position.x + ey * position.y, vec3(position.xy, 0.0), k) * halfW; gl_Position = projectionMatrix * vec4(vc.xyz + off, 1.0);
        vQ = vec3(position.xy, k); vCol = vec4(col * uHoloGain * light * gain * uMoteLevel, opq); }`,
    fragmentShader: /* glsl */`varying vec4 vCol; varying vec3 vQ;
      void main() { float d = length(vQ.xy), disc = exp(-3.2 * d * d) * (1.0 - smoothstep(0.85, 1.0, d)) * 1.5, sq = 1.0 - 0.55 * smoothstep(0.60, 1.0, max(abs(vQ.x), abs(vQ.y)));
        float sh = mix(sq, disc, vQ.z), a = vCol.a * mix(1.0, 0.0, vQ.z); if (sh * max(max(vCol.r, vCol.g), vCol.b) < 0.002 && a < 0.004) discard;
        gl_FragColor = vec4(vCol.rgb * sh, a);
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.name = 'holo-act-lift';
  return { mesh, U, count }; }
