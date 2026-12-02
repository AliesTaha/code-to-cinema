// v11 eyeswarm orbits: orbits.js: EVERYTHING THAT CIRCLES IT (the orbits builder, ROUND 3; lab/v11/eye/orbits/README.md is the hand-over).
// ROUND 3 (the critics: "the eye at the centre of the galaxy is not there"; "a strip of cine film"; "the red hold: the ring a level bar with three lamps";
//   "ghost copies of the ring"; "a knot of pale loops from the far seats"; "milk where the ring crosses the globe"). What changed, the rest is round 2's:
//   THE DISC         a wide, faint, slowly turning disc of matter from 1.50 to `discOut` (2.75) radii, in a plane of its own near the great ring's (the ring is
//                       its bright inner rim): 44 ringlets, each turning at its own Keplerian rate (so it never winds up), broken into arcs of unequal length,
//                       lanes swept empty, two spiral arms as a slow density wave, a cloud over it; plus 9,000 grains on the same orbits with a thickness that
//                       grows outward. Denser toward the globe; its near half passes IN FRONT of the upper globe, its far half behind it (WALL) and it dissolves
//                       before the board (the hall only). In wrath the arms wind tighter, the inner rim heats and waves of light run INWARD through it.
//   THE GREAT RING   no square windows and plates any more: its faces carry two encoder tracks of arcs of unequal length sliding against each other and a
//                       hatch; its walls carry slanted fins in coded groups with a pulse running round.
//   WRATH            no blade (a level bar seen from the hall): the great ring stands STEEPER on the look (58 degrees) and GYRATES about the line of sight,
//                       slow and heavy, never still; the hoop counter-rolls; the machines stand under the raised near arc, over the brow, on him.
//   LAG              sixteen delays 1/25 s apart with smooth weights (round 2: seven, coarse: a ring answered a saccade in two jumps = ghost copies).
//   SMALL / MILK     from far the great ring falls to half its light (the iris stays the brightest thing) and the rest goes out earlier; over the globe's
//                       disc the ring loses its fills and 40 % of its light, the disc half.
// ROUND 2's text:
// Contract (./api.js): build(ctx) -> { update(state) }. Layer ORBIT. Space: EYE.orbitMin .. orbitMax eye radii, in ctx.ball.
//
// ROUND 2 (the critics: "three near-alike ellipses, an atom sign"; "craft are dots"; "loose loops when small"; "a ring behind a head"). ONE hierarchy now:
//   THE GREAT RING   0  the only broad ring (1.30 .. 1.44): a machined rim with a real box section, graduated faces, walls of lit windows, a web of struts and an
//                       inner rail. It lies like a visor: its NEAR arc passes ABOVE the iris (so a seat below it never sees it cross the iris or reach the word),
//                       its far arc goes behind the globe and is hidden by body's WALL. Heavy: it follows a third of the look, late.
//   THE HOOP         1  one hairline (1.13), tight to the globe on a quite different axis (leaning 50 degrees, to one side), bound to the look: it swings with
//                       every turn, quick, with one overshoot; two comets run round it fast.
//   BROKEN ARCS         nothing else closes:  2 the crest (a band of glyphs that are NOT letters, in the plane of the look, from the brow over the top);
//                       3 a notched double arc of 100 degrees that travels round its own circle;  4 the cheek arc (a hairline off-centre, at one side).
//   THE INSTRUMENTS  three LARGE machines (a six-sided barrel, a hood, a lens, a tail cone, a yoke, two vanes: lit as solids, not drawn as icons) RIDE THE
//                       GREAT RING on carriages. Calm, they travel round it (behind the globe and out again), lenses roaming. On a LOCK they run along the
//                       ring, one after another, to the arc nearest the line of sight and all turn their lenses and sight lines onto what the Eye looks at.
//                       Two small craft fly free on inclined orbits and take station over the brow on a lock.
//   THE FIELD        motes and 44 beaded lines of flux on a dipole's field lines about the look (inner part quick, outer late: it shears on a turn).
//   WRATH            its own figure, not the blue one tinted: the great ring and the hoop leave their planes and LOCK INTO ONE PLANE THAT HOLDS THE LINE OF SIGHT
//                       (a blade aimed at him, seen edge-on from where he stands), one after the other, and STOP (no spin, no rocking, comets out, windows
//                       steady); the machines close up on either side of the look, sight lines long and hard; the crest folds forward into a horn; the cheek arc goes out.
//   SMALL            (the opening, the back of the hall) below about a tenth of the frame's height in radius everything but the great ring and its machines
//                       fades out: globe plus one ring. Measured in the vertex shader from the lens, so it is the same at 720 and at 4K.
//   HUSH             `state.ask.hush` (0..1; index.js does not pass it yet: see README, "for the integrator") or PARAMS.hush puts ALL of this out, for a
//                       shot where a head stands close before the Eye (the owner's law: no ring behind a head).
// THE LAWS KEPT   a frame is a pure function of time: every lag, overshoot and stagger is a weighted sum of state.past(dt) at seven fixed delays (TAPS); every
//                 phase is linear in t; a "stop" is a blend towards a fixed figure. Nothing stands between the lens and the iris (sightClear, from the camera).
//                 Far arcs are hidden by body's WALL, the far side is dimmer. Everything x wordClear() x holo(). Nothing here reaches 1.45 radii from the centre,
//                 nothing hangs lower than `keep` above the word's ground, no ring stands higher than 1.09 radii over the centre (the free craft and the motes: 1.16 / 1.28).
import * as THREE from 'three';
import { LAYER, smoother, clamp, mix, noise1 } from './api.js';

export const NAME = 'orbits';
export const PARAMS = {
  gain: 1,          // its whole light
  rings: 1,         // the great ring, the hoop and the two line arcs
  glyphs: 1,        // the crest (the band of glyphs)
  craft: 1,         // the instruments and their sight lines
  field: 1,         // the motes and the lines of flux
  lag: 1,           // all delays x this
  follow: 1,        // how much of the look the apparatus follows x this (great ring 0.35, arc 3 0.5, cheek 0.8; the hoop and the crest are bound to the look)
  swing: 1,         // the overshoot of whatever is late (0 = it only lags)
  clear: 1,         // 0..1: how fully whatever stands between the lens and the iris is put out
  back: 0.36,       // the light of what is on the far side of the Eye (1 = as bright as the near side: flat)
  mote: 1,          // the motes' size x this
  sight: 1,         // the sight lines' length x this
  keep: 0.12,       // eye radii: how far above the word's ground the lowest ring stays (the hall only)
  tilt: 0.43,       // radians: how far the great ring's near arc is raised (a visor); under ~0.40 a seat sees it cross the iris, over ~0.60 its far arc nears the word
  big: 1,           // the three riding machines' size x this (1 = barrels 0.30 to 0.37 eye radii long)
  small: 1,         // how early the small-size figure comes in (x the size at which it starts; 0 = never: always the whole apparatus)
  hush: 0,          // 0..1: put everything out (also state.ask.hush)
  disc: 1,          // the disc of matter: its light (0 = none)
  discOut: 2.75,    // eye radii: its outer edge (inner 1.50)
  discTilt: 0.50,   // radians: how far its near side is raised (seen from the front it is an ellipse of sin(discTilt + how far the lens is below))
  dust: 1,          // the grains in the disc x this
  wtilt: 0.62,      // radians: the great ring's tilt in wrath (calm: `tilt`)
  gyre: 1,          // the great ring's gyration about the line of sight in wrath x this (0 = it stands)
  far: 0.5,         // the great ring's light when the Eye is small in frame (1 = as near)
};

