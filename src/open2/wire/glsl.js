// wire/glsl.js (v11 r3 open2, the `wire` system's own). ONE LIGHT AND ONE SMALL WORLD for everything the wire system draws.
//
// Nothing of the wire uses three's light loop (bible, section 6: heavy custom shaders take the table). Every material of the system is a ShaderMaterial that
// includes the two chunks below and is fed by ONE set of uniforms (makeWireUniforms), which wire.js fills every SUB-FRAME from `rig.lightsAt(frame)`:
//
//   WIRE_LIGHT   vec3 wireLight(P, N, V, diff, f0, rough, coat, ao): the radiance of a surface at P (O2 metres) under the table's lights, in three's own units
//                (a spot of I candela gives I / d^2 lux; a Lambert surface of albedo a shows a E / pi): the moon (with the Register's shadow as an analytic
//                cylinder: bible B.1.5), the hemisphere, up to NS spots (the perimeter lamps, the yard's masts, the apron's masts, the searchlights, the board),
//                and the reflection of the small world below in the wet metal.
//   WIRE_WORLD   vec3 wireWorld(P, d, foot): what a drop or a wet wire at P sees along d: the sky and the moon, the wet ground and the lamps' pools on it, THE
//                WALL of ten thousand slits (12 % dark; his and the three beside it dark), the gate, every lamp's glass as a disc, the searchlights when they
//                look at us, and THE REGISTER behind the lens: 28 rings that turn against each other, the cast band in its floods' sodium, and THE PINS, with
//                the four older Registers beyond it, each fuller of light. `foot` = the angle one pixel of the picture covers along d (radians): everything
//                smaller is widened to it and dimmed by the same ratio, so a bead three pixels across and a bead three hundred across hold the same world and
//                neither shimmers.
// The world is analytic so that it holds at any size (a prefiltered environment map cannot hold a pin or a slit) and so that the wire needs nothing of anybody.
// Where this world and the built one differ, the built one is right: the numbers here are map.js's and lights.js's.
import * as THREE from 'three';
import { REGISTER, MOON, WALL, HERO, O2_ORIGIN } from '../map.js';

export const NS = 16;
export function makeWireUniforms() {
  const v3 = () => new THREE.Vector3(), v4 = () => new THREE.Vector4();
  return { uO2: { value: new THREE.Vector3(O2_ORIGIN[0], O2_ORIGIN[1], O2_ORIGIN[2]) }, uMoonTo: { value: new THREE.Vector3(MOON.to[0], MOON.to[1], MOON.to[2]).normalize() }, uMoonE: { value: v3() }, uMoonCol: { value: new THREE.Vector3(MOON.color[0], MOON.color[1], MOON.color[2]) },
    uSkyE: { value: v3() }, uGroundE: { value: v3() }, uNSpot: { value: 0 }, uSpotPos: { value: Array.from({ length: NS }, v4) }, uSpotDir: { value: Array.from({ length: NS }, v4) }, uSpotCol: { value: Array.from({ length: NS }, v4) }, uSpotGlow: { value: Array.from({ length: NS }, v4) },
    uSec: { value: 0 }, uFrame: { value: 0 }, uWinL: { value: v3() }, uGateL: { value: v3() }, uPinL: { value: v3() }, uSodium: { value: new THREE.Vector3(1.0, 0.60, 0.24) },
    uReg: { value: [new THREE.Vector4(REGISTER.centre[0], REGISTER.centre[1], REGISTER.R, 0.004), ...REGISTER.older.map(o => new THREE.Vector4(o.at[0], o.at[1], REGISTER.R, o.stars))] },
    uSubA: { value: 0.5 }, uSubB: { value: 0.5 }, uPx: { value: 1 }, uLod: { value: 1 }, uLens: { value: new THREE.Vector2(0, 0) }, uProj: { value: 1067 }, uThin: { value: 0 }, uShake: { value: new THREE.Vector4(0, 0, 0, 0) } };
}
/** The table of this instant into the uniforms. T = rig.lightsAt(f). The spots, in this order: the four perimeter lamps, the yard's four masts, the two searchlights,
 *  the apron's masts, the board. `glow.w` = the radius of the lamp's own glass (m): what a bead shows of it. */
