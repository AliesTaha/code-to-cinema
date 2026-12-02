// steel.js (v11 r3 open2, `register`). THE LIGHT OF THE REGISTER, in one place: every heavy shader of the tower takes the light TABLE (src/open2/lights.js,
// through rig.lightsAt(frame)) as uniforms and never three's light loop (bible, section 6): the moon (and the tower's own shadow and each lip's), the night's
// fill, the gallery's sodium floods ALL ROUND ring 27 (the table's three and every other one: the same lamp every 2.4 m), the apron's masts, the cutting arc and
// the drill's burst; and the wet steel's two mirrors: the night sky and THE WALL OF TEN THOUSAND SLITS, which stands north of the tower and is what its wet face
// holds (a white lattice, blurred by the steel, sharp in the water on it).
//   UNIFORMS(rig)            the shared uniform objects (one set for every material of the system)
//   setLights(U, T, f, ...)  every sub-frame: the table's values for that instant
//   GLSL                     the chunk: noise, the environment, the lights, the wet-steel BRDF:  vec3 regShade(Surf s)
import * as THREE from 'three';
import { REGISTER, APRON, WALL, MOON, O2_ORIGIN } from '../map.js';

export function UNIFORMS() { const R = REGISTER, G = R.gallery, thH = Math.atan2(R.n[0], R.n[2]);
  return { uO2: { value: new THREE.Vector3(...O2_ORIGIN) }, uDrum: { value: new THREE.Vector4(R.centre[0], R.centre[1], thH, R.R) },
    uMoonTo: { value: new THREE.Vector3(...MOON.to) }, uMoonE: { value: new THREE.Vector3() }, uSkyA: { value: new THREE.Vector3() }, uGroundA: { value: new THREE.Vector3() },
    uArc: { value: new THREE.Vector4() }, uArcE: { value: new THREE.Vector4() },
    uFloodE: { value: new THREE.Vector3() }, uFlood: { value: new THREE.Vector4(G.floods.w, G.floods.y, 11.1, 0.3) },      // how far off the wall, its height, the height it is aimed at, the arc of the first one
    uMast: { value: APRON.masts.map(m => new THREE.Vector4(m[0], m[1], m[2], 6000)) }, uMastE: { value: new THREE.Vector3() },
    uWall: { value: new THREE.Vector4(WALL.z, WALL.x1, 30 * 0.88, 1) }, uWinCol: { value: new THREE.Vector3(0.84, 0.92, 1.0) },
    uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1920, 1080) }, uRot: { value: new Float32Array(32) }, uFrame: { value: 0 }, uHeat: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
    uStar: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) } }; }      // the released of ring 27: where the wet air before each bore shines (O2 metres), how brightly
/** The table's values at one instant (T = rig.lightsAt(f)). Whatever the table no longer holds keeps the value of bible B.1.5. */
export function setLights(U, T, f, engine) { const m = T.moon || { dir: MOON.dir, color: MOON.color, lux: 15 }, a = T.ambient || { sky: [0.050, 0.075, 0.130], ground: [0.020, 0.018, 0.016], level: 12 },
    fl = (T.floods && T.floods[0]) || { color: [1.0, 0.60, 0.24], cd: 2000 }, masts = T.apronMasts || [], ms = masts[0] || { color: [1.0, 0.60, 0.24] }, arc = T.arc || { pos: [0, -99, 0], color: [1, 0.74, 0.46], cd: 0, range: 2.5 }, win = T.windows || { color: [0.84, 0.92, 1.0], radiance: 30, dark: 0.12 };
  U.uMoonTo.value.set(-m.dir[0], -m.dir[1], -m.dir[2]); U.uMoonE.value.set(m.color[0] * m.lux, m.color[1] * m.lux, m.color[2] * m.lux);
  U.uSkyA.value.set(a.sky[0] * a.level, a.sky[1] * a.level, a.sky[2] * a.level); U.uGroundA.value.set(a.ground[0] * a.level, a.ground[1] * a.level, a.ground[2] * a.level);
  U.uArc.value.set(arc.pos[0], arc.pos[1], arc.pos[2], arc.range || 2.5); U.uArcE.value.set(arc.color[0] * arc.cd, arc.color[1] * arc.cd, arc.color[2] * arc.cd, arc.cd);
  U.uFloodE.value.set(fl.color[0] * fl.cd, fl.color[1] * fl.cd, fl.color[2] * fl.cd); U.uMastE.value.set(ms.color[0], ms.color[1], ms.color[2]);
  U.uMast.value.forEach((v, i) => { const L = masts[i]; if (L) v.set(L.pos[0], L.pos[1], L.pos[2], L.cd); else v.w = 0; });
  U.uWall.value.z = win.radiance * (1 - (win.dark || 0)); U.uWinCol.value.set(win.color[0], win.color[1], win.color[2]);
  U.uTime.value = f / 24; U.uFrame.value = f; if (engine) U.uRes.value.set(engine.width, engine.height); }

