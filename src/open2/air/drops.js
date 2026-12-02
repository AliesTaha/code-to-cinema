// air/drops.js (v11 r3 open2, system `air`). THE DRIP LINES: the rain has just stopped and everything sheds its water. Every drop of src/open2/drips.js FALLS (the
// portal's truss, the foot of its board, the outer fence's top rail, the two named drops into the long puddle) is drawn here as it falls: it lets go at rest, falls
// under gravity, lands on its frame, and where it lands six droplets jump and fall back (a splash, a tenth of a second).
// A drop is 3 to 6 mm and metres away: smaller than a pixel. So it is not a mesh: it is the STREAK OF LIGHT that a bright moving point leaves in a shutter (the film's
// own rain does this: src/fx/cloudfog.js createRainStreaks, whose lens maths this keeps): the stretch of its path inside this sub-frame's slice of the shutter, as wide
// as the lens's blur disc there and never under 0.6 px, lit by the lamps it falls through (the board's white, the masts' and the perimeter lamps' sodium, the moon),
// brightest looking towards the light, dimmed by the air before it, hidden by what stands before it. It is drawn AFTER the haze, with the lights that are in the air.
// MIDGES (the things that fly at night have come out again): the same streak, on a path of its own: a midge hovers in the light of a lamp, a centimetre this way and
// that, a few times a second; one of them is a millimetre and a half, and it shines like a drop because the lamp is behind it. `midges`: [{ at [x, y, z] (O2 metres:
// the middle of a swarm), r (its radius, m), n }]: the hero perimeter lamp's ball of mist, the place the lamp of the saccade passes at frame 73.
//   createDrops(falls, O2_ORIGIN, { midges }) -> { mesh (WORLD metres: for the haze's own scene), rig (addLight(THREE light, { gain })), update(frame), frame(ctx, air) }
import * as THREE from 'three';
import { createLightRig, ATMOS_LIGHTS_GLSL } from '../../fx/atmos.js';

