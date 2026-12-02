// v11 eyeswarm arch: api.js: THE EYE's shared interface (lab/v11/eye/ARCH.md is the text; this file is the law). Six systems, one file each beside this one
//   (iris.js, body.js, orbits.js, motion.js, light.js, word.js); index.js builds them into one Eye with the API of src/world/holoeye.js.
//   NOBODY BUT THE ARCHITECT / THE INTEGRATOR EDITS THIS FILE OR index.js. A system imports from here and from 'three', and from nowhere else.
//
// A SYSTEM FILE EXPORTS
//   export const NAME = 'iris';                       its own name (one of SYSTEMS)
//   export const PARAMS = { gain: 1, ... };           every number a builder or the integrator may tune: flat, numbers only, each with a comment. index.js gives
//                                                     build() a COPY with overrides laid over it (createHoloEye({ params: { iris: { gain: 1.2 } } }) and
//                                                     ?k={"eye":{"iris":{"gain":1.2}}}); `gain` is compulsory (its whole light, 1 = as built).
//   export function build(ctx) -> { update(state), dispose?() }      (update is a METHOD of what build returns, never a module-level function: the film page
//                                                     holds TWO Eyes, the hall's and the opening's; keep nothing at module level but constants and shader text)
//   motion.js ALONE returns { pose(t, ask) -> POSE, update?(state) } (see POSE below): a PURE function of t and of what ask() tells it.
//
// ctx (what build gets; a system keeps what it needs of it):
//   R, seed                     radius in metres, the Eye's seed
//   P                           this system's PARAMS with overrides (read it in update: the bench changes it live)
//   root, ball, gaze, lid       THIS SYSTEM'S OWN four groups (add meshes to these only):
//                                 root  metres, the Eye's own axes (+Z out of the wall, +Y up, +X to the right of one who faces it); it does not turn
//                                 ball  eye radii, does not turn
//                                 gaze  eye radii, TURNS WITH THE LOOK (yaw about Y, then pitch about X, then roll about Z): +Z is the line of sight
//                                 lid   eye radii, the socket: follows the look by EYE.lidFollow (the lids belong to the head, not the globe)
//   U                           the shared uniforms (below); ctx.material() gives every material all of them
//   material(frag, opts)        a ShaderMaterial under the blending law: opts = { uniforms, vert (default GLSL.vert), blend: 'add' (default) | 'dark' | 'wall', side }
//   mesh(geo, mat, parent, layer)    a Mesh with renderOrder = layer (LAYER.* + 0 .. 0.9), frustumCulled off, added to parent, disposed with the Eye
//   points(geo, mat, parent, layer)  the same for THREE.Points
//   rand(i, j)                  hash of (seed, i, j) -> [0, 1): the ONLY randomness (no Math.random, no Date: a frame is a pure function of time)
//   opts                        createHoloEye's options (emitters, caption, env, ...)
//   env                         { floorY, boardZ, boardW, boardH, boardY } metres in root axes, or null where there is no hall (the opening): what the light falls on
//
// STATE (what every system's update(state) reads; index.js fills it each sub-frame; READ ONLY, except state.pub[NAME] which is the system's own to write):
//   t                           seconds (the film's clock for the Eye; sub-frame time: motion blur is free)
//   yaw, pitch, roll            radians: the look (yaw + = towards +X, pitch + = DOWN)
//   gaze                        THREE.Vector3, unit, ball axes: (sin yaw cos pitch, -sin pitch, cos yaw cos pitch)
//   target, dist                [x, y, z] metres in root axes: what it is looking at, and how far that is
//   omega { yaw, pitch }, speed radians a second: how fast the look is turning now; saccade 0..1: it is in flight
//   pupil                       0..1 (0 = pinpoint, 1 = wide); pupilR = the pupil's radius as a fraction of the iris's (pupilR(pupil): EYE.pupilMin .. pupilMax)
//   lidU, lidL                  radians: how far the upper / lower lid's edge stands above / below the socket's axis (0 = shut on the axis; open about 0.60 / 0.66)
//   wrath                       0..1: blue calm .. red wrath, ALREADY EASED by motion (the colour law reads this; nobody eases it a second time)
//   alert, level, beam, pulse   0..1 (level up to 1.5): rim hotter and cells faster; its light (gain included); its look made visible; an order is being given (0 -> 1)
//   lock                        0..1: it is on one candidate
//   mode, modeT                 motion's own word for what it is doing ('survey' | 'saccade' | 'lock' | 'down' | 'wrath' | 'patience' | 'contempt' | ...) and seconds in it
//   word { text, on }           the one big word under it ('' = none; '\n' between lines) and how far it is on (0..1)
//   past(dt) -> { yaw, pitch, roll, gaze: [x, y, z], pupil, lidU, lidL, wrath, level, lock, saccade }      the pose dt seconds AGO (pure; cached). THIS IS HOW A
//                               SYSTEM LAGS AND SETTLES: frames are rendered in any order on many machines, so nothing may be carried from one call to the next.
//   ask                         the raw request of this instant (what eyeplay.js asked for, before motion): { yaw, pitch, target, dist, pupil, open, wrath, ... }
//   pub                         { iris: {...}, body: {...}, ... }: what systems tell each other. Read another's with `state.pub.body?.x ?? default`: it may be absent.
//   rand(i, j)                  as ctx.rand
//
// POSE (what motion.pose(t, ask) returns; ask(dt) = the raw request dt >= 0 seconds before t, the same fields as state.ask):
//   { yaw, pitch, roll, pupil, lidU, lidL, wrath, alert, level, beam, pulse, lock, saccade, mode, modeT }     (a missing field falls back to the ask's)
import * as THREE from 'three';

