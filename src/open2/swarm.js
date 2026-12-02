// swarm.js (v11 r3 open2, Amendment A of the bible). THE SYSTEM `swarm`: everything that moves and is not a marching file.
//   THE FLYING LAMPS   49 work-lamps on rotors (a body, four ducted rotors that turn in `ts`, a lamp head on a ball, its glass, strobes), each on a path that is a
//                      function of the frame; its cone in the mist, the glow round its head and its pool on whatever stands under it are things of light in rig.late
//                      (src/open2/swarm/volumes.js: no THREE light is made). THE FIVE THAT PASS THE LENS are another make (round 2: parts.js droneBodyHero): a wet
//                      glass before a reflector and seven emitters, a flare, a stencilled number, the rotors' blur as a disc;
//   ROBOTS AT WORK     stackers that carry a rack of stored units along the aisles between the files (two of them pass the lens), carriers in a queue to the dock and
//                      on the sky-bridge, an arm by the rail that lifts a rack off one of them and turns it, crawlers with work lights on the wall's rails and a
//                      gondola with a grinder, a cradle under the sky-bridge whose saw throws sparks past the lens, a welding crew on the wall's catwalks (arcs that
//                      stutter, sparks that fall and bounce), sweepers on the wet concrete, black units on their rounds, the low door and the one that is dragged to it;
//   THE TRAINS         on `metro`'s rail: cars of lit slits and flat wagons of racks under a bar of light, one red tail lamp; a second train behind the first.
// Where everything is at every frame: src/open2/swarm/paths.js (pure; lab/v11/open2/swarm/tools/lamptable.mjs projects it against the hard edges).
// The bodies: src/open2/swarm/parts.js. Contract: lab/v11/open2/BIBLE.md (Amendment A, A.1, 9.1).
//
//   export async function createSwarm(rig) -> { group, update(ts, ctx, cam), frame(t, cam), stats(), lampAt(i, frame), lamps }
// Test switches (the page's ?k={"o2":{"swarm":{...}}}): level (the lamps' light, x), surf (the pools), air (the cones), mist0, mist1, grain, alb0, alb1, wrap (volumes.js);
// no: "lamps,robots,units,train,light,door,wet,discs,flare" leaves those out; shadow: 1 turns on the depth maps of the lamps the lens passes (volumes.js: built in
// round 2 and left off: there it is said why).
// Sampling dimensions: ctx.rand(210) and ctx.rand(211) (the bible gives `swarm` none; B.1.6 gave 180 to 189 to `register` and 190 to 199 to `apron`: 210 to 219 are taken here).
// What is not in the frame costs nothing (B.1.7): the city's side of this system (paths.js SPAN.city) is neither posed nor drawn before frame 66 or after 206, what stands outside
// the wire (SPAN.register) not after 114; each lamp has its own frames (L.on).
import * as THREE from 'three';
import { O2_ORIGIN } from './map.js';
import { COLOR } from './lights.js';
import { lateMaterial } from './late.js';
import { BRIDGE } from './metro/plan.js';
import { LAMPS, lampAt, lampAttitude, CARRIERS, STACKERS, SWEEPERS, CRAWLERS, GONDOLA, ARM, WELDS, CRADLE, weldAt, sparkAt, TRAINS, PATROLS, STRADDLES, SPAN, DOOR, HAUL, lensFrame, hash } from './swarm/paths.js';
import { createUnits } from './swarm/units.js';
import { createVolumes } from './swarm/volumes.js';
import * as PT from './swarm/parts.js';

const EYES = [[35, 32.5, 27.5], [37.6, 21, 6], [25, 34, 26]];      // a stored unit's eyes: white (round 2: a warm white: the first read lavender), amber, pale green (never blue: blue is the hero's)
const EYE_RGB = [[1.0, 0.94, 0.80], [1.0, 0.56, 0.16], [0.68, 1.0, 0.72]];      // the same three as colours of light (the discs of frame 0)
const TAU = Math.PI * 2, COLD = [0.78, 0.88, 1.0], WARM = [1.0, 0.62, 0.27], AMBER = [1.0, 0.50, 0.12], ARC = [0.72, 0.86, 1.0], SAW = [1.0, 0.62, 0.30];

// THE MACHINES' MATERIAL (round 2, the critic's 3 and 9: "the metals reflect nothing ... nothing of the system looks wet"). What a surface is made of comes with each
// vertex (parts.js `mat`: how much of a metal, how rough). It is WET: a film of water over it (a clear coat), rain standing on it in beads (where a bead is two pixels
// and more across: nearer than about 6 m at 1080), the marks of water that has run down it, grime. And it holds the place: rig.env, or a small night of its own.
const WET = { parsV: /* glsl */`attribute vec2 mat; varying vec2 vSwMat; varying vec3 vSwObj, vSwX, vSwY, vSwZ;`,
  v: /* glsl */`vSwMat = mat; vSwObj = position;
  #ifdef USE_INSTANCING
  mat3 swM = mat3(modelViewMatrix) * mat3(instanceMatrix);
  #else
  mat3 swM = mat3(modelViewMatrix);
  #endif
  vSwX = swM[0]; vSwY = swM[1]; vSwZ = swM[2];`,
  parsF: /* glsl */`varying vec2 vSwMat; varying vec3 vSwObj, vSwX, vSwY, vSwZ; uniform float uSwWet;
float swH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float swN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(swH(i), swH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(swH(i + vec3(0.0, 1.0, 0.0)), swH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y), mix(mix(swH(i + vec3(0.0, 0.0, 1.0)), swH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(swH(i + vec3(0.0, 1.0, 1.0)), swH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }
// a bead of rain: the cell of 11 mm this point is in may hold one -> (how deep inside it this point is, 0 at its rim .. 1 at its middle; the way out from its middle)
vec4 swBead(vec3 p) { vec3 c = floor(p * 90.0), q = p * 90.0 - c; if (swH(c * 1.7 + 3.1) > 0.42) return vec4(0.0); vec3 m = 0.3 + 0.4 * vec3(swH(c + 7.3), swH(c + 13.1), swH(c + 29.7)); float r = 0.16 + 0.22 * swH(c + 41.0); vec3 d = q - m; float l = length(d); return l < r ? vec4(1.0 - l / r, d / max(l, 1e-4)) : vec4(0.0); }`,
  f: /* glsl */`roughnessFactor = vSwMat.y; metalnessFactor = vSwMat.x;
  float swPx = length(fwidth(vSwObj)), swRun = smoothstep(0.52, 0.78, swN(vec3(vSwObj.x * 55.0, vSwObj.y * 3.2, vSwObj.z * 55.0))) * (1.0 - smoothstep(0.004, 0.02, swPx));
  diffuseColor.rgb *= mix(1.0, 0.70 + 0.55 * (swN(vSwObj * 9.0) * 0.6 + swN(vSwObj * 31.0) * 0.4), 0.7 * uSwWet);
  roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.45, swRun * uSwWet);
  vec4 swB = swBead(vSwObj) * (1.0 - smoothstep(0.0012, 0.0035, swPx)) * uSwWet;
  if (swB.x > 0.0) { float k = smoothstep(0.0, 0.25, swB.x); roughnessFactor = mix(roughnessFactor, 0.04, k); metalnessFactor *= 1.0 - 0.6 * k; }`,
  n: /* glsl */`if (swB.x > 0.0) { vec3 swD = normalize(vSwX) * swB.y + normalize(vSwY) * swB.z + normalize(vSwZ) * swB.w; swD -= normal * dot(swD, normal); normal = normalize(normal + swD * 1.7 * (1.0 - swB.x)); }` };
