// act/trail.js (v11 holoflight, 1 Dec 2026; REWRITTEN v11 holoflight2, 18:40). THE RAY FROM THE HAND TO HIS WINDOW.
// (the owner, 18:30: "I like the golden ray, but the arm should probably disappear after the golden ray appears ... Only his hand is special because it has the light, and the camera should follow that
//  light angle without diverging from it and go straight into the room.")
// After the burst everything of the figure is gone but the pointing hand (figure2.js mBurst). Then, in the late pass, on the act's own clock (nothing is drawn before h RAY0 or outside the hologram's scene):
//   1. THE RAY: from the index fingertip (score.js onArm(ARM_LEN)) one thin golden ray shoots to HERO_WINDOW over six frames from h 236 and STANDS: a bright steady core and a soft glow round it.
//      Two true strips that face the lens. The lens rides it (score.js rayAt, 0.25 m over it): it is a line that converges ahead, a little under the frame's middle.
//   2. THE WINDOW answers when the ray arrives (h 242): a hot slit, a bloom on the wall round it, a thin flare; it grows over the ride. The only warm light in the dark city.
//   3. NOTHING ELSE: from here the burst's embers (gold.js uGoldLevel) go to holo.flightGold (0) over h 234 .. 240, and the figure's rain and the arm's glow (figure2.js uRL, uGL.y, set every frame
//      before this hook runs) go out with the hand over h 244 .. 254. Those files are not edited for this.
// (round one's LANE along the arm is gone with the arm.)
// Mounted by ONE line in ../act.js (`v11 holoflight`); it hooks board.update (called every sub-frame with the score). It draws at renderOrder 7: AFTER light.js's dusk pass and mast.js's surge-dark pass (4.9).
// Knobs (K = holo.*): trail (0 = none of this), trailThread (the ray, x), trailGlow (the window, x), flightGold (0), flightRain (0).
import * as THREE from 'three';
import { LATE } from '../../late.js';
import { BEAT, ARM, ARM_LEN, HERO_WINDOW } from './score.js';
import { windowMaterial } from './window.js';      // v11 holoentry