export const SYSTEMS = ['motion', 'light', 'body', 'iris', 'orbits', 'word'];      // build and update order (motion first: it makes the pose the others read)

/** SIZES, in eye radii (1 = the globe). The same numbers as src/world/holoeye.js, so the two Eyes hang in the same place and the film's framing holds. */
export const EYE = {
  iris: 0.56, zIris: 0.80,                 // the iris: its radius, and how far before the centre its FRONT layer lies (its layers go back from here to about 0.50)
  corneaZ: 0.255, corneaR: 0.80, corneaCap: 0.887,      // the cornea is a cap of a sphere: centre on the axis, radius, half-angle (its apex is at z = 1.055)
  limbus: 0.62, zLimbus: 0.76,             // where the cornea meets the globe: radius and depth of that circle
  socket: 0.728,                           // cos of the half-angle (43 degrees) of the hole the shells leave round the iris: dot(p, gaze) > socket is the iris's
  wall: 1.0, shellMin: 0.80, shellMax: 1.04,     // the back wall (LAYER.WALL), and where the body's shells may lie
  lid: 1.045, lidFollow: [0.55, 0.70],     // the lids' radius; how much of the look's yaw and pitch the socket follows
  orbitMin: 1.10, orbitMax: 1.45,          // where anything that circles it may lie; particles of its field out to `field`
  field: 1.60,
  pupilMin: 0.10, pupilMax: 0.66,          // the pupil's radius as a fraction of the iris's, at state.pupil 0 and 1
  wellDepth: 0.90,                         // the pupil's well may go this far back from zIris (to z = -0.10)
};
export const pupilR = p => EYE.pupilMin + (EYE.pupilMax - EYE.pupilMin) * Math.min(1, Math.max(0, p));

/** LAYERS: renderOrder. A system adds 0 .. 0.9 inside its layer. Everything is ADDITIVE LIGHT except the three kinds marked dark.
 *  The WALL is the one thing of the Eye that writes depth: the globe's far inner face. What lies behind the ball (the far arc of an orbit, a beam, a mote)
 *  fails the depth test and is HIDDEN BY THE BALL; what is inside it passes. That, and parallax, is where its three dimensions come from: use it. */
export const LAYER = {
  DARK: 4,       // light:  the dark card behind it (alpha black, no depth)
  WALL: 5,       // body:   the far inner face of the globe (alpha black, BackSide, depth WRITE)
  VOLUME: 6,     // light:  lit air (its cone, beams, the soft bloom): faint, large
  DEEP: 7,       // iris:   the pupil's well and whatever is behind the iris; a dark disc (blend 'dark') may put out what is behind the pupil
  SHELL: 8,      // body:   shells, vessels, plates
  LENS: 9,       // iris:   the iris seen through the cornea, the cornea's own glints
  LID: 10,       // body:   the lids (they lie over the cornea)
  ORBIT: 11,     // orbits: rings, instruments, satellites, glyph bands, particles
  WORD: 12,      // word:   the letters
  FLARE: 13,     // light:  the few things that may sit over everything (a glint; no blown blob)
};
/** which layers a system may draw in */
export const OWNS = { light: ['DARK', 'VOLUME', 'FLARE'], body: ['WALL', 'SHELL', 'LID'], iris: ['DEEP', 'LENS'], orbits: ['ORBIT'], word: ['WORD'], motion: [] };

