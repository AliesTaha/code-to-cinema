// place.js (v11 r3 open2). THE PLACE `open2`: THE REGISTER and its apron, the wire, the yard, the wall. It puts the TEN systems together and plays them: THE
// INTEGRATOR'S FILE (the architect wrote this first version with the blockout, and re-made it for Amendment B). Contract: lab/v11/open2/BIBLE.md (B.1.6, 9.1).
//
//   installOpen2(F, { place, places, cellP, X, K, opts, FINE_SHOTS })      called once by src/film/film.js while the film is built: adds F.places.open2
//
// What it does that no system does:
//   * the group of the whole place stands at map.js O2_ORIGIN, so that the systems work in O2 metres and his window is the cell's own window;
//   * rig.plateFrame: a group at the foot of the G of GLM 5.4 (map.js REGISTER.H), its axes the plate's own (x = s along the text, y = up, z = out of the wall): what
//     is seen at macro scale (`plate`, `fly`, `engraver`) is built in PLATE COORDINATES at its place, so that no vertex holds a number over 1.5 (bible B.1.4);
//   * the contact shadows' radius follows the focus distance down to 2.5 mm (the film stops at 4.5 cm, which is the whole macro);
//   * THE ROOM BEHIND HIS WINDOW IS THE CELL OF THE CELL SCENE. From frame CELL_ON the cell itself is shown (src/world/cell.js, its candidate posed as at the cell
//     scene's first instant, its lights, its mirror floor, its motes), with its own ambient light brought up over a second so that nothing outside jumps;
//   * ONE HAZE AT A TIME: the outside's (`air`.fog) until frame FOG_SWITCH, the cell's own from then on (the lens is 1.4 m from the wall: the outside's haze has
//     been thinned to nothing by then, and the cell's shaft comes up from nothing after it);
//   * ONE SHAFT, ONE FILL: until FOG_SWITCH the light in his cell is the place's MOON coming in by the slit (the same light as the cell's shaft, which is out);
//     over the eight frames after it the moon gives way to the cell's own shaft, so that the room is lit by 15 lux at every frame; and `air`'s ambient gives way
//     to the cell's own over the second after CELL_ON;
//   * THE EYE OPENS: from LOOK_JOIN[0] to LOOK_JOIN[1] the exposure and the grade go from the outside's (lights.js exposureAt, gradeAt) to exactly those of the cell
//     scene's first frame (cellscene.js cs.look(.., 'cell_fly')), so that the flight's last frame and the cell's first are one picture.
import * as THREE from 'three';
import { O2_ORIGIN, REGISTER } from './map.js';
import * as FL from './flight.js';
import { lightsAt, exposureAt, gradeAt, SHUTTER } from './lights.js';
import { createAir } from './air.js';
import { createApron } from './apron.js';
import { createWire } from './wire.js';
// (Amendment B of the bible: THE REGISTER: the tower, the hero plate at macro scale, the machine that writes it; `apron` replaces `land`)
import { createRegister } from './register.js';
// v11 towers: (THE ARCHITECTURE AT THE WIDE AND THE MIDDLE DISTANCE: the older Registers, the hero Register's lift mast, the city beyond the wall: src/open2/towers.js)
import { createTowers } from './towers.js';
import { createPlate } from './plate.js';
import { createEngraver } from './engraver.js';
import { createCity } from './city.js';
import { createFly } from './fly.js';
// (Amendment A of the bible: the city that does not move, and everything that moves and is not a marching file)
import { createMetro } from './metro.js';
import { createSwarm } from './swarm.js';
// v11 owner10 donut: (THE DONUT: the insert in the head car of the train on the viaduct: src/open2/donut.js, its clocks and lens: donutplan.js, its cut: donutcut.js)
import { DONUT_ON, inDonut } from './donutcut.js';
import { frameOfPage, uOfPage, lensAt as donutLens } from './donutplan.js';
import { toWorld as o2World } from './map.js';
// v11 owner18 open3:
import { NOFLY, CELL_IN } from './nofly.js';
// v11 introB:
import { INTROB_ON } from './introb/cut.js';
import { srcOf as srcOfOpen } from './introb/slowopen.js';      // v11 introB metro
// v11 owner27 sky: (THE HELD SKY: an insert of 40 frames in the flight, in which the flight's frames 56 to 72 are flown at a slower clock: src/open2/skycut.js; the levels of the new sky: src/open2/sky.js)
import { SKY_ON, inSky, uOfSky, worldFrame as skyFrame, worldRate as skyRate, skyW } from './skycut.js';
import { skyLevels, skyExtras, SKY_PLACE, SKY_LIGHT, SKY_SUN0 } from './sky.js';
// v11 owner27 skyr5: (the sky's mirror is drawn as `air`'s environment is: a full-screen pass a face)
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const CELL_ON = 196, FOG_SWITCH = 228, LOOK_JOIN = [222, 236];
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, lerp = (a, b, u) => a + (b - a) * u;

