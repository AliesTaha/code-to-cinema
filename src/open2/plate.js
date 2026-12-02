// plate.js (v11 r3 open2, Amendment B of the bible). THE SYSTEM `plate`: THE HERO PLATE at macro scale: the plate of ring 27 on which GLM 5.4 has just been cut.
// Frames 0 to about 34 (level L0 of bible B.1.4). Contract: lab/v11/open2/BIBLE.md, B.1 (B.1.3, B.1.4, B.1.6, B.1.11); what it decided where the bible is
// silent: lab/v11/open2/plate/DECISIONS.md; its hand-over: lab/v11/open2/plate/README.md.
//
//   export async function createPlate(rig) -> { group, update(ts, ctx, cam), frame(t, cam), stats(), ledger, tag, beads }
//
// What is in it (every number in PLATE COORDINATES: x = s along the text, y = v up, z = w out of the wall, metres from the foot of the G; `group` stands at
// rig.plateFrame, so no vertex holds a number over 1.5 and the macro does not shimmer: bible B.1.4, point 2):
//   plate/atlas.js   the writing as distance fields, made on the card when the page is built (the Register's ONE font and ONE list)
//   plate/steel.js   the steel and its whole relief, ray-marched per pixel with true depth: trenches and their burr, THE HEAT, the leaders, the stamps, the
//                    verdict cells (dimple, bore and the light behind it), the double rules, the seam; mill scale, grinder's lines, pits, rust, the wet
//   plate/env.js     a stand-in for rig.env while `air` has not made one (the blockout's is null)
//   plate/beads.js   the rain on the steel: beads with the world upside down in each, the 3 mm bead, THE BEAD THAT RUNS down the G's stem
//   plate/hardware.js the stamped HALDEN tag, the bolt heads of the seam
// HARD EDGES kept: nothing nearer the lens's centre than 20 mm (nothing stands more than 6 mm proud under the lens's path, s -0.12 .. -0.02: the beads there are
// under 1.3 mm); nothing between the lens and the fly; the trench under the fly not brighter than radiance 6 (it is lights.js heat(cutAge): 4.2 at frame 0); no red.
import * as THREE from 'three';
import { PLATE, REGISTER } from './map.js';
import { COLOR, heat, cutAge } from './lights.js';
import { makeAtlas, makeNoise } from './plate/atlas.js';
import { makeSteel } from './plate/steel.js';
import { makeEnv } from './plate/env.js';
import { makeBeads } from './plate/beads.js';
import { makeHardware } from './plate/hardware.js';
import { lateMaterial } from './late.js';

// THE LEDGER LINE (DECISIONS.md D1): where the parts of a line stand, from its column's left edge s0 and its baseline v0
export const LEDGER = { leaderV: 0.011, dot0: 0.243, dotPitch: 0.006, dotR: 0.001, stampHeld: { at: 0.219, base: 0.0075, cap: 0.007 }, stampReleased: { at: 0.2168, base: 0.0085, cap: 0.005 },
  cellR: 0.007, bore: 0.0045, dimple: 0.0032, rule: [-0.0128, -0.0098], ruleW: 0.0014, seam: 0.0035, boltIn: 0.028 };