/** THE BLENDING LAW. 'add': light (One, One), no depth write, depth test on (the hall's own things and a head in front of it hide it).
 *  'dark': black with alpha (it puts out what is behind it), no depth write. 'wall': the same, and it WRITES depth (body's WALL only). */
export const BLEND = {
  add: { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    transparent: true, depthWrite: false, depthTest: true, fog: false },
  dark: { blending: THREE.NormalBlending, transparent: true, depthWrite: false, depthTest: true, fog: false },
  wall: { blending: THREE.NormalBlending, transparent: true, depthWrite: true, depthTest: true, fog: false },
};

/** THE COLOUR LAW. Four colours, and no other colour anywhere in the Eye: a system takes its colours from uCA .. uCD (and may go towards white by at most
 *  half: mix(uCB, vec3(1.), <= .5)). Blue calm: A a deep blue (the body's lines), B a pale blue-white (what burns: rims, cores, nodes), C a cyan (instruments,
 *  machined things), D a violet (its depths). Red wrath: the same four in red. BETWEEN THEM THERE IS NO LILAC: the blue is put out as the red comes on, with
 *  a breath of white heat at the half-way point. Nobody mixes blue and red by hand: read `wrath` only to change SHAPE (spikes, veins filling, the pupil shut). */
export const BLUE = { A: [0.07, 0.36, 1.0], B: [0.62, 0.86, 1.0], C: [0.05, 0.72, 0.95], D: [0.30, 0.22, 1.0] };
export const RED = { A: [1.0, 0.07, 0.04], B: [1.0, 0.34, 0.15] /* v11 eyeswarm integ: (was 0.46, 0.30: a salmon; the plates and rings went pink in wrath) */, C: [1.0, 0.20, 0.03], D: [0.75, 0.0, 0.03] };
export function palette(wrath, CA, CB, CC, CD) { const w = Math.min(1, Math.max(0, wrath)), kb = (1 - w) * (1 - w), kr = w * w, kw = 0.22 * 4 * w * (1 - w);
  const two = (C, b, r) => C.setRGB(b[0] * kb + r[0] * kr + kw, b[1] * kb + r[1] * kr + 0.8 * kw, b[2] * kb + r[2] * kr + 0.7 * kw);
  two(CA, BLUE.A, RED.A); two(CB, BLUE.B, RED.B); two(CC, BLUE.C, RED.C); two(CD, BLUE.D, RED.D); }

/** THE LIGHT LAW (scene-linear radiance at level 1, gain 1, before the film's exposure): what one fragment of one layer may add.
 *  The engine clamps a sub-frame at 96 and the film blooms what is above about 1: a system that goes over these burns a blob. */
export const RADIANCE = { volume: 0.12, fill: 0.5, line: 3.0, node: 6.0, core: 9.0 };

/** THE BUDGET (ms of GPU time for ONE sub-frame at 1920x1080 with the Eye filling the bench's `close` view), as a share of TODAY'S Eye (= 1.00, measured by
 *  bench cost(): lab/v11/eye/ARCH.md has the numbers). The whole Eye may cost 1.40. Draw calls and triangles are caps for each system. */
export const BUDGET = {
  total: 1.40,
  iris: { share: 0.42, calls: 6, tris: 40000 }, body: { share: 0.34, calls: 12, tris: 120000 }, orbits: { share: 0.20, calls: 30, tris: 60000 },
  light: { share: 0.20, calls: 12, tris: 8000 }, word: { share: 0.08, calls: 4, tris: 4000 }, motion: { share: 0.0, calls: 0, tris: 0, cpuMs: 0.3 },
  spare: 0.16,      // the integrator's
};

// ---- numbers
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
export const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, smoother = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
/** two integers -> [0, 1), the same on every machine */
export function hash01(a, b) { let h = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; }
/** a smooth noise of time in -1 .. 1 (value noise, hashed): for drift that never repeats and never needs a state. ch = a channel of your own */
export function noise1(t, ch = 0) { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return mix(hash01(i, ch), hash01(i + 1, ch), u) * 2 - 1; }
/** the unit vector of a look */
export const gazeOf = (yaw, pitch, out = new THREE.Vector3()) => out.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

