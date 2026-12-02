// v11 eyeswarm body: body.js: THE GLOBE, a machine-god's eyeball with its own anatomy (lab/v11/eye/body/README.md is the hand-over).
// Contract (./api.js): build(ctx) -> { update(state) }. Layers WALL, SHELL, LID. Space: 0.86 .. 1.04 eye radii, the lids at EYE.lid in ctx.lid.
// From the far inside to the outside (everything but the lids TURNS WITH THE LOOK: it hangs in ctx.gaze, so a turn is seen in every shell):
//   1 WALL      the far inner face (the one depth writer), smoked darker towards the limb; on it the FUNDUS: a glow round the root at the back pole,
//               seen deep inside the ball, opposite the iris, when it looks away
//   2 MEMBRANE  r 0.95: a living tissue of light with slow waves pumped from the root forward, and hot rings where the bands of plates meet
//   3 VESSELS   r 0.885 .. 0.93: a tree of real ribbons grown from the root to the limbus; packets of light run along them; in wrath they FILL
//               (the two inner shells lag the globe when it turns, and settle: parallax that moves)
//   4 PLATES    r 1.006: (round 3) 36 rigid plates cut as 12 meridian GORES with staggered cross-seams + 6 petals at the back pole (were: five bands) (bevels, bolts, vents, dials, cells of data), each with a THICKNESS; they
//               part (shrink, lift, hinge on their rear edge) one at a time in calm, in a wave when an order is given, all bristling in wrath
//   5 RINGS     the socket's bezel (teeth that turn with the pupil, twelve segments that light as the lock tightens); the girdle is GONE (round 3: a keg's hoop)
//   6 LIDS      two OPAQUE dark shells in ctx.lid with a lit edge and faint ribs (round 3): they occlude the iris
//   7 RIM       (round 2) the globe's own outline: a lit crescent on the side of the key light, two pixels wide at any size, and a soft inner limb glow:
//               it is what makes the ball a ball from the back of the hall and on the yard's small screen
// ROUND 2 (the critics): plate faces are DARK and the membrane under them is the INTERIOR GLOW seen in the seams; small on screen the plates' line-work
//   fades and dark tiles with lit seams remain; in WRATH the plates draw in and tip further (bands behind the collar reach 1.075: outside EYE.shellMax,
//   under the orbits' 1.10), the seams become cracks over a hot core, and nothing goes pale (pale() = B to C); half way between blue and red the FILLS
//   GO DARK and the seams hold (no milky ball); the lids are one smooth dark shell with a curved lit edge.
// ROUND 3 (the critics on the integrated Eye): the ball is SOLID (wall .96, plates .97, uSolid lowers both when hushed); faces carry a lit and a shaded
//   side and keep a floor of light when the level drops (the dark beat: a body, not hoops); no hoops round the ball (gores, meridian glow under the
//   seams); the inner shells counter-turn slowly about the line of sight, always.
// NOT IN api.js (said in the README, "for the integrator"): PLATES, RINGS and LIDS use a blending of their own, light OVER dark in one pass
//   (One, OneMinusSrcAlpha: premultiplied), so a plate puts out what is under it: that is what makes the ball a body and not a cage.
import * as THREE from 'three';
import { EYE, LAYER, clamp } from './api.js';

export const NAME = 'body';
export const PARAMS = {
  gain: 1,          // its whole light
  wall: 0.96,       // how black the far inner face is (0 = glass, 1 = it puts out everything behind the ball)
  fundus: 1,        // the glow round the root on the far inner face
  membrane: 1,      // the tissue shell under the plates
  vessels: 1,       // the vessel tree
  plates: 1,        // the plates' light
  plateDark: 0.97,  // how much a plate puts out of what is under it (0 = clear glass)
  tip: 0.028,       // how far a plate's front edge lifts when it stands fully open (eye radii)
  lift: 0.006,      // how far the whole plate rises with it
  shrink: 0.10,     // how much a plate draws in towards its centre when open (the gaps widen)
  vent: 0.45,       // how far a plate opens when it vents by itself in calm (0 = they never do)
  rings: 1,         // the bezel and the girdle
  lids: 1,          // the lids' light
  lidDark: 0.97,    // how much the leading blade of a lid puts out
  lag: 1,           // how much the inner shells lag a turn (0 = rigid)
  rim: 1,           // the globe's outline: the lit crescent and the limb glow (0 hides it)
  core: 1,          // the hot core seen in the seams in wrath
  tipWrath: 0.035,  // how much further the plates behind the collar tip in wrath (eye radii; they reach 1.075)
  shrinkWrath: 0.20,// how much more they draw in in wrath (the cracks widen)
  detail: 1,        // the plates' fine line-work (0 = dark tiles and seams only, as from the back of the hall)
  fill: 1,          // (round 3) the light of the plates' FACES: the lit and the shaded side of the ball (its mass on a pale board)
  floor: 0.30,      // (round 3) the least level the faces keep when the Eye goes dark (the dark beat: a body, not hoops)
  turn: 1,          // (round 3) the inner shells' slow counter-turn about the line of sight (a hold is never still); 0 = none
  hushSolid: 0.6,   // (round 3) how much of its darkness the ball gives up when hushed (a head is close before it)
};

