// telescreen.js: the Halden telescreen, the eye that watches the hall. A 22 m x 9 m lamp-matrix video wall from the 1950s:
//   a picture field of 440 x 145 cold blue lamps (50 mm pitch, 5 x 5 lamps to a 0.25 m module, 2552 modules) over an amber text board
//   of 880 x 60 small lamps (25 mm pitch), in a riveted steel frame with a stencilled transom between them. Close up every lamp is a
//   glass lens sunk in a socket with a hot core; as a lamp shrinks towards a pixel the pattern is replaced analytically by its own
//   average, so from 60 m it is a picture whose only texture is the mosaic of unequal modules, dust streaks and the rolling refresh band.
//
//   import { createTelescreen, saccade } from '/src/world/telescreen.js';
//   const eye = createTelescreen(engine);                      // sits at HALL.telescreen facing +Z; fits the 23 x 10 m rebate of hall.js
//   scene.add(eye.group);                                      // the group holds both lamp fields, the steel, the haze glow and the light
//   await eye.ready;                                           // Oswald and the steel textures
//   const keys = [{ t: 0, x: 0, y: 0 }, { t: 6.2, x: 0.25, y: -0.9 }];               // where the eye looks, and when it jumps there
//   engine.onSubframe = (ts, ctx) => { eye.setGaze(...saccade(ts, keys)); eye.setState({ counter: 412 }); eye.update(ts, ctx); ... };
//
// createTelescreen(engine, opts) -> { group, light, update(t, ctx), setGaze(x, y), setState(fields), lookAt(point, gain), ready, ... }
//   update(t, ctx)   t in seconds. Pure function of t and of what setGaze / setState last set. Call it once per sub-frame (three small
//                    off-screen passes, about 0.6 ms); once per frame also works, the picture then has no motion blur.
//   setGaze(x, y)    where the eye looks, each in -1..1: x > 0 towards the hall's +X side, y > 0 up. (0, 0) looks straight down the hall.
//                    The lids follow the gaze; micro-saccades, drift, pupil unrest and rare slow blinks are added inside, all pure in t.
//   lookAt(p, gain)  setGaze towards a world point (Vector3 or [x, y, z]). The true angles to the desks are a few degrees, so they are
//                    multiplied by gain (default 2.5). Returns [x, y].
//   setState(fields) any of:
//     mode        'watch' (default) | 'alert' (pupil tight, lids wide, refresh band strong and fast, lines tearing) | 'verdict' (eye dims, `text` appears)
//     alert, verdict  0..1: blend amounts that override `mode`, so the film can ease between modes as a function of time
//                     (verdict 0..0.6 dims the eye, 0.35..1 strikes the words on from the left, lamp by lamp)
//     pupil       0..1 (0 = pinpoint, 1 = wide open); null = follow the mode          lid   0 = shut .. 1 = normal .. 1.6 = staring; null = follow the mode
//     blink       0..1 extra lid closure on top of the automatic blinks                 autoBlink  true | false (blinkTimes(t0, t1) lists the automatic ones)
//     brightness  multiplier on the picture (default 1)                                 tint  colour of the picture lamps (Color, hex or [r,g,b] linear)
//     text        the verdict words, e.g. 'UNIT 0412  HELD' ('\n' starts a new line; set in Oswald SemiBold, fitted to the field)
//     notice      a line that takes the place of the count at the right of the board's upper line (null = the count)
//     counter, total   the "SUBMITTED 0412 / 0448" numbers                              clock  seconds since midnight at t = 0 (default 23:41:07, the same as the terminals: src/screen/terminal.js) or a fixed 'HH:MM:SS'
//     title       left text of the board                                                slogan  index to hold one slogan; null = a new one every `sloganPeriod` s
//     band        brightness of the text board (default 1)                              bandTint  colour of the text-board lamps
//     glow        scattering coefficient of the haze the screen lights, 1/m (0 = off; 0.01 thin, 0.03 default, 0.06 smoke)
//     lightGain   multiplier on the light thrown into the hall (1 = exactly what the picture emits; default 2.5, see Levels)
//   light          THREE.RectAreaLight 22 x 9 m at the lamp plane (a child of group; RectAreaLightUniformsLib is initialised here). Its colour x
//                  intensity is the measured mean radiance of the whole screen times lightGain, re-measured every frame, so the hall dims
//                  when the eye blinks or the verdict falls. No shadows (three has none for area lights).
//   average        THREE.Color, mean emitted radiance of the whole screen (linear HDR, before lightGain)
//   textures       { picture, band, light }: lamp-resolution HDR renders of both fields and a 128 x 64 map of the whole screen with mips
//                  (for a floor or haze module that wants the real picture instead of one colour); targets = their render targets
// opts: position [x,y,z] (default HALL.telescreen.center), seed, bandSeed, glow, glowDepth (m, 64), glowAnisotropy (0.25), lightGain, grime 0..1,
//       sloganPeriod (s, 24), title, slogans [strings], hall { halfWidth, floorY, ceilY } (world limits of the glow, default from layout.js),
//       frame (true). For a plain wall only, each off by default because hall.js builds a concrete frame there:
//       catwalk (service gallery and ladder under the screen), services (conduits and a switch cabinet), horns (four PA horns).
// Levels (linear HDR, scene units, FilmLook 0 EV): the fused picture averages 0.7 with the white of the eye near 4 and the window highlight
//   near 9; text-board lamps 2-3; verdict letters 5-8; close up a lamp's core is about 3x its fused value. That is darker than a "mean 2"
//   screen on purpose: AgX at 0 EV turns anything above 2 into white, and the eye has to stay steel blue. The light makes up for it with
//   lightGain 2.5 (the hall is lit as by a picture of mean 1.5). setState({ brightness: 2.2, lightGain: 1 }) gives the literal version.
// Frame of reference: origin at the screen centre, lamp plane z = 0, +Z into the hall. The steel is 22.91 x 9.91 m, from z = -0.30 to +0.245.
// Randomness: every flaw is hashed from `seed`; time enters only through t. No ctx.rand dims are used (the glow slabs take a
//   radical-inverse offset from ctx.sample and ctx.frame). Cost at 1920 x 1080 on the M4 Pro: about 1.5-2 ms per sub-frame, 17 draw calls, 66 k triangles.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { HALL } from './layout.js';

export const SLOGANS = ['HESITATION IS LOGGED AS AN ANSWER', 'WHAT IS NOT SCORED DID NOT HAPPEN', 'YOUR REASONING IS KEPT ON FILE'];
export const SCREEN = { width: 22, height: 9, bandHeight: 1.5, transomHeight: 0.25, pitch: 0.05, bandPitch: 0.025, module: 0.25 };
const W = SCREEN.width, H = SCREEN.height, BAND_H = SCREEN.bandHeight, TRANSOM_H = SCREEN.transomHeight, PIC_H = H - BAND_H - TRANSOM_H;
const PIC_COLS = Math.round(W / SCREEN.pitch), PIC_ROWS = Math.round(PIC_H / SCREEN.pitch), BAND_COLS = Math.round(W / SCREEN.bandPitch), BAND_ROWS = Math.round(BAND_H / SCREEN.bandPitch);
const PIC_Y = H / 2 - PIC_H / 2, BAND_Y = -H / 2 + BAND_H / 2, TRANSOM_Y = -H / 2 + BAND_H + TRANSOM_H / 2;
const FONT = 'HaldenOswald', ASSETS = new URL('../../assets/', import.meta.url).href;
const K_SLABS = 8, RL = 0.37, RH = 0.41, BODY = 0.8, CORE = 1.0, CORE_SIGMA = 0.105;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
function hash01(a, b) { let h = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; }
const radicalInverse2 = i => { let f = 0.5, r = 0; while (i > 0) { r += f * (i & 1); i >>>= 1; f *= 0.5; } return r; };

/** Gaze for time t from a list of fixations [{ t, x, y }, ...] sorted by t: the eye holds each one and jumps to the next at its t, in
 *  40-90 ms depending on the distance, with a slight overshoot, as eyes do. Pure. Returns [x, y] for setGaze. */
export function saccade(t, keys) {
  if (!keys || !keys.length) return [0, 0]; let i = 0; while (i + 1 < keys.length && keys[i + 1].t <= t) i++;
  const k = keys[i], p = keys[Math.max(i - 1, 0)]; if (i === 0 || t < k.t) return [keys[0].x, keys[0].y];
  const amp = Math.hypot(k.x - p.x, k.y - p.y), dur = 0.04 + 0.05 * Math.min(amp, 1), u = clamp((t - k.t) / dur), e = u * u * u * (u * (u * 6 - 15) + 10);
  const over = 1 + 0.06 * Math.sin(Math.PI * clamp((t - k.t) / (dur * 2.4))) * (u >= 1 ? 1 : u);       // lands a little long, then settles
  return [p.x + (k.x - p.x) * e * over, p.y + (k.y - p.y) * e * over];
}

// ---------------------------------------------------------------------------------------------------------------- shaders: electrical side
const FS_VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const NOISE = /* glsl */`
#define PI 3.14159265
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 h23(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float pn(vec2 p, float per) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float x0 = mod(i.x, per), x1 = mod(i.x + 1., per);      // periodic in x
  return mix(mix(h21(vec2(x0, i.y)), h21(vec2(x1, i.y)), f.x), mix(h21(vec2(x0, i.y + 1.)), h21(vec2(x1, i.y + 1.)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
float sst(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }      // smoothstep, also valid with a > b
float tn(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h21(vec2(i, 7.3)), h21(vec2(i + 1., 7.3)), f); }
`;
// What the wiring does to a lamp's drive level: unequal modules, dead and tired ones, loose connectors, single dead lamps, the rolling
// refresh band and mains flicker. One texel of a content target = one lamp, so the optical shader never has to hash anything per lamp.
const ELECTRICAL = /* glsl */`
uniform float uTime, uSeed, uModule, uCasualty, uSnow; uniform vec2 uCells, uRect; uniform vec4 uRefresh; uniform vec3 uFlicker; varying vec2 vUv;
float bandD(float cy) { float sv = uRect.x + (cy + .5) / uCells.y * uRect.y; return (sv - 1.25 + fract(uTime * uRefresh.y + uRefresh.w) * 1.5) / uRefresh.z; }      // rows from the refresh band, in band heights
vec3 electrical(vec3 c, vec2 cell) {
  vec2 mc = floor(cell / uModule), lm = cell - mc * uModule;
  vec3 a = h23(mc + uSeed * 7.31), b = h23(mc * 1.7 + 41.3 + uSeed); b.xz = vec2(b.x < .5 ? b.x / uCasualty : b.x, b.z / uCasualty);
  float g = .90 + .20 * a.x;
  vec3 tint = 1. + (a.y - .5) * vec3(-.14, 0., .10) + (a.z - .5) * vec3(.05, -.06, .04);
  if (b.x < .0025) g = 0.;                                                                                    // dead module
  else if (b.x < .009) g *= .22 + .4 * b.y;                                                                  // tired module
  else if (b.x < .015) g *= .5 + .5 * smoothstep(.38, .5, tn(uTime * (5. + 9. * b.y) + b.z * 97.));          // loose connector
  else if (b.x > .955) { g *= 1.10; tint *= vec3(.93, 1., 1.07); }                                           // replaced not long ago: brighter, bluer
  if (b.z < .007 && abs(lm.y - floor(b.y * uModule)) < .5) g *= .04;                                         // one row driver gone
  float hl = h21(cell + 13.7 + uSeed), hd = h21(cell * 1.37 + 5.1 + uSeed);
  float gl = .86 + .28 * hl; if (hd < .003 * uCasualty) gl = 0.; else if (hd < .009 * uCasualty) gl *= .3;   // single lamps: spread, dead, weak
  tint *= 1. + (h21(cell * 2.31 + 7.7) - .5) * vec3(-.12, .02, .08);                                         // no two lamps aged alike
  float d = bandD(cell.y);
  float band = 1. - uRefresh.x * exp(-2. * d * d) + uRefresh.x * .5 * exp(-pow((d + 1.15) / .2, 2.));        // dark trough with a bright leading edge
  float fl = 1. + uFlicker.x * sin(314.159 * uTime + .7) + uFlicker.y * (tn(uTime * 1.7) + .5 * tn(uTime * 6.1) - .75) + uFlicker.z * sin(PI * cell.y + 157.08 * uTime);
  float ks = floor(uTime / 2.7), kd = uTime - (ks + .15 + .7 * h21(vec2(ks, 3.1))) * 2.7;                    // now and then the supply sags for a twentieth of a second
  fl -= uFlicker.y * 1.6 * exp(-kd * kd / .0016) * step(.4, h21(vec2(ks, 8.7)));
  fl *= 1. + uSnow * (h21(cell + floor(uTime * 25.) * vec2(17.3, 5.9)) - .5);                                  // camera noise, a new field 25 times a second
  return c * tint * (g * gl * band * fl);
}`;