// ---- shader text. Every material made by ctx.material(frag) is GLSL.head + frag, with the shared uniforms below declared and set.
export const GLSL = {
  /** the vertex shader: vUv, vL (the vertex in its own mesh's axes), vW (world), vWN (world normal), vCamL (the lens in the mesh's axes) */
  // vL IS IN THE MESH'S OWN AXES: a shader that wants gaze / ball / root axes needs the offset baked into the geometry (geo.translate), with the mesh left at
  // its group's origin, unrotated. A vertex shader of your own (points, billboards) must declare and write all five varyings: GLSL.head reads them.
  vert: /* glsl */`
varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL;
void main() { vUv = uv; vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * normal);
  vCamL = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  /** for a geometry passed through cells(): every triangle knows its corners (vB), its centre (vCen) and a number of its own (vRnd) */
  cellVert: /* glsl */`
attribute vec3 aBary, aCen; attribute float aRnd; varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL, vB, vCen; varying float vRnd;
void main() { vUv = uv; vL = position; vB = aBary; vCen = aCen; vRnd = aRnd; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * normal);
  vCamL = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  head: /* glsl */`precision highp float;
uniform float uTime, uLevel, uWrath, uAlert, uPulse, uPupil, uPupil01, uBeam, uLock, uSaccade, uSpeed, uSeed, uScan, uR, uGain, uWordOn;
uniform vec3 uCA, uCB, uCC, uCD, uGaze; uniform vec4 uLids, uWordBox; uniform vec2 uOmega; uniform mat4 uRootInv;
varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL;
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 h23(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
// value noise, periodic in x with period per (for patterns that go round an angle)
float pn(vec2 p, float per) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float x0 = mod(i.x, per), x1 = mod(i.x + 1., per);
  return mix(mix(h21(vec2(x0, i.y)), h21(vec2(x1, i.y)), f.x), mix(h21(vec2(x0, i.y + 1.)), h21(vec2(x1, i.y + 1.)), f.x), f.y); }
float sst(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float ridge(float n, float p) { return pow(1. - abs(2. * n - 1.), p); }
// THE ALIASING LAW: c = how many cells of a pattern one pixel spans; the pattern must fade to its MEAN before it can crawl (use it on every periodic thing)
float lod(float c) { return 1. - sst(.3, .9, c); }
// a line px pixels wide at every whole x, whatever the distance
float gline(float x, float px) { float w = max(fwidth(x), 1e-5) * px; return 1. - sst(w * .5, w * 1.5, abs(fract(x - .5) - .5)); }
// a hologram is drawn in lines and is never quite steady: scan lines fixed in the air (uScan lines a metre), a slow breath, a fast shimmer. Multiply by it ONCE.
float holo() { return (.84 + .16 * sin(vW.y * uScan - uTime * 2.6)) * (1. + .035 * sin(uTime * 39. + vW.y * .9) + .03 * sin(uTime * 1.7)); }
// THE WORD'S GROUND: 0 where the word stands (its box in the Eye's own axes, seen from the front), 1 elsewhere. Everything that is not the word and reaches
// below the globe (an orbit, a beam, a fan, a particle) is multiplied by this: nothing runs through the letters.
float wordClear() { vec3 p = (uRootInv * vec4(vW, 1.)).xyz; vec2 d = (abs(p.xy - uWordBox.xy) - uWordBox.zw) / max(uR * .12, 1e-4); return mix(1., clamp(max(d.x, d.y), 0., 1.), uWordOn); }
// under a lid the eye is put out: a = the angle of this point above the line of sight (atan(vL.y, vL.z) in gaze axes); uLids.xy = the lids' edges
float lidOpen(float a) { return sst(uLids.x + .035, uLids.x - .025, a) * sst(-uLids.y - .035, -uLids.y + .025, a); }
// v11 eye4 integ: THE LIVING EYE'S GROUND (set by live_abyss.js; 1, 1 while there is none). Along the line from the lens through this fragment: .x = 0 where it meets the
// OPENING of the lids (nothing that circles the Eye may cross the iris), .y = 0 where it meets the opening or the lit MASS round it (the apparatus is not drawn over the body:
// rings, glyphs and craft come out from behind it). uLidInv = world -> the socket's axes (eye radii); uOpenE = the lids' edges (upper, lower), the mass is there, the ground is on.
uniform mat4 uLidInv; uniform vec4 uOpenE;
vec2 eyeGround() { if (uOpenE.z < .5 || uOpenE.w < .5) return vec2(1.);
  vec3 o = (uLidInv * vec4(cameraPosition, 1.)).xyz, d = normalize((uLidInv * vec4(vW, 1.)).xyz - o); float b = dot(o, d), h = b * b - dot(o, o) + 1.1236, open = 1.;
  if (h > 0.) { vec3 p = normalize(o + d * (-b - sqrt(h))); float psi = atan(p.x, p.z), x = clamp(psi / 1.04, -1., 1.), k0 = max(1. - x * x, 1e-5), k = k0 * k0 / (k0 + .05), c = .07 * psi, beta = asin(clamp(p.y, -1., 1.));
    open = 1. - sst(-.12, .0, min(c + uOpenE.x * pow(k, .58) * (1. + .10 * x) - beta, beta - c + uOpenE.y * pow(k, .80))) * step(0., p.z); }
  float tz = abs(d.z) > 1e-4 ? (.6 - o.z) / d.z : 0.; vec2 q = (o + d * tz).xy; float ee = pow(abs(q.x) / 2.25, 2.4) + pow(abs(q.y) / (q.y > 0. ? .97 : .80), 2.4);
  return vec2(open, min(open, mix(1., sst(.45, 1.0, ee), uOpenE.w))); }
`,
};