const NR = 5, NS = 5, NT = 16, TAPS = Array.from({ length: NT }, (_, k) => (k + 1) * 0.04);
// weights over TAPS (each set sums to 1): W[x][0] only lags, W[x][1] is added x swing (sums to 0): the step answer goes over and comes back.
// Smooth bumps, so a look that jumps in one frame is answered in many small steps (round 2's coarse weights: two jumps, seen as doubled rings).
const bump = (c, s) => { const w = TAPS.map(d => Math.exp(-0.5 * ((d - c) / s) ** 2)), n = w.reduce((a, b) => a + b, 0); return w.map(x => x / n); };
const kern = (c, s, k) => { const a = bump(c, s), b = bump(c + 0.15, s), d = bump(c + 0.30, s); return [a, a.map((x, i) => k * (x - 1.25 * b[i] + 0.25 * d[i]))]; };
const W = {
  A: kern(0.13, 0.04, 0.42),          // light and quick
  B: kern(0.21, 0.045, 0.42),         // middling
  C: kern(0.30, 0.055, 0.45),         // heavy
  D: [bump(0.28, 0.14), new Array(NT).fill(0)],      // soft: no swing
};
const CRAFT_TAP = [2, 4, 7, 10, 13];      // each instrument hears of a look a little later than the one before
const RG = 1.37, BIG = [1.5, 1.2, 1.35], SMALL = 0.5;      // the carriages' radius on the great ring; the machines' sizes

// ---- shader text
const SIZE = /* glsl */`
float sizeK(float k) { vec3 cw = (modelMatrix * vec4(0., 0., 0., 1.)).xyz; float s = uR * projectionMatrix[1][1] * .5 / max(distance(cameraPosition, cw), 1e-3);      // the globe's radius as a share of the frame's height
  return mix(1., smoothstep(.045, .13, s / max(k, 1e-3)), step(1e-3, k)); }`;