// v11 owner10 donut: (rig0, pose, lookMod: the film's android, for the carriage's riders; and the line after: in the insert's own page times the place stands at the frame donutplan.js worldFrame gives)
export async function installOpen2(F, { place, places, cellP, X, K, opts, FINE_SHOTS, rig0, pose, lookMod }) {
  const DN_ON = DONUT_ON && !K.noDonut && !!X.donut;
  // v11 owner27 sky: (frameOf: in the held sky's own page times the place stands at the flight's frame skycut.js worldFrame gives; it was `const ... frameOf = t => (DN_ON ? ... )`)
  const engine = F.engine, scene = F.scene, T0 = X.open2.a, frameOf = t => (inSky(t) && X.sky ? skyFrame(uOfSky(t)) : DN_ON ? frameOfPage(t, T0) : (t - T0) * FL.FPS), t00 = performance.now();
  const group = new THREE.Group(); group.name = 'open2'; group.position.set(O2_ORIGIN[0], O2_ORIGIN[1], O2_ORIGIN[2]); scene.add(group); group.updateMatrixWorld(true); group.visible = false;
  const rig = { engine, scene, K, draft: !!opts.draft, F, frameOf, lightsAt, flight: FL, map: await import('./map.js'), env: null, lights: null, group };
  // v11 owner27 sky: (rig.rateOf: flight frames a film frame at a page time: 1, but in the held sky: `air` scales its slices of the shutter by it)
  rig.rateOf = t => (inSky(t) && X.sky ? skyRate(uOfSky(t)) : 1);
  // the plate's own frame: origin H, axes t (the way the text runs), up, n (out of the wall)
  { const pf = new THREE.Group(), t = REGISTER.t, n = REGISTER.n; pf.name = 'open2-plateFrame'; pf.position.set(REGISTER.H[0], REGISTER.H[1], REGISTER.H[2]); pf.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(t[0], t[1], t[2]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], n[1], n[2]))); group.add(pf); rig.plateFrame = pf; }
  // THE INTEGRATOR'S SETTINGS: what one system's hand-over asks to be set once the others are real (each is that system's own switch; ?k={"o2":{...}} still overrides).
  //   plate.fade      the hero plate hands over to `register`'s level L1 between 0.6 and 1.2 m of the lens from the wall (plate/DECISIONS D2, register/DECISIONS 1):
  //                   beyond that every plate of the tower is ONE shader (no card of another steel among its neighbours from frame 34 on)
  //   engraver.star   `register` draws the pin that the second arm opens at 47 (and rolls the tally's wheel with it): the engraver's own disc is not drawn twice (engraver/DECISIONS 5)
  //   apron.haze      the mirror's own haze is `air`'s (0.0042 a metre at the ground: apron/DECISIONS 5)
  { const o2 = (K.o2 = K.o2 || {}), def = (n, d) => { o2[n] = { ...d, ...(o2[n] || {}) }; };
    def('plate', { fade: [0.6, 1.2], env: 3.0 }); def('engraver', { star: 0 }); def('apron', { haze: 0.0042 });
    //   plate.env       the hero plate's wet steel takes `air`'s environment three times as strongly as the plate builder set it blind (its README, 7: "tuned blind to
    //                   `air`'s sky"): MEASURED on blank steel, of 255: the plate (16, 19, 27) at frames 24 to 30 against `register`'s plates (30, 38, 54) at 33 and 34,
    //                   so the hand-over at 30 to 33 was a doubling of the wall's tone; with 3.0 the plate is (31, 36, 48): one wall. (Frame 0 is the arc's: it hardly changes.)
    //   register.glow   the older Registers' discs in the far third of frame 0 (B.1.11, 1b) stand behind the arc's light in `air`'s smoke, which the builder never saw
    //                   (its own frame 0 had a dark blue sky there): 2.5 times their level brings the pillar of discs back
    //   register.cubeHide   the hero plate at level L0 is three-lit steel: what it looks like in the cube that the overseers' shells hold would hang on which frame a page
    //                       renders first (the arc lights it at 0, nothing at 24). `register`'s own L1 of that plate is in the capture instead (it is posed as at frame 49)
    //   register.pinCore, register.veil, air.beadScale (round 4: the towers of the hanging rain, below)
    //                   pinCore: the light of a pin that is smaller than a pixel (the older Registers, the hero's upper rings: inside 25 m a pin is clamped and does not
    //                   change): 3 times; veil: the water each lip sheds, 5 times (they were a breath; in the moon they are curtains); beadScale: the hanging beads
    //                   4 times as large where they are placed in the picture and twice in the column: a drop the lens can show a tower in (air/beads.js)
    def('register', { cubeHide: 'plate', glow: 2.5, pinCore: 12000, veil: 5 }); def('air', { beadScale: [4, 2] }); }
  // v11 r3 open2 (the integrator, round 4): THE TOWERS OF THE HANGING RAIN (frames 56 to 70). The director, 10:57, on the integrated frames: "the towers at 2.5 to 2.8 s
  //   are the plainest picture of the ten seconds". What was there: the hero tower as dark blue rings on a dark blue sky at the cast words' exposure, the moon a point
  //   with a ring, the beads specks. `register`'s own first wish (its README, 8.1) was "light for the dark tower, from `air`: the moon's haze BEHIND the limb (so the
  //   tower is a black cliff against silver and its wet limb catches it)". So, by the weight RAIN_W (0 at 54, 1 from 59 to 68, 0 at 73: it comes with the dart up and
  //   goes with the saccade), ONE EXPOSURE AND ONE HAZE are set for that picture: the eye opens by `ev` stops as it turns from the lit band to the night; the moon's
  //   light IN the haze is `moonHaze` times as strong (the silver behind the limb and between the towers); the moon's patch in the veil `moonSky` times.
  //   Each is a number of ?k={"o2Rain":{...}}; 0, 1, 1 gives the picture as `air` handed it over.
  const RAIN = { ev: 0.55, moonHaze: 3.0, moonSky: 4.0, /* v11 owner27 sky: (the moon's light in the haze: as it is, not 3 times: the silver must not drown the stars) */ ...(SKY_ON ? { moonHaze: 1.0 } : {}), ...(K.o2Rain || {}) }, RAIN_W = f => sm((f - 54) / 5) * (1 - sm((f - 68) / 5));
  // v11 owner27 sky: THE EYE OPENS ON THE SKY. By the weight skyW (skycut.js: 0 at flight frame 55.5, 1 from 60 to 68, 0 at 71.5): `ev` more stops of exposure on top of the 0.55 the hanging rain already opens by (stars are dim beside a
  //   city's lamps: the lens opens as it tilts up, as an eye does, and shuts again as it turns back; most of the opening is in the sky's own levels, so that the towers stay dark), the outside's haze thinned to `haze` of itself and the high mist at the
  //   tower's top to `mist` (the grey that stood between the lens and the sky), and the levels of the sky's own things (sky.js skyLevels). ?k={"o2Sky":{...}} sets each.
  const SKYP = { ev: 0.10, haze: 0.18, mist: 0.0, oldPins: 0.22, hazeOpen: 0.6, goldHaze: 0.35, ...(K.o2Sky || {}) }, MIST0 = { d: null };
  if (K.o2Shutter) for (const k in K.o2Shutter) SHUTTER[k] = K.o2Shutter[k];
  const sys = {}; sys.air = await createAir(rig); rig.lights = sys.air.lights; rig.env = sys.air.env || null; rig.late = sys.air.late || null; group.add(sys.air.group);
  // v11 owner27 skyr3: THE LIGHT THE SKY THROWS (the owner, 1 Dec: "LIGHT that the sky throws on the world"): the colossal body's own light: a second, coloured, shadowless light
  //   from where it stands (sky.js SKY_PLACE: the vast moon's indigo, or the giant planet's violet), a twelfth of the moon's lux everywhere and a third while the lens is on the sky:
  //   it rims the towers and the rain from the south-east. ?k={"o2Sky":{"glow":0}} takes it out; nothing of it with ?k={"noSky":1} or comp "0".
  // v11 owner27 skyr5: THE SKY'S LIGHT, PUBLISHED, and THE SKY'S MIRROR: so that whoever builds a thing under this sky (the towers, the hologram's canyon, the wet street) lights it by
  //   the crescent and the gold AT THE SAME INSTANT as the sky shows them.
  //   rig.skyLight(pageTime) -> { crescent: { to, color, lux }, night: { to, color, lux }, gold (0 .. 1), goldColor, goldLux, open (0 .. 1), hold (0 .. 1), moon: { to, radius } }
  //       `to`: unit vectors in O2 axes TOWARDS the light; lux on the film's scale (its moonlight is 15); crescent: hard, warm-white, from the lit limb; night: broad, indigo, from the
  //       moon's whole disc; lux already carries the hold's and the opened sky's weight; gold: rig.skyGold's value now, goldLux = gold x 12 of goldColor, from everywhere above
  //   rig.skyMirror = { cube, size, update(t) }: the SKY ALONE (no place in it) as a mip-mapped 64-pixel cube in the world's axes, drawn again every frame after the levels and the
  //       gold are set: read it exactly as `air`'s envCube is read (air/env.js: the faces are drawn as that file draws them); its lowest mips are the sky's light from a whole side: use them for a wet street
  const skyW01 = t => { const f = frameOf(t), so = Math.min(1, Math.max(0, rig.skyOpen ? rig.skyOpen(t) : 0, (K.o2Sky && K.o2Sky.open01) || 0)); return [skyW(f), so]; };
  const goldAt = t => Math.min(1, Math.max(0, rig.skyGold ? rig.skyGold(t) : 0, (K.o2Sky && K.o2Sky.gold01) || 0));
  // v11 owner27 skyr11: THE DEEP SKY'S TURN: rig.skyTurn = pageTime => degrees (or ?k={"o2Sky":{"turn":degrees}}): the moon, the galaxy and the stars turned about the upright by that much
  //   (a positive turn carries them towards larger yaw, yaw as sky.js counts it), for a scene that wants another part of the sky behind its picture. 0 everywhere unless somebody sets it.
  //   What is published turns with it: skyLight's directions, the mirror. What does NOT: the film's own moonlight (map.js MOON) and its shadows.
  const turnAt = t => ((rig.skyTurn ? rig.skyTurn(t) : 0) || (K.o2Sky && K.o2Sky.turn) || 0) * Math.PI / 180, turned = (v, a) => (a ? [v[0] * Math.cos(a) - v[2] * Math.sin(a), v[1], v[2] * Math.cos(a) + v[0] * Math.sin(a)] : v);
  rig.skyLight = t => { const [w, so] = skyW01(t), g = goldAt(t), k = Math.max(w, so), L = SKY_LIGHT, a = turnAt(t);
    return { crescent: { to: turned(L.crescent.to, a), color: L.crescent.color, lux: L.big ? L.crescent.lux * (0.35 + 0.65 * k) : 0 }, night: { to: turned(L.night.to, a), color: L.night.color, lux: L.big ? L.night.lux * (1 + 2.9 * k) : 0 },
      gold: g, goldColor: L.gold.color, goldLux: g * L.gold.lux, open: so, hold: w, moon: a ? { ...L.moon, to: turned(L.moon.to, a) } : L.moon, turn: a * 180 / Math.PI }; };
  rig.skyMirror = (() => { const W = sys.air.world; if (!W || !SKY_ON) return null; const size = (K.o2Sky && K.o2Sky.mirror) || 256 /* v11 owner27 skyr9: (was 64: the crescent's streak in a wet street came out in steps; ?k={"o2Sky":{"mirror":64}}; the cost: ?k={"o2Sky":{"mirrorTime":1}} logs it) */, renderer = engine.renderer, TM = (K.o2Sky && K.o2Sky.mirrorTime) ? [] : null;
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.texture.name = 'open2-sky-mirror';
    const U = { ...W.WORLD.uniforms, uFwd: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() } };
    const quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `${W.WORLD_GLSL}\nuniform vec3 uFwd, uUp, uRight; varying vec2 vUv; void main() { vec2 n = vUv * 2.0 - 1.0; skLod = 0.0; gl_FragColor = vec4(min(o2Sky(normalize(uFwd + uRight * n.x + uUp * n.y), uWT, 1.0), vec3(60.0)), 1.0); }` }));
    const FACES = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]], fw = new THREE.Vector3(), up = new THREE.Vector3(), rgt = new THREE.Vector3();
    const sync = () => { const gl = renderer.getContext(), o = renderer.getRenderTarget(); renderer.setRenderTarget(rt, 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); renderer.setRenderTarget(o); };      // (a read-back: the one thing that makes the browser wait for the card)
    return { cube: rt.texture, size, lod0: Math.log2(size / 64) /* v11 owner27 skyr9: (what a reader adds to the mip level it used on the 64-pixel cube to get the same blur) */, update() { const t0m = TM ? (sync(), performance.now()) : 0; const old = renderer.getRenderTarget(), of = renderer.getActiveCubeFace(), om = renderer.getActiveMipmapLevel(), ac = renderer.autoClear, gm = rt.texture.generateMipmaps; renderer.autoClear = false; rt.texture.generateMipmaps = false;
        for (let i = 0; i < 6; i++) { fw.fromArray(FACES[i][0]); up.fromArray(FACES[i][1]); rgt.crossVectors(fw, up); U.uFwd.value.copy(fw); U.uUp.value.copy(up); U.uRight.value.copy(rgt); if (i === 5) rt.texture.generateMipmaps = gm; renderer.setRenderTarget(rt, i); quad.render(renderer); }
        renderer.setRenderTarget(old, of, om); renderer.autoClear = ac;
        if (TM) { sync(); TM.push(performance.now() - t0m); if (TM.length % 6 === 0) { const a = TM.slice().sort((x, y) => x - y); console.log(`[open2] skyMirror ${size}: ${a[a.length >> 1].toFixed(2)} ms a frame (median of ${a.length}; first ${TM[0].toFixed(1)})`); } } } }; })();
  // (the film's own seconds for what lives in the sky, and the gold, set before anything of a frame is drawn: the mirror and `air`'s environment are made in `frame`, which may run before `grade`)
  const skyClock = t => { if (rig.holoIdle) rig.holoIdle(t); /* v11 holocut r3: (the hologram's state goes back to neutral whenever its clock is not running at this page time) */ const W = sys.air.world && sys.air.world.WORLD; if (!W || !W.uniforms.uSkyT) return; W.uniforms.uSkyT.value = t % 600; if (W.uniforms.uSkyTurn) { const a = turnAt(t); W.uniforms.uSkyTurn.value.set(Math.cos(a), Math.sin(a)); } if (W.uniforms.uSkyTilt) { const dg = (rig.skyTilt ? rig.skyTilt(t) : 0) * Math.PI / 180; if (dg) { const m = turned(SKY_LIGHT.moon.to, turnAt(t)), l = Math.hypot(m[0], m[2]) || 1; W.uniforms.uSkyTilt.value.set(-m[2] / l, m[0] / l, Math.cos(dg), Math.sin(dg)); } else W.uniforms.uSkyTilt.value.set(1, 0, 1, 0); } /* v11 owner10 holosky: (the hologram's scene only) */ if (W.uniforms.uSkyRoll) { const ro = (rig.skyRoll ? rig.skyRoll(t) : 0) * Math.PI / 180; if (ro) { const dg = (rig.skyTilt ? rig.skyTilt(t) : 0) * Math.PI / 180, m = turned(SKY_LIGHT.moon.to, turnAt(t)), l = Math.hypot(m[0], m[2]) || 1, e = Math.asin(Math.max(-1, Math.min(1, m[1]))) - dg; W.uniforms.uSkyRoll.value.set(m[0] / l * Math.cos(e), Math.sin(e), m[2] / l * Math.cos(e), ro); } else W.uniforms.uSkyRoll.value.set(0, 1, 0, 0); } if (W.uniforms.uSkyHC) { const hc = rig.skyHC ? rig.skyHC(t) : null; if (hc) W.uniforms.uSkyHC.value.set(hc[0], hc[1], hc[2], Math.max(0.01, hc[3] ?? 1)); else W.uniforms.uSkyHC.value.set(1, 1, 0, 0); if (W.uniforms.uSkyB0) { if (hc && hc.length >= 14) { W.uniforms.uSkyB0.value.set(hc[5], hc[6], hc[7], hc[4]); W.uniforms.uSkyB1.value.set(hc[8], hc[9], hc[10]); W.uniforms.uSkyB2.value.set(hc[11], hc[12], hc[13]); } else W.uniforms.uSkyB0.value.set(1, 0, 0, 0); } /* v11 holocut r3 */ } /* v11 holocut r2 */ /* v11 holocut: (the hologram's scene only: the sky rolled about the moon's middle as seen) */ /* v11 owner27 skyr11 */ W.uniforms.uSkyGold.value = goldAt(t);
    // v11 owner27 skyr8: (THE CLOUD DECK: its level is how far somebody has opened the sky (0 in the opening's own shots, unless ?k={"o2Sky":{"deck":..}}); the lens's place; and THE LIGHT UNDER
    //   IT: rig.skyUnder = pageTime => ({ pos: [x, y, z] (O2 metres: the figure's chest), color: [r, g, b], lux }): the hologram's own light on the underside of the cloud. Stand-in for a bench:
    //   ?k={"o2Sky":{"under":[x, y, z, lux, r, g, b]}})
    if (W.uniforms.uSkyDeck) { const so = skyW01(t)[1], c = camO2(t), un = rig.skyUnder ? rig.skyUnder(t) : null, ku = K.o2Sky && K.o2Sky.under;
      W.uniforms.uSkyDeck.value = (K.o2Sky && K.o2Sky.deck !== undefined) ? K.o2Sky.deck : so * (un && typeof un.deck === 'number' ? un.deck : 1) /* v11 owner27 skyr9: (`deck` in rig.skyUnder's answer: how full the deck is, 1 as it was) */; W.uniforms.uSkyEye.value.set(c.pos[0], c.pos[1], c.pos[2]);
      if (un) { W.uniforms.uSkyUnder.value.set(un.pos[0], un.pos[1], un.pos[2], un.lux); W.uniforms.uSkyUnderC.value.set(un.color[0], un.color[1], un.color[2]); }
      else if (ku) { W.uniforms.uSkyUnder.value.set(ku[0], ku[1], ku[2], ku[3]); W.uniforms.uSkyUnderC.value.set(ku[4] ?? 1, ku[5] ?? 1, ku[6] ?? 1); } else W.uniforms.uSkyUnder.value.w = 0;
      // v11 owner27 skyr9: (`head: [x, y, z, radius]` in rig.skyUnder's answer: the head no lit cloud may stand over or behind, from this lens; `front`: the gold front's radius under the deck, metres.
      //   Stand-ins: ?k={"o2Sky":{"head":[x, y, z, r],"front":metres}})
      { const hd = (un && un.head) || (K.o2Sky && K.o2Sky.head), fr = un && typeof un.front === 'number' ? un.front : (K.o2Sky && typeof K.o2Sky.front === 'number' ? K.o2Sky.front : -1);
        if (hd) W.uniforms.uSkyHead.value.set(hd[0], hd[1], hd[2], hd[3] ?? 8); else W.uniforms.uSkyHead.value.w = 0; W.uniforms.uSkyFront.value = fr; } }
    // v11 owner27 skyr7: (THE PHASE AS A CLOCK, as far as the opening needs it: rig.skyPhase = pageTime => degrees turns the sun about the moon's own up (positive: the terminator moves on,
    //   the night side grows); nothing sets it in the opening, where 13 seconds are no time at all for a moon: the hook is for a later scene that wants a later moon; ?k={"o2Sky":{"phase":deg}})
    { const a = ((rig.skyPhase ? rig.skyPhase(t) : 0) + ((K.o2Sky && K.o2Sky.phase) || 0)) * Math.PI / 180; if (W.uniforms.uSkySun) W.uniforms.uSkySun.value.set(SKY_SUN0[0] * Math.cos(a) + SKY_SUN0[2] * Math.sin(a), SKY_SUN0[1], -SKY_SUN0[0] * Math.sin(a) + SKY_SUN0[2] * Math.cos(a)); } if (W.uniforms.uSkyMk) W.uniforms.uSkyMk.value = Math.max(...skyW01(t)); /* v11 owner27 skyr6 */ };
  // v11 owner27 skyr6: THE MOON IN THE WET WORLD. The film's moonlight (map.js MOON) comes from 7.6 degrees off the middle of the crescent's lit limb (sky.js SKY_LIGHT.crescent): every
  //   moonlit glint on wet steel and wet ground in the film is the crescent's already, and slides as the lens moves. (A second light from the crescent was tried and taken out: it only
  //   made the moonlight a third stronger.) What was missing is the moon's IMAGE in the mirrors: `air`'s environment and the sky's mirror had the disc at 0.4 of itself (round 1: so that
  //   its size would not light the dark shots): it is whole now while the lens is on the sky or somebody has opened it (sky.js uSkyMk, set with the film's clock below)
  // v11 owner27 skyr8: (RETIRED: the ring's shadow (skyr7): a caster in the moon's shadow map that crossed the yard: 4 levels of 255 on the helmets: it did not earn its place)
  // v11 owner27 skyr7: A PROOF FOR `holo`/`mast` (off unless ?k={"o2Sky":{"wetTest":1}}): a wet plane over the yard that reads rig.skyMirror exactly as the note in lab/v11/holo/mast/NOTE_FROM_SKY.md says
  const WET = (() => { if (!(K.o2Sky && K.o2Sky.wetTest) || !rig.skyMirror) return null; const L0 = rig.skyLight(T0);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { tSkyMirror: { value: rig.skyMirror.cube }, uL0: { value: rig.skyMirror.lod0 }, uDbg: { value: K.o2Sky.wetDbg || 0 }, uGoldE: { value: new THREE.Vector3() }, uO2: { value: new THREE.Vector3(O2_ORIGIN[0], O2_ORIGIN[1], O2_ORIGIN[2]) } },
      vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform samplerCube tSkyMirror; uniform vec3 uGoldE, uO2; uniform float uDbg, uL0; varying vec3 vW;
        float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main() { vec2 p = vW.xz - uO2.xz; float wet = smoothstep(0.30, 0.52, n(p * 0.09) * 0.6 + n(p * 0.31) * 0.4), rough = mix(0.55, 0.16, wet);      // puddles and damp ground
          vec3 N = normalize(vec3((n(p * 2.3) - 0.5) * 0.02 * wet, 1.0, (n(p * 2.3 + 7.0) - 0.5) * 0.02 * wet)), V = normalize(cameraPosition - vW), R = reflect(-V, N);
          float F = 0.30 + 0.70 * pow(1.0 - max(dot(N, V), 0.0), 5.0);      // v11 owner27 skyr8: (a street that actually shows the moon: a third of what it mirrors at any angle (water gives 0.03, skyr7's 0.14 did not read), and water rough enough (0.16) to pull the limb into a long pale streak)
          vec3 sky = textureLod(tSkyMirror, R, rough * 6.0 + max(uL0 - 1.0, 0.0)).rgb /* v11 owner27 skyr9: (one level finer than the 64-pixel cube gave: no steps) */, glow = textureLod(tSkyMirror, vec3(0.0, 1.0, 0.0), 5.0 + uL0).rgb;      // the crescent in a puddle; the whole sky's light on damp ground
          gl_FragColor = vec4(vec3(0.010, 0.011, 0.014) + glow * 0.05 * (1.0 - wet) + sky * F * mix(0.5, 1.0, wet) + uGoldE * 0.02, 1.0); if (uDbg > 0.5) gl_FragColor = vec4(textureLod(tSkyMirror, reflect(-V, vec3(0.0, 1.0, 0.0)), 0.0).rgb * 0.5, 1.0); }` }));
    m.name = 'open2-sky-wet-proof'; m.position.set(0, typeof K.o2Sky.wetTest === 'number' && K.o2Sky.wetTest !== 1 ? K.o2Sky.wetTest : 0.03, 0);      /* (wetTest: 1 = 3 cm over the ground; another number = that many metres up: the yard's own slab hides a plane that lies under it) */ m.frustumCulled = false; group.add(m); return m; })();
  const GIANT = (() => { const big = SKY_PLACE.moonR > 0.3 ? SKY_PLACE.moon : SKY_PLACE.planetR > 0.3 ? SKY_PLACE.planet : null; if (!SKY_ON || !big || (K.o2Sky && K.o2Sky.glow === 0)) return null;
    const y = big[0] * Math.PI / 180, e = big[1] * Math.PI / 180, to = [-Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)], l = new THREE.DirectionalLight(new THREE.Color(SKY_PLACE.moonR > 0.3 ? 0x7f86ff : 0xa58cff), 0);
    l.name = 'open2-sky-giant'; l.castShadow = false; l.position.set(to[0] * 100, to[1] * 100, to[2] * 100); l.target.position.set(0, 0, 0); group.add(l, l.target); return l; })();
  // (the order matters: `air` first (its lights, its environment, its group for lights in the air); `register` before `plate` and `engraver` (they take its names and its font); `metro` after `city`; `swarm` last: it reads the city's lanes and the rail)
  // (?k={"o2skip":"city,metro,swarm"}: the integrator's test switch: those systems are NOT BUILT (an empty group stands in): for finding which system a page build or a
  //  frame's time hangs on. Not for pictures: a system that reads a skipped one may miss it.)
  const skip = String(K.o2skip || '').split(','), none = () => ({ group: new THREE.Group(), update() {}, frame() {}, stats: () => ({ skipped: true }) });
  for (const [n, make] of [['apron', createApron], ['wire', createWire], ['register', createRegister], /* v11 towers: (after `register`: it takes its light table and puts its four plain drums out; before `metro`: it stands in for its skyline. ?k={"o2skip":"towers"} = the picture as it was) */ ['towers', createTowers], ['plate', createPlate], ['engraver', createEngraver], ['city', createCity], ['fly', createFly], ['metro', createMetro], ['swarm', createSwarm]]) { const t1 = performance.now(); sys[n] = skip.includes(n) ? none() : await make(rig); rig[n] = sys[n]; group.add(sys[n].group); console.log(`[open2] ${n}: ${Math.round(performance.now() - t1)} ms`, JSON.stringify(sys[n].stats ? sys[n].stats() : {})); }
  // v11 owner10 donut: (the carriage and its riders: built last; it is shown only in the insert's own page times. ?k={"noDonut":1} leaves it out and the opening is as it was)
  if (DN_ON && rig0 && pose && lookMod && !skip.includes('donut')) { try { const { createDonut } = await import('./donut.js'); sys.donut = await createDonut(rig, { rig0, pose, lookMod }); rig.donut = sys.donut; group.add(sys.donut.group); } catch (e) { console.error('[open2] donut FAILED: ' + e.message, e.stack); } }
  // v11 introB: (INTRO B's own system: the billboard, and the frame's state for the screens: src/open2/introb/index.js. Built last; only with the subway)
  if (INTROB_ON && sys.donut && !skip.includes('introb')) { try { const { createIntroB } = await import('./introb/index.js'); sys.introb = await createIntroB(rig, { X }); rig.introb = sys.introb; group.add(sys.introb.group); } catch (e) { console.error('[open2] introB FAILED: ' + e.message, e.stack); } }
  // (?k={"o2only":"plate"}: that system alone, in place, under `air`'s lights and sky: for each builder's own stills. Several: "land,wire")
  // (a system that is left out is taken OUT of the place's group, not hidden: a system may switch its own group's `visible` to cull by the frame, bible B.1.7)
  if (K.o2only) { const keep = String(K.o2only).split(','); for (const n in sys) if (n !== 'air' && !keep.includes(n)) group.remove(sys[n].group); }
  group.updateMatrixWorld(true);
  const cell = cellP.cell, cs = cellP.cs, hero = F.actors.glm54, /* v11 owner18 open3: the cell scene's first instant in the cut (it was X.cell.a) */ TC = X.cell.a + (NOFLY ? CELL_IN.from / 24 : 0), CELL_SHOT0 = NOFLY ? 'cell_wide' : 'cell_fly';
  // (its close helmet for the stretch in which it is seen through its window: the cell scene's first shot wears it too)
  if (FINE_SHOTS) FINE_SHOTS.add('o2_face');
  // v11 owner10 donut: (camO2: in the insert the lens is the insert's own)
  // v11 owner27 sky: (in the held sky the lens is the flight's own at the slowed frame; it was `camO2 = t => (DN_ON && inDonut(t) ? ... : FL.flightAt(t - T0))`)
  // v11 owner27 skyr4: A LENS ON KEYS, for trying the sky in motion from another place (the subway intro's path): ?k={"o2Cam":[[frame, x, y, z, lx, ly, lz, focal], ...],"o2CamT0":pageSeconds}:
  //   frames count from o2CamT0; the place (x, y, z) and the point looked at (lx, ly, lz) go through the keys on a smooth curve (Catmull-Rom); one row of seven numbers is still the lens that stands
  const o2CamAt = t => { const C = K.o2Cam; if (!Array.isArray(C[0])) return C; const u = (t - (K.o2CamT0 ?? T0)) * 24, n = C.length; let i = 0; while (i < n - 2 && C[i + 1][0] <= u) i++;
    const a = C[Math.max(i - 1, 0)], b = C[i], c = C[i + 1], d = C[Math.min(i + 2, n - 1)], x = Math.min(1, Math.max(0, (u - b[0]) / (c[0] - b[0]))), out = [];
    for (let k = 1; k <= 7; k++) out.push(0.5 * ((2 * b[k]) + (-a[k] + c[k]) * x + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * x * x + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * x * x * x)); return out; };
  if (K.o2Sky && K.o2Sky.openRamp) rig.skyOpen = t => sm(((t - (K.o2CamT0 ?? T0)) * 24 - K.o2Sky.openRamp[0]) / (K.o2Sky.openRamp[1] - K.o2Sky.openRamp[0]));      // (a stand-in for the system that will drive it)
  if (K.o2Sky && K.o2Sky.goldRamp) rig.skyGold = t => { const u = (t - (K.o2CamT0 ?? T0)) * 24, g = K.o2Sky.goldRamp; return sm((u - g[0]) / (g[1] - g[0])) * (1 - sm((u - g[1]) / (g[2] - g[1]))); };
  const cellOn = f => f >= CELL_ON - 1e-6, camO2 = t => (K.o2Cam ? /* v11 owner27 skyr3: (the still lens of ?k={"o2Cam":[...]}) */ (c => ({ pos: [c[0], c[1], c[2]], look: [c[3], c[4], c[5]], roll: 0, focal: c[6] || 20, fstop: 11, focus: 40, focusOn: [c[3], c[4], c[5]], near: 0.1, far: FL.FAR, speed: 0, v: [0, 0, 0], s: 0, frame: frameOf(t) }))(o2CamAt(t)) : inSky(t) && X.sky ? FL.flightAt(skyFrame(uOfSky(t)) / FL.FPS) : DN_ON && inDonut(t) ? donutLens(uOfPage(t)) : FL.flightAt(t - T0));
  // the cell's shaft (and its haze) against the place's moon, from the frame the hazes change over: 0 -> 1 over 8 frames; the cell's fill against `air`'s ambient: over a second from CELL_ON
  const shaftW = f => sm((f - FOG_SWITCH) / 8), fillW = f => sm((f - CELL_ON) / 24);
  // what `city` needs to take the cell's shaft out of the wall's skin where the two lights lie over one another (BIBLE.md, "The join"): the lamp in O2 metres, its cone, and its share now
  rig.cellShaft = f => { const l = cell.lights.shaft, a = l.angle, P = l.getWorldPosition(new THREE.Vector3()), Tg = l.target.getWorldPosition(new THREE.Vector3()), d = Tg.sub(P).normalize();
    return { pos: [P.x - O2_ORIGIN[0], P.y - O2_ORIGIN[1], P.z - O2_ORIGIN[2]], dir: [d.x, d.y, d.z], cosCone: Math.cos(a), cosPenumbra: Math.cos(a * (1 - l.penumbra)), on: cellOn(f) ? shaftW(f) : 0 }; };
  // one haze at a time
  const MOON0 = { haze: null, sky: null };      // (v11 r3 open2, the integrator: `air`'s own two levels of the moon, as they stand when the first frame is graded)
  const fog = { render(renderer, ctx) { const f = frameOf(srcOfOpen(ctx.t) /* v11 introB metro: (a slowed stretch of the flight: the flight's own instant) */); return f >= FOG_SWITCH - 1e-6 ? cellP.fog.render(renderer, ctx) : sys.air.fog.render(renderer, ctx); } };
  const showHero = () => { hero.rig.root.visible = true; hero.rig.root.scale.setScalar(1); cs.pose(TC); };
  const P = place('open2', {
    show: on => { group.visible = on; },      // (the cell is not this place's to put out: the film does that for every place it leaves)
    fog,
    // (the integrator: `air` puts the engine's lens back as the film has it when the film leaves the opening: lab/v11/open2/air/DECISIONS.md 1)
    enter: () => { if (places.cell && places.cell.enter) places.cell.enter(); }, leave: () => { if (sys.air.leave) sys.air.leave(); if (places.cell && places.cell.leave) places.cell.leave(); },
    pose: ts => { if (cellOn(frameOf(ts))) showHero(); },
    // v11 owner10 donut: (rig.donutHide: `swarm` leaves the head car of its second train out while the carriage stands in its place)
    update: (ts, ctx) => { skyClock(ts); /* v11 owner27 skyr5 */
      // v11 owner27 skyr7: (the ring's shadow: where its caster stands at this instant; the proof plane's gold)
      if (WET) { const L = rig.skyLight(ts); WET.material.uniforms.uGoldE.value.set(L.goldColor[0] * L.goldLux, L.goldColor[1] * L.goldLux, L.goldColor[2] * L.goldLux); } const f = frameOf(ts), cam = camO2(ts); rig.donutHide = !!(sys.donut && sys.donut.active(ts)); for (const n in sys) sys[n].update(ts, ctx, cam);
      // v11 owner27 skyr4: (THE REGISTERS STAY: `register` puts its whole group out from flight frame 114 on (the flight has turned its back on them). That is why they were missing in round 3's stills
      //   from the subway line: the intro looks SOUTH at the mast and the hero Register stands 80 m behind it. They come back ONLY IF ASKED: rig.skyRegisters = true, or ?k={"o2Sky":{"registers":1}}:
      //   with them the hero Register's lit pins stand behind the hologram's figure: that is the swarm's and the director's choice, not the sky's)
      if (sys.register && sys.register.group && !sys.register.group.visible && (rig.skyRegisters || SKYP.registers)) sys.register.group.visible = true;
      // v11 owner27 skyr4: (THE STARS AND ANOTHER LENS: `air` puts the stars out while THE FLIGHT'S lens turns fast (air.js: so that a star is not a row of dots), whatever lens is
      //   really looking: from the subway intro's own lens, or the still lens, the stars went out for the frames in which the flight tips over at the wall's top (seen in look 1's move and
      //   gold frames: 12 dark frames). While somebody else has opened the sky, or the still lens is on, the stars stay: that lens's own turns are its builder's to keep slow enough)
      { const W = sys.air.world && sys.air.world.WORLD; if (W && W.uniforms.uWStars && (K.o2Cam || SKYP.open01 || (rig.skyOpen && rig.skyOpen(ts) > 0))) W.uniforms.uWStars.value = 1; }
      // v11 owner27 skyr3: (THE GIANT'S LIGHT ON THE REGISTERS: their steel is `register`'s own shader and takes no THREE light: the sky's share of its light (uSkyA, set again by its pose at every instant) is raised and turned to the giant's indigo while the lens is on the sky)
      { const us = GIANT && sys.register && sys.register._parts && sys.register._parts.U && sys.register._parts.U.uSkyA, w = us ? skyW(f) : 0; if (w > 0) { const v = us.value, m = Math.max(v.x, v.y, v.z) * 0.9 * w * ((K.o2Sky && K.o2Sky.glow) ?? 1); v.x += 0.50 * m; v.y += 0.46 * m; v.z += 1.0 * m; } }
      engine.ao.radius = Math.min(0.25, Math.max(0.0025, engine.lens.focus * 0.06));      // (contact shadows sized to the subject down to the macro of frame 0: the film's own floor is 4.5 cm)
      // ONE SHAFT AND ONE FILL AT EVERY FRAME: the moon gives way to the cell's own shaft (the same light) and `air`'s ambient to the cell's own, by the weights of `grade`
      { const L = rig.lights; if (L && L.moon) L.moon.intensity *= 1 - shaftW(f); if (L && L.ambient) L.ambient.intensity *= 1 - fillW(f); }
      if (cellOn(f)) { cell.update(TC, ctx); cellP.fog.update(TC + (ts - X.open2.b)); } },
    // once per frame, before its sub-frames: the cell on or off, its levels, the exposure and the grade
    grade: (lookP, base, t, shot) => { const f = frameOf(t), on = cellOn(f); cell.setActive(on);
      // v11 r3 open2 (the integrator, round 4): the towers of the hanging rain: the exposure, the moon's light in the haze and its patch in the veil (RAIN, above)
      const rw = RAIN_W(f); { const fp = sys.air.fog && sys.air.fog.params, W = sys.air.world && sys.air.world.WORLD; if (fp && fp.moon) { if (MOON0.haze === null) MOON0.haze = fp.moon.level; fp.moon.level = MOON0.haze * lerp(1, RAIN.moonHaze, rw); }
        if (W && W.uniforms && W.uniforms.uWSky) { if (MOON0.sky === null) MOON0.sky = W.uniforms.uWSky.value.w; W.uniforms.uWSky.value.w = MOON0.sky * lerp(1, RAIN.moonSky, rw); } }
      // v11 owner10 donut: (+ the carriage's own stops, if any: donut.js ev)
      // v11 owner27 sky: (the sky's own levels, the high mist; and `+ SKYP.ev * sw` in the exposure below)
      // v11 owner27 skyr3: (`so`: THE SKY OPENED BY SOMEBODY ELSE: a system that wants this night behind its picture sets rig.skyOpen = pageTime => 0 .. 1 (the hologram of the
      //   subway intro): the high mist clears, the sky's levels rise as in the hold, the haze thins only to `hazeOpen` (its own light in the air must stay). ?k={"o2Sky":{"open01":1}} forces it)
      // v11 owner27 skyr4: GOLD: rig.skyGold = pageTime => 0 .. 1 (the hologram's burst "lights the whole canyon, every tower and the sky, for a breath"): the sky's air, its high cloud, the
      //   galaxy and the stars turn to gold (sky.js uSkyGold) and the haze's own light is warmed and raised (its ambient term): ?k={"o2Sky":{"gold01":1}} forces it
      { const gd = Math.min(1, Math.max(0, rig.skyGold ? rig.skyGold(t) : 0, SKYP.gold01 || 0)), fp = sys.air.fog && sys.air.fog.params, W = sys.air.world && sys.air.world.WORLD;
        if (W && W.uniforms && W.uniforms.uSkyGold) W.uniforms.uSkyGold.value = gd;
        if (SKY_ON && fp && fp.ambient) { if (!MIST0.amb) MIST0.amb = fp.ambient.slice(); fp.ambient = [MIST0.amb[0] + 0.62 * gd * SKYP.goldHaze, MIST0.amb[1] + 0.40 * gd * SKYP.goldHaze, MIST0.amb[2] + 0.10 * gd * SKYP.goldHaze]; } }
      const so = Math.min(1, Math.max(0, rig.skyOpen ? rig.skyOpen(t) : 0, SKYP.open01 || 0)), sw0 = skyW(f), sw = Math.max(sw0, so); { const fp = sys.air.fog && sys.air.fog.params, W = sys.air.world && sys.air.world.WORLD; if (W && W.uniforms && W.uniforms.uSkyLv) { const L = skyLevels(sw, K.o2Sky || {}), E = skyExtras(sw, K.o2Sky || {}) /* v11 owner27 skyr2 */;
        /* v11 owner27 skyr9: THE EYE'S OPENING (off unless ?k={"o2Sky":{"eye":1}}): in the hold's first frames the crescent and the night come as they did; the stars and the galaxy come up over six frames of the cut once the lens has arrived (insert frames 5 .. 11), the moon's lamps two frames behind them (7 .. 13). Levels only: the flight, the insert and their lengths are untouched */
        if (K.o2Sky && K.o2Sky.eye && so <= 0 && sw0 > 0) { const u = inSky(t) ? uOfSky(t) : (f < 64 ? -1 : 99), sme = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, e1 = sme((u - 5) / 6), e2 = sme((u - 7) / 6); L[0] *= e1; L[1] *= e1; E[0] *= e2; }
        W.uniforms.uSkyLv.value.set(L[0], L[1], L[2], L[3]); W.uniforms.uSkyLt.value = E[0]; W.uniforms.uSkyRg.value = E[1]; }
        // v11 owner27 skyr2: (A PER-SHOT ROW for `register`'s older Registers: their pins' light at `oldPins` of itself while the lens is on the sky: the one under the moon was a light speckled grey; its builder's own level everywhere else)
        { const om = sys.register && sys.register._parts && sys.register._parts.older && sys.register._parts.older.mesh, uc = om && om.material && om.material.uniforms && om.material.uniforms.uCore; if (SKY_ON && uc) { if (!MIST0.core) MIST0.core = uc.value.clone(); uc.value.copy(MIST0.core).multiplyScalar(lerp(1, SKYP.oldPins, sw0)); } }
        { const W2 = sys.air.world && sys.air.world.WORLD, wk = Math.max(sw0, so); if (W2 && W2.uniforms.uSkyMk) { W2.uniforms.uSkyMk.value = wk; W2.uniforms.uSkyCl.value = SKYP.cloud ?? 1; } }      // v11 owner27 skyr6
        if (GIANT) GIANT.intensity = 15 * ((K.o2Sky && K.o2Sky.glow) ?? 1) * lerp(0.085, 0.33, sw) * (1 - sm((f - 196) / 20));      // v11 owner27 skyr3: (out before the cell's own light takes over)
        if (SKY_ON && fp && fp.cloud) { if (MIST0.d === null) MIST0.d = fp.cloud.density; fp.cloud.density = MIST0.d * lerp(1, SKYP.mist, sw); } }
      const ext = { exposure: exposureAt(f) + (K.o2Ev || 0) + RAIN.ev * rw + SKYP.ev * sw0 /* v11 owner27 skyr3: (was sw: the same in the hold) */ + (sys.donut && sys.donut.ev ? sys.donut.ev(t) : 0), grade: gradeAt(f) }, w = on ? sm((f - LOOK_JOIN[0]) / (LOOK_JOIN[1] - LOOK_JOIN[0])) : 0;
      let ev = ext.exposure; const g = { ...ext.grade };
      if (on) { const Lc = cs.look(TC, CELL_SHOT0), cg = Lc.grade || {}; ev = lerp(ext.exposure, (Lc.exposure || 0) + (K.cellEv || 0), w);
        for (const k in cg) g[k] = typeof cg[k] === 'number' && typeof (g[k] ?? base[k]) === 'number' ? lerp(g[k] ?? base[k], cg[k], w) : (w >= 1 ? cg[k] : g[k] ?? base[k]);
        // the cell's own fill lights the whole world while it is on: it comes up over a second, far from the window; its shaft's haze comes up after the hazes change over
        cell.params.ambient *= fillW(f); cell.params.shaft *= shaftW(f); cell.params.shaftHaze *= shaftW(f); }
      // the outside's haze thins to nothing as the lens closes on the wall
      if (sys.air.fog.params) sys.air.fog.params.level = (1 - sm((f - (FOG_SWITCH - 14)) / 13)) * /* v11 owner27 sky: (thinner while the lens is on the sky) */ lerp(1, SKYP.haze, sw0) * /* v11 owner27 skyr3: */ lerp(1, SKYP.hazeOpen, so * (1 - sw0));
      Object.assign(lookP, base, g, { exposure: base.exposure + ev });
      if (sys.introb && sys.introb.look) sys.introb.look(lookP, t, sys.air.fog && sys.air.fog.params); },      // v11 introB metro: (the hologram's own changes to the look and the haze while it stands: src/open2/introb/index.js)
    // (the integrator: `register`'s frame() takes the cube that the overseer A's wet shell holds, once, from the built scene. With `apron`'s planar mirror in that capture
    //  the cube came out poisoned and A, B and E were flat black cut-outs without their red bars (seen: frames 45 to 58 of round 1; found by leaving systems out: with
    //  ?k={"o2":{"register":{"cubeHide":"apron"}}} they are right). The mirror's slab alone is put out for the instant; the apron's things stay in the capture.)
    frame: (t, shot) => { skyClock(t); if (rig.skyMirror) rig.skyMirror.update(); /* v11 owner27 skyr5 */ const f = frameOf(t), cam = camO2(t); for (const n in sys) { const mm = n === 'register' && sys.apron && sys.apron.mirror && sys.apron.mirror.mesh, was = mm ? mm.visible : false; if (mm) mm.visible = false; sys[n].frame(t, cam); if (mm) mm.visible = was; } if (cellOn(f)) { showHero(); cell.frame(TC, { hide: [hero.rig.root], probe: cs.track(TC).head }); } },
    // v11 owner10 donut: (the insert's lens in its own page times)
    cam: t => { /* v11 owner27 skyr3: (?k={"o2Cam":[x,y,z, lx,ly,lz, focal]}: a lens that stands still, O2 metres: for stills of the sky from another place; off unless asked for) */ if (K.o2Cam) { const c = o2CamAt(t), p = [c[0], c[1], c[2]], l = [c[3], c[4], c[5]]; return { pos: o2World(p), look: o2World(l), roll: 0, focal: c[6] || 20, fstop: 11, focusOn: o2World(l), near: 0.1, far: FL.FAR, sway: 0, squeeze: 1.25, speed: 0 }; } /* v11 owner27 sky: (the held sky: the flight's own lens at the slowed frame) */ if (inSky(t) && X.sky) return FL.camAt(skyFrame(uOfSky(t)) / FL.FPS); if (DN_ON && inDonut(t)) { const c = donutLens(uOfPage(t)); return { pos: o2World(c.pos), look: o2World(c.look), roll: c.roll, focal: c.focal, fstop: c.fstop, focusOn: o2World(c.focusOn), near: c.near, far: c.far, sway: 0, squeeze: 1.25, speed: c.speed }; } return FL.camAt(t - T0); } });
  P.systems = sys; P.group = group; P.rig = rig;
  P.stats = () => Object.fromEntries(Object.entries(sys).map(([n, s]) => [n, s.stats ? s.stats() : {}]));
  console.log(`[open2] built in ${Math.round(performance.now() - t00)} ms`);
  return P;
}