export async function createPlate(rig) {
  const group = new THREE.Group(); group.name = 'open2-plate'; if (rig.plateFrame) { group.position.copy(rig.plateFrame.position); group.quaternion.copy(rig.plateFrame.quaternion); }
  const R = REGISTER, E = PLATE.extent, hw = R.R * Math.tan(Math.PI / R.perRing), glyphs = rig.register.glyphs, names = rig.register.names.namesOf(27, 2, 0), renderer = rig.engine.renderer, K = (rig.K && rig.K.o2 && rig.K.o2.plate) || {};
  const t0 = performance.now();
  // ---- every stroke of the plate: the names (cut), the stamps (struck) ----
  const segs = [], cellData = new Uint8Array(4 * 42 * 4), V = { blank: 0, none: 1, held: 2, released: 3 }, rows = [];
  for (let col = 0; col < 4; col++) for (let l = 0; l < 42; l++) { const [text, verdict] = names[col * 42 + l], s0 = (col - 2) * PLATE.col, v0 = (36 - l) * PLATE.line, k = (l * 4 + col) * 4; let nameEnd = 0;
    if (verdict !== 'blank' && text) { const st = glyphs.strokesOf(text, PLATE.cap); for (const q of st.segs) segs.push([s0 + PLATE.wordAt + q[0], v0 + q[1], s0 + PLATE.wordAt + q[2], v0 + q[3], 0]); nameEnd = PLATE.wordAt + st.width + PLATE.trench[0] / 2; }
    const S = verdict === 'held' ? ['HELD', LEDGER.stampHeld] : verdict === 'released' ? ['RELEASED', LEDGER.stampReleased] : null;
    if (S) { const st = glyphs.strokesOf(S[0], S[1].cap); for (const q of st.segs) segs.push([s0 + S[1].at + 0.0005 + q[0], v0 + S[1].base + q[1], s0 + S[1].at + 0.0005 + q[2], v0 + S[1].base + q[3], 1]); }
    cellData[k] = V[verdict] * 60; cellData[k + 1] = Math.round(Math.min(1, nameEnd / 0.25) * 255); cellData[k + 3] = 255; rows.push({ col, line: l, s0, v0, verdict, nameEnd, text }); }
  const cells = new THREE.DataTexture(cellData, 4, 42, THREE.RGBAFormat, THREE.UnsignedByteType); cells.minFilter = cells.magFilter = THREE.NearestFilter; cells.generateMipmaps = false; cells.needsUpdate = true;
  // ---- the two atlases: the whole plate at 0.5 mm a texel; the hero's neighbourhood (rows -1 to +4 of the hero column, the end of the column before it) at 0.1 mm ----
  const atlasA = makeAtlas(renderer, { rect: [-hw, E.v[0], hw, E.v[1]], texel: K.texA || 0.0005, segs }), atlasB = makeAtlas(renderer, { rect: [-0.0998, -0.037, 0.2682, 0.155], texel: K.texB || 0.0001, segs });
  const noise = makeNoise(11), env = rig.env || makeEnv(renderer, rig.map, rig.lightsAt).pmrem, envI = K.env ?? 1;
  // ---- the steel ----
  const steel = makeSteel({ atlasA, atlasB, cells, noise, env, extent: { hw, v: E.v }, envIntensity: envI }), U = steel.userData.u;
  { const g = new THREE.PlaneGeometry(2 * hw, E.v[1] - E.v[0]); g.translate(0, (E.v[0] + E.v[1]) / 2, 0.0006); const m = new THREE.Mesh(g, steel); m.name = 'open2-plate-steel'; m.frustumCulled = false; m.receiveShadow = true; group.add(m); }
  // ---- the rain on it; the tag; the bolts ----
  const beads = makeBeads({ rows, segs, env, envI, noise, hw, extent: E, atlasB, K }); group.add(beads.group);
  const PROT = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(group.quaternion));      // (plate to world: the place's group is not turned)
  beads.uniforms.uHeatP.value = U.uHeatP.value; beads.uniforms.uHeatC.value = U.uHeatC.value;      // (the beads take the same three lights of the hero line's glow)
  const hard = makeHardware({ env, envI, noise, hw, extent: E, glyphs, renderer, K }); group.add(hard.group);
  // ---- THE STAR'S LIGHT IN THE WET AIR (bible B.1.11, point 2): a soft cone before the bore's mouth, where the fly's wing stands. Two cards in rig.late that turn
  //      about the bore's axis to face the lens; added after the haze, hidden by whatever stands before them. (K.o2.plate.cone = 0 takes it out) ----
  let cone = null;
  if (rig.late && (K.cone ?? 1) > 0) { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0);
    const body = 'float lateShape() { float t = vUv.y, w = 0.10 + 0.55 * t, x = (vUv.x - 0.5) / w; return exp(-x * x * 3.0) * exp(-t * 3.2) * smoothstep(0.0, 0.035, t) * (1.0 - smoothstep(0.8, 1.0, t)) / (0.4 + 2.2 * t); }';
    cone = new THREE.Mesh(g, lateMaterial({ color: [1, 1, 1], soft: 0.003, haze: false, body })); cone.name = 'open2-plate-star-cone'; cone.frustumCulled = false; cone.renderOrder = 5; rig.late.add(cone); }
  const cA = new THREE.Vector3(), cB = new THREE.Vector3(), cN = new THREE.Vector3(R.n[0], R.n[1], R.n[2]), cM = new THREE.Matrix4(), cP = rig.map.plateToO2([PLATE.star[0], PLATE.star[1], -0.001]);
  // and a round glow about the bore's mouth (the wet air lit all round it: the fly's near wing stands in this): a card that faces the lens, 4 mm out of the wall
  let halo = null; const hP = rig.map.plateToO2([PLATE.star[0], PLATE.star[1], 0.004]);
  if (rig.late && (K.halo ?? 1) > 0) { halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lateMaterial({ color: [1, 1, 1], soft: 0.004, haze: false, body: 'float lateShape() { float r = length(vUv - 0.5) * 2.0; return exp(-r * r * 7.0) * (1.0 - smoothstep(0.75, 1.0, r)); }' })); halo.name = 'open2-plate-star-halo'; halo.frustumCulled = false; halo.matrixAutoUpdate = false; rig.late.add(halo); }
  const hX = new THREE.Vector3(), hY = new THREE.Vector3(), hZ = new THREE.Vector3();
  const built = Math.round(performance.now() - t0);
  // THE HAND-OVER TO THE REGISTER'S LEVEL L1 (DECISIONS.md D2). By default this plate never thins: it is the hero plate at every distance (its relief softens by
  // itself as the lens goes). With K.o2.plate.fade = [0.6, 1.2] (or plate.setFade(0.6, 1.2)) it thins out between those distances of the lens from the wall.
  const fade = K.fade || [0, 0]; U.uFade.value.set(fade[0], fade[1]);
  const l1Weight = d => (U.uFade.value.y > 0 ? (x => x * x * (3 - 2 * x))(Math.min(1, Math.max(0, (d - U.uFade.value.x) / (U.uFade.value.y - U.uFade.value.x)))) : 0);
  const UNTIL = K.until ?? 114;      // (the frame from which the plate draws nothing: the Register's part of the flight ends at 113)
  const pose = (f, cam, ctx) => { group.visible = f < UNTIL && !K.off; if (cone) cone.visible = false; if (halo) halo.visible = false; if (!group.visible) return;
    U.uSeed.value = ctx && ctx.rand ? ctx.rand(120) : 0.5; { const w = l1Weight(cam && cam.pos ? rig.map.o2ToPlate(cam.pos)[2] : 0); beads.group.visible = hard.group.visible = w < 0.5; }
    U.uFrame.value = f; U.uHeadS.value = f <= 13 ? PLATE.headAt(Math.max(f, 0)) : 1.0; U.uPixAng.value = 36 / ((cam && cam.focal ? cam.focal : 62) * rig.engine.width);
    const T = rig.lightsAt(f), sg = (T.star && T.star.glow) || 96; U.uStar.value.set(COLOR.window[0] * sg, COLOR.window[1] * sg, COLOR.window[2] * sg);
    { const kh = (K.heatLight ?? 1) * 0.008, HX = [0.012, 0.047, 0.086], rnd = d => (ctx && ctx.rand ? ctx.rand(d) - 0.5 : 0);      // (each is moved over its own stretch of the line in every sub-frame: together a line of light, with a line's soft shadows)
      U.uHeatP.value[0].x = HX[0] + 0.030 * rnd(121); U.uHeatP.value[1].x = HX[1] + 0.036 * rnd(122); U.uHeatP.value[2].x = HX[2] + 0.030 * rnd(123); U.uHeatP.value[3].set(PLATE.star[0] + 0.006 * rnd(124), PLATE.star[1] + 0.006 * rnd(125), 0.006);
      U.uHeatP.value.forEach((p, i) => { if (i === 3) { const ks = (K.starLight ?? 1) * 0.00032 * sg; U.uHeatC.value[3].set(COLOR.window[0] * ks, COLOR.window[1] * ks, COLOR.window[2] * ks); return; } const h = heat(Math.max(0, cutAge(Math.min(p.x, PLATE.headAt(Math.max(Math.min(f, 13), 0)) - 0.002), f))); U.uHeatC.value[i].set(h[0] * kh, h[1] * kh, h[2] * kh); }); }
    beads.pose(f, T, PROT, U.uHeadS.value); hard.pose(f, T);
    if (halo) { halo.visible = f < 36 && !!(cam && cam.pos); if (halo.visible) { hZ.set(cam.pos[0] - hP[0], cam.pos[1] - hP[1], cam.pos[2] - hP[2]).normalize(); hX.set(0, 1, 0).cross(hZ); if (hX.lengthSq() < 1e-8) hX.set(1, 0, 0); hX.normalize(); hY.crossVectors(hZ, hX);
        const D = 0.085, lv = (K.halo ?? 1) * 0.0050 * sg; cM.makeBasis(hX.multiplyScalar(D), hY.multiplyScalar(D), hZ); cM.setPosition(hP[0], hP[1], hP[2]); halo.matrix.copy(cM); halo.matrixWorldNeedsUpdate = true; halo.material.uniforms.uLateColor.value.setRGB(COLOR.window[0] * lv, COLOR.window[1] * lv, COLOR.window[2] * lv); } }
    if (cone) { cone.visible = f < 36; if (cone.visible && cam && cam.pos) { cA.set(cam.pos[0] - cP[0], cam.pos[1] - cP[1], cam.pos[2] - cP[2]); cB.crossVectors(cN, cA); if (cB.lengthSq() < 1e-10) cB.set(0, 1, 0); cB.normalize(); cA.crossVectors(cB, cN).normalize();
        const L = 0.060, Wd = 0.075, lv = (K.cone ?? 1) * 0.012 * sg; cM.makeBasis(cB.clone().multiplyScalar(Wd), cN.clone().multiplyScalar(L), cA); cM.setPosition(cP[0], cP[1], cP[2]); cone.matrixAutoUpdate = false; cone.matrix.copy(cM); cone.matrixWorldNeedsUpdate = true;
        cone.material.uniforms.uLateColor.value.setRGB(COLOR.window[0] * lv, COLOR.window[1] * lv, COLOR.window[2] * lv); } }
    if (K.noFloods && rig.lights && rig.lights.floods) for (const l of rig.lights.floods) l.visible = false;
    // (a test switch: the arc throws shadows, as `air`'s will: the blockout's arc has no shadow map. It shows that the steel takes the fly's, the beads' and the tag's shadows at the place the relief is met)
    if (K.arcShadow && rig.lights && rig.lights.arc && !rig.lights.arc.castShadow) { const a = rig.lights.arc; a.castShadow = true; a.shadow.mapSize.set(2048, 2048); a.shadow.camera.near = 0.003; a.shadow.camera.far = 0.8; a.shadow.bias = -0.00002; a.shadow.radius = 2; } };      // (a test switch: the gallery's floods as B.1.11 point 5 will have them: nothing of them on the names)
  pose(0, null, null);
  const tex = [['plate-atlas-whole', atlasA.w, atlasA.h], ['plate-atlas-hero', atlasB.w, atlasB.h], ['plate-noise', 256, 256], ...(rig.env ? [] : [['plate-env-standin', 1536, 2048]]), ...hard.textures];
  return { group, ledger: LEDGER, tag: hard.tag, beads: beads.list,
    l1Weight, setFade(a, b) { U.uFade.value.set(a, b); },
    update(ts, ctx, cam) { pose(rig.frameOf(ts), cam, ctx); }, frame(t, cam) {},
    stats: () => ({ triangles: 2 + beads.triangles + hard.triangles + (cone ? 2 : 0) + (halo ? 2 : 0), drawCalls: 1 + beads.drawCalls + hard.drawCalls + (cone ? 1 : 0) + (halo ? 1 : 0), textures: tex, lights: 0, shadowMaps: 0, buildMs: built, strokes: segs.length, beads: beads.list.length,
      textureMB: Math.round((atlasA.bytes + atlasB.bytes) / 1048576 + (rig.env ? 0 : 24) + 14.5) }) };
}