export function setWireUniforms(U, T, f) {
  const set3 = (u, a, s = 1) => u.value.set(a[0] * s, a[1] * s, a[2] * s);
  set3(U.uMoonE, T.moon.color, T.moon.lux); set3(U.uSkyE, T.ambient.sky, T.ambient.level); set3(U.uGroundE, T.ambient.ground, T.ambient.level);
  set3(U.uWinL, T.windows.color, T.windows.radiance); set3(U.uGateL, T.gate.color, T.gate.glow); set3(U.uPinL, T.pins.color, T.pins.far);
  U.uSec.value = f / 24; U.uFrame.value = f; let n = 0;
  // (a spot's penumbra: the table's if it names one, else 0.6 as the blockout's lights have it)
  const put = (L, glassR, pen = L && L.penumbra !== undefined ? L.penumbra : 0.6) => { if (n >= NS || !L || !(L.cd > 0)) return; const d = [L.to[0] - L.pos[0], L.to[1] - L.pos[1], L.to[2] - L.pos[2]], l = Math.hypot(d[0], d[1], d[2]) || 1;
    U.uSpotPos.value[n].set(L.pos[0], L.pos[1], L.pos[2], L.range || 100); U.uSpotDir.value[n].set(d[0] / l, d[1] / l, d[2] / l, Math.cos(L.cone)); U.uSpotCol.value[n].set(L.color[0] * L.cd, L.color[1] * L.cd, L.color[2] * L.cd, Math.cos(L.cone * (1 - pen)));
    U.uSpotGlow.value[n].set(L.color[0] * (L.glow || 0), L.color[1] * (L.glow || 0), L.color[2] * (L.glow || 0), glassR); n++; };
  for (const L of T.lamps) put(L, 0.13); for (const L of T.masts) put(L, 0.30); for (const L of T.search) put(L, 0.42); for (const L of T.apronMasts) put(L, 0.26); put(T.board, 0.0);
  U.uNSpot.value = n;
}

export const WIRE_COMMON = /* glsl */`
#define NS ${NS}
uniform vec3 uO2, uMoonTo, uMoonE, uMoonCol, uSkyE, uGroundE, uWinL, uGateL, uPinL, uSodium; uniform int uNSpot; uniform vec4 uSpotPos[NS], uSpotDir[NS], uSpotCol[NS], uSpotGlow[NS], uReg[5]; uniform float uSec, uFrame, uSubA, uSubB, uPx; uniform vec4 uShake; uniform vec2 uLens; uniform float uProj, uThin;
float wh11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float wh12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 wh22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float wh13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float wn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh12(i), wh12(i + vec2(1.0, 0.0)), f.x), mix(wh12(i + vec2(0.0, 1.0)), wh12(i + vec2(1.0, 1.0)), f.x), f.y); }
float wn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wh13(i), wh13(i + vec3(1, 0, 0)), f.x), mix(wh13(i + vec3(0, 1, 0)), wh13(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(wh13(i + vec3(0, 0, 1)), wh13(i + vec3(1, 0, 1)), f.x), mix(wh13(i + vec3(0, 1, 1)), wh13(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float wfbm3(vec3 p) { return 0.5 * wn3(p) + 0.25 * wn3(p * 2.03 + 7.1) + 0.125 * wn3(p * 4.01 + 3.7) + 0.0625 * wn3(p * 8.05 + 1.3); }
`;

