// v11 eyeswarm light: light.js: WHAT IT DOES TO THE HALL (the light builder, rounds 1 to 3; lab/v11/eye/light/README.md).
// Round 3 (the second critics): the card is a DARK FIELD (black to 1.6 R, soft to nothing at 2.35 R) and the dusk on the board deeper and wider. On a lock and in wrath
//   the cone CARRIES TO WHAT IT LOOKS AT (it thinned to nothing 10 m out) and gets back what the hall's haze takes of it on the way to the lens (ask.haze), so it is a
//   shaft from the seats; it goes out when the lens is inside it (the background lifted for a frame when it swept past). The real light is stronger in wrath, hard-edged,
//   out during a saccade, and may cast shadows (`shadow`). The catchlight is one small hard highlight. `hush` dims all of it. state.pub.light.hall tells the hall how to
//   change state THROUGH DARK (blue out, black, red up) and how far its own window shafts and its red wash should yield while the Eye acts.
// Round 2 (the critics): the streak across the pupil is gone (it read as a glitch, a star): ONE soft catchlight on the cornea, the mirror image of a light that
//   hangs up and to the left, so it stays put while the iris turns under it and leaves when the eye turns away (pure geometry: no pop). The real light down its
//   look is ON (spot 1): a pool on desks, helmets and the candidate, soft in calm, harder and stronger on a lock, hard-edged in wrath. The cone is brighter on a
//   lock. The board's dusk and the card are deeper. A change of state goes THROUGH DARK: this file's own light dips, and a dark veil over the globe (eclipse).
// Contract (./api.js): build(ctx) -> { update(state), dispose() }. Layers DARK, VOLUME, FLARE. Everything is a pure function of the state: nothing is carried.
//
// On screen, back to front:
//   the board's dusk   (DARK, root, on the board)   the board is put down behind the Eye: a wide soft ellipse ON the board's plane (parallax against the globe)
//   the dark card      (DARK, faces the lens)       what hangs behind the globe is put out: black to 1.6 R, soft to nothing at 2.35 R (the opening: 1.14 / 1.9 R), never a hard disc; the same card adds a breath of lit air round it
//   the housings       (DARK)                       the four projectors on the board's frame, black, with a lit lens each
//   the cone           (VOLUME, gaze)               LIT AIR ALONG ITS LOOK, a true volume: the view ray is cut with the cone and the light in the air is summed
//                                                   along it (so it is right from the side, from below and from INSIDE, when it looks at the lens). The dust
//                                                   stands still in the hall and the look sweeps through it; fronts of light travel out from the pupil; it
//                                                   tightens with the lock and in wrath; it ends on the floor. It can never burn: the sum is soft-limited.
//   the pool           (VOLUME, root, on the floor) where the cone meets the floor: the same cone's section, soft, wide (many seats), streaked from its axis,
//                                                   no ring and no dark centre (nothing that could sit round one head); and the Eye's own glow on the floor under it
//   the beams          (VOLUME, root)               the projectors' beams converging on the globe, packets of light running up them to the Eye
//   the catchlight     (FLARE, on the cornea)       ONE small hard highlight, the mirror image of a light up and to the left; it leaves when the eye turns away or a lid covers it
//   the hall's light   (P.spot > 0, the default)    a real SpotLight from the pupil to what it looks at, with a shadow map (P.shadow): a pool on desks, papers and him
// The floor's mirror image of it: the hall's floor (src/world/reflectfloor.js) mirrors the scene truly, the Eye included; every shader here works in that
//   mirrored pass (cameraPosition is the mirrored lens; the cone is cut at the floor). Nothing is drawn for it here.
// state.pub.light = { tint, level, wrath, pool: { at, radius } | null, cone: { from, dir, tan }, spot: bool, lamp: the THREE.SpotLight | null, eclipse,
//   hall: { blue, red, dark (the hall's own light through a change of state: they sum to 1, never blue and red at once), shaft (0..1: how far the window shafts should yield), wash } }
import * as THREE from 'three';
import { EYE, LAYER, RADIANCE, clamp, mix } from './api.js';