const ADD = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const hsh = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const VERT = /* glsl */`
#include <packing>
${ATMOS_LIGHTS_GLSL}
uniform float uFrame, uDt, uGain, uPx, uFocus, uMinPx, uMaxPx, uSqueeze, uNearCut, uCut, uLevel, uBeadFall, uBeadSpeed, uBeadGain, uWinN, uFallsOn, uBeadsOn;
uniform vec3 uPhase, uColor; uniform vec2 uViewport, uShear, uCoc; uniform vec4 uAir;
uniform mat4 uVPa, uVPb;              // the world to the frame at the END and at the START of this drop's slice of the shutter (the lens moves too: in the whip of 69 to 76 it is the lens that makes the streak)
attribute vec4 aSrc;                  // where it lets go (WORLD metres); its radius (m)
attribute vec4 aPar;                  // x: it lands every x frames; y: first at frame y; z: it falls z metres; w: 0 the drop itself, 1 a droplet of its splash, 2 a midge, 3 a bead of THE HANGING RAIN as it streaks
attribute vec3 aVel;                  // a splash droplet's own velocity as it jumps (m/s)
varying vec4 vLine; varying vec3 vCol;
const float GRAV = 9.81;
float airT(vec3 a, vec3 b) { float ha = max(a.y - uAir.z, 0.0), hb = max(b.y - uAir.z, 0.0), k = uAir.y;
  float m = (abs(hb - ha) < 0.05 || k < 1e-6) ? exp(-k * 0.5 * (ha + hb)) : (exp(-k * ha) - exp(-k * hb)) / (k * (hb - ha)); return exp(-uAir.x * m * distance(a, b)); }
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vLine = vec4(0.0, 0.0, 1.0, 1.0); vCol = vec3(0.0);
  float tf = sqrt(2.0 * aPar.z / GRAV), since = mod(uFrame - aPar.y, aPar.x) / 24.0;      // seconds since it last landed
  vec3 p, v;
  if (aPar.w < 2.5 && uFallsOn < 0.5) return;
  // (a bead of the hanging rain: it falls with the column at the column's speed; aSrc is where it hangs in the column's own falling frame)
  if (aPar.w > 2.5) { if (uBeadsOn < 0.5) return; p = aSrc.xyz - vec3(0.0, uBeadFall, 0.0); v = vec3(0.0, -uBeadSpeed, 0.0); }
  else if (aPar.w > 1.5) { float t = uFrame / 24.0 * aPar.x; vec3 ph = aVel * 6.2832, w = vec3(1.0, 1.37, 0.81) * 6.2832;      // a midge: three slow swings and a quick one
    p = aSrc.xyz + aPar.z * (vec3(sin(w.x * t + ph.x), 0.6 * sin(w.y * t + ph.y), sin(w.z * t + ph.z)) + 0.22 * vec3(sin(5.3 * w.z * t + ph.y), sin(4.1 * w.x * t + ph.z), sin(6.7 * w.y * t + ph.x)));
    v = aPar.z * aPar.x * (w * vec3(cos(w.x * t + ph.x), 0.6 * cos(w.y * t + ph.y), cos(w.z * t + ph.z)) + 0.22 * vec3(5.3 * w.z * cos(5.3 * w.z * t + ph.y), 4.1 * w.x * cos(4.1 * w.x * t + ph.z), 6.7 * w.y * cos(6.7 * w.y * t + ph.x))); }
  else if (aPar.w < 0.5) { float tau = since - (aPar.x / 24.0 - tf); if (tau < 0.0 || uFrame < aPar.y - tf * 24.0) return; p = aSrc.xyz - vec3(0.0, 0.5 * GRAV * tau * tau, 0.0); v = vec3(0.0, -GRAV * tau, 0.0); }
  else { if (uFrame < aPar.y || since > 2.0 * aVel.y / GRAV) return; p = aSrc.xyz - vec3(0.0, aPar.z, 0.0) + aVel * since - vec3(0.0, 0.5 * GRAV * since * since, 0.0); v = aVel - vec3(0.0, GRAV * since, 0.0); }
  vec3 A = p + v * (0.5 * uDt), B = p - v * (0.5 * uDt);
  vec4 ca = uVPa * vec4(A, 1.0), cb = uVPb * vec4(B, 1.0), cm = projectionMatrix * viewMatrix * vec4(p, 1.0);
  float z = 0.5 * (ca.w + cb.w); if (min(ca.w, cb.w) < uNearCut) return;
  vec3 lit = atmosLight(p, normalize(p - cameraPosition), uPhase); float lmax = max(lit.r, max(lit.g, lit.b)); if (lmax <= 0.0) return;
  float k = 1.0 - uFocus / z, c = sqrt(uCoc.y * uCoc.y * k * k + uMinPx * uMinPx);
  vec2 hv = 0.5 * uViewport, sa = (ca.xy / ca.w + uShear * k) * hv, sb = (cb.xy / cb.w + uShear * k) * hv;
  sa.x *= uSqueeze; sb.x *= uSqueeze;
  vec2 d = sb - sa; float L = length(d); vec2 dir = L > 1e-4 ? d / L : vec2(0.0, 1.0);
  float rp = aSrc.w * uPx / z;
  float amp = uGain * uLevel * rp * rp * uSqueeze / (max(L, 0.05) * 3.14159 * c * c) * (1.0 - smoothstep(0.6 * uMaxPx, uMaxPx, c)) * airT(cameraPosition, p);
  // (THE STREAK OF A BEAD is there while its picture moves more than a third of a pixel in an instant of the shutter and whole from one pixel on: the very
  //  measure by which the bead itself lets go of its points of light (air/beads.js): the two hand over to each other as the lens begins and ends its fall)
  if (aPar.w > 2.5) amp *= uBeadGain * smoothstep(0.3, 1.0, L / max(uWinN, 1.0));
  if (amp * lmax * min(L, 2.0 * c) < uCut) return;
  float s = mix(-c, L + c, position.y * 0.5 + 0.5), u = position.x * c;
  vec2 q = sa + dir * s + vec2(dir.y, -dir.x) * u; q.x /= uSqueeze;
  vLine = vec4(s, u, L, c); vCol = uColor * lit * amp;
  gl_Position = vec4(q / hv, cm.z / cm.w, 1.0);
}`;
const FRAG = /* glsl */`
uniform highp sampler2D tSceneDepth;
varying vec4 vLine; varying vec3 vCol;
void main() {
  if (gl_FragCoord.z > texelFetch(tSceneDepth, ivec2(gl_FragCoord.xy), 0).x) discard;
  float h = sqrt(max(vLine.w * vLine.w - vLine.y * vLine.y, 0.0));
  gl_FragColor = vec4(vCol * max(min(vLine.x + h, vLine.z) - max(vLine.x - h, 0.0), 0.0), 1.0);
}`;