export const WIRE_WORLD = /* glsl */`
// the sky of the place (air's first sky: the last blue low in the west), in radiance
vec3 wwSky(vec3 d) { float low = exp(-max(d.y, 0.0) * 5.5), west = 0.5 + 0.5 * (0.75 * d.x + 0.66 * d.z); return 8.0 * vec3(0.006 + 0.020 * low * west, 0.009 + 0.034 * low * west, 0.018 + 0.070 * low * (0.3 + 0.7 * west)); }
// how fast ring k of the Register turns (map.js REGISTER.speed), m/s at its surface
float wwRing(float k) { return k > 27.5 ? -0.30 : (k > 26.5 ? 0.0 : (mod(k, 2.0) > 0.5 ? 1.0 : -1.0) * (0.32 + 0.055 * mod(k * 7.0, 11.0))); }
// one octave of pins: cells of cs metres on the drum's skin, at most one light in each
float wwPins(vec2 sy, float cs, float share, float fm) { vec2 g = sy / cs, id = floor(g), f = fract(g); float want = share * 109.0 * cs * cs; vec2 pc = 0.22 + 0.56 * wh22(id + cs * 3.17);
  float r = length(f - pc) * cs, rad = max(0.55 * fm, 0.0045); return step(wh12(id * 1.37 + cs * 11.3), want) * smoothstep(rad * 1.3, rad * 0.55, r) * min(1.0, 0.3 + want); }
vec3 wireWorld(vec3 P, vec3 d, float foot) {
  foot = max(foot, 2e-4); vec3 c = wwSky(d);
  // the moon: a disc of 0.26 degrees behind thin cloud, and its glow
  { float cm = dot(d, uMoonTo), ang = acos(clamp(cm, -1.0, 1.0)), mr = max(0.0045, foot * 0.7); c += uMoonCol * (60.0 * smoothstep(mr * 1.4, mr * 0.7, ang) * min(1.0, 2.0e-5 / (mr * mr)) + 0.5 * exp(-ang * 9.0) + 0.10 * exp(-ang * 2.2)); }
  // the wet ground: dark, a mirror of the sky near the horizon, a pool of light under each lamp that shines down on it
  if (d.y < 0.0) { float t = -P.y / d.y; vec3 G = P + d * t; vec3 e = uGroundE * 0.9 + uMoonE * 0.68;
    for (int i = 0; i < NS; i++) { if (i >= uNSpot) break; vec3 Lv = uSpotPos[i].xyz - G; float d2 = dot(Lv, Lv); if (d2 > uSpotPos[i].w * uSpotPos[i].w) continue; float dl = sqrt(d2), ca = dot(-Lv / dl, uSpotDir[i].xyz), q4 = dl / uSpotPos[i].w, rw = clamp(1.0 - q4 * q4 * q4 * q4, 0.0, 1.0);
      e += uSpotCol[i].rgb * smoothstep(uSpotDir[i].w, uSpotCol[i].w, ca) * rw * rw * max(Lv.y / dl, 0.0) / max(d2, 1.0); }
    vec3 g = e * (0.10 / 3.14159) + wwSky(vec3(d.x, -d.y, d.z)) * (0.04 + 0.6 * pow(1.0 - min(-d.y, 1.0), 5.0)); c = mix(c, g, smoothstep(0.0, max(foot, 0.004), -d.y)); }
  // THE WALL: moonlit concrete and ten thousand slits of white light; the gate at its foot
  if (d.z > 1e-4) { float t = (${WALL.z.toFixed(1)} - P.z) / d.z; vec3 H = P + d * t; if (abs(H.x) < 216.0 && H.y > 0.0 && H.y < 161.0) { float fm = t * foot; vec3 w = uMoonE * 0.038 * (0.8 + 0.4 * wn2(H.xy * 0.11));
      if (H.y > 7.8) { vec2 cell = vec2(H.x / 3.0 + 0.5, (H.y - 7.8) / 4.2), id = floor(cell), q = abs((fract(cell) - vec2(0.5, 0.686)) * vec2(3.0, 4.2)), hw = vec2(0.18, 0.5);
        vec2 ov = min(max(min(hw, q + 0.5 * fm) - max(-hw, q - 0.5 * fm), 0.0) / max(fm, 1e-4), vec2(1.0));      // how much of the footprint the slit covers
        float lit = step(0.12, wh12(id + 0.5)) * (abs(id.y - ${HERO.k.toFixed(1)}) < 0.5 && id.x > -3.5 && id.x < 0.5 ? 0.0 : 1.0), one = ov.x * ov.y * lit, many = 0.0286 * 0.88;
        w += uWinL * mix(one, many, smoothstep(0.7, 2.2, fm)); }
      if (abs(H.x - ${WALL.gate.x.toFixed(1)}) < ${(WALL.gate.w / 2).toFixed(2)} && H.y < ${WALL.gate.h.toFixed(1)}) w = uGateL;
      c = mix(c, w, exp(-t * 0.0022)); } }
  // every lamp's own glass: a disc (it shines down: from above its hood hides it); a searchlight is a sun when it looks at us and a spark when it does not
  if (foot < 0.22) for (int i = 0; i < NS; i++) { if (i >= uNSpot) break; if (uSpotGlow[i].w <= 0.0) continue; vec3 Lv = uSpotPos[i].xyz - P; float dl = length(Lv); vec3 L = Lv / dl; float ang = acos(clamp(dot(d, L), -1.0, 1.0)), rad = uSpotGlow[i].w / dl, er = max(rad, foot * 0.6);
    float face = dot(-L, uSpotDir[i].xyz), tight = uSpotDir[i].w > 0.99 ? 1.0 : 0.0, see = mix(clamp(face * 3.0 + 0.15, 0.0, 1.0), 0.02 + smoothstep(0.985, 0.9995, face), tight);
    c += uSpotGlow[i].rgb * see * smoothstep(er * 1.25, er * 0.75, ang) * min(1.0, rad * rad / (er * er));
    if (tight > 0.5) { vec3 bd = uSpotDir[i].xyz, w0 = P - uSpotPos[i].xyz; float bb = dot(d, bd), dd = dot(d, w0), ee = dot(bd, w0), den = max(1.0 - bb * bb, 1e-4), tR = (bb * ee - dd) / den, sB = (ee - bb * dd) / den;
      if (tR > 0.0 && sB > 2.0) { float rb = sB * sqrt(max(1.0 / (uSpotDir[i].w * uSpotDir[i].w) - 1.0, 0.0)) + 0.25 + tR * foot, dm = length(w0 + d * tR - bd * sB); c += uSpotCol[i].rgb * (0.0011 * rb / (sB * sB * sqrt(den))) * exp(-dm * dm / (rb * rb)) * step(sB, uSpotPos[i].w); } } }
  // THE REGISTER behind the lens, and the four older ones beyond it: dark wet drums, rings turning against each other, pins of white light
  for (int i = 0; i < 5; i++) { vec2 o = P.xz - uReg[i].xy, dd = d.xz; float a = dot(dd, dd), b = dot(o, dd), cc = dot(o, o) - uReg[i].z * uReg[i].z, h = b * b - a * cc; if (h <= 0.0 || a < 1e-7) continue; float t = (-b - sqrt(h)) / a; if (t <= 0.0) continue;
    float y = P.y + d.y * t; if (y < 0.0 || y > 168.0) continue; vec2 n2 = (o + dd * t) / uReg[i].z; vec3 Nn = vec3(n2.x, 0.0, n2.y); float k = 28.0 - floor(y / 6.0), s = uReg[i].z * atan(n2.y, n2.x) - wwRing(k) * uSec * (i == 0 ? 1.0 : 0.6), yr = mod(y, 6.0), fm = t * foot;
    float graze = pow(1.0 - abs(dot(d, Nn)), 3.0); vec3 body = uMoonE * (0.012 * max(dot(Nn, uMoonTo), 0.0)) + wwSky(reflect(d, Nn)) * (0.10 + 0.8 * graze) + uSkyE * 0.004;
    body *= mix(1.0, 0.45 + 0.55 * smoothstep(0.0, 0.5, yr) * smoothstep(6.0, 5.6, yr), smoothstep(3.0, 0.4, fm));      // the lips' shadow lines between the rings
    if (i == 0 && y > 10.2 && y < 12.0) body += uSodium * 5.5 * smoothstep(3.0, 0.3, fm);                               // the cast band in its floods
    float share = i == 0 ? uReg[0].w * pow(clamp((y - 12.0) / 156.0, 0.0, 1.0), 1.25) : uReg[i].w * (0.5 + 0.5 * y / 168.0);
    float lvl = log2(max(fm * 2.6, 0.35)), l0 = floor(lvl), fr = lvl - l0; float pin = mix(wwPins(vec2(s, y), exp2(l0), share, fm), wwPins(vec2(s, y), exp2(l0 + 1.0), share, fm), fr);
    vec3 reg = body + uPinL * pin + uPinL * share * (i == 0 ? 0.0 : 0.06); c = mix(c, reg, exp(-t * (i == 0 ? 0.0012 : 0.0030))); break; }
  return c;
}
`;