export const GLSL = /* glsl */`
#define PI 3.14159265
uniform vec3 uO2, uMoonTo, uMoonE, uSkyA, uGroundA, uFloodE, uMastE, uWinCol; uniform vec4 uDrum, uArc, uArcE, uFlood, uWall; uniform vec4 uMast[5];
uniform float uTime, uFrame; uniform vec2 uRes;
vec3 safe(vec3 c) { return (any(isnan(c)) || any(isinf(c))) ? vec3(0.0) : max(c, vec3(0.0)); }
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
// (a sum of octaves that stops where an octave would be smaller than the pixel: 'px' = the pixel's footprint in the units of p)
float fbm(vec2 p, float px) { float a = 0.5, s = 0.0, f = 1.0; for (int i = 0; i < 5; i++) { float w = a * clamp(1.0 - px * f * 1.6, 0.0, 1.0); s += w * (vnoise(p * f) - 0.5); f *= 2.03; a *= 0.5; if (px * f > 0.7) break; } return s; }
// ---- what the wet steel mirrors -----------------------------------------------------------------------------------------------------------------------------
// the night: the table's fill as a sky (brighter low, brightest low in the west: the last blue) and a dark wet ground
vec3 skyEnv(vec3 d) { float up = d.y, low = exp(-max(up, 0.0) * 3.6), west = 0.5 + 0.5 * (0.75 * d.x + 0.66 * d.z);
  vec3 skyC = mix(vec3(dot(uSkyA, vec3(0.3333))), uSkyA, 0.80); vec3 sky = skyC / PI * (0.55 + 1.9 * low * (0.30 + 0.70 * west)), gnd = uGroundA / PI * 3.0 + skyC / PI * 0.10;
  // the moon stands in thin cloud and haze: a glow of some twenty degrees round it (what the tower's wet limb mirrors at a grazing view: the moon itself is the direct light's)
  float md = max(dot(d, uMoonTo), 0.0); sky += uMoonE * (0.010 * pow(md, 10.0) + 0.07 * pow(md, 70.0));
  return mix(gnd, sky, smoothstep(-0.10, 0.05, up)); }
// THE WALL: ten thousand slits of white light, 100 m north of the tower: a ray from p along d meets it or not. 'blur' = the half angle of what is mirrored (radians).
// The wall stands in the night's haze and the city goes on past its two ends (its wings, the skyline): its mirror image has no hard edge, and a low glow lies north.
vec3 cityEnv(vec3 p, vec3 d, float blur) { if (uWall.w < 0.5) return vec3(0.0); float north = smoothstep(-0.25, 0.35, d.z), glow = north * exp(-max(d.y, 0.0) * 5.0) * (1.0 - smoothstep(-0.30, 0.0, -d.y - 0.3)) * 0.16;
  vec3 c = uWinCol * glow * uWall.z * 0.03; if (d.z < 0.02) return c; float t = (uWall.x - p.z) / d.z; vec3 h = p + d * t; float soft = 14.0 + t * blur * 2.0;
  float inside = smoothstep(-uWall.y - 60.0, -uWall.y + soft, h.x) * (1.0 - smoothstep(uWall.y - soft, uWall.y + 60.0, h.x)) * smoothstep(7.8 - soft * 0.3, 10.5 + soft * 0.2, h.y) * (1.0 - smoothstep(157.0 - soft * 0.5, 161.0 + soft * 0.5, h.y)); if (inside <= 0.0) return c;
  vec2 f = (fract(vec2(h.x / 3.0, (h.y - 10.68) / 4.2) + 0.5) - 0.5) * vec2(3.0, 4.2); vec2 fp = clamp(vec2(t * blur + 0.05), vec2(0.0), vec2(1.5, 2.1));
  vec2 cv = clamp((min(f + fp, vec2(0.18, 0.5)) - max(f - fp, vec2(-0.18, -0.5))) / (2.0 * fp), 0.0, 1.0);
  float lit = step(0.12, h21(floor(vec2(h.x / 3.0 + 0.5, (h.y - 10.68) / 4.2 + 0.5)))); lit = mix(lit, 0.88, clamp(fp.x / 1.5, 0.0, 1.0));
  float T = exp(-t * 0.0045); return c + uWinCol * uWall.z / 0.88 * cv.x * cv.y * lit * inside * T + (uSkyA / PI) * 1.2 * (1.0 - T) * inside; }
vec3 envAt(vec3 p, vec3 d, float blur) { return skyEnv(d) + cityEnv(p, d, blur); }
// ---- the lights of the table ------------------------------------------------------------------------------------------------------------------------------
float ggxD(float nh, float a) { float a2 = a * a, q = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * q * q + 1e-7); }
float smithV(float nv, float nl, float a) { float k = a * 0.5 + 0.02; return 0.25 / ((nv * (1.0 - k) + k) * (nl * (1.0 - k) + k)); }
struct Surf { vec3 p; vec3 N; vec3 Ng; vec3 V; vec3 albedo; vec3 f0; float rough; float coat; float occ; float flood; float moonShade; };
// one light on the surface: E = its irradiance colour at normal incidence, L = the way to it
vec3 litBy(Surf s, vec3 L, vec3 E) { float nl = dot(s.N, L); if (nl <= 0.0) return vec3(0.0); vec3 H = normalize(L + s.V); float nv = max(dot(s.N, s.V), 0.02), nh = max(dot(s.N, H), 0.0), vh = max(dot(s.V, H), 0.0);
  float a = max(s.rough * s.rough, 0.003), fr = pow(1.0 - vh, 5.0); vec3 F = s.f0 + (1.0 - s.f0) * fr; float Fc = (0.02 + 0.98 * fr) * s.coat;
  vec3 spec = F * ggxD(nh, a) * smithV(nv, nl, a) * (1.0 - Fc) + vec3(Fc) * ggxD(nh, 0.0045) * smithV(nv, nl, 0.02);
  return (s.albedo / PI * (1.0 - Fc) + min(spec, vec3(60.0))) * E * nl; }
// the gallery's floods: the same hooded lamp every 2.4 m round ring 27, on the outer kerb, aimed up and in at the band (the table's three are three of them)
// THE FLOODS ARE BARN-DOORED TO THE CAST BAND (bible B.1.11, 5): two door edges before each lamp; their shadows are planes through the lamp. The lower one meets the
// wall at the band's foot (y 10.2): a HARD edge: no flood on the names ("the names are lit by the cut's heat, the stars and the sky"). The upper one meets it at
// the lip's top (12.05) and is soft (0.4 m): nothing of ring 26 above is lit but its first hand's breadth. rp: metres off the wall's own radius.
float floodDoors(float y, float rp) { float t = clamp((uFlood.x - rp) / uFlood.x, 0.0, 1.0), yL = uFlood.y + (10.2 - uFlood.y) * t, yU = uFlood.y + (12.05 - uFlood.y) * t;
  return smoothstep(-0.012, 0.012, y - yL) * (1.0 - smoothstep(0.0, 0.40, y - yU)); }
vec3 floods(Surf s) { if (s.flood <= 0.0 || s.p.y < 7.0 || s.p.y > 19.0) return vec3(0.0); vec2 q = s.p.xz - uDrum.xy; float th = atan(q.x, q.y), arc = (th - uDrum.z) * uDrum.w; arc -= 6.2831853 * uDrum.w * floor(arc / (6.2831853 * uDrum.w) + 0.5);
  float k0 = floor((arc - uFlood.w) / 2.4 + 0.5), rp = length(q) - uDrum.w; vec3 sum = vec3(0.0);
  for (int i = -1; i <= 1; i++) { float a = uDrum.z + (uFlood.w + (k0 + float(i)) * 2.4) / uDrum.w; vec2 e = vec2(sin(a), cos(a)); vec3 lp = vec3(uDrum.xy.x + (uDrum.w + uFlood.x) * e.x, uFlood.y, uDrum.xy.y + (uDrum.w + uFlood.x) * e.y), ax = normalize(vec3(-uFlood.x * e.x, uFlood.z - uFlood.y, -uFlood.x * e.y));
    vec3 Lv = lp - s.p; float d2 = dot(Lv, Lv), d = sqrt(d2); vec3 L = Lv / d; float ca = dot(-L, ax), cone = smoothstep(cos(0.42), cos(0.42 * 0.75), ca), rng = clamp(1.0 - pow(d / 14.0, 4.0), 0.0, 1.0);
    sum += litBy(s, L, uFloodE * cone * rng * rng / max(d2, 0.01)); }
  return sum * floodDoors(s.p.y, rp) * s.flood; }
vec3 masts(Surf s) { if (s.p.y > 17.0) return vec3(0.0); vec3 sum = vec3(0.0);
  for (int i = 0; i < 5; i++) { vec3 Lv = uMast[i].xyz - s.p; float d2 = dot(Lv, Lv); if (d2 > 2025.0) continue; float d = sqrt(d2); vec3 L = Lv / d; float cone = smoothstep(0.50, 0.90, L.y), rng = clamp(1.0 - pow(d / 45.0, 4.0), 0.0, 1.0);
    sum += litBy(s, L, uMastE * uMast[i].w * cone * rng * rng / d2); } return sum; }
vec3 arcLight(Surf s) { if (uArcE.w <= 0.0) return vec3(0.0); vec3 Lv = uArc.xyz - s.p; float d2 = dot(Lv, Lv); if (d2 > uArc.w * uArc.w) return vec3(0.0); float d = sqrt(d2), rng = clamp(1.0 - pow(d / uArc.w, 4.0), 0.0, 1.0);
  return litBy(s, Lv / d, uArcE.rgb * rng * rng / max(d2, 4e-5)); }
// everything: the two mirrors (the steel's, blurred; the water's, sharp), the fill, the moon, the lamps
vec3 regShade(Surf s) { float nv = max(dot(s.N, s.V), 0.0), fr = pow(1.0 - nv, 5.0); vec3 R = reflect(-s.V, s.N);
  float a = s.rough * s.rough, Fc = (0.02 + 0.98 * fr) * s.coat; vec3 F = s.f0 + (max(vec3(1.0 - s.rough), s.f0) - s.f0) * fr;
  vec3 c = envAt(s.p, R, a * 1.6 + 0.004) * F * (1.0 - Fc) * s.occ + envAt(s.p, R, 0.004) * Fc * s.occ;
  c += s.albedo / PI * mix(uGroundA, uSkyA, 0.5 + 0.5 * s.N.y) * s.occ * (1.0 - Fc);
  if (s.moonShade > 0.0) c += litBy(s, uMoonTo, uMoonE * s.moonShade);
  c += floods(s) + masts(s) + arcLight(s);
  return c; }
// the tower's own shadow in the moon and the shadow each ring's lip lays on the ring under it. q = the point's place in its ring: x = metres under the ring's top
// is a point (anywhere near the tower) in the moon, or in the tower's shadow?
float moonTower(vec3 p) { vec2 q = p.xz - uDrum.xy; float hz = length(uMoonTo.xz); vec2 d = uMoonTo.xz / hz; float t = -dot(q, d); vec2 c = q + d * t; float r2 = dot(c, c), R2 = (uDrum.w + 0.3) * (uDrum.w + 0.3);
  if (t < 0.0 || r2 > R2) return 1.0; float te = t - sqrt(R2 - r2), h = p.y + te / hz * uMoonTo.y; return h > 171.0 ? 1.0 : smoothstep(R2 * 0.985, R2, r2); }
float moonOnDrum(vec3 p, vec3 Nr, float under, float out0) { float nl = dot(Nr, uMoonTo); if (nl <= 0.0) return 0.0; float hz = length(uMoonTo.xz), ch = max(dot(normalize(Nr.xz), uMoonTo.xz / hz), 0.02);
  float reach = max(0.30 - out0, 0.0) * uMoonTo.y / (hz * ch); return smoothstep(0.0, 0.10, nl) * smoothstep(reach - 0.02, reach + 0.05, under); }
`;