const D = Math.PI / 180, SOCK = Math.acos(EYE.socket);      // the socket's half-angle (43 degrees)
const sph = (th, ph, r, o = new THREE.Vector3()) => o.set(r * Math.sin(th) * Math.cos(ph), r * Math.sin(th) * Math.sin(ph), r * Math.cos(th));      // th from the line of sight (+Z)
// ROUND 3: the plates are cut as GORES: NG meridian strips from the collar to GT1 degrees, each cut across twice at latitudes of its own (staggered:
// no seam runs round the ball as a hoop, the long seams are meridians that CONVERGE at the back), and NP petals round the back pole.
const NG = 12, GT0 = 45.6, GT1 = 150.0, NP = 6, PT0 = 152.6, PT1 = 176.0;
const R1 = 1.006, THICK = 0.024;      // the plates' top face and how thick they are

// ---- shader text
const SHADE = /* glsl */`
// one fixed key light in the Eye's own axes (up, left, towards the hall): a hologram that is shaded like a body reads as a body through haze
const vec3 LK = vec3(-.42, .78, .46);
vec3 eyeN(vec3 n) { return normalize(mat3(uRootInv) * n); }
float lnA(float x, float w, float aa) { return 1. - sst(w * .5, w * .5 + aa, abs(x)); }
float trans() { return 4. * uWrath * (1. - uWrath); }                 // 1 half way between blue and red
float fillT() { float k = 1. - trans(); return .30 + .70 * k * k; }  // what the FILLS keep on the way: they go dark, the seams hold the form
uniform float uSolid, uFloor;
float lv() { return min(uLevel, 1.12); }
float lvF() { return max(lv(), uFloor); }                               // the faces keep a floor of light when it goes dark: a body, not hoops
vec3 pale() { return mix(uCB, mix(uCC, uCA, .35), uWrath); }          // what burns: blue-white in calm, a deep orange-red in wrath
float redK() { return 1. - .38 * uWrath; }                           // wrath keeps its radiance DOWN: a clipped red channel under bloom turns salmon                         // what burns: blue-white in calm, orange in wrath (never white-pink)
`;
const WALL = /* glsl */`uniform float uDark, uFundus, uSolid;
void main() { vec3 p = normalize(vL), c = normalize(vCamL), N = normalize(vWN), V = normalize(cameraPosition - vW);
  float limb = pow(1. - abs(dot(N, V)), 2.), a = clamp(uDark + (1. - uDark) * .7 * limb, 0., 1.) * uSolid;
  float back = acos(clamp(-p.z, -1., 1.)), ph = atan(p.y, p.x);
  float disc = exp(-pow(back / .20, 2.)), ring = exp(-pow((back - .27) / .03, 2.)), rays = pn(vec2(ph * 1.2732 + 4., back * 3. - uTime * .07), 8.);
  float glow = (disc * 1.1 + ring * .45 + .4 * rays * exp(-back / .7)) * (1. - sst(-.05, .3, c.z)) * (1. - uWrath);      // only on a far look away: never a violet shape at the bottom of the pupil
  vec3 col = (uCD * .55 + uCB * .3 * disc) * glow * uFundus * uGain * min(uLevel, 1.12);
  gl_FragColor = vec4(col / max(a, .05), a); }`;

const MEMBRANE = /* glsl */`${SHADE}
uniform float uCore, uMer;
void main() { vec3 p = normalize(vL); float th = acos(clamp(p.z, -1., 1.)), ph = atan(p.y, p.x);
  vec3 N = normalize(vWN), V = normalize(cameraPosition - vW); float nv = abs(dot(N, V)), fres = pow(1. - nv, 2.5), hl = .5 + .5 * dot(eyeN(N), LK);
  float n1 = pn(vec2(ph * 2.2282 + 7., th * 5. - uTime * .05), 14.), n2 = pn(vec2(ph * 4.4563 + n1 * 1.6, th * 11. + uTime * .03), 28.);
  float c = fwidth(th * 11.), tissue = mix(.3, ridge(n2, 3.), lod(c * 1.5)) * (.35 + .65 * n1);
  float wv = pow(.5 + .5 * sin(th * 7. + uTime * 1.3 + n1 * 2.), 6.);      // light pumped from the root forward
  float aa = max(fwidth(th), 1e-5), mx = (fract(ph * 1.90986 - uMer + .5) - .5) * .5236 * sin(th), rings = lnA(mx, .016, aa) * sst(.80, .95, th) * (1. - sst(2.45, 2.70, th));      // light under the meridian seams (no hoops)
  float hot = .35 + .5 * uWrath + .9 * sin(3.14159 * clamp(uPulse, 0., 1.)) + .4 * uAlert, sh = .14 + .86 * hl * hl;
  // THE INTERIOR GLOW: a deep light inside the ball, seen in the seams between the dark plates (and faintly through their glass)
  vec3 col = uCA * ((.34 + .75 * tissue) * (.55 + .8 * wv) * sh) + uCD * (.30 * tissue * sh) + uCA * (.25 * fres) + mix(uCC, pale(), .5) * (rings * hot * .8);
  // THE HOT CORE (wrath): slow fire under the plates, brightest in its cracks, breathing while the red holds
  float crack = ridge(pn(vec2(ph * 3.1831 + 2. + .3 * n1, th * 6. + uTime * .11), 20.), 4.), breath = .78 + .22 * sin(uTime * 2.3 + th * 2.);
  col = col * (1. - .55 * uWrath) + (uCA * (.30 + .35 * n1) + uCC * (1.25 * crack * crack * mix(.4, 1., lod(c)))) * (uWrath * uWrath * breath * uCore * (.35 + .65 * hl));
  gl_FragColor = vec4(col * (mix(1., .30, trans()) * uGain * max(lv(), .6 * uFloor) * holo()), 1.); }`;

