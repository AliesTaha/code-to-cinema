// air.js (v11 r3 open2). THE SYSTEM `air`: THE AIR AND THE LENS. The sky; the haze with volume; the rain that has just stopped; what every wet surface mirrors; the
// THREE lights of the whole place (made from the table src/open2/lights.js, which is this system's too) and their shadows; the lens's own look; the exposure.
// Contract: lab/v11/open2/BIBLE.md (B.1.5, B.1.6 `air`, B.1.11, sections 6, 7, 9). Decisions the bible left open: lab/v11/open2/air/DECISIONS.md.
//
//   export async function createAir(rig) -> { group, lights, fog, env, envCube, late, lens, world, update(ts, ctx, cam), frame(t, cam), leave(), stats() }
//     group     a THREE.Group in O2 METRES (the place moves it to the world)
//     lights    { moon, ambient, arc, arcB, star, belly, floods[3], apronMasts[2], board, lamps[3], search[2], masts[4], gate }: the THREE lights (rig.lights); nobody else makes one
//     fog       the engine's volumetric for this place: { params (level 0..1 scales all of it), render(renderer, ctx) -> texture (rgb in-scatter, a transmittance) }
//     env       what a wet surface mirrors: a PMREM texture for a three.js material's envMap (rig.env); the place seen from the lens's own position, made again every frame
//     envCube   the same world as a mip-mapped cube texture in the WORLD'S axes (rig.envCube): textureCube(envCube, dir) in a custom shader (a bead: flip dir.y)
//     late      a THREE.Group in O2 metres for lights that are IN the air (src/open2/late.js): drawn after the haze, additively, every sub-frame (rig.late)
//     world     air/world.js: WORLD (uniforms) and WORLD_GLSL (o2Sky, o2World): the far place as a function of a ray, for whoever wants it in a shader
//     leave()   puts the engine back as the film has it (the lens's blur scale): the place calls it when the film leaves the opening
//
// WHAT IS IN IT
//   THE SKY (air/world.js o2Sky): the last blue low behind the wall's left shoulder, two layers of cloud that drift, lit from below by the place and through by the
//     moon; THE MOON where map.js MOON says, never clean: a disc behind a moving veil, an aureole, a ring in the mist; a few stars in the gaps.
//   THE HAZE (air/haze.js): a marched medium: every lamp of the table makes its ball or its cone of light in it (the floods under the gallery, all five apron masts,
//     all four perimeter lamps, the yard's masts, the gate, the board, the two searchlights as true beams); the cutting ARC makes a ball of orange light in the smoke
//     of the cut, 9 cm past the fly; the STAR's bore a soft white cone in the wet air before it; the drill a burst three metres off. Ground mist with wisps; a high
//     mist in which the tower's top is lost; the Register's own shadow in the moon's haze (an analytic cylinder); two low glows (sodium over the apron, the yard's).
//   THE HANGING RAIN (air/beads.js): 2,222 drops in the crown's drip column, each a refracting bead that holds the place upside down.
//   THE LIGHTS: the table's, with what a table cannot say: the arc as two half-space lights (one of them throws the shadow map of frames 0 to 14.5: the fly's legs
//     along the wall, and THE GIANT SHADOW as it lifts), every lamp jittered over its own size from the sub-frame's random numbers (soft shadows, soft highlights),
//     the trench under the fly as a LINE of light, the floods barn-doored to the cast band by a cookie, the moon's map (it goes with the stretch: the apron, the
//     yard, then his window) with the Register as a caster that is drawn nowhere else.
//   THE LENS: the shutter of the dart (lights.js shutterAt); rig.env; the blur scale (bokehScale: the flight's own stop unless ?k={"o2":{"air":{"fstop0":32}}}).
// ctx.rand dims used: 100 .. 113 (and the haze's 8 .. 11).
import * as THREE from 'three';
import { lightsAt, shutterAt, FLOOD_CUT } from './lights.js';
import { slowShutter } from './introb/slowopen.js';      // v11 introB metro: (1 Dec 12:50, the owner: the opening's smear)
import { HERO, O2_ORIGIN, MOON, REGISTER, PLATE, APRON, WIRE, YARD, CITY, plateToO2 } from './map.js';
import { lateBegin } from './late.js';
import { COLUMN, FALLS } from './drips.js';
import { makeNoiseVolume } from '../fx/volumetric.js';
import { aim } from '../film/util.js';
import { Haze } from './air/haze.js';
import { WORLD, WORLD_GLSL } from './air/world.js';
import { createBeads } from './air/beads.js';
import { createEnv } from './air/env.js';
import { createDrops } from './air/drops.js';

const V = a => new THREE.Vector3(a[0], a[1], a[2]), C = (a, s = 1) => new THREE.Color(a[0] * s, a[1] * s, a[2] * s);
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, lerp = (a, b, u) => a + (b - a) * u, W3 = p => [p[0] + O2_ORIGIN[0], p[1] + O2_ORIGIN[1], p[2] + O2_ORIGIN[2]];
export const SWITCH = 72;      // the frame (mid-saccade: the picture is streaks) at which the Register's set of lights gives way to the wire's and the yard's

/** The floods' cookie: what of a flood's cone meets the wall inside the band (lights.js FLOOD_CUT). In the flood's own picture (three projects a spot light's map with
 *  the light's shadow camera: it looks from the lamp at its target, up = the world's). The wall is taken flat there (it falls away 0.1 m at the cone's edge). */
