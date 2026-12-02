// sky.js (v11 owner27 sky). THE SKY OF THIS WORLD: a night of deep space over the city. The owner, 30 Nov 21:50 (TWENTY-SEVENTH BLOCK): "It shouldn't just be a
// gray sky. It should be a universe of stars and galaxies, something that's just insanely futuristic ... a magnificent shot of a large-ass moon and stars,
// something that literally takes your breath". All of it is a function of a direction, in code: nothing is a picture, nothing is copied from one.
//
//   SKY_UNIFORMS   added to air/world.js WORLD.uniforms (so the dome, the environment every wet surface mirrors, and the beads of the hanging rain all have them)
//   SKY_GLSL       o2SkyDeep(dir, t, moonDisc): what air/world.js o2Sky returns while uSkyOn is 1 (it is put into WORLD_GLSL after the noise functions)
//   SKY_PLACE      where each thing stands: [yaw to the RIGHT of +Z as flight.js has it, elevation] in degrees (?k={"o2Sky":{"moon":[-160,57], ...}}: the builder's looks)
//   skyLevels(w, K)   the levels at a weight w of the hold (0: any other frame of the opening; 1: the lens is on the sky): the eye opens (src/open2/place.js)
//
// WHAT IS IN IT (far to near)
//   THE STARS      three layers on the faces of a cube (so that no star is cut by a cell): ~900 bright ones with colour (red giants to blue-white) and four-point
//                  glints on the brightest, ~14,000 middling, ~130,000 faint; three times as dense in the galaxy's band; they go out in the low air of the city
//   THE GALAXY     the band of this world's own galaxy, edge-on, rising from behind the far Registers: a warm bulge, a blue-white disc of star clouds, dust lanes
//                  that cut it, pink knots of glowing gas
//   A NEBULA       a faint cloud of gas: teal body, magenta filaments
//   OTHER GALAXIES one near spiral seen at a slant (arms, a warm core, knots) and a scatter of far ones as small smudges
//   THE RINGED ONE a small far planet with a ring, lit by the same sun as the moon
//   THE MOON       HUGE (22 degrees across). v11 owner27 skyr2: made again (skMoonSurf): basins, seas as lava gathered in them, eight sizes of crater each with
//                  its own radius, depth and age, three ray systems, shadows in the craters at the terminator; HALF lit, from the left; the night half in
//                  earthshine and LIVED ON (hubs and strings of lamps); a glow round it in the thin air
//   THE LANE       v11 owner27 skyr2: a ragged string of ships with short trails, from the far city up to the hub on the moon's night side, moving along it
//   HIGH CLOUD     thin streaks, very high, lit from below by the city (warm, low down) and silver near the moon
//   and what the place's own sky had low down: the last blue behind the wall's left shoulder, the wall's white and the sodium of the apron in the low air.
// THE MOON'S DISC DOES NOT STAND WHERE THE MOON'S LIGHT COMES FROM (map.js MOON: elevation 43, behind the tower's limb as seen from the hanging rain, where a disc this
// size would be all but hidden by the older Register): it stands 15 degrees from it, above that Register's crown. The light, its shadows and the cell's shaft are
// untouched. A smoothstep is never written with its edges the wrong way round (on the farm's cards that is 0).
import * as THREE from 'three';
import { SKY_ON, SKY_LOOK } from './skycut.js';
// v11 owner27 skyr9: (the moon's own GLSL lives in sky/moon.js now: split to the letter)
import { moonGLSL } from './sky/moon.js';

const DEG = Math.PI / 180, dirOf = ([yaw, el]) => [-Math.sin(yaw * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), Math.cos(yaw * DEG) * Math.cos(el * DEG)];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const basis = d => { const x = nrm(cross(d, [0, 1, 0])); return [x, cross(x, d)]; };      // right and up of a lens that looks along d
const rot2 = (x, y, a) => [[x[0] * Math.cos(a) + y[0] * Math.sin(a), x[1] * Math.cos(a) + y[1] * Math.sin(a), x[2] * Math.cos(a) + y[2] * Math.sin(a)], [-x[0] * Math.sin(a) + y[0] * Math.cos(a), -x[1] * Math.sin(a) + y[1] * Math.cos(a), -x[2] * Math.sin(a) + y[2] * Math.cos(a)]];
export const SKY_PLACE = { moon: [-147, 56] /* v11 owner27 skyr3: (was [-160.5, 58]: there it sat square on the old Register's crown, "like a ball on a stick": the director's fault hunt. Now 7 degrees to the right of that tower's axis and lower: the crown's right shoulder cuts into its lower left limb, on purpose) */, moonR: 0.19, sun: [-0.84, 0.44, 0.03] /* v11 owner27 skyr2: (was [0.86, 0.40, 0.24]: three fifths lit, from the right. Now half lit from the LEFT: the terminator runs down the middle of the disc, where its relief is largest in the frame, and the night half faces the galaxy) */, planet: [-177, 68.5], planetR: 0.024, bandA: [-118, 28], bandB: [-150, 78], core: [-126, 38], spiral: [-177.5, 45], spiralSize: 0.070, spiralTilt: 1.15, nebula: [-137, 52], lane0: [-124, 23], laneHub: [0.40, -0.06], hubs: [[0.40, -0.06], [0.66, 0.36], [0.24, 0.50], [0.78, -0.22], [0.16, -0.36]], craters: [[-0.50, 0.10], [-0.20, 0.42], [-0.66, 0.50], [-0.14, 0.02]], craterK: 1, roadK: 1, craft: [-0.36, 0.70], level: 6.6, orbit: 0, spiral2: [20, 50], nebula2: [-18, 38], ...(SKY_LOOK.place || {}) };
// v11 owner27 skyr3 (the owner, 1 Dec 00:40: "magnificent, but should [be] breathtaking": SCALE, COLOUR, LIGHT): A COLOSSAL BODY. Two compositions, chosen by
// ?k={"o2Sky":{"comp":"A"|"B"}} (default A; "0" = the sky as round 2 left it, with this round's small things):
//   A  THE LIVED-ON MOON MADE VAST: 60 degrees across, low in the south-east behind the old Registers: a lit crescent on the limb that crosses the frame, the
//      rest night: indigo in earthshine, gold with its cities; a thin blue rim of air; and round it AN ORBITAL RING THAT WAS BUILT: two rails of steel and a string
//      of lamps, sweeping across the frame. The ringed planet stays small and far.
//   B  THE RINGED PLANET MADE THE GIANT (banded violet and lavender, its own wide rings), the lived-on moon small beside it.
// In both: the galaxy's band is laid again: it rises at yaw -200, climbs through the top of the hold's frame (its core over the giant's limb) and goes over to the east:
// it never enters the part of the sky behind the subway intro's mast (yaw -240 .. -205, up to 60 degrees: lab/v11/holo/ARCH.md: the head is at yaw -220, 45 up, from
// the line), which holds nothing but stars.
const COMP = String(SKY_LOOK.comp ?? 'A');
if (COMP === 'A') Object.assign(SKY_PLACE, { moon: [-130, 40], moonR: 0.52, sun: [-0.74, 0.36, -0.57], planet: [-158, 79], planetR: 0.024, laneHub: [-0.20, 0.42],
  hubs: [[-0.20, 0.42], [0.10, 0.66], [0.22, 0.25], [-0.05, 0.05], [0.45, 0.55]], craters: [[-0.55, 0.74], [-0.82, 0.34], [-0.20, 0.93], [-0.45, 0.50]], craterK: 0.55, roadK: 0.24, craft: [-0.30, 0.80], level: 4.6, orbit: 1 }, SKY_LOOK.place || {});