function wet(m, on = 1) { m.onBeforeCompile = sh => { sh.uniforms.uSwWet = { value: on };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + WET.parsV).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WET.v);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + WET.parsF).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + WET.f).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + WET.n); };
  m.customProgramCacheKey = () => 'swarm-wet'; return m; }
/** a small night for the machines to hold where the place gives none (rig.env is null in the blockout): the last blue, the wet ground, the wall of slits to the
 *  north, the moon where the map has it, sodium on masts. Prefiltered once. Where `air` gives its own (it does: the place as the lens sees it), this is not made. */
function nightEnv(renderer) { const sc = new THREE.Scene(), g = new THREE.SphereGeometry(40, 48, 24), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`varying vec3 vD; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() { vec3 d = normalize(vD); float el = asin(clamp(d.y, -1.0, 1.0)), az = atan(d.x, d.z);
        vec3 c = mix(vec3(0.030, 0.045, 0.085), vec3(0.008, 0.014, 0.034), smoothstep(0.0, 1.2, el)) * 6.0;
        if (el < 0.0) c = mix(vec3(0.02, 0.022, 0.026), vec3(0.008), smoothstep(0.0, -0.6, el)) * 2.0;
        float wall = smoothstep(0.55, 0.9, d.z) * smoothstep(0.02, 0.06, el) * (1.0 - smoothstep(0.9, 1.15, el)); vec2 gg = vec2(az * 46.0, el * 30.0);
        float lit = step(0.12, h(floor(gg))) * smoothstep(0.42, 0.2, abs(fract(gg.x) - 0.5)) * smoothstep(0.46, 0.3, abs(fract(gg.y) - 0.5)); c += wall * (vec3(0.84, 0.92, 1.0) * (0.35 + 7.0 * lit));
        vec3 moon = normalize(vec3(0.1207, 0.682, -0.7213)); float md = max(dot(d, moon), 0.0); c += vec3(0.60, 0.77, 1.0) * (38.0 * smoothstep(0.9985, 0.9996, md) + 1.6 * pow(md, 24.0));
        for (int i = 0; i < 5; i++) { float a = -2.4 + 1.2 * float(i) + 0.3 * h(vec2(float(i), 3.0)); vec3 l = normalize(vec3(sin(a), 0.28 + 0.1 * h(vec2(float(i), 9.0)), cos(a))); float ld = max(dot(d, l), 0.0); c += vec3(1.0, 0.60, 0.24) * (26.0 * smoothstep(0.9975, 0.9995, ld) + 0.5 * pow(ld, 60.0)); }
        gl_FragColor = vec4(c, 1.0); }` });
  sc.add(new THREE.Mesh(g, m)); const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(sc, 0.03).texture; pm.dispose(); g.dispose(); m.dispose(); return tex; }

