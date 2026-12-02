// engine.js: the offline renderer. One finished frame = the average of `spp` sub-frames, each drawn with a different
//   point on the lens aperture (true depth of field and bokeh), a different instant inside the shutter interval (motion blur),
//   a different sub-pixel offset (antialiasing) and whatever else the scene jitters (area lights give soft shadows,
//   stochastic effects converge). The average is done in a 32-bit float target, then FilmLook grades it for the screen.
//
// The film supplies two callbacks, both pure functions of time (no state carried from call to call):
//   engine.onFrame(t, ctx)     once per frame: heavy things (canvas textures, overlay text)
//   engine.onSubframe(ts, ctx) once per sub-frame: everything that moves. It MUST set camera.position / camera.quaternion
//                              and engine.lens every time, because the engine shifts the camera across the aperture afterwards.
// ctx = { engine, t, ts, frame, fps, sample, spp, rand(dim) }   rand(dim) is a well-spread number in [0,1) for this sub-frame;
//   use a fixed dim >= 8 per purpose (dims 0-7 are the engine's own: time, pixel x/y, lens x/y).
// Optional engine.volumetric = { render(renderer, ctx) -> THREE.Texture }  rgb = in-scattered light, a = transmittance of the scene
//   behind it; it may read ctx.depthTexture and ctx.sceneTexture (the sub-frame just drawn).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { FilmLook } from './filmlook.js';

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89];
export function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }
export function hash01(a, b) {      // two integers -> [0,1), stable across runs
  let h = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
/** Kensler's hash-based permutation of 0..l-1 (seed p). Used so that every sampling dimension is stratified over the sub-frames in its own shuffled order. */
function permute(i, l, p) { p >>>= 0; let w = l - 1; w |= w >> 1; w |= w >> 2; w |= w >> 4; w |= w >> 8; w |= w >> 16;
  do { i ^= p; i = Math.imul(i, 0xe170893d); i ^= p >>> 16; i ^= (i & w) >>> 4; i ^= p >>> 8; i = Math.imul(i, 0x0929eb3f); i ^= p >>> 23; i ^= (i & w) >>> 1; i = Math.imul(i, 1 | (p >>> 27)); i = Math.imul(i, 0x6935fa69);
    i ^= (i & w) >>> 11; i = Math.imul(i, 0x74dcb303); i ^= (i & w) >>> 2; i = Math.imul(i, 0x9e501cc3); i ^= (i & w) >>> 2; i = Math.imul(i, 0xc860a3df); i &= w; i ^= i >>> 5; } while (i >= l);
  return (i + p) % l; }
const tent = u => (u < 0.5 ? Math.sqrt(2 * u) - 1 : 1 - Math.sqrt(2 - 2 * u));      // [0,1) -> (-1,1) with a triangle distribution

/** Unit-aperture sample: concentric disk, optionally shaped to an n-bladed polygon. Returns [x, y] within the unit circle. */
export function apertureSample(u1, u2, blades = 0, rotation = 0) {
  const a = 2 * u1 - 1, b = 2 * u2 - 1; let r, phi;
  if (a === 0 && b === 0) return [0, 0];
  if (Math.abs(a) > Math.abs(b)) { r = a; phi = (Math.PI / 4) * (b / a); } else { r = b; phi = Math.PI / 2 - (Math.PI / 4) * (a / b); }
  if (blades >= 3) { const seg = (2 * Math.PI) / blades; let p = (((phi + rotation) % seg) + seg) % seg - seg / 2; r *= Math.cos(seg / 2) / Math.cos(p); }
  return [r * Math.cos(phi), r * Math.sin(phi)];
}

const ACC_FRAG = /* glsl */`
// Adds one sub-frame to the running average. Because a finite number of lens samples leaves a defocused highlight as N separate
// ghost copies, each sub-frame is first given a small "fill" blur whose radius is the local circle of confusion divided by sqrt(N):
// just enough to close the gaps between neighbouring ghosts. The taps are rotated per sub-frame, so they average out too.
#define TAPS 8
uniform sampler2D tScene; uniform sampler2D tVol; uniform sampler2D tDepth; uniform float uHasVol, uWeight, uClamp, uCocScale, uInvFocus, uNear, uFar, uMaxFill, uRot, uFillLod;
uniform vec2 uTexel, uAniso; varying vec2 vUv;
// v11 uhd: uPx = frame height / 1080 (1 at 1080 and below): the two pixel limits of the obscurance below are limits in 1080 pixels
uniform float uPx;
uniform mat4 uProjInv; uniform float uAoRadius, uAoIntensity, uAoPower, uProjScale;
vec3 viewPos(vec2 uv) { vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).x * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
// Scalable ambient obscurance from the depth buffer: a few rotated taps per sub-frame, which the sub-frame average turns into hundreds.
float obscurance() {
  vec3 P = viewPos(vUv); float rPx = uAoRadius * uProjScale / max(-P.z, 0.05); if (rPx < 1.5 * uPx || -P.z > 400.0) return 1.0;
  vec3 px = viewPos(vUv + vec2(uTexel.x, 0.0)) - P, mx = P - viewPos(vUv - vec2(uTexel.x, 0.0)), py = viewPos(vUv + vec2(0.0, uTexel.y)) - P, my = P - viewPos(vUv - vec2(0.0, uTexel.y));
  vec3 n = normalize(cross(abs(px.z) < abs(mx.z) ? px : mx, abs(py.z) < abs(my.z) ? py : my));
  float R2 = uAoRadius * uAoRadius, sum = 0.0; rPx = min(rPx, 220.0 * uPx);
  for (int i = 0; i < 6; i++) { float fi = float(i); float rr = sqrt((fi + 0.5) / 6.0) * rPx; float a = fi * 2.3999632 + uRot * 1.7;
    vec2 tuv = vUv + vec2(cos(a), sin(a)) * rr * uTexel; if (tuv.x < 0.0 || tuv.x > 1.0 || tuv.y < 0.0 || tuv.y > 1.0) continue;      // no dark band where a surface crosses the frame edge
    vec3 v = viewPos(tuv) - P; float vv = dot(v, v), f = max(R2 - vv, 0.0); sum += f * f * f * max((dot(v, n) - 0.012 * -P.z * 0.1 - 0.004) / (0.01 * R2 + vv), 0.0); }
  return pow(max(0.0, 1.0 - uAoIntensity * 5.0 / (6.0 * R2 * R2 * R2) * sum), uAoPower);
}
vec3 fetchL(vec2 uv, float lod) {
  vec3 c = textureLod(tScene, uv, lod).rgb;
  if (uHasVol > 0.5) { vec4 v = texture2D(tVol, uv); c = c * v.a + v.rgb; }
  float m = max(c.r, max(c.g, c.b));
  if (!(m < 1e8) || !(m >= 0.0)) return vec3(0.0);
  if (m > uClamp) c *= uClamp / m;
  return max(c, 0.0);
}
vec3 fetch(vec2 uv) {
  vec3 c = textureLod(tScene, uv, 0.0).rgb;
  if (uHasVol > 0.5) { vec4 v = texture2D(tVol, uv); c = c * v.a + v.rgb; }
  float m = max(c.r, max(c.g, c.b));
  if (!(m < 1e8) || !(m >= 0.0)) return vec3(0.0);          // NaN / Inf guard
  if (m > uClamp) c *= uClamp / m;                           // tame single-sample fireflies; keeps hue
  return max(c, 0.0);
}
float fillR(vec2 uv) { float d = texture2D(tDepth, uv).x; float z = uNear * uFar / (uFar - d * (uFar - uNear)); return min(uCocScale * abs(1.0 / z - uInvFocus), uMaxFill); }
// v11 jaw jawlens: THE CELL FILL (src/engine/aperture.js). This sub-frame's ghost of anything out of focus is spread over the image of ITS cell of the aperture
// and nothing else: the cells tile the aperture, so the sub-frames add up to the aperture itself: a flat disc with a clean outline, not a rosette of blobs.
//   uJTap[i] = (x, y, share, width): a piece of the cell: where it lies from the cell's own point (aperture radii, y up), its share of the cell's light, its width
//   uJCoc    = pixels of circle of confusion (its radius, vertically) for one unit of 1/focus - 1/z: positive behind the focus, negative before it (the ghost of a
//              thing behind the focus moves WITH the lens point, one before it against: a cell's image is turned round there)
//   uJReach  = the farthest the cell goes from its point; uJLodK = how wide a tap reads, in widths of its piece; uJJit = this sub-frame's sub-pixel shift
//              (taken out again where the picture is out of focus: a ghost then lies where the thing is, not half a pixel off);
//              uJN = how many pieces the cell is cut into (32, or 64 for the large discs behind a face)
//   THE SHUTTER (uJTime 1, a shot's choice): a lamp behind the focus that travels through the frame while the shutter is open (the lens pans, or goes round a face)
//              is a ghost at another place in every sub-frame, each drawn at its own instant: the cells no longer meet, and the disc is a mottle again. What stands
//              still in the WORLD travels through the frame by a known path: uJM0, uJM1 carry a point of this sub-frame's view to the frame as the shutter opens and
//              as it closes. Each piece of the cell reads the sub-frame as it would stand at another instant of the shutter (one for each piece, spread over the
//              whole of it; uJTk = this sub-frame's own instant, -0.5 to 0.5): the ghost is spread over its cell AND along the lamp's path, and the sub-frames add up
//              to the disc drawn along that path, once everywhere. Only behind the focus, and only from uJTz metres before the lens on (the shot says how far
//              behind the focus the standing world begins): what is nearer (a hand, his own body as he falls with the lens) may move with the lens.
//   THE CONTACT SHADING (uJAoN > 0): obscurance() is a few taps round THIS pixel of THIS sub-frame, made to be smoothed by the mean over the sub-frames. But the
//              light the cell fill lays on a pixel comes from ONE sub-frame (the cells tile: that is the point) and from OTHER places of it: multiplied by this
//              pixel's own few taps, a lamp's disc carries the print of whatever crease lies under it in that one sub-frame (short dark dashes in the disc,
//              plain at twelve samples: gone with ?ao=0). The shading that belongs to gathered light is that of the places it was gathered from: jawObsc is
//              obscurance() at another place (the same arithmetic, each with its own turn of the taps), taken at the first uJAoN pieces of the cell (they are
//              spread over it), weighed as the pieces themselves are; main()'s obscurance() is then led, by how far out of focus the pixel is and by the share
//              of its light that was gathered, from the pixel's own value to that mean (jawAo). In focus nothing changes: jawFill returns before any of this.
//   THE WHOLE APERTURE (round 2; uJAllN > 0: a shot's choice for ONE named thing, src/film/lens.js LENS_OPEN 'whole'). The cells give every place of a disc the
//              light of ONE sub-frame: that is right while a thing sends the same light in every sub-frame. A small glint may not. The moon is a disc of half a
//              degree and the hall gives each six sub-frames another point of it (src/world/hall.js): the moon's glint on the shade of a desk lamp before the
//              focus in stand_wide carries 150 to 690 units from one group of six to the next (MEASURED: lab/v11/fix/jawlens/tools/glint_lights.js), and a
//              sub-pixel speck does the same by chance. Laid cell by cell that is a disc of light and dark patches, dealt again in every frame (which lens point
//              meets which point of the moon is shuffled frame by frame). So for the thing a shot names (a ball in the world: uJWho = its middle in THIS
//              sub-frame's view and its radius; uJWhoS = where its middle stands in the frame, its circle of confusion in pixels, its radius in pixels) every
//              sub-frame's picture of it is gathered through the WHOLE aperture (uJAll: every cell cut into a few pieces, as places of the aperture with their
//              shares of all its light; uJPk: this sub-frame's own lens point): each sub-frame then draws the thing's whole disc, where the lens puts it, and
//              the mean over the sub-frames has in every place of the disc the mean of all their lights. A piece counts if the place of the aperture that would
//              carry the thing's light from there to this pixel, at the thing's own depth, lies inside the aperture. The cells leave the thing's light alone
//              (a tap of a cell that lands on it is neither read nor left to the pixel's own colour), so no light is laid twice; everything else in the frame,
//              and the thing's own outline against what is behind it, is drawn by the cells as before. With uJAllN 0 nothing of this runs.
//   SEEN PAST (round 2; uJPast 1: a shot's choice, src/film/lens.js LENS_OPEN 'past'). Near the edge of something MORE blurred (a helmet close to the lens, far
//              out of focus, crossing in front of a lamp) the cell is laid for that layer, and its pieces are spread as wide as that layer's blur. A piece that does
//              not meet the layer sees past its edge, to the lamp behind: until now that lamp was then left to the pixel's own colour, which is the lamp's ghost
//              of this one sub-frame, not spread at all: where the helmet's soft edge lay over it the lamp was a comb of its ghosts again (a lit desk top seen
//              edge on: a stack of fine horizontal lines, steady from frame to frame; torn shapes at twelve samples). Now such a piece reads the thing it sees
//              where that thing's OWN blur puts it for this piece (the same piece of the same cell, at the thing's own size, along its own path through the
//              shutter): the lamp is filled there as everywhere else, and what the helmet hides of it is decided piece by piece, not sub-frame by sub-frame.
//              If that place is hidden behind the cell's layer in this sub-frame, the pixel's own colour stands in, as before. A thing whose own cell is under
//              0.6 px (in focus) is never read this way: it keeps the pixel's own colour, to the bit. With uJPast 0 nothing of this runs.
#define JTAPS 64
#define JALL 288
uniform vec4 uJTap[JTAPS]; uniform float uJCell, uJCoc, uJReach, uJLodK, uJTime, uJTk, uJTz; uniform vec2 uJJit; uniform int uJN, uJAoN; uniform mat4 uJM0, uJM1;
uniform vec4 uJAll[JALL]; uniform int uJAllN; uniform vec4 uJWho, uJWhoS; uniform vec2 uJPk; uniform float uJPast;
float jawAoM = 1.0, jawAoK = 0.0;      // the mean shading of where the light came from; how far main() is to go from the pixel's own shading to it
float jawObsc(vec2 uv, float turn) {
  vec3 P = viewPos(uv); float rPx = uAoRadius * uProjScale / max(-P.z, 0.05); if (rPx < 1.5 * uPx || -P.z > 400.0) return 1.0;
  vec3 px = viewPos(uv + vec2(uTexel.x, 0.0)) - P, mx = P - viewPos(uv - vec2(uTexel.x, 0.0)), py = viewPos(uv + vec2(0.0, uTexel.y)) - P, my = P - viewPos(uv - vec2(0.0, uTexel.y));
  vec3 n = normalize(cross(abs(px.z) < abs(mx.z) ? px : mx, abs(py.z) < abs(my.z) ? py : my));
  float R2 = uAoRadius * uAoRadius, sum = 0.0; rPx = min(rPx, 220.0 * uPx);
  for (int i = 0; i < 6; i++) { float fi = float(i); float rr = sqrt((fi + 0.5) / 6.0) * rPx; float a = fi * 2.3999632 + uRot * 1.7 + turn;
    vec2 tuv = uv + vec2(cos(a), sin(a)) * rr * uTexel; if (tuv.x < 0.0 || tuv.x > 1.0 || tuv.y < 0.0 || tuv.y > 1.0) continue;
    vec3 v = viewPos(tuv) - P; float vv = dot(v, v), f = max(R2 - vv, 0.0); sum += f * f * f * max((dot(v, n) - 0.012 * -P.z * 0.1 - 0.004) / (0.01 * R2 + vv), 0.0); }
  return pow(max(0.0, 1.0 - uAoIntensity * 5.0 / (6.0 * R2 * R2 * R2) * sum), uAoPower);
}
float jawCoc(vec2 uv) { float d = texture2D(tDepth, uv).x; float z = uNear * uFar / (uFar - d * (uFar - uNear)); return uJCoc * (uInvFocus - 1.0 / z); }
bool jawIn(vec2 uv) { vec3 q = viewPos(uv) - uJWho.xyz; return dot(q, q) < uJWho.w * uJWho.w; }
vec3 jawWhole(out float wG, inout float aoS, inout float aoW) {      // the named thing's light that reaches this pixel through the whole aperture, as this sub-frame sees the thing
  float sG = uJWhoS.z, aG = abs(sG); vec3 acc = vec3(0.0); wG = 0.0; vec2 jit = uJJit * uTexel; int every = max(uJAllN / 12, 1);
  for (int i = 0; i < JALL; i++) { if (i >= uJAllN) break;
    vec4 tp = uJAll[i]; vec2 rel = tp.xy - uJPk, uv = vUv + jit - rel * sG * uAniso * uTexel;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
    if (!jawIn(uv)) continue;
    float st = jawCoc(uv); if (st * sG <= 0.0) continue;
    vec2 a2 = uJPk + rel * (sG / st); float e = 0.75 / max(abs(st), 0.75), w = (1.0 - smoothstep(1.0 - e, 1.0 + e, length(a2))) * tp.z; if (w <= 0.0) continue;
    acc += fetchL(uv, log2(max(aG * tp.w * uJLodK, 1.0))) * w; wG += w;
    if (uJAoN > 0 && uAoIntensity > 0.0 && i - (i / every) * every == 0) { aoS += jawObsc(uv, float(i) * 1.0471976) * w; aoW += w; }
  }
  return acc;
}
vec3 jawFill(vec3 c0) {
  float s0 = jawCoc(vUv), sU = s0;      // the layer the cell is laid for: the most blurred one near by (the same four looks round as the round fill takes)
  for (int i = 0; i < 4; i++) { float a = uRot + 1.5708 * float(i) + 0.7; float sp = jawCoc(vUv + vec2(cos(a), sin(a)) * uMaxFill * 0.6 * uAniso * uTexel); if (abs(sp) > abs(sU)) sU = sp; }
  float aU = abs(sU), R = aU * uJReach;
  // (round 2) is this pixel within reach of the thing that is gathered through the whole aperture? (twice its circle of confusion and its own size, from where it stands)
  bool G = false; if (uJAllN > 0) { vec2 dp = (vUv - uJWhoS.xy) / (uTexel * uAniso); G = length(dp) < 2.0 * abs(uJWhoS.z) + uJWhoS.w; }
  if (R <= 0.6 && !G) return c0;
  vec2 jit = uJJit * smoothstep(0.6, 2.5, R) * uTexel; vec3 acc = vec3(0.0); float wsum = 0.0, wtot = 0.0, wThing = 0.0;
  vec2 mv = vec2(0.0); float mvA = 0.0;      // the path through the frame of what stands still in the world, over the whole shutter (uv), and what it adds to a piece's area (pixels squared)
  if (uJTime > 0.5 && sU > 0.0) { vec3 P = viewPos(vUv); vec4 q0 = uJM0 * vec4(P, 1.0), q1 = uJM1 * vec4(P, 1.0);
    if (q0.w > 1e-4 && q1.w > 1e-4) { mv = (q1.xy / q1.w - q0.xy / q0.w) * 0.5 * smoothstep(0.6, 2.5, R) * smoothstep(uJTz, uJTz * 1.12 + 0.05, -P.z); mvA = 2.0 * R * length(mv / uTexel) / float(uJN); } }
  float aoS = 0.0, aoW = 0.0;
  if (R <= 0.6) wtot = 1.0; else      // (round 2: a pixel in focus within reach of the thing keeps its own colour, and takes the thing's light below)
  for (int i = 0; i < JTAPS; i++) { if (i >= uJN) break;
    vec4 tp = uJTap[i]; vec2 d = tp.xy * sU; vec2 uv = vUv + jit - d * uAniso * uTexel - mv * (fract(float(i) * 0.6180339887 + 0.5) - 0.5 - uJTk);
    if (G && jawIn(uv)) { wtot += tp.z; wThing += tp.z; continue; }      // (round 2: the thing's light is the whole aperture's to lay)
    float rr = length(d), st = jawCoc(uv), at = abs(st);
    // a tap counts if ITS cell, at its own depth, reaches this pixel: always when it is as blurred as the layer the cell was laid for, else by its reach
    float w = max(smoothstep(0.9, 1.0, at / aU), smoothstep(rr - 1.0, rr + 0.5, at * uJReach)), fp = aU * tp.w * uJLodK;
    if (uJPast > 0.5 && at < aU && at * uJReach > 0.6) { float w1 = smoothstep(0.9, 1.0, at / aU);      // (round 2: SEEN PAST)
      if (w1 < 1.0) { float R2 = at * uJReach, k2 = smoothstep(0.6, 2.5, R2), mvB = 0.0; vec2 sh = vec2(0.0);
        if (uJTime > 0.5 && st > 0.0) { vec3 P2 = viewPos(uv); vec4 q0 = uJM0 * vec4(P2, 1.0), q1 = uJM1 * vec4(P2, 1.0);
          if (q0.w > 1e-4 && q1.w > 1e-4) { vec2 m2 = (q1.xy / q1.w - q0.xy / q0.w) * 0.5 * k2 * smoothstep(uJTz, uJTz * 1.12 + 0.05, -P2.z); sh = m2 * (fract(float(i) * 0.6180339887 + 0.5) - 0.5 - uJTk); mvB = 2.0 * R2 * length(m2 / uTexel) / float(uJN); } }
        vec2 uv2 = vUv + uJJit * k2 * uTexel - tp.xy * st * uAniso * uTexel - sh; float st2 = jawCoc(uv2);
        // (the thing's blur is taken where the thing is READ, once more: with the blur of the place the first look fell on, the pieces of a cell did not quite meet)
        if (abs(st2) < 0.9 * aU && abs(st2) * uJReach > 0.6) { uv2 = vUv + uJJit * smoothstep(0.6, 2.5, abs(st2) * uJReach) * uTexel - tp.xy * st2 * uAniso * uTexel - sh; at = abs(st2); st2 = jawCoc(uv2); }
        float fp2 = at * tp.w * uJLodK;
        float w2 = (1.0 - w1) * (1.0 - smoothstep(0.9, 1.0, abs(st2) / aU)) * tp.z; w1 *= tp.z;
        if (w1 > 0.0) acc += fetchL(uv, log2(max(sqrt(fp * fp + mvA), 1.0))) * w1;
        if (w2 > 0.0) acc += fetchL(uv2, log2(max(sqrt(fp2 * fp2 + mvB), 1.0))) * w2;
        wsum += w1 + w2; wtot += tp.z;
        if (i < uJAoN && uAoIntensity > 0.0 && w1 + w2 > 0.0) { aoS += jawObsc(w2 > w1 ? uv2 : uv, float(i) * 1.0471976) * (w1 + w2); aoW += w1 + w2; }
        continue; } }
    w *= tp.z; acc += fetchL(uv, log2(max(sqrt(fp * fp + mvA), 1.0))) * w; wsum += w; wtot += tp.z;
    if (i < uJAoN && uAoIntensity > 0.0 && w > 0.0) { aoS += jawObsc(uv, float(i) * 1.0471976) * w; aoW += w; }
  }
  if (!G) {
  if (aoW > 0.0) { jawAoM = aoS / aoW; jawAoK = smoothstep(0.6, 2.5, R) * clamp(wsum / max(wtot, 1e-6), 0.0, 1.0); }
  return (acc + c0 * max(wtot - wsum, 0.0)) / max(wtot, 1e-6);      // what the cell does not reach stays the pixel's own
  }
  // (round 2) within reach of the thing: what the cells laid of everything else; the pixel's own colour for what they did not reach, unless the pixel IS the thing
  // (its light comes through the whole aperture, and nothing of it twice); and the thing's light. A pixel that stands before the thing takes none of it.
  bool own = jawIn(vUv); float wG = 0.0, left = own ? 0.0 : max(wtot - wsum - wThing, 0.0) / max(wtot, 1e-6); vec3 g = vec3(0.0);
  if (-viewPos(vUv).z > -uJWho.z - uJWho.w) g = jawWhole(wG, aoS, aoW);
  float got = wsum / max(wtot, 1e-6) + wG;
  if (aoW > 0.0) { jawAoM = aoS / aoW; jawAoK = clamp(got / max(got + left, 1e-6), 0.0, 1.0); }
  return acc / max(wtot, 1e-6) + c0 * left + g;
}
float jawAo() { float a = obscurance(); return mix(a, jawAoM, jawAoK); }      // (main() below says obscurance(): from here on that name is this function; the line itself is not touched)
#define obscurance() jawAo()
void main() {
  vec3 c = fetch(vUv);
  // v11 jaw jawlens: (the cell fill takes the place of the round one that follows)
  if (uJCell > 0.5) c = jawFill(c); else
  if (uCocScale > 0.0) {
    float rs = fillR(vUv);
    for (int i = 0; i < 4; i++) { float a = uRot + 1.5708 * float(i) + 0.7; rs = max(rs, fillR(vUv + vec2(cos(a), sin(a)) * uMaxFill * 0.6 * uAniso * uTexel)); }
    if (rs > 0.6) {
      float wsum = 1.0;
      // each tap stands for 1 / (TAPS + 1) of the fill disc: it reads the scene at the mip whose texel is about that wide, so a lamp of one pixel
      // spreads into a smooth disc and not into a ring of dots (uFillLod = 0 switches this off)
      float lod = uFillLod * log2(max(rs * 0.55, 1.0));
      for (int i = 0; i < TAPS; i++) {
        float fi = float(i); float rr = sqrt((fi + 0.5) / float(TAPS)) * rs; float a = fi * 2.3999632 + uRot;
        vec2 uv = vUv + vec2(cos(a), sin(a)) * rr * uAniso * uTexel; float w = smoothstep(rr - 1.0, rr + 0.5, fillR(uv));
        c += fetchL(uv, lod) * w; wsum += w;
      }
      c /= wsum;
    }
  }
  if (uAoIntensity > 0.0) {      // darken the surface, not the haze in front of it, and not things that emit their own light (a lit screen in its recess)
    float ao = obscurance(); vec3 hz = uHasVol > 0.5 ? texture2D(tVol, vUv).rgb : vec3(0.0), sf = max(c - hz, 0.0);
    ao = mix(ao, 1.0, smoothstep(0.35, 1.6, max(sf.r, max(sf.g, sf.b)))); ao = mix(1.0, ao, clamp(texture2D(tScene, vUv).a, 0.0, 1.0)); c = sf * ao + hz; }      // emitters write alpha below 1 (the share of the pixel that is reflected light)
  gl_FragColor = vec4(c * uWeight, uWeight);
}`;
const FS_VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// v11 uhd: what the engine measures in pixels follows the height of the frame (1 at 1080 and below)
// (the import stands here, by its first use, and not with the others at the top: every builder adds its imports there, and two insertions at one place do not merge)
import { UHD } from './uhd.js';
// v11 jaw jawlens: the aperture cut into cells, one for each lens point (the import stands here for the reason given two lines up)
import { apertureCells } from './aperture.js';
// v11 jaw jawlens: the clamp of a sample where it is shaded (see _jawTarget). three's own materials end with the chunk `colorspace_fragment`; a line is added to
// it that holds a sample to `toneMappingExposure` when that is above 1.5. three hands the renderer's toneMappingExposure to every program that names it; the
// engine never uses three's tone mapping (FilmLook has its own), so the number is free to carry the clamp: 1 (three's default: the line does nothing, and a
// frame is bit for bit what it was) except while renderFrame draws the scene of a frame with coverage samples. The name is declared once: by this chunk, or by
// three's tone-mapping chunk where a shader includes that one itself (FilmLook's last pass).
if (!THREE.ShaderChunk.colorspace_fragment.includes('jawC')) {
  const DECL = '#ifndef JAW_TME\n#define JAW_TME\nuniform float toneMappingExposure;\n#endif';
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('uniform float toneMappingExposure;', DECL);
  THREE.ShaderChunk.colorspace_pars_fragment += '\n' + DECL + '\n';
  THREE.ShaderChunk.colorspace_fragment += '\n{ float jawC = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)); if (toneMappingExposure > 1.5 && jawC > toneMappingExposure) gl_FragColor.rgb *= toneMappingExposure / jawC; }\n';
}
export class Engine {
  constructor({ canvas, width = 1920, height = 1080, fps = 24 }) {
    this.canvas = canvas; this.fps = fps;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x000000);
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 800);
    // lens: focal length in mm on a 36 mm wide sensor, f-stop, focus distance in metres, anamorphic squeeze (1 = spherical, 1.5-2 = oval bokeh),
    //   aperture blades (0 = round), shutter as a fraction of the frame interval (0.5 = 180 degrees), bokehScale = artistic multiplier on blur.
    this.lens = { focal: 35, fstop: 2.8, focus: 5, squeeze: 1, blades: 0, rotation: 0, shutter: 0.5, sensorWidth: 36, bokehScale: 1 };
    this.volumetric = null; this.onFrame = null; this.onSubframe = null; this.sampleClamp = 96;
    this.ao = { radius: 0.28, intensity: 0.7, power: 1.2 };      // contact shadowing from the depth buffer; radius in metres, intensity 0 = off
    this.fixedSets = true;      // sampling sets are the same in every frame, see ctx.rand
    this.lensPattern = 'fixed';      // 'fixed' | 'r2' | 'rooks': how the aperture is sampled (see _applyLens). Measured on two frames of the over-the-shoulder shot:
    //   frame-to-frame change inside defocused lamps 5.6 (rooks), 5.4 (r2), 3.5 (fixed), against 2.0 for grain alone
    this.fillMips = true;      // the scene target keeps mips for the fill blur (see ACC_FRAG)
    this.fillBlur = 1.25;      // strength of the ghost-closing blur (0 = off); radius = fillBlur * circle of confusion / sqrt(spp)
    this.look = new FilmLook(r, width, height);
    this.overlay = document.createElement('canvas'); this.overlayCtx = this.overlay.getContext('2d'); this.overlayUsed = false;
    this.overlayTexture = new THREE.CanvasTexture(this.overlay); this.overlayTexture.colorSpace = THREE.NoColorSpace; this.overlayTexture.generateMipmaps = false;
    this.overlayTexture.minFilter = this.overlayTexture.magFilter = THREE.LinearFilter; this.overlayTexture.premultiplyAlpha = true;
    this.accQuad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tVol: { value: null }, tDepth: { value: null }, uHasVol: { value: 0 }, uWeight: { value: 1 }, uClamp: { value: 96 }, uCocScale: { value: 0 }, uInvFocus: { value: 0 },
      uProjInv: { value: new THREE.Matrix4() }, uAoRadius: { value: 0.35 }, uAoIntensity: { value: 0 }, uAoPower: { value: 1 }, uProjScale: { value: 1 },
      uNear: { value: 0.05 }, uFar: { value: 800 }, uMaxFill: { value: 40 }, uRot: { value: 0 }, uFillLod: { value: 1 }, uTexel: { value: new THREE.Vector2() }, uAniso: { value: new THREE.Vector2(1, 1) } },
      vertexShader: FS_VERT, fragmentShader: ACC_FRAG, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }));
    // v11 uhd:
    this.accQuad.material.uniforms.uPx = { value: 1 };
    // v11 jaw jawlens: the cell fill (see _jawFill). cells false: the round fill, as it was. rim, rimWidth: how much brighter the edge of a disc is than its inside, and
    // over how much of the radius it rises. soft: how wide a tap reads, in widths of its piece of the cell. unjitter 1: a ghost is put back where the thing is.
    // taps: the pieces a cell is cut into (32 or 64). msaa: coverage samples to a pixel in each sub-frame (0: one, as it was; see _jawTarget). sppScale: times each
    // shot's own samples. time 1: the fill follows what stands still in the world through the open shutter (see ACC_FRAG, THE SHUTTER; _jawShutter), from
    // timeBehind metres behind the focus on. The last five are set shot by shot by the film (src/film/lens.js LENS_OPEN); nothing else in the film gives them a value.
    // ao 1: light the fill gathers is shaded by the contact shading of where it came from (ACC_FRAG, THE CONTACT SHADING); 0: by the pixel's own, as it was.
    // (round 2) whole: { at: [x, y, z] in the world, r: metres } one thing whose light is gathered through the whole aperture in every sub-frame (ACC_FRAG, THE WHOLE
    // APERTURE): a small glint out of focus whose strength differs from sub-frame to sub-frame. null: nothing (as it was). Set shot by shot by the film, like the last five.
    // (round 2) past 1: a piece of a cell that sees past the edge of a more blurred layer reads what it sees where that thing's own blur puts it (ACC_FRAG, SEEN PAST);
    // 0: as it was. Set shot by shot by the film, like the others.
    this.bokeh = { cells: true, taps: 32, rim: 0.2, rimWidth: 0.12, soft: 1.5, unjitter: 1, msaa: 0, sppScale: 1, time: 0, timeBehind: 0, ao: 1, whole: null, past: 0 };
    Object.assign(this.accQuad.material.uniforms, { uJAll: { value: new Float32Array(288 * 4) }, uJAllN: { value: 0 }, uJWho: { value: new THREE.Vector4() }, uJWhoS: { value: new THREE.Vector4() }, uJPk: { value: new THREE.Vector2() }, uJPast: { value: 0 } });
    Object.assign(this.accQuad.material.uniforms, { uJTap: { value: new Float32Array(64 * 4) }, uJCell: { value: 0 }, uJCoc: { value: 0 }, uJReach: { value: 0 }, uJLodK: { value: 1 }, uJJit: { value: new THREE.Vector2() }, uJN: { value: 32 }, uJTime: { value: 0 }, uJTk: { value: 0 }, uJTz: { value: 0 }, uJM0: { value: new THREE.Matrix4() }, uJM1: { value: new THREE.Matrix4() }, uJAoN: { value: 0 } });
    // v11 uhd: above 1080 an image texture is taken at 4K where the library has it (src/engine/uhd.js)
    if (UHD.textures4k()) THREE.DefaultLoadingManager.setURLModifier(UHD.url);
    const self = this;
    this.ctx = { engine: this, t: 0, ts: 0, frame: 0, fps, sample: 0, spp: 1, sceneTexture: null, depthTexture: null,
      // a well-spread number in [0,1) for this sub-frame and dimension: one jittered stratum per sub-frame, visited in an order shuffled per dimension and per frame
      // The n values of a dimension are the same in every frame (one jittered point per stratum); what changes from frame to frame is the order in which the
      // sub-frames visit them. Dimensions 2k and 2k+1 share that order, so a pair of them is the same set of 2-D points in every frame: a light jittered over
      // its area then throws the same penumbra in every frame, where a new set every frame made shadow edges creep. engine.fixedSets = false gives the old way.
      rand(dim) { const n = this.spp; if (n <= 1) return 0.5;
        if (!this.engine.fixedSets) return (permute(this.sample, n, Math.floor(hash01(this.frame * 131 + 7, dim * 977 + 3) * 4294967296)) + hash01(this.frame * 8191 + this.sample, dim * 31 + 11)) / n;
        const j = permute(this.sample, n, Math.floor(hash01(this.frame * 131 + 7, (dim >> 1) * 977 + 3) * 4294967296));
        return (permute(j, n, Math.floor(hash01(dim * 7919 + 13, 4241) * 4294967296)) + hash01(j * 8191 + 5, dim * 31 + 11)) / n; },
      lensOffset: [0, 0], jitter: [0, 0] };
    this._right = new THREE.Vector3(); this._up = new THREE.Vector3(); this.stats = {};
    this.setSize(width, height);
  }

  setSize(w, h) {
    // v11 jaw jawlens: (the scene target is the engine's own again before it is thrown away, and the one with coverage samples goes with it)
    this._jawTarget(null);
    this.width = w; this.height = h; this.renderer.setSize(w, h, false);
    this.rtScene?.dispose(); this.rtAcc?.dispose();
    this.rtScene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: this.fillMips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: !!this.fillMips, depthBuffer: true, stencilBuffer: false });
    this.rtScene.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.rtScene.depthTexture.format = THREE.DepthFormat;
    this.rtAcc = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.overlay.width = w; this.overlay.height = h; this.camera.aspect = w / h; this.look.setSize(w, h);
    this.ctx.sceneTexture = this.rtScene.texture; this.ctx.depthTexture = this.rtScene.depthTexture; this.ctx.width = w; this.ctx.height = h;
  }

  /** Vertical field of view in degrees for the current lens on the current frame aspect. */
  fovFor(focal) { return 2 * Math.atan((this.lens.sensorWidth / this.camera.aspect) / (2 * focal)) * 180 / Math.PI; }

  _applyLens(ctx, centre) {
    const cam = this.camera, L = this.lens;
    cam.fov = this.fovFor(L.focal); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    let ox = 0, oy = 0, jx = 0, jy = 0;
    if (!centre) {
      const R = (L.focal * 0.001) / (2 * L.fstop) * L.bokehScale;                 // aperture radius in metres
      // The aperture points of one frame are one well-spread set (the R2 sequence), visited in a new order every frame so they stay unrelated to
      // the shutter times. 'r2' shifts the set by a new amount every frame, 'fixed' keeps the same points for the whole film (a defocused lamp is
      // then the same disc in every frame), 'rooks' is the old pair of independent 1-D strata, which leaves holes.
      let u1, u2;
      if (this.lensPattern === 'rooks') { u1 = ctx.rand(3); u2 = ctx.rand(4); ctx.lensIndex = ctx.sample; }
      else { const k = permute(ctx.sample, ctx.spp, Math.floor(hash01(ctx.frame * 131 + 7, 2933) * 4294967296)), fixed = this.lensPattern === 'fixed';
        const s1 = fixed ? 0.5 : hash01(ctx.frame * 613 + 1, 71), s2 = fixed ? 0.5 : hash01(ctx.frame * 613 + 1, 72);
        u1 = (s1 + k * 0.7548776662466927) % 1; u2 = (s2 + k * 0.5698402909980532) % 1; ctx.lensIndex = k; }
      const [ax, ay] = apertureSample(u1, u2, L.blades, L.rotation);
      ox = ax * R / L.squeeze; oy = ay * R; jx = tent(ctx.rand(1)); jy = tent(ctx.rand(2));
      this._right.setFromMatrixColumn(cam.matrixWorld, 0); this._up.setFromMatrixColumn(cam.matrixWorld, 1);
      cam.position.addScaledVector(this._right, ox).addScaledVector(this._up, oy); cam.updateMatrixWorld(true);
    }
    const P = cam.projectionMatrix.elements, F = Math.max(L.focus, 0.05);
    ctx.lensOffset[0] = ox; ctx.lensOffset[1] = oy; ctx.jitter[0] = jx; ctx.jitter[1] = jy;      // for sprites that draw their own lens blur
    P[8] = -P[0] * ox / F - 2 * jx / this.width; P[9] = -P[5] * oy / F - 2 * jy / this.height;      // shear so the focus plane stays registered
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }

  // v11 uhd: SHADOWS ABOVE 1080. A shadow texel that covered about one pixel of a 1080 frame covers two of a 2160 frame, and the PCF filter's steps (17 taps,
  // each a yes or a no) then show in a close-up as a quilt of squares along every soft shadow edge. Two things, both only when UHD.q > 1:
  //   (1) every shadow map is made q times finer, once, before it is first drawn (up to 8192 texels a side; a map drawn already is thrown away and drawn again),
  //       and its filter radius, which three counts in texels, grows by the same factor: the softness of a shadow's edge on the set is what it was at 1080
  //       (without this the narrow shadows between fingers came out darker in the 4K frame than in the 1080 one);
  //   (2) in every sub-frame the grid of each spot and directional light's map is shifted by a new fraction of a texel (ctx.rand 60, 61: the map is drawn and
  //       read with the same shift), so the steps fall in a different place each time and the average over the sub-frames is a smooth edge.
  // A light whose map is not drawn in every sub-frame (shadow.autoUpdate false) is not shifted at all: the shift it was drawn with would depend on which frame
  // a session happened to draw first, and the film is a pure function of time. Point lights are left alone.
  _uhdShadows() {
    const max = Math.min(8192, this.renderer.capabilities.maxTextureSize), done = this._uhdDone || (this._uhdDone = new WeakSet()), list = [];
    this.scene.traverse(o => { if (!o.isLight || !o.castShadow || !o.shadow) return; const sh = o.shadow;
      if (!done.has(sh)) { done.add(sh); const k = Math.min(UHD.q, max / Math.max(sh.mapSize.x, sh.mapSize.y));
        if (k > 1) { sh.mapSize.multiplyScalar(k).round(); sh.radius *= k; if (sh.map) { sh.map.dispose(); sh.map = null; sh.needsUpdate = true; } } }
      if ((o.isSpotLight || o.isDirectionalLight) && sh.autoUpdate !== false) list.push(o); });
    return list;
  }
  _uhdShadowJitter(list, ctx) {
    const jx = ctx.rand(60) - 0.5, jy = ctx.rand(61) - 0.5;
    for (const l of list) { const sh = l.shadow, c = sh.camera, e = c.projectionMatrix.elements; c.updateProjectionMatrix();
      if (c.isOrthographicCamera) { e[12] += 2 * jx / sh.mapSize.x; e[13] += 2 * jy / sh.mapSize.y; } else { e[8] += 2 * jx / sh.mapSize.x; e[9] += 2 * jy / sh.mapSize.y; } }
  }

  // v11 jaw jawlens: THE CELL FILL, for this sub-frame: the taps of the cell round the lens point it was drawn through (ctx.lensIndex, set by _applyLens).
  // The cells are made once for each number of samples (src/engine/aperture.js: half a second) from the very points _applyLens uses with lensPattern 'fixed'; with
  // any other pattern, with aperture blades, or with bokeh.cells false, the round fill stays.
  _jawFill(u, ctx, spp) {
    const B = this.bokeh, L = this.lens, on = !!(B && B.cells) && spp > 1 && this.lensPattern === 'fixed' && !(L.blades >= 3) && this.fillBlur > 0 && this.fillMips;
    u.uJCell.value = on ? 1 : 0; u.uJAoN.value = 0; u.uJAllN.value = 0; u.uJPast.value = on && B.past ? 1 : 0; if (!on) return;
    const T = B.taps > 32 ? 64 : 32, key = spp + '|' + T + '|' + B.rim + '|' + B.rimWidth, M = this._jawCells || (this._jawCells = new Map()); let C = M.get(key);
    if (!C) { const pts = []; for (let k = 0; k < spp; k++) pts.push(apertureSample((0.5 + k * 0.7548776662466927) % 1, (0.5 + k * 0.5698402909980532) % 1, 0, 0)); C = apertureCells(pts, T, { rim: B.rim, rimWidth: B.rimWidth }); M.set(key, C); }
    const k = Math.min(Math.max(ctx.lensIndex | 0, 0), spp - 1), P0 = this.camera.projectionMatrix.elements[0];
    u.uJTap.value = C.table.subarray(k * T * 4, (k + 1) * T * 4); u.uJN.value = T; u.uJReach.value = C.reach[k]; u.uJCoc.value = (this.width / 2) * P0 * (L.focal * 0.001) / (2 * L.fstop) * L.bokehScale;
    u.uJLodK.value = B.soft / Math.sqrt(L.squeeze || 1); u.uJJit.value.set(ctx.jitter[0] * B.unjitter, ctx.jitter[1] * B.unjitter); u.uJAoN.value = B.ao ? T / 4 : 0;
    const S = this._jawShut; u.uJTime.value = S ? 1 : 0; u.uJTz.value = Math.max(0, L.focus + (B.timeBehind || 0));
    if (S) { u.uJM0.value.multiplyMatrices(S.open, this.camera.matrixWorld); u.uJM1.value.multiplyMatrices(S.close, this.camera.matrixWorld); u.uJTk.value = S.span > 0 ? Math.min(0.5, Math.max(-0.5, (ctx.ts - ctx.t) / S.span)) : 0; }
    // (round 2) THE WHOLE APERTURE for the thing the shot names (ACC_FRAG): the aperture as places with their shares of its light (every cell cut into `per` pieces:
    // made once for a number of samples), this sub-frame's own lens point, and where the thing stands in this sub-frame's view (the camera as it was drawn with)
    const Wh = B.whole && B.whole.at && B.whole.r > 0 ? B.whole : null;
    if (Wh) { const per = Math.max(1, Math.min(4, Math.floor(288 / spp))), keyA = 'all|' + spp + '|' + per + '|' + B.rim + '|' + B.rimWidth; let A = M.get(keyA);
      if (!A) { const pts = []; for (let j = 0; j < spp; j++) pts.push(apertureSample((0.5 + j * 0.7548776662466927) % 1, (0.5 + j * 0.5698402909980532) % 1, 0, 0));
        const C4 = apertureCells(pts, per, { rim: B.rim, rimWidth: B.rimWidth }), tab = new Float32Array(288 * 4), n = Math.min(spp * per, 288);
        for (let q = 0; q < n; q++) { const j = Math.floor(q / per); tab[q * 4] = pts[j][0] + C4.table[q * 4]; tab[q * 4 + 1] = pts[j][1] + C4.table[q * 4 + 1]; tab[q * 4 + 2] = C4.table[q * 4 + 2] / spp; tab[q * 4 + 3] = C4.table[q * 4 + 3]; }
        A = { tab, n, pts }; M.set(keyA, A); }
      const v = this._jawV || (this._jawV = new THREE.Vector3()), cam = this.camera; v.set(Wh.at[0], Wh.at[1], Wh.at[2]).applyMatrix4(cam.matrixWorldInverse); const z = -v.z;
      if (z > cam.near) { u.uJWho.value.set(v.x, v.y, v.z, Wh.r); const sG = u.uJCoc.value * (u.uInvFocus.value - 1 / z), rpx = Wh.r / z * P0 * (this.width / 2); v.applyMatrix4(cam.projectionMatrix);
        if (Math.abs(sG) * C.reach[k] > 0.6) { u.uJWhoS.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, sG, rpx * (L.squeeze || 1)); u.uJPk.value.set(A.pts[k][0], A.pts[k][1]); u.uJAll.value = A.tab; u.uJAllN.value = A.n; } } }
  }
  // v11 jaw jawlens: THE SHUTTER, for a frame whose shot asks for it (bokeh.time): where the lens stands as the shutter opens and as it closes (the film's own
  // camera at those two instants, through the middle of the lens), as two matrices from the world to the frame. Two more calls of the film's onSubframe a frame;
  // every sub-frame that follows poses the world again for its own instant.
  _jawShutter(ctx, t, spp) {
    this._jawShut = null; const B = this.bokeh; if (!(B && B.cells && B.time) || spp <= 1 || !this.onSubframe) return;
    const span = this.lens.shutter / ctx.fps, M = [];
    for (const s of [-0.5, 0.5]) { const tt = t + s * span; ctx.sample = 0; ctx.ts = tt; this.onSubframe(tt, ctx); this._applyLens(ctx, true); M.push(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)); }
    this._jawShut = { open: M[0], close: M[1], span };
  }
  // v11 jaw jawlens: COVERAGE SAMPLES. With n > 0 the sub-frames of this frame are drawn into a second scene target that has n coverage samples to a pixel (made
  // when first asked for; the engine's own target is untouched and is the one every frame with n = 0 uses, as before). Why: the lit edge of a lamp shade seen from its
  // own height is thinner than a pixel. With one sample it is in a sub-frame or it is not, by chance, and its disc out of focus is a mottle of bright and dark
  // cells; with eight it has its true share of every pixel in every sub-frame. A sample brighter than engine.sampleClamp is held to it where it is shaded while
  // such a frame is drawn (the shader chunk at the top of this file; renderFrame sets its level round the scene's own draw and takes it off again), so that a thin
  // edge far brighter than the clamp keeps the level it has in the film (its share of the pixel times the clamp) and is not let through at full strength.
  // n === null: forget the second target (before a resize).
  _jawTarget(n) {
    if (n === null) { if (this._jawOne) this.rtScene = this._jawOne; if (this._jawMulti) { this._jawMulti.depthTexture.dispose(); this._jawMulti.dispose(); } this._jawMulti = this._jawOne = null; return; }
    if (!this._jawOne) this._jawOne = this.rtScene;
    n = Math.max(0, Math.min(n | 0, this.renderer.capabilities.maxSamples | 0));
    if (n > 0 && (!this._jawMulti || this._jawMulti.samples !== n)) { if (this._jawMulti) { this._jawMulti.depthTexture.dispose(); this._jawMulti.dispose(); }
      const w = this.width, h = this.height, t = this._jawMulti = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: this.fillMips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: !!this.fillMips, depthBuffer: true, stencilBuffer: false, samples: n });
      t.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); t.depthTexture.format = THREE.DepthFormat; }
    this.rtScene = n > 0 ? this._jawMulti : this._jawOne; this.ctx.sceneTexture = this.rtScene.texture; this.ctx.depthTexture = this.rtScene.depthTexture;
  }

  // v11 jaw jawlens: THE BLACK UNITS ALONE (engine.streakOnly: their roots, set by the film). Drawn once a frame, after the sub-frames, at the middle of the shutter
  // and through the middle of the lens, into a target half the frame's size (of a 1080 frame) with four coverage samples; no light of the scene is in this pass, so
  // nothing shows but what the units emit themselves. FilmLook keeps what is red in it and not hidden by the scene, and feeds the streak with that alone.
  _jawBars(ctx, t, spp) {
    const roots = (this.streakOnly || []).filter(o => o && o.visible); if (!roots.length) return null;
    const r = this.renderer, ex = Math.max(0, Math.round(Math.log2(UHD.look(this.height)))), w = Math.max(8, this.width >> (1 + ex)), h = Math.max(8, this.height >> (1 + ex));
    if (!this._jawBar || this._jawBar.width !== w || this._jawBar.height !== h) { if (this._jawBar) { this._jawBar.depthTexture.dispose(); this._jawBar.dispose(); }
      this._jawBar = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false, samples: Math.min(4, this.renderer.capabilities.maxSamples | 0) });
      this._jawBar.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this._jawBar.depthTexture.format = THREE.DepthFormat; }
    if (spp > 1 && this.onSubframe) { ctx.sample = 0; ctx.ts = t; this.onSubframe(t, ctx); this._applyLens(ctx, true); }
    // (a unit's collar ring has a status light of its own: it is lifted out of this pass, so that the bar is the only thing of the unit that can throw a line)
    const off = []; for (const o of roots) o.traverse(m => { if (m.userData && m.userData.androidCollar && m.visible) { m.visible = false; off.push(m); } });
    r.setRenderTarget(this._jawBar); r.setClearColor(0x000000, 1); r.autoClear = true; r.clear(true, true, false); r.autoClear = false; for (const o of roots) r.render(o, this.camera); r.autoClear = true;
    for (const m of off) m.visible = true;
    return { texture: this._jawBar.texture, depth: this._jawBar.depthTexture, sceneDepth: this.rtScene.depthTexture, near: this.camera.near, far: this.camera.far };
  }

  /** Render one finished frame for time t (seconds) into the canvas. */
  async renderFrame({ t = 0, spp = 16, width, height, frame, fps } = {}) {
    if (width && height && (width !== this.width || height !== this.height)) this.setSize(width, height);
    const r = this.renderer, ctx = this.ctx, t0 = performance.now();
    ctx.fps = fps || this.fps; ctx.t = t; ctx.frame = frame ?? Math.round(t * ctx.fps); ctx.spp = spp; ctx.sample = 0; ctx.ts = t;
    r.info.reset();
    this.overlayUsed = false; this.overlayCtx.clearRect(0, 0, this.width, this.height);
    // v11 uhd, repair A of the piece's check (lab/v11/fix/uhd/check/CHECK.md 1.1): the maps are made finer BEFORE onFrame (a world's own captures draw shadows there), and the sub-texel shift is gone: a 4K frame is again a pure function of time
    if (UHD.q > 1) this._uhdShadows();
    if (this.onFrame) await this.onFrame(t, ctx);
    // v11 jaw jawlens: (what the film asked for this shot in onFrame: coverage samples, and more samples; a frame with neither is drawn exactly as before)
    this._jawTarget(this.bokeh.msaa); if (this.bokeh.sppScale > 0 && this.bokeh.sppScale !== 1 && spp > 1) { spp = Math.max(2, Math.round(spp * this.bokeh.sppScale)); ctx.spp = spp; }
    this._jawShutter(ctx, t, spp);
    r.setRenderTarget(this.rtAcc); r.setClearColor(0x000000, 0); r.clear(true, false, false);
    const u = this.accQuad.material.uniforms; u.uWeight.value = 1 / spp; u.uClamp.value = this.sampleClamp;
    // v11 uhd: the fill blur's largest radius (40 px) and the obscurance's limits were pixels of a 1080 frame
    u.uPx.value = UHD.look(this.height); u.uMaxFill.value = 40 * u.uPx.value;
    // v11 uhd: the shadow maps follow the frame (see _uhdShadows below; nothing at 1080)
    for (let s = 0; s < spp; s++) {
      ctx.sample = s;
      const ts = spp === 1 ? t : t + (ctx.rand(0) - 0.5) * this.lens.shutter / ctx.fps;      // shutter time: stratified, in an order unrelated to the other dimensions
      ctx.ts = ts;
      if (this.onSubframe) this.onSubframe(ts, ctx);

      this._applyLens(ctx, spp === 1);
      // v11 jaw jawlens: (the clamp where a sample is shaded, only while a frame with coverage samples is drawn: see _jawTarget)
      r.toneMappingExposure = this.rtScene.samples > 0 ? this.sampleClamp : 1;
      r.setRenderTarget(this.rtScene); r.autoClear = true; r.setClearColor(0x000000, 1); r.render(this.scene, this.camera);
      // v11 jaw jawlens:
      r.toneMappingExposure = 1;
      let vol = null; if (this.volumetric) vol = this.volumetric.render(r, ctx);
      u.tScene.value = this.rtScene.texture; u.tVol.value = vol; u.uHasVol.value = vol ? 1 : 0; u.tDepth.value = this.rtScene.depthTexture;
      const L = this.lens, P0 = this.camera.projectionMatrix.elements[0];
      u.uCocScale.value = spp > 1 ? this.fillBlur / Math.sqrt(spp) * (this.width / 2) * P0 * (L.focal * 0.001) / (2 * L.fstop) * L.bokehScale : 0;
      u.uInvFocus.value = 1 / Math.max(L.focus, 0.05); u.uNear.value = this.camera.near; u.uFar.value = this.camera.far; u.uRot.value = (this.lensPattern === 'fixed' ? (ctx.lensIndex * 0.6180339887498949) % 1 : ctx.rand(5)) * 6.2831853;
      u.uFillLod.value = this.fillMips ? 1 : 0; u.uTexel.value.set(1 / this.width, 1 / this.height); u.uAniso.value.set(1 / L.squeeze, 1);
      u.uProjInv.value.copy(this.camera.projectionMatrixInverse); u.uProjScale.value = P0 * this.width / 2; u.uAoRadius.value = this.ao.radius; u.uAoIntensity.value = this.ao.intensity; u.uAoPower.value = this.ao.power;
      // v11 jaw jawlens:
      this._jawFill(u, ctx, spp);
      r.setRenderTarget(this.rtAcc); r.autoClear = false; this.accQuad.render(r); r.autoClear = true;
    }
    // v11 jaw jawlens: (the black units alone, for their line of light: only when the film asks for it this frame)
    this.look.bar = this.look.params.streakMask > 0 ? this._jawBars(ctx, t, spp) : null;
    if (this.overlayUsed) this.overlayTexture.needsUpdate = true;
    this.look.render({ input: this.rtAcc.texture, overlay: this.overlayUsed ? this.overlayTexture : null, frame: ctx.frame, time: t });
    r.getContext().flush();
    this.stats = { ms: performance.now() - t0, spp, calls: r.info.render.calls, triangles: r.info.render.triangles, t };
    return this.stats;
  }
}