const VESSEL_VERT = /* glsl */`
attribute vec3 aV; varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL, vV;
void main() { vUv = uv; vL = position; vV = aV; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * normal); vCamL = vec3(0.);
  gl_Position = projectionMatrix * viewMatrix * w; }`;
const VESSEL = /* glsl */`${SHADE}
varying vec3 vV;
void main() { vec3 V = normalize(cameraPosition - vW); float front = sst(-.02, .30, dot(normalize(vWN), V)); if (front <= 0.) discard;      // the far half is not drawn
  float x = vUv.x * 2. - 1., thin = clamp(.4 / max(fwidth(vUv.x), 1e-4), 0., 1.);      // under 2.5 pixels wide it fades instead of crawling
  float tube = sqrt(max(1. - x * x, 0.)), core = exp(-x * x * 7.), s = vUv.y, rnd = vV.z, lvl = vV.y;
  float pk = pow(.5 + .5 * cos(6.2832 * (s * 1.5 - uTime * .22 + rnd)), 14.), pk2 = pow(.5 + .5 * cos(6.2832 * (s * 2.6 - uTime * .9 + rnd * 3.)), 5.) * uWrath;
  float fill = sst(s - .5, s, uWrath * 3.8);      // in wrath the veins fill from the root forward
  float wide = clamp(vV.x / .012, .25, 1.), tipf = 1. - sst(.36, .54, normalize(vL).z);      // twigs carry less light; all of it fades out towards the limbus
  vec3 col = (uCD * (.42 * tube) + uCA * (.30 * core) + pale() * (core * wide * (2.0 * pk + 1.3 * pk2 + .8 * fill))) * tipf;
  gl_FragColor = vec4(col * (1.5 * front * thin * (1. - .18 * lvl) * uGain * lv() * holo()), 1.); }`;

const PLATE_VERT = /* glsl */`
attribute vec3 aCen, aHp, aHa; attribute vec4 aPl; attribute vec2 aSz;
uniform float uTime, uWrath, uPulse, uSaccade, uAlert, uLock, uTip, uLift, uShrink, uVent, uTipW, uShrinkW;
varying vec2 vUv, vSz; varying vec3 vL, vW, vWN, vCamL, vRad; varying vec4 vPl; varying float vOpen;
float sst(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() { float rnd = aPl.x, band = aPl.y, th = acos(clamp(aCen.z, -1., 1.)) / 3.14159;
  // HOW FAR THIS PLATE STANDS OPEN, a pure function of time and of the Eye's state:
  float ph = uTime / (5. + 6. * rnd) + rnd * 17., cyc = fract(ph), on = step(.5, h21(vec2(floor(ph), rnd * 91.)));
  float vent = on * sst(0., .10, cyc) * (1. - sst(.22, .40, cyc)) * (1. - .7 * uLock);                              // by itself, now and then, in calm
  float wave = exp(-pow((th - .22 - uPulse * .8) / .10, 2.)) * sin(3.14159 * clamp(uPulse, 0., 1.));                 // an order: a wave from the iris to the root
  float wr = sst(th * .45, th * .45 + .35, uWrath) * (.82 + .18 * sin(uTime * (9. + 11. * rnd) + rnd * 40.));        // wrath: all of them, the front first, trembling
  float sac = uSaccade * (band < .5 ? .7 : .12);                                                                    // a saccade flares the collar
  float open = clamp(uVent * vent + .8 * wave + wr + sac + .12 * uAlert, 0., 1.2);
  float wrB = wr * step(.5, band);                                                                                  // in wrath the plates behind the collar tip further and draw in: cracks over the core
  float ang = (open * uTip + wrB * uTipW) / max(aPl.w, .05), c = cos(ang), s = sin(ang);
  vec3 p = position; float pr = length(p); p = normalize(mix(p / pr, aCen, uShrink * open + uShrinkW * wr)) * pr;
  vec3 v = p - aHp; v = v * c + cross(aHa, v) * s + aHa * dot(aHa, v) * (1. - c); p = aHp + v + aCen * (uLift * open);
  vec3 n = normal; n = n * c + cross(aHa, n) * s + aHa * dot(aHa, n) * (1. - c);
  vUv = uv; vL = p; vSz = vec2(aSz.x * length(position.xy) / pr, aSz.y); vPl = aPl; vOpen = open; vCamL = vec3(0.);
  vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * n); vRad = mat3(modelMatrix) * aCen; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PLATE = /* glsl */`${SHADE}
