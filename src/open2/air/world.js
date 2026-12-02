// air/world.js (v11 r3 open2, system `air`). THE PLACE AS ONE FUNCTION OF A RAY: the sky (the last blue, moving cloud, the moon behind its veil with a ring in the
// mist, a few stars in the gaps) and, in front of it, everything of the opening that is large and far: THE REGISTER (28 rings turning against each other, its pins,
// the lit band of ring 27), the four older Registers (each fuller of light), the wall of ten thousand slits (his and the three beside it dark), the gate, the
// portal's board, the eye and its blink, the apron and the yard with their pools of sodium light and the files of white helmets.
//
// (A smoothstep is never written with its edges the wrong way round here: on the farm's cards that is 0, not the mirrored ramp. The moon had no disc for a round.)
// It is built from src/open2/map.js and the light table alone, so it exists before any other system is built and is a pure function of the frame. Three things use it:
//   * the sky dome (air/sky: o2Sky alone),
//   * the environment every wet surface of the opening mirrors (air/env.js: a cube of o2World seen from the lens's own place at every frame -> rig.env, rig.envCube),
//   * the beads of THE HANGING RAIN (air/beads.js: each bead refracts o2World from where it hangs: the tower of white pins upside down in every one).
// What is near and real is NOT in it (the plate, the fly, the wire, the figures): a mirror on a surface shows the far world; near things are the mirror's own.
//
//   WORLD.uniforms     shared by every material that includes WORLD_GLSL (set once a sub-frame by air.js: the time, the blink, the levels)
//   WORLD_GLSL         noise, o2Sky(dir, t, moonDisc), o2World(ro, rd, t, glare, moonDisc) (ro in O2 METRES; glare = the least angular radius of a point of light)
import * as THREE from 'three';
import { MOON, REGISTER, YARD, APRON, WIRE, CITY, AIRCRAFT_LAMP } from '../map.js';
// v11 owner27 sky: (the night of deep space: src/open2/sky.js; ?k={"noSky":1}: uSkyOn is 0 and the sky is the one below, to the bit)
import { SKY_UNIFORMS, SKY_GLSL } from '../sky.js';

const V4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);
export const N_MAST = APRON.masts.length + YARD.masts.length, N_LAMP = WIRE.lamps.length + 2 + 1;
export const WORLD = { uniforms: {
  uWT: { value: 0 },                                                                 // seconds into the flight
  uWMoonTo: { value: new THREE.Vector3(MOON.to[0], MOON.to[1], MOON.to[2]).normalize() },      // (map.js gives it to four places: a unit vector to 2 in 100,000 is 0.36 degrees off: more than the moon's own disc)
  uWMoonCol: { value: new THREE.Vector3(MOON.color[0], MOON.color[1], MOON.color[2]) },
  uWBlink: { value: 0 },                                                             // the eye: 0 open, 1 shut
  // the air between the lens and a far thing, and the light in it (air.js keeps these the haze's own): density at the ground (1/m), height falloff (1/m), the moon's
  // level in the haze, its forward peak (g); the radiance of unlit haze
  uWAir: { value: new THREE.Vector4(0.003, 0.009, 1.5, 0.62) }, uWAirAmb: { value: new THREE.Vector3(0.05, 0.074, 0.142) },
  uWSky: { value: new THREE.Vector4(4.5, 4.0, 4.5, 1) },                             // levels: the night, the last blue, the cloud, the moon
  uWOld: { value: REGISTER.older.map(o => V4(o.at[0], o.at[1], o.stars, 0)) },
  uWMast: { value: [...APRON.masts.map(m => V4(m[0], m[1], m[2], 6000)), ...YARD.masts.map(m => V4(m[0], m[1], m[2], 30000))] },       // x, height, z, candela
  // the lamps whose own glass is seen as a point of light from far off: the perimeter lamps, the two searchlights' mirrors, the aircraft lamp: xyz, radiance
  uWLamp: { value: [...WIRE.lamps.map(l => V4(l.at[0], l.at[1], l.at[2], 120)), ...YARD.towers.map(t => V4(t.at[0], t.h + 1.2, t.at[2], 250)), V4(AIRCRAFT_LAMP[0], AIRCRAFT_LAMP[1], AIRCRAFT_LAMP[2], 0)] },
  uWLampCol: { value: [...WIRE.lamps.map(() => new THREE.Vector3(1.0, 0.60, 0.24)), ...YARD.towers.map(() => new THREE.Vector3(0.80, 0.90, 1.0)), new THREE.Vector3(1.0, 0.045, 0.03)] },
  uWLampGain: { value: 1 },
  ...SKY_UNIFORMS,      // v11 owner27 sky: uSkyOn, uSkyLv
  uWStars: { value: 1 },                                                         // the stars' level: air.js takes them out while the lens turns faster than a star's own width in one instant of the shutter (a point of light is then a row of dots)
} };
const E = CITY.eye, B = APRON.portal.board, f = x => (Number.isInteger(x) ? x + '.0' : String(x));