const COMMON = /* glsl */`
uniform float uClear, uBack; varying vec3 vP, vC;
float ln(float x, float fw, float px) { float w = max(fw, 1e-5) * px; return 1. - sst(w * .5, w * 1.5, abs(fract(x - .5) - .5)); }
// 0 where this fragment stands between the lens and the iris (the iris's disc: the plane dot(p, gaze) = .80, radius .62), 1 elsewhere
float sightClear() { float pz = dot(vP, uGaze); vec3 d = vP - vC; float dn = dot(d, uGaze); dn = abs(dn) < 1e-4 ? -1e-4 : dn;
  vec3 h = vC + d * ((.80 - dot(vC, uGaze)) / dn); float rr = length(h - uGaze * .80); return 1. - uClear * sst(.80, .88, pz) * (1. - sst(.62, .80, rr)); }
// 1 where this fragment lies over the globe's disc as the lens sees it (what is behind the globe is hidden by the WALL: so it is in front of it)
float overGlobe() { vec3 d = vP - vC; float tt = max(-dot(vC, d) / dot(d, d), 0.); return 1. - sst(.90, 1.03, length(vC + d * tt)); }
// the far side is dimmer
float depthCue() { return mix(uBack, 1., sst(-.35, .45, dot(normalize(vP), normalize(vC)))); }
`;
const RING_VERT = /* glsl */`
attribute vec4 aRing; uniform mat3 uM[${NR}]; uniform vec4 uT[${NR}], uWn[${NR}]; uniform float uLt[${NR}]; uniform mat4 uRootInv; uniform float uR, uSmall, uFar;
varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL, vP, vC; varying vec4 vRing, vT, vWn; varying float vLt, vFace;
${SIZE}
void main() { int i = int(aRing.x + .5); vec4 T = uT[i]; vec3 p = uM[i] * (position * T.x + vec3(0., 0., T.y));
  vUv = uv; vL = position; vRing = aRing; vT = T; vWn = uWn[i]; vP = p; vC = (uRootInv * vec4(cameraPosition, 1.)).xyz / uR; vCamL = vC;
  vLt = uLt[i] * (i == 0 ? mix(uFar, 1., sizeK(uSmall)) : sizeK(uSmall));
  vec2 rd = normalize(position.xy + vec2(1e-6, 0.)); vec3 nl = aRing.z < .5 ? vec3(0., 0., 1.) : aRing.z < 1.5 ? vec3(-rd, 0.) : aRing.z < 2.5 ? vec3(rd, 0.) : vec3(0., 0., -1.);
  vFace = (i == 0 && aRing.z < 3.5) ? dot(uM[i] * nl, vC - p) : 1.;      // (the great ring's box section is a SOLID: a face of it that looks away from the lens is not drawn)
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * (uM[i] * normal)); gl_Position = projectionMatrix * viewMatrix * w; }`;
const RING = COMMON + /* glsl */`
uniform vec2 uMixG; varying vec4 vRing, vT, vWn; varying float vLt, vFace;
float wd(float u, float c) { return abs(fract(u - c + .5) - .5); }
void main() { float u = vUv.x, v = vUv.y, sd = vRing.w, sh = vRing.z, kind = vRing.y, deg = u * 360., st = clamp(vT.z, 0., 1.);
  float fa = fwidth(deg), fu = fwidth(u), fv = max(fwidth(v), 1e-4);
  float ed = max(1. - sst(0., fv * 1.6, v), 1. - sst(0., fv * 1.6, 1. - v)); vec3 col = vec3(0.); float g = uMixG.x;
  // an arc that does not close: vWn = (centre, half length, a second centre, how much of the second), in turns; its ends are capped
  float mask = 1., cap = 0.; if (vWn.y < .499) { float d1 = wd(u, vWn.x), d2 = wd(u, vWn.z), h = vWn.y, e = max(fu * 1.5, .0012);
    mask = mix(1. - sst(h * .7, h, d1), 1. - sst(h * .7, h, d2), vWn.w) /* v11 eye5 hall p2: (an open arc's ends fade over the last 15 % of its length; they were cut square and capped bright) */; cap = 0. * mix(sst(h - 5. * e, h - 3. * e, d1) * (1. - sst(h - e, h, d1)), sst(h - 5. * e, h - 3. * e, d2) * (1. - sst(h - e, h, d2)), vWn.w); }
  float og = overGlobe(), fl = 1. - og;
  if (kind < .5) {                                                              // THE GREAT RING (st = wrath)
    if (sh < .5 || (sh > 2.5 && sh < 3.5)) {                                    //   its two graduated faces: v from the inner edge to the outer
      float in1 = step(.09, v) * step(v, .91), l1 = lod(fa), l5 = lod(fa / 5.);
      float t15 = ln(deg / 15., fa / 15., 3.2) * step(.40, v) * step(v, .91), t5 = ln(deg / 5., fa / 5., 1.6) * l5 * step(.52, v) * step(v, .91), t1 = ln(deg, fa, 1.) * l1 * step(.76, v) * step(v, .91);
      // two encoder tracks: arcs of unequal length (runs of cells), sliding against each other; between them and the scale a hatch in groups
      float dA = deg + uTime * 1.7, dB = deg - uTime * 1.1, cA = floor(dA / 2.5), cB = floor(dB / 6.), lA = lod(fa / 2.5), lB = lod(fa / 6.);
      float tA = mix(.5, step(.38, h21(vec2(floor(mod(cA, 144.) / 9.), sd * 17. + 1.))) * step(.10, h21(vec2(mod(cA, 144.), sd * 5. + 2.))) * (.5 + .5 * h21(vec2(floor(mod(cA, 144.) / 18.), sd * 5. + 9.))), lA) * step(.14, v) * step(v, .175);
      float tB = mix(.45, step(.45, h21(vec2(floor(mod(cB, 60.) / 5.), sd * 23. + 3.))) * step(.12, h21(vec2(mod(cB, 60.), sd * 7. + 4.))) * (.5 + .5 * h21(vec2(floor(mod(cB, 60.) / 10.), sd * 7. + 8.))), lB) * step(.25, v) * step(v, .285);
      float lH = lod(fa / 1.25 * 1.5), hatch = mix(.3, ln(deg / 1.25 + v * 9., fa / 1.25, 1.3), lH) * step(.45, h21(vec2(floor(deg / 30.), sd * 3. + 6.))) * step(.345, v) * step(v, .44);
      float rim = step(v, .07) + step(.93, v), groove = step(abs(v - .48), .012);
      col = uCB * (1.9 * rim + 2.3 * t15) + uCC * (1.5 * t5 + 1.1 * t1 + .5 * groove + (1. - l1) * .16 * step(.76, v) + (1. - l5) * .22 * step(.52, v) + 1.5 * tA + 1.2 * tB + .45 * hatch) + uCA * .07 * fl + (uCA * .6 + uCB * .5) * ed * 1.2;
    } else if (sh < 2.5) {                                                      //   its walls (1 the inner, towards the globe: lit by it; 2 the outer): slanted fins in coded groups, a pulse running round
      float sx = deg / 1.5 + (v - .5) * 1.4, lF = lod(fa / 1.5 * 1.4), gate = step(.30, h21(vec2(floor(deg / 22.5), sd * 31. + 5.))) * (.4 + .6 * h21(vec2(floor(deg / 45.), sd * 3. + 8.)));
      float fin = mix(.34, ln(sx, fa / 1.5, 1.5), lF) * step(.14, v) * step(v, .86), run = pow(fract(u * 3. - uTime * .09 + sd), 9.);
      col = uCC * fin * gate * (.9 + 2.2 * run + .7 * st) + uCA * (sh < 1.5 ? .40 : .12) * fl + (uCA * .7 + uCB * .6) * ed * 1.5;
    } else if (sh < 4.5) {                                                      //   the web between the rail and the rim: struts
      float l7 = lod(fa / 7.5 * 1.5), tri = abs(fract(deg / 7.5) - .5) * 2., wz = max(fa / 7.5 * 2., fv) * 1.6, strut = (1. - sst(wz * .5, wz * 1.5, abs(v - tri))) * l7;      // a zigzag truss (round 2: straight rungs = a ladder, the strip of film again) col = uCC * (1.3 * strut + (1. - l7) * .14) + uCA * .03;
    } else { float c = fract(u * 5. - uTime * .13 + sd); col = uCB * (1.3 + 2.4 * pow(c, 12.)) + uCA * .2 * fl; }      //   the rail, with running lights
    col *= (1. + .5 * st) * sst(-.004, .012, vFace) * mix(1., .6, og);
  } else if (kind < 1.5) {                                                      // a notched double arc; vT.z = how far it is at its station
    float x = u * 96. - uTime * .35, l96 = lod(fu * 96.), dash = (step(.5, fract(x)) * l96 + (1. - l96) * .5) * step(.08, v) * step(v, .34);
    float f24 = fract(u * 24.), notch = step(min(f24, 1. - f24), .05 * v) * step(.05, v) * lod(fu * 24.), dbl = step(.56, v) * step(v, .70) + step(.86, v);
    if (sh < .5) col = uCC * (dbl * 1.7 + dash * 1.0) + uCB * (notch * 2.6 + dbl * st * 1.6 + cap * 3.) + (uCA * .7 + uCB * .5) * ed * 1.2 + uCA * .10;
    else col = (uCC * .8 + uCB * (.3 + .9 * st)) * (.5 + ed) + uCB * cap * 2.;
  } else if (kind < 2.5) {                                                      // a hairline with comets; vT.w = turns a second; vT.z = stopped
    float n = 2., dir = sd > .5 ? 1. : -1., c = fract(dir * (u * n - uTime * vT.w * n) + sd * 7.);
    col = uCA * .30 + uCC * .35 + uCB * ((4.2 * pow(c, 10.) + .5 * pow(c, 2.5)) * (1. - st) + 1.5 * st + cap * 3.);
  } else {                                                                      // a band of glyphs that are not letters; vT.w = cells round it
    float tau = uTime * 1.1 * (sd > .5 ? 1. : -1.) + sd * 9., march = floor(tau) + sst(0., .32, fract(tau)), x = u * vT.w + march, cx = floor(x), fx = fract(x), lg = lod(fu * vT.w * 2.5);
    float on = step(h21(vec2(cx, sd * 13. + 1.)), .80) * step(.22, h21(vec2(floor(cx / 9.), sd * 13. + 2.)));
    vec2 q = vec2((fx - .2) / .6, (v - .2) / .6), sub = floor(q * vec2(2., 3.)), f2 = fract(q * vec2(2., 3.)); float inb = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
    float ch = floor(uTime * .7 + h21(vec2(cx, 9.)) * 9.) * step(.84, h21(vec2(cx, 4.))); vec3 hh = h23(vec2(cx * 7. + sub.x + sub.y * 3., sd * 91. + ch));
    float wx = .17, wy = .25, stroke = max(step(f2.x, wx) * step(.42, hh.x), step(f2.y, wy) * step(.42, hh.y));
    stroke = max(stroke, max(step(1. - wx, f2.x) * step(.5, sub.x) * step(.55, hh.z), step(1. - wy, f2.y) * step(1.5, sub.y) * step(.6, hh.z)));
    col = (uCB * .75 + uCC * .6) * (stroke * inb * on * lg * 2.1 + (1. - lg) * .5 * on) + uCA * .08 + (uCA * .6 + uCB * .9) * ed * 1.3 + uCB * cap * 3.; g = uMixG.y;
  }
  gl_FragColor = vec4(col * (mask * vLt * g * eyeGround().y /* v11 eye4 integ: (not over the living eye's body) */ * sightClear() * depthCue() * wordClear() * holo() * uGain * uLevel), 1.); }`;