/** every triangle of g gets its own corners (aBary), its centre (aCen) and a number of its own (aRnd): for GLSL.cellVert */
export function cells(g, seed = 1) { const n = g.index ? g.toNonIndexed() : g, P = n.attributes.position, c = P.count, b = new Float32Array(c * 3), cen = new Float32Array(c * 3), rnd = new Float32Array(c);
  for (let i = 0; i < c; i += 3) { let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { b[(i + j) * 3 + j] = 1; x += P.getX(i + j) / 3; y += P.getY(i + j) / 3; z += P.getZ(i + j) / 3; }
    const r = hash01(i + seed * 7919, 77); for (let j = 0; j < 3; j++) { cen[(i + j) * 3] = x; cen[(i + j) * 3 + 1] = y; cen[(i + j) * 3 + 2] = z; rnd[i + j] = r; } }
  n.setAttribute('aBary', new THREE.BufferAttribute(b, 3)); n.setAttribute('aCen', new THREE.BufferAttribute(cen, 3)); n.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1)); return n; }

/** the shared uniforms of one Eye (index.js sets them each sub-frame; a system never writes them) */
export function sharedUniforms(o) { return {
  uTime: { value: 0 }, uLevel: { value: 1 }, uWrath: { value: 0 }, uAlert: { value: 0 }, uPulse: { value: 0 }, uBeam: { value: 0.3 }, uLock: { value: 0 }, uSaccade: { value: 0 }, uSpeed: { value: 0 },
  uPupil: { value: 0.3 },                     // the pupil's radius as a fraction of the iris's (pupilR(state.pupil), with its breath)
  uPupil01: { value: 0.45 },                  // state.pupil
  uCA: { value: new THREE.Color() }, uCB: { value: new THREE.Color() }, uCC: { value: new THREE.Color() }, uCD: { value: new THREE.Color() },
  uGaze: { value: new THREE.Vector3(0, 0, 1) },      // the line of sight, ball axes (for a mesh in ctx.ball or ctx.root that does not turn itself)
  uOmega: { value: new THREE.Vector2() },     // yaw and pitch rate, radians a second
  uLids: { value: new THREE.Vector4(0.6, 0.66, 0, 0) },      // x, y: the lids' edges in radians above and below the LINE OF SIGHT (for a mesh in ctx.gaze)
  uScan: { value: o.scan ?? 62 }, uR: { value: o.radius }, uSeed: { value: o.seed },
  uRootInv: { value: new THREE.Matrix4() },   // world -> the Eye's own axes (metres)
  uWordBox: { value: new THREE.Vector4(0, -1e4, 1, 1) },     // the word's box in root axes: centre x, y, half width, half height (metres)
  uWordOn: { value: 0 },                      // 0..1: the word is up
  uLidInv: { value: new THREE.Matrix4() }, uOpenE: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },      // v11 eye4 integ: the living eye's ground (eyeGround() in GLSL.head; live_abyss.js sets them)
}; }