export const WIRE_LIGHT = /* glsl */`
float wD(float a2, float NoH) { float q = NoH * NoH * (a2 - 1.0) + 1.0; return a2 / (3.14159265 * q * q + 1e-7); }
float wVis(float a2, float NoV, float NoL) { float gv = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2), gl = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2); return 0.5 / max(gv + gl, 1e-5); }
// the Register's shadow in the moon: an analytic cylinder (bible B.1.5): 1 = in the moon
float wMoonShadow(vec3 P) { vec2 o = P.xz - uReg[0].xy, dd = uMoonTo.xz; float a = dot(dd, dd), b = dot(o, dd); if (b > 0.0) return 1.0; float dAxis = sqrt(max(dot(o, o) - b * b / a, 0.0)), tIn = (-b - sqrt(max(uReg[0].z * uReg[0].z - dAxis * dAxis, 0.0))) / a;
  return max(smoothstep(uReg[0].z - 0.8, uReg[0].z + 0.8, dAxis), smoothstep(168.0, 174.0, P.y + uMoonTo.y * max(tIn, 0.0))); }
vec3 wBrdf(vec3 N, vec3 V, vec3 L, vec3 diff, vec3 f0, float a2, float coat, float ca2) { vec3 H = normalize(V + L); float NoL = max(dot(N, L), 0.0); if (NoL <= 0.0) return vec3(0.0); float NoV = max(dot(N, V), 1e-3), NoH = max(dot(N, H), 0.0), VoH = max(dot(V, H), 0.0), f5 = pow(1.0 - VoH, 5.0);
  vec3 F = f0 + (1.0 - f0) * f5; float Fc = (0.02 + 0.98 * f5) * coat; return ((diff * 0.318310 + F * (wD(a2, NoH) * wVis(a2, NoV, NoL))) * (1.0 - Fc) + Fc * wD(ca2, NoH) * wVis(ca2, NoV, NoL)) * NoL; }
/** P: O2 metres. diff: the diffuse albedo; f0: the mirror colour; rough: 0..1; coat: how wet (a film of water over it); ao: 0..1; nv: the variance of the normal in the pixel (specular antialiasing) */
vec3 wireLight(vec3 P, vec3 N, vec3 V, vec3 diff, vec3 f0, float rough, float coat, float ao, float nv) {
  float a = rough * rough, a2 = min(a * a + nv, 1.0), ca2 = min(0.0016 + nv, 1.0);
  vec3 c = diff * 0.318310 * mix(uGroundE, uSkyE, 0.5 + 0.5 * N.y) * ao;
  c += wBrdf(N, V, uMoonTo, diff, f0, a2, coat, ca2) * uMoonE * wMoonShadow(P);
  for (int i = 0; i < NS; i++) { if (i >= uNSpot) break; vec3 Lv = uSpotPos[i].xyz - P; float d2 = dot(Lv, Lv); if (d2 > uSpotPos[i].w * uSpotPos[i].w) continue; float dl = sqrt(d2); vec3 L = Lv / dl; float sp = smoothstep(uSpotDir[i].w, uSpotCol[i].w, dot(-L, uSpotDir[i].xyz)); if (sp <= 0.0) continue;
    float q4 = dl / uSpotPos[i].w, rw = clamp(1.0 - q4 * q4 * q4 * q4, 0.0, 1.0); c += wBrdf(N, V, L, diff, f0, a2, coat, ca2) * uSpotCol[i].rgb * (sp * rw * rw / max(d2, 0.01)); }
  // the small world in the wet metal: the metal's own soft mirror, and the water's sharp one over it
  vec3 R = reflect(-V, N); float NoV = max(dot(N, V), 1e-3), f5 = pow(1.0 - NoV, 5.0); vec3 Fe = f0 + (max(vec3(1.0 - rough), f0) - f0) * f5; float Fc = (0.02 + 0.98 * f5) * coat;
  if (nv > 0.10) c += wireWorld(P, R, 0.05 + 1.2 * a + sqrt(nv)) * (Fe * (1.0 - Fc) + Fc) * ao;      // (too thin in the picture to mirror sharply: one look at the world, not two)
  else c += wireWorld(P, R, 0.05 + 1.2 * a + sqrt(nv)) * Fe * ao * (1.0 - Fc) + wireWorld(P, R, 0.02 + sqrt(nv)) * Fc * ao;
  return c;
}
`;
/** the vertex chunk every material of the system begins with: the place in the world for the light, the place on the screen from the model-view matrix (bible B.1.4) */
export const WIRE_VERT_HEAD = /* glsl */`varying vec3 vWorld; varying vec3 vN;`;