export const NAME = 'light';
export const PARAMS = {
  gain: 1,          // its whole light
  dark: 0.80,       // the card behind it: how much it puts out at its centre (0..1) (round 2: 0.9) (v11 eye5 hall p2: 0.97 over 4.7 radii was a black ellipse pasted on the board, 'a drop shadow': a projection of light darkens nothing behind it. A dark core INSIDE THE GLOBE only)
  darkSize: 3.4 /* (look 3: at 2.5 the board's bright frame bar crossed the brow at full strength in x_held_board; at 3.4 it is at a quarter behind the mass and whole beside it) */,    // the card's width in eye radii (round 2: 3.8); in the opening (no hall) it stays 3.8 at 0.9
  darkCore: 0.45 /* v11 eye5 hall p2: (0.68) */,   // black as far as this fraction of its half-width (1.6 R), then soft to nothing
  board: 0.30,      // the dusk on the board behind it (0..1; 0 = none) (v11 eye5 hall p2: 0.9: the other half of the drop shadow)
  boardGlow: 0.07,  // v11 eye5 hall p2: ITS LIGHT ON THE BOARD behind it (radiance on the board straight behind its centre): it hangs 5.3 m before the board, and what it throws back lies ON the board, so the
                    //   globe slides against it when the lens moves: the cue that it stands in the air and is not a picture on the board. 0 = none (and if `holo` draws its own emitter's light there)
  cone: 0.22,       // the lit air of its look, seen across the cone near the Eye (radiance at beam 0.78, before the limit)
  limit: 3.4,       // the most the cone's lit air may ever add to a pixel, in units of RADIANCE.volume (soft: it is approached, never passed)
  near: 3,          // how far from the pupil (eye radii) the cone keeps that strength; beyond, it thins as (near / z) ^ fall
  fall: 2.5,        // (0 = a cone that fills the hall's air as far as the floor: a wash near the lens)
  fallLock: 1.0,    // the same on a lock and in wrath: the shaft carries to what it looks at
  axis: 0.88,       // how much of the cone is put out when the LENS is inside it (it looks at us: no wash over the frame)
  nearLens: 14,     // metres: the cone's air is unlit at the lens and full from this far before it (from 0.2 of it)
  hazeBack: 1,      // how much of what the hall's haze takes of the cone and pool is given back (ask.haze, film.js; 0 = none)
  lockGain: 1.3,    // how much brighter the cone is on a lock (and by 0.35 of this in wrath)
  rays: 1,          // the filaments in it (0 = even)
  spread: 0.085,    // the cone's half-angle (its tangent) at rest; the lock takes it to 0.7 of this, wrath to 0.8
  steps: 3,         // samples along the view ray through the cone (cost: about 0.012 ms each at 1080 on the Mac; the sub-frames' jitter does the rest)
  fronts: 0.9,      // the fronts of light that travel out along it (0 = none)
  dust: 0.35,       // how much the hall's dust breaks the cone up (0 = even air)
  reach: 9,         // where there is no hall (the opening): the cone's length in eye radii
  pool: 0.07 /* v11 eye5 hall p2: (index.js TUNE has the film's: 0.03) */,       // the pool drawn on the floor: its radiance under him at beam 0.78 (v11 eye5 hall: 0.12 -> 0.07 with the new shape); the real light (spot) adds its own
  poolR: 1.15,      // v11 eye5 hall: the pool's radius across the look on a lock, metres (where it is at 18 %; nothing left at 2.3 radii) (x 1.45 at rest, x 0.82 in wrath; 1.9 times longer on the far side)
  poolWide: 0.07,   // v11 eye5 hall: how much of the cone's whole section on the floor (the old pool: a sheet in close shots) is left under it
  under: 0.03,      // the Eye's own glow on the floor under it
  poolGrey: 0.7,    // v11 eye5 hall p2: how far the pool's colour is taken to neutral (the critics: 'the pool is colour, not luminance': a saturated blue sheet in the close fight set-ups); less in wrath (x 0.4: red stays red)
  poolNear: 1,      // v11 eye5 hall p2: 1 = the pool is not drawn where the lens looks DOWN at the floor from close (nearer than about 4 m and steeper than about 20 degrees: x_fight_gives, _thrown, _hold); 0 = everywhere
  beams: 0.16 /* v11 eye5 hall p3: (0.10: the critics: 'nothing says volumetric projection ... from the seats it is a picture on a screen') */ /* v11 eye5 hall p2: (0.06: the lit air between the board's corners and the Eye was not felt) */,      // the projectors' beams
  lens: 2.2,        // the projectors' lit lenses
  glow: 0.085 /* v11 eye5 hall p3: (0.055; weighed at 0.11 in look 1: sheets/l1_board_glow055_vs_glow11.jpg: more lit air over the brow and past the frame, the iris untouched) */,      // the lit air round it (v11 eye5 hall p2: 0.03 as a ball over the iris; now a HOLLOW halo: nothing inside the iris, full beyond the globe, spilling past the board's frame)
  flare: 0.7,       // the catchlight on the cornea (0 = none: set it so if the iris draws a specular of its own)
  eclipse: 0.25,    // a change of state passes through dark: how much of the whole Eye a veil puts out at the half-way point (0 = none)
  spotWrath: 0.2,   // the real light in wrath, as a fraction of its strength on a lock, and a DEEP red (0.42 bloomed him white in rs_him, where the hall keys him white itself; 0.2 and 0.09 look alike there)
  shadow: 1,        // 1 = the real light casts shadows (a 1024 map: he throws a shadow, nobody behind him is lit; about 8 % of a hall frame's time), 0 = none. READ AT BUILD.
  spot: 1,          // a REAL light down its look (1 = as built: 36000 cd at 47 m, times level, beam, 0.5 calm .. 1 lock, and 0.3 in wrath: red on white burns; it ends 30 % beyond its target); 0 = none. READ AT BUILD.
};

const CARD_VERT = /* glsl */`uniform vec2 uSize; varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL;
void main() { vUv = uv; vL = position; vWN = vec3(0., 0., 1.); vCamL = vec3(0.); vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += (uv - .5) * uSize; vW = (inverse(viewMatrix) * mv).xyz; gl_Position = projectionMatrix * mv; }`;
// the catchlight: a card on the cornea where a light up and to the left (uSun, root axes) is mirrored towards the lens; vOn = it is on the cornea and not under a lid
const FLARE_VERT = /* glsl */`uniform vec2 uSize; uniform vec3 uGaze, uSun; uniform float uR; uniform mat4 uRootInv; uniform vec4 uLids; varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL; varying float vOn;
void main() { vUv = uv; vL = position; vWN = vec3(0., 0., 1.); vCamL = vec3(0.); vec3 c = uGaze * (${EYE.corneaZ.toFixed(4)} * uR), cam = (uRootInv * vec4(cameraPosition, 1.)).xyz, V = normalize(cam - c), H = normalize(uSun + V), p = c + H * (${EYE.corneaR.toFixed(4)} * uR);
  vec3 up = normalize(vec3(0., 1., 0.) - uGaze * uGaze.y); float a = atan(dot(p, up), max(dot(p, uGaze), 1e-4));
  vOn = smoothstep(.66, .80, dot(H, uGaze)) * (1. - smoothstep(uLids.x - .025, uLids.x + .035, a)) * smoothstep(-uLids.y - .035, -uLids.y + .025, a);
  vec4 mv = modelViewMatrix * vec4(p, 1.); mv.xy += (uv - .5) * uSize; vW = (inverse(viewMatrix) * mv).xyz; gl_Position = projectionMatrix * mv; }`;

