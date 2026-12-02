// towers/wallcells.js (v11 towers3). THE WALL'S CELLS, ALIVE: two pieces for `city`'s wall skin (src/open2/city/wall.js: two marked places). The wall of ten thousand
// slits was ten thousand slits of ONE white. Now, as on the Registers: about one lit cell in eight is warm, one floor in seven is mostly warm, and a few cells stutter as a
// candidate wakes. NOT touched: the cells round HIS window (13 columns, 9 floors) and the cells whose windows are also real (city/windows.js NEAR): what the lens comes
// near is as it was. Off unless the system `towers` is built (uTwWall.x).
import * as THREE from 'three';
export const WALL_CELLS = {
  /** [on, the share of the lit cells that are warm, 0, 0] */
  // v11 towers4: uTwGal = the y of six soffits of light on the face (towers/wallface.js washYs()); uTwWall.z = the wash's level, .w = half the bay kept clear round his column (m)
  uniforms: { uTwWall: { value: new THREE.Vector4(0, 0.12, 0, 21) }, uTwGal: { value: new Float32Array(6).fill(-999) } },
  decl: /* glsl */`uniform vec4 uTwWall; uniform float uTwGal[6];`,
  /** v11 towers4: before gl_FragColor (col: the pixel; alb: the concrete's albedo; w: O2 x, y on the face): the wall under a soffit of light is washed warm */
  wash: /* glsl */`
  if (uTwWall.x > 0.5 && uTwWall.z > 0.0) { float ws = 0.0; for (int i = 0; i < 6; i++) { float d = uTwGal[i] - w.y; if (d > 0.0 && d < 9.0) ws += exp(-d / 2.4) * (i < 2 ? 1.0 : 0.55); }
    col += vec3(1.0, 0.58, 0.22) * 1.5 * uTwWall.z * ws * smoothstep(uTwWall.w - 4.0, uTwWall.w, abs(w.x)) * (alb * 2.2 + 0.012) * (1.0 - glass); }
`,
  /** after `vec3 emit = ...` (ci, ck: the cell; hq, hr, hp: its own three numbers) */
  emit: /* glsl */`
  { float tw_ex = step(abs(ci - uHero.x), 6.5) * step(abs(ck - uHero.y), 4.5) + step(uNear.x - 0.5, ci) * step(ci, uNear.y + 0.5) * step(uNear.z - 0.5, ck) * step(ck, uNear.w + 0.5);
    if (uTwWall.x > 0.5 && tw_ex < 0.5) { float w1 = fract(hq * 17.31 + hp * 5.7 + ci * 0.137), w2 = fract(hp * 31.7 + hr * 3.3 + ck * 0.291), rowWarm = step(0.86, fract(sin(ck * 12.9898 + 4.1) * 43758.5453));
      float warm = max(step(w1, uTwWall.y), rowWarm * step(w2, 0.7)); emit = mix(emit, dot(emit, vec3(0.3333)) * vec3(1.55, 0.86, 0.31), warm);
      float wk = step(0.985, w2); emit *= mix(1.0, 0.2 + 0.8 * step(0.45, fract(sin(floor(uTime * 9.0 + w1 * 40.0) * 78.233 + ci) * 43758.5453)), wk); } }
` };