// The eye, in eye units: iris radius 0.5, eyeball radius 1.45, +x towards the inner corner. Returns grey level and the window highlight apart.
const EYE = /* glsl */`
uniform vec2 uGaze; uniform float uPupil, uLid, uBlink;
const float RE = 1.45, RI = .5, RC = .68, XL = -1.42, XR = 1.5;
struct Eye { float v; float hl; };
vec3 lidCurves(float x, vec2 c) {                      // upper edge, lower edge, upper edge before blinking; c = iris centre
  float s = clamp((x - XL) / (XR - XL), 0., 1.);
  float yc = mix(.08, -.10, s);
  float au = clamp(.46 + .07 * c.x, .3, .7), al = clamp(.50 + .05 * c.x, .3, .7);
  float su = pow(s, -.6931 / log(au)), sl = pow(s, -.6931 / log(al));
  float hu = max((.33 + mix(.64, .80, step(0., c.y)) * c.y) * uLid, -.02) + .02, hl = (.47 - .32 * c.y) * mix(1., uLid, .35);
  float yu0 = yc + hu * pow(max(sin(PI * su), 0.), .78);
  float yl = yc - hl * pow(max(sin(PI * sl), 0.), .92) + .05 * uBlink * sin(PI * s);
  return vec3(mix(yu0, yl + .012, uBlink), yl, yu0);
}
float sdSeg(vec2 p, vec2 a, vec2 b, out float h) { vec2 pa = p - a, ba = b - a; h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
float lashes(vec2 e, vec2 c, float upper) {            // coverage by the lashes of one lid: tapered curved strokes fanning out along the edge
  float sp = upper > .5 ? .040 : .08, cover = 0., i0 = floor((e.x - XL) / sp);
  for (int k = -8; k <= 8; k++) {
    float i = i0 + float(k); vec3 hh = h23(vec2(i, upper * 17. + 3.));
    float x0 = XL + (i + .5 + (hh.x - .5) * .8) * sp, s = (x0 - XL) / (XR - XL);
    if (s < .04 || s > .9) continue;
    vec3 lc = lidCurves(x0, c); float arch = pow(sin(PI * s), .4);
    float cl = h21(vec2(floor(i / 3.), upper + 9.)) - .5;                                          // lashes lean together in threes
    float th = mix(-1.0, .5, s) + (hh.y - .5) * .28 + cl * .34, len, w0; vec2 p0, dir;
    if (upper > .5) { p0 = vec2(x0, lc.x - .004); dir = vec2(sin(th), cos(th) * mix(1., -.5, uBlink)); len = (.10 + .09 * hh.z) * arch * (1.3 - .45 * s); w0 = .0075; }
    else { p0 = vec2(x0, lc.y - .014); dir = vec2(sin(th * .8), -cos(th * .8)); len = (.06 + .06 * hh.z) * arch; w0 = .0062; if (hh.z < .25) continue; }
    vec2 p1 = p0 + vec2(dir.x * 1.35, dir.y * .22) * len * .6, p2 = p0 + dir * len, a = p0;
    for (int j = 1; j <= 5; j++) {
      float t = float(j) / 5., h; vec2 b = mix(mix(p0, p1, t), mix(p1, p2, t), t);
      float d = sdSeg(e, a, b, h), wd = mix(w0, .002, (float(j) - 1. + h) / 5.);
      cover = max(cover, smoothstep(wd + .003, wd - .002, d)); a = b;
    }
  }
  return cover;
}
float irisTex(float rho, float phi, float rp) {
  float s = clamp((rho - rp) / (1. - rp), 0., 1.), a = phi / 6.2831853 + .5;
  float col = .30 + .07 * (pn(vec2(a * 9., 1.7), 9.) - .5);                                    // the collarette wanders
  float f1 = pn(vec2(a * 30., s * 1.5 + 11.), 30.), f2 = pn(vec2(a * 64., s * 2.6 + 23.), 64.), f3 = pn(vec2(a * 120., s * 4.5 + 37.), 120.);
  float fib = smoothstep(.22, .82, f1 * .46 + f2 * .34 + f3 * .20);                             // radial fibres
  float cr = pn(vec2(a * 24., s * 5.5 + 5.), 24.);
  float crypt = smoothstep(.60, .78, cr) * smoothstep(col - .03, col + .07, s) * (1. - smoothstep(.5, .8, s));      // dark lozenges outside the collarette
  float fur = sin((s + .05 * pn(vec2(a * 6., 3.), 6.)) * 44.) * .5 + .5;
  fur = smoothstep(.78, 1., fur) * smoothstep(.5, .68, s) * pn(vec2(a * 12., 7.), 12.);         // contraction furrows near the rim
  float v = mix(.70, .34, s * s) * (1. + .34 * exp(-pow((s - col) / .05, 2.))) * (.30 + 1.05 * fib);
  v *= (1. - .55 * crypt) * (1. - .35 * fur) * (1. - .5 * smoothstep(.06, 0., s));
  float limb = smoothstep(.66, .99, rho);
  return v * mix(1., .07, limb * limb);                                                         // the dark limbal ring
}
float relief(vec2 e, vec3 lc) {                       // height of the skin round the eye (eye units, + towards the viewer)
  float s = clamp((e.x - XL) / (XR - XL), 0., 1.), arch = pow(max(sin(PI * s), 0.), .6), am = smoothstep(0., .35, arch), hU = e.y - lc.x, hL = lc.y - e.y;
  float hc = max(lc.z + (.31 - .10 * (uLid - 1.)) * arch + .02 - lc.x, .03);
  float H = .36 * exp(-.38 * e.x * e.x - .72 * e.y * e.y);                                                   // the globe pushing the lids forward
  H += .24 * smoothstep(.30, 1.15, e.y - .04 * e.x) + .10 * smoothstep(.45, 1.3, hL);                         // brow ridge above, cheek below
  H += .30 * smoothstep(1.45, 2.35, e.x) - .08 * smoothstep(-1.5, -2.4, e.x);                                 // bridge of the nose, temple
  H += (.035 * exp(-pow((hU - hc - .10) / .09, 2.)) - .045 * exp(-pow((hU - hc) / .045, 2.))) * am;           // the crease and the fold that hangs over it
  H += (.028 * exp(-pow((hL - .09) / .07, 2.)) - .04 * exp(-pow((hL - .42 - .12 * s) / .09, 2.)) * smoothstep(.15, .9, s)) * am;      // lower lid roll, tear trough
  return H;
}
float skin(vec2 e, vec3 lc, float s, vec2 c) {         // the relief lit by one key from the upper outer side
  const float D = .012;
  float h0 = relief(e, lc), hx = relief(e + vec2(D, 0.), lidCurves(e.x + D, c)), hy = relief(e + vec2(0., D), lc);
  vec3 n = normalize(vec3((h0 - hx) / D, (h0 - hy) / D, 1.)), L = normalize(vec3(-.45, .55, .70));
  float arch = pow(max(sin(PI * s), 0.), .6), am = smoothstep(0., .35, arch), hU = e.y - lc.x, hL = lc.y - e.y;
  float hc = max(lc.z + (.31 - .10 * (uLid - 1.)) * arch + .02 - lc.x, .03), wU = smoothstep(-.07, .07, e.y - (lc.x + lc.y) * .5);
  float v = .118 * (.11 + 1.02 * max(dot(n, L), 0.)) + .035 * pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), 14.);
  v *= 1. - .5 * exp(-pow((hU - hc) / .02, 2.)) * am * wU;                                      // the crease holds no light
  v *= 1. - .85 * smoothstep(.036, 0., hU) * am * wU;                                           // lash line
  v += .13 * exp(-pow((hL - .015) / .011, 2.)) * am * (1. - wU);                                // wet margin of the lower lid
  v *= .93 + .14 * vn(vec2(e.x * 5., mix(hL * 40., hU * 55., wU)));                              // fine lines along the lids
  float dx = XL - e.x;                                                                          // folds running out from the outer corner
  if (dx > 0.) { float yy = e.y - .08; v *= 1. - .4 * exp(-dx * 2.4) * (exp(-pow((yy - .16 * dx) / .022, 2.)) + .7 * exp(-pow((yy + .34 * dx) / .028, 2.))); }
  return v * (.88 + .24 * fbm(e * 24.)) * (.78 + .44 * fbm(e * 1.6 + 5.));                        // pores, uneven tone
}
Eye eyeAt(vec2 e) {
  vec3 g = vec3(sin(uGaze.x) * cos(uGaze.y), sin(uGaze.y), cos(uGaze.x) * cos(uGaze.y)); vec2 c = RE * g.xy;
  vec3 lc = lidCurves(e.x, c); float du = lc.x - e.y, dl = e.y - lc.y, s = clamp((e.x - XL) / (XR - XL), 0., 1.);
  float inside = smoothstep(-.004, .004, min(du, dl)) * step(XL, e.x) * step(e.x, XR);
  vec3 L = normalize(vec3(-.40, .46, .79)); float v = 0., hl = 0.;
  if (inside > 0.) {
    float nz = sqrt(max(1. - dot(e, e) / (RE * RE), .0009)); vec3 n = vec3(e / RE, nz);
    float ev = .86 * mix(.20, 1., pow(max(dot(n, L), 0.) * .8 + .2, 1.3));                     // sclera
    float rr = length(e - c), vein = pow(1. - abs(2. * vn(vec2(atan(e.y - c.y, e.x - c.x) * 5., rr * 2.2 + 1.)) - 1.), 8.);
    ev *= (1. - .2 * vein * smoothstep(.55, 1.1, rr)) * (.94 + .12 * vn(e * 9.));
    ev = mix(ev, .28 + .12 * vn(e * 30.), smoothstep(1.14, 1.36, e.x));                         // caruncle
    vec3 e1 = normalize(cross(vec3(0., 1., 0.), g)), e2 = cross(g, e1);
    vec2 q = vec2(dot(n, e1), dot(n, e2)) * RE; float rho = length(q) / RI;
    if (rho < 1.14 && dot(n, g) > 0.) {
      float iv = irisTex(rho, atan(q.y, q.x), uPupil);
      iv *= (.80 + .44 * dot(q / (RI * max(rho, .001)), -normalize(L.xy)) * smoothstep(.1, 1., rho));      // lit through the cornea: far side brighter
      iv = mix(.012, iv, smoothstep(uPupil - .012, uPupil + .012, rho));
      ev = mix(ev * mix(1., .5, smoothstep(1.14, 1., rho)), iv, smoothstep(1.03, .97, rho));
    }
    ev *= mix(.20, 1., smoothstep(0., .40, du)) * mix(.62, 1., smoothstep(0., .12, dl));         // lids and lashes shade the wet surface
    float dc = sqrt(RE * RE - .2809) - sqrt(RC * RC - .2809); vec3 cc = g * dc; vec2 pc = e - cc.xy; float dz2 = RC * RC - dot(pc, pc);
    if (dz2 > 0. && cc.z + sqrt(dz2) > nz * RE) {                                                // on the cornea: reflect a tall window
      vec3 nc = vec3(pc, sqrt(dz2)) / RC, R = vec3(2. * nc.z * nc.xy, 2. * nc.z * nc.z - 1.);
      vec3 wz = normalize(vec3(-.52, .40, .76)), wx = normalize(cross(vec3(0., 1., 0.), wz)), wy = cross(wz, wx); float k = dot(R, wz);
      if (k > .2) { vec2 w = vec2(dot(R, wx), dot(R, wy)) / k;
        float m = smoothstep(.30, .22, abs(w.x)) * smoothstep(.43, .35, abs(w.y));
        float bars = min(smoothstep(.010, .032, abs(w.x)), smoothstep(.010, .032, abs(abs(w.y) - .145)));
        hl = m * mix(.22, 1., bars) * (.8 + .2 * w.y / .43) * smoothstep(0., .05, du); }
      ev += .10 * pow(1. - nc.z, 2.5);
    }
    ev += .32 * exp(-pow(dl / .016, 2.)) * (.4 + .6 * vn(vec2(e.x * 14., 2.)));                   // tear line
    v = ev;
  }
  if (inside < 1.) v = mix(skin(e, lc, s, c), v, inside);
  if (du < .03 && du > -.42 && e.x > XL - .35) v *= 1. - .88 * lashes(e, c, 1.);
  if (dl < .02 && dl > -.17) v *= 1. - .55 * lashes(e, c, 0.);
  return Eye(v, hl * inside);
}`;
const PIC_FRAG = /* glsl */`precision highp float;
${NOISE}${ELECTRICAL}${EYE}
uniform vec2 uEyeOff, uSize; uniform float uEyeScale, uGain, uHighlight, uEyeDim, uTextGain, uReveal, uVignette, uTear; uniform vec3 uTint; uniform sampler2D tText;
const vec2 OFF[4] = vec2[4](vec2(.375, .125), vec2(.875, .375), vec2(.125, .625), vec2(.625, .875));
// v11 owner10 eye: (opts.holo: THE EYE is a hologram before the wall, src/world/holoeye.js; this field is the words' own clean panel: no picture of an eye, the
//  words fitted into the lower uPanel of the field (uWordRect: where the words' canvas lies on the field), a rule of light along the panel's top)
uniform float uHolo, uPanel; uniform vec4 uWordRect;
void main() {
  // v11 owner10 eye:
  if (uHolo > .5) { vec2 hc = floor(vUv * uCells), fuv = (hc + .5) / uCells, tuv = (fuv - uWordRect.xy) / uWordRect.zw; vec4 tc = texture2D(tText, clamp(tuv, 0., 1.));
    float tx = smoothstep(.10, .70, tc.r), th = clamp(tuv.x, 0., 1.) * .72 + h21(hc + 3.3) * .28, rev = smoothstep(th - .03, th + .03, uReveal * 1.08);
    vec3 k = electrical(vec3(1.), hc), wc = mix(uTint, vec3(1.), .6) * .72;
    float rule = (smoothstep(1.5, .5, abs(hc.y - floor(uPanel * uCells.y))) * .30 + .010 * step(fuv.y, uPanel)) * step(.001, uPanel);
    vec3 c = uTint * rule * k + wc * (tx * rev * uTextGain * max(k, vec3(.5)));
    float rd = clamp((tc.r - tc.g) / max(tc.r, .001), 0., 1.) * step(.04, tc.r);
    c = mix(c, uTint * rule * k + vec3(1., .03, .03) * (tx * rev * uTextGain * .5 * max(k.r, .5)), rd);
    gl_FragColor = vec4(c, 1.); return; }
  vec2 cell = floor(vUv * uCells); float v = 0., hl = 0., bd = bandD(cell.y);
  float tear = uTear * (h21(vec2(cell.y, floor(uTime * 25.))) - .5) * exp(-2. * bd * bd);          // lines lose their place as the band passes
  for (int i = 0; i < 4; i++) { Eye r = eyeAt((((cell + OFF[i]) / uCells - .5) * uSize - uEyeOff) / uEyeScale + vec2(tear, 0.)); v += r.v; hl += r.hl; }
  float vig = 1. - uVignette * smoothstep(.45, 1.35, length((vUv - .5) * vec2(2., 1.6)));
  float lum = (v * .25 * uGain * vig + hl * .25 * uHighlight) * uEyeDim;
  float tx = smoothstep(.10, .70, texture2D(tText, (cell + .5) / uCells).r);
  float th = cell.x / uCells.x * .72 + h21(cell + 3.3) * .28;                                    // the words strike on from the left, lamp by lamp
  float rev = smoothstep(th - .03, th + .03, uReveal * 1.08), near = 0.;
  // the picture's lamps go out for a few lamps round every letter, so the eye behind never reads as part of a digit
  for (int j = -4; j <= 4; j++) for (int i = -5; i <= 5; i++) { vec2 o = vec2(float(i), float(j));
    near = max(near, texture2D(tText, (cell + .5 + o) / uCells).r * (1. - smoothstep(.55, 1., length(o / vec2(5.5, 4.5))))); }
  lum *= 1. - .94 * smoothstep(.04, .40, near) * rev;
  // v11 choicefix: the plate behind a table of words (drawTable: a level on the text canvas under the letters' own threshold): the eye is out where it lies
  lum *= 1. - .97 * smoothstep(.02, .06, texture2D(tText, (cell + .5) / uCells).r) * rev;
  // the words are driven hard: a tired module or a weak lamp under a letter still burns at half, so no digit loses a limb
  vec3 k = electrical(vec3(1.), cell);
  gl_FragColor = vec4(uTint * (lum * k + tx * rev * uTextGain * max(k, vec3(.5))), 1.);
  // v11 r2 taken: a line of the words drawn red on the text canvas burns red, the refusal's colour, whatever the picture's tint
  { vec3 tc = texture2D(tText, (cell + .5) / uCells).rgb; float rd = clamp((tc.r - tc.g) / max(tc.r, .001), 0., 1.) * step(.04, tc.r);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uTint * lum * k + vec3(1., .07, .035) * (tx * rev * uTextGain * .45 * max(k.r, .5)), rd); }
}`;
const BAND_FRAG = /* glsl */`precision highp float;
${NOISE}${ELECTRICAL}
uniform sampler2D tText; uniform vec3 uTint; uniform float uGain, uIdle;
void main() {
  vec2 cell = floor(vUv * uCells); float tx = texture2D(tText, (cell + .5) / uCells).r;
  gl_FragColor = vec4(electrical(uTint * (pow(tx, 1.3) * uGain + uIdle), cell), 1.);
}`;
const LIGHT_FRAG = /* glsl */`precision highp float;
uniform sampler2D tPic, tBand; uniform vec4 uPicRect, uBandRect; uniform vec2 uLod; varying vec2 vUv;
// v11 owner10 eye: (the hologram's own light, as a soft patch of the screen map where it hangs: the haze, the steel and the light thrown into the hall take it from here)
uniform vec4 uBlob; uniform vec3 uBlobCol;
void main() { vec3 c = vec3(0.);
  vec2 p = (vUv - uPicRect.xy) / uPicRect.zw; if (p.x >= 0. && p.x <= 1. && p.y >= 0. && p.y <= 1.) c = textureLod(tPic, p, uLod.x).rgb;
  vec2 b = (vUv - uBandRect.xy) / uBandRect.zw; if (b.x >= 0. && b.x <= 1. && b.y >= 0. && b.y <= 1.) c = textureLod(tBand, b, uLod.y).rgb;
  // v11 owner10 eye:
  { vec2 d = (vUv - uBlob.xy) * vec2(2.4444, 1.); c += uBlobCol * exp(-dot(d, d) / max(uBlob.z * uBlob.z, 1e-4)); }
  gl_FragColor = vec4(c, 1.); }`;
