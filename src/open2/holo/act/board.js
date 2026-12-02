// act/board.js (v11 holo act; THE ACT BUILDER'S FILE). THE BOARD: the flat beat's screen, a sheet of LIGHT 112 x 63 m in the picture plane (nothing of steel stands
// there: the lens flies through that plane later). While it is flat it shows the WHOLE clip frame at relief zero, opaque: the picture is exact and hides the city.
// ROUND 3 (the act, 1 Dec 07:00; the director: "the morph as the screen's own pixels lifting off and gathering into him (no black rectangle, no grey ghost)"):
//   1. THE PICTURE IS GRADED TO THE CITY for the whole flat beat (`holo.boardRoom`, 0.26: the room behind the speaker at a quarter and cooled; `holo.boardKey`, 1.18: the
//      speaker keyed up): the speaker is the picture, the room stops shouting "webcam". The mapping is not cropped: he sits exactly where the figure will stand.
//   2. Before the morph the room drains to a deep violet and the speaker turns to the hologram's light and gets BRIGHTER (S.act.dim / drain: GLSL actBoardColourOf).
//   3. THE CELLS LEAVE. The screen is a grid of cells (0.28 m: GLSL actCell). A cell is drawn here until its instant (actDepAt: a wave from the face outwards); in the last
//      tenth of a second before it the cell shows as ONE LED of its own colour and lights up; then it is NOT DRAWN any more: act/motes.js has it. No dark sheet is left
//      behind and nothing fades as a rectangle: the screen is given up cell by cell, and what is behind it is seen through the holes.
// Its edge is a hair of light (15 cm), nothing else: no ticks, no frame (the steel round it is the mast's).
// THE SPILL (a second mesh, late, added after the haze): the screen's own light in the wet air round its edge, in the picture's mean colour: it is a thing of light
// in the city, and the haze knows it. Nothing of it lies over the picture.
import * as THREE from 'three';
export function createBoard(P, GLSL) { const { HOLO, plan, K } = P, U = { ...P.U, uBoardRoom: { value: K.boardRoom ?? 0.26 }, uBoardKey: { value: K.boardKey ?? 1.18 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: false, depthWrite: true, depthTest: true, fog: false, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`${GLSL} varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(holoPoint(uv, 0.0), 1.0); }`,
    fragmentShader: /* glsl */`#define HOLO_FRAGMENT
      ${GLSL} uniform float uBoardRoom, uBoardKey; varying vec2 vUv;
      /* the picture as the city's screen shows it: the room down and cool, the speaker keyed (B of the strip = the speaker's own matte in the footage) */
      vec3 boardPicture(vec2 uv, float bias) { vec3 raw = texture2D(tHoloC, uv, bias).rgb; vec4 st = texture2D(tHoloD, uv); float m = max(st.r, st.b) /* (R the figure's place, B the clip's own limbs: together the speaker) */, sp = smoothstep(0.25, 0.75, m), L = dot(raw, vec3(0.2126, 0.7152, 0.0722));
        vec3 room = mix(vec3(L), raw, 0.55) * vec3(0.74, 0.90, 1.22) * uBoardRoom * (0.55 + 0.9 * L), spk = raw * mix(vec3(1.0), vec3(0.95, 1.0, 1.07), 0.6) * uBoardKey;
        return actBoardColourOf(mix(mix(room, spk, sp), raw * 1.06, 1.0 /* v11 holo5: (THE BOARD IS A NORMAL SCREEN: the clip's own picture, room and all, not graded to the city) */), m); }
      void main() { vec2 cc = actCell(vUv); float dt = uActPre > 0.0 ? actDepC(cc) - uActT : -1.0; if (dt <= 0.0) discard;
        /* a cell about to leave: one LED of its own colour, lit up */
        float led = 1.0 - smoothstep(0.0, 0.11, dt), fl = exp(-dt * dt / 0.0030);
        vec3 c = mix(boardPicture(vUv, 0.0), boardPicture(cc, 2.0), led) * (1.0 + 1.5 * fl) + actHue(0.7) * 0.22 * fl;
        vec2 f = fract(vUv * actCells()) - 0.5; c *= 1.0 - 0.55 * led * smoothstep(0.30, 0.50, max(abs(f.x), abs(f.y)));
        vec2 e = min(vUv, 1.0 - vUv) * uHoloSize; float ed = min(e.x, e.y), edge = 1.0 - smoothstep(0.05, 0.16, ed);
        gl_FragColor = vec4(mix(c * uHoloGain, vec3(0.50, 0.74, 1.0) * 0.9, edge), 1.0);
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 8, 8), mat); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.name = 'holo-act-board';
  /* THE SPILL: 1.36 x the picture, in the picture's plane, late */
  const SP = 1.36, spill = new THREE.Mesh(new THREE.PlaneGeometry(HOLO.W * SP, HOLO.H * SP), P.lateMaterial({ color: [0, 0, 0], soft: 2.0, uniforms: { uSpillHalf: { value: new THREE.Vector2(HOLO.W / 2, HOLO.H / 2) }, uSpillK: { value: SP } },
    body: /* glsl */`uniform vec2 uSpillHalf; uniform float uSpillK;
      float lateShape() { vec2 p = (vUv - 0.5) * 2.0 * uSpillHalf * uSpillK, q = max(abs(p) - uSpillHalf, 0.0); float d = length(q); if (d <= 0.0) return 0.0;
        vec2 f = 1.0 - smoothstep(0.82, 1.0, abs(vUv - 0.5) * 2.0); return (0.22 * exp(-d / 1.8) + 0.30 * exp(-d / 7.0)) * f.x * f.y * smoothstep(0.0, 0.5, d); }` }));
  spill.position.set(HOLO.C[0], HOLO.C[1], HOLO.C[2] ); spill.rotation.y = HOLO.YAW * plan.DEG; spill.frustumCulled = false; spill.name = 'holo-act-board-spill';
  const lvl = K.spill ?? 0.9, hue = [0.30, 0.58, 1.0], room = U.uBoardRoom.value;
  return { mesh, spill, update(sc, S) { mesh.visible = sc.board > 0.0005;
      const mean = S && S.mean, k = lvl * Math.pow(Math.max(0, sc.board), 2), d = Math.max(sc.dim, sc.drain); spill.visible = k > 0.002;
      if (mean) { const G = 0.30 * (U.uHoloGain.value || 5.3) * (0.35 + 0.65 * room), lm = 0.2126 * mean.r + 0.7152 * mean.g + 0.0722 * mean.b, w = G * k; spill.material.uniforms.uLateColor.value.setRGB(w * (mean.r * 0.85 + (hue[0] * lm - mean.r * 0.85) * d), w * (mean.g * 0.95 + (hue[1] * lm - mean.g * 0.95) * d), w * (mean.b * 1.15 + (hue[2] * lm - mean.b * 1.15) * d)); } } }; }