const CRAFT_VERT = /* glsl */`
attribute vec4 aSat; attribute vec3 aBary; uniform mat4 uSat[${NS}]; uniform vec4 uST[${NS}]; uniform mat4 uRootInv; uniform float uR, uSmall;
varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL, vP, vC, vB; varying vec4 vSat, vST; varying float vLt;
${SIZE}
void main() { int i = int(aSat.x + .5); vec4 T = uST[i]; vec3 q = position; if (aSat.y > .5) q.z = .14 + aSat.z * T.x; vec3 p = (uSat[i] * vec4(q, 1.)).xyz;
  vUv = uv; vL = position; vSat = aSat; vST = T; vB = aBary; vP = p; vC = (uRootInv * vec4(cameraPosition, 1.)).xyz / uR; vCamL = vC; vLt = T.w * (i < 3 ? 1. : sizeK(uSmall));
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vWN = vec3(0., 0., 1.); gl_Position = projectionMatrix * viewMatrix * w; }`;
const CRAFT = COMMON + /* glsl */`
varying vec3 vB; varying vec4 vSat, vST; varying float vLt;
void main() { vec3 col;
  if (vSat.y > .5) col = (uCB * .8 + uCC * .5) * (vST.y * pow(1. - vSat.z, 1.3) * (.75 + .25 * sin(vSat.z * 40. - uTime * 11.)));      // its sight line
  else { float mb = min(min(vB.x, vB.y), vB.z), edge = 1. - sst(0., max(fwidth(mb), 1e-4) * 1.4, mb);      // a solid: every facet lit by the globe it circles, a rim towards the lens, its real edges drawn
    vec3 N = normalize(cross(dFdx(vP), dFdy(vP))), V = normalize(vC - vP); if (dot(N, V) < 0.) N = -N;
    float lam = max(dot(N, -normalize(vP)), 0.), rim = pow(1. - max(dot(N, V), 0.), 2.5);
    if (vSat.w < .5) { float r = length(vL.xy) / .045, gl = 1. - sst(0., .22, length(vL.xy / .045 - vec2(.28, .30)));      //   (part 0: the lens: a dark well, a bright ring, one glint)
      col = (uCB * (1.1 + 2.2 * vST.z) + uCC * .9) * (sst(.30, .42, r) * (1. - .55 * sst(.62, .70, r)) + .9 * step(.84, r)) * (.85 + .15 * sin(uTime * 7. + vSat.x * 2.)) + uCB * 2.4 * gl + uCA * .25; }
    else col = uCA * (.06 + .95 * lam) + uCB * (.45 * lam * lam + .25 * rim) + uCC * (edge * (vSat.w > 4.5 ? .9 : 1.9) + .35 * rim); }
  gl_FragColor = vec4(col * (vLt * eyeGround().y /* v11 eye4 integ */ * sightClear() * depthCue() * wordClear() * holo() * uGain * uLevel), 1.); }`;

const FIELD_VERT = /* glsl */`
attribute vec4 aSeed, aLine; uniform mat3 uB0, uB1; uniform mat4 uRootInv; uniform float uTime, uWrath, uR, uPx, uSize, uFloor, uTop, uSmall;
varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL, vP, vC; varying vec2 vA;
${SIZE}
void main() { float L = mix(1.13, 1.46, aLine.x), A = (1.5708 - asin(sqrt(1.085 / L))) * mix(.35 + .65 * aSeed.x, 1., aLine.w);
  float rate = mix(.07 + .10 * aSeed.y, .11 + .09 * fract(aLine.y * 7.31), aLine.w) / L, f = fract(aLine.z + uTime * rate);
  float th = 1.5708 + A * (2. * f - 1.), az = aLine.y + uTime * .06 * (aSeed.z - .5) * (1. - aLine.w) + uWrath * 1.1 * (th - 1.5708) * (.6 + .8 * aLine.x);
  float s = sin(th), r = L * s * s * (1. + uWrath * .012 * sin(uTime * 19. + aSeed.w * 60.));
  vec3 p = r * vec3(s * cos(az), s * sin(az), cos(th)), pb = normalize(mix(uB0 * p, uB1 * p, smoothstep(1.15, 1.42, L))) * r;
  vUv = uv; vL = position; vP = pb; vC = (uRootInv * vec4(cameraPosition, 1.)).xyz / uR; vCamL = vC; vWN = vec3(0., 0., 1.);
  vec4 w = modelMatrix * vec4(pb, 1.); vW = w.xyz; vec4 mv = viewMatrix * w;
  float px = uSize * (.5 + 1.5 * aSeed.w * aSeed.w) * mix(1., .70, aLine.w) * uR * uPx / max(-mv.z, .1), ps = max(px, 1.5);
  vA = vec2(aSeed.w, sin(3.14159 * f) * (px / ps) * (px / ps) * mix(.8 + .5 * sin(uTime * (2. + 5. * aSeed.x) + aSeed.z * 40.), 1.25, aLine.w) * (1. + .6 * smoothstep(.8, 1., abs(2. * f - 1.)))
    * smoothstep(uFloor - .32, uFloor + .10, pb.y) * (1. - smoothstep(uTop - .30, uTop, pb.y)) * sizeK(uSmall));
  gl_PointSize = ps; gl_Position = projectionMatrix * mv; }`;
const FIELD = COMMON + /* glsl */`
varying vec2 vA;
void main() { float d = length(gl_PointCoord - .5) * 2., a = sst(1., .25, d);
  gl_FragColor = vec4(mix(uCA * 1.3, uCB * 1.6, vA.x) * (a * vA.y * eyeGround().x /* v11 eye4 integ: (not over the opening of the lids) */ * sightClear() * depthCue() * wordClear() * holo() * uGain * uLevel), 1.); }`;

// THE DISC OF MATTER. Its own plane (uDM); vL = the vertex in the disc's axes (the disc lies in XY). Every ringlet turns rigidly at its own rate: nothing winds up.
const ARMS = /* glsl */`
float arms(float a, float r, float w) { return .5 + .5 * cos(6.28318 * (2. * (a - uTime * .006) + (2.3 + 1.0 * w) * log2(r / 1.5))); }`;
const DISC_VERT = /* glsl */`
uniform mat3 uDM; uniform mat4 uRootInv; uniform float uR, uSmall;
varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL, vP, vC; varying float vLt;
${SIZE}
void main() { vec3 p = uDM * position; vUv = uv; vL = position; vP = p; vC = (uRootInv * vec4(cameraPosition, 1.)).xyz / uR; vCamL = vC; vLt = mix(.7, 1., sizeK(uSmall));
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vWN = vec3(0., 0., 1.); gl_Position = projectionMatrix * viewMatrix * w; }`;
const DISC = COMMON + ARMS + /* glsl */`
uniform float uDW, uBoardZ, uDIn, uDOut; varying float vLt;
void main() { float r = length(vL.xy), a = atan(vL.y, vL.x) / 6.28318 + .5, wd = uDOut - uDIn, x = (r - uDIn) / wd, fr = max(fwidth(r), 1e-4) / wd;
  float board = sst(uBoardZ + .10, uBoardZ + 1.5, vP.z) /* v11 eye5 hall p2: (was + .60: the disc ended in a chopped edge, a cut ribbon, where it goes behind the board's plane: bench close, upper right; it thins out over 1.4 radii of depth now) */;
  // v11 eye5 hall p2: (look 3: the band's other chopped end is where it dives behind the lid mass, which hides it by depth along a hard line: inside the mass's footprint, 1.6 x 1.05 radii, the disc
  //   thins out as it nears the Eye's own plane, so it is gone before the mass cuts it)
  board *= mix(sst(-.05, .50, vP.z), 1., sst(.85, 1.25, length(vP.xy / vec2(1.6, 1.05))));
  float k0 = vLt * board * uGain * uLevel; if (k0 < 1e-3) { gl_FragColor = vec4(0., 0., 0., 1.); return; }      // (nothing of it here: no work)
  float env = sst(0., .025, x) * pow(max(1. - x, 0.), 1.5), rim = sst(0., .012, x) * (1. - sst(.02, .06, x));
  float nb = 44., bi = floor(x * nb), bf = fract(x * nb), rb = uDIn + (bi + .5) / nb * wd, bw = h21(vec2(bi, 7.));
  float ph = fract(a + uTime * .026 * pow(rb / 1.5, -1.5)), m = 10. + floor(h21(vec2(bi, 3.)) * 22.);
  float on = sst(.50, .62, pn(vec2(ph * m, bi * 3.7 + 11.), m) + .26 * bw), gap = step(.16, bw);                 // arcs of matter of unequal length; a lane swept empty
  float lb = lod(fr * nb), la = lod(m * fr * wd / (6.28318 * r) * 3.);
  float dens = mix(.42, mix(.3 + .5 * bw, .25 + .75 * on, la) * gap * (.5 + .9 * bw), lb);
  float line = (1. - sst(.07, .20, abs(bf - .5))) * lb * gap * mix(.5, on, la) * step(.52, bw);      // the bright ringlets
  float ar = arms(a, r, uDW), aa = 6.28318 * (a + uTime * .010), cloud = .5 + .27 * sin(aa * 5. + x * 9. + 2. * sin(aa * 2. - x * 5.)) + .23 * sin(aa * 13. - x * 21.);
  float mtr = dens * (.07 + 1.55 * ar * ar) * (.35 + 1.3 * cloud);
  float pulse = uDW > .002 ? pow(.5 + .5 * cos(6.28318 * (x * 2.5 + uTime * .55)), 6.) * uDW : 0.;             // wrath: light runs inward through it
  vec3 col = (uCA * (.42 * mtr) + uCC * (.16 * mtr + .40 * line * (.06 + 1.2 * ar * ar)) + uCB * (.34 * pulse * (.25 + mtr))) * env + (uCB * .30 + uCC * .25) * rim * (.5 + .5 * ar + .8 * uDW);
  gl_FragColor = vec4(col * (k0 * mix(1., .5, overGlobe()) * eyeGround().x /* v11 eye4 integ */ * sightClear() * depthCue() * wordClear() * holo()), 1.); }`;