if (COMP === 'B') Object.assign(SKY_PLACE, { planet: [-130, 40], planetR: 0.50, moon: [-172, 70], moonR: 0.10 }, SKY_LOOK.place || {});
if (COMP !== '0') Object.assign(SKY_PLACE, { bandA: [-166, 64], bandB: [-110, 75], core: [-150, 70.7], nebula: [-178, 55], spiral: [-60, 30], lane0: COMP === 'A' ? [-124, 23] : [-150, 24] }, SKY_LOOK.place || {});
const P = SKY_PLACE, M = dirOf(P.moon), [MX, MY] = basis(M), A = dirOf(P.bandA), B = dirOf(P.bandB), POLE = nrm(cross(A, B));
const CORE = (() => { const c = dirOf(P.core), k = dot(c, POLE); return nrm([c[0] - POLE[0] * k, c[1] - POLE[1] * k, c[2] - POLE[2] * k]); })(), BT = cross(POLE, CORE);      // the core, on the band; the band's own direction there
const G = dirOf(P.spiral), [GX, GY] = (() => { const [x, y] = basis(G); return rot2(x, y, P.spiralTilt); })(), NB = dirOf(P.nebula), SUN = nrm(P.sun);
// v11 owner27 skyr3: the hubs of the moon's night half (its own frame: x right, y up, z to the lens), the northern things, the station off the night limb
const onDisc = ([x, y]) => [x, y, Math.sqrt(Math.max(1 - x * x - y * y, 0))], HUBS = P.hubs.map(onDisc), CRAT = P.craters.map(onDisc);
const G2 = dirOf(P.spiral2), [G2X, G2Y] = (() => { const [x, y] = basis(G2); return rot2(x, y, 0.6); })(), NB2 = dirOf(P.nebula2);
// v11 owner27 skyr5: THE TETHER: from the far city straight up to the orbital ring's nearer end (the ring's end stands 1.53 radii from the moon's middle along its long axis:
// the same numbers as the ring's in the shader: CR -0.819, SR 0.574); and THE SKY'S LIGHT, for whoever lights a thing by it (place.js rig.skyLight)
const STORM = onDiscPt(0.36, 0.42);      // v11 owner27 skyr9: (the lane's, the station's and the tether's own numbers are out with their retired GLSL)
function onDiscPt(x, y) { return [x, y, Math.sqrt(Math.max(1 - x * x - y * y, 0))]; }
/** the sky's light: `crescent` (towards the lit limb's middle: a hard, warm-white light) and `night` (towards the moon's middle: a broad indigo one); unit vectors in O2 axes,
 *  lux on the film's scale (the film's moonlight, map.js MOON, is 15) */
/** v11 owner27 skyr7: the sun as the moon sees it, at the film's first frame (the phase turns it about the moon's own up) */
export const SKY_SUN0 = SUN.slice();
export const SKY_LIGHT = (() => { const s2 = Math.hypot(SUN[0], SUN[1]) || 1, a = 0.78 * P.moonR, to = nrm([0, 1, 2].map(i => M[i] * Math.cos(a) + Math.sin(a) * (SUN[0] / s2 * MX[i] + SUN[1] / s2 * MY[i])));
  return { big: P.moonR > 0.3, crescent: { to, color: [1.0, 0.93, 0.82], lux: 5 }, night: { to: M.slice(), color: [0.50, 0.53, 1.0], lux: 1.3 }, gold: { color: [1.0, 0.72, 0.26], lux: 12 }, moon: { to: M.slice(), radius: P.moonR } }; })();
const v3 = a => `vec3(${a.map(x => x.toFixed(6)).join(', ')})`, fl = x => (Number.isInteger(x) ? x + '.0' : String(x));

export const SKY_UNIFORMS = {
  uSkyOn: { value: SKY_ON ? 1 : 0 },
  uSkyLv: { value: new THREE.Vector4(1, 1, 1, 1) },
  uSkySun: { value: new THREE.Vector3(SUN[0], SUN[1], SUN[2]) },
  uSkyEye: { value: new THREE.Vector3() }, uSkyUnder: { value: new THREE.Vector4(0, 0, 0, 0) }, uSkyUnderC: { value: new THREE.Vector3(1, 1, 1) }, uSkyDeck: { value: 0 }, uSkyHead: { value: new THREE.Vector4(0, 0, 0, 0) }, uSkyFront: { value: -1 } /* v11 owner27 skyr9 */, uSkyTurn: { value: new THREE.Vector2(1, 0) }, uSkyTilt: { value: new THREE.Vector4(1, 0, 1, 0) }, uSkyRoll: { value: new THREE.Vector4(0, 1, 0, 0) } /* v11 holocut */, uSkyHC: { value: new THREE.Vector4(1, 1, 0, 0) } /* v11 holocut r2 */, uSkyB0: { value: new THREE.Vector4(1, 0, 0, 0) }, uSkyB1: { value: new THREE.Vector3(0, 1, 0) }, uSkyB2: { value: new THREE.Vector3(0, 0, 1) } /* v11 holocut r3 */ /* v11 owner10 holosky */ /* v11 owner27 skyr11: (cos, sin of the deep sky's turn about the upright) */,      // v11 owner27 skyr8      // v11 owner27 skyr7
  uSkyMk: { value: 0 }, uSkyCl: { value: 1 },      // v11 owner27 skyr6: the moon's strength in the mirrors (0: 0.4 of itself, 1: whole); the cloud's level
  uSkyT: { value: 0 },      // v11 owner27 skyr5
  uSkyGold: { value: 0 },      // v11 owner27 skyr4: the gold burst (0 .. 1)
  uSkyLt: { value: 1 }, uSkyRg: { value: 1 },      // v11 owner27 skyr2: the lights of the moon's night side; the lane of ships      // the stars, the galaxy and the gas, the moon, the night's own blue
};
/** the levels at a weight w of the hold: [stars, galaxy and gas, moon, the night's blue] */
/** v11 owner27 skyr2: the two new things' levels at the hold's weight w: [the moon's lights, the lane of ships] */
export function skyExtras(w, K = {}) { return [(K.lights ?? 1) * (0.55 + 0.45 * w), (K.lane ?? 1) * (0.5 + 0.5 * w)]; }
export function skyLevels(w, K = {}) { const s = K.stars ?? 1, g = K.galaxy ?? 1, m = K.moon ?? 1, n = K.night ?? 1, up = K.open ?? 1.0;
  return [s * (1 + 0.9 * up * w), g * (1 + 0.8 * up * w), m * (1 + 0.2 * up * w), n * (1 - 0.47 * w)]; }

