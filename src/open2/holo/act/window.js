// act/window.js (v11 holoentry, 1 Dec 2026). HIS WINDOW AS THE LENS COMES TO IT ON THE BEAM: ONE SHADER FOR BOTH SIDES OF THE CUT.
// (the owner: "You went through the fence ... This one is just bullshit. Look at the frames at which it goes through the room.")
// It is the light of trail.js's window card (a plane at the pane, additive, in the late pass), made to have DEPTH as the lens comes near:
//   * far (over 10 m): as it was: the aperture's own size, warm, its glazing lines dark, the spill on the wall;
//   * near (under 10 m, all of it by 2 m): the light in the air at the pane falls to a tenth (no cream wash), and THROUGH the aperture the ROOM is drawn by its own
//     geometry (the cell's box in the window's metres: the side walls, the floor, the ceiling, the door wall, with the formwork's joints; him as two pale rounds on
//     his bench), behind the CELL'S BARS at their own depth (0.11 m behind the pane: two rounds of 22 mm at x +-0.062, four flats of 30 mm), which take the warm
//     light on their edges. The glazing lines at the pane and the bars behind them slide against each other as the lens moves: several layers.
//   * the same card stands in the CELL SCENE for the first frames after the cut (src/film/cellscene.js, `v11 holoentry`), with `room` 0: there the bars and the room
//     are the real ones, and the card is only the last of the light in the air, which is gone as the lens reaches the pane (it falls with the distance: no clock).
// Everything is a function of where the lens is: the two scenes agree at the cut because the lens does.
// trail.js makes its window card with this (its ONE marked line there); act.js is not touched.
import * as THREE from 'three';

export const WINDOW_VERT = /* glsl */`varying vec3 vW; varying vec3 vC; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vC = modelMatrix[3].xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const WINDOW_FRAG = /* glsl */`uniform vec4 uLateHaze; uniform float uTrG; uniform vec3 uWin; /* [the air's level, the room's level, the spill's level] */ varying vec3 vW; varying vec3 vC;
  float sph(vec3 ro, vec3 rd, vec3 c, float r) { vec3 oc = ro - c; float b = dot(oc, rd), h = b * b - dot(oc, oc) + r * r; return h < 0.0 ? -1.0 : -b - sqrt(h); }
  void main() { vec3 p = vW - vC, ro = cameraPosition - vC, rd = normalize(p - ro); vec2 vP = p.xy; float dist = length(ro);
    float near = 1.0 - smoothstep(2.0, 10.0, dist), gone = smoothstep(0.12, 0.80, dist);
    vec2 q = abs(vP) - vec2(0.170, 0.520); float dbox = length(max(q, 0.0)), r2 = dot(vP * vec2(1.0, 0.6), vP * vec2(1.0, 0.6)), edge = 1.0 - smoothstep(11.0, 15.0, length(vP));
    float ap = exp(-dbox * dbox / mix(0.0012, 0.00008, near));
    /* the glazing lines at the pane (thinner when near: they are 8 mm leads, the 22 mm bars stand behind them) */
    float gw = mix(0.012, 0.004, near), gl = min(smoothstep(gw - 0.004, gw + 0.008 - 0.004 * near, abs(abs(vP.x) - 0.062)), min(smoothstep(gw - 0.002, gw + 0.010 - 0.006 * near, abs(abs(vP.y) - 0.10)), smoothstep(gw - 0.002, gw + 0.010 - 0.006 * near, abs(abs(vP.y) - 0.30))));
    /* the air's light at the pane */
    float air = mix(1.0, 0.10, near) * gone;
    vec3 c = vec3(1.0, 0.70, 0.32) * 7.0 * ap * mix(0.10, 1.0, gl) * air * uWin.x;
    /* THE ROOM THROUGH THE BARS (only where the lens is on the outside, and near) */
    if (uWin.y > 0.0 && near > 0.0 && rd.z > 0.02 && ap > 0.01) {
      float tb = 0.11 / rd.z; vec2 b = p.xy + rd.xy * tb;
      float dr = abs(abs(b.x) - 0.062), rb = smoothstep(0.010, 0.013, dr), df = min(abs(abs(b.y) - 0.10), abs(abs(b.y) - 0.30)), fb = smoothstep(0.014, 0.017, df);
      float steel = min(rb, fb), rev = 1.0 - smoothstep(0.185, 0.20, abs(b.x));      /* (the reveal: the wall's own thickness shuts the view from the side) */
      float tx = rd.x > 0.0 ? (1.85 - p.x) / max(rd.x, 1e-4) : (-0.85 - p.x) / min(rd.x, -1e-4), ty = rd.y > 0.0 ? (0.72 - p.y) / max(rd.y, 1e-4) : (-2.88 - p.y) / min(rd.y, -1e-4), tz = 5.29 / rd.z, t = min(tx, min(ty, tz));
      vec3 h = p + rd * t; vec2 uv = t == tx ? h.zy : t == ty ? h.xz : h.xy;
      vec2 jf = abs(fract(uv / vec2(1.2, 0.6) + 0.5) - 0.5) * vec2(1.2, 0.6); float joint = smoothstep(0.004, 0.02, min(jf.x, jf.y));
      vec3 room = vec3(0.62, 0.36, 0.16) * (1.3 / (1.0 + 0.30 * t * t)) * mix(0.55, 1.0, joint) * (t == ty && rd.y < 0.0 ? 0.55 : 1.0);
      /* him: the helmet and the trunk, pale, lit from the window's side */
      vec3 hc = vec3(-0.5, -1.62, 2.13), bc = vec3(-0.5, -2.02, 2.13); float th = sph(p, rd, hc, 0.13), tk = sph(p, rd, bc, 0.25), tm = th > 0.0 && (tk < 0.0 || th < tk) ? th : tk;
      if (tm > 0.0 && tm < t) { vec3 n = normalize(p + rd * tm - (tm == th ? hc : bc)); room = vec3(0.80, 0.74, 0.66) * (0.25 + 0.75 * max(dot(n, normalize(vec3(0.2, 0.55, -0.8))), 0.0)) * 0.9; }
      float rim = (1.0 - rb) * smoothstep(0.004, 0.010, dr) + (1.0 - fb) * smoothstep(0.008, 0.014, df) * 0.6;
      c += (room * steel * mix(0.35, 1.0, gl) + vec3(1.0, 0.60, 0.22) * 0.45 * rim) * rev * ap * near * uWin.y; }
    /* the spill on the wall round it, the thin flare (as they were; the flare goes when near) */
    c += (vec3(1.0, 0.52, 0.13) * 1.6 * exp(-r2 / 0.9) * smoothstep(0.0, 0.05, dbox + 0.02 - 0.02 * near) * (1.0 - 0.999 * step(dbox, 0.0) * near) + vec3(1.0, 0.44, 0.09) * 0.35 * exp(-r2 / 14.0) * (1.0 - step(dbox, 0.0) * near)
      + vec3(1.0, 0.60, 0.20) * 0.7 * exp(-vP.y * vP.y / 0.02) * exp(-abs(vP.x) / 3.0) * (1.0 - near)) * uWin.z * mix(0.25 + 0.75 * gone, 1.0, 1.0 - near);
    gl_FragColor = vec4(c * uTrG * edge * uLateHaze.w, 0.0); }`;
/** the card's material: U = { uLateHaze, uTrG, uWin } */
export function windowMaterial(U, extra = {}) { return new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: WINDOW_VERT, fragmentShader: WINDOW_FRAG, ...extra }); }