const DUST_VERT = /* glsl */`
attribute vec4 aSeed; uniform mat3 uDM; uniform mat4 uRootInv; uniform float uTime, uR, uPx, uSize, uSmall, uDW, uBoardZ, uDIn, uDOut;
varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL, vP, vC; varying vec2 vA;
${SIZE} ${ARMS}
void main() { float wd = uDOut - uDIn, x = pow(aSeed.x, 1.7), r = uDIn + .02 + wd * x, a0 = aSeed.y + uTime * .026 * pow(r / 1.5, -1.5), a = a0 * 6.28318;
  float ec = .05 * aSeed.w * sin(a + aSeed.z * 40.), h = (aSeed.z - .5) * (.05 + .16 * x) * (.6 + .8 * aSeed.w);       // a little eccentric, a thickness that grows outward
  vec3 pl = vec3((r + ec) * cos(a), (r + ec) * sin(a), h), p = uDM * pl;
  vUv = uv; vL = position; vP = p; vC = (uRootInv * vec4(cameraPosition, 1.)).xyz / uR; vCamL = vC; vWN = vec3(0., 0., 1.);
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vec4 mv = viewMatrix * w;
  float big = step(.94, aSeed.w), px = uSize * (.45 + 1.1 * aSeed.w * aSeed.w + 1.6 * big) * uR * uPx / max(-mv.z, .1), ps = max(px, 1.5);
  float ar = arms(fract(a0) , r, uDW), pulse = pow(.5 + .5 * cos(6.28318 * (x * 2.5 + uTime * .55)), 6.) * uDW;
  vA = vec2(aSeed.w, (px / ps) * (px / ps) * pow(1. - x, .8) * (.16 + 1.4 * ar * ar + 1.5 * pulse) * (.75 + .25 * sin(uTime * (1.5 + 4. * aSeed.z) + aSeed.x * 50.))
    * smoothstep(uBoardZ + .10, uBoardZ + 1.5, p.z) /* v11 eye5 hall p2: (as the disc) */ * mix(.5, 1., sizeK(uSmall)));
  gl_PointSize = ps; gl_Position = projectionMatrix * mv; }`;