const cl = x => Math.min(1, Math.max(0, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); }, lin = (h, a, b) => cl((h - a) / (b - a));
export const RAY0 = 262, RAY1 = 280 /* v11 holoflight4: THE RAY IS BUILT FROM THE FINGER in the pause, seen from the side: its head travels to the window over 18 frames of h (13 screen frames) (were 236, 242) */;      /* the ray leaves the fingertip, and reaches the window (h) */
export function createTrail(P, { gold = null, board = null, late = null, man = null } = {}) { const K = P.K || {}; if (K.trail === 0 || !late) return null;
  const d = ARM.dir, SEG = 64, nV = 2 * (SEG + 1) * 2, aA = new Float32Array(nV * 3), idx = []; let v = 0;
  for (let l = 0; l < 2; l++) { for (let s = 0; s <= SEG; s++) for (const side of [-1, 1]) { aA.set([s / SEG, side, l], v * 3); v++; }
    const b = l * (SEG + 1) * 2; for (let s = 0; s < SEG; s++) { const i = b + s * 2; idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nV * 3), 3)); g.setAttribute('aA', new THREE.BufferAttribute(aA, 3)); g.setIndex(idx);
  const blend = { side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const tip = [0, 1, 2].map(i => ARM.sh[i] + d[i] * ARM_LEN);
  const U = { ...LATE.uniforms, uTrTip: { value: new THREE.Vector3(...tip) }, uTrD: { value: new THREE.Vector3(...d) }, uTrR: { value: new THREE.Vector3(0, ARM.toWin - ARM_LEN + 4.0 /* v11 holoflight3: the beam goes on 4 m into the room (the wall hides it from outside: its depth test); was 0.35 m short of the window */, 0) } /* [how far the ray has got 0 .. 1, its length (m), its level] */ };
  const mat = new THREE.ShaderMaterial({ uniforms: U, ...blend,
    vertexShader: /* glsl */`attribute vec3 aA; uniform vec2 uLateRes; uniform vec3 uTrTip, uTrD, uTrR; varying vec3 vCol; varying float vY;
      void main() { float u = aA.x, side = aA.y, soft = aA.z; vCol = vec3(0.0); vY = side; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (uTrR.z <= 0.0 || uTrR.x <= 0.0) return;
        /* the pieces are finer near the lens end of a long line: u is spread so that the far half is not starved either */
        float s = (uTrR.y - 4.35) * uTrR.x * u * u + (uTrR.x >= 0.999 ? 4.35 * u * u : 0.0);      /* v11 holoflight4: while it grows its head stops AT the window (the 4.35 m inside the room come when it has struck) */      /* v11 holoflight3: (u squared: the pieces are short at the fingertip, where the lens now starts) */ vec3 ax = normalize(mat3(modelMatrix) * uTrD), p = (modelMatrix * vec4(uTrTip + uTrD * s, 1.0)).xyz, toP = p - cameraPosition, w = cross(ax, toP); float wl = length(w); w = wl > 1e-5 ? w / wl : vec3(0.0, 1.0, 0.0);
        vec4 hc = projectionMatrix * viewMatrix * vec4(p, 1.0); float dist = max(length(toP), 0.3);
        /* width: the core 0.05 m (never under 1.5 px, never over 0.7 % of the frame's height), the glow 0.45 m (never under 7 px, never over 6 %) */
        float wm = soft > 0.5 ? 0.45 : 0.05, ppm = 0.5 * uLateRes.y * projectionMatrix[1][1] / dist, px = wm * ppm, r = soft > 0.5 ? clamp(px, 7.0, 0.06 * uLateRes.y) : clamp(px, 1.5, 0.007 * uLateRes.y);
        p += w * side * (r / ppm) * 2.2; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        /* the ray's head is a little hotter while it shoots out; it starts softly at the fingertip */
        float head = 1.0 + 7.0 * (1.0 - step(0.999, uTrR.x)) * smoothstep(0.93, 1.0, u) /* v11 holoflight4: a bright head with the line drawn behind it (was 2.0 from 0.85) */, root = smoothstep(0.0, 0.03, u);
        vec3 col = soft > 0.5 ? vec3(1.0, 0.52, 0.12) * 0.55 : vec3(1.0, 0.80, 0.42) * 6.5;
        vCol = col * head * root * uTrR.z * smoothstep(0.5, 2.5, hc.w); }`,
    fragmentShader: /* glsl */`uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj; uniform vec4 uLateHaze; varying vec3 vCol; varying float vY;
      float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
      void main() { float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = lateLin(gl_FragCoord.z); if (zf > zs + 0.05) discard;
        float y = vY * 2.2, c = exp(-1.6 * y * y); if (c < 0.004) discard; gl_FragColor = vec4(vCol * c * uLateHaze.w, 0.0); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.name = 'holo-act-trail'; mesh.renderOrder = 7; mesh.visible = false;
  /* THE WINDOW'S GLOW: a plane 0.3 m before the wall's face (z 76, it looks to -z), 30 m across; no depth test (it is light in the air; nothing stands between the lens and it on the ride) */
  const GU = { uLateHaze: LATE.uniforms.uLateHaze, uTrG: { value: 0 } };
  GU.uWin = { value: new THREE.Vector3(1, K.trailRoom ?? 1, 1) }; const glow = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), windowMaterial(GU));      // v11 holoentry: the window card is act/window.js's (the room through the bars when the lens is near; the old flat card is in patches)
  glow.position.set(HERO_WINDOW[0], HERO_WINDOW[1], HERO_WINDOW[2] - 0.045) /* v11 holoflight3: at the pane (map.js HERO.paneZ 75.965); was 0.3 m before the wall */; glow.rotation.y = Math.PI; glow.frustumCulled = false; glow.name = 'holo-act-trail-window'; glow.renderOrder = 7; glow.visible = false;
  late.add(mesh); late.add(glow);
  const gold0 = gold && gold.U && gold.U.uGoldLevel ? gold.U.uGoldLevel.value : 1, fg = K.flightGold ?? 0, fr = K.flightRain ?? 0, gk = K.trailGlow ?? 1, rk = K.trailThread ?? 1, B = BEAT;
  const update = h => { const vis = h >= RAY0 && h <= B.end + 90; mesh.visible = vis && rk > 0; glow.visible = vis && gk > 0;
    U.uTrR.value.x = lin(h, RAY0, RAY1); const out = 1;      /* v11 holoflight3: (the beam stays to the last frame: it faded h 368 .. 382) */      /* the last frames of the way in (intro B's u 822 .. 832): the ray and the glow go, his real window is there */
    U.uTrR.value.z = rk * (0.7 + 0.3 * sm(lin(h, RAY1, RAY1 + 8))) * out;
    GU.uTrG.value = gk * sm(lin(h, RAY1 - 1, RAY1 + 5)) * (0.45 + 0.55 * sm(lin(h, 262, 318)));      /* v11 holoflight3: (the window stays warm to the insert's last frame: it faded h 368 .. 382) */
    if (gold && gold.U && gold.U.uGoldLevel) gold.U.uGoldLevel.value = gold0 * (1 - (1 - fg) * sm(lin(h, 234, 240)));
    /* the figure's rain and the arm's glow go out with the hand (figure2.js sets them every frame before this hook runs; they are scaled here, the file is not edited for it) */
    const k = 1 - (1 - fr) * sm(lin(h, 234, 240)) /* v11 holoflight4: no gold rain and no arm glow in the pause (was 244 .. 254) */, rn = man && man.rain && man.rain.material && man.rain.material.uniforms.uRL, gl = man && man.glow && man.glow.material && man.glow.material.uniforms.uGL;
    if (rn) rn.value.multiplyScalar(k); if (gl) gl.value.y *= k; };
  if (board && typeof board.update === 'function') { const bu = board.update.bind(board); board.update = (sc, S) => { bu(sc, S); update(sc && typeof sc.h === 'number' ? sc.h : 0); }; }
  console.log(`[holo] act/trail: the ray from the fingertip to his window (h ${RAY0} .. ${RAY1}), the window's glow; the embers at ${fg} from h 240, the figure's rain and arm glow at ${fr} from h 254 (holo.trail=0 takes it out)`);
  return { mesh, glow, U, GU, update }; }