export const WORLD_GLSL = /* glsl */`
uniform float uWT, uWBlink, uWLampGain, uWStars; uniform vec3 uWMoonTo, uWMoonCol, uWAirAmb; uniform vec4 uWSky, uWAir;
uniform vec4 uWOld[4]; uniform vec4 uWMast[${N_MAST}]; uniform vec4 uWLamp[${N_LAMP}]; uniform vec3 uWLampCol[${N_LAMP}];
const vec3 O2_WEST = vec3(0.7506, 0.0, 0.6608);                                      // where the last blue lies: low behind the wall's left shoulder
const vec2 O2_REG = vec2(${f(REGISTER.centre[0])}, ${f(REGISTER.centre[1])});
const vec3 O2_SODIUM = vec3(1.0, 0.60, 0.24), O2_WHITE = vec3(0.84, 0.92, 1.0);
// how much of the POINTS of light of the place (the pins, the lamps) a caller wants: 1 unless it sets it before it calls o2World. A bead that streaks sets it
// to 0: a point of light in a thing that moves further in one instant of the shutter than the point is wide is a row of dots (air/beads.js)
float o2PointGain = 1.0;
float o2h(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float o2n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(o2h(i), o2h(i + vec2(1.0, 0.0)), f.x), mix(o2h(i + vec2(0.0, 1.0)), o2h(i + vec2(1.0, 1.0)), f.x), f.y); }
float o2fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * o2n(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; } return s; }
// how much cloud stands in a direction (0 a gap .. 1 thick): two layers that drift at different speeds, piling up towards the horizon
float o2CloudAt(vec3 d, float t) {
  float y = max(d.y, 0.0) + 0.11; vec2 uv = d.xz / y, w = vec2(0.021, 0.008) * t;
  float n = o2fbm(uv * 0.62 + w + vec2(3.1, 7.7)), n2 = o2fbm(uv * 1.9 + w * 2.1 + vec2(31.7, 12.3));
  return smoothstep(0.40, 0.70, n * 0.78 + n2 * 0.30);
}
// v11 owner27 sky: (o2SkyDeep: the whole of the new sky)
${SKY_GLSL}
// THE SKY in a direction (world axes). moonDisc: 1 = the moon's own disc is in it (the dome, the beads), 0 = only its light in the cloud (a mirror of the sky on a
// surface that the moon also lights as a lamp: the lamp's own highlight is the disc)
vec3 o2Sky(vec3 d, float t, float moonDisc) {
  if (uSkyOn > 0.5) return o2SkyDeep(d, t, moonDisc);      // v11 owner27 sky:
  float e = d.y, e0 = max(e, 0.0), low = exp(-e0 * 5.0), west = clamp(0.5 + 0.5 * dot(normalize(vec3(d.x, 0.0, d.z) + vec3(1e-5)), O2_WEST), 0.0, 1.0);      // (clamped: O2_WEST is a unit vector to 5 in 100,000, and straight away from it this factor was -0.00002: pow() of that is no number: a black hair-line stood in the sky on that bearing until round 6)
  vec3 c = (vec3(0.020, 0.031, 0.072) + vec3(0.034, 0.052, 0.100) * low) * uWSky.x;                 // the night
  c += (vec3(0.15, 0.29, 0.62) * low * pow(west, 3.0) * 1.25 + vec3(0.26, 0.42, 0.50) * exp(-e0 * 22.0) * pow(west, 6.0) * 0.6) * uWSky.y;      // the last blue, and its palest strip on the horizon
  // the place's own light on the low air: the wall's white to the north (+Z), sodium over the apron and the Register road
  float north = max(d.z, 0.0), sw = max(-0.8 * d.z + 0.3 * d.x, 0.0);
  c += vec3(0.20, 0.24, 0.30) * exp(-e0 * 9.0) * north * north * 0.5 + O2_SODIUM * 0.30 * exp(-e0 * 14.0) * sw * 0.5;
  float cl = o2CloudAt(d, t), am = acos(clamp(dot(d, uWMoonTo), -1.0, 1.0));
  // a cloud is lit from below by the place (warm, and warmer low down) and through by the moon (silver where it is thin, most round the moon)
  vec3 under = vec3(0.022, 0.026, 0.036) + vec3(0.100, 0.072, 0.046) * exp(-e0 * 4.0);
  vec3 silver = uWMoonCol * (1.25 * exp(-am * 3.6) + 0.08);
  c = mix(c, (under * (0.40 + 0.60 * cl) + silver * cl * (1.0 - 0.80 * cl) * 1.9) * uWSky.z, cl * 0.95);
  // a few stars in the gaps
  { vec3 q = d * 190.0, id = floor(q), fq = fract(q) - 0.5; float h = fract(sin(dot(id, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    c += vec3(0.80, 0.90, 1.0) * step(0.9968, h) * (1.0 - smoothstep(0.02, 0.20, length(fq))) * (0.3 + 2.0 * fract(h * 917.0)) * (1.0 - cl) * (1.0 - cl) * smoothstep(0.06, 0.40, e) * 0.8 * uWStars; }
  // THE MOON: shown, never clean (bible B.1.11, 4). A thin veil always drifts across it, and what is seen is the veil lit from behind: a bright uneven patch three
  // moons wide with a hotter heart. The disc's own edge is lost in it (soft from half its radius to twice), the veil's lumps cross it, and the ring in the mist
  // (a corona) stands only where the mist is: it is never a whole circle. (Until round 8 the disc had a hard edge: a clean small coin with a perfect ring.)
  { vec2 mq = vec2(dot(d, vec3(21.0, 3.0, 9.0)), dot(d, vec3(-7.0, 17.0, 5.0)));
    float mv = o2fbm(mq * 6.0 + vec2(0.9, 0.35) * t), veil = 0.35 + 0.5 * mv;
    float lump = o2fbm(mq * 15.0 + vec2(-1.3, 0.8) * t + vec2(5.2, 1.3));                                  // the veil's own lumps, half a moon wide, crossing it the other way
    float mist = smoothstep(0.30, 0.66, o2fbm(mq * 1.7 + vec2(0.13, 0.05) * t + vec2(11.0, 4.0)));       // where the mist that holds the ring is
    vec3 m = uWMoonCol * (moonDisc * ((1.0 - smoothstep(0.0022, 0.0092, am)) * 60.0 * exp(-2.2 * veil) * (0.40 + 1.2 * lump) + 7.0 * exp(-am * am / 0.00017) * (0.30 + 1.4 * lump)));
    m += uWMoonCol * (2.6 * exp(-am / 0.010) + 0.55 * exp(-am / 0.045) + 0.10 * exp(-am / 0.16)) * (0.5 + veil);
    float r0 = (am - 0.030) / 0.006, r1 = (am - 0.040) / 0.0075, r2 = (am - 0.072) / 0.012;
    m += (vec3(0.55, 0.75, 1.0) * exp(-r0 * r0) * 0.30 + vec3(1.0, 0.80, 0.56) * exp(-r1 * r1) * 0.42 + vec3(0.9, 0.8, 0.7) * exp(-r2 * r2) * 0.10) * (0.4 + 1.2 * veil) * (0.25 + 1.1 * mist);
    c += m * uWSky.w; }
  if (e < 0.0) c = mix(c, vec3(0.012, 0.015, 0.022), (1.0 - smoothstep(-0.06, 0.0, e)));
  return c;
}
// a standing cylinder: axis at c (x, z), radius R, from y = 0 to h. The ray starts outside it. -> distance (or -1), and the outward normal
float o2Cyl(vec3 ro, vec3 rd, vec2 c, float R, float h, out vec3 n) {
  n = vec3(0.0, 1.0, 0.0); vec2 o = ro.xz - c, d = rd.xz; float a = dot(d, d); if (a < 1e-9) return -1.0;
  float b = dot(o, d), cc = dot(o, o) - R * R, disc = b * b - a * cc; if (disc < 0.0) return -1.0;
  float t = (-b - sqrt(disc)) / a; if (t < 0.0) return -1.0;
  float y = ro.y + rd.y * t;
  if (y > h) { if (rd.y >= 0.0) return -1.0; float tc = (h - ro.y) / rd.y; vec2 pc = o + d * tc; return dot(pc, pc) < R * R ? tc : -1.0; }
  if (y < 0.0) return -1.0;
  vec2 p = (o + d * t) / R; n = vec3(p.x, 0.0, p.y); return t;
}
// the skin of a Register at p (normal n): wet gunmetal, ring over ring, each turning against the next; its pins. hero 1: THE Register (its pins one by one, fewer and
// fewer going down; the band of ring 27 under its floods); hero 0: an older one (stars = the share of its cells that are lights: a pillar of them)
vec3 o2Reg(vec3 p, vec3 n, vec3 rd, float t, float stars, float hero, float glare, float dist) {
  float k = 28.0 - floor(clamp(p.y, 0.0, 167.99) / 6.0), yr = p.y - (28.0 - k) * 6.0;
  float sp = abs(k - 27.0) < 0.5 ? 0.0 : (k > 27.5 ? -0.30 : (mod(k, 2.0) > 0.5 ? 1.0 : -1.0) * (0.32 + 0.055 * mod(k * 7.0, 11.0)));
  float u = atan(n.x, n.z) * 30.0 - sp * t;
  vec3 col = vec3(0.010, 0.012, 0.016) * (0.55 + 0.9 * o2n(vec2(floor(u / 1.2) * 3.7 + k * 9.1, floor(yr / 1.4) * 5.3)));
  col += uWMoonCol * (15.0 * 0.05 / 3.14159) * max(dot(n, uWMoonTo), 0.0);
  float F = 0.04 + 0.96 * pow(1.0 - clamp(dot(-rd, n), 0.0, 1.0), 5.0); skLod = 0.0; /* v11 owner27 sky: (a mirror of the sky as a broad light: no stars) */ col += o2Sky(reflect(rd, n), t, 0.0) * F * 0.55; skLod = 1.0;
  col *= 1.0 - 0.75 * smoothstep(5.72, 5.84, yr);
  float band = smoothstep(4.17, 4.23, yr) * (1.0 - smoothstep(5.72, 5.84, yr));
  if (hero > 0.5) {
    if (abs(k - 27.0) < 0.5) col += O2_SODIUM * band * 7.5 * (0.75 + 0.25 * o2n(vec2(u * 1.3, 2.0)));
    float dens = 520.0 * pow(max(27.5 - k, 0.0) / 26.5, 1.4) / 790.0;
    vec2 g = vec2(u, yr / 0.7), id = floor(g), fg = fract(g);
    if (yr < 4.2 && o2h(id + vec2(k * 37.0, k * 11.0)) < dens * 0.7) {
      vec2 c2 = vec2(0.2) + 0.6 * vec2(o2h(id * 1.7 + 5.0 + k), o2h(id * 2.3 + 9.0 - k)); float dm = length((fg - c2) * vec2(1.0, 0.7)), ra = max(0.0045, glare * dist);
      col += O2_WHITE * (60.0 * o2PointGain) * (1.0 - smoothstep(ra * 0.55, ra, dm)) * min(1.0, 0.35 / ra);
    }
  } else {
    float sparkle = 0.30 + 2.1 * pow(o2h(floor(vec2(u / 1.6, p.y / 1.1))), 3.0);
    col += O2_WHITE * stars * 5.2 * (1.0 - band) * step(yr, 4.2) * sparkle;
  }
  return col;
}
// the ground (y = 0): the wet apron and the yard: dark, mirror of the sky, pools of sodium light under the masts, the files of white helmets in the yard
vec3 o2Ground(vec3 p, vec3 rd, float t) {
  vec3 col = vec3(0.006, 0.007, 0.009), pool = vec3(0.0);
  for (int i = 0; i < ${N_MAST}; i++) { vec2 dd = p.xz - uWMast[i].xz; float h = uWMast[i].y, r2 = dot(dd, dd), d2 = r2 + h * h, cs = h / sqrt(d2);
    pool += O2_SODIUM * (uWMast[i].w * cs * cs / d2 * (1.0 - smoothstep(1.3 * h, 1.74 * h, sqrt(r2)))); }
  col += pool * (0.10 / 3.14159);
  if (p.z > 13.0 && p.z < 71.0 && abs(p.x) < 92.0) { float fx = abs(fract((p.x - 1.0) / 4.5 + 0.5) - 0.5) * 4.5;
    col += vec3(0.55, 0.58, 0.62) * (1.0 - smoothstep(0.14, 0.34, fx)) * (0.55 + 0.45 * step(0.5, fract(p.z / 1.15))) * (pool * (0.5 / 3.14159) + uWMoonCol * 0.9); }
  float F = 0.03 + 0.97 * pow(1.0 - clamp(-rd.y, 0.0, 1.0), 5.0); skLod = 0.0; /* v11 owner27 sky: */ col += o2Sky(reflect(rd, vec3(0.0, 1.0, 0.0)), t, 0.0) * F * 0.8; skLod = 1.0;
  return col;
}
// the wall (the plane z = 76): moonlit concrete and its slits of white light, 144 x 36, twelve in a hundred dark, his and the three beside it dark; the gate
vec3 o2Wall(vec3 p, float dist, float glare) {
  vec3 col = uWMoonCol * 0.50 * (0.70 + 0.30 * o2n(p.xy * 0.21));
  if (p.y < 7.8) { col *= 0.5; if (abs(p.x - 1.0) < 2.5 && p.y < 5.6) col = vec3(0.70, 0.85, 1.0) * 22.0; }
  else if (p.y < 159.0) { vec2 g = vec2(p.x / 3.0 + 0.5, (p.y - 7.8) / 4.2), id = floor(g), q = (fract(g) - vec2(0.5, 2.88 / 4.2)) * vec2(3.0, 4.2);
    float lit = step(0.12, o2h(id + 71.0)); if (abs(id.y - 9.0) < 0.5 && id.x > -3.5 && id.x < 0.5) lit = 0.0;
    vec2 hw = vec2(0.18, 0.50) + glare * dist; float m = (1.0 - smoothstep(hw.x * 0.6, hw.x, abs(q.x))) * (1.0 - smoothstep(hw.y * 0.8, hw.y, abs(q.y)));
    col += O2_WHITE * 30.0 * lit * m * (0.09 / (hw.x * hw.y)); }
  return col;
}
// THE PLACE along a ray from ro (O2 metres). glare: the least angular radius (radians) at which a point of light is drawn (a lens's own; an environment's texel)
vec3 o2World(vec3 ro, vec3 rd, float t, float glare, float moonDisc) {
  vec3 col = o2Sky(rd, t, moonDisc), n; float best = 1e9;
  if (rd.y < -1e-4 && ro.y > 0.0) { best = -ro.y / rd.y; col = o2Ground(ro + rd * best, rd, t); }
  if (rd.z > 1e-4 && ro.z < 75.9) { float tw = (76.0 - ro.z) / rd.z; vec3 p = ro + rd * tw; if (tw < best && abs(p.x) < 216.0 && p.y < 161.0 && p.y > 0.0) { best = tw; col = o2Wall(p, tw, glare); } }
  for (int i = 0; i < 4; i++) { float tc = o2Cyl(ro, rd, uWOld[i].xy, 30.0, 168.0, n); if (tc > 0.0 && tc < best) { best = tc; col = o2Reg(ro + rd * tc, n, rd, t, uWOld[i].z, 0.0, glare, tc); } }
  { float tc = o2Cyl(ro, rd, O2_REG, 30.0, 168.0, n); if (tc > 0.0 && tc < best) { best = tc; col = o2Reg(ro + rd * tc, n, rd, t, 0.0, 1.0, glare, tc); } }
  // the portal's board and the eye: white phosphor, both looking south (towards -Z)
  if (rd.z > 1e-4 && ro.z < ${f(B.centre[2])}) { float tb = (${f(B.centre[2])} - ro.z) / rd.z; vec3 p = ro + rd * tb; vec2 q = p.xy - vec2(${f(B.centre[0])}, ${f(B.centre[1])});
    if (tb < best && abs(q.x) < ${f(B.w / 2)} && abs(q.y) < ${f(B.h / 2)}) { best = tb; float l1 = step(abs(q.y - 0.55), 0.62) * step(abs(q.x), 3.5), l2 = step(abs(q.y + 0.85), 0.28) * step(abs(q.x), 4.0); col = vec3(0.012) + O2_WHITE * ${f(B.radiance)} * 0.5 * max(l1, l2); } }
  if (rd.z > 1e-4 && ro.z < ${f(E.at[2])}) { float te = (${f(E.at[2])} - ro.z) / rd.z; vec3 p = ro + rd * te; vec2 q = p.xy - vec2(${f(E.at[0])}, ${f(E.at[1])});
    if (te < best && abs(q.x) < ${f(E.w / 2)} && abs(q.y) < ${f(E.h / 2)}) { best = te; float open = max(1.0 - uWBlink, 0.04), el = length(q / vec2(6.6, 2.5 * open));
      col = vec3(0.010) + O2_WHITE * 18.0 * (1.0 - smoothstep(0.94, 1.0, el)) * smoothstep(1.15, 1.35, length(q) / max(open, 0.3)); } }
  // the air between, and the light in it (the haze's own profile; the moon's light in it has its forward peak: the air is bright round the moon)
  { float tau = best < 1e8 ? uWAir.x * best * exp(-uWAir.y * max(ro.y + rd.y * best * 0.5, 0.0)) : uWAir.x * exp(-uWAir.y * max(ro.y, 0.0)) * min(1.0 / (uWAir.y * max(rd.y, 0.0) + 0.0011), 900.0);
    float T = exp(-tau), g = uWAir.w, cm = dot(rd, uWMoonTo), den = max(1.0 + g * g - 2.0 * g * cm, 1e-3);
    col = col * T + (uWAirAmb + uWMoonCol * (uWAir.z * (1.0 - g * g) / (12.566 * den * sqrt(den)))) * (1.0 - T); }
  // the lamps that are seen as points of light
  if (uWLampGain > 0.0) for (int i = 0; i < ${N_LAMP}; i++) { vec3 v = uWLamp[i].xyz - ro; float d = length(v); if (d < best) { float a2 = 2.0 * (1.0 - dot(rd, v / d)), s = max(0.16 / d, glare);
      col += uWLampCol[i] * (uWLamp[i].w * uWLampGain * o2PointGain * exp(-a2 / (s * s)) * exp(-uWAir.x * d)); } }
  return col;
}`;
