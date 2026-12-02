// v11 owner10 eye: holoeye.js: THE EYE as the owner asked for it on 30 Nov ("a good blue, futuristic, three-dimensional hologram of an all-seeing, omnipotent
//   eye ... the false virtual god of these robots, as it monitors them and is all-seeing and is magnificently animated").
// v11 owner18 eye2: REBUILT. The owner, eighteenth block: "this three-dimensional eye should be drawn much, much better ... significantly stronger, with richer
//   detail and more complex detail ... Right now, it's better, but it's still shitty." What it is now, from the inside out (everything in eye radii):
//     the core      a point of white fire at the bottom of the pupil's shaft, with six slow blades of light: what looks out of it
//     the shaft     nine broken rings going down into the dark behind the pupil, each turning its own way
//     the iris      SIX layers at six real depths, all seen THROUGH THE CORNEA: one shader on the cornea's dome refracts the line of sight (n = 1.33) and meets each
//                   layer where that bent ray strikes it, so the layers slide over one another as the eye or the lens moves, and the whole iris swims and swells
//                   under the glass as a real one does. Front to back: hair filaments; the collarette's jagged crown, the pupil's ruff and its hard rim; the
//                   stroma (cords, crypts, furrows, light running inward along the cords); nine rings of machined arcs, each turning; a ring of spokes with
//                   packets of light travelling them; a field of sensor points that wake and sleep. The iris is a shallow funnel that falls towards the pupil.
//     the cornea    a dome of glass: a hard rim of light, scan lines, two window lights that slide over it as it turns, a caustic thrown across the iris
//     the ball      three shells one inside the other: a geodesic cage of 720 cells (cells wake singly; a band of light travels it; the cells round the socket
//                   burn), a film of veins that run to the iris (faint in blue; they fill when it is red), a graticule that turns the other way with a band
//                   that climbs it. Each shell is cut away round the iris: it sits in a socket and the socket turns with it.
//     the lids      contours of light, an almond (it is an eye from the far end of the hall, not a target); the upper one comes down when it glares
//     instruments   three orbits: a graduated band with a node that travels it; a hair ring carrying three sensor pods (wire octahedra in gimbal rings), each
//                   holding a hair of light on the pupil; four bracket arcs with two small panels of moving traces (no letters anywhere: it is wordless)
//     its look      a cone of lit air that leaves the pupil along the line of sight, with rings travelling out along it: where it looks can be seen from the door;
//                   two fans of scan light that sweep the hall under it
//     in anger      (red) the pupil shuts to a point, the core burns, the veins fill, a corona of spikes stands out round the iris, the upper lid comes down
//     in the air    motes that drift up through it, a shock ring that leaves it when it gives an order, a dark body behind it (it puts out what hangs behind it), a soft bloom
//     under it      the emitters that project it: housings with a lit lens, and their beams
//   It TURNS (iris, pupil, cornea and its look are one body that yaws and pitches inside the ball; the shells' socket and the veins go with it): aim(point).
//   It never blinks. Everything is additive light except the void, the dark body and the emitters' housings. No scene lights are used.
//   A pure function of t and of what aim / setState last set. No Math.random: everything is hashed from `seed`.
//
//   import { createHoloEye } from '/src/world/holoeye.js';
//   const eye = createHoloEye({ radius: 3, emitters: [[-11, 1.6, -3.4], ...] });      // emitters: where the projectors stand, metres from the eye's centre, in the group's axes
//   parent.add(eye.group); eye.group.position.set(...);                                  // the group's +Z is "out of the wall"; it looks along +Z when aimed at nothing
//   each sub-frame: eye.setState({ ... }); eye.aimWorld([x, y, z]); eye.update(t);
// setState fields: level 0..1.5 (its light), pupil 0..1 (0 = pinpoint, 1 = wide), open 0.5..1.3 (the lids), red 0..1 (the hall has gone red), pulse 0..1 (an order
//   is being given: the shock ring's travel), alert 0..1 (rim hotter, cells wake faster), gain (a multiplier on everything, for the place it hangs in),
//   beam 0..1 (its look made visible: the cone from the pupil), glare 0..1 (the upper lid comes down).
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
function hash01(a, b) { let h = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; }

export const HOLO = { iris: 0.56, zIris: 0.80 };      // in eye radii: the iris's radius and how far before the centre its front layer lies
const CZ = 0.255, CR = 0.80, CCAP = 0.887;             // the cornea: its sphere's centre (on the axis), its radius, the half-angle of its cap
const SOCKET = 0.728;                                  // cos of the half-angle of the hole the shells leave round the iris (43 degrees)

const VERT = /* glsl */`
varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL;
void main() { vUv = uv; vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * normal);
  vCamL = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// (cells: a mesh whose every triangle knows its own corners, its centre and a number of its own)
const CELL_VERT = /* glsl */`
attribute vec3 aBary, aCen; attribute float aRnd; varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL, vB, vCen; varying float vRnd;
void main() { vUv = uv; vL = position; vB = aBary; vCen = aCen; vRnd = aRnd; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * normal);
  vCamL = vec3(0.0); gl_Position = projectionMatrix * viewMatrix * w; }`;
const HEAD = /* glsl */`precision highp float;
uniform float uTime, uLevel, uPupil, uSeed, uRot, uGain, uPulse, uAlert, uA, uScan, uRed, uBeam, uCut; uniform int uKind; uniform vec3 uCA, uCB, uCC, uCD, uGazeL; uniform vec4 uLids;
varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL;
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 h23(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
float pn(vec2 p, float per) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float x0 = mod(i.x, per), x1 = mod(i.x + 1., per);
  return mix(mix(h21(vec2(x0, i.y)), h21(vec2(x1, i.y)), f.x), mix(h21(vec2(x0, i.y + 1.)), h21(vec2(x1, i.y + 1.)), f.x), f.y); }