uniform float uPlateDark, uDetail, uFill; varying vec2 vSz; varying vec3 vRad; varying vec4 vPl; varying float vOpen;
void main() { vec3 V = normalize(cameraPosition - vW); if (dot(normalize(vRad), V) < -.03) discard;      // the far half is not drawn: it is a body, not a cage
  vec3 N = normalize(vWN); if (dot(N, V) < 0. && vPl.z < .5) N = -N; vec3 Ne = eyeN(N), Ve = eyeN(V), PL = pale();
  float hl = .5 + .5 * dot(Ne, LK), fres = pow(1. - abs(dot(N, V)), 3.), spec = pow(max(dot(Ne, normalize(LK + Ve)), 0.), 70.), rnd = vPl.x; vec3 col; float a;
  float hot = 1. - .35 * uWrath, lit = hl * hl, shade = .22 + .78 * lit, ft = fillT();      // one side lit, one in shade; the fills go dark on the way to red
  if (vPl.z > .5) { float d = vUv.y; col = (PL * (.10 + mix(1.3, .45, uWrath) * vOpen) + uCA * (.35 + .7 * vOpen) + uCC * .15) * (1. - .75 * d) * redK() * lv(); a = .9; }      // its flank: the light from inside spills on it as it opens
  else { vec2 hf = vSz * .5, q = (vUv - .5) * vSz; float rc = min(.014, min(hf.x, hf.y) * .5);
    vec2 dd = abs(q) - hf + rc; float d = length(max(dd, 0.)) + min(max(dd.x, dd.y), 0.) - rc + .003, aa = max(fwidth(d), 1e-5), mask = 1. - sst(-aa, 0., d), e = -d;
    float small = sst(.03, .08, min(hf.x, hf.y));                                                       // the collar's little plates carry no panel
    float det = sst(5., 15., min(hf.x, hf.y) / aa) * uDetail;                                           // small on screen: no line-work, a dark tile with a lit edge
    // STRUCTURE is drawn heavy (the bevel, .012), ORNAMENT fine (.003): four to one
    float bevel = lnA(d + .011, .012, aa) * mix(.55, 1., det), inset = lnA(d + .032, .003, aa) * small * det, inner = sst(.036, .052, e) * small;
    // what this plate carries: a vent, a split panel, or a dial
    float kind = fract(rnd * 3.17), panel = 0., hotp = 0., star = 0.;
    if (kind < .34) { vec2 w = vec2(hf.x * .46, hf.y * .30); float box = (1. - sst(w.x - .01, w.x, abs(q.x))) * (1. - sst(w.y - .01, w.y, abs(q.y)));
      float sl = q.y / .017, c = fwidth(sl); hotp = box * mix(.5, gline(sl, 1.6), lod(c)) * (.08 + .50 * vOpen + .05 * sin(uTime * 2.1 + rnd * 30. + q.x * 9.));      // (round 3: an open vent glows, it is not a white window)
      panel = lnA(max(abs(q.x) - w.x, abs(q.y) - w.y) - .008, .003, aa) * .7;
      vec2 sq = vec2(abs(q.x) - w.x - .008, q.y); star = exp(-dot(sq, sq) / .000022) * (.55 + .45 * sin(uTime * 1.7 + rnd * 44.)) * (1. + 2. * vOpen); }      // the one accent: white-hot points at the ends of a vent
    else if (kind < .68) { float x0 = (fract(rnd * 7.31) - .5) * hf.x, y0 = (fract(rnd * 5.13) - .5) * hf.y;
      panel = (lnA(q.x - x0, .003, aa) + lnA(q.y - y0, .003, aa) * step(x0, q.x)) * inner;
      vec2 cq = (q - vec2(x0 - hf.x * .5, y0 * .5)) / vec2(.05, .016); hotp = (1. - sst(.8, 1., max(abs(cq.x), abs(cq.y)))) * inner * step(-hf.x + .09, x0 - hf.x * .5) * .22; }
    else { vec2 c0 = vec2((fract(rnd * 9.7) - .5) * hf.x * .6, (fract(rnd * 4.3) - .5) * hf.y * .5); float r = length(q - c0), rr = r / .021, c = fwidth(rr);
      float ang = atan(q.y - c0.y, q.x - c0.x), hand = uTime * (.25 + .5 * fract(rnd * 2.3)) + rnd * 6.;
      panel = (gline(rr, 1.3) * lod(c) * sst(.115, .095, r) + (1. - sst(.0, .02 + c * .02, abs(sin(.5 * (ang - hand))))) * sst(.10, .08, r) * step(.0, cos(.5 * (ang - hand)))) * inner;
      hotp = exp(-r * r / .00012) * inner * 2.; }
    panel *= det; hotp *= mix(.35, 1., det); star *= det;
    // cells of data in the glass (the second hue), and the bolts
    vec2 g = q / .0125; float cg = max(fwidth(g.x), fwidth(g.y)), cellv = h21(floor(g) + floor(rnd * 64.));
    float cellsOn = step(.84, cellv) * (.55 + .45 * sin(uTime * (.6 + 2. * cellv) + cellv * 50.)) * lod(cg * 1.3) * inner * (1. - sst(.0, .5, panel + hotp)) * det;
    vec2 bq = abs(q) - (hf - .026); float bolt = exp(-dot(bq, bq) / .00003) * small * det;
    // a DARK face with a sheen on the lit side; bright structure; fine ornament; in wrath the face is a deep red and only the hottest lines go orange
    vec3 face = uCA * ((.012 + .40 * lit * lit * lit + .16 * fres * shade) * ft * uFill) + uCD * ((.34 * cellsOn * shade + .07 * lit * uFill) * ft);
    vec3 strc = PL * ((bevel * (.08 + 1.15 * lit) * (1. - .6 * uWrath) + .5 * spec) * hot) + uCA * (bevel * (.16 + .30 * uWrath));
    vec3 orn = uCC * ((.55 * inset + .8 * panel) * shade * ft) + PL * ((1.3 * bolt * shade + 1.4 * hotp) * hot * ft) + mix(PL, vec3(1.), .5 * (1. - uWrath)) * (4.5 * star * ft);
    col = (face * lvF() + (strc + orn) * lv()) * (mask * redK()); a = mask * uPlateDark; }
  gl_FragColor = vec4(col * (uGain * holo()), a * uSolid); }`;

const RING = /* glsl */`${SHADE}
void main() { float kind = floor(vUv.x * .5 + .001), u = vUv.x - 2. * kind, v = vUv.y; vec3 N = normalize(vWN), V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.) N = -N; vec3 Ne = eyeN(N), Ve = eyeN(V); float hl = .5 + .5 * dot(Ne, LK), fres = pow(1. - abs(dot(N, V)), 3.), spec = pow(max(dot(Ne, normalize(LK + Ve)), 0.), 30.);
  float av = max(fwidth(v), 1e-5); vec3 col;
  if (kind < .5) {      // the socket's bezel: teeth that turn as the pupil works, twelve segments that light as the lock tightens
    float tu = u * 72. + uPupil01 * 5., ct = fwidth(tu), tooth = mix(.5, sst(.42, .5, abs(fract(tu) - .5)), lod(ct)) * sst(.5, .58, v) * (1. - sst(.86, .94, v));
    float seg = u * 12., ft = fract(seg), lit = step(floor(seg) + .5, uLock * 12.) * sst(.0, .06, ft) * (1. - sst(.90, .96, ft)) * sst(.26, .32, v) * (1. - sst(.44, .5, v));
    float crest = lnA(v - .25, .05, av), lip = 1. - sst(.0, .22, v);
    col = uCC * (.32 * tooth * (.4 + .6 * hl)) + pale() * (crest * (.16 + .42 * hl) + .3 * spec + 2.0 * lit + lip * (.16 + .9 * uSaccade)) + uCA * ((.25 * hl + .4 * fres) * fillT()); }      // (round 3: a soft housing, not a hard drum rim)
  else {                // the girdle at its equator: a channel with lights running round, nine clamps
    float cl = u * 9., fc = fract(cl), clamp9 = (1. - sst(.10, .12, abs(fc - .5))) , chan = sst(.30, .36, v) * (1. - sst(.64, .70, v));
    float run = pow(.5 + .5 * cos(6.2832 * (u * 9. - uTime * .11)), 10.) + uWrath * pow(.5 + .5 * cos(6.2832 * (u * 18. + uTime * .5)), 4.);
    float edges = lnA(v - .2, .05, av) + lnA(v - .8, .05, av);
    col = uCA * ((.16 * hl + .35 * fres) * fillT()) + pale() * (edges * (.3 + .9 * hl) + .7 * spec + chan * run * 1.6 * (1. - clamp9) + clamp9 * exp(-pow((v - .5) / .08, 2.)) * 1.2) + uCC * (clamp9 * .45 * hl + chan * .12); }
  gl_FragColor = vec4(col * ((.30 + .70 * hl) * redK() * uGain * lv() * holo()), .8 * uSolid); }`;

// ROUND 2: a lid is ONE smooth shell of dark glass that follows the ball, with a curved LIT EDGE (a soft glow that dies backwards, a crisp line on it,
// a fine second line behind), faint ribs along it and a sheen on the lit side. No louvres: seen from the hall the blades were a striped slab.
const LID = /* glsl */`${SHADE}
uniform float uAMax, uLidDark;
void main() { float a = vUv.y * uAMax, b = vUv.x, s = sin(b * 3.14159), aa = max(fwidth(a), 1e-5), ab = max(fwidth(b), 1e-5);
  vec3 N = normalize(vWN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.) discard; float hl = .5 + .5 * dot(eyeN(N), LK), fres = pow(1. - abs(dot(N, V)), 3.);
  vec3 pb = (uRootInv * vec4(vW, 1.)).xyz; float near = sst(.30, .62, dot(normalize(pb), uGaze));      // 1 round the socket, 0 from 72 degrees off the line of sight
  // ROUND 3: the lid OCCLUDES: an opaque dark shell that follows the ball (its own lit and shaded side, ribs running back from the edge), a lit edge
  float taper = sst(0., .10, s), back = 1. - sst(.82, 1., vUv.y), m = taper * back * near;
  float edge = 1. - sst(aa * .6, aa * 2. + .010, a), glow = exp(-a / .040), line2 = lnA(a - .060, .004, aa) * .45;
  float rb = b * 9., ribs = lnA(fract(rb) - .5, .03, max(fwidth(rb), 1e-5)) * lod(fwidth(rb) * 1.5) * sst(.07, .13, a) * .16;
  float body = .03 + .24 * hl * hl + .14 * fres * hl;
  vec3 col = (uCA * (body * fillT() * lvF() + .22 * glow * lv()) + uCC * ((line2 + ribs) * (.3 + .7 * hl) * fillT() * lv()) + pale() * ((edge * 1.6 * (.40 + .60 * s) * (.35 + .65 * hl) + .35 * glow * glow) * lv())) * (m * redK());
  float al = m * uLidDark * uSolid * mix(1., .6, sst(.45, 1., vUv.y));
  gl_FragColor = vec4(col * (uGain * holo()), al); }`;

// 7 the RIM: the ball's own outline. px = how many pixels this fragment lies inside the silhouette; the crescent is on the key light's side.
const RIM = /* glsl */`${SHADE}
void main() { vec3 N = normalize(vWN), V = normalize(cameraPosition - vW); float nv = clamp(dot(N, V), 0., 1.), rho = sqrt(max(1. - nv * nv, 0.)), px = (1. - rho) / max(fwidth(rho), 1e-6);
  float hl = .5 + .5 * dot(eyeN(N), LK), line = 1. - sst(.6, 2.4, px), limb = pow(1. - nv, 2.6);
  vec3 pg = (uRootInv * vec4(vW, 1.)).xyz; float sock = 1. - sst(.62, .74, dot(normalize(pg), uGaze));      // nothing of it over the iris
  vec3 col = (pale() * (line * (.05 + 1.5 * hl * hl * hl) * lv()) + uCA * (limb * (.06 + .55 * hl * hl) * fillT() * lvF())) * redK();
  gl_FragColor = vec4(col * (sock * wordClear() * mix(1., .45, trans()) * uGain * holo()), 1.); }`;

// ---- geometry
function plateGeometry(rand) {
  const pos = [], nor = [], uv = [], cen = [], hp = [], ha = [], pl = [], sz = [], idx = []; const v = new THREE.Vector3(), c = new THREE.Vector3(), h = new THREE.Vector3(); let count = 0, id = 0;
  const push = (p, n, u, w, C, H, A, P, S) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, w); cen.push(C.x, C.y, C.z); hp.push(H.x, H.y, H.z); ha.push(A[0], A[1], A[2]); pl.push(P[0], P[1], P[2], P[3]); sz.push(S[0], S[1]); return count++; };
  const plate = (ta, tb, fa, fb, band, nu, nv) => { const tm = (ta + tb) / 2, fm = (fa + fb) / 2, rnd = rand(300 + id, 1); id++;
    sph(tm, fm, 1, c); sph(tb, fm, R1 - THICK, h); const A = [-Math.sin(fm), Math.cos(fm), 0], S = [fb - fa, tb - ta],      /* the shader takes the width at each latitude */ C = c.clone(), H = h.clone(), n = new THREE.Vector3();
    const base = count;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const th = ta + (tb - ta) * j / nv, ph = fa + (fb - fa) * i / nu; sph(th, ph, R1, v); sph(th, ph, 1, n); push(v, n, i / nu, j / nv, C, H, A, [rnd, band, 0, tb - ta], S); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    // its four flanks
    const flank = (n0, at, nrm) => { const b0 = count; for (let i = 0; i <= n0; i++) { const [th, ph] = at(i / n0); nrm(th, ph, n); sph(th, ph, R1, v); push(v, n, i / n0, 0, C, H, A, [rnd, band, 1, tb - ta], S); sph(th, ph, R1 - THICK, v); push(v, n, i / n0, 1, C, H, A, [rnd, band, 1, tb - ta], S); }
      for (let i = 0; i < n0; i++) { const a = b0 + i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } };
    const eTh = (th, ph, o, sg) => o.set(sg * Math.cos(th) * Math.cos(ph), sg * Math.cos(th) * Math.sin(ph), -sg * Math.sin(th)), ePh = (ph, o, sg) => o.set(-sg * Math.sin(ph), sg * Math.cos(ph), 0);
    flank(nu, k => [ta, fa + (fb - fa) * k], (th, ph, o) => eTh(th, ph, o, -1)); flank(nu, k => [tb, fa + (fb - fa) * k], (th, ph, o) => eTh(th, ph, o, 1));
    flank(nv, k => [ta + (tb - ta) * k, fa], (th, ph, o) => ePh(ph, o, -1)); flank(nv, k => [ta + (tb - ta) * k, fb], (th, ph, o) => ePh(ph, o, 1)); };
  const off = rand(200, 0), gapT = 0.0055, gapM = 0.0150;      // the meridian seams are the wide ones: they converge at the back and say SPHERE
  for (let k = 0; k < NG; k++) { const e0 = ((k + off) / NG) * Math.PI * 2, e1 = ((k + 1 + off) / NG) * Math.PI * 2;
    const cuts = (k % 2 ? [0.40, 0.74] : [0.23, 0.58]).map((c0, j) => c0 + (rand(210 + j, k) - 0.5) * 0.09), lat = [GT0, ...cuts.map(c0 => GT0 + (GT1 - GT0) * c0), GT1];
    for (let j = 0; j < 3; j++) { const ta = lat[j] * D + (j ? gapT : 0), tb = lat[j + 1] * D - (j < 2 ? gapT : 0), g = gapM / Math.sin((ta + tb) / 2);
      plate(ta, tb, e0 + g, e1 - g, j, 6, Math.max(3, Math.round((tb - ta) / D / 3.5))); } }
  for (let k = 0; k < NP; k++) { const g = 0.0105 / Math.sin((PT0 + PT1) / 2 * D); plate(PT0 * D, PT1 * D, ((2 * k + off) / NG) * Math.PI * 2 + g, ((2 * k + 2 + off) / NG) * Math.PI * 2 - g, 3, 8, 5); }
  const g = new THREE.BufferGeometry(); const A = (name, arr, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(arr, n));
  A('position', pos, 3); A('normal', nor, 3); A('uv', uv, 2); A('aCen', cen, 3); A('aHp', hp, 3); A('aHa', ha, 3); A('aPl', pl, 4); A('aSz', sz, 2); g.setIndex(idx); return g;
}

/** the vessel tree: ribbons grown over the ball from the root at the back pole towards the limbus; uv = (across, length from the root), aV = (width, level, a number of its own) */
function vesselGeometry(rand) {
  const pos = [], nor = [], uv = [], av = [], idx = []; let count = 0, rid = 0; const rnd = () => rand(900 + ((rid / 97) | 0), (rid++) % 97), ez = new THREE.Vector3(0, 0, 1), ds = 0.045;
  const PROB = [0.13, 0.085, 0.03, 0], limit = 57 * D;      // they end under the front of the second band, before the collar
  const grow = (p, h, w, lv, s, budget) => { const my = rnd(), base = count, r0 = 0.885 + 0.015 * lv, kids = []; let wob = 0, n = 0; p = p.clone(); h = h.clone();
    for (let step = 0; step < budget; step++) { const side = new THREE.Vector3().crossVectors(p, h).normalize(), r = r0 + 0.008 * Math.sin(s * 5 + my * 6.28);
      for (const e of [-1, 1]) { pos.push(p.x * r + side.x * e * w * 0.5, p.y * r + side.y * e * w * 0.5, p.z * r + side.z * e * w * 0.5); nor.push(p.x, p.y, p.z); uv.push(e < 0 ? 0 : 1, s); av.push(w, lv, my); count++; } n++;
      if (Math.acos(clamp(p.z, -1, 1)) < limit) break;
      const g = ez.clone().addScaledVector(p, -p.z); if (g.lengthSq() > 1e-6) g.normalize(); wob = wob * 0.9 + (rnd() - 0.5) * 0.22;
      h.addScaledVector(g, 0.10 + 0.05 * lv).addScaledVector(side, wob * 0.30).normalize(); p.addScaledVector(h, ds).normalize(); h.addScaledVector(p, -h.dot(p)).normalize(); s += ds; w = Math.max(0.0045, w * 0.988);
      if (step > 2 && rnd() < PROB[lv]) { const a = (0.45 + 0.4 * rnd()) * (rnd() < 0.5 ? -1 : 1), s2 = new THREE.Vector3().crossVectors(p, h).normalize();
        kids.push([p.clone(), h.clone().multiplyScalar(Math.cos(a)).addScaledVector(s2, Math.sin(a)).normalize(), w * 0.62, lv + 1, s, Math.round(budget * 0.55)]); } }
    for (let i = 0; i < n - 1; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    for (const k of kids) grow(...k); };
  const N = 6; for (let k = 0; k < N; k++) { const ph = ((k + rand(880, k) * 0.6) / N) * Math.PI * 2, p = sph(Math.PI - 0.15, ph, 1), h = ez.clone().addScaledVector(p, -p.z).normalize(); grow(p, h, 0.024, 0, 0, 58); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aV', new THREE.Float32BufferAttribute(av, 3)); g.setIndex(idx); return g;
}

/** rings turned about the line of sight from profiles of (radius, z); uv.x = round it + 2 x the ring's number, uv.y = across it */
function ringGeometry(profiles, seg = 144) {
  const pos = [], nor = [], uv = [], idx = []; let count = 0;
  profiles.forEach((pf, kind) => { const base = count, np = pf.length;
    for (let j = 0; j < np; j++) { const a = pf[Math.max(0, j - 1)], b = pf[Math.min(np - 1, j + 1)]; let nr = b[1] - a[1], nz = -(b[0] - a[0]); if (nr * pf[j][0] + nz * pf[j][1] < 0) { nr = -nr; nz = -nz; } const l = Math.hypot(nr, nz) || 1;
      for (let i = 0; i <= seg; i++) { const ph = (i / seg) * Math.PI * 2; pos.push(pf[j][0] * Math.cos(ph), pf[j][0] * Math.sin(ph), pf[j][1]); nor.push((nr / l) * Math.cos(ph), (nr / l) * Math.sin(ph), nz / l); uv.push(i / seg + 2 * kind, j / (np - 1)); count++; } }
    for (let j = 0; j < np - 1; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

/** a lid: the part of the sphere from its edge (a = 0, through +Z and both corners on the X axis) back over the top by aMax radians; uv = (corner to corner, edge to back) */
function lidGeometry(r, aMax, nb = 72, na = 22) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let j = 0; j <= na; j++) for (let i = 0; i <= nb; i++) { const a = aMax * j / na, b = Math.PI * i / nb, x = -Math.cos(b), y = Math.sin(b) * Math.sin(a), z = Math.sin(b) * Math.cos(a); pos.push(x * r, y * r, z * r); nor.push(x, y, z); uv.push(i / nb, j / na); }
  for (let j = 0; j < na; j++) for (let i = 0; i < nb; i++) { const a = j * (nb + 1) + i, b = a + nb + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

export function build(ctx) {
  const uSolid = { value: 1 }, uFloor = { value: 0.3 }, SU = { uSolid, uFloor };      // (round 3) shared by body's materials: how solid its darks are, the faces' floor of light
  const P = ctx.P, over = m => { m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; return m; };      // light over dark, in one pass
  // 1 the WALL (in the gaze group: a sphere is a sphere, and its fundus turns with the look)
  const wall = ctx.mesh(new THREE.SphereGeometry(EYE.wall, 64, 40).rotateX(Math.PI / 2), ctx.material(WALL, { blend: 'wall', side: THREE.BackSide, uniforms: { uDark: { value: P.wall }, uFundus: { value: 1 }, uSolid } }), ctx.gaze, LAYER.WALL);
  // 2 the membrane, cut away round the iris
  const membrane = ctx.mesh(new THREE.SphereGeometry(0.95, 96, 48, 0, Math.PI * 2, SOCK + 0.02, Math.PI - SOCK - 0.02).rotateX(Math.PI / 2), ctx.material(MEMBRANE, { side: THREE.FrontSide, uniforms: { uCore: { value: P.core }, uMer: { value: ctx.rand(200, 0) }, ...SU } }), ctx.gaze, LAYER.SHELL);
  // 3 the vessels
  const vessels = ctx.mesh(vesselGeometry(ctx.rand), ctx.material(VESSEL, { vert: VESSEL_VERT, uniforms: { ...SU } }), ctx.gaze, LAYER.SHELL + 0.2);
  // 4 the plates
  const plates = ctx.mesh(plateGeometry(ctx.rand), over(ctx.material(PLATE, { vert: PLATE_VERT, uniforms: { uPlateDark: { value: P.plateDark }, uTip: { value: P.tip }, uLift: { value: P.lift }, uShrink: { value: P.shrink }, uVent: { value: P.vent }, uTipW: { value: P.tipWrath }, uShrinkW: { value: P.shrinkWrath }, uDetail: { value: P.detail }, uFill: { value: P.fill }, ...SU } })), ctx.gaze, LAYER.SHELL + 0.4);
  // 5 the bezel and the girdle
  const rings = ctx.mesh(ringGeometry([[[0.628, 0.770], [0.640, 0.800], [0.668, 0.792], [0.690, 0.752], [0.700, 0.722]]]), over(ctx.material(RING, { uniforms: { ...SU } })), ctx.gaze, LAYER.SHELL + 0.6);
  // 6 the lids
  const AMAX = 0.62, lidGeo = lidGeometry(EYE.lid, AMAX), lidMat = () => over(ctx.material(LID, { uniforms: { uAMax: { value: AMAX }, uLidDark: { value: P.lidDark }, ...SU } }));
  const up = ctx.mesh(lidGeo, lidMat(), ctx.lid, LAYER.LID), lo = ctx.mesh(lidGeo, lidMat(), ctx.lid, LAYER.LID + 0.1); lo.scale.y = -1;
  // 7 the rim (it does not turn: a ball's outline is the same from every look)
  const rim = ctx.mesh(new THREE.SphereGeometry(1.036, 128, 64), ctx.material(RIM, { side: THREE.FrontSide, uniforms: { ...SU } }), ctx.ball, LAYER.SHELL + 0.8);
  const mats = [[wall, 'fundus'], [membrane, 'membrane'], [vessels, 'vessels'], [plates, 'plates'], [rings, 'rings'], [up, 'lids'], [lo, 'lids'], [rim, 'rim']];

  return { update(state) {
    for (const [m, k] of mats) { m.material.uniforms.uGain.value = P.gain * (k === 'fundus' ? 1 : P[k]); m.visible = k === 'fundus' || P[k] > 0; }
    const wu = wall.material.uniforms, pu = plates.material.uniforms; wu.uDark.value = P.wall; wu.uFundus.value = P.fundus;
    pu.uPlateDark.value = P.plateDark; pu.uTip.value = P.tip; pu.uLift.value = P.lift; pu.uShrink.value = P.shrink; pu.uVent.value = P.vent; pu.uTipW.value = P.tipWrath; pu.uShrinkW.value = P.shrinkWrath; pu.uDetail.value = P.detail; pu.uFill.value = P.fill; uFloor.value = P.floor; uSolid.value = 1 - P.hushSolid * clamp(+(state.ask && state.ask.hush) || 0, 0, 1); membrane.material.uniforms.uCore.value = P.core;
    up.material.uniforms.uLidDark.value = lo.material.uniforms.uLidDark.value = P.lidDark;
    up.rotation.x = -state.lidU; lo.rotation.x = state.lidL;
    // the inner shells lag a turn and settle a little past it (the look some instants ago, weighed: nothing is carried from frame to frame)
    let dy = 0, dp = 0;
    if (P.lag > 0) { const a = state.past(0.08), b = state.past(0.20); if (a && b) { dy = 0.55 * (a.yaw - state.yaw) - 0.22 * (b.yaw - a.yaw); dp = 0.55 * (a.pitch - state.pitch) - 0.22 * (b.pitch - a.pitch); } }
    dy = clamp(dy * P.lag, -0.16, 0.16); dp = clamp(dp * P.lag, -0.16, 0.16);
    // (round 3) and they turn slowly against each other about the line of sight, always: seen in the seams, a hold is never still (a pure function of t)
    const tz = P.turn * state.t; vessels.rotation.set(dp, dy, 0.050 * tz, 'YXZ'); membrane.rotation.set(dp * 0.45, dy * 0.45, -0.034 * tz, 'YXZ');
    state.pub.body = { wall: P.wall, lagYaw: dy, lagPitch: dp };
  } };
}