export function createDrops(falls, origin, { gain = 3, splash = 6, midges = [], beads = null } = {}) {
  const nm = midges.reduce((a, m) => a + m.n, 0), nb = beads ? beads.points.length : 0, n = falls.length * (1 + splash) + nm + nb, src = new Float32Array(n * 4), par = new Float32Array(n * 4), vel = new Float32Array(n * 3); let k = 0;
  falls.forEach((d, i) => { const h = d.from[1] - d.at[1], r = d.r || 0.0025, w = [d.from[0] + origin[0], d.from[1] + origin[1], d.from[2] + origin[2]];
    src.set([w[0], w[1], w[2], r], k * 4); par.set([d.every, d.frame, h, 0], k * 4); k++;
    for (let j = 0; j < splash; j++) { const a = 6.2832 * hsh(i * 31 + j * 7 + 1), sp = 0.35 + 0.9 * hsh(i * 31 + j * 7 + 2), up = 0.7 + 1.3 * hsh(i * 31 + j * 7 + 3);
      src.set([w[0], w[1], w[2], r * 0.42], k * 4); par.set([d.every, d.frame, h, 1], k * 4); vel.set([sp * Math.cos(a), up, sp * Math.sin(a)], k * 3); k++; } });
  midges.forEach((m, mi) => { for (let j = 0; j < m.n; j++) { const s = mi * 7919 + j * 13, a = 6.2832 * hsh(s + 1), cz = 2 * hsh(s + 2) - 1, rr = m.r * Math.cbrt(hsh(s + 3)), sq = Math.sqrt(1 - cz * cz);
      src.set([m.at[0] + origin[0] + rr * sq * Math.cos(a), m.at[1] + origin[1] + rr * cz * 0.7, m.at[2] + origin[2] + rr * sq * Math.sin(a), 0.0011 + 0.0007 * hsh(s + 4)], k * 4);
      par.set([0.5 + 0.9 * hsh(s + 5), 0, 0.03 + 0.08 * hsh(s + 6), 2], k * 4); vel.set([hsh(s + 7), hsh(s + 8), hsh(s + 9)], k * 3); k++; } });
  // the beads of THE HANGING RAIN as streaks (beads: { points [[x, y, z, r] O2 metres, in the column's falling frame], speed (m/s), h0 (the frame at which they stand at their y) })
  if (beads) for (const b of beads.points) { src.set([b[0] + origin[0], b[1] + origin[1], b[2] + origin[2], b[3]], k * 4); par.set([1, 0, 0, 3], k * 4); k++; }
  const rig = createLightRig();
  const U = { ...rig.uniforms, uFrame: { value: 0 }, uDt: { value: 1 / 48 }, uGain: { value: gain }, uLevel: { value: 1 }, uColor: { value: new THREE.Color(1, 1, 1) }, uPhase: { value: new THREE.Vector3(0.1, 0.9, 0.72) }, uMinPx: { value: 0.6 }, uMaxPx: { value: 160 }, uNearCut: { value: 0.3 }, uCut: { value: 1e-4 },
    uViewport: { value: new THREE.Vector2(1280, 720) }, uShear: { value: new THREE.Vector2() }, uCoc: { value: new THREE.Vector2() }, uPx: { value: 1000 }, uFocus: { value: 1e6 }, uSqueeze: { value: 1 }, uAir: { value: new THREE.Vector4(0, 0, 0, 0) }, tSceneDepth: { value: null },
    uVPa: { value: new THREE.Matrix4() }, uVPb: { value: new THREE.Matrix4() },
    uBeadFall: { value: 0 }, uBeadSpeed: { value: beads ? beads.speed : 0 }, uBeadGain: { value: beads ? (beads.gain ?? 1) : 0 }, uWinN: { value: 1 }, uFallsOn: { value: 1 }, uBeadsOn: { value: 0 } };
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aSrc', new THREE.InstancedBufferAttribute(src, 4)); g.setAttribute('aPar', new THREE.InstancedBufferAttribute(par, 4)); g.setAttribute('aVel', new THREE.InstancedBufferAttribute(vel, 3)); g.instanceCount = n;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, ...ADD })); mesh.frustumCulled = false; mesh.name = 'open2-air-drops';
  const api = { mesh, rig, count: n, uniforms: U,
    update(f) { U.uFrame.value = f; if (beads) U.uBeadFall.value = beads.speed * (f - beads.h0) / 24; },
    /** this sub-frame's lens, depth and air (ctx: the engine's; air: { density, falloff, groundY, level }).
     *  cams(dt seconds) -> { a, b }: the world-to-frame matrices of the lens half a slice AFTER and half a slice BEFORE this sub-frame's instant (air.js makes them
     *  from the flight). Without it the lens is taken as standing still inside the slice (until round 8 it always was: in the whip of frames 69 to 76 every
     *  drip line was a row of dots, one a sub-frame: seen in the still of frame 73). */
    frame(ctx, air, cams) { const E = ctx.engine, cam = E.camera, P = cam.projectionMatrix.elements, L = E.lens, w = ctx.width || E.width, h = ctx.height || E.height;
      const R = (L.focal * 0.001) / (2 * L.fstop) * (L.bokehScale ?? 1), F = Math.max(L.focus, 0.05), sq = L.squeeze || 1, spp = ctx.spp || 1, off = ctx.lensOffset || [0, 0];
      U.uViewport.value.set(w, h); U.uShear.value.set(-P[0] * off[0] / F, -P[5] * off[1] / F); U.uCoc.value.set(0.5 * w * P[0] * R / (sq * F), 0.5 * h * P[5] * R / F); U.uPx.value = 0.5 * h * P[5]; U.uFocus.value = F; U.uSqueeze.value = sq; U.uMaxPx.value = 0.22 * h;
      U.uMinPx.value = 0.6 * Math.max(1, h / 1080);
      U.uDt.value = (L.shutter ?? 0.5) / ((ctx.fps || 24) * spp) * Math.min(8, Math.max(1, spp / 8)) * /* v11 owner27 skyr2: (in the held sky the place's clock is slower than the film's: a slice of the shutter is that much shorter for what falls) */ (air.rate ?? 1); U.uWinN.value = Math.min(8, Math.max(1, spp / 8));
      { const c = cams ? cams(U.uDt.value) : null; if (c) { U.uVPa.value.copy(c.a); U.uVPb.value.copy(c.b); } else { cam.updateMatrixWorld(true); U.uVPa.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.uVPb.value.copy(U.uVPa.value); } }
      U.tSceneDepth.value = ctx.depthTexture; U.uAir.value.set(air.density, air.falloff, air.groundY, 0); U.uLevel.value = air.level; rig.refresh(); },
    addLight(light, o) { rig.add(light, o); return api; } };
  return api;
}