float sst(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float ridge(float n, float p) { return pow(1. - abs(2. * n - 1.), p); }
float lod(float c) { return 1. - sst(.3, .9, c); }                 // c = how many cells of a pattern one pixel spans: the pattern fades to its mean before it can crawl
float gline(float x, float px) { float w = max(fwidth(x), 1e-5) * px; return 1. - sst(w * .5, w * 1.5, abs(fract(x - .5) - .5)); }      // a line px pixels wide at every whole x
// a hologram is drawn in lines and is never quite steady: scan lines fixed in the air (uScan lines a metre), a slow breath, a fast shimmer
float holo() { return (.84 + .16 * sin(vW.y * uScan - uTime * 2.6)) * (1. + .035 * sin(uTime * 39. + vW.y * .9) + .03 * sin(uTime * 1.7)); }
`;
// ---- THE CORNEA AND EVERYTHING SEEN THROUGH IT (iris, pupil, shaft, core). Drawn on the cornea's dome; body axes, eye radii.
const CORE = HEAD + /* glsl */`
uniform float uZI, uCZ, uFun;
// where the bent ray T from P meets the layer whose rim lies at depth z (the iris is a shallow funnel: it falls by uFun towards the axis)
vec2 hit(vec3 P, vec3 T, float z) { float t = (z - P.z) / T.z; vec2 q = P.xy + T.xy * t; t = (z - uFun * (1. - clamp(length(q) / uA, 0., 1.)) - P.z) / T.z; return P.xy + T.xy * t; }
void main() {
  vec3 Vd = normalize(vL - vCamL), N = normalize(vL - vec3(0., 0., uCZ)); float ndv = -dot(N, Vd); if (ndv <= 0.) discard;
  vec3 T = refract(Vd, N, .752); T.z = min(T.z, -.08);
  float rp = uPupil, t = uTime, hot = max(uRed, .5 * uAlert);
  vec2 q0 = hit(vL, T, uZI), q1 = hit(vL, T, uZI - .035), q2 = hit(vL, T, uZI - .08), q3 = hit(vL, T, uZI - .14), q4 = hit(vL, T, uZI - .21), q5 = hit(vL, T, uZI - .30);
  float px = max(length(fwidth(q2)), 1e-5);                         // one pixel, in eye radii, on the iris
  vec3 c = vec3(0.);
  // ---- 0: hair filaments, in front of everything
  { float r = length(q0) / uA, s = (r - rp) / (1. - rp), a = atan(q0.y, q0.x) / 6.2831853 + .5 + t * .006, aw = px / (6.2831853 * max(r * uA, .03)), on = step(0., s) * step(r, 1.);
    float wp = pn(vec2(a * 20., s * 3.), 20.) - .5, f2 = pn(vec2(a * 150. + 2. * wp, s * 2.2 + 3.), 150.), f3 = pn(vec2(a * 310. + 3. * wp, s * 3. + 9.), 310.), l2 = lod(150. * aw), l3 = lod(310. * aw);
    float fil = ridge(f2, 6.) * l2 + .7 * ridge(f3, 8.) * l3 + .08 * (1. - l2) + .045 * (1. - l3);
    float e = fil * (.25 + 1.2 * pn(vec2(a * 40., s * 1.2 + uSeed), 40.)) * sst(0., .05, s) * sst(1., .9, s) * (1. + 1.6 * exp(-s * 7.));
    c += mix(uCB, uCA, .45) * (e * on * 1.5); }
  // ---- 1: the collarette's crown, the pupil's ruff, its hard rim
  float r1 = length(q1) / uA;
  { float r = r1, s = (r - rp) / (1. - rp), a = atan(q1.y, q1.x) / 6.2831853 + .5 - t * .004, aw = px / (6.2831853 * max(r * uA, .03)), on = step(0., s) * step(r, 1.);
    float tri = abs(fract(a * 44.) - .5) * 2., cs = .30 + .055 * (tri - .5) + .04 * (pn(vec2(a * 9., 1.7), 9.) - .5), lc = lod(44. * aw * 2.), wc = max(.011, 1.3 * px / (uA * (1. - rp)));
    float crown = exp(-pow((s - cs) / wc, 2.)) * (.011 / wc) * lc + .28 * exp(-pow((s - .30) / .05, 2.)) * (1. - lc);
    float lr = lod(260. * aw), ruff = (ridge(pn(vec2(a * 260., 1.), 260.), 3.) * lr + .3 * (1. - lr)) * exp(-s * 22.) * 1.6;
    float bl = fract(a * 14. + s * 1.5 - rp * 2.2), blade = (sst(.06, 0., bl) + sst(.97, 1., bl)) * sst(.5, .06, s) * lod(14. * aw * 6.);      // the leaves of the aperture
    float wr = max(.006, 1.2 * px), rim = exp(-pow((r - rp) * uA / wr, 2.)) * (1. + .6 * (.006 / wr));
    c += uCB * ((crown * 1.15 + ruff * .7 + blade * .75) * on + rim * 2.4 * step(r, 1.02)); }
  // ---- 2: the stroma: cords and fibres, crypts, furrows; light runs inward along the cords; a caustic lies across it
  { float r = length(q2) / uA, s = (r - rp) / (1. - rp), a = atan(q2.y, q2.x) / 6.2831853 + .5 + t * .0025, aw = px / (6.2831853 * max(r * uA, .03)), on = step(0., s) * step(r, 1.);
    float w1 = pn(vec2(a * 14., s * 2. + 5.), 14.) - .5, f1 = pn(vec2(a * 34. + 1.6 * w1, s * 1.5 + 11.), 34.), f2 = pn(vec2(a * 78. + 2.5 * w1, s * 2.6 + 23.), 78.), l1 = lod(34. * aw), l2 = lod(78. * aw);
    float fib = sst(.3, .95, ridge(f1, 2.) * .62 * l1 + ridge(f2, 3.) * .5 * l2 + .2 * (1. - l1) + .1 * (1. - l2));
    float crypt = sst(.56, .74, pn(vec2(a * 22., s * 5. + 5.), 22.)) * sst(.24, .36, s) * (1. - sst(.55, .85, s)) * lod(22. * aw);
    float fur = sst(.75, 1., sin((s + .04 * pn(vec2(a * 6., 3.), 6.)) * 52.) * .5 + .5) * sst(.55, .7, s);
    float id = floor(a * 34.), flow = pow(.5 + .5 * sin(6.2831853 * (s * 1.4 + h21(vec2(id, 7.)) * 3. + t * (.10 + .22 * h21(vec2(id, 9.))) * (1. + hot))), 14.) * l1;
    vec2 d2 = normalize(q2 + 1e-5); float caust = sst(.35, 1., dot(d2, vec2(.56, -.83))) * exp(-pow((r - .78) / .16, 2.));
    float e = (.05 + fib) * (1. - .9 * crypt) * (1. - .45 * fur) * (1. + 2.2 * flow) * sst(1., .93, s) * sst(0., .03, s) * (1. + 1.5 * caust);
    c += mix(uCA, uCB, .55 * flow + .35 * caust) * (e * on * 1.55); }
  // ---- 3: rings of machined arcs, each turning at its own rate and its own way
  { float r = length(q3) / uA, s = (r - rp) / (1. - rp), a = atan(q3.y, q3.x) / 6.2831853 + .5, aw = px / (6.2831853 * max(r * uA, .03)), on = step(0., s) * step(r, .96);
    float n = 9., x = s * n, i = floor(x), fx = fract(x) - .5; vec3 h = h23(vec2(i, uSeed + 5.));
    float m = floor(6. + h.x * 30.), aa = (a + t * (h.y - .5) * .07 + .004 * hot * sin(t * 11. + i)) * m, id = mod(floor(aa), m), fa = fract(aa), la = lod(m * aw * 4.);
    float seg = step(.40, h21(vec2(id, i * 7. + 1.))), cut = sst(0., .05, fa) * sst(1., .95, fa);
    float ln = sst(.17, .05, abs(fx)), tick = step(.5, h.z) * sst(.07, .02, abs(fa - .5)) * sst(.46, .3, abs(fx));
    float e = mix(.55 * ln * (.45 + h.z), seg * cut * ln * (.45 + h.z) + .5 * tick * seg, la);
    c += uCC * (e * on * 1.5); }
  // ---- 4: spokes, each between two radii of its own, with a node at either end; packets of light travel them
  { float r = length(q4) / uA, s = (r - rp) / (1. - rp), a = atan(q4.y, q4.x) / 6.2831853 + .5 - t * .009, aw = px / (6.2831853 * max(r * uA, .03)), on = step(0., s) * step(r, .93);
    float n4 = 56., ax = a * n4, ia = mod(floor(ax), n4), fa = fract(ax) - .5; vec3 h4 = h23(vec2(ia, uSeed + 2.)); float s0 = .04 + h4.x * .45, s1 = min(s0 + .22 + .5 * h4.y, .97);
    float spoke = sst(.10, .03, abs(fa)) * step(s0, s) * step(s, s1), node = exp(-(pow(fa / .16, 2.) + pow((s - s1) / .014, 2.))) + exp(-(pow(fa / .16, 2.) + pow((s - s0) / .014, 2.)));
    float pk = exp(-pow((fract(s * 1.2 - t * (.18 + .3 * h4.z) * (1. + hot) + h4.x * 5.) - .5) / .07, 2.));
    c += mix(uCC, uCB, pk) * ((spoke * (.30 + 1.9 * pk) + node * 1.5) * lod(n4 * aw * 3.) * on * 1.1); }
  // ---- 5: the back plate: a field of sensor points that wake and sleep
  { float r = length(q5) / uA, s = (r - rp * .8) / (1. - rp * .8), a = atan(q5.y, q5.x) / 6.2831853 + .5 + t * .003, aw = px / (6.2831853 * max(r * uA, .03)), on = step(0., s) * step(r, .9);
    vec2 g = vec2(a * 120., s * 15.), ig = vec2(mod(floor(g.x), 120.), floor(g.y)), fg = fract(g) - .5; float hh = h21(ig + 3.);
    float tw = pow(.5 + .5 * sin(t * (.7 + 2.6 * hh) + 40. * h21(ig + 7.)), 5.);
    c += uCD * (exp(-dot(fg, fg) * 15.) * (.12 + tw) * lod(120. * aw * 2.) * on * 1.7 + .05 * on); }
  // ---- through the pupil: the shaft's rings, and the core at the bottom of it
  if (r1 < rp) { float e = 0.;
    for (int k = 1; k <= 9; k++) { float fk = float(k), zk = uZI - uFun - .03 - .072 * fk; vec2 q = vL.xy + T.xy * ((zk - vL.z) / T.z);
      float rk = uA * rp * (1. - .085 * fk) * (1. + .012 * sin(t * .9 - fk * .8)), d = length(q) - rk, w = max(.0045, 1.1 * px);
      float ak = atan(q.y, q.x) / 6.2831853 + .5 + t * .013 * (mod(fk, 2.) * 2. - 1.) * (1. + .3 * fk), nseg = 6. + 2. * fk, seg = step(.3, h21(vec2(mod(floor(ak * nseg), nseg), fk + uSeed)));
      e += exp(-d * d / (w * w)) * (.0045 / w + .4) * pow(1. - fk / 11., 2.) * (.3 + .7 * seg); }
    c += mix(uCC, uCB, .4) * (e * 1.2);
    vec2 qc = vL.xy + T.xy * ((uZI - .86 - vL.z) / T.z); float d = length(qc), an = atan(qc.y, qc.x);
    float beat = .75 + .25 * sin(t * mix(2.1, 7.5, uRed)) + .1 * sin(t * 23.);
    float star = pow(abs(cos(an * 3. + t * .21)), 60.) * exp(-d / .075) * .7 + pow(abs(cos(an * 3. - t * .13 + .5)), 24.) * exp(-d / .035) * .5;
    float core = exp(-d * d / .0007) * 3.2 + exp(-d * d / .01) * .32 + star;
    c += mix(uCB, vec3(1.), .5) * (core * beat * (.55 + 2.2 * hot)); }
  { float al = atan(vL.y, vL.z); c *= mix(.10, 1., sst(uLids.x + .035, uLids.x - .025, al) * sst(-uLids.y - .035, -uLids.y + .025, al)); }      // (under a lid the iris is put out)
  // ---- the glass itself: a hard rim, scan lines, two window lights that slide over it as it turns
  float rim = pow(1. - ndv, 3.5), lines = .5 + .5 * sin(vW.y * uScan * 2.1 + t * 1.3);
  vec3 R = reflect(Vd, N); float edge = sst(.84, .90, length(vL.xy) / (${(CR * Math.sin(CCAP)).toFixed(4)}));
  float sp = pow(max(dot(R, normalize(vec3(-.42, .62, .66))), 0.), 110.) * 3.2 + pow(max(dot(R, normalize(vec3(.5, .25, .83))), 0.), 300.) * 1.8
    + sst(.955, .985, dot(R, normalize(vec3(-.30, .50, .81)))) * .10;                                                                    // (a soft window, wide)
  c += uCA * (rim * 1.2 + .03 * lines * (.4 + rim) + .35 * edge * rim) + uCB * sp;
  gl_FragColor = vec4(c * (uGain * uLevel * holo()), 1.);
}`;
// ---- the graduated ring outside the limbus (a flat ring)
const GRAD = HEAD + /* glsl */`
void main() { float r = length(vL.xy) / uA, a = atan(vL.y, vL.x) / 6.2831853 + .5 + uRot, w = (r - 1.05) / .10; if (w < 0. || w > 1.) discard;
  float t1 = gline(a * 360., 1.1) * step(w, .35) * lod(fwidth(a * 360.) * 2.), t5 = gline(a * 72., 1.3) * step(w, .7), t30 = gline(a * 12., 1.8);
  float arc = step(.55, h21(vec2(floor(a * 24.), 3.))) * sst(.1, .0, abs(w - .9));
  gl_FragColor = vec4(uCA * ((t1 * .5 + t5 * .9 + t30 * 1.6 + arc * 1.2) * uGain * uLevel * holo()), 1.); }`;
// ---- a line of light (a torus, a hair, a lens)
const LINE = HEAD + /* glsl */`
void main() { gl_FragColor = vec4(mix(uCA, uCB, uPulse) * (uGain * uLevel * holo()), 1.); }`;
// ---- the cage: a geodesic shell of cells. Lines a pixel wide whatever the distance; cells that wake; a band of light that travels it; the socket's rim
const CAGE = HEAD + /* glsl */`
varying vec3 vB, vCen; varying float vRnd;
void main() { vec3 cn = normalize(vCen); float gz = dot(cn, uGazeL); if (gz > uCut) discard;
  float d = min(vB.x, min(vB.y, vB.z)), w = max(fwidth(d), 1e-5), far = sst(.16, .42, w), ln = (1. - sst(w * .55, w * 1.5, d)) * (1. - far) + .11 * far;
  vec3 N = normalize(vWN), V = normalize(cameraPosition - vW); float ndv = abs(dot(N, V)), rim = pow(1. - ndv, 2.5), face = gl_FrontFacing ? 1. : .32;
  float sock = exp(-pow((gz - uCut) / .11, 2.));
  float band = exp(-pow((fract(cn.y * .5 + .5 - uTime * .045) - .5) / .05, 2.)) + .6 * exp(-pow((fract(dot(cn, normalize(vec3(.7, .2, .68))) * .5 + .5 + uTime * .031) - .5) / .035, 2.));
  float tw = pow(.5 + .5 * sin(uTime * (.5 + 2.2 * vRnd) + vRnd * 90.), mix(22., 5., max(uRed, uAlert)));
  float fill = (tw * .9 + band * step(.45, fract(vRnd * 7.3)) * .6 + sock * (.35 + .65 * sin(uTime * 2.3 + vRnd * 20.) * sin(uTime * 2.3 + vRnd * 20.))) * (.25 + 2.2 * d);
  float e = ln * (.20 + 1.1 * rim + 1.0 * band + 1.6 * sock) + fill * .42 * (1. - .6 * far);
  gl_FragColor = vec4((uCA * ln * (.20 + 1.1 * rim + band + 1.6 * sock) + mix(uCC, uCB, .3) * fill * .42 * (1. - .6 * far)) * (face * (1. - .45 * uRed) * uGain * uLevel * holo()) + 0. * e, 1.); }`;
// ---- a sensor pod, a bracket's panel frame: wire, and a breath of fill
const WIRE = HEAD + /* glsl */`
varying vec3 vB, vCen; varying float vRnd;
void main() { float d = min(vB.x, min(vB.y, vB.z)), w = max(fwidth(d), 1e-5), ln = 1. - sst(w * .6, w * 1.7, d);
  gl_FragColor = vec4((uCB * ln + uCC * .12) * (uGain * uLevel * holo()), 1.); }`;
// ---- the two inner shells (a sphere each): uKind 1 = the graticule, 2 = the veins
const SHELL = HEAD + /* glsl */`
void main() { vec3 p = normalize(vL); float gz = dot(p, uGazeL); if (gz > uCut) discard;
  vec3 N = normalize(vWN), V = normalize(cameraPosition - vW); float ndv = abs(dot(N, V)), rim = pow(1. - ndv, 3.), face = gl_FrontFacing ? 1. : .4, e = 0.; vec3 col = uCA;
  if (uKind == 1) { float lat = asin(clamp(p.y, -1., 1.)), lon = atan(p.z, p.x), x1 = lat * 7.639437, x2 = lon * 5.729578, cl = cos(lat);
    float l1 = gline(x1, 1.1), l2 = gline(x2, 1.1) * sst(.12, .3, cl), tk = gline(lon * 28.6479, 1.) * sst(.035, .0, abs(lat)) * lod(fwidth(lon * 28.6479) * 2.);
    vec2 id = floor(vec2(x1, x2)); float hh = h21(id + uSeed), cell = step(.82, hh) * pow(.5 + .5 * sin(uTime * (.3 + hh) + hh * 50.), 3.);
    float y = fract(uTime * .06) * 2.8 - 1.4, band = exp(-pow((p.y - y) / .03, 2.));
    e = (l1 + l2) * (.10 + .45 * rim + .8 * band) + tk * .5 + cell * .10 + band * .10; col = mix(uCA, uCC, .5);
  } else { vec3 g = uGazeL, u = normalize(cross(vec3(0., 1., 0.), g)), v = cross(g, u); float th = acos(clamp(gz, -1., 1.)) / 3.14159265, ph = atan(dot(p, v), dot(p, u)) / 6.2831853 + .5;
    float aw = fwidth(th) * 2.5 / max(sin(th * 3.14159265), .05);
    float wv = pn(vec2(ph * 10., th * 7.), 10.) - .5, v1 = ridge(pn(vec2(ph * 26. + 1.7 * wv, th * 6. + uSeed), 26.), 13.) * lod(26. * aw), v2 = ridge(pn(vec2(ph * 64. + 3. * wv, th * 11. + 7.), 64.), 7.) * .55 * lod(64. * aw);
    float v3 = ridge(pn(vec2(ph * 9. + wv, th * 3. + 2.), 9.), 18.) * 1.3;
    float reach = sst(mix(.52, .98, uRed), .22, th), surge = 1. + .7 * uRed * sin(th * 46. + uTime * 5.5);
    e = (v1 + v2 + v3) * reach * (.11 + .6 * uRed) * surge + .01 + .10 * rim + .9 * exp(-pow((gz - uCut) / .02, 2.)); face = gl_FrontFacing ? 1. : .25; }
  gl_FragColor = vec4(col * (e * face * uGain * uLevel * holo()), 1.); }`;
// ---- a lid: contours of light on a wedge of a sphere; vUv.x runs from the lid's edge back over the globe (uRot = 1: the other way), vUv.y from corner to corner
const LID = HEAD + /* glsl */`
void main() { float d = (uRot > .5 ? vUv.x : 1. - vUv.x) * uA, t = sin(3.14159265 * vUv.y), taper = sst(0., .4, t);
  float edge = exp(-d * d / .00016) * 2.6 + exp(-pow((d - .02) / .004, 2.)) * .8, lines = sst(.22, 0., abs(fract(d * 13.) - .5)) * exp(-d * 3.2) * .5, film = .05 * exp(-d * 2.2);
  float lash = pow(1. - abs(2. * pn(vec2(vUv.y * 150., d * 5.), 150.) - 1.), 5.) * exp(-d * 9.) * .7;
  float plate = (1. - sst(.42, .5, abs(fract(vUv.y * 22.) - .5))) * exp(-d * 5.) * step(.012, d) * .22 + sst(.46, .5, abs(fract(vUv.y * 22.) - .5)) * exp(-d * 7.) * .5;      // the lid is made of plates
  gl_FragColor = vec4(mix(uCA, uCB, edge * .25) * ((edge + lines + film + lash + plate) * taper * uGain * uLevel * holo()), 1.); }`;
// ---- an orbit's hair ring (a torus; vUv.x runs round it): dashes, and bright nodes that travel it
const ORBIT = HEAD + /* glsl */`
void main() { float a = vUv.x + uRot, d = step(.45, h21(vec2(floor(a * 90.), uSeed))), node = exp(-pow((fract(a * 2.) - .5) / .006, 2.));
  gl_FragColor = vec4((uCA * (.30 + .9 * d) + uCB * node * 5.) * (uGain * uLevel * holo()), 1.); }`;
// ---- an orbit's graduated band (a flat ring in the orbit's own plane): degrees, fives, blocks that come and go, a node that travels it
const BAND = HEAD + /* glsl */`
uniform vec2 uRR;
void main() { float r = length(vL.xy), w = (r - uRR.x) / (uRR.y - uRR.x), a = atan(vL.y, vL.x) / 6.2831853 + .5 + uRot;
  float t1 = gline(a * 360., 1.) * step(w, .28) * lod(fwidth(a * 360.) * 2.), t10 = gline(a * 36., 1.3) * step(w, .55), e0 = sst(.08, 0., w) + sst(.92, 1., w);
  float ib = floor(a * 72.), blk = step(.55, h21(vec2(ib, uSeed))) * step(.62, w) * step(w, .86) * sst(.5, .42, abs(fract(a * 72.) - .5)) * (.35 + .65 * pow(.5 + .5 * sin(uTime * (.4 + h21(vec2(ib, 4.))) + ib), 2.));
  float node = exp(-pow((fract(a - uTime * .05) - .5) / .012, 2.)) * 3.;
  gl_FragColor = vec4((uCA * (t1 * .5 + t10 * .9 + e0 * .8) + uCC * blk * .9 + uCB * node) * (uGain * uLevel * holo()), 1.); }`;
// ---- a small panel of moving traces (no letters): a frame, a trace that runs, bars that rise and fall, scan rows
const PANEL = HEAD + /* glsl */`
void main() { vec2 u = vUv; float fr = max(sst(.47, .5, abs(u.x - .5)), sst(.44, .5, abs(u.y - .5)));
  float y = .62 + .2 * sin(u.x * 19. + uTime * 2.3 + uSeed) * sin(u.x * 7. - uTime * 1.1) , tr = exp(-pow((u.y - y) / .035, 2.)) * step(.06, u.x) * step(u.x, .94);
  float ib = floor(u.x * 12.), hb = .08 + .3 * (.5 + .5 * sin(uTime * (1. + 2. * h21(vec2(ib, uSeed))) + ib * 2.)), bar = step(u.y, hb + .06) * step(.06, u.y) * sst(.5, .3, abs(fract(u.x * 12.) - .5)) * step(.06, u.x) * step(u.x, .94);
  float rows = .5 + .5 * sin(u.y * 90. + uTime * 4.);
  gl_FragColor = vec4((uCA * (fr * 1.2 + .06 * rows) + uCB * tr * 1.4 + uCC * bar * .8) * (uGain * uLevel * holo()), 1.); }`;
// ---- its look: a cone of lit air from the pupil along the line of sight (vUv.y = 0 at the pupil, 1 at the far end), rings travelling out along it
const GAZE = HEAD + /* glsl */`
void main() { vec3 N = normalize(vWN), V = normalize(cameraPosition - vW); float thick = pow(abs(dot(N, V)), 1.6), y = vUv.y;
  float rings = pow(.5 + .5 * sin(y * 42. - uTime * 5.5), 8.), st = pn(vec2(vUv.x * 36., y * 2. - uTime * .5), 36.);
  float e = thick * pow(1. - y, 1.7) * sst(0., .04, y) * (.35 + .5 * st + 1.1 * rings);
  gl_FragColor = vec4(mix(uCA, uCB, .4 * rings) * (e * uGain * uLevel * (.22 + uBeam)), 1.); }`;
// ---- a fan of scan light under it (a sector of a disc; uA = its reach): range rings that run out, streaks, a hard leading edge
const FAN = HEAD + /* glsl */`
uniform vec2 uSpan;
void main() { float d = length(vL) / uA, an = atan(-vL.y, vL.z), u = (an - uSpan.x) / (uSpan.y - uSpan.x);
  float rr = gline(d * 9. - uTime * .35, 1.2), stz = pn(vec2(u * 30., uTime * .3 + uSeed), 30.), ed = sst(.06, 0., u) + sst(.94, 1., u);
  float e = pow(1. - d, 1.4) * sst(0., .22, d) * (.10 + .35 * stz * stz + .5 * rr + 1.2 * ed);
  gl_FragColor = vec4(uCA * (e * uGain * uLevel), 1.); }`;
// ---- the corona: spikes that stand out round the iris when it is angry (a flat ring from the limbus outwards)
const CORONA = HEAD + /* glsl */`
void main() { float r = length(vL.xy) / uA, a = atan(vL.y, vL.x) / 6.2831853 + .5, w = r - 1.0; if (w < 0.) discard;
  float n1 = pn(vec2(a * 120., uTime * 2.6), 120.), n2 = pn(vec2(a * 31., uTime * 1.1 + 4.), 31.), len = .05 + .6 * n2 * n2 * (.6 + .4 * sin(uTime * 7.5));
  float sp = sst(.5, .95, n1) * exp(-w / max(len * .45, .01)) * 2.5 + ridge(pn(vec2(a * 240., 3.), 240.), 6.) * exp(-w / .04) * .8;
  gl_FragColor = vec4(mix(uCA, uCB, .5 * exp(-w / .08)) * (sp * uRed * uGain * uLevel * holo()), 1.); }`;
// ---- THE WORD under it (the owner, 16:30: the board keeps its one big plain word; it is the hologram's own now): letters of light hung in the air, a glow
//   round them, a rule to either side with end marks; it opens from the middle; uOn 0..1. tWord: white letters on black, with mipmaps (the glow is its coarse levels)
const WORD = HEAD + /* glsl */`
uniform sampler2D tWord; uniform float uOn, uExt;
void main() { vec2 u = vUv; float ax = abs(u.x - .5), tx = texture2D(tWord, u).r, gl = (textureLod(tWord, u, 4.).r + .5 * textureLod(tWord, u, 5.5).r) * sst(.5, .26, abs(u.y - .5)) * sst(.5, .44, abs(u.x - .5));
  float rev = sst(ax * 2. - .10, ax * 2. + .10, uOn * 1.2), ay = abs(u.y - .5);
  float rule = step(uExt + .025, ax) * step(ax, .492) * exp(-pow(ay / .014, 2.)) + exp(-pow((ax - .492) / .0016, 2.)) * step(ay, .22) + exp(-pow((ax - uExt - .025) / .0016, 2.)) * step(ay, .13)
    + step(uExt + .04, ax) * step(ax, .48) * step(.5, h21(vec2(floor(ax * 160.), uSeed))) * exp(-pow((ay - .10) / .012, 2.)) * .5;
  float sl = .82 + .18 * sin(vW.y * uScan * 1.6 - uTime * 3.1), arrive = 1. + .5 * (1. - uOn) * sin(uTime * 61.);
  gl_FragColor = vec4((mix(uCB, vec3(1.), .35) * tx * 2.6 * sl + uCA * (gl * 1.0 + rule * 1.0)) * (rev * arrive * uGain * uLevel * (1. + .03 * sin(uTime * 39.))), 1.); }`;
// ---- the shock ring that leaves the eye when it gives an order
const SHOCK = HEAD + /* glsl */`
void main() { float r = length(vL.xy), u = uPulse, rr = mix(.6, 2.6, u), e = exp(-pow((r - rr) / .03, 2.)) * (1. - u) * sst(0., .08, u) + .3 * exp(-pow((r - rr * .82) / .015, 2.)) * (1. - u) * sst(0., .2, u);
  gl_FragColor = vec4(uCB * (e * uGain * uLevel), 1.); }`;
// ---- a projector's beam: a thin cone of lit air; vUv.y = 0 at the eye, 1 at the lens
const BEAM = HEAD + /* glsl */`
void main() { vec3 N = normalize(vWN), V = normalize(cameraPosition - vW); float thick = pow(abs(dot(N, V)), 2.4);
  float st = pn(vec2(vUv.x * 24., vUv.y * 3. - uTime * .7), 24.), e = thick * (.35 + .65 * st) * (.10 + .9 * pow(vUv.y, 2.2)) * (.9 + .1 * sin(uTime * 23. + uSeed));
  gl_FragColor = vec4(uCA * (e * uGain * uLevel), 1.); }`;
const BILL_VERT = /* glsl */`uniform float uSize; varying vec2 vUv;
void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += (uv - 0.5) * uSize; gl_Position = projectionMatrix * mv; }`;
const HALO = /* glsl */`precision highp float; uniform float uLevel, uGain; uniform vec3 uCA; varying vec2 vUv;
void main() { float d = length(vUv - .5) * 2.; float e = (.55 * exp(-d * d * 9.) + .22 * exp(-d * 3.2)) * (1. - smoothstep(.75, 1., d)); gl_FragColor = vec4(uCA * (e * uGain * uLevel), 1.); }`;
const DARK = /* glsl */`precision highp float; uniform float uDark; varying vec2 vUv;
void main() { float d = length(vUv - .5) * 2.; gl_FragColor = vec4(0., 0., 0., uDark * (1. - smoothstep(.80, 1., d))); }`;
const MOTE_VERT = /* glsl */`uniform float uTime, uPx, uR; attribute vec4 aSeed; varying float vA;
void main() { vec3 p = position; float w = .15 + .5 * aSeed.x;
  p.y = mod(p.y + 1.35 + uTime * (.012 + .03 * aSeed.y), 2.7) - 1.35;                                   // they drift up through it and come in again underneath
  p.x += .05 * sin(uTime * w + aSeed.z * 6.28); p.z += .05 * cos(uTime * w * .8 + aSeed.w * 6.28);
  float rr = length(p), inside = 1. - smoothstep(1.05, 1.4, rr);
  vec4 mv = modelViewMatrix * vec4(p, 1.0); float px = (.010 + .022 * aSeed.w) * uR * uPx / max(-mv.z, .1), ps = max(px, 1.4);
  vA = inside * (px / ps) * (px / ps) * (.35 + .65 * (.5 + .5 * sin(uTime * (1. + 3. * aSeed.x) + aSeed.y * 40.)));
  gl_PointSize = ps; gl_Position = projectionMatrix * mv; }`;
const MOTE = /* glsl */`precision highp float; uniform float uLevel, uGain; uniform vec3 uCB; varying float vA;
void main() { vec2 q = gl_PointCoord - .5; float e = exp(-dot(q, q) * 14.) * (1. - smoothstep(.4, .5, length(q))); gl_FragColor = vec4(uCB * (e * vA * uGain * uLevel), 1.); }`;

/** every triangle of g gets its own corners (aBary), its centre (aCen) and a number of its own (aRnd) */
function cells(g, seed = 1) { const n = g.index ? g.toNonIndexed() : g, P = n.attributes.position, c = P.count, b = new Float32Array(c * 3), cen = new Float32Array(c * 3), rnd = new Float32Array(c);
  for (let i = 0; i < c; i += 3) { let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { b[(i + j) * 3 + j] = 1; x += P.getX(i + j) / 3; y += P.getY(i + j) / 3; z += P.getZ(i + j) / 3; }
    const r = hash01(i + seed * 7919, 77); for (let j = 0; j < 3; j++) { cen[(i + j) * 3] = x; cen[(i + j) * 3 + 1] = y; cen[(i + j) * 3 + 2] = z; rnd[i + j] = r; } }
  n.setAttribute('aBary', new THREE.BufferAttribute(b, 3)); n.setAttribute('aCen', new THREE.BufferAttribute(cen, 3)); n.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1)); return n; }

// v11 eyeswarm arch: (today's Eye keeps this body under a new name; createHoloEye, at the foot of the file, chooses between it and the swarm's)
function createHoloEyeV2(opts = {}) {
  const o = { radius: 3, seed: 7, motes: 1500, emitters: [], scan: 62, fans: true, dark: 0.8, caption: null, ...opts }, R = o.radius, A = HOLO.iris, ZI = HOLO.zIris;
  const group = new THREE.Group(); group.name = 'holo-eye';
  const ball = new THREE.Group(); ball.scale.setScalar(R); group.add(ball);              // everything of the eye itself is built in eye radii
  const yaw = new THREE.Group(), body = new THREE.Group(); ball.add(yaw); yaw.add(body);      // body = iris, pupil, cornea, its look: what turns
  const lidYaw = new THREE.Group(), lidPitch = new THREE.Group(); ball.add(lidYaw); lidYaw.add(lidPitch);
  const S = { level: 1, pupil: 0.45, open: 1, red: 0, pulse: 0, alert: 0, gain: 1, beam: 0.3, glare: 0, yaw: 0, pitch: 0 };
  const CA = new THREE.Color(), CB = new THREE.Color(), CC = new THREE.Color(), CD = new THREE.Color(), GAZE_B = new THREE.Vector3(0, 0, 1);
  const shared = { uTime: { value: 0 }, uLevel: { value: 1 }, uPupil: { value: 0.3 }, uPulse: { value: 0 }, uAlert: { value: 0 }, uRed: { value: 0 }, uBeam: { value: 0.3 }, uCA: { value: CA }, uCB: { value: CB }, uCC: { value: CC }, uCD: { value: CD },
    uA: { value: A }, uScan: { value: o.scan }, uLids: { value: new THREE.Vector4(0.6, 0.66, 0, 0) }, uCut: { value: SOCKET } };
  const mats = [];
  const add = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false };
  const mat = (frag, u = {}, vert = VERT) => { const m = new THREE.ShaderMaterial({ ...add, vertexShader: vert, fragmentShader: frag,
    uniforms: { ...shared, uSeed: { value: o.seed }, uRot: { value: 0 }, uGain: { value: 1 }, uKind: { value: 0 }, uGazeL: { value: new THREE.Vector3(0, 0, 1) }, ...u } }); mats.push(m); return m; };
  const mesh = (geo, m, parent, order = 8) => { const x = new THREE.Mesh(geo, m); x.renderOrder = order; x.frustumCulled = false; parent.add(x); return x; };

  // ---- the dark body: a card that faces the lens, behind everything of the eye: what hangs behind it is put out, and the light has something to stand on
  if (o.dark > 0) { const m = new THREE.ShaderMaterial({ vertexShader: BILL_VERT, fragmentShader: DARK, transparent: true, depthWrite: false, fog: false, uniforms: { uSize: { value: R * 2.16 }, uDark: { value: o.dark } } });
    const x = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); x.frustumCulled = false; x.renderOrder = 5; group.add(x); mats.push(m); }
  // ---- the cornea, and through it the iris, the pupil, the shaft, the core (one shader: CORE)
  { const g = new THREE.SphereGeometry(CR, 128, 48, 0, Math.PI * 2, 0, CCAP); g.rotateX(Math.PI / 2); g.translate(0, 0, CZ);
    mesh(g, mat(CORE, { uGain: { value: 1.0 }, uZI: { value: ZI }, uCZ: { value: CZ }, uFun: { value: 0.10 } }), body, 9); }
  const grad = mesh(new THREE.RingGeometry(A * 1.05, A * 1.15, 128, 1), mat(GRAD, { uGain: { value: 1.0 } }), body); grad.position.z = ZI - 0.01;
  const torus = (r, tube, z, gain, parent = body) => { const m = mat(LINE, { uGain: { value: gain }, uPulse: { value: 0 } }), x = mesh(new THREE.TorusGeometry(1, tube / r, 6, 160), m, parent); x.position.z = z; x.scale.setScalar(r); x.userData.r = r; return x; };
  torus(A * 1.012, 0.011, ZI - 0.012, 3.0); torus(A * 1.045, 0.004, ZI - 0.02, 1.4); torus(A * 1.165, 0.003, ZI - 0.03, 0.9);      // the limbus: a hard ring, a hair outside it, the graduated ring's edge
  // ---- the pupil's void: a black disc deep in the eye that puts out whatever is behind it
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 1.0, depthWrite: false, fog: false, side: THREE.DoubleSide }), voidDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), voidMat);
  voidDisc.position.z = ZI - 0.34; voidDisc.renderOrder = 6; voidDisc.frustumCulled = false; body.add(voidDisc);
  // ---- the corona (anger) and the shock ring (an order)
  mesh(new THREE.RingGeometry(A, A * 2.0, 160, 1), mat(CORONA, { uGain: { value: 1.6 } }), body).position.z = ZI - 0.05;
  const shock = mesh(new THREE.PlaneGeometry(5.4, 5.4), mat(SHOCK, { uGain: { value: 2.2 } }), body); shock.position.z = ZI;
  // ---- its look: a cone of lit air from the pupil
  const GL = 2.3; { const g = new THREE.CylinderGeometry(0.46, 0.10, GL, 64, 1, true); g.rotateX(Math.PI / 2); mesh(g, mat(GAZE, { uGain: { value: 0.40 } }), body, 7).position.z = ZI + 0.2 + GL / 2; }
  // ---- the ball: three shells, each cut away round the iris
  const cagePiv = new THREE.Group(); ball.add(cagePiv); const cage = mesh(cells(new THREE.IcosahedronGeometry(1, 5), o.seed), mat(CAGE, { uGain: { value: 1.0 } }, CELL_VERT), cagePiv);
  const veins = mesh(new THREE.SphereGeometry(0.955, 128, 80), mat(SHELL, { uKind: { value: 2 }, uGain: { value: 1.0 } }), ball);
  const gratPiv = new THREE.Group(); ball.add(gratPiv); const grat = mesh(new THREE.SphereGeometry(0.885, 96, 64), mat(SHELL, { uKind: { value: 1 }, uGain: { value: 1.0 }, uCut: { value: 0.80 } }), gratPiv);
  // ---- the lids
  const SPAN = 150 * Math.PI / 180, lidGeo = up => { const g = new THREE.SphereGeometry(1.025, 96, 48, up ? Math.PI / 2 - SPAN : Math.PI / 2, SPAN, 0.04 * Math.PI, 0.92 * Math.PI); g.rotateZ(-Math.PI / 2); return g; };
  const lidU = mesh(lidGeo(true), mat(LID, { uA: { value: SPAN }, uRot: { value: 0 }, uGain: { value: 3.0 } }), lidPitch), lidL = mesh(lidGeo(false), mat(LID, { uA: { value: SPAN }, uRot: { value: 1 }, uGain: { value: 2.4 } }), lidPitch);
  // ---- instruments: three orbits round the ball, each tilted its own way and turning at its own rate (the tilt itself precesses slowly)
  const ORB = [{ r: 1.15, tube: 0.0035, tilt: [1.25, 0.25], rate: 0.021, pre: 0.05 }, { r: 1.235, tube: 0.0028, tilt: [0.5, -0.6], rate: -0.014, pre: -0.035 }, { r: 1.32, tube: 0.0022, tilt: [1.45, 1.2], rate: 0.009, pre: 0.02 }];
  const orbits = ORB.map((q, k) => { const piv = new THREE.Group(); ball.add(piv); const m = mat(ORBIT, { uGain: { value: 1.5 - 0.3 * k }, uSeed: { value: o.seed + k * 11.3 } }), x = k < 2 ? mesh(new THREE.TorusGeometry(q.r, q.tube, 6, 256), m, piv) : null; return { q, piv, m, x }; });
  // (the first orbit carries a graduated band)
  const band = mesh(new THREE.RingGeometry(ORB[0].r + 0.012, ORB[0].r + 0.075, 256, 1), mat(BAND, { uGain: { value: 1.1 }, uRR: { value: new THREE.Vector2(ORB[0].r + 0.012, ORB[0].r + 0.075) } }), orbits[0].piv);
  // (the second carries three sensor pods; each holds a hair of light on the pupil)
  const podGeo = cells(new THREE.OctahedronGeometry(0.034, 0), 3), pods = [0, 0.37, 0.71].map((ph, k) => { const p = new THREE.Group(); orbits[1].piv.add(p);
    const w = mesh(podGeo, mat(WIRE, { uGain: { value: 2.4 } }, CELL_VERT), p); const g1 = torus(0.052, 0.0022, 0, 1.6, p), g2 = torus(0.066, 0.0018, 0, 1.2, p); g2.rotation.x = Math.PI / 2;
    const hair = mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 1, 5, 1, true), mat(LINE, { uGain: { value: 0.55 }, uPulse: { value: 0.3 } }), ball, 7); return { p, w, g1, g2, hair, ph }; });
  // (the third is four bracket arcs and two panels of moving traces)
  const brPiv = orbits[2].piv; for (let k = 0; k < 4; k++) { const arc = 0.62, x = mesh(new THREE.TorusGeometry(ORB[2].r, 0.0032, 6, 48, arc), mat(LINE, { uGain: { value: 1.3 }, uPulse: { value: 0.15 } }), brPiv); x.rotation.z = k * Math.PI / 2 + 0.3;
    for (const e of [0, arc]) { const c = mesh(new THREE.BoxGeometry(0.05, 0.006, 0.006), mat(LINE, { uGain: { value: 1.6 }, uPulse: { value: 0.5 } }), brPiv), an = k * Math.PI / 2 + 0.3 + e; c.position.set(Math.cos(an) * (ORB[2].r - 0.02), Math.sin(an) * (ORB[2].r - 0.02), 0); c.rotation.z = an; } }
  const panels = [0.12, 0.62].map((ph, k) => { const p = mesh(new THREE.PlaneGeometry(0.15, 0.085), mat(PANEL, { uGain: { value: 0.9 }, uSeed: { value: o.seed + 5 * k } }), brPiv); const an = ph * Math.PI * 2; p.position.set(Math.cos(an) * (ORB[2].r + 0.01), Math.sin(an) * (ORB[2].r + 0.01), 0);
    p.rotation.set(Math.PI / 2, 0, an + Math.PI / 2, 'ZYX'); return p; });
  // ---- two fans of scan light that sweep the hall under it
  const fans = o.fans ? [{ a0: 0.16, a1: 0.86, len: 4.2, w: 0.23, ph: 0.4, sw: 0.75 }, { a0: 0.30, a1: 0.62, len: 5.4, w: 0.151, ph: 2.6, sw: 0.95 }].map((f, k) => { const piv = new THREE.Group(); ball.add(piv);
    const g = new THREE.CircleGeometry(f.len, 32, -f.a1, f.a1 - f.a0); g.rotateY(-Math.PI / 2); mesh(g, mat(FAN, { uGain: { value: 0.085 }, uA: { value: f.len }, uSeed: { value: k * 3.1 }, uSpan: { value: new THREE.Vector2(f.a0, f.a1) } }), piv, 7); return { f, piv }; }) : [];
  // ---- motes
  let motes = null; { const n = o.motes, pos = new Float32Array(n * 3), sd = new Float32Array(n * 4); const sI = Math.round(o.seed * 131);
    for (let i = 0; i < n; i++) { const u = hash01(sI + i, 1) * 2 - 1, ph = hash01(sI + i, 2) * 6.2832, r = 1.3 * Math.cbrt(hash01(sI + i, 3)), q = Math.sqrt(1 - u * u);
      pos[i * 3] = r * q * Math.cos(ph); pos[i * 3 + 1] = r * u; pos[i * 3 + 2] = r * q * Math.sin(ph); for (let c = 0; c < 4; c++) sd[i * 4 + c] = hash01(sI + i, 10 + c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 4));
    const m = new THREE.ShaderMaterial({ ...add, vertexShader: MOTE_VERT, fragmentShader: MOTE, uniforms: { uTime: shared.uTime, uLevel: shared.uLevel, uCB: shared.uCB, uGain: { value: 1.6 }, uPx: { value: 1000 }, uR: { value: R } } }); mats.push(m);
    motes = new THREE.Points(g, m); motes.frustumCulled = false; motes.renderOrder = 8; ball.add(motes);
    motes.onBeforeRender = (renderer, scene, camera) => { const rt = renderer.getRenderTarget(), h = rt ? rt.height : renderer.getDrawingBufferSize(new THREE.Vector2()).y; m.uniforms.uPx.value = h * camera.projectionMatrix.elements[5] / 2; }; }
  // ---- the bloom round it (a card that faces the lens, at the eye's centre: the eye itself stays sharp before it)
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ ...add, vertexShader: BILL_VERT, fragmentShader: HALO, uniforms: { uLevel: shared.uLevel, uCA: shared.uCA, uGain: { value: 0.085 }, uSize: { value: R * 5 } } }));
  halo.frustumCulled = false; halo.renderOrder = 7; group.add(halo); mats.push(halo.material);
  // ---- the emitters that project it, and their beams (group axes, metres from the eye's centre)
  const housing = new THREE.MeshBasicMaterial({ color: 0x030405, fog: false }), beams = [];
  o.emitters.forEach((p, k) => { const P = new THREE.Vector3(...p), len = P.length(), dir = P.clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const cone = new THREE.CylinderGeometry(0.10, R * 0.55, len - 0.2, 40, 1, true), b = mesh(cone, mat(BEAM, { uGain: { value: 0.05 }, uSeed: { value: k * 2.3 } }), group, 7); b.quaternion.copy(q); b.position.copy(dir).multiplyScalar((len - 0.2) / 2 + 0.1); beams.push(b);
    const box = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.30, 0.7, 20), housing); box.quaternion.copy(q); box.position.copy(dir).multiplyScalar(len + 0.28); group.add(box);
    const lens = mesh(new THREE.CircleGeometry(0.17, 24), mat(LINE, { uGain: { value: 2.6 }, uPulse: { value: 0.6 } }), group, 8); lens.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)); lens.position.copy(dir).multiplyScalar(len - 0.08); });

  // ---- THE WORD: opts.caption = { y: metres under (-) the eye's centre, w, h: the panel's size in metres, z: metres before the eye's centre, font }. setWord(text, on)
  let word = null; if (o.caption) { const C = { y: -4.4, w: 17.6, h: 2.0, z: 0, font: 'HaldenOswald', ...o.caption }, CW = 2048, CH = Math.round(2048 * C.h / C.w), cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 8;
    const m = mat(WORD, { uGain: { value: 1.0 }, tWord: { value: tex }, uOn: { value: 0 }, uExt: { value: 0.2 } }), x = mesh(new THREE.PlaneGeometry(C.w, C.h), m, group, 9); x.position.set(0, C.y, C.z); x.visible = false;
    const draw = text => { const c = cv.getContext('2d'), L = String(text || '').split('\n').filter(Boolean).slice(0, 3), n = Math.max(L.length, 1); c.fillStyle = '#000'; c.fillRect(0, 0, CW, CH); if (!L.length) return 0;
      let px = CH * (n === 1 ? 0.80 : 0.92 / n) / 0.74; const font = p => { c.font = `600 ${p}px ${C.font}, "Arial Narrow", sans-serif`; }; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff';
      try { c.letterSpacing = `${Math.round(px * 0.14)}px`; } catch (e) { /* older canvas */ } font(px); let wmax = Math.max(...L.map(l => c.measureText(l).width));
      if (wmax > CW * 0.80) { px *= CW * 0.80 / wmax; try { c.letterSpacing = `${Math.round(px * 0.14)}px`; } catch (e) { /* */ } font(px); wmax = Math.max(...L.map(l => c.measureText(l).width)); }
      const cap = px * 0.74, lead = cap * 1.32, y0 = CH / 2 + cap / 2 - (n - 1) * lead / 2; L.forEach((l, i) => c.fillText(l, CW / 2 + px * 0.07, y0 + i * lead)); return wmax / CW / 2; };
    word = { x, m, tex, draw, key: null }; }
  /** the word under the eye: text ('' = none; '\n' between lines), on 0..1 (it opens from the middle) */
  function setWord(text, on = 1) { if (!word) return; const k = String(text || ''); on = k ? clamp(on) : 0; word.x.visible = on > 0.001; word.m.uniforms.uOn.value = on;
    if (on > 0.001 && k !== word.key) { word.key = k; word.m.uniforms.uExt.value = word.draw(k); word.tex.needsUpdate = true; } }
  const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  /** turn to a point given in the axes of the group's PARENT (what group.position is in) */
  function aim(p) { _v.set(p[0] ?? p.x, p[1] ?? p.y, p[2] ?? p.z).sub(group.position).applyQuaternion(group.quaternion.clone().invert()); S.yaw = Math.atan2(_v.x, _v.z); S.pitch = Math.atan2(-_v.y, Math.hypot(_v.x, _v.z)); return [S.yaw, S.pitch]; }
  /** turn to a point of the world */
  function aimWorld(p) { group.updateWorldMatrix(true, false); _v.set(p[0] ?? p.x, p[1] ?? p.y, p[2] ?? p.z); group.worldToLocal(_v); S.yaw = Math.atan2(_v.x, _v.z); S.pitch = Math.atan2(-_v.y, Math.hypot(_v.x, _v.z)); return [S.yaw, S.pitch]; }
  function setAngles(y, p) { S.yaw = y; S.pitch = p; }
  function setState(f = {}) { for (const k in f) if (k in S && f[k] != null) S[k] = f[k]; }
  const gazeInto = (m, piv) => { _v.copy(GAZE_B); if (piv) _v.applyQuaternion(_q.copy(piv.quaternion).invert()); m.material.uniforms.uGazeL.value.copy(_v); };
  function update(t = 0) {
    const red = clamp(S.red), al = clamp(S.alert);
    // "a good blue": a deep blue body, a pale blue-white core, a cyan for its instruments and a violet in its depths; when the hall goes red it goes with it
    //   (not through lilac: the blue is put out as the red comes on, with a breath of white heat between)
    { const kb = (1 - red) * (1 - red), kr = red * red, kw = 0.22 * 4 * red * (1 - red), two = (C, b, r) => C.setRGB(b[0] * kb + r[0] * kr + kw, b[1] * kb + r[1] * kr + 0.8 * kw, b[2] * kb + r[2] * kr + 0.7 * kw);
      two(CA, [0.07, 0.36, 1.0], [1.0, 0.07, 0.04]); two(CB, [0.62, 0.86, 1.0], [1.0, 0.46, 0.30]); two(CC, [0.05, 0.72, 0.95], [1.0, 0.20, 0.03]); two(CD, [0.30, 0.22, 1.0], [0.75, 0.0, 0.03]); }
    shared.uTime.value = t; shared.uLevel.value = S.level * S.gain; shared.uAlert.value = al; shared.uPulse.value = clamp(S.pulse); shared.uRed.value = red; shared.uBeam.value = clamp(S.beam, 0, 1.5);
    const rp = clamp(0.20 + 0.42 * clamp(S.pupil) + 0.008 * Math.sin(1.9 * t) + 0.005 * Math.sin(5.3 * t + 1), 0.11, 0.7); shared.uPupil.value = rp;      // of the iris's radius; never quite still
    yaw.rotation.y = S.yaw; body.rotation.x = S.pitch; lidYaw.rotation.y = S.yaw * 0.55; lidPitch.rotation.x = S.pitch * 0.7;
    GAZE_B.set(Math.sin(S.yaw) * Math.cos(S.pitch), -Math.sin(S.pitch), Math.cos(S.yaw) * Math.cos(S.pitch));
    grad.material.uniforms.uRot.value = -t * 0.004;
    // the shells: the cage turns slowly one way, the graticule the other; the socket stays round the iris
    cagePiv.rotation.set(0.21 * Math.sin(t * 0.05), t * 0.017, 0.12 * Math.sin(t * 0.031 + 1), 'YXZ'); gratPiv.rotation.set(0.3, -t * 0.045, 0, 'YXZ');
    gazeInto(cage, cagePiv); gazeInto(grat, gratPiv); gazeInto(veins, null);
    for (const { q, piv, m } of orbits) { piv.rotation.set(q.tilt[0] + 0.12 * Math.sin(t * q.pre * 6.2832), q.tilt[1] + t * q.pre, 0, 'YXZ'); m.uniforms.uRot.value = t * q.rate; }
    band.material.uniforms.uRot.value = t * 0.008; brPiv.rotation.z = -t * 0.06;
    // the pods travel their orbit, turn in their gimbals, and each holds a hair of light on the pupil's centre
    ball.updateMatrix(); yaw.updateMatrix(); body.updateMatrix();
    _a.set(0, 0, ZI - 0.05).applyEuler(body.rotation).applyEuler(yaw.rotation);                               // the pupil's centre, in the ball's axes
    for (const P of pods) { const an = (P.ph + t * 0.016) * 6.2832; P.p.position.set(Math.cos(an) * ORB[1].r, Math.sin(an) * ORB[1].r, 0); P.w.rotation.set(t * 0.7 + P.ph * 9, t * 0.45, 0); P.g1.rotation.y = t * 0.9 + P.ph * 5; P.g2.rotation.z = -t * 0.6;
      _b.copy(P.p.position).applyEuler(orbits[1].piv.rotation); const len = _v.copy(_a).sub(_b).length(); P.hair.position.copy(_a).add(_b).multiplyScalar(0.5); P.hair.quaternion.setFromUnitVectors(Y, _v.normalize()); P.hair.scale.set(1, len, 1);
      P.hair.material.uniforms.uGain.value = 0.55 * (0.5 + 0.5 * Math.sin(t * 1.3 + P.ph * 17) ** 2) * (1 + al + red); }
    for (const { f, piv } of fans) piv.rotation.y = f.sw * Math.sin(t * f.w + f.ph);
    voidDisc.scale.setScalar(rp * A * 1.7);
    const open = clamp(S.open, 0.3, 1.4), gl = clamp(S.glare); const upA = 0.60 * open * (1 - 0.45 * gl), loA = 0.66 * open * (1 - 0.10 * gl); lidU.rotation.x = -upA; lidL.rotation.x = loA;
    { const lp = S.pitch * 0.7; shared.uLids.value.set(upA - lp, loA + lp, Math.sin(S.yaw) * Math.cos(S.pitch) * ZI, -Math.sin(S.pitch) * ZI); }                                                  // radians above and below the line of sight
  }
  setState(o.state || {}); update(0);
  return { group, update, aim, aimWorld, setAngles, setState, setWord, state: S, radius: R, dispose() { for (const m of mats) m.dispose(); } };
}

// v11 eyeswarm arch: THE SWITCH. ?k={"eyeSwarm":1} = the Eye of six systems (src/world/eye/index.js: lab/v11/eye/ARCH.md); 0 = today's Eye, above, untouched.
//   EYE_SWARM_DEFAULT is what a page without the switch gets (the integrator sets it to 1 when the swarm's Eye is the film's). createHoloEye({ swarm: 0 | 1 })
//   overrides the page's switch for one Eye (the bench shows the two side by side in time). With the switch at 0 the swarm's files are not even loaded.
export const EYE_SWARM_DEFAULT = 1;      // v11 eyeswarm integ: the swarm's Eye is the film's
const EYE_SWARM = (() => { try { const q = new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('k'), v = q ? JSON.parse(q).eyeSwarm : undefined; return v === undefined ? EYE_SWARM_DEFAULT : +v; } catch (e) { return EYE_SWARM_DEFAULT; } })();
const SWARM = EYE_SWARM ? await import('./eye/index.js').catch(e => { console.error('[eye] the swarm did not load, today\'s Eye is used: ' + ((e && e.message) || e)); return null; }) : null;
export const EYE_IS_SWARM = !!SWARM && !!EYE_SWARM;      // v11 eyeswarm integ: (src/film/eyeplay.js asks: the swarm's motion.js makes the small jumps itself)
export function createHoloEye(opts = {}) { return SWARM && (opts.swarm ?? EYE_SWARM) ? SWARM.createSwarmEye(opts) : createHoloEyeV2(opts); }