// ---- geometry
/** rings as sheets swept round +Z: each sheet [r0, z0, r1, z1]; aRing = (ring id, kind, sheet, seed); uv = (angle / 2 pi, across the sheet) */
function ringsGeometry(list, segs = 384) { const pos = [], uv = [], ar = [], idx = []; let base = 0;
  for (const { id, kind, seed, sheets } of list) sheets.forEach(([r0, z0, r1, z1], s) => {
    for (let i = 0; i <= segs; i++) { const a = i / segs * Math.PI * 2, c = Math.cos(a), n = Math.sin(a); pos.push(r0 * c, r0 * n, z0, r1 * c, r1 * n, z1); uv.push(i / segs, 0, i / segs, 1); ar.push(id, kind, s, seed, id, kind, s, seed); }
    for (let i = 0; i < segs; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } base += (segs + 1) * 2; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aRing', new THREE.Float32BufferAttribute(ar, 4)); g.setIndex(idx); const nn = new Float32Array(pos.length); for (let i = 2; i < nn.length; i += 3) nn[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); return g; }

/** the five instruments in one geometry (each in its own axes: +Z its lens, +Y towards its carriage); aSat = (id, sight line?, 0..1 along it, part), aBary (only REAL
 *  edges are drawn: the diagonal of every rectangle is left out). Parts: 0 lens, 1 barrel and hood, 2 tail, 3 yoke and carriage, 5 vanes; 4 the sight line. */
function craftGeometry() { const pos = [], sat = [], bar = [], HP = Math.PI / 2, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const add = (g, id, part, beam) => { const n = g.index ? g.toNonIndexed() : g, P = n.attributes.position;
    for (let t = 0; t < P.count; t += 3) { const V = [A.fromBufferAttribute(P, t), B.fromBufferAttribute(P, t + 1), C.fromBufferAttribute(P, t + 2)], b = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      for (let j = 0; j < 3; j++) { e1.subVectors(V[(j + 1) % 3], V[j]); e2.subVectors(V[(j + 2) % 3], V[j]); const l = e1.length() * e2.length(); if (l > 1e-12 && Math.abs(e1.dot(e2) / l) < 0.13) for (let k = 0; k < 3; k++) b[k][j] = 1; }      // (a right angle: its opposite side is a diagonal)
      for (let j = 0; j < 3; j++) { const z = V[j].z; pos.push(V[j].x, V[j].y, beam ? 0 : z); sat.push(id, beam ? 1 : 0, beam ? z : 0, part); bar.push(b[j][0], b[j][1], b[j][2]); } }
    g.dispose(); if (n !== g) n.dispose(); };
  for (let id = 0; id < NS; id++) {
    add(new THREE.CylinderGeometry(0.040, 0.046, 0.17, 6, 1, true).rotateX(HP), id, 1);                                        // the barrel
    add(new THREE.CylinderGeometry(0.060, 0.049, 0.055, 6, 1, true).rotateX(HP).translate(0, 0, 0.1125), id, 1);              // the hood
    add(new THREE.CircleGeometry(0.045, 6).translate(0, 0, 0.100), id, 0);                                                      // the lens
    add(new THREE.ConeGeometry(0.046, 0.06, 6, 1, true).rotateX(-HP).translate(0, 0, -0.115), id, 2);                          // the tail
    add(new THREE.BoxGeometry(0.010, 0.085, 0.045).translate(0.058, 0.02, 0), id, 3); add(new THREE.BoxGeometry(0.010, 0.085, 0.045).translate(-0.058, 0.02, 0), id, 3);      // the yoke
    add(new THREE.BoxGeometry(0.126, 0.012, 0.045).translate(0, 0.066, 0), id, 3); add(new THREE.BoxGeometry(0.022, 0.032, 0.022).translate(0, 0.088, 0), id, 3);
    if (id < 3) add(new THREE.BoxGeometry(0.17, 0.066, 0.06).translate(0, 0.14, 0), id, 3);                                     // the carriage, round the ring's section
    add(new THREE.BoxGeometry(0.085, 0.005, 0.10).rotateZ(0.5).translate(0.108, -0.018, -0.02), id, 5); add(new THREE.BoxGeometry(0.085, 0.005, 0.10).rotateZ(-0.5).translate(-0.108, -0.018, -0.02), id, 5);      // two vanes
    add(new THREE.ConeGeometry(0.012, 1, 5, 1, true).rotateX(HP).translate(0, 0, 0.5), id, 4, true); }                          // the sight line
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSat', new THREE.Float32BufferAttribute(sat, 4)); g.setAttribute('aBary', new THREE.Float32BufferAttribute(bar, 3)); return g; }

/** the field: `lines` beaded lines of flux of `beads` each, and `free` motes. aLine = (L 0..1, azimuth, phase, 1 = on a line), aSeed = four numbers of its own */
function fieldGeometry(rand, lines = 44, beads = 56, free = 2200) { const n = lines * beads + free, seed = new Float32Array(n * 4), line = new Float32Array(n * 4); let k = 0;
  for (let l = 0; l < lines; l++) { const L = 0.12 + 0.88 * rand(900 + l, 1), az = (l + 0.6 * rand(900 + l, 2)) / lines * Math.PI * 2, ph = rand(900 + l, 3);
    for (let b = 0; b < beads; b++, k++) { line.set([L, az, ph + b / beads, 1], k * 4); seed.set([rand(k, 11), rand(k, 12), rand(k, 13), 0.35 + 0.3 * rand(k, 14)], k * 4); } }
  for (let i = 0; i < free; i++, k++) { line.set([Math.pow(rand(k, 21), 1.3), rand(k, 22) * Math.PI * 2, rand(k, 23), 0], k * 4); seed.set([rand(k, 11), rand(k, 12), rand(k, 13), rand(k, 14)], k * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4)); g.setAttribute('aLine', new THREE.BufferAttribute(line, 4)); return g; }

/** the disc: a flat annulus in XY (inner, outer), and its grains (aSeed = four numbers of its own) */
function discGeometry(r0, r1, segs = 160) { const g = new THREE.RingGeometry(r0, r1, segs, 1); return g; }
function dustGeometry(rand, n = 9000) { const seed = new Float32Array(n * 4); for (let k = 0; k < n; k++) seed.set([rand(k, 31), rand(k, 32), rand(k, 33), rand(k, 34)], k * 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4)); return g; }

export function build(ctx) {
  const P = ctx.P, HP = Math.PI / 2, TAU = Math.PI * 2;
  const hair = (r, w = 0.006) => [[r - w, 0, r + w, 0], [r, -w, r, w]];
  // ---- the apparatus (one mesh)
  const RINGS = [
    { id: 0, kind: 0, seed: 0.72, sheets: [[1.30, 0.028, 1.44, 0.028], [1.30, -0.028, 1.30, 0.028], [1.44, -0.028, 1.44, 0.028], [1.30, -0.028, 1.44, -0.028], [1.258, 0, 1.30, 0], [1.246, 0, 1.258, 0]] },      // a box section, a web, a rail
    { id: 1, kind: 2, seed: 0.81, sheets: hair(1.13) },                                                 // the hoop
    { id: 2, kind: 3, seed: 0.27, sheets: [[1.09, -0.034, 1.09, 0.034]] },                               // the crest (a strip that stands on the plane of the look)
    { id: 3, kind: 1, seed: 0.5, sheets: [[1.215, 0, 1.275, 0], [1.275, -0.012, 1.275, 0.012]] },        // the travelling arc
    { id: 4, kind: 2, seed: 0.22, sheets: hair(1.0, 0.007) },                                            // the cheek arc (a small circle: scaled and pushed off-centre in update)
  ];
  const I3 = () => new THREE.Matrix3(), uM = Array.from({ length: NR }, I3), uT = Array.from({ length: NR }, () => new THREE.Vector4(1, 0, 0, 0)), uWn = Array.from({ length: NR }, () => new THREE.Vector4(0, 1, 0, 0)), uLt = new Array(NR).fill(1);
  const uClear = { value: 1 }, uBack = { value: 0.36 }, uMixG = { value: new THREE.Vector2(1, 1) }, uSmall = { value: 1 }, uFar = { value: 0.5 };
  const ringMat = ctx.material(RING, { vert: RING_VERT, uniforms: { uM: { value: uM }, uT: { value: uT }, uWn: { value: uWn }, uLt: { value: uLt }, uClear, uBack, uMixG, uSmall, uFar } });
  ctx.mesh(ringsGeometry(RINGS), ringMat, ctx.ball, LAYER.ORBIT);
  // ---- the instruments (one mesh; front faces only: they are solids)
  const uSat = Array.from({ length: NS }, () => new THREE.Matrix4()), uST = Array.from({ length: NS }, () => new THREE.Vector4(0.2, 0.5, 0, 1));
  const craftMat = ctx.material(CRAFT, { vert: CRAFT_VERT, side: THREE.FrontSide, uniforms: { uSat: { value: uSat }, uST: { value: uST }, uClear, uBack, uSmall } });
  ctx.mesh(craftGeometry(), craftMat, ctx.ball, LAYER.ORBIT + 0.3);
  const cap = ctx.opts && ctx.opts.caption ? { y: -4.4, h: 2.0, ...ctx.opts.caption } : null, low = cap ? Math.max(0.6, -(cap.y + cap.h * 0.5) / ctx.R - P.keep) : 0, TOP = 1.16;
  // the two free craft (ids 3, 4): inclined, precessing orbits kept between the word's ground and TOP
  const SAT = [0, 1].map(i => { const r = 1.20 + 0.10 * i, lim = Math.asin(Math.min(1, Math.min(cap ? low : 9, TOP - 0.06) / r));
    return { r, beta: Math.min(0.40 + 0.5 * ctx.rand(800 + i, 1), lim), node: ctx.rand(800 + i, 2) * TAU, prec: (0.05 + 0.08 * ctx.rand(800 + i, 3)) * (i % 2 ? -1 : 1), rate: (0.42 + 0.3 * ctx.rand(800 + i, 4)) * (i % 2 ? 1 : -1), a0: ctx.rand(800 + i, 5) * TAU }; });
  // ---- the field (one set of points)
  const uB0 = { value: I3() }, uB1 = { value: I3() }, uPx = { value: 1000 }, uSize = { value: 0.011 }, uFloor = { value: -9 }, uTop = { value: TOP + 0.12 };
  const fieldMat = ctx.material(FIELD, { vert: FIELD_VERT, uniforms: { uB0, uB1, uPx, uSize, uFloor, uTop, uClear, uBack, uSmall } });
  const field = ctx.points(fieldGeometry(ctx.rand), fieldMat, ctx.ball, LAYER.ORBIT + 0.6); const _sz = new THREE.Vector2();
  // ---- the disc of matter (one mesh, unit annulus scaled in the shader's own numbers) and its grains (one set of points)
  const DIN = 1.50, uDM = { value: I3() }, uDW = { value: 0 }, uBoardZ = { value: ctx.env ? ctx.env.boardZ / ctx.R : -99 }, uDIn = { value: DIN }, uDOut = { value: Math.max(DIN + 0.3, P.discOut) }, uDSize = { value: 0.008 };
  const discMat = ctx.material(DISC, { vert: DISC_VERT, uniforms: { uDM, uDW, uBoardZ, uDIn, uDOut, uClear, uBack, uSmall } });
  const discMesh = ctx.mesh(discGeometry(DIN, uDOut.value), discMat, ctx.ball, LAYER.ORBIT + 0.1);
  const dustMat = ctx.material(FIELD, { vert: DUST_VERT, uniforms: { uDM, uDW, uBoardZ, uDIn, uDOut, uPx, uSize: uDSize, uClear, uBack, uSmall } });
  const dustPts = ctx.points(dustGeometry(ctx.rand), dustMat, ctx.ball, LAYER.ORBIT + 0.7);
  field.onBeforeRender = (renderer, scene, camera) => { const rt = renderer.getRenderTarget(), h = rt ? rt.height : renderer.getDrawingBufferSize(_sz).y; uPx.value = h * camera.projectionMatrix.elements[5] * 0.5; };

  // ---- scratch (this Eye's own; nothing in it outlives a call)
  const qc2 = new THREE.Quaternion(), E = new THREE.Euler(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), QI = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), qD = new THREE.Quaternion(), qR0 = new THREE.Quaternion(), qInv = new THREE.Quaternion(), qBlade = new THREE.Quaternion();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), g = new THREE.Vector3(), ex = new THREE.Vector3(), ey = new THREE.Vector3(), nn = new THREE.Vector3(), pc = new THREE.Vector3(), pf = new THREE.Vector3(), UPY = new THREE.Vector3(0, 1, 0), ZP = new THREE.Vector3(0, 0, 1);
  const eul = (x, y, z, out) => out.setFromEuler(E.set(x, y, z, 'YXZ'));
  const setM = (i, quat) => uM[i].setFromMatrix4(m4.makeRotationFromQuaternion(quat));
  const wrapPi = a => a - TAU * Math.round(a / TAU);
  // fixed axes: the hoop's in the look's own frame, the travelling arc's in the Eye's; the arc's station = the turn at which its circle is nearest the hall
  const qHoop = new THREE.Quaternion().setFromUnitVectors(ZP, new THREE.Vector3(0.45, 0.64, -0.62).normalize()), qArc = new THREE.Quaternion().setFromUnitVectors(ZP, new THREE.Vector3(-0.35, 0.72, -0.60).normalize());
  let uArcFront = 0; { let best = -9; for (let i = 0; i < 360; i++) { const a = i / 360 * TAU; v1.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(qArc); if (v1.z > best) { best = v1.z; uArcFront = i / 360; } } }
  // THE WORD'S GROUND (the hall only): no ring may hang lower than `low` eye radii under the centre. A ring that would is tipped towards the level (about the
  // line where it cuts the level plane) just far enough; the craft keep to orbits and stations above it; the motes fade out.
  const lift = (quat, r) => { if (!cap || r <= low) return quat; const c = Math.sqrt(1 - (low / r) * (low / r)); v1.set(0, 0, 1).applyQuaternion(quat); const ny = v1.y; if (Math.abs(ny) >= c) return quat;
    const sg = ny >= 0 ? 1 : -1; v2.set(0, sg, 0); v3.crossVectors(v1, v2); if (v3.lengthSq() < 1e-8) return quat; v3.normalize(); return quat.premultiply(qc2.setFromAxisAngle(v3, Math.asin(c) - Math.asin(Math.abs(ny)))); };

  function update(state) {
    const t = state.t, lagK = Math.max(0.05, P.lag), sw = P.swing, fo = P.follow, taps = TAPS.map(d => state.past(d * lagK));
    const sum = (w, f) => { let s = 0; for (let k = 0; k < NT; k++) { const c = w[0][k] + sw * w[1][k]; if (Math.abs(c) > 1e-5) s += c * f(taps[k]); } return s; };
    const look = (w, out) => eul(sum(w, p => p.pitch), sum(w, p => p.yaw), 0, out);
    look(W.A, qA); look(W.B, qB); look(W.C, qC); look(W.D, qD);
    const part = (quat, f, out) => out.copy(QI).slerp(quat, clamp(f * fo, 0, 1.2));
    const w0 = smoother(clamp(sum(W.B, p => p.wrath))), w1 = smoother(clamp(sum(W.C, p => p.wrath))), wS = smoother(clamp(sum(W.D, p => p.wrath)));      // wrath as each part answers it: the great ring, the hoop a beat later, the rest softly
    const kS = smoother(clamp(sum(W.D, p => Math.max(p.lock, p.wrath)))), kAll = clamp(sum(W.D, p => Math.max(p.lock, p.wrath)));
    const hush = clamp(Math.max(P.hush, (state.ask && +state.ask.hush) || 0)), on = 1 - hush;
    uClear.value = clamp(P.clear); uBack.value = P.back; uMixG.value.set(P.rings, P.glyphs); uSmall.value = P.small; uSize.value = 0.011 * P.mote; uDSize.value = 0.008 * P.mote; uFar.value = P.far;
    ringMat.uniforms.uGain.value = P.gain * on; craftMat.uniforms.uGain.value = P.gain * P.craft * on; fieldMat.uniforms.uGain.value = P.gain * P.field * on; discMat.uniforms.uGain.value = P.gain * P.disc * on; dustMat.uniforms.uGain.value = P.gain * P.disc * P.dust * on; discMesh.visible = P.gain * P.disc * on > 1e-3; dustPts.visible = discMesh.visible && P.dust > 1e-3;

    // WRATH's figure (round 3; round 2's "blade" was a level bar from the hall): the great ring stands steeper on the look and GYRATES about the line of sight,
    // slow and heavy and never at rest (two unlike sines: a pure function of t); bound to the look at once, so it turns with every turn of the Eye.
    const gy = P.gyre * (0.55 * Math.sin(0.47 * t) + 0.25 * Math.sin(1.13 * t + 1.3));
    qBlade.copy(qA).multiply(eul(0, 0, gy, q)).multiply(eul(-(HP + P.wtilt + 0.06 * Math.sin(0.83 * t + 0.7)), 0, 0, q));
    // 0 THE GREAT RING: a visor. Its normal leans back by `tilt` (the near arc is raised over the iris), it rocks and its high point sways from side to side.
    //   On a lock the rocking dies; in wrath it drops into the blade and its own turning stops.
    { const calm = 1 - 0.8 * kS;
      part(qC, 0.35, qa).multiply(eul(-(HP + P.tilt + 0.05 * calm * Math.sin(0.31 * t)), 0.22 + 0.16 * calm * Math.sin(0.23 * t + 1), 0, q)); qa.slerp(qBlade, w0); lift(qa, 1.44); qR0.copy(qa);
      q.set(0, 0, Math.sin(0.09 * t), Math.cos(0.09 * t)); setM(0, qa.multiply(q)); uT[0].set(1, 0, w0, 0); uWn[0].set(0, 1, 0, 0); uLt[0] = 1; }
    // 1 THE HOOP: bound to the look (quick, one overshoot), leaning to one side, wobbling about the line of sight; in wrath it joins the blade a beat after the great ring
    { qa.copy(qA).multiply(eul(0, 0, (0.20 * Math.sin(0.5 * t) + 0.08 * Math.sin(1.3 * t + 2)) * (1 - 0.7 * kS) - 0.9 * gy * w1, q)).multiply(qHoop); setM(1, lift(qa, 1.14));
      uT[1].set(1, 0, 0.5 * w1, 0.55); uWn[1].set(0, 1, 0, 0); uLt[1] = 0.8 + 0.1 * w1; }
    // 2 THE CREST: a strip of glyphs in the plane of the look (seen from the front, a strip standing on the brow). Calm, from 42 to 112 degrees off the look
    //   (over the top and down the back); on a lock it comes forward (36 to 98); in wrath it folds into a horn over the look (36 to 76).
    { qa.copy(qB).multiply(eul(0, HP, 0, q)); setM(2, qa); const a0 = mix(42, 36, kS), a1 = mix(mix(112, 98, kS), 76, wS);
      uT[2].set(1, 0, wS, 104); uWn[2].set((180 - (a0 + a1) / 2) / 360, (a1 - a0) / 720, 0, 0); uLt[2] = 1 + 0.5 * wS; }
    // 3 THE TRAVELLING ARC: 100 degrees of a notched double line, going round its own circle; on a lock that arc goes out as the same arc lights at its station (nearest the hall)
    { part(qD, 0.5, qa).multiply(qArc); setM(3, lift(qa, 1.275)); uT[3].set(1, 0, kS, 0); uWn[3].set(0.3 + 0.045 * t, 0.139, uArcFront, kS); uLt[3] = 1; }
    // 4 THE CHEEK ARC: a hairline on a small circle at one side of the look (the plane 0.92 radii to its left), from under the look to over it; it goes out in wrath
    { part(qC, 0.8, qa).multiply(eul(0, -HP, 0, q)); setM(4, qa); uT[4].set(0.861, 0.92, 0, 0.16); uWn[4].set(20 / 360, 55 / 360, 0, 0); uLt[4] = 0.9 * (1 - wS); }

    // THE INSTRUMENTS. 0..2 ride the great ring (in its frame before its own turning); 3, 4 fly free.
    const D = Math.max(4, state.dist / ctx.R); uFloor.value = cap ? -low : -9; nn.set(0, 0, 1).applyQuaternion(qR0); qInv.copy(qR0).invert();
    for (let i = 0; i < NS; i++) { const ct = CRAFT_TAP[i], pa = taps[ct - 1].gaze, pb = taps[ct].gaze, pcz = taps[ct + 1].gaze, big = i < 3, k = smoother((kAll - 0.1 * i) / (1 - 0.1 * (NS - 1)));      // (one after another, each taking about half a second)
      g.set(pa[0] + 2 * pb[0] + pcz[0], pa[1] + 2 * pb[1] + pcz[1], pa[2] + 2 * pb[2] + pcz[2]).normalize(); let s = 1;
      if (big) { s = BIG[i] * P.big;
        // where on the ring: calm, round and round with a wander of its own; on a lock, the arc nearest the line of sight (closer together in the blade)
        v1.copy(g).applyQuaternion(qInv); const af = Math.atan2(v1.y, v1.x), ac = i * TAU / 3 + 0.4 + 0.10 * t + 0.25 * Math.sin(0.37 * t + i * 2.1);
        const st = af + [-1, 1, 1][i] * mix([0.42, 0.42, 0.80][i], [0.60, 0.60, 0.92][i], wS), a = ac + k * wrapPi(st - ac);
        v3.set(RG * Math.cos(a), RG * Math.sin(a), -0.14 * s).applyQuaternion(qR0); pc.copy(v3).normalize();
      } else { const S = SAT[i - 3];
        const node = S.node + S.prec * t, a = S.a0 + S.rate * t; v1.set(Math.cos(node), 0, Math.sin(node)); v2.set(-Math.sin(node) * Math.cos(S.beta), Math.sin(S.beta), Math.cos(node) * Math.cos(S.beta));
        pc.copy(v1).multiplyScalar(Math.cos(a)).addScaledVector(v2, Math.sin(a));
        // its station over the brow
        ex.crossVectors(UPY, g).normalize(); ey.crossVectors(g, ex); const th = mix(1.12, 1.0, wS), ph = HP + (i === 3 ? -0.5 : 0.5) + mix(0.08 * Math.sin(0.7 * t), 0.12 * Math.sin(2.3 * t), wS);
        pf.copy(g).multiplyScalar(Math.cos(th)).addScaledVector(ex, Math.sin(th) * Math.cos(ph)).addScaledVector(ey, Math.sin(th) * Math.sin(ph));
        if (k > 0) { qa.setFromUnitVectors(pc, pf); qb.copy(QI).slerp(qa, k); pc.applyQuaternion(qb); }
        s = SMALL; v3.copy(pc).multiplyScalar(mix(S.r, 1.24, k)); }
      // its lens: calm, it surveys a sector of its own (out and forward from where it is, sweeping: seen from the hall its barrel and sight line show side-on);
      // on a lock it SWINGS onto what the Eye looks at; in wrath it shakes
      v1.copy(g).multiplyScalar(D).sub(v3).normalize();
      if (k < 1) { v2.copy(pc).multiplyScalar(0.9).addScaledVector(g, 0.55); v2.x += 0.55 * noise1(t * 0.45 + i * 3.1, 40 + i); v2.y += 0.40 * noise1(t * 0.38 + i * 5.3, 50 + i) - 0.15; v2.normalize(); v1.multiplyScalar(k).addScaledVector(v2, 1 - k); if (v1.lengthSq() < 1e-6) v1.copy(v2); v1.normalize(); }
      v1.x += 0.02 * wS * noise1(t * 6 + i * 3.1, 60 + i); v1.y += 0.02 * wS * noise1(t * 6 + i * 5.3, 70 + i); v1.normalize();
      v2.crossVectors(big ? nn : pc, v1); if (v2.lengthSq() < 1e-6) v2.set(1, 0, 0); v2.normalize(); ey.crossVectors(v1, v2); uSat[i].makeBasis(v2, ey, v1).scale(v1.set(s, s, s)).setPosition(v3);
      uST[i].set(P.sight * mix(0.42 + 0.08 * Math.sin(1.7 * t + i), mix(0.95, 1.5, wS) / s, k), mix(0.9, mix(2.0, 3.0, wS), k), k, 1); }

    // THE DISC: heavy, in a plane of its own near the great ring's calm plane; it follows a tenth of the look, softly, and sways a little
    { part(qD, 0.12, qa).multiply(eul(-(HP + P.discTilt + 0.03 * Math.sin(0.17 * t)), 0.22 + 0.10 * Math.sin(0.11 * t + 2), 0, q)); uDM.value.setFromMatrix4(m4.makeRotationFromQuaternion(qa)); uDW.value = wS; }
    // the field: the inner part follows the look quickly, the outer late
    uB0.value.setFromMatrix4(m4.makeRotationFromQuaternion(qA)); uB1.value.setFromMatrix4(m4.makeRotationFromQuaternion(qC));
    state.pub.orbits = { reticle: 0, crown: kS, blade: w0, hush, disc: P.disc * on, discOut: uDOut.value };
  }
  return { update };
}