function floodCookie(L, size = 512) {
  const G = REGISTER.gallery.floods, px = new Uint8Array(size * size * 4), back = [0, G.y - 11.1, G.w], bl = Math.hypot(back[1], back[2]); back[1] /= bl; back[2] /= bl;      // (t, up, n) at the flood
  const yc = [0, back[2], -back[1]], fw = [0, -back[1], -back[2]], th = Math.tan(L.cone);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const a = ((i + 0.5) / size * 2 - 1) * th, b = ((j + 0.5) / size * 2 - 1) * th, dy = fw[1] + b * yc[1], dw = fw[2] + b * yc[2];
    let m = 0; if (dw < -1e-4) { const y = G.y + (-G.w / dw) * dy; m = sm((y - (L.cut[0] - 0.012)) / 0.024) * (1 - sm((y - (L.cut[1] - 0.04)) / 0.08)); }
    const k = (j * size + i) * 4; px[k] = px[k + 1] = px[k + 2] = Math.round(255 * m); px[k + 3] = 255; }
  const t = new THREE.DataTexture(px, size, size, THREE.RGBAFormat); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; t.name = 'open2-air-flood-cookie'; return t;
}

export async function createAir(rig) {
  const engine = rig.engine, renderer = engine.renderer, K = (rig.K && rig.K.o2 && rig.K.o2.air) || {}, group = new THREE.Group(); group.name = 'open2-air'; const T0 = lightsAt(0), tris = [];
  const tN = REGISTER.t, nN = REGISTER.n;
  // ================================================================================================================== THE SKY
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 64, 32), new THREE.ShaderMaterial({ uniforms: WORLD.uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${WORLD_GLSL}\nvarying vec3 vDir; void main() { gl_FragColor = vec4(o2Sky(normalize(vDir), uWT, 1.0), 0.0); }` }));      // (alpha 0: it shines by itself; the contact shadows leave it alone)
  sky.name = 'open2-air-sky'; sky.frustumCulled = false; sky.renderOrder = -10; group.add(sky); tris.push(64 * 32 * 2);
  // ================================================================================================================== THE LIGHTS (the one set)
  const lights = {};
  { const m = lights.moon = new THREE.DirectionalLight(C(T0.moon.color), T0.moon.lux); m.name = 'open2-air-moon'; m.castShadow = true; m.shadow.mapSize.set(K.moonMap || 4096, K.moonMap || 4096); m.shadow.bias = -0.0004; m.shadow.normalBias = 0.02; group.add(m, m.target); }
  lights.ambient = new THREE.HemisphereLight(C(T0.ambient.sky), C(T0.ambient.ground), T0.ambient.level); lights.ambient.name = 'open2-air-ambient'; group.add(lights.ambient);
  // the city's light on the Register's face (lights.js `city`): a hemisphere light whose `sky` is the wall's side: broad, cold, no highlight, no shadow
  { const c = lights.city = new THREE.HemisphereLight(C(T0.city.color), new THREE.Color(0, 0, 0), T0.city.lux); c.name = 'open2-air-city'; c.position.set(-T0.city.dir[0], -T0.city.dir[1], -T0.city.dir[2]); group.add(c); }
  const point = (L, name) => { const l = new THREE.PointLight(C(L.color), L.cd, L.range, 2); l.name = 'open2-air-' + name; l.position.copy(V(L.pos)); group.add(l); return l; };
  const spot = (L, name) => { const l = new THREE.SpotLight(C(L.color), L.cd, L.range, L.cone, L.penumbra ?? 0.6, 2); l.name = 'open2-air-' + name; l.position.copy(V(L.pos)); l.target.position.copy(V(L.to)); group.add(l, l.target); return l; };
  // THE ARC: a point of light 9 mm off the wall. Two half-space lights back to back along the text (a point light's shadow is six maps; a spot's is one): `arc` looks
  // back along the line at the fly and the lens and throws the shadows; `arcB` lights the wall beyond the cutter. Together they are the table's one point light.
  const half = name => { const l = new THREE.SpotLight(C(T0.arc.color), 0, T0.arc.range, Math.PI / 2 - 1e-4, 0, 2); l.name = 'open2-air-' + name; group.add(l, l.target); return l; };
  lights.arc = half('arc'); lights.arcB = half('arcB'); const FLARE_FROM = 14.5; if (!K.noFlare) { lights.flare = lights.arc; lights.flareFrom = FLARE_FROM; }      // [the same test by `engraver`: it tells the engraver that its own sheet of the flare's light is not wanted from that frame]
  // (its shadow map begins 2 cm from the arc along the line: the arc is a ball of plasma under the nozzle's mouth, not a point inside the nozzle, and what the head
  //  itself would shadow is the engraver's to model. With a 2 mm near plane the blockout's nozzle, whose tip stands half a millimetre lower than the table's arc,
  //  shut the light in: the wall was lit 5.5 cm round the arc and the fly stood in the dark. ?k={"o2":{"air":{"arcNear":0.002}}} is that older map.)
  { const s = lights.arc.shadow; s.mapSize.set(4096, 4096); s.focus = 0.5; s.camera.near = K.arcNear ?? 0.02; s.bias = -0.00003; s.normalBias = 0.00004; s.radius = 1.5; }
  // THE STAR: the light that comes OUT of the drilled hole: a wide cone along the wall's normal from the bore's mouth. Nothing of it lies on the wall beside the hole
  // (the bore dims itself: bible B.1.11, 2); what stands up out of the wall within its reach (the fly's wing, 23 mm off) is rimmed by it.
  lights.star = new THREE.SpotLight(C(T0.star.color), 0, 0.12, 1.45, 0.28, 2); lights.star.name = 'open2-air-star'; group.add(lights.star, lights.star.target); lights.belly = point(T0.belly, 'belly');
  const cookie = floodCookie(T0.floods[0]);
  lights.floods = T0.floods.map((L, i) => { const l = spot(L, 'flood' + i); l.map = cookie; return l; });
  { const s = lights.floods[1].shadow; s.mapSize.set(2048, 2048); s.camera.near = 0.15; s.bias = -0.0006; s.normalBias = 0.01; s.radius = 2; }
  lights.apronMasts = T0.apronMasts.slice(0, 2).map((L, i) => spot(L, 'apronMast' + i)); lights.board = spot(T0.board, 'board');
  lights.lamps = T0.lamps.slice(0, 3).map((L, i) => spot(L, 'lamp' + i)); lights.search = T0.search.map((L, i) => spot(L, 'search' + i)); lights.masts = T0.masts.map((L, i) => spot(L, 'mast' + i)); lights.gate = point(T0.gate, 'gate');
  // the Register as the moon sees it: a caster that is drawn in the moon's map and nowhere else (the tower's shadow on the apron, on the portal, on the fence)
  { const R = REGISTER, g = new THREE.CylinderGeometry(R.R + R.lip.out, R.R + R.lip.out, R.crown.y[1], 96, 1, false); g.translate(R.centre[0], R.crown.y[1] / 2, R.centre[1]);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); m.name = 'open2-air-register-caster'; m.castShadow = true; m.frustumCulled = false; m.renderOrder = -9; if (!K.noCaster) group.add(m); tris.push(96 * 4); }
  // ================================================================================================================== THE HAZE
  const params = { level: 1, density: 0.0042, heightFalloff: 0.009, baseHeight: O2_ORIGIN[1], albedo: 0.94, anisotropy: 0.62, ambient: [0.050, 0.074, 0.142],
    noiseScale: 0.030, noiseAspect: 1.7, noiseStrength: 0.55, wind: [1.4, 0.0, 0.5], steps: rig.draft ? 10 : 16, lightSteps: rig.draft ? 5 : 10, maxDistance: 900, resolutionScale: 0.5, depthTolerance: 0.01, threshold: 1e-4,
    mist: { density: 0.030, height: 1.5 },
    cloud: { base: O2_ORIGIN[1] + 186, ramp: 24, density: 0.0055, wave: 9, scale: 260, billow: 0.75, billowScale: 120, wind: [4, 1.5], lumps: 1.1 },
    glow: { a: { centre: W3([-12, 0, -26]).filter((_, i) => i !== 1), color: [0.085, 0.050, 0.020], radius: 60, height: 16 }, b: { centre: W3([0, 0, 44]).filter((_, i) => i !== 1), color: [0.066, 0.072, 0.080], radius: 110, height: 24 },
      under: { color: [0.070, 0.062, 0.054], radius: 380, depth: 40 } },
    moon: { dir: MOON.dir, color: MOON.color, level: 15 * 0.065 }, shadow: { centre: [REGISTER.centre[0] + O2_ORIGIN[0], REGISTER.centre[1] + O2_ORIGIN[2]], radius: REGISTER.R + REGISTER.lip.out, top: O2_ORIGIN[1] + REGISTER.crown.y[1], on: 1 },
    puffs: [null, null, null, null], ...(K.haze || {}) };
  const noise = makeNoiseVolume(64, 20491);
  // set A: the Register's (to the saccade). set B: the wire's and the yard's (from it)
  const hazeA = new Haze(engine, params, 11, noise), hazeB = new Haze(engine, params, 14, noise);
  const feed = (l, L, o = {}) => { l.on = (L.cd ?? 1) > 0 ? 1 : 0; l.pos = W3(L.pos); l.color = L.color; l.level = L.cd; l.range = L.range || 0; l.cone = L.cone ?? -1; l.penumbra = L.penumbra ?? 0.5; l.near = 0; l.extinct = 0; l.omni = 0; l.radius = 0.1; l.scale = 1;
    if (L.to) l.dir = [L.to[0] - L.pos[0], L.to[1] - L.pos[1], L.to[2] - L.pos[2]]; Object.assign(l, o); };
  const fog = { params, lateScene: new THREE.Scene(), late: null, hazes: [hazeA, hazeB] };
  const late = new THREE.Group(); late.name = 'open2-late'; late.position.set(O2_ORIGIN[0], O2_ORIGIN[1], O2_ORIGIN[2]); fog.late = late; fog.lateScene.add(late);
  // THE DRIP LINES (air/drops.js; src/open2/drips.js FALLS): streaks of light, drawn with the things that are in the air
  // (and the midges: in the hero perimeter lamp's ball of mist; where the lamp of the saccade passes at 73, under it, in its cone: that lamp is `swarm`'s and no THREE
  //  light, so `air` keeps a light for it that lights nothing but what is in the air: it follows map.js CITY.lamps.saccade and shines straight down)
  const SAC = CITY.lamps.saccade, sacAt = f => { const Kk = SAC.keys; let i = 1; while (i < Kk.length - 1 && Kk[i][0] < f) i++; const a = Kk[i - 1], b = Kk[i], u = Math.min(1, Math.max(0, (f - a[0]) / (b[0] - a[0]))); return [lerp(a[1][0], b[1][0], u), lerp(a[1][1], b[1][1], u), lerp(a[1][2], b[1][2], u)]; };
  const sacLight = new THREE.SpotLight(C([0.84, 0.92, 1.0]), 2600, 14, 0.5, 0.5, 2); sacLight.name = 'open2-air-saccade-lamp (for what is in the air only)';
  const HL = WIRE.lamps[1].at, S73 = sacAt(73);
  // (THE HANGING RAIN is made first: while its beads fall past the lens they are drawn as streaks with the drip lines)
  // v11 r3 open2 (the integrator, round 4): (`scale`: the beads' size, air/beads.js)
  const beads = createBeads({ flight: rig.flight, column: COLUMN, scale: K.beadScale || [1, 1] });
  const drops = createDrops(FALLS, O2_ORIGIN, { midges: K.noMidges ? [] : [{ at: [HL[0], HL[1] - 0.9, HL[2] - 0.3], r: 1.1, n: 90 }, { at: [S73[0], S73[1] - 1.5, S73[2]], r: 1.3, n: 110 }],
    beads: K.noBeads || K.stillLens ? null : { points: beads.points, speed: beads.speed, h0: beads.h0, gain: K.beadStreak ?? 0.4 } }); fog.lateScene.add(drops.mesh); drops.addLight(sacLight);
  drops.addLight(lights.board, { gain: 1 }).addLight(lights.apronMasts[0]).addLight(lights.apronMasts[1]).addLight(lights.lamps[0]).addLight(lights.lamps[1]).addLight(lights.lamps[2]).addLight(lights.moon, { gain: 0.5 });
  // THE LENS AT THE TWO ENDS OF A DROP'S SLICE OF THE SHUTTER (air/drops.js): the engine's own view of this sub-frame (with its point of the lens and its jitter),
  // moved by the flight's own motion between the instants: P * E * pose(f)^-1 * pose(f +- half a slice). The pose is the film's own (src/film/util.js aim: look-at,
  // then roll), from flight.js camAt, so it is a pure function of the frame. In the whip of frames 69 to 76 it is the lens that makes a drop's streak.
  const _pc = new THREE.PerspectiveCamera(), _qa = new THREE.Quaternion(), _W0 = new THREE.Matrix4(), _Vx = new THREE.Matrix4(), _VPa = new THREE.Matrix4(), _VPb = new THREE.Matrix4(), _slice = { a: _VPa, b: _VPb };
  const poseAt = fr => { const c = rig.flight.camAt(fr / 24); aim(_pc, c.pos, c.look, c.roll || 0); _pc.updateMatrixWorld(true); return _pc; };
  const sliceCams = (f, dt, cam) => { const h = 0.5 * dt * 24; _W0.copy(poseAt(f).matrixWorld);
    for (const [fr, out] of [[f + h, _VPa], [f - h, _VPb]]) { _Vx.copy(poseAt(fr).matrixWorldInverse); out.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(_W0).multiply(_Vx); }
    return _slice; };
  fog.render = (renderer_, ctx) => { const p = params; if (!(p.level > 0) || K.noHaze) return null;
    const f = rig.frameOf(ctx.ts), hz = f < SWITCH ? hazeA : hazeB, cam = engine.camera, rt = hz.render(renderer_, ctx, f / 24);
    { const falls = f > 66 && f < 134 && !K.noDrops, streaks = beads.visible(f) && !K.noBeads && !K.stillLens; drops.mesh.visible = falls || streaks; drops.uniforms.uFallsOn.value = falls ? 1 : 0; drops.uniforms.uBeadsOn.value = streaks ? 1 : 0; }
    // the things of light that are IN the air (src/open2/late.js): added over the haze, each dimmed by the haze before it
    if (late.children.length || drops.mesh.visible) { lateBegin(cam, ctx, rt.width, rt.height, [p.density * p.level, p.heightFalloff, O2_ORIGIN[1], p.level]);
      if (drops.mesh.visible) { drops.update(f); { const q = sacAt(f); sacLight.visible = f > 68 && f < 80; sacLight.position.set(q[0] + O2_ORIGIN[0], q[1] + O2_ORIGIN[1], q[2] + O2_ORIGIN[2]); sacLight.target.position.set(q[0] + O2_ORIGIN[0], q[1] + O2_ORIGIN[1] - 5, q[2] + O2_ORIGIN[2]); sacLight.updateMatrixWorld(true); sacLight.target.updateMatrixWorld(true); } drops.frame(ctx, { density: p.density * p.level, falloff: p.heightFalloff, groundY: O2_ORIGIN[1], level: p.level, /* v11 owner27 skyr2: */ rate: rig.rateOf ? rig.rateOf(ctx.t) : 1 }, K.stillLens ? null : dt => sliceCams(f, dt, cam)); }      // v11 owner27 skyr2: (the slowed clock's share is in the drops' own slice now: `rate` below; it was `dt * rig.rateOf(...)` here, and the drip lines' own fall was not slowed)
      const ac = renderer_.autoClear; renderer_.autoClear = false; renderer_.setRenderTarget(rt); renderer_.render(fog.lateScene, cam); renderer_.autoClear = ac; }
    return rt.texture; };
  // ================================================================================================================== THE HANGING RAIN
  if (!K.noBeads) group.add(beads.mesh); tris.push(beads.count * 2);
  // ================================================================================================================== WHAT A WET SURFACE MIRRORS
  const env = createEnv(renderer, { size: K.envSize || 512 });
  const blinkAt = f => { const [a, b, c] = CITY.eye.blink; return f <= a || f >= c ? 0 : f < b ? sm((f - a) / (b - a)) : 1 - sm((f - b) / (c - b)); };
  const worldAt = f => { const u = WORLD.uniforms, T = lightsAt(f); u.uWT.value = f / 24; u.uWBlink.value = blinkAt(f); u.uWAir.value.set(params.density * params.level, params.heightFalloff, params.moon.level * params.level, params.anisotropy); u.uWAirAmb.value.set(params.ambient[0], params.ambient[1], params.ambient[2]); u.uWLamp.value[u.uWLamp.value.length - 1].w = T.aircraft.glow * T.aircraft.level; };
  worldAt(0); env.update(rig.flight.flightAt(0).pos, 0);

  // ================================================================================================================== every sub-frame
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), tV = V(tN), nV = V(nN), upV = new THREE.Vector3(0, 1, 0), mDir = V(MOON.dir), mX = new THREE.Vector3().crossVectors(mDir, upV).normalize(), mY = new THREE.Vector3().crossVectors(mX, mDir).normalize();
  const disc = (u1, u2) => { const r = Math.sqrt(u1), a = 6.2831853 * u2; return [r * Math.cos(a), r * Math.sin(a)]; };
  // the moon's map: it goes with the stretch. [frame from, centre (O2), half-size (m), depth before and behind the centre along the light (m)]
  const MOON_MAPS = [[0, [-6, 0, -16], 50, 330, 80], [112, [0, 0, 42], 56, 300, 90], [190, [HERO.centre[0], HERO.centre[1], HERO.centre[2] + 1.2], 3.2, 40, 20]];
  let moonKey = -1;
  const setMoon = (f, T, ctx) => { const m = lights.moon; let k = 0; for (let i = 0; i < MOON_MAPS.length; i++) if (f >= MOON_MAPS[i][0] - 1e-6) k = i; const M = MOON_MAPS[k], c = m.shadow.camera;
    // (its softness is the cell's shaft's: a lamp 0.10 m in radius 16 m away: an edge of 0.36 degrees)
    const [jx, jy] = ctx && ctx.spp > 1 ? disc(ctx.rand(100), ctx.rand(101)) : [0, 0], soft = 0.0063;
    _a.copy(mDir).addScaledVector(mX, jx * soft).addScaledVector(mY, jy * soft).normalize();
    m.target.position.set(M[1][0], M[1][1], M[1][2]); m.position.copy(m.target.position).addScaledVector(_a, -M[3]);
    if (k !== moonKey) { moonKey = k; c.left = c.bottom = -M[2]; c.right = c.top = M[2]; c.near = 1; c.far = M[3] + M[4]; c.updateProjectionMatrix(); m.shadow.bias = k === 2 ? -0.0004 : -0.00012; m.shadow.normalBias = k === 2 ? 0.01 : 0.05; }      // (an orthographic map's depth is linear: 0.00012 of 410 m is 5 cm)
    m.intensity = T.moon.lux; m.castShadow = !K.noMoonMap; };
  const put = (l, L) => { l.position.copy(V(L.pos)); l.intensity = L.cd; if (L.to && l.target) l.target.position.copy(V(L.to)); if (L.range) l.distance = L.range; };
  const AMB_CELL = { sky: [0.50, 0.66, 1.0], ground: [0.22, 0.28, 0.40], level: 1.0 };      // (bible section 7: from 196 `air`'s ambient is the cell's own colour, so that the change of fill is a change of nothing)
  const set = (f, ctx) => { const T = lightsAt(f), A = f < SWITCH, R = d => (ctx && ctx.spp > 1 ? ctx.rand(d) : 0.5);
    setMoon(f, T, ctx);
    lights.city.intensity = T.city.lux * (K.city ?? 1); lights.city.visible = lights.city.intensity > 0;
    { const w = sm((f - 176) / 20), a = T.ambient; lights.ambient.color.setRGB(lerp(a.sky[0] * a.level, AMB_CELL.sky[0], w), lerp(a.sky[1] * a.level, AMB_CELL.sky[1], w), lerp(a.sky[2] * a.level, AMB_CELL.sky[2], w));
      lights.ambient.groundColor.setRGB(lerp(a.ground[0] * a.level, AMB_CELL.ground[0], w), lerp(a.ground[1] * a.level, AMB_CELL.ground[1], w), lerp(a.ground[2] * a.level, AMB_CELL.ground[2], w)); lights.ambient.intensity = 1; }
    // ---- the arc (and the same light as the drill's burst): a point a millimetre across
    { const L = T.arc, on = L.cd > 0 && (f < 17.6 || (f > 43 && f < 49)); _a.copy(V(L.pos)).addScaledVector(tV, (R(102) - 0.5) * 0.0012).addScaledVector(upV, (R(103) - 0.5) * 0.0012);
      for (const [l, sgn] of [[lights.arc, -1], [lights.arcB, 1]]) { l.visible = on; l.position.copy(_a); l.target.position.copy(_a).addScaledVector(tV, sgn); l.intensity = L.cd; l.distance = L.range; }
      lights.arc.castShadow = on && L.shadow !== false; }
    // ---- [A TEST BY `engraver` IN ITS OWN TEST COPY OF THIS FILE: a proposal for `air` and the integrator: lab/v11/open2/engraver/DECISIONS.md, 2] THE LAST OF THE ARC AS
    //      THE THINGS THAT CARRY IT: from 14.5 the arc's lamp (with its shadow map) stands where `engraver` has the arc's last globule (to 16.56) and then THE FLARE
    //      (16.56 to 21): rig.engraver.flareAt(frame) -> { p (plate), cd, on, stage }. It is aimed at the fly (the fly is in the middle of its shadow map) and
    //      its map begins 8 mm from it (a wing passes 12 mm from the globule). The real fly throws its shadows from them: the hang's, and THE GIANT SHADOW of 17.
    { const l = lights.arc, FL = !K.noFlare && f >= FLARE_FROM && f < 21.2 && rig.engraver && rig.engraver.flareAt ? rig.engraver.flareAt(f) : null, near = FL ? 0.008 : (K.arcNear ?? 0.02);
      if (l.shadow.camera.near !== near) { l.shadow.camera.near = near; l.shadow.camera.updateProjectionMatrix(); }
      if (FL && FL.on > 0.002) { const p = plateToO2(FL.p), to = f <= 18.5 && rig.fly && rig.fly.seenAt ? rig.fly.seenAt(f) : plateToO2([0.045, 0.012, 0]); l.visible = true; l.position.set(p[0], p[1], p[2]).addScaledVector(tV, (R(102) - 0.5) * 0.003).addScaledVector(upV, (R(103) - 0.5) * 0.003);
        l.target.position.set(to[0], to[1], to[2]); l.intensity = FL.cd * (K.flare ?? 1); l.distance = 2.5; l.castShadow = true; lights.arcB.visible = false; }
      else if (FL) { l.visible = false; lights.arcB.visible = false; } }
    // ---- the star (jittered over its bore), the trench under the fly (a line of light along the G's stem)
    // (three.js does not let a light's inverse square fall under 0.1 m: max(d * d, 0.01). At the macro every THREE light is nearer than that to what it lights: the
    //  arc's 2.4 cd IS 240 lux at the fly by that rule (the table's own number); the star and the trench are given the level that makes the table's lux at the fly
    //  under the same rule (110 lux at the wing 23 mm from the bore; 150 on the belly), and a short reach in place of the square law. The haze and any shader that
    //  takes the table itself have the true law.)
    { const L = T.star, [dx, dy] = disc(R(104), R(105)); lights.star.visible = A && f < 36; lights.star.position.copy(V(L.pos)).addScaledVector(nV, -0.003).addScaledVector(tV, dx * 0.0035).addScaledVector(upV, dy * 0.0035); lights.star.target.position.copy(lights.star.position).add(nV); lights.star.intensity = L.cd / (0.023 * 0.023) * 0.01 * (K.star ?? 1); lights.star.distance = 0.12; }
    { const L = T.belly; lights.belly.visible = A && L.cd > 0; lights.belly.position.copy(V(L.pos)).addScaledVector(nV, -0.0013).addScaledVector(upV, (R(106) - 0.5) * 0.020).addScaledVector(tV, (R(107) - 0.5) * 0.002);      /* (it lies IN the trench, under the wall's skin: it lights what stands over the trench, not the wall beside it) */ lights.belly.intensity = L.cd / 0.02 * 1.5 * (K.belly ?? 1); lights.belly.distance = 0.03; }
    // ---- the floods under the gallery (each jittered along its own glass), barn-doored by their cookie; the middle one throws shadows while the lens is before the band
    lights.floods.forEach((l, i) => { const L = T.floods[i]; l.visible = A; put(l, L); const j = (R(108 + (i & 1)) - 0.5) * 0.26; l.position.x += tV.x * j; l.position.z += tV.z * j; });
    lights.floods[1].castShadow = A && f >= 34 && f < 70;
    lights.apronMasts.forEach((l, i) => { l.visible = f < 114; put(l, T.apronMasts[i]); }); lights.board.visible = f < 118; put(lights.board, T.board);
    // ---- the wire's and the yard's
    lights.lamps.forEach((l, i) => { l.visible = !A && f < 142; put(l, T.lamps[i]); }); lights.masts.forEach((l, i) => { l.visible = !A; put(l, T.masts[i]); }); lights.gate.visible = !A; put(lights.gate, T.gate);
    lights.search.forEach((l, i) => { l.visible = !A && (i === 0 || f >= 140); put(l, T.search[i]); });
    // ---- the haze's own lights (a slot is a plain record: air/haze.js)
    const h = (A ? hazeA : hazeB).lights; let n = 0;
    if (A) { feed(h[n++], T.arc, { radius: 0.0015, scale: K.arcHaze ?? 1 });
      feed(h[n++], { ...T.star, to: [T.star.pos[0] + nN[0], T.star.pos[1], T.star.pos[2] + nN[2]], cone: 0.55, penumbra: 0.9 }, { radius: 0.003, scale: f < 36 ? (K.starHaze ?? 2) : 0, range: 0.3 });
      for (const L of T.floods) feed(h[n++], L, { radius: 0.12, scale: 0.55 });
      for (const L of T.apronMasts) feed(h[n++], L, { radius: 0.3, omni: 0.012, scale: 0.45, penumbra: 0.6 });
      feed(h[n++], T.board, { radius: 0.8, scale: 0.5, penumbra: 0.8 });
    } else { for (const L of T.lamps) feed(h[n++], L, { radius: 0.15, omni: 0.02, scale: 0.6, penumbra: 0.6 });
      for (const L of T.search) { const d = _b.set(L.to[0] - L.pos[0], L.to[1] - L.pos[1], L.to[2] - L.pos[2]).normalize(), nr = 0.32 / Math.tan(L.cone); feed(h[n++], { ...L, pos: [L.pos[0] - d.x * nr, L.pos[1] - d.y * nr, L.pos[2] - d.z * nr] }, { near: nr, extinct: 1, radius: 0.3, scale: K.beam ?? 1.0, penumbra: 0.35 }); }
      for (const L of T.masts) feed(h[n++], L, { radius: 0.4, omni: 0.008, scale: 0.32, penumbra: 0.6 });
      feed(h[n++], T.gate, { radius: 0.5, scale: 0.8 }); feed(h[n++], T.board, { radius: 0.8, scale: f < 120 ? 0.5 : 0, penumbra: 0.8 });
      for (const L of T.apronMasts.slice(0, 2)) feed(h[n++], L, { radius: 0.3, omni: 0.012, scale: f < 120 ? 0.45 : 0, penumbra: 0.6 }); }
    // ---- the puffs: the wet air before the hero line; the smoke of the cut (it rises from the arc, and hangs a second after the arc is out); the bore's mouth; the drill's burst
    { const P = params.puffs, cutting = PLATE.arcOn(f), linger = f < 14.5 ? 1 : Math.exp(-(f - 14.5) / 9), drill = REGISTER.engraver.drill, db = f > drill.from - 1 && f < drill.to + 14 ? Math.min(1, (f - drill.from + 1) / 2) * Math.exp(-Math.max(f - drill.to, 0) / 6) : 0;
      if (f < 40) { const arc = plateToO2([PLATE.headAt(Math.min(f, 14.5)), PLATE.cellV, PLATE.arcStandoff]), drift = 0.004 * Math.sin(f * 0.9);
        // (the smoke of the cut: a core a centimetre across round the arc, and a plume that rises from it along the wall, thinner and wider as it goes; at 62 mm a
        //  puff of 2 cm is a third of the frame: the densities are small, and it is the light's own 1 / distance that makes the ball)
        const rise = 0.02 * Math.max(f - 14.5, 0) / 10, sk = (K.smoke ?? 1) * linger;
        P[0] = { pos: W3([arc[0] + nN[0] * 0.026 + tN[0] * drift * 2, arc[1] + 0.095 + rise * 1.6, arc[2] + nN[2] * 0.026 + tN[2] * drift * 2]), radius: 0.050, density: 0.10 * sk * sm((30 - f) / 8), wisp: 26, wispStrength: 0.95 };
        P[1] = { pos: W3([arc[0] + nN[0] * 0.004, arc[1] + 0.006, arc[2] + nN[2] * 0.004]), radius: 0.012, density: 0.07 * sk * (0.5 + 0.5 * cutting), wisp: 70, wispStrength: 0.8 };
        P[2] = { pos: W3([arc[0] + nN[0] * 0.012 + tN[0] * drift, arc[1] + 0.040 + rise, arc[2] + nN[2] * 0.012 + tN[2] * drift]), radius: 0.028, density: 0.22 * sk, wisp: 40, wispStrength: 0.95 };
        P[3] = { pos: W3(plateToO2([PLATE.star[0], PLATE.star[1], 0.018])), radius: 0.022, density: 0.15 * sm((36 - f) / 4), wisp: 40, wispStrength: 0.6 };
        // (from 30 the lens is a metre off: the floods' light has volume in the wet air that hangs round the gallery)
        if (f >= 28) P[0] = { pos: W3(plateToO2([0.3, 1.2, 2.6])), radius: 6.5, density: (K.galleryMist ?? 0.032) * sm((f - 28) / 6), wisp: 0.9, wispStrength: 0.75 };
      } else if (f < 62 && db <= 0) { P[0] = { pos: W3(plateToO2([0.3, 1.2, 2.6])), radius: 6.5, density: (K.galleryMist ?? 0.032) * sm((62 - f) / 6), wisp: 0.9, wispStrength: 0.75 }; P[1] = P[2] = P[3] = null;
      } else if (db > 0) { const at = plateToO2([drill.at[0], drill.at[1], 0.05]); P[0] = { pos: W3(at), radius: 0.22, density: 0.30 * db, wisp: 9, wispStrength: 0.8 }; P[1] = { pos: W3([at[0], at[1] + 0.35, at[2]]), radius: 0.34, density: 0.12 * db, wisp: 6, wispStrength: 0.9 }; P[2] = null;
        P[3] = { pos: W3(plateToO2([0.3, 1.2, 2.6])), radius: 6.5, density: (K.galleryMist ?? 0.032) * sm((62 - f) / 6), wisp: 0.9, wispStrength: 0.75 }; }
      else P[0] = P[1] = P[2] = P[3] = null; }
    params.shadow.on = f < 196 ? 1 : 0;
    // the arc's light in the smoke is cut by the fly, the nozzle and the burrs (its own shadow map); the middle flood's in the gallery's mist by the rail and the overseers
    hazeA.shadow = f < 17.6 ? { slot: 0, light: lights.arc } : f >= 34 && f < 70 ? { slot: 3, light: lights.floods[1] } : null;
    worldAt(f); };
  set(0, null);
  // ?k={"o2":{"air":{"wet":1}}}: for this system's own pictures: the blockouts of the other systems are matt; this gives each of them a wet skin that takes rig.env, so
  // that the lights, the shadows and the mirror can be judged on something. It changes nothing unless it is asked for.
  let wetDone = false;
  const wetTest = () => { wetDone = true; rig.group.traverse(o => { if (!o.isMesh || !o.material || !o.material.isMeshLambertMaterial) return; const m = o.material, c = m.color, dark = c.r + c.g + c.b < 0.5;
    o.material = new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(dark ? 1 : 0.6), map: m.map, side: m.side, roughness: K.wet === 2 ? 0.12 : 0.24, metalness: dark ? 0.85 : 0.55, envMap: env.texture, envMapIntensity: 1 }); o.castShadow = true; o.receiveShadow = true; }); };
  const api = { group, lights, fog, env: env.texture, envCube: env.cube, late, world: { WORLD, WORLD_GLSL }, beads, hazes: [hazeA, hazeB],
    // (the macro's stop: the flight's own, f/16, unless a test asks for another: ?k={"o2":{"air":{"fstop0":32}}} holds that stop to frame 15 and gives it back by 19)
    lens: { shutterAt, bokehAt: f => (K.fstop0 && f < 19 ? lerp(rig.flight.flightAt(Math.max(f, 0) / 24).fstop / K.fstop0, 1, sm((f - 15) / 4)) : 1) },
    update(ts, ctx, cam) { const f = rig.frameOf(ts); if (K.wet && !wetDone) wetTest();
      engine.lens.shutter = slowShutter(shutterAt(rig.frameOf(ctx.t)), ctx.t) /* v11 introB metro: (slowopen.js: a shorter shutter where the opening was smear; off: the line as it was) */; engine.lens.bokehScale = api.lens.bokehAt(f);
      set(f, ctx); sky.position.set(cam.pos[0], cam.pos[1], cam.pos[2]);
      // THE LENS IN THIS INSTANT'S SLICE OF THE SHUTTER. A frame is 96 or 128 instants, and a POINT of light that the lens sweeps further in one instant than
      // its own width comes out as a row of dots (seen in round 8, frames 56 to 59 and 69 to 73: the stars, the far beads, the drip lines).
      // v11 owner27 sky: (`* rig.rateOf(...)`: in the held sky the flight's clock runs slower than the film's: a slice of the shutter is that much shorter in the flight's frames)
      const spp = ctx.spp || 1, win = Math.min(8, Math.max(1, spp / 8)), dt = engine.lens.shutter / (24 * spp) * win * (rig.rateOf ? rig.rateOf(ctx.t) : 1), hF = 0.5 * dt * 24;
      // the stars (0.001 rad wide in the sky's shader) go out as the lens turns faster than half a star an instant, and are gone at one and a half
      { _qa.copy(poseAt(f + hF).quaternion); const turn = 2 * Math.acos(Math.min(1, Math.abs(_qa.dot(poseAt(f - hF).quaternion)))) / win; WORLD.uniforms.uWStars.value = K.stillLens ? 1 : 1 - sm(turn / 0.00105 - 0.5); }
      // the beads are told how the lens moves, so that a drop that would be a row of dots is left out (air/beads.js); the drip lines are drawn as the swept line (air/drops.js)
      if (beads.visible(f) && !K.stillLens) { engine.camera.updateMatrixWorld(true);
        const s = sliceCams(f, dt, engine.camera); beads.update(f, cam, engine.camera, { a: s.a, b: s.b, win, dt, size: [ctx.width || engine.width, ctx.height || engine.height] }); }
      else beads.update(f, cam, engine.camera); },
    frame(t, cam) { const f = rig.frameOf(t); worldAt(f); env.update(cam.pos, f / 24); engine.lens.shutter = slowShutter(shutterAt(f), t) /* v11 introB metro */; },
    leave() { engine.lens.bokehScale = 1; },
    // (triangles: the sky's dome, the Register's caster in the moon's map, two a bead, two a drip line, droplet or midge; draw calls: those four, the haze's two
    //  full-screen passes and the pass of what is in the air; the shadow maps are three's own: the moon's, the arc's (frames 0 to 17.5), the middle flood's (34 to 70))
    stats: () => ({ triangles: tris.reduce((a, b) => a + b, 0) + drops.count * 2, drawCalls: 7, textures: [['env-cube', env.size, env.size * 6], ['env-pmrem', env.size * 3, env.size * 4], ['haze-noise', 64, 64 * 64], ['flood-cookie', 512, 512], ['moon-shadow', K.moonMap || 4096, K.moonMap || 4096], ['arc-shadow', 4096, 4096], ['flood-shadow', 2048, 2048]], lights: 14, shadowMaps: 2 }) };
  rig.air = api; rig.envCube = env.cube;
  return api;
}