export async function createSwarm(rig) {
  const group = new THREE.Group(); group.name = 'open2-swarm';
  const KS = (rig.K.o2 && rig.K.o2.swarm) || {}, no = String(KS.no || '').split(',');
  let env = rig.env || null, ownEnv = false; if (!env && rig.engine && rig.engine.renderer) { try { env = nightEnv(rig.engine.renderer); ownEnv = true; } catch (e) { console.log('[open2] swarm: no night of its own for the metals (' + e.message + ')'); } }
  const stds = [], std = (o = {}) => { const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.34, envMap: env, envMapIntensity: 1, side: THREE.DoubleSide, clearcoat: 0.55, clearcoatRoughness: 0.1, ...o }); stds.push(m); return wet(m, no.includes('wet') ? 0 : 1); };
  const lit = () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
  const all = [], WHITE = new THREE.Color(1, 1, 1);
  const inst = (name, geo, mat, n, coloured = false) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(n, 1)); m.name = 'open2-swarm-' + name; m.frustumCulled = false; m.count = n; m.castShadow = false; m.receiveShadow = false;
    if (coloured) for (let i = 0; i < Math.max(n, 1); i++) m.setColorAt(i, WHITE); group.add(m); all.push(m); return m; };
  const steel = std(), shell = std({ clearcoat: 0.8 });

  // ---- the lamps ----
  const vol = createVolumes(rig, 96), slot = LAMPS.map(L => vol.add(L.warm)), weldSlot = WELDS.map(() => vol.add(0));
  const flyers = LAMPS.filter(L => L.body !== false), heroes = flyers.filter(L => L.hero), plain = flyers.filter(L => !L.hero), nF = flyers.length, nH = heroes.length, nP = plain.length;
  const mBody = inst('drone', PT.droneBody(), steel, nP), mHead = inst('lamphead', PT.droneHead(), steel, nP), mGlow = inst('lampglass', PT.droneGlow(), lit(), nP, true), mRot = inst('rotor', PT.rotor(), std({ clearcoat: 0.2 }), nF * 4);
  // (the five that pass the lens: parts.js droneBodyHero)
  const mBodyH = inst('drone-hero', PT.droneBodyHero(), steel, nH), mHeadH = inst('lamphead-hero', PT.droneHeadHero(), steel, nH), mGlowH = inst('lampglass-hero', PT.droneGlowHero(), lit(), nH, true);
  const lensMat = wet(new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: 0.17, depthWrite: false, metalness: 0, roughness: 0.04, envMap: env, envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide }), no.includes('wet') ? 0 : 1.4); stds.push(lensMat);
  const mLens = inst('lamplens-hero', PT.droneLens(), lensMat, nH), mDisc = inst('rotordisc', PT.rotorDisc(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide, fog: false }), nH * 4);
  mLens.renderOrder = 3; mDisc.renderOrder = 2;
  // (its number, stencilled on either flank: the film's own stencil lettering, src/world/cell.js)
  const decals = []; if (!no.includes('lamps')) { try { const C = await import('../world/cell.js'), font = await C.stencilFont();
      heroes.forEach((L, i) => { const tex = C.stencilTexture(font, 512, 128, [{ text: 'HALDEN L-' + String(7 + i * 4).padStart(2, '0'), size: 78, y: 66, track: 0.58 }], { seed: 41 + i, wear: 0.7, ink: '#d6d2c6' });
        const g = new THREE.BufferGeometry(), pos = [], uv = []; for (const sx of [-1, 1]) { const x = sx * 0.1016; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push(x, -0.004 + 0.036 * v, (sx > 0 ? 1 : -1) * (0.085 - 0.17 * u) + 0.03); uv.push(u, v); } }
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
        m.name = 'open2-swarm-stencil-' + L.name; m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; group.add(m); decals.push(m); }); } catch (e) { console.log('[open2] swarm: no stencilled numbers on the lamps (' + e.message + ')'); } }
  // (the flare of a lamp whose glass looks at the lens: a small thing of light in rig.late, one a hero lamp)
  const FLARE = /* glsl */`float lateShape() { vec2 p = vUv * 2.0 - 1.0; float r2 = dot(p, p); return (exp(-22.0 * r2) + 0.5 * exp(-abs(p.y) * 46.0) * exp(-3.4 * p.x * p.x) + 0.08 * exp(-4.5 * r2)) * (1.0 - smoothstep(0.8, 1.0, r2)); }`;
  const flares = no.includes('flare') || !rig.late ? [] : heroes.map(L => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lateMaterial({ color: [0, 0, 0], body: FLARE, soft: 0.04, haze: true })); m.name = 'open2-swarm-flare-' + L.name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; rig.late.add(m); return m; });
  // ---- THE DISCS OF FRAME 0 (round 2, the critic's 4: "its part of frame 0 is a grainy strip"). While the macro's lens is on (frames 0 to 18: 62 mm, f/16, focused at
  //      10 cm) a light 20 m off is a disc 100 px across, and the engine makes that disc of the lens's 128 points: a small emitter becomes a lattice. So for those
  //      frames the eyes of the racks that go by, the carriers' beacons and the glass of the three far lamps are NOT emitters: each is a soft ball of light in
  //      rig.late, a fifth of the lens's own blur disc across (the lattice of 128 of them is a clean disc with a soft rim; the lens still makes its size, its oval
  //      and what stands before it). Two to a unit, a hand apart: a doubled disc. Their level is what gives the disc the brightness asked for (DISC). ----
  const DISC = { eye: 8.0, beacon: 7.0, lamp: 5.5, until: 18 }, BLOB = /* glsl */`float lateShape() { vec2 p = vUv * 2.0 - 1.0; float r2 = dot(p, p); return exp(-4.5 * r2) * (1.0 - smoothstep(0.85, 1.0, r2)); }`;
  const discs = no.includes('discs') || !rig.late ? null : [EYE_RGB[0], EYE_RGB[1], EYE_RGB[2], COLD].map((c, i) => { const n = 24, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = [];
    for (let k = 0; k < n; k++) { [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], j) => { uv[(k * 4 + j) * 2] = u; uv[(k * 4 + j) * 2 + 1] = v; }); idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, lateMaterial({ color: c, body: BLOB, soft: 0.05, haze: true })); m.name = 'open2-swarm-discs-' + i; m.frustumCulled = false; m.visible = false; rig.late.add(m); return { mesh: m, pos, n: 0, max: n, col: c }; });
  // ---- robots at work, the trains ----
  const nRack = CARRIERS.length + STACKERS.length + TRAINS.reduce((a, T) => a + Array.from({ length: T.cars }, (_, i) => T.kind(i)).filter(k => k === 'flat').length * PT.FLAT.racks.length, 0) + STRADDLES.reduce((n, S) => n + S.racks.length, 0);
  const mStr = STRADDLES.length ? inst('straddle', PT.straddle(), steel, STRADDLES.length) : null, nFlat = TRAINS.reduce((a, T) => a + Array.from({ length: T.cars }, (_, i) => T.kind(i)).filter(k => k === 'flat').length, 0), nCar = TRAINS.reduce((a, T) => a + T.cars, 0) - nFlat;
  const mCarrier = inst('carrier', PT.carrier(), steel, CARRIERS.length), mRack = inst('rack', PT.rack(), steel, nRack), mUnit = inst('unit', PT.unit(), shell, nRack * 6, true), mEyes = inst('uniteyes', PT.eyes(), lit(), nRack * 6, true);
  const mStack = inst('stacker', PT.stacker(), steel, STACKERS.length), mFork = inst('fork', PT.fork(), steel, STACKERS.length), mCradle = inst('cradle', PT.cradle(BRIDGE.soffit - CRADLE[1]), steel, 1), mGond = inst('gondola', PT.gondola(), steel, 1);
  const mSweep = inst('sweeper', PT.sweeper(), steel, SWEEPERS.length), mBrush = inst('brush', PT.brush(), std({ clearcoat: 0.1 }), SWEEPERS.length), mCrawl = inst('crawler', PT.crawler(), steel, CRAWLERS.length);
  const mTrain = inst('traincar', PT.trainCar(), steel, nCar), mSlit = inst('trainslits', PT.trainSlits(), lit(), nCar, true), mFlat = inst('trainflat', PT.trainFlat(), steel, nFlat);
  const mBeam = inst('beam', PT.beam(), std(), 64, true), mSpark = inst('sparks', PT.spark(), lit(), WELDS.reduce((a, w) => a + w.n, 0), true), mEm = inst('emitters', PT.emitter(), lit(), 520, true);
  for (let i = 0; i < nCar; i++) mSlit.setColorAt(i, new THREE.Color(COLOR.window[0] * 15, COLOR.window[1] * 15, COLOR.window[2] * 15));
  mCradle.setMatrixAt(0, new THREE.Matrix4().makeTranslation(CRADLE[0], CRADLE[1], CRADLE[2]));
  // (?k no: "door" leaves out the low door, the two that haul and the one that is dragged)
  const noDoor = no.includes('door') || no.includes('robots'), UNITS = noDoor ? PATROLS.filter(P => !P.haul) : PATROLS;
  const patrols = no.includes('units') || no.includes('robots') ? null : await createUnits(rig, UNITS, noDoor ? null : HAUL); if (patrols) group.add(patrols.object);
  // THE LOW DOOR (15 c): its house, its lit inside, its shutter; its light on the ground before it is one more thing of light in rig.late
  const mHouse = noDoor ? null : inst('house', PT.house(), std({ clearcoat: 0.25 }), 1), mHGlow = noDoor ? null : inst('houseglow', PT.houseGlow(), lit(), 1, true), mShut = noDoor ? null : inst('shutter', PT.shutter(), std(), 1), doorSlot = noDoor ? -1 : vol.add(0);
  if (!noDoor) { const m = new THREE.Matrix4().makeTranslation(DOOR.x, 0, DOOR.z); mHouse.setMatrixAt(0, m); mHGlow.setMatrixAt(0, m); }
  const hide = (list, ms) => { if (list.some(k => no.includes(k))) for (const m of ms) { m.visible = false; m.userData.off = true; } };
  // (what throws no shadow in a lamp's light: what shines, the clear glass, the rotors' blur)
  vol.shadow.hide.push(mEm, mSpark, mGlow, mGlowH, mLens, mDisc, mEyes, ...(mHGlow ? [mHGlow] : []), ...decals);
  hide(['lamps'], [mBody, mHead, mGlow, mRot, mBodyH, mHeadH, mGlowH, mLens, mDisc]); hide(['robots'], [mCarrier, mRack, mUnit, mEyes, mSweep, mBrush, mCrawl, mBeam, mSpark, mStack, mFork, mCradle, mGond]); hide(['train'], [mTrain, mSlit, mFlat]);
  const cityMeshes = [mCarrier, mSweep, mBrush, mCrawl, mTrain, mSlit, mFlat, mBeam, mSpark, mStack, mFork, mCradle, mGond, mHouse, mHGlow, mShut].filter(Boolean);      // what is of the city's side alone (the racks, the units, their eyes and the small lights are shared with the straddle carriers: they go by their counts)

  // (`metro` asks: a flying lamp must not fly through what it has built. The paths keep clear of its plan; whatever it added since is asked here, once.)
  const blocked = new Set(); if (rig.metro && rig.metro.inSolid) { for (const L of LAMPS) { if (L.kind === 'crawler') continue; for (let f = 0; f <= 240; f += 3) if (rig.metro.inSolid(L.pos(f), 0.45)) { blocked.add(L.name); break; } }
    if (blocked.size) console.log('[open2] swarm: these lamps would fly through what metro has built and are left out: ' + [...blocked].join(', ')); }
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4(), RK = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), AV = new THREE.Vector3(), SC = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
  const DOWN = new THREE.Vector3(0, -1, 0), YAX = new THREE.Vector3(0, 1, 0), EM = new THREE.Matrix4(), CX = new THREE.Vector3(), CY = new THREE.Vector3(), CP = new THREE.Vector3(), O2 = new THREE.Vector3().fromArray(O2_ORIGIN);
  let ne = 0, nu = 0, nr = 0, nb = 0, nLive = 0, nHero = 0, macro = false, lensCoc = 0, lensFocus = 1;
  // the lens's own turning at frame f (flight.js, as a quaternion in O2's axes), and what a locked lamp's body is against it in the middle of its frame
  const LQ = new THREE.Quaternion(), LM = new THREE.Matrix4(), LX = new THREE.Vector3(), LY = new THREE.Vector3(), LZ = new THREE.Vector3(), rel = new Map();
  const lensQ = f => { const c = lensFrame(f); return LQ.setFromRotationMatrix(LM.makeBasis(LX.fromArray(c.rt), LY.fromArray(c.up), LZ.fromArray(c.fw).negate())); };
  const lockRel = L => { if (!rel.has(L.name)) { const a = lampAttitude(L, L.lockAt); rel.set(L.name, lensQ(L.lockAt).clone().invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(a.pitch, a.yaw, a.roll, 'YXZ')))); } return rel.get(L.name); };
  /** something that shines: a ball at (x, y, z), its radius, its radiance; it may be stretched */
  const emit = (x, y, z, r, cr, cg, cb, sx = 1, sy = 1, sz = 1) => { if (ne >= 520) return; M3.makeScale(r * sx, r * sy, r * sz).setPosition(x, y, z); mEm.setMatrixAt(ne, M3); mEm.setColorAt(ne, C.setRGB(cr, cg, cb)); ne++; };
  const emitAt = (m, o, r, col, lv) => { V2.set(o[0], o[1], o[2]).applyMatrix4(m); emit(V2.x, V2.y, V2.z, r, col[0] * lv, col[1] * lv, col[2] * lv); };
  /** a disc of frame 0 (while the macro's lens is on): a soft ball of light at p (O2 metres) of colour k (0 white, 1 amber, 2 pale green, 3 a lamp's cold white);
   *  `level` = how bright the disc it becomes is to be; `dx`: metres to the lens's right (the second eye of a pair) */
  const DV = new THREE.Vector3(), DT = new THREE.Vector3();
  const disc = (k, p, level, dx = 0) => { const D = discs && discs[k]; if (!D || D.n >= D.max) return; DV.set(p[0], p[1], p[2]); DV.addScaledVector(DT.copy(CP).sub(DV).normalize(), 1.6).addScaledVector(CX, dx);      // (1.6 m towards the lens: before the thing it belongs to (a rack's posts, the carrier's leg, a lamp's own flaps), which would cut the ball into a lattice)
    const dist = DV.distanceTo(CP), Rv = dist * lensCoc * Math.abs(1 / lensFocus - 1 / dist), h = Math.max(0.66 * Rv, 0.01), o = D.n * 12; let j = 0;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { D.pos[o + j++] = DV.x + (CX.x * a + CY.x * b) * h; D.pos[o + j++] = DV.y + (CX.y * a + CY.y * b) * h; D.pos[o + j++] = DV.z + (CX.z * a + CY.z * b) * h; }
    D.lv = Math.max(D.lv || 0, level / 0.121); D.n++; };
  /** a rack at the matrix R, and the six that stand in it (lv: how brightly they are lit where they stand; eye: their eyes' level, big: their size; pal: which
   *  colours in turn; asDiscs: { unit, pal }: while the macro's lens is on, ONE of them has its eyes lit, as a pair of discs) */
  const putRack = (R, lv = 1, eye = 1, big = 1, pal = null, asDiscs = null, ri = 0) => { let ui = 0; mRack.setMatrixAt(nr++, R); for (const u of PT.RACK.units) { M3.makeRotationY(u[3]).setPosition(u[0], u[1], u[2]).premultiply(R); mUnit.setMatrixAt(nu, M3); mUnit.setColorAt(nu, C.setScalar(lv));
      if (asDiscs && macro && ui === asDiscs.unit) { V.set(PT.EYE[0], PT.EYE[1], PT.EYE[2]).applyMatrix4(M3); const k = asDiscs.pal[ri % asDiscs.pal.length]; disc(k, [V.x, V.y, V.z], DISC.eye, -0.19); disc(k, [V.x, V.y, V.z], DISC.eye, 0.19); }
      if (asDiscs && macro) M3.makeScale(0, 0, 0); else if (big !== 1) M3.multiply(EM.makeScale(big, big, 1).setPosition(PT.EYE[0] * (1 - big), PT.EYE[1] * (1 - big), 0));      // (eyes `big` times larger, about the middle between the two; none while they are drawn as discs)
      mEyes.setMatrixAt(nu, M3); const e = EYES[pal ? pal[ui % pal.length] : Math.floor(hash(nu * 29 + 11) * 3)], ev = asDiscs && macro ? 0 : eye; ui++; mEyes.setColorAt(nu, C.setRGB(e[0] * ev, e[1] * ev, e[2] * ev)); nu++; } };
  /** a beam from a to b, w wide and d deep, of a colour */
  const A3 = new THREE.Vector3(), B3 = new THREE.Vector3();
  const putBeam = (a, b, w, d, col) => { if (nb >= 64) return; A3.set(a[0], a[1], a[2]); B3.set(b[0], b[1], b[2]); const len = A3.distanceTo(B3); Q2.setFromUnitVectors(YAX, B3.sub(A3).divideScalar(len || 1)); V2.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    mBeam.setMatrixAt(nb, M3.compose(V2, Q2, SC.set(w, len, d))); mBeam.setColorAt(nb, C.setRGB(col[0], col[1], col[2])); nb++; };
  const putBox = (c, w, h, d, col, yaw = 0) => { if (nb >= 64) return; mBeam.setMatrixAt(nb, M3.compose(V2.set(c[0], c[1], c[2]), Q2.setFromAxisAngle(YAX, yaw), SC.set(w, h, d))); mBeam.setColorAt(nb, C.setRGB(col[0], col[1], col[2])); nb++; };
  const beacon = (t, seed) => 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(TAU * (1.35 + 0.3 * hash(seed)) * t + TAU * hash(seed + 5)), 8);      // an amber lamp that goes round: seen from one place it comes and goes

  function pose(f) {
    const t = f / 24; ne = nu = nr = nb = 0; if (discs) for (const D of discs) { D.n = 0; D.lv = 0; }
    // ---- THE FLYING LAMPS ----
    let k = 0, kh = 0, kr = 0;
    for (let i = 0; i < LAMPS.length; i++) { const L = LAMPS[i];
      if (f < L.on[0] || f > L.on[1]) { vol.off(slot[i]); continue; }      // (it is not there yet, or no longer: it is neither posed nor drawn)
      const p = L.pos(f), a = L.aim(f), lv = blocked.has(L.name) ? 0 : L.level(f), col = L.warm ? WARM : COLD;
      if (L.body === false) { vol.set(slot[i], { pos: p, aim: a, half: L.half, inner: L.inner, range: L.range, cd: L.cd, ball: L.ball, level: lv, ballR: 0.8, air: L.air }); emit(p[0], p[1], p[2], 0.05, col[0] * 96, col[1] * 96, col[2] * 96); continue; }
      const at = lampAttitude(L, f), s = L.size, hero = !!L.hero, mB = hero ? mBodyH : mBody, mHd = hero ? mHeadH : mHead, mGl = hero ? mGlowH : mGlow, ki = hero ? kh : k;
      Q.setFromEuler(E.set(at.pitch, at.yaw, at.roll, 'YXZ')); if (L.lock) { const w = L.lock(f); if (w > 0) Q.slerp(Q2.copy(lensQ(f)).multiply(lockRel(L)), w); }      // (it turns with the lens while it is to be still against it)
      M.compose(V.set(p[0], p[1], p[2]), Q, SC.setScalar(blocked.has(L.name) ? 0 : s)); mB.setMatrixAt(ki, M);
      for (let r = 0; r < 4; r++) { const o = PT.DRONE.rotors[r]; M2.makeRotationY((r === 0 || r === 3 ? 1 : -1) * TAU * 97 * t + r * 1.3 + i).setPosition(o[0], o[1], o[2]).premultiply(M); mRot.setMatrixAt(kr++, M2);
        if (hero) { M2.makeTranslation(o[0], o[1], o[2]).premultiply(M); mDisc.setMatrixAt(kh * 4 + r, M2); } }
      if (hero && decals[kh]) { decals[kh].matrix.copy(M); decals[kh].visible = !blocked.has(L.name); }
      // the head hangs from the ball and looks where the beam goes
      V2.set(PT.DRONE.ball[0], PT.DRONE.ball[1], PT.DRONE.ball[2]).applyMatrix4(M); AV.set(a[0], a[1], a[2]); M2.compose(V2, Q2.setFromUnitVectors(DOWN, AV), SC); mHd.setMatrixAt(ki, M2); mGl.setMatrixAt(ki, M2); if (hero) mLens.setMatrixAt(kh, M2);
      // (while the macro's lens is on, a far lamp's glass is a disc of light in rig.late, not an emitter: see DISC)
      const asDisc = macro && L.kind === 'register' && discs, rad = (L.cone ? 96 : 70) * Math.max(asDisc ? 0 : lv, 0.004); mGl.setColorAt(ki, C.setRGB(col[0] * rad, col[1] * rad, col[2] * rad));
      // its light leaves from just inside the glass
      V2.addScaledVector(AV, (PT.DRONE.glass - 0.04) * s);
      if (asDisc) { V.set(V2.x, V2.y, V2.z); const face = Math.max(0.15, -(AV.x * (V.x - CP.x) + AV.y * (V.y - CP.y) + AV.z * (V.z - CP.z)) / Math.max(V.distanceTo(CP), 1e-3)); disc(3, [V2.x, V2.y, V2.z], DISC.lamp * (0.4 + 0.6 * face) * lv); }
      vol.set(slot[i], { pos: [V2.x, V2.y, V2.z], aim: a, half: L.half, inner: L.inner, range: L.range, cd: L.cone ? L.cd : 500, ball: L.cone ? L.ball * (hero ? 0.55 : 1) : 0.25, level: lv, noCone: !L.cone, ballR: (hero ? 0.62 : 1.15) * s, air: L.air, hero });
      // (the flare of a hero lamp whose glass looks at the lens)
      if (hero && flares[kh]) { const fl = flares[kh], dx = CP.x - V2.x, dy = CP.y - V2.y, dz = CP.z - V2.z, dist = Math.hypot(dx, dy, dz) || 1, face = Math.max(0, (AV.x * dx + AV.y * dy + AV.z * dz) / dist), amt = lv * face * face * Math.min(1, 9 / (dist * dist)) * (blocked.has(L.name) ? 0 : 1);
        fl.visible = amt > 0.004 && !no.includes('light'); if (fl.visible) { const h = Math.min(0.55, 0.16 * dist); fl.matrix.makeBasis(CX, CY, V.crossVectors(CX, CY)).scale(SC.set(h * 1.6, h, 1)).setPosition(V2.x, V2.y, V2.z); fl.material.uniforms.uLateColor.value.setRGB(col[0] * 42 * amt, col[1] * 42 * amt, col[2] * 42 * amt); } }
      // a strobe on its back (two flashes, then dark), a steady lamp at its nose; the high ones wear a red one at the tail
      if (!asDisc) { const ph = (t / 1.4 + hash(i * 17 + 3)) % 1, fl = ph < 0.035 || (ph > 0.11 && ph < 0.145) ? 1 : 0; emitAt(M, [0, 0.115, -0.06], 0.013 * s, COLD, 96 * fl + 0.4); emitAt(M, [0, 0.0, 0.262], 0.009 * s, COLD, 14);
        if (L.kind === 'high') emitAt(M, [0, 0.02, -0.25], 0.012 * s, COLOR.red, 60); }
      if (hero) kh++; else k++; }
    nLive = k; nHero = kh; for (let i = kh; i < decals.length; i++) decals[i].visible = false; for (let i = kh; i < flares.length; i++) flares[i].visible = false;
    const city = f >= SPAN.city[0] && f <= SPAN.city[1];
    // ---- CARRIERS (the queue to the dock, the sky-bridge), their racks, the units in them ----
    if (city) for (let i = 0; i < CARRIERS.length; i++) { const Cr = CARRIERS[i], p = Cr.pos(f), yaw = Cr.yaw(f);
      M.compose(V.set(p[0], p[1], p[2]), Q.setFromAxisAngle(YAX, yaw), S1); mCarrier.setMatrixAt(i, M);
      if (Cr.rack(f)) RK.makeTranslation(0, PT.CARRIER.deck, 0).premultiply(M); else { const g = ARM.grip(f); RK.makeRotationY(yaw + ARM.yaw(f)).setPosition(g[0], g[1] - PT.RACK.h, g[2]); }
      putRack(RK, 1);
      emitAt(M, PT.CARRIER.beacon, 0.045, AMBER, 46 * beacon(t, i * 7 + 1)); for (const o of PT.CARRIER.lights) emitAt(M, o, 0.035, COLD, Cr.speed > 0 ? 40 : 6); }
    // ---- STACKERS: the truck and its mast, the carriage and forks at the height it carries, the rack crosswise on them ----
    if (city) for (let i = 0; i < STACKERS.length; i++) { const S = STACKERS[i], p = S.pos(f), lift = S.lift(f);
      M.makeRotationY(S.dir > 0 ? 0 : Math.PI).setPosition(p[0], 0, p[2]); mStack.setMatrixAt(i, M); M2.makeTranslation(0, lift, PT.STACKER.forkZ).premultiply(M); mFork.setMatrixAt(i, M2);
      RK.makeTranslation(0, lift + 0.01, PT.STACKER.rackZ).premultiply(M); putRack(RK, 1, S.near ? 1.5 : 1, S.near ? 1.8 : 1, S.near ? [0, 1, 2] : null);
      emitAt(M, PT.STACKER.beacon, 0.045, AMBER, 46 * beacon(t, i * 5 + 61)); for (const o of PT.STACKER.lights) emitAt(M, o, 0.035, COLD, 22); for (const o of PT.STACKER.tail) emitAt(M, o, 0.028, AMBER, 7); }
    // ---- THE STRADDLE CARRIERS (B.1.11): the two that pass near in frame 0, the one in the dive; their racks, their lights ----
    // (Those of frame 0 are seen only from frame 0 to 16, 15 to 21 m behind a macro at f/16: every point of light is a disc about 100 px across in a 1920 frame. Their
    //  eyes and beacons are drawn as discs for those frames: see DISC. No red on either: B.1.5.)
    { let ns = 0; for (const St of STRADDLES) { if (f < St.on[0] || f > St.on[1]) continue; const p = St.pos(f), th = St.yaw(f), rackY = typeof St.rackY === 'function' ? St.rackY(f) : St.rackY, dsc = St.discs && discs ? St.discs : null;
        M2.makeRotationY(th).setPosition(p[0], p[1], p[2]); M.copy(M2).scale(V.set(1, St.tall, 1)); mStr.setMatrixAt(ns++, M);      // (M2: its place; M: its frame, as tall as it is)
        St.racks.forEach(([rx, rz, turn], ri) => { RK.makeRotationY(turn || 0).setPosition(rx, rackY, rz).premultiply(M2); putRack(RK, 2.2, St.eye[1], St.eye[0], [[0, 1, 2, 0, 1, 2, 2, 0], [1, 0, 0, 2, 2, 1], [2, 0, 1, 1, 0, 2]][ri % 3], dsc, ri); });      // (white, amber, pale green in turn)
        if (St.lights[0] > 0) for (const o of PT.STRADDLE.lights) emitAt(M, o, St.lights[0], COLD, St.lights[1]);
        if (dsc && macro) { V.set(PT.STRADDLE.beacon[0], PT.STRADDLE.beacon[1], PT.STRADDLE.beacon[2]).applyMatrix4(M); disc(1, [V.x, V.y, V.z], DISC.beacon * beacon(t, 77 + ns)); }
        else { emitAt(M, PT.STRADDLE.beacon, 0.08, AMBER, 80 * beacon(t, 77 + ns)); for (const o of PT.STRADDLE.head) emitAt(M, o, 0.09, COLD, 80); for (const o of PT.STRADDLE.tail) emitAt(M, o, 0.05, COLD, 22); } }
      if (mStr) { mStr.count = ns; mStr.visible = ns > 0 && !no.includes('robots'); } }
    // ---- SWEEPERS ----
    if (city) for (let i = 0; i < SWEEPERS.length; i++) { const Sw = SWEEPERS[i], p = Sw.pos(f); M.compose(V.set(p[0], p[1], p[2]), Q.setFromAxisAngle(YAX, Sw.dir > 0 ? 0 : Math.PI), S1); mSweep.setMatrixAt(i, M);
      const o = PT.SWEEPER.brush; M2.makeRotationX(9.5 * t + i).setPosition(o[0], o[1], o[2]).premultiply(M); mBrush.setMatrixAt(i, M2); emitAt(M, PT.SWEEPER.beacon, 0.05, AMBER, 50 * beacon(t, i * 11 + 4)); }
    // ---- CRAWLERS on the wall's rails (each with a bar of light on its body: round 2), THE GONDOLA ----
    if (city) { for (let i = 0; i < CRAWLERS.length; i++) { const Kr = CRAWLERS[i], p = Kr.pos(f); M.makeRotationZ(Kr.dir > 0 ? 0 : Math.PI).setPosition(p[0], p[1], p[2]); mCrawl.setMatrixAt(i, M);
        emit(p[0], p[1] + Kr.dir * 0.36, p[2] - 0.3, 1, COLD[0] * 20, COLD[1] * 20, COLD[2] * 20, 0.26, 0.012, 0.012);
        if (i % 5 === 2) emitAt(M, PT.CRAWLER.beacon, 0.03, COLOR.red, 50 * beacon(t, i * 13 + 2)); else emitAt(M, PT.CRAWLER.beacon, 0.03, AMBER, 30 * beacon(t, i * 13 + 2)); }
      const p = GONDOLA.pos(f); M.makeTranslation(p[0], p[1], p[2]); mGond.setMatrixAt(0, M); emitAt(M, PT.GONDOLA.beacon, 0.04, AMBER, 44 * beacon(t, 131));
      V2.set(PT.GONDOLA.bar[0], PT.GONDOLA.bar[1], PT.GONDOLA.bar[2]).applyMatrix4(M); emit(V2.x, V2.y, V2.z, 1, COLD[0] * 28, COLD[1] * 28, COLD[2] * 28, 0.95, 0.014, 0.02); emit(p[0] - 0.72, p[1] - 0.1, p[2] - 0.175, 1, COLD[0] * 12, COLD[1] * 12, COLD[2] * 12, 0.012, 0.3, 0.008); }
    // ---- THE TRAINS ----
    if (city) { let nc = 0, nf = 0; for (const T of TRAINS) for (let i = 0; i < T.cars; i++) { const x = T.carX(i, f), kind = T.kind(i); M.makeTranslation(x, T.y, T.z);
        if (kind === 'flat') { mFlat.setMatrixAt(nf++, M); for (const rx of PT.FLAT.racks) { RK.makeTranslation(x + rx, T.y + PT.FLAT.deck, T.z); putRack(RK, 2.6); }
          emit(x + PT.FLAT.bar[0], T.y + PT.FLAT.bar[1], T.z, 1, COLD[0] * 34, COLD[1] * 34, COLD[2] * 34, 5.3, 0.028, 0.055); }      // the bar of light over the racks
        // v11 owner10 donut: (the head car of the second train is src/open2/donut.js's carriage while the insert plays: place.js sets rig.donutHide)
        // v11 owner21 metro2: (i <= 1: the insert is the train's first TWO cars now; it was i === 0)
        // v11 introB metro: (rig.donutCars: how many of the train's first cars the insert stands in: 2, or 3 with intro B)
        else { if (rig.donutHide && T === TRAINS[1] && i < (rig.donutCars || 2)) M.makeScale(0, 0, 0); mTrain.setMatrixAt(nc, M); mSlit.setMatrixAt(nc, M); nc++; }
        if (i === 0) for (const z of [-0.75, 0.75]) emit(x - 5.83, T.y + 0.95, T.z + z, 0.11, COLD[0] * 90, COLD[1] * 90, COLD[2] * 90);
        if (i === T.cars - 1) emit(x + 5.84, T.y + 1.1, T.z, 0.085, COLOR.red[0] * 80, COLOR.red[1] * 80, COLOR.red[2] * 80); } }
    // ---- THE ARM by the rail (two links and what holds them), and the crews at the welds ----
    if (city) { const Sd = ARM.shoulder, g = ARM.grip(f), W = [g[0], g[1] + 0.55, g[2]], hx = W[0] - Sd[0], hz = W[2] - Sd[2], hd = Math.hypot(hx, hz) || 1e-3, ux = hx / hd, uz = hz / hd, dy = W[1] - Sd[1];
      const d = Math.min(Math.max(Math.hypot(hd, dy), Math.abs(ARM.l1 - ARM.l2) + 0.15), ARM.l1 + ARM.l2 - 0.05), th = Math.atan2(dy, hd) + Math.acos(Math.min(Math.max((ARM.l1 * ARM.l1 + d * d - ARM.l2 * ARM.l2) / (2 * ARM.l1 * d), -1), 1));
      const El = [Sd[0] + ARM.l1 * Math.cos(th) * ux, Sd[1] + ARM.l1 * Math.sin(th), Sd[2] + ARM.l1 * Math.cos(th) * uz], yaw = Math.atan2(ux, uz), st = PT.COL.steel, ir = PT.COL.iron;
      putBox([ARM.base[0], ARM.base[1] + 0.16, ARM.base[2]], 2.1, 0.32, 2.1, ir, 0); putBeam([ARM.base[0], ARM.base[1] + 0.3, ARM.base[2]], [Sd[0], Sd[1] - 0.45, Sd[2]], 0.9, 0.9, st); putBox(Sd, 1.35, 0.95, 1.35, ir, yaw);
      putBox([Sd[0] - 1.25 * ux, Sd[1] + 0.1, Sd[2] - 1.25 * uz], 1.15, 0.85, 1.0, PT.COL.pale, yaw); putBeam(Sd, El, 0.52, 0.44, st); putBeam(El, W, 0.38, 0.34, st); putBox(El, 0.62, 0.62, 0.56, ir, yaw); putBox(W, 0.44, 0.40, 0.6, ir, yaw);
      putBeam([Sd[0] + 0.55 * ux, Sd[1] - 0.25, Sd[2] + 0.55 * uz], [Sd[0] + (El[0] - Sd[0]) * 0.45, Sd[1] + (El[1] - Sd[1]) * 0.45 - 0.1, Sd[2] + (El[2] - Sd[2]) * 0.45], 0.15, 0.15, PT.COL.bare);
      putBeam([El[0] + (Sd[0] - El[0]) * 0.3, El[1] + (Sd[1] - El[1]) * 0.3 - 0.2, El[2] + (Sd[2] - El[2]) * 0.3], [El[0] + (W[0] - El[0]) * 0.4, El[1] + (W[1] - El[1]) * 0.4 - 0.15, El[2] + (W[2] - El[2]) * 0.4], 0.12, 0.12, PT.COL.bare);
      putBeam(W, [g[0], g[1] + 0.04, g[2]], 0.10, 0.10, PT.COL.bare);
      emit(Sd[0], Sd[1] + 0.62, Sd[2], 0.06, AMBER[0] * 50 * beacon(t, 91), AMBER[1] * 50 * beacon(t, 91), AMBER[2] * 50 * beacon(t, 91)); emit(El[0], El[1] - 0.34, El[2], 0.05, COLD[0] * 70, COLD[1] * 70, COLD[2] * 70);
      for (const Wd of WELDS) { const w = weldAt(Wd, f), sway = 0.03 * Math.sin(t * 3.1 + Wd.seed);      // two small arms hold the tool between them: they hang from a soffit, or stand on a catwalk or on the cradle's deck
        Wd.crew.forEach((b0, j) => { const sx = j ? 1 : -1, up = b0[1] > w[1] ? -1 : 1, e0 = [b0[0] - sx * 0.12, b0[1] + up * 0.62, b0[2] - 0.2 + sway], t0 = [w[0] + sx * 0.07, w[1] + 0.03 + 0.5 * sway, w[2] + 0.05];
          putBox([b0[0], b0[1] + up * 0.06, b0[2]], 0.34, 0.12, 0.34, ir); putBeam(b0, e0, 0.11, 0.11, st); putBeam(e0, t0, 0.08, 0.08, st); }); }
      emit(CRADLE[0] + PT.CRADLE.beacon[0], CRADLE[1] + PT.CRADLE.beacon[1], CRADLE[2] + PT.CRADLE.beacon[2], 0.04, AMBER[0] * 44 * beacon(t, 151), AMBER[1] * 44 * beacon(t, 151), AMBER[2] * 44 * beacon(t, 151)); }
    // ---- THE WELDS: the arc, its light, its sparks (a spark is drawn along the way it flies: a streak two frames' sub-frames make longer) ----
    if (!city) { mSpark.count = 0; for (const ws of weldSlot) vol.off(ws); } else { let ns = 0; WELDS.forEach((Wd, wi) => { const on = Wd.on(f), w = weldAt(Wd, f), saw = Wd.throws && Wd.throws(f) ? 1 : 0;
        emit(w[0], w[1], w[2], 0.05, ARC[0] * 96 * on, ARC[1] * 96 * on, ARC[2] * 96 * on); if (saw && on < 0.2) emit(w[0], w[1], w[2], 0.03, SAW[0] * 60, SAW[1] * 60, SAW[2] * 60);
        vol.set(weldSlot[wi], { pos: w, aim: [0, -1, 0], half: Math.PI, range: 8.5, cd: Wd.cd, ball: 0.30, level: Math.max(on, saw * 0.05), omni: true, ballR: 1.8, air: 0.4 });
        for (let j = 0; j < Wd.n; j++) { const s = sparkAt(Wd, j, f); if (!s) continue; const h = s.heat, r = 0.018 + 0.02 * h, sp = Math.hypot(s.v[0], s.v[1], s.v[2]), len = Math.min(0.01 + sp / 200, 0.07);
          Q2.setFromUnitVectors(YAX, V.set(s.v[0], s.v[1], s.v[2]).divideScalar(sp || 1)); M3.compose(V2.set(s.p[0], s.p[1], s.p[2]), Q2, SC.set(r, r + len, r)); mSpark.setMatrixAt(ns, M3);
          mSpark.setColorAt(ns, C.setRGB(96 * h, 96 * 0.62 * h * h, 96 * 0.22 * h * h * h)); ns++; } }); mSpark.count = ns; }
    if (patrols && city) for (const b of patrols.bars(f)) { const along = Math.abs(Math.sin(b[3])) > 0.5; emit(b[0], b[1], b[2], 1, COLOR.red[0] * 60, COLOR.red[1] * 60, COLOR.red[2] * 60, along ? 0.016 : 0.068, 0.018, along ? 0.068 : 0.016); }      // the black units' red bars (0.136 m across the visor)
    // ---- THE LOW DOOR: its light comes on, its shutter comes down; the light from inside lies on the sill and the aisle before it; the two bollards' caps are lit ----
    if (mShut) { const sh = DOOR.shut(f), lt = DOOR.light(f), oh = PT.HOUSE.open[1]; M3.makeScale(PT.HOUSE.open[0], Math.max(oh * (0.05 + 0.95 * sh), 0.01), 1).setPosition(DOOR.x, oh, DOOR.z - 0.045); mShut.setMatrixAt(0, M3); mHGlow.setColorAt(0, C.setScalar(lt));
      if (city) for (const sx of [-1, 1]) emit(DOOR.x + sx * (PT.HOUSE.open[0] / 2 + 0.42), 0.80, DOOR.z - 0.62, 0.05, COLD[0] * 34 * lt, COLD[1] * 34 * lt, COLD[2] * 34 * lt, 1.5, 0.45, 1.5);
      if (city && lt > 0.004) vol.set(doorSlot, { pos: [DOOR.x, 1.25, DOOR.z + 0.30], aim: [0, -0.62, -0.78], half: 1.02, inner: 0.5, range: 7, cd: 150, ball: 0.0, level: lt, noCone: false, ballR: 0.6, air: 0.6 }); else vol.off(doorSlot); }
    mEm.count = ne; mUnit.count = nu; mEyes.count = nu; mRack.count = nr; mBeam.count = nb; mBody.count = mHead.count = mGlow.count = nLive; mBodyH.count = mHeadH.count = mGlowH.count = mLens.count = nHero; mDisc.count = nHero * 4; mRot.count = kr;
    for (const m of cityMeshes) m.visible = city && !m.userData.off; if (patrols) patrols.object.visible = city; for (const m of [mUnit, mEyes, mRack, mEm, mBody, mHead, mGlow, mRot, mBodyH, mHeadH, mGlowH, mLens, mDisc]) m.visible = m.count > 0 && !m.userData.off;
    for (const m of all) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    if (discs) for (const D of discs) { D.mesh.geometry.setDrawRange(0, D.n * 6); D.mesh.geometry.attributes.position.needsUpdate = true; D.mesh.material.uniforms.uLateColor.value.setRGB(D.col[0] * D.lv, D.col[1] * D.lv, D.col[2] * D.lv); D.mesh.userData.on = D.n > 0; }
  }
  // what it is made of, counted where it is busiest (frame 125: the city's side) and at frame 0 (what stands outside the wire)
  const tally = () => { let tris = 0, calls = 0; for (const m of all) { if (!m.visible || !m.count) continue; tris += (m.geometry.userData.tris || 0) * m.count; calls++; } const vs = vol.stats(), ps = patrols && patrols.object.visible ? patrols.stats() : { triangles: 0, drawCalls: 0, units: 0 };
    return { triangles: Math.round(tris + vs.triangles + ps.triangles), drawCalls: calls + vs.drawCalls + ps.drawCalls + decals.filter(d => d.visible).length + flares.filter(d => d.visible).length + (discs ? discs.filter(D => D.n > 0).length : 0) }; };
  CX.set(1, 0, 0); CY.set(0, 1, 0); CP.set(0, 5, -30);
  pose(125); const S125 = tally(), nSpark = mSpark.instanceMatrix.count; macro = true; lensCoc = 0.0019; lensFocus = 0.1; pose(0); const S0 = tally(); macro = false;
  const stats = () => ({ ...S125, atFrame0: S0, blackUnits: patrols ? patrols.stats().units : 0, textures: [...vol.stats().textures, ...decals.map((d, i) => ['swarm-stencil-' + i, 512, 128]), ...(ownEnv ? [['swarm-night (PMREM)', 768, 1024]] : [])], lights: 0, shadowMaps: vol.stats().shadowMaps || 0, lamps: nF, heroLamps: nH, beams: LAMPS.filter(L => L.cone && L.body !== false).length, workLights: LAMPS.filter(L => L.body === false).length,
    carriers: CARRIERS.length + STRADDLES.length, stackers: STACKERS.length, units: nRack * 6, sweepers: SWEEPERS.length, crawlers: CRAWLERS.length + 1, sparks: nSpark });
  // (?k={"o2":{"swarm":{"no":"all"}}}: nothing of this system is drawn or posed: for measuring what it costs. "time":1: the page says every 400 sub-frames how long its posing takes)
  if (no.includes('all')) { group.visible = false; for (const d of decals) d.visible = false; return { group, lampAt, lamps: LAMPS.length, update() {}, frame() {}, stats }; }
  let tn = 0, ta = 0, tb = 0;
  return { group, lampAt, lamps: LAMPS.length, volumes: vol, paths: { LAMPS, CARRIERS, STACKERS, SWEEPERS, CRAWLERS, GONDOLA, ARM, WELDS, TRAINS, PATROLS, STRADDLES, DOOR, HAUL, SPAN },
    /** a lamp by its name ('saccade', 'wire', 'files0', 'files1', 'pacer', ...): { pos(f), aim(f), level(f), half, range, cd, on } (for `air`'s midges in the saccade lamp's cone) */
    lamp: name => LAMPS.find(L => L.name === name) || null,
    /** the place's environment, if `air` has it only after this system is made (where rig.env was null these metals hold a small night of their own) */
    setEnv(tex) { for (const m of stds) { m.envMap = tex || null; m.needsUpdate = true; } },
    update(ts, ctx, cam) { const f = rig.frameOf(ts), t0 = KS.time ? performance.now() : 0, shown = !!group.parent && group.visible;
      // the lens of this sub-frame (before the engine moves it across its aperture): where it is and its own right and up, in O2 metres; is the macro's lens on?
      { const c = rig.engine.camera, L = rig.engine.lens; CX.set(1, 0, 0).applyQuaternion(c.quaternion); CY.set(0, 1, 0).applyQuaternion(c.quaternion); CP.copy(c.position).sub(O2); macro = f <= DISC.until; lensCoc = (L.focal * 0.001) / (2 * L.fstop) * (L.bokehScale || 1); lensFocus = Math.max(L.focus, 0.05); }
      pose(f); if (patrols && f >= SPAN.city[0] && f <= SPAN.city[1]) patrols.update(ts, f, ctx); const t1 = KS.time ? performance.now() : 0; if (!no.includes('light')) vol.update(ctx, f, shown);
      { const on = shown && !no.includes('light'); for (const m of vol.meshes) m.visible = on; if (discs) for (const D of discs) D.mesh.visible = on && D.mesh.userData.on; if (!on) for (const fl of flares) fl.visible = false; }      // (its things of light in rig.late go with its group: a place that leaves this system out takes the group out, place.js `o2only`)
      if (KS.time) { ta += t1 - t0; tb += performance.now() - t1; if (++tn % 400 === 0) { console.log(`[open2] swarm: posing ${(ta / 400).toFixed(3)} ms a sub-frame, the lamps' rows and hulls ${(tb / 400).toFixed(3)} ms (frame ${f.toFixed(0)})`); ta = tb = 0; } } },
    frame(t, cam) {}, stats };
}