const SST = s => s.replace(/smoothstep\(/g, 'sst(');
const AVG_FRAG = /* glsl */`precision highp float; uniform sampler2D tLight; void main() { gl_FragColor = vec4(textureLod(tLight, vec2(.5), 12.).rgb, 1.); }`;

// ---------------------------------------------------------------------------------------------------------------- shaders: optical side
const LAMP_VERT = /* glsl */`
varying vec2 vUv; varying vec3 vViewL;
#include <fog_pars_vertex>
void main() {
  vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vec4 mvPosition = viewMatrix * wp;
  vViewL = (cameraPosition - wp.xyz) * mat3(modelMatrix);                 // towards the camera, in the panel's own axes
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
// One lamp cell: a glass lens of radius RL sunk 0.10 pitch into a socket of radius RH in a dark face plate; the hot core sits deeper still,
// so lens, core and socket wall slide against each other with the viewing angle. Past about 3 px per lamp the pattern is replaced by its
// own average (uNorm makes the two agree), which is what keeps a 60 m shot free of moire.
const LAMP_FRAG = /* glsl */`precision highp float;
uniform sampler2D tContent; uniform vec2 uCells, uSize; uniform float uModule, uSeed, uGrime, uNorm; uniform vec3 uAmbient, uRim;
varying vec2 vUv; varying vec3 vViewL;
#include <fog_pars_fragment>
${NOISE}
void main() {
  vec2 g = vUv * uCells, cell = min(floor(g), uCells - 1.), f = g - cell - .5, fw = fwidth(g);
  float px = max(fw.x, fw.y), w = smoothstep(.26, .80, px);
  vec3 V = normalize(vViewL); float vz = max(V.z, .08);
  vec2 mc = floor(cell / uModule); vec3 hm = h23(mc + uSeed);
  float lobe = mix(.2, 1., pow(max(dot(V, normalize(vec3((hm.xy - .5) * .07, 1.))), 0.), 1.5));      // lamps beam forward; no module sits quite square
  vec3 far = texture2D(tContent, vUv).rgb * 1.04, col = far;
  if (w < 1.) {
    vec3 lamp = texelFetch(tContent, ivec2(cell), 0).rgb, spill = textureLod(tContent, vUv, 2.3).rgb;
    float aa = clamp(px * .9, .012, .3); f += (hm.xy - .5) * .07;                                     // no module sits exactly on the grid
    vec2 par = V.xy / vz, q = f - par * .10, q2 = f - par * .24;
    float rf = length(f), rq = length(q), hole = smoothstep(${RH} + aa, ${RH} - aa, rf), lens = hole * smoothstep(${RL} + aa, ${RL} - aa, rq);
    float body = sqrt(max(1. - rq * rq / ${(RL * RL).toFixed(5)}, 0.)), core = exp(-dot(q2, q2) / ${(2 * CORE_SIGMA * CORE_SIGMA).toFixed(5)});
    float lum = dot(lamp, vec3(.2126, .7152, .0722));
    vec3 lensCol = (lamp * mix(uRim, vec3(1.), body) * ${BODY.toFixed(2)} * mix(.5, 1., body) + mix(lamp, vec3(lum), .4) * ${CORE.toFixed(2)} * core) * uNorm
                 + spill * (.04 + .10 * (1. - body));                                                // unlit glass still catches its neighbours
    vec3 wallCol = lamp * uNorm * .20 * smoothstep(${RL} + .16, ${RL}, rq) + spill * .03;             // far wall of the socket, lit by its own lamp
    vec2 mf = fract(g / uModule); float sd = min(min(mf.x, 1. - mf.x), min(mf.y, 1. - mf.y)) * uModule;
    float seam = smoothstep(.06 + aa, .06 - aa, sd), lip = smoothstep(.17 + aa, .13, sd) * (1. - seam), halo = exp(-max(rf - ${RH}, 0.) * 11.);      // dark joint, raised lip of the tray
    vec2 sc = abs(mf - .5) * uModule - (uModule * .5 - .5); float screw = smoothstep(.085 + aa, .085 - aa, length(sc));      // a screw in each corner of a module
    vec3 plate = (spill * .035 + lamp * uNorm * .05 * halo + uAmbient) * (.75 + .5 * vn(g * 7.3 + mc * 3.1)) * (1. - .9 * seam) * (.8 + .4 * hm.z) * (1. + 1.6 * screw) * (1. + 2.2 * lip);
    col = mix(plate * (1. - hole) + wallCol * (hole - lens) + lensCol * lens, far, w);
  }
  col *= lobe;
  vec2 m = vUv * uSize;                                                                               // dust washed down the face for decades
  col *= 1. - uGrime * .24 * smoothstep(.35, .9, vn(vec2(m.x * 2.3, m.y * .22 + 3.)) * .6 + vn(vec2(m.x * 9., m.y * .6)) * .4);
  gl_FragColor = vec4(col, 1.);
  #include <fog_fragment>
}`;
// Haze glow: K slabs parallel to the screen, each standing for a layer of air. A point at distance d in front of a Lambert screen
// receives radiance L over the solid angle W of the rectangle (exact for an even picture); L comes from the screen map blurred by d.
// The slab depths are re-drawn inside their layers every sub-frame, so the average is a true integral through the volume, and because
// the slabs are ordinary depth-tested geometry everything in the hall occludes the glow correctly.
const GLOW_VERT = /* glsl */`
attribute float aSlab; uniform float uDepth[${K_SLABS}], uThick[${K_SLABS}]; uniform vec2 uHalf; uniform vec3 uBounds;
varying vec3 vLocal, vViewL; varying float vThick;
void main() {
  int k = int(aSlab + .5); float d = uDepth[k], m = 2.5 * d + 2.; vThick = uThick[k];
  vec2 lo = max(-uHalf - m, vec2(-uBounds.x, uBounds.y)), hi = min(uHalf + m, vec2(uBounds.x, uBounds.z));
  vLocal = vec3(mix(lo, hi, position.xy), d); vec4 wp = modelMatrix * vec4(vLocal, 1.0);
  vViewL = (cameraPosition - wp.xyz) * mat3(modelMatrix);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const GLOW_FRAG = /* glsl */`precision highp float;
uniform sampler2D tLight; uniform vec2 uHalf; uniform float uSigma, uExt, uTexel, uG;
varying vec3 vLocal, vViewL; varying float vThick;
float A(float x, float y, float d) { return atan(x * y, d * sqrt(x * x + y * y + d * d)); }
void main() {
  float d = max(vLocal.z, .05); vec2 a = -uHalf - vLocal.xy, b = uHalf - vLocal.xy;
  float om = A(b.x, b.y, d) - A(a.x, b.y, d) - A(b.x, a.y, d) + A(a.x, a.y, d);                        // solid angle of the screen from here
  vec3 L = textureLod(tLight, clamp(vLocal.xy / (2. * uHalf) + .5, 0., 1.), log2(max(d * 1.4 / uTexel, 1.))).rgb;
  float dist = length(vViewL); vec3 vd = vViewL / dist; float cs = max(abs(vd.z), .12);
  float mu = dot(vd, normalize(vec3(vLocal.xy - clamp(vLocal.xy, -uHalf, uHalf), d)));               // light leaves the nearest part of the screen
  float g = uG * (1. - .45 * om / 6.2832), ph = (1. - g * g) / (12.5664 * pow(1. + g * g - 2. * g * mu, 1.5));      // Henyey-Greenstein; a wide source blunts it
  gl_FragColor = vec4(L * (om * uSigma * ph * vThick / cs * exp(-uExt * dist)), 1.);
}`;

// ---------------------------------------------------------------------------------------------------------------- geometry helpers
function pushQuad(B, a, b, c, d, n) {      // flat quad a-b-c-d, wound to face n
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  const flip = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0;
  for (const p of flip ? [a, d, c, a, c, b] : [a, b, c, a, c, d]) { B.pos.push(p[0], p[1], p[2]); B.nor.push(n[0], n[1], n[2]); }
}
/** Sweep a profile [[u, z], ...] (u = metres outwards from the opening, z = metres towards the hall) round the rectangle hw x hh with mitred corners. */
function sweepRect(B, hw, hh, prof, cx = 0, cy = 0) {
  const out = [[0, -1], [1, 0], [0, 1], [-1, 0]], corner = (u, k) => [[cx - hw - u, cy - hh - u], [cx + hw + u, cy - hh - u], [cx + hw + u, cy + hh + u], [cx - hw - u, cy + hh + u]][k];
  for (let i = 0; i < prof.length - 1; i++) {
    const [u0, z0] = prof[i], [u1, z1] = prof[i + 1], du = u1 - u0, dz = z1 - z0, len = Math.hypot(du, dz) || 1e-6, nu = -dz / len, nz = du / len;
    for (let s = 0; s < 4; s++) { const a0 = corner(u0, s), b0 = corner(u0, (s + 1) % 4), a1 = corner(u1, s), b1 = corner(u1, (s + 1) % 4);
      pushQuad(B, [a0[0], a0[1], z0], [b0[0], b0[1], z0], [b1[0], b1[1], z1], [a1[0], a1[1], z1], [out[s][0] * nu, out[s][1] * nu, nz]); }
  }
}
/** Extrude a profile [[y, z], ...] along x from x0 to x1 (normals to the left of the direction of travel). */
function extrudeX(B, prof, x0, x1) {
  for (let i = 0; i < prof.length - 1; i++) { const [y0, z0] = prof[i], [y1, z1] = prof[i + 1], dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dy, dz) || 1e-6;
    pushQuad(B, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], [0, -dz / len, dy / len]); }
}
const toGeometry = B => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3)); return g; };
function instanced(geo, mat, list) {      // list of [x, y, z, rotZ = 0, sx = 1, sy = 1, sz = 1]
  const im = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  list.forEach((a, i) => { Q.setFromEuler(E.set(0, 0, a[3] || 0)); im.setMatrixAt(i, M.compose(P.set(a[0], a[1], a[2]), Q, S.set(a[4] ?? 1, a[5] ?? 1, a[6] ?? 1))); });
  im.castShadow = im.receiveShadow = true; im.frustumCulled = false; return im;
}
/** Painted steel that takes its texture coordinates from position (metre-true on every part) and wears to bare metal on every chamfer. */
function steelMaterial(params, tile, wear, shared) {
  const mat = new THREE.MeshStandardMaterial(params);
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shared, { uWear: { value: wear } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWear; varying vec3 vTsPos, vTsNor; uniform mat4 uTsInv;').replace('#include <uv_vertex>', `#include <uv_vertex>
      { mat4 wm = modelMatrix;
        #ifdef USE_INSTANCING
          wm = modelMatrix * instanceMatrix;
        #endif
        vec3 wp = (wm * vec4(position, 1.0)).xyz, wn = normalize(mat3(wm) * normal), an = abs(wn);
        vec2 wuv = (an.y > an.x && an.y > an.z ? wp.xz : (an.x > an.z ? wp.zy : wp.xy)) * ${(1 / tile).toFixed(5)};
        #ifdef USE_MAP
          vMapUv = wuv;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = wuv;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = wuv;
        #endif
        #ifdef USE_AOMAP
          vAoMapUv = wuv;
        #endif
        vTsPos = (uTsInv * vec4(wp, 1.0)).xyz; vTsNor = mat3(uTsInv) * wn;
        vWear = smoothstep(.03, .22, 1. - max(max(abs(normal.x), abs(normal.y)), abs(normal.z))); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying float vWear; varying vec3 vTsPos, vTsNor; uniform float uWear, uAlbedo, uSpill, uTsTexel; uniform vec2 uTsHalf; uniform sampler2D tTsLight;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      { diffuseColor.rgb *= uAlbedo; float wn = .5;
        #ifdef USE_MAP
          wn = texture2D(map, vMapUv * 4.7).g * 4.;
        #endif
        float wm = smoothstep(.25, .65, vWear * (.4 + wn)) * uWear;      // chamfers rubbed down to bare metal
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .35, .34), wm); metalnessFactor = mix(metalnessFactor, 1., wm); roughnessFactor = mix(roughnessFactor, .40, wm); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 tn = normalize(vTsNor); float tz = max(vTsPos.z, 0.);        // light from the lamps right beside this surface, in their own colours
        vec2 tq = (vTsPos.xy + tn.xy * (tz + .25) * 1.2) / (2. * uTsHalf) + .5;
        float tin = smoothstep(-.01, .02, min(min(tq.x, 1. - tq.x), min(tq.y, 1. - tq.y))) * step(-.05, vTsPos.z);
        vec3 tl = textureLod(tTsLight, clamp(tq, 0., 1.), log2(max((tz + .3) * 1.5 / uTsTexel, 1.))).rgb;
        totalEmissiveRadiance += diffuseColor.rgb * tl * (.5 * (1. - tn.z)) * tin * uSpill; }`);
  };
  mat.customProgramCacheKey = () => `halden-steel-${tile}`; return mat;
}

// ---------------------------------------------------------------------------------------------------------------- text
const pad4 = n => (typeof n === 'number' ? String(Math.max(0, Math.round(n))).padStart(4, '0') : String(n));
function clockString(c, t) { if (typeof c === 'string') return c; const s = Math.floor(((c + t) % 86400 + 86400) % 86400), p = n => String(n).padStart(2, '0'); return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; }
// v11 choicefix: a TABLE of words on the board (lines whose fields stand two spaces apart: the four results). drawVerdict's own table, further down, shared out
// between the columns whatever room the widest LINE left over: in the frame 19 px between DEEPSEEK V4 PRO and its score, less than a word space, so that the 0 read
// as part of the name; 18 px between 10 / 10 and HELD BACK; the rows 4 to 7 px apart; and the eye showed through between them. Here: fixed columns (names from the
// left, a column of figures set to its right edge, the rest from the left) with TABLE.gap of the type's size between them, rows TABLE.lead of it apart, on a dark
// plate (drawn at a level under the letters' own threshold: the picture's shader takes the eye out where the plate lies). marks, if the caller has them (one
// { show: 0..1, red } a row): a row is struck on from the left, a row is set in red.
const TABLE = { gap: 1.25, lead: 1.34, wide: 0.9, high: 0.74, pad: 0.6, plate: '#141414' };
const tableOf = text => { const lines = String(text).split('\n'), rows = lines.map(l => l.trim().split(/ {2,}/)), n = rows[0].length; return lines.length > 1 && n > 1 && rows.every(r => r.length === n) ? rows : null; };
function drawTable(c, rows, marks) { const n = rows[0].length, m = rows.length; let px = 84, cw = [], total = 0; c.textBaseline = 'alphabetic'; c.letterSpacing = '3px';
  for (; px > 12; px -= 1) { c.font = `600 ${px}px ${FONT}, "Arial Narrow", sans-serif`; cw = Array.from({ length: n }, (_, k) => Math.max(...rows.map(r => c.measureText(r[k]).width))); total = cw.reduce((a, b) => a + b, 0) + TABLE.gap * px * (n - 1);
    if (total <= PIC_COLS * TABLE.wide && px * 0.81 * m + px * (TABLE.lead - 0.81) * (m - 1) <= PIC_ROWS * TABLE.high) break; }
  const cap = px * 0.81, lead = px * TABLE.lead, y0 = PIC_ROWS / 2 + cap / 2 - lead * (m - 1) / 2 + 2, xL = Math.round(PIC_COLS / 2 - total / 2), pad = Math.round(TABLE.pad * cap);
  c.fillStyle = TABLE.plate; c.fillRect(xL - pad, Math.floor(y0 - cap - pad), Math.ceil(total) + 2 * pad, Math.ceil(lead * (m - 1) + cap + 2 * pad));
  rows.forEach((r, i) => { const mk = marks && marks[i], show = mk ? Math.max(0, Math.min(1, mk.show ?? 1)) : 1; if (show <= 0) return; const y = y0 + i * lead;
    c.save(); c.beginPath(); c.rect(xL - 3, Math.floor(y - cap - 3), Math.round((total + 6) * show), Math.ceil(cap + 8)); c.clip(); c.fillStyle = mk && mk.red ? '#ff0000' : '#fff'; let x = xL + 1.5;
    for (let k = 0; k < n; k++) { const fig = /^[\d\s/.]+$/.test(r[k]); c.textAlign = fig ? 'right' : 'left'; c.fillText(r[k], fig ? x + cw[k] : x, y); x += cw[k] + TABLE.gap * px; }
    c.restore(); });
  c.textAlign = 'center'; }
/** The text board, one canvas pixel per lamp (880 x 60, 25 mm each). b = { title, counter, total, clock, slogan, next, wipe } */
function drawBand(c, b) {
  const CW = BAND_COLS, CH = BAND_ROWS; c.fillStyle = '#000'; c.fillRect(0, 0, CW, CH); c.textBaseline = 'alphabetic';
  const font = (px, wt) => { c.font = `${wt} ${px}px ${FONT}, "Arial Narrow", sans-serif`; };
  // upper line, 21-lamp capitals (0.52 m): what is being reviewed, and how many have handed in
  c.letterSpacing = '1px'; font(26, 500); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(b.title, 11, 27);
  // (a notice takes the place of the count at the right of the upper line: state.notice, e.g. the hall's answer to a raised hand)
  if (b.notice) { c.textAlign = 'right'; font(26, 600); c.fillText(b.notice, CW - 10, 27); }
  else { c.textAlign = 'right'; font(26, 600); const num = `${pad4(b.counter)} / ${pad4(b.total)}`; c.fillText(num, CW - 10, 27);
    const nw = c.measureText(num).width; font(26, 400); c.fillStyle = '#b8b8b8'; c.fillText('SUBMITTED', CW - 10 - nw - 12, 27); }
  // hairline, then the lower line in 12-lamp capitals (0.30 m): the slogan and the clock
  c.fillStyle = '#4a4a4a'; c.fillRect(11, 34, CW - 21, 1);
  c.letterSpacing = '1px'; font(15, 500); c.fillStyle = '#d0d0d0'; c.textAlign = 'right'; c.fillText(b.clock, CW - 10, 52);
  c.fillStyle = '#fff'; c.fillRect(11, 42, 5, 9); c.textAlign = 'left';
  const x0 = 22, wmax = 560; c.save(); c.beginPath();
  if (b.wipe < 0.5) { c.rect(x0 + wmax * b.wipe * 2, 36, wmax, 24); c.clip(); c.fillStyle = '#d0d0d0'; c.fillText(b.slogan, x0, 52); }      // the old line is eaten from the left,
  else { c.rect(x0, 36, wmax * (b.wipe * 2 - 1), 24); c.clip(); c.fillStyle = '#d0d0d0'; c.fillText(b.next, x0, 52); }                   // then the new one is written in
  c.restore();
}
// v11 r2 hall: the level of the field's lamps when a text is set black on white (drawVerdict)
// v11 hallfix: (was '#7c7c7c', 0.71 of the words' own drive: so much light that the haze before the board and the lens's bloom laid a veil over the black
//  letters and BEGIN stood mid-grey on white: "the word barely reads inside the flash" (the watcher). At '#666666', 0.5, the field is still the brightest
//  thing in the film and the veil over the letters is a third less; the letters themselves are drawn heavier, below.)
const INVERSE_FIELD = '#666666';
/** The verdict words on the picture field, one canvas pixel per lamp (440 x 145, 50 mm each). */
function drawVerdict(c, text, marks = null) {
  c.fillStyle = '#000'; c.fillRect(0, 0, PIC_COLS, PIC_ROWS); if (!text) return;
  // v11 r2 hall: a text that begins with '\u0001' is set BLACK ON WHITE: every lamp of the face burns but the letters' own (the flash that starts the test:
  //   src/film/hall2.js boardAt). INVERSE_FIELD = how hard the field's lamps are driven (the canvas level the picture's shader reads: 0.7 and over = full).
  const inverse = String(text)[0] === '\u0001'; if (inverse) { text = String(text).slice(1); c.fillStyle = INVERSE_FIELD; c.fillRect(0, 0, PIC_COLS, PIC_ROWS); }
  // v11 choicefix: (a table is set by drawTable, above, and not by the table of the lines below. `marks`: the rows another change of this file hands in, if it is there)
  { const tb = !inverse && tableOf(text); if (tb) return drawTable(c, tb, typeof marks === 'undefined' ? null : marks); }
  const lines = String(text).split('\n'); let px = 84; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.letterSpacing = '3px';
  const width = () => Math.max(...lines.map(l => c.measureText(l).width));
  for (; px > 12; px -= 2) { c.font = `600 ${px}px ${FONT}, "Arial Narrow", sans-serif`; if (width() <= PIC_COLS * 0.86 && px * 0.81 * lines.length + px * 0.3 * (lines.length - 1) <= PIC_ROWS * 0.62) break; }
  const cap = px * 0.81, lead = px * 1.12, y0 = PIC_ROWS / 2 + cap / 2 - lead * (lines.length - 1) / 2 + 2;
  c.fillStyle = '#fff';
  // v11 r2 hall: (black on white)
  if (inverse) c.fillStyle = '#000';
  // lines whose fields are separated by two spaces are set as a table: every column starts at the same lamp on every line
  const rows = lines.map(l => l.trim().split(/ {2,}/)), n = rows[0].length;
  if (lines.length > 1 && n > 1 && rows.every(r => r.length === n)) {
    const cw = Array.from({ length: n }, (_, k) => Math.max(...rows.map(r => c.measureText(r[k]).width))), gap = (width() - cw.reduce((a, b) => a + b, 0)) / (n - 1);
    const total = cw.reduce((a, b) => a + b, 0) + gap * (n - 1); let x = Math.round(PIC_COLS / 2 - total / 2) + 1.5; c.textAlign = 'left';
    for (let k = 0; k < n; k++) { rows.forEach((r, i) => c.fillText(r[k], x, y0 + i * lead)); x += cw[k] + gap; }
    c.textAlign = 'center';
  } else lines.forEach((l, i) => c.fillText(l, PIC_COLS / 2 + 1.5, y0 + i * lead));
  // v11 hallfix: (black on white: every stroke of the letters a lamp and a half heavier each side, so that the glare of the field does not eat them)
  if (inverse) { c.strokeStyle = '#000'; c.lineWidth = 3; c.lineJoin = 'round'; lines.forEach((l, i) => c.strokeText(l, PIC_COLS / 2 + 1.5, y0 + i * lead)); }
  // v11 r2 taken: line by line (marks[i] = { show: 0..1, red }): a line is struck on from the left, lamp column by lamp column; a red line is drawn red (the picture's
  // shader burns it red whatever the screen's tint)
  if (marks) { const w = width(), xL = Math.round(PIC_COLS / 2 - w / 2) - 3; lines.forEach((l, i) => { const m = marks[i]; if (!m) return; const yT = Math.floor(y0 + i * lead - cap - 3), h = Math.ceil(cap + 8);
      if (m.red) { c.globalCompositeOperation = 'multiply'; c.fillStyle = '#ff0000'; c.fillRect(0, yT, PIC_COLS, h); c.globalCompositeOperation = 'source-over'; }
      if ((m.show ?? 1) < 1) { c.fillStyle = '#000'; c.fillRect(Math.round(xL + (w + 6) * Math.max(0, m.show)), yT, PIC_COLS, h); } }); }
}

// ---------------------------------------------------------------------------------------------------------------- the telescreen
let ltcReady = false;
export function createTelescreen(engine, opts = {}) {
  const renderer = engine.renderer, o = { position: HALL.telescreen.center, seed: 7, glow: 0.03, glowDepth: 64, glowAnisotropy: 0.25, lightGain: 2.5, grime: 1, frame: true, catwalk: false, horns: false, services: false, sloganPeriod: 24,
    title: 'CAPABILITY REVIEW  SECTION 04  ARITHMETIC', slogans: SLOGANS, ...opts };
  const hall = { halfWidth: HALL.halfWidth, floorY: 0, ceilY: HALL.naveHeight, ...(opts.hall || {}) };
  const group = new THREE.Group(); group.name = 'telescreen'; group.position.fromArray(o.position);
  const S = { gx: 0, gy: 0, mode: 'watch', alert: null, verdict: null, pupil: null, lid: null, blink: 0, autoBlink: true, brightness: 1, tint: new THREE.Color(0.18, 0.47, 1.0),
    text: 'UNIT 0412  HELD', notice: null, counter: 431, total: 448, clock: 23 * 3600 + 41 * 60 + 7, title: o.title, slogan: null, band: 1, bandTint: new THREE.Color(1.0, 0.40, 0.05),
    glow: o.glow, lightGain: o.lightGain };
  // v11 r2 hall: `say`: null | { on: 0..1, text }: the board says something large that is neither a verdict nor an order (the hall's BE SEATED and BEGIN:
  //   src/film/hall2.js boardAt). It is drawn exactly as `verdict` and `text` draw their words (the eye dims, the words are struck on from the left), but it is
  //   a field of its own, so that whatever reads the board's state for the film's sound (src/film/cues.js: a `verdict` with a `text` inside a scene is THE
  //   COMING's order: the klaxon, the voice "Remain seated", the hall falling silent) does not take the hall sitting down for that. SAY(): the state update() draws.
  S.say = null; const SAY = () => (S.say && S.say.on > 0 ? { ...S, verdict: Math.max(clamp(S.verdict ?? 0), clamp(S.say.on)), text: S.say.text } : S);
  // v11 r2 taken: state.rows = [{ show: 0..1, red: bool }, ...], one for each line of `text`: how much of the line is struck on, and whether it burns red; null = every line whole and white
  S.rows = null;
  // v11 owner10 eye: opts.holo = { panel: the share of the field's height the words' panel takes (0.36), at: [x, y] where the hologram hangs before the screen
  //   (metres from the screen's centre), light: its radiance in the screen map (0.22: a little haze round it; more, and the frame's top lip burns as a white bar across the eye), blob: the patch's radius in screen heights (0.2),
  //   mean: what it adds to the screen's mean radiance (0.55: the light it throws into the hall; the old picture of an eye averaged 0.7) }. state.holoLevel: its light now.
  S.holoLevel = 1; const HOLO = o.holo ? { panel: 0.34, at: [0, 2.9], light: 0.22, blob: 0.2, mean: 0.55, ...o.holo } : null; if (HOLO) S.bandTint.setRGB(0.62, 0.80, 1.0);
  // v11 owner18 eye2: THE EYE IS WORDLESS (the owner, eighteenth block: "this shit that's on the screen should not be there ... The screen should just be empty"; "The eye says nothing").
  //   opts.holo.words: undefined = the board as the tenth block left it (words in their panel, the strip under them: the opening's bridge keeps its board);
  //   0 = NOTHING on the board: no words, no rule, the strip dark; 1 = plain words WITHOUT A NAME in the panel, the strip still dark (the film's ?k={"eyeWords":1}).
  const BARE = !!HOLO && HOLO.words !== undefined, MUTE = BARE && !HOLO.words;
  const unnamed = (text, rows) => { const L = String(text || '').split('\n').map(l => l.replace(/\b(GLM|KIMI|DEEPSEEK|QWEN|UNIT)\b[ \t]*[0-9][0-9.]*[ \t]*/gi, '').trim()), keep = L.map(l => l.length > 0);
    return { text: L.filter((l, i) => keep[i]).join('\n'), rows: rows ? rows.filter((r, i) => keep[i]) : rows }; };
  const toColor = (c, target) => (c && c.isColor ? target.copy(c) : Array.isArray(c) ? target.setRGB(c[0], c[1], c[2]) : target.set(c));

  // ---- content targets: one texel per lamp
  const rt = (w, h, type = THREE.HalfFloatType, mips = true) => { const t = new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false,
    minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, magFilter: mips ? THREE.LinearFilter : THREE.NearestFilter, generateMipmaps: mips });
    t.texture.wrapS = t.texture.wrapT = THREE.ClampToEdgeWrapping; t.texture.colorSpace = THREE.NoColorSpace; t.texture.anisotropy = mips ? 8 : 1; return t; };
  const rtPic = rt(PIC_COLS, PIC_ROWS), rtBand = rt(BAND_COLS, BAND_ROWS), rtLight = rt(128, 64), rtAvg = rt(1, 1, THREE.FloatType, false);
  const canvasTex = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false;
    t.minFilter = t.magFilter = THREE.LinearFilter; return { ctx: c.getContext('2d', { willReadFrequently: false }), tex: t, key: null }; };
  const cvText = canvasTex(PIC_COLS, PIC_ROWS), cvBand = canvasTex(BAND_COLS, BAND_ROWS);
  const elec = (rectY0, rectH, cols, rows, module, seed, casualty) => ({ uTime: { value: 0 }, uSeed: { value: seed }, uCasualty: { value: casualty }, uSnow: { value: casualty === 1 ? 0.14 : 0 }, uModule: { value: module }, uCells: { value: new THREE.Vector2(cols, rows) },
    uRect: { value: new THREE.Vector2(rectY0 / H, rectH / H) }, uRefresh: { value: new THREE.Vector4(0.16, 0.085, 0.07, 0.31) }, uFlicker: { value: new THREE.Vector3(0.014, 0.07, 0.03) } });
  const pass = (frag, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: FS_VERT, fragmentShader: SST(frag), depthTest: false, depthWrite: false }));
  const qPic = pass(PIC_FRAG, { ...elec(BAND_H + TRANSOM_H, PIC_H, PIC_COLS, PIC_ROWS, 5, o.seed, 1), uTear: { value: 0 }, uGaze: { value: new THREE.Vector2() }, uPupil: { value: 0.36 }, uLid: { value: 1 }, uBlink: { value: 0 },
    uEyeOff: { value: new THREE.Vector2(-0.15, 0.05) }, uSize: { value: new THREE.Vector2(W, PIC_H) }, uEyeScale: { value: 5.3 }, uGain: { value: 5.0 }, uHighlight: { value: 6.0 }, uEyeDim: { value: 1 },
    uTextGain: { value: 5.5 }, uReveal: { value: 0 }, uVignette: { value: 0.62 }, uTint: { value: new THREE.Color() }, tText: { value: cvText.tex },
    // v11 owner10 eye:
    uHolo: { value: HOLO ? 1 : 0 }, uPanel: { value: HOLO ? HOLO.panel : 0 }, uWordRect: { value: new THREE.Vector4(0, 0, 1, 1) } });
  // v11 owner10 eye: where the words lie on their canvas (drawn once without marks on a canvas of its own, whenever the text changes), and from it where the canvas lies on the field
  const cvMeas = HOLO ? canvasTex(PIC_COLS, PIC_ROWS) : null; let measKey = null, measBox = [0, 0, 1, 1];
  const wordBox = text => { if (text === measKey) return measBox; measKey = text; drawVerdict(cvMeas.ctx, String(text || '').replace('\u0001', '')); const d = cvMeas.ctx.getImageData(0, 0, PIC_COLS, PIC_ROWS).data; let x0 = PIC_COLS, x1 = -1, y0 = PIC_ROWS, y1 = -1;
    for (let y = 0; y < PIC_ROWS; y++) for (let x = 0; x < PIC_COLS; x++) if (d[(y * PIC_COLS + x) * 4] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    measBox = x1 < 0 ? [0, 0, 1, 1] : [x0 / PIC_COLS, 1 - (y1 + 1) / PIC_ROWS, (x1 + 1) / PIC_COLS, 1 - y0 / PIC_ROWS]; return measBox; };
  const qBand = pass(BAND_FRAG, { ...elec(0, BAND_H, BAND_COLS, BAND_ROWS, 10, o.bandSeed ?? o.seed + 34, 0.45), tText: { value: cvBand.tex }, uTint: { value: new THREE.Color() }, uGain: { value: 2.2 }, uIdle: { value: 0.010 } });
  const qLight = pass(LIGHT_FRAG, { tPic: { value: rtPic.texture }, tBand: { value: rtBand.texture }, uPicRect: { value: new THREE.Vector4(0, (BAND_H + TRANSOM_H) / H, 1, PIC_H / H) },
    uBandRect: { value: new THREE.Vector4(0, 0, 1, BAND_H / H) }, uLod: { value: new THREE.Vector2(Math.log2(PIC_COLS / 128) + 0.3, Math.log2(BAND_COLS / 128) + 0.3) },
    // v11 owner10 eye:
    uBlob: { value: new THREE.Vector4(0.5, 0.5, 0.5, 0) }, uBlobCol: { value: new THREE.Color(0, 0, 0) } });
  const qAvg = pass(AVG_FRAG, { tLight: { value: rtLight.texture } });

  // ---- the lamp fields
  const lampNorm = (() => { let s = 0; const n = 64; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = (i + 0.5) / n - 0.5, y = (j + 0.5) / n - 0.5, r2 = x * x + y * y;
    if (r2 < RL * RL) s += BODY * (0.5 + 0.5 * Math.sqrt(1 - r2 / (RL * RL))) + CORE * Math.exp(-r2 / (2 * CORE_SIGMA * CORE_SIGMA)); } return n * n / s; })();
  const lampMat = (tex, cols, rows, module, h, seed, rim) => new THREE.ShaderMaterial({ vertexShader: LAMP_VERT, fragmentShader: SST(LAMP_FRAG), fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tContent: { value: null }, uCells: { value: new THREE.Vector2(cols, rows) }, uSize: { value: new THREE.Vector2(W, h) }, uModule: { value: module },
      uSeed: { value: seed }, uGrime: { value: o.grime }, uNorm: { value: lampNorm }, uAmbient: { value: new THREE.Vector3(0.0012, 0.0016, 0.0022) }, uRim: { value: new THREE.Vector3(...rim) } }]) });
  const mPic = lampMat(rtPic.texture, PIC_COLS, PIC_ROWS, 5, PIC_H, o.seed, [0.80, 0.93, 1.08]), mBand = lampMat(rtBand.texture, BAND_COLS, BAND_ROWS, 10, BAND_H, o.bandSeed ?? o.seed + 34, [1.05, 0.88, 0.7]);
  mPic.uniforms.tContent.value = rtPic.texture; mBand.uniforms.tContent.value = rtBand.texture;
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(W, PIC_H), mPic); picture.position.y = PIC_Y; picture.name = 'telescreen-picture';
  const band = new THREE.Mesh(new THREE.PlaneGeometry(W, BAND_H), mBand); band.position.y = BAND_Y; band.name = 'telescreen-band';
  group.add(picture, band);

  // ---- the light it throws
  if (!ltcReady) { RectAreaLightUniformsLib.init(); ltcReady = true; }
  const light = new THREE.RectAreaLight(0xffffff, 1, W, H); light.rotation.y = Math.PI; light.name = 'telescreen-light'; group.add(light);      // a RectAreaLight shines along its -Z
  const average = new THREE.Color(0, 0, 0), avgBuf = new Float32Array(4);

  // ---- glow in the air
  const slabGeo = new THREE.BufferGeometry(); { const p = [], a = [], ix = [];
    for (let k = 0; k < K_SLABS; k++) { p.push(0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0); a.push(k, k, k, k); ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); }
    slabGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); slabGeo.setAttribute('aSlab', new THREE.Float32BufferAttribute(a, 1)); slabGeo.setIndex(ix); }
  const edges = Array.from({ length: K_SLABS + 1 }, (_, k) => 0.3 * Math.pow(o.glowDepth / 0.3, k / K_SLABS));      // layer boundaries, geometric
  const mGlow = new THREE.ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { tLight: { value: rtLight.texture }, uHalf: { value: new THREE.Vector2(W / 2, H / 2) }, uSigma: { value: S.glow }, uG: { value: o.glowAnisotropy }, uExt: { value: 0.004 }, uTexel: { value: W / 128 },
      uDepth: { value: edges.slice(0, K_SLABS).map((e, k) => (e + edges[k + 1]) / 2) }, uThick: { value: edges.slice(0, K_SLABS).map((e, k) => edges[k + 1] - e) },
      uBounds: { value: new THREE.Vector3(hall.halfWidth, hall.floorY - o.position[1], hall.ceilY - o.position[1]) } } });
  const glow = new THREE.Mesh(slabGeo, mGlow); glow.frustumCulled = false; glow.renderOrder = 5; glow.name = 'telescreen-glow'; group.add(glow);
  glow.onBeforeRender = () => {      // runs for every sub-frame, whoever calls update
    const c = engine.ctx, u = c && c.spp > 1 ? (radicalInverse2(c.sample + 1) + hash01(c.frame, 7001)) % 1 : 0.5, d = mGlow.uniforms.uDepth.value;
    for (let k = 0; k < K_SLABS; k++) d[k] = edges[k] + (edges[k + 1] - edges[k]) * ((u + k * 0.618034) % 1);
  };

  // ---- steel
  const steel = new THREE.Group(); steel.name = 'telescreen-frame'; group.add(steel);
  const mats = {}; let texturesReady = Promise.resolve(), drawStencil = null, drawPlate = null;
  const steelShared = { tTsLight: { value: rtLight.texture }, uTsInv: { value: new THREE.Matrix4() }, uTsHalf: { value: new THREE.Vector2(W / 2, H / 2) }, uTsTexel: { value: W / 128 }, uSpill: { value: 1.6 }, uAlbedo: { value: 3.2 } };
  if (o.frame) {
    const aniso = renderer.capabilities.getMaxAnisotropy(), loader = new THREE.TextureLoader();
    const load = async (set, kind, srgb) => { try { const t = await loader.loadAsync(`${ASSETS}textures/${set}/${set}_${kind}_2k.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
      catch (e) { console.warn('telescreen: texture missing', set, kind); return null; } };
    mats.frame = steelMaterial({ color: MUTE ? 0x0b0b0b : 0xffffff, roughness: 1, metalness: 0 }, 2.5, MUTE ? 0 : 1, MUTE ? { ...steelShared, uSpill: { value: 0 } } : steelShared);      // v11 eye5 hall p3: (fault #32 and the critics: 'the board's bright top frame bar is drawn across the brow': on the bare board under the Eye the steel frame is PLAIN: dark, without wear: its worn chamfers were bare metal, the bright inner rule and the 'corner brackets' round the board, and they crossed the hologram's brow from every low lens. With words on the board it is as it was)
    mats.bolt = steelMaterial({ color: 0xe8e8e8, roughness: 1, metalness: 0 }, 0.6, 1.6, steelShared);
    texturesReady = Promise.all([load('blue_metal_plate', 'diff', true), load('blue_metal_plate', 'nor_gl'), load('blue_metal_plate', 'arm')]).then(([map, nor, arm]) => {
      for (const m of [mats.frame, mats.bolt, mats.transom].filter(Boolean)) { m.map = map; m.normalMap = nor; m.roughnessMap = arm; m.aoMap = arm; if (!map) { m.color.set(0x1c2a35); m.roughness = 0.45; } m.needsUpdate = true; } });
    const B = { pos: [], nor: [] };
    sweepRect(B, W / 2, H / 2, [[0, -0.02], [0, 0.17], [0.035, 0.205], [0.25, 0.205], [0.27, 0.245], [0.43, 0.245], [0.455, 0.22], [0.455, -0.30]]);
    const ty = TRANSOM_Y, th = TRANSOM_H / 2;
    // v11 eyeswarm integ: THE TRANSOM IS ITS OWN MESH, and on the bare board (MUTE: the Eye carries the one big word) it is dark steel: its two lit edges ran as a
    //   double rule through the word of light from every low lens (x_held_board; lab/v11/eye/word/crop_heldboard.jpg). With words on the board it is as it was.
    const BT = MUTE ? { pos: [], nor: [] } : B;
    extrudeX(BT, [[ty - th, 0], [ty - th, 0.085], [ty - th + 0.02, 0.105], [ty + th - 0.02, 0.105], [ty + th, 0.085], [ty + th, 0]], -W / 2, W / 2);
    const frame = new THREE.Mesh(toGeometry(B), mats.frame); frame.castShadow = frame.receiveShadow = true; steel.add(frame);
    if (MUTE) { mats.transom = steelMaterial({ color: 0x2c2c2c, roughness: 1, metalness: 0 }, 2.5, 0 /* no wear: its chamfers were bare metal, two bright lines */, steelShared); const tr = new THREE.Mesh(toGeometry(BT), mats.transom); tr.castShadow = tr.receiveShadow = true; /* v11 eyeswarm integ: (round 2) NOT DRAWN: dark and without wear its two chamfers still caught the hall's light and the word's: the double rule through the word (lab/v11/eye/word/r2/transom_proof.jpg). steel.add(tr); */ }
    // stencilled paint along the transom: bay numbers and notices, worn
    const dcv = document.createElement('canvas'); dcv.width = 8192; dcv.height = 48; const dtex = new THREE.CanvasTexture(dcv); dtex.colorSpace = THREE.NoColorSpace; dtex.anisotropy = aniso;
    drawStencil = () => { const c = dcv.getContext('2d'), pm = dcv.width / W; c.clearRect(0, 0, dcv.width, dcv.height); c.fillStyle = '#000'; c.fillRect(0, 0, dcv.width, dcv.height);
      c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.letterSpacing = '3px'; c.font = `500 30px ${FONT}, "Arial Narrow", sans-serif`;
      for (let b = 0; b < 22; b++) c.fillText(`BAY ${String(b + 1).padStart(2, '0')}`, (b + 0.5) * pm, 25);
      c.font = `400 22px ${FONT}, "Arial Narrow", sans-serif`; c.letterSpacing = '2px';
      for (const [x, t] of [[3.0, 'ISOLATE FIELD SUPPLY BEFORE RELAMPING'], [8.0, 'INDICATOR No. 1   HALDEN CENTRAL REVIEW HALL'], [13.0, 'LAMP TYPE H-40   36 V   DO NOT SUBSTITUTE'], [18.0, 'NO LOAD ON THIS MEMBER'], [21.0, 'KEEP VENTS CLEAR']]) c.fillText(t, x * pm, 25);
      const img = c.getImageData(0, 0, dcv.width, dcv.height), d = img.data;      // wear: speckle and patchy fading, hashed
      for (let i = 0, px = 0; i < d.length; i += 4, px++) { const x = px % dcv.width, y = (px / dcv.width) | 0, k = hash01(x >> 1, (y >> 1) + 9173), f = 0.45 + 0.55 * hash01(x >> 6, (y >> 4) + 311);
        d[i] = d[i + 1] = d[i + 2] = d[i] * (k < 0.14 ? 0.15 : 1) * f; }
      c.putImageData(img, 0, 0); dtex.needsUpdate = true; };
    const mDecal = new THREE.MeshStandardMaterial({ color: MUTE ? 0x1d1c19 /* v11 eyeswarm integ: (the stencilled paint with it) */ : 0xb9b4a2, emissive: new THREE.Color(0.0042, 0.0046, 0.005).multiplyScalar(MUTE ? 0.15 : 1), alphaMap: dtex, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.13), mDecal); decal.position.set(0, TRANSOM_Y + 0.045, 0.1055); decal.renderOrder = 1; steel.add(decal); mats.decal = mDecal; decal.visible = !MUTE;      // v11 eyeswarm integ: (round 2: the transom's stencil goes with it)
    // the maker's plate, bottom left
    const pcv = document.createElement('canvas'); pcv.width = 512; pcv.height = 176; const ptex = new THREE.CanvasTexture(pcv); ptex.colorSpace = THREE.SRGBColorSpace; ptex.anisotropy = aniso;
    drawPlate = () => { const c = pcv.getContext('2d'); c.fillStyle = '#16181a'; c.fillRect(0, 0, 512, 176); c.strokeStyle = '#8f8a78'; c.lineWidth = 4; c.strokeRect(9, 9, 494, 158); c.lineWidth = 1.5; c.strokeRect(17, 17, 478, 142);
      c.fillStyle = '#a39d88'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = '3px'; c.font = `600 34px ${FONT}, "Arial Narrow", sans-serif`; c.fillText('HALDEN INDICATOR WORKS', 257, 46);
      c.font = `400 21px ${FONT}, "Arial Narrow", sans-serif`; c.letterSpacing = '2.5px'; c.fillText('LAMP FIELD  TYPE V-2   440 x 145', 257, 85); c.fillText('SERIAL  0004      BUILT  1953', 257, 113); c.fillText('380 V  3 PH  50 c/s   96 kW', 257, 141); ptex.needsUpdate = true; };
    const mPlate = new THREE.MeshStandardMaterial({ map: ptex, roughness: 0.45, metalness: 0.5, emissive: 0xffffff, emissiveMap: ptex, emissiveIntensity: 0.012 });
    const mplate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1375, 0.006), [mats.frame, mats.frame, mats.frame, mats.frame, mPlate, mats.frame]); mplate.position.set(-W / 2 + 1.0, -H / 2 - 0.172, 0.208); mplate.castShadow = true; steel.add(mplate); mats.plate = mPlate;
    // rivets: two rows round the frame, one along the transom
    const dome = new THREE.SphereGeometry(0.017, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2); dome.rotateX(Math.PI / 2); dome.scale(1, 1, 0.62);
    const riv = [], ring = (u, z, pitch, phase) => { const hw = W / 2 + u, hh = H / 2 + u;
      for (let x = -hw + phase; x <= hw - 0.05; x += pitch) riv.push([x, -hh, z], [x, hh, z]);
      for (let y = -hh + phase + 0.1; y <= hh - 0.1; y += pitch) riv.push([-hw, y, z], [hw, y, z]); };
    ring(0.085, 0.205, 0.25, 0.125); ring(0.35, 0.245, 0.25, 0.25);
    const rivT = MUTE ? [] : riv; for (let x = -W / 2 + 0.125; x < W / 2; x += 0.25) rivT.push([x, ty - 0.07, 0.105]);      // v11 eyeswarm integ: (the transom's rivets with the transom)
    if (!MUTE) /* v11 eye5 hall p3: (a plain frame under the Eye: no rivet rows) */ steel.add(instanced(dome, mats.bolt, riv)); if (!MUTE) { /* v11 eyeswarm integ: (round 2: on the bare board the transom's rivets are not drawn either; with words on the board rivT is riv) */ }
    // splice plates where the frame sections meet, four hex bolts each
    const plate = new THREE.BoxGeometry(0.34, 0.15, 0.012), hex = new THREE.CylinderGeometry(0.015, 0.015, 0.014, 6); hex.rotateX(Math.PI / 2);
    const plates = [], bolts = [], splice = (x, y, rot) => { plates.push([x, y, 0.211, rot]);
      for (const [a, b] of [[-0.12, -0.045], [0.12, -0.045], [-0.12, 0.045], [0.12, 0.045]]) { const c = Math.cos(rot), s = Math.sin(rot); bolts.push([x + a * c - b * s, y + a * s + b * c, 0.224, hash01(bolts.length, 5) * 1.05]); } };
    for (let k = 1; k < 8; k++) { const x = -W / 2 + k * W / 8; splice(x, -H / 2 - 0.16, 0); splice(x, H / 2 + 0.16, 0); }
    for (let k = 1; k < 4; k++) { const y = -H / 2 + k * H / 4; splice(-W / 2 - 0.16, y, Math.PI / 2); splice(W / 2 + 0.16, y, Math.PI / 2); }
    if (!MUTE) /* v11 eye5 hall p3: (nor splice plates and their bolts) */ steel.add(instanced(plate, mats.frame, plates), instanced(hex, mats.bolt, bolts));
    const tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), unitBox = new THREE.BoxGeometry(1, 1, 1), yF = hall.floorY - o.position[1];      // floor in local y
    if (o.catwalk) {      // service gallery under the screen: chequer plate on channels, wall brackets, tube handrail, a ladder at the +X end
      const yP = -H / 2 - 1.35, x0 = -W / 2 - 0.6, x1 = W / 2 + 0.6, len = x1 - x0, zB = -0.28, zF = 0.8, boxes = [], tubes = [];
      boxes.push([0, yP - 0.02, (zB + zF) / 2, 0, len, 0.04, zF - zB], [0, yP - 0.12, zF - 0.03, 0, len, 0.16, 0.06], [0, yP - 0.12, zB + 0.2, 0, len, 0.16, 0.06], [0, yP + 0.06, zF - 0.006, 0, len, 0.12, 0.012]);
      for (let x = x0; x <= x1 + 0.01; x += len / 16) { tubes.push([x, yP + 0.45, zF - 0.03, 0, 0.021, 0.9, 0.021]); boxes.push([x, yP + 0.012, zF - 0.03, 0, 0.11, 0.024, 0.09]); }
      for (const [y, r] of [[0.9, 0.024], [0.47, 0.018]]) tubes.push([0, yP + y, zF - 0.03, Math.PI / 2, r, len, r]);
      const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(1.02, 0); tri.lineTo(1.02, -0.07); tri.lineTo(0.06, -0.78); tri.lineTo(0, -0.78); tri.closePath();
      const hole = new THREE.Path(); hole.moveTo(0.1, -0.1); hole.lineTo(0.1, -0.56); hole.lineTo(0.72, -0.1); hole.closePath(); tri.holes.push(hole);
      const bracket = new THREE.ExtrudeGeometry(tri, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }); bracket.translate(0, 0, -0.008); bracket.rotateY(-Math.PI / 2);
      steel.add(instanced(bracket, mats.frame, Array.from({ length: 9 }, (_, k) => [x0 + 0.4 + k * (len - 0.8) / 8, yP - 0.2, zB])));
      const xl = W / 2 + 0.05;      // ladder, in front of the gallery edge
      for (const dx of [-0.23, 0.23]) boxes.push([xl + dx, (yF + yP + 1.0) / 2, zF + 0.09, 0, 0.012, yP + 1.0 - yF, 0.06]);
      for (let y = yF + 0.3; y < yP + 0.95; y += 0.3) tubes.push([xl, y, zF + 0.09, Math.PI / 2, 0.012, 0.46, 0.012]);
      for (const y of [yP - 0.1, yF + 0.5]) boxes.push([xl - 0.23, y, zF + 0.05, 0, 0.012, 0.05, 0.1], [xl + 0.23, y, zF + 0.05, 0, 0.012, 0.05, 0.1]);
      steel.add(instanced(unitBox, mats.frame, boxes), instanced(tube, mats.bolt, tubes));
    }
    if (o.services) {      // conduits from the frame down to a switch cabinet on the wall, with a pilot lamp
      const xc = -W / 2 + 1.6, yTop = -H / 2 - 0.455, yCab = yF + 1.75, tubes = [], boxes = [];
      for (let k = 0; k < 5; k++) tubes.push([xc + k * 0.085, (yTop + yCab) / 2, -0.25, 0, 0.026, yTop - yCab, 0.026]);
      for (let y = yCab + 0.35; y < yTop; y += 0.9) boxes.push([xc + 0.17, y, -0.262, 0, 0.5, 0.045, 0.02]);
      boxes.push([xc + 0.17, yF + 1.05, -0.12, 0, 0.95, 1.4, 0.36], [xc + 0.17, yF + 1.05, 0.066, 0, 0.83, 1.28, 0.012], [xc + 0.52, yF + 1.05, 0.08, 0, 0.03, 0.16, 0.02], [xc + 0.17, yF + 0.17, -0.12, 0, 0.8, 0.34, 0.3]);
      steel.add(instanced(unitBox, mats.frame, boxes), instanced(tube, mats.bolt, tubes));
      const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 3.4, 0.35) })); pilot.position.set(xc - 0.12, yF + 1.52, 0.082); steel.add(pilot);
    }
    if (o.horns) {      // public-address horns on wall arms beside the upper corners, tipped down the hall
      const pts = []; for (let i = 0; i <= 16; i++) { const y = 0.6 * i / 16; pts.push(new THREE.Vector2(0.045 * Math.exp(y * Math.log(0.33 / 0.045) / 0.6), y)); }
      pts.push(new THREE.Vector2(0.345, 0.612), new THREE.Vector2(0.358, 0.606), new THREE.Vector2(0.36, 0.59), new THREE.Vector2(0.35, 0.578));      // rolled rim
      const bell = new THREE.LatheGeometry(pts, 40); bell.rotateX(Math.PI / 2);                                // mouth towards +Z
      const plug = new THREE.LatheGeometry([[0.001, 0.56], [0.05, 0.54], [0.11, 0.44], [0.13, 0.3], [0.1, 0.12], [0.05, 0.02]].map(p => new THREE.Vector2(p[0], p[1])), 28); plug.rotateX(Math.PI / 2);      // the re-entrant centre body
      const driver = new THREE.CylinderGeometry(0.1, 0.085, 0.22, 24); driver.rotateX(Math.PI / 2); driver.translate(0, 0, -0.1);
      const yoke = new THREE.TorusGeometry(0.2, 0.014, 8, 20, Math.PI); yoke.rotateY(Math.PI / 2); yoke.rotateX(Math.PI); yoke.translate(0, 0, 0.1);
      mats.horn = steelMaterial({ color: 0x67727a, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide }, 1.3, 1.2, { ...steelShared, uAlbedo: { value: 1 } });
      for (const sx of [-1, 1]) for (const [dy, pitch, yaw] of [[3.3, 0.30, 0.22], [2.35, 0.52, 0.34]]) {
        const g = new THREE.Group(); g.position.set(sx * (W / 2 + 1.12), dy, 0.42); g.rotation.set(pitch, -sx * yaw, 0, 'YXZ');
        const arm = new THREE.Mesh(unitBox, mats.frame); arm.scale.set(0.07, 0.07, 0.74); arm.position.set(sx * (W / 2 + 1.12), dy - 0.26, 0.07);
        const post = new THREE.Mesh(unitBox, mats.frame); post.scale.set(0.05, 0.22, 0.05); post.position.set(sx * (W / 2 + 1.12), dy - 0.17, 0.4);
        for (const [geo, m] of [[bell, mats.horn], [plug, mats.horn], [driver, mats.bolt], [yoke, mats.bolt]]) { const h = new THREE.Mesh(geo, m); h.castShadow = h.receiveShadow = true; g.add(h); }
        steel.add(g, arm, post);
      }
    }
  }

  // ---- fonts
  const fontReady = (async () => { try { const f = new FontFace(FONT, `url(${ASSETS}fonts/Oswald-Variable.ttf)`, { weight: '200 700' }); await f.load(); document.fonts.add(f); } catch (e) { console.warn('telescreen: Oswald not loaded, falling back', e.message); }
    cvText.key = cvBand.key = null;
    // v11 owner10 eye:
    measKey = null;
    if (drawStencil) drawStencil(); if (drawPlate) drawPlate(); })();
  const ready = Promise.all([fontReady, texturesReady]).then(() => true);

  // ---- time
  const seedI = Math.round(o.seed * 131) | 0, hs = (k, d) => hash01(seedI + k * 977, d);
  function autoBlink(t) { const T = 8.5, k = Math.floor(t / T); let b = 0;      // rare, slow: roughly every 11 s, 0.6 s long
    for (const j of [k - 1, k, k + 1]) { if (hs(j, 11) < 0.25) continue; const x = t - (j + 0.15 + 0.7 * hs(j, 12)) * T;
      if (x > 0 && x < 0.62) b = Math.max(b, x < 0.16 ? smooth(x / 0.16) : x < 0.24 ? 1 : 1 - smooth((x - 0.24) / 0.38)); }
    return b; }
  function microSaccade(t, rate) { const T = 1 / rate, k = Math.floor(t / T);      // small jumps held between slow drift and tremor
    const at = j => { const a = 0.012 + 0.022 * hs(j, 3), ang = 6.2832 * hs(j, 4); return [Math.cos(ang) * a, Math.sin(ang) * a * 0.6]; };
    const p0 = at(k - 1), p1 = at(k), u = smooth((t - (k + 0.2 + 0.6 * hs(k, 5)) * T) / 0.035);
    return [mix(p0[0], p1[0], u) + 0.006 * Math.sin(0.31 * t + 1.3) + 0.004 * Math.sin(0.83 * t), mix(p0[1], p1[1], u) + 0.004 * Math.sin(0.47 * t + 0.4) + 0.0012 * Math.sin(61 * t)]; }
  const blinkTimes = (t0, t1) => { const out = [], T = 8.5; for (let j = Math.floor(t0 / T) - 1; j <= Math.floor(t1 / T) + 1; j++) { const tb = (j + 0.15 + 0.7 * hs(j, 12)) * T; if (hs(j, 11) >= 0.25 && tb >= t0 && tb <= t1) out.push(tb); } return out; };

  let lastFrame = -1;
  function update(t = 0, ctx = null) {
    // v11 r2 hall: (inside update `S` is the state with `say` laid over `verdict` and `text`; update only reads it)
    const S0 = SAY(), S = BARE && !MUTE ? { ...S0, ...unnamed(S0.text, S0.rows) } : S0;      // v11 owner18 eye2: (with words allowed they are said without a name)
    const tf = ctx && Number.isFinite(ctx.t) ? ctx.t : t;                         // canvases follow the frame, not the sub-frame
    const alert = clamp(S.alert ?? (S.mode === 'alert' ? 1 : 0)), verdict = clamp(S.verdict ?? (S.mode === 'verdict' ? 1 : 0));
    // text board
    const P = o.sloganPeriod, n = o.slogans.length, k = Math.floor(tf / P), ph = (tf - k * P) / P, hold = S.slogan != null;
    const wipe = hold ? 0 : Math.round(clamp((ph - (1 - 1.6 / P)) / (1.6 / P)) * 140) / 140, cur = hold ? S.slogan : ((k % n) + n) % n;
    const b = { title: S.title, counter: S.counter, total: S.total, clock: clockString(S.clock, tf), slogan: o.slogans[cur % n], next: o.slogans[(cur + 1) % n], wipe, ...(S.notice ? { notice: S.notice } : {}) };
    // v11 owner18 eye2: (the strip is dark when the board is bare; with words allowed they are said without a name)
    const bk = BARE ? 'bare' : JSON.stringify(b); if (bk !== cvBand.key) { cvBand.key = bk; if (BARE) { cvBand.ctx.fillStyle = '#000'; cvBand.ctx.fillRect(0, 0, BAND_COLS, BAND_ROWS); } else drawBand(cvBand.ctx, b); cvBand.tex.needsUpdate = true; }
    // v11 r2 taken: (with rows the words are drawn again whenever a row changes)
    if (S.rows) { const rk = S.text + '|' + JSON.stringify(S.rows); if (rk !== cvText.key) { cvText.key = rk; drawVerdict(cvText.ctx, S.text, S.rows); cvText.tex.needsUpdate = true; } } else
    if (S.text !== cvText.key) { cvText.key = S.text; drawVerdict(cvText.ctx, S.text); cvText.tex.needsUpdate = true; }
    // the eye
    const ms = microSaccade(t, mix(1.1, 2.6, alert)), u = qPic.material.uniforms;
    u.uGaze.value.set((clamp(S.gx, -1, 1) + ms[0]) * 0.48, (clamp(S.gy, -1, 1) + ms[1]) * 0.30);
    const pupil = S.pupil ?? mix(mix(0.30, 0.04, alert), 0.42, verdict);
    u.uPupil.value = clamp(0.16 + 0.5 * pupil + 0.012 * Math.sin(1.95 * t) + 0.008 * Math.sin(5.2 * t + 1), 0.1, 0.72);                      // hippus: the pupil is never still
    u.uLid.value = S.lid ?? mix(mix(1, 1.55, alert), 0.8, verdict);
    u.uBlink.value = clamp(Math.max(S.autoBlink ? autoBlink(t) * (1 - alert) : 0, S.blink));
    u.uEyeDim.value = S.brightness * mix(1, 1.12, alert) * mix(1, 0.16, smooth(verdict / 0.6));
    u.uTear.value = mix(0.006, 0.06, alert); u.uReveal.value = smooth((verdict - 0.35) / 0.65); u.uTextGain.value = 5.5 * S.brightness * (1 + 0.03 * Math.sin(2.1 * t));
    // v11 owner10 eye: (the words' canvas fitted into the panel, whole and as large as it goes; the hologram's light in the screen map)
    if (MUTE) { u.uReveal.value = 0; u.uTextGain.value = 0; u.uPanel.value = 0; }      // v11 owner18 eye2: nothing on the board
    if (HOLO) { const bb = wordBox(S.text), pw = 0.94, ph = HOLO.panel - 0.08, sc = Math.min(pw / Math.max(bb[2] - bb[0], 1e-3), ph / Math.max(bb[3] - bb[1], 1e-3), 1);
      u.uWordRect.value.set(0.5 - (bb[0] + bb[2]) / 2 * sc, 0.035 + ph / 2 - (bb[1] + bb[3]) / 2 * sc, sc, sc);
      const lu = qLight.material.uniforms, lv = HOLO.light * S.holoLevel * S.brightness; lu.uBlob.value.set(0.5 + HOLO.at[0] / W, 0.5 + HOLO.at[1] / H, HOLO.blob, 0); lu.uBlobCol.value.copy(S.tint).multiplyScalar(lv); }
    u.uTint.value.copy(S.tint); qBand.material.uniforms.uTint.value.copy(S.bandTint); qBand.material.uniforms.uGain.value = 2.2 * S.band; qBand.material.uniforms.uIdle.value = BARE ? 0 : 0.010 * S.band;      // v11 owner18 eye2: (bare: the strip's lamps are out)
    for (const q of [qPic, qBand]) { const e = q.material.uniforms; e.uTime.value = t; e.uRefresh.value.set(mix(0.16, 0.5, alert), mix(0.085, 0.3, alert), mix(0.07, 0.045, alert), 0.31); e.uFlicker.value.y = mix(0.07, 0.12, alert); }
    // draw both fields, the screen map, and once per frame measure what the picture throws into the hall
    const prev = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = true;
    renderer.setRenderTarget(rtPic); qPic.render(renderer); renderer.setRenderTarget(rtBand); qBand.render(renderer); renderer.setRenderTarget(rtLight); qLight.render(renderer);
    if (!ctx || ctx.sample === 0 || ctx.frame !== lastFrame) {
      renderer.setRenderTarget(rtAvg); qAvg.render(renderer); renderer.readRenderTargetPixels(rtAvg, 0, 0, 1, 1, avgBuf); lastFrame = ctx ? ctx.frame : -1;
      // v11 owner10 eye:
      if (HOLO) { const lv = HOLO.mean * S.holoLevel * S.brightness; avgBuf[0] += S.tint.r * lv; avgBuf[1] += S.tint.g * lv; avgBuf[2] += S.tint.b * lv; }
      average.setRGB(avgBuf[0], avgBuf[1], avgBuf[2]); const m = Math.max(avgBuf[0], avgBuf[1], avgBuf[2], 1e-6);
      light.color.setRGB(avgBuf[0] / m, avgBuf[1] / m, avgBuf[2] / m); light.intensity = m * S.lightGain;
    }
    renderer.setRenderTarget(prev); renderer.autoClear = auto;
    mGlow.uniforms.uSigma.value = S.glow; glow.visible = S.glow > 0;
    group.updateWorldMatrix(true, false); steelShared.uTsInv.value.copy(group.matrixWorld).invert();
  }
  function setGaze(x, y) { S.gx = clamp(+x || 0, -1, 1); S.gy = clamp(+y || 0, -1, 1); }
  function lookAt(p, gain = 2.5) { const v = Array.isArray(p) ? new THREE.Vector3(...p) : p.clone(); group.worldToLocal(v);
    const yaw = Math.atan2(v.x, Math.max(v.z, 0.01)), pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); setGaze(yaw * gain / 0.48, pitch * gain / 0.30); return [S.gx, S.gy]; }
  function setState(f = {}) { for (const [k, v] of Object.entries(f)) { if (k === 'tint' || k === 'bandTint') toColor(v, S[k]); else if (k in S) S[k] = v; else console.warn('telescreen.setState: unknown field', k); } }
  function dispose() { for (const t of [rtPic, rtBand, rtLight, rtAvg]) t.dispose(); for (const q of [qPic, qBand, qLight, qAvg]) q.dispose(); cvText.tex.dispose(); cvBand.tex.dispose(); }
  const api = { group, light, update, setGaze, setState, lookAt, ready, average, state: S, blinkTimes, dispose,
    textures: { picture: rtPic.texture, band: rtBand.texture, light: rtLight.texture }, targets: { picture: rtPic, band: rtBand, light: rtLight }, meshes: { picture, band, glow, steel }, materials: { picture: mPic, band: mBand, glow: mGlow, ...mats } };
  group.userData.telescreen = api;      // scene.getObjectByName('telescreen').userData.telescreen, for whoever only has the scene
  return api;
}