/** A plain wet-steel (or lacquer, or glass) material for the tower's fittings: the gallery, the crown, housings. It takes the same table.
 *  o: { albedo, f0, rough, coat, emit [r, g, b] (its own radiance), flood (1: the gallery's floods reach it), grate (a grating: holes cut by a pattern in its uv),
 *       wet (0..1: how much its roughness is broken by runs of water), side } */
export function steelMaterial(U, o = {}) { const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);
  return new THREE.ShaderMaterial({ side: o.side ?? THREE.FrontSide, uniforms: { ...U, uAlb: { value: v3(o.albedo || [0.035, 0.038, 0.044]) }, uF0: { value: v3(o.f0 || [0.38, 0.41, 0.46]) }, uRough: { value: o.rough ?? 0.36 }, uCoat: { value: o.coat ?? 0.8 }, uEmit: { value: v3(o.emit || [0, 0, 0]) }, uFl: { value: o.flood ?? 1 }, uWet: { value: o.wet ?? 1 }, uGrate: { value: o.grate ? 1 : 0 } },
    vertexShader: /* glsl */`uniform vec3 uO2; varying vec3 vP, vN, vL; varying vec2 vUV;
      void main() { vUV = uv; vL = position;
        #ifdef USE_INSTANCING
        mat4 im = instanceMatrix;
        #else
        mat4 im = mat4(1.0);
        #endif
        vec4 w = modelMatrix * (im * vec4(position, 1.0)); vP = w.xyz - uO2; vN = normalize(mat3(modelMatrix) * (mat3(im) * normal)); gl_Position = projectionMatrix * (modelViewMatrix * (im * vec4(position, 1.0))); }`,
    fragmentShader: /* glsl */`
      ${GLSL}
      uniform vec3 uAlb, uF0, uEmit; uniform float uRough, uCoat, uFl, uWet, uGrate; varying vec3 vP, vN, vL; varying vec2 vUV;
      void main() { vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 V = normalize(cameraPosition - (vP + uO2)); float px = max(length(fwidth(vP)), 1e-4);
        if (uGrate > 0.5) { vec2 g = abs(fract(vUV / vec2(0.034, 0.10)) - 0.5); float bar = max(smoothstep(0.34, 0.40, g.x), smoothstep(0.42, 0.46, g.y)); float fade = clamp(px / 0.012, 0.0, 1.0); if (mix(bar, 0.45 + 0.1 * h21(gl_FragCoord.xy), fade) < 0.42 + 0.0 * fade) discard; }
        float n1 = fbm(vP.xz * 3.0 + vP.y * 2.0, px * 3.0), n2 = fbm(vec2(dot(vP.xz, vec2(37.0, 19.0)), vP.y * 2.2 - uTime * 0.3), px * 40.0);
        Surf s; s.p = vP; s.Ng = N; s.V = V; s.N = normalize(N + vec3(n2, 0.0, n2) * 0.05 * uWet / (1.0 + px * 60.0)); s.albedo = uAlb * (1.0 + 0.5 * n1); s.f0 = uF0; s.rough = clamp(uRough + 0.25 * n1 * uWet, 0.04, 0.95); s.coat = uCoat; s.occ = 1.0; s.flood = uFl;
        s.moonShade = dot(N, uMoonTo) > 0.0 ? moonTower(vP) : 0.0;
        vec3 c = safe(regShade(s)) + uEmit; gl_FragColor = vec4(c, dot(uEmit, vec3(1.0)) > 0.0 ? 0.0 : 1.0); }` }); }