export const SKY_GLSL = /* glsl */`
uniform float uSkyOn, uSkyLt, uSkyRg, uSkyGold, uSkyT, uSkyMk, uSkyCl; uniform vec4 uSkyLv;
uniform vec3 uSkySun, uSkyEye, uSkyUnderC; uniform vec4 uSkyUnder, uSkyHead; uniform float uSkyDeck, uSkyFront; uniform vec2 uSkyTurn; uniform vec4 uSkyTilt; /* v11 owner10 holosky */ uniform vec4 uSkyRoll; /* v11 holocut */ uniform vec4 uSkyHC; /* v11 holocut r2 */ uniform vec4 uSkyB0; uniform vec3 uSkyB1, uSkyB2; /* v11 holocut r3 */      // v11 owner27 skyr8: the cloud deck (its level; the lens's place, O2 metres; the light under it: place xyz and lux, colour)      // v11 owner27 skyr7: THE PHASE: the sun as the moon sees it (its own frame: x right, y up, z to the lens): a uniform now (place.js rig.skyPhase turns it), where it was a constant
#define SK_SUN uSkySun      // v11 owner27 skyr5: uSkyT: the film's own seconds (the page's time), for what lives in the sky: the place's clock all but stands in the hold and in the subway insert      // v11 owner27 skyr2: uSkyLt: the lights of the moon's night side; uSkyRg: the lane of ships
// 1: all of it. 0: a caller that only wants the sky as a broad light (the mirror of it on a far Register's skin, on the far ground): no stars, no fine detail
float skLod = 1.0;
const vec3 SK_M = ${v3(M)}, SK_MX = ${v3(MX)}, SK_MY = ${v3(MY)};
const vec3 SK_POLE = ${v3(POLE)}, SK_CORE = ${v3(CORE)}, SK_BT = ${v3(BT)}, SK_G = ${v3(G)}, SK_GX = ${v3(GX)}, SK_GY = ${v3(GY)}, SK_NB = ${v3(NB)};
const float SK_MR = ${fl(P.moonR)}, SK_GS = ${fl(P.spiralSize)};
// v11 owner27 skyr6: (THE HOLD WAS FULL: three of the sky's own things are out by default: the lane of five small craft, the station off the night limb, the small ringed planet:
//   ?k={"o2Sky":{"place":{"lane":1,"station":1,"smallPlanet":1}}} brings each back. The close craft on the crescent stays.)
const vec3 SK_CRES = ${v3(SKY_LIGHT.crescent.to)};
const vec3 SK_STORM = ${v3(STORM)};      // v11 owner27 skyr5: the tether's foot on the horizon and its head on the ring; the storm's place on the night side
const vec3 SK_G2 = ${v3(G2)}, SK_G2X = ${v3(G2X)}, SK_G2Y = ${v3(G2Y)}, SK_NB2 = ${v3(NB2)};      // v11 owner27 skyr3: the northern spiral and gas; the station in orbit
float skH(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 skH3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float skN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(skH(i), skH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(skH(i + vec3(0.0, 1.0, 0.0)), skH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(skH(i + vec3(0.0, 0.0, 1.0)), skH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(skH(i + vec3(0.0, 1.0, 1.0)), skH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }
float skF(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * skN(p); p = p * 2.02 + vec3(13.1, 7.7, 3.3); a *= 0.5; } return s; }
// how much of the galaxy's band stands in a direction (its disc and its bulge): the stars are denser there
float skBandW(vec3 d) { float b = dot(d, SK_POLE), l = atan(dot(d, SK_BT), dot(d, SK_CORE)), along = 0.5 + 0.5 * cos(l), wd = mix(0.055, 0.115, along * along);
  return clamp(exp(-b * b / (wd * wd)) * (0.36 + 0.64 * along * along * along) /* v11 owner27 skyr3: (the far arm's floor was 0.22: the band is seen whole in the north now) */ + exp(-(l * l / 0.060 + b * b / 0.011)), 0.0, 1.5); }
// one layer of stars: a grid of n x n cells on each face of a cube; a cell holds a star with the chance dens (made even over the face, and 5 times as likely in
// the galaxy's band); rad: its radius (radians). Everything of a star (whether it is, how bright, its colour) is found from ITS OWN place, never from the pixel's:
// until the finals its chance and its magnitude came from the pixel's, and a bright star near the band was a wedge of light (seen in look 3)
vec3 skStars(vec3 d, float n, float dens, float seed, float rad, float gain, float glint) {
  vec3 a = abs(d); vec2 uv; float face;
  if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; face = d.x > 0.0 ? 0.0 : 1.0; }
  else if (a.y >= a.z) { uv = d.xz / a.y; face = d.y > 0.0 ? 2.0 : 3.0; }
  else { uv = d.xy / a.z; face = d.z > 0.0 ? 4.0 : 5.0; }
  vec2 g = (uv * 0.5 + 0.5) * n, id = clamp(floor(g), vec2(0.0), vec2(n - 1.0));
  vec3 h = skH3(vec3(id, face * 37.0 + seed));
  vec2 c = (id + 0.2 + 0.6 * h.xy) / n * 2.0 - 1.0;
  vec3 sd = face < 0.5 ? vec3(1.0, c.x, c.y) : face < 1.5 ? vec3(-1.0, c.x, c.y) : face < 2.5 ? vec3(c.x, 1.0, c.y) : face < 3.5 ? vec3(c.x, -1.0, c.y) : face < 4.5 ? vec3(c.x, c.y, 1.0) : vec3(c.x, c.y, -1.0);
  sd = normalize(sd); vec3 e = d - sd; float ang = length(e);
  if (ang > rad * 4.0 + glint * 6.0) return vec3(0.0);
  float nc = max(dot(sd, SK_G2), 0.0); nc = nc * nc * nc * nc;      // v11 owner27 skyr3: (the northern sky has no band: a cloud of stars stands round the Neighbour)
  float w = 1.0 + dot(c, c), p = min(dens * (0.42 + 2.2 * skBandW(sd) + 1.5 * nc) * w * sqrt(w) * 0.19245, 1.0);
  if (h.z >= p) return vec3(0.0);
  float m = fract(h.z * 913.7 + h.x * 3.1), m2 = fract(h.z * 371.3 + h.y * 5.7);
  float I = 0.05 + 0.45 * m * m * m + 6.0 * pow(m, 22.0);                                   // many faint, few bright
  vec3 col = m2 < 0.5 ? mix(vec3(1.0, 0.58, 0.32), vec3(1.0, 0.92, 0.82), m2 * 2.0) : mix(vec3(1.0, 0.92, 0.82), vec3(0.58, 0.74, 1.0), m2 * 2.0 - 1.0);
  float x = ang / rad, s = exp(-x * x);
  if (glint > 0.0 && m > 0.86) {                                                             // the brightest: a soft halo and a four-point glint
    vec3 ex = normalize(cross(sd, vec3(0.31, 0.92, 0.24))), ey = cross(sd, ex); float u = dot(e, ex), v = dot(e, ey), k = (m - 0.86) / 0.14, L = glint * (0.5 + k);
    s += 0.10 * exp(-ang / (rad * 2.6)) + 0.22 * k * (exp(-abs(u) / L) * exp(-v * v / (rad * rad * 0.16)) + exp(-abs(v) / L) * exp(-u * u / (rad * rad * 0.16)));
  }
  return col * (I * s * gain);
}
// this world's own galaxy, seen from inside it: bandW (out): how much of the band stands in this direction (the stars are denser there)
vec3 skGalaxy(vec3 d, out float bandW) {
  float b = dot(d, SK_POLE), lc = dot(d, SK_CORE), l = atan(dot(d, SK_BT), lc), along = 0.5 + 0.5 * cos(l);
  float wd = mix(0.055, 0.115, along * along), disc = exp(-b * b / (wd * wd)) * (0.36 + 0.64 * along * along * along) /* v11 owner27 skyr3: (the far arm's floor was 0.22: the band is seen whole in the north now) */;
  float bulge = exp(-(l * l / 0.060 + b * b / 0.011));
  bandW = clamp(disc + bulge, 0.0, 1.5);
  vec3 blue = mix(vec3(0.50, 0.66, 1.0), vec3(0.72, 0.52, 1.0), smoothstep(0.35, 0.65, skN(d * 6.0 + 4.0))) /* v11 owner27 skyr3: (blue to violet along it) */, warm = vec3(1.0, 0.80, 0.55);
  if (skLod < 0.5) return blue * disc * 0.30 + warm * bulge * 0.8;
  float cn = skF(d * 9.0 + vec3(3.0, 1.0, 7.0)), dn = skF(d * 15.0 + vec3(4.1, 9.2, 1.7) + 1.6 * cn), fine = skF(d * 46.0 + 2.0 * dn);
  // the dust: lanes that hug the middle of the band and fray away from it
  float lane = smoothstep(0.47, 0.58, dn) * exp(-b * b / (wd * wd * 0.30)) + (1.0 - smoothstep(0.003, 0.010 + 0.034 * fine, abs(b - 0.10 * (cn - 0.47) - 0.035 * (skN(d * 31.0) - 0.5) - 0.004))) * (0.35 + 0.65 * along) * smoothstep(0.28, 0.46, fine + 0.22);
  lane = clamp(lane, 0.0, 1.0);
  vec3 col = blue * disc * (0.10 + 3.6 * cn * cn * cn * 2.0) * (0.55 + 1.0 * fine) + warm * bulge * (0.55 + 1.3 * cn) * (0.45 + 1.1 * fine);
  col *= mix(vec3(1.0), vec3(0.13, 0.085, 0.07), lane * 0.96) * (1.0 - 0.45 * smoothstep(0.50, 0.66, skF(d * 4.3 + vec3(8.0, 3.0, 1.0))) * exp(-b * b / (wd * wd * 1.6)));      // (and broad clouds of it)                                 // dust dims and reddens
  col += vec3(0.10, 0.75, 0.80) * smoothstep(0.55, 0.75, skF(d * 7.0 + 9.0)) * disc * 0.30 * (1.0 - lane);      // v11 owner27 skyr3: (teal gas along it)
  col += vec3(1.0, 0.25, 0.42) * smoothstep(0.80, 0.92, skN(d * 41.0)) * disc * 0.9 * (1.0 - lane) * smoothstep(0.35, 0.60, cn);      // knots of glowing gas
  return col;
}
// a faint cloud of gas
vec3 skNebula(vec3 d) {
  float a = dot(d, SK_NB), fall = smoothstep(0.93, 0.992, a); if (fall <= 0.0) return vec3(0.0);
  vec3 q = d * 8.0 + vec3(2.3, 5.1, 8.7); float w1 = skF(q), w2 = skF(q * 2.1 + 3.0 * w1 + 11.0), x = (w2 - 0.48) / 0.085, fil = exp(-x * x), body = smoothstep(0.42, 0.68, w1), hole = smoothstep(0.40, 0.56, skF(q * 3.3 + 5.0));
  return (vec3(0.95, 0.20, 0.40) * body * (0.35 + 0.65 * fil) * 0.60 + vec3(0.10, 0.60, 0.80) * (1.0 - body) * fil * 0.38) * fall * (0.35 + 0.65 * hole);
}
// v11 owner27 skyr3: the northern cloud of gas: wider and cooler than the southern one (blue, with rose edges)
vec3 skNebula2(vec3 d) {
  float a = dot(d, SK_NB2), fall = smoothstep(0.80, 0.975, a); if (fall <= 0.0) return vec3(0.0);
  vec3 q = d * 6.0 + vec3(8.3, 1.1, 4.7); float w1 = skF(q), w2 = skF(q * 2.3 + 3.0 * w1 + 5.0), x = (w2 - 0.48) / 0.07, fil = exp(-x * x), body = smoothstep(0.42, 0.68, w1);
  return (vec3(0.14, 0.40, 0.95) * body * (0.4 + 0.6 * fil) * 0.80 + vec3(0.80, 0.25, 0.50) * (1.0 - body) * fil * 0.22) * fall;
}
// the near spiral, seen at a slant
// v11 owner27 skyr3: (it takes its place, its size and its slant now: there are two)
vec3 skSpiral(vec3 d, vec3 G_, vec3 GX_, vec3 GY_, float size, float slant) {
  if (dot(d, G_) < cos(min(size * 2.4, 1.2))) return vec3(0.0);
  vec2 p = vec2(dot(d, GX_), dot(d, GY_)) / size; p.y /= slant; float r = length(p), th = atan(p.y, p.x);
  float arm = 0.5 + 0.5 * cos(2.0 * (th - 2.7 * log(r + 0.05))); arm *= arm;
  float n = skF(vec3(p * 4.0, 1.7)), n2 = skN(vec3(p * 17.0, 3.0));
  float disc = exp(-r * 2.3) * (0.20 + 1.5 * arm * (0.4 + 1.2 * n)) * (1.0 - smoothstep(1.3, 2.0, r));
  vec3 col = vec3(0.56, 0.70, 1.0) * disc + vec3(1.0, 0.84, 0.60) * (2.6 * exp(-r * r * 38.0) + 0.5 * exp(-r * 5.0));
  col += vec3(1.0, 0.32, 0.48) * arm * smoothstep(0.62, 0.86, n2) * exp(-r * 2.0) * 0.8;
  return col * 0.85;
}
// the far ones: small slanted smudges
vec3 skFar(vec3 d) {
  vec3 a = abs(d); vec2 uv; float face;
  if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; face = d.x > 0.0 ? 0.0 : 1.0; } else if (a.y >= a.z) { uv = d.xz / a.y; face = d.y > 0.0 ? 2.0 : 3.0; } else { uv = d.xy / a.z; face = d.z > 0.0 ? 4.0 : 5.0; }
  float n = 9.0; vec2 g = (uv * 0.5 + 0.5) * n, id = clamp(floor(g), vec2(0.0), vec2(n - 1.0)); vec3 h = skH3(vec3(id, face * 11.0 + 91.0));
  if (h.z > 0.55) return vec3(0.0);
  vec2 q = (g - id - 0.25 - 0.5 * h.xy) * (2.0 / n); float an = h.z * 40.0, cs = cos(an), sn = sin(an); q = vec2(q.x * cs + q.y * sn, -q.x * sn + q.y * cs);
  float sz = 0.0035 + 0.008 * h.x * h.y, r2 = dot(q * vec2(1.0, 1.5 + 1.6 * h.y), q * vec2(1.0, 1.5 + 1.6 * h.y)) / (sz * sz);
  return mix(vec3(1.0, 0.82, 0.62), vec3(0.62, 0.74, 1.0), h.x) * (0.9 * exp(-r2) + 0.6 * exp(-r2 * 9.0));
}
// v11 owner27 skyr8: (RETIRED, with pairs that prove no pixel changes: skBody and skGiant (the small ringed planet, composition B), the lane of five craft, the station, the far
//   city, the tether: each was a switch that was off. Their code is in live's history up to skyr7 and in lab/v11/fix/skyr7/tree.)
${moonGLSL({ v3, fl, P, CRAT, HUBS })}
float skCirrus(vec3 d, float t) { float y = max(d.y, 0.0) + 0.16; vec2 uv = d.xz / y; uv = vec2(uv.x * 0.8 + uv.y * 0.6, -uv.x * 0.6 + uv.y * 0.8) * vec2(0.50, 2.3) + vec2(0.018, 0.004) * t;
  float n = o2fbm(uv + 1.7 * o2fbm(uv * 0.6 + 4.0)); return smoothstep(0.56, 0.86, n) * (0.22 + 0.78 * exp(-max(d.y, 0.0) * 2.6)) * 0.7; }
vec3 o2SkyDeep(vec3 d, float t, float moonDisc) {
  float e = d.y, e0 = max(e, 0.0), low = exp(-e0 * 5.0), west = clamp(0.5 + 0.5 * dot(normalize(vec3(d.x, 0.0, d.z) + vec3(1e-5)), O2_WEST), 0.0, 1.0);
  // v11 owner27 skyr11: THE DEEP SKY TURNED about the upright for a scene that wants another part of it behind its picture (rig.skyTurn; (1, 0) = as it stands: every number below is then
  // the same to the bit). dW keeps the world's own direction for what stands in the world: the cloud deck and the head's column
  vec3 dW = d; if (uSkyRoll.w != 0.0) { float rc = cos(uSkyRoll.w), rs = sin(uSkyRoll.w); d = d * rc + cross(uSkyRoll.xyz, d) * rs + uSkyRoll.xyz * dot(uSkyRoll.xyz, d) * (1.0 - rc); } /* v11 holocut: THE DEEP SKY ROLLED about the moon's own middle as it is seen (rig.skyRoll, the hologram's scene only; w = 0 everywhere else: nothing) */ if (uSkyTilt.w != 0.0) { vec3 tA = vec3(uSkyTilt.x, 0.0, uSkyTilt.y); d = d * uSkyTilt.z + cross(tA, d) * uSkyTilt.w + tA * dot(tA, d) * (1.0 - uSkyTilt.z); } /* v11 owner10 holosky: THE DEEP SKY TILTED DOWN (rig.skyTilt, the hologram's scene only; w = 0 everywhere else: this line does nothing) */ d = vec3(uSkyTurn.x * d.x + uSkyTurn.y * d.z, d.y, uSkyTurn.x * d.z - uSkyTurn.y * d.x);
  // v11 owner27 skyr3: COLOUR (the owner: "violet, indigo, teal, with a warm glow at the horizon, not blue-grey"): the night is indigo to violet overhead, a band of
  // teal air stands over the horizon and a warm glow in it behind the city, all the way round (the two lines of "as it was" below still lie on top)
  vec3 c = (vec3(0.026, 0.013, 0.064) + vec3(0.044, 0.040, 0.118) * low) * uWSky.x * uSkyLv.w;      // v11 owner27 skyr4: (more violet: it was (0.017, 0.013, 0.052) + (0.040, 0.046, 0.112) * low)
  c += (vec3(0.030, 0.170, 0.200) * exp(-e0 * 4.2) * (1.0 - exp(-e0 * 16.0)) * 1.25 + vec3(0.56, 0.23, 0.13) * exp(-e0 * 9.0) * 1.55 + vec3(0.36, 0.10, 0.40) * exp(-e0 * 5.0) * 0.62);      // v11 owner27 skyr4: (the warm band and the violet over it: half as strong again)
  // v11 owner27 skyr4: GOLD (rig.skyGold 0 .. 1: the hologram's burst lights the whole sky for a breath): the air itself turns warm, most low down
  c = mix(c, c * vec3(1.35, 0.92, 0.30), uSkyGold) + vec3(0.78, 0.46, 0.07) * (0.05 + 1.0 * low + 0.22 * exp(-e0 * 2.2)) * uSkyGold;      // (the night keeps its depth overhead: gold is in the low air, and the blue goes out of the rest)
  c += (vec3(0.15, 0.29, 0.62) * low * pow(west, 3.0) * 1.25 + vec3(0.26, 0.42, 0.50) * exp(-e0 * 22.0) * pow(west, 6.0) * 0.6) * uWSky.y;      // the last blue (as it was)
  float north = max(d.z, 0.0), sw = max(-0.8 * d.z + 0.3 * d.x, 0.0);
  c += vec3(0.20, 0.24, 0.30) * exp(-e0 * 9.0) * north * north * 0.5 + O2_SODIUM * 0.30 * exp(-e0 * 14.0) * sw * 0.5;           // the place's own light on the low air (as it was)
  float ext = smoothstep(0.015, 0.34, e), am = acos(clamp(dot(d, SK_M), -1.0, 1.0)), ci = skCirrus(d, t), bandW;
  if (uSkyHC.w != 0.0) ci *= uSkyHC.x;      // v11 holocut r2: (the hologram's scene only; w = 0 everywhere else: nothing) the thin high cloud, read in the turned sky's directions, lay as a grey veil over the stars
  // v11 owner27 skyr11: (hk: THE HEAD'S COLUMN FOR THE DEEP SKY TOO (the director: "four-point stars sit a head's width over his head"): while somebody gives a head (uSkyHead), the far
  //  spirals are out and the stars are a quarter as bright in the column of the frame over and behind it, as this lens sees it. 1.0 exactly when nobody does: the opening is untouched)
  float hk = 1.0; if (uSkyHead.w > 0.0) { vec2 hv = uSkyHead.xz - uSkyEye.xz; float hl = length(hv), ah = min(atan(uSkyHead.w, max(hl, 0.01)), 0.22); vec2 hn = hv / max(hl, 0.01);
    hk = mix(1.0, smoothstep(1.3 * ah, 3.0 * ah, asin(clamp(abs(dW.x * -hn.y + dW.z * hn.x), 0.0, 1.0))), smoothstep(1.5 * uSkyHead.w, 4.0 * uSkyHead.w, hl) * smoothstep(-0.25, 0.05, dW.x * hn.x + dW.z * hn.y)); }
  vec3 deep = skGalaxy(d, bandW) * uSkyLv.y;
  if (skLod > 0.5) {
    deep += (skNebula(d) + skSpiral(d, SK_G, SK_GX, SK_GY, SK_GS, 0.40) * hk + skFar(d) * 0.3) * uSkyLv.y;
    // v11 owner27 skyr3: THE NORTHERN SKY (what stands behind the hologram of the subway intro: no moon there, and by the owner's law no bright disc): the NEIGHBOUR, a great
    // spiral seen almost face on, and a second cloud of gas beside the far arm of the band
    deep += (skSpiral(d, SK_G2, SK_G2X, SK_G2Y, 0.205, 0.74) * hk + skNebula2(d)) * uSkyLv.y;
    deep += (skStars(d, 28.0, 0.62, 1.0, 0.0014, 26.0, 0.0050) + skStars(d, 90.0, 0.60, 2.0, 0.0010, 7.0, 0.0) + skStars(d, 260.0, 0.55, 3.0, 0.00085, 3.4, 0.0)) * (uSkyLv.x * uWStars) * (0.25 + 0.75 * hk);
  }
  if (uSkyHC.w != 0.0) { deep *= uSkyHC.y; c *= uSkyHC.w; c += (vec3(0.56, 0.23, 0.13) * exp(-e0 * 9.0) + vec3(0.03, 0.17, 0.20) * exp(-e0 * 4.2) * (1.0 - exp(-e0 * 16.0)) + vec3(0.016, 0.034, 0.110) * exp(-e0 * 2.4)) * uSkyHC.z;
    /* v11 holocut r3: (still the hologram's scene only) hm: the column of the frame round the head, wider than hk's: in it no star is brighter than a faint one (a four-point star stood one head-width beside the head: an ornament), and the second band is at half. THE SECOND BAND: the opening's own galaxy band (dust lanes, warm core) read once more in a direction carried by uSkyB0 .. 2 */
    float hm = 1.0; if (uSkyHead.w > 0.0) { vec2 hv2 = uSkyHead.xz - uSkyEye.xz; float hl2 = length(hv2), ah2 = min(atan(uSkyHead.w, max(hl2, 0.01)), 0.22); vec2 hn2 = hv2 / max(hl2, 0.01); hm = mix(1.0, smoothstep(2.4 * ah2, 5.0 * ah2, asin(clamp(abs(dW.x * -hn2.y + dW.z * hn2.x), 0.0, 1.0))), smoothstep(-0.25, 0.05, dW.x * hn2.x + dW.z * hn2.y)); }
    deep = mix(min(deep, vec3(0.30)), deep, hm);
    if (uSkyB0.w > 0.0) { float bw2; vec3 dB = vec3(dot(uSkyB0.xyz, dW), dot(uSkyB1, dW), dot(uSkyB2, dW)); c += skGalaxy(dB, bw2) * (uSkyLv.y * uSkyB0.w * smoothstep(0.0, 0.14, e) * (0.5 + 0.5 * hm)); } }      // v11 holocut r2: (the hologram's scene only) the stars, the band and the far spirals up; a glow at the horizon, warm at the line, teal over it, deep blue above
  deep = mix(deep, vec3(1.0, 0.72, 0.26) * (dot(deep, vec3(0.30, 0.50, 0.20)) * 2.4), 0.90 * uSkyGold);      // v11 owner27 skyr4: (the galaxy and the stars take the gold)
  c += deep * ext * (1.0 - 0.75 * ci);
  // THE MOON
  // (moonDisc 0: the environment that lights every wet surface of the place: the disc is in it, at 0.4 of itself, so that a moon this size does not light the dark shots)
  { vec2 p = vec2(dot(d, SK_MX), dot(d, SK_MY)) / sin(SK_MR); float r = length(p), cov = dot(d, SK_M) > 0.0 ? 1.0 - smoothstep(0.990, 1.004, r) : 0.0, out_ = max(am - SK_MR, 0.0), mk = mix(mix(0.4, 1.0, uSkyMk), 1.0, clamp(moonDisc, 0.0, 1.0)) * uSkyLv.z;      /* v11 owner27 skyr6: (uSkyMk: in the hold, and when somebody has opened the sky, the wet world mirrors the moon at its full strength) */
    c += uWMoonCol * (0.55 * exp(-out_ / 0.030) + 0.13 * exp(-out_ / 0.13) + 0.03 * exp(-out_ / 0.45)) * (0.6 + 1.6 * ci) * mk * (1.0 - cov);      // its glow in the thin air
    if (cov > 0.0) c = mix(c, skMoonSurf(p / max(r, 1.0)) * (SK_LVL * mk) * (1.0 - 0.22 * ci), cov);
    // v11 owner27 skyr3: (the vast moon) ITS AIR: a thin blue rim inside the limb and a breath of it outside; and THE ORBITAL RING: built, not born: two rails that
    // catch the sun (dark where the moon's own shadow falls across them), a faint web between them, a string of warm lamps all the way round
    if (SK_ORB > 0.5 && dot(d, SK_M) > -0.2) { float mu0s = dot(vec3(p / max(r, 1.0), sqrt(max(1.0 - min(r * r, 1.0), 0.0))), SK_SUN);
      vec3 air = mix(vec3(0.10, 0.34, 0.95), vec3(0.55, 0.85, 1.0), smoothstep(-0.2, 0.3, mu0s)) * (0.25 + 1.3 * smoothstep(-0.35, 0.25, mu0s));
      c += air * mk * (cov * 0.9 * exp(-(1.0 - min(r, 1.0)) / 0.018) + (1.0 - cov) * 0.7 * exp(-max(r - 1.0, 0.0) / 0.014));
      const float K_ = 0.23, CR = -0.819, SR = 0.574; /* (its long axis runs from the upper left to the lower right of the disc: across the hold's frame) */ vec2 q = vec2(p.x * CR + p.y * SR, (-p.x * SR + p.y * CR) / K_); float rr = length(q);
      if (rr > 1.36 && rr < 1.70 && dot(d, SK_M) > 0.35 && !(r < 1.0 && q.y > 0.0)) { float th = atan(q.y, q.x), arcK = 1.0 - smoothstep(-0.10, 0.22, SK_ARC * q.y / rr),      /* v11 owner27 skyr8: (THE RING'S FAR ARC IS OUT: the half that comes back through the gap of sky left of the limb fades out past the ring's end: one arc crosses the frame, not two) */ x1 = (rr - 1.50) / 0.0050, x2 = (rr - 1.565) / 0.0036, xm = (rr - 1.532) / 0.030;
        vec3 Rv = rr * (cos(th) * vec3(CR, SR, 0.0) + sin(th) * vec3(-SR * K_, CR * K_, -0.973)), pe = Rv - SK_SUN * dot(Rv, SK_SUN); float sunlit = (dot(Rv, SK_SUN) < 0.0 && dot(pe, pe) < 1.0) ? 0.04 : 1.0;
        float rails = exp(-x1 * x1) + 0.8 * exp(-x2 * x2), web = exp(-xm * xm) * (0.10 + 0.5 * pow(abs(sin(th * 190.0)), 24.0)), lamps = exp(-xm * xm * 3.0) * pow(max(cos(th * 64.0 - uSkyT * 3.4), 0.0), 26.0) * 1.8;      /* v11 owner27 skyr5: (the ring's lamps run round it) */
        float hide = clamp(rails * 0.9 + web * 0.5, 0.0, 1.0) * arcK; c *= 1.0 - 0.85 * hide * ext;
        c += (vec3(1.0, 0.95, 0.86) * (rails * 3.4 + web * 0.9) * sunlit + vec3(1.0, 0.70, 0.36) * lamps * 5.0) * (mk * ext * arcK); } } }
  // v11 owner27 skyr3: THE LANE, made again (round 2's was a dotted line of small comets): FIVE CRAFT WITH SHAPES on the way up from the far city to the great city on the
  // moon, the nearest 2 degrees long, each with lit windows, a red lamp at its nose, a white strobe on its mast and two blue plumes; and ONE CLOSE, two fifths of the
  // moon's radius long: it crosses the lit face as a black hull with its lights on, and moves a fifth of the radius while the lens holds (parallax against the moon)
  if (skLod > 0.5 && uSkyRg > 0.0) {
    { vec2 pm = vec2(dot(d, SK_MX), dot(d, SK_MY)) / sin(SK_MR), dirc = normalize(vec2(1.0, -0.08)), pc = SK_CRAFT0 + dirc * (0.62 * SK_CRAFT / 0.42 * (t - 2.667))      /* (high on the lit face: the tower's crown hides the low left now) */, rel = pm - pc;
      if (dot(d, SK_M) > 0.0 && dot(rel, rel) < 3.0 * SK_CRAFT * SK_CRAFT) { vec4 k = skCraft(vec2(dot(rel, dirc), dot(rel, vec2(-dirc.y, dirc.x))) / SK_CRAFT, 0.0011 / (SK_CRAFT * SK_MR), t, 11.0); c = c * (1.0 - k.a) + k.rgb * uSkyRg; } }
  }
  // the thin high cloud: lit from below by the city, silver near the moon
  c += (vec3(0.105, 0.076, 0.048) * exp(-e0 * 3.5) + vec3(0.016, 0.020, 0.030) + uWMoonCol * 0.20 * exp(-am * 2.6) + vec3(0.60, 0.40, 0.12) * uSkyGold /* v11 owner27 skyr4: (the high cloud catches it) */) * ci * uWSky.z;
  // v11 owner27 skyr6: REAL CLOUD, crossing the moon: banks of low broken cloud that drift on the film's own seconds, IN FRONT of everything of the sky: thick where they are
  // dark (they hide the stars and the moon's lamps), thin at their edges, and it is the edges that the crescent lights: a silver lining that is brightest towards the
  // crescent; the moon's night side gives the body a little indigo, the city a little warmth low down, and in the burst they are gold
  // v11 owner27 skyr7: (the cloud, made again: round 6's lay as a milky veil over the foot of the lit crescent. Now: BROKEN, THIN wisps (two scales of noise multiplied: a wisp
  //   is where both are high), over the dark sky and the moon's night side; where the moon's surface is LIT they are let through at a seventh only, so that they graze the limb and
  //   never veil it; the body is all but clear and it is the EDGE that is seen: lit by the crescent, a little by the night side, gold in the burst)
  if (uSkyCl > 0.0 && e > 0.02 && dot(d, SK_M) > 0.05) { vec2 pm = vec2(dot(d, SK_MX), dot(d, SK_MY)), q = vec2(pm.x * 0.94 + pm.y * 0.34, (-pm.x * 0.34 + pm.y * 0.94) * 2.7) * 3.6 + vec2(0.090, -0.010) * uSkyT + vec2(3.7, 1.9);
    float n1 = o2fbm(q * 0.9 + 1.6 * o2fbm(q * 0.55 + 2.0)), n2 = o2fbm(q * 3.4 + 5.0), n3 = o2fbm(q * 7.5 + 1.0);
    vec2 pd = pm / sin(SK_MR); float rd = dot(pd, pd), onLit = rd < 1.0 ? smoothstep(-0.10, 0.12, dot(vec3(pd, sqrt(1.0 - rd)), SK_SUN)) : 0.0;
    float dens = smoothstep(0.58, 0.78, n1 + 0.30 * (n2 - 0.5)) * smoothstep(0.40, 0.58, n3) * smoothstep(0.02, 0.16, e) * smoothstep(0.05, 0.35, dot(d, SK_M)) * (1.0 - 0.86 * onLit) * (rd < 1.0 ? 0.10 + 0.90 * smoothstep(0.90, 1.0, rd) : 1.0) /* v11 owner27 skyr8: (the wisps keep off the whole disc now, the lamp fields too: they read as smears over the lamps; and their edges are sharper) */ * uSkyCl;
    float thin = dens * (1.0 - dens) * 4.0, mu = max(dot(d, SK_CRES), 0.0), mm = max(dot(d, SK_M), 0.0);
    vec3 body = vec3(0.018, 0.020, 0.038) + vec3(0.10, 0.11, 0.30) * pow(mm, 3.0) * 0.4 + vec3(0.10, 0.07, 0.045) * exp(-e0 * 4.0);
    vec3 lining = vec3(1.0, 0.95, 0.86) * (0.05 + 1.9 * pow(mu, 9.0) + 0.20 * pow(mm, 5.0)) * thin * (0.5 + 1.0 * n3);
    c = mix(c, body * (0.6 + 0.8 * n2) + vec3(0.62, 0.40, 0.11) * (0.5 + 0.8 * n2) * uSkyGold, dens * 0.45) + lining * (1.0 + 1.5 * uSkyGold) * mix(vec3(1.0), vec3(1.0, 0.74, 0.30), uSkyGold); }
  // v11 owner27 skyr8: THE CLOUD DECK (for the hologram's ten seconds; its level is 0 in the opening's own shots): a broken layer 320 m over the ground, a real place in the air
  // (it is found where the ray from the lens meets that height, so it has parallax as the lens moves and drifts on the film's seconds); it is open towards the moon. It is LIT FROM
  // BELOW: by the city (warm, always), by whatever stands under it (uSkyUnder: the hologram's figure: its light falls off with the square of the distance and the angle, so the deck
  // glows over the figure and goes dark away from it) and by the gold burst (uSkyGold: a ring of gold spreading under the deck from the same place); its thin edges take the crescent
  // v11 owner27 skyr10: THE DECK WITH FORM. Two layers now (a higher, thinner one at 560 m behind the one at 320 m: they slide against each other as the lens moves), and the light under
  // them has a SIDE: the cloud is read once more a step towards the pool of light: where it is thinner that way the flank faces the light and is bright, where it is thicker the light is
  // behind a neighbour and the cloud is dark: lit flanks, dark hollows, a bright rim on the side of the pool (the figure's light and the gold both; the city's dim warm glow is flat as before).
  // uSkyHead (round 9): no light under the cloud in the column over and behind the head, as this lens sees it; uSkyFront: the gold front's radius (below 0: 900 x gold)
  if (uSkyDeck > 0.0 && e > 0.03) for (int L = 1; L >= 0; L--) { float H = L == 0 ? 320.0 : 560.0, sc = L == 0 ? 430.0 : 690.0, lv = L == 0 ? 1.0 : 0.55, tt = (H - uSkyEye.y) / e; vec3 cp = uSkyEye + dW * tt;
    vec2 q = cp.xz / sc + vec2(0.012, 0.004) * uSkyT * (L == 0 ? 1.0 : 0.6) + vec2(1.3, 6.1) + float(L) * vec2(7.7, 3.1), qw = q + 1.5 * o2fbm(q * 0.6 + 3.0);
    float n1 = o2fbm(qw), n2 = o2fbm(q * 3.2 + 9.0), n3 = o2fbm(q * 8.0 + 2.0);
    vec2 dv = cp.xz - uSkyUnder.xz; float hh = max(H - uSkyUnder.y, 1.0), fall = hh * hh / (dot(dv, dv) + hh * hh); fall *= sqrt(fall);
    float keep = 1.0; vec2 gv = dv; if (uSkyHead.w > 0.0) { vec2 hv = uSkyHead.xz - uSkyEye.xz; float hl = length(hv), ah = min(atan(uSkyHead.w, max(hl, 0.01)), 0.22); vec2 hn = hv / max(hl, 0.01); float daz = asin(clamp(abs(dW.x * -hn.y + dW.z * hn.x), 0.0, 1.0)), fw = smoothstep(-0.25, 0.05, dW.x * hn.x + dW.z * hn.y);
      /* (skyr10: the column is measured as the angle from the upright plane through the lens and the head, not as azimuth: azimuth pinches overhead and gave the column a hard edge when the lens looks steeply up; and it is the column on the head's side only) */
      keep = mix(1.0, smoothstep(1.5 * ah, 3.5 * ah, daz), smoothstep(1.5 * uSkyHead.w, 4.0 * uSkyHead.w, hl) * fw); gv = cp.xz - uSkyHead.xz; }
    float gfall = hh * hh / (dot(gv, gv) + hh * hh); gfall *= sqrt(gfall);
    float lit = step(0.001, uSkyUnder.w) + step(0.001, uSkyGold), relief = 1.0;
    if (lit > 0.0) { vec2 lp = -dv / max(length(dv), 1.0); float n1s = o2fbm(qw + lp * (70.0 / sc)), n2s = o2fbm((q + lp * (22.0 / sc)) * 3.2 + 9.0); relief = mix(1.0, clamp(0.55 + 2.6 * (n1 - n1s) + 1.1 * (n2 - n2s), 0.06, 1.8), smoothstep(50.0, 200.0, length(dv))); }      // (no side right over the pool's own middle: the direction to it has none there)
    float cov = smoothstep(0.40, 0.62, n1 + 0.25 * (n2 - 0.5) + 0.20 * fall * keep * step(0.001, uSkyUnder.w)) * (1.0 - 0.80 * smoothstep(0.50, 0.93, dot(d, SK_M))) * smoothstep(0.03, 0.14, e) * (1.0 - smoothstep(2600.0, 6500.0, tt));      // (the deck is a little fuller over whatever lights it)
    float dens = cov * (0.55 + 0.45 * n3) * uSkyDeck * lv, thin = dens * (1.0 - dens) * 4.0;
    float ringG = uSkyFront < 0.0 ? exp(-pow((sqrt(dot(gv, gv)) - 900.0 * uSkyGold) / 260.0, 2.0)) * (1.0 - uSkyGold) : exp(-pow((sqrt(dot(gv, gv)) - uSkyFront) / 130.0, 2.0)) * 1.6 * (0.35 + 0.65 * n2);
    vec3 figL = uSkyUnderC * (uSkyUnder.w * 0.030 * fall) + vec3(1.0, 0.72, 0.26) * uSkyGold * (0.9 * gfall + 0.20 + 0.7 * ringG); figL /= 1.0 + max(figL.r, max(figL.g, figL.b)) / 3.5;      // (a shoulder: a strong pool right overhead stays cloud with form, not a white card)
    vec3 under = vec3(0.060, 0.042, 0.028) + keep * relief * figL;
    vec3 lining = vec3(1.0, 0.95, 0.86) * (0.04 + 1.2 * pow(max(dot(d, SK_CRES), 0.0), 9.0)) * thin * (0.5 + n3) * lv;
    c = mix(c, vec3(0.010, 0.011, 0.020) + under * (0.45 + 1.1 * n2), min(dens * 0.92, 1.0)) + lining; }
  if (e < 0.0) c = mix(c, vec3(0.012, 0.015, 0.022), (1.0 - smoothstep(-0.06, 0.0, e)));
  return c;
}`;
