// act/motes.js (v11 holo act; THE ACT BUILDER'S FILE; NEW IN ROUND 3). THE MORPH: THE SCREEN'S OWN PIXELS LIFT OFF AND GATHER INTO HIM.
// (the director, 1 Dec 06:45: "his picture must push out of the screen's plane: the screen's own pixels lifting off as motes and gathering into the figure in front of
//  it"; the critics: "no black frame, no fade-up, no frame where he is dimmer than on the flat board ... head first never last ... no frame without a face".)
// One instanced quad for EVERY CELL of the screen (GLSL actCell: 400 x 225 cells of 0.28 m). Until its instant (actDepAt: a wave from the face outwards) a cell is
// act/board.js's and its mote is not drawn. At its instant the mote IS the cell: the same square, in the plane, of the cell's own colour, lit up. Then:
//   A CELL OF THE SPEAKER (the strip's matte) stays ON HIS OWN RAY and rides the relief out of the plane as it grows (holoPoint(uv, relief x rise)): for the first
//     frames these squares ARE his picture, pushed out of the screen into depth, the head first; they shrink to points of light as the figure's own light comes up under
//     them, and stay on him as a fine glitter until `out` thins them (h 140 .. 158);
//   A CELL OF THE ROOM flies to him: it leaves the plane towards the lens on an arc (4 .. 20 m out), curls about its own way and lands on a point of his body, where
//     it goes out in his light. Half a second to nine tenths, each. The room is given to him.
// Closed-form in the vertex shader from the cell's instant (no CPU loop, no allocation in update); the sub-frames blur it truly. Drawn in the scene (before the haze):
// premultiplied, so a cell is opaque while it is a cell and pure light once it is a mote. Tested against depth (the figure hides the motes behind it).
import * as THREE from 'three';
import { LATE } from '../../late.js';
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export { createLift as createMotes } from './lift.js';      // v11 owner10 holotrans: THE LIFT IS act/lift.js NOW (the same call and fields); the old one stays below, unused
function createMotesOld(P, GLSL, { cells = 400, level = 1 } = {}) {      // v11 owner10 holotrans: (was `export function createMotes`) const { HOLO, K } = P, nx = cells, ny = Math.round(cells * HOLO.H / HOLO.W), count = nx * ny, R = rng(90211), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  const uv = new Float32Array(count * 2), s = new Float32Array(count * 4);
  for (let j = 0, i = 0; j < ny; j++) for (let x = 0; x < nx; x++, i++) { uv[2 * i] = (x + 0.5) / nx; uv[2 * i + 1] = (j + 0.5) / ny; for (let k = 0; k < 4; k++) s[4 * i + k] = R(); }
  g.setAttribute('aUv', new THREE.InstancedBufferAttribute(uv, 2)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = count;
  const U = { ...P.U, uLateRes: LATE.uniforms.uLateRes, uMoteOut: { value: 0 }, uMoteLevel: { value: level }, uBoardRoom: { value: K.boardRoom ?? 0.26 }, uBoardKey: { value: K.boardKey ?? 1.18 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, depthTest: true, depthWrite: false, transparent: true, fog: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`${GLSL}
      attribute vec2 aUv; attribute vec4 aS; uniform vec2 uLateRes; uniform float uMoteOut, uMoteLevel, uBoardRoom, uBoardKey; varying vec4 vCol; varying vec3 vQ;
      vec3 motePicture(vec2 uv) { vec3 raw = textureLod(tHoloC, uv, 2.0).rgb; vec4 st = texture2D(tHoloD, uv); float m = max(st.r, st.b), sp = smoothstep(0.25, 0.75, m), L = dot(raw, vec3(0.2126, 0.7152, 0.0722));
        vec3 room = mix(vec3(L), raw, 0.55) * vec3(0.74, 0.90, 1.22) * uBoardRoom * (0.55 + 0.9 * L), spk = raw * mix(vec3(1.0), vec3(0.95, 1.0, 1.07), 0.6) * uBoardKey;
        return actBoardColourOf(mix(mix(room, spk, sp), raw * 1.06, 1.0 /* v11 holo5: (THE BOARD IS A NORMAL SCREEN: the clip's own picture, room and all, not graded to the city) */), m); }
      void main() { vCol = vec4(0.0); vQ = vec3(position.xy, 0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (uActPre <= 0.0) return;
        float age = uActT - actDepC(aUv); if (age < 0.0) return;
        vec2 md = holoMDraw(aUv); vec3 nrm = normalize(uHoloE - uHoloC), up = vec3(0.0, 1.0, 0.0), col = motePicture(aUv), Pw; float cell = uHoloSize.x / uActM.w, fl = exp(-age * age / 0.0030);
        float k, light, opq, size;      /* k: 0 a cell of the screen .. 1 a mote */
        if (md.x > 0.5) { /* THE SPEAKER'S OWN: on his ray, out of the plane with the relief */
          float rise = actRiseOf(age); Pw = holoPoint(aUv, md.y * rise + 0.45 * rise);
          k = smoothstep(0.16, 0.62, rise); opq = 1.0 - smoothstep(0.10, 0.50, rise);
          float tw = 0.35 + 1.9 * pow(max(0.0, sin(uActT * (4.0 + 9.0 * aS.z) + 6.283 * aS.w)), 6.0), keep = smoothstep(uMoteOut - 0.12, uMoteOut, 1.0 - aS.x * 0.999);
          size = cell * mix(1.0, mix(0.20, 0.36, aS.y), k); light = mix(1.0, 0.9 * tw * step(aS.y, 0.55), k) * keep; if (uMoteOut >= 1.0) light = 0.0;
          col = mix(col, max(col, actHue(0.85) * 0.8), 0.6 * k);
        } else { /* THE ROOM'S: to him */
          float dur = 0.15 + 0.10 * aS.y /* v11 holo5: (was 0.50 + 0.40: the whole lift is 12 frames) */, sT = age / dur; if (sT >= 1.0) return;
          vec2 tg = vec2(0.42 + 0.30 * aS.z, 0.05 + 0.80 * aS.w); vec2 mt = holoMDraw(tg);
          if (mt.x < 0.5) { tg = vec2(0.42 + 0.30 * fract(aS.z * 7.13 + 0.31), 0.05 + 0.80 * fract(aS.w * 5.71 + 0.17)); mt = holoMDraw(tg); }
          if (mt.x < 0.5) { tg = vec2(0.42 + 0.30 * fract(aS.z * 13.7 + 0.63), 0.05 + 0.80 * fract(aS.w * 11.3 + 0.71)); mt = holoMDraw(tg); }
          if (mt.x < 0.5) { tg = ACT_CHEST + (vec2(aS.z, aS.w) - 0.5) * vec2(0.05, 0.16); mt = holoMDraw(tg); }
          float riseT = actRiseOf(uActT - actDepAt(tg)); vec3 A = holoPlane(aUv), B = holoPoint(tg, max(mt.y, 0.0) * riseT + 0.8), d = B - A; float dl = length(d);
          float e = mix(sT * sT * (3.0 - 2.0 * sT), sT * sT, 0.45), arc = sin(3.14159 * sT); vec3 side = normalize(cross(nrm, d) + vec3(0.0, 1e-3, 0.0));
          Pw = mix(A, B, e) + nrm * arc * mix(4.0, 20.0, aS.x) * clamp(dl / 40.0, 0.25, 1.0) + side * arc * (aS.y - 0.5) * 2.0 * mix(3.0, 13.0, aS.z) + up * arc * (aS.w - 0.4) * 5.0;
          k = smoothstep(0.0, 0.14, sT); opq = 1.0 - smoothstep(0.0, 0.10, sT); size = cell * mix(1.0, mix(0.30, 0.50, aS.x), k);
          light = mix(1.0, 1.0 + 1.4 * arc, k) * (1.0 - smoothstep(0.80, 1.0, sT)); col = mix(col, actHue(clamp(0.35 + 0.5 * aS.z, 0.0, 1.0)) * 0.55 + col * 0.6, 0.7 * k); col = mix(col, actGoldHue(0.7) * 0.8, smoothstep(0.3, 0.9, sT)); /* v11 holo5: (the room's cells turn gold on their way) */
        }
        col = col * (1.0 + 1.5 * fl) + actHue(0.7) * 0.22 * fl;
        /* the quad: in the screen's plane while it is a cell, turned to the lens when it is a mote; never under 0.7 of a pixel (its light is then scaled to what it covers) */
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
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.name = 'holo-act-motes';
  return { mesh, U, count }; }

void createMotesOld;