const NOISE = /* glsl */`
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;
// the dark card and the glow in ONE card (colour is added, alpha puts out what is behind): uDark.y = the card's edge as a fraction of this quad's half-width
const DARK = /* glsl */`uniform vec3 uDark; uniform float uGlow;${NOISE}
void main() { float d = length(vUv - .5) * 2., a = 1. - sst(uDark.z * uDark.y, uDark.y, d), g = pow(max(1. - d, 0.), 2.6) * sst(.16, .46, d) * 2.2 /* v11 eye5 hall p2: (hollow: no veil over the iris; the quad's half-width is 2.3 radii, so the iris ends at d = .22 and the globe at .43) */;
  gl_FragColor = vec4(uCA * (g * uGlow * uGain * uLevel * mix(1., wordClear(), .7)), clamp(uDark.x * a * a * (3. - 2. * a) + (ign(gl_FragCoord.xy) - .5) / 255., 0., 1.)); }`;
// the dusk on the board: vL = root metres on the board's plane; uBox = the board's centre and half size, uEll = the ellipse's centre and half axes
const DUSK = /* glsl */`uniform float uDark; uniform vec4 uBox, uEll; uniform vec2 uBG;${NOISE}
void main() { vec2 p = vL.xy; float e = length((p - uEll.xy) / uEll.zw), a = 1. - sst(.38, 1., e); vec2 b = (uBox.zw - abs(p - uBox.xy)) / .5; float in_ = clamp(min(b.x, b.y), 0., 1.);
  // v11 eye5 hall p2: its light on the board (uBG = radiance behind its centre, its height over the board in metres): a point's light on a plane, breathing a little, soft to nothing at the board's edge
  float hh = uBG.y * uBG.y, e1 = hh / (hh + dot(p, p)), E = e1 * sqrt(e1), fil = .92 + .08 * sin(uTime * 1.3);      // (look 2 had filaments in it, a noise and an arc tangent a pixel over the whole board: not seen at this level, and the cost stood at the law: out)
  vec2 b2 = (uBox.zw - abs(p - uBox.xy)) / 1.4; float in2 = clamp(min(b2.x, b2.y), 0., 1.);
  gl_FragColor = vec4(mix(uCA, uCB, .18) * (E * fil * in2 * uBG.x * uLevel * uGain * wordClear()), clamp(uDark * a * in_ + (ign(gl_FragCoord.xy) - .5) / 255., 0., 1.)); }`;
// THE CONE: uApex, uAx (root axes, metres); uCone = (tan half-angle, z0, z1, floorY); uCone2 = (strength, fronts, dust, steps); uWord = (z of the word's plane, 0|1)
const CONE = /* glsl */`uniform vec3 uApex, uAx; uniform vec4 uCone, uCone2, uFall; uniform vec2 uWord; uniform float uMeshK, uAxisK; uniform vec2 uNear;${NOISE}
float boxClear(vec2 p) { vec2 d = (abs(p - uWordBox.xy) - uWordBox.zw) / max(uR * .25, 1e-4); return mix(1., clamp(max(d.x, d.y), 0., 1.), uWordOn * uWord.y); }
void main() {
  vec3 o = (uRootInv * vec4(cameraPosition, 1.)).xyz, d = normalize((uRootInv * vec4(vW, 1.)).xyz - o), v = o - uApex;
  float k = uCone.x, k2 = 1. + k * k, a = dot(d, uAx), b = dot(v, uAx), c2 = 1. - a * a * k2, c1 = dot(v, d) - a * b * k2, c0 = dot(v, v) - b * b * k2, disc = c1 * c1 - c2 * c0, sa = 0., sb = -1.;
  if (disc > 0. && abs(c2) > 1e-6) { float sq = sqrt(disc), s1 = (-c1 - sq) / c2, s2 = (-c1 + sq) / c2;
    if (c2 > 0.) { if (b + a * .5 * (s1 + s2) > 0.) { sa = s1; sb = s2; } } else if (a > 0.) { sa = s1; sb = 1e5; } else { sa = -1e5; sb = s2; } }
  if (abs(a) > 1e-5) { float t0 = (uCone.y - b) / a, t1 = (uCone.z - b) / a; sa = max(sa, min(t0, t1)); sb = min(sb, max(t0, t1)); } else if (b < uCone.y || b > uCone.z) sb = -1.;
  if (d.y < -1e-5) sb = min(sb, (uCone.w - o.y) / d.y); else if (d.y > 1e-5) sa = max(sa, (uCone.w - o.y) / d.y);      // the floor ends it (and the mirrored lens under the floor sees only what is above it)
  // the lens inside the cone sees it through its far faces only; outside, through its near faces only (never twice)
  float zc = dot(v, uAx), rc = length(v - zc * uAx); bool camIn = zc > 0. && zc < uCone.z * 1.0005 && rc < uMeshK * zc;
  sa = max(sa, 0.); if (sb <= sa || (gl_FrontFacing == camIn)) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
  float n = uCone2.w, ds = (sb - sa) / n, j = ign(gl_FragCoord.xy + 17. * fract(uTime * 7.31)), acc = 0., hot = 0., zlen = uCone.z - uCone.y;
  vec2 drift = vec2(.05, -.03) * uTime; vec3 e1 = normalize(cross(vec3(0., 1., 0.), uAx)), e2 = cross(uAx, e1); float ra = uTime * .11; mat2 rot = mat2(cos(ra), sin(ra), -sin(ra), cos(ra));
  for (float i = 0.; i < 12.; i++) { if (i >= n) break; float sd = sa + ds * (i + j); vec3 q = v + d * sd; float z = max(dot(q, uAx), 1e-3); vec3 rd = q - z * uAx; float rho = length(rd) / (k * z), u = (z - uCone.y) / zlen;
    // across: a core and a skirt that ends with no slope; along: even seen from the side as far as uFall.x, then it thins (so that it never fills the hall near the lens)
    float core = exp(-rho * rho * 7.), ed = max(1. - rho * rho, 0.), prof = core * .9 + ed * ed * ed * .6, w = prof / (2. * k * z) * min(1., pow(uFall.x / z, uFall.y)) * sst(0., uR * .3, z - uCone.y) * (1. - sst(.93, 1., u)) * sst(uNear.x, uNear.y, sd);      // (uNear: the air close before the lens is not lit: from beside him the shaft is a pool on him, not a fog over the frame)
    // filaments: the light comes through the iris, so the cone is made of rays that keep their place across it all the way out (and turn slowly)
    float fil = pn((rot * vec2(dot(rd, e1), dot(rd, e2))) * (4.2 / (k * z)) + 64., 4096.), tex = mix(1., .4 + 1.2 * fil * fil * (3. - 2. * fil), sst(.04, .3, rho) * uFall.z);
    vec3 pr = q + uApex; tex *= 1. + uCone2.z * (pn(vec2(pr.x * .5 + pr.z * .31, pr.y * .5 - pr.z * .17) + drift, 4096.) * 2. - 1.);      // the hall's dust stands still: the look sweeps through it
    float fr = pow(.5 + .5 * sin(6.2831853 * (log(z / uCone.y) * 3.2 - uTime * (.55 + .5 * uLock + .9 * uWrath))), 8.) * (1. - sst(.3, .7, u)) * uCone2.y;
    acc += w * tex * (1. + 1.5 * fr); hot += w * (core + fr); }
  // how much the word's ground is spared: where this ray crosses the word's plane
  float clr = 1.; if (uWord.y > 0. && abs(d.z) > 1e-4) { float sw = (uWord.x - o.z) / d.z; clr = boxClear((o + d * sw).xy) /* v11 eye5 hall: (was 75 %: the cone's core stood as a white bar across the word) */; }
  float axisF = 1. - uAxisK * (1. - sst(.7, 1.5, zc > 0. ? rc / (k * zc) : 9.));      // the lens inside the cone: it looks at us, and the lit air between is put out
  float toLens = 1. - .6 * sst(.80, .97, dot(uAx, normalize(o - uApex)));      // v11 eye5 hall: it looks nearly AT the lens (x_held_arm, rs_eye): its air is a veil over the board and a bright wedge behind a head: more than half put out
  float I = acc * ds * uCone2.x * (.22 + uBeam) * uLevel * uGain * clr * axisF * toLens, lim = uFall.w, L = lim * toLens * (1. - exp(-I / lim));      // (the limit too: the wedge stood AT the limit, so less light in it changed nothing: look 1)
  gl_FragColor = vec4(mix(uCA, uCB, clamp(.12 + .5 * hot / max(acc, 1e-5), 0., .55)) * L, 1.); }`;
// v11 eye5 hall: THE POOL, re-made. It was the cone's whole section on the floor: the look comes down at about ten degrees, so that section is an ellipse 6 m by 30 m, and in every
//   close and medium shot the frame's whole floor lay inside it: a flat saturated sheet (lab/v11/eye/r5/hall/sheets/diag_pool_spot.jpg: with it off the floor is the hall's dark polish).
//   Now: a pool UNDER WHAT IT LOOKS AT (uSpot.xy = that point on the floor, root metres; uSpot.z = its radius across the look; uLook = the look's direction along the floor): brightest
//   under him, longer on the far side (the light comes from the Eye), falling to nothing with no edge inside about 2 radii, so the floor keeps its blacks round it; streaked from the
//   Eye's side (the iris's filaments), and a little of the old section far weaker under it so a wide shot still sees where the look lies. vL = root metres on the floor.
const POOL = /* glsl */`uniform vec3 uApex, uAx; uniform vec4 uCone, uPool, uFall, uSpot; uniform vec2 uLook, uPoolK;
void main() { vec3 q = vL - uApex; float k = uCone.x, z = dot(q, uAx); vec3 rad = q - z * uAx; float r = length(rad), rho = r / (k * max(z, 1e-3));
  vec2 p = vL.xz - uSpot.xy, lk = uLook; float al = dot(p, lk), ac = dot(p, vec2(-lk.y, lk.x)), e = length(vec2(ac, al / (al > 0. ? 1.7 : 1.1))) / uSpot.z;
  float core = exp(-e * e * 1.7), skirt = (1. - sst(.5, 2.3, e)), prof = core * .90 + skirt * skirt * .10;
  float ang = atan(ac, al + uSpot.z * 3.) * 9., cpx = length(fwidth(p)) / uSpot.z;      // streaks that fan out from a point on the Eye's side of the pool
  float fib = mix(.5, pn(vec2(ang * 4. + uTime * .21, e * 1.3 - uTime * .12), 4096.), lod(cpx * 9.)), fib2 = mix(.5, pn(vec2(ang * 1.2 - uTime * .09, e * .7 + 3.), 4096.), lod(cpx * 3.));
  float sec = step(uCone.y, z) * (1. - sst(.5, 1.05, rho)) * uSpot.w;      // what is left of the cone's own section
  float E = (prof * (.62 + .46 * fib + .30 * fib2) + sec) * uPool.x * (.22 + uBeam);
  float h = -uCone.w, dd = dot(vL.xz, vL.xz), und = uPool.y * pow(h * h / (h * h + dd), 1.5);
  // v11 eye5 hall p2: LUMINANCE MORE THAN COLOUR (uPoolK.x: towards a neutral of the same weight; a blue-white grading of the black polish, not a blue sheet), and NOT UNDER A LENS THAT LOOKS DOWN
  //   AT THE FLOOR FROM CLOSE (uPoolK.y: the floor nearer than 3 m to the lens and seen steeper than about 35 degrees gets none; full from 6.5 m or at a look flatter than 17 degrees)
  vec3 pc = mix(uCA, uCB, .34 * core) * E + uCA * und; float gy = dot(pc, vec3(.30, .42, .28)); pc = mix(pc, vec3(gy) * vec3(.86, .97, 1.12), uPoolK.x * (1. - .6 * uWrath));
  vec3 tl = cameraPosition - vW; float dl = length(tl), near = uPoolK.y * sst(.30, .60, abs(tl.y) / max(dl, 1e-3)) * (1. - sst(3., 6.5, dl));
  gl_FragColor = vec4(pc * ((1. - near) * uLevel * uGain * (1. + .03 * sin(uTime * 1.7))), 1.); }`;
// the projectors' beams: vUv.x = around + 2 * the beam's number, vUv.y = 0 at the Eye, 1 at the lens
const BEAM = /* glsl */`uniform float uBeams;
void main() { vec3 N = normalize(vWN), V = normalize(cameraPosition - vW); float thick = pow(abs(dot(N, V)), 2.2), id = floor(vUv.x * .5), ar = fract(vUv.x), y = vUv.y;
  float st = pn(vec2(ar * 24., y * 3. + uTime * .7 + id * 5.), 24.), pk = pow(.5 + .5 * sin(6.2831853 * (y * 4. + uTime * (1.1 + .3 * id) + id * .37)), 12.);
  float e = thick * (.3 + .5 * st + pk * (.35 + .9 * uPulse + .8 * uWrath)) * (.24 + .76 * y * y) /* v11 eye5 hall p3: (.10 + .9 y y: the beams died a third of the way from the corners: nothing was seen to REACH the Eye; a projection is carried by its beams) */ * sst(0., .1, y) * (.92 + .08 * sin(uTime * 23. + id * 2.3));
  gl_FragColor = vec4(mix(uCA, uCB, .4 * pk) * (e * uBeams * uGain * uLevel * wordClear()), 1.); }`;
const HOUSING = /* glsl */`void main() { gl_FragColor = vec4(.003, .0035, .004, 1.); }`;
const LENS = /* glsl */`uniform float uLens;
void main() { float d = length(vec2(fract(vUv.x) / .999, vUv.y) - .5) * 2., id = floor(vUv.x * .5); gl_FragColor = vec4(mix(uCA, uCB, .5) * ((exp(-d * d * 9.) + .35 * (1. - sst(.7, 1., d))) * uLens * uGain * uLevel * (.9 + .1 * sin(uTime * 23. + id * 2.3))), 1.); }`;
const FLARE = /* glsl */`uniform float uFlare; varying float vOn;
void main() { vec2 q = (vUv - .5) * 2.; q.y += .35 * q.x * q.x; float d = length(q), core = 1. - sst(.5, .82, d);      // ONE small hard highlight, a little bent (a window's image on a dome), no halo
  gl_FragColor = vec4(mix(uCB, vec3(1.), .45 * (1. - uWrath)) * (vOn * core * 3.4 * uFlare * uGain * uLevel), 1.); }`;
// the veil of a change of state: black over the globe and its orbits, soft to nothing, never over the word
const VEIL = /* glsl */`uniform float uVeil;
void main() { float d = length(vUv - .5) * 2.; gl_FragColor = vec4(0., 0., 0., clamp(uVeil * (1. - sst(.62, 1., d)) * wordClear(), 0., 1.)); }`;

/** several geometries as one (position, normal, uv), each uv.x moved by 2 * its number */
function merge(list) { const pos = [], nor = [], uv = [], idx = []; let base = 0;
  list.forEach((g, k) => { const n = g.index ? g.toNonIndexed() : g, P = n.attributes.position, N = n.attributes.normal, T = n.attributes.uv;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(T.getX(i) * 0.999 + 2 * k, T.getY(i)); idx.push(base + i); } base += P.count; g.dispose(); if (n !== g) n.dispose(); });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); out.setIndex(idx); return out; }

export function build(ctx) {
  const P = ctx.P, R = ctx.R, env = ctx.env, cap = ctx.opts.caption, Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const offset = (m, f = -2) => { m.polygonOffset = true; m.polygonOffsetFactor = f; m.polygonOffsetUnits = f; return m; };
  // ---- the dusk on the board, the dark card, the housings
  let dusk = null;
  if (env) { const EL = [0, -0.4, 9.8, 5.4], y0 = Math.max(EL[1] - EL[3], env.boardY - env.boardH / 2), y1 = Math.min(EL[1] + EL[3], env.boardY + env.boardH / 2), g = new THREE.PlaneGeometry(env.boardW, env.boardH) /* v11 eye5 hall p2: (the whole board: its light lies on all of it; was the dusk's ellipse only) */; g.translate(0, env.boardY, env.boardZ + 0.12);
    dusk = ctx.mesh(g, offset(ctx.material(DUSK, { blend: 'dark', uniforms: { uBG: { value: new THREE.Vector2(P.boardGlow, Math.abs(env.boardZ)) }, uDark: { value: P.board }, uBox: { value: new THREE.Vector4(0, env.boardY, env.boardW / 2, env.boardH / 2) }, uEll: { value: new THREE.Vector4(...EL) } } })), ctx.root, LAYER.DARK); }
  const GLOW_W = 4.6, card = ctx.mesh(new THREE.PlaneGeometry(1, 1), ctx.material(DARK, { blend: 'dark', vert: CARD_VERT, uniforms: { uSize: { value: new THREE.Vector2(1, 1) }, uDark: { value: new THREE.Vector3(P.dark, 1, 0.6) }, uGlow: { value: P.glow } } }), ctx.root, LAYER.DARK + 0.1);
  for (const m of dusk ? [card.material, dusk.material] : [card.material]) /* v11 eye5 hall p2: (the dusk adds light too now) */ Object.assign(m, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });      // light added, and the ground put out by alpha
  const em = (ctx.opts.emitters || []).map(p => new THREE.Vector3(p[0], p[1], p[2])); let beams = null, lens = null;
  if (em.length) { const boxes = [], discs = [], cones = [];
    em.forEach(E => { const len = E.length(), dir = E.clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(Y, dir), qz = new THREE.Quaternion().setFromUnitVectors(Z, dir.clone().negate());
      const b = new THREE.BoxGeometry(0.46, 0.46, 0.7); b.applyQuaternion(qz); b.translate(E.x + dir.x * 0.2, E.y + dir.y * 0.2, E.z + dir.z * 0.2); boxes.push(b);
      const c = new THREE.CircleGeometry(0.17, 20); c.applyQuaternion(qz); c.translate(E.x - dir.x * 0.17, E.y - dir.y * 0.17, E.z - dir.z * 0.17); discs.push(c);
      const L = len - 0.2 - R * 0.9, cy = new THREE.CylinderGeometry(0.09, R * 0.5, L, 28, 1, true); cy.applyQuaternion(q); const mid = R * 0.9 + L / 2; cy.translate(dir.x * mid, dir.y * mid, dir.z * mid); cones.push(cy); });
    ctx.mesh(merge(boxes), ctx.material(HOUSING, { blend: 'dark', side: THREE.FrontSide }), ctx.root, LAYER.DARK + 0.2);
    lens = ctx.mesh(merge(discs), ctx.material(LENS, { uniforms: { uLens: { value: P.lens } } }), ctx.root, LAYER.VOLUME + 0.3);
    beams = ctx.mesh(merge(cones), ctx.material(BEAM, { uniforms: { uBeams: { value: P.beams } } }), ctx.root, LAYER.VOLUME + 0.2); }
  // ---- the cone and the pool (they share the cone's uniforms)
  const MESH_K = 1.06, SEG = 48, coneU = { uApex: { value: new THREE.Vector3() }, uAx: { value: new THREE.Vector3(0, 0, 1) }, uCone: { value: new THREE.Vector4(0.08, 1, 40, -1e5) }, uCone2: { value: new THREE.Vector4(0, 0, 0, 7) },
    uWord: { value: new THREE.Vector2(cap ? (cap.z ?? 0.4) : 0, cap ? 1 : 0) }, uMeshK: { value: 0.08 }, uAxisK: { value: 0.88 }, uNear: { value: new THREE.Vector2(3, 14) }, uFall: { value: new THREE.Vector4(10, 1, 1, 0.2) }, uPool: { value: new THREE.Vector4() }, uSpot: { value: new THREE.Vector4(0, 0, 3, 0.1) }, uLook: { value: new THREE.Vector2(0, 1) } /* v11 eye5 hall: */, uPoolK: { value: new THREE.Vector2(0.7, 1) } /* v11 eye5 hall p2: */ };
  const cg = new THREE.CylinderGeometry(1, 0.0005, 1, SEG, 1, false); cg.rotateX(Math.PI / 2); cg.translate(0, 0, 0.5);      // apex at the origin, the mouth (radius 1) at z = 1
  const cone = ctx.mesh(cg, ctx.material(CONE, { uniforms: coneU }), ctx.ball, LAYER.VOLUME);      // (in ball axes: on a lock its axis is the line to what it looks at, not the globe's own)
  let pool = null;
  if (env) { const g = new THREE.PlaneGeometry(env.boardW + 18, 112); g.rotateX(-Math.PI / 2); g.translate(0, env.floorY + 0.03, env.boardZ + 56);
    pool = ctx.mesh(g, offset(ctx.material(POOL, { uniforms: coneU })), ctx.root, LAYER.VOLUME + 0.1); }
  const flare = ctx.mesh(new THREE.PlaneGeometry(1, 1), ctx.material(FLARE, { vert: FLARE_VERT, uniforms: { uSize: { value: new THREE.Vector2(R * 0.085, R * 0.05) }, uSun: { value: new THREE.Vector3(-0.5, 0.6, 0.62).normalize() }, uFlare: { value: P.flare } } }), ctx.root, LAYER.FLARE);
  const veil = ctx.mesh(new THREE.PlaneGeometry(1, 1), ctx.material(VEIL, { blend: 'dark', vert: CARD_VERT, uniforms: { uSize: { value: new THREE.Vector2(R * 3.1, R * 3.1) }, uVeil: { value: 0 } } }), ctx.root, LAYER.FLARE + 0.1); veil.visible = false;
  // ---- the real light (only if asked for at build)
  let spot = null;
  if (env && P.spot > 0) { spot = new THREE.SpotLight(0xffffff, 0, 0, 0.1, 0.6, 2); spot.name = 'eye-look'; spot.castShadow = P.shadow > 0; if (spot.castShadow) { spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = 3; spot.shadow.camera.far = 130; spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.03; spot.shadow.radius = 2; } ctx.root.add(spot, spot.target); }
  const A = new THREE.Vector3(), g0 = new THREE.Vector3(), AX = new THREE.Vector3(), TV = new THREE.Vector3();

  return {
    update(state) {
      const lock = clamp(state.lock), wr = clamp(state.wrath), G = state.gaze, hall = !!env, act = Math.max(lock, wr);
      // what the hall's haze took of its light on the way to this lens (film.js asks `haze` >= 1); a head close before it (`hush`): its light steps back
      const hz = mix(1, clamp(state.ask && state.ask.haze || 1, 1, 2.6), clamp(P.hazeBack)), hush = clamp(state.ask && state.ask.hush || 0);
      // a change of state goes through dark: ecl = 1 half-way between blue and red (where the colour law has its breath of white), 0 in either state
      const ecl = Math.pow(4 * wr * (1 - wr), 2), gain = P.gain * (1 - 0.9 * ecl) * (1 - 0.85 * hush);
      veil.visible = P.eclipse * ecl > 0.004; veil.material.uniforms.uVeil.value = P.eclipse * ecl;
      // the cone: its mouth is the pupil at the cornea; its apex lies behind, on the line of sight
      const k = Math.max(0.02, P.spread * mix(1, 0.7, lock) * mix(1, 0.8, wr) * mix(0.9, 1.12, clamp(state.pupil))), zs = 0.98 * R, r0 = Math.max(0.10 * R, state.pupilR * EYE.iris * R * 0.9), za = r0 / k;
      // ITS LIGHT LANDS ON WHAT IT LOOKS AT. The globe may hold a three-quarter pose beside the line to him (motion); the light leaves the pupil and goes TO HIM:
      //   on a lock and in wrath the cone's and the spot's axis is the line from the pupil to the asked target, at rest it is the globe's own line of sight.
      g0.copy(G).multiplyScalar(zs); AX.copy(G);
      { const T = state.ask && state.ask.target, aimK = Math.max(act, clamp(+((state.ask && state.ask.lock) || 0))) /* v11 eyeswarm integ: (round 3: the ASKED lock counts too: while motion's SCORE holds the globe beside him before the lock is in the pose, the cone went down the globe's own axis, right of him: rs_eye f71556-71568) */; if (T && aimK > 0) { TV.set(T[0], T[1], T[2]).sub(g0); if (TV.lengthSq() > 1 && TV.normalize().dot(G) > 0.5) AX.lerp(TV, aimK * aimK * (3 - 2 * aimK)).normalize(); } }
      A.copy(g0).addScaledVector(AX, -za);
      let L, hit = null, floorY = -1e5;
      if (env) { floorY = env.floorY; if (AX.y < -0.02) { const s = (floorY - g0.y) / AX.y; hit = [g0.x + AX.x * s, floorY, g0.z + AX.z * s]; L = Math.min(za + s * 1.25 + 6, 220); } else L = za + Math.min(Math.max(state.dist, 20), 90); }
      else L = za + P.reach * R;
      coneU.uApex.value.copy(A); coneU.uAx.value.copy(AX); coneU.uCone.value.set(k, za, L, floorY); coneU.uMeshK.value = k * MESH_K * Math.cos(Math.PI / SEG);
      coneU.uFall.value.set(za + P.near * R, mix(P.fall, P.fallLock, act), P.rays, Math.max(0.01, RADIANCE.volume * P.limit * hz)); coneU.uCone2.value.set(P.cone * 2.2 * hz * (1 + P.lockGain * act), P.fronts, P.dust, clamp(Math.round(P.steps), 2, 12)); coneU.uAxisK.value = clamp(P.axis); coneU.uNear.value.set(0.2 * P.nearLens, Math.max(0.5, P.nearLens));
      coneU.uPool.value.set(P.pool * (state.ask && state.ask.pool != null ? Math.max(0, state.ask.pool) : 1) /* v11 next hall4r12: (ask.pool: a set-up's share of the drawn pool: the fight's flat blue plane, review26 N25) */ * Math.sqrt(hz) * (1 + 0.5 * lock + 0.7 * wr), P.under, hit ? za + (floorY - g0.y) / AX.y : L, 0);
      // v11 eye5 hall: the pool lies under what it looks at (the point of the look at the asked distance, never beyond the floor), radius 1.15 m on a lock, 1.7 at rest, 0.95 in wrath (look 1 had 2.3: a medium shot is 5 m wide and still lay inside it)
      { const dT = hit ? Math.min(Math.max(state.dist, 8), (floorY - g0.y) / AX.y) : Math.max(state.dist, 8), hl = Math.hypot(AX.x, AX.z) || 1; coneU.uSpot.value.set(g0.x + AX.x * dT, g0.z + AX.z * dT, mix(mix(P.poolR * 1.45, P.poolR, lock), P.poolR * 0.82, wr), P.poolWide); coneU.uLook.value.set(AX.x / hl, AX.z / hl); }
      const s = k * MESH_K * L / R; cone.scale.set(s, s, L / R); cone.position.copy(A).divideScalar(R); cone.quaternion.setFromUnitVectors(Z, AX); cone.material.uniforms.uGain.value = gain;
      coneU.uPoolK.value.set(clamp(P.poolGrey), clamp(P.poolNear));      // v11 eye5 hall p2:
      if (pool) { pool.material.uniforms.uGain.value = gain; pool.visible = P.pool > 0 || P.under > 0; }
      // the dark things: darker and a little larger in wrath (red stands on black)
      { const w = (hall ? P.darkSize : Math.min(P.darkSize, 3.8)) * (1 + 0.06 * wr), q = Math.max(w, P.glow > 0 ? GLOW_W : 0); card.material.uniforms.uDark.value.set(Math.min(1, (hall ? P.dark : Math.min(P.dark, 0.5) /* v11 eye5 hall p3: (0.9 with a core of 0.6: in the yard 'a dark opaque blob with a hard silhouette' on a board the yard's lamps light: fault N76) */) + 0.1 * wr), w / q, hall ? clamp(P.darkCore, 0.2, 0.95) : 0.25); card.material.uniforms.uSize.value.setScalar(R * q); card.material.uniforms.uGlow.value = P.glow; card.material.uniforms.uGain.value = gain; }
      if (dusk) { dusk.material.uniforms.uDark.value = Math.min(1, P.board * (1 + 0.3 * wr)); dusk.visible = P.board > 0 || P.boardGlow > 0; dusk.material.uniforms.uBG.value.x = P.boardGlow * (1 + 0.4 * wr); dusk.material.uniforms.uGain.value = gain; }      // v11 eye5 hall p2: (uBG, uGain)
      if (beams) { beams.material.uniforms.uBeams.value = P.beams; beams.material.uniforms.uGain.value = gain; lens.material.uniforms.uLens.value = P.lens; lens.material.uniforms.uGain.value = gain; }
      flare.material.uniforms.uFlare.value = P.flare; flare.material.uniforms.uGain.value = gain * hz;
      // what the hall is told
      const CA = ctx.U.uCA.value, CB = ctx.U.uCB.value, tint = [mix(CA.r, CB.r, 0.25), mix(CA.g, CB.g, 0.25), mix(CA.b, CB.b, 0.25)], lv = state.level * gain * (0.22 + state.beam);
      const radius = hit ? k * (za + Math.hypot(hit[0] - g0.x, hit[1] - g0.y, hit[2] - g0.z)) : 0;
      if (spot) { const dF = hit ? Math.hypot(hit[0] - g0.x, hit[1] - g0.y, hit[2] - g0.z) : 47, d = clamp(state.dist, 12, dF);      // d: as far as what it looks at (not the floor behind it)
        spot.position.copy(g0); spot.target.position.copy(AX).multiplyScalar(d).add(g0); spot.angle = Math.atan(k) * mix(mix(1.25, 1.0, lock), 0.55, wr);      // (in wrath a pool of about 1.1 m: him and his desk, not his neighbours) spot.penumbra = mix(mix(0.6, 0.3, lock), 0.06, wr); spot.color.setRGB(tint[0], tint[1] * mix(1, 0.22, wr), tint[2] * mix(1, 0.22, wr));      // (in wrath a DEEP red: at the strength a pool needs, the law's red burned to white on his white body)
        // the light has no shadows: it ENDS 30 % beyond what it looks at (a pool on him, not a wash down the rows behind him); 0.42 = what that cut leaves at d
        //   with a shadow map (P.shadow) he throws his own shadow too; the range stays (without it the far wall of the hall went pink behind him). In calm it is a breath; in flight it is out (its glint ran over the floor in one frame).
        spot.distance = d * 1.3; spot.intensity = hit ? P.spot * 36000 / 0.42 * Math.pow(d / 47, 1.5) * lv * mix(0.15 + 0.85 * lock, P.spotWrath, wr) * (1 - 0.85 * clamp(state.saccade)) : 0; }
      // the hall's own change of state, THROUGH DARK (never blue and red light at once): blue is out by wrath 0.35, red comes from 0.65; between them the hall is dark.
      //   shaft: how far the hall's own window shafts should yield in the haze while it acts; wash: what is left of the hall's global red, so that the pool on him reads
      const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, hb = sm(1 - wr / 0.35), hr = sm((wr - 0.65) / 0.35), present = clamp(state.level) * (1 - hush);
      state.pub.light = { tint, level: lv, wrath: wr, pool: hit ? { at: hit, radius } : null, cone: { from: g0.toArray(), dir: AX.toArray(), tan: k }, spot: !!spot, lamp: spot, eclipse: ecl,
        hall: { blue: hb, red: hr, dark: 1 - hb - hr, shaft: present * clamp(0.3 + 0.3 * lock + 0.45 * wr), wash: 1 - 0.6 * hr * (spot ? 1 : 0) } };
    },
    dispose() { if (spot) { ctx.root.remove(spot, spot.target); spot.dispose(); } },
  };
}
